// Checks the licence key service: node test.mjs
import assert from 'node:assert/strict';
import {execFileSync, spawn, spawnSync} from 'node:child_process';
import {createHash, createPublicKey, randomBytes, verify} from 'node:crypto';
import {existsSync} from 'node:fs';
import {createServer} from 'node:http';
import {mkdtemp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start} from './dev.mjs';

const folder = await mkdtemp(join(tmpdir(), 'upario-')), env = {}, s = await start({folder, env}), base = `http://localhost:${s.port}`;
let jar = '', n = 0;
const ok = (what, v) => { assert.ok(v, what); n++; };
const get = async p => { const r = await fetch(base + p, {headers: {cookie: jar}}); return [r.status, await r.json(), r]; };
const post = async (what, body, more = {}) => {
  const r = await fetch(`${base}/api/admin/${what}`, {method: 'POST', headers: {'content-type': 'application/json', origin: base, cookie: jar, ...more}, body: typeof body === 'string' ? body : JSON.stringify(body)});
  const c = r.headers.get('set-cookie'); if (c) jar = c.split(';')[0];
  return [r.status, await r.json(), c];
};
const print = k => createHash('sha256').update('updraft-licence:' + k.replace(/-/g, '')).digest('hex');
try {
  // Before there is a password, nobody gets in.
  let [st, d] = await get('/api/admin/me'); ok('not ready', st === 200 && !d.ready && !d.in);
  ok('closed without a password', (await post('in', {password: ''}))[0] === 503 && (await get('/api/admin/keys'))[0] === 503);
  env.ADMIN_PASSWORD = 'short'; ok('short passwords are refused', !(await get('/api/admin/me'))[1].ready && (await post('in', {password: 'short'}))[0] === 503);
  env.ADMIN_PASSWORD = 'a long test password';
  // Signed out.
  ok('ready', (await get('/api/admin/me'))[1].ready);
  for (const w of ['keys', 'arrived']) ok(w + ' needs sign-in', (await get('/api/admin/' + w))[0] === 401);
  for (const w of ['make', 'change', 'free', 'shop', 'out']) ok(w + ' needs sign-in', (await post(w, {count: 1}))[0] === 401);
  ok('other websites are refused', (await post('in', {password: env.ADMIN_PASSWORD}, {origin: 'https://evil.example'}))[0] === 403 && (await post('in', {password: env.ADMIN_PASSWORD}, {'content-type': 'text/plain'}))[0] === 403);
  ok('wrong password', (await post('in', {password: 'wrong'}))[0] === 401 && (await post('in', {password: {a: 1}}))[0] === 401 && (await post('in', 'nonsense'))[0] === 400 && !jar);
  // Too many tries stop that address only, even with the right password.
  for (let i = 0; i < 8; i++) await post('in', {password: 'no' + i}, {'x-test-ip': '10.0.0.9'});
  ok('too many tries', (await post('in', {password: env.ADMIN_PASSWORD}, {'x-test-ip': '10.0.0.9'}))[0] === 429);
  // All at once does not get more tries, and a whole block of long addresses is one place. A block next door is another one.
  const rush8 = await Promise.all(Array.from({length: 40}, (_, i) => post('in', {password: 'no' + i}, {'x-test-ip': '10.0.0.77'}))); ok('forty at the same moment', rush8.filter(r => r[0] === 401).length <= 8 && rush8.filter(r => r[0] === 429).length >= 32);
  for (let i = 0; i < 8; i++) await post('in', {password: 'no'}, {'x-test-ip': `2001:db8:7:9:${i}::${i + 1}`});
  ok('many addresses of one home', (await post('in', {password: 'no'}, {'x-test-ip': '2001:0DB8:7:9:ffff::1'}))[0] === 429 && (await post('in', {password: 'no'}, {'x-test-ip': '2001:db8:8:9::1'}))[0] === 401);
  for (let i = 0; i < 8; i++) await post('in', {password: 'no'}, {'x-test-ip': '10.0.0.88'}); ok('the old kind of address, wrapped in a new one', (await post('in', {password: 'no'}, {'x-test-ip': '::ffff:10.0.0.88'}))[0] === 429 && (await post('in', {password: 'no'}, {'x-test-ip': '::ffff:10.0.0.89'}))[0] === 401);
  // Earlier versions of the website stay at addresses of their own.
  env.URL = 'https://upario.example'; ok('not at an old address', (await get('/api/admin/me'))[0] === 403 && (await post('in', {password: env.ADMIN_PASSWORD}))[0] === 403); env.URL = base; ok('but at the real one', (await get('/api/admin/me'))[0] === 200); env.URL = '';
  let c; [st, , c] = await post('in', {password: env.ADMIN_PASSWORD});
  ok('signed in', st === 200 && /^__Host-upario=/.test(c) && /HttpOnly/.test(c) && /Secure/.test(c) && /SameSite=Strict/.test(c) && (await get('/api/admin/me'))[1].in);
  // A changed or old cookie does not work.
  const good = jar, [end, salt, mark] = jar.split('=')[1].split('.');
  for (const bad of [`${Number(end) + 1e9}.${salt}.${mark}`, `${end}.${salt}.${mark[0] === 'A' ? 'B' : 'A'}${mark.slice(1)}`, `${end}.${salt}`, '1.a.b']) { jar = '__Host-upario=' + bad; ok('forged cookie', (await get('/api/admin/keys'))[0] === 401); }
  jar = good;
  // The list starts with the keys made before the website.
  [st, d] = await get('/api/admin/keys'); const before = d.keys.length; ok('starts with the earlier keys', before >= 1 && d.shop.trial === 14);
  for (const count of [0, 101, 1.5, 'x', null]) ok('count ' + count, (await post('make', {count}))[0] === 400);
  [st, d] = await post('make', {who: '  Order <b>1</b>\n  Dana  ', count: 3});
  ok('made three', st === 200 && d.made.length === 3 && new Set(d.made).size === 3 && d.made.every(k => /^([0-9A-HJKMNP-TV-Z]{5}-){4}[0-9A-HJKMNP-TV-Z]{5}$/.test(k)) && d.sent === 'off');
  ok('listed first, with a clean name', d.keys.length === before + 3 && d.keys[0].who === 'Order <b>1</b> Dana' && d.keys[0].on);
  ok('the list has no whole key', !d.made.some(k => JSON.stringify(d.keys).includes(k.replace(/-/g, ''))));
  // The fingerprint is the one computers look for, and the check letter is right.
  const pub = async () => (await get('/api/keys'))[1], os = (code, ...a) => execFileSync('python3', ['-c', code, ...a], {cwd: new URL('../os/shell', import.meta.url), encoding: 'utf8'});
  const theirs = os('import ast,sys,hashlib\nt=ast.parse(open("backend.py").read())\nf=[n for n in t.body if isinstance(n,ast.FunctionDef) and n.name=="key_id"]\nexec(compile(ast.Module(f,[]),"b","exec"))\nfor k in sys.argv[1:]:print(key_id(k.replace("-","")))', ...d.made).trim().split('\n');
  ok('the computers\' own code finds them', theirs.every(i => d.keys.some(r => r.id === i && r.on)));
  let p = await pub();
  ok('public list has only fingerprints', p.active.length === d.keys.filter(k => k.on).length && p.active.every(i => /^[0-9a-f]{64}$/.test(i)) && !JSON.stringify(p).includes('Dana'));
  // Off, on, rename.
  const one = print(d.made[0]);
  [st, d] = await post('change', {id: one, on: false}); ok('off', st === 200 && !d.keys.find(k => k.id === one).on && !(await pub()).active.includes(one));
  [st, d] = await post('change', {id: one, on: true}); ok('on again', (await pub()).active.includes(one));
  [st, d] = await post('change', {id: one, who: 'New name'}); ok('rename keeps it on', d.keys.find(k => k.id === one).who === 'New name' && d.keys.find(k => k.id === one).on);
  ok('unknown keys', (await post('change', {id: 'a'.repeat(64), on: true}))[0] === 404 && (await post('change', {id: '../shop', on: true}))[0] === 404 && (await post('change', {id: one}))[0] === 400);
  // Two changes at the same moment both count.
  [st, d] = await post('make', {who: 'Many', count: 20}); await Promise.all(d.made.map(k => post('change', {id: print(k), on: false}))); p = await pub();
  ok('changes at the same time', d.made.every(k => !p.active.includes(print(k))) && p.active.length === before + 3);
  // A new name and switching off at the same moment: it stays off.
  await Promise.all(d.made.slice(0, 6).map(k => post('change', {id: print(k), on: true}))); await Promise.all(d.made.slice(0, 6).flatMap(k => [post('change', {id: print(k), who: 'Renamed'}), post('change', {id: print(k), on: false}), post('change', {id: print(k), who: 'Renamed'})]));
  { const l = (await get('/api/admin/keys'))[1].keys; ok('a rename does not switch a key on again', d.made.slice(0, 6).every(k => {const r = l.find(x => x.id === print(k)); return !r.on && r.who === 'Renamed';})); }
  // Price and trial.
  for (const b of [{url: 'javascript:alert(1)', trial: 14}, {url: 'http://x.example', trial: 14}, {url: 'https://x.example/"><script>', trial: 14}, {trial: -1}, {trial: 1000}, {trial: 'x'}]) ok('bad shop', (await post('shop', b))[0] === 400);
  await post('shop', {one: '29', url: 'https://shop.example/upario', trial: 30}); ok('shop saved', JSON.stringify((await get('/api/shop'))[1]) === JSON.stringify({price: '$29', url: 'https://shop.example/upario', trial: 30}));
  // Sending: only to Render, and only when the hook is right.
  env.RENDER_HOOK = 'https://evil.example/deploy/srv-a?key=b'; ok('only Render is called', (await post('change', {id: one, on: true}))[1].sent === 'off');
  const real = globalThis.fetch; let called = 0; env.RENDER_HOOK = 'https://api.render.com/deploy/srv-abc123?key=xyz';
  globalThis.fetch = (u, o) => String(u).startsWith('https://api.render.com/') ? (called++, Promise.resolve(new Response('{}', {status: called === 1 ? 200 : 500}))) : real(u, o);
  ok('sent, or says it failed', (await post('change', {id: one, on: false}))[1].sent === 'sent' && (await post('change', {id: one, on: true}))[1].sent === 'failed'); globalThis.fetch = real; env.RENDER_HOOK = '';
  // Has it arrived? Compares with what the update site really says.
  let says = {active: []}, shop = {}; const site = createServer((q, r) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(q.url.startsWith('/licences') ? says : {store: shop})); }); await new Promise(y => site.listen(0, y));
  env.UPDATE_SITE = `http://localhost:${site.address().port}`; ok('not arrived', (await get('/api/admin/arrived'))[1].arrived === false);
  says = {active: (await pub()).active.reverse()}; shop = {price: '$29', url: 'https://shop.example/upario', trial: 30, keys: true}; ok('arrived', (await get('/api/admin/arrived'))[1].arrived === true);
  site.closeAllConnections(); site.close(); ok('update site is away', (await get('/api/admin/arrived'))[1].arrived === null);
  // Keys lock to one computer.
  const word = () => randomBytes(9).toString('base64url') + 'aaaa', part = t => createHash('sha256').update(t).digest('hex').slice(0, 32), pc = t => ({parts: ['board', 'chip', 'disk', 'mac'].map(x => part(x + t)), name: t + ' laptop', code: `UP-${t.padEnd(4, '0').toUpperCase().slice(0, 4)}-0000-0000`});
  const act = async (b, more) => { const nonce = word(), r = await fetch(base + '/api/activate', {method: 'POST', body: JSON.stringify({nonce, ...b}), ...more}), d = await r.json(); if (r.status !== 200) return {state: 'http ' + r.status}; const pubk = createPublicKey({key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from((await pub()).lock, 'base64')]), format: 'der', type: 'spki'}); assert.ok(verify(null, Buffer.from(d.body), pubk, Buffer.from(d.sig, 'base64')), 'signed'); const x = JSON.parse(d.body); assert.equal(x.nonce, nonce); return {...x, ticket: d}; };
  [st, d] = await post('make', {who: 'Lock', count: 4}); const K = d.made.map(k => k.replace(/-/g, '')), row = async k => (await get('/api/admin/keys'))[1].keys.find(r => r.id === print(k)), A = pc('a'), B = pc('b');
  let t = await act({do: 'lock', key: K[0], ...A}); const first = t.ticket;
  ok('locked to the first computer', t.state === 'ok' && (await row(K[0])).pc === 'a laptop' && !(await row(K[1])).pc);
  t = await act({do: 'lock', key: K[0], ...B}); ok('refused on a second one', t.state === 'other' && t.name === 'a laptop' && !t.seat); await act({do: 'lock', key: K[0], ...B}); ok('the owner sees that somebody tried, once', (await row(K[0])).tries === 1);
  ok('the same computer may type it again', (await act({do: 'lock', key: K[0], ...A})).seat === JSON.parse(first.body).seat);
  const disk = {...A, parts: A.parts.map((x, i) => i === 2 ? part('new disk') : x)}, two = {...disk, parts: disk.parts.map((x, i) => i === 3 ? part('new card') : x)};
  ok('a new disk is fine', (await act({do: 'check', ...first, ...disk})).state === 'ok'); ok('and after that a new network card', (await act({do: 'check', ...first, ...two})).state === 'ok'); ok('but then the old set is two parts away', (await act({do: 'check', ...first, ...A})).state === 'other');
  ok('a copied licence does not work elsewhere', (await act({do: 'check', ...first, ...B})).state === 'other');
  ok('a changed ticket is refused', (await act({do: 'check', body: first.body.replace('"ok"', '"ok" '), sig: first.sig, ...two})).state === 'http 400' && (await act({do: 'free', body: '{}', sig: 'x', ...two})).state === 'http 400');
  ok('an answer that was no permission is no ticket', (await act({do: 'free', ...(await act({do: 'lock', key: K[0], ...B})).ticket, ...B})).state === 'http 400' && (await row(K[0])).pc);
  await post('change', {id: print(K[0]), on: false}); ok('off', (await act({do: 'check', ...first, ...two})).state === 'off' && (await act({do: 'lock', key: K[0], ...A})).state === 'off'); await post('change', {id: print(K[0]), on: true});
  ok('switching a key keeps its computer', (await row(K[0])).pc === 'a laptop' && (await act({do: 'check', ...first, ...two})).state === 'ok');
  ok('moved to another computer', (await act({do: 'free', ...first, ...two})).state === 'free' && (await act({do: 'lock', key: K[0], ...B})).state === 'ok' && (await act({do: 'check', ...first, ...two})).state === 'moved' && (await act({do: 'free', ...first, ...two})).state === 'free' && (await row(K[0])).pc === 'b laptop');
  ok('the owner frees one', (await post('free', {id: print(K[0])}))[1].keys.every(r => r.id !== print(K[0]) || !r.pc) && (await post('free', {id: print(K[0])}))[0] === 404 && (await act({do: 'lock', key: K[0], ...A})).state === 'ok');
  ok('a key nobody made', (await act({do: 'lock', key: '0'.repeat(25), ...A})).state === 'unknown' && (await act({do: 'claim', id: 'c'.repeat(64), ...A})).state === 'unknown');
  // The marks of all keys are public, so a mark alone never activates a new key, only once one from before there were locks.
  ok('a mark is not a key', (await act({do: 'claim', id: print(K[1]), ...B})).state === 'again' && !(await row(K[1])).pc);
  const early = (await get('/api/admin/keys'))[1].keys.at(-1).id; ok('an early key locks by itself', (await act({do: 'claim', id: early, ...A})).state === 'ok' && (await act({do: 'claim', id: early, ...B})).state === 'other' && (await act({do: 'claim', id: early, ...A})).state === 'ok'); t = await act({do: 'claim', id: early, ...B}); ok('and does not tell strangers whose it is', !('name' in t) && !('since' in t));
  await post('free', {id: early}); ok('but only once', (await act({do: 'claim', id: early, ...B})).state === 'again');
  const rush = await Promise.all(Array.from({length: 8}, (_, i) => act({do: 'lock', key: K[2], ...pc('r' + i)}))); ok('eight at the same moment, one gets it', rush.filter(r => r.state === 'ok').length === 1 && rush.every(r => ['ok', 'other', 'busy'].includes(r.state)));
  const thin = {...A, parts: ['', '', A.parts[2], A.parts[3]]}; ok('a computer that tells less', (await act({do: 'lock', key: K[3], ...thin})).state === 'ok' && (await act({do: 'lock', key: K[3], ...B})).state === 'other');
  // One free trial for each computer. Price and trial say 30 days by now.
  const D30 = 30 * 864e5, days = r => Math.round((Date.parse(r.ends) - Date.now()) / 864e5), T = pc('t'), seen = async () => (await get('/api/admin/trials'))[1].trials;
  let tr = await act({do: 'trial', ...T}); const its = tr.id; ok('a trial starts now', tr.state === 'trial' && days(tr) === 30 && Date.parse(tr.ends) - Date.parse(tr.start) === D30 && tr.parts.join() === T.parts.join());
  t = await act({do: 'trial', ...T, name: 'installed again'}); ok('installing again does not start a new one', t.id === its && t.start === tr.start && t.ends === tr.ends);
  t = await act({do: 'trial', ...T, parts: T.parts.map((x, i) => i === 2 ? '' : x)}); ok('the install disc does not know the disk, and finds it', t.id === its && t.parts.join() === T.parts.join());
  t = await act({do: 'trial', ...T, parts: T.parts.map((x, i) => i === 2 ? part('disk 2') : x)}); ok('nor does a new disk', t.id === its && t.parts[2] === part('disk 2'));
  t = await act({do: 'trial', ...T, parts: T.parts.map((x, i) => i === 2 ? part('disk 2') : i === 3 ? part('card 2') : x)}); ok('or later a new network card', t.id === its);
  { const H = pc('h'), h = await act({do: 'trial', ...H}); t = await act({do: 'trial', ...H, parts: [H.parts[0], H.parts[1], part('disk 3'), '']}); ok('a new disk while the network chip is off', t.id === h.id);
    t = await act({do: 'trial', ...H, parts: [H.parts[0], H.parts[1], '', part('card 3')]}); ok('a new network card, seen from the install disc', t.id === h.id); }
  t = await act({do: 'trial', ...pc('y'), parts: [T.parts[0], ...pc('y').parts.slice(1)]}); ok('one part in common is another computer', t.id !== its && days(t) === 30);
  t = await act({do: 'trial', ...pc('v'), since: Date.now() - 20 * 864e5}); ok('one from before goes on where it was', days(t) === 10); ok('and only once', days(await act({do: 'trial', ...pc('v'), since: Date.now() - 1000})) === 10);
  for (const [i, since] of [Date.now() + 9e8, 5, 'x', -1, null, 1e30].entries()) ok('a strange start, ' + since, days(await act({do: 'trial', ...pc('w' + i), since})) === 30);
  t = await Promise.all(Array.from({length: 6}, () => act({do: 'trial', ...pc('q')}))); ok('six at the same moment', t.every(r => r.state === 'busy' || r.state === 'trial' && days(r) === 30)); await act({do: 'trial', ...pc('q')}); ok('leave one trial', (await seen()).filter(x => x.code === pc('q').code).length === 1);
  d = await seen(); ok('the owner sees them, without the marks', d.length >= 5 && d.find(x => x.id === its).code === T.code && !JSON.stringify(d).includes(T.parts[0]) && d.every(x => !x.parts));
  [st, d] = await post('more', {id: its}); ok('14 more days', st === 200 && days(d.trials.find(x => x.id === its)) === 44 && days(await act({do: 'trial', ...T, parts: T.parts.map((x, i) => i === 2 ? part('disk 2') : x)})) === 44);
  t = await act({do: 'trial', ...pc('z'), since: Date.now() - 200 * 864e5}); ok('one that is over', days(t) < 0); await post('more', {id: t.id}); ok('gets 14 from today', days(await act({do: 'trial', ...pc('z')})) === 14);
  ok('no such trial', (await post('more', {id: 'x'}))[0] === 404 && (await post('more', {id: 'a'.repeat(16)}))[0] === 404 && (await post('more', {}))[0] === 404);
  { const mine = jar; jar = ''; ok('trials need sign-in', (await get('/api/admin/trials'))[0] === 401 && (await post('more', {id: its}))[0] === 401); jar = mine; }
  { const many = []; for (let i = 0; i < 75; i += 5) many.push(...await Promise.all([0, 1, 2, 3, 4].map(j => act({do: 'trial', ...pc('m' + (i + j))}, {headers: {'x-test-ip': '10.9.9.9'}})))); const got = many.filter(r => r.state === 'trial').length; ok('one place cannot start trials without end', got > 50 && got <= 60 && (await act({do: 'trial', ...pc('m' + many.findIndex(r => r.state === 'trial'))}, {headers: {'x-test-ip': '10.9.9.9'}})).state === 'trial' && (await act({do: 'trial', ...pc('n')}, {headers: {'x-test-ip': '10.9.9.8'}})).state === 'trial'); }
  ok('a trial is no key', (await act({do: 'check', ...tr.ticket, ...T})).state === 'http 400' && (await act({do: 'free', ...tr.ticket, ...T})).state === 'http 400');
  for (const b of [{parts: []}, {parts: ['', '', '', '']}, {parts: A.parts.map(() => 'x')}, {code: '<b>'}, {nonce: 'short'}, {do: 'nothing'}, {key: 'abc'}, {key: {}}]) ok('nonsense', (await act({do: 'lock', key: K[1], ...A, ...b})).state === 'http 400'); ok('too long', (await act({do: 'lock', key: K[1], ...A, x: 'x'.repeat(6000)})).state === 'http 400');
  ok('the secret stays inside', !JSON.stringify([await pub(), (await get('/api/admin/keys'))[1]]).includes('secret') && (await act({do: 'lock', key: K[1], ...A, name: ' <i>PC</i>\n'})).state === 'ok' && (await row(K[1])).pc === '<i>PC</i>');
  // The update site takes the list from here, and keeps what it has when there is no answer or a wrong one.
  const up = join(folder, 'up'), code = new URL('../os/updates/', import.meta.url).pathname; await mkdir(up); await writeFile(join(up, 'releases.json'), '[]'); await writeFile(join(up, 'keys.json'), JSON.stringify([{id: 'b'.repeat(64), on: true}]));
  const build = (from, more = {TEST_FROM: '1'}) => new Promise(async y => { await writeFile(join(up, 'shop.json'), JSON.stringify({keys: true, ...(from ? {from} : {})})); const c = spawn('node', [join(code, 'site.mjs'), 'https://updates.example'], {cwd: up, env: {...process.env, SIGNING_SECRET: 'x'.repeat(30), ...more}}); let e = ''; c.stderr.on('data', d => e += d); c.on('close', st => y([st, e])); });
  const out = async f => JSON.parse(await readFile(join(up, 'public', f), 'utf8'));
  ok('without the website it uses its own list', (await build())[0] === 0 && (await out('licences.json')).active.join() === 'b'.repeat(64));
  ok('it does not lock keys then', !existsSync(join(up, 'public/lock.json')));
  ok('with it, the website\'s', (await build(base + '/api/keys'))[0] === 0 && JSON.stringify((await out('licences.json')).active) === JSON.stringify((await pub()).active) && JSON.stringify((await out('updates.json')).store) === JSON.stringify({keys: true, price: '$29', url: 'https://shop.example/upario', trial: 30}));
  ok('and where keys are locked', JSON.stringify(await out('lock.json')) === JSON.stringify({url: base + '/api/activate', key: (await pub()).lock}) && existsSync(join(up, 'public/lock.json.sig')));
  ok('no answer', /did not give the list/.test((await build('http://localhost:9/api/keys'))[1])); ok('a wrong answer', /is not right/.test((await build(base + '/api/shop'))[1])); ok('a strange address', /"from"/.test((await build(base + '/api/keys', {}))[1]));
  const btn = spawnSync('node', [join(code, 'keys.mjs')], {cwd: up, env: {...process.env, ACTION: 'make'}, encoding: 'utf8'}); ok('the button on GitHub points here', btn.status === 2 && /on the website now: http.*\/admin\//.test(btn.stderr));
  // Sign out, and a new password signs everyone out.
  env.ADMIN_PASSWORD = 'another long password'; ok('a new password signs out', (await get('/api/admin/keys'))[0] === 401);
  env.ADMIN_PASSWORD = 'a long test password'; ok('still valid with the old one', (await get('/api/admin/keys'))[0] === 200); await post('out', {}); ok('signed out', (await get('/api/admin/keys'))[0] === 401);
  console.log(`${n} checks passed`);
} finally { await s.stop(); await rm(folder, {recursive: true, force: true}); }
