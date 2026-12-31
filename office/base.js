/* Shared by every app: helpers, saved files, icons, menus, dialogs and the frame around an open file. */
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const make=h=>{const t=document.createElement('template');t.innerHTML=h.trim();return t.content.firstElementChild};
const uid=()=>'x'+Math.random().toString(36).slice(2,10);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const copy=o=>JSON.parse(JSON.stringify(o));
/* Runs f when nothing has happened for ms, and with most given at the latest that long after the first call. */
const later=(f,ms,most)=>{let t=0,last,from;const run=()=>{clearTimeout(t);t=0;f(...last)},g=(...a)=>{last=a;if(!t)from=Date.now();clearTimeout(t);t=setTimeout(run,most?Math.max(0,Math.min(ms,from+most-Date.now())):ms)};g.now=()=>{if(t)run()};return g};
const phone=()=>innerWidth<=760;
const DAY=864e5, today=(d=new Date())=>new Date(d.getFullYear(),d.getMonth(),d.getDate());
const plusDays=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n,d.getHours(),d.getMinutes());
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const fromIso=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const say=(d,o)=>new Date(d).toLocaleDateString('en-US',o);
const clock=d=>new Date(d).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
const when=t=>{const d=today(new Date(t)),n=Math.round((today()-d)/DAY);return n===0?clock(t):n===1?'Yesterday':n>1&&n<7?say(t,{weekday:'long'}):say(t,{month:'short',day:'numeric',year:new Date(t).getFullYear()===new Date().getFullYear()?undefined:'numeric'})};

/* ---------- apps ---------- */
const APPS={}, ORDER=['write','tables','present','mail','calendar','chat','notebook','tasks','forms','diagrams','drive'];
const W='fill="#fff"',H='fill="#fff" opacity=".5"',L='fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round"';
const INFO={
  home:{name:'Home',c:'#2b4df5'},
  write:{name:'Write',what:'Documents',one:'document',c:'#0b7d77',art:['#17938b','#075b58',`<path ${W} d="M13 13.500a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v21a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3Z"/><path stroke="#075b58" stroke-width="2.300" stroke-linecap="round" d="M18 17.500h12M18 22.500h12M18 27.500h7"/><path fill="#075b58" d="m27.500 32.800 6.800-6.800 2.200 2.200-6.800 6.800-2.900.7Z"/>`]},
  tables:{name:'Tables',what:'Spreadsheets',one:'spreadsheet',c:'#5160c4',art:['#6475d6','#333f91',`<path ${W} d="M11 15a3 3 0 0 1 3-3h20a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3Z"/><path stroke="#333f91" stroke-width="2" d="M11 19.500h26M11 27.700h26M20 12v24"/><path fill="#333f91" opacity=".28" d="M20 19.500h17v8.200H20z"/>`]},
  present:{name:'Present',what:'Slides',one:'presentation',c:'#c2553a',art:['#e07a4b','#96371f',`<path ${W} d="M10.500 14.500a2.500 2.500 0 0 1 2.500-2.500h22a2.500 2.500 0 0 1 2.500 2.500v14a2.500 2.500 0 0 1-2.500 2.500H13a2.500 2.500 0 0 1-2.500-2.500Z"/><path ${L} opacity=".55" stroke-width="2.700" d="M24 31v3M18.500 37 24 33.500l5.500 3.500"/><path fill="#96371f" d="M21 17.300v8.400a.9.9 0 0 0 1.400.8l6.300-4.200a.9.9 0 0 0 0-1.600l-6.300-4.200a.9.9 0 0 0-1.400.8Z"/>`]},
  mail:{name:'Mail',what:'Mail and people',one:'message',c:'#2e74b8',art:['#4d95d6','#1d4a7a',`<path ${H} d="M11 18.500 24 10l13 8.500V22H11Z"/><path ${W} d="M11 18.500 24 27l13-8.500V33a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3Z"/>`]},
  calendar:{name:'Calendar',what:'Events',one:'event',c:'#c44536',art:['#d9604d','#86281b',`<path ${W} d="M12 20h24v13.500a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3Z"/><path ${H} d="M15 13.500h18a3 3 0 0 1 3 3V18H12v-1.500a3 3 0 0 1 3-3Z"/><path ${L} stroke-width="2.700" d="M18 11.500v3.500M30 11.500v3.500"/><path stroke="#86281b" stroke-width="3" stroke-linecap="round" d="M17.500 25.500h.1M24 25.500h.1M30.500 25.500h.1M17.500 31h.1M24 31h.1"/>`]},
  chat:{name:'Chat',what:'Teams and meetings',one:'chat',c:'#8a4fa3',art:['#a868bf','#5f3373',`<path ${H} d="M20 11h14a4 4 0 0 1 4 4v8a4 4 0 0 1-3 3.900V31l-4.500-4H20a4 4 0 0 1-4-4v-8a4 4 0 0 1 4-4Z"/><path ${W} d="M13.500 18.500H28a3.500 3.500 0 0 1 3.500 3.500v7a3.500 3.500 0 0 1-3.500 3.500h-8.500L14 37v-4.500h-.5A3.500 3.500 0 0 1 10 29v-7a3.500 3.500 0 0 1 3.500-3.500Z"/><path stroke="#5f3373" stroke-width="2.200" stroke-linecap="round" d="M15.500 23.500h10.500M15.500 27.800h6.500"/>`]},
  notebook:{name:'Notebook',what:'Notes and ink',one:'notebook',c:'#a06a12',art:['#d59a35','#8f590b',`<path ${W} d="M15 11.500h17a3 3 0 0 1 3 3v19a3 3 0 0 1-3 3H15Z"/><path ${H} d="M13 11.500h3v25h-3a1.500 1.500 0 0 1-1.500-1.500V13a1.500 1.500 0 0 1 1.500-1.500Z"/><path fill="none" stroke="#8f590b" stroke-width="2.300" stroke-linecap="round" d="M20 18h10M20 23c2-2 3 2 5 0s3 1 5 0M20 28.500h6"/>`]},
  tasks:{name:'Tasks',what:'Lists and boards',one:'board',c:'#2f7f56',art:['#46a876','#1a5a39',`<rect ${H} x="11.500" y="12" width="25" height="24" rx="4"/><path ${L} stroke-width="3.500" d="m17.500 24.500 4.700 4.700L31 19.500"/>`]},
  forms:{name:'Forms',what:'Surveys and quizzes',one:'form',c:'#b03f72',art:['#cc5c8d','#751f48',`<path ${W} d="M13 13.500a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v21a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3Z"/><circle cx="18.700" cy="18.500" r="2.300" fill="#751f48"/><circle cx="18.700" cy="25" r="2.100" fill="none" stroke="#751f48" stroke-width="1.500"/><circle cx="18.700" cy="31.300" r="2.100" fill="none" stroke="#751f48" stroke-width="1.500"/><path stroke="#751f48" stroke-width="2.200" stroke-linecap="round" d="M24 18.500h6.500M24 25h6.500M24 31.300h4"/>`]},
  diagrams:{name:'Diagrams',what:'Flowcharts and org charts',one:'diagram',c:'#4c6570',art:['#6f8893','#364a53',`<path ${L} opacity=".6" stroke-width="2.500" d="M24 19v5M16 30v-6h16v6"/><rect ${W} x="18" y="10.500" width="12" height="8.500" rx="2"/><rect ${W} x="10.500" y="29" width="11" height="8.500" rx="4.200"/><path ${W} d="m32 27.500 5.800 5.800-5.800 5.800-5.800-5.800Z"/>`]},
  drive:{name:'Drive',what:'All your files',one:'file',c:'#3a6990',art:['#5588b3','#2a5377',`<path ${H} d="M11.500 16a3 3 0 0 1 3-3h5.700a3 3 0 0 1 2.300 1.100L24.200 16h9.300a3 3 0 0 1 3 3v5h-25Z"/><path ${W} d="M11.500 21h25v11.500a3 3 0 0 1-3 3h-19a3 3 0 0 1-3-3Z"/>`]}};
