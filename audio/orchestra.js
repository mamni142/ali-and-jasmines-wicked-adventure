// The players: strings that are really plucked (a loop of noise in a tuned line), bows, horns, a wooden flute, voices and great drums. No samples, and no bare saw or square anywhere.
import { rand, clamp } from '../engine/util.js';

export const hz = m => 440 * 2 ** ((m - 69) / 12);
const PR = 24000, TAU = Math.PI * 2;
/** Overtones of each voice; what a real one has and a synthesiser's saw has not is the uneven middle and the early fall. */
const TONES = {
  string: n => (1 / n) * [1, .92, .8, 1.05, .7, .86, .5, .62, .36, .4, .26, .22][Math.min(11, n - 1)] * Math.exp(-n / 13),
  cello: n => (1 / n) * [1, 1.15, .95, .62, .8, .44, .3, .34, .2, .14, .1, .08][Math.min(11, n - 1)] * Math.exp(-n / 9),
  horn: n => [1, .82, .64, .42, .27, .16, .1, .055, .03, .016][n - 1] || 0,
  flute: n => [1, .22, .13, .035, .02, .008][n - 1] || 0,
  voice: n => 1 / n ** .8 * Math.exp(-n / 26),
  sawtooth: n => 1 / n ** 1.35 * Math.exp(-n / 11), square: n => n % 2 ? 1 / n ** 1.5 * Math.exp(-n / 9) : 0
};
/** How each plucked string is made: damp how fast its brightness goes, ring how long it lasts at middle C, soft how blunt the finger, spot where along it is struck, box the notes of its body. */
const PLUCKED = {
  lute: { damp: .42, ring: 2.1, soft: 1, spot: .17, box: [[118, 5, .5], [232, 5, .42], [430, 4, .22]] },
  harp: { damp: .3, ring: 4.6, soft: 3, spot: .42, box: [[164, 3, .3], [320, 3, .2]] },
  steel: { damp: .2, ring: 4.2, soft: 0, spot: .11, box: [[104, 5, .45], [208, 5, .4], [520, 3, .16]] }
};
function strung(f, K, sec) {
  const s = K.damp, N = Math.max(8, Math.floor(PR / f - s)), n = PR * sec | 0, y = new Float32Array(n), x = new Float32Array(N); let mean = 0, p = 0;
  for (let i = 0; i < N; i++) x[i] = Math.random() * 2 - 1; for (let k = 0; k < K.soft; k++) { p = x[N - 1]; for (let i = 0; i < N; i++) { const q = x[i]; x[i] = (q + p) * .5; p = q; } } const c = Math.max(1, N * K.spot | 0); for (let i = 0; i < N; i++) { y[i] = x[i] - x[(i + N - c) % N] * .9; mean += y[i] / N; } for (let i = 0; i < N; i++) y[i] -= mean;
  const g = 10 ** (-3 / (f * K.ring * (262 / f) ** .45)); for (let i = N; i < n; i++) y[i] = g * ((1 - s) * y[i - N] + s * (i > N ? y[i - N - 1] : 0));
  const o = Float32Array.from(y); for (const [F, Q, G] of K.box) { const w = TAU * F / PR, al = Math.sin(w) / (2 * Q), a0 = 1 + al, b = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < n; i++) { const v = b * (y[i] - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = y[i]; y2 = y1; y1 = v; o[i] += v * G * 3; } }
  let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(o[i])); const e = PR * .25 | 0; for (let i = 0; i < n; i++) o[i] *= .9 / top * Math.min(1, i / 14, (n - i) / e); return { a: o, f: PR / (N + s) };
}

