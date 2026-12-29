'use strict';
/* 電腦版才有的指令（2026-12-29）：矩形 REC、圓角 F、複製性質 MA、陣列 AR、直接存成 DXF 檔（Ctrl+S）。
   比 pc.js 早載入：先把工具加進 TABS、IC，pc.js 建工具列和指令表時就有。問數字用 pc.js 的 ask（window.__pc.ask1）。 */
IC.rec='<rect x="4" y="6" width="16" height="12"/><path d="M2.500 4.500h3v3h-3zM18.500 16.500h3v3h-3z" fill="currentColor" stroke="none"/>';
IC.fillet='<path d="M4 20V13a9 9 0 019-9h7"/><path d="M4 9V4h5" stroke-dasharray="2 2"/>';
IC.match='<path d="M9 3h8v6H9zM17 6h3v5h-8v3"/><path d="M10.500 14h3v7h-3z"/><path d="M4 5v10M2 13l2 3 2-3"/>';
IC.array='<rect x="3" y="3" width="5" height="5"/><rect x="10" y="3" width="5" height="5"/><rect x="17" y="3" width="4" height="5"/><rect x="3" y="11" width="5" height="5"/><rect x="10" y="11" width="5" height="5"/><rect x="17" y="11" width="4" height="5"/><path d="M4 20h16M17 18l3 2-3 2"/>';
TABS.find(t=>t[0]==='draw')[2].push(['rec','矩形',()=>cmdRect()]);
TABS.find(t=>t[0]==='edit')[2].push(['fillet','圓角',()=>cmdFillet()],['match','複製性質',()=>cmdMatch()],['array','陣列',()=>cmdArray()]);
const PCV={get(k,d){try{const v=JSON.parse(localStorage.getItem('cadpyard.'+k));return v==null?d:v;}catch(_){return d;}},set(k,v){try{localStorage.setItem('cadpyard.'+k,JSON.stringify(v));}catch(_){}}};
const say=t=>window.__pc.log(t);

/* ---------- 矩形：對角兩點；3P＝先點一邊的兩點、再給寬（房子斜的時候用）；D＝打長寬 ---------- */
function cmdRect(){let m3=false,dim=null;const corner=(a,p)=>{if(dim){const sx=p[0]<a[0]?-1:1,sy=p[1]<a[1]?-1:1;p=[a[0]+sx*dim[0],a[1]+sy*dim[1]];}return[a.slice(),[p[0],a[1]],p.slice(),[a[0],p[1]]];};
  const third=(a,b,p)=>{const L=dist(a,b),n=[-(b[1]-a[1])/L,(b[0]-a[0])/L],d=(p[0]-b[0])*n[0]+(p[1]-b[1])*n[1];return[a.slice(),b.slice(),[b[0]+n[0]*d,b[1]+n[1]*d],[a[0]+n[0]*d,a[1]+n[1]*d]];};
  const put=P=>{if(polyArea(P)<1e-9){toast('長或寬是 0，畫不出矩形');return;}snapshot();addEnt({t:'pline',pts:P,closed:true});saveDraw();endCmd();say(`矩形　${fmt(dist(P[0],P[1]))} × ${fmt(dist(P[1],P[2]))}　面積 ${areaTxt(polyArea(P))}`);};
  return pointsCmd({name:'rec',keypad:'xy',init(){kp.setMode('xy');},
    hint(){const n=this.pts.length,c=cur&&cur.p;
      if(m3)return[n===0?'矩形（三點）：點一邊的起點':n===1?'矩形（三點）：點這一邊的終點，或輸入長度、角度':`矩形（三點）：滑鼠指要長出去的那一側，點一下或打寬度`+(c?`　長 ${fmt(dist(this.pts[0],this.pts[1]))}`:''),true];
      if(!n)return['矩形：點第一個角'+(dim?`（${dim[0]} × ${dim[1]}）`:''),true];if(dim)return[`矩形 ${dim[0]} × ${dim[1]}：點要放在哪一側`,true];
      return['矩形：點對角，或打 @長,寬'+(c?`　${fmt(Math.abs(c[0]-this.pts[0][0]))} × ${fmt(Math.abs(c[1]-this.pts[0][1]))}`:''),true];},
    extraBtns(){const B=[];if(!this.pts.length)B.push({t:'三點',c:m3?'on':'',f:()=>{m3=!m3;dim=null;kp.setMode(m3?'la':'xy');}});
      if(!m3&&this.pts.length<2)B.push({t:'尺寸',c:dim?'on':'',f:()=>{const d=PCV.get('rec',[10,5]);window.__pc.ask1('矩形的長（X 方向）',d[0],v=>window.__pc.ask1('矩形的寬（Y 方向）',d[1],w=>{dim=[v,w];PCV.set('rec',dim);}));}});return B;},
    cons(p){if(!m3||this.pts.length!==2)return null;return third(this.pts[0],this.pts[1],p)[2];},
    onPoint(p){const P=this.pts;if(!m3){if(!P.length){P.push(p);return;}put(corner(P[0],p));return;}
      if(P.length<2){if(P.length&&dist(P[0],p)<1e-9)return;P.push(p);return;}put(third(P[0],P[1],p));},
    ok(){},preview(){const P=this.pts,c=cur&&cur.p;if(!P.length||!c)return;if(m3&&P.length===1){previewPath(P,c);return;}drawTemp({t:'pline',pts:m3?third(P[0],P[1],c):corner(P[0],c),closed:true});}});}

