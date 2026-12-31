/* Sharing with a phone, tested with the real program and real browsers that behave like an iPhone and an Android phone.
   node os/tests/share.mjs [folder for pictures] */
import {spawn,spawnSync} from 'node:child_process';
import {createHash,createHmac,randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
import {existsSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,rmSync,statSync,symlinkSync,writeFileSync,copyFileSync,readFileSync as read} from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium,devices}=createRequire(import.meta.url)('playwright');

const HERE=dirname(fileURLToPath(import.meta.url)),SHELL=join(HERE,'../shell'),PICS=process.argv[2],PORT=20000+process.pid%20000,T=mkdtempSync(join(tmpdir(),'share-'));
let n=0,wrong=0;const ok=(yes,what)=>{n++;if(!yes){wrong++;console.log('WRONG: '+what)}};
const nap=t=>new Promise(r=>setTimeout(r,t)),until=async(f,what,t=8000)=>{const end=Date.now()+t;for(;;){const v=await f();if(v)return v;if(Date.now()>end){ok(false,what);return null}await nap(40)}};
const home=join(T,'home');for(const d of ['Pictures','Downloads','Videos','Music'])mkdirSync(join(home,d),{recursive:true});
mkdirSync(join(T,'shell'));for(const f of ['phone.html','phone.js','phone.css'])symlinkSync(join(SHELL,f),join(T,'shell',f));
symlinkSync(join(HERE,'../fonts/Outfit[wght].ttf'),join(T,'shell/outfit.ttf'));writeFileSync(join(T,'shell/phone.png'),Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPj/HwADBwIAMCbHYQAAAABJRU5ErkJggg==','base64'));

/* the desktop's side: one line of JSON at a time */
class Pc{constructor(more={}){this.id=0;this.wait={};this.heard=[];this.p=spawn('python3',['-I',join(SHELL,'share')],{env:{PATH:process.env.PATH,HOME:home,UPDRAFT_SHARE:T,UPDRAFT_LIB:SHELL,UPDRAFT_SHARE_PORT:PORT,UPDRAFT_SHARE_NAME:'Dana laptop',UPDRAFT_SHARE_HOST:'dana-laptop',UPDRAFT_SHARE_QUICK:'no',UPDRAFT_SHARE_AT:'127.0.0.1',PYTHONDONTWRITEBYTECODE:'1',...more},stdio:['pipe','pipe','inherit']});
  let rest='';this.p.stdout.on('data',d=>{const l=(rest+d).split('\n');rest=l.pop();for(const x of l){const m=JSON.parse(x);if('id'in m&&!m.ev){this.wait[m.id]?.(m);delete this.wait[m.id]}else{this.heard.push(m);if(m.ev==='state')this.s=m}}})}
 raw(op,...args){return new Promise(r=>{this.wait[++this.id]=r;this.p.stdin.write(JSON.stringify({id:this.id,op,args})+'\n')})}
 async do(op,...a){const m=await this.raw(op,...a);if(m.error)throw Error(m.error);return m.ok}
 end(){return new Promise(r=>{this.p.on('exit',r);this.p.stdin.end()})}}
let pc=new Pc;const first=await pc.do('state');ok(first.on&&!first.phones.length&&first.name==='Dana laptop','a fresh start');
const HOST=first.at.find(a=>!a.includes(':'))||'127.0.0.1';
const ask=(method,path,{head={},body,host=`${HOST}:${PORT}`}={})=>new Promise((r,no)=>{const q=http.request({host:HOST,port:PORT,method,path,headers:{Host:host,...(body!==undefined?{'Content-Length':Buffer.byteLength(body)}:{}),...head}},a=>{const c=[];a.on('data',d=>c.push(d));a.on('end',()=>r({code:a.statusCode,head:a.headers,body:Buffer.concat(c)}));a.on('error',no)});q.on('error',no);q.end(body)});
const J={'Content-Type':'application/json'},mac=(k,t)=>createHmac('sha256',k).update(t).digest('hex');

/* ---------- strangers ---------- */
ok((await ask('GET','/')).code===200,'the page is there');
ok((await ask('GET','/',{host:'evil.example'})).code===403,'a made-up name leads nowhere');
ok((await ask('GET','/',{host:'dana-laptop.local:'+PORT})).code===200,"the computer's own name works");
ok((await ask('POST','/api/hello',{head:{...J,Origin:'http://evil.example'},body:'{}'})).code===403,'another site cannot press buttons');
ok((await ask('POST','/api/hello',{head:{'Content-Type':'text/plain'},body:'{}'})).code===403,'only JSON');
ok((await ask('GET','/api/wait')).code===401&&(await ask('POST','/api/offer',{head:J,body:'{"files":[]}'})).code===401&&(await ask('PUT','/api/put/000000000000/0?at=0',{body:'x'})).code===401,'nothing without a signature');
for(const p of ['/../share','/%2e%2e/share','/etc/passwd','/get/x','/phone.html'])ok((await ask('GET',p)).code===404,'no way to '+p);
ok((await ask('POST','/api/hello',{head:J,body:JSON.stringify({salt:'a'.repeat(16),mac:'0'})})).code===409,'no code on the screen, no way in');
ok(/default-src 'none'/.test((await ask('GET','/')).head['content-security-policy']),'the page may load only its own parts');

/* ---------- a phone, spoken to by hand ---------- */
const code=async()=>{const s=await pc.do('code');return Buffer.from(s.pair.url.split('#p')[1],'base64url')};
class Hand{constructor(id,key){this.id=id;this.key=key;this.n=0}
 static async in(name='Hand'){const c=await code(),salt=randomBytes(12).toString('hex'),b={salt,mac:mac(c,'hello\n'+salt),kind:'android'},say=()=>ask('POST','/api/hello',{head:J,body:JSON.stringify(b)}).then(r=>JSON.parse(r.body));const w=await say();await until(()=>pc.s.pair?.number===w.number,'the number arrives').catch(()=>{});ok(w.state==='wait'&&w.number===pc.s.pair?.number,'both screens show the same number');
  const other=await ask('POST','/api/hello',{head:J,body:JSON.stringify({salt:'b'.repeat(16),mac:mac(c,'hello\n'+'b'.repeat(16))})});ok(other.code===409,'a code lets in one phone');
  await pc.do('let',true,name);const i=await say();ok(i.state==='in','the phone is in');return new Hand(i.id,createHmac('sha256',c).update('phone\n'+salt).digest())}
 async open(){const r=JSON.parse((await ask('POST','/api/session',{head:J,body:JSON.stringify({id:this.id,salt:'s'})})).body);ok(r.mac===mac(this.key,`here\ns\n${r.session}`),'the computer proves itself');this.s=r.session;this.n=0}
 sign(m,p,b,n=++this.n){return{'X-Up':`${this.id} ${this.s} ${n} ${mac(this.key,[m,p,this.s,n,b].join('\n'))}`}}
 async post(path,b={}){const body=JSON.stringify(b),r=await ask('POST',path,{head:{...J,...this.sign('POST',path,createHash('sha256').update(body).digest('hex'))},body});return{code:r.code,...JSON.parse(r.body)}}
 async put(id,f,at,body){const path=`/api/put/${id}/${f}?at=${at}`,r=await ask('PUT',path,{head:this.sign('PUT',path,String(body.length)),body});return{code:r.code,...JSON.parse(r.body)}}
 async wait(was=''){const path='/api/wait?was='+was;const r=await ask('GET',path,{head:this.sign('GET',path,'')});return{code:r.code,...JSON.parse(r.body)}}}
const h=await Hand.in();await h.open();
ok(statSync(join(home,'.config/updraft/share.json')).mode%512===0o600,'the secrets are for this person only');
{const body='{"text":"hi"}',head={...J,...h.sign('POST','/api/text',createHash('sha256').update(body).digest('hex'))};
 ok((await ask('POST','/api/text',{head,body})).code===200,'a signed request');ok((await ask('POST','/api/text',{head,body})).code===401,'the same request again is refused');
 ok((await ask('POST','/api/text',{head:{...J,...h.sign('POST','/api/text',createHash('sha256').update('{"text":"other"}').digest('hex'))},body})).code===401,'a changed text is refused');
 ok(pc.heard.filter(e=>e.ev==='text').length===1&&pc.heard.find(e=>e.ev==='text').text==='hi','the text came once')}
for(const bad of [{files:'x'},{files:[]},{files:[{name:'a',size:-1}]},{files:[{name:'a',size:1.5}]},{files:[{name:'a',size:1e18}]},{files:[1]}])ok((await h.post('/api/offer',bad)).code===409,'refused: '+JSON.stringify(bad));
ok(/free space/.test((await h.post('/api/offer',{files:[{name:'a',size:2**44}]})).error||''),'more than the disk holds');
const names=[['../../.bashrc','.. .bashrc'],['a/b\\c:d.txt','a b c d.txt'],['.hidden','hidden'],['','File'],['\u202Egpj.exe','gpj.exe'],['x'.repeat(400)+'.jpeg','x'.repeat(196)+'.jpeg']];
{const o=await h.post('/api/offer',{files:names.map(([name])=>({name,size:3,type:'application/x-thing'}))});ok(o.state==='ask','a question first');
 ok((await h.put(o.id,0,0,'abc')).error==='ask','nothing before the yes');await pc.do('answer',o.id,true);
 for(let i=0;i<names.length;i++)ok((await h.put(o.id,i,0,'abc')).at===3,'file '+i);
 const got=readdirSync(join(home,'Downloads')).sort(),want=names.map(x=>x[1].replace(/^[ .]+/,'')).sort();ok(JSON.stringify(got)===JSON.stringify(want),'safe names: '+got.map(x=>x.slice(0,40))+' / '+want.map(x=>x.slice(0,40)));
 ok(!existsSync(join(home,'.bashrc'))&&pc.heard.some(e=>e.ev==='arrived'&&e.many===names.length),'told when all of it is there')}
{const o=await h.post('/api/offer',{files:[{name:'hidden',size:5,type:'text/plain'},{name:'none.txt',size:0,type:'text/plain'}]});await pc.do('answer',o.id,true);
 ok((await h.put(o.id,0,0,'ab')).at===2,'a piece');ok((await h.put(o.id,0,0,'zzz')).at===2,'a wrong place says where to go on');ok((await h.put(o.id,0,2,'cdefg')).at===2,'not more than was said');ok((await h.put(o.id,0,2,'cde')).at===5,'the rest');ok((await h.put(o.id,1,0,'')).at===0,'an empty file');
 ok(read(join(home,'Downloads/hidden (2)'),'utf8')==='abcde'&&read(join(home,'Downloads/hidden'),'utf8')==='abc'&&existsSync(join(home,'Downloads/none.txt')),'nothing is replaced')}
{const o=await h.post('/api/offer',{files:[{name:'n.txt',size:5}]});await pc.do('answer',o.id,false);ok((await h.put(o.id,0,0,'abcde')).error==='no','no means no');
 const q=await h.post('/api/offer',{files:[{name:'m.txt',size:5}]});await pc.do('answer',q.id,true,true);const r=await h.post('/api/offer',{files:[{name:'o.txt',size:1}]});ok(r.state==='go','always say yes');await pc.do('change',h.id,'always',false);ok((await h.post('/api/offer',{files:[{name:'p.txt',size:1}]})).state==='ask','and not any more')}
/* from the computer */
mkdirSync(join(T,'out/Trip/a'),{recursive:true});writeFileSync(join(T,'out/Trip/a/one.txt'),'one');writeFileSync(join(T,'out/Trip/two.txt'),'two');symlinkSync('/etc/passwd',join(T,'out/Trip/link'));
const big=randomBytes(30e6);writeFileSync(join(T,'out/Mountain walk é.mp4'),big);writeFileSync(join(T,'out/page.html'),'<script>1</script>');
{await h.wait();const id=await pc.do('send',h.id,[join(T,'out/Mountain walk é.mp4'),join(T,'out/Trip'),join(T,'out/page.html')]);const j=(await h.wait()).jobs.find(x=>x.id===id);ok(j&&j.files.length===3&&j.files[1].name==='Trip.zip','the phone sees the offer');
 ok(!JSON.stringify(j).includes(T),'and not where the files are');
 const a=await ask('GET','/get/'+j.files[0].key+'/x');ok(a.body.equals(big)&&a.head['content-disposition'].includes("filename*=UTF-8''Mountain%20walk%20%C3%A9.mp4"),'the whole file');
 const p=await ask('GET','/get/'+j.files[0].key+'/x',{head:{Range:'bytes=100-199'}});ok(p.code===206&&p.body.equals(big.subarray(100,200)),'a part of it');const e=await ask('GET','/get/'+j.files[0].key+'/x',{head:{Range:'bytes=-10'}});ok(e.body.equals(big.subarray(-10)),'the end of it');ok((await ask('GET','/get/'+j.files[0].key+'/x',{head:{Range:'bytes=99999999-'}})).code===416,'too far');
 const m=await ask('GET','/get/'+j.files[2].key);ok(m.head['content-type']==='application/octet-stream'&&/^attachment/.test(m.head['content-disposition']),'a page from the disk is never opened as a page');
 const z=await ask('GET','/get/'+j.files[1].key);writeFileSync(join(T,'t.zip'),z.body);const l=await new Promise(r=>{let o='';const u=spawn('python3',['-c','import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);print(z.testzip(),sorted(z.namelist()))',join(T,'t.zip')]);u.stdout.on('data',d=>o+=d);u.on('close',()=>r(o))});ok(l.trim()==="None ['Trip/a/one.txt', 'Trip/two.txt']",'a folder as a zip, without what it only points to: '+l);
 ok(pc.heard.some(x=>x.ev==='given'&&x.many===3),'told when the phone has all');
 const id2=await pc.do('send',h.id,[join(T,'out/page.html')]);const k=(await h.wait()).jobs.find(x=>x.id===id2).files[0].key;await pc.do('stop',id2);ok((await ask('GET','/get/'+k)).code===404,'a stopped offer is gone');
 const err=await pc.raw('send',h.id,[join(T,'nothing')]);ok(/could not be read/.test(err.error),'a file that is not there')}
{const t=Date.now(),w=await h.wait(),p=h.wait(w.was);setTimeout(()=>pc.do('words',h.id,'Hello phone'),300);const r=await p;ok(Date.now()-t>250&&r.jobs[0].text==='Hello phone','the phone hears at once')}
{await pc.do('drop',h.id);ok((await h.wait()).code===401,'a removed phone is out');ok((await ask('POST','/api/session',{head:J,body:JSON.stringify({id:h.id})})).code===409,'and stays out')}
{const s=await pc.do('code');await pc.do('close');const c=Buffer.from(s.pair.url.split('#p')[1],'base64url'),salt='c'.repeat(16);ok((await ask('POST','/api/hello',{head:J,body:JSON.stringify({salt,mac:mac(c,'hello\n'+salt)})})).code===409,'a closed code is worth nothing')}

/* ---------- real browsers ---------- */
const b=await chromium.launch({env:{...process.env,LC_ALL:'C.UTF-8'}}),shot=(p,name)=>PICS&&p.screenshot({path:join(PICS,name+'.png')});
const phone=async(kind,name)=>{const c=await b.newContext({...devices[kind],acceptDownloads:true}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&!/ERR_NAME_NOT_RESOLVED|Failed to load resource/.test(m.text()))errs.push(m.text())});
 const s=await pc.do('code');await p.goto(s.pair.url.replace(/\/\/[^/]+/,`//${HOST}:${PORT}`));await p.waitForSelector('.num');ok((await p.textContent('.num'))===pc.s.pair.number&&!p.url().includes('#'),name+' shows the number and hides the code');await shot(p,name+'-number');
 await pc.do('let',true,name);await p.waitForSelector('.send');return{p,c,errs,id:pc.s.phones.find(x=>x.name===name).id}};
