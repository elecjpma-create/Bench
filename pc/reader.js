/* 電腦版的背景讀圖（2026-12-29：大圖解析二十秒，在主畫面做會跳「網頁無回應」）。
   解析 → 分批交給畫面 → 再把解好的結果存進 IndexedDB，同一個檔下次直接讀，不用重解。
   存的時候最後才寫 m（目錄），中途斷掉就等於沒存，不會讀到半份。 */
import { readCad } from '../dwg.js';
const S = 20000, KEEP = 10;
const open = () => new Promise((s, f) => { const q = indexedDB.open('cadpyard-pc-cache', 1); q.onupgradeneeded = () => { q.result.createObjectStore('m'); q.result.createObjectStore('c'); }; q.onsuccess = () => s(q.result); q.onerror = () => f(q.error); });
const tx = (d, st, mode, f) => new Promise((s, r) => { const t = d.transaction(st, mode); const q = f(t); t.oncomplete = () => s(q && q.result); t.onabort = t.onerror = () => r(t.error); });
async function drop(d, k, n) { await tx(d, ['m'], 'readwrite', t => t.objectStore('m').delete(k)); await tx(d, ['c'], 'readwrite', t => t.objectStore('c').delete(IDBKeyRange.bound(k + '#', k + '#\uffff'))); }
async function store(key, parser, name, r) {
  const d = await open();
  try {
    const all = await tx(d, ['m'], 'readonly', t => t.objectStore('m').getAll());
    for (const x of all) if (x.parser !== parser) await drop(d, x.key);// 解析器改過，舊的不能用
    const has = new Set(all.map(x => x.key)), ks = await tx(d, ['c'], 'readonly', t => t.objectStore('c').getAllKeys());// 以前存到一半關掉留下的
    for (const k of new Set(ks.map(k => k.slice(0, k.lastIndexOf('#'))))) if (!has.has(k)) await drop(d, k);
    const live = all.filter(x => x.parser === parser && x.key !== key).sort((a, b) => b.t - a.t);
    for (const x of live.slice(KEEP - 1)) await drop(d, x.key);
    const e = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null;
    if (e && e.quota && (e.usage || 0) + r.ents.length * 120 > e.quota * .4) return '空間不夠，沒有存';// 不能擠到使用者畫的東西
    await drop(d, key);
    let i = 0;
    for (; i * S < r.ents.length; i++) { const a = r.ents.slice(i * S, i * S + S), k = key + '#' + String(i).padStart(5, '0'); await tx(d, ['c'], 'readwrite', t => { t.objectStore('c').put(a, k); }); }
    const { ents, ...o } = r;
    await tx(d, ['m'], 'readwrite', t => { t.objectStore('m').put({ key, parser, name, n: ents.length, chunks: i, r: o, t: Date.now() }, key); });
    return 'ok';
  } finally { d.close(); }
}
onmessage = async e => {
  const { buf, ext, key, parser, name } = e.data;
  let r;
  try { r = await readCad(buf, ext); } catch (x) { postMessage({ err: String(x && x.message || x) }); return; }
  for (let i = 0; i < r.ents.length; i += S) postMessage({ c: r.ents.slice(i, i + S) });
  const { ents, ...o } = r;
  postMessage({ done: 1, r: o, n: ents.length });
  let m = '';
  if (key && ents.length > 5000) try { m = await store(key, parser, name, r); } catch (x) { m = String(x && x.message || x); }
  postMessage({ stored: m });
};
