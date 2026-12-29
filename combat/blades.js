// The two who fight with iron. The Warrior: arcs, a leap, a whirl, a shoulder, a cross that leaves the blade, a sun gone out. The Paladin: blows that ring through the ground, hammers that turn by themselves, holy ground, a shield in front, a fist from above, wings.
// Everything here is told by Spells and Arts like any other spell, so the friend's hero does it too, and what it does to a foe is decided in one place.
import { G, S } from '../engine/vfx.js';
import { F } from '../engine/forms.js';
import { rand, clamp, TAU, angDiff } from '../engine/util.js';
import { EL } from './spells.js';

const RED = 0xd01f30, BLUE = 0x7fb8ff, GOLD = 0xffbe4a, PALE = 0xfff0c4, DUST = 0x6b6472, io = t => t * t * (3 - 2 * t), wide = (g, el) => 1 + (g.stats.area?.[el] || 0);
/** Everything dealt here in one place. */
export const IRON = {
  cleave: { dmg: [17, 17, 31], r: [2.7, 2.7, 3], arc: [1.45, 1.45, .8] }, leap: { dmg: 40, r: 3.1, far: 7.5 }, whirl: { dmg: 10, last: 26, r: 2.75, dur: 1.75, step: .175 }, shoulder: { dmg: 26, far: 6, dur: .34 }, cross: { dmg: 44, far: 9, sp: 19 }, toll: { dmg: 62, more: 2.3, r: 2.2 }, fury: { dur: 6, dmg: 25, step: .3, r: 4.6, open: 60 },
  oath: { dmg: [18, 20, 38], r: [2.5, 2.6, 2.3], arc: [1.35, .95, 6.3] }, hammers: { n: 4, dmg: 19, dur: 3.4, r0: .9, r1: 4.6, again: .42 }, ground: { dmg: 8, dur: 6, r: 3.7, step: .5, mend: 1.6 }, ram: { dmg: 24, far: 6, dur: .36, shield: 35 }, fist: { dmg: 78, r: 2.3, side: 20 }, thrown: { dmg: 30, far: 9, dur: .95 }, wrath: { dur: 8, n: 8, dmg: 20, r: 2.7, open: 70 }
};
const I = IRON;

