// The licence keys. The website stores a fingerprint of each key, never the key itself, so a new key is shown only once.
// Each key has its own entry, so two changes at the same time cannot overwrite each other.
import {createHash, randomBytes} from 'node:crypto';
import {getStore} from '@netlify/blobs';
import start from './start.json' with {type: 'json'};

export type Key = {id: string; tail: string; who: string; on: boolean; at: string};
export type Shop = {price: string; url: string; trial: number};

const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const check = (s: string) => ABC[[...s].reduce((n, c, i) => (n + (i * 2 + 1) * ABC.indexOf(c)) % 32, 7)];
export const id = (k: string) => createHash('sha256').update('updraft-licence:' + k).digest('hex'); // the same as on the computers
export const pretty = (k: string) => k.match(/.{5}/g)!.join('-');
export const tidyWho = (s: unknown) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().replace(/\s+/g, ' ').slice(0, 80);

// Previews of the website get their own list, so trying something there cannot touch a customer's key.
const live = () => Netlify.context?.deploy?.context === 'production';
export const store = () => getStore({name: live() ? 'licences' : 'licences-preview', consistency: 'strong'});
const firstShop: Shop = {price: '', url: '', trial: 14};

export async function list(): Promise<Key[]> {
  const s = store();
  let {blobs} = await s.list({prefix: 'key/'});
  const early = (start as Key[]).filter(k => !blobs.some(b => b.key === 'key/' + k.id)); // keys made before there was a website
  if (early.length) {
    await Promise.all(early.map(k => s.setJSON('key/' + k.id, k, {onlyIfNew: true})));
    blobs = [...blobs, ...early.map(k => ({key: 'key/' + k.id, etag: ''}))];
  }
  const out: Key[] = [];
  for (let i = 0; i < blobs.length; i += 40) out.push(...(await Promise.all(blobs.slice(i, i + 40).map(b => s.get(b.key, {type: 'json'})))).filter(Boolean) as Key[]);
  return out.sort((a, b) => a.at < b.at ? 1 : a.at > b.at ? -1 : a.tail < b.tail ? -1 : 1);
}

// One key. The first ones were made before there was a website and may not be in the store yet.
export const find = async (which: string) => await store().get('key/' + which, {type: 'json'}) as Key | null ?? (start as Key[]).find(k => k.id === which) ?? null;

export const keyFrom = (bytes: Uint8Array) => {const body = [...bytes.subarray(0, 24)].map(b => ABC[b & 31]).join(''); return body + check(body);};
export async function make(who: string, count: number) {
  const made = Array.from({length: count}, () => keyFrom(randomBytes(24))), at = new Date().toISOString().slice(0, 19) + 'Z';
  await setKeys(made.map(key => ({key, who, at})));
  return made.map(pretty);
}
// Keys that start to work, and the marks of keys that stop.
export async function setKeys(on: {key: string; who: string; at: string}[], off: string[] = []) {
  const s = store();
  await Promise.all([...on.map(({key: k, who, at}) => s.setJSON('key/' + id(k), {id: id(k), tail: k.slice(-5), who, on: true, at} satisfies Key, {onlyIfNew: true})), ...off.map(i => change(i, {on: false}))]);
}

export async function change(which: string, to: Partial<Pick<Key, 'on' | 'who'>>) {
  const s = store();
  for (let i = 0; i < 8; i++) {
    const there = await s.getWithMetadata('key/' + which, {type: 'json'}) as {data: Key; etag?: string} | null, old = there?.data ?? (start as Key[]).find(k => k.id === which);
    if (!old) return null;
    const now = {...old, ...to};
    // Only when nobody else changed it in between, so a new name cannot switch a key on again that was just paid back.
    if ((await s.setJSON('key/' + which, now, there ? {onlyIfMatch: there.etag!} : {onlyIfNew: true})).modified) return now;
  }
  throw new Error('The key is being changed by somebody else.');
}

export const shop = async (): Promise<Shop> => ({...firstShop, ...await store().get('shop', {type: 'json'}) as Partial<Shop> | null});
export const setShop = (v: Shop) => store().setJSON('shop', v);

// Tells the update site to fetch the list again. It signs the list, and computers only believe what it signed.
export async function send(): Promise<'sent' | 'off' | 'failed'> {
  const hook = (Netlify.env.get('RENDER_HOOK') || '').trim();
  if (!live() || !/^https:\/\/api\.render\.com\/deploy\/srv-[\w-]+\?key=[\w-]+$/.test(hook)) return 'off';
  try { return (await fetch(hook, {method: 'POST', signal: AbortSignal.timeout(8000)})).ok ? 'sent' : 'failed'; } catch { return 'failed'; }
}

// Do computers see the list as it is here?
export async function arrived() {
  const site = Netlify.env.get('UPDATE_SITE') || 'https://updraft-updates-anrc.onrender.com';
  try {
    const get = async (f: string) => (await fetch(`${site}/${f}?${Date.now()}`, {signal: AbortSignal.timeout(8000)})).json();
    const [keys, news, mine, s] = await Promise.all([get('licences.json'), get('updates.json'), list(), shop()]);
    const want = mine.filter(k => k.on).map(k => k.id).sort().join();
    return [...keys.active].sort().join() === want && (['price', 'url', 'trial'] as const).every(f => (news.store[f] ?? '') === s[f]);
  } catch { return null; }
}
