/* Upario Office, tested in a real browser: that nothing somebody wrote gets lost.
   node office/test.mjs */
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import http from 'node:http';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');
const HERE=dirname(fileURLToPath(import.meta.url)),KIND={html:'text/html',css:'text/css',js:'text/javascript'};
let n=0,wrong=0;const ok=(yes,what)=>{n++;if(!yes){wrong++;console.log('WRONG: '+what)}},is=(a,b,what)=>ok(JSON.stringify(a)===JSON.stringify(b),`${what}: ${JSON.stringify(a)}, not ${JSON.stringify(b)}`);
const nap=t=>new Promise(r=>setTimeout(r,t));
const site=http.createServer((q,r)=>{const f=q.url.split('?')[0].slice(1)||'index.html';try{let b=readFileSync(join(HERE,f));if(f==='index.html')b=String(b).replace(/<link rel="stylesheet" href="https[^>]*>/,'');r.setHeader('content-type',KIND[f.split('.').pop()]||'application/octet-stream');r.end(b)}catch{r.statusCode=404;r.end()}});
await new Promise(r=>site.listen(0,'127.0.0.1',r));const URL_=`http://127.0.0.1:${site.address().port}/`,b=await chromium.launch(),errs=[];
const open=async(c,h='')=>{const p=await c.newPage();p.on('pageerror',e=>errs.push(String(e).slice(0,300)));await p.goto(URL_+(h?'#'+h:''));await p.waitForFunction(()=>document.querySelector('#rail button'));return p};
const file=(p,kind,name,data)=>p.evaluate(([k,n,d])=>newFile(k,n,{...APPS[k].blank(),...d}).id,[kind,name,data]);
const saved=p=>p.waitForFunction(()=>!document.querySelector('.saved')||document.querySelector('.saved').textContent==='Saved in this browser');
const end=async p=>{await p.click('.paper');await p.keyboard.press('Control+End')},paper=p=>p.innerText('.paper'),olds=(p,i)=>p.evaluate(async i=>(await Store.olds(i)).map(o=>plain(o.data.html||'').slice(0,30)),i);

const parts={
 async windows(){const c=await b.newContext(),one=await open(c),id=await file(one,'write','Report',{html:'<p>start</p>'});await one.evaluate(i=>go('write-'+i),id);await nap(200);const two=await open(c,'write-'+id);
  await end(one);await one.keyboard.type(' long afternoon');await saved(one);await nap(500);is(await paper(two),'start long afternoon','the other window shows it too');
  await end(two);await two.keyboard.type(' small note');await saved(two);await nap(500);is(await paper(one),'start long afternoon small note','and back');
  /* both at once: window two does not hear of it before it writes */
  await two.evaluate(()=>{Store.pull=async()=>{}});await end(one);await one.keyboard.type(' A');await saved(one);await end(two);await two.keyboard.type(' B');await nap(1500);
  const three=await open(c);is(await three.evaluate(()=>Store.files().filter(f=>f.name.startsWith('Report')).map(f=>f.name+': '+plain(f.data.html)).sort((a,b)=>a.length-b.length)),['Report: start long afternoon small note A','Report (second copy): start long afternoon small note B'],'changed on both sides, both stay');
  const e=await open(c,'calendar'),f=await open(c,'calendar'),add=(p,t)=>p.evaluate(t=>{const r=Store.get('app-calendar');r.data.ev.push({id:uid(),day:iso(new Date()),from:9,to:10,title:t,cal:4,who:[]});touch(r)},t);await add(e,'Dentist');await nap(400);await add(f,'School');await nap(400);
  is(await (await open(c)).evaluate(()=>Store.get('app-calendar').data.ev.map(e=>e.title).filter(t=>/Dentist|School/.test(t))),['Dentist','School'],'the calendar keeps both');ok(/Dentist/.test(await f.innerText('#app'))&&/School/.test(await e.innerText('#app')),'and shows both');
  await three.evaluate(i=>Store.del(i),id);await nap(300);ok(await e.evaluate(i=>!Store.get(i),id),'deleted for good is gone everywhere');ok(await three.evaluate(async i=>(await Store.olds(i)).length===0,id),'with its earlier versions');await c.close()},
 async full(){const c=await b.newContext(),p=await open(c),id=await file(p,'write','Report',{html:'<p>start</p>'});await p.evaluate(i=>go('write-'+i),id);await saved(p);
  await p.evaluate(()=>{const put=IDBObjectStore.prototype.put;window.broken=true;IDBObjectStore.prototype.put=function(x){const r=put.call(this,x);if(window.broken)this.transaction.abort();return r}});
  await end(p);await p.keyboard.type(' more');await nap(1500);is(await p.innerText('.saved'),'Not saved: no room left','a save that fails is not called saved');ok(/no room left/.test(await p.innerText('#toasts')),'and says what to do');
  await p.evaluate(()=>{window.broken=false});await p.keyboard.type(' again');await saved(p);is(await paper(await open(c,'write-'+id)),'start more again','with room again everything is saved');
  /* a deck with many large pictures: twelve copies of it inside one record were too much for the browser */
  const deck=await p.evaluate(()=>{const slides=Array.from({length:14},()=>newSlide('bullets'));slides.forEach((s,i)=>s.items.push({id:uid(),k:'image',src:'data:image/png;base64,'+'A'.repeat(33e5+4*i),x:900,y:400,w:200,h:200}));return newFile('present','Holiday',{theme:'current',slides}).id});await nap(700);await p.evaluate(i=>go('present-'+i),deck);await nap(300);
  for(let i=1;i<=4;i++){await p.evaluate(([i,k])=>{const n=Date.now.bind(Date);Date.now=()=>n()+11*6e4;const f=Store.get(i);f.data.slides[0].items[0].html='<p>edit '+k+'</p>';touch(f)},[deck,i]);await nap(300);await saved(p)}
  const q=await open(c);is(await q.evaluate(i=>plain(Store.get(i).data.slides[0].items[0].html),deck),'edit 4','a deck of 46 MB is saved each time');const v=await q.evaluate(async i=>(await Store.olds(i)).length,deck);ok(v>=1&&v<=2,'and its earlier versions do not fill the disk: '+v);await c.close()},
 async before(){const c=await b.newContext(),p=await open(c),text='The original text of the contract. '.repeat(50),id=await file(p,'write','Contract',{html:`<p>${text}</p>`});await p.evaluate(i=>go('write-'+i),id);await p.click('.paper');await p.keyboard.press('Control+a');await p.keyboard.type('x');await saved(p);
  is(await olds(p,id),[text.slice(0,30)],'the text from before is kept');await p.evaluate(()=>{[...document.querySelectorAll('.right .t')].at(-1).click()});await p.click('text=Earlier versions…');await p.click('.vers button');await p.click('dialog button[value=ok]');await nap(300);await saved(p);
  is([(await paper(p)).trim()===text.trim(),(await olds(p,id)).at(-1)],[true,'x'],'and comes back, with a copy of what was there');
  await end(p);await p.keyboard.type(' plus a little');await saved(p);await p.keyboard.press('Control+a');await p.keyboard.type('y');await saved(p);ok((await p.evaluate(async i=>plain((await Store.olds(i)).at(-1).data.html).endsWith('plus a little'),id)),'a big loss later on is kept too');
  /* files from before 0.9.1 carry their copies inside */
  await p.evaluate(async i=>{const f=copy(Store.get(i));f.id='xold';f.old=[{at:1,data:{html:'<p>one</p>'}},{at:2,data:{html:'<p>two</p>'}}];await answer(Store.tx().objectStore('files').put(f))},id);const q=await open(c);is([await olds(q,'xold'),await q.evaluate(()=>'old' in Store.get('xold'))],[['one','two'],false],'copies inside the file move out');await c.close()},
 async typing(){for(const how of ['reload','close','crash']){const c=await b.newContext(),p=await open(c),id=await file(p,'write','Letter',{html:'<p>Dear Ana,</p>'});await saved(p);await p.evaluate(i=>go('write-'+i),id);await end(p);await p.keyboard.type(' twelve of the blue chairs, please, by Friday.',{delay:50});let q=p;
   if(how==='reload')await p.reload();else if(how==='close'){await p.close({runBeforeUnload:true});await nap(300);q=await open(c)}else{await nap(300);(await c.newCDPSession(p)).send('Page.crash').catch(()=>{});await nap(300);q=await open(c)}
   await nap(200);const t=await q.evaluate(i=>plain(Store.get(i).data.html),id);ok(how==='crash'?t.length>30:t.endsWith('by Friday.'),`typed and then ${how}: ${t}`);await c.close()}
  const c=await b.newContext(),p=await open(c),id=await file(p,'tables','Sums',{});await p.evaluate(i=>go('tables-'+i),id);await nap(200);await p.click('.grid',{position:{x:120,y:60}});await p.keyboard.type('42');ok(await p.evaluate(()=>!!document.querySelector('.grid')&&document.activeElement.value==='42'),'a cell is open');await p.reload();await nap(200);ok(await p.evaluate(i=>JSON.stringify(Store.get(i).data).includes('42'),id),'a cell that was still being typed');await c.close()},
 async apps(){const c=await b.newContext(),p=await open(c);for(const k of await p.$$eval('#rail [data-app]',l=>l.map(x=>x.dataset.app))){await p.click(`#rail [data-app="${k}"]`);await nap(200);ok(await p.evaluate(()=>document.querySelector('#app').innerText.length>20),k+' opens from the bar')}
  for(const h of ['notebook','forms','diagrams','forms-gone']){await p.goto(URL_+'#home');await p.goto(URL_+'#'+h);await nap(200);ok(await p.evaluate(()=>document.querySelector('#app').innerText.length>20),'the address #'+h)}await c.close()},
 async memory(){const c=await b.newContext(),p=await open(c),s=await c.newCDPSession(p),heap=async()=>{await s.send('HeapProfiler.collectGarbage');return (await s.send('Runtime.getHeapUsage')).usedSize/1e6};
  const id=await p.evaluate(()=>{const slides=Array.from({length:12},()=>newSlide('blank'));slides.forEach((s,i)=>s.items.push({id:uid(),k:'image',src:'data:image/jpeg;base64,'+'A'.repeat(1e6+4*i),x:100,y:100,w:500,h:400}));return newFile('present','Photos',{theme:'current',slides}).id});await nap(400);await p.evaluate(i=>go('present-'+i),id);await nap(300);const was=await heap();
  await p.click('.stage .it',{position:{x:40,y:40}});for(let i=0;i<40;i++)await p.keyboard.press('ArrowRight');await nap(1200);const x=()=>p.evaluate(i=>Store.get(i).data.slides[0].items[0].x,id),far=await x();for(let i=0;i<40;i++)await p.keyboard.press('Control+z');await nap(300);
  ok(far>100&&await x()===100&&await p.evaluate(i=>Store.get(i).data.slides[11].items[0].src.length===1000067,id),`forty moves and back: ${far}, ${await x()}`);const now=await heap();ok(now-was<60,`undo takes little room: ${was.toFixed()} MB, then ${now.toFixed()} MB`);await c.close()}};
const want=process.argv.slice(2),run=Object.keys(parts).filter(k=>!want.length||want.includes(k));
await Promise.all(run.map(k=>parts[k]().catch(e=>ok(false,k+': '+String(e.stack).slice(0,600)))));
ok(!errs.length,'no errors on the pages: '+[...new Set(errs)]);await b.close();site.close();console.log(wrong?`${n} checks, ${wrong} wrong`:`All ${n} checks passed`);process.exit(wrong?1:0);
