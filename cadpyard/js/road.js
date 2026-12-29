'use strict';
/* ---------- 用門牌把路名顯示在路上（使用者 2026-12-29）；電腦版、手機版共用 ----------
 * 門牌點在房子上，不在路上。做法：把房屋、圍牆、路邊線畫進 0.5m 格網（沒畫到的地方＝空的），
 * 從門牌往兩側找「順著路方向通得遠」的空帶，空帶中間就是路中間；同一條路（路＋段＋巷＋弄）的門牌互相投票，
 * 分數高的先放，後巷、別條路已經佔的不放。只是顯示，不存檔、不進成果、不進 DXF。
 * 權重（RN 的 f～lr）是拿 115-11-16 圖上的路名文字當答案調的，再用 115-12-17 驗證：tools/road_eval.js。改了要重跑。 */
const RN={C:.5,T:256,RAY:45,OFF:32,f:2.1,al:.1,md:4.5,both:1.1,h:.5,w3:.5,lw:-1.1,c:-.5,vk:.87,cap:2.2,min:4,pr:2.9,ps:.6,lr:.95,maxMd:14,gap:35,side:30,other:18};
/** 格網：segs＝[x0,y0,x1,y1,…]，kind 1＝一般障礙、2＝路邊線（人行道線）。稀疏分塊，只有畫到線的塊才佔記憶體 */
function rnGrid(){const M=new Map(),T=RN.T,C=RN.C;let lk=NaN,lt=null;
  const tile=(i,j,mk)=>{const k=Math.floor(i/T)*1e6+Math.floor(j/T);if(k===lk&&(lt||!mk))return lt;lk=k;lt=M.get(k)||null;if(!lt&&mk)M.set(k,lt=new Uint8Array(T*T));return lt;};
  const set=(i,j,v)=>{const t=tile(i,j,true);t[(((i%T)+T)%T)*T+(((j%T)+T)%T)]|=v;};
  return{M,line(x0,y0,x1,y1,v){const L=Math.max(Math.abs(x1-x0),Math.abs(y1-y0)),n=Math.ceil(L/C*1.5)+1;if(!(L<5000))return;for(let k=0;k<=n;k++){set(Math.floor((x0+(x1-x0)*k/n)/C),Math.floor((y0+(y1-y0)*k/n)/C),v);}},
    at(x,y){const i=Math.floor(x/C),j=Math.floor(y/C),t=tile(i,j,false);return t?t[(((i%T)+T)%T)*T+(((j%T)+T)%T)]:0;},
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
      h.v=h.s+Math.min(RN.vk*v,RN.cap);h.g=g;if(h.v>=RN.min&&h.md<=RN.maxMd&&(h.both>.1||h.md<=RN.maxMd*.75))all.push(h);}}
  return all;}
/** 全部的路一起定案：分數高的先放。同一條路隔 35m 一個；同名但並排的（後巷）、同一條空帶上別條路已經佔的，不放 */
function rnPick(list){const C=40,H=new Map(),out=[];list=list.slice().sort((a,b)=>b.v-a.v);
  for(const h of list){const i=Math.floor(h.x/C),j=Math.floor(h.y/C),ux=Math.cos(h.a),uy=Math.sin(h.a);let bad=false;
    for(let a=-1;a<=1&&!bad;a++)for(let b=-1;b<=1&&!bad;b++)for(const q of H.get((i+a)*1e6+j+b)||[]){const dx=q.x-h.x,dy=q.y-h.y,ds=Math.hypot(dx,dy),al=Math.abs(dx*ux+dy*uy),of=Math.abs(-dx*uy+dy*ux),pr=rnDa(q.a,h.a)<.35;
      if(q.g===h.g){if(ds<RN.gap||pr&&al<RN.side&&of>3&&of<40){bad=true;break;}}
      else if(pr&&al<RN.other&&of<Math.max(2,Math.min(q.w,h.w)/2)){bad=true;break;}}
    if(bad)continue;const k=i*1e6+j;let l=H.get(k);if(!l)H.set(k,l=[]);l.push(h);out.push(h);}
  return out;}
/** 圖層要不要畫進格網：0 不要、1 擋住（房屋、圍牆…）、3 路邊線。高架、橋、捷運、箱涵、分隔島、增建（二樓懸出來的）不擋路 */
function rnRole(n){if(/TXT|註記/i.test(n))return 0;if(/分棟|分戶/.test(n))return 1;const r=areaRole(n);
  if(!r||!r.b||r.b&(AR_ELEV|AR_ADD|AR_DITCH)||r.gate||r.tower||/分隔島|行人陸橋|地下道|捷運|管涵|箱涵|停車場|橋|鐵路|隧道|自行車|電塔|門$/.test(n))return 0;
  return r.b&(AR_ROAD|AR_WALK)||/市區道路|省道|縣道|鄉道/.test(n)?3:1;}
