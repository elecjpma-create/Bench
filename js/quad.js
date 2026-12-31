'use strict';
/* ---------- 分幅完成（使用者 2026-12-30）；電腦版、手機版共用 ----------
 * 一幅分四塊（-1 左下、-2 左上、-3 右上、-4 右下），整塊檢查完就標成完成：裡面的勾選、區域檢查標記都當作確認過，那塊變暗。
 * **不去改勾選、確認的存檔**：只另外記「哪幾塊完成」（DS 的 qd:drawKey＝[[圖幅|塊, 時間],…]），畫面上算出來。
 *   所以取消完成就回到原樣，自己一個一個勾過的不會動到。
 * 跨圖幅的保留（使用者指定）：線、標記碰到的每一塊都完成了才算；文字、圖例、標記看插入點。剛好切在分幅線上的線不算跨過去（容許 5cm）。 */
let qPick=false,qSel=null,qFor=null,qSet=new Map(),qAllC=null;
const qName=x=>(x.f.num||x.f.id)+'-'+x.q;
function qLoad(){if(qFor===drawKey)return;qFor=drawKey;qSet=new Map();for(const x of dsArr('qd:'+drawKey))if(Array.isArray(x)&&typeof x[0]==='string')qSet.set(x[0],+x[1]||0);}
function qAll(){const F=sheetFrames();if(qAllC&&qAllC.F===F)return qAllC.L;const L=[];for(const f of F)for(let q=1;q<=4;q++)L.push({k:f.id+'|'+q,f,q,b:efBox({id:f.id,q})});qAllC={F,L};return L;}
/** 碰到哪幾塊。o.P＝線的坐標（x,y,x,y…），不然看 o.p 一個點 */
function qTouch(o){const E=.05,P=o.P,L=qAll();let bb;if(P){bb=o.bb;if(!bb){bb=[1e18,1e18,-1e18,-1e18];for(let i=0;i<P.length;i+=2){bb[0]=Math.min(bb[0],P[i]);bb[1]=Math.min(bb[1],P[i+1]);bb[2]=Math.max(bb[2],P[i]);bb[3]=Math.max(bb[3],P[i+1]);}}}else{const p=o.kp||o.p;bb=[p[0],p[1],p[0],p[1]];}
  const run=e=>{const R=[];for(const x of L){const b=x.b;if(bb[2]<b[0]+e||bb[0]>b[2]-e||bb[3]<b[1]+e||bb[1]>b[3]-e)continue;
      if(P){const B=[b[0]+e,b[1]+e,b[2]-e,b[3]-e];let hit=bb[0]>=B[0]&&bb[2]<=B[2]&&bb[1]>=B[1]&&bb[3]<=B[3];for(let i=2;i<P.length&&!hit;i+=2)hit=segHitBox(P[i-2],P[i-1],P[i],P[i+1],B);if(!hit)continue;}
      R.push(x.k);}return R;};
  const R=run(E);return R.length?R:run(-E);}// 整條貼著分幅線的：兩邊都算碰到
const qKeys=o=>o.qk||(o.qk=qTouch(o));
/** 這個東西算不算「在完成的分幅裡」 */
function qCov(o){qLoad();if(!qSet.size)return false;const K=qKeys(o);return K.length>0&&K.every(k=>qSet.has(k));}
const qTickOk=it=>tickDone.has(it.k)||qCov(it);
/** 那一塊：a 勾選還沒的、m 區域檢查還沒的（標完成就會確認）；c 跨圖幅、標了也保留的 */
function qCount(k){const r={a:0,m:0,c:0};const go=(o,done,f)=>{if(done||qCov(o))return;const K=qKeys(o);if(!K.includes(k))return;if(K.every(x=>x===k||qSet.has(x)))r[f]++;else r.c++;};
  if(tickList&&tickFor===drawKey&&(tickOn||tickDone.size))for(const it of tickList)go(it,tickDone.has(it.k),'a');
  if(smallMarks&&smallMode==='area')for(const m of smallMarks)if(!newHid(m))go(m,m.ok,'m');return r;}
function qRefresh(){if(smallMarks)okApply();const c=smallMarks&&smallMarks[smallIdx];if(c&&c.qd)smallIdx=-1;updSmallBar();schedule();if(window.__pc)__pc.ui();}
function qHint(){document.body.classList.toggle('qpick',qPick);if(qPick)setHint(`分幅完成：點檢查完的那一塊（已完成 ${qSet.size} 塊）`,true,{t:'結束',f:qEnd});}
function qToggle(){if(qPick){qEnd();return;}
  if(!(nativeOn||imp.length)){toast('先開一張圖');return;}if(!sheetFrames().length){toast('這張圖沒有圖框圖層，分不出圖幅',3000);return;}
  if(cmd)endCmd();closePanel();qLoad();const go=()=>{qPick=true;qSel=null;if(!qAll().some(x=>{const a=toS([x.b[0],x.b[3]]),c=toS([x.b[2],x.b[1]]);return c[0]>0&&a[0]<W&&c[1]>0&&a[1]<H&&c[0]-a[0]>40;}))toast('放大到看得到圖幅再點',2500);qHint();updSmallBar();schedule();if(window.__pc)__pc.ui();};
  // 用過勾選確認的圖才數勾選（沒用過的不要跳出幾千個沒勾）
  if(dsArr('tick:'+drawKey).length||tickOn){busy(true,'整理要勾的東西…');setTimeout(()=>{try{tickBuild();}finally{busy(false);}go();},30);}else go();}