/* ---------- 圓角：直線和聚合線的直線段；半徑 0＝接成尖角 ---------- */
/** 交點 I，兩邊從 I 往外的單位向量 u、v、可用長度 lu、lv → 兩個切點、圓心、從 Tu 到 Tv 的凸度 */
function filletGeo(I,u,lu,v,lv,r){const cs=Math.max(-1,Math.min(1,u[0]*v[0]+u[1]*v[1])),phi=Math.acos(cs);if(phi<1e-6||Math.PI-phi<1e-6)return'兩條線平行，做不出圓角';
  if(!(r>0))return{A:I.slice(),B:I.slice(),bu:0};const t=r/Math.tan(phi/2);if(t>lu+1e-9||t>lv+1e-9)return`半徑 ${+r.toFixed(3)} 太大，這裡最多 ${fmt(Math.min(lu,lv)*Math.tan(phi/2))}`;
  const A=[I[0]+u[0]*t,I[1]+u[1]*t],B=[I[0]+v[0]*t,I[1]+v[1]*t],w=[u[0]+v[0],u[1]+v[1]],k=r/Math.sin(phi/2)/Math.hypot(w[0],w[1]),o=[I[0]+w[0]*k,I[1]+w[1]*k],turn=-u[0]*v[1]+u[1]*v[0];
  return{A,B,o,r,bu:(turn>0?1:-1)*Math.tan((Math.PI-phi)/4)};}
const unit=(a,b)=>{const L=dist(a,b);return[(b[0]-a[0])/L,(b[1]-a[1])/L];};
/** 點到的是哪一段：直線＝整條；聚合線＝最近的那段 */
function filletPick(e,w){if(e.t==='line')return{e,w,a:e.a,b:e.b};if(e.t!=='pline'||e.spl)return'圓角只能做直線和聚合線的直線段';
  const V=plVerts(e),n=V.length,m=e.closed?n:n-1;let k=-1,bd=Infinity;for(let i=0;i<m;i++){let q;if((e.bu||[])[i]){const o=[V[i].slice()];bulgeArc(V[i],V[(i+1)%n],e.bu[i],o);let d=Infinity;for(let j=1;j<o.length;j++)d=Math.min(d,dist(closestOnSeg(w,o[j-1],o[j]),w));q=d;}else q=dist(closestOnSeg(w,V[i],V[(i+1)%n]),w);if(q<bd){bd=q;k=i;}}
  if((e.bu||[])[k])return'點到的是弧，圓角只能做直線段';return{e,w,k,a:V[k],b:V[(k+1)%n]};}
