// Cards and whatever else is switched on at Stripe. Stripe takes the money on its own page, so no card number ever comes near this website.
import {createHash, createHmac, timingSafeEqual} from 'node:crypto';
import {store} from './keys.mts';
import {type Any, ask, env, type Mode, real, Refused, type Way} from './way.mts';

const VERSION = '2026-12-16.endive', SESSION = /^cs_(?:live|test)_\w{10,200}$/;
const EVENTS = ['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'charge.refunded', 'charge.dispute.created', 'charge.dispute.closed'];
const key = () => env('STRIPE_KEY');
// Previews of the website can only play with test money.
const mode = (): Mode => {const m = key().match(/^[sr]k_(live|test)_\w{10,}$/); return !m || m[1] === 'live' && !real() ? '' : m[1] as Mode;};

const flat = (o: Any, at = ''): [string, string][] => Object.entries(o).flatMap(([k, v]) => {const p = at ? `${at}[${k}]` : k; return v === undefined ? [] : v && typeof v === 'object' ? flat(v, p) : [[p, String(v)] as [string, string]];});
async function api(path: string, body?: Any | null, once = '', method = body ? 'POST' : 'GET'): Promise<Any> {
  if (!mode()) throw new Refused('The shop is not connected to Stripe yet.');
  const [status, d] = await ask('Stripe', 'https://api.stripe.com/v1/' + path, {method, headers: {authorization: 'Bearer ' + key(), 'stripe-version': VERSION, ...(once ? {'idempotency-key': once} : {})}, ...(body ? {body: new URLSearchParams(flat(body))} : {})});
  if (status > 299) throw new Refused(status === 401 ? 'Stripe does not know the key in STRIPE_KEY.' : d.error?.message || 'Stripe said no.', d.error?.code || d.error?.type, status);
  return d;
}

type Hook = {id: string; secret: string; url: string; of: string};
const mark = () => createHash('sha256').update('upario-hook:' + key()).digest('hex').slice(0, 24);
const known = () => store().get('hook/stripe', {type: 'json'}) as Promise<Hook | null>;

export const stripe: Way = {
  name: 'Stripe',
  mode: async () => mode(),
  is: s => SESSION.test(s),
  async begin(b) {
    const many = b.n === 1 ? ['key', 'it'] : ['keys', 'them'];
    return (await api('checkout/sessions', {
      mode: 'payment', submit_type: 'pay', client_reference_id: b.order, metadata: {upario: 1, n: b.n},
      line_items: {0: {quantity: b.n, price_data: {currency: b.cur, unit_amount: b.each, product_data: {name: 'Upario license key', description: 'For one computer. New versions of Upario as they come out.'}}}},
      payment_intent_data: {description: `Upario license ${many[0]}. See ${many[1]} again at ${b.page}?order=${b.order}`, metadata: {upario: b.order}},
      success_url: `${b.page}?order=${b.order}&s={CHECKOUT_SESSION_ID}`, cancel_url: b.page,
    }, b.order)).url;
  },
  async look(session) {
    const s = await api('checkout/sessions/' + session + '?expand[]=payment_intent.latest_charge'), p = s.payment_intent;
    if (!s.metadata?.upario || s.livemode !== (mode() === 'live') || s.payment_status !== 'paid') return null; // not paid, or something else that is sold with the same account
    if (p?.latest_charge?.refunded) return null; // paid back before we heard of it, and Stripe still calls that paid
    return {order: String(s.client_reference_id || ''), pay: String(p?.id || p || ''), n: Number(s.metadata.n), cents: s.amount_total, cur: s.currency, who: s.customer_details?.name, mail: s.customer_details?.email, at: new Date((s.created || Date.now() / 1000) * 1000).toISOString(), live: s.livemode};
  },
  async back(pay) { try { await api('refunds', {payment_intent: pay}); } catch (e) { if ((e as Refused).code !== 'charge_already_refunded') throw e; } },
  async hooked(url) {const h = await known(); return !!h && h.of === mark() && h.url === url;},
  // Tells Stripe where to call when somebody has paid. It answers with a secret that proves a call is really from Stripe.
  async hook(url) {
    if (await this.hooked(url)) return;
    const there = await api('webhook_endpoints?limit=100'), d = await api('webhook_endpoints', {url, description: 'Upario shop', enabled_events: Object.assign({}, EVENTS), api_version: VERSION});
    await store().setJSON('hook/stripe', {id: d.id, secret: d.secret, url, of: mark()} satisfies Hook);
    for (const h of there.data || []) if (h.url === url) await api('webhook_endpoints/' + h.id, null, '', 'DELETE').catch(() => {});
  },
  async told(text, head) {
    const seal = head.get('stripe-signature') || '', h = await known(), t = seal.match(/(?:^|,)t=(\d+)/)?.[1];
    if (!h || !t || Math.abs(Date.now() / 1000 - Number(t)) > 300) return null;
    const want = createHmac('sha256', h.secret).update(`${t}.${text}`).digest();
    if (![...seal.matchAll(/(?:^|,)v1=([0-9a-f]{64})/g)].some(m => timingSafeEqual(Buffer.from(m[1], 'hex'), want))) return null;
    const e = JSON.parse(text), o = e.data?.object || {}, type = String(e.type);
    // Real money while the test key is in: Stripe has to tell us again later, or the sale would be lost.
    if (e.livemode && mode() !== 'live') throw new Refused('A real payment, but the live key of Stripe is not in Netlify.');
    if (!e.livemode && mode() === 'live') return {};
    if (type.startsWith('checkout.session.')) return {session: String(o.id)};
    if (type !== 'charge.refunded' && !type.startsWith('charge.dispute.')) return {};
    // Not every call says which order it is about, so ask for the payment itself.
    const pay = String(o.payment_intent || 'none'), p = await api('payment_intents/' + encodeURIComponent(pay) + '?expand[]=latest_charge'), order = String(p.metadata?.upario || '');
    if (type === 'charge.refunded') return {order, pay, back: Number(p.latest_charge?.amount_refunded) || 0, full: !!p.latest_charge?.refunded};
    return {order, pay, fight: type === 'charge.dispute.created', full: type === 'charge.dispute.closed' && o.status === 'lost'};
  },
};
