/* Replaces the preview's stand-ins with this computer: real windows, programs, network, power and updates. */
const call=async(op,...args)=>{const r=JSON.parse(await webkit.messageHandlers.updraft.postMessage(JSON.stringify({op,args})));if(r.error)throw new Error(r.error);return r.ok};
const ask=(op,...a)=>call(op,...a).catch(e=>{toast('That did not work',e.message);return null});
const HOME='updraft://shell/';
const INFO={version:'',live:false,ready:false,wired:false,has:{wifi:false,bt:false,bright:false,sound:false},about:{}};
let native=[], programs=[];

/* ---------- starting state: no sample files, uploads or networks ---------- */
const DP=D0;
D0=()=>({...DP(),fs:[{id:'docs',name:'Notes',kind:'folder',parent:'home',size:0,data:''},{id:'d1',name:'Welcome',kind:'doc',parent:'docs',size:.01,data:'Welcome to Upario.\n\nThe launcher is the first button on the taskbar. Press the Windows key to open it.\nPress the clock for Wi-Fi, sound, battery and notifications.\nApp Depot adds apps, games, widgets and wallpapers. What you add appears on the desktop and in the launcher.'}],
  queue:[],start:[],user:'',wifi:{on:false,net:'',known:[]},bt:{on:false,dev:[]},vol:50,off:[],theme:'light'});
S=D0();
batt.none=true;
const SVG=(a,b,x)=>[a,b,x];
Object.assign(ART,{
  text:SVG('#7c8f55','#44562a',`<path ${W} d="M14 14a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v20a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3Z"/><path stroke="#44562a" stroke-width="2.200" stroke-linecap="round" d="M18.500 18h11M18.500 23h11M18.500 28h6"/>`),
  video:SVG('#7b478e','#472057',`<rect ${H} x="10.500" y="13.500" width="27" height="21" rx="4"/><path ${W} d="M20.500 18.800v10.400a1.300 1.300 0 0 0 2 1.100l8.300-5.200a1.300 1.300 0 0 0 0-2.200l-8.300-5.200a1.300 1.300 0 0 0-2 1.100Z"/>`),
  pdf:SVG('#c0483a','#7c2218',`<path ${W} d="M14.500 14a3 3 0 0 1 3-3h9.300l6.700 6.700V34a3 3 0 0 1-3 3h-13a3 3 0 0 1-3-3Z"/><path fill="none" stroke="#7c2218" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" d="M19 24.500h10M19 29h10M19 33h6"/>`),
  shot:SVG('#2f7d5a','#14452f',`<path ${W} d="M12 19.500a3 3 0 0 1 3-3h3l1.600-2.600a2 2 0 0 1 1.700-.9h5.400a2 2 0 0 1 1.700.9l1.600 2.600h3a3 3 0 0 1 3 3V32a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3Z"/><circle cx="24" cy="25.500" r="5" fill="#14452f"/>`),
  osk:SVG('#5a6b8c','#2b364f',`<rect ${W} x="8.500" y="14" width="31" height="20" rx="4"/><path fill="none" stroke="#2b364f" stroke-width="2.600" stroke-linecap="round" d="M14.500 20h.1M20.800 20h.1M27.100 20h.1M33.400 20h.1M14.500 24.500h.1M20.800 24.500h.1M27.100 24.500h.1M33.400 24.500h.1M18.500 29h11"/>`),
  setup:SVG('#2f78ff','#1c33c4',`<path ${L} opacity=".5" stroke-width="3" d="M13 29.500V32a3.500 3.500 0 0 0 3.500 3.500h15A3.500 3.500 0 0 0 35 32v-2.500"/><path ${L} stroke-width="3.400" d="M24 12.500V28M17.500 21.700 24 28.200l6.500-6.500"/>`)});
