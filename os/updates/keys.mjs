// Changes the list of licence keys, keys.json, in the folder it is started in. The button "License keys" on GitHub runs this.
// The list holds a fingerprint of each key, never the key itself. A new key is shown once, on the page of that run.
//   ACTION=make|off|on|list  WHO="Order 1001"  COUNT=1  KEY="the key, or its last 5 characters"  node keys.mjs
// Prints JSON: what to show, and what computers must see before the change has arrived.
import {createHash, randomBytes} from 'node:crypto';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';

const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', {ACTION: action, WHO = '', COUNT = '1', KEY = ''} = process.env;
const fail = m => {console.error('::error::' + m); process.exit(2)};
const check = s => ABC[[...s].reduce((n, c, i) => (n + (i * 2 + 1) * ABC.indexOf(c)) % 32, 7)];
const pretty = k => k.match(/.{5}/g).join('-'), tidy = k => k.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');
const id = k => createHash('sha256').update('updraft-licence:' + k).digest('hex');
const cell = s => String(s).replace(/[\\|<>`*_[\]@#]/g, c => '&#' + c.charCodeAt(0) + ';');
const list = existsSync('keys.json') ? JSON.parse(readFileSync('keys.json', 'utf8')) : [];
const from = existsSync('shop.json') && JSON.parse(readFileSync('shop.json', 'utf8')).from;
if (from) fail(`The licence keys are on the website now: ${new URL('/admin/', from)}`); // two lists would cancel each other out
const save = () => writeFileSync('keys.json', JSON.stringify(list, null, 1) + '\n');
const table = rows => rows.length ? '| Ends in | For | State | Made |\n| :-- | :-- | :-- | :-- |\n' + rows.map(r => `| \`${r.tail}\` | ${cell(r.who) || '-'} | ${r.on ? 'On' : '**Off**'} | ${r.at.slice(0, 10)} |`).join('\n') : 'There are no keys yet.';
const done = (show, wait = []) => console.log(JSON.stringify({show, wait}));

if (action === 'make') {
  const n = Number(COUNT), who = WHO.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (!Number.isInteger(n) || n < 1 || n > 100) fail('How many keys? Use a number from 1 to 100.');
  const made = Array.from({length: n}, () => {
    const s = [...randomBytes(24)].map(b => ABC[b & 31]).join(''), k = s + check(s);
    list.unshift({id: id(k), tail: k.slice(-5), who, on: true, at: new Date().toISOString().slice(0, 19) + 'Z'});
    return k;
  });
  save();
  done(`## ${n === 1 ? 'Your new license key' : n + ' new license keys'}${who ? ' for ' + cell(who) : ''}\n\n\`\`\`text\n${made.map(pretty).join('\n')}\n\`\`\`\n\n**Copy ${n === 1 ? 'it' : 'them'} now and keep a copy.** Only this page shows the whole key.\n\nThe buyer opens Settings, then Licence, and types it in.`, made.map(k => '+' + id(k)));
} else if (action === 'off' || action === 'on') {
  const k = tidy(KEY); if (k.length !== 25 && k.length !== 5) fail('Give the whole key, or its last 5 characters.');
  const hit = list.filter(r => k.length === 25 ? r.id === id(k) : r.tail === k);
  if (!hit.length) fail('There is no such key. Choose "Show all keys" to see the list.');
  if (hit.length > 1) fail('More than one key ends like that. Give the whole key.');
  hit[0].on = action === 'on'; save();
  done(`## The key is ${action}\n\n${table(hit)}\n\n${action === 'off' ? 'Computers with this key notice within about 6 hours, or at the next sign-in. They keep working, but stop getting new versions of Upario once the trial is over.' : 'It works again.'}`, [(action === 'on' ? '+' : '-') + hit[0].id]);
} else if (action === 'list') done(`## License keys\n\n${list.filter(r => r.on).length} on, ${list.filter(r => !r.on).length} off\n\n${table(list)}`);
else fail('Unknown action.');
