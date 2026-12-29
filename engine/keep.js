// Nothing a hero has earned may be lost. Everything the game writes down is kept twice on this computer, can be carried away as a Soul-Key, and goes to a cloud as well when the game has been given one.
import { CLOUD } from '../cloud/config.js';
export const SAVE_SCHEMA_VERSION = 1;
const PRE = 'wickwood-', STAY = ['resume', 'losses', 'dry', 'room', 'grade', 'schema', 'cloud'], CORE = ['gear', 'talents', 'hoard', 'bank', 'saga', 'soul', 'fires', 'route', 'deep', 'heights'], MARK = 'WICK1', IN = PRE + 'incoming', DB = 'wickwood-keep', ok = k => /^wickwood-[a-z0-9-]{1,24}$/.test(k) && !STAY.includes(k.slice(9)), parse = s => { try { return JSON.parse(s); } catch { return undefined; } };
/** One step for each version of the save, from the one before it. Nothing is ever thrown away here. */
const STEPS = { };
export const migrateSaveData = (d, from) => { for (let v = from; v < SAVE_SCHEMA_VERSION; v++) d = STEPS[v]?.(d) || d; return d; };
/* ---------- the second book ---------- */
const open = () => new Promise((yes, no) => { const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore('book'); q.onsuccess = () => yes(q.result); q.onerror = q.onblocked = () => no(q.error); });
const shelf = async (mode, fn) => { const db = await open(); try { return await new Promise((yes, no) => { const t = db.transaction('book', mode), r = fn(t.objectStore('book')); t.oncomplete = () => yes(r?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { db.close(); } };
const read = k => shelf('readonly', s => s.get(k)), write = (k, v) => shelf('readwrite', s => s.put(v, k));
export const snapshot = () => { const d = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (ok(k)) d[k.slice(9)] = localStorage.getItem(k); } } catch { } return d; };
/** What a save holds, in words a person can choose by. */
export const summary = d => { const t = parse(d.talents) || {}, g = parse(d.gear) || {}, h = parse(d.saga) || {}, n = [...Object.values(g.on || {}), ...(g.bag || [])].filter(Boolean).length; return { level: Math.max(1, Math.min(99, t.level | 0)), gold: Math.max(0, g.gold | 0), items: n, step: h.step | 0, hero: Math.max(0, Math.min(3, d.hero | 0)) }; };
/** Before anything else reads: take in what was carried here, and put back what this browser has mislaid or garbled. */
export async function rescue() {
  let took = 0; try {
    const d = parse(sessionStorage.getItem(IN)); if (d) { sessionStorage.removeItem(IN); lay(d); took = 1; }
    const old = await Promise.race([read('now'), new Promise(r => setTimeout(r, 450))]).catch(() => null); if (old?.d && !took) for (const k of CORE) { const kept = old.d[k], here = localStorage.getItem(PRE + k); if (typeof kept === 'string' && parse(kept) !== undefined && (here === null || parse(here) === undefined)) { localStorage.setItem(PRE + k, kept); took = 2; } }
    const v = +(localStorage.getItem(PRE + 'schema') || SAVE_SCHEMA_VERSION); if (v < SAVE_SCHEMA_VERSION) lay(migrateSaveData(snapshot(), v)); localStorage.setItem(PRE + 'schema', SAVE_SCHEMA_VERSION);
  } catch (e) { console.warn('keep', e); } return took;
}
const lay = d => { for (const k in snapshot()) if (!(k in d)) localStorage.removeItem(PRE + k); for (const k in d) if (ok(PRE + k) && typeof d[k] === 'string') localStorage.setItem(PRE + k, d[k]); };
/* ---------- the Soul-Key ---------- */
const crc = b => { let c = -1; for (const v of b) { c ^= v; for (let i = 0; i < 8; i++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); } return ((c ^ -1) >>> 0).toString(16).padStart(8, '0'); };
const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const flow = async (bytes, S, max = 4e6) => { const r = new Blob([bytes]).stream().pipeThrough(S).getReader(), L = []; let n = 0; for (; ;) { const { done, value } = await r.read(); if (done) break; if ((n += value.length) > max) { r.cancel(); throw Error('big'); } L.push(value); } const o = new Uint8Array(n); n = 0; for (const v of L) { o.set(v, n); n += v.length; } return o; };
export const toKey = async (d, at = Date.now()) => { const b = await flow(new TextEncoder().encode(JSON.stringify({ v: SAVE_SCHEMA_VERSION, at, d })), new CompressionStream('deflate-raw')); return `${MARK}-${b64(b)}.${crc(b)}`; };
export const fromKey = async s => {
  const m = /^WICK1-([\w-]+)\.([0-9a-f]{8})$/.exec(String(s || '').replace(/\s+/g, '')); if (!m) throw Error('This is not a Soul-Key. It begins with WICK1 and is one long line.'); let b, o; try { b = un64(m[1]); } catch { throw Error('Part of the key is missing.'); } if (crc(b) !== m[2]) throw Error('The key is damaged: a letter is missing or has changed. Copy it once more.');
  try { o = JSON.parse(new TextDecoder().decode(await flow(b, new DecompressionStream('deflate-raw')))); } catch { throw Error('The key could not be opened.'); } if (!o?.d || typeof o.d !== 'object' || !(o.v <= SAVE_SCHEMA_VERSION)) throw Error('This key was made by a newer version of the game. Reload the page and try again.');
  const d = {}; for (const k in o.d) if (ok(PRE + k) && typeof o.d[k] === 'string' && o.d[k].length < 4e5) d[k] = o.d[k]; if (!parse(d.talents) && !parse(d.gear)) throw Error('There is no hero in this key.'); return { at: +o.at || 0, d: migrateSaveData(d, o.v) };
};
/* ---------- the cloud: only a sealed letter leaves this computer ---------- */
const enc = new TextEncoder(), hex = b => [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join('');
const seal = async (name, pin) => { const k = await crypto.subtle.importKey('raw', enc.encode(`${name.trim().toLowerCase()}\n${pin}`), 'PBKDF2', false, ['deriveBits']), b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('wickwood soul'), iterations: 210000 }, k, 512); return { id: hex(b.slice(0, 32)), key: b64(new Uint8Array(b.slice(32))) }; };
const aes = k => crypto.subtle.importKey('raw', un64(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
export class Keeper {
  constructor(g) {
    this.g = g; this.was = ''; this.state = 'local'; this.at = 0; this.url = (window.WICKCLOUD || CLOUD).url; this.key = (window.WICKCLOUD || CLOUD).key; this.me = parse(localStorage.getItem(PRE + 'cloud')) || null; this.iv = setInterval(() => this.tick(), 10000);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.now(); }); addEventListener('pagehide', () => this.now()); if (this.me && this.cloudy) setTimeout(() => this.sync(), 6000);
  }
  get cloudy() { return !!(this.url && this.key); }
  tick() { if (!this.frozen && this.g.warm?.done) this.now(); }
  /** Copy the book if a word in it has changed. */
  async now(force) {
    if (this.frozen) return true; const d = snapshot(), s = JSON.stringify(d); if (s === this.was && !force) return true; const first = !this.was; this.was = s; this.at = Date.now(); try { const o = { v: SAVE_SCHEMA_VERSION, at: this.at, d }; await write('now', o); const day = await read('day'); if (!day || this.at - day.at > 864e5) await write('day', o); this.twice = true; } catch { this.twice = false; }
    if (this.me && this.cloudy && !first) { clearTimeout(this.tm); this.tm = setTimeout(() => this.push(), 4000); } this.on?.(); return this.twice;
  }
  async soulKey() { return toKey(snapshot()); }
  /** Lay another hero in the place of this one; the one who stood here is kept on the back page. */
  async become(d) { this.frozen = true; try { await write('before', { v: SAVE_SCHEMA_VERSION, at: Date.now(), d: snapshot() }); } catch { } sessionStorage.setItem(IN, JSON.stringify(d)); location.reload(); }
  before() { return read('before').catch(() => null); }
  /* ---------- up and down ---------- */
  async call(fn, body) { const r = await fetch(`${this.url.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: this.key, Authorization: `Bearer ${this.key}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) }); if (!r.ok) throw Error(r.status === 429 ? 'Too many tries. Wait a minute.' : 'The cloud did not answer.'); return r.status === 204 ? null : r.json(); }
  set(s) { this.state = s; this.on?.(); }
  async sign(name, pin) { this.set('busy'); try { const k = await seal(name, pin), far = await this.pull(k); this.me = { ...k, name: name.trim(), rev: far ? far.rev : 0 }; if (far) { this.far = far; this.set('choose'); return far; } this.set('new'); } catch (e) { this.me = null; this.why = e.message; this.set('error'); } }
  /** Nothing lay under that name and PIN: lay this hero there. */
  async begin() { this.note(); await this.push(true); }
  note() { try { localStorage.setItem(PRE + 'cloud', JSON.stringify(this.me)); } catch { } }
  out() { this.me = this.far = null; localStorage.removeItem(PRE + 'cloud'); this.set('local'); }
  async pull(k = this.me) { const r = await this.call('soul_get', { p_id: k.id }), o = Array.isArray(r) ? r[0] : r; if (!o?.data) return null; const raw = un64(o.data), b = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, await aes(k.key), raw.slice(12)), t = await fromKey(new TextDecoder().decode(b)); return { ...t, rev: +o.rev }; }
  async push(force) {
    if (!this.me || this.state === 'choose' || this.state === 'new' && !force || this.busy) return; this.busy = true; this.set('busy'); try {
      const iv = crypto.getRandomValues(new Uint8Array(12)), b = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(this.me.key), enc.encode(await this.soulKey()))), a = new Uint8Array(12 + b.length); a.set(iv); a.set(b, 12); const r = await this.call('soul_put', { p_id: this.me.id, p_rev: this.me.rev, p_data: b64(a) }), rev = +(Array.isArray(r) ? r[0] : r);
      if (rev > 0) { this.me.rev = rev; this.note(); this.when = Date.now(); this.set('synced'); } else { this.far = await this.pull(); this.set('choose'); } /* somebody has written there since: the player says which one goes on */
    } catch (e) { this.why = e.message; this.set('error'); } this.busy = false;
  }
  async sync() { try { const far = await this.pull(); if (far && far.rev > this.me.rev) { this.far = far; this.set('choose'); } else await this.push(); } catch (e) { this.why = e.message; this.set('error'); } }
  /** Which of the two goes on: the one in the cloud, or the one here. */
  async choose(far) { const f = this.far; if (!f) return; this.me.rev = f.rev; this.note(); this.far = null; if (far) return this.become(f.d); this.set('busy'); await this.push(true); }
}
