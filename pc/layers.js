'use strict';
/* 電腦版圖層面板（使用者 2026-12-30：「讓它顯示線型，類似 AutoCAD 圖層性質管理員，讓他浮在畫面上」）；滑出、釘住在 float.js
   內容＝手機版「圖層」視窗的同一份 DOM；底圖圖層改成表格：開、凍、顏色、名稱、線型、數量，點欄名排序。底圖的線型只能看。
   要在 side.js 之前載入（side.js 建右緣標籤時會叫 __lyPanel.init）。 */
(()=>{
const{mk,ui}=window.__pc,X=__fly.make({key:'cadpyard.pcLy',id:'sdLy',title:'圖層',w:560,min:380,open:()=>fillLayerSheet()}),S=X.S,save=X.save,C=X.C;S.by=S.by||'name';
/* ---------- 內容 ---------- */
for(const s of[...$('layerSheet').querySelectorAll('.sec')])C.appendChild(s);
const flt=mk('input','lyFilt');flt.type='text';flt.placeholder='找底圖圖層（編號、名稱或線型）';$('baseLayers').before(flt);flt.oninput=filt;flt.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();flt.value='';filt();flt.blur();}};
const hd=mk('div','lyTh');$('baseLayers').before(hd);
const COL=[['on','開'],['fz','凍'],['c','顏色'],['name','名稱'],['lt','線型'],['n','數量']];
for(const[k,n]of COL){const b=mk('button','','',hd);b.dataset.k=k;b.title='點一下排序';b.onclick=()=>{b.blur();if(S.by===k)S.dn=!S.dn;else{S.by=k;S.dn=k==='n';}save();rows();};b.textContent=n;}
const ltShow=n=>{const u=String(n||'').toUpperCase();return!u||u==='CONTINUOUS'?'Continuous':u==='BYLAYER'?'隨圖層':n;};
const ltTip=n=>{try{return ltLabel(String(n||'CONTINUOUS').toUpperCase()==='CONTINUOUS'?'CONTINUOUS':n);}catch(_){return String(n||'');}};
const colH=L=>colorFor(lyColOf(L.name)||L.c),colN=L=>{const h=String(lyColOf(L.name)||L.c||'#ffffff');try{return aciName(hexAci(h));}catch(_){return h;}};
const cmpN=(a,b)=>String(a).localeCompare(String(b),'zh-Hant',{numeric:true});
function filt(){const q=flt.value.trim().toLowerCase();let n=0;for(const r of $('baseLayers').children){const y=!q||r.dataset.ly.toLowerCase().includes(q)||r.dataset.lt.toLowerCase().includes(q);r.style.display=y?'':'none';if(y)n++;}
  X.N.textContent=impLayers.length?(q?`找到 ${n}／${impLayers.length} 層`:`底圖 ${impLayers.length} 層`):'';}
function rows(){const bb=$('baseLayers'),y=C.scrollTop;bb.innerHTML='';for(const b of hd.children)b.className=b.dataset.k===S.by?(S.dn?'dn':'up'):'';hd.style.display=flt.style.display=impLayers.length?'':'none';
  const val={on:L=>offLy.has(L.name)?1:0,fz:L=>frzLy.has(L.name)?1:0,c:L=>colN(L),name:L=>L.name,lt:L=>ltShow(L.lt),n:L=>L.n||0}[S.by]||(L=>L.name);
  const A=impLayers.slice().sort((a,b)=>{const p=val(a),q=val(b),d=typeof p==='number'?p-q:cmpN(p,q);return(S.dn?-d:d)||cmpN(a.name,b.name);});
  for(const L of A){const r=mk('div','','blyr',bb);r.dataset.ly=L.name;r.dataset.lt=ltShow(L.lt);r.dataset.base='1';const on=mk('button','','lyb',r),fz=mk('button','','lyb',r),c=mk('button','','lyc',r),t=mk('span','','lyn',r),lt=mk('span','','lyl',r),n=mk('span','','lyq',r);
    const p=()=>{on.innerHTML=lyIcon('bulb',!offLy.has(L.name));on.title=offLy.has(L.name)?'關閉中（點一下打開）':'打開（點一下關閉）';fz.innerHTML=lyIcon('sun',!frzLy.has(L.name));fz.title=frzLy.has(L.name)?'凍結中（點一下解凍）':'解凍（點一下凍結）';r.classList.toggle('hid',hidLy.has(L.name));};p();
    on.onclick=()=>{offLy.has(L.name)?offLy.delete(L.name):offLy.add(L.name);syncHid();p();schedule();};fz.onclick=()=>{frzLy.has(L.name)?frzLy.delete(L.name):frzLy.add(L.name);syncHid();p();schedule();};
    const man=!!(st.lyCol&&st.lyCol[L.name]),i=mk('i','','',c);i.style.background=colH(L);mk('span','','',c).textContent=colN(L);c.title='點一下改顯示顏色（只改畫面，不動圖檔）';c.onclick=()=>openAci(hexAci(lyColOf(L.name)||L.c),v=>lyColSet(()=>{st.lyCol=st.lyCol||{};st.lyCol[L.name]=aciHex(v);}));
    if(man){const u=mk('b','','',c);u.textContent='↺';u.title='改回預設顏色';u.onclick=e=>{e.stopPropagation();lyColSet(()=>{delete st.lyCol[L.name];});};}
    t.textContent=L.name;t.title=L.name;lt.textContent=ltShow(L.lt);lt.title='線型：'+ltTip(L.lt);n.textContent=L.n||0;}
  filt();C.scrollTop=y;}
const fl0=fillLayerSheet;fillLayerSheet=function(){if(!X.on)return;const y=C.scrollTop;fl0();rows();C.scrollTop=y;};
C.addEventListener('click',()=>setTimeout(ui,0));C.addEventListener('change',()=>setTimeout(ui,0));
window.__lyPanel=X;
})();
