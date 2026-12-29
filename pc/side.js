'use strict';
/* 電腦版右側欄（2026-12-29）：性質、圖層、檢查三頁，右緣直排的標籤切換，再點一次收起來；左緣可以拖寬。
   圖層頁＝把手機版「圖層」視窗的內容整個搬過來（同一份 DOM，fillLayerSheet 照用）；檢查頁讀 smallMarks。 */
(()=>{
const{mk,LS,log,byId,ui}=window.__pc,D=document;
const S0=Object.assign({tab:'pr',open:true,w:300},LS.get('cadpyard.pcSide',{})),save=()=>LS.set('cadpyard.pcSide',S0);
const P=mk('div','pcR','pc'),G=mk('div','pcRg','',P),B=mk('div','pcRb','',P),K=mk('div','pcRk','pc');
const PG={pr:mk('div','sdPr','pg',B),ly:mk('div','sdLy','pg',B),chk:mk('div','sdChk','pg',B)},TB={};
for(const[k,n]of[['pr','性質'],['ly','圖層'],['chk','檢查']]){const b=TB[k]=mk('button','','',K);b.textContent=n;b.onclick=()=>{b.blur();if(S0.open&&S0.tab===k)S0.open=false;else{S0.tab=k;S0.open=true;}lay();};}
function lay(){D.documentElement.style.setProperty('--pcR',28+(S0.open?S0.w:0)+'px');P.style.display=S0.open?'block':'none';for(const k in PG){PG[k].style.display=k===S0.tab?'block':'none';TB[k].classList.toggle('on',S0.open&&k===S0.tab);}
  D.body.classList.toggle('sidechk',S0.open&&S0.tab==='chk');save();if(S0.open&&S0.tab==='ly')fillLayerSheet();sig={};fresh();}
function show(k){if(!S0.open||S0.tab!==k){S0.tab=k;S0.open=true;lay();}else{if(k==='ly')fillLayerSheet();sig={};fresh();}}
G.onpointerdown=e=>{e.preventDefault();G.setPointerCapture(e.pointerId);const x0=e.clientX,w0=S0.w;G.onpointermove=v=>{S0.w=Math.max(230,Math.min(620,innerWidth-500,w0+x0-v.clientX));D.documentElement.style.setProperty('--pcR',28+S0.w+'px');};G.onpointerup=()=>{G.onpointermove=G.onpointerup=null;save();};};
/* 原本會跳中央視窗的，改開側欄 */
const open0=openSheet;openSheet=function(id){if(id==='layerSheet')show('ly');else if(id==='areaSheet')show('chk');else open0(id);};

/* ---------- 圖層頁 ---------- */
for(const s of[...$('layerSheet').querySelectorAll('.sec')])PG.ly.appendChild(s);
{const f=mk('input','lyFilt');f.type='text';f.placeholder='找底圖圖層（編號或名稱）';$('baseLayers').before(f);f.oninput=filt;f.onkeydown=e=>{if(e.key==='Escape'){f.value='';filt();f.blur();}};}
function filt(){const q=$('lyFilt').value.trim().toLowerCase();for(const r of $('baseLayers').children)r.style.display=!q||r.dataset.ly.toLowerCase().includes(q)?'':'none';}
const fl0=fillLayerSheet;fillLayerSheet=function(){fl0();filt();};
let sig={};
PG.ly.addEventListener('click',()=>setTimeout(ui,0));PG.ly.addEventListener('change',()=>setTimeout(ui,0));

/* ---------- 性質頁 ---------- */
const TN={line:'直線',pline:'聚合線',circle:'圓',arc:'弧',text:'文字',ink:'手寫',dim:'標註',point:'點',fill:'填色'};
const sel=()=>selSet.size?[...selSet]:selE?[selE]:[];
/** 改自己畫的：可復原、存檔、重算外框 */
function edit(E,f){const L=E.filter(e=>!e.imp&&st.ents.includes(e));if(!L.length)return;snapshot();for(const e of L){f(e);delete e.bb;delete e.rc;delete e._sg;}saveDraw();if(!cmd)setHint(baseHintText(),true);sig={};ui();schedule();}
function row(n,v,o={}){const r=mk('div','','pr',PG.pr);mk('label','','',r).textContent=n;
  if(o.set){const i=mk('input','','',r);i.value=v;i.spellcheck=false;const v0=i.value;i.onfocus=()=>i.select();i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();i.blur();}else if(e.key==='Escape'){e.stopPropagation();i.value=v0;i.blur();}};
    i.onchange=()=>{const x=o.txt?i.value:(o.ang?ang(i.value):parseFloat(i.value.replace(/,/g,'')));if(!o.txt&&(x==null||!isFinite(x)||o.pos&&!(x>0))){i.value=v0;log('數字不對，沒有改');return;}setTimeout(()=>o.set(x),0);};return i;}
  if(o.el){r.appendChild(o.el);return o.el;}const s=mk('span','','',r);s.textContent=v;s.title=v;return s;}
