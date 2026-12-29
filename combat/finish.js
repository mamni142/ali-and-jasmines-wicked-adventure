// The finish on the four schools of magic: power gathering before a spell, the moment it leaves the staff, and how each great spell opens.
// Only what is seen. Damage, reach and timing are decided in spells.js and stay there.
import { G, S } from '../engine/vfx.js';
import { F } from '../engine/forms.js';
import { grade } from '../engine/grade.js';
import { rand, TAU } from '../engine/util.js';
import { EL } from './spells.js';
/** [bright, deep] sparks of each school */
const GLINT = { fire: [0xffd27a, 0xff7a1c], lightning: [0xe4fbff, 0x6fc4ff], frost: [0xffffff, 0x8fe4ff], arcane: [0xffc8f4, 0x9a5cff] };
export const FINISH = {
  /** Light is drawn out of the air and off the stones, faster and faster, until it sits in the crystal. k: how great the spell is. */
  gather(el, dur, k = 1) {
    const g = this.g, P = g.player, fx = g.fx, [hi, lo] = GLINT[el] || GLINT.arcane, c = EL[el].c, n = Math.min(26, grade.some(Math.round(11 * k)));
    const L = [...Array(n)].map((_, i) => ({ a: i / n * TAU + rand(.5), r: rand(.9, 1.7) * k, y: rand(-1.1, .5), w: rand(.7, 1.3), q: rand(.18), s: fx.sprite(S.GLOW, 0, -9, 0, .05, dur + .02, i % 3 ? hi : lo, { i: 1.3 }) }));
    const T0 = P.staffTip, threads = [...Array(k > 1.2 ? 3 : 2)].map((_, i) => { const p = { x: T0.x, y: T0.y, z: T0.z, a: i / (k > 1.2 ? 3 : 2) * TAU, r: .75 * k }; return { p, rib: null }; });
    fx.decal(G.SIGIL, P.x, P.z, .95 * k, dur + .3, c, { a: .7 }); let m = 0;
    const z = { dur, t: 0, step: dt => {
      const T = P.staffTip, u = Math.min(1, z.t / dur);
      for (const p of L) { const v = Math.max(0, (u - p.q) / (1 - p.q)), q = 1 - v ** 2.4, a = p.a + v * v * 4.2; p.s.x = T.x + Math.cos(a) * p.r * q; p.s.y = Math.max(.08, T.y + p.y * q); p.s.z = T.z + Math.sin(a) * p.r * q; p.s.w = p.s.ax = (.028 + .03 * v) * p.w; }
      for (const { p } of threads) { const q = (1 - u * u) * p.r + .04, a = p.a + u * 7.5; p.x = T.x + Math.cos(a) * q; p.y = T.y + (1 - u) * -.5 * k + Math.sin(a * .5) * .08; p.z = T.z + Math.sin(a) * q; }
      for (const t of threads) t.rib ||= fx.ribbon(t.p, c, .06 + .02 * k);
      if ((m -= dt) <= 0) { m = .03; const a = rand(TAU), q = rand(.8, 1.5) * k; fx.embers(P.x + Math.cos(a) * q, .08, P.z + Math.sin(a) * q, 1, lo, { dir: a + Math.PI, cone: .3, speed: q * 1.6, up: 3.4, g: 1, life: .5, size: .024, drag: 1, i: 3 }); }
    }, end: () => { for (const p of L) p.s.dead = true; for (const t of threads) fx.release(t.rib); const T = P.staffTip; fx.sprite(S.STAR, T.x, T.y, T.z, .6 * k, .14, lo, { i: .9 }); } };
    this.zones.push(z);
  },
  /** The shot leaves the crystal; fire has its own (muzzle). */
  leave(el, x, y, z, a, big) {
    const fx = this.g.fx, [hi, lo] = GLINT[el], k = big ? 1.5 : 1, X = x + Math.cos(a) * .25, Z = z + Math.sin(a) * .25;
    fx.sprite(S.STAR, X, y, Z, .7 * k, .15, hi, { i: 1.1 }); fx.embers(X, y, Z, Math.round(7 * k), lo, { dir: a, cone: .42, speed: 13, up: 2.6, g: 8, size: .03, life: .42, drag: 2.2, i: 3 }); this.g.player.kick(2.2 * k, 0, .5);
    if (el === 'frost') { fx.shards(X, y - .2, Z, big ? 8 : 4, 0xa5ecff, { dir: a, cone: .8, speed: 5, up: 3.5, size: .05, glow: .6, life: .8 }); for (let i = 0; i < (big ? 4 : 2); i++) fx.sprite(S.SMOKE, X, y, Z, rand(.18, .3) * k, rand(.3, .5), 0x9fdcea, { vx: Math.cos(a + rand(-.7, .7)) * 2.4, vz: Math.sin(a + rand(-.7, .7)) * 2.4, vy: .3, grow: 1.4, a: .22 }); }
    if (el === 'arcane') fx.embers(X, y, Z, Math.round(5 * k), hi, { speed: 2.4, up: 1.6, g: .4, life: .8, size: .034, kind: 2, i: 2.4 });
    if (el === 'lightning') for (let i = 0; i < (big ? 4 : 2); i++) { const b = a + rand(-1.5, 1.5), q = rand(.4, .8) * k; fx.bolts.add({ x, y, z }, { x: x + Math.cos(b) * q, y: y + rand(-.4, .4), z: z + Math.sin(b) * q }, { w: .08, dur: rand(.1, .18), fork: .5, wild: 1.6 }); }
  },
  /** One link of the chain: a thick stroke with branches, a thin one that lingers after it, and sparks that fall from the line. */
  link(p, q, k) {
    const fx = this.g.fx, [hi, lo] = GLINT.lightning; fx.bolts.add(p, q, { w: .11 * k, dur: .2, fork: .8, wild: 1 }); fx.bolts.add(p, q, { w: .05 * k, dur: .3, fork: .3, wild: 1.7, delay: .07, hue: .5 });
    for (let i = 1; i < 6; i++) { const u = i / 6 + rand(-.07, .07); fx.embers(p.x + (q.x - p.x) * u, p.y + (q.y - p.y) * u, p.z + (q.z - p.z) * u, 1, i % 2 ? hi : lo, { speed: 1.8, up: 1.6, g: 13, e: .5, life: .7, size: .024, i: 3 }); }
  },
  /** Two threads wound round a heavy shot. */
  twine(p) {
    if (!p.tw) { const c = p.c || EL[p.el].c; p.tw = [0, 1].map(i => { const s = { x: p.x, y: p.y, z: p.z }; return { s, i, rib: this.g.fx.ribbon(s, c, p.size * .13) }; }); }
    const r = p.size * .55 * Math.min(1, p.t * 9); for (const { s, i } of p.tw) { const a = p.t * 21 + i * Math.PI, o = Math.cos(a) * r; s.x = p.x - p.dz * o; s.z = p.z + p.dx * o; s.y = p.y + Math.sin(a) * r; }
  },
  /** How the great spell opens: each school in its own matter, never the same ring in another colour. */
  opening(el, x, z) {
    const g = this.g, fx = g.fx, c = EL[el].c, [hi, lo] = GLINT[el]; this.gust(x, z, 8, .8, 1.5); fx.shade(x, z, 6.5, 1.4, .8);
    if (el === 'fire') {
      fx.form(F.FIREWAVE, x, .04, z, 7.4, .95, c, { h: 1.7 }); g.after(.1, () => fx.form(F.WALL, x, .03, z, 3.6, .8, c, { h: 2, yaw: rand(TAU) })); fx.form(F.PILLAR, x, .03, z, 1.5, .7, c, { h: 5 }); fx.decal(G.FIRE, x, z, 5, 3.2, c, { y: .015, a: .9 });
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + rand(.3); fx.blaze.add(x + Math.cos(a) * 1.2, z + Math.sin(a) * 1.2, rand(1, 1.8), rand(.28, .42), rand(.55, .85), { vx: Math.cos(a) * 11, vz: Math.sin(a) * 11, drag: 3.4, cx: x, cz: z, spin: 2.4 }); }
    }
    if (el === 'lightning') {
      fx.form(F.VOLTDISC, x, .03, z, 7, 1.25, c); fx.form(F.IONS, x, .03, z, 2.6, 1, c, { h: 4.6 });
      for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + rand(.4), q = rand(3.6, 6.4); fx.bolts.add({ x: x + Math.cos(a) * .7, y: .07, z: z + Math.sin(a) * .7 }, { x: x + Math.cos(a) * q, y: .07, z: z + Math.sin(a) * q * .85 }, { w: rand(.16, .26), dur: rand(.22, .36), fork: .9, wild: 1.3, flat: true, delay: rand(.14), hue: rand(.5) }); }
    }
    if (el === 'frost') {
      fx.form(F.ICEDISC, x, .03, z, 9.5, 2.9, c); fx.form(F.FIREWAVE, x, .04, z, 8.2, 1, c, { h: 1 }); // the same wave as freezing vapour
      for (let i = 0; i < 20; i++) { const a = i / 20 * TAU + rand(.25); g.after(rand(.1), () => fx.shards(x + Math.cos(a) * 1.4, .15, z + Math.sin(a) * 1.4, 2, i % 2 ? 0xdaf8ff : 0x5fc0ea, { dir: a, cone: .25, speed: 11, up: 5, size: .09, glow: .6, life: 1.4 })); }
    }
    if (el === 'arcane') {
      fx.form(F.GALAXY, x, .03, z, 6.2, 1.5, c); fx.form(F.STRANDS, x, .03, z, 2.8, 1.3, c, { h: 4.4 });
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, q = rand(1, 5); fx.embers(x + Math.cos(a) * q, rand(.1, .5), z + Math.sin(a) * q, 1, i % 3 ? 0xb890ff : hi, { dir: a + 1.5, cone: .3, speed: rand(1, 3), up: rand(2, 5), g: -.4, drag: 1.3, life: rand(1.2, 2.4), size: rand(.03, .055), kind: 2, i: 2.4 }); }
    }
    fx.embers(x, .4, z, 54, lo, { speed: 16, up: 6, g: 12, e: .4, size: .034, life: 1.1, drag: 1.4, i: 3 }); fx.embers(x, .6, z, 22, hi, { speed: 4, up: 12, g: 6, size: .028, life: 1.5, drag: 1, i: 3 });
  }
};
