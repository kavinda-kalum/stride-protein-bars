/* STRIDE cart store, shared by index.html, cart.html and checkout.html.
   The cart is saved in this browser (localStorage), so it survives page changes and reloads. */
(function () {
  const KEY = 'stride-cart-v1';
  const FLAVS = [
    {name: 'Chocolate',       c: '#b9876a'},
    {name: 'Vanilla',         c: '#e8d6b0'},
    {name: 'Peanut Butter',   c: '#eea24a'},
    {name: 'Berry Blast',     c: '#e48daa'},
    {name: 'Cookies & Cream', c: '#d8d2cd'},
    {name: 'Matcha Almond',   c: '#b8c063'},
    {name: 'Coconut Bliss',   c: '#9fd3cc'},
  ];
  // Prices in Sri Lankan rupees (placeholders: change them here)
  const PRICE = {bar: 899, pack: 2250};
  const DELIVERY = 350, FREE_OVER = 5000;
  // where each wrapper sits on the sprite sheet (assets/stride-sheet.webp)
  const SW = 3479, SH = 2324;
  const BAR_BOXES = [[24,24,449,900],[521,24,449,900],[1033,24,418,900],[1537,24,404,900],[2033,24,407,900],[2524,24,418,900],[3024,24,413,900]];

  let mem = [];   // fallback when storage is blocked
  function load() {
    try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; }
    catch (e) { return mem.map(x => ({...x})); }
  }
  function save(items) {
    mem = items;
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) {}
    dispatchEvent(new CustomEvent('cart:change'));
  }
  // identical bars, or packs with the same three flavours, share one line
  const keyOf = it => it.type === 'bar' ? 'bar-' + it.f : 'pack-' + it.fl.slice().sort().join('');
  function add(it, qty = 1) {
    const items = load(), k = keyOf(it), ex = items.find(x => x.key === k);
    if (ex) ex.qty = Math.min(20, ex.qty + qty); else items.push({...it, key: k, qty});
    save(items);
  }
  function setQty(k, q) {
    const items = load(), ex = items.find(x => x.key === k);
    if (!ex) return;
    ex.qty = Math.max(0, Math.min(20, q));
    save(items.filter(x => x.qty > 0));
  }
  const remove = k => save(load().filter(x => x.key !== k));
  const clear = () => save([]);
  const count = () => load().reduce((a, x) => a + x.qty, 0);
  const unit = it => PRICE[it.type];
  function totals(items = load()) {
    const sub = items.reduce((a, x) => a + unit(x) * x.qty, 0);
    const del = sub === 0 || sub >= FREE_OVER ? 0 : DELIVERY;
    return {sub, del, total: sub + del};
  }
  const rs = n => 'Rs ' + Math.round(n).toLocaleString('en-US');
  const title = it => it.type === 'bar' ? FLAVS[it.f].name : '3 pack';
  const detail = it => it.type === 'bar' ? 'Single bar · 60 g · 20 g protein' : it.fl.map(f => FLAVS[f].name).join(' + ');
  function sprite(el, f) {
    const b = BAR_BOXES[f], pad = 4, x = b[0] - pad, y = b[1] - pad, w = b[2] + pad * 2, h = b[3] + pad * 2;
    el.style.backgroundImage = 'url(assets/stride-sheet.webp)';
    el.style.backgroundRepeat = 'no-repeat';
    el.style.backgroundSize = `${SW / w * 100}% ${SH / h * 100}%`;
    el.style.backgroundPosition = `${x / (SW - w) * 100}% ${y / (SH - h) * 100}%`;
  }
  // keep every open tab in step
  addEventListener('storage', e => { if (e.key === KEY) dispatchEvent(new CustomEvent('cart:change')); });

  window.StrideCart = {FLAVS, PRICE, DELIVERY, FREE_OVER, load, add, setQty, remove, clear, count, unit, totals, rs, title, detail, sprite};
})();
