'use strict';
/* ---------- 網頁版、電腦版：有新版的提醒（使用者 2026-12-30；App 不用，走原本的自動更新） ----------
 * Bench 根目錄的 ver.json＝{ver, news:{版本:[改了什麼]}}，publish_www.py 寫的。開啟時、切回來時、開著每小時查一次；
 * 有新版只在角落留一條，不擋畫面、不自動重新整理（大圖要重載、復原紀錄會不見）。按「更新」：先確定畫的都存進去才重新載入。
 * 查不到（沒網路）就安靜跳過。同一版按過 × 就不再提醒。 */
(()=>{
  if(NATIVE)return;const s=document.querySelector('script[src*="js/app.js"]'),me=((s&&s.getAttribute('src')||'').match(/\?v=(\d+(?:\.\d+)+)$/)||[])[1];if(!me)return;// 沒發佈過的（測試）沒有版本號
  const LS={get:k=>{try{return localStorage.getItem(k);}catch(_){return null;}},set:(k,v)=>{try{localStorage.setItem(k,v);}catch(_){}}};
  const cmp=(a,b)=>{const x=String(a).split('.').map(Number),y=String(b).split('.').map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d;}return 0;};
  const box=document.createElement('div');box.id='updBar';document.body.appendChild(box);
  box.addEventListener('pointerdown',e=>e.stopPropagation());box.addEventListener('mousedown',e=>e.preventDefault());// 不搶鍵盤（電腦版直接打指令）
  const show=(txt,btns)=>{box.textContent='';const t=document.createElement('div');t.className='t';t.textContent=txt;box.appendChild(t);
    for(const[n,f,c]of btns){const b=document.createElement('button');b.type='button';b.textContent=n;if(c)b.className=c;b.onclick=()=>{b.blur();f(b);};box.appendChild(b);}box.style.display='flex';};
  const hide=()=>{box.style.display='none';};
  const get=async()=>{const r=await fetch('ver.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw new Error(r.status);const o=await r.json();if(!/^\d+(\.\d+)+$/.test(o.ver||''))throw new Error('ver');return o;};
  let last=0,running=false,busyUp=false,offered='';
  async function check(force){const n=Date.now();if(running||busyUp||!force&&n-last<600000)return;running=true;last=n;
    try{const o=await get();if(cmp(o.ver,me)>0&&LS.get('cadpyard.updSkip')!==o.ver&&offered!==o.ver){offered=o.ver;show(`有新版 ${o.ver}`,[['更新',()=>go(o.ver),'ok'],['×',()=>{LS.set('cadpyard.updSkip',o.ver);hide();},'x']]);}}
    catch(_){}finally{running=false;}}
  async function go(ver){if(busyUp)return;if(cmd){toast('先結束目前的指令再更新',2500);return;}busyUp=true;const again=m=>{busyUp=false;show(m,[['再試一次',()=>go(ver),'ok'],['×',hide,'x']]);};
    show('存檔中…',[]);
    try{saveOut();await Promise.race([DS.flush(),new Promise((_,j)=>setTimeout(()=>j(new Error('逾時')),15000))]);if(DS.info().pending||$('saveBar').style.display==='block')throw new Error('還有沒存好的');}
    catch(_){again('你畫的還沒存好，先不更新');return;}
    // 網站剛換版時，這裡可能還拿到舊的網頁：確定拿到新的才重新載入（順便把瀏覽器留著的舊網頁換掉）
    show('更新中…',[]);let ok=false;try{const r=await fetch(location.pathname+location.search,{cache:'reload'});const h=r.ok?await r.text():'',v=(h.match(/js\/app\.js\?v=(\d+(?:\.\d+)+)"/)||[])[1];ok=!!v&&cmp(v,me)>0;}catch(_){}
    if(!ok){again('新版還沒送到，過幾分鐘再試');return;}
    if(cmd){again('先結束目前的指令再更新');return;}
    location.reload();}
  /** 更新完第一次開：這幾版改了什麼（最多 4 行），點「知道了」才收 */
  async function news(){const was=LS.get('cadpyard.ver'),old=was||(LS.get('simplecad.lastKey')?'0.0':'');if(was===me)return;if(!old||cmp(me,old)<=0){LS.set('cadpyard.ver',me);return;}
    let o;try{o=await get();}catch(_){return;}LS.set('cadpyard.ver',me);
    const N=o.news||{},V=Object.keys(N).filter(v=>cmp(v,old)>0&&cmp(v,me)<=0).sort((a,b)=>cmp(b,a)),L=[];for(const v of was?V:V.slice(0,1))for(const t of N[v])if(L.length<4)L.push('・'+t);
    if(L.length&&!offered)show(`已更新到 ${me}\n${L.join('\n')}`,[['知道了',hide,'ok']]);}
  setTimeout(async()=>{await news();check(true);},4000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')check();});addEventListener('focus',()=>check());
  setInterval(()=>check(true),3600000);
  window.__upd={check,me};
})();
