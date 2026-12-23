/* Updates, licence keys and the owner's Control Desk.
   On claude.ai this uses the artifact's shared database, where only the owner can write.
   Opened as a plain file it falls back to this browser's storage, so everything can still be tried. */
const BUILD='0.2.0', LOCAL='updraft.cloud';
const cloud={mode:'wait',owner:false,db:null,releases:[],keys:[],store:{price:'',url:'',trial:14}};
const verNum=v=>String(v).split('.').map(n=>+n||0), newer=(a,b)=>{a=verNum(a);b=verNum(b);for(let i=0;i<3;i++)if((a[i]||0)!==(b[i]||0))return(a[i]||0)>(b[i]||0);return false};
const version=()=>S.inst.reduce((v,r)=>newer(r.version,v)?r.version:v,BUILD);
const latest=()=>cloud.releases.filter(r=>newer(r.version,version())).sort((a,b)=>newer(a.version,b.version)?-1:1)[0];
const updateReady=()=>!!latest();

/* ---------- keys ---------- */
/* 24 random characters plus one check character, so typing slips are caught before any lookup. */
const ABC='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const check=s=>ABC[[...s].reduce((n,c,i)=>(n+(i*2+1)*ABC.indexOf(c))%32,7)];
const tidy=k=>k.toUpperCase().replace(/O/g,'0').replace(/[IL]/g,'1').replace(/[^0-9A-Z]/g,'');
const pretty=k=>k.match(/.{1,5}/g)?.join('-')||'';
const makeKey=()=>{const s=[...crypto.getRandomValues(new Uint8Array(24))].map(b=>ABC[b&31]).join('');return s+check(s)};
const goodKey=k=>k.length===25&&[...k].every(c=>ABC.includes(c))&&check(k.slice(0,24))===k[24];
const digest=async k=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('updraft-licence:'+k)))].map(b=>b.toString(16).padStart(2,'0')).join('');

/* ---------- storage ---------- */
const readLocal=()=>{try{return JSON.parse(localStorage.getItem(LOCAL))||{}}catch{return{}}};
const local={load(){const d=readLocal();cloud.releases=d.releases||[];cloud.keys=d.keys||[];cloud.store={...cloud.store,...d.store}},
  save(){localStorage.setItem(LOCAL,JSON.stringify({releases:cloud.releases,keys:cloud.keys,store:cloud.store}))}};
const live=()=>cloud.mode==='live';
const later=(p,ms)=>Promise.race([p,new Promise((_,n)=>setTimeout(()=>n(new Error('timeout')),ms))]);
const findKey=async h=>{if(live()){const d=await later(cloud.db.doc('licences/'+h).get(),12000);return d.exists?d.data().status:null}return cloud.keys.find(k=>k.id===h)?.status||null};
const addRelease=async r=>{if(live())await cloud.db.doc('releases/v'+r.version.replace(/\./g,'-')).set(r);else{cloud.releases=[...cloud.releases,r];local.save();changed()}};
const dropRelease=async v=>{if(live())await cloud.db.doc('releases/v'+v.replace(/\./g,'-')).delete();else{cloud.releases=cloud.releases.filter(r=>r.version!==v);local.save();changed()}};
const addKey=async note=>{const key=makeKey(),id=await digest(key),row={key,note,status:'active',at:new Date().toISOString()};
  if(live()){await cloud.db.doc('keydesk/'+id).set(row);await cloud.db.doc('licences/'+id).set({status:'active'})}else{cloud.keys=[{id,...row},...cloud.keys];local.save();changed()}return key};
const markKey=async(id,status)=>{if(live()){await cloud.db.doc('licences/'+id).set({status});await cloud.db.doc('keydesk/'+id).update({status})}else{cloud.keys.find(k=>k.id===id).status=status;local.save();changed();recheck()}};
const saveStore=async s=>{if(live())await cloud.db.doc('store/info').set(s);else{cloud.store=s;local.save();changed()}};
const changed=()=>{rail();statusBar();redraw('settings');if(!wins.get('desk')?.body.contains(document.activeElement)||!/INPUT|TEXTAREA/.test(document.activeElement.tagName))redraw('desk')};

