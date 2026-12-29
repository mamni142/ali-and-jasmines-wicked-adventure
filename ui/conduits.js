// What moves in the channels between talents: pulses of the element, sparks that jump off them, and the burst when a point is spent.
import { rand, TAU } from '../engine/util.js';
const TINT = [[[255, 236, 190], [255, 138, 40], [230, 52, 10]], [[240, 255, 255], [110, 226, 255], [40, 130, 230]], [[255, 236, 214], [236, 116, 255], [128, 56, 240]], null, [[246, 250, 255], [120, 160, 255], [44, 70, 235]]], GOLD = [[255, 250, 226], [255, 206, 106], [214, 120, 26]];
const glow = c => { const s = document.createElement('canvas'); s.width = s.height = 64; const x = s.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32), f = (v, a) => `rgba(${v},${a})`; g.addColorStop(0, f(c[0], 1)); g.addColorStop(.12, f(c[0], .85)); g.addColorStop(.3, f(c[1], .42)); g.addColorStop(.62, f(c[2], .1)); g.addColorStop(1, f(c[2], 0)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return s; };
export class Conduits {
  constructor(canvas) { this.c = canvas; this.x = canvas.getContext('2d'); this.S = TINT.map(c => glow(c || GOLD)); this.wires = []; this.bits = []; this.rings = []; this.runs = []; this.t = 0; }
  layout(w, h) { const k = this.k = Math.min(1.5, devicePixelRatio || 1); this.c.width = Math.round(w * k); this.c.height = Math.round(h * k); this.c.style.width = w + 'px'; this.c.style.height = h + 'px'; this.w = w; this.h = h; }
  /** A wire: where it starts and ends, how much the two talents cover, and the same bend as the engraved channel. */
  wire(id, p, a, b, ra, rb) { const m = (a.y + b.y) / 2, P = []; let L = 0; for (let i = 0; i <= 40; i++) { const t = i / 40, u = 1 - t, x = u * u * u * a.x + 3 * u * u * t * a.x + 3 * u * t * t * b.x + t * t * t * b.x, y = u * u * u * a.y + 3 * u * u * t * m + 3 * u * t * t * m + t * t * t * b.y; if (i) L += Math.hypot(x - P[i - 1].x, y - P[i - 1].y); P.push({ x, y, l: L }); } return { id, p, P, L, a: ra, b: L - rb, state: 0, k: 0, off: rand(90) }; }
  at(w, l, o) { const P = w.P; let i = 1; while (i < 40 && P[i].l < l) i++; const a = P[i - 1], b = P[i], k = (l - a.l) / (b.l - a.l || 1); o.x = a.x + (b.x - a.x) * k; o.y = a.y + (b.y - a.y) * k; return o; }
  bit(p, x, y, vx, vy, d, s, g = 0) { if (this.bits.length < 420) this.bits.push({ p, x, y, vx, vy, d, s, g, t: 0 }); }
  burst(p, x, y, big) {
    const n = big ? 84 : 46; for (let i = 0; i < n; i++) { const a = rand(TAU), v = rand(60, big ? 380 : 270); this.bit(i % 4 ? p : 3, x, y, Math.cos(a) * v, Math.sin(a) * v, rand(.45, 1.05), rand(5, 15), p === 0 ? -60 : p === 1 ? 190 : 0); }
    this.rings.push({ p, x, y, t: 0, r: big ? 170 : 112, d: .62 }, { p: 3, x, y, t: -.07, r: big ? 118 : 74, d: .5 });
  }
  /** Light races along a channel: down into the talent just learned, then on to those it opens. */
  race(id, delay = 0) { const w = this.wires.find(q => q.id === id); if (w) this.runs.push({ w, t: -delay }); }
  draw(dt) {
    const x = this.x, S = this.S, o = {}; this.t += dt; x.setTransform(this.k, 0, 0, this.k, 0, 0); x.clearRect(0, 0, this.w, this.h); x.globalCompositeOperation = 'lighter'; const dab = (s, X, Y, r, a) => { if (a > .01) { x.globalAlpha = Math.min(1, a); x.drawImage(s, X - r, Y - r, r * 2, r * 2); } };
    for (const w of this.wires) {
      w.k += ((w.state ? 1 : 0) - w.k) * Math.min(1, dt * 3); if (w.k < .02) continue; const near = w.state === 1, sp = near ? 96 : 52, gap = near ? 46 : 74, len = near ? 9 : 7, a = w.k * (near ? 1 : .72), s = S[w.p]; w.off = (w.off + sp * dt) % gap;
      for (let l = w.off + w.a - gap; l < w.b + len * 5; l += gap) for (let i = 0; i < len; i++) { const q = l - i * 4.2; if (q < w.a || q > w.b) continue; this.at(w, q, o); const k = 1 - i / len, e = Math.min(1, (q - w.a) / 10, (w.b - q) / 10 + .25), j = Math.sin(this.t * 9 + q * .3) * (w.p === 2 ? 1.8 : .8) * (1 - k); dab(s, o.x + j, o.y, 3 + 7.5 * k, a * k * k * e); }
      if (Math.random() < dt * (near ? 5 : 1.6)) { this.at(w, rand(w.a, w.b), o); this.bit(w.p, o.x, o.y, rand(-26, 26), w.p === 0 ? rand(-44, -10) : w.p === 1 ? rand(2, 26) : rand(-20, 20), rand(.5, 1.1), rand(3, 6.5), w.p === 0 ? -22 : w.p === 1 ? 26 : 0); }
    }
    for (const r of this.runs) { r.t += dt; if (r.t < 0) continue; const w = r.w, l = w.a + (r.t / .3) * (w.b - w.a), s = S[3]; for (let i = 0; i < 16; i++) { const q = l - i * 5; if (q < w.a || q > w.b) continue; this.at(w, q, o); const k = 1 - i / 16; dab(i < 5 ? s : S[w.p], o.x, o.y, 5 + 15 * k, k); } if (l < w.b && Math.random() < .8) { this.at(w, l, o); this.bit(w.p, o.x, o.y, rand(-70, 70), rand(-70, 70), rand(.3, .6), rand(4, 8)); } } this.runs = this.runs.filter(r => r.t < .62);
    for (const b of this.bits) { b.t += dt; const k = 1 - b.t / b.d; if (k <= 0) continue; const f = Math.exp(-dt * 3); b.vx *= f; b.vy = b.vy * f + b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; dab(S[b.p], b.x, b.y, b.s * (.4 + .6 * k), k * 1.4); } this.bits = this.bits.filter(b => b.t < b.d);
    for (const r of this.rings) { r.t += dt; if (r.t < 0) continue; const k = r.t / r.d, e = 1 - (1 - k) ** 3, c = (r.p === 3 ? GOLD : TINT[r.p]), a = (1 - k) ** 1.5; for (const [w, v, m] of [[13, c[2], .3], [6, c[1], .5], [1.8, c[0], 1]]) { x.globalAlpha = a * m; x.lineWidth = w * (1 - k * .6); x.strokeStyle = `rgb(${v})`; x.beginPath(); x.arc(r.x, r.y, 26 + (r.r - 26) * e, 0, TAU); x.stroke(); } if (k < .3) dab(S[r.p], r.x, r.y, 90 * (1 - k * 2), 1 - k / .3); } this.rings = this.rings.filter(r => r.t < r.d);
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }
}
