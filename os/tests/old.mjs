/* Moving in from an old computer over the network: the real program and a real browser that stands in for the old computer.
   node os/tests/old.mjs [folder for pictures] */
import {spawn} from 'node:child_process';
import {createHash,createHmac,randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
import {existsSync,mkdirSync,mkdtempSync,readdirSync,readFileSync as read,rmSync,statSync,symlinkSync,utimesSync,writeFileSync} from 'node:fs';
import http from 'node:http';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');
const HERE=dirname(fileURLToPath(import.meta.url)),SHELL=join(HERE,'../shell'),PICS=process.argv[2],PORT=20000+process.pid%20000,T=mkdtempSync(join(tmpdir(),'old-')),home=join(T,'home');
let n=0,wrong=0;const ok=(yes,what)=>{n++;if(!yes){wrong++;console.log('WRONG: '+what)}},nap=t=>new Promise(r=>setTimeout(r,t));
const until=async(f,what,t=15000)=>{const end=Date.now()+t;for(;;){const v=await f();if(v)return v;if(Date.now()>end){ok(false,what);return null}await nap(40)}};
mkdirSync(join(T,'shell'),{recursive:true});for(const f of ['phone.html','phone.js','phone.css'])symlinkSync(join(SHELL,f),join(T,'shell',f));symlinkSync(join(HERE,'../fonts/Outfit[wght].ttf'),join(T,'shell/outfit.ttf'));writeFileSync(join(T,'shell/phone.png'),'');
mkdirSync(join(home,'Documents'),{recursive:true});writeFileSync(join(home,'Documents/letter.txt'),'my own letter');
const put=(p,d='x',t=1600000000)=>{p=join(T,'win',p);mkdirSync(dirname(p),{recursive:true});writeFileSync(p,d);utimesSync(p,t,t)};
const film=randomBytes(21e6);put('Documents/letter.txt','their letter');put('Documents/Taxes/2025/return.pdf','%PDF');put('Documents/desktop.ini');put('Documents/~$letter.docx');put('Documents/empty.txt','');put('Documents/.vscode/settings.json','{}');put('Documents/café & co 100%.txt','odd');put('Documents/gone.txt','taken away before it was sent');
for(let i=0;i<900;i++)put(`Pictures/${2000+i%9}/photo ${i}.jpg`,'picture '+i);put('Videos/film.mp4',film);put('Projects/house/roof.dwg','roof');
put('Theo/Documents/his.txt','his');put('Theo/Music/song.mp3','song');put('Theo/AppData/Local/secret.db','no');put('Theo/notes.txt','loose');

class Pc{constructor(){this.id=0;this.wait={};this.heard=[];this.p=spawn('python3',['-I',join(SHELL,'share')],{env:{PATH:process.env.PATH,HOME:home,UPDRAFT_SHARE:T,UPDRAFT_LIB:SHELL,UPDRAFT_SHARE_PORT:PORT,UPDRAFT_SHARE_NAME:'Dana laptop',UPDRAFT_SHARE_HOST:'dana-laptop',UPDRAFT_SHARE_QUICK:'no',UPDRAFT_SHARE_AT:'127.0.0.1',PYTHONDONTWRITEBYTECODE:'1'},stdio:['pipe','pipe','inherit']});
  let rest='';this.p.stdout.on('data',d=>{const l=(rest+d).split('\n');rest=l.pop();for(const x of l){const m=JSON.parse(x);if('id'in m&&!m.ev){this.wait[m.id]?.(m);delete this.wait[m.id]}else{this.heard.push(m);if(m.ev==='state')this.s=m}}})}
 do(op,...args){return new Promise((r,no)=>{this.wait[++this.id]=m=>m.error?no(Error(m.error)):r(m.ok);this.p.stdin.write(JSON.stringify({id:this.id,op,args})+'\n')})}
 end(){return new Promise(r=>{this.p.on('exit',r);this.p.stdin.end()})}}
const pc=new Pc;await pc.do('state');await pc.do('switch','on',false);
const ask=(method,path,head,body='')=>new Promise((r,no)=>{const q=http.request({host:'127.0.0.1',port:PORT,method,path,headers:{Host:'127.0.0.1:'+PORT,'Content-Length':Buffer.byteLength(body),...head}},a=>{const c=[];a.on('data',d=>c.push(d));a.on('end',()=>r({code:a.statusCode,...JSON.parse(Buffer.concat(c)||'{}')}))});q.on('error',no);q.end(body)});
ok(await ask('GET','/',{}).then(()=>false,()=>true),'closed while sharing is off');

/* ---------- spoken to by hand ---------- */
const J={'Content-Type':'application/json'},mac=(k,t)=>createHmac('sha256',k).update(t).digest('hex'),stretch=c=>{let k=Buffer.alloc(0);for(let i=0;i<60000;i++)k=createHash('sha256').update(k).update(c).digest();return k};
let s=await pc.do('old');ok(/^[A-HJKMNP-Z2-9]{8}$/.test(s.old.code)&&s.old.stage==='wait'&&s.on,'a code to type');
const hello=(code,salt='a'.repeat(24))=>ask('POST','/api/hello',J,JSON.stringify({salt,mac:mac(stretch(code),'hello\n'+salt),kind:'old'}));
ok((await hello('AAAABBBB')).code===409,'a wrong code');const w=await hello(s.old.code);ok(w.state==='in','the right one');ok((await hello(s.old.code,'b'.repeat(24))).code===409,'it works once');
ok(!pc.s.phones.length&&pc.s.old.stage==='in'&&!read(join(home,'.config/updraft/share.json'),'utf8').includes(w.id),'it is not one of the phones, and it is not remembered');
const key=createHmac('sha256',stretch(s.old.code)).update('phone\n'+'a'.repeat(24)).digest(),se=await ask('POST','/api/session',J,JSON.stringify({id:w.id,salt:'s'}));let c=0;
const post=(path,b)=>{const body=JSON.stringify(b);return ask('POST',path,{...J,'X-Up':`${w.id} ${se.session} ${++c} ${mac(key,['POST',path,se.session,c,createHash('sha256').update(body).digest('hex')].join('\n'))}`},body)};
const sent=(id,k,body)=>{const path=`/api/put/${id}/${k}?at=0`;return ask('PUT',path,{'X-Up':`${w.id} ${se.session} ${++c} ${mac(key,['PUT',path,se.session,c,String(body.length)].join('\n'))}`},body)};
ok((await post('/api/bring',{files:[{p:['Documents','a'],s:1,t:1}]})).code===409,'nothing before the plan');await post('/api/plan',{of:9,total:9});
for(const p of [['Documents'],['..','a'],['/etc','a'],['Documents','..','..','x'],['Documents',''],['.config','autostart','x.desktop'],['Documents','.'],'Documents/a'])ok((await post('/api/bring',{files:[{p,s:1,t:1}]})).code===409,'refused: '+JSON.stringify(p));
for(const f of [{p:['Documents','a'],s:-1,t:1},{p:['Documents','a'],s:1},{p:['Documents','a'],s:1,t:'x'},1])ok((await post('/api/bring',{files:[f]})).code===409,'refused: '+JSON.stringify(f));
{const r=await post('/api/bring',{files:[{p:['Documents','a/../../b\\c','x\n.txt'],s:3,t:1e12},{p:['From Windows','Work','長'.repeat(200)+'.txt'],s:3,t:1e12}]});ok(r.want.length===2,'two to send');ok((await sent(r.id,0,'abc')).at===3&&(await sent(r.id,1,'abc')).at===3,'they arrive');
 ok(existsSync(join(home,'Documents/a .. .. b c/x .txt'))&&!existsSync(join(home,'b')),'a path stays inside');ok(/^長+~[0-9a-f]{6}\.txt$/.test(readdirSync(join(home,'Documents/From Windows/Work'))[0]),'a name that is too long');
 ok(statSync(join(home,'Documents/a .. .. b c/x .txt')).mtimeMs===1e12,'the date is kept');ok((await post('/api/bring',{files:[{p:['Documents','a/../../b\\c','x\n.txt'],s:3,t:1e12}]})).want.length===0,'what is here is not sent again')}
rmSync(join(home,'Documents/a .. .. b c'),{recursive:true});rmSync(join(home,'Documents/From Windows'),{recursive:true});
s=await pc.do('old_end');ok(!s.old&&!s.on,'sharing is off again afterwards');ok((await post('/api/plan',{of:1,total:1}).catch(()=>({code:0}))).code!==200,'and the old computer is out');

/* ---------- a browser on the old computer ---------- */
const browser=await chromium.launch({env:{...process.env,LC_ALL:'C.UTF-8'}}),ctx=await browser.newContext({viewport:{width:1100,height:820},userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0'}),page=await ctx.newPage(),bad=[];page.setDefaultTimeout(12000);page.on('pageerror',e=>bad.push(String(e)));
const shot=async k=>PICS&&page.screenshot({path:join(PICS,k+'.png')});
s=await pc.do('old');await page.goto('http://127.0.0.1:'+PORT);await page.waitForSelector('#code');await shot('old1');
await page.fill('#code','abc');await page.press('#code','Enter');ok(await page.waitForSelector('text=The code has 8 letters'),'too short');
await page.fill('#code','AAAABBBB');await page.press('#code','Enter');await page.waitForSelector('text=That code is not right');
const t0=Date.now();await page.fill('#code',s.old.code.slice(0,4).toLowerCase()+' '+s.old.code.slice(4));await page.press('#code','Enter');await page.waitForSelector('.homes');ok(Date.now()-t0<4000,'typing the code takes '+(Date.now()-t0)+' ms');
const pick=async(k,dir)=>{const [c]=await Promise.all([page.waitForEvent('filechooser'),page.click(`[data-id="${k}"]`)]);await c.setFiles(join(T,'win',dir))};
await pick('Documents','Documents');await page.waitForSelector('[data-id=Documents].has');ok(/^6 files/.test(await page.textContent('[data-id=Documents] small')),'the folder without what Windows hides: '+await page.textContent('[data-id=Documents] small'));
await pick('Documents','Documents');await pick('Pictures','Pictures');await pick('Another folder','Projects');await pick('Another folder','Videos');await page.waitForSelector('[data-id=Videos].has');
/* a folder that is dragged in, here the one of a whole person */
{const d=await ctx.newCDPSession(page),b=await page.locator('#drop').boundingBox(),at={x:b.x+80,y:b.y+30,data:{items:[],files:[join(T,'win/Theo')],dragOperationsMask:1}};for(const type of ['dragEnter','dragOver','drop'])await d.send('Input.dispatchDragEvent',{type,...at})}
await until(async()=>/files?/.test(await page.textContent('[data-id=Music] small')),'the dragged folder was taken apart');await shot('old2');
ok(/^Move 911 files/.test((await page.textContent('[data-do=go]')).trim()),'all together: '+await page.textContent('[data-do=go]'));
rmSync(join(T,'win/Documents/gone.txt'));await page.route('**/api/put/**',async r=>{await nap(15);r.continue().catch(()=>{})});await page.click('[data-do=go]');await until(()=>pc.s.old.files>120,'it runs');await shot('old3');ok(pc.s.old.stage==='go'&&pc.s.old.of===911&&pc.s.old.total>21e6,'the new computer knows how much is coming');ok(!pc.s.jobs.length,'and it is not in the list of Share');
await page.click('[data-do=halt]');await page.waitForSelector('text=Stopped. Press Move');const half=pc.s.old.files;await nap(400);await page.unroute('**/api/put/**');
/* the network goes away and comes back */
await page.click('[data-do=go]');await until(()=>pc.s.old.files>half+40,'it goes on');await ctx.setOffline(true);await nap(1500);await ctx.setOffline(false);
await page.waitForSelector('text=Your things are on Dana laptop',{timeout:60000});await shot('old4');
const words=await page.textContent('.card p');ok(/^910 files are there, \d+ of them were there already/.test(words),'the words at the end: '+words);
const e=await until(()=>pc.heard.find(m=>m.ev==='old'),'the new computer is told');ok(e.files===910&&e.same>=half-4&&e.bad===1&&(await page.textContent('.card li')).includes('gone.txt')&&!existsSync(join(home,'Documents/gone.txt')),'with numbers: '+JSON.stringify(e));
const D=join(home,'Documents'),is=(p,d)=>existsSync(join(home,p))&&read(join(home,p)).equals(Buffer.from(d));
ok(is('Documents/letter.txt','my own letter')&&is('Documents/letter (2).txt','their letter'),'nothing is replaced');ok(is('Videos/film.mp4',film),'a large file is whole');ok(readdirSync(join(home,'Pictures')).length===9&&is('Pictures/2003/photo 3.jpg','picture 3')&&is('Pictures/2008/photo 899.jpg','picture 899'),'folders keep their shape');
ok(is('Documents/Taxes/2025/return.pdf','%PDF')&&is('Documents/empty.txt','')&&is('Documents/.vscode/settings.json','{}')&&is('Documents/café & co 100%.txt','odd'),'odd names, empty and hidden files');
ok(is('Documents/From Windows/Projects/house/roof.dwg','roof')&&is('Documents/his.txt','his')&&is('Music/song.mp3','song')&&is('Documents/From Windows/Theo/notes.txt','loose'),'other folders have their place');
ok(!existsSync(join(D,'desktop.ini'))&&!existsSync(join(D,'~$letter.docx'))&&!JSON.stringify(readdirSync(D,{recursive:true})).includes('secret'),'no junk');ok(statSync(join(home,'Pictures/2003/photo 3.jpg')).mtimeMs===16e11,'dates are kept');
ok(!readdirSync(join(home,'.cache/updraft/arriving')).length,'nothing is left over');
/* once more: nothing to do */
await page.click('[data-do=more]');await pick('Documents','Documents');await page.waitForSelector('[data-id=Documents].has');await page.click('[data-do=go]');await page.waitForSelector('text=5 of them were there already');
await page.reload();await page.waitForSelector('.homes');ok(true,'it is still known after a reload');
await pc.do('old_end');await page.waitForSelector('#code',{timeout:30000});ok(!bad.length,'no errors on the page: '+bad.join(' | '));
await browser.close();await pc.end();rmSync(T,{recursive:true});console.log(wrong?`${wrong} of ${n} wrong`:`All ${n} checks passed`);process.exit(wrong?1:0);
