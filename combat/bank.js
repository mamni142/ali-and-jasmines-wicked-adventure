// What lies in the Royal Vault: twenty-four places for nothing, six drawers more for gold, and one shelf that both friends reach.
import { gift } from './loot.js';
export const TAB = 24, PRICES = [100, 250, 600, 1500, 3500, 8000]; const KEY = 'wickwood-bank', N = PRICES.length + 1;
export class Bank {
  constructor(g) { this.g = g; this.cells = Array(TAB * N).fill(null); this.pool = Array(TAB).fill(null); this.tabs = 1; this.tab = 0; this.wait = new Map(); this.n = 0; this.load(); }
  load() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (!d) return; this.tabs = Math.min(N, Math.max(1, d.tabs | 0)); (d.cells || []).slice(0, TAB * N).forEach((it, i) => { this.cells[i] = it ? gift(it) : null; }); (d.pool || []).slice(0, TAB).forEach((it, i) => { this.pool[i] = it ? gift(it) : null; }); } catch { } }
  save() { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, tabs: this.tabs, cells: this.cells, pool: this.pool })); } catch { } }
  get duo() { return this.tab === N; }
  get far() { const c = this.g.coop; return this.duo && c.on && c.link.role === 'guest'; }
  /** The shelf shared with a friend is the host's; a guest sees it as long as they walk together. */
  get shelf() { return this.far ? this.g.coop.pool || (this.none ||= Array(TAB).fill(null)) : this.duo ? this.pool : this.cells; }
  get off() { return this.duo ? 0 : this.tab * TAB; }
  at(i) { return this.shelf[this.off + i] || null; }
  room() { for (let i = 0; i < TAB; i++) if (!this.at(i)) return i; return -1; }
  done() { this.save(); if (this.duo) this.share(); }
  /** From the bag into the vault. */
  put(b, i = this.room()) {
    const G = this.g.gear, it = G.bag[b]; if (!it) return false; if (i < 0) return 'This drawer is full'; const was = this.at(i); if (this.far) { if (was) return 'Somebody else keeps something there'; const id = ++this.n; if (!this.g.coop.send({ t: 'sp', id, i, it })) return 'The line is quiet. Try again'; G.bag[b] = null; G.save(); this.wait.set(id, it); setTimeout(() => { if (this.wait.delete(id)) this.g.coop.back(it); }, 15000); return true; }
    this.shelf[this.off + i] = it; G.bag[b] = was; G.save(); this.done(); return true;
  }
  take(i, b = this.g.gear.bag.indexOf(null)) {
    const G = this.g.gear, it = this.at(i); if (!it) return false; if (b < 0) return 'Your bag is full'; if (this.far) { if (G.bag[b]) b = G.bag.indexOf(null); if (b < 0) return 'Your bag is full'; this.g.coop.send({ t: 'st', i }); return true; } const was = G.bag[b]; G.bag[b] = it; this.shelf[this.off + i] = was; G.save(); this.done(); return true;
  }
  swap(i, j) { if (this.far) return; const S = this.shelf, o = this.off; [S[o + i], S[o + j]] = [S[o + j], S[o + i]]; this.done(); }
  sort(order) { if (this.far) return; const S = this.shelf, o = this.off, L = S.slice(o, o + TAB).filter(Boolean).sort(order); for (let i = 0; i < TAB; i++) S[o + i] = L[i] || null; this.done(); }
  buy() { const G = this.g.gear, p = PRICES[this.tabs - 1]; if (!p) return false; if (G.gold < p) return 'Not enough gold'; G.gold -= p; this.tabs++; G.save(); this.save(); return true; }
  /* ---------- the shelf between two friends ---------- */
  share() { const c = this.g.coop; if (c?.on && c.link.role === 'host') c.send({ t: 'ss', L: this.pool }); }
  hear(m) {
    const g = this.g, c = g.coop, i = m.i | 0, ok = i >= 0 && i < TAB; if (m.t === 'ss') { if (c.link.role === 'guest' && Array.isArray(m.L)) c.pool = Array.from({ length: TAB }, (_, k) => m.L[k] ? gift(m.L[k]) : null); }
    if (m.t === 'sp' && c.link.role === 'host') { const it = gift(m.it), fit = ok && it && !this.pool[i]; if (fit) { this.pool[i] = it; this.save(); this.share(); } c.send({ t: 'sk', id: m.id, ok: fit ? 1 : 0 }); }
    if (m.t === 'st' && c.link.role === 'host' && ok && this.pool[i]) { const it = this.pool[i]; if (c.send({ t: 'sg', it })) { this.pool[i] = null; this.save(); this.share(); } }
    if (m.t === 'sk') { const it = this.wait.get(m.id); this.wait.delete(m.id); if (it && !m.ok) c.back(it); } if (m.t === 'sg') { const it = gift(m.it); if (it) { if (!g.gear.add(it)) g.drops.spill(it, g.me.x, g.me.z); g.sound.play('take'); } } if (g.state === 'bag') g.bag.draw();
  }
  part() { for (const it of this.wait.values()) this.g.coop.back(it); this.wait.clear(); this.g.coop.pool = null; }
}
