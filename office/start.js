/* Opens the saved files, adds the examples the first time, and shows the first screen. */
(async()=>{await Store.open();Store.sync();
  if(!Store.get('app-seeded')){const now=Date.now();samples().forEach(([kind,name,data,more],i)=>newFile(kind,name,data,{id:'demo'+(i+1),at:now-(i*3.7+.4)*36e5,made:now-864e5*(6+i),...more}));Store.put({id:'app-seeded',kind:'app',data:1})}
  const rail=$('#rail');rail.innerHTML=`<button data-app="home" title="Home" aria-label="Home">${MARK}</button><hr>${ORDER.map(a=>`<button data-app="${a}" title="${INFO[a].name}" aria-label="${INFO[a].name}">${ic(a)}</button>`).join('')}`;$$('button',rail).forEach(b=>b.onclick=()=>go(b.dataset.app));
  addEventListener('hashchange',()=>route());route(true);
  addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='o'){e.preventDefault();importFiles()}});
})();
