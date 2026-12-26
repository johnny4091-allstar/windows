/* Wiring that runs once everything above is defined. */
listen();
document.addEventListener('keydown',e=>{if(e.key==='Escape')hide()});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.sheet,.rail,.pill,#ctx'))hide()});
addEventListener('resize',()=>{look();wins.forEach(put)});
addEventListener('online',statusBar);addEventListener('offline',statusBar);
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',look);
const themeWatch=new MutationObserver(look);themeWatch.observe(root,{attributeFilter:['data-theme']});
const start=d=>{try{const o=JSON.parse(localStorage.getItem(KEY)||'null');if(o)S=upgrade(o)}catch{}
  if(d?.S)S=upgrade(d.S);look();statusBar();
  if(d?.w)d.w.filter(o=>usable(o.id)).forEach(o=>{const w=openApp(o.id,o.arg??undefined);Object.assign(w,o);put(w)});else if(!phone())S.start.filter(usable).forEach(k=>openApp(k));
  markTop();save();setInterval(tick,500);setInterval(()=>{save();remind()},5000);setInterval(timers,500);connect().catch(()=>{cloud.mode='off';changed()})};
const hot=window.claude?.hot;
hot?.snapshot?.(()=>({S,w:[...wins.values()].map(({id,x,y,w,h,max,min,arg})=>({id,x,y,w,h,max,min,arg:arg??null}))}));
hot?.ready?hot.ready(start):start(hot?.data);
