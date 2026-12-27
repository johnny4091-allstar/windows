// Draws every image the system needs from the same shapes as the desktop: node os/assets.mjs <output folder>
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { execFileSync } from 'node:child_process';
const here = path.dirname(new URL(import.meta.url).pathname), out = path.resolve(process.argv[2]);
const read = f => fs.readFileSync(path.join(here, f), 'utf8');
const ctx = vm.createContext({ console, S: { name: 'Upario', mark: 'rise' }, esc: String, picOf: () => '', wallOf: () => null });
const native = read('shell/native.js'), extra = native.slice(native.indexOf('const SVG='), native.indexOf('Object.assign(APPS'));
// Apps that can be added later bring their own icon along, so run just enough of those files to collect them.
const more = "const APPS={},MORE=[],setInterval=()=>0,extraApp=(k,a)=>{ART[k]=a};" + read('../preview/extras.js') + '\n' + read('../preview/arcade.js');
// Protection and Share draw their own pictures as well.
const shield = read('../preview/guard.js').match(/^ART\.guard=.*$/m)[0] + '\n' + read('../preview/share.js').match(/^ART\.share=.*$/m)[0];
vm.runInContext(read('../preview/art.js') + '\n' + shield + '\n' + extra + '\n{' + more + '}\nglobalThis.X={MARKS,ART,KIND,G,scene}', ctx);
const { MARKS, ART, KIND, G, scene } = ctx.X;
const save = (f, s) => { const p = path.join(out, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); return p };
const png = (f, svg, w, h, ext = []) => { const p = path.join(out, f); fs.mkdirSync(path.dirname(p), { recursive: true }); execFileSync('rsvg-convert', ['-w', w, '-h', h, '-o', p, ...ext], { input: svg }) };
const X = 'xmlns="http://www.w3.org/2000/svg"', inner = s => s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');

/* ---------- icons ---------- */
const tile = ([a, b, x]) => `<svg ${X} viewBox="0 0 48 48"><defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="48" height="48" rx="11.500" fill="url(#t)"/><rect x=".5" y=".5" width="47" height="47" rx="11" fill="none" stroke="#fff" stroke-opacity=".14"/>${x}</svg>`;
const logo = () => MARKS.rise[1]();
const file = k => `<svg ${X} viewBox="0 0 48 48">${inner(KIND[k]).replace(/class="pg"/g, 'fill="#fbfcff" stroke="#b4bbd3" stroke-width="1.200"').replace(/class="pf"/g, 'fill="#d3d8ea"').replace(/class="f1"/g, 'fill="#5b8cb4"').replace(/class="f2"/g, 'fill="#365f83"')}</svg>`;
const brand = tile(['#1d2c86', '#0a1138', `<g transform="translate(7.500 7.500) scale(.6875)">${logo()}</g>`]);
const T = 'usr/share/icons/Updraft', app = (n, k) => save(`${T}/scalable/apps/${n}.svg`, k === 'brand' ? brand : tile(ART[k]));
for (const k of Object.keys(ART)) app('updraft-' + k, k);
for (const [k, names] of Object.entries({ files: ['org.xfce.thunar', 'Thunar', 'system-file-manager', 'org.xfce.filemanager'], text: ['org.xfce.mousepad', 'accessories-text-editor'], view: ['org.xfce.ristretto', 'ristretto'], video: ['io.github.celluloid_player.Celluloid'], pdf: ['atril'], term: ['org.xfce.terminal', 'org.xfce.terminalemulator', 'utilities-terminal'], shot: ['org.xfce.screenshooter', 'applets-screenshooter'], settings: ['preferences-system', 'org.xfce.settings.manager'], sound: ['multimedia-volume-control'], brand: ['updraft', 'updraft-logo', 'calamares', 'distributor-logo'], store: ['system-software-install'] }))
  for (const n of names) app(n, ART[k] || k === 'brand' ? k : 'music');
