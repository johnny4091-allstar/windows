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
vm.runInContext(read('../preview/art.js') + '\n' + shield + '\n' + extra + '\n{' + more + '}\nglobalThis.X={MARKS,ART,KIND,G,scene};globalThis.Y={DAWN,SEA}', ctx);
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
const word = fill => `<svg ${X} viewBox="0 0 182 52"><g transform="translate(2 2)">${logo()}</g>${text(59, 39, 40, fill)}</svg>`;
const P = 'usr/share/plymouth/themes/updraft/';
/* The start-up screen: the two wallpapers in layers, night below day, so the sun can come up while the computer starts. See updraft.script. */
const { DAWN, SEA } = ctx.Y, K = 1.2, grad = (id, [a, b], way) => `<linearGradient id="${id}" ${way}><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
for (const [n, c] of [['night', DAWN.midnight], ['day', DAWN.current]]) {
  png(P + n + '.png', `<svg ${X} viewBox="0 0 1600 1000"><defs>${grad('s', c.sky, 'x1="0" y1="0" x2="1" y2="1"')}</defs><path fill="url(#s)" d="M0 0h1600v1000H0z"/></svg>`, 480, 300);
  png(P + n + '-sea.png', `<svg ${X} viewBox="0 540 1600 460"><defs>${c.sea.map((x, i) => grad('w' + i, x, 'x1="0" y1=".5" x2="1" y2=".3"')).join('')}</defs>${SEA.map((d, i) => `<path d="${d}" fill="url(#w${i})"/>`).join('')}</svg>`, 1600 * K, 460 * K);
}
const disc = (n, r, fill, defs = '') => png(P + n + '.png', `<svg ${X} viewBox="0 0 ${2 * r} ${2 * r}">${defs}<circle cx="${r}" cy="${r}" r="${r}" fill="${fill}"/></svg>`, 2 * r * K, 2 * r * K);
[640, 500, 370, 255].forEach((r, i) => disc('ring' + i, r, DAWN.current.rings[i]));
disc('sun', 160, 'url(#u)', `<defs>${grad('u', DAWN.current.sun, 'x1="0" y1="1" x2="1" y2="0"')}</defs>`);
/* "upario" as outlines, with the dot of the i as the sun */
const WORD = 'M264 10Q200 10 151 -17Q101 -44 73 -92Q45 -140 45 -203V-483H177V-206Q177 -176 187 -155Q197 -133 217 -122Q237 -110 264 -110Q305 -110 328 -136Q350 -161 350 -206V-483H482V-203Q482 -139 454 -91Q426 -43 377 -16Q328 10 264 10ZM824 10Q772 10 730 -11Q688 -32 663 -70Q638 -107 636 -154V-326Q638 -374 663 -411Q688 -449 730 -471Q772 -493 824 -493Q891 -493 944 -460Q997 -426 1028 -370Q1058 -313 1058 -241Q1058 -170 1028 -113Q997 -56 944 -23Q891 10 824 10ZM556 202V-483H687V-356L665 -238L686 -122V202ZM801 -111Q837 -111 865 -128Q892 -144 908 -174Q924 -203 924 -242Q924 -280 908 -309Q892 -339 865 -355Q837 -372 801 -372Q766 -372 738 -355Q710 -339 694 -309Q679 -280 679 -242Q679 -203 694 -174Q710 -144 737 -128Q765 -111 801 -111ZM1316 10Q1250 10 1197 -23Q1144 -56 1114 -113Q1084 -170 1084 -241Q1084 -313 1114 -370Q1144 -426 1197 -460Q1250 -493 1316 -493Q1368 -493 1408 -472Q1450 -450 1474 -413Q1499 -376 1501 -328V-154Q1499 -107 1475 -70Q1450 -32 1409 -11Q1368 10 1316 10ZM1340 -111Q1395 -111 1429 -148Q1462 -184 1462 -242Q1462 -280 1447 -309Q1432 -339 1404 -355Q1377 -372 1340 -372Q1304 -372 1277 -355Q1249 -339 1233 -309Q1218 -280 1218 -242Q1218 -203 1233 -174Q1249 -144 1277 -128Q1304 -111 1340 -111ZM1456 0V-130L1477 -248L1456 -364V-483H1586V0ZM1672 0V-483H1803V0ZM1803 -267 1752 -301Q1761 -390 1804 -441Q1847 -493 1928 -493Q1963 -493 1991 -481Q2019 -470 2042 -444L1960 -350Q1948 -362 1933 -368Q1918 -374 1898 -374Q1856 -374 1829 -348Q1803 -321 1803 -267ZM2076 0V-483H2208V0ZM2520 10Q2448 10 2389 -23Q2330 -56 2296 -114Q2262 -172 2262 -242Q2262 -314 2296 -370Q2330 -426 2389 -460Q2448 -494 2520 -494Q2594 -494 2652 -460Q2711 -427 2745 -370Q2779 -314 2779 -242Q2779 -172 2745 -114Q2711 -56 2652 -23Q2594 10 2520 10ZM2520 -112Q2557 -112 2586 -128Q2614 -145 2629 -175Q2645 -204 2645 -242Q2645 -280 2629 -309Q2613 -338 2585 -354Q2557 -371 2520 -371Q2484 -371 2456 -354Q2428 -338 2412 -309Q2396 -280 2396 -242Q2396 -204 2412 -175Q2428 -145 2456 -128Q2484 -112 2520 -112Z';
png(P + 'word.png', `<svg ${X} viewBox="0 -730 2805 940"><path fill="#fff" d="${WORD}"/><circle cx="2142" cy="-636" r="74" fill="#ff8a4a"/></svg>`, 672, 225);
png(P + 'ask.png', `<svg ${X} viewBox="0 0 440 44"><text x="220" y="32" font-family="Outfit" font-weight="500" font-size="30" text-anchor="middle" fill="#fff">Password for this disk</text></svg>`, 440 * K, 44 * K);
png(P + 'field.png', `<svg ${X} viewBox="0 0 440 66"><rect x="1.5" y="1.5" width="437" height="63" rx="16" fill="#0d1542" stroke="#8fa8ff" stroke-width="2.500"/></svg>`, 440 * K, 66 * K);
png(P + 'dot.png', `<svg ${X} viewBox="0 0 16 16"><circle cx="8" cy="8" r="7.500" fill="#fff"/></svg>`, 16 * K, 16 * K);
/* The small white pictures of the sign-in screen. */
const sign = { bell: G.bell, back: '<path d="M10 3 5 8l5 5"/>', arrow: '<path d="M3 8h10M8.500 3.500 13 8l-4.500 4.500"/>', battery: '<rect x="1.500" y="4.900" width="11" height="6.200" rx="1.600" stroke-width="1.100"/><path d="M14.500 7v2"/>', sleep: '<path d="M13.200 9.700A5.600 5.600 0 0 1 6.300 2.800a5.600 5.600 0 1 0 6.900 6.900Z"/>', restart: '<path d="M13.500 8a5.500 5.500 0 1 1-1.700-4M13.300 1.700V4.700h-3"/>', off: '<path d="M8 1.800v6M4.700 3.800a5.500 5.500 0 1 0 6.600 0"/>', keyboard: '<rect x="1.300" y="3.800" width="13.400" height="8.400" rx="1.700"/><path d="M4 6.500h.1M6.700 6.500h.1M9.300 6.500h.1M12 6.500h.1M5 9.700h6"/>',
  finger: '<path d="M4 10.500V8a4 4 0 0 1 8 0v1.500M6.300 12.500c.4-1.300.3-3 .3-4.500a1.400 1.400 0 0 1 2.800 0c0 2 0 4-.8 5.700M12 12c-.1.700-.2 1.200-.4 1.700"/>' };
for (const [n, d] of Object.entries(sign)) png(`usr/share/updraft/signin/${n}.png`, `<svg ${X} viewBox="0 0 16 16" fill="none" stroke="#fff" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`, 128, 128);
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
