// The score: five moods over one clock, played by the orchestra next door. Town and tavern, the open country, ruins and caves, the skirmish, the great fight; each grows out of the last.
import { rand, clamp } from '../engine/util.js';
import { Orchestra } from './orchestra.js';

const pick = L => L[Math.random() * L.length | 0];
const DORIAN = [0, 2, 3, 5, 7, 9, 10], MINOR = [0, 2, 3, 5, 7, 8, 10], LYDIAN = [0, 2, 4, 6, 7, 9, 11], MAJOR = [0, 2, 4, 5, 7, 9, 11], PHRYG = [0, 1, 3, 5, 7, 8, 10], HARM = [0, 2, 3, 5, 7, 8, 11];
/** Every land has a home note, a mode, four chords (steps of the mode) and a pace. */
const LAND = {
  home: [50, DORIAN, [0, 6, 2, 4], 72], town: [50, MAJOR, [0, 5, 3, 4], 84], autumn: [48, PHRYG, [0, 1, 0, 6], 76], frost: [47, MINOR, [0, 5, 2, 6], 62], storm: [48, MINOR, [0, 3, 5, 4], 80], astral: [53, LYDIAN, [0, 1, 4, 1], 60], tide: [46, DORIAN, [0, 3, 6, 0], 64], gild: [50, PHRYG, [0, 1, 6, 0], 74], peak: [49, MINOR, [0, 5, 3, 6], 58],
  terraces: [45, PHRYG, [0, 1, 5, 6], 70], crags: [49, DORIAN, [0, 3, 4, 6], 88], canopy: [52, DORIAN, [0, 3, 6, 4], 78], starstair: [54, LYDIAN, [0, 4, 1, 5], 54],
  foundry: [43, PHRYG, [0, 1, 0, 4], 92], vaults: [44, HARM, [0, 5, 3, 4], 50], hour: [47, LYDIAN, [0, 1, 6, 1], 66]
};
/** Every great foe has a key, a mode, a riff in sixteenths (steps, null is a rest), chords and a pace. */
const LORD = {
  stag: [50, MINOR, [0, null, 0, 2, 0, null, 4, 2], [0, 5, 3, 4], 126],
  autumn: [48, PHRYG, [0, 0, null, 1, 0, null, 3, 1], [0, 1, 5, 6], 118],
  frost: [47, MINOR, [0, null, 4, null, 2, null, 4, 5], [0, 5, 2, 6], 108],
  storm: [48, HARM, [0, 2, 4, 2, 5, 4, 2, 4], [0, 3, 5, 4], 144],
  astral: [53, LYDIAN, [0, 4, 1, 4, 3, 4, 1, 6], [0, 1, 2, 1], 112],
  tide: [45, DORIAN, [0, null, 2, 4, 6, 4, 2, null], [0, 3, 6, 4], 116],
  gild: [43, HARM, [0, 0, 4, 0, 5, 4, 2, 1], [0, 3, 4, 0], 122],
  peak: [37, PHRYG, [0, null, 0, 0, 1, null, 0, 3], [0, 1, 5, 0], 104]
};
/** Tunes: [step of the mode, sixteenths], eight bars each. */
const R = null, TUNE = {
  town: [[4, 6], [5, 2], [4, 4], [2, 4], [5, 8], [4, 4], [2, 4], [3, 6], [4, 2], [5, 4], [3, 4], [4, 12], [R, 4], [7, 6], [6, 2], [5, 4], [4, 4], [5, 6], [4, 2], [2, 8], [3, 4], [2, 4], [1, 4], [3, 4], [1, 12], [R, 4]],
  home: [[0, 6], [2, 2], [4, 8], [6, 6], [5, 2], [3, 8], [4, 6], [2, 2], [6, 8], [4, 12], [R, 4], [7, 6], [6, 2], [4, 8], [6, 4], [5, 4], [3, 8], [2, 6], [3, 2], [4, 8], [1, 12], [R, 4]],
  under: [[2, 16], [0, 16], [3, 8], [2, 8], [1, 16], [4, 16], [2, 16], [0, 8], [3, 8], [1, 14], [R, 2]]
}, SCORED = Object.fromEntries(Object.entries(TUNE).map(([k, L]) => { const m = new Map(); let at = 0; for (const [n, d] of L) { if (n !== R) m.set(at, [n, d]); at += d; } return [k, m]; }));
const LEVEL = { calm: 1.05, wild: .95, dark: 1, fight: .86, boss: .8 }, SOFT = new Set(['calm', 'wild', 'dark']);

