// The weight of a spell: every one is four things at once, a fist under it, the air it moves, the stuff it is made of and the room it leaves ringing.
import { rand } from '../engine/util.js';
export function weight(S, v) {
  const p = rand(.96, 1.04), j = rand(.92, 1.08), sat = S.sat, /* what lies under 100 Hz is felt more than heard, and small speakers have none of it: kept back, and the rest brought forward */ T = (a, b, d, vol, o) => S.tone(a, b, d, a < 120 ? vol * .24 : a < 260 ? vol : vol * 1.5, o), H = (a, b, d, vol, o) => S.hiss(a, b, d, vol * 2.1, o);
  /** 1. The fist: 95 Hz down to 28 before one knows it. */
  const sub = (vol, d = .24, at = 0, f = 95) => { T(f * p, 28, d, vol, { at, a: .003, curve: d * .45, out: sat, wet: .1 }); T(235 * p, 82, d * .55, vol * .62, { type: 'triangle', at, a: .002, curve: d * .3, wet: .12 }); T(410 * p, 150, d * .22, vol * .2, { type: 'triangle', at, a: .001, wet: .08 }); };
  /** 2. Air: the filter opens and shuts again, dark or sharp. */
  const air = (f0, top, end, d, vol, o = {}) => H(f0 * j, top * j, d, vol, { q: .8, a: .008, to: end * j, wet: .25, ...o }), furnace = (d, vol, at = 0, top = 1400) => H(180, top * j, d, vol, { type: 'lowpass', q: .7, a: d * .12, to: 120, at, wet: .3 });
  /** 3. Splinters of ice, sparks of glass: many small ones, none alike. */
  const shards = (n, span, vol, at = 0) => { for (let i = 0; i < n; i++) { const f = rand(1700, 4900), t = at + span * (i / n) ** 1.4 + rand(.012); T(f, f * .97, rand(.05, .2), vol * (1 - i / n * .6), { type: 'triangle', at: t, wet: .7 }); if (i % 2) H(rand(3000, 7000), 2600, .018, vol * 3.2, { q: 3, a: .001, at: t, wet: .3 }); } };
  const arc = (d, vol, at = 0) => { for (let i = 0; i < 7; i++) H(rand(2200, 5200), 1500, rand(.006, .022), vol * rand(.4, 1) * (1 - i / 9), { q: 2.5, a: .0008, at: at + d * (i + rand(1)) / 7, wet: .3 }); }, dry = (n, span, vol, at = 0) => { for (let i = 0; i < n; i++) { const u = Math.random(), t = at + u * span; H(rand(700, 2600), 500, rand(.008, .024), vol * rand(.4, 1) * (1 - u * .6), { q: 2, a: .0008, at: t, wet: .2 }); if (i % 4 === 0) T(rand(170, 320), 90, .04, vol * .5, { type: 'triangle', at: t, wet: .15 }); } };
  const muller = (at, d, vol) => { H(260, 70, d, vol, { type: 'lowpass', at, a: .16, wet: .9 }); H(130, 60, d * .8, vol * .9, { type: 'lowpass', at: at + d * .28, a: .3, wet: 1 }); H(210, 60, d * .6, vol * .6, { type: 'lowpass', at: at + d * .55, a: .22, wet: 1 }); };
  return {
    /* the staff's own shots */
    fire: () => { sub(.2, .16); air(420, 1800, 260, .16, .24); dry(3, .12, .06, .03); },
    cast: () => { sub(.34, .2); furnace(.2, .3, 0, 1100); air(520, 2600, 340, .14, .24, { a: .004 }); dry(5, .13, .09, .03); },
    frost: () => { sub(.24, .15); air(900, 3800, 1300, .11, .22, { q: 1.1, a: .003 }); H(3600 * j, 5600, .03, .16, { q: 1.6, a: .001 }); T(1480 * p, 1440, .2, .045, { type: 'triangle', wet: .7 }); T(2230 * p, 2190, .13, .022, { at: .01, wet: .8 }); },
    lightning: () => { sub(.3, .14); S.fm(420 * p, 90, 3.7, 1400, .09, .13); H(4200 * j, 900, .05, .3, { q: .8, a: .001 }); arc(.16, .13, .03); },
    arcane: () => { sub(.32, .26, 0, 88); T(132 * p, 66, .24, .2, { type: 'triangle', a: .012, wet: .4 }); air(300, 1500, 420, .2, .13, { q: 1.6, a: .03, wet: .6 }); T(660 * p, 654, .3, .026, { type: 'triangle', at: .02, a: .02, wet: 1 }); T(991 * p, 984, .26, .014, { at: .03, a: .02, wet: 1 }); },
    /* and what they do when they arrive */
    bitefire: () => { sub(.26, .16, 0, 88); H(1500 * j, 240, .1, .24, { type: 'lowpass', a: .002, wet: .15 }); dry(4, .16, .08, .03); },
    bitefrost: () => { sub(.2, .12); H(2600 * j, 900, .05, .24, { q: .9, a: .001, wet: .2 }); T(310 * p, 120, .06, .13, { type: 'triangle', wet: .1 }); shards(4, .07, .026, .008); },
    bitelightning: () => { sub(.24, .12); H(3400 * j, 700, .035, .26, { q: .8, a: .001, wet: .2 }); S.fm(260 * p, 70, 5.3, 900, .06, .08); arc(.12, .09, .02); },
    bitearcane: () => { sub(.3, .22, 0, 82); H(700 * j, 160, .12, .16, { type: 'lowpass', a: .004, wet: .4 }); [523, 786, 1177].forEach((f, i) => T(f * p, f * p * .996, .42 - i * .08, .032 - i * .008, { type: 'triangle', at: i * .008, wet: 1 })); },
    /* iron: what the blade pushes aside, what it meets, and what hangs in the air after */
    swing: () => { sub(.2, .12, 0, 80); air(260, 1500, 240, .19, .34, { q: 1.3, a: .03 }); H(3300 * j, 5200, .1, .07, { q: 3, a: .03, wet: .3 }); },
    swingbig: () => { sub(.36, .24, 0, 76); air(170, 1050, 150, .34, .46, { q: 1.1, a: .07 }); air(900, 2700, 600, .2, .1, { q: 2.6, a: .06, at: .04 }); T(118 * p, 70, .3, .1, { type: 'triangle', a: .06, wet: .3 }); },
    bitesteel: () => { sub(.34, .13, 0, 105); H(3600 * j, 900, .022, .34, { q: 1.4, a: .0006 }); H(760 * p, 170, .12, .34, { q: .9, a: .002, at: .008, wet: .15 }); H(420 * p, 1400, .13, .13, { q: 2.3, at: .04, wet: .2 }); },
    biteholy: () => { sub(.42, .18, 0, 100); H(1500 * j, 260, .07, .32, { type: 'lowpass', a: .001, wet: .15 }); T(196 * p, 190, .3, .07, { type: 'triangle', a: .002, wet: .6 }); T(523 * p, 519, .22, .028, { type: 'triangle', at: .004, wet: .9 }); },
    ironground: () => { sub(.7, .42); H(1900, 90, .3, .5, { type: 'lowpass', a: .001, wet: .25 }); H(3900 * j, 1300, .04, .3, { q: 1.2, a: .0006 }); T(146 * p, 138, .4, .09, { type: 'triangle', a: .001, wet: .5 }); T(391 * p, 380, .26, .035, { type: 'triangle', wet: .7 }); dry(9, .45, .15, .05); },
    bellblow: () => { sub(.4, .3); [98, 196.4, 233, 294, 392, 587].forEach((f, i) => T(f * p, f * p * .997, 1.9 - i * .24, [.12, .1, .05, .06, .035, .02][i], { type: 'triangle', a: .002, at: i * .003, wet: 1 })); H(2600 * j, 900, .03, .2, { q: 1.5, a: .0008 }); },
    leap: () => { sub(.3, .2, 0, 84); air(200, 1300, 380, .34, .32, { a: .05 }); dry(4, .14, .08, .01); T(92 * p, 150, .22, .1, { type: 'triangle', a: .03, wet: .2 }); },
    whirl: () => { sub(.3, .3, 0, 76); H(150, 900 * j, 1.7, .36, { q: 1.1, a: .25, to: 180, wet: .35 }); H(1200, 3000 * j, 1.6, .07, { q: 3, a: .3, to: 900, wet: .4 }); },
    charge: () => { sub(.5, .3); furnace(.3, .3, 0, 700); air(220, 1400, 240, .32, .34, { a: .03 }); [0, .09, .18, .27].forEach(t => { sub(.22, .09, t, 100); H(900 * j, 200, .05, .2, { type: 'lowpass', a: .001, at: t }); }); },
    shieldbash: () => { sub(.6, .26, 0, 105); H(1700 * j, 200, .09, .44, { type: 'lowpass', a: .001, wet: .2 }); [311, 466, 740].forEach((f, i) => T(f * p, f * p * .985, .5 - i * .12, .06 - i * .015, { type: 'triangle', a: .001, wet: .7 })); H(3300 * j, 1500, .03, .24, { q: 1.6, a: .0008 }); },
    crossfly: () => { sub(.42, .3); air(340, 2300, 260, .5, .32, { q: 1.4, a: .04, wet: .4 }); T(174 * p, 82, .5, .13, { type: 'sawtooth', a: .02, out: sat, wet: .3 }); },
    eclipse: () => { sub(.8, .8, 0, 82); T(46, 23, 2.4, .5, { a: .02, curve: .9, wet: .6 }); H(1400, 60, 1.2, .5, { type: 'lowpass', a: .003, wet: .7 }); [69, 73.5, 104].forEach(f => T(f * p, f * p * .97, 2.6, .11, { type: 'sawtooth', a: .5, out: sat, wet: .9 })); H(500, 2600, 1, .12, { q: 2.2, a: .6, at: .1, wet: .8 }); muller(.2, 2.4, .3); },
    fist: () => { sub(.8, .6); H(5200, 240, .3, .55, { type: 'lowpass', a: .0008, wet: .4 }); arc(.3, .12, .02); [130.8, 196, 261.6, 392, 523].forEach((f, i) => T(f * p, f * p * .998, 2.1 - i * .2, .07 - i * .009, { type: 'triangle', a: .004, at: i * .006, wet: 1 })); muller(.12, 1.8, .24); },
    hammers: () => { sub(.34, .3); [196, 294, 392].forEach((f, i) => T(f * p, f * p, .9 - i * .15, .05 - i * .01, { type: 'triangle', a: .03, at: i * .05, wet: 1 })); air(260, 1500, 400, .4, .24, { a: .08, wet: .4 }); },
    whir: () => { H(190, 640 * j, .17, .12 + .1 * (v || 0), { q: 1.6, a: .06, to: 170, wet: .3 }); },
    hammerhit: () => { sub(.56, .2, 0, 105); H(1500 * j, 180, .08, .42, { type: 'lowpass', a: .001, wet: .15 }); T(247 * p, 240, .36, .06, { type: 'triangle', a: .001, wet: .7 }); T(622 * p, 612, .2, .025, { type: 'triangle', wet: .8 }); },
    sanctum: () => { sub(.6, .45); [130.8, 196, 261.6, 329.6, 392].forEach((f, i) => T(f, f, 2.4, .045, { type: 'triangle', a: .22 + i * .06, wet: 1 })); H(900, 2600, .9, .1, { q: 1.6, a: .3, to: 700, wet: .8 }); dry(6, .3, .1, .02); },
    holyburn: () => { H(700 * j, 1800, .2, .1, { q: 1.4, a: .03, to: 400, wet: .4 }); T(392 * p, 391, .24, .018, { type: 'triangle', a: .02, wet: 1 }); },
    wrath: () => { sub(.8, .8); H(3000, 90, .7, .5, { type: 'lowpass', a: .002, wet: .5 }); [98, 146.8, 196, 293.7, 392, 587.3].forEach((f, i) => { T(f, f, 3, .06, { type: 'sawtooth', a: .16 + i * .05, out: sat, wet: 1 }); T(f * 1.004, f * 1.004, 3, .04, { type: 'triangle', a: .2 + i * .05, wet: 1 }); }); muller(.2, 2, .24); },
    tick4: () => { H(520 * p, 1300, .06, .12, { q: 2.4, a: .004, wet: .15 }); },
    tick5: () => { T(523 * p, 520, .14, .02, { type: 'triangle', a: .004, wet: .9 }); H(1200 * j, 600, .04, .06, { q: 2, a: .002 }); },
    /* fire: a furnace door, the ground, dry wood */
    firedash: () => { sub(.34, .24); furnace(.34, .4, 0, 1200); air(320, 1700, 220, .28, .2); dry(7, .35, .1, .05); },
    fireball: () => { sub(.5, .34); T(62, 27, .5, .3, { a: .008, wet: .15 }); furnace(.46, .46, 0, 1500); H(2200 * j, 300, .06, .2, { a: .001 }); dry(10, .5, .13, .05); },
    flamenova: () => { sub(.68, .55); T(70, 25, 1.05, .42, { a: .01, curve: .5, wet: .2 }); furnace(.95, .62, 0, 1400); air(200, 1050, 220, .8, .34, { a: .03 }); H(2600 * j, 260, .09, .24, { a: .001 }); dry(18, .85, .16, .08); },
    impact: () => { sub(.7, v ? .8 : .5); T(58, 21, v ? 1.7 : .95, v ? .55 : .36, { a: .006, curve: .5, out: sat, wet: .3 }); H(2400, 70, .6, .42, { type: 'lowpass', a: .002, wet: .35 }); H(3200 * j, 600, .07, .18, { a: .001 }); furnace(v ? 1.3 : .7, .34, .06, 700); dry(v ? 20 : 9, v ? 1.2 : .6, .14, .09); if (v) muller(.4, 2, .2); },
    fall: () => { H(700 * p, 230, v ? .56 : .46, v ? .3 : .2, { q: 3.5, a: .09, wet: .5 }); H(150, 520, .5, .28, { type: 'lowpass', a: .26, wet: .4 }); T(92 * p, 58, .5, .1, { type: 'triangle', a: .2, wet: .4 }); },
    boom: () => { sub(.6, .5); T(60, 24, .9, .34, { a: .006, curve: .4, wet: .25 }); H(1500, 70, .55, .42, { type: 'lowpass', a: .002, wet: .35 }); H(2800 * j, 420, .08, .16, { a: .001 }); dry(5, .4, .08, .08); },
    /* ice: a slice of wind, a crack, everything coming down */
    freeze: () => { sub(.22, .16); H(4200 * j, 1500, .22, .18, { q: 1, a: .003, wet: .4 }); shards(7, .16, .036); },
    lance: () => { sub(.3, .2); air(700, 3300, 900, .26, .3, { q: 2.4, a: .012, wet: .4 }); air(260, 1200, 300, .24, .2, { a: .02 }); T(1480 * p, 1010, .2, .04, { type: 'triangle', wet: .7 }); shards(3, .05, .03); },
    impale: () => { sub(.44, .17, 0, 105); H(620 * p, 150, .09, .34, { type: 'lowpass', a: .001, wet: .1 }); H(900 * p, 320, .07, .13, { q: 2, a: .002, at: .018, wet: .12 }); H(3000 * j, 1300, .03, .24, { a: .001, wet: .15 }); T(240 * p, 96, .06, .16, { type: 'triangle', wet: .08 }); shards(4, .1, .028, .02); },
    splinter: () => { sub(.18, .1); H(3400 * j, 1500, .05, .2, { q: 1, a: .001 }); shards(6, .1, .036); },
    shatter: () => { sub(.44, .24); H(2900 * j, 900, .11, .42, { q: .7, a: .001, wet: .3 }); T(170 * p, 52, .13, .24, { type: 'triangle', out: sat, wet: .1 }); shards(11, .22, .046, .004); shards(9, .55, .024, .16); H(5200, 3200, .5, .07, { type: 'highpass', at: .03, wet: .7 }); },
    frostnova: () => { sub(.72, .5); T(58, 24, .8, .34, { a: .008, curve: .4, wet: .2 }); H(3300 * j, 900, .1, .42, { q: .8, a: .001 }); air(500, 3000, 700, .55, .22, { a: .02, wet: .6 }); [1240, 1667, 2480, 3130].forEach((f, i) => T(f * p, f * p * .985, .7 - i * .1, .034, { type: 'triangle', at: .012 + i * .012, wet: 1 })); shards(14, .5, .04, .03); },
    /* water with something alive in it */
    surge: () => { sub(.42, .5, 0, 80); H(220, 1300 * j, 1.05, .4, { q: .7, a: .2, to: 260, wet: .5 }); H(130, 620, 1.1, .5, { type: 'lowpass', a: .22, to: 90, wet: .3 }); H(3000, 1500, .8, .06, { q: .8, a: .3, at: .1, wet: .6 }); for (let i = 0; i < 6; i++) { const f = rand(180, 420); T(f, f * 1.7, .07, .05, { at: .1 + i * .09 + rand(.04), wet: .5 }); } },
    jaw: () => { /* teeth, bone behind them, then the water it threw */ sub(.7, .26, .012, 110); H(1900 * p, 700, .022, .5, { q: 1.2, a: .0008, wet: .15 }); H(2500 * p, 900, .02, .34, { q: 1.6, a: .0008, at: .021, wet: .15 }); T(410 * p, 120, .05, .3, { type: 'triangle', out: sat, wet: .1 }); T(205 * p, 64, .11, .3, { type: 'triangle', at: .014, out: sat, wet: .1 }); H(760 * p, 170, .14, .34, { type: 'lowpass', at: .02, a: .002, wet: .15 }); H(500 * j, 1700, .42, .24, { at: .05, a: .02, to: 320, wet: .4 }); },
    thrash: () => { T(130 * p, 50, .13, .24, { out: sat, wet: .1 }); H(520 * j, 1500, .16, .2, { a: .012, to: 340, wet: .3 }); H(820 * p, 260, .06, .13, { q: 2, a: .002, at: .03, wet: .1 }); },
    splash: () => { sub(.2 + v * .16, .22, 0, 86); H(320 * p, 1500, .34, .2 + v * .16, { q: .7, a: .01, to: 300, wet: .3 }); H(700, 120, .3, .2, { type: 'lowpass', a: .006, wet: .2 }); H(2800, 1300, .36, .05 + v * .04, { q: .8, a: .05, at: .04, wet: .6 }); for (let i = 0; i < 5; i++) { const f = rand(260, 720); T(f, f * 1.7, .06, .03, { at: .09 + i * .05 + rand(.03), wet: .5 }); } },
    /* a whip of light, and long after it the hills */
    snap: () => { const k = 1 + Math.min(v, 8) * .06; sub(.34, .13); S.fm(340 * k * p, 80, 4.3, 1700, .075, .15); H(3800 * k, 800, .045, .4, { q: .7, a: .0008 }); arc(.14, .14, .025); },
    thunder: () => { sub(.6, .4); S.fm(300 * p, 50, 3.1, 1500, .13, .16); H(5200, 300, .2, .5, { type: 'lowpass', a: .0008, wet: .4 }); H(3300 * j, 900, .06, .3, { a: .0008 }); arc(.3, .15, .05); muller(.16, 1.9, .34); },
    coil: () => { H(500, 3600, .2, .13, { q: 2.5, a: .12 }); S.fm(70, 190 * p, 2.03, 260, .22, .09, { a: .14 }); arc(.2, .06); },
    /* the pull of nothing: all of it falls inwards, a held breath, and then */
    well: () => { sub(.4, .4, 0, 80); T(58 * p, 44, 1.6, .24, { a: .2, wet: .5 }); T(87.4 * p, 66, 1.5, .08, { type: 'triangle', a: .3, wet: 1 }); H(900, 160, 1.5, .24, { q: 1.4, a: .5, wet: .7 }); T(311 * p, 208, 1.3, .02, { type: 'triangle', a: .4, wet: 1 }); },
    suck: () => { /* it stops dead, 35 thousandths before the blow */ const d = Math.max(.14, (v || .5) - .035), a = d * .92; T(220 * p, 45, d, .22, { a, out: sat, wet: .06 }); H(300, 2600, d, .3, { q: 1.2, a, wet: .08 }); H(120, 700, d, .16, { type: 'lowpass', a, wet: .06 }); },
    implode: () => { T(92 * p, 22, 1.7, .85, { a: .003, curve: .6, out: sat, wet: .45 }); T(46, 21, 2.1, .4, { a: .02, curve: 1, wet: .5 }); H(1700, 60, 1, .5, { type: 'lowpass', a: .003, wet: .6 }); H(2400 * j, 500, .07, .16, { a: .001 }); [98, 147, 220.5, 331].forEach((f, i) => T(f * p, f * p * .97, 1.9 - i * .25, .05 - i * .009, { type: 'triangle', a: .03, at: .02, wet: 1 })); muller(.3, 1.6, .16); },
    vortex: () => { sub(.3, .3); furnace(1.2, .42, 0, 900); H(160, 780 * j, 1.25, .22, { q: 1.4, a: .3, to: 200, wet: .5 }); T(58, 88 * p, 1.1, .16, { type: 'triangle', a: .25, wet: .6 }); },
    blink: () => { T(210 * p, 52, .13, .26, { a: .06, out: sat, wet: .2 }); air(400, 2600, 500, .2, .2, { q: 1.4, a: .05, wet: .5 }); sub(.4, .26, .12); T(784 * p, 776, .5, .026, { type: 'triangle', at: .13, wet: 1 }); T(1175 * p, 1163, .4, .014, { at: .15, wet: 1 }); },
    dash: () => { sub(.18, .13, 0, 82); air(420, 2300, 340, .24, .24, { a: .012 }); H(160, 520, .2, .2, { type: 'lowpass', a: .02, to: 110, wet: .1 }); },
    react: () => { sub(.6, .5); T(58, 25, .9, .3, { a: .006, wet: .25 }); H(2300 * j, 160, .4, .4, { type: 'lowpass', a: .002, wet: .4 }); H(3300 * j, 700, .06, .22, { a: .001 }); [262, 392, 588].forEach((f, i) => T(f * p, f * p, .6, .036, { type: 'triangle', at: i * .02, wet: 1 })); }
  };
}