function qEnd(){if(!qPick)return;qPick=false;qSel=null;qBar();qHint();setHint(baseHintText(),false);if(tickOn)tickHintShow();updSmallBar();schedule();if(window.__pc)__pc.ui();}
function qTap(w){const f=sheetAt(w);if(!f){toast('那裡不在任何圖框裡');return;}const q=efQ(f,w),k=f.id+'|'+q;qSel=qSel&&qSel.k===k?null:{f,q,k};qBar();schedule();}
function qMark(on){const x=qSel;if(!x)return;qLoad();const r=on?qCount(x.k):null;if(on)qSet.set(x.k,Date.now());else qSet.delete(x.k);
  if(DS.set('qd:'+drawKey,JSON.stringify([...qSet]),qSet.size)===false){if(on)qSet.delete(x.k);else qSet.set(x.k,Date.now());return;}// 存不進去：DS 會掛警告，畫面不能假裝完成
  qRefresh();qHint();qBar();const n=on?r.a+r.m:0;toast(on?`${qName(x)} 完成`+(n?`：確認 ${n} 個`:'')+(r.c?`，跨圖幅保留 ${r.c} 個`:''):`${qName(x)} 取消完成，回到原本的樣子`,3000);}
function qBar(){let b=$('qBar');if(!b){b=document.createElement('div');b.id='qBar';b.innerHTML='<div class="t"></div><div class="b"></div>';$('app').appendChild(b);for(const e of['pointerdown','mousedown'])b.addEventListener(e,v=>v.stopPropagation());}
  if(!qPick||!qSel){b.style.display='none';return;}const x=qSel,done=qSet.has(x.k),T=b.querySelector('.t'),B=b.querySelector('.b');B.textContent='';
  const btn=(n,f,c)=>{const e=document.createElement('button');e.type='button';e.textContent=n;if(c)e.className=c;e.onclick=()=>{e.blur();f();};B.appendChild(e);};
  const own=efEnts(efBox({id:x.f.id,q:x.q})).length,exp=()=>efExport(NATIVE,[{id:x.f.id,num:x.f.num,q:x.q}]);
  if(done){T.textContent=`✓ ${qName(x)} 已完成`;if(own)btn(`匯出補測檔（${own}）`,exp,'ok');btn('取消完成',()=>qMark(false));}
  else{const r=qCount(x.k),L=[];if(r.a)L.push(`勾選 ${r.a}`);if(r.m)L.push(`區域檢查 ${r.m}`);
    T.textContent=`${qName(x)}　`+(L.length?`還有 ${r.a+r.m} 個沒確認（${L.join('、')}）`:'沒有還沒確認的')+(r.c?`\n跨圖幅的 ${r.c} 個會保留`:'')+(smallMarks&&smallMode==='area'?'':'\n（區域檢查還沒跑）');
    btn('標成完成',()=>qMark(true),'ok');}
  btn('✕',()=>{qSel=null;qBar();schedule();},'x');b.style.display='flex';}
/** 完成的那塊變暗：只在檢查的時候（分幅完成、勾選確認、區域檢查標記開著），平常看圖、畫圖不變 */
function drawQuad(lab){// lab＝第二次畫：只寫名稱（在標記上面，才不會被圈圈蓋住）
  if(!qPick&&!tickOn&&!(smallMarks&&smallMode==='area'))return;if(!(nativeOn||imp.length))return;qLoad();if(!qPick&&!qSet.size)return;
  const wb=st.bg==='white';ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
  for(const x of qAll()){const a=toS([x.b[0],x.b[3]]),c=toS([x.b[2],x.b[1]]),w=c[0]-a[0],h=c[1]-a[1];if(c[0]<0||a[0]>W||c[1]<0||a[1]>H)continue;const done=qSet.has(x.k),on=qPick&&qSel&&qSel.k===x.k;
    if(!lab){if(done){ctx.fillStyle=wb?'rgba(255,255,255,.68)':'rgba(16,20,24,.68)';ctx.fillRect(a[0],a[1],w,h);}
    if(qPick){ctx.setLineDash([6,6]);ctx.strokeStyle='#4fc3f7';ctx.lineWidth=1.2;ctx.strokeRect(a[0],a[1],w,h);ctx.setLineDash([]);}
    if(on){ctx.fillStyle='rgba(79,195,247,.16)';ctx.fillRect(a[0],a[1],w,h);ctx.strokeStyle='#4fc3f7';ctx.lineWidth=3;ctx.strokeRect(a[0]+1,a[1]+1,w-2,h-2);}continue;}
    if((done||qPick)&&w>54){const fs=Math.max(12,Math.min(26,w/9)),t=(done?'✓ ':'')+(w>110?qName(x):'-'+x.q),mx=(Math.max(a[0],0)+Math.min(c[0],W))/2,my=(Math.max(a[1],0)+Math.min(c[1],H))/2;// 放大時字跟著看得到的那塊走
      ctx.font=`bold ${fs}px sans-serif`;ctx.lineWidth=4;ctx.lineJoin='round';ctx.strokeStyle=wb?'#fff':'#14171b';ctx.strokeText(t,mx,my);ctx.fillStyle=done?(wb?'#2e7d4f':'#6fcf97'):(wb?'#0277bd':'#4fc3f7');ctx.fillText(t,mx,my);}}
  ctx.restore();}
