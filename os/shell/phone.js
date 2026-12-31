/* The page a phone opens. It proves who it is by signing each request with a secret that came with the code on the computer's screen.
   Browsers keep their own cryptography away from pages without https, so SHA-256 is written out here. */
(()=>{
const K=[],I=[];for(let n=2,i=0;i<64;n++){let p=true;for(let d=2;d*d<=n;d++)if(n%d===0){p=false;break}if(p){const f=x=>(x-Math.floor(x))*4294967296|0;if(i<8)I[i]=f(Math.sqrt(n));K[i++]=f(Math.cbrt(n))}}
const utf=s=>typeof s==='string'?new TextEncoder().encode(s):s;
const sha=m=>{const l=m.length,b=new Uint8Array((l+72>>6)*64),v=new DataView(b.buffer),h=I.slice(),w=new Int32Array(64);b.set(m);b[l]=128;v.setUint32(b.length-8,Math.floor(l/536870912));v.setUint32(b.length-4,l<<3>>>0);
 const r=(x,n)=>x>>>n|x<<32-n;
 for(let o=0;o<b.length;o+=64){for(let i=0;i<64;i++)w[i]=i<16?v.getInt32(o+i*4):(r(w[i-2],17)^r(w[i-2],19)^w[i-2]>>>10)+w[i-7]+(r(w[i-15],7)^r(w[i-15],18)^w[i-15]>>>3)+w[i-16]|0;
  let [a,c,d,e,f,g,j,k]=h;for(let i=0;i<64;i++){const t=k+(r(f,6)^r(f,11)^r(f,25))+(f&g^~f&j)+K[i]+w[i]|0,u=(r(a,2)^r(a,13)^r(a,22))+(a&c^a&d^c&d)|0;k=j;j=g;g=f;f=e+t|0;e=d;d=c;c=a;a=t+u|0}
  [a,c,d,e,f,g,j,k].forEach((x,i)=>h[i]=h[i]+x|0)}
 const out=new Uint8Array(32),q=new DataView(out.buffer);h.forEach((x,i)=>q.setInt32(i*4,x));return out};
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const unhex=s=>new Uint8Array(s.match(/../g).map(x=>parseInt(x,16)));
const mac=(key,text)=>{const k=new Uint8Array(64),m=utf(text),a=new Uint8Array(64+m.length),b=new Uint8Array(96);k.set(key.length>64?sha(key):key);for(let i=0;i<64;i++){a[i]=k[i]^54;b[i]=k[i]^92}a.set(m,64);b.set(sha(a),64);return hex(sha(b))};
const same=(a,b)=>typeof b==='string'&&a===b;
const rnd=n=>hex(crypto.getRandomValues(new Uint8Array(n)));

const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';'),nap=t=>new Promise(r=>setTimeout(r,t));
const UA=navigator.userAgent,KIND=/iPhone|iPod/.test(UA)?'iphone':/iPad/.test(UA)||/Macintosh/.test(UA)&&navigator.maxTouchPoints>1?'ipad':/Android/.test(UA)?'android':'other',APPLE=KIND==='iphone'||KIND==='ipad';
const size=n=>n<1000?n+' bytes':n<1e6?Math.round(n/1e3)+' KB':n<1e9?(n/1e6).toFixed(n<1e7?1:0)+' MB':(n/1e9).toFixed(1)+' GB';
const many=(n,w)=>`${n} ${w}${n===1?'':'s'}`;
const g=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const UP='M12 16V4m0 0L7 9m5-5 5 5M5 16v3a1.500 1.500 0 0 0 1.500 1.500h11A1.500 1.500 0 0 0 19 19v-3',CAM='M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Zm8 2.500a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',TXT='M5 6h14M5 11h14M5 16h8';
const store={get(){try{return JSON.parse(localStorage.getItem('upario')||'null')}catch{return null}},set(v){try{v?localStorage.setItem('upario',JSON.stringify(v)):localStorage.removeItem('upario')}catch{}}};

let me=null,sess='',count=0,pc='your computer',up=true,jobs=[],mine=[],note='',write=false,keep=false,seen={},draft='';

/* ---------- talking to the computer ---------- */
class Gone extends Error{}
const plain=async(path,b)=>{const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}),m=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(Error(m.error||'The computer did not answer.'),{code:r.status});return m};
let opening=null;
const open=()=>opening??=(async()=>{const salt=rnd(8);let m;try{m=await plain('/api/session',{id:me.id,salt})}catch(e){if(e.message==='gone')throw new Gone;throw e}
 if(!same(mac(me.key,`here\n${salt}\n${m.session}`),m.mac))throw Error('This is not the computer you know. Scan the code on its screen again.');sess=m.session;count=0})().finally(()=>opening=null);
