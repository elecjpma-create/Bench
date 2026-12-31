'use strict';
/* =========================================================
   簡易 CAD － 介面與操作
   ========================================================= */

/* ---------- 狀態 ---------- */
let st={ents:[],view:null,ltscale:1,prec:3,snap:true,ortho:false,bg:'dark',lon0:121,textH:2,inkW:3,hfs:13,
  osm:Object.assign({},OSM_DEF),
  layers:[{name:'補繪',ci:1,lt:'CONTINUOUS',on:true}],cur:'補繪',penCi:1,penSlots:[1,7,5],penSlot:0};
let lts=[];
let imp=[],impLayers=[],hidLy=new Set(),offLy=new Set(),frzLy=new Set(),impName='',drawKey='(無底圖)';
let undoS=[],redoS=[];
let selE=null;           // 一般點選查看的物件
let selSet=new Set();    // 指令中選取的物件
let cmd=null;            // 目前指令
let cur=null;            // 游標 {raw,p,snap}
let tab=null;            // 底部展開的分類
let eraser=false;
const ptrs=new Map();let lastType='touch';
const NATIVE=!!window.CadNative;
const isApp=!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
const _pl={};
function NP(){const C=window.Capacitor;if(!C)return{};const P=Object.assign({},C.Plugins||{});
  for(const n of['SupportFolder','Filesystem','Share']){
    if(P[n])continue;if(_pl[n]){P[n]=_pl[n];continue;}
    const avail=C.isPluginAvailable?C.isPluginAvailable(n):!!(C.PluginHeaders||[]).find(h=>h.name===n);if(!avail)continue;
    if(C.registerPlugin){try{_pl[n]=C.registerPlugin(n);}catch(_){}}
    if(!_pl[n]&&C.nativePromise)_pl[n]=new Proxy({},{get:(_,m)=>typeof m==='string'&&m!=='then'?(o=>C.nativePromise(n,m,o||{})):undefined});
    if(_pl[n])P[n]=_pl[n];}
  return P;}

/* ---------- 圖示 ---------- */
const IC={
  file:'<path d="M3 7h6l2 2h10v10H3z"/>',
  undo:'<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 0 12"/>',
  redo:'<path d="M15 7l5 5-5 5"/><path d="M20 12H10a6 6 0 0 0 0 12"/>',
  fit:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  find:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  loc:'<circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="8"/>',
  snap:'<rect x="8" y="8" width="8" height="8"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  ortho:'<path d="M5 19V5M5 19h14"/><path d="M5 12h5M12 19v-5" stroke-dasharray="2 2"/>',
  set:'<circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  sel:'<path d="M5 3l14 8-6 2-2 6z"/>',
  draw:'<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>',
  edit:'<circle cx="6" cy="18" r="2.5"/><circle cx="6" cy="6" r="2.5"/><path d="M8 7.5L20 17M8 16.5L20 7"/>',
  meas:'<path d="M3 16L16 3l5 5L8 21z"/><path d="M7 12l2 2M10 9l2 2M13 6l2 2"/>',
  layers:'<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  pen:'<path d="M3 17c3-7 5 3 8-3s4-7 7-2"/><path d="M15 20l6-6"/>',
  pline:'<path d="M4 18l5-9 5 6 6-10"/><circle cx="4" cy="18" r="1.5"/><circle cx="9" cy="9" r="1.5"/><circle cx="14" cy="15" r="1.5"/><circle cx="20" cy="5" r="1.5"/>',
  line:'<path d="M5 19L19 5"/><circle cx="5" cy="19" r="1.6"/><circle cx="19" cy="5" r="1.6"/>',
  circle:'<circle cx="12" cy="12" r="8"/><path d="M12 12l5-3"/>',
  text:'<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
  arc:'<path d="M4 18A10 10 0 0 1 20 10"/><circle cx="4" cy="18" r="1.6"/><circle cx="11" cy="10.5" r="1.6"/><circle cx="20" cy="10" r="1.6"/>',
  spline:'<path d="M3 17c3-9 6-9 9-3s6 6 9-6"/><circle cx="3" cy="17" r="1.5"/><circle cx="12" cy="14" r="1.5"/><circle cx="21" cy="8" r="1.5"/>',
  polygon:'<path d="M12 3l8.5 6.2-3.3 10H6.8L3.5 9.2z"/><circle cx="12" cy="12" r="1.2"/>',
  move:'<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M4 16V4h12"/>',
  rot:'<path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 4v5h-5"/>',
  mirror:'<path d="M12 3v18" stroke-dasharray="2 2"/><path d="M9 7L3 17h6zM15 7l6 10h-6z"/>',
  scale:'<rect x="3" y="11" width="10" height="10" rx="1"/><path d="M13 11l8-8M15 3h6v6"/>',
  ins:'<rect x="3" y="3" width="9" height="9" rx="1"/><path d="M16 12v8M12 16h8"/>',
  offset:'<path d="M4 19c3-7 8-10 16-10"/><path d="M4 13c3-5 7-8 14-8" stroke-dasharray="3 2"/>',
  trim:'<circle cx="6" cy="7" r="2.5"/><circle cx="6" cy="17" r="2.5"/><path d="M8 8.5l12 8M8 15.5l12-8"/><path d="M14 3v18" stroke-dasharray="2 2"/>',
  extend:'<path d="M3 12h10"/><path d="M13 12h5" stroke-dasharray="2 2"/><path d="M20 5v14"/><path d="M11 9l3 3-3 3"/>',
  del:'<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>',
  chly:'<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/><path d="M17 17h5M20 15l2 2-2 2"/>',
  stake:'<path d="M12 21s-6-6.2-6-10.5a6 6 0 0112 0C18 14.8 12 21 12 21z"/><circle cx="12" cy="10.5" r="2"/><path d="M3 21h18"/>',
  chk:'<path d="M9 4h6l1 2h3v15H5V6h3z"/><path d="M8.5 13.5l2.5 2.5 4.5-5"/>',
  rchk:'<path d="M4 4h9v7H4zM13 13h7v7h-7z"/><path d="M4 15l3 3 5-5"/>',
  tick:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 12l3 3 5-6"/>',
  addr:'<rect x="3" y="7" width="18" height="10" rx="1.5"/><path d="M7 12h3M13 10.5h4M13 13.5h4"/>',
  qdone:'<rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><path d="M12 3.5v17M3.5 12h17"/><path d="M5.6 16.4l1.7 1.7 3-3.4" stroke-width="2.4"/>',
  rname:'<path d="M8 3 5 21M16 3l3 18M12 4v3M12 17v3"/><path d="M9.5 12h5" stroke-width="3"/>',
  park:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M10 17V7h3a3 3 0 010 6h-3"/>',
  life:'<path d="M12 21s-7-6.2-7-11.5A7 7 0 0112 2.5a7 7 0 017 7C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  imp:'<path d="M12 3v12M7 10l5 5 5-5M4 17v3h16v-3"/>',
  wc:'<circle cx="8" cy="5" r="1.8"/><circle cx="16" cy="5" r="1.8"/><path d="M6 9h4l-1 6v5M8 15v5M14 9h4l2 7h-8l2-7M15 16v4M17 16v4"/>',
  grid:'<path d="M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16"/>',
  chkset:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  wide:'<path d="M4 18l6-9 5 5 5-8" stroke-width="4.5"/>',
  ldr:'<path d="M4 20l7-8h9"/><path d="M13 8h7M13 5h5"/>',
  area:'<path d="M4 18l3-12 13 3-3 10z"/><path d="M9 13h5" stroke-dasharray="2 2"/>',
  polar:'<circle cx="6" cy="18" r="2"/><path d="M6 18L19 6M6 18h14"/><path d="M12 18a6 6 0 00-1.8-4.2"/><circle cx="19" cy="6" r="1.5"/>',
  len:'<path d="M3 12h18M3 8v8M21 8v8"/><path d="M7 10v4M11 10v4M15 10v4"/>',
  xy:'<circle cx="12" cy="12" r="4"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>',
  ll:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3.5 3 3.5 15 0 18M12 3c-3.5 3-3.5 15 0 18"/>',
  eraser:'<path d="M4 16l9-9 6 6-7 7H8z"/><path d="M10 20h10"/>',
  done:'<path d="M5 12l5 5 9-10"/>',
  join:'<path d="M3 17l6-6"/><path d="M15 11l6-6"/><circle cx="12" cy="11" r="2.2"/>',
  segs:'<path d="M3 17C6 6 18 6 21 17" stroke-dasharray="2 2.500"/><path d="M3 17l4-7 5-2 5 2 4 7"/>',
  brk:'<path d="M3 18L9 12"/><path d="M15 12l6-6"/><path d="M10 7l4 10" stroke-dasharray="2 2"/>',
  dim:'<path d="M4 7v10M20 7v10M4 12h16"/><path d="M6 10l-2 2 2 2M18 10l2 2-2 2"/>',
  cclip:'<rect x="8" y="3" width="8" height="4" rx="1"/><path d="M8 5H6a1 1 0 00-1 1v14a1 1 0 001 1h12a1 1 0 001-1V6a1 1 0 00-1-1h-2"/>',
  pclip:'<rect x="8" y="3" width="8" height="4" rx="1"/><path d="M8 5H6a1 1 0 00-1 1v14a1 1 0 001 1h12a1 1 0 001-1V6a1 1 0 00-1-1h-2"/><path d="M12 10v7M9 14l3 3 3-3"/>'
};
const svg=(k)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IC[k]||''}</svg>`;

/* ---------- 共用小工具 ---------- */
function toast(t,ms=2200){const e=$('toast');e.textContent=t;e.style.display='block';clearTimeout(toast._t);toast._t=setTimeout(()=>e.style.display='none',ms);}
function busy(on,msg){$('busy').classList.toggle('show',on);if(msg)$('busyMsg').textContent=msg;}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let sheetT=0;function openSheet(id){sheetT=Date.now();$(id).classList.add('show');}
function closeSheet(id){$(id).classList.remove('show');}
document.querySelectorAll('.sheet').forEach(s=>{s.addEventListener('click',e=>{if(e.target===s&&Date.now()-sheetT>500)s.classList.remove('show');});s.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>s.classList.remove('show'));});
const fmt=v=>(+v).toFixed(st.prec);
const deg=r=>r*180/Math.PI,rad=d=>d*Math.PI/180;
function normA(a){a%=360;if(a<0)a+=360;return a;}
function dmsLL(v,pos,neg){const s=v<0?neg:pos;v=Math.abs(v);let d=Math.floor(v),mf=(v-d)*60,m=Math.floor(mf),sec=(mf-m)*60;if(sec>=59.9995){sec=0;m++;}if(m>=60){m=0;d++;}return`${d}°${String(m).padStart(2,'0')}'${sec.toFixed(3).padStart(6,'0')}"${s}`;}

/* ---------- TWD97 二度分帶 → 經緯度（GRS80） ---------- */
function tm2ll(E,N,lon0){
  const a=6378137,f=1/298.257222101,k0=0.9999,E0=250000,e2=f*(2-f),ep2=e2/(1-e2);
  const mu=(N/k0)/(a*(1-e2/4-3*e2*e2/64-5*e2*e2*e2/256)),e1=(1-Math.sqrt(1-e2))/(1+Math.sqrt(1-e2));
  const p1=mu+(3*e1/2-27*e1**3/32)*Math.sin(2*mu)+(21*e1*e1/16-55*e1**4/32)*Math.sin(4*mu)+(151*e1**3/96)*Math.sin(6*mu)+(1097*e1**4/512)*Math.sin(8*mu);
  const sp=Math.sin(p1),cp=Math.cos(p1),C1=ep2*cp*cp,T1=Math.tan(p1)**2,N1=a/Math.sqrt(1-e2*sp*sp),R1=a*(1-e2)/Math.pow(1-e2*sp*sp,1.5),D=(E-E0)/(N1*k0);
  const lat=p1-(N1*Math.tan(p1)/R1)*(D*D/2-(5+3*T1+10*C1-4*C1*C1-9*ep2)*D**4/24+(61+90*T1+298*C1+45*T1*T1-252*ep2-3*C1*C1)*D**6/720);
  const lon=rad(lon0)+(D-(1+2*T1+C1)*D**3/6+(5-2*C1+28*T1-3*C1*C1+8*ep2+24*T1*T1)*D**5/120)/cp;
  return[deg(lat),deg(lon)];
}

/* ---------- 經緯度 → TWD97 二度分帶（GRS80；WGS84 與 TWD97 差不到 1m，不另轉基準） ---------- */
function ll2tm(lat,lon,lon0){
  const a=6378137,f=1/298.257222101,k0=0.9999,E0=250000,e2=f*(2-f),ep2=e2/(1-e2);
  const p=rad(lat),l=rad(lon)-rad(lon0),sp=Math.sin(p),cp=Math.cos(p),tp=Math.tan(p);
  const N=a/Math.sqrt(1-e2*sp*sp),T=tp*tp,C=ep2*cp*cp,A=l*cp;
  const M=a*((1-e2/4-3*e2*e2/64-5*e2**3/256)*p-(3*e2/8+3*e2*e2/32+45*e2**3/1024)*Math.sin(2*p)+(15*e2*e2/256+45*e2**3/1024)*Math.sin(4*p)-(35*e2**3/3072)*Math.sin(6*p));
  const E=E0+k0*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep2)*A**5/120);
  const Nn=k0*(M+N*tp*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep2)*A**6/720));
  return[E,Nn];
}

/* ---------- 圖層 ---------- */
const layerOf=n=>st.layers.find(l=>l.name===n)||st.layers[0];
function curLayer(){return layerOf(st.cur);}
function ownColor(e){const L=layerOf(e.ly);return colorFor(aciHex(e.ci!=null?e.ci:L.ci));}
function ownLt(e){return e.lt||layerOf(e.ly).lt||'CONTINUOUS';}
const ownShown=e=>{const L=layerOf(e.ly);return!L||L.on!==false;};
const shown=e=>e.imp?!hidLy.has(e.ly):ownShown(e);

/* ---------- 視圖 ---------- */
const toS=p=>[p[0]*st.view.s+st.view.ox,-p[1]*st.view.s+st.view.oy];
const toW=q=>[(q[0]-st.view.ox)/st.view.s,-(q[1]-st.view.oy)/st.view.s];
const clampS=s=>Math.max(1e-4,Math.min(1e6,s));
function resize(){
  DPR=window.devicePixelRatio||1;const r=cv.getBoundingClientRect();
  const nW=r.width,nH=r.height;
  // 下方鍵盤／面板出現或收起時，畫面不動（上緣固定）；只有游標會被蓋住時才往上挪剛好看得到
  // 寬度改變（轉向）時維持中心
  if(st.view&&W&&H){st.view.ox+=(nW-W)/2;
    if(Math.abs(nW-W)>1)st.view.oy+=(nH-H)/2;
    else if(nH<H&&cur){const y=-cur.p[1]*st.view.s+st.view.oy,lim=nH-60;if(y>lim)st.view.oy-=y-lim;}}
  W=nW;H=nH;{/* 2026-12-24 使用者：區域檢查、勾選確認切換時畫面一直閃——上方列高度一變畫布就被清空，大圖重畫要一下才出來。
    大小沒變就不重設（重設 width 會清空）；有變就先把舊畫面貼回去，等新的一張畫好 */
    const nw=Math.round(W*DPR),nh=Math.round(H*DPR);if(cv.width!==nw||cv.height!==nh){let tmp=null;try{if(cv.width&&cv.height){tmp=document.createElement('canvas');tmp.width=cv.width;tmp.height=cv.height;tmp.getContext('2d').drawImage(cv,0,0);}}catch(_){tmp=null;}
      cv.width=nw;cv.height=nh;if(tmp)try{cv.getContext('2d').drawImage(tmp,0,0);}catch(_){}}}
  if(!st.view)st.view={s:20,ox:W/2,oy:H/2};
  schedule();
}
function zoomFit(){
  if(nativeOn&&nFit){const b=nFit,bw=Math.max(b[2]-b[0],1e-6),bh=Math.max(b[3]-b[1],1e-6),s=clampS(Math.min(W/bw,H/bh)*0.9);st.view={s,ox:W/2-(b[0]+b[2])/2*s,oy:H/2+(b[1]+b[3])/2*s};schedule();saveSettings();return;}
  const all=st.ents.concat(imp.filter(shown));
  if(!all.length){st.view={s:20,ox:W/2,oy:H/2};schedule();return;}
  const bx=all.map(e=>e.bb||entBox(e)).filter(q=>q.every(isFinite));
  let use=bx;
  if(bx.length>=20){
    const qs=(arr,f)=>{const a=arr.slice().sort((x,y)=>x-y);return a[Math.floor(f*(a.length-1))];};
    const cx=bx.map(q=>(q[0]+q[2])/2),cy=bx.map(q=>(q[1]+q[3])/2);
    const x0=qs(cx,.1),x1=qs(cx,.9),y0=qs(cy,.1),y1=qs(cy,.9),sp=Math.max(x1-x0,y1-y0,1e-6)*2;
    use=bx.filter((q,i)=>cx[i]>=x0-sp&&cx[i]<=x1+sp&&cy[i]>=y0-sp&&cy[i]<=y1+sp);
  }
  let b=[Infinity,Infinity,-Infinity,-Infinity];
  for(const q of use)b=[Math.min(b[0],q[0]),Math.min(b[1],q[1]),Math.max(b[2],q[2]),Math.max(b[3],q[3])];
  if(!isFinite(b[0])){st.view={s:20,ox:W/2,oy:H/2};schedule();return;}
  const bw=Math.max(b[2]-b[0],1e-6),bh=Math.max(b[3]-b[1],1e-6),s=clampS(Math.min(W/bw,H/bh)*0.9);
  st.view={s,ox:W/2-(b[0]+b[2])/2*s,oy:H/2+(b[1]+b[3])/2*s};schedule();saveSettings();
}

/* ---------- 鎖點與游標 ---------- */
// 鎖點、點選只看游標附近的物件（大圖時用格網索引，不用逐一檢查全部）
// 只顯示、不能點也不能鎖點的底圖圖層（2026-11-20：圖號畫圖時一直被點到）
const VIEW_ONLY_LY=/^a?圖號$/;const pickable=e=>shown(e)&&!VIEW_ONLY_LY.test(e.ly||'');
function* snapEnts(w,tol){for(const e of st.ents)if(ownShown(e))yield e;const L=w?queryImp(w[0]-tol,w[1]-tol,w[0]+tol,w[1]+tol):imp;for(const e of L)if(pickable(e))yield e;
  if(w)for(const e of nativeNear(w[0]-tol,w[1]-tol,w[0]+tol,w[1]+tol,600))if(pickable(e))yield e;}
/* 電腦版（/pc/，window.CAD_PC）用滑鼠，抓的範圍比手指小；手機版維持原本的 18、22 像素 */
const PICK_PX=window.CAD_PC?9:18/* 要大於 8：文字框裡的距離固定算 8 像素，等於就點不到字 */,SNAP_PX=window.CAD_PC?12:22;
function snapAt(w,base){
  if(st.snap){const s=findSnap(w,SNAP_PX/st.view.s,base);if(s)return{p:s.p.slice(),snap:s};}
  if(st.ortho&&base){const dx=w[0]-base[0],dy=w[1]-base[1];return{p:Math.abs(dx)>=Math.abs(dy)?[w[0],base[1]]:[base[0],w[1]],snap:null};}
  return{p:w.slice(),snap:null};
}
function cmdBase(){return cmd&&cmd.base?cmd.base():null;}
function setCursorRaw(w){const r=snapAt(w,cmdBase());extTouch(r.snap);cur={raw:w.slice(),p:r.p,snap:r.snap};if(cmd&&cmd.cons){const q=cmd.cons(cur.p);if(q)cur.p=q;}if(!(cmd&&cmd.geo&&cmd.live))kp.unlockAll();/* 支距：打好距離再點要量的那一側，距離要留著 */refreshCmd();}
/* 反向垂足（2026-11-23）：從邊上一點開始畫，下一點只能沿著跟那條邊垂直的方向。perCands＝那一點所在的邊（轉角有兩條，按「垂直」輪流換） */
function perCands(b){const tol=Math.max(4/st.view.s,1e-3),A=[];const add=a=>{if(a!=null&&!A.some(x=>Math.abs(Math.sin(x-a))<0.02))A.push(a);};
  for(const e of snapEnts(b,tol)){if(!near(e,b,tol)||hitDist(e,b)>tol)continue;
    if((e.t==='pline'||e.t==='ink')&&e.pts){const P=e.pts,n=P.length,m=e.closed?n:n-1;for(let i=0;i<m;i++){const p0=P[i],p1=P[(i+1)%n];if(dist(closestOnSeg(b,p0,p1),b)<=tol)add(Math.atan2(p1[1]-p0[1],p1[0]-p0[0]));}}// 多段線轉角：兩段都算
    else add(lineAngleAt(e,b));}return A;}
function perMix(o){// 給直線、多段線用：this.per＝{b,n,i,A}
  o.cons=function(p){const P=this.per;if(!P)return null;const t=(p[0]-P.b[0])*P.n[0]+(p[1]-P.b[1])*P.n[1];return[P.b[0]+P.n[0]*t,P.b[1]+P.n[1]*t];};
  o.perBtn=function(){if(!this.pts.length)return[];return[{t:this.per?(this.per.A.length>1?'垂直 '+(this.per.i+1)+'/'+this.per.A.length:'垂直中'):'垂直',c:'mode'+(this.per?' on':''),f:()=>{
    const b=this.pts[this.pts.length-1];if(this.per&&this.per.i<this.per.A.length-1){this.per.i++;}else if(this.per){this.per=null;refreshCmd();return;}
    else{const A=perCands(b);if(!A.length){toast('這一點不在任何線上，找不到要垂直的邊',3000);return;}this.per={b:b.slice(),A,i:0};}
    const a=this.per.A[this.per.i]+Math.PI/2;this.per.n=[Math.cos(a),Math.sin(a)];if(cur){const q=this.cons(cur.p);if(q)cur.p=q;}refreshCmd();}}];};
  o.perDraw=function(){const P=this.per;if(!P||!P.n)return;const L=4000/st.view.s,a=toS([P.b[0]-P.n[0]*L,P.b[1]-P.n[1]*L]),c=toS([P.b[0]+P.n[0]*L,P.b[1]+P.n[1]*L]);
    ctx.save();ctx.setLineDash([6,6]);ctx.strokeStyle='rgba(255,200,60,.7)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(c[0],c[1]);ctx.stroke();ctx.restore();};
  return o;}
// 疊在一起的線（2026-11-23）：同一個位置再點一下＝換選下一條（像 CAD 的循環選取）
let pickCyc=null;// {sp,list,i}
function pickCands(w,filter){const tol=PICK_PX/st.view.s,O=[],B=[];
  for(const e of snapEnts(w,tol)){if(filter&&!filter(e))continue;if(!near(e,w,tol))continue;let d=hitDist(e,w);if(e.t==='text')d=Math.max(d,8/st.view.s);if(d>tol)continue;(e.imp?B:O).push([d,e]);}
  O.sort((a,b)=>a[0]-b[0]);B.sort((a,b)=>a[0]-b[0]);const first=pickEnt(w,filter),L=[];if(first)L.push(first);
  for(const[,e]of O.concat(B))if(!L.includes(e)&&!(e.og&&L.some(x=>x.og===e.og))&&!(e.imp&&e.g&&L.some(x=>x.imp&&x.g===e.g)))L.push(e);return L;}
function pickCycle(sp,w,filter,cur0){// 回傳 [要選的, 要取消的]；不是循環就回傳 null
  const C=pickCands(w,filter);if(C.length<2||!pickCyc||dist(pickCyc.sp,sp)>12||!cur0||!C.includes(cur0)){pickCyc={sp,i:0};return null;}
  const i=(C.indexOf(cur0)+1)%C.length;pickCyc={sp,i};toast(`這裡疊了 ${C.length} 個，換第 ${i+1} 個`,1500);return[C[i],cur0];}
function pickEnt(w,filter){
  const tol=PICK_PX/st.view.s;let bi=null,bd=tol,oi=null,od=tol;
  // 文字框內不算 0：點到框裡時，8 像素內有線就選線（大字如圖號才不會擋住下面的線）
  const own=[];for(const e of snapEnts(w,tol)){if(filter&&!filter(e))continue;if(!near(e,w,tol))continue;let d=hitDist(e,w);if(e.t==='text')d=Math.max(d,8/st.view.s);
    if(e.imp){if(d<bd){bd=d;bi=e;}}else{own.push([d,e]);if(d<od){od=d;oi=e;}}}
  // 自己畫的線之間：距離差不多（6 像素內）時，後畫的在上面，先選它（2026-11-23）
  if(oi){let top=-1;for(const[d,e]of own)if(d<=od+6/st.view.s){const i=st.ents.indexOf(e);if(i>top){top=i;oi=e;}}}
  // 自己畫的線在最上層（2026-11-20）：和底圖重疊時，自己的線只要不比底圖遠 6 像素以上就選自己的
  if(oi&&od<=bd+6/st.view.s)return oi;
  if(bi||oi)return bi||oi;
  // 粗多段線：旁邊沒有別的線時，點在色帶裡就算
  for(let i=st.ents.length-1;i>=0;i--){const e=st.ents[i];if(isWide(e)&&ownShown(e)&&(!filter||filter(e))&&hitDist(e,w)<=e.w/2)return e;}
  return null;
}

/* ---------- 復原與儲存 ---------- */
/* 復原連圖層一起記（2026-12-24 使用者：原座標貼上會順便加圖層，復原只退物件、圖層留著） */
const undoPack=()=>JSON.stringify({e:st.ents,l:st.layers,c:st.cur});
function undoApply(t){const o=JSON.parse(t);if(Array.isArray(o)){st.ents=o;return;}st.ents=o.e||[];if(o.l&&o.l.length){st.layers=o.l;st.cur=st.layers.some(l=>l.name===o.c)?o.c:st.layers[0].name;saveSettings();}}
function snapshot(){undoS.push(undoPack());if(undoS.length>200)undoS.shift();redoS=[];}
function doUndo(){if(cmd&&(cmd.geo?cmd.st:cmd.pts&&cmd.pts.length)){cmdUndoPt();return;}if(!undoS.length)return;redoS.push(undoPack());undoApply(undoS.pop());selE=null;selSet.clear();saveDraw();updateUI();schedule();}
function doRedo(){if(!redoS.length)return;undoS.push(undoPack());undoApply(redoS.pop());selE=null;selSet.clear();saveDraw();updateUI();schedule();}
function addEnt(e){e.ly=e.ly||st.cur;st.ents.push(e);}
/* 粗多段線（使用者 2026-12-27：圈範圍用，繪製前先輸入整體寬度，寬度不設上限，像 donut；取代 1.2.6 的「線粗」設定）：
   t:'pline' 加 w＝寬度（公尺，跟著圖縮放），畫面上最細 3 像素；一律實線、墊在底圖最下層（App 要有 CadNative.setWide 的 APK，沒有就先畫在底圖上面）。
   DXF 用聚合線寬度（群碼 40／41），排在最前面。1.2.6 畫的 e.lw（螢幕像素）照樣顯示，不再產生新的 */
const isWide=e=>!e.imp&&e.t==='pline'&&e.w>0;
let saveT=0,saveDT=0;
function saveSettings(){clearTimeout(saveT);saveT=setTimeout(saveSetNow,250);}
function saveSetNow(){clearTimeout(saveT);saveT=0;const o=Object.assign({},st);delete o.ents;DS.lsSet('simplecad.v2',JSON.stringify(o),'設定');DS.lsSet('simplecad.lts',JSON.stringify(lts.filter(l=>l.src)),'線型');}
let drawReady=false;// 存檔的資料庫準備好以前不存
function saveDraw(){try{leaderSync();}catch(_){}clearTimeout(saveDT);saveDT=setTimeout(saveDrawNow,200);}
/** 換圖以前先把那張圖存著的東西讀進來（畫的、勾選、區域檢查的確認）；讀好才換，換的時候一次換完 */
function openKey(key,name){return DS.load(['draw:'+key,'tick:'+key,'qd:'+key].concat(name?['ok:'+name]:[]));}
/** 存著的 JSON 陣列；讀不出來就鎖住不准存，把原始內容收好再說（絕對不能當成沒畫過） */
function dsArr(k){const v=DS.get(k);if(v==null)return[];try{const a=JSON.parse(v);if(Array.isArray(a))return a;}catch(_){}
  DS.lock(k);setTimeout(()=>dsRecover(k),50);return[];}
const dsBusy=new Set();
async function dsRecover(k){if(dsBusy.has(k))return;dsBusy.add(k);const isDraw=k.startsWith('draw:'),nm=isDraw?'你畫的東西':k.startsWith('tick:')?'勾選確認':k.startsWith('qd:')?'分幅完成':'區域檢查的確認';
  try{const b=await DS.quarantine(k);let use=false;
    if(b)use=confirm(`這張圖存的「${nm}」讀不出來。原始資料已經另外收好，沒有蓋掉。\n\n有一份自動備份（${dsTime(b.t)}，${b.n} 個），要用它嗎？`);
    else alert(`這張圖存的「${nm}」讀不出來，也沒有自動備份。\n\n原始資料已經另外收好，沒有蓋掉，可以從「檔案 → 匯出全部備份」帶出來。`);
    if(use){if(isDraw&&k==='draw:'+drawKey){const mine=st.ents;st.ents=JSON.parse(b.v).concat(mine);for(const e of st.ents)delete e.bb;}
      DS.set(k,isDraw&&k==='draw:'+drawKey?JSON.stringify(st.ents):b.v);if(k==='tick:'+drawKey){tickFor=null;if(tickOn)tickBuild();}if(k==='ok:'+impName)okApply();if(k==='qd:'+drawKey){qFor=null;qRefresh();}}
    else DS.set(k,isDraw&&k==='draw:'+drawKey?JSON.stringify(st.ents):'[]');// 原始內容已經收好、比對過，才從空的開始；不然每次開都會再問
    schedule();
  }catch(e){DS.lock(k);alert(`這張圖存的「${nm}」讀不出來，原始資料也沒辦法另外收好（${e.message||e}）。\n\n為了不蓋掉它，這張圖現在不能存。請先匯出你剛畫的，再關掉 App 重開。`);}
  finally{dsBusy.delete(k);}}
function loadDraw(key){if(qPick)qEnd();qFor=null;drawKey=key;st.ents=dsArr('draw:'+key);for(const e of st.ents)delete e.bb;undoS=[];redoS=[];selE=null;selSet.clear();
  // 修 v0.9.47～0.9.63 的錯：複製／插入底圖的東西沒轉成自己的線（還帶底圖記號，畫面上看不到），開圖時轉回來
  let fx=0;for(const e of st.ents)if(e.imp){delete e.imp;delete e.g;delete e.c;delete e._sg;delete e.rc;e.ly=st.cur;if(e.lt==='BYLAYER'||e.lt==='BYBLOCK')delete e.lt;fx++;}
  if(fx){saveDraw();setTimeout(()=>toast(`修正了 ${fx} 個之前複製／插入後看不到的物件，放在「${st.cur}」圖層`,5000),800);}}

/* ---------- 數字鍵盤 ---------- */
/** 角度的字（四位小數）：359.99999 四捨五入會變 360，要寫 0 */
function angTxt(r){const t=normA(deg(r)).toFixed(4).replace(/\.?0+$/,'');return t==='360'?'0':t;}
const kp={
  mode:'la',act:null,vals:{},lock:{},shown:false,hidden:false,
  fields(){return this.mode==='la'?[['L','長度'],['A','角度']]:this.mode==='xy'?[['X','X 坐標'],['Y','Y 坐標']]:this.mode==='d'?[['D','距離']]:this.mode==='k'?[['K','比例']]:[['A','角度']];},
  unlockAll(){this.lock={};this.vals={};this.ref=null;this.cur0=null;this.fresh=null;},
  // AC（2026-11-25）：一次清掉所有欄位，回到跟著游標；游標回到打數字之前的位置
  clearAll(){const c0=this.cur0;if(Object.keys(this.lock).length)cur=c0?c0:(cur&&cur.typed?null:cur);this.unlockAll();this.act=this.fields()[0][0];this.render();refreshCmd();schedule();},
  keep0(){if(!Object.keys(this.lock).length&&!this.cur0)this.cur0=cur&&!cur.typed?{raw:cur.raw.slice(),p:cur.p.slice(),snap:cur.snap,idle:cur.idle}:null;},
  setMode(m){this.mode=m;this.unlockAll();this.act=this.fields()[0][0];this.render();},
  show(m){this.shown=true;if(m)this.setMode(m);$('keypad').style.display=this.hidden?'none':'block';this.render();},
  hide(){this.shown=false;$('keypad').style.display='none';},
  cur(k){
    if(this.lock[k])return this.vals[k];
    const b=cmdBase(),p=cur&&cur.p;
    if(k==='X')return p?fmt(p[0]):'';if(k==='Y')return p?fmt(p[1]):'';
    if(k==='D')return this.vals.D||'';
    if(!p||!b)return'';
    if(k==='L')return fmt(dist(b,p));
    if(k==='A'&&this.ref!=null)return angTxt(this.ref);
    if(k==='A')return dist(b,p)>1e-12?angTxt(Math.atan2(p[1]-b[1],p[0]-b[0])):'0';
  },
  render(){
    if(!this.shown)return;
    $('kfields').innerHTML='';
    for(const[k,n]of this.fields()){
      const d=document.createElement('div');d.className='kf';
      d.innerHTML=`<label>${n}</label><div class="${this.act===k?'act':''} ${this.lock[k]?'lock':''}">${this.lock[k]&&this.vals[k]===''?'<span class="kcar">▏</span>':(this.cur(k)||'')}</div>`;
      // 點已選中、還在跟著游標的欄位＝清空開始打（2026-11-20）
      d.onclick=()=>{if(this.act===k&&!this.lock[k]&&this.cur(k)){this.clearFor(k);return;}this.act=k;this.render();};$('kfields').appendChild(d);
    }
    {const mb=$('kmode');if(mb){const can=this.mode==='la'||this.mode==='xy';mb.textContent=this.mode==='la'?'座標':this.mode==='xy'?'長度':'';mb.disabled=!can;}}
    const hb=document.createElement('button');hb.id='kswap';hb.textContent='⌄';hb.title='收起鍵盤';hb.onclick=()=>{this.hidden=true;$('keypad').style.display='none';updateCmdBar();};$('kfields').appendChild(hb);
  },
  key(c){
    if(c==='AC'){this.clearAll();return;}// AC 不能觸發「自動當第一點」
    // 長度模式還沒有第一點：游標已經放好就自動當第一點（中心、基準點），打的數字＝長度／半徑（2026-11-23）
    if(this.mode==='la'&&!cmdBase()&&cmd&&cmd.kind==='points'){if(!cur){toast('先在圖上點一下位置',2000);return;}commitPoint();if(!cmdBase())return;this.setMode('la');}
    if(this.mode==='xy'&&cmd&&cmd.geo&&/[\d.]/.test(c)&&!Object.keys(this.lock).length&&cmd.autoPt()){commitPoint();if(this.mode!=='d')return;}
    const k=this.act;if(!k)return;
    this.keep0();
    let v=this.lock[k]?this.vals[k]:'';
    if(this.fresh===k){this.fresh=null;if(c!=='⌫'&&c!=='-')v='';}// 預填的值（上次的偏移距離）：直接打數字＝換掉，不接在後面
    // ⌫（2026-11-20）：欄位是跟著游標的數字時，按 ⌫ 先清空讓你打；已經空了再按 ⌫ 才回到跟著游標
    if(c==='⌫'){if(!this.lock[k]){this.clearFor(k);return;}if(this.vals[k]===''){delete this.lock[k];delete this.vals[k];this.apply();return;}v=this.vals[k].slice(0,-1);}
    else if(c==='-'){v=v.startsWith('-')?v.slice(1):'-'+v;}
    else if(c==='.'){if(!v.includes('.'))v=(v===''||v==='-'?v+'0':v)+'.';}
    else v+=c;
    this.setRef();
    this.vals[k]=v;this.lock[k]=true;this.apply();
  },
  toggleMode(){if(this.mode==='la')this.setMode('xy');else if(this.mode==='xy'){this.setMode('la');if(cmd&&cmd.kind==='points'&&cmd.keypad==='la')kp.keepXY=false;}refreshCmd();},
  setRef(){if(this.ref==null){const b=cmdBase();this.ref=(b&&cur&&dist(b,cur.p)>1e-12)?Math.atan2(cur.p[1]-b[1],cur.p[0]-b[0]):0;}},
  clearFor(k){this.fresh=null;this.keep0();this.setRef();this.act=k;this.vals[k]='';this.lock[k]=true;this.apply();},
  num(k){const v=parseFloat(this.vals[k]);return this.lock[k]&&isFinite(v)?v:null;},
  apply(){
    if(this.mode==='d'){this.render();refreshCmd();return;}
    const b=cmdBase();let p=cur?cur.p.slice():(b?b.slice():null);
    if(this.mode==='xy'){const x=this.num('X'),y=this.num('Y');if(!p)p=[x||0,y||0];if(x!=null)p[0]=x;if(y!=null)p[1]=y;}
    else if(b){const L=this.num('L'),A=this.num('A');let ang=A!=null?rad(A):(this.ref!=null?this.ref:(p&&dist(b,p)>1e-12?Math.atan2(p[1]-b[1],p[0]-b[0]):0));
      let len=L!=null?L:(p?dist(b,p):0);if(L==null&&A!=null&&p){len=(p[0]-b[0])*Math.cos(ang)+(p[1]-b[1])*Math.sin(ang);}
      p=[b[0]+len*Math.cos(ang),b[1]+len*Math.sin(ang)];}
    else if(this.mode==='a'){this.render();refreshCmd();return;}
    if(p){cur={raw:p.slice(),p,snap:null,typed:true};}
    this.render();refreshCmd();schedule();
  }
};
(function buildKeys(){
  const keys=['7','8','9','MODE','4','5','6','⌫','1','2','3','✗','0','-','.','✓'];// 2026-11-23：拿掉＋，右上改成「座標／長度」切換
  for(const k of keys){const b=document.createElement('button');b.textContent=k;if(k==='✗')b.className='x';if(k==='✓')b.className='ok';
    if(k==='MODE'){b.id='kmode';b.className='md';b.onclick=()=>kp.toggleMode();$('kkeys').appendChild(b);continue;}
    if(k==='⌫'){// 長按 ⌫＝AC，一次清掉所有欄位（2026-11-25）
      let t=0,lp=false;const stop=()=>{clearTimeout(t);t=0;};
      b.addEventListener('pointerdown',()=>{lp=false;stop();t=setTimeout(()=>{t=0;lp=true;kp.key('AC');try{navigator.vibrate&&navigator.vibrate(30);}catch(_){}toast('已清掉所有欄位',1200);},500);});
      for(const ev of['pointerup','pointercancel','pointerleave'])b.addEventListener(ev,stop);
      b.addEventListener('contextmenu',e=>e.preventDefault());
      b.onclick=()=>{if(lp){lp=false;return;}kp.key('⌫');};$('kkeys').appendChild(b);continue;}
    b.onclick=()=>{if(k==='✗')cancelCmd();else if(k==='✓')cmdOk();else kp.key(k);};$('kkeys').appendChild(b);}
})();

/* ---------- 指令系統 ---------- */
// 狀態列（2026-11-25）：字太多被切掉時右邊出現 ▾，點文字或 ▾ 展開全部（再點收起）；字體大小在設定裡改
let hintFull=false;
function hintMoreUpd(){const t=$('hintT'),m=$('hintMore');requestAnimationFrame(()=>{const over=t.scrollHeight>t.clientHeight+1;m.style.display=over||hintFull?'block':'none';m.textContent=hintFull?'▴':'▾';});}
function hintToggle(){if(!hintFull&&$('hintT').scrollHeight<=$('hintT').clientHeight+1)return;hintFull=!hintFull;$('hintT').classList.toggle('full',hintFull);hintMoreUpd();}
function applyHfs(){document.documentElement.style.setProperty('--hfs',(st.hfs>0?st.hfs:13)+'px');}
function setHint(t,info,btn){$('hintT').textContent=t||'';$('hintT').className=(info==='big'?'info big':info?'info':'')+(hintFull?' full':'');hintMoreUpd();const b=$('hintBtn');if(btn){b.style.display='block';b.textContent=btn.t;b.onclick=btn.f;}else b.style.display='none';}
function refreshCmd(){if(cmd&&cmd.hint)setHint(...[].concat(cmd.hint()));kp.render();updateCmdBar();schedule();}
function startCmd(c){if(qPick)qEnd();
  if(cmd&&cmd.cleanup)cmd.cleanup();
  // 先選後按指令：選物件那一步直接用先選的（修剪、延伸要依序點邊界，不套用）
  const pre=!cmd&&selSet.size&&c.kind==='select'&&!/^(trim|extend)$/.test(c.name)?[...selSet]:null;if(!cmd)selSet.clear();
  let skip=0;if(pre){for(const e of pre){if(c.filter&&!c.filter(e)){skip++;continue;}selSet.add(e);}}
  boxArm=false;mkBoxArm=false;cmd=c;cur=null;selE=null;extAcq=[];kp.unlockAll();kp.hidden=false;kp.keepXY=false;eraser=false;
  if(c.keypad)kp.show(c.keypad);else kp.hide();
  closePanel();if(c.init)c.init();
  $('penbar').style.display=c.kind==='pen'?'flex':'none';if(c.kind==='pen')buildPenBar();
  refreshCmd();updateUI();
  if(pre){if(skip)toast(`略過底圖或不適用的 ${skip} 個`,2000);if(selSet.size&&cmd===c)c.ok();}
}
function endCmd(){if(cmd&&cmd.cleanup)cmd.cleanup();cmd=null;extAcq=[];cur=null;selSet.clear();kp.hide();$('penbar').style.display='none';$('penW').style.display='none';setHint(baseHintText());updateUI();schedule();}
function cancelCmd(){if(cmd&&cmd.cancel&&cmd.cancel()===false){refreshCmd();return;}endCmd();}
function cmdPlus(){if(!cmd)return;if(cmd.kind==='points'){if(cur)commitPoint();}else if(cmd.plus)cmd.plus();}
function cmdOk(){if(!cmd)return;if(cmd.kind==='points'&&cur&&cur.typed&&Object.keys(kp.lock).length&&!cmd.live){const last=cmdBase();if(!last||dist(last,cur.p)>1e-9){commitPoint();return;}}// 有打數字：✓＝放這一點、繼續（取代原本的＋）
  if(cmd.kind==='points'&&cur&&!cur.idle&&!cmd.live){const last=cmdBase();if(!last||dist(last,cur.p)>1e-9){const g=cmd.geo;commitPoint();if(g)return;/* 交會、支距：放好已知點就等輸入距離 */}}if(cmd&&cmd.ok)cmd.ok();refreshCmd();}
function commitPoint(){if(!cmd||!cur)return;const p=cur.p.slice();kp.unlockAll();extAcq=[];
  cmd.onPoint(p);if(cmd&&cmd.kind==='points'&&cmd.keypad==='la'&&cmdBase()&&kp.mode==='xy'&&!kp.keepXY)kp.setMode('la');kp.keepXY=false;refreshCmd();}
/* 手機放點（使用者 2026-12-31 影片：不知道為什麼多一個點）：點一下＝放下上一個游標、游標移到新位置。
   idle＝游標停在剛放好的點上、還沒移動：再點別處只移游標、按 ✓ 也不會多放。兩種情況會變成 idle：
   ①點在游標旁邊（CONF_PX 內）＝確定這一點 ②按 ↶：先收掉還沒放下的游標（通常就是點錯的那個），再按才退掉前一點 */
const CONF_PX=16;
function idleAt(p){cur=p?{raw:p.slice(),p:p.slice(),snap:null,idle:true}:null;kp.unlockAll();refreshCmd();schedule();}
function cmdUndoPt(){if(cmd&&cmd.geo){cmd.back();return;}if(!cmd||!cmd.pts||!cmd.pts.length)return;const P=cmd.pts,ph=!window.CAD_PC&&cmd.kind==='points'&&!cmd.live;
  if(ph&&cur&&!cur.idle&&dist(cur.p,P[P.length-1])>1e-9){idleAt(P[P.length-1]);return;}
  P.pop();if(cmd.onUndoPt)cmd.onUndoPt();if(ph)idleAt(P[P.length-1]);else refreshCmd();}
function tapPoint(w,sp){
  if(cur&&cur.idle){if(dist(toS(cur.p),sp)>=CONF_PX)setCursorRaw(w);return;}
  if(cur&&dist(toS(cur.p),sp)<CONF_PX){const s=snapAt(w,cmdBase()).snap;// 旁邊剛好是另一個端點、交點：那是要點它，不是確定
    if(!s||['nea','ext','per'].includes(s.kind)||dist(toS(s.p),toS(cur.p))<3){const c=cmd,k=cur,p=cur.p.slice();commitPoint();if(cmd===c&&cmd.kind==='points'&&cur===k)idleAt(p);return;}}
  if(cur){commitPoint();if(!cmd||cmd.kind!=='points')return;}
  setCursorRaw(w);}
/** 點到底圖圖塊裡的一段線：整個圖塊一起亮、顯示插入點（像 CAD） */
let selGrpKey=null,selGrp=null,selIns=null,selE0=null,gripHit0=null;
function selBlock(){
  // 自己複製過來的圖塊（og 綁一組）也當圖塊顯示（2026-11-23）
  if(selE&&!selE.imp&&selE.og){if(selGrpKey!==selE){selGrpKey=selE;selGrp=st.ents.filter(x=>x.og===selE.og);selIns=selE.gi||selGrp.find(x=>x.gi)?.gi||null;}return selGrp;}
  if(!selE||!selE.imp||!selE.g){selGrpKey=null;selGrp=null;selIns=null;return null;}
  if(selGrpKey!==selE){selGrpKey=selE;selGrp=groupOf(selE);selIns=selE.gi||selGrp.find(x=>x.gi)?.gi||null;
    if(!selIns&&nativeOn){try{selIns=JSON.parse(CadNative.groupIns(selE.g));}catch(_){selIns=null;}}}
  return selGrp;}
function baseHintText(){if(tickOn&&!selE)return tickHint();if(selE&&selBlock()&&selGrp.length>1){const ly=`［${selE.ly}］`,nm=selE.gn||(selGrp.find(x=>x.gn)||{}).gn||(selGrp.find(x=>x.gb&&x.gb.n)||{gb:{}}).gb.n;
    return`${ly}圖塊${nm?'「'+nm+'」':''}（${selGrp.length} 個物件）`+(selIns?`　插入點 X ${fmt(selIns[0])}　Y ${fmt(selIns[1])}`:'');}
  return selE?entInfo(selE):'單指拖曳平移、雙指縮放；點物件看資訊。下方選工具開始畫。';}
/* 指令的按鈕（2026-12-27 使用者：上面的功能鍵整合到下面的鍵盤）：全部放在鍵盤上面那一排，圖上面那條拿掉了。
   鍵盤開著時 ✗ ✓ 只有鍵盤右下角那組；鍵盤收起來、或指令沒有鍵盤時，✗ ✓ 固定在這一排右邊 */
function updateCmdBar(){
  const H=$('hint'),row=$('hintRow'),ok=$('hintOk'),x0=row.scrollLeft,on=!!cmd&&cmd.kind!=='pen';row.innerHTML='';ok.innerHTML='';
  H.classList.toggle('rowmode',on);H.classList.toggle('nohint',on&&!!cmd.rowHint&&!cmd.rowHint());hintMoreUpd();if(!on)return;
  const add=(box,t,f,cls,dis)=>{const b=document.createElement('button');b.textContent=t;if(cls)b.className=cls;b.disabled=!!dis;b.onclick=f;box.appendChild(b);};
  const kpOn=kp.shown&&!kp.hidden;row.classList.toggle('wrap',!cmd.keypad);
  if(cmd.keypad&&!kpOn)add(row,'⌨',()=>{if(tab)closePanel();kp.hidden=false;kp.show();updateCmdBar();});
  if(cmd.geo)add(row,'↶',cmdUndoPt,'',!cmd.st);
  else if(cmd.kind==='points'&&!cmd.live&&!cmd.rowHint&&cmd.keypad)add(row,'↶',cmdUndoPt,'',!(cmd.pts&&cmd.pts.length));// 一直留著（沒點時變淡），按鈕才不會跳來跳去
  else if(cmd.pts&&cmd.pts.length)add(row,'↶',cmdUndoPt);
  if(cmd.extraBtns)for(const x of cmd.extraBtns())add(row,x.t,x.f,x.c,x.d);
  if(cmd.kind==='points'&&GEO_OK.test(cmd.name||'')&&!cmd.geo){add(row,'交會',()=>geoStart('x'),'mode');add(row,'支距',()=>geoStart('o'),'mode');}
  if(!kpOn){add(ok,'✗',cancelCmd);add(ok,'✓',cmdOk,'ok');}
  row.scrollLeft=x0;
}

/* ---------- 交會、支距取點（2026-12-03）：在要點一點的指令裡用，算出來的點交給原本的指令；自動留量距標註（C 單箭頭；支距的支距段用 A 兩端箭頭）
   交會：點已知點 1 → 輸入距離 ✓ → 點已知點 2 → 輸入距離 ✓ → 兩個交點時點靠近的那個
   支距：點已知點 → 輸入距離 ✓ → 點基準線（線、聚合線、圓、弧）→ 圓和基準線的交點＝垂足（多個時點靠近的）→ 輸入支距、點要量的那一側（0＝就在線上）✓ */
const GEO_OK=/^(pline|line|ins|text|leader|circle|spline|polygon|arc)$/;
function geoCirLine(c,r,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],fx=a[0]-c[0],fy=a[1]-c[1],A=dx*dx+dy*dy,B=2*(fx*dx+fy*dy),C=fx*fx+fy*fy-r*r,D=B*B-4*A*C;if(A<1e-18||D<0)return[];
  const q=Math.sqrt(D),R=[];for(const t of[(-B-q)/(2*A),(-B+q)/(2*A)])if(t>=-1e-9&&t<=1+1e-9)R.push({p:[a[0]+t*dx,a[1]+t*dy],u:[dx/Math.sqrt(A),dy/Math.sqrt(A)]});return R;}
function geoCirCir(c1,r1,c2,r2){const d=dist(c1,c2);if(d<1e-12||d>r1+r2+1e-9||d<Math.abs(r1-r2)-1e-9)return[];const a=(r1*r1-r2*r2+d*d)/(2*d),h=Math.sqrt(Math.max(0,r1*r1-a*a)),ux=(c2[0]-c1[0])/d,uy=(c2[1]-c1[1])/d,m=[c1[0]+a*ux,c1[1]+a*uy];
  return h<1e-9?[m]:[[m[0]-uy*h,m[1]+ux*h],[m[0]+uy*h,m[1]-ux*h]];}
// 圓（已知點 c、距離 r）和基準線 e 的交點，各附基準線在那裡的方向 u
function geoOnBase(c,r,e){if(e.t==='line')return geoCirLine(c,r,e.a,e.b);
  if(e.t==='pline'||e.t==='ink'){const P=e.pts,R=[];for(let i=1;i<P.length;i++)R.push(...geoCirLine(c,r,P[i-1],P[i]));if(e.closed&&P.length>2)R.push(...geoCirLine(c,r,P[P.length-1],P[0]));return R;}
  if(e.t==='circle'||e.t==='arc'){return geoCirCir(c,r,e.o,e.r).filter(p=>{if(e.t!=='arc')return true;const a=normA(deg(Math.atan2(p[1]-e.o[1],p[0]-e.o[0]))),a0=normA(deg(e.a0)),a1=normA(deg(e.a1));return a0<=a1?a>=a0-1e-6&&a<=a1+1e-6:a>=a0-1e-6||a<=a1+1e-6;})
    .map(p=>{const t=Math.atan2(p[1]-e.o[1],p[0]-e.o[0]);return{p,u:[-Math.sin(t),Math.cos(t)]};});}
  return[];}
function geoStart(mode){const outer=cmd;if(!outer)return;const h=geoCmd(mode,outer);cmd=h;cur=null;kp.unlockAll();kp.setMode('xy');extAcq=[];refreshCmd();}
function geoCmd(mode,outer){const X=mode==='x';return pointsCmd({name:'geo',geo:true,keypad:'xy',st:0,K:[],D:[],cand:null,base:null,foot:null,live:false,
  base(){return null;},
  // 換步驟就把游標收掉（使用者 2026-12-31 影片：游標留在已知點 1，點第二個點時放下去的還是已知點 1，變成兩個同心圓「沒有交點」）
  stepDist(){this.live=true;cur=null;kp.setMode('d');kp.clearFor&&kp.clearFor('D');},
  stepPick(){this.live=false;cur=null;kp.setMode('xy');},
  /** 點已知點、基準線的時候，游標放好就直接打數字＝先放這一點，數字當距離（以前跑進 X 坐標，點就飛走） */
  autoPt(){return(this.st===0||this.st===2)&&!!cur&&!cur.typed&&!cur.idle;},
  /** ↶ 退一步：已知點退回來時游標留在那裡，可以拖著改 */
  back(){const s=this.st;if(!s)return;const pick=(n,p)=>{this.st=n;this.stepPick();if(p&&!window.CAD_PC)cur={raw:p.slice(),p:p.slice(),snap:null};},dst=n=>{this.st=n;this.D.pop();this.stepDist();};
    if(X){if(s===4){this.cand=null;dst(3);}else if(s===2)dst(1);else pick(s-1,this.K.pop());}
    else if(s===1)pick(0,this.K.pop());else if(s===2)dst(1);else{this.cand=this.foot=null;this.side=null;pick(2);}
    refreshCmd();schedule();},
  hint(){const s=this.st,nm=X?'交會':'支距';
    if(X)return[[`交會：點已知點 1（屋角等，可鎖點）`,`交會：輸入已知點 1 到目標的距離，按 ✓`,`交會：點已知點 2`,`交會：輸入已知點 2 到目標的距離，按 ✓`,`交會：有兩個交點，點要的那一個`][s],s===0||s===2?!!cur:false];
    return[[`支距：點已知點（屋角等，可鎖點）`,`支距：輸入已知點到基準線上那一點（垂足）的距離，按 ✓`,`支距：點基準線（路邊線等）`,`支距：交點不只一個，點要的那一個`,`支距：輸入支距（垂直量出去的距離，0＝就在線上），手指點要量的那一側，再按 ✓`][s],s===0||s===4?!!cur:false];},
  onPoint(p){const s=this.st;
    if(X){if(s===2&&dist(this.K[0],p)<1e-6){toast('這是已知點 1，請點另一個已知點');return;}if(s===0||s===2){this.K.push(p);this.st++;this.stepDist();return;}
      if(s===4){let b=this.cand[0];for(const c of this.cand)if(dist(c,p)<dist(b,p))b=c;this.done([b]);return;}toast('先輸入距離再按 ✓');return;}
    if(s===0){this.K.push(p);this.st=1;this.stepDist();return;}
    if(s===2){const e=pickEnt(p,x=>/^(line|pline|ink|circle|arc)$/.test(x.t));if(!e){toast('這裡沒有可以當基準線的線');return;}
      const R=geoOnBase(this.K[0],this.D[0],e);if(!R.length){toast(`半徑 ${fmt(this.D[0])} 的圓碰不到這條線`);return;}this.baseE=e;
      if(R.length===1){this.foot=R[0];this.st=4;this.stepDist();this.live=true;return;}this.cand=R;this.st=3;return;}
    if(s===3){let b=this.cand[0];for(const c of this.cand)if(dist(c.p,p)<dist(b.p,p))b=c;this.foot=b;this.cand=null;this.st=4;this.stepDist();return;}
    if(s===4){this.side=p;this.finishO();return;}},
  ok(){const s=this.st;const v=kp.num('D');if(this.autoPt()){commitPoint();return;}// 游標放好按 ✓＝就是這一點
    if(X&&(s===1||s===3)){if(!(v>0)){toast('距離要大於 0');return;}this.D.push(v);
      if(s===1){this.st=2;this.stepPick();return;}const R=geoCirCir(this.K[0],this.D[0],this.K[1],this.D[1]);if(!R.length){toast('兩個圓沒有交點：距離太短或太長');this.D.pop();kp.fresh='D';return;}
      if(R.length===1){this.done(R);return;}this.cand=R;this.st=4;this.stepPick();return;}
    if(!X&&s===1){if(!(v>0)){toast('距離要大於 0');return;}this.D.push(v);this.st=2;this.stepPick();return;}
    if(!X&&s===4){this.side=cur?cur.p:this.side;this.finishO();return;}},
  offPt(){const f=this.foot,v=kp.num('D')||0,u=f.u;let nx=-u[1],ny=u[0];const sd=this.side||(cur&&cur.p);if(sd&&(sd[0]-f.p[0])*nx+(sd[1]-f.p[1])*ny<0){nx=-nx;ny=-ny;}return[[f.p[0]+nx*v,f.p[1]+ny*v],v];},
  finishO(){const[P,v]=this.offPt();if(v<0){toast('支距不能是負的');return;}this.done([P],v);},
  done(R,v){const P=R[0],d=dimSet(),mk=(a,b,sty)=>addEnt({t:'dim',a:a.slice(),b:b.slice(),off:0,h:d.h,pr:d.pr,sty});snapshot();
    if(X){mk(this.K[0],P,'C');mk(this.K[1],P,'C');}else{mk(this.K[0],this.foot.p,'C');if(v>1e-9)mk(this.foot.p,P,'A');}saveDraw();
    cmd=outer;cur=null;kp.unlockAll();kp.setMode(outer.keypad||'la');toast(X?`交會點：E ${fmt(P[0])}　N ${fmt(P[1])}`:`支距點：E ${fmt(P[0])}　N ${fmt(P[1])}`,2500);outer.onPoint(P.slice());refreshCmd();schedule();},
  cancel(){cmd=outer;cur=null;kp.unlockAll();kp.setMode(outer.keypad||'la');refreshCmd();return false;},
  preview(){const s=st.view.s,dash=()=>{ctx.setLineDash([6,5]);},C=(c,r)=>{const q=toS(c);ctx.beginPath();ctx.arc(q[0],q[1],r*s,0,Math.PI*2);ctx.stroke();};
    ctx.save();ctx.strokeStyle='#ffcc00';ctx.lineWidth=1.5;dash();
    this.K.forEach((k,i)=>{const r=this.D[i]!=null?this.D[i]:(this.live&&this.st===(X?i*2+1:1)?kp.num('D'):null);if(r>0)C(k,r);});
    ctx.setLineDash([]);ctx.fillStyle='#ffcc00';for(const k of this.K){const q=toS(k);ctx.fillRect(q[0]-3,q[1]-3,6,6);}
    const pts=this.cand?this.cand.map(c=>c.p||c):[];for(const p of pts){const q=toS(p);ctx.beginPath();ctx.arc(q[0],q[1],7,0,Math.PI*2);ctx.stroke();}
    if(!X&&this.foot){const q=toS(this.foot.p);ctx.beginPath();ctx.arc(q[0],q[1],5,0,Math.PI*2);ctx.stroke();if(this.st===4){const[P]=this.offPt(),r=toS(P);ctx.beginPath();ctx.moveTo(q[0],q[1]);ctx.lineTo(r[0],r[1]);ctx.stroke();ctx.beginPath();ctx.arc(r[0],r[1],6,0,Math.PI*2);ctx.stroke();}}
    ctx.restore();}
});}

/* --- 點選類指令的共同骨架 --- */
function pointsCmd(o){return Object.assign({kind:'points',keypad:'la',pts:[],base(){return this.pts.length?this.pts[this.pts.length-1]:null;}},o);}

/* 多段線 */
function cmdPline(){return pointsCmd(perMix({name:'pline',
  init(){kp.setMode('la');},
  hint(){return this.pts.length?[`多段線：已 ${this.pts.length} 點。點下一點（拖曳微調），或輸入長度、角度（負值＝反方向）。✓ 完成`,!!cur]:[cur?'拖曳游標微調，再點下一點確定':'多段線：點擊第一點',!!cur];},
  onPoint(p){this.pts.push(p);this.per=null;},
  extraBtns(){return this.perBtn().concat(this.pts.length>=2?[{t:'閉合',f:()=>{this.closed=true;this.finish();}}]:[]);},
  ok(){this.finish();},
  finish(){if(this.pts.length>=2){snapshot();addEnt({t:'pline',pts:this.pts.map(p=>p.slice()),closed:!!this.closed});saveDraw();toast('已畫好多段線');}
    startCmd(cmdPline());},
  preview(){this.perDraw();previewPath(this.pts,cur&&cur.p,this.closed);}
}));}
/* 粗多段線、粗圓（donut）：從繪製點進來先問寬度，畫完接著畫不再問 */
function askWide(){const r=window.prompt('粗多段線寬度（公尺）',String(st.wideW||1));if(r==null)return false;const n=parseFloat(r);if(!(n>0)||!isFinite(n)){toast('寬度要大於 0');return false;}st.wideW=n;saveSettings();return true;}
function cmdWide(again){if(!again&&!askWide())return null;const C=!!st.wideC,mk=o=>Object.assign({t:'pline',lt:'CONTINUOUS',w:st.wideW},o);
  const ring=(o,p)=>{const r=dist(o,p);return r>1e-9?plBuild(mk({av:[[o[0]-r,o[1]],[o[0]+r,o[1]]],bu:[1,1],closed:true})):null;};
  const btns=c=>[{t:`寬 ${st.wideW}m`,c:'mode',f:()=>{if(askWide()){refreshCmd();schedule();}}},...modeBtns([['p','多段線'],['c','圓']],C?'c':'p',k=>{st.wideC=k==='c';saveSettings();startCmd(cmdWide(true));})];
  const ghost=e=>{if(!e)return;ctx.save();ctx.globalAlpha=.5;drawTemp(e);ctx.restore();};// 畫的時候半透明，才看得到下面的圖好點下一點
  if(C)return pointsCmd({name:'wide',init(){kp.setMode('la');},extraBtns(){return btns();},
    hint(){return this.pts.length?[`粗圓：${cur?'半徑 '+fmt(dist(this.pts[0],cur.p))+'　':''}點半徑上的一點，或輸入長度＝半徑`,true]:[`粗圓（寬 ${st.wideW}m）：點圓心`,!!cur];},
    onPoint(p){if(!this.pts.length){this.pts.push(p);return;}const e=ring(this.pts[0],p);if(e){snapshot();addEnt(e);saveDraw();}startCmd(cmdWide(true));},
    ok(){},preview(){if(this.pts.length&&cur){ghost(ring(this.pts[0],cur.p));previewPath(this.pts,cur.p,false,true);}}});
  return pointsCmd(perMix({name:'wide',init(){kp.setMode('la');},
    hint(){return this.pts.length?[`粗多段線：已 ${this.pts.length} 點，點下一點。✓ 完成`,!!cur]:[cur?'拖曳游標微調，再點下一點確定':`粗多段線（寬 ${st.wideW}m）：點擊第一點`,!!cur];},
    onPoint(p){const P=this.pts;if(!P.length||dist(P[P.length-1],p)>1e-9)P.push(p);this.per=null;},
    extraBtns(){return this.pts.length?[...(this.pts.length>=3?[{t:'閉合',f:()=>{this.closed=true;this.finish();}}]:[]),...this.perBtn(),btns()[0]]:btns();},
    ok(){this.finish();},
    finish(){if(this.pts.length>=2){snapshot();addEnt(mk({pts:this.pts.map(p=>p.slice()),closed:!!this.closed}));saveDraw();toast('已畫好粗多段線');}startCmd(cmdWide(true));},
    preview(){const P=this.pts.concat(cur?[cur.p]:[]);if(P.length>1)ghost(mk({pts:P,closed:false}));this.perDraw();previewPath(this.pts,cur&&cur.p,false,true);}
  }));}
/* 粗多段線交給原生畫在底圖下面：每個頂點 x,y,偏移方向x,y（單位＝半寬）,半寬,顏色 0xRRGGBB，三個一組。最細幾像素由原生依比例算 */
const WIDE_MIN=3,WIDE_MITER=4;let wideSig='',wideNat=false;
function wideTris(e,rgb,out){const P=e.pts.filter((p,i,a)=>!i||dist(p,a[i-1])>1e-9);if(e.closed&&P.length>2&&dist(P[0],P[P.length-1])<=1e-9)P.pop();const n=P.length;if(n<2)return;
  const h=e.w/2,cl=e.closed&&n>2,m=cl?n:n-1,N=[];const v=(p,x,y)=>out.push(p[0],p[1],x,y,h,rgb);
  for(let i=0;i<m;i++){const a=P[i],b=P[(i+1)%n],L=dist(a,b),x=-(b[1]-a[1])/L,y=(b[0]-a[0])/L;N.push([x,y]);v(a,x,y);v(a,-x,-y);v(b,x,y);v(b,x,y);v(a,-x,-y);v(b,-x,-y);}
  for(let i=cl?0:1;i<m;i++){const p=P[i],u=N[(i-1+m)%m],w=N[i],cr=u[0]*w[1]-u[1]*w[0],d=1+u[0]*w[0]+u[1]*w[1];if(Math.abs(cr)<1e-9&&d>1)continue;const s=cr>0?-1:1;
    v(p,0,0);v(p,s*u[0],s*u[1]);v(p,s*w[0],s*w[1]);
    if(d>2/(WIDE_MITER*WIDE_MITER)){v(p,s*u[0],s*u[1]);v(p,s*(u[0]+w[0])/d,s*(u[1]+w[1])/d);v(p,s*w[0],s*w[1]);}}}
function wideNative(L){// 回傳 true＝原生已經在底圖下面畫了，這裡不用畫
  if(!nativeOn||typeof CadNative.setWide!=='function'){wideSig='';wideNat=false;return false;}
  const sig=drawKey+'|'+DPR+L.map(e=>'|'+ownColor(e)+','+e.w+','+(e.closed?1:0)+','+e.pts.join(',')).join('');if(sig===wideSig)return wideNat;wideSig=sig;
  const T=[];for(const e of L)wideTris(e,parseInt(ownColor(e).slice(1),16)||0,T);try{wideNat=CadNative.setWide(JSON.stringify(T),WIDE_MIN*DPR)===true;}catch(_){wideNat=false;}return wideNat;}
/* 直線（連續） */
function cmdLine(){return pointsCmd(perMix({name:'line',
  init(){kp.setMode('la');},
  extraBtns(){return this.perBtn();},
  hint(){return[this.pts.length?'直線：點下一點（可輸入長度、角度），✓ 結束':(cur?'拖曳微調，再點下一點':'直線：點擊第一點'),!!cur];},
  onPoint(p){if(this.pts.length){const a=this.pts[this.pts.length-1];if(dist(a,p)>1e-9){snapshot();addEnt({t:'line',a:a.slice(),b:p.slice()});saveDraw();}}this.pts.push(p);this.per=null;},
  ok(){startCmd(cmdLine());},
  preview(){this.perDraw();if(this.pts.length&&cur)previewPath([this.pts[this.pts.length-1]],cur.p);}
}));}
/* ---------- 標註（對齊標註）：點兩點，再點標註線位置（C 單箭頭：兩點就好）。字高、小數、樣式在指令列切換，記住上次的（2026-12-02） ---------- */
function dimOff(a,b,p){const L=dist(a,b);if(!L)return 0;const ux=(b[0]-a[0])/L,uy=(b[1]-a[1])/L;return ux*(p[1]-a[1])-uy*(p[0]-a[0]);}
const DIM_STY={D:'斜線',A:'箭頭',B:'字在中間',C:'單箭頭'};
const dimSet=()=>({sty:st.dimSty||'D',pr:st.dimPr!=null?st.dimPr:2,h:st.dimH||st.textH||2});
function cmdDim(){return pointsCmd({name:'dim',
  init(){kp.setMode('la');},
  hint(){const n=this.pts.length,C=dimSet().sty==='C';return[n===0?(cur?'拖曳微調，再點一下確定第一點':C?'單箭頭：點已知點（屋角等，可鎖點）':'標註：點第一點（可鎖點）'):n===1?(C?'單箭頭：點目標（箭頭那端），或輸入量到的距離、角度':'標註：點第二點（可鎖點），或輸入長度、角度'):'標註：點標註線要放的位置（拉離兩點連線）',!!cur];},
  extraBtns(){const d=dimSet();return[
    {t:`樣式：${DIM_STY[d.sty]}`,c:'mode',f:()=>{const k=Object.keys(DIM_STY);st.dimSty=k[(k.indexOf(d.sty)+1)%k.length];saveSettings();if(this.pts.length>1)this.pts.length=1;refreshCmd();schedule();}},
    {t:`小數 ${d.pr} 位`,c:'mode',f:()=>{st.dimPr=d.pr===2?1:2;saveSettings();refreshCmd();schedule();}},
    {t:`字高 ${+(+d.h).toFixed(3)}`,c:'mode',f:()=>{const v=prompt('標註字高',String(d.h));if(v!=null&&isFinite(+v)&&+v>0){st.dimH=+v;saveSettings();refreshCmd();schedule();}}}];},
  onPoint(p){const d=dimSet();if(this.pts.length<2){if(this.pts.length===1&&dist(this.pts[0],p)<1e-9)return;this.pts.push(p);
      if(d.sty==='C'&&this.pts.length===2){const[a,b]=this.pts;snapshot();addEnt({t:'dim',a:a.slice(),b:b.slice(),off:0,h:d.h,pr:d.pr,sty:'C'});saveDraw();startCmd(cmdDim());}return;}
    const[a,b]=this.pts;snapshot();addEnt({t:'dim',a:a.slice(),b:b.slice(),off:dimOff(a,b,p),h:d.h,pr:d.pr,sty:d.sty});saveDraw();startCmd(cmdDim());},
  base(){return this.pts.length===1?this.pts[0]:null;},
  ok(){endCmd();},
  preview(){const P=this.pts,d=dimSet();if(P.length===1&&cur){if(d.sty==='C'&&dist(P[0],cur.p)>1e-9)drawTemp({t:'dim',a:P[0],b:cur.p,off:0,h:d.h,pr:d.pr,sty:'C'});else previewPath([P[0]],cur.p);}
    if(P.length===2){const off=cur?dimOff(P[0],P[1],cur.p):0;drawTemp({t:'dim',a:P[0],b:P[1],off,h:d.h,pr:d.pr,sty:d.sty});}}
});}
/* ---------- 幾何：三點圓、雲形線、多邊形 ---------- */
const angOf=(o,p)=>Math.atan2(p[1]-o[1],p[0]-o[0]);
function arc3(a,m,b){const c=circ3(a,m,b);if(!c)return null;const t0=angOf(c.o,a),tm=angOf(c.o,m),t1=angOf(c.o,b);
  return inRange(tm,t0,t1)?{t:'arc',o:c.o,r:c.r,a0:t0,a1:t1}:{t:'arc',o:c.o,r:c.r,a0:t1,a1:t0};}
// 向心 Catmull-Rom：曲線通過每個擬合點（跟 AutoCAD 雲形線「擬合」一樣經過點擊的點）
function splinePts(F,closed){
  const n=F.length;if(n<2)return{pts:F.map(p=>p.slice()),kv:F.map((_,i)=>i)};if(n===2&&!closed)return{pts:F.map(p=>p.slice()),kv:[0,1]};
  const P=i=>{if(closed)return F[((i%n)+n)%n];if(i<0)return[2*F[0][0]-F[1][0],2*F[0][1]-F[1][1]];if(i>=n)return[2*F[n-1][0]-F[n-2][0],2*F[n-1][1]-F[n-2][1]];return F[i];};
  const out=[],kv=[];const segs=closed?n:n-1;
  for(let i=0;i<segs;i++){const p0=P(i-1),p1=P(i),p2=P(i+1),p3=P(i+2);
    const tj=(a,b)=>Math.pow(Math.max(dist(a,b),1e-9),0.5);const t0=0,t1=t0+tj(p0,p1),t2=t1+tj(p1,p2),t3=t2+tj(p2,p3);
    const N=Math.max(8,Math.min(48,Math.ceil(dist(p1,p2)*2)));kv.push(out.length);
    for(let k=0;k<N;k++){const t=t1+(t2-t1)*k/N;
      const L=(pa,pb,ta,tb)=>[(tb-t)/(tb-ta)*pa[0]+(t-ta)/(tb-ta)*pb[0],(tb-t)/(tb-ta)*pa[1]+(t-ta)/(tb-ta)*pb[1]];
      const A1=L(p0,p1,t0,t1),A2=L(p1,p2,t1,t2),A3=L(p2,p3,t2,t3),B1=L(A1,A2,t0,t2),B2=L(A2,A3,t1,t3);out.push(L(B1,B2,t1,t2));}}
  if(!closed){kv.push(out.length);out.push(F[n-1].slice());}
  return{pts:out,kv};
}
function polyVerts(o,p,n,mode){const R0=dist(o,p);if(R0<1e-12)return null;let a=angOf(o,p),R=R0;
  if(mode==='c'){R=R0/Math.cos(Math.PI/n);a+=Math.PI/n;}
  const v=[];for(let i=0;i<n;i++){const t=a+i*TAU/n;v.push([o[0]+R*Math.cos(t),o[1]+R*Math.sin(t)]);}return v;}
function polyEdge(a,b,n){const L=dist(a,b);if(L<1e-12)return null;const ext=TAU/n;let d=angOf(a,b);const v=[a.slice()];let q=a.slice();
  for(let i=1;i<n;i++){q=[q[0]+L*Math.cos(d),q[1]+L*Math.sin(d)];v.push(q);d+=ext;}return v;}
function modeBtns(list,curv,set){return list.map(([k,t])=>({t,c:'mode'+(k===curv?' on':''),f:()=>{if(k!==curv)set(k);}}));}
function askNum(msg,v,min,max){const r=window.prompt(msg,String(v));if(r==null)return null;const n=parseInt(r);return n>=min&&n<=max?n:null;}

/* 圓：中心、2P、3P */
function cmdCircle(){const M=st.circM||'cen';return pointsCmd({name:'circle',
  init(){kp.setMode('la');},
  extraBtns(){return modeBtns([['cen','中心'],['2p','2P'],['3p','3P']],M,k=>{st.circM=k;saveSettings();startCmd(cmdCircle());}).concat([segBtn()]);},
  hint(){const n=this.pts.length;
    if(M==='cen')return n?[`圓：${cur?'半徑 '+fmt(dist(this.pts[0],cur.p))+'　':''}點半徑上的一點，或輸入長度＝半徑`,true]:['圓（中心）：點圓心',!!cur];
    if(M==='2p')return n?[`圓：${cur?'直徑 '+fmt(dist(this.pts[0],cur.p))+'　':''}點直徑的另一端，或輸入長度＝直徑`,true]:['圓（2P）：點直徑的第一端',!!cur];
    return[['圓（3P）：點圓上第一點','圓（3P）：點圓上第二點','圓（3P）：點圓上第三點'][n]+(n===2&&cur&&this.tmp()?`　半徑 ${fmt(this.tmp().r)}`:''),!!cur];},
  tmp(){const P=this.pts,c=cur&&cur.p;if(!c)return null;
    if(M==='cen'&&P.length===1){const r=dist(P[0],c);return r>1e-9?{t:'circle',o:P[0],r}:null;}
    if(M==='2p'&&P.length===1){const r=dist(P[0],c)/2;return r>1e-9?{t:'circle',o:midp(P[0],c),r}:null;}
    if(M==='3p'&&P.length===2){const k=circ3(P[0],P[1],c);return k?{t:'circle',o:k.o,r:k.r}:null;}return null;},
  onPoint(p){const need=M==='3p'?3:2;
    if(this.pts.length+1<need){this.pts.push(p);return;}
    const P=this.pts.concat([p]);let e=null;
    if(M==='cen'){const r=dist(P[0],P[1]);if(r>1e-9)e={t:'circle',o:P[0].slice(),r};}
    else if(M==='2p'){const r=dist(P[0],P[1])/2;if(r>1e-9)e={t:'circle',o:midp(P[0],P[1]),r};}
    else{const k=circ3(P[0],P[1],P[2]);if(k)e={t:'circle',o:k.o,r:k.r};else{toast('三點在同一直線上，畫不出圓');return;}}
    if(e){snapshot();addEnt(segOut(e));saveDraw();}startCmd(cmdCircle());},
  ok(){},
  preview(){const t=this.tmp();if(t)drawTemp(segOut(t));if(this.pts.length&&cur)previewPath(this.pts,cur.p,false,true);}
});}
/* 弧：3P、中心-起點-終點 */
function cmdArc(){const M=st.arcM||'3p';return pointsCmd({name:'arc',
  init(){kp.setMode('la');},
  extraBtns(){return modeBtns([['3p','3P'],['cse','中心']],M,k=>{st.arcM=k;saveSettings();startCmd(cmdArc());}).concat([segBtn()]);},
  hint(){const n=this.pts.length,t=this.tmp();const info=t?`　半徑 ${fmt(t.r)}　弧長 ${fmt(t.r*sweepOf(t.a0,t.a1))}`:'';
    if(M==='3p')return[['弧（3P）：點起點','弧（3P）：點弧上經過的一點','弧（3P）：點終點'][n]+info,!!cur];
    return[['弧（中心）：點圓心','弧（中心）：點起點（決定半徑）','弧（中心）：點終點方向（逆時針）'][n]+info,!!cur];},
  tmp(){const P=this.pts,c=cur&&cur.p;if(!c||P.length<2)return null;
    if(M==='3p')return arc3(P[0],P[1],c);const r=dist(P[0],P[1]);if(r<1e-9||dist(P[0],c)<1e-9)return null;return{t:'arc',o:P[0],r,a0:angOf(P[0],P[1]),a1:angOf(P[0],c)};},
  onPoint(p){if(this.pts.length<2){this.pts.push(p);return;}const keep=cur;cur={p};const e=this.tmp();cur=keep;
    if(!e){toast(M==='3p'?'三點在同一直線上，畫不出弧':'終點不能跟圓心重合');return;}
    snapshot();addEnt(segOut({t:'arc',o:e.o.slice(),r:e.r,a0:e.a0,a1:e.a1}));saveDraw();startCmd(cmdArc());},
  ok(){},
  preview(){const t=this.tmp();if(t)drawTemp(segOut(t));if(cur)previewPath(this.pts,cur.p,false,true);}
});}
/* 雲形線（擬合） */
function cmdSpline(){return pointsCmd({name:'spline',
  init(){kp.setMode('la');},
  hint(){const n=this.pts.length;return[n?`雲形線：已 ${n} 個擬合點，點下一點。✓ 完成`:(cur?'拖曳微調，再點下一點':'雲形線（擬合）：點第一個擬合點'),!!cur];},
  onPoint(p){const P=this.pts;if(!P.length||dist(P[P.length-1],p)>1e-9)P.push(p);},
  extraBtns(){return(this.pts.length>=3?[{t:'閉合',f:()=>{this.closed=true;this.finish();}}]:[]).concat([segBtn()]);},
  ok(){this.finish();},
  finish(){const F=this.pts;if(F.length>=2){const s=splinePts(F,!!this.closed&&F.length>=3);snapshot();
      addEnt(segOut({t:'pline',pts:s.pts,kv:s.kv,closed:!!this.closed&&F.length>=3,spl:{fit:F.map(p=>p.slice())}}));saveDraw();toast('已畫好雲形線');}
    startCmd(cmdSpline());},
  preview(){const F=this.pts.concat(cur?[cur.p]:[]);if(F.length>=2){const s=splinePts(F,false);drawTemp({t:'pline',pts:s.pts,closed:false});}
    for(const p of this.pts){const q=toS(p);ctx.fillStyle='#4fb3c8';ctx.fillRect(q[0]-2.5,q[1]-2.5,5,5);}}
});}
/* 多邊形 */
function cmdPolygon(){const M=st.polyM||'i',N=st.polyN||4;return pointsCmd({name:'polygon',
  init(){kp.setMode('la');},
  extraBtns(){return[{t:`${N}邊`,c:'mode',f:()=>{const v=askNum('邊數（3–1024）',N,3,1024);if(v){st.polyN=v;saveSettings();startCmd(cmdPolygon());}}},
    ...modeBtns([['i','內接'],['c','外切'],['e','邊']],M,k=>{st.polyM=k;saveSettings();startCmd(cmdPolygon());})];},
  hint(){const n=this.pts.length;
    if(M==='e')return[n?`多邊形：${cur?'邊長 '+fmt(dist(this.pts[0],cur.p))+'　':''}點這條邊的第二點（多邊形在左側）`:'多邊形（邊）：點一條邊的第一點',!!cur];
    return[n?`多邊形：${cur?'半徑 '+fmt(dist(this.pts[0],cur.p))+'　':''}${M==='i'?'點頂點（內接）':'點邊的中點（外切）'}，或輸入半徑`:`多邊形 ${N} 邊：點中心`,!!cur];},
  verts(c){const P=this.pts;if(!P.length||!c)return null;return M==='e'?polyEdge(P[0],c,N):polyVerts(P[0],c,N,M);},
  onPoint(p){if(!this.pts.length){this.pts.push(p);return;}const v=this.verts(p);
    if(v){snapshot();addEnt({t:'pline',pts:v,closed:true});saveDraw();}startCmd(cmdPolygon());},
  ok(){},
  preview(){const v=this.verts(cur&&cur.p);if(v)drawTemp({t:'pline',pts:v,closed:true});if(this.pts.length&&cur)previewPath(this.pts,cur.p,false,true);}
});}
/* 文字 */
let textCtx=null;
function cmdText(){return pointsCmd({name:'text',keypad:'xy',
  hint(){return[cur?'拖曳微調位置，再點一下或按 ✓ 放文字':`文字：點文字的位置（${st.textAl==='MC'?'中央':'左下角'}）`,!!cur];},
  onPoint(p){openTextDlg(p);},
  ok(){}
});}
function openTextDlg(p,keep){
  if(!keep){textCtx={p:p.slice(),al:st.textAl==='MC'?'MC':'BL'};$('txtVal').value='';$('txtH').value=st.textH;$('txtA').value=textCtx.ang!=null?textCtx.ang:0;}
  txtAlShow();
  $('txtOk').textContent=textCtx&&textCtx.edit?'更新':'放上去';openSheet('textSheet');setTimeout(()=>{try{$('txtVal').focus();}catch(_){}},150);
}
/** 編輯現有文字（自己寫的；底圖的不改）：內容、字高、角度 */
// 對齊點（2026-12-02）：左下（預設）或中央；中央＝水平置中、整塊字的上下中間在點上
function txtAlShow(){const b=$('txtAl');if(!b||!textCtx)return;b.textContent='對齊：'+(textCtx.al==='MC'?'中央':textCtx.al==='BL'?'左下':'原本的');}
function txtAlApply(e,al){if(al==='MC'){const n=e.lines.length;e.ha=1;e.va='M';e.y0=(e.h-(n-1)*e.ls)/2;}else if(al==='BL'){e.ha=0;delete e.va;e.y0=0;}delete e.rc;delete e._sg;delete e.bb;}
function openTextEdit(e){if(!e||e.t!=='text'||e.imp)return;textCtx={p:e.p.slice(),edit:e,al:e.va==='M'?'MC':!e.ha&&!e.y0?'BL':null};
  $('txtVal').value=(e.lines||[]).join('\n');$('txtH').value=+(+e.h).toFixed(4);$('txtA').value=+normA(deg(e.rot||0)).toFixed(2);openTextDlg(null,true);}
$('txtOk').onclick=()=>{
  const v=$('txtVal').value.trim();if(!v||!textCtx){closeSheet('textSheet');return;}
  if(textCtx.edit){const e=textCtx.edit;if(!st.ents.includes(e)){closeSheet('textSheet');textCtx=null;return;}
    const h=parseFloat($('txtH').value)||e.h,a=parseFloat($('txtA').value)||0;snapshot();
    e.ls=e.ls?e.ls*h/(e.h||h):h*1.667;e.h=h;e.rot=rad(a);e.lines=v.split('\n');delete e._sg;delete e.rc;delete e.bb;if(textCtx.al)txtAlApply(e,textCtx.al);
    saveDraw();closeSheet('textSheet');textCtx=null;setHint(baseHintText(),true,{t:'編輯文字',f:()=>openTextEdit(e)});schedule();toast('已更新文字');return;}
  const h=parseFloat($('txtH').value)||st.textH,a=parseFloat($('txtA').value)||0;st.textH=h;saveSettings();
  const ne={t:'text',p:textCtx.p,h,rot:rad(a),lines:v.split('\n'),ha:0,y0:0,ls:h*1.667,wf:1,font:'txt',big:'chineset'};txtAlApply(ne,textCtx.al||'BL');
  snapshot();addEnt(ne);saveDraw();
  const af=textCtx.after;closeSheet('textSheet');textCtx=null;if(af)af();else startCmd(cmdText());
};
$('txtAl').onclick=()=>{if(!textCtx)return;textCtx.al=textCtx.al==='MC'?'BL':'MC';if(!textCtx.edit){st.textAl=textCtx.al;saveSettings();}txtAlShow();};
$('txtAlign').onclick=()=>{
  closeSheet('textSheet');const saved=textCtx;
  startCmd({kind:'pickObj',name:'textalign',hint:()=>['點一條線，文字會順著它的方向',false],
    onPick(e,w){const a=lineAngleAt(e,w);if(a==null){toast('這個物件取不到方向');return;}
      let d=normA(deg(a));if(d>90&&d<=270)d=normA(d-180);textCtx=saved;cmd=null;$('txtA').value=d.toFixed(2);openTextDlg(null,true);if(saved&&saved.edit)endCmd();else startCmdQuiet(cmdText());}});
};
/* ---------- 放樣（2026-11-27）：測站、後視（後視歸零），點圖上任一處顯示順時針水平角（度分秒）和水平距離 ----------
   測站、後視記在 st.stake，下次沿用；可匯入放樣點（Excel／CSV／TXT，不靠標頭，整數 7 位＝N、6 位＝E），放樣時可以鎖。
   線只在放樣指令進行中畫。 */
function stakeAz(a,b){return(Math.atan2(b[0]-a[0],b[1]-a[1])*180/Math.PI+360)%360;}// 方位角：由北順時針
/* 垂直（2026-12-18 使用者）：天頂距（水平＝90°）、斜距。測站高程＋儀器高 → 儀器中心；目標高程−稜鏡高 → 瞄準點 */
function stakeV(Sz,HI,Pz,HR,hd){if(typeof Sz!=='number'||typeof Pz!=='number')return null;const dz=(Pz-(+HR||0))-(Sz+(+HI||0));return{zen:90-Math.atan2(dz,hd)*180/Math.PI,sl:Math.hypot(hd,dz),dz};}
function curZ(){return cur&&cur.snap&&typeof cur.snap.z==='number'?cur.snap.z:null;}
function stakeDms(x){let t=Math.round(((x%360)+360)%360*3600);if(t>=1296000)t-=1296000;const d=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;return`${d}°${String(m).padStart(2,'0')}'${String(s).padStart(2,'0')}"`;}
function stakePts(){return Array.isArray(st.stakePts)?st.stakePts:[];}
/* 放樣的線（2026-12-18 使用者）：點屋角就留一條測站→目標的線，角度、距離寫在線上（字順著線），直到刪一條或全部清除。
   1.0.86：一律留線；按鈕「顯示／隱藏」（st.stakeShow，隱藏時點圖不留線、提示列顯示角度距離）；按鈕一律在鍵盤上面；
   測站、後視、線按圖記（st.stakeMaps[drawKey]）；按住測站／後視可拖（屬於這個測站的線跟著重算）；點測站記號改測站高程；
   點線上的字改那條的目標高、目標點高程；儀高、目標高按鈕直接改（儀高可套用到已留的線）。 */
function stakeRec(){return Array.isArray(st.stakeRec)?st.stakeRec:[];}
const stakeShown=()=>st.stakeShow!==false;
const stakeHI=()=>st.stakeHI!=null?+st.stakeHI:1.5,stakeHR=()=>+st.stakeHR||0;
function stakeSync(){const k=drawKey||'';if(st.stakeFor===k)return;const M=st.stakeMaps=st.stakeMaps&&typeof st.stakeMaps==='object'?st.stakeMaps:{};
  if(st.stakeFor!==undefined){const s=st.stake||{},R=stakeRec();if(s.S||R.length)M[st.stakeFor]={stake:s,rec:R};else delete M[st.stakeFor];}// 第一次（舊版只記一組）：不知道是哪張圖的，丟掉
  const v=M[k]||{};st.stake=v.stake||{};st.stakeRec=v.rec||[];st.stakeFor=k;saveSettings();}
function stakeCalc(r){r.d=Math.hypot(r.P[0]-r.S[0],r.P[1]-r.S[1]);r.h=(stakeAz(r.S,r.P)-stakeAz(r.S,r.B)+360)%360;}
const stakeSame=(a,b)=>a&&b&&Math.abs(a[0]-b[0])<1e-6&&Math.abs(a[1]-b[1])<1e-6;
let stakeLbl=[];// 線上字的位置（點字改目標高）
function drawStakeKeep(){stakeSync();stakeLbl=[];if(!stakeShown())return;if(cmd&&cmd.name==='stake'&&cmd.syncLast)cmd.syncLast();const k=st.stake||{},R=stakeRec(),inCmd=cmd&&cmd.name==='stake';if(!R.length&&!(k.S&&k.B))return;
  const bg=st.bg==='white',cL=bg?'#c0392b':'#ff7a59',cT=bg?'#8e1b0e':'#ffd2c2';ctx.save();
  R.forEach((r,i)=>{const a=toS(r.S),b=toS(r.P);ctx.strokeStyle=cL;ctx.lineWidth=1.5;ctx.setLineDash([]);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();
    ctx.beginPath();ctx.arc(b[0],b[1],4,0,TAU);ctx.stroke();
    const L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<40)return;let an=Math.atan2(b[1]-a[1],b[0]-a[0]);if(an>Math.PI/2)an-=Math.PI;else if(an<-Math.PI/2)an+=Math.PI;// 字保持正的，不倒過來
    const V=stakeV(r.Sz,r.HI,r.Pz,r.HR,r.d),t1=`${stakeDms(r.h)}  ${r.d.toFixed(3)} m`,t2=V?`${stakeDms(V.zen)}  ${V.sl.toFixed(3)} m`:'';// 線上：水平角＋平距；線下：天頂距＋斜距
    ctx.font='bold 13px sans-serif';const w=Math.max(ctx.measureText(t1).width,t2?ctx.measureText(t2).width:0);if(w>L-12)return;
    const cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2;stakeLbl.push({i,cx,cy,an,w});
    ctx.save();ctx.translate(cx,cy);ctx.rotate(an);ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle=bg?'#ffffff':'#15181c';ctx.fillStyle=cT;
    ctx.textBaseline='bottom';ctx.strokeText(t1,0,-3);ctx.fillText(t1,0,-3);
    if(t2){ctx.textBaseline='top';ctx.strokeText(t2,0,3);ctx.fillText(t2,0,3);}ctx.restore();});
  if(!inCmd&&k.S&&k.B){const mk=(p,sq,lab)=>{const q=toS(p);ctx.fillStyle='#3d9bff';ctx.beginPath();if(sq)ctx.rect(q[0]-6,q[1]-6,12,12);else{ctx.moveTo(q[0],q[1]-9);ctx.lineTo(q[0]+8,q[1]+6);ctx.lineTo(q[0]-8,q[1]+6);ctx.closePath();}ctx.fill();ctx.font='bold 13px sans-serif';ctx.fillText(lab,q[0]+9,q[1]-6);};
    const a=toS(k.S),b=toS(k.B);ctx.strokeStyle='#3d9bff';ctx.lineWidth=1.5;ctx.setLineDash([8,6]);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();ctx.setLineDash([]);mk(k.B,true,'後視');mk(k.S,false,'測站');}
  ctx.restore();}
function stakeLblAt(sp){for(let j=stakeLbl.length-1;j>=0;j--){const L=stakeLbl[j],dx=sp[0]-L.cx,dy=sp[1]-L.cy,c=Math.cos(L.an),s=Math.sin(L.an);
    if(Math.abs(dx*c+dy*s)<=L.w/2+6&&Math.abs(-dx*s+dy*c)<=20)return L.i;}return -1;}
function stakeNum(t,v){const r=prompt(t,v==null?'':String(+(+v).toFixed(3)));if(r===null)return undefined;if(r.trim()==='')return null;const x=parseFloat(r);return isFinite(x)?x:undefined;}
function snapExtra(){return cmd&&cmd.name==='stake'?stakePts():[];}
function cmdStake(){stakeSync();const S=st.stake||{};return pointsCmd({name:'stake',live:true,keypad:'xy',hist:[],
  stage:S.S&&S.B?'P':'S',
  init(){if(this.stage==='P')toast(stakeShown()?'點屋角留線，點錯就拖；按住測站／後視可以拖，點線上的字改目標高':'沿用這張圖的測站、後視',3000);},
  hint(){const k=st.stake||{},nm=cur&&cur.snap&&cur.snap.nm?`${cur.snap.nm}　`:'';
    if(this.stage==='S')return[cur?`測站：${nm}這一點，按 ✓ 確定`:'放樣：點測站（可鎖點，也可以輸入坐標），按 ✓ 確定',true];
    if(this.stage==='B')return[cur?`後視：${nm}這一點，按 ✓ 確定（後視歸零）`:'放樣：點後視，按 ✓ 確定',true];
    if(this.del)return['刪一條：點要刪的線',true];
    if(!cur)return[stakeShown()?'放樣：點屋角（可鎖點）就留下這條線，點錯就拖曳；✓ 結束':'放樣（隱藏）：點圖上任一處看角度距離，不留線；✓ 結束',true];
    const p=cur.p,d=Math.hypot(p[0]-k.S[0],p[1]-k.S[1]);if(d<1e-6)return['這一點就是測站',true];
    const h=(stakeAz(k.S,p)-stakeAz(k.S,k.B)+360)%360,V=stakeV(k.Sz,stakeHI(),curZ(),stakeHR(),d);
    return[`${nm}水平角 ${stakeDms(h)}　平距 ${d.toFixed(3)} m`+(V?`\n天頂距 ${stakeDms(V.zen)}　斜距 ${V.sl.toFixed(3)} m`:'\n（沒有高程，看不到天頂距）'),'big'];},
  push(){this.hist.push(JSON.stringify({s:st.stake||{},r:stakeRec()}));if(this.hist.length>60)this.hist.shift();},
  undo(){if(this.hist.length){const o=JSON.parse(this.hist.pop());st.stake=o.s;st.stakeRec=o.r;}else{const R=stakeRec();R.pop();st.stakeRec=R;}
    this.lastIdx=null;cur=null;const k=st.stake||{};if(!(k.S&&k.B))this.stage=k.S?'B':'S';saveSettings();refreshCmd();schedule();},
  ok(){if(this.stage==='P'||!cur){endCmd();return;}
    const p=cur.p.slice(),nm=cur.snap&&cur.snap.nm||'';st.stake=st.stake||{};
    if(this.stage==='S'){this.push();const z=curZ();st.stake={S:p,Sn:nm,Sz:z};if(z==null)toast('測站沒有高程：之後點測站記號可以輸入',3500);this.stage='B';cur=null;kp.unlockAll();saveSettings();refreshCmd();schedule();return;}
    if(Math.hypot(p[0]-st.stake.S[0],p[1]-st.stake.S[1])<1e-6){toast('後視不能跟測站同一點');return;}
    st.stake.B=p;st.stake.Bn=nm;this.stage='P';cur=null;kp.unlockAll();saveSettings();
    toast(`後視距離 ${Math.hypot(p[0]-st.stake.S[0],p[1]-st.stake.S[1]).toFixed(3)} m，後視歸零`,2500);refreshCmd();schedule();},
  rowHint(){return this.stage!=='P'||!stakeShown()||!!this.del;},
  tapLive(sp){if(this.stage!=='P'||!cur)return;
    if(stakeShown()&&!this.del&&sp){const m=this.markAt(sp);if(m){cur=null;this.markTap(m);return;}
      const i=stakeLblAt(sp);if(i>=0){cur=null;this.editRec(i);return;}}
    if(this.del){this.onPoint(cur.p.slice());return;}
    if(!stakeShown())return;this.onPoint(cur.p.slice());},
  dragEnd(){if(this.lastIdx!=null)saveSettings();},
  cleanup(){saveSettings();},
  onPoint(p){const k=st.stake||{};if(this.stage!=='P'||!k.S||!k.B)return;
    if(this.del){this.del=false;this.lastIdx=null;refreshCmd();const R=stakeRec();let bi=-1,bd=24;const q=toS(p);// 刪一條：點最近的線（螢幕 24px 內）
      R.forEach((r,i)=>{const a=toS(r.S),b=toS(r.P),dx=b[0]-a[0],dy=b[1]-a[1],L2=dx*dx+dy*dy;let t=L2?((q[0]-a[0])*dx+(q[1]-a[1])*dy)/L2:0;t=Math.max(0,Math.min(1,t));const d=Math.hypot(a[0]+t*dx-q[0],a[1]+t*dy-q[1]);if(d<bd){bd=d;bi=i;}});
      if(bi<0){toast('附近沒有線');cur=null;schedule();return;}this.push();R.splice(bi,1);st.stakeRec=R;cur=null;saveSettings();refreshCmd();toast('刪掉一條');schedule();return;}
    if(!stakeShown())return;
    const d=Math.hypot(p[0]-k.S[0],p[1]-k.S[1]);if(d<1e-6)return;const h=(stakeAz(k.S,p)-stakeAz(k.S,k.B)+360)%360;this.push();
    const R=stakeRec();R.push({S:k.S.slice(),B:k.B.slice(),P:p.slice(),h,d,Sz:k.Sz,HI:stakeHI(),HR:stakeHR(),Pz:curZ()});st.stakeRec=R;this.lastIdx=R.length-1;saveSettings();refreshCmd();},
  /* 測站、後視記號：按住拖（鎖點），點一下＝測站改高程／後視看距離 */
  markAt(sp){if(this.stage!=='P'||!stakeShown())return null;const k=st.stake||{};if(!k.S||!k.B)return null;
    const ds=dist(sp,toS(k.S)),db=dist(sp,toS(k.B));if(Math.min(ds,db)>22)return null;return ds<=db?'S':'B';},
  markPos(m){const k=st.stake||{};return(m==='S'?k.S:k.B).slice();},
  markStart(m){const k=st.stake;this.push();this.lastIdx=null;this.drag={m,old:(m==='S'?k.S:k.B).slice(),S0:k.S.slice(),Sz0:k.Sz,idx:stakeRec().map((r,i)=>stakeSame(r.S,k.S)?i:-1).filter(i=>i>=0)};},
  markMove(){const D=this.drag;if(!D||!cur)return;const k=st.stake,R=stakeRec(),p=cur.p.slice(),o=D.m==='S'?k.B:k.S;if(Math.hypot(p[0]-o[0],p[1]-o[1])<1e-6)return;
    if(D.m==='S'){k.S=p;const z=curZ();k.Sz=z!=null?z:D.Sz0;k.Sn=cur.snap&&cur.snap.nm||'';for(const i of D.idx){const r=R[i];r.S=p.slice();r.Sz=k.Sz;stakeCalc(r);}}
    else{k.B=p;k.Bn=cur.snap&&cur.snap.nm||'';for(const i of D.idx){const r=R[i];r.B=p.slice();stakeCalc(r);}}schedule();},
  markEnd(){const D=this.drag;this.drag=null;cur=null;saveSettings();refreshCmd();schedule();if(D){const n=D.idx.length;toast((D.m==='S'?'測站移好了':'後視移好了')+(n?`，${n} 條線重算`:''),2000);}},
  markTap(m){const k=st.stake||{};if(m==='B'){toast(`後視距離 ${Math.hypot(k.B[0]-k.S[0],k.B[1]-k.S[1]).toFixed(3)} m（按住可以拖）`,2500);schedule();return;}
    const z=stakeNum('測站高程（m）：空白＝沒有高程',k.Sz);if(z===undefined){refreshCmd();schedule();return;}this.push();k.Sz=z;
    for(const r of stakeRec())if(stakeSame(r.S,k.S))r.Sz=z;saveSettings();refreshCmd();schedule();},
  editRec(i){const r=stakeRec()[i];if(!r)return;const h=stakeNum(`這條線的目標高（m）`,r.HR||0);if(h===undefined){refreshCmd();schedule();return;}
    const z=stakeNum('目標點高程（m）：空白＝沒有高程',r.Pz);this.push();r.HR=h==null?0:h;if(z!==undefined)r.Pz=z;this.lastIdx=null;saveSettings();refreshCmd();schedule();},
  extraBtns(){const B=[],P=this.stage==='P',k=st.stake||{};
    if(this.stage!=='S')B.push({t:'換測站',f:()=>{this.stage='S';this.del=false;cur=null;refreshCmd();schedule();}});
    B.push({t:stakeShown()?'顯示':'隱藏',c:'mode'+(stakeShown()?' on':''),f:()=>{st.stakeShow=!stakeShown();this.lastIdx=null;this.del=false;cur=null;saveSettings();refreshCmd();schedule();}});
    B.push({t:`儀高 ${stakeHI().toFixed(2)}`,f:()=>{const v=stakeNum('儀器高（m）',stakeHI());if(v===undefined)return;const nv=v==null?0:v;
      const R=stakeRec(),own=R.filter(r=>stakeSame(r.S,k.S)&&Math.abs((r.HI||0)-nv)>1e-9);st.stakeHI=nv;
      if(own.length&&confirm(`這個測站已留的 ${own.length} 條線也改成儀高 ${nv.toFixed(3)}？`)){this.push();for(const r of own)r.HI=nv;}saveSettings();refreshCmd();schedule();}});
    B.push({t:`目標高 ${stakeHR().toFixed(2)}`,f:()=>{const v=stakeNum('目標高（m）：之後新點的線用這個；免稜鏡瞄屋角填 0。已留的線點線上的字單獨改',stakeHR());if(v===undefined)return;st.stakeHR=v==null?0:v;saveSettings();refreshCmd();schedule();}});
    if(P&&(this.hist.length||stakeRec().length))B.push({t:'復原',f:()=>this.undo()});
    if(stakeRec().length){B.push({t:this.del?'點要刪的線…':'刪一條',c:'mode'+(this.del?' on':''),f:()=>{this.del=!this.del;cur=null;refreshCmd();schedule();}});
      B.push({t:`清除（${stakeRec().length}）`,f:()=>{if(confirm(`清除這張圖全部 ${stakeRec().length} 條線？`)){this.push();st.stakeRec=[];this.del=false;this.lastIdx=null;saveSettings();refreshCmd();schedule();}}});}
    B.push({t:'匯入點',f:()=>stakeImport()});
    if(stakePts().length)B.push({t:`清除點（${stakePts().length}）`,f:()=>{if(confirm(`清除匯入的 ${stakePts().length} 個放樣點？`)){st.stakePts=[];saveSettings();refreshCmd();schedule();}}});
    return B;},
  syncLast(){if(stakeShown()&&this.lastIdx!=null&&cur&&this.stage==='P'&&!this.drag){const R=stakeRec(),r=R[this.lastIdx];// 拖曳游標＝改最後一條的目標
      if(r&&(r.P[0]!==cur.p[0]||r.P[1]!==cur.p[1])){const d=Math.hypot(cur.p[0]-r.S[0],cur.p[1]-r.S[1]);if(d>1e-6){r.P=cur.p.slice();stakeCalc(r);r.Pz=curZ();}}}},
  preview(){const k=st.stake||{};
    ctx.save();
    for(const q of stakePts()){const s=toS(q.p);ctx.strokeStyle='#ff6b6b';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(s[0],s[1],5,0,TAU);ctx.moveTo(s[0]-8,s[1]);ctx.lineTo(s[0]+8,s[1]);ctx.moveTo(s[0],s[1]-8);ctx.lineTo(s[0],s[1]+8);ctx.stroke();
      if(q.n){ctx.font='12px sans-serif';ctx.fillStyle='#ff8f8f';ctx.fillText(q.n,s[0]+7,s[1]-7);}}
    const mark=(p,sq,lab)=>{const s=toS(p);ctx.fillStyle='#3d9bff';ctx.beginPath();if(sq)ctx.rect(s[0]-6,s[1]-6,12,12);else{ctx.moveTo(s[0],s[1]-9);ctx.lineTo(s[0]+8,s[1]+6);ctx.lineTo(s[0]-8,s[1]+6);ctx.closePath();}ctx.fill();
      ctx.font='bold 13px sans-serif';ctx.fillText(lab,s[0]+9,s[1]-6);};
    if(this.stage!=='S'&&k.S){if(k.B&&this.stage==='P'){const a=toS(k.S),b=toS(k.B);ctx.strokeStyle='#3d9bff';ctx.lineWidth=1.5;ctx.setLineDash([8,6]);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();ctx.setLineDash([]);mark(k.B,true,'後視');}
      if(this.stage==='P'&&cur&&!this.drag&&!this.del&&!(stakeShown()&&this.lastIdx!=null)){const a=toS(k.S),b=toS(cur.p);ctx.strokeStyle='#ff4d4d';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();}
      mark(k.S,false,'測站');}
    ctx.restore();}});}
/** 匯入放樣點：Excel（.xlsx 第一張工作表）／CSV／TXT；不靠標頭，每列自己判斷：整數 7 位＝N、6 位＝E，其他數字當高程，文字當點名 */
function stakeImport(){const f=document.createElement('input');f.type='file';f.accept='.xlsx,.csv,.txt,.xls';
  f.onchange=async()=>{const file=f.files&&f.files[0];if(!file)return;try{
    let rows;if(/\.xlsx$/i.test(file.name))rows=await xlsxRows(await file.arrayBuffer());else if(/\.xls$/i.test(file.name)){toast('舊版 .xls 讀不了，請另存成 .xlsx 或 CSV',3500);return;}
    else rows=(await file.text()).split(/\r?\n/).map(l=>l.split(/[,\t;]|\s{2,}|\s+(?=-?\d)/).map(x=>x.trim()).filter(x=>x!==''));
    const P=[];let auto=0;
    for(const r of rows){let E=null,N=null,Z=null,nm='';
      for(const c of r){const v=String(c).trim();if(/^-?\d+(\.\d+)?$/.test(v)){const ip=String(Math.abs(Math.trunc(+v))).length;
          if(ip===7&&N==null)N=+v;else if(ip===6&&E==null)E=+v;else if(Z==null&&nm)Z=+v;else if(!nm)nm=v;else if(Z==null)Z=+v;}
        else if(!nm)nm=v;}
      if(E==null||N==null)continue;if(!nm)nm='P'+(++auto);P.push({n:nm,p:[E,N],z:Z});}
    if(!P.length){toast('沒讀到點：要有整數 7 位（N）和 6 位（E）的坐標',3500);return;}
    st.stakePts=P;saveSettings();refreshCmd();schedule();toast(`匯入 ${P.length} 個放樣點（依位數判斷：7 位＝N、6 位＝E）`,3000);
  }catch(err){toast('讀檔失敗：'+(err&&err.message||err),3500);}};f.click();}
/** 讀 .xlsx 第一張工作表成二維陣列（不用外部函式庫：自己解 zip，用 DecompressionStream） */
async function xlsxRows(buf){const u=new Uint8Array(buf),dv=new DataView(buf);
  let e=u.length-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error('不是 xlsx');
  const n=dv.getUint16(e+10,true);let o=dv.getUint32(e+16,true);const files={};
  for(let i=0;i<n;i++){const meth=dv.getUint16(o+10,true),csz=dv.getUint32(o+20,true),nl=dv.getUint16(o+28,true),xl=dv.getUint16(o+30,true),cl=dv.getUint16(o+32,true),lo=dv.getUint32(o+42,true);
    const name=new TextDecoder().decode(u.subarray(o+46,o+46+nl));files[name]={meth,csz,lo};o+=46+nl+xl+cl;}
  const read=async nm=>{const f=files[nm];if(!f)return null;const ln=dv.getUint16(f.lo+26,true),lx=dv.getUint16(f.lo+28,true),st0=f.lo+30+ln+lx,data=u.subarray(st0,st0+f.csz);
    if(f.meth===0)return new TextDecoder().decode(data);
    const ds=new DecompressionStream('deflate-raw');const out=await new Response(new Blob([data]).stream().pipeThrough(ds)).arrayBuffer();return new TextDecoder().decode(out);};
  const P=new DOMParser(),ss=[];const sx=await read('xl/sharedStrings.xml');
  if(sx){const d=P.parseFromString(sx,'application/xml');for(const si of d.getElementsByTagName('si'))ss.push([...si.getElementsByTagName('t')].map(t=>t.textContent).join(''));}
  let sheet=Object.keys(files).filter(k=>/^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort((a,b)=>parseInt(a.match(/\d+/))-parseInt(b.match(/\d+/)))[0];
  const d=P.parseFromString(await read(sheet),'application/xml'),rows=[];
  for(const r of d.getElementsByTagName('row')){const row=[];for(const c of r.getElementsByTagName('c')){const t=c.getAttribute('t'),v=c.getElementsByTagName('v')[0],is=c.getElementsByTagName('is')[0];
      let x=v?v.textContent:is?is.textContent:'';if(t==='s')x=ss[+x]??'';if(x!=='')row.push(x);}if(row.length)rows.push(row);}
  return rows;}
function startPin(w,back){startCmd(cmdCoord(true,true,back));setCursorRaw(w);try{navigator.vibrate&&navigator.vibrate(30);}catch(_){}}
function startCmdQuiet(c){cmd=c;cur=null;kp.unlockAll();if(c.keypad)kp.show(c.keypad);refreshCmd();updateUI();}
function lineAngleAt(e,w){
  if(e.t==='line')return Math.atan2(e.b[1]-e.a[1],e.b[0]-e.a[0]);
  if(e.t==='pline'||e.t==='ink'){const P=e.pts;let bi=-1,bd=Infinity;for(let i=1;i<P.length;i++){const d=dist(closestOnSeg(w,P[i-1],P[i]),w);if(d<bd){bd=d;bi=i;}}if(bi<0)return null;return Math.atan2(P[bi][1]-P[bi-1][1],P[bi][0]-P[bi-1][0]);}
  if(e.t==='arc'||e.t==='circle'){const a=Math.atan2(w[1]-e.o[1],w[0]-e.o[0]);return a+Math.PI/2;}
  if(e.t==='text')return e.rot;
  return null;
}

/* 量測 */
function cmdMeasure(){return pointsCmd({name:'mlen',
  init(){kp.setMode('la');},
  hint(){const P=this.pts.concat(cur?[cur.p]:[]);if(P.length<2)return[cur?'拖曳微調，再點下一點':'量長度：點第一點',!!cur];
    const a=P[P.length-2],b=P[P.length-1];let tot=0;for(let i=1;i<P.length;i++)tot+=dist(P[i-1],P[i]);
    return[`本段 ${fmt(dist(a,b))}　方位角 ${dms(azimuth(a,b))}`+(P.length>2?`　總長 ${fmt(tot)}`:'')+'　（✓ 結束）',true];},
  onPoint(p){this.pts.push(p);},
  ok(){const P=this.pts;let tot=0;for(let i=1;i<P.length;i++)tot+=dist(P[i-1],P[i]);const t=P.length>=2?`量測結果：${P.length-1} 段，總長 ${fmt(tot)}`:'';startCmd(cmdMeasure());if(t)setHint(t,true);},
  preview(){previewPath(this.pts,cur&&cur.p,false,true,'#4fe0ff');}
});}

/* ---------- 引線註記（2026-11-29）：補測檔跟編輯說哪裡刪、哪裡改（底圖不能改，只能用引線＋字標出來） ----------
   點 2 下＝單點引線（起點鎖在線上→放字處）；點 3 下＝範圍引線 V 字（起點→頂點→終點，字在頂點外側）。
   結果是一條聚合線＋一個文字（匯出就是一般 POLYLINE＋TEXT，AutoCAD 2000 開得了）；兩個用同一個 ldr 綁在一起，
   App 裡移動字時引線末端（V 字是頂點）自動接到字框最近的邊（leaderSync，存檔時做）；起點、終點不動。
   單邊箭頭（設定開關，預設關）：箭頭和引線是同一條聚合線（多一個頂點），不做兩邊箭頭（編輯會以為多一條線）。
   類型（2026-12-11 使用者）：純線段／單邊箭頭／打叉，指令列按鈕輪流切（st.ldrKind，舊的 st.ldrBarb＝true 當單邊箭頭）。
   打叉：標要刪的線或圖例；起點畫一個 X（兩條直線，寬＝字高，正 45°，ldr 同一個、ldx＝1），引線從 X 中心拉到字；
   移動字時只有引線跟著，X 不動（leaderSync 只管聚合線＋文字）。打叉、箭頭只用在單點引線，V 字照舊。
   兩邊弧線（2026-12-29 使用者手繪）：標「從這裡到這裡」；點兩端、再點放字處，字的兩側各拉一條帶一點弧度的引線到兩端，各有單邊箭頭。
   兩條聚合線（av/bu，一段圓弧）＋一個文字，ldr 同一組、ldk='d'；移動字時兩條一起重算（端點＝av[1] 不動）。箭頭可以對調成指向字（st.ldrRev → 物件 ldv=1，端點變成 av[2]） */
const LDR_WORDS=['刪','留','改地類','補'];
function ldrWords(){return Array.isArray(st.ldrWords)?st.ldrWords:LDR_WORDS.slice();}
let ldrCtx=null;
const LDR_KN={s:'純線段',a:'單邊箭頭',x:'打叉',d:'兩邊弧線'};
function ldrKind(){const k=st.ldrKind;return LDR_KN[k]?k:(st.ldrBarb?'a':'s');}
const ldrU=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);return L>1e-12?[dx/L,dy/L]:[1,0];};
/** 單點引線的頂點：有單邊箭頭時 [箭頭尾, 起點, 末端]，箭頭在起點那端（指著線的那端） */
function ldrSingle(S,E,barb,h){if(!barb)return[S.slice(),E.slice()];const u=ldrU(S,E),a=0.45,L=0.8*(h||st.textH||1),c=Math.cos(a),s=Math.sin(a);
  return[[S[0]+L*(u[0]*c-u[1]*s),S[1]+L*(u[0]*s+u[1]*c)],S.slice(),E.slice()];}
/** 從字框中心往 q 的方向，字框外緣再多一點空隙（0.3 字高）的那一點；q 在字框裡回傳 null */
function textEdge(t,q){const rc=textRect(t),cx=(rc[0]+rc[1])/2,cy=(rc[2]+rc[3])/2,hw=(rc[1]-rc[0])/2,hh=(rc[3]-rc[2])/2,L=textLocal(t,q),dx=L[0]-cx,dy=L[1]-cy,d=Math.hypot(dx,dy);
  if(d<1e-9)return null;const s=Math.min(Math.abs(dx)>1e-12?hw/Math.abs(dx):Infinity,Math.abs(dy)>1e-12?hh/Math.abs(dy):Infinity);if(s>=1)return null;
  const k=s+0.3*t.h/d,lx=cx+dx*k,ly=cy+dy*k,r=t.rot||0,c=Math.cos(r),sn=Math.sin(r);return[t.p[0]+lx*c-ly*sn,t.p[1]+lx*sn+ly*c];}
/** 兩邊弧線：端點 A、B 到字 t 的兩條線（各 {av,bu}：箭頭尾、端點、字邊）。兩條都朝字的中心彎、在那裡的切線都平行 AB，
    所以看起來是同一條弧，中間讓字斷開（使用者 2026-12-29：各彎各的會錯開）。字離兩端連線太高（超過 45°）時少彎一點，免得兩腳往外撇。
    rev（使用者 2026-12-29「箭頭對調，指向字」）：箭頭改在字那端，{av,bu} 順序是箭頭尾、字邊、端點 */
function ldrTwo(t,A,B,rev){const rc=textRect(t),r=t.rot||0,c=Math.cos(r),sn=Math.sin(r),h=t.h,g=0.3*h,cx=(rc[0]+rc[1])/2,cy=(rc[2]+rc[3])/2,hw=(rc[1]-rc[0])/2+g,hh=(rc[3]-rc[2])/2+g,C=[t.p[0]+cx*c-cy*sn,t.p[1]+cx*sn+cy*c];
  const inn=p=>{const q=textLocal(t,p);return Math.abs(q[0]-cx)<hw&&Math.abs(q[1]-cy)<hh;};
  return[[A,B],[B,A]].map(([T,O])=>{const d=dist(T,C);if(d<1e-6)return null;
    const ux=O[0]-T[0],uy=O[1]-T[1],vx=C[0]-T[0],vy=C[1]-T[1],cr=ux*vy-uy*vx,k=cr>=0?1:-1,th=Math.atan2(Math.abs(cr),ux*vx+uy*vy);// k＝1：字在 T→另一端的左邊，弧往左凸
    const D=th<=Math.PI/4?th:Math.max(Math.PI/2-th,0.14),f=Math.atan2(vy,vx)+k*D;// D＝弧轉角的一半；f＝起點切線
    const at=s=>{const l=D<1e-6?d*s:d*Math.sin(D*s)/Math.sin(D),w=f-k*D*s;return[T[0]+l*Math.cos(w),T[1]+l*Math.sin(w)];};
    let lo=0,hi=1;for(let i=1;i<=64;i++)if(inn(at(i/64))){lo=(i-1)/64;hi=i/64;break;}
    for(let i=0;i<30;i++){const m=(lo+hi)/2;if(inn(at(m)))hi=m;else lo=m;}
    const s=Math.max(lo,0.02),S=at(s),bu=-k*Math.tan(D*s/2),l=Math.min(0.8*h,dist(T,S)*.4);// 0.02：端點被字蓋住時留一小段，字移開就會長回來
    if(rev){const y=f-2*k*D*s+Math.PI-k*0.45;return{av:[[S[0]+l*Math.cos(y),S[1]+l*Math.sin(y)],S,T.slice()],bu:[0,-bu,0]};}
    const z=f+k*0.45;return{av:[[T[0]+l*Math.cos(z),T[1]+l*Math.sin(z)],T.slice(),S],bu:[0,bu,0]};});}
/** 引線跟著字：每次存檔前做（同一個 ldr 剛好一條線一個字才做；複製出來重複的就不管） */
function leaderSync(){const T=new Map(),L=new Map(),D=new Map();
  for(const e of st.ents){if(!e.ldr||e.imp)continue;if(e.ldk==='d'){if(!D.has(e.ldr))D.set(e.ldr,[]);D.get(e.ldr).push(e);continue;}const m=e.t==='text'?T:e.t==='pline'?L:null;if(!m)continue;m.set(e.ldr,m.has(e.ldr)?null:e);}
  for(const[id,G]of D){const t=T.get(id);if(!t||G.length!==2||!G.every(e=>e.t==='pline'&&e.av&&e.av.length===3))continue;const rv=!!G[0].ldv,fx=rv?2:1,N=ldrTwo(t,G[0].av[fx],G[1].av[fx],rv);
    G.forEach((e,i)=>{const n=N[i];if(n&&n.av.some((p,j)=>dist(p,e.av[j])>1e-6)){e.av=n.av;e.bu=n.bu;plBuild(e);delete e.bb;}});}
  for(const[id,pl]of L){const t=T.get(id);if(!pl||!t||!Array.isArray(pl.pts))continue;const P=pl.pts;
    if(pl.ldk==='v'){if(P.length!==3)continue;const E=textEdge(t,[(P[0][0]+P[2][0])/2,(P[0][1]+P[2][1])/2]);if(E&&dist(E,P[1])>1e-6){P[1]=E;delete pl.bb;}}
    else{const S=pl.ldb&&P.length===3?P[1]:P[0],E=textEdge(t,S);if(!E)continue;const np=ldrSingle(S,E,pl.ldb&&P.length===3,t.h);
      if(np.length!==P.length||dist(np[np.length-1],P[P.length-1])>1e-6||dist(np[0],P[0])>1e-6){pl.pts=np;delete pl.bb;}}}}
function cmdLeader(p0,back,preset){return pointsCmd({name:'leader',back,
  init(){kp.setMode('la');if(p0)this.pts.push(p0.slice());},
  hint(){const n=this.pts.length;
    if(ldrKind()==='d')return[['兩邊弧線：點第一端（可鎖在線上）','兩邊弧線：點另一端','兩邊弧線：點放字的位置；✓＝自動放'][n]||'',!!cur];
    if(n===0)return[cur?'拖曳微調，再點一下確定起點':'引線註記：點要指的位置（可鎖在線上）',!!cur];
    if(n===1)return['點放字的位置，✓＝單點引線；或者點頂點、再點範圍終點＝範圍引線（V 字）',!!cur];
    return['範圍引線：點範圍的終點（可鎖在線上）；按 ✓ 就改成單點引線',!!cur];},
  onPoint(p){this.pts.push(p);if(this.pts.length===3)this.finish();},
  extraBtns(){const k=ldrKind();return[{t:'類型：'+LDR_KN[k],c:'mode'+(k!=='s'?' on':''),f:()=>{st.ldrKind={s:'a',a:'x',x:'d',d:'s'}[ldrKind()];delete st.ldrBarb;saveSettings();refreshCmd();schedule();}},...(k==='d'?[{t:'箭頭'+(st.ldrRev?'指字':'指外'),c:'mode'+(st.ldrRev?' on':''),f:()=>{st.ldrRev=!st.ldrRev;saveSettings();refreshCmd();schedule();}}]:[])];},
  ok(){if(this.fin)return;if(this.pts.length>=2)this.finish();else if(!this.pts.length)this.done();},
  finish(){if(this.pts.length<2)return;this.fin=true;ldrCtx={pts:this.pts.map(p=>p.slice()),back:this.back};this.pts=[];cur=null;ldrOpen(preset);},
  done(){if(this.back==='pen')startCmd(cmdPen());else endCmd();},
  cancel(){if(this.back==='pen'){startCmd(cmdPen());return false;}},
  preview(){const P=this.pts;if(ldrKind()==='d'){if(P.length===2&&cur)for(const n of ldrTwo(ldrText(preset||'文字文字',cur.p),P[0],P[1],!!st.ldrRev))if(n)drawTemp(plBuild({t:'pline',closed:false,av:n.av,bu:n.bu}),'#ff7ad9');for(const p of P)previewPath([p],null,false,true,'#ff7ad9');return;}// 兩端只畫點，中間不連線（使用者 2026-12-29：底下的橫線不要）
    previewPath(P,cur&&cur.p,false,false,'#ff7ad9');}
});}
/** 引線的字；給 c 時字框中心放在 c */
function ldrText(txt,c){const h=st.textH||1,t={t:'text',p:[0,0],h,rot:0,lines:txt.split('\n'),ha:0,y0:0,ls:h*1.667,wf:1,font:'txt',big:'chineset'};if(c){const r=textRect(t);t.p=[c[0]-(r[0]+r[1])/2,c[1]-(r[2]+r[3])/2];delete t.rc;}return t;}
function ldrOpen(preset){const box=$('ldrWords');box.innerHTML='';
  for(const w of ldrWords()){const b=document.createElement('button');b.textContent=w;b.style.cssText='padding:10px 16px;font-size:17px;flex:0 0 auto';
    let t=0,lp=false;b.addEventListener('pointerdown',()=>{lp=false;clearTimeout(t);t=setTimeout(()=>{lp=true;if(confirm(`從常用字刪掉「${w}」？`)){st.ldrWords=ldrWords().filter(x=>x!==w);saveSettings();ldrOpen($('ldrVal').value);}},600);});
    for(const ev of['pointerup','pointercancel','pointerleave'])b.addEventListener(ev,()=>clearTimeout(t));b.addEventListener('contextmenu',e=>e.preventDefault());
    b.onclick=()=>{if(lp){lp=false;return;}ldrPlace(w);};box.appendChild(b);}
  $('ldrVal').value=preset||'';openSheet('ldrSheet');}
$('ldrAdd').onclick=()=>{const v=$('ldrVal').value.trim();if(!v){toast('先在下面打字');return;}if(!ldrWords().includes(v)){st.ldrWords=ldrWords().concat([v]);saveSettings();}ldrOpen(v);toast(`「${v}」加到常用字`);};
$('ldrOk').onclick=()=>{const v=$('ldrVal').value.trim();if(!v){toast('點常用字，或打字');return;}ldrPlace(v);};
function ldrPlace(txt){const C0=ldrCtx;if(!C0||!txt)return;const P=C0.pts,V=P.length===3,h=st.textH||1,id='L'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  const fin=()=>{saveDraw();closeSheet('ldrSheet');ldrCtx=null;toast(`已放引線「${txt}」`,1500);if(C0.back==='pen')startCmd(cmdPen());else startCmd(cmdLeader());};
  if(ldrKind()==='d'){const[A,B]=P;let C=P[2];if(!C){const L=dist(A,B)||1,s=B[0]>=A[0]?1:-1;C=[(A[0]+B[0])/2-(B[1]-A[1])/L*s*3.5*h,(A[1]+B[1])/2+(B[0]-A[0])/L*s*3.5*h];}// 沒點放字處：放在兩端中間、往上（左）3.5 個字高
    const t=ldrText(txt,C);t.ldr=id;snapshot();const rv=!!st.ldrRev;for(const n of ldrTwo(t,A,B,rv))if(n)addEnt(plBuild(Object.assign({t:'pline',closed:false,av:n.av,bu:n.bu,ldr:id,ldk:'d'},rv?{ldv:1}:{})));addEnt(t);fin();return;}
  const t=ldrText(txt);t.ldr=id;
  // 字放在末端（V 字是頂點）外側：沿著「起點→末端」（V 字是「起終點中點→頂點」）的方向，字框外緣剛好在末端
  const E=P[1],q=V?[(P[0][0]+P[2][0])/2,(P[0][1]+P[2][1])/2]:P[0],u=ldrU(q,E),rc=textRect(t),cx=(rc[0]+rc[1])/2,cy=(rc[2]+rc[3])/2,hw=(rc[1]-rc[0])/2,hh=(rc[3]-rc[2])/2;
  const s=Math.min(Math.abs(u[0])>1e-9?hw/Math.abs(u[0]):Infinity,Math.abs(u[1])>1e-9?hh/Math.abs(u[1]):Infinity),g=0.3*h;
  t.p=[E[0]+u[0]*(s+g)-cx,E[1]+u[1]*(s+g)-cy];delete t.rc;
  const K=ldrKind(),ab=!V&&K==='a';
  const pl=V?{t:'pline',pts:P.map(p=>p.slice()),closed:false,ldr:id,ldk:'v'}:{t:'pline',pts:ldrSingle(P[0],P[1],ab,h),closed:false,ldr:id,ldk:'s',ldb:ab};
  snapshot();addEnt(pl);addEnt(t);
  if(!V&&K==='x'){const S=P[0],k=h/2;addEnt({t:'line',a:[S[0]-k,S[1]-k],b:[S[0]+k,S[1]+k],ldr:id,ldx:1});addEnt({t:'line',a:[S[0]-k,S[1]+k],b:[S[0]+k,S[1]-k],ldr:id,ldx:1});}fin();}

/* ---------- 測面積（2026-11-29）：手點圍範圍（不自動找封閉區域：會漏縫拉到別處） ---------- */
const PING=3.305785;// 1 坪＝400/121 m²
function areaTxt(a){return`${a<100?a.toFixed(2):a.toFixed(1)} m²（${(a/PING).toFixed(2)} 坪）`;}
function cmdArea(){return pointsCmd({name:'marea',
  init(){kp.setMode('la');},
  hint(){const P=this.pts.concat(cur?[cur.p]:[]);if(!P.length&&this.res)return this.res;if(P.length<3)return[P.length?`測面積：已 ${this.pts.length} 點，點下一點（可鎖點）；↶ 退回上一點`:(cur?'拖曳微調，再點一下':'測面積：一點一點圍出範圍（可鎖點）'),!!cur];
    return[`面積 ${areaTxt(polyArea(P))}\n周長 ${fmt(polyLen(P,true))} m　（${P.length} 點，✓ 結束）`,'big'];},
  onPoint(p){this.pts.push(p);},
  ok(){const P=this.pts;if(P.length<3){endCmd();return;}const a=polyArea(P),t=areaTxt(a),L=polyLen(P,true),pts=P.map(p=>p.slice());
    startCmd(cmdArea());cmd.last=pts;
    cmd.res=[`測面積結果：${t}　周長 ${fmt(L)} m`,true,{t:'標到圖上',f:()=>startCmd(cmdLeader(null,null,`${a<100?a.toFixed(2):a.toFixed(1)} m²`))}];refreshCmd();},
  preview(){const P=this.pts.concat(cur?[cur.p]:[]);
    if(P.length>=3){ctx.save();ctx.fillStyle='rgba(79,224,255,.12)';ctx.beginPath();P.forEach((p,i)=>{const q=toS(p);i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]);});ctx.closePath();ctx.fill();ctx.restore();}
    previewPath(this.pts,cur&&cur.p,this.pts.length+(cur?1:0)>=3,true,'#4fe0ff');
    if(this.last&&!this.pts.length&&!cur)previewPath(this.last,null,true,true,'#4fe0ff');}
});}

/* ---------- 光線法（2026-11-29）：測站、後視（和放樣共用 st.stake）→ 輸入水平角（度分秒，從後視順時針，HR）＋水平距離 → 畫點 ----------
   只是現場確認打到哪裡（正式成果回電腦算）；距離就是 TS06 螢幕上的水平距離，不做斜距化算。 */
/** 度分秒字串 → 度：123.4530＝123°45'30"（從字串拆，不用浮點拆，免得 30 秒變 29.9999）；也接受「123 45 30」「123°45'30"」 */
function dmsParse(s0){let s=String(s0||'').trim();if(!s)return null;const neg=s.startsWith('-');s=s.replace(/^-/,'').replace(/[°'"′″]/g,' ').trim();let d,m=0,sec=0;
  if(/\s/.test(s)){const a=s.split(/\s+/).map(Number);if(a.some(x=>!isFinite(x)))return null;d=a[0];m=a[1]||0;sec=a[2]||0;}
  else{const mt=s.match(/^(\d+)(?:\.(\d*))?$/);if(!mt)return null;d=+mt[1];const f=(mt[2]||'').padEnd(4,'0');m=+f.slice(0,2);sec=+(f.slice(2,4)+(f.length>4?'.'+f.slice(4):''));}
  if(!(m<60)||!(sec<60))return null;const v=d+m/60+sec/3600;return neg?-v:v;}
let polarCmd=null;
function cmdPolar(){stakeSync();const S=st.stake||{};return polarCmd=pointsCmd({name:'polar',live:true,keypad:'xy',
  stage:S.S&&S.B?'P':'S',run:[],pl:null,
  init(){if(this.stage==='P'){kp.hidden=true;kp.hide();toast('沿用放樣的測站、後視；要換站按「換測站」',2500);setTimeout(()=>polarOpen(),50);}},
  hint(){const nm=cur&&cur.snap&&cur.snap.nm?`${cur.snap.nm}　`:'';
    if(this.stage==='S')return[cur?`測站：${nm}這一點，按 ✓ 確定`:'光線法：點測站（可鎖點，也可以輸入坐標），按 ✓ 確定',true];
    if(this.stage==='B')return[cur?`後視：${nm}這一點，按 ✓ 確定`:'光線法：點後視，按 ✓ 確定',true];
    return[`光線法：輸入水平角（從後視順時針）和水平距離，按「畫點」　已畫 ${this.run.length} 點`,true];},
  ok(){if(this.stage==='P'){endCmd();return;}if(!cur)return;const p=cur.p.slice(),nm=cur.snap&&cur.snap.nm||'';
    if(this.stage==='S'){const z=curZ();st.stake={S:p,Sn:nm,Sz:z};if(z==null&&this.name==='stake')toast('測站沒有高程：要看天頂距、斜距請按「高程」輸入',3500);this.stage='B';cur=null;kp.unlockAll();saveSettings();refreshCmd();schedule();return;}
    if(Math.hypot(p[0]-st.stake.S[0],p[1]-st.stake.S[1])<1e-6){toast('後視不能跟測站同一點');return;}
    st.stake.B=p;st.stake.Bn=nm;this.stage='P';cur=null;kp.hidden=true;kp.hide();saveSettings();
    toast(`後視距離 ${Math.hypot(p[0]-st.stake.S[0],p[1]-st.stake.S[1]).toFixed(3)} m`,2000);refreshCmd();schedule();polarOpen();},
  onPoint(){},
  extraBtns(){const B=[];if(this.stage!=='S')B.push({t:'換測站',f:()=>{this.stage='S';this.run=[];this.pl=null;cur=null;kp.show('xy');closeSheet('polarSheet');refreshCmd();schedule();}});
    if(this.stage==='P')B.push({t:'輸入角距',f:()=>polarOpen()});return B;},
  cleanup(){closeSheet('polarSheet');polarCmd=null;},
  preview(){const k=st.stake||{};ctx.save();
    const mark=(p,sq,lab)=>{const s=toS(p);ctx.fillStyle='#3d9bff';ctx.beginPath();if(sq)ctx.rect(s[0]-6,s[1]-6,12,12);else{ctx.moveTo(s[0],s[1]-9);ctx.lineTo(s[0]+8,s[1]+6);ctx.lineTo(s[0]-8,s[1]+6);ctx.closePath();}ctx.fill();ctx.font='bold 13px sans-serif';ctx.fillText(lab,s[0]+9,s[1]-6);};
    if(this.stage!=='S'&&k.S){if(k.B&&this.stage==='P'){const a=toS(k.S),b=toS(k.B);ctx.strokeStyle='#3d9bff';ctx.lineWidth=1.5;ctx.setLineDash([8,6]);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();ctx.setLineDash([]);mark(k.B,true,'後視');}mark(k.S,false,'測站');}
    this.run.forEach((p,i)=>{const s=toS(p);ctx.strokeStyle='#ffcc33';ctx.lineWidth=2;ctx.beginPath();ctx.arc(s[0],s[1],6,0,TAU);ctx.moveTo(s[0]-9,s[1]);ctx.lineTo(s[0]+9,s[1]);ctx.moveTo(s[0],s[1]-9);ctx.lineTo(s[0],s[1]+9);ctx.stroke();
      ctx.font='bold 12px sans-serif';ctx.fillStyle='#ffcc33';ctx.fillText(String(i+1),s[0]+8,s[1]-8);});
    ctx.restore();}});}
function polarOpen(){const c=polarCmd;if(!c)return;$('polLink').textContent=st.polLink?'連成線：開':'連成線：關';$('polInfo').textContent=c.run.length?`已畫 ${c.run.length} 點；最後一點 E ${fmt(c.run[c.run.length-1][0])}　N ${fmt(c.run[c.run.length-1][1])}`:'測站、後視已設好（後視方向＝0°）';
  openSheet('polarSheet');setTimeout(()=>{try{$('polA').focus();}catch(_){}},150);}
$('polLink').onclick=()=>{st.polLink=!st.polLink;saveSettings();if(polarCmd)polarCmd.pl=null;$('polLink').textContent=st.polLink?'連成線：開':'連成線：關';};
$('polOk').onclick=()=>{const c=polarCmd,k=st.stake||{};if(!c||!k.S||!k.B){closeSheet('polarSheet');return;}
  const A=dmsParse($('polA').value),D=parseFloat($('polD').value);
  if(A==null){toast('水平角格式不對：例如 123.4530＝123°45\'30"（分、秒要小於 60）',3500);return;}
  if(!(D>0)){toast('水平距離要大於 0');return;}
  const az=(stakeAz(k.S,k.B)+A)*Math.PI/180,p=[k.S[0]+D*Math.sin(az),k.S[1]+D*Math.cos(az)];
  snapshot();addEnt({t:'point',p:p.slice()});
  if(st.polLink&&c.run.length){if(c.pl&&st.ents.includes(c.pl))c.pl.pts.push(p.slice());else{c.pl={t:'pline',pts:[c.run[c.run.length-1].slice(),p.slice()],closed:false};addEnt(c.pl);}delete c.pl.bb;}
  c.run.push(p);saveDraw();$('polA').value='';$('polD').value='';
  $('polInfo').textContent=`第 ${c.run.length} 點：角 ${stakeDms(A)}　距離 ${D.toFixed(3)} m → E ${fmt(p[0])}　N ${fmt(p[1])}`;
  refreshCmd();schedule();setTimeout(()=>{try{$('polA').focus();}catch(_){}},50);};
// 把經緯度丟給 Google 地圖導航（不用金鑰）；App 裡交給手機開 Google 地圖，網頁版開新分頁
function openNav(la,lo){const u=`https://www.google.com/maps/dir/?api=1&destination=${la.toFixed(7)},${lo.toFixed(7)}&travelmode=driving`;
  if(NATIVE||isApp){location.href=u;return;}const w=window.open(u,'_blank');if(!w)location.href=u;}
// 街景：Google 地圖的街景畫面（不用金鑰）；附近沒有街景時由 Google 地圖自己處理
// Google Earth（2026-11-26）：手機裝了 Earth App 通常直接開 App，沒裝或在電腦上開網頁版；search＝在那一點插針
function openEarth(la,lo){const a=la.toFixed(7),o=lo.toFixed(7),u=`https://earth.google.com/web/search/${a},${o}/@${a},${o},0a,200d,35y,0h,0t,0r`;
  if(NATIVE||isApp){location.href=u;return;}const w=window.open(u,'_blank');if(!w)location.href=u;}
function openPano(la,lo){const u=`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${la.toFixed(7)},${lo.toFixed(7)}`;
  if(NATIVE||isApp){location.href=u;return;}const w=window.open(u,'_blank');if(!w)location.href=u;}
// pin（2026-11-25）：選取模式長按圖上任一處叫出來，不開鍵盤，街景放第一顆；拖曳可以微調位置
// back＝'pen'：從手寫長按叫出來的，結束後回到手寫
function cmdCoord(ll,pin,back){return pointsCmd({name:pin?'pin':ll?'ll':'xy',live:true,keypad:pin?null:'xy',back,
  base(){return null;},
  hint(){if(!cur)return[ll?'經緯度：點圖上任一點（可拖曳、可鎖點，或輸入坐標）':'點坐標：點圖上任一點（可拖曳、可鎖點）',false];
    const p=cur.p;if(!ll)return[`X ${fmt(p[0])}\nY ${fmt(p[1])}`,'big'];
    const[la,lo]=tm2ll(p[0],p[1],st.lon0);return[`${dmsLL(la,'N','S')}\n${dmsLL(lo,'E','W')}`,'big'];},
  extraBtns(){return cur?[{t:'複製',f:()=>{const p=cur.p;let t;if(ll){const[la,lo]=tm2ll(p[0],p[1],st.lon0);t=`${dmsLL(la,'N','S')} ${dmsLL(lo,'E','W')}`;}else t=`${fmt(p[0])},${fmt(p[1])}`;
      (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('已複製：'+t)).catch(()=>toast(t,4000));}},
    ...(ll?[{t:'導航',f:()=>{const[la,lo]=tm2ll(cur.p[0],cur.p[1],st.lon0);openNav(la,lo);}},{t:'街景',f:()=>{const[la,lo]=tm2ll(cur.p[0],cur.p[1],st.lon0);openPano(la,lo);}}]:[]),
    ...(pin?[{t:'地球',f:()=>{const[la,lo]=tm2ll(cur.p[0],cur.p[1],st.lon0);openEarth(la,lo);}},{t:'文字',f:()=>{openTextDlg(cur.p.slice());textCtx.after=()=>this.done();}},{t:'引線',f:()=>{const p=cur.p.slice(),b=this.back;startCmd(cmdLeader(p,b));}}]:[])].sort((a,b)=>{if(!pin)return 0;const r=t=>({街景:0,地球:1})[t]??2;return r(a.t)-r(b.t);}):pin?[]:[{t:'複製',d:1},...(ll?[{t:'導航',d:1},{t:'街景',d:1}]:[])];},
  onPoint(){},done(){if(this.back==='pen')startCmd(cmdPen());else endCmd();},ok(){this.done();},cancel(){if(this.back==='pen'){startCmd(cmdPen());return false;}}
});}

/* ---- 選取物件的共用步驟 ---- */
function selectStage(o){const x=o.extra||{};boxArm=false;return{kind:'select',name:x.name||o.name,filter:x.filter||o.filter,group:!!x.group,
  extraBtns(){return[{t:boxArm?'框選中':'框選',c:'mode'+(boxArm?' on':''),f:()=>{boxArm=!boxArm;refreshCmd();}},...(boxArm?[{t:st.boxLasso?'套索':'矩形',c:'mode'+(st.boxLasso?' on':''),f:()=>{st.boxLasso=!st.boxLasso;saveSettings();refreshCmd();}}]:[]),{t:st.lockBase?'底圖已鎖':'鎖定底圖',c:'mode'+(st.lockBase?' on':''),f:()=>{lockBaseToggle();refreshCmd();}},...(o.extraBtns?o.extraBtns():[])];},
  hint:o.hint||function(){return[`${o.title}：${boxArm?(st.boxLasso?'按住圈範圍':'拖曳畫框'):'點選物件'}，已選 ${selCount()}，選好按 ✓\n${x.group?'底圖也可以，圖塊會整個選起來。':''}再點一次取消。按「框選」再拖曳可一次選一片：往右拉選框內的、往左拉碰到就選`,selSet.size>0];},
  ok:o.ok||function(){if(!selSet.size){toast('還沒選物件');return;}o.next();}};}
const ownOnly=e=>!e.imp;
// 圖塊（從底圖複製來、帶 gb 的一組）裡的線不能單獨改：修剪、延伸、打斷、接合、夾點都擋（2026-11-23 使用者：除非進圖塊編輯，不然圖塊不能動）
const blkLocked=e=>!!(e&&!e.imp&&e.og&&e.gb);
let grpIdx=null;
function groupOf(e){if(nativeOn&&e.g){const a=imp.filter(x=>x.g===e.g);return a.concat(nativeGroup(e.g));}if(!grpIdx){grpIdx=new Map();for(const x of imp)if(x.g){let a=grpIdx.get(x.g);if(!a)grpIdx.set(x.g,a=[]);a.push(x);}}return grpIdx.get(e.g)||[e];}
// 底圖物件複製成自己的：放到目前圖層、顏色隨圖層，保留線型
/* 圖塊：底圖的用 g 綁在一起；複製成自己的以後用 og 綁（點一下整組選、整組移動刪除） */
const newOg=()=>'o'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function ogOf(e,gm){const k=e.imp?(e.g?'i'+e.g:''):(e.og?'o'+e.og:'');if(!k||!gm)return null;if(!gm.has(k))gm.set(k,newOg());return gm.get(k);}
function ownGroup(e){return st.ents.filter(x=>x.og===e.og);}
function grpOf(e){return e.imp&&e.g?groupOf(e):(!e.imp&&e.og)?ownGroup(e):[e];}
/** 選了幾個：一個圖塊算 1 個 */
function selCount(){const k=new Set();for(const e of selSet)k.add(e.imp&&e.g?'i'+e.g:(!e.imp&&e.og)?'o'+e.og:e);return k.size;}
/** 底圖圖塊的插入點：讀檔時有就用；原生版另外跟原生要（同一個圖塊只問一次） */
const insCache=new Map(),blkCache=new Map();
// 底圖圖塊的名稱、旋轉、比例、法向（原生 v6 起才有；2026-11-23：複製過來要匯出成同一個圖塊）
function impBlk(e){if(!e.imp||!e.g||!nativeOn)return null;if(blkCache.has(e.g))return blkCache.get(e.g);let b=null;try{b=JSON.parse(CadNative.groupBlk(e.g));}catch(_){b=null;}blkCache.set(e.g,b);return b;}
function impIns(e){if(e.gi)return e.gi;if(!e.imp||!e.g)return null;if(insCache.has(e.g))return insCache.get(e.g);let p=null;
  for(const x of groupOf(e))if(x.gi){p=x.gi;break;}
  if(!p&&nativeOn){try{p=JSON.parse(CadNative.groupIns(e.g));}catch(_){p=null;}}insCache.set(e.g,p);return p;}
/** 鎖點用：游標附近圖塊的插入點（底圖圖塊、自己複製或插入的圖塊）。圖塊的線可能離插入點有段距離，所以往外多找 3m */
function insSnapCands(w,tol){const R=Math.max(tol,3),seen=new Set(),out=[];
  for(const e of snapEnts(w,R)){let k,p;if(e.imp&&e.g){k='i'+e.g;if(seen.has(k))continue;seen.add(k);p=impIns(e);}else if(!e.imp&&e.og&&e.gi){k='o'+e.og;if(seen.has(k))continue;seen.add(k);p=e.gi;}else continue;
    if(p&&Math.abs(p[0]-w[0])<=tol&&Math.abs(p[1]-w[1])<=tol)out.push(p);}return out;}
function ownCopy(e,gm){const c=JSON.parse(JSON.stringify(e));delete c.bb;const og=ogOf(e,gm);if(e.imp&&e.g&&!c.gi){const p=impIns(e);if(p)c.gi=p.slice();}if(e.imp&&e.g&&!c.gb){const b=impBlk(e);if(b)c.gb=Object.assign({},b);}// 複製的圖塊帶著插入點
  if(c.imp){delete c.imp;delete c.g;delete c.c;delete c._sg;delete c.rc;c.ly=st.cur;if(c.lt==='BYLAYER'||c.lt==='BYBLOCK')delete c.lt;}
  if(og)c.og=og;else delete c.og;return c;}

/* ---------- 框選：往右拉＝框內的（window），往左拉＝碰到就選（crossing） ---------- */
let boxArm=false,boxNow=null,boxPath=null;
let mkBoxArm=false;// 區域檢查列的「框」（2026-12-11）：下一次拖曳只框區域檢查標記（矩形／套索跟 st.boxLasso）// boxPath：套索（st.boxLasso）時手指拖過的螢幕座標
/** 點在多邊形（[[x,y]…]）裡 */
function inPoly(P,x,y){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;}
/** 物件整個在多邊形裡（套索＝窗選）：線看每個頂點，文字看外框四角 */
function entInPoly(e,P){if(e.t==='text'){const b=e.bb||entBox(e);return inPoly(P,b[0],b[1])&&inPoly(P,b[2],b[1])&&inPoly(P,b[0],b[3])&&inPoly(P,b[2],b[3]);}
  if(e.t==='point'&&e.p)return inPoly(P,e.p[0],e.p[1]);const Q=entPolys(e);if(!Q.length)return false;for(const q of Q)for(const p of q)if(!inPoly(P,p[0],p[1]))return false;return true;}
function entPolys(e){
  switch(e.t){
    case'line':case'dim':return[[e.a,e.b]];
    case'pline':return[e.closed?e.pts.concat([e.pts[0]]):e.pts];
    case'ink':return[e.pts];
    case'circle':case'arc':{const a0=e.t==='arc'?e.a0:0,sw=e.t==='arc'?sweepOf(e.a0,e.a1):TAU,n=Math.max(8,Math.ceil(sw/TAU*64)),P=[];
      for(let i=0;i<=n;i++){const a=a0+sw*i/n;P.push([e.o[0]+e.r*Math.cos(a),e.o[1]+e.r*Math.sin(a)]);}return[P];}
    default:{const b=e.bb||entBox(e);return[[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]],[b[0],b[1]]]];}
  }
}
function segHitsRect(a,b,R){// Liang–Barsky
  let t0=0,t1=1;const dx=b[0]-a[0],dy=b[1]-a[1];
  for(const[pp,q]of[[-dx,a[0]-R[0]],[dx,R[2]-a[0]],[-dy,a[1]-R[1]],[dy,R[3]-a[1]]]){
    if(pp===0){if(q<0)return false;continue;}const t=q/pp;if(pp<0){if(t>t1)return false;if(t>t0)t0=t;}else{if(t<t0)return false;if(t<t1)t1=t;}}
  return true;
}
function boxHit(e,R,cross){
  const b=e.bb||entBox(e);if(!b.every(isFinite))return false;
  if(!cross)return b[0]>=R[0]&&b[2]<=R[2]&&b[1]>=R[1]&&b[3]<=R[3];
  if(b[2]<R[0]||b[0]>R[2]||b[3]<R[1]||b[1]>R[3])return false;
  if(b[0]>=R[0]&&b[2]<=R[2]&&b[1]>=R[1]&&b[3]<=R[3])return true;
  if(e.t==='text'||e.t==='point')return true;
  for(const P of entPolys(e))for(let i=0;i+1<P.length;i++)if(segHitsRect(P[i],P[i+1],R))return true;
  return false;
}
function boxSelect(s0,s1,poly){// poly：套索的世界座標多邊形（有的話用套索、整個在裡面才算）
  let R,cross=false;if(poly){R=[1e18,1e18,-1e18,-1e18];for(const p of poly){R[0]=Math.min(R[0],p[0]);R[1]=Math.min(R[1],p[1]);R[2]=Math.max(R[2],p[0]);R[3]=Math.max(R[3],p[1]);}}
  else{const a=toW(s0),b=toW(s1);R=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])];cross=s1[0]<s0[0];}
  const f=cmd&&cmd.filter;let n=0;const ok=e=>(!f||f(e))&&!(st.lockBase&&e.imp)&&(poly?entInPoly(e,poly):boxHit(e,R,cross));
  for(const e of st.ents)if(ownShown(e)&&ok(e)&&!selSet.has(e)){selSet.add(e);n++;}
  if(!st.lockBase&&(!f||f({imp:1,t:'line',a:[0,0],b:[0,0]}))){
    const L=grid?queryImp(R[0],R[1],R[2],R[3]):imp;for(const e of L)if(pickable(e)&&ok(e)&&!selSet.has(e)){selSet.add(e);n++;}
    if(nativeOn)for(const e of nativeNear(R[0],R[1],R[2],R[3],200000))if(pickable(e)&&ok(e)&&!selSet.has(e)){selSet.add(e);n++;}
  }
  for(const e of [...selSet])if(!e.imp&&e.og)for(const x of ownGroup(e))selSet.add(x);// 自己的圖塊碰到一部分就整組
  toast(`${poly?'套索內':cross?'碰到框':'框內'}選到 ${n} 個`,1200);
}

/* ---------- 剪貼簿：複製到剪貼簿（含底圖，保留圖層、顏色、線型）、原座標貼上 ---------- */
let clip=null;const _aciC=new Map();
function hexAci(h){if(h==null)return 7;h=String(h);if(_aciC.has(h))return _aciC.get(h);
  const v=parseInt(h.replace('#',''),16);if(!isFinite(v))return 7;const r=v>>16&255,g=v>>8&255,b=v&255;let bi=7,bd=1e9;
  for(let i=1;i<=255;i++){const w=parseInt(aciHex(i).slice(1),16),d=((w>>16&255)-r)**2+((w>>8&255)-g)**2+((w&255)-b)**2;if(d<bd){bd=d;bi=i;}if(!d)break;}
  _aciC.set(h,bi);return bi;}
function clipCopy(e,gm){const c=JSON.parse(JSON.stringify(e));const og=ogOf(e,gm);if(og)c.og=og;if(e.imp&&e.g&&!c.gi){const p=impIns(e);if(p)c.gi=p.slice();}if(e.imp&&e.g&&!c.gb){const b=impBlk(e);if(b)c.gb=Object.assign({},b);}
  if(c.imp){for(const k of['imp','g','c','_sg','rc','nid','bb','nt','ti'])delete c[k];c.ci=hexAci(e.c);if(c.lt==='BYLAYER'||c.lt==='BYBLOCK')delete c.lt;if(!c.ly)c.ly='0';}
  else{delete c._sg;delete c.rc;}
  return c;}
function cmdCopyClip(){return selectStage({title:'複製到剪貼簿',verb:'複製',next(){
  const gm=new Map(),ents=[...selSet].map(e=>clipCopy(e,gm)),lys=new Map();
  for(const e of ents)if(!lys.has(e.ly)){const L=st.layers.find(l=>l.name===e.ly),I=impLayers.find(l=>l.name===e.ly);lys.set(e.ly,L?{name:L.name,ci:L.ci,lt:L.lt}:{name:e.ly,ci:I?hexAci(I.c):(e.ci||7),lt:'CONTINUOUS'});}
  clip={ents,layers:[...lys.values()]};DS.set('clip',JSON.stringify(clip),ents.length);
  toast(`已複製 ${ents.length} 個到剪貼簿（換到別張圖用「原座標貼上」）`,3000);endCmd();
},extra:{name:'copyclip',group:true,filter:e=>!0}});}
function cmdPasteOrig(){
  if(!clip){try{clip=JSON.parse(DS.get('clip')||'null');}catch(_){}}
  if(!clip||!clip.ents||!clip.ents.length){toast('剪貼簿是空的，先用「複製到剪貼簿」');return null;}
  if(cmd)endCmd();snapshot();const was=st.ents.length;
  for(const L of clip.layers||[])if(!st.layers.some(l=>l.name===L.name))st.layers.push({name:L.name,ci:L.ci||7,lt:L.lt||'CONTINUOUS',on:true});
  const add=JSON.parse(JSON.stringify(clip.ents)),gm=new Map();for(const e of add)if(e.og){if(!gm.has(e.og))gm.set(e.og,newOg());e.og=gm.get(e.og);}st.ents.push(...add);/* 每次貼上都是新的一組 */saveSettings();saveDraw();
  if(!was&&!imp.length&&!nativeOn)zoomFit();
  toast(`已在原座標貼上 ${add.length} 個`,2000);schedule();return null;
}

/* ---------- 空白圖：不載底圖、自己命名，畫的東西另外存 ---------- */
let blankName='';
function dropBase(){if(NATIVE){nativeOn=false;nFit=null;nCache.clear();try{CadNative.clearBase();}catch(_){}}imp=[];grpIdx=null;insCache.clear();blkCache.clear();grid=null;impLayers=[];hidLy.clear();offLy.clear();frzLy.clear();impName='';syncHid();invalidateBase();}
async function openBlank(name){
  const key0='blank:'+name;await openKey(key0);saveDrawNow();dropBase();blankName=name;const key='blank:'+name;loadDraw(key);endCmd();
  let L=recentList().filter(x=>x.key!==key);L=[{key,name,blank:true,size:0,t:Date.now()},...L];
  const C=recentCut(L);for(const x of C.drop)if(!x.native)idbFile('f:'+x.key,null);
  recentSave(C.keep);DS.lsSet('simplecad.lastKey',key);
  if(st.ents.length)zoomFit();else schedule();
  if($('drawInfo'))$('drawInfo').textContent='空白圖：'+name;toast('已開空白圖「'+name+'」',1500);
}
function newBlank(){const d=new Date(),z=n=>String(n).padStart(2,'0');
  const v=window.prompt('空白圖名稱',`空白圖_${d.getMonth()+1}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}`);
  if(v==null)return;const name=v.trim();if(!name){toast('名稱不能空白');return;}
  if(recentList().some(x=>x.key==='blank:'+name)&&!window.confirm('已經有「'+name+'」，要直接開它嗎？'))return;
  closeSheet('fileSheet');openBlank(name);}

/* 移動 / 複製 */
function cmdMove(copy){
  const title=copy?'複製':'移動';
  return selectStage({title,verb:title,next(){
    const sel=[...selSet];
    startCmdKeep(pointsCmd({name:copy?'copy':'move',init(){kp.setMode('la');},
      hint(){return this.pts.length?[`${title}：點目的點，或輸入距離、角度`+(copy?'（可連續複製，✓ 結束）':''),true]:[cur?`${title}：拖曳微調，再點一下確定基準點`:`${title}：點基準點`,!!cur];},
      onPoint(p){if(!this.pts.length){this.pts.push(p);return;}const b=this.pts[0],dx=p[0]-b[0],dy=p[1]-b[1];
        snapshot();if(copy){const gm=new Map();for(const e of sel){const c=ownCopy(e,gm);xform(c,q=>[q[0]+dx,q[1]+dy],0);st.ents.push(c);}}
        else for(const e of sel)xform(e,q=>[q[0]+dx,q[1]+dy],0);
        saveDraw();if(!copy){endCmd();toast('已移動');}},
      base(){return this.pts.length?this.pts[0]:null;},
      carry(){return this.pts.length>0;},
      ok(){endCmd();},
      preview(){if(this.pts.length&&cur){const b=this.pts[0],dx=cur.p[0]-b[0],dy=cur.p[1]-b[1];ctx.globalAlpha=.9;for(const e of sel){const c=JSON.parse(JSON.stringify(e));xform(c,q=>[q[0]+dx,q[1]+dy],0);drawTemp(c);}ctx.globalAlpha=1;previewPath([b],cur.p,false,true);}}
    }));
  },extra:{name:copy?'copy':'move',filter:copy?null:ownOnly,group:copy}});
}
function startCmdKeep(c){const keep=new Set(selSet);startCmd(c);selSet=keep;schedule();}
/* 旋轉 */
/* 旋轉：點中心，再點方向或輸入角度；「參考」＝點兩點量出原方向，再點（或輸入）新方向，轉兩者的差（像 CAD 的 R） */
function cmdRotate(){return selectStage({title:'旋轉',verb:'旋轉',next(){
  const sel=[...selSet];let ref=null,refA=null;
  const angAt=(b,p)=>{const A=kp.num('A');if(A!=null)return rad(A)-(refA??0);return Math.atan2(p[1]-b[1],p[0]-b[0])-(refA??0);};
  const apply=a=>{snapshot();for(const e of sel)rotEnt(e,b0(),a);saveDraw();endCmd();toast('已旋轉');};let b0=()=>null;
  startCmdKeep(pointsCmd({name:'rot',init(){kp.setMode('xy');b0=()=>this.pts[0];},
    hint(){if(!this.pts.length)return[cur?'旋轉：拖曳微調，再點一下確定旋轉中心':'旋轉：點旋轉中心',!!cur];
      if(ref&&ref.length===0)return['旋轉（參考）：點參考第一點',!!cur];if(ref&&ref.length===1)return['旋轉（參考）：點參考第二點',!!cur];
      if(ref)return['旋轉（參考）：點新的方向點，或在「角度」輸入新方向的角度',true];
      return['旋轉：點一點決定角度，或在「角度」輸入旋轉度數（逆時針為正）；要對齊就按「參考」',true];},
    extraBtns(){return this.pts.length?[{t:ref?'參考中':'參考',c:'mode'+(ref?' on':''),f:()=>{if(ref){ref=null;refA=null;kp.setMode('la');}else{ref=[];kp.setMode('xy');}refreshCmd();}}]:[];},
    onPoint(p){if(!this.pts.length){this.pts.push(p);kp.setMode('la');return;}
      if(ref&&ref.length<2){ref.push(p);if(ref.length===2){refA=Math.atan2(ref[1][1]-ref[0][1],ref[1][0]-ref[0][0]);kp.setMode('a');}refreshCmd();return;}
      apply(angAt(this.pts[0],p));},
    base(){if(ref&&ref.length===1)return ref[0];return this.pts.length?this.pts[0]:null;},
    ok(){if(this.pts.length&&kp.num('A')!=null&&(!ref||ref.length===2))apply(angAt(this.pts[0],this.pts[0]));},
    preview(){if(!this.pts.length||!cur)return;const b=this.pts[0];
      if(ref&&ref.length<2){if(ref.length===1)previewPath([ref[0]],cur.p,false,true);return;}
      const a=angAt(b,cur.p);ctx.globalAlpha=.6;sel.forEach(e=>{const c=JSON.parse(JSON.stringify(e));rotEnt(c,b,a);drawTemp(c);});ctx.globalAlpha=1;previewPath([b],cur.p,false,true);}
  }));
},extra:{name:'rot',filter:ownOnly}});}
/* 鏡射（2026-12-02）：點鏡射線的兩點；預設保留原物件（同 AutoCAD），「刪除原物件」可切換。文字照樣正著讀（同 MIRRTEXT＝0） */
function mirEnt(e,p1,p2){const dx=p2[0]-p1[0],dy=p2[1]-p1[1],L=dx*dx+dy*dy;if(L<1e-12)return;const th=Math.atan2(dy,dx);
  const f=q=>{const t=((q[0]-p1[0])*dx+(q[1]-p1[1])*dy)/L,fx=p1[0]+t*dx,fy=p1[1]+t*dy;return[2*fx-q[0],2*fy-q[1]];};
  const a0=e.a0,a1=e.a1,r0=e.rot||0;xform(e,f,0);
  if(e.t==='arc'){e.a0=2*th-a1;e.a1=2*th-a0;}// 反射後方向相反：起訖對調保持逆時針
  if(e.bu)e.bu=e.bu.map(b=>-(b||0));// 聚合線的弧：凸度反號
  if(e.t==='dim'&&e.off)e.off=-e.off;
  if(e.t==='text'){let r=2*th-r0;r=Math.atan2(Math.sin(r),Math.cos(r));if(Math.cos(r)<-1e-9)r=Math.atan2(-Math.sin(r),-Math.cos(r));e.rot=Math.abs(r)<1e-12?0:r;}// 字不反過來：倒著的轉 180°
  if(e.gb){const ez=e.gb.ez<0?-1:1;e.gb.r=ez*(2*th)-e.gb.r;e.gb.sy=-(e.gb.sy||1);}}
function cmdMirror(){return selectStage({title:'鏡射',verb:'鏡射',next(){
  const sel=[...selSet];let del=localStorage.getItem('mirDel')==='1';
  startCmdKeep(pointsCmd({name:'mirror',init(){kp.setMode('la');},
    hint(){return this.pts.length?['鏡射：點鏡射線的第二點，或輸入距離、角度'+(del?'（會刪除原物件）':'（保留原物件）'),true]:[cur?'鏡射：拖曳微調，再點一下確定鏡射線第一點':'鏡射：點鏡射線的第一點',!!cur];},
    extraBtns(){return[{t:del?'刪除原物件':'保留原物件',c:'mode'+(del?' on':''),f:()=>{del=!del;localStorage.setItem('mirDel',del?'1':'0');refreshCmd();}}];},
    onPoint(p){if(!this.pts.length){this.pts.push(p);return;}const a=this.pts[0];if(dist(a,p)<1e-6){toast('兩點太近');return;}
      snapshot();const gm=new Map();for(const e of sel){if(del){mirEnt(e,a,p);}else{const c=ownCopy(e,gm);mirEnt(c,a,p);st.ents.push(c);}}
      saveDraw();endCmd();toast(del?`已鏡射 ${sel.length} 個（原物件刪除）`:`已鏡射 ${sel.length} 個`);},
    base(){return this.pts.length?this.pts[0]:null;},
    preview(){if(!this.pts.length||!cur)return;const a=this.pts[0];if(dist(a,cur.p)<1e-6)return;
      ctx.globalAlpha=.6;sel.forEach(e=>{const c=JSON.parse(JSON.stringify(e));mirEnt(c,a,cur.p);drawTemp(c);});ctx.globalAlpha=1;previewPath([a],cur.p,false,true);}
  }));
},extra:{name:'mirror',filter:ownOnly}});}
/* 縮放：點基準點（不動的點），輸入比例；「參考」＝點兩點量出原長度，再點（或輸入）新長度 */
function scaleEnt(e,b,k){xform(e,q=>[b[0]+(q[0]-b[0])*k,b[1]+(q[1]-b[1])*k],0);if(e.r)e.r*=k;if(e.h)e.h*=k;if(e.ls)e.ls*=k;if(isWide(e))e.w*=k;if(e.gb){e.gb.sx*=k;e.gb.sy*=k;}}
function cmdScale(){return selectStage({title:'縮放',verb:'縮放',next(){
  const sel=[...selSet];let ref=null,refL=null,B=null;
  const facAt=p=>{if(refL){const D=kp.num('D');return D!=null?D/refL:dist(B,p)/refL;}const K=kp.num('K');return K!=null?K:null;};
  const apply=k=>{if(!(k>0)){toast('比例要大於 0');return;}snapshot();for(const e of sel)scaleEnt(e,B,k);saveDraw();endCmd();toast(`已縮放 ×${+k.toFixed(4)}`);};
  startCmdKeep(pointsCmd({name:'scale',init(){kp.setMode('xy');},
    hint(){if(!B)return[cur?'縮放：拖曳微調，再點一下確定基準點':'縮放：點基準點（縮放時這一點不動，圖塊通常點插入點）',!!cur];
      if(ref&&ref.length===0)return['縮放（參考）：點參考第一點',!!cur];if(ref&&ref.length===1)return['縮放（參考）：點參考第二點（量出原長度）',!!cur];
      if(ref)return[`縮放（參考）：原長 ${fmt(refL)}，點新長度的點，或在「距離」輸入新長度`,true];
      return['縮放：在「比例」輸入倍數（2＝放大兩倍、0.5＝一半）按 ✓；要用長度對就按「參考」',true];},
    extraBtns(){return B?[{t:ref?'參考中':'參考',c:'mode'+(ref?' on':''),f:()=>{if(ref){ref=null;refL=null;kp.setMode('k');}else{ref=[];kp.setMode('xy');}refreshCmd();}}]:[];},
    onPoint(p){if(!B){B=p;this.pts.push(p);kp.setMode('k');refreshCmd();return;}
      if(ref&&ref.length<2){ref.push(p);if(ref.length===2){refL=dist(ref[0],ref[1]);if(!(refL>1e-9)){toast('兩點太近');ref=[];refL=null;}else kp.setMode('d');}refreshCmd();return;}
      if(refL)apply(facAt(p));else toast('輸入比例按 ✓，或按「參考」用長度對');},
    base(){if(ref&&ref.length===1)return ref[0];return B;},
    ok(){if(!B)return;if(refL&&kp.num('D')!=null){apply(kp.num('D')/refL);return;}if(!refL&&kp.num('K')!=null)apply(kp.num('K'));},
    preview(){if(!B||!cur)return;if(ref&&ref.length<2){if(ref.length===1)previewPath([ref[0]],cur.p,false,true);return;}
      const k=facAt(cur.p);if(!(k>0))return;ctx.globalAlpha=.6;sel.forEach(e=>{const c=JSON.parse(JSON.stringify(e));scaleEnt(c,B,k);drawTemp(c);});ctx.globalAlpha=1;if(refL)previewPath([B],cur.p,false,true);}
  }));
},extra:{name:'scale',filter:ownOnly}});}
/* 插入圖塊：點一個圖塊當樣本（底圖或自己複製的都行，也可以先選好），再連續點插入點；角度可改 */
function blockIns(sel){for(const e of sel)if(e.gi)return e.gi;const e=sel[0];
  if(e&&e.imp&&e.g){const p=impIns(e);if(p)return p;}
  let b=[1e18,1e18,-1e18,-1e18];for(const x of sel){const r=entBox(x);if(r){b=[Math.min(b[0],r[0]),Math.min(b[1],r[1]),Math.max(b[2],r[2]),Math.max(b[3],r[3])];}}return[(b[0]+b[2])/2,(b[1]+b[3])/2];}
function cmdInsert(){return selectStage({title:'插入圖塊',verb:'當樣本',next(){
  const sel=[...selSet];insertStart(sel,blockIns(sel),0);
},extraBtns:()=>[{t:'清單',c:'mode',f:openBlkSheet}],extra:{name:'ins',group:true,filter:e=>!!(e.g||e.og)}});}
/** 插入（樣本 sel、插入點 ins）；r0＝樣本本身的旋轉（弧度），從清單來的會先轉回正向（2026-12-15） */
function insertStart(sel,ins,r0){let ang=0,sc=1;
  const place=(p,draw)=>{const a=rad(ang)-r0,c=Math.cos(a),s=Math.sin(a),gm=new Map(),out=[];
    for(const e of sel){const k=draw?JSON.parse(JSON.stringify(e)):ownCopy(e,gm);
      xform(k,q=>{const x=(q[0]-ins[0])*sc,y=(q[1]-ins[1])*sc;return[p[0]+x*c-y*s,p[1]+x*s+y*c];},a);if(sc!==1){if(k.r)k.r*=sc;if(k.h)k.h*=sc;if(k.ls)k.ls*=sc;}
      if(k.gb){k.gb=Object.assign({},k.gb);k.gb.r=(k.gb.r||0)+(k.gb.ez<0?-a:a);if(sc!==1){k.gb.sx=(k.gb.sx||1)*sc;k.gb.sy=(k.gb.sy||1)*sc;}}// 圖塊的旋轉、比例跟著（匯出 DXF 還原圖塊定義要用）
      if(!draw&&!k.og&&sel.length>1)k.og=gm.get('one')||(gm.set('one',newOg()),gm.get('one'));out.push(k);}return out;};
  let n=0;
  startCmdKeep(pointsCmd({name:'ins',carry(){return true;},init(){kp.setMode('xy');},
    extraBtns(){return[{t:`角度 ${ang}°`,c:'mode',f:()=>{const v=prompt('插入角度（度，逆時針為正）',String(ang));if(v!=null&&isFinite(+v)){ang=+v;refreshCmd();}}},
      {t:`比例 ${sc}`,c:'mode',f:()=>{const v=prompt('插入比例（1＝原大小，0.5＝一半）',String(sc));if(v!=null&&isFinite(+v)&&+v>0){sc=+v;refreshCmd();}}}];},
    hint(){return[`插入圖塊（${sel.length} 個物件${n?`，已插入 ${n} 個`:''}）：點插入點，可連續點；✓ 結束`,!!cur];},
    onPoint(p){this.pts.push(p);snapshot();st.ents.push(...place(p,false));n++;saveDraw();refreshCmd();schedule();},
    ok(){endCmd();if(n)toast(`已插入 ${n} 個圖塊`);},
    preview(){if(cur){ctx.globalAlpha=.9;for(const k of place(cur.p,true))drawTemp(k);ctx.globalAlpha=1;}}}));
  selSet=new Set(sel);
}
/* ---------- 圖塊清單（2026-12-15 使用者：只列圖上有的＋縮圖）：底圖（原生 blockList）＋自己複製／插入的（og＋gb），同名合併 ---------- */
let blkWhy='';// 清單空的時候的原因（2026-12-15：使用者回報顯示沒有圖塊，電腦上同一張圖原生列得出 98 種）
function blockLib(){const M=new Map();blkWhy='';
  const hasN=typeof CadNative!=='undefined',hasF=hasN&&typeof CadNative.blockList==='function';
  if(!nativeOn){// 底圖用網頁解析器開的（網頁版，或 App 從舊的「最近開過」開）：圖塊名稱在 e.gn、插入點 e.gi，沒有旋轉資訊（2026-12-15）
    const G=new Map();for(const x of imp)if(x.g&&x.gn&&!G.has(x.g))G.set(x.g,x);
    for(const x of G.values()){const m=M.get(x.gn);if(m)m.c++;else M.set(x.gn,{n:x.gn,c:1,g:x.g,ref:x,r:0});}
    if(!M.size&&imp.length)blkWhy=hasN?'這張圖是用網頁解析器開的，沒有圖塊名稱；從「開檔」重新選一次這個檔（用原生開）就列得出來':'這張圖沒有圖塊名稱';}
  else if(!hasF)blkWhy='要裝 1.0.66 以後的 APK 才列得出底圖的圖塊';
  else{try{const raw=CadNative.blockList(),a=JSON.parse(raw);if(!a.length)blkWhy='原生回傳 0 種（底圖沒有讀到圖塊名稱，可能要重開這張圖）';for(const b of a)M.set(b.n,{n:b.n,c:b.c,g:b.g,r:b.ez<0?0:(b.r||0)});}catch(err){blkWhy='讀圖塊清單出錯：'+(err&&err.message||err);}}
  const O=new Map();for(const e of st.ents)if(e.og&&e.gb&&e.gb.n&&!O.has(e.og))O.set(e.og,e);
  for(const[og,e]of O){const m=M.get(e.gb.n),r=e.gb.ez<0?0:(e.gb.r||0);
    if(m){m.c++;continue;}const k='own:'+e.gb.n,o=M.get(k);if(o){o.c++;if(Math.abs(r)<Math.abs(o.r)){o.og=og;o.r=r;}}else M.set(k,{n:e.gb.n,c:1,og,r,own:1});}
  return blkSortArr([...M.values()]);}
const blkCmpN=(a,b)=>a.n.localeCompare(b.n,'zh-Hant',{numeric:true});
function blkSortArr(A){return A.sort(st.blkSort==='n'?blkCmpN:(a,b)=>b.c-a.c||blkCmpN(a,b));}// 2026-12-15 使用者：可以按名稱排（數字照大小）
function blkSample(b){if(b.og){const sel=st.ents.filter(x=>x.og===b.og);return{sel,ins:blockIns(sel)};}
  const e=b.ref||{imp:1,g:b.g},sel=groupOf(e);return{sel,ins:impIns(e)||blockIns(sel)};}
let blkLib=[];const blkThumbC=new Map();
function blkThumb(cv,b){const d=window.devicePixelRatio||1,Wt=cv.clientWidth||64,Ht=cv.clientHeight||64;cv.width=Wt*d;cv.height=Ht*d;const g=cv.getContext('2d');g.setTransform(d,0,0,d,0,0);
  let S=blkThumbC.get(b.n);if(!S){S=blkSample(b);blkThumbC.set(b.n,S);}const c=Math.cos(-b.r),sn=Math.sin(-b.r),I=S.ins;
  const T=q=>{const x=q[0]-I[0],y=q[1]-I[1];return[x*c-y*sn,x*sn+y*c];};
  const P=[],X=[];for(const e of S.sel){if(e.t==='text'){if(e.p)X.push([T(e.p),e]);continue;}for(const L of entPolys(e))P.push(L.map(T));}
  let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;for(const L of P)for(const q of L){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1]);}
  for(const[q,e]of X){const h=e.h||1;x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]+h*String(e.s||'').length*.8);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1]+h);}
  if(!(x1>=x0)){g.fillStyle='#888';g.font='12px sans-serif';g.fillText('（空）',8,Ht/2);return;}
  const k=Math.min((Wt-10)/Math.max(x1-x0,1e-6),(Ht-10)/Math.max(y1-y0,1e-6)),ox=Wt/2-(x0+x1)/2*k,oy=Ht/2+(y0+y1)/2*k,M=q=>[ox+q[0]*k,oy-q[1]*k];
  g.strokeStyle='#e8e8e8';g.lineWidth=1.2;g.lineJoin='round';
  for(const L of P){g.beginPath();L.forEach((q,i)=>{const m=M(q);i?g.lineTo(m[0],m[1]):g.moveTo(m[0],m[1]);});if(L.length===1){const m=M(L[0]);g.arc(m[0],m[1],1.2,0,TAU);}g.stroke();}
  g.fillStyle='#e8e8e8';for(const[q,e]of X){const m=M(q),fs=Math.max(6,(e.h||1)*k);g.font=fs+'px sans-serif';g.fillText(String(e.s||''),m[0],m[1]);}
  const m0=M([0,0]);g.strokeStyle='#4fc3f7';g.beginPath();g.moveTo(m0[0]-4,m0[1]);g.lineTo(m0[0]+4,m0[1]);g.moveTo(m0[0],m0[1]-4);g.lineTo(m0[0],m0[1]+4);g.stroke();}
function openBlkSheet(){blkLib=blockLib();blkThumbC.clear();$('blkQ').value='';fillBlkList();openSheet('blkSheet');}
let blkObs=null;
function fillBlkList(){const q=$('blkQ').value.trim().toLowerCase(),L=$('blkList');L.innerHTML='';if(blkObs)blkObs.disconnect();
  blkObs=new IntersectionObserver(es=>{for(const en of es)if(en.isIntersecting){const cv=en.target;blkObs.unobserve(cv);try{blkThumb(cv,blkLib[+cv.dataset.i]);}catch(_){}}},{root:L.closest('.sh')||null});
  let n=0;blkLib.forEach((b,i)=>{if(q&&!b.n.toLowerCase().includes(q))return;n++;const d=document.createElement('button');d.className='blkIt';
    d.innerHTML=`<canvas data-i="${i}"></canvas><span class="bn"></span><span class="bc">${b.c} 個${b.own?'（自己畫的）':''}</span>`;d.querySelector('.bn').textContent=b.n;
    d.onclick=()=>{const S=blkThumbC.get(b.n)||blkSample(b);if(!S.sel.length){toast('拿不到這個圖塊的內容');return;}closeSheet('blkSheet');if(cmd)endCmd();selSet=new Set(S.sel);insertStart(S.sel,S.ins,b.r);schedule();};
    L.appendChild(d);blkObs.observe(d.querySelector('canvas'));});
  $('blkSort').textContent=st.blkSort==='n'?'排序：名稱':'排序：次數';$('blkInfo').textContent=blkLib.length?(q?`符合 ${n}／${blkLib.length} 種`:`共 ${blkLib.length} 種圖塊`):(blkWhy||'這張圖沒有圖塊');if(blkLib.length&&blkWhy&&!q)$('blkInfo').textContent+='　'+blkWhy;}
$('blkQ').oninput=fillBlkList;
$('blkSort').onclick=()=>{st.blkSort=st.blkSort==='n'?'c':'n';saveSettings();blkSortArr(blkLib);fillBlkList();};
function rotEnt(e,b,a){const c=Math.cos(a),s=Math.sin(a);xform(e,q=>[b[0]+(q[0]-b[0])*c-(q[1]-b[1])*s,b[1]+(q[0]-b[0])*s+(q[1]-b[1])*c],a);if(e.gb)e.gb.r+=(e.gb.ez<0?-a:a);}
function xform(e,f,da){
  delete e.bb;// 外框要重算，不然放大時會被當成在畫面外（不畫、點不到）
  switch(e.t){
    case'line':e.a=f(e.a);e.b=f(e.b);break;
    case'pline':case'ink':e.pts=e.pts.map(f);if(e.spl)e.spl.fit=e.spl.fit.map(f);if(e.av)e.av=e.av.map(f);break;
    case'circle':e.o=f(e.o);break;
    case'arc':e.o=f(e.o);e.a0+=da;e.a1+=da;break;
    case'text':e.p=f(e.p);e.rot=(e.rot||0)+da;delete e._sg;delete e.rc;break;
    case'dim':e.a=f(e.a);e.b=f(e.b);break;
    case'point':e.p=f(e.p);break;
    case'fill':e.rings=e.rings.map(r=>r.map(f));break;
  }
  if(e.gi)e.gi=f(e.gi);// 圖塊插入點跟著走
}
/* 刪除、改圖層 */
function cmdDelete(){return selectStage({title:'刪除',verb:'刪除',next(){snapshot();st.ents=st.ents.filter(e=>!selSet.has(e));saveDraw();toast(`已刪除 ${selSet.size} 個`);endCmd();},extra:{name:'del',filter:ownOnly}});}
function cmdChLayer(){return selectStage({title:'改圖層',verb:'改圖層',next(){
  const box=$('pickLyList');box.innerHTML='';
  for(const L of st.layers){const b=document.createElement('button');b.className='big';b.innerHTML=`<span style="display:inline-block;width:14px;height:14px;border-radius:3px;background:${aciHex(L.ci)};margin-right:8px"></span>${L.name}`;
    b.onclick=()=>{snapshot();for(const e of selSet){e.ly=L.name;}saveDraw();closeSheet('pickLySheet');toast(`已改到「${L.name}」`);endCmd();};box.appendChild(b);}
  openSheet('pickLySheet');
},extra:{name:'chly',filter:ownOnly}});}

/* 偏移（2026-11-25 改）：鍵盤一直開著，距離隨時可改。
   「多重」＝選一次線，連續偏移多條，每條自己打距離（都從原線量）；打完距離按 ✓＝偏移到上一次那一側，或直接點要的那一側。
   「通過」（同 AutoCAD OFFSET 的 T）＝選線後點一點，平行線通過那一點；配合多重可以一直點下去。開關會記住，下次偏移照用。 */
function cmdOffset(){return{kind:'pickObj',name:'offset',keypad:'d',src:null,multi:false,thru:!!st.offThru,side:null,n:0,dsave:null,_skip:false,
  init(){kp.setMode('d');if(st.lastOff){kp.vals.D=String(st.lastOff);kp.lock.D=true;kp.fresh='D';}this.stage();},
  stage(){const k=this.src?(this.thru?'points':'side'):'pickObj';if(k!==this.kind)cur=null;this.kind=k;const km=k==='points'?'xy':'d';
    if(kp.mode!==km){if(km==='xy'){this.dsave={v:kp.vals.D,l:!!kp.lock.D};kp.setMode('xy');}
      else{kp.setMode('d');if(this.dsave&&this.dsave.l){kp.vals.D=this.dsave.v;kp.lock.D=true;kp.fresh='D';}this.dsave=null;}}
    kp.render();},
  base(){return null;},
  dist(){const d=kp.num('D');return d>0?d:null;},
  hint(){const d=this.dist(),ds=d?fmt(d):'（先輸入距離）',end=this.n?`；已 ${this.n} 條，按 ✓ 結束`:'';
    if(!this.src)return[(this.thru?'偏移（通過）：點要偏移的線':`偏移 ${ds}：點要偏移的線（底圖的線也可以）`)+end,true];
    if(this.thru)return[`${this.multi?'多重偏移（通過）':'偏移（通過）'}：點新線要通過的點（可鎖點），再點一下或按 ✓ 確定`+(this.multi?end:''),true];
    if(this.multi&&this.side)return[`多重偏移（已 ${this.n} 條，距離都從原線量）：打下一個距離按 ✓＝同一側，或點要的那一側；不打數字按 ✓ 結束`,true];
    return[`${this.multi?'多重偏移':'偏移'} ${ds}：點要偏移的那一側`,true];},
  onPick(e){if(!['line','pline','circle','arc'].includes(e.t)){toast('這種物件不能偏移');return;}
    this.src=e;this.side=null;selSet=new Set([e]);this.stage();refreshCmd();},
  make(d,w,thr){const r=offsetEnt(this.src,d,w);if(!r)return false;snapshot();r.ly=st.cur;delete r.imp;if(this.src.lw)r.lw=this.src.lw;if(isWide(this.src)&&r.t==='pline'){r.w=this.src.w;r.lt='CONTINUOUS';}st.ents.push(r);saveDraw();if(!thr){st.lastOff=+d.toFixed(4);saveSettings();}this.n++;return true;},
  done1(w){if(this.multi){this.side=w.slice();if(!this.thru)kp.clearFor('D');refreshCmd();return;}
    selSet.clear();this.src=null;this.side=null;this.stage();refreshCmd();},
  onSide(w){const d=this.dist();if(!d){toast('先輸入距離，或按「通過」改成點圖上的點');return;}if(this.make(d,w))this.done1(w);},
  onPoint(p){this._skip=true;setTimeout(()=>{this._skip=false;},0);// 通過：放下這一點就偏移（✓ 不再另外結束）
    const t=offsetThrough(this.src,p);cur=null;if(t&&this.make(t.d,p,true)){toast(`已偏移 ${fmt(t.d)}`,1500);this.done1(p);}},
  ok(){if(this._skip){this._skip=false;return;}
    if(this.src&&!this.thru&&this.multi&&this.side&&this.dist()){if(this.make(this.dist(),this.side))this.done1(this.side);return;}
    if(!this.src&&!this.n&&!this.thru&&this.dist()){st.lastOff=this.dist();saveSettings();toast('點要偏移的線');return;}
    const n=this.n;endCmd();if(n)toast(`已偏移 ${n} 條`);},
  cancel(){if(this.n)toast(`已偏移 ${this.n} 條`);},
  extraBtns(){return[
    {t:this.multi?'多重中':'多重',c:'mode'+(this.multi?' on':''),f:()=>{this.multi=!this.multi;
      if(!this.multi&&this.side){selSet.clear();this.src=null;this.side=null;this.stage();}else if(this.multi&&this.n&&!this.src)toast('點要偏移的線，之後可以連續偏移',2000);refreshCmd();}},
    {t:this.thru?'通過中':'通過',c:'mode'+(this.thru?' on':''),f:()=>{this.thru=!this.thru;st.offThru=this.thru;saveSettings();this.side=null;this.stage();refreshCmd();}}];},
  preview(){if(!this.src)return;
    if(this.thru){if(cur){const t=offsetThrough(this.src,cur.p,true);if(t){ctx.globalAlpha=.6;drawTemp(t.e);ctx.globalAlpha=1;}}return;}
    if(this.multi&&this.side&&this.dist()){const r=offsetEnt(this.src,this.dist(),this.side,true);if(r){ctx.globalAlpha=.5;drawTemp(r);ctx.globalAlpha=1;}}}
};}
/* 多段線上離 w 最近的那一段 */
function plineSegNear(e,w){const P=e.pts.filter((p,i,a)=>i===0||dist(p,a[i-1])>1e-9),n=P.length;if(n<2)return null;const segs=e.closed?n:n-1;let bi=0,bd=Infinity;
  for(let i=0;i<segs;i++){const dd=dist(closestOnSeg(w,P[i],P[(i+1)%n]),w);if(dd<bd){bd=dd;bi=i;}}return[P[bi],P[(bi+1)%n]];}
/* 偏移通過一點：算出距離（直線、多段線那一段的垂直距離；圓、弧＝到圓心距離和半徑的差） */
function offsetThrough(e,P,quiet){let d;
  const perp=(a,b)=>{const L=dist(a,b);return L?Math.abs((P[0]-a[0])*(b[1]-a[1])-(P[1]-a[1])*(b[0]-a[0]))/L:null;};
  if(e.t==='line')d=perp(e.a,e.b);else if(e.t==='circle'||e.t==='arc')d=Math.abs(dist(P,e.o)-e.r);
  else if(e.t==='pline'){const s=plineSegNear(e,P);d=s?perp(s[0],s[1]):null;}
  if(d==null)return null;if(!(d>1e-6)){if(!quiet)toast('這一點就在線上，不用偏移');return null;}
  const r=offsetEnt(e,d,P,quiet);return r?{d,e:r}:null;}
function cleanEnt(e){const o={t:e.t};for(const k of['a','b','o','r','a0','a1','pts','closed'])if(e[k]!==undefined)o[k]=JSON.parse(JSON.stringify(e[k]));return o;}
function offsetEnt(e,d,w,quiet){
  if(e.t==='line'){const dx=e.b[0]-e.a[0],dy=e.b[1]-e.a[1],L=Math.hypot(dx,dy);if(!L)return null;const nx=-dy/L,ny=dx/L,sg=((w[0]-e.a[0])*nx+(w[1]-e.a[1])*ny)>=0?1:-1;
    return{t:'line',a:[e.a[0]+nx*d*sg,e.a[1]+ny*d*sg],b:[e.b[0]+nx*d*sg,e.b[1]+ny*d*sg]};}
  if(e.t==='circle'||e.t==='arc'){const inside=dist(w,e.o)<e.r,r=e.r+(inside?-d:d);if(r<=0){if(!quiet)toast('偏移後半徑小於 0');return null;}const o=cleanEnt(e);o.r=r;return o;}
  if(e.t==='pline'){
    const P=e.pts.filter((p,i,a)=>i===0||dist(p,a[i-1])>1e-9);const n=P.length;if(n<2)return null;const closed=!!e.closed;
    let bi=0,bd=Infinity;const segs=closed?n:n-1;for(let i=0;i<segs;i++){const a=P[i],b=P[(i+1)%n];const dd=dist(closestOnSeg(w,a,b),w);if(dd<bd){bd=dd;bi=i;}}
    const a=P[bi],b=P[(bi+1)%n],sg=((b[0]-a[0])*(w[1]-a[1])-(b[1]-a[1])*(w[0]-a[0]))>=0?1:-1;
    const off=[];for(let i=0;i<segs;i++){const p=P[i],q=P[(i+1)%n],dx=q[0]-p[0],dy=q[1]-p[1],L=Math.hypot(dx,dy),nx=-dy/L*d*sg,ny=dx/L*d*sg;off.push([[p[0]+nx,p[1]+ny],[q[0]+nx,q[1]+ny]]);}
    const lineX=(s1,s2)=>{const r=[s1[1][0]-s1[0][0],s1[1][1]-s1[0][1]],s=[s2[1][0]-s2[0][0],s2[1][1]-s2[0][1]],den=r[0]*s[1]-r[1]*s[0];if(Math.abs(den)<1e-12)return s1[1];const t=((s2[0][0]-s1[0][0])*s[1]-(s2[0][1]-s1[0][1])*s[0])/den;return[s1[0][0]+t*r[0],s1[0][1]+t*r[1]];};
    const out=[];
    if(!closed){out.push(off[0][0]);for(let i=1;i<off.length;i++)out.push(lineX(off[i-1],off[i]));out.push(off[off.length-1][1]);}
    else for(let i=0;i<off.length;i++)out.push(lineX(off[(i-1+off.length)%off.length],off[i]));
    return{t:'pline',pts:out,closed};
  }
  return null;
}

/* ---------- 弧轉短線（使用者 2026-12-31：編輯那邊似乎不支援弧線，圖上圓的都是短直線）：圓、弧、含弧的聚合線、雲形線 → 頂點都在弧上的直線段 ----------
   分段照圖上的習慣：直線離弧最多 1cm（115-12-17 半徑 2～30m 的矢高中位數 1.4～1.5cm），小圓一段最多 15° */
const SEG_SAG=.01;
function arcSegs(r,sw){const t=Math.min(Math.PI/12,2*Math.acos(Math.max(-1,1-SEG_SAG/r)));return Math.max(1,Math.ceil(Math.abs(sw)/t-1e-9));}
function dpKeep(P,i,j,tol,K){let b=-1,bd=tol;for(let k=i+1;k<j;k++){const d=dist(closestOnSeg(P[k],P[i],P[j]),P[k]);if(d>bd){bd=d;b=k;}}if(b>0){dpKeep(P,i,b,tol,K);K.add(b);dpKeep(P,b,j,tol,K);}}
const isCurved=e=>!!e&&(e.t==='arc'||e.t==='circle'||(e.t==='pline'&&!!(e.spl||e.av||e.kv&&e.kv.length!==e.pts.length)));
function toSegs(e){if(!isCurved(e))return e;const arc=(o,r,a0,sw,out,end)=>{const n=arcSegs(r,sw);for(let k=1;k<n;k++)out.push([o[0]+r*Math.cos(a0+sw*k/n),o[1]+r*Math.sin(a0+sw*k/n)]);if(end)out.push(end.slice());};
  let P=[],closed=false;const k=keepProps(e);delete k.kv;
  if(e.t==='circle'){P.push([e.o[0]+e.r,e.o[1]]);arc(e.o,e.r,0,TAU,P,null);closed=true;}
  else if(e.t==='arc'){const[a,b]=arcEnds(e);P.push(a.slice());arc(e.o,e.r,e.a0,sweepOf(e.a0,e.a1),P,b);}
  else{const Q=e.closed?e.pts.concat([e.pts[0]]):e.pts,n=Q.length;closed=!!e.closed;
    const V=e.spl||!(e.kv&&e.kv.length)?[0,...(closed?[n>>1]:[]),n-1]:[...e.kv,...(closed?[n-1]:[])];P.push(Q[V[0]].slice());
    for(let v=1;v<V.length;v++){const i=V[v-1],j=V[v];if(j<=i)continue;const c=j-i>1&&!e.spl?circ3(Q[i],Q[(i+j)>>1],Q[j]):null;
      if(j-i>1&&c&&Math.abs(dist(Q[i+1],c.o)-c.r)<=c.r*1e-6+1e-6){const a0=angOf(c.o,Q[i]);let sw=0;for(let m=i+1;m<=j;m++){let d=angOf(c.o,Q[m])-angOf(c.o,Q[m-1]);d-=TAU*Math.round(d/TAU);sw+=d;}arc(c.o,c.r,a0,sw,P,Q[j]);}
      else{const K=new Set();if(j-i>1)dpKeep(Q,i,j,SEG_SAG,K);for(const m of[...K].sort((x,y)=>x-y))P.push(Q[m].slice());P.push(Q[j].slice());}}
    if(closed)P.pop();}
  return Object.assign({t:'pline',pts:P,closed},k);}
const segOut=e=>st.arcSeg?toSegs(e):e;
/** 圓、弧、雲形線的「短直線」開關：開著時畫好直接就是短直線，記住 */
const segBtn=f=>({t:'短直線',c:'mode'+(st.arcSeg?' on':''),f:()=>{st.arcSeg=!st.arcSeg;saveSettings();toast(st.arcSeg?'畫好的弧會直接變成短直線':'畫好的弧維持真正的弧',1800);refreshCmd();schedule();}});
function cmdSegs(){return selectStage({title:'弧轉短線',verb:'轉換',next(){
  const L=[...selSet].filter(isCurved);if(!L.length){toast('選到的都沒有弧');return;}
  snapshot();let n=0;for(const e of L){const i=st.ents.indexOf(e);if(i<0)continue;const o=toSegs(e);n+=o.closed?o.pts.length:o.pts.length-1;st.ents[i]=o;}
  saveDraw();endCmd();toast(`已把 ${L.length} 個弧線換成短直線，共 ${n} 段`,3000);
},extra:{name:'segs',filter:e=>!e.imp&&!blkLocked(e)&&isCurved(e)}});}

/* ---------- 接合（JOIN）：端點相接的直線、多段線接成一條多段線 ---------- */
const JOIN_TOL=1e-4;
function cmdJoin(){return selectStage({title:'接合',verb:'接合',next(){
  const sel=[...selSet].filter(e=>e.t==='line'||(e.t==='pline'&&!e.closed));
  if(sel.length<2){toast('至少要選兩條直線或沒閉合的多段線');return;}
  const r=joinEnts(sel);
  if(!r.joined){toast('沒有可以接的：端點要碰在一起（用端點鎖點畫的線才會剛好接上）',3500);return;}
  snapshot();const first=st.ents.indexOf(sel[0]);
  st.ents=st.ents.filter(e=>!r.used.has(e));st.ents.splice(Math.min(first,st.ents.length),0,...r.out);
  saveDraw();endCmd();toast(`已接合 ${r.joined} 段成 ${r.out.length} 條`+(r.left?`，${r.left} 條沒接上`:''),3000);
},extra:{name:'join',filter:e=>!e.imp&&!blkLocked(e)&&(e.t==='line'||(e.t==='pline'&&!e.closed))}});}
function joinEnts(sel){
  const ch=sel.map(e=>({e,pts:e.t==='line'?[e.a.slice(),e.b.slice()]:e.pts.map(p=>p.slice()),done:false}));
  const same=(a,b)=>dist(a,b)<=JOIN_TOL;const out=[],used=new Set();let joined=0,left=0;
  for(const c of ch){
    if(c.done)continue;c.done=true;let P=c.pts.slice(),grp=[c],closed=false,grew=true;
    while(grew&&!closed){grew=false;
      for(const d of ch){if(d.done)continue;const Q=d.pts,h=P[0],t=P[P.length-1];
        if(same(t,Q[0]))P=P.concat(Q.slice(1));else if(same(t,Q[Q.length-1]))P=P.concat(Q.slice(0,-1).reverse());
        else if(same(h,Q[Q.length-1]))P=Q.slice(0,-1).concat(P);else if(same(h,Q[0]))P=Q.slice(1).reverse().concat(P);else continue;
        d.done=true;grp.push(d);grew=true;
        if(P.length>3&&same(P[0],P[P.length-1])){P.pop();closed=true;break;}}}
    if(grp.length<2){left++;continue;}
    joined+=grp.length;for(const x of grp)used.add(x.e);
    const k=keepProps(c.e);delete k.kv;out.push(Object.assign({t:'pline',pts:P,closed},k));
  }
  return{out,used,joined,left};
}

/* ---------- 打斷（BREAK）：點物件上兩點，中間那段刪掉；兩點一樣＝從那點斷開 ---------- */
function cmdBreak(){return{kind:'pickObj',name:'brk',filter:e=>!e.imp&&['line','pline','circle','arc'].includes(e.t),
  hint(){return['打斷：點要打斷的線（自己畫的）',true];},
  onPick(e){const tgt=e;selSet=new Set([e]);
    startCmdKeep(pointsCmd({name:'brk',keypad:null,
      hint(){return this.pts.length?['打斷：點第二點（中間那段會刪掉），或按「在此斷開」只從第一點斷開',!!cur]:['打斷：點第一點（可鎖點）',!!cur];},
      extraBtns(){return this.pts.length?[{t:'在此斷開',f:()=>this.done(this.pts[0])}]:[];},
      onPoint(p){if(!this.pts.length){this.pts.push(p);return;}this.done(p);},
      done(p2){const r=breakEnt(tgt,this.pts[0],p2);if(!r){toast(tgt.t==='circle'?'圓要點兩個不同的點':'打斷不了');return;}
        snapshot();const i=st.ents.indexOf(tgt);st.ents.splice(i,1,...r);saveDraw();endCmd();toast(r.length>1?'已打斷成兩段':'已打斷');},
      ok(){if(this.pts.length)this.done(this.pts[0]);else endCmd();},
      preview(){for(const q of this.pts){const s=toS(q);ctx.strokeStyle='#ff5050';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(s[0]-7,s[1]-7);ctx.lineTo(s[0]+7,s[1]+7);ctx.moveTo(s[0]+7,s[1]-7);ctx.lineTo(s[0]-7,s[1]+7);ctx.stroke();}}
    }));},
  ok(){endCmd();}
};}
// 物件上的位置：直線 t(0..1)、多段線弧長、圓/弧角度
function plCum(P,closed){const n=P.length,segs=closed?n:n-1,cum=[0];for(let i=0;i<segs;i++)cum.push(cum[i]+dist(P[i],P[(i+1)%n]));return{cum,segs,T:cum[segs]};}
function plParam(P,closed,w){const{cum,segs}=plCum(P,closed),n=P.length;let bd=Infinity,s=0;for(let i=0;i<segs;i++){const a=P[i],b=P[(i+1)%n],q=closestOnSeg(w,a,b),d=dist(q,w);if(d<bd){bd=d;s=cum[i]+dist(a,q);}}return s;}
function plSub(P,closed,s0,s1){const n=P.length,{cum,segs}=plCum(P,closed),tol=1e-9;
  const at=s=>{let i=0;while(i<segs-1&&cum[i+1]<s)i++;const a=P[i],b=P[(i+1)%n],L=cum[i+1]-cum[i],t=L?(s-cum[i])/L:0;return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];};
  const out=[at(s0)];for(let i=1;i<segs;i++){if(cum[i]>s0+tol&&cum[i]<s1-tol)out.push(P[i].slice());}out.push(at(s1));return out;}
function breakEnt(e,p1,p2){
  const kp_=keepProps(e),mk=o=>Object.assign(o,kp_),tiny=1e-9;
  if(e.t==='line'){const d=[e.b[0]-e.a[0],e.b[1]-e.a[1]],L2=d[0]*d[0]+d[1]*d[1];if(!L2)return null;
    const tp=p=>Math.max(0,Math.min(1,((p[0]-e.a[0])*d[0]+(p[1]-e.a[1])*d[1])/L2)),P=t=>[e.a[0]+d[0]*t,e.a[1]+d[1]*t];
    let t1=tp(p1),t2=tp(p2);if(t1>t2)[t1,t2]=[t2,t1];const r=[];
    if(t1>tiny)r.push(mk({t:'line',a:e.a.slice(),b:P(t1)}));if(t2<1-tiny)r.push(mk({t:'line',a:P(t2),b:e.b.slice()}));return r.length?r:null;}
  if(e.t==='pline'){const P=e.pts,closed=!!e.closed,{T}=plCum(P,closed);if(!(T>0))return null;
    let s1=plParam(P,closed,p1),s2=plParam(P,closed,p2);
    if(!closed){if(s1>s2)[s1,s2]=[s2,s1];const r=[];
      if(s1>tiny)r.push(mk({t:'pline',pts:plSub(P,false,0,s1),closed:false}));if(s2<T-tiny)r.push(mk({t:'pline',pts:plSub(P,false,s2,T),closed:false}));return r.length?r:null;}
    // 閉合：從第一點沿畫線方向到第二點那段刪掉；兩點一樣就在那點切開
    const P2=P.concat(P,[P[0].slice()]);
    if(Math.abs(s2-s1)<tiny)return[mk({t:'pline',pts:plSub(P2,false,s1,s1+T),closed:false})];
    if(s2<s1)s2+=T;return[mk({t:'pline',pts:plSub(P2,false,s2,s1+T),closed:false})];}
  if(e.t==='circle'||e.t==='arc'){const a1=angOf(e.o,p1),a2=angOf(e.o,p2);
    if(e.t==='circle'){if(Math.abs(((a2-a1)%TAU+TAU)%TAU)<1e-9)return null;return[mk({t:'arc',o:e.o.slice(),r:e.r,a0:a2,a1:a1})];}
    const sw=sweepOf(e.a0,e.a1),rel=a=>{const x=((a-e.a0)%TAU+TAU)%TAU;return x>sw+1e-9?(x-sw<TAU-x?sw:0):x;};
    let t1=rel(a1),t2=rel(a2);if(t1>t2)[t1,t2]=[t2,t1];const r=[];
    if(t1>tiny)r.push(mk({t:'arc',o:e.o.slice(),r:e.r,a0:e.a0,a1:e.a0+t1}));if(t2<sw-tiny)r.push(mk({t:'arc',o:e.o.slice(),r:e.r,a0:e.a0+t2,a1:e.a1}));return r.length?r:null;}
  return null;
}

/* ---------- 夾點：選到自己畫的物件，拖端點／頂點改形狀，拖中點／圓心整個移動 ---------- */
/* ---------- 含弧聚合線：av＝頂點、bu＝每段凸度（0＝直線），pts／kv 依它們展開 ---------- */
function bulgeArc(a,b,bu,out){// 從 a 到 b、凸度 bu 的弧，展開成點（不含 a）
  const th=4*Math.atan(bu),c=dist(a,b);if(Math.abs(bu)<1e-9||c<1e-12){out.push(b.slice());return;}
  const r=c/(2*Math.sin(Math.abs(th)/2)),mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,ux=(b[0]-a[0])/c,uy=(b[1]-a[1])/c,h=r*Math.cos(th/2)*Math.sign(bu);
  const o=[mx-uy*h,my+ux*h],a0=Math.atan2(a[1]-o[1],a[0]-o[0]),n=Math.max(8,Math.min(96,Math.ceil(Math.abs(th)*r*2)));
  for(let k=1;k<=n;k++){const t=a0+th*k/n;out.push(k===n?b.slice():[o[0]+r*Math.cos(t),o[1]+r*Math.sin(t)]);}}
function plBuild(e){// 依 av／bu 重新展開；全是直線就變回一般聚合線
  if(!e.av)return e;const V=e.av,n=V.length,B=e.bu||[];
  if(!B.some(b=>Math.abs(b||0)>1e-9)){e.pts=V.map(p=>p.slice());delete e.av;delete e.bu;delete e.kv;return e;}
  const P=[V[0].slice()],kv=[0];const segs=e.closed?n:n-1;
  for(let i=0;i<segs;i++){bulgeArc(V[i],V[(i+1)%n],B[i]||0,P);if(i+1<n)kv.push(P.length-1);}
  if(e.closed)P.pop();e.pts=P;e.kv=kv;delete e.bb;return e;}
function plVerts(e){return e.av||e.pts;}
function segMid(e,i){const V=plVerts(e),n=V.length,a=V[i],b=V[(i+1)%n],bu=(e.bu||[])[i]||0;if(!bu)return midp(a,b);
  const c=dist(a,b),s=c/2*bu,mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,ux=(b[0]-a[0])/c,uy=(b[1]-a[1])/c;return[mx+uy*s,my-ux*s];}
function bulge3(a,m,b){// 過 a、m、b 三點、從 a 經 m 到 b 的弧的凸度（tan(圓心角/4)，逆時針為正）
  const ax=a[0],ay=a[1],bx=m[0],by=m[1],cx=b[0],cy=b[1],d=2*(ax*(by-cy)+bx*(cy-ay)+cx*(ay-by));if(Math.abs(d)<1e-12)return 0;
  const ox=((ax*ax+ay*ay)*(by-cy)+(bx*bx+by*by)*(cy-ay)+(cx*cx+cy*cy)*(ay-by))/d,oy=((ax*ax+ay*ay)*(cx-bx)+(bx*bx+by*by)*(ax-cx)+(cx*cx+cy*cy)*(bx-ax))/d;
  const A=Math.atan2(ay-oy,ax-ox),M=Math.atan2(by-oy,bx-ox),B=Math.atan2(cy-oy,cx-ox),T=2*Math.PI,ccw=(u,v)=>((v-u)%T+T)%T;
  const th=ccw(A,M)<=ccw(A,B)?ccw(A,B):-ccw(B,A);// m 在 a→b 的逆時針路徑上＝逆時針弧
  return Math.tan(th/4);}
function gripsOf(e){
  if(!e||e.imp)return[];const G=[];
  switch(e.t){
    case'line':G.push({p:e.a,k:'a'},{p:e.b,k:'b'},{p:midp(e.a,e.b),k:'move'});break;
    case'dim':G.push({p:e.a,k:'a'},{p:e.b,k:'b'});break;
    case'pline':if(e.spl)e.spl.fit.forEach((p,i)=>G.push({p,k:'fit',i}));else{const V=plVerts(e),n=V.length;V.forEach((p,i)=>G.push({p,k:'v',i}));for(let i=0;i<(e.closed?n:n-1);i++)G.push({p:segMid(e,i),k:'m',i});}break;
    case'circle':G.push({p:e.o,k:'move'});for(const[a,b]of[[1,0],[0,1],[-1,0],[0,-1]])G.push({p:[e.o[0]+a*e.r,e.o[1]+b*e.r],k:'rad'});break;
    case'arc':{const[p0,p1]=arcEnds(e),m=e.a0+sweepOf(e.a0,e.a1)/2;G.push({p:p0,k:'a0'},{p:p1,k:'a1'},{p:[e.o[0]+e.r*Math.cos(m),e.o[1]+e.r*Math.sin(m)],k:'rad'},{p:e.o,k:'move'});break;}
    case'point':case'text':G.push({p:e.p,k:'move'});break;
  }
  return G;
}
function hitGrip(sp){if(selE&&!selE.imp&&selE.og&&selE.gb&&ownShown(selE)&&selSet.size<=1){selBlock();const ins=selIns||selE.gi;return ins&&dist(toS(ins),sp)<SNAP_PX?{p:ins,k:'blk'}:null;}// 圖塊只有插入點一個夾點
  if(!selE||selE.imp||!ownShown(selE)||selSet.size>1)return null;let best=null,bd=SNAP_PX;for(const g of gripsOf(selE)){const q=toS(g.p),d=dist(q,sp);if(d<bd){bd=d;best=g;}}return best;}
function applyGrip(e,g,p){
  const c=JSON.parse(JSON.stringify(e)),b=g.p;if(!c.av&&!c.spl&&c.kv&&c.kv.length===c.pts.length)delete c.kv;// 每一點都是頂點＝一般多段線（從 DXF 複製來的會帶著），留著的話加頂點後會對不上
  switch(g.k){
    case'a':c.a=p.slice();break;case'b':c.b=p.slice();break;
    case'v':if(c.av){c.av[g.i]=p.slice();plBuild(c);}else c.pts[g.i]=p.slice();break;
    case'm':{const V=c.av||c.pts,n=V.length,dx=p[0]-b[0],dy=p[1]-b[1];for(const j of[g.i,(g.i+1)%n])V[j]=[V[j][0]+dx,V[j][1]+dy];if(c.av)plBuild(c);break;}// 整段平移
    case'arcm':{c.bu[g.i]=bulge3(c.av[g.i],p,c.av[(g.i+1)%c.av.length]);plBuild(c);break;}// 轉換為弧：拖中點定弧
    case'addv':{const V=c.av||c.pts;V.splice(g.i+1,0,p.slice());if(c.av){c.bu.splice(g.i+1,0,0);plBuild(c);}else if(c.kv&&c.kv.length)c.kv=[...c.kv.map(k=>k>g.i?k+1:k),g.i+1].sort((x,y)=>x-y);break;}// 加入頂點
    case'lineadd':return plBuild({t:'pline',pts:[c.a,p.slice(),c.b],closed:false,ly:c.ly,ci:c.ci,lt:c.lt,w:c.w,lw:c.lw});
    case'linearc':{const o={t:'pline',av:[c.a,c.b],bu:[bulge3(c.a,p,c.b)],closed:false,ly:c.ly,ci:c.ci,lt:c.lt,w:c.w,lw:c.lw};return plBuild(o);}
    case'fit':{c.spl.fit[g.i]=p.slice();const s=splinePts(c.spl.fit,!!c.closed);c.pts=s.pts;c.kv=s.kv;break;}
    case'rad':{const r=dist(c.o,p);if(r>1e-9)c.r=r;break;}
    case'a0':c.a0=angOf(c.o,p);break;case'a1':c.a1=angOf(c.o,p);break;
    case'move':{const dx=p[0]-b[0],dy=p[1]-b[1];xform(c,q=>[q[0]+dx,q[1]+dy],0);break;}
  }
  return c;
}
function drawGrips(e){for(const g of gripsOf(e)){const q=toS(g.p);ctx.fillStyle=g.k==='move'?'#22c55e':'#3b82f6';ctx.strokeStyle='#fff';ctx.lineWidth=1;
  if(g.k==='m'||(e.t==='line'&&g.k==='move')){// 段中點：沿著那一段的扁長橫條（像 CAD 的多功能夾點）
    const V=e.t==='line'?[e.a,e.b]:plVerts(e),a=toS(V[e.t==='line'?0:g.i]),b=toS(V[e.t==='line'?1:(g.i+1)%V.length]),an=Math.atan2(b[1]-a[1],b[0]-a[0]);
    ctx.save();ctx.translate(q[0],q[1]);ctx.rotate(an);ctx.fillRect(-9,-3.5,18,7);ctx.strokeRect(-9,-3.5,18,7);ctx.restore();continue;}
  ctx.fillRect(q[0]-5,q[1]-5,10,10);ctx.strokeRect(q[0]-5,q[1]-5,10,10);}}
/** 點一下夾點：跳出選單（拉伸、加入頂點、移除頂點、轉換為弧／直線） */
function gripMenu(e,g,sp){const m=$('gripMenu');m.innerHTML='';const add=(t,f)=>{const b=document.createElement('button');b.textContent=t;b.onclick=()=>{hideGripMenu();f();};m.appendChild(b);};
  const go=(gg,base)=>{startCmd(gripCmd(e,gg,base));cur=null;refreshCmd();};
  if(e.t==='pline'&&!e.spl){const V=plVerts(e),n=V.length;
    if(g.k==='v'){add('拉伸',()=>go(g));if(lenFix(e,g))add('調整長度',()=>startCmd(cmdLength(e,g)));add('加入頂點',()=>go({p:g.p,k:'addv',i:g.i},g.p));
      if(n>2)add('移除頂點',()=>{const i=st.ents.indexOf(e);if(i<0)return;snapshot();const c=JSON.parse(JSON.stringify(e));const W=c.av||c.pts;W.splice(g.i,1);if(c.av){c.bu.splice(g.i,1);plBuild(c);}st.ents[i]=c;selE=c;saveDraw();setHint(baseHintText(),true);schedule();});}
    else if(g.k==='m'){const arc=!!((e.bu||[])[g.i]);add('拉伸',()=>go(g));add('加入頂點',()=>go({p:g.p,k:'addv',i:g.i},g.p));
      if(arc)add('轉換為直線',()=>{const i=st.ents.indexOf(e);if(i<0)return;snapshot();const c=JSON.parse(JSON.stringify(e));c.bu[g.i]=0;plBuild(c);st.ents[i]=c;selE=c;saveDraw();setHint(baseHintText(),true);schedule();});
      else add('轉換為弧',()=>{const c=e.av?e:Object.assign(e,{av:e.pts.map(p=>p.slice()),bu:e.pts.map(()=>0)});go({p:g.p,k:'arcm',i:g.i},g.p);});}}
  else if(g.k==='blk'){add('移動',()=>go(g));
    add('旋轉',()=>{const G=st.ents.filter(x=>x.og===e.og);selSet=new Set(G);startCmd(cmdRotate());if(cmd&&cmd.ok)cmd.ok();cur={raw:g.p.slice(),p:g.p.slice(),snap:null};commitPoint();refreshCmd();});}// 繞插入點旋轉，方向點照樣可以鎖點
  else if(e.t==='line'){if(g.k==='move'){add('移動',()=>go(g));add('加入頂點',()=>go({p:g.p,k:'lineadd'},g.p));add('轉換為弧',()=>go({p:g.p,k:'linearc'},g.p));}
    else{add('拉伸',()=>go(g));add('調整長度',()=>startCmd(cmdLength(e,g)));add('加入頂點',()=>go({p:g.p,k:'lineadd'},g.p));}}
  else{go(g);return;}
  m.style.display='flex';const r=cv.getBoundingClientRect();m.style.left=Math.min(r.left+sp[0]+12,window.innerWidth-170)+'px';m.style.top=Math.min(r.top+sp[1]+12,window.innerHeight-200)+'px';}
/* 調整長度（2026-11-23）：點直線端點或多段線頭尾的頂點 → 輸入新的總長（另一端不動，沿原方向伸縮）；打負數＝縮短多少 */
function lenFix(e,g){// 回傳不動的那一點；多段線只有頭尾頂點、而且那一段是直的才可以
  if(e.t==='line')return g.k==='a'?e.b:g.k==='b'?e.a:null;
  if(e.t==='pline'&&!e.spl&&!e.closed&&g.k==='v'){const V=plVerts(e),n=V.length;if(n<2)return null;
    if(g.i===0&&!((e.bu||[])[0]))return V[1];if(g.i===n-1&&!((e.bu||[])[n-2]))return V[n-2];}return null;}
function lenApply(e,g,L){const f=lenFix(e,g),m=g.p,d=dist(f,m);if(!(d>1e-12)||!(L>0))return null;const q=[f[0]+(m[0]-f[0])/d*L,f[1]+(m[1]-f[1])/d*L];
  const c=JSON.parse(JSON.stringify(e));delete c.bb;if(c.t==='line'){c[g.k]=q;return c;}
  if(c.av){c.av[g.i]=q;plBuild(c);}else c.pts[g.i]=q;return c;}
function cmdLength(e,g){const f=lenFix(e,g),L0=dist(f,g.p);return{kind:'dist',name:'length',keypad:'d',
  init(){kp.setMode('d');kp.clearFor('D');},
  hint(){return[`調整長度：目前 ${fmt(L0)} m。輸入新的總長按 ✓（另一端不動）；打負數＝縮短多少`,false];},
  newL(){const v=kp.num('D');if(v==null||isNaN(v))return null;return v<0?L0+v:v;},
  preview(){const L=this.newL();if(L>0){const c=lenApply(e,g,L);if(c){ctx.globalAlpha=.8;drawTemp(c);ctx.globalAlpha=1;}}},
  ok(){const L=this.newL();if(!(L>0)){toast('長度要大於 0');return;}const c=lenApply(e,g,L),i=st.ents.indexOf(e);if(!c||i<0){endCmd();return;}
    snapshot();st.ents[i]=c;saveDraw();endCmd();selE=c;setHint(baseHintText(),true);schedule();toast(`長度 ${fmt(L0)} → ${fmt(L)} m`);},
  cancel(){endCmd();selE=e;setHint(baseHintText(),true);schedule();return false;}
};}
function hideGripMenu(){const m=$('gripMenu');if(m)m.style.display='none';}
// 圖塊的插入點夾點：拖＝整個圖塊移動（2026-11-23 使用者：圖塊原則上只能抓插入點）
function blkMoveCmd(e,g){const G=st.ents.filter(x=>x.og===e.og);
  return pointsCmd({name:'grip',hint(){return[cur?'移動圖塊：拖曳微調位置，再點一下確定':'移動圖塊：點新位置（插入點會放在那裡）',!!cur];},
    base(){return g.p;},
    onPoint(p){const dx=p[0]-g.p[0],dy=p[1]-g.p[1];if(Math.hypot(dx,dy)>1e-12){snapshot();for(const x of G)xform(x,q=>[q[0]+dx,q[1]+dy],0);saveDraw();}
      endCmd();selE=e;selGrpKey=null;setHint(baseHintText(),true);schedule();},
    ok(){endCmd();selE=e;setHint(baseHintText(),true);},
    cancel(){endCmd();selE=e;setHint(baseHintText(),true);schedule();return false;},
    preview(){const p=cur?cur.p:g.p,dx=p[0]-g.p[0],dy=p[1]-g.p[1];ctx.globalAlpha=.75;for(const x of G){const c=JSON.parse(JSON.stringify(x));xform(c,q=>[q[0]+dx,q[1]+dy],0);drawTemp(c);}ctx.globalAlpha=1;
      const q=toS(g.p);ctx.fillStyle='#ef4444';ctx.fillRect(q[0]-5,q[1]-5,10,10);if(cur)previewPath([g.p],cur.p,false,true);}});}
function gripCmd(e,g,base0){
  if(g.k==='blk')return blkMoveCmd(e,g);
  const ctr=(g.k==='rad'||g.k==='a0'||g.k==='a1')?e.o:null;
  /* 拉端點時的基準＝線另一端不動的那點（2026-12-23 使用者：拉線頭去抓藍線的垂足，抓成原端點到藍線的垂足）；垂足、長度角度都從這點算 */
  const fix=(()=>{if(e.t==='line'&&g.k==='a')return e.b;if(e.t==='line'&&g.k==='b')return e.a;
    if(e.t==='pline'&&g.k==='v'&&!e.spl){const V=plVerts(e),n=V.length;if(n<2)return null;if(g.i>0)return V[g.i-1];if(e.closed)return V[n-1];return V[1];}return null;})();
  return pointsCmd({name:'grip',
    hint(){const t={move:'移動：點新位置',m:'拉伸這一段：點新位置',addv:'加入頂點：點新頂點的位置',lineadd:'加入頂點：點新頂點的位置',arcm:'轉換為弧：點弧要經過的點',linearc:'轉換為弧：點弧要經過的點'}[g.k]||'夾點：點新位置';return[cur?'拖曳微調位置（可鎖點、輸入長度角度），點一下或按 ✓ 確定':t,!!cur];},
    base(){return ctr||fix||g.p;},
    onPoint(p){const c=applyGrip(e,g,p);const i=st.ents.indexOf(e);
      if(i>=0&&(dist(p,g.p)>1e-12||g.k==='addv'||g.k==='lineadd')){snapshot();st.ents[i]=c;saveDraw();}
      endCmd();selE=i>=0?st.ents[i]:null;setHint(baseHintText(),!!selE);schedule();},
    ok(){endCmd();selE=e;setHint(baseHintText(),true);},
    cancel(){endCmd();selE=e;setHint(baseHintText(),true);schedule();return false;},
    preview(){const p=cur?cur.p:g.p;const c=applyGrip(e,g,p);ctx.globalAlpha=.75;drawTemp(c);ctx.globalAlpha=1;
      const q=toS(g.p);ctx.fillStyle='#ef4444';ctx.fillRect(q[0]-5,q[1]-5,10,10);if(cur)previewPath([ctr||fix||g.p],cur.p,false,true);}
  });
}

/* 修剪 / 延伸 */
function cmdTrimExt(ext){
  const title=ext?'延伸':'修剪';
  return selectStage({title,verb:'當邊界',hint(){return[`${title}：${boxArm?(st.boxLasso?'按住圈範圍':'拖曳畫框'):'點選邊界線'}，已選 ${selSet.size}，不選＝全部，按 ✓\n底圖的線也可以當邊界。不選直接按 ✓＝畫面上全部都當邊界`,selSet.size>0];},
    ok(){const bounds=selSet.size?[...selSet]:st.ents.filter(e=>ownShown(e)&&visible(e)).concat(visibleImp().filter(shown),nativeView(30000));startCmd(trimPick(ext,bounds));},extra:{name:ext?'extend':'trim'}});
}
function trimPick(ext,bounds){
  const prims=[];for(const e of bounds)primsOf(e,prims);
  return{kind:'pickObj',name:ext?'extend':'trim',bounds:new Set(bounds),
    hint(){return[ext?'延伸：點要延伸的線，靠近要延伸的那一端（✓ 結束）':'修剪：點要剪掉的那一段（✓ 結束）',true];},
    filter:ownOnly,
    onPick(e,w){const r=ext?extendEnt(e,w,prims.filter(p=>p.src!==e)):trimEnt(e,w,prims.filter(p=>p.src!==e));
      if(!r){toast(ext?'找不到可以延伸到的邊界':'這段兩邊沒有交點，剪不了');return;}
      snapshot();const i=st.ents.indexOf(e);st.ents.splice(i,1,...r);saveDraw();schedule();},
    ok(){endCmd();}
  };
}
function primsOf(e,out){
  const add=(a,b)=>out.push({t:'line',a,b,src:e});
  switch(e.t){
    case'line':add(e.a,e.b);break;
    case'pline':case'ink':{const P=e.pts;for(let i=1;i<P.length;i++)add(P[i-1],P[i]);if(e.closed&&P.length>2)add(P[P.length-1],P[0]);break;}
    case'circle':out.push({t:'circle',o:e.o,r:e.r,src:e});break;
    case'arc':out.push({t:'circle',o:e.o,r:e.r,arc:[e.a0,e.a1],src:e});break;
    case'fill':for(const r of e.rings)for(let i=0;i<r.length;i++)add(r[i],r[(i+1)%r.length]);break;
  }
}
function hitsOnSeg(a,b,prims){
  const out=[];
  for(const p of prims){
    const pts=p.t==='line'?segSeg(a,b,p.a,p.b):segCirc(a,b,p.o,p.r).filter(q=>!p.arc||inRange(Math.atan2(q[1]-p.o[1],q[0]-p.o[0]),...p.arc));
    for(const q of pts){const L=dist(a,b);if(L)out.push(dist(a,q)/L);}
  }
  return out;
}
function trimEnt(e,w,prims){
  const tol=1e-7;
  if(e.t==='line'){const ts=hitsOnSeg(e.a,e.b,prims).filter(t=>t>tol&&t<1-tol).sort((x,y)=>x-y);const L=dist(e.a,e.b);
    const tp=L?((w[0]-e.a[0])*(e.b[0]-e.a[0])+(w[1]-e.a[1])*(e.b[1]-e.a[1]))/(L*L):0;
    const lo=Math.max(0,...ts.filter(t=>t<tp)),hi=Math.min(1,...ts.filter(t=>t>tp));if(lo===0&&hi===1)return null;
    const P=t=>[e.a[0]+(e.b[0]-e.a[0])*t,e.a[1]+(e.b[1]-e.a[1])*t],r=[];
    if(lo>0)r.push(Object.assign(cleanEnt(e),keepProps(e),{a:e.a.slice(),b:P(lo)}));if(hi<1)r.push(Object.assign(cleanEnt(e),keepProps(e),{a:P(hi),b:e.b.slice()}));return r;}
  if(e.t==='pline'||e.t==='ink'){
    const P=e.pts,n=P.length,closed=!!e.closed&&e.t==='pline',cum=[0];const segs=closed?n:n-1;
    for(let i=0;i<segs;i++)cum.push(cum[i]+dist(P[i],P[(i+1)%n]));const T=cum[segs];
    const cuts=[];for(let i=0;i<segs;i++){const a=P[i],b=P[(i+1)%n],L=cum[i+1]-cum[i];for(const t of hitsOnSeg(a,b,prims))cuts.push(cum[i]+t*L);}
    let bi=0,bd=Infinity,sp=0;for(let i=0;i<segs;i++){const a=P[i],b=P[(i+1)%n],q=closestOnSeg(w,a,b),d=dist(q,w);if(d<bd){bd=d;bi=i;sp=cum[i]+dist(a,q);}}
    const cs=[...new Set(cuts.map(c=>+c.toFixed(9)))].filter(c=>c>tol&&c<T-tol).sort((x,y)=>x-y);
    const at=s=>{let i=0;while(i<segs-1&&cum[i+1]<s)i++;const a=P[i],b=P[(i+1)%n],L=cum[i+1]-cum[i],t=L?(s-cum[i])/L:0;return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];};
    const sub=(s0,s1)=>{const out=[at(s0)];for(let i=0;i<=segs;i++){const c=cum[i];if(c>s0+tol&&c<s1-tol)out.push(P[i%n].slice());}out.push(at(s1));return out;};
    if(!closed){const lo=Math.max(0,...cs.filter(c=>c<sp)),hi=Math.min(T,...cs.filter(c=>c>sp));if(lo===0&&hi===T)return null;const r=[];
      if(lo>tol)r.push(Object.assign({t:e.t,pts:sub(0,lo),closed:false},keepProps(e)));if(hi<T-tol)r.push(Object.assign({t:e.t,pts:sub(hi,T),closed:false},keepProps(e)));return r;}
    if(cs.length<2)return null;
    let lo=cs.filter(c=>c<sp).pop(),hi=cs.find(c=>c>sp);
    if(lo==null)lo=cs[cs.length-1]-T;if(hi==null)hi=cs[0]+T;
    const keep=[];const s0=hi,s1=lo+T;// 從 hi 繞一圈到 lo
    const N=40;for(let k=0;k<=N;k++){}
    const pts=[];const step=(s)=>at(((s%T)+T)%T);
    pts.push(step(s0));for(let i=0;i<=2*segs;i++){const c=cum[i%segs]+(i>=segs?T:0);if(c>s0+tol&&c<s1-tol)pts.push(P[i%n].slice());}pts.push(step(s1));
    void keep;return[Object.assign({t:'pline',pts,closed:false},keepProps(e))];
  }
  if(e.t==='circle'||e.t==='arc'){
    const ang=[];for(const p of prims){const pts=p.t==='line'?segCirc(p.a,p.b,e.o,e.r):circCirc(e.o,e.r,p.o,p.r).filter(q=>!p.arc||inRange(Math.atan2(q[1]-p.o[1],q[0]-p.o[0]),...p.arc));for(const q of pts)ang.push(Math.atan2(q[1]-e.o[1],q[0]-e.o[0]));}
    const pa=Math.atan2(w[1]-e.o[1],w[0]-e.o[0]);
    if(e.t==='circle'){if(ang.length<2)return null;const rel=a=>((a-pa)%TAU+TAU)%TAU;const sorted=ang.slice().sort((x,y)=>rel(x)-rel(y));const after=sorted[0],before=sorted[sorted.length-1];
      return[Object.assign({t:'arc',o:e.o.slice(),r:e.r,a0:after,a1:before},keepProps(e))];}
    const sw=sweepOf(e.a0,e.a1),rel=a=>((a-e.a0)%TAU+TAU)%TAU,rp=rel(pa);
    const ts=ang.map(rel).filter(t=>t>1e-9&&t<sw-1e-9).sort((x,y)=>x-y);
    const lo=Math.max(0,...ts.filter(t=>t<rp)),hi=Math.min(sw,...ts.filter(t=>t>rp));if(lo===0&&hi===sw)return null;
    const r=[];if(lo>1e-9)r.push(Object.assign({t:'arc',o:e.o.slice(),r:e.r,a0:e.a0,a1:e.a0+lo},keepProps(e)));if(hi<sw-1e-9)r.push(Object.assign({t:'arc',o:e.o.slice(),r:e.r,a0:e.a0+hi,a1:e.a1},keepProps(e)));return r;
  }
  return null;
}
function keepProps(e){const o={};for(const k of['ly','ci','lt','w','lw'])if(e[k]!==undefined)o[k]=e[k];if(e.spl)o.kv=[];return o;}
function rayHit(o,d,prims){
  let best=Infinity;
  for(const p of prims){
    if(p.t==='line'){const s=[p.b[0]-p.a[0],p.b[1]-p.a[1]],den=d[0]*s[1]-d[1]*s[0];if(Math.abs(den)<1e-12)continue;
      const q=[p.a[0]-o[0],p.a[1]-o[1]],t=(q[0]*s[1]-q[1]*s[0])/den,u=(q[0]*d[1]-q[1]*d[0])/den;if(t>1e-7&&u>=-1e-9&&u<=1+1e-9&&t<best)best=t;}
    else{const f=[o[0]-p.o[0],o[1]-p.o[1]],B=2*(f[0]*d[0]+f[1]*d[1]),C=f[0]*f[0]+f[1]*f[1]-p.r*p.r,D=B*B-4*C;if(D<0)continue;const sq=Math.sqrt(D);
      for(const t of[(-B-sq)/2,(-B+sq)/2]){if(t<=1e-7||t>=best)continue;const q=[o[0]+d[0]*t,o[1]+d[1]*t];if(p.arc&&!inRange(Math.atan2(q[1]-p.o[1],q[0]-p.o[0]),...p.arc))continue;best=t;}}
  }
  return isFinite(best)?best:null;
}
function extendEnt(e,w,prims){
  if(e.t==='line'){const atB=dist(w,e.b)<dist(w,e.a);const from=atB?e.b:e.a,to=atB?e.a:e.b,L=dist(from,to);if(!L)return null;const d=[(from[0]-to[0])/L,(from[1]-to[1])/L];
    const t=rayHit(from,d,prims);if(t==null)return null;const np=[from[0]+d[0]*t,from[1]+d[1]*t];const r=Object.assign(cleanEnt(e),keepProps(e));if(atB)r.b=np;else r.a=np;return[r];}
  if(e.t==='pline'&&!e.closed){const P=e.pts,n=P.length;if(n<2)return null;const atEnd=dist(w,P[n-1])<dist(w,P[0]);
    const from=atEnd?P[n-1]:P[0],to=atEnd?P[n-2]:P[1],L=dist(from,to);if(!L)return null;const d=[(from[0]-to[0])/L,(from[1]-to[1])/L];
    const t=rayHit(from,d,prims);if(t==null)return null;const np=[from[0]+d[0]*t,from[1]+d[1]*t];const pts=P.map(p=>p.slice());if(atEnd)pts[n-1]=np;else pts[0]=np;
    return[Object.assign({t:'pline',pts,closed:false},keepProps(e))];}
  if(e.t==='arc'){const[p0,p1]=arcEnds(e);const atEnd=dist(w,p1)<dist(w,p0);
    const angs=[];for(const p of prims){const pts=p.t==='line'?segCirc(p.a,p.b,e.o,e.r):circCirc(e.o,e.r,p.o,p.r);for(const q of pts)angs.push(Math.atan2(q[1]-e.o[1],q[0]-e.o[0]));}
    const sw=sweepOf(e.a0,e.a1);let best=null,bd=Infinity;
    for(const a of angs){if(atEnd){const g=((a-e.a1)%TAU+TAU)%TAU;if(g>1e-9&&g<TAU-sw&&g<bd){bd=g;best=a;}}else{const g=((e.a0-a)%TAU+TAU)%TAU;if(g>1e-9&&g<TAU-sw&&g<bd){bd=g;best=a;}}}
    if(best==null)return null;const r=Object.assign(cleanEnt(e),keepProps(e));if(atEnd)r.a1=best;else r.a0=best;return[r];}
  return null;
}

/* 手寫 */
function cmdPen(){return{kind:'pen',name:'pen',hint(){return[eraser?'橡皮擦：在筆跡上劃過就整筆刪掉':'手寫：手指或觸控筆直接寫，雙指平移縮放；畫完停住不放＝變直線／弧／圓／多邊形',false];}};}
function buildPenBar(){
  const bar=$('penbar');bar.innerHTML='';
  if(!Array.isArray(st.penSlots)||st.penSlots.length!==3)st.penSlots=[1,7,5];
  if(st.penSlot==null)st.penSlot=Math.max(0,st.penSlots.indexOf(st.penCi));
  st.penSlots.forEach((ci,i)=>{const b=document.createElement('button');const on=!eraser&&st.penSlot===i;b.className=on?'on':'';
    b.title=on?'再點一次改顏色':'換這個顏色';b.innerHTML=`<span class="dot" style="background:${colorFor(aciHex(ci))}"></span>`;
    const pickColor=()=>openAci(ci,v=>{st.penSlots[i]=v;st.penSlot=i;st.penCi=v;saveSettings();buildPenBar();refreshCmd();});
    let lp=0;b.onpointerdown=()=>{lp=setTimeout(()=>{lp=-1;pickColor();},550);};b.onpointerup=b.onpointerleave=()=>{if(lp>0)clearTimeout(lp);};
    b.onclick=()=>{if(lp===-1){lp=0;return;}if(on){pickColor();return;}st.penSlot=i;st.penCi=ci;eraser=false;saveSettings();buildPenBar();refreshCmd();
      if(!localStorage.getItem('simplecad.penTip')){localStorage.setItem('simplecad.penTip','1');toast('再點一次已選的顏色（或長按）可以改顏色',2500);}};
    bar.appendChild(b);});
  const wb=document.createElement('button');wb.title='粗細';wb.className=$('penW').style.display==='flex'?'on':'';
  wb.innerHTML=`<span style="display:block;margin:auto;width:26px;height:${Math.max(2,Math.min(12,st.inkW*1.2))}px;border-radius:6px;background:${colorFor(aciHex(st.penCi))}"></span><span style="font-size:10px">${st.inkW}</span>`;
  wb.onclick=()=>{const p=$('penW');p.style.display=p.style.display==='flex'?'none':'flex';fillPenW();buildPenBar();};bar.appendChild(wb);
  const e=document.createElement('button');e.className=eraser?'on':'';e.innerHTML=svg('eraser');e.onclick=()=>{eraser=!eraser;buildPenBar();refreshCmd();};bar.appendChild(e);
  const d=document.createElement('button');d.innerHTML=svg('done');d.onclick=()=>{$('penW').style.display='none';endCmd();};bar.appendChild(d);
}
function fillPenW(){$('penWr').value=st.inkW;$('penWv').textContent=st.inkW;const pv=$('penWp');pv.style.height=Math.max(1,st.inkW)+'px';pv.style.background=colorFor(aciHex(st.penCi));}
$('penWr').oninput=()=>{st.inkW=+$('penWr').value;fillPenW();saveSettings();buildPenBar();};

/* ---------- 預覽繪圖 ---------- */
function drawTemp(e,col){drawEnt(e,col||colorFor(aciHex(curLayer().ci)),e.t==='dim'?1:e.lw||1,false,e.lt||curLayer().lt);}
function previewPath(pts,cp,closed,thin,col){
  const P=pts.concat(cp?[cp]:[]);if(P.length<2)return;
  ctx.strokeStyle=col||colorFor(aciHex(curLayer().ci));ctx.lineWidth=thin?1.2:1.8;ctx.setLineDash(cp?[]:[]);ctx.beginPath();
  P.forEach((p,i)=>{const q=toS(p);i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]);});if(closed){const q=toS(P[0]);ctx.lineTo(q[0],q[1]);}ctx.stroke();
  if(cp&&pts.length){const a=toS(pts[pts.length-1]),b=toS(cp);ctx.setLineDash([5,4]);ctx.strokeStyle='#4fb3c8';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();ctx.setLineDash([]);
    const L=dist(pts[pts.length-1],cp);if(L>0){const m=[(a[0]+b[0])/2,(a[1]+b[1])/2];let an=Math.atan2(b[1]-a[1],b[0]-a[0]);if(Math.cos(an)<0)an+=Math.PI;ctx.save();ctx.translate(m[0],m[1]);ctx.rotate(an);ctx.font='bold 14px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.fillStyle='#4fb3c8';ctx.fillText(fmt(L),0,-6);ctx.restore();}}
  for(const p of pts){const q=toS(p);ctx.fillStyle='#4fb3c8';ctx.fillRect(q[0]-2.5,q[1]-2.5,5,5);}
}

/* ---------- 主繪圖 ---------- */
let raf=0;function schedule(){if(!raf)raf=requestAnimationFrame(render);}
let bubble=null;
/* ---------- 大圖加速：格網索引 + 底圖快取 ---------- */
// 格網：把底圖物件依範圍分到格子裡，畫面放大時只取看得到的格子
let grid=null;
function buildGrid(ents){
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(const e of ents){const b=e.bb;if(!isFinite(b[0]))continue;
    // 離群值（解析錯位的圖塊）不撐大格網範圍
    if(b[0]<x0)x0=b[0];if(b[1]<y0)y0=b[1];if(b[2]>x1)x1=b[2];if(b[3]>y1)y1=b[3];}
  if(!isFinite(x0)){grid=null;return;}
  const N=Math.max(8,Math.min(256,Math.ceil(Math.sqrt(ents.length/8)))),cw=Math.max((x1-x0)/N,1e-9),ch=Math.max((y1-y0)/N,1e-9);
  const cells=new Array(N*N),big=[];
  ents.forEach((e,idx)=>{const b=e.bb;if(!isFinite(b[0]))return;
    const i0=Math.max(0,Math.floor((b[0]-x0)/cw)),i1=Math.min(N-1,Math.floor((b[2]-x0)/cw)),j0=Math.max(0,Math.floor((b[1]-y0)/ch)),j1=Math.min(N-1,Math.floor((b[3]-y0)/ch));
    if((i1-i0+1)*(j1-j0+1)>64){big.push(idx);return;}
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const c=j*N+i;(cells[c]||(cells[c]=[])).push(idx);}});
  grid={x0,y0,cw,ch,N,cells,big,mark:new Uint32Array(ents.length),stamp:0};
}
// 回傳畫面範圍內的底圖物件（保持原本的繪製順序）
function visibleImp(){
  if(!grid)return imp.filter(e=>visible(e));
  const m=60/st.view.s,a=toW([0,H]),b=toW([W,0]);return queryImp(a[0]-m,a[1]-m,b[0]+m,b[1]+m);
}
function queryImp(X0,Y0,X1,Y1){
  if(!grid)return imp;const G=grid;
  const i0=Math.max(0,Math.floor((X0-G.x0)/G.cw)),i1=Math.min(G.N-1,Math.floor((X1-G.x0)/G.cw)),j0=Math.max(0,Math.floor((Y0-G.y0)/G.ch)),j1=Math.min(G.N-1,Math.floor((Y1-G.y0)/G.ch));
  const ids=[];G.stamp++;if(G.stamp>4e9){G.mark.fill(0);G.stamp=1;}const S=G.stamp;
  const take=k=>{if(G.mark[k]!==S){G.mark[k]=S;const e=imp[k],bb=e.bb;if(bb[2]>=X0&&bb[0]<=X1&&bb[3]>=Y0&&bb[1]<=Y1)ids.push(k);}};
  if(i0<=i1&&j0<=j1)for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const c=G.cells[j*G.N+i];if(c)for(const k of c)take(k);}
  for(const k of G.big)take(k);
  ids.sort((x,y)=>x-y);return ids.map(k=>imp[k]);
}
// 底圖快取：底圖先畫到離屏畫布（比螢幕多畫一圈邊），平移縮放時直接搬移這張圖；
// 縮放太多或快拖出邊界時，邊動邊在背景重畫；停下來後再畫成目前的樣子
let baseFront=null,baseBack=null,baseJob=null,lastViewKey='',viewChangedAt=0;
const BM=0.18;// 每邊多畫的比例
function baseMargin(){return[Math.round(W*BM),Math.round(H*BM)];}
function newBaseCanvas(){const[mx,my]=baseMargin();const c=document.createElement('canvas');c.width=Math.round((W+2*mx)*DPR);c.height=Math.round((H+2*my)*DPR);return{c,ctx:c.getContext('2d'),view:null,key:'',mx,my};}
function baseKey(){return[cv.width,cv.height,st.bg,st.ltscale,hidSig,lyColSig,gridSig,imp.length,Object.keys(shxFiles).length,lts.length,impEpoch].join(';');}
let impEpoch=0;function invalidateBase(){impEpoch++;schedule();}
function startBaseJob(){
  const[mx,my]=baseMargin();
  if(!baseBack||baseBack.mx!==mx||baseBack.my!==my||baseBack.c.width!==Math.round((W+2*mx)*DPR))baseBack=newBaseCanvas();
  const B=baseBack;B.ctx.setTransform(1,0,0,1,0,0);B.ctx.clearRect(0,0,B.c.width,B.c.height);
  const a=toW([-mx,H+my]),b=toW([W+mx,-my]),m=40/st.view.s;
  const tiny=2.5/st.view.s;// 畫面上小於 2.5 像素的物件（圖例符號、小碎線）先不畫，放大才畫
  const list=(grid?queryImp(a[0]-m,a[1]-m,b[0]+m,b[1]+m):imp).filter(e=>shown(e)&&!e.nt&&!(e.t!=='point'&&e.bb&&e.bb[2]-e.bb[0]<tiny&&e.bb[3]-e.bb[1]<tiny));
  baseJob={list,i:0,view:{...st.view},key:baseKey()};
}
function runBaseJob(budget){
  const J=baseJob,B=baseBack,t0=performance.now();
  const keep=st.view;st.view=J.view;ctx=B.ctx;// 用工作開始時的視圖畫，畫到一半手指還在動也不會錯位
  try{ctx.setTransform(DPR,0,0,DPR,DPR*B.mx,DPR*B.my);const L=J.list;let i=J.i;
    if(i===0&&gridSegs.length)drawGridWeb();// 方格線先畫，在底圖最下面
    while(i<L.length){const e=L[i++];drawEnt(e,colorFor(lyColOf(e.ly)||e.c));if((i&31)===0&&performance.now()-t0>budget)break;}J.i=i;}
  finally{ctx=mainCtx;st.view=keep;}
  if(J.i>=J.list.length){B.view=J.view;B.key=J.key;const t=baseFront;baseFront=B;baseBack=t;baseJob=null;return true;}
  return false;
}
const sameView=(a,b)=>a&&b&&a.s===b.s&&a.ox===b.ox&&a.oy===b.oy;
// 目前視圖相對快取圖：縮放倍率是否超過、是否快露出沒畫到的邊
function needRefresh(F){const r=st.view.s/F.view.s;if(r>1.5||r<0.7)return true;
  const tx=st.view.ox-r*F.view.ox,ty=st.view.oy-r*F.view.oy;// 快取圖左上角在螢幕上的位置 = (tx-r*mx, ty-r*my)
  const L=tx-r*F.mx,T=ty-r*F.my,Rr=L+r*(W+2*F.mx),B=T+r*(H+2*F.my),gx=W*0.06,gy=H*0.06;
  return L>-gx||T>-gy||Rr<W+gx||B<H+gy;}
function drawBase(){
  if(!imp.length){baseJob=null;return;}
  const key=baseKey(),vk=st.view.s+','+st.view.ox+','+st.view.oy;
  if(vk!==lastViewKey){lastViewKey=vk;viewChangedAt=performance.now();viewSave();}
  let F=baseFront&&baseFront.key===key?baseFront:null;
  const exact=F&&sameView(F.view,st.view);
  const busy=ptrs.size>0||performance.now()-viewChangedAt<90;
  if(exact)baseJob=null;
  else if(busy){
    // 手指還在動：快取不夠用了才在背景重畫，畫完就換上
    if(baseJob&&baseJob.key!==key)baseJob=null;
    if(!baseJob&&(!F||needRefresh(F)))startBaseJob();
    if(baseJob)runBaseJob(F?6:30);
  }else{
    if(baseJob&&(!sameView(baseJob.view,st.view)||baseJob.key!==key))baseJob=null;
    if(!baseJob)startBaseJob();
    if(!F&&baseJob.list.length<4000)runBaseJob(1e9);else runBaseJob(F?14:40);
  }
  F=baseFront&&baseFront.key===key?baseFront:null;
  if(F){const r=st.view.s/F.view.s,tx=st.view.ox-r*F.view.ox,ty=st.view.oy-r*F.view.oy;
    ctx.save();ctx.setTransform(DPR*r,0,0,DPR*r,DPR*tx,DPR*ty);ctx.imageSmoothingEnabled=r<1;ctx.drawImage(F.c,-F.mx,-F.my,W+2*F.mx,H+2*F.my);ctx.restore();}
  if(baseJob||!F||!sameView(F.view,st.view))schedule();
}
/* ---------- 原生引擎（Cadpyard）：底圖線由原生解析、GPU 畫，這裡只負責查詢 ---------- */
let nativeOn=false,nFit=null;const nCache=new Map();
let _nv='';
function nativeSync(){if(!NATIVE)return;nativeLtSync();nativeTxSync();const r=cv.getBoundingClientRect(),ox=st.view.ox+r.left,oy=st.view.oy+r.top,k=st.view.s+','+ox+','+oy+st.bg;if(k===_nv)return;viewSave();_nv=k;try{CadNative.setView(st.view.s,ox,oy,st.bg==='white');}catch(_){}}
// 線型：把用到的線型（虛線長度＋SHX 符號折線）打包給原生端展開
let nLtNames=[],nLtSig='',nLtBusy=false,nLtTimer=0;
function ltFont(){const f=fontFile('txt')||fontFile('simplex')||Object.values(shxFiles).find(x=>x.isFont&&x.type!=='bigfont');return f?f.name:'';}
// 線型符號在畫面上很小，折線點數簡化（Douglas-Peucker，容許誤差為符號大小的 2%）
function ltSimplify(polys){
  let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;for(const p of polys)for(const[x,y]of p){if(x<a)a=x;if(x>c)c=x;if(y<b)b=y;if(y>d)d=y;}
  const tol=Math.max(c-a,d-b)*0.02;if(!(tol>0))return polys;
  const dp=(p,i,j,keep)=>{let m=-1,k=-1;const[ax,ay]=p[i],[bx,by]=p[j],dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy);
    for(let q=i+1;q<j;q++){const e=L?Math.abs((p[q][0]-ax)*dy-(p[q][1]-ay)*dx)/L:Math.hypot(p[q][0]-ax,p[q][1]-ay);if(e>m){m=e;k=q;}}
    if(m>tol){keep[k]=1;dp(p,i,k,keep);dp(p,k,j,keep);}};
  return polys.map(p=>{if(p.length<4)return p;const keep=new Uint8Array(p.length);keep[0]=keep[p.length-1]=1;
    // 封閉的圈：先從離起點最遠的點切開
    let f=0,fm=-1;for(let q=1;q<p.length;q++){const e=Math.hypot(p[q][0]-p[0][0],p[q][1]-p[0][1]);if(e>fm){fm=e;f=q;}}
    if(f>0&&f<p.length-1){keep[f]=1;dp(p,0,f,keep);dp(p,f,p.length-1,keep);}else dp(p,0,p.length-1,keep);
    return p.filter((_,q)=>keep[q]);});
}
function nativeLtPack(){
  const o=['S '+st.ltscale],tf=ltFont(),n4=v=>(+v||0).toFixed(4).replace(/\.?0+$/,'')||'0';
  nLtNames.forEach((name,i)=>{
    if(!i)return;const lt=getLT(name);if(!lt||!lt.total||lt.name!==String(name).toUpperCase())return;
    o.push('T '+i);
    for(const el of lt.els){
      if(el.k==='len'){o.push('L '+el.v);continue;}
      let polys=null;
      if(el.k==='shape'){const h=findShape(el);if(h)polys=shxPolys(h[0],h[1]);}
      else if(el.k==='text'&&tf){const g=textGlyphs({font:tf,big:''},String(el.str||''));
        if(g)polys=[].concat(...g.glyphs.map(q=>q.polys.map(pl=>pl.map(([x,y])=>[q.x+x*q.k,q.y+y*q.k]))));}
      if(!polys||!polys.length)continue;
      polys=ltSimplify(polys);
      o.push(`H ${n4(el.x)} ${n4(el.y)} ${n4(el.s||1)} ${n4(el.r)} ${el.abs?1:0} ${el.up?1:0} ${polys.length}`);
      for(const p of polys)o.push('P '+p.length+' '+p.map(q=>n4(q[0])+' '+n4(q[1])).join(' '));
    }
    o.push('E');
  });
  return o.join('\n');
}
function nativeLtSync(force){
  if(!nativeOn||!nLtNames.length)return;
  const sig=impName+'|'+st.ltscale+'|'+lts.length+'|'+Object.keys(shxFiles).length;
  if(sig===nLtSig&&!force)return;
  clearTimeout(nLtTimer);nLtTimer=setTimeout(async()=>{
    if(nLtBusy){nLtTimer=setTimeout(()=>nativeLtSync(),300);return;}
    nLtBusy=true;nLtSig=sig;
    try{await CadCall('Cad','linetypes',{pack:nativeLtPack()});}catch(err){toast('線型處理失敗：'+(err.message||err),4000);}
    nLtBusy=false;
  },250);
}
// 文字：SHX 字形和每個字的排法交給原生端，跟底圖線一起用 GPU 畫（平移縮放不會跟不上）
let nTxSig='',nTxBusy=false,nTxTimer=0;
function txGlyphOf(main,big,V,ch){// 跟 textGlyphs 同一套找字規則
  const u=ch.codePointAt(0);let g=null,f=null,code=u;
  if(u<0x80||!big){f=main||big;g=f&&glyph(f,u,V);}
  if(!g&&big){const b=big5Code(ch);if(b!=null){g=glyph(big,b,V);f=big;code=b;}}
  if(!g&&main&&main.type==='unifont'){g=glyph(main,u,V);f=main;code=u;}
  return g?{g,f,code}:null;
}
function nativeTextPack(){
  const n4=v=>(+v||0).toFixed(4).replace(/\.?0+$/,'')||'0',o=[],gid=new Map(),combos=new Map();let ng=0;
  for(const e of imp){
    if(e.t!=='text'||e.ti==null)continue;
    const main=fontFile(e.font),big=fontFile(e.big);if(!main&&!big)continue;
    const V=!!e.vert,ck=(main?main.name:'')+'|'+(big?big.name:'')+'|'+(V?1:0);
    let C=combos.get(ck);if(!C){C={main,big,V,chars:new Map(),ids:[]};combos.set(ck,C);}
    C.ids.push(e.ti);
    for(const L of e.lines)for(const ch of L){
      if(C.chars.has(ch))continue;
      const r=txGlyphOf(main,big,V,ch);let id=-1;
      if(r){const k=r.f.name+'|'+r.code+'|'+(V?1:0);id=gid.get(k);
        if(id==null){id=ng++;gid.set(k,id);const polys=(r.g.polys||[]).filter(p=>p.length>1);
          o.push(`G ${id} ${n4(r.g.adv)} ${n4(r.g.advY)} ${1/(r.f.above||1)} ${polys.length}`);
          for(const p of polys)o.push('P '+p.length+' '+p.map(q=>n4(q[0])+' '+n4(q[1])).join(' '));}}
      C.chars.set(ch,id);
    }
  }
  let ci=0;
  for(const C of combos.values()){
    o.push('C '+ci+' '+(C.V?1:0));
    for(const[ch,id]of C.chars)o.push('M '+ch.codePointAt(0)+' '+id);
    for(let i=0;i<C.ids.length;i+=500)o.push('X '+C.ids.slice(i,i+500).join(' '));
    ci++;
  }
  return o.join('\n');
}
function nativeTxSync(){
  if(!nativeOn)return;
  const sig=impName+'|'+imp.length+'|'+Object.keys(shxFiles).length;
  if(sig===nTxSig)return;
  clearTimeout(nTxTimer);nTxTimer=setTimeout(async()=>{
    if(nTxBusy){nTxTimer=setTimeout(()=>nativeTxSync(),300);return;}
    nTxBusy=true;nTxSig=sig;const name=impName,list=imp;
    try{const r=await CadCall('Cad','texts',{pack:nativeTextPack()});
      // 有 SHX 字型的文字都交給原生畫；沒字型的照舊用手機字型畫在網頁上
      if(impName===name&&imp===list){for(const e of imp)if(e.t==='text')e.nt=e.ti!=null&&!!(fontFile(e.font)||fontFile(e.big));invalidateBase();}
    }catch(err){for(const e of list)e.nt=false;invalidateBase();toast('文字改用網頁畫：'+(err.message||err),3000);}
    nTxBusy=false;
  },250);
}
function nEnt(o){let e=nCache.get(o.i);if(e)return e;
  if(o.k===2&&o.o)e={t:'circle',o:o.o,r:o.r};
  else if(o.k===3&&o.o)e={t:'arc',o:o.o,r:o.r,a0:o.a[0],a1:o.a[1]};
  else{const P=[];for(let k=0;k<o.p.length;k+=2)P.push([o.p[k],o.p[k+1]]);e={t:'pline',pts:P,closed:false,kv:o.k===0?(o.kv||null):[]};}
  e.imp=1;e.c=o.c;e.ly=o.l;e.nid=o.i;if(typeof o.z==='number')e.z=o.z;if(o.g)e.g=o.g;if(o.lt){e.lt=o.lt;if(o.lts&&o.lts!==1)e.lts=o.lts;}e.bb=entBox(e);
  if(nCache.size>30000)nCache.clear();nCache.set(o.i,e);return e;}
function nativeNear(x0,y0,x1,y1,max){if(!nativeOn)return[];try{return JSON.parse(CadNative.query(x0,y0,x1,y1,max)).map(nEnt);}catch(_){return[];}}
function nativeView(max){if(!nativeOn)return[];const a=toW([0,H]),b=toW([W,0]);return nativeNear(a[0],a[1],b[0],b[1],max);}
function nativeGroup(g){if(!nativeOn)return[];try{return JSON.parse(CadNative.group(g)).map(nEnt);}catch(_){return[];}}
// 從檔案管理員等 App 用「開啟檔案」選本 App 帶進來的圖；回傳是否有開
/* 開檔閃退保護（2026-11-28）：開檔前記下，開好 8 秒後才清掉；下次啟動還在＝上次開到一半 App 被關掉（例：80MB 的 DWG），這次就不自動開它，免得一直閃退 */
const OPENING='simplecad.opening';
function openMark(name){try{localStorage.setItem(OPENING,JSON.stringify({name:name||'',t:Date.now()}));}catch(_){}}
function openClear(){try{localStorage.removeItem(OPENING);}catch(_){}}
function openDone(){setTimeout(openClear,8000);}
async function cadIntent(){if(!NATIVE)return false;let m;openMark('從其他 App 開啟的檔案');try{m=await CadCall('Cad','openIntent',{});}catch(err){openClear();busy(false);if(!/none/.test(err.message||''))toast('開檔失敗：'+(err.message||err),5000);return false;}
  closeSheet('fileSheet');await nativeLoaded(m);return true;}
window.cadIntent=cadIntent;
async function nativeOpen(){openMark('');try{const m=await CadCall('Cad','open',{});await nativeLoaded(m);}catch(err){openClear();busy(false);if(!/cancel/i.test(err.message||''))toast('開檔失敗：'+(err.message||err),5000);}}
async function nativeLoaded(m){
  if(m.dxf){busy(false);await openDrawing(m.name,unb64(m.data),true);return;}
  busy(true,'載入文字…');
  const T=await (await fetch('/__native/texts.json?t='+Date.now())).json();
  const ents=T.map((t,ti)=>{const e={t:'text',imp:1,ti,p:t.p,h:t.h,rot:t.r,lines:String(t.t).split('\n'),ha:t.ha,y0:t.y0,ls:t.ls,wf:t.wf,vert:!!t.v,c:t.c,ly:t.l,font:t.f||'',big:t.b||''};if(t.g)e.g=t.g;e.bb=entBox(e);return e;});
  await openKey(m.key,m.name);
  buildGrid(ents);saveDrawNow();
  imp=ents;grpIdx=null;insCache.clear();blkCache.clear();nCache.clear();nativeOn=true;wideSig='';nFit=m.fit;_nv='';
  impLayers=m.layers.filter(l=>l.n>0).map(l=>({name:l.name,c:l.c,off:l.off,frozen:l.frozen,hidden:l.off||l.frozen,n:l.n}));
  offLy=new Set(impLayers.filter(l=>l.off&&!l.frozen).map(l=>l.name));frzLy=new Set(impLayers.filter(l=>l.frozen).map(l=>l.name));syncHid();
  if(Array.isArray(m.lts)&&m.lts.length){const usable=x=>x.els.filter(e=>e.k==='shape').every(e=>e.file&&findShape(e));
    mergeLT(m.lts.filter(x=>x.els.some(e=>e.k==='len'&&e.v)).map(finishLT).filter(x=>{const o=lts.find(y=>y.name===x.name);return!(o&&o.src==='support')||usable(x);}));}
  nLtNames=m.ltn||[];ltDrawDesc=m.ltd||{};nLtSig='';nTxSig='';st.ltscale=m.ltscale||st.ltscale||1;
  impName=m.name;blankName='';loadDraw(m.key);endCmd();carryAsk(m.key,m.name);
  let L=recentList();L=[{key:m.key,name:m.name,size:m.size,t:Date.now(),native:1},...L.filter(x=>x.key!==m.key)];
  const C=recentCut(L);for(const x of C.drop)if(!x.native)await idbFile('f:'+x.key,null);
  recentSave(C.keep);DS.lsSet('simplecad.lastKey',m.key);
  busy(false);if(!viewRestore())zoomFit();openDone();
  toast(`已開啟「${m.name}」：${m.strips} 條線、${m.texts} 個文字（${m.how}）`+(st.ents.length?`，載回你畫的 ${st.ents.length} 個`:''),4000);
}
window.cadBack=()=>{const s=[...document.querySelectorAll('.sheet.show')];if(s.length){s[s.length-1].classList.remove('show');return true;}if(cmd){endCmd();return true;}return false;};

function render(){
  raf=0;ctx.setTransform(DPR,0,0,DPR,0,0);if(NATIVE){ctx.clearRect(0,0,W,H);nativeSync();}else{ctx.fillStyle=st.bg==='white'?'#ffffff':'#15181c';ctx.fillRect(0,0,W,H);}
  if(areaFills.size&&areaTopo&&smallMarks&&smallMode==='area'){const T=areaTopo;ctx.save();ctx.globalAlpha=NATIVE?.35:.45;// 填色畫在最下層（原生模式底圖在下面，改用半透明）
    const path=(r,rev)=>{const n=r.length/2;for(let t=0;t<n;t++){const i=2*(rev?n-1-t:t),q=toS([r[i]+T.ox,r[i+1]+T.oy]);t?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]);}ctx.closePath();};
    for(const[k,c]of areaFills){ctx.beginPath();path(T.F[k].ring,false);for(const h of areaHoles(k))path(T.F[h.j].ring,h.rev);ctx.fillStyle=c;ctx.fill('nonzero');}ctx.restore();}
  const hl=st.bg==='white'?'rgba(0,140,200,.35)':'rgba(79,179,200,.45)';
  if(selE&&shown(selE)){const G=selBlock();if(G&&G.length>1){let n=0;for(const x of G){if(shown(x))drawEnt(x,hl,6,true);if(++n>5000)break;}}else drawEnt(selE,hl,6,true);
    if(G&&selIns){const q=toS(selIns),r=6;ctx.save();ctx.strokeStyle='#3d9bff';ctx.fillStyle='rgba(61,155,255,.35)';ctx.lineWidth=2;ctx.fillRect(q[0]-r,q[1]-r,2*r,2*r);ctx.strokeRect(q[0]-r,q[1]-r,2*r,2*r);// 插入點（藍色方塊，像 CAD 的夾點）
      ctx.beginPath();ctx.moveTo(q[0]-r-5,q[1]);ctx.lineTo(q[0]+r+5,q[1]);ctx.moveTo(q[0],q[1]-r-5);ctx.lineTo(q[0],q[1]+r+5);ctx.stroke();ctx.restore();}}
  if(!cmd&&selE&&!selE.imp&&selSet.size<=1&&!(selE.og&&selE.gb))drawGrips(selE);// 複製來的圖塊不給夾點，免得改到單一條線、圖塊對不起來
  {let n=0;for(const e of selSet){if(selSet.size>500&&!visible(e))continue;drawEnt(e,'rgba(255,170,40,.6)',6,true);if(++n>4000)break;}}
  if(boxNow&&boxPath&&boxPath.length>1){ctx.save();const cr=boxPath.cr;/* 電腦版：往左拉的套索＝碰到就選（綠虛線） */ctx.fillStyle=cr?'rgba(60,200,90,.12)':'rgba(70,130,255,.12)';ctx.strokeStyle=cr?'#3cc85a':'#4682ff';ctx.lineWidth=1.5;if(cr)ctx.setLineDash([6,4]);ctx.beginPath();ctx.moveTo(boxPath[0][0],boxPath[0][1]);for(const q of boxPath)ctx.lineTo(q[0],q[1]);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}
  else if(boxNow){const[a,b]=boxNow,cr=b[0]<a[0];ctx.save();ctx.fillStyle=cr?'rgba(60,200,90,.12)':'rgba(70,130,255,.12)';ctx.strokeStyle=cr?'#3cc85a':'#4682ff';ctx.lineWidth=1.5;if(cr)ctx.setLineDash([6,4]);
    ctx.fillRect(Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]));ctx.strokeRect(Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]));ctx.restore();}
  {const L=st.ents.filter(e=>isWide(e)&&ownShown(e));if(!wideNative(L))for(const e of L)if(visible(e))drawEnt(e,ownColor(e));}// 粗多段線在最下層
  drawBase();
  for(const e of st.ents)if(!isWide(e)&&ownShown(e)&&visible(e))drawEnt(e,ownColor(e),undefined,false,ownLt(e));
  drawQuad();drawSmall();drawTick();drawQuad(true);
  drawRoad();drawAddr();drawPark();drawWc();drawSheets();drawEf();
  drawLoc();drawFind();drawStakeKeep();
  if(cmd&&cmd.preview)cmd.preview();
  if(ink&&ink.pts.length>1)drawInk({pts:ink.pts,w:st.inkW/st.view.s,sharp:!!ink.shape},colorFor(aciHex(st.penCi)));
  bubble=null;
  if(cur&&cmd&&cmd.kind==='points'){
    const[x,y]=toS(cur.p);const c=st.bg==='white'?'#0a7d92':'#7fe3f5';
    if(window.CAD_PC){ctx.fillStyle=c;ctx.fillRect(x-2,y-2,4,4);}else{ctx.strokeStyle=c;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,13,0,TAU);ctx.moveTo(x-26,y);ctx.lineTo(x-7,y);ctx.moveTo(x+7,y);ctx.lineTo(x+26,y);ctx.moveTo(x,y-26);ctx.lineTo(x,y-7);ctx.moveTo(x,y+7);ctx.lineTo(x,y+26);ctx.stroke();
    ctx.fillStyle=c;ctx.fillRect(x-1.5,y-1.5,3,3);}
    drawExt(cur.snap);if(cur.snap)drawSnapMark(cur.snap);
  }
  const p=cur?cur.p:null;$('hintC').textContent=p?`X ${fmt(p[0])}\nY ${fmt(p[1])}`:'';
  placeSmallBar();
}
/** 區域檢查／小線段那條列：選取列開著時往下排，不要蓋住它們的按鈕 */
function placeSmallBar(){const b=$('smallBar');if(b.style.display==='none')return;let t=58;
  for(const id of['selBar']){const e=$(id);if(e&&getComputedStyle(e).display!=='none'){const r=e.getBoundingClientRect();if(r.height&&r.top<140)t=Math.max(t,r.bottom+6);}}
  if(b.style.top!==t+'px')b.style.top=t+'px';}

/* ---------- 指標事件 ---------- */
let g=null,ink=null;
// 手寫停住變形狀（2026-11-23，像 Samsung 筆記）：畫完停住不放約 0.5 秒，認成直線／弧／圓／多邊形（三角、矩形…）就換成乾淨的形狀；
// 認不出來就維持手寫。直線認出來後還可以繼續拖，終點跟著手指；其他形狀認出來後就固定
function inkHold(){if(!ink)return;clearTimeout(ink.ht);ink.ht=setTimeout(()=>{if(!ink||ink.shape||ink.len<24||ink.pts.length<3)return;
  const r=inkShape(ink.pts);if(!r)return;ink.shape=r.k;ink.straight=r.k==='line';ink.pts=r.pts;try{navigator.vibrate&&navigator.vibrate(15);}catch(_){}
  setHint({line:'直線（還可以拖終點）',arc:'弧線',circle:'圓',poly:'折線',gon:'多邊形',rect:'矩形'}[r.k]+'：放開就畫上去',false);schedule();},500);}
function fitCircle(P){let n=P.length,sx=0,sy=0;for(const p of P){sx+=p[0];sy+=p[1];}const mx=sx/n,my=sy/n;let Suu=0,Svv=0,Suv=0,Suuu=0,Svvv=0,Suvv=0,Svuu=0;
  for(const p of P){const u=p[0]-mx,v=p[1]-my;Suu+=u*u;Svv+=v*v;Suv+=u*v;Suuu+=u*u*u;Svvv+=v*v*v;Suvv+=u*v*v;Svuu+=v*u*u;}
  const det=Suu*Svv-Suv*Suv;if(Math.abs(det)<1e-12)return null;const b1=(Suuu+Suvv)/2,b2=(Svvv+Svuu)/2,uc=(b1*Svv-b2*Suv)/det,vc=(Suu*b2-Suv*b1)/det;
  const o=[uc+mx,vc+my],r=Math.sqrt(uc*uc+vc*vc+(Suu+Svv)/n);let e=0;for(const p of P){const d=dist(p,o)-r;e+=d*d;}return{o,r,rms:Math.sqrt(e/n)};}
function rdp(P,tol){if(P.length<3)return P.slice();const keep=new Uint8Array(P.length);keep[0]=keep[P.length-1]=1;const st2=[[0,P.length-1]];
  while(st2.length){const[i,j]=st2.pop();let md=0,mk=-1;const a=P[i],b=P[j],L=dist(a,b)||1e-12;for(let k=i+1;k<j;k++){const p=P[k];const d=Math.abs((b[0]-a[0])*(a[1]-p[1])-(a[0]-p[0])*(b[1]-a[1]))/L;if(d>md){md=d;mk=k;}}
    if(md>tol){keep[mk]=1;st2.push([i,mk],[mk,j]);}}return P.filter((_,i)=>keep[i]);}
function inkShape(P){const n=P.length;if(n<5)return null;let L=0;for(let i=1;i<n;i++)L+=dist(P[i-1],P[i]);
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(const p of P){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);}
  const D=Math.hypot(x1-x0,y1-y0)||1e-9,a=P[0],b=P[n-1],d=dist(a,b),closed=d<0.25*D&&L>1.8*D;
  const sweepOf=c=>{let s=0,pa=Math.atan2(P[0][1]-c.o[1],P[0][0]-c.o[0]);for(let i=1;i<n;i++){const q=Math.atan2(P[i][1]-c.o[1],P[i][0]-c.o[0]);let dd=q-pa;while(dd>Math.PI)dd-=2*Math.PI;while(dd<-Math.PI)dd+=2*Math.PI;s+=dd;pa=q;}return s;};
  const ring=(c,a0,sw,m)=>{const out=[];for(let i=0;i<=m;i++){const t=a0+sw*i/m;out.push([c.o[0]+c.r*Math.cos(t),c.o[1]+c.r*Math.sin(t)]);}return out;};
  if(!closed){let md=0;for(const p of P){const dd=Math.abs((b[0]-a[0])*(a[1]-p[1])-(a[0]-p[0])*(b[1]-a[1]))/(d||1e-12);if(dd>md)md=dd;}
    if(md<0.07*d)return{k:'line',pts:[a.slice(),b.slice()]};
    const c=fitCircle(P);if(c&&c.rms<0.05*c.r&&c.r<4*D){const sw=sweepOf(c),deg=Math.abs(sw)*180/Math.PI;
      if(deg>25&&deg<330){const a0=Math.atan2(a[1]-c.o[1],a[0]-c.o[0]);return{k:'arc',pts:ring(c,a0,sw,Math.max(12,Math.round(deg/4)))};}}
    const V=rdp(P,0.06*D);if(V.length>=3&&V.length<=8)return{k:'poly',pts:V.map(p=>p.slice())};return null;}
  const c=fitCircle(P);if(c&&c.rms<0.07*c.r&&Math.abs(sweepOf(c))>1.6*Math.PI){const a0=Math.atan2(a[1]-c.o[1],a[0]-c.o[0]);return{k:'circle',pts:ring(c,a0,2*Math.PI*Math.sign(sweepOf(c)||1),64)};}
  // 封閉多邊形：先找角點，頭尾黏在一起
  // 頭尾是同一點，直接簡化會找不到角：先從離起點最遠的點切成兩半各自簡化
  const Q=P.concat([P[0]]);let fk=0,fd=0;for(let i=1;i<Q.length-1;i++){const dd=dist(Q[0],Q[i]);if(dd>fd){fd=dd;fk=i;}}
  let V=rdp(Q.slice(0,fk+1),0.07*D).concat(rdp(Q.slice(fk),0.07*D).slice(1));V.pop();
  // 起點不一定在角上：起點兩側幾乎一直線就拿掉
  const colin=(p,q,r)=>Math.abs((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]))/(dist(p,r)||1e-12)<0.07*D;
  while(V.length>3&&colin(V[V.length-1],V[0],V[1]))V.shift();
  for(let i=V.length-1;i>0&&V.length>3;i--)if(dist(V[i],V[i-1])<0.08*D)V.splice(i,1);
  if(V.length<3||V.length>8)return null;
  if(V.length===4){// 四個角都接近直角＝矩形，扶正成真的矩形
    const ang=i=>{const p=V[(i+3)%4],q=V[i],r=V[(i+1)%4],u=[p[0]-q[0],p[1]-q[1]],v=[r[0]-q[0],r[1]-q[1]];return Math.acos(Math.max(-1,Math.min(1,(u[0]*v[0]+u[1]*v[1])/((Math.hypot(...u)*Math.hypot(...v))||1))))*180/Math.PI;};
    if([0,1,2,3].every(i=>Math.abs(ang(i)-90)<15)){const th=Math.atan2(V[1][1]-V[0][1],V[1][0]-V[0][0]),ux=Math.cos(th),uy=Math.sin(th);let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity;
      for(const p of V){const u=p[0]*ux+p[1]*uy,v=-p[0]*uy+p[1]*ux;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v);}
      const W=(u,v)=>[u*ux-v*uy,u*uy+v*ux];const R=[W(u0,v0),W(u1,v0),W(u1,v1),W(u0,v1)];R.push(R[0].slice());return{k:'rect',pts:R};}}
  const G=V.map(p=>p.slice());G.push(G[0].slice());return{k:'gon',pts:G};}
// 帶著走（2026-11-20）：移動／複製定好基準點後、插入圖塊時，雙指縮放平移畫面，游標留在螢幕同一個位置，要複製的東西跟著畫面走（像 CAD），可以一路帶到很遠的地方
const carrying=()=>!!(cmd&&cmd.carry&&cmd.carry()&&cur);
function evPt(e){const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top];}
cv.addEventListener('pointerdown',e=>{
  e.preventDefault();try{cv.setPointerCapture(e.pointerId);}catch(_){}
  const sp=evPt(e);lastType=e.pointerType;ptrs.set(e.pointerId,sp);
  if(ptrs.size===2){const[a,b]=[...ptrs.values()],m=midp(a,b);if(ink){clearTimeout(ink.ht);ink=null;}boxNow=null;g={type:'pinch',d0:dist(a,b)||1,s0:st.view.s,w0:toW(m),cs:carrying()?toS(cur.raw):null};schedule();return;}
  if(ptrs.size>2)return;
  if(e.pointerType==='mouse'&&e.button!==0){g={type:'pan',last:sp};return;}
  if(cmd&&cmd.kind==='pen'){
    if(eraser){g={type:'erase',last:sp,snap:false};eraseAt(toW(sp),g);}
    else{ink={pts:[toW(sp)],last:sp,hp:sp,len:0};inkHold();g={type:'ink'};
      // 手寫時按住不動 0.55 秒（還沒開始寫）：一樣叫出經緯度／街景／文字，結束後回到手寫（2026-11-26）
      const I=ink,G0=g;setTimeout(()=>{if(ink===I&&g===G0&&I.len<8&&ptrs.size===1&&!eraser){clearTimeout(I.ht);ink=null;g={type:'dead'};startPin(I.pts[0],'pen');}},550);}
    schedule();return;
  }
  hideGripMenu();
  if(!cmd){const gr=hitGrip(sp);if(gr){const e0=selE;selE0=e0;gripHit0=gr;startCmd(gripCmd(e0,gr));cur={raw:gr.p.slice(),p:gr.p.slice(),snap:null};refreshCmd();g={type:'pending',start:sp,last:sp,moved:false,grip:true};return;}}
  if(!cmd&&mkBoxArm&&smallMarks&&smallMode==='area'){g={type:'box',start:sp,mk:1};boxNow=[sp,sp];boxPath=st.boxLasso?[sp]:null;return;}
  if((!cmd||cmd.kind==='select')&&boxArm){g={type:'box',start:sp};boxNow=[sp,sp];boxPath=st.boxLasso?[sp]:null;return;}
  if(cmd&&cmd.markAt){const m=cmd.markAt(sp);if(m){g={type:'smark',m,start:sp,moved:false,p0:cmd.markPos(m)};return;}}// 放樣：按住測站／後視拖
  g={type:'pending',start:sp,last:sp,moved:false};
  // 長按（2026-12-23 試做）：0.45 秒到了震一下＝「長按中」；放開＝經緯度／街景（選取模式），按著拖＝框選（選取模式、編輯指令選物件）
  if((!cmd||cmd.kind==='select')&&!efPick&&!sheetPick&&!qPick){const G0=g;G0.lp=setTimeout(()=>{if(g===G0&&!G0.moved&&ptrs.size===1){G0.lpOn=true;try{navigator.vibrate&&navigator.vibrate(25);}catch(_){}}},450);}
});
cv.addEventListener('pointermove',e=>{
  const sp=evPt(e);if(ptrs.has(e.pointerId))ptrs.set(e.pointerId,sp);
  if(!g)return;
  if(g.type==='pinch'){if(ptrs.size<2)return;const[a,b]=[...ptrs.values()],m=midp(a,b),s=clampS(g.s0*dist(a,b)/g.d0);st.view={s,ox:m[0]-g.w0[0]*s,oy:m[1]+g.w0[1]*s};if(g.cs){const w=toW(g.cs);cur={raw:w,p:w.slice(),snap:null};}schedule();return;}
  if(g.type==='ink'){if(dist(sp,ink.last)>=1.5){ink.len+=dist(sp,ink.last);if(ink.straight)ink.pts[1]=toW(sp);else if(!ink.shape)ink.pts.push(toW(sp));ink.last=sp;schedule();}
    if(dist(sp,ink.hp)>6){ink.hp=sp;inkHold();}return;}
  if(g.type==='erase'){eraseAt(toW(sp),g);return;}
  if(g.type==='box'){boxNow=[g.start,sp];if(boxPath){const l=boxPath[boxPath.length-1];if(dist(l,sp)>=4)boxPath.push(sp);}schedule();return;}
  if(g.type==='smark'){if(!g.moved){if(dist(sp,g.start)<=8)return;g.moved=true;cmd.markStart(g.m);}const s=st.view.s;setCursorRaw([g.p0[0]+(sp[0]-g.start[0])/s,g.p0[1]-(sp[1]-g.start[1])/s]);cmd.markMove();return;}
  if(g.type==='pending'&&g.lpOn&&dist(sp,g.start)>8){const s0=g.start;g={type:'box',start:s0,lpBox:1};boxNow=[s0,sp];boxPath=st.boxLasso?[s0,sp]:null;schedule();return;}
  if(g.type==='pending'&&dist(sp,g.start)>8){g.moved=true;clearTimeout(g.lp);g.type=(cmd&&cmd.kind==='points'&&cur)?'cursor':'pan';}
  if(g.type==='pan'){const cs=carrying()?toS(cur.raw):null;st.view.ox+=sp[0]-g.last[0];st.view.oy+=sp[1]-g.last[1];g.last=sp;if(cs){const w=toW(cs);cur={raw:w,p:w.slice(),snap:null};}schedule();return;}
  if(g.type==='cursor'){const s=st.view.s,raw=[cur.raw[0]+(sp[0]-g.last[0])/s,cur.raw[1]-(sp[1]-g.last[1])/s];g.last=sp;setCursorRaw(raw);return;}
});
function endPtr(e,cancel){
  ptrs.delete(e.pointerId);if(!g)return;
  if(g.type==='pinch'){if(g.cs&&cur)setCursorRaw(cur.raw);if(ptrs.size<2)g=ptrs.size?{type:'dead'}:null;saveSettings();return;}
  if(g.type==='dead'){if(!ptrs.size)g=null;return;}
  const G=g;g=null;clearTimeout(G.lp);if(ink)clearTimeout(ink.ht);if(cancel){ink=null;boxNow=null;schedule();return;}
  if(G.type==='box'){const B=boxNow,BP=boxPath;boxNow=null;boxPath=null;
    const poly=BP&&BP.length>=3?BP.map(q=>toW(q)):null;let big=false;if(BP){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const q of BP){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1]);}big=x1-x0>8||y1-y0>8;}
    if(G.mk){if(poly?big:B&&dist(B[0],B[1])>8){markRegion(B,poly);}schedule();return;}/* 2026-12-23：框完不關，再按「框」才關（雙指移動畫面） */// 區域檢查列「框」：只框標記
    if(!cmd&&tickOn&&(poly?big:B&&dist(B[0],B[1])>8)){tickRegion(B,poly);updSelBar();schedule();return;}// 勾選確認中：框起來的一次勾
    if(!cmd&&boxArm&&!G.lpBox&&!(poly?big:(B&&dist(B[0],B[1])>8))){/* 框選開著時點一下：點到物件照常選、點空白就關框選 */
      if(pickEnt(toW(G.start))||(tickOn))onTap(G.start);else{boxArm=false;updSelBar();toast('框選關閉',1200);}schedule();return;}
    if(poly?big:(B&&dist(B[0],B[1])>8)){boxSelect(B[0],B[1],poly);if(cmd)boxArm=false;}/* 選取列的框選框完不關（2026-12-23），編輯指令裡的照舊框一次就回單選 */if(cmd)refreshCmd();else{const L=[...selSet];if(!selE&&L.length)selE=L[L.length-1];setHint(baseHintText(),!!selE);updSelBar();}schedule();return;}
  if(G.type==='ink'){const P=ink.pts,sh=ink.shape;ink=null;if(sh&&cmd&&cmd.hint)setHint(...[].concat(cmd.hint()));if(P.length===1)P.push([P[0][0]+0.3/st.view.s,P[0][1]]);snapshot();addEnt(Object.assign({t:'ink',pts:P,w:st.inkW/st.view.s,ci:st.penCi},sh?{sharp:1}:{}));saveDraw();schedule();return;}
  if(G.type==='erase'){if(G.did)saveDraw();return;}
  if(G.type==='pan'){saveSettings();return;}
  if(G.type==='smark'){if(!cmd||!cmd.markEnd)return;if(G.moved)cmd.markEnd();else cmd.markTap(G.m);return;}
  if(G.type==='cursor'&&cur&&cur.snap)extTouch(cur.snap,true);// 拖曳放開時停在端點上＝記成延伸點
  if(G.type==='cursor'&&cmd&&cmd.dragEnd)cmd.dragEnd();
  if(G.type==='pending'&&!G.moved&&G.lpOn){if(!cmd)startPin(toW(G.start));schedule();return;}// 長按放開：經緯度／街景
  if(G.type==='pending'&&!G.moved){if(G.grip){const c0=cmd&&cmd.name==='grip'?cmd:null;const e0=selE0,g0=gripHit0;endCmd();selE=e0;setHint(baseHintText(),true);if(e0&&g0)gripMenu(e0,g0,G.start);schedule();return;}onTap(G.start);}
}
cv.addEventListener('pointerup',e=>endPtr(e,false));
cv.addEventListener('pointercancel',e=>endPtr(e,true));
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('wheel',e=>{e.preventDefault();const sp=evPt(e),w=toW(sp),s=clampS(st.view.s*Math.exp(-e.deltaY*0.0015));st.view={s,ox:sp[0]-w[0]*s,oy:sp[1]+w[1]*s};schedule();clearTimeout(wheelT);wheelT=setTimeout(saveSettings,300);},{passive:false});
let wheelT=0;
function eraseAt(w,G){
  const tol=14/st.view.s;let hit=false;
  for(let i=st.ents.length-1;i>=0;i--){const e=st.ents[i];if(e.t!=='ink'||!ownShown(e))continue;if(!near(e,w,tol))continue;if(hitDist(e,w)<tol){if(!G.did){snapshot();G.did=true;}st.ents.splice(i,1);hit=true;}}
  if(hit)schedule();
}
function onTap(sp){
  const w=toW(sp);
  if(!cmd&&efPick){efTap(w);return;}
  if(!cmd&&qPick){qTap(w);return;}
  if(!cmd&&sheetPick){sheetTap(w);return;}
  if(!cmd&&fillMode&&areaTopo&&smallMode==='area'&&smallMarks){const T=areaTopo,k=T.locate(w[0]-T.ox,w[1]-T.oy);
    if(k<0){toast('那裡不在任何封閉區裡');return;}if(areaFills.has(k))areaFills.delete(k);else{const P=['#ff5a5a','#4fb3ff','#5ad16a','#ffb13d','#c77dff','#3de0d0'];areaFills.set(k,P[fillCi++%P.length]);}
    const f=T.F[k],na=Math.max(0,f.area-areaHoles(k).reduce((t,h)=>t+T.F[h.j].area,0));// 面積扣掉裡面的小區（填色挖掉的）
    setHint(`區域面積 ${na<10?na.toFixed(2):na.toFixed(1)} m²　地物：${[...f.kinds.keys()].map(x=>x==='H'?'房屋':x).join('、')||'（無）'}`,true);schedule();return;}
  if(!cmd&&tickOn&&tickTap(sp))return;// 勾選確認：點到註記就勾／取消
  // 區域檢查標記優先（30px 內有標記就處理標記），沒有標記才看門牌點
  // 2026-11-30：好幾個問題疊在同一點時，以前每次都選到同一個（確認了再點又取消），另一個點不到。
  // 改成：手指範圍內有還沒確認的，就選還沒確認的（目前選的那個沒確認就留著它）；全部確認過才選最近的（可以取消）。
  if(!cmd&&smallMarks){const V=smallVis(),H=[];for(const m of V){const q=markQ(m);const d=Math.hypot(q[0]-sp[0],q[1]-sp[1]);if(d<30)H.push([d,smallMarks.indexOf(m)]);}
    let bi=-1;if(H.length){const und=H.filter(h=>!smallMarks[h[1]].ok),cur=H.find(h=>h[1]===smallIdx);
      if(cur&&(!smallMarks[smallIdx].ok||!und.length))bi=smallIdx;else{let bd=Infinity;for(const h of(und.length?und:H))if(h[0]<bd){bd=h[0];bi=h[1];}}}
    // 跟選到的那個在畫面上相距 3px 內的＝疊在一起
    const bq=bi>=0?markQ(smallMarks[bi]):null,O=bq?H.filter(h=>{const q=markQ(smallMarks[h[1]]);return Math.hypot(q[0]-bq[0],q[1]-bq[1])<3;}):[];
    const oLeft=O.filter(h=>!smallMarks[h[1]].ok&&h[1]!==bi).length,ovTxt=O.length>1?`（這裡疊了 ${O.length} 個問題`+(oLeft?`，還有 ${oLeft} 個沒確認）`:'）'):'';
    if(bi<0&&(parkTap(sp)||addrTap(sp)))return;
    if(bi>=0){if(bi===smallIdx&&!smallHl){smallHl=true;schedule();return;}if(bi===smallIdx){okToggle();const m2=smallMarks[bi];const left=O.filter(h=>!smallMarks[h[1]].ok).length;setHint((m2.ok?'已確認：':'取消確認：')+(m2.msg||'')+(m2.ok&&left?`（這裡還有 ${left} 個沒確認，再點一下）`:''),true);return;}smallIdx=bi;smallHl=true;updSmallBar();const m=smallMarks[bi];setHint((m.msg||`${m.len.toFixed(2)}m　${m.l}`)+ovTxt,true);schedule();return;}}
  if(!cmd&&!smallMarks&&(parkTap(sp)||wcTap(sp)||addrTap(sp)))return;
  if(!cmd&&smallMarks&&smallHl&&smallIdx>=0){smallHl=false;schedule();setHint(baseHintText(),false);return;}// 點旁邊空白處：收起目前這筆的範圍標示
  // 勾選確認中：附近沒有要勾的（或都勾過）就照一般選取，可以點底圖的線看圖層（2026-11-30 使用者；以前一律不選）；點到空白清掉選取、顯示勾選進度
  if(!cmd&&tickOn&&!pickEnt(w,st.lockBase?ownOnly:null)){if(selSet.size||selE){selSet.clear();selE=null;/* 拖過夾點後 selE 有值、selSet 是空的，以前這裡不清（2026-12-25） */updSelBar();schedule();}tickHintShow();return;}
  if(!cmd){const flt=st.lockBase?ownOnly:null,cy=pickCycle(sp,w,flt,selE);
    if(cy){const[nx,old]=cy;for(const x of grpOf(old))selSet.delete(x);for(const x of grpOf(nx))selSet.add(x);selE=nx;selGrpKey=null;
      setHint(baseHintText(),true,selSet.size===1&&!selE.imp&&selE.t==='text'?{t:'編輯文字',f:()=>openTextEdit(selE)}:null);updSelBar();schedule();return;}
    const e=pickEnt(w,flt);if(e){const grp=grpOf(e);
      if(selSet.has(e)){for(const x of grp)selSet.delete(x);if(!selE||grp.includes(selE)){const L=[...selSet];selE=L.length?L[L.length-1]:null;}}
      else{for(const x of grp)selSet.add(x);selE=e;}}
    else if(selSet.size||selE){selSet.clear();selE=null;}/* 點空白處＝清除選取（2026-12-23 使用者） */
    setHint(baseHintText(),!!selE,selSet.size===1&&selE&&!selE.imp&&selE.t==='text'?{t:'編輯文字',f:()=>openTextEdit(selE)}:null);updSelBar();schedule();return;}
  switch(cmd.kind){
    case'points':
      if(cmd.geo){if(cmd.cand){cur={raw:w.slice(),p:w.slice(),snap:null};commitPoint();return;}if(cmd.live&&cmd.st!==4){toast('先輸入距離再按 ✓；點錯了按 ↶');return;}}// 兩個交點：點一下就是它
      if(cmd.live){setCursorRaw(w);if(cmd.tapLive)cmd.tapLive(sp);return;}
      tapPoint(w,sp);return;
    case'select':{const f0=cmd.filter,flt=st.lockBase?(x=>!x.imp&&(!f0||f0(x))):f0,gOf=e=>(!e.imp&&e.og)?ownGroup(e):(cmd.group&&e.g)?groupOf(e):[e];
      const cy=pickCycle(sp,w,flt,cmd._lastAdd&&selSet.has(cmd._lastAdd)?cmd._lastAdd:null);
      if(cy){const[nx,old]=cy;for(const x of gOf(old))selSet.delete(x);for(const x of gOf(nx))selSet.add(x);cmd._lastAdd=nx;refreshCmd();return;}
      const e=pickEnt(w,flt);if(e){const grp=gOf(e);const on=!selSet.has(e);for(const x of grp)on?selSet.add(x):selSet.delete(x);cmd._lastAdd=on?e:null;}refreshCmd();return;}
    case'pickObj':{const e=pickEnt(w,cmd.filter);if(e&&blkLocked(e)&&['trim','extend','brk'].includes(cmd.name)){toast('這是圖塊，裡面的線不能單獨修改',2500);return;}if(e)cmd.onPick(e,w);else toast('那裡沒有物件');refreshCmd();return;}
    case'side':cmd.onSide(w);return;
    default:selE=pickEnt(w);setHint(baseHintText(),!!selE);schedule();
  }
}

/* ---------- 底部工具列 ---------- */
const TABS=[
  ['sel','選取',()=>{endCmd();closePanel();}],
  ['draw','繪製',[['pen','手寫',cmdPen],['pline','多段線',cmdPline],['wide','粗多段線',()=>cmdWide()],['line','直線',cmdLine],['circle','圓',cmdCircle],['arc','弧',cmdArc],['spline','雲形線',cmdSpline],['polygon','多邊形',cmdPolygon],['text','文字',cmdText],['ldr','引線註記',()=>cmdLeader()],['dim','標註',cmdDim],['ins','插入圖塊',cmdInsert]]],
  ['edit','編輯',[['move','移動',()=>cmdMove(false)],['copy','複製',()=>cmdMove(true)],['rot','旋轉',cmdRotate],['mirror','鏡射',cmdMirror],['scale','縮放',cmdScale],['offset','偏移',cmdOffset],['trim','修剪',()=>cmdTrimExt(false)],['extend','延伸',()=>cmdTrimExt(true)],['join','接合',cmdJoin],['segs','弧轉短線',cmdSegs],['brk','打斷',cmdBreak],['del','刪除',cmdDelete],['chly','改圖層',cmdChLayer],['cclip','複製到剪貼簿',cmdCopyClip],['pclip','原座標貼上',cmdPasteOrig]]],
  ['meas','測量',[['len','量長度',cmdMeasure],['xy','點坐標',()=>cmdCoord(false)],['ll','經緯度',()=>cmdCoord(true)],['stake','放樣',cmdStake],['area','測面積',cmdArea],['polar','光線法',cmdPolar]]],
  // 檢查（2026-11-30）：原本散在圖層表單、檢查設定、設定裡，交件前每份圖都要跑，獨立一個分頁；按鈕照舊叫原本的處理
  ['chk','檢查',[['rchk','區域檢查',()=>{$('lyArea').click();}],['tick','勾選確認',()=>{$('tickBtn').click();}],['qdone','分幅完成',()=>{qToggle();}],['addr','門牌',()=>{$('addrBtn').click();}],['rname','路名',()=>{roadToggle();}],
    ['grid','方格線',()=>{gridCycle();}],['chkset','檢查設定',()=>{$('chkBtn').click();}]]],
  ['layers','圖層',()=>{closePanel();fillLayerSheet();openSheet('layerSheet');}],
  // 生活資訊（2026-12-01）：外業找廁所、停車場；廁所、停車場＝顯示開關，資料在「匯入資料」
  ['life','生活資訊',[['wc','廁所',()=>{lifeToggle('wc');}],['park','停車場',()=>{lifeToggle('park');}],['imp','匯入資料',()=>{lifeOpen();}]]]
];
/** 方格線：關 → 100×100 → 1/4 圖幅線 → 關（設定裡的下拉選單也跟著變） */
function gridCycle(){const M=['','100','q'],N={'':'關','100':'100×100 方格','q':'分幅線'};st.gridMode=M[(M.indexOf(st.gridMode||'')+1)%3];
  try{$('sGrid').value=st.gridMode;}catch(_){}saveSettings();gridSync();
  toast(`方格線：${N[st.gridMode]}`+(st.gridMode&&!sheetBoxes().length?'（只畫區域檢查選的圖幅：先到「檢查設定」選圖幅）':''),st.gridMode&&!sheetBoxes().length?3500:1500);}
function buildTabs(){
  const t=$('tabs');t.innerHTML='';
  for(const[k,n,act]of TABS){const b=document.createElement('button');b.dataset.k=k;b.innerHTML=svg(k)+`<span>${n}</span>`;
    b.onclick=()=>{if(Array.isArray(act)){if(tab===k){closePanel();return;}openPanel(k,act);b.scrollIntoView({inline:'nearest',block:'nearest'});}else act();updateUI();};t.appendChild(b);}
  tabsFade();t.onscroll=tabsFade;
}
// 重複指令（2026-12-04）：像 CAD 按 Enter 重跑上一個指令；只記繪製、編輯、測量（檢查、生活資訊是開關，不算）
const REP_TABS=['draw','edit','meas'];let lastCmd=null;
function repeatCmd(){if(!lastCmd)return;const c=lastCmd.f();if(c)startCmd(c);updateUI();}
function openPanel(k,items){
  tab=k;const p=$('panel');p.innerHTML='';
  for(const[ik,n,f]of items){const b=document.createElement('button');b.innerHTML=svg(ik)+`<span>${n}</span>`;b.onclick=()=>{closePanel();if(REP_TABS.includes(k))lastCmd={n,f};const c=f();if(c)startCmd(c);};p.appendChild(b);}
  p.style.display='grid';kp.hide();updateUI();
}
// 分頁列：小手機排不下時可以左右滑，右邊（或左邊）還有分頁就在邊緣淡出提示
function tabsFade(){const t=$('tabs');if(!t)return;const r=t.scrollWidth-t.clientWidth-t.scrollLeft>2,l=t.scrollLeft>2;t.classList.toggle('mr',r);t.classList.toggle('ml',l);}
addEventListener('resize',()=>tabsFade());
function closePanel(){tab=null;$('panel').style.display='none';if(cmd&&cmd.keypad&&!kp.hidden)kp.show();updateUI();}
function updateUI(){
  const active=cmd?{pline:'draw',wide:'draw',line:'draw',circle:'draw',arc:'draw',spline:'draw',polygon:'draw',text:'draw',textalign:'draw',leader:'draw',marea:'meas',polar:'meas',stake:'meas',move:'edit',copy:'edit',rot:'edit',offset:'edit',dim:'draw',trim:'edit',extend:'edit',join:'edit',segs:'edit',brk:'edit',copyclip:'edit',grip:'sel',del:'edit',chly:'edit',mlen:'meas',xy:'meas',ll:'meas',pen:'draw'}[cmd.name]:'sel';
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',(tab||active)===b.dataset.k));
  $('tSnap').classList.toggle('on',st.snap);$('tOrtho').classList.toggle('on',st.ortho);
  $('tUndo').disabled=!undoS.length&&!(cmd&&cmd.pts&&cmd.pts.length);$('tRedo').disabled=!redoS.length;
  updateCmdBar();
}
for(const[id,k]of[['tFile','file'],['tUndo','undo'],['tRedo','redo'],['tFit','fit'],['tLoc','loc'],['tFind','find'],['tSnap','snap'],['tOrtho','ortho'],['tSet','set']])$(id).innerHTML=svg(k);
$('tUndo').onclick=()=>{doUndo();updateUI();};$('tRedo').onclick=()=>{doRedo();updateUI();};$('tFit').onclick=zoomFit;
/* ---------- 定位：藍點＋精度圈；按一下開始並跳到目前位置，已經在畫面中央再按一下就關掉 ---------- */
let locW=null,locP=null,locGo=false;
function locCenter(){if(!locP)return;st.view.ox=W/2-locP.x*st.view.s;st.view.oy=H/2+locP.y*st.view.s;schedule();saveSettings();}
function locStop(){if(locW!==null)navigator.geolocation.clearWatch(locW);locW=null;locP=null;locGo=false;$('tLoc').classList.remove('on');schedule();}
$('tLoc').onclick=()=>{
  if(!navigator.geolocation){toast('這個裝置不支援定位');return;}
  if(locW!==null){if(locP){const q=toS([locP.x,locP.y]);if(Math.hypot(q[0]-W/2,q[1]-H/2)>40){locCenter();return;}}locStop();toast('定位已關閉');return;}
  locGo=true;$('tLoc').classList.add('on');toast('定位中…（空曠處約 3～10m，巷弄、室內會飄）',3000);
  locW=navigator.geolocation.watchPosition(p=>{const[x,y]=ll2tm(p.coords.latitude,p.coords.longitude,st.lon0||121);locP={x,y,acc:p.coords.accuracy||0};
      if(locGo){locGo=false;if(st.view.s<2)st.view.s=clampS(2);locCenter();}else schedule();},
    err=>{toast('定位失敗：'+(err.code===1?'沒有定位權限':err.code===2?'找不到位置（GPS 有開嗎？）':'逾時'),5000);locStop();},
    {enableHighAccuracy:true,maximumAge:2000,timeout:30000});};
function drawLoc(){if(!locP)return;const q=toS([locP.x,locP.y]),r=locP.acc*st.view.s;ctx.save();
  if(r>8){ctx.beginPath();ctx.arc(q[0],q[1],r,0,TAU);ctx.fillStyle='rgba(66,133,244,.15)';ctx.fill();ctx.strokeStyle='rgba(66,133,244,.6)';ctx.lineWidth=1;ctx.stroke();}
  ctx.beginPath();ctx.arc(q[0],q[1],8,0,TAU);ctx.fillStyle='#4285f4';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=2.5;ctx.stroke();ctx.restore();}
/* ---------- 收費停車場（2026-11-23）：新北市路外公共停車場資訊（CSV／JSON，TW97X／TW97Y），只畫有收費的 ---------- */
let park=null,parkName='',parkShow=localStorage.getItem('parkShow')!=='0';
function parkParse(txt){txt=txt.replace(/^﻿/,'').trim();let rows=[];
  if(/^[\[{]/.test(txt)){let j=JSON.parse(txt);if(!Array.isArray(j))j=j.result&&j.result.records||j.records||j.data||Object.values(j).find(Array.isArray)||[];rows=j;}
  else{// 整份一起切：引號裡可能有換行（例：水湳洞停車場的 SUMMARY）
    const R=[];let row=[],c='',q=false;for(let i=0;i<txt.length;i++){const ch=txt[i];
      if(q){if(ch==='"'){if(txt[i+1]==='"'){c+='"';i++;}else q=false;}else c+=ch;}
      else if(ch==='"')q=true;else if(ch===','){row.push(c);c='';}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&txt[i+1]==='\n')i++;row.push(c);c='';R.push(row);row=[];}else c+=ch;}
    row.push(c);R.push(row);const H=R[0].map(h=>h.trim());
    for(let i=1;i<R.length;i++){if(R[i].length<2)continue;const o={};H.forEach((h,k)=>o[h]=R[i][k]);rows.push(o);}}
  const g=(o,re)=>{for(const k in o)if(re.test(k))return String(o[k]??'').trim();return '';};
  const out=[];for(const o of rows){let x=parseFloat(g(o,/^(tw97x|x_?3826|px|x|e|e_?坐標|e_?座標|東坐標|東座標)$/i)),y=parseFloat(g(o,/^(tw97y|y_?3826|py|y|n|n_?坐標|n_?座標|北坐標|北座標)$/i));// E＝6 碼、N＝7 碼（2026-11-23）
    if(x>2000000&&y>100000&&y<500000)[x,y]=[y,x];// 原始資料有幾筆 X、Y 填反
    if(!(x>100000&&x<500000&&y>2000000))continue;
    const fee=g(o,/^payex$|費率|收費/i).replace(/;+\s*$/,'').replace(/;/g,'；');
    // 分類：可以臨停（計時／計次）＝paid；只有月租＝month；寫免費、沒有收錢的＝free；沒寫費率＝unk
    const src=g(o,/^src$|^來源$/i),osm=/^OSM/i.test(src);// 2026-12-21 整合檔：SRC＝官方／官方-坐標修正／OSM
    const kind=osm?'osm':!fee.replace(/[；\s]/g,'')?'unk':/計時|計次|元\s*\/\s*(時|次)|每小時|每次/.test(fee)?'paid':/月租/.test(fee)?'month':/免費/.test(fee)&&!/\d+\s*元/.test(fee)?'free':'paid';
    out.push({x,y,n:g(o,/^name$|名稱/i),ad:g(o,/^address$|地址/i),fee,tm:g(o,/^servicetime$|時間/i),car:g(o,/^totalcar$|汽車/i),mo:g(o,/^totalmotor$|機車/i),ty:g(o,/^summary$/i).replace(/\s+/g,''),kind,free:kind==='free'||kind==='month',src,note:g(o,/^note$|^備註$/i),url:g(o,/^url$/i),veh:g(o,/^veh$/i)});}
  return out;}
/* 2026-12-21 使用者：停車場分類顯示——只能停機車＝橘、建築附設（大樓裡面）＝紫＋B、名稱下一行寫臨停費率；點 P 可以按「現場沒有」隱藏（parkHide，記在手機） */
const parkNum=v=>parseInt(String(v||'').replace(/,/g,''),10)||0;
const parkMoto=p=>p.veh==='機車'||parkNum(p.car)===0&&parkNum(p.mo)>0,parkBld=p=>/附設/.test(p.ty||'');
const parkKey=p=>(p.n||'')+'|'+Math.round(p.x)+','+Math.round(p.y);
let parkHide=new Set();try{parkHide=new Set(JSON.parse(localStorage.getItem('parkHide')||'[]'));}catch(_){}
function parkHideSave(){try{localStorage.setItem('parkHide',JSON.stringify([...parkHide]));}catch(_){}}
function parkFeeShort(fee){const out=[],seen=new Set(),NM={'小型車':'汽車','機車':'機車','重型機車':'重機'};
  for(let t of String(fee||'').split(/[;；]/)){t=t.replace(/\s+/g,'');const m=t.match(/^(小型車|重型機車|機車)(計時|計次|免費)(.*)$/);if(!m)continue;
    let v;if(m[2]==='免費')v=NM[m[1]]+'免費';else{const r=m[3].replace(/元$/,'');v=NM[m[1]]+' '+(/^\d+$/.test(r)?r+' 元/'+(m[2]==='計時'?'時':'次'):m[3]);}
    const k=NM[m[1]];if(k==='重機'&&(seen.has('機車')))continue;if(seen.has(k))continue;seen.add(k);out.push(v);}
  if(seen.has('重機')&&seen.has('機車')){const i=out.findIndex(x=>x.startsWith('重機'));if(i>=0)out.splice(i,1);}
  return out.join('｜');}
const parkPaid=()=>park?park.filter(p=>!p.free&&!parkHide.has(parkKey(p))):[];
function parkUpd(){const P=parkPaid();const c=k=>park.filter(p=>p.kind===k).length,nh=park?park.filter(p=>parkHide.has(parkKey(p))).length:0;$('parkInfo').textContent=park?`${parkName}：${park.length} 個停車場；畫出可以臨停（計時／計次）的 ${c('paid')} 個、沒寫費率的 ${c('unk')} 個（灰色）`+(c('osm')?`、OSM 補的 ${c('osm')} 個（白底 P，© OpenStreetMap contributors）`:'')+`；不畫只有月租的 ${c('month')} 個、免費的 ${c('free')} 個。藍＝一般、紫＋B＝大樓裡面（建築附設）、橘＝只能停機車`+(nh?`；標「現場沒有」隱藏的 ${nh} 個`:''):'還沒載入';
  const u=$('parkUnhide');if(u)u.style.display=parkHide.size?'':'none';findIdx=null;}
(async()=>{const v=await idbFileGet('park');if(v&&v.rows){park=v.rows;parkName=v.name||'停車場資料';}parkUpd();schedule();})();
$('parkLoad').onclick=()=>{$('parkFile').value='';$('parkFile').click();};
$('parkFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;busy(true,'讀取停車場資料…');
  try{const r=parkParse(addrText(new Uint8Array(await f.arrayBuffer())));if(!r.length){toast('這份資料看不到停車場的 TWD97 坐標（TW97X／TW97Y）',5000);return;}
    park=r;parkName=f.name;parkShow=true;localStorage.setItem('parkShow','1');idbFile('park',{name:f.name,rows:r});parkUpd();schedule();toast(`停車場資料已載入：${r.length} 個，可以臨停的 ${parkPaid().length} 個（只有月租、免費的不畫；只顯示圖的範圍內的）`,4000);}
  catch(err){toast('讀不懂這份資料：'+(err.message||err),5000);}finally{busy(false);}};
// Support 資料夾或其他地方讀到的停車場 CSV（2026-11-23）：認得出停車場坐標欄才收，回傳筆數
function parkTry(name,txt){let r;try{r=parkParse(txt);}catch(_){return 0;}if(!r.length||!r.some(p=>p.n&&p.fee!==undefined))return 0;
  park=r;parkName=name;idbFile('park',{name,rows:r});parkUpd();schedule();return r.length;}
$('parkUnhide').onclick=()=>{if(parkHide.size&&confirm(`還原標「現場沒有」隱藏的 ${parkHide.size} 個停車場？`)){parkHide.clear();parkHideSave();parkUpd();schedule();}};
$('parkClear').onclick=()=>{if(park&&confirm(`要移除「${parkName}」嗎？`)){park=null;parkName='';idbFile('park',null);parkUpd();schedule();}};
function drawPark(){if(!parkShow||!park)return;const a=toW([0,H]),b=toW([W,0]),m=40/st.view.s,sz=Math.max(9,Math.min(16,st.view.s*4));ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
  const lab=W/st.view.s<600;for(const p of park){if(p.free||!lifeIn(p)||p.x<a[0]-m||p.x>b[0]+m||p.y<a[1]-m||p.y>b[1]+m||parkHide.has(parkKey(p)))continue;const q=toS([p.x,p.y]),mo=parkMoto(p),bl=parkBld(p);
    const os=p.kind==='osm';ctx.fillStyle=os?'#f4f6f8':p.kind==='unk'?'#7a8591':mo?'#e67e22':bl?'#8e44ad':'#1e6fd9';ctx.strokeStyle=os?(mo?'#e67e22':'#1e6fd9'):'#fff';ctx.lineWidth=1.5;ctx.beginPath();ctx.rect(q[0]-sz,q[1]-sz,sz*2,sz*2);ctx.fill();ctx.stroke();
    ctx.fillStyle=os?(mo?'#e67e22':'#1e6fd9'):'#fff';ctx.font=`bold ${Math.round(sz*1.4)}px sans-serif`;ctx.fillText('P',q[0],q[1]+1);
    if(bl){const r=Math.max(6,sz*0.55),cx=q[0]+sz,cy=q[1]-sz;ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(cx,cy,r,0,TAU);ctx.fill();ctx.fillStyle='#8e44ad';ctx.font=`bold ${Math.round(r*1.5)}px sans-serif`;ctx.fillText('B',cx,cy+1);}// 大樓裡面
    if(lab&&p.n){const t1=p.n+(mo?'（機車）':'')+(p.kind==='osm'?' ·OSM':''),t2=p.kind==='osm'?(/免費/.test(p.fee)?'免費':'費率不明'):p.kind==='unk'?'費率未提供':parkFeeShort(p.fee);ctx.lineWidth=3;ctx.lineJoin='round';ctx.strokeStyle='rgba(0,0,0,.75)';
      const col=p.kind==='osm'?'#e8eef4':mo?'#ffc48a':bl?'#dcb6ff':'#8cc4ff';ctx.font='12px sans-serif';ctx.strokeText(t1,q[0],q[1]+sz+10);ctx.fillStyle=col;ctx.fillText(t1,q[0],q[1]+sz+10);
      if(t2){ctx.font='bold 12px sans-serif';ctx.strokeText(t2,q[0],q[1]+sz+25);ctx.fillStyle='#ffffff';ctx.fillText(t2,q[0],q[1]+sz+25);}}}
  ctx.restore();}
function parkTap(sp){if(!parkShow||!park)return false;let bp=null,bd=22;for(const p of park){if(p.free||!lifeIn(p)||parkHide.has(parkKey(p)))continue;const q=toS([p.x,p.y]),d=Math.hypot(q[0]-sp[0],q[1]-sp[1]);if(d<bd){bd=d;bp=p;}}
  if(!bp)return false;const v=[bp.n,bp.ad,bp.ty,(bp.car&&bp.car!=='0'?`汽車 ${bp.car} 格`:'')+(bp.mo&&bp.mo!=='0'?`${bp.car&&bp.car!=='0'?'、':''}機車 ${bp.mo} 格`:''),bp.kind==='osm'?(bp.fee||'費率不明'):(bp.fee||'費率未提供'),bp.tm,bp.note].filter(Boolean);
  setHint((bp.kind==='osm'?'【OSM，不在官方資料】':'')+(parkBld(bp)?'【大樓裡面】':'')+(parkMoto(bp)?'【只能停機車】':'')+v.join('｜'),true,{t:'現場沒有',f:()=>{if(!confirm(`「${bp.n}」現場沒有，以後不畫？（可以在 生活資訊→匯入資料 還原）`))return;parkHide.add(parkKey(bp));parkHideSave();parkUpd();setHint(baseHintText(),!!selE);schedule();}});return true;}
/* ---------- 生活資訊（2026-12-01）：廁所、停車場只顯示圖的實際範圍內的（底圖外框往外 50m）；沒開圖就照縮放顯示 ---------- */
let lifeBBc=null,lifeKey=null;
function lifeBox(){const k=nativeOn?'n'+(nFit?nFit.join(','):''):imp;const n=nativeOn?0:imp.length;if(lifeKey===k&&lifeBBc&&lifeBBc.n===n)return lifeBBc.b;
  let b=null;if(nativeOn&&nFit)b=nFit.slice();else if(imp.length){b=[Infinity,Infinity,-Infinity,-Infinity];for(const e of imp){const q=e.bb||entBox(e);if(!q||!q.every(isFinite))continue;if(q[0]<b[0])b[0]=q[0];if(q[1]<b[1])b[1]=q[1];if(q[2]>b[2])b[2]=q[2];if(q[3]>b[3])b[3]=q[3];}if(!isFinite(b[0]))b=null;}
  if(b){b[0]-=50;b[1]-=50;b[2]+=50;b[3]+=50;}lifeKey=k;lifeBBc={b,n};return b;}
const lifeIn=p=>{const b=lifeBox();return!b||p.x>=b[0]&&p.x<=b[2]&&p.y>=b[1]&&p.y<=b[3];};
function lifeToggle(k){const has=k==='wc'?wc:park,nm=k==='wc'?'廁所':'停車場';
  if(!has){toast(`還沒載入${nm}資料：在「匯入資料」載入`,3000);lifeOpen();return;}
  const on=k==='wc'?(wcShow=!wcShow):(parkShow=!parkShow);localStorage.setItem(k==='wc'?'wcShow':'parkShow',on?'1':'0');schedule();
  const P=k==='wc'?wc:parkPaid(),n=P.filter(lifeIn).length;
  toast(on?`${nm}：開（${lifeBox()?`圖的範圍內 ${n} 個`:`共 ${P.length} 個，沒開圖`}；點一下顯示資訊）`:`${nm}：關`,on?3000:1500);}
function lifeOpen(){closeSheet('layerSheet');parkUpd();wcUpd();openSheet('lifeSheet');}
/* ---------- 公廁（2026-12-01，找廁所用）：環境部「全國公廁建檔資料」CSV（latitude／longitude，或 TWD97 X／Y）；同一點的合成一個，點一下列出全部 ---------- */
let wc=null,wcName='',wcShow=localStorage.getItem('wcShow')!=='0';
const WC_MAXW=3000;// 畫面寬 3km 內才畫
function wcParse(txt){txt=txt.replace(/^﻿/,'');const R=[];let row=[],c='',q=false;
  for(let i=0;i<txt.length;i++){const ch=txt[i];if(q){if(ch==='"'){if(txt[i+1]==='"'){c+='"';i++;}else q=false;}else c+=ch;}
    else if(ch==='"')q=true;else if(ch===','){row.push(c);c='';}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&txt[i+1]==='\n')i++;row.push(c);c='';R.push(row);row=[];}else c+=ch;}
  row.push(c);R.push(row);const H=R[0].map(h=>h.trim()),col=re=>H.findIndex(h=>re.test(h));
  const iLa=col(/^(latitude|lat|緯度)$/i),iLo=col(/^(longitude|lon|lng|經度)$/i),iX=col(/^(tw97x|x_?3826|x)$/i),iY=col(/^(tw97y|y_?3826|y)$/i),iN=col(/^name$|名稱/i),iA=col(/^address$|地址|地點/i),iT=col(/^type$|^公廁類型$|廁所類型/i),iP=col(/^type2$|^公廁類別$|場所/i);
  if(iN<0||(iLa<0||iLo<0)&&(iX<0||iY<0))return null;
  const by=new Map();
  for(let i=1;i<R.length;i++){const r=R[i];if(r.length<2)continue;let x,y;
    if(iLa>=0&&iLo>=0){let la=parseFloat(r[iLa]),lo=parseFloat(r[iLo]);if(la>100&&lo<30)[la,lo]=[lo,la];// 原始資料有幾筆經緯度填反
      if(!(la>21&&la<27&&lo>118&&lo<123))continue;[x,y]=ll2tm(la,lo,121);}
    else{x=parseFloat(r[iX]);y=parseFloat(r[iY]);if(!(x>100000&&x<500000&&y>2000000))continue;}
    const k=Math.round(x)+','+Math.round(y);let p=by.get(k);if(!p){p={x:Math.round(x*10)/10,y:Math.round(y*10)/10,ad:(r[iA]||'').trim(),pl:iP>=0?(r[iP]||'').trim():'',L:[]};by.set(k,p);}
    p.L.push([(r[iN]||'').trim(),iT>=0?(r[iT]||'').trim():'']);}
  return[...by.values()];}
function wcCount(){return wc?wc.reduce((n,p)=>n+p.L.length,0):0;}
function wcUpd(){$('wcInfo').textContent=wc?`${wcName}：${wcCount()} 間廁所、${wc.length} 個地點`:'還沒載入';findIdx=null;}
(async()=>{const v=await idbFileGet('wc');if(v&&v.rows){wc=v.rows;wcName=v.name||'公廁資料';}wcUpd();schedule();})();
$('wcLoad').onclick=()=>{$('wcFile').value='';$('wcFile').click();};
function wcSet(name,r){wc=r;wcName=name;idbFile('wc',{name,rows:r});wcUpd();schedule();}
$('wcFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;busy(true,'讀取公廁資料…');
  try{const r=wcParse(addrText(new Uint8Array(await f.arrayBuffer())));if(!r||!r.length){toast('這份資料看不到公廁的坐標（latitude／longitude 或經度／緯度）',5000);return;}
    wcShow=true;localStorage.setItem('wcShow','1');wcSet(f.name,r);toast(`公廁資料已載入：${wcCount()} 間、${r.length} 個地點（只顯示圖的範圍內的）`,4000);}
  catch(err){toast('讀不懂這份資料：'+(err.message||err),5000);}finally{busy(false);}};
// Support 資料夾的 CSV：有公廁欄位（名稱＋經緯度，表頭有 diaper／公廁）才收
function wcTry(name,txt){if(!/diaper|公廁|廁所/i.test(txt.slice(0,3000)))return 0;let r;try{r=wcParse(txt);}catch(_){return 0;}if(!r||!r.length)return 0;wcSet(name,r);return wcCount();}
$('wcClear').onclick=()=>{if(wc&&confirm(`要移除「${wcName}」嗎？`)){wc=null;wcName='';idbFile('wc',null);wcUpd();schedule();}};
function drawWc(){if(!wcShow||!wc||!lifeBox()&&W/st.view.s>WC_MAXW)return;const a=toW([0,H]),b=toW([W,0]),m=40/st.view.s,sz=Math.max(8,Math.min(14,st.view.s*4));ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
  const lab=W/st.view.s<400;for(const p of wc){if(!lifeIn(p)||p.x<a[0]-m||p.x>b[0]+m||p.y<a[1]-m||p.y>b[1]+m)continue;const q=toS([p.x,p.y]);
    ctx.fillStyle='#14a37f';ctx.strokeStyle='#fff';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(q[0],q[1],sz,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle='#fff';ctx.font=`bold ${Math.round(sz*1.05)}px sans-serif`;ctx.fillText('廁',q[0],q[1]+1);
    if(lab){const nm=wcPlace(p);if(nm){ctx.font='12px sans-serif';ctx.lineWidth=3;ctx.strokeStyle='rgba(0,0,0,.75)';ctx.strokeText(nm,q[0],q[1]+sz+10);ctx.fillStyle='#8ff0cf';ctx.fillText(nm,q[0],q[1]+sz+10);}}}
  ctx.restore();}
// 地點名稱：同一點的廁所名稱去掉「-男廁」「3F」這類尾巴，取共同的部分
function wcPlace(p){const cut=t=>{for(let i=0;i<4;i++){const u=t.replace(/[-－_\s(（]*([BＢ]\d+|\d+[FＦ樓])[)）]?$/i,'').replace(/[-－_\s(（]*(男|女|混合|無障礙|親子|性別友善|友善)?(廁所?|廁)[)）]?$/,'');if(u===t)break;t=u;}return t.replace(/[-－_\s(（]+$/,'');};
  const n=p.L.map(l=>cut(l[0])).filter(Boolean);if(!n.length)return p.L.length?p.L[0][0]:'';
  let c=n[0];for(const t of n){let i=0;while(i<c.length&&i<t.length&&c[i]===t[i])i++;c=c.slice(0,i);}c=c.replace(/[-－_\s(（]+$/,'');return c.length>=2?c:n[0];}
function wcTap(sp){if(!wcShow||!wc||!lifeBox()&&W/st.view.s>WC_MAXW)return false;let bp=null,bd=22;for(const p of wc){if(!lifeIn(p))continue;const q=toS([p.x,p.y]),d=Math.hypot(q[0]-sp[0],q[1]-sp[1]);if(d<bd){bd=d;bp=p;}}
  if(!bp)return false;const T=new Map();for(const[n,t]of bp.L)T.set(t||'廁所',(T.get(t||'廁所')||0)+1);
  const v=[wcPlace(bp),bp.ad,bp.pl,[...T].map(([t,k])=>k>1?`${t}×${k}`:t).join('、')].filter(Boolean);setHint(v.join('｜'),true);return true;}
/* ---------- 搜尋（2026-11-20）：圖上的文字（底圖＋自己寫的）、門牌資料；結果依離畫面中心的距離排，點一筆跳過去 ---------- */
const findNorm=s=>String(s||'').replace(/[０-９Ａ-Ｚａ-ｚ]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0)).replace(/\s|\\P/g,'').replace(/臺/g,'台').toUpperCase();
let findIdx=null,findMark=null;
function findTexts(){const key=imp.length+'|'+st.ents.length+'|'+drawKey;if(findIdx&&findIdx.key===key)return findIdx;
  const T=[],one=new Map();// one：單一個中文字的文字（河名常一個字一個字放），依字分組
  const add=e=>{if(e.t!=='text'||!e.lines||!e.p)return;const raw=e.lines.join(' '),n=findNorm(raw);if(!n)return;const o={n,raw,x:e.p[0],y:e.p[1],h:e.h||1,ly:e.ly||'',e};T.push(o);
    if(n.length===1&&/[㐀-鿿]/.test(n)){let l=one.get(n);if(!l)one.set(n,l=[]);l.push(o);}};
  for(const e of imp)add(e);for(const e of st.ents)add(e);
  return findIdx={key,T,one};}
// 一個字一個字分開放的（例如河名「大」「漢」「溪」，字和字常隔 60～200m）：從第一個字開始，同圖層、6 倍字高或 300m 內找最近的下一個字
function findChain(q,I){const out=[],cs=[...q];if(cs.length<2||!cs.every(c=>I.one.has(c)))return out;
  for(const a of I.one.get(cs[0])){const ch=[a];let ok=true;
    for(let k=1;k<cs.length&&ok;k++){const p=ch[ch.length-1];let best=null,bd=Infinity;
      for(const b of I.one.get(cs[k])){if(b.ly!==p.ly||ch.includes(b))continue;const d=Math.hypot(b.x-p.x,b.y-p.y);if(d<bd&&d<=Math.max(6*Math.max(p.h,b.h),300)){bd=d;best=b;}}
      if(best)ch.push(best);else ok=false;}
    if(ok){const x=ch.reduce((t,o)=>t+o.x,0)/ch.length,y=ch.reduce((t,o)=>t+o.y,0)/ch.length;out.push({raw:cs.join(''),x,y,ly:a.ly,e:a.e,kind:'分開的字',ex:1});}}
  return out;}
function findAddr(q){const out=[];if(!addrRaw)return out;
  for(const raw of addrRaw)addrEach(raw,(a,c)=>{const g=i=>i<0?'':addrFw(a[i]);
    let la=g(c.L).replace(/巷$/,''),al=g(c.B).replace(/弄$/,''),no=g(c.N).replace(/號.*$/,'');
    const full=(g(c.S)||g(c.A))+(la?la+'巷':'')+(al?al+'弄':'')+(no?no+'號':'');const n=findNorm(full);if(!n.includes(q))return;
    const x=+a[c.X],y=+a[c.Y];if(!isFinite(x)||!isFinite(y)||!x||!y)return;out.push({raw:full,x,y,ly:'',kind:'門牌',ex:n===q||n.endsWith(q)?1:0});});
  return out;}
function findRun(){const q=findNorm($('findIn').value);const list=$('findList'),box=$('findRes');
  if(!q){box.style.display='none';$('findInfo').textContent='請輸入要找的字';return;}
  const I=findTexts();let R=[];
  for(const o of I.T)if(o.n.includes(q))R.push({raw:o.raw,x:o.x,y:o.y,ly:o.ly,e:o.e,kind:o.e.imp?'':'我寫的',ex:o.n===q?1:0});
  R=R.concat(findChain(q,I),findAddr(q));for(const p of parkPaid()){if(!lifeIn(p))continue;const n=findNorm(p.n+p.ad);if(n.includes(q))R.push({raw:p.n+(p.ad?'（'+p.ad+'）':''),x:p.x,y:p.y,ly:'',kind:'收費停車場',ex:findNorm(p.n)===q?1:0});}
  if(wc)for(const p of wc){if(!lifeIn(p))continue;const pl=wcPlace(p),n=findNorm(pl+p.ad+p.L.map(l=>l[0]).join(''));if(n.includes(q))R.push({raw:pl+(p.ad?'（'+p.ad+'）':''),x:p.x,y:p.y,ly:'',kind:'公廁',ex:findNorm(pl)===q?1:0});}
  const c=toW([W/2,H/2]);for(const r of R)r.d=Math.hypot(r.x-c[0],r.y-c[1]);
  R.sort((a,b)=>(b.ex-a.ex)||(a.d-b.d));const N=R.length,MAX=300;R=R.slice(0,MAX);
  $('findInfo').textContent=N?`找到 ${N} 筆`+(N>MAX?`（只列最近的 ${MAX} 筆）`:'')+'，依離畫面中心近到遠排（完全相同的排前面）':'找不到'+(addrRaw?'':'（門牌要先在「圖層 → 門牌」載入資料才找得到）');
  const esc=t=>String(t).replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
  const dist=d=>d<1000?Math.round(d)+' m':(d/1000).toFixed(d<10000?1:0)+' km';
  list.innerHTML=R.map((r,i)=>{const off=r.e&&!shown(r.e);const sub=[r.kind,r.ly,'距 '+dist(r.d),off?'圖層關閉中':''].filter(Boolean).join(' · ');
    return `<button data-i="${i}">${esc(r.raw)}<span class="fs">${esc(sub)}</span></button>`;}).join('');
  box.style.display=N?'':'none';
  list.querySelectorAll('button').forEach(b=>b.onclick=()=>findGo(R[+b.dataset.i]));}
function findGo(r){findMark={x:r.x,y:r.y,t:r.raw};closeSheet('findSheet');
  const vw=W/st.view.s;if(vw>400||vw<20)st.view.s=clampS(W/150);// 太遠或太近就調到畫面寬約 150m
  st.view.ox=W/2-r.x*st.view.s;st.view.oy=H/2+r.y*st.view.s;schedule();saveSettings();
  if(r.e&&!shown(r.e))toast(`這個文字的圖層「${r.ly}」目前關閉，圖上只看得到搜尋標記`,4000);}
function drawFind(){if(!findMark)return;const q=toS([findMark.x,findMark.y]);ctx.save();
  ctx.strokeStyle='#ff3b30';ctx.lineWidth=3;ctx.beginPath();ctx.arc(q[0],q[1],22,0,TAU);ctx.stroke();
  ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(q[0]-34,q[1]);ctx.lineTo(q[0]-14,q[1]);ctx.moveTo(q[0]+14,q[1]);ctx.lineTo(q[0]+34,q[1]);ctx.moveTo(q[0],q[1]-34);ctx.lineTo(q[0],q[1]-14);ctx.moveTo(q[0],q[1]+14);ctx.lineTo(q[0],q[1]+34);ctx.stroke();
  ctx.restore();}
$('tFind').onclick=()=>{$('findClr').style.display=findMark?'':'none';openSheet('findSheet');setTimeout(()=>{const i=$('findIn');i.focus();i.select();},250);};
// 搜尋欄清空：結果清單也收掉（2026-11-22）
const findReset=()=>{$('findRes').style.display='none';$('findList').innerHTML='';$('findInfo').textContent='找圖上的文字（底圖和自己寫的）；載入門牌資料後也找門牌。空白、全形數字、臺／台不分。';};
$('findIn').oninput=()=>{if(!$('findIn').value.trim())findReset();};
$('findX').onclick=()=>{$('findIn').value='';findReset();$('findIn').focus();};
$('findClr').onclick=()=>{findMark=null;closeSheet('findSheet');schedule();};
$('findGo').onclick=findRun;$('findIn').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('findIn').blur();findRun();}};
// 點一下：鎖點開關；長按：選要用哪幾種鎖點
{let lp=0;const b=$('tSnap');b.onpointerdown=()=>{lp=setTimeout(()=>{lp=-1;fillOsnaps($('osnapsQ'));openSheet('snapSheet');},500);};b.onpointerup=b.onpointerleave=()=>{if(lp>0)clearTimeout(lp);};
  b.oncontextmenu=e=>e.preventDefault();
  b.onclick=()=>{if(lp===-1){lp=0;return;}st.snap=!st.snap;saveSettings();updateUI();
    if(st.snap&&!localStorage.getItem('simplecad.snapTip')){localStorage.setItem('simplecad.snapTip','1');toast('長按鎖點按鈕可以選要用哪幾種鎖點',2500);}else toast(st.snap?'鎖點：開':'鎖點：關',1000);};}
$('osqMine').onclick=()=>setOsnaps(OSN_MINE);$('osqAll').onclick=()=>setOsnaps(OSN.map(x=>x[0]));$('osqNone').onclick=()=>setOsnaps([]);
$('tOrtho').onclick=()=>{st.ortho=!st.ortho;saveSettings();updateUI();toast(st.ortho?'正交：開':'正交：關',1000);};
$('tSet').onclick=()=>{fillSettings();openSheet('setSheet');};
$('tFile').onclick=()=>{fillRecent();dsInfo();$('drawInfo').textContent=impName?`目前底圖：${impName}（${imp.length} 個物件）　我畫的：${st.ents.length} 個`:`尚未開啟底圖　我畫的：${st.ents.length} 個`;openSheet('fileSheet');};
window.addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA')return;
  if(e.key==='Escape')cancelCmd();else if(e.key==='Enter')cmdOk();else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();doUndo();}
  else if(cmd&&kp.shown&&/^[0-9.\-]$/.test(e.key))kp.key(e.key);else if(cmd&&kp.shown&&e.key==='Backspace')kp.key('⌫');else if(cmd&&kp.shown&&e.key==='Delete')kp.clearAll();});

/* ---------- 圖層面板 ---------- */
/** 線型選單顯示「編號　說明」：133　鐵欄（說明取 .lin 定義第一段文字，後面的圖樣示意不要） */
// App（原生）讀圖時線型說明是空的（2026-11-23）：沒說明就查這張表（圖例總表 5 碼＋測試圖裡的 3 碼等線型名稱）
let ltDrawDesc={};// 原生 v6 起：這張圖自帶的線型說明（名稱→說明）
const LT_NAMES={"101":"連續線","106":"建築中房屋、高架鐵路、行人地下道、高架捷運、地下捷運","109":"田埂、助曲線、排水溝","111":"小徑、建築中道路","122":"高架道路","132":"板牆","133":"鐵欄","134":"水泥欄","135":"鐵絲網","136":"生籬","137":"竹垣","145":"地類界","161":"行道樹","174":"擋土牆","175":"駁坎","176":"土坎","191":"溝渠","201":"水泥牆","202":"磚牆","212":"鬆土路面","215":"行人路橋","90112":"圖廓註記","90121":"方格線","90122":"方格線註記","90211":"圖名","90212":"圖號","90221":"比例尺","90222":"高程起算註記","90223":"地圖投影坐標系","90225":"等高線間隔","90231":"圖幅接合表","90232":"行政界線略圖","90310":"中文地名","90320":"英文地名","90330":"中文註記","90340":"英文註記","90350":"等高線註記","90360":"標高點註記","90400":"圖例說明","90900":"其他","91210":"衛星控制點","91220":"精密導線點","91230":"導線點","91250":"自由測站點","91310":"一等水準點","91320":"水準點","91410":"中心樁","91420":"界樁","91430":"副樁","91440":"虛樁","91450":"測量基點樁","91920":"航測控制點","91930":"衛星定位點","92200":"省、直轄市等界","92201":"省、直轄市名","92300":"縣、省轄市、直轄市區等界","92301":"縣、省轄市、","92400":"鄉、鎮、縣轄市","92401":"鄉、鎮、縣轄市","92500":"村里界","92501":"村里名","93110":"永久性房屋","93111":"無牆壁房屋","93112":"樓層註記","93120":"建築中房屋","93130":"臨時性房屋","93212":"板牆","93214":"施工圍離","93230":"柵欄","93240":"網","93250":"籬","93260":"圍","93261":"舊城垣","93270":"門","93312":"中央政府公署","93314":"直轄市政府","93315":"縣政府","93318":"村里辦公室","93323":"直轄市議會","93324":"縣議會","93331":"大使、領事館","93332":"外國駐華辦事處","93340":"軍事機關","93411":"大專院校","93412":"中學","93413":"小學","93414":"職訓中心","93415":"幼稚園","93416":"駕訓班","93421":"圖書館","93422":"博物館","93423":"資料及陳列館","93424":"文化中心","93425":"社教館","93431":"紀念堂(館)","93432":"孔廟","93433":"忠烈祠","93434":"紀念墓園","93441":"紀念碑","93442":"紀念塔","93443":"紀念像","93444":"牌坊","93445":"牌樓","93451":"天文台","93452":"氣象台、測候所","93453":"水文觀測站","93454":"絕對重力站","93455":"衛星定位追蹤站","93460":"古蹟","93491":"升旗台","93511":"醫院","93512":"衛生所","93513":"孤兒院","93514":"養老院","93521":"殯儀館","93522":"火葬場","93523":"墓地","93524":"獨立墓","93531":"市場","93532":"地下街","93540":"戲院","93541":"劇院","93542":"音樂廳","93543":"活動中心","93544":"風景名勝區","93545":"公園","93546":"遊樂場(園)","93547":"露天劇場、音樂台","93548":"動物園","93549":"植物園","93551":"體育館","93552":"體育場","93553":"游泳池","93554":"海水浴場","93555":"運動場","93556":"球場","93560":"郵筒","93561":"郵局","93562":"電信公司營服處","93563":"電力公司服務處","93564":"電話亭","93571":"警察局、分駐所","93572":"監獄、看守所","93573":"消防隊","93574":"消防栓","93575":"防空洞","93576":"法院","93581":"銀行","93582":"證券公司","93583":"信託公司","93584":"信用合作社","93591":"塔","93592":"亭","93593":"水塔","93594":"水井","93595":"噴泉","93596":"油塔","93611":"教堂","93612":"寺廟","93613":"回教寺","93614":"宗祠","93691":"土地廟","93692":"大佛像","93711":"工廠","93712":"發電廠","93713":"造船廠","93714":"自來水廠","93721":"變電所","93722":"船塢","93723":"倉庫","93724":"油庫","93725":"抽水站","93726":"堆積場","93731":"污水處理廠","93732":"垃圾處理場","93733":"焚化爐","93734":"鍋爐","93741":"礦場","93742":"溫泉區","93744":"材料場","93781":"瓦斯整壓箱","93782":"高架配電台","93791":"輸送管","93792":"煙囪","93793":"油井、瓦斯井","93794":"油槽","93795":"瓦斯槽","93796":"儲存槽","93797":"變壓箱座","93798":"磚瓦窯","93799":"獨立標","93811":"雷達站","93812":"微波中繼站","93813":"衛星資料接收站","93814":"無線電台","93815":"天線","93821":"廣播電台","93822":"電視台","93823":"攝影棚","93891":"廣告架","93901":"界標","93902":"廢墟","93903":"靶場","93904":"階梯","93905":"碉堡","93906":"瞭望台(塔)","93907":"司令台","93908":"金爐","93909":"電信箱座","93911":"大樓","93912":"飯店(旅館)","93913":"公司","93914":"百貨公司","93915":"眷村","93916":"社區","93917":"其他","94111":"鐵路","94112":"高速鐵路","94113":"輕便鐵路","94121":"火車站","94122":"轉車台","94123":"平交道柵欄","94124":"平交道警視燈","94125":"鐵路機車廠","94211":"國道","94212":"省道","94213":"市區道路","94214":"縣道","94215":"鄉鎮道","94216":"小徑","94217":"小徑","94218":"人行道","94219":"區塊內道路","94221":"汽車站","94222":"交流道","94223":"立體交叉道","94224":"中央分隔島","94225":"行人陸橋","94226":"行地下道","94227":"收費站","94228":"加油站","94232":"交通號誌","94233":"交通標誌","94311":"地面捷運","94321":"捷運車站","94322":"捷運機車廠","94411":"鐵路隧道","94412":"公路隧道","94421":"鐵路橋","94422":"公路橋","94423":"車行吊橋","94424":"人行吊橋","94425":"浮橋","94426":"便橋","94427":"小橋","94431":"箱涵","94432":"管涵","94433":"擋土牆","94434":"路堤","94435":"路塹","94436":"駁坎","94511":"陸上機場","94512":"水上機場","94521":"跑道","94522":"滑行道","94523":"停機坪","94524":"停機棚","94525":"修護廠","94526":"航站大廈","94527":"管制塔台","94611":"商港","94612":"漁港","94613":"工礦港","94614":"軍港","94621":"港管所(哨)","94622":"防波堤","94623":"燈塔","94624":"港燈","94625":"錨地","94627":"沉船浮","94628":"消波塊","94901":"纜車線","94902":"高架索道","94903":"國道編號","94904":"省道編號","94905":"縣市道編號","94906":"鄉鎮道編號","94911":"方向指引","95111":"江、河、溪","95112":"時令河","95113":"乾河","95114":"小河","95115":"運河","95116":"溝、渠","95117":"溝、渠","95118":"暗溝","95121":"引水槽","95122":"渡口","95124":"水壩","95126":"水閘","95127":"攔河堰、攔沙壩","95128":"渡船碼頭","95132":"混凝土塊護岸","95133":"蛇籠","95134":"土坎","95141":"石磯","95142":"沙洲","95152":"瀑布","95153":"河川流向","95211":"湖泊","95212":"池塘","95213":"乾池","95214":"沼澤","95215":"濕地","95216":"水庫","95217":"蓄水池","95221":"湖濱碼頭","95222":"水涯線","95311":"崖岸","95312":"海岸線","95321":"海濱碼頭","95322":"水岸拋角石","95412":"珊瑚礁","95421":"泥底地質","95422":"沙底地質","95423":"礫底地質","95424":"岩床","95905":"島嶼","96111":"輸送線(高壓線)","96112":"配電線(電力線)","96120":"電信線路","96210":"水管","96220":"油管","96230":"瓦斯管","96911":"高壓線塔","96912":"電信塔","96914":"路燈","96920":"人孔","96921":"電力人孔","96922":"電信人孔","96923":"排水人孔","96924":"軍訊人孔","97111":"獨立樹","97121":"防風林","97122":"行道樹","97131":"針葉樹","97132":"闊葉樹","97133":"針、闊葉混合林","97134":"灌木林","97135":"竹林","97210":"草地","97220":"細草地","97311":"水田","97312":"蓮田","97321":"旱作地","97322":"蔗田","97331":"果園","97332":"茶園","97333":"菜園","97334":"花圃","97335":"苗圃","97411":"魚池","97412":"魚塭","97413":"養蚵場","97421":"牧場","97430":"鹽田","97912":"荒地","97913":"空地","97921":"地類界","97922":"田埂","98111":"計曲線","98112":"首曲線","98113":"間曲線","98114":"助曲線","98121":"一般標高點","98122":"特殊標高點","98211":"凹地","98212":"土墩、台地、小丘","98213":"斷崖","98221":"雨裂","98222":"流土","98223":"崩土","98224":"惡地","98231":"獨立岩","98232":"散岩","98233":"露岩","98240":"沙丘","9320500":"籬","9390009":"候車亭","93110H":"房屋斜線","93130H":"房屋斜線","93210a":"水泥牆","93210b":"磚牆","93210c":"石牆","93210d":"板牆","93210e":"土牆","93210f":"鋼鐵牆","93220a":"竹垣","93230a":"水泥欄","93230b":"鐵欄","93230c":"木欄","93240a":"鐵絲網","93250a":"生籬","93260a":"壘石圍","93712a":"水力發電廠","93712b":"火力發電廠","94110a":"單線鐵路","94110b":"雙線鐵路","94110c":"高架鐵路","94110d":"地下鐵路","94110e":"建築中鐵路","94200a":"產業道路","94200b":"高架道路","94200c":"鬆路面道路","94200d":"建築中道路","94226a":"行人地下道出入口","94229a":"平面停車場","94229b":"立體停車場","94229c":"停車場出入口","94300a":"高架捷運","94300b":"地下捷運","94300c":"建築中捷運","94420a":"鐵橋","94420b":"鋼筋混凝土橋","94420c":"磚石橋","94420d":"木橋","95131a":"土堤","95131b":"石堤","95131c":"混凝土堤","95131d":"小土堤","95411a":"泥濱","95411b":"沙濱","95411c":"礫濱","95411d":"岩濱","96913a":"電力桿","96913b":"電信桿","97330a":"香蕉園","97330b":"鳳梨園","97330c":"檳榔園","94214C":"縣道鬆面道路","95131C":"混凝土堤","94213A":"省道高架道路","94310A":"高架捷運","94215A":"縣道高架道路","94211A":"國道高架道路"};
function ltLabel(n){if(n==='CONTINUOUS')return'CONTINUOUS　連續線';const l=lts.find(x=>x.name===n);let d=l&&l.desc?l.desc.trim().split(/\s+/)[0]:'';if(!d||d===n){const t=(ltDrawDesc[String(n).toUpperCase()]||'').trim().split(/\s+/)[0];d=t&&t!==n?t:(LT_NAMES[n]||LT_NAMES[String(n).toUpperCase()]||'');}return d&&d!==n?n+'　'+d:n;}
/** 先點選物件再到圖層列表點別的圖層：自己畫的物件改到那層（底圖不改） */
function lyMoveSel(L){const S=selSet.size?[...selSet]:selE?[selE]:[];if(!S.length)return;const own=S.filter(e=>!e.imp&&st.ents.includes(e)&&e.ly!==L.name);
  if(!own.length){if(S.some(e=>e.imp))toast('底圖的物件不改圖層（先複製成自己的）');return;}snapshot();
  for(const e of own){const old=layerOf(e.ly);if(e.ci!=null&&old&&e.ci===old.ci)delete e.ci;e.ly=L.name;}// 原本跟著舊圖層顏色的，改跟新圖層
  saveDraw();schedule();const sk=S.length-own.length;toast(`已改 ${own.length} 個到圖層「${L.name}」`+(sk?`（略過 ${sk} 個）`:''));}
// 我的圖層可以收起來（2026-11-23）：收起時只留目前圖層那一行
let myLyFold=localStorage.getItem('myLyFold')==='1';
function myLyFoldUpd(){$('myLayers').classList.toggle('fold',myLyFold);$('myLyAdd').style.display=myLyFold?'none':'';
  $('myLyHead').textContent=myLyFold?`▸ 我的圖層（${st.layers.length} 個，只顯示目前圖層；點這裡展開）`:'▾ 我的圖層（點圓圈設為目前圖層；點這裡收起）';}
$('myLyHead').onclick=()=>{myLyFold=!myLyFold;localStorage.setItem('myLyFold',myLyFold?'1':'0');myLyFoldUpd();};
function fillLayerSheet(){
  try{updOldBtn();updSmallBar();}catch(_){}
  const box=$('myLayers');box.innerHTML='';myLyFoldUpd();
  for(const L of st.layers){// 一個圖層一行：圓圈｜色塊（顏色號）｜名稱＋線型小字｜燈泡｜⋯（改名、刪除）
    const r=document.createElement('div');r.className='lyr lyr1'+(st.cur===L.name?' cur':'');r.dataset.ly=L.name;
    const rb=document.createElement('input');rb.type='radio';rb.name='curly';rb.checked=st.cur===L.name;
    const setCur=()=>{rb.checked=true;st.cur=L.name;box.querySelectorAll('.lyr1').forEach(x=>x.classList.toggle('cur',x===r));saveSettings();lyMoveSel(L);};rb.onchange=setCur;
    const chip=document.createElement('button');chip.className='chip ci1';chip.style.background=aciHex(L.ci);chip.title='選顏色';
    const paintC=()=>{chip.style.background=aciHex(L.ci);const h=aciHex(L.ci).replace('#','');const lum=parseInt(h.slice(0,2),16)*.3+parseInt(h.slice(2,4),16)*.59+parseInt(h.slice(4,6),16)*.11;
      chip.style.color=lum>140?'#111':'#fff';chip.textContent=aciName(L.ci);chip.classList.toggle('long',chip.textContent.length>2);};paintC();
    chip.onclick=()=>openAci(L.ci,v=>{L.ci=v;paintC();saveSettings();schedule();});
    const mid=document.createElement('div');mid.className='lymid';
    const nm=document.createElement('div');nm.className='lynm';nm.textContent=L.name;nm.onclick=setCur;
    const sel=document.createElement('select');sel.className='ltmini';sel.title='線型';
    const names=['CONTINUOUS',...lts.map(l=>l.name).filter(n=>n!=='CONTINUOUS')];for(const n of names){const o=document.createElement('option');o.value=n;o.textContent=ltLabel(n);sel.appendChild(o);}
    sel.value=L.lt||'CONTINUOUS';sel.onchange=()=>{L.lt=sel.value;saveSettings();schedule();};mid.append(nm,sel);
    const eye=document.createElement('button');eye.className='lyb';eye.innerHTML=lyIcon('bulb',L.on!==false);eye.onclick=()=>{L.on=L.on===false;eye.innerHTML=lyIcon('bulb',L.on!==false);saveSettings();schedule();};
    const more=document.createElement('button');more.className='lyb';more.textContent='⋯';
    const act=document.createElement('div');act.className='lyact';act.style.display='none';
    const ren=document.createElement('button');ren.textContent='改名';ren.onclick=()=>{const v=(prompt('圖層名稱',L.name)||'').trim();if(!v||v===L.name)return;
      if(st.layers.some(x=>x!==L&&x.name===v)){toast('名稱重複');return;}for(const e of st.ents)if(e.ly===L.name)e.ly=v;if(st.cur===L.name)st.cur=v;L.name=v;saveSettings();saveDraw();fillLayerSheet();};
    const del=document.createElement('button');del.className='danger';del.textContent='刪除這個圖層';del.onclick=()=>{if(st.layers.length<=1){toast('至少要留一個圖層');return;}if(st.ents.some(e=>e.ly===L.name)){toast('這層還有東西，先刪掉或改圖層');return;}
      if(!confirm(`刪除圖層「${L.name}」？`))return;snapshot();st.layers=st.layers.filter(x=>x!==L);if(st.cur===L.name)st.cur=st.layers[0].name;saveSettings();fillLayerSheet();};
    act.append(ren,del);more.onclick=()=>{act.style.display=act.style.display==='none'?'flex':'none';};
    r.append(rb,chip,mid,eye,more);box.append(r,act);
  }
  $('baseSec').style.display=imp.length?'block':'none';
  const bb=$('baseLayers');bb.innerHTML='';
  impLayers.slice().sort((a,b)=>a.name.localeCompare(b.name,'zh-Hant')).forEach(L=>{
    const r=document.createElement('div');r.className='blyr';r.dataset.ly=L.name;r.dataset.base='1';
    const on=document.createElement('button');on.className='lyb';const fz=document.createElement('button');fz.className='lyb';
    const paint=()=>{on.innerHTML=lyIcon('bulb',!offLy.has(L.name));on.title=offLy.has(L.name)?'關閉中（點一下打開）':'打開';
      fz.innerHTML=lyIcon('sun',!frzLy.has(L.name));fz.title=frzLy.has(L.name)?'凍結中（點一下解凍）':'解凍';t.style.opacity=hidLy.has(L.name)?.45:1;};
    on.onclick=()=>{offLy.has(L.name)?offLy.delete(L.name):offLy.add(L.name);syncHid();paint();schedule();};
    fz.onclick=()=>{frzLy.has(L.name)?frzLy.delete(L.name):frzLy.add(L.name);syncHid();paint();schedule();};
    // 色塊：點一下選顏色（只改畫面）；手動設過的旁邊有 ↺ 可以改回預設
    const d=document.createElement('button');const man=!!(st.lyCol&&st.lyCol[L.name]);
    d.style.cssText=`width:20px;height:20px;border-radius:4px;background:${colorFor(lyColOf(L.name)||L.c)};flex:none;border:1px solid #fff6;padding:0;${man?'outline:2px solid #ffd24a;':''}`;
    d.title='點一下改顯示顏色（只改畫面，不動圖檔）';d.onclick=ev=>{ev.stopPropagation();openAci(hexAci(lyColOf(L.name)||L.c),v=>lyColSet(()=>{st.lyCol=st.lyCol||{};st.lyCol[L.name]=aciHex(v);}));};
    const rs=document.createElement('button');rs.className='lyb';rs.textContent='↺';rs.title='改回預設顏色';rs.style.display=man?'':'none';
    rs.onclick=ev=>{ev.stopPropagation();lyColSet(()=>{delete st.lyCol[L.name];});};
    const t=document.createElement('span');t.className='lyn';t.textContent=`${L.name}（${L.n}）`;
    paint();r.append(on,fz,d,t,rs);bb.appendChild(r);});
  for(const[id,v]of[['lyPStd','std'],['lyPCat','cat'],['lyPOrig','']])$(id).classList.toggle('on',(st.lyPreset||'')===v);
}
function syncHid(){hidLy=new Set([...offLy,...frzLy]);hidSig=[...hidLy].sort().join('|');if(nativeOn)try{CadNative.setHidden(JSON.stringify([...hidLy]));}catch(_){}lyColSync();viewSave();gridSync();}
/* 每個檔記住上次看的位置和底圖圖層開關（2026-11-27）：依 drawKey（檔名｜大小）存，打開時回到那裡；沒記錄才縮放到全圖 */
let viewSaveT=0;
function viewSave(){const k=drawKey;if(!k||k==='(無底圖)'||(!imp.length&&!nativeOn))return;clearTimeout(viewSaveT);
  viewSaveT=setTimeout(()=>{if(drawKey!==k)return;// 開新檔途中（drawKey 還沒換）不要蓋掉上一個檔的記錄
    try{const c=toW([W/2,H/2]);localStorage.setItem('simplecad.view:'+k,JSON.stringify({c,s:st.view.s,off:[...offLy],frz:[...frzLy]}));}catch(_){}},600);}
function viewRestore(){try{const v=JSON.parse(localStorage.getItem('simplecad.view:'+drawKey)||'null');if(!v||!Array.isArray(v.c)||!(v.s>0))return false;
  if(Array.isArray(v.off)){const has=new Set(impLayers.map(l=>l.name));offLy=new Set(v.off.filter(n=>has.has(n)));frzLy=new Set((v.frz||[]).filter(n=>has.has(n)));syncHid();}
  const s=clampS(v.s);st.view={s,ox:W/2-v.c[0]*s,oy:H/2+v.c[1]*s};schedule();saveSettings();return true;}catch(_){return false;}}
/* ---------- 底圖圖層顯示顏色（2026-11-27）：只改畫面、不動圖檔 ----------
   st.lyCol＝手動設的 {圖層名:#色}（照圖層名稱記住，七碼圖層名稱統一，設一次每張圖都套用）；
   st.lyPreset＝''（原圖）｜'std'（標準色：七碼用 STD7、五碼用 STD5，從作業圖整理，找不到的白色）｜'cat'（依七碼類別上色）。
   a 開頭的舊圖層照原圖（本來就是 250 號左右的灰色）；不是七碼的圖層（0、圖框…）不動。 */
const STD7={"9010101":"#ffffff","9010102":"#ffffff","9010201":"#ffffff","9010202":"#ffffff","9020000":"#ffffff","9020101":"#ffffff","9020102":"#ffffff","9020201":"#ffffff","9020202":"#ffffff","9020203":"#ffffff","9020205":"#ffffff","9020301":"#ffffff","9020401":"#ffffff","9020402":"#ffffff","9020403":"#ffffff","9020404":"#ffffff","9030300":"#ffffff","9040000":"#ffffff","9240000":"#ffffff","9250000":"#ffffff","9310100":"#ffffff","9310101":"#0000ff","9310102":"#00bfff","9310200":"#ffffff","9310300":"#ffffff","9320101":"#ffffff","9320102":"#ffffff","9320103":"#ffffff","9320104":"#ffffff","9320200":"#ffffff","9320300":"#ffffff","9320400":"#ffffff","9320500":"#00ff00","9320700":"#ffffff","9350200":"#ffffff","9350204":"#ffffff","9350902":"#ffffff","9350903":"#0000ff","9350904":"#0000ff","9350906":"#ffffff","9350909":"#ffffff","9370201":"#ffffff","9370206":"#ffffff","9370901":"#ffffff","9370902":"#ffffff","9370906":"#ffffff","9380901":"#ffffff","9390002":"#ffffff","9390004":"#ffffff","9390007":"#ffffff","9390009":"#ffffff","9410000":"#ffffff","9410100":"#ffffff","9420000":"#ff0000","9420102":"#ff0000","9420201":"#ff0000","9420202":"#ff0000","9420300":"#ff0000","9420400":"#ff0000","9420500":"#ff0000","9420600":"#ff0000","9420700":"#ff0000","9420801":"#ff0000","9420802":"#ff0000","9420901":"#ffffff","9420902":"#ffffff","9420903":"#ffffff","9420905":"#ffffff","9420906":"#ff0000","9420908":"#ff0000","9420909":"#ffffff","9421001":"#ffffff","9421003":"#ffffff","9421004":"#ffffff","9421006":"#ffffff","9421007":"#ff0000","9440200":"#ffffff","9440202":"#ffffff","9440207":"#ffffff","9440209":"#ffffff","9440301":"#ffffff","9440302":"#ffffff","9440303":"#806000","9440306":"#806000","9490005":"#ffffff","9510101":"#0000ff","9510106":"#0000ff","9510110":"#0000ff","9510201":"#0000ff","9510206":"#ffffff","9510207":"#ffffff","9510304":"#806000","9510503":"#0000ff","9520700":"#0000ff","9540202":"#ffffff","9610101":"#ffffff","9620100":"#ffffff","9690101":"#ffffff","9690102":"#ffffff","9690103":"#ffffff","9690104":"#ffffff","9690201":"#ffffff","9690202":"#ffffff","9690203":"#ffffff","9690204":"#ffffff","9690205":"#ffffff","9690209":"#ffffff","9690301":"#ffffff","9690302":"#ffffff","9710100":"#00ff00","9710200":"#00ff00","9710300":"#00ff00","9710500":"#00ff00","9710800":"#00ff00","9720000":"#00ff00","9730101":"#00ff00","9730102":"#00ff00","9730301":"#00ff00","9730306":"#00ff00","9730307":"#00ff00","9740100":"#0000ff","9790103":"#ffffff","9790201":"#00ff00","9790202":"#ffff00","9810101":"#806000","9810102":"#806000","9810201":"#806000","9810202":"#806000","9910300":"#ffffff","9910301":"#ffffff","9910403":"#ffffff","9910505":"#ffffff","9910601":"#ffffff","9910602":"#ffffff","9910603":"#ffffff","9910604":"#ffffff","9910609":"#ffffff","9910800":"#ffffff","9920102":"#ffffff","9920103":"#ffffff","9920104":"#ffffff","9920105":"#ffffff","9920201":"#ffffff","9920203":"#ffffff","9920205":"#ffffff","9920206":"#ffffff","9930101":"#ffffff","9930102":"#ffffff","9930203":"#ffffff","9930301":"#ffffff","9930302":"#ffffff","9930304":"#ffffff","9940101":"#ffffff","9940103":"#ffffff","9940105":"#ffffff","9940112":"#ffffff","9940113":"#ffffff","9940201":"#ffffff","9940202":"#ffffff","9940203":"#0000ff","9940205":"#ffffff","9940301":"#ffffff","9940401":"#ffffff","9940403":"#ffffff","9940405":"#ffffff","9950101":"#ffffff","9950103":"#ffffff","9950104":"#ffffff","9950201":"#ffffff","9950202":"#ffffff","9950203":"#ffffff","9950204":"#ffffff","9950300":"#ffffff","9950403":"#ffffff","9950501":"#ffffff","9960101":"#ffffff","9960102":"#ffffff","9960203":"#ffffff","9960204":"#ffffff","9970102":"#ffffff","9980100":"#ffffff","9980400":"#ffffff","9990000":"#00ff00"};
// 五碼標準色（2026-11-30）：從三張五碼圖整理（115-11-16 出圖為準，112-06-14、114-07-16 補沒有的），91 個代碼；
// 使用者指定：等高線棕色、駁坎 94436 青色（跟等高線分得開）、田埂 97922 黃色。找不到的白色。
const STD5={"90330":"#ffffff","93110":"#ffffff","93112":"#ffffff","93120":"#ffffff","93130":"#ffffff","93210":"#ffffff","93211":"#ffffff","93220":"#ffffff","93230":"#ffffff","93240":"#ffffff","93250":"#00ff00","93270":"#ffffff","93441":"#ffffff","93443":"#ffffff","93445":"#ffffff","93524":"#ffffff","93552":"#ffffff","93553":"#0080ff","93556":"#ffffff","93592":"#ffffff","93593":"#0080ff","93594":"#0000ff","93693":"#ffffff","93721":"#ffffff","93726":"#ffffff","93791":"#ffffff","93796":"#ffffff","93797":"#ffffff","93816":"#ffffff","93891":"#ffffff","93902":"#ffffff","93904":"#ffffff","93907":"#ffffff","94113":"#ffffff","94200":"#ffffff","94211":"#ffffff","94212":"#ff0000","94213":"#ff0000","94214":"#ff0000","94215":"#ff0000","94216":"#ffffff","94218":"#ffffff","94219":"#ffffff","94224":"#ffffff","94225":"#ffffff","94229":"#ffffff","94230":"#ffffff","94232":"#ffffff","94422":"#ffffff","94426":"#ffffff","94431":"#ffffff","94432":"#ffffff","94433":"#ffffff","94434":"#ffffff","94436":"#00ffff","94628":"#ffffff","95111":"#0080ff","95116":"#0080ff","95117":"#0080ff","95127":"#ffffff","95129":"#ffffff","95131":"#ffffff","95134":"#00ffff","95142":"#ff8000","95153":"#0080ff","95213":"#806000","95217":"#0080ff","95312":"#0000ff","95411":"#ffffff","95424":"#ffffff","96210":"#ffffff","96911":"#ffffff","96913":"#ff0000","96914":"#ffffff","96920":"#ffffff","97111":"#00ff00","97122":"#00ff00","97132":"#00ff00","97135":"#00ff00","97210":"#00ff00","97311":"#00ff00","97321":"#00ff00","97331":"#00ff00","97334":"#00ff00","97335":"#00ff00","97411":"#0080ff","97412":"#0000ff","97913":"#ffffff","97921":"#00ff00","97922":"#ffff00","98111":"#806000","98112":"#806000","98121":"#806000","99620":"#ff0000"};
const CAT7=[// 依前幾碼配色，長的先比
  ['9310102','#ff9a3c'],['9310300','#ffd27a'],['9310101','#9aa3ad'],['9310200','#ffd27a'],['931','#ffffff'],
  ['9320700','#ff5c5c'],['932','#d9925a'],['935','#b48cff'],['937','#b48cff'],['938','#b48cff'],['939','#b48cff'],
  ['9421006','#d8c25a'],['941','#ff6b6b'],['942','#ffe24a'],['943','#ffb347'],['944','#ffb347'],['945','#ffb347'],['946','#ffb347'],['949','#ffb347'],
  ['95','#3fa9ff'],['96','#ff5ccf'],['971','#2fcf6a'],['972','#7dff7d'],['973','#b5e35a'],['974','#5fd6b8'],['9790201','#8fbf3f'],['979','#c6d98a'],
  ['9810201','#b0b0b0'],['981','#c08a5a'],['98','#a07a5a'],['99','#ffb3d1'],['91','#ff7dff'],['92','#c38cff'],['903','#e6e6e6'],['904','#e6e6e6'],['90','#9aa3ad']];
function lyCode7(n){const m=/^(a?)(\d{7})/.exec(n||'');return m?{old:!!m[1],code:m[2]}:null;}
function lyCode5(n){const m=/^(a?)(\d{5})(?!\d)/.exec(n||'');return m?{old:!!m[1],code:m[2]}:null;}
function lyDim(c){const v=parseInt(c.slice(1),16),f=.6,r=Math.round((v>>16&255)*f),g=Math.round((v>>8&255)*f),b=Math.round((v&255)*f);return'#'+((r<<16)|(g<<8)|b).toString(16).padStart(6,'0');}
function lyPresetCol(n){if(st.lyPreset==='cat')st.lyPreset='std';// 依類別上色取消（2026-11-30 使用者：看不習慣），以前選過的當標準色
  const p=st.lyPreset;if(!p)return null;const k=lyCode7(n);
  if(!k){if(p!=='std')return null;const k5=lyCode5(n);if(!k5||k5.old)return null;return STD5[k5.code]||'#ffffff';}// 五碼圖：標準色用 STD5（依類別上色只有七碼）
  if(k.old)return null;// a 開頭的舊圖層本來就用 250 號左右的灰色，套色時不動（2026-11-27 使用者）
  let c=null;if(p==='std')c=STD7[k.code]||'#ffffff';else{const x=CAT7.find(([pre])=>k.code.startsWith(pre));c=x?x[1]:'#ffffff';}
  return c;}
function lyColOf(n){return(st.lyCol&&st.lyCol[n])||lyPresetCol(n);}
let lyColSig='';
function lyColSync(){const m={};for(const L of impLayers){const c=lyColOf(L.name);if(c)m[L.name]=c;}const sig=JSON.stringify(m);
  if(sig===lyColSig)return;lyColSig=sig;
  if(nativeOn){if(typeof CadNative.setLayerColors==='function'){try{CadNative.setLayerColors(sig);}catch(_){}}else if(Object.keys(m).length)toast('要裝新版 APK，底圖才會換顏色',2500);}}
// 圖框圖層：五碼「圖框」、七碼「9010101_圖廓」（2026-11-27：七碼的圖原本抓不到圖幅）
const FRAME_RE=/圖框|^a?9010101/;
/* ---------- 方格線（2026-11-27）：只畫區域檢查選的圖幅；st.gridMode＝''（關）｜'100'（100×100 方格）｜'q'（1/4 圖幅線）
   畫在底圖最下層：App 交給原生（CadNative.setGrid），網頁版在底圖快取一開始先畫。只有選的圖幅的幾十條線，不會卡。 */
let gridSegs=[],gridSig='';const GRID_COL='#505050';// 2026-11-30 使用者：ACI 251（80,80,80）；舊圖是 252，方格線要比舊圖暗一階
// 分幅線要亮（使用者 2026-12-27）：比舊圖灰（132）亮、比圖框白線暗一點；白底時反過來用深灰。100×100 方格線不變
// 可以自己選（使用者 2026-12-27）：st.qCol＝''（亮灰，白底自動換深灰）或 #rrggbb，只管分幅線
const Q_COLS=[['','亮灰'],['#ff9a3c','橘'],['#ffe14d','黃'],['#2fd6b5','青綠'],['#4fa8ff','藍'],['#ff6ad5','粉紅']];
const gridCol=()=>st.gridMode==='q'?(st.qCol||(st.bg==='white'?'#606060':'#c8c8c8')):GRID_COL;
function gridBuild(){const S=[];if(!st.gridMode)return S;let F=sheetBoxes();if(!F.length&&st.gridMode==='q')F=sheetFrames();// 分幅線：沒選圖幅＝全部圖框都畫（一幅才兩條線）
  for(const f of F){const[x0,y0,x1,y1]=f.b;
    if(st.gridMode==='q'){const cx=(x0+x1)/2,cy=(y0+y1)/2;S.push(cx,y0,cx,y1,x0,cy,x1,cy);continue;}
    for(let x=Math.ceil((x0+0.01)/100)*100;x<x1-0.01;x+=100)S.push(x,y0,x,y1);
    for(let y=Math.ceil((y0+0.01)/100)*100;y<y1-0.01;y+=100)S.push(x0,y,x1,y);}
  return S;}
function gridSync(){let S=[];try{S=gridBuild();}catch(_){}const sig=drawKey+'|'+st.gridMode+gridCol()+'|'+S.join(',');if(sig===gridSig)return;gridSig=sig;gridSegs=S;
  if(nativeOn&&typeof CadNative.setGrid==='function'){try{CadNative.setGrid(JSON.stringify(S),gridCol());}catch(_){}}
  else if(nativeOn&&S.length)toast('要裝新版 APK 才會畫方格線',2500);
  schedule();}
function drawGridWeb(){ctx.save();ctx.strokeStyle=gridCol();ctx.lineWidth=1;ctx.beginPath();const S=gridSegs;
  for(let i=0;i<S.length;i+=4){const a=toS([S[i],S[i+1]]),b=toS([S[i+2],S[i+3]]);ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);}ctx.stroke();ctx.restore();}
/* ---------- 勾選確認（2026-11-27）：檢查時一個一個勾，亮的＝還沒勾 ----------
   範圍：區域檢查選的圖幅（沒選＝全部圖框；沒有圖框＝整張圖）。舊圖（a 開頭編號層、a增建）一律不算。
   兩種都不用勾：98 開頭（等高線、標高點和數字）、圖框／圖廓／方格線。
   多維度（圖裡沒有舊圖層）：房屋的範圍線（永久、臨時、建築中、廢墟、廟宇、分棟線、增建線）不用勾；其他線、圖例（一個圖塊算一個，門也是一個）、文字（所有房屋註記含臨時／建築中／廢墟、增建註記、路名、地名、中文註記）都要。
   修正測繪（有舊圖層）：新畫的全部都要，房屋線也要。
   畫法：還沒勾的線疊亮黃色、圖例畫黃圈、文字黃框；勾過的恢復原樣（圖例、文字旁邊小 ✓）。只畫畫面裡的，太多就先不畫（放大才出現）。
   每張圖各自記（DS 的 tick:drawKey）。 */
let tickOn=false,tickList=null,tickDone=new Set(),tickFor='',tickGrid=null,tickModeNow='';
const TICK_CELL=40;
const TICK_BLD=/^(9390002|99701\d\d|93902|9361[1-4]|93691|93432)$/;// 七碼：廢墟、教堂寺廟及宗祠；五碼：廢墟、教堂～宗祠、土地廟、孔廟
function tickOldLy(ly){return /^a(\d|增建)/i.test(ly||'');}
function tickIsRev(){return impLayers.some(l=>tickOldLy(l.name)&&!/^a98/i.test(l.name));}// 只有舊等高線（a98…）不算修正測繪
function tickMode(){const m=st.tickMode||'';return m||(tickIsRev()?'rev':'multi');}
/** 圖層要不要勾：kind＝'line'|'blk'|'txt' */
function tickLyOk(ly,kind,mode){ly=ly||'';if(tickOldLy(ly))return false;if(FRAME_RE.test(ly)||/圖廓|方格|圖號|接合表/.test(ly))return false;
  const m=/^(\d{5,7})([A-Za-z]*)/.exec(ly);
  if(m){const c=m[1];if(c.startsWith('98'))return false;
    if(c.startsWith('931')){// 2026-11-27 使用者：房屋（含臨時、建築中、廢墟）的註記都要勾；多維度不用勾房屋的範圍線（永久、臨時、建築中、廢墟、分棟線、增建線）
      const txt=/TXT|X$/i.test(m[2]);if(kind==='line'&&mode==='multi'&&!txt)return false;}
    // 2026-12-25 使用者：廟宇（寺廟、教堂、宗祠…）、廢墟的範圍線多維度也不用勾（圖例、名稱照樣要）；編號不在 931，以前沒認到
    if(kind==='line'&&mode==='multi'&&TICK_BLD.test(c)&&!/TXT|X$/i.test(m[2]))return false;
    return true;}
  if(/增建/.test(ly))return !(kind==='line'&&mode==='multi');// 多維度：增建線不用勾（增建註記要）
  if(kind==='txt'&&/註記|地名|路名/.test(ly))return true;
  if(/^Q[0-9a-z]?(-|_|$)/i.test(ly)&&kind==='line')return true;
  return false;}
function tickKey(e){return e.ly+'|'+e.lines.join('')+'|'+e.p[0].toFixed(2)+'|'+e.p[1].toFixed(2);}
function tickBuild(){const mode=tickMode();tickModeNow=mode;let S=sheetBoxes();if(!S.length)S=sheetFrames();
  const hit=(x0,y0,x1,y1)=>!S.length||S.some(f=>x1>=f.b[0]&&x0<=f.b[2]&&y1>=f.b[1]&&y0<=f.b[3]);
  const L=[];const r2=v=>v.toFixed(2);
  const addLine=(ly,P)=>{if(P.length<4)return;let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;for(let i=0;i<P.length;i+=2){if(P[i]<x0)x0=P[i];if(P[i]>x1)x1=P[i];if(P[i+1]<y0)y0=P[i+1];if(P[i+1]>y1)y1=P[i+1];}
    if(!hit(x0,y0,x1,y1))return;const n=P.length;L.push({kind:'line',ly,P,bb:[x0,y0,x1,y1],k:'L|'+ly+'|'+r2(P[0])+','+r2(P[1])+'|'+r2(P[n-2])+','+r2(P[n-1])+'|'+n/2});};
  const addBlk=(ly,x,y)=>{if(!hit(x,y,x,y))return;L.push({kind:'blk',ly,p:[x,y],bb:[x,y,x,y],k:'B|'+ly+'|'+r2(x)+','+r2(y)});};
  // 文字（App、網頁都在 imp 裡）
  for(const e of imp){if(e.t!=='text'||!e.p||!e.lines||!e.lines.join('').trim())continue;if(!tickLyOk(e.ly,'txt',mode))continue;if(!hit(e.p[0],e.p[1],e.p[0],e.p[1]))continue;
    const b=e.bb||entBox(e);L.push({kind:'txt',ly:e.ly,e,p:e.p,bb:b,k:tickKey(e)});}
  if(nativeOn){const lyL=impLayers.map(l=>l.name).filter(n=>tickLyOk(n,'line',mode)),lyB=impLayers.map(l=>l.name).filter(n=>tickLyOk(n,'blk',mode));let R=null;
    try{R=JSON.parse(CadNative.areaData(JSON.stringify({b:lyL,p:lyB,l:[],g:[]}))||'null');}catch(_){}
    if(R&&!R.err){const ox=R.ox,oy=R.oy;for(const a of R.s){const ly=R.L[a[0]];if(!tickLyOk(ly,'line',mode))continue;const P=new Array(a.length-1);for(let i=1;i<a.length;i+=2){P[i-1]=a[i]+ox;P[i]=a[i+1]+oy;}addLine(ly,P);}
      for(const q of R.p){const ly=R.L[q[0]];if(tickLyOk(ly,'blk',mode))addBlk(ly,q[1]+ox,q[2]+oy);}}}
  else{const seen=new Set();
    for(const e of imp){if(e.t==='text')continue;
      if(e.g){const key=e.ly+'|'+e.g;if(seen.has(key))continue;seen.add(key);if(!tickLyOk(e.ly,'blk',mode))continue;const ip=e.gi||(e.bb?[(e.bb[0]+e.bb[2])/2,(e.bb[1]+e.bb[3])/2]:null);if(ip)addBlk(e.ly,ip[0],ip[1]);continue;}
      if(!tickLyOk(e.ly,'line',mode))continue;for(const P of entPolys(e)){const F=[];for(const q of P)F.push(q[0],q[1]);addLine(e.ly,F);}}}
  tickList=L;tickGrid=new Map();
  L.forEach((it,i)=>{const b=it.bb;const cx0=Math.floor(b[0]/TICK_CELL),cy0=Math.floor(b[1]/TICK_CELL),cx1=Math.floor(b[2]/TICK_CELL),cy1=Math.floor(b[3]/TICK_CELL);
    if((cx1-cx0+1)*(cy1-cy0+1)>400){const k='big';(tickGrid.get(k)||tickGrid.set(k,[]).get(k)).push(i);return;}
    for(let cx=cx0;cx<=cx1;cx++)for(let cy=cy0;cy<=cy1;cy++){const k=cx+','+cy;(tickGrid.get(k)||tickGrid.set(k,[]).get(k)).push(i);}});
  if(tickFor!==drawKey){tickFor=drawKey;tickDone=new Set();for(const k of dsArr('tick:'+drawKey))tickDone.add(k);}}
function tickQuery(x0,y0,x1,y1){const out=new Set();if(!tickGrid)return[];const cx0=Math.floor(x0/TICK_CELL),cy0=Math.floor(y0/TICK_CELL),cx1=Math.floor(x1/TICK_CELL),cy1=Math.floor(y1/TICK_CELL);
  if((cx1-cx0+1)*(cy1-cy0+1)>20000)return null;// 太遠：不查
  for(let cx=cx0;cx<=cx1;cx++)for(let cy=cy0;cy<=cy1;cy++){const a=tickGrid.get(cx+','+cy);if(a)for(const i of a)out.add(i);}
  const big=tickGrid.get('big');if(big)for(const i of big)out.add(i);
  return[...out].filter(i=>{const b=tickList[i].bb;return b[2]>=x0&&b[0]<=x1&&b[3]>=y0&&b[1]<=y1;});}
function tickSave(){DS.set('tick:'+drawKey,JSON.stringify([...tickDone]),tickDone.size);}
function tickCount(){let n=0;for(const e of tickList)if(qTickOk(e))n++;return n;}
function tickHint(){const n=tickList?tickList.length:0,nm=tickModeNow==='rev'?'修正測繪':'多維度';return n?`勾選確認（${nm}）：已勾 ${tickCount()}／${n}（點線、圖例、文字勾選；取消用框選）`:`勾選確認（${nm}）：選的範圍裡沒有要勾的東西`;}
function tickToggleMode(){tickOn=!tickOn;if(tickOn){busy(true,'整理要勾的東西…');setTimeout(()=>{try{tickBuild();}finally{busy(false);}if(!tickList.length)toast('選的範圍裡沒有要勾的東西',2500);tickUi();},30);return;}
  tickUi();}
function tickUi(){$('tickBtn').classList.toggle('on',tickOn);$('tickBtn').textContent=tickOn?'結束勾選確認':'勾選確認';tickHintShow();schedule();}
function tickHintShow(){if(!tickOn){setHint(baseHintText(),false);return;}setHint(tickHint(),true,{t:'下一個',f:tickNext});}
function tickNext(){if(!tickList)return;const c=toW([W/2,H/2]);let b=null,bd=Infinity;
  for(const it of tickList){if(qTickOk(it))continue;const p=it.p||[(it.bb[0]+it.bb[2])/2,(it.bb[1]+it.bb[3])/2];const d=Math.hypot(p[0]-c[0],p[1]-c[1]);if(d<bd){bd=d;b=p;}}
  if(!b){toast('全部勾完了',2000);return;}const s=Math.max(st.view.s,clampS(25));st.view={s,ox:W/2-b[0]*s,oy:H/2+b[1]*s};schedule();}
function tickBox(e){const b=e.bb||entBox(e),a=toS([b[0],b[3]]),c=toS([b[2],b[1]]);return[Math.min(a[0],c[0]),Math.min(a[1],c[1]),Math.max(a[0],c[0]),Math.max(a[1],c[1])];}
function tickSegD(sp,P){let best=Infinity;for(let i=2;i<P.length;i+=2){const a=toS([P[i-2],P[i-1]]),b=toS([P[i],P[i+1]]);const dx=b[0]-a[0],dy=b[1]-a[1],l2=dx*dx+dy*dy;let t=l2?((sp[0]-a[0])*dx+(sp[1]-a[1])*dy)/l2:0;t=Math.max(0,Math.min(1,t));const d=Math.hypot(a[0]+t*dx-sp[0],a[1]+t*dy-sp[1]);if(d<best)best=d;}return best;}
/** 框選確認：框（螢幕兩點）或套索（世界多邊形）裡的一次勾；整個在裡面才算；裡面全部勾過就整批取消 */
function tickRegion(B,poly){if(!tickList)return;let R;if(poly){R=[1e18,1e18,-1e18,-1e18];for(const p of poly){R[0]=Math.min(R[0],p[0]);R[1]=Math.min(R[1],p[1]);R[2]=Math.max(R[2],p[0]);R[3]=Math.max(R[3],p[1]);}}
  else{const a=toW(B[0]),b=toW(B[1]);R=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])];}
  const inR=(x,y)=>x>=R[0]&&x<=R[2]&&y>=R[1]&&y<=R[3]&&(!poly||inPoly(poly,x,y));
  const C=[];for(const it of tickList){const b=it.bb;if(b[0]<R[0]||b[2]>R[2]||b[1]<R[1]||b[3]>R[3])continue;
    let ok;if(it.kind==='line'){ok=true;for(let i=0;i<it.P.length;i+=2)if(!inR(it.P[i],it.P[i+1])){ok=false;break;}}else ok=inR(it.p[0],it.p[1]);if(ok)C.push(it);}
  if(C.length){const n=C.length;for(let i=n;i--;)if(qCov(C[i]))C.splice(i,1);if(!C.length){toast('這一塊已經標成完成，要改先到「分幅完成」取消',2500);return;}}// 完成的分幅不動到裡面的勾選
  if(!C.length){toast('框裡沒有要勾的東西（整個在框裡才算）',2000);return;}
  const all=C.every(it=>tickDone.has(it.k));for(const it of C){if(all)tickDone.delete(it.k);else tickDone.add(it.k);}tickSave();
  toast(all?`取消勾選 ${C.length} 個`:`勾選 ${C.length} 個`,1500);tickHintShow();}
/** 點一下勾選（2026-11-30 改：同事回報「有的消不掉」＝兩樣疊在一起時每次都點到同一個、第二下又取消）：
   附近（判定範圍內）有還沒勾的就勾還沒勾的最近那個，距離差不到 1.5px 的（完全重疊的重複線、同一點的圖例＋文字）一起勾；
   附近全部勾過了才是取消最近那個（連同跟它重疊的）。 */
function tickTap(sp){if(!tickList)return false;const w=toW(sp),r=16/st.view.s,C=tickQuery(w[0]-r,w[1]-r,w[0]+r,w[1]+r);if(!C)return false;const H=[];
  for(const i of C){const it=tickList[i];let d;
    if(it.kind==='txt'){const R=tickBox(it.e);if(sp[0]<R[0]-8||sp[0]>R[2]+8||sp[1]<R[1]-8||sp[1]>R[3]+8)continue;d=Math.hypot(sp[0]-(R[0]+R[2])/2,sp[1]-(R[1]+R[3])/2)*0.5;}// 文字、圖例優先於線
    else if(it.kind==='blk'){const q=toS(it.p);d=Math.hypot(q[0]-sp[0],q[1]-sp[1]);if(d>16)continue;d*=0.5;}
    else{d=tickSegD(sp,it.P);if(d>12)continue;}
    H.push([d,it]);}
  // 2026-11-30：勾過的點了不會取消（以前全勾過再點＝取消，一直搶走區域檢查標記的點擊）；附近都勾過就交給後面（區域檢查標記、門牌…）。
  // 取消只能用框選／套索（tickRegion：框裡全勾過就整批取消）
  if(!H.length)return false;const und=H.filter(h=>!qTickOk(h[1]));if(!und.length)return false;let bd=Infinity;for(const h of und)if(h[0]<bd)bd=h[0];
  const sel=und.filter(h=>h[0]<=bd+1.5).map(h=>h[1]);
  for(const it of sel)tickDone.add(it.k);if(sel.length>1)toast(`重疊的 ${sel.length} 個一起勾`,1200);tickSave();
  try{navigator.vibrate&&navigator.vibrate(15);}catch(_){}tickHintShow();schedule();return true;}
function drawTick(){if(!tickOn||!tickList||tickFor!==drawKey)return;const a=toW([-20,H+20]),b=toW([W+20,-20]);const C=tickQuery(a[0],a[1],b[0],b[1]);
  if(!C||C.length>6000){ctx.save();ctx.font='13px sans-serif';ctx.fillStyle='#ffd21f';ctx.fillText('勾選確認：放大才顯示',12,90);ctx.restore();return;}
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  ctx.strokeStyle='rgba(255,210,31,.55)';ctx.lineWidth=5;ctx.beginPath();
  for(const i of C){const it=tickList[i];if(it.kind!=='line'||qTickOk(it))continue;const P=it.P;let q=toS([P[0],P[1]]);ctx.moveTo(q[0],q[1]);for(let j=2;j<P.length;j+=2){q=toS([P[j],P[j+1]]);ctx.lineTo(q[0],q[1]);}}
  ctx.stroke();ctx.lineWidth=2;
  const chk=(x,y)=>{ctx.strokeStyle='#8a929c';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+4,y+4);ctx.lineTo(x+11,y-5);ctx.stroke();};
  for(const i of C){const it=tickList[i];const done=tickDone.has(it.k);if(!done&&qCov(it))continue;
    if(it.kind==='txt'){const r=tickBox(it.e);if(r[2]-r[0]<2&&r[3]-r[1]<2)continue;if(done)chk(r[2]+3,r[1]+(r[3]-r[1])/2);else{ctx.strokeStyle='#ffd21f';ctx.strokeRect(r[0]-4,r[1]-3,r[2]-r[0]+8,r[3]-r[1]+6);}}
    else if(it.kind==='blk'){const q=toS(it.p);if(done)chk(q[0]+6,q[1]);else{ctx.strokeStyle='#ffd21f';ctx.beginPath();ctx.arc(q[0],q[1],9,0,TAU);ctx.stroke();}}}
  ctx.restore();}
function lyColSet(fn){fn();saveSettings();lyColSync();schedule();fillLayerSheet();}
let hidSig='';
function lyIcon(k,act){
  if(k==='bulb')return act?'<svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z" fill="#ffd54a" stroke="#c9a227"/><rect x="9" y="17" width="6" height="3" rx="1" fill="#9aa1ab"/></svg>'
    :'<svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z" fill="#3d4ea0" stroke="#5b6bc0"/><rect x="9" y="17" width="6" height="3" rx="1" fill="#6b7280"/></svg>';
  return act?'<svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="12" r="4.2" fill="#ffb84a"/><g stroke="#ffb84a" stroke-width="2" stroke-linecap="round"><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></g></svg>'
    :'<svg viewBox="0 0 24 24" width="22" height="22"><g stroke="#7fd3ff" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6M9.5 4l2.5 2.5L14.5 4M9.5 20l2.5-2.5 2.5 2.5"/></g></svg>';
}
$('addLy').onclick=()=>{const v=$('newLy').value.trim();if(!v)return;if(st.layers.some(l=>l.name===v)){toast('已經有這個圖層');return;}snapshot();st.layers.push({name:v,ci:7,lt:'CONTINUOUS',on:true});st.cur=v;$('newLy').value='';saveSettings();fillLayerSheet();};
$('lyPStd').onclick=()=>lyColSet(()=>{st.lyPreset='std';});$('lyPCat').onclick=()=>lyColSet(()=>{st.lyPreset='cat';});
$('lyPOrig').onclick=()=>{if(st.lyCol&&Object.keys(st.lyCol).length&&!confirm('也清掉一層一層手動設的顏色？\n（取消＝只關掉套色，手動設的保留）'))lyColSet(()=>{st.lyPreset='';});else lyColSet(()=>{st.lyPreset='';st.lyCol={};});};
$('lyAll').onclick=()=>{offLy.clear();for(const L of st.layers)L.on=true;saveSettings();syncHid();fillLayerSheet();schedule();};/* 自己加的圖層也一起開（2026-12-24） */// 全開不解除凍結
$('lyNone').onclick=()=>{impLayers.forEach(l=>offLy.add(l.name));for(const L of st.layers)L.on=false;saveSettings();syncHid();fillLayerSheet();schedule();};

/* ---------- 點到物件時：關閉這個圖層／到圖層列表找它 ---------- */
function updSelBar(){const b=$('selBar');if(!b)return;const show=!cmd;b.style.display=show?'flex':'none';if(!show)return;
  $('selRep').style.display=lastCmd?'':'none';if(lastCmd)$('selRep').textContent='↻ '+lastCmd.n;$('selBox').style.borderRadius=lastCmd?'0':'';
  $('selLasso').style.display=boxArm?'':'none';$('selLasso').textContent=st.boxLasso?'套索':'矩形';$('selLasso').classList.toggle('on',!!st.boxLasso);
  $('selBox').textContent=boxArm?(st.boxLasso?'框選：拖曳圈範圍':'框選：拖曳畫框'):'框選';$('selBox').classList.toggle('on',boxArm);$('selLock').textContent=st.lockBase?'底圖已鎖':'鎖定底圖';$('selLock').classList.toggle('on',!!st.lockBase);
  $('selClr').style.display=selSet.size?'':'none';$('selClr').textContent=`清除（${selCount()}）`;$('selTh').style.display=[...selSet].some(e=>!e.imp&&(e.t==='text'||e.t==='dim'))?'':'none';$('selOff').style.display=$('selList').style.display=selE?'':'none';}
function lockBaseToggle(){st.lockBase=!st.lockBase;saveSettings();if(st.lockBase){let n=0;for(const e of [...selSet])if(e.imp){selSet.delete(e);n++;}if(selE&&selE.imp)selE=[...selSet].pop()||null;}
  toast(st.lockBase?'底圖已鎖定：選取、框選只會選到自己畫的':'底圖解鎖：可以選到底圖',2200);updSelBar();schedule();}
$('selLock').onclick=lockBaseToggle;
$('selRep').onclick=repeatCmd;
$('selBox').onclick=()=>{boxArm=!boxArm;updSelBar();if(boxArm)toast(tickOn?'拖曳框起來：框裡的一次勾選（全部勾過的話整批取消）':st.boxLasso?'套索：按住拖出範圍，放開自動封口，選整個在裡面的（累加）':'拖曳畫框：往右拉選框內的、往左拉碰到就選（累加）'+'；框選會一直開著，再按一次才關，移動畫面用雙指',3000);};
$('selLasso').onclick=()=>{st.boxLasso=!st.boxLasso;saveSettings();updSelBar();toast(st.boxLasso?'套索：按住拖出任意形狀':'矩形框選',1500);};
// 改字高（2026-12-02）：選到的自己的文字、標註一起改；文字對齊點不動，標註的線不動
$('selTh').onclick=()=>{const E=[...selSet].filter(e=>!e.imp&&(e.t==='text'||e.t==='dim'));if(!E.length)return;
  const v=prompt(`字高（選到 ${E.length} 個文字／標註）`,String(+(+E[0].h||st.textH).toFixed(3)));if(v==null||!isFinite(+v)||+v<=0)return;const h=+v;snapshot();
  for(const e of E){if(e.t==='text'){const k=h/(e.h||h);e.ls=(e.ls||e.h*1.667)*k;e.y0=(e.y0||0)*k;e.h=h;delete e.rc;delete e._sg;delete e.bb;}else{e.h=h;delete e.bb;}}
  saveDraw();schedule();toast(`已改字高 ${h}：${E.length} 個`);};
$('selClr').onclick=()=>{selSet.clear();selE=null;boxArm=false;setHint(baseHintText(),false);updSelBar();schedule();};
function closeSelLayer(){if(!selE)return;const n=selE.ly||'0';
  if(selE.imp){offLy.add(n);syncHid();}else{const L=st.layers.find(l=>l.name===n);if(L){L.on=false;saveSettings();}}
  selE=null;setHint(baseHintText(),false);toast('已關閉圖層「'+n+'」（到圖層裡可再打開）',2500);schedule();}
function showSelLayer(){if(!selE)return;const n=selE.ly||'0';fillLayerSheet();openSheet('layerSheet');
  setTimeout(()=>{const r=[...document.querySelectorAll('#layerSheet [data-ly]')].find(x=>x.dataset.ly===n&&(x.dataset.base==='1')===!!selE.imp);
    if(!r)return;r.scrollIntoView({block:'start',behavior:'smooth'});r.classList.add('lyhl');setTimeout(()=>r.classList.remove('lyhl'),2500);},120);}
$('selOff').onclick=closeSelLayer;$('selList').onclick=showSelLayer;

/* ---------- 舊圖（a 開頭圖層）一鍵開關、小線段標記 ---------- */
// 舊圖 a 開頭、新圖數字開頭、Q 不確定線；等高線（98111 計曲線、98112 首曲線…）不抓小線段
const OLD_RE=/^a/i,NEW_RE=/^\d/,Q_RE=/^q/i,CONTOUR_RE=/^a?9811|曲線/i;
const smallMaxV=()=>{const v=+st.smallMax;return v>0?v:1;};const areaTolV=()=>{const v=+st.areaTol;return v>0?v:0.05;};const edgeTolV=()=>{const v=+st.edgeTol;return v>0?v:0.001;};// 舊圖：a 開頭；新圖：數字開頭（不含 0 圖層）
const oldLayers=()=>impLayers.filter(l=>OLD_RE.test(l.name)).map(l=>l.name);
const newLayers=()=>impLayers.filter(l=>NEW_RE.test(l.name)&&l.name!=='0'&&!CONTOUR_RE.test(l.name)).map(l=>l.name);
const qLayers=()=>impLayers.filter(l=>Q_RE.test(l.name)).map(l=>l.name);
// 七碼圖（圖層大多是七碼）：房屋類（永久 9310100、分棟 9310101、屋頂增建 9310102、臨時 9310300）小線段不抓（2026-12-15 使用者，只限七碼）
const isK7Map=()=>{let a=0,b=0;for(const l of impLayers){if(/^a?\d{7}/.test(l.name))a++;else if(/^a?\d{5}(?!\d)/.test(l.name))b++;}return a>b;};
const smallLayers=()=>{const k7=isK7Map();return newLayers().filter(n=>!(k7&&/^93101(00|01|02)|^9310300/.test(n)));};
function oldOff(){const o=oldLayers();return o.length&&o.every(n=>offLy.has(n));}
function updOldBtn(){const b=$('lyOld');if(!b)return;if(document.activeElement!==$('smallMax'))$('smallMax').value=smallMaxV();const o=oldLayers();b.disabled=!o.length;b.textContent=o.length?(oldOff()?'開舊圖':'關舊圖'):'無舊圖';
  if(document.activeElement!==$('areaTol'))$('areaTol').value=areaTolV();
  if($('edgeTol')&&document.activeElement!==$('edgeTol'))$('edgeTol').value=edgeTolV();
  $('lyArea').textContent=smallMarks&&smallMode==='area'?'取消區域檢查標記':'區域檢查';}
$('lyOld').onclick=()=>{const o=oldLayers();if(!o.length)return;if(oldOff())o.forEach(n=>offLy.delete(n));else o.forEach(n=>offLy.add(n));syncHid();fillLayerSheet();schedule();};
let smallMarks=null,smallIdx=-1,smallKey='',smallMode='small',smallHl=true;// smallHl：目前這筆的範圍、缺口、指示線要不要畫（點旁邊空白處就收起來）
// 網頁版（DXF）找孤立小線段：規則同原生端
function findSmallJS(S,max,NW,QS){
  const link=(a,b)=>a===b;// 只看同一個圖層（Q 也一樣）
  const tol=0.02,polyLen=P=>{let l=0;for(let i=1;i<P.length;i++)l+=dist(P[i-1],P[i]);return l;};
  const C=imp.filter(e=>!e.g&&S.has(e.ly)&&(e.t==='line'||e.t==='pline'||e.t==='arc'));
  const info=new Map();for(const e of C){const P=entPolys(e)[0];const l=polyLen(P);info.set(e,{P,l,small:l<max&&l>1e-9});}
  const dPl=(p,P)=>{let b=Infinity;for(let i=1;i<P.length;i++)b=Math.min(b,dist(p,closestOnSeg(p,P[i-1],P[i])));return b;};
  const touch=(A,B)=>dPl(A[0],B)<tol||dPl(A[A.length-1],B)<tol||dPl(B[0],A)<tol||dPl(B[B.length-1],A)<tol;
  const near=e=>{const b=e.bb||entBox(e);return grid?queryImp(b[0]-tol,b[1]-tol,b[2]+tol,b[3]+tol):imp;};
  const done=new Set(),out=[];
  for(const e of C){const I=info.get(e);if(!I.small||done.has(e))continue;
    const Q=[e];done.add(e);let total=0,iso=true,bb=[Infinity,Infinity,-Infinity,-Infinity];
    while(Q.length){const j=Q.shift(),J=info.get(j);total+=J.l;const b=j.bb||entBox(j);bb=[Math.min(bb[0],b[0]),Math.min(bb[1],b[1]),Math.max(bb[2],b[2]),Math.max(bb[3],b[3])];
      if(total>=max){iso=false;continue;}
      for(const k of near(j)){if(k===j||!link(j.ly,k.ly))continue;const K=info.get(k),KP=K?K.P:entPolys(k)[0];if(!KP||!touch(J.P,KP))continue;
        if(K&&K.small){if(!done.has(k)){done.add(k);Q.push(k);}}else iso=false;}}
    if(iso&&total<max)out.push({x:(bb[0]+bb[2])/2,y:(bb[1]+bb[3])/2,len:total,l:e.ly});}
  return out;
}
/** 樓梯上標行走方向的短箭頭（一段線加一個小鉤，轉彎 120° 以上）不是斷掉的小線段（使用者 2026-12-30，299470.27 2766833.62）；直的短線照抓。
 *  手機原生回來的只有位置和長度，形狀另外用 areaData 要，不用改 APK */
function smallNoArrow(L){const ST=new Set(L.map(m=>m.l).filter(n=>/階梯|^a?93904/.test(n)));if(!ST.size)return L;const A=[];
  const add=P=>{if(P.length<3)return;let l=0,sharp=false;for(let i=1;i<P.length;i++){l+=dist(P[i-1],P[i]);if(i>1){const ux=P[i-1][0]-P[i-2][0],uy=P[i-1][1]-P[i-2][1],vx=P[i][0]-P[i-1][0],vy=P[i][1]-P[i-1][1],n=Math.hypot(ux,uy)*Math.hypot(vx,vy);if(n>1e-9&&(ux*vx+uy*vy)/n<=-.5)sharp=true;}}
    if(!sharp||l>smallMaxV())return;const X=P.map(p=>p[0]),Y=P.map(p=>p[1]);A.push([(Math.min(...X)+Math.max(...X))/2,(Math.min(...Y)+Math.max(...Y))/2,l]);};
  if(nativeOn){let D=null;try{D=JSON.parse(CadNative.areaData(JSON.stringify({b:[...ST],p:[],l:[],g:[]}))||'null');}catch(_){}if(!D||!D.s)return L;for(const a of D.s){const P=[];for(let i=1;i+1<a.length;i+=2)P.push([a[i]+D.ox,a[i+1]+D.oy]);add(P);}}
  else for(const e of imp)if(!e.g&&ST.has(e.ly)&&e.t==='pline')add(entPolys(e)[0]||[]);
  return A.length?L.filter(m=>!(ST.has(m.l)&&A.some(a=>Math.abs(a[0]-m.x)<.05&&Math.abs(a[1]-m.y)<.05&&Math.abs(a[2]-m.len)<.02))):L;}
async function findSmall(){
  const nw=smallLayers(),q=qLayers(),only=nw.concat(q);let L=[];
  if(!only.length){toast('沒有數字開頭的新圖層或 Q 圖層');return;}
  if(nativeOn){try{L=await CadCall('Cad','small',{max:smallMaxV(),only,q});}catch(err){toast('找小線段失敗：'+(err.message||err));return;}}
  else L=findSmallJS(new Set(only),smallMaxV(),new Set(nw),new Set(q));
  L=smallNoArrow(L);
  smallKey=impName;smallMode='small';setTimeout(()=>{okApply();updSmallBar();schedule();},0);smallMarks=L.map(m=>({p:[m.x,m.y],len:m.len,l:m.l}));smallIdx=-1;
  toast(smallMarks.length?`找到 ${smallMarks.length} 段小於 ${smallMaxV()}m 的線（新圖層和 Q 圖層、不含等高線、沒跟同圖層線相接的）`:'沒有找到小線段',3000);
  if(!smallMarks.length)smallMarks=null;updSmallBar();schedule();
}
const smallVis=()=>smallMarks?smallMarks.filter(markVis):[];
function updSmallBar(){const b=$('smallBar');if(!smallMarks){b.style.display='none';if(mkBoxArm)mkBoxSet(false);return;}$('smBox').classList.toggle('on',mkBoxArm);b.style.display='flex';$('smList').style.display=smallMode==='area'?'':'none';$('smBox').style.display=smallMode==='area'?'':'none';if(mkBoxArm&&smallMode!=='area'){mkBoxArm=false;$('smBox').classList.remove('on');}$('smFill').style.display=smallMode==='area'&&areaTopo?'':'none';if(smallMode!=='area'||!smallMarks){fillMode=false;$('smFill').classList.remove('on');}
  const V=smallVis(),m=smallMarks[smallIdx],nok=V.filter(x=>x.ok).length;$('smOk').classList.toggle('on',!!(m&&m.ok));$('smallTxt').textContent=(m&&m.ok?'✓ ':'')+(m&&markVis(m)?(m.msg?`${V.indexOf(m)+1}/${V.length}　${m.msg}`:`${V.indexOf(m)+1}/${V.length}　${m.len.toFixed(2)}m　${m.l}`):(smallMode==='area'?`區域問題 ${V.length} 處`:smallMode==='rname'?`路名問題 ${V.length} 處`:`小線段 ${V.length} 段`)+(nok?`（已確認 ${nok}）`:''));}
/* 已確認：看過的標記點一下變灰色，記在這台裝置上（每張圖分開） */
const okKey=m=>(m.type||'s')+'|'+m.p[0].toFixed(1)+'|'+m.p[1].toFixed(1);
/** 同一點（5cm 內）的問題（2026-11-30）：同種類的合併成一個（訊息 ①②…）；不同種類的畫面上左右錯開（m.cn 個裡第 m.cl 個），
    細線連回真正的位置。以前疊成同心圓（橘＋黃、紫＋淡紫），點也只點得到一個。 */
function markCluster(M){const cell=new Map(),key=(x,y)=>Math.floor(x/0.05)+','+Math.floor(y/0.05),grp=[];
  for(const m of M){const cx=Math.floor(m.p[0]/0.05),cy=Math.floor(m.p[1]/0.05);let g=null;
    for(let dx=-1;dx<=1&&!g;dx++)for(let dy=-1;dy<=1&&!g;dy++){const a=cell.get((cx+dx)+','+(cy+dy));if(a)for(const gi of a){const h=grp[gi][0];if(Math.hypot(h.p[0]-m.p[0],h.p[1]-m.p[1])<0.05){g=gi;break;}}}
    if(g==null){g=grp.length;grp.push([]);const k=key(m.p[0],m.p[1]);(cell.get(k)||cell.set(k,[]).get(k)).push(g);}grp[g].push(m);}
  const C='①②③④⑤⑥⑦⑧⑨',out=[];
  for(const G of grp){const byT=new Map();for(const m of G){const a=byT.get(m.type);if(a)a.push(m);else byT.set(m.type,[m]);}
    const R=[];for(const[,a]of byT){const m=a[0];if(a.length>1){const ms=[...new Set(a.map(x=>x.msg||''))];if(ms.length>1)m.msg=ms.map((t,i)=>(C[i]||'・')+t).join('　');}R.push(m);}
    R.forEach((m,i)=>{m.cn=R.length;m.cl=i;out.push(m);});}
  return out;}
/** 標記在畫面上的位置：同一點不同種類的左右錯開 38px */
function markQ(m){const q=toS(m.p);if(m.cn>1)q[0]+=(m.cl-(m.cn-1)/2)*38;return q;}
function okLoad(){return new Set(dsArr('ok:'+impName));}
function okSave(){if(!smallMarks)return;const S=okLoad(),Y=new Set();for(const m of smallMarks)if(m.ok&&!m.qd)Y.add(okKey(m));for(const m of smallMarks){if(m.qd)continue;/* 分幅完成帶出來的確認不寫進去 */const k=okKey(m);if(Y.has(k))S.add(k);else S.delete(k);}/* 同一把鑰匙有一個確認就算（以前後面沒確認的會把前面的刪掉） */DS.set('ok:'+impName,JSON.stringify([...S]),S.size);}
function okApply(){const S=okLoad();if(smallMarks)for(const m of smallMarks){const a=S.has(okKey(m)),q=!a&&smallMode==='area'&&qCov(m);m.ok=a||q;m.qd=q;}}
/** 區域檢查列「框」：框（螢幕兩點）或套索（世界多邊形）裡看得到的標記（點 m.p 在裡面就算，同點不同種類一起）；
   有沒確認的＝全部確認；全部確認過＝整批取消（2026-12-11 使用者，跟勾選確認的框選分開） */
function markRegion(B,poly){if(!smallMarks)return;let R;
  if(poly){R=[1e18,1e18,-1e18,-1e18];for(const p of poly){R[0]=Math.min(R[0],p[0]);R[1]=Math.min(R[1],p[1]);R[2]=Math.max(R[2],p[0]);R[3]=Math.max(R[3],p[1]);}}
  else{const a=toW(B[0]),b=toW(B[1]);R=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])];}
  const C=smallMarks.filter(m=>markVis(m)&&!m.qd&&m.p[0]>=R[0]&&m.p[0]<=R[2]&&m.p[1]>=R[1]&&m.p[1]<=R[3]&&(!poly||inPoly(poly,m.p[0],m.p[1])));
  if(!C.length){toast('框裡沒有區域檢查的標記',1800);return;}
  const all=C.every(m=>m.ok),n=C.filter(m=>!m.ok).length;for(const m of C)m.ok=!all;okSave();updSmallBar();schedule();
  toast(all?`取消確認 ${C.length} 個標記`:`確認 ${n} 個標記`+(n<C.length?`（另外 ${C.length-n} 個本來就確認過）`:''),1800);}
function mkBoxHint(){if(!mkBoxArm)return;setHint(st.boxLasso?'框選確認標記：按住拖出範圍（套索），放開就確認；全部確認過就整批取消':'框選確認標記：拖曳畫框，放開就確認；全部確認過就整批取消（會一直開著，再按「框」才關，移動畫面用雙指）',true,
  {t:st.boxLasso?'套索':'矩形',f:()=>{st.boxLasso=!st.boxLasso;saveSettings();updSelBar();mkBoxHint();}});}
function mkBoxSet(on){mkBoxArm=!!on;$('smBox').classList.toggle('on',mkBoxArm);if(mkBoxArm)mkBoxHint();else setHint(baseHintText(),!!selE);}
function okToggle(){const m=smallMarks&&smallMarks[smallIdx];if(!m)return;if(m.qd){toast('這一塊已經標成完成，要改先到「分幅完成」取消',2500);return;}m.ok=!m.ok;okSave();updSmallBar();schedule();}
function smallGo(d){const V=smallVis().filter(m=>!m.qd);if(!V.length){toast(smallMode==='area'?'開著的分類裡沒有問題':smallMode==='rname'?'沒有路名問題':'目前開著的圖層沒有小線段');return;}
  let k=V.indexOf(smallMarks[smallIdx]);k=k<0?(d>=0?0:V.length-1):(k+d+V.length)%V.length;const m=V[k];smallIdx=smallMarks.indexOf(m);smallHl=true;
  const v=st.view;v.s=Math.max(v.s,40);v.ox=W/2-m.p[0]*v.s;v.oy=H/2+m.p[1]*v.s;updSmallBar();schedule();}
function drawSmall(){updSelBar();if(smallMarks&&smallKey!==impName){smallMarks=null;updSmallBar();}if(!smallMarks)return;const cm=smallHl?smallMarks[smallIdx]:null;ctx.save();
  for(const m of smallMarks){if(!markVis(m)||m.qd&&m!==cm)continue;const q=markQ(m);if(q[0]<-60||q[1]<-30||q[0]>W+60||q[1]>H+30)continue;const on=m===cm;
    if(m.cn>1){const q0=toS(m.p),dx=q[0]-q0[0];ctx.strokeStyle='rgba(200,205,212,.7)';ctx.lineWidth=1;if(Math.abs(dx)>18){ctx.beginPath();ctx.moveTo(q0[0],q0[1]);ctx.lineTo(q[0]-Math.sign(dx)*(on?24:17),q[1]);ctx.stroke();}ctx.fillStyle='#c8cdd4';ctx.beginPath();ctx.arc(q0[0],q0[1],2.5,0,TAU);ctx.fill();}
    // 2026-11-30：選取中的也要看得出確認了沒（以前選取中一律黃圈，確認了看起來沒變）：確認過＝灰圈＋✓，選取中的確認過用虛線大灰圈
    ctx.strokeStyle=m.ok?(on?'#b8bec6':'#6b6f76'):on?'#ffea00':(AREA_COL[m.type]||'#ff2bd6');ctx.lineWidth=on?3.5:m.ok?1.5:2.2;if(on&&m.ok)ctx.setLineDash([6,4]);ctx.beginPath();ctx.arc(q[0],q[1],on?24:17,0,TAU);ctx.stroke();ctx.setLineDash([]);
    if(m.ok){const k=on?1.3:1;ctx.strokeStyle=on?'#b8bec6':'#8a929c';ctx.lineWidth=on?3:2;ctx.beginPath();ctx.moveTo(q[0]-7*k,q[1]);ctx.lineTo(q[0]-2*k,q[1]+5*k);ctx.lineTo(q[0]+8*k,q[1]-6*k);ctx.stroke();}}
  if(cm&&cm.path){const o=cm.o,P=cm.path;ctx.strokeStyle='#2f6bff';ctx.lineWidth=5;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
    for(let i=0;i<P.length;i+=2){const q=toS([o[0]+P[i],o[1]+P[i+1]]);if(i)ctx.lineTo(q[0],q[1]);else ctx.moveTo(q[0],q[1]);}ctx.stroke();
    const a=toS([o[0]+P[P.length-4],o[1]+P[P.length-3]]),b=toS([o[0]+P[P.length-2],o[1]+P[P.length-1]]),an=Math.atan2(b[1]-a[1],b[0]-a[0]);ctx.fillStyle='#2f6bff';ctx.beginPath();ctx.moveTo(b[0],b[1]);ctx.lineTo(b[0]-14*Math.cos(an-0.45),b[1]-14*Math.sin(an-0.45));ctx.lineTo(b[0]-14*Math.cos(an+0.45),b[1]-14*Math.sin(an+0.45));ctx.closePath();ctx.fill();}
  if(cm&&cm.gap){const o=cm.o,G=cm.gap;ctx.strokeStyle='#ff2020';ctx.fillStyle='#ff2020';ctx.lineWidth=4;
    for(let i=0;i+3<G.length;i+=4){const a=toS([o[0]+G[i],o[1]+G[i+1]]),b=toS([o[0]+G[i+2],o[1]+G[i+3]]);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();for(const q of[a,b]){ctx.beginPath();ctx.arc(q[0],q[1],4,0,TAU);ctx.fill();}}}
  if(cm&&cm.ring){const r=cm.ring,o=cm.o;ctx.strokeStyle='#ffea00';ctx.lineWidth=2.5;ctx.setLineDash([8,5]);ctx.beginPath();
    for(let i=0;i<r.length;i+=2){const q=toS([o[0]+r[i],o[1]+r[i+1]]);if(i)ctx.lineTo(q[0],q[1]);else ctx.moveTo(q[0],q[1]);}ctx.closePath();ctx.stroke();ctx.setLineDash([]);}
  ctx.restore();}
$('edgeTol').onchange=()=>{const v=parseFloat($('edgeTol').value);if(v>0&&v<=1){st.edgeTol=v;saveSettings();}else $('edgeTol').value=edgeTolV();};
$('areaTol').onchange=()=>{const v=parseFloat($('areaTol').value);if(v>0&&v<=1){st.areaTol=v;saveSettings();}else $('areaTol').value=areaTolV();};
function updChk(){const b=$('newOnly');if(b){b.textContent='只看新圖相關：'+(st.newOnly?'開':'關');b.classList.toggle('on',!!st.newOnly);}
  {const q=$('qGrid'),on=st.gridMode==='q';q.textContent='分幅線：'+(on?'開':'關');q.classList.toggle('on',on);
   const C=$('qCols');for(const b of[...C.querySelectorAll('button')])b.remove();for(const[c,n]of Q_COLS){const b=document.createElement('button'),sel=(st.qCol||'')===c;b.title=n;b.style.cssText=`flex:1 1 0;min-width:0;height:34px;padding:0;border-radius:9px;background:${c||'#c8c8c8'};border:3px solid ${sel?'#fff':'transparent'};color:#15181c;font-weight:700`;b.textContent=sel?'✓':'';
     b.onclick=()=>{st.qCol=c;saveSettings();updChk();gridSync();if(st.gridMode!=='q')toast('分幅線還沒打開',1500);};C.appendChild(b);}}
  if(document.activeElement!==$('newDist'))$('newDist').value=newDistV();}
function chkApply(){if(smallMarks&&smallMarks[smallIdx]&&!markVis(smallMarks[smallIdx]))smallIdx=-1;if(smallMode==='area'){updSmallBar();schedule();}}
$('chkBtn').onclick=()=>{updOldBtn();updChk();updSheetInfo();updAddrInfo();openSheet('chkSheet');};
$('qGrid').onclick=()=>{st.gridMode=st.gridMode==='q'?'':'q';try{$('sGrid').value=st.gridMode;}catch(_){}saveSettings();updChk();gridSync();if(st.gridMode&&!gridSegs.length)toast('這張圖沒有圖框，畫不出分幅線',2500);};
$('newOnly').onclick=()=>{st.newOnly=!st.newOnly;saveSettings();updChk();chkApply();
  if(smallMode==='area'&&smallMarks){const h=smallMarks.filter(newHid).length;toast(st.newOnly?`藏了 ${h} 處離新圖超過 ${newDistV()}m 的舊圖問題`:'全部顯示',2000);}};
$('newDist').onchange=()=>{const v=parseFloat($('newDist').value);if(v>=0&&v<=100){st.newDist=v;saveSettings();chkApply();}else $('newDist').value=newDistV();};
$('smallMax').onchange=()=>{const v=parseFloat($('smallMax').value);if(v>0){st.smallMax=v;saveSettings();updOldBtn();}else $('smallMax').value=smallMaxV();};
/* ---------- 區域檢查：一區兩種屬性、房屋未封閉、增建註記位置、空白區（規則在 js/area.js） ---------- */
const AREA_COL={roadcap:'#ff3df0',oddly:'#ff9ecf',edge:'#3dff7a',edgechk:'#5fe0ff',road:'#b46bff',mix:'#ff2bd6',open:'#ff5a1f',addout:'#ffa31a',empty:'#2bd9ff',roadfree:'#c08bff',lbfree:'#ff7ad9',stray:'#ff4fa0',small:'#ffe14d',onroad:'#ff8a3d',elevcross:'#9f7bff',veg:'#7ddc4a',floor:'#ff3b3b',floorout:'#ff8f8f',openadd:'#ff9a5a',flooradd:'#ff6f91',roofsplit:'#ff4fd8',addside:'#ffd21a',addline:'#e0b000',facility:'#00d0a0',rname:'#4da3ff',rmiss:'#8ab4ff',nofloor:'#ffb3c1',noadd:'#ffc46b'};
// 區域檢查結果分類（副圖層列表）：順序＝列表順序＝◀▶ 順序
// nofloor 漏列（2026-12-15 使用者回報：全關還剩「房屋線圍出的範圍沒有房屋（樓層）註記」）；新加的 type 一定要同時加進 AREA_CAT 和 AREA_COL
const AREA_CAT=[['edge','接邊不合／中斷'],['edgechk','請留意接邊地物一致性（7 碼）'],
  ['open','房屋未封閉'],['floor','永久樓層衝突'],['floorout','樓層註記在房屋外'],['nofloor','房屋範圍沒有樓層註記'],['noadd','增建範圍沒有增建屬性（7 碼）'],['openadd','關掉增建後房屋缺口（5 碼）'],['flooradd','關掉增建後樓層衝突（5 碼）'],['roofsplit','樓梯間／水塔間改永久線後缺樓層'],['addside','增建線找不到增建註記'],['addline','增建線越界／自由端點'],['addout','增建註記位置'],
  ['mix','一區兩種屬性'],['road','和道路／人行道相通'],['onroad','圖例在土路上'],['stray','圖例插入點跑到範圍外'],['roadfree','道路線懸空'],['lbfree','地類界懸空'],['elevcross','平面道路跨越高架'],['roadcap','路邊線封口（街廓間只靠一條路邊線相連）'],['facility','大型設施沒有範圍線'],['veg','範圍線用錯圖層（植被圖層）'],['oddly','範圍線用錯圖層（註記、圖例圖層）'],['small',`新圖小線段`],['rname','路名和附近門牌對不上'],['rmiss','門牌有、圖上沒寫路名'],['empty','區域內無地物']];
let areaOff=new Set();try{areaOff=new Set(JSON.parse(localStorage.getItem('areaOff')||'[]'));}catch(_){}
const newDistV=()=>{const v=+st.newDist;return v>=0&&st.newDist!==''&&st.newDist!=null?v:20;};
const newHid=m=>!!(st.newOnly&&smallMode==='area'&&m.nd!=null&&m.nd>newDistV()+1e-9);// 只看新圖相關：離新圖太遠的舊圖問題藏起來
const markVis=m=>!hidLy.has(m.l)&&!(m.type&&smallMode==='area'&&areaOff.has(m.type))&&!newHid(m);
function fillAreaSheet(){const box=$('areaCats');box.innerHTML='';if(!smallMarks||smallMode!=='area'){$('areaInfo').textContent='還沒有區域檢查結果';return;}
  const n=new Map(),ok=new Map();let nh=0;for(const m of smallMarks){if(newHid(m)){nh++;continue;}n.set(m.type,(n.get(m.type)||0)+1);if(m.ok)ok.set(m.type,(ok.get(m.type)||0)+1);}
  for(const[t,nm]of AREA_CAT){const c=n.get(t)||0;const r=document.createElement('div');r.className='lyr';r.style.gridTemplateColumns='22px 1fr 36px 34px 34px';
    const chip=document.createElement('div');chip.className='chip';chip.style.background=AREA_COL[t]||'#ff2bd6';
    const lab=document.createElement('span');lab.style.flex='1';lab.textContent=`${nm}　${c}`+(ok.get(t)?`（已確認 ${ok.get(t)}）`:'');if(!c)lab.style.opacity='.45';
    const eye=document.createElement('button');eye.className='lyb';eye.innerHTML=lyIcon('bulb',!areaOff.has(t));
    eye.onclick=()=>{if(areaOff.has(t))areaOff.delete(t);else areaOff.add(t);try{localStorage.setItem('areaOff',JSON.stringify([...areaOff]));}catch(_){}eye.innerHTML=lyIcon('bulb',!areaOff.has(t));if(smallMarks[smallIdx]&&!markVis(smallMarks[smallIdx]))smallIdx=-1;$('areaInfo').textContent=`共 ${smallMarks.length} 處，開著的 ${smallVis().length} 處。`;updSmallBar();schedule();};
    const go=document.createElement('button');go.textContent='▶';go.title='跳到這類第一筆';go.onclick=()=>{const m=smallMarks.find(q=>q.type===t);if(!m)return;if(areaOff.has(t)){areaOff.delete(t);eye.innerHTML=lyIcon('bulb',true);}closeSheet('areaSheet');smallIdx=smallMarks.indexOf(m);smallGo(0);};
    const un=document.createElement('button');un.textContent='↺';un.title='這一類的已確認全部取消';un.disabled=!ok.get(t);
    un.onclick=()=>{if(!confirm(`「${nm}」已確認的 ${ok.get(t)} 處全部取消確認？`))return;for(const m of smallMarks)if(m.type===t&&!m.qd)m.ok=false;okSave();updSmallBar();schedule();fillAreaSheet();};
    r.append(chip,lab,eye,go,un);box.appendChild(r);}
  const V=smallVis();$('areaInfo').textContent=`共 ${smallMarks.length} 處，開著的 ${V.length} 處。`+(nh?`只看新圖相關（${newDistV()}m）藏了 ${nh} 處。`:'');}
$('smFill').onclick=()=>{if(!areaTopo){toast('先跑區域檢查才能填色');return;}fillMode=!fillMode;$('smFill').classList.toggle('on',fillMode);
  toast(fillMode?'填色：點一個區域上色，再點一次取消（再按 🪣 結束）':'結束填色',2000);};
$('smList').onclick=()=>{if(smallMode!=='area')return;fillAreaSheet();openSheet('areaSheet');};
function areaAll(on){if(on)areaOff.clear();else for(const[t]of AREA_CAT)areaOff.add(t);try{localStorage.setItem('areaOff',JSON.stringify([...areaOff]));}catch(_){}
  if(smallMarks&&smallMarks[smallIdx]&&!markVis(smallMarks[smallIdx]))smallIdx=-1;fillAreaSheet();updSmallBar();schedule();}
$('areaAllOn').onclick=()=>areaAll(true);$('areaAllOff').onclick=()=>areaAll(false);
/** 植被圖層的散線：封閉 4 點以上或長度超過 3m＝拿植被圖層畫範圍（錯）；更短的是炸開的圖例碎片 */
/** 植被圖層的散線：先收集，areaCheck 再看它是不是當範圍線用（零長度的直接忽略：多半是同一點點兩次留下的） */
function areaVeg(a,ly,ox,oy,points,veg,kind,lnm){let L=0;for(let i=2;i<a.length;i+=2)L+=Math.hypot(a[i]-a[i-2],a[i+1]-a[i-1]);if(L<0.1)return;// 10cm 以下：夾點編輯或連點兩次留下的殘段，不當圖例也不當範圍線
  veg.push({p:a,nm:lnm(ly),k:kind(ly),L});}
function areaCollect(){
  const AREA_TXT_FEAT=/消防設備|通風設備|機械設備|候車亭|公車亭|遊樂場|遊戲區|捷運站|^柱$|^施工中$|^建築中$/;// 建築中＝施工中（2026-12-16 使用者）// 施工中：Q4 圍的施工區寫的字（2026-12-15）/* 讀出區域檢查要用的線和點 */
  // 只寫編號的圖層（97321）借同編號、有名稱的那層（97321_旱作地）來判斷
  const full=new Map();for(const l of impLayers){const m=/^(a?\d+[A-Za-z]*)[_\s]*(\S.*)$/.exec(l.name);if(m&&/[^\x00-\x7f]/.test(m[2]))full.set(m[1].toUpperCase(),l.name);}
  const fullName=n=>/^a?\d+[A-Za-z]*$/.test(n)?(full.get(n.toUpperCase())||n):n;
  const roles=new Map(),kindOf=new Map(),par=new Map(),withHouse=new Set(),bigKinds=new Set(),entry=new Set(),veg=[],ditch=[],odd=[];
  const fd=x=>{while(par.has(x)&&par.get(x)!==x)x=par.get(x);return x;},un=(a,b)=>{if(!par.has(a))par.set(a,a);if(!par.has(b))par.set(b,b);const A=fd(a),B=fd(b);if(A!==B)par.set(B,A);};
  for(const l of impLayers){const fn=fullName(l.name),r=areaRole(fn);if(!r)continue;roles.set(l.name,r);
    if(r.a){const nm=areaKindName(fn);un('n:'+nm,'c:'+r.a);}}// 新舊圖：同編號或同名稱都算同一種地物
  un('n:圃','n:花圃');un('n:球場','n:體育場');un('n:運動場','n:體育場');// 同義名稱
  const disp=new Map();for(const l of impLayers){const r=roles.get(l.name);if(!r||!r.a)continue;const nm=areaKindName(fullName(l.name)),root=fd('n:'+nm);if(!disp.has(root))disp.set(root,nm);kindOf.set(l.name,disp.get(root));if(r.withH||r.big)withHouse.add(disp.get(root));if(r.big)bigKinds.add(disp.get(root));if(r.ent)entry.add(disp.get(root));}
  if(!roles.size)return null;
  // 註記、圖例、文字的圖層（不是範圍類）：上面畫的一般線段（不含圖塊、文字）另外收，給區域檢查判斷有沒有拿來圍範圍
  const oddLy=new Set();for(const[n,r]of roles)if(!r.b&&!r.land&&!r.ditch&&!r.gate&&(r.t||r.a||r.fac))oddLy.add(n);
  const oddPush=(a,ly)=>{const r=roles.get(ly);odd.push({p:a,ly,nm:lnm(ly),h:r&&(r.t==='house'||r.t==='temp')});};
  // 作業範圍線候選：沒有編碼的圖層上的封閉線（例如 bon）
  const rangeLy=new Set(impLayers.map(l=>l.name).filter(n=>!roles.has(n)&&!/^a?\d/.test(n)&&!/^Q/i.test(n)&&!/圖框|圖號/.test(n)));
  const frameLy=new Set(impLayers.map(l=>l.name).filter(n=>FRAME_RE.test(n)));// 每一幅的圖框：當邊界，也拿來做接邊檢查
  const lines=[],points=[],ranges=[],gates=[],waters=[];let ox=0,oy=0;
  const flowLy=new Set(impLayers.map(l=>l.name).filter(n=>/流向/.test(fullName(n)))),waterTx=n=>/^a?951/.test(n)||/溝|渠|河、溪|河川|排水/.test(fullName(n));// 溝渠：流向箭頭、溝名寫在哪一區，那區就是水（使用者 2026-12-30「溝渠不用地物」）
  const noAdd=false;// 交業主前：增建圖層關掉後，房屋線要自己封得起來
  const pushLine=(a,r,ly)=>{if(noAdd&&(r.b&AR_ADD)&&!/^a?\d{7}/.test(ly))return;/* 七碼的屋頂增建編輯當永久建物，不關 */if(r.tower)for(let i=2;i<a.length;i+=2)if(Math.hypot(a[i]-a[i-2],a[i+1]-a[i-1])>30)return;/* 高壓線塔圖層上的高壓線（草漯有 340m 長的）不當範圍線 */let rb=r.b;if(r.wing&&a.length<=6){const n=a.length/2;let L=0;for(let i=2;i<a.length;i+=2)L+=Math.hypot(a[i]-a[i-2],a[i+1]-a[i-1]);if(L<3&&Math.hypot(a[0]-a[a.length-2],a[1]-a[a.length-1])>0.01){ditch.push(a);return;}/* 2026-12-16 使用者：箱涵本體的短段也是水溝邊界，線頭搭在上面不算懸空；分不出本體還是翅膀，所以只當搭接點（同單線水溝），不參與圍區 */}lines.push({p:a,r:rb,ly,k7:/^a?\d{7}/.test(ly),nm:lnm(ly),nw:/^\d/.test(ly)});};// 橋、涵的小翅膀不算
  const grpPt=(x,y,r,ly)=>{/* 圖例只看插入點 */if(r.gate)gates.push([x,y]);else if(r.fac)points.push({nw:/^\d/.test(ly),x,y,fac:true});else if(r.t&&!r.a)points.push(r.t==='temp'?{nw:/^\d/.test(ly),x,y,k:'H'}:{nw:/^\d/.test(ly),x,y,add:true});else if(r.a)points.push({nw:/^\d/.test(ly),x,y,k:kind(ly)});};
  const kind=ly=>kindOf.get(ly)||ly;
  const lnmC=new Map(),lnm=ly=>{let v=lnmC.get(ly);if(v==null)lnmC.set(ly,v=areaSyn(areaKindName(fullName(ly))));return v;};
  const textPt=(e,r)=>{const s=e.lines.join('').replace(/\s/g,'');if(!s)return;const x=e.p[0]-ox,y=e.p[1]-oy,b=e.bb||entBox(e),n0=points.length;// 以插入點為準
    if(r.t==='temp')points.push({nw:/^\d/.test(e.ly),x,y,k:'H'});// 位置用插入點
    else if(r.t==='house'){if(/^\d/.test(s))points.push({nw:/^\d/.test(e.ly),x,y,k:'H',fl:s.toUpperCase()});else if(/^[A-Za-z]/.test(s))points.push({nw:/^\d/.test(e.ly),x,y,add:true,tx:s.toUpperCase(),t0:s,tl:/^a?(93120|93130|9310200|9310300)/i.test(e.ly)});else if(/^[(（]?[中危廢]/.test(s))points.push({nw:/^\d/.test(e.ly),x,y,k:'H'});}// 中（建築中）、危、廢這類房屋註記
    else if(r.t==='add')points.push({nw:/^\d/.test(e.ly),x,y,add:true,tx:s.toUpperCase(),t0:s});
    else if(r.a)points.push({nw:/^\d/.test(e.ly),x,y,k:kind(e.ly)});
    else if(r.fac)points.push({x,y,fac:true});// 候車亭這類附屬設施寫成文字的
    for(let i=n0;i<points.length;i++)if(b&&isFinite(b[0])){points[i].cx=(b[0]+b[2])/2-ox;points[i].cy=(b[1]+b[3])/2-oy;}};// 插入點剛好壓在線上時，往文字中心偏一點判斷
  if(nativeOn){
    const req={b:[...rangeLy,...frameLy],p:[],l:[],g:[]};for(const[n,r]of roles){if(r.b||r.ditch)req.b.push(n);if(r.gb&&!r.gate)req.g.push(n);if(oddLy.has(n))req.l.push(n);if(r.a||r.gate||r.fac||(r.t&&r.b))req.p.push(n);if(r.land)req.l.push(n);}for(const n of flowLy)req.p.push(n);
    const D=JSON.parse(CadNative.areaData(JSON.stringify(req))||'null');if(!D)return null;if(D.err)throw new Error(D.err);
    ox=D.ox;oy=D.oy;
    for(const a of D.s){const ly=D.L[a[0]],r=roles.get(ly);if(r&&r.ditch){ditch.push(a.slice(1));if(!r.b)continue;}if(r&&r.b)pushLine(a.slice(1),r,ly);else if(r&&oddLy.has(ly))oddPush(a.slice(1),ly);else if(r&&r.land)areaVeg(a.slice(1),ly,ox,oy,points,veg,kind,lnm);else if(frameLy.has(ly))lines.push({p:a.slice(1),r:AR_FRAME,ly});else if(rangeLy.has(ly)){const r=a.slice(1);r.ly=ly;ranges.push(r);}}
    for(const a of D.p){const n=D.L[a[0]],r=roles.get(n);if(flowLy.has(n))waters.push([a[1],a[2],1]);else if(r)grpPt(a[1],a[2],r,n);}
  }else{
    const f=imp.find(e=>e.bb&&isFinite(e.bb[0]));if(f){ox=Math.floor(f.bb[0]);oy=Math.floor(f.bb[1]);}
    const grp=new Map(),flowG=new Set();
    for(const e of imp){if(e.t==='text')continue;
      if(flowLy.has(e.ly)){if(e.g){if(!flowG.has(e.g)&&e.gi){flowG.add(e.g);waters.push([e.gi[0]-ox,e.gi[1]-oy,1]);}}else{const b=e.bb||entBox(e);if(b&&isFinite(b[0]))waters.push([(b[0]+b[2])/2-ox,(b[1]+b[3])/2-oy,1]);}continue;}
      if(frameLy.has(e.ly)&&!e.g){for(const P of entPolys(e)){const a=[];for(const q of P)a.push(q[0]-ox,q[1]-oy);lines.push({p:a,r:AR_FRAME,ly:e.ly});}continue;}
      if(rangeLy.has(e.ly)&&!e.g){for(const P of entPolys(e)){const a=[];for(const q of P)a.push(q[0]-ox,q[1]-oy);a.ly=e.ly;ranges.push(a);}continue;}
      const r=roles.get(e.ly);if(!r)continue;const b=e.bb||entBox(e);
      if(e.g&&r.gb&&!r.gate){for(const P of entPolys(e)){const a=[];for(const q of P)a.push(q[0]-ox,q[1]-oy);pushLine(a,r,e.ly);}continue;}
      if(e.g){if(!r.a&&!r.t&&!r.gate&&!r.fac)continue;const k=e.g+'|'+e.ly;const g=grp.get(k);if(!g)grp.set(k,{b:b.slice(),ly:e.ly,gi:e.gi});else{g.b[0]=Math.min(g.b[0],b[0]);g.b[1]=Math.min(g.b[1],b[1]);g.b[2]=Math.max(g.b[2],b[2]);g.b[3]=Math.max(g.b[3],b[3]);}continue;}
      if(r.ditch){for(const P of entPolys(e)){const a=[];for(const q of P)a.push(q[0]-ox,q[1]-oy);ditch.push(a);}if(!r.b)continue;}
      if(r.land){for(const P of entPolys(e)){const a=[];for(const q of P)a.push(q[0]-ox,q[1]-oy);if(e.closed&&a.length>=4&&Math.hypot(a[0]-a[a.length-2],a[1]-a[a.length-1])>0.01)a.push(a[0],a[1]);areaVeg(a,e.ly,ox,oy,points,veg,kind,lnm);}continue;}// 植被圖層的散線
      if(!r.b&&oddLy.has(e.ly)&&e.t!=='point'&&e.t!=='fill'){for(const P of entPolys(e)){const a=[];for(const q of P)a.push(q[0]-ox,q[1]-oy);if(e.closed&&a.length>=4&&Math.hypot(a[0]-a[a.length-2],a[1]-a[a.length-1])>0.01)a.push(a[0],a[1]);oddPush(a,e.ly);}continue;}
      if(!r.b||e.t==='point'||e.t==='fill')continue;
      for(const P of entPolys(e)){const a=[];for(const q of P)a.push(q[0]-ox,q[1]-oy);pushLine(a,r,e.ly);}}
    for(const g of grp.values())grpPt((g.gi?g.gi[0]:(g.b[0]+g.b[2])/2)-ox,(g.gi?g.gi[1]:(g.b[1]+g.b[3])/2)-oy,roles.get(g.ly),g.ly);
  }
  const notes=[],rnames=[],ftxt=[],vents=[],pbn=[],wip=[];for(const e of imp){if(e.t!=='text')continue;if(e.p&&/^a?94[24]|道路|路名/.test(e.ly))rnames.push([e.p[0]-ox,e.p[1]-oy]);// 路名：門裡面有路名＝門內也是道路（2026-11-26）
    if(e.p&&waterTx(e.ly)){const b=e.bb||entBox(e);waters.push(b&&isFinite(b[0])?[(b[0]+b[2])/2-ox,(b[1]+b[3])/2-oy,0]:[e.p[0]-ox,e.p[1]-oy,0]);}
    // 文字代替圖例（2026-12-09 使用者）：沒有圖例、只能寫字的地物，只認這幾種（太籠統會漏報）；插入點和文字中心都記
    if(e.p&&AREA_TXT_FEAT.test(e.lines.join('').replace(/\s/g,''))){const b=e.bb||entBox(e);ftxt.push([e.p[0]-ox,e.p[1]-oy]);if(b&&isFinite(b[0]))ftxt.push([(b[0]+b[2])/2-ox,(b[1]+b[3])/2-oy]);}
    // 通風口（寫在中文註記，使用者 2026-12-30）：字常比那塊地寬，沿著字取幾點，area.js 挑最小的那一區
    if(e.p&&/[通出進排]風(口|設備)/.test(e.lines.join(''))){const b=e.bb||entBox(e);if(b&&isFinite(b[0])){const v=[e.p[0]-ox,e.p[1]-oy],r=e.rot||0,cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2,L=Math.max(b[2]-b[0],b[3]-b[1])*.45;for(const t of[-1,-.5,0,.5,1])v.push(cx+Math.cos(r)*L*t-ox,cy+Math.sin(r)*L*t-oy);vents.push(v);}}
    if(e.p&&/行人陸橋/.test(e.ly))pbn.push([e.p[0]-ox,e.p[1]-oy]);
    if(e.p&&/施工中|建築中/.test(e.lines.join('')))wip.push([e.p[0]-ox,e.p[1]-oy]);// 施工中：附近道路懸空不報// 行人陸橋名稱：橋面不查地物
    const r=roles.get(e.ly);if(r)textPt(e,r);else if(/註記/.test(e.ly)&&e.p)notes.push([e.p[0]-ox,e.p[1]-oy]);}// 中文註記（候車亭、警衛室…）：有寫名稱的房子不算沒有註記
  // 七碼（2026-12-15）：編碼線大多是七碼；作業圖＝有「作業區」圖層（範圍線），成圖沒有
  let n7=0,n5=0;for(const L of lines){if(L.r&AR_FRAME)continue;if(L.k7)n7++;else if(/^a?\d{5}/.test(L.ly||''))n5++;}
  const k7=n7>n5,wk=ranges.filter(r=>/作業區/.test(r.ly||''));
  return{lines,points,gates,withHouse,bigKinds,entry,veg,ditch,odd,notes,rnames,waters,ftxt,vents,pbn,wip,ox,oy,k7,work:impLayers.some(l=>/作業區/.test(l.name)),range:areaPickRange(k7&&wk.length?wk:ranges,lines)};
}
/** 作業範圍：沒有編碼的圖層上最能框住新畫線的封閉線；回傳 {ring, inside:新畫的在裡面還是外面} */
function areaPickRange(ranges,lines){
  const newPts=[];for(const L of lines)if(!/^a/.test(L.ly)&&L.p.length>=2)newPts.push(L.p[0],L.p[1]);
  if(!newPts.length)return null;const step=Math.max(1,Math.floor(newPts.length/2/20000));
  let best=null;
  for(const r of ranges){const n=r.length/2;if(n<4)continue;if(Math.hypot(r[0]-r[r.length-2],r[1]-r[r.length-1])>0.01)continue;
    let A=0;for(let i=0,j=r.length-2;i<r.length;j=i,i+=2)A+=r[j]*r[i+1]-r[i]*r[j+1];if(Math.abs(A)/2<1000)continue;
    let inn=0,tot=0;for(let k=0;k<newPts.length;k+=2*step){tot++;if(areaInRing(r,newPts[k],newPts[k+1]))inn++;}
    const sc=Math.max(inn,tot-inn);if(!best||sc>best.sc||(sc===best.sc&&Math.abs(A)<best.A))best={ring:r,inside:inn>=tot-inn,sc,A:Math.abs(A),inn,tot};}
  return best&&best.inn>0?best:null;
}
function areaInRing(r,x,y){let c=false;for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){const yi=r[i+1],yj=r[j+1];if((yi>y)!==(yj>y)&&x<(r[j]-r[i])*(y-yi)/(yj-yi)+r[i])c=!c;}return c;}
/** 跑區域檢查（只留作業範圍內的） */
let areaTopo=null,areaFills=new Map(),fillMode=false,fillCi=0;// 填色：區域編號→顏色
const areaHoleC=new Map();
/** 區域裡的洞：外框裡面、不屬於這一區的其他區（只取最外層的，裡面再套的不算） */
/* 填色的洞（2026-12-21 改）：別的區（小塊的圃、島）只要內點落在這區的外框裡（繞數≠0），就挖掉——
   以前用「第一個頂點在外框裡（奇偶）」判斷，貼著外框或從外框分岔出去的小塊會漏掉，填色把它們蓋進來。
   回傳 [{j,rev}]：rev＝這個洞要反著畫，讓繞數抵消（nonzero） */
function arWind(r,x,y){let w=0;for(let i=0,q=r.length-2;i<r.length;q=i,i+=2){const ax=r[q],ay=r[q+1],bx=r[i],by=r[i+1];
  if(ay<=y){if(by>y&&(bx-ax)*(y-ay)-(x-ax)*(by-ay)>0)w++;}else if(by<=y&&(bx-ax)*(y-ay)-(x-ax)*(by-ay)<0)w--;}return w;}
function arSArea(r){let a=0;for(let i=0,q=r.length-2;i<r.length;q=i,i+=2)a+=r[q]*r[i+1]-r[i]*r[q+1];return a/2;}
function arInPt(r){const sg=Math.sign(arSArea(r))||1;let best=null,bl=0;// 最長的邊中點往裡面一點點
  for(let i=0,q=r.length-2;i<r.length;q=i,i+=2){const ax=r[q],ay=r[q+1],bx=r[i],by=r[i+1],L=Math.hypot(bx-ax,by-ay);if(L<=bl)continue;
    const e=Math.min(0.01,L*0.05),mx=(ax+bx)/2,my=(ay+by)/2,nx=-(by-ay)/L*e*sg,ny=(bx-ax)/L*e*sg;if(arWind(r,mx+nx,my+ny)!==0){bl=L;best=[mx+nx,my+ny];}}return best;}
function areaHoles(k){if(areaHoleC.has(k))return areaHoleC.get(k);const T=areaTopo,f=T.F[k],r=f.ring,C=[];
  for(let j=0;j<T.F.length;j++){if(j===k)continue;const g=T.F[j];if(g.area>=f.area||g.bb[0]<f.bb[0]-1e-6||g.bb[2]>f.bb[2]+1e-6||g.bb[1]<f.bb[1]-1e-6||g.bb[3]>f.bb[3]+1e-6)continue;
    const q=arInPt(g.ring);if(!q)continue;const w=arWind(r,q[0],q[1]);if(w)C.push({j,q,w,a:g.area});}
  // 被別的洞（較大的）包住的不算
  const H=C.filter(c=>!C.some(o=>o!==c&&o.a>c.a&&arWind(T.F[o.j].ring,c.q[0],c.q[1])!==0))
    .map(c=>({j:c.j,rev:Math.sign(arSArea(T.F[c.j].ring))===Math.sign(c.w)}));
  areaHoleC.set(k,H);return H;}
function areaRun(D){
  const keep=areaKeep(D);
  const kt={};const R=areaCheck(D.lines,D.points,{keepTopo:kt,tol:areaTolV(),edgeTol:edgeTolV(),gates:D.gates,withHouse:D.withHouse,bigKinds:D.bigKinds,entry:D.entry,veg:D.veg,ditch:D.ditch,odd:D.odd,notes:D.notes,rnames:D.rnames,waters:D.waters,ftxt:D.ftxt,vents:D.vents,pbn:D.pbn,keep,k7:!!D.k7,wip:D.wip});
  areaTopo=kt.T?{F:kt.T.F,locate:kt.T.locate,ox:D.ox,oy:D.oy}:null;areaFills=new Map();areaHoleC.clear();
  if(keep){const n0=R.marks.length;R.marks=R.marks.filter(m=>keep(m.kx??m.x,m.ky??m.y));/* 接邊屬性問題：圓圈畫在區裡，要不要留看框上的點 */R.st.outRange=n0-R.marks.length;}
  const c={};for(const m of R.marks)c[m.type]=(c[m.type]||0)+1;R.st.cnt=c;return R;
}
/* ---------- 檢查圖幅：圖框圖層（每幅一個外框）＋圖號圖層（框中央的圖號文字）；選了就只檢查這些圖幅 ---------- */
const ADDR_PAD=50;// 門牌點：選的圖幅往外多畫 50m
/* 圖幅選擇：area＝區域檢查只查這些圖幅（⚙ 檢查設定），門牌點、方格線也跟著（2026-11-30 門牌不再另外選）；每張圖各自記住 */
const SG={
  area:{key:'sheets',set:new Set(),for:'',info:'sheetInfo',clear:'sheetClear',inp:'sheetIn',sheet:'chkSheet',none:'沒選：檢查全部圖框（沒有圖框的圖才查整張）',has:n=>`只檢查 ${n} 幅`,
    end:n=>n?`只檢查 ${n} 幅，重跑區域檢查才會套用`:'沒選圖幅：檢查全部圖框',cleared:'已清除：檢查全部圖框'}};
const sheetSel=SG.area.set;let sheetPick=null,sheetFr=null;
const SHEET_PAD=150;// 選定圖幅外多拿 150m 的線一起算，接邊另一側的區域才算得出來
function sheetFrames(){const key=impName+'|'+imp.length+'|'+nativeOn+'|'+impLayers.length;if(sheetFr&&sheetFr.key===key)return sheetFr.list;
  const fly=impLayers.map(l=>l.name).filter(n=>FRAME_RE.test(n));const FB=[];
  const box=(P,ox,oy,st2)=>{let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(let i=0;i<P.length;i+=st2){const x=st2===2?P[i]:P[i][0],y=st2===2?P[i+1]:P[i][1];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
    if(x1-x0>50&&y1-y0>50)FB.push([x0+ox,y0+oy,x1+ox,y1+oy]);};
  if(fly.length){
    if(nativeOn){let R=null;try{R=JSON.parse(CadNative.areaData(JSON.stringify({b:fly,p:[],l:[],g:[]}))||'null');}catch(_){}
      if(R&&!R.err)for(const a of R.s)box(a.slice(1),R.ox,R.oy,2);}
    else for(const e of imp)if(fly.includes(e.ly)&&e.t!=='text')for(const P of entPolys(e))box(P,0,0,1);}
  const B=[];for(const b of FB)if(!B.some(c=>Math.abs(c[0]-b[0])<1&&Math.abs(c[1]-b[1])<1&&Math.abs(c[2]-b[2])<1&&Math.abs(c[3]-b[3])<1))B.push(b);
  const T=imp.filter(e=>e.t==='text'&&/圖號/.test(e.ly)&&e.p);
  const list=B.map(b=>{const cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;let best=null,bd=Infinity;
    for(const t of T){if(t.p[0]<b[0]||t.p[0]>b[2]||t.p[1]<b[1]||t.p[1]>b[3])continue;const d=Math.hypot(t.p[0]-cx,t.p[1]-cy);if(d<bd){bd=d;best=t;}}
    const num=best?best.lines.join('').replace(/\s/g,''):'';return{id:num||`${Math.round(b[0])},${Math.round(b[1])}`,num,b};});
  if(fly.length&&(!nativeOn||FB.length))sheetFr={key,list};return list;}
// 沒選圖幅（2026-11-27 使用者）：有圖框的才是我們要做的，沒圖框的是別家的 → 檢查全部圖框（接邊照查，圖框外不報）；整張圖都沒有圖框才查整張
function sheetApply(D){let S=sheetBoxes(),all=false;if(!S.length){if(sheetSel.size)toast('選的圖幅在這張圖找不到，改檢查全部圖框',3000);S=sheetFrames();all=true;if(!S.length)return true;}
  const rng=all?D.range:null;
  const ox=D.ox,oy=D.oy,BX=S.map(f=>[f.b[0]-ox,f.b[1]-oy,f.b[2]-ox,f.b[3]-oy]);
  const PB=BX.map(b=>[b[0]-SHEET_PAD,b[1]-SHEET_PAD,b[2]+SHEET_PAD,b[3]+SHEET_PAD]);
  const ptIn=(x,y)=>PB.some(b=>x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3]);
  const arrIn=a=>{let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(let i=0;i<a.length;i+=2){if(a[i]<x0)x0=a[i];if(a[i]>x1)x1=a[i];if(a[i+1]<y0)y0=a[i+1];if(a[i+1]>y1)y1=a[i+1];}
    return PB.some(b=>x1>=b[0]&&x0<=b[2]&&y1>=b[1]&&y0<=b[3]);};
  const n0=D.lines.length;D.lines=D.lines.filter(L=>arrIn(L.p));D.points=D.points.filter(q=>ptIn(q.x,q.y));
  if(D.gates)D.gates=D.gates.filter(g=>ptIn(g[0],g[1]));if(D.ditch)D.ditch=D.ditch.filter(arrIn);if(D.odd)D.odd=D.odd.filter(o=>arrIn(o.p||o));
  if(D.notes)D.notes=D.notes.filter(n=>ptIn(n[0],n[1]));
  if(D.veg)D.veg=D.veg.filter(v=>!v||!v.p||arrIn(v.p));
  D.keep=(x,y)=>BX.some(b=>x>=b[0]-0.5&&x<=b[2]+0.5&&y>=b[1]-0.5&&y<=b[3]+0.5)&&(!rng||areaInRing(rng.ring,x,y)===rng.inside);D.range=null;D.sheetN=all?0:S.length;D.allFr=all;D.cut=n0-D.lines.length;
  if(!D.lines.length){toast('選的圖幅裡沒有可以檢查的線',3000);return false;}return true;}
function areaKeep(D){return D.keep||(D.range?(x,y)=>areaInRing(D.range.ring,x,y)===D.range.inside:null);}
function sheetAt(w){return sheetFrames().filter(f=>w[0]>=f.b[0]&&w[0]<=f.b[2]&&w[1]>=f.b[1]&&w[1]<=f.b[3]).sort((a,b)=>(a.b[2]-a.b[0])*(a.b[3]-a.b[1])-(b.b[2]-b.b[0])*(b.b[3]-b.b[1]))[0]||null;}
function sgLoad(g){if(g.for===impName)return;g.for=impName;g.set.clear();try{for(const x of JSON.parse(localStorage.getItem(g.key+':'+impName)||'[]'))g.set.add(x);}catch(_){}}
function sgSave(g){try{localStorage.setItem(g.key+':'+impName,JSON.stringify([...g.set]));}catch(_){}sgInfo(g);gridSync();}
function sgBoxes(g){sgLoad(g);return sheetFrames().filter(f=>g.set.has(f.id));}
function sgInfo(g){const el=$(g.info);if(!el)return;sgLoad(g);const S=sgBoxes(g);
  el.textContent=!imp.length?'還沒開底圖':!sheetFrames().length?'這張圖沒有圖框圖層':S.length?`${g.has(S.length)}：${S.map(f=>f.num||f.id).join('、')}`:g.none;
  const b=$(g.clear);if(b)b.disabled=!g.set.size;}
function sheetLoad(){sgLoad(SG.area);}
function sheetBoxes(){return sgBoxes(SG.area);}
function updSheetInfo(){sgInfo(SG.area);}
function sheetPickHint(){setHint(`點圖框裡面選／取消圖幅（已選 ${sheetPick.set.size} 幅）`,true,{t:'完成',f:sheetPickEnd});}
function sheetPickStart(g){if(!sheetFrames().length){toast('這張圖沒有圖框圖層');return;}sgLoad(g);closeSheet(g.sheet);closeSheet('layerSheet');sheetPick=g;sheetPickHint();schedule();}
function sheetPickEnd(){const g=sheetPick;sheetPick=null;setHint(baseHintText(),false);schedule();if(g){sgInfo(g);toast(g.end(g.set.size),2500);}}
function sheetTap(w){const g=sheetPick,f=sheetAt(w);if(!f){toast('那裡不在任何圖框裡');return;}if(g.set.has(f.id))g.set.delete(f.id);else g.set.add(f.id);sgSave(g);sheetPickHint();schedule();}
function drawSheets(){if(!sheetPick)return;const S=sgBoxes(sheetPick);// 只在「在圖上點選」時把選的圖幅畫成橘框
  ctx.save();ctx.lineWidth=3;ctx.strokeStyle='#ffb13d';ctx.fillStyle='rgba(255,177,61,0.13)';
  for(const f of S){const a=toS([f.b[0],f.b[3]]),c=toS([f.b[2],f.b[1]]);ctx.fillRect(a[0],a[1],c[0]-a[0],c[1]-a[1]);ctx.strokeRect(a[0],a[1],c[0]-a[0],c[1]-a[1]);
    ctx.fillStyle='#ffb13d';ctx.font='bold 16px sans-serif';ctx.textAlign='center';ctx.fillText(f.num||f.id,(a[0]+c[0])/2,(a[1]+c[1])/2);ctx.fillStyle='rgba(255,177,61,0.13)';}
  ctx.restore();}
function sgGo(g){sgLoad(g);const F=sheetFrames();if(!F.length){toast('這張圖沒有圖框圖層');return;}
  const want=$(g.inp).value.split(/[\s,，、;；]+/).map(x=>x.trim()).filter(Boolean);if(!want.length)return;const miss=[];
  let add=0;for(const w of want){const ex=F.filter(f=>f.num===w),M=ex.length?ex:F.filter(f=>f.num&&f.num.endsWith(w));if(!M.length){miss.push(w);continue;}for(const f of M)if(!g.set.has(f.id)){g.set.add(f.id);add++;}}// 只打尾數：同尾數的都加（例：41＝那一排）
  sgSave(g);$(g.inp).value='';schedule();toast((miss.length?`找不到圖號：${miss.join('、')}。`:'')+`加入 ${add} 幅，共 ${g.set.size} 幅`,2500);}
for(const g of Object.values(SG)){const pre='sheet';
  $(pre+'PickBtn').onclick=()=>sheetPickStart(g);
  $(pre+'Clear').onclick=()=>{sgLoad(g);g.set.clear();sgSave(g);schedule();toast(g.cleared,2000);};
  $(pre+'Go').onclick=()=>sgGo(g);}
/* ---------- 路名對門牌：門牌位置數值資料（CSV，TWD97），比對圖上路名附近的門牌；也可以把門牌點顯示在圖上 ---------- */
let addrRaw=null,addrName='',addrIdx=null,addrDot=null;const addrFiles=new Map();// 檔名→瘦身後的 CSV（含表頭）：只放「這張圖用得到」的（2026-12-02）
// 門牌每份各存一個 IndexedDB key（'addr:'+檔名），addrMeta 記每份的範圍；開圖時只讀跟圖重疊的那幾份進記憶體，其他不讀
const addrMeta=new Map();let addrWantKey='',addrLoading=null;
let addrShow=localStorage.getItem('addrShow')==='1';
const addrFw=s=>(s||'').replace(/^"|"$/g,'').replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0)).replace(/\s/g,'').replace(/臺/g,'台');
// 拆成：路名（不含段）、段、巷、弄。圖上路名太長時常省略前段（只寫「33巷2弄」），比對時只比有寫出來的部分
function addrTok(s){const t={};let m;
  if(m=s.match(/(\d+)弄$/)){t.al=m[1];s=s.slice(0,-m[0].length);}
  if(m=s.match(/([^\d路街道段]*\d+|[^\d路街道段]+)巷$/)){t.ln=addrLn(m[1]);s=s.slice(0,-m[0].length);}
  if(m=s.match(/([一二三四五六七八九十]+)段$/)){t.sec=m[1];s=s.slice(0,-m[0].length);}
  if(s)t.rd=s;return t;}
// 有名字的巷：「豐2巷」和門牌的「豐二巷」當成同一條（中文數字換成阿拉伯數字）
function addrLn(s){return s.replace(/[一二三四五六七八九十]+/g,c=>{const d='一二三四五六七八九'.indexOf(c[0])+1,i=c.indexOf('十');
  if(i<0)return String(c.length===1?d:c);const a=i===0?1:'一二三四五六七八九'.indexOf(c[i-1])+1,b=i<c.length-1?'一二三四五六七八九'.indexOf(c[i+1])+1:0;return String(a*10+b);});}
const addrFit=(l,d)=>['rd','sec','ln','al'].every(k=>l[k]===undefined||l[k]===d[k]);
function updAddrInfo(){const el=$('addrInfo');const all=[...addrMeta.keys()];
  if(el)el.textContent=all.length?`已載入 ${all.length} 份：${all.join('、')}（區域檢查時一起比對路名）`+(all.length>1?`；這張圖用：${addrName||'（不在任何一份的範圍內）'}`:''):'還沒載入';$('addrClear').disabled=!all.length;
  const t=$('addrBtn');if(t)t.classList.toggle('on',!!(all.length&&addrShow));}
function addrJoin(){addrIdx=null;addrDot=null;const b=[...addrFiles.values()].filter(Boolean);addrRaw=b.length?b:null;addrName=[...addrFiles.keys()].join('、');updAddrInfo();schedule();}
// 一份門牌的範圍：外框＋有門牌的 2km 方格（外框太粗：桃園的外框會蓋到板橋）
const ADDR_CELL=2000;
function addrBox(sl){let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;const C=new Set();addrEach(sl,(a,c)=>{const x=+a[c.X],y=+a[c.Y];if(!x||!y)return;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;C.add(Math.floor(x/ADDR_CELL)+','+Math.floor(y/ADDR_CELL));});
  return x0<=x1?{box:[x0,y0,x1,y1],cells:[...C]}:{box:null,cells:[]};}
function addrMetaSave(){const o={};for(const[k,v]of addrMeta)o[k]={box:v.box,cells:v.cells,n:v.n};idbFile('addrMeta',{ver:3,list:o});}
// 要用哪幾份：開著的圖（底圖外框）；沒開圖就看畫面範圍。外擴 1km
function addrWant(){let b=lifeBox();if(!b){const a=toW([0,H]),c=toW([W,0]);b=[a[0],a[1],c[0],c[1]];}const m=1000;
  return[...addrMeta].filter(([,v])=>{if(!v.box||v.box[0]>b[2]+m||v.box[2]<b[0]-m||v.box[1]>b[3]+m||v.box[3]<b[1]-m)return false;if(!v.cells)return true;
    const S=v.cs||(v.cs=new Set(v.cells));for(let i=Math.floor((b[0]-m)/ADDR_CELL);i<=Math.floor((b[2]+m)/ADDR_CELL);i++)for(let j=Math.floor((b[1]-m)/ADDR_CELL);j<=Math.floor((b[3]+m)/ADDR_CELL);j++)if(S.has(i+','+j))return true;return false;}).map(([k])=>k).sort();}
// 把要用的讀進來、用不到的放掉；回傳讀完的 Promise
function addrEnsure(){const want=addrWant(),key=want.join('|');if(key===addrWantKey&&!addrLoading)return Promise.resolve();
  if(addrLoading&&addrLoading.key===key)return addrLoading.p;
  const p=(async()=>{for(const k of[...addrFiles.keys()])if(!want.includes(k))addrFiles.delete(k);
    for(const k of want)if(!addrFiles.has(k)){const t=await idbFileGet('addr:'+k);if(t)addrFiles.set(k,t);}
    if(addrLoading&&addrLoading.key===key){addrWantKey=key;addrLoading=null;addrJoin();}})();
  addrLoading={key,p};return p;}
// 新加一份（已瘦身）：存檔、記範圍，再看這張圖要不要用
function addrStore(name,sl){addrMeta.set(name,{...addrBox(sl),n:sl.split('\n').length-1});idbFile('addr:'+name,sl);addrMetaSave();
  addrFiles.delete(name);addrWantKey='';addrLoading=null;addrEnsure();updAddrInfo();}
/** 加一份門牌 CSV（原始或瘦身過的都行）；不是門牌資料回傳 null */
function addrAdd(name,txt){const h=txt.slice(0,600);if(!/x_3826|橫坐標|橫座標/i.test(h))return null;const sl=addrSlim(txt);
  addrStore(name,sl);return{from:txt.length,to:sl.length,n:sl.split('\n').length-1};}
(async()=>{const m=await idbFileGet('addrMeta');
  if(m&&m.list)for(const k in m.list)addrMeta.set(k,m.list[k]);
  else{const v=await idbFileGet('addr');// 舊版（1.0.44 以前）全部存在一個 key：拆開存、記範圍（只做一次）
    const F={};if(v&&v.files)for(const k in v.files)F[k]=v.ver===2?v.files[k]:'street,area,lane,alley,x_3826,y_3826\n'+v.files[k];// 更舊的沒有表頭、沒有門牌號
    else if(v&&v.text)F[v.name||'門牌資料']=v.text;
    for(const k in F){addrMeta.set(k,{...addrBox(F[k]),n:F[k].split('\n').length-1});await idbFile('addr:'+k,F[k]);}
    if(v){addrMetaSave();idbFile('addr',null);}}
  updAddrInfo();addrEnsure();})();
// 檢查分頁的「門牌」＝門牌點開關（2026-11-30）；資料載入、移除在 ⚙ 檢查設定，顯示的圖幅跟檢查圖幅
$('addrBtn').onclick=()=>{if(!addrMeta.size){toast('還沒載入門牌資料：在「檢查設定」載入門牌 CSV',3500);updAddrInfo();sgInfo(SG.area);openSheet('chkSheet');return;}
  addrShow=!addrShow;localStorage.setItem('addrShow',addrShow?'1':'0');updAddrInfo();schedule();
  toast(addrShow?'門牌點：開（點橘色的點顯示門牌，放大到街道才會畫'+(sheetBoxes().length?'；只畫檢查圖幅':'')+'）':'門牌點：關',addrShow?3500:1500);};
/** 已瘦身的門牌文字（原生那邊瘦好的）直接放進來 */
function addrPut(name,sl){if(!sl)return null;addrStore(name,sl);return{n:sl.split('\n').length-1};}
$('addrLoad').onclick=async()=>{
  if(NATIVE){// 原始檔可能好幾百 MB：交給原生邊讀邊瘦身
    let r;try{busy(true,'讀取門牌資料（邊讀邊瘦身）…');r=await CadCall('Cad','addrPick',{});}catch(err){if(!/cancel/i.test(err.message||''))toast(err.message||String(err),5000);return;}finally{busy(false);}
    const a=addrPut(r.name,r.text);toast(a?`門牌資料已載入：${a.n} 筆（瘦身後）`:'這份 CSV 看不到 TWD97 坐標欄（x_3826／橫坐標）',4000);return;}
  $('addrFile').value='';$('addrFile').click();};
$('addrClear').onclick=()=>{if(addrMeta.size&&confirm(`要移除「${[...addrMeta.keys()].join('、')}」嗎？`)){for(const k of addrMeta.keys())idbFile('addr:'+k,null);addrMeta.clear();addrMetaSave();addrFiles.clear();addrWantKey='';addrJoin();}};
// 匯出精簡門牌 CSV（隱藏：長按「門牌」標題 1 秒；2026-12-02 使用者自己用）：每份各存一個「檔名_精簡.csv」
{const L=$('addrLab');let tm=0;const go=async()=>{if(!addrMeta.size){toast('還沒載入門牌資料');return;}const te=new TextEncoder(),files=[];
    for(const k of addrMeta.keys()){const t=addrFiles.get(k)||await idbFileGet('addr:'+k);if(t)files.push({name:k.replace(/\.csv$/i,'')+'_精簡.csv',data:te.encode('\uFEFF'+t)});}
    if(!files.length)return;let name,bytes,mime;if(files.length===1){name=files[0].name;bytes=files[0].data;mime='text/csv';}else{name=`門牌_精簡_${files.length}份.zip`;bytes=zipStore(files);mime='application/zip';}
    const data=b64(bytes),P=NP(),msg=files.map(f=>f.name+`（${(f.data.length/1e6).toFixed(1)} MB）`).join('、');
    try{if(P.SupportFolder&&P.SupportFolder.saveAs){await P.SupportFolder.saveAs({name,data,mime});toast('已存檔：'+msg,5000);return;}
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:mime}));a.download=name;document.body.appendChild(a);a.click();a.remove();toast('已下載：'+msg,5000);}
    catch(err){if(!/cancel/i.test(err.message||''))toast('匯出失敗：'+(err.message||err),4000);}};
  if(L){L.addEventListener('pointerdown',()=>{clearTimeout(tm);tm=setTimeout(go,1000);});for(const ev of['pointerup','pointerleave','pointercancel'])L.addEventListener(ev,()=>clearTimeout(tm));L.addEventListener('contextmenu',e=>e.preventDefault());}}
$('addrFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;busy(true,'讀取門牌資料…');try{const r=addrAdd(f.name,addrText(new Uint8Array(await f.arrayBuffer())));
  if(!r){toast('這份 CSV 看不到 TWD97 坐標欄（x_3826／橫坐標）',5000);return;}
  toast(`門牌資料已載入（瘦身 ${(r.from/1e6).toFixed(1)}→${(r.to/1e6).toFixed(1)} M 字）`,3000);}finally{busy(false);}};
function addrText(bytes){try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch(_){return new TextDecoder('big5').decode(bytes);}}
function addrCols(t){const H=t.slice(0,t.indexOf('\n')).split(',').map(s=>s.replace(/^"|"$/g,'').trim());const col=re=>H.findIndex(h=>re.test(h));
  return{X:col(/x_3826|橫坐標|橫座標/i),Y:col(/y_3826|縱坐標|縱座標/i),S:col(/street|^road$|街路段|街_路段|路段/i),A:col(/^area$|地區/i),L:col(/^lane$|^巷$/i),B:col(/^alley$|^弄$/i),N:col(/^number$|門牌號|^號$/i),F:col(/^fl$/i),T:col(/^areacode$|^town$|鄉鎮市區代碼/i),V:col(/^village$|^村里$/i),W:col(/^n$/i),K:col(/^chk$/i)};}
/** 逐行走一份 CSV（跳過表頭） */
/** all＝連待確認（chk 欄有字：座標可疑）的都給；平常顯示、比對都不用待確認的 */
function addrEach(raw,fn,all){const t=raw.charCodeAt(0)===0xFEFF?raw.slice(1):raw;const c=addrCols(t);let i=t.indexOf('\n');
  while(i>=0&&i<t.length){const j=t.indexOf('\n',i+1);const ln=t.slice(i+1,j<0?t.length:j);i=j;if(ln&&ln!=='\r'){const a=ln.replace(/\r$/,'').split(',');if(!all&&c.K>=0&&a[c.K])continue;fn(a,c);}}}
/** 門牌瘦身：只留路段、地區、巷、弄、門牌號（含「之○」，去掉樓層）、整數公尺坐標；同一個門牌號只留一筆。
 *  2026-12-09：town＝鄉鎮市區代碼，一起當成「同一個門牌」的判斷（以前沒算，新北各區同路名同號被合成一筆、樓層也拿錯區的）
 *  2026-12-07：fl＝這個門牌最高樓層，只留 11 樓以上（10 樓以下好數、地下室不理）；原生 AddrSlim.java 同規則 */
const ADDR_FL_MIN=11;
function addrCnNum(t){if(/^[0-9０-９]+$/.test(t))return parseInt(t.replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0)),10);
  let v=0,c=0;for(const ch of t){const d='零一二三四五六七八九'.indexOf(ch);if(d>=0)c=d;else if(ch==='十'){v+=(c||1)*10;c=0;}else if(ch==='百'){v+=(c||1)*100;c=0;}else return 0;}return v+c;}
/** 「１號之３十二樓之１」→ {no:'１號之３',fl:12}；之、附可以連好幾層（７７號之１０之２、２７號附１８）；
 *  樓層前面可以有分區（３９５號Ａ區十一樓）；地下室、沒寫樓層 fl＝0（2026-12-09 v3 檢查出來的） */
function addrNoFl(s){const p=s.indexOf('號');if(p<0)return{no:s,fl:0};let no=s.slice(0,p+1),r=s.slice(p+1);
  // 號後面：之＋數字、附＋數字／國字（附一）可以連好幾層，分區（Ａ區、Ｂ棟）也是門牌的一部分；國字後面接樓／層的是樓層，不能吃進門牌（v4：６號之１０十二樓）
  const m=/^(?:[之附][0-9０-９]+|附[零一二三四五六七八九十百]+(?![零一二三四五六七八九十百]*[樓層])|[Ａ-ＺA-Z][區棟])+/.exec(r);if(m){no+=m[0];r=r.slice(m[0].length);}
  const f=/^([零一二三四五六七八九十百0-9０-９]+)樓/.exec(r);return{no,fl:f?addrCnNum(f[1]):0};}
/** 門牌瘦身（2026-12-09 v5）：
 *  同一門牌＝區碼＋路段＋地區＋巷＋弄＋號（含之、附、Ａ區）。每一筆先收齊（沒座標的也算樓層），座標分群（離群的第一點 100m 內同群，代表點不到 100m 的群再併）。
 *  群的代表座標＝群裡最多筆的點；最高樓層只看這群；沒座標的樓層算給最大群。
 *  有好幾群時（政府資料同號座標跑很遠，例：土城明德路二段141號一樓在深坑）：
 *   - 各群的村里不重疊＝不同里的同號門牌（雙溪頂坑４號），都留；
 *   - 最大群筆數比其他群加起來還多＝它是正確的，其他群標 chk＝少數；
 *   - 分不出來（筆數一樣）＝全部標 chk＝無法確認，不猜。
 *  再找跨區孤點：300m 內沒有同區門牌、卻有 5 個以上別區門牌，1 km 內也沒有同區的 → chk＝跨區（深坑北深路二段74之1號落在永和）。
 *  chk 有字的不顯示、不比對，只留著給人確認。n＝這群原始筆數、village＝這群的村里，給再精簡一次用 */
const ADDR_GRP=100;
function addrSlim(raw){const G=new Map(),order=[];const g=v=>String(v||'').replace(/^"|"$/g,'').trim();
  addrEach(raw,(a,c)=>{const x=Math.round(+g(a[c.X])),y=Math.round(+g(a[c.Y])),ok=!!(x&&y);
    const k=[c.S,c.A,c.L,c.B].map(i=>i<0?'':g(a[i])).join(','),tw=c.T<0?'':g(a[c.T]);const nf=c.N<0?{no:'',fl:0}:addrNoFl(g(a[c.N]));const no=nf.no;
    const fl=Math.max(nf.fl,c.F>=0?(+g(a[c.F])||0):0);// 已經瘦過的檔（有 fl 欄）再匯入：沿用
    const w=c.W>=0?(+g(a[c.W])||1):1,vs=c.V<0?[]:g(a[c.V]).split('、').filter(Boolean);
    if(!ok&&!no)return;const q=tw+'/'+(no?k+','+no:k+'|'+Math.round(x/10)+','+Math.round(y/10));
    let r=G.get(q);if(!r){r={l:k+','+no,tw,cl:[],pf:0};G.set(q,r);order.push(r);}
    if(!ok){if(fl>r.pf)r.pf=fl;return;}
    let cl=r.cl.find(c=>Math.hypot(c.sx-x,c.sy-y)<=ADDR_GRP);if(!cl){cl={sx:x,sy:y,n:0,fl:0,m:new Map(),v:new Set()};r.cl.push(cl);}
    cl.n+=w;if(fl>cl.fl)cl.fl=fl;for(const v of vs)cl.v.add(v);const pk=x+','+y;cl.m.set(pk,(cl.m.get(pk)||0)+w);},true);
  const rep=c=>{let bp='',bn=-1;for(const[pk,n]of c.m)if(n>bn){bn=n;bp=pk;}const[x,y]=bp.split(',').map(Number);c.rx=x;c.ry=y;c.rp=bp;};
  const rows=[];
  for(const r of order){if(!r.cl.length)continue;
    r.cl.forEach(rep);for(let i=0;i<r.cl.length;i++)for(let j=i+1;j<r.cl.length;j++){const a=r.cl[i],b=r.cl[j];if(Math.hypot(a.rx-b.rx,a.ry-b.ry)<=ADDR_GRP){a.n+=b.n;if(b.fl>a.fl)a.fl=b.fl;for(const[pk,n]of b.m)a.m.set(pk,(a.m.get(pk)||0)+n);for(const v of b.v)a.v.add(v);rep(a);r.cl.splice(j,1);i=-1;break;}}
    let big=r.cl[0];for(const c of r.cl)if(c.n>big.n)big=c;if(r.pf>big.fl)big.fl=r.pf;
    for(const c of r.cl)c.chk='';
    if(r.cl.length>1){const vd=r.cl.every((a,i)=>r.cl.every((b,j)=>i===j||!a.v.size||!b.v.size||![...a.v].some(v=>b.v.has(v))))&&r.cl.every(c=>c.v.size);
      if(!vd){const rest=r.cl.reduce((s,c)=>s+(c===big?0:c.n),0);if(big.n>rest){for(const c of r.cl)if(c!==big)c.chk='少數';}else for(const c of r.cl)c.chk='無法確認';}}
    for(const c of r.cl)rows.push({r,c,x:c.rx,y:c.ry});}
  // 跨區孤點
  const C=250,H=new Map();for(const o of rows){if(o.c.chk)continue;const kk=Math.floor(o.x/C)+','+Math.floor(o.y/C);let L=H.get(kk);if(!L)H.set(kk,L=[]);L.push(o);}
  const near=(o,R,fn)=>{const i0=Math.floor((o.x-R)/C),i1=Math.floor((o.x+R)/C),j0=Math.floor((o.y-R)/C),j1=Math.floor((o.y+R)/C);
    for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const L=H.get(i+','+j);if(L)for(const p of L)if(p!==o&&Math.hypot(p.x-o.x,p.y-o.y)<=R&&fn(p))return true;}return false;};
  for(const o of rows){if(o.c.chk||!o.r.tw)continue;const tw=o.r.tw;if(near(o,300,p=>p.r.tw===tw))continue;
    let n=0;near(o,300,p=>{if(p.r.tw!==tw)n++;return n>=5;});if(n<5)continue;if(near(o,1000,p=>p.r.tw===tw))continue;o.c.chk='跨區';}
  const out=['street,area,lane,alley,number,x_3826,y_3826,fl,town,village,n,chk'];
  for(const{r,c}of rows)out.push(r.l+','+c.rp+','+(c.fl>=ADDR_FL_MIN?c.fl:'')+','+r.tw+','+[...c.v].sort().join('、')+','+c.n+','+c.chk);
  return out.join('\n');}
/** 只取圖面範圍（外擴 300m）裡的門牌，建格網 */
function addrBuild(x0,y0,x1,y1){const key=[x0,y0,x1,y1].map(v=>Math.round(v)).join(',');if(addrIdx&&addrIdx.key===key)return addrIdx;
  const G=new Map(),C=100,all=new Set();const P0=x0-300,P1=x1+300,Q0=y0-300,Q1=y1+300;
  for(const raw of addrRaw)addrEach(raw,(a,c)=>{
    const st=addrFw(a[c.S]),ar=c.A>=0?addrFw(a[c.A]):'';for(const b of [st,ar])if(b)all.add(addrTok(b).rd);
    const x=+a[c.X],y=+a[c.Y];if(!(x>=P0&&x<=P1&&y>=Q0&&y<=Q1))return;
    const la=c.L>=0?addrLn(addrFw(a[c.L]).replace(/巷$/,'')):'',al=c.B>=0?addrFw(a[c.B]).replace(/弄$/,''):'';const T=[];
    for(const b of [st,ar])if(b){const k=addrTok(b);T.push({rd:k.rd,sec:k.sec,ln:la||undefined,al:al||undefined});}
    if(!T.length&&la)T.push({ln:la,al:al||undefined});if(!T.length)return;
    const full=(st||ar)+(la?la+(/\d$/.test(la)?'巷':''):'');const g=Math.floor(x/C)+','+Math.floor(y/C);let l=G.get(g);if(!l)G.set(g,l=[]);l.push({x,y,T,full});});
  return addrIdx={key,G,C,all};}
/** 門牌點（顯示用）：全部門牌的格網，50m 一格 */
function addrDots(){const lb=lifeBox(),bk=lb?lb.join(','):'';if(addrDot&&addrDot.bk===bk)return addrDot;const G=new Map(),C=50,X=[],Y=[],L=[],FL=[],RN=[],rn=new Map();// RN＝路名（路名開關用，同名共用一個物件）
  const B=lb?[lb[0]-300,lb[1]-300,lb[2]+300,lb[3]+300]:null;// 有開圖：只建圖附近的門牌（2026-12-02 省記憶體）
  if(addrRaw)for(const raw of addrRaw)addrEach(raw,(a,c)=>{const x=+a[c.X],y=+a[c.Y];if(!x||!y)return;if(B&&(x<B[0]||x>B[2]||y<B[1]||y>B[3]))return;
    const s=addrFw(a[c.S]),ar=c.A>=0?addrFw(a[c.A]):'',la=c.L>=0?addrFw(a[c.L]):'',al=c.B>=0?addrFw(a[c.B]):'',no=c.N>=0?addrFw(a[c.N]):'';
    const fl=c.F>=0?+a[c.F]||0:0;const k=X.length;X.push(x);Y.push(y);L.push(s+(ar&&ar!==s?ar:'')+la+al+no+(fl?`　${fl}F`:''));FL.push(fl);const rk=s+'|'+la+'|'+al;let ro=rn.get(rk);if(ro===undefined)rn.set(rk,ro=rnName(s,la,al));RN.push(ro);const g=Math.floor(x/C)*1e6+Math.floor(y/C);let l=G.get(g);if(!l)G.set(g,l=[]);l.push(k);});
  return addrDot={G,C,X,Y,L,FL,RN,bk};}
function addrDotsIn(x0,y0,x1,y1,max){const D=addrDots(),o=[];for(let i=Math.floor(x0/D.C);i<=Math.floor(x1/D.C);i++)for(let j=Math.floor(y0/D.C);j<=Math.floor(y1/D.C);j++){
    for(const k of D.G.get(i*1e6+j)||[]){const x=D.X[k],y=D.Y[k];if(x>=x0&&x<=x1&&y>=y0&&y<=y1){o.push(k);if(o.length>max)return null;}}}return o;}
/** 門牌只顯示在底圖的圖框（圖幅）範圍內：圖框圖層每條線的外框（>50m）聯集；圖上沒有圖框就回傳 null（全部顯示） */
let addrFr=null;
function addrFrames(){const D=addrDots(),SB=sgBoxes(SG.area),key=impName+'|'+imp.length+'|'+nativeOn+'|'+impLayers.length+'|'+SB.map(f=>f.id).join(',');if(addrFr&&addrFr.key===key&&addrFr.D===D)return addrFr.list;
  if(SB.length){// 檢查設定選了圖幅：只畫選的圖幅往外 50m 內的門牌
    const m=new Uint8Array(D.X.length);for(const f of SB){const K=addrDotsIn(f.b[0]-ADDR_PAD,f.b[1]-ADDR_PAD,f.b[2]+ADDR_PAD,f.b[3]+ADDR_PAD,Infinity);for(const k of K)m[k]=1;}
    const list=[];for(let k=0;k<m.length;k++)if(m[k])list.push(k);addrFr={key,D,list};return list;}
  const fly=impLayers.map(l=>l.name).filter(n=>FRAME_RE.test(n));const FB=[];
  const box=(P,ox,oy,st2)=>{let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(let i=0;i<P.length;i+=st2){const x=st2===2?P[i]:P[i][0],y=st2===2?P[i+1]:P[i][1];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
    if(x1-x0>50&&y1-y0>50)FB.push([x0+ox,y0+oy,x1+ox,y1+oy]);};
  if(fly.length){
    if(nativeOn){let R=null;try{R=JSON.parse(CadNative.areaData(JSON.stringify({b:fly,p:[],l:[],g:[]}))||'null');}catch(_){}
      if(!R||R.err)return null;// 原生端還沒好：先全部顯示，下次再試
      for(const a of R.s)box(a.slice(1),R.ox,R.oy,2);}
    else for(const e of imp)if(fly.includes(e.ly)&&e.t!=='text')for(const P of entPolys(e))box(P,0,0,1);}
  let list=null;
  if(FB.length){const m=new Uint8Array(D.X.length);for(const[x0,y0,x1,y1]of FB){const K=addrDotsIn(x0,y0,x1,y1,Infinity);for(const k of K)m[k]=1;}
    list=[];for(let k=0;k<m.length;k++)if(m[k])list.push(k);}
  addrFr={key,D,list};return list;}
const ADDR_MIN_S=0.8;// 門牌點：放大到每公尺 0.8 像素以上（畫面寬約 500m 以內）才畫、才點得到
function drawAddr(){if(addrShow&&addrMeta.size)addrEnsure();if(!addrShow||!addrRaw||st.view.s<ADDR_MIN_S)return;const a=toW([0,H]),b=toW([W,0]),F=addrFrames(),D=addrDots();let K;
  if(F){K=[];for(const k of F){const x=D.X[k],y=D.Y[k];if(x>=a[0]&&x<=b[0]&&y>=a[1]&&y<=b[1]){K.push(k);if(K.length>30000)return;}}}// 有圖框：只畫圖框裡的，拉遠也畫
  else{if((b[0]-a[0])*(b[1]-a[1])>4e6)return;K=addrDotsIn(a[0],a[1],b[0],b[1],30000);if(!K)return;}// 沒有圖框：拉太遠（超過約 2km×2km）不畫
  ctx.save();ctx.fillStyle='#ff9f1c';ctx.strokeStyle=st.bg==='white'?'#7a4300':'#1a1206';ctx.lineWidth=1;
  ctx.beginPath();for(const k of K){const q=toS([D.X[k],D.Y[k]]);ctx.moveTo(q[0]+3,q[1]);ctx.arc(q[0],q[1],3,0,TAU);}ctx.fill();ctx.stroke();ctx.restore();
  if(addrHl){const q=toS([addrHl.x,addrHl.y]);ctx.save();ctx.font='bold 16px sans-serif';ctx.textBaseline='middle';ctx.lineWidth=4;ctx.strokeStyle=st.bg==='white'?'#fff':'#000';ctx.fillStyle='#ff9f1c';ctx.strokeText(addrHl.t,q[0]+7,q[1]);ctx.fillText(addrHl.t,q[0]+7,q[1]);ctx.restore();}}// 全部的點合成一條路徑，一次填色、一次描邊
/** 點門牌點：顯示這個位置（1m 內）所有門牌 */
/** 點到 11 樓以上的門牌：點旁邊寫最高樓層（2026-12-07），點別的地方就收掉 */
let addrHl=null;
function addrTap(sp){if(addrHl){addrHl=null;schedule();}if(!addrShow||!addrRaw||st.view.s<ADDR_MIN_S)return false;const w=toW(sp),r=16/st.view.s;let K=addrDotsIn(w[0]-r,w[1]-r,w[0]+r,w[1]+r,500);if(!K||!K.length)return false;const F=addrFrames();if(F){const f=new Set(F);K=K.filter(k=>f.has(k));if(!K.length)return false;}
  const D=addrDots();let bk=-1,bd=1e18;for(const k of K){const d=Math.hypot(D.X[k]-w[0],D.Y[k]-w[1]);if(d<bd){bd=d;bk=k;}}if(bd>r)return false;
  const sk=K.filter(k=>Math.hypot(D.X[k]-D.X[bk],D.Y[k]-D.Y[bk])<1),same=sk.map(k=>D.L[k]);setHint([...new Set(same)].join('、'),true);
  const fl=Math.max(0,...sk.map(k=>D.FL[k]||0));addrHl=fl?{x:D.X[bk],y:D.Y[bk],t:fl+'F'}:null;schedule();return true;}
/** 圖上道路路名（942／944 道路、橋圖層的文字）和附近門牌比對 */
/** 圖上的路名文字 [{nm,e}]；快速道路、橋、只有路線編號的不算 */
function roadTexts(){const O=[];for(const e of imp){if(e.t!=='text'||!e.p||!/^a?94[24]|道路|路名/.test(e.ly))continue;const raw=addrFw((e.lines||[]).join(''));
    // 七碼的「縣144_柳橋路一段」「台1_中山路一段_縱貫公路」：去掉路線編號，取第一段路名
    const nm=raw.split('_').find(s=>/[路街巷弄段道]$/.test(s)&&!/^(台|縣|鄉|市|區|[^\d_]{1,2})\d+/.test(s));
    if(!nm||nm.length<2||/^[路街巷弄段道]$/.test(nm[0])||/快速道路|高速|快速公路|聯絡道|橋$|自行車|牽引道|坡道/.test(nm))continue;O.push({nm,e});}return O;}
function addrCheck(minSub=2){if(!addrRaw)return[];const R=[];const txt=[];let x0=1e18,y0=1e18,x1=-1e18,y1=-1e18;
  for(const t of roadTexts()){const p=t.e.p;txt.push({x:p[0],y:p[1],nm:t.nm});x0=Math.min(x0,p[0]);y0=Math.min(y0,p[1]);x1=Math.max(x1,p[0]);y1=Math.max(y1,p[1]);}
  if(!txt.length)return R;const I=addrBuild(x0,y0,x1,y1);
  const near=(x,y,r)=>{const o=[],n=Math.ceil(r/I.C);for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)for(const p of I.G.get((Math.floor(x/I.C)+i)+','+(Math.floor(y/I.C)+j))||[])if(Math.hypot(p.x-x,p.y-y)<r)o.push(p);return o;};
  for(const t of txt){const lt=addrTok(t.nm);const n1=near(t.x,t.y,60);if(n1.length<2)continue;// 附近沒門牌（快速道路、河濱、農路）不比
    const n2=near(t.x,t.y,120);if(n2.some(p=>p.T.some(d=>addrFit(lt,d))))continue;
    const c={};for(const p of n1)c[p.full]=(c[p.full]||0)+1;const top=Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,3).map(a=>a[0]).join('、');
    const none=lt.rd&&!I.all.has(lt.rd)?'；整份門牌資料找不到「'+lt.rd+'」':'';
    R.push({x:t.x,y:t.y,msg:`路名「${t.nm}」和附近門牌對不上（附近門牌多是 ${top}${none}）`});}
  // 反過來：門牌有、圖上沒寫路名。門牌依完整名稱（路＋段＋巷＋弄）分組，40m 內連成一串、3 間以上，80m 內找不到寫到這一層的路名就報
  // 旁支門牌和主幹同名的（沒有自己的巷弄號）會歸到主幹那組，主幹有寫就不報
  const deep=d=>d.al!==undefined?'al':d.ln!==undefined?'ln':'rd',fitFull=(l,d)=>{const k=deep(d);return l[k]!==undefined&&l[k]===d[k]&&addrFit(l,d);};
  const TG=new Map(),TC=150;for(const t of txt){t.tk=addrTok(t.nm);const g=Math.floor(t.x/TC)+','+Math.floor(t.y/TC);let l=TG.get(g);if(!l)TG.set(g,l=[]);l.push(t);}
  const txtNear=(x,y,r)=>{const o=[],n=Math.ceil(r/TC);for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)for(const t of TG.get((Math.floor(x/TC)+i)+','+(Math.floor(y/TC)+j))||[])if(Math.hypot(t.x-x,t.y-y)<r)o.push(t);return o;};
  const grp=new Map();for(const l of I.G.values())for(const p of l){if(!txtNear(p.x,p.y,150).length)continue;// 圖面範圍外（附近 150m 沒有任何路名）的門牌不管
    const d=p.T[0];const k=[d.rd,d.sec,d.ln,d.al].join('|');let g=grp.get(k);if(!g)grp.set(k,g={d,P:[]});g.P.push(p);}
  for(const g of grp.values()){const P=g.P,seen=new Uint8Array(P.length);
    for(let i=0;i<P.length;i++){if(seen[i])continue;const C=[i];seen[i]=1;
      for(let q=0;q<C.length;q++){const a=P[C[q]];for(let j=0;j<P.length;j++)if(!seen[j]&&Math.abs(P[j].x-a.x)<40&&Math.abs(P[j].y-a.y)<40&&Math.hypot(P[j].x-a.x,P[j].y-a.y)<40){seen[j]=1;C.push(j);}}
      // 不到 3 間（短街，例：長壽一街只有 2 間；有的路只剩 1 間門牌）：只看路、街這層（巷、弄常常不寫），整張圖都沒寫過這個路名才報（2026-12-01）
      // 巷、弄 2 間就報（使用者 2026-12-30：中山路二段482巷11弄只有 3、5 號；以前要 3 間）；只有 2 間的多半是同一條巷子被拆開，路名找遠一點（150m）
      const small=C.length<3&&(g.d.ln!==undefined||g.d.al!==undefined),rr=small?150:80;if(small?C.length<minSub:C.length<3&&txt.some(t=>fitFull(t.tk,g.d)))continue;if(C.some(c=>txtNear(P[c].x,P[c].y,rr).some(t=>fitFull(t.tk,g.d))))continue;
      let cx=0,cy=0;for(const c of C){cx+=P[c].x;cy+=P[c].y;}cx/=C.length;cy/=C.length;let m=P[C[0]],md=1e18;for(const c of C){const dd=Math.hypot(P[c].x-cx,P[c].y-cy);if(dd<md){md=dd;m=P[c];}}
      const nm=P[C[0]].full+(g.d.al?g.d.al+'弄':'');R.push({x:m.x,y:m.y,miss:1,msg:C.length<3&&!small?`門牌是「${nm}」（${C.length} 間），整張圖都沒寫這個路名`:`門牌是「${nm}」（${C.length} 間），附近 ${rr}m 圖上沒寫這個路名`});}}
  return R;}
async function findArea(onlyNoAdd){
  const D=areaCollect();
  if(!D||!D.lines.length){toast('這張圖沒有認得的房屋、圍牆、道路、地類界圖層（5 碼或 7 碼編碼）',4000);return;}
  // 2026-12-17 使用者：取消「七碼成圖不檢查」（12-15 加的），成圖也照樣跑
  const rng0=D.range;sheetLoad();if(!sheetApply(D))return;
  const R=areaRun(D);
  if(D.k7&&rng0){const FT=new Set(['lbfree','roadfree','open','openadd']);const n0=R.marks.length;// 七碼：範圍線外斷掉的線不抓懸空（選了圖幅時範圍本來不套用，這幾類照樣套）
    R.marks=R.marks.filter(m=>!FT.has(m.type)||areaInRing(rng0.ring,m.x,m.y)===rng0.inside);if(R.marks.length<n0)console.log('七碼：範圍外懸空不報',n0-R.marks.length);}
  {// 新圖（數字開頭）和 Q 圖層的小線段，一起列在區域檢查結果裡
    const nw=smallLayers(),q=qLayers(),only=nw.concat(q);let L=[];// 七碼：房屋類（永久、分棟、增建、臨時）小線段不抓（2026-12-15）
    if(only.length){try{L=nativeOn?await CadCall('Cad','small',{max:smallMaxV(),only,q}):findSmallJS(new Set(only),smallMaxV(),new Set(nw),new Set(q));L=smallNoArrow(L);}catch(_){L=[];}}
    const keep=areaKeep(D);
    for(const m of L){const x=m.x-D.ox,y=m.y-D.oy;if(keep&&!keep(x,y))continue;R.marks.push({x,y,type:'small',msg:`新圖小線段 ${m.len<0.1?m.len.toFixed(3):m.len.toFixed(2)}m（${m.l}，沒有接到同圖層的線）`});}}
  {const keep=areaKeep(D);let A=[];try{if(addrMeta.size)await addrEnsure();A=addrCheck();}catch(err){console.error(err);}// 路名對門牌（有載入門牌資料才比）
    for(const m of A){const x=m.x-D.ox,y=m.y-D.oy;if(keep&&!keep(x,y))continue;R.marks.push({x,y,type:m.miss?'rmiss':'rname',msg:m.msg});}}
  {const keep=areaKeep(D);let A=[];try{await sleep(10);A=roadEdge(D.sheetN?sheetBoxes():null,keep?(x,y)=>keep(x-D.ox,y-D.oy):null);}catch(err){console.error(err);}// 路跨過圖框，一幅有寫路名、另一幅沒有
    for(const m of A)R.marks.push({x:m.x-D.ox,y:m.y-D.oy,type:'edge',msg:m.msg});}
  const ord={};AREA_CAT.forEach(([t],i)=>ord[t]=i);
  R.marks.sort((a,b)=>(ord[a.type]??99)-(ord[b.type]??99)||b.y-a.y||a.x-b.x);
  smallKey=impName;smallMode='area';setTimeout(()=>{okApply();updSmallBar();schedule();},0);
  smallMarks=R.marks.map(m=>({p:[m.x+D.ox,m.y+D.oy],msg:m.msg,type:m.type,ring:m.ring,gap:m.gap,path:m.path,nd:m.nd,o:[D.ox,D.oy],...(m.kf?{kp:[m.kx+D.ox,m.ky+D.oy]}:null)}));// kp：圓圈不在框上的接邊問題，分幅完成還是照框上的點算（兩邊都完成才算）smallIdx=-1;
  // 2026-11-30：同一點報兩次一樣的問題（例如新舊增建線疊在一起各算一組）合併成一個：種類、訊息一樣、相距 5cm 內。
  // 不合併的話兩個標記疊成同心雙圈；而且確認狀態是用「種類＋位置」存，一個確認、另一個沒確認，存檔時會互相蓋掉，確認存不住。
  {const seen=new Map(),U=[];for(const m of smallMarks){const k=(m.type||'')+'|'+(m.msg||'')+'|'+Math.round(m.p[0]/0.05)+'|'+Math.round(m.p[1]/0.05);if(seen.has(k))continue;seen.set(k,1);U.push(m);}
    if(U.length<smallMarks.length)console.log(`區域檢查：合併重複的問題 ${smallMarks.length-U.length} 個`);smallMarks=markCluster(U);}
  const c=R.st;
  toast(smallMarks.length?`找到 ${smallMarks.length} 處${D.sheetN?`（只看選的 ${D.sheetN} 幅）`:D.allFr?'（只看有圖框的範圍）':D.range?'（只看作業範圍內）':''}（${(c.ms/1000).toFixed(1)} 秒）`:`沒有找到問題（${c.face} 個區域，${(c.ms/1000).toFixed(1)} 秒）`,3500);
  if(!smallMarks.length)smallMarks=null;updSmallBar();updOldBtn();schedule();
  if(smallMarks){fillAreaSheet();openSheet('areaSheet');}// 跑完開分類列表
}
$('lyArea').onclick=()=>{if(smallMarks&&smallMode==='area'){smallMarks=null;updSmallBar();fillLayerSheet();schedule();return;}closeSheet('layerSheet');busy(true,'檢查區域中…');
  setTimeout(()=>{findArea().catch(err=>{console.error(err);toast('區域檢查出錯：'+(err&&err.message||err),5000);}).finally(()=>busy(false));},60);};
$('smOk').onclick=okToggle;
$('smBox').onclick=()=>{if(cmd){toast('先結束目前的指令');return;}mkBoxSet(!mkBoxArm);};
$('smPrev').onclick=()=>smallGo(-1);$('smNext').onclick=()=>smallGo(1);$('smOff').onclick=()=>{smallMarks=null;if(mkBoxArm)mkBoxSet(false);updSmallBar();updAddrInfo();schedule();};

/* ---------- AutoCAD 索引色色盤 ---------- */
const ACI_NAMES={1:'紅',2:'黃',3:'綠',4:'青',5:'藍',6:'洋紅',7:'白'};
function aciName(i){return ACI_NAMES[i]||String(i);}
let aciCb=null,aciSel=7;
function openAci(cur,cb){aciCb=cb;aciSel=cur||7;buildAci();openSheet('aciSheet');}
function aciCell(i){const b=document.createElement('button');b.className='ac'+(i===aciSel?' on':'');b.style.background=aciHex(i);b.title=String(i);b.onclick=()=>{aciSel=i;buildAci();};return b;}
function buildAci(){
  const g1=$('aciTop'),g2=$('aciBot'),g3=$('aciStd'),g4=$('aciGray');[g1,g2,g3,g4].forEach(g=>g.innerHTML='');
  for(const off of[8,6,4,2,0])for(let c=0;c<24;c++)g1.appendChild(aciCell(10+c*10+off));
  for(const off of[1,3,5,7,9])for(let c=0;c<24;c++)g2.appendChild(aciCell(10+c*10+off));
  for(let i=1;i<=9;i++)g3.appendChild(aciCell(i));
  for(let i=250;i<=255;i++)g4.appendChild(aciCell(i));
  $('aciNum').value=aciSel;$('aciPrev').style.background=aciHex(aciSel);
  const h=aciHex(aciSel);$('aciInfo').textContent=`索引顏色：${aciName(aciSel)}　紅,綠,藍：${parseInt(h.slice(1,3),16)},${parseInt(h.slice(3,5),16)},${parseInt(h.slice(5,7),16)}`;
}
$('aciNum').onchange=()=>{const v=parseInt($('aciNum').value);if(v>=1&&v<=255){aciSel=v;buildAci();}else $('aciNum').value=aciSel;};
$('aciOk').onclick=()=>{closeSheet('aciSheet');if(aciCb)aciCb(aciSel);aciCb=null;};

/* ---------- 設定 ---------- */
function fillOsnaps(os){os.innerHTML='';for(const[k,n]of OSN){const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.checked=!!st.osm[k];c.onchange=()=>{st.osm[k]=c.checked;saveSettings();};l.append(c,n);os.appendChild(l);}}
const OSN_MINE=['end','app','ext','ins','int','per','nea'];
function setOsnaps(keys){for(const[k]of OSN)st.osm[k]=keys.includes(k);if(!st.snap)st.snap=true;saveSettings();updateUI();fillOsnaps($('osnapsQ'));}
function fillSettings(){
  $('sLt').value=st.ltscale;$('sLon').value=st.lon0;$('sPrec').value=st.prec;$('sTh').value=st.textH;$('sGrid').value=st.gridMode||'';$('sHfs').value=st.hfs||13;$('sInk').value=st.inkW;
  $('bgDark').style.outline=st.bg!=='white'?'2px solid var(--acc)':'';$('bgWhite').style.outline=st.bg==='white'?'2px solid var(--acc)':'';
  fillOsnaps($('osnaps'));
  const sf=NP().SupportFolder;$('supPick').style.display=sf?'block':'none';$('supScan').style.display=sf&&localStorage.getItem('simplecad.supUri')?'block':'none';
  $('supMsg').textContent=supportStatus();
}
const numSet=(id,k,min)=>$(id).onchange=e=>{const v=parseFloat(e.target.value);if(isFinite(v)&&v>(min??-Infinity)){st[k]=v;saveSettings();for(const x of imp)if(x._sg)delete x._sg;schedule();}else e.target.value=st[k];};
numSet('sLt','ltscale',0);$('sHfs').onchange=e=>{const v=parseFloat(e.target.value);if(v>=9&&v<=40){st.hfs=v;saveSettings();applyHfs();hintMoreUpd();}else e.target.value=st.hfs||13;};
$('sGrid').onchange=e=>{st.gridMode=e.target.value;saveSettings();gridSync();if(st.gridMode&&!sheetBoxes().length)toast('方格線只畫區域檢查選的圖幅：先到 ⚙ 檢查設定選圖幅',3500);};
$('tickBtn').onclick=()=>{closeSheet('chkSheet');tickToggleMode();};
$('tickMode').value=st.tickMode||'';$('tickMode').onchange=e=>{st.tickMode=e.target.value;saveSettings();if(tickOn){tickBuild();tickUi();}};
$('hintT').onclick=hintToggle;$('hintMore').onclick=hintToggle;
numSet('sLon','lon0');numSet('sTh','textH',0);numSet('sInk','inkW',0);
$('sPrec').onchange=e=>{st.prec=Math.max(0,Math.min(6,parseInt(e.target.value)||0));e.target.value=st.prec;saveSettings();refreshCmd();};
$('bgDark').onclick=()=>{st.bg='dark';saveSettings();fillSettings();gridSync();schedule();};
$('bgWhite').onclick=()=>{st.bg='white';saveSettings();fillSettings();gridSync();schedule();};
let clearArm=0;
$('clearMine').onclick=()=>{const b=$('clearMine');if(Date.now()-clearArm>3000){clearArm=Date.now();b.textContent='再按一次確認清除';setTimeout(()=>b.textContent='清除這張圖上我畫的東西',3000);return;}
  snapshot();st.ents=[];saveDraw();schedule();b.textContent='清除這張圖上我畫的東西';clearArm=0;closeSheet('setSheet');};

/* ---------- Support 檔案 ---------- */
function supportStatus(){const n=Object.keys(shxFiles),uri=localStorage.getItem('simplecad.supUri');const ln=lts.filter(l=>l.src==='support').length;
  return(uri?`Support 資料夾：${localStorage.getItem('simplecad.supName')||'已選擇'}\n`:'')+`已載入線型 ${ln} 種、SHX ${n.length} 個`+(n.length?`（${n.slice(0,30).join('、')}${n.length>30?'…':''}）`:'');}
function processSupport(name,bytes){
  const ext=(name.split('.').pop()||'').toLowerCase();
  if(ext==='shx'){const r=addShx(bytes,name);return`${name}：`+(r.type==='bigfont'?`大字體 ${r.idx.size} 字`:r.type==='unifont'?`Unicode 字型 ${Object.keys(r.byNum).length} 字`:r.isFont?`字型 ${Object.keys(r.byNum).length} 字`:`${Object.keys(r.byNum).length} 個形狀`);}
  if(ext==='csv'){const t=addrText(bytes),r=addrAdd(name,t);if(r)return`${name}：門牌 ${r.n} 筆（瘦身後）`;const k=parkTry(name,t);if(k)return`${name}：停車場 ${k} 個`;const w=wcTry(name,t);return w?`${name}：公廁 ${w} 間`:`${name}：不是門牌、停車場或公廁資料，略過`;}
  if(ext!=='lin')return`${name}：略過（只吃 .lin、.shx、門牌 .csv`+(/^(rar|zip|7z)$/.test(ext)?'，壓縮檔請先解壓縮':'')+'）';
  let txt;try{txt=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch(_){txt=new TextDecoder('big5').decode(bytes);}
  const list=parseLin(txt);if(!list.length)return`${name}：找不到線型定義`;
  list.forEach(x=>x.src='support');mergeLT(list);return`${name}：${list.length} 種線型`;
}
function afterSupport(){invalidateBase();nLtSig='';for(const x of imp)if(x._sg)delete x._sg;for(const x of st.ents)if(x._sg)delete x._sg;saveSettings();schedule();}
$('supFiles').onchange=async e=>{const files=[...e.target.files];e.target.value='';busy(true,'載入 Support 檔案…');const msgs=[];
  for(const f of files){try{msgs.push(processSupport(f.name,new Uint8Array(await f.arrayBuffer())));}catch(err){msgs.push(`${f.name}：${err.message}`);}}
  busy(false);afterSupport();$('supMsg').textContent=msgs.join('；')+'\n'+supportStatus();};
$('supPick').onclick=async()=>{const SF=NP().SupportFolder;if(!SF)return;try{const r=await SF.pick();localStorage.setItem('simplecad.supUri',r.uri);localStorage.setItem('simplecad.supName',r.name||'');localStorage.removeItem('simplecad.supMan');await scanSupport(true);fillSettings();}catch(err){if(!/cancel/i.test(err.message||''))toast('選資料夾失敗：'+(err.message||err));}};
$('supScan').onclick=async()=>{localStorage.removeItem('simplecad.supMan');await scanSupport(true);fillSettings();};
async function scanSupport(show){
  const SF=NP().SupportFolder,uri=localStorage.getItem('simplecad.supUri');if(!SF||!uri)return;
  let man={};try{man=JSON.parse(localStorage.getItem('simplecad.supMan')||'{}');}catch(_){}
  try{
    const{files}=await SF.list({uri});const todo=files.filter(f=>{const k=f.size+':'+f.modified;return man[f.name]!==k;});
    if(!todo.length){if(show)toast('Support 資料夾沒有變動');return;}
    if(show)busy(true,`載入 Support：${todo.length} 個檔案…`);else toast(`更新 Support：${todo.length} 個檔案…`);
    let i=0;for(const f of todo){i++;if(show)busy(true,`載入 Support（${i}/${todo.length}）：${f.name}`);
      try{if(/\.csv$/i.test(f.name)&&NATIVE){const{text}=await SF.slimCsv({uri:f.uri});// 門牌 CSV：原生瘦身後才送過來
          if(text)addrPut(f.name,text);else if(f.size<20e6){const{data}=await SF.read({uri:f.uri}),t=addrText(unb64(data));if(!parkTry(f.name,t))wcTry(f.name,t);}}// 不是門牌：看是不是停車場（小檔才整個讀）
        else{const{data}=await SF.read({uri:f.uri});processSupport(f.name,unb64(data));}man[f.name]=f.size+':'+f.modified;}catch(err){console.warn(f.name,err);}}
    localStorage.setItem('simplecad.supMan',JSON.stringify(man));afterSupport();toast(`Support 已更新 ${todo.length} 個檔案`);
  }catch(err){toast('讀取 Support 資料夾失敗：'+(err.message||err));}
  finally{busy(false);}
}

/* ---------- 開啟底圖 ---------- */
let libLoaded=false;
$('cadFile').addEventListener('click',e=>{if(!NATIVE)return;e.preventDefault();closeSheet('fileSheet');nativeOpen();});
$('cadFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;closeSheet('fileSheet');await openDrawing(f.name,new Uint8Array(await f.arrayBuffer()),true);};
async function openDrawing(name,bytes,store){
  if(NATIVE){nativeOn=false;nFit=null;nCache.clear();try{CadNative.clearBase();}catch(_){}}
  const ext=(name.split('.').pop()||'').toLowerCase();
  if(ext!=='dwg'&&ext!=='dxf'){toast('請選 .dwg 或 .dxf 檔');return;}
  busy(true,(libLoaded||ext==='dxf')?`讀取「${name}」中…`:'第一次開檔要先載入解析器（約 11 MB），請稍候…');await sleep(60);
  try{
    const mod=await import('../dwg.js');
    busy(true,`解析「${name}」中…`);await sleep(30);
    const r=window.CAD_READ?await window.CAD_READ(bytes,ext,name):await mod.readCad(bytes.slice().buffer,ext);// CAD_READ＝電腦版的背景解析（pc/more.js）
    if(ext==='dwg')libLoaded=true;
    for(const x of r.ents)x.bb=entBox(x);
    await openKey(name+'|'+bytes.length,name);
    buildGrid(r.ents);
    saveDrawNow();
    imp=r.ents;grpIdx=null;insCache.clear();blkCache.clear();impLayers=r.layers;offLy=new Set(r.layers.filter(l=>l.off||(l.hidden&&!l.frozen)).map(l=>l.name));frzLy=new Set(r.layers.filter(l=>l.frozen).map(l=>l.name));syncHid();
    if(r.lts.length){const usable=x=>x.els.filter(e=>e.k==='shape').every(e=>e.file&&findShape(e));
      mergeLT(r.lts.map(finishLT).filter(x=>{const o=lts.find(y=>y.name===x.name);return!(o&&o.src==='support')||usable(x);}));}
    st.ltscale=r.ltscale||1;impName=name;blankName='';loadDraw(name+'|'+bytes.length);endCmd();carryAsk(name+'|'+bytes.length,name);
    await addRecent(name,bytes);
    const sk=Object.entries(r.skipped);busy(false);if(!viewRestore())zoomFit();
    toast(`已開啟「${name}」：${imp.length} 個物件`+(st.ents.length?`，載回你畫的 ${st.ents.length} 個`:'')+(sk.length?`（未顯示：${sk.map(([k,v])=>k+' '+v).join('、')}）`:''),4000);
  }catch(err){busy(false);toast('開檔失敗：'+(err&&err.message||err),5000);console.error(err);}
}
/* ---------- 最近開過的檔案 ---------- */
const RECENT_MAX=6;/* 只限底圖；空白圖全部留著（2026-12-25：以前第 7 張起會從清單消失，東西還在卻找不到） */
function recentCut(L){let n=0;const keep=[],drop=[];for(const x of L)(x.blank||n++<RECENT_MAX?keep:drop).push(x);return{keep,drop};}
function recentList(){try{return JSON.parse(localStorage.getItem('simplecad.recent')||'[]');}catch(_){return[];}}
function recentSave(L){DS.lsSet('simplecad.recent',JSON.stringify(L),'最近的檔案清單');}
async function addRecent(name,bytes){
  const key=name+'|'+bytes.length;let L=recentList();const had=L.find(x=>x.key===key);
  if(!had)await idbFile('f:'+key,bytes.slice().buffer);
  L=[{key,name,size:bytes.length,t:Date.now()},...L.filter(x=>x.key!==key)];
  const C=recentCut(L);for(const x of C.drop)if(!x.native)await idbFile('f:'+x.key,null);
  recentSave(C.keep);DS.lsSet('simplecad.lastKey',key);
}
async function openRecent(key,quiet){
  {const x=recentList().find(r=>r.key===key);if(x&&x.blank){await openBlank(x.name);return;}}
  {const x=recentList().find(r=>r.key===key);if(x&&x.native){if(!NATIVE)return;try{busy(true,`開啟「${x.name}」…`);openMark(x.name);const m=await CadCall('Cad','openCache',{name:x.name,size:x.size});await nativeLoaded(m);}catch(err){openClear();busy(false);if(!quiet)toast('這張圖的暫存不見了，請重新從手機選檔');recentSave(recentList().filter(r=>r.key!==key));fillRecent();}return;}}
  const x=recentList().find(r=>r.key===key);const v=x&&await idbFileGet('f:'+key);
  if(!v){if(!quiet)toast('這個檔案的暫存不見了，請重新從手機選檔');recentSave(recentList().filter(r=>r.key!==key));fillRecent();return;}
  await openDrawing(x.name,new Uint8Array(v),true);
}
function fillRecent(){
  const box=$('recentList');if(!box)return;box.innerHTML='';const L=recentList();
  $('recentSec').style.display=L.length?'block':'none';
  const z=n=>String(n).padStart(2,'0');
  for(const x of L){
    const d=new Date(x.t),cur=(impName||x.blank)&&drawKey===x.key;const n=(DS.meta('draw:'+x.key)||{}).n||0;
    const r=document.createElement('div');r.className='rct';
    const b=document.createElement('button');b.className='rcb'+(cur?' cur':'');
    b.innerHTML=`<div class="rcn"></div><div class="rcm">${d.getMonth()+1}/${d.getDate()} ${z(d.getHours())}:${z(d.getMinutes())}　${x.blank?'空白圖':(x.size/1048576).toFixed(1)+' MB'}${n?`　我畫的 ${n} 個`:''}${cur?'　（目前開著）':''}</div>`;
    b.querySelector('.rcn').textContent=x.name;
    b.onclick=()=>{closeSheet('fileSheet');if(!cur)openRecent(x.key);};
    const del=document.createElement('button');del.className='rcx';del.textContent='✕';del.title='從清單移除（你畫的東西會保留）';
    if(x.blank)del.title='刪除這張空白圖（裡面畫的東西也會刪掉）';
    del.onclick=async()=>{if(x.blank){if(!window.confirm('刪除空白圖「'+x.name+'」和裡面畫的東西？'))return;if(drawKey===x.key){await openKey('(無底圖)');blankName='';loadDraw('(無底圖)');schedule();}await DS.remove('draw:'+x.key);}else await idbFile('f:'+x.key,null);recentSave(recentList().filter(r=>r.key!==x.key));fillRecent();};
    r.append(b,del);box.appendChild(r);
  }
}
function saveDrawNow(){clearTimeout(saveDT);saveDT=0;if(!drawReady)return;if(!st.ents.length&&DS.get('draw:'+drawKey)==null)return;DS.set('draw:'+drawKey,JSON.stringify(st.ents),st.ents.length);}
$('newBlank').onclick=newBlank;
$('impClear').onclick=async()=>{await openKey('(無底圖)');blankName='';if(NATIVE){nativeOn=false;nFit=null;nCache.clear();try{CadNative.clearBase();}catch(_){}}saveDrawNow();imp=[];grpIdx=null;insCache.clear();blkCache.clear();grid=null;impLayers=[];hidLy.clear();offLy.clear();frzLy.clear();impName='';localStorage.removeItem('simplecad.lastKey');loadDraw('(無底圖)');closeSheet('fileSheet');schedule();};

/* ==================== 我畫的資料：警告、備份、帶入（2026-12-25，儲存在 store.js 的 DS） ==================== */
const dsTime=t=>{if(!t)return'以前';const d=new Date(t),z=n=>String(n).padStart(2,'0');return`${d.getMonth()+1}/${d.getDate()} ${z(d.getHours())}:${z(d.getMinutes())}`;};
const dsName=k=>{const n=k.replace(/^draw:/,'');return n.startsWith('blank:')?n.slice(6):n.replace(/\|\d+$/,'');};
// 存失敗的警告：一直掛著，真的存成功才會收起來
DS.onAlarm=A=>{const b=$('saveBar');b.style.display=A.size?'block':'none';if(A.size)$('saveMsg').textContent='⚠ '+[...A.values()].join('\n⚠ ');};
$('saveRetry').onclick=()=>{saveDrawNow();saveSettings();DS.retry().then(()=>{if(!DS.info().pending)toast('已經存好了');},()=>toast('還是存不進去，請先匯出',3000));};
$('saveExp').onclick=()=>exportDXF(true);
async function storeBoot(){busy(true,'讀取你畫的東西…');let r={};
  try{r=await DS.init();await DS.load(['clip','draw:(無底圖)','tick:(無底圖)']);}catch(e){console.error(e);}
  drawReady=true;loadDraw('(無底圖)');recentFix();busy(false);schedule();
  if(r.mode==='ls')toast(`新的存放方式用不了（${r.err}），照舊存在原本的地方，資料都還在`,6000);
  else if(r.replayed)toast(`補存了上次關掉前還沒存完的 ${r.replayed} 筆`,4000);
  if(r.clash&&r.clash.length)setTimeout(()=>alert(`退回舊版的那段時間，這些圖也改過：\n${[...new Set(r.clash.map(k=>k.replace(/^(draw|tick|ok):/,'').replace(/^blank:/,'').replace(/\|\d+$/,'')))].join('\n')}\n\n現在用的是新版存的；舊版存的那份收在「檔案 → 這張圖的自動備份」，沒有不見。`),400);}
/** 以前被擠出清單的空白圖補回來 */
function recentFix(){const L=recentList(),H=new Set(L.map(x=>x.key));let n=0;
  for(const k of DS.keys('draw:blank:')){const key=k.slice(5),m=DS.meta(k);if(H.has(key)||!(m.n>0||m.n==null))continue;L.push({key,name:key.slice(6),blank:true,size:0,t:m.t||0});n++;}
  if(n)recentSave(L);return n;}
/** 開的圖以前沒畫過，但有同檔名、不同大小的（底圖換新版）：問要不要帶過來 */
function carryAsk(key,name){if(!key||DS.get('draw:'+key)!=null||DS.locked('draw:'+key))return;
  const C=DS.keys('draw:').filter(k=>k!=='draw:'+key&&!k.startsWith('draw:blank:')&&dsName(k)===name&&DS.meta(k).n>0).sort((a,b)=>DS.meta(b).t-DS.meta(a).t);if(!C.length)return;
  const from=C[0],m=DS.meta(from);
  setTimeout(async()=>{if(drawKey!==key)return;
    if(!confirm(`「${name}」換過新的檔案（大小不一樣）。\n\n你在之前那份畫了 ${m.n} 個${m.t?`（最後 ${dsTime(m.t)}）`:''}，要帶到這份來嗎？\n\n之前那份不會動。`)){if(drawKey===key&&!st.ents.length)DS.set('draw:'+key,'[]',0);return;}
    const n=await carryFrom(from,true);if(n)toast(`帶過來 ${n} 個。底圖有改的地方請再看一次`,4500);},600);}
/** 從別張圖把畫的東西複製到目前這張（原座標；來源不動；可復原）；tick＝勾選也帶 */
async function carryFrom(k,tick){const key=drawKey,src=k.slice(5);await DS.load([k,'tick:'+src]);if(drawKey!==key)return 0;
  let E;try{E=JSON.parse(DS.get(k)||'[]');}catch(_){toast('那張圖存的東西讀不出來',3000);return 0;}
  if(!Array.isArray(E)||!E.length)return 0;if(cmd)endCmd();snapshot();
  const gm=new Map();for(const e of E){delete e.bb;if(e.og){if(!gm.has(e.og))gm.set(e.og,newOg());e.og=gm.get(e.og);}}
  layersFor(E);st.ents.push(...E);saveDraw();
  if(tick&&DS.get('tick:'+drawKey)==null){const v=DS.get('tick:'+src);if(v){DS.set('tick:'+drawKey,v);tickFor=null;if(tickOn)tickBuild();}}
  updateUI();schedule();return E.length;}
/** 物件用到、但設定裡沒有的圖層補上 */
function layersFor(E,from){const H=new Set(st.layers.map(l=>l.name));let n=0;for(const e of E)if(e.ly&&!H.has(e.ly)){H.add(e.ly);const o=(from||[]).find(l=>l.name===e.ly);st.layers.push(Object.assign({name:e.ly,ci:e.ci||7,lt:'CONTINUOUS',on:true},o||{}));n++;}if(n)saveSettings();return n;}
function dsRow(title,sub,btns){const r=document.createElement('div');r.className='rct';const b=document.createElement('div');b.className='rcb';b.innerHTML='<div class="rcn"></div><div class="rcm"></div>';b.querySelector('.rcn').textContent=title;b.querySelector('.rcm').textContent=sub;r.appendChild(b);
  for(const[t,f]of btns){const x=document.createElement('button');x.className='rcg';x.textContent=t;x.onclick=f;r.appendChild(x);}return r;}
function dsInfo(){const e=$('dsInfo');if(!e)return;const i=DS.info();e.textContent=(i.mode==='idb'?'':i.mode==='ls'?'（目前存在舊的地方，最多約 5 MB）':'（資料庫打不開）')+`有畫東西的圖 ${i.draws} 張，共 ${(i.bytes/1048576).toFixed(1)} MB。`+(i.pending?'還有沒存完的。':i.last?`最後存好：${dsTime(i.last)}`:'');}
$('dsAll').onclick=()=>{const box=$('dsList');box.innerHTML='';$('dsTitle').textContent='我畫過的所有圖';
  const K=DS.keys('draw:').filter(k=>{const n=DS.meta(k).n;return n>0||n==null;}).sort((a,b)=>DS.meta(b).t-DS.meta(a).t);
  if(!K.length)box.textContent='還沒有畫過東西';
  for(const k of K){const m=DS.meta(k),cur=k==='draw:'+drawKey,bl=k.startsWith('draw:blank:'),B=[];
    if(bl&&!cur)B.push(['開',()=>{closeSheet('dsSheet');closeSheet('fileSheet');openBlank(dsName(k));}]);
    if(!cur)B.push(['帶入',async()=>{if(!confirm(`把「${dsName(k)}」的 ${m.n??'?'} 個，照原座標複製到目前這張圖？\n\n原本那張不會動；帶錯可以按復原。`))return;const n=await carryFrom(k,false);if(n){closeSheet('dsSheet');closeSheet('fileSheet');toast(`帶入 ${n} 個`,3000);}}]);
    box.appendChild(dsRow(dsName(k)+(cur?'（目前開著）':''),`${bl?'空白圖　':''}${m.n==null?'讀不出來':m.n+' 個'}　${dsTime(m.t)}`+(bl||k==='draw:(無底圖)'?'':`　${(+(k.match(/\|(\d+)$/)||[0,0])[1]/1048576).toFixed(1)} MB 的底圖`),B));}
  openSheet('dsSheet');};
$('dsBak').onclick=async()=>{const box=$('dsList'),k='draw:'+drawKey;box.innerHTML='';$('dsTitle').textContent='這張圖的自動備份';let B=[];
  try{B=await DS.backups(k);}catch(e){box.textContent='備份讀不出來：'+(e.message||e);openSheet('dsSheet');return;}
  if(!B.length)box.textContent='這張圖還沒有自動備份。每次開圖後第一次改、清空或還原以前，會自動留一份。';
  for(const b of B)box.appendChild(dsRow(`${dsTime(b.t)}　${b.n==null?'讀不出來':b.n+' 個'}`,b.why,b.n==null?[]:[['還原',async()=>{
    if(!confirm(`換成這份備份（${dsTime(b.t)}，${b.n} 個）？\n\n現在的 ${st.ents.length} 個會先留一份備份，也可以按復原。`))return;
    try{saveDrawNow();await DS.keepNow(k,'還原之前');}catch(e){toast('現在的沒辦法先留備份，先不還原：'+(e.message||e),4000);return;}
    if('draw:'+drawKey!==k)return;if(cmd)endCmd();snapshot();st.ents=JSON.parse(b.v);for(const e of st.ents)delete e.bb;layersFor(st.ents);selE=null;selSet.clear();saveDrawNow();closeSheet('dsSheet');closeSheet('fileSheet');updateUI();schedule();toast(`已還原 ${st.ents.length} 個`);}]]));
  openSheet('dsSheet');};
async function saveFileOut(name,bytes,mime,share){const P=NP(),data=()=>b64(bytes);
  if(!share&&P.SupportFolder&&P.SupportFolder.saveAs){await P.SupportFolder.saveAs({name,data:data(),mime});return;}
  if(P.Filesystem&&P.Share){const r=await P.Filesystem.writeFile({path:name,data:data(),directory:'CACHE'});await P.Share.share({title:name,files:[r.uri],dialogTitle:'分享備份'});return;}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:mime}));a.download=name;document.body.appendChild(a);a.click();a.remove();}
async function bakExport(share){try{busy(true,'整理備份…');saveDrawNow();const kv=await DS.dump(),B={};// 讀不出來的原始資料也帶著
    for(const k of DS.keys('draw:'))for(const b of await DS.backups(k))if(b.keep)(B[k]=B[k]||[]).push({t:b.t,why:b.why,v:b.v});
    const o=Object.assign({},st);delete o.ents;const d=new Date(),z=n=>String(n).padStart(2,'0');
    const txt=JSON.stringify({app:'cadpyard',fmt:1,t:Date.now(),kv,keep:B,settings:o});busy(false);
    const name=`Cadpyard備份_${d.getFullYear()}${z(d.getMonth()+1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}.json`;
    await saveFileOut(name,new TextEncoder().encode(txt),'application/json',share);toast('備份已匯出：'+name,3500);
  }catch(e){busy(false);if(!/cancel/i.test(e.message||''))toast('備份沒有匯出成功：'+(e.message||e),5000);}}
$('bakSave').onclick=()=>bakExport(false);$('bakShare').onclick=()=>bakExport(true);
$('bakFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)try{await bakImport(JSON.parse(await f.text()));}catch(err){busy(false);alert('這個檔讀不出來，什麼都沒有改。\n\n'+(err.message||err));}};
async function bakImport(o){if(!o||o.app!=='cadpyard'||!o.kv||typeof o.kv!=='object')throw new Error('不是 Cadpyard 的備份檔');
  const K=Object.keys(o.kv).filter(k=>/^(draw|tick|ok|qd):/.test(k)&&o.kv[k]&&typeof o.kv[k].v==='string');
  for(const k of K)if(!Array.isArray(JSON.parse(o.kv[k].v)))throw new Error('內容不對：'+k);// 有一筆壞的就整份不匯入
  busy(true,'比對備份…');saveDrawNow();await DS.load(K);busy(false);
  // 分幅完成：兩邊的合在一起，不用問（只有哪幾塊完成）
  const Q=[];for(let i=K.length;i--;)if(K[i].startsWith('qd:')){const k=K.splice(i,1)[0];if(DS.locked(k))continue;let a=[];try{a=JSON.parse(DS.get(k)||'[]');}catch(_){continue;}const M=new Map(a),n0=M.size;for(const x of JSON.parse(o.kv[k].v))if(Array.isArray(x)&&!M.has(x[0]))M.set(x[0],x[1]);if(M.size>n0)Q.push([k,M]);}
  const putQ=()=>{for(const[k,M]of Q)DS.set(k,JSON.stringify([...M]),M.size);qFor=null;};
  const add=K.filter(k=>DS.get(k)==null&&!DS.locked(k)),dif=K.filter(k=>DS.get(k)!=null&&DS.get(k)!==o.kv[k].v&&!DS.locked(k)),same=K.length-add.length-dif.length,nd=A=>A.filter(k=>k.startsWith('draw:')).length;
  if(!add.length&&!dif.length&&Q.length){putQ();await DS.flush();qRefresh();alert(`匯入好了：${Q.length} 張圖的分幅完成。`);return;}
  if(!add.length&&!dif.length){alert('備份裡的東西手機上都有，沒有要匯入的。');return;}
  if(!confirm(`備份檔（${dsTime(o.t)}）：\n・手機上沒有的 ${nd(add)} 張圖\n・跟手機上不一樣的 ${nd(dif)} 張圖\n\n要匯入嗎？（不一樣的下一步再問）`))return;
  let use=[];if(dif.length)use=confirm(`有 ${nd(dif)} 張圖跟備份不一樣：\n${dif.filter(k=>k.startsWith('draw:')).slice(0,8).map(k=>`${dsName(k)}：手機 ${(DS.meta(k)||{}).n??'?'} 個、備份 ${JSON.parse(o.kv[k].v).length} 個`).join('\n')}\n\n確定＝換成備份的（手機上的會先留自動備份）\n取消＝保留手機上的`)?dif:[];
  busy(true,'匯入中…');try{for(const k of use)await DS.keepNow(k,'匯入備份之前');for(const k of [...add,...use]){DS.set(k,o.kv[k].v);if(k.startsWith('draw:'))layersFor(JSON.parse(o.kv[k].v),(o.settings||{}).layers);}
    putQ();const M=(o.settings||{}).stakeMaps;if(M&&typeof M==='object'){st.stakeMaps=Object.assign({},M,st.stakeMaps||{});saveSettings();}
    await DS.flush();}finally{busy(false);}
  if(add.concat(use).includes('draw:'+drawKey))loadDraw(drawKey);tickFor=null;if(tickOn)tickBuild();okApply();recentFix();fillRecent();dsInfo();updateUI();schedule();alert(`匯入好了：新增 ${nd(add)} 張、換掉 ${nd(use)} 張。`);}
// 切到別的 App、關掉、重新載入：馬上存；來不及的先寫一份，下次開起來補
const saveOut=()=>{if(!drawReady)return;if(saveDT)saveDrawNow();DS.panic();if(saveT)saveSetNow();};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')saveOut();});window.addEventListener('pagehide',saveOut);
window.addEventListener('beforeunload',e=>{saveOut();if(!NATIVE&&DS.info().pending&&$('saveBar').style.display==='block'){e.preventDefault();e.returnValue='';}});

/* ---------- IndexedDB（最後開的圖） ---------- */
function idb2(){return new Promise((res,rej)=>{try{const r=indexedDB.open('simplecad',2);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('shx'))d.createObjectStore('shx');if(!d.objectStoreNames.contains('files'))d.createObjectStore('files');};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);}catch(e){rej(e);}});}
async function idbFile(k,v){try{const d=await idb2();await new Promise(r=>{const t=d.transaction('files','readwrite');const s=t.objectStore('files');v==null?s.delete(k):s.put(v,k);t.oncomplete=t.onerror=()=>r();});}catch(_){}}
async function idbFileGet(k){try{const d=await idb2();return await new Promise(r=>{const t=d.transaction('files','readonly'),q=t.objectStore('files').get(k);q.onsuccess=()=>r(q.result);q.onerror=()=>r(null);});}catch(_){return null;}}

/* 世界坐標 → 圖塊坐標（反算 INSERT：world = E·(ins + R(r)·S·b)，E＝法向 -1 時 X 反向） */
function blkInv(gb,gi){const ez=gb.ez<0?-1:1,c=Math.cos(-gb.r),s=Math.sin(-gb.r),ix=ez*gi[0],iy=gi[1],sx=gb.sx||1,sy=gb.sy||1;
  return w=>{const x=ez*w[0]-ix,y=w[1]-iy;return[(x*c-y*s)/sx,(x*s+y*c)/sy];};}
/** 用仿射函數 F 換算一個物件（角度從方向向量換、鏡射時弧的起訖對調、凸度反號） */
function mapEnt(e,F){const c=JSON.parse(JSON.stringify(e));delete c.bb;delete c.gi;delete c.og;delete c.gb;delete c._sg;delete c.rc;
  const p0=F([0,0]),px=F([1,0]),py=F([0,1]),ax=[px[0]-p0[0],px[1]-p0[1]],ay=[py[0]-p0[0],py[1]-p0[1]],det=ax[0]*ay[1]-ax[1]*ay[0],k=Math.sqrt(Math.abs(det))||1;
  const ang=a=>{const v=[Math.cos(a),Math.sin(a)];return Math.atan2(ax[1]*v[0]+ay[1]*v[1],ax[0]*v[0]+ay[0]*v[1]);};const M=q=>F(q);
  switch(c.t){
    case'line':c.a=M(c.a);c.b=M(c.b);break;
    case'pline':case'ink':if(c.pts)c.pts=c.pts.map(M);if(c.av)c.av=c.av.map(M);if(det<0&&c.bu)c.bu=c.bu.map(b=>-b);if(c.w)c.w*=k;break;
    case'circle':c.o=M(c.o);c.r*=k;break;
    case'arc':{c.o=M(c.o);c.r*=k;const a0=ang(c.a0),a1=ang(c.a1);if(det<0){c.a0=a1;c.a1=a0;}else{c.a0=a0;c.a1=a1;}break;}
    case'text':c.p=M(c.p);c.rot=ang(c.rot||0);c.h*=k;if(c.ls)c.ls*=k;if(c.y0)c.y0*=k;break;
    case'point':c.p=M(c.p);break;
    case'dim':c.a=M(c.a);c.b=M(c.b);if(c.off)c.off*=(det<0?-k:k);if(c.h)c.h*=k;break;
    case'fill':c.rings=c.rings.map(r=>r.map(M));break;}
  return c;}
/* ---------- 匯出 DXF（R12，中文用 \U+ 表示） ---------- */
function encDxf(s){let o='';for(const ch of String(s)){const c=ch.codePointAt(0);if(c<128&&c>=32)o+=ch;else if(c>0xffff)o+='?';else o+='\\U+'+c.toString(16).toUpperCase().padStart(4,'0');}return o;}
const nf=v=>{const s=(+v).toFixed(6);return s.replace(/\.?0+$/,'')||'0';};
function buildDXF(only){
  const o=[];const w=(c,v)=>{o.push(String(c).padStart(3,' '));o.push(String(v));};
  const ents=(only||st.ents).filter(e=>['line','pline','ink','circle','arc','text','dim','point','fill'].includes(e.t)).sort((a,b)=>isWide(b)-isWide(a));// 粗多段線排最前面＝CAD 裡在最下層
  const used=new Set(['CONTINUOUS']);for(const L of st.layers)used.add((L.lt||'CONTINUOUS').toUpperCase());for(const e of ents)if(e.lt)used.add(e.lt.toUpperCase());
  // 2026-12-02：存檔的範圍寫進檔頭和 *ACTIVE 視窗，電腦用 CAD 打開就直接看到畫的東西（不用再 ZOOM E）
  let X0=Infinity,Y0=Infinity,X1=-Infinity,Y1=-Infinity;for(const e of ents){let b=null;try{b=entBox(e);}catch(_){}if(!b||!b.every(isFinite))continue;if(b[0]<X0)X0=b[0];if(b[1]<Y0)Y0=b[1];if(b[2]>X1)X1=b[2];if(b[3]>Y1)Y1=b[3];}
  const hasX=X0<=X1;if(!hasX){X0=Y0=0;X1=Y1=1;}
  w(0,'SECTION');w(2,'HEADER');w(9,'$ACADVER');w(1,'AC1009');w(9,'$DWGCODEPAGE');w(3,'ANSI_950');w(9,'$LTSCALE');w(40,nf(st.ltscale));w(9,'$PLINEGEN');w(70,1);
  w(9,'$EXTMIN');w(10,nf(X0));w(20,nf(Y0));w(30,0);w(9,'$EXTMAX');w(10,nf(X1));w(20,nf(Y1));w(30,0);w(0,'ENDSEC');
  w(0,'SECTION');w(2,'TABLES');
  if(hasX){const AR=1.6,cx=(X0+X1)/2,cy=(Y0+Y1)/2,hh=Math.max(Y1-Y0,(X1-X0)/AR,1)*1.05;
    w(0,'TABLE');w(2,'VPORT');w(70,1);w(0,'VPORT');w(2,'*ACTIVE');w(70,0);w(10,0);w(20,0);w(11,1);w(21,1);w(12,nf(cx));w(22,nf(cy));w(13,0);w(23,0);w(14,1);w(24,1);w(15,0);w(25,0);
    w(16,0);w(26,0);w(36,1);w(17,0);w(27,0);w(37,0);w(40,nf(hh));w(41,AR);w(42,50);w(43,0);w(44,0);w(50,0);w(51,0);w(71,0);w(72,100);w(73,1);w(74,1);w(75,0);w(76,0);w(77,0);w(78,0);w(0,'ENDTAB');}
  w(0,'TABLE');w(2,'LTYPE');w(70,used.size);
  for(const n of used){const lt=getLT(n);const els=(lt&&lt.name===n&&lt.els||[]).filter(e=>e.k==='len');const tot=els.reduce((a,e)=>a+Math.abs(e.v),0);
    w(0,'LTYPE');w(2,encDxf(n));w(70,0);w(3,encDxf((lt&&lt.desc)||''));w(72,65);w(73,tot>0?els.length:0);w(40,nf(tot));if(tot>0)for(const e of els)w(49,nf(e.v));}
  w(0,'ENDTAB');
  const lys=[{name:'0',ci:7,lt:'CONTINUOUS',on:true},...st.layers.filter(l=>l.name!=='0')];
  w(0,'TABLE');w(2,'LAYER');w(70,lys.length);for(const L of lys){w(0,'LAYER');w(2,encDxf(L.name));w(70,0);w(62,L.on===false?-L.ci:L.ci);w(6,encDxf((L.lt||'CONTINUOUS').toUpperCase()));}w(0,'ENDTAB');
  w(0,'TABLE');w(2,'STYLE');w(70,1);w(0,'STYLE');w(2,'STANDARD');w(70,0);w(40,0);w(41,1);w(50,0);w(71,0);w(42,2.5);w(3,'txt');w(4,'chineset.shx');w(0,'ENDTAB');
  w(0,'ENDSEC');
  let BL=false;const lyN=e=>BL?'0':encDxf(e.ly||st.cur);// 同名圖塊的定義：內容放 0 層、顏色 BYBLOCK，跟著 INSERT 的圖層
  const head=(t,e)=>{w(0,t);w(8,lyN(e));if(BL)w(62,0);else if(e.ci!=null)w(62,e.ci);if(e.lt)w(6,encDxf(e.lt.toUpperCase()));};
  let OX=0,OY=0;const pt=(c,p)=>{w(c,nf(p[0]-OX));w(c+10,nf(p[1]-OY));w(c+20,0);};
  // 圖塊（og 一組）輸出成 BLOCK＋INSERT，CAD 打開還是一個圖塊；圖塊名稱用原本的名稱＋流水號，避免和底圖同名但內容不同
  const G=new Map();for(const e of ents)if(e.og){let l=G.get(e.og);if(!l)G.set(e.og,l=[]);l.push(e);}
  const blk=[],ins=[];let bn=0;const usedN=new Set();
  // 2026-11-23：從底圖複製的圖塊（有 gb＝原圖塊名稱、旋轉、比例、法向）匯出成同名圖塊的 INSERT，只換圖層；
  // BLOCK 定義用第一份複本反算回圖塊坐標（貼進原 DWG 時 CAD 會沿用原本的定義）
  const named=new Map();
  for(const[og,L]of G){const gE=L.find(e=>e.gb&&e.gb.n&&!/^\*/.test(e.gb.n)&&e.gi);
    if(gE){const gb=gE.gb,gi=gE.gi,ez=gb.ez<0?-1:1;if(!named.has(gb.n)){named.set(gb.n,1);usedN.add(gb.n);const F=blkInv(gb,gi);blk.push({nm:gb.n,ins:[0,0],L:L.map(e=>mapEnt(e,F)),ly:'0',bl:1});}
      ins.push({nm:gb.n,p:[ez*gi[0],gi[1]],gb,ly:gE.ly||st.cur});continue;}
    let ip=null;for(const e of L)if(e.gi){ip=e.gi;break;}
    if(!ip){let b=[1e18,1e18];for(const e of L){const r=entBox(e);if(r){b=[Math.min(b[0],r[0]),Math.min(b[1],r[1])];}}const e0=L[0];ip=b[0]<1e17?b:(e0.a||e0.o||e0.p||(e0.pts&&e0.pts[0])||[0,0]);}
    let base=String(L.find(e=>e.gn)?.gn||'CPY').replace(/[<>\/":;?*|=,`\s]/g,'_').slice(0,24);let nm;do{nm=`${base}_${++bn}`;}while(usedN.has(nm));usedN.add(nm);
    blk.push({nm,ins:ip,L,ly:L[0].ly||st.cur});ins.push({nm,p:ip,ly:L[0].ly||st.cur});}
  w(0,'SECTION');w(2,'BLOCKS');
  for(const B of blk){w(0,'BLOCK');w(8,'0');w(2,encDxf(B.nm));w(70,0);w(10,0);w(20,0);w(30,0);w(3,encDxf(B.nm));OX=B.ins[0];OY=B.ins[1];BL=!!B.bl;for(const e of B.L)wEnt(e);BL=false;OX=OY=0;w(0,'ENDBLK');w(8,'0');}
  w(0,'ENDSEC');
  w(0,'SECTION');w(2,'ENTITIES');
  for(const e of ents)if(!e.og&&isWide(e))wEnt(e);
  for(const I of ins){w(0,'INSERT');w(8,encDxf(I.ly));w(2,encDxf(I.nm));pt(10,I.p);
    if(I.gb){if(I.gb.sx!==1)w(41,nf(I.gb.sx));if(I.gb.sy!==1)w(42,nf(I.gb.sy));if(I.gb.r)w(50,nf(normA(deg(I.gb.r))));if(I.gb.ez<0){w(210,0);w(220,0);w(230,-1);}}}
  for(const e of ents)if(!e.og&&!isWide(e))wEnt(e);
  w(0,'ENDSEC');w(0,'EOF');
  return o.join('\r\n')+'\r\n';
  function wEnt(e){
    switch(e.t){
      case'line':head('LINE',e);pt(10,e.a);pt(11,e.b);break;
      case'dim':{const g=dimPrims(e);if(!g)break;for(const[p,q]of g.S){head('LINE',e);pt(10,p);pt(11,q);}
        head('TEXT',e);pt(10,g.tp);w(40,nf(g.h));w(1,g.txt);w(50,nf(normA(deg(g.ang))));w(7,'STANDARD');w(72,1);pt(11,g.tp);break;}
      case'pline':case'ink':head('POLYLINE',e);w(66,1);pt(10,[OX,OY]);w(70,(e.closed?1:0)|128);const pw=()=>{if(isWide(e)){w(40,nf(e.w));w(41,nf(e.w));}};pw();// 128＝線型連續產生（同 PLINEGEN＝1；2026-12-02 使用者：不然 CAD 每個頂點線型重新起頭）
        if(e.av)e.av.forEach((p,i)=>{w(0,'VERTEX');w(8,lyN(e));pt(10,p);pw();if(e.bu&&e.bu[i])w(42,nf(e.bu[i]));w(70,0);});
        else for(const p of e.pts){w(0,'VERTEX');w(8,lyN(e));pt(10,p);pw();w(70,0);}w(0,'SEQEND');w(8,lyN(e));break;
      case'circle':head('CIRCLE',e);pt(10,e.o);w(40,nf(e.r));break;
      case'arc':head('ARC',e);pt(10,e.o);w(40,nf(e.r));w(50,nf(normA(deg(e.a0))));w(51,nf(normA(deg(e.a1))));break;
      case'text':e.lines.forEach((ln,i)=>{head('TEXT',e);const off=(e.y0||0)+i*(e.ls||e.h*1.667),r=e.rot||0,p=[e.p[0]+Math.sin(r)*off,e.p[1]-Math.cos(r)*off];pt(10,p);w(40,nf(e.h));w(1,encDxf(ln));w(50,nf(normA(deg(r))));if(e.wf&&e.wf!==1)w(41,nf(e.wf));w(7,'STANDARD');if(e.ha){w(72,e.ha);pt(11,p);}});break;
      case'point':head('POINT',e);pt(10,e.p);break;
      case'fill':for(const r of e.rings){if(r.length===3||r.length===4){head('SOLID',e);pt(10,r[0]);pt(11,r[1]);pt(12,r[r.length-1]);pt(13,r.length===4?r[2]:r[2]);}
        else{head('POLYLINE',e);w(66,1);pt(10,[OX,OY]);w(70,1);for(const p of r){w(0,'VERTEX');w(8,lyN(e));pt(10,p);w(70,0);}w(0,'SEQEND');w(8,lyN(e));}}break;
    }
  }
}
function exportName(){if(blankName){const d=new Date(),z=n=>String(n).padStart(2,'0');return`${blankName}_${d.getFullYear()}${z(d.getMonth()+1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}.dxf`;}const base=impName?impName.replace(/\.[^.]+$/,''):'補繪';const d=new Date(),z=n=>String(n).padStart(2,'0');return`${base}_補繪_${d.getFullYear()}${z(d.getMonth()+1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}.dxf`;}
async function exportDXF(share){
  if(!st.ents.length){toast('這張圖上你還沒畫東西');return;}
  const txt=buildDXF(),name=exportName(),bytes=new TextEncoder().encode(txt),data=b64(bytes);const P=NP();
  try{
    if(!share&&P.SupportFolder&&P.SupportFolder.saveAs){await P.SupportFolder.saveAs({name,data,mime:'application/dxf'});toast('已存檔：'+name);return;}
    if(P.Filesystem&&P.Share){const r=await P.Filesystem.writeFile({path:name,data,directory:'CACHE'});await P.Share.share({title:name,files:[r.uri],dialogTitle:'分享 DXF'});return;}
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:'application/dxf'}));a.download=name;document.body.appendChild(a);a.click();a.remove();
    toast('已下載：'+name);
  }catch(err){if(!/cancel/i.test(err.message||''))toast('匯出失敗：'+(err.message||err),4000);}
}

/* ---------- 依圖幅匯出（2026-11-23）：選整幅或分圖幅（-1 左下、-2 左上、-3 右上、-4 右下），每幅一個 DXF；兩幅以上包 ZIP ---------- */
let efQuad=localStorage.getItem('efQuad')==='1',efPick=false,efFor='';const efSel=new Map();// key `${id}|${q}` → {id,num,q}
function efLoad(){if(efFor===impName)return;efFor=impName;efSel.clear();try{for(const x of JSON.parse(localStorage.getItem('efSel:'+impName)||'[]'))efSel.set(x.id+'|'+x.q,x);}catch(_){}}
function efSave(){try{localStorage.setItem('efSel:'+impName,JSON.stringify([...efSel.values()]));}catch(_){}efUpd();}
const efName=x=>(x.num||x.id)+(x.q?'-'+x.q:'');
function efBox(x){const f=sheetFrames().find(f=>f.id===x.id);if(!f)return null;const[x0,y0,x1,y1]=f.b,xm=(x0+x1)/2,ym=(y0+y1)/2;
  return x.q===1?[x0,y0,xm,ym]:x.q===2?[x0,ym,xm,y1]:x.q===3?[xm,ym,x1,y1]:x.q===4?[xm,y0,x1,ym]:f.b;}
function efUpd(){efLoad();$('efWhole').classList.toggle('on',!efQuad);$('efQuad').classList.toggle('on',efQuad);
  const L=[...efSel.values()].sort((a,b)=>efName(a).localeCompare(efName(b),'zh-Hant',{numeric:true}));
  $('efInfo').textContent=!imp.length?'還沒開底圖（沒有圖框的請用上面的「另存新檔」）':!sheetFrames().length?'這張圖沒有圖框圖層，請用上面的「另存新檔」':L.length?`${L.length} 幅：${L.map(efName).join('、')}`:'還沒選';
  $('efClear').disabled=!efSel.size;$('efSave').disabled=$('efShare').disabled=!efSel.size;}
const efQ=(f,w)=>{const xm=(f.b[0]+f.b[2])/2,ym=(f.b[1]+f.b[3])/2;return w[0]<xm?(w[1]<ym?1:2):(w[1]<ym?4:3);};
function efTap(w){const f=sheetAt(w);if(!f){toast('那裡不在任何圖框裡');return;}const q=efQuad?efQ(f,w):0,k=f.id+'|'+q;
  if(efSel.has(k))efSel.delete(k);else efSel.set(k,{id:f.id,num:f.num,q});efSave();efHint();schedule();}
function efHint(){setHint(`點圖框${efQuad?'裡的四分之一':'裡面'}選／取消（已選 ${efSel.size} 幅）`,true,{t:'完成',f:efEnd});}
function efEnd(){efPick=false;setHint(baseHintText(),false);schedule();openSheet('expFrSheet');efUpd();}
function drawEf(){if(!efPick)return;ctx.save();ctx.lineWidth=3;ctx.strokeStyle='#4fc3f7';ctx.font='bold 16px sans-serif';ctx.textAlign='center';
  if(efQuad){ctx.setLineDash([6,6]);ctx.lineWidth=1.5;for(const f of sheetFrames()){const a=toS([(f.b[0]+f.b[2])/2,f.b[3]]),b=toS([(f.b[0]+f.b[2])/2,f.b[1]]),c=toS([f.b[0],(f.b[1]+f.b[3])/2]),d=toS([f.b[2],(f.b[1]+f.b[3])/2]);
    ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.moveTo(c[0],c[1]);ctx.lineTo(d[0],d[1]);ctx.stroke();}ctx.setLineDash([]);ctx.lineWidth=3;}
  for(const x of efSel.values()){const b=efBox(x);if(!b)continue;const a=toS([b[0],b[3]]),c=toS([b[2],b[1]]);ctx.fillStyle='rgba(79,195,247,0.15)';ctx.fillRect(a[0],a[1],c[0]-a[0],c[1]-a[1]);ctx.strokeRect(a[0],a[1],c[0]-a[0],c[1]-a[1]);
    ctx.fillStyle='#4fc3f7';ctx.fillText(efName(x),(a[0]+c[0])/2,(a[1]+c[1])/2);}
  ctx.restore();}
// 碰到判斷：線段和矩形相交（含整段在裡面）
function segHitBox(ax,ay,bx,by,B){if(Math.max(ax,bx)<B[0]||Math.min(ax,bx)>B[2]||Math.max(ay,by)<B[1]||Math.min(ay,by)>B[3])return false;
  const ins=(x,y)=>x>=B[0]&&x<=B[2]&&y>=B[1]&&y<=B[3];if(ins(ax,ay)||ins(bx,by))return true;
  const cr=(x1,y1,x2,y2,x3,y3,x4,y4)=>{const d=(x2-x1)*(y4-y3)-(y2-y1)*(x4-x3);if(!d)return false;const t=((x3-x1)*(y4-y3)-(y3-y1)*(x4-x3))/d,u=((x3-x1)*(y2-y1)-(y3-y1)*(x2-x1))/d;return t>=0&&t<=1&&u>=0&&u<=1;};
  return cr(ax,ay,bx,by,B[0],B[1],B[2],B[1])||cr(ax,ay,bx,by,B[2],B[1],B[2],B[3])||cr(ax,ay,bx,by,B[2],B[3],B[0],B[3])||cr(ax,ay,bx,by,B[0],B[3],B[0],B[1]);}
function entHitBox(e,B){if(e.t==='text'||e.t==='point'){const p=e.p;return p[0]>=B[0]&&p[0]<=B[2]&&p[1]>=B[1]&&p[1]<=B[3];}
  const r=entBox(e);if(!r||r[2]<B[0]||r[0]>B[2]||r[3]<B[1]||r[1]>B[3])return false;
  if(e.t==='line')return segHitBox(e.a[0],e.a[1],e.b[0],e.b[1],B);
  if(e.t==='pline'||e.t==='ink'){const P=e.av||e.pts;for(let i=1;i<P.length;i++)if(segHitBox(P[i-1][0],P[i-1][1],P[i][0],P[i][1],B))return true;if(e.closed&&P.length>2&&segHitBox(P[P.length-1][0],P[P.length-1][1],P[0][0],P[0][1],B))return true;return P.length===1&&segHitBox(P[0][0],P[0][1],P[0][0],P[0][1],B);}
  if(e.t==='fill')return e.rings.some(R=>R.some((p,i)=>segHitBox(R[(i||R.length)-1][0],R[(i||R.length)-1][1],p[0],p[1],B)));
  return true;}// 圓、弧、標註：外框有碰到就算
function efEnts(B){const out=new Set(),grp=new Map();for(const e of st.ents)if(e.og){let l=grp.get(e.og);if(!l)grp.set(e.og,l=[]);l.push(e);}
  for(const e of st.ents){if(out.has(e))continue;if(!entHitBox(e,B))continue;if(e.og)for(const m of grp.get(e.og))out.add(m);else out.add(e);}// 圖塊整組
  return st.ents.filter(e=>out.has(e));}
// 不壓縮的 ZIP（store），檔名 UTF-8
function zipStore(files){const crcT=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;crcT[n]=c>>>0;}
  const crc=b=>{let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=crcT[(c^b[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0;};
  const te=new TextEncoder(),parts=[],cen=[];let off=0;const d=new Date(),dt=((d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1)),dd=(((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate());
  for(const f of files){const nm=te.encode(f.name),c=crc(f.data),n=f.data.length;const h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint16(10,dt,true);h.setUint16(12,dd,true);h.setUint32(14,c,true);h.setUint32(18,n,true);h.setUint32(22,n,true);h.setUint16(26,nm.length,true);h.setUint16(28,0,true);
    parts.push(new Uint8Array(h.buffer),nm,f.data);const C=new DataView(new ArrayBuffer(46));
    C.setUint32(0,0x02014b50,true);C.setUint16(4,20,true);C.setUint16(6,20,true);C.setUint16(8,0x0800,true);C.setUint16(10,0,true);C.setUint16(12,dt,true);C.setUint16(14,dd,true);C.setUint32(16,c,true);C.setUint32(20,n,true);C.setUint32(24,n,true);C.setUint16(28,nm.length,true);C.setUint32(42,off,true);
    cen.push(new Uint8Array(C.buffer),nm);off+=30+nm.length+n;}
  const cs=cen.reduce((a,b)=>a+b.length,0),E=new DataView(new ArrayBuffer(22));E.setUint32(0,0x06054b50,true);E.setUint16(8,files.length,true);E.setUint16(10,files.length,true);E.setUint32(12,cs,true);E.setUint32(16,off,true);
  const all=[...parts,...cen,new Uint8Array(E.buffer)],tot=all.reduce((a,b)=>a+b.length,0),z=new Uint8Array(tot);let p=0;for(const a of all){z.set(a,p);p+=a.length;}return z;}
async function efExport(share,only){efLoad();const L=(only||[...efSel.values()]).sort((a,b)=>efName(a).localeCompare(efName(b),'zh-Hant',{numeric:true}));if(!L.length)return;
  const te=new TextEncoder(),files=[],empty=[];for(const x of L){const B=efBox(x);if(!B){empty.push(efName(x));continue;}const E=efEnts(B);if(!E.length){empty.push(efName(x));continue;}files.push({name:efName(x)+'.dxf',data:te.encode(buildDXF(E)),n:E.length});}
  if(!files.length){toast('選的圖幅裡都沒有你畫的東西',3500);return;}
  const z=n=>String(n).padStart(2,'0'),d=new Date(),stamp=`${d.getFullYear()}${z(d.getMonth()+1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}`;
  let name,bytes,mime;if(files.length===1){name=files[0].name.replace(/\.dxf$/,`_${stamp}.dxf`);bytes=files[0].data;mime='application/dxf';}
  else{name=`圖幅匯出_${files.length}幅_${stamp}.zip`;bytes=zipStore(files.map(f=>({name:f.name,data:f.data})));mime='application/zip';}
  const msg=`${files.map(f=>f.name.replace('.dxf','')+`（${f.n}）`).join('、')}`+(empty.length?`；沒東西略過：${empty.join('、')}`:'');
  const data=b64(bytes),P=NP();
  try{if(!share&&P.SupportFolder&&P.SupportFolder.saveAs){await P.SupportFolder.saveAs({name,data,mime});toast('已存檔：'+name+'\n'+msg,5000);return;}
    if(P.Filesystem&&P.Share){const r=await P.Filesystem.writeFile({path:name,data,directory:'CACHE'});await P.Share.share({title:name,files:[r.uri],dialogTitle:'分享'});toast(msg,4000);return;}
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type:mime}));a.download=name;document.body.appendChild(a);a.click();a.remove();toast('已下載：'+name+'\n'+msg,5000);}
  catch(err){if(!/cancel/i.test(err.message||''))toast('匯出失敗：'+(err.message||err),4000);}}
$('expByFr').onclick=()=>{closeSheet('fileSheet');efFor='';efUpd();openSheet('expFrSheet');};
$('efWhole').onclick=()=>{efQuad=false;localStorage.setItem('efQuad','0');efUpd();};
$('efQuad').onclick=()=>{efQuad=true;localStorage.setItem('efQuad','1');efUpd();};
$('efPick').onclick=()=>{if(!sheetFrames().length){toast('這張圖沒有圖框圖層');return;}efLoad();closeSheet('expFrSheet');efPick=true;efHint();schedule();};
$('efClear').onclick=()=>{efLoad();efSel.clear();efSave();schedule();};
$('efGo').onclick=()=>{efLoad();const F=sheetFrames();if(!F.length){toast('這張圖沒有圖框圖層');return;}
  const want=$('efIn').value.split(/[\s,，、;；]+/).map(x=>x.trim()).filter(Boolean),miss=[];let add=0;
  for(const w of want){const m=w.match(/^(.+?)(?:[-－](\d))?$/),num=m[1],qq=m[2]?+m[2]:null;const f=F.find(f=>f.num===num);if(!f||(qq!=null&&(qq<1||qq>4))){miss.push(w);continue;}
    const qs=qq!=null?[qq]:efQuad?[1,2,3,4]:[0];for(const q of qs){const k=f.id+'|'+q;if(!efSel.has(k)){efSel.set(k,{id:f.id,num:f.num,q});add++;}}}
  efSave();$('efIn').value='';schedule();toast((miss.length?`找不到：${miss.join('、')}。`:'')+`加入 ${add} 幅，共 ${efSel.size} 幅`,2500);};
$('efSave').onclick=()=>efExport(false);$('efShare').onclick=()=>efExport(true);
$('expSave').onclick=()=>{closeSheet('fileSheet');exportDXF(false);};
$('expShare').onclick=()=>{closeSheet('fileSheet');exportDXF(true);};

/* ---------- 啟動 ---------- */
function loadAll(){
  lts=[{name:'CONTINUOUS',desc:'Solid line',els:[],total:0}];mergeLT(parseLin(BUILTIN));
  try{const o=JSON.parse(localStorage.getItem('simplecad.v2')||'null');
    if(o){st=Object.assign(st,o);{const m=o.osm||{};// 舊設定：插入點、節點原本跟著端點
      st.osm=Object.assign({},OSM_DEF,m.end===false&&!('ins'in m)?{ins:false,nod:false}:{},m);}}
    else{const v1=JSON.parse(localStorage.getItem('simplecad.v1')||'null');if(v1&&v1.st){if(v1.st.ents&&v1.st.ents.length)localStorage.setItem('simplecad.draw:(無底圖)',JSON.stringify(v1.st.ents.map(e=>Object.assign(e,{ly:e.ly||'補繪'}))));if(Array.isArray(v1.lts))mergeLT(v1.lts.filter(x=>x&&x.name&&Array.isArray(x.els)).map(finishLT));}}
    const sl=JSON.parse(localStorage.getItem('simplecad.lts')||'null');if(Array.isArray(sl))mergeLT(sl.filter(x=>x&&x.name&&Array.isArray(x.els)).map(finishLT));
  }catch(_){}
  applyHfs();
  if(!st.layers||!st.layers.length)st.layers=[{name:'補繪',ci:1,lt:'CONTINUOUS',on:true}];
  if(!st.layers.some(l=>l.name===st.cur))st.cur=st.layers[0].name;
  st.view=null;st.ents=[];// 你畫的東西等資料庫好了才讀（boot）
}
loadAll();
buildTabs();
window.addEventListener('resize',resize);try{new ResizeObserver(resize).observe($('wrap'));}catch(_){}
resize();setHint(baseHintText());updateUI();
(async()=>{
  await storeBoot();
  await loadShxStore();
  if(NP().SupportFolder&&localStorage.getItem('simplecad.supUri'))await scanSupport(false);
  // 舊版只存一個 'last'：搬進最近檔案清單
  const old=await idbFileGet('last');if(old&&old.bytes){await addRecent(old.name,new Uint8Array(old.bytes));await idbFile('last',null);}
  let om=null;try{om=JSON.parse(localStorage.getItem(OPENING)||'null');}catch(_){}
  let ex='';try{ex=NATIVE&&CadNative.lastExit?CadNative.lastExit():'';}catch(_){}// 上次 App 不正常結束（系統紀錄），只給一次
  if(om){openClear();try{localStorage.removeItem('simplecad.lastKey');}catch(_){}
    let stg='';if(!ex)try{stg=NATIVE&&CadNative.lastStage?CadNative.lastStage():'';}catch(_){}
    setTimeout(()=>alert(`上次開${om.name?'「'+om.name+'」':'檔案'}時 App 關掉了（可能是檔案太大），這次先不自動開它。${ex?'\n\n'+ex+'\n（可以截圖回報）':stg?'\n\n最後停在：'+stg+'\n（可以截圖回報）':''}\n\n可以從「最近開的檔」選別的檔案。`),300);}
  else if(ex){try{localStorage.removeItem('simplecad.lastKey');}catch(_){}// 用到一半關掉的：也先不自動開上次的檔，免得一開又關
    setTimeout(()=>alert(`上次 App 不正常關掉了，這次先不自動開上次的檔。\n\n${ex}\n（可以截圖回報）\n\n可以從「最近開的檔」再開。`),300);}
  else{const lk=localStorage.getItem('simplecad.lastKey');if(!(await cadIntent())&&lk)await openRecent(lk,true);}
  schedule();
})();
window.__cad={get cmd(){return cmd;},get cur(){return cur;},get st(){return st;},get imp(){return imp;},get lts(){return lts;},schedule,zoomFit,shxFiles:()=>shxFiles,buildDXF,tm2ll,set view(v){st.view=v;},get view(){return st.view;}};
document.querySelectorAll('#penW [data-w]').forEach(b=>b.onclick=()=>{st.inkW=+b.dataset.w;fillPenW();saveSettings();buildPenBar();});

/* ---------- 程式版本、網頁程式自動更新（只有 APK；Bench 網頁版本來就是讀網路上最新的） ---------- */
{let webInfo=null,webPend=null;
  const updVer=()=>{const el=$('verInfo');if(!el||!webInfo)return;
    let t=`網頁程式 ${webInfo.web}（${webInfo.src==='update'?'自動更新':'APK 內建'}）／APK ${webInfo.apk}`;
    const pend=webPend&&webPend.st==='ready'?webPend.ver:webInfo.pending;if(pend)t+=`。新版 ${pend} 已下載，下次開 App 生效`;
    const need=webPend&&webPend.st==='needApk'?webPend.ver:webInfo.needApk;if(need)t+=`。新版 ${need} 要重新安裝 APK`;
    el.textContent=t;$('verApply').style.display=pend?'':'none';};
  if(window.CadNative&&CadNative.webInfo){
    try{webInfo=JSON.parse(CadNative.webInfo());}catch(_){}
    $('verSec').style.display='';updVer();
    if(webInfo&&webInfo.justUpdated)setTimeout(()=>toast(`已自動更新到 ${webInfo.web}`,3000),1500);
    if(webInfo&&webInfo.rolledBack)setTimeout(()=>toast('新版網頁程式開不起來，已退回原本的版本',4000),1500);
    window.__webUpd=r=>{webPend=r;updVer();toast(r.st==='ready'?`新版 ${r.ver} 已下載，下次開 App 生效（設定裡可以馬上套用）`:`新版 ${r.ver} 要重新安裝 APK`,4000);};
    $('verCheck').onclick=async()=>{$('verInfo').textContent='檢查中…';let r=null;try{r=await CadCall('Web','check',{});}catch(e){r={st:'err',msg:String(e.message||e)};}
      if(r.st==='ready'||r.st==='needApk')webPend=r;updVer();toast(r.st==='err'?'檢查失敗：'+r.msg:r.msg,3000);};
    $('verApply').onclick=()=>{if(confirm('重新載入，換成新版網頁程式？'))CadCall('Web','apply',{});};
    $('verReset').onclick=()=>{if(confirm('還原成 APK 內建的網頁程式？（圖和設定不受影響）'))CadCall('Web','reset',{});};
    // 跑到這裡代表程式載入正常；3 秒後回報，沒回報的新版下次開 App 會退回
    setTimeout(()=>{try{CadNative.webOk&&CadNative.webOk();}catch(_){}},3000);}
}
