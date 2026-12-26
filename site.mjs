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
// shop.json: keys (whether new versions need a licence key once the trial is over), trial (days), price and url (where to buy one).
const read = (f, other) => existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : other;
const shop = {keys: false, price: '', url: '', trial: 14, ...read('shop.json', {})};
if (typeof shop.keys !== 'boolean' || !Number.isInteger(shop.trial) || shop.trial < 0 || (shop.url && !/^https:\/\/\S+$/.test(shop.url))) throw new Error('shop.json is not right.');
signed('updates.json', {store: shop, releases, at: now?.at || ''});
signed('licences.json', {at: now?.at || '', active: read('keys.json', []).filter(k => k.on).map(k => k.id).sort()});
put('key.txt', pub + '\n');

// For computers whose Updraft does not know this address yet. It is one function, so a broken download runs nothing.
if (now) put('connect', `#!/bin/bash
connect() {
  set -e
  . /etc/os-release
  [ "$ID" = updraft ] || { echo "This computer does not run Updraft."; exit 1; }
  [ ! -d /run/live/medium ] && [ ! -d /lib/live/mount/medium ] || { echo "Install Updraft first. This is only the trial from the drive."; exit 1; }
  [ "$(id -u)" = 0 ] || { echo "Start the command with sudo."; exit 1; }
  dir=$(mktemp -d); trap 'rm -rf "$dir"' EXIT; chmod 755 "$dir"; cd "$dir"
  echo "Downloading Updraft ${now.version}"
  curl -fsSL --retry 3 -o "${now.package.file}" "${address}/${now.package.file}"
  echo "${now.package.sha256}  ${now.package.file}" | sha256sum -c --quiet
  echo "Installing"
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq -o DPkg::Lock::Timeout=120 -o Dpkg::Options::=--force-confdef -o Dpkg::Options::=--force-confold "./${now.package.file}" </dev/null >"$dir/log" 2>&1 || { tail -5 "$dir/log"; echo "It was not installed."; exit 1; }
  printf '%s\\n' '${JSON.stringify({url: address, key: pub}, null, 2)}' > /etc/updraft/channel.json
  echo "Done. Updraft ${now.version} is installed. Restart to start using it. From now on, new versions arrive by themselves."
}
connect
`);

const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
put('index.html', `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Updraft updates</title>
<link rel="icon" href="data:,">
<style>
:root{color-scheme:light dark;--bg:#fffefb;--ink:#14282b;--soft:#4b5f62;--line:#d5dedc;--box:#edf2f0;--a:#0b6e69;--on:#fff}
@media(prefers-color-scheme:dark){:root{--bg:#0d1f22;--ink:#eef4f2;--soft:#a9bbba;--line:#2a4245;--box:#16302f;--a:#7fd3c4;--on:#06201f}}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.55 "Hanken Grotesk",system-ui,sans-serif}
main{max-width:640px;margin:0 auto;padding:56px 20px}h1{font-size:30px;line-height:1.2;margin:0 0 8px}h2{font-size:20px;margin:40px 0 8px}p{margin:0 0 12px;color:var(--soft)}
li{margin:4px 0}pre{margin:0 0 12px;padding:14px 16px;background:var(--box);border:1px solid var(--line);border-radius:10px;white-space:pre-wrap;overflow-wrap:anywhere;font:15px/1.5 ui-monospace,monospace}
button{font:inherit;font-weight:600;border:0;border-radius:10px;padding:10px 18px;background:var(--a);color:var(--on);cursor:pointer}button:focus-visible{outline:3px solid var(--ink);outline-offset:2px}
</style>
<main>${!now ? '<h1>Updraft updates</h1><p>The first version has not been released here yet.</p>' : `<h1>Updraft ${now.version}</h1><p>${esc(now.title)}. Released ${now.at.slice(0, 10)}.</p>${now.notes.length ? `<ul>${now.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
<h2>Get new versions</h2><p>Updraft finds them by itself. To look now, open Settings, then Updates, and press Check for updates.</p>
<h2>If your Updraft is older than 0.3.3</h2><p>It does not know this address yet. Do this once: open Terminal on that computer, paste this line and press Enter. It asks for your password. Your files stay.</p>
<pre id="line">curl -fsSL ${address}/connect | sudo bash</pre><button id="copy">Copy</button>`}</main>
<script>const c=document.getElementById('copy');if(c)c.onclick=async e=>{const b=e.target;try{await navigator.clipboard.writeText(document.getElementById('line').textContent);b.textContent='Copied'}catch{getSelection().selectAllChildren(document.getElementById('line'));b.textContent='Press Ctrl+C'}setTimeout(()=>b.textContent='Copy',2500)}</script>
</html>
`);
console.log(`Updraft ${now?.version || '(nothing released)'} at ${address}, signed with ${pub}`);
