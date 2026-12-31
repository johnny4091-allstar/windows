// Buying a key: choose how many, pay on PayPal's or Stripe's page, come back to the key.
{
  const main = document.getElementById('main'), $ = s => main.querySelector(s), at = new URL(location.href), order = at.searchParams.get('order'), seen = at.searchParams.get('s') || at.searchParams.get('token') || ''; // Stripe's number for the payment, or PayPal's
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), many = (n, one, more) => n === 1 ? one : more;
  const get = async path => { try { const r = await fetch('/api/buy' + path); return {ok: r.ok, status: r.status, ...await r.json()}; } catch { return {ok: false, status: 0, error: 'There is no connection. Try again in a moment.'}; } };
  const help = mail => mail ? `<p class="soft small">Questions? Write to <a href="mailto:${esc(mail)}">${esc(mail)}</a>.</p>` : '';
  const size = f => (f.size / 1e9).toFixed(1) + ' GB';

  const shop = async () => {
    const s = await get('');
    if (!s.ok || !s.ways.length) {
      main.innerHTML = s.ok || s.status === 503 ? `<h2>The shop is not open yet</h2><p class="soft">You can try the desktop in your browser in the meantime.</p><a class="btn p" href="/try/">Try Upario</a>${help(s.mail)}` : `<h2>That did not work</h2><p class="soft">${esc(s.error)}</p><button class="btn p">Try again</button>`;
      const b = $('button'); if (b) b.onclick = () => location.reload(); return;
    }
    const money = c => new Intl.NumberFormat('en-US', {style: 'currency', currency: s.cur.toUpperCase(), minimumFractionDigits: c % 100 ? 2 : 0}).format(c / 100), each = n => n >= 10 && s.ten || n >= 3 && s.three || s.cents;
    const steps = [s.three && `3 or more: ${money(s.three)} each`, s.ten && `10 or more: ${money(s.ten)} each`].filter(Boolean).join('. ');
    const has = by => s.ways.find(w => w.by === by), by = {stripe: 'card', paypal: 'PayPal'}, tests = s.ways.filter(w => w.test).map(w => w.by), both = s.ways.length > 1;
    main.innerHTML = `${tests.length ? `<p class="note"><b>Test money${tests.length < s.ways.length ? ` with ${by[tests[0]]}` : ''}.</b> Only you see this. ${[tests.includes('stripe') && 'By card, use 4242 4242 4242 4242, any later date and any three numbers.', tests.includes('paypal') && 'For PayPal, sign in with a personal test account from Sandbox Accounts at developer.paypal.com.'].filter(Boolean).join(' ')}</p>` : ''}
      <div class="qty"><label for="n">Computers</label><span><button class="round" data-d="-1" aria-label="One less">&minus;</button><input id="n" type="number" inputmode="numeric" min="1" max="${s.most}" value="1"><button class="round" data-d="1" aria-label="One more">+</button></span></div>
      <p class="price"><b id="sum"></b><span id="per"></span></p>
      ${steps ? `<p class="soft">${steps}.</p>` : ''}<p class="save" id="save" hidden></p>
      <div class="pays">${has('stripe') ? '<button class="btn p" data-by="stripe"></button>' : ''}${has('paypal') ? '<button class="btn p pp" data-by="paypal"></button>' : ''}</div><p class="err" role="alert" hidden></p>
      <p class="soft small">You pay on a secure page by ${both ? 'Stripe or PayPal' : has('paypal') ? 'PayPal' : 'Stripe'}, and your key is here right after. One key works on one computer, and you can move it to a new one.</p>${help(s.mail)}`;
    const pays = [...main.querySelectorAll('[data-by]')], n = $('#n'), draw = tidy => {
      let c = Math.min(s.most, Math.max(1, Math.round(Number(n.value)) || 1)); if (tidy) n.value = c;
      const sum = c * each(c), less = c * s.cents - sum;
      $('#sum').textContent = money(sum); $('#per').textContent = c === 1 ? 'once, no subscription' : `${money(each(c))} for each, once`; $('#save').hidden = !less; $('#save').textContent = `You save ${money(less)}`; pays.forEach(b => b.textContent = b.dataset.by === 'paypal' ? 'Pay with PayPal' : both ? 'Pay by card' : `Pay ${money(sum)}`);
      $('[data-d="-1"]').disabled = c <= 1; $('[data-d="1"]').disabled = c >= s.most; return c;
    };
    n.oninput = () => draw(); n.onchange = () => draw(true); main.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { n.value = draw() + Number(b.dataset.d); draw(true); }); draw();
    const wait = on => pays.forEach(b => b.disabled = on);
    pays.forEach(b => b.onclick = async () => {
      const p = $('.err'); wait(true); p.hidden = true;
      try {
        const r = await fetch('/api/buy', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({count: draw(true), by: b.dataset.by})}), d = await r.json();
        if (!r.ok) throw new Error(d.error); location.href = d.url;
      } catch (x) { p.textContent = x instanceof TypeError || x instanceof SyntaxError ? 'There is no connection. Nothing was paid. Try again in a moment.' : x.message; p.hidden = false; wait(false); }
    });
    addEventListener('pageshow', e => { if (e.persisted) wait(false); });
  };

  const thanks = async (turn = 0) => {
    const o = await get(`/order?order=${encodeURIComponent(order)}&s=${encodeURIComponent(seen)}`);
    if (o.status === 402) { main.innerHTML = `<h2>The payment did not go through</h2><p class="soft">${esc(o.error)}</p><a class="btn p" href="/buy/">Pay another way</a>`; return; }
    if (!o.ok) {
      // Some ways to pay take a moment, so look again for a while.
      if (seen && turn < 20) { main.innerHTML = '<h2>Waiting for your payment</h2><p class="soft">This takes a few seconds. Your key appears here by itself.</p>'; return setTimeout(thanks, 3000, turn + 1); }
      main.innerHTML = `<h2>${o.status === 404 ? 'There is no paid order here yet' : 'That did not work'}</h2><p class="soft">${o.status === 404 ? 'If you just paid from a bank account, it can take a few days. Keep the address of this page and look again later.' : esc(o.error)}</p><button class="btn p">Look again</button>`;
      $('button').onclick = () => location.reload(); return;
    }
    const here = `${location.origin}/buy/?order=${order}`; history.replaceState(null, '', here);
    if (o.state !== 'paid') { main.innerHTML = `<h2>This order was paid back</h2><p class="soft">Order ${esc(o.name)}, ${esc(o.paid)}. ${many(o.n, 'Its key does', 'Its keys do')} not work any more.</p><a class="btn p" href="/buy/">Buy a new key</a>`; return; }
    const one = o.n === 1, text = `Thank you for buying Upario.\n\nYour license ${one ? 'key' : 'keys'}:\n${o.keys.join('\n')}\n\nType the key in during setup, or later in Settings, Licence. ${one ? 'It' : 'Each key'} works on one computer.\n\nSee ${one ? 'it' : 'them'} again: ${here}`;
    main.innerHTML = `${o.test ? '<p class="note"><b>Test money.</b> The key works. Pay the order back on the admin page when you are done.</p>' : ''}
      <h2>Thank you. Here ${one ? 'is your key' : 'are your keys'}.</h2>
      <ul class="keys">${o.keys.map(k => `<li>${esc(k)}</li>`).join('')}</ul>
      <div class="row"><button class="btn" id="copy">Copy ${one ? 'the key' : 'all keys'}</button><a class="btn" href="mailto:${encodeURIComponent(o.mail)}?subject=${encodeURIComponent('My Upario ' + many(o.n, 'key', 'keys'))}&body=${encodeURIComponent(text)}">Email ${one ? 'it' : 'them'} to me</a></div>
      <p class="soft small">Order ${esc(o.name)}, ${esc(o.paid)}. Keep the address of this page: it shows ${one ? 'your key' : 'your keys'} again at any time. Do not share it.</p>
      <div class="next">${o.file ? `<h3>Get Upario ${esc(o.file.version)}</h3><div class="row"><a class="btn p" href="/api/buy/setup?order=${order}">Download, ${size(o.file)}</a></div><p class="soft small">For a Windows 10 or 11 PC. On a Mac or Linux, <a href="/api/buy/iso?order=${order}">get the disc image</a>.</p>` : `<h3>The download is not there right now</h3><p class="soft small">Your ${one ? 'key works' : 'keys work'}. Open this page again later to get Upario.</p>${help(o.help)}`}
      <h3>Where the key goes</h3><ul><li>New computer: type it in when the setup asks.</li><li>Upario is already there: open Settings, then Licence.</li></ul></div>`;
    $('#copy').onclick = async e => { const b = e.currentTarget, was = b.textContent; try { await navigator.clipboard.writeText(o.keys.join('\n')); b.textContent = 'Copied'; } catch { b.textContent = 'Press and hold the key'; } setTimeout(() => b.textContent = was, 2200); };
  };
  if (!order && at.search) history.replaceState(null, '', at.pathname); // PayPal adds a number when somebody changes their mind there
  document.title = order ? 'Your Upario key' : document.title;
  order ? thanks() : shop();
}