function crossAt(a,b,c,d){const r=[b[0]-a[0],b[1]-a[1]],s=[d[0]-c[0],d[1]-c[1]],den=r[0]*s[1]-r[1]*s[0];if(Math.abs(den)<=1e-9*Math.hypot(...r)*Math.hypot(...s))return null;const t=((c[0]-a[0])*s[1]-(c[1]-a[1])*s[0])/den;return[a[0]+t*r[0],a[1]+t*r[1]];}
/** 留下哪一端：交點往點選位置那一側；兩端都在那側就留遠的 */
function keepEnd(P,I){const d=[P.w[0]-I[0],P.w[1]-I[1]],f=q=>(q[0]-I[0])*d[0]+(q[1]-I[1])*d[1],A=dist(P.a,I),B=dist(P.b,I),a=f(P.a)>0,b=f(P.b)>0;return a&&b?(A>=B?'a':'b'):a?'a':b?'b':A>=B?'a':'b';}
/** 算圓角，回傳 {rm:[要換掉的], add:[新的]} 或錯誤文字 */
function filletDo(P,Q,r){
  const setV=(e,V,bu,closed)=>{const c=JSON.parse(JSON.stringify(e));for(const k of['av','bu','kv','bb','spl'])delete c[k];c.t='pline';c.closed=closed;c.av=V.map(p=>p.slice());c.bu=bu.slice();delete c.a;delete c.b;plBuild(c);return c;};
  if(P.e===Q.e){const e=P.e;if(e.t!=='pline'||P.k===Q.k)return'要點兩段不同的線';const V=plVerts(e),n=V.length,B=V.map((_,i)=>(e.bu||[])[i]||0);let i=P.k,j=Q.k;if((j+1)%n===i&&(e.closed||j+1===i))[i,j]=[j,i];
    if((i+1)%n===j&&(e.closed||i+1===j)){const I=V[j],a=V[i],b=V[(j+1)%n],g=filletGeo(I,unit(I,a),dist(I,a),unit(I,b),dist(I,b),r);if(typeof g==='string')return g;if(!g.bu)return'半徑是 0，這個角本來就是尖的';
      const nV=V.slice(),nB=B.slice();nV.splice(j,1,g.A,g.B);nB.splice(j,0,g.bu);return{rm:[e],add:[setV(e,nV,nB,!!e.closed)]};}
    if(!e.closed&&Math.min(i,j)===0&&Math.max(i,j)===n-2){const I=crossAt(V[0],V[1],V[n-2],V[n-1]);if(!I)return'頭尾兩段平行，接不起來';const a=V[1],b=V[n-2],g=filletGeo(I,unit(I,b),dist(I,b),unit(I,a),dist(I,a),r);if(typeof g==='string')return g;
      const mid=V.slice(1,n-1),mB=B.slice(1,n-2);return{rm:[e],add:[g.bu?setV(e,[g.B,...mid,g.A],[0,...mB,0,g.bu],true):setV(e,[I,...mid],[0,...mB,0],true)]};}
    return'同一條聚合線要點相鄰的兩段（或頭尾兩段）';}
  for(const X of[P,Q])if(X.e.t==='pline'){const n=plVerts(X.e).length;if(X.e.closed||X.k!==0&&X.k!==n-2)return'兩條不同的線做圓角，聚合線要點頭或尾那一段';}
  const I=crossAt(P.a,P.b,Q.a,Q.b);if(!I)return'兩條線平行，做不出圓角';
  const kp1=keepEnd(P,I),kq=keepEnd(Q,I);for(const[X,k]of[[P,kp1],[Q,kq]])if(X.e.t==='pline'){const n=plVerts(X.e).length;if(n>2&&(k==='a')!==(X.k===n-2))return'點靠近要接的那一頭';}
  const a=P[kp1],b=Q[kq];if(dist(a,I)<1e-9||dist(b,I)<1e-9)return'兩條線已經接在端點上，點靠裡面一點';const g=filletGeo(I,unit(I,a),dist(I,a),unit(I,b),dist(I,b),r);if(typeof g==='string')return g;
  if(P.e.t==='line'&&Q.e.t==='line'){const cut=(X,k,T)=>{const c=JSON.parse(JSON.stringify(X.e));c[k==='a'?'b':'a']=T.slice();delete c.bb;return c;},add=[cut(P,kp1,g.A),cut(Q,kq,g.B)];
    if(g.bu){const ta=Math.atan2(g.A[1]-g.o[1],g.A[0]-g.o[0]),tb=Math.atan2(g.B[1]-g.o[1],g.B[0]-g.o[0]),pr=P.e.ly===Q.e.ly?keepProps(P.e):{ly:st.cur};add.push(Object.assign({t:'arc',o:g.o,r:g.r,a0:g.bu>0?ta:tb,a1:g.bu>0?tb:ta},pr));}return{rm:[P.e,Q.e],add};}
  // 有一條是聚合線：接成一條（同 AutoCAD）。chain＝從遠端走到切點
  const chain=(X,k,T)=>{if(X.e.t==='line')return{V:[X[k].slice(),T],B:[0]};const V=plVerts(X.e),n=V.length,B=Array.from({length:n-1},(_,i)=>(X.e.bu||[])[i]||0);if(k==='a')return{V:[...V.slice(0,n-1),T],B};return{V:[...V.slice(1).reverse(),T],B:B.slice().reverse().map(x=>-x)};};
  const c1=chain(P,kp1,g.A),c2=chain(Q,kq,g.B),rV=c2.V.slice().reverse(),rB=c2.B.slice().reverse().map(x=>-x),base=P.e.t==='pline'?P.e:Q.e;
  return{rm:[P.e,Q.e],add:[g.bu?setV(base,[...c1.V,...rV],[...c1.B,g.bu,...rB,0],false):setV(base,[...c1.V,...rV.slice(1)],[...c1.B,...rB,0],false)]};}
