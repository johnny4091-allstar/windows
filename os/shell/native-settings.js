/* Settings, App Depot, Activity, updates and licence, all working on the real machine. */
SECTIONS.splice(SECTIONS.findIndex(s=>s[0]==='account'),0,['region','Time and region','grid','clock time zone keyboard layout language 24-hour']);
const at=(k,t)=>{const s=SECTIONS.find(s=>s[0]===k);if(s)s[1]=t};at('wifi','Network');
const gb=n=>size(n/1e6)||'0 KB', spin=t=>`<p class="soft" role="status">${t}</p>`;

/* One picture of their own as the wallpaper, small enough to leave room for everything else that is kept with it. */
const OWN=['wall','oldwall'];fullText='Recent changes may not be kept. Choose another wallpaper, or delete notes you no longer need.';
spare=()=>{const n=S.fs.length;S.fs=S.fs.filter(f=>!OWN.includes(f.id)||S.paper==='img:'+f.id);return S.fs.length<n};
const ownPaper=async(id,name,pic)=>{let data;for(const [px,q] of [[2560,.82],[2560,.7],[2560,.58],[1920,.7],[1600,.6]]){data=await shrink(pic,px,q);if(data.length<14e5)break}
  const was=[S.fs,S.paper];S.fs=[...S.fs.filter(f=>!OWN.includes(f.id)),{id,name,kind:'image',parent:'home',size:0,data}];S.paper='img:'+id;papered='';saveFailed=true;
  if(!save()){[S.fs,S.paper]=was;save();look();throw Error('There is not enough room for it.')}setting('paper',S.paper)};
/* A page that could not load says so and can be tried again. */
const sorry=(k,t,e)=>`<h3>${t}</h3><p>${esc(e)}</p><div class="row"><button class="btn p" data-again="${k}">Try again</button></div>`;

