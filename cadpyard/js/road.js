'use strict';
/* ---------- 用門牌把路名顯示在路上（使用者 2026-12-29）；電腦版、手機版共用 ----------
 * 門牌點在房子上，不在路上。做法：把房屋、圍牆、路邊線畫進 0.5m 格網（沒畫到的地方＝空的），
 * 從門牌往兩側找「順著路方向通得遠」的空帶，空帶中間就是路中間；同一條路（路＋段＋巷＋弄）的門牌互相投票，
 * 分數高的先放，後巷、別條路已經佔的不放。只是顯示，不存檔、不進成果、不進 DXF。
 * 權重（RN 的 f～lr）是拿 115-11-16 圖上的路名文字當答案調的，再用 115-12-17 驗證：tools/road_eval.js。改了要重跑。 */
const RN={C:.5,T:256,RAY:45,OFF:32,f:2.1,al:.1,md:4.5,both:1.1,h:.5,w3:.5,lw:-1.1,c:-.5,vk:.87,cap:2.2,min:4,pr:2.9,ps:.6,lr:.95,maxMd:14,oneMd:14,gap:35,side:30,other:18,ext:4.5,exD:60,lo:.8,loMd:17,loW:3,loF:30};
/** 格網：segs＝[x0,y0,x1,y1,…]，kind 1＝一般障礙、2＝路邊線（人行道線）。稀疏分塊，只有畫到線的塊才佔記憶體 */
function rnGrid(){const M=new Map(),T=RN.T,C=RN.C;let lk=NaN,lt=null;
  const tile=(i,j,mk)=>{const k=Math.floor(i/T)*1e6+Math.floor(j/T);if(k===lk&&(lt||!mk))return lt;lk=k;lt=M.get(k)||null;if(!lt&&mk)M.set(k,lt=new Uint8Array(T*T/4));return lt;};
  const set=(i,j,v)=>{const t=tile(i,j,true),n=(((i%T)+T)%T)*T+(((j%T)+T)%T);t[n>>2]|=v<<(n&3)*2;};// 一格 2 位元（全圖約 115MB，原本 460MB）
  return{M,line(x0,y0,x1,y1,v){const L=Math.max(Math.abs(x1-x0),Math.abs(y1-y0)),n=Math.ceil(L/C*1.5)+1;if(!(L<5000))return;for(let k=0;k<=n;k++){set(Math.floor((x0+(x1-x0)*k/n)/C),Math.floor((y0+(y1-y0)*k/n)/C),v);}},
    /** 封閉的房屋整塊填滿（使用者 2026-12-29：3538 板南路寫到大房子裡面，裡面沒有線被當成路）。P＝[x,y,x,y,…]，頭尾沒接上不填 */
    fill(P){const n=P.length;if(n<8||Math.hypot(P[0]-P[n-2],P[1]-P[n-1])>.05)return false;let y0=Infinity,y1=-Infinity;for(let i=1;i<n;i+=2){if(P[i]<y0)y0=P[i];if(P[i]>y1)y1=P[i];}if(!(y1-y0<1000))return false;
      for(let j=Math.floor(y0/C);j<=Math.floor(y1/C);j++){const y=(j+.5)*C,X=[];for(let i=2;i<n;i+=2){const a=P[i-1],b=P[i+1];if((a>y)!==(b>y))X.push(P[i-2]+(P[i]-P[i-2])*(y-a)/(b-a));}
        X.sort((a,b)=>a-b);for(let k=0;k+1<X.length;k+=2)for(let i=Math.ceil(X[k]/C-.5);(i+.5)*C<=X[k+1];i++)set(i,j,1);}return true;},
    /** 樓層註記（1R、3B…）旁邊 1.5m 一定是房子：房屋線沒封閉的也擋得住 */
    spot(x,y){for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++)if(a*a+b*b<=9)set(Math.floor(x/C)+a,Math.floor(y/C)+b,1);},
    at(x,y){const i=Math.floor(x/C),j=Math.floor(y/C),t=tile(i,j,false);if(!t)return 0;const n=(((i%T)+T)%T)*T+(((j%T)+T)%T);return t[n>>2]>>(n&3)*2&3;},
    /** 從一點沿方向走到碰到線為止：回傳走了幾公尺；hit＝碰到的是什麼 */
    ray(x,y,ux,uy,max){for(let s=0;s<=max;s+=C){const v=this.at(x+ux*s,y+uy*s);if(v){this.hit=v;return s;}}this.hit=0;return max;}};}
