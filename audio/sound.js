// Fully synthesised sound: no samples, one compressor, light plate reverb and a small generative score.
import { rand, clamp } from '../engine/util.js';
// Made while the game loads, so the first key press does not have to wait for it
const RATE = 48000, NOISE = new Float32Array(RATE * 2).map(() => Math.random() * 2 - 1), ECHO = [0, 1].map(() => new Float32Array(RATE * 1.9 | 0).map((_, i, a) => (Math.random() * 2 - 1) * (1 - i / a.length) ** 3.2));
export class Sound {
  constructor() { this.on = false; try { this.muted = localStorage.getItem('wickwood-mute') === '1'; } catch { this.muted = false; } this.last = {}; this.intensity = 0; this.step = 0; }
  start() {
    if (this.on) { this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; let c; try { c = this.ctx = new C(); } catch { return; } this.on = true;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .18;
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : .8; comp.connect(this.master).connect(c.destination); this.bus = c.createGain(); this.bus.connect(comp); this.music = c.createGain(); this.music.gain.value = (this.place ?? 'play') === 'play' ? .5 : 0; this.music.connect(comp); this.lull = c.createGain(); this.lull.gain.value = (this.place ?? 'play') === 'play' ? 0 : .95; this.lull.connect(comp); this.place ??= 'play'; this.nextL = c.currentTime + .5; this.barL = 0;
    const n = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0), pre = c.sampleRate === RATE; if (pre) d.set(NOISE); else for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 1.9, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); if (pre) { q.set(ECHO[k].subarray(0, q.length)); continue; } for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3.2; }
    const sat = this.sat = c.createWaveShaper(), cv = new Float32Array(257); for (let i = 0; i < 257; i++) cv[i] = Math.tanh((i / 128 - 1) * 2.4) / Math.tanh(2.4); sat.curve = cv; sat.connect(this.bus); // gentle drive for the big low hits
    this.verb = c.createConvolver(); this.verb.buffer = ir; const wet = c.createGain(); wet.gain.value = .26; this.verb.connect(wet).connect(comp);
    const w = c.createBufferSource(); w.buffer = n; w.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = .7; const g = c.createGain(); g.gain.value = .022; const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = .09; lg.gain.value = 170; l.connect(lg).connect(f.frequency); l.start(); w.connect(f).connect(g).connect(comp); w.start(); // forest wind
    this.next = c.currentTime + .2; this.timer = setInterval(() => this._score(), 120);
  }
  /** Title or fight: one score fades under the other. */
  scene(n) { this.place = n; if (!this.on) return; const t = this.ctx.currentTime, q = n !== 'play'; this.lull.gain.cancelScheduledValues(t); this.music.gain.cancelScheduledValues(t); this.lull.gain.setTargetAtTime(q ? .95 : 0, t, q ? .9 : .7); this.music.gain.setTargetAtTime(q ? 0 : .5, t, q ? .4 : 1.1); if (q) this.nextL = Math.max(this.nextL, t + .4); }
  gust() { if (this.on && this.ctx.state === 'running') { this.hiss(240, 620, 3.4, .05, { q: .8, a: 1.1, to: 200, out: this.lull }); this.hiss(1500, 2600, 2.6, .012, { q: .6, a: .9, to: 1200, out: this.lull }); } }
  /** Sound may only begin on a press or a click; this runs what waits as soon as it may. */
  unlock(fn) { this.start(); if (!this.on) return; if (this.ctx.state === 'running') fn(); else this.ctx.resume().then(fn, () => { }); }
  /** The film's score, a cue for every shot and one for each great moment: 0 clearing, 1 shrine, 2 gate, 3 the name, 4 thunder, 5 the eyes, 6 the crystal lets go. */
  film(n) {
    if (!this.on || this.ctx.state !== 'running') return; const out = this.lull, hz = m => 440 * 2 ** ((m - 69) / 12), T = (m, at, d, v, o = {}) => this.tone(hz(m), hz(m) * (o.bend || 1), d, v, { out, at, wet: 1, ...o }), H = (f0, f1, d, v, o = {}) => this.hiss(f0, f1, d, v, { out, wet: .8, ...o });
    const harp = (m, at, v = 1) => { T(m, at, 2.8, .066 * v, { type: 'triangle', a: .003 }); T(m + 12, at, 1.4, .021 * v); T(m + 19, at, .4, .008 * v); }, strings = (L, at, d, v, a = 1.1) => { for (const m of L) { T(m, at, d, v, { type: 'triangle', a }); this.hiss(hz(m) * 2, hz(m) * 2, d, v * .22, { out, at, a, q: 26, wet: 1 }); T(m + .06, at + .02, d, v * .3, { type: 'sawtooth', a: a * 1.2 }); } };
    if (n === 0) { strings([38, 45, 53], 0, 4.6, .045); T(26, 0, 4.4, .09, { a: 1 }); [62, 69, 74, 77, 76, 69, 65, 72].forEach((m, i) => harp(m, .35 + i * .4, .8)); H(260, 640, 3.6, .05, { q: .8, a: 1.2, to: 220 }); }
    if (n === 1) { strings([34, 46, 53, 62], 0, 4.4, .042); T(22, 0, 4.2, .09, { a: 1.2 }); [58, 62, 65, 69, 70, 74, 77, 81, 82, 86, 89, 93].forEach((m, i) => harp(m, .2 + i * .15, .55 + i * .05)); H(300, 3200, 2.1, .07, { q: 2.4, a: 1.9 }); T(46, .1, 2.1, .05, { type: 'sawtooth', a: 1.8, bend: 2 }); }
    if (n === 2) { strings([31, 38, 43, 46], 0, 4.4, .05, .5); T(19, 0, 4.2, .15, { a: .3 }); for (const [at, v] of [[0, 1], [.72, .55], [.9, .65], [1.45, 1], [2.17, .6], [2.35, .7], [2.9, 1]]) { this.tone(82, 34, .55, .34 * v, { out, at, curve: .2, wet: .5 }); this.hiss(500, 90, .25, .13 * v, { out, at, type: 'lowpass', wet: .5 }); } strings([55, 58, 62], 1.45, 2.6, .036, .35); T(61, 2.35, 1.6, .03, { type: 'sawtooth', a: .6 }); }
    if (n === 3) { strings([38, 50, 57, 62, 66, 69], 0, 6.4, .042, 1.2); T(26, 0, 6, .13, { a: .6 }); this.tone(74, 30, 1.2, .4, { out, curve: .4, wet: .6 }); [50, 57, 62, 66, 69, 74, 78, 81, 86, 90, 93].forEach((m, i) => harp(m, .25 + i * .075, .7)); [[66, 2.3], [69, 2.7], [74, 3.1], [73, 3.9], [74, 4.3], [78, 4.7], [81, 5.1]].forEach(([m, at]) => { harp(m, at, 1.05); T(m, at, 1.5, .02, { type: 'sawtooth', a: .18 }); }); strings([43, 55, 62, 71], 3.6, 5, .034, 1); }
    if (n === 4) { H(6000, 260, .5, .24, { type: 'lowpass' }); H(420, 55, 3, .3, { type: 'lowpass', a: .08 }); T(28, .02, 2.4, .2, { bend: .6 }); }
    if (n === 5) { T(38, 0, 2.6, .12, { type: 'sawtooth', a: .5, bend: .72 }); H(180, 900, 1.5, .2, { q: 1.6, a: .3, to: 240 }); [62, 65, 68, 71].forEach((m, i) => T(m, i * .02, 2.2, .024, { type: 'triangle', a: .3 })); }
    if (n === 6) { this.tone(110, 26, 1.7, .5, { out, curve: .6, wet: .6 }); H(4200, 500, 1.6, .16, { q: .8, a: .01 }); [70, 74, 77, 82, 86, 89, 94].forEach((m, i) => { T(m, i * .03, 3, .05, { type: 'triangle' }); T(m + 12, .02 + i * .03, 2, .018); }); }
  }
  /** The clearing at rest: a harp that takes its time, a low string under it, the fire. */
  _lull() {
    const c = this.ctx, hz = m => 440 * 2 ** ((m - 69) / 12), H = (m, at, v) => { const f = hz(m), o = { out: this.lull, at, wet: 1 }; this.tone(f, f, 3, .062 * v, { ...o, type: 'triangle', a: .003 }); this.tone(f * 2, f * 2, 1.5, .02 * v, o); this.tone(f * 3.01, f * 3.01, .45, .009 * v, o); };
    if (Math.random() < .3) this.crackle(1 + (Math.random() * 3 | 0), .3, .05, this.lull); if (this.nextL < c.currentTime - 1) this.nextL = c.currentTime + .1;
    while (this.nextL < c.currentTime + .3) {
      const n = this.barL++, B = [[38, 57, 64, 66, 69, 76], [35, 54, 61, 66, 69, 74], [43, 59, 62, 66, 71, 74], [33, 57, 62, 64, 71, 73], [38, 57, 62, 66, 73, 76], [40, 59, 64, 67, 71, 78], [43, 55, 62, 69, 71, 78], [45, 57, 64, 67, 73, 76]][n % 8], at = this.nextL - c.currentTime, turn = n % 8 > 3 ? [0, 1, 2, 4, 3, 5] : [0, 1, 2, 3, 4, 5];
      this.tone(hz(B[0]), hz(B[0]), 5.6, .05, { out: this.lull, type: 'triangle', a: 1.3, at, wet: 1 }); this.tone(hz(B[1]), hz(B[1]), 5.2, .02, { out: this.lull, a: 1.6, at, wet: 1 });
      turn.forEach((q, i) => { if (i < 2 || Math.random() < .84) H(B[q] + (i ? 0 : 12), at + .02 + i * .46 + (i > 3 ? .1 : 0) + rand(.03), (i ? .62 : .8) + rand(.2)); }); if (n % 2 && Math.random() < .7) H(B[5] + (Math.random() < .5 ? 5 : 7), at + 3.5 + rand(.1), .5); this.nextL += 4.9;
    }
  }
  mute(v = !this.muted) { this.muted = v; try { localStorage.setItem('wickwood-mute', v ? 1 : 0); } catch { } if (this.on) this.master.gain.setTargetAtTime(v ? 0 : .8, this.ctx.currentTime, .03); return v; }
  suspend(v) { if (this.on) v ? this.ctx.suspend() : this.ctx.resume(); }
  tone(f0, f1, dur, vol, { type = 'sine', at = 0, a = .004, out = this.bus, wet = .35, curve } = {}) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(Math.max(20, f0), t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + (curve || dur));
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(out); if (wet) { const s = c.createGain(); s.gain.value = wet; g.connect(s).connect(this.verb); } o.start(t); o.stop(t + dur + .02);
  }
  hiss(f0, f1, dur, vol, { type = 'bandpass', q = 1, at = 0, a = .004, wet = .3, to = 0, out = this.bus } = {}) {
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur * (to ? .38 : 1)); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g); g.connect(out); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w).connect(this.verb); } s.start(t, Math.random()); s.stop(t + dur + .02);
  }
  play(k, gap = .035, v = 0) {
    if (!this.on || this.ctx.state !== 'running') return; const t = this.ctx.currentTime; if (t - (this.last[k] ?? -9) < gap) return; this.last[k] = t; const p = rand(.93, 1.08), T = this.tone.bind(this), H = this.hiss.bind(this);
    ({
      fire: () => { H(500 * p, 1900, .22, .22, { q: .8 }); T(210 * p, 70, .2, .2, { type: 'triangle' }); },
      // The rush of air as it catches, a thump behind it
      cast: () => { H(700 * p, 3400, .2, .3, { q: .9, a: .002, to: 420 }); H(5200, 2600, .045, .16, { q: 1.2, a: .001, wet: .1 }); T(170 * p, 48, .16, .3, { curve: .1, out: this.sat, wet: .1 }); },
      lightning: () => { H(5200 * p, 1200, .13, .2, { q: 2.5 }); T(1500 * p, 180, .1, .07, { type: 'sawtooth' }); T(90, 50, .12, .16); },
      frost: () => { T(2100 * p, 1500, .2, .06, { type: 'triangle', wet: .8 }); T(3150 * p, 2500, .13, .035, { wet: .9 }); H(6500, 3200, .1, .08, { q: 3 }); },
      arcane: () => { T(330 * p, 610, .2, .1, { type: 'triangle', wet: .7 }); T(496 * p, 915, .24, .055, { wet: .8 }); H(900, 2400, .16, .05, { q: 4 }); },
      /* Hammer on steel: a dull thud under two bright, slightly wrong notes; v is how near */
      anvil: () => { T(1870 * p, 1850, .5, .05 * v, { type: 'triangle', wet: .5 }); T(2930 * p, 2915, .34, .026 * v, { wet: .5 }); T(4410 * p, 4380, .16, .014 * v, { wet: .3 }); T(210 * p, 90, .07, .09 * v); H(5200, 2400, .035, .06 * v, { q: 1.4, a: .001 }); },
      doves: () => { for (let i = 0; i < 9; i++) H(900 + i * 60, 420, .05, .05 * (.4 + v * .6) * (1 - i / 12), { q: 1.1, a: .004, at: i * .055 + Math.random() * .02, wet: .25 }); T(520 * p, 440, .12, .012, { type: 'triangle', at: .05, wet: .6 }); },
      // A boot through shallow water; something heavier falling in
      wade: () => { H(520 * p, 1500, .13, .11, { q: 1.1, a: .012, to: 420 }); H(1900 * p, 900, .16, .035, { q: 2.5, a: .03, at: .03, wet: .6 }); T(330 * p, 620, .07, .03, { at: .05, wet: .5 }); }, splash: () => { H(420 * p, 1700, .28, .12 + v * .16, { q: .8, a: .01, to: 380 }); H(3600, 1500, .34, .04 + v * .05, { q: 1, a: .04, at: .03, wet: .6 }); for (let i = 0; i < 4; i++) { const f = rand(500, 1100); T(f, f * 1.7, .06, .022, { at: .09 + i * .05 + Math.random() * .03, wet: .6 }); } },
      chime: () => { T(1318 * p, 1310, .42, .05, { type: 'triangle', wet: .9 }); T(1976 * p, 1968, .5, .034, { wet: .9, at: .025 }); T(2637 * p, 2630, .36, .02, { wet: .9, at: .05 }); T(300 * p, 90, .11, .12); H(3800, 900, .09, .07, { q: 2 }); },
      hit: () => { T(190 * p, 65, .1, .22, { type: 'triangle', wet: .1 }); H(2600 * p, 500, .06, .16, { wet: .1 }); },
      crit: () => { T(260 * p, 60, .16, .28, { type: 'triangle' }); T(1250 * p, 2100, .14, .06, { type: 'square', wet: .6 }); H(4200, 900, .1, .2); },
      kill: () => { H(900 * p, 160, .3, .2, { q: .7 }); T(420 * p, 90, .26, .12, { type: 'triangle' }); T(840 * p, 1250, .22, .035, { at: .04, wet: .9 }); },
      dash: () => { H(900 * p, 3600, .26, .2, { q: 1.1, a: .008, to: 500 }); T(170 * p, 330, .13, .06); },
      boom: () => { T(130 * p, 30, .6, .5, { curve: .3 }); H(900, 80, .5, .34, { type: 'lowpass' }); H(3000, 400, .16, .14); },
      thunder: () => { H(7000, 300, .3, .32, { type: 'lowpass' }); T(110 * p, 32, .5, .4, { curve: .25 }); H(400, 90, .7, .18, { type: 'lowpass', at: .05 }); },
      freeze: () => { for (let i = 0; i < 5; i++) T(1300 * p * (1 + i * .27), 1100 * (1 + i * .27), .3, .04, { type: 'triangle', at: i * .022, wet: 1 }); H(5200, 1700, .28, .15, { q: 1.4 }); },
      // Staff into stone, flash-frozen crystals, then the floor cracking
      frostnova: () => { T(115 * p, 28, .5, .62, { curve: .35, out: this.sat, wet: .2 }); T(230 * p, 60, .09, .2, { type: 'triangle', wet: .1 }); [2400, 3050, 3730, 4410, 5200].forEach((f, i) => { const at = .012 + i * .01; T(f * p, f * p * .985, .75 - i * .07, .042, { type: i % 2 ? 'triangle' : 'sine', at, wet: 1 }); T(f * p * 1.007, f * p * .99, .55 - i * .05, .022, { at: at + .03, wet: 1 }); }); H(3500, 3100, .09, .4, { q: 1.1, a: .001 }); H(5200, 7600, .55, .075, { type: 'highpass', at: .03, wet: .9 }); for (let i = 0; i < 7; i++) H(rand(2800, 5600), 2600, .022, .16, { q: 5, a: .001, at: .05 + rand(.3) }); },
      shatter: () => { H(3500 * p, 1500, .14, .42, { q: .8, a: .001 }); T(150 * p, 48, .16, .34, { type: 'triangle', out: this.sat }); for (let i = 0; i < 9; i++) { const f = rand(1700, 5400); T(f, f * .96, rand(.08, .3), .05, { type: 'triangle', at: i * .011 + rand(.02), wet: .9 }); } H(6400, 4200, .4, .09, { type: 'highpass', at: .04, wet: .8 }); },
      // Concussion, the rush of air, embers settling
      flamenova: () => { T(135 * p, 26, .62, .62, { curve: .4, out: this.sat, wet: .2 }); T(135 * p, 34, .3, .24, { type: 'triangle', curve: .25, out: this.sat }); H(180, 950 * p, .85, .55, { q: 1.3, a: .03, to: 240 }); H(120, 480, .7, .34, { type: 'lowpass', a: .02, to: 90 }); this.crackle(16, .6, .2); },
      fireball: () => { T(135 * p, 34, .3, .36, { curve: .22, out: this.sat }); H(180, 950 * p, .38, .34, { q: 1.2, a: .008, to: 240 }); this.crackle(7, .4, .14); },
      burn: () => this.crackle(3, .12, .07),
      vortex: () => { T(70, 190 * p, 1.1, .16, { type: 'sawtooth', a: .15, wet: .8 }); H(220, 1200, 1.2, .13, { q: 3, a: .2 }); },
      react: () => { T(100, 28, .75, .5, { curve: .35 }); [523, 784, 1175, 1568].forEach((f, i) => T(f * p, f * p, .5, .05, { type: 'triangle', at: i * .035, wet: 1 })); H(4600, 500, .3, .26); },
      tele: () => { T(150 * p, 235, .48, .05, { type: 'triangle', a: .22, wet: .7 }); T(152 * p, 240, .48, .035, { type: 'sawtooth', a: .3, wet: .4 }); },
      portcullis: () => { for (let i = 0; i < 9; i++) { T(rand(520, 900), 380, .05, .035, { type: 'square', at: i * .085, wet: .5 }); H(rand(2600, 4200), 1800, .05, .11, { q: 6, at: i * .085 + .02 }); } H(140, 90, .95, .5, { type: 'lowpass' }); T(52, 40, .95, .3, {}); T(88, 58, .3, .4, { at: .78 }); },
      gatefall: () => { for (let i = 0; i < 6; i++) H(rand(2200, 3600), 1500, .05, .08, { q: 6, at: i * .12 }); H(120, 80, .85, .3, { type: 'lowpass' }); T(92, 30, .5, .55, { at: .84, curve: .2 }); H(900, 200, .25, .3, { at: .84 }); },
      door: () => { T(210, 300, .22, .05, { type: 'sawtooth', wet: .5 }); T(260, 190, .2, .04, { type: 'sawtooth', at: .16 }); H(300, 140, .3, .18, { type: 'lowpass', at: .1 }); T(110, 70, .12, .22, { at: .02 }); },
      slam: () => { T(95 * p, 27, .55, .55, { curve: .22 }); H(600, 70, .4, .36, { type: 'lowpass' }); },
      hurt: () => { T(300 * p, 90, .25, .24, { type: 'sawtooth' }); T(82, 40, .3, .4); H(1500, 300, .14, .16); },
      element: () => { T(440 * p, 660, .14, .07, { type: 'triangle', wet: .7 }); T(880 * p, 1320, .2, .035, { at: .05, wet: .9 }); },
      crack: () => { H(1500 * p, 260, .13, .34, { q: .9, a: .001 }); T(170 * p, 62, .12, .26, { type: 'triangle', out: this.sat }); for (let i = 0; i < 5; i++) { T(rand(210, 520), rand(110, 190), .07, .1, { type: 'triangle', at: .02 + i * .032 }); H(rand(900, 2200), 500, .04, .1, { q: 2, at: .03 + i * .04 }); } },
      clank: () => { for (const [f, at] of [[1240, .05], [1870, .055], [2630, .06], [1240, .24], [1870, .245]]) T(f * p, f * p * .985, .22, at > .2 ? .018 : .035, { type: 'triangle', at, wet: .5 }); },
      cue: () => { T(1760 * p, 1980, .1, .05, { type: 'triangle', wet: .5 }); T(2640 * p, 2790, .12, .025, { at: .02, wet: .8 }); },
      gatherfoe: () => { T(196 * p, 392, .75, .04, { type: 'sawtooth', a: .5, wet: .8 }); T(294 * p, 588, .75, .035, { type: 'triangle', a: .45, wet: .9 }); },
      perfect: () => { [1047, 1568, 2093, 3136].forEach((f, i) => T(f, f * 1.003, .5 - i * .06, .06 - i * .008, { type: i % 2 ? 'sine' : 'triangle', at: i * .028, wet: 1 })); H(900, 4200, .16, .12, { q: 1.4, a: .01 }); },
      pot: () => { for (let i = 0; i < 6; i++) T(rand(1300, 3800), rand(900, 1600), .09, .055, { type: 'triangle', at: i * .024 }); H(3600, 900, .12, .2); },
      heal: () => [523, 659, 784].forEach((f, i) => T(f, f, .35, .055, { at: i * .06, wet: .9 })),
      ready: () => [659, 988].forEach((f, i) => T(f, f, .4, .06, { type: 'triangle', at: i * .08, wet: 1 })),
      // Loot: a duller knock for plain things, a rising bell chord for fine ones, brass and a deep bell for a legend
      loot0: () => { T(330 * p, 300, .12, .07, { type: 'triangle' }); H(1500, 700, .05, .06); }, loot1: () => [587, 784].forEach((f, i) => T(f, f, .4, .05, { type: 'triangle', at: i * .06, wet: .9 })), loot2: () => [659, 880, 1319].forEach((f, i) => { T(f, f, .6, .05, { type: 'triangle', at: i * .06, wet: 1 }); T(f * 2.01, f * 2, .35, .016, { at: i * .06, wet: 1 }); }),
      loot3: () => { [554, 740, 988, 1480].forEach((f, i) => { T(f, f, .9, .055, { type: 'triangle', at: i * .065, wet: 1 }); T(f * 1.5, f * 1.5, .6, .018, { at: .03 + i * .065, wet: 1 }); }); T(139, 138, .9, .12, { wet: .8 }); },
      loot4: () => { [98, 147, 196, 247].forEach(f => T(f, f, 2.2, .075, { type: 'triangle', a: .02, wet: .9 })); T(98, 97, 2.4, .2, { wet: .6 }); [784, 988, 1175, 1568, 1976, 2349].forEach((f, i) => { T(f, f, 1.5, .055, { type: 'triangle', at: .08 + i * .075, wet: 1 }); T(f * 2.005, f * 2, .8, .018, { at: .1 + i * .075, wet: 1 }); }); H(4200, 8200, 1.1, .05, { type: 'highpass', at: .05, a: .2, wet: 1 }); },
      toss: () => H(700 * p, 1900, .16, .07, { q: 1.2, a: .02 }), coin: () => { const f = 2300 * p; T(f, f * .99, .13, .035, { type: 'triangle', wet: .5 }); T(f * 1.49, f * 1.48, .2, .024, { at: .02, wet: .7 }); }, take: () => { H(1300 * p, 2600, .1, .09, { q: 1 }); T(523 * p, 784, .12, .05, { type: 'triangle', wet: .5 }); },
      equip: () => { H(900 * p, 2400, .09, .16, { q: .9 }); T(240 * p, 150, .1, .14, { type: 'triangle', wet: .1 }); T(1760, 1750, .3, .03, { at: .05, wet: .9 }); }, chest: () => { T(120 * p, 70, .16, .3, { type: 'triangle', out: this.sat }); for (let i = 0; i < 5; i++) T(rand(170, 260), rand(120, 190), .07, .05, { type: 'sawtooth', at: .08 + i * .055, wet: .2 }); H(500, 1300, .4, .09, { q: 2, at: .1, a: .1 }); [392, 523, 784].forEach((f, i) => T(f, f, .8, .045, { type: 'triangle', at: .42 + i * .07, wet: 1 })); },
      // A level gained: brass opens a chord, bells climb over it, a deep drum under
      level: () => { [[0, 196], [0, 294], [.16, 247], [.16, 370], [.34, 294], [.34, 392], [.34, 494]].forEach(([at, f]) => { T(f, f, at < .3 ? .3 : 1.9, .07, { type: 'sawtooth', at, a: .03, wet: .8 }); T(f * 1.003, f, at < .3 ? .3 : 1.9, .06, { type: 'triangle', at, a: .03, wet: .9 }); }); [784, 988, 1175, 1568, 1976, 2349].forEach((f, i) => T(f, f, 1.3, .045, { type: 'triangle', at: .36 + i * .07, wet: 1 })); T(98, 49, .7, .4, { wet: .4 }); T(98, 49, 1.6, .4, { at: .34, wet: .6 }); H(3000, 9000, 1.5, .05, { type: 'highpass', at: .3, a: .3, wet: 1 }); },
      mote: () => T(1320 * p, 1760, .09, .018, { type: 'triangle', wet: .8 }), learn: () => { const m = [1, 1.125, 1.25, 1.5, 1.6875, 2][v] || 1; T(196 * m, 196 * m, .7, .1, { type: 'triangle', wet: .7 }); if (v > 3) T(98 * m, 97 * m, 1.6, .12, { type: 'triangle', wet: .9 }); if (v > 4) [1760, 2349, 2637, 3520].forEach((f, i) => T(f, f, 1.5, .03, { at: .24 + i * .07, wet: 1 })); [587 * m, 880 * m, 1175 * m].forEach((f, i) => T(f, f, .8, .05, { type: 'triangle', at: .03 + i * .06, wet: 1 })); H(1600, 5200, .3, .06, { a: .04, wet: .8 }); }, ice: () => { T(2100 * p, 1500, .12, .06, { type: 'triangle', wet: .6 }); H(5200, 2600, .1, .12, { q: 1.5 }); },
      blink: () => { T(300, 1500, .13, .12, { wet: .7 }); T(1500, 260, .22, .1, { at: .1, type: 'triangle', wet: .9 }); H(600, 5200, .16, .16, { q: 2 }); H(5200, 700, .25, .12, { q: 2, at: .11, wet: .8 }); [1568, 2093, 2637, 3136].forEach((f, i) => T(f * p, f * p, .7, .03, { type: 'triangle', at: .13 + i * .03, wet: 1 })); },
      // The talent spells
      portal: () => { H(140, 1100, .5, .3, { q: 1.1, a: .16, to: 300 }); T(62, 124, .55, .22, { type: 'sawtooth', a: .14, wet: .7 }); T(311, 466, .6, .05, { type: 'triangle', a: .18, wet: 1 }); },
      fall: () => { H(850 * p, 240, v ? .52 : .44, v ? .3 : .19, { q: 5, a: .06, wet: .5 }); H(2100 * p, 500, .42, .06, { q: 9, a: .08, wet: .8 }); H(160, 420, .45, .12, { type: 'lowpass', a: .2 }); },
      impact: () => { if (v) { T(70, 20, 1.3, .55, { curve: .5, out: this.sat, wet: .3 }); this.crackle(7, .9, .1); } T(125 * p, 24, .75, .6, { curve: .3, out: this.sat, wet: .25 }); T(190 * p, 48, .13, .26, { type: 'triangle', out: this.sat, wet: .1 }); H(1500, 70, .6, .36, { type: 'lowpass' }); H(3600 * p, 700, .12, .14, { a: .001 }); this.crackle(4, .4, .1); },
      coil: () => { H(1200, 6800, .16, .13, { q: 5, a: .1 }); T(220, 1700, .16, .05, { type: 'sawtooth', a: .1 }); },
      // Each leap a step higher: 1800 to 3600 Hz over eight of them
      snap: () => { const f = 1800 * 2 ** (Math.min(v, 8) / 8); H(f * 2.2, f * .5, .09, .3, { q: 1.6, a: .001 }); T(f, f * .32, .075, .1, { type: 'sawtooth', a: .001 }); T(f * 1.5, f * 1.48, .22, .03, { type: 'triangle', wet: .9 }); T(120, 46, .1, .22, { wet: .1 }); },
      fan: () => { [784, 988, 1175, 1480, 1760, 2217].forEach((f, i) => T(f * p, f * p, .7, .035, { type: 'triangle', at: i * .045, wet: 1 })); H(2400, 7200, .4, .08, { q: 1.6, a: .12, wet: .8 }); },
      splinter: () => { for (let i = 0; i < 4; i++) { const f = rand(2300, 5600); T(f, f * .97, rand(.1, .32), .042, { type: 'triangle', at: i * .012, wet: .9 }); } H(5600 * p, 2600, .07, .16, { q: 1.2, a: .001 }); T(240 * p, 90, .06, .12, { wet: .1 }); },
      aegisbreak: () => { T(120, 26, .6, .6, { curve: .35, out: this.sat, wet: .25 }); H(4200, 1300, .2, .5, { q: .7, a: .001 }); H(7800, 3600, .8, .14, { type: 'highpass', at: .03, wet: .9 }); for (let i = 0; i < 18; i++) { const f = rand(1500, 6200); T(f, f * .96, rand(.1, .6), .045, { type: 'triangle', at: i * .02 + rand(.03), wet: 1 }); } },
      gather: () => { H(300, 3400, .3, .16, { q: 2.4, a: .22, wet: .9 }); T(130, 392, .3, .1, { type: 'triangle', a: .2, wet: .9 }); T(1046, 2093, .3, .03, { a: .2, wet: 1 }); },
      merge: () => { T(74, 19, 1.5, .75, { curve: .9, out: this.sat, wet: .5 }); T(148, 30, .6, .34, { curve: .35, out: this.sat }); H(1900, 60, .95, .32, { type: 'lowpass', wet: .7 }); [196, 294, 392, 587, 880].forEach((f, i) => T(f, f * 1.003, 1.8, .035, { type: 'triangle', at: .05 + i * .035, a: .02, wet: 1 })); H(5200, 900, .5, .09, { q: 2, at: .03, wet: 1 }); },
      ui: () => T(740 * p, 990, .07, .05, { type: 'triangle' }), relic: () => [392, 523, 659, 784, 1046].forEach((f, i) => T(f, f, .6, .06, { type: 'triangle', at: i * .07, wet: 1 })),
      wave: () => { [147, 220, 294].forEach((f, i) => T(f, f, 1.5, .08, { type: 'triangle', at: i * .12, a: .05, wet: 1 })); T(49, 45, 1.6, .28, { a: .05 }); },
      roar: () => { T(125 * p, 40, 1.4, .36, { type: 'sawtooth', a: .1, wet: .9 }); T(83 * p, 34, 1.5, .4, { a: .1 }); H(700, 160, 1.3, .3, { q: 1.2, a: .1, wet: .8 }); },
      // Each old power has a cry of its own. A great tree: groaning timber, hot breath, sparks
      voiceAutumn: () => { T(92 * p, 41, 1.3, .3, { type: 'sawtooth', a: .12, wet: .7 }); T(61 * p, 36, 1.4, .36, { a: .1, out: this.sat, wet: .4 }); H(260, 620, 1.2, .24, { q: 1.4, a: .16, to: 150, wet: .7 }); for (let i = 0; i < 9; i++) { const f = rand(120, 210); T(f, f * .7, .06, .075, { type: 'triangle', at: .1 + i * .085 + rand(.03), wet: .5 }); } this.crackle(9, 1, .1); },
      // A dead king: a cold horn in open fifths, a breath through teeth, frost ringing after
      voiceFrost: () => { [[110, .13], [165, .09], [220.8, .06]].forEach(([f, k]) => { T(f * p, f * .84, 1.25, k, { type: 'triangle', a: .16, wet: 1 }); T(f * p * 1.006, f * .85, 1.2, k * .32, { type: 'sawtooth', a: .22, wet: .9 }); }); T(55 * p, 44, 1.3, .24, { a: .12, wet: .5 }); H(2600, 5200, 1.1, .07, { q: 1.6, a: .3, to: 1800, wet: 1 }); [2093, 2794, 3520].forEach((f, i) => T(f * p, f * .97, .7, .02, { type: 'triangle', at: .45 + i * .11, wet: 1 })); },
      // A bird the size of a storm: a scream that breaks and falls, wings of wind, thunder behind the hills
      voiceStorm: () => { T(620 * p, 1180, .2, .075, { type: 'triangle', a: .05, wet: .9 }); T(1180 * p, 430, .85, .1, { type: 'triangle', at: .15, a: .03, wet: 1 }); T(1192 * p, 424, .8, .026, { type: 'sawtooth', at: .16, a: .05, wet: 1 }); H(1700, 3000, .9, .1, { q: 5, at: .1, a: .08, to: 900, wet: .9 }); H(300, 900, 1.2, .16, { q: .9, a: .2, to: 220, wet: .6 }); H(260, 60, 1.4, .3, { type: 'lowpass', at: .12, a: .1, wet: .5 }); T(70 * p, 34, 1.1, .24, { at: .12, a: .05 }); },
      // Many voices on one word, drawn in backwards, that slides off its own chord
      voiceAstral: () => { [130.8, 196, 233.1, 311.1, 415.3].forEach((f, i) => { T(f * p, f * (i % 2 ? .89 : 1.06), 1.3, .062 - i * .006, { type: 'triangle', a: .34, wet: 1 }); T(f * p * 1.009, f * (i % 2 ? .9 : 1.05), 1.25, .013, { type: 'sawtooth', a: .4, wet: 1 }); }); T(49, 65, 1.3, .24, { a: .3, wet: .6 }); H(500, 2400, 1.1, .08, { q: 3, a: .5, to: 700, wet: 1 }); [1244, 1661, 2217].forEach((f, i) => T(f * p, f * 1.01, .9, .02, { at: .6 + i * .09, wet: 1 })); },
      // A phase seal: a strain, the stone giving way, a deep bell and its pieces
      seal: () => { T(180, 520, .16, .04, { type: 'sawtooth', a: .13, wet: .6 }); H(2600 * p, 420, .16, .34, { q: .8, at: .14, a: .001 }); T(120 * p, 30, .7, .46, { at: .14, curve: .4, out: this.sat, wet: .3 }); [[98, .1], [233, .055], [294, .04], [466, .026]].forEach(([f, k]) => T(f, f * .985, 1.7, k, { type: 'triangle', at: .15, wet: 1 })); for (let i = 0; i < 10; i++) { const f = rand(1500, 4600); T(f, f * .96, rand(.08, .35), .034, { type: 'triangle', at: .17 + i * .028 + rand(.03), wet: .9 }); } H(5200, 2600, .5, .05, { at: .18, wet: .9 }); },
      // Its balance is gone: strike now
      poise: () => { T(150 * p, 58, .14, .24, { type: 'triangle', out: this.sat, wet: .1 }); H(3600 * p, 1600, .06, .12, { q: 1.3, a: .001 }); [988, 1480, 1976].forEach((f, i) => T(f, f * 1.002, .42 - i * .07, .055 - i * .012, { type: 'triangle', at: .02 + i * .03, wet: .8 })); },
      // A fine piece comes to rest: a soft knock and a bell; more bells and more depth for each tier
      dropRare: () => { T(260 * p, 120, .1, .14, { type: 'triangle', wet: .2 }); [784, 1175].forEach((f, i) => T(f, f, .55, .042, { type: 'triangle', at: .03 + i * .06, wet: 1 })); H(2400, 1200, .05, .05); },
      dropEpic: () => { T(190 * p, 78, .16, .22, { type: 'triangle', out: this.sat, wet: .3 }); [659, 988, 1319, 1760].forEach((f, i) => { T(f, f, .8, .042, { type: 'triangle', at: .03 + i * .055, wet: 1 }); T(f * 2.006, f * 2, .4, .011, { at: .04 + i * .055, wet: 1 }); }); T(165, 164, .9, .08, { a: .01, wet: .9 }); H(3600, 6200, .5, .03, { type: 'highpass', at: .05, a: .1, wet: 1 }); },
      dropLegend: () => { T(110 * p, 36, .5, .4, { curve: .3, out: this.sat, wet: .4 }); H(900, 140, .3, .16, { type: 'lowpass' }); [147, 220, 294].forEach(f => T(f, f, 1.9, .06, { type: 'triangle', at: .04, a: .03, wet: .9 })); T(73.4, 73, 2, .16, { at: .04, a: .02, wet: .6 }); [587, 880, 1175, 1480, 1760, 2349].forEach((f, i) => { T(f, f, 1.3, .042, { type: 'triangle', at: .1 + i * .07, wet: 1 }); T(f * 2.005, f * 2, .6, .012, { at: .12 + i * .07, wet: 1 }); }); H(4200, 7800, 1, .035, { type: 'highpass', at: .1, a: .25, wet: 1 }); },
      deny: () => T(160, 120, .1, .08, { type: 'square', wet: 0 }), death: () => { T(220, 40, 1.8, .3, { type: 'triangle', wet: 1 }); [330, 262, 196].forEach((f, i) => T(f, f * .97, 1.2, .08, { at: .2 + i * .28, wet: 1 })); }
    })[k]?.();
  }
  /** Hot embers: a scatter of very short filtered pops. */
  crackle(n, span, vol, out = this.bus) { for (let i = 0; i < n; i++) { const f = rand(1800, 4500), q = Math.random(); this.hiss(f, f * .8, rand(.007, .02), vol * rand(.4, 1) * (1 - q * .55), { q: 4, a: .0008, at: .05 + q * span, wet: .25, out }); } }
  _score() { // slow dorian harp; a drum pulse joins as the fight intensifies
    if (this.ctx.state !== 'running') return; if (this.place === 'film') { if (Math.random() < .3) this.crackle(1 + (Math.random() * 3 | 0), .3, .05, this.lull); return; } if (this.place === 'title') return this._lull(); const c = this.ctx, bpm = 74, d = 60 / bpm / 2; if (this.next < c.currentTime - 1) this.next = c.currentTime;
    while (this.next < c.currentTime + .3) {
      const s = this.step++, at = this.next - c.currentTime, bar = s >> 4, root = [146.8, 130.8, 174.6, 110][bar % 4], sc = [1, 9 / 8, 6 / 5, 3 / 2, 5 / 3, 2, 9 / 4, 12 / 5], o = { out: this.music, wet: 1 };
      if (s % 16 === 0) for (const m of [.5, 1, 1.5, 2.4]) this.tone(root * m, root * m * 1.002, d * 17, .045, { ...o, type: 'triangle', a: 1.1, at });
      if (Math.random() < (s % 2 ? .26 : .5)) this._pluck(root * 2 * sc[Math.random() * 8 | 0], at);
      const k = clamp(this.intensity); if (k > .1) { if (s % 8 === 0 || (s % 8 === 5 && k > .5)) this.tone(86, 38, .3, .3 * k, { out: this.music, at, wet: .3 }); if (s % 4 === 2) this.tone(root / 2, root / 2, .24, .13 * k, { out: this.music, type: 'triangle', at, wet: .1 }); if (k > .75 && s % 2) this.tone(root / 2 * 1.5, root / 2 * 1.5, .12, .07, { out: this.music, type: 'triangle', at, wet: .1 }); }
      this.next += d;
    }
  }
  _pluck(f, at) { this.tone(f, f, 1.6, .042, { type: 'triangle', at, out: this.music, wet: 1 }); this.tone(f * 2.004, f * 2, .7, .014, { at, out: this.music, wet: 1 }); }
}
