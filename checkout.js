/* STRIDE checkout page */
(function () {
  const C = window.StrideCart, $ = s => document.querySelector(s);
  const DISTRICTS = ['Ampara','Anuradhapura','Badulla','Batticaloa','Colombo','Galle','Gampaha','Hambantota','Jaffna','Kalutara','Kandy','Kegalle','Kilinochchi',
    'Kurunegala','Mannar','Matale','Matara','Monaragala','Mullaitivu','Nuwara Eliya','Polonnaruwa','Puttalam','Ratnapura','Trincomalee','Vavuniya'];
  const sel = $('#district');
  DISTRICTS.forEach(d => { const o = document.createElement('option'); o.value = o.textContent = d; sel.appendChild(o); });

  function badge() { const n = C.count(), b = $('#badge'); b.textContent = n; b.classList.toggle('on', n > 0); }

  function thumb(it) {
    const el = document.createElement('div');
    const fl = it.type === 'bar' ? [it.f] : it.fl;
    el.className = 'thumb ' + (it.type === 'bar' ? 'one' : 'pack');
    el.style.setProperty('--c', C.FLAVS[fl[0]].c);
    fl.forEach(f => { const i = document.createElement('i'); C.sprite(i, f); el.appendChild(i); });
    return el;
  }

  let placed = false;
  function render() {
    badge();
    if (placed) return;
    const items = C.load();
    $('#flow').hidden = !items.length;
    $('#empty').hidden = !!items.length;
    if (!items.length) return;
    const ul = $('#mini'); ul.innerHTML = '';
    items.forEach(it => {
      const li = document.createElement('li');
      li.appendChild(thumb(it));
      const d = document.createElement('div');
      d.innerHTML = '<span></span><small></small>';
      d.querySelector('span').textContent = `${C.title(it)} × ${it.qty}`;
      d.querySelector('small').textContent = it.type === 'pack' ? C.detail(it) : 'Single bar';
      li.appendChild(d);
      const q = document.createElement('span'); q.className = 'q'; q.textContent = C.rs(C.unit(it) * it.qty);
      li.appendChild(q);
      ul.appendChild(li);
    });
    const t = C.totals(items);
    $('#sub').textContent = C.rs(t.sub);
    $('#del').textContent = t.del ? C.rs(t.del) : 'Free';
    $('#total').textContent = C.rs(t.total);
    $('#placeTotal').textContent = C.rs(t.total);
  }

  /* ---------- validation: errors sit under their own field ---------- */
  const rules = {
    name: v => v.trim().length >= 2 || 'Enter your full name.',
    phone: v => /^(?:\+94|0094|0)?7\d{8}$/.test(v.replace(/[\s-]/g, '')) || 'Enter a Sri Lankan mobile number, for example 071 234 5678.',
    email: v => !v.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) || 'Check the email address, or leave it empty.',
    address: v => v.trim().length >= 5 || 'Enter your house number and street.',
    city: v => v.trim().length >= 2 || 'Enter your city or town.',
    district: v => !!v || 'Choose your district.',
  };
  function check(id) {
    const el = document.getElementById(id), res = rules[id](el.value), ok = res === true;
    el.setAttribute('aria-invalid', ok ? 'false' : 'true');
    document.getElementById(id + '-err').textContent = ok ? '' : res;
    return ok;
  }
  Object.keys(rules).forEach(id => {
    const el = document.getElementById(id);
    el.addEventListener('blur', () => { if (el.value || el.getAttribute('aria-invalid')) check(id); });
    el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') check(id); });
  });

  $('#form').addEventListener('submit', e => {
    e.preventDefault();
    const bad = Object.keys(rules).filter(id => !check(id));
    if (bad.length) { document.getElementById(bad[0]).focus(); return; }
    const items = C.load(); if (!items.length) { render(); return; }
    const t = C.totals(items), f = new FormData(e.target);
    const no = 'STR-' + Date.now().toString(36).toUpperCase().slice(-6);
    const order = {no, at: new Date().toISOString(), items, totals: t, pay: f.get('pay'),
      name: f.get('name').trim(), phone: f.get('phone').trim(), email: f.get('email').trim(),
      address: f.get('address').trim(), city: f.get('city').trim(), district: f.get('district'), note: f.get('note').trim()};
    try { localStorage.setItem('stride-last-order', JSON.stringify(order)); } catch (err) {}
    placed = true;
    C.clear();
    $('#flow').hidden = true; $('#empty').hidden = true;
    const first = order.name.split(' ')[0];
    $('#orderNo').textContent = 'Order ' + no;
    $('#doneMsg').textContent = order.pay === 'bank'
      ? `Thanks, ${first}. We'll text the bank details to ${order.phone}. Your bars ship to ${order.city} once the transfer clears.`
      : `Thanks, ${first}. Your bars ship to ${order.city === order.district ? order.city : order.city + ', ' + order.district} in 2 to 4 working days. Pay the courier in cash.`;
    $('#doneTotal').textContent = 'Total ' + C.rs(t.total);
    const done = $('#done'); done.hidden = false; done.focus();
    scrollTo({top: 0, behavior: 'smooth'});
  });

  addEventListener('cart:change', render);
  render();
})();
