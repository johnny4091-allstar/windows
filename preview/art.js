/* ---------- artwork ---------- */
/* App icons share one rule: a tile lit from above, one solid white shape, one half-strength shape behind it. */
/* The Upario logo: a sun coming up over a wave. Every copy names its own colours, because one that is hidden would take a shared one along. */
let mid=0;
const SUN='M72 9A19 19 0 1 1 71.990 9Z',WAVE='M46.500 8.500A28 28 0 0 0 91.500 53.500A42 42 0 0 1 50 92H24A16 16 0 0 1 8 76V50A42 42 0 0 1 46.500 8.500Z';
const upario=()=>{const n='m'+(++mid);return `<linearGradient id="${n}w" gradientUnits="userSpaceOnUse" x1="10" y1="92" x2="90" y2="8"><stop stop-color="#2b46ff"/><stop offset="1" stop-color="#16c2ff"/></linearGradient><linearGradient id="${n}s" gradientUnits="userSpaceOnUse" x1="55" y1="46" x2="90" y2="10"><stop stop-color="#ff4a4a"/><stop offset="1" stop-color="#ff9a4a"/></linearGradient><g transform="scale(.48)"><path d="${WAVE}" fill="url(#${n}w)"/><path d="${SUN}" fill="url(#${n}s)"/></g>`};
const MARKS={
  rise:['Upario',upario],
  hex:['Hex',(c,k)=>`<path fill-rule="evenodd" d="M24 3 42.200 13.500v21L24 45 5.800 34.500v-21Zm0 11.500L15.800 19.200v9.600L24 33.500l8.200-4.700v-9.600Z" fill="${c}"/><path d="M5.800 13.500 15.800 19.200v9.600L24 33.500V45L5.800 34.500Z" fill="${k}" opacity=".28"/>`],
  split:['Split disc',c=>`<path d="M24 5a19 19 0 0 1 17.600 26.200C35 23 21 18.500 6.300 16.800A19 19 0 0 1 24 5Z" fill="${c}"/><path d="M5.200 21.500C19.500 23 32 27.500 38.900 35.800A19 19 0 0 1 5.200 21.500Z" fill="${c}" opacity=".55"/>`],
  letter:['First letter',(c,k)=>`<rect x="4" y="4" width="40" height="40" rx="11" fill="${c}"/><text x="24" y="34" text-anchor="middle" font-family="Outfit,system-ui,sans-serif" font-weight="800" font-size="28" fill="${k}">${esc((S.name.match(/[\p{L}\p{N}]/u)||['U'])[0].toUpperCase())}</text>`]};
const mark=(m,c='var(--at)',k='var(--panel)')=>`<svg viewBox="0 0 48 48" aria-hidden="true">${(MARKS[m]||MARKS.rise)[1](c,k)}</svg>`;
const W='fill="#fff"',H='fill="#fff" opacity=".5"',L='fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round"';
const ART={
  files:['#4d7fa8','#2a5377',`<path ${H} d="M11.500 16a3 3 0 0 1 3-3h5.700a3 3 0 0 1 2.300 1.100L24.200 16h9.300a3 3 0 0 1 3 3v5h-25Z"/><path ${W} d="M11.500 21h25v11.500a3 3 0 0 1-3 3h-19a3 3 0 0 1-3-3Z"/>`],
  lift:['#17938b','#075b58',`<path ${L} opacity=".5" stroke-width="3" d="M13 29.500V32a3.500 3.500 0 0 0 3.500 3.500h15A3.500 3.500 0 0 0 35 32v-2.500"/><path ${L} stroke-width="3.400" d="M24 28.500V13M17.500 19.300 24 12.800l6.500 6.500"/>`],
  notes:['#d59a35','#a2660f',`<path ${W} d="M14.500 14a3 3 0 0 1 3-3h9.300l6.700 6.700V34a3 3 0 0 1-3 3h-13a3 3 0 0 1-3-3Z"/><path fill="#a2660f" opacity=".45" d="M26.800 11v5.200a1.500 1.500 0 0 0 1.500 1.500h5.200Z"/><path stroke="#a2660f" stroke-width="2.200" stroke-linecap="round" d="M19 23h10M19 27.500h10M19 32h5.500"/>`],
  identity:['#9560a6','#5f3373',`<circle ${W} cx="24" cy="18.800" r="7.300"/><circle ${W} opacity=".68" cx="18.700" cy="28" r="7.300"/><circle ${W} opacity=".45" cx="29.300" cy="28" r="7.300"/>`],
  settings:['#6d7c82','#3d4a50',`<path ${L} opacity=".5" stroke-width="2.800" d="M12.500 16h23M12.500 24h23M12.500 32h23"/><circle ${W} cx="29.500" cy="16" r="3.900"/><circle ${W} cx="18" cy="24" r="3.900"/><circle ${W} cx="26.500" cy="32" r="3.900"/>`],
  calc:['#cc6a47','#953d20',`<path ${L} stroke-width="2.900" d="M17.500 13.500v8M13.500 17.500h8M26.700 17.500h8"/><path ${L} opacity=".6" stroke-width="2.900" d="m14.700 27.700 5.600 5.600M20.300 27.700l-5.600 5.600M26.700 28.300h8M26.700 32.700h8"/>`],
  term:['#3a464b','#141b1e',`<path ${L} stroke-width="3.300" d="m14 17.500 6.500 6.500-6.500 6.500"/><path ${L} opacity=".55" stroke-width="3.300" d="M25 31h9"/>`],
  view:['#4d9a74','#23654a',`<rect ${W} opacity=".36" x="11" y="13" width="26" height="22" rx="3.500"/><circle ${W} cx="30" cy="19.500" r="2.700"/><path ${W} d="m11 30.500 6.900-7.700a1.700 1.700 0 0 1 2.500 0l5.200 5.900 2.200-2.300a1.700 1.700 0 0 1 2.500 0L37 32a3.500 3.500 0 0 1-3.500 3h-19A3.500 3.500 0 0 1 11 31.500Z"/>`]};
