// Checks the shop against a pretend Stripe and a pretend GitHub: node test-shop.mjs. No real money and no real service is involved.
import assert from 'node:assert/strict';
import {createHash, createHmac, randomBytes} from 'node:crypto';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start} from './dev.mjs';

const real = globalThis.fetch, sessions = new Map(), pays = new Map(), hooks = [], asked = []; let refuse = '', slow = 0;
const answer = (d, status = 200) => new Response(JSON.stringify(d), {status, headers: {'content-type': 'application/json'}});
globalThis.fetch = async (u, o = {}) => {
  const url = new URL(String(u));
  if (url.host === 'api.github.com') {
    if (!/^Bearer github_pat_/.test(o.headers.authorization)) return answer({}, 401);
    if (url.pathname.endsWith('/latest')) return answer({tag_name: 'v0.9.0', assets: [{name: 'Upario-Setup.exe', size: 1.2e9, url: 'https://api.github.com/assets/1'}, {name: 'upario-0.9.0-amd64.iso', size: 1.1e9, url: 'https://api.github.com/assets/2'}, {name: 'upario-0.9.0-amd64.iso.sha256', size: 90, url: 'https://api.github.com/assets/3'}]});
    return new Response(null, {status: 302, headers: {location: 'https://release-assets.githubusercontent.com/file' + url.pathname.slice(-1)}});
  }
  if (url.host !== 'api.stripe.com') return real(u, o);
  const p = url.pathname.replace('/v1/', ''), b = Object.fromEntries(new URLSearchParams(o.body || '')), test = o.headers.authorization.includes('_test_'); asked.push([o.method, p, b, o.headers]);
  if (slow) await new Promise(y => setTimeout(y, slow));
  if (refuse) return answer({error: {message: refuse}}, refuse === 'who' ? 401 : 400);
  if (p === 'checkout/sessions') {
    const id = `cs_${test ? 'test' : 'live'}_` + randomBytes(20).toString('hex'), pi = 'pi_' + randomBytes(8).toString('hex'), n = Number(b['line_items[0][quantity]']);
    sessions.set(id, {id, client_reference_id: b.client_reference_id, metadata: {upario: b['metadata[upario]'], n: b['metadata[n]']}, payment_status: 'unpaid', livemode: !test, amount_total: n * Number(b['line_items[0][price_data][unit_amount]']), currency: b['line_items[0][price_data][currency]'], payment_intent: pi, created: Math.floor(Date.now() / 1000), customer_details: null});
    pays.set(pi, {metadata: {upario: b['payment_intent_data[metadata][upario]']}, latest_charge: {refunded: false, amount_refunded: 0}});
    return answer({id, url: 'https://checkout.stripe.com/c/pay/' + id});
  }
  if (p.startsWith('checkout/sessions/')) {const s = sessions.get(p.slice(18)); return s ? answer(s) : answer({error: {message: 'No such session', code: 'resource_missing'}}, 404);}
  if (p.startsWith('payment_intents/')) return pays.has(p.slice(16)) ? answer(pays.get(p.slice(16))) : answer({error: {message: 'none'}}, 404);
  if (p === 'refunds') {const c = pays.get(b.payment_intent).latest_charge; if (c.refunded) return answer({error: {message: 'Already', code: 'charge_already_refunded'}}, 400); c.refunded = true; c.amount_refunded = 1; return answer({id: 're_1'});}
  if (p === 'webhook_endpoints' && o.method === 'GET') return answer({data: hooks});
  if (p === 'webhook_endpoints') {const h = {id: 'we_' + hooks.length, url: b.url, secret: 'whsec_' + randomBytes(9).toString('hex'), events: Object.keys(b).filter(k => k.startsWith('enabled_events')).length}; hooks.push(h); return answer(h);}
  if (p.startsWith('webhook_endpoints/') && o.method === 'DELETE') {hooks.splice(hooks.findIndex(h => h.id === p.slice(18)), 1); return answer({deleted: true});}
  return answer({error: {message: 'unknown ' + p}}, 404);
};