let told='';
const offer=()=>{const r=latest();if(!r||told===r.version||S.pauseTill>Date.now()||!online())return;told=r.version;toast(`${S.name} ${r.version} is available`,r.title,'See update',()=>openApp('settings','updates'));if(S.auto&&up.state==='idle')getUpdate()};
const connect=async()=>{
  if(!window.claude?.use){cloud.mode='local';cloud.owner=true;local.load();return ready()}
  const [db,user]=await Promise.all([window.claude.use('db'),window.claude.use('user')]);
  if(!db){cloud.mode='off';return ready()}
  cloud.db=db;cloud.mode='live';cloud.owner=(await user?.isOwner())??false;ready();
  const bad=()=>{cloud.trouble=true;changed()};
  db.collection('releases').onSnapshot(s=>{cloud.releases=s.docs.map(d=>d.data()).filter(r=>/^\d+(\.\d+){1,2}$/.test(r.version));changed();offer()},bad);
  db.doc('store/info').onSnapshot(s=>{if(s.exists){cloud.store={...cloud.store,...s.data()};changed();gate()}},bad);
  if(cloud.owner)db.collection('keydesk').onSnapshot(s=>{cloud.keys=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>a.at<b.at?1:-1);changed()},bad);
  watchKey()};
const ready=()=>{look();statusBar();changed();gate();offer();if(!live())recheck()};

/* ---------- activation ---------- */
const licensed=()=>S.lic?.status==='active';
const trialLeft=()=>Math.max(0,Math.ceil(S.first/864e5+(+cloud.store.trial||0)-Date.now()/864e5));
const activate=async raw=>{const k=tidy(raw);if(k.length!==25)return`A key has 25 characters. That one has ${k.length}.`;if(!goodKey(k))return'That key has a typing mistake somewhere. Check each group and try again.';
  if(!online())return'Connect to Wi-Fi first, so the key can be checked.';if(cloud.mode==='wait'||cloud.mode==='off')return'The licence service can\'t be reached right now. Try again in a moment.';
  let s;try{s=await findKey(await digest(k))}catch{return'The licence service did not answer. Try again in a moment.'}
  if(!s)return'That key was not issued for this system.';if(s!=='active')return'That key has been turned off. Contact the seller.';
  S.lic={id:await digest(k),tail:k.slice(-5),status:'active',at:new Date().toISOString()};save();watchKey();if($('#gate'))cover('');changed();toast(`${S.name} is activated`,'Thank you for buying a licence.');return''};
const lose=()=>{if(!licensed())return;S.lic.status='off';save();changed();toast('Your licence was turned off','Enter another key to keep using everything.','Enter key',()=>openApp('settings','licence'));gate()};
const recheck=async()=>{if(cloud.mode==='local'&&S.lic&&licensed()&&await findKey(S.lic.id)!=='active')lose()};
let unwatch;
const watchKey=()=>{unwatch?.();unwatch=null;if(live()&&S.lic)unwatch=cloud.db.doc('licences/'+S.lic.id).onSnapshot(s=>{if(!S.lic||s.metadata.fromCache)return;const on=s.exists&&s.data().status==='active';if(!on)lose();else if(!licensed()){S.lic.status='active';save();changed();if($('#gate'))cover('')}},()=>{})};
const shopLink=()=>/^https:\/\/\S+$/.test(cloud.store.url)?`<a class="btn" style="text-decoration:none;color:inherit" target="_blank" rel="noopener" href="${esc(cloud.store.url)}">Buy a key${cloud.store.price?' for '+esc(cloud.store.price):''}</a>`:`<p class="soft">${cloud.store.price?`Price: ${esc(cloud.store.price)}. `:''}The shop link has not been set yet.</p>`;
const keyForm=()=>`<form class="stack2" data-key><label><span class="lab">Licence key</span><input class="field key" name="k" autocomplete="off" spellcheck="false" autocapitalize="characters" maxlength="40" placeholder="XXXXX-XXXXX-XXXXX-XXXXX-XXXXX"></label><p class="msg bad" role="alert" hidden></p><div class="row"><button class="btn p">Activate</button>${shopLink()}</div></form>`;
const wireKey=r=>{const f=$('[data-key]',r);if(!f)return;const i=f.elements.k,m=$('.msg',f);i.oninput=()=>{if(i.selectionStart===i.value.length)i.value=pretty(i.value.toUpperCase().replace(/[^0-9A-Z]/g,'').slice(0,25))};
  f.onsubmit=async e=>{e.preventDefault();const b=$('.btn.p',f);b.disabled=true;b.textContent='Checking';const x=await activate(i.value);if(f.isConnected){b.disabled=false;b.textContent='Activate';m.hidden=!x;m.textContent=x}}};