/* A page's data loads when it is opened, then the page draws again. */
const DATA={}, busy={};
const need=(k,...a)=>{if(!DATA[k]&&!busy[k]){busy[k]=true;call(k,...a).then(r=>{DATA[k]=r},e=>{DATA[k]={error:e.message}}).finally(()=>{busy[k]=false;redraw('settings')})}return DATA[k]};
let wait='',asking='';
const act=async(label,op,...a)=>{wait=label;redraw('settings');try{return await call(op,...a)}catch(e){toast('That did not work',e.message);return null}finally{wait='';await pull();redraw('settings')}};
const bars=n=>n>=75?'Strong':n>=50?'Good':n>=30?'Fair':'Weak';
const machineSwitch=(id,on,label)=>`<button class="switch" role="switch" data-sys="${id}" aria-checked="${!!on}" aria-label="${label}"></button>`;
Object.assign(VIEWS,{
 home:()=>`<div><h3>${S.user?`Hello ${esc(S.user)}`:'Settings'}</h3><p class="soft">${INFO.live?'You are trying Upario from the drive. Changes here are forgotten when you restart.':'Everything on this computer can be changed from here.'}</p></div><div class="cards">${SECTIONS.filter(([i])=>i!=='home').map(([i,t,c])=>`<button data-go="${i}">${g(c)}<b>${t}</b><small>${esc({wifi:INFO.online?(S.wifi.net==='Cable'?'Connected by cable':S.wifi.net?'Connected to '+S.wifi.net:'Connected'):'Not connected',bt:INFO.has.bt?S.bt.on?S.bt.dev.length+' connected':'Off':'Not found',display:PARTS.d.screens.length>1?PARTS.d.screens.length+' screens':'Screens, text size, night light',sound:INFO.has.sound?'Volume '+S.vol+'%':'No sound device',power:batt.none?'Sleep and power button':battText(),storage:'Space on this computer',personal:'Wallpaper, theme, colours',region:'Clock and keyboard',account:'Name and password',apps:'What opens at start-up',updates:updateReady()?latest().version+' is available':'Security and new versions',licence:!keysOn()?'Not needed yet':licensed()?LICENCE.locked()?'Locked to this computer':'Activated':trialLeft()+' trial days left',about:'Version '+version()}[i]??PARTS.note(i))}</small></button>`).join('')}</div>`,
 wifi:()=>{const L=S.wifi.on&&INFO.has.wifi?need('wifi_scan'):null;return`<h3>Network</h3><div class="group">${opt('Internet',INFO.online?'':'Check the cable or choose a Wi-Fi network below',`<b>${INFO.online?'Connected':'Not connected'}</b>`)}${INFO.has.wifi?opt('Wi-Fi','',sw('wifi.on','Wi-Fi')):opt('Wi-Fi','No Wi-Fi adapter was found on this computer','<span></span>')}${opt('Airplane mode','Turns off Wi-Fi and Bluetooth',sw('air','Airplane mode'))}${opt('Faster uploads','Uses BBR, which holds its speed better on long or lossy connections',machineSwitch('boost',need('about')?.boost,'Faster uploads'))}</div>
  ${S.wifi.on&&INFO.has.wifi?`<div class="net-list"><div class="row" style="justify-content:space-between"><h4>Networks nearby</h4><button class="btn" data-scan ${busy.wifi_scan?'disabled':''}>${busy.wifi_scan?'Looking':'Look again'}</button></div>${wait?spin(esc(wait)):''}${Array.isArray(L)?L.map((n,i)=>`<div class="opt"><b>${esc(n.name)}</b><span class="row">${n.on?'<button class="btn" data-nleave>Disconnect</button>':`<button class="btn" data-njoin="${i}">Connect</button>`}${n.known?`<button class="btn" data-nforget="${i}">Forget</button>`:''}</span><p>${n.on?'Connected. ':''}${bars(n.signal)} signal, ${n.lock?'password needed':'open network'}</p></div>${asking===n.name?`<form class="row" id="njoin" style="padding-bottom:12px"><input class="field" id="npass" type="password" autocomplete="off" minlength="8" aria-label="Password for ${esc(n.name)}" placeholder="Network password" style="flex:1 1 160px;width:auto"><button class="btn p">Join</button></form>`:''}`).join('')||'<p class="soft">No networks found.</p>':spin(L?.error||'Looking for networks')}</div>`:''}<div class="row"><button class="btn" data-run="nm-connection-editor.desktop">Advanced connections</button></div>`},
 bt:()=>`<h3>Bluetooth</h3>${INFO.has.bt?`<div class="group">${opt('Bluetooth',wait,sw('bt.on','Bluetooth'))}</div>${S.bt.on?`<div><h4>Your devices</h4>${(need('bluetooth',true)?.dev||[]).map(d=>opt(esc(d.name),d.on?'Connected':'',`<button class="btn" data-link="${esc(d.id)}" data-on="${d.on?'':1}">${d.on?'Disconnect':'Connect'}</button>`)).join('')||'<p class="soft">Nothing paired yet.</p>'}</div><div class="row"><button class="btn p" data-run="blueman-manager.desktop">Pair a new device</button></div>`:''}`:'<p>No Bluetooth adapter was found on this computer.</p>'}`,
 storage:()=>{const d=need('storage');if(!d)return`<h3>Storage</h3>${spin('Measuring')}`;if(d.error)return sorry('storage','Storage',d.error);for(const f of d.folders)if(f.size==null)Object.assign(f,{slow:true,size:0});const C=['#4d7fa8','#b5542f','#2f7d5a','#a83c5e','#7b478e'];return`<h3>Storage</h3><p>${gb(d.free)} free of ${gb(d.total)}.${d.live?' This is temporary space in memory while you try Upario.':''}</p><div class="use">${d.folders.map((f,i)=>`<i style="width:${f.size/d.total*100}%;background:${C[i%5]}"></i>`).join('')}<i style="width:${Math.max(0,d.used-d.folders.reduce((a,f)=>a+f.size,0))/d.total*100}%;background:var(--soft)"></i></div><div class="legend">${d.folders.map((f,i)=>`<span style="--k:${C[i%5]}">${esc(f.name)}, ${f.slow?'too large to measure quickly':gb(f.size)}</span>`).join('')}<span style="--k:var(--soft)">System and programs, ${gb(Math.max(0,d.used-d.folders.reduce((a,f)=>a+f.size,0)))}</span></div><div>${d.folders.map((f,i)=>opt(esc(f.name),'',`<button class="btn" data-folder="${i}">Open</button>`)).join('')}</div><div class="row"><button class="btn" data-again="storage">Measure again</button></div>`},
 region:()=>{const r=need('region');if(!r)return`<h3>Time and region</h3>${spin('Loading')}`;if(r.error)return sorry('region','Time and region',r.error);return`<h3>Time and region</h3><div class="nums"><div><b>${clock()}</b>${new Date().toLocaleDateString([],{dateStyle:'full'})}</div></div><label><span class="lab">Time zone</span><select class="field" id="tz">${(r.zones||[]).map(z=>`<option ${z===r.tz?'selected':''}>${esc(z)}</option>`).join('')}</select></label><label><span class="lab">Keyboard for this session</span><select class="field" id="kb">${[['us','English, US'],['gb','English, UK'],['ca','Canadian'],['de','German'],['fr','French'],['es','Spanish'],['latam','Spanish, Latin America'],['it','Italian'],['pt','Portuguese'],['br','Portuguese, Brazil'],['pl','Polish'],['se','Swedish'],['no','Norwegian'],['dk','Danish'],['fi','Finnish'],['tr','Turkish'],['ru','Russian'],['ua','Ukrainian']].map(([v,t])=>`<option value="${v}" ${v===(S.kbd||r.kbd.split(',')[0])?'selected':''}>${t}</option>`).join('')}</select></label><div class="group">${opt('24-hour clock','',sw('h24','24-hour clock'))}</div>`},
 apps:()=>`<h3>Apps</h3><p class="soft">Choose which Upario apps open when you sign in.</p><div class="group">${appList().filter(k=>k!=='setup').map(k=>opt(APPS[k].t,APPS[k].d||'',`<button class="switch" role="switch" data-start="${k}" aria-checked="${S.start.includes(k)}" aria-label="Open ${APPS[k].t} when you sign in"></button>`)).join('')}</div><div class="row"><button class="btn" data-app="store">Add or remove apps</button><button class="btn" data-run="xfce4-mime-settings.desktop">Default programs</button></div>`,
 updates:()=>{const r=latest(),p=UP.list;return`<div><h3>Updates</h3><p class="soft">Upario ${esc(version())}.${UP.at?' Last checked '+clock(UP.at)+'.':''}</p></div>
  ${INFO.live?'<p>Updates work once Upario is installed.</p>':`<div class="box"><h4>System and security</h4>${UP.run==='upgrade'?prog():UP.run==='check'?spin('Checking'):!p?'<p>Security fixes for the system and its programs are installed by themselves every day. You can also check now.</p>':p.length?`<p>${p.length} ${p.length===1?'update is':'updates are'} ready${p.some(x=>x.safe)?', including security fixes':''}.</p><div class="row"><button class="btn p" data-sysup="upgrade">Install now</button></div>`:"<p>You're up to date.</p>"}</div>
  <div class="box"><h4>${r?`Upario ${esc(r.version)}: ${esc(r.title)}`:'New versions of Upario'}</h4>${UP.run==='release'?prog():r?`${r.notes?.length?`<ul>${r.notes.map(n=>`<li>${esc(n)}</li>`).join('')}</ul>`:''}${UP.got===r.version?'':licensed()||trialLeft()>0?`<div class="row"><button class="btn p" data-sysup="release">Install</button></div>`:'<p>Enter a licence key to install new versions. Security fixes keep coming either way.</p><div class="row"><button class="btn p" data-go="licence">Enter key</button></div>'}`:`<p>${INFO.ready?'You have the newest version.':'The maker of Upario has not switched this on yet. New versions will appear here.'}</p>`}</div>
  ${UP.msg?`<p class="msg ${UP.bad?'bad':''}" role="status">${esc(UP.msg)}</p>`:''}${INFO.live?'':`<div class="group">${opt('Tell me about new versions','Security fixes always install by themselves',sw('auto','Tell me about new versions'))}</div>`}<div class="row"><button class="btn" data-sysup="check" ${UP.run?'disabled':''}>Check for updates</button>${UP.restart?'<button class="btn p" data-pw="boot">Restart</button>':''}</div>`}`},
 about:()=>{const a=need('about')||{};return`<h3>About this computer</h3><dl><dt>System</dt><dd>Upario ${esc(version())}</dd><dt>Built on</dt><dd>${esc(a.base||'')}</dd><dt>Computer</dt><dd>${esc(a.model||'')}</dd><dt>Processor</dt><dd>${esc(a.cpu||'')}, ${a.cores||''} cores</dd><dt>Memory</dt><dd>${a.mem||''} GB</dd><dt>Screen</dt><dd>${screen.width} by ${screen.height}</dd><dt>Kernel</dt><dd>Linux ${esc(a.kernel||'')}</dd></dl><p class="soft">Upario is built from Debian and other open-source software. Their licences are in /usr/share/doc. Upario is not affiliated with Debian, Mozilla or Microsoft.</p>${INFO.live?'<div class="row"><button class="btn p" data-app="setup">Install Upario</button></div>':''}`}});