function filletAll(e,r){const V=plVerts(e),n=V.length,B=V.map((_,i)=>(e.bu||[])[i]||0),nV=[],nB=[];let ok=0,no=0;
  for(let i=0;i<n;i++){const p=(i-1+n)%n,end=!e.closed&&(i===0||i===n-1);let g=null;if(!end&&!B[p]&&!B[i]){const a=V[p],b=V[(i+1)%n],I=V[i];// 每一邊只讓一半給這個角，兩頭才不會打架
        g=filletGeo(I,unit(I,a),dist(I,a)/((e.closed||p>0)?2:1),unit(I,b),dist(I,b)/((e.closed||i+1<n-1)?2:1),r);if(typeof g==='string'){g=null;no++;}else ok++;}
    if(g&&g.bu){nV.push(g.A,g.B);nB.push(g.bu,B[i]);}else{nV.push(V[i].slice());nB.push(B[i]);}}
  const c=JSON.parse(JSON.stringify(e));delete c.bb;delete c.kv;c.av=nV;c.bu=nB;plBuild(c);return{c,ok,no};}
function filletSwap(R){snapshot();const i=st.ents.indexOf(R.rm[0]);st.ents.splice(i,1,R.add[0]);const j=R.rm[1]?st.ents.indexOf(R.rm[1]):-1;if(j>=0)st.ents.splice(j,1);for(const e of R.add.slice(1))st.ents.push(e);saveDraw();schedule();}
function cmdFillet(){let A=null,multi=false,all=false,n=0;const rad0=()=>PCV.get('filR',0);
  return{kind:'pickObj',name:'fillet',filter:e=>!e.imp&&!blkLocked(e)&&(e.t==='line'||e.t==='pline'),
    hint(){return[(all?'圓角：點聚合線，每個角都做':A?'圓角：點第二條線':'圓角：點第一條線（點要留下的那一側）')+`　半徑 ${rad0()}`,true];},
    extraBtns(){return[{t:'半徑',f:()=>window.__pc.ask1('圓角半徑（0＝接成尖角）',rad0(),v=>PCV.set('filR',v),true)},{t:'整條聚合線',c:all?'on':'',f:()=>{all=!all;A=null;selSet.clear();}},{t:'多重',c:multi?'on':'',f:()=>{multi=!multi;}}];},
    onNum(v){if(v<0){say('半徑不能是負的');return;}PCV.set('filR',v);},
    onPick(e,w){const r=rad0(),fin=()=>{n++;A=null;selSet.clear();if(!multi)endCmd();};
      if(all){if(e.t!=='pline'||e.spl){toast('要點聚合線');return;}if(!(r>0)){toast('先打半徑');return;}const R=filletAll(e,r);if(!R.ok){toast('半徑太大，沒有一個角做得出來');return;}filletSwap({rm:[e],add:[R.c]});say(`圓角 ${R.ok} 個`+(R.no?`，${R.no} 個太短沒做`:''));fin();return;}
      const P=filletPick(e,w.slice());if(typeof P==='string'){toast(P,2500);return;}if(!A){A=P;selSet=new Set([e]);schedule();return;}
      if(!st.ents.includes(A.e)){A=null;return;}const R=filletDo(A,P,r);if(typeof R==='string'){toast(R,3000);return;}filletSwap(R);fin();},
    ok(){endCmd();if(n>1)say(`圓角做了 ${n} 個`);}};}

