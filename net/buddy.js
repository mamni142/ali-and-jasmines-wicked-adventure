// The friend, as seen from here: a whole second hero with a cloak, a staff and spells of their own, moved by what the thread brings and drawn a breath behind it, so that every step is smooth.
import { KNOWN } from '../characters/staveOf.js';
import * as THREE from 'three/webgpu';
import { Player, heroOf } from '../characters/player.js';
import { Spells, ELEMENTS, EL } from '../combat/spells.js';
import { Arts } from '../combat/arts.js';
import { BOOK } from '../combat/classes.js';
import { REL } from '../characters/casting.js';
import { baseStats } from '../ui/relics.js';
import { G } from '../engine/shaders.js';
import { clamp, damp, lerp, angDiff } from '../engine/util.js';
import { now } from './link.js';
import { door } from './coop.js';

const el0 = i => ['fire', 'ice', 'ice', 'ice', 'iron', 'light'][i] || 'ice', N = 48, ok = Number.isFinite, nil = () => { };
export const FL = { down: 1, away: 2, here: 4, jas: 8, aims: 16, dash: 32 };
/** The last second and a half of somebody else's life, played back about 80 ms late. */
export class Track {
  constructor() { this.s = Array.from({ length: N }, () => ({ t: 0, x: 0, z: 0, fy: 0, vx: 0, vz: 0, ax: 0, az: 0, hp: 100, max: 100, ch: 0, el: 0, fl: 0, rv: 0, sh: 0 })); this.out = { ...this.s[0] }; this.clear(); }
  clear() { this.n = 0; this.off = Infinity; this.wob = 0; this.T = 0; this.cut = 0; }
  /** f: 1, time sent, x, z, floor, vx, vz, aim x, aim z, health, most, charge, element, flags, revive, shield */
  push(f) {
    for (let i = 1; i < 16; i++) if (!ok(f[i])) return; const at = f[1], d = now() - at; if (this.n && at <= this.s[(this.n - 1) % N].t) return; /* overtaken on the way */
    if (d < this.off) this.off = d; else this.off += Math.min(.4, (d - this.off) * .004); this.wob = Math.max(this.wob * .985, d - this.off);
    const q = this.s[this.n++ % N]; q.t = at; q.x = f[2]; q.z = f[3]; q.fy = f[4]; q.vx = f[5]; q.vz = f[6]; q.ax = f[7]; q.az = f[8]; q.hp = f[9]; q.max = Math.max(1, f[10]); q.ch = f[11]; q.el = clamp(f[12] | 0, 0, 5); q.fl = f[13] | 0; q.rv = f[14]; q.sh = f[15];
  }
  get last() { return this.n ? this.s[(this.n - 1) % N] : null; }
  /** Where the friend was `lag` ms ago; when nothing newer has come, where the last step was leading, for a quarter of a second. */
  at(dt = .016) {
    if (!this.n) return null; this.lag = clamp(Math.max(80, this.wob * 1.15 + 38), 80, 190); this.soft = damp(this.soft ?? this.lag, this.lag, 1.5, dt); { const goal = now() - this.off - this.soft, gap = goal - this.T - dt * 1000; if (Math.abs(gap) > 700) this.T = goal; else this.T += dt * 1000 + clamp(gap * (1 - Math.exp(-(Math.abs(gap) > 90 ? 9 : 4) * dt)), -dt * 500, dt * 900); } /* runs on the world's own steps and is only nudged toward the clock */ const T = this.T, o = this.out, m = Math.min(N, this.n); let b = this.last, a = b;
    if (T >= b.t) { const u = Math.min(.25, (T - b.t) / 1000), k = u * (1 - u * 1.4); Object.assign(o, b); o.x += b.vx * k; o.z += b.vz * k; o.old = T - b.t; return o; }
    for (let i = 1; i < m; i++) { a = this.s[(this.n - 1 - i) % N]; if (a.t <= T) break; b = a; } if (a.t > T) b = a; const k = b === a ? 1 : clamp((T - a.t) / (b.t - a.t)); if ((b.x - a.x) ** 2 + (b.z - a.z) ** 2 > 40) { Object.assign(o, k < .98 ? a : b); o.old = 0; return o; } /* a portal is not a walk */
    Object.assign(o, b); for (const c of ['x', 'z', 'fy', 'vx', 'vz', 'ax', 'az', 'hp', 'rv', 'sh']) o[c] = lerp(a[c], b[c], k); o.old = 0; return o;
  }
}
/** The friend's spells look and sound like spells; what they do to a foe is told by the friend. */
class Echo extends Spells {
  hit(e, d, el, o = {}) { if (e.dead || !e.solid) return; if (this.ally) return this.ally.hit(e, d, el, o); if (!o.dot && el === 'lightning') e.st.jolt = Math.max(e.st.jolt || 0, .12); }
  update(dt) { const fx = this.g.fx, t = fx.travel; super.update(dt); fx.travel = t; }
}
/** The game as the friend's hero sees it: the same world, but no hand on this player's camera, clock, purse or screen. */
function around(g) {
  const B = Object.create(g), own = o => Object.assign(Object.create(o[0]), o[1]);
  Object.assign(B, { state: 'play', aim: { x: 0, y: 0, z: 2, lock: null }, base: baseStats(), stats: baseStats(), charge: 0, mouseAim: true, hurtFx: 0, reactions: 0, chroma: 0, stop: nil, flash: nil, cinematic: nil, addCharge: nil, onDeath: nil, coop: null });
  B.sound = own([g.sound, { last: {}, far: 0 }]); B.sound.suspend = B.sound.scene = B.sound.start = nil; B.rig = own([g.rig, { shake: v => g.rig.shake(v * .3 * B.sound.far), kick: nil, push: nil, tighten: nil, widen: nil, vista: nil }]); B.world = Object.create(g.world); B.talents = own([g.talents, { quick: [], pillar: null, c: 0 }]);
  B.hud = new Proxy({}, { get: (_, k) => k === 'callout' || k === 'project' ? g.hud[k].bind(g.hud) : nil });
  B.gear = { on: {}, full: true, onKill: nil, gifts: new Proxy({}, { get: (_, k) => k === 'far' || k === 'cap' || k === 'sink' ? c => c : k === 'bite' ? () => 1 : nil }) }; return B;
}
export class Buddy extends Player {
  constructor(g) { const B = around(g); super(B); B.player = this; B.spells = new Echo(B); B.arts = new Arts(B); this.twin = true; this.real = g; this.track = new Track(); this.evs = []; this.here = false; this.name = 'Jasmine'; this.fade(false); }
  get meshes() { return [...this.heroes.flatMap(h => [h.rig.mesh, h.rig.line, ...(h.rig.staff ? [h.rig.staff] : []), ...h.rig.ghosts.map(x => x.mesh)]), ...this.rune.m, ...this.g.arts.meshes]; }
  fade(v) { for (const h of this.heroes) { h.rig.visible = false; if (!v) for (const q of h.rig.ghosts) { q.t = 9; q.mesh.visible = false; } } if (!v) for (const m of [...this.rune.m, ...this.g.arts.meshes]) m.visible = false; }
  clear() { this.track.clear(); this.evs.length = 0; this.g.spells.clear(); this.g.arts.reset(); this.reset(); this.here = false; this.known = 0; this.fade(false); }
  /** What the friend wears and how strong their spells reach, as plain numbers. */
  dress(look, st) {
    const L = {}, n = (v, m) => ok(+v) ? clamp(Math.round(+v), 0, m) : 0; for (const k of ['staff', 'hat', 'cloak', 'boots', 'amulet', 'ring']) { const q = look?.[k]; if (q && typeof q === 'object') L[k] = { cloth: n(q.cloth, 0xffffff), trim: n(q.trim, 0xffffff), tier: n(q.tier, 4), el: EL[q.el] ? q.el : null, ...(k === 'staff' && KNOWN.has(q.m) && { m: q.m }) }; } for (const h of this.heroes) h.rig.wear(L);
    const S = baseStats(); for (const k of ['speed', 'sigR', 'cast', 'home', 'pull', 'chain']) if (ok(+st?.[k])) S[k] = clamp(+st[k], 0, k === 'chain' ? 9 : 3); this.g.stats = S;
  }
  hear(e) { this.evs.push(e); if (this.evs.length > 60) this.evs.shift(); }
  step(dt) {
    const g = this.g, s = this.track.at(dt); if (!s) return; const here = !!(s.fl & FL.here) && (this.track.last.fl & FL.here) !== 0; if (here !== this.here) { this.here = here; if (here) { this.x = s.x; this.z = s.z; this.hx.x = 0; this.stand = g.world.floor(s.x, s.z, s); this.setHero(heroOf(s.el, !!(s.fl & FL.jas))); this.summon(s.x, s.z); } else { this.evs.length = 0; this.fade(false); g.spells.clear(); g.arts.reset(); } }
    this.away = !!(s.fl & FL.away) || s.old > 1200; if (!here) return; const i = heroOf(s.el, !!(s.fl & FL.jas)); if (i !== this.hero) this.setHero(i);
    const P = this.real.player, d = Math.hypot(P.x - s.x, P.z - s.z); this.dist = d; g.sound.far = .6 * clamp(1 - d / 30) ** 1.5; const far = d > 60; // nobody can see them there: only the numbers go on
    this.born += dt; this.flash = damp(this.flash, 0, 14, dt); this.squash = damp(this.squash, 0, 11, dt); this.blink -= dt; this.hurtT -= dt; this.castLock -= dt; this.emp -= dt; this.atk += dt / this.atkDur || 0; this.inv = this.blink;
    if (Math.hypot(s.x - this.x, s.z - this.z) > 5) { this.heroes[this.hero].feet.snap(); this.rig.cloth.snap(); } this.x = s.x; this.z = s.z; this.fy = s.fy; this.vx = s.vx; this.vz = s.vz; this.hp = s.hp; this.max = s.max; this.ch = s.ch; this.rv = s.rv; g.aim.x = s.ax; g.aim.z = s.az; g.t = this.real.t; if (this.el !== s.el && this.evs.length === 0) this.turn(s.el);
    if (Math.hypot(s.ax - s.x, s.az - s.z) > .35) this.aimA = Math.atan2(s.az - s.z, s.ax - s.x); g.mouseAim = !!(s.fl & FL.aims); const dead = !!(s.fl & FL.down); if (dead !== this.dead) { this.dead = dead; if (dead) { this.deadT = 0; this.pend = null; g.sound.play('death'); } else { this.deadT = 0; this.squash = -.4; } }
    if (s.sh > 0 && !(this.shield > 0)) g.arts.ward(s.sh, el0(this.el)); else if (s.sh <= 0 && this.shield > 0) { this.shield = 0; g.arts.outT = 0; g.arts.burstBig = false; } else if (s.sh > 0) { this.shield = s.sh; g.arts.left = 9; }
    while (this.evs.length && this.evs[0].at <= this.track.T) { const e = this.evs.shift(); if (!far) try { this.play(e); } catch (x) { this.real.safe.run('friend', () => { throw x; }); } }
    if (far) { this.fade(false); g.spells.clear(); return; }
    if (this.vT > 0) this.vT -= dt; if (this.pend && (this.pend.t -= dt) <= 0) this.loose();
    if (this.dashT > 0) { this.dashT -= dt; const u = clamp(1 - this.dashT / this.dashD), go = Math.hypot(this.x - this.px, this.z - this.pz); if (this.tr) { this.tr.x = this.x; this.tr.z = this.z; } if ((this.wake += go) > .42) { this.wake = 0; g.spells.dashWake(this.elem.id, this.x, this.z, this.dx, this.dz); } if (this.dashN < 3 && u > [.05, .25, .5][this.dashN]) { this.dashN++; this.ghostNext = true; } if (this.dashT <= 0) { g.fx.release(this.trail); this.trail = null; this.landT = 0; g.spells.dashFx(this.elem.id, ...this.from, this.x, this.z); } }
    this.px = this.x; this.pz = this.z; this.anim(dt); g.spells.update(dt); g.arts.update(dt); this.real.shadows.push({ x: this.x, z: this.z, r: 1.05 });
  }
  turn(i) { const o = this.dead; this.dead = false; this.setElement(i); this.dead = o; }
  /** One thing the friend did, at the moment their picture here reaches it. */
  play(e) {
    const g = this.g, sp = g.spells, ei = clamp(e.el | 0, 0, 5), el = ELEMENTS[ei], a = ok(e.a) ? e.a : this.aimA; if (e.el !== undefined && this.el !== ei) { this.turn(ei); this.setHero(heroOf(ei, !!((this.track.last?.fl || 0) & FL.jas))); }
    if (e.t === 'd') { this.loose(); this.act.stop(); this.dx = Math.cos(a); this.dz = Math.sin(a); this.dashD = this.dashT = el.id === 'lightning' ? .17 : .2; this.dashN = 0; this.wake = 0; this.castLock = 0; this.atk = 9; this.from = [this.x, this.z]; this.px = this.x; this.pz = this.z; g.sound.play('dash'); if (this.trail) g.fx.release(this.trail); this.trail = g.fx.ribbon(this.tr = { x: this.x, y: .95 + (this.stand || 0), z: this.z }, el.c, .46, { fire: 4, frost: 2, arcane: 6 }[el.id] || 0); sp.dashStart(el.id, this.x, this.z, a); g.fx.puff(this.x, .1, this.z, .5, 0x6b6472, 3, .2); return; }
    if (e.t === 'tp') { door(g, this.x, this.z, this.stand || 0); g.sound.play('portal'); return; } if (e.t === 'ta') { door(g, this.x, this.z, this.stand || 0); this.rig.ghost(this.ec, .7); g.fx.wave(this.x, this.z, 4, .6, 0xb46cff, 1); g.sound.play('ready'); return; }
    if (e.t === 'u') { this.flash = 1; this.hurtT = .34; this.blink = .75; g.sound.play('hurt'); g.fx.embers(this.x, 1, this.z, 12, 0xff3344, { speed: 7 }); return; } if (this.dead) return;
    if (e.t === 'a') { if (e.id === 'pop') g.arts.bub?.pop(); else if (Object.hasOwn(BOOK, e.id)) g.arts.go(e.id, a); return; } if (e.t !== 'c') return;
    const k = clamp(e.k | 0, 0, 4), c = clamp(e.c | 0, 0, 2); if (ei > 3) { if (e.m === 'p') this.strike(c, a); if (e.m === 's') this.heave(a); if (e.m === 'q') this.crown(a); return; } this.cast(k, clamp(+e.d || .3, .1, 2), a); const w = REL[k] / this.cs; if (e.m === 'p') { if (el.id === 'fire') { this.windT = w; sp.kindle(w); } this.later(w, (dx, dz) => sp.primary(el.id, c, this.x, this.z, dx, dz)); }
    if (e.m === 's') { if (el.id === 'frost' || el.id === 'fire') this.windT = w; this.later(w, (dx, dz) => sp.signature(el.id, this.x, this.z, dx, dz, ...this.reach(8.5))); } if (e.m === 'q') { this.later(w, (dx, dz) => sp.ultimate(el.id, this.x, this.z, dx, dz, ...this.reach(8.5))); g.hud.callout(this.x, 2.6, this.z, el.ult, el.css); }
  }
}
