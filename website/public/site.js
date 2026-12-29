{
  // The price, the trial and the place to buy come from the admin page.
  const $ = id => document.getElementById(id);
  fetch('/api/shop').then(r => r.ok ? r.json() : null).then(s => {
    if (!s) return;
    if (s.price) $('price').textContent = s.price;
    if (s.trial > 0) $('trial').textContent = `${s.trial} ${s.trial === 1 ? 'day' : 'days'} free, once for each computer`;
    if (/^https:\/\//.test(s.url || '') || (s.url || '').startsWith(location.origin + '/')) { $('buy').href = s.url; $('buy').hidden = false; }
  }).catch(() => {});
  // A download for everyone, once the owner says so.
  fetch('/api/buy').then(r => r.ok ? r.json() : null).then(s => {
    if (!s?.file) return;
    $('dl').innerHTML = `<b>Upario ${s.file.version.replace(/[^\d.]/g, '')} is ready.</b> ${(s.file.size / 1e9).toFixed(1)} GB, for a Windows 10 or 11 PC. On a Mac or Linux, <a href="/api/buy/iso">get the disc image</a>.`;
    const b = $('dl').nextElementSibling; b.textContent = 'Download Upario'; b.href = '/api/buy/setup';
  }).catch(() => {});
}
