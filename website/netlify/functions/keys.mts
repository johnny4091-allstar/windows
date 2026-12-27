// The list the update site fetches and signs: fingerprints of the keys that are on, and the public half of the key that signs activations. Every computer gets this same list, so it is no secret.
import type {Config} from '@netlify/functions';
import {list, shop} from '../lib/keys.mts';
import {lockKey} from '../lib/lock.mts';

export default async () => Response.json({active: (await list()).filter(k => k.on).map(k => k.id).sort(), shop: await shop(), lock: await lockKey()}, {headers: {'cache-control': 'no-store'}});
export const config: Config = {path: '/api/keys', method: 'GET', rateLimit: {windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain']}};