const folder = await mkdtemp(join(tmpdir(), 'upario-shop-')), env = {ADMIN_PASSWORD: 'a long test password'}, s = await start({folder, env}), base = `http://localhost:${s.port}`;
let jar = '', n = 0; const ok = (what, v) => {assert.ok(v, what); n++;};
const get = async (p, cookie = jar) => {const r = await real(base + p, {headers: {cookie}, redirect: 'manual'}); return [r.status, await r.json().catch(() => null), r];};
const post = async (p, body, cookie = jar, more = {}) => {const r = await real(base + p, {method: 'POST', headers: {'content-type': 'application/json', origin: base, cookie, ...more}, body: JSON.stringify(body)}); const c = r.headers.get('set-cookie'); if (c) jar = c.split(';')[0]; return [r.status, await r.json().catch(() => null)];};
const admin = (w, b) => post('/api/admin/' + w, b), print = k => createHash('sha256').update('updraft-licence:' + k.replace(/-/g, '')).digest('hex');
const active = async () => (await get('/api/keys'))[1].active, link = u => new URL(sessions.get(u.split('/').pop()) ? u : 'x:').pathname.split('/').pop();
const call = async (type, object, {live = true, at = Date.now() / 1000 | 0, secret = hooks.at(-1)?.secret, change = x => x} = {}) => {const t = JSON.stringify({type, livemode: live, data: {object}}), v = createHmac('sha256', secret).update(`${at}.${t}`).digest('hex'); return (await real(base + '/api/paid', {method: 'POST', headers: {'stripe-signature': `t=${at},v0=${'0'.repeat(64)},v1=${v}`}, body: change(t)})).status;};
const settings = {one: 60, three: 54, ten: '48', cur: 'usd', mail: 'help@upario.example', trial: 14, free: false, url: ''};
try {
  await post('/api/admin/in', {password: env.ADMIN_PASSWORD});
  // Before anything is set up.
  let [st, d] = await get('/api/buy'); ok('closed at first', st === 200 && !d.open && !d.file); ok('nobody can buy', (await post('/api/buy', {count: 1}, ''))[0] === 503);
  ok('not open without Stripe', (await admin('open', {on: true}))[0] === 400);
  for (const w of ['orders']) ok(w + ' needs sign-in', (await get('/api/admin/' + w, ''))[0] === 401); for (const w of ['open', 'back', 'shop']) ok(w + ' needs sign-in', (await post('/api/admin/' + w, {on: true}, ''))[0] === 401);
  env.STRIPE_KEY = 'sk_live_' + 'a'.repeat(24);
  ok('not open without a price', (await admin('open', {on: true}))[0] === 400);
  for (const b of [{one: 'x'}, {one: -5}, {one: 0.2}, {one: 20000}, {three: 70}, {ten: 55}, {cur: 'xyz'}, {mail: 'a b@c'}, {mail: 'no'}, {free: true}]) ok('bad setting ' + JSON.stringify(b), (await admin('shop', {...settings, ...b}))[0] === 400);
  [st, d] = await admin('shop', {...settings, mail: ''}); ok('price saved', st === 200 && d.shop.price === '$60' && d.shop.url === '' && d.sale.cents === 6000 && d.sale.ten === 4800 && d.sale.mode === 'live');
  ok('live needs an address for questions', /email/.test((await admin('open', {on: true}))[1].error)); await admin('shop', settings);
  ok('and a download', /download/.test((await admin('open', {on: true}))[1].error)); ok('nothing was asked of Stripe so far', !asked.length);
  env.DOWNLOAD_TOKEN = 'github_pat_' + 'b'.repeat(30); refuse = 'who'; ok('a wrong Stripe key', /STRIPE_KEY/.test((await admin('open', {on: true}))[1].error) && !(await get('/api/buy'))[1].open); refuse = '';
  hooks.push({id: 'we_old', url: base + '/api/paid', secret: 'old'}, {id: 'we_other', url: 'https://other.example/x', secret: 'other'});
  [st, d] = await admin('open', {on: true}); ok('open', st === 200 && d.sale.open && d.sale.hook && d.shop.url === base + '/buy/' && d.sale.file.version === '0.9.0');
  ok('Stripe knows where to call, once', hooks.length === 2 && hooks.filter(h => h.url === base + '/api/paid').length === 1 && hooks.some(h => h.id === 'we_other') && hooks.at(-1).events === 5);
  ok('computers hear where to buy', JSON.stringify((await get('/api/keys'))[1].shop) === JSON.stringify({price: '$60', url: base + '/buy/', trial: 14}));
  ok('the price can change while it is open', (await admin('shop', {...settings, one: 59.99, three: '', ten: ''}))[1].shop.price === '$59.99' && (await get('/api/shop'))[1].url === base + '/buy/' && (await admin('shop', {...settings, one: '', three: '', ten: ''}))[0] === 400); await admin('shop', settings);
  // Buying.
  for (const count of [0, 51, 1.5, 'x', null, -1]) ok('count ' + count, (await post('/api/buy', {count}, ''))[0] === 400);
  ok('not from another website', (await post('/api/buy', {count: 1}, '', {origin: 'https://evil.example'}))[0] === 403);
  [st, d] = await get('/api/buy', ''); ok('open for everyone', d.open && !d.test && d.cents === 6000 && d.most === 50 && !JSON.stringify(d).includes('sk_live'));
  for (const [count, each] of [[1, 6000], [2, 6000], [3, 5400], [9, 5400], [10, 4800], [50, 4800]]) {await post('/api/buy', {count}, ''); const b = asked.at(-1)[2]; ok(count + ' cost', b['line_items[0][price_data][unit_amount]'] === String(each) && b['line_items[0][quantity]'] === String(count) && b.mode === 'payment');}
  [st, d] = await post('/api/buy', {count: 2}, ''); const cs = link(d.url), S1 = sessions.get(cs), o1 = S1.client_reference_id, sent = asked.at(-1); ok('to Stripe', d.url.startsWith('https://checkout.stripe.com/') && /^[\w-]{32}$/.test(o1) && sent[2].success_url === `${base}/buy/?order=${o1}&s={CHECKOUT_SESSION_ID}` && sent[3]['idempotency-key'] === o1 && sent[3]['stripe-version'] === '2026-12-16.endive');
  const page = (o, s = '') => get(`/api/buy/order?order=${o}&s=${s}`, ''), before = (await active()).length;
  ok('no key before paying', (await page(o1, cs))[0] === 404 && (await page(o1))[0] === 404 && (await active()).length === before); ok('no download either', (await get('/api/buy/setup?order=' + o1, ''))[0] === 403 && (await get('/api/buy/setup', ''))[0] === 403);
  S1.payment_status = 'paid'; S1.customer_details = {name: 'Dana <b>Reyes</b>', email: 'dana@example.com'};
  ok('a wrong pair', (await page('x'.repeat(32), cs))[0] === 404);
  const [r1, r2, r3] = await Promise.all([page(o1, cs), page(o1, cs), call('checkout.session.completed', {id: cs})]); ok('the page and Stripe at the same moment', r3 === 200 && r1[0] === 200 && r1[1].keys.length === 2 && r1[1].keys.join() === r2[1].keys.join());
  const K = r1[1].keys; ok('real keys, that work', new Set(K).size === 2 && K.every(k => /^([0-9A-HJKMNP-TV-Z]{5}-){4}[0-9A-HJKMNP-TV-Z]{5}$/.test(k)) && (await active()).length === before + 2 && (await Promise.all(K.map(async k => (await active()).includes(print(k))))).every(Boolean));
  ok('the same again later, without Stripe', (refuse = 'away', (await page(o1))[1].keys.join() === K.join()) && !(refuse = '')); ok('what it says', r1[1].paid === '$120' && r1[1].mail === 'dana@example.com' && r1[1].file.version === '0.9.0' && !r1[1].test);
  const nonce = randomBytes(9).toString('base64url') + 'aaaa', lock = await (await real(base + '/api/activate', {method: 'POST', body: JSON.stringify({do: 'lock', key: K[0].replace(/-/g, ''), nonce, parts: ['a', 'b', 'c', 'd'].map(x => x.repeat(32)), name: 'PC', code: 'UP-0000-0000-0000'})})).json(); ok('a computer takes it at once', JSON.parse(lock.body).state === 'ok');
  let L = (await get('/api/admin/orders'))[1].orders; ok('the owner sees it once', L.length === 1 && L[0].who === 'Dana <b>Reyes</b>' && L[0].cents === 12000 && L[0].ids.join() === K.map(print).join() && L[0].live); d = (await get('/api/admin/keys'))[1]; ok('and the keys have a name', d.keys.filter(k => k.who.includes('order ' + r1[1].name)).length === 2 && !JSON.stringify(d).includes(K[0].replace(/-/g, '')));
  let f = await get('/api/buy/setup?order=' + o1, ''); ok('a buyer gets the download', f[0] === 302 && f[2].headers.get('location') === 'https://release-assets.githubusercontent.com/file1' && (await get('/api/buy/iso?order=' + o1, ''))[2].headers.get('location').endsWith('file2')); ok('nothing else', (await get('/api/buy/sha256?order=' + o1, ''))[0] === 404);
  // Calls that are not from Stripe, and other things sold with the same account.
  [st, d] = await post('/api/buy', {count: 1}, ''); const c2 = link(d.url), S2 = sessions.get(c2), o2 = S2.client_reference_id; S2.payment_status = 'paid'; S2.customer_details = {name: 'Theo', email: 't@example.com'};
  ok('wrong seal', await call('checkout.session.completed', {id: c2}, {secret: 'whsec_wrong'}) === 400 && await call('checkout.session.completed', {id: c2}, {change: t => t + ' '}) === 400 && await call('checkout.session.completed', {id: c2}, {at: (Date.now() / 1000 | 0) - 400}) === 400 && (await real(base + '/api/paid', {method: 'POST', body: '{}'})).status === 400 && (await page(o2))[0] === 404);
  ok('test money while it is live', await call('checkout.session.completed', {id: c2}, {live: false}) === 200 && (await page(o2))[0] === 404);
  refuse = 'busy'; ok('Stripe tries again when something was wrong', await call('checkout.session.completed', {id: c2}) === 500); refuse = ''; ok('and then it works', await call('checkout.session.completed', {id: c2}) === 200 && (await page(o2))[1].keys.length === 1); await call('checkout.session.completed', {id: c2}); ok('a second call changes nothing', (await get('/api/admin/orders'))[1].orders.length === 2);
  sessions.set('cs_live_' + 'e'.repeat(20), {...S2, id: 'x', client_reference_id: 'shirt', metadata: {}}); ok('something else', await call('checkout.session.completed', {id: 'cs_live_' + 'e'.repeat(20)}) === 200 && (await get('/api/admin/orders'))[1].orders.length === 2);
  // Paying back.
  ok('no such order', (await admin('back', {order: 'x'}))[0] === 404 && (await admin('back', {}))[0] === 404); refuse = 'Not enough money'; ok('Stripe refuses', (await admin('back', {order: o1}))[1].error === 'Not enough money' && (await page(o1))[1].state === 'paid'); refuse = '';
  [st, d] = await admin('back', {order: o1}); ok('paid back, keys off', st === 200 && d.orders.find(o => o.order === o1).state === 'back' && !(await active()).some(i => K.map(print).includes(i))); f = (await page(o1))[1]; ok('the page says so', f.state === 'back' && !f.keys.length && (await get('/api/buy/setup?order=' + o1, ''))[0] === 403); ok('and paying back twice is harmless', (await admin('back', {order: o1}))[0] === 200); await call('checkout.session.completed', {id: cs}); ok('a late call does not bring the keys back', !(await active()).some(i => K.map(print).includes(i)));
  const P2 = pays.get(S2.payment_intent), k2 = (await page(o2))[1].keys[0]; P2.latest_charge = {refunded: false, amount_refunded: 1000}; await call('charge.refunded', {payment_intent: S2.payment_intent}); ok('part of it paid back on Stripe', (await page(o2))[1].keys.length === 1 && (await get('/api/admin/orders'))[1].orders.find(o => o.order === o2).back === 1000);
  await call('charge.dispute.created', {payment_intent: S2.payment_intent}); ok('a dispute shows', (await get('/api/admin/orders'))[1].orders.find(o => o.order === o2).fight && (await active()).includes(print(k2))); await call('charge.dispute.closed', {payment_intent: S2.payment_intent, status: 'won'}); ok('won', !(await get('/api/admin/orders'))[1].orders.find(o => o.order === o2).fight && (await active()).includes(print(k2)));
  P2.latest_charge = {refunded: true, amount_refunded: 6000}; await call('charge.refunded', {payment_intent: S2.payment_intent}); ok('all of it paid back on Stripe', (await page(o2))[1].state === 'back' && !(await active()).includes(print(k2)));
  // Everyone may download, once the owner says so.
  ok('for everyone', (await admin('shop', {...settings, free: true}))[1].sale.free && (await get('/api/buy', ''))[1].file.version === '0.9.0' && (await get('/api/buy/setup', ''))[0] === 302); await admin('shop', settings); ok('and not any more', (await get('/api/buy/setup', ''))[0] === 403 && !(await get('/api/buy', ''))[1].file);
  // Closed.
  [st, d] = await admin('open', {on: false}); ok('closed', !d.sale.open && d.shop.url === '' && (await post('/api/buy', {count: 1}, ''))[0] === 503 && !(await get('/api/buy', ''))[1].open); ok('buyers still see their keys', (await page(o1))[0] === 200);
  ok('another shop', (await admin('shop', {...settings, url: 'https://shop.example/u'}))[1].shop.url === 'https://shop.example/u' && (await admin('open', {on: false}))[1].shop.url === 'https://shop.example/u');
  // Test money: only for the owner.
  env.STRIPE_KEY = 'rk_test_' + 'c'.repeat(24); env.DOWNLOAD_TOKEN = ''; [st, d] = await admin('open', {on: true}); ok('ready to try', st === 200 && !d.sale.open && d.sale.hook && d.shop.url === 'https://shop.example/u');
  ok('nobody else can buy with test money', !(await get('/api/buy', ''))[1].open && (await post('/api/buy', {count: 1}, ''))[0] === 503); d = (await get('/api/buy'))[1]; ok('the owner can', d.open && d.test);
  [st, d] = await post('/api/buy', {count: 1}); const c3 = link(d.url), S3 = sessions.get(c3); S3.payment_status = 'paid'; S3.customer_details = {email: 'me@example.com'}; d = (await page(S3.client_reference_id, c3))[1]; ok('a test order', d.test && d.keys.length === 1 && d.mail === 'me@example.com' && (await active()).includes(print(d.keys[0])));
  ok('real money is not touched with a test key', /real money/.test((await admin('back', {order: o2}))[1]?.error || '')); ok('a test order goes back', (await admin('back', {order: S3.client_reference_id}))[0] === 200 && !(await active()).includes(print(d.keys[0])));
  env.STRIPE_KEY = 'pk_live_' + 'd'.repeat(24); ok('the wrong kind of key counts as none', (await get('/api/admin/keys'))[1].sale.mode === ''); ok('no secret goes out', !/sk_live|rk_test|whsec|github_pat|"secret"/.test(JSON.stringify([(await get('/api/admin/keys'))[1], (await get('/api/admin/orders'))[1], (await get('/api/keys'))[1], (await get('/api/buy'))[1]])));
  console.log(`${n} shop checks passed`);
} finally { await s.stop(); await rm(folder, {recursive: true, force: true}); }