/* Appearance: day or night is chosen here, and a wallpaper can be any picture on the computer. */
/* Day and night by the clock. */
const byClock=()=>(h=>h<7||h>=19?'dark':'light')(new Date().getHours()),sunny=()=>{if(S.sun&&S.theme!==byClock()){S.theme=byClock();save();look();redraw('settings')}};
{const s=setting;setting=(p,v)=>{if(p==='theme'){S.sun=v==='sun';if(S.sun)v=byClock()}s(p,v)}}
{const P=VIEWS.personal,all=()=>{const t=S.theme;if(S.sun)S.theme='sun';try{return P()}finally{S.theme=t}};VIEWS.personal=()=>all().replace(/<button data-k="theme" data-v=""[^>]*>.*?<\/button>/,'').replace(/(data-v="dark"[^>]*>Night<\/button>)/,`$1<button data-k="theme" data-v="sun" aria-pressed="${!!S.sun}">Follows the sun</button>`).replace(/<div class="row"><button class="btn" data-app="identity">.*?<\/div>/,'<div class="row"><label class="btn" for="wallpick">Use your own picture</label><input type="file" id="wallpick" accept="image/*" hidden></div>')}
{const d=APPS.settings.draw;APPS.settings.draw=(b,w)=>{d(b,w);const c=b.onclick,doc=b.ownerDocument;
  b.querySelectorAll('[data-slide]').forEach(r=>{r.oninput=()=>{const v=+r.value;S[r.dataset.slide==='volume'?'vol':'bright']=v;slide(r.dataset.slide,v)};if(r.dataset.slide==='volume')r.onchange=()=>tone(660)});
  const j=$('#njoin',b);if(j){$('#npass',b).focus();j.onsubmit=async e=>{e.preventDefault();const p=$('#npass',b).value,n=asking;if(p.length<8)return;asking='';if(await act('Joining '+n,'wifi_join',n,p))toast('Connected to '+n);delete DATA.wifi_scan;redraw('settings')}}
  const o=$('#wallpick',b);if(o)o.onchange=async()=>{const f=o.files[0];if(!f)return;try{await ownPaper('wall','Your picture',f)}catch(e){toast('That picture could not be used',e?.message||'Try a JPG or PNG.')}};
  const z=$('#tz',b);if(z)z.onchange=async()=>{await act('','set_zone',z.value);delete DATA.region;redraw('settings');statusBar()};
  const k=$('#kb',b);if(k)k.onchange=()=>{S.kbd=k.value;save();ask('set_keyboard',k.value)};
  const f=$('#passf',b);if(f)f.onsubmit=async e=>{e.preventDefault();const x=$('#pw1',b).value;if(x!==$('#pw2',b).value)return toast('The passwords are different','Type the same one twice.');if(await call('password',x).catch(q=>{toast('Password not changed',q.message);return null})){f.reset();toast('Password changed')}};
  b.onclick=async e=>{const t=e.target.closest('button'),q=t?.dataset;if(!q)return;
    if(q.run)return void ask('launch',q.run);if('scan'in q){delete DATA.wifi_scan;return redraw('settings')}
    if(q.njoin){const n=DATA.wifi_scan[q.njoin];if(n.lock&&!n.known){asking=n.name;return redraw('settings')}if(await act('Joining '+n.name,'wifi_join',n.name))toast('Connected to '+n.name);delete DATA.wifi_scan;return redraw('settings')}
    if('nleave'in q){await act('Disconnecting','wifi_leave');delete DATA.wifi_scan;return redraw('settings')}
    if(q.nforget){await act('','wifi_forget',DATA.wifi_scan[q.nforget].name);delete DATA.wifi_scan;return redraw('settings')}
    if(q.link){await act('Working','bt_link',q.link,!!q.on);delete DATA.bluetooth;return redraw('settings')}
    if(q.sys==='boost'){await act('','helper','boost',DATA.about?.boost?'off':'on');delete DATA.about;return redraw('settings')}
    if(q.folder)return void ask('open',DATA.storage.folders[q.folder].path);if(q.again){delete DATA[q.again];return redraw('settings')}
    if(q.pw)return({lock,boot,off:powerOff,sleep:()=>ask('power','suspend')})[q.pw]();
    if(q.sysup)return system(q.sysup);
    if(q.go==='wifi')delete DATA.wifi_scan;if(q.go==='bt')delete DATA.bluetooth;c(e)}}}

