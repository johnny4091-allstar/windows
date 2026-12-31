/* Android's Share menu (Quick Share), tested with a phone written from the public description of the protocol, apart from the program
   it talks to. This is not the same as a real phone: node os/tests/quick.mjs */
import {spawn} from 'node:child_process';
import {createCipheriv,createDecipheriv,createECDH,createHash,createHmac,hkdfSync,randomBytes} from 'node:crypto';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import net from 'node:net';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const SHELL=join(dirname(fileURLToPath(import.meta.url)),'../shell'),PORT=41000+process.pid%18000,T=mkdtempSync(join(tmpdir(),'quick-')),home=join(T,'home');for(const d of ['Pictures','Downloads'])mkdirSync(join(home,d),{recursive:true});
let n=0,wrong=0;const ok=(y,w)=>{n++;if(!y){wrong++;console.log('WRONG: '+w)}},nap=t=>new Promise(r=>setTimeout(r,t)),until=async(f,w,t=6000)=>{for(const e=Date.now()+t;Date.now()<e;await nap(30)){const v=f();if(v)return v}ok(false,w)};

/* the desktop's side */
const heard=[],wait={};let last=0,state;const p=spawn('python3',['-I',join(SHELL,'share')],{env:{PATH:process.env.PATH,HOME:home,UPDRAFT_SHARE:T,UPDRAFT_LIB:SHELL,UPDRAFT_SHARE_PORT:PORT,UPDRAFT_SHARE_NAME:'Dana laptop',UPDRAFT_SHARE_AT:'127.0.0.1',PYTHONDONTWRITEBYTECODE:'1'},stdio:['pipe','pipe','pipe']});
let err='';p.stderr.on('data',d=>err+=d);let rest='';p.stdout.on('data',d=>{const l=(rest+d).split('\n');rest=l.pop();for(const x of l){const m=JSON.parse(x);if(m.ev==='state')state=m;if(m.ev)heard.push(m);else{wait[m.id](m);delete wait[m.id]}}});
const pc=(op,...args)=>new Promise(r=>{wait[++last]=r;p.stdin.write(JSON.stringify({id:last,op,args})+'\n')});

/* messages */
const vi=v=>{v=BigInt.asUintN(64,BigInt(v));const o=[];for(;v>127n;v>>=7n)o.push(Number(v&127n)|128);o.push(Number(v));return Buffer.from(o)};
const M=(...f)=>Buffer.concat(f.flatMap(([k,v])=>Buffer.isBuffer(v)||typeof v==='string'?[vi(k<<3|2),vi(Buffer.byteLength(v)),Buffer.from(v)]:[vi(k<<3),vi(v)]));
const D=b=>{const o={};let i=0;const num=()=>{let v=0n,s=0n;for(;;){const c=b[i++];v|=BigInt(c&127)<<s;s+=7n;if(c<128)return v}};while(i<b.length){const k=Number(num()),w=k&7;let v;if(w===0)v=Number(BigInt.asIntN(64,num()));else{const l=Number(num());v=b.subarray(i,i+l);i+=l}(o[k>>3]??=[]).push(v)}return o};
const go=(b,...path)=>path.reduce((m,k)=>D(m[k][0]),D(b));
const sha=(b,k='sha256')=>createHash(k).update(b).digest(),kd=(k,s,i)=>Buffer.from(hkdfSync('sha256',k,s,i,32));

