// A pretend PayPal for test-shop.mjs. It answers the way PayPal's own description of its API says. No real money and no real service is involved.
import {createHash, randomBytes} from 'node:crypto';

const json = (d, status = 200) => new Response(status === 204 ? null : JSON.stringify(d), {status, headers: {'content-type': 'application/json'}});
const no = (status, name, issue, description) => json({name, message: 'The requested action could not be performed.', details: [{issue, description: description || issue}]}, status);
const code = (n = 17) => [...randomBytes(n)].map(b => '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ'[b % 34]).join('');
const seal = (text, id, hook) => createHash('sha256').update(`${id}|${hook}|${text}`).digest('base64');

export function fakePayPal() {
  const orders = new Map(), hooks = [], taken = [], once = new Map(); let pass = '';
  const P = {orders, hooks, taken, away: false, how: '',
    approve(id, payer = {name: {given_name: 'Test', surname: 'Buyer'}, email_address: 'buyer@example.com'}) {Object.assign(orders.get(id), {status: 'APPROVED', payer});},
    // Somebody can make a payment of their own with the public half of our account.
    forge(unit) {const id = code(); orders.set(id, {id, intent: 'CAPTURE', status: 'APPROVED', test: false, purchase_units: [unit]}); return id;},
    expire() {pass = 'gone';},
    call(event_type, resource) {const text = JSON.stringify({id: 'WH-' + code(), event_type, resource}, null, 1), id = code(20); return [text, {'content-type': 'application/json', 'paypal-transmission-id': id, 'paypal-transmission-time': new Date().toISOString(), 'paypal-transmission-sig': seal(text, id, hooks.at(-1)?.id), 'paypal-auth-algo': 'SHA256withRSA', 'paypal-cert-url': 'https://api.paypal.com/cert'}];},
    async answer(url, o) {
      if (P.away) throw new TypeError('fetch failed');
      const test = url.host.includes('sandbox'), p = url.pathname, h = o.headers, m = o.method;
      if (p === '/v1/oauth2/token') {
        const [id, secret] = Buffer.from(h.authorization.slice(6), 'base64').toString().split(':');
        if (o.body !== 'grant_type=client_credentials' || id.length < 80 || !secret.startsWith(test ? 'test-secret' : 'live-secret')) return json({error: 'invalid_client'}, 401);
        return json({access_token: pass = (test ? 'T-' : 'L-') + code(), token_type: 'Bearer', expires_in: 32400});
      }
      if (h.authorization !== 'Bearer ' + pass || pass.startsWith('T-') !== test) return json({error: 'invalid_token'}, 401);
      const b = o.body ? JSON.parse(o.body) : null; let x;
      if (p === '/v2/checkout/orders' && m === 'POST') {
        const u = b.purchase_units[0], sum = u.items.reduce((n, i) => n + i.quantity * Math.round(i.unit_amount.value * 100), 0), at = h['paypal-request-id'];
        if (!at) return no(400, 'INVALID_REQUEST', 'PAYPAL_REQUEST_ID_REQUIRED'); if (once.has(at)) return json(once.get(at));
        if (sum !== Math.round(u.amount.value * 100) || u.amount.breakdown.item_total.value !== u.amount.value) return no(422, 'UNPROCESSABLE_ENTITY', 'AMOUNT_MISMATCH');
        const id = code(), d = {id, status: 'PAYER_ACTION_REQUIRED', links: [{rel: 'self', href: `https://${url.host}${p}/${id}`}, {rel: 'payer-action', href: `https://www.${test ? 'sandbox.' : ''}paypal.com/checkoutnow?token=${id}`}]};
        orders.set(id, {...structuredClone(b), ...d, test}); once.set(at, d); return json(d);
      }
      if ((x = p.match(/^\/v2\/checkout\/orders\/(\w+)(\/capture)?$/))) {
        const d = orders.get(x[1]); if (!d || d.test !== test) return no(404, 'RESOURCE_NOT_FOUND', 'INVALID_RESOURCE_ID'); if (!x[2]) return json(d);
        await new Promise(y => setTimeout(y, 30));
        if (d.status === 'COMPLETED') return no(422, 'UNPROCESSABLE_ENTITY', 'ORDER_ALREADY_CAPTURED'); if (d.status !== 'APPROVED') return no(422, 'UNPROCESSABLE_ENTITY', 'ORDER_NOT_APPROVED'); if (P.how === 'INSTRUMENT_DECLINED') return no(422, 'UNPROCESSABLE_ENTITY', P.how);
        const u = d.purchase_units[0]; d.status = 'COMPLETED'; taken.push(d.id); u.payments = {captures: [{id: code(), status: P.how === 'PENDING' ? 'PENDING' : 'COMPLETED', amount: {currency_code: u.amount.currency_code, value: u.amount.value}, custom_id: u.custom_id, create_time: new Date().toISOString(), test}]}; return json(d, 201);
      }
      if ((x = p.match(/^\/v2\/payments\/captures\/(\w+)(\/refund)?$/))) {
        const c = [...orders.values()].flatMap(d => d.purchase_units[0].payments?.captures || []).find(c => c.id === x[1] && c.test === test); if (!c) return no(404, 'RESOURCE_NOT_FOUND', 'INVALID_RESOURCE_ID'); if (!x[2]) return json(c);
        if (P.how) return no(422, 'UNPROCESSABLE_ENTITY', 'REFUND_FAILED_INSUFFICIENT_FUNDS', P.how); if (c.status === 'REFUNDED') return no(422, 'UNPROCESSABLE_ENTITY', 'CAPTURE_FULLY_REFUNDED'); c.status = 'REFUNDED'; return json({id: code(), status: 'COMPLETED'}, 201);
      }
      if (p === '/v1/notifications/webhooks' && m === 'GET') return json({webhooks: hooks});
      if (p === '/v1/notifications/webhooks') {if (hooks.some(h => h.url === b.url)) return no(400, 'WEBHOOK_URL_ALREADY_EXISTS', 'WEBHOOK_URL_ALREADY_EXISTS'); const d = {id: code(), ...b}; hooks.push(d); return json(d, 201);}
      if ((x = p.match(/^\/v1\/notifications\/webhooks\/(\w+)$/)) && m === 'DELETE') {const i = hooks.findIndex(h => h.id === x[1]); if (i < 0) return no(404, 'INVALID_RESOURCE_ID', 'INVALID_RESOURCE_ID'); hooks.splice(i, 1); return json(null, 204);}
      if (p === '/v1/notifications/verify-webhook-signature') {
        for (const k of ['auth_algo', 'cert_url', 'transmission_id', 'transmission_sig', 'transmission_time', 'webhook_id']) if (!b[k]) return no(400, 'VALIDATION_ERROR', 'MISSING');
        const text = o.body.slice(o.body.indexOf('"webhook_event":') + 16, -1); // exactly as it was sent
        return json({verification_status: b.transmission_sig === seal(text, b.transmission_id, b.webhook_id) ? 'SUCCESS' : 'FAILURE'});
      }
      return no(404, 'NOT_FOUND', 'unknown ' + p);
    }};
  return P;
}
