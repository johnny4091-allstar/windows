/* State, windows and the shell: rail, desktop, launcher, quick panel, notifications, lock and start-up. */
const FS0=[['docs','Documents','folder'],['dl','Downloads','folder'],['pics','Pictures','folder'],['mus','Music','folder'],['vids','Videos','folder'],
 ['d1','Welcome','doc','home',.01,'Welcome aboard.\n\nEverything here is clickable. Drag windows to an edge to snap them, right-click files for more actions, and open Settings for Wi-Fi, battery, updates and your licence.'],
 ['d2','Logo ideas','doc','docs',.01,'Shapes to try\n- a sun over a wave\n- a hex ring\n- a plain monogram\n\nKeep it readable at 16 pixels.'],
 ['d3','Release checklist','doc','docs',.01,'Before a first ISO\n1. Pick the name and check trademarks\n2. Finish the icon set\n3. Build the image and boot it in a virtual machine\n4. Test Wi-Fi, sound and sleep on real laptops'],
 ['d4','Icon sources.zip','zip','docs',84],['w1','Driver notes','doc','dl',.02,'Laptops to test\n- one Intel Wi-Fi model\n- one Realtek Wi-Fi model\n- one with an NVIDIA graphics card'],
 ['m1','Slow Rise','audio','mus',3.1,'0'],['m2','Night Shift','audio','mus',3.4,'1'],['m3','Tideline','audio','mus',2.9,'2'],
 ['p1','Sunrise','image','pics',6.2,'current'],['p2','Ember','image','pics',5.8,'ember'],['p3','Midnight','image','pics',4.9,'midnight'],
 ['v1','Launch film.mp4','film','vids',1840],['v2','Desk tour.mp4','film','vids',412]]
 .map(([id,name,kind,parent='home',size=0,data=''])=>({id,name,kind,parent,size,data}));
let D0=()=>({v:4,name:'Upario',mark:'rise',logo:'',color:'#2b4df5',theme:'',paper:'auto',side:'bottom',mono:false,fs:structuredClone(FS0),
 line:{cap:40,rtt:60,loss:.1},boost:true,queue:[{id:1,name:'Launch film.mp4',kind:'film',size:1840,done:742},{id:2,name:'Icon sources.zip',kind:'zip',size:84,done:0},{id:3,name:'Ember',kind:'image',size:5.8,done:0}],
 user:'You',pin:'',wifi:{on:true,net:'Harbour',known:['Harbour']},bt:{on:true,dev:['Keyboard']},air:false,saver:false,warm:false,focus:false,vol:60,bright:100,mid:true,
 h24:false,text:1,contrast:false,calm:false,start:['settings'],off:[],on:[],icons:[],fresh:[],addons:[],apps:{},shape:'',events:[],games:{},view:'grid',sort:'name',
 inst:[],auto:true,pauseTill:0,lic:null,first:Date.now()});
let S=D0(), saveFailed=false;
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));saveFailed=false;return true}catch{if(!saveFailed){saveFailed=true;toast('Storage is full','Recent changes may not be kept. Delete some pictures to make room.')}return false}};
const upgrade=o=>{const s={...D0(),...o,v:o.v||1};if((o.v||1)<2){for(const f of FS0)if(!s.fs.some(x=>x.id===f.id)&&['dl','mus','w1','m1','m2','m3'].includes(f.id))s.fs.push({...f});s.v=2}
  /* Until version 0.4 the system was called Updraft and was teal. Someone's own name or colour stays. */
  if(s.v<3){if(s.name==='Updraft')s.name='Upario';if(s.color==='#0b6b68')s.color='#2b4df5';for(const f of s.fs)if(f.id==='d1'&&f.data)f.data=f.data.replace('Welcome to Updraft.','Welcome to Upario.');s.v=3}
  /* Until version 0.5 the bar stood at the left edge. It can go back there in Settings. */
  if(s.v<4){if(s.side==='left'){s.side='bottom';s.moved=true}for(const f of s.fs)if(f.id==='d1'&&f.data)f.data=f.data.replace('The launcher is at the top of the rail.','The launcher is the first button on the taskbar.');s.v=4}return s};
