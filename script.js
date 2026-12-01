/* STRIDE: 3D bar carousel, Inside steps, shop and 3-pack builder.
   Loaded as an ES module: needs three.js (assets/three) and Lenis (assets/lenis.mjs). */
import * as THREE from 'three';
import { RoomEnvironment } from './assets/three/RoomEnvironment.js';

/* ---------- data ---------- */
const SHEET = 'assets/stride-sheet.webp';
document.documentElement.style.setProperty('--sheet', `url("${SHEET}")`);
const SW = 3479, SH = 2324;               // sheet size in source pixels
const BAR_BOXES = [[24, 24, 449, 900], [521, 24, 449, 900], [1033, 24, 418, 900], [1537, 24, 404, 900], [2033, 24, 407, 900], [2524, 24, 418, 900], [3024, 24, 413, 900]];
const BACK_BOXES = [[24, 972, 449, 900], [521, 972, 449, 900], [1033, 972, 418, 900], [1537, 972, 404, 900], [2033, 972, 407, 900], [2524, 972, 418, 900], [3024, 972, 413, 900]];
const BIT_BOXES = [[58, 1974, 380, 271], [555, 1979, 380, 262], [1052, 1956, 380, 307], [1549, 1978, 380, 264], [2046, 1927, 380, 365], [2543, 1971, 380, 278], [3040, 1979, 380, 262]];
const FLAVS = [
  {name:'Chocolate',        c:'#b9876a', bit:0},
  {name:'Vanilla',          c:'#e8d6b0', bit:1},
  {name:'Peanut Butter',    c:'#eea24a', bit:2},
  {name:'Berry Blast',      c:'#e48daa', bit:3},
  {name:'Cookies & Cream',  c:'#d8d2cd', bit:4},
  {name:'Matcha Almond',    c:'#b8c063', bit:5},
  {name:'Coconut Bliss',    c:'#9fd3cc', bit:6},
];
const NF = FLAVS.length;
const STEPS = [
  {h:['20g','protein'],         cap:'Protein blend and oats.<br>Built for training days.'},
  {h:['No added','sugar'],      cap:'1 g sugar a bar.<br>Sweet without the spike.'},
  {h:['Fuel your','performance'], cap:'240 kcal, 4 g fibre.<br>Energy that lasts.'},
  {h:null,                      cap:'One 60 g bar.<br>Seven ways to have it.'},   // step 4 = the chosen flavour's name
];
/* Motion timing (ms), measured frame by frame from the reference reel (see ref/motion-measured.md). */
const T = {
  slide: 650, slideExtra: 160,     // arc slide: half the move in ~130 ms, then a long glide to rest (reel: 50% at 0.13 s, 99% at 0.6 s)
  revealAt: .12, reveal: 420,      // feathered colour circle starts early in the slide and grows softly
  countOut: 220, countGap: 60, countIn: 380,
  titleOut: 300, titleIn: 620, letterStagger: 22,
  halfTurn: 720,                   // section 2: one 180° flip per step, sine in-out
  textOutAt: .38, textOut: 240, textIn: 460,   // headline crossfade starts at 38% of the flip
  autoplay: 3200,
  intro: 2700, logoHold: 650, logoPop: 380,
  enterBars: 1700, enterNav: 900, enterRings: 1100,
};
const STEP_ANGLES = [0, 180, 360, 720];   // front, back, front, full turn to front (as in the reel)
const STEP_SPAN = .19, STORM_AT = .76;    // section 2 scroll: 4 steps, then the flavour storm

const easeInOut = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2;
const easeSine = t => -(Math.cos(Math.PI * t) - 1) / 2;
// CSS-style cubic-bezier, solved with Newton steps
function bezier(x1, y1, x2, y2) {
  const cx = 3*x1, bx = 3*(x2 - x1) - cx, ax = 1 - cx - bx, cy = 3*y1, by = 3*(y2 - y1) - cy, ay = 1 - cy - by;
  return t => {
    if (t <= 0) return 0; if (t >= 1) return 1;
    let s = t;
    for (let i = 0; i < 8; i++) { const x = ((ax*s + bx)*s + cx)*s - t, d = (3*ax*s + 2*bx)*s + cx; if (Math.abs(x) < 1e-5 || !d) break; s -= x / d; }
    return ((ay*s + by)*s + cy)*s;
  };
}
const easeGlide = bezier(.25, .75, .2, 1);   // fitted to the reel's arc slide
const easeLand = bezier(.16, 1, .3, 1);      // soft landing for the entrance
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);
const mod = (n, m) => ((n % m) + m) % m;
const D2R = Math.PI / 180;

