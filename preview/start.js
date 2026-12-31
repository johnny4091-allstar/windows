/* Wiring that runs once everything above is defined. */
listen();
document.addEventListener('keydown',e=>{if(e.key==='Escape')hide()});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.sheet,.rail,.pill,#ctx'))hide()});
addEventListener('resize',()=>{look();wins.forEach(put)});
addEventListener('online',statusBar);addEventListener('offline',statusBar);
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',look);
const themeWatch=new MutationObserver(look);themeWatch.observe(root,{attributeFilter:['data-theme']});
/* Settings draws itself again whenever something changes, for example when a device is plugged in. What somebody is typing stays until they send it. */
{const d=APPS.settings.draw,at=e=>e.id?'#'+e.id:`[name="${e.name}"]`;APPS.settings.draw=(b,w)=>{const a=b.ownerDocument.activeElement;
  const had=[...b.querySelectorAll('input')].filter(e=>(e.id||e.name)&&/^(text|password|search|email|url|tel)$/.test(e.type)&&!e.sent).map(e=>[at(e),e.value,e.value!==e.defaultValue,e===a,e.selectionStart,e.selectionEnd]);
  if(!w.sends){w.sends=true;b.addEventListener('submit',e=>{for(const x of e.target.elements)x.sent=true},true);b.addEventListener('input',e=>{e.target.sent=false},true)}
  d(b,w);for(const [id,v,typed,on,from,to] of had){const e=b.querySelector(id);if(!e)continue;if(typed)e.value=v;if(on){e.focus({preventScroll:true});e.setSelectionRange(from,to)}}}}
const start=d=>{try{const o=JSON.parse(localStorage.getItem(KEY)||'null');if(o)S=upgrade(o)}catch{}
  if(d?.S)S=upgrade(d.S);look();statusBar();
  if(d?.w)d.w.filter(o=>usable(o.id)).forEach(o=>{const w=openApp(o.id,o.arg??undefined);Object.assign(w,o);put(w)});else if(!phone())S.start.filter(usable).forEach(k=>openApp(k));
  markTop();save();setInterval(tick,500);setInterval(()=>{save();remind()},5000);setInterval(timers,500);connect().catch(()=>{cloud.mode='off';changed()})};
const hot=window.claude?.hot;
hot?.snapshot?.(()=>({S,w:[...wins.values()].map(({id,x,y,w,h,max,min,arg})=>({id,x,y,w,h,max,min,arg:arg??null}))}));
hot?.ready?hot.ready(start):start(hot?.data);