/** 一條空帶：過 (x,y)、方向 a。回傳中間點、寬、兩側碰到的東西、通多遠；角度左右試幾度，取通得最遠的 */
function rnBand(G,x,y,a){let best=null;const R=RN.RAY;
  for(const da of[0,-3,3,-6,6,-10,10]){const b=a+da*Math.PI/180,ux=Math.cos(b),uy=Math.sin(b);
    let cx=x,cy=y,w=0,h=0;for(let k=0;k<2;k++){const l=G.ray(cx,cy,-uy,ux,30),hl=G.hit,r=G.ray(cx,cy,uy,-ux,30),hr=G.hit;w=l+r;h=(hl&2?1:0)+(hr&2?1:0);if(l>=30||r>=30)h-=2;const s=(l-r)/2;cx+=-uy*s;cy+=ux*s;}
    // 中間和兩側（四分之一寬）三條都要通
    let f=0;const q=Math.min(w/4,2);for(const s of[-q,0,q])f+=G.ray(cx-uy*s,cy+ux*s,ux,uy,R)+G.ray(cx-uy*s,cy+ux*s,-ux,-uy,R);f=f/3-Math.abs(da)*.15;
    if(!best||f>best.f)best={x:cx,y:cy,a:b,w,h,f};}
  return best;}
const rnMod=a=>{a%=Math.PI;return a<0?a+Math.PI:a;},rnDa=(a,b)=>{const d=Math.abs(rnMod(a)-rnMod(b));return Math.min(d,Math.PI-d);};
/** 門牌點附近的主要方向（房屋、路邊線的走向，長的算多），回傳互相垂直的兩個 */
function rnDirs(S,x,y){const h=new Float64Array(36);const C=20,i=Math.floor(x/C),j=Math.floor(y/C);
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=S.get((i+a)*1e6+j+b);if(l)for(let k=0;k<36;k++)h[k]+=l[k];}
  let bk=0,bv=-1;for(let k=0;k<18;k++){const g=q=>h[(q+36)%36],v=g(k)*2+g(k-1)+g(k+1)+g(k+18)*2+g(k+17)+g(k+19);if(v>bv){bv=v;bk=k;}}
  return bv>0?[(bk+.5)*5*Math.PI/180,(bk+18.5)*5*Math.PI/180]:[];}
/** 線段方向統計（20m 一格、5 度一級） */
function rnDirAdd(S,x0,y0,x1,y1){const L=Math.hypot(x1-x0,y1-y0);if(L<1.5)return;const k=Math.min(35,Math.floor(rnMod(Math.atan2(y1-y0,x1-x0))*180/Math.PI/5)),n=Math.ceil(L/20);
  for(let q=0;q<n;q++){const t=(q+.5)/n,g=Math.floor((x0+(x1-x0)*t)/20)*1e6+Math.floor((y0+(y1-y0)*t)/20);let h=S.get(g);if(!h)S.set(g,h=new Float32Array(36));h[k]+=L/n;}}
/** 空帶分數：通得遠、門牌離它近、兩側都有門牌、碰到的是路邊線；大路不選窄帶（那是人行道） */
function rnScore(b,N,al,d){const ux=Math.cos(b.a),uy=Math.sin(b.a);let l=0,r=0,sd=0,sn=0;
  for(const q of N){const dx=q[0]-b.x,dy=q[1]-b.y,t=dx*ux+dy*uy,s=-dx*uy+dy*ux;if(Math.abs(t)>40)continue;const g=Math.abs(s)-b.w/2;sn++;sd+=Math.min(25,Math.abs(g));if(g<22){if(s>0)l++;else r++;}}
  const main=d.ln===undefined;b.both=Math.min(l,r)/Math.max(1,l+r);b.md=sn?sd/sn:25;
  b.s=RN.f*b.f/45+RN.al*al-b.md/RN.md+b.both*RN.both+b.h*RN.h-(b.w<3?RN.w3:b.w<4.5?RN.w3/4:0)+(RN.lw+(main?RN.lr:0))*Math.log(b.w/6)-RN.c
    -(main&&b.w<6.5?(/(路|大道)$/.test(d.rd)?RN.pr:RN.ps)*(b.w<5?1:.5):0);return b;}