function sprite(el, b, pad = 0) {
  const [x, y, w, h] = [b[0]-pad, b[1]-pad, b[2]+pad*2, b[3]+pad*2];
  el.style.backgroundSize = `${SW / w * 100}% ${SH / h * 100}%`;
  el.style.backgroundPosition = `${x / (SW - w) * 100}% ${y / (SH - h) * 100}%`;
}
const hex = h => [1,3,5].map(i => parseInt(h.slice(i, i+2), 16));
const mixHex = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v,i) => Math.round(v + (B[i]-v)*t)).join(',')})`; };

/* ---------- text swaps ---------- */
function swapText(el, lines, dir = 1, instant = false) {
  const html = (Array.isArray(lines) ? lines : [lines]);
  let wrap = el.querySelector('.swap');
  if (!wrap) { wrap = document.createElement('span'); wrap.className = 'swap'; el.appendChild(wrap); }
  const old = [...wrap.querySelectorAll('.ln:not(.out)')];
  const fresh = document.createElement('span'); fresh.className = 'ln';
  // letters stay grouped per word, so a narrow screen breaks between words, never inside one
  fresh.innerHTML = html.map(l => l.split(' ').map(w => `<span style="display:inline-block;white-space:nowrap">${[...w].map(ch => `<span class="c">${ch}</span>`).join('')}</span>`).join(' ')).join('<br>');
  if (instant || reduce || !old.length) { wrap.innerHTML = ''; wrap.appendChild(fresh); return; }
  old.forEach(o => {
    o.classList.add('out');
    [...o.querySelectorAll('.c')].forEach((c, i) => c.animate(
      [{transform:'translateY(0)', opacity:1},{transform:`translateY(${-110*dir}%)`, opacity:0}],
      {duration:T.titleOut, delay:i*T.letterStagger*.5, easing:'cubic-bezier(.45,0,.75,.3)', fill:'forwards'}));
    setTimeout(() => o.remove(), T.titleOut + 500);
  });
  wrap.appendChild(fresh);
  [...fresh.querySelectorAll('.c')].forEach((c, i) => c.animate(
    [{transform:`translateY(${110*dir}%)`, opacity:0},{transform:'translateY(0)', opacity:1}],
    {duration:T.titleIn, delay:120 + i*T.letterStagger, easing:'cubic-bezier(.22,1,.36,1)', fill:'backwards'}));
}
// soft crossfade swap: drift up and fade out, then rise in and fade up
function fadeSwap(el, html, outMs, gapMs, inMs) {
  const tok = (el._tok = (el._tok || 0) + 1);
  if (reduce) { el.innerHTML = html; return; }
  el.animate([{opacity:1, translate:'0 0'},{opacity:0, translate:'0 -10px'}], {duration:outMs, easing:'cubic-bezier(.5,0,.75,0)', fill:'forwards'});
  setTimeout(() => {
    if (el._tok !== tok) return;
    el.innerHTML = html;
    el.animate([{opacity:0, translate:'0 14px'},{opacity:1, translate:'0 0'}], {duration:inMs, easing:'cubic-bezier(.22,1,.36,1)', fill:'forwards'});
  }, outMs + gapMs);
}

/* ================================================================
   WebGL: one shared bar shape, every flavour's art wrapped onto it
   ================================================================ */
const canvas = $('#gl');
let renderer;
try { renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:true}); }
catch (e) { renderer = null; }
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 10, 10000);
const BH = (900 + 8) / (422 + 8);          // bar height in units (width = 1), from the art's padded crop

/* the wrapper: two puffed surfaces (front, back) that meet at the edges, with crimped seals top and bottom */
function bagSurface(side) {
  const SX = 30, SY = 64;
  const g = new THREE.PlaneGeometry(1, BH, SX, SY);
  const p = g.attributes.position, uv = g.attributes.uv;
  const CR = .062;                          // crimp band, as a share of the height
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    const ex = Math.abs(2*u - 1), ev = Math.min(v, 1 - v);
    let z;
    if (ev < CR) {                          // flat seal with vertical crimp teeth
      z = .006 + .006 * Math.abs(Math.sin(u * Math.PI * 34));
    } else {
      const across = Math.pow(Math.max(0, 1 - Math.pow(ex, 2.6)), .62);
      const along = Math.pow(clamp((ev - CR) / .11), .7);
      z = .012 + .118 * across * along;
      z += .004 * Math.sin(u * 23 + v * 31) * across;   // faint crinkle
    }
    p.setZ(i, side * z);
    if (side < 0) uv.setX(i, 1 - u);
  }
  if (side < 0) {                           // face outwards on the back
    const idx = g.index.array;
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i+2]; idx[i+2] = t; }
  }
  g.computeVertexNormals();
  return g;
}
const GEO_FRONT = bagSurface(1), GEO_BACK = bagSurface(-1);
const GEO_SHADOW = new THREE.PlaneGeometry(1.25, BH * 1.04);
function shadowTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 128, 4, 64, 128, 64);
  g.addColorStop(0, 'rgba(30,18,40,.55)'); g.addColorStop(1, 'rgba(30,18,40,0)');
  x.setTransform(1, 0, 0, 2, 0, 0); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); return t;
}
const SHADOW_TEX = shadowTex();

const TEX = [];   // per flavour: {front, back}
function makeBar() {
  const mat = map => new THREE.MeshPhysicalMaterial({map, transparent:true, alphaTest:.5, roughness:.45, metalness:0,
    clearcoat:.5, clearcoatRoughness:.32, envMapIntensity:.42});
  const g = new THREE.Group(); g.rotation.order = 'ZYX';
  const front = new THREE.Mesh(GEO_FRONT, mat(null)), back = new THREE.Mesh(GEO_BACK, mat(null));
  g.add(front, back);
  const sh = new THREE.Mesh(GEO_SHADOW, new THREE.MeshBasicMaterial({map:SHADOW_TEX, transparent:true, depthWrite:false}));
  sh.renderOrder = -1;
  scene.add(g, sh);
  const bar = {g, front, back, sh, f:-1, j:null};
  front.userData.bar = back.userData.bar = bar;
  return bar;
}
function setFlavour(bar, f) {
  if (bar.f === f || !TEX[f]) return;
  bar.f = f;
  bar.front.material.map = TEX[f].front; bar.back.material.map = TEX[f].back;
  bar.front.material.needsUpdate = bar.back.material.needsUpdate = true;
}
/* place a bar from a screen-space state: x,y = centre (px), h = height (px), angles in CSS degrees */
let VW = innerWidth, VH = innerHeight;
function place(bar, S) {
  const k = S.h / BH;
  bar.g.position.set(S.x - VW/2, VH/2 - S.y, S.z || 0);
  bar.g.scale.set(k * (S.sx || 1), k * (S.sy || 1), k);
  bar.g.rotation.set((S.rx || 0) * D2R, (S.ry || 0) * D2R, -(S.rz || 0) * D2R);
  const op = S.op ?? 1;
  bar.front.material.opacity = bar.back.material.opacity = op;
  bar.g.visible = op > .01;
  // soft contact shadow behind the bar
  const sh = bar.sh;
  sh.visible = bar.g.visible;
  sh.position.set(S.x - VW/2, VH/2 - S.y - S.h * .05, (S.z || 0) - S.h * .32);
  sh.scale.set(k * Math.max(.3, Math.abs(Math.cos((S.ry || 0) * D2R))), k, 1);
  sh.rotation.z = -(S.rz || 0) * D2R;
  sh.material.opacity = .5 * op * (S.shadow ?? 1);
}

/* textures: front = the wrapper art from the sheet; back = drawn here in the same silhouette */
async function buildTextures() {
  const img = new Image(); img.crossOrigin = 'anonymous'; img.src = SHEET;
  await img.decode();
  await Promise.all(['400 40px "Archivo Black"', '400 20px "DM Mono"', '500 20px "DM Mono"', '700 20px Inter'].map(f => document.fonts.load(f).catch(() => {})));
  const sc = img.naturalWidth / SW, S2 = 1.5;
  FLAVS.forEach((fl, f) => {
    const b = BAR_BOXES[f], pad = 4;
    const sx = (b[0]-pad)*sc, sy = (b[1]-pad)*sc, sw = (b[2]+pad*2)*sc, shh = (b[3]+pad*2)*sc;
    const W = Math.round((b[2]+pad*2) * S2 * .75), H = Math.round(W * BH);
    // front
    const fc = document.createElement('canvas'); fc.width = W; fc.height = H;
    fc.getContext('2d').drawImage(img, sx, sy, sw, shh, 0, 0, W, H);
    // back: the real back of the wrapper, drawn into the same frame (mirrored for the back face's UVs)
    const k = BACK_BOXES[f];
    const bc = document.createElement('canvas'); bc.width = W; bc.height = H;
    bc.getContext('2d').drawImage(img, (k[0]-pad)*sc, (k[1]-pad)*sc, (k[2]+pad*2)*sc, (k[3]+pad*2)*sc, 0, 0, W, H);
    const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    TEX[f] = {front: tex(fc), back: tex(bc)};
  });
}

/* ---------- hero arc (3D) ---------- */
const arc = $('#arc'), hero = $('#flavors');
const SLOTS = [   // design units on the 1440×900 frame, offset from arc centre
  {dx:0,   dy:0,   h:430, rz:0,  ry:0},
  {dx:245, dy:24,  h:330, rz:4,  ry:16},
  {dx:452, dy:44,  h:312, rz:8,  ry:26},
  {dx:660, dy:80,  h:296, rz:12, ry:34},
  {dx:860, dy:118, h:280, rz:15, ry:40},
];
let pos = 1, target = 1, tween = null, geo = {};
function measure() {
  VW = innerWidth; VH = innerHeight;
  const vh = hero.clientHeight, mobile = VW < 820;
  const u = mobile ? Math.min(VW / 560, vh / 980) : Math.min(VW / 1440, vh / 900);
  geo = { u, sx: mobile ? 1.02 : 1, cx: VW / 2, cy: mobile ? vh * .40 : vh / 2 - 78 * u };
  if (renderer) {
    renderer.setPixelRatio(Math.min(devicePixelRatio, VW < 820 ? 1.75 : 2));
    renderer.setSize(VW, VH, false);
    canvas.style.height = VH + 'px';
    const D = clamp(1500 * Math.min(VW / 1440, VH / 900), 1000, 2200);
    camera.aspect = VW / VH; camera.fov = 2 * Math.atan(VH / 2 / D) / D2R;
    camera.position.set(0, 0, D); camera.near = 10; camera.far = D * 4; camera.updateProjectionMatrix();
  }
}
function slotAt(k) {
  const a = Math.min(Math.abs(k), 4), i = Math.min(Math.floor(a), 3), t = a - i, s = Math.sign(k) || 1;
  const A = SLOTS[i], B = SLOTS[i + 1], L = (p) => A[p] + (B[p] - A[p]) * t;
  return { dx: s * L('dx'), dy: L('dy'), h: L('h'), rz: s * L('rz'), ry: s * L('ry'), a };
}
function heroState(j, now, top) {
  const k = j - pos, s = slotAt(k), u = geo.u;
  const bob = reduce ? 0 : Math.sin(now / 4600 * Math.PI * 2 + j * 1.37);
  return { x: geo.cx + s.dx * u * geo.sx, y: top + geo.cy + s.dy * u - (bob * .5 + .5) * 9 * u, h: s.h * u,
    rz: s.rz + bob * .4, ry: s.ry, z: -s.a * 34 * u,
    op: s.a <= 3.3 ? 1 : Math.max(0, 1 - (s.a - 3.3) / .6) };
}

/* colour change: a circle of the new flavour colour grows out from behind the centre bar */
/* soft feathered edge (35% of the radius), driven from the frame loop */
const reveal = $('#reveal'); let rv = null, revealTimer = 0;
const DARK_ON = ['#b9876a','#e48daa'];   // chocolate and berry carry light text; the pale wrappers carry ink
function setFlav(c) { const r = document.documentElement.style; r.setProperty('--flav', c); r.setProperty('--on', DARK_ON.includes(c) ? '#fbf7f2' : '#1c1a1f'); }
function drawReveal(e) {
  const r = rv.R * e, f = Math.max(60, r * .35);
  reveal.style.webkitMaskImage = reveal.style.maskImage = `radial-gradient(circle at ${rv.cx}px ${rv.cy}px, #000 ${Math.max(0, r - f)}px, transparent ${r}px)`;
}
function finishReveal() {
  setFlav(rv.c); reveal.style.setProperty('--rv', 'transparent');
  reveal.style.webkitMaskImage = reveal.style.maskImage = 'none'; rv = null;
}
function revealTo(c) {
  if (rv) finishReveal();
  const cx = geo.cx, cy = geo.cy, w = hero.clientWidth, h = hero.clientHeight;
  rv = {c, cx, cy, R: Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 1.45, start: performance.now()};
  reveal.style.setProperty('--rv', c);
  drawReveal(0);
}
function stepReveal(now) {
  if (!rv) return;
  const t = clamp((now - rv.start) / T.reveal);
  drawReveal(easeGlide(t));
  if (t >= 1) finishReveal();
}
/* the title never runs into the counter: long names shrink to fit 760u */
const fitCtx = document.createElement('canvas').getContext('2d');
function fitTitle(name) {
  const t = $('#title');
  fitCtx.font = '400 100px "Archivo Black"';
  if (innerWidth < 820) {   // phones: the longest word must fit the screen width
    const base = clamp(innerWidth * .125, 40, 64);
    const wMax = Math.max(...name.toUpperCase().split(' ').map(w => fitCtx.measureText(w).width));
    t.style.fontSize = Math.min(base, (innerWidth - 36) * 100 / wMax) + 'px';
    return;
  }
  const w = fitCtx.measureText(name.toUpperCase()).width;
  const u = Math.min(innerWidth / 1440, hero.clientHeight / 900);
  t.style.fontSize = Math.min(96 * u, 760 * u * 100 / w) + 'px';
}
function onFlavour(f, dir, dur, quiet) {
  setTimeout(() => fitTitle(FLAVS[f].name), quiet || reduce ? 0 : dur * T.revealAt);
  clearTimeout(revealTimer);
  const at = dur * T.revealAt;
  if (quiet || reduce) { setFlav(FLAVS[f].c); swapText($('#title'), FLAVS[f].name.toUpperCase(), dir, true); }
  else {
    revealTimer = setTimeout(() => {
      revealTo(FLAVS[f].c);
      swapText($('#title'), FLAVS[f].name.toUpperCase(), dir);
    }, at);
  }
  if (step === 3) fadeSwap($('#inHead'), headHTML(3), T.textOut, 0, T.textIn);
  [...cards.children].forEach((c, i) => c.classList.toggle('live', i === f));
}
function goTo(to, dur, quiet) {
  const from = pos, steps = Math.abs(to - from);
  dur = dur ?? (reduce ? 0 : T.slide + Math.max(0, Math.round(steps) - 1) * T.slideExtra);
  const prevF = mod(Math.round(target), NF);
  target = to;
  const f = mod(to, NF);
  if (f !== prevF || quiet) onFlavour(f, to > from ? 1 : -1, dur, quiet);
  if (!dur) { pos = to; tween = null; return; }
  tween = {from, to, start: performance.now(), dur};
  lastInteract = performance.now();
}
function hitBar(e) {
  if (!renderer) return null;
  const r = canvas.getBoundingClientRect();
  const ndc = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height * 2 - 1));
  ray.setFromCamera(ndc, camera);
  const meshes = [];
  [...pool, trav].forEach(b => { if (b.g.visible && b.j != null) meshes.push(b.front, b.back); });
  const hit = ray.intersectObjects(meshes, false)[0];
  return hit ? hit.object.userData.bar : null;
}
const ray = new THREE.Raycaster();
/* drag the arc (mouse or touch): the bars follow the pointer, then glide to the nearest bar; a tap on a bar selects it */
let drag = null;
function clickAt(e) {
  const b = hitBar(e); if (!b) return;
  const k = Math.round(b.j - target);
  if (k) goTo(target + k);
}
arc.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  drag = {id: e.pointerId, x0: e.clientX, pos0: pos, moved: false, lx: e.clientX, lt: performance.now(), v: 0};
});
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse' && !drag) arc.style.cursor = hitBar(e) ? 'pointer' : 'grab';
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x0;
  if (!drag.moved && Math.abs(dx) > 6) {
    drag.moved = true; tween = null; drag.pos0 = pos; drag.x0 = e.clientX;
    try { arc.setPointerCapture(e.pointerId); } catch (err) {}
    document.body.classList.add('dragging');
  }
  if (!drag.moved) return;
  const slotPx = 245 * geo.u * geo.sx, now = performance.now();
  pos = drag.pos0 - (e.clientX - drag.x0) / slotPx;
  drag.v = lerp(drag.v, -(e.clientX - drag.lx) / slotPx / Math.max(1, now - drag.lt), .4);
  drag.lx = e.clientX; drag.lt = now; lastInteract = now;
});
function endDrag(e, cancel) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null; document.body.classList.remove('dragging');
  if (!d.moved) { if (!cancel) clickAt(e); return; }
  if (cancel && Math.abs(pos - Math.round(pos)) < .02) return;
  // a flick carries on: project the release speed ~220 ms ahead, then glide to that bar
  const to = Math.round(pos + clamp(d.v * 220, -2, 2));
  goTo(to, reduce ? 0 : Math.max(380, T.slide * Math.min(1, Math.abs(to - pos) + .35)));
}
addEventListener('pointerup', e => endDrag(e, false));
addEventListener('pointercancel', e => endDrag(e, true));
$('#play').addEventListener('click', () => goTo(target + 1));
addEventListener('keydown', e => {
  if (hero.getBoundingClientRect().bottom < innerHeight * .5) return;
  if (e.key === 'ArrowRight') goTo(target + 1); if (e.key === 'ArrowLeft') goTo(target - 1);
});