const ic=k=>`<svg class="ic" viewBox="0 0 48 48" style="--t1:${INFO[k].art[0]};--t2:${INFO[k].art[1]}" aria-hidden="true">${INFO[k].art[2]}</svg>`;
/* The Upario logo. The colours sit in a picture of their own at the start of the page, so every copy can use them. */
const MARK='<svg class="mark" viewBox="0 0 100 100" aria-hidden="true"><path d="M46.500 8.500A28 28 0 0 0 91.500 53.500A42 42 0 0 1 50 92H24A16 16 0 0 1 8 76V50A42 42 0 0 1 46.500 8.500Z" fill="url(#mw)"/><path d="M72 9A19 19 0 1 1 71.990 9Z" fill="url(#ms)"/></svg>';

/* Line icons on a 20-unit grid. */
const G={undo:'M7 4 3.500 7.500 7 11M3.500 7.500H12a4.500 4.500 0 0 1 0 9H8',redo:'m13 4 3.500 3.500L13 11M16.500 7.500H8a4.500 4.500 0 0 0 0 9h4',left:'M3 5h14M3 10h9M3 15h12',center:'M3 5h14M5.500 10h9M4 15h12',right:'M3 5h14M8 10h9M5 15h12',just:'M3 5h14M3 10h14M3 15h14',ul:'M8 5h9M8 10h9M8 15h9M3.500 5h.1M3.500 10h.1M3.500 15h.1',ol:'M8.500 5H17M8.500 10H17M8.500 15H17M3 3.500l1.500-.7v4M3 12.200c.3-1 2.500-1 2.500.3 0 1-2.500 1.300-2.500 3h2.700',check:'m4 10.500 4 4 8-9',checks:'M9.500 5H17M9.500 12.500H17M3 4.500l1.500 1.500L7 3.500M3 12l1.500 1.500L7 11',indent:'M3 4h14M9 8.500h8M9 12h8M3 16.500h14M3 8l2.700 2.200L3 12.500',outdent:'M3 4h14M9 8.500h8M9 12h8M3 16.500h14M5.700 8 3 10.200l2.700 2.300',link:'M8.500 11.500a3.500 3.500 0 0 0 5 0l2.500-2.500a3.500 3.500 0 0 0-5-5L10 5M11.500 8.500a3.500 3.500 0 0 0-5 0L4 11a3.500 3.500 0 0 0 5 5l1-1',image:'M3 4.500h14v11H3zM3 13l4-4 3.500 3.500L13 10l4 4M13 7.200h.1',table:'M3 4h14v12H3zM3 8h14M3 12h14M8 4v12M12.700 4v12',chart:'M3.500 3v13.500H17M7 13V9M10.500 13V6M14 13v-2.500',shape:'M3 3.500h7.500V11H3zM13 17a4 4 0 1 0 0-8',text:'M4 5V3.500h12V5M10 3.500v13M7.500 16.500h5',comment:'M4 4h12a1 1 0 0 1 1 1v7.500a1 1 0 0 1-1 1h-5L7 17v-3.500H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z',find:'M9 14.500a5.500 5.500 0 1 0 0-11 5.500 5.500 0 0 0 0 11ZM13 13l4 4',plus:'M10 4v12M4 10h12',minus:'M4 10h12',x:'m5 5 10 10M15 5 5 15',down:'m5.500 8 4.500 4.500L14.500 8',up:'m5.500 12 4.500-4.500 4.500 4.500',prev:'M12.500 5 7.500 10l5 5',next:'m7.500 5 5 5-5 5',more:'M4.500 10h.1M10 10h.1M15.500 10h.1',star:'m10 3 2.200 4.500 5 .7-3.600 3.500.8 4.900-4.400-2.300-4.400 2.300.8-4.900L2.800 8.200l5-.7Z',folder:'M2.500 5.500a1 1 0 0 1 1-1h4L9.500 7h7a1 1 0 0 1 1 1v7.500a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1Z',file:'M5 2.500h6.500L15 6v11.500H5zM11.500 2.500V6H15',trash:'M3.500 5.500h13M8 5.500V3.500h4v2M5 5.500l.7 11.500h8.600L15 5.500M8.500 8.500v5.500M11.500 8.500v5.500',copy:'M7 7h9.500v10H7zM13 7V3.500H3.500V13H7',cut:'M6 13.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM14 13.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM7 14 13.500 3M13 14 6.500 3',paste:'M6.500 4H4v13h12V4h-2.500M7 2.500h6v3H7z',brush:'M12.500 9.500 17 3.500 9.500 7l-1 1ZM8.500 8 12 11.500c.5 3-2 5.500-8.500 5.500 2-1.500 1.500-3 2-5 .4-1.800 1.500-3.200 3-4Z',download:'M10 3v9.500M6 9l4 4 4-4M3.500 16.500h13',upload:'M10 13V3.500M6 7l4-4 4 4M3.500 16.500h13',print:'M5.500 7.500V3h9v4.500M5.500 14H3V8.500a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1V14h-2.500M5.500 11.500h9V17h-9z',history:'M3.500 10a6.500 6.500 0 1 0 2-4.700L3.500 7M3.500 3.500V7H7M10 6.500V10l2.500 1.500',page:'M4.500 2.500h11v15h-11zM7 6h6M7 9h6',break:'M4 2.500v5h12v-5M4 17.500v-5h12v5M2.500 10h2M7 10h2M11 10h2M15.500 10h2',quote:'M4 5v10M8 6h9M8 10h9M8 14h6',clear:'M5 4h10M10 4 8.500 10.500M7.500 16h3M12.500 11.500l4.500 4.500M17 11.500 12.500 16',play:'M6 3.500v13L16.500 10Z',layout:'M2.500 4h15v12h-15zM2.500 8h15M9 8v8',theme:'M10 3a7 7 0 1 0 0 14c1.500 0 1.500-1 1-2s0-2 1.500-2H15a2 2 0 0 0 2-2c0-4.500-3-8-7-8ZM6.500 9h.1M9 6.200h.1M12.700 6.700h.1',notes:'M3 3.500h14v9H3zM5 15h10M7.500 17.500h5',front:'M7 7h10v10H7zM13 4V3H3v10h1',back:'M3 3h10v10H3zM16 7h1v10H7v-1',rotate:'M15.500 6A7 7 0 1 0 17 10M16 2.500V6h-3.500',sum:'M15 5V3.500H5L10.500 10 5 16.500h10V15',filter:'M3 4h14l-5.500 6.500V16l-3-1.500v-4Z',sort:'M6 4v12M3 13l3 3 3-3M11.500 5H17M11.500 9.500H16M11.500 14h2.500',freeze:'M3 3.500h14v13H3zM3 8h14M8 3.500v13M3 5.700h14M5.500 3.500v13',fx:'M11 3.500c-3-1-3.500 1-4 3.500L5.500 14c-.4 2-1 3-2.500 2.500M4.500 8h6M10.500 11l5 5.500M15.500 11l-5 5.500',border:'M3.500 3.500h13v13h-13zM10 3.500v13M3.500 10h13',wrap:'M3 4h14M3 9.500h11.500a2.700 2.700 0 0 1 0 5.500H10M12 13l-2 2 2 2M3 15h3.500',merge:'M3 4.500h14v11H3zM5.500 10h3.500M7.500 8.200 9.300 10l-1.800 1.800M14.500 10H11M12.500 8.200 10.700 10l1.800 1.800',cond:'M3 3.500h14v13H3zM3 8h14M3 12.200h14M5.500 5.700h7M5.500 10h4M5.500 14.300h9',mail:'M2.500 5h15v10.500h-15zM2.500 5.500 10 11l7.500-5.500',send:'m3 10 14-6.500L12.500 17 9.500 11ZM9.500 11 17 3.500',reply:'M8 4.500 3 9.500l5 5M3.500 9.500H12c3 0 5 2 5 6',replyall:'M10.500 4.500l-5 5 5 5M6.500 4.500l-5 5 5 5M6 9.500h6.500c3 0 5 2 5 6',forward:'m12 4.500 5 5-5 5M16.500 9.500H8c-3 0-5 2-5 6',archive:'M3 3.500h14V8H3zM4.500 8v8.500h11V8M8 11.500h4',clock:'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM10 6v4.200l2.700 1.600',tag:'M3 3h7l7.500 7.500-7 7L3 10ZM6.500 6.500h.1',attach:'m15.500 9-5.800 5.800a3.500 3.500 0 0 1-5-5L11 3.600a2.400 2.400 0 0 1 3.400 3.400L8.300 13a1.200 1.200 0 0 1-1.700-1.700L12 6',cal:'M3 5h14v12H3zM3 8.500h14M7 3v3.500M13 3v3.500',people:'M7.500 9.500a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2 16.500c0-3 2.300-5 5.500-5s5.500 2 5.500 5M13 4a2.700 2.700 0 0 1 0 5.200M15 11.800c2 .7 3 2.400 3 4.700',video:'M2.500 5.500h10v9h-10zM12.500 9l5-2.500v7l-5-2.500',novideo:'M2.500 5.500h7M12.500 8v-2.500h-.5M12.500 9l5-2.500v7l-2-1M12.500 12.500v2h-10v-9M2.500 2.500l15 15',mic:'M10 2.500a2.300 2.300 0 0 1 2.300 2.300v4.700a2.300 2.300 0 0 1-4.600 0V4.800A2.300 2.300 0 0 1 10 2.500ZM5 9a5 5 0 0 0 10 0M10 14v3.500',nomic:'M7.700 7.700v1.800a2.300 2.300 0 0 0 3.500 2M12.300 9V4.800a2.300 2.300 0 0 0-4.400-1M5 9a5 5 0 0 0 7.700 4.200M15 9a5 5 0 0 1-.6 2.300M10 14v3.500M2.500 2.500l15 15',screen:'M2.500 4h15v10h-15zM7 17h6M10 11.500V7M8 8.500 10 6.500l2 2',hand:'M6 10V5.500a1.200 1.200 0 0 1 2.400 0V9M8.400 9V4a1.200 1.200 0 0 1 2.400 0v5M10.800 9V5a1.200 1.200 0 0 1 2.400 0v5M13.200 10V7a1.200 1.200 0 0 1 2.300 0v5c0 3.500-2 5.500-5 5.500-2.500 0-3.700-1-5-3L3.500 11.500c-.6-1.200.8-2.200 1.800-1.200L6 11',leave:'M3 11.500c4-4 10-4 14 0l-2 2.500-3-1.500V10M8 10v2.500L5 14l-2-2.500',smile:'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM7 11.500c1.500 2.300 4.500 2.300 6 0M7.500 8h.1M12.500 8h.1',hash:'M8 3 6 17M14 3l-2 14M3.500 7.500h13.500M3 12.500h13.500',pen:'M3.500 16.500 4.500 12 14 2.800l3.200 3.200L8 15.500ZM12 4.800 15.200 8',marker:'M5 12 13 3.500l3.500 3.500L8 15l-4 .5ZM3 17.500h14',eraser:'M8 16.500H5L2.700 14a1 1 0 0 1 0-1.300l8.500-8.500a1 1 0 0 1 1.300 0l4 4a1 1 0 0 1 0 1.300l-7 7M6.700 8.700l5.500 5.500M8 16.500h9',cursor:'M4.500 3 16 9.500l-5 1.200L8.500 16Z',list:'M3 5h14M3 10h14M3 15h14',board:'M3 3.500h4v13H3zM8.500 3.500h4v8h-4zM14 3.500h3.500v10.500H14z',grid:'M3 3h5.500v5.500H3zM11.500 3H17v5.500h-5.500zM3 11.500h5.500V17H3zM11.500 11.500H17V17h-5.500z',sun:'M10 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM10 2.500v1.700M10 15.800v1.700M2.500 10h1.700M15.800 10h1.700M4.700 4.700l1.200 1.200M14.100 14.100l1.200 1.200M4.700 15.300l1.200-1.200M14.100 5.900l1.200-1.200',flag:'M4.500 17.500v-14M4.500 4c4-2 6 2 10.500 0v7.500c-4.500 2-6.500-2-10.500 0',arrow:'M3.500 10h13M12 5.500l4.500 4.500-4.500 4.500',full:'M3 7.500V3h4.500M12.500 3H17v4.500M17 12.500V17h-4.500M7.500 17H3v-4.500',eye:'M2 10c2-3.700 4.700-5.500 8-5.500s6 1.800 8 5.500c-2 3.700-4.700 5.500-8 5.500S4 13.700 2 10ZM10 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z',gear:'M10 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM10 2.500l1 2.200 2.300.4 1.700-1.500 1.500 1.500-1.300 2 .8 2.100 2 .8v2l-2 .8-.8 2 1.300 2-1.500 1.500-2-1.200-2 .7-1 2.200-1-2.200-2-.7-2 1.200L3.500 15l1.300-2-.8-2-2-.8v-2l2-.8.8-2.100-1.300-2L5 3.600l1.700 1.500L9 4.700Z',swap:'M4 7h11.500M12.500 4l3 3-3 3M16 13H4.500M7.500 10l-3 3 3 3',lock:'M4.500 9h11v8h-11zM6.500 9V6.500a3.500 3.500 0 0 1 7 0V9',edit:'M12 4.500 4 12.500l-.7 4.200 4.200-.7 8-8ZM11 5.500 14.500 9'};
const g=k=>`<svg class="g" viewBox="0 0 20 20" aria-hidden="true"><path d="${G[k]||''}"/></svg>`;