/** What Spells learns. */
export const BLOWS = {
  /** Everyone within r whose bearing lies inside the arc, nearest first. */
  sweep(x, z, a, arc, r, fn) { const L = []; this.near(x, z, r, e => { const d = Math.hypot(e.x - x, e.z - z); if (d < e.r + .35 || Math.abs(angDiff(a, Math.atan2(e.z - z, e.x - x))) < arc + Math.atan2(e.r, d)) L.push([d, e]); }); L.sort((p, q) => p[0] - q[0]); for (const [, e] of L) fn(e); return L.length; },
  /** Iron through flesh: the wound, the weapon it reddens, the breath the world holds. */
  bite(e, d, el, a, o = {}) { const g = this.g, P = g.player; this.hit(e, d, el, { how: 'blade', kb: 5, dx: Math.cos(a), dz: Math.sin(a), ...o }); P.redden?.(e, o.heavy ? .16 : .07); if (g.stats.pass?.lastword && el === 'holy' && (P.words = (P.words || 0) + 1) >= 7) { P.words = 0; g.after(.08, () => this.beam(e.x, e.z, 1.2, 24, { raw: true })); } },
  /** The three blows of the Warrior. */
  cleave(step, x, z, dx, dz) {
    const g = this.g, fx = g.fx, P = g.player, C = I.cleave, st = g.stats, a = Math.atan2(dz, dx), big = step === 2, R = C.r[step] * wide(g, 'steel'), rage = g.t < (P.furyT || 0), m = P.empower(); let n = 0; g.sound.play(big ? 'swingbig' : 'swing', .03); g.rig.push(dx * .08, dz * .08);
    n = this.sweep(x, z, a, C.arc[step], R, e => { const weak = big && st.mod?.verdict && e.hp < e.max / 3; this.bite(e, C.dmg[step] * m * (weak ? 2 : 1), 'steel', a + (big ? 0 : step ? -.7 : .7), { big, heavy: big, kb: big ? 10 : 5, stagger: big ? 2.4 : 1.2, up: big && !weak }); });
    if (n && st.pass?.noonfall && P.hp < P.max / 3 && g.me === P) P.mend(1); if (n) { g.stop(big ? .06 : .045); g.rig.shake(big ? .3 : .15); if (st.mod?.thirst) g.me === P && P.mend(Math.min(5, n)); }
    if (big) { const tx = x + dx * 1.7, tz = z + dz * 1.7; g.sound.play('ironground', .05); fx.decal(G.FIRE, tx, tz, 1.2, 3, RED, { a: .55, rot: a }); fx.puff(tx, .08, tz, .5, DUST, 7, .7); fx.shards(tx, .1, tz, 9, 0x5b5160, { dir: a, cone: 1, speed: 6, up: 6, size: .11, life: 1.2 }); fx.embers(tx, .15, tz, 14, 0xffd9a0, { dir: a, cone: .9, speed: 9, up: 4, g: 16, size: .024, life: .5, i: 3 }); g.world.jolt(tx, tz, 2.2); if (st.pass?.ashbrand) for (let i = 0; i < 3; i++) g.after(.05 + i * .06, () => this.fireZone(tx + dx * i * .9, tz + dz * i * .9, .95, 3, 6)); g.gust?.(tx, tz, 3, .4); fx.cleave.cut(tx, .5, tz, a, { r: 1.5, tilt: 1.5, span: 1.7, dur: .26, kind: rage ? 2 : 0, w: .55, a: .8 }); }
    g.breakUrns(x + dx * 1.2, z + dz * 1.2, R * .62); if (rage) fx.cleave.cut(x + dx * .4, 1, z + dz * .4, a, { r: R * .8, span: 2.6, dur: .34, v: 15, kind: 2, flip: step === 1 ? -1 : 1, tilt: big ? 1.2 : .15 });
  },
  /** And of the Paladin: slower, and the ground answers. */
  oath(step, x, z, dx, dz) {
    const g = this.g, fx = g.fx, P = g.player, C = I.oath, st = g.stats, a = Math.atan2(dz, dx), big = step === 2, R = C.r[step] * wide(g, 'holy'), m = P.empower(), c = EL.holy.c, tx = x + dx * (big ? 1.6 : 1.25), tz = z + dz * (big ? 1.6 : 1.25); let n = 0; g.sound.play('swingbig', .03); g.rig.push(dx * .08, dz * .08);
    const at = big ? [tx, tz] : [x, z]; n = this.sweep(at[0], at[1], a, C.arc[step], R, e => { const w = big ? Math.atan2(e.z - tz, e.x - tx) : a + (step ? 0 : .6); this.bite(e, C.dmg[step] * m, 'holy', w, { how: 'blast', big, heavy: big, kb: big ? 12 : 8, stagger: big ? 3 : 1.8, up: big }); });
    if (n) { g.stop(big ? .06 : .045); g.rig.shake(big ? .34 : .18); }
    if (step) { fx.shade(tx, tz, big ? 3 : 1.8, 1.2, .85); if (!big) fx.wave(tx, tz, 1.9, .34, 0xffb52e, .3); g.sound.play('ironground', .05); if (big) g.sound.play('bellblow', .1); this.crater(tx, tz, big ? 1.5 : .8, big); fx.light(tx, 1, tz, 0xffb850, big ? 13 : 8, .26); if (big) { fx.wave(tx, tz, R * 1.5, .5, GOLD, 1); fx.form(F.CROWN, tx, .05, tz, R * .95, .4, c, { h: .55 }); if (st.pass?.dawnbell) g.after(.34, () => { g.sound.play('bellblow'); fx.wave(tx, tz, R * 2.3, .6, GOLD, 1.2); this.near(tx, tz, R * 1.75, e => this.hit(e, 20, 'holy', { raw: true, how: 'blast', kb: 7, stagger: 1.6, dx: e.x - tx, dz: e.z - tz })); }); if (st.mod?.sentence) { const e = this.nearest(tx, tz, 4); if (e) g.after(.12, () => this.beam(e.x, e.z, 1.2, 26)); } } }
    g.breakUrns(tx, tz, R * .62); if (g.t < (P.wrathT || 0)) { fx.wave(tx, tz, 3.6, .5, GOLD, 1); this.near(tx, tz, 3.2, e => this.hit(e, 14, 'holy', { how: 'blast', kb: 6, stagger: 1.4, dx: e.x - tx, dz: e.z - tz })); }
  },
  /** Stone driven down by a weight, light in the cracks. */
  crater(x, z, r, script) { const g = this.g, fx = g.fx; fx.decal(G.FIRE, x, z, r * 1.05, 4, 0xffa53a, { a: .7 }); fx.decal(G.GLOW, x, z, r * 1.5, .5, 0xffb84a, { a: .38 }); if (script) fx.decal(G.SIGIL, x, z, r * 1.2, 1.1, 0xffc85a); fx.puff(x, .08, z, .3 + r * .2, DUST, 5, r * .6); fx.shards(x, .1, z, Math.round(5 + r * 5), 0x6b6058, { speed: 4 + r, up: 5 + r, size: .1, life: 1.2 }); fx.embers(x, .15, z, Math.round(9 + r * 9), 0xffd478, { speed: 7, up: 5, g: 11, size: .026, life: .8, i: 3 }); g.world.jolt(x, z, r * 1.6); },
  /** A pillar of white gold from straight above. */
  beam(x, z, r, dmg, o = {}) {
    const g = this.g, fx = g.fx; g.sound.play(o.great ? 'fist' : 'bellblow', .06); fx.sprite(S.BEAM, x, 3.6, z, 1, o.great ? .75 : .45, 0xffc060, { ax: 0, ay: 4.4, az: -1, w: Math.min(1, r * .5), i: .42 }); fx.sprite(S.BEAM, x, 3.6, z, 1, o.great ? .4 : .22, 0xfff2d0, { ax: 0, ay: 4.4, az: -1, w: Math.min(.36, r * .18), i: .6 }); fx.light(x, 2, z, 0xffc870, o.great ? 22 : 12, .4); fx.sprite(S.STAR, x, .7, z, Math.min(1.3, r * .8), .18, PALE, { i: .8 });
    for (let i = 0; i < (o.great ? 3 : 2); i++) { const q = rand(TAU), w = rand(.2, .7) * r; fx.bolts.add({ x: x + rand(-.5, .5), y: 8.5, z: z - 2 + rand(-.4, .4) }, { x: x + Math.cos(q) * w, y: .08, z: z + Math.sin(q) * w * .8 }, { w: o.great ? .13 : .09, dur: rand(.14, .28), fork: .6, wild: 1.1, hue: 3, delay: i * .03 }); }
    this.crater(x, z, r * .7, o.great); this.near(x, z, r, e => this.hit(e, dmg, 'holy', { how: 'blast', big: true, heavy: !!o.great, kb: 7, stagger: 3, ray: true, dx: e.x - x, dz: e.z - z, ...o }));
  }
};