const [i,a]=[await phone('iPhone 14','iPhone'),await phone('Pixel 7','Galaxy')];
await until(()=>pc.s.phones.filter(x=>x.here).length===2,'both phones are here');await shot(i.p,'iphone-home');
const wide=async x=>ok(await x.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'nothing sticks out');await wide(i);await wide(a);
ok(pc.s.phones.find(x=>x.id===i.id).kind==='iphone'&&pc.s.phones.find(x=>x.id===a.id).kind==='android','which kind of phone');
/* photos to the computer, with small pictures in the question */
const photo=async c=>Buffer.from((await i.p.evaluate(c=>{const k=document.createElement('canvas');k.width=900;k.height=600;const x=k.getContext('2d'),g=x.createLinearGradient(0,0,900,600);g.addColorStop(0,c[0]);g.addColorStop(1,c[1]);x.fillStyle=g;x.fillRect(0,0,900,600);return k.toDataURL('image/jpeg')},c)).split(',')[1],'base64');
const one=await photo(['#ffb057','#2f7dff']),two=await photo(['#c9b6ff','#5a4fcf']);
{pc.heard.length=0;await i.p.setInputFiles('#files',[{name:'IMG_1.jpg',mimeType:'image/jpeg',buffer:one},{name:'IMG_2.jpg',mimeType:'image/jpeg',buffer:two}]);const q=await until(()=>pc.heard.find(x=>x.ev==='ask'),'a question on the computer');const j=pc.s.jobs.find(x=>x.id===q.id);ok(j.pics.length===2&&j.who==='iPhone','with two small pictures');await shot(i.p,'iphone-waiting');
 await pc.do('answer',q.id,true);await until(()=>pc.heard.some(x=>x.ev==='arrived'&&x.folder==='Pictures'),'the photos arrive in Pictures');ok(readFileSync(join(home,'Pictures/IMG_1.jpg')).equals(one)&&readFileSync(join(home,'Pictures/IMG_2.jpg')).equals(two),'they are the same');await i.p.waitForSelector('text=It is on the computer.');await i.p.click('text=OK')}