/* ---------- saved files ---------- */
/* Everything stays in this browser. Files and each app's own records share one store. The office can be open in several windows: each save
   leaves a new number in localStorage, and the other windows then fetch what changed. Earlier copies of a file are records of their own,
   "old-<file>-<time>-<size>", and are read only when somebody asks for them. */
const REV='upario-office-', rev=id=>{try{return localStorage.getItem(REV+id)||''}catch{return''}}, setRev=(id,v)=>{try{v?localStorage.setItem(REV+id,v):localStorage.removeItem(REV+id)}catch{}};
const olds=id=>IDBKeyRange.bound(`old-${id}-`,`old-${id}.`), answer=r=>new Promise((y,n)=>{r.onsuccess=()=>y(r.result);r.onerror=()=>n(r.error)});
/* Pictures inside texts, each kept once. Undo and the check for changes hold many texts, and most share the same pictures. */
let pics=[],picAt=new Map();
const pack=t=>t.replace(/data:[\w/+.-]+;base64,[\w+/=]{2000,}/g,p=>{if(!picAt.has(p)){picAt.set(p,pics.length);pics.push(p)}return `\u0001${picAt.get(p)}\u0001`}), unpack=t=>t.replace(/\u0001(\d+)\u0001/g,(_,n)=>pics[n]);
/* Takes over what another window saved. Objects that are in use here stay the same objects. */
function take(a,b){const both=(o,n)=>o&&n&&typeof o==='object'&&typeof n==='object'&&Array.isArray(o)===Array.isArray(n)?take(o,n):n;
  if(Array.isArray(a)){const had=new Map(a.filter(x=>x?.id).map(x=>[x.id,x]));a.splice(0,a.length,...b.map((n,i)=>both(n?.id?had.get(n.id):a[i]?.id?0:a[i],n)));return a}
  for(const k of Object.keys(a))if(!(k in b))delete a[k];for(const k of Object.keys(b))a[k]=both(a[k],b[k]);return a}
