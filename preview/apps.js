/* Everyday apps: Lift, Files, Notes, Pictures, Music, Sketch, Calendar, Clock, Calculator, Terminal, Identity, App Depot, Activity. */
/* ---------- upload model ---------- */
const one=()=>{const{cap,rtt,loss}=S.line,p=loss/100,r=rtt/1000,seg=Math.max(Math.sqrt(1.5/p),1.054*(r/p)**.75);return Math.min(cap*.95,seg*11680/r/1e6)};
const six=()=>Math.min(S.line.cap*.95,one()*6);
const rate=()=>online()&&S.queue.some(q=>q.done<q.size&&!q.hold)?(S.boost?six():one()):0;
const left=s=>s<60?Math.ceil(s)+' s left':s<3600?Math.ceil(s/60)+' min left':(s/3600).toFixed(1)+' h left';
const send=(name,kind,sz)=>{S.queue.push({id:Date.now()+Math.random(),name,kind,size:Math.max(sz,.01),done:0});save();redraw('lift')};
let last=performance.now();
const tick=()=>{const n=performance.now(),dt=Math.min((n-last)/1000,5);last=n;let mb=rate()/8*dt;
  for(const q of S.queue)if(!q.hold&&q.done<q.size&&mb>0){const d=Math.min(mb,q.size-q.done);q.done+=d;mb-=d}
  showQueue();statusBar()};
const showQueue=()=>{const b=wins.get('lift')?.body;if(!b)return;const r=rate();$('#rate',b).textContent=r.toFixed(1);let wait=0,first=true;
  for(const q of S.queue){const el=b.querySelector(`[data-q="${q.id}"]`);if(!el)continue;const pc=q.done/q.size*100;$('i',el).style.width=pc+'%';
    const rem=(q.size-q.done)*8;let t;if(q.done>=q.size)t='Sent, '+size(q.size);else if(q.hold)t=`Paused at ${size(q.done)||'0 MB'} of ${size(q.size)}`;else{wait+=rem;t=first?`${size(q.done)||'0 MB'} of ${size(q.size)}, ${r?left(wait/r):'waiting'}`:`Next, ${size(q.size)}`;first=false}
    $('small',el).textContent=t;const h=$('[data-hold]',el);if(h){h.hidden=q.done>=q.size;h.textContent=q.hold?'Resume':'Pause'}}
  $('#eta',b).textContent=r?'All done in '+left(wait/r).replace(' left',''):online()?'Nothing sending':'Waiting for Wi-Fi'};
const compare=b=>{const a=one(),c=six(),cap=S.line.cap,x=c/a;
  $('#cmp',b).innerHTML=[['Ordinary single upload',a,'dim'],['Lift, 6 streams at once',c,'']].map(([t,v,k])=>`<div class="${k}"><span>${t}</span><span>${v.toFixed(1)} Mbps</span><span class="bar"><i style="width:${v/cap*100}%"></i></span></div>`).join('');
  $('#say',b).textContent=x<1.05?'No gain here. One stream already fills your plan, and no operating system can go past that limit.':`About ${x.toFixed(1)} times faster on this line. The full width of each bar is your plan's ${cap} Mbps, which nothing can exceed.`;
  $('#capv',b).textContent=cap+' Mbps'};

APPS.lift={t:'Lift',d:'Send files with several streams at once',w:520,h:680,draw(b){
  b.innerHTML=`<div class="pad"><div class="speed"><div><p class="big"><span id="rate">0</span> <small>Mbps up</small></p><p class="soft" id="eta"></p></div><div class="row"><label class="btn" for="pick">Add files</label><input type="file" id="pick" multiple hidden><button class="btn" data-clear>Clear sent</button></div></div>
  <div class="q">${S.queue.map(q=>`<div data-q="${q.id}">${icon(q)}<span><b>${esc(q.name)}</b><small class="soft"></small></span><span><button data-hold="${q.id}">Pause</button><button data-drop="${q.id}" aria-label="Remove ${esc(q.name)}">✕</button></span><span class="bar" style="grid-column:1/-1"><i></i></span></div>`).join('')||'<p class="soft">Nothing in the queue. Add files here or send them from Files.</p>'}</div>
  <div class="tune"><h3 style="font-size:21px">When is it faster?</h3><div class="cmp" id="cmp"></div><p id="say"></p>
  <label><span class="lab">Your plan's upload speed: <span id="capv"></span></span><input type="range" id="cap" min="5" max="500" step="5" value="${S.line.cap}"></label>
  <div class="two"><div><span class="lab">Distance to server</span>${seg('rtt',[['Near',15],['Far',60],['Overseas',150]],S.line.rtt)}</div><div><span class="lab">Connection quality</span>${seg('loss',[['Clean',.01],['Fair',.1],['Poor',1]],S.line.loss)}</div></div>
  <div><span class="lab">Upload mode</span>${seg('boost',[['6 streams',true],['Single',false]],S.boost)}</div>
  <p class="soft">Transfers are simulated and nothing leaves your browser. Speeds are estimates from the standard TCP CUBIC formula (RFC 9438).</p></div></div>`;
  compare(b);showQueue();
  $('#cap',b).oninput=e=>{S.line.cap=+e.target.value;compare(b);showQueue();save()};
  $('#pick',b).onchange=e=>{for(const f of e.target.files)send(f.name,/^video/.test(f.type)?'film':/^image/.test(f.type)?'image':/zip/.test(f.type)?'zip':'doc',f.size/1e6)};
  b.onclick=e=>{const t=e.target.closest('button');if(!t)return;const d=t.dataset;
   if(d.hold){const q=S.queue.find(q=>q.id==d.hold);q.hold=!q.hold;showQueue()}
   else if(d.drop){S.queue=S.queue.filter(q=>q.id!=d.drop);redraw('lift')}
   else if('clear'in d){S.queue=S.queue.filter(q=>q.done<q.size);redraw('lift')}
   else if(d.k){if(d.k==='boost')S.boost=d.v==='true';else S.line[d.k]=+d.v;const y=b.scrollTop;redraw('lift');b.scrollTop=y}
   save()}}};
