// The spells on Q, E and R, and the shell round the hero. The newer half of them lives in schools.js.
import { vitalAt } from './math.js';
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { G, S } from '../engine/vfx.js';
import { F } from '../engine/forms.js';
import { REL } from '../characters/casting.js';
import { RuneFan, domeGeometry, domeMaterial, plateGeometry } from '../engine/ice.js';
import { instanced } from '../engine/vfx.js';
import { lanceMaterial } from '../engine/shaders.js';
import { EL } from './spells.js';
import { BOOK, onKey } from './classes.js';
import { SCHOOLS } from './schools.js';
import { DEEDS } from './blades.js';
import { rand, clamp, damp, TAU } from '../engine/util.js';

const GOLD = 0xffcf6a, io = t => t * t * (3 - 2 * t), smooth = io;
export class Arts {
  constructor(g) {
    this.g = g; this.cd = {}; this.a = 0; this.u = { k: uniform(0), hit: uniform(0), wear: uniform(0), out: uniform(0), pos: uniform(new THREE.Vector3()), hue: uniform(new THREE.Vector4(1, 1, 1, 0)) };
    const add = (geo, mat, o) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = o; m.visible = false; g.scene.add(m); return m; };
    this.shell = add(domeGeometry(), domeMaterial(this.u), 5); this.plate = instanced(plateGeometry(), 4, 8); this.plates = add(this.plate.g, lanceMaterial(), 0); this.pk = 0; this.fan = new RuneFan(g.scene); this.meshes = [this.shell, this.plates, this.fan.mesh];
  }
  /** Steps every frame for `dur` seconds, with the time gone as 0..1. */
  run(dur, step, end) { this.g.spells.zones.push({ dur, t: 0, step(dt) { step(Math.min(1, this.t / dur), dt, this.t); }, end }); }
  full(id) { const s = this.g.stats; return BOOK[id].cd * (s.artCd || 1) * this.g.hoard.swift(id); }
  /** 0 is Q, the heart of the school; 1 and 2 are E and R. */
  get(i) { const t = this.g.talents; return onKey(t.c, t.quick, i); }
  on(id) { return this.get(0) === id || this.g.talents.quick.includes(id); }
  reset() { this.cd = {}; const P = this.g.player; P.shield = 0; this.aegisOn = false; this.left = 0; this.u.k.value = this.u.out.value = this.pk = 0; this.fan.k = this.fan.on = 0; this.bub = null; this.eyeT = 0; for (const m of this.meshes) m.visible = false; }
  sooner(s) { for (const k in this.cd) if (this.cd[k] > .02) this.cd[k] = Math.max(.01, this.cd[k] - s); }
  /** Q, E or R was pressed and the hero is free to cast. */
  use(i, aa) {
    const g = this.g, P = g.player, id = this.get(i); if (!id) { g.sound.play('deny'); g.hud.toast('No spell here yet. Press K to open your talents'); return; } if (id === 'bubble' && this.bub) { g.coop?.act({ t: 'a', id: 'pop', el: P.el, a: aa }); return this.bub.pop(); } if (this.cd[id] > 0) { g.sound.play('deny', .2); g.hud.deny('a' + i); return; }
    this.cd[id] = this.full(id); g.coop?.act({ t: 'a', id, el: P.el, a: aa }); this.go(id, aa); if (!i) g.gear.gifts.turned(['fire', 'lightning', 'frost', 'arcane'][P.el > 3 ? Math.random() * 4 | 0 : (P.el + 1 + (Math.random() * 3 | 0)) % 4]);
  }
  go(id, aa) {
    this.g.src = id; const g = this.g, P = g.player, t = BOOK[id]; if (id === 'blink' || id === 'rush') return this[id](aa); if (id === 'shoulder' || id === 'ram' || id === 'cross' || id === 'whirl') { P.cast(t.kind, t.hold, aa); const c = Math.cos(aa), d = Math.sin(aa); if (id === 'cross') return this.cross(P.x, P.z, c, d); return P.later(id === 'whirl' ? .14 : .07, (dx, dz) => this[id](P.x, P.z, dx, dz)); } const kind = t.kind, wind = REL[kind] / (g.stats.cast || 1); P.artC = EL[t.el].c; P.cast(kind, t.hold, aa); if (kind === 2 && (t.el === 'fire' || t.el === 'frost')) P.windT = wind; P.artC = null; if (id === 'meteor') P.inv = Math.max(P.inv, .5);
    const L = this['pre_' + id]?.(wind, aa); P.later(wind, (dx, dz) => this[id](P.x, P.z, dx, dz, ...P.reach(9), L));
  }

  /* ---------- Destruction ---------- */
  /** While the staff goes up, the sky over the target tears open: a funnel of turning magma, seven paces up. */
  pre_meteor(w) {
    const g = this.g, P = g.player, fx = g.fx, c = EL.fire.c, H = 7.5, D = 2.15, R = 2.57, L = { x: P.x, z: P.z, lock: false }; g.sound.play('portal'); g.rig.tighten(w); [L.x, L.z] = P.reach(9);
    const own = fx.decal(G.SIGIL, P.x, P.z, 1.5, .9, 0xffa848), lay = [0, 1, 2, 3].map(i => fx.decal(G.VORTEX, L.x, L.z, .1, D, c, { y: H + i * .42, a: 1 - i * .1 })), rim = [0, 1].map(i => fx.decal(G.SIGIL, L.x, L.z, .1, D, i ? c : 0xffb858, { y: H - .06 - i * .05, a: i ? .6 : .62 })); fx.light(P.x, 2.4, P.z + .6, 0xffa040, 50, .9);
    this.run(D, (k, dt, t) => {
      if (!L.lock) [L.x, L.z] = P.reach(9); const o = (1 - (1 - clamp(t / .32)) ** 3) * smooth(clamp((D - t) / .35)); lay.forEach((q, i) => { q.x = L.x; q.z = L.z - i * .1; q.sx = q.sz = R * o * (1.28 - i * .24); q.rot = t * (1.2 + i * .8); }); rim.forEach((q, i) => { q.x = L.x; q.z = L.z; q.sx = q.sz = R * o * (i ? .7 : 1.02); q.rot = t * (i ? -2 : 1); }); own.x = P.x; own.z = P.z;
      if (Math.random() < dt * 80) { const a = rand(TAU), r = R * o; fx.embers(L.x + Math.cos(a) * r, H + rand(-.1, .3), L.z + Math.sin(a) * r, 1, Math.random() < .5 ? 0xffd070 : 0xff6a1a, { dir: a + 2.1, cone: .15, speed: 7, up: .4, g: 2, life: .7, size: .045, drag: 1.1, i: 3 }); }
      if (o > .5 && Math.random() < dt * 34) { const a = rand(TAU), r = R * o * rand(1, 1.16); fx.sprite(S.SMOKE, L.x + Math.cos(a) * r, H + rand(-.05, .15), L.z + Math.sin(a) * r, rand(.55, .95), rand(.8, 1.2), Math.random() < .35 ? 0x5a1c0a : 0x1e1316, { vx: -Math.sin(a) * 2.2, vz: Math.cos(a) * 2.2, vy: .25, grow: .6, a: rand(.28, .46) }); }
      if (t < w + .1 && Math.random() < dt * 90) { const a = rand(TAU); fx.embers(P.x + Math.cos(a) * .6, rand(.1, 1.2), P.z + Math.sin(a) * .6, 1, 0xffc060, { dir: a + 1.6, cone: .2, speed: 1.4, up: 4, g: -1, life: .6, size: .026, drag: .8, i: 3 }); }
    }); return L;
  }
  /** Nine stones, one every .09 s; the last is the mountain itself. */
  meteor(x, z, dx, dz, tx, tz, L) {
    const g = this.g, s = g.spells, R = 4.2 * (1 + (g.stats.area?.fire || 0)); L.x = tx; L.z = tz; L.lock = true; g.rig.kick(4); g.fx.decal(G.GLOW, tx, tz, R * 1.15, 2, EL.fire.c, { a: .22 }); g.cinematic(1.7);
    for (let i = 0; i < 9; i++) g.after(.04 + i * .09, () => { const last = i === 8, e = Math.random() < .6 && s.nearest(tx + rand(-2.5, 2.5), tz + rand(-2.5, 2.5), R), a = i * 2.4 + rand(.5), r = last ? 0 : R * Math.sqrt((i + .6) / 9) * .85, X = e && !last ? e.x : tx + Math.cos(a) * r, Z = e && !last ? e.z : tz + Math.sin(a) * r; g.sound.play('fall', .04, last ? 1 : 0); s.meteor(X, Z, last ? 2.8 : 1.9, last ? 44 : 25, last ? .52 : .45, { ult: true, mega: last, from: { x: tx + (X - tx) * .3 - .8, y: 7.4, z: tz + (Z - tz) * .3 - .5 } }); });
  }
  pre_surge(w) {
    const g = this.g, P = g.player, fx = g.fx; g.sound.play('coil'); let n = 0; this.run(w, (k, dt, t) => { if (t < n) return; n = t + .035; const T = P.tip, a = rand(TAU), r = rand(.35, .7); fx.bolts.add({ x: T.x + Math.cos(a) * r, y: Math.max(.1, T.y + rand(-.5, .4)), z: T.z + Math.sin(a) * r }, { x: T.x, y: T.y, z: T.z }, { w: .1, dur: .1, fork: .3, wild: 1.5 }); });
  }
  /** One thick bolt that leaps on and on, two filaments wound round every leap, each snap higher than the last. */
  surge(x, z, dx, dz, tx, tz) {
    const g = this.g, s = g.spells, fx = g.fx, c = EL.lightning.c, P = g.player, a0 = Math.atan2(dz, dx), N = 7 + g.stats.chain; s.channel(); g.rig.kick(3); g.rig.push(dx * .22, dz * .22); fx.form(F.VOLTDISC, x, .03, z, 2.2, .6, c); fx.light(P.tip.x, 1.6, P.tip.z, 0x9fe4ff, 40, .3);
    const arc = (p, q, k) => { fx.bolts.add(p, q, { w: .56 * k, dur: .3, fork: .3, wild: .5 }); for (let i = 0; i < 2; i++) fx.bolts.add(p, q, { w: .12 * k, dur: .36, coil: { r: .3 * k, turns: Math.max(1.5, Math.hypot(q.x - p.x, q.z - p.z) * .55), ph: i * Math.PI }, hue: i * .45 }); };
    for (let w = 0; w < 3; w++) g.after(w * .42 + .01, () => { if (P.dead) return;
      const seen = new Set(), K = [1, .75, .75][w]; let t = s.lock(P.x, P.z, a0) || s.nearest(P.x, P.z, 9.5), p = { x: P.tip.x, y: P.tip.y, z: P.tip.z };
      if (!t) { const q = { x: tx + Math.cos(w * 2.1) * .9, y: .1, z: tz + Math.sin(w * 2.1) * .9 }; arc(p, q, K); s.impactStar(q.x, q.z, 1); g.sound.play('snap', .02, w * 2); return s.blast(q.x, q.z, 1.7, 24, 'lightning', { boomless: true }); }
      const last = () => { s.blast(p.x, p.z, 1.9, 18, 'lightning', { boomless: true }); s.impactStar(p.x, p.z, 1.1); g.rig.shake(.22); g.sound.play('thunder', .1); };
      const leap = i => { const q = { x: t.x, y: t.h * .5, z: t.z }; seen.add(t); arc(p, q, K); s.zap(q.x, q.y, q.z, c, K * .95 ** i, Math.atan2(q.z - p.z, q.x - p.x)); g.sound.play('snap', .02, i); s.hit(t, 19 * (g.stats.mod?.endless ? .99 : .92) ** i, 'lightning', { how: 'chain', kb: 3, dx: q.x - p.x, dz: q.z - p.z, big: !i }); if (i === N && g.stats.mod?.breaker) this.breaker(t); s.onward(t, seen, 6); t.st.jolt = .38; t.flash = 1.25; p = q; t = i < N ? s.nearest(p.x, p.z, 6, seen) : null; if (t) g.after(.05, () => { if (!t.dead) leap(i + 1); else last(); }); else last(); }; leap(0);
    });
  }

  /* ---------- Control ---------- */
  /** The staff draws a half circle; a fan of runes opens behind it and the lances freeze out of the air along its edge. */
  pre_lances(w) {
    const g = this.g, P = g.player, fx = g.fx, n = 14, L = { list: [], go: 0 }; g.sound.play('fan'); fx.mist(P.x, P.z, 1, 4, 0x9fdcea); fx.light(P.x, 1.9, P.z, 0x7fe4ff, 26, 1); this.fan.open(1.3);
    for (let i = 0; i < n; i++) { const q = { x: P.x, y: .3, z: P.z, s: 0, yaw: 0, spin: rand(TAU), seed: rand(1), dead: false }; fx.lances.push(q); L.list.push({ q, f: ((i + .5) / n - .5) * Math.PI * 1.04, born: .05 + i * .02, at: ((i * 5) % n) * .04, lit: false }); }
    const p = [0, 0, 0]; this.run(1.5, (k, dt, t) => {
      const a = P.aimA, c = Math.cos(a), d = Math.sin(a); this.fan.place(P, a); const D = Math.max(4, Math.hypot(g.aim.x - P.x, g.aim.z - P.z)), ax = P.x + c * D, az = P.z + d * D;
      for (const l of L.list) { const q = l.q; if (q.dead) continue; const b = clamp((t - l.born) / .16); if (b <= 0) continue; this.fan.at(l.f, 2, p); q.x = p[0]; q.y = p[1] + Math.sin(t * 5 + l.f * 3) * .03; q.z = p[2]; q.s = b < 1 ? 1.18 * io(b) : 1 + .18 * Math.exp(-(t - l.born - .16) * 14); q.yaw = l.a = Math.atan2(az - q.z, ax - q.x); if (!l.lit) { l.lit = true; fx.sprite(S.STAR, q.x, q.y, q.z, .55, .2, 0xbdf2ff, { i: 1.1 }); fx.embers(q.x, q.y, q.z, 3, 0xe4fbff, { speed: 1.5, up: 1.5, g: 2, size: .022, life: .6 }); }
        if (L.go && g.t - L.go >= l.at) { q.dead = true; this.throw(l); } }
      if (P.dead) for (const l of L.list) l.q.dead = true;
    }, () => { for (const l of L.list) l.q.dead = true; }); return L;
  }
  lances(x, z, dx, dz, tx, tz, L) { const g = this.g; L.go = g.t; g.rig.kick(2.6); g.rig.push(dx * .2, dz * .2); g.sound.play('lance'); }
  throw(l) {
    const g = this.g, fx = g.fx, c = Math.cos(l.a), d = Math.sin(l.a), q = l.q; this.vol = (this.vol || 0) + 1; const p = g.spells.shoot({ el: 'frost', type: S.GLOW, lance: 1.05, dmg: 12, size: .5, w: .5, i: .16, sp: 29, life: .6, pierce: 2, rw: .36, x: q.x, y: Math.min(1.5, q.y), z: q.z, dx: c, dz: d, kb: 4, freeze: g.stats.everwinter ? 1.1 : 0 }); if (p.ice) p.ice.s = .95;
    fx.embers(q.x, q.y, q.z, 5, 0xdaf8ff, { dir: l.a, cone: .5, speed: 7, up: 1.5, size: .024, life: .4 }); if (this.vol % 2) { g.sound.play('lance', .05); g.rig.shake(.05); } let was = 0;
    this.run(.75, (k, dt) => { if (p.dead) { if (!was++) g.sound.play('splinter', .045); return; } if (p.y > .95) p.y = damp(p.y, .95, 6, dt); if (Math.random() < dt * 55) fx.embers(p.x - c * .3 + rand(-.12, .12), p.y + rand(-.12, .12), p.z - d * .3 + rand(-.12, .12), 1, Math.random() < .4 ? 0xffffff : 0xa8ecff, { speed: .5, up: .5, g: 2.2, life: .9, size: .024, i: 3.2, e: .2 }); });
  }
  pre_aegis(w) {
    const g = this.g, P = g.player, fx = g.fx, c = EL.frost.c; g.sound.play('fan'); fx.form(F.HELIX, P.x, .05, P.z, 1.35, .7, c, { h: 1.9, spin: -7 }); fx.form(F.ICEDISC, P.x, .03, P.z, 2, .8, c);
    this.run(w, (k, dt) => { if (Math.random() < dt * 120) { const a = rand(TAU), r = 1.9; fx.embers(P.x + Math.cos(a) * r, rand(.1, 1.6), P.z + Math.sin(a) * r, 1, 0xd4f6ff, { dir: a + Math.PI * .75, cone: .1, speed: 7, up: .8, g: 0, life: .3, size: .028, drag: 1 }); } });
  }
  aegis(x, z) { const g = this.g; this.aegisOn = true; this.ward(50); g.sound.play('freeze'); g.rig.shake(.16); g.fx.decal(G.FROST, x, z, 2.4, 2.4, EL.frost.c, { y: .016 }); g.fx.wave(x, z, 3.2, .5, EL.frost.c, .9); g.fx.light(x, 1.4, z, 0x7fe4ff, 34, .6); g.fx.shards(x, .2, z, 14, 0xa5ecff, { speed: 4, up: 6, size: .06, glow: .6 }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + rand(.3), h = rand(.25, .5); g.fx.crystal(x + Math.cos(a) * 1.2, z + Math.sin(a) * 1.2, h, h * .3, rand(.7, 1), 0x1f7cd0, Math.cos(a) * .5, Math.sin(a) * .4, i * .012, { clear: .2 }); } }
  /** Any shield, whatever gave it. */
  ward(n, sort = 'ice') { const P = this.g.player; const vital = vitalAt(this.g.talents.level); n *= (1 + (this.g.stats.shieldK || 0)) * vital; if (!(P.shield > 0)) { this.sort = sort; this.u.k.value = 0; this.kv = 0; this.u.wear.value = 0; } P.shield = Math.min(110 * vital, (P.shield || 0) + n); P.shMax = Math.max(P.shield, P.shield > n ? P.shMax || 0 : 0); this.left = Math.max(this.left > 0 ? this.left : 0, 9); this.u.out.value = 0; this.outT = null; }
  /** The shield takes what it can; returns what is left of the blow. */
  absorb(d) { const g = this.g, P = g.player, a = Math.min(P.shield, d), hot = this.sort === 'fire', hard = { iron: ['#ff9a94', 0xd04a40], light: ['#ffe2a0', 0xffc860] }[this.sort]; P.shield -= a; this.u.hit.value = 1; g.hud.number(P.x, 2.2, P.z, Math.round(a), hot ? '#ffc27a' : hard ? hard[0] : '#9fe9ff'); g.sound.play(hot ? 'burn' : hard ? 'shieldbash' : 'ice'); if (!hot && !hard) g.sound.play('splinter', .05); if (g.stats.mod?.riposte && this.sort === 'light') { const e = g.spells.nearest(P.x, P.z, 3.4); if (e) g.after(.03, () => { g.spells.hit(e, 12, 'holy', { kb: 5, stagger: 2, dx: e.x - P.x, dz: e.z - P.z }); g.fx.sprite(S.STAR, e.x, e.h * .5, e.z, 1, .2, 0xfff0c4, { i: 1 }); }); } g.fx.shards(P.x, 1.1, P.z, 7, hot ? 0xff8a2a : hard ? hard[1] : 0xbdf2ff, { speed: 5, up: 4, size: .05, glow: hot ? 1.4 : .6 }); if (g.stats.mod?.thorn) { const e = g.spells.nearest(P.x, P.z, 3.6); if (e) g.after(.03, () => { g.spells.hit(e, 12, 'frost', { kb: 3, stagger: 2, dx: e.x - P.x, dz: e.z - P.z }); g.fx.crystal(e.x, e.z, .9, .22, .6, 0x1f7cd0, 0, 0, 0, { clear: .2 }); }); } if (P.shield <= .5) this.burst(); return d - a; }
  /** The facets fly apart; after an Aegis the cold goes with them. */
  burst() {
    const g = this.g, P = g.player, fx = g.fx, { x, z } = P, was = this.aegisOn; P.shield = 0; this.left = 0; if (this.sort === 'fire') { this.sort = 'ice'; this.outT = null; this.u.k.value = 0; return this.coatEnd(x, z); } if (this.sort === 'iron' || this.sort === 'light') { const c = this.sort === 'iron' ? 0xff5a48 : 0xffc458; this.sort = 'ice'; this.outT = null; this.u.k.value = 0; fx.wave(x, z, 2.6, .4, c, .8); fx.embers(x, 1, z, 18, c, { speed: 7, up: 4, g: 9, size: .028, life: .6, i: 3 }); g.sound.play('shieldbash'); return; } this.aegisOn = false; this.outT = 0; this.burstBig = was; this.u.wear.value = 1; this.at = [x, z]; const A = this.plate.a; for (let i = 0; i < 4; i++) fx.shards(A[i * 8], A[i * 8 + 1], A[i * 8 + 2], 5, 0xa5ecff, { speed: 6, up: 5, size: .09, glow: .6 }); this.pk = 0; if (!was) { g.sound.play('shatter', .06); fx.shards(x, 1.1, z, 18, 0xcdf6ff, { speed: 8, up: 6, size: .06, glow: .6 }); return; }
    g.sound.play('aegisbreak'); g.stop(.05); g.rig.kick(4); g.rig.shake(.42); g.flash(EL.frost.c, .1); g.distort(x, z, 5.5, .5, .03); fx.light(x, 1.4, z, 0x9fe9ff, 56, .5); fx.sprite(S.STAR, x, 1.1, z, 2.6, .24, 0xcdf6ff, { i: 1 }); fx.shards(x, .8, z, 16, 0xa5ecff, { speed: 10, up: 9, size: .19, glow: .5, life: 2.4 }); fx.shards(x, 1.2, z, 18, 0xe2fbff, { speed: 12, up: 7, size: .08, glow: .7, life: 1.8 }); fx.embers(x, 1, z, 34, 0xd4f6ff, { speed: 13, up: 6, size: .03, life: 1, i: 3 }); fx.mist(x, z, 2.2, 7, 0x9fdcea);
    fx.wave(x, z, 4.8, .5, EL.frost.c, 1.4); fx.form(F.ICEDISC, x, .03, z, 3.6, 1.1, EL.frost.c); fx.decal(G.FROST, x, z, 3.5, 2.8, EL.frost.c, { y: .016 }); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + rand(.2), r = rand(1.7, 3), h = rand(.45, 1.15); fx.crystal(x + Math.cos(a) * r, z + Math.sin(a) * r, h, h * .24, rand(.8, 1.3), 0x1f7cd0, Math.cos(a) * .8, Math.sin(a) * .7, r * .025, { clear: .2 }); } g.spells.near(x, z, 3.3, e => g.spells.hit(e, 26, 'frost', { how: 'blast', freeze: 1.6, nova: true, kb: 5, dx: e.x - x, dz: e.z - z, big: true, stagger: 3 }));
  }

  /* ---------- Astral Weaver ---------- */
  /** Arms wide, feet off the ground, starlight running in from all around. */
  pre_twin(w) {
    const g = this.g, P = g.player, fx = g.fx, c = EL.arcane.c; g.sound.play('gather'); g.rig.tighten(w); fx.sprite(S.IMPLODE, P.x, 1.2, P.z, 2, w + .1, c); fx.decal(G.SIGIL, P.x, P.z, 1.9, .9, c);
    this.run(w, (k, dt) => { for (let i = 0; i < 4; i++) { const a = rand(TAU), r = rand(2, 3.6); fx.embers(P.x + Math.cos(a) * r, rand(.6, 2.2), P.z + Math.sin(a) * r, 1, i % 3 ? 0xc9a0ff : GOLD, { dir: a + Math.PI + .25, cone: .06, speed: r * 5.5, up: .3, g: 0, life: .26, size: .03, drag: 1.5, i: 3.2 }); } });
  }
  /** Two dark stars circle each other, closer and faster, until there is only one. */
  twin(x, z, dx, dz, tx, tz) {
    const g = this.g, s = g.spells, fx = g.fx, c = EL.arcane.c, R = g.stats.sigR * (1 + (g.stats.area?.arcane || 0)), [cx, cz] = s.ahead(x, z, dx, dz, tx, tz), W = 2.5 * R, a0 = Math.atan2(dx, -dz), T = 1.4, col = [c.r, c.g, c.b], reach = 3.1 * R; g.rig.kick(4); g.flash(c, .1); g.sound.play('well'); g.cinematic(T + .3); let held = 0; fx.light(cx, 1.8, cz, c, 30, T * 1.6);
    g.haze(cx, cz, 3.4 * R, T, -.24, 1); const H = [0, 1].map(i => { const h = { i, x: cx, y: 1.35, z: cz }; h.orb = fx.sprite(S.HOLE, cx, 1.35, cz, .1, T, c); h.disc = fx.forms.add(F.GALAXY, cx, .03, cz, 2.5 * R, T + .1, col); h.rib = fx.ribbon(h, i ? GOLD : c, .42, 6); h.w = { x: cx, z: cz, r: 2.6 * R, t: 0, d: T, s: -.8, hold: true }; fx.waves.push(h.w); return h; });
    const strands = [0, 1, 2].map(i => { const r = fx.arc(i === 1 ? GOLD : c, i === 1 ? .1 : .2, 9); if (r) r.kind = 6; return r; }); let tick = 0;
    this.run(T, (k, dt) => {
      if (!held && (1 - k) * T < .5 * (g.flow ?? 1)) { held = 1; g.sound.play('suck', .1, (1 - k) * T / (g.flow ?? 1)); } const e = k * k * (3 - 2 * k), rad = W * (1 - k ** 2.2 * .93), ang = a0 + e * 2.6 + k ** 3 * 7.5; for (const h of H) { const a = ang + h.i * Math.PI, o = Math.min(1, k / .14); h.x = cx + Math.cos(a) * rad; h.z = cz + Math.sin(a) * rad; h.y = 1.35 + Math.sin(g.t * 6 + h.i * 3) * .08; Object.assign(h.orb, { x: h.x, y: h.y, z: h.z, ax: 1.85 * R * io(o) * (1 - k ** 6 * .3), w: 1.85 * R * io(o) * (1 - k ** 6 * .3) }); if (h.disc) { h.disc.x = h.x; h.disc.z = h.z; } h.w.x = h.x; h.w.z = h.z; }
      const [A, B] = H, vx = B.x - A.x, vz = B.z - A.z, l = Math.hypot(vx, vz) || 1; strands.forEach((r, i) => { if (!r) return; r.pts = []; for (let j = 0; j <= 14; j++) { const u = j / 14, bow = Math.sin(u * Math.PI), q = Math.sin(u * 5 + g.t * 9 + i * 2.1) * bow * l * .16; r.pts.push({ x: A.x + vx * u - vz / l * q, y: 1.35 + Math.cos(u * 5 + g.t * 9 + i * 2.1) * bow * l * .13, z: A.z + vz * u + vx / l * q, t: 0 }); } });
      s.near(cx, cz, reach + rad * .6, e => { const h = Math.hypot(A.x - e.x, A.z - e.z) < Math.hypot(B.x - e.x, B.z - e.z) ? A : B, m = Math.min(1, k * 1.3), X = h.x + (cx - h.x) * m, Z = h.z + (cz - h.z) * m, ex = X - e.x, ez = Z - e.z, d = Math.hypot(ex, ez) || 1, f = 34 * g.stats.pull / e.mass * Math.min(1, d) * dt; e.kx += ex / d * f; e.kz += ez / d * f; });
      if ((tick -= dt) <= 0) { tick = .22; s.near(cx, cz, reach + rad * .4, e => s.hit(e, 6, 'arcane', { how: 'beam', kb: 0, stagger: .5 })); }
      if (Math.random() < dt * 80) { const a = rand(TAU), q = reach * rand(.7, 1.2); fx.embers(cx + Math.cos(a) * q, rand(.1, 1.4), cz + Math.sin(a) * q, 1, Math.random() < .3 ? GOLD : c, { dir: a + Math.PI * .7, cone: .1, speed: q * 3.4, up: .4, g: 0, life: .5, size: .034, drag: 1.2, i: 2.6 }); if (Math.random() < .14) fx.shards(cx + Math.cos(a) * q, .2, cz + Math.sin(a) * q, 1, 0x4c4260, { speed: .1, up: 5, size: .12, life: .9 }); }
    }, () => { for (const h of H) fx.release(h.rib); for (const r of strands) if (r) { r.arc = .12; for (const p of r.pts) p.t = 0; fx.release(r); } this.merge(cx, cz, R); });
  }
  merge(x, z, R, again) {
    if (!again && this.g.stats.pass?.binary) { R *= 1.25; this.g.after(.75, () => this.merge(x, z, R * .85, true)); }
    const g = this.g, s = g.spells, fx = g.fx, c = EL.arcane.c, r = 3.7 * R; g.sound.play('implode'); g.stop(.055); g.rig.kick(6); g.rig.shake(.6); g.flash(c, .09); g.distort(x, z, r * 1.9, .75, .05); g.distort(x, z, r * 1.1, .35, -.03);
    const core = fx.sprite(S.HOLE, x, 1.4, z, 2.1 * R, .46, c); this.run(.46, k => { core.ax = core.w = 2.1 * R * (1 - k ** 3 * .92); }); /* pushed first, so it is drawn over everything that glows: the black heart stays through the flash */ fx.sprite(S.GLOW, x, 1.3, z, 2.2, .2, 0xffd9a8, { i: .8 }); g.after(.12, () => fx.boom(x, 1.5, z, r * .62, .8, c)); fx.sprite(S.STAR, x, 1.3, z, r * 1.1, .3, GOLD, { i: .6 }); fx.form(F.GALAXY, x, .03, z, r * 1.25, 1.1, GOLD); fx.form(F.HELIX, x, .05, z, 1.9 * R, .8, c, { h: 2.6, spin: 7 }); fx.light(x, 1.7, z, 0xe0a0ff, 74, .6); fx.wave(x, z, r * 1.7, .6, c, 1.7); g.after(.07, () => fx.wave(x, z, r * 1.25, .55, GOLD, 0));
    for (let i = 0; i < 70; i++) { const a = rand(TAU); fx.embers(x + Math.cos(a) * .3, rand(.4, 1.8), z + Math.sin(a) * .3, 1, i % 3 ? i % 3 > 1 ? 0xe9b6ff : 0x9a5cff : GOLD, { dir: a + .8, cone: .25, speed: rand(6, 19), up: rand(1, 7), g: 8, size: rand(.022, .055), life: rand(.5, 1.2), drag: 2, i: 2.8 }); } fx.shards(x, .5, z, 14, 0x8a5fc0, { speed: 10, up: 10, glow: .8 }); s.blast(x, z, r, 60, 'arcane', { plain: true });
  }
  blink(aa) {
    const g = this.g, P = g.player, fx = g.fx, c = EL.arcane.c, x0 = P.x, z0 = P.z, ax = Math.cos(aa), az = Math.sin(aa), far = clamp(Math.hypot(g.aim.x - x0, g.aim.z - z0), 2.5, 7), p = { x: x0, z: z0, fy: P.fy || 0 }; for (let d = 0; d < far; d += .3) { p.x += ax * .3; p.z += az * .3; g.world.resolve(p, P.r); } // slides round what is solid, passes through what is alive
    P.loose(); P.act.stop(); P.castLock = .1; P.inv = Math.max(P.inv, .4); P.aimA = aa; g.sound.play('blink'); g.rig.widen(1.6, .1);
    // Gone: the crouched shape stays a moment as starlight over a turning seal
    P.rig.u.sq.value.set(1.1, .8, 1.1); P.rig.ghost(new THREE.Color(1.7, .75, 2.6), .8); const seal = fx.decal(G.SIGIL, x0, z0, 1.75, 1.3, c), inner = fx.decal(G.SIGIL, x0, z0, .95, 1.2, GOLD, { a: .8 }); this.run(1.3, (k, dt, t) => { seal.rot = t * 2.6; inner.rot = -t * 4; });
    fx.sprite(S.BEAM, x0, 2.4, z0, 1, .34, c, { ax: 0, ay: 2.6, az: -.5, w: .4 }); fx.sprite(S.BEAM, x0, 2, z0, 1, .22, GOLD, { ax: 0, ay: 2, az: -.4, w: .16 }); fx.form(F.HELIX, x0, .05, z0, .95, .6, c, { h: 2.6, spin: 6 }); for (let i = 0; i < 34; i++) { const a = rand(TAU), r = rand(.1, .5); fx.embers(x0 + Math.cos(a) * r, rand(.1, 1.7), z0 + Math.sin(a) * r, 1, i % 3 ? 0xc9a0ff : GOLD, { dir: a, cone: .3, speed: 1.4, up: rand(2, 6), g: -.6, life: rand(.5, 1.1), size: .03, drag: 1.4, i: 3 }); }
    // Between: one blade of light that runs after its owner
    for (const [w, col, kind] of [[.34, c, 6], [.09, 0xffe6b0, 0]]) { const r = fx.arc(col, w, .2); if (r) { r.kind = kind; for (let i = 0; i <= 14; i++) { const u = i / 14; r.pts.push({ x: p.x + (x0 - p.x) * u, y: 1 + Math.sin(u * Math.PI) * .12, z: p.z + (z0 - p.z) * u, t: u * .1 }); } fx.release(r); } }
    for (let i = 0; i < 26; i++) { const k = i / 26; fx.embers(x0 + (p.x - x0) * k + rand(-.2, .2), rand(.4, 1.5), z0 + (p.z - z0) * k + rand(-.2, .2), 1, i % 3 ? 0xb07aff : GOLD, { speed: .5, up: .8, g: -.2, life: 1, size: .028, i: 3 }); }
    // There: whole again in a few frames, one knee giving, the cloak still arriving
    P.x = p.x; P.z = p.z; P.vx = ax * 3.4; P.vz = az * 3.4; P.heroes[P.hero].feet.snap(); P.rig.cloth.snap(); P.rig.cloth.push(ax * 4.5, 1.8, az * 4.5); P.kick(3.4, 0, 1.4); P.squash = -.8; P.landT = 0; P.phase = 0; P.emp = 1.2;
    fx.decal(G.WAVE, p.x, p.z, 2.7, .42, c); fx.waves.push({ x: p.x, z: p.z, r: 2.7, t: 0, d: .42, s: .9 }); if (fx.waves.length > 3) fx.waves.shift(); fx.decal(G.WAVE, p.x, p.z, 1.9, .5, GOLD, { a: .7 }); const s2 = fx.decal(G.SIGIL, p.x, p.z, .4, .8, c); this.run(.8, (k, dt, t) => { s2.sx = s2.sz = 2 * (1 - (1 - clamp(t / .3)) ** 3); s2.rot = -t * 2; }); g.distort(x0, z0, 2.6, .4, .02); g.distort(p.x, p.z, 3.2, .35, .016); g.haze(x0, z0, 2, .7, -.3, .9);
    fx.sprite(S.STAR, p.x, 1, p.z, 1.6, .24, c, { i: 1.1 }); fx.light(p.x, 1.2, p.z, 0xc070ff, 38, .45); fx.embers(p.x, .3, p.z, 22, 0xd9b0ff, { speed: 7, up: 2.4, size: .028, life: .6, drag: 2.4, i: 3 });
    if (P.twin) return; if (g.stats.unbound) { P.dashCd = 0; P.spare = g.stats.dashes || 0; g.spells.vortex(x0, z0, 2.3, 1.1, 4, 14); } else g.spells.blast(x0, z0, 2.2, 18, 'arcane', { plain: true }); g.spells.blast(p.x, p.z, 2.3, 18, 'arcane', { plain: true, kb: 11, stagger: 4 });
  }
  update(dt) {
    const g = this.g, P = g.player, u = this.u; for (const k in this.cd) if (this.cd[k] > 0 && (this.cd[k] -= dt) <= 0) { this.cd[k] = 0; if (this.on(k)) g.sound.play('ready'); }
    if (P.shield > 0 && !P.dead && (this.left -= dt) <= 0) this.burst(); if (P.dead && P.shield) { P.shield = 0; this.outT = 0; } const hot = P.shield > 0 && this.sort === 'fire', on = P.shield > 0 && !hot; if (hot && !P.dead) this.coatOf(dt);
    if (on) { const oath = this.sort === 'light', iron = this.sort === 'iron'; u.hue.value.set(oath ? 1.5 : 1.25, oath ? .78 : .16, oath ? .2 : .1, oath || iron ? 1 : 0); const h = Math.min(dt, .03); this.kv = (this.kv || 0) + ((1 - u.k.value) * 210 - (this.kv || 0) * 17) * h; u.k.value += this.kv * h; u.pos.value.set(P.x, 0, P.z); u.wear.value = damp(u.wear.value, 1 - P.shield / (P.shMax || 1), 9, dt); if (Math.random() < dt * 16) { const a = rand(TAU), r = rand(.2, .85); g.fx.embers(P.x + Math.cos(a) * r, rand(.3, 1.9), P.z + Math.sin(a) * r, 1, oath ? 0xffdf90 : iron ? 0xff8a70 : 0xe8fbff, { dir: a + 1.6, cone: .3, speed: .9, up: .5, g: .5, life: 1.3, size: .02, drag: .4 }); } }
    else if (this.outT !== null && this.outT !== undefined) { this.outT += dt; const q = this.outT / (this.burstBig ? .42 : .28); u.out.value = (1 - (1 - Math.min(1, q)) ** 2.4) * (this.burstBig ? 2.6 : 1); u.k.value = Math.max(0, 1 - q * q); if (q >= 1) { this.outT = null; u.k.value = u.out.value = 0; } } else u.k.value = 0;
    u.hit.value = damp(u.hit.value, 0, 7, dt); this.shell.visible = u.k.value > .01;
    this.a += dt * 1.25; this.pk = damp(this.pk, on && this.sort === 'ice' ? 1 : 0, on ? 8 : 30, dt); this.plates.visible = this.pk > .02; if (this.plates.visible) { for (let i = 0; i < 4; i++) { const a = this.a + i / 4 * TAU; this.plate.a.set([P.x + Math.cos(a) * 1.5, 1.02 + Math.sin(this.a * 1.6 + i * 1.7) * .12, P.z + Math.sin(a) * 1.5, .62 * this.pk, a, Math.sin(this.a * 1.1 + i) * .16, i * .23, 0], i * 8); } this.plate.buf.needsUpdate = true; }
    this.fan.update(dt);
  }
}
Object.assign(Arts.prototype, SCHOOLS, DEEDS);