export class Orchestra {
  tune(c, sound) {
    this.c = c; this.s = sound; this.cut = new Map(); this.wv = {}; for (const k in TONES) { const n = 30, re = new Float32Array(n + 1), im = new Float32Array(n + 1); for (let i = 1; i <= n; i++) im[i] = TONES[k](i); this.wv[k] = c.createPeriodicWave(re, im); }
    /* one hand's tremble for all the strings, another for the winds and the voices */ const shake = (f, cents) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.value = cents; o.connect(g); o.start(); return g; }; this.vib = shake(5.3, 6); this.breath = shake(4.6, 9);
  }
  osc(wave, m, cents, t, E, vib) { const o = this.c.createOscillator(); o.setPeriodicWave(this.wv[wave]); o.frequency.value = hz(m); o.detune.value = cents; vib?.connect(o.detune); o.start(t); o.stop(E); o.onended = () => { try { vib?.disconnect(o.detune); } catch { } }; return o; }
  env(t, a, d, r, v) { const g = this.c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, d)); g.gain.linearRampToValueAtTime(0, t + Math.max(a, d) + r); return g; }
  filter(type, f, q = .6) { const n = this.c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }
  send(n, to, k) { if (!to || !k) return; const g = this.c.createGain(); g.gain.value = k; n.connect(g).connect(to); }
  /** A plucked string at time t. The string is cut once for every third note and played a little faster or slower. */
  pluck(kind, m, t, v, out, hall, wet = .7, hard = .6) {
    const c = this.c, base = Math.round(m / 3) * 3, id = kind + base; let q = this.cut.get(id); if (!q) { const r = strung(hz(base), PLUCKED[kind], 2.6), b = c.createBuffer(1, r.a.length, PR); b.getChannelData(0).set(r.a); q = { b, k: hz(base) / r.f }; if (this.cut.size > 48) this.cut.delete(this.cut.keys().next().value); } else this.cut.delete(id); this.cut.set(id, q);
    const s = c.createBufferSource(), f = this.filter('lowpass', Math.min(10000, hz(m) * (3 + hard * 9) + 500), .3), g = c.createGain(); s.buffer = q.b; s.playbackRate.value = q.k * 2 ** ((m - base) / 12); g.gain.value = v; s.connect(f).connect(g); g.connect(out); this.send(g, hall, wet); s.start(t); return g;
  }
  /** A bowed desk: four players to a note, two on each side, none quite in tune with the next. */
  bowed(m, t, d, v, L, hall, { a = .5, r = .5, lo = 500, hi = 1700, wave = 'string', mid = false, wet = .5 } = {}) {
    const E = t + Math.max(a, d) + r + .05, D = mid ? [[-6, 2], [5, 2]] : [[-6, 0], [2, 0], [6, 1], [-2.5, 1]], F = {}, wv = this.wv[wave] ? wave : 'string';
    for (const [k, side] of D) { if (!F[side]) { const f = this.filter('lowpass', lo), g = this.env(t, a, d, r, v * (mid ? .8 : .6)); f.frequency.setValueAtTime(lo, t); f.frequency.linearRampToValueAtTime(hi, t + Math.max(a, d * .4)); f.frequency.linearRampToValueAtTime(lo, E); f.connect(g); g.connect(L.side[side]); this.send(g, hall, wet); F[side] = f; } this.osc(wv, m, k + rand(-1, 1), t, E, d > .5 ? this.vib : null).connect(F[side]); }
  }
  /** Horns: the louder they blow the brighter they burn, and they slide into the note from just below. far: over the hills. */
  brass(m, t, d, v, L, hall, { a = .07, r = .28, far = 0 } = {}) {
    const E = t + d + r + .05, f = this.filter('lowpass', 300, .8), g = this.env(t, a, d, r, v), top = (far ? 620 : 900 + v * 14000) * (1 + Math.max(0, m - 55) * .025); f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(top, t + a * 1.5); f.frequency.setTargetAtTime(top * .66, t + a * 1.5, .3); f.frequency.setTargetAtTime(260, t + d, r * .5);
    for (const k of [-6, .5, 6]) { const o = this.osc('horn', m, k, t, E); o.detune.setValueAtTime(k - 34, t); o.detune.linearRampToValueAtTime(k, t + .08); o.connect(f); } f.connect(g); g.connect(L.side[far ? 3 : 2]); this.send(g, hall, far ? 1.5 : .65);
  }
  /** A wooden flute: breath before the tone, and a tremble that only comes when a note is held. */
  flute(m, t, d, v, L, hall) {
    const E = t + d + .14, g = this.env(t, .06, d, .12, v), b = this.c.createGain(); b.gain.setValueAtTime(0, t); b.gain.setValueAtTime(0, t + .22); b.gain.linearRampToValueAtTime(1.1, t + .7); this.breath.connect(b); const o = this.osc('flute', m, rand(-3, 3), t, E); b.connect(o.detune); o.connect(g); const s = this.c.createBufferSource(), f = this.filter('bandpass', hz(m) * 2, 3), n = this.env(t, .025, d, .1, v * .5); s.buffer = this.s.noise; s.loop = true; s.connect(f).connect(n); n.connect(L.side[4]); s.start(t, Math.random()); s.stop(E); g.connect(L.side[4]); this.send(g, hall, .95); setTimeout(() => { try { this.breath.disconnect(b); } catch { } }, (E - this.c.currentTime + .3) * 1000);
  }
  /** Voices on one open vowel, sung by three to a part. low: men, darker in the mouth. */
  sing(m, t, d, v, L, hall, low = false) {
    const E = t + d + .9, g = this.env(t, Math.min(1.4, d * .42), d * .72, d * .28 + .8, v); for (const k of [-9, 1, 8]) { const o = this.osc('voice', m, k, t, E, this.breath); for (const [F, Q, G] of low ? [[430, 6, 1], [820, 8, .5], [2350, 10, .1]] : [[640, 6, 1], [1090, 8, .55], [2550, 11, .18]]) { const f = this.filter('bandpass', F * (1 + k * .003), Q), h = this.c.createGain(); h.gain.value = G * 1.6; o.connect(f).connect(h).connect(g); } } g.connect(L.side[2]); this.send(g, hall, 1.1);
  }
  /** A tuned kettle drum: a clear note with the uneven overtones of a stretched skin. */
  timpani(m, t, v, L, hall) { const F = hz(m), g = this.c.createGain(); g.gain.value = v; for (const [k, q, d] of [[1, 1, 1.5], [1.5, .55, 1], [1.99, .32, .75], [2.44, .16, .5]]) { const o = this.c.createOscillator(), h = this.c.createGain(); o.frequency.setValueAtTime(F * k * 1.035, t); o.frequency.exponentialRampToValueAtTime(F * k, t + .07); h.gain.setValueAtTime(0, t); h.gain.linearRampToValueAtTime(q, t + .004); h.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(h).connect(g); o.start(t); o.stop(t + d + .02); } g.connect(L.side[2]); this.send(g, hall, .5); this.burst(t, .05, v * .5, 'lowpass', 1300, .7, L.side[2]); }
  /** A war drum taller than the one who beats it: the skin drops, the shell booms, the stick cracks. */
  taiko(t, v, L, hall, big = 1) {
    const c = this.c, o = c.createOscillator(), g = c.createGain(), [a, b, d] = big ? [128, 44, .95] : [205, 92, .38]; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + (big ? .11 : .07)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * (big ? .24 : .13), t + .003); g.gain.exponentialRampToValueAtTime(.0006, t + d); o.connect(g); g.connect(L.side[big ? 2 : 3 + (Math.random() * 2 | 0)]); this.send(g, hall, big ? .4 : .45); o.start(t); o.stop(t + d + .02);
    const s = c.createBufferSource(), f = this.filter('lowpass', big ? 420 : 900), h = c.createGain(); s.buffer = this.s.deep; h.gain.setValueAtTime(v * (big ? .5 : .2), t); h.gain.exponentialRampToValueAtTime(.0006, t + (big ? .3 : .12)); s.connect(f).connect(h); h.connect(L.side[2]); this.send(h, hall, .5); s.start(t, Math.random()); s.stop(t + .4); this.burst(t, .022, v * .1, 'bandpass', big ? 1700 : 2500, 1.1, L.side[2]);
  }
  burst(t, d, v, type, f0, q, out, hall = null, wet = 0, a = .001, f1 = f0) { const c = this.c, s = c.createBufferSource(), f = this.filter(type, f0, q), g = c.createGain(); s.buffer = this.s.noise; s.loop = true; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); s.connect(f).connect(g); g.connect(out); this.send(g, hall, wet); s.start(t, Math.random()); s.stop(t + a + d + .02); }
}

