// What the younger legends do: a bell that tolls, candles that count, paper cranes, a borrowed minute. Everything here has a rest of its own, and nothing can wake itself.
import * as THREE from 'three/webgpu';
import { G, S } from '../engine/vfx.js';
import { rand, clamp, damp, TAU } from '../engine/util.js';
import { ELEMENTS, EL } from './spells.js';

const Y1 = new THREE.Vector3(0, 1, 0), X1 = new THREE.Vector3(1, 0, 0), Q = new THREE.Quaternion(), GOLD = [1, .62, .26], PALE = [.78, .72, .62], VERD = 0x7fc4b2, FLAME = 0xffa24a, PAPER = 0xf4eee2, io = k => k * k * (3 - 2 * k);
/** Every number of every gift in one place: seconds, paces, points of damage. */
export const TUNE = {
  toll: { wait: 1.4, r: 5.2, dmg: 24, pull: 9 }, vane: { cd: 4 }, visor: { cap: .15 }, candles: { n: 7, gap: 1, dmg: 60, r: 4.5 }, undertow: { part: .3, dur: 4 }, crane: { n: 3, cd: 5, dmg: 10, r: 1.55 }, gilt: { cd: 6, dmg: 10, mark: 4, more: 1.12 }, miles: { way: 8 },
  minute: { back: 6, cd: 20, most: .3 }, tortoise: { wait: 4, hp: 2, part: .67 }, viper: { more: 1.7, cost: 1, low: .3 }, firefly: { cd: 6, dmg: 6, r: 9 }, wolf: { cd: 3, last: 4 }, thistle: { cd: 4, dmg: 12, r: 3.2 }, moon: { cd: 5, s: 1.5 } };
const T = TUNE, thing = (key, seed, dye = GOLD, trim = GOLD) => ({ it: { tier: 4 }, key, x: 0, y: 0, z: 0, fy: 0, q: new THREE.Quaternion(), dye: [...dye], trim: [...trim], seed, sq: 1, k: 0 });
export class Gifts {
  constructor(g) { this.g = g; this.bell = thing('bell', 1.7, GOLD, [.72, .55, .3]); this.fly = thing('fly', 3.1); this.birds = [0, 1, 2].map(i => Object.assign(thing('bird', i * 2.3, GOLD, PALE), { t: 0, tgt: null, el: 'arcane', u: 0 })); this.wicks = Array.from({ length: T.candles.n }, (_, i) => thing('taper', i * 1.3)); this.past = new Float32Array(Math.round(T.minute.back / .5)); this.clear(); }
  get pass() { return this.g.stats.pass || 0; }
  clear() { Object.assign(this, { lit: 0, litT: 0, owed: 0, owedT: 0, drip: 0, vaneT: 0, old: null, oldT: 0, way: 0, wolfT: -9, thornT: 0, moonT: 0, backT: 0, stingT: 2, sting: 0, prey: null, mend: 0, past0: 0, pastT: 0 }); this.bell.on = false; this.past.fill(0); for (const b of this.birds) { b.t = 0; b.tgt = null; b.out = false; } this.lx = null; }