save('usr/share/icons/hicolor/scalable/apps/updraft.svg', brand);
const place = (n, s) => save(`${T}/scalable/${n}.svg`, s), overlay = { 'folder-documents': 'doc', 'folder-download': 'dl', 'folder-pictures': 'image', 'folder-music': 'audio', 'folder-videos': 'film', 'user-home': 'home', 'user-desktop': 'desk', 'folder-templates': '', 'folder-publicshare': '', folder: '', 'inode-directory': '', 'folder-open': '' };
const sym = { dl: '<path d="M24 23v9M20 28.500l4 4 4-4"/>', doc: '<path d="M18.500 25h11M18.500 30h11M18.500 35h7"/>', image: '<path d="m17.500 34 5-6 3.500 4 2-2 3.500 4Z"/><path d="M29.500 25.500h.1"/>', audio: '<path d="M21 34v-9l8-1.700v8.500"/><path d="M19.500 34h.1M27.500 32h.1"/>', film: '<path d="M21.500 24.500v9l7-4.500Z"/>', home: '<path d="m17 29 7-6 7 6M19.500 28v7h9v-7"/>', desk: '<path d="M17.500 24h13v8.500h-13ZM21 36h6"/>' };
for (const [n, k] of Object.entries(overlay)) place('places/' + n, file('folder').replace('</svg>', k ? `<g fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round">${sym[k]}</g></svg>` : '</svg>'));
place('places/user-trash', tile(ART.bin)); place('places/user-trash-full', tile(ART.bin));
for (const [k, names] of Object.entries({ doc: ['text-x-generic', 'text-plain', 'x-office-document'], image: ['image-x-generic'], film: ['video-x-generic'], audio: ['audio-x-generic'], zip: ['package-x-generic', 'application-zip', 'application-x-archive'], file: ['application-octet-stream', 'unknown'] })) for (const n of names) place('mimetypes/' + n, file(k));
save(`${T}/index.theme`, `[Icon Theme]\nName=Upario\nComment=Icons for Upario\nInherits=Adwaita,hicolor\nDirectories=scalable/apps,scalable/places,scalable/mimetypes\n\n${['apps:Applications', 'places:Places', 'mimetypes:MimeTypes'].map(x => { const [d, c] = x.split(':'); return `[scalable/${d}]\nContext=${c}\nSize=64\nMinSize=8\nMaxSize=512\nType=Scalable\n` }).join('\n')}`);

/* ---------- wallpapers, start-up screen, sign-in, installer ---------- */
const css = read('../preview/style.css'), vars = n => Object.fromEntries([...(css.match(new RegExp(`^\\.${n}\\{([^}]*)\\}`, 'm'))?.[1] || '').matchAll(/(--\w+):([^;]+)/g)].map(m => [m[1], m[2]]));
const paint = (n, w, h) => { const v = vars(n); return scene(n).replace(/var\((--\w+)\)/g, (_, k) => v[k]).replace(/<svg[^>]*>/, `<svg ${X} width="${w}" height="${h}" viewBox="0 0 1600 1000" preserveAspectRatio="xMaxYMid slice">`) };
const jpg = (f, svg, w, h) => { const t = f + '.png'; png(t, svg, w, h); execFileSync('convert', [path.join(out, t), '-quality', '92', path.join(out, f)]); fs.rmSync(path.join(out, t)) };
for (const n of ['current', 'ember', 'midnight']) jpg(`usr/share/backgrounds/updraft/${n}.jpg`, paint(n, 2560, 1600), 2560, 1600);
const text = (x, y, size, fill, more = '') => `<text x="${x}" y="${y}" font-family="Outfit" font-weight="600" font-size="${size}" letter-spacing="${-.03 * size}" fill="${fill}"${more}>upario</text>`;
const word = fill => `<svg ${X} viewBox="0 0 182 52"><g transform="translate(2 2)">${logo()}</g>${text(59, 39, 40, fill)}</svg>`, stack = `<svg ${X} viewBox="0 0 240 250"><g transform="translate(46 4) scale(3.080)">${logo()}</g>${text(119, 226, 62, '#fff', ' text-anchor="middle"')}</svg>`;
const P = 'usr/share/plymouth/themes/updraft/';
png(P + 'back.png', `<svg ${X} viewBox="0 0 1280 800"><defs><radialGradient id="g" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(154 800) scale(1536 720)"><stop stop-color="#2743e6"/><stop offset=".6" stop-color="#080e30"/></radialGradient></defs><rect width="1280" height="800" fill="url(#g)"/></svg>`, 1280, 800);
png(P + 'logo.png', stack, 240, 250);
png(P + 'track.png', `<svg ${X} viewBox="0 0 260 6"><rect width="260" height="6" rx="3" fill="#fff" fill-opacity=".18"/></svg>`, 260, 6);
png(P + 'fill.png', `<svg ${X} viewBox="0 0 260 6"><rect width="260" height="6" rx="3" fill="#fff"/></svg>`, 260, 6);
png(P + 'field.png', `<svg ${X} viewBox="0 0 360 48"><rect x="1" y="1" width="358" height="46" rx="12" fill="#0d1542" stroke="#6f8bff"/></svg>`, 360, 48);
png(P + 'dot.png', `<svg ${X} viewBox="0 0 12 12"><circle cx="6" cy="6" r="5" fill="#fff"/></svg>`, 12, 12);
const C = 'etc/calamares/branding/updraft/';
png(C + 'logo.png', brand, 192, 192); png(C + 'welcome.png', word('#0c1030'), 364, 104); jpg(C + 'slide.jpg', paint('current', 1200, 750), 1200, 750);
// The start menu stretches its picture to fit the screen, so this one goes without the round shapes.
png('boot/grub-background.png', paint('midnight', 1920, 1080).replace(/<circle[^>]*>/g, ''), 1920, 1080);
png('usr/share/pixmaps/updraft.png', brand, 128, 128);