/** 一條路（同名門牌）→ 候選位置。g＝{n 全名,d 拆開的名稱,P:[[x,y],…]}；45m 內的門牌串成一串，一串一串投票 */
function rnRoad(G,S,g){const P=g.P,all=[],seen=new Uint8Array(P.length),C=45,H=new Map();
  P.forEach((p,i)=>{const k=Math.floor(p[0]/C)*1e6+Math.floor(p[1]/C);let l=H.get(k);if(!l)H.set(k,l=[]);l.push(i);});
  const near=(x,y,r,fn)=>{for(let i=Math.floor((x-r)/C);i<=Math.floor((x+r)/C);i++)for(let j=Math.floor((y-r)/C);j<=Math.floor((y+r)/C);j++)for(const k of H.get(i*1e6+j)||[])if(Math.hypot(P[k][0]-x,P[k][1]-y)<=r)fn(k);};
  for(let i0=0;i0<P.length;i0++){if(seen[i0])continue;const Q=[i0];seen[i0]=1;for(let q=0;q<Q.length;q++)near(P[Q[q]][0],P[Q[q]][1],C,k=>{if(!seen[k]){seen[k]=1;Q.push(k);}});
    const hs=[],used=[];for(const k of Q){const p=P[k];if(used.some(u=>Math.abs(u[0]-p[0])<7&&Math.abs(u[1]-p[1])<7))continue;used.push(p);// 太密的門牌不用每個都算
      const N=[];near(p[0],p[1],40,m=>N.push(P[m]));
      let sx=0,sy=0;for(const q of N){sx+=q[0];sy+=q[1];}sx/=N.length;sy/=N.length;let xx=0,yy=0,xy=0;for(const q of N){const a=q[0]-sx,b=q[1]-sy;xx+=a*a;yy+=b*b;xy+=a*b;}// 門牌排成的方向
      const pa=.5*Math.atan2(2*xy,xx-yy),tr=xx+yy,df=Math.sqrt((xx-yy)**2+4*xy*xy),el=tr>0?df/tr:0,ext=Math.sqrt((tr+df)/2/N.length);
      for(const a of rnDirs(S,p[0],p[1])){const ux=Math.cos(a),uy=Math.sin(a),al=el>.3&&ext>4?Math.cos(2*rnDa(a,pa))*el:0;if(al<-.6)continue;// 跟門牌排列的方向垂直
        let r0=null;const flush=d1=>{if(r0===null)return;const dm=(r0+d1)/2,b=rnBand(G,p[0]-uy*dm,p[1]+ux*dm,a);r0=null;if(b.w<2||b.w>58||b.f<18)return;hs.push(rnScore(b,N,al,g.d));};
        for(let d=-RN.OFF;d<=RN.OFF+1;d+=1){const x=p[0]-uy*d,y=p[1]+ux*d,ok=d<=RN.OFF&&!G.at(x,y)&&G.ray(x,y,ux,uy,20)+G.ray(x,y,-ux,-uy,20)>=22;if(ok){if(r0===null)r0=d;}else flush(d-1);}}}
    for(const h of hs){let v=0,c=0;for(const q of hs){if(q===h)continue;const dx=q.x-h.x,dy=q.y-h.y;if(Math.abs(dx)>60||Math.abs(dy)>60)continue;const ds=Math.hypot(dx,dy);if(ds>60||rnDa(q.a,h.a)>.3)continue;
        if(Math.abs(-Math.sin(h.a)*dx+Math.cos(h.a)*dy)<2.5+ds*.06){v+=Math.max(0,q.s)*(1-ds/90);if(++c>=60)break;}}
      h.v=h.s+Math.min(RN.vk*v,RN.cap);h.g=g;h.c=hs;h.ok=h.v>=RN.min&&h.md<=RN.maxMd&&(h.both>.1||h.md<=RN.oneMd);/* 大路只有一側有門牌、又離得遠：窄的多半是廠房旁邊的通道 */const thin=h.w<10&&h.md>10.5&&h.both<=.1&&h.g.d.ln===undefined&&/(路|大道)$/.test(h.g.d.rd);if(thin)h.ok=false;if(h.ok||!thin&&h.v>=RN.lo&&h.md<=RN.loMd&&h.w>=RN.loW&&h.f>=RN.loF)all.push(h);}}
  return all;}
/** 全部的路一起定案：分數高的先放。同一條路隔 35m 一個；同名但並排的（後巷）、同一條空帶上別條路已經佔的，不放。
 *  G 有給：再從放好的沿著路往兩頭接（大廠房的門牌離路太遠，自己推不出來，例：3538 板南路西段），60m 內還有同名門牌才接 */
