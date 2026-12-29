// What was worked out once is kept in the browser: shapes, their shading and the foes' baked movements. A second visit reads them back instead of carving them again.
// Everything is kept under a mark of the code that made it. When that code changes, the old store is thrown away and filled anew; without a store the game simply does the work.
const NAME = 'wicked-adventure', got = new Map(), fresh = new Map(), MAKERS = /\/(world|characters)\/[^/]+\.js|\/engine\/util\.js|\/game-[^/]+\.js/; let mark = null, db = null, ready = null;
const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const late = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms, null))]);
const weigh = v => ArrayBuffer.isView(v) ? v.byteLength : v && typeof v === 'object' ? Object.values(v).reduce((a, q) => a + weigh(q), 0) : 8;
const BUILT = typeof BUILD === 'undefined' ? null : BUILD;
/** A digest of every file that shapes something. They have just been loaded, so they come from the browser's own cache. */
async function digest() {
  if (BUILT) return BUILT; /* the build has already worked it out */
  const urls = [...new Set(performance.getEntriesByType('resource').map(r => r.name).filter(u => u.startsWith(location.origin) && MAKERS.test(u)))].sort(); if (!urls.length) return null;
  const texts = await Promise.all(urls.map(u => fetch(u, { cache: 'force-cache' }).then(r => r.ok ? r.text() : Promise.reject(new Error(u))))), d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texts.map(t => t.length).join() + texts.join('\n'))); return [...new Uint8Array(d)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
}
async function open() {
  try {
    if (!globalThis.indexedDB || !globalThis.crypto?.subtle) return; const q = indexedDB.open(NAME, 1); q.onupgradeneeded = () => { q.result.createObjectStore('meta'); q.result.createObjectStore('made'); };
    const [m, d] = await Promise.all([digest(), ask(q)]); if (!m) return; const t = d.transaction(['meta', 'made']), old = await ask(t.objectStore('meta').get('mark')); if (old === m) { const s = t.objectStore('made'), [k, v] = await Promise.all([ask(s.getAllKeys()), ask(s.getAll())]); k.forEach((n, i) => got.set(n, v[i])); } mark = m; db = d; d.onversionchange = () => { d.close(); db = null; };
  } catch (e) { console.info('Nothing kept from last time:', e?.message || e); }
}
export const Bank = {
  /** Begin reading; the start waits for it at most a few seconds. */
  load() { return ready ||= late(open(), 6000); },
  /** What `make` gives (plain objects, numbers and typed arrays), from the store if it is there. Handed out once: whoever takes it may change it. */
  keep(name, make) { if (got.has(name)) { const v = got.get(name); got.delete(name); return v; } const v = make(); if (db) fresh.set(name, structuredClone(v)); return v; },
  has: name => got.has(name),
  /** Was everything there? Only true once something has been read. */
  get full() { return !!db && got.size > 60; },
  /** Put away whatever was new, a few megabytes at a time. Every piece stands on its own, so a visit cut short keeps what it had time for. */
  async save(pause) {
    got.clear(); if (!db || !fresh.size) return; const all = [...fresh]; fresh.clear();
    try { { const t = db.transaction(['meta', 'made'], 'readwrite'), old = await ask(t.objectStore('meta').get('mark')); if (old !== mark) { t.objectStore('made').clear(); t.objectStore('meta').put(mark, 'mark'); } } while (all.length) { await pause?.(); const s = db.transaction('made', 'readwrite').objectStore('made'); let b = 0, last; while (all.length && b < 8e6) { const [n, v] = all.shift(); last = s.put(v, n); b += weigh(v); } await ask(last); } } catch (e) { console.info('Could not keep it for next time:', e?.message || e); db = null; }
  }
};
