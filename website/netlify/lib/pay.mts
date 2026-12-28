// The shop. Stripe takes the money on its own page, so no card number ever comes near this website.
// The keys of an order are worked out from the order's secret number, so nothing has to store them, and paying twice for the same order is not possible.
import {createHash, createHmac, randomBytes, timingSafeEqual} from 'node:crypto';
import {id, keyFrom, pretty, send, setKeys, store, tidyWho} from './keys.mts';

export type Sale = {cents: number; three: number; ten: number; cur: string; mail: string; open: boolean; free: boolean};
export type Order = {order: string; pay: string; n: number; cents: number; back: number; cur: string; who: string; mail: string; at: string; state: 'paid' | 'back'; fight: boolean; live: boolean};
export const CURS = ['usd', 'eur', 'gbp', 'cad', 'aud'], MOST = 50;
const firstSale: Sale = {cents: 0, three: 0, ten: 0, cur: 'usd', mail: '', open: false, free: false};

export const sale = async (): Promise<Sale> => ({...firstSale, ...await store().get('sale', {type: 'json'}) as Partial<Sale> | null});
export const setSale = (s: Sale) => store().setJSON('sale', s);
export const each = (s: Sale, n: number) => n >= 10 && s.ten || n >= 3 && s.three || s.cents;
export const money = (cents: number, cur: string) => new Intl.NumberFormat('en-US', {style: 'currency', currency: cur.toUpperCase(), minimumFractionDigits: cents % 100 ? 2 : 0}).format(cents / 100);

/* ---------- Stripe ---------- */
const VERSION = '2026-12-16.endive';
// The address of the website, also when somebody looks at it through one of Netlify's other addresses.
export const siteOf = (req: Request) => real() && Netlify.env.get('URL') || new URL(req.url).origin;
const real = () => Netlify.context?.deploy?.context === 'production';
const key = () => (Netlify.env.get('STRIPE_KEY') || '').trim();
// Previews of the website can only play with test money.
export const mode = (): 'live' | 'test' | '' => {const m = key().match(/^[sr]k_(live|test)_\w{10,}$/); return !m || m[1] === 'live' && !real() ? '' : m[1] as 'live' | 'test';};
export class Refused extends Error {code: string; constructor(m: string, code = '') {super(m); this.code = code;}}

type Any = Record<string, any>;
const flat = (o: Any, at = ''): [string, string][] => Object.entries(o).flatMap(([k, v]) => {const p = at ? `${at}[${k}]` : k; return v === undefined ? [] : v && typeof v === 'object' ? flat(v, p) : [[p, String(v)] as [string, string]];});
export async function stripe(path: string, body?: Any | null, once = '', method = body ? 'POST' : 'GET'): Promise<Any> {
  if (!mode()) throw new Refused('The shop is not connected to Stripe yet.');
  let r: Response;
  try { r = await fetch('https://api.stripe.com/v1/' + path, {method, headers: {authorization: 'Bearer ' + key(), 'stripe-version': VERSION, ...(once ? {'idempotency-key': once} : {})}, ...(body ? {body: new URLSearchParams(flat(body))} : {}), signal: AbortSignal.timeout(9000)}); } catch { throw new Refused('Stripe does not answer. Try again in a moment.'); }
  const d = await r.json().catch(() => ({})) as Any;
  if (!r.ok) throw new Refused(r.status === 401 ? 'Stripe does not know the key in STRIPE_KEY.' : d.error?.message || 'Stripe said no.', d.error?.code || d.error?.type || String(r.status));
  return d;
}