function rnPick(list,G){const C=40,H=new Map(),out=[];list=list.slice().sort((a,b)=>b.v-a.v);
  const free=h=>{const i=Math.floor(h.x/C),j=Math.floor(h.y/C),ux=Math.cos(h.a),uy=Math.sin(h.a);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const q of H.get((i+a)*1e6+j+b)||[]){const dx=q.x-h.x,dy=q.y-h.y,ds=Math.hypot(dx,dy),al=Math.abs(dx*ux+dy*uy),of=Math.abs(-dx*uy+dy*ux),pr=rnDa(q.a,h.a)<.35;
      if(q.g===h.g){if(ds<RN.gap||pr&&al<RN.side&&of>3&&of<40)return false;}
      else if(pr&&al<RN.other&&of<Math.max(2,Math.min(q.w,h.w)/2))return false;}
    return true;};
  const add=h=>{const k=Math.floor(h.x/C)*1e6+Math.floor(h.y/C);let l=H.get(k);if(!l)H.set(k,l=[]);l.push(h);out.push(h);};
  for(const h of list)if(h.ok&&free(h))add(h);
  if(G)for(const h of out.slice()){if(h.w<6||h.v<RN.ext||h.g.d.ln!==undefined)continue;const P=h.g.P;for(const sg of[1,-1]){let c=h,a=sg>0?h.a:h.a+Math.PI;
      for(let k=0,m=1;k<14;k++){const x=c.x,y=c.y,ux=Math.cos(a),uy=Math.sin(a),D=36*m;if(G.ray(x,y,ux,uy,D+1)<D+1)break;const b=rnBand(G,x+ux*D,y+uy*D,a);
        if(b.w>h.w*1.6){if(++m>3)break;continue;}// 路口：旁邊是空的、變很寬，直直過去再接（最多跨兩格）
        if(b.f<22||b.w<h.w*.6||rnDa(b.a,a)>.2||Math.abs(-(b.x-x)*uy+(b.y-y)*ux)>5+3*(m-1))break;
        if(Math.cos(b.a-a)<0)b.a+=Math.PI;b.g=h.g;b.v=RN.min;b.md=0;b.ex=1;if(!P.some(q=>Math.hypot(q[0]-b.x,q[1]-b.y)<RN.exD))break;
        if(!free(b))break;add(b);c=b;a=b.a;m=1;}}}
  // 補一次：整串門牌一個路名都沒放到的（短巷、門牌少，分數差一點），門檻放低，每串只放一個（使用者 2026-12-29：員山路387巷、381巷、359巷1弄、新生街233巷沒顯示）
  if(G){const got=new Set(out.map(h=>h.c));for(const h of list)if(!h.ok&&!got.has(h.c)&&free(h)){h.lo=1;got.add(h.c);add(h);}}
  // 夾在別條路中間的拿掉：同一條空帶上，前後 60m 內都是另一條路的名字，自己前後都沒有（使用者 2026-12-29：中原街中間冒出立業路）
  return out.filter(h=>{const ux=Math.cos(h.a),uy=Math.sin(h.a),i=Math.floor(h.x/C),j=Math.floor(h.y/C),M=new Map();for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)for(const q of H.get((i+a)*1e6+j+b)||[]){if(q===h)continue;const dx=q.x-h.x,dy=q.y-h.y,t=dx*ux+dy*uy;
      if(Math.abs(t)>60||Math.abs(-dx*uy+dy*ux)>Math.max(3,Math.min(q.w,h.w)/2)||rnDa(q.a,h.a)>.35)continue;M.set(q.g,(M.get(q.g)||0)|(t>0?1:2));}
    if(M.has(h.g))return true;for(const v of M.values())if(v===3)return false;return true;});}
/** 從 (x,y) 沿著路往方向 a 走，每步 6m、隨時修正到路中間；路口（變很寬）直直過去，最多 48m。回傳 [[x,y,寬],…] */
function rnTrace(G,x,y,a,w0,max){const O=[[x,y,w0]],st=6;let wide=0,w=w0;for(let L=0;L<max;L+=st){const ux=Math.cos(a),uy=Math.sin(a);if(G.ray(x,y,ux,uy,st)<st)break;x+=ux*st;y+=uy*st;
    const b=rnBand(G,x,y,a),off=-(b.x-x)*uy+(b.y-y)*ux,ok=b.h>=0/* 兩側 30m 內都碰得到線，不然是空白的圖幅 */&&b.w<w*1.6+1&&b.w>w*.45&&Math.abs(off)<Math.max(3,w*.4)&&b.f>8;
    if(ok){let d=b.a-a;d-=2*Math.PI*Math.round(d/2/Math.PI);x+=-uy*off*.6;y+=ux*off*.6;a+=Math.max(-.15,Math.min(.15,d))*.6;w=w*.7+b.w*.3;wide=0;}else if((wide+=st)>48)break;O.push([x,y,b.w]);}
  if(wide)O.length=Math.max(1,O.length-Math.round(wide/st));return O;}
/** 接邊：同一條路跨過圖框，一幅有寫路名、另一幅整幅都沒寫（使用者 2026-12-29 錦和路、12-31 連城路174巷）。
 *  T＝路名文字 [{x,y,a 走向,nm,tk}]（字的中間），FB＝圖幅 [[x0,y0,x1,y1],…]，keep(x,y)＝框上的點要不要。
 *  另一幅裡的路要走得到 minL 以上（只切到一個角的不報；174巷 36m）；走到圖框以前或過去以後，路上寫的是別的路名（走到別條路、路在這裡換名字）也不報 */
