/* Share: files and text between this computer and phones. The preview works on a sample. On a real computer native-share.js puts
   the answers of /usr/lib/updraft/share in its place. */
/* A QR code as a drawing. Bytes, medium safety, up to 106 characters: enough for an address or a Wi-Fi. */
const QR=(()=>{const E=[1],L=[];for(let i=1;i<255;i++){const x=E[i-1]<<1;E[i]=x>255?x^285:x}E.forEach((x,i)=>L[x]=i);
const mul=(a,b)=>a&&b?E[(L[a]+L[b])%255]:0,SIZE=[[16,10,1],[28,16,1],[44,26,1],[64,18,2],[86,24,2],[108,16,4]];
const rest=(d,n)=>{let g=[1];for(let i=0;i<n;i++)g=[...g,0].map((x,j)=>x^(j?mul(g[j-1],E[i]):0));const r=[...d,...Array(n).fill(0)];for(let i=0;i<d.length;i++){const f=r[i];if(f)for(let j=0;j<=n;j++)r[i+j]^=mul(g[j],f)}return r.slice(d.length)};
return(text,only)=>{const b=[...new TextEncoder().encode(text)],v=SIZE.findIndex(([n])=>b.length+2<=n)+1;if(!v)throw Error('Too long for a code.');const[room,ec,blocks]=SIZE[v-1],N=17+4*v;
 let bits='0100'+b.length.toString(2).padStart(8,'0')+b.map(x=>x.toString(2).padStart(8,'0')).join('')+'0000';bits=bits.slice(0,room*8).padEnd(Math.ceil(Math.min(bits.length,room*8)/8)*8,'0');const d=bits.match(/.{8}/g).map(x=>parseInt(x,2));for(let i=0;d.length<room;i++)d.push(i%2?17:236);
 const parts=[...Array(blocks)].map((_,i)=>d.slice(i*room/blocks,(i+1)*room/blocks)),tails=parts.map(p=>rest(p,ec)),mix=l=>l[0].flatMap((_,i)=>l.map(p=>p[i])),all=[...mix(parts),...mix(tails)].map(x=>x.toString(2).padStart(8,'0')).join('')+'0000000';
 const M=[...Array(N)].map(()=>Array(N).fill(0)),F=M.map(r=>r.map(()=>0)),set=(x,y,on)=>{if(x>=0&&y>=0&&x<N&&y<N){M[y][x]=+on;F[y][x]=1}};
 for(const[cx,cy]of[[3,3],[N-4,3],[3,N-4]])for(let y=-4;y<5;y++)for(let x=-4;x<5;x++){const r=Math.max(Math.abs(x),Math.abs(y));set(cx+x,cy+y,r!==2&&r!==4)}
 for(let i=8;i<N-8;i++){if(!F[6][i])set(i,6,i%2===0);if(!F[i][6])set(6,i,i%2===0)}
 if(v>1){const c=4*v+10;for(let y=-2;y<3;y++)for(let x=-2;x<3;x++)set(c+x,c+y,Math.max(Math.abs(x),Math.abs(y))!==1)}
 const info=m=>{let f=m<<10;for(let i=4;i>=0;i--)if(f>>i+10&1)f^=1335<<i;f=(m<<10|f)^21522;const on=i=>f>>i&1;for(let i=0;i<15;i++){const a=i<6?i:i<8?i+1:N-15+i;set(8,a,on(i));const c=i<8?N-1-i:i<9?7:14-i;set(c,8,on(i))}set(8,N-8,1)};info(0);
 let at=0;const D=[];for(let x=N-1;x>0;x-=2){if(x===6)x--;const up=((N-1-x-(x<6?1:0))/2)%2===0;for(let i=0;i<N;i++){const y=up?N-1-i:i;for(const c of[x,x-1])if(!F[y][c])D.push([c,y,+(all[at++]||0)])}}
 const mask=[(x,y)=>(x+y)%2,(x,y)=>y%2,x=>x%3,(x,y)=>(x+y)%3,(x,y)=>((y>>1)+Math.floor(x/3))%2,(x,y)=>x*y%2+x*y%3,(x,y)=>(x*y%2+x*y%3)%2,(x,y)=>((x+y)%2+x*y%3)%2];
 const cost=()=>{let s=0,dark=0;for(const T of[M,M[0].map((_,i)=>M.map(r=>r[i]))])for(const r of T){const l=r.join('');for(const m of l.matchAll(/0{5,}|1{5,}/g))s+=m[0].length-2;for(const p of['10111010000','00001011101'])for(let i=l.indexOf(p);i>=0;i=l.indexOf(p,i+1))s+=40}
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){dark+=M[y][x];if(x&&y&&M[y][x]===M[y][x-1]&&M[y][x]===M[y-1][x]&&M[y][x]===M[y-1][x-1])s+=3}return s+Math.floor(Math.abs(dark/N/N*20-10))*10};
 let best=null;for(let m=0;m<8;m++){if(only!==undefined&&m!==only)continue;for(const[x,y,on]of D)M[y][x]=on^(mask[m](x,y)===0);info(m);const c=cost();if(!best||c<best[0])best=[c,M.map(r=>r.slice())]}
 return best[1]}})();
