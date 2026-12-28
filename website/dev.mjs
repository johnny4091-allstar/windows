// The website on this computer, with its functions and a test store: node dev.mjs [port]. Nothing here reaches Netlify or a customer.
import {createServer} from 'node:http';
import {readFile, rm} from 'node:fs/promises';
import {extname, join, normalize} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {BlobsServer} from '@netlify/blobs/server';

const TYPE = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json'};
export async function start({port = 0, folder, env = {}, context = 'production', fresh = false} = {}) {
  const here = fileURLToPath(new URL('.', import.meta.url)); folder ||= join(here, '.netlify/dev-blobs');
  if (fresh) await rm(folder, {recursive: true, force: true});
  const blobs = new BlobsServer({directory: folder, token: 'local'});
  const put = blobs.put.bind(blobs); let line = Promise.resolve(); blobs.put = q => line = line.then(() => put(q)); // one after the other, so "only if nobody else changed it" holds here too
  const at = await blobs.start();
  process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify({edgeURL: `http://localhost:${at.port}`, uncachedEdgeURL: `http://localhost:${at.port}`, token: 'local', siteID: 'local', deployID: 'local'})).toString('base64');
  globalThis.Netlify = {env: {get: k => env[k] ?? process.env[k]}, context: {deploy: {context}}};
  const fn = {};
  for (const n of ['admin', 'shop', 'keys', 'activate', 'buy', 'paid']) fn[n] = (await import(pathToFileURL(join(here, `netlify/functions/${n}.mts`)))).default;
  const csp = (await readFile(join(here, '../netlify.toml'), 'utf8')).match(/Content-Security-Policy = "(.+)"/)[1];
  const server = createServer(async (q, r) => {
    const url = new URL(q.url, 'http://' + q.headers.host), m = url.pathname.match(/^\/api\/(admin|shop|keys|activate|buy|paid)(?:\/([\w-]+))?$/);
    try {
      if (m) {
        const parts = []; for await (const c of q) parts.push(c);
        const req = new Request(url, {method: q.method, headers: q.headers, ...(parts.length ? {body: Buffer.concat(parts)} : {})});
        const a = await fn[m[1]](req, {params: {what: m[2]}, ip: q.headers['x-test-ip'] || '127.0.0.1', deploy: {context}});
        r.writeHead(a.status, Object.fromEntries(a.headers)); return r.end(Buffer.from(await a.arrayBuffer()));
      }
      let f = normalize(decodeURIComponent(url.pathname)); if (f.endsWith('/')) f += 'index.html';
      const d = await readFile(join(here, 'dist', f));
      r.writeHead(200, {'content-type': TYPE[extname(f)] || 'application/octet-stream', ...(/^\/(admin|buy)\//.test(f) ? {'content-security-policy': csp} : {})}); r.end(d);
    } catch (e) { if (e.code !== 'ENOENT' && e.code !== 'EISDIR') console.error(e); r.writeHead(e.code ? 404 : 500); r.end(); }
  });
  await new Promise(y => server.listen(port, y));
  return {port: server.address().port, env, stop: async () => { server.closeAllConnections(); server.close(); await blobs.stop(); }};
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await import('./build.mjs');
  const s = await start({port: Number(process.argv[2]) || 8787, env: {ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || ''}});
  console.log(`http://localhost:${s.port}`);
}