/* ---------- the account: a real PIN and password, and what the sign-in screen may show ---------- */
Object.assign(PINS,{has:()=>need('sign')?.pin||0,note:'',set:async v=>{await call('pin',v);delete DATA.sign},drop:async()=>{await call('pin','');delete DATA.sign},
 after:()=>INFO.live?'':`<form id="passf" class="stack2"><div><h4>Password</h4><p class="soft">You need it to install software and change the system. You are asked for the old one first.</p></div><div class="half"><label><span class="lab">New password</span><input class="field" id="pw1" type="password" autocomplete="new-password" minlength="8" required></label><label><span class="lab">Same password again</span><input class="field" id="pw2" type="password" autocomplete="new-password" minlength="8" required></label></div><div class="row"><button class="btn">Change password</button></div></form>`});
{const a=VIEWS.account;VIEWS.account=()=>INFO.live?'<h3>Account</h3><p>You choose your name, password and picture when Upario is installed.</p>':a()}
/* The sign-in screen runs before anybody is signed in, so it is told beforehand. */
let toldMe='';
const tellMe=async face=>{if(INFO.live)return;const me={name:S.user,colour:hue(),h24:!!S.h24,next:S.show?coming(5).map(e=>({x:e.x,at:e.at/1000})):[]},t=JSON.stringify(me);if(t!==toldMe){toldMe=t;await call('me',me).catch(()=>{toldMe=''})}if(face)await call('face',await pixels(S.face)).catch(e=>toast('The sign-in screen did not get your picture',e.message))};
const pixels=async src=>{if(!src)return'';const i=new Image;i.src=src;await i.decode();const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.drawImage(i,0,0,256,256);const d=x.getImageData(0,0,256,256).data;let s='';for(let n=0;n<d.length;n+=32768)s+=String.fromCharCode(...d.subarray(n,n+32768));return btoa(s)};
FACES.changed=()=>tellMe(true);setInterval(tellMe,60000);
{const l=lock;lock=async()=>{await tellMe();l()}}