/* ---------- 複製性質（使用者 2026-12-29：CAD 最常用的就是 MA）：同 AutoCAD，點來源後，點一個馬上變一個，也可以框，Enter 結束。
   先選好一個再打 MA＝那個就是來源。來源可以是底圖；整個指令算一次復原 ---------- */
function cmdMatch(){const pre=!cmd&&selCount()===1?[...selSet][0]:!cmd&&!selSet.size&&selE?selE:null;if(pre){selSet.clear();selE=null;return matchTo(pre);}
  return{kind:'pickObj',name:'match',filter:null,hint(){return['複製性質：點來源物件（底圖的也可以）',true];},ok(){endCmd();},onPick(s){endCmd();startCmd(matchTo(s));}};}
function matchTo(S){const own=!S.imp,L=own?layerOf(S.ly):impLayers.find(l=>l.name===S.ly);let snap=false;const done=new Set();
  const c=selectStage({title:'複製性質',next(){endCmd();},hint(){return[`複製性質（來源圖層 ${S.ly}）：點要改的物件，馬上套用${done.size?`，已改 ${done.size} 個`:''}；Enter 結束`,true];},extra:{name:'match',filter:ownOnly}});
  c.onSel=()=>{const E=[...selSet].filter(e=>!e.imp&&e!==S&&st.ents.includes(e));selSet.clear();if(!E.length){schedule();return;}if(!snap){snapshot();snap=true;}
    if(!own&&!st.layers.some(l=>l.name===S.ly)){st.layers.push({name:S.ly,ci:L?hexAci(L.c):hexAci(S.c),lt:L&&L.lt&&!/^BY/i.test(L.lt)?L.lt:'CONTINUOUS',on:true});say(`多了一個圖層「${S.ly}」`);}
    const T=layerOf(S.ly),ci=own?S.ci:hexAci(S.c),lt=S.lt&&!/^BY(LAYER|BLOCK)$/i.test(S.lt)?S.lt:null,h=S.h>0&&(S.t==='text'||S.t==='dim')?S.h:null;
    for(const e of E){done.add(e);e.ly=S.ly;if(ci==null||ci===T.ci)delete e.ci;else e.ci=ci;if(['line','pline','circle','arc'].includes(e.t)&&!isWide(e)){if(lt&&lt!==T.lt)e.lt=lt;else delete e.lt;}
      if(own&&isWide(S)&&e.t==='pline'){e.w=S.w;e.lt='CONTINUOUS';}if(h&&(e.t==='text'||e.t==='dim')){const k=h/(e.h||h);if(e.t==='text'){e.ls=(e.ls||e.h*1.667)*k;e.y0=(e.y0||0)*k;}e.h=h;}for(const x of['bb','rc','_sg'])delete e[x];}
    saveSettings();saveDraw();refreshCmd();schedule();};
  c.ok=()=>{const n=done.size;endCmd();say(n?`複製性質：${n} 個改成「${S.ly}」`:'複製性質：沒有改東西');};
  const p0=c.preview;c.preview=function(){if(p0)p0.call(this);drawEnt(S,'rgba(90,220,255,.55)',6,true);};return c;}// 來源亮藍色，才記得是照哪一個

