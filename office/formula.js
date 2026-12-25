/* The calculation engine behind Tables: reads a formula, works out its value, formats the result. */
const Calc=(()=>{
class Err{constructor(c){this.e=c}toString(){return this.e}}
const E={div:new Err('#DIV/0!'),na:new Err('#N/A'),val:new Err('#VALUE!'),ref:new Err('#REF!'),name:new Err('#NAME?'),num:new Err('#NUM!'),loop:new Err('#LOOP!')};
const isE=v=>v instanceof Err;
const colName=c=>{let s='';for(c++;c>0;c=(c-1)/26|0)s=String.fromCharCode(65+(c-1)%26)+s;return s};
const colNo=s=>{let n=0;for(const ch of s.toUpperCase())n=n*26+ch.charCodeAt(0)-64;return n-1};
const id=(c,r)=>colName(c)+(r+1);
const at=s=>{const m=/^([A-Z]+)(\d+)$/.exec(s);return m?[colNo(m[1]),m[2]-1]:null};
/* Dates are whole days since the end of 1899, as in other spreadsheets. */
const EPOCH=Date.UTC(1899,11,30), serial=(y,m,d)=>Math.round((Date.UTC(y,m,d)-EPOCH)/864e5), fromSerial=n=>new Date(EPOCH+Math.round(n*864e5));
const nowSerial=()=>{const d=new Date();return serial(d.getFullYear(),d.getMonth(),d.getDate())+(d.getHours()*3600+d.getMinutes()*60+d.getSeconds())/86400};

/* ---- reading ---- */
const REF=/^(?:('(?:[^']|'')+'|[A-Za-z_][\w.]*)!)?(\$?[A-Za-z]{1,3}\$?\d{1,7}|\$?[A-Za-z]{1,3}(?=:\$?[A-Za-z]{1,3}(?![\w(])))/;
function lex(src){const out=[];let i=0;while(i<src.length){const s=src.slice(i);let m;
  if(m=/^\s+/.exec(s)){i+=m[0].length;continue}
  if(m=/^"((?:[^"]|"")*)"/.exec(s))out.push({k:'s',v:m[1].replace(/""/g,'"'),a:i});
  else if(m=/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(s))out.push({k:'n',v:+m[0],a:i});
  else if(m=/^#(?:DIV\/0!|N\/A|VALUE!|REF!|NAME\?|NUM!)/i.exec(s))out.push({k:'e',v:new Err(m[0].toUpperCase()),a:i});
  else if(out.at(-1)?.v===':'&&out.at(-2)?.k==='r'&&!/\d/.test(out.at(-2).v)&&(m=/^\$?[A-Za-z]{1,3}(?![\w(])/.exec(s)))out.push({k:'r',sheet:null,v:m[0],a:i,z:i+m[0].length});
  else if((m=REF.exec(s))&&!/^[\w(.]/.test(s.slice(m[0].length))){
    out.push({k:'r',sheet:m[1]?m[1].replace(/^'|'$/g,'').replace(/''/g,"'"):null,v:m[2],a:i,z:i+m[0].length})}
  else if(m=/^[A-Za-z_][\w.]*/.exec(s))out.push({k:'f',v:m[0].toUpperCase(),a:i});
  else if(m=/^(?:<=|>=|<>|[-+*\/^&=<>%(),;:{}])/.exec(s))out.push({k:'o',v:m[0]===';'?',':m[0],a:i});
  else throw E.name;
  i+=m[0].length}return out}
const refOf=t=>{const m=/^(\$?)([A-Za-z]+)(?:(\$?)(\d+))?$/.exec(t.v);return{sheet:t.sheet,c:colNo(m[2]),r:m[4]?m[4]-1:null}};
function parse(src){const T=lex(src);let p=0;const is=v=>T[p]?.k==='o'&&T[p].v===v,eat=v=>is(v)?(p++,true):false;
  const bin=(next,ops)=>()=>{let l=next();while(T[p]?.k==='o'&&ops.includes(T[p].v)){const o=T[p++].v;l={t:'b',o,l,r:next()}}return l};
  const prim=()=>{const t=T[p++];if(!t)throw E.name;
    if(t.k==='n'||t.k==='s')return{t:'v',v:t.v};if(t.k==='e')return{t:'v',v:t.v};
    if(t.k==='r'){const a=refOf(t);if(is(':')&&T[p+1]?.k==='r'){p++;const b=refOf(T[p++]);return{t:'g',sheet:a.sheet,c1:Math.min(a.c,b.c),c2:Math.max(a.c,b.c),r1:a.r==null?0:Math.min(a.r,b.r),r2:a.r==null?null:Math.max(a.r,b.r)}}return{t:'c',sheet:a.sheet,c:a.c,r:a.r}}
    if(t.k==='f'){if(eat('(')){const a=[];if(!eat(')')){do{a.push(is(',')||is(')')?{t:'v',v:null}:cmp())}while(eat(','));if(!eat(')'))throw E.name}return{t:'f',f:t.v,a}}
      if(t.v==='TRUE'||t.v==='FALSE')return{t:'v',v:t.v==='TRUE'};throw E.name}
    if(t.v==='('){const x=cmp();if(!eat(')'))throw E.name;return x}
    if(t.v==='{'){const rows=[[]];while(!eat('}')){const x=un();rows.at(-1).push(x.t==='u'?-x.x.v:x.v);if(!eat(',')&&!is('}'))throw E.name}return{t:'a',v:rows}}
    throw E.name};
  const post=()=>{let x=prim();while(eat('%'))x={t:'p',x};return x};
  const un=()=>eat('-')?{t:'u',x:un()}:eat('+')?un():post();
  const pow=bin(un,['^']),mul=bin(pow,['*','/']),add=bin(mul,['+','-']),cat=bin(add,['&']),cmp=bin(cat,['=','<>','<','>','<=','>=']);
  const x=cmp();if(p<T.length)throw E.name;return x}

/* ---- values ---- */
class Area{constructor(v,c,r,sheet){this.v=v;this.c=c;this.r=r;this.sheet=sheet}get flat(){return this.v.flat()}}
const one=v=>v instanceof Area?(v.v[0]?.[0]??null):v;
const num=v=>{v=one(v);if(isE(v))throw v;if(v==null||v==='')return 0;if(typeof v==='number')return v;if(typeof v==='boolean')return v?1:0;const n=read(v).v;if(typeof n==='number')return n;throw E.val};
const txt=v=>{v=one(v);if(isE(v))throw v;return v==null?'':typeof v==='boolean'?(v?'TRUE':'FALSE'):typeof v==='number'?general(v):String(v)};
const yes=v=>{v=one(v);if(isE(v))throw v;if(typeof v==='string'){if(/^true$/i.test(v))return true;if(/^false$/i.test(v))return false;throw E.val}return!!v};
const cmpv=(a,b)=>{const rank=x=>x==null?-1:typeof x==='number'?0:typeof x==='string'?1:2;if(a==null)a=typeof b==='string'?'':typeof b==='boolean'?false:0;if(b==null)b=typeof a==='string'?'':typeof a==='boolean'?false:0;const d=rank(a)-rank(b);if(d)return d;if(typeof a==='string'){a=a.toLowerCase();b=b.toLowerCase()}return a<b?-1:a>b?1:0};
const OPS={'+':(a,b)=>num(a)+num(b),'-':(a,b)=>num(a)-num(b),'*':(a,b)=>num(a)*num(b),'/':(a,b)=>{const d=num(b),n=num(a);if(!d)throw E.div;return n/d},'^':(a,b)=>Math.pow(num(a),num(b)),'&':(a,b)=>txt(a)+txt(b),'=':(a,b)=>cmpv(a,b)===0,'<>':(a,b)=>cmpv(a,b)!==0,'<':(a,b)=>cmpv(a,b)<0,'>':(a,b)=>cmpv(a,b)>0,'<=':(a,b)=>cmpv(a,b)<=0,'>=':(a,b)=>cmpv(a,b)>=0};
const safe=f=>{try{const v=f();return typeof v==='number'&&!isFinite(v)?E.num:v}catch(e){if(isE(e))return e;throw e}};
/* An operation on ranges works cell by cell, which is what SUMPRODUCT and similar need. */
function lift(f,a,b){const A=a instanceof Area,B=b instanceof Area;if(!A&&!B){if(isE(a))throw a;if(isE(b))throw b;return f(a,b)}
  const R=Math.max(A?a.v.length:1,B?b.v.length:1),C=Math.max(A?a.v[0].length:1,B?b.v[0].length:1),g=(x,is,r,c)=>is?x.v[x.v.length===1?0:r]?.[x.v[0].length===1?0:c]??null:x;
  return new Area(Array.from({length:R},(_,r)=>Array.from({length:C},(_,c)=>safe(()=>{const x=g(a,A,r,c),y=g(b,B,r,c);if(isE(x))throw x;if(isE(y))throw y;return f(x,y)}))))}
/* Numbers inside arguments: text and blanks in a range are skipped, as people expect. */
function nums(args){const out=[];for(const a of args)if(a instanceof Area){for(const v of a.flat){if(isE(v))throw v;if(typeof v==='number')out.push(v)}}else if(a!=null)out.push(num(a));return out}
const crit=c=>{c=one(c);if(typeof c==='number'||typeof c==='boolean')return v=>v===c;let s=String(c??''),m=/^(<=|>=|<>|=|<|>)?(.*)$/s.exec(s),o=m[1]||'=',x=m[2],n=x.trim()===''?null:read(x).v;
  if(typeof n==='number')return v=>typeof v==='number'?OPS[o](v,n):o==='<>';
  if(o==='='||o==='<>'){const re=new RegExp('^'+x.replace(/[.+^${}()|[\]\\]/g,'\\$&').replace(/~\?/g,'\\?').replace(/~\*/g,'\\*').replace(/(?<!\\)\?/g,'.').replace(/(?<!\\)\*/g,'.*')+'$','is');return v=>(re.test(v==null?'':String(v)))===(o==='=')}
  return v=>typeof v==='string'&&OPS[o](v,x)};
const area=v=>{if(v instanceof Area)return v;return new Area([[v]])};
const both=(pairs)=>{const tests=[];for(let i=0;i<pairs.length;i+=2)tests.push([area(pairs[i]).flat,crit(pairs[i+1])]);return i=>tests.every(([v,t])=>t(v[i]??null))};
const mean=a=>a.reduce((x,y)=>x+y,0)/a.length,vari=(a,p)=>{if(a.length<(p?1:2))throw E.div;const m=mean(a);return a.reduce((s,x)=>s+(x-m)**2,0)/(a.length-(p?0:1))};
const roundTo=(x,d,f=Math.round)=>{const k=10**d,v=Math.abs(x)*k,n=f===Math.round?Math.round(+v.toPrecision(15)):f(+v.toPrecision(15));return Math.sign(x)*n/k};
const pct=(a,k)=>{if(!a.length||k<0||k>1)throw E.num;a=[...a].sort((x,y)=>x-y);const i=(a.length-1)*k,l=Math.floor(i);return a[l]+(i-l)*((a[l+1]??a[l])-a[l])};
const find=(needle,list,mode)=>{if(isE(needle))throw needle;if(mode===0){const t=typeof needle==='string'&&/[*?]/.test(needle)?crit(needle):v=>v!=null&&cmpv(v,needle)===0;return list.findIndex(t)}
  let best=-1;for(let i=0;i<list.length;i++){if(list[i]==null)continue;const c=cmpv(list[i],needle);if(mode>0?c<=0:c>=0)best=i;else if(typeof list[i]===typeof needle)break}return best};
const pmt=(r,n,pv,fv=0,due=0)=>r?-(r*(pv*(1+r)**n+fv))/((1+r*due)*((1+r)**n-1)):-(pv+fv)/n;
const futv=(r,n,p,pv=0,due=0)=>r?-(pv*(1+r)**n+p*(1+r*due)*((1+r)**n-1)/r):-(pv+p*n);
const ymd=n=>{const d=fromSerial(Math.floor(num(n)));return[d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()]};
const solve=f=>{let r=.1;for(let i=0;i<100;i++){const y=f(r),d=(f(r+1e-6)-y)/1e-6,n=r-y/d;if(!isFinite(n))throw E.num;if(Math.abs(n-r)<1e-10)return n;r=Math.max(n,-.9999)}throw E.num};
/* name:[how to write it, what it does, the work]. A name in LAZY gets its arguments unread, so the unused branch never runs. */
const F={
 SUM:['number, …','Adds numbers',(...a)=>nums(a).reduce((x,y)=>x+y,0)],AVERAGE:['number, …','The average',(...a)=>{const n=nums(a);if(!n.length)throw E.div;return mean(n)}],
 MIN:['number, …','The smallest number',(...a)=>{const n=nums(a);return n.length?n.reduce((x,y)=>Math.min(x,y)):0}],MAX:['number, …','The largest number',(...a)=>{const n=nums(a);return n.length?n.reduce((x,y)=>Math.max(x,y)):0}],
 COUNT:['value, …','How many numbers there are',(...a)=>a.reduce((n,x)=>n+(x instanceof Area?x.flat.filter(v=>typeof v==='number').length:typeof x==='number'?1:0),0)],COUNTA:['value, …','How many cells are filled',(...a)=>a.reduce((n,x)=>n+(x instanceof Area?x.flat.filter(v=>v!=null&&v!=='').length:1),0)],
 COUNTBLANK:['range','How many cells are empty',a=>area(a).flat.filter(v=>v==null||v==='').length],COUNTIF:['range, rule','Counts cells that match a rule, such as ">100"',(r,c)=>area(r).flat.filter(crit(c)).length],
 COUNTIFS:['range, rule, …','Counts rows that match every rule',(...p)=>{const t=both(p);return area(p[0]).flat.filter((_,i)=>t(i)).length}],
 SUMIF:['range, rule, sum range','Adds cells that match a rule',(r,c,s)=>{const t=crit(c),v=area(s??r).flat;return area(r).flat.reduce((n,x,i)=>n+(t(x)&&typeof v[i]==='number'?v[i]:0),0)}],
 SUMIFS:['sum range, range, rule, …','Adds cells that match every rule',(s,...p)=>{const t=both(p);return area(s).flat.reduce((n,x,i)=>n+(t(i)&&typeof x==='number'?x:0),0)}],
 AVERAGEIF:['range, rule, average range','Averages cells that match a rule',(r,c,s)=>{const t=crit(c),v=area(s??r).flat,o=v.filter((x,i)=>typeof x==='number'&&t(area(r).flat[i]));if(!o.length)throw E.div;return mean(o)}],
 AVERAGEIFS:['average range, range, rule, …','Averages cells that match every rule',(s,...p)=>{const t=both(p),o=area(s).flat.filter((x,i)=>typeof x==='number'&&t(i));if(!o.length)throw E.div;return mean(o)}],
 MAXIFS:['range, range, rule, …','The largest that matches',(s,...p)=>{const t=both(p),o=area(s).flat.filter((x,i)=>typeof x==='number'&&t(i));return o.length?Math.max(...o):0}],MINIFS:['range, range, rule, …','The smallest that matches',(s,...p)=>{const t=both(p),o=area(s).flat.filter((x,i)=>typeof x==='number'&&t(i));return o.length?Math.min(...o):0}],
 PRODUCT:['number, …','Multiplies numbers',(...a)=>nums(a).reduce((x,y)=>x*y,1)],SUMPRODUCT:['range, range, …','Multiplies matching cells, then adds them',(...a)=>{let m=area(a[0]);for(const b of a.slice(1))m=lift((x,y)=>(typeof x==='number'?x:0)*(typeof y==='number'?y:0),m,area(b));return m.flat.reduce((n,v)=>{if(isE(v))throw v;return n+(typeof v==='number'?v:0)},0)}],
 MEDIAN:['number, …','The middle number',(...a)=>pct(nums(a),.5)],MODE:['number, …','The most common number',(...a)=>{const m=new Map;nums(a).forEach(x=>m.set(x,(m.get(x)||0)+1));const b=[...m].sort((x,y)=>y[1]-x[1])[0];if(!b||b[1]<2)throw E.na;return b[0]}],
 STDEV:['number, …','How spread out a sample is',(...a)=>Math.sqrt(vari(nums(a)))],STDEVP:['number, …','How spread out a whole group is',(...a)=>Math.sqrt(vari(nums(a),1))],VAR:['number, …','Variance of a sample',(...a)=>vari(nums(a))],
 LARGE:['range, n','The nth largest',(r,n)=>{const a=nums([r]).sort((x,y)=>y-x),v=a[num(n)-1];if(v==null)throw E.num;return v}],SMALL:['range, n','The nth smallest',(r,n)=>{const a=nums([r]).sort((x,y)=>x-y),v=a[num(n)-1];if(v==null)throw E.num;return v}],
 RANK:['number, range, order','Position in a list',(x,r,o)=>{const v=num(x),a=nums([r]);if(!a.includes(v))throw E.na;return 1+a.filter(y=>o&&num(o)?y<v:y>v).length}],PERCENTILE:['range, k','Value at a share, such as 0.9',(r,k)=>pct(nums([r]),num(k))],QUARTILE:['range, quarter','Quartile 0 to 4',(r,q)=>pct(nums([r]),num(q)/4)],
 CORREL:['range, range','How closely two lists move together',(a,b)=>{const x=nums([a]),y=nums([b]),mx=mean(x),my=mean(y);return x.reduce((s,v,i)=>s+(v-mx)*(y[i]-my),0)/Math.sqrt(x.reduce((s,v)=>s+(v-mx)**2,0)*y.reduce((s,v)=>s+(v-my)**2,0))}],
 ROUND:['number, places','Rounds',(x,d)=>roundTo(num(x),num(d))],ROUNDUP:['number, places','Rounds away from zero',(x,d)=>roundTo(num(x),num(d),Math.ceil)],ROUNDDOWN:['number, places','Rounds toward zero',(x,d)=>roundTo(num(x),num(d),Math.floor)],
 INT:['number','Rounds down to a whole number',x=>Math.floor(num(x))],TRUNC:['number, places','Cuts off decimals',(x,d)=>roundTo(num(x),num(d),Math.floor)],CEILING:['number, step','Rounds up to a step',(x,s)=>{const k=num(s??1);return k?Math.ceil(+(num(x)/k).toPrecision(14))*k:0}],FLOOR:['number, step','Rounds down to a step',(x,s)=>{const k=num(s??1);if(!k)throw E.div;return Math.floor(+(num(x)/k).toPrecision(14))*k}],
 ABS:['number','Without its sign',x=>Math.abs(num(x))],SIGN:['number','1, 0 or -1',x=>Math.sign(num(x))],SQRT:['number','Square root',x=>{const n=num(x);if(n<0)throw E.num;return Math.sqrt(n)}],POWER:['number, power','To a power',(x,y)=>num(x)**num(y)],MOD:['number, divisor','What is left after dividing',(x,y)=>{const d=num(y);if(!d)throw E.div;const n=num(x);return n-d*Math.floor(n/d)}],
 EXP:['number','e to a power',x=>Math.exp(num(x))],LN:['number','Natural logarithm',x=>{const n=num(x);if(n<=0)throw E.num;return Math.log(n)}],LOG10:['number','Logarithm, base 10',x=>{const n=num(x);if(n<=0)throw E.num;return Math.log10(n)}],LOG:['number, base','Logarithm',(x,b)=>{const n=num(x);if(n<=0)throw E.num;return Math.log(n)/Math.log(b==null?10:num(b))}],
 PI:['','3.14159…',()=>Math.PI],SIN:['angle','Sine, in radians',x=>Math.sin(num(x))],COS:['angle','Cosine, in radians',x=>Math.cos(num(x))],TAN:['angle','Tangent, in radians',x=>Math.tan(num(x))],RADIANS:['degrees','Degrees to radians',x=>num(x)*Math.PI/180],DEGREES:['radians','Radians to degrees',x=>num(x)*180/Math.PI],FACT:['number','Factorial',x=>{let n=Math.floor(num(x)),r=1;if(n<0||n>170)throw E.num;while(n>1)r*=n--;return r}],
 RAND:['','A random number from 0 to 1',()=>Math.random()],RANDBETWEEN:['low, high','A random whole number',(a,b)=>{const l=Math.ceil(num(a)),h=Math.floor(num(b));return l+Math.floor(Math.random()*(h-l+1))}],
 AND:['test, …','True when every test is true',(...a)=>a.every(x=>x instanceof Area?x.flat.every(v=>v==null||yes(v)):yes(x))],OR:['test, …','True when any test is true',(...a)=>a.some(x=>x instanceof Area?x.flat.some(v=>v!=null&&yes(v)):yes(x))],NOT:['test','The opposite',x=>!yes(x)],XOR:['test, …','True for an odd number of trues',(...a)=>a.filter(yes).length%2===1],TRUE:['','True',()=>true],FALSE:['','False',()=>false],
 IF:['test, if true, if false','One value or another'],IFERROR:['value, if error','A stand-in when there is an error'],IFNA:['value, if missing','A stand-in for #N/A'],IFS:['test, value, …','The value of the first true test'],SWITCH:['value, case, result, …','Picks the matching result'],CHOOSE:['number, first, second, …','Picks by position'],
 VLOOKUP:['value, table, column, nearest','Finds a row by its first column',(x,t,c,near)=>{t=area(t);const i=find(one(x),t.v.map(r=>r[0]),near==null||yes(near)?1:0),k=num(c)-1;if(i<0)throw E.na;if(k<0||k>=t.v[0].length)throw E.ref;return t.v[i][k]}],
 HLOOKUP:['value, table, row, nearest','Finds a column by its first row',(x,t,c,near)=>{t=area(t);const i=find(one(x),t.v[0],near==null||yes(near)?1:0),k=num(c)-1;if(i<0)throw E.na;if(!t.v[k])throw E.ref;return t.v[k][i]}],
 XLOOKUP:['value, look in, give back, if missing','Finds a value anywhere',(x,a,b,none)=>{const i=find(one(x),area(a).flat,0);if(i<0){if(none!=null)return none;throw E.na}const r=area(b);return r.v.length===area(a).flat.length?r.v[i][0]:r.flat[i]}],
 INDEX:['range, row, column','The cell at a position',(a,r,c)=>{a=area(a);let i=num(r),j=c==null?1:num(c);if(c==null&&a.v.length===1){j=i;i=1}const v=a.v[(i||1)-1]?.[(j||1)-1];if(v===undefined)throw E.ref;return v}],MATCH:['value, range, type','Position in a list',(x,a,m)=>{const i=find(one(x),area(a).flat,m==null?1:num(m));if(i<0)throw E.na;return i+1}],
 ROWS:['range','How many rows',a=>area(a).v.length],COLUMNS:['range','How many columns',a=>area(a).v[0].length],ROW:['cell','Row number'],COLUMN:['cell','Column number'],TRANSPOSE:['range','Swaps rows and columns',a=>{a=area(a);return new Area(a.v[0].map((_,c)=>a.v.map(r=>r[c])))}],UNIQUE:['range','Counts once each',a=>new Area([...new Set(area(a).flat.filter(v=>v!=null))].map(v=>[v]))],
 CONCAT:['text, …','Joins text',(...a)=>a.map(x=>x instanceof Area?x.flat.map(txt).join(''):txt(x)).join('')],TEXTJOIN:['between, skip blanks, text, …','Joins text with something between',(s,sk,...a)=>{const k=yes(sk);return a.flatMap(x=>x instanceof Area?x.flat:[x]).map(txt).filter(x=>!k||x!=='').join(txt(s))}],
 LEFT:['text, count','The first letters',(t,n)=>txt(t).slice(0,n==null?1:num(n))],RIGHT:['text, count','The last letters',(t,n)=>{const k=n==null?1:num(n);return k?txt(t).slice(-k):''}],MID:['text, start, count','Letters from the middle',(t,s,n)=>txt(t).substr(num(s)-1,num(n))],LEN:['text','How many letters',t=>txt(t).length],
 UPPER:['text','CAPITALS',t=>txt(t).toUpperCase()],LOWER:['text','small letters',t=>txt(t).toLowerCase()],PROPER:['text','First Letters Big',t=>txt(t).toLowerCase().replace(/(^|[^\p{L}'])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase())],TRIM:['text','Removes extra spaces',t=>txt(t).trim().replace(/ +/g,' ')],
 SUBSTITUTE:['text, old, new, which','Replaces text',(t,a,b,n)=>{t=txt(t);a=txt(a);b=txt(b);if(!a)return t;if(n==null)return t.split(a).join(b);let i=-1;for(let k=num(n);k>0;k--){i=t.indexOf(a,i+1);if(i<0)return t}return t.slice(0,i)+b+t.slice(i+a.length)}],REPLACE:['text, start, count, new','Replaces by position',(t,s,n,b)=>{t=txt(t);return t.slice(0,num(s)-1)+txt(b)+t.slice(num(s)-1+num(n))}],
 FIND:['find, text, start','Where text appears (exact case)',(a,t,s)=>{const i=txt(t).indexOf(txt(a),s==null?0:num(s)-1);if(i<0)throw E.val;return i+1}],SEARCH:['find, text, start','Where text appears',(a,t,s)=>{const i=txt(t).toLowerCase().indexOf(txt(a).toLowerCase(),s==null?0:num(s)-1);if(i<0)throw E.val;return i+1}],REPT:['text, times','Repeats text',(t,n)=>txt(t).repeat(clamp(Math.floor(num(n)),0,9999))],EXACT:['text, text','Same, including case',(a,b)=>txt(a)===txt(b)],
 TEXT:['value, format','A number written out, such as "0.0%"',(v,f)=>format(one(v)??0,txt(f)).t],VALUE:['text','Text to a number',t=>num(t)],CHAR:['number','A character by number',n=>String.fromCharCode(num(n))],CODE:['text','The number of a character',t=>{const s=txt(t);if(!s)throw E.val;return s.charCodeAt(0)}],
 TODAY:['','Today’s date',()=>Math.floor(nowSerial())],NOW:['','The date and time',nowSerial],DATE:['year, month, day','A date',(y,m,d)=>serial(num(y),num(m)-1,num(d))],TIME:['hour, minute, second','A time',(h,m,s)=>(num(h)*3600+num(m)*60+num(s))/86400%1],DATEVALUE:['text','Text to a date',t=>{const r=read(txt(t));if(typeof r.v!=='number')throw E.val;return Math.floor(r.v)}],
 YEAR:['date','Its year',d=>ymd(d)[0]],MONTH:['date','Its month, 1 to 12',d=>ymd(d)[1]+1],DAY:['date','Its day',d=>ymd(d)[2]],HOUR:['time','Its hour',t=>Math.floor((num(t)%1)*24+1e-9)],MINUTE:['time','Its minutes',t=>Math.floor((num(t)%1)*1440+1e-7)%60],WEEKDAY:['date, type','Day of the week, 1 is Sunday',(d,t)=>{const w=fromSerial(Math.floor(num(d))).getUTCDay(),k=t==null?1:num(t);return k===2?(w+6)%7+1:k===3?(w+6)%7:w+1}],
 QUOTIENT:['number, divisor','Divides and drops the remainder',(a,b)=>{if(num(b)===0)throw E.div;return Math.trunc(num(a)/num(b))}],ATAN2:['x, y','The angle of a point, in radians',(x,y)=>{if(!num(x)&&!num(y))throw E.div;return Math.atan2(num(y),num(x))}],
 COMBIN:['number, chosen','Ways to choose, in any order',(n,k)=>{n=Math.trunc(num(n));k=Math.trunc(num(k));if(k<0||n<k)throw E.num;let r=1;for(let i=1;i<=Math.min(k,n-k);i++)r=r*(n-Math.min(k,n-k)+i)/i;return Math.round(r)}],PERMUT:['number, chosen','Ways to choose, in order',(n,k)=>{n=Math.trunc(num(n));k=Math.trunc(num(k));if(k<0||n<k)throw E.num;let r=1;for(let i=0;i<k;i++)r*=n-i;return r}],
 GCD:['number, …','Largest number that divides them all',(...a)=>nums(a).map(Math.trunc).reduce((x,y)=>{while(y)[x,y]=[y,x%y];return x},0)],LCM:['number, …','Smallest number they all divide',(...a)=>nums(a).map(Math.trunc).reduce((x,y)=>{if(!x||!y)return 0;let g=x,h=y;while(h)[g,h]=[h,g%h];return x/g*y},1)],
 EVEN:['number','Up to the next even number',a=>{a=num(a);return Math.sign(a)*Math.ceil(Math.abs(a)/2)*2}],ODD:['number','Up to the next odd number',a=>{a=num(a);if(!a)return 1;const n=Math.ceil(Math.abs(a));return Math.sign(a)*(n%2?n:n+1)}],ISEVEN:['number','Is it even?',a=>Math.trunc(num(a))%2===0],ISODD:['number','Is it odd?',a=>Math.trunc(num(a))%2!==0],
 MROUND:['number, multiple','Rounds to the nearest multiple',(a,b)=>{a=num(a);b=num(b);if(!b)return 0;if(a*b<0)throw E.num;return Math.round(a/b+1e-9)*b}],SUMSQ:['number, …','Adds the squares',(...a)=>nums(a).reduce((x,y)=>x+y*y,0)],GEOMEAN:['number, …','The geometric average',(...a)=>{const n=nums(a);if(!n.length||n.some(v=>v<=0))throw E.num;return Math.exp(n.reduce((x,y)=>x+Math.log(y),0)/n.length)}],
 BIN2DEC:['binary','From binary to a number',a=>{const s=String(a);if(!/^[01]{1,10}$/.test(s))throw E.num;const v=parseInt(s,2);return s.length===10&&s[0]==='1'?v-1024:v}],DEC2BIN:['number, digits','From a number to binary',(a,n)=>{a=Math.trunc(num(a));if(a<-512||a>511)throw E.num;return(a<0?a+1024:a).toString(2).padStart(n==null?0:num(n),'0')}],DEC2HEX:['number, digits','From a number to hexadecimal',(a,n)=>{a=Math.trunc(num(a));return(a<0?a+2**40:a).toString(16).toUpperCase().padStart(n==null?0:num(n),'0')}],HEX2DEC:['hexadecimal','From hexadecimal to a number',a=>{const s=String(a);if(!/^[0-9a-f]{1,10}$/i.test(s))throw E.num;const v=parseInt(s,16);return v>=2**39?v-2**40:v}],
 ADDRESS:['row, column','A cell’s name as text',(r,c,k)=>{r=num(r);c=num(c);if(r<1||c<1)throw E.val;k=k==null?1:num(k);return(k===1||k===3?'$':'')+colName(c-1)+(k<3?'$':'')+r}],ISOWEEKNUM:['date','Week of the year, counted from Monday',d=>{const n=Math.floor(num(d)),w=(fromSerial(n).getUTCDay()+6)%7,t=n-w+3,y=fromSerial(t).getUTCFullYear();return Math.floor((t-serial(y,0,1))/7)+1}],
 SUBTOTAL:['kind, range','Adds only the rows a filter shows. Kind 9 adds, 1 averages, 2 counts'],OFFSET:['cell, rows, columns, height, width','The cells some distance away'],INDIRECT:['text','The cell that a text names'],
 WEEKNUM:['date','Week of the year',d=>{const[y]=ymd(d),j=serial(y,0,1),w=fromSerial(j).getUTCDay();return Math.floor((Math.floor(num(d))-j+w)/7)+1}],EDATE:['date, months','Months later',(d,m)=>{const[y,mo,da]=ymd(d),l=new Date(Date.UTC(y,mo+num(m)+1,0)).getUTCDate();return serial(y,mo+num(m),Math.min(da,l))}],EOMONTH:['date, months','Last day of a month',(d,m)=>{const[y,mo]=ymd(d);return serial(y,mo+num(m)+1,0)}],DAYS:['end, start','Days between',(a,b)=>Math.floor(num(a))-Math.floor(num(b))],
 DATEDIF:['start, end, "y" "m" or "d"','Full years, months or days between',(a,b,u)=>{const[y1,m1,d1]=ymd(a),[y2,m2,d2]=ymd(b),m=(y2-y1)*12+m2-m1-(d2<d1?1:0);if(num(b)<num(a))throw E.num;u=txt(u).toLowerCase();return u==='d'?Math.floor(num(b))-Math.floor(num(a)):u==='m'?m:u==='y'?Math.floor(m/12):(()=>{throw E.num})()}],
 NETWORKDAYS:['start, end, holidays','Working days between',(a,b,h)=>{let s=Math.floor(num(a)),e=Math.floor(num(b)),k=1,n=0;if(s>e)[s,e,k]=[e,s,-1];const off=h?nums([h]):[];for(;s<=e;s++){const w=fromSerial(s).getUTCDay();if(w&&w<6&&!off.includes(s))n++}return n*k}],WORKDAY:['start, days','A date some working days later',(a,n)=>{let s=Math.floor(num(a)),k=Math.trunc(num(n));const d=Math.sign(k);while(k){s+=d;const w=fromSerial(s).getUTCDay();if(w&&w<6)k-=d}return s}],
 PMT:['rate, payments, amount','Payment on a loan',(r,n,p,f,d)=>pmt(num(r),num(n),num(p),num(f),num(d))],FV:['rate, payments, payment, start','What savings grow to',(r,n,p,v,d)=>futv(num(r),num(n),num(p),num(v),num(d))],PV:['rate, payments, payment','What payments are worth now',(r,n,p,f,d)=>{r=num(r);n=num(n);p=num(p);f=num(f);return r?-(p*(1+r*num(d))*((1+r)**n-1)/r+f)/(1+r)**n:-(f+p*n)}],
 NPER:['rate, payment, amount','How many payments',(r,p,v,f)=>{r=num(r);p=num(p);v=num(v);f=num(f);return r?Math.log((p-f*r)/(p+v*r))/Math.log(1+r):-(v+f)/p}],RATE:['payments, payment, amount','Interest rate per payment',(n,p,v,f)=>{n=num(n);p=num(p);v=num(v);f=num(f);return solve(r=>Math.abs(r)<1e-12?v+p*n+f:v*(1+r)**n+p*((1+r)**n-1)/r+f)}],
 IPMT:['rate, which, payments, amount','Interest part of one payment',(r,k,n,v)=>{r=num(r);const p=pmt(r,num(n),num(v));return futv(r,num(k)-1,p,num(v))*r}],PPMT:['rate, which, payments, amount','Amount paid off in one payment',(r,k,n,v)=>{r=num(r);const p=pmt(r,num(n),num(v));return p-futv(r,num(k)-1,p,num(v))*r}],
 NPV:['rate, value, …','Value now of later cash',(r,...a)=>{r=num(r);return nums(a).reduce((s,v,i)=>s+v/(1+r)**(i+1),0)}],IRR:['range','Yearly return of cash flows',a=>{const c=nums([a]);return solve(r=>c.reduce((s,v,i)=>s+v/(1+r)**i,0))}],SLN:['cost, end value, years','Yearly loss of value',(c,s,l)=>(num(c)-num(s))/num(l)],
 ISBLANK:['value','Is it empty',v=>one(v)==null],ISNUMBER:['value','Is it a number',v=>typeof one(v)==='number'],ISTEXT:['value','Is it text',v=>typeof one(v)==='string'],ISERROR:['value','Is it an error'],ISNA:['value','Is it #N/A'],NA:['','#N/A',()=>{throw E.na}],N:['value','As a number',v=>{v=one(v);return typeof v==='number'?v:v===true?1:0}]};
const SAME={'STDEV.S':'STDEV','STDEV.P':'STDEVP','VAR.S':'VAR','MODE.SNGL':'MODE','PERCENTILE.INC':'PERCENTILE','QUARTILE.INC':'QUARTILE','RANK.EQ':'RANK',CONCATENATE:'CONCAT','CEILING.MATH':'CEILING','FLOOR.MATH':'FLOOR'};
const SUBS={1:'AVERAGE',2:'COUNT',3:'COUNTA',4:'MAX',5:'MIN',6:'PRODUCT',7:'STDEV',8:'STDEVP',9:'SUM',10:'VAR',11:'VARP'};
const LAZY={SUBTOTAL:(a,ev,me,si,B)=>{const k=SUBS[num(ev(a[0]))%100];if(!k)throw E.val;return F[k][2](...a.slice(1).map(x=>{const v=ev(x);if(!(v instanceof Area)||x.t!=='g')return v;const s=B.sheetNo(x.sheet,si),f=B.data.sheets[s].filter,out=v.v.filter((_,i)=>{const r=x.r1+i;return!(f&&r>f.r1&&r<=f.r2&&Object.entries(f.hide||{}).some(([c,h])=>h.includes(B.show(s,+c,r,B.data.sheets[s].cells[id(+c,r)]?.nf).t)))}).map((row,i)=>row);return new Area(out.length?out:[[null]])}))},
  OFFSET:(a,ev,me,si,B)=>{const x=a[0];if(!x||(x.t!=='c'&&x.t!=='g'))throw E.val;const c1=x.t==='c'?x.c:x.c1,r1=x.t==='c'?x.r:x.r1,h0=x.t==='c'?1:x.r2-x.r1+1,w0=x.t==='c'?1:x.c2-x.c1+1,g=(i,d)=>a[i]?Math.trunc(num(one(ev(a[i]))??d)):d,r=r1+g(1,0),c=c1+g(2,0),h=g(3,h0),w=g(4,w0);if(r<0||c<0||h<1||w<1)throw E.ref;return h===1&&w===1?B.run({t:'c',sheet:x.sheet,c,r},si,me):B.run({t:'g',sheet:x.sheet,c1:c,r1:r,c2:c+w-1,r2:r+h-1},si,me)},
  INDIRECT:(a,ev,me,si,B)=>{let t;try{t=parse(String(one(ev(a[0]))))}catch{throw E.ref}if(t.t!=='c'&&t.t!=='g')throw E.ref;return B.run(t,si,me)},
  IF:(a,ev)=>yes(ev(a[0]))?(a[1]?ev(a[1]):true):a[2]?ev(a[2]):a.length>2?0:false,
 IFERROR:(a,ev)=>{const v=one(safe(()=>ev(a[0])));return isE(v)?ev(a[1]):v},IFNA:(a,ev)=>{const v=one(safe(()=>ev(a[0])));return v===E.na||v?.e==='#N/A'?ev(a[1]):v},
 IFS:(a,ev)=>{for(let i=0;i+1<a.length;i+=2)if(yes(ev(a[i])))return ev(a[i+1]);throw E.na},SWITCH:(a,ev)=>{const v=one(ev(a[0]));let i=1;for(;i+1<a.length;i+=2)if(cmpv(v,one(ev(a[i])))===0)return ev(a[i+1]);if(i<a.length)return ev(a[i]);throw E.na},
 CHOOSE:(a,ev)=>{const i=Math.floor(num(ev(a[0])));if(i<1||i>=a.length)throw E.val;return ev(a[i])},ISERROR:(a,ev)=>isE(one(safe(()=>ev(a[0])))),ISNA:(a,ev)=>one(safe(()=>ev(a[0])))?.e==='#N/A',
 ROW:(a,ev,me)=>a[0]?(a[0].r??a[0].r1)+1:me.r+1,COLUMN:(a,ev,me)=>a[0]?(a[0].c??a[0].c1)+1:me.c+1};

/* ---- typing and showing ---- */
/* What someone typed: a number, date, percentage, amount of money, true/false or text. Also gives a matching format. */
function read(s){if(typeof s!=='string')return{v:s};const t=s.trim();let m;if(t==='')return{v:null};
  if(/^(true|false)$/i.test(t))return{v:/^t/i.test(t)};
  if(m=/^([-+]?)\(?\s*([-+]?)([$€£¥]?)\s*([-+]?)(\d{1,3}(?:,\d{3})+|\d*)(\.\d*)?(e[-+]?\d+)?\s*(%?)\)?$/i.exec(t)){if((m[5]||m[6]&&m[6]!=='.')&&(/^\(/.test(t)===/\)$/.test(t))){let n=+(m[5].replace(/,/g,'')+(m[6]||'')+(m[7]||''));if([m[1],m[2],m[4]].includes('-')||/^\(/.test(t))n=-n;const d=(m[6]||'').length-1;
    if(m[8])return{v:n/100,f:d>0?'0.'+'0'.repeat(d):'0',p:1,nf:(d>0?'0.'+'0'.repeat(d):'0')+'%'};if(m[3])return{v:n,nf:(m[3])+(d>0?'#,##0.00':'#,##0')};if(m[5].includes(','))return{v:n,nf:d>0?'#,##0.00':'#,##0'};return{v:n}}}
  const MON=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'],good=(y,mo,d)=>{y=+y;if(y<100)y+=y<50?2000:1900;const x=new Date(Date.UTC(y,mo-1,d));return y>=1900&&y<9999&&x.getUTCMonth()===mo-1&&x.getUTCDate()===+d?serial(y,mo-1,+d):null};let v=null;
  if(m=/^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t))v=good(m[1],+m[2],m[3]);else if(m=/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?$/.exec(t))v=good(m[3]||new Date().getFullYear(),+m[1],m[2]);
  if(v!=null)return{v,nf:'m/d/yyyy'};
  if(m=/^([a-z]{3,9})\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?$/i.exec(t)){const i=MON.indexOf(m[1].slice(0,3).toLowerCase());if(i>=0&&(v=good(m[3]||new Date().getFullYear(),i+1,m[2]))!=null)return{v,nf:m[3]?'mmm d, yyyy':'mmm d'}}
  if(m=/^(\d{1,2}) ([a-z]{3,9})\.?(?: (\d{4}))?$/i.exec(t)){const i=MON.indexOf(m[2].slice(0,3).toLowerCase());if(i>=0&&(v=good(m[3]||new Date().getFullYear(),i+1,m[1]))!=null)return{v,nf:m[3]?'d mmm yyyy':'d mmm'}}
  if(m=/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]m?)?$/i.exec(t)){let h=+m[1];if(m[2]<60&&(m[4]?h>=1&&h<=12:h<24)){if(m[4])h=h%12+(/^p/i.test(m[4])?12:0);return{v:(h*3600+m[2]*60+ +(m[3]||0))/86400,nf:m[4]?'h:mm AM/PM':'h:mm'}}}
  return{v:s}}
function general(n){if(!isFinite(n))return'#NUM!';const a=Math.abs(n);if(a!==0&&(a>=1e15||a<1e-9))return n.toExponential(5).replace(/\.?0+e/,'e').replace('e+','E+').replace('e-','E-');return String(+n.toPrecision(12)).includes('e')?n.toFixed(12).replace(/\.?0+$/,''):String(+n.toPrecision(12))}
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'],DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],p2=n=>String(n).padStart(2,'0');
/* Follows the number codes that other spreadsheets use, such as #,##0.00 or mmm d, yyyy. */
function format(v,code){if(isE(v))return{t:v.e,k:'e'};if(v==null)return{t:'',k:''};if(typeof v==='boolean')return{t:v?'TRUE':'FALSE',k:'b'};if(typeof v==='string')return{t:v,k:'s'};
  if(!code||/^general$/i.test(code))return{t:general(v),k:'n'};if(code==='@')return{t:general(v),k:'s'};
  const secs=code.match(/(?:"[^"]*"|\\.|[^;])+/g)||[code];let neg=v<0,s=secs[0];if(neg&&secs[1]!=null){s=secs[1];v=-v;neg=false}else if(v===0&&secs[2]!=null)s=secs[2];
  const red=/\[red\]/i.test(s);s=s.replace(/\[\$([^\]-]*)[^\]]*\]/g,'"$1"').replace(/\[[^\]]*\]/g,'').replace(/_./g,' ').replace(/\*./g,'');
  const bare=s.replace(/"[^"]*"|\\./g,'');if(/[dmyhs]/i.test(bare)&&!/[#0]/.test(bare.replace(/s\.0+/i,''))){const d=fromSerial(v),ap=/am\/pm/i.test(s),H=d.getUTCHours();let lastH=false;
    const t=s.replace(/"([^"]*)"|\\(.)|am\/pm|y+|m+|d+|h+|s+/gi,(x,q,b,i)=>{if(q!=null)return q;if(b!=null)return b;const l=x.toLowerCase(),n=x.length;if(l==='am/pm')return H<12?'AM':'PM';const c=l[0];
      if(c==='y')return n>2?d.getUTCFullYear():p2(d.getUTCFullYear()%100);if(c==='h'){lastH=true;const h=ap?(H%12||12):H;return n>1?p2(h):h}
      if(c==='m'){if(lastH||/^m+:?s/i.test(s.slice(i))){lastH=false;return n>1?p2(d.getUTCMinutes()):d.getUTCMinutes()}const m=d.getUTCMonth();return n===1?m+1:n===2?p2(m+1):n===3?MONTHS[m].slice(0,3):MONTHS[m]}
      if(c==='d')return n===1?d.getUTCDate():n===2?p2(d.getUTCDate()):n===3?DAYS[d.getUTCDay()].slice(0,3):DAYS[d.getUTCDay()];lastH=false;return n>1?p2(d.getUTCSeconds()):d.getUTCSeconds()});return{t,k:'n',red}}
  const m=/[#0?][#0?,]*(?:\.[#0?]*)?(?:E[+-]0+)?/i.exec(s.replace(/"[^"]*"|\\./g,x=>'\u0001'.repeat(x.length)));if(!m)return{t:(neg?'-':'')+s.replace(/"([^"]*)"|\\(.)/g,'$1$2'),k:'n',red};
  const lit=x=>x.replace(/"([^"]*)"|\\(.)/g,(a,q,b)=>q??b),pre=lit(s.slice(0,m.index)),suf=lit(s.slice(m.index+m[0].length)),spec=m[0],dec=(spec.split('.')[1]||'').replace(/E.*/i,''),min=dec.replace(/[^0]/g,'').length;
  let x=Math.abs(v);if(bare.includes('%'))x*=100;for(let i=(spec.match(/,+(?=\.|$)/)?.[0].length)||0;i>0;i--)x/=1000;let body;
  if(/E/i.test(spec)){const[a,b]=x.toExponential(dec.length).split('e');body=a+'E'+b[0]+p2(b.slice(1))}else{let r=roundTo(x,dec.length).toFixed(dec.length),[i,f='']=r.split('.');while(f.length>min&&f.endsWith('0'))f=f.slice(0,-1);const z=(spec.split('.')[0].match(/0/g)||[]).length;i=i.padStart(z,'0');if(!z&&i==='0')i='';if(/,(?=[#0?])/.test(spec))i=i.replace(/\B(?=(\d{3})+$)/g,',');body=i+(f?'.'+f:'')}
  if(neg&&!/[1-9]/.test(body))neg=false;return{t:(neg?'-':'')+pre+body+suf,k:'n',red}}

/* ---- a workbook ---- */
/* book.sheets[n].cells is {A1:{v:'typed text'}}. Results are kept until something changes. */
class Book{
  constructor(data){this.data=data;this.memo=new Map;this.trees=new Map}
  changed(){this.memo.clear()}
  sheetNo(name,here){if(name==null)return here;const i=this.data.sheets.findIndex(s=>s.name.toLowerCase()===name.toLowerCase());if(i<0)throw E.ref;return i}
  raw(si,c,r){return this.data.sheets[si]?.cells[id(c,r)]?.v}
  value(si,c,r){const key=si+'!'+c+','+r;if(this.memo.has(key)){const v=this.memo.get(key);if(v===Book.busy)return E.loop;return v}
    const raw=this.raw(si,c,r);if(raw==null||raw==='')return null;let v;
    if(typeof raw!=='string')v=raw;else if(raw[0]==='='&&raw.length>1){this.memo.set(key,Book.busy);v=safe(()=>one(this.run(this.tree(raw),si,{c,r})));if(v==null)v=0}else if(raw[0]==="'")v=raw.slice(1);else v=read(raw).v;
    this.memo.set(key,v);return v}
  tree(raw){let t=this.trees.get(raw);if(t===undefined){try{t=parse(raw.slice(1))}catch(e){t=isE(e)?{t:'v',v:e}:{t:'v',v:E.name}}if(this.trees.size>5000)this.trees.clear();this.trees.set(raw,t)}return t}
  last(si){let r=0,c=0;for(const k in this.data.sheets[si].cells){const p=at(k);if(p){if(p[1]>r)r=p[1];if(p[0]>c)c=p[0]}}return{r,c}}
  run(n,si,me){const ev=x=>this.run(x,si,me);switch(n.t){
    case'v':return n.v;case'a':return new Area(n.v);
    case'c':return this.value(this.sheetNo(n.sheet,si),n.c,n.r);
    case'g':{const s=this.sheetNo(n.sheet,si),r2=n.r2==null?this.last(s).r:n.r2,out=[];for(let r=n.r1;r<=r2;r++){const row=[];for(let c=n.c1;c<=n.c2;c++)row.push(this.value(s,c,r));out.push(row)}return new Area(out.length?out:[[null]],n.c1,n.r1,s)}
    case'u':return lift(a=>-num(a),ev(n.x),0);case'p':return lift(a=>num(a)/100,ev(n.x),0);case'b':return lift(OPS[n.o],ev(n.l),ev(n.r));
    case'f':{const f=SAME[n.f]||n.f;if(LAZY[f])return LAZY[f](n.a,ev,me,si,this);const d=F[f];if(!d||!d[2])throw E.name;return d[2](...n.a.map(ev))}}}
  show(si,c,r,nf){return format(this.value(si,c,r),nf)}
}
Book.busy=Symbol('busy');
/* Moves the references in a formula, for copying (dc, dr) or for rows and columns that come and go (edit). */
function rewrite(raw,fix){if(typeof raw!=='string'||raw[0]!=='=')return raw;let T;try{T=lex(raw.slice(1))}catch{return raw}let out='=',i=0;const src=raw.slice(1);
  for(const t of T){if(t.k!=='r')continue;const m=/^(\$?)([A-Za-z]+)(?:(\$?)(\d+))?$/.exec(t.v),r=fix({sheet:t.sheet,ac:!!m[1],c:colNo(m[2]),ar:!!m[3],r:m[4]?m[4]-1:null});const head=src.slice(t.a,t.z-t.v.length);out+=src.slice(i,t.a)+(r===null?'#REF!':head+(r.ac?'$':'')+colName(r.c)+(r.r==null?'':(r.ar?'$':'')+(r.r+1)));i=t.z}
  return out+src.slice(i)}
const moved=(raw,dc,dr)=>rewrite(raw,x=>{const c=x.ac?x.c:x.c+dc,r=x.r==null?null:x.ar?x.r:x.r+dr;return c<0||(r!=null&&r<0)?null:{...x,c,r}});
/* A row or column was added (n>0) or removed (n<0) at a place on the named sheet. */
const edited=(raw,own,target,axis,where,n)=>rewrite(raw,x=>{if((x.sheet??own).toLowerCase()!==target.toLowerCase()||x[axis]==null)return x;const v=x[axis];if(n<0&&v>=where&&v<where-n)return null;return{...x,[axis]:v>=where?v+n:v}});
return{Err,E,F,Book,read,format,general,colName,colNo,id,at,moved,edited,serial,fromSerial,lex,parse}})();