APPS.notes={t:'Notes',d:'Write and keep text',w:500,h:460,draw(b,w){
  const docs=S.fs.filter(f=>f.kind==='doc'&&!binned(f));let f=docs.find(d=>d.id===w.arg)||docs[0];
  if(!f){f={id:'n'+Date.now(),name:'Untitled',kind:'doc',parent:'docs',size:.01,data:''};if(!byId('docs'))f.parent='home';S.fs.push(f);docs.push(f)}w.arg=f.id;
  b.innerHTML=`<div class="notes"><div class="tools"><select class="field" id="which" aria-label="Note">${docs.map(d=>`<option value="${d.id}" ${d===f?'selected':''}>${esc(d.name)}</option>`).join('')}</select>${w.ren?`<input class="field" id="nname" maxlength="60" aria-label="New name" value="${esc(f.name)}">`:''}<button class="btn" data-ren>${w.ren?'Done':'Rename'}</button><button class="btn" data-del>Delete</button><button class="btn p" data-add>New note</button></div><textarea id="note" aria-label="Note text"></textarea><p class="soft" style="padding:8px 18px" id="cnt"></p></div>`;
  const t=$('#note',b),c=()=>{const n=(t.value.match(/\S+/g)||[]).length;$('#cnt',b).textContent=n+(n===1?' word':' words')+', saved as you type'};t.value=f.data;c();
  t.oninput=()=>{f.data=t.value;f.size=Math.max(.001,t.value.length/1e6);c();save()};$('#which',b).onchange=e=>{w.arg=e.target.value;w.ren=false;redraw('notes')};
  const nn=$('#nname',b),named=()=>{if(!w.ren)return;f.name=nn.value.trim()||f.name;w.ren=false;save();redraw('notes');redraw('files')};if(nn){nn.focus();nn.select();nn.onkeydown=e=>{if(e.key==='Enter')named();if(e.key==='Escape'){e.stopPropagation();w.ren=false;redraw('notes')}}}
  b.onclick=e=>{const q=e.target.closest('button')?.dataset;if(!q)return;if('ren'in q){if(w.ren)return named();w.ren=true;return redraw('notes')}
   if('del'in q){const i=S.fs.indexOf(f);S.fs.splice(i,1);w.arg='';w.ren=false;save();redraw('notes');redraw('files');return toast(f.name+' is deleted','','Undo',()=>{S.fs.splice(i,0,f);save();if(wins.get('notes')){w.arg=f.id;redraw('notes')}redraw('files')})}
   if('add'in q){w.ren=false;const n=docs.length+1,i='n'+Date.now();S.fs.push({id:i,name:'Note '+n,kind:'doc',parent:byId('docs')?'docs':'home',size:.01,data:''});w.arg=i;save();redraw('notes');redraw('files');$('#note',b).focus()}}}};
APPS.identity={t:'Identity',d:'Your own name, logo and colours',w:480,h:640,draw(b){
  b.innerHTML=`<div class="ident"><div class="stage" id="stage">${lockup()}</div>
  <label><span class="lab">System name</span><input class="field" id="nm" maxlength="22" value="${esc(S.name)}"></label>
  <div><span class="lab">Logo</span><div class="row"><div class="picks">${Object.keys(MARKS).map(m=>`<button data-m="${m}" aria-label="${MARKS[m][0]}" aria-pressed="${!S.logo&&S.mark===m}">${mark(m)}</button>`).join('')}</div><label class="btn" for="up">Use your own image</label><input type="file" id="up" accept="image/*" hidden></div><p class="soft" id="err"></p></div>
  <div><span class="lab">Main colour</span><div class="picks sw">${[['Upario blue','#2b4df5'],['Deep teal','#0b6b68'],['Plum','#74386f'],['Ember','#b5431f'],['Moss','#3f6b21'],['Graphite','#3b474c']].map(([t,c])=>`<button data-c="${c}" style="background:${c}" aria-label="${t}" aria-pressed="${S.color===c}"></button>`).join('')}</div></div>
  <div><span class="lab">Icon style</span>${seg('mono',[['Full colour',false],['One colour',true]],S.mono)}</div>
  <div class="row"><button class="btn p" data-boot>Play the start-up screen</button></div></div>`;
  $('#nm',b).oninput=e=>{S.name=e.target.value.trim()||'Untitled';$('#stage',b).innerHTML=lockup();save();look()};
  $('#up',b).onchange=e=>{const f=e.target.files[0];if(!f)return;const u=URL.createObjectURL(f),i=new Image;
   i.onload=()=>{const k=Math.min(1,256/Math.max(i.width||256,i.height||256)),c=document.createElement('canvas');c.width=(i.width||256)*k;c.height=(i.height||256)*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);S.logo=c.toDataURL('image/png');URL.revokeObjectURL(u);save();look();redraw('identity')};
   i.onerror=()=>{$('#err',b).textContent='That file could not be read as an image. Try a PNG, JPG or SVG.'};i.src=u};
  b.onclick=e=>{const t=e.target.closest('button');if(!t)return;const d=t.dataset;if('boot'in d)return boot();if(d.m){S.mark=d.m;S.logo=''}if(d.c)S.color=d.c;if(d.k)S.mono=d.v==='true';save();look();const y=b.scrollTop;redraw('identity');b.scrollTop=y}}};