/* both ways at the same time, with a phone that loses the network in the middle */
{pc.heard.length=0;await pc.do('change',a.id,'always',true);writeFileSync(join(T,'film.bin'),Buffer.concat([big,big]));
 const cdp=await a.c.newCDPSession(a.p);await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:5,downloadThroughput:-1,uploadThroughput:12e6});
 await a.p.setInputFiles('#files',join(T,'film.bin'));await until(()=>pc.s.jobs.some(j=>j.dir==='up'&&j.done>5e6),'it is on its way');await shot(a.p,'galaxy-sending');
 const id=await pc.do('send',a.id,[join(T,'out/Mountain walk é.mp4')]);await a.p.waitForSelector('text=wants to send you');await shot(a.p,'galaxy-offer');const [d]=await Promise.all([a.p.waitForEvent('download'),a.p.click('[data-do=yes]')]);
 ok(d.suggestedFilename()==='Mountain walk é.mp4','its name: '+d.suggestedFilename());await cdp.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});await nap(900);await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
 await until(()=>pc.heard.some(x=>x.ev==='arrived'),'it goes on where it stopped',20000);const g=join(home,'Downloads/film.bin');ok(existsSync(g)&&readFileSync(g).equals(Buffer.concat([big,big])),'the big file is whole');
 ok(readFileSync(await d.path()).equals(big),'and so is the one to the phone');await until(()=>pc.s.jobs.find(j=>j.id===id)?.state==='done','both are done')}
