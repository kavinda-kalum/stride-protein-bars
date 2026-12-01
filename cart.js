/* STRIDE cart page */
(function () {
  const C = window.StrideCart, $ = s => document.querySelector(s);
  const LIGHT_TEXT = ['Chocolate', 'Berry Blast'];
  const icon = d => `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`;

  function badge() {
    const n = C.count(), b = $('#badge');
    b.textContent = n; b.classList.toggle('on', n > 0);
  }
  let toastT = 0;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200);
  }

  function thumb(it, cls = '') {
    const el = document.createElement('div');
    const fl = it.type === 'bar' ? [it.f] : it.fl;
    el.className = 'thumb ' + (it.type === 'bar' ? 'one' : 'pack') + ' ' + cls;
    el.style.setProperty('--c', C.FLAVS[fl[0]].c);
    fl.forEach(f => { const i = document.createElement('i'); C.sprite(i, f); el.appendChild(i); });
    return el;
  }

  let refocus = null;   // keep keyboard focus on the +/- button after the list redraws
  function render() {
    const items = C.load();
    $('#full').hidden = !items.length;
    $('#empty').hidden = !!items.length;
    badge();
    if (!items.length) return;

    const ul = $('#lines'); ul.innerHTML = '';
    items.forEach(it => {
      const li = document.createElement('li'); li.className = 'line'; li.dataset.key = it.key;
      li.appendChild(thumb(it));
      const info = document.createElement('div'); info.className = 'info';
      info.innerHTML = `<h3 class="disp"></h3><p></p><p class="each">${C.rs(C.unit(it))} each</p>`;
      info.querySelector('h3').textContent = C.title(it);
      info.querySelector('p').textContent = C.detail(it);
      li.appendChild(info);
      const right = document.createElement('div'); right.className = 'right';
      const name = C.title(it);
      right.innerHTML = `<span class="lt">${C.rs(C.unit(it) * it.qty)}</span>
        <div class="qty" role="group" aria-label="Quantity of ${name}">
          <button type="button" data-d="-1" aria-label="One fewer ${name}">${icon('M3 8h10')}</button>
          <output aria-live="polite">${it.qty}</output>
          <button type="button" data-d="1" aria-label="One more ${name}" ${it.qty >= 20 ? 'disabled' : ''}>${icon('M8 3v10M3 8h10')}</button>
        </div>
        <button type="button" class="rm">Remove</button>`;
      right.querySelectorAll('[data-d]').forEach(b => b.addEventListener('click', () => {
        const q = it.qty + Number(b.dataset.d);
        refocus = {key: it.key, d: b.dataset.d};
        if (q <= 0) { removeLine(li, it); return; }
        C.setQty(it.key, q);
      }));
      right.querySelector('.rm').addEventListener('click', () => removeLine(li, it));
      li.appendChild(right);
      ul.appendChild(li);
    });

    const t = C.totals(items);
    $('#sub').textContent = C.rs(t.sub);
    $('#del').textContent = t.del ? C.rs(t.del) : 'Free';
    $('#total').textContent = C.rs(t.total);
    $('#ctaTotal').textContent = C.rs(t.total);
    const left = C.FREE_OVER - t.sub;
    $('#freemsg').textContent = left > 0 ? `Add ${C.rs(left)} more for free delivery` : 'You get free delivery';
    $('#freebar').style.setProperty('--p', Math.min(100, t.sub / C.FREE_OVER * 100) + '%');
    if (refocus) { const b = document.querySelector(`[data-key="${refocus.key}"] [data-d="${refocus.d}"]`); if (b && !b.disabled) b.focus(); refocus = null; }
  }

  function removeLine(li, it) {
    li.classList.add('out');
    setTimeout(() => { C.remove(it.key); toast(`${C.title(it)} removed`); }, 220);
  }

  // quick add: one tile per flavour
  const qa = $('#qa');
  C.FLAVS.forEach((f, i) => {
    const b = document.createElement('button'); b.type = 'button';
    b.style.setProperty('--c', f.c);
    if (LIGHT_TEXT.includes(f.name)) b.style.setProperty('--t', '#fbf7f2');
    b.setAttribute('aria-label', `Add one ${f.name} bar, Rs ${C.PRICE.bar}`);
    b.innerHTML = '<i></i><b></b><em aria-hidden="true">+</em>';
    C.sprite(b.querySelector('i'), i);
    b.querySelector('b').textContent = f.name;
    b.addEventListener('click', () => { C.add({type: 'bar', f: i}); toast(`${f.name} added`); });
    qa.appendChild(b);
  });

  // empty state art
  [[2, -10], [3, 0], [5, 10]].forEach(([f, r]) => { const i = document.createElement('i'); C.sprite(i, f); i.style.setProperty('--rt', r + 'deg'); $('#emptyBars').appendChild(i); });

  addEventListener('cart:change', render);
  render();
})();