const RNE={max:260,minL:30};
function rnEdge(G,T,FB,keep){const inB=(b,x,y)=>x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3],at=(x,y)=>FB.findIndex(b=>inB(b,x,y)),R=[],done=new Set(),by=FB.map(()=>[]);
  for(const t of T){t.f=at(t.x,t.y);if(t.f>=0)by[t.f].push(t);}
  for(const t of T){if(t.f<0)continue;const A=FB[t.f];if(Math.min(t.x-A[0],A[2]-t.x,t.y-A[1],A[3]-t.y)>RNE.max)continue;const b0=rnBand(G,t.x,t.y,t.a);if(b0.w<2||b0.w>58||b0.h<0||b0.f<12||!inB(A,b0.x,b0.y)||Math.hypot(b0.x-t.x,b0.y-t.y)>Math.max(4,b0.w*.6))continue;
    for(const sg of[0,Math.PI]){const P=rnTrace(G,b0.x,b0.y,b0.a+sg,b0.w,RNE.max+RNE.minL);let i=1;while(i<P.length&&inB(A,P[i][0],P[i][1]))i++;if(i>=P.length)continue;
      const p=P[i-1],q=P[i],f=at(q[0],q[1]);if(f<0||f===t.f)continue;const B=FB[f];
      let k=1;for(const[c,v0,v1]of[[A[0],p[0],q[0]],[A[2],p[0],q[0]],[A[1],p[1],q[1]],[A[3],p[1],q[1]]])if(v0!==v1&&(v0-c)*(v1-c)<=0)k=Math.min(k,(c-v0)/((v1-v0)||1));const x=p[0]+(q[0]-p[0])*k,y=p[1]+(q[1]-p[1])*k;
      if(keep&&!keep(x,y))continue;let j=i;while(j<P.length&&inB(B,P[j][0],P[j][1]))j++;const len=(j-i)*6;if(len<RNE.minL)continue;
      const id=t.nm+'|'+f+'|'+Math.round(x/60)+'|'+Math.round(y/60);if(done.has(id))continue;
      if(by[f].some(o=>o.nm===t.nm||rnSame(o.tk,t.tk)||rnSame(t.tk,o.tk)))continue;
      // 路上（順著路的方向）寫著別的路名；橫過去的路名不算
      const same=o=>o.nm===t.nm||rnSame(o.tk,t.tk)||rnSame(t.tk,o.tk),on=(o,m,n)=>{for(let k=m;k<n;k++){const c=P[k],e=P[k+1<P.length?k+1:k-1];if(Math.hypot(c[0]-o.x,c[1]-o.y)<Math.max(5,c[2]/2+2)&&rnDa(Math.atan2(e[1]-c[1],e[0]-c[0]),o.a)<.4)return true;}return false;};
      if(by[f].some(o=>on(o,i,j))||by[t.f].some(o=>o!==t&&!same(o)&&on(o,0,i)))continue;
      done.add(id);R.push({x,y,nm:t.nm,from:t.f,to:f,len,path:P.slice(0,j)});}}
  return R;}
/** 圖層要不要畫進格網：0 不要、1 擋住（房屋、圍牆…）、3 路邊線。高架、橋、捷運、箱涵、分隔島、增建（二樓懸出來的）不擋路 */
function rnRole(n){if(/TXT|註記/i.test(n))return 0;if(/分棟|分戶/.test(n))return 1;const r=areaRole(n);
  if(!r||!r.b||r.b&(AR_ELEV|AR_ADD|AR_DITCH)||r.gate||r.tower||/分隔島|行人陸橋|地下道|捷運|管涵|箱涵|停車場|橋|鐵路|隧道|自行車|電塔|門$/.test(n))return 0;
  return r.b&(AR_ROAD|AR_WALK)||/市區道路|省道|縣道|鄉道/.test(n)?3:1;}
/** 房屋圖層（封閉的要填滿）；樓層註記的文字 */
const rnHouse=n=>{const r=areaRole(n);return!!(r&&r.b&(AR_HOUSE|AR_TEMP));},rnFloor=e=>e.t==='text'&&!!e.p&&/^a?931/.test(e.ly)&&/^\d+[A-Za-z]/.test((e.lines||[]).join('').trim());
/** 門牌一筆 → 路名（路＋段＋巷＋弄）；地名門牌（street 空的：加投、白雞…）不是路名，回傳 null */
function rnName(st,la,al){if(!st)return null;const l=addrLn(la.replace(/巷$/,'')),a=al.replace(/弄$/,''),t=addrTok(st);
  return{n:st+(la?/巷$/.test(la)?la:la+'巷':'')+(a?a+'弄':''),d:{rd:t.rd,sec:t.sec,ln:l||undefined,al:a||undefined}};}
