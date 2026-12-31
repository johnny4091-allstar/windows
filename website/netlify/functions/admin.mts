// What the admin page asks for. Everything except "me" and "in" needs the owner to be signed in.
import type {Config, Context} from '@netlify/functions';
import {arrived, change, list, make, send, setShop, shop, tidyWho} from '../lib/keys.mts';
import {free, more, places, trials} from '../lib/lock.mts';
import {CURS, money, orders, payBack, ready as wake, Refused, sale, setSale, siteOf, stands} from '../lib/pay.mts';
import {about, broken, canGet} from '../lib/file.mts';
import {enter, home, inside, ours, out, ready} from '../lib/door.mts';

const say = (data: unknown, status = 200, more: Record<string, string> = {}) => Response.json(data, {status, headers: {'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...more}});
const no = (message: string, status = 400) => say({error: message}, status);

// Every key, with the computer it is locked to.
const all = async () => {const [keys, pcs] = await Promise.all([list(), places()]); return keys.map(k => ({...k, ...pcs[k.id]}));};
// How the shop stands: which ways to pay are connected, and whether buyers can get the download.
const buying = (req: Request) => siteOf(req) + '/buy/';
const till = async (req: Request) => {const [s, ways, file, stuck] = await Promise.all([sale(), stands(siteOf(req)), about(), broken()]); return {...s, ways, token: canGet(), file, stuck};};

export default async (req: Request, context: Context) => {
  const what = context.params.what, post = req.method === 'POST';
  if (post && !ours(req)) return no('This did not come from the admin page.', 403);
  if (!home(req)) return no('This is an old address of the website. Open the admin page at the usual one.', 403);
  if (!post && what === 'me') return say({ready: ready(), in: inside(req)});
  if (!ready()) return no('The admin page has no password yet.', 503);
  const body = post ? await req.json().catch(() => null) as Record<string, unknown> | null : {};
  if (!body || typeof body !== 'object') return no('That could not be read.');

  if (post && what === 'in') {
    const r = await enter(body.password, context.ip || '');
    if ('wait' in r) return no('Too many tries. Wait 15 minutes, then try again.', 429);
    if ('wrong' in r) return no('That password is not right.', 401);
    return say({in: true}, 200, {'set-cookie': r.cookie});
  }
  if (!inside(req)) return no('Please sign in again.', 401);

  if (post && what === 'out') return say({in: false}, 200, {'set-cookie': out()});
  if (!post && what === 'keys') return say({keys: await all(), shop: await shop(), sale: await till(req)});
  if (!post && what === 'orders') return say({orders: await orders()});
  if (!post && what === 'trials') return say({trials: await trials()});
  if (!post && what === 'arrived') return say({arrived: await arrived()});
  if (post && what === 'make') {
    const n = Number(body.count);
    if (!Number.isInteger(n) || n < 1 || n > 100) return no('How many keys? Use a number from 1 to 100.');
    const made = await make(tidyWho(body.who), n);
    return say({made, sent: await send(), keys: await all()});
  }
  if (post && what === 'change') {
    const {id, on, who} = body;
    if (typeof id !== 'string' || !/^[0-9a-f]{64}$/.test(id)) return no('There is no such key.', 404);
    const to = {...(typeof on === 'boolean' ? {on} : {}), ...(typeof who === 'string' ? {who: tidyWho(who)} : {})};
    if (!Object.keys(to).length) return no('Nothing to change.');
    if (!await change(id, to)) return no('There is no such key.', 404);
    return say({sent: 'on' in to ? await send() : 'off', keys: await all()});
  }
  if (post && what === 'free') {
    if (typeof body.id !== 'string' || !/^[0-9a-f]{64}$/.test(body.id) || !await free(body.id)) return no('That key is not used on a computer.', 404);
    return say({keys: await all()});
  }
  if (post && what === 'more') {
    if (typeof body.id !== 'string' || !/^[\w-]{16}$/.test(body.id) || !await more(body.id, 14)) return no('There is no such trial.', 404);
    return say({trials: await trials()});
  }
  if (post && what === 'back') {
    try { return await payBack(String(body.order || '')) ? say({orders: await orders(), keys: await all()}) : no('There is no such order.', 404); } catch (e) { if (!(e instanceof Refused)) throw e; return no(e.message, 502); }
  }
  if (post && what === 'shop') {
    const old = await sale(), trial = Number(body.trial), url = String(body.url ?? '').trim(), num = (v: unknown) => v === '' || v === null || v === undefined ? 0 : Math.round(Number(v) * 100);
    const s = {...old, cents: num(body.one), three: num(body.three), ten: num(body.ten), cur: String(body.cur ?? old.cur), mail: tidyWho(body.mail), free: body.free === true};
    if (url && (!/^https:\/\/[^\s"<>]+$/.test(url) || url.length > 500)) return no('The link must start with https://');
    if (!Number.isInteger(trial) || trial < 0 || trial > 365) return no('The trial is a number of days from 0 to 365.');
    if (!CURS.includes(s.cur)) return no('Choose one of the currencies.');
    for (const c of [s.cents, s.three, s.ten]) if (!Number.isInteger(c) || c < 0 || c > 1000000 || c && c < 100) return no('A price is a number from 1 to 10,000.');
    if (s.three > s.cents || s.ten > (s.three || s.cents)) return no('More computers must not cost more for each.');
    if (s.mail && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(s.mail)) return no('That is not an email address.');
    if (s.free && !canGet()) return no('First connect the download, so there is something to give.');
    if (old.open && !s.cents) return no('The shop is open, so it needs a price. Close it first.');
    await setSale(s);
    await setShop({price: s.cents ? money(s.cents, s.cur) : '', url: old.open ? buying(req) : url, trial});
    return say({shop: await shop(), sale: await till(req), sent: await send()});
  }
  if (post && what === 'open') {
    const s = await sale(), on = body.on === true, modes = Object.values(await stands(siteOf(req))).map(w => w.mode), live = modes.includes('live');
    if (on) {
      if (!modes.some(Boolean)) return no('First connect PayPal or Stripe.');
      if (!s.cents) return no('First save a price.');
      if (live && !s.mail) return no('First save an email address where buyers can reach you.');
      if (live && !await about()) return no('First connect the download. Otherwise people pay and cannot get Upario.');
      try { await wake(siteOf(req)); } catch (e) { if (!(e instanceof Refused)) throw e; return no(e.message, 502); }
    }
    // Test money never opens the shop for others. It only makes everything ready for the owner to try.
    const open = on && live; await setSale({...s, open});
    const was = await shop(), page = buying(req); await setShop({...was, url: open ? page : was.url === page ? '' : was.url});
    return say({shop: await shop(), sale: await till(req), sent: await send()});
  }
  return no('There is nothing here.', 404);
};

export const config: Config = {path: '/api/admin/:what', method: ['GET', 'POST'], rateLimit: {windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain']}};