Object.assign(APPS,{
  files:{t:'Files',d:'Your files and folders',prog:'thunar.desktop'},
  web:{t:'Firefox',d:'Browse the web',prog:'firefox-esr.desktop'},
  text:{t:'Text Editor',d:'Open and edit text files',prog:'org.xfce.mousepad.desktop'},
  view:{t:'Pictures',d:'Look through your pictures',prog:'org.xfce.ristretto.desktop'},
  video:{t:'Video Player',d:'Play videos and music files',prog:'io.github.celluloid_player.Celluloid.desktop'},
  pdf:{t:'Documents',d:'Read PDF files',prog:'atril.desktop'},
  term:{t:'Terminal',d:'Type commands',prog:'xfce4-terminal.desktop'},
  shot:{t:'Screenshot',d:'Capture the screen',prog:'xfce4-screenshooter.desktop'},
  osk:{t:'On-screen Keyboard',d:'Type with the mouse or a touch screen',prog:'onboard.desktop'},
  setup:{t:'Install Upario',d:'Put Upario on this computer',prog:'updraft-install.desktop'}});
for(const k of ['lift','identity','desk'])delete APPS[k];
ORDER.splice(0,ORDER.length,'setup','files','web','settings','games','store','share','guard','notes','text','view','video','music','pdf','sketch','calendar','clock','calc','term','shot','osk','activity','drift','tide','ridge',...MORE);
PIN.splice(0,PIN.length,'files','web','settings','store','share','games','notes','calendar');
CORE.splice(0,CORE.length,'settings','store','activity');APPS.activity.c='tools';
APPS.notes.d='Quick notes, saved as you type';
usable=k=>!!APPS[k]&&!S.off.includes(k)&&(!APPS[k].add||S.on.includes(k))&&(k!=='setup'||INFO.live)&&(!APPS[k].prog||programs.some(p=>p.id===APPS[k].prog));
const ours=new Set(Object.values(APPS).map(a=>a.prog).filter(Boolean));
/* Programs from App Depot, by the name of their menu entry. Their logos come with Upario, so they are there the moment a program is. */
const BY=Object.fromEntries(PROGRAMS.filter(p=>p.app).map(p=>[p.app,p])),again={};
const pic=k=>{const id=APPS[k]?.prog||k;return APPS[k]&&ART[k]?ic(k):BY[id]?logoOf(BY[id]):`<img src="updraft://icon/${encodeURIComponent(id.startsWith('xid:')?'application-x-executable':id)}?${again[id]||0}" alt="">`};
/* Put new content in a box but keep the pictures that are already there, so logos never blink while they load again. */
const fill=(box,h,keep)=>{if(box.shows===h)return;box.shows=h;const t=box.ownerDocument.createElement('div');t.innerHTML=h;const used=new Set;for(const i of t.querySelectorAll('img')){const s=i.getAttribute('src'),o=keep.get(s);if(o&&!used.has(s)&&o.ownerDocument===box.ownerDocument)i.replaceWith(o);else keep.set(s,i);used.add(s)}box.replaceChildren(...t.childNodes)};
const logoBox={rail:new Map,desk:new Map,launch:new Map,shop:new Map};putShop=(b,h)=>fill(b,h,logoBox.shop);
/* Fetch the launcher's logos ahead of time, so none is blank when it opens. */
const warm=()=>{const t=document.createElement('div'),m=logoBox.launch;t.innerHTML=appList().map(pic).join('')+extra().map(p=>pic(p.id)).join('');for(const i of t.querySelectorAll('img')){const s=i.getAttribute('src');if(!m.has(s))m.set(s,i)}};
// One small file for each logo. WebKit sometimes leaves a gap when it cuts them out of one large picture.
logoOf=p=>p.i===undefined?ic(p.art||'codec'):`<img class="pl" src="updraft://shell/logos/${p.i}.webp" alt="">`;
const there=id=>programs.some(p=>p.id===id), nameOf=k=>APPS[k]?.t||programs.find(p=>p.id===k)?.name||'';
const extra=()=>programs.filter(p=>!p.hide&&!ours.has(p.id));