/* pictures and more files on an iPhone */
{writeFileSync(join(T,'out/Garden.jpg'),one);await pc.do('send',i.id,[join(T,'out/Garden.jpg'),join(T,'out/page.html')]);await i.p.waitForSelector('[data-do=yes]');await i.p.click('[data-do=yes]');await i.p.waitForFunction(()=>document.querySelector('.pics img')?.naturalWidth===900);await shot(i.p,'iphone-pictures');await wide(i);ok(await i.p.isVisible('text=Save all in one zip'),'all at once');pc.heard.length=0;await i.p.click('[data-do=end]');await until(()=>pc.heard.some(x=>x.ev==='given'),'Done tells the computer')}
/* text, both ways */
{pc.heard.length=0;await i.p.click('[data-do=write]');await i.p.fill('#words','Gate code 4417 & <b>');await i.p.click('[data-do=say]');ok((await until(()=>pc.heard.find(x=>x.ev==='text'),'text arrives'))?.text==='Gate code 4417 & <b>','as it was typed');await pc.do('words',i.id,'https://example.org/<i>');await i.p.waitForSelector('pre');ok((await i.p.textContent('pre'))==='https://example.org/<i>','text on the phone');await shot(i.p,'iphone-text');await i.p.click('[data-do=copy]');ok(await i.p.isVisible('text=Copied'),'copied');await i.p.click('[data-do=end]')}
/* no, stop */
{pc.heard.length=0;await i.p.setInputFiles('#files',{name:'x.pdf',mimeType:'application/pdf',buffer:Buffer.from('x')});const q=await until(()=>pc.heard.find(x=>x.ev==='ask'),'asks');await pc.do('answer',q.id,false);await i.p.waitForSelector('text=The computer said no.');
 const id=await pc.do('send',i.id,[join(T,'out/page.html')]);await i.p.click('[data-do=no]');await until(()=>pc.s.jobs.find(j=>j.id===id)?.state==='no','the phone can say no')}