/* ---------- window frames ---------- */
const H_ = 38, R = 12, B = 4;
for (const [name, c] of Object.entries({ Updraft: { on: '#f0f2fa', off: '#f7f8fd', ink: '#0c1030', dim: '#868dab', line: '#d3d8ea', hover: '#dce1f2' }, 'Updraft-dark': { on: '#0c1026', off: '#11162f', ink: '#eceffd', dim: '#727ba6', line: '#2a3158', hover: '#2a3158' } })) {
  const d = `usr/share/themes/${name}/xfwm4/`, svg = (w, h, x) => `<svg ${X} width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${x}</svg>`, img = (f, w, h, x) => png(d + f + '.png', svg(w, h, x), w, h);
  for (const s of ['active', 'inactive']) { const bg = s === 'active' ? c.on : c.off, ink = s === 'active' ? c.ink : c.dim;
    for (let i = 1; i < 6; i++) img(`title-${i}-${s}`, 8, H_, `<rect width="8" height="${H_}" fill="${bg}"/><rect width="8" height="1" fill="${c.line}"/>`);
    img(`top-left-${s}`, R, H_, `<path d="M.5 ${H_}V${R}A${R - .5} ${R - .5} 0 0 1 ${R} .5V${H_}Z" fill="${bg}"/><path d="M.5 ${H_}V${R}A${R - .5} ${R - .5} 0 0 1 ${R} .5" fill="none" stroke="${c.line}"/>`);
    img(`top-right-${s}`, R, H_, `<g transform="matrix(-1 0 0 1 ${R} 0)"><path d="M.5 ${H_}V${R}A${R - .5} ${R - .5} 0 0 1 ${R} .5V${H_}Z" fill="${bg}"/><path d="M.5 ${H_}V${R}A${R - .5} ${R - .5} 0 0 1 ${R} .5" fill="none" stroke="${c.line}"/></g>`);
    img(`left-${s}`, B, 8, `<rect width="${B}" height="8" fill="${bg}"/><rect width="1" height="8" fill="${c.line}"/>`);
    img(`right-${s}`, B, 8, `<rect width="${B}" height="8" fill="${bg}"/><rect x="${B - 1}" width="1" height="8" fill="${c.line}"/>`);
    img(`bottom-${s}`, 8, B, `<rect width="8" height="${B}" fill="${bg}"/><rect y="${B - 1}" width="8" height="1" fill="${c.line}"/>`);
    const corner = `<path d="M0 0H${R}V${B}H${B}A${B} ${B} 0 0 1 0 0Z" fill="${bg}"/><path d="M.5 0A${B - .5} ${B - .5} 0 0 0 ${B} ${B - .5}H${R}" fill="none" stroke="${c.line}"/>`;
    img(`bottom-left-${s}`, R, B, corner); img(`bottom-right-${s}`, R, B, `<g transform="matrix(-1 0 0 1 ${R} 0)">${corner}</g>`);
    const btn = (n, glyph, st, hot, fg) => img(`${n}-${st}`, 34, H_, `<rect width="34" height="${H_}" fill="${bg}"/><rect width="34" height="1" fill="${c.line}"/>${hot ? `<rect x="2" y="5" width="30" height="28" rx="9" fill="${hot}"/>` : ''}<g transform="translate(10 12) scale(.875)" fill="none" stroke="${fg || ink}" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round">${glyph}</g>`);
    for (const [n, gl] of [['close', G.x], ['hide', G.min], ['maximize', '<rect x="3.500" y="3.500" width="9" height="9" rx="2"/>'], ['maximize-toggled', '<path d="M6 6V4.500a1.500 1.500 0 0 1 1.500-1.500h4a1.500 1.500 0 0 1 1.500 1.500v4a1.500 1.500 0 0 1-1.500 1.500H10"/><rect x="3" y="6" width="7" height="7" rx="1.500"/>'], ['menu', ''], ['shade', ''], ['stick', '']]) {
      btn(n, gl, s); if (s === 'active') { btn(n, gl, 'prelight', n === 'close' ? '#c5452f' : c.hover, n === 'close' ? '#fff' : ''); btn(n, gl, 'pressed', n === 'close' ? '#9c3422' : c.line, n === 'close' ? '#fff' : '') } } }
  save(d + 'themerc', `active_text_color=${c.ink}\ninactive_text_color=${c.dim}\nbutton_offset=6\nbutton_spacing=0\nbutton_layout=O|HMC\nfull_width_title=true\ntitle_alignment=left\ntitle_horizontal_offset=8\ntitle_vertical_offset_active=0\ntitle_vertical_offset_inactive=0\ntitle_shadow_active=false\ntitle_shadow_inactive=false\nshow_app_icon=true\nshadow_delta_height=6\nshadow_delta_width=-4\nshadow_delta_x=-4\nshadow_delta_y=-6\nshadow_opacity=45\n`);
  const dark = name.endsWith('dark'), n = dark ? '-dark' : '';
  save(`usr/share/themes/${name}/gtk-3.0/gtk.css`, `@import url("resource:///org/gtk/libgtk/theme/Adwaita/gtk-contained${n}.css");
@define-color updraft ${dark ? '#4562f7' : '#2b4df5'};
@define-color theme_selected_bg_color @updraft;
* { -gtk-icon-style: requested; }
window, .background, window:backdrop, .background:backdrop { background-color: ${dark ? '#141a38' : '#ffffff'}; color: ${c.ink}; }
.view, iconview, treeview.view, textview text, .view:backdrop, iconview:backdrop, treeview.view:backdrop, textview text:backdrop, scrolledwindow, viewport { background-color: ${dark ? '#141a38' : '#ffffff'}; color: ${c.ink}; }
toolbar, .toolbar, menubar, .sidebar, .sidebar .view, statusbar, .primary-toolbar, toolbar:backdrop, .toolbar:backdrop, menubar:backdrop, .sidebar:backdrop, .sidebar .view:backdrop, statusbar:backdrop, .primary-toolbar:backdrop { background-color: ${c.on}; background-image: none; border-color: ${c.line}; }
selection, *:selected, .view:selected, treeview.view:selected, iconview:selected, row:selected, text selection, entry selection { background-color: @updraft; color: #fff; }
button.suggested-action, switch:checked, check:checked, radio:checked, progressbar progress, scale highlight { background-color: @updraft; background-image: none; border-color: @updraft; color: #fff; }
button { border-radius: 8px; }
entry, entry:backdrop { border-radius: 9px; background-color: ${dark ? '#0e1330' : '#ffffff'}; background-image: none; border-color: ${c.line}; color: ${c.ink}; }
entry:focus { border-color: @updraft; box-shadow: inset 0 0 0 1px @updraft; }
menu, .menu, .context-menu, popover.background { background-color: ${dark ? '#141a38' : '#ffffff'}; border-color: ${c.line}; }
menuitem:hover, .menu menuitem:hover { background-color: @updraft; color: #fff; }
`);
  save(`usr/share/themes/${name}/index.theme`, `[Desktop Entry]\nType=X-GNOME-Metatheme\nName=${name}\n\n[X-GNOME-Metatheme]\nGtkTheme=${name}\nIconTheme=Updraft\n`);
}
