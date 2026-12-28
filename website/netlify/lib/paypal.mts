// PayPal. The buyer says yes on PayPal's own page. The money only moves when this website then collects it.
import {createHash} from 'node:crypto';
import {store} from './keys.mts';
import {type Any, ask, env, type Mode, real, Refused, type Way} from './way.mts';

const id = () => env('PAYPAL_ID'), secret = () => env('PAYPAL_SECRET'), there = () => id().length > 20 && secret().length > 20;
const mark = () => createHash('sha256').update(`upario-paypal:${id()}:${secret()}`).digest('hex').slice(0, 24);
const host = (live: boolean) => live ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';

/* ---------- signing in to PayPal ---------- */
// Real and test ID look the same. So ask the real PayPal first, then the one for testing, and remember which of them knew it.
type Kind = {of: string; live: boolean};
let kind: Kind | null = null, bad = {of: '', until: 0}, pass = {of: '', word: '', until: 0};
async function enter(live: boolean) {
  const [status, d] = await ask('PayPal', host(live) + '/v1/oauth2/token', {method: 'POST', headers: {authorization: 'Basic ' + Buffer.from(`${id()}:${secret()}`).toString('base64'), 'content-type': 'application/x-www-form-urlencoded'}, body: 'grant_type=client_credentials'});
  if (status === 401) return false;
  if (status > 299 || !d.access_token) throw new Refused('PayPal does not answer. Try again in a moment.', 'away');
  pass = {of: mark(), word: d.access_token, until: Date.now() + (Number(d.expires_in) || 600) * 900};
  return true;
}
async function which(): Promise<boolean> {
  const of = mark();
  if (kind?.of !== of) kind = await store().get('paypal', {type: 'json'}) as Kind | null;
  if (kind?.of === of) return kind.live;
  const no = new Refused('PayPal does not know the ID and secret in PAYPAL_ID and PAYPAL_SECRET.', 'who');
  if (bad.of === of && bad.until > Date.now()) throw no;
  for (const live of [true, false]) if (await enter(live)) {await store().setJSON('paypal', kind = {of, live}); return live;}
  bad = {of, until: Date.now() + 30e3};
  throw no;
}
// Previews of the website can only play with test money.
const mode = async (): Promise<Mode> => {if (!there()) return ''; const live = await which(); return live ? real() ? 'live' : '' : 'test';};
async function api(path: string, body?: string | Any | null, method = body ? 'POST' : 'GET', once = '', again = true): Promise<Any> {
  if (!await mode()) throw new Refused('The shop is not connected to PayPal yet.');
  const live = await which();
  if ((pass.of !== mark() || pass.until < Date.now()) && !await enter(live)) throw new Refused('PayPal does not know the ID and secret in PAYPAL_ID and PAYPAL_SECRET.', 'who');
  const [status, d] = await ask('PayPal', host(live) + path, {method, headers: {authorization: 'Bearer ' + pass.word, 'content-type': 'application/json', prefer: 'return=representation', ...(once ? {'paypal-request-id': once} : {})}, ...(body ? {body: typeof body === 'string' ? body : JSON.stringify(body)} : {})});
  if (status === 401 && again) {pass.until = 0; return api(path, body, method, once, false);}
  if (status > 299) throw new Refused(d.details?.[0]?.description || d.message || 'PayPal said no.', d.details?.[0]?.issue || d.name, status);
  return d;
}

/* ---------- money ---------- */
const value = (cents: number) => (cents / 100).toFixed(2), cents = (m: Any | undefined) => Math.round(Number(m?.value) * 100) || 0;
const ID = /^[0-9A-Z]{10,36}$/, takeOf = (d: Any): Any | undefined => d.purchase_units?.[0]?.payments?.captures?.[0];
// Which payments this website began, for which order and at what price. Without this list, somebody could pay themselves at PayPal and ask us for the keys.
type Begun = {order: string; n: number; cents: number; cur: string};
const begun = (pp: string) => 'begun/' + pp;

const EVENTS = ['CHECKOUT.ORDER.APPROVED', 'PAYMENT.CAPTURE.COMPLETED', 'PAYMENT.CAPTURE.REFUNDED', 'PAYMENT.CAPTURE.REVERSED', 'CUSTOMER.DISPUTE.CREATED', 'CUSTOMER.DISPUTE.RESOLVED'];
type Hook = {id: string; url: string; of: string};
const known = () => store().get('hook/paypal', {type: 'json'}) as Promise<Hook | null>;
const linked = (o: Any, what: string) => (o.links || []).map((l: Any) => String(l.href).match(new RegExp(`/${what}/([0-9A-Z]+)(?:$|[/?])`))?.[1]).find(Boolean) as string | undefined;

