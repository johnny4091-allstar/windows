/* App Depot, and the add-ons Updraft brings itself: desktop widgets, wallpaper packs, icon shapes, moving backgrounds and sounds.
   The programs of other makers are listed in programs.js. On a real computer native.js installs them; here they can be added to see where they go. */

/* ---------- pictures for things that have no logo of their own ---------- */
Object.assign(ART,{
  codec:['#7b478e','#472057',`<rect ${H} x="10.500" y="13.500" width="27" height="21" rx="4"/><path ${W} d="M20.500 18.800v10.400a1.300 1.300 0 0 0 2 1.100l8.300-5.200a1.300 1.300 0 0 0 0-2.200l-8.300-5.200a1.300 1.300 0 0 0-2 1.100Z"/>`],
  preview:['#4d9a74','#23654a',`<rect ${H} x="15" y="11" width="22" height="19" rx="3.500"/><rect ${W} x="11" y="17" width="22" height="19" rx="3.500"/><path fill="#23654a" d="m13.500 33 5-6 3.500 4 2.500-2.500 5.500 4.500Z"/>`],
  zip:['#b5722f','#6b3f0f',`<path ${W} d="M14.500 14a3 3 0 0 1 3-3h13a3 3 0 0 1 3 3v20a3 3 0 0 1-3 3h-13a3 3 0 0 1-3-3Z"/><path d="M24 11v13" stroke="#6b3f0f" stroke-width="3.400" stroke-dasharray="2.600 2.600"/><rect x="21" y="25" width="6" height="8" rx="2" fill="#6b3f0f"/>`],
  fonts:['#4b5c66','#1c272d',`<path ${L} stroke-width="3.200" d="m12.500 34 7.500-20 7.500 20M15 27.500h10"/><circle ${L} opacity=".65" stroke-width="2.800" cx="33" cy="30" r="3.800"/><path ${L} opacity=".65" stroke-width="2.800" d="M36.800 25.500V34"/>`],
  spell:['#3f80bd','#1d4a7a',`<path ${L} stroke-width="3.200" d="m12.500 28 6-15 6 15M14.500 23.500h8"/><path ${L} opacity=".7" stroke-width="3.200" d="m21 33.500 4 4 9.500-10.500"/>`],
  scan:['#2f86a8','#0f415a',`<path ${H} d="M15 12h18v9H15Z"/><rect ${W} x="10.500" y="21" width="27" height="13" rx="3"/><path stroke="#0f415a" stroke-width="2.400" stroke-linecap="round" d="M15.500 29h17"/>`],
  java:['#c0483a','#7c2218',`<path ${W} d="M13 22h18v8a6 6 0 0 1-6 6h-6a6 6 0 0 1-6-6Z"/><path ${L} stroke-width="2.800" d="M31 24h2a3.500 3.500 0 0 1 0 7h-2"/><path ${L} opacity=".6" stroke-width="2.600" d="M18.500 18c-1.500-2 1.500-3.500 0-6M25 18c-1.500-2 1.500-3.500 0-6"/>`],
  boost:['#c9622f','#8b3a14',`<path ${W} d="M26 10.500 14.500 26H23l-1.500 11.500L33.500 22H25Z"/>`],
  wclock:['#4b5c66','#1c272d',`<rect ${H} x="10" y="14" width="28" height="20" rx="4.500"/><path ${L} stroke-width="3" d="M24 18.500V24l4 2.500"/>`],
  wmonth:['#cd5846','#86281b',`<rect ${H} x="11" y="12" width="26" height="24" rx="4"/><path ${L} stroke-width="3" d="M17 20h.1M24 20h.1M31 20h.1M17 26h.1M24 26h.1M31 26h.1M17 32h.1M24 32h.1"/>`],
  wnote:['#d59a35','#a2660f',`<path ${W} d="M12 14a2.500 2.500 0 0 1 2.500-2.500h19A2.500 2.500 0 0 1 36 14v14l-8.500 8.500h-13A2.500 2.500 0 0 1 12 34Z"/><path fill="#a2660f" opacity=".5" d="M27.500 36.500V30a2 2 0 0 1 2-2H36Z"/>`],
  wtasks:['#3f9b6c','#1a5a39',`<path ${L} stroke-width="3" d="m12 17 2.500 2.500 4-5M12 29l2.500 2.500 4-5"/><path ${L} opacity=".6" stroke-width="3" d="M24 17.500h12M24 29.500h12"/>`],
  wsystem:['#7c8f55','#44562a',`<rect ${L} stroke-width="2.800" x="10.500" y="17" width="24" height="14" rx="3.500"/><rect ${W} x="14" y="20.500" width="12" height="7" rx="1.500"/><path ${L} stroke-width="3" d="M38 22.500v3"/>`],
  wcount:['#9560a6','#5f3373',`<path ${W} d="M16 11h16v4.500c0 4-4 6-4 8.500s4 4.500 4 8.500V37H16v-4.500c0-4 4-6 4-8.500s-4-4.500-4-8.500Z"/><path fill="#5f3373" d="M19 34c0-2.500 5-3.500 5-6 0 2.500 5 3.500 5 6Z"/>`],
  peaks:['#5f6fc0','#7c2716',`<circle ${H} cx="31" cy="17" r="4"/><path ${W} d="M9.500 35 20 18l6 9.500 3-4L38.500 35Z"/>`],
  contours:['#2f9d7a','#0f3f4a',`<ellipse ${L} stroke-width="2.200" cx="24" cy="24" rx="5" ry="3.500"/><ellipse ${L} opacity=".75" stroke-width="2.200" cx="24" cy="24.500" rx="10" ry="7.500"/><ellipse ${L} opacity=".5" stroke-width="2.200" cx="24" cy="25" rx="15" ry="11.500"/>`],
  blocks:['#e2813f','#8a3a5a',`<path ${W} d="M11 11h12.500v12.500A12.500 12.500 0 0 1 11 11Z"/><circle ${H} cx="31" cy="17.500" r="6.300"/><path ${H} d="M11 37h12.500V24.500Z"/><path ${W} d="M37 37H24.500A12.500 12.500 0 0 1 37 24.500Z"/>`],
  shapes:['#6d7c82','#3d4a50',`<rect ${W} x="11" y="11" width="11.500" height="11.500" rx="1.500"/><circle ${W} cx="31.300" cy="16.800" r="5.800"/><rect ${H} x="11" y="25.500" width="11.500" height="11.500" rx="4"/><rect ${H} x="25.500" y="25.500" width="11.500" height="11.500" rx="4"/>`],
  snow:['#6aa5c9','#27587d',`<path ${L} stroke-width="2.800" d="M24 11v26M12.700 17.500l22.600 13M35.300 17.500l-22.600 13M20.500 13.500 24 17l3.500-3.500M20.500 34.500 24 31l3.500 3.500"/>`],
  fireflies:['#3d5a3a','#13261b',`<circle cx="17" cy="19" r="3" fill="#ffe08a"/><circle cx="17" cy="19" r="6.500" fill="#ffe08a" opacity=".25"/><circle cx="31" cy="27" r="3.600" fill="#ffe08a"/><circle cx="31" cy="27" r="8" fill="#ffe08a" opacity=".25"/><circle cx="19" cy="34" r="2" fill="#ffe08a" opacity=".8"/>`],
  sounds:['#bd4a6d','#751f40',`<path ${W} d="M12 20.500h5l7-6v19l-7-6h-5Z"/><path ${L} opacity=".65" stroke-width="3" d="M29 19.500a6.500 6.500 0 0 1 0 9M33 15.500a12 12 0 0 1 0 17"/>`]});