/** What Arts learns: name for name the spells in classes.js, and the two signatures and ultimates. */
export const DEEDS = {
  /* ---------- the Warrior ---------- */
  /** Up, over their heads, and down with everything. */
  leap(x, z, aa) {
    const g = this.g, P = g.player, s = g.spells, fx = g.fx, L = I.leap, [tx, tz] = P.reach(L.far), w = P.windup(14); g.sound.play('leap'); fx.puff(x, .06, z, .5, DUST, 6, .5); fx.shards(x, .08, z, 6, 0x5b5160, { speed: 3, up: 4, size: .08 }); g.rig.tighten(w); P.vault(tx, tz, w * 1.02, 2.1); const mark = fx.decal(G.GLOW, tx, tz, L.r, w + .1, RED, { a: .3 });
    P.later(w, () => { const X = P.x, Z = P.z, R = L.r * g.stats.sigR * wide(g, 'steel'), rage = g.t < (P.furyT || 0); mark.dead = true; g.src = 'sig'; this.land(X, Z, R, L.dmg * P.empower(), rage); if (g.stats.mod?.grave) g.after(.24, () => this.land(X, Z, R * 1.5, L.dmg * .5, rage, true)); g.gear.gifts.cast('steel', X, Z, Math.cos(P.aimA), Math.sin(P.aimA)); });
  },
  land(x, z, R, dmg, rage, second) {
    const g = this.g, s = g.spells, fx = g.fx; g.sound.play('ironground'); g.sound.play('boom', .05); if (!second) { g.stop(.055); g.rig.kick(4); g.player.squash = .9; } g.rig.shake(second ? .3 : .55); g.distort(x, z, R * 1.4, .4, .014); fx.wave(x, z, R * 1.35, .5, second ? 0x7a1a22 : 0xb8c8e0, 1); fx.light(x, 1, z, 0xff5a40, 26, .3); fx.decal(G.FIRE, x, z, R * .72, 5, RED, { a: .8 });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + rand(.3), q = R * rand(.5, .95); fx.puff(x + Math.cos(a) * q, .06, z + Math.sin(a) * q, .34, DUST, 2, .2); if (i % 2) fx.decal(G.FIRE, x + Math.cos(a) * q * .6, z + Math.sin(a) * q * .6, .34, rand(2, 3), RED, { rot: a, a: .7 }); } fx.shards(x, .12, z, 18, 0x5b5160, { speed: 7, up: 8, size: .14, life: 1.5 }); fx.embers(x, .2, z, 22, 0xffc48a, { speed: 10, up: 5, g: 15, size: .026, life: .6, i: 3 });
    for (let i = 0; i < 3; i++) fx.cleave.cut(x, .35, z, i / 3 * TAU + rand(.4), { r: R * .72, span: 1.9, dur: .34, tilt: .2, grow: .5, kind: rage ? 2 : 0, w: .4, a: .7, wait: i * .03 }); g.world.jolt(x, z, R); g.breakUrns(x, z, R * .9); s.near(x, z, R, e => { const d = Math.hypot(e.x - x, e.z - z); s.bite(e, dmg * (d < R * .5 ? 1.25 : 1), 'steel', Math.atan2(e.z - z, e.x - x), { how: 'blast', big: true, heavy: true, kb: 12, stagger: 3, up: d > R * .5, core: d < R * .5 }); });
  },
  /** Steel in a full circle, and he walks with it. */
  whirl() {
    const g = this.g, P = g.player, s = g.spells, fx = g.fx, W = I.whirl, R = W.r * wide(g, 'steel'); let n = 0, side = 1, off = false; P.whirling = g.t + W.dur; g.sound.play('whirl');
    this.run(W.dur, (k, dt, t) => {
      if (off) return; if (P.dead || P.dashT > 0) { off = true; P.whirling = 0; P.act.stop(); return; } if (Math.random() < dt * 40) { const a = rand(TAU); fx.sprite(S.SMOKE, P.x + Math.cos(a) * R * .8, .15, P.z + Math.sin(a) * R * .8, rand(.2, .4), .5, DUST, { vx: -Math.sin(a) * 4, vz: Math.cos(a) * 4, vy: .5, grow: 1.3, a: .3 }); }
      if (t < n * W.step) return; n++; side = -side; g.src = 'whirl'; const hold = g.stats.mod?.unmoved; g.sound.play('swing', .05); let hit = 0; s.near(P.x, P.z, R, e => { const a = Math.atan2(e.z - P.z, e.x - P.x); hit++; s.bite(e, W.dmg * P.empower(), 'steel', a + side * 1.2, { kb: hold ? -5 : 2, stagger: .8 }); }); if (hit) { g.stop(.02); g.rig.shake(.12); } g.breakUrns(P.x, P.z, R * .8);
      if (g.t < (P.furyT || 0)) fx.cleave.cut(P.x, .9, P.z, rand(TAU), { r: R, span: 2.8, dur: .3, kind: 2, tilt: rand(-.3, .3), v: 5 });
    }, () => { if (off) return; P.whirling = 0; if (P.dead) return; P.act.t = 9; P.cast(10, .3, P.aimA); g.after(.18, () => { if (P.dead) return; const { x, z } = P; g.src = 'whirl'; g.sound.play('swingbig'); fx.wave(x, z, R * 1.3, .45, 0xc8d4e8, 1); for (let i = 0; i < 3; i++) fx.cleave.cut(x, .8, z, P.aimA + i * 2.1, { r: R * 1.02, span: 2.9, dur: .36, kind: 0, tilt: .1 }); s.near(x, z, R * 1.1, e => s.bite(e, W.last * P.empower(), 'steel', Math.atan2(e.z - z, e.x - x), { big: true, heavy: true, how: 'blast', kb: 13, stagger: 3 })); g.stop(.05); g.rig.shake(.35); }); });
  },
  shoulder(x, z, dx, dz) {
    const g = this.g; g.src = 'shoulder'; g.sound.play('charge'); this.rushOf(I.shoulder, dx, dz, 'steel', e => ({ kb: 24, stagger: 5, stun: 1.1, big: true, heavy: true })); if (g.stats.mod?.anvil) this.ward(30, 'iron');
  },
  /** Straight on behind a shoulder or a shield: whoever is met goes along, and into whatever stands behind. */
  rushOf(C, dx, dz, el, how) {
    const g = this.g, P = g.player, s = g.spells, fx = g.fx, met = new Set(), a = Math.atan2(dz, dx), holy = el === 'holy'; let far = 0, step = 0, gh = 0; P.inv = Math.max(P.inv, C.dur + .15); g.rig.widen(1.4, .1); fx.puff(P.x, .08, P.z, .5, DUST, 6, .4); const rib = fx.ribbon({ get x() { return P.x; }, get y() { return .9 + (P.stand || 0); }, get z() { return P.z; } }, holy ? 0xffb03a : 0x8a1420, .95, 0);
    this.run(C.dur, (k, dt) => {
      const to = (1 - (1 - k) ** 2) * C.far, go = to - far; far = to; if (!P.twin && !P.dead) { const n = Math.max(1, Math.ceil(go / .25)); for (let i = 0; i < n; i++) { P.x += dx * go / n; P.z += dz * go / n; g.world.resolve(P, P.r); g.breakUrns(P.x + dx * .5, P.z + dz * .5, .7); } P.vx = dx * 6 * (1 - k); P.vz = dz * 6 * (1 - k); } P.castLock = Math.max(P.castLock, .05);
      if ((gh += dt) > .07) { gh = 0; P.ghostNext = true; } if ((step += go) > .5) { step = 0; fx.puff(P.x, .06, P.z, .32, DUST, 2, .2); if (holy) { fx.decal(G.GLOW, P.x, P.z, 1, .6, 0xffb84a, { a: .5 }); fx.embers(P.x, .4, P.z, 5, 0xffd890, { dir: a + Math.PI, cone: .6, speed: 5, up: 2, size: .028, life: .6, i: 3 }); } else fx.embers(P.x, .3, P.z, 5, 0xff7a5a, { dir: a + Math.PI, cone: .6, speed: 6, up: 2.4, g: 9, size: .024, life: .5, i: 3 }); }
      s.near(P.x + dx * .7, P.z + dz * .7, 1.05, e => { if (met.has(e)) return; met.add(e); g.stop(.045); g.rig.shake(.32); g.sound.play(holy ? 'shieldbash' : 'ironground', .05); s.bite(e, C.dmg * P.empower(), el, a + rand(-.25, .25), { how: 'blast', ...how(e) }); fx.sprite(S.STAR, e.x - dx * e.r, e.h * .5, e.z - dz * e.r, 1, .2, holy ? PALE : 0xffd0b0, { i: 1 }); });
    }, () => { fx.release(rib); if (P.dead) return; const X = P.x + dx * .6, Z = P.z + dz * .6; fx.wave(X, Z, 2.4, .4, holy ? GOLD : 0xc8b8b8, 1); fx.puff(X, .06, Z, .4, DUST, 5, .5); g.rig.push(dx * .15, dz * .15); });
  },
  /** One cut each way; where they meet they let go of the blade. */
  cross(x, z, dx, dz) {
    const g = this.g, P = g.player; const go = (delay, k) => g.after(delay, () => { if (P.dead) return; this.crossing(P.x, P.z, dx, dz, k); }); g.sound.play('swing'); P.later(.2, (ax, az) => { P.act.start(17); P.lit = true; g.after(.17, () => { if (P.dead) return; g.src = 'cross'; this.crossing(P.x, P.z, ax, az, 1); if (g.stats.mod?.twice) go(.26, .6); }); });
  },
  crossing(x, z, dx, dz, k) {
    const g = this.g, s = g.spells, fx = g.fx, C = I.cross, a = Math.atan2(dz, dx), R = 2 * wide(g, 'steel'), dur = C.far / C.sp, seen = new Set(), P = g.player, m = P.empower() * k; let last = 0; g.sound.play('swingbig'); g.sound.play('crossfly'); g.stop(.03); g.rig.kick(2.6); g.rig.push(dx * .2, dz * .2); fx.light(x + dx, 1.2, z + dz, 0xff4a3a, 30, .3);
    for (const t of [.78, -.78]) for (const n of [0, 1]) fx.cleave.cut(x + dx * .3, 1.05, z + dz * .3, a, { r: R * (1 - n * .1), span: 2.5, dur: dur + .1, v: C.sp * (1 - n * .06), tilt: t, flip: 1, kind: n ? 2 : 0, w: .5, grow: .25, rise: .12, wait: n * .03 }); const glow = { x, y: 1, z }, rib = [0, 1].map(i => fx.ribbon(glow, i ? 0x4a0a12 : 0xa01828, i ? .9 : .4));
    s.zones.push({ dur, t: 0, step(dt) { const d = this.t * C.sp, X = x + dx * d, Z = z + dz * d; glow.x = X; glow.z = Z; if (d - last > .55) { last = d; g.breakUrns(X, Z, 1.2); fx.decal(G.FIRE, X, Z, rand(.3, .45), rand(1.6, 2.6), RED, { rot: a + (Math.random() < .5 ? .7 : -.7), a: .8 }); fx.embers(X, .8, Z, 6, 0xff6a4a, { dir: a, cone: 1.1, speed: 6, up: 2, g: 8, size: .028, life: .5, i: 3 }); fx.shards(X, .06, Z, 3, 0x5b5160, { speed: 3, up: 4, size: .08 }); }
      s.near(X, Z, R * .8, e => { if (seen.has(e)) return; seen.add(e); g.src = 'cross'; s.bite(e, C.dmg * m, 'steel', a, { big: true, heavy: true, kb: 9, stagger: 3 }); for (const t of [.8, -.8]) fx.cleave.cut(e.x, e.h * .55, e.z, a + Math.PI / 2, { r: e.r + .7, span: 2.2, tilt: t + 1.57, dur: .22, kind: 3, w: .3 }); g.stop(.045); }); }, end: () => rib.forEach(r => fx.release(r)) });
  },
  /** From as high as the arms reach. */
  toll(x, z, dx, dz) {
    const g = this.g, P = g.player, s = g.spells, fx = g.fx, T = I.toll, a = Math.atan2(dz, dx), tx = x + dx * 1.6, tz = z + dz * 1.6, R = T.r * wide(g, 'steel'); let fell = 0; g.sound.play('ironground'); g.sound.play('bellblow', .05, 1); g.rig.kick(4); g.rig.shake(.5); g.distort(tx, tz, 3.6, .4, .016); fx.decal(G.FIRE, tx, tz, 1.4, 5, RED, { a: .85, rot: a }); fx.wave(tx, tz, R * 1.6, .5, 0x9a2230, 1); fx.light(tx, 1, tz, 0xff4a38, 34, .35); fx.shards(tx, .1, tz, 16, 0x5b5160, { dir: a, cone: 1.2, speed: 8, up: 8, size: .14, life: 1.4 });
    fx.cleave.cut(tx - dx * .6, 1.2, tz - dz * .6, a, { r: 2.4, span: 2.4, tilt: 1.57, dur: .4, kind: 2, w: .6 }); for (let i = 1; i < 6; i++) g.after(i * .035, () => { const X = x + dx * (1.4 + i * .7), Z = z + dz * (1.4 + i * .7); fx.decal(G.FIRE, X, Z, .42 - i * .03, 2.6, RED, { rot: a, a: .8 }); fx.puff(X, .06, Z, .26, DUST, 2, .2); });
    s.near(tx, tz, R, e => { const weak = e.hp < e.max / 3; if (weak && !e.boss) s.gash?.(e); s.bite(e, T.dmg * P.empower() * (weak ? e.boss || e.elite ? 1.6 : T.more : 1), 'steel', a, { big: true, heavy: true, kb: 10, stagger: 5, core: true }); if (e.dead || e.hp <= 0) fell++; }); g.stop(fell ? .09 : .06); if (fell) { this.cd.toll = .05; if (g.me === P) g.hud.callout(P.x, 2.6, P.z, 'Again', '#ff9a94', 'small'); }
  },
  /** The sun goes out. For six seconds the sword is everywhere. */
  eclipse(x, z) {
    const g = this.g, P = g.player, s = g.spells, fx = g.fx, C = I.fury, dur = C.dur + (g.stats.mod?.longnight ? 3 : 0); let n = 0, foot = 0; P.furyT = g.t + dur; g.sound.play('eclipse'); g.cinematic(1.1); g.rig.kick(7); g.rig.shake(.7); g.distort(x, z, 8, .7, .03); fx.wave(x, z, 8, .8, 0xa01020, 1.5); fx.decal(G.FIRE, x, z, 4, dur + 1, 0xff2418, { a: .9 }); fx.form(F.CROWN, x, .05, z, 4.6, .6, EL.steel.c, { h: .9 }); fx.light(x, 1.6, z, 0xff2a20, 50, .8); fx.shards(x, .1, z, 26, 0x4a3a40, { speed: 8, up: 11, size: .16, life: 1.8 });
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + rand(.3), L = rand(2, 4.4); for (let j = 1; j < 5; j++) fx.decal(G.FIRE, x + Math.cos(a) * L * j / 4, z + Math.sin(a) * L * j / 4, .42 - j * .05, dur * rand(.6, .9), 0xff2418, { rot: a + rand(-.4, .4), a: .9 }); } s.near(x, z, 4.4, e => s.bite(e, C.open, 'steel', Math.atan2(e.z - z, e.x - x), { ult: true, how: 'blast', big: true, heavy: true, kb: 14, stagger: 6, up: true }));
    for (let i = 0; i < 6; i++) g.after(.05 + i * .06, () => fx.cleave.cut(P.x, 1, P.z, i * 2.4, { r: 3 + i * .25, span: 2.7, tilt: rand(-.9, .9), dur: .34, kind: 2 }));
    this.run(dur, (k, dt, t) => {
      if (P.dead) { P.furyT = 0; return; } if (Math.random() < dt * 34) { const a = rand(TAU); fx.sprite(S.SMOKE, P.x + Math.cos(a) * .4, rand(.3, 1.6), P.z + Math.sin(a) * .3, rand(.16, .34), rand(.5, .9), Math.random() < .3 ? 0x5a0a10 : 0x120a0e, { vy: rand(1.2, 2.4), vx: -P.vx * .15, vz: -P.vz * .15, grow: 1.2, a: .6 }); } if (Math.random() < dt * 46) fx.embers(P.x + rand(-.5, .5), rand(.1, 1.7), P.z + rand(-.3, .4), 1, Math.random() < .3 ? 0xffb070 : 0xff2a20, { speed: .6, up: 3.4, g: -1.6, size: .03, life: .8, i: 3 });
      if ((foot += Math.hypot(P.vx, P.vz) * dt) > .7) { foot = 0; fx.decal(G.FIRE, P.x, P.z, .38, 2.2, 0xff2418, { rot: Math.atan2(P.vz, P.vx), a: .85 }); }
      if (t < n * C.step + .35) return; n++; const e = s.nearest(P.x, P.z, C.r); if (!e) return; g.src = 'ult'; const a = Math.atan2(e.z - P.z, e.x - P.x), X = e.x, Z = e.z; fx.cleave.cut(X - Math.cos(a) * .5, e.h * .5, Z - Math.sin(a) * .5, a + rand(-.6, .6), { r: 1.9, span: 2.7, tilt: rand(-1.5, 1.5), dur: .28, kind: 2, w: .55, flip: n % 2 ? 1 : -1 }); fx.cleave.cut(X, e.h * .55, Z, a + rand(-1, 1), { r: 1.3, span: 2.2, tilt: rand(-1.5, 1.5), dur: .2, kind: 3, w: .25, wait: .03 }); g.sound.play('swing', .05); g.stop(.02); g.rig.shake(.12);
      s.near(X, Z, 1.5, q => { s.bite(q, C.dmg, 'steel', a + rand(-.8, .8), { ult: true, big: q === e, kb: 3, stagger: 1.2 }); if (q.dead && g.stats.mod?.longnight && g.me === P) P.mend(4); });
    }, () => { fx.wave(P.x, P.z, 3, .5, 0x7a1a22, .6); });
  },

  /* ---------- the Paladin ---------- */
  /** Hammers of light: they turn about their own middle and about him, further and further out. */
  hammers(x, z, aa) {
    const g = this.g, P = g.player, H = I.hammers, n = H.n + (g.stats.mod?.orbit ? 2 : 0) + (g.t < (P.wrathT || 0) ? 2 : 0), R = H.r1 * g.stats.sigR * wide(g, 'holy'), pace = g.t < (P.wrathT || 0) ? 1.7 : 1.15; g.sound.play('hammers'); g.fx.shade(x, z, R * 1.25, H.dur * .9, .85); g.fx.decal(G.SIGIL, x, z, 1.8, .8, 0xffc85a); g.fx.wave(x, z, R * .7, .45, 0xffb52e, .5); g.after(.16, () => g.fx.wave(x, z, R, .6, 0xffd36a, 0)); g.fx.form(F.HELIX, x, .05, z, 1.4, .5, EL.holy.c, { h: 1.4, spin: 5 }); this.orbit({ n, dur: H.dur, dmg: H.dmg, again: H.again, a: aa, src: 'sig', at: t => H.r0 + (R - H.r0) * (t / H.dur) ** .8, turn: pace, stay: false, x, z }); g.gear.gifts.cast('holy', x, z, Math.cos(P.aimA), Math.sin(P.aimA));
  },
  /** stay: do they follow him, or the spot where they were called? at: how far out after t seconds. */
  orbit({ n, dur, dmg, again, a, at, turn, src, x, z, stay, ult }) {
    const g = this.g, P = g.player, s = g.spells, fx = g.fx, L = Array.from({ length: n }, (_, i) => { const q = fx.relicry.hammer({ x: P.x, y: .9, z: P.z, k: 0, s: 1.05 }); q.i = i; q.rib = i < 6 ? fx.ribbon(q, 0xffa030, .34) : null; q.hits = new Map(); return q; }); let whir = 0; const C = { x: P.x, z: P.z };
    this.run(dur, (k, dt, t) => {
      if (P.dead) for (const q of L) q.k = 0; C.x += (P.x - C.x) * (1 - Math.exp(-(stay ? 20 : 5) * dt)); C.z += (P.z - C.z) * (1 - Math.exp(-(stay ? 20 : 5) * dt)); const r = at(t), y0 = P.stand || 0; if ((whir -= dt) < 0) { whir = .2; g.sound.play('whir', .1, 1 - k); }
      for (const q of L) {
        q.k = clamp(t / .18) * clamp((dur - t) / .3); const w = a + q.i / n * TAU + t * TAU * turn; q.x = C.x + Math.cos(w) * r; q.z = C.z + Math.sin(w) * r; q.y = y0 + .85 + Math.sin(t * 5 + q.i * 2) * .1; q.yaw = -t * 17 - q.i; q.tilt = Math.sin(t * 6 + q.i) * .18; if (Math.random() < dt * 22) fx.embers(q.x, q.y, q.z, 1, Math.random() < .4 ? 0xfff0c0 : 0xffb040, { speed: .8, up: .8, g: 2, size: .026, life: .6, i: 3 }); if (Math.random() < dt * 7) fx.decal(G.GLOW, q.x, q.z, .8, .35, 0xffa838, { a: .5 });
        if (q.k > .5) s.near(q.x, q.z, .62, e => { if (g.t < (q.hits.get(e) || 0)) return; q.hits.set(e, g.t + again); if (g.t < (e.hamT || 0)) return; e.hamT = g.t + .1; g.src = src; q.hot = 1; const b = w + Math.PI / 2, judged = e.st.judge > 0; g.sound.play('hammerhit', .05); s.bite(e, dmg * (ult ? 1 : P.empower()), 'holy', b * .5 + Math.atan2(e.z - C.z, e.x - C.x) * .5, { how: 'blast', kb: 6, stagger: 1.6, big: true, ult }); fx.sprite(S.STAR, e.x, e.h * .5, e.z, .8, .16, PALE, { i: 1 }); fx.wave(e.x, e.z, 1.35, .3, 0xffb52e, 0); fx.embers(e.x, e.h * .5, e.z, 7, 0xffc040, { speed: 4.5, up: 3.5, g: 9, size: .03, life: .6, i: 3 }); g.stop(.02); g.rig.shake(.1); if (judged && g.stats.mod?.bells && g.t > (e.bellT || 0)) { e.bellT = g.t + .6; g.sound.play('bellblow', .08); fx.wave(e.x, e.z, 2, .35, GOLD, .5); s.near(e.x, e.z, 1.9, o => { if (o !== e) s.hit(o, 9, 'holy', { raw: true, how: 'blast', kb: 4, dx: o.x - e.x, dz: o.z - e.z }); }); } });
        if (Math.random() < dt * 5) g.breakUrns(q.x, q.z, .4);
      }
    }, () => { for (const q of L) { q.dead = true; if (q.rib) fx.release(q.rib); if (!P.dead) fx.embers(q.x, q.y, q.z, 8, 0xffd070, { speed: 3, up: 2.6, g: 4, size: .03, life: .7, i: 3 }); } });
  },
  /** The heel of the hammer on stone, and the stone remembers a prayer. */
  ground(x, z) {
    const g = this.g, s = g.spells, fx = g.fx, C = I.ground, big = g.stats.mod?.sanctum, R = C.r * wide(g, 'holy') * (big ? 1.3 : 1), dur = C.dur + (big ? 3 : 0), y = g.player.stand || 0; let n = 0; g.sound.play('sanctum'); g.rig.kick(2.4); g.rig.shake(.3); g.distort(x, z, R * 1.3, .4, .01); s.crater(x, z, .9, false); fx.wave(x, z, R * 1.2, .55, GOLD, 1); fx.light(x, 1.4, z, 0xffb850, 15, .6);
    const ring = [[1, .16, 1], [.72, -.24, .75], [.4, .4, .6]].map(([k, w, a]) => ({ d: fx.decal(G.SIGIL, x, z, R * k, dur, 0xffbe50, { a }), w, k })), glow = fx.decal(G.GLOW, x, z, R * 1.05, dur, 0xffa83a, { a: .42 });
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; g.after(.02 + i * .008, () => fx.embers(x + Math.cos(a) * R * .94, y + .1, z + Math.sin(a) * R * .94, 4, 0xffe0a0, { speed: .4, up: 5, g: 1, life: 1, size: .034, i: 3 })); }
    this.run(dur, (k, dt, t) => { const o = io(clamp(t / .3)) * clamp((dur - t) / .5); for (const q of ring) { q.d.rot = t * q.w; q.d.sx = q.d.sz = R * q.k * (.3 + .7 * o); } glow.a = .42 * o * (.85 + .15 * Math.sin(t * 5)); if (Math.random() < dt * 46) { const a = rand(TAU), r = R * Math.sqrt(rand(1)); fx.embers(x + Math.cos(a) * r, y + .05, z + Math.sin(a) * r, 1, Math.random() < .3 ? 0xfff4d0 : 0xffc050, { speed: .15, up: rand(1.4, 3), g: -.7, life: 1.2, size: rand(.02, .04), drag: .7, i: 3 }); } if (Math.random() < dt * 5) { const a = rand(TAU), r = R * rand(.3, .95); fx.sprite(S.BEAM, x + Math.cos(a) * r, y + 1.1, z + Math.sin(a) * r, 1, .7, 0xffd488, { ax: 0, ay: 1.3, az: -.2, w: .12 }); }
      if (t < n * C.step) return; n++; g.src = 'ground'; let hit = 0; s.near(x, z, R, e => { hit++; s.hit(e, C.dmg, 'holy', { how: 'beam', kb: 0, stagger: .3 }); fx.embers(e.x, .1, e.z, 4, 0xffc050, { speed: 1, up: 4, g: 0, size: .03, life: .5, i: 3 }); }); if (hit) g.sound.play('holyburn', .2); const M = g.me; if (!M.dead && M.hp < M.max && Math.hypot(M.x - x, M.z - z) < R) M.mend(C.mend); });
  },
  /** A small piece of holy ground, for whoever wears the Pilgrim's Maul. */
  hallow(x, z, r, dur) {
    const g = this.g, s = g.spells, fx = g.fx, y = g.player.stand || 0; let n = 0; g.sound.play('holyburn'); fx.decal(G.SIGIL, x, z, r, dur, 0xffbe50, { a: .8 }); fx.decal(G.GLOW, x, z, r * 1.1, dur, 0xffa83a, { a: .35 });
    this.run(dur, (k, dt, t) => { if (Math.random() < dt * 18) { const a = rand(TAU), q = r * Math.sqrt(rand(1)); fx.embers(x + Math.cos(a) * q, y + .05, z + Math.sin(a) * q, 1, 0xffd070, { speed: .1, up: 2, g: -.6, life: 1, size: .026, i: 3 }); } if (t < n * .5) return; n++; s.near(x, z, r, e => s.hit(e, 6, 'holy', { raw: true, how: 'beam', kb: 0, stagger: .2 })); });
  },
  ram(x, z, dx, dz) { const g = this.g; g.src = 'ram'; g.sound.play('charge'); this.rushOf(I.ram, dx, dz, 'holy', () => ({ kb: 17, stagger: 5, stun: .9, big: true, heavy: true })); this.ward(I.ram.shield, 'light'); },
  /** A light over the spot while the hammer goes up. */
  pre_fist(w) { const g = this.g, P = g.player, fx = g.fx, L = {}; [L.x, L.z] = P.reach(9); g.sound.play('gather'); g.rig.tighten(w); const r = [0, 1].map(i => fx.decal(G.SIGIL, L.x, L.z, .1, w + .25, i ? 0xfff0c4 : 0xffb84a, { y: i ? 5.5 : undefined })); this.run(w, k => { [L.x, L.z] = P.reach(9); r.forEach((q, i) => { q.x = L.x; q.z = L.z; q.sx = q.sz = 2.3 * io(k) * (i ? .8 : 1); q.rot = k * (i ? -3 : 2); }); }); return L; },
  fist(x, z, dx, dz, tx, tz) {
    const g = this.g, s = g.spells, fx = g.fx, C = I.fist, R = C.r * wide(g, 'holy'), host = g.stats.mod?.host, n = host ? 14 : 8, P = g.player; g.rig.kick(6); g.rig.shake(.65); g.stop(.05); g.flash(EL.holy.c, .14); g.distort(tx, tz, 6, .5, .024); s.beam(tx, tz, R, C.dmg * P.empower(), { great: true }); fx.wave(tx, tz, R * 2.2, .6, GOLD, 1.4); fx.form(F.CROWN, tx, .05, tz, R * 1.3, .5, EL.holy.c, { h: 1 });
    const seen = new Map(); for (let i = 0; i < n; i++) { let a = i / n * TAU + .2, d = 0, px = tx, pz = tz, tgt = host ? s.nearest(tx + Math.cos(a) * 3, tz + Math.sin(a) * 3, 6) : null; for (let j = 0; j < 7; j++) g.after(.05 + j * .045, () => { if (tgt && !tgt.dead) a += clamp(angDiff(a, Math.atan2(tgt.z - pz, tgt.x - px)), -.7, .7); const L = .95, w = a + rand(-.35, .35), qx = px + Math.cos(w) * L, qz = pz + Math.sin(w) * L; d += L; fx.bolts.add({ x: px, y: .16, z: pz }, { x: qx, y: .16, z: qz }, { w: .17 - j * .012, dur: .2, fork: .5, wild: .9, hue: 3, flat: true }); if (j % 2) fx.decal(G.GLOW, qx, qz, .7, .4, 0xffb84a, { a: .7 }); px = qx; pz = qz; g.src = 'fist'; s.near(qx, qz, .7, e => { if (g.t < (seen.get(e) || 0)) return; seen.set(e, g.t + .3); s.hit(e, C.side, 'holy', { how: 'chain', kb: 4, ray: true, stagger: 1.5, dx: Math.cos(w), dz: Math.sin(w) }); }); }); }
  },
  /** Out, through them, and home again. */
  thrown(x, z, dx, dz) {
    const g = this.g, P = g.player, s = g.spells, fx = g.fx, T = I.thrown, a = Math.atan2(dz, dx), free = g.world.reach(x, z, dx, dz, T.far, .25, .3), q = fx.relicry.hammer({ x, y: 1, z, s: 1.5, k: 1 }), rib = [fx.ribbon(q, 0xffa838, .55), fx.ribbon(q, 0x7a3c08, .95)], out = new Set(), home = new Set(); let whir = 0, hitWall = free < T.far - .4; g.sound.play('swingbig'); g.sound.play('hammers'); g.rig.kick(1.8); P.bareT = g.t + T.dur;
    this.run(T.dur, (k, dt, t) => { const f = k < .5 ? 1 - (1 - k * 2) ** 2 : 1 - ((k - .5) * 2) ** 2, back = k >= .5; if (!back) { q.x = x + dx * free * f; q.z = z + dz * free * f; } else { if (hitWall) { hitWall = false; g.sound.play('ironground'); g.rig.shake(.3); fx.shards(q.x, 1, q.z, 12, 0x8a7f78, { speed: 6, up: 5, size: .1 }); } const u = ((k - .5) * 2) ** 2, X = x + dx * free, Z = z + dz * free, side = Math.sin(u * Math.PI) * 1.3; q.x = X + (P.x - X) * u - dz * side; q.z = Z + (P.z - Z) * u + dx * side; } q.y = 1 + (P.stand || 0); q.yaw = t * 26; q.tilt = .1; if ((whir -= dt) < 0) { whir = .13; g.sound.play('whir', .05, .8); } fx.embers(q.x, q.y, q.z, 1, 0xffd070, { speed: 1.4, up: .8, g: 3, size: .03, life: .6, i: 3 }); g.breakUrns(q.x, q.z, .7);
      const S0 = back ? home : out; s.near(q.x, q.z, .95 * wide(g, 'holy'), e => { if (S0.has(e)) return; S0.add(e); q.hot = 1; g.src = 'thrown'; g.sound.play('hammerhit', .03); s.bite(e, T.dmg * P.empower(), 'holy', back ? a + Math.PI : a, { how: 'blast', big: true, heavy: !back, kb: 9, stagger: 2.4 }); g.stop(.035); g.rig.shake(.18); fx.sprite(S.STAR, e.x, e.h * .5, e.z, 1, .18, PALE, { i: 1 }); }); }, () => { q.dead = true; rib.forEach(r => fx.release(r)); P.bareT = 0; if (!P.dead) { g.sound.play('clank'); P.kick(-1.6, 0, .3); fx.embers(P.x, 1.1, P.z, 10, 0xffe0a0, { speed: 3, up: 2, size: .028, life: .5, i: 3 }); } });
  },
  /** Eight hammers, and wings to carry them. */
  wrath(x, z) {
    const g = this.g, P = g.player, s = g.spells, fx = g.fx, C = I.wrath; let foot = 0; P.wrathT = g.t + C.dur; g.sound.play('wrath'); g.cinematic(1.2); g.rig.kick(7); g.rig.shake(.6); g.flash(EL.holy.c, .18); g.distort(x, z, 8, .7, .026); s.beam(x, z, 4.6, C.open, { great: true, ult: true, up: true }); fx.wave(x, z, 8.5, .8, GOLD, 1.5); fx.decal(G.SIGIL, x, z, 4.6, 1.8, 0xffc85a); for (let i = 0; i < 3; i++) g.after(i * .1, () => fx.form(F.HELIX, P.x, .05, P.z, 1.5 + i * .4, 1, EL.holy.c, { yaw: i * 2.1, h: 2.6 - i * .3, spin: 7 })); fx.relicry.wear(P, true);
    this.orbit({ n: C.n, dur: C.dur, dmg: C.dmg, again: .36, a: P.aimA, at: t => C.r * wide(g, 'holy') * (.35 + .65 * io(clamp(t / .5))) + Math.sin(t * 1.9) * .35, turn: 1.05, src: 'ult', stay: true, ult: true });
    this.run(C.dur, (k, dt) => { if (P.dead) { P.wrathT = 0; fx.relicry.wear(P, false); return; } if (Math.random() < dt * 26) fx.embers(P.x + rand(-1.3, 1.3), rand(1, 2.8), P.z - .2, 1, 0xffe8b0, { speed: .4, up: -.6, g: .5, size: .036, life: 1.4, drag: 1, i: 3 }); if ((foot += Math.hypot(P.vx, P.vz) * dt) > 1.9) { foot = 0; g.src = 'ult'; s.crater(P.x, P.z, .75, false); g.sound.play('ironground', .1); s.near(P.x, P.z, 1.9, e => s.hit(e, 12, 'holy', { ult: true, how: 'blast', kb: 6, stagger: 1.2, dx: e.x - P.x, dz: e.z - P.z })); } }, () => { fx.relicry.wear(P, false); });
  }
};