/* the computer restarts, the phone comes back by itself; then it is removed */
{await pc.end();await i.p.waitForSelector('text=Looking for the computer');await shot(i.p,'iphone-lost');pc=new Pc;await pc.do('state');await until(()=>pc.s?.phones.find(x=>x.id===i.id)?.here,'back after a restart',12000);await i.p.waitForSelector('text=Connected');await i.p.reload();await i.p.waitForSelector('.send');
 await pc.do('drop',i.id);await i.p.waitForSelector('text=does not know this phone',{timeout:15000});ok(await i.p.evaluate(()=>localStorage.getItem('upario'))===null,'the phone forgets its secret')}
/* which addresses count: parts that are switched off come from Linux as empty entries, and tunnels are not nearby */
{const net=[{ifname:'lo',addr_info:[{local:'127.0.0.1'}]},{},{ifname:'eth0',addr_info:[{local:'192.168.7.20'},{local:'fe80::1'}]},{ifname:'wg0',addr_info:[{local:'10.9.0.2'}]},{},{ifname:'wlan0',addr_info:[{local:'10.42.0.1'},{local:'8.8.8.8'}]}],
 py=`import sys,json;sys.argv=['x'];from importlib.machinery import SourceFileLoader as L;m=L('share',${JSON.stringify(join(SHELL,'share'))}).load_module();m.run=lambda *c,**k:json.dumps([{'dev':'wlan0'}] if 'route' in c else json.loads(sys.stdin.read()));print(json.dumps(m.addresses()))`;
 const e={...process.env,UPDRAFT_LIB:SHELL,PYTHONDONTWRITEBYTECODE:'1'};delete e.UPDRAFT_SHARE_AT;
 const got=spawnSync('python3',['-W','ignore','-c',py],{input:JSON.stringify(net),env:e,encoding:'utf8'});ok(JSON.parse(got.stdout||'[]').filter(x=>!x.includes(':')).join()==='10.42.0.1,192.168.7.20','its own addresses: '+got.stdout+got.stderr.slice(-300))}
