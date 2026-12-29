'use strict';
/* 複製到 AutoCAD 原坐標貼上（2026-12-29 使用者要的）。
   瀏覽器寫不出 AutoCAD 專用的剪貼簿格式，所以把選到的東西寫成 AutoLISP（entmake）文字放進系統剪貼簿：
   AutoCAD 載入 cadpyard.lsp 後打 CPV 就讀進來；沒載入的話，整段貼到指令列也會執行。
   內容從 buildDXF 轉，圖層、顏色、線型、圖塊、線寬都跟匯出的 DXF 一樣；聚合線改成 LWPOLYLINE。 */
const lispStr=s=>'"'+String(s).replace(/\\U\+([0-9A-Fa-f]{4})/g,(_,h)=>String.fromCharCode(parseInt(h,16))).replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'"';
/** DXF 的一個物件（[碼,值]…）→ entmake 用的資料。角度 DXF 是度、entmake 是弳度 */
function dxfToLisp(G){const T=G[0][1],o=[],R=c=>c>=10&&c<=59||c>=140&&c<=147||c>=210&&c<=239,ang=c=>c>=50&&c<=52&&/^(ARC|TEXT|INSERT)$/.test(T),num=v=>{const s=String(+v);return/[.e]/i.test(s)?s:s+'.0';};
  for(let i=0;i<G.length;i++){const[c,v]=G[i];if(T==='TEXT'&&c===7)continue;// 字型用那張圖目前的
    if(c>=10&&c<=18||c===210){const g=k=>{const n=G[i+1];if(n&&n[0]===c+k*10){i++;return num(n[1]);}return'0.0';};const y=g(1),z=g(2);o.push(`(${c} ${num(v)} ${y} ${z})`);}
    else if(c===6)o.push({lt:v});else if(c<10)o.push(`(${c} . ${lispStr(v)})`);else if(R(c))o.push(`(${c} . ${ang(c)?String(+v*Math.PI/180):num(v)})`);else o.push(`(${c} . ${parseInt(v,10)})`);}
  return o;}
