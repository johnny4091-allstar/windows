// Looks at the update site the way an Updraft computer does, and waits until it has this.
//   node check.mjs <channel.json> <what> [minutes to wait]
// What: a version it must offer, or fingerprints of licence keys that must be on (+) or off (-), such as +3f…,-9a…
import {createHash, createPublicKey, verify} from 'node:crypto';
import {readFileSync} from 'node:fs';

const [conf, what, minutes = 0] = process.argv.slice(2), {url, key} = JSON.parse(readFileSync(conf, 'utf8')), end = Date.now() + minutes * 60000;
const pub = createPublicKey({key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(key, 'base64')]), format: 'der', type: 'spki'});
const get = async f => {const r = await fetch(url + '/' + f, {cache: 'no-store', signal: AbortSignal.timeout(60000)}); if (!r.ok) throw new Error(`${f} answered ${r.status}`); return Buffer.from(await r.arrayBuffer())};
const signed = async f => {
  const [body, sig] = [await get(f), await get(f + '.sig')];
  if (!verify(null, body, pub, Buffer.from(String(sig), 'base64'))) throw new Error(f + ' is not signed with the key Updraft knows');
  return JSON.parse(body);
};
const keys = async () => {
  const {active} = await signed('licences.json');
  if (!what.split(',').filter(Boolean).every(k => active.includes(k.slice(1)) === (k[0] === '+'))) throw new Error('the list of keys has not changed yet');
  return 'Updraft computers see the current list of keys';
};
const version = async () => {
  const r = (await signed('updates.json')).releases[0]; if (r?.version !== what) throw new Error(`it still offers ${r?.version || 'nothing'}`);
  if (createHash('sha256').update(await get(r.package.file)).digest('hex') !== r.package.sha256) throw new Error('the package is damaged');
  return `Computers with Updraft can now install ${what} from ${url}`;
};
for (;;) try {console.log(await (/^\d/.test(what) ? version : keys)()); break}
catch (e) {if (Date.now() > end) {console.error('Not ready: ' + e.message); process.exit(1)} await new Promise(r => setTimeout(r, 15000))}
