/* ---------- 區域檢查（規格：docs/Bench_QA_SPEC_v1.1 ＋ docs/區域檢查補充與待辦.md） ----------
   邊界線打散後在交點、T 字接點互相接起來，切成一塊塊封閉區域（不必是 close 的聚合線），
   再看每一區裡的註記和圖例。純計算，不碰畫面；坐標請先減掉原點。
   ・圖框永遠不當地物邊界（G02）；接邊另外用「區域被圖框切開的兩側」和「線和圖框的交點」比對。
   ・房屋封閉只用房屋線（永久／臨時／建築中；七碼屋頂增建算永久），不借其他線、不借增建線。
   ・樓層衝突用房屋線自己圍出的區域判斷（分棟線、增建線都不算分界）。 */
const AR_HOUSE=1,AR_ADD=2,AR_WALK=4,AR_ROAD=8,AR_WATER=16,AR_OTHER=32,AR_TEMP=64,AR_GATE=128,AR_STAIR=256,AR_FRAME=512,AR_FREE=1024,AR_LB=2048,AR_ELEV=4096,AR_WALL=8192,AR_Q=16384,AR_DITCH=32768,AR_PBR=65536;// Q＝立製無法判定的線（看不清楚時用來封閉房屋等）// LB＝地類界、田埂（不得自由線存在）；ELEV＝高架道路；WALL＝牆系（圍牆、柵欄…，臨時性房屋可借來封閉）
// HOUSE＝永久性房屋，TEMP＝建築中、臨時性（也要封閉）；FREE＝可以單獨懸空的線（圍牆、柵欄、籬、駁坎、土坎、堤…），端點不當缺口
const AR_TEMPC=new Set(['93120','93130','9310200','9310300']);
// 不當邊界也不當地物的圖層
const AR_IGN=/行道樹|防風林|流向|號誌|標誌|水管|油管|瓦斯管|輸送|配電|電信線|高壓|電桿|電線桿|電力桿|電信桿|路燈|人孔|變壓器|交接箱|消防栓|曲線|標高|地名|編號|分棟|郵筒|電話亭|單線水|小水溝|纜車|索道|噴泉|廣告|獨立墓|GIS|註記|線號|等界|接邊|問題/;
// 可單獨存在的附屬設施：圖塊＝圖例（不算主要地物），用該圖層直接畫的散線＝範圍線
const AR_FAC=/獨立墓|水塔|金爐|油槽|儲存槽|貯存槽|變壓箱座|電信箱座|交換箱|瞭望|亭$|煙囪|紀念碑|紀念像|候車/;// 候車站＝候車亭（七碼用公車車頭圖例）// 紀念碑、紀念像：可單獨存在，底座大時可用自身圖層畫範圍
// 大型設施：要被範圍線包起來（哪一層的線都可以）並有自己的圖例（圖例算主要地物）
const AR_FLAG_MAX=300;// 升旗台自己的範圍線圍出的區不會超過這個 m²；更大＝只是放在大區裡的圖例
const AR_BIGFAC=/變電所|變電站|變壓站|抽水站|升旗|司令臺|司令台|捷運站出入口|地下道出入口|水池|濕地|魚池|養殖池|游泳池|加油站|牌樓|牌坊/;
const AR_KIND93=/墓地|堆積場|堆置場|廢墟|游泳池|球場|運動場|體育場|兒童遊樂|遊戲場|遊樂場|遊戲區/;// 兒童遊樂設施＝遊戲場、遊樂場、兒童遊樂區
const AR_KIND93C=new Set(['93523','93726','93902','93553','93555','93556']);
const AR_SINGLE=new Set(['95116','95153','94901','94902','9510110','9510503']);
const AR_FREEN=/圍牆|牆|圍籬|垣|柵欄|欄|網|籬|駁坎|擋土牆|土坎|堤/;

/** 圖層角色：{b:邊界種類, a:地物代碼（圖塊、文字算這種地物）, land:散線也算地物, t:'house'|'add'|'temp' 房屋文字層, fac:附屬設施} 或 null */
function areaRole(name){
  const m=/^(a?)(\d{5,7})([A-Za-z]*)/i.exec(name);
  if(/^Q[0-9a-z]?(-|_|$)/i.test(name))return{b:AR_OTHER|AR_Q};// 2026-12-15：Q1～Q5、Qa～Qc 以前沒認到（只認 Q、Q-xxx）→ 房屋、地物不封閉、相通、道路懸空誤報// 立製無法判定的線也算邊界；房屋接在 Q 線上不算未封閉
  if(!m)return/增建/.test(name)?(/TXT|註記/i.test(name)?{t:'add'}:{b:AR_ADD,t:'add'}):null;
  const code=m[2],suf=m[3].toUpperCase(),isTxt=suf==='TXT'||suf==='X';
  if(code.startsWith('931')&&(code==='9310101'||/分棟|分戶/.test(name)))return null;// 分棟線＝分戶線（七碼 9310101）檢查前排除：不當邊界
  if(code.startsWith('931')){
    if(isTxt)return{t:(code==='9310102'||/增建/.test(name))?'add':'house'};
    if(suf==='ADD'||code==='9310102'||/增建/.test(name))return{b:AR_ADD,t:'add'};
    if(code==='93111')return{b:AR_OTHER};
    return AR_TEMPC.has(code)||/建築中|臨時/.test(name)?{b:AR_TEMP,t:'temp'}:{b:AR_HOUSE,t:'house'};// 臨時性房屋上的 T（文字或圖塊）就是房屋註記
  }
  if(isTxt)return null;// 文字註記不當地物。加油站的站名也只是地名：圖例是加油亭的，加油亭要畫範圍、圖例放裡面（使用者 2026-12-28）
  if(/獨立樹/.test(name))return{fac:true};// 獨立樹：可和其他地物共存，也可單獨在一個封閉區（人行道、欄杆、地類界、駁坎圍起來的）
  if(/高架/.test(name))return{b:AR_ROAD|AR_ELEV};// 高架道路：當邊界，橋頭懸空不報；平面道路不可跨越
  if(AR_BIGFAC.test(name))return{b:AR_OTHER,a:code,big:true};
  if(/高壓線塔|高壓電塔|輸電塔/.test(name))return{b:AR_OTHER,fac:true,tower:true};// 塔的外框是範圍線；同圖層畫的長高壓線（單段 >30m）在 areaCollect 丟掉
  if(AR_FAC.test(name))return{b:AR_OTHER,fac:true};// 獨立墓、高壓線塔（2026-12-16 使用者）：用自己圖層圍成範圍是合法範圍線，圖塊＝圖例（以前在 AR_IGN 整層忽略）
  if(AR_KIND93.test(name)&&!AR_IGN.test(name))return{b:AR_OTHER,a:code};
  if(AR_SINGLE.has(code)||/小水溝|單線水|暗溝|溝、渠/.test(name))return{b:AR_OTHER|AR_FREE|AR_DITCH,ditch:true};// 單線水溝（五碼小水溝＝七碼單線水，寬 1m 以下）：是範圍線、可懸空中斷，常和地類界、田埂圍出水田果園；另外用來認「水溝接進水體」
  if(AR_IGN.test(name)||code==='9310101')return null;
  if(/階梯/.test(name)||code==='93904'||code==='9390004')return{b:AR_OTHER|AR_STAIR};// 階梯格子不用註記
  if(/寺廟|廟宇/.test(name)||code==='93612')return{b:AR_OTHER,a:code,withH:code.length===7};// 卍；七碼可以和樓層註記同區
  if(code.startsWith('97')){
    if(/地類界|田埂/.test(name)||['97920','97921','97922','9790201','9790202'].includes(code))return{b:AR_OTHER|AR_LB};
    return{a:code,land:true};
  }
  if(code.startsWith('932'))return/門/.test(name)||code==='93270'||code==='9320700'?{b:AR_OTHER|AR_GATE,gb:true,gate:true}:{b:AR_OTHER|AR_FREE|AR_WALL};// 門：兩個門之間有一條看不見的地類界
  if(/停車場/.test(name)||code.startsWith('94229')){// 2026-11-30 使用者：圓圈＋P＝停車場（範圍地物）；上面多一條橫線＝停車場出入口（只標位置，橫線是圖塊的一部分，不是封口線）；下面一條直線＝立體停車場
    // 五碼 94229a／b／c 同編號不同字尾：各自一種地物（以前都併成同一種）
    if(/出入口/.test(name)||code==='94229'&&(suf==='C'||suf==='D'))return{b:AR_OTHER,a:code+suf,ent:true};// 可單獨當地物，也可和空地、人行道、道路同區；路口直接接停車場出入口不算和道路相通
    if(/立體/.test(name)||code==='94229'&&suf==='B')return{b:AR_OTHER,a:code+suf,withH:true};// 可和永久建物同區
    return{b:AR_OTHER,a:code};}
  if(/分隔島|小徑/.test(name)||['94224','9421003','94216','94217','9420901','9420902'].includes(code))return{b:AR_OTHER};// 小徑（單線步道）也算分界
  if(/陸橋/.test(name))return{b:AR_OTHER|AR_FREE|AR_PBR};// 行人陸橋：橋面不查地物（2026-12-09）
  if(/無障礙坡道/.test(name)||code==='9421007')return{b:AR_OTHER|AR_FREE};// 無障礙坡道不會封閉// 行人陸橋：橋頭小線段本來就懸空，不當道路
  if(code.startsWith('942'))return(/人行道/.test(name)||code==='94218'||code==='9421006')?{b:AR_WALK}:{b:AR_ROAD};
  if(AR_FREEN.test(name)||code==='94436'||code==='94433'||code==='95134')return{b:AR_OTHER|AR_FREE};
  if(code.startsWith('944'))return/橋|涵/.test(name)?{b:AR_OTHER,wing:true}:{b:AR_OTHER};// 橋、涵：圖塊裡的小翅膀不算；散線的短線（可能是翅膀，也可能是本體一段）當可懸空的範圍線
  if(code.startsWith('95'))return{b:AR_WATER};
  if(code.startsWith('93'))return(AR_KIND93.test(name)||AR_KIND93C.has(code))?{b:AR_OTHER,a:code}:{b:AR_OTHER};
  return null;
}
const areaKindName=n=>n.replace(/^a?\d+[A-Za-z]*_?/,'')||n;
// 同義名稱：圃＝花圃、球場＝體育場
const areaSyn=n=>n==='圃'?'花圃':n==='球場'||n==='運動場'?'體育場':n;

/** 前處理：兩個門之間補一條看不見的地類界；門、出入口線懸空的端點接到 1 公尺內最近的線 */
function areaPrep(lines,opt){
  const out=lines.slice(),G=opt.gates||[];
  if(G.length>1){const used=new Set();
    const nn=i=>{let b=-1,bd=15;for(let j=0;j<G.length;j++){if(j===i)continue;const d=Math.hypot(G[j][0]-G[i][0],G[j][1]-G[i][1]);if(d<bd){bd=d;b=j;}}return b;};
    for(let i=0;i<G.length;i++){const j=nn(i);if(j<0||nn(j)!==i||used.has(i))continue;used.add(i);used.add(j);out.push({p:[G[i][0],G[i][1],G[j][0],G[j][1]],r:AR_OTHER|AR_GATE});}}
  const ends=[];for(const L of out)if(L.r&AR_GATE&&L.p.length>=4){const p=L.p;ends.push([p[0],p[1]],[p[p.length-2],p[p.length-1]]);}
  if(!ends.length)return out;
  const cs=4,grid=new Map(),segs=[];
  for(const L of out){if(L.r&AR_GATE)continue;const p=L.p;for(let i=2;i<p.length;i+=2){const k=segs.length;segs.push(p[i-2],p[i-1],p[i],p[i+1]);
    const i0=Math.floor(Math.min(p[i-2],p[i])/cs),i1=Math.floor(Math.max(p[i-2],p[i])/cs),j0=Math.floor(Math.min(p[i-1],p[i+1])/cs),j1=Math.floor(Math.max(p[i-1],p[i+1])/cs);
    if((i1-i0+1)*(j1-j0+1)>2500)continue;for(let a=i0;a<=i1;a++)for(let b=j0;b<=j1;b++){const key=a*1e7+b;let l=grid.get(key);if(!l)grid.set(key,l=[]);l.push(k);}}}
  for(const[x,y]of ends){let bd=1.0,bq=null;const a0=Math.floor((x-1)/cs),a1=Math.floor((x+1)/cs),b0=Math.floor((y-1)/cs),b1=Math.floor((y+1)/cs);
    for(let a=a0;a<=a1;a++)for(let b=b0;b<=b1;b++){const l=grid.get(a*1e7+b);if(!l)continue;for(const k of l){const ax=segs[k],ay=segs[k+1],dx=segs[k+2]-ax,dy=segs[k+3]-ay,l2=dx*dx+dy*dy;if(!l2)continue;
      let t=((x-ax)*dx+(y-ay)*dy)/l2;t=t<0?0:t>1?1:t;const qx=ax+dx*t,qy=ay+dy*t,d=Math.hypot(qx-x,qy-y);if(d<bd){bd=d;bq=[qx,qy];}}}
    if(bq&&bd>(opt.tol||0.01))out.push({p:[x,y,bq[0],bq[1]],r:AR_OTHER|AR_GATE});}
  return out;
}

/* ---------- 拓樸：線段→交點打斷→節點→邊 ---------- */
/* 容差只用在懸空線頭（2026-11-19）：交點、併點都用嚴格容差 AR_EXACT；
   使用者設定的容差 tol 只拿來把「嚴格容差下沒碰到任何東西的開放線端點」接到附近的點或線（加一小段接線）。
   這樣已經封閉的範圍不會因為旁邊的線差幾 mm 就被切出細條。 */