const sign=(method,path,body)=>{const n=++count;return`${me.id} ${sess} ${n} ${mac(me.key,[method,path,sess,n,body].join('\n'))}`};
const ask=async(method,path,b,again)=>{if(!sess)await open();const raw=b===undefined?'':JSON.stringify(b);
 const r=await fetch(path,{method,headers:{'X-Up':sign(method,path,method==='GET'?'':hex(sha(utf(raw)))),...(method==='GET'?{}:{'Content-Type':'application/json'})},...(method==='GET'?{}:{body:raw})});
 const m=await r.json().catch(()=>({}));if(r.status===401){if(m.error==='gone')throw new Gone;if(!again){sess='';return ask(method,path,b,true)}}if(!r.ok)throw Error(m.error==='gone'?'It was stopped.':m.error||'The computer did not answer.');return m};
const post=(path,b={})=>ask('POST',path,b);

/* ---------- the page ---------- */
const head=sub=>`<header><img src="/icon.png" alt=""><div><h1>${esc(pc)}</h1><p role="status">${sub}</p></div></header>`;
const show=h=>{const p=$('#page'),t=$('#words'),had=t&&document.activeElement===t?t.selectionStart:null;p.innerHTML=h;for(const j of mine){const b=$(`[data-bar="${j.id}"]`);if(b)b.style.width=pct(j)+'%'}const n=$('#words');if(n){n.value=draft;if(had!==null){n.focus();n.setSelectionRange(had,had)}}};
const WHY={no:'The computer said no.',late:'Nobody answered on the computer.',failed:'It broke off. Send it once more.',stopped:'Stopped.'};
const pct=j=>j.total?Math.min(100,j.done/j.total*100):j.state==='done'?100:0;
const mineCard=j=>{const s=j.state;return`<section class="card job"><b>${esc(j.t)}</b><small>${s==='ask'?'Waiting for a yes on the computer':s==='go'?`Sending, ${size(j.done)} of ${size(j.total)}`:s==='done'?'It is on the computer.':esc(j.why||WHY[s]||'')}</small><button data-do="${s==='ask'||s==='go'?'stop':'hide'}" data-id="${j.id}">${s==='ask'||s==='go'?'Stop':'OK'}</button>${s==='go'?`<span class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct(j))}"><i data-bar="${j.id}"></i></span>`:''}</section>`};
const isPic=f=>/^image\/(jpeg|png|webp|gif)$/.test(f.type);
const theirs=j=>{if(j.dir==='text')return`<section class="card"><h2>Text from the computer</h2><pre id="t${j.id}">${esc(j.text)}</pre><div class="two"><button class="p" data-do="copy" data-id="${j.id}">${seen[j.id]==='copied'?'Copied':'Copy'}</button><button data-do="end" data-id="${j.id}">Done</button></div></section>`;
 const one=j.files.length===1,f=j.files[0],what=one?esc(f.name):many(j.files.length,'file');
 if(j.state==='ask')return`<section class="card"><h2>The computer wants to send you ${what}</h2><p>${size(j.total)}</p><div class="two"><button data-do="no" data-id="${j.id}">No</button><button class="p" data-do="yes" data-id="${j.id}">Accept</button></div></section>`;
 const pics=j.files.filter(isPic);
 return`<section class="card"><h2>${what}</h2>${pics.length&&APPLE?`<p>To put a picture in Photos, touch and hold it, then tap Save to Photos.</p>`:''}
 ${pics.length&&j.files.length<=12?`<div class="pics">${pics.map(f=>`<img src="/get/${f.key}?show" alt="${esc(f.name)}" loading="lazy">`).join('')}</div>`:''}
 <ul>${j.files.map(f=>`<li><span>${esc(f.name)}<small>${size(f.size)}${f.ok?', sent':''}</small></span><a class="btn ${one?'p':''}" href="/get/${f.key}/${encodeURIComponent(f.name)}" download="${esc(f.name)}">Save</a></li>`).join('')}</ul>
 ${one?'':`<a class="btn p" href="/get/${j.key}" download>Save all in one zip</a>`}<button data-do="end" data-id="${j.id}">Done</button></section>`};
