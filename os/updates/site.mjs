// Builds the update site from releases.json and the packages beside it. Render runs this after every release.
//   SIGNING_SECRET=... node site.mjs [address]
import {createHash, createPrivateKey, createPublicKey, sign} from 'node:crypto';
import {copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';

const secret = process.env.SIGNING_SECRET, address = (process.env.RENDER_EXTERNAL_URL || process.argv[2] || '').replace(/\/+$/, '');
if (!secret || secret.length < 24) throw new Error('SIGNING_SECRET is missing or too short.');
if (!/^https?:\/\/[\w.:-]+$/.test(address)) throw new Error('The address of this site is not known.');
const sha = b => createHash('sha256').update(b).digest();
const key = createPrivateKey({key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), sha(secret)]), format: 'der', type: 'pkcs8'});
const pub = createPublicKey(key).export({format: 'der', type: 'spki'}).subarray(-32).toString('base64');

rmSync('public', {recursive: true, force: true}); mkdirSync('public');
const put = (name, text) => writeFileSync('public/' + name, text);
const signed = (name, data) => {const body = JSON.stringify(data, null, 1); put(name, body); put(name + '.sig', sign(null, Buffer.from(body), key).toString('base64'))};

const num = v => v.split('.').map(Number).concat(0, 0).slice(0, 3), newer = (a, b) => {const x = num(a.version), y = num(b.version); return y[0] - x[0] || y[1] - x[1] || y[2] - x[2]};
const releases = JSON.parse(readFileSync('releases.json', 'utf8')).sort(newer).map(r => {
  if (!/^\d+(\.\d+){1,2}$/.test(r.version)) throw new Error('Not a version number: ' + r.version);
  const file = `updraft-desktop_${r.version}_all.deb`; copyFileSync(file, 'public/' + file);
  return {version: r.version, title: r.title, notes: r.notes, at: r.at, package: {file, sha256: sha(readFileSync(file)).toString('hex')}};
});
const now = releases[0]; // missing until the first release: the site then only offers its key
// shop.json: keys (whether new versions need a licence key once the trial is over), trial (days), price and url (where to buy one), from (the website that has the keys).
const read = (f, other) => existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : other;
const {from, ...own} = read('shop.json', {}), shop = {keys: false, price: '', url: '', trial: 14, ...own};
let lock = null, active = read('keys.json', []).filter(k => k.on).map(k => k.id);
// With "from" in shop.json, the website's admin page holds the keys, the price and the trial. Without an answer nothing is built, so computers keep the list they have.
if (from) {
  if (!/^https:\/\/[\w.-]+\/api\/keys$/.test(from) && !process.env.TEST_FROM) throw new Error('"from" in shop.json is not right.');
  const ask = async tries => {try {const r = await fetch(from, {cache: 'no-store', signal: AbortSignal.timeout(20000)}); if (!r.ok) throw new Error('it answered ' + r.status); return await r.json()} catch (e) {if (tries < 2) throw new Error(`The website did not give the list of keys: ${e.message}`); await new Promise(y => setTimeout(y, 5000)); return ask(tries - 1)}};
  const web = await ask(process.env.TEST_FROM ? 1 : 6); active = web.active;
  if (!Array.isArray(active) || !active.every(i => /^[0-9a-f]{64}$/.test(i)) || !web.shop) throw new Error('The list of keys from the website is not right.');
  for (const k of ['price', 'url', 'trial']) shop[k] = web.shop[k];
  // Where a computer locks a key to itself, and the public key its answers are signed with.
  if (/^[A-Za-z0-9+/]{43}=$/.test(web.lock)) lock = {url: from.replace(/keys$/, 'activate'), key: web.lock};
}
if (typeof shop.keys !== 'boolean' || !Number.isInteger(shop.trial) || shop.trial < 0 || shop.trial > 365 || typeof shop.price !== 'string' || typeof shop.url !== 'string' || (shop.url && !/^https:\/\/\S+$/.test(shop.url))) throw new Error('The shop settings are not right.');
signed('updates.json', {store: shop, releases, at: now?.at || ''});
signed('licences.json', {at: now?.at || '', active: [...active].sort()});
if (lock) signed('lock.json', lock);
put('key.txt', pub + '\n');

