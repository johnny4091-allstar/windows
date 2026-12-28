// What the admin page asks for. Everything except "me" and "in" needs the owner to be signed in.
import type {Config, Context} from '@netlify/functions';
import {arrived, change, list, make, send, setShop, shop, tidyWho} from '../lib/keys.mts';
import {free, more, places, trials} from '../lib/lock.mts';
import {enter, inside, ours, out, ready} from '../lib/door.mts';

const say = (data: unknown, status = 200, more: Record<string, string> = {}) => Response.json(data, {status, headers: {'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...more}});
const no = (message: string, status = 400) => say({error: message}, status);

// Every key, with the computer it is locked to.
const all = async () => {const [keys, pcs] = await Promise.all([list(), places()]); return keys.map(k => ({...k, ...pcs[k.id]}));};

export default async (req: Request, context: Context) => {
  const what = context.params.what, post = req.method === 'POST';
  if (post && !ours(req)) return no('This did not come from the admin page.', 403);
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
  if (!post && what === 'keys') return say({keys: await all(), shop: await shop()});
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
  if (post && what === 'shop') {
    const price = tidyWho(body.price).slice(0, 40), url = String(body.url ?? '').trim(), trial = Number(body.trial);
    if (url && (!/^https:\/\/[^\s"<>]+$/.test(url) || url.length > 500)) return no('The link must start with https://');
    if (!Number.isInteger(trial) || trial < 0 || trial > 365) return no('The trial is a number of days from 0 to 365.');
    await setShop({price, url, trial});
    return say({shop: await shop(), sent: await send()});
  }
  return no('There is nothing here.', 404);
};

export const config: Config = {path: '/api/admin/:what', method: ['GET', 'POST'], rateLimit: {windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain']}};