/** Many people talking low in a warm room, six seconds of it, end joined to beginning. No word can be made out. */
export function murmur(c) {
  const n = PR * 6, a = new Float32Array(n), one = (F, sh) => { let on = 0, gate = 0, ph = 0, left = 0, f = F, aim = F, y = [0, 0, 0, 0], v1 = 500, v2 = 1100; for (let i = 0; i < n; i++) { if (left-- <= 0) { left = PR * rand(.07, .24); on = Math.random() < .68 ? rand(.4, 1) : 0; aim = F * rand(.86, 1.2); v1 = rand(320, 700); v2 = rand(850, 1700); } f += (aim - f) * .0006; gate += (on - gate) * .0018; ph = (ph + f / PR) % 1; const x = (ph < .4 ? Math.sin(ph / .4 * Math.PI) ** 2 : 0) - .2 + (Math.random() - .5) * .1, k1 = TAU * v1 / PR, k2 = TAU * v2 / PR; y[1] += k1 * (x - y[0] - y[1] * .28); y[0] += k1 * y[1]; y[3] += k2 * (x - y[2] - y[3] * .24); y[2] += k2 * y[3]; a[(i + sh) % n] += (y[1] * .7 + y[3] * .32) * gate; } };
  for (let i = 0; i < 7; i++) one(i % 3 === 2 ? rand(175, 215) : rand(92, 138), rand(n) | 0); let top = 0; for (const v of a) top = Math.max(top, Math.abs(v)); for (let i = 0; i < n; i++) a[i] *= .8 / top; const b = c.createBuffer(1, n, PR); b.getChannelData(0).set(a); return b;
}
export { clamp };