/* ---------- updates and licence ---------- */
const UP={list:null,run:'',pct:0,text:'',msg:'',bad:false,at:null,restart:false};
const prog=()=>`<div class="bar"><i data-pct style="width:${UP.pct}%"></i></div><p class="soft" data-ptext>${esc(UP.text||'Starting')}</p>`;
const channel=async()=>{if(!INFO.ready)return;const f=await call('channel_file','updates.json');cloud.releases=(f.releases||[]).filter(r=>/^\d+(\.\d+){1,2}$/.test(r.version));cloud.store={...cloud.store,...f.store}};
const system=async what=>{if(UP.run)return;Object.assign(UP,{run:what,pct:0,text:'',msg:'',bad:false});redraw('settings');
  try{if(what==='check'){UP.list=(await call('check')).pending;await channel();UP.at=new Date()}
    if(what==='upgrade'){const r=await call('helper','upgrade');UP.list=[];UP.restart=r.restart;UP.msg=r.restart?'Installed. Restart to finish.':'Installed.'}
    if(what==='release'){const v=latest().version;await call('helper','release',v);UP.restart=true;UP.got=v;UP.msg=`Upario ${v} is installed. Restart to start using it.`}}
  catch(e){UP.msg=e.message;UP.bad=true}finally{UP.run='';changed()}};
