{
  // The price, the trial and the place to buy come from the admin page.
  const $ = id => document.getElementById(id);
  fetch('/api/shop').then(r => r.ok ? r.json() : null).then(s => {
    if (!s) return;
    if (s.price) $('price').textContent = s.price;
    if (s.trial > 0) $('trial').textContent = `${s.trial} ${s.trial === 1 ? 'day' : 'days'} free, once for each computer`;
    if (/^https:\/\//.test(s.url || '')) { $('buy').href = s.url; $('buy').hidden = false; }
  }).catch(() => {});
}