export const paypal: Way = {
  name: 'PayPal',
  mode,
  is: s => ID.test(s),
  async begin(b) {
    const cur = b.cur.toUpperCase(), sum = {currency_code: cur, value: value(b.each * b.n)}, see = `See ${b.n === 1 ? 'your key' : 'your keys'} again: ${b.page}?order=${b.order}`;
    const d = await api('/v2/checkout/orders', {
      intent: 'CAPTURE',
      purchase_units: [{custom_id: b.order, invoice_id: 'Upario ' + b.name, description: see, amount: {...sum, breakdown: {item_total: sum}}, items: [{name: 'Upario license key', description: 'For one computer', quantity: String(b.n), unit_amount: {currency_code: cur, value: value(b.each)}, category: 'DIGITAL_GOODS'}]}],
      payment_source: {paypal: {experience_context: {brand_name: 'Upario', shipping_preference: 'NO_SHIPPING', user_action: 'PAY_NOW', return_url: `${b.page}?order=${b.order}`, cancel_url: b.page}}},
    }, 'POST', b.order), to = (d.links || []).find((l: Any) => l.rel === 'payer-action' || l.rel === 'approve')?.href;
    if (!ID.test(d.id) || !/^https:\/\/[\w.]+\.paypal\.com\//.test(to || '')) throw new Refused('PayPal gave no payment page.');
    await store().setJSON(begun(d.id), {order: b.order, n: b.n, cents: b.each * b.n, cur: b.cur} satisfies Begun);
    return to;
  },
  async look(pp) {
    const b = await store().get(begun(pp), {type: 'json'}) as Begun | null; if (!b) return null;
    const path = '/v2/checkout/orders/' + pp; let d = await api(path);
    if (d.status === 'APPROVED') {
      let no: unknown; try { await api(path + '/capture', {}); } catch (e) { no = e; }
      d = await api(path); // also right when PayPal's call and the buyer's page came at the same moment
      if (d.status !== 'COMPLETED' && no) {
        // A payment that was turned down must not go through days later, when the buyer has long paid another way.
        if ((no as Refused).code === 'INSTRUMENT_DECLINED') {await store().delete(begun(pp)); throw new Refused('PayPal could not take the payment, so nothing was paid.', 'declined');}
        throw no;
      }
    }
    const t = takeOf(d); // "pending" is a payment from a bank account that takes some days
    if (d.status !== 'COMPLETED' || !['COMPLETED', 'PARTIALLY_REFUNDED'].includes(t?.status) || cents(t!.amount) !== b.cents || t!.amount.currency_code.toLowerCase() !== b.cur) return null;
    const p = d.payer || d.payment_source?.paypal || {};
    return {...b, pay: String(t!.id), who: [p.name?.given_name, p.name?.surname].filter(Boolean).join(' '), mail: p.email_address, at: new Date(t!.create_time || Date.now()).toISOString(), live: await which()};
  },
  async back(pay) { try { await api(`/v2/payments/captures/${pay}/refund`, {}); } catch (e) { if ((e as Refused).code !== 'CAPTURE_FULLY_REFUNDED') throw e; } },
  async hooked(url) {const h = await known(); return !!h && h.of === mark() && h.url === url;},
  // Tells PayPal where to call. The number it answers with is needed to check that a call is really from PayPal.
  async hook(url) {
    if (await this.hooked(url)) return;
    for (const h of (await api('/v1/notifications/webhooks')).webhooks || []) if (h.url === url) await api('/v1/notifications/webhooks/' + h.id, null, 'DELETE'); // PayPal takes an address only once
    const d = await api('/v1/notifications/webhooks', {url, event_types: EVENTS.map(name => ({name}))});
    await store().setJSON('hook/paypal', {id: d.id, url, of: mark()} satisfies Hook);
  },
  async told(text, head) {
    const h = await known(), get = (k: string) => head.get('paypal-' + k) || ''; let e: Any;
    try { e = JSON.parse(text); } catch { return null; }
    if (!h || h.of !== mark() || !get('transmission-sig')) return null;
    // PayPal says itself whether the call was its own. The text goes back exactly as it came, or the check fails.
    const proof = {auth_algo: get('auth-algo'), cert_url: get('cert-url'), transmission_id: get('transmission-id'), transmission_sig: get('transmission-sig'), transmission_time: get('transmission-time'), webhook_id: h.id};
    let sure = false; try { sure = (await api('/v1/notifications/verify-webhook-signature', `${JSON.stringify(proof).slice(0, -1)},"webhook_event":${text}}`)).verification_status === 'SUCCESS'; } catch (x) { if (![400, 422].includes((x as Refused).status)) throw x; }
    if (!sure) return null;
    const o = e.resource || {}, type = String(e.event_type);
    if (type === 'CHECKOUT.ORDER.APPROVED') return {session: String(o.id)};
    if (type === 'PAYMENT.CAPTURE.COMPLETED') return {session: String(o.supplementary_data?.related_ids?.order_id || linked(o, 'orders') || '')};
    const back = type === 'PAYMENT.CAPTURE.REFUNDED' || type === 'PAYMENT.CAPTURE.REVERSED', pay = String((back ? linked(o, 'captures') : o.disputed_transactions?.[0]?.seller_transaction_id) || '');
    if (!EVENTS.includes(type) || !ID.test(pay)) return {};
    let t: Any; try { t = await api('/v2/payments/captures/' + pay); } catch (x) { if ((x as Refused).status === 404) return {}; throw x; } // something else that is sold with the same account
    const order = String(t.custom_id || '');
    if (back) {const full = type.endsWith('REVERSED') || t.status === 'REFUNDED'; return {order, pay, full, back: full ? cents(t.amount) : cents(o.seller_payable_breakdown?.total_refunded_amount || o.amount)};}
    return {order, pay, fight: type === 'CUSTOMER.DISPUTE.CREATED', full: type === 'CUSTOMER.DISPUTE.RESOLVED' && /^(RESOLVED_BUYER_FAVOU?R|ACCEPTED)$/.test(o.dispute_outcome?.outcome_code || '')};
  },
};
