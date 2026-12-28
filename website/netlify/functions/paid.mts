// Stripe and PayPal call this when somebody has paid, or got money back. Only calls that are proven to be theirs count.
import type {Config, Context} from '@netlify/functions';
import {told} from '../lib/pay.mts';

export default async (req: Request, context: Context) => {
  const text = await req.text();
  if (text.length > 500000) return new Response('Too long', {status: 400});
  // Any other answer than "ok" makes them try again later, for up to three days.
  try { return await told(context.params.what || '', text, req.headers) ? new Response('ok') : new Response('Who is this?', {status: 400}); }
  catch (e) { console.error('paid:', (e as Error).message); return new Response('Later', {status: 500}); }
};
export const config: Config = {path: '/api/paid/:what', method: 'POST', rateLimit: {windowLimit: 200, windowSize: 60, aggregateBy: ['ip', 'domain']}};
