/* The real firewall and VPNs in the pages that guard.js draws, and this computer's own licence. */
Object.assign(GUARD,{real:true,wait:true,off:'The firewall is starting.',d:{...GUARD.sample(),place:'none',net:null,stopped:0,log:[],apps:[],doors:[],vpns:[],vpn:{name:'',uuid:'',on:false,dropped:false,held:false,busy:'',error:'',last:'',nodns:false},asks:[]}});
{
const P=GUARD;
P.pic=a=>a.icon==='updraft'?`<img src="updraft://icon/updraft" alt="">`:a.icon?pic(Object.keys(APPS).find(k=>APPS[k].prog===a.icon)||a.icon):`<i class="gdl">${g('net')}</i>`;
P.do=(op,...a)=>/^vpn_/.test(op)?call(op,...a):call('guard',op,...a);
let turn=0;
P.load=async()=>{const mine=++turn;try{const d=await call('guard','state');if(mine!==turn)return;P.d=d;P.off='';P.wait=false}catch(e){if(mine===turn){P.off=e.message;P.wait=false}}};
/* Many things can happen at once, so look again at most twice a second. */
let due=0;const again=()=>{if(due)return;due=setTimeout(async()=>{due=0;await P.load();P.changed()},400)};
P.told=m=>{if(m.ev==='changed'||m.ev==='ask')again();else P.heard(m)};
P.begin=()=>{P.load().then(P.changed);setInterval(()=>{if(P.off)again()},8000)};
P.shape=shape;P.demo=()=>{};
/* What an app used grows by itself, so its page looks again while it is open. */
let count=0;P.opened=k=>{clearInterval(count);count=0;if(k==='apps')count=setInterval(again,4000);if(k!=='vpn')P.look(false)};
/* Scanning a code: show what the camera sees and look for a code in it, twice a second. */
let eye=0;
P.look=async on=>{clearInterval(eye);eye=0;if(!on){if(P.form?.live)P.form.live=false;if(P.lens){P.lens=false;call('camera','').catch(()=>{})}return}
 const c=PARTS.d.cams.find(c=>c.on)||PARTS.d.cams[0];P.bad='';try{await call('camera',c.node);P.lens=true;if(P.form?.k!=='scan')return P.look(false);P.form.live=true;P.draw();let busy=false,n=0;
  eye=setInterval(async()=>{const i=wins.get('guard')&&$('#gdeye',wins.get('guard').body);if(!i)return P.look(false);i.src='updraft://camera/frame?'+n++;if(busy||n%3)return;busy=true;try{const r=await call('vpn_code');if(r&&P.lens){P.look(false);await P.added(r)}}catch(e){P.bad=e.message;P.look(false);P.draw()}busy=false},220)}catch(e){P.bad=e.message;P.lens=false;P.draw()}};
}
LICENCE.pc=null;LICENCE.needed=keysOn;LICENCE.over='This computer and your files keep working, and so do security fixes. A key brings back new versions of Upario.';
LICENCE.locked=()=>!!S.lic?.locked;
LICENCE.take=r=>{S.lic=r.lic;LICENCE.pc=r.pc;LICENCE.trial=r.trial;save()};
LICENCE.free=async()=>LICENCE.take(await call('deactivate'));
