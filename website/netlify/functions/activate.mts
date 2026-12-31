// Where a computer locks a licence key to itself, looks now and then whether the key is still its own, and frees it again. Its free trial is written down here too.
import type {Config, Context} from '@netlify/functions';
import {check, claim, free, freed, known, lock, readAsk, trial} from '../lib/lock.mts';
import {id} from '../lib/keys.mts';
import {veil} from '../lib/door.mts';

const say = (data: unknown, status = 200) => Response.json(data, {status, headers: {'cache-control': 'no-store', 'x-content-type-options': 'nosniff'}});

export default async (req: Request, context: Context) => {
  const text = await req.text(), no = () => say({error: 'That could not be read.'}, 400);
  if (text.length > 5000) return no();
  let b: Record<string, unknown>; try {b = JSON.parse(text);} catch {return no();}
  const ask = b && typeof b === 'object' ? readAsk(b) : null; if (!ask) return no();
  if (b.do === 'lock' && typeof b.key === 'string' && /^[0-9A-HJKMNP-TV-Z]{25}$/.test(b.key)) return say(await lock(id(b.key), ask));
  if (b.do === 'claim' && typeof b.id === 'string' && /^[0-9a-f]{64}$/.test(b.id)) return say(await claim(b.id, ask));
  if (b.do === 'trial') return say(await trial(ask, b.since, veil(context.ip || '')));
  if (b.do !== 'check' && b.do !== 'free') return no();
  const t = await known(b.body, b.sig); if (!t) return no();
  if (b.do === 'check') return say(await check(t, ask));
  await free(t.id, t.seat);
  return say(await freed(ask.nonce, t.id));
};
export const config: Config = {path: '/api/activate', method: 'POST', rateLimit: {windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain']}};
