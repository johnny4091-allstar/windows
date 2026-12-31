// One key, one computer. A key locks itself to the first computer it is typed into, and every answer is signed, so a computer can tell that it came from here.
// A computer sends four scrambled marks: of its main board, start-up chip, disk and network chip. Three of the four must still match, so a new disk changes nothing.
import {createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes, sign, verify} from 'node:crypto';
import {find, shop, store, tidyWho} from './keys.mts';
import {turn} from './limit.mts';

export type Seat = {seat: string; parts: string[]; name: string; code: string; at: string; seen: string; tries: string[]}; // without a seat the key is free
type Ask = {parts: string[]; name: string; code: string; nonce: string};
const now = () => new Date().toISOString().slice(0, 19) + 'Z';

// The signing key is made the first time it is needed and stays in the store. The update site signs the public half, and that is how computers get to know it.
let mine: {secret: string; at: string} | null = null;
async function own() {
  const s = store();
  if (mine && Netlify.context?.deploy?.context === 'production') return mine;
  if (!await s.get('lock', {type: 'json'})) await s.setJSON('lock', {secret: generateKeyPairSync('ed25519').privateKey.export({format: 'der', type: 'pkcs8'}).toString('base64'), at: now()}, {onlyIfNew: true});
  return mine = await s.get('lock', {type: 'json'}) as {secret: string; at: string};
}
const secret = async () => createPrivateKey({key: Buffer.from((await own()).secret, 'base64'), format: 'der', type: 'pkcs8'});
export const lockKey = async () => createPublicKey(await secret()).export({format: 'der', type: 'spki'}).subarray(-32).toString('base64');

const same = (a: string[], b: string[]) => a.filter((x, i) => x && x === b[i]).length >= Math.max(1, a.filter(Boolean).length - 1);
const answer = async (state: string, nonce: string, more = {}) => {const body = JSON.stringify({state, nonce, at: now(), ...more}); return {body, sig: sign(null, Buffer.from(body), await secret()).toString('base64')};};
const seat = async (id: string) => await store().getWithMetadata('pc/' + id, {type: 'json'}) as {data: Seat; etag?: string} | null;
// Writes only when nobody else changed it in between.
const put = async (id: string, to: Seat, old: {etag?: string} | null) => (await store().setJSON('pc/' + id, to, old ? {onlyIfMatch: old.etag!} : {onlyIfNew: true})).modified;

async function take(id: string, a: Ask) {
  for (let i = 0; i < 6; i++) {
    const old = await seat(id), d = old?.data;
    if (d?.seat && !same(d.parts, a.parts)) {
      if (!d.tries.includes(a.code) && d.tries.length < 50 && !await put(id, {...d, tries: [...d.tries, a.code]}, old)) continue;
      return answer('other', a.nonce, {id, name: d.name, since: d.at});
    }
    const to: Seat = {seat: d?.seat || randomBytes(12).toString('base64url'), parts: a.parts, name: a.name, code: a.code, at: d?.seat ? d.at : now(), seen: now(), tries: d?.seat ? d.tries : []};
    if (!await put(id, to, old) || !d?.seat && (await seat(id))?.data.seat !== to.seat) continue; // a look after a new lock, in case two came at once
    return answer('ok', a.nonce, {id, seat: to.seat, parts: to.parts});
  }
  return answer('busy', a.nonce);
}

// Someone types a key in.
export async function lock(id: string, a: Ask) {
  const k = await find(id);
  return !k ? answer('unknown', a.nonce) : !k.on ? answer('off', a.nonce, {id}) : take(id, a);
}
// A computer that was activated before keys had a lock only knows the mark of its key. That mark is no secret, so this works once, only for keys from before, and only for the first two months.
// For the same reason the answer does not say which computer has a key.
export async function claim(id: string, a: Ask) {
  const k = await find(id);
  if (!k) return answer('unknown', a.nonce);
  if (!k.on) return answer('off', a.nonce, {id});
  const d = (await seat(id))?.data, from = (await own()).at;
  if (d?.seat) return same(d.parts, a.parts) ? take(id, a) : answer('other', a.nonce, {id});
  return !d && k.at < from && Date.now() < Date.parse(from) + 60 * DAY ? take(id, a) : answer('again', a.nonce, {id});
}
// The signed answer from before proves which computer is asking.
export async function known(body: unknown, sig: unknown) {
  if (typeof body !== 'string' || typeof sig !== 'string' || body.length > 2000) return null;
  try {const t = JSON.parse(body); return verify(null, Buffer.from(body), createPublicKey(await secret()), Buffer.from(sig, 'base64')) && t.state === 'ok' ? t as {id: string; seat: string} : null;} catch {return null;}
}
export async function check(t: {id: string; seat: string}, a: Ask) {
  const k = await find(t.id), d = (await seat(t.id))?.data;
  return !k?.on ? answer('off', a.nonce, {id: t.id}) : d?.seat !== t.seat ? answer('moved', a.nonce, {id: t.id}) : take(t.id, a);
}
export async function free(id: string, who?: string) {
  for (let i = 0; i < 6; i++) {
    const old = await seat(id);
    if (!old?.data.seat || who !== undefined && old.data.seat !== who) return false;
    if (await put(id, {...old.data, seat: '', parts: [], tries: []}, old)) return true;
  }
  return false;
}
export const freed = (nonce: string, id: string) => answer('free', nonce, {id});