/* ---------- buying ---------- */
const ORDER = /^[\w-]{32}$/, SESSION = /^cs_(?:live|test)_\w{10,200}$/;
export async function begin(n: number, site: string) {
  const s = await sale(), order = randomBytes(24).toString('base64url'), page = `${site}/buy/`;
  const d = await stripe('checkout/sessions', {
    mode: 'payment', submit_type: 'pay', client_reference_id: order, metadata: {upario: 1, n},
    line_items: {0: {quantity: n, price_data: {currency: s.cur, unit_amount: each(s, n), product_data: {name: 'Upario license key', description: 'For one computer. New versions of Upario as they come out.'}}}},
    payment_intent_data: {description: `Upario license ${n === 1 ? 'key' : 'keys'}. See ${n === 1 ? 'it' : 'them'} again at ${page}?order=${order}`, metadata: {upario: order}},
    success_url: `${page}?order=${order}&s={CHECKOUT_SESSION_ID}`, cancel_url: page,
  }, order);
  return d.url as string;
}

let till: {secret: string} | null = null; // made the first time somebody buys
async function secret() {
  const s = store();
  if (till && real()) return till.secret;
  if (!await s.get('till', {type: 'json'})) await s.setJSON('till', {secret: randomBytes(32).toString('base64')}, {onlyIfNew: true});
  return (till = await s.get('till', {type: 'json'}) as {secret: string}).secret;
}
const keysOf = async (o: Pick<Order, 'order' | 'n'>) => {const k = await secret(); return Array.from({length: o.n}, (_, i) => keyFrom(createHmac('sha256', Buffer.from(k, 'base64')).update(`${o.order}:${i}`).digest()));};
export const nameOf = (order: string) => createHash('sha256').update('upario-order:' + order).digest('hex').slice(0, 8).toUpperCase().replace(/(.{4})/, '$1-');

const orderAt = async (order: string) => ORDER.test(order) ? await store().getWithMetadata('order/' + order, {type: 'json'}) as {data: Order; etag?: string} | null : null;
async function changeOrder(order: string, to: (o: Order) => Partial<Order>) {
  for (let i = 0; i < 6; i++) {
    const old = await orderAt(order); if (!old) return null;
    const now = {...old.data, ...to(old.data)};
    if ((await store().setJSON('order/' + order, now, {onlyIfMatch: old.etag!})).modified) return now;
  }
  throw new Refused('Somebody else is changing this order. Try again.');
}

// Is this paid? Then its keys start to work. Stripe tells us, and the buyer's own page asks too, whichever is first.
export async function settle(session: string): Promise<Order | null> {
  if (!SESSION.test(session)) return null;
  const s = await stripe('checkout/sessions/' + session), order = String(s.client_reference_id || ''), n = Number(s.metadata?.n);
  if (!s.metadata?.upario || !ORDER.test(order) || !Number.isInteger(n) || n < 1 || n > MOST || s.livemode !== (mode() === 'live')) return null; // something else that is sold with the same Stripe account
  if (s.payment_status !== 'paid') return null;
  const old = await orderAt(order); if (old) return old.data;
  const who = tidyWho(s.customer_details?.name), mail = tidyWho(s.customer_details?.email), at = new Date((s.created || Date.now() / 1000) * 1000).toISOString().slice(0, 19) + 'Z';
  const o: Order = {order, pay: String(s.payment_intent || ''), n, cents: s.amount_total, back: 0, cur: s.currency, who, mail, at, state: 'paid', fight: false, live: s.livemode};
  await setKeys((await keysOf(o)).map(k => ({key: k, who: `${o.live ? '' : 'Test. '}${who || mail || 'Shop'}, order ${nameOf(order)}`, at})));
  if (!(await store().setJSON('order/' + order, o, {onlyIfNew: true})).modified) return (await orderAt(order))!.data;
  await send();
  return o;
}
const stop = async (o: Order) => {const ids = (await keysOf(o)).map(id); await setKeys([], ids); await send();};

export async function show(order: string, session: string) {
  const o = (await orderAt(order))?.data || (session ? await settle(session) : null);
  if (!o || o.order !== order) return null;
  return {name: nameOf(o.order), state: o.state, n: o.n, paid: money(o.cents, o.cur), mail: o.mail, test: !o.live, keys: o.state === 'paid' ? (await keysOf(o)).map(pretty) : []};
}
export const paid = async (order: string) => (await orderAt(order))?.data.state === 'paid';

