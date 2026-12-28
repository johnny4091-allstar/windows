/* The real moving in, in the window that move.js draws. */
MOVE.real=true;
{
const X=MOVE,op=(...a)=>call('move',...a);
/* Before Upario is installed there is no place to move into, and installing over Windows deletes what is there. */
X.block=()=>INFO.live?'<h3>First install Upario</h3><p>Then this window brings your files over from Windows.</p><p class="mvbad"><b>Is Windows on this computer?</b> If you install Upario over it, its files are gone for good. Copy them to a USB disk first, or keep the old disk and put Upario on another one.</p>':'';
X.find=()=>op('find');X.unlock=(id,key)=>op('unlock',id,key);X.look=p=>op('look',p);X.copy=(p,l)=>op('copy',p,l);
const away=()=>op('close').catch(()=>{});
X.stop=()=>X.from==='wifi'?X.oldEnd():op('stop').catch(()=>{});
X.over=()=>{if(X.from!=='wifi')away()};
/* With the window closed nothing stays open, except while files are on their way or bookmarks wait. */
X.closed=()=>{clearInterval(wait);wait=0;if(X.at==='go')return;if(X.at==='look')op('stop').catch(()=>{});if(X.from==='wifi'&&['code','done'].includes(X.at))X.oldEnd();else away();Object.assign(X,{at:'from',bad:'',busy:'',key:'',end:null,run:null,marks:null})};
let wait=0;
X.putMarks=async()=>{const m=await op('marks').catch(()=>null);if(!m||m.ev!=='marks'){if(X.marks?.soon){X.marks=null;X.changed()}return}const was=X.marks;X.marks=m;if(JSON.stringify(was)!==JSON.stringify(m))X.changed();
 clearInterval(wait);wait=0;if(m.wait&&wins.get('move'))wait=setInterval(X.putMarks,4000)};
X.see=()=>openApp('files');
X.usePaper=async()=>{try{const data=await op('paper'),old=S.fs.find(f=>f.id==='oldwall');if(old)old.data=data;else S.fs.push({id:'oldwall',name:'Old wallpaper',kind:'image',parent:'pics',size:data.length/1e6,data});setting('paper','img:oldwall');X.paper='on';X.changed()}catch(e){toast('That did not work',e.message)}};
X.canAdd=()=>!INFO.live&&INFO.online;X.add=async p=>{while(SHOP.busy)await new Promise(r=>setTimeout(r,500));if(!SHOP.has(p))await SHOP.add(p)};
/* The programs that are here already are known once App Depot has looked. */
{const d=APPS.move.draw;let asked=false;APPS.move.draw=(b,w)=>{d(b,w);if(!SHOP.ready&&!asked){asked=true;recount().then(()=>X.changed(),()=>{asked=false})}}}

/* ---------- the old computer over the network: Share takes the files ---------- */
X.addr=()=>(SHARE.d.at||[]).find(a=>!a.includes(':'))+':53317';
X.oldStart=async()=>{if(GUARD.d.place==='pub')throw Error('This network is marked as a public place, so nothing can reach this computer. Is it your own? Then say so in Protection, and try again.');
 await call('guard','set','share',true).catch(()=>{});const d=await call('share','old');SHARE.d=d;SHARE.changed();return true};
X.oldEnd=async()=>{X.old=null;try{const d=await call('share','old_end');SHARE.d=d;SHARE.changed();if(!d.on)await call('guard','set','share',false)}catch{}};
{const c=SHARE.changed;SHARE.changed=()=>{c();if(SHARE.d.old||X.old)X.heardOld(SHARE.d.old||null)}}

/* ---------- one quiet offer, when Windows is on this computer ---------- */
setTimeout(async()=>{if(INFO.live||S.offered)return;S.offered=true;save();if(await op('offer').catch(()=>false))toast('Windows is on this computer too','Move in can bring your files over.','Have a look',()=>openApp('move'))},45000);
}
