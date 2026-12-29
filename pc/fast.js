'use strict';
/* 電腦版大圖加速（2026-12-29：115-12-17 有 101 萬個物件，選圖幅要縮小看全圖，每次縮放、點選都卡）。
   換掉 app.js 的幾個函式，畫出來的結果一樣；手機版不載入。 */
{
/* 1. 縮小時：畫面上小於 2.5 像素的本來就不畫，但以前還是一百萬個逐一看過。先依大小分好幾層，縮小時只看夠大的 */
const LV=[4,8,16,32,64,128];let lv={imp:null,L:[]};
function levels(){if(lv.imp===imp)return lv.L;const L=LV.map(()=>[]);for(const e of imp){const b=e.bb;let d=Infinity;if(e.t!=='point'&&b)d=Math.max(b[2]-b[0],b[3]-b[1]);if(!(d>=LV[0]))continue;for(let i=0;i<LV.length&&d>=LV[i];i++)L[i].push(e);}lv={imp,L};return L;}
const sb0=startBaseJob;startBaseJob=function(){const tiny=2.5/st.view.s;if(imp.length<30000||tiny<LV[0]||!grid){sb0();return;}
  const L=levels();let i=0;while(i+1<LV.length&&LV[i+1]<=tiny)i++;
  const[mx,my]=baseMargin();if(!baseBack||baseBack.mx!==mx||baseBack.my!==my||baseBack.c.width!==Math.round((W+2*mx)*DPR))baseBack=newBaseCanvas();
  const B=baseBack;B.ctx.setTransform(1,0,0,1,0,0);B.ctx.clearRect(0,0,B.c.width,B.c.height);const a=toW([-mx,H+my]),b=toW([W+mx,-my]),m=40/st.view.s,X0=a[0]-m,Y0=a[1]-m,X1=b[0]+m,Y1=b[1]+m;
  const list=L[i].filter(e=>{const q=e.bb;if(q&&(q[2]<X0||q[0]>X1||q[3]<Y0||q[1]>Y1))return false;return shown(e)&&!e.nt&&!(e.t!=='point'&&q&&q[2]-q[0]<tiny&&q[3]-q[1]<tiny);});
  baseJob={list,i:0,view:{...st.view},key:baseKey()};};
/* 2. 方格線、分幅線單獨畫，不再跟底圖綁在一起：選一幅就整張底圖重畫一次的問題 */
const gw0=drawGridWeb;drawGridWeb=function(){};const db0=drawBase;drawBase=function(){if(gridSegs.length)gw0();db0();};
baseKey=function(){return[cv.width,cv.height,st.bg,st.ltscale,hidSig,lyColSig,imp.length,Object.keys(shxFiles).length,lts.length,impEpoch].join(';');};
/* 3. 全圖：範圍算一次記著（換圖、開關圖層才重算） */
let zc={};const zf0=zoomFit;zoomFit=function(){if(nativeOn||imp.length<30000){zf0();return;}
  if(zc.imp!==imp||zc.sig!==hidSig){const E=imp.filter(e=>shown(e)&&e.bb&&e.bb.every(isFinite));if(!E.length){zf0();return;}const k=Math.max(1,Math.floor(E.length/20000)),sx=[],sy=[];for(let i=0;i<E.length;i+=k){const b=E[i].bb;sx.push((b[0]+b[2])/2);sy.push((b[1]+b[3])/2);}
    sx.sort((a,b)=>a-b);sy.sort((a,b)=>a-b);const q=(a,f)=>a[Math.floor(f*(a.length-1))],x0=q(sx,.1),x1=q(sx,.9),y0=q(sy,.1),y1=q(sy,.9),sp=Math.max(x1-x0,y1-y0,1e-6)*2,b=[Infinity,Infinity,-Infinity,-Infinity];
    for(const e of E){const r=e.bb,cx=(r[0]+r[2])/2,cy=(r[1]+r[3])/2;if(cx<x0-sp||cx>x1+sp||cy<y0-sp||cy>y1+sp)continue;if(r[0]<b[0])b[0]=r[0];if(r[1]<b[1])b[1]=r[1];if(r[2]>b[2])b[2]=r[2];if(r[3]>b[3])b[3]=r[3];}zc={imp,sig:hidSig,b};}
  const b=zc.b.slice(),dw=b[2]-b[0],dh=b[3]-b[1];for(const e of st.ents){const r=e.bb||entBox(e);if(!r.every(isFinite)||r[0]<zc.b[0]-dw||r[2]>zc.b[2]+dw||r[1]<zc.b[1]-dh||r[3]>zc.b[3]+dh)continue;b[0]=Math.min(b[0],r[0]);b[1]=Math.min(b[1],r[1]);b[2]=Math.max(b[2],r[2]);b[3]=Math.max(b[3],r[3]);}
  const s=clampS(Math.min(W/Math.max(b[2]-b[0],1e-6),H/Math.max(b[3]-b[1],1e-6))*.9);st.view={s,ox:W/2-(b[0]+b[2])/2*s,oy:H/2+(b[1]+b[3])/2*s};schedule();saveSettings();};
/* 4. 鎖點：縮小時游標旁邊可能有幾千條線，交點要兩兩算（量到卡 36 秒）。太多就把抓的範圍縮小，還是太多就不鎖（那個比例本來就看不出鎖到哪） */
const fs0=findSnap,MAXSEG=300;findSnap=function(w,tol,base){let t=tol;for(let k=0;k<5;k++){let n=0;for(const e of queryImp(w[0]-t,w[1]-t,w[0]+t,w[1]+t)){if(!pickable(e)||e.t==='fill')continue;
        if(e.t==='pline'&&e.pts.length>8){const P=e.pts;for(let i=1;i<P.length&&n<=MAXSEG;i++){const a=P[i-1],b=P[i];if(Math.min(a[0],b[0])<=w[0]+t&&Math.max(a[0],b[0])>=w[0]-t&&Math.min(a[1],b[1])<=w[1]+t&&Math.max(a[1],b[1])>=w[1]-t)n++;}}else n+=e.pts?e.pts.length:1;if(n>MAXSEG)break;}
      if(n<=MAXSEG)return fs0(w,t,base);t/=2;}return null;};
}
