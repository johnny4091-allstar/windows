// Looks at the update site the way an Updraft computer does, and waits until it offers this version.
//   node check.mjs <channel.json> <version> [minutes to wait]
import {createHash, createPublicKey, verify} from 'node:crypto';
import {readFileSync} from 'node:fs';

const [conf, version, minutes = 0] = process.argv.slice(2), {url, key} = JSON.parse(readFileSync(conf, 'utf8')), end = Date.now() + minutes * 60000;
const pub = createPublicKey({key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(key, 'base64')]), format: 'der', type: 'spki'});
const get = async f => {const r = await fetch(url + '/' + f, {cache: 'no-store', signal: AbortSignal.timeout(60000)}); if (!r.ok) throw new Error(`${f} answered ${r.status}`); return Buffer.from(await r.arrayBuffer())};
const look = async () => {
  const [body, sig] = [await get('updates.json'), await get('updates.json.sig')];
  if (!verify(null, body, pub, Buffer.from(String(sig), 'base64'))) throw new Error('updates.json is not signed with the key Updraft knows');
  const r = JSON.parse(body).releases[0]; if (r?.version !== version) throw new Error(`it still offers ${r?.version || 'nothing'}`);
  if (createHash('sha256').update(await get(r.package.file)).digest('hex') !== r.package.sha256) throw new Error('the package is damaged');
};
for (;;) try {await look(); console.log(`Computers with Updraft can now install ${version} from ${url}`); break}
catch (e) {if (Date.now() > end) {console.error('Not ready: ' + e.message); process.exit(1)} await new Promise(r => setTimeout(r, 15000))}
