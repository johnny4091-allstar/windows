// Stripe calls this when somebody has paid, or got money back. Only calls with Stripe's seal count.
import type {Config} from '@netlify/functions';
import {told} from '../lib/pay.mts';

export default async (req: Request) => {
  const text = await req.text();
  if (text.length > 500000) return new Response('Too long', {status: 400});
  // Any other answer than "ok" makes Stripe try again later, for up to three days.
  try { return await told(text, req.headers.get('stripe-signature') || '') ? new Response('ok') : new Response('Not from Stripe', {status: 400}); }
  catch (e) { console.error('paid:', (e as Error).message); return new Response('Later', {status: 500}); }
};
export const config: Config = {path: '/api/paid', method: 'POST', rateLimit: {windowLimit: 200, windowSize: 60, aggregateBy: ['ip', 'domain']}};