const gate=(force)=>{if($('#gate')&&!force){if(licensed()||trialLeft()>0)cover('');return}if(!force&&(licensed()||trialLeft()>0||cloud.owner||cloud.mode==='wait'||cloud.mode==='off'||$('#over').firstChild))return;
  cover(`<div class="cover" id="gate">${lockup()}<div style="width:min(440px,100%)">${keyForm().replace('<form','<form aria-label="Activate"')}</div>${force?'<button class="btn" data-back>Close this test view</button>':''}</div>`);
  const G=$('#gate'),f=$('form',G);f.insertAdjacentHTML('afterbegin','<h2 style="font-size:26px">Your trial has ended</h2><p>Enter a licence key to carry on. Your files and settings are still here.</p>');wireKey(G);if(force)$('[data-back]',G).onclick=()=>cover('')};

/* ---------- updating ---------- */
const up={state:'idle',pct:0,msg:''};
const checkUpdates=async loud=>{if(!online()){up.msg='You are offline. Connect to Wi-Fi to check.';return redraw('settings')}up.msg='';up.checking=true;redraw('settings');
  if(live())try{const s=await later(cloud.db.collection('releases').get(),12000);cloud.releases=s.docs.map(d=>d.data()).filter(r=>/^\d+(\.\d+){1,2}$/.test(r.version))}catch{up.msg='The update service did not answer. Try again in a moment.'}else await new Promise(r=>setTimeout(r,500));
  up.checking=false;up.at=new Date();if(cloud.mode==='off')up.msg='The update service is not available in this view.';changed();if(!loud)offer()};
const getUpdate=()=>{if(up.state!=='idle'||!latest())return;up.state='get';up.pct=0;up.ver=latest().version;const t=setInterval(()=>{if(!online())return;up.pct+=7;const b=$('#uppct');if(b)b.style.width=up.pct+'%';if(up.pct>=100){clearInterval(t);up.state='ready';redraw('settings');toast(`Update ${up.ver} is downloaded`,'Restart when it suits you.','Restart now',finishUpdate)}},140);redraw('settings')};
const finishUpdate=()=>{const r=cloud.releases.find(x=>x.version===up.ver);if(!r){up.state='idle';return changed()}
  boot(`Installing ${r.version}`,()=>{S.inst.push({version:r.version,title:r.title,notes:r.notes||[],wall:r.wall||null,at:new Date().toISOString()});up.state='idle';save();look();changed();toast(`${S.name} ${r.version} is installed`,r.wall?`New wallpaper added: ${r.wall.name}`:r.title,r.wall?'Use it':'',r.wall?()=>{S.paper='rel:'+r.version;setting('paper',S.paper)}:undefined);offer()})};
const rollBack=()=>{const r=S.inst.pop();if(!r)return;if(S.paper==='rel:'+r.version)S.paper='auto';S.pauseTill=Date.now()+7*864e5;told=r.version;boot(`Going back to ${version()}`,()=>{save();look();changed();toast(`Back on ${version()}`,'Updates are paused for 7 days.')})};

