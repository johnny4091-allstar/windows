/* This computer's own parts, found by hardware.py, in the pages that parts.js draws. */
Object.assign(PARTS,{real:true,printers:null,d:{kind:'desktop',live:false,model:'',cpu:'',cores:0,mem:0,keys:true,kbd:null,pad:false,mouse:[],joy:[],touch:false,pen:false,folds:false,turn:false,light:false,bright:false,lid:false,bt:false,wifi:'',lan:[],card:null,usb:[],screens:[],gpu:[],cams:[],finger:null,batt:null,disks:[],temp:null,fan:null,dead:[],modes:[],
  sound:{outs:[],ins:[],jack:false,plug:false,mic:null},now:{pad:true,tap:true,natural:false,typing:true,mouseoff:false,speed:50,left:false,kl:0,klidle:true,touch:true,osk:true,turn:true,tablet:false,autob:false,btn:'ask',rest:'0',cam:true,lid:'',limit:false,mode:'',scr:'',fplock:false,fpask:false}}});
{
const P=PARTS,button=(label,data)=>`<button class="btn" ${data}>${label}</button>`,line=(...b)=>`<div class="row">${b.join('')}</div>`;
P.more={pc:()=>{const f=P.fetch;return P.d.lacks?.length?`<div class="box hwneed hwlacks"><h4>This version is still getting some parts</h4>${f?.busy?`<div class="bar"><i data-pct style="width:${f.pct}%"></i></div><p class="soft" data-ptext>${esc(f.text||'Starting')}</p>`:'<p>They arrive by themselves when you are online. Until then, printing and the camera test can be missing.</p><button class="btn p" data-hw="fetch">Get them now</button>'}${f?.msg?`<p class="msg bad">${esc(f.msg)}</p>`:''}</div>`:''},display:()=>line(button('Resolution and position','data-run="xfce-display-settings.desktop"')),sound:()=>INFO.has.sound?line(button('Volume of each program','data-run="org.pulseaudio.pavucontrol.desktop"')):'',
 power:()=>line(button('Sleep','data-pw="sleep"'),button('Restart','data-pw="boot"'),button('Shut down','data-pw="off"')),touch:()=>there('onboard.desktop')?line(button('Show the keyboard now','data-hw="board"')):'',
 input:()=>there('onboard.desktop')?`<div class="group">${opt('Keyboard on the screen','Type with the mouse or a finger, in every program',button('Show or hide','data-hw="board"'))}</div>`:'',
 print:()=>there('system-config-printer.desktop')?line(button('Older printers','data-run="system-config-printer.desktop"')):'<p class="soft">Printers from before about 2012 can need a driver. App Depot has them, under Printers.</p>'};

/* ---------- reading the computer ---------- */
let turn=0,known=false;
const read=async(fresh=false)=>{const mine=++turn,d=await call('parts',fresh).catch(e=>{console.error('parts: '+e.message);return null});if(!d||mine!==turn)return;const was=P.d;P.d=d;S.saver=d.now.mode==='save';if(known)tellNew(was,d);known=true;board();P.changed();return d};
/* The keyboard on the screen. While the computer is used as a tablet it comes up when a text box is pressed.
   Everybody can also open it, from the menu, Settings or the taskbar. Then it stays until it is closed. */
let how='off',hand=false;
const board=(again=false)=>{const n=P.d.now,want=hand?'stay':P.d.touch&&n.osk&&(n.tablet||!P.d.keys)?'auto':'off',on=want!=='off'||P.d.touch&&n.osk&&there('onboard.desktop');
 document.body.classList.toggle('typing',want!=='off');if(P.board!==on){P.board=on;statusBar()}
 if(want===how&&!again)return;how=want;return call('keyboard',want).catch(e=>{if(!hand)return;hand=false;toast('The keyboard did not open',e.message);board()})};
let moving=null; // on a slow computer it takes a moment, and a second press must not close it again
const keysUp=on=>moving??=(async()=>{hand=on??!await call('keyboard','look').catch(()=>false);return board(true)})().finally(()=>{moving=null});
{const o=openApp;openApp=(id,arg)=>id==='osk'||id==='onboard.desktop'?(hide(),seen('osk'),keysUp(true)):o(id,arg)}
{const p=$('#pill'),c=p.onclick;p.onclick=e=>{if(!e.target.closest('[data-board]'))return c(e);hide();keysUp()}}
const fresh=(a,b)=>b.filter(x=>!a.includes(x));
const tellNew=(a,b)=>{for(const m of fresh(a.mouse,b.mouse))toast('Mouse is ready',b.pad&&b.now.mouseoff?'The touchpad is off until you unplug it.':m,'Settings',()=>openApp('settings','input'));
 if(b.pad&&b.now.mouseoff&&a.mouse.length&&!b.mouse.length)toast('Mouse unplugged','The touchpad is on again.');
 for(const j of fresh(a.joy,b.joy))toast('Game controller is ready',j,'Games',()=>openApp('games'));
 const ids=x=>x.screens.map(s=>s.key);if(fresh(ids(a),ids(b)).length&&b.screens.length>1){P.choose();shape();call('focus',true)}else if(fresh(ids(b),ids(a)).length&&a.screens.length>1){hide();toast('Screen unplugged','Your windows moved to the other one.')}
 if(fresh(a.cams.map(c=>c.name),b.cams.map(c=>c.name)).length)toast('Camera is ready','','Try it',()=>openApp('settings','cam'))};
const later=(()=>{let t;return(ms=300)=>{clearTimeout(t);t=setTimeout(()=>read(),ms)}})();
const work=async(name,fn)=>{P.busy=name;P.changed();try{return await fn()}catch(e){toast('That did not work',e.message);return null}finally{P.busy='';P.changed()}};

/* ---------- changing it ---------- */
/* The page already shows the new choice. If the computer says no, reading it again puts the old one back. */
P.set=(k,v)=>{if(k==='fplock'||k==='fpask')return void call('finger_use',k==='fplock'?'lock':'ask',v).catch(e=>toast('That did not work',e.message)).then(()=>read());
 if(k==='kl'||k==='micv'||k==='speed')return void ask('choose',k,v);if(k==='mode')effects();if(k==='mic'&&P.at==='sound')listen(v);
 call('choose',k,v).catch(e=>toast('That did not work',e.message)).then(()=>{if(k==='tablet'||k==='osk')board();if(k==='scr'&&v!=='one')toast(...({ext:['One big desktop','Move the mouse past the edge to reach the other screen.'],same:['Both screens show the same',''],two:['Only the new screen is on','']}[v]));later(k==='scr'?900:200)})};
P.do=async k=>{const[a,i]=k.split(':'),p=P.printers?.[i];
 if(a==='look')return void work('look',()=>read(true));
 if(a==='test')return P.camera?film(false):film(true);
 if(a==='board')return keysUp();
 if(a==='finger'){const n=await work('finger',()=>call('finger',true));if(n){P.touches={n:0,of:n};P.changed()}return}
 if(a==='stop'){P.touches=null;P.changed();return void ask('finger',false)}
 if(a==='nofinger'){await work('finger',()=>call('forget_fingers'));for(const w of ['lock','ask'])await call('finger_use',w,false).catch(()=>{});return void read()}
 if(a==='printers')return seek();
 if(p&&a==='padd'){const l=await work('padd'+i,()=>call('printer_add',p.id));if(l){P.printers=l;toast('Printer added','You can print from every program.');P.changed()}}
 if(p&&a==='pdrop'){const l=await work('pdrop'+i,()=>call('printer_drop',p.id));if(l){P.printers=l;P.changed()}}
 if(p&&a==='ptest'&&await work('ptest'+i,()=>call('printer_test',p.id)))toast('Test page sent','It is on its way to '+p.name+'.');
 if(a==='fetch'){if(P.fetch?.busy)return;P.fetch={busy:true,pct:0,text:''};P.changed();try{await call('helper','parts');P.fetch=null}catch(e){P.fetch={msg:e.message}}return void read(true)}
 if(a==='driver'){if(P.driver?.busy)return;P.driver={busy:true,pct:0,text:''};P.changed();try{await call('helper','driver','nvidia');P.driver=null}catch(e){P.driver={msg:e.message}}read(true)}};
const seek=async()=>{P.printers=null;P.changed();P.printers=await call('printers').catch(()=>[]);P.changed()};

/* ---------- the camera test: one picture after the other ---------- */
let reel=0;const film=async on=>{const mine=++reel;if(P.camera||!on){P.camera=false;await call('camera','').catch(()=>{});if(!on)return P.changed()}
 const c=P.d.cams[P.which||0];if(!c?.on)return P.changed();const ok=await work('cam',()=>call('camera',c.node));if(!ok||mine!==reel)return ok&&call('camera','');P.camera=true;P.changed();let bad=0;
 const next=()=>{if(mine!==reel)return;const i=new Image;i.className='shot';i.alt='What the camera sees now';i.onload=()=>{if(mine!==reel)return;bad=0;last=i.src;const b=wins.get('settings')?.body,x=b&&$('.hwcam img',b);if(x)x.src=i.src;setTimeout(next,60)};i.onerror=()=>{if(mine===reel)++bad>8?(film(false),toast('The camera stopped','Another program may be using it.')):setTimeout(next,200)};i.src='updraft://camera/'+(++shot)};next()};
let shot=0,last='data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=';P.picture=()=>`<img src="${last}" alt="What the camera sees now">`;

/* ---------- the microphone bars ---------- */
let ear=false;const listen=on=>{on=!!(on&&P.d.sound.mic?.on);if(on!==ear){ear=on;call('level',on).catch(()=>{})}};
const level=n=>{const b=wins.get('settings')?.body;b?.querySelectorAll('.hwlvl i').forEach((x,i)=>x.classList.toggle('on',i<n*.24))};
/* Leaving a page switches off what it had switched on. */
P.opened=k=>{if(k===P.at)return;P.at=k;listen(k==='sound');if(k!=='cam'&&P.camera)film(false);if(k!=='finger'&&P.touches){P.touches=null;call('finger',false).catch(()=>{})}if(k==='print'&&!P.printers)seek();if(k==='pc')later(50)};

/* ---------- what the computer reports ---------- */
const EVENTS={parts:()=>read(),
 power:()=>{const was=batt.charging;pull().then(()=>{if(!batt.none&&was!==batt.charging)P.osd('bat',batt.charging?P.d.now.limit?'Plugged in, stops at 80%':'Plugged in':'On battery');redraw('settings')})},
 drive:m=>m.error?toast('That drive could not be opened',m.error):toast((m.name||'Drive')+' is ready',`${gb(m.size)}, ${gb(m.free)} free.`,'Open',()=>ask('open',m.path)),
 camera:m=>{P.eye=m.by==='Upario'?'Settings':m.by;P.changed()},
 sound:m=>{const was=P.d.sound;P.d.sound=m.sound;if(known&&was.plug!==m.sound.plug)P.osd('phones',m.sound.plug?'Sound plays in your headphones':'Sound plays from the speakers');if(P.at==='sound')listen(true);P.changed();pull()},
 level:m=>level(m.n),osd:m=>{P.key(m);if(m.what==='vol'){S.vol=m.n}if(m.what==='bright')S.bright=m.n;if(m.what==='glow')P.d.now.kl=m.n;if(/pad/.test(m.what))P.d.now.pad=m.what==='pad';if(/mic/.test(m.what)&&P.d.sound.mic)P.d.sound.mic.on=m.what==='mic';P.changed()},
 fold:m=>{P.d.now.tablet=m.on;board();look();P.changed();toast(m.on?'Tablet mode':'Laptop mode',m.on?'Buttons are bigger. Press a text box and a keyboard comes up.':'The real keyboard is back.')},
 lid:()=>later(1500),
 finger:m=>{if(!P.touches)return;if(!m.done){P.touches={n:m.n,of:Math.max(m.of,m.n+1),again:m.again};return P.changed()}P.touches=null;if(m.ok)saved();else toast('The finger was not saved','Try again, and cover the whole reader each time.');P.changed();read()},
 sleepy:()=>toast('Going to sleep in a minute','Move the mouse to stay awake.'),
 button:m=>m.what==='sleep'?ask('power','suspend'):({ask:asks,sleep:()=>ask('power','suspend'),off:()=>ask('power','poweroff')})[P.d.now.btn]()};
const saved=async()=>{for(const w of ['lock','ask'])await call('finger_use',w,true).catch(e=>console.error('finger: '+e.message));toast('Finger saved','Lock the computer to try it.','Lock',lock);read()};
const asks=()=>{if($('#sure'))return;hide();cover(`<div class="cover ask" id="sure"><div class="askbox" role="alertdialog" aria-label="Switch off?"><h2>Switch off?</h2><p>Save your work in open programs first.</p><div class="row"><button class="btn p" data-w="poweroff">Shut down</button><button class="btn" data-w="reboot">Restart</button><button class="btn" data-w="suspend">Sleep</button><button class="btn" data-w="">Cancel</button></div></div></div>`);const q=$('#sure'),end=w=>{cover('');call('focus',false);if(w)ask('power',w)};call('focus',true).then(()=>$('.btn',q)?.focus());q.onclick=e=>{const b=e.target.closest('button');if(b||e.target===q)end(b?.dataset.w)};q.onkeydown=e=>{if(e.key==='Escape')end()}};
{const f=window.fromSystem;window.fromSystem=m=>{if(m.ev==='toggle'&&m.what==='screens'){if(!$('#pick').hidden)return hide();if(P.d.screens.length>1){P.choose('Use the screens as');shape();return void call('focus',true)}return P.osd('screen','No second screen connected')}
 if(m.ev==='progress'&&/^(driver|parts)$/.test(m.op)){const q='.'+(m.op==='parts'?'hwlacks':'hwneed:not(.hwlacks)')+' ';Object.assign((m.op==='parts'?P.fetch:P.driver)||{},{pct:m.pct,text:m.text});const b=wins.get('settings')?.body,i=b&&$(q+'[data-pct]',b);if(i){i.style.width=m.pct+'%';$(q+'[data-ptext]',b).textContent=m.text||''}return}
 /* Nothing listens or films while Settings is hidden. */
 if(m.ev==='state'&&m.id==='settings'){listen(!m.min&&P.at==='sound');if(m.min&&P.camera)film(false)}
 EVENTS[m.ev]?EVENTS[m.ev](m):f(m)}}
/* After an update the new programs arrive in the background. */
const complete=()=>toast('Upario is complete','Restart once, so everything starts with the new parts.','Restart',boot);
const wait=async()=>{if(P.fetch?.busy)return void setTimeout(wait,30000);const d=await read();if(d?.lacks?.length)setTimeout(wait,30000);else if(d)complete()};
P.begin=async()=>{const d=await read();if(d?.lacks?.length)setTimeout(wait,30000)};
}
