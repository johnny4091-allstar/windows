// The buying page: the prices, starting a payment on Stripe's or PayPal's page, showing the keys of an order that is paid, and the download.
import type {Config, Context} from '@netlify/functions';
import {begin, MOST, offered, paid, Refused, sale, show, siteOf} from '../lib/pay.mts';
import {about, linkTo} from '../lib/file.mts';
import {ours} from '../lib/door.mts';

const say = (data: unknown, status = 200) => Response.json(data, {status, headers: {'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer'}});
const no = (message: string, status = 400) => say({error: message}, status);

export default async (req: Request, context: Context) => {
  const what = context.params.what || '', post = req.method === 'POST', url = new URL(req.url), s = await sale();

  if (!what && !post) return say({ways: await offered(req, s), cents: s.cents, three: s.three, ten: s.ten, cur: s.cur, mail: s.mail, most: MOST, file: s.free ? await about() : null});
  if (!what && post) {
    if (!ours(req)) return no('This did not come from the buying page.', 403);
    const ways = await offered(req, s); if (!ways.length) return no('The shop is closed at the moment.', 503);
    const b = await req.json().catch(() => null) as {count?: unknown; by?: unknown} | null, n = Number(b?.count), way = ways.find(w => w.by === b?.by);
    if (!Number.isInteger(n) || n < 1 || n > MOST) return no(`Choose from 1 to ${MOST} computers.`);
    if (!way) return no('Choose how to pay.');
    try { return say({url: await begin(way.by, n, siteOf(req))}); } catch (e) { console.error('buy:', (e as Error).message); return no('The payment page did not open. Nothing was paid. Try again in a moment.', 502); }
  }
  if (what === 'order' && !post) {
    try {
      const o = await show(url.searchParams.get('order') || '', url.searchParams.get('s') || '');
      return o ? say({...o, file: o.state === 'paid' ? await about() : null}) : no('This order is not paid yet.', 404);
    } catch (e) { if (!(e instanceof Refused)) throw e; return no(e.message, e.code === 'declined' ? 402 : 502); }
  }
  // Setup for Windows, or the disc image: for buyers, and for everyone once the owner says so.
  if ((what === 'setup' || what === 'iso') && !post) {
    if (!s.free && !await paid(url.searchParams.get('order') || '')) return no('The download is for people who bought a key.', 403);
    const to = await linkTo(what);
    return to ? new Response(null, {status: 302, headers: {location: to, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer'}}) : no('The download is not there at the moment. Try again later.', 503);
  }
  return no('There is nothing here.', 404);
};
export const config: Config = {path: ['/api/buy', '/api/buy/:what'], method: ['GET', 'POST'], rateLimit: {windowLimit: 40, windowSize: 60, aggregateBy: ['ip', 'domain']}};
