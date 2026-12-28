// What every way to pay has in common. stripe.mts and paypal.mts each make one, and pay.mts sells with both of them the same way.
export type Mode = 'live' | 'test' | '';
export type Bill = {order: string; name: string; n: number; each: number; cur: string; page: string}; // each: cents for one key
export type Got = {order: string; pay: string; n: number; cents: number; cur: string; who: unknown; mail: unknown; at: string; live: boolean};
export type News = {session?: string; pay?: string; order?: string; back?: number; full?: boolean; fight?: boolean};
export type Way = {
  name: string;
  mode(): Promise<Mode>;
  begin(b: Bill): Promise<string>; // the address of its payment page
  is(session: string): boolean; // does this number look like one of its payments?
  look(session: string): Promise<Got | null>; // nothing when it is not paid, or not ours
  back(pay: string): Promise<void>; // all of the money goes back
  hooked(url: string): Promise<boolean>; // does it know where to call?
  hook(url: string): Promise<void>;
  told(text: string, head: Headers): Promise<News | null>; // nothing when the call is not really from there
};
export class Refused extends Error {code: string; status: number; constructor(m: string, code = '', status = 0) {super(m); this.code = code; this.status = status;}}
export const real = () => Netlify.context?.deploy?.context === 'production';
export const env = (k: string) => (Netlify.env.get(k) || '').trim();
export type Any = Record<string, any>;
export async function ask(name: string, url: string, o: RequestInit): Promise<[number, Any]> {
  try { const r = await fetch(url, {...o, signal: AbortSignal.timeout(9000)}); return [r.status, await r.json().catch(() => ({})) as Any]; } catch { throw new Refused(`${name} does not answer. Try again in a moment.`, 'away'); }
}