/* ---------- wallpaper packs, drawn here so they stay sharp on any screen ---------- */
const mixHex=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
const PACKS={
  peaks:{t:'Peaks',v:{Dawn:['#5c7fa3','#f6c9a2','#ffe9c9','#c9a3a0','#2a2f4a'],Dusk:['#2b1f4a','#e2674a','#ffd08a','#8a3f5c','#1a1230'],Moonrise:['#0b1524','#2b4a63','#dfeaf2','#2f4a60','#070d16']},draw([s1,s2,sun,far,near],id){
    const n='k'+(++sid),r=seeded(id==='Dawn'?11:id==='Dusk'?29:47),ridge=(base,amp)=>{let p=[[0,base],[1600,base+amp*.2]];for(let k=0;k<7;k++){const q=[];for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1];q.push(a,[(a[0]+b[0])/2,(a[1]+b[1])/2+(r()-.56)*amp])}q.push(p.at(-1));p=q;amp*=.54}return p.map(q=>q[0].toFixed(0)+' '+q[1].toFixed(0)).join('L')};
    return `<defs><linearGradient id="${n}" x2="0" y2="1"><stop stop-color="${s1}"/><stop offset=".72" stop-color="${s2}"/></linearGradient></defs><path fill="url(#${n})" d="M0 0h1600v1000H0z"/><circle cx="1130" cy="330" r="${id==='Moonrise'?58:84}" fill="${sun}"/>${[0,1,2,3,4].map(i=>`<path fill="${mixHex(far,near,i/4)}" d="M${ridge(500+i*105,310-i*30)}V1000H0Z"/>`).join('')}`}},
  contours:{t:'Contours',v:{Sea:['#0c4a52','#062a33','#7fd0c4'],Sand:['#a9764a','#6a3f26','#ffe3c0'],Ink:['#1b2229','#0c1116','#8da3b4']},draw([a,b,l],id){
    const n='k'+(++sid),r=seeded(id==='Sea'?5:id==='Sand'?17:31),hs=Array.from({length:9},()=>[r()*1700-50,r()*1100-50,130+r()*260,.5+r()*.9]),X=80,Y=50,f=[];for(let y=0;y<=Y;y++)for(let x=0;x<=X;x++)f.push(hs.reduce((s,[p,q,w,h])=>s+h*Math.exp(-((x*20-p)**2+(y*20-q)**2)/(2*w*w)),0));
    const at=(x,y)=>f[y*(X+1)+x],line=v=>{let d='';for(let y=0;y<Y;y++)for(let x=0;x<X;x++){const c=[at(x,y),at(x+1,y),at(x+1,y+1),at(x,y+1)],P=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]],e=[];for(let i=0;i<4;i++){const j=(i+1)%4;if((c[i]>v)!==(c[j]>v)){const t=(v-c[i])/(c[j]-c[i]);e.push(((P[i][0]+(P[j][0]-P[i][0])*t)*20).toFixed(1)+' '+((P[i][1]+(P[j][1]-P[i][1])*t)*20).toFixed(1))}}for(let i=0;i+1<e.length;i+=2)d+=`M${e[i]}L${e[i+1]}`}return d};
    return `<defs><linearGradient id="${n}" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><path fill="url(#${n})" d="M0 0h1600v1000H0z"/><g fill="none" stroke="${l}" stroke-linecap="round">${Array.from({length:17},(_,i)=>`<path stroke-width="${i%5===0?2.6:1.3}" opacity="${i%5===0?.6:.34}" d="${line(.12+i*.13)}"/>`).join('')}</g>`}},
  blocks:{t:'Blocks',v:{Warm:['#7a2f2a','#c4572f','#e0a04a','#f0dcb8','#3a1f2a'],Cool:['#1d4a63','#2f86a8','#7fbfb4','#dfeee6','#12283a'],Stone:['#4a5358','#6d777b','#9aa39f','#c9cfca','#30383c']},draw(c,id){
    const r=seeded(id==='Warm'?7:id==='Cool'?23:41),T=200;let o=`<path fill="${c[4]}" d="M0 0h1600v1000H0z"/>`;for(let y=0;y<5;y++)for(let x=0;x<8;x++){const p=c[Math.floor(r()*5)],q=c[Math.floor(r()*5)],k=Math.floor(r()*6),X=x*T,Y=y*T,a=Math.floor(r()*4)*90;o+=`<g transform="translate(${X+T/2} ${Y+T/2}) rotate(${a})"><path fill="${p}" d="M-100-100H100V100H-100z"/>${[`<path fill="${q}" d="M-100-100H100A200 200 0 0 1-100 100Z"/>`,`<circle fill="${q}" r="70"/>`,`<path fill="${q}" d="M-100-100H100L-100 100Z"/>`,`<path fill="${q}" d="M-100-100A100 100 0 0 1-100 100Z"/><path fill="${q}" d="M0-100A100 100 0 0 1 0 100Z"/>`,'',`<path fill="${q}" d="M-100-100H0V0H100V100H0V0H-100Z"/>`][k]}</g>`}return o}}};