/* ---------- 陣列：矩形（欄、列、間距、方向角）、環形（中心、總數、角度、要不要轉） ---------- */
function cmdArray(){return selectStage({title:'陣列',next(){const sel=[...selSet],q=window.__pc,V=PCV.get('arr',{c:3,r:2,dx:10,dy:10,a:0,n:6,f:360}),keep=()=>PCV.set('arr',V);
  const make=(F,msg)=>{if(F.length*sel.length>20000){toast(`會產生 ${F.length*sel.length} 個，太多了`);endCmd();return;}snapshot();for(const f of F){const gm=new Map();for(const e of sel){const c=ownCopy(e,gm);f(c);delete c.bb;delete c.ldr;delete c.ldk;st.ents.push(c);}}saveDraw();endCmd();say(msg);};
  const cnt=(p,d,cb)=>q.ask1(p,d,v=>{if(v!==Math.floor(v)||v<1){say('要打 1 以上的整數');endCmd();return;}cb(v);});
  const rectA=()=>cnt('陣列：橫向幾個（欄數）',V.c,c=>cnt('陣列：直向幾個（列數）',V.r,r=>q.ask1('橫向間距（負的＝往左）',V.dx,dx=>q.ask1('直向間距（負的＝往下）',V.dy,dy=>q.ask1('方向角（橫向那排朝哪裡，東起逆時針）',V.a,a=>{Object.assign(V,{c,r,dx,dy,a});keep();
      const k=rad(a),cs=Math.cos(k),sn=Math.sin(k),F=[];for(let j=0;j<r;j++)for(let i=0;i<c;i++){if(!i&&!j)continue;const X=i*dx,Y=j*dy,m=[X*cs-Y*sn,X*sn+Y*cs];F.push(e=>xform(e,p=>[p[0]+m[0],p[1]+m[1]],0));}
      if(!F.length){endCmd();return;}make(F,`矩形陣列 ${c} × ${r}`);},'any'),'any'),'any')));
  const ringA=()=>{startCmdKeep(pointsCmd({name:'array',keypad:'xy',init(){kp.setMode('xy');},hint(){return['環形陣列：點中心',true];},ok(){endCmd();},
      onPoint(o){cnt('環形陣列：總共幾個（含原本的）',V.n,n=>q.ask1('分布的角度（360＝一整圈，負的＝順時針）',V.f,f=>{Object.assign(V,{n,f});keep();
        q.askYN('要跟著轉方向嗎',rot=>{const s=Math.abs(Math.abs(f)-360)<1e-9?f/n:n>1?f/(n-1):0,b=sel.map(entBox).reduce((a,x)=>[Math.min(a[0],x[0]),Math.min(a[1],x[1]),Math.max(a[2],x[2]),Math.max(a[3],x[3])]),m=[(b[0]+b[2])/2,(b[1]+b[3])/2],F=[];
          for(let i=1;i<n;i++){const k=rad(s*i),c=Math.cos(k),d=Math.sin(k);if(rot)F.push(e=>rotEnt(e,o,k));else{const t=[o[0]+(m[0]-o[0])*c-(m[1]-o[1])*d-m[0],o[1]+(m[0]-o[0])*d+(m[1]-o[1])*c-m[1]];F.push(e=>xform(e,p=>[p[0]+t[0],p[1]+t[1]],0));}}
          if(!F.length){endCmd();return;}make(F,`環形陣列 ${n} 個`);});},'any'));},
      preview(){if(cur){const p=toS(cur.p);ctx.strokeStyle='#ffd24a';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(p[0],p[1],6,0,TAU);ctx.stroke();}}}));selSet=new Set(sel);};
  q.askOpt('陣列：哪一種（Enter＝矩形）',[['矩形','R',rectA],['環形','P',ringA]],rectA);
},extra:{name:'array',group:true}});}

/* ---------- 直接存成檔案：第一次選位置，之後 Ctrl+S 蓋同一個檔；每張圖各記各的 ----------
   檔案控制權（handle）存在自己的 IndexedDB，重新整理後還記得，瀏覽器會再問一次可不可以寫 */
const fileH=new Map();
function fhDb(mode,f){return new Promise((res,rej)=>{const r=indexedDB.open('cadpyard-pc',1);r.onupgradeneeded=()=>r.result.createObjectStore('fh');r.onerror=()=>rej(r.error);r.onsuccess=()=>{const d=r.result,t=d.transaction('fh',mode),q=f(t.objectStore('fh'));t.oncomplete=()=>{d.close();res(q&&q.result);};t.onerror=t.onabort=()=>{d.close();rej(t.error);};};});}
async function saveFile(as){if(cmd)endCmd();saveDrawNow();saveSettings();if(!st.ents.length){toast('這張圖上你還沒畫東西');return;}
  if(!window.showSaveFilePicker){exportDXF(false);return;}// 瀏覽器不支援：照舊下載
  const k=drawKey||'';let h=as?null:fileH.get(k);
  try{if(!h&&!as)try{h=await fhDb('readonly',s=>s.get(k));}catch(_){}
    if(h&&h.queryPermission&&await h.queryPermission({mode:'readwrite'})!=='granted'&&await h.requestPermission({mode:'readwrite'})!=='granted'){say('沒有允許寫入，沒有存');return;}
    if(!h){h=await window.showSaveFilePicker({suggestedName:exportName(),types:[{description:'DXF 圖檔',accept:{'application/dxf':['.dxf']}}]});}
    const n=st.ents.length,w=await h.createWritable();await w.write(new Blob([new TextEncoder().encode(buildDXF())],{type:'application/dxf'}));await w.close();
    fileH.set(k,h);try{await fhDb('readwrite',s=>{s.put(h,k);});}catch(_){}toast(`已存成 ${h.name}（我畫的 ${n} 個，不含底圖）`,3000);
  }catch(e){if(e&&e.name==='AbortError'){say('取消存檔');return;}
    if(e&&(e.name==='NotFoundError'||e.name==='InvalidStateError')&&!as){fileH.delete(k);try{await fhDb('readwrite',s=>{s.delete(k);});}catch(_){}toast('原本那個檔不見了，重新選位置',2500);return saveFile(true);}
    toast('沒有存成功：'+(e&&e.message||e)+'。檔案如果正在 AutoCAD 裡開著，先關掉或另存（SAVEAS）',6000);}}