const Store={map:new Map(),seen:new Map(),bad:new Set(),db:null,last:null,
  tx(){return this.db.transaction('files','readwrite')},
  async open(){
    try{this.db=await new Promise((y,n)=>{const r=indexedDB.open('updraft-office',1);r.onupgradeneeded=()=>r.result.createObjectStore('files',{keyPath:'id'});r.onsuccess=()=>y(r.result);r.onerror=r.onblocked=()=>n(r.error)});
      this.db.onclose=()=>{this.db=null;mood()};
      for(const r of [IDBKeyRange.upperBound('old-'),IDBKeyRange.lowerBound('old.')])for(const f of await answer(this.db.transaction('files').objectStore('files').getAll(r))){this.map.set(f.id,f);this.seen.set(f.id,f.rev||'')}
      for(const f of this.map.values())if(f.old){const t=this.tx(),s=t.objectStore('files');for(const v of f.old)s.put({id:`old-${f.id}-${v.at}-0`,kind:'old',at:v.at,data:v.data});delete f.old;s.put(f)}  // until 0.9.0 they were inside the file
    }catch{this.db=null}},
  /* Hands everything over at once, so it also works while the window closes. What was there before is kept as an earlier copy: the first time after opening,
     every ten minutes, and when more than half of it goes away. The first copy and the newest eleven stay. */
  write(f,bare){if(!this.db)return Promise.resolve(false);const id=f.id,L=!bare&&this.last?.id===id?this.last:null,was=L&&{...L},v=uid();
    let t;try{t=this.tx();const s=t.objectStore('files');
      if(L){const now=pack(JSON.stringify(f.data));if(now!==L.data){
        if(!L.kept||Date.now()-L.kept>6e5||now.length<L.data.length/2){const d=unpack(L.data);L.kept=Date.now();s.put({id:`old-${id}-${L.at}-${d.length}`,kind:'old',at:L.at,data:JSON.parse(d)})}
        L.data=now}L.at=f.at}
      if(bare)s.delete(olds(id));f.rev=v;s.put(f);t.commit?.()}catch{try{t?.abort()}catch{}if(L)Object.assign(L,was);return Promise.resolve(false)}
    const before=this.seen.get(id)||'';this.seen.set(id,v);setRev(id,v);
    return new Promise(y=>{t.oncomplete=()=>{y(true);if(L&&L.kept!==was.kept)this.thin(id)};t.onabort=()=>{if(L)Object.assign(L,was);if(rev(id)===v){this.seen.set(id,before);setRev(id,before)}y(false)}})},
  thin(id){const s=this.tx().objectStore('files');s.getAllKeys(olds(id)).onsuccess=e=>{const k=e.target.result;let n=k.reduce((n,x)=>n+ +x.split('-').at(-1),0);while(k.length>2&&(k.length>12||n>8e7)){const [x]=k.splice(1,1);n-=x.split('-').at(-1);s.delete(x)}}},
  put(f){this.map.set(f.id,f);keepSafe(f);return f},
  del(id){this.map.delete(id);this.seen.delete(id);this.bad.delete(id);setRev(id,'');if(this.db)try{const s=this.tx().objectStore('files');s.delete(id);s.delete(olds(id))}catch{}},
  get(id){return this.map.get(id)},
  files(){return [...this.map.values()].filter(f=>f.kind!=='app')},
  olds(id){return this.db?answer(this.db.transaction('files').objectStore('files').getAll(olds(id))):Promise.resolve([])},
  /* Somebody saved this one in another window. With changes on both sides nothing is fetched: saving then makes a second file. */
  async pull(id){const v=rev(id);if(!this.db||v===(this.seen.get(id)||''))return;
    if(!v){if(shown.split('-').slice(1).join('-')!==id){this.map.delete(id);this.seen.delete(id);redraw(id)}return}
    let r;for(let i=0;i<40;i++){r=await answer(this.db.transaction('files').objectStore('files').get(id)).catch(()=>0);if(r?.rev===v||rev(id)!==v)break;await new Promise(y=>setTimeout(y,50))}
    if(rev(id)!==v)return this.pull(id);if(!r)return;if(r.rev!==v)setRev(id,r.rev||'');  // that save did not work out
    settle?.();const f=this.map.get(id);if(f&&waiting.has(id)&&f.kind!=='app')return;
    this.seen.set(id,r.rev||'');if(f)take(f,r);else this.map.set(id,r);redraw(id)},
  sync(){try{for(const k of Object.keys(localStorage))if(k.startsWith(REV))this.pull(k.slice(REV.length))}catch{}},
  /* One record that belongs to an app, such as the mailbox. */
  app(id,start){let r=this.map.get('app-'+id);if(!r)r=this.put({id:'app-'+id,kind:'app',data:start()});return r}};
