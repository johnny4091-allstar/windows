/* The desktop page of the installed system, tested in a real browser with a stand-in for the system behind it.
   node os/tests/desk.mjs */
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import http from 'node:http';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'../..'),WHERE=[join(ROOT,'os/shell'),join(ROOT,'preview')],KIND={html:'text/html',css:'text/css',js:'text/javascript',ttf:'font/ttf'};
let n=0,wrong=0,O='';const ok=(yes,what)=>{n++;if(!yes){wrong++;console.log('WRONG: '+what)}},is=(a,b,what)=>ok(JSON.stringify(a)===JSON.stringify(b),`${what}: ${JSON.stringify(a)}, not ${JSON.stringify(b)}`);
const nap=t=>new Promise(r=>setTimeout(r,t)),errs=[];
const site=http.createServer((q,r)=>{const f=q.url.split('?')[0].slice(1);if(/^(logos|icon)\//.test(f))return r.setHeader('content-type','image/svg+xml').end('<svg xmlns="http://www.w3.org/2000/svg"/>');
  for(const p of f==='outfit.ttf'?[join(ROOT,'os/fonts/Outfit[wght].ttf')]:WHERE.map(d=>join(d,f)))try{let b=readFileSync(p);const e=f.split('.').pop();if(/html|js/.test(e))b=String(b).replaceAll('updraft://shell/',O+'/').replaceAll('updraft://icon/',O+'/icon/').replaceAll('updraft:',O);r.setHeader('content-type',KIND[e]||'application/octet-stream');return r.end(b)}catch{}
  r.statusCode=404;r.end()});
await new Promise(r=>site.listen(0,'127.0.0.1',r));O=`http://127.0.0.1:${site.address().port}`;const b=await chromium.launch();
const ANSWERS={about:{version:'0.9',base:'Debian 13',cpu:'x',cores:4,mem:8,kernel:'6',model:'M',user:'dana',live:false},licence:{ready:true,lic:null,live:false,trial:null,pc:{code:'UP-0000-0000-0000',has:[1,1,1,1]}},programs:[{id:'thunar.desktop',name:'Files',about:''}],installed:[],channel_file:{releases:[],store:{keys:true,url:'https://example.org',trial:14}},
  status:{live:false,net:{on:true,has:true,net:'Harbour',signal:80,wired:false,online:true},bt:{has:true,on:true,dev:[]},batt:{has:false,level:1,charging:true,left:0},bright:80,vol:{has:true,vol:50,mute:false},saver:false},
  first:null,sign:{pin:0},recent:[],region:{tz:'Europe/Berlin',zones:['Europe/Berlin','UTC'],kbd:'us'},storage:{total:1e12,used:1e11,free:9e11,folders:[]},wifi_scan:[],bluetooth:{has:true,on:true,dev:[]}};
/* room: how many bytes fit, counted as WebKit does it (two for each letter as soon as one letter is not Latin) */
const start=async(over={},room=0)=>{const c=await b.newContext({viewport:{width:1300,height:850}});
  await c.addInitScript(({A,room})=>{if(window.top!==window||window.opener)return;window.ANS=A;
    window.webkit={messageHandlers:{updraft:{postMessage:async s=>{const a=ANS[JSON.parse(s).op];return JSON.stringify(a?.fail?{error:a.fail}:{ok:a===undefined?null:a})}}}};
    const put=Storage.prototype.setItem;window.WROTE=0;Storage.prototype.setItem=function(k,v){WROTE++;if(room&&(k.length+v.length)*(/[^\x00-\xff]/.test(v)?2:1)>room)throw new DOMException('full','QuotaExceededError');return put.call(this,k,v)}},{A:{...ANSWERS,...over},room});
  const p=await c.newPage();p.on('pageerror',e=>errs.push(String(e.stack||e).slice(0,300)));await p.goto(O+'/index.html');await nap(1300);return{c,p}};
const app=async(c,p,id,arg)=>{await p.evaluate(([i,a])=>void openApp(i,a||undefined),[id,arg]);await nap(350);return c.pages().find(x=>x.url().endsWith('#app_'+id))};
const toasts=p=>p.innerText('#toasts'),send=(p,m)=>p.evaluate(m=>window.fromSystem(m.ev==='sound'?{...m,sound:PARTS.d.sound}:m),m);

const parts={
 async typing(){const {c,p}=await start({wifi_join:true,wifi_scan:[{name:'Cafe',signal:60,lock:true,known:false,on:false}]});let w=await app(c,p,'settings','wifi');await w.click('[data-njoin="0"]');await nap(150);
  const events=[{ev:'sound'},{ev:'power'},{ev:'osd',what:'vol',n:40,of:100},{ev:'camera',by:'Zoom'},{ev:'parts'}];
  const holds=async(sel,text,more='X')=>{await w.click(sel);await w.keyboard.type(text);await w.keyboard.press('ArrowLeft');for(const e of events){await send(p,e);await nap(120)}await w.keyboard.type(more);is(await w.inputValue(sel),text.slice(0,-1)+more+text.slice(-1),`${sel} stays while the computer reports things`)};
  await holds('#npass','blue-harb');await w.keyboard.press('Enter');await nap(400);is([await w.locator('#njoin').count(),await toasts(p).then(t=>/Connected to Cafe/.test(t))],[0,true],'sent, it goes away');
  w=await app(c,p,'settings','account');await holds('#pw1','my new pass');await holds('#npin','4826','7');is(await w.inputValue('#pw1'),'my new pasXs','the other box keeps its text too');
  await w.focus('#npin');await w.keyboard.press('Enter');await nap(300);is(await w.inputValue('#npin'),'','a PIN that was set is gone from the box');
  await p.evaluate(()=>{INFO.ready=true;cloud.store.keys=true});w=await app(c,p,'settings','licence');await holds('main [name=k]','ABCDE-FGH');await c.close()},
 async paper(){const pic=k=>'data:image/jpeg;base64,'+'A'.repeat(k),{c,p}=await start({},5*1024*1024),w=await app(c,p,'settings','personal');
  /* a photo of 12 megapixels with as much detail as a picture can have */
  const shot=await p.evaluate(async()=>{const k=document.createElement('canvas');k.width=4000;k.height=3000;const x=k.getContext('2d'),d=x.createImageData(4000,3000);let r=7;for(let i=0;i<d.data.length;i+=4){r=r*16807%2147483647;const v=128+(r%90)-45+40*Math.sin(i/900);d.data[i]=v;d.data[i+1]=v+(r>>7)%30;d.data[i+2]=v-(r>>9)%40;d.data[i+3]=255}x.putImageData(d,0,0);const u=new Uint8Array(await(await new Promise(y=>k.toBlob(y,'image/jpeg',.9))).arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)});
  await w.setInputFiles('#wallpick',{name:'forest.jpg',mimeType:'image/jpeg',buffer:Buffer.from(shot,'base64')});await nap(3500);const size=()=>p.evaluate(()=>[S.paper,S.fs.filter(f=>OWN.includes(f.id)).map(f=>f.id),JSON.stringify(S).length<2.4e6]);is(await size(),['img:wall',['wall'],true],'an own picture is made to fit');
  await p.evaluate(()=>{S.fs.find(f=>f.kind==='doc').data+=' \u{1F600}';save()});ok(!/full/.test(await toasts(p)),'with room for an emoji in a note');
  await p.evaluate(async d=>{ANS.move=d;await MOVE.usePaper()},'data:image/jpeg;base64,'+(await p.evaluate(()=>S.fs.find(f=>f.id==='wall').data.split(',')[1])));await nap(600);is(await size(),['img:oldwall',['oldwall'],true],'the old one from Windows takes its place');
  await p.evaluate(()=>setting('paper','ember'));is(await p.evaluate(d=>{S.fs.push({id:'big',name:'x',kind:'doc',parent:'docs',size:0,data:'x'.repeat(2e6)});return[save(),S.fs.some(f=>OWN.includes(f.id))]}),[true,false],'a picture nobody looks at makes room when it is needed');
  await p.evaluate(()=>{S.fs.find(f=>f.id==='big').data='x'.repeat(25e5);save()});await w.setInputFiles('#wallpick',{name:'forest.jpg',mimeType:'image/jpeg',buffer:Buffer.from(shot,'base64')});await nap(3500);
  is([await p.evaluate(()=>[S.paper,S.fs.some(f=>f.id==='wall'),save()]),/not enough room/.test(await toasts(p))],[['ember',false,true],true],'without room everything stays as it was');
  /* nothing to save, nothing written */
  await p.evaluate(()=>{WROTE=0});await nap(6000);is(await p.evaluate(()=>WROTE),0,'nothing is written while nothing changes');await c.close()},
 async notes(){const {c,p}=await start(),w=await app(c,p,'notes'),names=()=>p.evaluate(()=>S.fs.filter(f=>f.kind==='doc').map(f=>f.name));const was=await names();
  await w.click('[data-add]');await w.fill('#note','Milk');await w.click('[data-ren]');await w.fill('#nname','Shopping <b>');await w.keyboard.press('Enter');await nap(100);is((await names()).at(-1),'Shopping <b>','a note gets a name');
  await w.click('[data-del]');await nap(100);is(await names(),was,'and can be deleted');await p.click('#toasts button:has-text("Undo")');await nap(100);is([(await names()).at(-1),await w.inputValue('#note')],['Shopping <b>','Milk'],'and brought back');
  for(let i=0;i<=was.length;i++)await w.click('[data-del]');is(await names(),['Untitled'],'the last one leaves an empty note');await c.close()},
 async reminders(){const {c,p}=await start();await p.evaluate(()=>{const at=m=>{const n=new Date(Date.now()-m*6e4);return{d:iso(n),t:hm(n)}};S.events=[{id:'a',...at(3),x:'Dentist'}];remind()});let t=await toasts(p);ok(/You missed: Dentist/.test(t),'late is better than never: '+t);
  await p.evaluate(()=>{const at=m=>{const n=new Date(Date.now()-m*6e4);return{d:iso(n),t:hm(n)}};S.events.push({id:'b',...at(0),x:'Tea'},{id:'c',...at(600),x:'Bank'},{id:'d',...at(1300),x:'Post'},{id:'e',...at(3000),x:'Long ago'},{id:'f',...at(-60),x:'Later'});remind();remind()});t=await toasts(p);
  ok(/Tea\s+Reminder/.test(t)&&/You missed 2 reminders\s+Bank, Post/.test(t)&&!/Long ago|Later/.test(t),'several at once: '+t);is(await p.evaluate(()=>news.filter(n=>/Tea|missed/.test(n.title)).length),3,'each only once');
  const w=await app(c,p,'calendar');await w.fill('form [name=x]','Written down afterwards');await w.fill('form [name=t]','00:00');await w.click('form button');await p.evaluate(()=>remind());ok(!/afterwards/.test(await toasts(p)),'what is put into the past was not missed');await c.close()},
 async names(){const x='<b class="odd">',{c,p}=await start();await p.evaluate(x=>{const s=PARTS.d.sound;PARTS.d.cpu='Chip';PARTS.d.cams=[{id:'1',name:x,on:true}];s.outs=[{id:1,kind:'bt',name:x+'Buds',on:true}];PARTS.d.screens=[{id:'a',own:true,on:true,w:1,h:1,inch:14,name:'',hz:60,rates:[60]},{id:'b',on:true,w:1,h:1,inch:27,name:x+'TV',hz:60,rates:[60]}];PARTS.changed();window.fromSystem({ev:'camera',by:x+'App'})},x);
  for(const s of ['pc','cam','sound','display']){const w=await app(c,p,'settings',s);is(await w.locator('.odd').count(),0,'a name with signs in it is only a name: '+s)}ok(/<b class="odd">Buds/.test(await (await app(c,p,'settings','pc')).innerText('main')),'and can be read');await c.close()},
 async slow(){const late={fail:'That took too long. Try again.'},{c,p}=await start({region:late,storage:late});let w=await app(c,p,'settings','region');ok(/took too long/.test(await w.innerText('main')),'the page says what happened');
  await p.evaluate(()=>{ANS.region={tz:'UTC',zones:['UTC'],kbd:'us'};ANS.storage={total:1e12,used:1e11,free:9e11,folders:[{name:'Videos',path:'/v',size:null},{name:'Music',path:'/m',size:1e9}]}});await w.click('[data-again]');await nap(300);is(await w.locator('#tz').count(),1,'and works the next time');
  w=await app(c,p,'settings','storage');await w.click('[data-again]');await nap(300);const t=await w.innerText('main');ok(/Videos, too large/.test(t)&&/Music, 1/.test(t)&&/Measure again/.test(t),'one slow folder does not hide the others: '+t);await c.close()}};
const want=process.argv.slice(2),run=Object.keys(parts).filter(k=>!want.length||want.includes(k));
await Promise.all(run.map(k=>parts[k]().catch(e=>ok(false,k+': '+String(e.stack).slice(0,700)))));
ok(!errs.length,'no errors on the pages: '+[...new Set(errs)]);await b.close();site.close();console.log(wrong?`${n} checks, ${wrong} wrong`:`All ${n} checks passed`);process.exit(wrong?1:0);
