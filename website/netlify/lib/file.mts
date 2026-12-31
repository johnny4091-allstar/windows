// The download. The files are on the Releases page of the private repository, so this website asks GitHub for a link that works for a short time and sends the visitor there.
const REPO = 'johnny4091-allstar/windows';
const token = () => (Netlify.env.get('DOWNLOAD_TOKEN') || '').trim();
export const canGet = () => /^(?:github_pat_|ghp_)\w{20,}$/.test(token());

const FILE = {setup: /^Upario-Setup\.exe$/, iso: /^upario-[\d.]+-amd64\.iso$/};
type Release = {tag_name: string; assets: {name: string; size: number; url: string}[]};
let last: {at: number; r: Release} | null = null, bad: {at: number; of: string} | null = null;
const ask = (url: string, accept: string) => fetch(url, {redirect: 'manual', headers: {authorization: 'Bearer ' + token(), accept, 'user-agent': 'upario-website', 'x-github-api-version': '2022-11-28'}, signal: AbortSignal.timeout(9000)});
async function newest() {
  if (last && Date.now() - last.at < 60e3) return last.r;
  const r = await ask(`https://api.github.com/repos/${REPO}/releases/latest`, 'application/vnd.github+json');
  bad = r.status === 401 || r.status === 404 ? {at: Date.now(), of: token()} : null;
  if (!r.ok) throw new Error('GitHub answered ' + r.status);
  last = {at: Date.now(), r: await r.json() as Release};
  return last.r;
}
export async function about() {
  if (!canGet()) return null;
  try { const r = await newest(), f = r.assets.find(a => FILE.setup.test(a.name)); return f ? {version: r.tag_name.replace(/^v/, ''), size: f.size} : null; } catch { return null; }
}
// GitHub says that the token is too old or not for us, so nobody can download. Not when GitHub only does not answer for a moment.
export async function broken() {
  if (!canGet()) return true;
  if (bad?.of === token() && Date.now() - bad.at < 60e3) return true;
  try { return !(await newest()).assets.some(a => FILE.setup.test(a.name)); } catch { return bad?.of === token(); }
}
export async function linkTo(which: string) {
  const want = FILE[which as keyof typeof FILE]; if (!want || !canGet()) return null;
  try {
    const f = (await newest()).assets.find(a => want.test(a.name)); if (!f) return null;
    const to = (await ask(f.url, 'application/octet-stream')).headers.get('location') || '';
    return /^https:\/\/[\w.-]+\.githubusercontent\.com\//.test(to) ? to : null;
  } catch { return null; }
}
