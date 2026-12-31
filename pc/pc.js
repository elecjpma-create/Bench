'use strict';
/* Cadpyard 電腦版（2026-12-29 使用者：電腦版以指令為主，左手打指令、右手滑鼠；手機版以觸控為主，兩邊操作本來就該不同）
   同一套程式（index.html、app.js…），只有 /pc/ 會多載這支和 pc.css。指令、檢查、存檔都叫 app.js 的，這裡只管版面、鍵盤、滑鼠。
   鍵盤不用輸入框：直接收 window 的 keydown，中文輸入法開著也打得出指令。 */
(()=>{
const D=document,LS={get(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v;}catch(_){return d;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(_){}}};
const mk=(tag,id,cls,par)=>{const e=D.createElement(tag);if(id)e.id=id;if(cls)e.className=cls;(par||D.body).appendChild(e);return e;};
D.title='Cadpyard 電腦版';

/* ---------- 指令表：id、名稱、全名（第一個是主要的，其他也打得通）、AutoCAD 預設縮寫 ---------- */
/* 街景、地球（使用者 2026-12-29：和同事都覺得這是最棒的功能；手機版先點位置再選，電腦版先選功能再點位置，可以連續點） */
IC.save='<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>';
IC.sv='<circle cx="12" cy="5" r="2.4"/><path d="M8.5 14v-3a3.5 3.5 0 017 0v3M10 14v5M14 14v5"/><path d="M7 17.5c-2 .5-3.5 1.200-3.500 2.100C3.500 21 7.300 22 12 22s8.500-1 8.500-2.400c0-.9-1.500-1.600-3.500-2.100"/>';
IC.ge='<circle cx="12" cy="12" r="9"/><path d="M4 8.500c3 .5 4-1 6.500-.5s1.500 3 3.500 3.500 3-1.500 6.500-1M7 19c.500-2.500 2.500-3 4.500-2.500s2.500 2 2.500 4"/>';
TABS.find(t=>t[0]==='meas')[2].push(['sv','街景',()=>spotCmd('sv')],['ge','地球',()=>spotCmd('ge')]);
const TABI=(()=>{const M={};for(const[k,,items]of TABS)if(Array.isArray(items))for(const[id,n,f]of items)M[id]={k,n,f};return M;})();
const click=id=>()=>{$(id).click();};
const CMDS=[
  ['pline',null,'PLINE','PL'],['line',null,'LINE','L'],['circle',null,'CIRCLE','C'],['arc',null,'ARC','A'],['wide',null,'DONUT WPLINE','DO'],['spline',null,'SPLINE','SPL'],['polygon',null,'POLYGON','POL'],
  ['text',null,'MTEXT TEXT DTEXT','T MT DT'],['ldr',null,'QLEADER LEADER MLEADER','LE LEAD MLD'],['dim',null,'DIMALIGNED DIMLINEAR DIM','DAL DLI'],['ins',null,'INSERT','I'],['pen',null,'SKETCH','SK'],['rec',null,'RECTANG RECTANGLE','REC'],
  ['move',null,'MOVE','M'],['copy',null,'COPY','CO CP'],['rot',null,'ROTATE','RO'],['mirror',null,'MIRROR','MI'],['scale',null,'SCALE','SC'],['offset',null,'OFFSET','O'],['trim',null,'TRIM','TR'],['extend',null,'EXTEND','EX'],
  ['join',null,'JOIN','J'],['segs',null,'ARCSEG ARC2PL','SEG'],['brk',null,'BREAK','BR'],['del',null,'ERASE DELETE','E'],['chly',null,'LAYMCH CHLAYER','CHL'],['cclip',null,'COPYCLIP',''],['pclip',null,'PASTEORIG PASTECLIP',''],
  ['fillet',null,'FILLET','F'],['match',null,'MATCHPROP PAINTER','MA'],['array',null,'ARRAY','AR'],
  ['ed','編輯文字','TEXTEDIT DDEDIT','ED',()=>edText()],
  ['list','列出資料','LIST','LI LS',()=>listCmd()],
  ['len',null,'DIST MEASUREGEOM','DI MEA'],['area',null,'AREA','AA'],['xy',null,'ID',''],['ll',null,'LATLON','LL'],['sv',null,'STREETVIEW','SV'],['ge',null,'EARTH','GE'],['stake',null,'STAKE',''],['polar',null,'POLAR',''],
  ['undo','復原','UNDO','U',()=>{doUndo();updateUI();}],['redo','重做','REDO','',()=>{doRedo();updateUI();}],
  ['zoom','縮放畫面','ZOOM','Z',()=>askZoom(),1],['find','搜尋','FIND','',click('tFind'),1],['layer','圖層','LAYER','LA',()=>{fillLayerSheet();openSheet('layerSheet');},1],
  ['prop','性質','PROPERTIES CHPROP','PR CH MO',()=>{},1],
  ['osnap','鎖點設定','OSNAP','OS',()=>{openSnap(true);},1],['options','設定','OPTIONS','OP',click('tSet'),1],
  ['ortho','正交','ORTHO','',()=>tgOrtho(),1],['snap','鎖點開關','SNAPMODE','',()=>tgSnap(),1],['grid','方格線','GRID','',()=>{gridCycle();ui();},1],['lock','鎖定底圖','LOCKBASE','',()=>{lockBaseToggle();ui();},1],
  ['open','開檔','OPEN','',()=>$('cadFile').click()],['save','存成檔案','QSAVE SAVE','',()=>saveFile()],['saveas','另存檔案','SAVEAS','',()=>saveFile(true)],['dxf','匯出 DXF','DXFOUT EXPORT','EXP',click('expSave')],['new','空白圖','NEW QNEW','',click('newBlank')],['file','檔案','FILE','',click('tFile')],
  ['rchk',null,'AREACHECK','RCHK'],['tick',null,'TICK',''],['qdone',null,'SHEETDONE','SD'],['addr',null,'ADDR',''],['rname',null,'ROADNAME','RN'],['chkset',null,'CHKSET',''],
  ['dyn','動態輸入','DYNMODE','',()=>tgDyn(),1],['csize','游標大小','CURSORSIZE','',()=>askCur(),1],
  ['regen','重畫','REGEN REDRAW','RE',()=>{invalidate();},1],['alias','指令縮寫','ALIASEDIT HELP','',()=>openAlias(),1],
].map(([id,z,full,al,f,t])=>({id,z:z||TABI[id].n,full:full.split(' '),def:al?al.split(' '):[],f,t:!!t}));
const byId=Object.fromEntries(CMDS.map(c=>[c.id,c]));
let AL={},AM=new Map();// 縮寫：{全名:[縮寫…]}；AM＝縮寫或全名 → 指令
function buildAlias(){AL=LS.get('cadpyard.pcAlias',{});AM=new Map();for(const c of CMDS){c.al=Array.isArray(AL[c.full[0]])?AL[c.full[0]]:c.def;for(const n of c.full)AM.set(n,c);}for(const c of CMDS)for(const a of c.al)if(!AM.has(a)||!AM.get(a).al.includes(a))AM.set(a,c);}
buildAlias();
const tag=c=>c.al[0]||c.full[0];

/* ---------- 版面 ---------- */
const T=mk('div','pcT','pc'),L=mk('div','pcL','pc'),C=mk('div','pcC','pc'),S=mk('div','pcS','pc'),A=mk('div','pcA','pc'),M=mk('div','pcM','pc'),TIP=mk('div','pcTip','pc');
const G=mk('div','pcG','',C);G.title='拖曳調整高度';const Hs=mk('div','pcH','',C),Pr=mk('div','pcP','',C),In=mk('div','pcI','',C);
const X=mk('div','pcX','',$('wrap'));X.innerHTML='<i id="pcXh"></i><i id="pcXv"></i><div id="pcXb"></div><div id="pcD"></div><div id="pcO"></div>';const Xh=$('pcXh'),Xv=$('pcXv'),Xb=$('pcXb'),Dy=$('pcD'),Ov=$('pcO');
function tip(b,c){b.onmouseenter=()=>{TIP.innerHTML='';TIP.append(c.z);const k=mk('b','','',TIP);k.textContent=tag(c);TIP.style.display='block';const r=b.getBoundingClientRect(),w=TIP.offsetWidth;TIP.style.left=Math.min(r.right+8,innerWidth-w-6)+'px';TIP.style.top=r.top+2+'px';};b.onmouseleave=()=>{TIP.style.display='none';};}
{const nm=mk('b','','',T);nm.textContent='Cadpyard';
  const bt=(t,f,ic)=>{const b=mk('button','','',T);if(ic){b.innerHTML=svg(ic);b.title=t;}else b.textContent=t;b.onclick=()=>{b.blur();f(b);};return b;};
  bt('檔案',()=>runC(byId.file));bt('圖層',()=>runC(byId.layer));
  bt('檢查',b=>menu(b,[...TABS.find(t=>t[0]==='chk')[2].map(([id,n,f])=>[n,byId[id]?()=>runC(byId[id]):f,byId[id]&&tag(byId[id])]),...TABS.find(t=>t[0]==='life')[2].map(([,n,f])=>[n,f])]));
  bt('設定',b=>menu(b,[['設定…',()=>runC(byId.options),tag(byId.options)],['鎖點設定…',()=>runC(byId.osnap),tag(byId.osnap)],['指令縮寫…',()=>openAlias(),'F1'],['工具列 顯示／隱藏',()=>{D.body.classList.toggle('notools');LS.set('cadpyard.pcNoTools',D.body.classList.contains('notools'));}],['游標大小…',()=>askCur()],['貼到 AutoCAD 原坐標…',()=>acadHelp(),'CPV'],['清除開圖暫存',()=>cacheClear()],['指令紀錄',()=>tgHist(),'F2']]));
  mk('i','','',T);bt('開檔（Ctrl+O）',()=>runC(byId.open),'file');bt('存成 DXF 檔（Ctrl+S）',()=>runC(byId.save),'save');bt('復原（Ctrl+Z）',()=>runC(byId.undo),'undo');bt('重做（Ctrl+Y）',()=>runC(byId.redo),'redo');bt('全圖（滾輪鍵點兩下）',()=>{zPush();zoomFit();},'fit');bt('搜尋（Ctrl+F）',()=>runC(byId.find),'find');
  mk('span','pcF','',T);
  // 勾選確認、門牌是開關，也放左邊（使用者 2026-12-29）
  for(const[k,n,items]of[...TABS.filter(t=>REP_TABS.includes(t[0])),['chk','檢查',[['tick'],['qdone'],['addr'],['rname']]]]){const p=mk('p','','',L);p.textContent=n;const g=mk('div','','',L);for(const[id]of items){const b=mk('button','','',g),c=byId[id];b.dataset.id=id;b.innerHTML=svg(id);tip(b,c);b.onclick=()=>{b.blur();runC(c,true);};}}
  if(LS.get('cadpyard.pcNoTools',false))D.body.classList.add('notools');}
S.innerHTML='<span id="pcXY"></span><button id="pcMd" title="點一下結束"></button><span class="sp"></span><span class="grp"><button data-f="snap">F3 鎖點</button><button id="pcNb" title="選要用哪幾個鎖點">▴</button></span><button data-f="ortho">F8 正交</button><button data-f="grid"></button><button data-f="lock">F4 鎖底圖</button><button data-f="dyn" title="游標旁邊的長度、角度">F12 動態</button><button id="pcLy" title="目前圖層（點一下換）"></button>';
S.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{b.blur();byId[b.dataset.f].f();ui();});$('pcMd').onclick=()=>{$('pcMd').blur();if(qPick)qEnd();else if(mkBoxArm)mkBoxSet(false);else if(tickOn)$('tickBtn').click();ui();};$('pcLy').onclick=()=>{$('pcLy').blur();runC(byId.layer);};
S.querySelector('.grp').oncontextmenu=e=>{e.preventDefault();openSnap();};
/* 鎖點小視窗：勾了馬上生效，開著可以繼續畫；再按一次箭頭、✕ 或 Esc 收起來 */
const N=mk('div','pcN','pc');N.innerHTML='<div class="hd">鎖點<button title="收起來">✕</button></div><div id="pcNl"></div><div class="ft"><button>常用</button><button>全選</button><button>全不選</button></div>';
{const B=[...N.querySelectorAll('.ft button')],set=k=>{setOsnaps(k);fillN();ui();};B[0].title='端點、外觀交點、延伸、插入點、交點、垂足、最近點';B[0].onclick=()=>set(OSN_MINE);B[1].onclick=()=>set(OSN.map(x=>x[0]));B[2].onclick=()=>set([]);N.querySelector('.hd button').onclick=()=>openSnap(false);
  N.addEventListener('change',()=>{if(!st.snap){st.snap=true;saveSettings();updateUI();}if(D.activeElement)D.activeElement.blur();if(mw)track(mw);});N.addEventListener('click',e=>{if(e.target.tagName==='BUTTON')e.target.blur();});}
function fillN(){fillOsnaps($('pcNl'));[...$('pcNl').children].forEach((l,i)=>{if(OSN[i])mk('em','','',l).textContent=OSN[i][0].toUpperCase();});}// 後面寫單次鎖點打的字
function openSnap(on){if(on==null)on=N.style.display!=='block';if(on){fillN();N.style.display='block';const r=$('pcNb').getBoundingClientRect();N.style.left=Math.max(6,Math.min(innerWidth-280,r.right-270))+'px';N.style.bottom=innerHeight-r.top+8+'px';}else N.style.display='none';$('pcNb').textContent=on?'▾':'▴';}
$('pcNb').onclick=()=>{$('pcNb').blur();openSnap();};
function menu(b,L){const r=b.getBoundingClientRect();if(M.style.display==='block'&&M._b===b){M.style.display='none';return;}M._b=b;M.innerHTML='';
  for(const[n,f,k]of L){const x=mk('button','','',M);x.textContent=n;if(k){const e=mk('em','','',x);e.textContent=k;}x.onclick=()=>{M.style.display='none';f();};}M.style.left=r.left+'px';M.style.top=r.bottom+4+'px';M.style.display='block';}
// 矩形等第二個角的時候去點別的地方（工具列、側欄…）＝不框了；不然下一次點圖會被拿去收那個矩形，變成要點兩下
addEventListener('pointerdown',e=>{if(win&&e.target!==cv){win=null;boxNow=null;schedule();}},true);
addEventListener('pointerdown',e=>{if(M.style.display==='block'&&!M.contains(e.target)&&!T.contains(e.target))M.style.display='none';},true);

/* ---------- 指令列：紀錄、提示、正在打的字 ---------- */
let buf='',hint='',hintBtn=null,hist=[],past=[],pi=-1,sug=[],si=0,ask=null,opts=[],user=false,sOv=null/* 單次鎖點 */;
function log(t,raw){t=raw?t:String(t||'').replace(/\n+/g,'　').trim();if(!t||!raw&&hist[hist.length-1]===t)return;hist.push(t);if(hist.length>300)hist.shift();const d=mk('div','','',Hs);d.textContent=t;while(Hs.children.length>300)Hs.firstChild.remove();Hs.scrollTop=1e9;}
const words=s=>String(s||'').replace(/輸入長度、角度(?!（)/g,'輸入長度、角度（東起逆時針）').replace(/輸入距離、角度(?!（)/g,'輸入距離、角度（東起逆時針）').replace(/（可輸入長度、角度（東起逆時針））/g,'（可輸入長度、角度，東起逆時針）').replace(/（東起逆時針）（負值＝反方向）/g,'（東起逆時針，負值＝反方向）').replace(/方位角 (\d+°\d+'\d+")/g,'方位角（北起順時針）$1').replace(/（拖曳微調）/g,'').replace(/拖曳(游標)?微調(位置)?(（[^）]*）)?，再/g,'').replace(/拖曳微調/g,'').replace(/，?按「框選」.*$/,'').replace(/選好按 ✓/g,'選好按 Enter（沒選＝離開）').replace(/按 ✓/g,'按 Enter').replace(/✓/g,'Enter').replace(/點一下或按 Enter 確定/g,'點一下確定');
/** 指令按鈕 → [選項(字母)]。字母先看名稱，撞到就換下一個 */
const OPT=[[/閉合/,'C'],[/^垂直/,'P'],[/^參考/,'R'],[/^多重/,'M'],[/^通過/,'T'],[/^2P$/,'2P'],[/^3P$/,'3P'],[/^中心$/,'CE'],[/^寬 /,'W'],[/^多段線$/,'PL'],[/^圓$/,'CI'],[/^樣式/,'S'],[/^小數/,'D'],[/^字高/,'H'],[/邊$/,'N'],[/^內接$/,'I'],[/^外切$/,'C'],[/^邊$/,'E'],[/^類型/,'T'],[/^箭頭/,'A'],[/^角度/,'A'],[/^比例/,'S'],[/^在此斷開$/,'F'],[/^清單$/,'L'],[/原物件$/,'E'],[/^複製$/,'C'],[/^三點$/,'3P'],[/^尺寸$/,'D'],[/^半徑$/,'R'],[/^整條聚合線$/,'P'],[/^導航$/,'N'],[/^街景$/,'S'],[/^地球$/,'G'],[/^文字$/,'T'],[/^引線$/,'L'],[/^換測站$/,'B'],[/^交會$/,'X'],[/^支距$/,'O'],[/^退回$/,'U']];
const HIDE=/^(框選中?|套索|矩形|底圖已鎖|鎖定底圖)$/;
function getOpts(){if(!cmd||cmd.kind==='pen')return[];const B=[];let b=[];try{b=cmd.extraBtns?cmd.extraBtns():[];}catch(_){}
  for(const x of b)if(!x.d&&!HIDE.test(x.t))B.push(x);
  if(cmd.kind==='points'&&GEO_OK.test(cmd.name||'')&&!cmd.geo){B.push({t:'交會',f:()=>geoStart('x')},{t:'支距',f:()=>geoStart('o')});}
  if(cmd.geo?cmd.st:cmd.pts&&cmd.pts.length&&!cmd.live)B.push({t:'退回',f:cmdUndoPt});
  const used=new Set();return B.map(x=>{let k=(OPT.find(o=>o[0].test(x.t))||[])[1];if(!k||used.has(k))k='ZYVQKJGFHWBDEIMNRSAL'.split('').find(c=>!used.has(c));used.add(k);return{t:x.t,k,on:/\bon\b/.test(x.c||''),f:x.f};});}
function runOpt(o){log(o.t);user=!/閉合|斷開/.test(o.t);try{o.f();}finally{user=false;}clr();after();}
let prSig='';
function prompt1(){let t='';opts=getOpts();
  if(ask){t=ask.p;opts=ask.o||[];}
  else if(cmd){const c0=cur,first=cmd.kind==='points'&&!cmd.live&&cmd.pts&&!cmd.pts.length;let h=null;if(first)cur=null;try{h=cmd.hint&&[].concat(cmd.hint());}finally{if(first)cur=c0;}
    t=h?words(h[1]==='big'?h[0].replace(/\n/g,'　'):h[0].split('\n')[0]):'';}
  else t=hint;
  if(sOv&&cmd&&!ask)t=`【${sOv.t}】`+t;
  const sig=t+'|'+opts.map(o=>o.k+o.t+o.on).join()+(hintBtn&&!cmd?hintBtn.t:'');if(sig!==prSig){prSig=sig;Pr.textContent=t||'輸入指令';if(opts.length){Pr.append('　[');opts.forEach((o,i)=>{if(i)Pr.append('／');const b=mk('button','',o.on?'on':'',Pr);b.textContent=`${o.t}(${o.k})`;b.onclick=()=>{b.blur();runOpt(o);};});Pr.append(']');}
    if(!cmd&&!ask&&hintBtn){Pr.append('　');const b=mk('button','','',Pr),f=hintBtn.f;b.textContent=hintBtn.t;b.onclick=()=>{b.blur();f();};}}
  const md=qPick?'分幅完成中　✕':mkBoxArm&&smallMarks?'框選確認中　✕':tickOn?'勾選確認中　✕':'',mb=$('pcMd');if(mb&&mb.textContent!==md){mb.textContent=md;mb.style.display=md?'block':'none';}
  drawIn();}
function drawIn(){In.innerHTML='';const s=mk('span','','',In);s.textContent=(cmd?nameOf(cmd):'指令')+'：';In.append(buf);mk('u','','',In);}
const nameOf=c=>{const m={leader:'ldr',marea:'area',mlen:'len',copyclip:'cclip'}[c.name]||c.name;return(byId[m]||{}).z||({geo:'取點',grip:'夾點',textalign:'取方向',pin:'經緯度'})[c.name]||'指令';};
const toolId=()=>cmd&&({leader:'ldr',marea:'area',mlen:'len',copyclip:'cclip'}[cmd.name]||cmd.name);

/* 指令列高度：上緣拖曳，一次一行；F2＝拉高看紀錄／收回 */
let rows=LS.get('cadpyard.pcRows',1),histOn=false;
function setRows(){const n=Math.max(1,Math.min(Math.floor((innerHeight*.6-55)/18),histOn?Math.max(14,rows):rows));D.documentElement.style.setProperty('--pcC',55+18*n+'px');C.classList.toggle('one',n===1);Hs.scrollTop=1e9;}
function tgHist(){histOn=!histOn;setRows();}
G.onpointerdown=e=>{e.preventDefault();G.setPointerCapture(e.pointerId);const y0=e.clientY,n0=(C.offsetHeight-55)/18;G.onpointermove=v=>{rows=Math.max(1,Math.round(n0+(y0-v.clientY)/18));histOn=false;setRows();};G.onpointerup=()=>{G.onpointermove=G.onpointerup=null;LS.set('cadpyard.pcRows',rows);};};
addEventListener('resize',setRows);
/* 游標大小（同 AutoCAD CURSORSIZE）：十字佔畫面的百分比，100＝拉滿 */
function curSize(){const v=LS.get('cadpyard.pcCur',5);X.style.setProperty('--cl',Math.round(v>=100?4000:Math.max(W,H)*v/200)+'px');}
function askCur(){ask={p:`游標大小 1～100（佔畫面的百分比，100＝拉滿）<${LS.get('cadpyard.pcCur',5)}>`,on(s){ask=null;const v=parseFloat(s);if(!s)return;if(!(v>=1&&v<=100)){log('要打 1～100');return;}LS.set('cadpyard.pcCur',v);curSize();log('游標大小 '+v);}};prompt1();}
let dynOn=LS.get('cadpyard.pcDyn',true);function tgDyn(){dynOn=!dynOn;LS.set('cadpyard.pcDyn',dynOn);log('游標旁的長度、角度：'+(dynOn?'開':'關'));dyn();ui();}
/* 街景、地球：點一下開一處，Esc 或 Enter 結束 */
function spotCmd(k){const z=k==='sv'?'街景':'地球';return{kind:'side',name:k,hint(){return[`${z}：點要看的位置（可以連續點，Enter 結束）`,true];},ok(){endCmd();},
  onSide(w){const[la,lo]=tm2ll(w[0],w[1],st.lon0||121);if(!(Math.abs(la)<85&&Math.abs(lo)<=180)||w[0]<1e4||w[1]<1e5){toast('這張圖的坐標不像 TWD97，找不到實際位置',3000);return;}
    const a=la.toFixed(7),o=lo.toFixed(7),u=k==='sv'?`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${a},${o}`:`https://earth.google.com/web/search/${a},${o}/@${a},${o},0a,200d,35y,0h,0t,0r`;
    this.p=w.slice();log(`${z}　${a}, ${o}`);const x=window.open(u,'cadpyard_'+k);if(x)try{x.focus();}catch(_){}else toast('瀏覽器擋住了新分頁：網址列右邊按「允許彈出式視窗」',5000);schedule();},
  preview(){if(!this.p)return;const q=toS(this.p);ctx.save();ctx.fillStyle='#ffcc33';ctx.strokeStyle='#5a4300';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(q[0],q[1],5,0,TAU);ctx.fill();ctx.stroke();ctx.restore();}};}

/* ---------- 自動補全 ---------- */
const idleish=()=>!cmd||(cmd.kind==='select'?!selSet.size:cmd.kind==='points'?!(cmd.pts&&cmd.pts.length)&&!cmd.geo:cmd.name==='offset'?!cmd.src:true);
function suggest(){sug=[];si=0;const q=buf.toUpperCase().trim();if(!q||ask||isNum(q)||/[@,<]/.test(q)||opts.some(o=>o.k===q)&&cmd){A.style.display='none';return;}
  const R=[];for(const c of CMDS){if(cmd&&!c.t&&!idleish())continue;const al=c.al.filter(a=>a.startsWith(q)),fu=c.full.filter(a=>a.startsWith(q));const zh=c.z.includes(buf.trim());if(!al.length&&!fu.length&&!zh)continue;
    const ex=AM.get(q)===c;R.push([ex?0:al.length?1+al[0].length/100:fu.length?2+(c.al[0]?0:.5):3,c,ex?q:al[0]||fu[0]||tag(c)]);}
  if(cmd&&cmd.kind==='points'&&q.length>1)for(const c of SNC)if(c.full.some(a=>a.startsWith(q)))R.push([c.full.includes(q)?-1:3.5,c,c.full[0]]);
  R.sort((a,b)=>a[0]-b[0]);sug=R.slice(0,8).map(r=>[r[1],r[2]]);A.innerHTML='';
  sug.forEach(([c,k],i)=>{const d=mk('div','',i===si?'on':'',A);d.innerHTML=`<b></b><span></span><s></s>`;d.children[0].textContent=k;d.children[1].textContent=c.z;d.children[2].textContent=c.full[0];d.onclick=()=>{clr();runC(c);};});A.style.display=sug.length?'block':'none';}
function sugMove(d){if(!sug.length)return false;si=(si+d+sug.length)%sug.length;[...A.children].forEach((x,i)=>x.classList.toggle('on',i===si));return true;}

/* ---------- 執行指令 ---------- */
/** 電腦版：畫完一個就結束，Enter／空白鍵再重複（同 AutoCAD）；手機版是畫完自動接著畫。
    app.js 畫完會自己叫 startCmd(同一個指令)，這裡攔下來改成結束；使用者自己叫的（user）照樣開始 */
const ONE=new Set(['pline','line','wide','circle','arc','spline','polygon','dim','leader','text','mlen']);
const start0=startCmd,end0=endCmd;
startCmd=function(c){sOv=null;win=null;boxNow=null;if(!user&&cmd&&c&&c.name===cmd.name&&ONE.has(c.name)){endCmd();return;}start0(c);if(cmd===c)hook(c);};
endCmd=function(){sOv=null;lastSel=selSet.size?[...selSet]:lastSel;win=null;boxNow=null;end0();};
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
function edText(){const e=[...selSet].find(x=>!x.imp&&x.t==='text')||(selE&&!selE.imp&&selE.t==='text'?selE:null);if(e){openTextEdit(e);return;}
  startCmd({kind:'pickObj',name:'ed',filter:x=>!x.imp&&x.t==='text',hint:()=>['編輯文字：點自己寫的字',true],onPick(x){endCmd();openTextEdit(x);},ok(){endCmd();}});}
/** LIST（同 AutoCAD 的 LI）：選東西，資料列在指令紀錄裡，紀錄自動拉高；Esc 收回 */
function listCmd(){startCmd(selectStage({title:'列出資料',next(){const E=[...selSet],G=new Set(),out=[];let k=0;
    for(const e of E){const g=e.imp&&e.g?'i'+e.g:!e.imp&&e.og?'o'+e.og:null;if(g){if(G.has(g))continue;G.add(g);}if(++k>30)continue;const xy=p=>`X ${fmt(p[0])}  Y ${fmt(p[1])}`;
      if(g){const A=grpOf(e),nm=(A.find(x=>x.gn)||{}).gn||((A.find(x=>x.gb&&x.gb.n)||{gb:{}}).gb.n)||'',ins=e.gi||(A.find(x=>x.gi)||{}).gi||(e.imp&&impIns(e));out.push(`${k}. 圖塊${nm?`「${nm}」`:''}　圖層 ${e.ly}　${A.length} 個物件`+(ins?`　插入點 ${xy(ins)}`:''));continue;}
      out.push(`${k}. ${words(entInfo(e).replace(/^［.*?］/,''))}　圖層 ${e.ly}${e.imp?'（底圖）':''}`);
      if(e.t==='line')out.push(`　　起點 ${xy(e.a)}　終點 ${xy(e.b)}`);else if(e.t==='circle'||e.t==='arc')out.push(`　　圓心 ${xy(e.o)}`);else if(e.t==='text')out.push(`　　位置 ${xy(e.p)}`);
      else if(e.t==='pline'){const V=plVerts(e);V.slice(0,40).forEach((p,i)=>out.push(`　　${i+1}　${xy(p)}`));if(V.length>40)out.push(`　　…還有 ${V.length-40} 個頂點`);}}
    if(k>30)out.push(`…還有 ${k-30} 個沒列`);endCmd();for(const t of out)log(t,true);if(!histOn)tgHist();},extra:{name:'list',group:true}}));}
/** 問一個數字：Enter＝用上次的；Esc＝整個指令取消。sg＝'any' 可以負的，true＝可以 0 */
function ask1(p,def,cb,sg){ask={p:`${p} <${def}>`,esc:endCmd,on(s){const v=s?ang(norm(s)):+def;if(v==null||!isFinite(v)||sg!=='any'&&(sg?v<0:!(v>0))){log(`「${s}」不行，要打${sg==='any'?'數字':sg?' 0 以上的數字':'大於 0 的數字'}`);return;}ask=null;user=true;try{cb(v);}finally{user=false;}}};prompt1();}
function askOpt(p,L,def){const go=f=>()=>{ask=null;f();};ask={p,esc:endCmd,o:L.map(([t,k,f])=>({t,k,f:go(f)})),on(s){if(!s){go(def)();return;}const x=L.find(l=>l[1]===s||l[0]===s);if(x)go(x[2])();else log('打 '+L.map(l=>l[1]).join(' 或 '));}};prompt1();}
const askYN=(p,cb)=>askOpt(p+'（Enter＝要）',[['要','Y',()=>cb(true)],['不要','N',()=>cb(false)]],()=>cb(true));
/* 縮放畫面 */
const zs=[];function zPush(){zs.push({...st.view});if(zs.length>40)zs.shift();}
function askZoom(){ask={p:'縮放畫面：直接拉一個窗，或打倍數（2X）；Enter＝全圖',o:[{t:'全圖',k:'A',f:()=>zDo('A')},{t:'窗選',k:'W',f:()=>{ask={p:'窗選：點第一個角',pick:zPick};}},{t:'前一個',k:'P',f:()=>zDo('P')}],
  on(s){if(!s||s==='A'||s==='E'){zDo('A');return;}if(s==='P'){zDo('P');return;}if(s==='W'){ask={p:'窗選：點第一個角',pick:zPick};return;}const m=/^(\d*\.?\d+)X?$/.exec(s);if(m&&+m[1]>0){zPush();const w=toW([W/2,H/2]),k=clampS(st.view.s*+m[1]);st.view={s:k,ox:W/2-w[0]*k,oy:H/2+w[1]*k};zEnd();}else log('打 A、W、P 或倍數');},pick:zPick};}
function zEnd(){ask=null;schedule();saveSettings();}
function zDo(k){if(k==='P'){const v=zs.pop();if(v)st.view=v;else log('沒有前一個畫面');}else{zPush();zoomFit();}zEnd();}
function zPick(sp){const a=sp;ask={p:'窗選：點對角',a,pick(b){const x0=Math.min(a[0],b[0]),x1=Math.max(a[0],b[0]),y0=Math.min(a[1],b[1]),y1=Math.max(a[1],b[1]);boxNow=null;if(x1-x0<4||y1-y0<4){ask=null;return;}
  zPush();const p=toW([(x0+x1)/2,(y0+y1)/2]),k=clampS(st.view.s*Math.min(W/(x1-x0),H/(y1-y0)));st.view={s:k,ox:W/2-p[0]*k,oy:H/2+p[1]*k};zEnd();}};}

/* ---------- 單次鎖點（使用者 2026-12-30）：要點位置時打 END、PER、NEA、INT…，下一點只鎖那一種，不管 F3、鎖點設定有沒有開；放下那一點就恢復 ----------
   同 AutoCAD：游標碰到線身就抓那條線最近的端點／中點／圓心；沒抓到就按＝不放點，重點一次；NON＝這一點不鎖；可以逗號合用（END,INT） */
const SNW={end:'END ENDP ENDPOINT',mid:'MID MIDPOINT',cen:'CEN CENTER',qua:'QUA QUADRANT',int:'INT INTERSECTION',app:'APP APPINT',ext:'EXT EXTENSION',per:'PER PERP PERPENDICULAR',ins:'INS',nod:'NOD NODE',nea:'NEA NEAR NEAREST',non:'NON NONE'};
const SNC=[...OSN,['non','不鎖點']].map(([k,n])=>({id:'sn_'+k,sk:k,z:k==='non'?'這一點不鎖':'鎖'+n+'（一次）',n,full:SNW[k].split(' '),al:[],t:true,f:()=>setOv([k])}));
const snWord=q=>{const K=q.split(/[,，]/).map(w=>(SNC.find(c=>c.full.includes(w))||{}).sk);return K.every(Boolean)?K:null;};
function setOv(K){if(!cmd||cmd.kind!=='points'){log('鎖點要在點位置的時候打：先下指令或點夾點');return;}
  if(K.length===1&&K[0]==='per'&&!cmdBase()){log('垂足要有上一點才算得出來。要從一條邊垂直畫出去：先點邊上的點，再打 P（垂直）');return;}
  const non=K.includes('non'),m={};for(const[k]of OSN)m[k]=!non&&K.includes(k);sOv={m,non,t:non?'這一點不鎖':'只鎖'+K.map(k=>SNC.find(c=>c.sk===k).n).join('、')};}
/** 暫時換成單次鎖點的設定來算；設定本身不動 */
function ovRun(f,x){if(!sOv)return f();const a=st.osm,b=st.snap,c=snapExtra;st.osm=x?{...sOv.m,...x}:sOv.m;st.snap=!sOv.non;if(!sOv.m.nod)snapExtra=()=>[];try{return f();}finally{st.osm=a;st.snap=b;snapExtra=c;}}
/** 游標在線身上、離端點還遠：抓那個物件最近的端點、中點、圓心、象限點、插入點 */
function ovFar(w,tol,m){if(!(m.end||m.mid||m.cen||m.qua||m.ins))return null;let e=null,bd=tol;for(const x of snapEnts(w,tol)){if(x.t==='ink'||x.t==='fill')continue;const d=hitDist(x,w);if(d<bd){bd=d;e=x;}}if(!e)return null;
  let b=null,d=Infinity;const add=(p,kind)=>{if(!p)return;const q=dist(p,w);if(q<d){d=q;b={p:p.slice(),kind};if(typeof e.z==='number')b.z=e.z;}},ptA=(a,k=1)=>[e.o[0]+e.r*k*Math.cos(a),e.o[1]+e.r*k*Math.sin(a)];
  if(e.t==='line'){if(m.end){add(e.a,'end');add(e.b,'end');}if(m.mid)add(midp(e.a,e.b),'mid');}
  else if(e.t==='circle'||e.t==='arc'){const arc=e.t==='arc';if(m.cen)add(e.o,'cen');if(arc&&m.end)arcEnds(e).forEach(p=>add(p,'end'));if(arc&&m.mid)add(ptA(e.a0+sweepOf(e.a0,e.a1)/2),'mid');if(m.qua)for(let i=0;i<4;i++)if(!arc||inRange(i*Math.PI/2,e.a0,e.a1))add(ptA(i*Math.PI/2),'qua');}
  else if(e.t==='pline'){const P=e.pts,n=P.length,K=e.kv?(e.kv.length?e.kv.slice():e.closed?[]:[0,n-1]):P.map((_,i)=>i);let si=0,sd=Infinity;for(let i=0;i<n-(e.closed?0:1);i++){const q=dist(closestOnSeg(w,P[i],P[(i+1)%n]),w);if(q<sd){sd=q;si=i;}}
    if(K.length){let i=K.filter(k=>k<=si).pop(),j=K.find(k=>k>si);if(i==null)i=K[K.length-1];if(j==null)j=K[0];if(m.end){add(P[i],'end');add(P[j],'end');}
      if(m.mid&&i!==j){const Q=[P[i]];for(let k=i;k!==j&&Q.length<=n;)Q.push(P[k=(k+1)%n]);let L=polyLen(Q,false)/2;for(let k=1;k<Q.length;k++){const l=dist(Q[k-1],Q[k]);if(L<=l||k===Q.length-1){const t=l?Math.min(1,L/l):0;add([Q[k-1][0]+(Q[k][0]-Q[k-1][0])*t,Q[k-1][1]+(Q[k][1]-Q[k-1][1])*t],'mid');break;}L-=l;}}}}
  else if(e.t==='dim'&&m.end){add(e.a,'end');add(e.b,'end');}
  if(m.ins)add(e.t==='text'?e.p:e.gi||impIns(e),'ins');return b;}
const sn0=snapAt,et0=extTouch,de0=drawExt,cp0=commitPoint;
snapAt=function(w,base){if(!sOv)return sn0(w,base);const tol=SNAP_PX/st.view.s,m=sOv.m;
  let s=sOv.non?null:ovRun(()=>findSnap(w,tol,base));if(!s&&!sOv.non)s=ovFar(w,tol,m);
  if(!s&&m.ext&&!m.end)s=ovRun(()=>findSnap(w,tol,base),{end:true});// 延伸：先在端點上停一下，再沿著延長線拉
  if(s)return{p:s.p.slice(),snap:s};const b=st.snap;st.snap=false;try{return sn0(w,base);}finally{st.snap=b;}};
extTouch=function(s,now){ovRun(()=>et0(s,now));};drawExt=function(s){ovRun(()=>de0(s));};
commitPoint=function(){const h=!!cmd&&!!cur;cp0();if(h)sOv=null;};
const ovMiss=c=>!!sOv&&!sOv.non&&!!c&&!c.snap&&!c.typed;
const ovSay=()=>log(`這裡沒有${sOv.t.slice(2)}，沒有放點：再點一次（不鎖打 NON）`,true);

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
  if(cmd.name==='offset'){const d=kp.num('D');if(!(d>0)){log('距離要大於 0');return;}if(cmd.src&&cmd.multi&&cmd.side)cmd.ok();else{st.lastOff=d;saveSettings();cmd._acc=true;}clr();after();return;}
  cmd.ok();clr();after();}
/** Enter、空白鍵、右鍵 */
function enter(){const s=buf.trim(),q=s.toUpperCase();if(s){past.push(s);pi=past.length;}
  if(ask){const a=ask;if(a.on)a.on(q);else if(!s)ask=null;clr();after();return;}
  if(!s){if(!cmd){repeat();return;}if(tabbed||live){subNum();return;}
    if(cmd.fin){endCmd();after();return;}const c0=cmd,z=nameOf(cmd);
    // 同 AutoCAD：選取物件那一步沒選就按 Enter＝離開指令（修剪、延伸例外：沒選＝全部當邊界）
    if(cmd.kind==='select'&&!cmd.onSel&&!selSet.size&&!/^(trim|extend)$/.test(cmd.name)){endCmd();log(`${z}：沒有選東西，離開`);after();return;}
    if(cmd.name==='offset'&&!cmd.src&&!cmd.thru){if(cmd._acc||cmd.n){endCmd();after();return;}cmd._acc=true;}// 第一次 Enter＝用上次的距離，再一次＝離開
    const p0=cmd.pts?cmd.pts.length:-1;
    if(cmd.live)cmdOk();else{if(cmd.kind==='points')cur=null;if(cmd.ok)cmd.ok();else endCmd();if(cmd===c0&&!c0.fin&&!c0.geo&&c0.kind==='points'&&c0.pts.length===p0)endCmd();/* 按了 Enter 什麼都沒發生（旋轉沒給角度、圓沒給半徑…）＝不做了，離開 */if(cmd){if(cmd!==c0&&cmd.res)log(cmd.res[0]);refreshCmd();}}after();return;}
  if(cmd){const o=opts.find(o=>o.k===q)||opts.find(o=>o.t===s);if(o){log(`${nameOf(cmd)}：${s}`);runOpt(o);return;}
    if(!(si>0&&sug[si])){const K=snWord(q);if(K&&(cmd.kind==='points'||!AM.get(q)&&!sug.length)){clr();setOv(K);if(sOv)log(sOv.t);after();return;}
      if(cmd.kind==='points'&&/^(TAN|PAR)$/.test(q)){log('切點、平行鎖點沒有做');clr();return;}}
    if(cmd.onNum&&isNum(s)){log(`${nameOf(cmd)}：${s}`);cmd.onNum(+norm(s));clr();refreshCmd();return;}
    if(live){log(`${nameOf(cmd)}：${s}`);subNum();return;}
    if(isPt(s)){const p=parsePt(s);if(Array.isArray(p)){log(`${nameOf(cmd)}：${s}`);putPt(p);}else log(p||`「${s}」看不懂：坐標打 X,Y，相對 @dx,dy，極坐標 @距離<角度`);if(!Array.isArray(p)){clr();}return;}
    if(cmd.kind==='select'){const f=cmd.filter||(()=>1);let L=null;if(q==='ALL')L=st.ents.filter(e=>ownShown(e));else if(q==='P')L=lastSel.filter(e=>st.ents.includes(e));if(L){L=L.filter(f);for(const e of L)selSet.add(e);log(`選到 ${L.length} 個`);if(cmd.onSel)cmd.onSel();clr();refreshCmd();schedule();return;}}
    if(isNum(s)){log('先點第一點，或打坐標 X,Y');clr();return;}}
  else if(isPt(s)||isNum(s)){log('先打指令再輸入坐標');clr();return;}
  const pick=AM.get(q)||(sug[si]&&sug[si][0]);
  if(!pick&&snWord(q)){clr();setOv(snWord(q));return;}
  if(!pick){log(`沒有「${s}」這個指令（F1 看全部）`);clr();return;}
  const c=sug[si]?sug[si][0]:pick;clr();runC(c);}
function esc(){M.style.display='none';if(buf||live||tabbed){clrF();kp.unlockAll();clr();if(cmd&&mw)track(mw);prompt1();return;}
  if(ask){const f=ask.esc;ask=null;boxNow=null;if(f){f();after();}prompt1();schedule();return;}if(win){win=null;boxNow=null;schedule();return;}
  if(!cmd&&__fly.esc())return;
  if(!cmd&&N.style.display==='block'){openSnap(false);return;}if(!cmd&&histOn){tgHist();return;}
  if(cmd){const n=nameOf(cmd);if(keepDraw())log(`${n}：已畫的留著`);else{cancelCmd();log(`取消　${n}`);}after();return;}
  if(qPick){if(qSel){qSel=null;qBar();schedule();}else qEnd();ui();return;}if(mkBoxArm){mkBoxSet(false);ui();return;}hideGripMenu();if(smallHl)smallHl=false;selSet.clear();selE=null;hint='';hintBtn=null;updSelBar();ui();schedule();}

/* ---------- 鍵盤 ---------- */
const tgSnap=()=>{st.snap=!st.snap;saveSettings();updateUI();log('鎖點：'+(st.snap?'開':'關'));if(mw)track(mw);},tgOrtho=()=>{st.ortho=!st.ortho;saveSettings();updateUI();log('正交：'+(st.ortho?'開':'關'));if(mw)track(mw);};
const k0=e=>e.key;
const chr=e=>e.key.length===1&&e.key.charCodeAt(0)<128?e.key:/^Key[A-Z]$/.test(e.code)?e.code[3].toLowerCase():/^(Digit|Numpad)\d$/.test(e.code)&&!e.shiftKey&&!/^(Page|Home|End|Arrow|Insert|Delete|Clear)/.test(k0(e))?e.code.slice(-1):e.key.length===1?norm(e.key):'';
addEventListener('keydown',e=>{const t=e.target,typing=t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT',sh=[...D.querySelectorAll('.sheet.show')].pop(),k=e.key,ct=e.ctrlKey||e.metaKey;
  const eat=()=>{e.preventDefault();e.stopImmediatePropagation();};
  if($('busy').classList.contains('show')){if(!typing)eat();return;}
  if(sh){if(k==='Escape'){eat();sh.classList.remove('show');if(t.blur)t.blur();if(sh.id==='ldrSheet'&&cmd)endCmd();after();}
    else if(k==='Enter'&&!e.isComposing&&e.keyCode!==229){if(t.id==='ldrVal'){eat();$('ldrOk').click();after();}else if(t.id==='txtVal'&&ct||t.id==='txtH'||t.id==='txtA'){eat();$('txtOk').click();after();}}return;}
  if(typing)return;if(win&&k!=='Shift'&&k!=='Control'&&k!=='Alt'){win=null;boxNow=null;schedule();if(k==='Escape'){eat();return;}}
  if(/^F\d+$/.test(k)){const F={F1:()=>openAlias(),F2:tgHist,F3:tgSnap,F4:()=>{lockBaseToggle();},F7:()=>gridCycle(),F8:tgOrtho,F12:tgDyn}[k];if(F){eat();F();ui();}return;}
  if(ct){const f={z:()=>cmd&&(cmd.geo?cmd.st:cmd.pts&&cmd.pts.length)?cmdUndoPt():runC(byId[e.shiftKey?'redo':'undo']),y:()=>runC(byId.redo),c:()=>selSet.size||selE?runC(byId.cclip):null,o:()=>runC(byId.open),s:()=>runC(byId[e.shiftKey?'saveas':'save']),f:()=>runC(byId.find),a:()=>{if(!cmd||cmd.kind==='select'){for(const x of st.ents)if(ownShown(x)&&(!cmd||!cmd.filter||cmd.filter(x)))selSet.add(x);selDone();}}}[k.toLowerCase()];if(f){eat();f();after();}return;}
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
function selDone(){if(cmd&&cmd.onSel)cmd.onSel();if(cmd)refreshCmd();else{const L=[...selSet];if(!selE||!selSet.has(selE))selE=L[L.length-1]||null;setHint(baseHintText(),!!selE);updSelBar();}ui();schedule();}
/** 套索「碰到就選」：有頂點在圈裡，或跟圈的邊相交 */
function segX(a,b,c,d){const f=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);return f(a,b,c)*f(a,b,d)<=0&&f(c,d,a)*f(c,d,b)<=0;}
function touchPoly(e,P){if(e.t==='point'&&e.p)return inPoly(P,e.p[0],e.p[1]);let Q=entPolys(e);if(e.t==='text'){const b=e.bb||entBox(e);Q=[[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]],[b[0],b[1]]]];}
  const n=P.length;let R=[1e18,1e18,-1e18,-1e18];for(const p of P){R[0]=Math.min(R[0],p[0]);R[1]=Math.min(R[1],p[1]);R[2]=Math.max(R[2],p[0]);R[3]=Math.max(R[3],p[1]);}
  for(const q of Q)for(let i=0;i<q.length;i++){const a=q[i];if(inPoly(P,a[0],a[1]))return true;if(!i)continue;const b=q[i-1];if(!segHitsRect(a,b,R))continue;for(let j=0;j<n;j++)if(segX(a,b,P[j],P[(j+1)%n]))return true;}return false;}
function boxEnd(a,b,path){const poly=path&&path.length>2?path.map(q=>toW(q)):null,cr=path&&path.cr;boxNow=null;boxPath=null;
  if(!cmd&&mkBoxArm&&smallMarks&&smallMode==='area')markRegion([a,b],poly);else if(!cmd&&tickOn)tickRegion([a,b],poly);
  else if(poly&&cr){const f0=entInPoly;entInPoly=touchPoly;try{boxSelect(a,b,poly);}finally{entInPoly=f0;}}else boxSelect(a,b,poly);selDone();}
/** 檢查標記、停車場、門牌…照手機版的點法；旁邊的線也要點得到，所以只有點在圈上才算標記 */
/** 標記圓圈點到沒：圈線外 5 像素內都算（圈半徑 17，選到的 24；以前只算到 17，點在線上有時點不到，使用者 2026-12-29）。回傳離圈線多遠，沒點到＝Infinity */
const markD=(m,sp)=>{const q=markQ(m),R=smallHl&&m===smallMarks[smallIdx]?24:17,d=Math.hypot(q[0]-sp[0],q[1]-sp[1]);return d<=R+5?d:Infinity;};
/** 確認模式：勾選確認、區域檢查的「框選確認」。兩個同一種用法：點到目標＝單獨勾；點別的地方＝矩形第一個角，再點對角；按住拖＝套索 */
const cfm=()=>!cmd&&(tickOn||!!(mkBoxArm&&smallMarks&&smallMode==='area'));
function cfmClick(sp){if(mkBoxArm&&smallMarks&&smallMode==='area'){let b=null,bd=Infinity;for(const m of smallVis()){const d=markD(m,sp);if(d<bd){bd=d;b=m;}}if(b){smallIdx=smallMarks.indexOf(b);smallHl=true;okToggle();
    setHint((b.qd?'這塊已完成：':b.ok?'已確認：':'取消確認：')+(b.msg||`${(b.len||0).toFixed(2)}m　${b.l||''}`),true);return;}}// 看得到問題是什麼（使用者 2026-12-30）
  // 勾選確認跟區域檢查一起開（使用者 2026-12-30「沒辦法點，要把勾選關掉才點得到」）：點在還沒確認的圈上＝圈先；圈確認過了，底下要勾的先
  else if(tickOn&&markHit(sp,m=>!m.ok)){markTapPc(sp);return;}
  if(tickOn&&tickTap(sp)){tickHintShow();return;}
  if(tickOn&&!mkBoxArm&&markHit(sp)){markTapPc(sp);return;}
  if(pickEnt(toW(sp),ownOnly)){const M0=smallMarks;try{smallMarks=null;onTap(sp);}finally{smallMarks=M0;}return;}// 自己畫的：點一下就選到（同事 2026-12-29：勾選確認開著，畫完線要點兩下才點得到）
  if(hlOff()&&!mkBoxArm)return;// 框選確認中一個接一個框，不吃掉第一下
  win=sp;boxNow=null;}
/** 點在看得到的檢查圈上嗎（分幅完成藏起來的不算） */
const markHit=(sp,f)=>!!smallMarks&&smallVis().some(m=>(!m.qd||smallHl&&m===smallMarks[smallIdx])&&(!f||f(m))&&markD(m,sp)<Infinity);
/** 照一般點圈的做法（選到、再點一次確認），先不管勾選 */
function markTapPc(sp){const t=tickOn;tickOn=false;try{onTap(sp);}finally{tickOn=t;}}
/** 點旁邊空白處：收掉目前這筆亮起的範圍（使用者 2026-12-30）。有收＝這一下只用來收，不拉框；點到線還是選線，範圍留著對照 */
function hlOff(){if(!(smallMarks&&smallHl&&smallMarks[smallIdx]))return false;smallHl=false;setHint(baseHintText(),false);schedule();return true;}
function idleClick(sp){const near0=smallMarks&&smallVis().some(m=>markD(m,sp)<Infinity);
  if(near0||efPick||sheetPick||qPick||fillMode||tickOn){onTap(sp);return true;}
  const M0=smallMarks,h=pickEnt(toW(sp),st.lockBase?ownOnly:null);if(h){try{smallMarks=null;onTap(sp);}finally{smallMarks=M0;}return true;}
  if(parkTap(sp)||wcTap(sp)||addrTap(sp))return true;return hlOff();}
function down(e){const sp=evPt(e);ms=sp;mw=toW(sp);
  if(e.button===1){const n=performance.now();if(n-mid<350){zPush();zoomFit();mid=0;return true;}mid=n;pan={last:sp};try{cv.setPointerCapture(e.pointerId);}catch(_){}return true;}
  if(e.button===2){const gr=!cmd&&hitGrip(sp);if(gr){gripMenu(selE,gr,sp);return true;}rcT=performance.now();enter();return true;}
  if(e.button)return true;
  if(ask){if(ask.pick)ask.pick(sp);prompt1();schedule();return true;}
  if(cmd&&cmd.kind==='points'&&cmd.live&&!cmd.geo&&sOv){if(ovMiss(snapAt(mw,cmdBase()))){ovSay();return true;}ovUp=true;}// 放樣類：點由 app.js 放，放開滑鼠再恢復
  if(cmd&&(cmd.kind==='pen'||cmd.live&&!cmd.geo))return false;
  hideGripMenu();try{cv.setPointerCapture(e.pointerId);}catch(_){}
  if(!cmd&&(efPick||sheetPick||qPick||fillMode)){win=null;boxNow=null;tap=sp;return true;}// 選圖幅、填色：就是點一下，手滑一點也算
  if(win){const a=win;win=null;boxNow=null;if(cfm()&&dist(a,sp)<5){const M0=smallMarks;try{smallMarks=null;onTap(sp);}finally{smallMarks=M0;}ui();return true;}/* 確認模式裡同一個地方點兩下＝選那條線看圖層 */boxEnd(a,sp);return true;}
  if(!cmd&&dblP&&performance.now()-dblT<350&&dist(dblP,sp)<5&&selE&&!selE.imp&&selE.t==='text'){dblP=null;openTextEdit(selE);return true;}// 文字點兩下＝編輯（要比夾點、再點一次取消先判斷）
  if(!cmd){const gr=hitGrip(sp);if(gr){user=true;try{startCmd(gripCmd(selE,gr));}finally{user=false;}after();return true;}box={a:sp};return true;}
  if(cmd.kind==='select'){box={a:sp};return true;}
  if(cmd.kind==='points'){track(mw);if(cmd.live){if(live)subNum();return true;}if(!cur)return true;if(ovMiss(cur)){ovSay();return true;}const p=cur.p.slice();commitPoint();lastPt=p;clr();after();return true;}
  if(cmd.name==='sv'||cmd.name==='ge'){spot=cmd;return true;}// 放開才開新分頁：按下就開的話，焦點跑掉、收不到放開
  onTap(sp);clr();after();return true;}
let spot=null,ovUp=false,tap=null,rcT=-1e9;
function move(e){const sp=evPt(e);ms=sp;mw=toW(sp);
  if(pan){st.view.ox+=sp[0]-pan.last[0];st.view.oy+=sp[1]-pan.last[1];pan.last=sp;mw=toW(sp);hair();schedule();return;}
  hair();if(box&&!box.on&&dist(sp,box.a)>5){box.on=true;box.path=[box.a];box.path.cr=!cfm()&&sp[0]<box.a[0];}
  if(box&&box.on){const P=box.path;if(dist(P[P.length-1],sp)>=3)P.push(sp);boxNow=[box.a,sp];boxPath=P;schedule();return;}if(win){boxNow=[win,sp];boxPath=null;schedule();return;}
  if(ask&&ask.a){boxNow=[ask.a,sp];boxPath=null;schedule();return;}
  if(cmd&&!pend)pend=requestAnimationFrame(()=>{pend=0;if(mw&&cmd){if(cmd.kind==='side')schedule();else track(mw);}});}
function up(e){const sp=evPt(e);if(tap){const a=tap;tap=null;if(!e.button&&dist(a,sp)<40){onTap(a);ui();}return;}if(spot){const f=spot;spot=null;if(!e.button&&cmd===f){f.onSide(toW(sp));after();}return;}if(pan){if(e.button===1){pan=null;saveSettings();}return;}if(!box||e.button)return;const b=box;box=null;
  if(b.on){b.path.push(sp);boxEnd(b.a,sp,b.path);return;}
  if(cfm()){cfmClick(sp);ui();return;}
  if(!cmd){dblT=performance.now();dblP=sp;if(!idleClick(sp)){win=sp;boxNow=null;}ui();return;}
  const w=toW(sp),f=cmd.filter;if(pickEnt(w,st.lockBase?x=>!x.imp&&(!f||f(x)):f)){onTap(sp);if(cmd&&cmd.onSel)cmd.onSel();}else win=sp;ui();}
let dblT=0,dblP=null;
for(const[n,f]of[['pointerdown',down],['pointermove',move],['pointerup',up]])wrap.addEventListener(n,e=>{if(e.pointerType!=='mouse')return;if(e.target!==cv){if(n==='pointermove')X.style.display='none';return;}
  if(n==='pointerdown'){if(D.activeElement&&D.activeElement!==D.body)D.activeElement.blur();const h=down(e);pass=!h;if(h){e.preventDefault();e.stopPropagation();}return;}
  if(pass){ms=evPt(e);mw=toW(ms);hair();if(n==='pointerup'){pass=false;setTimeout(()=>{if(ovUp){ovUp=false;sOv=null;}ui();},0);}return;}f(e);e.stopPropagation();},true);
wrap.addEventListener('pointerleave',()=>{X.style.display='none';});// 瀏覽器的右鍵選單整頁都不要；打字框裡留著（要貼上）。右鍵＝Enter 剛跳出視窗（引線打字）時，選單會落在新視窗上，也擋掉
addEventListener('contextmenu',e=>{if(/^(INPUT|TEXTAREA)$/.test(e.target.tagName)&&performance.now()-rcT>600)return;e.preventDefault();},true);wrap.addEventListener('mousedown',e=>{if(e.button===1)e.preventDefault();},true);
let whT=0;wrap.addEventListener('wheel',e=>{const n=performance.now();if(n-whT>700)zPush();whT=n;setTimeout(()=>{if(ms){mw=toW(ms);if(win)win=null,boxNow=null;track(mw);hair();}},0);},{capture:true,passive:true});
/** 十字游標、坐標、游標旁的長度角度 */
function hair(){if(!ms)return;const o=sOv&&cmd?sOv.t:'';if(Ov.textContent!==o){Ov.textContent=o;Ov.style.display=o?'block':'none';}if(o)Ov.style.transform=`translate(${Math.min(ms[0]+18,W-Ov.offsetWidth-8)}px,${Math.max(4,ms[1]-34)}px)`;X.style.display='block';const k=!!cmd&&(cmd.kind==='pickObj'||cmd.kind==='select');X.classList.toggle('pk',k);X.classList.toggle('pt',!!cmd&&(cmd.kind==='points'||cmd.kind==='side'));
  Xh.style.transform=Xv.style.transform=Xb.style.transform=`translate(${ms[0]}px,${ms[1]}px)`;$('pcXY').textContent=`X ${fmt(mw[0])}　Y ${fmt(mw[1])}`;dyn();}
let dySig='';const LAB={L:'長',A:'角',D:'距離',K:'比例',X:'X',Y:'Y'};
function dyn(){const on=dynOn&&!!ms&&!!cmd&&!ask&&fieldOK()&&(kp.mode!=='xy'||tabbed);if(!on){if(dySig){dySig='';Dy.style.display='none';}return;}
  const F=kp.fields().map(([k,n])=>[k,live===k?buf:kp.cur(k)||(kp.lock[k]?kp.vals[k]:'')||n,k===kp.act?'on':kp.lock[k]?'lk':'']),b=cmd.kind==='points'&&kp.mode==='la'&&cmd.name!=='rot'?cmdBase():null,az=b&&cur&&dist(b,cur.p)>1e-9?dms(azimuth(b,cur.p)):'',s=JSON.stringify([F,az]);
  if(s!==dySig){dySig=s;Dy.innerHTML='';for(const[k,v,c]of F){const x=mk('span','',c,Dy);mk('small','','',x).textContent=LAB[k]||'';x.append(v+(k==='A'&&v!==''&&c!=='on'?'°':''));if(k==='A')x.title='東起逆時針';}if(az)mk('em','','',Dy).textContent='方位角 '+az;Dy.style.display='flex';}
  const w=Dy.offsetWidth;Dy.style.transform=`translate(${Math.min(ms[0]+18,W-w-8)}px,${Math.min(ms[1]+18,H-34)}px)`;}

/* ---------- 接 app.js 的畫面更新 ---------- */
function ui(){D.body.classList.toggle('hassel',!cmd&&!!(selSet.size||selE));D.body.classList.toggle('wbg',st.bg==='white');
  const t=toolId();L.querySelectorAll('button').forEach(b=>{const i=b.dataset.id;b.classList.toggle('on',i===t||i==='tick'&&tickOn||i==='qdone'&&qPick||i==='addr'&&addrShow&&!!addrMeta.size||i==='rname'&&roadShow&&!!addrMeta.size);});
  const on={dyn:dynOn,snap:st.snap,ortho:st.ortho,grid:!!st.gridMode,lock:!!st.lockBase};S.querySelectorAll('[data-f]').forEach(b=>b.classList.toggle('on',!!on[b.dataset.f]));S.querySelector('[data-f=grid]').textContent='F7 '+({100:'方格線',q:'分幅線'}[st.gridMode]||'方格線');
  const ly=st.layers.find(l=>l.name===st.cur);$('pcLy').textContent=st.cur;$('pcLy').style.setProperty('--lc',ly?aciHex(ly.ci):'#fff');
  const n=blankName||impName||'';$('pcF').textContent=n;D.title=(n?n+'　':'')+'Cadpyard 電腦版';prompt1();if(ms&&X.style.display==='block')hair();for(const f of onUi)f();}
const onUi=[];
/** 選到兩個以上：寫總數和種類，不寫最後那一個的屬性 */
const TN={line:'直線',pline:'聚合線',circle:'圓',arc:'弧',text:'文字',ink:'手寫',dim:'標註',point:'點',fill:'填色'};
const base0=baseHintText;baseHintText=function(){const n=cmd?0:selCount();if(n<2)return base0();const G=new Set(),K=new Map();
  for(const e of selSet){const g=e.imp&&e.g?'i'+e.g:!e.imp&&e.og?'o'+e.og:null;if(g){if(G.has(g))continue;G.add(g);}const k=g?'圖塊':TN[e.t]||e.t;K.set(k,(K.get(k)||0)+1);}
  const own=[...selSet].some(e=>!e.imp),im=[...selSet].some(e=>e.imp);return`選到 ${n} 個：`+[...K].map(([k,c])=>`${k} ${c}`).join('、')+(own&&im?'（含底圖）':im?'（底圖）':'');};
setHint=function(t,info,btn){hint=info?words(String(t||'').replace(/\n/g,'　')):/單指拖曳|下方選工具/.test(t||'')?'':words(String(t||'').split('\n')[0]);hintBtn=btn||null;if(!cmd&&info&&t&&/結果|^區域面積/.test(t))log(t);if(!ask)prompt1();};
updateCmdBar=function(){prompt1();dyn();};kp.render=function(){dyn();};
const HOW='點到就單獨勾；點空白處再點對角＝矩形，按住拖＝套索；全勾過的再框一次＝取消';
tickHint=function(){const n=tickList?tickList.length:0,nm=tickModeNow==='rev'?'修正測繪':'多維度';return n?`勾選確認（${nm}）已勾 ${tickCount()}／${n}：${HOW}`:`勾選確認（${nm}）：選的範圍裡沒有要勾的東西`;};
mkBoxHint=function(){if(mkBoxArm)setHint('框選確認（區域檢查的圈）：'+HOW+'；Esc 結束',true);};
// 點線的判定：手機 12 像素，滑鼠 5 像素，不然密的地方拉矩形會誤勾旁邊的線
const td0=tickSegD;tickSegD=function(sp,P){return td0(sp,P)*2.4;};
const tu0=tickUi;tickUi=function(){tu0();ui();};const ua0=updAddrInfo;updAddrInfo=function(){ua0();ui();};
/** 工具列放不下時先收掉分類的字 */
function fitL(){L.classList.remove('tight');if(L.scrollHeight>L.clientHeight)L.classList.add('tight');}addEventListener('resize',()=>fitL());new ResizeObserver(()=>fitL()).observe(L);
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
 <div class="sec"><div class="lab">按鍵</div><div class="small">Enter、空白鍵、右鍵＝確定，沒在做指令時＝重複上一個<br>Esc＝取消　Tab＝換長度／角度　↑↓＝以前打過的　Delete＝刪掉選到的<br>檢查結果：PgDn 下一筆　PgUp 上一筆　End 確認並跳下一筆<br>F1 這張表　F2 指令紀錄　F3 鎖點　F4 鎖底圖　F7 方格線　F8 正交　F12 動態輸入<br>Ctrl+Z 復原　Ctrl+Y 重做　Ctrl+C 複製（AutoCAD 打 CPV 貼到原坐標，設定裡有說明）　Ctrl+V 原坐標貼上　Ctrl+A 全選自己畫的　Ctrl+F 搜尋<br>Ctrl+S 把我畫的存成 DXF 檔（第一次選位置，之後蓋同一個）　Ctrl+Shift+S 另存<br>坐標 X,Y　相對 @dx,dy　極坐標 @距離&lt;角度（45.5 或 45d30'15"，0＝往東、逆時針）<br>選取：點一下空白處＝矩形（再點對角），按住拖＝套索；往右＝整個在裡面，往左＝碰到就選<br>勾選確認、框選確認：點到就單獨勾，點空白處拉矩形，按住拖＝套索，同一處點兩下＝選那條線<br>文字點兩下＝編輯　滾輪縮放　按住滾輪平移　滾輪點兩下＝全圖　夾點按右鍵＝加頂點等選單</div></div></div>`;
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

window.__pc={ask1,askOpt,askYN,mk,LS,log,byId,ui,onUi,runC,CMDS,readPgp,parsePt,get buf(){return buf;},get opts(){return opts;},get hist(){return hist;},get ask(){return ask;},get win(){return win;},get AM(){return AM;}};
setRows();resize();curSize();addEventListener('resize',curSize);ui();log('Cadpyard 電腦版。打指令就可以開始，F1 看全部指令');
})();
