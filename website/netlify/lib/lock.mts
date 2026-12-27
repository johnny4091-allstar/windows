// One key, one computer. A key locks itself to the first computer it is typed into, and every answer is signed, so a computer can tell that it came from here.
// A computer sends four scrambled marks: of its main board, start-up chip, disk and network chip. Three of the four must still match, so a new disk changes nothing.
import {createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes, sign, verify} from 'node:crypto';
import {find, store, tidyWho} from './keys.mts';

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
// A computer that was activated before keys had a lock only knows the mark of its key. That mark is no secret, so this works once, and only for keys from before.
export async function claim(id: string, a: Ask) {
  const k = await find(id);
  if (!k) return answer('unknown', a.nonce);
  if (!k.on) return answer('off', a.nonce, {id});
  const d = (await seat(id))?.data;
  return d?.seat && same(d.parts, a.parts) || !d && k.at < (await own()).at ? take(id, a) : d?.seat ? answer('other', a.nonce, {id, name: d.name, since: d.at}) : answer('again', a.nonce, {id});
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