const packKeys=()=>Object.keys(PACKS).filter(k=>S.addons.includes(k)).flatMap(k=>Object.keys(PACKS[k].v).map(v=>[`pk:${k}:${v}`,`${PACKS[k].t} ${v.toLowerCase()}`])), drawn={};
packOf=p=>{const[,k,v]=p.split(':');return PACKS[k]?.v[v]&&S.addons.includes(k)?`<svg class="scene" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${drawn[p]??=PACKS[k].draw(PACKS[k].v[v],v)}</svg>`:''};

/* ---------- widgets: small panels on the desktop ---------- */
const WIDGETS={
  wclock:()=>`<b class="wbig">${clock()}</b><small>${new Date().toLocaleDateString([],{weekday:'long',day:'numeric',month:'long'})}</small>`,
  wmonth:()=>{const n=new Date(),Y=n.getFullYear(),M=n.getMonth();return `<b>${n.toLocaleDateString([],{month:'long'})}</b><div class="cal">${['S','M','T','W','T','F','S'].map(d=>`<i>${d}</i>`).join('')}${'<span></span>'.repeat(new Date(Y,M,1).getDay())}${Array.from({length:new Date(Y,M+1,0).getDate()},(_,i)=>i+1===n.getDate()?`<b>${i+1}</b>`:`<span>${i+1}</span>`).join('')}</div>`},
  wtasks:()=>{const l=dueSoon(),n=today();return `<b>Tasks</b>${l.slice(0,5).map(t=>`<label><button class="dot" data-done="${t.id}" role="checkbox" aria-checked="false" aria-label="${esc(t.x)}"></button><span>${esc(t.x)}</span>${t.due?`<small class="${t.due<n?'late':''}">${niceDay(t.due)}</small>`:''}</label>`).join('')||'<small>Nothing to do.</small>'}${l.length>5?`<small>and ${l.length-5} more</small>`:''}<button class="btn" data-o="tasks">Open Tasks</button>`},
  wsystem:()=>`<div class="wsys">${batt.none?'':`<span>${battIcon()}<b>${Math.round(batt.level*100)}%</b><small>${batt.charging?'Charging':'Battery'}</small></span>`}<span>${g(online()?'net':'off')}<b>${online()?'Online':'Offline'}</b><small>${esc(S.wifi.net||'No network')}</small></span></div>`,
  wcount:()=>{const n=today(),e=[...(S.apps.dates?.l||[])].filter(x=>x.d>=n).sort((a,b)=>a.d<b.d?-1:1)[0],k=e&&dayGap(n,e.d);return e?`<b class="wbig">${k||'Today'}${k?`<small>${k===1?' day':' days'}</small>`:''}</b><small>${k?'until ':''}${esc(e.x)}</small>`:'<b>Countdown</b><small>Add a date to count down to.</small><button class="btn" data-o="dates">Add a date</button>'},
  wnote:()=>''};
