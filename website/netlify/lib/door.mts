// Who may use the admin page: one owner, one password. It lives in Netlify's settings as ADMIN_PASSWORD, never in the code.
import {createHmac, randomBytes, scryptSync, timingSafeEqual} from 'node:crypto';
import {store} from './keys.mts';

const NAME = '__Host-upario', HOURS = 12, TRIES = 8, WAIT = 15 * 60e3;
const password = () => Netlify.env.get('ADMIN_PASSWORD') || '';
export const ready = () => password().length >= 12;

let seal: {of: string; key: Buffer} | null = null; // a new password signs everyone out
const key = () => (seal?.of === password() ? seal : seal = {of: password(), key: scryptSync(password(), 'upario-admin', 32)}).key;
const sign = (s: string) => createHmac('sha256', key()).update(s).digest('base64url');
const same = (a: string, b: string) => {const k = randomBytes(32), h = (s: string) => createHmac('sha256', k).update(s).digest(); return timingSafeEqual(h(a), h(b));};

const cookie = (value: string, age: number) => `${NAME}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;
export const out = () => cookie('', 0);
export const inside = (req: Request) => {
  if (!ready()) return false;
  const [end, salt, mark] = (req.headers.get('cookie') || '').match(new RegExp(`(?:^|; )${NAME}=([\\w.-]+)`))?.[1].split('.') || [];
  return !!mark && Number(end) > Date.now() && same(mark, sign(end + '.' + salt));
};

// A page on another website must not be able to press buttons here.
export const ours = (req: Request) => {
  const from = req.headers.get('origin'), site = req.headers.get('sec-fetch-site');
  try { return !!from && new URL(from).host === new URL(req.url).host && (!site || site === 'same-origin') && (req.headers.get('content-type') || '').startsWith('application/json'); } catch { return false; }
};

export async function enter(given: unknown, ip: string): Promise<{cookie: string} | {wait: true} | {wrong: true}> {
  const s = store(), from = 'try/' + createHmac('sha256', key()).update(ip).digest('hex').slice(0, 24) + '/';
  const {blobs} = await s.list({prefix: from}), recent = blobs.filter(b => Number(b.key.split('/')[2].split('-')[0]) > Date.now() - WAIT);
  if (recent.length >= TRIES) return {wait: true};
  if (typeof given !== 'string' || given.length > 200 || !same(given, password())) {
    await s.set(`${from}${Date.now()}-${randomBytes(4).toString('hex')}`, 'x');
    return {wrong: true};
  }
  await Promise.all(blobs.map(b => s.delete(b.key)));
  const end = Date.now() + HOURS * 3600e3, salt = randomBytes(9).toString('base64url');
  return {cookie: cookie(`${end}.${salt}.${sign(end + '.' + salt)}`, HOURS * 3600)};
}