class Phone{
 constructor(){this.buf=Buffer.alloc(0);this.want=[];this.closed=false;this.out=0;this.in=0}
 async dial(){this.s=net.connect(PORT+1,'127.0.0.1');this.s.on('error',()=>{});this.s.on('close',()=>{this.closed=true;this.want.splice(0).forEach(f=>f(null))});this.s.on('data',d=>{this.buf=Buffer.concat([this.buf,d]);this.feed()});await new Promise(r=>this.s.on('connect',r))}
 feed(){while(this.want.length&&this.buf.length>=4&&this.buf.length>=4+this.buf.readUInt32BE()){const l=this.buf.readUInt32BE(),m=this.buf.subarray(4,4+l);this.buf=this.buf.subarray(4+l);this.want.shift()(m)}}
 read(){return new Promise(r=>{if(this.closed)return r(null);this.want.push(r);this.feed()})}
 raw(b){const l=Buffer.alloc(4);l.writeUInt32BE(b.length);this.s.write(Buffer.concat([l,b]))}
 async meet({swap,name='Pixel of Dana'}={}){await this.dial();
  const info=Buffer.concat([Buffer.from([1<<1]),randomBytes(16),Buffer.from([Buffer.byteLength(name)]),Buffer.from(name)]);
  this.raw(M([1,1],[2,M([1,1],[2,M([1,'ABCD'],[2,name],[5,5],[6,info])])]));
  const e=createECDH('prime256v1');e.generateKeys();const pub=e.getPublicKey(),fix=x=>x[0]>127?Buffer.concat([Buffer.from([0]),x]):x;
  const fin=k=>M([1,4],[2,M([1,M([1,1],[2,M([1,fix(k.subarray(1,33))],[2,fix(k.subarray(33))])])])]),third=fin(pub);
  const first=M([1,2],[2,M([1,1],[2,randomBytes(32)],[3,M([1,100],[2,sha(third,'sha512')])],[4,'AES_256_CBC-HMAC_SHA256'])]);this.raw(first);
  const second=await this.read(),init=go(second,2),key=go(init[4][0],2);ok(D(second)[1][0]===3&&init[1][0]===1&&init[2][0].length===32&&init[3][0]===100,'the computer answers the greeting');
  const pad=x=>Buffer.concat([Buffer.alloc(32),x]).subarray(-32),secret=sha(e.computeSecret(Buffer.concat([Buffer.from([4]),pad(key[1][0]),pad(key[2][0])])));
  if(swap){const o=createECDH('prime256v1');o.generateKeys();this.raw(fin(o.getPublicKey()));return}
  this.raw(third);const both=Buffer.concat([first,second]),auth=kd(secret,'UKEY2 v1 auth',both),next=kd(secret,'UKEY2 v1 next',both);
  let h=0,m=1;for(const b of auth){h=(h+(b<<24>>24)*m)%9973;m=m*31%9973}this.pin=String(Math.abs(h)).padStart(4,'0');
  const c=kd(next,sha('D2D'),'client'),s=kd(next,sha('D2D'),'server'),S=sha('SecureMessage');[this.e,this.h,this.de,this.dh]=[kd(c,S,'ENC:2'),kd(c,S,'SIG:1'),kd(s,S,'ENC:2'),kd(s,S,'SIG:1')];
  const r=go(await this.read(),2);ok(r[1][0]===2&&D(r[3][0])[3][0]===1,'the computer is ready');this.raw(M([1,1],[2,M([1,2],[3,M([1,0],[3,1])])]));
  ok((await this.hear())[1][0]===3,'first half of the names');this.tell(3,4,M([1,randomBytes(72)],[2,randomBytes(6)]));this.tell(4,5,M([1,3]));ok(D((await this.hear())[5][0])[1][0]===3,'second half');return this}
 seal(f,{seq,bad}={}){const iv=randomBytes(16),c=createCipheriv('aes-256-cbc',this.e,iv),body=Buffer.concat([c.update(M([1,f],[2,seq??++this.out])),c.final()]),hb=M([1,M([1,1],[2,2],[5,iv],[6,M([1,13],[2,1])])],[2,body]),g=createHmac('sha256',this.h).update(hb).digest();if(bad)g[3]^=1;this.raw(M([1,hb],[2,g]))}
 async unseal(){const b=await this.read();if(!b)return null;const m=D(b);if(!createHmac('sha256',this.dh).update(m[1][0]).digest().equals(m[2][0]))throw Error('signature');const x=D(m[1][0]),d=createDecipheriv('aes-256-cbc',this.de,D(x[1][0])[5][0]),q=D(Buffer.concat([d.update(x[2][0]),d.final()]));if(q[2][0]!==++this.in)throw Error('order');return go(q[1][0],2)}
 pay(id,type,total,at,body,end){this.seal(M([1,1],[2,M([1,3],[4,M([1,1],[2,M([1,id],[2,type],[3,total])],[3,M([1,end?1:0],[2,at],[3,body])])])]))}
 tell(kind,field,inside){const b=M([1,1],[2,M([1,kind],[field,inside])]),id=BigInt.asIntN(64,randomBytes(8).readBigUInt64BE());this.pay(id,1,b.length,0,b,false);this.pay(id,1,b.length,b.length,Buffer.alloc(0),true)}
 /* the next whole small message, or {bye} */
 async hear(){const have=[];for(;;){const f=await this.unseal();if(!f)return{bye:'closed'};if(f[1][0]===6)return{bye:'done'};if(f[1][0]!==3)continue;const x=D(f[4][0]),c=D(x[3][0]);if(c[3])have.push(c[3][0]);if((c[1]?.[0]??0)&1)return go(Buffer.concat(have),2)}}
 offer(files,texts=[]){this.tell(1,2,M(...files.map(([name,size,type,id])=>[1,M([1,name],[2,1],[3,id],[4,size],[5,type])]),...texts.map(([t,size,id])=>[2,M([2,t],[3,1],[4,id],[5,size])])))}
}
const asks=()=>heard.filter(e=>e.ev==='ask'),answer=async a=>D((await a.hear())[3][0])[1][0];
await pc('state');await nap(300);
const big=randomBytes(3e6+17);
await Promise.all([
 /* photos and a bigger file */
 (async()=>{const a=await new Phone().meet();a.offer([['IMG 1.jpg',5,'image/jpeg',-5n],['../../film.mp4',big.length,'video/x',77n]]);const q=await until(()=>state?.jobs.find(j=>j.who==='Pixel of Dana'),'a question');ok(q.pin===a.pin&&/^\d{4}$/.test(a.pin),'both show the same four digits');ok(asks().some(x=>x.id===q.id)&&q.state==='ask','asked first');await pc('answer',q.id,true);ok(await answer(a)===1,'accepted');
  a.pay(-5n,2,5,0,Buffer.from('photo'),false);a.pay(-5n,2,5,5,Buffer.alloc(0),true);for(let i=0;i<big.length;i+=5e5)a.pay(77n,2,big.length,i,big.subarray(i,i+5e5),i+5e5>=big.length);
  ok((await a.hear()).bye==='done','a goodbye when all is there');await until(()=>heard.some(e=>e.ev==='arrived'&&e.id===q.id),'told');const f=state.jobs.find(j=>j.id===q.id);ok(f.state==='done'&&readFileSync(join(home,'Pictures/IMG 1.jpg'),'utf8')==='photo','the photo');ok(readFileSync(join(home,'Videos/film.mp4')).equals(big)&&!existsSync(join(T,'film.mp4')),'the film, in its own place')})(),
 /* a link */
 (async()=>{const a=await new Phone().meet({name:'Link'});const t='https://example.org/é';a.offer([],[['example.org',Buffer.byteLength(t),9n]]);const q=await until(()=>state?.jobs.find(j=>j.who==='Link'),'asks for text too');await pc('answer',q.id,true);await answer(a);a.pay(9n,1,Buffer.byteLength(t),0,Buffer.from(t),true);await until(()=>heard.some(e=>e.ev==='text'&&e.who==='Link'&&e.text===t),'the link arrives')})(),
 /* no; nobody there; stopped on the phone */
 (async()=>{const a=await new Phone().meet({name:'No'});a.offer([['a.txt',1,'text/plain',1n]]);const q=await until(()=>state?.jobs.find(j=>j.who==='No'),'asks');await pc('answer',q.id,false);ok(await answer(a)===2,'no means no')})(),
 (async()=>{const a=await new Phone().meet({name:'Gone'});a.offer([['a.txt',1,'text/plain',1n]]);const q=await until(()=>state?.jobs.find(j=>j.who==='Gone'),'asks');a.s.destroy();await until(()=>state.jobs.find(j=>j.id===q.id).state==='stopped','a phone that left takes its question with it')})(),
 (async()=>{const a=await new Phone().meet({name:'Huge'});a.offer([['a.bin',2**45-1,'text/plain',1n]]);ok(await answer(a)===3,'not enough space')})(),
]);
/* people who mean harm */
const cut=async(what,f)=>{const a=new Phone;await f(a);for(const e=Date.now()+3000;!a.closed&&Date.now()<e;)await nap(30);ok(a.closed,what)};
const inside=async(a,name)=>{await a.meet({name});a.offer([['x.txt',4,'text/plain',1n]]);return until(()=>state.jobs.find(j=>j.who===name),'asks')};
await Promise.all([
 cut('another key than the promised one',a=>a.meet({swap:true})),
 cut('a changed signature',async a=>{await a.meet();a.seal(M([1,1]),{bad:true})}),
 cut('the same message twice',async a=>{await a.meet();a.seal(M([1,1],[2,M([1,5])]),{seq:a.out})}),
 cut('rubbish',async a=>{await a.dial();a.raw(randomBytes(400))}),
 cut('a message without an end',async a=>{await a.dial();a.s.write(Buffer.from([255,255,255,255,1]))}),
]);
await cut('a file before the yes',async a=>{await inside(a,'Early');a.pay(1n,2,4,0,Buffer.from('evil'),true)});
await cut('more than was said',async a=>{const q=await inside(a,'More');await pc('answer',q.id,true);await answer(a);a.pay(1n,2,4,0,Buffer.from('evil+'),true)});
await cut('a file nobody spoke of',async a=>{const q=await inside(a,'Other');await pc('answer',q.id,true);await answer(a);a.pay(2n,2,4,0,Buffer.from('evil'),true)});
ok(!existsSync(join(home,'Downloads/x.txt')),'none of it reached the disk');
/* words hidden behind a file: the question names the file only */
{const a=await new Phone().meet({name:'Both'}),t='copy me';a.offer([['both.txt',2,'text/plain',1n]],[['note',t.length,9n]]);const q=await until(()=>state.jobs.find(j=>j.who==='Both'),'asks about the file');await pc('answer',q.id,true);await answer(a);
 a.pay(9n,1,t.length,0,Buffer.from(t),false);a.pay(9n,1,t.length,t.length,Buffer.alloc(0),true);a.pay(1n,2,2,0,Buffer.from('ok'),true);await until(()=>state.jobs.find(j=>j.id===q.id)?.state==='done','the file comes');ok(!heard.some(e=>e.ev==='text'&&JSON.stringify(e).includes(t)),'words nobody was asked about do not arrive')}