const kids=p=>S.fs.filter(f=>f.parent===p), byId=i=>S.fs.find(f=>f.id===i), binned=f=>{while(f){if(f.parent==='bin')return true;f=byId(f.parent)}return false};
const icon=f=>f.kind==='image'&&f.data.startsWith('data:')?`<img src="${esc(f.data)}" alt="">`:KIND[f.kind]||KIND.file;
const wallOf=p=>S.inst.map(r=>r.wall&&{...r.wall,id:'rel:'+r.version}).find(w=>w&&w.id===p);
const picOf=p=>{if(!p.startsWith('img:'))return'';const d=byId(p.slice(4))?.data||'';return d.startsWith('data:image/')?d:''};
const logo=(c,k)=>S.logo?`<img src="${esc(S.logo)}" alt="">`:mark(S.mark,c,k);
const lockup=()=>`<div class="lock">${logo('#fff','#0c1a1c')}<span>${S.name==='Upario'?'upario':esc(S.name)}</span></div>`;
const size=m=>m>=1000?(m/1000).toFixed(1)+' GB':m>=1?Math.round(m*10)/10+' MB':m?Math.max(1,Math.round(m*1000))+' KB':'';
const isDark=()=>{const c=getComputedStyle(root).colorScheme;return c==='dark'||(c!=='light'&&matchMedia('(prefers-color-scheme:dark)').matches)};
const paperNow=()=>S.paper==='auto'||(S.paper.startsWith('rel:')&&!wallOf(S.paper))||(S.paper.startsWith('img:')&&!picOf(S.paper))||(S.paper.startsWith('pk:')&&!packOf(S.paper))?(isDark()?'midnight':'current'):S.paper;
const seg=(k,opts,v)=>`<div class="seg">${opts.map(([t,o])=>`<button data-k="${k}" data-v="${esc(o)}" aria-pressed="${String(o)===String(v)}">${esc(t)}</button>`).join('')}</div>`;
const APPS={};
/* The desktop is this page here, and a page of its own on a real computer. */
let desktopDoc=()=>document;
let widgets=()=>{};
let savePicture=(name,data)=>{const n=S.fs.filter(f=>f.kind==='image'&&f.name.startsWith(name)).length+1,id=uid();S.fs.push({id,name:`${name} ${n}`,kind:'image',parent:byId('pics')&&!binned(byId('pics'))?'pics':'home',size:data.length*.75/1e6,data});if(save()){redraw('files');toast('Picture saved',`${name} ${n} is in Pictures.`,'Open',()=>openApp('view',id))}else{S.fs.pop();save()}};
const copyText=async(t,b,ok='Copied')=>{const d=b.ownerDocument;let done=false;try{await d.defaultView.navigator.clipboard.writeText(t);done=true}catch{const a=d.createElement('textarea');a.value=t;a.style.cssText='position:fixed;opacity:0;user-select:text;-webkit-user-select:text';d.body.append(a);a.select();try{done=d.execCommand('copy')}catch{}a.remove()}toast(done?ok:'Copying was blocked',done?'':'Select the text and copy it by hand.')};

/* ---------- device ---------- */
const batt={level:.82,charging:false,left:0,real:false};
navigator.getBattery?.().then(b=>{const u=()=>{Object.assign(batt,{level:b.level,charging:b.charging,left:isFinite(b.dischargingTime)?b.dischargingTime:0,real:true});statusBar();redraw('settings')};u();['levelchange','chargingchange','dischargingtimechange'].forEach(e=>b.addEventListener(e,u))}).catch(()=>{});
let online=()=>S.wifi.on&&!!S.wifi.net&&!S.air&&navigator.onLine;
const battText=()=>`${Math.round(batt.level*100)}%${batt.charging?', charging':batt.left?`, about ${Math.max(1,Math.round(batt.left/3600))} h left`:''}`;
const battIcon=()=>`<svg viewBox="0 0 22 14" fill="none" stroke="currentColor" stroke-width="1.600" aria-hidden="true" style="width:24px"><rect x="1" y="2" width="17" height="10" rx="2.500"/><path d="M20.500 5.500v3" stroke-linecap="round"/><rect x="3" y="4" width="${Math.max(1,13*batt.level).toFixed(1)}" height="6" rx="1" fill="${batt.level<.2?'#d8442f':'currentColor'}" stroke="none"/></svg>`;
let ac,master;
let audio=()=>{if(!ac){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;ac=new C;master=ac.createGain();master.connect(ac.destination)}ac.resume();master.gain.value=(S.vol/100)**2;return ac};
const tone=(f,len=.18,when=0,type='sine',vol=.25)=>{const a=audio();if(!a)return;const o=a.createOscillator(),v=a.createGain(),t=a.currentTime+when;o.type=type;o.frequency.value=f;v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(vol,t+.01);v.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(v).connect(master);o.start(t);o.stop(t+len+.05)};