// For computers whose Upario does not know this address yet. It is one function, so a broken download runs nothing.
if (now) put('connect', `#!/bin/bash
connect() {
  set -e
  . /etc/os-release
  [ "$ID" = updraft ] || { echo "This computer does not run Upario."; exit 1; }
  [ ! -d /run/live/medium ] && [ ! -d /lib/live/mount/medium ] || { echo "Install Upario first. This is only the trial from the drive."; exit 1; }
  [ "$(id -u)" = 0 ] || { echo "Start the command with sudo."; exit 1; }
  dir=$(mktemp -d); trap 'rm -rf "$dir"' EXIT; chmod 755 "$dir"; cd "$dir"
  echo "Downloading Upario ${now.version}"
  curl -fsSL --retry 3 -o "${now.package.file}" "${address}/${now.package.file}"
  echo "${now.package.sha256}  ${now.package.file}" | sha256sum -c --quiet
  echo "Installing"
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq -o DPkg::Lock::Timeout=120 -o Dpkg::Options::=--force-confdef -o Dpkg::Options::=--force-confold "./${now.package.file}" </dev/null >"$dir/log" 2>&1 || { tail -5 "$dir/log"; echo "It was not installed."; exit 1; }
  printf '%s\\n' '${JSON.stringify({url: address, key: pub}, null, 2)}' > /etc/updraft/channel.json
  echo "Done. Upario ${now.version} is installed. Restart to start using it. From now on, new versions arrive by themselves."
}
connect
`);

const logo = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 4 94 94" width="44" height="44" aria-hidden="true"><defs><linearGradient id="w" gradientUnits="userSpaceOnUse" x1="10" y1="92" x2="90" y2="8"><stop stop-color="#2b46ff"/><stop offset="1" stop-color="#16c2ff"/></linearGradient><linearGradient id="s" gradientUnits="userSpaceOnUse" x1="55" y1="46" x2="90" y2="10"><stop stop-color="#ff4a4a"/><stop offset="1" stop-color="#ff9a4a"/></linearGradient></defs><path d="M46.500 8.500A28 28 0 0 0 91.500 53.500A42 42 0 0 1 50 92H24A16 16 0 0 1 8 76V50A42 42 0 0 1 46.500 8.500Z" fill="url(#w)"/><path d="M72 9A19 19 0 1 1 71.990 9Z" fill="url(#s)"/></svg>';
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
put('index.html', `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Upario updates</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(logo)}">
<style>
:root{color-scheme:light dark;--bg:#fff;--ink:#0c1030;--soft:#4b5273;--line:#d9ddec;--box:#f0f2fa;--a:#2b4df5;--on:#fff}
@media(prefers-color-scheme:dark){:root{--bg:#0c1026;--ink:#eceffd;--soft:#aab2d4;--line:#2a3158;--box:#141a38;--a:#8ea2ff;--on:#0a1030}}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.55 Outfit,system-ui,sans-serif}
main{max-width:640px;margin:0 auto;padding:56px 20px}h1{font-size:30px;line-height:1.2;margin:18px 0 8px}h2{font-size:20px;margin:40px 0 8px}p{margin:0 0 12px;color:var(--soft)}
li{margin:4px 0}pre{margin:0 0 12px;padding:14px 16px;background:var(--box);border:1px solid var(--line);border-radius:10px;white-space:pre-wrap;overflow-wrap:anywhere;font:15px/1.5 ui-monospace,monospace}
button{font:inherit;font-weight:600;border:0;border-radius:10px;padding:10px 18px;background:var(--a);color:var(--on);cursor:pointer}button:focus-visible{outline:3px solid var(--ink);outline-offset:2px}
</style>
<main>${logo}${!now ? '<h1>Upario updates</h1><p>The first version has not been released here yet.</p>' : `<h1>Upario ${now.version}</h1><p>${esc(now.title)}. Released ${now.at.slice(0, 10)}.</p>${now.notes.length ? `<ul>${now.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
<h2>Get new versions</h2><p>Upario finds them by itself. To look now, open Settings, then Updates, and press Check for updates.</p>
<h2>If your version is older than 0.3.3</h2><p>Until 0.4.0 the system was called Updraft. A version older than 0.3.3 does not know this address yet, so do this once: open Terminal on that computer, paste this line and press Enter. It asks for your password. Your files stay.</p>
<pre id="line">curl -fsSL ${address}/connect | sudo bash</pre><button id="copy">Copy</button>`}</main>
<script>const c=document.getElementById('copy');if(c)c.onclick=async e=>{const b=e.target;try{await navigator.clipboard.writeText(document.getElementById('line').textContent);b.textContent='Copied'}catch{getSelection().selectAllChildren(document.getElementById('line'));b.textContent='Press Ctrl+C'}setTimeout(()=>b.textContent='Copy',2500)}</script>
</html>
`);
console.log(`Upario ${now?.version || '(nothing released)'} at ${address}, signed with ${pub}`);