let last='';
const draw=()=>{if(me?.move)return drawMove();const h=head(up?'Connected':'Looking for the computer…')+(note?`<section class="card"><p class="err" role="alert">${esc(note)}</p></section>`:'')+jobs.filter(j=>j.dir!=='up'&&!seen[j.id+'x']&&['ask','go','text'].includes(j.state)).map(theirs).join('')+mine.map(mineCard).join('')+
 (write?`<section class="card"><h2>Send text</h2><textarea id="words" aria-label="Text for the computer" placeholder="A link, a code, a note"></textarea><div class="two"><button data-do="nowrite">Cancel</button><button class="p" data-do="say">Send</button></div></section>`:`<button class="send p" data-do="pick" ${up?'':'disabled'}>${g(UP)}Send photos or files</button><div class="two"><button data-do="shoot" ${up?'':'disabled'}>${g(CAM)}Camera</button><button data-do="write" ${up?'':'disabled'}>${g(TXT)}Send text</button></div>`)+
 (keep?`<section class="card"><h2>Keep this page close</h2><p>${APPLE?'Tap the Share button of your browser, then Add to Home Screen.':'Open the menu of your browser, then tap Add to home screen.'}</p><button data-do="nokeep">OK</button></section>`:`<p class="foot">Leave this page open while files are on their way.</p><div class="two"><button class="link" data-do="keep">Keep this page close</button><button class="link" data-do="bye">Forget this computer</button></div>`);
 const bare=h.replace(/aria-valuenow="\d*"|Sending, [^<]*/g,'');
 /* While only numbers move, move only those, so a finger on a button does not lose it. */
 if(bare===last){for(const j of mine){const b=$(`[data-bar="${j.id}"]`);if(b){b.style.width=pct(j)+'%';b.parentNode.setAttribute('aria-valuenow',Math.round(pct(j)));b.closest('.card').querySelector('small').textContent=`Sending, ${size(j.done)} of ${size(j.total)}`}}return}
 last=bare;show(h)};
const codeCard=t=>`<form class="card" id="typed"><h2>${esc(t)}</h2><p>On your new computer, open Move in and choose "On my old computer". Then type the code it shows.</p><input id="code" class="code" aria-label="Code" placeholder="ABCD EFGH" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12"><button class="p">Connect</button></form>`;
const lost=(t,b='')=>{last='';if(KIND==='other'&&!b){show(head('')+codeCard(t==='Hello'?'Move to your new computer':t));return $('#code').focus()}show(head('')+`<section class="card"><h2>${esc(t)}</h2><p>${b||'On the computer, open Share and press New phone. Then point the camera of this phone at the code.'}</p></section>`)};