  /* ---------- what the hero does ---------- */
  /** A signature spell has left the staff. */
  cast(el, x, z, dx, dz) {
    const g = this.g, p = this.pass, fx = g.fx;
    if (p.toll && !this.bell.on) { const b = this.bell, c = EL[el].c; Object.assign(b, { on: true, t: 0, el, x: x - dx * .95, z: z - dz * .95, fy: g.player.fy || 0, rung: false }); b.dye[0] = c.r; b.dye[1] = c.g; b.dye[2] = c.b; fx.decal(G.SIGIL, b.x, b.z, 1.3, 1.5, VERD, { a: .6 }); }
    if (p.candles && this.lit >= T.candles.n) { this.lit = 0; const P = g.player, L = T.candles; g.after(.16, () => { if (P.dead) return; g.hud.callout(P.x, 2.6, P.z, 'All seven', '#ffd9a0'); g.sound.play('flamenova'); g.spells.blast(P.x, P.z, L.r, L.dmg, 'fire', { raw: true, heavy: true, kb: 10, stagger: 3, amp: true }); for (let i = 0; i < L.n; i++) { const a = i / L.n * TAU; fx.embers(P.x + Math.cos(a) * .6, 1.9, P.z + Math.sin(a) * .6, 5, FLAME, { dir: a, cone: .25, speed: 7, up: 3, g: 7, size: .036, life: .8, i: 3 }); } }); }
  }
  /** The element has changed from `was`. */
  turned(was) {
    const g = this.g, p = this.pass, P = g.player; if (p.vane && g.t > this.vaneT) { this.old = was; this.oldT = g.t + 4; }
    if (g.stats.moon && g.t > this.moonT && P.sig.some(s => s > .05)) { this.moonT = g.t + T.moon.cd; for (let i = 0; i < 6; i++) if (P.sig[i] > .05) P.sig[i] = Math.max(.02, P.sig[i] - T.moon.s); g.sound.play('mote'); g.fx.sprite(S.STAR, P.x, 1.9, P.z, .8, .35, 0xcfc4ff, { i: .8 }); g.fx.embers(P.x, .3, P.z, 10, 0xcfc4ff, { speed: 1.6, up: 4, g: 2, life: .8, size: .028 }); }
  }
  /** A primary spell leaves: the wind that has just turned brings the other one with it. */
  prim(x, z, dx, dz) { const g = this.g, el = this.old; if (!el || g.t > this.oldT) { this.old = null; return; } this.old = null; this.vaneT = g.t + T.vane.cd; g.after(.09, () => { if (g.player.dead || el === ELEMENTS[g.player.el].id) return; g.fx.decal(G.SIGIL, x, z, 1.1, .5, EL[el].c); g.spells.primary(el, 2, x, z, dx, dz); }); }
  /** Miles in the soles: the next shot is the great one. */
  far(step) { if (!this.pass.miles || step === 2 || this.way < T.miles.way) return step; this.way = 0; this.g.sound.play('snap', .03); this.g.fx.embers(this.g.player.x, .12, this.g.player.z, 14, 0xd8b98a, { speed: 3.4, up: 2, g: 6, life: .7, size: .03 }); return 2; }
  /** The serpent takes its share before it gives. */
  bite(step) { const P = this.g.player, V = T.viper; if (step !== 2 || !this.pass.viper || P.hp < P.max * V.low) return 1; P.hp = Math.max(1, P.hp - V.cost); this.g.fx.embers(P.staffTip.x, P.staffTip.y, P.staffTip.z, 7, 0xd8203a, { speed: 2.6, up: 1.6, g: 5, life: .5, size: .034, i: 2 }); return V.more; }
  /** The ultimate hands back the minute it borrowed. */
  back() { if (!this.pass.minute || this.g.t < this.backT) return; const P = this.g.player; let b = 0; for (const h of this.past) if (h > b) b = h; b = Math.min(b, P.max, P.hp + P.max * T.minute.most); if (b > P.hp + 1) { this.backT = this.g.t + T.minute.cd; P.heal(b - P.hp); this.g.sound.play('heal'); this.g.fx.decal(G.SIGIL, P.x, P.z, 1.8, 1.1, 0xffc9d8); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; this.g.fx.embers(P.x + Math.cos(a), 1.9, P.z + Math.sin(a), 1, 0xffd6c0, { dir: a + 1.9, cone: .1, speed: 2.6, up: -1.6, g: -1, life: .8, size: .034, drag: .6 }); } } this.past.fill(P.hp); }

  /* ---------- what is done to the hero ---------- */
  /** The rested shell turns a third of a blow; and no single one goes deeper than the visor lets it. */
  cap(d) { const P = this.g.player; if (this.pass.tortoise && P.calm > T.tortoise.wait && d > 1) { d = Math.ceil(d * T.tortoise.part); this.g.sound.play('splinter', .05); this.g.fx.shards(P.x, 1, P.z, 14, 0x6fae98, { speed: 6, up: 4, size: .09, glow: .3, life: 1 }); this.g.fx.decal(G.SIGIL, P.x, P.z, 1.4, .6, 0x8fd0b8); } if (!this.pass.visor) return d; const m = Math.ceil(P.max * T.visor.cap); if (d <= m) return d; this.g.sound.play('clank'); this.g.fx.embers(P.x, 1.6, P.z, 12, 0xffd27a, { speed: 6, up: 4, g: 14, e: .5, size: .026, life: .6, i: 3 }); return m; }
  /** Part of what is left after the shield goes under, and comes up again slowly. */
  sink(d) { if (!this.pass.undertow || d < 2) return d; const w = Math.round(d * T.undertow.part); this.owed += w; this.owedT = T.undertow.dur; this.g.fx.embers(this.g.player.x, .9, this.g.player.z, 9, VERD, { speed: 2.4, up: 2.6, g: 9, life: .8, size: .036 }); return d - w; }
  /** Struck through to the skin: the thistle answers. */
  struck() {
    const g = this.g, P = g.player, L = T.thistle; if (!g.stats.thistle || P.dead || g.t < this.thornT) return; this.thornT = g.t + L.cd; const { x, z } = P; g.sound.play('fan'); g.fx.wave(x, z, L.r * 1.3, .4, 0xc07ad0, .9); g.fx.shards(x, .8, z, 16, 0xc4d2b8, { speed: 9, up: 3, size: .07, glow: .25, life: .8 }); g.fx.embers(x, .9, z, 16, 0xd58ae0, { speed: 6, up: 4, g: 5, life: .9, size: .034 });
    g.after(.04, () => g.spells.near(x, z, L.r, e => g.spells.hit(e, L.dmg, P.elem.id, { raw: true, kb: 13, stagger: 3, dx: e.x - x, dz: e.z - z })));
  }
  /** Something flies at the hero, and a crane has been waiting for just that. */
  snatch(p) {
    const g = this.g, P = g.player; if (!this.pass.crane || P.dead || (P.x - p.x) ** 2 + (P.z - p.z) ** 2 > T.crane.r ** 2) return false; const b = this.birds.find(b => !b.out && b.t <= 0); if (!b) return false;
    b.out = true; b.u = 0; b.el = P.elem.id; b.tgt = g.spells.nearest(P.x, P.z, 13); b.x = p.x; b.z = p.z; b.y = p.y; g.sound.play('toss'); g.fx.embers(p.x, p.y, p.z, 8, PAPER, { speed: 3, up: 2, g: 3, life: .7, size: .04, drag: 1.4 }); return true;
  }

  /* ---------- what is done to foes ---------- */
  /** First hit after a dash. */
  pounce() { const g = this.g, P = g.player, d = P.duskT ?? -99; if (d < this.wolfT || g.t < this.wolfT + T.wolf.cd || g.t - d > T.wolf.last) return false; this.wolfT = g.t; g.fx.sprite(S.STAR, P.x, 1.3, P.z, .9, .22, 0xdfe6ff, { i: .8 }); return true; }
  /** One more candle, a second after the last at the soonest. */
  light() { const g = this.g; if (!this.pass.candles || this.lit >= T.candles.n || g.t < this.litT) return; this.litT = g.t + T.candles.gap; this.wicks[this.lit].k = 0; if (++this.lit === T.candles.n) { g.sound.play('ready'); g.flash(EL.fire.c, .05); } else g.sound.play('mote', .05); }
  /** The last spark goes on: three foes near the fallen one. */
  spark(e, el) { const g = this.g; if (!this.pass.skychain || el !== 'lightning') return; const quick = g.t < (this.sparkT || 0); this.sparkT = g.t + 4; if (!quick) { g.gear.apply(); const wait = () => g.after(Math.max(.1, this.sparkT - g.t), () => g.t < this.sparkT - .02 ? wait() : g.gear.apply()); wait(); } if (g.t < (this.arcT || 0)) return; this.arcT = g.t + .25; const L = []; g.spells.near(e.x, e.z, 6.5, o => { if (o !== e && !o.dead) L.push(o); }); L.sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z)); for (const o of L.slice(0, 3)) { g.fx.bolts.add({ x: e.x, y: 1.1, z: e.z }, { x: o.x, y: o.h * .5, z: o.z }, { w: .2, dur: .3, fork: 1 }); g.after(.08, () => { if (!o.dead) g.spells.hit(o, 26, 'lightning', { raw: true, how: 'beam', kb: 3, dx: o.x - e.x, dz: o.z - e.z, stagger: 1.5 }); }); } }
  onKill(e, el) { if (this.pass.gravemaw) { const g = this.g; this.graves = g.t < (this.graveT || 0) ? Math.min(5, this.graves + 1) : 1; this.graveT = g.t + 6; } this.spark(e, el); this.light(); if (this.owed > 0) { this.owed = 0; const P = this.g.player; this.g.fx.embers(P.x, .2, P.z, 14, 0xbfeee2, { speed: 1.4, up: 5, g: 4, life: .8, size: .03 }); } }

  update(dt) {
    const g = this.g, P = g.player, p = this.pass, fx = g.fx, s = g.spells, on = g.state === 'play' && !P.dead; this.dt = dt; if (!on || dt <= 0) return;
    if (this.lx !== null && P.dashT <= 0) { const d = Math.hypot(P.x - this.lx, P.z - this.lz); if (d < 1.2) this.way = Math.min(T.miles.way, this.way + d); } this.lx = P.x; this.lz = P.z; if (p.miles && this.way >= T.miles.way && Math.random() < dt * 9) fx.embers(P.x + rand(-.25, .25), .08, P.z + rand(-.2, .2), 1, 0xe8b878, { speed: .5, up: 1.6, g: .4, life: .6, size: .026 });
    if (p.minute && (this.pastT -= dt) <= 0) { this.pastT = .5; this.past[this.past0 = (this.past0 + 1) % this.past.length] = P.hp; }
    if (this.owed > 0) { if (!p.undertow) this.owed = 0; const q = Math.min(this.owed, this.owed / Math.max(dt, this.owedT) * dt); this.owedT -= dt; this.owed -= q; this.drip += q; if (this.owed < .01) { this.drip = Math.round(this.drip); this.owed = 0; } if (this.drip >= 1) { const n = Math.floor(this.drip); this.drip -= n; P.hp = Math.max(Math.min(1, P.hp), P.hp - n); } if (Math.random() < dt * 12) fx.embers(P.x + rand(-.3, .3), rand(.4, 1.1), P.z + rand(-.2, .2), 1, VERD, { speed: .3, up: -.4, g: 5, life: .6, size: .032 }); } else this.drip = 0;
    if (p.tortoise && P.calm > T.tortoise.wait) { if ((this.mend += dt * T.tortoise.hp) >= 1) { this.mend -= 1; P.hp = Math.min(P.max, P.hp + 1); } if (Math.random() < dt * 4) { const a = rand(TAU); fx.embers(P.x + Math.cos(a) * .5, .1, P.z + Math.sin(a) * .5, 1, 0x8fd0b8, { speed: .2, up: 1.2, g: -.2, life: 1, size: .028 }); } }
    if (p.gilt && P.dashT > 0) for (const e of g.enemies.list) { if (e.dead || !e.solid || g.t < (e.giltT || 0) || !s.same(e) || (e.x - P.x) ** 2 + (e.z - P.z) ** 2 > (e.r + .95) ** 2) continue; e.giltT = g.t + T.gilt.cd; e.gilt = g.t + T.gilt.mark; const q = e.st; q.burnD = Math.max(q.burn > 0 ? q.burnD || 0 : 0, T.gilt.dmg * .28); q.burn = 2.5; fx.decal(G.FIRE, e.x, e.z, e.r * 1.6, 1.2, 0xffb040); fx.embers(e.x, e.h * .5, e.z, 14, 0xffc45a, { speed: 5, up: 6, g: 8, life: .8, size: .036, i: 3 }); g.sound.play('burn'); s.hit(e, T.gilt.dmg, 'fire', { raw: true, kb: 2, dx: P.dx, dz: P.dz }); }
    if (p.toll && this.bell.on) this.swing(dt); else if (!p.toll) this.bell.on = false;
    if (p.crane) for (const b of this.birds) this.soar(b, dt); if (p.firefly) this.buzz(dt); if (!p.candles) this.lit = 0;
  }
  /** Down it comes, swings once, and the note goes out through the ground. */
  swing(dt) {
    const g = this.g, b = this.bell, L = T.toll, c = EL[b.el].c; b.t += dt; const t = b.t; if (!b.rung && t >= L.wait) { b.rung = true; const { x, z } = b; g.sound.tone?.(196, 194, 2.2, .16, { type: 'sine', wet: .95 }); g.sound.tone?.(466, 462, 1.6, .07, { type: 'triangle', wet: .95 }); g.sound.tone?.(787, 782, 1.1, .04, { wet: 1 }); g.sound.play('impact'); g.rig.shake(.28); g.distort(x, z, L.r * 1.3, .5, .018); g.fx.wave(x, z, L.r * 1.25, .6, VERD, 1.2); g.fx.wave(x, z, L.r * .8, .8, c, .8); g.fx.decal(G.SIGIL, x, z, 2.1, .9, c); g.fx.light(x, 1.4, z, c, 34, .45); g.fx.embers(x, .5, z, 20, VERD, { speed: 8, up: 4, g: 9, life: .9, size: .036 });
      g.spells.near(x, z, L.r, e => { const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz) || 1; g.spells.hit(e, L.dmg, b.el, { raw: true, kb: 0, stagger: 2, big: true, dx: -dx, dz: -dz }); const k = Math.min(L.pull, d * 5) / (e.mass || 1); e.kx += dx / d * k; e.kz += dz / d * k; }); g.breakUrns(x, z, 1.6); }
    if (t > L.wait + .7) b.on = false;
  }
  soar(b, dt) {
    const g = this.g, P = g.player, i = this.birds.indexOf(b); if (b.t > 0) { b.t -= dt; b.k = 0; if (b.t <= 0) { g.sound.play('mote', .05); g.fx.embers(P.x, 1.2, P.z, 5, PAPER, { speed: 2, up: 2, g: 3, life: .6, size: .03 }); } return; }
    if (b.out) { b.u += dt; const e = b.tgt; if (!e || e.dead || b.u > 1.4) { b.out = false; b.t = T.crane.cd; g.fx.embers(b.x, b.y, b.z, 6, PAPER, { speed: 2, up: 1.5, g: 3, life: .7, size: .04 }); return; } const dx = e.x - b.x, dz = e.z - b.z, d = Math.hypot(dx, dz) || 1, v = Math.min(d, (9 + b.u * 26) * dt); b.x += dx / d * v; b.z += dz / d * v; b.y = damp(b.y, e.h * .6, 6, dt); b.yaw = Math.atan2(dx, dz); if (Math.random() < dt * 26) g.fx.embers(b.x, b.y, b.z, 1, PAPER, { speed: .5, up: .4, g: 1, life: .5, size: .03 }); if (d < e.r + .4) { b.out = false; b.t = T.crane.cd; g.spells.hit(e, T.crane.dmg, b.el, { raw: true, kb: 4, dx, dz }); g.fx.embers(b.x, b.y, b.z, 10, PAPER, { speed: 4, up: 3, g: 5, life: .8, size: .045 }); } return; }
    b.k = Math.min(1, b.k + dt * 3); const a = g.t * 1.5 + i * TAU / 3, q = 1 - Math.exp(-dt * 11), tx = P.x + Math.cos(a) * 1.05, tz = P.z + Math.sin(a) * .95; if (Math.hypot(tx - b.x, tz - b.z) > 6) { b.x = tx; b.z = tz; } b.x += (tx - b.x) * q; b.z += (tz - b.z) * q; b.y = damp(b.y, 1.35 + Math.sin(g.t * 2.4 + i * 2) * .14, 8, dt); b.yaw = -a;
  }
  buzz(dt) {
    const g = this.g, P = g.player, f = this.fly, L = T.firefly, a = g.t * 2.1, hx = P.x + Math.cos(a) * .85 + Math.sin(g.t * 5.3) * .12, hz = P.z + Math.sin(a) * .75, hy = 1.55 + Math.sin(g.t * 3.7) * .2; f.k = Math.min(1, f.k + dt * 2);
    if (this.sting > 0) { this.sting -= dt; const e = this.prey, u = 1 - Math.max(0, this.sting) / .34; if (e && !e.dead) { f.yaw = Math.atan2(e.x - f.x, e.z - f.z); const k = 1 - Math.exp(-dt * (6 + u * 40)); f.x += (e.x - f.x) * k; f.z += (e.z - f.z) * k; f.y += (e.h * .6 - f.y) * k; } if (this.sting <= 0 && e && !e.dead) { const el = ELEMENTS[(P.el + 1) % 4].id; g.spells.hit(e, L.dmg, el, { kb: 1.5, stagger: .5, dx: e.x - P.x, dz: e.z - P.z }); g.fx.sprite(S.STAR, e.x, e.h * .6, e.z, .7, .2, EL[el].c, { i: .8 }); g.sound.play('snap', .05); } if (this.sting <= 0) this.prey = null; }
    else { if (Math.hypot(hx - f.x, hz - f.z) > 14) { f.x = hx; f.z = hz; } const k = 1 - Math.exp(-dt * 5); f.yaw = Math.atan2(hx - f.x, hz - f.z); f.x += (hx - f.x) * k; f.z += (hz - f.z) * k; f.y += (hy - f.y) * k; if ((this.stingT -= dt) <= 0) { const e = g.spells.nearest(P.x, P.z, L.r); if (e) { this.prey = e; this.sting = .34; this.stingT = L.cd; } else this.stingT = .25; } }
    if (Math.random() < dt * 14) g.fx.embers(f.x, f.y, f.z, 1, ELEMENTS[(P.el + 1) % 4].color, { speed: .2, up: -.1, g: .2, life: .6, size: .026, i: 2 });
  }
  /** The hero is being looked at in the glass: company waits outside. The next drawn frame brings it back. */
  hush() { const I = this.g.drops?.I; if (I) for (const k in I) if (k === 'bell' || k === 'bird' || k === 'fly' || k === 'taper') I[k].mesh.visible = false; }
  /** Lay the living gifts among the other small things of the world. */
  draw(n, D) {
    const g = this.g, P = g.player, p = this.pass; if (g.state === 'title' || P.dead) return; const y0 = D.low(P), tint = f => { const c = ELEMENTS[(P.el + 1) % 4].c; f.dye[0] = c.r; f.dye[1] = c.g; f.dye[2] = c.b; };
    if (p.toll && this.bell.on) { const b = this.bell, t = b.t, L = T.toll, k = clamp(t / .28), out = clamp((t - L.wait - .3) / .4), h = 3.4 * (1 - k * k) + .42 + Math.max(0, Math.sin(k * 3.14)) * .1; b.sq = 1 - .16 * Math.sin(Math.max(0, t - .28) * 26) * Math.exp(-Math.max(0, t - .28) * 9) * (t > .28 ? 1 : 0); b.q.setFromAxisAngle(X1, t > .28 ? Math.sin((t - .28) * 7.2) * .62 * (b.rung ? Math.exp((L.wait - t) * 2.2) : clamp((t - .2) * 1.6)) : 0); D.piece(n, b, D.low(b) + h, 1.15 * clamp(t * 9) * (1 - io(out))); g.shadows.push({ x: b.x, z: b.z, r: .8 * k * (1 - out) }); }
    if (p.crane) for (const b of this.birds) { if (b.t > 0) continue; b.q.setFromAxisAngle(Y1, b.yaw || 0).multiply(Q.setFromAxisAngle(X1, Math.sin(g.t * 6 + b.seed) * .16)); b.sq = 1 + Math.sin(g.t * 11 + b.seed) * .3; const c = P.elem.c; b.dye[0] = c.r; b.dye[1] = c.g; b.dye[2] = c.b; D.piece(n, b, y0 + b.y, .8 * io(b.out ? 1 : b.k)); }
    if (p.firefly) { const f = this.fly; tint(f); f.q.setFromAxisAngle(Y1, f.yaw || 0); f.sq = 1 + Math.sin(g.t * 60) * .2; D.piece(n, f, y0 + f.y, .85 * f.k); }
    if (p.candles) for (let i = 0; i < this.lit; i++) { const w = this.wicks[i], all = this.lit === T.candles.n, a = g.t * (all ? 1.5 : .6) + i / T.candles.n * TAU; w.k = Math.min(1, w.k + (this.dt || 0) * 4); w.x = P.x + Math.cos(a) * .72; w.z = P.z + Math.sin(a) * .6; D.piece(n, w, y0 + 1.5 + Math.sin(g.t * 2 + i) * .06, (all ? 1.25 : 1) * io(w.k)); }
  }
}