function lispEnt(o,f='cpv+'){const lt=o.find(x=>x.lt),P=o.filter(x=>typeof x==='string').map(x=>x);if(!lt)return`(${f} '(${P.join(' ')}))`;return`(${f} (append '(${P[0]} ${P[1]||''}) (cpvLT ${lispStr(lt.lt)}) '(${P.slice(2).join(' ')})))`;}
/** 太長的行折開，接續的行用空白開頭（cadpyard.lsp 靠這個接回去；字串裡不折） */
function lispWrap(s){if(s.length<=230)return s;const out=[];let a=0,q=false,sp=-1;for(let i=0;i<s.length;i++){const c=s[i];if(c==='\\'&&q){i++;continue;}if(c==='"')q=!q;else if(c===' '&&!q)sp=i;if(i-a>=230&&sp>a){out.push(s.slice(a,sp));a=sp;sp=-1;}}out.push(s.slice(a));return out.join('\n');}
function acadLisp(ents,layers){const L=buildDXF(ents).split('\r\n'),P=[];for(let i=0;i+1<L.length;i+=2)P.push([parseInt(L[i],10),L[i+1]]);
  const E=[];for(const p of P){if(p[0]===0)E.push([p]);else if(E.length)E[E.length-1].push(p);}
  const out=[];let sec='',n=0;const heavy=[];const used=new Set(ents.map(e=>e.ly));
  out.push(`(progn (setq cpvN 0 cpvE 0 cpvNew (null (ssget "_X" '((410 . "Model"))))) (defun cpv+ (x) (if (entmake x) (setq cpvN (1+ cpvN)) (setq cpvE (1+ cpvE)))) (defun cpvLT (n) (if (tblsearch "LTYPE" n) (list (cons 6 n)))) "CADPYARD 1" (princ))`,`(progn (command "_.UNDO" "_BE") (princ))`);
  // 貼到新的空白圖（使用者 2026-12-29 的用法）：沒有的線型先建起來。含圖形的線型（鐵欄的叉叉那種）只有線段、間隔，名稱是對的，
  // 之後再貼回原本的圖會用那張圖自己的定義
  const lu=new Set();for(const e of ents)if(e.lt)lu.add(e.lt.toUpperCase());for(const l of layers)if(used.has(l.name))lu.add((l.lt||'CONTINUOUS').toUpperCase());
  for(const G of E){if(G[0][1]!=='LTYPE')continue;const g=c=>(G.find(x=>x[0]===c)||[])[1],nm=g(2);if(!nm||!lu.has(nm)||nm==='CONTINUOUS')continue;const D=G.filter(x=>x[0]===49).map(x=>+x[1]);
    out.push(`(if (not (tblsearch "LTYPE" ${lispStr(nm)})) (entmake '((0 . "LTYPE") (100 . "AcDbSymbolTableRecord") (100 . "AcDbLinetypeTableRecord") (2 . ${lispStr(nm)}) (70 . 0) (3 . ${lispStr(g(3)||'')}) (72 . 65) (73 . ${D.length}) (40 . ${D.reduce((a,v)=>a+Math.abs(v),0).toFixed(6)})${D.map(v=>` (49 . ${v.toFixed(6)}) (74 . 0)`).join('')})))`);}
  for(const l of layers)if(used.has(l.name)&&l.name!=='0')out.push(`(if (not (tblsearch "LAYER" ${lispStr(l.name)})) (entmake (append '((0 . "LAYER") (100 . "AcDbSymbolTableRecord") (100 . "AcDbLayerTableRecord") (2 . ${lispStr(l.name)}) (70 . 0) (62 . ${Math.abs(l.ci||7)})) (cond ((cpvLT ${lispStr((l.lt||'CONTINUOUS').toUpperCase())})) (T '((6 . "Continuous")))))))`);
  let blk=null;const put=s=>{if(blk)blk.push(s);else out.push(s);};
  for(let i=0;i<E.length;i++){const G=E[i],T=G[0][1];if(T==='SECTION'){sec=G[1]&&G[1][1];continue;}if(sec!=='BLOCKS'&&sec!=='ENTITIES'||T==='ENDSEC'||T==='EOF')continue;
    if(T==='BLOCK'){const nm=G.find(g=>g[0]===2)[1];blk=[];blk.nm=nm;blk.push(`(entmake '((0 . "BLOCK") (2 . ${lispStr(nm)}) (70 . 0) (10 0.0 0.0 0.0)))`);continue;}
    if(T==='ENDBLK'){blk.push(`(entmake '((0 . "ENDBLK")))`);const b=blk;blk=null;out.push(`(if (not (tblsearch "BLOCK" ${lispStr(b.nm)})) (progn ${b.join(' ')}))`);continue;}
    const f=blk?'entmake':'cpv+';if(!blk)n++;
    if(T==='POLYLINE'){const V=[];let j=i+1;while(j<E.length&&E[j][0][1]==='VERTEX')V.push(E[j++]);i=j;const g=c=>(G.find(x=>x[0]===c)||[])[1],o=['(0 . "LWPOLYLINE")','(100 . "AcDbEntity")',`(8 . ${lispStr(g(8)||'0')})`];if(g(62)!=null)o.push(`(62 . ${parseInt(g(62),10)})`);
      if(g(6))o.push({lt:g(6)});o.push('(100 . "AcDbPolyline")',`(90 . ${V.length})`,`(70 . ${parseInt(g(70)||'0',10)&129})`);const w=+(g(40)||0);if(w>0)o.push(`(43 . ${w})`);
      for(const v of V){const h=c=>(v.find(x=>x[0]===c)||[])[1];o.push(`(10 ${+h(10)} ${+h(20)})`);if(h(42)!=null)o.push(`(42 . ${+h(42)})`);}
      const lt=o.findIndex(x=>x.lt);if(lt<0)put(`(${f} '(${o.join(' ')}))`);else put(`(${f} (append '(${o.slice(0,lt).join(' ')}) (cpvLT ${lispStr(o[lt].lt)}) '(${o.slice(lt+1).join(' ')})))`);continue;}
    put(lispEnt(dxfToLisp(G),f));}
  out.push(`(progn (if cpvNew (command "_.ZOOM" "_E")) (command "_.UNDO" "_E") (princ (strcat "\\nCadpyard: " (itoa cpvN) " OK" (if (> cpvE 0) (strcat ", " (itoa cpvE) " failed") ""))) (princ))`);
  return{txt:out.map(lispWrap).join('\n')+'\n',n};}