/* a phone from before comes once more: with its old key it is the same one, and somebody who only knows its number is a new one */
{const again=async(old,key,name)=>{const c=await code(),salt=randomBytes(12).toString('hex'),m=mac(c,'hello\n'+salt),b={salt,mac:m,kind:'android',old,...(key?{again:mac(key,'again\n'+m)}:{})},say=()=>ask('POST','/api/hello',{head:J,body:JSON.stringify(b)}).then(r=>JSON.parse(r.body));await say();await pc.do('let',true,name);const i=await say();return new Hand(i.id,createHmac('sha256',c).update('phone\n'+salt).digest())};
 const d=await Hand.in('Dana');await pc.do('change',d.id,'always',true);const always=i=>pc.s.phones.find(p=>p.id===i)?.always,x=await again(d.id,null,'Guest'),y=await again(d.id,randomBytes(32),'Guest 2');await pc.do('state');
 ok(x.id!==d.id&&y.id!==d.id&&always(d.id)===true&&always(x.id)===false&&pc.s.phones.find(p=>p.id===d.id).name==='Dana','a guest does not become the phone that is always let in');await d.open();ok((await d.wait()).code===200,'and that phone still works');
 const z=await again(d.id,d.key,'Dana');await pc.do('state');ok(z.id===d.id&&always(z.id)===true,'the same phone once more keeps its place');for(const p of [x,y,z])await pc.do('drop',p.id)}