const AR_EXACT=0.001;
function arGraph(lines,tol,edgeTol){
  const loose=tol;tol=Math.min(tol,AR_EXACT);const eT=edgeTol==null?loose:edgeTol;
  let n=0;for(const L of lines)n+=Math.max(0,L.p.length/2-1);n+=lines.length*2;
  const X0=new Float64Array(n),Y0=new Float64Array(n),X1=new Float64Array(n),Y1=new Float64Array(n),R=new Int32Array(n)/* AR_PBR＝65536，16 位元裝不下：行人陸橋的旗標從 1.0.56 起一直是 0，2026-12-30 才發現 */,SL=new Int32Array(n);
  let ns=0;const ENDS=[];
  lines.forEach((L,li)=>{const p=L.p;const s0=ns;for(let i=2;i<p.length;i+=2){const a=p[i-2],b=p[i-1],c=p[i],d=p[i+1];
    if(!(isFinite(a)&&isFinite(b)&&isFinite(c)&&isFinite(d)))continue;if(Math.abs(a-c)+Math.abs(b-d)<1e-9)continue;
    X0[ns]=a;Y0[ns]=b;X1[ns]=c;Y1[ns]=d;R[ns]=L.r;SL[ns]=li;ns++;}
    if(loose>tol&&ns>s0&&!L.noSnap){const s1=ns-1,len=k=>Math.hypot(X1[k]-X0[k],Y1[k]-Y0[k]);
      if(Math.hypot(X0[s0]-X1[s1],Y0[s0]-Y1[s1])>tol){
        // 線頭附近（容差長度內）自己的小碎段和下一段都算自己的線頭，不當成「碰到東西」
        let c=0;const a=[s0];for(let k=s0;k<s1&&(c+=len(k))<=loose;)a.push(++k);
        c=0;const b=[s1];for(let k=s1;k>s0&&(c+=len(k))<=loose;)b.push(--k);
        // 拿掉假邊後在框上的斷點：用接邊容差（預設 0.001），不被一般容差順手接起來
        ENDS.push([X0[s0],Y0[s0],a,li,L.fe0?Math.min(eT,loose):loose]);ENDS.push([X1[s1],Y1[s1],b,li,L.fe1?Math.min(eT,loose):loose]);}}});
  const G={ns,X0,Y0,X1,Y1,R,SL,tol,loose};
  if(!ns)return G;
  let bx0=Infinity,by0=Infinity,bx1=-Infinity,by1=-Infinity;
  for(let i=0;i<ns;i++){bx0=Math.min(bx0,X0[i],X1[i]);by0=Math.min(by0,Y0[i],Y1[i]);bx1=Math.max(bx1,X0[i],X1[i]);by1=Math.max(by1,Y0[i],Y1[i]);}
  // 格網：長線只登記它經過的格子
  const cs=Math.max(2,Math.sqrt((bx1-bx0+1)*(by1-by0+1)/ns)*2),NX=Math.ceil((bx1-bx0)/cs)+1,NY=Math.ceil((by1-by0)/cs)+1;
  const cellOf=(x,y)=>{let i=Math.floor((x-bx0)/cs),j=Math.floor((y-by0)/cs);i=i<0?0:i>=NX?NX-1:i;j=j<0?0:j>=NY?NY-1:j;return j*NX+i;};
  const cells=new Map(),add=(c,s)=>{let a=cells.get(c);if(!a)cells.set(c,a=[]);if(a[a.length-1]!==s)a.push(s);};
  const M=loose;
  const reg=s=>{
    const ax=X0[s],ay=Y0[s],bx=X1[s],by=Y1[s],xl=Math.min(ax,bx)-M,xr=Math.max(ax,bx)+M;
    const yAt=x=>{if(Math.abs(bx-ax)<1e-12)return null;let t=(x-ax)/(bx-ax);t=t<0?0:t>1?1:t;return ay+(by-ay)*t;};
    const i0=Math.max(0,Math.floor((xl-bx0)/cs)),i1=Math.min(NX-1,Math.floor((xr-bx0)/cs));
    for(let i=i0;i<=i1;i++){const cx0=Math.max(xl,bx0+i*cs),cx1=Math.min(xr,bx0+(i+1)*cs);let ya=yAt(cx0-M),yb=yAt(cx1+M);
      if(ya===null){ya=ay;yb=by;}const lo=Math.min(ya,yb)-M,hi=Math.max(ya,yb)+M;
      const j0=Math.max(0,Math.floor((lo-by0)/cs)),j1=Math.min(NY-1,Math.floor((hi-by0)/cs));for(let j=j0;j<=j1;j++)add(j*NX+i,s);}
  };
  for(let s=0;s<ns;s++)reg(s);
  // 懸空線頭：嚴格容差下沒碰到別的東西，才在使用者容差內接到最近的端點（優先）或線上
  if(ENDS.length){const ns0=ns,conn=[];
    const segD=(x,y,s)=>{const ax=X0[s],ay=Y0[s],dx=X1[s]-ax,dy=Y1[s]-ay,l2=dx*dx+dy*dy;let t=l2?((x-ax)*dx+(y-ay)*dy)/l2:0;t=t<0?0:t>1?1:t;const qx=ax+dx*t,qy=ay+dy*t;return[Math.hypot(qx-x,qy-y),qx,qy];};
    for(const[x,y,own,li,rad]of ENDS){const a=cells.get(cellOf(x,y));if(!a)continue;let hit=false;
      // 「碰到」要和嚴格拓樸一致：離端點夠近（會併成同一點），或落在線段中間（會切開接上）
      for(const s of a){if(s>=ns0||own.includes(s))continue;
        if(Math.hypot(X0[s]-x,Y0[s]-y)<=tol*0.9||Math.hypot(X1[s]-x,Y1[s]-y)<=tol*0.9){hit=true;break;}
        const dx=X1[s]-X0[s],dy=Y1[s]-Y0[s],L=Math.hypot(dx,dy);if(!L)continue;const t=((x-X0[s])*dx+(y-Y0[s])*dy)/(L*L);
        if(t*L>tol*1.1&&(1-t)*L>tol*1.1&&segD(x,y,s)[0]<=tol*0.9){hit=true;break;}}
      // 線頭衝過別條線不到容差長度（出頭）：已經接上了，出頭的小尖刺修掉
      if(!hit){const e=own[0],ex=x,ey=y,ox_=(X0[e]===x&&Y0[e]===y)?X1[e]:X0[e],oy_=(X0[e]===x&&Y0[e]===y)?Y1[e]:Y0[e],rx=ox_-ex,ry=oy_-ey,Ls=Math.hypot(rx,ry);let bt=Infinity;
        if(Ls>0)for(const s of a){if(s>=ns0||own.includes(s))continue;const qx=X1[s]-X0[s],qy=Y1[s]-Y0[s],d=rx*qy-ry*qx;if(Math.abs(d)<1e-12)continue;
          const wx=X0[s]-ex,wy=Y0[s]-ey,t=(wx*qy-wy*qx)/d,v=(wx*ry-wy*rx)/d;if(t<0||t>1||v<0||v>1)continue;if(t*Ls<=rad&&t<bt)bt=t;}
        if(bt<Infinity){const ix=ex+rx*bt,iy=ey+ry*bt;if(X0[e]===x&&Y0[e]===y){X0[e]=ix;Y0[e]=iy;}else{X1[e]=ix;Y1[e]=iy;}continue;}}
      if(hit)continue;
      // 線頭附近容差長度內的頂點（含線頭）都可以當出發點，取離別條線最近的；優先接端點
      if(!(rad>tol))continue;
      const from=[[x,y]];for(const k of own.slice(0,-1)){for(const v of[[X0[k],Y0[k]],[X1[k],Y1[k]]])if(Math.hypot(v[0]-x,v[1]-y)<=rad)from.push(v);}
      let bv=null,bvd=Infinity,bs=null,bsd=Infinity;
      for(const s of a){if(s>=ns0||own.includes(s))continue;
        for(const[fx,fy]of from){const[d,qx,qy]=segD(fx,fy,s);if(d>rad)continue;if(d<bsd){bsd=d;bs=[fx,fy,qx,qy];}
          for(const[vx,vy]of[[X0[s],Y0[s]],[X1[s],Y1[s]]]){const dv=Math.hypot(vx-fx,vy-fy);if(dv<=rad&&dv<bvd){bvd=dv;bv=[fx,fy,vx,vy];}}}}
      const q=bv||bs;if(!q)continue;conn.push([q[0],q[1],q[2],q[3],own,li]);}
    for(const[x,y,qx,qy,own,li]of conn){X0[ns]=x;Y0[ns]=y;X1[ns]=qx;Y1[ns]=qy;R[ns]=R[own[0]];SL[ns]=li;reg(ns);ns++;}
    G.ns=ns;G.snapped=conn.length;}
  // 交點、T 字接點：在事件點所在的那一格處理，同一對線不會重複
  const splits=new Array(ns),tolSq=tol*tol;
  const putSplit=(s,t)=>{(splits[s]||(splits[s]=[])).push(t);};
  const onSeg=(px,py,s,cell)=>{
    const ax=X0[s],ay=Y0[s],dx=X1[s]-ax,dy=Y1[s]-ay,L2=dx*dx+dy*dy;let t=((px-ax)*dx+(py-ay)*dy)/L2;
    if(t<=0||t>=1)return;const qx=ax+dx*t-px,qy=ay+dy*t-py;if(qx*qx+qy*qy>tolSq)return;
    const L=Math.sqrt(L2);if(t*L<=tol||(1-t)*L<=tol)return;if(cellOf(px,py)!==cell)return;putSplit(s,t);};
  for(const[cell,a]of cells){if(a.length<2)continue;
    for(let ii=0;ii<a.length;ii++){const s=a[ii];const sx0=Math.min(X0[s],X1[s])-tol,sx1=Math.max(X0[s],X1[s])+tol,sy0=Math.min(Y0[s],Y1[s])-tol,sy1=Math.max(Y0[s],Y1[s])+tol;
      for(let jj=ii+1;jj<a.length;jj++){const u=a[jj];
        if(Math.max(X0[u],X1[u])<sx0||Math.min(X0[u],X1[u])>sx1||Math.max(Y0[u],Y1[u])<sy0||Math.min(Y0[u],Y1[u])>sy1)continue;
        onSeg(X0[s],Y0[s],u,cell);onSeg(X1[s],Y1[s],u,cell);onSeg(X0[u],Y0[u],s,cell);onSeg(X1[u],Y1[u],s,cell);
        const rx=X1[s]-X0[s],ry=Y1[s]-Y0[s],qx=X1[u]-X0[u],qy=Y1[u]-Y0[u],d=rx*qy-ry*qx;if(Math.abs(d)<1e-12)continue;
        const wx=X0[u]-X0[s],wy=Y0[u]-Y0[s],t=(wx*qy-wy*qx)/d,v=(wx*ry-wy*rx)/d;if(t<=0||t>=1||v<=0||v>=1)continue;
        const Ls=Math.hypot(rx,ry),Lu=Math.hypot(qx,qy);if(t*Ls<=tol||(1-t)*Ls<=tol||v*Lu<=tol||(1-v)*Lu<=tol)continue;
        if(cellOf(X0[s]+rx*t,Y0[s]+ry*t)!==cell)continue;putSplit(s,t);putSplit(u,v);}}}
  // 節點（容許誤差內併成一點）、邊（重複的線只算一次）
  const nX=[],nY=[],nodeMap=new Map(),inv=1/tol;
  const node=(x,y)=>{const ix=Math.floor(x*inv),iy=Math.floor(y*inv);let best=-1,bd=tolSq;
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=nodeMap.get((ix+a)*4194304+(iy+b));if(!l)continue;for(const k of l){const dx=nX[k]-x,dy=nY[k]-y,dd=dx*dx+dy*dy;if(dd<=bd){bd=dd;best=k;}}}
    if(best>=0)return best;const k=nX.length;nX.push(x);nY.push(y);const key=ix*4194304+iy;let l=nodeMap.get(key);if(!l)nodeMap.set(key,l=[]);l.push(k);return k;};
  const eU=[],eV=[],eR=[],eL=[],eMap=new Map();
  for(let s=0;s<ns;s++){const T=splits[s]?[0,...splits[s].sort((p,q)=>p-q),1]:[0,1];let prev=-1;
    for(const t of T){const k=node(X0[s]+(X1[s]-X0[s])*t,Y0[s]+(Y1[s]-Y0[s])*t);
      if(prev>=0&&k!==prev){const lo=Math.min(k,prev),hi=Math.max(k,prev),key=lo*4194304+hi;const e=eMap.get(key);
        if(e==null){eMap.set(key,eU.length);eU.push(lo);eV.push(hi);eR.push(R[s]);eL.push(SL[s]);}else eR[e]|=R[s];}
      prev=k;}}
  const NN=nX.length,NE=eU.length,deg0=new Int32Array(NN);
  for(let e=0;e<NE;e++){deg0[eU[e]]++;deg0[eV[e]]++;}
  const aS=new Int32Array(NN+1);for(let v=0;v<NN;v++)aS[v+1]=aS[v]+deg0[v];
  const aE=new Int32Array(2*NE),fill=aS.slice(0,NN);
  for(let e=0;e<NE;e++){aE[fill[eU[e]]++]=e;aE[fill[eV[e]]++]=e;}
  const nearSeg=(x,y,d)=>{const a=cells.get(cellOf(x,y));if(!a)return null;let b=null,bd=d;
    for(const s of a){const ax=X0[s],ay=Y0[s],dx=X1[s]-ax,dy=Y1[s]-ay,l2=dx*dx+dy*dy;let t=((x-ax)*dx+(y-ay)*dy)/l2;t=t<0?0:t>1?1:t;const q=Math.hypot(ax+dx*t-x,ay+dy*t-y);if(q<=bd){bd=q;const l=Math.sqrt(l2);b={d:q,nx:-dy/l,ny:dx/l};}}return b;};
  return Object.assign(G,{nearSeg,bx0,by0,bx1,by1,cs,NX,NY,cellOf,cells,nX,nY,eU,eV,eR,eL,NN,NE,deg0,aS,aE,other:(e,v)=>eU[e]===v?eV[e]:eU[e]});
}
/** 一直剪掉懸空的線，回傳 {alive, cut:被剪掉的邊} */
function arPrune(G){
  const{NN,NE,aS,aE,deg0}=G,alive=new Uint8Array(NE).fill(1),deg=deg0.slice(),Q=[],cut=[];
  for(let v=0;v<NN;v++)if(deg[v]===1)Q.push(v);
  while(Q.length){const v=Q.pop();if(deg[v]!==1)continue;
    for(let k=aS[v];k<aS[v+1];k++){const e=aE[k];if(!alive[e])continue;alive[e]=0;cut.push(e);
      const w=G.other(e,v);deg[v]--;deg[w]--;if(deg[w]===1)Q.push(w);break;}}
  return{alive,cut};
}
const arInRing=(r,x,y)=>{let c=false;for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){const yi=r[i+1],yj=r[j+1];if((yi>y)!==(yj>y)&&x<(r[j]-r[i])*(y-yi)/(yj-yi)+r[i])c=!c;}return c;};
/** 找面：每個節點的出邊依角度排，沿「左手邊」繞；回傳有界面 F 與 locate(x,y) */
function arFaces(G,alive){
  const{NN,NE,aS,aE,eU,eV,eR,nX,nY}=G;
  const hAng=new Float64Array(2*NE),pos=new Int32Array(2*NE).fill(-1),out=new Array(NN);
  for(let v=0;v<NN;v++){const L=[];for(let k=aS[v];k<aS[v+1];k++){const e=aE[k];if(!alive[e])continue;const h=eU[e]===v?2*e:2*e+1,w=G.other(e,v);hAng[h]=Math.atan2(nY[w]-nY[v],nX[w]-nX[v]);L.push(h);}
    if(!L.length)continue;L.sort((p,q)=>hAng[p]-hAng[q]);L.forEach((h,i)=>pos[h]=i);out[v]=L;}
  const hFrom=h=>(h&1)?eV[h>>1]:eU[h>>1],hTo=h=>(h&1)?eU[h>>1]:eV[h>>1];
  const faceOf=new Int32Array(2*NE).fill(-1),faces=[];
  for(let h0=0;h0<2*NE;h0++){if(!alive[h0>>1]||faceOf[h0]>=0)continue;
    const hs=[];let h=h0,area=0,guard=0;const fid=faces.length;
    do{faceOf[h]=fid;hs.push(h);const a=hFrom(h),b=hTo(h);area+=nX[a]*nY[b]-nX[b]*nY[a];
      const L=out[b],tw=h^1;h=L[(pos[tw]-1+L.length)%L.length];}while(h!==h0&&++guard<5e6);
    faces.push({hs,area:area/2});}
  const F=[],f2F=new Int32Array(faces.length).fill(-1);
  for(let fi=0;fi<faces.length;fi++){const f=faces[fi];if(!(f.area>1e-9))continue;f2F[fi]=F.length;
    const ring=new Float64Array(f.hs.length*2);let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,per=0;const rl={};
    f.hs.forEach((h,i)=>{const a=hFrom(h),b=hTo(h);ring[2*i]=nX[a];ring[2*i+1]=nY[a];x0=Math.min(x0,nX[a]);y0=Math.min(y0,nY[a]);x1=Math.max(x1,nX[a]);y1=Math.max(y1,nY[a]);
      const l=Math.hypot(nX[b]-nX[a],nY[b]-nY[a]);per+=l;const r=eR[h>>1];for(let bit=1;bit<=AR_PBR;bit<<=1)if(r&bit)rl[bit]=(rl[bit]||0)+l;});
    // stRuns：邊界上階梯線分成幾段（2026-12-08）：前後兩條踏步線夾出來的一階＝2 段以上（兩側是欄杆也一樣）；只有一邊貼著階梯範圍線＝1 段
    let stRuns=0;{const n=f.hs.length,st=i=>(eR[f.hs[(i+n)%n]>>1]&AR_STAIR)>0;for(let i=0;i<n;i++)if(st(i)&&!st(i-1))stRuns++;}
    F.push({id:F.length,ring,hs:f.hs,area:f.area,bb:[x0,y0,x1,y1],per,rl,stRuns,kinds:new Map(),add:[],all:[],fl:[],fac:[]});}
  // 點落在哪一區：包含它的面裡面積最小的（洞裡的小區自然優先）
  const{bx0,by0,bx1,by1,cs}=G,fcs=Math.max(5,cs*2),FX=Math.ceil((bx1-bx0)/fcs)+1,FY=Math.ceil((by1-by0)/fcs)+1,fcells=new Map(),fbig=[];
  F.forEach((f,i)=>{const i0=Math.floor((f.bb[0]-bx0)/fcs),i1=Math.floor((f.bb[2]-bx0)/fcs),j0=Math.floor((f.bb[1]-by0)/fcs),j1=Math.floor((f.bb[3]-by0)/fcs);
    if((i1-i0+1)*(j1-j0+1)>400){fbig.push(i);return;}for(let j=j0;j<=j1;j++)for(let k=i0;k<=i1;k++){const c=j*FX+k;let a=fcells.get(c);if(!a)fcells.set(c,a=[]);a.push(i);}});
  const locate=(x,y)=>{const i=Math.floor((x-bx0)/fcs),j=Math.floor((y-by0)/fcs);let best=-1,ba=Infinity;
    const test=k=>{const f=F[k];if(f.area>=ba||x<f.bb[0]||x>f.bb[2]||y<f.bb[1]||y>f.bb[3])return;if(arInRing(f.ring,x,y)){best=k;ba=f.area;}};
    if(i>=0&&j>=0&&i<FX&&j<FY){const a=fcells.get(j*FX+i);if(a)for(const k of a)test(k);}for(const k of fbig)test(k);return best;};
  return{F,f2F,faceOf,locate,hFrom,hTo};
}
/** 點放進區域：圖例跨在線上時，看它大部分落在哪一區 */
function arPlace(T,points,G){
  const{F,locate}=T;let inside=0;const online=[];
  const put=(p,k)=>{p._f=k;if(k<0)return;inside++;const f=F[k];// 圖例一律以插入點為準
    // 升旗台（2026-11-22 使用者）：有範圍線圍起來才當那一區的地物；沒有範圍線、只放圖例的（例如落在整片運動場裡）只是點圖例，不當區域屬性
    if(p.k&&/升旗/.test(p.k)&&f.area>AR_FLAG_MAX){f.fac.push(p);return;}
    if(p.add)f.add.push(p);else if(p.fac)f.fac.push(p);else if(p.k){f.all.push(p);if(p.fl)f.fl.push(p);if(!f.kinds.has(p.k))f.kinds.set(p.k,p);}};
  for(const p of points){if(G&&p._x==null){p._x=1;const n=G.nearSeg?G.nearSeg(p.x,p.y,0.005):null;// 5mm 內算壓在線上
      if(n){// 插入點剛好壓在線上：先放著，等兩側都有圖例了，再歸到已經有同種圖例的那一側
        const q=[p.x-n.nx*n.d,p.y-n.ny*n.d];p._on=1;online.push({p,a:locate(q[0]+n.nx*0.01,q[1]+n.ny*0.01),b:locate(q[0]-n.nx*0.01,q[1]-n.ny*0.01)});continue;}}
    put(p,locate(p.x,p.y));}
  for(const o of online){const p=o.p,has=k=>k>=0&&(p.k?F[k].kinds.has(p.k):p.add?F[k].add.length>0:false);
    const k=has(o.a)?o.a:has(o.b)?o.b:(p.fl||p.add)?(o.a>=0?o.a:o.b):-1;// 兩側都沒有同種圖例：地物圖例不算進任何一區（樓層、增建註記照樣歸一側）
    put(p,k);}
  return inside;
}
/** 只要分區（找缺口時試補線用） */
function arSplit(lines,points,tol){const G=arGraph(lines,tol);if(!G.ns)return[];const P=arPrune(G),T=arFaces(G,P.alive);arPlace(T,points.map(p=>Object.assign({},p)));return T.F;}

/** 相連的一串被剪掉的邊只標一次，標在懸空的那一端。
 *  整串加起來短於 minLen（預設 AR_STUB）的不算：線頭多出幾公分、或封閉線在轉角衝出去又折回的小尖刺，紙圖上看不出來 */
const AR_STUB=0.05;
function arChains(G,edges,ok,minLen=AR_STUB){
  const{eU,eV,nX,nY,deg0}=G,par=new Map(),f=x=>{while(par.get(x)!==x){par.set(x,par.get(par.get(x)));x=par.get(x);}return x;};
  const E=edges.filter(e=>!ok||ok(e));
  for(const e of E)for(const v of[eU[e],eV[e]])if(!par.has(v))par.set(v,v);
  for(const e of E){const a=f(eU[e]),b=f(eV[e]);if(a!==b)par.set(a,b);}
  const grp=new Map();
  for(const e of E){const r=f(eU[e]);let g=grp.get(r);if(!g)grp.set(r,g={ends:[],e,es:[]});g.es.push(e);for(const v of[eU[e],eV[e]])if(deg0[v]===1)g.ends.push(v);}
  return[...grp.values()].filter(g=>{if(!(minLen>0))return true;let L=0;for(const e of g.es){L+=Math.hypot(nX[eU[e]]-nX[eV[e]],nY[eU[e]]-nY[eV[e]]);if(L>=minLen)return true;}return false;}).map(g=>{const v=g.ends[0];return{x:v!=null?nX[v]:(nX[eU[g.e]]+nX[eV[g.e]])/2,y:v!=null?nY[v]:(nY[eU[g.e]]+nY[eV[g.e]])/2,ends:g.ends,es:g.es};});
}
/** 放不放得下 1m 的圖例（2026-12-07）：區域裡能不能放一個直徑 d 的圓。
 *  先用矩形公式反推短邊（面積、周長 → 矩形短邊；太圓解不出來用 √面積），≥d 就放得下；
 *  holes 可以是函式（真的要算內切圓才去找島）；不到 d 才算最大內切圓（四分格逐步細分，島的邊界也當邊），救回 L 形這種一邊細、轉角寬的 */
const arRectW=(area,per)=>{const s=per/2,q=s*s-4*area;return q>=0?(s-Math.sqrt(q))/2:Math.sqrt(area);};// 面積、周長當成矩形反推短邊
function arWide(ring,area,per,holes,d){if(arRectW(area,per)>=d)return true;
  if(typeof holes==='function')holes=holes();const R=[ring,...(holes||[])],r=d/2;
  const sd=(x,y)=>{let m=Infinity;for(const g of R)for(let i=0,j=g.length-2;i<g.length;j=i,i+=2){const ax=g[j],ay=g[j+1],dx=g[i]-ax,dy=g[i+1]-ay,L=dx*dx+dy*dy;
      let t=L?((x-ax)*dx+(y-ay)*dy)/L:0;t=t<0?0:t>1?1:t;const ex=ax+t*dx-x,ey=ay+t*dy-y,e=ex*ex+ey*ey;if(e<m)m=e;}
    m=Math.sqrt(m);const inn=arInRing(ring,x,y)&&!(holes||[]).some(h=>arInRing(h,x,y));return inn?m:-m;};
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(let i=0;i<ring.length;i+=2){const x=ring[i],y=ring[i+1];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
  const h0=Math.min(x1-x0,y1-y0)/2||0.01,Q=[];const cell=(x,y,h)=>{const v=sd(x,y);return{x,y,h,v,mx:v+h*Math.SQRT2};};
  for(let x=x0+h0;x<x1+h0;x+=2*h0)for(let y=y0+h0;y<y1+h0;y+=2*h0)Q.push(cell(x,y,h0));
  for(let n=0;Q.length&&n<20000;n++){let bi=0;for(let i=1;i<Q.length;i++)if(Q[i].mx>Q[bi].mx)bi=i;const c=Q[bi];Q[bi]=Q[Q.length-1];Q.pop();
    if(c.v>=r)return true;if(c.mx<r)return false;if(c.h<0.005)continue;const h=c.h/2;
    for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]])Q.push(cell(c.x+a*h,c.y+b*h,h));}
  return false;}
const arInner=f=>{// 區域裡的一點：重心不在裡面就取過重心那條水平線最寬的一段中點
  const r=f.ring;let cx=0,cy=0,a=0;for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){const c=r[j]*r[i+1]-r[i]*r[j+1];a+=c;cx+=(r[j]+r[i])*c;cy+=(r[j+1]+r[i+1])*c;}
  cx/=3*a;cy/=3*a;if(arInRing(r,cx,cy))return[cx,cy];const xs=[];
  for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){const yi=r[i+1],yj=r[j+1];if((yi>cy)!==(yj>cy))xs.push(r[i]+(r[j]-r[i])*(cy-yi)/(yj-yi));}
  xs.sort((p,q)=>p-q);let bw=-1,bx=cx;for(let i=0;i+1<xs.length;i+=2)if(xs[i+1]-xs[i]>bw){bw=xs[i+1]-xs[i];bx=(xs[i]+xs[i+1])/2;}return[bx,cy];};
/** 多邊形和矩形取交集（Sutherland–Hodgman），回傳 {area, bb} */
function arClipBox(ring,b){
  let P=[];for(let i=0;i<ring.length;i+=2)P.push([ring[i],ring[i+1]]);
  const cl=(P,inn,cut)=>{const o=[];for(let i=0;i<P.length;i++){const a=P[i],c=P[(i+1)%P.length],ia=inn(a),ic=inn(c);if(ia)o.push(a);if(ia!==ic)o.push(cut(a,c));}return o;};
  const lx=(v,a,c)=>{const t=(v-a[0])/(c[0]-a[0]);return[v,a[1]+(c[1]-a[1])*t];},ly=(v,a,c)=>{const t=(v-a[1])/(c[1]-a[1]);return[a[0]+(c[0]-a[0])*t,v];};
  P=cl(P,p=>p[0]>=b[0],(a,c)=>lx(b[0],a,c));if(P.length)P=cl(P,p=>p[0]<=b[2],(a,c)=>lx(b[2],a,c));
  if(P.length)P=cl(P,p=>p[1]>=b[1],(a,c)=>ly(b[1],a,c));if(P.length)P=cl(P,p=>p[1]<=b[3],(a,c)=>ly(b[3],a,c));
  if(P.length<3)return{area:0,bb:null};let A=0,x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length];A+=p[0]*q[1]-q[0]*p[1];x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);}
  return{area:Math.abs(A)/2,bb:[x0,y0,x1,y1]};
}