/* ---------- 開圖：背景解析（reader.js），解好的存起來，同一個檔第二次直接載入 ----------
   用檔案內容的 SHA-256 認，檔名一樣但改過的圖不會拿到舊的；CAD_PARSER＝解析器的指紋（發佈時算），解析器改了就作廢。 */
window.CAD_READ=async function(bytes,ext,name){const t0=performance.now(),sec=()=>Math.round((performance.now()-t0)/1000),parser=window.CAD_PARSER||'dev';let key='';
  try{key=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('')+'|'+parser;const r=await cacheGet(key,name);if(r){say(`從暫存載入（${((performance.now()-t0)/1000).toFixed(1)} 秒）`);return r;}}catch(e){console.warn('開圖暫存',e);}
  const tick=setInterval(()=>{if(sec()>=3)busy(true,`解析「${name}」中…　${sec()} 秒`+(bytes.length>8e6?'（大圖第一次比較久，下次開會快很多）':''));},500);
  try{return await new Promise((res,rej)=>{let w;try{w=new Worker('pc/reader.js?v='+encodeURIComponent(parser),{type:'module'});}catch(e){e.noWorker=true;rej(e);return;}
      const ents=[];let got=false;w.onmessage=e=>{const d=e.data;if(d.c){got=true;for(const x of d.c)ents.push(x);}else if(d.err){w.terminate();rej(new Error(d.err));}
        else if(d.done){if(ents.length!==d.n){w.terminate();rej(new Error('資料沒有收完整'));return;}if(!d.n){w.terminate();rej(new Error('裡面讀不到東西，檔案可能壞掉，或版本太新'));return;}res(Object.assign({ents},d.r));}
        else if('stored'in d){if(d.stored&&d.stored!=='ok')say('開圖暫存沒有存：'+d.stored);w.terminate();}};
      w.onerror=e=>{w.terminate();const x=new Error(e.message||'背景讀圖失敗');x.noWorker=!got;rej(x);};const b=bytes.slice().buffer;w.postMessage({buf:b,ext,key,parser,name},[b]);});
  }catch(e){if(!e.noWorker)throw e;console.warn('改在前面解析',e);return(await import(new URL('dwg.js',document.baseURI).href)).readCad(bytes.slice().buffer,ext);}finally{clearInterval(tick);}};
function cacheDb(){return new Promise((s,f)=>{const q=indexedDB.open('cadpyard-pc-cache',1);q.onupgradeneeded=()=>{q.result.createObjectStore('m');q.result.createObjectStore('c');};q.onsuccess=()=>s(q.result);q.onerror=()=>f(q.error);});}
async function cacheGet(key,name){const d=await cacheDb(),one=(st,k)=>new Promise((s,f)=>{const q=d.transaction(st).objectStore(st).get(k);q.onsuccess=()=>s(q.result);q.onerror=()=>f(q.error);});
  try{const m=await one('m',key);if(!m)return null;busy(true,`載入「${name}」…`);const ents=[];for(let i=0;i<m.chunks;i++){const a=await one('c',key+'#'+String(i).padStart(5,'0'));if(!a)return null;for(const x of a)ents.push(x);}
    if(ents.length!==m.n)return null;m.t=Date.now();try{d.transaction('m','readwrite').objectStore('m').put(m,key);}catch(_){}return Object.assign({ents},m.r);}finally{d.close();}}
function cacheClear(){const q=indexedDB.deleteDatabase('cadpyard-pc-cache');q.onsuccess=()=>toast('開圖暫存清掉了（你畫的東西沒有動），下次開圖會重新解析',3000);q.onerror=q.onblocked=()=>toast('暫存正在用，關掉重開再清一次',3000);}