const head=t=>{mk('h5','','',PG.pr).textContent=t;};
const ang=s=>{s=String(s).trim();if(/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s))return+s;const m=/^([-+]?)(\d+)[d°]\s*(?:(\d+)['′]?\s*(?:(\d+(?:\.\d+)?)["″]?)?)?$/.exec(s);return m?(m[1]==='-'?-1:1)*(+m[2]+(+m[3]||0)/60+(+m[4]||0)/3600):null;};
function pick(list,v,f){const s=D.createElement('select');for(const[k,n]of list){const o=D.createElement('option');o.value=k;o.textContent=n;s.appendChild(o);}s.value=v;s.onchange=()=>{const x=s.value;s.blur();f(x);};return s;}
function same(E,f){const a=f(E[0]);return E.every(e=>f(e)===a)?a:undefined;}
const n3=v=>fmt(v);
function common(E){const own=E.filter(e=>!e.imp),base=own.length<E.length;head('一般');
  if(own.length){const ly=same(own,e=>e.ly),ci=same(own,e=>e.ci??null),lt=same(own,e=>e.lt||'');const L=st.layers.map(l=>[l.name,l.name]);if(ly===undefined)L.unshift(['','（不同）']);else if(!st.layers.some(l=>l.name===ly))L.unshift([ly,ly]);
    row('圖層','',{el:pick(L,ly??'',x=>{if(x)edit(own,e=>{e.ly=x;});})});
    const box=D.createElement('span');box.className='col';const c=mk('button','','sw',box);c.style.background=ci===undefined?'linear-gradient(135deg,#888,#444)':ownColor(own[0]);c.title='選顏色';c.onclick=()=>{c.blur();openAci(ci??layerOf(own[0].ly).ci,v=>edit(own,e=>{e.ci=v;}));};
    mk('span','','',box).textContent=ci===undefined?'（不同）':ci===null?'隨圖層':aciName(ci);if(ci!==null){const b=mk('button','','lnk',box);b.textContent='改隨圖層';b.onclick=()=>edit(own,e=>{delete e.ci;});}row('顏色','',{el:box});
    if(own.every(e=>['line','pline','circle','arc'].includes(e.t)&&!isWide(e))){const N=['CONTINUOUS',...lts.map(l=>l.name).filter(n=>n!=='CONTINUOUS')].map(n=>[n,ltLabel(n)]);N.unshift(['',ly!==undefined?ltText({ly,lt:''}):'隨圖層']);if(lt===undefined)N.unshift(['?','（不同）']);else if(lt&&!N.some(x=>x[0]===lt))N.push([lt,lt]);
      row('線型','',{el:pick(N,lt===undefined?'?':lt,x=>{if(x!=='?')edit(own,e=>{if(x)e.lt=x;else delete e.lt;});})});}
    if(base)mk('p','','nt',PG.pr).textContent=`只會改自己畫的 ${own.length} 個，底圖的 ${E.length-own.length} 個不動`;}
  else{const ly=same(E,e=>e.ly);row('圖層',ly??'（不同）');if(E.length===1||same(E,e=>e.c)!==undefined){const box=D.createElement('span');box.className='col';const c=mk('i','','sw',box);c.style.background=colorFor(lyColOf(E[0].ly)||E[0].c);mk('span','','',box).textContent=String(E[0].c||'');row('顏色','',{el:box});}
    if(E.length===1&&['line','pline','circle','arc'].includes(E[0].t))row('線型',ltText(E[0]));mk('p','','nt',PG.pr).textContent='底圖的只能看，要改先複製（CO）成自己的';}}
const xy=(n,p,f)=>{row(n+' X',n3(p[0]),f&&{set:v=>f([v,p[1]])});row(n+' Y',n3(p[1]),f&&{set:v=>f([p[0],v])});};
let vi=0,viE=null;
function geom(e){const o=!e.imp&&!(e.og&&e.gb),W=f=>o?f:null;head('幾何');
  if(e.t==='line'){xy('起點',e.a,W(p=>edit([e],x=>{x.a=p;})));xy('終點',e.b,W(p=>edit([e],x=>{x.b=p;})));const L=dist(e.a,e.b),t=Math.atan2(e.b[1]-e.a[1],e.b[0]-e.a[0]),pol=(l,r)=>edit([e],x=>{x.b=[x.a[0]+l*Math.cos(r),x.a[1]+l*Math.sin(r)];});
    row('長度',n3(L),o&&{pos:1,set:v=>pol(v,t)});row('角度（東起逆時針）',angTxt(t),o&&{ang:1,set:v=>pol(L,rad(v))});row('方位角（北起順時針）',dms(azimuth(e.a,e.b)),o&&{ang:1,set:v=>pol(L,rad(90-v))});}
  else if(e.t==='circle'){xy('圓心',e.o,W(p=>edit([e],x=>{x.o=p;})));row('半徑',n3(e.r),o&&{pos:1,set:v=>edit([e],x=>{x.r=v;})});row('直徑',n3(2*e.r),o&&{pos:1,set:v=>edit([e],x=>{x.r=v/2;})});row('周長',n3(TAU*e.r));row('面積',areaTxt(Math.PI*e.r*e.r));}
  else if(e.t==='arc'){const sw=sweepOf(e.a0,e.a1);xy('圓心',e.o,W(p=>edit([e],x=>{x.o=p;})));row('半徑',n3(e.r),o&&{pos:1,set:v=>edit([e],x=>{x.r=v;})});row('起始角',angTxt(e.a0),o&&{ang:1,set:v=>edit([e],x=>{x.a0=rad(v);})});row('終止角',angTxt(e.a1),o&&{ang:1,set:v=>edit([e],x=>{x.a1=rad(v);})});row('圓心角',deg(sw).toFixed(4)+'°');row('弧長',n3(e.r*sw));}
  else if(e.t==='pline'){const V=plVerts(e),n=V.length;if(viE!==e){viE=e;vi=0;}vi=Math.min(vi,n-1);const vo=o&&!e.spl;
    const nav=D.createElement('span');nav.className='nav';const mv=d=>()=>{vi=(vi+d+n)%n;sig={};fresh();schedule();};const a=mk('button','','',nav);a.textContent='◀';a.onclick=mv(-1);mk('span','','',nav).textContent=`${vi+1}／${n}`;const b=mk('button','','',nav);b.textContent='▶';b.onclick=mv(1);row('頂點','',{el:nav});
    xy('　頂點',V[vi],vo&&(p=>edit([e],x=>{(x.av||x.pts)[vi]=p;if(x.av)plBuild(x);})));if(isWide(e))row('寬度',String(+e.w.toFixed(3)),{pos:1,set:v=>edit([e],x=>{x.w=v;})});
    row('長度',n3(polyLen(e.pts,e.closed)));if(e.closed)row('面積',areaTxt(polyArea(e.pts)));
    if(vo){const c=D.createElement('input');c.type='checkbox';c.checked=!!e.closed;c.onchange=()=>edit([e],x=>{x.closed=c.checked;if(x.av)plBuild(x);});row('閉合','',{el:c});}else row('閉合',e.closed?'是':'否');}
  else if(e.t==='text'){if(o){const t=D.createElement('textarea');t.rows=Math.min(5,e.lines.length+1);t.value=e.lines.join('\n');t.onkeydown=k=>{if(k.key==='Escape'){k.stopPropagation();t.value=e.lines.join('\n');t.blur();}else if(k.key==='Enter'&&(k.ctrlKey||k.metaKey)){k.preventDefault();t.blur();}};
        t.onchange=()=>{const v=t.value.trim();if(!v)return;setTimeout(()=>edit([e],x=>{x.lines=v.split('\n');if(x.va==='M')txtAlApply(x,'MC');}),0);};row('內容','',{el:t}).parentNode.classList.add('tall');}else row('內容',e.lines.join(' '));
    row('字高',String(+(+e.h).toFixed(3)),o&&{pos:1,set:v=>edit([e],x=>txH(x,v))});row('角度',angTxt(e.rot||0),o&&{ang:1,set:v=>edit([e],x=>{x.rot=rad(v);})});xy('插入點',e.p,W(p=>edit([e],x=>{x.p=p;})));}
  else if(e.t==='dim'){row('長度',n3(dist(e.a,e.b)));row('方位角（北起順時針）',dms(azimuth(e.a,e.b)));row('字高',String(+(+e.h).toFixed(3)),o&&{pos:1,set:v=>edit([e],x=>{x.h=v;})});}
  else if(e.t==='point')xy('位置',e.p,W(p=>edit([e],x=>{x.p=p;})));else if(e.t==='ink')row('點數',String(e.pts.length));else if(e.t==='fill')row('面積',areaTxt(e.rings.reduce((a,r)=>a+polyArea(r),0)));}
function txH(e,h){const k=h/(e.h||h);e.ls=(e.ls||e.h*1.667)*k;e.y0=(e.y0||0)*k;e.h=h;}
function fillPr(){const E=sel(),A=PG.pr;A.innerHTML='';const T=mk('h4','','',A);
  if(!E.length){T.textContent='性質';mk('p','','nt',A).textContent='選東西就會顯示它的坐標、長度、圖層…';head('這張圖');row('檔名',blankName||impName||'（空白）');row('我畫的',st.ents.length+' 個');if(imp.length)row('底圖',imp.length+' 個物件');row('接下來畫在','',{el:pick(st.layers.map(l=>[l.name,l.name]),st.cur,x=>{st.cur=x;saveSettings();ui();})});return;}
  const n=selCount(),g=E[0].imp?E[0].g:E[0].og;
  if(n===1&&E.length>1&&g){const nm=(E.find(x=>x.gn)||{}).gn||((E.find(x=>x.gb&&x.gb.n)||{gb:{}}).gb.n)||'';T.textContent='圖塊'+(nm?`「${nm}」`:'');common(E);head('幾何');const ins=E[0].gi||(E.find(x=>x.gi)||{}).gi||(E[0].imp&&impIns(E[0]));if(ins)xy('插入點',ins);row('裡面有',E.length+' 個物件');return;}
  if(E.length===1){const e=E[0];T.textContent=(e.t==='pline'?(e.spl?'雲形線':isWide(e)?'粗多段線':'聚合線'):TN[e.t]||e.t)+(e.imp?'（底圖）':'');common(E);geom(e);return;}
  T.textContent=`選到 ${n} 個`;const C=new Map();for(const e of E){const k=TN[e.t]||e.t;C.set(k,(C.get(k)||0)+1);}row('種類',[...C].map(([k,c])=>`${k} ${c}`).join('、'));common(E);
  const Ln=E.filter(e=>['line','pline','arc','circle'].includes(e.t)),len=e=>e.t==='line'?dist(e.a,e.b):e.t==='pline'?polyLen(e.pts,e.closed):e.r*(e.t==='arc'?sweepOf(e.a0,e.a1):TAU);head('合計');if(Ln.length)row('長度',n3(Ln.reduce((a,e)=>a+len(e),0)));
  const Ar=E.filter(e=>e.t==='circle'||e.t==='pline'&&e.closed);if(Ar.length)row(`面積（${Ar.length} 個封閉的）`,areaTxt(Ar.reduce((a,e)=>a+(e.t==='circle'?Math.PI*e.r*e.r:polyArea(e.pts)),0)));
  const Tx=E.filter(e=>!e.imp&&(e.t==='text'||e.t==='dim'));if(Tx.length){const h=same(Tx,e=>+(+e.h).toFixed(4));row('字高',h===undefined?'（不同）':String(h),{pos:1,set:v=>edit(Tx,x=>{if(x.t==='text')txH(x,v);else x.h=v;})});}}
/** 性質頁正在看的頂點，圖上畫一個圈 */
const sel0=drawLoc;drawLoc=function(){sel0();if(cmd||!S0.open||S0.tab!=='pr'||selSet.size>1)return;const e=sel()[0];if(!e||e.t!=='pline'||viE!==e)return;const v=plVerts(e)[vi];if(!v)return;const q=toS(v);ctx.save();ctx.strokeStyle='#ffd24a';ctx.lineWidth=2;ctx.beginPath();ctx.arc(q[0],q[1],8,0,TAU);ctx.stroke();ctx.restore();};

/* ---------- 檢查頁 ---------- */
const A=PG.chk;A.innerHTML='<h4>區域檢查<span id="ckN"></span></h4><div id="ckT"><button id="ckRun"></button><button id="ckBox" title="點到圈＝單獨確認；點空白處拉矩形，按住拖＝套索。再按一次結束">框選確認</button><button id="ckFill" title="點一個區域上色">填色</button><button id="ckClr">清除</button></div><div id="ckF"><select id="ckFr" title="只列這一幅"></select><label><input type="checkbox" id="ckTodo">只列沒確認的</label></div><div id="ckM"></div><div id="ckL"></div>';
let fr='',todo=LS.get('cadpyard.pcTodo',false),openT=new Set(),more={},frOf=new Map(),frSrc=null;$('ckTodo').checked=todo;
const area=()=>smallMarks&&smallMode==='area';
function frames(){if(frSrc===smallMarks)return;frSrc=smallMarks;frOf=new Map();const F=(()=>{try{return sheetFrames();}catch(_){return[];}})();for(const m of smallMarks){const f=F.find(f=>m.p[0]>=f.b[0]&&m.p[0]<f.b[2]&&m.p[1]>=f.b[1]&&m.p[1]<f.b[3])||F.find(f=>m.p[0]>=f.b[0]-.5&&m.p[0]<=f.b[2]+.5&&m.p[1]>=f.b[1]-.5&&m.p[1]<=f.b[3]+.5);frOf.set(m,f?f.id:'');}
  if(fr&&![...frOf.values()].includes(fr))fr='';openT=new Set();more={};}
const inF=m=>!newHid(m)&&!hidLy.has(m.l)&&(!fr||frOf.get(m)===fr)&&(!todo||!m.ok||m===smallMarks[smallIdx]);
/** ◀▶ 的順序跟清單一樣：分類、再照原本的順序；關掉的分類跳過 */
function order(){const by=new Map();for(const m of smallMarks)if(inF(m)&&!areaOff.has(m.type)){const a=by.get(m.type);if(a)a.push(m);else by.set(m.type,[m]);}return AREA_CAT.flatMap(([t])=>by.get(t)||[]);}
function go(m){smallIdx=smallMarks.indexOf(m);smallHl=true;if(areaOff.has(m.type))eye(m.type);openT.add(m.type);const v=st.view;v.s=Math.max(v.s,20);v.ox=W/2-m.p[0]*v.s;v.oy=H/2+m.p[1]*v.s;updSmallBar();schedule();sig={};fresh();const x=$('ckL').querySelector('.it.on');if(x)x.scrollIntoView({block:'nearest'});}
function step(d){if(!area())return;const L=order();if(!L.length){log(todo?'這個範圍都確認過了':'清單是空的');return;}const c=smallMarks[smallIdx],i=L.indexOf(c);go(L[i<0?(d>0?0:L.length-1):(i+d+L.length)%L.length]);}
/** 確認目前這筆，跳到下一筆 */
function okNext(){if(!area())return;const c=smallMarks[smallIdx];if(!c||!inF(c)){step(1);return;}const L=order(),i=L.indexOf(c),nx=L.slice(i+1).concat(L.slice(0,Math.max(0,i))).find(m=>!m.ok);if(!c.ok)okToggle();if(nx)go(nx);else{sig={};fresh();log('都確認過了');}}
function eye(t){if(areaOff.has(t))areaOff.delete(t);else areaOff.add(t);LS.set('areaOff',[...areaOff]);if(smallMarks[smallIdx]&&areaOff.has(smallMarks[smallIdx].type))smallIdx=-1;updSmallBar();schedule();sig={};fresh();}
$('ckRun').onclick=()=>{$('ckRun').blur();if(area())smallMarks=null;$('lyArea').click();};$('ckClr').onclick=()=>{smallMarks=null;updSmallBar();ui();schedule();};
$('ckBox').onclick=()=>{$('ckBox').blur();if(cmd)endCmd();$('smBox').click();sig={};fresh();};$('ckFill').onclick=()=>{$('ckFill').blur();$('smFill').click();sig={};fresh();};
$('ckFr').onchange=()=>{fr=$('ckFr').value;$('ckFr').blur();sig={};fresh();if(fr){const f=sheetFrames().find(f=>f.id===fr);if(f){const b=f.b,k=clampS(Math.min(W/(b[2]-b[0]),H/(b[3]-b[1]))*.95);st.view={s:k,ox:W/2-(b[0]+b[2])/2*k,oy:H/2+(b[1]+b[3])/2*k};schedule();}}};
$('ckTodo').onchange=()=>{todo=$('ckTodo').checked;$('ckTodo').blur();LS.set('cadpyard.pcTodo',todo);sig={};fresh();};
function fillChk(){const on=area();$('ckRun').textContent=on?'重跑':'開始檢查';for(const i of['ckBox','ckFill','ckClr','ckF'])$(i).style.display=on?'':'none';$('ckBox').classList.toggle('on',mkBoxArm);$('ckFill').classList.toggle('on',fillMode);
  const L=$('ckL'),M=$('ckM');L.innerHTML='';M.innerHTML='';$('ckN').textContent='';if(!on){M.textContent=imp.length?'還沒檢查':'先開一張圖';return;}
  frames();const F=new Map();let nh=0;for(const m of smallMarks){if(newHid(m)){nh++;continue;}const f=frOf.get(m);F.set(f,(F.get(f)||0)+1);}
  const s=$('ckFr');s.innerHTML='';for(const[v,t]of[['',`全部圖幅（${smallMarks.length-nh}）`],...[...F].filter(x=>x[0]).sort((a,b)=>a[0].localeCompare(b[0],'zh-Hant',{numeric:true})).map(([f,n])=>[f,`${f}（${n}）`])]){const o=mk('option','','',s);o.value=v;o.textContent=t;}s.value=fr;
  const by=new Map(),okn=new Map();for(const m of smallMarks){if(newHid(m)||hidLy.has(m.l)||fr&&frOf.get(m)!==fr)continue;if(m.ok)okn.set(m.type,(okn.get(m.type)||0)+1);if(!inF(m))continue;const a=by.get(m.type);if(a)a.push(m);else by.set(m.type,[m]);}
  let tot=0,okt=0;const c=smallMarks[smallIdx];
  for(const[t,nm]of AREA_CAT){const a=by.get(t)||[],k=okn.get(t)||0;if(!a.length&&!k)continue;tot+=a.length;okt+=k;const off=areaOff.has(t),op=openT.has(t)&&!off;
    const r=mk('div','','g'+(off?' off':''),L);r.innerHTML='<b></b><i></i><span></span><em></em>';r.children[0].textContent=op?'▾':'▸';r.children[1].style.background=AREA_COL[t]||'#ff2bd6';r.children[2].textContent=nm;r.children[2].title=nm;r.children[3].textContent=(k?`✓${k}　`:'')+a.length;
    const e=mk('button','','',r);e.innerHTML=lyIcon('bulb',!off);e.title=off?'打開這一類':'關掉這一類（圖上不畫、上下筆跳過）';e.onclick=x=>{x.stopPropagation();eye(t);};r.onclick=()=>{if(off)eye(t);if(op)openT.delete(t);else openT.add(t);sig={};fresh();};
    if(!op)continue;const lim=Math.max(more[t]||200,a.indexOf(c)+20);a.slice(0,lim).forEach(m=>{const d=mk('div','','it'+(m===c?' on':'')+(m.ok?' ok':''),L);const q=mk('button','','',d);q.textContent=m.ok?'✓':'';q.title=m.ok?'取消確認':'確認';q.onclick=x=>{x.stopPropagation();const i0=smallIdx;smallIdx=smallMarks.indexOf(m);okToggle();smallIdx=i0;sig={};fresh();};
      const p=mk('span','','',d);p.textContent=String(m.msg||nm).replace(/^接邊：/,'');p.title=m.msg||nm;if(!fr)mk('small','','',d).textContent=frOf.get(m)||'';d.onclick=()=>go(m);});
    if(a.length>lim){const b=mk('button','','mr',L);b.textContent=`還有 ${a.length-lim} 筆，再列 200 筆`;b.onclick=()=>{more[t]=lim+200;sig={};fresh();};}}
  $('ckN').textContent=`${tot} 處`+(okt?`　已確認 ${okt}`:'');M.textContent=c?`${c.ok?'✓ ':''}${c.msg||''}`:'PgDn 下一筆　PgUp 上一筆　End 確認並跳下一筆';if(nh)mk('div','','nt',L).textContent=`只看新圖相關（${newDistV()}m）藏了 ${nh} 處，在「檢查設定」改`;}
addEventListener('keydown',e=>{if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||D.querySelector('.sheet.show')||!area()||e.ctrlKey||e.altKey)return;const f={PageDown:()=>step(1),PageUp:()=>step(-1),End:okNext}[e.key];if(!f)return;e.preventDefault();e.stopImmediatePropagation();f();},true);

/* ---------- 更新：內容有變才重畫；正在打字的不動 ---------- */
function fresh(){if(!S0.open)return;const a=D.activeElement;if(a&&P.contains(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&a.type!=='checkbox')return;let s;
  if(S0.tab==='pr'){const E=sel();s='p'+E.length+'|'+st.cur+'|'+st.layers.map(l=>l.name+l.ci+l.lt).join()+'|'+st.ents.length+impName+blankName+imp.length+'|'+(E.length<=60?JSON.stringify(E.map(e=>e.imp?[e.nid,e.t,e.g,e.a,e.p,e.o,e.pts&&e.pts[0]]:e)):st.ents.length+selCount());if(sig.p===s)return;sig.p=s;fillPr();}
  else if(S0.tab==='chk'){let k=0;if(area())for(const m of smallMarks)if(m.ok)k++;s=[area()&&smallMarks.length,k,smallIdx,areaOff.size,fr,todo,mkBoxArm,fillMode,hidLy.size,st.newOnly,impName,imp.length].join('|');if(sig.c===s&&(!area()||frSrc===smallMarks))return;sig.c=s;const y=$('ckL').scrollTop;fillChk();$('ckL').scrollTop=y;}}
window.__pc.onUi.push(fresh);const sb0=updSmallBar;updSmallBar=function(){sb0();fresh();};
byId.rchk.f=()=>{if(area())show('chk');else $('lyArea').click();};byId.prop.f=()=>show('pr');
window.__side={show,step,okNext,get state(){return S0;},order};
lay();resize();
})();