/**
 * lines：[{p:[x0,y0,x1,y1,…], r:邊界種類, ly:圖層, nm:地物名稱, k7:七碼, nw:新圖}]
 * points：[{x,y,k:'H'（房屋）|地物名稱, fl:樓層, add:增建註記, tx:文字, fac:附屬設施}]
 * opt：{tol, gates, withHouse, keep(x,y), frames:[[x0,y0,x1,y1]], pub:[bool], newCells, over, posTol}
 * 回傳 {marks:[{x,y,type,msg,ring,gap,path}], st:統計}
 */
function areaCheck(lines,points,opt){
  opt=Object.assign({tol:0.01,edgeTol:0.001,minArea:0.05,thin:0.15,maxArea:1e5,maxMarks:8000,over:0.2,posTol:0.3},opt||{});
  const tol=opt.tol,t0=Date.now(),marks=[],mark=m=>{if(marks.length<opt.maxMarks)marks.push(m);};
  const keep=opt.keep||(()=>true);
  const frameL=lines.filter(L=>L.r&AR_FRAME);
  lines=areaPrep(lines.filter(L=>!(L.r&AR_FRAME)),opt);// 圖框永遠不當邊界（G02）
  /* ---- 圖框、已出圖 ---- */
  let FB=opt.frames;if(!FB){FB=[];for(const L of frameL){let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(let i=0;i<L.p.length;i+=2){x0=Math.min(x0,L.p[i]);x1=Math.max(x1,L.p[i]);y0=Math.min(y0,L.p[i+1]);y1=Math.max(y1,L.p[i+1]);}if(x1-x0>50&&y1-y0>50)FB.push([x0,y0,x1,y1]);}}
  {const seen=new Set();FB=FB.filter(b=>{const k=b.map(v=>Math.round(v)).join();if(seen.has(k))return false;seen.add(k);return true;});}
  // 已出圖（E01/E02）：圖幅內新圖層的線夠多，不是只有一個圖例或一條線深入幾公分
  const NC=20,newLen=new Map();
  for(const L of lines){if(!L.nw)continue;const p=L.p;for(let i=2;i<p.length;i+=2){const l=Math.hypot(p[i]-p[i-2],p[i+1]-p[i-1]);if(!(l>0))continue;
    const k=Math.floor((p[i]+p[i-2])/2/NC)+','+Math.floor((p[i+1]+p[i-1])/2/NC);newLen.set(k,(newLen.get(k)||0)+l);}}
  const sheetNew=FB.map(b=>{let s=0;for(const[k,l]of newLen){const[i,j]=k.split(',').map(Number),x=(i+.5)*NC,y=(j+.5)*NC;if(x>b[0]&&x<b[2]&&y>b[1]&&y<b[3])s+=l;}return s;});
  const pub=opt.pub||sheetNew.map(s=>s>=(opt.pubLen||500));
  const cellNew=(x,y)=>{const i=Math.floor(x/NC),j=Math.floor(y/NC);let s=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)s+=newLen.get((i+a)+','+(j+b))||0;return s>=15;};
  const boxAt=(x,y)=>{for(let i=0;i<FB.length;i++){const b=FB[i];if(x>b[0]&&x<b[2]&&y>b[1]&&y<b[3])return i;}return-1;};
  const nearFrame=(x,y,d)=>FB.some(b=>(Math.abs(x-b[0])<d||Math.abs(x-b[2])<d)&&y>b[1]-d&&y<b[3]+d||(Math.abs(y-b[1])<d||Math.abs(y-b[3])<d)&&x>b[0]-d&&x<b[2]+d);
  /* 舊圖沿著圖框封口的假邊（2026-11-19）：舊圖的房屋、植被等範圍線跨圖幅時，會沿著圖框邊畫一段封起來，那段不是真的界線。
     兩端都貼在同一條圖框邊上（5cm 內）、而且這條框邊兩側的圖幅都已出圖的線段拿掉（外圍沒有對面圖幅的框邊，封口是真的，不拿）：跨幅的同一棟房子、同一塊地在兩幅裡會合成一區，接邊才比得到兩側屬性；
     原本封閉的屋線在框邊斷開，變成碰到圖框的線頭，接邊也才會逐線比對位置。 */
  if(FB.length){const FT=0.05,XS=[...new Set(FB.flatMap(b=>[b[0],b[2]]))],YS=[...new Set(FB.flatMap(b=>[b[1],b[3]]))];
    const on=(v,A)=>{for(const a of A)if(Math.abs(v-a)<=FT)return a;return null;};
    const both=(a,b)=>a>=0&&b>=0&&a!==b&&pub[a]&&pub[b];
    // 假封口要剛好壓在框上（舊圖裁切的都是 0.000）：兩端都在 5mm 內才算；5cm 會把穿過框邊的極短段或幾乎貼框的真牆也拿掉
    const FA=0.005,onA=(v,A)=>{for(const a of A)if(Math.abs(v-a)<=FA)return a;return null;};
    const along=(x0,y0,x1,y1)=>{const vx=onA(x0,XS);if(vx!=null&&Math.abs(x1-vx)<=FA&&Math.abs(y1-y0)>0.01){const m=(y0+y1)/2;return both(boxAt(vx-1,m),boxAt(vx+1,m));}
      const vy=onA(y0,YS);if(vy!=null&&Math.abs(y1-vy)<=FA&&Math.abs(x1-x0)>0.01){const m=(x0+x1)/2;return both(boxAt(m,vy-1),boxAt(m,vy+1));}return false;};
    // 對面有沒有東西：框邊上各側的觸點（線的頂點貼在框邊上，從哪一側來）和貼框段
    const key=(ax,v)=>ax+':'+Math.round(v*100);const TP=new Map(),AS=[];
    const sideAt=(p,k,ax,v,dir)=>{for(let j=k;j>=0&&j<p.length/2;j+=dir){const d=ax?p[2*j+1]-v:p[2*j]-v;if(Math.abs(d)>FT)return d>0?1:-1;}return 0;};
    for(const L of lines){if(L.r&AR_GATE)continue;const p=L.p,n=p.length/2;
      for(let k=0;k<n;k++){const x=p[2*k],y=p[2*k+1];for(const[ax,A,c,o]of[[0,XS,x,y],[1,YS,y,x]]){const v=on(c,A);if(v==null)continue;
        const sd=sideAt(p,k,ax,v,-1)||sideAt(p,k,ax,v,1);if(!sd)continue;let l=TP.get(key(ax,v));if(!l)TP.set(key(ax,v),l=[]);l.push({s:o,side:sd});
        const sd2=sideAt(p,k,ax,v,1);if(sd2&&sd2!==sd)l.push({s:o,side:sd2});}}}
    const opp=(ax,v,s0,s1,side)=>{const l=TP.get(key(ax,v));if(!l)return false;const a=Math.min(s0,s1),b=Math.max(s0,s1),O=l.filter(t=>t.side!==side);// 對面要碰到這段的兩端，或碰到中間
      return O.some(t=>t.s>a+FT&&t.s<b-FT)||O.some(t=>Math.abs(t.s-a)<=FT)&&O.some(t=>Math.abs(t.s-b)<=FT);};
    const cutAt=[];const out=[];let cut=0;
    for(const L of lines){if(L.r&AR_GATE){out.push(L);continue;}const p=L.p;let cur=[p[0],p[1]],any=false,fs=false;
      for(let i=2;i<p.length;i+=2){let ok=along(p[i-2],p[i-1],p[i],p[i+1]);
        if(ok){const vx=on(p[i-2],XS),ax=vx!=null&&Math.abs(p[i]-vx)<=FT?0:1,v=ax?on(p[i-1],YS):vx,k=i/2-1;
          const side=sideAt(p,k,ax,v,-1)||sideAt(p,k+1,ax,v,1);
          // 整條都貼在同一條框線上的小段（封口被分段畫成獨立的線，例 296800,2767835.886 的 0.435m）也是封口（2026-11-22）
          let all=!side;if(all)for(let j=0;j<p.length;j+=2)if(Math.abs((ax?p[j+1]:p[j])-v)>FT){all=false;break;}
          ok=!!side||all;}// 共用框邊上的封口段一律當假邊（2026-11-20 使用者：完全貼著圖框的屋線視為不存在，兩端變懸空再逐點報）
        if(ok){any=true;cut++;cutAt.push(p[i-2],p[i-1],p[i],p[i+1]);if(cur.length>=4)out.push(Object.assign({},L,{p:cur,fcut:true,fe0:fs,fe1:true}));fs=true;cur=[p[i],p[i+1]];}else cur.push(p[i],p[i+1]);}
      if(!any){out.push(L);continue;}if(cur.length>=4)out.push(Object.assign({},L,{p:cur,fcut:true,fe0:fs,fe1:false}));}
    lines=out;opt.frameCut=cut;opt.frameCutAt=cutAt;}
  /* 階梯方向線（2026-11-20 使用者）：樓梯不計地物、不用註記。樓梯用箭頭或約 1m 一條的樓梯線表示方向，
     箭頭常浮在格子中間、不碰邊界，所以除了邊界有階梯線，區裡面有階梯圖層的線也算樓梯。
     階梯線要佔這區的一大塊（範圍對角線 ≥ 這區的 30%），而且這區不超過 300 m²：
     體育館、中庭這種大區只是入口有幾段樓梯，不能整塊都不報。 */
  const SG=5,stG=new Map();
  for(const L of lines){if(!(L.r&AR_STAIR))continue;const p=L.p;for(let i=0;i<p.length;i+=2){const pts=[[p[i],p[i+1]]];if(i)pts.push([(p[i]+p[i-2])/2,(p[i+1]+p[i-1])/2]);
    for(const[x,y]of pts){const k=Math.floor(x/SG)+','+Math.floor(y/SG);let c=stG.get(k);if(!c)stG.set(k,c=[]);c.push(x,y);}}}
  /* 2026-12-08 使用者：階梯要分範圍線和裡面的圖徵（踏步小橫線、行走方向線）；圖徵在的那塊＝階梯本體，不用圖例。
     階梯範圍線可以和別的線圍出旁邊的區，但不算那一區的地物 → 這區邊界上的階梯線、浮在這區裡的階梯島（holes）裡的線都不算 */
  const arOnRing=(r,x,y,t)=>{for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){const ax=r[j],ay=r[j+1],dx=r[i]-ax,dy=r[i+1]-ay,L=dx*dx+dy*dy;let u=L?((x-ax)*dx+(y-ay)*dy)/L:0;u=u<0?0:u>1?1:u;if(Math.hypot(ax+u*dx-x,ay+u*dy-y)<t)return true;}return false;};
  const stairIn=(f,holes)=>{if(!stG.size||f.area>300)return false;const b=f.bb;let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,n=0;
    for(let i=Math.floor(b[0]/SG);i<=Math.floor(b[2]/SG);i++)for(let j=Math.floor(b[1]/SG);j<=Math.floor(b[3]/SG);j++){const c=stG.get(i+','+j);if(!c)continue;
      for(let k=0;k<c.length;k+=2){const x=c[k],y=c[k+1];if(x<b[0]||x>b[2]||y<b[1]||y>b[3]||!arInRing(f.ring,x,y)||arOnRing(f.ring,x,y,0.05)||holes&&(typeof holes==='function'?(holes=holes()):holes).some(h=>arInRing(h,x,y)||arOnRing(h,x,y,0.05)))continue;n++;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}}
    return n>=2&&Math.hypot(x1-x0,y1-y0)>=0.3*Math.hypot(b[2]-b[0],b[3]-b[1]);};
  const cnt={};const put=(m)=>{cnt[m.type]=(cnt[m.type]||0)+1;mark(m);};
  /* 範圍地物的圖例要放在範圍線圍起來的區裡（2026-12-09 使用者）：例如（空）放到圍牆外、沒有封閉的街道上，以前沒有任何一條會抓 */
  // 只報旁邊 3m 內剛好有一區沒有地物的：不在封閉區的圖例很多是放在和街道連通的院子（另有「和道路相通」管），配上旁邊的空區才確定是放錯邊
  const noFaceK=()=>{const dR=(r,x,y)=>{let m=Infinity;for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){const ax=r[j],ay=r[j+1],dx=r[i]-ax,dy=r[i+1]-ay,L=dx*dx+dy*dy;let u=L?((x-ax)*dx+(y-ay)*dy)/L:0;u=u<0?0:u>1?1:u;m=Math.min(m,Math.hypot(ax+u*dx-x,ay+u*dy-y));}return m;};
    for(const p of points){if(!p.k||p.k==='H'||p._f>=0||p._on)continue;
      let best=null,bd=3;for(const f of emptyF){if(p.x<f.bb[0]-3||p.x>f.bb[2]+3||p.y<f.bb[1]-3||p.y>f.bb[3]+3)continue;const d=dR(f.ring,p.x,p.y);if(d<bd){bd=d;best=f;}}
      if(best)put({x:p.x,y:p.y,type:'stray',msg:`圖例不在封閉範圍裡：${p.k}；旁邊 ${gapTxt(bd)}m 有一區（${best.area<10?best.area.toFixed(1):Math.round(best.area)} m²）沒有地物，可能要放那裡`,ring:best.ring});}};const noFl=[],noFlK=new Map();// noFlK：房屋區（TH 面）編號→noFl 項目（2026-11-30：增建問題併進「沒有樓層註記」）

  /* ---- 0. 土路路口封口：土路（鬆路面）的線頭接在道路、人行道等線上、路口沒封起來的，和對面土路線的線頭配對（12m 內、互為最近），補一條看不見的封口線（懸空的線頭不補，照樣報懸空） ---- */
  const roadTy=L=>{const n=L.nm||'';return/鬆路面|土路/.test(n)?'鬆路面':/人行道/.test(n)?'人行道':'道路';};
  if(opt.roadFill!==false){const E=[],EGm=new Map(),MC=12;
    const SG=new Map(),SC=4,segAt=[];lines.forEach((L,li)=>{const p=L.p;for(let i=2;i<p.length;i+=2){const k=segAt.length;segAt.push([p[i-2],p[i-1],p[i],p[i+1],li]);
      const i0=Math.floor(Math.min(p[i-2],p[i])/SC),i1=Math.floor(Math.max(p[i-2],p[i])/SC),j0=Math.floor(Math.min(p[i-1],p[i+1])/SC),j1=Math.floor(Math.max(p[i-1],p[i+1])/SC);
      if((i1-i0+1)*(j1-j0+1)>2500)continue;for(let a=i0;a<=i1;a++)for(let b=j0;b<=j1;b++){const q=a*1e7+b;let l=SG.get(q);if(!l)SG.set(q,l=[]);l.push(k);}}});
    const touches=(x,y,li)=>{const l=SG.get(Math.floor(x/SC)*1e7+Math.floor(y/SC));if(!l)return false;for(const k of l){const[ax,ay,cx,cy,lj]=segAt[k];if(lj===li)continue;const dx=cx-ax,dy=cy-ay,l2=dx*dx+dy*dy;if(!l2)continue;let t=((x-ax)*dx+(y-ay)*dy)/l2;t=t<0?0:t>1?1:t;if(Math.hypot(ax+dx*t-x,ay+dy*t-y)<=tol)return true;}return false;};
    lines.forEach((L,li)=>{if(!(L.r&(AR_ROAD|AR_WALK))||(L.r&AR_ELEV)||L.p.length<4||roadTy(L)!=='鬆路面')return;const p=L.p,n=p.length,ty=roadTy(L);
      for(const[x,y]of[[p[0],p[1]],[p[n-2],p[n-1]]]){const k=E.length;E.push({x,y,li,ty,r:L.r&(AR_ROAD|AR_WALK),nm:L.nm});const q=Math.floor(x/MC)*1e7+Math.floor(y/MC);let a=EGm.get(q);if(!a)EGm.set(q,a=[]);a.push(k);}});
    const nbr=(e,f)=>{for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=EGm.get((Math.floor(e.x/MC)+a)*1e7+Math.floor(e.y/MC)+b);if(l)for(const k of l)f(E[k]);}};
    // 和同種線的線頭接在一起的（只是線斷開）不算路口
    const cont=E.map(e=>{if(!touches(e.x,e.y,e.li))return true;/* 懸空的線頭不補 */let c=false;nbr(e,o=>{if(o!==e&&o.li!==e.li&&o.ty===e.ty&&Math.hypot(o.x-e.x,o.y-e.y)<=tol)c=true;});return c;});
    const best=E.map((e,i)=>{if(cont[i])return null;let b=null,bd=MC;nbr(e,o=>{const j=E.indexOf(o);if(o===e||o.li===e.li||o.ty!==e.ty||cont[j])return;const d=Math.hypot(o.x-e.x,o.y-e.y);if(d>tol&&d<bd){bd=d;b=o;}});return b;});
    const nm=[];E.forEach((e,i)=>{const b=best[i];if(!b)return;const j=E.indexOf(b);if(best[j]!==e||j<i)return;nm.push({p:[e.x,e.y,b.x,b.y],r:e.r,nm:e.nm,mouth:true});});
    lines=lines.concat(nm);opt._mouths=nm.length;}
  /* ---- 0b. 植被圖層的散線：封閉 4 點以上、長度超過 3m、或兩端都接在其他線上的＝拿來當範圍線（圖層用錯）→ 照樣當範圍線，另外報；其餘是炸開的圖例碎片，當圖例 ---- */
  const vegBad=[];
  if((opt.veg||[]).length){const SG=new Map(),SC=4,seg=[];lines.forEach((L,li)=>{const p=L.p;for(let i=2;i<p.length;i+=2){const k=seg.length;seg.push([p[i-2],p[i-1],p[i],p[i+1]]);
      const i0=Math.floor(Math.min(p[i-2],p[i])/SC),i1=Math.floor(Math.max(p[i-2],p[i])/SC),j0=Math.floor(Math.min(p[i-1],p[i+1])/SC),j1=Math.floor(Math.max(p[i-1],p[i+1])/SC);
      if((i1-i0+1)*(j1-j0+1)>2500)continue;for(let a=i0;a<=i1;a++)for(let b=j0;b<=j1;b++){const q=a*1e7+b;let l=SG.get(q);if(!l)SG.set(q,l=[]);l.push(k);}}});
    const touch=(x,y)=>{const l=SG.get(Math.floor(x/SC)*1e7+Math.floor(y/SC));if(!l)return false;for(const k of l){const[ax,ay,cx,cy]=seg[k],dx=cx-ax,dy=cy-ay,l2=dx*dx+dy*dy;if(!l2)continue;let t=((x-ax)*dx+(y-ay)*dy)/l2;t=t<0?0:t>1?1:t;if(Math.hypot(ax+dx*t-x,ay+dy*t-y)<=Math.max(tol,0.05))return true;}return false;};
    const add=[];for(const v of opt.veg){const a=v.p,n=a.length/2,closed=n>=4&&Math.hypot(a[0]-a[a.length-2],a[1]-a[a.length-1])<0.01;
      if(closed||v.L>3||(touch(a[0],a[1])&&touch(a[a.length-2],a[a.length-1]))){add.push({p:a,r:AR_OTHER,nm:v.nm});vegBad.push(v);}
      else{let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(let i=0;i<a.length;i+=2){x0=Math.min(x0,a[i]);x1=Math.max(x1,a[i]);y0=Math.min(y0,a[i+1]);y1=Math.max(y1,a[i+1]);}points.push({x:(x0+x1)/2,y:(y0+y1)/2,k:v.k});}}
    lines=lines.concat(add);}
  /* ---- 0c. 註記、圖例、文字圖層上畫的一般線段（不是圖塊、不是文字）：有圍成封閉就當範圍線，另報圖層用錯；懸空的會被剪掉，不影響 ---- */
  if((opt.odd||[]).length)lines=lines.concat(opt.odd.map(o=>({p:o.p,r:AR_OTHER|AR_FREE,nm:o.nm,ly:o.ly,odd:true,oh:!!o.h})));
  /* ---- 1. 一般拓樸（不含圖框） ---- */
  const G=arGraph(lines,tol,opt.edgeTol);
  if(!G.ns)return{marks:[],st:{seg:0,ms:Date.now()-t0}};
  /* ---- 道路封口（2026-12-24 使用者，員山路486巷底那條 2.535m）：只拿道路、人行道邊線建網，找「橋」——
     拿掉這條線，兩邊各自還有封閉的街廓（剪掉懸空線後還剩的橋，兩邊一定都有圈）。連續的橋併成一段，總長 ≤ 15m 才報 ---- */
  const capM=[];if(opt.roadcap!==false){const RL=lines.filter(L=>!(L.r&(AR_ELEV|AR_FRAME))&&!L.odd);/* 街廓的邊：道路、人行道、房屋、圍牆、地類界…都算（街廓不一定靠路邊線圍） */
    const GR=RL.length?arGraph(RL,AR_EXACT,AR_EXACT):null;/* 只用嚴格容差：5cm 容差會把 486 巷北邊 4.3cm 的縫接起來，兩街廓就不只一條相連 */if(GR&&GR.ns&&GR.NE){const al=arPrune(GR).alive,{NN:n,NE:m,eU:u,eV:v,aS:s0,aE:ae,nX:x,nY:y}=GR;
      const disc=new Int32Array(n).fill(-1),low=new Int32Array(n),pe=new Int32Array(n).fill(-1),it=new Int32Array(n),br=new Uint8Array(m),dg=new Int32Array(n);let tm=0;
      for(let e=0;e<m;e++)if(al[e]){dg[u[e]]++;dg[v[e]]++;}
      for(let r=0;r<n;r++){if(disc[r]>=0||!dg[r])continue;disc[r]=low[r]=tm++;it[r]=s0[r];const S=[r];
        while(S.length){const w=S[S.length-1];if(it[w]<s0[w+1]){const e=ae[it[w]++];if(!al[e]||e===pe[w])continue;const o=u[e]===w?v[e]:u[e];
            if(disc[o]<0){disc[o]=low[o]=tm++;pe[o]=e;it[o]=s0[o];S.push(o);}else if(disc[o]<low[w])low[w]=disc[o];}
          else{S.pop();const e=pe[w];if(e>=0){const p=u[e]===w?v[e]:u[e];if(low[w]<low[p])low[p]=low[w];if(low[w]>disc[p])br[e]=1;}}}}
      const seen=new Uint8Array(m);
      const isRd=e=>{const L=RL[GR.eL[e]];return L&&(L.r&(AR_ROAD|AR_WALK));};
      for(let e0=0;e0<m;e0++){if(!br[e0]||seen[e0]||!isRd(e0))continue;seen[e0]=1;const ch=[e0];
        for(const side of[0,1]){let e=e0,w=side?v[e0]:u[e0];// 沿度數 2 的點往兩頭接
          while(dg[w]===2){let nx=-1;for(let k=s0[w];k<s0[w+1];k++){const f=ae[k];if(f!==e&&al[f]){nx=f;break;}}if(nx<0||!br[nx]||seen[nx]||!isRd(nx))break;seen[nx]=1;side?ch.push(nx):ch.unshift(nx);w=u[nx]===w?v[nx]:u[nx];e=nx;}}
        let len=0;for(const e of ch)len+=Math.hypot(x[u[e]]-x[v[e]],y[u[e]]-y[v[e]]);if(len>15||len<1)continue;/* 1m 以下多半是房屋和房屋碰在一起的小接點，不是封巷口 */
        let h=len/2,px=x[u[ch[0]]],py=y[u[ch[0]]];let nd=ch.length>1?((u[ch[0]]===u[ch[1]]||u[ch[0]]===v[ch[1]])?v[ch[0]]:u[ch[0]]):u[ch[0]];const P=[x[nd],y[nd]];
        for(const e of ch){nd=u[e]===nd?v[e]:u[e];P.push(x[nd],y[nd]);}
        for(const e of ch){const l=Math.hypot(x[u[e]]-x[v[e]],y[u[e]]-y[v[e]]);if(h<=l){const t=l?h/l:0;px=x[u[e]]+(x[v[e]]-x[u[e]])*t;py=y[u[e]]+(y[v[e]]-y[u[e]])*t;break;}h-=l;}
        capM.push({x:px,y:py,type:'roadcap',msg:`路邊線封口：這條 ${len.toFixed(2)} m 的路邊線是兩個街廓之間唯一的連接（巷口被封住？）`,path:P});}}}
  const{nX,nY,eU,eV,eR,deg0,aS,aE,NN,NE,X0,Y0,X1,Y1,R,cells,bx0,by0,NX,NY,cs}=G;
  const P=arPrune(G),alive=P.alive;
  {const seen=new Set();for(let e=0;e<NE;e++){if(!alive[e])continue;const li=G.eL[e],L=lines[li];if(!L||!L.odd||seen.has(li))continue;seen.add(li);
    put({x:(nX[eU[e]]+nX[eV[e]])/2,y:(nY[eU[e]]+nY[eV[e]])/2,type:'oddly',msg:`範圍線用錯圖層：這條線畫在 ${L.nm||L.ly}（${L.oh?'樓層、房屋註記':'圖例、文字'}圖層），有圍成封閉，已當成範圍線；應改成範圍類圖層`});}}
  // 高架道路的線段（格網），用來判斷「碰到高架」
  const EV=[],EG=new Map(),EC=10;
  for(const L of lines){if(!(L.r&AR_ELEV))continue;const p=L.p;for(let i=2;i<p.length;i+=2){const k=EV.length;EV.push([p[i-2],p[i-1],p[i],p[i+1]]);
    const i0=Math.floor(Math.min(p[i-2],p[i])/EC),i1=Math.floor(Math.max(p[i-2],p[i])/EC),j0=Math.floor(Math.min(p[i-1],p[i+1])/EC),j1=Math.floor(Math.max(p[i-1],p[i+1])/EC);
    if((i1-i0+1)*(j1-j0+1)>400)continue;for(let a=i0;a<=i1;a++)for(let b=j0;b<=j1;b++){const q=a*1e7+b;let l=EG.get(q);if(!l)EG.set(q,l=[]);l.push(k);}}}
  const evNear=(x,y)=>{const l=EG.get(Math.floor(x/EC)*1e7+Math.floor(y/EC));if(!l)return[];return l;};
  const nearElev=(x,y,d)=>{for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const l=EG.get((Math.floor(x/EC)+a)*1e7+Math.floor(y/EC)+b);if(!l)continue;for(const k of l){const[ax,ay,cx,cy]=EV[k],dx=cx-ax,dy=cy-ay,l2=dx*dx+dy*dy;if(!l2)continue;let t=((x-ax)*dx+(y-ay)*dy)/l2;t=t<0?0:t>1?1:t;if(Math.hypot(ax+dx*t-x,ay+dy*t-y)<=d)return true;}}return false;};
  // 單線水溝（五碼小水溝＝七碼單線水）也是範圍線：線頭搭在它上面不算懸空（它自己不參與圍區，因為很少自己圍成一圈）
  const DG=new Map(),DC=20,DS=[];for(const a of (opt.ditch||[]))for(let i=2;i<a.length;i+=2){const k=DS.length;DS.push([a[i-2],a[i-1],a[i],a[i+1]]);
    for(let x=Math.floor(Math.min(a[i-2],a[i])/DC);x<=Math.floor(Math.max(a[i-2],a[i])/DC);x++)for(let y=Math.floor(Math.min(a[i-1],a[i+1])/DC);y<=Math.floor(Math.max(a[i-1],a[i+1])/DC);y++){const g=x*1e7+y;let l=DG.get(g);if(!l)DG.set(g,l=[]);l.push(k);}}
  const nearDitch=(x,y,d)=>{const l=DG.get(Math.floor(x/DC)*1e7+Math.floor(y/DC));if(!l)return false;for(const k of l){const[ax,ay,cx,cy]=DS[k],dx=cx-ax,dy=cy-ay,l2=dx*dx+dy*dy;let t=l2?((x-ax)*dx+(y-ay)*dy)/l2:0;t=t<0?0:t>1?1:t;if(Math.hypot(ax+dx*t-x,ay+dy*t-y)<=d)return true;}return false;};
  // 橋是雙線線型（鋼筋混凝土橋，兩條平行線），真正的端點在兩條線中間：路接在正中間是對的（使用者 2026-12-30，299968.439 2766435.062）
  const BG=new Map(),BS=[],BC=10;const brAdd=a=>{for(let i=2;i<a.length;i+=2){if(Math.hypot(a[i]-a[i-2],a[i+1]-a[i-1])<1e-6)continue;const k=BS.length;BS.push([a[i-2],a[i-1],a[i],a[i+1]]);
    for(let x=Math.floor((Math.min(a[i-2],a[i])-1)/BC);x<=Math.floor((Math.max(a[i-2],a[i])+1)/BC);x++)for(let y=Math.floor((Math.min(a[i-1],a[i+1])-1)/BC);y<=Math.floor((Math.max(a[i-1],a[i+1])+1)/BC);y++){const g=x*1e7+y;let l=BG.get(g);if(!l)BG.set(g,l=[]);l.push(k);}}};
  for(const L of lines)if(!(L.r&(AR_ELEV|AR_FRAME))&&/橋/.test(L.nm||L.ly||''))brAdd(L.p);
  const midBridge=(x,y)=>{const l=BG.get(Math.floor(x/BC)*1e7+Math.floor(y/BC));if(!l)return false;const H=[];
    for(const k of l){const[ax,ay,cx,cy]=BS[k],dx=cx-ax,dy=cy-ay,n=Math.hypot(dx,dy);let t=((x-ax)*dx+(y-ay)*dy)/(n*n);if(t*n<-0.03||(t-1)*n>0.03)continue;t=t<0?0:t>1?1:t;
      const fx=ax+dx*t-x,fy=ay+dy*t-y,q=Math.hypot(fx,fy);if(q<0.03||q>0.75)continue;H.push([fx,fy,dx/n,dy/n]);}
    return H.some((a,i)=>H.some((b,j)=>j>i&&Math.abs(a[2]*b[3]-a[3]*b[2])<0.05&&Math.hypot(a[0]+b[0],a[1]+b[1])<0.04));};
  const freeEnd=v=>!nearFrame(nX[v],nY[v],0.5)&&!nearElev(nX[v],nY[v],0.3)&&!nearDitch(nX[v],nY[v],0.05)&&!midBridge(nX[v],nY[v]);// 碰到圖框、高架、單線水溝、雙線橋中間的端點都不算懸空
  // 平面道路、人行道不可跨越高架道路（要在高架處中斷）
  if(EV.length){const seen=[];for(const L of lines){if(!(L.r&(AR_ROAD|AR_WALK))||(L.r&AR_ELEV)||L.mouth)continue;const p=L.p;
    for(let i=2;i<p.length;i+=2){const ax=p[i-2],ay=p[i-1],rx=p[i]-ax,ry=p[i+1]-ay,Ls=Math.hypot(rx,ry);if(Ls<1e-6)continue;const cand=new Set();
      const i0=Math.floor(Math.min(ax,p[i])/EC),i1=Math.floor(Math.max(ax,p[i])/EC),j0=Math.floor(Math.min(ay,p[i+1])/EC),j1=Math.floor(Math.max(ay,p[i+1])/EC);
      if((i1-i0+1)*(j1-j0+1)>400)continue;for(let a=i0;a<=i1;a++)for(let b=j0;b<=j1;b++){const l=EG.get(a*1e7+b);if(l)for(const k of l)cand.add(k);}
      for(const k of cand){const[bx,by,cx,cy]=EV[k],qx=cx-bx,qy=cy-by,d=rx*qy-ry*qx;if(Math.abs(d)<1e-12)continue;const wx=bx-ax,wy=by-ay,t=(wx*qy-wy*qx)/d,v=(wx*ry-wy*rx)/d;
        const Lq=Math.hypot(qx,qy);if(t<0||t>1||v<0||v>1||v*Lq<=tol||(1-v)*Lq<=tol)continue;
        const x=ax+rx*t,y=ay+ry*t;if(Math.hypot(x-p[0],y-p[1])<=0.3||Math.hypot(x-p[p.length-2],y-p[p.length-1])<=0.3)continue;/* 停在高架線上（線的頭尾）是正常的 */if(seen.some(q=>Math.hypot(q[0]-x,q[1]-y)<1))continue;seen.push([x,y]);
        put({x,y,type:'elevcross',msg:`平面${L.nm||'道路'}跨越高架道路（應在高架處中斷）`});}}}}
  // 自由線：道路、人行道懸空要報（圖框邊、作業範圍外、碰到高架的不算；高架道路自己的橋頭不算）
  for(const c of arChains(G,P.cut,e=>(eR[e]&(AR_ROAD|AR_WALK))&&!(eR[e]&~(AR_ROAD|AR_WALK)))){
    const ends=c.ends.filter(freeEnd);if(!ends.length)continue;const v=ends[0];
    put({x:nX[v],y:nY[v],type:'roadfree',msg:'道路／人行道線懸空（不可單獨存在，須搭接其他範圍線）'});}
  // 地類界、田埂也不得以自由線存在
  for(const c of arChains(G,P.cut,e=>eR[e]===(AR_OTHER|AR_LB))){
    const ends=c.ends.filter(freeEnd);if(!ends.length)continue;const v=ends[0];
    put({x:nX[v],y:nY[v],type:'lbfree',msg:'地類界懸空（不得以自由線存在，須搭接其他範圍線）'});}
  // 增建線懸空（B02）
  const addFree=arChains(G,P.cut,e=>eR[e]===AR_ADD&&!lines[G.eL[e]].k7);
  for(const c of addFree){const ends=c.ends.filter(freeEnd);if(!ends.length)continue;put({x:nX[ends[0]],y:nY[ends[0]],type:'addline',msg:'增建線有自由端點（突出房屋、沒有接住）'});}
  const T=arFaces(G,alive),F=T.F,{f2F,faceOf,locate,hFrom}=T;
  const inside=arPlace(T,points,G);
  // 施工中道路懸空不報（2026-12-16 使用者：還沒完工，草漯）：線頭旁邊的區裡有「施工中」字、或邊界有 Q 線（Q4 施工中）
  {const W=new Set();for(const q of opt.wip||[]){const k=locate(q[0],q[1]);if(k>=0)W.add(k);}
    const wipNear=(x,y)=>{for(const[dx,dy]of[[0.3,0],[-0.3,0],[0,0.3],[0,-0.3]]){const k=locate(x+dx,y+dy);if(k>=0&&(W.has(k)||(F[k].rl[AR_Q]||0)>0))return true;}return false;};
    for(let i=marks.length-1;i>=0;i--){const m=marks[i];if(m.type==='roadfree'&&wipNear(m.x,m.y))marks.splice(i,1);}}
  /* 階梯本體（2026-12-09 使用者）：本體是最外圍的範圍線，裡面踏步線只是方向；多重偏移在頭尾留下不到 1m、或切成三角的小格也是階梯。
     先認得一定是階梯的格（踏步夾出的一階、階梯線過半），再往隔著階梯線相鄰、面積不比它大的小格擴（頭尾的零頭）；10 m² 以下的也算（緩衝平臺是樓梯的一部分，2026-12-09） */
  const stBody=new Set();
  for(const f of F)if((f.rl[AR_STAIR]||0)>=f.per*0.5||f.stRuns>=2)stBody.add(f.id);
  for(let it=0,add=1;add&&it<20;it++){add=0;
    for(const f of F){if(stBody.has(f.id)||!f.rl[AR_STAIR]||f.area>60)continue;
      for(const h of f.hs){if(!(eR[h>>1]&AR_STAIR))continue;const o=f2F[faceOf[h^1]];if(o>=0&&stBody.has(o)&&f.area<=Math.max(F[o].area*1.2,10)){stBody.add(f.id);add=1;break;}}}}
  const emptyF=[];
  // 通風口：字壓到的幾區裡，最小的那一區就是（字比範圍寬，會壓到旁邊的地，旁邊的照查）
