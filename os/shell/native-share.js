/* The real sharing in the window that share.js draws. */
Object.assign(SHARE,{real:true,d:{on:true,nearby:true,name:'',quick:false,phones:[],pair:null,jobs:[],error:'',at:[]},wifi:null});
{
const X=SHARE;let begun=false,ap=false;
X.do=async(op,...a)=>{
 /* The door in the firewall belongs to the switch: open while sharing is on, and only at home. */
 if(op==='code'||op==='switch'&&a[0]==='on')await call('guard','set','share',op==='code'||a[1]).catch(e=>{if(a[1]!==false)throw e});
 return call('share',op,...a)};
X.opened=()=>{if(begun)return;begun=true;X.run('state');call('own_wifi_can').then(v=>{ap=v;X.changed()}).catch(()=>{})};
X.place=()=>GUARD.off?'home':GUARD.d.cut?'cut':GUARD.d.place;X.ap=()=>ap;
X.own=on=>call('own_wifi',on);
let to='';X.pick=p=>{to=p||'';call('pick_files')};
X.told=m=>{if(m.ev==='picked'){const p=to;to='';if(!m.list.length)return;X.hand(m.list);if(p)X.send(p)}else X.heard(m)};
X.open=p=>ask('open',p);X.copy=t=>ask('clip',t);X.link=u=>ask('link',u);X.shape=shape;
/* Files can be handed over while the desktop was still starting. */
{const h=X.hand;X.hand=l=>{h(l);X.opened()}}
}
