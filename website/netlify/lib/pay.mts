// The shop. People pay by card with Stripe, or with PayPal, whichever the owner connected.
// The keys of an order are worked out from the order's secret number, so nothing has to store them, and paying twice for the same order is not possible.
import {createHash, createHmac, randomBytes} from 'node:crypto';
import {id, keyFrom, pretty, send, setKeys, store, tidyWho} from './keys.mts';
import {inside} from './door.mts';
import {broken} from './file.mts';
import {type Got, type Mode, real, Refused, type Way} from './way.mts';
import {stripe} from './stripe.mts';
import {paypal} from './paypal.mts';
export {Refused};

export const WAYS = {stripe, paypal} satisfies Record<string, Way>;
export type By = keyof typeof WAYS;
const BY = Object.keys(WAYS) as By[];
export type Sale = {cents: number; three: number; ten: number; cur: string; mail: string; open: boolean; free: boolean};
export type Order = {order: string; by: By; pay: string; n: number; cents: number; back: number; cur: string; who: string; mail: string; at: string; state: 'paid' | 'back'; fight: boolean; live: boolean};
export const CURS = ['usd', 'eur', 'gbp', 'cad', 'aud'], MOST = 50;
const firstSale: Sale = {cents: 0, three: 0, ten: 0, cur: 'usd', mail: '', open: false, free: false};

export const sale = async (): Promise<Sale> => ({...firstSale, ...await store().get('sale', {type: 'json'}) as Partial<Sale> | null});
export const setSale = (s: Sale) => store().setJSON('sale', s);
export const each = (s: Sale, n: number) => n >= 10 && s.ten || n >= 3 && s.three || s.cents;
export const money = (cents: number, cur: string) => new Intl.NumberFormat('en-US', {style: 'currency', currency: cur.toUpperCase(), minimumFractionDigits: cents % 100 ? 2 : 0}).format(cents / 100);

// The address of the website, also when somebody looks at it through one of Netlify's other addresses.
export const siteOf = (req: Request) => real() && Netlify.env.get('URL') || new URL(req.url).origin;
const calls = (by: By, site: string) => `${site}/api/paid/${by}`;

/* ---------- ways to pay ---------- */
// How each way stands. "ready" means it also knows where to call us. "why" says what is wrong with the keys.
export type Stand = {mode: Mode; ready: boolean; why: string};
export async function stands(site: string) {
  const one = async (by: By): Promise<Stand> => { try { const mode = await WAYS[by].mode(); return {mode, ready: !!mode && await WAYS[by].hooked(calls(by, site)), why: ''}; } catch (e) { if (!(e instanceof Refused)) throw e; return {mode: '', ready: false, why: e.message}; } };
  return Object.fromEntries(await Promise.all(BY.map(async by => [by, await one(by)]))) as Record<By, Stand>;
}
// What this visitor can pay with. With test money only the owner can buy, so nobody else gets a key for nothing.
export async function offered(req: Request, s: Sale) {
  if (!s.cents) return [];
  const own = inside(req), [st, stuck] = await Promise.all([stands(siteOf(req)), s.open ? broken() : false]);
  return BY.filter(by => st[by].ready && (st[by].mode === 'live' ? s.open && !stuck : own)).map(by => ({by, test: st[by].mode === 'test'}));
}
export async function ready(site: string) {
  const st = await stands(site);
  for (const by of BY) if (st[by].mode) try { await WAYS[by].hook(calls(by, site)); } catch (e) { if (!(e instanceof Refused)) throw e; throw new Refused(`${WAYS[by].name} says: ${e.message}`); }
}