/* ---------- Control Desk, owner only ---------- */
const DESK={at:'rel',msg:'',bad:false,busy:false};
APPS.desk={t:'Control Desk',w:620,h:640,d:'Release updates and issue licence keys',draw(b){
  const last=[...cloud.releases].map(r=>r.version).concat(BUILD).reduce((a,v)=>newer(v,a)?v:a),n=verNum(last),next=[n[0],n[1],(n[2]||0)+1].join('.');
  const note=live()?'Live: changes here reach every copy of this preview.':'Test mode: changes stay in this browser.';
  const rel=()=>`<form class="box" id="relf"><h4>Release an update</h4><div class="half"><label><span class="lab">Version</span><input class="field" name="version" id="rv" value="${next}"></label><label><span class="lab">Title</span><input class="field" name="title" id="rt" maxlength="60" placeholder="What's new, in a few words"></label></div>
   <label><span class="lab">Notes, one per line</span><textarea class="field" name="notes" id="rn" rows="3" maxlength="900"></textarea></label>
   <label class="row"><input type="checkbox" name="has" id="rh" style="width:20px;height:20px;accent-color:var(--a)"> <b>Include a new wallpaper</b></label>
   <div class="half" id="wallf" hidden><label><span class="lab">Wallpaper name</span><input class="field" name="wname" id="rw" maxlength="24" value="Harbour"></label><label><span class="lab">Main colour</span><input type="color" name="wa" id="ra" value="#1f4f8b"></label><label><span class="lab">Light colour</span><input type="color" name="wb" id="rb" value="#f2b36a"></label></div>
   <div class="row"><button class="btn p" ${DESK.busy?'disabled':''}>Release to everyone</button></div></form>
   <div><h4>Released</h4>${[...cloud.releases].sort((x,y)=>newer(x.version,y.version)?-1:1).map(r=>`<div class="krow"><span><b>${esc(r.version)}, ${esc(r.title)}</b><br><small class="soft">${esc(new Date(r.at).toLocaleDateString([],{dateStyle:'medium'}))}${r.wall?', with wallpaper '+esc(r.wall.name):''}</small></span><button class="btn" data-pull="${esc(r.version)}">Withdraw</button></div>`).join('')||'<p class="soft">Nothing released yet.</p>'}</div>`;
  const keys=()=>{const on=cloud.keys.filter(k=>k.status==='active').length;return`<form class="box" id="keyf"><h4>Create licence keys</h4><div class="half"><label><span class="lab">Buyer or note</span><input class="field" name="note" id="kn" maxlength="60" placeholder="Order number or name"></label><label><span class="lab">How many</span><select class="field" name="n" id="kq"><option>1</option><option>5</option><option>20</option></select></label></div><div class="row"><button class="btn p" ${DESK.busy?'disabled':''}>Create</button></div></form>
   <div><div class="row" style="justify-content:space-between"><h4>${cloud.keys.length} ${cloud.keys.length===1?'key':'keys'}, ${on} active</h4>${on?'<button class="btn" data-all>Copy active keys</button>':''}</div>${cloud.keys.map(k=>`<div class="krow ${k.status==='active'?'':'gone'}"><span><span class="key">${esc(pretty(k.key))}</span><br><small class="soft">${esc(k.note||'No note')}, ${esc(new Date(k.at).toLocaleDateString([],{dateStyle:'medium'}))}${k.status==='active'?'':', turned off'}</small></span><span class="row"><button class="btn" data-copy="${esc(k.key)}">Copy</button><button class="btn" data-flip="${esc(k.id)}">${k.status==='active'?'Turn off':'Turn on'}</button></span></div>`).join('')||'<p class="soft">No keys yet. Create one, then enter it in Settings, Licence to try it.</p>'}</div>`};
  const shop=()=>`<form class="box" id="shopf"><h4>Selling</h4><div class="half"><label><span class="lab">Price shown</span><input class="field" name="price" id="sp" maxlength="20" placeholder="$29" value="${esc(cloud.store.price)}"></label><label><span class="lab">Free trial, in days</span><input class="field" name="trial" id="st" type="number" min="0" max="365" value="${+cloud.store.trial||0}"></label></div><label><span class="lab">Checkout link</span><input class="field" name="url" id="su" type="url" placeholder="https://" value="${esc(cloud.store.url)}"></label><p class="soft">Paste a payment link from your own shop or payment provider. The Buy button appears once this is set. Sending a key after payment is done by you for now.</p><div class="row"><button class="btn p">Save</button><button type="button" class="btn" data-gate>See what expired users see</button></div></form>`;
  b.innerHTML=`<div class="pad">${seg('desk',[['Updates','rel'],['Licence keys','keys'],['Shop','shop']],DESK.at)}<p class="soft">${note}</p>${DESK.msg?`<p class="msg ${DESK.bad?'bad':''}" role="status">${esc(DESK.msg)}</p>`:''}${({rel,keys,shop})[DESK.at]()}</div>`;
  const say=(m,bad=false)=>{DESK.msg=m;DESK.bad=bad;DESK.busy=false;redraw('desk')},fail=()=>say('That could not be saved. Check your connection and try again.',true);
  const run=(id,fn)=>{const f=$('#'+id,b);if(f)f.onsubmit=async e=>{e.preventDefault();if(DESK.busy)return;const d=Object.fromEntries(new FormData(f));document.activeElement?.blur();try{await fn(d)}catch{fail()}}};
  $('#rh',b)?.addEventListener('change',e=>{$('#wallf',b).hidden=!e.target.checked});
  run('relf',async d=>{const v=d.version.trim(),t=d.title.trim();if(!/^\d+(\.\d+){1,2}$/.test(v))return say('Use a version like 0.3 or 0.3.1.',true);if(!newer(v,last))return say(`The version must be higher than ${last}.`,true);if(!t)return say('Give the update a title.',true);
    DESK.busy=true;await addRelease({version:v,title:t,notes:d.notes.split('\n').map(x=>x.trim()).filter(Boolean).slice(0,12),wall:d.has?{name:d.wname.trim()||'New',a:hex(d.wa),b:hex(d.wb)}:null,at:new Date().toISOString()});say(`Released ${v}. Every open copy is being told now.`);if(!live())offer()});
  run('keyf',async d=>{DESK.busy=true;const q=+d.n;for(let i=0;i<q;i++)await addKey(d.note.trim());say(q===1?'Key created.':q+' keys created.')});
  run('shopf',async d=>{const u=d.url.trim();if(u&&!/^https:\/\//.test(u))return say('The checkout link must start with https://',true);await saveStore({price:d.price.trim(),url:u,trial:Math.max(0,Math.min(365,Math.round(+d.trial)||0))});say('Saved.')});
  const copy=async(t,x,m)=>{try{await navigator.clipboard.writeText(t);x.textContent='Copied'}catch{say('Copying was blocked. Select the key and copy it by hand.',true)}};
  b.onclick=async e=>{const x=e.target.closest('button'),d=x?.dataset;if(!d)return;if(d.k){DESK.at=d.v;DESK.msg='';return redraw('desk')}if(d.copy)return copy(pretty(d.copy),x);if('all'in d)return copy(cloud.keys.filter(k=>k.status==='active').map(k=>pretty(k.key)).join('\n'),x);if('gate'in d)return gate(true);
    try{if(d.flip){const k=cloud.keys.find(k=>k.id===d.flip);await markKey(k.id,k.status==='active'?'off':'active')}if(d.pull){if(!d.sure){d.sure=1;x.textContent='Press again to withdraw';return}await dropRelease(d.pull)}}catch{fail()}}}};