/** 門牌一筆 → 路名（路＋段＋巷＋弄）；地名門牌（street 空的：加投、白雞…）不是路名，回傳 null */
function rnName(st,la,al){if(!st)return null;const l=addrLn(la.replace(/巷$/,'')),a=al.replace(/弄$/,''),t=addrTok(st);
  return{n:st+(la?/巷$/.test(la)?la:la+'巷':'')+(a?a+'弄':''),d:{rd:t.rd,sec:t.sec,ln:l||undefined,al:a||undefined}};}
const rnDeep=d=>d.al!==undefined?'al':d.ln!==undefined?'ln':'rd';
const rnSame=(l,d)=>{const k=rnDeep(d);return rnDeep(l)===k&&l[k]===d[k]&&addrFit(l,d);};// 圖上寫「172巷」也算「中山路172巷」

/* ---------- 接到畫面 ---------- */
let roadShow=localStorage.getItem('roadShow')==='1',roadSet=null,roadJob=null,roadGrid=null;
/** 底圖的線 → 格網（換圖才重做）。手機 App 從原生拿線，跟區域檢查同一個介面 */
function roadGridGet(){const id=nativeOn?impLayers:imp;if(roadGrid&&roadGrid.id===id)return roadGrid;const G=rnGrid(),S=new Map(),R=new Map();
  for(const l of impLayers){const k=rnRole(l.name);if(k)R.set(l.name,k);}
  const seg=(x0,y0,x1,y1,k)=>{G.line(x0,y0,x1,y1,k);rnDirAdd(S,x0,y0,x1,y1);};
  if(nativeOn){const D=JSON.parse(CadNative.areaData(JSON.stringify({b:[...R.keys()],p:[],l:[],g:[]}))||'null');if(!D||D.err)throw new Error(D?D.err:'讀不到底圖的線');
    for(const a of D.s){const k=R.get(D.L[a[0]]);if(k)for(let i=3;i+1<a.length;i+=2)seg(a[i-2]+D.ox,a[i-1]+D.oy,a[i]+D.ox,a[i+1]+D.oy,k);}}
  else for(const e of imp){if(e.g||e.t==='text'||e.t==='point'||e.t==='fill')continue;const k=R.get(e.ly);if(k)for(const P of entPolys(e))for(let i=1;i<P.length;i++)seg(P[i-1][0],P[i-1][1],P[i][0],P[i][1],k);}
  // 圖上本來就有的路名文字：位置用字的中間
  const T=new Map();for(const e of imp){if(e.t!=='text'||!e.p||!/^a?94[24]|道路|路名/.test(e.ly))continue;const s=addrFw((e.lines||[]).join(''));if(!/[路街巷弄段道]$/.test(s))continue;
    const b=e.bb||entBox(e),x=(b[0]+b[2])/2,y=(b[1]+b[3])/2,k=Math.floor(x/40)*1e6+Math.floor(y/40);let l=T.get(k);if(!l)T.set(k,l=[]);l.push({x,y,t:addrTok(s),ly:e.ly,h:e.h});}
  return roadGrid={id,G,S,T};}
const roadKey=()=>{const F=addrFrames();return{D:addrDots(),F,id:nativeOn?impLayers:imp};};
const roadFresh=o=>{if(!o)return false;const k=roadKey();return o.D===k.D&&o.F===k.F&&o.id===k.id;};
/** 分段算，不卡畫面；先算畫面附近的，邊算邊畫 */
async function roadRun(){const me=roadJob={...roadKey(),pc:0};const live=()=>roadJob===me&&roadShow&&roadFresh(me);
  try{await sleep(30);if(!live())return;const B=roadGridGet(),D=me.D,by=new Map(),F=me.F||D.X.map((_,k)=>k);
    for(const k of F){const n=D.RN[k];if(!n)continue;let g=by.get(n.n);if(!g)by.set(n.n,g={n:n.n,d:n.d,P:[]});g.P.push([D.X[k],D.Y[k]]);}
    const c=toW([W/2,H/2]),L=[...by.values()];for(const g of L){let m=1e18;for(const p of g.P)m=Math.min(m,Math.abs(p[0]-c[0])+Math.abs(p[1]-c[1]));g.m=m;}L.sort((a,b)=>a.m-b.m);
    const put=(all,done)=>{const T=rnPick(all);for(const h of T){if(h.has!==undefined)continue;h.has=null;const i=Math.floor(h.x/40),j=Math.floor(h.y/40);// 附近圖上已經有同名文字
        for(let a=-1;a<=1&&!h.has;a++)for(let b=-1;b<=1;b++){const t=(B.T.get((i+a)*1e6+j+b)||[]).find(t=>Math.hypot(t.x-h.x,t.y-h.y)<40&&rnSame(t.t,h.g.d));if(t){h.has=t;break;}}}
      const lv={rd:0,ln:1,al:2};T.sort((a,b)=>lv[rnDeep(a.g.d)]-lv[rnDeep(b.g.d)]||b.v-a.v);roadSet={D:me.D,F:me.F,id:me.id,T,done};schedule();};
    let all=[],t0=performance.now(),t1=t0;
    for(let i=0;i<L.length;i++){for(const h of rnRoad(B.G,B.S,L[i]))all.push(h);if(performance.now()-t0<25)continue;
      if(performance.now()-t1>1200){put(all,false);t1=performance.now();}me.pc=Math.round(100*i/L.length);await sleep(4);if(!live())return;t0=performance.now();}
    put(all,true);
  }catch(err){console.error(err);toast('路名算不出來：'+(err.message||err),4000);if(roadJob===me)roadSet={D:me.D,F:me.F,id:me.id,T:[],done:true};}
  finally{if(roadJob===me)roadJob=null;schedule();}}