addEventListener('storage',e=>{if(e.key?.startsWith(REV))Store.pull(e.key.slice(REV.length))});
const EXT={write:'docx',tables:'xlsx',present:'pptx',diagrams:'svg',forms:'csv',notebook:'html',file:''};
const newFile=(kind,name,data,more={})=>Store.put({id:uid(),kind,name,data,folder:'',star:0,trash:0,made:Date.now(),at:Date.now(),...more});
const waiting=new Map();let saving=0,told=false,settle=null;  // settle: an app puts words that are still being typed into its file
const savedText=()=>!Store.db?'Not saved: storage is off':Store.bad.size?'Not saved: no room left':saving||waiting.size?'Saving…':'Saved in this browser';
const mood=busy=>$$('.saved').forEach(s=>{s.textContent=busy&&Store.db?'Saving…':savedText();s.toggleAttribute('data-bad',!Store.db||Store.bad.size>0)});
async function keepSafe(f){saving++;let ok=await Store.write(f);
  if(!ok&&Store.db&&(ok=await Store.write(f,true))&&(await Store.olds(f.id)).length===0)toast('There was little room left, so the earlier versions of this file were removed.');
  saving--;Store.bad[ok?'delete':'add'](f.id);if(!Store.bad.size)told=false;else if(!told&&Store.db){told=true;toast('This browser has no room left. Your last changes are not saved. Save the file to your computer: File, Save as.',0,0,12000)}mood()}
function touch(f){f.at=Date.now();
  let w=waiting.get(f.id);if(!w){w=later(()=>{waiting.delete(f.id);if(!apart(f))keepSafe(f)},f.kind==='app'?0:500,1000);waiting.set(f.id,w)}w();mood()}
/* The same file was changed in another window too. Both stay: what was written here becomes a file of its own. */
function apart(f){if(f.kind==='app'||!Store.seen.has(f.id)||rev(f.id)===Store.seen.get(f.id)||!rev(f.id))return false;
  const n=newFile(f.kind,f.name+' (second copy)',copy(f.data),{folder:f.folder}),here=shown===f.kind+'-'+f.id;Store.pull(f.id);if(here)go(f.kind+'-'+n.id);toast(`${f.name} was changed in another window at the same time. What you wrote here is now a second copy.`,0,0,9000);return true}
const flush=closing=>{try{settle?.(closing)}catch(e){console.error(e)}[...waiting.values()].forEach(w=>w.now())};
addEventListener('pagehide',()=>flush(true));document.addEventListener('visibilitychange',()=>document.hidden?flush():Store.sync());addEventListener('pageshow',e=>e.persisted&&Store.sync());
addEventListener('beforeunload',e=>{flush(true);if(Store.bad.size)e.preventDefault()});setInterval(()=>Store.bad.forEach(id=>Store.get(id)&&!waiting.has(id)&&keepSafe(Store.get(id))),15e3);
/* Shows what came from another window, but not under somebody's hands. */
let redrawing=0;
function redraw(id){const [app,file]=shown.split('-');if(id===(file||'app-'+app)||!file)redrawing||=setTimeout(function look(){
  if($('dialog')||!file&&$$('#app :is(input:not([type=checkbox],[type=radio]),textarea,[contenteditable=true])').some(e=>(e.value??e.textContent).trim())){redrawing=setTimeout(look,1500);return}
  redrawing=0;const all=$$('#app *'),i=all.findIndex(e=>e.scrollTop>0),y=i<0?0:all[i].scrollTop;route(true);const e=i<0?null:$$('#app *')[i];if(e)e.scrollTop=y},60)}
async function saveAs(name,blob){
  if(window.claude?.use){const d=await claude.use('downloads');if(!d)return toast('This view cannot save files to your computer.');
    try{await d.save({filename:name,data:blob});toast(`${name} is ready`)}catch{toast('The file was not saved.')}return}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4e3)}