Object.assign(ART,{
  bin:['#8b999d','#525f64',`<path ${L} stroke-width="2.900" d="M13.500 16.500h21M20 16.500v-2a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path ${W} d="M15.500 20h17l-1.200 14.200a3 3 0 0 1-3 2.800h-8.600a3 3 0 0 1-3-2.800Z"/><path stroke="#525f64" stroke-width="2.200" stroke-linecap="round" d="M21.500 24.500v8M26.500 24.500v8"/>`],
  games:['#5f6fc0','#323d80',`<path ${W} d="M18 16h12a8.500 8.500 0 0 1 8.400 7.300l1 7a4.200 4.200 0 0 1-7.500 3.100L29.500 30h-11l-2.400 3.400a4.200 4.200 0 0 1-7.500-3.100l1-7A8.500 8.500 0 0 1 18 16Z"/><path stroke="#323d80" stroke-width="2.500" stroke-linecap="round" d="M18.500 20v6M15.500 23h6"/><circle cx="28.500" cy="25" r="1.700" fill="#323d80"/><circle cx="32" cy="21.500" r="1.700" fill="#323d80"/>`],
  store:['#3f80bd','#1d4a7a',`<path ${L} opacity=".55" stroke-width="2.900" d="M18.500 20v-3a5.500 5.500 0 0 1 11 0v3"/><path ${W} d="M13.500 19h21l1.300 14.700a3 3 0 0 1-3 3.300H15.200a3 3 0 0 1-3-3.300Z"/><path fill="none" stroke="#1d4a7a" stroke-width="2.700" stroke-linecap="round" stroke-linejoin="round" d="M24 23.500v7.500M20.500 28l3.500 3.500 3.500-3.500"/>`],
  music:['#bd4a6d','#751f40',`<path ${L} stroke-width="3" d="M20 31.500V15.500l13-3v16"/><circle ${W} cx="16.700" cy="31.800" r="4.300"/><circle ${W} opacity=".7" cx="29.700" cy="28.800" r="4.300"/>`],
  sketch:['#2f9dac','#125a66',`<path ${L} opacity=".5" stroke-width="3" d="M12 35.500c5-4 7 2 12 0s5-2 12 0"/><path ${W} d="m15 29.500 1.300-5.700L28.500 11.600a2.500 2.500 0 0 1 3.500 0l1.900 1.900a2.500 2.500 0 0 1 0 3.500L21.700 29.200 16 30.500a.9.9 0 0 1-1-1Z"/>`],
  calendar:['#cd5846','#86281b',`<path ${W} d="M12 20h24v13.500a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3Z"/><path ${H} d="M15 13.500h18a3 3 0 0 1 3 3V18H12v-1.500a3 3 0 0 1 3-3Z"/><path ${L} stroke-width="2.700" d="M18 11.500v3.500M30 11.500v3.500"/><path stroke="#86281b" stroke-width="3" stroke-linecap="round" d="M17.500 25.500h.1M24 25.500h.1M30.500 25.500h.1M17.500 31h.1M24 31h.1"/>`],
  clock:['#4b5c66','#1c272d',`<circle ${L} opacity=".55" stroke-width="2.900" cx="24" cy="24" r="12"/><path ${L} stroke-width="3" d="M24 16.500V24l5 3.500"/>`],
  activity:['#3f9b6c','#1a5a39',`<path ${L} stroke-width="3.100" d="M11 25.500h6l3.700-10 6 18 3.600-8H37"/>`],
  desk:['#b8923c','#6b500f',`<circle ${L} stroke-width="3.200" cx="18.500" cy="24" r="5.800"/><path ${L} stroke-width="3.200" d="M24.500 24H37M32 24v5.500"/>`],
  drift:['#e2813f','#7c2716',`<path ${W} d="M24.500 10.500c1 6 8 9 8 16.500a8.500 8.500 0 0 1-17 0c0-4 2.500-6 3.700-9 1.800 1 2.600 2.500 2.800 4 2-3 3-7 2.500-11.500Z"/><path fill="#c2541f" d="M24.200 25c.6 2.500 3.300 3.300 3.300 6a3.500 3.500 0 0 1-7 0c0-2.500 2.700-3.500 3.700-6Z"/>`],
  tide:['#2f86a8','#0f415a',`<circle ${L} opacity=".5" stroke-width="2.800" cx="24" cy="24" r="12"/><path ${W} d="M24 13.500 28.500 24a4.500 4.500 0 1 1-9 0Z"/>`],
  ridge:['#7a9a43','#3b5416',`<path ${H} d="M9.500 34 20 16l8 14 4-5 6.500 9Z"/><path ${W} d="m20 16 4.500 7.900-2.600 2-1.900-1.900-2.600 2.600-2-2Z"/><path ${W} opacity=".9" d="M9.500 33h29a1.500 1.500 0 0 1 0 3h-29a1.500 1.500 0 0 1 0-3Z"/>`]});