let ventS=null;const ventF=()=>{if(ventS)return ventS;ventS=new Set();const ok=k=>k>=0&&F[k].area>=0.5&&F[k].area<=100&&!F[k].kinds.size&&!F[k].add.length;
    for(const v of opt.vents||[]){let b=null;const at=(x,y)=>{const k=locate(x,y);if(ok(k)&&(!b||F[k].area<b.area))b=F[k];};
      for(let i=0;i<v.length;i+=2)at(v[i],v[i+1]);if(!b)for(let i=2;i<v.length;i+=2)for(const[dx,dy]of[[1.3,0],[-1.3,0],[0,1.3],[0,-1.3]])at(v[i]+dx,v[i+1]+dy);/* 字寫在旁邊 */if(b)ventS.add(b.id);}return ventS;};

  /* ---- 2. 房屋拓樸：只用房屋線（不借其他線、不借增建線；七碼屋頂增建算永久） ---- */
  const hR=L=>L.r&(AR_HOUSE|AR_TEMP)?L.r&(AR_HOUSE|AR_TEMP):L.k7?AR_HOUSE:AR_ADD;
  const hAll=lines.filter(L=>L.r&(AR_HOUSE|AR_TEMP|AR_ADD)).map(L=>({p:L.p,r:hR(L),fe0:L.fe0,fe1:L.fe1})).concat(lines.filter(L=>((L.r&AR_Q)||(L.odd&&L.oh))&&!(L.r&(AR_HOUSE|AR_TEMP|AR_ADD))).map(L=>({p:L.p,r:AR_OTHER})));// Q 線也算：看不清楚用 Q 線封閉的房屋不算未封閉
  const GA=arGraph(hAll,tol,opt.edgeTol);let TA=null;
  if(GA.ns){const PA=arPrune(GA);// 房屋未封閉：只算房屋線和增建線，不借圍牆、道路、地類界、圖框
    for(const c of arChains(GA,PA.cut,e=>GA.eR[e]&AR_HOUSE))put({x:c.x,y:c.y,type:'open',msg:'永久性房屋線沒有封閉（只能用房屋線，不借圍牆、道路、地類界或圖框）'});
    TA=arFaces(GA,PA.alive);}
  {// 臨時性、建築中房屋：可以和牆系線（圍牆、柵欄…）接成封閉
    const GW=arGraph(hAll.concat(lines.filter(L=>(L.r&AR_WALL)&&!(L.r&(AR_HOUSE|AR_TEMP|AR_ADD))).map(L=>({p:L.p,r:AR_OTHER}))),tol,opt.edgeTol);
    if(GW.ns){const PW=arPrune(GW);for(const c of arChains(GW,PW.cut,e=>(GW.eR[e]&AR_TEMP)&&!(GW.eR[e]&AR_HOUSE)))put({x:c.x,y:c.y,type:'open',msg:'臨時性／建築中房屋線沒有封閉（可借牆系線，不借道路、地類界或圖框）'});}}
  const hLines=hAll.filter(L=>L.r!==AR_ADD);
  // 七碼作業圖（2026-12-15 使用者）：增建線自己圍出的區＝增建範圍，裡面要有樓層註記和增建註記（立製畫增建範圍時一定會把樓層註記也放進去）
  let TAd=null;if(opt.k7){const aL=lines.filter(L=>L.k7&&(L.r&AR_ADD)).map(L=>({p:L.p,r:AR_ADD}));if(aL.length){const G2=arGraph(aL,tol,opt.edgeTol);if(G2.ns){const P2=arPrune(G2);TAd=arFaces(G2,P2.alive);}}}
  const inAdd=(x,y)=>!!TAd&&TAd.locate(x,y)>=0;
  const GH=arGraph(hLines,tol,opt.edgeTol);let TH=null;
  if(GH.ns){const PH=arPrune(GH);
    // 關掉增建線（五碼）後才出現的缺口（B03）
    const openA=marks.filter(m=>m.type==='open');
    for(const c of arChains(GH,PH.cut,e=>GH.eR[e]&AR_HOUSE)){if(openA.some(m=>c.ends.some(v=>Math.hypot(GH.nX[v]-m.x,GH.nY[v]-m.y)<0.05)||Math.hypot(c.x-m.x,c.y-m.y)<0.05))continue;
      if(c.es.every(e=>{const x=(GH.nX[GH.eU[e]]+GH.nX[GH.eV[e]])/2,y=(GH.nY[GH.eU[e]]+GH.nY[GH.eV[e]])/2;return openA.some(m=>Math.hypot(x-m.x,y-m.y)<0.05);}))continue;
      put({x:c.x,y:c.y,type:'openadd',msg:'關掉增建線後，房屋線沒有封閉（房屋要用房屋線自己封閉）'});}
    TH=arFaces(GH,PH.alive);
    // 樓層（H01–H04、B04）：房屋線自己圍出的區域裡只能有一種永久樓層
    const fps=points.filter(p=>p.fl);for(const p of fps){const k=TH.locate(p.x,p.y);p._h=k;}
    // 房屋沒封閉造成的「樓層註記在房屋外」不重報（2026-12-16 使用者：草漯 4R、1B 都在房屋裡卻報在外面——其實是房屋線差一點沒接上，已經報了房屋未封閉）：
    // 把房屋線的懸空線頭接到 3m 內最近的房屋線，再圍一次；註記落在補好的房屋裡就不報
    let TB=null;const bridged=(x,y)=>{if(TB===null){TB=false;const{NN,aS,aE,eU,eV,nX,nY}=GH,BR=[],R=3;
        for(let v=0;v<NN;v++){if(aS[v+1]-aS[v]!==1)continue;const x0=nX[v],y0=nY[v];let bd=R,bx=0,by=0;
          for(let e=0;e<GH.NE;e++){const a=eU[e],b=eV[e];if(a===v||b===v)continue;const ax=nX[a],ay=nY[a],dx=nX[b]-ax,dy=nY[b]-ay;
            if(Math.min(ax,ax+dx)>x0+bd||Math.max(ax,ax+dx)<x0-bd||Math.min(ay,ay+dy)>y0+bd||Math.max(ay,ay+dy)<y0-bd)continue;
            const L2=dx*dx+dy*dy;let t=L2?((x0-ax)*dx+(y0-ay)*dy)/L2:0;t=Math.max(0,Math.min(1,t));const px=ax+t*dx,py=ay+t*dy,d=Math.hypot(px-x0,py-y0);if(d<bd&&d>1e-6){bd=d;bx=px;by=py;}}
          if(bd<R)BR.push({p:[x0,y0,bx,by],r:AR_HOUSE});}
        if(BR.length){const G2=arGraph(hLines.concat(BR),tol,opt.edgeTol);if(G2.ns){const P2=arPrune(G2);TB=arFaces(G2,P2.alive);}}}
      return !!TB&&TB.locate(x,y)>=0;};
    const byF=new Map();for(const p of fps){if(p._h<0){if(TA&&TA.locate(p.x,p.y)>=0)continue;/* 靠增建線才圍得起來的房屋：已列關增建後缺口 */if(bridged(p.x,p.y))continue;if(p.cx!=null&&TH.locate(p.cx,p.cy)>=0)continue;/* 2026-12-16 使用者：樓層註記的插入點就是中心，只看中心在不在房屋裡；字有沒有壓到邊線不管 */{const k=locate(p.x,p.y);if(k>=0){const f=F[k],hl=(f.rl[AR_HOUSE]||0)+(f.rl[AR_TEMP]||0)+(f.rl[AR_ADD]||0);if(f.area<=opt.maxArea&&hl>=0.85*f.per)continue;}}/* 立製偷懶只放屬性、沒畫自己的房屋線，四周被別的房子包住（2026-12-16 草漯 1B：這區邊界 9 成以上是房屋／增建線）＝當在房屋裡 *//* 字壓在房屋線上：字的中心或邊緣有一部分在房屋裡就算（2026-12-16 草漯 1B） */put({x:p.x,y:p.y,type:'floorout',msg:`樓層註記 ${p.fl} 不在永久房屋範圍內`});continue;}let a=byF.get(p._h);if(!a)byF.set(p._h,a=[]);a.push(p);}
    const flR=p=>{const m=/(\d+)R/i.exec(p.fl);return m?m[1]+'R':null;};// 只比地上樓層（R）；地下室（B）等可以同區
    for(const[k,a0]of byF){const a=a0.filter(flR);const s=new Map();for(const p of a)s.set(flR(p),(s.get(flR(p))||0)+1);if(s.size<2)continue;
      const mk=[...s].sort((x,y)=>x[1]-y[1])[0][0],p=a.find(q=>flR(q)===mk),o=a.slice().sort((x,y)=>Math.hypot(x.x-p.x,x.y-p.y)-Math.hypot(y.x-p.x,y.y-p.y)).find(q=>flR(q)!==mk);
      // 有增建線時分得開＝五碼關增建後才衝突（B04）；連增建線都分不開＝永久樓層衝突（H01–H03）
      const sep=TA&&TA.locate(p.x,p.y)!==TA.locate(o.x,o.y);
      const ty=sep?'flooradd':'floor',msg=sep?`關掉增建線後樓層衝突：${[...s.keys()].join('＋')}（不同樓層要用永久房屋線分開，增建線不能代替）`:`永久樓層衝突：${[...s.keys()].join('＋')} 在同一個房屋封閉區（分棟線不算分界）`;
      const d=Math.hypot(o.x-p.x,o.y-p.y);put({x:p.x,y:p.y,type:ty,msg,ring:TH.F[k].ring,path:d<=60?[p.x,p.y,o.x,o.y]:null});}
    // 樓梯間、水塔間（2026-12-01 使用者）：屋頂的 6R 只靠增建線和 5R 分開（關增建後 5R＋6R 衝突），外業會把它兩側的增建線改成永久房屋線；
    // 改了以後，旁邊被這幾條線切出來的區如果只有增建註記（M1、T…）沒有樓層註記＝問題，先列出來。只看小的（≤ 60 m²）、樓層是那一區最高的
    if(TA){const RT=60,seen=new Set();
      for(const[k,a0]of byF){const a=a0.filter(flR);if(new Set(a.map(flR)).size<2)continue;const mx=Math.max(...a.map(p=>parseInt(flR(p))));
        for(const p of a){if(parseInt(flR(p))!==mx)continue;const ka=TA.locate(p.x,p.y);if(ka<0||TH.locate(p.x,p.y)!==k)continue;const f=TA.F[ka];if(f.area>RT||seen.has(ka))continue;
          if(a.every(q=>q===p||TA.locate(q.x,q.y)===ka))continue;// 同一區（增建線也沒分開）＝永久樓層衝突，不是這種
          const segs=[];for(const h of f.hs){const e=h>>1;if(GA.eR[e]===AR_ADD)segs.push({p:[GA.nX[GA.eU[e]],GA.nY[GA.eU[e]],GA.nX[GA.eV[e]],GA.nY[GA.eV[e]]],r:AR_HOUSE});}
          if(!segs.length)continue;seen.add(ka);
          const B=[f.bb[0]-40,f.bb[1]-40,f.bb[2]+40,f.bb[3]+40],near=L=>{const q=L.p;for(let i=0;i<q.length;i+=2)if(q[i]>=B[0]&&q[i]<=B[2]&&q[i+1]>=B[1]&&q[i+1]<=B[3])return true;return false;};
          const G2=arGraph(hLines.filter(near).concat(segs),tol,opt.edgeTol);if(!G2.ns)continue;const P2=arPrune(G2),T2=arFaces(G2,P2.alive),own=T2.locate(p.x,p.y),hit=new Set();
          for(const sg of segs){const q=sg.p,l=Math.hypot(q[2]-q[0],q[3]-q[1]);if(l<1e-6)continue;const mx2=(q[0]+q[2])/2,my2=(q[1]+q[3])/2,nx=-(q[3]-q[1])/l*0.05,ny=(q[2]-q[0])/l*0.05;
            for(const kk of[T2.locate(mx2+nx,my2+ny),T2.locate(mx2-nx,my2-ny)])if(kk>=0&&kk!==own)hit.add(kk);}
          for(const kk of hit){const g=T2.F[kk];if(g.area<0.5)continue;const inG=q=>q.x>=g.bb[0]&&q.x<=g.bb[2]&&q.y>=g.bb[1]&&q.y<=g.bb[3]&&T2.locate(q.x,q.y)===kk;
            const isB=q=>q.add&&/^B\d/.test(q.tx||''),ad=points.filter(q=>q.add&&!isB(q)&&inG(q)),fl=points.filter(q=>(q.fl||isB(q))&&inG(q));/* B1＝地下室，算建物屬性 */if(fl.length)continue;
            const c=arInner(g);if(TH.locate(c[0],c[1])!==k)continue;/* 原本就在同一棟房屋裡的才算（房子外、中庭不算） */
            if(!ad.length){if(2*g.area/g.per<0.3||points.some(q=>!q.add&&!q.fl&&inG(q)))continue;/* 太細的縫、有其他圖例的不算 */
              put({x:c[0],y:c[1],type:'roofsplit',msg:`樓梯間／水塔間（${p.fl}）旁的增建線改成永久房屋線後，這一區沒有增建註記也沒有樓層註記`,ring:g.ring,path:[c[0],c[1],p.x,p.y]});continue;}
            put({x:c[0],y:c[1],type:'roofsplit',msg:`樓梯間／水塔間（${p.fl}）旁的增建線改成永久房屋線後，這一區只剩增建註記（${[...new Set(ad.map(q=>q.tx))].join('、')}）沒有樓層註記`,ring:g.ring,path:[c[0],c[1],p.x,p.y]});}}}}
    // 增建線越出永久房屋（B02，五碼）：房屋區＝房屋線圍出、裡面有房屋註記的區（被一圈房屋圍起來的空地不算）
    const HP=lines.filter(L=>(L.r&(AR_HOUSE|AR_TEMP))&&L.p.length>=8&&Math.hypot(L.p[0]-L.p[L.p.length-2],L.p[1]-L.p[L.p.length-1])<=Math.max(tol,0.001)).map(L=>{const p=L.p;let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(let i=0;i<p.length;i+=2){x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i]);y0=Math.min(y0,p[i+1]);y1=Math.max(y1,p[i+1]);}return{p,bb:[x0,y0,x1,y1]};});
    const inHousePoly=(x,y)=>HP.some(h=>x>=h.bb[0]&&x<=h.bb[2]&&y>=h.bb[1]&&y<=h.bb[3]&&arInRing(h.p,x,y));
    const hasH=new Set(),realH=new Set(),addIn=new Map();for(const p of points)if(p.k==='H'||p.add){const k=TH.locate(p.x,p.y);if(k<0)continue;hasH.add(k);
      if(p.k==='H'||p.tl||/^B\d/.test(p.tx||''))realH.add(k);else{let a=addIn.get(k);if(!a)addIn.set(k,a=new Set());a.add(p.t0||p.tx||'增建');}}// B1＝地下室；臨時性房屋圖層（93120、93130 TXT，白色 T）上的字＝房屋註記，都算建物屬性（藍色 a增建 的 T 是增建）
    // 2026-12-01 使用者：房屋線圍出的範圍只有增建註記（M1…）沒有樓層註記也要報（例：新畫的樓梯間把一排 M1 切成好幾格）
    for(const[k,a]of addIn){if(realH.has(k))continue;const f=TH.F[k];if(f.area<2||f.area>opt.maxArea||2*f.area/f.per<0.5)continue;const c=arInner(f);if(!inHousePoly(c[0],c[1]))continue;
      if((opt.notes||[]).some(q=>q[0]>=f.bb[0]&&q[0]<=f.bb[2]&&q[1]>=f.bb[1]&&q[1]<=f.bb[3]&&arInRing(f.ring,q[0],q[1])))continue;
      if(points.some(q=>(q.fac||q.k&&q.k!=='H')&&q.x>=f.bb[0]&&q.x<=f.bb[2]&&q.y>=f.bb[1]&&q.y<=f.bb[3]&&TH.locate(q.x,q.y)===k))continue;/* 有其他圖例（立體停車場、設施…）＝那就是它的屬性 */
      noFl.push({c,f,k,sup:[],ad:[...a]});}
    if(TAd)for(let k=0;k<TAd.F.length;k++){const f=TAd.F[k];if(f.area<2||f.area>opt.maxArea||2*f.area/f.per<0.5)continue;
      const inF=q=>q.x>=f.bb[0]&&q.x<=f.bb[2]&&q.y>=f.bb[1]&&q.y<=f.bb[3]&&TAd.locate(q.x,q.y)===k;
      const fl=points.filter(q=>(q.fl||q.tl||/^B\d/.test(q.tx||''))&&inF(q)),ad=points.filter(q=>q.add&&!q.tl&&!/^B\d/.test(q.tx||'')&&inF(q));
      if(fl.length&&ad.length)continue;const c=arInner(f),A=f.area<10?f.area.toFixed(1):Math.round(f.area);
      if(fl.length)put({x:c[0],y:c[1],type:'noadd',msg:`增建範圍沒有增建屬性（只有樓層 ${[...new Set(fl.map(q=>q.fl||q.tx))].join('、')}）（${A} m²）`,ring:f.ring});
      else put({x:c[0],y:c[1],type:'nofloor',msg:ad.length?`增建範圍只有增建註記（${[...new Set(ad.map(q=>q.t0||q.tx))].join('、')}），沒有樓層屬性（${A} m²）`:`增建範圍沒有樓層屬性，也沒有增建屬性（${A} m²）`,ring:f.ring});}
    // 房屋線圍出的範圍，裡面沒有房屋（樓層）註記、也沒有其他地物圖例（不是中庭空地）：最後再看有沒有已經報成「沒有屬性」
    for(let k=0;k<TH.F.length;k++){if(hasH.has(k))continue;const f=TH.F[k];if(f.area<2||f.area>opt.maxArea||2*f.area/f.per<0.5)continue;
      const c=arInner(f);if(!inHousePoly(c[0],c[1]))continue;if((opt.notes||[]).some(q=>q[0]>=f.bb[0]&&q[0]<=f.bb[2]&&q[1]>=f.bb[1]&&q[1]<=f.bb[3]&&arInRing(f.ring,q[0],q[1])))continue;// 只看在某一棟房屋的封閉線裡面的（房子之間圍出的空地、中庭不算）
      const tk=T.locate(c[0],c[1]);if(tk>=0){const g=T.F[tk];if(g.kinds.size||g.fac.length)continue;}const it={c,f,k,sup:[]};noFl.push(it);noFlK.set(k,it);}
    {const out=[];for(const L of lines){if(!(L.r&AR_ADD)||L.k7||(L.r&(AR_HOUSE|AR_TEMP)))continue;const p=L.p;
      for(let i=2;i<p.length;i+=2){const dx=p[i]-p[i-2],dy=p[i+1]-p[i-1],l=Math.hypot(dx,dy);if(l<0.3)continue;const mx=(p[i]+p[i-2])/2,my=(p[i+1]+p[i-1])/2,nx=-dy/l*0.05,ny=dx/l*0.05;
        const ka=TH.locate(mx+nx,my+ny),kb=TH.locate(mx-nx,my-ny);if(hasH.has(ka)||hasH.has(kb))continue;
        // 2026-11-30：增建線所在的房屋區本身沒有樓層註記（例如新畫的房屋把舊房屋切開，剩下的那塊沒註記）＝根本原因是「沒有樓層註記」，先記在那一區，不另報越出
        const nf=noFlK.get(ka)||noFlK.get(kb);if(nf){nf.sup.push({x:mx,y:my,type:'addline',msg:'增建線越出永久房屋範圍'});continue;}
        out.push([mx,my]);}}
      const used=new Set();for(let i=0;i<out.length;i++){if(used.has(i))continue;used.add(i);for(let j=i+1;j<out.length;j++)if(!used.has(j)&&Math.hypot(out[j][0]-out[i][0],out[j][1]-out[i][1])<3)used.add(j);
        put({x:out[i][0],y:out[i][1],type:'addline',msg:'增建線越出永久房屋範圍'});}}
  }

  /* ---- 3. 增建線找不到增建註記（B01）：相連的一組增建線，圍到的各區裡至少一區要有增建註記
     （增建線旁邊沒加蓋、維持原樓層的區塊本來就沒有增建註記，所以不逐段要求兩側） ---- */
  {const ae=[];for(let e=0;e<NE;e++)if(alive[e]&&eR[e]===AR_ADD&&!lines[G.eL[e]].k7)ae.push(e);
    for(const c of arChains(G,ae,null,0)){let ok=false;
      for(const e of c.es){const x0=nX[eU[e]],y0=nY[eU[e]],x1=nX[eV[e]],y1=nY[eV[e]],l=Math.hypot(x1-x0,y1-y0);if(l<1e-6)continue;
        const mx=(x0+x1)/2,my=(y0+y1)/2,nx=-(y1-y0)/l*0.02,ny=(x1-x0)/l*0.02;// 往兩邊各偏 2cm 找區（島狀的增建框外側也找得到）
        for(const k of[locate(mx+nx,my+ny),locate(mx-nx,my-ny)])if(k>=0&&F[k].add.length){ok=true;break;}if(ok)break;}
      if(ok)continue;const e=c.es[Math.floor(c.es.length/2)],mk={x:(nX[eU[e]]+nX[eV[e]])/2,y:(nY[eU[e]]+nY[eV[e]])/2,type:'addside',msg:'增建線找不到增建註記（這組增建線圍到的區域都沒有增建註記）'};
      // 2026-11-30：整組增建線都在「沒有樓層註記」的房屋區裡＝一起報在那一區
      if(TH&&noFlK.size){let nf=null,all=true;for(const e2 of c.es){const k=TH.locate((nX[eU[e2]]+nX[eV[e2]])/2,(nY[eU[e2]]+nY[eV[e2]])/2),it=noFlK.get(k);if(!it){all=false;break;}nf=nf||it;}if(all&&nf){nf.sup.push(mk);continue;}}
      put(mk);}}

  /* ---- 4. 一區兩種屬性、和道路相通、增建註記位置、空白區 ---- */
  const gapR=opt.gapMax||3;
  // 懸空端點歸到所在的區（柵欄、牆、駁坎、土坎等可懸空的線，端點不當缺口）
  for(let v=0;v<NN;v++){if(deg0[v]!==1)continue;let fr=false;for(let k=aS[v];k<aS[v+1];k++)if(eR[aE[k]]&AR_FREE)fr=true;const k=locate(nX[v],nY[v]);if(k<0)continue;if(fr)(F[k].fends||(F[k].fends=[])).push(v);else(F[k].ends||(F[k].ends=[])).push(v);
    for(let q=aS[v];q<aS[v+1];q++)if(eR[aE[q]]&(AR_ROAD|AR_WALK)){(F[k].rends||(F[k].rends=[])).push(v);break;}}
  const nearK=(x,y)=>{// 最近的幾條不同線上的點
    const L=[];const i0=Math.max(0,Math.floor((x-gapR-bx0)/cs)),i1=Math.min(NX-1,Math.floor((x+gapR-bx0)/cs)),j0=Math.max(0,Math.floor((y-gapR-by0)/cs)),j1=Math.min(NY-1,Math.floor((y+gapR-by0)/cs));const seen=new Set();
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const a=cells.get(j*NX+i);if(!a)continue;for(const s of a){if(seen.has(s))continue;seen.add(s);const ax=X0[s],ay=Y0[s],dx=X1[s]-ax,dy=Y1[s]-ay,l2=dx*dx+dy*dy;let t=((x-ax)*dx+(y-ay)*dy)/l2;t=t<0?0:t>1?1:t;
      const qx=ax+dx*t,qy=ay+dy*t,d=Math.hypot(qx-x,qy-y);if(d<=tol||d>gapR)continue;L.push({d,x2:qx,y2:qy});}}
    L.sort((a,b)=>a.d-b.d);const out=[];for(const c of L){if(out.some(o=>Math.hypot(o.x2-c.x2,o.y2-c.y2)<0.05))continue;out.push(c);if(out.length>=4)break;}return out;};
  // 先找真正的線頭（懸空端點）：一般線頭 → 加上柵欄、籬、牆等可懸空線的線頭；都找不到才用區域轉角離別條線近的地方（兩條線平行很近時容易挑錯，所以放最後）
  const findGap=(f,mode,tk)=>findGap1(f,mode,tk,false,false)||((f.fends||[]).length?findGap1(f,mode,tk,true,false):null)||findGap1(f,mode,tk,false,true)||((f.fends||[]).length?findGap1(f,mode,tk,true,true):null);
  const findGap1=(f,mode,tk,useFree,vtx)=>{
    const C=[];for(const v of useFree?(f.ends||[]).concat(f.fends):f.ends||[])for(const n of nearK(nX[v],nY[v]))C.push({x:nX[v],y:nY[v],x2:n.x2,y2:n.y2,d:n.d});
    if(vtx){const seenV=new Set();for(const h of f.hs){const v=hFrom(h);if(seenV.has(v))continue;seenV.add(v);const n=nearK(nX[v],nY[v])[0];if(n&&n.d<=2)C.push({x:nX[v],y:nY[v],x2:n.x2,y2:n.y2,d:n.d});}}
    if(!C.length)return null;C.sort((a,b)=>a.d-b.d);if(C.length>120)C.length=120;
    const seg=e=>({p:[nX[eU[e]],nY[eU[e]],nX[eV[e]],nY[eV[e]]],r:eR[e]});
    const base=[];for(const h of f.hs)base.push(seg(h>>1));
    {const i0=Math.max(0,Math.floor((f.bb[0]-bx0)/cs)),i1=Math.min(NX-1,Math.floor((f.bb[2]-bx0)/cs)),j0=Math.max(0,Math.floor((f.bb[1]-by0)/cs)),j1=Math.min(NY-1,Math.floor((f.bb[3]-by0)/cs));const seen=new Set();
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const a=cells.get(j*NX+i);if(!a)continue;for(const q of a){if(seen.has(q))continue;seen.add(q);const mx=(X0[q]+X1[q])/2,my=(Y0[q]+Y1[q])/2;
        if(mx<f.bb[0]||mx>f.bb[2]||my<f.bb[1]||my>f.bb[3])continue;if(arInRing(f.ring,mx,my))base.push({p:[X0[q],Y0[q],X1[q],Y1[q]],r:R[q]});}}}
    let full=true;
    const ok=SF=>{if(mode==='mix'){let mx=0;for(const g of SF)mx=Math.max(mx,g.kinds.size);return full?mx<=1:mx<f.kinds.size;}
      if(mode==='roadk'){const G2=SF.filter(g=>g.kinds.has(tk));return G2.length>0&&G2.every(g=>g.kinds.size===1&&g.area<f.area*0.9);}// 補上缺口後，這種地物自己成區、不和別種同區
      const g=SF.find(g=>g.kinds.size);if(!g)return false;return((g.rl[AR_ROAD]||0)+(g.rl[AR_WALK]||0))<g.per*0.5&&g.area<f.area*0.9;};
    const test=set=>ok(arSplit(base.concat(set.map(c=>({p:[c.x,c.y,c.x2,c.y2],r:AR_OTHER}))),f.all,tol));
    if(!test(C)){if(mode!=='mix'||f.kinds.size<3)return null;full=false;if(!test(C))return null;}
    for(const c of C)if(test([c]))return Object.assign({all:[c]},c);
    if(C.length<2)return null;
    let set=C.slice();for(let i=set.length-1;i>=0&&set.length>1;i--){const t=set.slice(0,i).concat(set.slice(i+1));if(test(t))set=t;}
    return Object.assign({all:set},set[0]);};
  // 指示線：從缺口附近的地物經缺口指到另一側；不拉到遠處無關地物（超過 30m 就只畫缺口兩側各 3m）
  const LMAX=30;
  const pathOf=(f,c,mode)=>{const mx=c?(c.x+c.x2)/2:null,my=c?(c.y+c.y2)/2:null;
    const near=k=>{let b=null,bd=Infinity;for(const p of f.all)if(k==null||p.k===k){const d=Math.hypot(p.x-mx,p.y-my);if(d<bd){bd=d;b=p;}}return b;};
    const clip=(p)=>{const dx=p.x-mx,dy=p.y-my,L=Math.hypot(dx,dy);return L<=LMAX?[p.x,p.y]:[mx+dx/L*3,my+dy/L*3];};
    if(mode==='mix'){const ks=[...f.kinds.keys()];
      if(!c){const a=f.kinds.get(ks[0]),b=f.kinds.get(ks[1]);return Math.hypot(a.x-b.x,a.y-b.y)<=LMAX?[a.x,a.y,b.x,b.y]:null;}
      const Pk=ks.map(near).sort((a,b)=>Math.hypot(a.x-mx,a.y-my)-Math.hypot(b.x-mx,b.y-my));
      return[...clip(Pk[0]),mx,my,...clip(Pk[1])];}
    const A=near(null),dx=mx-A.x,dy=my-A.y,L=Math.hypot(dx,dy)||1;return[...clip(A),mx,my,mx+dx/L*3,my+dy/L*3];};
  const gapTxt=d=>d<0.1?d.toFixed(3):d.toFixed(2);
  const crossPt=(f,ba,bb)=>{// 兩幅交界上、在區域裡的一點
      let x0,y0,x1,y1;if(Math.abs(ba[2]-bb[0])<1||Math.abs(ba[0]-bb[2])<1){const x=Math.abs(ba[2]-bb[0])<1?ba[2]:ba[0];x0=x1=x;y0=Math.max(ba[1],bb[1],f.bb[1]);y1=Math.min(ba[3],bb[3],f.bb[3]);}
      else{const y=Math.abs(ba[3]-bb[1])<1?ba[3]:ba[1];y0=y1=y;x0=Math.max(ba[0],bb[0],f.bb[0]);x1=Math.min(ba[2],bb[2],f.bb[2]);}
      {const L=Math.hypot(x1-x0,y1-y0),n=Math.min(400,Math.max(2,Math.ceil(L/0.25))),ins=[];
        for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,y=y0+(y1-y0)*i/n;if(arInRing(f.ring,x,y)&&locate(x,y)===f.id)ins.push([x,y]);}
        if(ins.length)return ins[Math.floor(ins.length/2)];}
      // 取樣沒碰到（區域在框邊上很窄）：用區域邊界和框線的交點，取在區內、最長的一段的中點
      const vert=x0===x1,r=f.ring,T=[vert?y0:x0,vert?y1:x1];
      for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){const ax=r[j],ay=r[j+1],bx=r[i],by=r[i+1];
        if(vert){if((ax-x0)*(bx-x0)<0){const t=ay+(by-ay)*(x0-ax)/(bx-ax);if(t>y0&&t<y1)T.push(t);}}else if((ay-y0)*(by-y0)<0){const t=ax+(bx-ax)*(y0-ay)/(by-ay);if(t>x0&&t<x1)T.push(t);}}
      T.sort((a,b)=>a-b);let best=null,bl=0;
      for(let i=0;i+1<T.length;i++){const m=(T[i]+T[i+1])/2,x=vert?x0:m,y=vert?m:y0;if(T[i+1]-T[i]>bl&&arInRing(r,x,y)&&locate(x,y)===f.id){bl=T[i+1]-T[i];best=[x,y];}}
      return best;};
  const mixF=new Set(),edgeF=new Set();
  // 被圖框切開的區：每一幅裡各自只有一種地物、但相鄰兩幅不同 → 是接邊不合，不報一區兩種屬性／相通（交給下面的接邊檢查）
  if(FB.length)for(const f of F){if(f.kinds.size<2)continue;const parts=[];
    for(let i=0;i<FB.length;i++){const b=FB[i];if(!pub[i]||b[2]<f.bb[0]||b[0]>f.bb[2]||b[3]<f.bb[1]||b[1]>f.bb[3])continue;const c=arClipBox(f.ring,b);if(!c.bb||c.bb[2]-c.bb[0]<opt.over||c.bb[3]-c.bb[1]<opt.over)continue;
      const k=new Set();for(const p of f.all)if(p.x>b[0]&&p.x<b[2]&&p.y>b[1]&&p.y<b[3]&&!(opt.entry&&opt.entry.has(p.k)))k.add(p.k);parts.push({k,b});}
    if(parts.length<2||!parts.every(p=>p.k.size<=1))continue;
    const nr=(u,v)=>Math.abs(u-v)<1;let hit=false;// 要有一對相鄰、地物不同、而且區域真的跨過兩幅交界的
    for(let a=0;a<parts.length&&!hit;a++)for(let c=a+1;c<parts.length&&!hit;c++){const A=parts[a],B=parts[c];if(!A.k.size||!B.k.size||[...A.k][0]===[...B.k][0])continue;
      const adj=(nr(A.b[2],B.b[0])||nr(A.b[0],B.b[2]))&&A.b[1]<B.b[3]&&B.b[1]<A.b[3]||(nr(A.b[3],B.b[1])||nr(A.b[1],B.b[3]))&&A.b[0]<B.b[2]&&B.b[0]<A.b[2];
      if(adj&&crossPt(f,A.b,B.b))hit=true;}
    if(hit)edgeF.add(f.id);}
  for(const f of F){const rl=b=>f.rl[b]||0;
    if(f.all.length&&!f.all.some(p=>keep(p.x,p.y)))continue;// 作業範圍外的不用找
    if(edgeF.has(f.id)){mixF.add(f.id);continue;}
    if(f.kinds.size>1&&FB.length){// 有兩種以上地物、而且有線頭斷在圖框上：區域是從圖框缺口漏過去的 → 接邊（範圍線在圖框處不接）
      const fe=[...(f.ends||[]),...(f.fends||[])].filter(v=>nearFrame(nX[v],nY[v],0.3)&&keep(nX[v],nY[v]));
      if(fe.length){mixF.add(f.id);const done=[];for(const v of fe){const x=nX[v],y=nY[v];if(done.some(q=>Math.hypot(q[0]-x,q[1]-y)<1))continue;done.push([x,y]);
        put({x,y,type:'edge',msg:`接邊：範圍線在圖框處不接（區內${[...f.kinds.keys()].map(k=>k==='H'?'房屋':k).join('＋')}從這裡漏過圖框）`,ring:f.ring});}continue;}}
    if(f.kinds.has('H')&&opt.withHouse)for(const k of opt.withHouse)f.kinds.delete(k);// 七碼寺廟（卍）可以和樓層註記同區
    if(opt.entry&&opt.entry.size&&f.kinds.size){// 停車場出入口（2026-11-30）：只有它＝當地物，不算和道路相通；和空地同區＝空地那區
      const en=[...f.kinds.keys()].filter(k=>opt.entry.has(k));if(en.length){const oth=[...f.kinds.keys()].filter(k=>!opt.entry.has(k));
        if(!oth.length)f.entOnly=true;else if(oth.every(k=>/空地|停車場/.test(k)))for(const k of en)f.kinds.delete(k);}}// 停車場裡畫出入口也可以
    if(f.kinds.size>1&&opt.bigKinds){const big=[...f.kinds.keys()].filter(k=>opt.bigKinds.has(k));
      if(big.length){mixF.add(f.id);const oth=[...f.kinds.keys()].filter(k=>!opt.bigKinds.has(k)).map(k=>k==='H'?'房屋':k),p=f.kinds.get(big[0]);
        const g=findGap(f,'mix');
        const water=big.some(k=>/池|濕地/.test(k)),dNear=(x,y)=>(opt.ditch||[]).some(a=>{for(let i=2;i<a.length;i+=2){const ax=a[i-2],ay=a[i-1],dx=a[i]-ax,dy=a[i+1]-ay,l2=dx*dx+dy*dy;let t=l2?((x-ax)*dx+(y-ay)*dy)/l2:0;t=t<0?0:t>1?1:t;if(Math.hypot(ax+dx*t-x,ay+dy*t-y)<=1)return true;}return false;});
        if(g&&water&&g.all.every(c=>dNear((c.x+c.x2)/2,(c.y+c.y2)/2)))continue;// 水溝接進水體，外框在那裡斷開是正常的
        if(g)put({x:g.x,y:g.y,type:'facility',msg:`大型設施沒有用範圍線包起來：${big.join('、')}（和${oth.join('、')}同區，缺口 ${g.all.map(c=>gapTxt(c.d)).join('、')}m）`,ring:f.ring,gap:g.all.flatMap(c=>[c.x,c.y,c.x2,c.y2]),path:pathOf(f,g,'mix')});
        else put({x:p.x,y:p.y,type:'facility',msg:`大型設施沒有用範圍線包起來：${big.join('、')}（和${oth.join('、')}同區）`,ring:f.ring});continue;}}
    if(opt.roadFill!==false&&f.all.some(p=>!opt.entry||!opt.entry.has(p.k))&&2*f.area/f.per<=8){// 停車場出入口本來就畫在路上// 路面（窄長、周邊大多是同一種道路線）裡的圖例都是放錯的
      const by={},src=new Set();for(const h of f.hs){const e=h>>1;if(!lines[G.eL[e]].mouth)src.add(G.eL[e]);if(!(eR[e]&(AR_ROAD|AR_WALK))||(eR[e]&AR_ELEV))continue;const L=lines[G.eL[e]],t=roadTy(L);by[t]=(by[t]||0)+Math.hypot(nX[eU[e]]-nX[eV[e]],nY[eU[e]]-nY[eV[e]]);}
      const top=Object.entries(by).sort((a,b)=>b[1]-a[1])[0];
      const wMax={人行道:4,鬆路面:6,道路:6};// 路面寬度上限（2×面積÷周長）：太寬的多半是被道路線圍起來的綠地、廣場
      if(top&&top[0]==='鬆路面'&&top[1]>=f.per*0.6&&2*f.area/f.per<=wMax[top[0]]&&src.size>=2&&f.hs.some(h=>f2F[faceOf[h^1]]>=0)){/* 一條封閉線自己圍起來的、或整圈浮在別區裡的島（花台、植栽槽）不是路面 */mixF.add(f.id);for(const p of f.all)if(!opt.entry||!opt.entry.has(p.k))put({x:p.x,y:p.y,type:'onroad',msg:`圖例在${top[0]}上：${p.k==='H'?'房屋':p.k}（${top[0]}補上路口後填滿，裡面不該有圖例）`,ring:f.ring});continue;}}
    let nextSurf=0;if(f.kinds.size>1&&rl(AR_ROAD)+rl(AR_WALK)>=f.per*0.5){// 道路線另一邊就是沒有圖例的窄長路面（例如街廓外圈的人行道甜甜圈）→ 這區在路面外，不是和道路同區
      for(const h of f.hs){const e=h>>1;if(!(eR[e]&(AR_ROAD|AR_WALK)))continue;const g=f2F[faceOf[h^1]];if(g<0)continue;const o=F[g];
        if(!o.kinds.size&&!o.add.length&&2*o.area/o.per<=8)nextSurf+=Math.hypot(nX[eU[e]]-nX[eV[e]],nY[eU[e]]-nY[eV[e]]);}}
    if(f.kinds.size>1&&rl(AR_ROAD)+rl(AR_WALK)>=f.per*0.5&&(f.rends||[]).length&&nextSurf<(rl(AR_ROAD)+rl(AR_WALK))*0.5){// 道路／人行道線有開口伸進這區才算相通；道路線自己封閉（例如街廓內圈人行道）就當一般區// 道路／人行道圍成的大區裡有好幾種地物：每種各自和道路相通（各找各的缺口）
      mixF.add(f.id);for(const k of f.kinds.keys()){if(opt.entry&&opt.entry.has(k))continue;/* 停車場出入口接道路不算相通 */const nm=k==='H'?'房屋':k,g=findGap(f,'roadk',k);
        if(g)put({x:g.x,y:g.y,type:'road',msg:`${nm}和道路／人行道相通（缺口 ${g.all.map(c=>gapTxt(c.d)).join('、')}m）`,ring:f.ring,gap:g.all.flatMap(c=>[c.x,c.y,c.x2,c.y2])});
        else{const p=f.all.find(q=>q.k===k);put({x:p.x,y:p.y,type:'road',msg:`${nm}和道路／人行道同區（找不到 3m 內的缺口：可能少畫範圍線，或圖例放錯區）`,ring:f.ring});}}
      continue;}
    if(f.kinds.size>1){mixF.add(f.id);const names=[...f.kinds.keys()].map(k=>k==='H'?'房屋':k),g=findGap(f,'mix');
      const rEnd=g&&(f.rends||[]).find(v=>g.all.some(c=>Math.hypot(nX[v]-c.x,nY[v]-c.y)<0.01||Math.hypot(nX[v]-c.x2,nY[v]-c.y2)<0.01));
      if(rEnd!=null){const L=lines[G.eL[aE[aS[rEnd]]]]||{},t=/人行道/.test(L.nm||'')?'人行道':/鬆路面/.test(L.nm||'')?'鬆路面道路':'道路';
        put({x:g.x,y:g.y,type:'road',msg:`${t}沒有封閉（缺口 ${g.all.map(c=>gapTxt(c.d)).join('、')}m）：${names.join('＋')}從這裡相通`,ring:f.ring,gap:g.all.flatMap(c=>[c.x,c.y,c.x2,c.y2]),path:pathOf(f,g,'mix')});}
      else if(g)put({x:g.x,y:g.y,type:'mix',msg:`一區兩種屬性：${names.join('＋')}（缺口 ${g.all.map(c=>gapTxt(c.d)).join('、')}m）`,ring:f.ring,gap:g.all.flatMap(c=>[c.x,c.y,c.x2,c.y2]),path:pathOf(f,g,'mix')});
      else{// 找不到缺口：先找插入點跑到範圍外的圖例（離邊界 1m 內，線的另一側是同種地物或沒有地物）
        const r=f.ring,stray=[];
        for(const p of f.all){let bd=1.0,bq=null;for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){const ax=r[j],ay=r[j+1],dx=r[i]-ax,dy=r[i+1]-ay,l2=dx*dx+dy*dy;if(!l2)continue;
            let t=((p.x-ax)*dx+(p.y-ay)*dy)/l2;t=t<0?0:t>1?1:t;const qx=ax+dx*t,qy=ay+dy*t,d=Math.hypot(qx-p.x,qy-p.y);if(d<bd){bd=d;bq=[qx,qy];}}
          if(!bq||bd<1e-6)continue;const ux=(bq[0]-p.x)/bd,uy=(bq[1]-p.y)/bd,k=locate(bq[0]+ux*0.05,bq[1]+uy*0.05);if(k<0||k===f.id)continue;const o=F[k];
          if(o.kinds.has(p.k))stray.push({p,d:bd,same:true});}// 只算對面是同種地物的（圖例從自己那區跑出來）；對面沒有地物的（例如緊貼人行陸橋）不報
        {const allIn=k=>f.all.filter(p=>p.k===k).every(p=>stray.some(s=>s.p===p));for(let i=stray.length-1;i>=0;i--)if(!allIn(stray[i].p.k))stray.splice(i,1);}// 這區裡同種圖例還有別的、不在邊界旁：這種是這區本來的地物，不是跑出來的
        for(const s of stray)put({x:s.p.x,y:s.p.y,type:'stray',msg:`圖例插入點跑到範圍外：${s.p.k==='H'?'房屋':s.p.k}（${s.d<0.01?'壓在邊界線上':'離邊界 '+gapTxt(s.d)+'m'}，線的另一側${s.same?'是同種地物':'沒有地物'}）`,ring:f.ring});
        const rest=new Set(f.all.filter(p=>!stray.some(s=>s.p===p)).map(p=>p.k));if(stray.length&&rest.size<=1)continue;
        const cntK=new Map();for(const p of f.all)cntK.set(p.k,(cntK.get(p.k)||0)+1);const mk=[...cntK].sort((x,y)=>x[1]-y[1])[0][0],a=f.all.find(p=>p.k===mk);
        put({x:a.x,y:a.y,type:'mix',msg:'一區兩種屬性：'+names.join('＋')+'（找不到 3m 內的缺口：可能少畫地類界，或圖例壓在線上）',ring:f.ring,path:pathOf(f,null,'mix')});}continue;}
    if(f.kinds.size&&!f.entOnly&&(f.ends||[]).length&&rl(AR_ROAD)+rl(AR_WALK)>=f.per*0.5){const g=findGap(f,'road');
      if(g){mixF.add(f.id);const nm=[...f.kinds.keys()].map(k=>k==='H'?'房屋':k).join('＋');put({x:g.x,y:g.y,type:'road',msg:`${nm}和道路／人行道相通（缺口 ${g.all.map(c=>gapTxt(c.d)).join('、')}m）`,ring:f.ring,gap:g.all.flatMap(c=>[c.x,c.y,c.x2,c.y2]),path:pathOf(f,g,'road')});continue;}}
    if(f.add.length&&!f.kinds.has('H')&&(f.kinds.size||rl(AR_HOUSE)+rl(AR_TEMP)+rl(AR_ADD)<f.per*0.5)){const p=f.add[0];
      put({x:p.x,y:p.y,type:'addout',msg:'增建註記不在房屋／增建範圍裡'+(f.kinds.size?'（和'+[...f.kinds.keys()][0]+'同區）':''),ring:f.ring});continue;}
    if(f.kinds.size||f.add.length||f.fac.length)continue;
    const ptIn=L=>(L||[]).some(q=>q[0]>=f.bb[0]&&q[0]<=f.bb[2]&&q[1]>=f.bb[1]&&q[1]<=f.bb[3]&&arInRing(f.ring,q[0],q[1]));
    if(ptIn(opt.ftxt))continue;// 文字代替圖例（候車亭、通風設備…）
    if(rl(AR_PBR)>=f.per*0.2||ptIn(opt.pbn))continue;// 行人陸橋橋面
    if(ventF().has(f.id))continue;// 通風口
    // 溝渠不用地物（使用者 2026-12-30，二十八張溝兩邊是圍牆、柵欄，靠邊線認不出來）：區裡有流向箭頭就是水；只有溝名的，太寬（40m 以上）不算，怕是字壓到旁邊的地
    {const W=(opt.waters||[]).filter(q=>q[0]>=f.bb[0]&&q[0]<=f.bb[2]&&q[1]>=f.bb[1]&&q[1]<=f.bb[3]&&arInRing(f.ring,q[0],q[1]));if(W.some(q=>q[2])||W.length&&arRectW(f.area,f.per)<40)continue;}
    if(f.area<opt.minArea||f.area>opt.maxArea||2*f.area/f.per<opt.thin)continue;
    // 門內（2026-11-26 使用者）：門和門之間當作有一條看不見的範圍線，門內圍起來的區（圍牆、柵欄、房屋、門…）沒有地物也要報；
    // 門內有路名＝門內也是道路的一部分，道路不用放地物，不報
    const gateIn=rl(AR_GATE)>0;
    if(gateIn){if((opt.rnames||[]).some(q=>q[0]>=f.bb[0]&&q[0]<=f.bb[2]&&q[1]>=f.bb[1]&&q[1]<=f.bb[3]&&arInRing(f.ring,q[0],q[1])))continue;
      if(f.area<3||rl(AR_GATE)>f.per*0.5||2*f.area/f.per<0.5)continue;// 門的圖例自己圍出來的小格、雙線圍牆中間的細縫不算
      if(rl(AR_ADD)>0||rl(AR_TEMP)>=f.per*0.5||stBody.has(f.id)||rl(AR_WALK)+rl(AR_ROAD)>=f.per*0.2)continue;}
    // 2026-12-07 使用者：圍成一個面就要有地物，不再要求房屋線過半；不到 1m 寬的細縫（圖例放不下）不報；道路（路線過半、或有路名）、水域不用地物
    else if(rl(AR_ADD)>0||rl(AR_TEMP)>=f.per*0.5||stBody.has(f.id)||rl(AR_WALK)+rl(AR_ROAD)>=f.per*0.5||rl(AR_WATER)>=f.per*0.5||rl(AR_DITCH)>=f.per*0.5&&arRectW(f.area,f.per)<2
      ||(opt.rnames||[]).some(q=>q[0]>=f.bb[0]&&q[0]<=f.bb[2]&&q[1]>=f.bb[1]&&q[1]<=f.bb[3]&&arInRing(f.ring,q[0],q[1])))continue;
    {// 區裡面浮著的島（沒接到外圈的封閉線，例如增建圈）也是這區的邊界，一起算
      let per=f.per;const rr={};const ri=b=>(f.rl[b]||0)+(rr[b]||0);
      for(const g of F){if(g===f||g.area>=f.area||g.bb[0]<f.bb[0]||g.bb[2]>f.bb[2]||g.bb[1]<f.bb[1]||g.bb[3]>f.bb[3])continue;
        if(!arInRing(f.ring,g.ring[0],g.ring[1]))continue;
        per+=g.per;for(const k in g.rl)rr[k]=(rr[k]||0)+g.rl[k];}
      if(per>f.per&&(ri(AR_ADD)>0||ri(AR_TEMP)-(rr[AR_TEMP]||0)>=f.per*0.5||ri(AR_WALK)+ri(AR_ROAD)>=per*0.5||(!gateIn&&ri(AR_GATE)>0)))continue;}
    if(!gateIn&&!arWide(f.ring,f.area,f.per,()=>F.filter(g=>g!==f&&g.area<f.area&&g.bb[0]>=f.bb[0]&&g.bb[2]<=f.bb[2]&&g.bb[1]>=f.bb[1]&&g.bb[3]<=f.bb[3]&&arInRing(f.ring,g.ring[0],g.ring[1])).map(g=>g.ring),1))continue;// 放不下 1m 圖例的細縫不報
    if(stairIn(f,()=>F.filter(g=>g!==f&&g.area<f.area&&g.bb[0]>=f.bb[0]&&g.bb[2]<=f.bb[2]&&g.bb[1]>=f.bb[1]&&g.bb[3]<=f.bb[3]&&arInRing(f.ring,g.ring[0],g.ring[1])).map(g=>g.ring)))continue;// 裡面有樓梯方向線（箭頭、樓梯線）＝樓梯
    emptyF.push(f);const c=arInner(f);put({x:c[0],y:c[1],type:'empty',msg:(gateIn?'門內':'')+`沒有屬性的區域（${f.area<10?f.area.toFixed(1):Math.round(f.area)} m²）`+(gateIn?'：門和門之間視為有範圍線，門內要放地物（空地、花圃…）':''),ring:f.ring});}

  noFaceK();
  /* ---- 5. 接邊：圖框切開的區域，兩側都要有屬性且一致（E09，不看距離，以拓樸為準）
     永久和增建分開比（2026-11-19）：五碼交圖時增建線會關掉，
     (a) 房屋：用關掉增建線的房屋區（TH）比兩側樓層註記，整棟同樓層就對，註記在不在增建線內都沒關係；
     (b) 增建：用房屋＋增建線的區（TA），只比邊界有增建線的區兩側的增建註記；
     (c) 其他：一般區（F）裡在房屋裡面的跳過，房屋只當「房屋」一種地物和對面比。
     標記放在這區外框貼在共用框邊上的頂點（優先選拿掉假邊後的斷點），找不到才用框線上的點。 ---- */
  if(FB.length){
    const nr=(u,v)=>Math.abs(u-v)<1;
    const adjOf=(A,B)=>(nr(A[2],B[0])||nr(A[0],B[2]))&&A[1]<B[3]&&B[1]<A[3]?{ax:0,v:nr(A[2],B[0])?A[2]:A[0],a0:Math.max(A[1],B[1]),a1:Math.min(A[3],B[3])}
      :(nr(A[3],B[1])||nr(A[1],B[3]))&&A[0]<B[2]&&B[0]<A[2]?{ax:1,v:nr(A[3],B[1])?A[3]:A[1],a0:Math.max(A[0],B[0]),a1:Math.min(A[2],B[2])}:null;
    const CA=opt.frameCutAt||[];
    const edgePt=(f,e,q)=>{// 這區外框在共用框邊上的頂點：優先斷點，其次離 q 最近
      const r=f.ring,C=[];for(let k=0;k<r.length;k+=2){const x=r[k],y=r[k+1],d=e.ax?y-e.v:x-e.v,s=e.ax?x:y;if(Math.abs(d)<=0.06&&s>=e.a0-0.05&&s<=e.a1+0.05)C.push([x,y]);}
      if(!C.length)return q;const isCut=c=>{for(let k=0;k<CA.length;k+=2)if(Math.hypot(CA[k]-c[0],CA[k+1]-c[1])<0.1)return true;return false;};
      const cut=C.filter(isCut),L=cut.length?cut:C;let b=L[0],bd=Infinity;if(q)for(const c of L){const d=Math.hypot(c[0]-q[0],c[1]-q[1]);if(d<bd){bd=d;b=c;}}return b;};
    const edgeMid=(f,e,loc)=>{// 區域在共用框邊上的一點（區外框貼框邊的頂點的中間）
      const r=f.ring,S=[];for(let k=0;k<r.length;k+=2){const d=e.ax?r[k+1]-e.v:r[k]-e.v,s=e.ax?r[k]:r[k+1];if(Math.abs(d)<=0.06&&s>=e.a0-0.05&&s<=e.a1+0.05)S.push(s);}
      if(S.length){S.sort((a,b)=>a-b);const s=(S[0]+S[S.length-1])/2;return e.ax?[s,e.v]:[e.v,s];}
      // 線直接穿過框邊（沒有頂點在框上，七碼常見）：沿框邊取樣，取在區內那段的中間
      const a0=Math.max(e.a0,e.ax?f.bb[0]:f.bb[1]),a1=Math.min(e.a1,e.ax?f.bb[2]:f.bb[3]);if(!(a1>a0))return null;
      const n=Math.min(400,Math.max(2,Math.ceil((a1-a0)/0.25))),ins=[];
      for(let i=0;i<=n;i++){const t=a0+(a1-a0)*i/n,x=e.ax?t:e.v,y=e.ax?e.v:t;if(arInRing(f.ring,x,y)&&(!loc||loc(x,y)===f.id))ins.push([x,y]);}
      return ins.length?ins[Math.floor(ins.length/2)]:null;};
    const partsOf=f=>{const P=[];for(let i=0;i<FB.length;i++){const b=FB[i];if(b[2]<f.bb[0]||b[0]>f.bb[2]||b[3]<f.bb[1]||b[1]>f.bb[3])continue;
      const c=arClipBox(f.ring,b);if(!c.bb||c.area<=0)continue;if(c.bb[2]-c.bb[0]<opt.over||c.bb[3]-c.bb[1]<opt.over)continue;P.push({i,b});}return P;};
    const inB=(p,b)=>p.x>b[0]&&p.x<b[2]&&p.y>b[1]&&p.y<b[3];
    const eq=(a,b)=>a.size===b.size&&[...a].every(x=>b.has(x));
    // 點放進房屋區（TH／TA）：插入點壓在線上時改用文字中心
    const placeIn=T=>{const M=new Map();if(!T)return M;for(const p of points){let k=T.locate(p.x,p.y);if(k<0&&p.cx!=null)k=T.locate(p.cx,p.cy);if(k<0)continue;let a=M.get(k);if(!a)M.set(k,a=[]);a.push(p);}return M;};
    // 區域在共用框邊上真正跨過去的各段（沿框取樣，在區內的連續段）
    const runs=(f,e,loc)=>{const a0=Math.max(e.a0,e.ax?f.bb[0]:f.bb[1]),a1=Math.min(e.a1,e.ax?f.bb[2]:f.bb[3]);if(!(a1>a0))return[];
      const n=Math.min(2000,Math.max(2,Math.ceil((a1-a0)/0.2))),R=[];let st=null;
      for(let i=0;i<=n;i++){const t=a0+(a1-a0)*i/n,x=e.ax?t:e.v,y=e.ax?e.v:t;const ok=arInRing(f.ring,x,y)&&(!loc||loc(x,y)===f.id);
        if(ok&&st===null)st=t;if((!ok||i===n)&&st!==null){const en=ok?t:a0+(a1-a0)*(i-1)/n;if(en-st>=0.2)R.push((st+en)/2);st=null;}}return R;};
    const into=(e,s,side,d)=>e.ax?[s,e.v+side*d]:[e.v+side*d,s];// side：+1 往框邊正側
    const k7Chk=new Set();// 七碼單側無屬性：一區只提醒一次
    const near1=(L,q)=>{let b=null,bd=Infinity;for(const p of L){const d=Math.hypot(p.x-q[0],p.y-q[1]);if(d<bd){bd=d;b=p;}}return b;};
    const cmp=(f,P,sig,skip,msgOne,msgDiff,q0,isF,loc)=>{const S=P.map(p=>Object.assign({},p,{s:sig(p.b)}));if(!S.some(p=>p.s.n))return;
      for(let a=0;a<S.length;a++)for(let b=a+1;b<S.length;b++){const A=S[a],B=S[b],e=adjOf(A.b,B.b);if(!e)continue;if(!pub[A.i]||!pub[B.i])continue;
        if(skip&&skip(A.s,B.s))continue;const q=q0?q0(f,A.b,B.b):edgeMid(f,e,loc);if(!q||!keep(q[0],q[1]))continue;if(!(isF&&edgeF.has(f.id))&&!cellNew(q[0],q[1]))continue;
        const sideOf=X=>(e.ax?(X.b[1]+X.b[3])/2:(X.b[0]+X.b[2])/2)>e.v?1:-1;
        if(!A.s.n||!B.s.n){const has=A.s.n?A:B,no=has===A?B:A,sd=sideOf(no);
          if(opt.k7){/* 七碼單側無屬性（使用者 2026-12-16）：圖框切出來的碎塊不報；沒屬性那側深度（離接邊線最遠）超過門檻才提醒，一區一筆
               房屋（含增建）50m、其他地物 80m；圖例離接邊多遠都承認（新圖圖例常放很遠），只看深度 */
            const gk=(loc?(TH&&loc===TH.locate?'H':'A'):'F')+f.id;if(k7Chk.has(gk))continue;
            const c=arClipBox(f.ring,no.b),bb=c.bb;if(!bb)continue;
            const D=e.ax?Math.max(Math.abs(bb[1]-e.v),Math.abs(bb[3]-e.v)):Math.max(Math.abs(bb[0]-e.v),Math.abs(bb[2]-e.v));
            const house=!!loc||has.s.txt==='房屋',lim=house?50:80;if(D<=lim)continue;k7Chk.add(gk);
            let R=runs(f,e,loc);if(!R.length)R=[e.ax?q[0]:q[1]];const s0=R[Math.floor(R.length/2)];
            let t=into(e,s0,sd,1.5);if(!(arInRing(f.ring,t[0],t[1])&&(!loc||loc(t[0],t[1])===f.id)))t=into(e,s0,sd,0.3);const m=e.ax?[s0,e.v]:[e.v,s0];
            if(!keep(m[0],m[1]))continue;const lb=near1(has.s.pts,m);
            put({x:t[0],y:t[1],kx:m[0],ky:m[1],lvl:'area',type:'edgechk',msg:`請留意接邊地物一致性：圖框另一側有屬性（${has.s.txt}），這一側沒有，沒屬性的部分深 ${D.toFixed(0)}m、面積 ${c.area.toFixed(0)}m²（超過${lim}m）`,path:lb?[lb.x,lb.y,t[0],t[1]]:undefined});
            continue;}
          let R=runs(f,e,loc);if(!R.length)R=[e.ax?q[0]:q[1]];
          for(const s0 of R){let t=into(e,s0,sd,1.5);if(!(arInRing(f.ring,t[0],t[1])&&(!loc||loc(t[0],t[1])===f.id)))t=into(e,s0,sd,0.3);const m=e.ax?[s0,e.v]:[e.v,s0];
            if(!keep(m[0],m[1]))continue;const lb=near1(has.s.pts,m);
            // 加油亭跨圖框：另一側的圖例被增建線隔在旁邊那塊（棚上有 T），30m 內有就算有（2026-12-28）
            if(has.s.txt==='加油站'&&points.some(p=>p.k==='加油站'&&inB(p,no.b)&&Math.hypot(p.x-m[0],p.y-m[1])<=30))continue;
            // 圓圈畫在沒註記那一塊裡面（不在框上，免得誤會框上有錯開）；要不要留看框上的點 kx,ky
            put({x:t[0],y:t[1],kx:m[0],ky:m[1],lvl:'area',type:'edge',msg:msgOne(has.s.txt),path:lb?[lb.x,lb.y,t[0],t[1]]:undefined});}
          continue;}
        if(A.s.same(B.s))continue;let m=edgePt(f,e,q);const la=near1(A.s.pts,m),lb=near1(B.s.pts,m);
        /* 兩側不同（2026-12-21 使用者改）：圓圈畫在框上、區域真正跨過框的那一段中間（離兩個註記中點最近的一段），虛線連到兩邊註記；
           以前畫在兩個註記中間，註記離框遠時圓圈落在一側，看起來像那邊沒有地物 */
        {const R=runs(f,e,loc);if(R.length){const c=la&&lb?[(la.x+lb.x)/2,(la.y+lb.y)/2]:m,cs=e.ax?c[0]:c[1];let bs=R[0];for(const r of R)if(Math.abs(r-cs)<Math.abs(bs-cs))bs=r;m=e.ax?[bs,e.v]:[e.v,bs];}}
        // 只有一側多出來的（T＋M1｜M1 多一個 T）：圓圈就畫在多出來的那個註記上，線從它連到框、再到另一側（使用者 2026-12-30）；兩側都有對方沒有的（T｜M1）照舊畫在框上
        if(A.s.tk){const xa=A.s.pts.filter(p=>!B.s.k.has(A.s.tk(p))),xb=B.s.pts.filter(p=>!A.s.k.has(A.s.tk(p)));if(!xa.length!==!xb.length){const X=xa.length?xa:xb,R=runs(f,e,loc);let o=null,g=null,bd=Infinity;
          for(const p of X)for(const s of R.length?R:[e.ax?m[0]:m[1]]){const c=e.ax?[s,e.v]:[e.v,s],d=Math.hypot(p.x-c[0],p.y-c[1]);if(d<bd){bd=d;o=p;g=c;}}
          const t=near1((xa.length?B:A).s.pts,g),ex=[...new Set(X.map(A.s.tk))].join('、');
          put({x:o.cx??o.x,y:o.cy??o.y,kx:m[0],ky:m[1],kf:1,lvl:'area',type:'edge',msg:msgDiff(A.s.txt,B.s.txt)+`，另一側沒有 ${ex}`,path:t?[t.x,t.y,g[0],g[1],o.cx??o.x,o.cy??o.y]:undefined});continue;}}
        put({x:m[0],y:m[1],kx:m[0],ky:m[1],lvl:'area',type:'edge',msg:msgDiff(A.s.txt,B.s.txt),path:la&&lb?[la.x,la.y,m[0],m[1],lb.x,lb.y]:undefined});}};
    // (c) 一般區
    // 房屋裡面的區（只有房屋、樓層、增建註記或沒有註記）交給 (a)(b)；被房屋圍起來的中庭、空地照樣比
    const inHouse=f=>{if(!TH)return false;if(f.all.some(p=>p.k&&p.k!=='H'))return false;const c=arInner(f);return c&&TH.locate(c[0],c[1])>=0;};
    for(const f of F){if(mixF.has(f.id)&&!edgeF.has(f.id))continue;// 已判為相通的先不比，避免連帶誤報
      const rl=b=>f.rl[b]||0;const P=partsOf(f);if(P.length<2)continue;if(inHouse(f))continue;
      if(rl(AR_ROAD)+rl(AR_WALK)>=f.per*0.3&&!f.kinds.size&&!f.add.length)continue;// 道路、人行道本來就免註記
      const sig=b=>{const k=new Set(),pts=[];let n=0;for(const p of f.all){if(!inB(p,b)||opt.entry&&opt.entry.has(p.k))continue;/* 停車場出入口只標位置，接邊不比 */n++;pts.push(p);k.add(p.k==='H'?'房屋':p.k);}return{n,k,pts,tk:p=>p.k==='H'?'房屋':p.k,txt:[...k].join('＋'),same(o){return eq(k,o.k);}};};
      cmp(f,P,sig,null,t=>`接邊：圖框切開的區域只有一側有屬性（${t}｜無）`,(a,b)=>`接邊：圖框兩側屬性不同（${a}｜${b}）`,crossPt,true);}
    // (a) 房屋（關掉增建線）：樓層註記
    // 沒有被增建線圍起來的增建註記＝整棟（這一塊）的增建，算房屋屬性一起比（例：上 5R＋M1、下 5R＋T）
    const wholeAdd=p=>{if(!p.add)return false;if(!TA)return true;let k=TA.locate(p.x,p.y);if(k<0&&p.cx!=null)k=TA.locate(p.cx,p.cy);return k<0||!(TA.F[k].rl[AR_ADD]>0);};
    if(TH){const PM=placeIn(TH);
      for(const f of TH.F){const P=partsOf(f);if(P.length<2)continue;const L=(PM.get(f.id)||[]).filter(p=>!p.add||p.tl||wholeAdd(p));
        // 只比主樓層（2026-11-20）：有水塔間的公寓跨圖幅，一側 5R＋6R（水塔間）一側 5R 不報；兩側樓層完全沒交集（例 4R｜5R）才報
        const meet=(a,b)=>!a.size||!b.size||[...a].some(x=>b.has(x));
        const sig=b=>{const k=new Set(),fl=new Set(),ad=new Set(),pts=[];let n=0;for(const p of L){if(!inB(p,b))continue;pts.push(p);
            if(p.tl){n++;k.add('房屋');continue;}// 臨時性、建築中房屋圖層上的 T（文字）就是房屋註記，跟舊圖畫成圖塊的 T 一樣（2026-12-28）
            if(p.add){const t='增建'+(p.tx||'');k.add(t);ad.add(t);continue;}n++;k.add(p.fl||(p.k==='H'?'房屋':p.k));if(p.fl)fl.add(p.fl);}
          return{n,k,fl,ad,pts,txt:[...k].join('＋'),same(o){return meet(fl,o.fl)&&meet(ad,o.ad);}};};
        cmp(f,P,sig,null,t=>`接邊：房屋跨圖框只有一側有樓層註記（${t}｜無）`,(a,b)=>`接邊：房屋跨圖框兩側樓層或增建不同（${a}｜${b}）`,null,false,TH.locate);}}
    // (b) 增建：邊界有增建線的區，兩側增建註記
    if(TA){const PA2=placeIn(TA);
      for(const f of TA.F){if(!(f.rl[AR_ADD]>0))continue;const P=partsOf(f);if(P.length<2)continue;const L=(PA2.get(f.id)||[]).filter(p=>p.add);if(!L.length)continue;
        const sig=b=>{const k=new Set(),pts=[];let n=0;for(const p of L){if(!inB(p,b))continue;n++;pts.push(p);k.add(p.tx||'增建');}return{n,k,pts,tk:p=>p.tx||'增建',txt:[...k].join('＋'),same(o){return eq(k,o.k);}};};
        cmp(f,P,sig,null,t=>`接邊：增建跨圖框只有一側有增建註記（${t}｜無）`,(a,b)=>`接邊：增建跨圖框兩側增建不同（${a}｜${b}）`,null,false,TA.locate);}}
  }

  /* ---- 5b. 屋線沿著圖框封口（G03）：房屋線有一段貼著圖框線走，對面那幅已出圖、但對面同一段沒有房屋（沒有對應的封口、也沒有屋線碰到這段框線）→ 屋線在圖框處不接 ---- */
  if(FB.length){const AL=[];// 貼框的屋線段：{ax:0 直框/1 橫框, v:框線坐標, s0,s1:沿框範圍, side:房屋在框的哪一側, x,y}
    const TC=[];// 屋線碰到框線的點：{ax,v,s,side}
    for(const L of lines){if(!(L.r&(AR_HOUSE|AR_TEMP)))continue;const p=L.p,n=p.length/2;let lx0=Infinity,ly0=Infinity,lx1=-Infinity,ly1=-Infinity;
      for(let k=0;k<p.length;k+=2){lx0=Math.min(lx0,p[k]);lx1=Math.max(lx1,p[k]);ly0=Math.min(ly0,p[k+1]);ly1=Math.max(ly1,p[k+1]);}
      for(const b of FB){if(lx1<b[0]-0.1||lx0>b[2]+0.1||ly1<b[1]-0.1||ly0>b[3]+0.1)continue;if(lx0>b[0]+0.1&&lx1<b[2]-0.1&&ly0>b[1]+0.1&&ly1<b[3]-0.1)continue;for(const[v,ax]of[[b[0],0],[b[2],0],[b[1],1],[b[3],1]]){const d=k=>ax?p[2*k+1]-v:p[2*k]-v,sAt=k=>ax?p[2*k]:p[2*k+1];
        let side=0;for(let k=0;k<n;k++){const q=d(k);if(Math.abs(q)>0.05){side=q>0?1:-1;break;}}if(!side)continue;
        for(let k=0;k<n;k++)if(Math.abs(d(k))<=0.05){const s0=sAt(k);if(ax?(s0<b[0]-0.1||s0>b[2]+0.1):(s0<b[1]-0.1||s0>b[3]+0.1))continue;TC.push({ax,v,s:s0,side});
          if(k+1<n&&Math.abs(d(k))<=0.005&&Math.abs(d(k+1))<=0.005){const s1=sAt(k+1);/* 貼框段同假封口：兩端都在 5mm 內（幾乎貼框的真牆不算） */if(Math.abs(s1-s0)>=0.3)AL.push({ax,v,s0:Math.min(s0,s1),s1:Math.max(s0,s1),side,x:ax?(s0+s1)/2:v,y:ax?v:(s0+s1)/2});}}}}}
    const done=[];
    for(const a of AL){const mx=a.x,my=a.y;if(done.some(q=>Math.hypot(q[0]-mx,q[1]-my)<2))continue;
      const A=a.ax?boxAt(mx,a.v-1):boxAt(a.v-1,my),B=a.ax?boxAt(mx,a.v+1):boxAt(a.v+1,my);if(A<0||B<0||A===B||!pub[A]||!pub[B]||!keep(mx,my))continue;
      // 對面有房屋：對面也有貼框段重疊，或對面屋線碰到這段框線
      const opp=AL.some(o=>o.ax===a.ax&&Math.abs(o.v-a.v)<0.05&&o.side!==a.side&&o.s0<a.s1-0.1&&o.s1>a.s0+0.1)||TC.some(t=>t.ax===a.ax&&Math.abs(t.v-a.v)<0.05&&t.side!==a.side&&t.s>a.s0+0.05&&t.s<a.s1-0.05);
      if(opp)continue;done.push([mx,my]);
      put({x:mx,y:my,type:'edge',msg:'接邊：屋線沿著圖框封口（圖框處屋線不接，對面那幅沒有接著畫房屋）'});}}
  /* ---- 6. 接邊：線和圖框的交點逐線比對（E03–E08） ---- */
  if(FB.length){
    // 圖框邊（兩幅共用的只算一次）
    const FE=[],fk=new Set();
    for(let i=0;i<FB.length;i++){const b=FB[i];for(const[v,ax,a0,a1]of[[b[0],0,b[1],b[3]],[b[2],0,b[1],b[3]],[b[1],1,b[0],b[2]],[b[3],1,b[0],b[2]]]){
      const k=ax+':'+Math.round(v*100)+':'+Math.round(a0*100);if(fk.has(k))continue;fk.add(k);
      const mid=(a0+a1)/2,pA=ax?boxAt(mid,v-1):boxAt(v-1,mid),pB=ax?boxAt(mid,v+1):boxAt(v+1,mid);if(pA<0||pB<0||!pub[pA]||!pub[pB])continue;FE.push({ax,v,a0,a1});}}
    const band=1.5,over=opt.over,posTol=opt.posTol,found=[];
    const nmOf=L=>L.r&AR_ADD?'增建線':areaSyn(L.nm||'');
    const rdSame=n=>/^(一般)?(省道|市道|縣道|縣市道|區道|鄉道|市區道路)$/.test(n)?'市區道路':n;// 省道、縣道、鄉道、市區道路當同一種線（使用者 2026-11-30）
    // 附近有沒有新線：長線照長度分攤到經過的格子（cellNew 只算在線段中點，100m 的直線停在框上會被當成附近沒東西而漏報）
    const nl2=new Map();for(const L of lines){if(!L.nw)continue;const p=L.p;for(let i=2;i<p.length;i+=2){const dx=p[i]-p[i-2],dy=p[i+1]-p[i-1],l=Math.hypot(dx,dy);if(!(l>0))continue;
      const c=Math.ceil(l/(NC/2));for(let q=0;q<c;q++){const f=(q+.5)/c,k=Math.floor((p[i-2]+dx*f)/NC)+','+Math.floor((p[i-1]+dy*f)/NC);nl2.set(k,(nl2.get(k)||0)+l/c);}}}
    const cellNew2=(x,y)=>{const i=Math.floor(x/NC),j=Math.floor(y/NC);let s=0;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)s+=nl2.get((i+a)+','+(j+b))||0;return s>=15;};
    // 線端要剛好在框邊上（接邊差距內）才算停在圖框；差一點的是本來就停在那裡（例：路邊線停在房屋邊、離框 0.11m），不算中斷（使用者 2026-12-16，五碼七碼都一樣）
    const endTol=opt.edgeTol+1e-9;
    for(const fe of FE){const ends=[[],[]],thru=[];// ends[0]：從負側來、停在框邊的線端；ends[1]：正側
      const U=(x,y)=>fe.ax?[x,y-fe.v]:[y,x-fe.v];// [沿框位置, 到框距離]
      lines.forEach((L,li)=>{if(L.r&AR_GATE)return;const p=L.p,n=p.length/2;if(n<2)return;
        let lo=Infinity,hi=-Infinity,smin=Infinity,smax=-Infinity;for(let i=0;i<p.length;i+=2){const[s,d]=U(p[i],p[i+1]);lo=Math.min(lo,d);hi=Math.max(hi,d);smin=Math.min(smin,s);smax=Math.max(smax,s);}
        if(lo>band||hi<-band||smax<fe.a0-band||smin>fe.a1+band)return;
        // 穿過框邊的
        for(let i=2;i<p.length;i+=2){const[s0,d0]=U(p[i-2],p[i-1]),[s1,d1]=U(p[i],p[i+1]);if((d0<0)!==(d1<0)&&d0!==d1){const s=s0+(s1-s0)*(0-d0)/(d1-d0);if(s>fe.a0&&s<fe.a1)thru.push({s,li,L,d0,d1});}}
        // 停在框邊附近的線端
        if(hi-lo<=over&&Math.abs(lo)<=over)return;// 整條都貼在框邊（接頭小段）
        for(const[ei,st]of[[0,1],[n-1,-1]]){const[s,d]=U(p[2*ei],p[2*ei+1]);if(Math.abs(d)>endTol||s<fe.a0-over||s>fe.a1+over)continue;
          let ej=ei+st;while(ej>0&&ej<n-1&&Math.hypot(p[2*ej]-p[2*ei],p[2*ej+1]-p[2*ei+1])<0.3)ej+=st;// 方向看離端點 0.3m 以外的點，不被極短的小段帶偏
          const[s2,d2]=U(p[2*ej],p[2*ej+1]),ds=s2-s,dd=d2-d,l=Math.hypot(ds,dd);if(l<1e-6)continue;
          if(Math.abs(dd)/l<0.2)continue;// 沿著框邊走的線（舊圖裁切封口）不比
          ends[dd<0?0:1].push({s,x:p[2*ei],y:p[2*ei+1],li,L,dir:[ds/l,dd/l]});}});
      const mk=(x,y,msg,path)=>{if(found.some(q=>Math.hypot(q.x-x,q.y-y)<1))return;found.push({x,y});const q=fe.ax?[x,fe.v]:[fe.v,y];put({x,y,type:'edge',msg,path});};
      const P2=(s)=>fe.ax?[s,fe.v]:[fe.v,s];
      const used=[new Set(),new Set()];
      // 成對：位置差在 posTol 內、方向接得上（E03、E06：逐線比對，不硬配）
      const pairs=[];for(const a of ends[0])for(const b of ends[1]){const ds=Math.abs(a.s-b.s);if(ds>posTol)continue;const dot=a.dir[0]*b.dir[0]+a.dir[1]*b.dir[1];if(dot>-0.5)continue;pairs.push({a,b,ds});}
      pairs.sort((x,y)=>x.ds-y.ds);
      // 剛好停在框上的線，上面算「穿過」時也會進 thru（從負側來、端點 d＝0），不能再算一次：以前這樣每一對都被當成好幾條線的接點，
      // 種類不同、錯開幾乎都沒報（使用者 2026-12-27：左邊欄、右邊圍牆，變動點剛好在圖框上）
      const isEnd=t=>ends.some(S=>S.some(e=>e.li===t.li&&Math.abs(e.s-t.s)<=posTol));
      const many=(side,s)=>ends[side].filter(e=>Math.abs(e.s-s)<=posTol).length+thru.filter(t=>Math.abs(t.s-s)<=posTol&&!isEnd(t)).length>1;
      for(const{a,b,ds}of pairs){if(used[0].has(a)||used[1].has(b))continue;used[0].add(a);used[1].add(b);
        if(many(0,a.s)||many(1,b.s))continue;// 框邊剛好是好幾條線的接點：不硬配成一對比種類（E06）
        const na=nmOf(a.L),nb=nmOf(b.L);if(na&&nb&&rdSame(na)!==rdSame(nb)&&!na.includes(nb)&&!nb.includes(na)){const q=P2((a.s+b.s)/2);
          if(keep(q[0],q[1]))mk(q[0],q[1],`接邊：圖框兩側線的種類不同（${na}｜${nb}）`,[a.x,a.y,q[0],q[1],b.x,b.y]);continue;}
        // 舊圖在框邊裁切的線兩側應該剛好接在同一點，錯開超過接邊容差（預設 0.001）就報（例：上幅屋線 816.99、下幅 816.70）
        if(ds>opt.edgeTol+1e-9){const q=P2(a.s);if(keep(q[0],q[1])&&cellNew2(q[0],q[1]))mk(q[0],q[1],`接邊：${na||nb||'範圍線'}在圖框處兩側錯開 ${ds.toFixed(2)}m`,[a.x,a.y,b.x,b.y]);}}
      for(const side of[0,1])for(const a of ends[side]){if(used[side].has(a))continue;
        // 對面有線剛好在這個位置（不是停在框邊而是轉彎或本來就穿過）就不算中斷
        const q=P2(a.s);if(!keep(q[0],q[1])||!cellNew2(q[0],q[1]))continue;
        if(thru.some(t=>Math.abs(t.s-a.s)<=posTol&&t.li!==a.li))continue;
        // 增建線的端點落在房屋線上（屋角或屋線中間，2026-11-27 使用者）：是接在房屋上、沒有越過圖框，不算中斷
        // 端點落在房屋線的線段中間也一樣（例：框內 0.15m 接在屋線上）
        if(a.L.r&AR_ADD){let onH=false;for(const L of lines){if(!(L.r&(AR_HOUSE|AR_TEMP)))continue;const p=L.p;
            for(let i=0;i<p.length&&!onH;i+=2){if(Math.abs(p[i]-a.x)<0.01&&Math.abs(p[i+1]-a.y)<0.01){onH=true;break;}
              if(i+3<p.length){const ax=p[i],ay=p[i+1],bx=p[i+2],by=p[i+3],dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy;if(l2<1e-12)continue;
                const t=((a.x-ax)*dx+(a.y-ay)*dy)/l2;if(t<0||t>1)continue;if(Math.hypot(ax+t*dx-a.x,ay+t*dy-a.y)<0.01)onH=true;}}if(onH)break;}if(onH)continue;}
        let near=false;for(const L of lines){if(L===a.L||(L.r&AR_GATE)||!(L.r&AR_ADD)!==!(a.L.r&AR_ADD))continue;const p=L.p;for(let i=2;i<p.length&&!near;i+=2){const[s0,d0]=U(p[i-2],p[i-1]),[s1,d1]=U(p[i],p[i+1]);
          // 對面那一側、框邊 posTol 內有其他線的端點或線段經過
          // 2026-12-21 使用者：只看離「線端在框上那一點」實際距離 posTol 內的線（以前沿框 posTol、離框 1.5m 的窗，對面圓形屋線 0.9m 外經過也被當成有接，人行道中斷沒報）
          const sgn=side?-1:1,ds=s1-s0,dd=d1-d0,l2=ds*ds+dd*dd;let t=l2?((a.s-s0)*ds+(0-d0)*dd)/l2:0;t=Math.max(0,Math.min(1,t));const cs=s0+t*ds,cd=d0+t*dd;
          if(Math.hypot(cs-a.s,cd)<=posTol&&cd*sgn>=-over)near=true;}if(near)break;}
        if(near)continue;
        mk(q[0],q[1],`接邊：${nmOf(a.L)||'範圍線'}碰到圖框，對面沒有接著畫（中斷）`,[a.x,a.y,q[0],q[1]]);}
    }
  }
  if(opt.frameCutAt&&opt.frameCutAt.length){const C=opt.frameCutAt,near=(x,y)=>{for(let i=0;i<C.length;i+=2)if(Math.hypot(C[i]-x,C[i+1]-y)<0.3)return true;return false;};
    for(const m of marks){if(!['open','openadd'].includes(m.type)||!near(m.x,m.y))continue;cnt[m.type]--;
      m.msg='接邊：屋線在圖框處對不起來（舊圖沿框封口拿掉後，兩側屋線沒有在同一位置相接）';m.type='edge';cnt.edge=(cnt.edge||0)+1;}}
  {// 缺口兩端都貼著圖框線（0.3m 內）：其實是圖框處線不接 → 歸接邊
    const onF=(x,y)=>nearFrame(x,y,0.3);
    for(const m of marks){if(!m.gap||m.type==='edge')continue;let all=true;for(let i=0;i<m.gap.length;i+=4)if(!(onF(m.gap[i],m.gap[i+1])&&onF(m.gap[i+2],m.gap[i+3])))all=false;
      if(all){cnt[m.type]--;m.type='edge';m.msg='接邊：圖框處'+(m.msg.startsWith('房屋')?'屋線':'範圍線')+'不接（'+m.msg+'）';cnt.edge=(cnt.edge||0)+1;}}}
  for(const it0 of noFl){const{c,f,sup,ad:only}=it0;
    if(inAdd(c[0],c[1]))continue;// 七碼增建範圍裡的另外報
    const ka=false;
    if(only){put({x:c[0],y:c[1],type:'nofloor',msg:`${ka?'增建範圍':'房屋線圍出的範圍'}只有增建註記（${only.join('、')}），沒有樓層註記（${f.area<10?f.area.toFixed(1):Math.round(f.area)} m²）`,ring:f.ring});continue;}
    // 這一區不報「沒有樓層註記」的話（樓梯間、已經報了沒有屬性），先前併進來的增建問題照原本報，不漏
    if(stairIn(f)||!arWide(f.ring,f.area,f.per,null,1)||marks.some(m=>m.type==='empty'&&m.x>=f.bb[0]&&m.x<=f.bb[2]&&m.y>=f.bb[1]&&m.y<=f.bb[3]&&arInRing(f.ring,m.x,m.y))){
      const ad=[];for(const m of sup){if(m.type==='addline'&&ad.some(q=>Math.hypot(q.x-m.x,q.y-m.y)<3))continue;if(m.type==='addline')ad.push(m);put(m);}continue;}
    const add=sup.length>0;
    put({x:c[0],y:c[1],type:'nofloor',msg:ka?`增建範圍沒有樓層屬性，也沒有增建屬性（${f.area<10?f.area.toFixed(1):Math.round(f.area)} m²）`:`房屋線圍出的範圍沒有房屋（樓層）註記${add?'，裡面的增建也沒有註記':''}（${f.area<10?f.area.toFixed(1):Math.round(f.area)} m²）`,ring:f.ring,nfa:add});}
  for(const v of vegBad){const a=v.p,m=Math.floor(a.length/4)*2;put({x:a[m],y:a[m+1],type:'veg',msg:`範圍線用錯圖層：畫在${v.nm}（植被圖層），應改成地類界等範圍類圖層`});}
  {// 線級接邊（框上屋線、增建線斷開／錯開／中斷）附近 3m 內的區域級接邊（屬性比對）不報：線沒接好，區域本來就會漏開
    const LM=marks.filter(m=>m.type==='edge'&&m.lvl!=='area');
    for(let i=marks.length-1;i>=0;i--){const m=marks[i];if(m.type!=='edge'||m.lvl!=='area')continue;const kx=m.kx??m.x,ky=m.ky??m.y;
      if(LM.some(l=>Math.hypot(l.x-kx,l.y-ky)<3)){marks.splice(i,1);cnt.edge--;}}}
  {// 同一處（1m 內）有好幾種問題：接邊最優先，房屋優先於植被／道路類
    const rank=m=>{const t=m.type;return t==='edge'?0:['open','floor','floorout','openadd','flooradd','addside','addline','addout'].includes(t)||(t==='nofloor'&&m.nfa)?1:2;};// 併了增建問題的 nofloor 跟房屋類同級（2026-11-30：以前被同一處的增建症狀蓋掉）；一般 nofloor 照舊
    const keepM=[];const sorted=marks.slice().sort((a,b)=>rank(a)-rank(b));
    for(const m of sorted){if(keepM.some(k=>(rank(k)<rank(m)&&Math.hypot((k.kx??k.x)-m.x,(k.ky??k.y)-m.y)<1)||(k.type==='edge'&&m.type==='edge'&&Math.hypot((k.kx??k.x)-(m.kx??m.x),(k.ky??k.y)-(m.ky??m.y))<0.5))){cnt[m.type]--;continue;}keepM.push(m);}// 同一點的接邊只留一筆
    marks.length=0;marks.push(...keepM);}
  for(const m of capM)put(m);
  {/* 只看新圖相關：每個標記到最近「新圖」（數字開頭圖層）線或註記的距離 m.nd（公尺，最多算到 ND_MAX；0＝問題本身就用到新圖）
      量的是標記本身的範圍：有區域就用區域外框（新圖在區裡也算 0），有缺口用缺口線段，其他用標記點 */
    const ND_MAX=100,NS=20,NG=new Map(),NSeg=[];
    const addG=(k,x0,y0,x1,y1)=>{for(let i=Math.floor(Math.min(x0,x1)/NS);i<=Math.floor(Math.max(x0,x1)/NS);i++)for(let j=Math.floor(Math.min(y0,y1)/NS);j<=Math.floor(Math.max(y0,y1)/NS);j++){const q=i*1e7+j;let l=NG.get(q);if(!l)NG.set(q,l=[]);l.push(k);}};
    for(const L of lines){if(!L.nw)continue;const p=L.p;for(let i=2;i<p.length;i+=2){if(!isFinite(p[i])||!isFinite(p[i-2]))continue;
      if(Math.abs(p[i]-p[i-2])+Math.abs(p[i+1]-p[i-1])>NS*50)continue;NSeg.push([p[i-2],p[i-1],p[i],p[i+1]]);addG(NSeg.length-1,p[i-2],p[i-1],p[i],p[i+1]);}}
    for(const q of points){if(!q.nw)continue;NSeg.push([q.x,q.y,q.x,q.y]);addG(NSeg.length-1,q.x,q.y,q.x,q.y);}
    const pd=(x,y,s)=>{const[ax,ay,bx,by]=s,dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy;let t=l2?((x-ax)*dx+(y-ay)*dy)/l2:0;t=t<0?0:t>1?1:t;return Math.hypot(ax+dx*t-x,ay+dy*t-y);};
    const xing=(a,b)=>{const r=(p,q,o)=>(q[0]-p[0])*(o[1]-p[1])-(q[1]-p[1])*(o[0]-p[0]);const A=[a[0],a[1]],B=[a[2],a[3]],C=[b[0],b[1]],D=[b[2],b[3]];
      return r(A,B,C)*r(A,B,D)<0&&r(C,D,A)*r(C,D,B)<0;};
    const ssd=(a,b)=>xing(a,b)?0:Math.min(pd(a[0],a[1],b),pd(a[2],a[3],b),pd(b[0],b[1],a),pd(b[2],b[3],a));
    if(NSeg.length)for(const m of marks){
      let geo;if(m.ring&&m.ring.length>=6){geo=[];const r=m.ring;for(let i=0;i<r.length;i+=2){const j=(i+2)%r.length;geo.push([r[i],r[i+1],r[j],r[j+1]]);}}
      else if(m.gap&&m.gap.length>=4)geo=[[m.gap[0],m.gap[1],m.gap[2],m.gap[3]]];else geo=[[m.x,m.y,m.x,m.y]];
      let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;for(const g of geo){a=Math.min(a,g[0],g[2]);c=Math.max(c,g[0],g[2]);b=Math.min(b,g[1],g[3]);d=Math.max(d,g[1],g[3]);}
      let best=ND_MAX;const seen=new Set();
      for(let i=Math.floor((a-ND_MAX)/NS);i<=Math.floor((c+ND_MAX)/NS);i++)for(let j=Math.floor((b-ND_MAX)/NS);j<=Math.floor((d+ND_MAX)/NS);j++){const l=NG.get(i*1e7+j);if(!l)continue;
        for(const k of l){if(seen.has(k))continue;seen.add(k);const sg=NSeg[k];if(Math.min(sg[0],sg[2])>c+best||Math.max(sg[0],sg[2])<a-best||Math.min(sg[1],sg[3])>d+best||Math.max(sg[1],sg[3])<b-best)continue;
          if(m.ring&&geo.length>2&&arInRing(m.ring,sg[0],sg[1])){best=0;break;}
          for(const g of geo){const v=ssd(g,sg);if(v<best)best=v;}if(!best)break;}if(!best)break;}
      m.nd=best;}
    else for(const m of marks)m.nd=ND_MAX;}
  if(opt.debug)opt.debug.dbg={G,F,GH,TH};
  if(opt.keepTopo)opt.keepTopo.T={F,locate};// 填色用：留下分好的區
  return{marks,st:Object.assign(cnt,{seg:G.ns,node:NN,graphEdges:NE,face:F.length,pts:points.length,inside,frames:FB.length,pub:pub.filter(Boolean).length,ms:Date.now()-t0})};
}
if(typeof module!=='undefined')module.exports={areaRole,areaCheck,areaKindName,areaSyn,AR_HOUSE,AR_ADD,AR_WALK,AR_ROAD,AR_WATER,AR_OTHER,AR_TEMP,AR_FRAME,AR_FREE};
