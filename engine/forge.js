// Two helpers carve while the game gets on with everything else. If they cannot be had (an old browser, a strict page, the unbundled source), the game carves alone and nobody notices but the clock.
import { Bank } from './bank.js';
const team = [], done = new Map(), busy = new Set(); let queue = [], wake = null, at = null; const stir = () => { const w = wake; wake = null; w?.(); };
const next = w => { const k = queue.shift(); if (k) { w.key = k; busy.add(k); w.postMessage(k); } else w.key = null; }, lost = w => { if (w.key) { busy.delete(w.key); w.key = null; } const i = team.indexOf(w); if (i >= 0) team.splice(i, 1); w.terminate(); stir(); };
export const Forge = {
  url: typeof WORKER === 'undefined' || !WORKER ? null : new URL(WORKER, import.meta.url),
  /** Call as early as can be. */
  light() {
    if (!this.url || Bank.full || (navigator.hardwareConcurrency || 2) < 4) return; const n = navigator.hardwareConcurrency > 7 ? 3 : 2;
    for (let i = 0; i < n; i++) try { const w = new Worker(this.url, { type: 'module' }); team.push(w); w.onerror = () => lost(w); w.onmessage = ({ data: d }) => { if (d.keys) { if (!at) { at = d.keys; queue = at.filter(k => !Bank.has('kit:' + k)); } next(w); return; } busy.delete(d.key); if (d.data) done.set(d.key, d.data); next(w); stir(); }; } catch { return; }
  },
  /** Everything in `need` gets its numbers: what the helpers have finished is taken over, what nobody has begun is carved here. */
  async settle(need, pause, last, patient) {
    if (at) queue = queue.filter(k => /^(film|map):/.test(k) || [...need].some(s => s.key === k)); const left = new Set(need);
    while (left.size) {
      let got = false; for (const s of left) { if (Bank.has('kit:' + s.key)) { s.get(); left.delete(s); got = true; } else if (done.has(s.key)) { const d = done.get(s.key); done.delete(s.key); s.data = Bank.keep('kit:' + s.key, () => d); left.delete(s); got = true; } } if (got) { await pause?.(); continue; }
      const s = [...left].reverse().find(s => !busy.has(s.key)); if (patient && !team.length) break; /* it would rather do it bit by bit itself */ if (s && !patient) { queue = queue.filter(k => k !== s.key); s.get(); left.delete(s); await pause?.(); } else await Promise.race([new Promise(r => wake = r), new Promise(r => setTimeout(r, 15000)).then(() => { if (!done.size) for (const w of [...team]) lost(w); })]);
    } if (last) this.out();
  },
  out() { for (const w of team.splice(0)) w.terminate(); done.clear(); busy.clear(); queue = []; }
};
