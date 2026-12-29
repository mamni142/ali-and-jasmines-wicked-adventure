// What the four schools brought with them: ten new spells, the drakes, and the marks they leave on a foe. Laid over Arts, so everything here is `this` = the hero's spells.
import { sharks } from './sharks.js';
import * as THREE from 'three/webgpu';
import { G, S } from '../engine/vfx.js';
import { F } from '../engine/forms.js';
import { EL } from './spells.js';
import { STATUS } from './classes.js';
import { rand, clamp, damp, TAU } from '../engine/util.js';
const GOLD = 0xffcf6a, YELLOW = 3, mod = g => g.stats.mod || {}, areaOf = (g, el) => g.stats.sigR * (1 + (g.stats.area?.[el] || 0));

export const SCHOOLS = {
  /* ---------- Pyromancer ---------- */
  nova(x, z) { this.g.spells.flameNova(x, z); },
  /** A coat of living fire: a shield that burns whoever comes near, and goes off when it ends. */
  mantle(x, z) {
    const g = this.g, fx = g.fx, c = EL.fire.c; this.coat = 0; this.ward(40, 'fire'); this.left = 6; g.sound.play('firedash'); g.sound.play('flamenova', .1); g.rig.kick(1.6); fx.form(F.WALL, x, .03, z, 1.25, .6, c, { h: 2.3, yaw: rand(TAU) }); fx.form(F.HELIX, x, .05, z, 1.2, .8, c, { h: 2.2, spin: 7 }); fx.light(x, 1.4, z, 0xff8a30, 34, .5); fx.embers(x, .3, z, 40, 0xffa030, { speed: 6, up: 6, g: 4, life: 1, size: .034, drag: 1.4, i: 3 });
  },
  coatOf(dt) {
    const g = this.g, P = g.player, fx = g.fx, t = g.t; if (Math.random() < dt * 34) { const a = rand(TAU), r = rand(.34, .62); fx.blaze.add(P.x + Math.cos(a) * r, P.z + Math.sin(a) * r * .8, rand(.55, 1.15), rand(.16, .27), rand(.32, .52), { y: rand(.05, 1), vx: P.vx * .8, vz: P.vz * .8, drag: 1.2, cx: P.x, cz: P.z, spin: 3.4 }); }
    for (let i = 0; i < 2; i++) if (Math.random() < dt * 30) { const a = t * 4.4 + i * Math.PI, r = .95; fx.embers(P.x + Math.cos(a) * r, .5 + .5 * Math.sin(t * 2.3 + i * 3) + .4, P.z + Math.sin(a) * r, 1, i ? 0xff6a14 : 0xffc050, { dir: a + 1.6, cone: .15, speed: 2.4, up: .9, g: -1, life: .5, size: .036, drag: 1, i: 3 }); }
    if ((this.coat -= dt) <= 0) { this.coat = .4; fx.decal(G.GLOW, P.x, P.z, 2.4, .5, EL.fire.c, { a: .5 }); g.spells.near(P.x, P.z, 2.1, e => g.spells.hit(e, 6, 'fire', { how: 'beam', kb: 1.5, stagger: .4, dx: e.x - P.x, dz: e.z - P.z })); if (mod(g).feather && P.hp < P.max && !P.twin) P.mend(1.6); }
  },
  coatEnd(x, z) { const g = this.g, fx = g.fx, c = EL.fire.c; g.rig.kick(2.4); g.rig.shake(.3); g.sound.play('boom'); fx.form(F.WALL, x, .03, z, 3, .6, c, { h: 1.7, yaw: rand(TAU) }); g.distort(x, z, 4.4, .4, .02); fx.decal(G.FIRE, x, z, 2.3, 2.6, c, { y: .015 }); g.spells.blast(x, z, 3.1, 32, 'fire', { heavy: true, kb: 9 }); },
  pre_solar(w) { const g = this.g, P = g.player, fx = g.fx; g.sound.play('gather'); g.rig.tighten(w); fx.decal(G.SIGIL, P.x, P.z, 1.7, .9, EL.fire.c); this.run(w, (k, dt) => { for (let i = 0; i < 3; i++) { const a = rand(TAU), r = rand(1.6, 3); fx.embers(P.x + Math.cos(a) * r, rand(.5, 2), P.z + Math.sin(a) * r, 1, i ? 0xff7a1a : 0xffd27a, { dir: a + Math.PI + .3, cone: .08, speed: r * 5, up: .3, g: 0, life: .28, size: .03, drag: 1.4, i: 3 }); } }); },
  /** A small sun that draws everything in and goes out all at once. */
  solar(x, z, dx, dz, tx, tz) {
    const g = this.g, s = g.spells, fx = g.fx, c = EL.fire.c, K = areaOf(g, 'fire'), R = 4.2 * K, [cx, cz] = s.ahead(x, z, dx, dz, tx, tz), T = 2, sun = fx.summon.orb({ x: cx, y: 1.75, z: cz, r: .1, sun: 1 }), halo = fx.sprite(S.GLOW, cx, 1.75, cz, 2, T, 0xff5a10, { i: .16 }); let tick = 0, m = 0; g.sound.play('vortex'); g.sound.play('flamenova', .1); g.rig.kick(3); g.cinematic(T * .8); g.haze(cx, cz, R * .9, T, .014, 1.4); fx.light(cx, 2.2, cz, 0xff8a2a, 40, T * 1.5); fx.decal(G.FIRE, cx, cz, R * .8, T + 2.4, c, { y: .015, a: .9 }); fx.waves.push({ x: cx, z: cz, r: R * 1.1, t: 0, d: T, s: -.8, hold: true }); fx.form(F.WALL, cx, .03, cz, 1.5 * K, T, c, { h: .8, yaw: rand(TAU) }); s.wells.open?.(cx, cz, R, T);
    this.run(T, (k, dt, t) => {
      const o = 1 - (1 - Math.min(1, t / .3)) ** 3, end = k > .88 ? 1 - ((k - .88) / .12) ** 2 * .72 : 1; sun.r = .92 * K ** .5 * o * end * (1 + Math.sin(t * 13) * .025); sun.y = 1.75 + Math.sin(t * 3) * .08; halo.w = halo.ax = sun.r * 2.7; halo.y = sun.y;
      s.near(cx, cz, R, e => { const ex = cx - e.x, ez = cz - e.z, l = Math.hypot(ex, ez) || 1, f = 25 * g.stats.pull / e.mass * Math.min(1, l) * dt; e.kx += ex / l * f; e.kz += ez / l * f; }); if ((tick -= dt) <= 0) { tick = .2; s.near(cx, cz, R * .9, e => s.hit(e, 6, 'fire', { how: 'beam', kb: 0, stagger: .5 })); }
      if ((m -= dt) <= 0) { m = .02; const a = rand(TAU), q = R * rand(.55, 1); fx.embers(cx + Math.cos(a) * q, rand(.1, 1.2), cz + Math.sin(a) * q, 1, Math.random() < .35 ? 0xffd27a : 0xff6a14, { dir: a + Math.PI * .72, cone: .1, speed: q * 3.1, up: 1, g: -.4, life: .5, size: .036, drag: 1.1, i: 3 }); if (Math.random() < .4) fx.blaze.add(cx + Math.cos(a) * sun.r * .6, cz + Math.sin(a) * sun.r * .5, rand(.6, 1), rand(.2, .32), rand(.25, .4), { y: sun.y + rand(-.3, .4), vx: Math.cos(a + 1.3) * 2, vz: Math.sin(a + 1.3) * 2 }); if (Math.random() < .12) s.wisps(cx + Math.cos(a) * 1.2, cz + Math.sin(a) * 1.2, .3, 1, .9, a); }
    }, () => { sun.dead = true; g.stop(.05); g.rig.kick(6); g.rig.shake(.6); g.flash(c, .1); g.sound.play('boom'); g.sound.play('impact', .05, 1); fx.form(F.WALL, cx, .03, cz, R * .95, .8, c, { h: 2.2, yaw: rand(TAU) }); fx.form(F.PILLAR, cx, .03, cz, 1.7, .5, c, { h: 4 }); fx.wave(cx, cz, R * 1.5, .5, 0xffa040, 1.4); g.distort(cx, cz, R * 1.7, .5, .03); fx.embers(cx, 1.4, cz, 60, 0xffb040, { speed: 15, up: 9, g: 13, e: .4, size: .036, life: 1.2, drag: 1.3, i: 3 }); s.soot(cx, 1, cz, 2, 4, 1.7); s.blast(cx, cz, R * .9, 58, 'fire', { heavy: true, kb: 13, stagger: 5 }); });
  },

  /* ---------- Stormcaller ---------- */
  /** Lightning with no order in it, and two wires to whoever stands closest. */
  ring(x, z) {
    const g = this.g, s = g.spells, fx = g.fx, c = EL.lightning.c, P = g.player, R = 3.2 * areaOf(g, 'lightning'); g.sound.play('thunder'); g.sound.play('lightning'); g.rig.kick(2.4); g.rig.shake(.3); s.gust(x, z, R * 1.4, .45); fx.form(F.VOLTDISC, x, .03, z, R * 1.1, .8, c); fx.form(F.IONS, x, .03, z, 1.6, .7, c, { h: 2.6 }); fx.light(x, 1.4, z, 0x9fd4ff, 40, .35); g.distort(x, z, R * 1.3, .35, .014);
    for (let i = 0; i < 20; i++) { const a = i / 20 * TAU + rand(.3), b = a + rand(.35, .9), q = R * rand(.7, 1.02), y = i % 3 ? .08 : rand(.5, 1.5); fx.bolts.add({ x: x + Math.cos(a) * q, y, z: z + Math.sin(a) * q }, { x: x + Math.cos(b) * q * rand(.85, 1.1), y: y * rand(.5, 1.4), z: z + Math.sin(b) * q }, { w: rand(.12, .22), dur: rand(.12, .26), fork: .8, wild: 1.7, flat: i % 3 > 0, hue: i % 4 ? 0 : YELLOW, delay: rand(.35) }); }
    s.blast(x, z, R, 24, 'lightning', { plain: true, kb: 6, heavy: true });
    const seen = new Set(); for (let i = 0; i < 2; i++) { const e = s.nearest(x, z, 9, seen); if (!e) break; seen.add(e); this.wire(e, i); }
  },
  /** One yellow wire from the staff to a foe, for as long as it holds. */
  wire(e, i) {
    const g = this.g, s = g.spells, fx = g.fx, P = g.player, c = 0xffd24a; let tick = .05, m = 0, off = false; g.sound.play('snap', .03, i * 2);
    this.run(2.2, (k, dt) => {
      if (off) return; if (e.dead || !e.solid || P.dead || Math.hypot(e.x - P.x, e.z - P.z) > 12.5) { off = true; return; } const T = P.tip || P.staffTip, a = { x: T.x, y: T.y, z: T.z }, b = { x: e.x, y: e.h * .55, z: e.z };
      if ((m -= dt) <= 0) { m = .06; fx.bolts.add(a, b, { w: .2, dur: .1, fork: .25, wild: .8, hue: YELLOW }); fx.bolts.add(a, b, { w: .08, dur: .13, coil: { r: .2, turns: 2.4, ph: g.t * 9 + i * 3 }, hue: YELLOW }); }
      if ((tick -= dt) <= 0) { tick = .25; s.hit(e, 8, 'lightning', { how: 'beam', kb: 0, stagger: .7, dx: b.x - a.x, dz: b.z - a.z }); e.st.jolt = .2; e.flash = 1; e.tint = 1; fx.sprite(S.GLOW, b.x, b.y, b.z, .5, .14, 0xff5a3a, { i: 1.4 }); fx.embers(b.x, b.y, b.z, 5, c, { speed: 6, up: 4, g: 20, e: .5, size: .03, life: .6, i: 3 }); fx.decal(G.VOLT, e.x, e.z, e.r * 2.2, .25, c); }
    });
  },
  /** The hero becomes the bolt: a dash as far as the pointer, and everything on the way is struck. */
  rush(aa) {
    const g = this.g, P = g.player, s = g.spells, fx = g.fx, c = EL.lightning.c, far = clamp(Math.hypot(g.aim.x - P.x, g.aim.z - P.z), 3, 8), x0 = P.x, z0 = P.z; g.sound.play('blink'); g.sound.play('thunder', .1); g.rig.widen(2.2, .12); P.rig.ghost(new THREE.Color(.7, 1.3, 2.6), .7); s.channel(); fx.form(F.IONS, x0, .03, z0, 1.1, .6, c, { h: 2.8 }); fx.light(x0, 1.4, z0, 0x9fe4ff, 44, .25); P.inv = Math.max(P.inv, .35);
    if (P.twin) { P.play({ t: 'd', el: 1, a: aa }); return; } P.surge(aa, far); if (mod(g).eye) { this.eyeT = g.t + 3; g.hud.callout(P.x, 2.5, P.z, 'Eye of the Storm', '#a8e6ff', 'small'); }
    g.after(.21, () => { const dx = P.x - x0, dz = P.z - z0, l = Math.hypot(dx, dz) || 1; for (let i = 0; i < 3; i++) fx.bolts.add({ x: x0, y: .6 + i * .4, z: z0 }, { x: P.x, y: .6 + i * .4, z: P.z }, { w: .34 - i * .07, dur: .26, fork: .9, wild: 1.1, hue: i === 1 ? YELLOW : 0 }); s.near((x0 + P.x) / 2, (z0 + P.z) / 2, l / 2 + 1.4, e => { const t = clamp(((e.x - x0) * dx + (e.z - z0) * dz) / (l * l)); if (Math.hypot(e.x - x0 - dx * t, e.z - z0 - dz * t) < 1.35 + e.r) s.hit(e, 14, 'lightning', { how: 'chain', big: true, stagger: 4, kb: 5, dx, dz }); }); s.impactStar(P.x, P.z, 1.1); });
  },
  /** Black iron out of the ground, and the sky keeps finding it. */
  spike(x, z, dx, dz, tx, tz) {
    const g = this.g, s = g.spells, fx = g.fx, c = EL.lightning.c, y = 2.9; g.sound.play('clank'); g.sound.play('impact', .05); g.rig.kick(2.6); g.rig.shake(.25); const rod = fx.summon.stone({ x: tx, z: tz, w: .16, h: y, yaw: rand(TAU), lean: .05, dur: 5, hue: -1.4 }), foot = [0, 1, 2, 3].map(i => fx.summon.stone({ x: tx + Math.cos(i * 1.57 + .5) * .42, z: tz + Math.sin(i * 1.57 + .5) * .42, w: .34, h: rand(.4, .75), yaw: i * 1.57 + .5, lean: .4, dur: 5, hue: -.5, delay: .02 * i })); fx.puff(tx, .1, tz, .6, 0x4a4450, 5, .4); fx.shards(tx, .1, tz, 10, 0x2a2c36, { speed: 5, up: 6, size: .1 }); fx.decal(G.SIGIL, tx, tz, 2.1, 5, c, { a: .55 }); fx.decal(G.VOLT, tx, tz, 5, .5, c); fx.wave(tx, tz, 5, .5, c, .8); let t1 = .25, m = 0;
    this.run(5, (k, dt) => {
      if ((m -= dt) <= 0) { m = rand(.05, .13); const a = rand(TAU), q = rand(.4, 1.3), h = rand(.6, y); fx.bolts.add({ x: tx, y: h, z: tz }, { x: tx + Math.cos(a) * q, y: rand(.05, h), z: tz + Math.sin(a) * q }, { w: .08, dur: .12, fork: .5, wild: 1.6 }); }
      if ((t1 -= dt) > 0) return; const e = s.nearest(tx, tz, 5); if (!e) { t1 = .1; return; } t1 = .48; const top = { x: tx, y, z: tz }; fx.bolts.add({ x: tx + rand(-.8, .8), y: 12, z: tz - 2.6 }, top, { w: .2, dur: .18, fork: .8 }); fx.bolts.add(top, { x: e.x, y: e.h * .6, z: e.z }, { w: .3, dur: .22, fork: .6, wild: .9 }); s.zap(e.x, e.h * .6, e.z, c, .8); g.sound.play('lightning', .1); s.hit(e, 22, 'lightning', { how: 'chain', kb: 2, stagger: 1.5, dx: e.x - tx, dz: e.z - tz }); if (mod(g).breaker) this.breaker(e);
    }, () => fx.embers(tx, 1.2, tz, 16, 0x9fd4ff, { speed: 4, up: 4, g: 12, size: .03, life: .8 }));
  },
  /** Skybreaker: the end of a chain is where the lightning wants to be. */
  breaker(e) { const g = this.g; if (g.t < (this.brkT || 0) || e.dead) return; this.brkT = g.t + .7; const { x, z } = e; g.after(.07, () => g.spells.strike(x, z, 1.4, 18, { raw: true })); },

  /* ---------- Cryomancer ---------- */
  rime(x, z) {
    const g = this.g, s = g.spells, R = 3.9 * areaOf(g, 'frost'); s.frostNova(x, z); if (!mod(g).field) return; g.fx.decal(G.FROST, x, z, R * 1.05, 3.4, EL.frost.c, { y: .014, a: .8 }); let t = .3; this.run(3, (k, dt) => { if ((t -= dt) <= 0) { t = .3; s.near(x, z, R, e => { e.st.chill = Math.max(e.st.chill || 0, .9); }); } if (Math.random() < dt * 26) { const a = rand(TAU), q = R * Math.sqrt(rand(1)); g.fx.embers(x + Math.cos(a) * q, .1, z + Math.sin(a) * q, 1, 0xd4f6ff, { speed: .4, up: .8, g: 0, life: 1.2, size: .024 }); } });
  },
  pre_bubble(w) { const g = this.g, P = g.player, fx = g.fx; g.sound.play('splash'); this.run(w, (k, dt) => { if (Math.random() < dt * 90) { const T = P.tip || P.staffTip, a = rand(TAU), r = rand(.4, .9); fx.embers(T.x + Math.cos(a) * r, T.y + rand(-.4, .4), T.z + Math.sin(a) * r, 1, 0x8fe8ff, { dir: a + Math.PI, cone: .1, speed: r * 6, up: 0, g: 0, life: .2, size: .034, i: 2.6 }); } }); },
  /** A sphere of deep water rolling forward; whoever is inside swims. */
  bubble(x, z, dx, dz) {
    const g = this.g, s = g.spells, fx = g.fx, R = 1.75 * areaOf(g, 'frost') ** .7, b = { x: x + dx * 1.3, y: 1.15, z: z + dz * 1.3 }, q = fx.summon.orb({ ...b, r: .2, sun: 0 }), Z = { x: b.x, z: b.z, done: false, seen: new Set() }; this.bub = Z; g.sound.play('wade'); g.rig.kick(1.4); let v = 5.2, w = 0, tk = 0, u = 0;
    const pop = Z.pop = () => { if (Z.done) return; Z.done = true; q.dead = true; if (this.bub === Z) this.bub = null; const X = q.x, Y = q.z; g.stop(.04); g.sound.play('splash'); g.sound.play('freeze', .08); g.rig.kick(3); g.rig.shake(.32); g.world.water?.touch(g, X, Y, 1.6, .06, 12); g.world.burn.douse(g, X, Y, R * 1.6); g.distort(X, Y, R * 2, .45, .024); fx.wave(X, Y, R * 1.8, .45, 0x7fe4ff, 1.3); fx.form(F.ICEDISC, X, .03, Y, R * 1.6, 1.5, EL.frost.c); fx.decal(G.FROST, X, Y, R * 1.5, 2.8, EL.frost.c, { y: .016 }); fx.light(X, 1.4, Y, 0x7fe4ff, 40, .4);
      for (let i = 0; i < 46; i++) { const a = rand(TAU), h = rand(.2, 2.2); fx.embers(X + Math.cos(a) * R * .8, h, Y + Math.sin(a) * R * .8, 1, i % 3 ? 0x5fc8f0 : 0xe8fbff, { dir: a, cone: .3, speed: rand(3, 9), up: rand(1, 6), g: 17, e: .2, life: rand(.6, 1.1), size: rand(.03, .075), i: 1.8 }); } for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + rand(.3), r = R * rand(.8, 1.2), h = rand(.4, 1.1); fx.crystal(X + Math.cos(a) * r, Y + Math.sin(a) * r, h, h * .27, rand(.9, 1.5), 0x1f7cd0, Math.cos(a) * .7, Math.sin(a) * .6, i * .008, { clear: .2 }); } fx.mist(X, Y, R, 7, 0x9fdcea); s.blast(X, Y, R * 1.35, 36, 'frost', { plain: true, freeze: 2, nova: true, kb: 3, stagger: 3 }); g.breakUrns(X, Y, R); };
    this.run(2.6, (k, dt, t) => {
      if (Z.done) return; const P = g.player; v = damp(v, 3.1, 2, dt); w = damp(w, clamp(t / .25), 14, dt); const nx = q.x + dx * v * dt, nz = q.z + dz * v * dt; if (t > .2 && g.world.blocked(nx + dx * R * .6, nz + dz * R * .6)) return pop(); q.x = Z.x = nx; q.z = Z.z = nz; q.r = R * (1 - (1 - w) ** 3) * (1 + Math.sin(t * 7) * .02); q.y = .25 + q.r * .82 + Math.sin(t * 4) * .05; q.wob = .25 + Z.seen.size * .3; g.world.water?.touch(g, q.x, q.z, .7, .012);
      s.near(q.x, q.z, R * .85, e => { e.st.chill = Math.max(e.st.chill || 0, .7); const ex = q.x - e.x, ez = q.z - e.z; e.kx += ex * 9 * dt / e.mass + dx * v * dt * 3 / e.mass; e.kz += ez * 9 * dt / e.mass + dz * v * dt * 3 / e.mass; if (!Z.seen.has(e)) { Z.seen.add(e); g.sound.play('wade'); } }); if ((tk -= dt) <= 0) { tk = .3; s.near(q.x, q.z, R * .85, e => s.hit(e, 4, 'frost', { how: 'beam', kb: 0, stagger: .4, soft: true })); }
      if ((u -= dt) <= 0) { u = .05; const a = rand(TAU), r = q.r * rand(.2, .8); fx.embers(q.x + Math.cos(a) * r, q.y + rand(-.5, .3), q.z + Math.sin(a) * r, 1, 0xd8f8ff, { speed: .2, up: 1.4, g: -1, life: .45, size: rand(.02, .045), i: 1.6 }); } if (Z.seen.size > 2 || P.dead) pop();
    }, pop);
  },

  /* ---------- Astral Weaver ---------- */
  pre_stones(w) { const g = this.g, P = g.player; g.sound.play('gather'); g.fx.decal(G.SIGIL, P.x, P.z, 3.3, w + .5, GOLD, { a: .7 }); this.run(w, (k, dt) => { if (Math.random() < dt * 60) { const a = rand(TAU), r = rand(1.2, 3.6); g.fx.embers(P.x + Math.cos(a) * r, .05, P.z + Math.sin(a) * r, 1, GOLD, { speed: .3, up: 2.6, g: 1, life: .5, size: .028, i: 2.6 }); } }); },
  /** Two rings of hewn stone heave out of the ground, the inner first. */
  stones(x, z) {
    const g = this.g, s = g.spells, fx = g.fx, K = areaOf(g, 'arcane') ** .8, slow = mod(g).slow, y0 = rand(TAU);
    [[1.75, 7, 26, 0, 1.45], [3.35, 12, 22, .12, 1.9]].forEach(([r0, n, dmg, wait, high], ring) => {
      const R = r0 * K; for (let i = 0; i < n; i++) { const a = y0 + (i + ring * .5) / n * TAU + rand(-.07, .07), q = R * rand(.94, 1.06), h = high * rand(.72, 1.12); fx.summon.stone({ x: x + Math.cos(a) * q, z: z + Math.sin(a) * q, w: rand(.5, .72) * (1 + ring * .15), h, yaw: a, lean: rand(.14, .34), delay: wait + rand(.05), dur: 1.05 + rand(.2), hue: 1 }); }
      g.after(wait + .02, () => { g.sound.play('impact', .06, ring); g.sound.play('stone', .1); g.rig.kick(2.4 + ring); g.rig.shake(.3 + ring * .14); g.world.jolt(x, z, R + 1); fx.wave(x, z, R * 1.7, .42, GOLD, 1); g.distort(x, z, R * 1.5, .3, .014); if (!ring) { fx.light(x, 1.5, z, GOLD, 40, .4); fx.decal(G.SIGIL, x, z, 4 * K, 1.5, EL.arcane.c, { a: .7 }); } for (let i = 0; i < n; i++) { const a = y0 + (i + ring * .5) / n * TAU, X = x + Math.cos(a) * R, Z = z + Math.sin(a) * R; fx.puff(X, .1, Z, .34, i % 2 ? 0x8a6c42 : 0x5a4a44, 2, .3); fx.embers(X, .1, Z, 5, GOLD, { dir: a, cone: .6, speed: 5, up: 6, g: 13, e: .3, size: .034, life: .9, i: 2.6 }); fx.shards(X, .1, Z, 2, 0x54473f, { dir: a, cone: .7, speed: 5, up: 6, size: .11 }); }
        s.near(x, z, R + .75, e => { const ex = e.x - x, ez = e.z - z, d = Math.hypot(ex, ez); if (ring && d < R - 1.1 - e.r) return; s.hit(e, dmg, 'arcane', { how: 'blast', core: false, big: true, heavy: true, kb: 13, dx: ex, dz: ez, stagger: 4, stun: .6, mark: 'fracture' }); if (slow) e.st.chill = Math.max(e.st.chill || 0, STATUS.slow.dur); }); g.breakUrns(x, z, R + .4); });
    });
  },
  /** A river of falling stars that follows the pointer. */
  torrent(x, z, dx, dz) {
    const g = this.g, s = g.spells, fx = g.fx, c = EL.arcane.c, P = g.player, T = 1.6, N = 24, aimSig = [0, 1].map(i => fx.decal(G.SIGIL, g.aim.x, g.aim.z, .1, T + .3, i ? GOLD : c, { y: .02, a: i ? .6 : .9 })); let beam = 0, bite = .2; g.sound.play('fan'); g.rig.kick(2); g.cinematic(T * .7); const gate = [0, 1].map(i => fx.decal(G.SIGIL, x, z, .1, T + .3, i ? GOLD : c, { y: 3.2 + i * .1, a: i ? .7 : 1 })); let n = 0;
    this.run(T + .3, (k, dt, t) => {
      const a = P.aimA, bx = P.x - Math.cos(a) * .5, bz = P.z - Math.sin(a) * .5 - .4, o = Math.min(1, t / .16) * Math.min(1, (T + .3 - t) / .25); gate.forEach((q, i) => { q.x = bx; q.z = bz; q.sx = q.sz = (i ? 1 : 1.55) * o; q.rot = t * (i ? -3 : 1.7); }); aimSig.forEach((q, i) => { q.x = damp(q.x, g.aim.x, 12, dt); q.z = damp(q.z, g.aim.z, 12, dt); q.sx = q.sz = (i ? .8 : 1.35) * o; q.rot = t * (i ? 3.4 : -2); }); if (P.dead) return; const [{ x: ex, z: ez }] = aimSig; /* two beams cross on the way down into the circle */
      if ((beam -= dt) <= 0) { beam = .05; for (const d of [-1, 1]) fx.bolts.add({ x: bx - Math.sin(a) * d * 1.1, y: 3.1, z: bz + Math.cos(a) * d * 1.1 }, { x: ex + Math.sin(a) * d * .5, y: .1, z: ez - Math.cos(a) * d * .5 }, { w: .13 * o, dur: .08, wild: 0, fork: 0, hue: 1 }); } if ((bite -= dt) <= 0) { bite = .2; s.near(ex, ez, 1.35, e => s.hit(e, 4, 'arcane', { how: 'beam', kb: 0, stagger: .3 })); }
      while (n < N && t > n / N * T) { const r = rand(TAU), q = rand(.2, 1.2), sx = bx + Math.cos(r) * q, sz = bz + Math.sin(r) * q * .7, A = Math.atan2(g.aim.z - sz, g.aim.x - sx) + rand(-.16, .16), p = s.shoot({ el: 'arcane', type: S.SEEK, seek: true, a0: A, tgt: null, dmg: 7.5, size: .46, sp: 13, life: 1.15, home: 5 + g.stats.home, i: 1.1, rw: .2, x: sx, y: 3, z: sz, dx: Math.cos(A), dz: Math.sin(A), mark: n % 3 ? null : 'fracture', drop: 1 }); p.c = n % 3 === 0 ? new THREE.Color(GOLD) : undefined; if (n++ % 3 === 0) { g.sound.play('arcane', .09); fx.sprite(S.STAR, sx, 3, sz, .7, .2, GOLD, { i: 1 }); } fx.embers(sx, 3, sz, 3, 0xe6b0ff, { speed: 2, up: .5, g: 4, life: .5, size: .024, i: 3 }); }
    });
  },

  /* ---------- drakes ---------- */
  /** Three of them in a fan. Fire burns what it passes, water sweeps it along. */
  drakes(el, x, z, dx, dz, tx, tz) {
    const g = this.g, s = g.spells, fx = g.fx, wet = el === 'frost', c = EL[el].c, K = areaOf(g, el) ** .6, a = Math.atan2(dz, dx); g.rig.kick(3); g.rig.push(dx * .2, dz * .2); g.sound.play(wet ? 'splash' : 'flamenova'); fx.decal(G.SIGIL, x, z, 1.7, .55, c); fx.light(x + dx, 1.5, z + dz, c, 34, .35); g.distort(x + dx, z + dz, 2.4, .3, .014); if (!wet) s.muzzle(x + dx * .9, 1.15, z + dz * .9, a, 1.5); else { fx.mist(x + dx, z + dz, .8, 4, 0x9fdcea); fx.embers(x + dx, 1.1, z + dz, 20, 0xc8f4ff, { dir: a, cone: .7, speed: 9, up: 4, g: 14, size: .04, life: .6 }); }
    [0, -1, 1].forEach((k, i) => g.after(i * .09, () => {
      const A = a + k * .3, p = s.shoot({ el, type: S.GLOW, dmg: wet ? 24 : 22, size: .4, w: .4, i: .08, ga: .22, sp: 15.5, life: .82, pierce: 99, rw: .5, r: .62 * K, x: x + Math.cos(A) * .8, y: 1.1, z: z + Math.sin(A) * .8, dx: Math.cos(A), dz: Math.sin(A), kb: wet ? 13 : 5, how: 'blast', drk: fx.summon.drake({ x, y: 1.1, z, s: .92 * K, dx: Math.cos(A), dz: Math.sin(A), seed: rand(1), wet }), curve: -k * .5 }); let m = 0;
      this.run(wet ? 1.7 : .95, (_, dt, t) => { if (p.dead) return; const D = p.drk, P = g.player; if (wet && t > .46) { /* the tide turns: round in a bow and home again, taking along whoever stands in its way */ if (!p.back) { p.back = 1; p.life = 1.62; p.hits.clear(); p.dmg *= .55; p.curve = 0; if (!i) g.sound.play('splash', .1); } const h = Math.atan2(p.dz, p.dx), to = Math.atan2(P.z - p.z, P.x - p.x), q = Math.hypot(P.x - p.x, P.z - p.z); let d = to - h; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > 2.2) d = Math.abs(d) * (k < 0 ? -1 : 1); const n = h + clamp(d, -8.5 * dt, 8.5 * dt); p.dx = Math.cos(n); p.dz = Math.sin(n); if (q < 1.3 && t > .8) return s.endProj(p); } if ((m -= dt) > 0) return; m = .03; const bx = p.x - p.dx * rand(.4, 2.6), bz = p.z - p.dz * rand(.4, 2.6); if (wet) { fx.embers(bx + rand(-.3, .3), rand(.5, 1.5), bz + rand(-.3, .3), 2, Math.random() < .5 ? 0xe8fbff : 0x5fc8f0, { speed: 2, up: 2, g: 13, e: .2, life: .7, size: rand(.03, .06), i: 1.6 }); if (Math.random() < .3) fx.decal(G.FROST, p.x, p.z, .7, 1.6, c, { y: .015, a: .6 }); } else { fx.blaze.add(bx + rand(-.2, .2), bz + rand(-.2, .2), rand(.4, .75), rand(.14, .24), rand(.28, .45), { y: rand(.3, .8), vx: p.dx * 4, vz: p.dz * 4, drag: 3 }); fx.embers(bx, 1.1, bz, 1, 0xffb040, { speed: 2.5, up: 2.5, g: 3, life: .7, size: .03, i: 3 }); if (Math.random() < .35) { fx.decal(G.FIRE, p.x, p.z, .75, 2.6, c, { y: .015, a: .7 }); g.world.burn.ignite(g, p.x, p.z, .8); } } });
      if (!wet) g.after(.28, () => { if (!p.dead) s.fireZone(p.x, p.z, 1, 1.4, 4, { quiet: true }); });
    }));
  },
  sharks
};