/* somebody who asks and asks and never reads the answers */
{const d=await Hand.in('Slow');await d.open();const s=net.connect(PORT,'127.0.0.1');s.on('error',()=>{});s.pause();const one=`GET /api/wait HTTP/1.1\r\nHost: 127.0.0.1:${PORT}\r\n\r\n`;for(let i=0;i<60000;i+=2000)s.write(one.repeat(2000));await nap(1500);const t=Date.now();await pc.do('state');const w=await d.wait();ok(w.code===200&&Date.now()-t<3000,'keeps nobody waiting: '+(Date.now()-t)+' ms');s.destroy();await pc.do('drop',d.id)}
{await pc.do('switch','on',false);await nap(1500);ok(await ask('GET','/').then(()=>false,()=>true),'switched off, nobody answers');const s=await pc.do('switch','on',true);ok(s.on,'and on again');ok((await ask('GET','/')).code===200,'answers again')}
/* the page on the computer follows the firewall: whoever says "At home" there has nothing more to do here */
{const p=await b.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('file://'+join(SHELL,'../../preview/index.html'));await p.waitForFunction(()=>typeof SHARE==='object'&&typeof GUARD==='object');
 const says=()=>p.evaluate(()=>wins.get('share').body.innerText);await p.evaluate(()=>{SHARE.place=()=>GUARD.d.place;GUARD.d.place='pub';openApp('share')});await nap(300);ok((await says()).includes('Phones cannot reach you here'),'in a public place no phone gets here');
 await p.evaluate(()=>{GUARD.d.place='home';GUARD.changed()});await nap(900);ok(!(await says()).includes('cannot reach'),'at home it goes on by itself');ok(!errs.length,'no errors on the desktop: '+errs);await p.close()}
ok(!i.errs.length&&!a.errs.length,'no errors on the page: '+[...i.errs,...a.errs]);
await b.close();await pc.end();ok(!existsSync(join(home,'.cache/updraft/arriving')),'nothing half is left behind');rmSync(T,{recursive:true});
console.log(`${n} checks, ${wrong} wrong`);process.exit(wrong?1:0);