let ic=k=>`<svg class="ic" viewBox="0 0 48 48" style="--t1:${ART[k][0]};--t2:${ART[k][1]}" aria-hidden="true">${ART[k][2]}</svg>`;
const page=x=>`<svg viewBox="0 0 48 48" aria-hidden="true"><path class="pg" d="M10 8a4 4 0 0 1 4-4h14l11 11v25a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4Z"/><path class="pf" d="M28 4v7a4 4 0 0 0 4 4h7Z"/>${x}</svg>`;
const KIND={
  folder:'<svg viewBox="0 0 48 48" aria-hidden="true"><path class="f2" d="M5 13a4 4 0 0 1 4-4h9.300a4 4 0 0 1 2.900 1.200L24.500 14H39a4 4 0 0 1 4 4v8H5Z"/><path class="f1" d="M5 20a2 2 0 0 1 2-2h34a2 2 0 0 1 2 2v16a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4Z"/><path d="M6.500 19.500h35" stroke="#fff" stroke-opacity=".35" stroke-width="1.200" stroke-linecap="round"/></svg>',
  doc:page('<path d="M17 23h15M17 29h15M17 35h9" stroke="#7d9092" stroke-width="2.400" stroke-linecap="round"/>'),
  image:page('<path fill="#2f7d5a" d="m15 35 5.500-7a1.500 1.500 0 0 1 2.400 0l3 3.600 1.700-1.800a1.500 1.500 0 0 1 2.300 0L34 35.500a1.500 1.500 0 0 1-1.300 1.500H16a1.300 1.300 0 0 1-1-2Z"/><circle cx="29.500" cy="24" r="2.500" fill="#d59a35"/>'),
  film:page('<path fill="#7b478e" d="M19.500 23.200v11.600a1.400 1.400 0 0 0 2.100 1.200l9.600-5.800a1.400 1.400 0 0 0 0-2.400L21.600 22a1.400 1.400 0 0 0-2.100 1.200Z"/>'),
  zip:page('<path d="M20 6v18" stroke="#b5542f" stroke-width="3.400" stroke-dasharray="2.600 2.600"/><rect x="16.700" y="25" width="6.600" height="9.500" rx="2" fill="#b5542f"/><circle cx="20" cy="31" r="1.500" fill="#fff"/>')};