widgets=()=>{const d=desktopDoc(),box=d&&$('#widgets',d);if(!box)return;const l=Object.keys(WIDGETS).filter(k=>S.addons.includes(k)),key=l.join();d.body.classList.toggle('hasw',!!l.length);
  if(box.dataset.key!==key){box.dataset.key=key;box.innerHTML=l.map(k=>`<section data-w="${k}">${k==='wnote'?'<textarea aria-label="Sticky note" placeholder="Write a note" spellcheck="false"></textarea>':''}</section>`).join('');const t=$('textarea',box);if(t){t.value=S.apps.sticky||'';t.oninput=()=>{S.apps.sticky=t.value;save()}}
    box.onclick=e=>{const q=e.target.closest('button')?.dataset;if(!q)return;if(q.o)openApp(q.o);if(q.done){const t=tasks().l.find(t=>t.id===q.done);if(t)t.done=true;save();tone(880,.12,0,'triangle',.12);widgets();redraw('tasks')}};
    box.oncontextmenu=e=>{const k=e.target.closest('[data-w]')?.dataset.w;if(!k||e.target.closest('textarea'))return;e.preventDefault();e.stopPropagation();menu(e.view===window?e.clientX:e.screenX,e.view===window?e.clientY:e.screenY,[['Remove widget',()=>dropPlus(k)],['More widgets',()=>openApp('store','addons')]])}}
  l.forEach(k=>{if(k==='wnote')return;const s=$(`[data-w=${k}]`,box),h=WIDGETS[k]();if(s.dataset.h!==h){s.dataset.h=h;s.innerHTML=h}});backdrop()};
