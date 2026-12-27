// The price, trial and place to buy, for the website.
import type {Config} from '@netlify/functions';
import {shop} from '../lib/keys.mts';

export default async () => Response.json(await shop(), {headers: {'cache-control': 'public, max-age=0, must-revalidate', 'netlify-cdn-cache-control': 'public, max-age=60, stale-while-revalidate=600'}});
export const config: Config = {path: '/api/shop', method: 'GET'};
