// Puts the website together in dist/: the pages in public/, and the browser versions of the desktop and the office apps.
import {cpSync, existsSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
const here = f => new URL(f, import.meta.url);
rmSync(here('dist'), {recursive: true, force: true});
cpSync(here('public'), here('dist'), {recursive: true});
for (const [from, to] of [['../preview', 'try'], ['../office', 'office']]) {
  if (!existsSync(here(from))) throw new Error(`${from} is missing. Build the website inside the whole repository.`);
  cpSync(here(from), here('dist/' + to), {recursive: true, filter: f => !/(README\.md|test\.mjs)$/.test(f)});
}
// Visitors are not the owner: this hides the Control Desk, which only shows how keys and updates work.
const page = here('dist/try/index.html'), s = readFileSync(page, 'utf8'), mark = '<div id="paper"></div>';
if (!s.includes(mark)) throw new Error('The desktop page has changed, so the visitor setting could not be added.');
writeFileSync(page, s.replace(mark, '<script>window.VISITOR=true</script>\n' + mark).replace('<title>Upario OS preview</title>', '<title>Try Upario in your browser</title>'));
console.log('dist/ is ready');