/* messages and names that are made to keep the computer busy */
{const mem=()=>Number(/VmHWM:\s+(\d+)/.exec(readFileSync(`/proc/${p.pid}/status`,'utf8'))[1]),before=mem(),t=Date.now();await cut('a message of a million tiny parts',async a=>{await a.meet({name:'Tiny'});a.raw(Buffer.alloc(12e6,Buffer.from([8,1])))});ok(mem()-before<90000,'takes no room: '+(mem()-before));
 const a=await new Phone().meet({name:'Long'});a.offer([['x'.repeat(9e5)+'.jpg',1,'image/jpeg',1n]]);const q=await until(()=>state.jobs.find(j=>j.who==='Long'),'a name as long as a book',9000);ok(q&&/x\.jpg$/.test(q.files?.[0]?.name??q.first??'x.jpg')&&Date.now()-t<8000,'is cut quickly');a.s.destroy()}
{const a=await new Phone().meet({name:'After'});a.offer([['after.txt',2,'text/plain',1n]]);const q=await until(()=>state.jobs.find(j=>j.who==='After'),'still works after all that');await pc('answer',q.id,true);await answer(a);a.pay(1n,2,2,0,Buffer.from('ok'),true);await until(()=>existsSync(join(home,'Downloads/after.txt'))&&state.jobs.find(j=>j.id===q.id).state==='done','and saves')}
await pc('switch','nearby',false);await nap(200);ok(await new Promise(r=>{const s=net.connect(PORT+1,'127.0.0.1',()=>r(false));s.on('error',()=>r(true))}),'switched off');
await new Promise(r=>{p.on('exit',r);p.stdin.end()});rmSync(T,{recursive:true});const odd=err.split('\n').filter(l=>l&&!/not in the Share menu|Bad\(/.test(l));ok(!odd.length,'nothing unexpected: '+odd.join('\n'));
console.log(`${n} checks, ${wrong} wrong`);process.exit(wrong?1:0);
