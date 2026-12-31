// Counts how often one place on the internet does something. Netlify's own limits depend on the plan, so what matters is counted here, in the store.
import {randomBytes} from 'node:crypto';
import {isIPv6} from 'node:net';
import {store} from './keys.mts';

// One home has a whole block of the long new addresses (IPv6), so the block counts as one place. An old address may come wrapped in a new one.
export const place = (ip: string) => {
  const old = ip.match(/^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/i)?.[1]; if (old || !isIPv6(ip)) return old || ip;
  const [a, b] = ip.split('%')[0].split('::').map(p => p ? p.split(':') : []), full = b ? [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b] : a;
  return full.slice(0, 4).map(x => x.padStart(4, '0').toLowerCase()).join('').slice(0, 14);
};
// Writes the try down first and counts after that. Of many at the same moment, the last one to be written sees all the others, so never more than "most" get through. "off" forgets the tries of this place.
export async function turn(of: string, most: number, within: number): Promise<{ok: boolean; off: () => Promise<unknown>}> {
  const s = store(), at = Date.now(), mine = `${of}/${at}-${randomBytes(6).toString('hex')}`;
  await s.set(mine, 'x');
  const all = (await s.list({prefix: of + '/'})).blobs.map(b => b.key), when = (k: string) => Number(k.slice(of.length + 1).split('-')[0]), recent = all.filter(k => when(k) > at - within), ok = recent.filter(k => k !== mine).length < most;
  await Promise.all([...all.filter(k => when(k) <= at - within), ...(ok ? [] : [mine])].map(k => s.delete(k)));
  return {ok, off: () => Promise.all(recent.map(k => s.delete(k)))};
}
