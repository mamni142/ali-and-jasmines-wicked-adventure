// Two crystal globes of moving liquid: life on the left, the signature's charge in the colour of the element on the right.
// Drawn per pixel into a small canvas from one tiling noise tile, about a millisecond each and never both on the same tick.
import { clamp, damp, TAU } from '../engine/util.js';
import { TONES } from './icons.js';
const S = 160, PX = 2.4 / 160, N = 256, M = N - 1, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const tile = (() => { // tiling fbm, spread to the full 0..255
  const o = new Float32Array(N * N); let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  for (let p = 4, a = 1; p <= 64; p *= 2, a *= .52) { const L = Float32Array.from({ length: p * p }, rnd), f = p / N, sm = t => t * t * (3 - 2 * t); for (let y = 0; y < N; y++) { const Y = y * f, j = Y | 0, v = sm(Y - j), j1 = (j + 1) % p; for (let x = 0; x < N; x++) { const X = x * f, i = X | 0, u = sm(X - i), i1 = (i + 1) % p, t = L[j * p + i], b = L[j1 * p + i]; o[y * N + x] += a * (t + (L[j * p + i1] - t) * u + ((b + (L[j1 * p + i1] - b) * u) - (t + (L[j * p + i1] - t) * u)) * v); } } }
  let lo = 9, hi = 0; for (const v of o) { if (v < lo) lo = v; if (v > hi) hi = v; } return Uint8Array.from(o, v => clamp(((v - lo) / (hi - lo) - .5) * 1.35 + .5) * 255);
})();
export const ramp = stops => { const c = stops.map(hex), o = new Uint8Array(256 * 3); for (let i = 0; i < 256; i++) { const k = i / 255 * (c.length - 1) * .9999, j = k | 0; for (let q = 0; q < 3; q++) o[i * 3 + q] = c[j][q] + (c[j + 1][q] - c[j][q]) * (k - j); } return o; };
const RAMP = { blood: ramp(['#21020c', '#5c0820', '#a8142f', '#e8394b', '#ffb09a']), fire: ramp(['#2a0503', '#8c1a05', '#ee5a0c', '#ffb02e', '#fff4c4']), lightning: ramp(['#030b2e', '#0c2f86', '#1583d6', '#43dcff', '#f4ffff']), frost: ramp(['#042431', '#0a5a72', '#1fa3ad', '#7ff0e2', '#f4ffff']), arcane: ramp(['#0d0228', '#3a0d80', '#8a22c8', '#f04fd8', '#ffe6ff']), steel: ramp(['#120306', '#4a0a12', '#b01a1e', '#ff5a3a', '#ffe0c8']), holy: ramp(['#241203', '#7a4408', '#d8921c', '#ffd868', '#fffbe8']) };
// What the sphere does to each pixel: bulge, swirl and light, worked out once
const G = (() => { const n = S * S, g = { u: new Float32Array(n), v: new Float32Array(n), a: new Float32Array(n), r: new Float32Array(n), l: new Float32Array(n), e: new Float32Array(n), f: new Float32Array(n) }; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = j * S + i, x = (i + .5) / S * 2 - 1, y = (j + .5) / S * 2 - 1, r = Math.hypot(x, y), z = Math.sqrt(Math.max(0, 1 - r * r)), b = 1 / (.55 + .45 * z); g.u[k] = x * b * 74; g.v[k] = y * b * 74; g.a[k] = Math.atan2(y, x) / TAU * N; g.r[k] = Math.log(r + .16) * 62; g.l[k] = (.2 + .8 * z) * (1 - .28 * Math.max(0, x * .5 + y * .6)) + Math.max(0, r - .72) * Math.max(0, y) * 1.5; g.e[k] = clamp((1 - r) * S * .5); g.l[k] *= .3 + .7 * clamp(z * 1.5) ** 1.3; g.f[k] = Math.max(0, Math.min((r - .7) / .16, (.97 - r) / .07, 1)) ** 2 * .85; } return g; })();
const glass = (() => { // the still parts: a rim that sinks into shadow, one hard curved window, a crescent of light coming back from below
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), h = S / 2, rim = g.createRadialGradient(h, h, h * .5, h, h, h); rim.addColorStop(0, '#0000'); rim.addColorStop(.5, '#04010838'); rim.addColorStop(.82, '#030106a8'); rim.addColorStop(1, '#020104f8'); g.beginPath(); g.arc(h, h, h, 0, TAU); g.clip(); g.fillStyle = rim; g.fillRect(0, 0, S, S);
  const moon = (r0, r1, a, w, off, fill) => { g.save(); g.translate(h, h); g.rotate(a); g.beginPath(); g.arc(0, 0, h * r0, -w, w); g.arc(-h * off, 0, h * r1, w * .93, -w * .93, true); g.closePath(); g.fillStyle = fill; g.fill(); g.restore(); };
  const haze = g.createLinearGradient(h * .3, h * .1, h * .8, h * .95); haze.addColorStop(0, '#ffffff4a'); haze.addColorStop(1, '#ffffff00'); g.fillStyle = haze; g.beginPath(); g.ellipse(h * .72, h * .56, h * .56, h * .34, -.62, 0, TAU); g.fill(); // breath on the glass
  g.filter = 'blur(1.6px)'; moon(.9, .84, -2.28, .62, -.035, '#ffffff70'); g.filter = 'none'; moon(.885, .85, -2.28, .52, -.02, '#fffffff2'); moon(.885, .85, -1.5, .07, 0, '#ffffffd0'); moon(.93, .9, .85, .5, 0, '#ffffff4d'); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(h * .62, h * .43, 5.5, 2.4, -.7, 0, TAU); g.fill(); return c;
})();
export const mote = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), k = g.createRadialGradient(16, 16, 0, 16, 16, 16); k.addColorStop(0, '#fff'); k.addColorStop(.22, '#ffffffb0'); k.addColorStop(.5, '#ffffff30'); k.addColorStop(1, '#fff0'); g.fillStyle = k; g.fillRect(0, 0, 32, 32); return c; })();
const at = (R, i) => `rgb(${R[i * 3]},${R[i * 3 + 1]},${R[i * 3 + 2]})`;
export class Orb {
  constructor(canvas, kind) { canvas.width = canvas.height = S; this.c = canvas.getContext('2d'); this.im = this.c.createImageData(S, S); this.kind = kind; this.level = this.ghost = this.want = 1; this.hold = 0; this.t = Math.random() * 9; this.tilt = this.tv = this.pull = 0; this.stir = 0; this.bub = Array.from({ length: 15 }, (_, i) => ({ x: (Math.random() - .5) * 1.3, y: Math.random() * 2 - 1, r: 1 + Math.random() * 2.2, s: .16 + Math.random() * .3, p: Math.random() * 9, hot: i % 3 !== 0 })); }
  set(v) { const d = v - this.want; if (d < -.002) { this.hold = .32; this.tv += (Math.random() < .5 ? -1 : 1) * Math.min(4.5, 1 - d * 14); } this.stir = Math.min(1, this.stir + Math.abs(d) * 3.5); this.want = v; }
  /** The bearer sets off or stops: the liquid stays behind. a: sideways acceleration, -1..1 */
  sway(a) { this.pull = a; }
  draw(dt) {
    const t = this.t += dt, k = this.kind, R = RAMP[k], d = this.im.data, blood = k === 'blood', volt = k === 'lightning'; this.level = damp(this.level, this.want, 13, dt); if ((this.hold -= dt) <= 0) this.ghost = damp(this.ghost, this.level, 4.5, dt); if (this.ghost < this.level) this.ghost = this.level;
    for (let i = 0; i < 3; i++) { const h = dt / 3; this.tv += (this.pull * 26 - this.tilt * 74 - this.tv * 2.6) * h; this.tilt = clamp(this.tilt + this.tv * h, -.42, .42); } this.stir = Math.max(damp(this.stir, 0, 1.5, dt), Math.min(1, Math.abs(this.tv) * .3));
    const amp = .017 + this.stir * .05, top = 1.04 - this.level * 2.08, ghost = 1.04 - this.ghost * 2.08, half = .1 * Math.sqrt(Math.max(0, 1 - top * top)), sp = blood ? 1 : k === 'frost' ? .8 : volt ? 2.2 : 1.6, flick = volt ? .8 + .2 * Math.sin(t * 31) * Math.sin(t * 17) : 1, s1 = t * 9 * sp, s2 = t * 6 * sp, s3 = t * 5, beat = blood ? 1 + .1 * Math.max(0, Math.sin(t * 2.6)) ** 6 : 1, LR = R[190 * 3], LG = R[190 * 3 + 1], LB = R[190 * 3 + 2], HR = R[238 * 3], HG = R[238 * 3 + 1], HB = R[238 * 3 + 2];
    for (let i = 0; i < S; i++) {
      const x = (i + .5) / S * 2 - 1, wave = this.tilt * x + amp * (Math.sin(x * 4.3 + t * 2.1) + .62 * Math.sin(x * 8.7 - t * 3.4) + .36 * Math.sin(x * 14.5 + t * 5.3)), ys = top + wave, yg = ghost + wave, hh = half * Math.sqrt(Math.max(0, 1 - x * x / Math.max(.02, 1 - top * top)));
      for (let j = 0; j < S; j++) {
        const q = j * S + i, e = G.e[q], o = q * 4; if (e <= 0) { d[o + 3] = 0; continue; } const y = (j + .5) / S * 2 - 1, L = G.l[q]; let r, g, b, a = 255; const up = ys - hh - y;
        if (up > 0) {
          if (y > yg) { r = 255; g = 244; b = 236; a = 235; } else { // smoked obsidian, its curve lit from within by what is below
            const w = tile[((G.v[q] + 90 & M) << 8) | (G.u[q] + s3 & M)], w2 = tile[((G.v[q] * .5 + s3 * .4 & M) << 8) | (G.u[q] * .5 - s3 * .5 & M)], n = w * w2 * .00115, f = G.f[q], gl = (up < .6 ? Math.exp(-up * 7) * .5 : 0) + f * (.5 + .5 * Math.max(0, x * .4 + .6)); r = 8 + n * .55 + LR * gl; g = 5 + n * .5 + LG * gl; b = 15 + n * .9 + LB * gl; a = 236; if (up < PX) { const k = 1 - up / PX; r += (HR - r) * k; g += (HG - g) * k; b += (HB - b) * k; } }
        } else {
          const w = tile[((G.v[q] * .6 + s2 & M) << 8) | (G.u[q] * .6 - s2 * .5 & M)], n = blood ? tile[((G.v[q] + w * .22 + s1 * .6 & M) << 8) | (G.u[q] + w * .3 + s1 * .35 & M)] : tile[((G.r[q] + w * .16 + s1 & M) << 8) | (G.a[q] + G.r[q] * .9 + w * .2 - s1 * .8 & M)];
          let v = n * .6 + w * .3; const vein = 255 - Math.abs(n - 128) * (volt ? 14 : blood ? 7 : 6); if (vein > 0) v += vein * (volt ? .85 * flick : blood ? .22 : .42);
          const cn = tile[((G.v[q] * 1.35 - s3 * 1.3 + n * .12 & M) << 8) | (G.u[q] * 1.35 + s3 + w * .16 & M)], ca = 1 - Math.abs(cn - 132) * .085; if (ca > 0) v += ca * ca * (62 + 60 * Math.max(0, y)); // light folded by the surface, dancing on the far wall
          v *= L * beat * (blood ? 1.08 : 1.2); const s = y - ys - hh; if (s < 0) v = v * .5 + 118; else if (s < .5) v += 150 * Math.exp(-s * 42) + 46 * Math.exp(-s * 9);
          const c = (v > 255 ? 255 : v | 0) * 3; r = R[c]; g = R[c + 1]; b = R[c + 2]; const lip = s > .06 ? 0 : s < 0 ? Math.exp(-(s + 2 * hh) * 60) + Math.exp(s * 60) : Math.exp(-s * 70); if (lip > .03) { r += (HR - r) * lip; g += (HG - g) * lip; b += (HB - b) * lip; }
        }
        d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = a * e;
      }
    }
    const c = this.c, h = S / 2; c.putImageData(this.im, 0, 0);
    if (this.level > .04) { for (const p of this.bub) { p.y -= p.s * dt * sp * (1 + this.stir); const w = Math.sqrt(Math.max(0, .8 - p.y * p.y)), sx = clamp(p.x + Math.sin(t * 2 + p.p) * .05, -w, w), y0 = top + this.tilt * sx; if (p.y < y0 + .05) { p.y = .9; p.x = (Math.random() - .5) * 1.3; continue; } const X = h + sx * h, Y = h + p.y * h;
      if (p.hot) { const r = p.r * 3.4 * (.8 + .2 * Math.sin(t * 7 + p.p)); c.globalCompositeOperation = 'lighter'; c.globalAlpha = blood ? .55 : .85; c.drawImage(mote, X - r, Y - r, r * 2, r * 2); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; } else { c.fillStyle = blood ? '#ffb9a830' : '#ffffff30'; c.strokeStyle = blood ? '#ffd3c4b0' : '#ffffffc0'; c.lineWidth = .8; c.beginPath(); c.arc(X, Y, p.r + .6, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.fillRect(X - p.r * .5, Y - p.r * .5, 1, 1); } } }
    c.drawImage(glass, 0, 0);
  }
}
const A0 = Math.atan2(50.4, -38.5), ARC = TAU - 2 * Math.atan2(38.5, 50.4); // from the left claw, over the top, to the right one
/** The channel round the right globe: energy runs along it in pulses, a spark rides its end. */
export class Flow {
  constructor(canvas) { this.n = 300; canvas.width = canvas.height = this.n; this.c = canvas.getContext('2d'); this.v = 0; this.t = 0; }
  draw(dt, want, kind) {
    const c = this.c, n = this.n, R = RAMP[kind], u = n / 160, X = 80 * u, Y = 78 * u, r = 63.5 * u, full = want > .995; this.t += dt; this.v = damp(this.v, want, 7, dt); c.clearRect(0, 0, n, n); if (this.v < .004) return; const span = ARC * this.v, N = Math.max(2, Math.ceil(76 * this.v)); c.lineCap = 'butt'; c.globalCompositeOperation = 'source-over';
    c.strokeStyle = at(R, 120); c.globalAlpha = .4; c.lineWidth = 8 * u; c.beginPath(); c.arc(X, Y, r, A0, A0 + span); c.stroke(); c.globalAlpha = 1;
    for (let i = 0; i < N; i++) { const q = i / 76, w = tile[((this.t * 26 & M) << 8) | (q * 900 - this.t * 95 & M)] / 255, p = Math.max(0, Math.sin(q * 26 - this.t * 7.5)) ** 5, a = A0 + span * i / N, b = A0 + span * (i + 1) / N + .006; c.strokeStyle = at(R, Math.min(255, 95 + w * 85 + p * 95 + (full ? 30 : 0) | 0)); c.lineWidth = (3.2 + p * 1.5) * u; c.beginPath(); c.arc(X, Y, r, a, b); c.stroke(); }
    c.strokeStyle = '#fff'; c.globalAlpha = .35; c.lineWidth = .8 * u; c.beginPath(); c.arc(X, Y, r + 1 * u, A0, A0 + span); c.stroke(); c.globalAlpha = 1;
    const a = A0 + span, x = X + Math.cos(a) * r, y = Y + Math.sin(a) * r, s = (9 + Math.sin(this.t * 19) * 1.5) * u; c.globalCompositeOperation = 'lighter'; c.drawImage(mote, x - s, y - s, s * 2, s * 2); c.save(); c.translate(x, y); c.rotate(a); c.globalAlpha = .9; c.drawImage(mote, -s * 1.5, -s * .16, s * 3, s * .32); c.rotate(Math.PI / 2); c.drawImage(mote, -s * 1.2, -s * .13, s * 2.4, s * .26); c.restore(); c.globalAlpha = 1;
  }
}