KIND.audio=page('<path d="M20 35V24l10-2.300v10.500" fill="none" stroke="#a83c5e" stroke-width="2.400" stroke-linejoin="round"/><circle cx="17.800" cy="35" r="2.900" fill="#a83c5e"/><circle cx="27.800" cy="32.500" r="2.900" fill="#a83c5e"/>');
KIND.file=page('');
const G={min:'<path d="M3.500 11.500h9"/>',max:'<path d="M9.500 3H13v3.500M6.500 13H3V9.500M13 3 9.200 6.800M3 13l3.800-3.800"/>',x:'<path d="m4 4 8 8m0-8-8 8"/>',up:'<path d="M8 13.500v-11M3.500 7 8 2.500 12.500 7"/>',net:'<path d="M1.500 6.500a9 9 0 0 1 13 0M4.300 9.500a5 5 0 0 1 7.400 0M8 12.800v.1"/>',bat:'<path d="M3 4.500h8.500a1.500 1.500 0 0 1 1.500 1.500v4a1.500 1.500 0 0 1-1.500 1.500H3A1.500 1.500 0 0 1 1.500 10V6A1.500 1.500 0 0 1 3 4.500ZM15 7.200v1.600M4.500 7.500v1M7.200 7.500v1"/>'};
Object.assign(G,{off:'<path d="M2 2l12 12M4.300 9.500a5 5 0 0 1 3-1.500M10.500 9l1.200.500M1.500 6.500a9 9 0 0 1 3-2M8 3.700a9 9 0 0 1 6.500 2.800M8 12.800v.1"/>',bt:'<path d="m4.500 5 7 6L8 14V2l3.500 3-7 6"/>',air:'<path d="M8 1.500c.8 0 1.200.8 1.200 2v2.300l5 3v1.400l-5-1.500v3l1.500 1.200v1L8 13.200l-2.700.7v-1l1.500-1.200v-3l-5 1.500V8.800l5-3V3.500c0-1.200.4-2 1.200-2Z"/>',leaf:'<path d="M3 13c0-7 4-10 10.500-10C13.500 9 11 13 5.500 12M3 13.500 8.500 8"/>',warm:'<path d="M13.500 9.500A6 6 0 0 1 6.500 2.500a6 6 0 1 0 7 7Z"/>',focus:'<path d="M4 7a4 4 0 0 1 8 0c0 3 1.500 4 1.500 4h-11S4 10 4 7ZM6.700 13.500h2.600M2 2l12 12"/>',sun:'<circle cx="8" cy="8" r="2.700"/><path d="M8 1.500v1M8 13.500v1M1.500 8h1M13.500 8h1M3.400 3.400l.7.7M11.900 11.900l.7.7M3.400 12.600l.7-.7M11.900 4.100l.7-.7"/>',vol:'<path d="M2 6.200v3.600h2.500L8 12.800V3.200L4.500 6.200ZM10.500 6a3 3 0 0 1 0 4M12.500 4a6 6 0 0 1 0 8"/>',bell:'<path d="M4 7a4 4 0 0 1 8 0c0 3 1.500 4 1.500 4h-11S4 10 4 7ZM6.700 13.500h2.600"/>',key:'<circle cx="5" cy="8" r="3"/><path d="M8 8h6.500M12 8v3"/>',sync:'<path d="M13.500 8a5.500 5.500 0 0 1-10 3.200M2.500 8a5.500 5.500 0 0 1 10-3.200M12.800 2v3h-3M3.200 14v-3h3"/>',play:'<path d="M4.500 2.800v10.400L13 8Z"/>',pause:'<path d="M5 3v10M11 3v10"/>',grid:'<path d="M2.500 2.500h4v4h-4ZM9.500 2.500h4v4h-4ZM2.500 9.500h4v4h-4ZM9.500 9.500h4v4h-4Z"/>',rows:'<path d="M2.500 4h11M2.500 8h11M2.500 12h11"/>',bolt:'<path d="M9 1.500 3.500 9H8l-1 5.500L12.500 7H8Z"/>'});
const g=k=>`<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${G[k]}</svg>`;
/* Wallpapers that arrive in an update are two colours; pictures from Files are used as they are. */
const hex=c=>/^#[0-9a-f]{6}$/i.test(c)?c:'#2b4df5';
const tint=p=>{const w=p.startsWith('rel:')&&wallOf(p);if(!w)return'';const a=hex(w.a),b=hex(w.b),m=(c,n,d)=>`color-mix(in srgb,${c} ${n}%,${d})`;return `--g1:${m(a,55,'#000')};--g2:${m(a,25,'#000')};--l1:${b};--l2:${m(b,60,a)};--m1:${a};--k1:${m(a,30,'#000')};--hi:${m(b,40,'#fff')}`};
/* The two wallpapers Upario starts with: the sun coming up over the water, by day and by night. */
const DAWN={current:{sky:['#0b1a6a','#1d3fd8'],rings:['#2450ea','#3167f4','#4a86fb','#74a8ff'],sun:['#ff4f55','#ffb057'],sea:[['#1a36d6','#2f7dff'],['#142bbd','#1c9cff'],['#0f2099','#16c2ff']]},
  midnight:{sky:['#040820','#0a1338'],rings:['#0d1a4e','#122461','#192f78','#223d92'],sun:['#d63f55','#f08a4a'],sea:[['#0c1a5c','#1a3a9c'],['#091348','#144a9a'],['#060d34','#0f5a94']]}};