setInterval(()=>{if(S.addons.length)widgets()},2000);

/* ---------- snow and fireflies ---------- */
const FX={on:'',t:0,p:[]};
const backdrop=()=>{const d=desktopDoc(),c=d&&$('#fx',d),k=['snow','fireflies'].find(k=>S.addons.includes(k)),run=c&&k&&!document.body.classList.contains('calm')&&!matchMedia('(prefers-reduced-motion:reduce)').matches?k:'';if(!c||FX.on===run&&FX.c===c)return;clearInterval(FX.t);FX.on=run;FX.c=c;c.hidden=!run;if(!run)return;
  const x=c.getContext('2d'),v=d.defaultView;let W1=0,H1=0;const R=Math.random;FX.p=Array.from({length:run==='snow'?90:26},()=>({x:R(),y:R(),s:R(),a:R()*6.3}));
  FX.t=setInterval(()=>{if(d.hidden)return;if(W1!==v.innerWidth||H1!==v.innerHeight){W1=c.width=v.innerWidth;H1=c.height=v.innerHeight}x.clearRect(0,0,W1,H1);const n=Date.now()/1000;
    for(const p of FX.p){if(run==='snow'){p.y+=(.0011+p.s*.0022);p.x+=Math.sin(n*.6+p.a)*.0004;if(p.y>1.02){p.y=-.02;p.x=R()}x.globalAlpha=.35+p.s*.5;x.fillStyle='#fff';x.beginPath();x.arc(p.x*W1,p.y*H1,1+p.s*2.4,0,7);x.fill()}
      else{p.x+=Math.sin(n*.31+p.a*3)*.0006;p.y+=Math.cos(n*.27+p.a*5)*.0008;p.x=(p.x+1)%1;p.y=(p.y+1)%1;const l=Math.max(0,Math.sin(n*(.7+p.s*.5)+p.a));x.fillStyle='#ffe08a';x.globalAlpha=l*.16;x.beginPath();x.arc(p.x*W1,p.y*H1,13,0,7);x.fill();x.globalAlpha=l*.9;x.beginPath();x.arc(p.x*W1,p.y*H1,2.2,0,7);x.fill()}}},40)};

