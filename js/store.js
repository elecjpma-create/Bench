'use strict';
/* ==================== 使用者資料的儲存（2026-12-25） ====================
   以前全部放 localStorage：所有圖共用約 5MB、存滿時勾選沒有警告、JSON 壞掉會變空白而且下次存檔把原本的蓋掉。
   現在放 IndexedDB「cadpyard-data」。規則（改這個檔以前先看）：
   1. 存失敗一定要讓使用者知道：DS.onAlarm 會一直掛著，直到真的存成功。
   2. 讀不出來絕對不能蓋掉原始資料：鎖住這把鑰匙（lock），原始內容收進 bak（keep:1，不會被清掉）、讀回來比對過才解鎖。
   3. 沒讀過的鑰匙不准寫。
   4. 舊的 localStorage 資料只複製、不刪：legacy 存一份原始字串，讀回來逐字比對才算搬好。
      只有設定存不下（5MB 滿了）時，才會刪掉「已經再比對過一次」的舊資料騰空間。
   5. 用獨立的資料庫，不動原本的「simplecad」（shx、最近的檔案）：退回舊版網頁程式時它照樣開得起來。
   鑰匙：draw:圖、tick:圖、ok:檔名、qd:圖（分幅完成）、clip。值一律是 JSON 字串。 */