/* no autoplay: the flavours change only when the visitor drags, clicks a bar or presses the arrow */
let lastInteract = 0;

/* floating ingredient bits */
const BITS = [
  {x:.12, y:.20, s:120, r:-18, f:3}, {x:.86, y:.18, s:100, r:22, f:2},
  {x:.07, y:.74, s:92, r:12, f:5},   {x:.655, y:.15, s:80, r:-10, f:6}, {x:.205, y:.885, s:76, r:30, f:0},
  {x:.93, y:.62, s:86, r:-14, f:4},  {x:.34, y:.12, s:66, r:8, f:1},
];
const bitEls = BITS.map(b => {
  const el = document.createElement('i'); el.className = 'bit spr';
  sprite(el, BIT_BOXES[b.f]); $('#bits').appendChild(el); return el;
});
function placeBits() {
  const vw = innerWidth, vh = hero.clientHeight;
  BITS.forEach((b, i) => {
    const el = bitEls[i], s = b.s * geo.u * (vw < 820 ? 1.3 : 1), box = BIT_BOXES[b.f];
    el.style.width = s + 'px'; el.style.height = s * box[3] / box[2] + 'px';
    el.style.left = (b.x * vw - s / 2) + 'px'; el.style.top = (b.y * vh - s / 2) + 'px';
    el.style.transform = `rotate(${b.r}deg)`;
    el.style.display = vw < 820 && i !== 0 && i !== 2 ? 'none' : '';
  });
}
function driftBits() {
  if (reduce) { bitEls.forEach(el => el.style.opacity = .55); return; }
  bitEls.forEach((el, i) => {
    el.animate([{opacity:0},{opacity:.6}], {duration:900, delay:300 + i*90, fill:'forwards'});
    el.animate([
      {translate:'0 0', rotate:'0deg'},
      {translate:`${i%2?14:-12}px ${-22 - i*3}px`, rotate:`${i%2?10:-12}deg`},
      {translate:'0 0', rotate:'0deg'}],
      {duration:7000 + i*900, iterations:Infinity, easing:'ease-in-out', composite:'add'});
  });
}