/* ---------- windows: each app gets one from the system's window manager ---------- */
const dress=d=>{const r=d.documentElement;r.className=root.className;r.style.cssText=root.style.cssText;d.body.dataset.shape=document.body.dataset.shape||'';if(root.dataset.theme)r.dataset.theme=root.dataset.theme;else delete r.dataset.theme;['mono','calm','bottom','tablet'].forEach(c=>d.body.classList.toggle(c,document.body.classList.contains(c)))};
const child=(name,title,size,cls,html)=>{const v=window.open('about:blank#'+name,name,size);if(!v)return null;const d=v.document;
  d.open();d.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><base href="${HOME}"><title>${esc(title)}</title><link rel="stylesheet" href="${HOME}style.css"><link rel="stylesheet" href="${HOME}os.css"></head><body class="${cls}">${html}</body></html>`);d.close();
  d.addEventListener('pointerdown',hide,true);dress(d);return v};
topWin=()=>[...wins.values()].find(w=>w.active);
focusWin=w=>{call('raise',w.id)};
shut=id=>{const w=wins.get(id);if(!w)return;w.off?.();w.off=null;w.gone?.();wins.delete(id);w.v.close();rail();redraw('activity')};
openApp=(id,arg)=>{hide();const A=APPS[id];if(A||there(id))seen(id);if(!A||A.prog)return void(A||there(id)?ask('launch',A?.prog||id):0);
  let w=wins.get(id);if(w){if(arg!==undefined){w.arg=arg;drawWin(w)}focusWin(w);return w}
  const v=child('app_'+id,A.t,`width=${A.w},height=${A.h}`,'appwin','<div class="body"></div>');if(!v)return;
  w={id,v,min:false,max:false,active:true,z:0,arg,body:v.document.querySelector('.body')};w.el=w.body;
  v.document.addEventListener('contextmenu',e=>{if(!e.target.closest('input,textarea,.key'))e.preventDefault()});
  v.document.addEventListener('keydown',e=>{if(e.ctrlKey&&e.key==='w')shut(id)});
  wins.set(id,w);drawWin(w);rail();redraw('activity');return w};
let back=null;
const desktop=()=>{back=child('desktop','Desktop','width=800,height=600','desktop','<div id="paper"></div><canvas id="fx" hidden></canvas><div id="icons"></div><div id="widgets"></div>');if(!back)return;const d=back.document;
  $('#icons',d).onclick=e=>{const b=e.target.closest('button');if(!b)return;b.dataset.app==='bin'?ask('launch','updraft-bin.desktop'):openApp(b.dataset.app)};
  d.addEventListener('contextmenu',e=>{if(e.target.closest('textarea'))return;e.preventDefault();hide();const own=e.target.closest('#icons [data-app]');if(own)return iconMenu(own.dataset.app,e.screenX,e.screenY);menu(e.screenX,e.screenY,[['Open Files',()=>openApp('files')],['Change wallpaper',()=>openApp('settings','personal')],['Display settings',()=>openApp('settings','display')],['Open Terminal',()=>openApp('term')],['Lock',lock]])})};
desktopDoc=()=>back?.document;
let papered='';
/* The window of the desktop appears once its styles and its picture are there, so nothing white or empty is ever seen. */
const painted=async d=>{for(let i=0;i<100&&[...d.querySelectorAll('link[rel=stylesheet]')].some(l=>!l.sheet);i++)await new Promise(r=>setTimeout(r,30));await Promise.all([...$('#paper',d).querySelectorAll('img')].map(i=>i.decode().catch(()=>{})));await call('appear').catch(()=>{});
  /* Its window is on the screen now and shows the start-up picture. Two frames later this page is drawn as well. */
  const v=d.defaultView,next=()=>new Promise(r=>v.requestAnimationFrame(r));await next();await next();await new Promise(r=>setTimeout(r,120));call('appear',true).catch(()=>{})};
const FIXED=['setup','files','web','settings','store','games','bin'];
onDesktop=()=>[...FIXED.filter(k=>k==='bin'||usable(k)),...S.icons.filter(k=>!FIXED.includes(k)&&(APPS[k]?usable(k):there(k)))];
icons=()=>{if(!back)return;const d=back.document;dress(d);const p=paperNow();if(p!==papered){$('#paper',d).innerHTML=scene(p);if(!papered)painted(d);papered=p}
  const h=onDesktop().map(k=>`<button data-app="${esc(k)}" class="${S.fresh.includes(k)?'fresh':''}">${k==='bin'?ic(k):pic(k)}<span>${k==='bin'?'Bin':esc(nameOf(k))}</span></button>`).join('');fill($('#icons',d),h,logoBox.desk)};
iconMenu=(k,x,y)=>{if(k==='bin')return;const p=APPS[k]?null:BY[k],mine2=S.icons.includes(k);
  menu(x,y,[['Open',()=>openApp(k)],!FIXED.includes(k)&&(mine2?['Remove from desktop',()=>{S.icons=S.icons.filter(i=>i!==k);save();icons()}]:['Add to desktop',()=>{S.icons.push(k);save();icons()}]),p?SHOP.has(p)&&['Remove app',()=>{hide();SHOP.drop(p)}]:APPS[k]&&!APPS[k].prog&&!CORE.includes(k)&&['Remove app',()=>{hide();dropApp(k)}]])};
moreGames=()=>[...ORDER.filter(k=>APPS[k]?.c==='games'&&!G3[k]&&usable(k)),...extra().map(p=>p.id).filter(k=>BY[k]?.c==='games')].map(k=>({k,t:nameOf(k),h:pic(k)}));

/* ---------- rail, launcher, menus ---------- */
const groups=()=>{const m=new Map();for(const w of native){const k=w.app||'xid:'+w.xid;if(!m.has(k))m.set(k,[]);m.get(k).push(w)}return m};
rail=()=>{const G2=groups(),own=k=>APPS[k].prog?G2.get(APPS[k].prog):wins.has(k)&&[wins.get(k)];const pins=PIN.filter(usable),done=new Set(pins.map(k=>APPS[k].prog).filter(Boolean));
  const b=(k,t,h,l)=>`<button class="app ${l?'on':''} ${l&&l.some(w=>w.active)?'act':''} ${k==='settings'&&updateReady()?'dot':''}" data-app="${esc(k)}" aria-label="${esc(t)}" ${hint(l?.length===1&&l[0].name||t)}>${h}</button>`;
  drawBar(pins.map(k=>b(k,APPS[k].t,pic(k),own(k))).join('')+[...wins.keys()].filter(k=>!PIN.includes(k)).map(k=>b(k,APPS[k].t,ic(k),own(k))).join('')+[...G2].filter(([k])=>!done.has(k)).map(([k,l])=>{const o=Object.keys(APPS).find(a=>APPS[a].prog===k);return b(k,nameOf(o||k)||l[0].name,pic(o||k),l)}).join(''),h=>fill($('#rail'),h,logoBox.rail));noteNow();shape()};
/* A menu that belongs to the bar opens above it, not over it. */
const barMenu=(x,y,l)=>{tip();menu(x,y,l);if(based())$('#ctx').style.top=$('#rail').offsetTop-$('#ctx').offsetHeight-10+'px'};
$('#rail').onclick=e=>{const t=e.target.closest('button');if(!t)return;tip();if(t.id==='go'||t.id==='find')return $('#launch').hidden?launch():hide();const k=t.dataset.app,l=groups().get(APPS[k]?.prog||k);hide();
  if(l){if(l.length===1)return void call('window',l[0].xid,l[0].active&&!l[0].min?'min':'show');const r=t.getBoundingClientRect();return barMenu(based()?r.left:r.right+10,r.top,l.map(w=>[w.name,()=>call('window',w.xid,'show')]))}
  const w=wins.get(k);if(w)call('raise',k,w.active&&!w.min);else openApp(k)};
$('#rail').oncontextmenu=e=>{e.preventDefault();e.stopPropagation();const k=e.target.closest('.app')?.dataset.app;if(!k)return;const l=groups().get(APPS[k]?.prog||k);hide();
  barMenu(e.clientX,e.clientY,[APPS[k]?.prog&&['New window',()=>openApp(k)],!l&&!wins.has(k)&&!APPS[k]?.prog&&['Open',()=>openApp(k)],(l||wins.has(k))&&['Close',()=>l?l.forEach(w=>call('window',w.xid,'close')):shut(k)]])};
const HIDE=hide;
hide=()=>{const open=['#launch','#quick','#pick'].some(q=>!$(q).hidden);HIDE();if(open)call('focus',false);shape()};
const MENU=menu;menu=(x,y,l)=>{MENU(x,y,l.filter(Boolean).map(([t,f])=>[t,()=>{f();shape()}]));shape()};
launch=()=>{hide();tip();$('#toasts').innerHTML='';const l=$('#launch');l.hidden=false;
  l.innerHTML=`<input class="field" id="seek" placeholder="Search apps, files and settings" aria-label="Search apps, files and settings" autocomplete="off" spellcheck="false"><div class="apps"></div><div class="recent" data-t="Recent"></div><div class="row foot" style="margin-top:14px"><b class="me">${esc(S.user||DATA.about?.user||'')}</b><button class="btn" data-p="lock">Lock</button><button class="btn" data-p="sleep">Sleep</button><button class="btn" data-p="boot">Restart</button><button class="btn" data-p="off">Shut down</button></div>`;
  let turn=0;const find=async()=>{const q=$('#seek').value.trim(),s=q.toLowerCase(),mine2=++turn;
    const a=appList().filter(k=>APPS[k].t.toLowerCase().includes(s)||s&&(APPS[k].d||'').toLowerCase().includes(s)).map(k=>[k,APPS[k].t]),p=extra().filter(p=>(p.name+' '+(s?p.about:'')).toLowerCase().includes(s)).map(p=>[p.id,p.name]);
    const st=q?SECTIONS.filter(([,t,,w])=>(t+' '+w).toLowerCase().includes(s)).slice(0,3):[],row=f=>st.map(([i,t])=>`<button data-s="${i}">${ic('settings')}<span>${t} settings</span></button>`).join('')+f.map(f=>`<button data-path="${esc(f.path)}">${KIND[f.dir?'folder':/^image/.test(f.kind)?'image':/^video/.test(f.kind)?'film':/^audio/.test(f.kind)?'audio':/zip|compressed|tar/.test(f.kind)?'zip':'doc']}<span>${esc(f.name)}</span></button>`).join('');
    fill($('.apps',l),appGrid(a.concat(p),pic,q),logoBox.launch);if(st.length)sideList(l,row([]),q,1);
    const f=await call('recent',q).catch(()=>[]);if(turn!==mine2||l.hidden)return;sideList(l,row(f),q,a.length+p.length)};
  find();$('#seek').oninput=find;$('#seek').onkeydown=e=>{if(e.key==='Enter')$('.apps button,.recent button',l)?.click();if(e.key==='Escape')hide()};shape();call('focus',true).then(()=>$('#seek')?.focus())};
$('#launch').onclick=e=>{const d=e.target.closest('button')?.dataset;if(!d)return;hide();if(d.app)openApp(d.app);if(d.s)openApp('settings',d.s);if(d.path)ask('open',d.path);if(d.p)({lock,boot,off:powerOff,sleep:()=>ask('power','suspend')})[d.p]()};

/* Only the visible parts of the overlay take clicks. With a panel open the whole screen does, so a press outside closes it. */
let shapeT=0,shapeWas='';
const shape=()=>{cancelAnimationFrame(shapeT);shapeT=requestAnimationFrame(()=>{const any=['#launch','#quick','#ctx','#pick'].some(q=>!$(q).hidden)||$('#over').firstChild;
  const r=any?[[0,0,innerWidth,innerHeight]]:['#rail','#pill','#note','#gdask','#shask',...document.querySelectorAll('.toast')].map(q=>typeof q==='string'?$(q):q).filter(n=>n&&!n.hidden).map(n=>{const b=n.getBoundingClientRect();return[Math.floor(b.x),Math.floor(b.y),Math.ceil(b.width)+1,Math.ceil(b.height)+1]}),s=JSON.stringify(r);
  if(s!==shapeWas){shapeWas=s;call('shape',r)}})};
new MutationObserver(shape).observe($('#toasts'),{childList:true});new MutationObserver(shape).observe($('#over'),{childList:true});new ResizeObserver(shape).observe($('#pill'));addEventListener('resize',shape);

/* Without 3D, WebKit loses everything around a small repaint of a see-through page.
   Changing the page colour by an invisible amount in the same frame makes each repaint cover the whole page. */
const PLAIN=location.search==='?plain';let flip=0;
window.repaint=()=>{root.style.backgroundColor=(flip^=1)?'rgba(0,0,0,.001)':'rgba(0,0,0,.002)'};
if(PLAIN){new MutationObserver(repaint).observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true});
  ['mouseover','mouseout','focusin','focusout','mousedown','mouseup','input','scroll'].forEach(e=>addEventListener(e,repaint,true));repaint()}

/* ---------- look ---------- */
effects=()=>{document.body.classList.toggle('calm',PLAIN||S.calm||S.saver);root.classList.toggle('contrast',S.contrast);root.style.setProperty('--zoom',S.text)};
const LOOK=look;let sideWas='',darkWas=null;
look=()=>{LOOK();const dark=isDark();if(dark!==darkWas){darkWas=dark;call('theme',dark).catch(()=>{})}wins.forEach(w=>dress(w.v.document));if(sideWas!==S.side){sideWas=S.side;call('strut',S.side,84)}shape()};
const BAR=statusBar;
/* Licence keys count only once the maker switches them on. Updates work without them. */
function keysOn(){return !!INFO.ready&&cloud.store.keys===true}
statusBar=()=>{BAR();noteNow()};
/* What this computer still needs: a place on the disk, or a key. In the taskbar it covers nothing. Beside the left edge it makes way for windows. */
function noteNow(){const n=$('#note'),d=trialLeft(),t=INFO.live?'Trying Upario'+(based()?'':'. Nothing is saved until you install it.'):keysOn()&&!licensed()?d>0?`Trial: ${d} ${d===1?'day':'days'} left`:'Not activated':'',h=!t||!based()&&[...native,...wins.values()].some(w=>!w.min);
  if(n.textContent===t&&n.hidden===h)return;n.textContent=t;n.title=INFO.live&&based()?'Nothing is saved until you install it.':'';n.hidden=h;tray();shape()}
$('#note').onclick=()=>INFO.live?openApp('setup'):openApp('settings','licence');

/* ---------- machine state ---------- */
online=()=>INFO.online;
const take=s=>{if(!s)return;INFO.live=s.live;INFO.online=s.net.online;INFO.wired=s.net.wired;INFO.has={wifi:s.net.has,bt:s.bt.has,bright:s.bright!=null,sound:s.vol.has};
  S.wifi.on=s.net.on;S.wifi.net=s.net.net||(s.net.wired?'Cable':'');S.bt.on=s.bt.on;S.bt.dev=s.bt.dev.map(d=>d.name);S.saver=s.saver;if(s.vol.has)S.vol=s.vol.vol;if(s.bright!=null)S.bright=s.bright;
  const low=batt.level>.1&&s.batt.level<=.1&&!s.batt.charging;Object.assign(batt,{level:s.batt.level,charging:s.batt.charging,left:s.batt.left,real:true,none:!s.batt.has});if(low)toast('Battery is at 10%','Plug in soon.');statusBar();effects()};
const pull=async()=>take(await call('status').catch(()=>null));
const MACHINE={'wifi.on':v=>ask('wifi_power',v),'bt.on':v=>ask('bt_power',v),air:v=>ask('airplane',v),saver:v=>ask('saver',v),warm:v=>ask('night_light',v)};
const SET=setting;
setting=(p,v)=>{SET(p,v);if(MACHINE[p])MACHINE[p](v).then(pull).then(()=>{redraw('settings');if(!$('#quick').hidden)quick()})};
TOG[0][3]=()=>!INFO.has.wifi?(INFO.wired?'Using a cable':'No Wi-Fi found'):S.air?'Off':S.wifi.on?S.wifi.net||'Not connected':'Off';
TOG[1][3]=()=>!INFO.has.bt?'Not found':S.bt.on?S.bt.dev.length?S.bt.dev.length+' connected':'On':'Off';
const QUICK=quick;
quick=()=>{QUICK();const m=$('#lum'),v=$('#volq');m.min=5;m.oninput=()=>{S.bright=+m.value;slide('brightness',S.bright)};if(!INFO.has.bright)m.parentNode.hidden=true;v.oninput=()=>{S.vol=+v.value;slide('volume',S.vol)};if(!INFO.has.sound)v.parentNode.hidden=true;if(batt.none)$('#quick .row').hidden=true;shape();call('focus',true)};
let sl=0;const slide=(op,v)=>{clearTimeout(sl);sl=setTimeout(()=>ask(op,v),70)};
{const A=audio;audio=()=>{const a=A();if(a)master.gain.value=.7;return a}}

/* ---------- power ---------- */
lock=()=>{hide();ask('lock')};
const sure=(title,text,go,fn)=>{hide();cover(`<div class="cover ask" id="sure"><div class="askbox" role="alertdialog" aria-label="${title}"><h2>${title}</h2><p>${text}</p><div class="row"><button class="btn p" data-go>${go}</button><button class="btn" data-no>Cancel</button></div></div></div>`);call('focus',true);$('#sure').onclick=e=>{const d=e.target.closest('button')?.dataset;if(!d&&e.target.id!=='sure')return;cover('');call('focus',false);if(d&&'go'in d)fn()}};
boot=()=>sure('Restart now?','Save your work in open programs first.','Restart',()=>ask('power','reboot'));
powerOff=()=>sure('Shut down?','Save your work in open programs first.','Shut down',()=>ask('power','poweroff'));

/* ---------- messages from the system ---------- */
const fromSystem=m=>{const w=wins.get(m.id);
  if(m.ev==='close')shut(m.id);
  if(m.ev==='focus'&&w){w.active=m.on;if(m.on)w.min=false;rail()}
  if(m.ev==='state'&&w){w.min=m.min;rail()}
  if(m.ev==='windows'){native=m.list;rail();redraw('activity')}
  if(m.ev==='programs'){stocked(m.list);recount().then(()=>redraw('store'),()=>{})}
  if(m.ev==='toggle'){const q=m.what==='launcher'?'#launch':'#quick',was=m.what!=='none'&&$(q).hidden;hide();if(was)m.what==='launcher'?launch():quick()}
  if(m.ev==='notify')toast(m.title||m.app,m.text||'');
  if(m.ev==='guard')GUARD.told(m.m);
  if(m.ev==='share')SHARE.told(m.m);
  if(m.ev==='move')MOVE.told(m.m);
  if(m.ev==='progress')onProgress(m)};
window.fromSystem=fromSystem;

/* A program came or went. New ones get a dot in the launcher until they are opened for the first time. */
const stocked=l=>{const was=new Set(programs.map(p=>p.id)),now=new Set(l.map(p=>p.id));if(JSON.stringify(l)===JSON.stringify(programs))return;programs=l;for(const i of now)if(!was.has(i))again[i]=(again[i]||0)+1;
  S.fresh=[...S.fresh.filter(k=>APPS[k]||now.has(k)),...extra().map(p=>p.id).filter(k=>!was.has(k)&&!S.fresh.includes(k))];refresh();warm()};

/* ---------- pictures are saved as real files ---------- */
savePicture=(name,data)=>call('save_picture',name,data).then(p=>toast('Picture saved',p,'Open',()=>ask('open',p)),x=>toast('Could not save',x.message));
{const d=APPS.sketch.draw;APPS.sketch.draw=(b,w)=>{d(b,w);const c=b.onclick;b.onclick=e=>{if(e.target.closest('[data-a=save]'))return void savePicture('Sketch',$('canvas',b).toDataURL('image/png'));c(e)}}}