const safeName=s=>(s||'Untitled').replace(/[\\/:*?"<>|\n]+/g,' ').trim().slice(0,90)||'Untitled';

/* ---------- small windows ---------- */
function toast(text,act,run,ms){const t=make(`<div class="toast"><span>${esc(text)}</span>${act?`<button>${esc(act)}</button>`:''}</div>`);$('#toasts').append(t);
  const end=()=>t.remove(),k=setTimeout(end,ms||(act?7000:3200));$('button',t)?.addEventListener('click',()=>{clearTimeout(k);end();run()})}
let popOff=null;
function closePop(){if(popOff){const f=popOff;popOff=null;f()}}
/* Puts a small panel next to a button, or at a point. */
function popup(at,node,{cls='',keep}={}){closePop();const p=$('#pop');p.className=cls;p.replaceChildren(node);p.hidden=false;p.style.cssText='left:0;top:0';
  const r=at.getBoundingClientRect?at.getBoundingClientRect():{left:at.x,right:at.x,top:at.y,bottom:at.y},w=p.offsetWidth,h=p.offsetHeight;
  let y=r.bottom+6;if(y+h>innerHeight-8)y=Math.max(8,Math.min(r.top-h-6,innerHeight-h-8));if(y<8)y=8;
  p.style.left=clamp(r.left,8,Math.max(8,innerWidth-w-8))+'px';p.style.top=y+'px';
  const away=e=>{if(!p.contains(e.target)&&!(at.contains&&at.contains(e.target)))closePop()},key=e=>{if(e.key==='Escape'){e.stopPropagation();closePop();at.focus?.()}};
  setTimeout(()=>addEventListener('pointerdown',away,true));addEventListener('keydown',key,true);
  if(at.setAttribute)at.setAttribute('aria-expanded','true');
  popOff=()=>{p.hidden=true;p.replaceChildren();removeEventListener('pointerdown',away,true);removeEventListener('keydown',key,true);at.removeAttribute?.('aria-expanded');keep?.()};return p}
/* items: {t:label,i:icon,k:shortcut,run,on,off} or '-' or {h:'Heading'} */
function menu(at,items){const m=make('<div class="menu" role="menu"></div>');
  items.filter(Boolean).forEach(x=>{if(x==='-')return m.append(make('<hr>'));if(x.h)return m.append(make(`<b>${esc(x.h)}</b>`));
    const b=make(`<button role="menuitem" ${x.off?'disabled':''} ${x.on?'aria-checked="true"':''}>${x.pic||(x.i?g(x.i):'<i></i>')}<span>${esc(x.t)}</span>${x.on?g('check'):x.k?`<kbd>${esc(x.k)}</kbd>`:''}</button>`);
    if(x.style)$('span',b).style.cssText=x.style;
    b.onpointerdown=e=>e.preventDefault();b.onclick=()=>{closePop();x.run()};m.append(b)});
  popup(at,m);const bs=$$('button:not(:disabled)',m);if(matchMedia('(pointer:fine)').matches&&!x_editing())bs[0]?.focus();
  m.onkeydown=e=>{const i=bs.indexOf(document.activeElement);if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();bs[(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length].focus()}}}
const x_editing=()=>document.activeElement?.isContentEditable;
/* A dialog with fields. Resolves to the values, or null when closed. */
function ask({title,text,fields=[],ok='OK',cancel='Cancel',body,wide,danger,ready}){return new Promise(done=>{closePop();
  const d=make(`<dialog class="${wide?'wide':''}"><form method="dialog"><h2>${esc(title)}</h2>${text?`<p class="soft">${esc(text)}</p>`:''}<div class="fields">${fields.map(f=>`<label class="f ${f.half?'half':''}" ${f.type==='check'?'data-check':''}><span>${esc(f.label)}</span>${
    f.type==='select'?`<select id="d-${f.id}" name="${f.id}">${f.options.map(o=>{const [v,t]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}" ${String(v)===String(f.value)?'selected':''}>${esc(t)}</option>`}).join('')}</select>`
    :f.type==='area'?`<textarea id="d-${f.id}" name="${f.id}" rows="${f.rows||4}" placeholder="${esc(f.hint||'')}">${esc(f.value)}</textarea>`
    :f.type==='check'?`<input type="checkbox" id="d-${f.id}" name="${f.id}" ${f.value?'checked':''}>`
    :`<input id="d-${f.id}" name="${f.id}" type="${f.type||'text'}" value="${esc(f.value??'')}" placeholder="${esc(f.hint||'')}" ${f.min!=null?`min="${f.min}"`:''} ${f.max!=null?`max="${f.max}"`:''} ${f.step?`step="${f.step}"`:''} ${f.list?`list="l-${f.id}"`:''} autocomplete="off">${f.list?`<datalist id="l-${f.id}">${f.list.map(o=>`<option value="${esc(o)}">`).join('')}</datalist>`:''}`}</label>`).join('')}</div><div class="own"></div>
    <div class="go">${cancel?`<button type="button" class="btn" data-no>${esc(cancel)}</button>`:''}<button class="btn ${danger?'bad':'p'}" value="ok">${esc(ok)}</button></div></form></dialog>`);
  if(body)$('.own',d).append(body);document.body.append(d);let out=null;const f=$('form',d);
  f.onsubmit=()=>{out={};fields.forEach(x=>{const e=f.elements[x.id];out[x.id]=x.type==='check'?e.checked:e.value})};
  $('[data-no]',d)?.addEventListener('click',()=>d.close());d.onclick=e=>{if(e.target===d)d.close()};
  d.onclose=()=>{d.remove();done(out)};d.close_=v=>{out=v??{};d.close()};d.showModal();ready?.(d);const first=$('input:not([type=checkbox]),textarea,select',d);if(first&&!phone()){first.focus();first.select?.()}})}

const INKS=['#0c1030','#4b5273','#8b999d','#d9ddec','#ffffff','#2b4df5','#17938b','#7a9a43','#2f7f56','#d59a35','#e07a4b','#cd5846','#bd4a6d','#a868bf','#6475d6','#3f80bd'],
  TINTS=['#fff3b0','#ffe0c2','#ffd3cd','#ffd6e6','#ecdcf7','#dde1fb','#d3e8fa','#cdeeea','#daf0dc','#eaf0cf','#f0f2fa','#e3e8ea'];
function colours(at,{now,none,tints,pick}){const p=make(`<div class="inks"><div>${(tints?[...TINTS,...INKS]:[...INKS,...TINTS]).map(c=>`<button style="background:${c}" aria-label="${c}" data-c="${c}" ${c===now?'aria-pressed="true"':''}></button>`).join('')}</div><div class="row">${none?`<button class="btn" data-c="">${esc(none)}</button>`:''}<label class="btn">Other<input type="color" id="inkown" value="${/^#[0-9a-f]{6}$/i.test(now||'')?now:'#2b4df5'}"></label></div></div>`);
  $$('[data-c]',p).forEach(b=>{b.onpointerdown=e=>e.preventDefault();b.onclick=()=>{closePop();pick(b.dataset.c)}});$('#inkown',p).onchange=e=>{const v=e.target.value;closePop();pick(v)};popup(at,p)}
/* Lets the person choose a picture. Large ones are made smaller so saving stays quick. */
const pickFile=(accept,many)=>new Promise(y=>{const i=make(`<input type="file" accept="${accept}" ${many?'multiple':''} hidden>`);i.onchange=()=>{y(many?[...i.files]:i.files[0]);i.remove()};document.body.append(i);i.click()});
async function pictureOf(file,max=1600){const url=URL.createObjectURL(file);try{const im=await new Promise((y,n)=>{const i=new Image;i.onload=()=>y(i);i.onerror=n;i.src=url});
  const k=Math.min(1,max/Math.max(im.naturalWidth||800,im.naturalHeight||600)),c=document.createElement('canvas');c.width=Math.round((im.naturalWidth||800)*k);c.height=Math.round((im.naturalHeight||600)*k);const x=c.getContext('2d');x.drawImage(im,0,0,c.width,c.height);
  return {src:c.toDataURL(file.type==='image/jpeg'?'image/jpeg':'image/png',.85),w:c.width,h:c.height}}finally{URL.revokeObjectURL(url)}}

/* ---------- text that people format ---------- */
const OKTAG={P:1,DIV:1,BR:1,B:1,STRONG:1,I:1,EM:1,U:1,S:1,STRIKE:1,SUB:1,SUP:1,SPAN:1,FONT:1,A:1,H1:1,H2:1,H3:1,H4:1,UL:1,OL:1,LI:1,BLOCKQUOTE:1,PRE:1,TABLE:1,TBODY:1,THEAD:1,TR:1,TD:1,TH:1,IMG:1,HR:1,FIGURE:1,MARK:1,CODE:1};
const OKCSS=['color','background-color','font-weight','font-style','text-decoration','text-decoration-line','font-family','font-size','text-align','line-height','margin-left','width','vertical-align'];
/* Rebuilds pasted or opened text from a short list of allowed tags, so nothing else comes along with it. */
function cleanHtml(html,plain){const doc=new DOMParser().parseFromString(html,'text/html'),walk=(n,to)=>{for(const c of n.childNodes){
  if(c.nodeType===3){to.append(c.data);continue}if(c.nodeType!==1)continue;const T=c.tagName;if(['SCRIPT','STYLE','TITLE','META','LINK','TEMPLATE','IFRAME','OBJECT','SVG','MATH'].includes(T.toUpperCase()))continue;
  if(!OKTAG[T]){walk(c,to);continue}const e=document.createElement(T);
  if(!plain)for(const p of OKCSS){const v=c.style?.getPropertyValue(p);if(v&&!/url|expression|var\(/i.test(v))e.style.setProperty(p,v)}
  if(T==='A'){const h=c.getAttribute('href')||'';if(/^(https?:|mailto:|#)/i.test(h))e.setAttribute('href',h)}
  if(T==='IMG'){const s=c.getAttribute('src')||'';if(!/^data:image\/(png|jpe?g|gif|webp);/i.test(s))continue;e.setAttribute('src',s);if(c.getAttribute('width'))e.setAttribute('width',c.getAttribute('width'));e.alt=c.alt||''}
  if(T==='FONT'){for(const a of['color','face','size'])if(c.getAttribute(a))e.setAttribute(a,c.getAttribute(a))}
  for(const a of['colspan','rowspan'])if(c.getAttribute(a))e.setAttribute(a,parseInt(c.getAttribute(a))||1);
  for(const k of['break','c','check'])if(c.dataset?.[k]!=null)e.dataset[k]=c.dataset[k];
  if(/^(title|sub|lead|checks|done|note)$/.test(c.className))e.className=c.className;
  walk(c,e);to.append(e)}};const out=document.createElement('div');walk(doc.body,out);return out.innerHTML}
const plain=html=>{const d=new DOMParser().parseFromString(String(html||'').replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr)[^>]*>/gi,'$& \n'),'text/html');return d.body.textContent.replace(/[ \t\u00a0]+/g,' ').trim()};
const cmd=(c,v)=>{try{document.execCommand('styleWithCSS',false,true)}catch{}return document.execCommand(c,false,v)};
const onCmd=c=>{try{return document.queryCommandState(c)}catch{return false}};
const FONTS=['Hanken Grotesk','Outfit','Source Serif 4','Arial','Georgia','Times New Roman','Verdana','Trebuchet MS','Courier New'];
const SIZES=[9,10,11,12,14,16,18,20,24,28,32,40,48,60,72];
/* The browser only knows seven font sizes, so mark the text with the largest and swap in the real one. */
function fontSize(root,pt){document.execCommand('styleWithCSS',false,false);document.execCommand('fontSize',false,7);$$('font[size="7"]',root).forEach(f=>{f.removeAttribute('size');f.style.fontSize=pt+'pt'});$$('span',root).forEach(s=>{if(/xxx-large|-webkit-xxx-large/.test(s.style.fontSize))s.style.fontSize=pt+'pt'})}
const css2hex=c=>{if(!c||c==='transparent')return'';if(c[0]==='#')return c.length===4?'#'+[...c.slice(1)].map(x=>x+x).join(''):c.slice(0,7);const m=c.match(/rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)(?:[,/ ]+([\d.]+))?/);if(!m||m[4]==='0')return'';return'#'+[1,2,3].map(i=>(+m[i]).toString(16).padStart(2,'0')).join('')};

/* ---------- the frame around an open file ---------- */
/* tabs: {Name:[tools]}; a tool is {i,t,k,run,on,text,html,off} or '|'. */
function frame(host,{app,file,tabs,right=[],menu:extra=[],onName,saveKinds=[]}){
  const names=Object.keys(tabs||{});let tab=names[0];
  host.className='doc '+app;host.style.setProperty('--c',INFO[app].c);
  host.innerHTML=`<header class="top"><button class="appbtn" aria-label="All apps">${ic(app)}</button><div class="name"><input id="fname" aria-label="File name" value="${esc(file.name)}" spellcheck="false"><small class="saved">${savedText()}</small></div>
    ${names.length>1?`<nav class="tabs" aria-label="Tools">${names.map(n=>`<button aria-pressed="${n===tab}">${n}</button>`).join('')}</nav>`:'<span class="tabs"></span>'}<div class="right"></div></header>${names.length?'<div class="tools" role="toolbar" aria-label="Tools"></div>':''}<div class="work"></div><footer class="status"></footer>`;
  const F={host,work:$('.work',host),status:$('.status',host),tools:$('.tools',host),file,buttons:[],
    draw(){if(!F.tools)return;F.buttons=[];F.tools.replaceChildren(...tabs[tab].filter(Boolean).map(x=>{if(x==='|')return make('<i class="cut"></i>');const b=tool(x);F.buttons.push([b,x]);return b}));if(F.ready)F.refresh()},
    refresh(){for(const [b,x] of F.buttons){if(x.on)b.setAttribute('aria-pressed',!!x.on());if(x.off)b.disabled=!!x.off();if(x.show)x.show(b)}},
    tab(n){tab=n;$$('.tabs button',host).forEach(b=>b.setAttribute('aria-pressed',b.textContent===n));F.draw()},retab(t){tabs=t;F.draw()},
    save(){touch(file)}};
  $$('.tabs button',host).forEach(b=>{b.onpointerdown=e=>e.preventDefault();b.onclick=()=>F.tab(b.textContent)});
  $('.appbtn',host).onclick=e=>appMenu(e.currentTarget);
  const nm=$('#fname',host);nm.onchange=()=>{file.name=nm.value.trim()||'Untitled '+INFO[app].one;nm.value=file.name;touch(file);onName?.()};nm.onkeydown=e=>{if(e.key==='Enter')nm.blur()};
  const rt=$('.right',host);right.forEach(x=>rt.append(tool(x)));
  rt.append(tool({i:'more',t:'File',run:b=>menu(b,[{t:`New ${INFO[app].one}`,i:'plus',run:()=>APPS[app].fresh?.(b)},{t:'Open…',i:'folder',run:()=>openPicker(app)},{t:'Make a copy',i:'copy',run:()=>{const n=newFile(file.kind,file.name+' copy',copy(file.data),{folder:file.folder});go(app+'-'+n.id);toast('Copied')}},'-',...saveKinds.map(k=>({t:k.t,i:'download',run:k.run})),window.claude?0:{t:'Print',i:'print',run:()=>print()},'-',...extra,{t:'Earlier versions…',i:'history',run:()=>versions(file,app)},{t:file.star?'Remove star':'Add star',i:'star',run:()=>{file.star=file.star?0:1;touch(file)}},{t:'Move to bin',i:'trash',run:()=>{file.trash=Date.now();touch(file);go('home');toast(`${file.name} is in the bin`,'Undo',()=>{file.trash=0;touch(file);go(app+'-'+file.id)})}}])}));
  F.draw();queueMicrotask(()=>{F.ready=true;if(F.tools?.isConnected)F.refresh()});return F}
function tool(x){if(x.html){const n=make(x.html);x.wire?.(n);return n}
  const b=make(`<button class="t ${x.cls||''} ${x.text?'wide':''}" title="${esc(x.t+(x.k?` (${x.k})`:''))}" aria-label="${esc(x.t)}">${x.i?(x.i.startsWith('<')?x.i:g(x.i)):''}${x.text?`<span>${esc(x.text)}</span>`:''}${x.more?g('down').replace('class="g"','class="g tiny"'):''}</button>`);
  b.onpointerdown=e=>{if(!x.focus)e.preventDefault()};b.onclick=()=>x.run(b);return b}
const letter=(c,s)=>`<b class="lt" style="${s}">${c}</b>`;
const pickList=(id,label,opts,now,run,w)=>({html:`<select class="pick" id="${id}" aria-label="${label}" title="${label}" style="width:${w}px">${opts.map(o=>{const[v,t]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}">${esc(t)}</option>`}).join('')}</select>`,wire:n=>{n.onchange=()=>run(n.value)},show:n=>{const v=String(now()??'');if(v&&![...n.options].some(o=>o.value===v))n.add(new Option(v,v));n.value=v}});
function appMenu(at){menu(at,[{t:'Home',pic:`<span class="mini">${MARK}</span>`,run:()=>go('home')},'-',...ORDER.map(a=>({t:INFO[a].name,pic:`<span class="mini">${ic(a)}</span>`,run:()=>go(a)}))])}
async function versions(file,app){flush();let pick=null;const list=(await Store.olds(file.id).catch(()=>[])).reverse();
  const box=make(`<div class="vers">${list.map((v,i)=>`<button type="button" data-i="${i}"><b>${esc(say(v.at,{month:'long',day:'numeric'}))}, ${esc(clock(v.at))}</b><span class="soft">${esc(INFO[app].name==='Write'?plain(v.data.html).split(/\s+/).length+' words':v.data.slides?v.data.slides.length+' slides':v.data.sheets?v.data.sheets.reduce((n,s)=>n+Object.keys(s.cells).length,0)+' filled cells':'')}</span></button>`).join('')||'<p class="soft">Nothing yet. When you start to change a file, a copy of how it was is kept, and another one every ten minutes while you work.</p>'}</div>`);
  $$('button',box).forEach(b=>b.onclick=()=>{pick=list[b.dataset.i];$$('button',box).forEach(x=>x.setAttribute('aria-pressed',x===b))});
  const r=await ask({title:'Earlier versions',text:'Choose one to bring back. What you have now is kept as a version too.',body:box,ok:'Bring it back'});
  if(r&&pick){flush();if(Store.last?.id===file.id)Store.last.kept=0;file.data=copy(pick.data);touch(file);route(true);toast('Brought back')}}
async function openPicker(app){const fs=Store.files().filter(f=>f.kind===app&&!f.trash).sort((a,b)=>b.at-a.at);
  const box=make(`<div class="vers">${fs.map(f=>`<button type="button" data-id="${f.id}"><b>${esc(f.name)}</b><span class="soft">${esc(when(f.at))}</span></button>`).join('')}</div>`);
  ask({title:`Open a ${INFO[app].one}`,body:box,ok:'Open one from this computer',ready:d=>{$$('button[data-id]',d).forEach(b=>b.onclick=()=>{d.close();go(app+'-'+b.dataset.id)})}}).then(r=>{if(r)importFiles()})}
/* Undo for apps that keep their work as data. */
const trim=(l,max,size=x=>x.length)=>{let n=l.reduce((n,x)=>n+size(x),0);while(l.length>max||l.length>1&&n>3e7)n-=size(l.shift())};
function History(get,set,max=80){const now=()=>pack(JSON.stringify(get())),back=t=>set(JSON.parse(unpack(t)));let past=[],next=[],last=now();return{mark(){const n=now();if(n===last)return false;past.push(last);trim(past,max);next=[];last=n;return true},undo(){this.mark();if(!past.length)return;next.push(last);last=past.pop();back(last)},redo(){if(!next.length)return;past.push(last);last=next.pop();back(last)},get can(){return past.length>0},get canRedo(){return next.length>0},reset(){past=[];next=[];last=now()}}}
/* Follows the pointer until it is let go. */
function drag(e,move,up){const id=e.pointerId,x0=e.clientX,y0=e.clientY;let went=false;const m=v=>{if(v.pointerId!==id)return;const dx=v.clientX-x0,dy=v.clientY-y0;if(!went&&Math.hypot(dx,dy)<3)return;if(!went){went=true;document.body.classList.add('dragging');getSelection()?.removeAllRanges()}move(dx,dy,v)},u=v=>{if(v.pointerId!==id)return;removeEventListener('pointermove',m);removeEventListener('pointerup',u);removeEventListener('pointercancel',u);document.body.classList.remove('dragging');up?.(went,v)};addEventListener('pointermove',m);addEventListener('pointerup',u);addEventListener('pointercancel',u)}

/* ---------- moving between apps ---------- */
let leaving=null,shown='';
const go=h=>{if(location.hash.slice(1)===h)route(true);else location.hash=h};
function route(force){const h=location.hash.slice(1)||'home';if(h===shown&&!force)return;shown=h;closePop();$$('dialog').forEach(d=>d.close());try{leaving?.()}catch(e){console.error(e)}leaving=null;flush();settle=null;pics=[];picAt=new Map;Store.last=null;
  let [app,id]=h.split('-');if(app!=='home'&&!APPS[app])app='home';document.documentElement.style.setProperty('--c',INFO[app].c);const host=$('#app');host.className='';host.removeAttribute('style');host.replaceChildren();document.title=(app==='home'?'':INFO[app].name+' · ')+'Upario Office';
  $$('#rail [data-app]').forEach(b=>b.toggleAttribute('data-on',b.dataset.app===app));
  let file=id&&Store.get(id);if(!file&&APPS[app].files){file=Store.files().filter(f=>f.kind===app&&!f.trash).sort((a,b)=>b.at-a.at)[0]||newFile(app,'Untitled '+INFO[app].one,APPS[app].blank());shown=app+'-'+file.id;history.replaceState(null,'','#'+shown)}
  if(file)Store.last={id:file.id,at:file.at,kept:0,data:pack(JSON.stringify(file.data))};
  leaving=APPS[app].open(host,file)||null}