/* ---------- letting this phone in ---------- */
const pair=async code=>{const raw=Uint8Array.from(atob(code.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt()),salt=rnd(12),m0=mac(raw,'hello\n'+salt),was=store.get(),old=was?.id||'',again=was?.key?mac(unhex(was.key),'again\n'+m0):'';/* the same phone once more proves that with its old key */
 for(let bad=0;;){try{const m=await plain('/api/hello',{salt,mac:m0,kind:KIND,old,again});bad=0;pc=m.name;
   if(m.state==='in'){me={id:m.id,key:unhex(mac(raw,'phone\n'+salt))};store.set({id:me.id,key:hex(me.key),pc});return begin()}
   if(last!==m.number){last=m.number;show(head('One more step')+`<section class="card"><h2>Is this number on the computer too?</h2><p class="num">${esc(m.number)}</p><p>If it is the same, press Yes on the computer.</p></section>`)}}
  catch(e){if(e.code||++bad>8)return lost(e.code?e.message:'The computer does not answer',e.code?'':'Check that this phone is on the same Wi-Fi as the computer, then scan the code again.')}
  await nap(1200)}};

/* ---------- everything from an old computer ---------- */
/* mv.l are the folders that were picked: where they go, and each file with its path. The computer says which files it has already. */
const HOMES=['Documents','Pictures','Music','Videos','Desktop','Downloads'],DULL=/^(desktop\.ini|thumbs\.db|ehthumbs\.db|\$recycle\.bin|appdata|application data|~\$.*|ntuser\..*|\.ds_store)$/i;
let mv=null;const fresh=()=>({at:'pick',l:[],into:'',busy:0,n:0,of:0,done:0,total:0,same:0,bad:[],why:''});
const typed=async t=>{const code=t.toUpperCase().replace(/[^A-Z2-9]/g,'');if(code.length!==8)return lost('The code has 8 letters and numbers');
 show(head('')+'<p class="big">One moment…</p>');await nap(30);const c=utf(code);let k=new Uint8Array(0);for(let i=0;i<60000;i++){const m=new Uint8Array(k.length+c.length);m.set(k);m.set(c,k.length);k=sha(m)}
 const salt=rnd(12);try{const m=await plain('/api/hello',{salt,mac:mac(k,'hello\n'+salt),kind:'old'});pc=m.name;me={id:m.id,key:unhex(mac(k,'phone\n'+salt)),move:true};store.set({id:me.id,key:hex(me.key),pc,move:true});mv=fresh();last='';begin()}catch(e){lost(e.code?e.message:'The new computer does not answer')}};
const over=()=>{if(mv?.at==='done'){me=null;return}const n=mv?.at==='go'?'It was stopped on the new computer':'Finished';me=null;mv=null;sess='';lost(n)};
const lot=l=>l.reduce((n,x)=>[n[0]+x.f.length,n[1]+x.size],[0,0]);
const drawMove=()=>{const [n,b]=lot(mv.l),p=mv.total?Math.min(100,mv.done/mv.total*100):mv.at==='done'?100:0;
 const h=head(up?'Connected':'Looking for the computer…')+(mv.why?`<section class="card"><p class="err" role="alert">${esc(mv.why)}</p></section>`:'')+(mv.at==='pick'?`<section class="card drop" id="drop"><h2>Which folders should come over?</h2><p>Drag folders from this computer onto this page. Or press a button here and pick the folder with that name.</p><div class="homes">${[...HOMES,'Another folder'].map(k=>{const l=mv.l.filter(x=>x.to===k||k==='Another folder'&&!HOMES.includes(x.to)),[c,z]=lot(l);return`<button data-do="folder" data-id="${k}" class="${c?'has':''}"><b>${k}</b><small>${c?`${c.toLocaleString()} ${c===1?"file":"files"}, ${size(z)}`:'Pick'}</small></button>`}).join('')}</div><p>${mv.busy?`Looking inside, ${mv.busy.toLocaleString()} files so far`:'Your browser asks if the files may be uploaded. They only go to your new computer. Nothing here is changed.'}</p></section><button class="p" data-do="go" ${n&&!mv.busy&&up?'':'disabled'}>${n?`Move ${n.toLocaleString()} ${n===1?'file':'files'}, ${size(b)}`:'Move'}</button>${n?'<button class="link" data-do="none">Start over</button>':''}`:
 mv.at==='go'?`<section class="card"><p class="num" id="mvp">${Math.floor(p)}%</p><span class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.floor(p)}"><i data-mv style="width:${p}%"></i></span><p id="mvn">${mv.n.toLocaleString()} of ${mv.of.toLocaleString()} files</p></section><p class="foot">Leave this page open and this computer on. If something breaks off, pick the same folders again. It goes on with what is missing.</p><button data-do="halt">Stop</button>`:
 `<section class="card"><h2>Your things are on ${esc(pc)}</h2><p>${(mv.n-mv.bad.length).toLocaleString()} files are there${mv.same?`, ${mv.same.toLocaleString()} of them were there already`:''}. Nothing was deleted here.</p>${mv.bad.length?`<p class="err">${many(mv.bad.length,'file')} could not be read here. A file that is only in OneDrive has to be downloaded first.</p><ul>${mv.bad.slice(0,20).map(x=>`<li><span>${esc(x)}</span></li>`).join('')}</ul>`:''}</section><button data-do="more">Move more folders</button>`);
 const bare=h.replace(/aria-valuenow="\d*"|width:[\d.]*%|>[\d.,\s]*(%|of [^<]* files)</g,'');if(bare===last&&mv.at==='go'){$('#mvp').textContent=Math.floor(p)+'%';$('[data-mv]').style.width=p+'%';$('[data-mv]').parentNode.setAttribute('aria-valuenow',Math.floor(p));$('#mvn').textContent=`${mv.n.toLocaleString()} of ${mv.of.toLocaleString()} files`;return}if(h===drawMove.h&&last===bare)return;drawMove.h=h;last=bare;show(h)};
/* A folder joins the list. Two folders can have one name, such as Documents and the one in OneDrive, but the same file counts once. */
const add=(to,name,files)=>{const key=x=>[x.p.join('/'),x.f.size,x.f.lastModified].join(),have=new Set(mv.l.filter(x=>x.to===to).flatMap(x=>x.f.map(key)));files=files.filter(x=>!x.p.some(p=>DULL.test(p))&&!have.has(key(x)));if(files.length)mv.l.push({to,name,f:files,size:files.reduce((n,x)=>n+x.f.size,0)});draw()};
const place=name=>HOMES.find(k=>k.toLowerCase()===name.toLowerCase());
const pickedFolder=(into,l)=>{if(!l.length)return;const name=(l[0].webkitRelativePath||l[0].name).split('/')[0],to=HOMES.includes(into)?into:place(name)||name;add(to,name,l.map(f=>({f,p:(f.webkitRelativePath||f.name).split('/').slice(f.webkitRelativePath?1:0)})))};
const inside=async(dir,at=[],out=[])=>{const r=dir.createReader();for(;;){const l=await new Promise((ok,no)=>r.readEntries(ok,no)).catch(()=>[]);if(!l.length)return out;for(const e of l){if(DULL.test(e.name))continue;if(e.isDirectory)await inside(e,[...at,e.name],out);else{const f=await new Promise(ok=>e.file(ok,()=>ok(null)));if(f){out.push({f,p:[...at,e.name]});if(out.length%200===0){mv.busy=out.length;draw()}}}}}};
const dropped=async items=>{const l=[...items].map(i=>i.webkitGetAsEntry?.()).filter(Boolean),loose=[];mv.busy=1;
 for(const e of l)if(e.isDirectory){const f=await inside(e),tops=new Set(f.filter(x=>x.p.length>1).map(x=>place(x.p[0])).filter(Boolean));
   if(tops.size>1){/* the folder of a whole person: take it apart */const by={};for(const x of f){const to=x.p.length>1&&place(x.p[0])||e.name;(by[to]??=[]).push(to===e.name?x:{f:x.f,p:x.p.slice(1)})}for(const k in by)add(k,k,by[k])}else add(place(e.name)||e.name,e.name,f)}
  else{const f=await new Promise(ok=>e.file(ok,()=>ok(null)));if(f)loose.push({f,p:[f.name]})}
 mv.busy=0;if(loose.length)add('Loose files','Loose files',loose);draw()};
/* The files go over a few at a time, so that many small ones are quick as well. */
const carry=async()=>{const w=mv,all=w.l.flatMap(x=>x.f.map(y=>({f:y.f,p:HOMES.includes(x.to)?[x.to,...y.p]:['From Windows',x.name,...y.p]})));[w.of,w.total]=lot(w.l);Object.assign(w,{at:'go',n:0,done:0,same:0,bad:[],why:''});draw();
 const live=()=>me&&mv===w&&w.at==='go',sure=async(f,t=0)=>{for(;;)try{return await f()}catch(e){if(!live()||e instanceof Gone||e.code||++t>60||!(e instanceof TypeError))throw e;await nap(Math.min(4000,400*t))}};
 try{await sure(()=>post('/api/plan',{of:w.of,total:w.total}));
  for(let i=0;i<all.length&&live();){const b=[];let z=0;while(i<all.length&&b.length<400&&z<150000&&(!b.length||b.reduce((n,x)=>n+x.f.size,0)<4e9)){z+=60+3*all[i].p.join('/').length;b.push(all[i++])}
   /* A browser shows a file it may not read as an empty one. */
   for(const x of b)if(!x.f.size)x.no=!await x.f.arrayBuffer().then(()=>true,()=>false);const no=b.filter(x=>x.no);for(const x of no){w.n++;w.bad.push(x.p.join(' / '));b.splice(b.indexOf(x),1)}if(!b.length)continue;
   const r=await sure(()=>post('/api/bring',{files:b.map(x=>({p:x.p,s:x.f.size,t:x.f.lastModified}))})),want=new Set(r.want);b.forEach((x,n)=>{if(!want.has(n)){w.n++;w.same++;w.done+=x.f.size}});draw();
   let k=0;const one=async()=>{while(k<r.want.length&&live()){const n=k++,x=b[r.want[n]];let at=0,bad=0;
     for(;live();){try{if(!sess)await open();const to=await chunk(r.id,n,x.f,at,d=>{w.done+=d;draw()});at=to;bad=0;if(at>=x.f.size)break}
      catch(e){if(!live())return;if(e.code===401){sess='';if(++bad>6)throw e;continue}if(e.code)throw e;
       /* Either the way to the computer broke, or this file cannot be read. */
       if(x.f.size&&!await x.f.slice(at,at+1).arrayBuffer().then(()=>true,()=>false)){w.bad.push(x.p.join(' / '));w.done+=x.f.size-at;break}
       if(++bad>60)throw e;if(bad>3)sess='';await nap(Math.min(4000,300*bad))}}
     w.n++;draw()}};
   await Promise.all([one(),one(),one(),one()])}
  if(live()){await sure(()=>post('/api/brought',{bad:w.bad.length}));w.at='done';w.done=w.total}}
 catch(e){if(mv!==w||!me)return;if(e instanceof Gone||e.message==='gone')return over();w.at='pick';w.why=e.code?e.message.replace('on the computer','on the new computer'):'The new computer does not answer. Press Move to go on where it stopped.'}
 draw()};
const chunk=(id,n,f,at,went)=>new Promise((ok,no)=>{const b=f.slice(at,at+PIECE),path=`/api/put/${id}/${n}?at=${at}`,x=new XMLHttpRequest;let was=0;const back=e=>{went(-was);no(e)};x.open('PUT',path);x.setRequestHeader('X-Up',sign('PUT',path,String(b.size)));x.setRequestHeader('Content-Type','application/octet-stream');
 x.upload.onprogress=e=>{const d=Math.min(e.loaded,b.size)-was;was+=d;went(d)};x.onload=()=>{let m={};try{m=JSON.parse(x.responseText)}catch{}if(x.status===200){went(m.at-at-was);ok(m.at)}else back(Object.assign(Error(m.error||''),{code:x.status}))};x.onerror=x.ontimeout=x.onabort=()=>back(Error('net'));x.send(b)});

/* ---------- files to the computer ---------- */
const PIECE=8<<20;
const piece=(j,n,f,at)=>new Promise((ok,no)=>{const b=f.slice(at,at+PIECE),path=`/api/put/${j.id}/${n}?at=${at}`,x=new XMLHttpRequest,was=j.base;j.x=x;x.open('PUT',path);x.setRequestHeader('X-Up',sign('PUT',path,String(b.size)));x.setRequestHeader('Content-Type','application/octet-stream');
 x.upload.onprogress=e=>{j.done=was+at+e.loaded;draw()};x.onload=()=>{let m={};try{m=JSON.parse(x.responseText)}catch{}if(x.status===200)ok(m.at);else no(Object.assign(Error(m.error||''),{code:x.status}))};x.onerror=x.ontimeout=()=>no(Error('net'));x.onabort=()=>no(Object.assign(Error('stopped'),{code:409}));x.send(b)});
const thumb=f=>new Promise(ok=>{if(!/^image\//.test(f.type)||f.size>4e7)return ok(null);const u=URL.createObjectURL(f),i=new Image;const end=v=>{URL.revokeObjectURL(u);ok(v)};setTimeout(()=>ok(null),2500);i.onerror=()=>end(null);i.onload=()=>{const c=document.createElement('canvas'),s=Math.max(160/i.width,160/i.height);c.width=c.height=160;c.getContext('2d').drawImage(i,80-i.width*s/2,80-i.height*s/2,i.width*s,i.height*s);let v=null;try{v=c.toDataURL('image/jpeg',.7)}catch{}end(v)};i.src=u});
const send=async files=>{files=[...files];if(!files.length)return;note='';const all=files.every(f=>/^image\//.test(f.type)),j={id:'n'+rnd(4),t:files.length===1?files[0].name:many(files.length,all?'photo':'file'),state:'ask',done:0,base:0,total:files.reduce((n,f)=>n+f.size,0)};
 mine.unshift(j);draw();
 try{const pics=(await Promise.all(files.slice(0,3).map(thumb))).filter(Boolean),r=await post('/api/offer',{files:files.map(f=>({name:f.name,size:f.size,type:f.type})),pics});if(j.state!=='ask'){post('/api/stop/'+r.id).catch(()=>{});return}j.id=r.id;j.state=r.state;draw();
  while(j.state==='ask')await nap(250);
  for(let n=0;n<files.length&&j.state==='go';n++){const f=files[n];let at=0,bad=0,over=false;
   while(!over&&j.state==='go'){try{if(!sess)await open();const to=await piece(j,n,f,at);bad=0;at=to;over=at>=f.size}
    catch(e){if(j.state!=='go')break;if(e.code===401){sess='';if(++bad>6)throw e}else if(e.code){j.state=WHY[e.message]?e.message:'failed';break}else{/* the phone slept, or the Wi-Fi was gone */if(++bad>40)throw e;await nap(Math.min(4000,400*bad));sess&&bad>3&&(sess='')}}}
   j.base+=f.size}
  if(j.state==='go'){j.state='done';j.done=j.total}}
 catch(e){if(j.state==='go'||j.state==='ask'){j.state='failed';j.why=e instanceof TypeError||e.message==='net'?'The computer does not answer.':e.message||WHY.failed}}
 draw()};

/* ---------- what the computer says ---------- */
const listen=async()=>{let was='',bad=0;const w=me;while(me===w){try{const m=await ask('GET','/api/wait?was='+was);was=m.was;jobs=m.jobs;pc=m.name;up=true;bad=0;
   for(const j of mine){const t=jobs.find(x=>x.id===j.id);if(t&&j.state==='ask'&&t.state!=='ask')j.state=t.state;else if(t&&j.state==='go'&&['stopped','failed','no'].includes(t.state)){j.state=t.state;j.x?.abort()}}
   draw();await nap(350)}
  catch(e){if(e instanceof Gone){store.set(null);if(me.move)return over();me=null;return lost('This computer does not know this phone any more')}if(++bad>1&&up){up=false;draw()}if(!(e instanceof TypeError)&&e.message&&/not the computer/.test(e.message)){return lost(e.message)}await nap(Math.min(3000,500*bad))}}};
const copy=t=>{const a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;top:0;opacity:0';a.readOnly=true;document.body.append(a);a.select();a.setSelectionRange(0,t.length);const ok=document.execCommand('copy');a.remove();return ok};
const DO={folder(k){mv.into=k;$('#dir').click()},go(){carry()},none(){mv=fresh();draw()},more(){if(!me)return lost('Move more folders');mv=fresh();draw()},halt(){mv.at='pick';mv.why='Stopped. Press Move to go on where it stopped.';draw()},pick(){$('#files').click()},shoot(){$('#cam').click()},write(){write=true;draw();$('#words')?.focus()},nowrite(){write=false;draft='';draw()},
 async say(){const t=draft;if(!t.trim())return;write=false;draw();try{await post('/api/text',{text:t});draft='';const j={id:'t'+rnd(4),t:'Text sent',state:'done',done:0,total:0};mine.unshift(j);draw();await nap(4000);mine=mine.filter(x=>x!==j);draw()}catch(e){note=e.message;write=true;draw()}},
 async stop(id){const j=mine.find(x=>x.id===id);if(!j)return;j.state='stopped';j.x?.abort();draw();if(id[0]!=='n')post('/api/stop/'+id).catch(()=>{})},hide(id){mine=mine.filter(x=>x.id!==id);draw()},
 yes(id){const j=jobs.find(x=>x.id===id);if(!j)return;j.state='go';draw();post('/api/yes/'+id).catch(e=>{note=e.message;draw()});
  /* One file can start to save at once: this tap is what the browser wants to see for that. */
  if(j.files.length===1&&!(APPLE&&isPic(j.files[0])))$(`a[href^="/get/${j.files[0].key}/"]`)?.click()},
 no(id){seen[id+'x']=1;draw();post('/api/no/'+id).catch(()=>{})},end(id){seen[id+'x']=1;draw();post('/api/end/'+id).catch(()=>{})},
 copy(id){const j=jobs.find(x=>x.id===id);if(j&&copy(j.text)){seen[id]='copied';draw()}},
 keep(){keep=true;if(APPLE)history.replaceState(null,'','#k'+me.id+hex(me.key));draw()},nokeep(){keep=false;history.replaceState(null,'',location.pathname);draw()},
 async bye(){if(!confirm('Forget this computer? You will need a new code to share again.'))return;try{await post('/api/bye')}catch{}store.set(null);me=null;location.reload()}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b)DO[b.dataset.do]?.(b.dataset.id)});
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='typed')typed($('#code').value)});
document.addEventListener('dragover',e=>{if(mv?.at==='pick'){e.preventDefault();$('#drop')?.classList.add('over')}});document.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('#drop')?.classList.remove('over')});
document.addEventListener('drop',e=>{if(!mv)return;e.preventDefault();$('#drop')?.classList.remove('over');if(mv.at==='pick'&&!mv.busy)dropped(e.dataTransfer.items)});
$('#dir').addEventListener('change',e=>{const l=[...e.target.files];e.target.value='';if(mv)pickedFolder(mv.into,l)});
document.addEventListener('input',e=>{if(e.target.id==='words')draft=e.target.value});
for(const id of ['files','cam'])$('#'+id).addEventListener('change',e=>{const l=[...e.target.files];e.target.value='';send(l)});
addEventListener('beforeunload',e=>{if(mine.some(j=>j.state==='go')||mv?.at==='go')e.preventDefault()});
const begin=()=>{draw();listen()};

(async()=>{const h=location.hash,s=document.body.dataset.name,port=location.port;
 /* An address made of numbers can change tomorrow, the name of the computer does not. So go on under its name if this phone can find it. */
 if(h.startsWith('#p')&&!/\.local$/.test(location.hostname)&&/^[a-z0-9-]+$/.test(s)){try{const c=new AbortController;setTimeout(()=>c.abort(),1800);await fetch(`http://${s}.local:${port}/ping`,{mode:'no-cors',cache:'no-store',signal:c.signal});return location.replace(`http://${s}.local:${port}/${h}`)}catch{}}
 if(h.startsWith('#p')){history.replaceState(null,'',location.pathname);return pair(h.slice(2)).catch(()=>lost('This code could not be read'))}
 const k=h.match(/^#k([0-9a-f]{8})([0-9a-f]{64})$/);if(k){store.set({id:k[1],key:k[2]});if(!navigator.standalone)history.replaceState(null,'',location.pathname)}
 const m=store.get();if(!m)return lost('Hello');me={id:m.id,key:unhex(m.key),move:m.move};if(m.move)mv=fresh();pc=m.pc||pc;begin()})();
addEventListener('hashchange',()=>{if(location.hash.startsWith('#p'))location.reload()});
})();