const qrPic=text=>{const m=QR(text),n=m.length+8;return`<svg class="shqr" viewBox="0 0 ${n} ${n}" role="img" aria-label="A code for the camera of the phone" shape-rendering="crispEdges"><rect width="${n}" height="${n}" rx="2" fill="#fff"/><path fill="#0a1030" d="${m.map((r,y)=>r.map((on,x)=>on?`M${x+4} ${y+4}h1v1h-1z`:'').join('')).join('')}"/></svg>`};

Object.assign(G,{no:'<path d="M4 4l8 8M12 4l-8 8"/>',back:'<path d="M13 8H3M7 4 3 8l4 4"/>',phone:'<rect x="4.500" y="1.700" width="7" height="12.600" rx="1.700"/><path d="M7.300 12h1.400"/>',lap:'<rect x="2.800" y="3" width="10.400" height="7.500" rx="1.200"/><path d="M1.300 13h13.400"/>',plus:'<path d="M8 3v10M3 8h10"/>',gear:'<circle cx="8" cy="8" r="2.200"/><path d="M8 1.800v1.800M8 12.400v1.800M1.800 8h1.800M12.400 8h1.800M3.600 3.600l1.300 1.300M11.100 11.100l1.300 1.300M3.600 12.400l1.300-1.300M11.100 4.900l1.300-1.300"/>'});
ART.share=['#1c9cff','#1746c9',`<rect ${H} x="10" y="14" width="19" height="14" rx="2.500"/><path ${H} d="M8 30.500h16v3H11a3 3 0 0 1-3-3Z"/><rect ${W} x="27" y="17" width="11.500" height="20" rx="3"/><path stroke="#1746c9" stroke-width="2" stroke-linecap="round" d="M31.500 33.500h2.500"/>`];
ORDER.splice(ORDER.indexOf('store')+1,0,'share');PIN.splice(PIN.indexOf('store')+1,0,'share');CORE.push('share');
const SHARE={real:false,d:{on:true,nearby:true,name:'',quick:true,phones:[],pair:null,jobs:[],error:'',at:['192.168.1.20']},picked:[],at:'air',write:false,text:'',got:null,bad:'',busy:false,wifi:null,step:0,sure:'',place:()=>'home',ap:()=>true,called:''};
{
const X=SHARE,D=()=>X.d,many=(n,w)=>`${n} ${w}${n===1?'':'s'}`,kindOf=f=>/\.(jpe?g|png|gif|webp|heic|svg)$/i.test(f)?'image':/\.(mp4|mov|mkv|webm|avi)$/i.test(f)?'film':/\.(mp3|m4a|wav|flac|ogg)$/i.test(f)?'audio':/\.(zip|gz|7z|rar)$/i.test(f)?'zip':/\/$/.test(f)?'folder':'doc';
const mb=n=>n<1000?n+' bytes':n<1e6?Math.round(n/1e3)+' KB':n<1e9?(n/1e6).toFixed(n<1e7?1:0)+' MB':(n/1e9).toFixed(1)+' GB';
const bt=(k,t,c='',x='')=>`<button class="btn ${c}" data-sh="${k}" ${x}>${t}</button>`,pct=j=>j.total?Math.min(100,j.done/j.total*100):j.state==='done'?100:0;
const what=j=>{const all=p=>j.files.length&&j.many===j.files.length&&j.files.every(f=>p.test(kindOf(f.name)));return j.dir==='text'?'Text':j.many===1?j.files[0].name:many(j.many,all(/image/)?'photo':'file')};
const HOW={ask:j=>j.dir==='up'?'Waiting for your answer':X.d.phones.find(p=>p.id===j.phone)?.here?`Waiting for a yes on ${j.who}`:`Open the page on ${j.who} to get it`,go:j=>j.dir==='down'&&!j.done?`${j.who} said yes`:`${j.dir==='up'?'From':'To'} ${j.who}, ${mb(j.done)} of ${mb(j.total)}`,done:j=>j.dir==='up'?`From ${j.who}`:`On ${j.who}`,text:j=>`Text for ${j.who}`,no:j=>j.dir==='up'?'You said no':`${j.who} said no`,late:()=>'Nobody answered',failed:()=>'It broke off. Try once more.',stopped:()=>'Stopped'};
/* What phones need to reach this computer, when something is in the way. */
const block=()=>X.wifi?null:X.place()==='pub'?['Phones cannot reach you here','This network is marked as a public place, so nobody on it can see this computer.',bt('home','This is my home network')]:X.place()==='cut'?['Everything is blocked','The firewall lets nothing in or out at the moment.',bt('guard','Open Protection')]:X.place()==='none'?['Not on a network','Connect to your Wi-Fi, or let this computer make its own.','']:null;
const pairing=p=>{const wifi=X.wifi&&X.step===0&&p.stage==='code';
 return p.stage==='match'?`<div class="shpair one"><div><h3>${{iphone:'An iPhone',ipad:'An iPad',android:'An Android phone'}[p.kind]||'A phone'} wants to join</h3><p>Does it show this number too?</p><p class="shnum">${esc(p.number)}</p><label>Call it <input class="field" id="shname" maxlength="40" value="${esc(X.called||p.name)}" autocomplete="off"></label><div class="row">${bt('let','Yes, let it in','w')}${bt('nolet','No')}</div></div></div>`:
 p.stage==='in'?`<div class="shpair one"><div><i class="shok">${g('yes')}</i><h3>${esc(D().phones.find(x=>x.name===(X.called||p.name))?.name||'The phone')} is in</h3><p>It is remembered, so you will not need the code again.</p><div class="row">${bt('close','Done','w')}</div></div></div>`:
 `<div class="shpair">${qrPic(wifi?X.wifi.code:p.url)}<div><h3>${X.wifi?wifi?'1. Join':'2. Open the page':'Add a phone'}</h3><p>${wifi?`This computer made its own Wi-Fi, <b>${esc(X.wifi.name)}</b>. Point the phone's camera at the code to join it.`:"Point the phone's camera at the code and tap the link. There is no app to install."}</p><div class="row">${wifi?bt('step','Next','w'):X.wifi?'':X.ap()?bt('wifi',X.busy?'One moment':'No Wi-Fi here?','',X.busy?'disabled':''):''}${!X.real&&!wifi?bt('demo','I pointed it here','w'):''}${bt('close','Close')}</div></div></div>`};
const spot=(n,i)=>{const w=n>4?16:n>2?24:32,k=i-(n-1)/2;return`left:${50+k*w}%;top:${30+Math.abs(k)*(n>4?6:9)}%`};
const air=()=>{const d=D(),b=block(),l=d.phones.slice(0,6);
 if(!d.on)return`<div class="shhello"><h3>Sharing is off</h3><p>No phone can reach this computer.</p>${bt('on','Turn on','w')}</div>`;
 if(d.pair)return pairing(d.pair);
 if(b)return`<div class="shhello"><h3>${b[0]}</h3><p>${b[1]}</p><div class="row">${b[2]}${X.ap()?bt('wifi',X.busy?'One moment':'Make its own Wi-Fi','w',X.busy?'disabled':''):''}</div></div>`;
 if(!l.length)return`<div class="shhello"><h3>Share with your phone</h3><p>Photos, files and text, both ways and at the same time. They go straight from one to the other, not through the internet.</p>${bt('add',g('plus')+'Add a phone','w')}</div>`;
 return`<h3>${X.write?'Who gets the text?':X.picked.length?'Who gets it?':'Pick files below, or tap a phone'}</h3>${l.map((p,i)=>{const j=d.jobs.filter(j=>j.phone===p.id&&j.state==='go'),w=d.jobs.find(j=>j.phone===p.id&&j.state==='ask');return`<button class="shman ${p.here?'':'off'}" data-sh="to:${p.id}" style="${spot(l.length,i)}"><i class="${j.length?'go':''}" data-ring="${j.map(x=>x.id).join()}"><u>${g(p.kind==='other'?'lap':'phone')}</u></i><b>${esc(p.name)}</b><small>${j.length>1?'Both ways':j.length?j[0].dir==='up'?'Receiving':'Sending':w?'Waiting for a yes':p.here?'Ready':'Page is closed'}</small></button>`}).join('')}`};
const jobs=()=>{const l=D().jobs.filter(j=>j.state!=='text').slice(0,6);return l.length?`<h4>Just now</h4><div class="shjobs">${l.map(j=>`<div>${KIND[j.dir==='text'?'doc':j.files.length&&new Set(j.files.map(f=>kindOf(f.name))).size===1?kindOf(j.files[0].name):'folder']}<span><b>${esc(what(j))}</b><small data-say="${j.id}">${esc(HOW[j.state](j))}</small>${j.state==='go'?`<span class="bar"><i data-bar="${j.id}"></i></span>`:''}</span>${['ask','go'].includes(j.state)?bt((j.dir==='up'&&j.state==='ask'?'no:':'stop:')+j.id,j.dir==='up'&&j.state==='ask'?'Say no':'Stop'):j.state==='done'&&j.dir==='up'&&j.where?bt('show:'+j.id,'Open'):''}</div>`).join('')}</div>`:''};
const low=()=>`${X.got?`<div class="box shgot"><h4>Text from ${esc(X.got.who)}</h4><p id="shgot">${esc(X.got.text.slice(0,600))}</p><div class="row">${bt('copy',X.got.copied?'Copied':'Copy','p')}${/^https:\/\/\S+$/.test(X.got.text.trim())?bt('link','Open the link'):''}${bt('seen','Close')}</div></div>`:''}
 ${X.write?`<div><h4>Text for a phone</h4><textarea class="field" id="shwords" aria-label="Text for the phone" placeholder="A link, a code, a note">${esc(X.text)}</textarea><p class="soft">Then tap the phone that gets it.</p><div class="row">${bt('nowrite','Cancel')}</div></div>`:
 `<div class="shhead"><h4>${X.picked.length?`${many(X.picked.length,'file')} ready to send`:'Send from this computer'}</h4><div class="row">${bt('pick',X.picked.length?'Add more':'Choose files',X.picked.length?'':'p')}${X.picked.length?bt('clear','Clear'):bt('write','Send text')}</div></div>${X.picked.length?`<div class="shfiles">${X.picked.slice(0,8).map((f,i)=>`<button data-sh="out:${i}" title="Take it off the list" aria-label="Take ${esc(f.name)} off the list">${KIND[f.dir?'folder':kindOf(f.name)]}<b>${esc(f.name)}</b>${g('no')}</button>`).join('')}${X.picked.length>8?`<p>and ${X.picked.length-8} more</p>`:''}</div>`:''}`}
 ${jobs()}${D().quick&&!X.write&&!D().jobs.length?`<p class="soft">Android phones can also use their own Share menu. Tap Quick Share there and pick <b>${esc(D().name)}</b>.</p>`:''}`;
const phones=()=>{const d=D();return`<div class="shset"><div class="row">${bt('air',g('back')+'Back')}</div><h3>Phones</h3>${d.phones.length?`<div class="group">${d.phones.map(p=>`<div class="opt shph"><div><b>${esc(p.name)}</b><small>${p.here?'Here now':p.seen?'Last here '+new Date(p.seen*1000).toLocaleDateString([],{day:'numeric',month:'long'}):'Not here yet'}</small></div>${X.sure===p.id?`<div class="row">${bt('drop:'+p.id,'Yes, forget it','p')}${bt('keep','Cancel')}</div>`:`<div class="row"><label class="shal"><input type="checkbox" data-always="${p.id}" ${p.always?'checked':''}>Always say yes</label>${bt('sure:'+p.id,'Forget')}</div>`}</div>`).join('')}</div>`:'<p class="soft">No phone yet.</p>'}<div class="row">${bt('add',g('plus')+'Add a phone','p')}</div>
 <h3>Sharing</h3><div class="group">${opt('Share with phones',d.on?'Only on your home network, or on the Wi-Fi this computer makes':'No phone can reach this computer',sw2('on','Share with phones',d.on))}${opt("Show up in Android's Share menu",'Every phone on your home network can ask. Nothing arrives without your yes.',sw2('nearby',"Show up in Android's Share menu",d.nearby,!d.on))}</div></div>`};
const sw2=(k,t,on,dis)=>`<button class="switch" role="switch" aria-label="${esc(t)}" aria-checked="${!!on}" data-sh="set:${k}" ${dis?'disabled':''}></button>`;
const page=()=>X.at==='phones'?phones():`<div class="shair"><svg viewBox="0 0 720 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${[330,245,160].map((r,i)=>`<circle cx="360" cy="372" r="${r}" fill="${['#2553dc','#2f66ee','#4a83f7'][i]}"/>`).join('')}</svg>${air()}${D().pair||!D().phones.length?'':`<div class="shtop">${bt('phones',g('gear')+'Phones')}${bt('add',g('plus')+'New')}</div>`}${D().pair?'':`<div class="shme"><i>${g('lap')}</i><b>${esc(D().name||'This computer')}</b></div>`}${X.wifi?`<div class="shwifi">${g('net')}<span>On its own Wi-Fi, <b>${esc(X.wifi.name)}</b></span>${bt('nowifi','Stop')}</div>`:''}</div>
 <div class="shlow">${X.bad||D().error?`<p class="shbad" role="alert">${esc(X.bad||D().error)}</p>`:''}${low()}</div>`;
/* Numbers that move all the time are put in place without drawing the page again. */
const still=h=>h.replace(/(<small data-say="\w+">)[^<]*(, [^<]*? of [^<]*| said yes)/g,'$1');
const nums=b=>{for(const j of D().jobs)if(j.state==='go'){const s=$(`[data-say="${j.id}"]`,b),i=$(`[data-bar="${j.id}"]`,b);if(s)s.textContent=HOW.go(j);if(i)i.style.width=pct(j)+'%'}b.querySelectorAll('[data-ring]').forEach(r=>{const l=D().jobs.filter(j=>r.dataset.ring.split(',').includes(j.id)&&j.state==='go');if(l.length)r.style.setProperty('--p',l.reduce((n,j)=>n+pct(j),0)/l.length)})};
APPS.share={t:'Share',w:720,h:680,d:'Files and text between this computer and phones',draw(b,w){X.opened?.();const h=page(),t=b.ownerDocument.activeElement,id=t&&b.contains(t)?t.id:'',at=id&&t.selectionStart,y=$('.shall',b)?.scrollTop||0;w.shh=still(h);b.innerHTML=`<div class="shall">${h}</div>`;$('.shall',b).scrollTop=y;nums(b);if(id){const n=$('#'+id,b);n?.focus();n?.setSelectionRange?.(at,at)}
 b.onclick=e=>{const a=e.target.closest('[data-sh]')?.dataset.sh;if(a)press(a,b)};b.oninput=e=>{if(e.target.id==='shwords')X.text=e.target.value;if(e.target.id==='shname')X.called=e.target.value};
 b.onchange=e=>{const i=e.target.dataset.always;if(i)run('change',i,'always',e.target.checked)};b.onkeydown=e=>{if(e.key==='Enter'&&e.target.id==='shname')press('let',b)}}};
X.draw=()=>redraw('share');
X.changed=()=>{ask();const w=wins.get('share');if(w){if(w.shh!==still(page()))X.draw();else nums(w.body)}};
/* The firewall decides whether phones can get here, so its answers change this page too. */
{const c=GUARD.changed;GUARD.changed=()=>{c();X.changed()}}
const run=async(op,...a)=>{X.bad='';try{const r=await X.do(op,...a);if(r&&r.phones)X.d=r;X.changed();return r??true}catch(e){if(wins.get('share'))X.bad=e.message;else toast('That did not work',e.message);X.changed();return null}};
X.run=run;
const press=(a,b)=>{const i=a.indexOf(':'),k=i<0?a:a.slice(0,i),x=i<0?'':a.slice(i+1);({
 add(){X.at='air';X.called='';X.step=0;X.draw();if(!X.wifi&&block())return;run('code',X.wifi?.ip||'')},close(){run('close')},on(){run('switch','on',true)},phones(){X.at='phones';X.sure='';X.draw()},air(){X.at='air';X.draw()},
 let(){const n=$('#shname',b)?.value||'';run('let',true,n)},nolet(){run('let',false)},step(){X.step=1;X.draw()},
 async wifi(){X.busy=true;X.bad='';X.draw();try{X.wifi=await X.own(true);X.step=0;X.busy=false;await run('code',X.wifi.ip)}catch(e){X.busy=false;X.wifi=null;X.bad=e.message;X.draw()}},async nowifi(){const w=X.wifi;X.wifi=null;X.draw();run('close');try{await X.own(false)}catch(e){X.wifi=w;X.bad=e.message;X.draw()}},
 async home(){await GUARD.run('place','set','place','home');X.changed()},guard(){openApp('guard')},
 pick(){X.pick()},clear(){X.picked=[];X.draw()},out(){X.picked.splice(+x,1);X.draw()},write(){X.write=true;X.draw();$('#shwords',b)?.focus()},nowrite(){X.write=false;X.text='';X.draw()},
 async to(){const p=D().phones.find(p=>p.id===x);if(!p)return;if(X.write){if(!X.text.trim())return $('#shwords',b)?.focus();if(await run('words',x,X.text)){X.write=false;X.text='';X.draw();toast('Text sent',`It is on ${p.name}.`)}return}
  if(!X.picked.length)return X.pick(x);X.send(x)},
 stop(){run('stop',x)},no(){run('answer',x,false)},show(){const j=D().jobs.find(j=>j.id===x);if(j)X.open(j.where)},copy(){X.copy(X.got.text);X.got.copied=true;X.draw()},link(){X.link(X.got.text.trim())},seen(){X.got=null;X.draw()},
 sure(){X.sure=x;X.draw()},keep(){X.sure='';X.draw()},drop(){X.sure='';run('drop',x)},set(){run('switch',x,!D()[x])},demo(){X.demo?.()}})[k]?.()};
X.send=async to=>{const l=X.picked;X.picked=[];if(!await run('send',to,l.map(f=>f.path))){X.picked=l;X.draw()}};
/* Files that another program hands over, such as Send to in Files. */
X.hand=l=>{for(const f of l)if(!X.picked.some(x=>x.path===f.path))X.picked.push(f);X.write=false;X.at='air';if(!wins.get('share'))openApp('share');else{focusWin(wins.get('share'));X.draw()}};

/* ---------- the question when a phone wants to send something ---------- */
document.body.insertAdjacentHTML('beforeend','<div id="shask" role="alertdialog" aria-live="polite" hidden></div>');
let asked='',always=false;
const ask=()=>{const l=D().jobs.filter(j=>j.dir==='up'&&j.state==='ask'),j=l[l.length-1],c=$('#shask'),s=j?j.id+l.length+always:'';if(s===asked)return;asked=s;c.hidden=!j;document.body.classList.toggle('shares',!!j);if(!j){always=false;return X.shape?.()}
 const known=D().phones.some(p=>p.id===j.phone);
 c.innerHTML=`${j.pics.length?`<div class="shthumb">${j.pics.map(p=>`<img src="${esc(p)}" alt="">`).join('')}</div>`:`<i class="shbig">${g('phone')}</i>`}<div><b>${esc(j.who)} wants to send ${j.files.length===1&&j.files[0].name==='Text'&&!j.total?'text':esc(what(j))}</b><small>${j.total?mb(j.total):''}${j.pin?`${j.total?'. ':''}Its screen must show <b>${esc(j.pin)}</b>`:''}</small>${known?`<label><input type="checkbox" ${always?'checked':''}>Always say yes to this phone</label>`:''}<div class="row"><button class="btn p" data-v="1">Accept</button><button class="btn" data-v="">No</button></div>${l.length>1?`<small>${many(l.length-1,'more question')} after this</small>`:''}</div>`;
 c.setAttribute('aria-label',c.querySelector('b').textContent);c.dataset.id=j.id;root.style.setProperty('--share',c.offsetHeight+'px');X.shape?.()};
$('#shask').onclick=e=>{const v=e.target.closest('button')?.dataset.v,c=$('#shask');if(v===undefined)return;const yes=!!v,a=!!$('input',c)?.checked;always=false;run('answer',c.dataset.id,yes,yes&&a?true:null)};
$('#shask').onchange=e=>{always=e.target.checked};

/* What the program says by itself. */
X.heard=m=>{if(m.ev==='state'){delete m.ev;X.d=m;return X.changed()}
 const j=m.id&&D().jobs.find(j=>j.id===m.id),n=j?what(j):m.many===1?m.first:many(m.many,'file');
 if(m.ev==='arrived')toast(`${n} from ${m.who}`,m.mixed?'Saved in your folders.':`Saved in ${m.folder}.`,'Open',()=>X.open(m.where));
 if(m.ev==='given')toast(`${n} ${m.many===1?'is':'are'} on ${m.who}`);
 if(m.ev==='text'){X.got={who:m.who,text:m.text,copied:true};X.copy(m.text);toast(`Text from ${m.who}`,'It is copied. Paste it anywhere.','See',()=>openApp('share'));X.changed()}};

/* ---------- the sample ---------- */
if(!X.real){const nap=t=>new Promise(r=>setTimeout(r,t));let n=0;
X.d.name='Harbour laptop';X.d.phones=[{id:'a',name:"Dana's iPhone",kind:'iphone',here:true,always:false,seen:Date.now()/1000},{id:'b',name:'Galaxy',kind:'android',here:true,always:false,seen:Date.now()/1000}];
const FILES=[['Mountain walk.mp4',412e6],['Garden plan.png',21e5],['Holiday budget.xlsx',18e3],['Logo sketches.zip',84e6]],sky=(a,b)=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><path fill="${a}" d="M0 0h60v60H0z"/><circle cx="20" cy="21" r="8" fill="#fff" opacity=".85"/><path d="M0 42c16-12 30 6 60-6v24H0Z" fill="${b}"/></svg>`);
const move=async j=>{j.state='go';while(j.state==='go'&&j.done<j.total){j.done=Math.min(j.total,j.done+j.total/45);X.changed();await nap(90)}if(j.state==='go'){j.state='done';X.changed();X.heard(j.dir==='up'?{ev:'arrived',id:j.id,who:j.who,many:j.many,first:j.files[0].name,folder:'Pictures',where:'pics'}:{ev:'given',id:j.id,who:j.who,many:j.many,first:j.files[0].name})}};
const make=(p,dir,files,pics=[])=>{const j={id:'s'+ ++n,phone:p.id,who:p.name,dir,state:'ask',files:files.map(([name,size])=>({name,size,done:0})),many:files.length,total:files.reduce((n,f)=>n+f[1],0),done:0,pics,pin:'',where:'pics'};X.d.jobs.unshift(j);return j};
X.pick=to=>{const f=FILES[X.picked.length%FILES.length];X.picked.push({name:f[0],path:f[0]});if(to)return X.send(to);X.draw()};X.open=()=>openApp('files','pics');X.copy=t=>navigator.clipboard?.writeText(t).catch(()=>{});X.link=u=>window.open(u,'_blank','noopener');
X.own=async on=>{await nap(500);return on?{name:'Upario 4K7T',ip:'10.42.0.1',code:'WIFI:T:WPA;S:Upario 4K7T;P:sample1234;;'}:null};
X.demo=()=>{const p=X.d.pair;Object.assign(p,{stage:'match',number:'47 12',name:'iPhone',kind:'iphone'});X.changed()};
X.do=async(op,...a)=>{const d=X.d,p=d.phones.find(x=>x.id===a[0]),j=d.jobs.find(x=>x.id===a[0]);
 if(op==='code')d.pair={url:`http://${a[0]||'192.168.1.20'}:53317/#pThisIsOnlyASampleCode`,stage:'code',number:'',name:'',kind:''};
 if(op==='close')d.pair=null;
 if(op==='let'){if(a[0]){d.phones.push({id:'n'+ ++n,name:a[1]||'iPhone',kind:'iphone',here:true,always:false,seen:Date.now()/1000});d.pair.stage='in'}else d.pair=null}
 if(op==='switch')d[a[0]]=a[1];if(op==='change')p[a[1]]=a[2];if(op==='drop')d.phones=d.phones.filter(x=>x!==p);if(op==='stop')j.state='stopped';
 if(op==='answer'){if(a[2])d.phones.find(x=>x.id===j.phone).always=true;if(a[1])move(j);else j.state='no'}
 if(op==='send'){const s=make(p,'down',a[1].map(f=>FILES.find(x=>x[0]===f)));nap(1400).then(()=>s.state==='ask'&&move(s));return s.id}
 return d};
/* A phone asks once, some time after Share is opened for the first time. */
let once=false;X.opened=()=>{if(once||X.real)return;once=true;setTimeout(()=>{make(X.d.phones[0]||{id:'q',name:'Pixel'},'up',[['IMG_2041.jpg',31e5],['IMG_2042.jpg',28e5],['IMG_2043.jpg',34e5]],[sky('#ffb057','#2f7dff'),sky('#74a8ff','#16c2ff'),sky('#c9b6ff','#5a4fcf')]);X.changed()},6000)};
}
}