/* ---------- the add-ons Updraft brings itself ---------- */
const PLUS={
  wclock:{t:'Clock widget',d:'A large clock on the desktop'},wmonth:{t:'Month widget',d:'This month at a glance'},wnote:{t:'Sticky note',d:'Type straight onto the desktop'},wtasks:{t:'Tasks widget',d:'Tick off your list from the desktop',needs:'tasks'},wsystem:{t:'Battery and network widget',d:'Always in view'},wcount:{t:'Countdown widget',d:'Days until your next date',needs:'dates'},
  peaks:{t:'Peaks wallpapers',d:'Three mountain skylines',pack:1},contours:{t:'Contours wallpapers',d:'Map lines in three colours',pack:1},blocks:{t:'Blocks wallpapers',d:'Bold shapes in three palettes',pack:1},
  shapes:{t:'Icon shapes',d:'Make every Updraft icon round or square'},snow:{t:'Falling snow',d:'Snow drifts down behind your windows',fx:1},fireflies:{t:'Fireflies',d:'Small lights wander over the wallpaper',fx:1},sounds:{t:'Interface sounds',d:'Soft sounds when apps open and close'}};
const addPlus=k=>{const p=PLUS[k];S.addons=S.addons.filter(x=>x!==k&&!(p.fx&&PLUS[x].fx));S.addons.push(k);if(p.needs&&!S.on.includes(p.needs)){S.on.push(p.needs);S.fresh.push(p.needs)}if(k==='shapes'&&!S.shape)S.shape='round';
  if(p.pack)S.paper=`pk:${k}:${Object.keys(PACKS[k].v)[0]}`;refresh();
  if(p.pack||k==='shapes')toast(p.t+(k==='shapes'?' turned on':' added'),k==='shapes'?'Your icons are round now.':'The first one is on your desktop.','Change',()=>openApp('settings','personal'));
  else toast(p.t+(p.fx||k==='sounds'?' turned on':' added'),k==='sounds'?'Open an app to hear it.':p.fx&&document.body.classList.contains('calm')?'It shows on computers with a graphics chip when battery saver and reduced motion are off.':'Look at your desktop.');if(k==='sounds')chirp(true)};
const dropPlus=k=>{S.addons=S.addons.filter(x=>x!==k);if(k==='shapes')S.shape='';if(PLUS[k].pack&&S.paper.startsWith(`pk:${k}:`))S.paper='auto';refresh();toast(PLUS[k].t+' removed')};
const chirp=up=>{if(S.addons.includes('sounds')&&!S.focus){tone(up?520:700,.09,0,'sine',.09);tone(up?780:466,.12,.06,'sine',.08)}};

/* ---------- App Depot ---------- */
const CORE=['files','settings','store','identity','desk'];
const SHOPS=[['find','Discover'],['mine','Your apps'],['work','Work and office'],['create','Create'],['media','Music and video'],['games','Games'],['chat','Web and chat'],['school','Learn'],['tools','Tools'],['code','Make software'],['addons','Add-ons']];
const STARS={'For everyday':['libreoffice','google-chrome','spotify','zoom','telegram','vlc','discord','thunderbird'],'For making things':['gimp','blender','kdenlive','audacity','inkscape','obs-studio','krita','visual-studio-code'],'For playing':['steam','heroic','supertuxkart','luanti','prism-launcher','0-a-d','lutris','retroarch']};
for(const[k,c]of Object.entries({notes:'work',calendar:'work',sketch:'create',music:'media',clock:'tools',calc:'tools',term:'code',view:'media',lift:'tools',activity:'tools',identity:'tools',drift:'games',tide:'games',ridge:'games'}))if(APPS[k])APPS[k].c=c;
const LOGOS=Math.ceil(PROGRAMS.filter(p=>p.i!==undefined).length/18)-1;
let logoOf=p=>p.i===undefined?ic(p.art||'codec'):`<i class="pl" style="background-position:${(p.i%18/17*100).toFixed(3)}% ${(Math.floor(p.i/18)/LOGOS*100).toFixed(3)}%"></i>`;
/* What a real computer replaces: which programs are there, and how to add, remove and open them. */
const SHOP={busy:'',pct:0,text:'',ready:true,has:p=>S.on.includes('p:'+p.id),shown:p=>!!p.app,add:p=>addApp('p:'+p.id),drop:p=>dropApp('p:'+p.id),open:p=>openApp('p:'+p.id),
  foot:'Programs by other makers come from Debian and Flathub, and some are packaged by volunteers. Their names and logos belong to their owners, who are not connected with Updraft.',top:'<p class="soft">In this preview you can add any program to see where it lands on the desktop. Programs by other makers only run on a real Updraft computer.</p>'};