export class Score extends Orchestra {
  constructor(sound) { super(); this.s = sound; this.mood = null; this.step = 0; this.next = 0; this.land = 'home'; this.lord = null; this.phase = 1; }
  /** Called once the context is there: one fader for every mood, five seats across the stage, and an echo for the plucked strings. */
  open(c, out) {
    this.tune(c, this.s); this.out = out; this.next = c.currentTime + .2; this.lay = {}; const pan = v => { const p = c.createStereoPanner(); p.pan.value = v; return p; };
    for (const k in LEVEL) { const g = c.createGain(), h = c.createGain(); g.gain.value = h.gain.value = 0; g.connect(out); h.connect(this.s.hall); const side = [-.62, .62, 0, -.3, .3].map(v => { const p = pan(v); p.connect(g); return p; }); this.lay[k] = { g, h, side }; }
    const d = c.createDelay(1.2), f = c.createGain(), lp = c.createBiquadFilter(), p = pan(.45); d.delayTime.value = .42; f.gain.value = .3; lp.type = 'lowpass'; lp.frequency.value = 1900; d.connect(lp).connect(f).connect(d); lp.connect(p).connect(out); this.echo = c.createGain(); this.echo.gain.value = .26; this.echo.connect(d); this.dly = d;
  }
  /** Which mood, which land, which foe. The quiet ones take two and a half seconds to grow into each other; steel does not wait. */
  set(mood, land, lord, phase = 1) {
    land = LAND[land] ? land : 'home'; this.phase = phase; const key = mood === 'boss' ? 'boss' + lord : mood + (SOFT.has(mood) ? land : ''); if (key === this.key) { this.hope = null; if (!SOFT.has(mood)) this.land = land; return; }
    const now = this.c ? this.c.currentTime : 0; if (this.c && SOFT.has(mood) && SOFT.has(this.mood)) { if (this.hope !== key) { this.hope = key; this.hopeT = now; } if (now - this.hopeT < 1.2) return; } /* a step over a threshold and back is not a new place */
    const was = this.mood; this.hope = null; this.key = key; this.land = land; this.mood = mood; this.lord = LORD[lord] ? lord : 'stag'; if (!this.c) return;
    const quick = mood === 'fight' || mood === 'boss'; for (const k in this.lay) for (const n of [this.lay[k].g, this.lay[k].h]) n.gain.setTargetAtTime(k === mood ? LEVEL[k] : 0, now, k === mood ? (quick ? .2 : was === 'fight' || was === 'boss' ? .3 : .85) : quick ? .4 : .85);
    if (quick && was !== 'fight') { this.step = 0; this.next = now + .3; const L = this.lay[mood]; this.taiko(now + .02, 1.1, L, L.h); if (mood === 'boss') { this.cymbal(0, 2.6, .05); this.brassChord(now + .1, [0, 4, 7], 1.6, .05); } } else if (!was || was === 'boss' || was === 'fight') { this.step = 0; this.next = now + .3; if (was) this.resolve(now + .05); } else this.step = Math.ceil(this.step / 16) * 16;
  }
  get now() { return this.mood === 'boss' ? LORD[this.lord] : LAND[this.land]; }
  brassChord(t, L, d, v) { const [root, mode] = this.now, l = this.lay[this.mood]; for (const n of L) this.brass(this.at(root < 44 ? root + 12 : root, mode, n), t, d, v, l, l.h); }
  /** The last blow has fallen: horns and strings open on the home chord, and a harp runs up through it. */
  resolve(t) { const [root, mode] = this.now, l = this.lay[this.mood], N = n => this.at(root, mode, n); this.brassChord(t, [0, 4, 7], 2.2, .036); for (const n of [0, 4, 9, 11]) this.bowed(N(n), t, 3.4, .036, l, l.h, { a: .5, r: 1.8 }); this.timpani(N(0) - 12, t, .13, l, l.h); [0, 2, 4, 7, 9, 11, 14, 16, 18, 21].forEach((n, i) => this.pluck('harp', N(n), t + .25 + i * .075, .09, l.side[3 + i % 2], l.h, .9)); this.next = t + 60 / this.now[3] * 4; }
  cymbal(at, d, v) { const L = this.lay[this.mood], t = this.next + at; this.burst(t, d, v, 'highpass', 5200, .4, L.side[0], L.h, .5, .004, 3600); this.burst(t, d * .8, v, 'highpass', 6100, .4, L.side[1], L.h, .5, .006, 4200); }
  swell(at, d, v) { const L = this.lay[this.mood]; this.burst(this.next + at, .12, v, 'bandpass', 900, .7, L.side[2], L.h, .7, d, 5200); }
  /** Note n of a mode, counted on through the octaves. */
  at(root, mode, n) { const q = Math.floor(n / 7); return root + q * 12 + mode[n - q * 7]; }
  tick() {
    const c = this.c; if (!c || !this.mood) return; if (this.next < c.currentTime - 1) this.next = c.currentTime + .05;
    while (this.next < c.currentTime + .3) {
      const M = this.mood, boss = M === 'boss', fight = M === 'fight', dark = M === 'dark', D = this.now, mode = dark ? MINOR : D[1], bpm = boss ? D[4] * (1 + (this.phase - 1) * .045) : fight ? Math.max(108, D[3] * 1.5) : dark ? 66 : D[3], d = 60 / bpm / 4, s = this.step++, i = s % 16, bar = s / 16 | 0, chords = dark ? [0, 5, 3, 4] : boss ? D[3] : D[2], ch = chords[(boss || fight || dark ? bar >> 1 : bar) % 4], root = D[0] + (boss && this.phase > 2 ? 2 : 0), N = n => this.at(root, mode, ch + n), S = n => this.at(root, mode, n), L = this.lay[M], t = this.next;
      this.dly.delayTime.setTargetAtTime(Math.min(1.1, d * 6), t, .4); this[boss ? 'war' : fight ? 'fray' : dark ? 'gloom' : M === 'calm' ? 'hearth' : 'roam'](i, bar, d, N, S, L, t, D[2]); this.next += d;
    }
  }
  string(kind, m, t, v, L, hard, wet = .6) { const g = this.pluck(kind, m, t, v, L.side[m % 2 ? 3 : 4], L.h, wet, hard); g.connect(this.echo); }
  /** Town, tavern and the clearing by the fire: a lute keeps the time, a harp answers, a wooden flute has the tune, and a cello takes it over. */
  hearth(i, bar, d, N, S, L, t) {
    const town = this.land === 'town', half = bar >> 3 & 1, at = (bar % 8) * 16 + i; if (i % 2 === 0) { const n = [0, 4, 7, 9, 11, 9, 7, 4][i / 2]; if (i === 0 || Math.random() < .93) this.string('lute', N(n), t + rand(.014), (i === 0 ? .2 : i === 8 ? .15 : .105) * rand(.85, 1.1), L, i % 8 ? .4 : .65, .4); }
    if (i === 0) { for (const [n, v] of [[0, .02], [4, .018], [9, .016]]) this.bowed(N(n), t, d * 15, v, L, L.h, { a: d * 5, lo: 420, hi: 1500, r: 1.2 }); this.bowed(N(0) - 12, t, d * 14, .034, L, L.h, { wave: 'cello', a: .35, lo: 260, hi: 620, mid: true, r: .8 }); }
    const f = SCORED[town ? 'town' : 'home'].get(at), u = SCORED.under.get(at); if (f && !half) this.flute(S(f[0]) + 12, t + rand(.02), d * f[1] * .94, town ? .05 : .042, L, L.h); if (u && half) this.bowed(S(u[0]), t, d * u[1] * .95, .058, L, L.h, { wave: 'cello', a: .18, lo: 500, hi: 1500, mid: true, r: .3, wet: .7 });
    if (half ? i % 4 === 2 && Math.random() < .7 : bar % 4 === 3 && i >= 8) this.string('harp', N(half ? pick([11, 14, 16]) : 7 + (i - 8) * 1), t + rand(.01), .075, L, .5, .9); if (town && i % 8 === 4) this.burst(t, .04, .012, 'bandpass', 2600, 1.4, L.side[4], L.h, .2);
  }
  /** Out in the open: strings that rise and fall like hills, a horn a valley away, now and then a harp. */
  roam(i, bar, d, N, S, L, t) {
    const cold = this.land === 'peak' || this.land === 'frost'; if (i === 0) { const D = d * 15.5; for (const [n, v] of [[0, .036], [4, .034], [9, .03]]) this.bowed(N(n), t, D, v, L, L.h, { a: D * .45, lo: 360, hi: cold ? 1500 : 1900, r: 1.9, wet: .8 }); if (bar % 2) this.bowed(N(14), t + d * 4, d * 9, .015, L, L.h, { a: d * 5, lo: 900, hi: 2600, r: 2, wet: 1 }); this.bowed(N(0) - 12, t, D, .042, L, L.h, { wave: 'cello', a: 1.1, lo: 220, hi: 480, mid: true, r: 1.4 }); if (bar % 8 === 3) this.sing(N(7), t + d * 4, d * 11, .012, L, L.h); if (bar % 4 === 0) this.timpani(N(0) - 12, t, .045, L, L.h); }
    const far = { 4: [[0, 4, 12], [12, 7, 4]], 5: [[0, 9, 14]], 6: [[0, 7, 7], [8, 4, 7]], 7: [[0, 4, 14]] }[bar % 8]; if (far) for (const [q, n, l] of far) if (q === i) this.brass(N(n), t, d * l, .034, L, L.h, { a: .22, r: .7, far: 1 });
    if (i % 2 === 0 && Math.random() < (bar % 8 < 4 ? .22 : .1)) this.string('harp', N(pick([7, 9, 11, 14, 16, 18])), t + rand(.015), rand(.06, .1), L, .5, 1);
  }
  /** Under old stone: a steel twelve-string turning over the same few notes, men's voices far down a passage, water that drips. */
  gloom(i, bar, d, N, S, L, t) {
    const still = bar % 8 === 7; if (i % 2 === 0 && !(still && i > 6)) { const n = [0, 4, 8, 9, 11, 9, 8, 4][i / 2], m = N(n), v = (i === 0 ? .15 : .088) * rand(.85, 1.1), hard = i ? .5 : .8; this.string('steel', m - .05, t + rand(.01), v, L, hard, .75); this.string('steel', m + (n < 5 ? 12 : 0) + .06, t + .013 + rand(.006), v * .5, L, hard, .75); }
    if (i === 0) { this.bowed(N(0) - 12, t, d * 15, .046, L, L.h, { wave: 'cello', a: 1.2, lo: 190, hi: 420, mid: true, r: 1.5 }); if (bar % 2 === 0) { const D = d * 26; this.sing(N(0), t, D, .03, L, L.h, true); this.sing(N(4), t + .2, D, .024, L, L.h, true); if (bar % 8 > 3) this.sing(N(9), t + d * 6, D * .7, .014, L, L.h); } if (bar % 4 === 2) this.taiko(t, .4, L, L.h); if (bar % 8 === 6) for (const n of [7, 8]) this.bowed(N(n) + 12, t, d * 28, .011, L, L.h, { a: d * 12, lo: 700, hi: 2100, r: 2, wet: 1.1 }); }
    if (Math.random() < .035) { const f = rand(1100, 1900), o = this.c.createOscillator(), g = this.c.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 1.5, t + .05); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.02, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + .09); o.connect(g); g.connect(L.side[3 + (Math.random() * 2 | 0)]); g.connect(this.echo); this.send(g, L.h, 1.6); o.start(t); o.stop(t + .1); }
  }
  bite(m, t, d, v, L, wave = 'cello') { this.bowed(m, t, d, v, L, L.h, { wave, a: .014, lo: 700, hi: 2300, r: .08, mid: true, wet: .35 }); }
  /** A skirmish: low strings dig in, war drums under them, the horns call every fourth bar. How much of it depends on how many there are. */
  fray(i, bar, d, N, S, L, t) {
    const k = clamp(this.s.intensity); if (i % 2 === 0) { const m = N([0, 0, 2, 0, 4, 0, 2, 1][i / 2]); this.bite(m - 12, t, d * .95, i % 8 === 0 ? .085 : .055, L); if (k > .4) this.bite(m, t, d * .8, .03, L, 'string'); } if (i === 0 && bar % 2 === 0) for (const n of [0, 2, 4]) this.bowed(N(n), t, d * 30, .03, L, L.h, { a: d * 8, lo: 500, hi: 2200, r: .6 });
    if (i === 0 || i === 10) this.taiko(t, i ? .8 : 1, L, L.h); if (i === 4 || i === 12 || i === 7 && k > .5 || i === 14 && bar % 2) this.taiko(t, .85, L, L.h, 0); if (i === 0 || i === 8 && bar % 2) this.timpani((i ? N(4) : N(0)) - 12, t, .12, L, L.h); if (bar % 4 === 3 && i > 11) this.timpani(N(4) - 12, t, .05 + (i - 12) * .022, L, L.h);
    if (bar % 4 === 2 && (i === 0 || i === 6 || i === 8)) { const D = d * (i === 8 ? 7.5 : i ? 1.8 : 5.4), n = i === 8 ? 8 : i ? 7 : 4; this.brass(N(n), t, D, .06, L, L.h); this.brass(N(n) - 12, t, D, .045, L, L.h); } if (bar % 8 === 7 && i === 8) this.swell(0, d * 8, .05);
  }
  /** A great foe: its own riff in the low strings, war drums, horns that carry the tune, voices above. Each phase adds a layer. */
  war(i, bar, d, N, S, L, t, riff) {
    const p = this.phase, up = N(0) < 45 ? 12 : 0, n = riff[i % 8]; if (n !== null) { const m = N(n) - 12, hit = i % 4 === 0; this.bite(m < 33 ? m + 12 : m, t, d * .9, hit ? .1 : .064, L); if (p > 1 && i % 2 === 0) this.bite(N(n) + 12, t, d * .8, .04, L, 'string'); }
    if (i === 0) { this.bowed(N(0) - 24 < 28 ? N(0) - 12 : N(0) - 24, t, d * 15, .05, L, L.h, { wave: 'cello', a: .03, lo: 180, hi: 340, r: .2, mid: true }); this.timpani(N(0) - 12 + (up && N(0) < 40 ? 12 : 0), t, .14, L, L.h); if (bar % 2 === 0) for (const q of [0, 2, 4]) this.bowed(N(q) + 12, t, d * 30, .034, L, L.h, { a: d * 5, lo: 700, hi: 2700, r: .4 }); }
    if ([0, 6, 10].includes(i)) this.taiko(t, i ? .85 : 1.15, L, L.h); if ([3, 4, 8, 12, 14].includes(i)) this.taiko(t, .85, L, L.h, 0); if (p > 1 && [11, 13, 15].includes(i)) this.taiko(t, .6 + (i - 11) * .1, L, L.h, 0); if (p > 2 && i % 2) this.taiko(t, .45, L, L.h, 0);
    const tune = [[0, 4, 6], [6, 5, 2], [8, 7, 6], [10, 4, 10]]; if (bar % 8 > 3) for (const [q, m, l] of tune) if (i === q) { const M = N(m + (bar % 2 ? [0, 1, 0, -2][q / 6 | 0] || 0 : 0)) + up; this.brass(M, t, d * l * .9, .075, L, L.h); this.brass(M - 12, t, d * l * .9, .06, L, L.h); } if (bar % 4 === 0 && i === 0) for (const q of [0, 4]) this.brass(N(q) - 12 + up, t, d * 10, .05, L, L.h, { a: .5 });
    if (i === 0 && (p > 1 || bar % 8 > 5)) { this.sing(N(7) + up, t, d * 15, .032 + p * .005, L, L.h); this.sing(N(0) + up, t, d * 15, .03, L, L.h, true); } if (bar % 8 === 7 && i === 0) this.swell(0, d * 15.5, .06); if (bar && bar % 8 === 0 && i === 0) this.cymbal(0, 2.2, .045);
  }
}