async function acadCopy(){if(!clip||!clip.ents.length)return;if(clip.ents.length>8000){say('太多了，沒有放進 AutoCAD 用的剪貼簿：用 Ctrl+S 存成 DXF，在 AutoCAD 插入');return;}
  try{const r=acadLisp(clip.ents,[...clip.layers,...st.layers.filter(l=>!clip.layers.some(x=>x.name===l.name))]);await navigator.clipboard.writeText(r.txt);say(`也放進剪貼簿了：到 AutoCAD 打 CPV，貼到原坐標（${r.n} 個）`);}
  catch(e){say('剪貼簿寫不進去：'+(e&&e.message||e));}}
{const it=TABS.find(t=>t[0]==='edit')[2].find(x=>x[0]==='cclip');it[2]=()=>{const c=cmdCopyClip(),k=c.ok;c.ok=function(){const n=selSet.size;k.call(this);if(n)acadCopy();};return c;};}
function acadHelp(){let s=$('acadSheet');if(!s){s=document.createElement('div');s.id='acadSheet';s.className='sheet';document.body.appendChild(s);s.addEventListener('click',e=>{if(e.target===s)s.classList.remove('show');});
    s.innerHTML=`<div class="sh"><div class="shh"><b>貼到 AutoCAD 原坐標</b><button data-close>完成</button></div>
    <div class="sec"><div class="lab">每台電腦做一次</div><div class="small" style="font-size:14px;line-height:1.7">1. 下載 cadpyard.lsp，放在不會移動的資料夾<br>2. AutoCAD 打 <b>APPLOAD</b>，選這個檔載入；同一個視窗右下角「啟動組 → 內容 → 加入」也要加，這樣每張圖、每個新分頁都會自動有；只按「載入」的話，換個分頁就沒了</div>
      <a id="acadDl" href="pc/cadpyard.lsp" download="cadpyard.lsp" style="display:block;text-align:center;margin-top:10px;padding:11px;border-radius:8px;background:var(--acc2);color:#fff;text-decoration:none">下載 cadpyard.lsp</a></div>
    <div class="sec"><div class="lab">平常這樣用</div><div class="small" style="font-size:14px;line-height:1.7">1. 這裡選東西，按 <b>Ctrl+C</b><br>2. 到 AutoCAD 打 <b>CPV</b>，Enter<br>圖層、顏色、線型、圖塊都會帶過去，一次 U 就全部復原。貼到新的空白圖會自動縮放到看得到。</div></div>
    <div class="sec"><div class="small">不要在 AutoCAD 的圖上按 Ctrl+V，那樣會貼成一段文字。沒載入 cadpyard.lsp 時，點一下最下面的指令列再按 Ctrl+V 也可以。</div></div></div>`;s.querySelector('[data-close]').onclick=()=>s.classList.remove('show');}
  openSheet('acadSheet');}

/* ---------- 最近開過的檔案：電腦版記 20 張（手機 6 張）；底圖暫存合計最多 800MB ---------- */
recentCut=function(L){let n=0,b=0;const keep=[],drop=[];for(const x of L){if(x.blank){keep.push(x);continue;}n++;b+=x.size||0;(n<=20&&(n<=6||b<=800e6)?keep:drop).push(x);}return{keep,drop};};
{const d=[...document.querySelectorAll('#recentSec .small')].find(x=>/最多記 6/.test(x.textContent));if(d)d.textContent=d.textContent.replace(/最多記 6 個/,'最多記 20 個');}