const rnDeep=d=>d.al!==undefined?'al':d.ln!==undefined?'ln':'rd';
const rnSame=(l,d)=>{const k=rnDeep(d);return rnDeep(l)===k&&l[k]===d[k]&&addrFit(l,d);};// 圖上寫「172巷」也算「中山路172巷」

/* ---------- 接到畫面 ---------- */
let roadShow=localStorage.getItem('roadShow')==='1',roadSet=null,roadJob=null,roadGrid=null;
/** 底圖的線 → 格網（換圖才重做）。手機 App 從原生拿線，跟區域檢查同一個介面 */
function roadGridGet(box){const id=nativeOn?impLayers:imp;if(roadGrid&&roadGrid.id===id)return roadGrid;/* box＝只要這幾塊（接邊檢查選了圖幅），不留著 */const out=!box?()=>false:(x0,y0,x1,y1)=>!box.some(b=>x1>=b[0]&&x0<=b[2]&&y1>=b[1]&&y0<=b[3]);const G=rnGrid(),S=new Map(),R=new Map(),HS=new Set();
  for(const l of impLayers){const k=rnRole(l.name);if(k)R.set(l.name,k);if(k&&rnHouse(l.name))HS.add(l.name);}
  const seg=(x0,y0,x1,y1,k)=>{if(box&&out(Math.min(x0,x1),Math.min(y0,y1),Math.max(x0,x1),Math.max(y0,y1)))return;G.line(x0,y0,x1,y1,k);rnDirAdd(S,x0,y0,x1,y1);};
  if(nativeOn){const D=JSON.parse(CadNative.areaData(JSON.stringify({b:[...R.keys()],p:[],l:[],g:[]}))||'null');if(!D||D.err)throw new Error(D?D.err:'讀不到底圖的線');
    for(const a of D.s){const k=R.get(D.L[a[0]]);if(k&&HS.has(D.L[a[0]])){const P=a.slice(1);for(let i=0;i<P.length;i+=2){P[i]+=D.ox;P[i+1]+=D.oy;}if(!out(P[0]-200,P[1]-200,P[0]+200,P[1]+200))G.fill(P);}if(k)for(let i=3;i+1<a.length;i+=2)seg(a[i-2]+D.ox,a[i-1]+D.oy,a[i]+D.ox,a[i+1]+D.oy,k);}}
  else for(const e of imp){if(e.g||e.t==='text'||e.t==='point'||e.t==='fill')continue;const k=R.get(e.ly);if(k)for(const P of entPolys(e)){if(HS.has(e.ly)&&P.length&&!out(P[0][0]-200,P[0][1]-200,P[0][0]+200,P[0][1]+200))G.fill(P.flat());for(let i=1;i<P.length;i++)seg(P[i-1][0],P[i-1][1],P[i][0],P[i][1],k);}}
  for(const e of imp)if(rnFloor(e)&&!out(e.p[0],e.p[1],e.p[0],e.p[1]))G.spot(e.p[0],e.p[1]);
  if(box)return{id,G,S};
  // 圖上本來就有的路名文字（放大時要避開）：位置用字的中間
  const T=new Map();for(const e of imp){if(e.t!=='text'||!e.p||!/^a?94[24]|道路|路名/.test(e.ly))continue;const s=addrFw((e.lines||[]).join(''));if(!/[路街巷弄段道]$/.test(s))continue;
    const b=e.bb||entBox(e),x=(b[0]+b[2])/2,y=(b[1]+b[3])/2,k=Math.floor(x/40)*1e6+Math.floor(y/40);let l=T.get(k);if(!l)T.set(k,l=[]);l.push({x,y,ly:e.ly,e});}
  return roadGrid={id,G,S,T};}
/** 接邊的路名（區域檢查用，不用門牌）：回傳 [{x,y,msg}]，位置在圖框上的路中間。sel＝選的圖幅，沒選＝全部 */
function roadEdge(sel,keep){const FR=sheetFrames();if(FR.length<2)return[];const FB=FR.map(f=>f.b),T=[],box=sel&&sel.length?sel.map(f=>[f.b[0]-RNE.max-60,f.b[1]-RNE.max-60,f.b[2]+RNE.max+60,f.b[3]+RNE.max+60]):null;
  for(const t of roadTexts()){const e=t.e,b=e.bb||entBox(e);t.x=(b[0]+b[2])/2;t.y=(b[1]+b[3])/2;t.a=(e.rot||0)+(e.vert?Math.PI/2:0);t.tk=addrTok(t.nm);T.push(t);}
  if(!T.length)return[];const B=roadGridGet(box),R=rnEdge(B.G,T,FB,keep);if(!roadShow)roadGrid=null;
  return R.map(z=>({x:z.x,y:z.y,msg:`接邊：這條路在${FR[z.from].num||'隔壁幅'}寫「${z.nm}」，${FR[z.to].num||'這一幅'}整幅沒寫這個路名`}));}