// One free trial for each computer, also after Upario was installed again. A computer sends the same four marks, scrambled for trials only.
// Every mark leads to the trials that had it, so a computer is found without reading them all.
// Parts that one of the two did not tell do not count against it: a network chip that is switched off, or a disk the install disc cannot see. Two must still be the same.
const twin = (a: string[], b: string[]) => {const both = a.map((x, i) => !!x && !!b[i]), hits = a.filter((x, i) => both[i] && x === b[i]).length; return same(a, b) || hits > 1 && hits >= both.filter(Boolean).length - 1;};
const NEW = 60; // new trials for each place and day: enough for a school
export type Trial = {id: string; parts: string[]; name: string; code: string; at: string; ends: string; seen: string};
const DAY = 864e5, stamp = (t: number) => new Date(t).toISOString().slice(0, 19) + 'Z';
const trialAt = async (id: string) => await store().getWithMetadata('trial/' + id, {type: 'json'}) as {data: Trial; etag?: string} | null;
// When several were started at the same moment, the first one counts.
const early = (a: {at: string; id: string}, b: {at: string; id: string}) => a.at + a.id < b.at + b.id ? -1 : 1;
async function trialOf(parts: string[]) {
  const s = store(), hits: Record<string, number> = {};
  await Promise.all(parts.map(async (p, i) => {if (p) for (const b of (await s.list({prefix: `mark/${i}${p}/`})).blobs) {const id = b.key.split('/')[2]; hits[id] = (hits[id] || 0) + 1;}}));
  const near = Object.entries(hits).sort((a, b) => b[1] - a[1]).slice(0, 20), all = await Promise.all(near.map(([id]) => trialAt(id)));
  return all.filter(t => t && twin(t.data.parts, parts)).sort((a, b) => early(a!.data, b!.data))[0] || null;
}
const leadTo = (id: string, parts: string[]) => Promise.all(parts.map((p, i) => p && store().set(`mark/${i}${p}/${id}`, 'x')));
export async function trial(a: Ask, since: unknown, from = '') {
  let asked = false;
  for (let i = 0; i < 6; i++) {
    const old = await trialOf(a.parts), t = Date.now();
    if (!old) {
      if (!asked && !(await turn('fresh/' + from, NEW, DAY)).ok) return answer('busy', a.nonce);
      asked = true;
      // A computer that began its trial before trials were written down here says when, and that can only make it shorter.
      const was = typeof since === 'number' && since > t - 400 * DAY && since < t ? since : t, id = randomBytes(12).toString('base64url');
      await store().setJSON('trial/' + id, {id, parts: a.parts, name: a.name, code: a.code, at: stamp(was), ends: stamp(was + (await shop()).trial * DAY), seen: now()} satisfies Trial, {onlyIfNew: true});
      await leadTo(id, a.parts);
      continue; // a second look, in case two came at once
    }
    // The install disc cannot see which disk is the computer's own, so a mark that is missing now keeps its old value.
    const parts = a.parts.map((p, i) => p || old.data.parts[i]), d = {...old.data, parts, name: a.name, code: a.code, seen: now()};
    await leadTo(d.id, parts.map((p, i) => p === old.data.parts[i] ? '' : p));
    if (!(await store().setJSON('trial/' + d.id, d, {onlyIfMatch: old.etag!})).modified) continue;
    return answer('trial', a.nonce, {id: d.id, start: d.at, ends: d.ends, parts: d.parts});
  }
  return answer('busy', a.nonce);
}
export async function more(id: string, days: number) {
  for (let i = 0; i < 6; i++) {
    const old = await trialAt(id); if (!old) return false;
    if ((await store().setJSON('trial/' + id, {...old.data, ends: stamp(Math.max(Date.now(), Date.parse(old.data.ends)) + days * DAY)}, {onlyIfMatch: old.etag!})).modified) return true;
  }
  return false;
}
export async function trials(): Promise<Omit<Trial, 'parts'>[]> {
  const s = store(), {blobs} = await s.list({prefix: 'trial/'}), out: Omit<Trial, 'parts'>[] = [];
  for (let i = 0; i < blobs.length; i += 40) for (const d of await Promise.all(blobs.slice(i, i + 40).map(b => s.get(b.key, {type: 'json'}) as Promise<Trial | null>))) if (d) {const {parts, ...t} = d; out.push(t);}
  out.sort(early);
  return out.filter((t, i) => out.findIndex(o => o.code === t.code) === i).reverse();
}

export function readAsk(b: Record<string, unknown>): Ask | null {
  const {parts, code, nonce} = b;
  if (!Array.isArray(parts) || parts.length !== 4 || !parts.every(p => typeof p === 'string' && /^(?:[0-9a-f]{32})?$/.test(p)) || !parts.some(Boolean)) return null;
  if (typeof code !== 'string' || !/^UP(?:-[0-9A-HJKMNP-TV-Z]{4}){3}$/.test(code) || typeof nonce !== 'string' || !/^[\w-]{16,64}$/.test(nonce)) return null;
  return {parts, code, nonce, name: tidyWho(b.name).slice(0, 60) || 'Computer'};
}

export type Place = {pc: string; code: string; since: string; seen: string; tries: number};
export async function places(): Promise<Record<string, Place>> {
  const s = store(), {blobs} = await s.list({prefix: 'pc/'}), out: Record<string, Place> = {};
  for (let i = 0; i < blobs.length; i += 40) await Promise.all(blobs.slice(i, i + 40).map(async b => {const d = await s.get(b.key, {type: 'json'}) as Seat | null; if (d?.seat) out[b.key.slice(3)] = {pc: d.name, code: d.code, since: d.at, seen: d.seen, tries: d.tries.length};}));
  return out;
}