const DS=(()=>{
  const NAME='cadpyard-data',FLAG='cadpyard.idb',JR='cadpyard.jr',BAK_MAX=8,TIMEOUT=15000;
  const LSMAP=[['simplecad.draw:','draw:'],['simplecad.tick:','tick:'],['markOk:','ok:'],['simplecad.qd:','qd:']];
  const toKey=l=>{if(l==='simplecad.clip')return'clip';for(const[a,b]of LSMAP)if(l.startsWith(a))return b+l.slice(a.length);return null;};
  const toLs=k=>{if(k==='clip')return'simplecad.clip';for(const[a,b]of LSMAP)if(k.startsWith(b))return a+k.slice(b.length);return null;};
  let db=null,mode='init';// init 還沒好／idb 正常／ls 沒搬成、照舊用 localStorage／dead 資料在 IndexedDB 但打不開（一律不准寫）
  const cache=new Map();// k → {v:字串或 null, seq, last:上次送出去的字串, fresh:讀進來後還沒寫過}
  const idx=new Map();// k → {n,t,len}（清單用）
  const pend=new Map();// k → {v,n}：還沒存進去的最新內容
  const locks=new Map();// k → 原因
  const alarms=new Map();// 名目 → 訊息
  let pumping=null,retryT=0,lastSave=0;
  const api={onAlarm:()=>{}};
  const alarm=(id,msg)=>{if(msg==null){if(!alarms.delete(id))return;}else{if(alarms.get(id)===msg)return;alarms.set(id,msg);}try{api.onAlarm(alarms);}catch(_){}};
  const what=k=>k.startsWith('draw:')?'你畫的東西':k.startsWith('tick:')?'勾選確認':k.startsWith('ok:')?'區域檢查的確認':k.startsWith('qd:')?'分幅完成':'剪貼簿';
  const errTxt=e=>{const n=e&&(e.name||'');return n==='QuotaExceededError'?'手機空間不夠':(e&&(e.message||n))||'不明原因';};
  /** 幾個物件；讀不出來＝null。備份的 n 一律現算，不能抄記錄裡的（壞掉的內容會被當成可以還原） */
  const count=v=>{try{const a=JSON.parse(v);return Array.isArray(a)?a.length:a&&typeof a==='object'?1:null;}catch(_){return null;}};

  function open(){return new Promise((res,rej)=>{let r;const to=setTimeout(()=>rej(new Error('資料庫沒有回應')),TIMEOUT);
    try{r=indexedDB.open(NAME,1);}catch(e){clearTimeout(to);rej(e);return;}
    r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('kv');const b=d.createObjectStore('bak',{autoIncrement:true});b.createIndex('k','k');d.createObjectStore('legacy');};
    r.onsuccess=()=>{clearTimeout(to);const d=r.result;d.onversionchange=()=>d.close();d.onclose=()=>{if(db===d)db=null;};res(d);};
    r.onerror=()=>{clearTimeout(to);rej(r.error);};r.onblocked=()=>{};});}
  /** 一次交易；fn 裡用 callback 接著做，交易真的寫完（oncomplete）才算數 */
  async function tx(stores,write,fn){if(!db)db=await open();
    const go=()=>new Promise((res,rej)=>{let t,out;const to=setTimeout(()=>{rej(new Error('存取逾時'));try{t.abort();}catch(_){}},TIMEOUT);
      try{t=db.transaction(stores,write?'readwrite':'readonly',write?{durability:'strict'}:undefined);}catch(e){clearTimeout(to);rej(e);return;}
      t.oncomplete=()=>{clearTimeout(to);res(out);};t.onabort=()=>{clearTimeout(to);rej(t.error||new Error('寫入被中止'));};t.onerror=()=>{};
      try{fn(t,v=>out=v);}catch(e){try{t.abort();}catch(_){}clearTimeout(to);rej(e);}});
    try{return await go();}catch(e){if(e&&e.name==='InvalidStateError'){db=await open();return go();}throw e;}}
  const getOne=(s,k)=>tx([s],false,(t,ok)=>{const q=t.objectStore(s).get(k);q.onsuccess=()=>ok(q.result);});

  /* ---- 舊資料搬家 ---- */
  async function migrate(){const L=[];for(let i=0;i<localStorage.length;i++){const l=localStorage.key(i),k=toKey(l);if(k)L.push([l,k]);}
    const clash=[];let moved=0;
    for(const[l,k]of L){const raw=localStorage.getItem(l);if(raw==null)continue;
      const old=await getOne('legacy',l);if(old&&old.v===raw)continue;// 搬過了，也沒再變
      const rec=await tx(['legacy','kv','bak'],true,(t,ok)=>{const kv=t.objectStore('kv'),q=kv.get(k);
        q.onsuccess=()=>{const cur=q.result,now=Date.now();let how='new';
          if(cur&&cur.v!==raw){if(old&&cur.v===old.v)how='adopt';/* 搬完之後新版沒改過，是退回舊版時改的：用舊版寫的 */
            else{how='clash';t.objectStore('bak').add({k,t:now,why:'退回舊版時存的',v:raw,n:count(raw),keep:1});}}
          if(how!=='clash')kv.put({v:raw,seq:((cur&&cur.seq)||0)+1,t:now,n:count(raw)},k);
          t.objectStore('legacy').put({v:raw,t:now},l);ok(how);};});
      const a=await getOne('legacy',l);if(!a||a.v!==raw)throw new Error('搬移後讀回來不一樣');
      if(rec!=='clash'){const b=await getOne('kv',k);if(!b||b.v!==raw)throw new Error('搬移後讀回來不一樣');moved++;}else clash.push(k);}
    return{moved,clash};}
  /* ---- 關掉前來不及存完的（App 被重開、頁面重載）：先寫一份在 localStorage，下次開起來補進去 ---- */
  async function replay(){let J=null;try{J=JSON.parse(localStorage.getItem(JR)||'null');}catch(_){}
    if(!Array.isArray(J)){return 0;}let n=0;
    for(const j of J){if(!j||typeof j.v!=='string')continue;
      await tx(['kv','bak'],true,t=>{const kv=t.objectStore('kv'),q=kv.get(j.k);q.onsuccess=()=>{const c=q.result;
        if(c&&(c.v===j.v||c.seq>=j.seq))return;if(c)t.objectStore('bak').add({k:j.k,t:Date.now(),why:'補存前',v:c.v,n:count(c.v)});kv.put({v:j.v,seq:j.seq,t:j.t,n:count(j.v)},j.k);n++;};});}
    try{localStorage.removeItem(JR);}catch(_){}return n;}
  async function index(){const R=await tx(['kv'],false,(t,ok)=>{const o=[],q=t.objectStore('kv').openCursor();q.onsuccess=()=>{const c=q.result;if(!c){ok(o);return;}o.push([c.key,{n:c.value.n,t:c.value.t,len:c.value.v.length}]);c.continue();};});
    idx.clear();for(const[k,m]of R)idx.set(k,m);}
  function indexLs(){idx.clear();for(let i=0;i<localStorage.length;i++){const l=localStorage.key(i),k=toKey(l);if(k){const v=localStorage.getItem(l);idx.set(k,{n:count(v),t:0,len:v.length});}}}
  let initP=null;
  function init(){return initP||(initP=(async()=>{let out={};const was=localStorage.getItem(FLAG)==='1';
    try{db=await open();out=await migrate();out.replayed=await replay();await index();mode='idb';await lsSet(FLAG,'1');
      try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{});}catch(_){}}
    catch(e){console.error('DS',e);out.err=errTxt(e);
      if(was){mode='dead';alarm('db',`存放你畫的東西的資料庫打不開（${out.err}）。原本的資料沒有動，但現在畫的存不進去：請先關掉 App 重開。`);}
      else{mode='ls';indexLs();}// 還沒搬過：照舊用 localStorage，舊資料都還在原位
    }
    out.mode=mode;return out;})());}

  /* ---- 讀 ---- */
  async function load(keys){await init();
    for(const k of keys){if(pend.has(k)){try{await flush();}catch(_){}}
      const p=pend.get(k);if(p){const c=cache.get(k);if(c)c.v=p.v;continue;}// 還沒存進去的，記憶體裡的才是最新的
      if(mode==='idb'){let r;try{r=await getOne('kv',k);}catch(e){locks.set(k,'read');cache.set(k,{v:null,seq:0,err:errTxt(e)});alarm('read:'+k,`${what(k)}讀不出來（${errTxt(e)}）。原始資料沒有動，現在先不能存：請關掉 App 重開。`);continue;}
        if(locks.get(k)==='read'){locks.delete(k);alarm('read:'+k,null);}
        cache.set(k,{v:r?r.v:null,seq:r?r.seq:0,last:r?r.v:null,fresh:true});}
      else if(mode==='ls'){const v=localStorage.getItem(toLs(k));cache.set(k,{v,seq:0,last:v,fresh:true});}
      else{locks.set(k,'dead');cache.set(k,{v:null,seq:0});}}}
  /** 讀過的內容（字串；沒有資料＝null；沒讀過＝undefined） */
  const get=k=>{const p=pend.get(k);if(p)return p.v;const c=cache.get(k);return c?c.v:undefined;};

  /* ---- 寫 ---- */
  function set(k,v,n){const c=cache.get(k);if(!c){alarm('w:'+k,`${what(k)}還沒讀進來，先不能存`);return false;}
    if(locks.has(k)){if(!alarms.has('read:'+k)&&!alarms.has('db'))alarm('w:'+k,`${what(k)}現在不能存（原始資料讀不出來，怕蓋掉）。請先匯出 DXF，再關掉 App 重開。`);return false;}
    if(c.v===v&&!pend.has(k))return true;
    c.v=v;pend.set(k,{v,n:n==null?count(v):n});
    if(mode==='ls'){try{localStorage.setItem(toLs(k),v);pend.delete(k);c.last=v;idx.set(k,{n:n==null?count(v):n,t:Date.now(),len:v.length});lastSave=Date.now();alarm('w:'+k,null);return true;}
      catch(e){alarm('w:'+k,`${what(k)}沒有存進去（${errTxt(e)}）。現在關掉 App 就會不見，請先匯出。`);return false;}}
    pump();return true;}
  async function writeOne(k,p){const c=cache.get(k);
    const seq=await tx(['kv','bak'],true,(t,ok)=>{const kv=t.objectStore('kv'),bk=t.objectStore('bak'),q=kv.get(k);
      q.onsuccess=()=>{const cur=q.result,s=((cur&&cur.seq)||0)+1,now=Date.now();
        const other=cur&&cur.seq!==c.seq&&cur.v!==c.last&&cur.v!==c.sent;
        if(cur&&cur.v!==p.v&&(other||c.fresh||(cur.n>0&&p.n===0)))bk.add({k,t:now,why:other?'另一個視窗存的':c.fresh?'開圖時的樣子':'清空之前',v:cur.v,n:count(cur.v)});
        c.sent=p.v;kv.put({v:p.v,seq:s,t:now,n:p.n},k);
        const L=[],cu=bk.index('k').openCursor(IDBKeyRange.only(k));cu.onsuccess=()=>{const x=cu.result;if(x){if(!x.value.keep)L.push(x.primaryKey);x.continue();return;}
          for(const pk of L.slice(0,Math.max(0,L.length-BAK_MAX)))bk.delete(pk);ok(s);try{t.commit&&t.commit();}catch(_){}};};});
    c.seq=seq;c.last=p.v;c.fresh=false;idx.set(k,{n:p.n,t:Date.now(),len:p.v.length});lastSave=Date.now();}
  function pump(){if(pumping)return pumping;clearTimeout(retryT);
    pumping=(async()=>{let bad=null;const tried=new Set();
      for(;;){let k=null;for(const x of pend.keys())if(!tried.has(x)){k=x;break;}if(k==null)break;const p=pend.get(k);
        try{await writeOne(k,p);if(pend.get(k)===p)pend.delete(k);alarm('w:'+k,null);}
        catch(e){tried.add(k);bad=e;alarm('w:'+k,`${what(k)}沒有存進去（${errTxt(e)}）。現在關掉 App 就會不見，會一直自動重試；不放心請先匯出。`);}}
      if(!pend.size)try{localStorage.removeItem(JR);}catch(_){}
      pumping=null;if(bad){retryT=setTimeout(pump,5000);throw bad;}})();
    pumping.catch(()=>{});return pumping;}
  async function flush(){while(pumping||pend.size){await pump();}}
  /** 要被關掉了：沒存完的先同步寫一份在 localStorage，下次開起來補 */
  function panic(){if(mode!=='idb'||!pend.size)return;const J=[];for(const[k,p]of pend){const c=cache.get(k);J.push({k,v:p.v,seq:((c&&c.seq)||0)+1,t:Date.now()});}try{localStorage.setItem(JR,JSON.stringify(J));}catch(_){}pump();}

  /** localStorage 的小東西（設定、清單）：存不下時，騰出已經搬好、再比對過一次的舊資料，還是不行就警告 */
  let lsChain=Promise.resolve();
  function lsSet(l,v,name){try{localStorage.setItem(l,v);if(name)alarm('ls:'+name,null);return Promise.resolve(true);}catch(_){}
    lsChain=lsChain.then(async()=>{const tryIt=()=>{try{localStorage.setItem(l,v);if(name)alarm('ls:'+name,null);return true;}catch(_){return false;}};
      if(tryIt())return true;
      if(mode==='idb'||mode==='init'){const L=[];for(let i=0;i<localStorage.length;i++){const x=localStorage.key(i);if(toKey(x))L.push([x,localStorage.getItem(x)]);}
        L.sort((a,b)=>b[1].length-a[1].length);
        for(const[x,raw]of L){let g=null;try{g=await getOne('legacy',x);}catch(_){break;}
          if(!g||g.v!==raw||localStorage.getItem(x)!==raw)continue;localStorage.removeItem(x);if(tryIt())return true;}}
      if(name)alarm('ls:'+name,`${name}沒有存進去（手機空間不夠）`);return false;});return lsChain;}

  /* ---- 讀不出來的（JSON 壞掉）：原始內容收好、比對過才解鎖；回傳最近一份讀得出來的自動備份 ---- */
  async function quarantine(k){locks.set(k,'bad');const raw=cache.get(k)&&cache.get(k).v;
    if(mode==='idb'){const id=await tx(['bak'],true,(t,ok)=>{const s=t.objectStore('bak'),q=s.index('k').getAll(IDBKeyRange.only(k));
        q.onsuccess=()=>{const h=q.result.find(b=>b.keep&&b.v===raw);if(h){ok(null);return;}const a=s.add({k,t:Date.now(),why:'讀不出來的原始資料',v:raw,n:null,keep:1});a.onsuccess=()=>ok(a.result);};});
      if(id!=null){const b=await getOne('bak',id);if(!b||b.v!==raw)throw new Error('原始資料沒有收好');}
      const B=(await backups(k)).filter(b=>count(b.v)>0);locks.delete(k);return B[0]||null;}
    if(mode==='ls'){const l=toLs(k)+'#壞掉的'+Date.now();localStorage.setItem(l,raw);if(localStorage.getItem(l)!==raw)throw new Error('原始資料沒有收好');locks.delete(k);return null;}
    throw new Error('資料庫打不開');}
  async function backups(k){if(mode!=='idb')return[];const B=await tx(['bak'],false,(t,ok)=>{const o=[],q=t.objectStore('bak').index('k').openCursor(IDBKeyRange.only(k));q.onsuccess=()=>{const c=q.result;if(!c){ok(o);return;}o.push(Object.assign({id:c.primaryKey},c.value));c.continue();};});return B.sort((a,b)=>b.t-a.t||b.id-a.id);}
  /** 把現在存著的留一份備份（還原、匯入以前） */
  async function keepNow(k,why){if(mode!=='idb')return;await flush();const c=await getOne('kv',k);if(c)await tx(['bak'],true,t=>{t.objectStore('bak').add({k,t:Date.now(),why,v:c.v,n:count(c.v)});});}
  /** 刪除：先留備份再刪 */
  async function remove(k){pend.delete(k);cache.delete(k);
    if(mode==='idb'){try{await pumping;}catch(_){}await tx(['kv','bak'],true,t=>{const kv=t.objectStore('kv'),q=kv.get(k);q.onsuccess=()=>{const c=q.result;if(!c)return;if(c.n!==0)t.objectStore('bak').add({k,t:Date.now(),why:'刪除之前',v:c.v,n:count(c.v)});kv.delete(k);};});}
    else if(mode==='ls')localStorage.removeItem(toLs(k));idx.delete(k);}
  /** 全部拿出來（匯出備份檔） */
  async function dump(){try{await flush();}catch(_){}const o={};
    if(mode==='idb'){const R=await tx(['kv'],false,(t,ok)=>{const a=[],q=t.objectStore('kv').openCursor();q.onsuccess=()=>{const c=q.result;if(!c){ok(a);return;}a.push([c.key,c.value]);c.continue();};});for(const[k,r]of R)o[k]={v:r.v,t:r.t};}
    else if(mode==='ls')for(const k of idx.keys()){const v=localStorage.getItem(toLs(k));if(v!=null)o[k]={v,t:0};}
    for(const[k,p]of pend)o[k]={v:p.v,t:Date.now()};delete o.clip;return o;}
  return Object.assign(api,{init,load,get,set,flush,panic,lsSet,quarantine,backups,keepNow,remove,dump,
    meta:k=>idx.get(k)||null,keys:p=>[...idx.keys()].filter(k=>k.startsWith(p)),locked:k=>locks.has(k),lock:(k,w)=>locks.set(k,w||'bad'),
    info:()=>({mode,last:lastSave,pending:pend.size,bytes:[...idx.values()].reduce((s,m)=>s+m.len,0),draws:[...idx].filter(([k,m])=>k.startsWith('draw:')&&m.n>0).length}),retry:()=>pump()});
})();