/* ---------- buying ---------- */
const ORDER = /^[\w-]{32}$/;
export async function begin(by: By, n: number, site: string) {
  const s = await sale(), order = randomBytes(24).toString('base64url');
  return WAYS[by].begin({order, name: nameOf(order), n, each: each(s, n), cur: s.cur, page: `${site}/buy/`});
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

// Is this paid? Then its keys start to work. The payment service tells us, and the buyer's own page asks too, whichever is first.
export async function settle(session: string): Promise<Order | null> {
  const by = BY.find(b => WAYS[b].is(session)), g: Got | null = by ? await WAYS[by].look(session) : null;
  if (!by || !g || !ORDER.test(g.order) || !Number.isInteger(g.n) || g.n < 1 || g.n > MOST) return null;
  const old = await orderAt(g.order); if (old) return old.data;
  const o: Order = {order: g.order, by, pay: g.pay, n: g.n, cents: g.cents, back: 0, cur: g.cur, who: tidyWho(g.who), mail: tidyWho(g.mail), at: g.at.slice(0, 19) + 'Z', state: 'paid', fight: false, live: g.live};
  await setKeys((await keysOf(o)).map(k => ({key: k, who: `${o.live ? '' : 'Test. '}${o.who || o.mail || 'Shop'}, order ${nameOf(o.order)}`, at: o.at})));
  if (!(await store().setJSON('order/' + o.order, o, {onlyIfNew: true})).modified) return (await orderAt(o.order))!.data;
  await send();
  return o;
}
const stop = async (o: Order) => {const ids = (await keysOf(o)).map(id); await setKeys([], ids); await send();};

export async function show(order: string, session: string) {
  const o = (await orderAt(order))?.data || (session ? await settle(session) : null);
  if (!o || o.order !== order) return null;
  return {name: nameOf(o.order), by: o.by, state: o.state, n: o.n, paid: money(o.cents, o.cur), mail: o.mail, test: !o.live, keys: o.state === 'paid' ? (await keysOf(o)).map(pretty) : []};
}
export const paid = async (order: string) => (await orderAt(order))?.data.state === 'paid';

export async function payBack(order: string) {
  const o = (await orderAt(order))?.data;
  if (!o) return false;
  const w = WAYS[o.by], mode = await w.mode();
  if (o.live && mode !== 'live') throw new Refused(`This was paid with real money. Put the live key of ${w.name} back into Netlify first.`);
  if (o.state === 'paid' && (o.live || mode === 'test')) await w.back(o.pay);
  await stop(o); // before the order says so: if this fails, the button is still there
  if (o.state === 'paid') await changeOrder(order, x => ({state: 'back', back: x.cents}));
  return true;
}

export type Sold = Order & {name: string; ids: string[]};
export async function orders(): Promise<Sold[]> {
  const s = store(), {blobs} = await s.list({prefix: 'order/'}), out: Sold[] = [];
  for (let i = 0; i < blobs.length; i += 40) for (const o of await Promise.all(blobs.slice(i, i + 40).map(b => s.get(b.key, {type: 'json'}) as Promise<Order | null>))) if (o) out.push({...o, name: nameOf(o.order), ids: (await keysOf(o)).map(id)});
  return out.sort((a, b) => a.at < b.at ? 1 : -1);
}

/* ---------- Stripe and PayPal call us ---------- */
export async function told(by: string, text: string, head: Headers) {
  const w = Object.hasOwn(WAYS, by) ? WAYS[by as By] : null, x = w && await w.told(text, head);
  if (!x) return false;
  if (x.session) try { if (w.is(x.session)) await settle(x.session); } catch (e) { if ((e as Refused).code !== 'declined') throw e; }
  const was = x.order ? (await orderAt(x.order))?.data : null;
  if (!was || was.by !== by || was.pay !== x.pay) return true; // something else that is sold with the same account
  const now = await changeOrder(was.order, o => ({...(x.fight === undefined ? {} : {fight: x.fight}), back: x.full ? o.cents : Math.max(o.back, x.back || 0), ...(x.full ? {state: 'back' as const} : {})}));
  if (now && x.full) await stop(now); // also when the order says it already, in case it broke off here the last time
  return true;
}