/* ---------- section 2: pinned, the bar flips 180° per step ---------- */
const inside = $('#inside'), inFront = $('#inFront'), inBarBox = $('#inBar'), inIcons = [...$('#inIcons').children];
const inDark = $('#inDark'), storm = $('#storm');
let step = -1, spin = {from:0, to:0, start:0, dur:0};
function headHTML(i) {
  const lines = STEPS[i].h || FLAVS[mod(target, NF)].name.split(' ');
  const long = Math.max(...lines.map(l => l.length)) > 9;
  return `<span style="font-size:${long ? '.72em' : '1em'}">${lines.map(s => s.toUpperCase()).join('<br>')}</span>`;
}
function fitInside() {
  const vw = innerWidth, vh = innerHeight, mobile = vw < 820;
  const k = mobile ? Math.min(vw / 390, vh / 780) : Math.min(vw / 1440, vh / 900);
  $('#inFrame').style.setProperty('--k', k); $('#inFrame2').style.setProperty('--k', k);
}
function spinNow(now) {
  if (!spin.dur) return spin.to;
  const t = clamp((now - spin.start) / spin.dur);
  return lerp(spin.from, spin.to, easeSine(t));
}
function setStep(i, instant) {
  if (i === step) return;
  const now = performance.now();
  step = i;
  const from = spinNow(now), to = STEP_ANGLES[i];
  const dur = instant || reduce ? 0 : T.halfTurn * clamp(Math.abs(to - from) / 180, .4, 2);
  spin = {from, to, start: now, dur};
  const textAt = Math.min(dur, T.halfTurn) * T.textOutAt;
  if (!dur) { $('#inHead').innerHTML = headHTML(i); $('#inCap').innerHTML = STEPS[i].cap; }
  else {
    clearTimeout(setStep._t);
    setStep._t = setTimeout(() => {
      fadeSwap($('#inHead'), headHTML(i), T.textOut, 40, T.textIn);
      fadeSwap($('#inCap'), STEPS[i].cap, T.textOut, 40, T.textIn);
    }, textAt);
  }
  inIcons.forEach((b, n) => b.classList.toggle('on', n === i));
}
inIcons.forEach((b, i) => b.addEventListener('click', () => {
  const span = inside.offsetHeight - innerHeight;
  const top = inside.offsetTop + span * (i + .5) * STEP_SPAN;
  if (lenis) lenis.scrollTo(top, {duration: 1.1}); else scrollTo({top, behavior: reduce ? 'auto' : 'smooth'});
}));
// flavour storm between section 2 and the shop
const STORM_N = 20, stormEls = [];
for (let i = 0; i < STORM_N; i++) {
  const el = document.createElement('i'); el.className = 'spr'; storm.appendChild(el);
  let s = i * 7919 + 17; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  stormEls.push({el, a: r() * Math.PI * 2, ph: i / STORM_N + r() * .03, spin: (r() - .5) * 720, size: .7 + r() * .7, own: r() < .7, alt: Math.floor(r() * NF)});
}
let stormF = -1;
function drawStorm(q) {
  const f = mod(target, NF);
  if (f !== stormF) { stormF = f; stormEls.forEach(p => sprite(p.el, BIT_BOXES[p.own ? FLAVS[f].bit : p.alt])); }
  const vw = innerWidth, vh = innerHeight, R = Math.hypot(vw, vh) * .55, base = Math.min(vw, vh) * .085;
  const fade = clamp(q * 5) * clamp((1 - q) * 6);
  stormEls.forEach(p => {
    if (reduce || q <= 0 || q >= 1) { p.el.style.opacity = 0; return; }
    // one outward wave: each piece starts at its own moment and flies out once (no looping)
    const s = clamp((q - p.ph * .45) / .55);
    if (s <= 0 || s >= 1) { p.el.style.opacity = 0; return; }
    const rad = (.06 + Math.pow(s, 1.5) * .95) * R, sc = (.2 + s * 1.7) * p.size;
    const x = vw / 2 + Math.cos(p.a) * rad, y = vh / 2 + Math.sin(p.a) * rad * .8;
    p.el.style.width = base + 'px'; p.el.style.height = base + 'px';
    p.el.style.transform = `translate(${x - base/2}px,${y - base/2}px) scale(${sc}) rotate(${p.spin * s}deg)`;
    p.el.style.opacity = Math.sin(s * Math.PI) * fade;
  });
}