checkUpdates=()=>system('check');
version=()=>INFO.version;gate=()=>{};offer=()=>{};
/* The licence service writes down one trial for each computer. Until it was reached for the first time, the days count from the first start. */
trialLeft=()=>{const t=LICENCE.trial;return !keysOn()?Infinity:Math.max(0,Math.ceil(t?(t.ends-Math.max(Date.now(),t.at))/864e5:S.first/864e5+(+cloud.store.trial||0)-Date.now()/864e5))};
{const link=shopLink;shopLink=()=>cloud.store.url?link():''}
findKey=async()=>null;watchKey=()=>{};
activate=async raw=>{const k=tidy(raw);if(k.length!==25)return`A key has 25 characters. That one has ${k.length}.`;if(!goodKey(k))return'That key has a typing mistake somewhere. Check each group and try again.';
  try{LICENCE.take(await call('activate',k))}catch(e){return e.message}save();changed();toast('Upario is activated','Thank you for buying a licence.');return''};
connect=()=>begin().catch(e=>{console.error('start: '+e.message);toast('Part of the desktop did not start',e.message)});
const begin=async()=>{cloud.mode='live';cloud.owner=false;
  const [a,l,p]=await Promise.all([call('about'),call('licence'),call('programs')]);DATA.about=a;S.user||=a.user||'';INFO.version=a.version;INFO.live=a.live;INFO.ready=l.ready;LICENCE.take(l);programs=p;recount().catch(()=>{});
  /* What was chosen in the setup, on the very first start. */
  const f=S.met||INFO.live?null:await call('first').catch(()=>null);if(f){const {theme,...o}=f;Object.assign(S,o);S.sun=theme==='sun';if(theme)S.theme=S.sun?byClock():theme}
  sunny();desktop();look();warm();await pull();setInterval(sunny,60000);PARTS.begin();GUARD.begin();setInterval(pull,10000);save();
  S.start.filter(usable).forEach(k=>openApp(k));if(S.kbd)call('set_keyboard',S.kbd);
  if(f){S.met=true;save();openApp('share');toast(`Welcome, ${f.user.split(' ')[0]}`,'Everything is ready. If you like, add your phone now.')}
  if(!S.met){S.met=true;save();toast(INFO.live?'Welcome to Upario':'Upario is ready',INFO.live?'Look around freely. Your disk is not touched unless you choose Install.':'Press the Windows key to open the launcher.',INFO.live?'Install':'',INFO.live?()=>openApp('setup'):undefined)}
  if(S.moved){delete S.moved;save();toast('The taskbar is at the bottom now','Settings can put it back at the left edge.','Settings',()=>openApp('settings','personal'))}
  const news2=async()=>{if(!INFO.ready||!INFO.online||INFO.live)return;try{await channel();const had=licensed();await call('recheck',keysOn()?S.first:0).then(LICENCE.take,()=>{});changed();if(had&&!licensed())toast('Your licence key stopped working here','Settings says why.','See',()=>openApp('settings','licence'));const r=latest();if(r&&S.auto&&S.told!==r.version){S.told=r.version;save();toast(`Upario ${r.version} is available`,r.title,'See update',()=>openApp('settings','updates'))}}catch{}};
  setTimeout(news2,20000);setInterval(news2,6*36e5)};

