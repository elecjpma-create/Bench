'use strict';
/* 電腦版浮動面板（使用者 2026-12-30：圖層要「浮在畫面上」；接著「把性質跟檢查也做成浮在上面的」）
   右緣標籤：滑鼠停上去就滑出來，蓋在圖上（圖不會被擠窄）；移開自動收回。點標籤或圖釘＝釘住，再點一次放開；✕ 收起來。
   釘住的一次只有一個；釘住時滑到別的標籤，會先蓋在上面，移開就回到釘住的那個。左緣拖寬，各自記住。
   layers.js（圖層）、side.js（性質、檢查）用 __fly.make 建。在它們之前載入。 */
(()=>{
const{mk,LS}=window.__pc,D=document,ALL=[];
const PIN='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6l-1 6 3 3v2H7v-2l3-3-1-6zM12 15v6"/></svg>';
/** 釘住的那個佔多寬：右上的選取列、新版提醒讓開 */
const cover=()=>{const p=ALL.find(x=>x.on&&x.pin);D.documentElement.style.setProperty('--pcV',(p?p.w:0)+'px');};
/** o：key 存設定的名字、title、w 預設寬、min 最窄、autoPin 指令叫出來時就釘住、open 每次打開時呼叫 */
function make(o){
  const S=Object.assign({w:o.w,pin:false},LS.get(o.key,{})),save=()=>LS.set(o.key,S);
  const F=mk('div','','pc fly'),G=mk('div','','flyG',F),H=mk('div','','flyH',F),C=mk('div',o.id,'flyC',F);
  const T=mk('b','','',H),N=mk('span','','',H),bP=mk('button','','flyP',H),bX=mk('button','','flyX',H);T.textContent=o.title;bP.innerHTML=PIN;bP.title='釘住：滑鼠移開也不收';bX.textContent='✕';bX.title='收起來';
  let tab=null,on=false,tO=0,tC=0,seen=false;
  const busyIn=()=>{const a=D.activeElement;return a&&F.contains(a)&&/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)&&a.type!=='radio'&&a.type!=='checkbox'||!!D.querySelector('.sheet.show');};// 正在打字、選東西：先不收
  const paint=()=>{F.classList.toggle('show',on);F.classList.toggle('pinned',S.pin);F.style.width=S.w+'px';bP.classList.toggle('on',S.pin);if(tab){tab.classList.toggle('on',on);tab.classList.toggle('pin',on&&S.pin);}cover();if(o.state)o.state(on);};
  const X={S,save,C,N,F,get on(){return on;},get pin(){return S.pin;},get w(){return Math.min(S.w,innerWidth-160);},
    open(){clearTimeout(tC);if(on)return;for(const x of ALL)if(x!==X&&x.on&&!x.pin)x.close();on=true;seen=false;paint();if(o.open)o.open();},
    close(){clearTimeout(tO);clearTimeout(tC);if(!on)return;const a=D.activeElement;if(a&&F.contains(a))a.blur();on=false;S.pin=false;save();paint();},
    setPin(v){if(v)for(const x of ALL)if(x!==X&&x.pin)x.close();S.pin=v;save();paint();},
    /** 指令、選單叫出來的 */
    show(){if(on){if(o.open)o.open();}else X.open();if(o.autoPin&&!S.pin)X.setPin(true);},
    later(){clearTimeout(tC);if(!S.pin)tC=setTimeout(()=>{if(on&&!S.pin&&!busyIn()&&!F.matches(':hover')&&!(tab&&tab.matches(':hover')))X.close();},350);},
    init(b){tab=b;b.addEventListener('pointerenter',e=>{if(e.buttons)return;clearTimeout(tC);clearTimeout(tO);tO=setTimeout(X.open,120);});b.addEventListener('pointerleave',()=>{clearTimeout(tO);X.later();});
      b.onclick=()=>{b.blur();clearTimeout(tO);if(!on){X.open();X.setPin(true);}else X.setPin(!S.pin);if(!S.pin)X.later();};
      if(S.pin)X.open();paint();}};
  F.addEventListener('pointerenter',()=>{seen=true;clearTimeout(tC);});F.addEventListener('pointerleave',e=>{if(!e.buttons)X.later();});
  F.addEventListener('focusout',()=>{if(seen)X.later();});F.addEventListener('change',e=>{if(e.target.tagName==='SELECT')e.target.blur();});// 選完、打完，滑鼠已經不在上面就收
  bP.onclick=()=>{bP.blur();X.setPin(!S.pin);};bX.onclick=()=>X.close();
  G.onpointerdown=e=>{e.preventDefault();G.setPointerCapture(e.pointerId);const x0=e.clientX,w0=S.w;G.onpointermove=v=>{S.w=Math.max(o.min,Math.min(innerWidth-160,w0+x0-v.clientX));F.style.width=S.w+'px';cover();};G.onpointerup=()=>{G.onpointermove=G.onpointerup=null;save();};};
  ALL.push(X);return X;}
addEventListener('pointerdown',e=>{for(const X of ALL)if(X.on&&!X.pin&&!X.F.contains(e.target)&&!e.target.closest('#pcRk,.sheet'))X.close();},true);// 點圖上別的地方＝收
window.__fly={make,
  /** Esc：有沒釘住的就收掉（pc.js 的 esc 呼叫） */
  esc(){const x=ALL.find(x=>x.on&&!x.pin);if(x)x.close();return!!x;},
  /** 圖看得到的寬：扣掉蓋在上面的面板，跳到某一點時放在看得到的中間 */
  visW(){const w=W-Math.max(0,...ALL.filter(x=>x.on).map(x=>x.w));return w>260?w:W;}};
})();
