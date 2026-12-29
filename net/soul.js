// Friends: a name and four numbers, and a thin thread from computer to computer. No server knows who knows whom; two who are awake at the same time simply find each other.
import { gift } from '../combat/loot.js';
import { CLASSES } from '../combat/classes.js';
const KEY = 'wickwood-soul', PRE = 'wickwood-soul-', BEAT = 10000, LOST = 26000, ABC = 'abcdefghjkmnpqrstuvwxyz23456789', word = n => { const r = new Uint8Array(n); crypto.getRandomValues(r); return [...r].map(v => ABC[v % ABC.length]).join(''); };
export const soulOf = s => { const m = /^\s*([A-Za-z][A-Za-z0-9]{2,13})\s*#\s*(\d{4})\s*$/.exec(String(s || '')); return m ? `${m[1]}#${m[2]}` : ''; };
export const nameOk = s => /^[A-Za-z][A-Za-z0-9]{2,13}$/.test(s);
const idOf = w => PRE + w.toLowerCase().replace('#', '-'), low = s => s.toLowerCase(), text = (s, n = 60) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, n), int = (v, a, b) => { v = v | 0; return v < a ? a : v > b ? b : v; }, hash = async s => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join(''); };
const read = d => { try { const m = typeof d === 'string' && d.length < 20000 ? JSON.parse(d) : null; return m && typeof m.t === 'string' ? m : null; } catch { return null; } };
export class Soul {
  /** on: { change(), say(kind, who, text), invite(f, m), gift(f, it), ask(r) } */
  constructor(g, on) {
    this.g = g; this.on = on; this.name = this.tag = ''; this.friends = []; this.asks = []; this.recent = []; this.quiet = false; this.live = new Map(); this.phase = 'off'; this.held = new Map(); this.load(); this.iv = setInterval(() => this.beat(), BEAT / 2);
    addEventListener('pagehide', () => { for (const f of this.friends) this.tell(f, { t: 'bye' }); try { this.peer?.destroy(); } catch { } });
  }
  get who() { return this.name ? `${this.name}#${this.tag}` : ''; }
  load() { try { const d = JSON.parse(localStorage.getItem(KEY)) || {}; if (nameOk(d.name) && /^\d{4}$/.test(d.tag)) { this.name = d.name; this.tag = d.tag; } this.quiet = !!d.quiet; const L = q => (Array.isArray(q) ? q : []).filter(f => soulOf(f?.who)); this.friends = L(d.friends).slice(0, 100).map(f => ({ who: soulOf(f.who), key: String(f.key || ''), ok: !!f.ok, seen: +f.seen || 0, last: this.clean(f.last) })); this.recent = L(d.recent).slice(0, 12).map(f => ({ who: soulOf(f.who), at: +f.at || 0 })); } catch { } }
  save() { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, name: this.name, tag: this.tag, quiet: this.quiet, friends: this.friends.map(({ who, key, ok, seen, last }) => ({ who, key, ok, seen, last })), recent: this.recent })); } catch { } }
  clean(p) { return p && typeof p === 'object' ? { hero: int(p.hero, 0, 3), cls: int(p.cls, 0, CLASSES.length - 1), lv: int(p.lv, 1, 99), at: text(p.at, 48), act: text(p.act, 60), party: !!p.party } : null; }
  find(who) { const w = low(who); return this.friends.find(f => low(f.who) === w); }
  /** Somebody typed only the first letters of a name. */
  seek(s) { s = low(s); return this.find(s) || this.friends.find(f => f.ok && low(f.who).split('#')[0] === s) || this.friends.find(f => f.ok && low(f.who).startsWith(s)); }
  online(f) { return !!this.live.get(low(f.who))?.ok; }
  get count() { return this.friends.filter(f => f.ok && this.online(f)).length; }
  /* ---------- being there ---------- */
  christen(name) { if (!nameOk(name)) return false; this.name = name; this.tag = String(1000 + (crypto.getRandomValues(new Uint16Array(1))[0] % 9000)); this.save(); this.wake(); this.on.change(); return true; }
  hush(q) { this.quiet = q; this.save(); if (q) this.sleep(); else this.wake(); this.on.change(); }
  sleep() { for (const f of this.friends) this.tell(f, { t: 'bye' }); const p = this.peer; this.peer = null; this.live.clear(); this.phase = 'off'; setTimeout(() => { try { p?.destroy(); } catch { } }, 200); }
  async wake() {
    if (!this.name || this.quiet || this.peer || this.phase === 'busy') return; this.phase = 'busy'; this.on.change(); const L = this.g.coop.link; try { await L.lib(); } catch { this.phase = 'none'; this.on.change(); this.later(60000); return; } if (this.quiet || this.peer) return; let p; try { p = this.peer = L.make(idOf(this.who)); } catch { this.phase = 'none'; return; } const mine = () => this.peer === p;
    p.on('open', () => { if (!mine()) return; this.phase = 'on'; this.on.change(); this.round(true); }); p.on('connection', c => { if (mine()) this.meet(c, false); }); p.on('disconnected', () => { if (mine() && !p.destroyed) setTimeout(() => { try { if (mine() && p.disconnected && !p.destroyed) p.reconnect(); } catch { } }, 4000); });
    p.on('error', e => { if (!mine() || e?.type === 'peer-unavailable') return; if (this.phase === 'on' && !p.destroyed) return; this.peer = null; this.phase = e?.type === 'unavailable-id' ? 'taken' : 'none'; try { p.destroy(); } catch { } this.on.change(); this.later(this.phase === 'taken' ? 20000 : 60000); });
  }
  later(ms) { clearTimeout(this.tm); this.tm = setTimeout(() => this.wake(), ms); }
  /** Knock on every door that is shut. */
  round(all) { const t = Date.now(); for (const f of this.friends) if (!this.live.has(low(f.who)) && (all || t - (f.tried || 0) > 30000)) this.dial(f); }
  dial(f) { if (this.phase !== 'on' || !this.peer || this.peer.disconnected) return; f.tried = Date.now(); let c; try { c = this.peer.connect(idOf(f.who), { reliable: true, serialization: 'raw' }); } catch { return; } if (c) { this.meet(c, true); setTimeout(() => { if (!c.open) try { c.close(); } catch { } }, 14000); } }
  /** Whoever knocks says who they are; the meeting place vouches for the address, and the secret word of the friendship for the person. */
  meet(c, out) {
    const w = { c, n: word(16), ok: false, rx: Date.now(), n5: 0, t5: 0 }, tm = setTimeout(() => { if (!w.who) try { c.close(); } catch { } }, 20000), send = o => { try { if (c.open) c.send(JSON.stringify(o)); } catch { } }; w.send = send; const hi = () => send({ t: 'hi', who: this.who, n: w.n }); if (c.open) hi(); else c.on('open', hi);
    c.on('data', async d => {
      const m = read(d); if (!m) return; w.rx = Date.now(); if (Date.now() - w.t5 > 10000) { w.t5 = Date.now(); w.n5 = 0; } if (++w.n5 > 60) return; const f = w.who && this.find(w.who);
      if (m.t === 'hi' && !w.who) { const who = soulOf(m.who); if (!who || idOf(who) !== c.peer || low(who) === low(this.who)) return c.close(); clearTimeout(tm); w.who = who; const q = this.find(who); if (q) { q.who = who; if (q.ok || q.key) send({ t: 'me', h: await hash(`${q.key}|${m.n}|${low(this.who)}`) }); if (!q.ok) send({ t: 'ask', k: q.key, p: this.g.social.card() }); } return; }
      if (m.t === 'me' && f && f.ok) { if (m.h !== await hash(`${f.key}|${w.n}|${low(w.who)}`)) return; this.up(f, w); return; }
      if (m.t === 'ask' && w.who) return this.asked(w, m); if (m.t === 'yes' && f && !f.ok && f.key) { if (m.h !== await hash(`${f.key}|yes|${low(w.who)}`)) return; f.ok = true; this.save(); this.on.say('sys', '', `${f.who} is now your friend`); this.up(f, w); return; }
      if (!f || !w.ok) return; if (m.t === 'p') { f.last = this.clean(m.p); f.seen = Date.now(); this.on.change(); } else if (m.t === 'w') { const s = text(m.s, 240).trim(); if (s) { this.back = f.who; this.on.say('from', f.who, s); } } else if (m.t === 'inv') this.on.invite(f, { code: text(m.code, 5) }); else if (m.t === 'no') this.on.say('sys', '', `${f.who.split('#')[0]} cannot join right now`); else if (m.t === 'bye') this.lost(w); else if (m.t === 'gone') { this.friends = this.friends.filter(q => q !== f); this.lost(w); this.save(); this.on.change(); }
      else if (m.t === 'gift') { const it = gift(m.it), got = !!it && this.on.gift(f, it); send({ t: 'got', id: m.id, ok: got }); } else if (m.t === 'got') { const h = this.held.get(m.id); if (h) { this.held.delete(m.id); clearTimeout(h.tm); if (m.ok) this.on.say('sys', '', `${f.who.split('#')[0]} received your gift`); else h.back(`${f.who.split('#')[0]} has no room for it`); } }
    });
    c.on('close', () => { clearTimeout(tm); this.lost(w); }); c.on('error', () => { });
  }
  up(f, w) { const k = low(f.who), was = this.live.get(k); w.ok = true; this.live.set(k, w); f.seen = Date.now(); w.send({ t: 'p', p: this.g.social.card() }); if (!was) this.on.say('sys', '', `${f.who.split('#')[0]} has come online`); this.on.change(); }
  lost(w) { if (!w.who || this.live.get(low(w.who)) !== w) return; this.live.delete(low(w.who)); const f = this.find(w.who); if (f) { f.seen = Date.now(); f.tried = Date.now() - 24000; this.on.say('sys', '', `${f.who.split('#')[0]} has gone offline`); this.save(); } try { setTimeout(() => w.c.close(), 300); } catch { } this.on.change(); }
  beat() { if (this.phase !== 'on') return; const t = Date.now(), card = this.g.social.card(); for (const [, w] of [...this.live]) if (t - w.rx > LOST) this.lost(w); else w.send({ t: 'p', p: card }); this.round(); }
  tell(f, o) { const w = this.live.get(low(f.who)); if (!w?.ok || !w.c.open) return false; w.send(o); return true; }
  /* ---------- making and ending a friendship ---------- */
  add(s) {
    const who = soulOf(s); if (!who) return 'A Soul-Tag looks like this: Rowan#1042'; if (low(who) === low(this.who)) return 'That is you. A good start, but no'; const r = this.asks.find(q => low(q.who) === low(who)); if (r) { this.answer(r, true); return ''; } if (this.find(who)) return this.find(who).ok ? 'You are friends already' : 'You have asked already'; if (this.friends.length >= 100) return 'Your list is full';
    const f = { who, key: word(32), ok: false, seen: 0, last: null }; this.friends.push(f); this.save(); this.dial(f); this.on.change(); return '';
  }
  asked(w, m) {
    const key = text(m.k, 40), f = this.find(w.who); if (key.length < 16) return; if (f?.ok) { if (f.key !== key) { this.ring(w, m, key); } else this.nod(f, w); return; }
    if (f) { if (low(w.who) < low(this.who)) f.key = key; f.ok = true; this.save(); this.nod(f, w); this.up(f, w); return; } /* both had asked */ this.ring(w, m, key);
  }
  ring(w, m, key) { if (this.no?.has(low(w.who)) || this.asks.length > 19 || this.asks.some(q => low(q.who) === low(w.who))) { const q = this.asks.find(q => low(q.who) === low(w.who)); if (q) { q.w = w; q.key = key; } return; } const r = { who: w.who, key, w, last: this.clean(m.p) }; this.asks.push(r); this.on.ask(r); this.on.change(); }
  async nod(f, w) { w.send({ t: 'yes', h: await hash(`${f.key}|yes|${low(this.who)}`) }); w.send({ t: 'p', p: this.g.social.card() }); }
  answer(r, yes) { this.asks = this.asks.filter(q => q !== r); if (yes) { let f = this.find(r.who); if (!f) this.friends.push(f = { who: r.who, seen: Date.now(), last: r.last }); f.key = r.key; f.ok = true; this.save(); if (r.w.c.open) { this.nod(f, r.w); this.up(f, r.w); } } else (this.no ||= new Set()).add(low(r.who)); this.on.change(); }
  remove(f) { this.tell(f, { t: 'gone' }); this.friends = this.friends.filter(q => q !== f); const w = this.live.get(low(f.who)); this.live.delete(low(f.who)); setTimeout(() => { try { w?.c.close(); } catch { } }, 400); this.save(); this.on.change(); }
  /** Somebody one has walked with. */
  met(who) { who = soulOf(who); if (!who || low(who) === low(this.who)) return; this.recent = [{ who, at: Date.now() }, ...this.recent.filter(r => low(r.who) !== low(who))].slice(0, 12); this.save(); this.on.change(); }
  whisper(f, s) { s = text(s, 240).trim(); if (!s) return; if (!f) return this.on.say('sys', '', 'Nobody by that name is among your friends'); if (this.tell(f, { t: 'w', s })) this.on.say('to', f.who, s); else this.on.say('sys', '', `${f.who.split('#')[0]} is not online`); }
  /** The piece leaves the bag at once and comes back when nobody takes it. */
  give(f, it, back) { const id = word(8), h = { back }; if (!this.tell(f, { t: 'gift', id, it })) return back('They are not online any more'); this.held.set(id, h); h.tm = setTimeout(() => { if (this.held.delete(id)) back('Nobody took it'); }, 15000); }
}
