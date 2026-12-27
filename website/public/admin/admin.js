// The owner's page: make licence keys, turn them off and on, see the free trials, set the price.
{
  const $ = (s, e = document) => e.querySelector(s), app = $('#app'), ask = $('#ask');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const logo = '<a class="logo" href="/"><img src="/icon.svg" alt="">upario</a>';
  const day = s => new Date(s).toLocaleDateString([], {year: 'numeric', month: 'short', day: 'numeric'});
  const S = {tab: 'keys', find: '', show: 'all', keys: [], trials: null, shop: {price: '', url: '', trial: 14}, made: null, state: '', sample: false};
  class Oops extends Error { constructor(m, status) { super(m); this.status = status; } }

  /* ---------- the real service, and one with sample keys that lives only in this page ---------- */
  const real = async (what, body) => {
    let r;
    try { r = await fetch('/api/admin/' + what, body ? {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(body)} : {}); } catch { throw new Oops('There is no connection. Try again in a moment.', 0); }
    const d = await r.json().catch(() => ({error: 'Something went wrong. Try again in a moment.'}));
    if (!r.ok) throw new Oops(d.error || 'Something went wrong. Try again in a moment.', r.status);
    return d;
  };
  const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', newKey = () => {
    const s = [...crypto.getRandomValues(new Uint8Array(24))].map(b => ABC[b & 31]).join('');
    return s + ABC[[...s].reduce((n, c, i) => (n + (i * 2 + 1) * ABC.indexOf(c)) % 32, 7)];
  };
  const tidy = k => k.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');
  const print = async k => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('updraft-licence:' + k)))].map(b => b.toString(16).padStart(2, '0')).join('');
  const sample = (() => {
    const list = [['Order 1007, Dana Reyes', 1, 1], ['Order 1006, Harbor Dental, 6 PCs', 1, 2], ['Order 1005, refunded', 0, 5], ['Order 1004, Theo Lindqvist', 1, 9], ['Order 1003, Fernhill Coffee', 1, 16], ['Order 1002, Priya Nair', 1, 23], ['My own PCs', 1, 40]]
      .map(([who, on, ago], i) => ({id: String(i), tail: newKey().slice(-5), who, on: !!on, pc: ['Dell XPS 13', 'HP ProDesk 400', '', 'Custom desktop', '', 'ThinkPad T14', 'HP Z2 Tower'][i], code: 'UP-42QX-9HVD-K7T' + 'M3AXPR8'[i], tries: i === 1 ? 2 : 0, since: new Date(Date.now() - ago * 864e5).toISOString(), at: new Date(Date.now() - ago * 864e5).toISOString()}));
    let shop = {price: '$29', url: 'https://example.com/buy', trial: 14};
    const trials = [['Office 2', 'UP-3XJR-8QCA-W2ME', 1], ['Kitchen PC', 'UP-7GMC-2PWE-X4RA', 4], ['Dell XPS 13', 'UP-42QX-9HVD-K7TM', 6], ['Lenovo Yoga 7', 'UP-K9TD-5HNB-6VYF', 11], ['ThinkPad X230', 'UP-R6VB-4TKP-9DGH', 39]].map(([name, code, ago], i) => ({id: 't' + i, name, code, at: new Date(Date.now() - ago * 864e5).toISOString(), ends: new Date(Date.now() + (14 - ago) * 864e5 - 36e5).toISOString()}));
    return async (what, b) => {
      if (what === 'make') { const made = Array.from({length: b.count}, newKey); for (const k of made) list.unshift({id: await print(k), tail: k.slice(-5), who: b.who.trim(), on: true, at: new Date().toISOString()}); return {made: made.map(k => k.match(/.{5}/g).join('-')), keys: [...list], sent: 'off'}; }
      if (what === 'change') { Object.assign(list.find(k => k.id === b.id), 'on' in b ? {on: b.on} : {who: b.who.trim()}); return {keys: [...list], sent: 'off'}; }
      if (what === 'free') { Object.assign(list.find(k => k.id === b.id), {pc: '', tries: 0}); return {keys: [...list]}; }
      if (what === 'trials') return {trials: [...trials]};
      if (what === 'more') { const t = trials.find(t => t.id === b.id); t.ends = new Date(Math.max(Date.now(), Date.parse(t.ends)) + 14 * 864e5).toISOString(); return {trials: [...trials]}; }
      if (what === 'shop') return {shop: shop = {...b}, sent: 'off'};
      return {keys: [...list], shop};
    };
  })();
  const call = (...a) => (S.sample ? sample : real)(...a);

  /* ---------- small things ---------- */
  let hush; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(hush); hush = setTimeout(() => t.classList.remove('on'), 2600); };
  const copy = async (text, said) => { try { await navigator.clipboard.writeText(text); toast(said); } catch { toast('Copying was blocked. Press and hold the key to copy it.'); } };
  const dialog = (html, go) => new Promise(done => {
    ask.innerHTML = `<form method="dialog">${html}</form>`; ask.returnValue = ''; $('[value=no]', ask).onclick = () => ask.close('no');
    ask.onclose = () => done(ask.returnValue === 'yes' ? go(new FormData($('form', ask))) : null); ask.showModal();
  });
  // Runs one change: says what went wrong, and goes back to the sign-in page if the owner was signed out.
  const run = async (b, fn) => { if (b) b.disabled = true; try { return await fn(); } catch (e) { if (e.status === 401 && app.dataset.at === 'main') { S.made ? toast('You were signed out. Copy your new key first, then reload the page.') : door(e.message); } else throw e; } finally { if (b) b.disabled = false; } };

  /* ---------- has the change reached the computers? ---------- */
  let round = 0;
  const STATE = {good: 'Computers can see your latest changes', busy: 'Sending to computers. This takes a few minutes.', bad: 'The update site did not take the change yet. Reload this page in a few minutes.', off: 'Not connected to the update site yet, so computers do not see changes made here', sample: 'Sample keys, so nothing is sent', '': 'Checking…'};
  const KIND = {good: 'good', busy: 'busy', bad: 'bad', off: 'bad', sample: ''};
  const state = s => { S.state = s; const e = $('.state'); if (e) { e.className = 'state ' + (KIND[s] || ''); e.textContent = STATE[s]; } };
  const follow = async (sent, tries = 24) => {
    if (S.sample) return state('sample');
    if (sent === 'off') return state('off');
    if (sent === 'failed') return state('bad');
    const mine = ++round; if (sent) state('busy');
    for (let i = 0; i < (sent ? tries : 1); i++) {
      if (sent) await new Promise(y => setTimeout(y, 15000));
      if (mine !== round) return;
      const r = await real('arrived').catch(() => ({arrived: null}));
      if (mine !== round) return;
      if (r.arrived) return state('good');
      if (!sent) return state(r.arrived === false ? 'off' : 'bad');
    }
    state('bad');
  };

  /* ---------- pages ---------- */
  const door = (msg = '') => {
    app.dataset.at = 'door';
    app.innerHTML = `<div class="gate"><div class="art">${logo}</div><form><h1>Upario admin</h1><label>Password<input type="password" name="password" autocomplete="current-password" required></label><p class="err" role="alert" ${msg ? '' : 'hidden'}>${esc(msg)}</p><button class="btn p">Sign in</button></form></div>`;
    const f = $('form', app); $('input', f).focus();
    f.onsubmit = async e => { e.preventDefault(); const b = $('button', f), p = $('.err', f); try { await run(b, () => real('in', {password: f.password.value})); await open(); } catch (x) { p.textContent = x.message; p.hidden = false; f.password.select(); } };
  };
  const unset = () => {
    app.dataset.at = 'unset';
    app.innerHTML = `<div class="gate"><div class="art">${logo}</div><div class="box"><h1>Upario admin</h1><p>This page is not switched on yet. It needs your password first, so nobody else can make keys.</p><button class="btn p" id="look">Look around with sample keys</button><p class="hint">Sample keys are made up. They stay on this page and do not work on a computer.</p></div></div>`;
    $('#look').onclick = () => { S.sample = true; open(); };
  };
  const open = async () => { const d = await call('keys'); S.keys = d.keys; S.shop = d.shop; main(); S.sample ? state('sample') : follow(); };

  const rows = async () => {
    const q = S.find.trim().toLowerCase(), k = tidy(S.find), whole = k.length === 25 ? await print(k) : '';
    const hit = S.keys.filter(r => (S.show === 'all' || r.on === (S.show === 'on')) && (!q || (whole ? r.id === whole : r.who.toLowerCase().includes(q) || r.tail.toLowerCase().includes(q) || (r.pc || '').toLowerCase().includes(q) || (r.pc ? r.code : '').toLowerCase().includes(q))));
    const l = $('.list'); if (!l) return;
    l.innerHTML = hit.map(r => `<li class="${r.on ? '' : 'off'}" data-id="${esc(r.id)}"><span class="tail" title="The last 5 characters">…${esc(r.tail)}</span><span class="who">${esc(r.who) || '<span class="soft">No name</span>'}</span><span class="pc">${r.pc ? `<b>${esc(r.pc)}</b><small class="soft">${esc(r.code)}, since ${esc(day(r.since))}</small>${r.tries ? `<small class="err">Also tried on ${r.tries} other ${r.tries === 1 ? 'computer' : 'computers'}</small>` : ''}` : `<span class="soft">Not used yet</span><small class="soft">Made ${esc(day(r.at))}</small>`}</span>${r.pc ? `<button class="btn s free" aria-label="Free the key ending in ${esc(r.tail)}">Free it</button>` : '<span class="free"></span>'}<button class="btn s edit" aria-label="Rename the key ending in ${esc(r.tail)}">Rename</button><button class="sw" role="switch" aria-checked="${r.on}" aria-label="Key ending in ${esc(r.tail)}"><i></i>${r.on ? 'On' : 'Off'}</button></li>`).join('') || `<li class="none">${S.keys.length ? 'No key matches that.' : 'No keys yet. Make your first one above.'}</li>`;
    const on = S.keys.filter(r => r.on).length; $('#count').textContent = `${S.keys.length} ${S.keys.length === 1 ? 'key' : 'keys'}, ${on} on`;
  };
  const madeBox = () => {
    const m = S.made, one = m?.keys.length === 1, e = $('#made'); if (!e) return;
    e.innerHTML = !m ? '' : `<section class="made" aria-label="New keys"><div><h2>${one ? 'Your new key' : m.keys.length + ' new keys'}${m.who ? ' for ' + esc(m.who) : ''}</h2><p>Copy ${one ? 'it' : 'them'} now. The whole key is shown only this once.</p></div><ul>${m.keys.map(k => `<li>${esc(k)}</li>`).join('')}</ul><div class="row"><button class="btn" id="ck">Copy ${one ? 'key' : 'all keys'}</button><button class="btn" id="cm">Copy message for the buyer</button><button class="btn quiet" id="ok">I have copied ${one ? 'it' : 'them'}</button></div></section>`;
    if (!m) return;
    $('#ck').onclick = () => copy(m.keys.join('\n'), one ? 'Key copied' : 'Keys copied');
    $('#cm').onclick = () => copy(`Thank you for buying Upario.\n\nYour license ${one ? 'key' : 'keys'}:\n${m.keys.join('\n')}\n\nOn your Upario computer, open Settings, then Licence, and type the key in. ${one ? 'The key' : 'Each key'} works on one computer. Keep this message in case you need the key again.`, 'Message copied');
    $('#ok').onclick = () => { S.made = null; madeBox(); };
  };
  const main = () => {
    app.dataset.at = 'main';
    app.innerHTML = `<div class="frame"><header class="side">${logo}<nav aria-label="Admin"><button data-tab="keys">License keys</button><button data-tab="trials">Free trials</button><button data-tab="shop">Price and trial</button></nav><button class="leave">${S.sample ? 'Close samples' : 'Sign out'}</button></header><main></main></div>`;
    $('.leave').onclick = async () => { if (S.made && !confirmLeave()) return; if (!S.sample) await real('out', {}).catch(() => {}); location.reload(); };
    app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { S.tab = b.dataset.tab; tab(); });
    tab();
  };
  let warned = false; const confirmLeave = () => { if (warned) return true; warned = true; toast('Copy your new key first. Press again to leave anyway.'); setTimeout(() => warned = false, 4000); return false; };
  const tab = () => {
    app.querySelectorAll('[data-tab]').forEach(b => b.dataset.tab === S.tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    const m = $('main'), top = t => `${S.sample ? '<p class="note warn"><b>These are samples.</b> Nothing here is saved, and the keys do not work.</p>' : ''}<div class="head"><h1>${t}</h1><p class="state" role="status"></p></div>`;
    if (S.tab === 'keys') {
      m.innerHTML = `${top('License keys')}<section class="card new"><h2>Make a key</h2><form><label>Who is it for?<input name="who" maxlength="80" placeholder="Order 1008, or a name" autocomplete="off"></label><label>How many?<input name="count" type="number" inputmode="numeric" min="1" max="100" value="1" required></label><button class="btn p">Make key</button><p class="err" role="alert" hidden></p></form></section><div id="made"></div><section class="card"><div class="head"><h2 id="count"></h2></div><div class="tools" ><input type="search" id="find" placeholder="Name, computer, last 5 or whole key" aria-label="Find a key" autocomplete="off"><div class="seg" role="group" aria-label="Show">${[['all', 'All'], ['on', 'On'], ['off', 'Off']].map(([k, t]) => `<button data-show="${k}" aria-pressed="${S.show === k}">${t}</button>`).join('')}</div></div><ul class="list"></ul></section>`;
      const f = $('.new form'), er = $('.err', f);
      f.onsubmit = async e => { e.preventDefault(); er.hidden = true; if (S.made && !confirmLeave()) return; warned = false;
        try { const who = f.who.value, d = await run($('.btn', f), () => call('make', {who, count: Number(f.count.value)})); if (!d) return; S.made = {keys: d.made, who: who.trim()}; S.keys = d.keys; f.reset(); madeBox(); rows(); follow(d.sent); $('#made').scrollIntoView({block: 'nearest'}); } catch (x) { er.textContent = x.message; er.hidden = false; } };
      const q = $('#find'); q.value = S.find; q.oninput = () => { S.find = q.value; rows(); };
      app.querySelectorAll('[data-show]').forEach(b => b.onclick = () => { S.show = b.dataset.show; app.querySelectorAll('[data-show]').forEach(x => x.setAttribute('aria-pressed', x === b)); rows(); });
      $('.list').onclick = async e => {
        const b = e.target.closest('button'), r = b && S.keys.find(k => k.id === b.closest('li').dataset.id); if (!r) return;
        const save = async to => { try { const d = await run(b, () => call('change', {id: r.id, ...to})); if (!d) return; S.keys = d.keys; rows(); if ('on' in to) { toast(`The key ending in ${r.tail} is ${to.on ? 'on' : 'off'}`); follow(d.sent); } } catch (x) { toast(x.message); } };
        if (b.classList.contains('edit')) return dialog(`<h2>Who has the key ending in ${esc(r.tail)}?</h2><input name="who" maxlength="80" value="${esc(r.who)}" aria-label="Name" autocomplete="off"><div class="row"><button class="btn" type="button" value="no">Cancel</button><button class="btn p" value="yes">Save</button></div>`, d => save({who: d.get('who')}));
        if (b.classList.contains('free')) return dialog(`<h2>Free the key ending in ${esc(r.tail)}?</h2><p>${esc(r.pc)} loses its licence within a day and goes back to its trial. The key can then be typed in on another computer. Use this when a customer's computer broke or was sold.</p><div class="row"><button class="btn" type="button" value="no" autofocus>Cancel</button><button class="btn p" value="yes">Free the key</button></div>`, async () => { try { const d = await run(b, () => call('free', {id: r.id})); if (!d) return; S.keys = d.keys; rows(); toast('The key can be used on another computer'); } catch (x) { toast(x.message); } });
        if (!r.on) return save({on: true});
        dialog(`<h2>Turn off the key ending in ${esc(r.tail)}?</h2><p>${r.who ? esc(r.who) + '. ' : ''}Computers with this key keep working and keep their files. Once the trial is over, they stop getting new versions of Upario. You can turn it on again.</p><div class="row"><button class="btn" type="button" value="no" autofocus>Cancel</button><button class="btn bad" value="yes">Turn off</button></div>`, () => save({on: false}));
      };
      madeBox(); rows();
    } else if (S.tab === 'trials') {
      m.innerHTML = `${top('Free trials')}<section class="card"><div class="head"><h2 id="count">One moment…</h2></div><ul class="list trials"></ul><p class="soft">Every computer that started a free trial. A computer gets one, also after Upario is installed again.</p></section>`;
      const l = $('.trials'), show = () => {
        const at = Date.now(), bought = new Map(S.keys.filter(k => k.pc && k.on).map(k => [k.code, k.tail])), left = t => Math.ceil((Date.parse(t.ends) - at) / 864e5), n = S.trials.filter(t => !bought.has(t.code) && left(t) > 0).length, b = S.trials.filter(t => bought.has(t.code)).length;
        $('#count').textContent = S.trials.length ? `${n} trying now, ${b} bought a key, ${S.trials.length - n - b} ended` : 'No trials yet';
        l.innerHTML = S.trials.map(t => {const d = left(t), k = bought.get(t.code); return `<li data-id="${esc(t.id)}"><span class="pc"><b>${esc(t.name)}</b><small class="soft">${esc(t.code)}</small></span><span class="pc"><span>${k ? `Bought a key, …${esc(k)}` : d > 0 ? `${d} ${d === 1 ? 'day' : 'days'} left` : `Ended ${esc(day(t.ends))}`}</span><small class="soft">Started ${esc(day(t.at))}</small></span>${k ? '<span></span>' : '<button class="btn s more">Give 14 more days</button>'}</li>`;}).join('') || '<li class="none">A computer shows up here when it starts its free trial.</li>';
      };
      l.onclick = async e => { const b = e.target.closest('.more'); if (!b) return; try { const d = await run(b, () => call('more', {id: b.closest('li').dataset.id})); if (!d) return; S.trials = d.trials; if (l.isConnected) show(); toast('14 more days. The computer notices within 6 hours.'); } catch (x) { toast(x.message); } };
      if (S.trials) show();
      run(null, () => call('trials')).then(d => { if (!d) return; S.trials = d.trials; if (l.isConnected) show(); }).catch(e => { if (l.isConnected) $('#count').textContent = e.message; });
    } else {
      const s = S.shop;
      m.innerHTML = `${top('Price and trial')}<section class="card shop"><form><label>Price<small>What buyers see on the website and on their computer, such as $29.</small><input name="price" maxlength="40" value="${esc(s.price)}" autocomplete="off"></label><label>Where people pay<small>The link to your payment page. Leave it empty to hide the Buy button.</small><input name="url" type="url" maxlength="500" placeholder="https://" value="${esc(s.url)}" autocomplete="off"></label><label>Free trial, in days<small>How long a new computer gets new versions without a key.</small><input name="trial" type="number" inputmode="numeric" min="0" max="365" required value="${esc(s.trial)}"></label><p class="err" role="alert" hidden></p><div><button class="btn p">Save</button></div></form></section>`;
      const f = $('.shop form'), er = $('.err', f);
      f.onsubmit = async e => { e.preventDefault(); er.hidden = true; try { const d = await run($('.btn', f), () => call('shop', {price: f.price.value, url: f.url.value, trial: Number(f.trial.value)})); if (!d) return; S.shop = d.shop; toast('Saved'); follow(d.sent); } catch (x) { er.textContent = x.message; er.hidden = false; } };
    }
    state(S.state);
  };
  addEventListener('beforeunload', e => { if (S.made && !S.sample) e.preventDefault(); });

  real('me').then(d => !d.ready ? unset() : d.in ? open() : door()).catch(e => { if (e.status === 404 || e.status === 503) return unset(); app.innerHTML = `<p class="wait">${esc(e.message)}</p>`; });
}