/* ---------- grab a bag ---------- */
const cards = $('#cards'), tilt = FLAVS.map(() => ({x:0, y:0})); let pokeAt = -1e9;
FLAVS.forEach((f, i) => {
  const c = document.createElement('article'); c.className = 'card fade'; c.style.setProperty('--c', f.c);
  if (['Vanilla','Cookies & Cream','Coconut Bliss','Matcha Almond'].includes(f.name)) c.style.setProperty('--t', '#1c1a1f');
  c.style.transitionDelay = (i * 80) + 'ms';
  c.innerHTML = `<h3 class="disp">${f.name.replace(' ', '<br>')}</h3><i class="pk spr"></i>
    <p class="price">Rs 899</p><button class="add" type="button" aria-label="Add a bag of ${f.name} to the cart, Rs 899"><svg viewBox="0 0 16 16"><path d="M8 2v12M2 8h12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>`;
  sprite(c.querySelector('.pk'), BAR_BOXES[i], 4);
  cards.appendChild(c);
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  if (fine && !reduce) {
    c.addEventListener('pointermove', e => {
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      tilt[i] = {x, y};
      c.style.transition = 'transform .15s ease-out,box-shadow .5s';
      c.style.transform = `translateY(-8px) rotateX(${-y * 12}deg) rotateY(${x * 12}deg)`;
      c.style.boxShadow = '0 24px 40px -18px rgba(40,30,20,.35)';
    });
    c.addEventListener('pointerleave', () => { tilt[i] = {x:0, y:0}; c.style.transition = ''; c.style.transform = ''; c.style.boxShadow = ''; });
  }
  c.addEventListener('pointerdown', e => { if (!e.target.closest('.add')) c.classList.add('pressed'); });
  ['pointerup','pointercancel','pointerleave'].forEach(ev => c.addEventListener(ev, () => c.classList.remove('pressed')));
  const pk = c.querySelector('.pk');
  c.addEventListener('click', e => {
    if (e.target.closest('.add')) return;
    if (c.classList.contains('live')) { pokeAt = performance.now(); return; }
    pk.classList.remove('poke'); void pk.offsetWidth; pk.classList.add('poke');
  });
  // "+" adds a bag of this flavour to the cart: its bar flies into the basket
  c.querySelector('.add').addEventListener('click', () => flyToCart([c.querySelector('.pk')], () => addToCart({type: 'bar', f: i})));
});
function pokeScale(now) {
  const t = (now - pokeAt) / 500; if (t < 0 || t > 1) return [1, 1];
  const K = [[0,1,1],[.3,1.06,.93],[.6,.97,1.04],[1,1,1]];
  for (let n = 1; n < K.length; n++) if (t <= K[n][0]) { const a = K[n-1], b = K[n], s = (t - a[0]) / (b[0] - a[0]); return [lerp(a[1], b[1], s), lerp(a[2], b[2], s)]; }
  return [1, 1];
}