APPS.calc={t:'Calculator',d:'Sums with brackets',w:320,h:450,draw(b,w){
  w.s??='';const K=['C','(',')','÷','7','8','9','×','4','5','6','−','1','2','3','+','0','.','⌫','='];
  b.innerHTML=`<div class="calc"><output id="out"></output>${K.map(k=>`<button class="${k==='='?'e':/\d|\./.test(k)?'':'o'}" data-c="${k}" ${k==='⌫'?'aria-label="Delete"':k==='C'?'aria-label="Clear"':''}>${k}</button>`).join('')}</div>`;
  const show=()=>$('#out',b).textContent=w.s||'0';show();
  const key=k=>{if(w.done&&/[\d.(]/.test(k))w.s='';w.done=false;if(k==='C')w.s='';else if(k==='⌫')w.s=w.s==='Error'?'':w.s.slice(0,-1);else if(k==='='){if(w.s){w.s=sum(w.s);w.done=true}}else w.s=(w.s==='Error'?'':w.s)+k;show()};
  b.onclick=e=>{const k=e.target.closest('[data-c]')?.dataset.c;if(k)key(k)};
  b.onkeydown=e=>{const k={'*':'×','/':'÷','-':'−',Enter:'=',Backspace:'⌫',Escape:'C'}[e.key]||e.key;if(K.includes(k)){e.preventDefault();key(k)}}}};
const sum=s=>{const T=s.match(/\d+\.?\d*|\.\d+|[-+×÷−()]/g)||[];let i=0;
  const atom=()=>{const t=T[i++];if(t==='−')return-atom();if(t==='('){const v=add();if(T[i++]!==')')throw 0;return v}if(t===undefined||isNaN(t))throw 0;return+t};
  const mul=()=>{let v=atom();while(T[i]==='×'||T[i]==='÷')v=T[i++]==='×'?v*atom():v/atom();return v};
  const add=()=>{let v=mul();while(T[i]==='+'||T[i]==='−')v=T[i++]==='+'?v+mul():v-mul();return v};
  try{const v=add();if(i<T.length||!isFinite(v))throw 0;return String(+v.toPrecision(12)).replace('-','−')}catch{return'Error'}};
APPS.term={t:'Terminal',d:'Type commands',w:560,h:360,draw(b,w){
  b.innerHTML=`<div class="term"><pre id="log"></pre><label><span>~ ›</span><input id="cmd" aria-label="Command" autocomplete="off" autocapitalize="off" spellcheck="false"></label></div>`;
  const log=$('#log',b),i=$('#cmd',b),say=t=>{log.textContent+=t+'\n'};say(S.name+' preview shell. Type help.');
  const C={help:()=>'about   ls   open <app>   lift   update   date   clear\nApps: '+appList().join(', '),about:()=>`${S.name}, version ${version()}, running in your browser`,ls:()=>kids('home').map(f=>f.name+(f.kind==='folder'?'/':'')).join('   ')||'(empty)',update:()=>updateReady()?`${latest().version} is available: ${latest().title}`:'Up to date, '+version(),date:()=>new Date().toLocaleString(),lift:()=>`single stream ${one().toFixed(1)} Mbps, six streams ${six().toFixed(1)} Mbps, plan ${S.line.cap} Mbps`,clear:()=>{log.textContent='';return null},open:a=>a&&usable(a)?(openApp(a),'Opened '+APPS[a].t):'No app called '+(a||'nothing')};
  i.onkeydown=e=>{if(e.key!=='Enter')return;const[v,a]=i.value.trim().split(/\s+/);say('~ › '+i.value);i.value='';if(v){const r=Object.hasOwn(C,v)?C[v](a):`${v}: command not found`;if(r!=null)say(r)}b.scrollTop=b.scrollHeight};
  b.onclick=()=>{if(!String(getSelection()))i.focus()}}};

/* ---------- Files ---------- */
const F={at:'home',sel:'',find:'',ren:false,clip:null};
const wipe=i=>{kids(i).forEach(k=>wipe(k.id));S.fs=S.fs.filter(f=>f.id!==i)};
const emptyBin=()=>{kids('bin').forEach(k=>wipe(k.id));save()};
const uid=()=>'n'+Date.now().toString(36)+Math.floor(Math.random()*1e6).toString(36);
const inside=(id,box)=>{for(let f=byId(box);f;f=byId(f.parent))if(f.id===id)return true;return false};
const copyTo=(f,p)=>{const id=uid();S.fs.push({...f,id,parent:p,name:f.parent===p?f.name+' copy':f.name});if(f.kind==='folder')kids(f.id).filter(k=>k.id!==id).forEach(k=>copyTo(k,id))};
const shrink=(file,max,q=.82)=>new Promise((ok,no)=>{const u=typeof file==='string'?file:URL.createObjectURL(file),i=new Image;i.onload=()=>{const k=Math.min(1,max/Math.max(i.width||max,i.height||max)),c=document.createElement('canvas');c.width=Math.max(1,(i.width||max)*k);c.height=Math.max(1,(i.height||max)*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',q))};i.onerror=()=>{URL.revokeObjectURL(u);no()};i.src=u});
const bringIn=async(list,p)=>{let bare=0;for(const f of list){const t=f.type,row={id:uid(),name:f.name,kind:/^video/.test(t)?'film':/^image/.test(t)?'image':/^audio/.test(t)?'audio':/zip/.test(t)?'zip':'file',parent:p,size:f.size/1e6,data:''};
  try{if(row.kind==='image')row.data=await shrink(f,1100);else if((/^text|json/.test(t)||/\.(txt|md|csv)$/i.test(f.name))&&f.size<2e5){row.kind='doc';row.data=await f.text()}else bare++}catch{row.kind='file';bare++}
  S.fs.push(row);if(!save()){S.fs.pop();save();break}}
  redraw('files');toast(list.length===1?'File added':list.length+' files added',bare?'Only pictures and text open here. For the others, just the name and size were added.':'They stay in this browser.')};
APPS.files={t:'Files',w:720,h:520,d:'Folders, search, copy, move and the bin',go(p){Object.assign(F,{at:p,sel:'',find:'',ren:false})},draw(b){
  if(!['home','bin'].includes(F.at)&&(!byId(F.at)||binned(byId(F.at))))F.at='home';
  const f0=byId(F.at),here=F.at==='bin'?'Bin':f0?f0.name:'Home',rows=S.view==='rows';
  b.innerHTML=`<div class="files"><nav>${[['home','Home'],...['docs','dl','pics','mus','vids'].filter(i=>byId(i)&&!binned(byId(i))).map(i=>[i,byId(i).name]),['bin','Bin']].map(([i,t])=>`<button data-go="${i}" aria-current="${F.at===i}">${esc(t)}</button>`).join('')}</nav><main><div class="tools">${F.at==='home'||F.at==='bin'?'':'<button class="btn" data-up>Back</button>'}<input class="field" id="find" placeholder="Search ${esc(here)}" aria-label="Search files" value="${esc(F.find)}"><select class="field" id="sort" aria-label="Sort by" style="flex:0 1 112px">${[['name','Name'],['size','Size'],['kind','Type']].map(([v,t])=>`<option value="${v}" ${S.sort===v?'selected':''}>${t}</option>`).join('')}</select><button class="icb" data-view aria-label="${rows?'Show as icons':'Show as a list'}">${g(rows?'grid':'rows')}</button>${F.at==='bin'?`<button class="btn" data-empty ${kids('bin').length?'':'disabled'}>Empty bin</button>`:'<button class="btn" data-new>New folder</button><label class="btn" for="bring">Add</label><input type="file" id="bring" multiple hidden>'}${F.clip&&F.at!=='bin'?'<button class="btn p" data-paste>Paste</button>':''}</div><div class="list ${rows?'rows':''}"></div><div class="acts" hidden></div></main></div>`;
  const list=()=>{const q=F.find.toLowerCase(),L=(q&&F.at==='home'?S.fs.filter(f=>!binned(f)):kids(F.at)).filter(f=>f.name.toLowerCase().includes(q)).sort((x,y)=>(y.kind==='folder')-(x.kind==='folder')||(S.sort==='size'?y.size-x.size:S.sort==='kind'?x.kind.localeCompare(y.kind):0)||x.name.localeCompare(y.name));
   $('.list',b).innerHTML=L.map(f=>{const n=kids(f.id).length;return`<button data-f="${esc(f.id)}" aria-pressed="${F.sel===f.id}">${icon(f)}<span>${esc(f.name)}</span>${rows?`<small class="kd">${{folder:'Folder',doc:'Text',image:'Picture',film:'Video',audio:'Music',zip:'Archive'}[f.kind]||'File'}</small>`:''}<small>${f.kind==='folder'?n+(n===1?' item':' items'):size(f.size)}</small></button>`}).join('')||`<p class="soft" style="grid-column:1/-1;padding:12px">${q?'No matches.':'Nothing here yet.'}</p>`;
   const s=byId(F.sel),A=$('.acts',b);A.hidden=!s;
   if(s)A.innerHTML=F.ren?`<input class="field" id="ren" aria-label="New name" style="flex:1 1 160px;width:auto;height:40px" maxlength="80" value="${esc(s.name)}"><button class="btn p" data-do="ok">Save name</button>`:F.at==='bin'?'<button class="btn p" data-do="back">Put back</button><button class="btn" data-do="kill">Delete for good</button>':`<button class="btn p" data-do="open">Open</button>${s.kind==='folder'?'':'<button class="btn" data-do="send">Send with Lift</button>'}<button class="btn" data-do="ren">Rename</button><button class="btn" data-do="copy">Copy</button><button class="btn" data-do="cut">Move</button><button class="btn" data-do="bin">Move to bin</button>`;
   const r=$('#ren',b);if(r){r.focus();r.select();r.onkeydown=e=>{if(e.key==='Enter')act('ok')}}};
  const done=()=>{save();redraw('files')};
  const act=k=>{const s=byId(F.sel);if(!s)return;
   if(k==='open')return openFile(s);if(k==='send'){send(s.name,s.kind,s.size);return openApp('lift')}if(k==='ren'){F.ren=true;return list()}
   if(k==='ok'){s.name=$('#ren',b).value.trim()||s.name;F.ren=false}if(k==='copy'||k==='cut'){F.clip={id:s.id,cut:k==='cut'};toast(k==='cut'?'Ready to move':'Copied','Open a folder and press Paste.')}
   if(k==='bin'){s.was=s.parent;s.parent='bin';F.sel=''}if(k==='back'){const w=byId(s.was);s.parent=w&&!binned(w)?s.was:'home';F.sel=''}if(k==='kill'){wipe(s.id);F.sel=''}done()};
  const paste=()=>{const f=byId(F.clip.id);if(!f||binned(f))toast('That file is gone','Nothing was pasted.');else if(f.kind==='folder'&&inside(f.id,F.at))toast('A folder can\'t go inside itself','Pick a different place.');else if(F.clip.cut)f.parent=F.at;else copyTo(f,F.at);F.clip=null;done()};
  const fresh=(kind,name)=>{const id=uid();S.fs.push({id,name,kind,parent:F.at,size:kind==='folder'?0:.001,data:''});F.find='';F.sel=id;F.ren=true;done()};
  list();$('#find',b).oninput=e=>{F.find=e.target.value;F.sel='';list()};$('#sort',b).onchange=e=>{S.sort=e.target.value;save();list()};
  const br=$('#bring',b);if(br)br.onchange=()=>bringIn([...br.files],F.at);
  b.ondragover=e=>e.preventDefault();b.ondrop=e=>{e.preventDefault();if(F.at!=='bin'&&e.dataTransfer.files.length)bringIn([...e.dataTransfer.files],F.at)};
  b.onkeydown=e=>{if(e.target.matches('input,select'))return;if(e.key==='Delete')act(F.at==='bin'?'kill':'bin');if(e.key==='F2'){e.preventDefault();act('ren')}};
  b.oncontextmenu=e=>{if(e.target.closest('input'))return;e.preventDefault();e.stopPropagation();const i=e.target.closest('[data-f]')?.dataset.f;if(i){F.sel=i;F.ren=false;list();return menu(e.clientX,e.clientY,F.at==='bin'?[['Put back',()=>act('back')],['Delete for good',()=>act('kill')]]:[['Open',()=>act('open')],byId(i).kind!=='folder'&&['Send with Lift',()=>act('send')],['Rename',()=>act('ren')],['Copy',()=>act('copy')],['Move',()=>act('cut')],['Move to bin',()=>act('bin')]])}
   if(F.at!=='bin')menu(e.clientX,e.clientY,[['New folder',()=>fresh('folder','New folder')],['New note',()=>fresh('doc','New note')],F.clip&&['Paste',paste]])};
  b.onclick=e=>{const t=e.target.closest('button');if(!t)return;const d=t.dataset;
   if(d.f){const n=performance.now(),twice=F.last===d.f&&n-F.t<450&&e.detail>0;F.last=d.f;F.t=twice?0:n;if(twice&&F.at!=='bin')return openFile(byId(d.f));F.ren=false;F.sel=d.f;list();$(`[data-f="${CSS.escape(d.f)}"]`,b)?.focus();return}
   if(d.do)return act(d.do);if('new'in d)return fresh('folder','New folder');if('paste'in d)return paste();
   if(d.go)this.go(d.go);if('up'in d)this.go(f0?.parent||'home');if('view'in d)S.view=rows?'grid':'rows';if('empty'in d){emptyBin();F.sel=''}done()}}};

/* ---------- Pictures, Music, Sketch ---------- */
const paperOf=f=>f.data.startsWith('data:')?'img:'+f.id:['current','ember','midnight'].includes(f.data)?f.data:'plain';
APPS.view={t:'Pictures',w:640,h:480,d:'Look through your pictures',draw(b,w){const l=S.fs.filter(f=>f.kind==='image'&&!binned(f)),f=l.find(x=>x.id===w.arg)||l[0];
  b.innerHTML=f?`<div class="gal"><figure>${f.data.startsWith('data:')?`<img src="${esc(f.data)}" alt="${esc(f.name)}">`:scene(paperOf(f))}</figure><div class="shots">${l.map(x=>`<button data-p="${esc(x.id)}" aria-pressed="${x===f}" aria-label="${esc(x.name)}">${x.data.startsWith('data:')?`<img src="${esc(x.data)}" alt="">`:scene(paperOf(x))}</button>`).join('')}<button class="btn p" data-use>Use as wallpaper</button></div></div>`:'<p class="soft" style="padding:20px">No pictures yet. Add some in Files or draw one in Sketch.</p>';
  b.onclick=e=>{const d=e.target.closest('button')?.dataset;if(!d)return;if(d.p){w.arg=d.p;drawWin(w)}if('use'in d)setting('paper',paperOf(f))}}};
/* The tunes are generated note by note from a scale and a seed, so nothing is a recording. */
const SONGS=[['Slow Rise',76,[0,2,4,7,9],196,11],['Night Shift',92,[0,3,5,7,10],164.8,29],['Tideline',66,[0,2,5,7,9],220,47]];
const play={i:0,on:false,step:0,t:null,lv:Array(24).fill(0)};
const seeded=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const beat=()=>{const [,bpm,sc,base,seed]=SONGS[play.i],r=seeded(seed*977+(play.step%64)),bar=Math.floor(play.step/16)%4,root=[0,sc[3]-12,sc[1],sc[2]-12][bar],hz=n=>base*2**((n+root)/12);
  if(play.step%16===0)[0,sc[2],sc[3]].forEach((n,i)=>tone(hz(n-12),60/bpm*3.6,i*.02,'triangle',.13));if(play.step%8===0)tone(hz(-24),60/bpm*1.6,0,'sine',.3);
  if(r()<.55)tone(hz(sc[Math.floor(r()*sc.length)]+(r()<.3?12:0)),.7,0,'sine',.16);if(play.step%4===2)tone(5200,.03,0,'square',.012);
  play.lv.shift();play.lv.push(.25+r()*.75);play.step++;play.t=setTimeout(beat,60000/bpm/4)};
const music=(on,i=play.i)=>{clearTimeout(play.t);if(i!==play.i)play.step=0;play.i=(i+SONGS.length)%SONGS.length;play.on=on;if(on)beat();redraw('music')};
APPS.music={t:'Music',w:440,h:480,d:'Original tunes made by the system',draw(b,w){if(typeof w.arg==='number'){const i=w.arg;w.arg=undefined;return music(true,i)}
  b.innerHTML=`<div class="mu"><canvas></canvas><div class="row" style="justify-content:space-between"><h3 style="font-size:24px">${SONGS[play.i][0]}</h3><div class="row"><button class="btn p" data-pp>${play.on?'Pause':'Play'}</button><button class="btn" data-nx>Next</button></div></div><div>${SONGS.map(([t,bpm],i)=>`<button class="song" data-i="${i}" aria-pressed="${i===play.i}">${g(i===play.i&&play.on?'pause':'play')}<b>${t}</b><span class="soft">${bpm} beats a minute</span></button>`).join('')}</div></div>`;
  const c=$('canvas',b),x=c.getContext('2d');let id;const paint=()=>{const W=c.width=c.clientWidth*2,H=c.height=300,n=play.lv.length,k=W/n;x.fillStyle='#5f8dff';play.lv.forEach((v,i)=>{const h=Math.max(6,v*H*.8);x.globalAlpha=.35+.65*i/n;x.beginPath();x.roundRect(i*k+k*.2,(H-h)/2,k*.6,h,k*.3);x.fill()});if(play.on)id=setTimeout(paint,120)};paint();
  w.off=()=>{clearTimeout(id);if(!wins.has('music')||!w.el.isConnected)return;queueMicrotask(()=>{if(!wins.has('music')){clearTimeout(play.t);play.on=false}})};
  b.onclick=e=>{const d=e.target.closest('button')?.dataset;if(!d)return;if('pp'in d)music(!play.on);if('nx'in d)music(true,play.i+1);if(d.i)music(+d.i===play.i?!play.on:true,+d.i)}}};
const INKS=['#0c1030','#d8442f','#d59a35','#2f7d5a','#2a4fb8','#74386f','#ffffff'];
APPS.sketch={t:'Sketch',w:680,h:520,d:'Draw and save pictures',draw(b,w){w.c??=INKS[0];w.s??=6;
  b.innerHTML=`<div class="sk"><div class="tools"><div class="picks sw">${INKS.map(c=>`<button data-c="${c}" style="background:${c}" aria-label="${c==='#ffffff'?'Eraser':'Colour '+c}" aria-pressed="${c===w.c}"></button>`).join('')}</div><input type="range" min="2" max="40" value="${w.s}" id="nib" aria-label="Brush size" style="flex:1 1 90px;width:auto"><button class="btn" data-a="undo">Undo</button><button class="btn" data-a="clear">Clear</button><button class="btn p" data-a="save">Save</button></div><canvas width="1200" height="800"></canvas></div>`;
  const c=$('canvas',b),x=c.getContext('2d',{willReadFrequently:true}),hist=[];x.fillStyle='#fff';x.fillRect(0,0,1200,800);if(w.art){const i=new Image;i.onload=()=>x.drawImage(i,0,0);i.src=w.art}x.lineCap=x.lineJoin='round';
  const at=e=>{const r=c.getBoundingClientRect();return[(e.clientX-r.left)/r.width*1200,(e.clientY-r.top)/r.height*800]},keep=()=>{hist.push(x.getImageData(0,0,1200,800));if(hist.length>12)hist.shift()};let p=null;
  c.onpointerdown=e=>{e.preventDefault();c.setPointerCapture(e.pointerId);keep();p=at(e);x.strokeStyle=w.c;x.lineWidth=w.s*2;x.beginPath();x.moveTo(...p);x.lineTo(p[0]+.1,p[1]);x.stroke()};
  c.onpointermove=e=>{if(!p)return;const n=at(e);x.beginPath();x.moveTo(...p);x.lineTo(...n);x.stroke();p=n};c.onpointerup=c.onpointercancel=()=>{p=null};
  $('#nib',b).oninput=e=>{w.s=+e.target.value};
  b.onclick=e=>{const t=e.target.closest('button'),d=t?.dataset;if(!d)return;if(d.c){w.c=d.c;b.querySelectorAll('[data-c]').forEach(q=>q.setAttribute('aria-pressed',q===t))}
   if(d.a==='undo'&&hist.length)x.putImageData(hist.pop(),0,0);if(d.a==='clear'){keep();x.fillStyle='#fff';x.fillRect(0,0,1200,800)}
   if(d.a==='save'){const data=c.toDataURL('image/jpeg',.85),n=S.fs.filter(f=>/^Sketch \d+$/.test(f.name)).length+1,id=uid();S.fs.push({id,name:'Sketch '+n,kind:'image',parent:byId('pics')&&!binned(byId('pics'))?'pics':'home',size:data.length*.75/1e6,data});if(save()){redraw('files');toast('Saved Sketch '+n,'It is in Pictures.','Open',()=>openApp('view',id))}else{S.fs.pop();save()}}}}};

/* ---------- Calendar and Clock ---------- */
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
APPS.calendar={t:'Calendar',w:440,h:600,d:'Dates and reminders',draw(b,w){const now=new Date();w.d??=iso(now);const [Y,M]=(w.m??=w.d.slice(0,7)).split('-').map(Number),n=new Date(Y,M,0).getDate(),o=new Date(Y,M-1,1).getDay(),day=S.events.filter(e=>e.d===w.d).sort((a,c)=>a.t<c.t?-1:1);
  b.innerHTML=`<div class="pad"><div class="row" style="justify-content:space-between"><h3 style="font-size:24px">${new Date(Y,M-1,1).toLocaleDateString([],{month:'long',year:'numeric'})}</h3><div class="row"><button class="btn" data-m="-1">Back</button><button class="btn" data-m="0">Today</button><button class="btn" data-m="1">Next</button></div></div><div class="month">${['Su','Mo','Tu','We','Th','Fr','Sa'].map(x=>`<i>${x}</i>`).join('')}${'<span></span>'.repeat(o)}${Array.from({length:n},(_,i)=>{const d=`${w.m}-${String(i+1).padStart(2,'0')}`;return`<button data-d="${d}" class="${d===iso(now)?'now':''} ${S.events.some(e=>e.d===d)?'has':''}" aria-pressed="${d===w.d}">${i+1}</button>`}).join('')}</div><form class="row"><input class="field" name="x" id="evx" maxlength="80" required placeholder="Add to this day" aria-label="Event" style="flex:1 1 140px;width:auto"><input class="field" name="t" id="evt" type="time" aria-label="Time" value="09:00" style="width:128px"><button class="btn p">Add</button></form><div><h4 style="margin:0;font-size:17px">${new Date(w.d+'T12:00').toLocaleDateString([],{weekday:'long',day:'numeric',month:'long'})}</h4>${day.map(e=>`<div class="opt"><b>${esc(e.x)}</b><button class="btn" data-x="${esc(e.id)}">Remove</button><p>${clock(new Date(e.d+'T'+e.t))}</p></div>`).join('')||'<p class="soft">Nothing planned.</p>'}</div></div>`;
  $('form',b).onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),x=f.get('x').trim();if(!x)return;const t=f.get('t')||'09:00';S.events.push({id:uid(),d:w.d,t,x,...(w.d+t<iso(now)+hm(now)?{done:w.d}:{})});save();drawWin(w)};
  b.onclick=e=>{const d=e.target.closest('button')?.dataset;if(!d)return;if(d.m==='0'){w.d=iso(new Date());w.m=w.d.slice(0,7)}else if(d.m){const q=new Date(Y,M-1+ +d.m,1);w.m=iso(q).slice(0,7)}else if(d.d)w.d=d.d;else if(d.x){S.events=S.events.filter(v=>v.id!==d.x);save()}else return;drawWin(w)}}};
const hm=d=>d.toTimeString().slice(0,5);
/* Reminders that came while the computer slept or was off are told afterwards, up to a day late. */
const remind=()=>{const n=new Date(),a=iso(n)+hm(n),b=iso(new Date(+n-864e5))+hm(n),l=S.events.filter(e=>e.done!==e.d&&e.d+e.t<=a&&e.d+e.t>=b);if(!l.length)return;l.forEach(e=>{e.done=e.d});save();
 const late=l.filter(e=>e.d+e.t<a);l.filter(e=>!late.includes(e)).forEach(e=>toast(e.x,'Reminder from Calendar'));
 if(late.length)toast(late.length===1?'You missed: '+late[0].x:`You missed ${late.length} reminders`,late.length===1?`It was ${late[0].d===iso(n)?'today':'yesterday'} at ${clock(new Date(late[0].d+'T'+late[0].t))}.`:late.map(e=>e.x).join(', '),'Calendar',()=>openApp('calendar'));tone(784,.4)};
const T={at:'stop',on:0,sum:0,laps:[],end:0,left:300};
const mmss=(ms,c)=>{const s=ms/1000,h=Math.floor(s/3600);return(h?h+':':'')+String(Math.floor(s/60)%60).padStart(2,'0')+':'+String(Math.floor(s)%60).padStart(2,'0')+(c?'.'+Math.floor(ms/100)%10:'')};
APPS.clock={t:'Clock',w:400,h:500,d:'Stopwatch, timer and world clock',draw(b,w){const el=()=>T.sum+(T.on?Date.now()-T.on:0),lf=()=>T.end?Math.max(0,T.end-Date.now()):T.left*1000;
  b.innerHTML=`<div class="cl">${seg('t',[['Stopwatch','stop'],['Timer','timer'],['World','world']],T.at)}${T.at==='world'?`<ol style="max-width:none">${[['Los Angeles','America/Los_Angeles'],['New York','America/New_York'],['London','Europe/London'],['Lagos','Africa/Lagos'],['Mumbai','Asia/Kolkata'],['Tokyo','Asia/Tokyo'],['Sydney','Australia/Sydney']].map(([n,tz])=>`<li><b>${n}</b><span data-z="${tz}"></span></li>`).join('')}</ol>`:`<p class="big" id="face"></p>${T.at==='stop'?`<div class="row"><button class="btn p" data-a="go">${T.on?'Stop':'Start'}</button><button class="btn" data-a="lap" ${T.on?'':'disabled'}>Lap</button><button class="btn" data-a="zero">Reset</button></div><ol>${T.laps.map((l,i)=>`<li><b>Lap ${T.laps.length-i}</b><span>${mmss(l,1)}</span></li>`).join('')}</ol>`:`<div class="row" style="justify-content:center">${[1,5,10,25].map(m=>`<button class="btn" data-min="${m}">${m} min</button>`).join('')}</div><div class="row"><button class="btn p" data-a="tm">${T.end?'Pause':'Start'}</button></div>`}`}</div>`;
  const paint=()=>{const f=$('#face',b);if(f)f.textContent=T.at==='stop'?mmss(el(),1):mmss(lf()+(T.end?999:0));b.querySelectorAll('[data-z]').forEach(s=>s.textContent=new Date().toLocaleTimeString([],{timeZone:s.dataset.z,hour:'numeric',minute:'2-digit',hour12:!S.h24}))};paint();const id=setInterval(paint,100);w.off=()=>clearInterval(id);
  b.onclick=e=>{const d=e.target.closest('button')?.dataset;if(!d)return;if(d.k)T.at=d.v;if(d.min){T.left=+d.min*60;T.end=0}
   if(d.a==='go'){if(T.on){T.sum=el();T.on=0}else T.on=Date.now()}if(d.a==='lap')T.laps.unshift(el());if(d.a==='zero'){T.sum=0;T.on=0;T.laps=[]}
   if(d.a==='tm'){if(T.end){T.left=lf()/1000;T.end=0}else if(T.left>0)T.end=Date.now()+T.left*1000}drawWin(w)}}};
const timers=()=>{if(T.end&&Date.now()>=T.end){T.end=0;T.left=300;toast('Time is up','Your timer has finished.');[0,.3,.6].forEach(t=>tone(880,.22,t));redraw('clock')}};

/* ---------- Activity ---------- */
const born=Date.now();let fps=0;
APPS.activity={t:'Activity',w:460,h:460,d:'See and close what is running',draw(b,w){const l=[...wins.values()];let raf,n=0,t0=performance.now();
  b.innerHTML=`<div class="pad"><div class="nums"><div><b data-fps>${fps||'–'}</b>frames a second</div><div><b>${l.length}</b>${l.length===1?'app':'apps'} open</div><div><b data-upt></b>running</div></div><table class="act"><thead><tr><th>App</th><th>State</th><th></th></tr></thead><tbody>${l.map(x=>`<tr><td><b>${APPS[x.id].t}</b></td><td>${x.min?'Hidden':'Showing'}</td><td><button class="btn" data-end="${x.id}">End</button></td></tr>`).join('')}</tbody></table><p class="soft">Saved data in this browser: ${size(JSON.stringify(S).length/1e6)}</p></div>`;
  const run=t=>{n++;if(t-t0>1000){fps=Math.round(n*1000/(t-t0));n=0;t0=t;$('[data-fps]',b).textContent=fps;$('[data-upt]',b).textContent=mmss(Date.now()-born)}raf=requestAnimationFrame(run)};$('[data-upt]',b).textContent=mmss(Date.now()-born);raf=requestAnimationFrame(run);w.off=()=>cancelAnimationFrame(raf);
  b.onclick=e=>{const i=e.target.closest('[data-end]')?.dataset.end;if(i)shut(i)}}};
