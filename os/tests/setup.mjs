/* The setup on the install disc, walked through in a real browser: every question, every size, and what happens when things go wrong.
   node os/tests/setup.mjs [folder for pictures] */
import {createRequire} from 'node:module';
import {mkdirSync,readFileSync} from 'node:fs';
import http from 'node:http';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');

const HERE=dirname(fileURLToPath(import.meta.url)),PICS=process.argv[2],WHERE=[join(HERE,'../shell'),join(HERE,'../../preview')];if(PICS)mkdirSync(PICS,{recursive:true});
const KIND={html:'text/html',css:'text/css',js:'text/javascript',ttf:'font/ttf',webp:'image/webp'};
const site=http.createServer((q,r)=>{const f=q.url.split('?')[0].slice(1);if(f.startsWith('logos/'))return r.setHeader('content-type','image/svg+xml').end('<svg xmlns="http://www.w3.org/2000/svg"/>');
 for(const p of f==='outfit.ttf'?[join(HERE,'../fonts/Outfit[wght].ttf')]:WHERE.map(d=>join(d,f)))try{const b=readFileSync(p);r.setHeader('content-type',KIND[f.split('.').pop()]||'application/octet-stream');return r.end(b)}catch{}r.statusCode=404;r.end()});
await new Promise(r=>site.listen(0,'127.0.0.1',r));const URL=`http://127.0.0.1:${site.address().port}/setup.html`,browser=await chromium.launch();
let n=0,wrong=0;const ok=(yes,what)=>{n++;if(!yes){wrong++;console.log('WRONG: '+what)}};

const walk=async(name,w,h,q,f)=>{const p=await browser.newPage({viewport:{width:w,height:h},reducedMotion:'reduce'});p.setDefaultTimeout(9000);
 p.on('pageerror',e=>ok(false,`${name}: ${e}`));p.on('console',m=>m.type()==='error'&&ok(false,`${name}: ${m.text()}`));await p.goto(URL+q);
 const s={p,name,text:()=>p.innerText('.nmain'),has:async(t,what)=>ok(await p.locator('.nmain,aside').filter({hasText:t}).first().waitFor({timeout:7000}).then(()=>1,()=>0),`${name}: ${what||t}`),
  c:a=>p.click(`[data-a="${a}"]`),on:a=>p.isEnabled(`footer [data-a="${a}"]`),at:()=>p.evaluate(()=>U.i),
  next:async()=>{const i=await s.at();await s.c('next');await p.waitForFunction(i=>U.i!==i,i)},
  /* nothing may be cut off: the buttons at the bottom are on the screen, and nothing sticks out at the side */
  fits:async k=>{await p.waitForTimeout(60);const bad=await p.evaluate(()=>{const o=[],r=document.querySelector('footer').getBoundingClientRect();if(r.bottom>innerHeight+1||r.top<0)o.push('buttons at '+Math.round(r.bottom));if(document.documentElement.scrollWidth>innerWidth)o.push('wider than the screen');
    for(const e of document.querySelectorAll('.nq button,.nq input,.nq select')){const b=e.getBoundingClientRect();if(b.width&&(b.right>innerWidth+1||b.left<-1))o.push((e.textContent||e.id).slice(0,20)+' sticks out')}return o});ok(!bad.length,`${name} ${k}: ${bad}`);if(PICS)await p.screenshot({path:join(PICS,`${name}-${k}.png`)})}};
 try{await f(s)}catch(e){ok(false,`${name}: ${String(e).split('\n')[0]}`)}await p.close()};
/* keeps the answers that would go to the installer, and lets the pretended one go on */
const listen=p=>p.evaluate(()=>{const i=PRETEND.install;PRETEND.install=(a,b)=>{window.given=[a,b];return i(a,b)}});