/* ---------- App Depot: real programs, installed and removed by /usr/lib/updraft/helper ---------- */
const showPct=(id,o)=>{const b=wins.get(id)?.body,i=b&&$('[data-pct]',b);if(i){i.style.width=o.pct+'%';$('[data-ptext]',b).textContent=o.text||'Starting'}};
const onProgress=m=>{const shop=m.op==='install'||m.op==='remove',o=shop?SHOP:UP;o.pct=m.pct;o.text=m.text;showPct(shop?'store':'settings',o)};
let have=new Set();
const recount=async()=>{have=new Set(await call('installed'));SHOP.top=INFO.live?'<p class="soft">You are trying Upario from the drive. Programs by other makers use up memory here and are gone after a restart.</p>':'';SHOP.ready=true};
SHOP.ready=false;SHOP.has=p=>have.has(p.id);SHOP.shown=p=>!!p.app&&there(p.app);SHOP.open=p=>openApp(p.app);
{const d=APPS.store.draw;let asked=false;APPS.store.draw=(b,w)=>{d(b,w);if(!SHOP.ready&&!asked){asked=true;recount().then(()=>redraw('store'),e=>{asked=false;toast('App Depot did not open',e.message)})}}}
const nap=t=>new Promise(r=>setTimeout(r,t));
const change=async(p,add)=>{if(SHOP.busy)return toast('One at a time','Wait until the other program is finished.');if(add&&!INFO.online)return toast('You are offline','Connect to the internet to add programs.');
  Object.assign(SHOP,{busy:'g:'+p.id,pct:0,text:''});redraw('store');
  if(add&&p.flat&&!PROGRAMS.some(q=>q.flat&&have.has(q.id)))toast('Getting '+p.t,'The first program from Flathub brings shared parts of 1 GB or more. The next ones are smaller.');
  try{await call('helper',add?'install':'remove',p.id)}catch(x){SHOP.busy='';redraw('store');return toast(p.t+(add?' was not added':' was not removed'),x.message)}
  if(!add)S.icons=S.icons.filter(k=>k!==p.app);
  // The menu entry can arrive a moment after the program. Look for it rather than wait to be told.
  for(let i=0;i<20;i++){stocked(await call('programs'));if(!p.app||there(p.app)===add)break;await nap(250)}
  await recount().catch(()=>{});SHOP.busy='';if(!add||!SHOP.shown(p)){refresh();return toast(p.t+(add?' added':' removed'),add?p.note||'It works in the background.':'You can add it again at any time.')}
  S.icons=[...S.icons.filter(k=>k!==p.app),p.app];if(!S.fresh.includes(p.app))S.fresh.push(p.app);refresh();toast(p.t+' added','It is on your desktop and in the launcher.','Open',()=>openApp(p.app))};
SHOP.add=p=>change(p,true);SHOP.drop=p=>change(p,false);

/* ---------- Activity ---------- */
APPS.activity.draw=(b,w)=>{const own=[...wins.values()].filter(x=>x.id!=='activity'),l=[...own.map(x=>[APPS[x.id].t,x.min,'o:'+x.id]),...native.map(x=>[x.name,x.min,'n:'+x.xid])];
  b.innerHTML=`<div class="pad"><div class="nums"><div><b data-c>–</b>processor</div><div><b data-m>–</b><span data-of>memory</span></div><div><b data-u>–</b>running</div></div><table class="act"><thead><tr><th>Window</th><th>State</th><th></th></tr></thead><tbody>${l.map(([n,m,i])=>`<tr><td><b>${esc(n)}</b></td><td>${m?'Hidden':'Showing'}</td><td><button class="btn" data-end="${i}">Close</button></td></tr>`).join('')||'<tr><td class="soft">Nothing else is open.</td></tr>'}</tbody></table></div>`;
  const run=async()=>{const a=await call('activity').catch(()=>null);if(!a||!b.isConnected||!$('[data-c]',b))return;$('[data-c]',b).textContent=a.cpu+'%';$('[data-m]',b).textContent=a.used.toFixed(1)+' GB';$('[data-of]',b).textContent=`of ${a.mem.toFixed(1)} GB memory`;$('[data-u]',b).textContent=mmss(a.up*1000)};run();const t=setInterval(run,2000);w.off=()=>clearInterval(t);
  b.onclick=e=>{const i=e.target.closest('[data-end]')?.dataset.end;if(!i)return;i[0]==='o'?shut(i.slice(2)):call('window',i.slice(2),'close')}};