export async function payBack(order: string) {
  const o = (await orderAt(order))?.data;
  if (!o) return false;
  if (o.live && mode() !== 'live') throw new Refused('This was paid with real money. Put the live key back into STRIPE_KEY first.');
  if (o.state === 'paid') {
    if (o.live || mode() === 'test') try { await stripe('refunds', {payment_intent: o.pay}, 'back-' + order); } catch (e) { if ((e as Refused).code !== 'charge_already_refunded') throw e; }
    await changeOrder(order, x => ({state: 'back', back: x.cents}));
  }
  await stop(o);
  return true;
}

export type Sold = Order & {name: string; ids: string[]};
export async function orders(): Promise<Sold[]> {
  const s = store(), {blobs} = await s.list({prefix: 'order/'}), out: Sold[] = [];
  for (let i = 0; i < blobs.length; i += 40) for (const o of await Promise.all(blobs.slice(i, i + 40).map(b => s.get(b.key, {type: 'json'}) as Promise<Order | null>))) if (o) out.push({...o, name: nameOf(o.order), ids: (await keysOf(o)).map(id)});
  return out.sort((a, b) => a.at < b.at ? 1 : -1);
}

/* ---------- Stripe calls us ---------- */
const EVENTS = ['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'charge.refunded', 'charge.dispute.created', 'charge.dispute.closed'];
type Hook = {id: string; secret: string; url: string; of: string};
const mark = () => createHash('sha256').update('upario-hook:' + key()).digest('hex').slice(0, 24);
export const hooked = async (site: string) => {const h = await store().get('hook', {type: 'json'}) as Hook | null; return !!h && h.of === mark() && h.url === `${site}/api/paid`;};
// Tells Stripe where to call when somebody has paid. It answers with a secret that proves a call is really from Stripe.
export async function hook(site: string) {
  if (await hooked(site)) return;
  const url = `${site}/api/paid`, there = await stripe('webhook_endpoints?limit=100');
  const d = await stripe('webhook_endpoints', {url, description: 'Upario shop', enabled_events: Object.assign({}, EVENTS), api_version: VERSION});
  await store().setJSON('hook', {id: d.id, secret: d.secret, url, of: mark()} satisfies Hook);
  for (const h of there.data || []) if (h.url === url) await stripe('webhook_endpoints/' + h.id, null, '', 'DELETE').catch(() => {});
}
export async function told(text: string, seal: string) {
  const h = await store().get('hook', {type: 'json'}) as Hook | null, t = seal.match(/(?:^|,)t=(\d+)/)?.[1];
  if (!h || !t || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const want = createHmac('sha256', h.secret).update(`${t}.${text}`).digest();
  if (![...seal.matchAll(/(?:^|,)v1=([0-9a-f]{64})/g)].some(m => timingSafeEqual(Buffer.from(m[1], 'hex'), want))) return false;
  const e = JSON.parse(text), o = e.data?.object || {};
  if (e.livemode !== (mode() === 'live')) return true;
  if (e.type.startsWith('checkout.session.')) await settle(String(o.id));
  if (e.type === 'charge.refunded' || e.type.startsWith('charge.dispute.')) {
    // Not every call says which order it is about, so ask for the payment itself.
    const p = await stripe('payment_intents/' + encodeURIComponent(String(o.payment_intent || 'none')) + '?expand[]=latest_charge'), order = String(p.metadata?.upario || '');
    if (e.type === 'charge.refunded') {
      const full = !!p.latest_charge?.refunded, was = (await orderAt(order))?.data, now = await changeOrder(order, () => ({back: Number(p.latest_charge?.amount_refunded) || 0, ...(full ? {state: 'back' as const} : {})}));
      if (now && full && was?.state === 'paid') await stop(now);
    } else {
      const lost = e.type === 'charge.dispute.closed' && o.status === 'lost', now = await changeOrder(order, x => ({fight: e.type === 'charge.dispute.created', ...(lost ? {state: 'back' as const, back: x.cents} : {})}));
      if (now && lost) await stop(now);
    }
  }
  return true;
}
