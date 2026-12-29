'use strict';
/* Cadpyard 電腦版（2026-12-29 使用者：電腦版以指令為主，左手打指令、右手滑鼠；手機版以觸控為主，兩邊操作本來就該不同）
   同一套程式（index.html、app.js…），只有 /pc/ 會多載這支和 pc.css。指令、檢查、存檔都叫 app.js 的，這裡只管版面、鍵盤、滑鼠。
   鍵盤不用輸入框：直接收 window 的 keydown，中文輸入法開著也打得出指令。 */
(()=>{
const D=document,LS={get(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v;}catch(_){return d;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(_){}}};
const mk=(tag,id,cls,par)=>{const e=D.createElement(tag);if(id)e.id=id;if(cls)e.className=cls;(par||D.body).appendChild(e);return e;};
D.title='Cadpyard 電腦版';

/* ---------- 指令表：id、名稱、全名（第一個是主要的，其他也打得通）、AutoCAD 預設縮寫 ---------- */
const TABI=(()=>{const M={};for(const[k,,items]of TABS)if(Array.isArray(items))for(const[id,n,f]of items)M[id]={k,n,f};return M;})();
const click=id=>()=>{$(id).click();};
const CMDS=[
  ['pline',null,'PLINE','PL'],['line',null,'LINE','L'],['circle',null,'CIRCLE','C'],['arc',null,'ARC','A'],['wide',null,'DONUT WPLINE','DO'],['spline',null,'SPLINE','SPL'],['polygon',null,'POLYGON','POL'],
  ['text',null,'MTEXT TEXT DTEXT','T MT DT'],['ldr',null,'QLEADER LEADER MLEADER','LE LEAD MLD'],['dim',null,'DIMALIGNED DIMLINEAR DIM','DAL DLI'],['ins',null,'INSERT','I'],['pen',null,'SKETCH','SK'],
  ['move',null,'MOVE','M'],['copy',null,'COPY','CO CP'],['rot',null,'ROTATE','RO'],['mirror',null,'MIRROR','MI'],['scale',null,'SCALE','SC'],['offset',null,'OFFSET','O'],['trim',null,'TRIM','TR'],['extend',null,'EXTEND','EX'],
  ['join',null,'JOIN','J'],['brk',null,'BREAK','BR'],['del',null,'ERASE DELETE','E'],['chly',null,'LAYMCH CHLAYER','CHL'],['cclip',null,'COPYCLIP',''],['pclip',null,'PASTEORIG PASTECLIP',''],
  ['ed','編輯文字','TEXTEDIT DDEDIT','ED',()=>edText()],
  ['len',null,'DIST MEASUREGEOM','DI MEA'],['area',null,'AREA','AA'],['xy',null,'ID',''],['ll',null,'LATLON','LL'],['stake',null,'STAKE',''],['polar',null,'POLAR',''],
  ['undo','復原','UNDO','U',()=>{doUndo();updateUI();}],['redo','重做','REDO','',()=>{doRedo();updateUI();}],
  ['zoom','縮放畫面','ZOOM','Z',()=>askZoom(),1],['find','搜尋','FIND','',click('tFind'),1],['layer','圖層','LAYER','LA',()=>{fillLayerSheet();openSheet('layerSheet');},1],
  ['osnap','鎖點設定','OSNAP','OS',()=>{fillOsnaps($('osnapsQ'));openSheet('snapSheet');},1],['options','設定','OPTIONS','OP',click('tSet'),1],
  ['ortho','正交','ORTHO','',()=>tgOrtho(),1],['snap','鎖點開關','SNAPMODE','',()=>tgSnap(),1],['grid','方格線','GRID','',()=>{gridCycle();ui();},1],['lock','鎖定底圖','LOCKBASE','',()=>{lockBaseToggle();ui();},1],
  ['open','開檔','OPEN','',()=>$('cadFile').click()],['save','存檔','QSAVE SAVE','',()=>saveNow()],['dxf','匯出 DXF','DXFOUT EXPORT','EXP',click('expSave')],['new','空白圖','NEW QNEW','',click('newBlank')],['file','檔案','FILE','',click('tFile')],
  ['rchk',null,'AREACHECK','RCHK'],['tick',null,'TICK',''],['addr',null,'ADDR',''],['chkset',null,'CHKSET',''],
  ['regen','重畫','REGEN REDRAW','RE',()=>{invalidate();},1],['alias','指令縮寫','ALIASEDIT HELP','',()=>openAlias(),1],
].map(([id,z,full,al,f,t])=>({id,z:z||TABI[id].n,full:full.split(' '),def:al?al.split(' '):[],f,t:!!t}));
const byId=Object.fromEntries(CMDS.map(c=>[c.id,c]));
let AL={},AM=new Map();// 縮寫：{全名:[縮寫…]}；AM＝縮寫或全名 → 指令
function buildAlias(){AL=LS.get('cadpyard.pcAlias',{});AM=new Map();for(const c of CMDS){c.al=Array.isArray(AL[c.full[0]])?AL[c.full[0]]:c.def;for(const n of c.full)AM.set(n,c);}for(const c of CMDS)for(const a of c.al)if(!AM.has(a)||!AM.get(a).al.includes(a))AM.set(a,c);}
buildAlias();
const tag=c=>c.al[0]||c.full[0];

/* ---------- 版面 ---------- */
const T=mk('div','pcT','pc'),L=mk('div','pcL','pc'),C=mk('div','pcC','pc'),S=mk('div','pcS','pc'),A=mk('div','pcA','pc'),M=mk('div','pcM','pc'),TIP=mk('div','pcTip','pc');
const Hs=mk('div','pcH','',C),Pr=mk('div','pcP','',C),In=mk('div','pcI','',C);
const X=mk('div','pcX','',$('wrap'));X.innerHTML='<i id="pcXh"></i><i id="pcXv"></i><div id="pcXb"></div><div id="pcD"></div>';const Xh=$('pcXh'),Xv=$('pcXv'),Xb=$('pcXb'),Dy=$('pcD');
function tip(b,c){b.onmouseenter=()=>{TIP.innerHTML='';TIP.append(c.z);const k=mk('b','','',TIP);k.textContent=tag(c);TIP.style.display='block';const r=b.getBoundingClientRect(),w=TIP.offsetWidth;TIP.style.left=Math.min(r.right+8,innerWidth-w-6)+'px';TIP.style.top=r.top+2+'px';};b.onmouseleave=()=>{TIP.style.display='none';};}
{const nm=mk('b','','',T);nm.textContent='Cadpyard';
  const bt=(t,f,ic)=>{const b=mk('button','','',T);if(ic){b.innerHTML=svg(ic);b.title=t;}else b.textContent=t;b.onclick=()=>{b.blur();f(b);};return b;};
  bt('檔案',()=>runC(byId.file));bt('圖層',()=>runC(byId.layer));
  bt('檢查',b=>menu(b,[...TABS.find(t=>t[0]==='chk')[2].map(([id,n,f])=>[n,byId[id]?()=>runC(byId[id]):f,byId[id]&&tag(byId[id])]),...TABS.find(t=>t[0]==='life')[2].map(([,n,f])=>[n,f])]));
  bt('設定',b=>menu(b,[['設定…',()=>runC(byId.options),tag(byId.options)],['鎖點設定…',()=>runC(byId.osnap),tag(byId.osnap)],['指令縮寫…',()=>openAlias(),'F1'],['工具列 顯示／隱藏',()=>{D.body.classList.toggle('notools');LS.set('cadpyard.pcNoTools',D.body.classList.contains('notools'));}],['指令紀錄',()=>D.body.classList.toggle('hist'),'F2']]));
  mk('i','','',T);bt('開檔（Ctrl+O）',()=>runC(byId.open),'file');bt('復原（Ctrl+Z）',()=>runC(byId.undo),'undo');bt('重做（Ctrl+Y）',()=>runC(byId.redo),'redo');bt('全圖（滾輪鍵點兩下）',()=>{zPush();zoomFit();},'fit');bt('搜尋（Ctrl+F）',()=>runC(byId.find),'find');
  mk('span','pcF','',T);
  for(const[k,n,items]of TABS.filter(t=>REP_TABS.includes(t[0]))){const p=mk('p','','',L);p.textContent=n;const g=mk('div','','',L);for(const[id]of items){const b=mk('button','','',g),c=byId[id];b.dataset.id=id;b.innerHTML=svg(id);tip(b,c);b.onclick=()=>{b.blur();runC(c,true);};}}
  if(LS.get('cadpyard.pcNoTools',false))D.body.classList.add('notools');}
S.innerHTML='<span id="pcXY"></span><span class="sp"></span><button data-f="snap">F3 鎖點</button><button data-f="ortho">F8 正交</button><button data-f="grid"></button><button data-f="lock">F4 鎖底圖</button><button id="pcLy" title="目前圖層（點一下換）"></button>';
S.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{b.blur();byId[b.dataset.f].f();ui();});$('pcLy').onclick=()=>{$('pcLy').blur();runC(byId.layer);};
S.querySelector('[data-f=snap]').oncontextmenu=e=>{e.preventDefault();runC(byId.osnap);};
function menu(b,L){const r=b.getBoundingClientRect();if(M.style.display==='block'&&M._b===b){M.style.display='none';return;}M._b=b;M.innerHTML='';
  for(const[n,f,k]of L){const x=mk('button','','',M);x.textContent=n;if(k){const e=mk('em','','',x);e.textContent=k;}x.onclick=()=>{M.style.display='none';f();};}M.style.left=r.left+'px';M.style.top=r.bottom+4+'px';M.style.display='block';}
addEventListener('pointerdown',e=>{if(M.style.display==='block'&&!M.contains(e.target)&&!T.contains(e.target))M.style.display='none';},true);

/* ---------- 指令列：紀錄、提示、正在打的字 ---------- */
let buf='',hint='',hintBtn=null,hist=[],past=[],pi=-1,sug=[],si=0,ask=null,opts=[],user=false;
function log(t){t=String(t||'').replace(/\n+/g,'　').trim();if(!t||hist[hist.length-1]===t)return;hist.push(t);if(hist.length>300)hist.shift();const d=mk('div','','',Hs);d.textContent=t;while(Hs.children.length>300)Hs.firstChild.remove();Hs.scrollTop=1e9;}
const words=s=>String(s||'').replace(/（拖曳微調）/g,'').replace(/拖曳(游標)?微調(位置)?(（[^）]*）)?，再/g,'').replace(/拖曳微調/g,'').replace(/，?按「框選」.*$/,'').replace(/按 ✓/g,'按 Enter').replace(/✓/g,'Enter').replace(/點一下或按 Enter 確定/g,'點一下確定');
/** 指令按鈕 → [選項(字母)]。字母先看名稱，撞到就換下一個 */
const OPT=[[/閉合/,'C'],[/^垂直/,'P'],[/^參考/,'R'],[/^多重/,'M'],[/^通過/,'T'],[/^2P$/,'2P'],[/^3P$/,'3P'],[/^中心$/,'CE'],[/^寬 /,'W'],[/^多段線$/,'PL'],[/^圓$/,'CI'],[/^樣式/,'S'],[/^小數/,'D'],[/^字高/,'H'],[/邊$/,'N'],[/^內接$/,'I'],[/^外切$/,'C'],[/^邊$/,'E'],[/^類型/,'T'],[/^箭頭/,'A'],[/^角度/,'A'],[/^比例/,'S'],[/^在此斷開$/,'F'],[/^清單$/,'L'],[/原物件$/,'E'],[/^複製$/,'C'],[/^導航$/,'N'],[/^街景$/,'S'],[/^地球$/,'G'],[/^文字$/,'T'],[/^引線$/,'L'],[/^換測站$/,'B'],[/^交會$/,'X'],[/^支距$/,'O'],[/^退回$/,'U']];
const HIDE=/^(框選中?|套索|矩形|底圖已鎖|鎖定底圖)$/;
function getOpts(){if(!cmd||cmd.kind==='pen')return[];const B=[];let b=[];try{b=cmd.extraBtns?cmd.extraBtns():[];}catch(_){}
  for(const x of b)if(!x.d&&!HIDE.test(x.t))B.push(x);
  if(cmd.kind==='points'&&GEO_OK.test(cmd.name||'')&&!cmd.geo){B.push({t:'交會',f:()=>geoStart('x')},{t:'支距',f:()=>geoStart('o')});}
  if(cmd.pts&&cmd.pts.length&&!cmd.live)B.push({t:'退回',f:cmdUndoPt});
  const used=new Set();return B.map(x=>{let k=(OPT.find(o=>o[0].test(x.t))||[])[1];if(!k||used.has(k))k='ZYVQKJGFHWBDEIMNRSAL'.split('').find(c=>!used.has(c));used.add(k);return{t:x.t,k,on:/\bon\b/.test(x.c||''),f:x.f};});}
function runOpt(o){log(o.t);user=!/閉合|斷開/.test(o.t);try{o.f();}finally{user=false;}clr();after();}
let prSig='';
function prompt1(){let t='';opts=getOpts();
  if(ask){t=ask.p;opts=ask.o||[];}
  else if(cmd){const c0=cur,first=cmd.kind==='points'&&!cmd.live&&cmd.pts&&!cmd.pts.length;let h=null;if(first)cur=null;try{h=cmd.hint&&[].concat(cmd.hint());}finally{if(first)cur=c0;}
    t=h?words(h[1]==='big'?h[0].replace(/\n/g,'　'):h[0].split('\n')[0]):'';}
  else t=hint;
  const sig=t+'|'+opts.map(o=>o.k+o.t+o.on).join()+(hintBtn&&!cmd?hintBtn.t:'');if(sig!==prSig){prSig=sig;Pr.textContent=t||'輸入指令';if(opts.length){Pr.append('　[');opts.forEach((o,i)=>{if(i)Pr.append('／');const b=mk('button','',o.on?'on':'',Pr);b.textContent=`${o.t}(${o.k})`;b.onclick=()=>{b.blur();runOpt(o);};});Pr.append(']');}
    if(!cmd&&!ask&&hintBtn){Pr.append('　');const b=mk('button','','',Pr),f=hintBtn.f;b.textContent=hintBtn.t;b.onclick=()=>{b.blur();f();};}}
  drawIn();}
function drawIn(){In.innerHTML='';const s=mk('span','','',In);s.textContent=(cmd?nameOf(cmd):'指令')+'：';In.append(buf);mk('u','','',In);}
const nameOf=c=>{const m={leader:'ldr',marea:'area',mlen:'len',copyclip:'cclip'}[c.name]||c.name;return(byId[m]||{}).z||({geo:'取點',grip:'夾點',textalign:'取方向',pin:'經緯度'})[c.name]||'指令';};
const toolId=()=>cmd&&({leader:'ldr',marea:'area',mlen:'len',copyclip:'cclip'}[cmd.name]||cmd.name);

/* ---------- 自動補全 ---------- */
const idleish=()=>!cmd||(cmd.kind==='select'?!selSet.size:cmd.kind==='points'?!(cmd.pts&&cmd.pts.length)&&!cmd.geo:cmd.name==='offset'?!cmd.src:true);
function suggest(){sug=[];si=0;const q=buf.toUpperCase().trim();if(!q||ask||isNum(q)||/[@,<]/.test(q)||opts.some(o=>o.k===q)&&cmd){A.style.display='none';return;}
  const R=[];for(const c of CMDS){if(cmd&&!c.t&&!idleish())continue;const al=c.al.filter(a=>a.startsWith(q)),fu=c.full.filter(a=>a.startsWith(q));const zh=c.z.includes(buf.trim());if(!al.length&&!fu.length&&!zh)continue;
    const ex=AM.get(q)===c;R.push([ex?0:al.length?1+al[0].length/100:fu.length?2+(c.al[0]?0:.5):3,c,ex?q:al[0]||fu[0]||tag(c)]);}
  R.sort((a,b)=>a[0]-b[0]);sug=R.slice(0,8).map(r=>[r[1],r[2]]);A.innerHTML='';
  sug.forEach(([c,k],i)=>{const d=mk('div','',i===si?'on':'',A);d.innerHTML=`<b></b><span></span><s></s>`;d.children[0].textContent=k;d.children[1].textContent=c.z;d.children[2].textContent=c.full[0];d.onclick=()=>{clr();runC(c);};});A.style.display=sug.length?'block':'none';}
function sugMove(d){if(!sug.length)return false;si=(si+d+sug.length)%sug.length;[...A.children].forEach((x,i)=>x.classList.toggle('on',i===si));return true;}

/* ---------- 執行指令 ---------- */
/** 電腦版：畫完一個就結束，Enter／空白鍵再重複（同 AutoCAD）；手機版是畫完自動接著畫。
    app.js 畫完會自己叫 startCmd(同一個指令)，這裡攔下來改成結束；使用者自己叫的（user）照樣開始 */
const ONE=new Set(['pline','line','wide','circle','arc','spline','polygon','dim','leader','text','mlen']);
const start0=startCmd,end0=endCmd;
startCmd=function(c){if(!user&&cmd&&c&&c.name===cmd.name&&ONE.has(c.name)){endCmd();return;}start0(c);if(cmd===c)hook(c);};
endCmd=function(){lastSel=selSet.size?[...selSet]:lastSel;win=null;boxNow=null;end0();};
let lastSel=[];
function hook(c){if(c.name==='offset'){// 偏移：滑鼠在哪一側就先畫給你看
    const p0=c.preview;c.preview=function(){p0.call(this);if(this.src&&!this.thru&&this.dist()&&mw){const r=offsetEnt(this.src,this.dist(),mw,true);if(r){ctx.save();ctx.globalAlpha=.6;drawTemp(r);ctx.restore();}}};}}
function runC(c,mouse){if(!c)return;if(cmd&&!c.t){if(!idleish()&&!mouse){log(`「${nameOf(cmd)}」還沒結束：先按 Enter 完成，或 Esc 取消`);return;}if(cmd)keepDraw();if(cmd)endCmd();}
  log(`${c.full[0]}　${c.z}`);ask=null;user=true;try{
    const t=TABI[c.id];if(t&&!c.f){if(REP_TABS.includes(t.k))lastCmd={n:t.n,f:t.f,c};const k=t.f();if(k)startCmd(k);}else c.f();}finally{user=false;}after();}
function repeat(){if(!lastCmd)return;const c=lastCmd.c||CMDS.find(x=>TABI[x.id]&&TABI[x.id].f===lastCmd.f);if(c)runC(c);else{user=true;try{repeatCmd();}finally{user=false;}after();}}
/** 做完一步：游標接回滑鼠的位置、提示更新 */
function after(){if(cmd&&cmd.keypad&&!live&&!tabbed&&!locked())kp.act=cmd.name==='rot'&&cmd.pts&&cmd.pts.length&&kp.mode==='la'?'A':kp.fields()[0][0];// 每一點都從長度開始打，旋轉從角度
  if(mw)track(mw);ui();schedule();}
function keepDraw(){if(cmd&&cmd.finish&&cmd.pts&&cmd.pts.length>=2&&(cmd.name==='pline'||cmd.name==='wide')){cur=null;cmd.finish();return true;}return false;}
function invalidate(){try{invalidateBase();}catch(_){}schedule();}
function saveNow(){saveDrawNow();saveSettings();toast('已存在這台電腦的瀏覽器裡（平常也會自動存）；要交出去用 DXFOUT 匯出',3500);}
function edText(){const e=[...selSet].find(x=>!x.imp&&x.t==='text')||(selE&&!selE.imp&&selE.t==='text'?selE:null);if(e){openTextEdit(e);return;}
  startCmd({kind:'pickObj',name:'ed',filter:x=>!x.imp&&x.t==='text',hint:()=>['編輯文字：點自己寫的字',true],onPick(x){endCmd();openTextEdit(x);},ok(){endCmd();}});}
/* 縮放畫面 */
const zs=[];function zPush(){zs.push({...st.view});if(zs.length>40)zs.shift();}
function askZoom(){ask={p:'縮放畫面：直接拉一個窗，或打倍數（2X）；Enter＝全圖',o:[{t:'全圖',k:'A',f:()=>zDo('A')},{t:'窗選',k:'W',f:()=>{ask={p:'窗選：點第一個角',pick:zPick};}},{t:'前一個',k:'P',f:()=>zDo('P')}],
  on(s){if(!s||s==='A'||s==='E'){zDo('A');return;}if(s==='P'){zDo('P');return;}if(s==='W'){ask={p:'窗選：點第一個角',pick:zPick};return;}const m=/^(\d*\.?\d+)X?$/.exec(s);if(m&&+m[1]>0){zPush();const w=toW([W/2,H/2]),k=clampS(st.view.s*+m[1]);st.view={s:k,ox:W/2-w[0]*k,oy:H/2+w[1]*k};zEnd();}else log('打 A、W、P 或倍數');},pick:zPick};}
function zEnd(){ask=null;schedule();saveSettings();}
function zDo(k){if(k==='P'){const v=zs.pop();if(v)st.view=v;else log('沒有前一個畫面');}else{zPush();zoomFit();}zEnd();}
function zPick(sp){const a=sp;ask={p:'窗選：點對角',a,pick(b){const x0=Math.min(a[0],b[0]),x1=Math.max(a[0],b[0]),y0=Math.min(a[1],b[1]),y1=Math.max(a[1],b[1]);boxNow=null;if(x1-x0<4||y1-y0<4){ask=null;return;}
  zPush();const p=toW([(x0+x1)/2,(y0+y1)/2]),k=clampS(st.view.s*Math.min(W/(x1-x0),H/(y1-y0)));st.view={s:k,ox:W/2-p[0]*k,oy:H/2+p[1]*k};zEnd();}};}

/* ---------- 數字、坐標 ---------- */
const norm=s=>s.replace(/，/g,',').replace(/＠/g,'@').replace(/＜/g,'<').replace(/．/g,'.').replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248));
const isNum=s=>/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s);
/** 角度：45.5、45d30'15"、45°30'15" */
function ang(s){if(isNum(s))return+s;const m=/^([-+]?)(\d+(?:\.\d+)?)[d°](?:(\d+(?:\.\d+)?)'?(?:(\d+(?:\.\d+)?)"?)?)?$/i.exec(s);if(!m)return null;const v=+m[2]+(+m[3]||0)/60+(+m[4]||0)/3600;return m[1]==='-'?-v:v;}
let lastPt=null;
/** X,Y＝絕對坐標；@dx,dy、@距離<角度＝從上一點算；距離<角度 沒打 @ 也當作從上一點 */
function parsePt(s){s=norm(s).replace(/\s/g,'');const rel=s[0]==='@';if(rel||s[0]==='#')s=s.slice(1);const b=cmdBase()||lastPt;
  let m=/^([^,]+),([^,]+)(,.*)?$/.exec(s);if(m&&isNum(m[1])&&isNum(m[2])){const x=+m[1],y=+m[2];if(!rel)return[x,y];return b?[b[0]+x,b[1]+y]:'還沒有上一點，不能用 @';}
  m=/^([^<]+)<(.+)$/.exec(s);if(m&&isNum(m[1])){const a=ang(m[2]);if(a==null)return'角度看不懂';if(!b)return'還沒有上一點，不能用 距離<角度';return[b[0]+ +m[1]*Math.cos(rad(a)),b[1]+ +m[1]*Math.sin(rad(a))];}
  if(rel&&!s)return b?b.slice():'還沒有上一點';return null;}
const isPt=s=>/[@,<#，＠＜]/.test(s);
let live=null,mp=null,mw=null,ms=null;// live＝正在打的欄位；mp＝滑鼠（鎖點後）的位置；mw、ms＝滑鼠的世界、螢幕位置
const locked=()=>Object.keys(kp.lock).some(k=>kp.lock[k]&&kp.vals[k]!=='');
const fieldOK=()=>!!cmd&&!!cmd.keypad&&(cmd.kind==='points'?(kp.mode!=='la'||!!cmdBase()):cmd.name==='offset');
/** 打的長度、角度套到滑鼠方向上 */
function constrain(){if(!cur||cmd.kind!=='points')return;const b=cmdBase(),m=mp||cur.p;
  if(kp.mode==='xy'){const x=kp.num('X'),y=kp.num('Y');if(x==null&&y==null)return;const p=[x??m[0],y??m[1]];cur={raw:p.slice(),p,snap:null,typed:true};return;}
  if(kp.mode!=='la'||!b)return;const l=kp.num('L'),a=kp.num('A');if(l==null&&a==null)return;
  const g=dist(b,m)>1e-12?Math.atan2(m[1]-b[1],m[0]-b[0]):(kp.ref||0),t=a!=null?rad(a):g,n=l!=null?l:(m[0]-b[0])*Math.cos(t)+(m[1]-b[1])*Math.sin(t),p=[b[0]+n*Math.cos(t),b[1]+n*Math.sin(t)];
  kp.ref=g;cur={raw:p.slice(),p,snap:null,typed:true};}
function setF(k,v){if(cmd.kind==='points'&&!cur&&mw&&!(cmd.live&&!cmd.geo))setCursorRaw(mw);kp.vals[k]=String(v);kp.lock[k]=true;live=k;constrain();refreshCmd();}
function clrF(){if(live){delete kp.lock[live];delete kp.vals[live];if(cmd&&cmd.name==='offset'&&live==='D'&&st.lastOff){kp.vals.D=String(st.lastOff);kp.lock.D=true;}live=null;if(cmd){if(mw&&!cmd.live)track(mw);refreshCmd();}}}
function clr(){buf='';live=null;tabbed=false;A.style.display='none';sug=[];drawIn();}
let tabbed=false;
function changed(){const s=norm(buf.trim());if(cmd&&!ask&&fieldOK()){const v=kp.act==='A'||kp.mode==='a'?ang(s):isNum(s)?+s:null;if(v!=null)setF(kp.act,kp.act==='A'||kp.mode==='a'?v:s);else clrF();}suggest();drawIn();dyn();}
function nextField(d){if(!fieldOK())return;const F=kp.fields().map(f=>f[0]);if(F.length<2)return;if(live)tabbed=true;live=null;buf='';kp.act=F[(F.indexOf(kp.act)+d+F.length)%F.length];drawIn();dyn();}
/** 滑鼠移動：游標跟著走，打到一半的長度、角度留著 */
function track(w){if(!cmd||cmd.kind!=='points'||(cmd.live&&!cmd.geo))return;
  if(cmd.live){cur={raw:w.slice(),p:w.slice(),snap:null};refreshCmd();return;}// 交會、支距輸入距離中：只記滑鼠在哪一側
  const V={...kp.vals},K={...kp.lock},a=kp.act,had=Object.keys(K).length;setCursorRaw(w);mp=cur?cur.p.slice():null;if(had){kp.vals=V;kp.lock=K;kp.act=a;constrain();prompt1();}dyn();}
function putPt(p){if(cmd.kind==='side'){cmd.onSide(p);clr();after();return;}if(cmd.kind!=='points'){log('這一步要點物件，不能打坐標');return;}
  cur={raw:p.slice(),p:p.slice(),snap:null,typed:true};kp.unlockAll();live=null;lastPt=p.slice();
  if(cmd.live){if(!cmd.geo){const q=toS(p);if(q[0]<0||q[1]<0||q[0]>W||q[1]>H){zPush();st.view.ox+=W/2-q[0];st.view.oy+=H/2-q[1];}if(cmd.name==='stake'&&cmd.stage==='P')cmd.tapLive(toS(p));else if(cmd.name==='stake'||cmd.name==='polar')cmd.ok();}refreshCmd();}else commitPoint();clr();after();}
function subNum(){const m=kp.mode;
  if(m==='la'){if(!cmdBase()){log('先點第一點，或打坐標 X,Y');return;}if(cmd.name==='rot'){cmd.ok();clr();after();return;}constrain();if(!cur||dist(cmdBase(),cur.p)<1e-9){log('長度是 0');return;}const p=cur.p.slice();commitPoint();lastPt=p;clr();after();return;}
  if(m==='xy'){if(kp.num('X')==null||kp.num('Y')==null){log('坐標要打 X,Y（或 Tab 換欄）');return;}putPt([kp.num('X'),kp.num('Y')]);return;}
  if(cmd.name==='offset'){const d=kp.num('D');if(!(d>0)){log('距離要大於 0');return;}if(cmd.src&&cmd.multi&&cmd.side)cmd.ok();else{st.lastOff=d;saveSettings();}clr();after();return;}
  cmd.ok();clr();after();}
/** Enter、空白鍵、右鍵 */
function enter(){const s=buf.trim(),q=s.toUpperCase();if(s){past.push(s);pi=past.length;}
  if(ask){const a=ask;if(a.on)a.on(q);else if(!s)ask=null;clr();after();return;}
  if(!s){if(!cmd){repeat();return;}if(tabbed||live){subNum();return;}
    if(cmd.fin){endCmd();after();return;}const c0=cmd;
    if(cmd.live)cmdOk();else{if(cmd.kind==='points')cur=null;if(cmd.ok)cmd.ok();else endCmd();if(cmd===c0&&!c0.fin&&ONE.has(c0.name)&&!c0.pts.length)endCmd();if(cmd){if(cmd!==c0&&cmd.res)log(cmd.res[0]);refreshCmd();}}after();return;}
  if(cmd){const o=opts.find(o=>o.k===q)||opts.find(o=>o.t===s);if(o){log(`${nameOf(cmd)}：${s}`);runOpt(o);return;}
    if(live){log(`${nameOf(cmd)}：${s}`);subNum();return;}
    if(isPt(s)){const p=parsePt(s);if(Array.isArray(p)){log(`${nameOf(cmd)}：${s}`);putPt(p);}else log(p||`「${s}」看不懂：坐標打 X,Y，相對 @dx,dy，極坐標 @距離<角度`);if(!Array.isArray(p)){clr();}return;}
    if(cmd.kind==='select'){const f=cmd.filter||(()=>1);let L=null;if(q==='ALL')L=st.ents.filter(e=>ownShown(e));else if(q==='P')L=lastSel.filter(e=>st.ents.includes(e));if(L){L=L.filter(f);for(const e of L)selSet.add(e);log(`選到 ${L.length} 個`);clr();refreshCmd();schedule();return;}}
    if(isNum(s)){log('先點第一點，或打坐標 X,Y');clr();return;}}
  else if(isPt(s)||isNum(s)){log('先打指令再輸入坐標');clr();return;}
  const pick=AM.get(q)||(sug[si]&&sug[si][0]);
  if(!pick){log(`沒有「${s}」這個指令（F1 看全部）`);clr();return;}
  const c=sug[si]?sug[si][0]:pick;clr();runC(c);}
function esc(){M.style.display='none';if(buf||live||tabbed){clrF();kp.unlockAll();clr();if(cmd&&mw)track(mw);prompt1();return;}
  if(ask){ask=null;boxNow=null;prompt1();schedule();return;}if(win){win=null;boxNow=null;schedule();return;}
  if(D.body.classList.contains('hist')){D.body.classList.remove('hist');return;}
  if(cmd){const n=nameOf(cmd);if(keepDraw())log(`${n}：已畫的留著`);else{cancelCmd();log(`取消　${n}`);}after();return;}
  hideGripMenu();if(smallHl)smallHl=false;selSet.clear();selE=null;hint='';hintBtn=null;updSelBar();ui();schedule();}

/* ---------- 鍵盤 ---------- */
const tgSnap=()=>{st.snap=!st.snap;saveSettings();updateUI();log('鎖點：'+(st.snap?'開':'關'));if(mw)track(mw);},tgOrtho=()=>{st.ortho=!st.ortho;saveSettings();updateUI();log('正交：'+(st.ortho?'開':'關'));if(mw)track(mw);};
const chr=e=>e.key.length===1&&e.key.charCodeAt(0)<128?e.key:/^Key[A-Z]$/.test(e.code)?e.code[3].toLowerCase():/^(Digit|Numpad)\d$/.test(e.code)&&!e.shiftKey?e.code.slice(-1):e.key.length===1?norm(e.key):'';
addEventListener('keydown',e=>{const t=e.target,typing=t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT',sh=[...D.querySelectorAll('.sheet.show')].pop(),k=e.key,ct=e.ctrlKey||e.metaKey;
  const eat=()=>{e.preventDefault();e.stopImmediatePropagation();};
  if($('busy').classList.contains('show')){if(!typing)eat();return;}
  if(sh){if(k==='Escape'){eat();sh.classList.remove('show');if(t.blur)t.blur();if(sh.id==='ldrSheet'&&cmd)endCmd();after();}
    else if(k==='Enter'&&!e.isComposing&&e.keyCode!==229){if(t.id==='ldrVal'){eat();$('ldrOk').click();after();}else if(t.id==='txtVal'&&ct||t.id==='txtH'||t.id==='txtA'){eat();$('txtOk').click();after();}}return;}
  if(typing)return;
  if(/^F\d+$/.test(k)){const F={F1:()=>openAlias(),F2:()=>{D.body.classList.toggle('hist');Hs.scrollTop=1e9;},F3:tgSnap,F4:()=>{lockBaseToggle();},F7:()=>gridCycle(),F8:tgOrtho}[k];if(F){eat();F();ui();}return;}
  if(ct){const f={z:()=>cmd&&cmd.pts&&cmd.pts.length?cmdUndoPt():runC(byId[e.shiftKey?'redo':'undo']),y:()=>runC(byId.redo),c:()=>selSet.size||selE?runC(byId.cclip):null,o:()=>runC(byId.open),s:()=>saveNow(),f:()=>runC(byId.find),a:()=>{if(!cmd||cmd.kind==='select'){for(const x of st.ents)if(ownShown(x)&&(!cmd||!cmd.filter||cmd.filter(x)))selSet.add(x);selDone();}}}[k.toLowerCase()];if(f){eat();f();after();}return;}
  if(e.altKey)return;
  if(k==='Escape'){eat();esc();return;}
  if(k==='Enter'||k===' '){eat();enter();return;}
  if(k==='Tab'){eat();if(sug.length&&A.style.display==='block'){buf=sug[si][1];changed();}else nextField(e.shiftKey?-1:1);return;}
  if(k==='Backspace'){eat();if(buf){buf=buf.slice(0,-1);changed();}return;}
  if(k==='Delete'){eat();if(buf){buf='';changed();}else if(!cmd&&(selSet.size||selE)){if(!selSet.size&&selE)selSet.add(selE);runC(byId.del);if(cmd&&cmd.name==='del')endCmd();after();}return;}
  if(k==='ArrowUp'||k==='ArrowDown'){eat();const d=k==='ArrowUp'?-1:1;if(sugMove(d))return;pi=Math.max(0,Math.min(past.length,pi+d));buf=past[pi]||'';changed();A.style.display='none';sug=[];return;}
  const c=chr(e);if(c&&c>' '){eat();buf+=c;changed();}
},true);
addEventListener('keyup',e=>{if(e.key===' '&&e.target.tagName==='BUTTON')e.preventDefault();},true);
addEventListener('paste',e=>{const t=e.target;if(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||D.querySelector('.sheet.show'))return;e.preventDefault();const s=((e.clipboardData&&e.clipboardData.getData('text'))||'').trim();
  if(cmd&&/^[-+\d.,@<\s\t]+$/.test(s)&&s){buf=s.replace(/[\s\t]+/g,m=>s.includes(',')?'':',');changed();return;}if(!cmd)runC(byId.pclip);});

/* ---------- 滑鼠：左鍵點選／兩點框選／拖曳框選，中鍵平移（點兩下全圖），右鍵＝Enter，滾輪縮放 ---------- */
let win=null,box=null,pan=null,mid=0,pass=false,pend=0;
const wrap=$('wrap');
function selDone(){if(cmd)refreshCmd();else{const L=[...selSet];if(!selE||!selSet.has(selE))selE=L[L.length-1]||null;setHint(baseHintText(),!!selE);updSelBar();}ui();schedule();}
function boxEnd(a,b){boxNow=null;if(!cmd&&mkBoxArm&&smallMarks&&smallMode==='area')markRegion([a,b],null);else if(!cmd&&tickOn)tickRegion([a,b],null);else{boxSelect(a,b,null);}selDone();}
/** 檢查標記、停車場、門牌…照手機版的點法；旁邊的線也要點得到，所以只有點在圈上才算標記 */
function idleClick(sp){const near0=smallMarks&&smallVis().some(m=>{const q=markQ(m);return Math.hypot(q[0]-sp[0],q[1]-sp[1])<17;});
  if(near0||efPick||sheetPick||fillMode||tickOn){onTap(sp);return true;}
  const M0=smallMarks,h=pickEnt(toW(sp),st.lockBase?ownOnly:null);if(h){try{smallMarks=null;onTap(sp);}finally{smallMarks=M0;}return true;}
  if(parkTap(sp)||wcTap(sp)||addrTap(sp))return true;return false;}
function down(e){const sp=evPt(e);ms=sp;mw=toW(sp);
  if(e.button===1){const n=performance.now();if(n-mid<350){zPush();zoomFit();mid=0;return true;}mid=n;pan={last:sp};try{cv.setPointerCapture(e.pointerId);}catch(_){}return true;}
  if(e.button===2){const gr=!cmd&&hitGrip(sp);if(gr){gripMenu(selE,gr,sp);return true;}enter();return true;}
  if(e.button)return true;
  if(ask){if(ask.pick)ask.pick(sp);prompt1();schedule();return true;}
  if(cmd&&(cmd.kind==='pen'||cmd.live&&!cmd.geo))return false;
  hideGripMenu();try{cv.setPointerCapture(e.pointerId);}catch(_){}
  if(win){const a=win;win=null;boxEnd(a,sp);return true;}
  if(!cmd){const gr=hitGrip(sp);if(gr){user=true;try{startCmd(gripCmd(selE,gr));}finally{user=false;}after();return true;}box={a:sp};return true;}
  if(cmd.kind==='select'){box={a:sp};return true;}
  if(cmd.kind==='points'){track(mw);if(cmd.live){if(live)subNum();return true;}if(!cur)return true;const p=cur.p.slice();commitPoint();lastPt=p;clr();after();return true;}
  onTap(sp);clr();after();return true;}
function move(e){const sp=evPt(e);ms=sp;mw=toW(sp);
  if(pan){st.view.ox+=sp[0]-pan.last[0];st.view.oy+=sp[1]-pan.last[1];pan.last=sp;mw=toW(sp);hair();schedule();return;}
  hair();if(box&&!box.on&&dist(sp,box.a)>5)box.on=true;if(box&&box.on||win){boxNow=[win||box.a,sp];boxPath=null;schedule();return;}
  if(ask&&ask.a){boxNow=[ask.a,sp];boxPath=null;schedule();return;}
  if(cmd&&!pend)pend=requestAnimationFrame(()=>{pend=0;if(mw&&cmd){if(cmd.kind==='side')schedule();else track(mw);}});}
function up(e){const sp=evPt(e);if(pan){if(e.button===1){pan=null;saveSettings();}return;}if(!box||e.button)return;const b=box;box=null;
  if(b.on){boxEnd(b.a,sp);return;}
  if(!cmd){const dbl=performance.now()-dblT<350;dblT=performance.now();if(!idleClick(sp)){win=sp;boxNow=null;}else if(dbl&&selE&&!selE.imp&&selE.t==='text')openTextEdit(selE);ui();return;}
  const w=toW(sp),f=cmd.filter;if(pickEnt(w,st.lockBase?x=>!x.imp&&(!f||f(x)):f))onTap(sp);else win=sp;ui();}
let dblT=0;
for(const[n,f]of[['pointerdown',down],['pointermove',move],['pointerup',up]])wrap.addEventListener(n,e=>{if(e.pointerType!=='mouse')return;if(e.target!==cv){if(n==='pointermove')X.style.display='none';return;}
  if(n==='pointerdown'){if(D.activeElement&&D.activeElement!==D.body)D.activeElement.blur();const h=down(e);pass=!h;if(h){e.preventDefault();e.stopPropagation();}return;}
  if(pass){ms=evPt(e);mw=toW(ms);hair();if(n==='pointerup'){pass=false;setTimeout(()=>{ui();},0);}return;}f(e);e.stopPropagation();},true);
wrap.addEventListener('pointerleave',()=>{X.style.display='none';});wrap.addEventListener('contextmenu',e=>e.preventDefault(),true);wrap.addEventListener('mousedown',e=>{if(e.button===1)e.preventDefault();},true);
let whT=0;wrap.addEventListener('wheel',e=>{const n=performance.now();if(n-whT>700)zPush();whT=n;setTimeout(()=>{if(ms){mw=toW(ms);if(win)win=null,boxNow=null;track(mw);hair();}},0);},{capture:true,passive:true});
/** 十字游標、坐標、游標旁的長度角度 */
function hair(){if(!ms)return;X.style.display='block';const k=!!cmd&&(cmd.kind==='pickObj'||cmd.kind==='select');X.classList.toggle('pk',k);X.classList.toggle('pt',!!cmd&&(cmd.kind==='points'||cmd.kind==='side'));
  Xh.style.transform=`translateY(${ms[1]}px)`;Xv.style.transform=`translateX(${ms[0]}px)`;Xb.style.transform=`translate(${ms[0]}px,${ms[1]}px)`;$('pcXY').textContent=`X ${fmt(mw[0])}　Y ${fmt(mw[1])}`;dyn();}
let dySig='';function dyn(){const on=!!cmd&&!ask&&ms&&fieldOK()&&kp.mode!=='xy'||!!cmd&&tabbed&&fieldOK();if(!on){if(dySig){dySig='';Dy.style.display='none';}return;}
  const F=kp.fields().map(([k,n])=>[k,live===k?buf:kp.cur(k)||(kp.lock[k]?kp.vals[k]:'')||n,k===kp.act?'on':kp.lock[k]?'lk':'']),s=JSON.stringify(F);
  if(s!==dySig){dySig=s;Dy.innerHTML='';for(const[,v,c]of F){const x=mk('span','',c,Dy);x.textContent=v;}Dy.style.display='flex';}
  const w=Dy.offsetWidth;Dy.style.transform=`translate(${Math.min(ms[0]+18,W-w-8)}px,${Math.min(ms[1]+18,H-34)}px)`;}

/* ---------- 接 app.js 的畫面更新 ---------- */
function ui(){D.body.classList.toggle('hassel',!cmd&&!!(selSet.size||selE));D.body.classList.toggle('wbg',st.bg==='white');
  const t=toolId();L.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.id===t));
  const on={snap:st.snap,ortho:st.ortho,grid:!!st.gridMode,lock:!!st.lockBase};S.querySelectorAll('[data-f]').forEach(b=>b.classList.toggle('on',!!on[b.dataset.f]));S.querySelector('[data-f=grid]').textContent='F7 '+({100:'方格線',q:'分幅線'}[st.gridMode]||'方格線');
  const ly=st.layers.find(l=>l.name===st.cur);$('pcLy').textContent=st.cur;$('pcLy').style.setProperty('--lc',ly?aciHex(ly.ci):'#fff');
  const n=blankName||impName||'';$('pcF').textContent=n;D.title=(n?n+'　':'')+'Cadpyard 電腦版';prompt1();if(ms&&X.style.display==='block')hair();}
setHint=function(t,info,btn){hint=info?String(t||'').replace(/\n/g,'　'):/單指拖曳|下方選工具/.test(t||'')?'':words(String(t||'').split('\n')[0]);hintBtn=btn||null;if(!cmd&&info&&t&&/結果|面積|總長/.test(t))log(t);if(!ask)prompt1();};
updateCmdBar=function(){prompt1();dyn();};kp.render=function(){dyn();};
const toast0=toast;toast=function(t,ms){toast0(t,ms);if(!/^(碰到框|框內)/.test(t))log(t);};
const upd0=updateUI;updateUI=function(){upd0();ui();};const usb0=updSelBar;updSelBar=function(){usb0();D.body.classList.toggle('hassel',!cmd&&!!(selSet.size||selE));};
const load0=loadDraw;loadDraw=function(k){load0(k);setTimeout(ui,0);};
D.querySelectorAll('.sheet').forEach(s=>new MutationObserver(()=>{if(s.classList.contains('show')){if(s.id==='ldrSheet')setTimeout(()=>$('ldrVal').focus(),60);}else{if(s.contains(D.activeElement))D.activeElement.blur();ui();}}).observe(s,{attributes:true,attributeFilter:['class']}));
/* 拖檔案進來直接開 */
addEventListener('dragover',e=>e.preventDefault());addEventListener('drop',e=>{e.preventDefault();const f=e.dataTransfer&&e.dataTransfer.files[0];if(!f)return;if(!/\.(dwg|dxf)$/i.test(f.name)){toast('只能開 DWG、DXF');return;}if(cmd)endCmd();const d=new DataTransfer();d.items.add(f);$('cadFile').files=d.files;$('cadFile').dispatchEvent(new Event('change'));});

/* ---------- 指令縮寫：自己改、匯入 acad.pgp ---------- */
const AS=mk('div','aliasSheet','sheet');AS.innerHTML=`<div class="sh" style="max-width:640px"><div class="shh"><b>指令縮寫</b><button data-close>完成</button></div>
 <div class="sec"><div class="small" style="margin:0 0 8px">一個指令可以有好幾個縮寫，用空白分開；全名永遠可以打。改完自動記住。</div><div id="alTab"></div></div>
 <div class="sec row2"><label class="fbtn big" style="border:1px solid var(--line);border-radius:8px;background:var(--panel2)">匯入 acad.pgp…<input type="file" id="alPgp" accept=".pgp"></label><button id="alReset">還原成 AutoCAD 預設</button></div>
 <div class="sec"><div class="lab">按鍵</div><div class="small">Enter、空白鍵、右鍵＝確定，沒在做指令時＝重複上一個<br>Esc＝取消　Tab＝換長度／角度　↑↓＝以前打過的　Delete＝刪掉選到的<br>F1 這張表　F2 指令紀錄　F3 鎖點　F4 鎖底圖　F7 方格線　F8 正交<br>Ctrl+Z 復原　Ctrl+Y 重做　Ctrl+C 複製　Ctrl+V 原坐標貼上　Ctrl+A 全選自己畫的　Ctrl+F 搜尋<br>坐標 X,Y　相對 @dx,dy　極坐標 @距離&lt;角度（45.5 或 45d30'15"，0＝往東、逆時針）<br>滾輪縮放　按住滾輪平移　滾輪點兩下＝全圖　夾點按右鍵＝加頂點等選單</div></div></div>`;
AS.addEventListener('click',e=>{if(e.target===AS)AS.classList.remove('show');});AS.querySelector('[data-close]').onclick=()=>AS.classList.remove('show');
function fillAlias(){const B=$('alTab');B.innerHTML='';const all=[];for(const c of CMDS){const a=mk('span','','',B);a.textContent=c.z;const i=mk('input','','',B);i.value=c.al.join(' ');i.spellcheck=false;all.push([c,i]);const s=mk('s','','',B);s.textContent=c.full[0];
    i.onchange=()=>{const v=i.value.toUpperCase().split(/[\s,，、]+/).filter(x=>/^[A-Z0-9'*_-]+$/.test(x));const R=LS.get('cadpyard.pcAlias',{});if(v.join()===c.def.join())delete R[c.full[0]];else R[c.full[0]]=v;LS.set('cadpyard.pcAlias',R);buildAlias();i.value=c.al.join(' ');dup();};}
  const dup=()=>{const n={};for(const[c]of all)for(const a of c.al)n[a]=(n[a]||0)+1;for(const[c,i]of all){const d=c.al.filter(a=>n[a]>1||AM.get(a)!==c);i.classList.toggle('bad',d.length>0);i.title=d.length?`${d.join('、')} 跟別的指令重複`:'';}};dup();}
function openAlias(){fillAlias();openSheet('aliasSheet');}
$('alReset').onclick=()=>{if(!confirm('縮寫全部還原成 AutoCAD 預設？'))return;LS.set('cadpyard.pcAlias',{});buildAlias();fillAlias();};
/** acad.pgp：「L, *LINE」一行一個；同一個縮寫寫兩次的，後面的算數。沒提到的指令維持原本的 */
function readPgp(txt){const m=new Map();for(const l of txt.split(/\r?\n/)){const k=/^\s*([^;,\s]+)\s*,\s*\*\s*([A-Za-z0-9_-]+)/.exec(l);if(k)m.set(k[1].toUpperCase(),k[2].toUpperCase());}
  const R={};let n=0;for(const[a,f]of m){const c=CMDS.find(c=>c.full.includes(f));if(c&&!c.full.includes(a)){(R[c.full[0]]=R[c.full[0]]||[]).push(a);n++;}}return{R,n,all:m.size};}
$('alPgp').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const r=readPgp(new TextDecoder('latin1').decode(await f.arrayBuffer()));if(!r.n){toast('這個檔裡找不到用得到的縮寫');return;}
  LS.set('cadpyard.pcAlias',Object.assign(LS.get('cadpyard.pcAlias',{}),r.R));buildAlias();fillAlias();toast(`匯入 ${r.n} 個縮寫（檔裡共 ${r.all} 個，其他是 Cadpyard 沒有的指令）`,3500);};

window.__pc={runC,CMDS,readPgp,parsePt,get buf(){return buf;},get opts(){return opts;},get hist(){return hist;},get ask(){return ask;},get win(){return win;},get AM(){return AM;}};
resize();ui();log('Cadpyard 電腦版。打指令就可以開始，F1 看全部指令');
})();
