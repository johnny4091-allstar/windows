// Checks the licence key service: node test.mjs
import assert from 'node:assert/strict';
import {execFileSync, spawn, spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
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
  for (const w of ['make', 'change', 'shop', 'out']) ok(w + ' needs sign-in', (await post(w, {count: 1}))[0] === 401);
  ok('other websites are refused', (await post('in', {password: env.ADMIN_PASSWORD}, {origin: 'https://evil.example'}))[0] === 403 && (await post('in', {password: env.ADMIN_PASSWORD}, {'content-type': 'text/plain'}))[0] === 403);
  ok('wrong password', (await post('in', {password: 'wrong'}))[0] === 401 && (await post('in', {password: {a: 1}}))[0] === 401 && (await post('in', 'nonsense'))[0] === 400 && !jar);
  // Too many tries stop that address only, even with the right password.
  for (let i = 0; i < 8; i++) await post('in', {password: 'no' + i}, {'x-test-ip': '10.0.0.9'});
  ok('too many tries', (await post('in', {password: env.ADMIN_PASSWORD}, {'x-test-ip': '10.0.0.9'}))[0] === 429);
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
  // Price and trial.
  for (const b of [{url: 'javascript:alert(1)', trial: 14}, {url: 'http://x.example', trial: 14}, {url: 'https://x.example/"><script>', trial: 14}, {trial: -1}, {trial: 1000}, {trial: 'x'}]) ok('bad shop', (await post('shop', b))[0] === 400);
  await post('shop', {price: ' $29 ', url: 'https://shop.example/upario', trial: 30}); ok('shop saved', JSON.stringify((await get('/api/shop'))[1]) === JSON.stringify({price: '$29', url: 'https://shop.example/upario', trial: 30}));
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
  // The update site takes the list from here, and keeps what it has when there is no answer or a wrong one.
  const up = join(folder, 'up'), code = new URL('../os/updates/', import.meta.url).pathname; await mkdir(up); await writeFile(join(up, 'releases.json'), '[]'); await writeFile(join(up, 'keys.json'), JSON.stringify([{id: 'b'.repeat(64), on: true}]));
  const build = (from, more = {TEST_FROM: '1'}) => new Promise(async y => { await writeFile(join(up, 'shop.json'), JSON.stringify({keys: true, ...(from ? {from} : {})})); const c = spawn('node', [join(code, 'site.mjs'), 'https://updates.example'], {cwd: up, env: {...process.env, SIGNING_SECRET: 'x'.repeat(30), ...more}}); let e = ''; c.stderr.on('data', d => e += d); c.on('close', st => y([st, e])); });
  const out = async f => JSON.parse(await readFile(join(up, 'public', f), 'utf8'));
  ok('without the website it uses its own list', (await build())[0] === 0 && (await out('licences.json')).active.join() === 'b'.repeat(64));
  ok('with it, the website\'s', (await build(base + '/api/keys'))[0] === 0 && JSON.stringify((await out('licences.json')).active) === JSON.stringify((await pub()).active) && JSON.stringify((await out('updates.json')).store) === JSON.stringify({keys: true, price: '$29', url: 'https://shop.example/upario', trial: 30}));
  ok('no answer', /did not give the list/.test((await build('http://localhost:9/api/keys'))[1])); ok('a wrong answer', /is not right/.test((await build(base + '/api/shop'))[1])); ok('a strange address', /"from"/.test((await build(base + '/api/keys', {}))[1]));
  const btn = spawnSync('node', [join(code, 'keys.mjs')], {cwd: up, env: {...process.env, ACTION: 'make'}, encoding: 'utf8'}); ok('the button on GitHub points here', btn.status === 2 && /on the website now: http.*\/admin\//.test(btn.stderr));
  // Sign out, and a new password signs everyone out.
  env.ADMIN_PASSWORD = 'another long password'; ok('a new password signs out', (await get('/api/admin/keys'))[0] === 401);
  env.ADMIN_PASSWORD = 'a long test password'; ok('still valid with the old one', (await get('/api/admin/keys'))[0] === 200); await post('out', {}); ok('signed out', (await get('/api/admin/keys'))[0] === 401);
  console.log(`${n} checks passed`);
} finally { await s.stop(); await rm(folder, {recursive: true, force: true}); }