const everything=async s=>{const {p,c,next,has,fits,on}=s;await listen(p);
 ok(!await p.locator('[data-a="back"]').count(),s.name+': nothing to go back to at first');await fits('1-language');await next();
 await p.waitForSelector('[data-a="net:0"]');ok(await p.innerText('footer .btn.p')==='Go on without',s.name+': the internet can be left out');await c('net:0');await p.fill('#wpw','short');await c('join');await has('8 letters or more','a short Wi-Fi password is caught');
 await p.fill('#wpw','wrongpassword');await c('join');await has('Could not join','a wrong Wi-Fi password is said');await p.fill('#wpw','harbourlight');await p.press('#wpw','Enter');await has('You are online with Harbour');await fits('2-internet');await next();
 await c('how:trial');await has('Your trial ends on');await has('UP-42QX-9HVD-K7TM','the ID of the computer is shown');await fits('3-licence');await next();
 ok(!await on('next'),s.name+': no name, no going on');await p.fill('#name','Dana Winter');ok(await p.inputValue('#pc')==='Dana laptop',s.name+': the computer gets a name by itself');
 await p.fill('#pw','short');ok(!await on('next'),s.name+': a short password');ok(await p.innerText('#said')==='Too short',s.name+': and it says so');await p.fill('#pw','hafen lampe 4417');ok(await p.innerText('#said')==='Strong',s.name+': a strong password');
 await fits('4-you');await p.press('#pw','Enter');await p.waitForFunction(()=>U.i===4);await c('use:photo');await c('use:tech');await has('to download');await fits('5-use');await next();
 await c('s:theme:dark');ok(await p.evaluate(()=>document.documentElement.dataset.theme)==='dark',s.name+': the setup itself goes dark');await c('s:color:#c8362c');await c('s:paper:ember');await c('s:mid:false');await fits('6-look');await next();
 ok(await p.locator('[role=switch][aria-checked=true]').count()===3,s.name+': everything safe from the start');await c('t:auto');await fits('7-safety');await next();
 await p.waitForSelector('[data-a="where:all"]');ok(!await on('install'),s.name+': no disk, no installing');await c('where:all');ok(!await on('install'),s.name+': erasing has to be agreed to');await fits('8-disk');await c('sure');ok(await on('install'),s.name+': now it may');
 await c('go:4');ok(await s.at()===4,s.name+': an answer can be changed at the end');await c('use:tech');await next();await next();await next();await p.waitForSelector('[data-a="where:all"]');await c('where:all');await c('sure');await c('install');await has('Copying Upario');await fits('9-installing');await has('Upario is installed');await fits('10-done');
 const [plan,how]=await p.evaluate(()=>given);ok(how==='whole',s.name+': the whole disk');
 const want={disk:'/dev/nvme0n1',size:512110190592,need:13245e6,lang:'en_US.UTF-8',kbd:'us',variant:'',tz:'America/New_York',name:'Dana Winter',pc:'Dana laptop',password:'hafen lampe 4417',kits:['every','photo'],online:true,look:{theme:'dark',color:'#c8362c',paper:'ember',mid:false},safe:{wall:true,ask:true,auto:false}};
 ok(JSON.stringify(plan)===JSON.stringify(want),s.name+': the answers are '+JSON.stringify(plan))};

const quick=async(s,{net=false,kits=[]}={})=>{const {p,next,c}=s;await listen(p);if(net)await p.evaluate(()=>{U.pretend={on:true,has:true,net:'',wired:true,online:true}});await next();await p.waitForFunction(()=>U.net);await next();await next();await p.fill('#name','Łukasz');await p.fill('#pw','zamek nad morzem');await next();for(const k of kits)await c('use:'+k);await next();await next();await next();await p.waitForFunction(()=>U.disks)};