const SEA=['M0 700C300 560 560 620 800 700C1090 796 1340 740 1600 560V1000H0Z','M0 830C260 730 560 720 860 810C1140 892 1390 850 1600 720V1000H0Z','M0 940C330 840 640 850 940 910C1200 960 1420 930 1600 860V1000H0Z'];
const dawn=(d,n)=>{const g=(k,[a,b],w)=>`<linearGradient id="${n}${k}" ${w}><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  return `<defs>${g('s',d.sky,'x1="0" y1="0" x2="1" y2="1"')}${g('u',d.sun,'x1="0" y1="1" x2="1" y2="0"')}${d.sea.map((c,i)=>g('w'+i,c,'x1="0" y1=".5" x2="1" y2=".3"')).join('')}</defs><path fill="url(#${n}s)" d="M0 0h1600v1000H0z"/>${[640,500,370,255].map((r,i)=>`<circle cx="1275" cy="360" r="${r}" fill="${d.rings[i]}"/>`).join('')}<circle cx="1275" cy="360" r="160" fill="url(#${n}u)"/>${SEA.map((p,i)=>`<path d="${p}" fill="url(#${n}w${i})"/>`).join('')}`};
/* The other wallpapers: folds of cloth, built by blending one curve into another and shading each strip. */
let sid=0;
/* Wallpaper packs come from App Depot, see depot.js. */
let packOf=()=>'';
const scene=p=>{const pic=picOf(p),pack=p.startsWith('pk:')&&packOf(p);if(pack)return pack;if(pic)return `<img class="paperimg" src="${esc(pic)}" alt="">`;const n='s'+(++sid);
  if(DAWN[p])return `<svg class="scene" viewBox="0 0 1600 1000" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">${dawn(DAWN[p],n)}</svg>`;
  const N=7,
  A=[-120,1040,420,1010,760,990,1720,700],B=[-120,60,470,420,1050,330,1720,-300],
  at=t=>A.map((a,i)=>a+(B[i]-a)*t+[0,0,-90,60,110,-70,0,0][i]*Math.sin(t*Math.PI*1.5)),
  f=v=>v.map(x=>x.toFixed(0)).join(' ');
  const strips=Array.from({length:N},(_,i)=>{const a=at(i/N),b=at((i+1)/N);return `<path fill="url(#${n}${i%2?'b':'a'})" opacity="${(.96-i*.075).toFixed(2)}" d="M${f(a.slice(0,2))}C${f(a.slice(2))}L${f(b.slice(6))}C${f([b[4],b[5],b[2],b[3],b[0],b[1]])}Z"/><path fill="none" stroke="var(--hi)" stroke-opacity=".5" stroke-width="1.500" d="M${f(b.slice(0,2))}C${f(b.slice(2))}"/>`}).join('');
  return `<svg class="scene ${esc(p.replace(/\W/g,''))}" style="${tint(p)}" viewBox="0 0 1600 1000" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><defs>
<linearGradient id="${n}s" x1="0" y1="0" x2="1" y2="1"><stop stop-color="var(--g1)"/><stop offset="1" stop-color="var(--g2)"/></linearGradient>
<linearGradient id="${n}a" x1=".15" y1="0" x2=".7" y2="1"><stop stop-color="var(--l1)"/><stop offset=".55" stop-color="var(--m1)"/><stop offset="1" stop-color="var(--k1)"/></linearGradient>
<linearGradient id="${n}b" x1=".9" y1="0" x2=".25" y2="1"><stop stop-color="var(--l2)"/><stop offset=".5" stop-color="var(--m1)"/><stop offset="1" stop-color="var(--k1)"/></linearGradient></defs>
<path fill="url(#${n}s)" d="M0 0h1600v1000H0z"/><g class="folds">${strips}</g></svg>`};