const roadKey=()=>{const F=addrFrames();return{D:addrDots(),F,id:nativeOn?impLayers:imp};};
const roadFresh=o=>{if(!o)return false;const k=roadKey();return o.D===k.D&&o.F===k.F&&o.id===k.id;};
/** 分段算，不卡畫面；先算畫面附近的，邊算邊畫 */
async function roadRun(){const me=roadJob={...roadKey(),pc:0};const live=()=>roadJob===me&&roadShow&&roadFresh(me);
  try{await sleep(30);if(!live())return;const B=roadGridGet(),D=me.D,by=new Map(),F=me.F||D.X.map((_,k)=>k);
    for(const k of F){const n=D.RN[k];if(!n)continue;let g=by.get(n.n);if(!g)by.set(n.n,g={n:n.n,d:n.d,P:[]});g.P.push([D.X[k],D.Y[k]]);}
    const c=toW([W/2,H/2]),L=[...by.values()];for(const g of L){let m=1e18;for(const p of g.P)m=Math.min(m,Math.abs(p[0]-c[0])+Math.abs(p[1]-c[1]));g.m=m;}L.sort((a,b)=>a.m-b.m);
    const put=(all,done)=>{const T=rnPick(all,done?B.G:null);for(const h of T){if(h.has)continue;h.has=1;const ux=Math.cos(h.a),uy=Math.sin(h.a);h.r1=Math.min(40,B.G.ray(h.x,h.y,ux,uy,40));h.r2=Math.min(40,B.G.ray(h.x,h.y,-ux,-uy,40));}// 沿著路往兩頭可以移多遠
      const lv={rd:0,ln:1,al:2};T.sort((a,b)=>lv[rnDeep(a.g.d)]-lv[rnDeep(b.g.d)]||b.v-a.v);roadSet={D:me.D,F:me.F,id:me.id,T,tx:B.T,done};schedule();};
    let all=[],t0=performance.now(),t1=t0;
    for(let i=0;i<L.length;i++){for(const h of rnRoad(B.G,B.S,L[i]))all.push(h);if(performance.now()-t0<25)continue;
      if(performance.now()-t1>1200){put(all,false);t1=performance.now();}me.pc=Math.round(100*i/L.length);await sleep(4);if(!live())return;t0=performance.now();}
    put(all,true);
  }catch(err){console.error(err);toast('路名算不出來：'+(err.message||err),4000);if(roadJob===me)roadSet={D:me.D,F:me.F,id:me.id,T:[],done:true};}
  finally{if(roadJob===me)roadJob=null;schedule();}}
/** 畫：字的大小固定；大路先放，擠到的不畫。
 *  放大（每公尺 4 像素以上）：路名一直留著（使用者 2026-12-29：放大看底圖的字時路名不見了），本來的位置在畫面外或壓到圖上的路名文字，就沿著路移到看得到、不壓字的地方 */