/* ---------- windows ---------- */
const wins=new Map(), desk=$('#desk'); let z=10;
const phone=()=>innerWidth<620;
/* The full taskbar at the foot of the screen. The installed system still draws its own bar, see os/shell. */
const based=()=>S.side==='bottom'&&!phone();
const area=()=>based()?{x:12,y:12,w:innerWidth-24,h:innerHeight-96}:phone()?{x:0,y:66,w:innerWidth,h:innerHeight-150}:S.side==='left'?{x:84,y:66,w:innerWidth-96,h:innerHeight-78}:{x:12,y:66,w:innerWidth-24,h:innerHeight-150};
const put=w=>{const a=area(),full=w.max||phone();
  if(!full){w.w=Math.min(Math.max(w.w,280),a.w);w.h=Math.min(Math.max(w.h,240),a.h);w.x=Math.min(Math.max(w.x,a.x-w.w+120),a.x+a.w-90);w.y=Math.min(Math.max(w.y,a.y),a.y+a.h-48)}
  const r=full?a:w; Object.assign(w.el.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px',zIndex:w.z}); w.el.hidden=w.min; w.el.classList.toggle('flat',phone())};
let topWin=()=>[...wins.values()].filter(w=>!w.min).sort((a,b)=>b.z-a.z)[0];
let focusWin=w=>{if(topWin()!==w||w.min){w.min=false;w.z=++z;put(w)}markTop()};
const markTop=()=>{const t=topWin();wins.forEach(w=>w.el.classList.toggle('top',w===t));rail()};
let shut=id=>{const w=wins.get(id);if(!w)return;w.off?.();w.gone?.();w.el.remove();wins.delete(id);markTop();redraw('activity')};
const drawWin=w=>{w.off?.();w.off=null;APPS[w.id].draw(w.body,w)};
let redraw=id=>{const w=wins.get(id);if(!w)return;const m=$('main',w.body)||w.body,y=m.scrollTop;drawWin(w);($('main',w.body)||w.body).scrollTop=y};
let openApp=(id,arg)=>{hide();if(!APPS[id])return;seen(id);let w=wins.get(id);const fresh=!w;
  if(fresh){const A=APPS[id],a=area(),n=wins.size%5;
    w={id,min:false,max:false,w:Math.min(A.w,a.w-20),h:Math.min(A.h,a.h-10),z:++z};
    w.x=a.x+Math.max(12,Math.min(innerWidth>1100?210:24,a.w-w.w-12))+n*36;w.y=a.y+8+n*28;
    const el=w.el=document.createElement('section');el.className='win';el.setAttribute('role','dialog');el.setAttribute('aria-label',A.t);
    el.innerHTML=`<header>${ic(id)}<h2>${A.t}</h2><button data-w="min" aria-label="Minimise">${g('min')}</button><button data-w="max" aria-label="Maximise">${g('max')}</button><button data-w="x" aria-label="Close">${g('x')}</button></header><div class="body"></div><i class="grip e"></i><i class="grip s"></i><i class="grip se"></i>`;
    desk.append(el);wins.set(id,w);w.body=$('.body',el);wire(w)}
  w.min=false;w.z=++z;put(w);if(arg!==undefined)w.arg=arg;if(fresh||arg!==undefined)drawWin(w);markTop();if(fresh)redraw('activity');return w};
const wire=w=>{const el=w.el,hd=$('header',el);
  el.addEventListener('pointerdown',()=>focusWin(w),true);
  hd.addEventListener('click',e=>{const b=e.target.closest('[data-w]')?.dataset.w;if(b==='x')shut(w.id);if(b==='min'){w.min=true;put(w);markTop()}if(b==='max'){w.max=!w.max;put(w)}});
  hd.addEventListener('dblclick',e=>{if(!e.target.closest('button')){w.max=!w.max;put(w)}});
  const drag=(node,move,end)=>node.addEventListener('pointerdown',e=>{if(e.target.closest('button')||phone()||e.button)return;e.preventDefault();node.setPointerCapture(e.pointerId);const s={px:e.clientX,py:e.clientY,x:w.x,y:w.y,w:w.w,h:w.h};
    const m=v=>move(s,v.clientX-s.px,v.clientY-s.py,v),u=v=>{node.removeEventListener('pointermove',m);end?.(v)};
    node.addEventListener('pointermove',m);node.addEventListener('lostpointercapture',u,{once:true})});
  let snap=null,gh=null;const clear=()=>{gh?.remove();gh=snap=null};
  drag(hd,(s,dx,dy,v)=>{if(Math.hypot(dx,dy)<4)return;if(w.max){w.max=false;s.x=v.clientX-w.w/2-dx;s.y=v.clientY-24-dy}
    w.x=s.x+dx;w.y=s.y+dy;put(w);const a=area(),half=(a.w-10)/2;
    const n=v.clientX<=a.x+6?{x:a.x,y:a.y,w:half,h:a.h}:v.clientX>=innerWidth-10?{x:a.x+half+10,y:a.y,w:half,h:a.h}:v.clientY<=6?{...a,max:true}:null;
    clear();if(n){snap=n;gh=document.createElement('div');gh.className='ghost';Object.assign(gh.style,{left:n.x+'px',top:n.y+'px',width:n.w+'px',height:n.h+'px',zIndex:z+1});desk.append(gh)}},
    ()=>{if(snap){if(snap.max)w.max=true;else Object.assign(w,snap);put(w)}clear()});
  [['.e',1,0],['.s',0,1],['.se',1,1]].forEach(([q,x,y])=>drag($('.grip'+q,el),(s,dx,dy)=>{w.max=false;if(x)w.w=s.w+dx;if(y)w.h=s.h+dy;put(w)}))};

/* ---------- notifications and menus ---------- */
const news=[];
let toast=(title,text='',label,fn)=>{news.unshift({title,text,at:new Date()});news.length=Math.min(news.length,8);statusBar();if(S.focus)return;
  const t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.innerHTML=`<span><b>${esc(title)}</b><p>${esc(text)}</p></span><button>${esc(label||'Dismiss')}</button>`;
  $('button',t).onclick=()=>{t.remove();fn?.()};$('#toasts').append(t);while($('#toasts').children.length>3)$('#toasts').firstChild.remove();setTimeout(()=>t.remove(),label?14000:6000)};
let menu=(x,y,items)=>{const m=$('#ctx');m.innerHTML=items.filter(Boolean).map(([t],i)=>`<button data-i="${i}">${esc(t)}</button>`).join('');m.hidden=false;
  m.style.left=Math.min(x,innerWidth-m.offsetWidth-8)+'px';m.style.top=Math.min(y,innerHeight-m.offsetHeight-8)+'px';
  m.onclick=e=>{const i=e.target.closest('button')?.dataset.i;if(i===undefined)return;m.hidden=true;items.filter(Boolean)[i][1]()};$('button',m)?.focus()};
document.addEventListener('contextmenu',e=>{if(e.target.closest('input,textarea,.key'))return;e.preventDefault();const own=e.target.closest('#icons [data-app],.apps [data-app]');if(own)return iconMenu(own.dataset.app,e.clientX,e.clientY);if(e.target.closest('.win,.sheet,.rail,.pill,.cover'))return;
  menu(e.clientX,e.clientY,[['New note',()=>{openApp('notes');$('[data-add]',wins.get('notes').body).click()}],['Change wallpaper',()=>openApp('settings','personal')],['Change name and logo',()=>openApp('identity')],['Check for updates',()=>{openApp('settings','updates');checkUpdates(true)}],['Open Files',()=>openApp('files')],['Lock',lock]])});

/* ---------- shell ---------- */
const PIN=['files','settings','store','games','lift','notes','calendar'];
let usable=k=>APPS[k]&&!S.off.includes(k)&&(!APPS[k].add||S.on.includes(k))&&(k!=='desk'||cloud.owner);
/* Every app added later goes through extra(): it starts out of sight, in App Depot, until someone adds it. */
const MORE=[];
const extraApp=(k,art,a)=>{ART[k]=art;APPS[k]={...a,add:true};MORE.push(k);ORDER.push(k)};
const ORDER=['files','settings','games','store','lift','notes','view','music','sketch','calendar','clock','calc','term','identity','activity','desk','drift','tide','ridge'];
let appList=()=>ORDER.filter(k=>usable(k)&&!APPS[k].hid);
/* A button's name: above the taskbar in #tip, or the browser's own hint beside the left edge. */
const hint=t=>`${based()?'data-tip':'title'}="${esc(t)}"`;
/* The bar: launcher and search, then the apps. The app in front is always in view, however many there are. */
const drawBar=(apps,put)=>{const was=$('#rail .run')?.scrollLeft||0,go=`<button class="go" id="go" aria-label="Open launcher" ${hint('Launcher')}>${logo()}</button>`;
  put(based()?`<div class="lead">${go}<button class="find" id="find" aria-label="Search apps, files and settings">${g('find')}<span>Search</span></button></div><div class="run">${apps}</div>`:go+apps);tip();
  const R=$('#rail .run'),a=R&&$('.act',R);if(!R)return;R.scrollLeft=was;if(a){const x=a.offsetLeft-R.offsetLeft;if(x<R.scrollLeft)R.scrollLeft=x-8;else if(x+a.offsetWidth>R.scrollLeft+R.clientWidth)R.scrollLeft=x+a.offsetWidth+8-R.clientWidth}};
let rail=()=>{const l=[...PIN.filter(usable),...[...wins.keys()].filter(k=>!PIN.includes(k))],t=topWin()?.id;
  drawBar(l.map(k=>`<button class="app ${wins.has(k)?'on':''} ${k===t?'act':''} ${k==='settings'&&updateReady()?'dot':''}" data-app="${k}" aria-label="${APPS[k].t}" ${hint(APPS[k].t)}>${ic(k)}</button>`).join(''),h=>{$('#rail').innerHTML=h})};
/* The name of an app, above the taskbar. */
let tip=b=>{const t=$('#tip');if(!t)return;if(!b?.dataset.tip||!$('#launch').hidden){t.hidden=true;return}t.textContent=b.dataset.tip;t.hidden=false;const r=b.getBoundingClientRect();t.style.left=Math.max(8,Math.min(innerWidth-t.offsetWidth-8,r.left+r.width/2-t.offsetWidth/2))+'px'};
/* A bar that is drawn again under a resting mouse sends the same event, so only a mouse that moved shows a name. */
let rest='';const pointAt=e=>e.clientX+' '+e.clientY;$('#rail').onpointermove=e=>{rest=pointAt(e)};
$('#rail').onpointerover=e=>{if(e.pointerType!=='touch'&&pointAt(e)!==rest)tip(e.target.closest('button'))};$('#rail').onpointerleave=()=>{rest='';tip()};$('#rail').onfocusin=e=>{if(e.target.matches(':focus-visible'))tip(e.target)};$('#rail').onfocusout=()=>tip();
$('#rail').addEventListener('wheel',e=>{const R=$('#rail .run');if(R&&!e.deltaX){R.scrollLeft+=e.deltaY;tip()}},{passive:true});
$('#rail').onclick=e=>{const t=e.target.closest('button');if(!t)return;if(t.id==='go'||t.id==='find'){tip();return $('#launch').hidden?launch():hide()}const k=t.dataset.app,w=wins.get(k);hide();if(w&&!w.min&&topWin()===w){w.min=true;put(w);markTop()}else if(w)focusWin(w);else openApp(k)};
const DESKTOP=['files','games','settings','store','music','sketch','calendar','clock','desk','bin'];
/* Icons someone added themselves come after the ones Upario starts with. */
let onDesktop=()=>{const l=(phone()?appList():DESKTOP).filter(k=>k==='bin'||usable(k));return[...l,...S.icons.filter(k=>usable(k)&&!l.includes(k))]};
let icons=()=>{$('#icons').innerHTML=onDesktop().map(k=>`<button data-app="${k}" class="${S.fresh.includes(k)?'fresh':''}">${ic(k)}<span>${k==='bin'?'Bin':APPS[k].t}</span></button>`).join('')};
$('#icons').onclick=e=>{const k=e.target.closest('button')?.dataset.app;if(!k)return;if(k==='bin'){APPS.files.go('bin');openApp('files',1)}else openApp(k)};
/* Adding and removing: the app shows on the desktop and in the launcher at once, with a dot until it is first opened. */
let refresh=()=>{save();look();['store','settings','games'].forEach(k=>redraw(k))};
let addApp=k=>{S.off=S.off.filter(x=>x!==k);if(APPS[k].add&&!S.on.includes(k))S.on.push(k);if(APPS[k].hid){refresh();return toast(APPS[k].t+' added',APPS[k].note||'It works in the background.')}
  S.icons=[...S.icons.filter(x=>x!==k),k];S.fresh=[...S.fresh.filter(x=>x!==k),k];refresh();toast(APPS[k].t+' added','It is on your desktop and in the launcher.','Open',()=>openApp(k))};
let dropApp=k=>{shut(k);if(APPS[k].add)S.on=S.on.filter(x=>x!==k);else if(!S.off.includes(k))S.off.push(k);['icons','fresh','start'].forEach(l=>{S[l]=S[l].filter(x=>x!==k)});refresh();toast(APPS[k].t+' removed',APPS[k].add&&!k.startsWith('p:')?'What you saved in it is kept in case you add it again.':'You can add it again at any time.')};
const seen=k=>{if(S.fresh.includes(k)){S.fresh=S.fresh.filter(x=>x!==k);save();icons()}};
let iconMenu=(k,x,y)=>{const mine=S.icons.includes(k),fixed=DESKTOP.includes(k)||k==='bin';if(k==='bin')return;
  menu(x,y,[['Open',()=>openApp(k)],!phone()&&!fixed&&(mine?['Remove from desktop',()=>{S.icons=S.icons.filter(i=>i!==k);save();icons()}]:['Add to desktop',()=>{S.icons.push(k);save();icons()}]),!CORE.includes(k)&&['Remove app',()=>{hide();dropApp(k)}]])};
let hide=()=>{$('#launch').hidden=$('#quick').hidden=$('#ctx').hidden=true};
const openFile=f=>f.kind==='folder'?(APPS.files.go(f.id),openApp('files',1)):f.kind==='doc'?openApp('notes',f.id):f.kind==='image'?openApp('view',f.id):f.kind==='audio'?openApp('music',+f.data||0):toast(f.name,'There is no player for this sample file. You can still send it with Lift.');
/* The launcher's second column. Beside the left edge it stands under the apps, where an empty part says nothing. */
const sideList=(l,h,q,any)=>{const r=$('.recent',l);r.dataset.t=q?'Files and settings':'Recent';r.innerHTML=h||(based()?`<p class="soft">${q?'No files or settings with that name.':'Files you open show up here.'}</p>`:q&&!any?'<p class="soft">Nothing found.</p>':'')};
/* Newly added apps come first, under a heading of their own, until they are opened. */
const appGrid=(list,pic,q)=>{const b=([k,t])=>`<button data-app="${esc(k)}" class="${S.fresh.includes(k)?'fresh':''}">${pic(k)}<span>${esc(t)}</span></button>`,n=q?[]:list.filter(x=>S.fresh.includes(x[0])).slice(0,8),r=list.filter(x=>!n.includes(x));if(q&&!list.length&&based())return'<p class="soft">No apps with that name.</p>';return n.length?`<h4>New</h4>${n.map(b).join('')}<h4>All apps</h4>${r.map(b).join('')}`:r.map(b).join('')};
let launch=()=>{hide();const l=$('#launch');l.hidden=false;
  l.innerHTML=`<input class="field" id="seek" placeholder="Search apps, files and settings" aria-label="Search apps, files and settings"><div class="apps"></div><div class="recent" data-t="Recent"></div><div class="row foot" style="margin-top:14px"><b class="me">${esc(S.user||'You')}</b><button class="btn" data-p="lock">Lock</button><button class="btn" data-p="boot">Restart</button><button class="btn" data-p="off">Shut down</button></div>`;
  const fill=()=>{const q=$('#seek').value.trim().toLowerCase(),apps=appList().filter(k=>APPS[k].t.toLowerCase().includes(q)||q&&(APPS[k].d||'').toLowerCase().includes(q)),fs=S.fs.filter(f=>!binned(f)&&(q?f.name.toLowerCase().includes(q):f.kind==='doc')).slice(0,q?5:3),st=q?SECTIONS.filter(([,t,,w])=>(t+' '+w).toLowerCase().includes(q)).slice(0,4):[];
    $('.apps',l).innerHTML=appGrid(apps.map(k=>[k,APPS[k].t]),ic,q);
    sideList(l,st.map(([i,t])=>`<button data-s="${i}">${ic('settings')}<span>${t} settings</span></button>`).join('')+fs.map(f=>`<button data-f="${f.id}">${icon(f)}<span>${esc(f.name)}</span></button>`).join(''),q,apps.length)};
  fill();$('#seek').oninput=fill;$('#seek').onkeydown=e=>{if(e.key==='Enter')$('.apps button,.recent button',l)?.click()};if(!phone())$('#seek').focus()};
$('#launch').onclick=e=>{const d=e.target.closest('button')?.dataset;if(!d)return;if(d.app)openApp(d.app);if(d.s)openApp('settings',d.s);if(d.f){hide();openFile(byId(d.f))}if(d.p){hide();({lock,boot,off:powerOff})[d.p]()}};
const clock=(d=new Date())=>d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit',hour12:!S.h24});
/* The taskbar keeps this much room for the status area and for the note beside it, which would cover windows anywhere else. */
const tray=()=>{const n=$('#note'),w=$('#pill').offsetWidth;root.style.setProperty('--pill',w+'px');root.style.setProperty('--tray',w+4+(based()&&n.offsetWidth?n.offsetWidth+10:0)+'px')};
let statusBar=()=>{const r=rate(),h=`${r?`<span>${g('up')}${r.toFixed(1)}</span>`:''}<span>${g(online()?'net':'off')}</span>${batt.none?"":`<span>${battIcon()}${Math.round(batt.level*100)}%</span>`}<span class="${news.length?'dot':''}">${g('bell')}</span><span class="when">${clock()}<small>${new Date().toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'})}</small></span>`,p=$('#pill');if(p.dataset.h!==h){p.innerHTML=h;p.dataset.h=h;tray()}const c=$('#lockt');if(c)c.textContent=clock();
  const n=$('#note'),t=licensed()?'Preview build '+version():trialLeft()>0?`Trial: ${trialLeft()} ${trialLeft()===1?'day':'days'} left`:'Not activated';if(n.textContent!==t){n.textContent=t;tray()}};
$('#note').onclick=()=>openApp('settings',licensed()?'about':'licence');
const TOG=[['wifi.on','Wi-Fi','net',()=>S.air?'Off':S.wifi.on?S.wifi.net||'Not connected':'Off'],['bt.on','Bluetooth','bt',()=>S.air||!S.bt.on?'Off':S.bt.dev.length?S.bt.dev.length+' connected':'On'],['air','Airplane mode','air',()=>S.air?'On':'Off'],['saver','Battery saver','leaf',()=>S.saver?'On':'Off'],['warm','Night light','warm',()=>S.warm?'On':'Off'],['focus','Do not disturb','focus',()=>S.focus?'On':'Off']];
const getP=p=>p.split('.').reduce((o,k)=>o[k],S), setP=(p,v)=>{const k=p.split('.'),l=k.pop();k.reduce((o,x)=>o[x],S)[l]=v};
let setting=(p,v)=>{setP(p,v);save();look();statusBar();redraw('settings');redraw('lift');if(!$('#quick').hidden)quick()};
let quick=()=>{const Q=$('#quick');Q.hidden=false;$('#toasts').innerHTML='';
  Q.innerHTML=`<div class="tog">${TOG.map(([p,t,i,f])=>`<button data-t="${p}" aria-pressed="${getP(p)&&!(S.air&&/wifi|bt/.test(p))}">${g(i)}<span>${t}</span><small>${esc(f())}</small></button>`).join('')}</div>
  <label class="sl" title="Brightness">${g('sun')}<input type="range" id="lum" min="40" max="100" value="${S.bright}" aria-label="Brightness"></label><label class="sl" title="Volume">${g('vol')}<input type="range" id="volq" min="0" max="100" value="${S.vol}" aria-label="Volume"></label>
  <div class="row" style="justify-content:space-between"><b>Battery ${battText()}</b><button class="btn" data-open="power">Power settings</button></div>
  <div class="nlist"><div class="row" style="justify-content:space-between;background:none;padding:0"><h3>Notifications</h3>${news.length?'<button class="btn" data-clear>Clear all</button>':''}</div>${news.map(n=>`<div><b>${esc(n.title)}</b><p>${esc(n.text)} ${clock(n.at)}</p></div>`).join('')||'<p>Nothing new.</p>'}</div>`;
  $('#lum').oninput=e=>{S.bright=+e.target.value;save();effects()};$('#volq').oninput=e=>{S.vol=+e.target.value;save();if(ac)master.gain.value=(S.vol/100)**2};$('#volq').onchange=()=>tone(660)};
$('#pill').onclick=()=>{const was=$('#quick').hidden;hide();if(was)quick()};
$('#quick').onclick=e=>{const d=e.target.closest('button')?.dataset;if(!d)return;if(d.t){if(S.air&&/wifi|bt/.test(d.t))S.air=false,setP(d.t,false);setting(d.t,!getP(d.t))}if('clear'in d){news.length=0;statusBar();quick()}if(d.open)openApp('settings',d.open)};

/* ---------- lock, start-up, power ---------- */
const cover=h=>{$('#over').innerHTML=h};
let lock=()=>{hide();cover(`<div class="cover" id="locked" tabindex="0" role="button" aria-label="Unlock">${scene(paperNow())}<div style="position:relative"><span class="big" id="lockt">${clock()}</span><span style="margin-top:14px">${new Date().toLocaleDateString([],{weekday:'long',day:'numeric',month:'long'})}</span>${S.pin?`<form><input class="field" id="pin" type="password" inputmode="numeric" maxlength="8" autocomplete="off" aria-label="PIN" placeholder="PIN"><button class="btn p">Unlock</button></form><span id="pinmsg"></span>`:`<span>Press to unlock</span>`}</div></div>`);
  const l=$('#locked'),off=()=>{cover('');gate()};if(S.pin){$('form',l).onsubmit=e=>{e.preventDefault();if($('#pin').value===S.pin)off();else{$('#pinmsg').textContent='That PIN is not right. Try again.';$('#pin').value='';$('#pin').focus()}};$('#pin').focus()}else{l.onclick=off;l.onkeydown=off;l.focus()}};
let boot=(text='',then)=>{hide();cover(`<div class="cover" id="boot" role="status" aria-label="Starting">${lockup()}<div class="bar"><i></i></div><p>${esc(text)}</p></div>`);setTimeout(()=>{if($('#boot'))cover('');then?.();gate()},2200)};
let powerOff=()=>{[...wins.keys()].forEach(shut);cover(`<button class="cover" id="offscr" style="background:#000;color:#9fb0b0;width:100%">Press anywhere to start ${esc(S.name)}</button>`);$('#offscr').onclick=()=>boot('',()=>S.start.filter(usable).forEach(k=>openApp(k)))};
let effects=()=>{$('#dim').style.opacity=(100-S.bright+(S.saver?14:0))/110;$('#warm').style.opacity=S.warm?.28:0;document.body.classList.toggle('calm',S.calm||S.saver);root.classList.toggle('contrast',S.contrast);root.style.setProperty('--zoom',S.text)};
let shown='';
let look=()=>{root.style.setProperty('--a',hex(S.color));if(S.theme){if(!mine)host=themed();mine=true;if(themed()!==S.theme)root.dataset.theme=S.theme}else if(mine){mine=false;if(host)root.dataset.theme=host;else delete root.dataset.theme}
  document.body.classList.toggle('mono',S.mono);document.body.dataset.shape=S.shape;document.body.classList.toggle('phone',phone());document.body.classList.toggle('bottom',S.side==='bottom'||phone());document.body.classList.toggle('base',based());document.body.classList.toggle('toleft',!S.mid);tray();
  const p=paperNow();if(p!==shown){$('#paper').innerHTML=scene(p);shown=p}icons();rail();effects();widgets()};