await Promise.all([
 walk('normal',1280,800,'',everything),walk('laptop',1366,768,'',everything),walk('small',1024,600,'?two',everything),walk('tablet',800,1280,'?two',everything),walk('narrow',390,844,'',everything),
 walk('languages',1280,800,'',async s=>{const {p,c,has}=s;await c('lang:3');await has('Firefox and most programs will speak','what will speak the language, and what will not');
  const l=await p.evaluate(()=>LANG.map((x,i)=>{DO.lang(i);draw();return[x[0],U.kbd,U.tz,lng()[2],document.querySelector('.nhi').textContent,document.querySelector('h2').textContent]}));ok(l.length>=30,'languages: '+l.length);
  ok(l.every(([,k,z,c,hi,q])=>/^[a-z]{2,6}(:[a-z0-9_-]+)?$/.test(k)&&z.includes('/')&&/^[a-z]{2,3}_[A-Z]{2}(@[a-z]+)?$/.test(c)&&hi&&q),'languages: each has a keyboard, a time zone, a hello and a question');
  ok(new Set(l.map(x=>x[3])).size===l.length,'languages: none twice');
  await p.evaluate(()=>{DO.lang(0);draw()});await p.selectOption('#kbd','de');await p.fill('#try','abc');ok(await p.evaluate(()=>U.kbd)==='de','languages: another keyboard');}),
 walk('offline',1280,800,'',async s=>{const {p,c,next,has}=s;await listen(p);await next();await next();await c('how:trial');await has('needs the internet once');await c('how:key');await has('needs the internet once');ok(!await s.on('next'),'offline: neither key nor trial, so not Next');await c('later');ok(await s.at()===3,'offline: decide later goes on');
  await p.fill('#name','Ana');await p.fill('#pw','eine lampe');await next();await has('You are offline');await next();await next();await next();await p.waitForSelector('[data-a="where:all"]');await has('Not chosen yet');await c('where:all');await c('sure');await c('install');await has('Upario is installed');ok((await p.evaluate(()=>given[0].online))===false,'offline: the installer is told')}),
 walk('keys',1280,800,'',async s=>{const {p,c,next,has}=s;await p.evaluate(()=>{U.pretend={on:true,has:true,net:'',wired:true,online:true}});await next();await has('You are online by cable');await next();await c('how:key');await p.fill('#key','abc');await c('usekey');await has('A key has 25 characters. That one has 3.');
  await p.fill('#key','01234 56789 abcde fghjk mnpqr');ok(await p.inputValue('#key')==='01234-56789-ABCDE-FGHJK-MNPQR','keys: sorted into fives');await c('usekey');await has('already used on another computer','a key of another computer');ok(!await s.on('next')&&await p.locator('[data-a="later"]').count()===1,'keys: a refused key does not stop the setup');
  await p.fill('#key','21234567890abcdefghjkmnpq');await c('usekey');await has('The key works');ok(await s.on('next')&&!await p.locator('[data-a="later"]').count(),'keys: on we go')}),
 walk('second trial',1280,800,'?old',async s=>{const {p,c,next,has}=s;await p.evaluate(()=>{U.pretend={on:true,has:true,net:'',wired:true,online:true}});await next();await next();await c('how:trial');await has('already had its free trial');await has('Installing again does not start a new one');ok(!await s.on('next'),'second trial: no second one');await s.fits('over');await c('later');ok(await s.at()===3,'second trial: installing is still possible')}),
 walk('broken',1280,800,'?fail',async s=>{const {p,c,has}=s;await quick(s);await c('where:all');await c('sure');await c('install');await has('Upario is not installed yet');await c('log');await has('mkfs.ext4');await s.fits('failed');await c('again');await p.waitForSelector('[data-a="where:all"]');ok(!await s.on('install'),'broken: erasing is asked again');ok(await p.evaluate(()=>U.name)==='Łukasz','broken: the other answers stay')}),
 walk('locked',1280,800,'?locked',async s=>{const {p,c,has}=s;await quick(s);await has('Switch off BitLocker in Windows first');ok(await p.isDisabled('[data-a="where:beside"]'),'locked: not next to a locked Windows');await c('where:hand');await has('The next window asks how to divide the disk');ok(await p.innerText('[data-a="install"]')==='Go on','locked: by hand');await c('install');ok(await p.evaluate(()=>given[1])==='hand','locked: told so');await p.waitForFunction(()=>U.i===7);await p.waitForSelector('[data-a="where:all"]');ok(await p.evaluate(()=>U.where)==='','locked: closing the window comes back here')}),
 walk('bare',1280,800,'',async s=>{const {p,c,has}=s;await quick(s,{kits:['every']});await c('where:all');await c('sure');const seen=await p.evaluate(()=>new Promise(r=>{let low=0,had=0;const t=setInterval(()=>{const n=document.querySelectorAll('.nlist2 .done').length;if(n<had)low++;had=Math.max(had,n);if(U.done){clearInterval(t);r([low,document.querySelectorAll('.nlist2 li').length])}},20);document.querySelector('[data-a="install"]').click()}));ok(seen[0]===0,'bare: a green tick never goes away again');ok(seen[1]===4,'bare: no line for programs')}),
 walk('beside',1280,800,'',async s=>{const {p,c,has}=s;await quick(s);await c('where:beside');await has('pick “Install alongside”');await s.fits('beside');await c('install');ok(await p.evaluate(()=>given[1])==='hand','beside: next to Windows')}),
 walk('empty',1280,800,'?empty',async s=>{const {p}=s;await quick(s);ok(!await p.locator('[data-a="where:beside"]').count(),'empty: no Windows, no "next to Windows"')}),
 walk('no disk',1280,800,'?none',async s=>{await quick(s);await s.has('No disk was found');ok(!await s.on('install'),'no disk: nothing to install on');await s.fits('none')}),
 walk('tight',1280,800,'',async s=>{const {p,c,has}=s;await p.evaluate(()=>{const d=PRETEND.disks;PRETEND.disks=async()=>(await d()).map(x=>({...x,size:16e9}))});await quick(s,{kits:['play']});await p.waitForSelector('[data-a="where:all"]');await c('where:all');await has('This disk is too small for that');ok(!await s.on('install'),'tight: too small')}),
 walk('slow',1280,800,'',async s=>{const {p,next}=s;await next();await next();await next();await p.fill('#name','Bo');await p.fill('#pw','hafen la');await p.evaluate(()=>{document.querySelector('[data-a="next"]').click();const b=document.querySelector('#pw');setTimeout(()=>{b.value='hafen lampe 4417';b.dispatchEvent(new Event('input',{bubbles:true}))},200)});await p.waitForFunction(()=>U.i===4);ok(await p.evaluate(()=>U.pw)==='hafen lampe 4417','slow: a press on Next waits for the last letters')}),
]);
await browser.close();site.close();console.log(wrong?`${wrong} of ${n} wrong`:`${n} checks, all right`);process.exit(wrong?1:0);