/* ---------- build your 3 pack ---------- */
const glow = $('#glow'), thumbs = $('#thumbs');
const SLOT_POS = [[.502,.37],[.348,.593],[.648,.593]];
const pack = [null, null, null]; let packTouched = false;
const slotEls = SLOT_POS.map((p, n) => {
  const s = document.createElement('div'); s.className = 'slot';
  s.style.left = p[0] * 100 + '%'; s.style.top = p[1] * 100 + '%';
  s.innerHTML = `<i class="spr"></i><button type="button" aria-label="Empty slot ${n+1}"><svg viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>`;
  s.querySelector('button').addEventListener('click', () => { if (pack[n] != null) { pack[n] = null; packTouched = true; syncPack(); } });
  glow.appendChild(s); return s;
});
FLAVS.forEach((f, i) => {
  const t = document.createElement('button'); t.type = 'button'; t.className = 'th';
  t.style.setProperty('--c', f.c);
  t.innerHTML = `<span class="sq"><i class="spr"></i></span><b>${f.name.replace(' ', '<br>')}</b><span class="ck"></span>`;
  t.setAttribute('aria-label', 'Add ' + f.name);
  sprite(t.querySelector('i'), BAR_BOXES[i], 4);
  t.addEventListener('click', () => addToPack(i));
  thumbs.appendChild(t);
});
let lastPick = 1;
function addToPack(i) {
  const n = pack.indexOf(null); if (n < 0) return;
  pack[n] = i; lastPick = i; packTouched = true; syncPack();
}
function syncPack() {
  pack.forEach((f, n) => {
    const s = slotEls[n]; s.classList.toggle('full', f != null);
    if (f != null) sprite(s.querySelector('i'), BAR_BOXES[f], 4);
    s.querySelector('button').setAttribute('aria-label', f != null ? 'Remove ' + FLAVS[f].name : 'Empty slot ' + (n + 1));
  });
  [...thumbs.children].forEach((t, i) => {
    const c = pack.filter(f => f === i).length, ck = t.querySelector('.ck');
    ck.classList.toggle('on', c > 0);
    ck.innerHTML = c === 1 ? '<svg viewBox="0 0 12 12"><path d="M2.5 6.2 5 8.6l4.6-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' : c > 1 ? c : '';
  });
  const filled = pack.filter(f => f != null);
  const col = filled.length ? FLAVS[filled.includes(lastPick) ? lastPick : filled[filled.length - 1]].c : '#94bdb4';
  const [r, g, b] = hex(col);
  glow.animate([{opacity:.55},{opacity:1}], {duration:reduce ? 0 : 600, easing:'ease-out'});
  glow.style.setProperty('--g', `rgba(${r},${g},${b},.72)`);
  const buy = $('#buy'), full = filled.length === 3;
  buy.disabled = !full; buy.classList.remove('done');
  $('#buyLabel').textContent = full ? 'Add to cart' : `Pick ${3 - filled.length} more`;
}
/* fly to cart: a copy of each bar image arcs up into the basket, shrinking as it goes */
function flyToCart(srcs, onLand) {
  const bag = $('.chip.ic'), br = bag.getBoundingClientRect();
  const tx = br.left + br.width / 2, ty = br.top + br.height / 2;
  const list = srcs.filter(s => s.getBoundingClientRect().width > 0);
  if (reduce || !list.length) { onLand(); return; }
  list.forEach((src, n) => {
    const r = src.getBoundingClientRect(), cs = getComputedStyle(src);
    const f = document.createElement('i'); f.className = 'spr';
    f.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;z-index:70;pointer-events:none;` +
      `background-size:${cs.backgroundSize};background-position:${cs.backgroundPosition};filter:drop-shadow(0 10px 14px rgba(0,0,0,.25))`;
    document.body.appendChild(f);
    const dx = tx - (r.left + r.width / 2), dy = ty - (r.top + r.height / 2);
    const k = Math.min(.2, 30 / r.height), lift = Math.min(160, Math.abs(dy) * .35 + 60);
    const a = f.animate([
      {transform:'translate(0,0) scale(1) rotate(0deg)', opacity:1},
      {transform:`translate(${dx * .4}px,${dy * .4 - lift}px) scale(${.45 + k}) rotate(-10deg)`, opacity:1, offset:.45},
      {transform:`translate(${dx}px,${dy}px) scale(${k}) rotate(-18deg)`, opacity:.15}],
      {duration:900, delay:n * 120, easing:'cubic-bezier(.5,0,.2,1)', fill:'both'});
    a.onfinish = () => {
      f.remove();
      bag.animate([{transform:'scale(1)'},{transform:'scale(1.18)'},{transform:'scale(1)'}], {duration:320, easing:'cubic-bezier(.22,1,.36,1)'});
      if (n === list.length - 1) onLand();
    };
  });
}
/* the cart lives in store.js (saved in the browser); the badge shows how many items are in it */
function syncBadge() {
  const n = StrideCart.count(), badge = $('#badge');
  badge.textContent = n; badge.classList.toggle('on', n > 0);
}
addEventListener('cart:change', syncBadge);
syncBadge();
function addToCart(item) {
  StrideCart.add(item);
  const badge = $('#badge');
  badge.animate([{transform:'scale(1.5)'},{transform:'scale(1)'}], {duration:reduce ? 0 : 350, easing:'cubic-bezier(.22,.9,.24,1)'});
}
let buyTimer = 0;
$('#buy').addEventListener('click', () => {
  if (pack.includes(null)) return;
  const srcs = slotEls.map(s => s.querySelector('i')), picked = [...pack];
  flyToCart(srcs, () => addToCart({type: 'pack', fl: picked}));
  // the pack empties so a new one can be picked
  setTimeout(() => {
    pack.fill(null); packTouched = true; syncPack();
    const buy = $('#buy'); buy.classList.add('done'); buy.disabled = true; $('#buyLabel').textContent = 'Added to cart';
    clearTimeout(buyTimer); buyTimer = setTimeout(syncPack, 1600);
  }, reduce ? 0 : 60);
});
// the 3 pack starts full: the chosen flavour plus the next two
new IntersectionObserver((es, ob) => es.forEach(e => {
  if (!e.isIntersecting) return; ob.disconnect();
  if (packTouched) return;
  const f = mod(target, NF); lastPick = f;
  [f, mod(f + 1, NF), mod(f + 2, NF)].forEach((v, n) => setTimeout(() => { if (!packTouched || n) { pack[n] = v; syncPack(); } }, reduce ? 0 : 250 + n * 160));
}), {threshold:.3}).observe($('#range'));
syncPack();

/* ---------- nav: active pill + theme ---------- */
const nav = $('#nav'), hl = $('#hl'), links = [...document.querySelectorAll('.pill a')];
function moveHl(a) {
  hl.style.left = a.offsetLeft + 'px'; hl.style.width = a.offsetWidth + 'px';
  links.forEach(l => l.classList.toggle('on', l === a));
}
function navState() {
  const y = innerHeight * .35;
  let cur = 'flavors';
  ['flavors','inside','shop','range'].forEach(id => { if (document.getElementById(id).getBoundingClientRect().top <= y) cur = id; });
  const a = links.find(l => l.dataset.s === cur);
  if (!a.classList.contains('on')) moveHl(a);
  nav.classList.toggle('dark', cur === 'range');
  nav.classList.toggle('light', cur === 'shop');
}

/* ---------- scroll reveals ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), {threshold:.18});
document.querySelectorAll('.rv,.fade').forEach(el => io.observe(el));

/* ================================================================
   frame loop: the hero arc, and the one bar that travels
   hero centre → section 2 (flips) → storm → its own card in the shop
   ================================================================ */
const N = 11, pool = [], trav = renderer ? makeBar() : null;
if (renderer) for (let i = 0; i < N; i++) pool.push(makeBar());
let ready = false, cardsAimed = false;
const lerpS = (A, B, t) => {
  const o = {};
  for (const k of ['x','y','h','rz','ry','rx','z','op','shadow']) o[k] = lerp(A[k] ?? (k === 'op' || k === 'shadow' ? 1 : 0), B[k] ?? (k === 'op' || k === 'shadow' ? 1 : 0), t);
  return o;
};
function rectState(el) { const r = el.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height}; }

/* smooth scrolling: Lenis, driven from the frame loop below (one RAF), off for touch and reduced motion */
const smoothOn = !reduce && matchMedia('(hover:hover) and (pointer:fine)').matches;
let lenis = null;
if (smoothOn) {
  try {
    const { default: Lenis } = await import('./assets/lenis.mjs');
    lenis = new Lenis({ lerp: .1, wheelMultiplier: 1, anchors: true, autoRaf: false });
    if (document.body.classList.contains('locked')) lenis.stop();
  } catch (e) { lenis = null; }
}

let lastNow = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(64, now - (lastNow || now)); lastNow = now;
  if (lenis) lenis.raf(now);
  stepReveal(now);
  // arc tween
  if (tween) {
    const t = clamp((now - tween.start) / tween.dur);
    pos = lerp(tween.from, tween.to, (tween.ease || easeGlide)(t));
    if (t >= 1) tween = null;
  }
  const hr = hero.getBoundingClientRect();

  // section 2 scroll state
  const ir = inside.getBoundingClientRect(), vh = innerHeight;
  const span = inside.offsetHeight - vh;
  const p = clamp(-ir.top / span);
  setStep(Math.min(3, Math.floor(Math.min(p, STORM_AT - .001) / STEP_SPAN)));
  const q = clamp((p - STORM_AT) / (1 - STORM_AT));
  // the fixed front layer behaves like the sticky pin
  const pinY = ir.top > 0 ? ir.top : (ir.bottom < vh ? ir.bottom - vh : 0);
  const inView = ir.top < vh && ir.bottom > 0;
  inFront.classList.toggle('vis', inView);
  if (inView) {
    inFront.style.transform = `translateY(${pinY}px)`;
    $('#inFrame2').style.opacity = 1 - clamp(q * 4);
    inDark.style.opacity = clamp(q * 3.5) * .42;
    drawStorm(q);
  }
  if (!renderer || !ready) return;

  // hero arc: every bar except the travelling one
  const jT = Math.round(target), heroOn = hr.bottom > -40;
  const p1 = clamp(1 - ir.top / vh);
  const base = Math.floor(pos);
  pool.forEach(b => { b.g.visible = b.sh.visible = false; b.j = null; });
  if (heroOn) for (let j = base - 5; j <= base + 5; j++) {
    if (j === jT) continue;
    const b = pool[mod(j, N)];
    setFlavour(b, mod(j, NF)); b.j = j;
    const S = heroState(j, now, hr.top);
    S.op *= 1 - clamp(p1 * 1.6);
    place(b, S);
  }
  // the traveller
  setFlavour(trav, mod(jT, NF)); trav.j = jT;
  const A = heroState(jT, now, hr.top);
  const bob = reduce ? 0 : Math.sin(now / 2600 * Math.PI * 2) * 6;
  const B = rectState(inBarBox);
  B.y += bob; B.rz = 14; B.ry = spinNow(now) + (reduce ? 0 : q * 720); B.shadow = 1;
  const gr = $('#shop').getBoundingClientRect();
  const p3 = clamp((vh - gr.top) / (vh * .7));
  let S = A;
  if (p1 > 0) S = lerpS(A, B, easeInOut(p1));
  if (p3 > 0) {
    const card = cards.children[mod(jT, NF)], pk = card.querySelector('.pk');
    const C = rectState(pk), tl = tilt[mod(jT, NF)];
    C.rz = 0; C.ry = Math.round(B.ry / 360) * 360 + tl.x * 14; C.rx = -tl.y * 14; C.z = 30; C.shadow = .7;
    if (!cardsAimed && innerWidth < 820) { cardsAimed = true; cards.scrollTo({left: card.offsetLeft - (cards.clientWidth - card.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth'}); }
    S = lerpS(B, C, easeInOut(p3));
  } else cardsAimed = false;
  const [sx, sy] = pokeScale(now); S.sx = sx; S.sy = sy;
  place(trav, S);
  renderer.render(scene, camera);
}

/* ---------- layout ---------- */
function layout() { measure(); placeBits(); fitInside(); fitTitle(FLAVS[mod(target, NF)].name); moveHl(links.find(l => l.classList.contains('on'))); }
addEventListener('resize', layout);
addEventListener('scroll', navState, {passive:true});

/* ---------- lights ---------- */
if (renderer) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  scene.add(new THREE.AmbientLight(0xffffff, .55));
  const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(-.6, .9, 1.4); scene.add(key);
  buildTextures().then(() => { ready = true; document.body.classList.add('gl'); }).catch(err => console.error('Bar textures failed', err));
}

/* ---------- intro → hero entrance ---------- */
const intro = $('#intro'), introCv = $('#introCv');
let introRun = true;
/* seven flavours' ingredients burst out of the centre toward the viewer, then the logo stamps in */
function playIntro(img) {
  return new Promise(done => {
    const x = introCv.getContext('2d'), dpr = Math.min(devicePixelRatio, 2);
    const w = innerWidth, h = innerHeight;
    introCv.width = w * dpr; introCv.height = h * dpr; x.scale(dpr, dpr);
    const sc = img.naturalWidth / SW;
    let seed = 11; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const P = [];
    for (let i = 0; i < 90; i++) P.push({a: r() * Math.PI * 2, d: r() * .25, sp: .6 + r() * .8, f: i % NF, rot: (r() - .5) * 6, ph: r() * .35, crumb: r() < .45, hue: FLAVS[i % NF].c});
    const t0 = performance.now(), R = Math.hypot(w, h) * .62, base = Math.min(w, h) * .11;
    (function tick(now) {
      if (!introRun) return done();
      const T0 = (now - t0) / T.intro;
      x.clearRect(0, 0, w, h);
      // far pieces first so near ones overlap them
      const list = P.map(p => ({p, s: clamp((T0 - p.ph) / (1 - p.ph * .6))})).filter(o => o.s > 0 && o.s < 1).sort((m, n) => m.s * m.p.sp - n.s * n.p.sp);
      list.forEach(({p, s}) => {
        const z = Math.pow(s, 2.2) * p.sp;
        const rad = (p.d + z * 1.1) * R, px = w / 2 + Math.cos(p.a) * rad, py = h / 2 + Math.sin(p.a) * rad * .82;
        const size = base * (.18 + z * 2.4) * (p.crumb ? .28 : 1);
        x.save(); x.globalAlpha = Math.min(1, s * 6) * (1 - Math.pow(s, 6));
        x.filter = z > .9 ? `blur(${Math.min(8, (z - .9) * 10)}px)` : 'none';
        x.translate(px, py); x.rotate(p.rot * s);
        if (p.crumb) { x.fillStyle = mixHex(p.hue, '#5a3b24', .55); x.beginPath(); x.ellipse(0, 0, size * .5, size * .4, 0, 0, Math.PI * 2); x.fill(); }
        else { const b = BIT_BOXES[p.f]; const k = size / Math.max(b[2], b[3]); x.drawImage(img, b[0]*sc, b[1]*sc, b[2]*sc, b[3]*sc, -b[2]*k/2, -b[3]*k/2, b[2]*k, b[3]*k); }
        x.restore();
      });
      if (T0 >= 1) return done();
      requestAnimationFrame(tick);
    })(t0);
  });
}
let entered = false;
function enterHero() {
  if (entered) return; entered = true;
  intro.classList.add('gone'); document.body.classList.remove('locked'); introRun = false;
  if (lenis) lenis.start();
  nav.classList.remove('pre');
  lastInteract = performance.now() + T.enterBars;
  if (reduce) { goTo(1, 0, true); driftBits(); return; }
  nav.animate([{transform:'translateY(-110%)'},{transform:'translateY(0)'}], {duration:T.enterNav, easing:'cubic-bezier(.22,.9,.24,1)'});
  $('#rings').animate([{opacity:0, transform:'translate(-50%,-50%) scale(.85)'},{opacity:1, transform:'translate(-50%,-50%) scale(1)'}], {duration:T.enterRings, easing:'ease-out'});
  ['#play'].forEach((s, i) => $(s).animate([{opacity:0},{opacity:1}], {duration:600, delay:500 + i*120, fill:'backwards'}));
  pos = -2.6; target = -2.6;
  tween = {from: -2.6, to: 1, start: performance.now(), dur: T.enterBars, ease: easeLand}; target = 1;
  driftBits();
}
function showLogo() {
  if (intro.classList.contains('logo') || entered) return;
  introRun = false; intro.classList.add('logo');
  const st = intro.querySelector('.logo-stamp');
  st.animate([{opacity:0, transform:'scale(.72)'},{opacity:1, transform:'scale(1.04)', offset:.7},{opacity:1, transform:'scale(1)'}], {duration:T.logoPop, easing:'ease-out', fill:'forwards'});
  setTimeout(enterHero, T.logoPop + T.logoHold);
}

layout();
document.fonts.load('400 100px "Archivo Black"').then(() => fitTitle(FLAVS[mod(target, NF)].name));
setFlav(FLAVS[1].c);
swapText($('#title'), FLAVS[1].name.toUpperCase(), 1, true);
setStep(0, true);
[...cards.children].forEach((c, i) => c.classList.toggle('live', i === 1));
navState();
requestAnimationFrame(frame);

if (reduce) { enterHero(); }
else {
  const im = new Image(); im.src = SHEET;
  im.decode().then(() => { if (introRun) playIntro(im).then(showLogo); }).catch(showLogo);
  setTimeout(() => { if (!intro.classList.contains('logo') && introRun && !im.complete) showLogo(); }, 3500);
  setTimeout(() => { if (!entered) enterHero(); }, 9000);
}