/** 畫：字的大小固定；大路先放，擠到的不畫；圖上原本的同名文字看得清楚（9 像素以上）時就不重複 */
function drawRoad(){if(!roadShow||!addrMeta.size)return;const s=st.view.s;if(s<.35)return;addrEnsure();if(!addrRaw||!(nativeOn||imp.length))return;
  if(!roadFresh(roadSet)&&!roadFresh(roadJob))roadRun();if(!roadFresh(roadSet))return;
  const a=toW([-120,H+120]),b=toW([W+120,-120]),used=new Map(),last=new Map(),C=20,wb=st.bg==='white';
  ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle=wb?'#fff':'#0c1014';
  for(const h of roadSet.T){const k=rnDeep(h.g.d);if(s<.8&&k!=='rd')break;if(h.x<a[0]||h.x>b[0]||h.y<a[1]||h.y>b[1])continue;if(h.has&&!hidLy.has(h.has.ly)&&(h.has.h||1)*s>=9)continue;
    const q=toS([h.x,h.y]),fs=k==='rd'?16:k==='ln'?14:13,gp=k==='rd'?240:170,P=last.get(h.g);if(P&&P.some(p=>Math.hypot(p[0]-q[0],p[1]-q[1])<gp))continue;
    // 走向偏上下的路，字直著排（跟圖上一樣），其他橫著排
    let t=-h.a;t-=Math.round(t/Math.PI)*Math.PI;const vert=Math.abs(t)>Math.PI/4;if(vert){if(t<0)t+=Math.PI;}
    const ch=[...h.g.n],w=ch.map(c=>c.charCodeAt(0)>255?fs*1.02:vert?fs*.85:fs*.58),len=w.reduce((x,y)=>x+y,0),ux=Math.cos(t),uy=Math.sin(t),pos=[];
    let o=-len/2,hit=false;for(const v of w){const x=q[0]+ux*(o+v/2),y=q[1]+uy*(o+v/2);o+=v;pos.push([x,y]);
      const i=Math.floor(x/C),j=Math.floor(y/C);for(let m=-1;m<=1&&!hit;m++)for(let n=-1;n<=1&&!hit;n++)for(const u of used.get((i+m)*1e5+j+n)||[])if(Math.hypot(u[0]-x,u[1]-y)<fs+2){hit=true;break;}if(hit)break;}
    if(hit)continue;for(const p of pos){const g=Math.floor(p[0]/C)*1e5+Math.floor(p[1]/C);let l=used.get(g);if(!l)used.set(g,l=[]);l.push(p);}if(P)P.push(q);else last.set(h.g,[q]);
    ctx.font=(k==='rd'?'bold ':'')+fs+'px sans-serif';ctx.fillStyle=wb?(k==='rd'?'#0b4fa8':'#1f6fc4'):(k==='rd'?'#9fdcff':'#6fbdf0');
    if(vert)for(let i=0;i<ch.length;i++){ctx.save();ctx.translate(pos[i][0],pos[i][1]);ctx.rotate(t-Math.PI/2);ctx.strokeText(ch[i],0,0);ctx.fillText(ch[i],0,0);ctx.restore();}
    else{ctx.save();ctx.translate(q[0],q[1]);ctx.rotate(t);ctx.strokeText(h.g.n,0,0);ctx.fillText(h.g.n,0,0);ctx.restore();}}
  ctx.restore();}
function roadToggle(){if(!addrMeta.size){toast('還沒載入門牌資料：在「檢查設定」載入門牌 CSV',3500);updAddrInfo();sgInfo(SG.area);openSheet('chkSheet');return;}
  roadShow=!roadShow;localStorage.setItem('roadShow',roadShow?'1':'0');if(!roadShow){roadJob=null;roadSet=null;roadGrid=null;}schedule();
  toast(roadShow?'路名：開（用門牌推的，只是顯示，不會存進成果）':'路名：關',roadShow?3000:1500);}