const stock=()=>[...ORDER.filter(k=>APPS[k]&&!k.startsWith('p:')&&!APPS[k].prog&&(k!=='desk'||cloud.owner)&&k!=='setup').map(k=>({key:'a:'+k,k,t:APPS[k].t,d:APPS[k].d||'',c:APPS[k].c||'tools',logo:()=>ic(k),on:usable(k),core:CORE.includes(k),ours:true,open:true})),
  ...Object.entries(PLUS).map(([k,p])=>({key:'x:'+k,k,t:p.t,d:p.d,c:'addons',logo:()=>ic(k),on:S.addons.includes(k),ours:true})),
  ...PROGRAMS.map(p=>({key:'g:'+p.id,p,t:p.t,d:p.d,c:p.c,logo:()=>logoOf(p),on:SHOP.has(p),open:SHOP.shown(p),more:[p.size&&'Large download, '+p.size,p.note,p.free===false&&"Has its maker's own terms"].filter(Boolean).join('. ')}))];
const shelf=i=>`<article data-key="${i.key}">${i.logo()}<span><b>${esc(i.t)}</b><p>${esc(i.d)}</p>${i.more?`<small>${esc(i.more)}</small>`:''}</span><div>${SHOP.busy===i.key?`<span class="pct"><i data-pct style="width:${SHOP.pct}%"></i></span><small class="soft" data-ptext role="status">${esc(SHOP.text||'Starting')}</small>`:i.core?'<small class="soft">Built in</small>':i.on?`${i.open?`<button class="btn p" data-a="open" aria-label="Open ${esc(i.t)}">Open</button>`:'<small class="have">Added</small>'}<button class="btn q1" data-a="drop" ${SHOP.busy?'disabled':''} aria-label="Remove ${esc(i.t)}">Remove</button>`:`<button class="btn add" data-a="add" ${SHOP.busy?'disabled':''} aria-label="Add ${esc(i.t)}">Add</button>`}</div></article>`;
const shelves=l=>`<div class="shelf">${l.map(shelf).join('')}</div>`;
const findIn=(l,q)=>{const s=q.toLowerCase(),r=i=>{const t=i.t.toLowerCase();return t===s?0:t.startsWith(s)?1:t.split(/\W+/).some(w=>w.startsWith(s))?2:t.includes(s)?3:i.d.toLowerCase().split(/\W+/).some(w=>w.startsWith(s))?4:9};return l.map(i=>[r(i),i]).filter(x=>x[0]<9).sort((a,b)=>a[0]-b[0]||b[1].ours-a[1].ours||0).map(x=>x[1])};
let putShop=(b,h)=>{b.innerHTML=h};
APPS.store={t:'App Depot',w:880,h:640,d:'Add and remove apps and add-ons',draw(b,w){if(SHOPS.some(s=>s[0]===w.arg)){w.cat=w.arg;w.q=''}w.arg=undefined;w.cat??='find';w.q??='';
  const l=stock(),q=w.q.trim(),byId=n=>l.find(i=>i.key==='g:'+n),cat=q?'':w.cat,body=()=>{
    if(!SHOP.ready)return'<p class="soft" role="status">Loading</p>';
    if(q){const r=findIn(l,q);return `<h3>Results for “${esc(q)}”</h3>${r.length?shelves(r.slice(0,60)):none('Nothing by that name. Try a word for what it does, such as “photo” or “music”.')}`}
    if(cat==='find')return `<div><h3>App Depot</h3><p class="soft">${l.filter(i=>!i.core).length} apps, games and add-ons. What you add appears on your desktop and in the launcher.</p></div>${SHOP.top||''}<section><h4>Made for Updraft</h4>${shelves(['tasks','focus','piano','solitaire','chess','budget'].map(k=>l.find(i=>i.key==='a:'+k)).concat(['wclock','peaks'].map(k=>l.find(i=>i.key==='x:'+k))).filter(Boolean))}</section>${Object.entries(STARS).map(([t,n])=>`<section><h4>${t}</h4>${shelves(n.map(byId).filter(Boolean))}</section>`).join('')}`;
    const r=cat==='mine'?l.filter(i=>i.on):l.filter(i=>i.c===cat&&!i.core),name=SHOPS.find(s=>s[0]===cat)[1],a=r.filter(i=>i.ours),z=r.filter(i=>!i.ours);
    return `<div><h3>${name}</h3>${cat==='mine'?'<p class="soft">Everything on this computer that came from App Depot or with Updraft.</p>':''}</div>${cat==='mine'?(z.length?`<section><h4>Added programs</h4>${shelves(z)}</section>`:''):''}${a.length?`<section><h4>${cat==='mine'?'Updraft apps':'Made for Updraft'}</h4>${shelves(a)}</section>`:''}${cat!=='mine'&&z.length?`<section><h4>From other makers</h4>${shelves(z)}</section>`:''}`};
  putShop(b,`<div class="shop"><nav><input class="field" id="sq" type="search" placeholder="Search" aria-label="Search App Depot" value="${esc(w.q)}" autocomplete="off" spellcheck="false"><div>${SHOPS.map(([k,t])=>`<button data-cat="${k}" aria-current="${k===cat}">${t}</button>`).join('')}</div></nav><main>${body()}<p class="soft foot">${SHOP.foot}</p></main></div>`);
  const nav=$('nav div',b),cur=$('[aria-current=true]',nav);if(cur&&nav.scrollWidth>nav.clientWidth)nav.scrollLeft=cur.offsetLeft-60;
  const s=$('#sq',b);s.oninput=()=>{w.q=s.value;drawWin(w);const n=$('#sq',b);n.focus();n.setSelectionRange(n.value.length,n.value.length)};
  b.onclick=e=>{const t=e.target.closest('button'),d=t?.dataset;if(!d)return;if(d.cat){w.cat=d.cat;w.q='';drawWin(w);$('main',b).scrollTop=0;return}
    const key=t.closest('[data-key]')?.dataset.key;if(!key||!d.a)return;const[kind,...rest]=key.split(':'),k=rest.join(':');
    if(kind==='g')return SHOP[d.a](PROGRAMS.find(p=>p.id===k));if(kind==='x')return d.a==='add'?addPlus(k):dropPlus(k);
    d.a==='open'?openApp(k):d.a==='add'?addApp(k):dropApp(k)}}};

/* In the preview an added program gets a real icon and a window that says where it runs. */
if(!window.webkit?.messageHandlers?.updraft)PROGRAMS.forEach(p=>{const k='p:'+p.id;APPS[k]={t:p.t,d:p.d,c:p.c,w:440,h:380,add:true,hid:!p.app,note:p.note,draw(b){b.innerHTML=`<div class="pad mid stub">${logoOf(p)}<h3>${esc(p.t)}</h3><p>${esc(p.d)}</p><p class="soft">This is the preview, so ${esc(p.t)} can't run here. On an Updraft computer, App Depot installs the real program and this icon opens it.</p><button class="btn">Remove</button></div>`;$('button',b).onclick=()=>dropApp(k)}};ORDER.push(k)});
/* Runs last, so it also covers what native.js replaces. */
const listen=()=>{const o=openApp,s=shut;openApp=(...a)=>{const was=wins.has(a[0]),r=o(...a);if(!was)chirp(true);return r};shut=k=>{if(wins.has(k))chirp(false);s(k)}};
{const I=ic;ic=k=>k.startsWith('p:')?logoOf(PROGRAMS.find(p=>p.id===k.slice(2))):I(k)}