const RN_NEAR=4;
function drawRoad(){if(!roadShow||!addrMeta.size)return;const s=st.view.s;if(s<.35)return;addrEnsure();if(!addrRaw||!(nativeOn||imp.length))return;
  if(!roadFresh(roadSet)&&!roadFresh(roadJob))roadRun();if(!roadFresh(roadSet))return;
  const zin=s>=RN_NEAR,ex=zin?40*s:120,a=toW([-ex,H+ex]),b=toW([W+ex,-ex]),used=new Map(),last=new Map(),C=20,wb=st.bg==='white',top=window.CAD_PC?6:112;
  const L=[];for(const h of roadSet.T){if(s<.8&&rnDeep(h.g.d)!=='rd')break;if(h.x>=a[0]&&h.x<=b[0]&&h.y>=a[1]&&h.y<=b[1])L.push(h);}
  if(zin){const inn=h=>{const q=toS([h.x,h.y]);return q[0]>0&&q[0]<W&&q[1]>top&&q[1]<H?0:1;},m=new Map(L.map(h=>[h,inn(h)]));L.sort((p,q)=>m.get(p)-m.get(q));}// 本來就在畫面裡的先放
  // 圖上看得到的路名文字（放大後字夠大才需要避開）：每個字一個點
  const tx=[];if(zin)for(let i=Math.floor((a[0]-20)/40);i<=Math.floor((b[0]+20)/40);i++)for(let j=Math.floor((a[1]-20)/40);j<=Math.floor((b[1]+20)/40);j++)for(const t of roadSet.tx.get(i*1e6+j)||[]){if(hidLy.has(t.ly))continue;const e=t.e,n=[...(e.lines||[]).join('')].length,h=e.h||1,an=(e.rot||0)+(e.vert?Math.PI/2:0);
      for(let k=0;k<n;k++){const d=(k-(n-1)/2)*h*(e.vert?1.25:1),q=toS([t.x+Math.cos(an)*d,t.y+Math.sin(an)*d]);tx.push([q[0],q[1],h*s*.6]);}}
  ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle=wb?'#fff':'#0c1014';
  for(const h of L){const k=rnDeep(h.g.d),q0=toS([h.x,h.y]),fs=k==='rd'?16:k==='ln'?14:13,gp=k==='rd'?240:170,P=last.get(h.g);
    // 走向偏上下的路，字直著排（跟圖上一樣），其他橫著排
    let t=-h.a;t-=Math.round(t/Math.PI)*Math.PI;const vert=Math.abs(t)>Math.PI/4;if(vert){if(t<0)t+=Math.PI;}
    const ch=[...h.g.n],w=ch.map(c=>c.charCodeAt(0)>255?fs*1.02:vert?fs*.85:fs*.58),len=w.reduce((x,y)=>x+y,0),ux=Math.cos(t),uy=Math.sin(t);
    // 放在 q：回傳每個字的位置；mode 1＝要整個在畫面裡、不壓圖上的字
    const put=(q,mode)=>{if(P&&P.some(p=>Math.hypot(p[0]-q[0],p[1]-q[1])<gp))return null;
      if(mode){const mx=Math.abs(ux)*len/2+fs*.6,my=Math.abs(uy)*len/2+fs*.6;if(q[0]<mx||q[0]>W-mx||q[1]<top+my||q[1]>H-my)return null;}
      const pos=[];let o=-len/2;for(const v of w){const x=q[0]+ux*(o+v/2),y=q[1]+uy*(o+v/2);o+=v;pos.push([x,y]);const i=Math.floor(x/C),j=Math.floor(y/C);
        for(let m=-1;m<=1;m++)for(let n=-1;n<=1;n++)for(const u of used.get((i+m)*1e5+j+n)||[])if(Math.hypot(u[0]-x,u[1]-y)<fs+2)return null;
        if(mode)for(const u of tx)if(Math.hypot(u[0]-x,u[1]-y)<u[2]+fs*.6)return null;}
      return pos;};
    let q=q0,pos=null;
    if(!zin)pos=put(q0,0);
    else{const vx=Math.cos(h.a)*s,vy=-Math.sin(h.a)*s;for(let d=0;d<=40&&!pos;d+=1)for(const sg of d?[1,-1]:[1]){if(d>(sg>0?h.r1:h.r2))continue;q=[q0[0]+vx*d*sg,q0[1]+vy*d*sg];if(pos=put(q,1))break;}
      if(!pos&&q0[0]>0&&q0[0]<W&&q0[1]>top&&q0[1]<H){q=q0;pos=put(q0,0);}}// 哪裡都放不下：照原位置寫
    if(!pos)continue;for(const p of pos){const g=Math.floor(p[0]/C)*1e5+Math.floor(p[1]/C);let l=used.get(g);if(!l)used.set(g,l=[]);l.push(p);}if(P)P.push(q);else last.set(h.g,[q]);
    ctx.font=(k==='rd'?'bold ':'')+fs+'px sans-serif';ctx.fillStyle=wb?(k==='rd'?'#0b4fa8':'#1f6fc4'):(k==='rd'?'#9fdcff':'#6fbdf0');
    if(vert)for(let i=0;i<ch.length;i++){ctx.save();ctx.translate(pos[i][0],pos[i][1]);ctx.rotate(t-Math.PI/2);ctx.strokeText(ch[i],0,0);ctx.fillText(ch[i],0,0);ctx.restore();}
    else{ctx.save();ctx.translate(q[0],q[1]);ctx.rotate(t);ctx.strokeText(h.g.n,0,0);ctx.fillText(h.g.n,0,0);ctx.restore();}}
  ctx.restore();}
function roadToggle(){if(!addrMeta.size){toast('還沒載入門牌資料：在「檢查設定」載入門牌 CSV',3500);updAddrInfo();sgInfo(SG.area);openSheet('chkSheet');return;}
  roadShow=!roadShow;localStorage.setItem('roadShow',roadShow?'1':'0');if(!roadShow){roadJob=null;roadSet=null;roadGrid=null;}schedule();
  toast(roadShow?'路名：開（用門牌推的，只是顯示，不會存進成果）':'路名：關',roadShow?3000:1500);}
