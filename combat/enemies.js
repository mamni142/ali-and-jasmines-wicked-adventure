// Enemy brains, swarm animation state, waves and the lamp-keeper NPC.
import { part } from '../engine/physics.js';
import * as THREE from 'three/webgpu';
import { Swarm } from '../characters/rigAnimator.js';
import { buildCapling, CAPLING, buildAcolyte, ACOLYTE, buildMossback, MOSSBACK, buildToad, TOAD, tempo } from '../characters/creatures.js';
import * as Wild from '../characters/wildCreatures.js';
import { Boss } from './boss.js';
import { Guardians } from './guardians.js';
import { EL } from './spells.js';
import { G, S } from '../engine/vfx.js';
import { CAMP } from '../world/environment.js';
import { regionAt } from '../world/worldMap.js';
import { rand, clamp, TAU, damp, angDiff, pick } from '../engine/util.js';
import { Tactics } from './tactics.js';

// stride: metres one turn of the walk covers at size 1 (0: it floats) - top: where a crown would sit - keep: the distance it holds while it waits - like: whose purse and lore a wild thing shares - born: how it arrives
const KIND = {
  capling: { hp: 34, r: .42, h: 1.1, mass: 1, sp: 3.7, dmg: 9, range: 1.75, act: 'chop', trick: 'pounce', poise: 1.4, cd: [.85, 1.6], scale: 1.2, score: 10, stride: 1.15, top: 1, born: 'sprout', cue: 0xffb060 },
  acolyte: { hp: 46, r: .42, h: 1.7, mass: 1.15, sp: 2.7, dmg: 11, range: 9, far: 1, act: 'bolt', trick: 'ward', poise: 2, cd: [1.6, 2.6], scale: 1.2, score: 18, stride: 0, top: 1.6, born: 'sink', cue: 0xe08aff },
  mossback: { hp: 170, r: .85, h: 2.1, mass: 3.4, sp: 1.9, dmg: 22, range: 2.9, act: 'slam', trick: 'charge', poise: 9, cd: [1.4, 2.3], scale: 1.22, score: 40, stride: 1.4, top: 1.75, born: 'heave', heavy: 1, cue: 0xffb060 },
  emberhound: { like: 'capling', hp: 50, r: .5, h: 1.1, mass: 1.2, sp: 4.9, dmg: 10, range: 4.9, keep: 4.3, orbit: 1, act: 'leap', poise: 1.8, cd: [1.9, 3], scale: 1.12, score: 14, stride: 1.75, top: 1.1, born: 'sprout', cue: 0xff9a40, glow: 0xff7a1c, wild: 'autumn' },
  scarecrow: { like: 'acolyte', hp: 58, r: .42, h: 1.9, mass: 1.3, sp: 2.5, dmg: 10, range: 9, far: 1, still: 1, act: 'sickles', poise: 2.4, cd: [2.2, 3.4], scale: 1.16, score: 20, stride: .85, top: 1.95, born: 'sprout', cue: 0xffa040, glow: 0xffa030, wild: 'autumn' },
  rimefox: { like: 'capling', hp: 46, r: .45, h: 1.1, mass: 1.1, sp: 5, dmg: 10, range: 6.4, keep: 5.2, act: 'slide', poise: 1.6, cd: [2, 3.2], scale: 1.12, score: 14, stride: 1.8, top: 1.15, born: 'sprout', cue: 0xa8ecff, glow: 0x7fe0ff, wild: 'frost' },
  drifter: { like: 'mossback', hp: 182, r: .85, h: 2, mass: 3.6, sp: 1.7, dmg: 20, range: 3, act: 'pound', poise: 9, cd: [1.8, 2.8], scale: 1.2, score: 42, stride: 1.2, top: 1.75, born: 'heave', heavy: 1, cue: 0xa8ecff, glow: 0x8fe6ff, wild: 'frost' },
  galecrow: { like: 'capling', hp: 48, r: .5, h: 1.9, mass: 1, sp: 4.2, dmg: 11, range: 7.2, keep: 5.6, orbit: 1, act: 'dive', poise: 1.5, cd: [2.1, 3.3], scale: 1.12, score: 15, stride: 0, top: 1.8, born: 'sink', cue: 0xbfe4ff, glow: 0x7fc4ff, wild: 'storm' },
  stonecoil: { like: 'mossback', hp: 160, r: .8, h: 2.2, mass: 3.8, sp: 1.55, dmg: 20, range: 2.9, act: 'discharge', poise: 10, cd: [2, 3], scale: 1.18, score: 42, stride: 1.05, top: 2, born: 'heave', heavy: 1, cue: 0xbfe4ff, glow: 0x8fd8ff, wild: 'storm' },
  starling: { like: 'acolyte', hp: 34, r: .4, h: 1.5, mass: .9, sp: 2.6, dmg: 10, range: 9, far: 1, act: 'orb', blink: 1, poise: 1.6, cd: [2, 3.1], scale: 1.12, score: 18, stride: 0, top: 1.45, born: 'sink', cue: 0xf0a8ff, glow: 0xffb0e0, wild: 'astral' },
  scribe: { like: 'acolyte', hp: 56, r: .42, h: 1.8, mass: 1.2, sp: 2.3, dmg: 14, range: 8.6, far: 1, act: 'glyph', trick: 'ward', poise: 2.2, cd: [2.5, 3.7], scale: 1.18, score: 22, stride: 0, top: 1.85, born: 'sink', cue: 0xffd68a, glow: 0xffcf7a, wild: 'astral' }
};
const HOT = 0xff4326, VIOLET = 0xb04dff, ICE = 0x58c8ff, VOLT = 0x6fb4ff;
// The warning on the ground is the ground that gets hit: zone = [shape, reach, half angle or half width]. fly: seconds in motion after the blow is loosed, to: how far the clip has come by then
const ACT = {
  chop: { wind: .62, rec: .5, zone: ['cone', 2.2, .8] },
  pounce: { clip: 'pounce', wind: .7, rec: .9, range: 5.2, min: 2.5, zone: ['spot', 1.35], lead: .4, fly: .34, to: .78, arc: 1.1 },
  bolt: { wind: .85, rec: .6, zone: ['lane', 9, .44], c: VIOLET, fan: [0], fan3: [0, -.24, .24], shot: { sp: 10.5, el: 'arcane', type: S.THORN, c: 0xd23cff, size: .62, r: .24, rw: .16 }, say: 'arcane' },
  ward: { clip: 'ward', wind: 1.15, rec: .6, range: 12, when: (E, e) => E.g.t > (E.riteT || 0) && E.weak(e).length > 0, wait: [12, 18] },
  slam: { wind: 1.05, rec: .95, zone: ['circle', 2.7], o: 1.5 },
  charge: { clip: 'charge', wind: 1, rec: 1.3, range: 8.6, min: 4.2, zone: ['lane', 8, .95], fan: [0], fly: .62, to: .9, run: 1, dmg: .9 },
  leap: { wind: .74, rec: .8, zone: ['spot', 1.3], range: 5.4, lead: .3, fly: .32, to: .79, arc: .8 },
  sickles: { wind: .95, rec: .85, zone: ['lane', 9, .5], fan: [0, .34], fan3: [-.34, 0, .34], shot: { sp: 8.2, el: 'fire', type: S.GLOW, c: 0xff8a3a, size: .42, i: .35, r: .3, rw: .1, prop: 'sickle' }, say: 'toss' },
  slide: { wind: .8, rec: .85, zone: ['lane', 7.2, .5], c: ICE, fan: [0], fly: .42, to: .84 },
  pound: { wind: 1.1, rec: 1, zone: ['circle', 2.85], o: 1.3, c: ICE },
  dive: { wind: .85, rec: .8, zone: ['lane', 8.2, .55], c: VOLT, fan: [0], fly: .44, to: .82 },
  discharge: { wind: 1.25, rec: 1, zone: ['circle', 3.35], o: 0, c: VOLT },
  orb: { wind: .85, rec: .7, zone: ['lane', 9, .5], c: VIOLET, fan: [0], fan3: [-.3, 0, .3], shot: { sp: 4.8, el: 'arcane', type: S.ORB, c: 0xff9ae0, size: .42, r: .3, rw: .14 }, say: 'arcane' },
  glyph: { wind: 1.1, rec: .7, zone: ['spot', 1.7], far: 1, c: 0xffb050 }
};
/** What a foe takes on from the country it lives in: [frost, status] for the skin shader, too faint to be mistaken for a spell. */
const TONE = { frost: [.14, 0], storm: [0, 2.14], astral: [0, 4.24], autumn: [0, .14] };
const FALL = { fire: .66, lightning: .18, frost: .02, arcane: .4 };
const ACT_CLIP = { attack: 1, pounce: 1, charge: 1 };
/** One number for the skin shader: burning 0..1, electrified 2..3, marked by gravity 4..5. */
export const statusOf = e => { const s = e.st; return e.dead ? (e.fall === 'fire' ? 1 : e.fall === 'lightning' ? 3 : e.fall === 'arcane' ? 5 : 0) : s.jolt > 0 ? 3 : s.burn > 0 ? 1 : s.shock > 0 ? 2.3 : s.arcane > 0 ? 4.7 : 0; };
const STRIKE = .62, wildName = k => k[0].toUpperCase() + k.slice(1);
const FADES = ['shock', 'chill', 'arcane'];
export class Enemies {
  constructor(game) {
    this.g = game; this.list = []; const sc = game.scene, mk = (a, c, cap, glow) => new Swarm(a(), sc, c, cap, { glow });
    this.sw = { capling: mk(buildCapling, CAPLING, 48, 0xffc04a), acolyte: mk(buildAcolyte, ACOLYTE, 20, 0x59dcff), mossback: mk(buildMossback, MOSSBACK, 12, 0xffa030), toad: mk(buildToad, TOAD, 1, 0xffb050), bits: mk(Wild.buildTokens, Wild.TOKENS, 72, 0xffc060) }; for (const k in KIND) if (KIND[k].wild) this.sw[k] = mk(Wild['build' + wildName(k)], Wild[k.toUpperCase()], KIND[k].heavy ? 8 : 14, KIND[k].glow);
    this.pools = []; this.numb = 0; this.boss = new Boss(game, this); this.guard = new Guardians(game, this); this.plan = new Tactics(game, this);
  }
  spawn(kind, x, z, lvl = 0, o = {}) {
    const K = KIND[kind]; const e = { kind, K, x, z, r: K.r, h: K.h, mass: K.mass, hp: K.hp * (1 + lvl * .16), sp: K.sp * rand(.9, 1.1) * (1 + Math.min(.3, lvl * .02)), dmg: K.dmg * (1 + lvl * .07), poise: K.poise, kx: 0, kz: 0, flash: 0, reactCd: 0, yaw: Math.atan2(this.g.player.x - x, this.g.player.z - z), st: { burn: 0, shock: 0, chill: 0, freeze: 0, arcane: 0 }, state: 'spawn', t: 0, cd: rand(.5, 1.6), trickT: rand(1.5, 6), blinkT: 0, wait: 0, back: 0, lift: 0, W: 1, A: null, zone: null, pres: 0, clip: 'idle', ct: rand(4), prev: 0, blend: 1, solid: false, size: K.scale * rand(.94, 1.07), side: Math.random() < .5 ? -1 : 1, sq: 0, ...o };
    if (o.elite) { e.hp *= 2.1; e.size *= 1.24; e.r *= 1.2; e.poise *= 1.8; e.dmg *= 1.25; } e.max = e.hp; this.g.world.resolve(e, e.r); this.list.push(e); const fx = this.g.fx; if (!K.wild) e.tone = TONE[regionAt(x, z)]; e.lift = K.born === 'sink' ? 2.4 : -K.h * K.scale; fx.decal(G.SIGIL, e.x, e.z, 1.1 + e.r, 1, 0xb0406a); if (K.born !== 'sink' && !o.sleep) { fx.puff(e.x, .1, e.z, .4 + e.r * .4, 0x4a4048, K.heavy ? 4 : 2, e.r); fx.shards(e.x, .1, e.z, K.heavy ? 9 : 4, K.wild === 'frost' ? 0x9fd4f4 : 0x3f3540, { speed: K.heavy ? 4 : 2.4, up: K.heavy ? 7 : 5, size: K.heavy ? .15 : .08, life: 1 }); } return e;
  }
  /** The row of the baked texture a foe is on; blows run on their own clock. */
  at(e) { const w = this.sw[e.kind]; return w.row(e.clip, ACT_CLIP[e.clip] ? tempo(e.ct) : e.ct); }
  // A pose that has hardly been seen yet is no place to blend from; loops start anywhere, so a crowd never breathes in step
  clip(e, c, reset = true) { if (e.clip === c && !reset) return; if (e.blend >= .5) e.prev = this.at(e); e.clip = c; const q = this.sw[e.kind].clips[c]; e.ct = q?.loop ? rand(q.dur) : 0; e.blend = 0; }
  /** Whatever it was drawing on the ground or gathering in its hands goes with it. */
  strip(e) { this.interrupt(e); if (e.ring) { e.ring.dead = true; e.ring = null; } this.g.spells.free(e); }
  interrupt(e) { if (e.tele) { for (const d of e.tele) d.dead = true; e.tele = null; } e.zone = null; e.air = false; if (e.boss || e.dead) return; if (e.state === 'wind' || e.state === 'strike') { e.state = 'chase'; e.wait = 0; e.cd = rand(.6, 1.2); this.clip(e, 'idle'); } }
  stagger(e, d) { if (e.boss) return (e.brain || this.boss).stagger(); if (e.state === 'wind' && !e.dead && e.hp > 0) { const g = this.g; if (g.t > (this.saidT || 0)) { this.saidT = g.t + .3; g.hud.callout(e.x, e.h + .5, e.z, 'INTERRUPTED', '#ffe9b0', 'small'); } g.sound.play('splinter', .08); g.fx.sprite(S.STAR, e.x, e.h * .9, e.z, .9, .2, 0xffe0a0, { i: .8 }); d = Math.max(d, .6); e.cd = rand(1, 1.8); } this.interrupt(e); e.poise = e.K.poise; e.state = 'stun'; e.t = d; e.sq = -.6; this.clip(e, 'hurt'); }
  kill(e, el, o = {}) {
    if (e.dead || e.gone) return; if (e.prop) { e.brain.die(e); return; } e.dead = true; e.solid = false; e.t = 0; e.ward = 0; this.interrupt(e); this.g.spells.free(e); const g = this.g, c = EL[el].c; g.kills++; g.score += e.K?.score || 500; g.sound.play('kill', .05); { const as = e.K?.like ? Object.create(e, { kind: { value: e.K.like } }) : e; g.drops.from(as); g.talents.slain(as); } g.gear?.onKill?.(e); if (e.boss) { (e.brain || this.boss).die(); return; } if (o.big) g.stop(.035); if (e.ring) e.ring.dead = true;
    const fx = g.fx, { x, z, h } = e, fall = e.fall = e.st.freeze > 0 ? 'frost' : FALL[el] ? el : 'arcane'; e.yaw0 = e.yaw; if (e.K.heavy && fall !== 'arcane') fx.shards(x, .6, z, 10, e.K.wild === 'frost' ? 0xa8c8e0 : 0x66647a, { speed: 6, up: 8, size: .2 });
    if (fall === 'frost') { e.pres = 0; g.sound.play('shatter', .08); for (let i = 0; i < 18; i++) fx.shards(x + rand(-.5, .5) * e.r, h * rand(.1, .95), z + rand(-.4, .4) * e.r, 1, i % 4 ? 0x1f7cc4 : 0x8fd8f4, { speed: rand(3, 8), up: rand(3, 8), size: rand(.07, .16) * (e.K.heavy ? 1.3 : 1), glow: .45, life: 1.9 }); fx.embers(x, h * .5, z, 14, 0xdaf8ff, { speed: 8, up: 5, size: .026, life: .8 }); fx.mist(x, z, .5, 5, 0x7fc4d8); fx.decal(G.FROST, x, z, e.r * 2.6, 2.6, EL.frost.c, { y: .016, p: rand(TAU) }); fx.light(x, 1, z, 0x4fc4ff, 16, .25); }
    else if (fall === 'fire') { e.kx *= 1.2; e.kz *= 1.2; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; fx.blaze.add(x + Math.cos(a) * e.r * .7, z + Math.sin(a) * e.r * .6, h * rand(.55, .95), e.r * .42, rand(.45, .65), { vx: e.kx * .5, vz: e.kz * .5, drag: 6, delay: i * .04 }); } fx.light(x, 1, z, 0xff7b20, 18, .5); }
    else if (fall === 'lightning') { e.kx = e.kz = 0; g.sound.play('lightning', .1); for (let i = 0; i < 3; i++) fx.bolts.add({ x: x + rand(-.4, .4), y: .06, z: z + rand(-.3, .3) }, { x: x + rand(-.3, .3), y: h + rand(.2, .7), z }, { w: .16, dur: .18, fork: .8, wild: 1.4 }); }
    else { e.kx = e.kz = 0; fx.sprite(S.GLOW, x, h * .5, z, e.r * 1.5, .36, EL.arcane.c, { i: .35 }); }
    { const p = g.stats.pass; if (p.moth) g.addCharge(6); if (p.lamp && Math.random() < .2) g.player.heal(12); if (p.pyre && (e.st.burn > 0 || el === 'fire')) g.after(.09, () => g.spells.blast(x, z, 2.1, 18, 'fire')); }
    for (const k of ['burn', 'shock', 'chill', 'freeze', 'arcane']) e.st[k] = 0; e.rate = 1; e.vx = e.vz = 0; if (fall !== 'frost') this.clip(e, fall === 'lightning' ? 'hurt' : 'die');
    if (g.stats.killHeal) g.player.heal(g.stats.killHeal); if (Math.random() < (e.K.heavy ? .7 : .1)) g.drop(e.x, e.z);
  }
  /** The dead keep their body for a moment; each element ends it in its own way. */
  fade(e, dt) {
    const g = this.g, fx = g.fx, T = FALL[e.fall], k = Math.min(1, (e.t += dt) / T), { x, z, h } = e; if (e.fall !== 'lightning') e.lift = damp(e.lift, 0, 9, dt);
    if (e.fall === 'fire') { e.pres = Math.min(.99, 1 - k); const y = h * k; if (Math.random() < dt * 70) fx.embers(x + rand(-.7, .7) * e.r, y, z + rand(-.5, .5) * e.r, 1, Math.random() < .5 ? 0xffc060 : 0xff5a10, { speed: .8, up: rand(1.5, 4), g: -1.5, life: rand(.6, 1.3), size: .03, drag: .9 }); if (Math.random() < dt * 45) fx.sprite(S.SMOKE, x + rand(-.6, .6) * e.r, y + rand(.2), z + rand(-.4, .4) * e.r, rand(.05, .12), rand(.7, 1.4), 0x0b0808, { vx: rand(-.5, .5), vy: rand(.9, 2.2), vz: rand(-.3, .3), a: 1 }); }
    if (e.fall === 'lightning') { e.pres = 1; e.lift = .4 * Math.sin(k * 1.57); e.flash = Math.sin(e.t * 190) > 0 ? 1 : 0; }
    if (e.fall === 'arcane') { e.pres = 1; e.shrink = Math.max(.01, 1 - k * k * k); e.yaw = e.yaw0 + k * k * 15; }
    if (k < 1) return; e.gone = true;
    if (e.fall === 'lightning') { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + rand(.6), q = rand(.9, 1.8); fx.bolts.add({ x, y: h * .55, z }, { x: x + Math.cos(a) * q, y: Math.max(.06, h * .55 + rand(-1, .9)), z: z + Math.sin(a) * q * .8 }, { w: .15, dur: rand(.12, .22), fork: .7, wild: 1.5 }); } fx.sprite(S.GLOW, x, h * .5, z, e.r * 1.5, .1, 0x5fb8ff, { i: .8 }); fx.light(x, 1, z, 0x7fd4ff, 16, .18); fx.embers(x, h * .5, z, 24, 0xe4fbff, { speed: 13, up: 8, g: 22, e: .55, size: .03, life: .8, drag: .7, i: 3 }); fx.puff(x, h * .4, z, .55, 0x2a2f52, 3, .25); }
    if (e.fall === 'arcane') { fx.sprite(S.IMPLODE, x, h * .5, z, .5 + e.r * .3, .4, EL.arcane.c); fx.wave(x, z, 1.3 + e.r, .34, EL.arcane.c, .5); fx.light(x, 1, z, 0xc070ff, 14, .25); g.after(.15, () => fx.embers(x, h * .5, z, 20, 0xe6b0ff, { speed: 8, up: 4, g: 6, size: .032, life: .7, i: 3 })); }
  }
  clear() { for (const e of this.list) { this.strip(e); e.gone = true; e.solid = false; } this.list.length = 0; this.pools.length = 0; this.numb = 0; this.boss.hide(); this.guard.hide(); }
  get alive() { return this.list.reduce((n, e) => n + !e.dead, 0); }

  update(dt) {
    const g = this.g, P = g.player; this.guard.arena.update(dt); this.plan.deal(dt); this.ground(dt, P); let attackers = 0; for (const e of this.list) if (e.state === 'wind' && e.act !== 'ward') attackers++;
    for (const e of this.list) {
      e.flash = damp(e.flash, 0, 13, dt); e.reactCd -= dt; { const h = Math.min(dt, .03); e.sqv = (e.sqv || 0) + (-e.sq * 520 - (e.sqv || 0) * 19) * h; e.sq = clamp(e.sq + e.sqv * h, -1.2, 1.2); } const s = e.st; if (s.jolt > 0) s.jolt -= dt; if (e.ring) { e.ring.x = e.x; e.ring.z = e.z; e.ring.y = e.h * .5 + Math.sin(g.t * 3) * .08; } for (const k of FADES) s[k] = Math.max(0, s[k] - dt); if (e.ward > 0) this.hold(e, dt);
      if (!e.dead && e.solid) {
        if (s.burn > 0) { s.burn -= dt; s.bt = (s.bt || 0) - dt; if (s.bt <= 0) { s.bt = .5; g.sound.play('burn', .12); g.spells.hit(e, (s.burnD || 2) * g.stats.burn, 'fire', { dot: true }); g.fx.decal(G.GLOW, e.x, e.z, e.r * 4, .6, 0xff7a2a, { a: .7 }); } if (Math.random() < dt * 11) { const a = rand(TAU); g.fx.blaze.add(e.x + Math.cos(a) * e.r * .75, e.z + Math.sin(a) * e.r * .75, rand(.45, .8), e.r * rand(.22, .34), rand(.3, .5), { y: e.h * rand(.1, .6), vx: e.vx || 0, vz: e.vz || 0, drag: .5 }); } if (Math.random() < dt * 22) g.fx.embers(e.x + rand(-.5, .5) * e.r, e.h * rand(.3, .9), e.z + .1, 1, Math.random() < .5 ? 0xffb040 : 0xff5a10, { speed: .5, up: 3.4, g: -2, life: .7, size: .028, drag: 1 }); }
        if (s.shock > 0 && Math.random() < dt * 4) { const a = rand(TAU), y = e.h * rand(.5, .95); g.fx.bolts.add({ x: e.x + Math.cos(a) * e.r * .6, y, z: e.z + Math.sin(a) * e.r * .6 }, { x: e.x + Math.cos(a + .9) * e.r * 1.4, y: y - rand(.1, .5), z: e.z + Math.sin(a + .9) * e.r * 1.4 }, { w: .07, dur: .12, fork: .3, wild: 1.5 }); } if (s.arcane > 0 && Math.random() < dt * 9) { const a = g.t * 5; g.fx.embers(e.x + Math.cos(a) * e.r * 1.3, e.h * .7, e.z + Math.sin(a) * e.r, 1, EL.arcane.c, { speed: .3, up: .6, g: 0, life: .5 }); }
      }
      if (e.boss) { (e.brain || this.boss).update(dt, e); continue; }
      const frozen = s.freeze > 0; if (frozen) { s.freeze -= dt; e.kx = e.kz = 0; if (s.freeze <= 0) g.spells.free(e); if (s.freeze <= 0 && !e.dead) g.fx.shards(e.x, .5, e.z, 6, 0xa5ecff, { glow: .4 }); } const slow = frozen ? 0 : s.chill > 0 ? .6 : 1, D = dt * slow, f = Math.exp(-6.5 * dt);
      e.x += e.kx * dt; e.z += e.kz * dt; e.kx *= f; e.kz *= f; const via = !e.dead && g.world.houses.guide(e, P); let dx = (via ? via[0] : P.x) - e.x, dz = (via ? via[1] : P.z) - e.z; if (via && !frozen) { // indoors, whoever gets nowhere (a barrel, a pillar, a comrade) steps round it
        const q = e.snag ||= { x: e.x, z: e.z, t: 0, s: e.x * 7 % 1 > .5 ? 1 : -1, d: 0 }; if ((q.t += dt) > .4) { if (q.d <= 0 && Math.hypot(e.x - q.x, e.z - q.z) < .2) { q.d = rand(.5, 1.1); q.s = -q.s; } q.x = e.x; q.z = e.z; q.t = 0; } if (q.d > 0) { q.d -= dt; const x = dx; dx = dx * .1 + dz * q.s; dz = dz * .1 - x * q.s; } }
      const  l0 = Math.hypot(dx, dz) || 1, d = via ? Math.max(l0, 12) : l0; e.via = !!via; if (via) e.cd = Math.max(e.cd, .4);
      if (e.dead) this.fade(e, dt);
      else this.think(e, D, dx / l0, dz / l0, e.roam && !e.woke ? Math.hypot(P.x - e.x, P.z - e.z) : d, attackers);
      if (!e.dead && !e.air && e.state !== 'spawn') { if (e.hop > 0) { e.hop -= dt; e.lift = Math.sin(clamp(e.hop / .3) * Math.PI) * .34; } else if (e.lift) e.lift = Math.abs(e.lift) < .004 ? 0 : damp(e.lift, 0, 12, dt); } if (!frozen) { e.ct += D * (e.rate || 1); } e.blend = Math.min(1, e.blend + dt / (e.state === 'stun' ? .07 : .15)); { const w = e.state === 'wind' || e.state === 'strike' ? Math.atan2(e.ax, e.az) : e.wy ?? e.yaw; if (!frozen && !e.dead && e.state !== 'stun') { const y0 = e.yaw; e.yaw += angDiff(e.yaw, w) * (1 - Math.exp(-(e.K.heavy ? 5 : 9) * dt)); e.yv = damp(e.yv || 0, angDiff(y0, e.yaw) / (dt || 1), 10, dt); } const vf = (e.vx || 0) * Math.sin(e.yaw) + (e.vz || 0) * Math.cos(e.yaw), ac = (vf - (e.vf || 0)) / (dt || 1); e.vf = vf; e.roll = damp(e.roll || 0, clamp(-(e.yv || 0) * .05 * Math.min(1, Math.abs(vf) / 2), -.2, .2), 8, dt); e.pitch = damp(e.pitch || 0, clamp(vf * .018 + ac * .012, -.18, .2), 9, dt); } if (!e.dead) g.world.resolve(e, e.r * .85);
    }
    const fx0 = g.fx, L = this.list, me = g.player, W = g.world, body = !me.dead && me.dashT <= 0; this.firm = body ? Math.min(1, (this.firm || 0) + dt * 5) : 0; // a dash slips between them; afterwards they are eased apart
    for (let i = 0; i < L.length; i++) { const a = L[i]; if (a.dead || !a.solid || a.air) continue; let moved = false; for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (!b.dead && b.solid && !b.air && Math.abs((a.fy || 0) - (b.fy || 0)) < 1.6 && part(a, b, a.mass, b.mass, .1, .5)) { this.plan.knock(a, b); this.plan.knock(b, a); moved = true; b.moved = true; } } if (body && Math.abs((a.fy || 0) - (me.fy || 0)) < 1.6 && part(me, a, a.st.freeze > 0 ? 1.2 : 2.6, a.mass, .06, (1 - Math.exp(-26 * dt)) * this.firm)) { moved = true; me.touch(a); } if (a.hitV > 3.2) { a.sqv = (a.sqv || 0) - Math.min(9, a.hitV); fx0.puff(a.x, .05, a.z, .3, 0x6b6472, 2, .25); W.jolt(a.x, a.z, a.r + .2, .7); } a.hitV = 0; if (moved || a.moved) { a.moved = false; W.resolve(a, a.boss ? 1 : a.r); } }
    if (body) W.resolve(me, me.r);
    this.list = this.list.filter(e => !e.gone); this.draw();
  }
  /* ---------- blows ---------- */
  /** Is a point on the ground this foe's blow will hit? */
  inside(e, x, z, pad = 0) {
    const q = e.zone; if (!q) return false; const cx = q.k === 'circle' ? e.x + e.ax * q.o : q.k === 'cone' ? e.x : q.x, cz = q.k === 'circle' ? e.z + e.az * q.o : q.k === 'cone' ? e.z : q.z, dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
    if (!this.g.fx.tele.open(q.d, x, z)) return false; if (q.k === 'cone') return d < q.r + pad && Math.abs(angDiff(q.a, Math.atan2(dz, dx))) < q.w; if (q.k !== 'lane') return d < q.r + pad;
    for (let i = 0; i < q.fan.length; i++) { const a = q.a + q.fan[i], c = Math.cos(a), s = Math.sin(a), al = dx * c + dz * s; if (al > -pad && al < q.len[i] + pad && Math.abs(dx * s - dz * c) < q.w + pad) return true; } return false;
  }
  level(e) { return Math.abs((e.fy || 0) - (this.g.player.fy || 0)) < 1.6; }
  /** The blow falls on whoever still stands in its zone. */
  smite(e) { const P = this.g.player; return !P.dead && this.level(e) && this.inside(e, P.x, P.z) && P.hurt(e.dmg * (e.A.dmg || 1), e.ax, e.az); }
  weak(e) { return this.list.filter(q => q !== e && !q.dead && !q.boss && q.solid && !(q.ward > 0) && (!q.roam || q.woke) && Math.hypot(q.x - e.x, q.z - e.z) < 8); }
  seen(e) { const [x, y] = this.g.hud.project(e.x, e.h * .5, e.z); return x > 0 && y > 0 && x < innerWidth && y < innerHeight; }
  choose(e, d) { const K = e.K, T = ACT[K.trick]; if (T && e.trickT <= 0 && d <= T.range && d >= (T.min || 0) && (!T.when || T.when(this, e))) return K.trick; return d < K.range ? K.act : null; }
  begin(e, n, nx, nz, d) {
    const g = this.g, fx = g.fx, P = g.player, A = ACT[n], W = A.wind, T = [], c = A.c ?? HOT; let zone = null; if (A.lead && P.dashT <= 0) { const x = P.x + (P.vx || 0) * A.lead - e.x, z = P.z + (P.vz || 0) * A.lead - e.z, l = Math.hypot(x, z); if (l > .5) { nx = x / l; nz = z / l; d = l; } } const a = Math.atan2(nz, nx);
    if (A.zone) {
      const [k, r, w = 0] = A.zone, q = zone = { k, r, w, a, o: A.o || 0, x: e.x, z: e.z, fan: null, len: null };
      if (k === 'spot') { if (A.far) { q.x = P.x; q.z = P.z; } else { e.go = Math.max(.4, Math.min(d, A.range, g.world.reach(e.x, e.z, nx, nz, A.range + .5, e.r * .7, .3) - .35)); q.x = e.x + nx * e.go; q.z = e.z + nz * e.go; if (this.list.some(o => o !== e && !o.dead && o.zone?.k === 'spot' && Math.hypot(o.zone.x - q.x, o.zone.z - q.z) < 1.5)) return false; } T.push(fx.decal(G.CIRCLE, q.x, q.z, r, W, c, { sky: true, own: e })); if (A.far) T.push(fx.decal(G.SIGIL, q.x, q.z, r * .8, W, c)); }
      if (k === 'circle') T.push(fx.decal(G.CIRCLE, e.x + nx * q.o, e.z + nz * q.o, r, W, c, { own: e })); if (k === 'cone') T.push(fx.decal(G.CONE, e.x, e.z, r, W, c, { rot: a, p: w, own: e })); if (k !== 'lane') q.d = T[0];
      if (k === 'lane') { q.fan = e.elite && A.fan3 || A.fan; q.len = q.fan.map(f => g.world.reach(e.x, e.z, Math.cos(a + f), Math.sin(a + f), r, Math.max(.35, w), .3)); if (A.fly) { e.go = Math.max(.3, q.len[0] - e.r); if (q.len[0] < 2.6) return false; } q.fan.forEach((f, i) => T.push(fx.decal(G.LINE, e.x, e.z, Math.max(.3, q.len[i] / 2), W, c, { sz: w, rot: a + f, own: e }))); }
    }
    if (A.clip === 'ward') T.push(fx.decal(G.SIGIL, e.x, e.z, 1.5, W, e.K.cue));
    Object.assign(e, { state: 'wind', t: 0, cue: false, act: n, A, W, zone, ax: nx, az: nz, tele: T, hitP: false, landed: false, wait: 0, hop: 0 }); if (n === e.K.trick) e.trickT = rand(...A.wait || [6, 10]); this.clip(e, this.sw[e.kind].clips[A.clip] ? A.clip : 'attack'); e.rate = STRIKE / W; if (e.K.far) g.sound.play('gatherfoe', .1); g.sound.play('tele', .12); if (n === 'ward') this.riteT = g.t + rand(5, 7); if (n === 'discharge') g.sound.play('coil', .2); if (n === 'dive') g.sound.play('doves', .4); this.place(e); return true;
  }
  /** Warnings follow a foe that is pushed while it winds up; what is aimed at a spot stays there. */
  place(e) {
    const q = e.zone, T = e.tele; if (!T) return; T.forEach((d, i) => { d.a = Math.min(1, e.t * 7); d.t = Math.min(e.t, e.W * .985); d.dur = e.W * 1.02; if (!q) { d.x = e.x; d.z = e.z; } });
    if (!q || q.k === 'spot') return; if (q.k === 'lane') { q.x = e.x; q.z = e.z; q.fan.forEach((f, i) => { const h = T[i].sx; T[i].x = e.x + Math.cos(q.a + f) * h; T[i].z = e.z + Math.sin(q.a + f) * h; }); return; } T[0].x = e.x + e.ax * q.o; T[0].z = e.z + e.az * q.o;
  }
  /** The moment the wind-up turns into the blow. */
  loose(e) {
    const g = this.g, fx = g.fx, A = e.A, q = e.zone, { ax, az, x, z } = e; for (const d of e.tele || []) { if (d.row === undefined) d.dead = true; else d.fired = true; } e.tele = null; e.state = 'strike'; e.t = 0; e.rate = A.fly ? (A.to - STRIKE) / A.fly : (1 - STRIKE) / A.rec;
    if (A.fly) { e.air = true; g.sound.play('dash', .06); if (A.run) { this.clip(e, 'move'); e.rate = 1.15 * 3.2; g.sound.play('slam', .1); g.rig.shake(.16); } fx.puff(x, .08, z, .35 + e.r * .3, 0x5a4c50, 3, .4); return; }
    if (A.shot) { q.fan.forEach((f, i) => { const a = q.a + f, c = Math.cos(a), s = Math.sin(a), S0 = A.shot; g.spells.shoot({ ...S0, foe: true, c: new THREE.Color(S0.c), x: x + c * .7, z: z + s * .7, dx: c, dz: s, life: Math.max(.05, (q.len[i] - .7) / S0.sp), /* what the warning promised, no further */ dmg: e.dmg }); }); g.sound.play(A.say, .05); fx.sprite(S.STAR, x + ax * .6, e.h * .6, z + az * .6, .7, .16, A.shot.c, { i: .8 }); return; }
    const hit = A.zone && this.smite(e);
    if (e.act === 'chop') { e.kx += ax * 7; e.kz += az * 7; fx.sprite(S.SLASH, x + ax * .8, .7, z + az * .8, 1, .22, 0xff6a4a, { ax: ax * 1.2, az: az * 1.2, w: 1.2, i: .9 }); }
    if (e.act === 'slam') { const X = x + ax * 1.5, Z = z + az * 1.5; g.sound.play('slam'); g.rig.shake(.36); fx.wave(X, Z, 3.6, .5, 0xff8a4a, 1.3); fx.shards(X, .2, Z, 12, 0x5b5160, { speed: 6, up: 8, size: .16 }); fx.puff(X, .2, Z, .9, 0x5a4c50, 5, 1.2); g.breakUrns(X, Z, 2.7); }
    if (e.act === 'pound') { const X = x + ax * 1.3, Z = z + az * 1.3; if (hit) this.chill(1.6); g.sound.play('slam'); g.sound.play('freeze', .1); g.rig.shake(.36); fx.wave(X, Z, 3.7, .5, 0x7fd0f4, 1.3); fx.shards(X, .2, Z, 13, 0x9fd4f4, { speed: 6, up: 8, size: .15, glow: .3 }); fx.mist(X, Z, 1.8, 4, 0x6fa8c4); fx.decal(G.FROST, X, Z, 2.7, 2.4, ICE, { y: .016, p: rand(TAU) }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + rand(.6), h = rand(.6, 1.1); fx.crystal(X + Math.cos(a) * 1.7, Z + Math.sin(a) * 1.7, h, h * .2, rand(.6, .9), 0x36a9e8, Math.cos(a) * .9, Math.sin(a) * .7); } g.breakUrns(X, Z, 2.8); }
    if (e.act === 'discharge') { g.sound.play('thunder', .08); g.rig.shake(.32); fx.wave(x, z, 4, .36, 0x7fc4ff, 1.2); fx.light(x, 1.8, z, 0x7fc4ff, 34, .3); const y = 1.9 * e.size; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + rand(.5), r = rand(2.4, 3.3); fx.bolts.add({ x, y, z }, { x: x + Math.cos(a) * r, y: .06, z: z + Math.sin(a) * r }, { w: .15, dur: rand(.14, .24), fork: .6, wild: 1.3 }); fx.embers(x + Math.cos(a) * r, .1, z + Math.sin(a) * r, 3, 0xbfe8ff, { speed: 5, up: 5, g: 16, size: .026, life: .5, i: 3 }); } fx.decal(G.VOLT, x, z, 3.2, .6, VOLT, { a: .7 }); g.breakUrns(x, z, 3.2); }
    if (e.act === 'glyph') { const X = q.x, Z = q.z; g.sound.play('arcane'); g.sound.play('impact', .08); fx.wave(X, Z, 2.4, .4, 0xffb050, .8); fx.light(X, 1.2, Z, 0xffb860, 22, .3); fx.sprite(S.BEAM, X, 1.5, Z, 1, .3, 0xffc878, { ax: 0, ay: 1.7, az: 0, w: .8, i: .7 }); fx.embers(X, .2, Z, 16, 0xffdc9a, { speed: 3, up: 9, g: 9, size: .032, life: .8, i: 3 }); }
    if (e.act === 'ward') { for (const t of this.weak(e).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, 2)) { t.ward = e.elite ? 32 : 22; t.hp += t.ward; t.wardHp = t.hp; t.wardT = 6; t.wardC = e.K.cue; t.sq = .5; fx.bolt({ x, y: e.h * .8, z }, { x: t.x, y: t.h * .5, z: t.z }, e.K.cue, .5, .3); fx.wave(t.x, t.z, t.r + 1.1, .45, e.K.cue, 0); fx.sprite(S.STAR, t.x, t.h * .7, t.z, .9, .3, e.K.cue, { i: .8 }); } g.sound.play('merge', .1); }
  }
  /** One frame of a body thrown forward; true while it lasts. */
  fly(e, dt) {
    const g = this.g, fx = g.fx, P = g.player, A = e.A, t0 = e.t - dt; if (t0 < A.fly) {
      const s = Math.min(dt, A.fly - t0), v = e.go / A.fly, k = clamp(e.t / A.fly); e.x += e.ax * v * s; e.z += e.az * v * s; e.vx = e.ax * v; e.vz = e.az * v; if (A.arc) e.lift = A.arc * 4 * k * (1 - k); else if (!e.hitP && !P.dead && this.level(e) && Math.abs((P.x - e.x) * e.ax + (P.z - e.z) * e.az) < e.r * .4 + .5 && this.inside(e, P.x, P.z)) { e.hitP = P.hurt(e.dmg * (A.dmg || 1), e.ax, e.az); if (e.hitP && e.act === 'slide') this.chill(1.2); }
      if (e.act === 'slide') { fx.embers(e.x, .1, e.z, 1, 0xdaf8ff, { speed: 3, up: 3, size: .026, life: .6 }); if (Math.random() < dt * 14) fx.decal(G.FROST, e.x, e.z, .8, 1.6, ICE, { y: .016, p: rand(TAU) }); } else if (A.run && Math.random() < dt * 26) { fx.puff(e.x - e.ax * .5, .1, e.z - e.az * .5, .6, 0x5a4c50, 1, .4); g.breakUrns(e.x, e.z, 1.2); } else if (e.act === 'leap' || e.act === 'dive') fx.embers(e.x, .7 + e.lift, e.z, 1, e.act === 'leap' ? 0xff8a2a : 0x9fd0ff, { speed: .8, up: .8, g: 2, life: .5, size: .03 });
      return true;
    }
    if (e.landed) return false; e.landed = true; e.air = false; e.vx *= .25; e.vz *= .25; e.rate = (1 - A.to) / Math.max(.1, A.rec - A.fly); const wall = e.zone.k === 'lane' && e.zone.len[0] < e.zone.r - .3;
    if (A.arc) { e.lift = 0; e.sq = -.7; e.sqv = 0; this.smite(e); g.sound.play('impact', .06); fx.puff(e.x, .08, e.z, .4, 0x5a4c50, 3, .5); g.world.jolt(e.x, e.z, .9, .6); }
    if (e.act === 'pounce') { fx.wave(e.x, e.z, 1.7, .3, 0xff8a5a, .6); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + rand(1); fx.sprite(S.SMOKE, e.x + Math.cos(a) * .5, .3, e.z + Math.sin(a) * .5, .4, rand(.6, .9), 0x5c3a4c, { vx: Math.cos(a) * 1.5, vz: Math.sin(a) * 1.5, vy: .5, a: .7 }); } }
    if (e.act === 'leap') { fx.wave(e.x, e.z, 1.6, .3, 0xff7a2a, .6); fx.embers(e.x, .2, e.z, 9, 0xff9a3a, { speed: 4, up: 4, size: .03, life: .6 }); this.scorch(e.x, e.z, .85, 1.7, e.dmg * .4); }
    if (e.act === 'slide') { fx.shards(e.x, .1, e.z, 5, 0xbdf2ff, { speed: 3, up: 3, size: .06, glow: .4, life: .8 }); g.sound.play('frost', .1); }
    if (e.act === 'dive') fx.puff(e.x, .3, e.z, .4, 0x2b3145, 3, .4);
    if (A.run) { this.clip(e, 'idle'); e.rate = 1; if (wall && !e.hitP) { g.sound.play('slam'); g.rig.shake(.3); fx.shards(e.x + e.ax, .8, e.z + e.az, 10, 0x5b5160, { speed: 5, up: 7, size: .13 }); g.hud.callout(e.x, e.h + .6, e.z, 'DAZED', '#ffe9b0', 'small'); e.state = 'stun'; e.t = 1.3; e.sq = -.9; e.cd = rand(1.4, 2.2); this.clip(e, 'hurt'); e.rate = .5; } }
    return false;
  }
  /** Burning paw prints: they smoulder a moment before they bite. */
  scorch(x, z, r, dur, dmg) { if (this.pools.length > 9) this.pools.shift(); const fx = this.g.fx; this.pools.push({ x, z, r, t: -.4, dur, dmg, fy: this.g.player.fy || 0 }); fx.decal(G.FIRE, x, z, r * 1.25, dur + .7, 0xff7a2a, { a: .5 }); fx.decal(G.CIRCLE, x, z, r, .4, HOT, { a: .7, sky: true }); }
  ground(dt, P) {
    if (this.numb > 0) { this.numb -= dt; if (P.dashT <= 0 && !P.dead) { P.x -= P.vx * dt * .28; P.z -= P.vz * dt * .28; } if (Math.random() < dt * 14) this.g.fx.embers(P.x + rand(-.3, .3), rand(.2, 1.2), P.z + rand(-.3, .3), 1, 0xbfefff, { speed: .5, up: .6, g: 2, life: .6, size: .024 }); }
    if (!this.pools.length) return; for (const q of this.pools) { q.t += dt; if (q.t > 0 && Math.random() < dt * 9) { const a = rand(TAU), k = rand(q.r * .8); this.g.fx.blaze.add(q.x + Math.cos(a) * k, q.z + Math.sin(a) * k, rand(.2, .4), .2, rand(.4, .6)); } if (q.t > 0 && !P.dead && P.dashT <= 0 && Math.abs(q.fy - (P.fy || 0)) < 1.6 && Math.hypot(P.x - q.x, P.z - q.z) < q.r && P.hurt(q.dmg, 0, 0)) q.t = q.dur; } if (this.pools.some(q => q.t >= q.dur)) this.pools = this.pools.filter(q => q.t < q.dur);
  }
  chill(d) { const g = this.g, P = g.player; if (P.dead) return; this.numb = Math.max(this.numb, d); g.sound.play('freeze', .2); g.fx.decal(G.FROST, P.x, P.z, 1.2, 1.4, ICE, { y: .016, p: rand(TAU) }); }
  /** Borrowed life goes first, and what is left of it goes when the rite wears off. */
  hold(e, dt) { e.ward = Math.max(0, e.ward - Math.max(0, e.wardHp - e.hp)); e.wardT -= dt; const out = e.ward > 0 && e.wardT <= 0; if (out) { e.hp = Math.max(1, e.hp - e.ward); e.ward = 0; } e.wardHp = e.hp; if (e.ward <= 0 && !out && !e.dead) { this.g.sound.play('aegisbreak', .1); this.g.fx.embers(e.x, e.h * .6, e.z, 10, e.wardC, { speed: 5, up: 4, size: .03, life: .6 }); } }
  /** Too close for comfort: it folds itself up and opens again a few steps off. */
  blink(e) {
    const g = this.g, fx = g.fx, P = g.player, a0 = Math.atan2(e.z - P.z, e.x - P.x); for (let i = 0; i < 7; i++) { const a = a0 + rand(-1.3, 1.3), q = 6.3, c = Math.cos(a), s = Math.sin(a); if (g.world.reach(P.x, P.z, c, s, q + .6, .4, .3) < q + .5) continue; fx.sprite(S.IMPLODE, e.x, e.h * .55, e.z, .8, .3, 0xd8a0ff); e.x = P.x + c * q; e.z = P.z + s * q; g.world.resolve(e, e.r); fx.sprite(S.STAR, e.x, e.h * .55, e.z, 1.1, .28, 0xf0c0ff, { i: .8 }); fx.wave(e.x, e.z, 1.3, .3, 0xb070ff, 0); e.sq = .9; e.sqv = 0; e.vx = e.vz = 0; e.cd = Math.max(e.cd, .55); g.sound.play('blink', .1); return true; } return false;
  }
  /* ---------- one mind ---------- */
  think(e, dt, nx, nz, d, attackers) {
    const g = this.g, K = e.K, P = g.player, fx = g.fx; e.t += dt; e.cd -= dt; e.trickT -= dt; e.blinkT -= dt; e.back = Math.max(0, e.back - dt);
    if (e.state === 'spawn') { // out of the soil, up through rubble, or down from the dark between the branches
      const k = clamp(e.t / .75), h = K.h * K.scale; e.pres = clamp(k * (K.born === 'sink' ? 1 : 2.4)); e.lift = K.born === 'sink' ? 2.4 * (1 - k) ** 2 : K.born === 'heave' ? -h * (1 - k) ** 2 : -h * (1 - Math.min(1, k * 1.5)) ** 2 + Math.sin(clamp((k - .35) / .65) * Math.PI) * .3; if (k >= 1) { e.pres = 1; e.lift = 0; e.state = 'chase'; e.solid = true; e.sq = -.5; if (K.heavy && !e.sleep) { g.rig.shake(.08); fx.puff(e.x, .1, e.z, .6, 0x4a4048, 3, .7); } } e.wy = Math.atan2(nx, nz); return; }
    if (e.state === 'stun') { e.vx = e.vz = 0; e.t -= 2 * dt; if (e.t <= 0) { e.state = 'chase'; e.rate = 1; this.clip(e, 'idle'); } return; }
    if (e.state === 'chase') {
      const calm = e.roam && g.roam.tame(e, dt, d), open = attackers < 3 + g.wave / 4, ready = e.cd < .45 && open; let mx, mz, want; if (calm) { [mx, mz, want] = calm; if (K.still) want = 0; e.wy = !want && d < 13 && !K.still ? Math.atan2(nx, nz) : e.wy ?? e.yaw; } else { e.wy = Math.atan2(nx, nz); [mx, mz, want] = this.plan.steer(e, nx, nz, d, ready); if (Math.random() < dt * .3) e.side *= -1; }
      if (K.blink && !calm && !e.via && d < 3.1 && e.blinkT <= 0 && !P.dead) e.blinkT = this.blink(e) ? rand(4.5, 6.5) : .6;
      if (P.dead && !calm) want = 0; if (e.via && !calm) { mx = nx; mz = nz; want = 1; } for (const c of g.world.near(e.x, e.z)) { if (c.wall) continue; const ax = c.x - e.x, az = c.z - e.z, l = Math.hypot(ax, az) || 1; if (l < c.r + e.r + 1 && ax * mx + az * mz > 0) { const s = ax * mz - az * mx > 0 ? 1 : -1; mx -= az / l * s; mz += ax / l * s; } } // steer around scenery
      if (!e.via && want > .5) { // whoever walks and gets nowhere tries the other way round for a moment
        const q = e.stuck ||= { x: e.x, z: e.z, t: 0, s: e.side, d: 0 }; if ((q.t += dt) > .5) { if (q.d <= 0 && Math.hypot(e.x - q.x, e.z - q.z) < .22) { q.d = rand(.5, 1); q.s = -q.s; } q.x = e.x; q.z = e.z; q.t = 0; } if (q.d > 0) { q.d -= dt; const x = mx; mx = mx * .15 + mz * q.s; mz = mz * .15 - x * q.s; }
      } else if (e.stuck) e.stuck.t = 0, e.stuck.x = e.x, e.stuck.z = e.z;
      const l = Math.hypot(mx, mz) || 1; { const k = 1 - Math.exp(-(K.heavy ? 5 : K.stride ? 9 : 5) * dt); e.vx = (e.vx || 0) + (mx / l * e.sp * want - (e.vx || 0)) * k; e.vz = (e.vz || 0) + (mz / l * e.sp * want - (e.vz || 0)) * k; e.x += e.vx * dt; e.z += e.vz * dt; } if (calm) { if (want) e.wy = Math.atan2(mx, mz); } else if (want && !K.far) { const w = K.orbit && !ready ? .15 : .6; e.wy = Math.atan2(mx / l + nx * w, mz / l + nz * w); }
      const sv = Math.hypot(e.vx, e.vz), go = sv > (e.clip === 'move' ? .3 : .55); if (e.blend >= 1 || (e.clip !== 'move' && e.clip !== 'idle')) this.clip(e, go ? 'move' : 'idle', false); e.rate = e.clip !== 'move' ? 1 : K.stride ? clamp(sv * this.sw[e.kind].clips.move.dur / (K.stride * e.size), .3, 2.6) : .7 + .3 * sv / K.sp; // one turn of the walk covers one stride of ground
      if (!calm && !P.dead && e.cd <= 0) { e.wait += dt; const n = open && g.state === 'play' && !e.via && this.level(e) && this.choose(e, d); if (n) e.lost = !this.seen(e); if (n && !e.lost && this.plan.may(e) && !this.begin(e, n, nx, nz, d)) { e.cd = .4; e.trickT = Math.max(e.trickT, 1); } } return;
    }
    { const f = Math.exp(-9 * dt); if (!e.air) { e.x += (e.vx || 0) * dt; e.z += (e.vz || 0) * dt; e.vx = (e.vx || 0) * f; e.vz = (e.vz || 0) * f; } } // the last step is still in the body when the arm goes back
    if (e.state === 'wind') {
      const left = e.W - e.t, big = K.heavy, y = e.h * (K.far ? .95 : .7); if (left < .2 && !e.cue) { e.cue = true; g.sound.play('cue', .06); for (const t of e.tele || []) t.c = [1.6, 1.05, .6]; fx.sprite(S.STAR, e.x + e.ax * .3, e.h * (K.far ? 1.02 : .8), e.z + e.az * .3 + .1, big ? 1 : .62, .2, K.cue, { i: 1.3 }); }
      if (Math.random() < dt * 34) { const a = rand(TAU), q = rand(.5, 1) * (big ? 1.5 : .9); fx.embers(e.x + e.ax * .3 + Math.cos(a) * q, y + rand(-.3, .5), e.z + e.az * .3 + Math.sin(a) * q, 1, K.cue, { dir: a + Math.PI, cone: .1, speed: q * 4.5, up: .2, g: 0, life: .22, size: .026, drag: 1, i: 3 }); }
      if (e.act === 'discharge' && Math.random() < dt * (5 + 16 * e.t / e.W)) { const a = rand(TAU), r = rand(.5, 1); fx.bolts.add({ x: e.x, y: 1.9 * e.size, z: e.z }, { x: e.x + Math.cos(a) * r, y: rand(.5, 1.4), z: e.z + Math.sin(a) * r }, { w: .07, dur: .1, fork: .3, wild: 1.5 }); }
      if (e.act === 'charge' && Math.random() < dt * 8) fx.puff(e.x - e.ax * .6, .08, e.z - e.az * .6, .35, 0x5a4c50, 1, .3); this.place(e); if (e.t >= e.W) this.loose(e); return;
    }
    if (e.state === 'strike') { if (e.A.fly && this.fly(e, dt)) return; if (e.state === 'strike' && e.t > e.A.rec) { e.state = 'chase'; e.zone = null; e.cd = rand(...K.cd); e.back = .55; this.clip(e, 'idle'); } }
  }
  draw() {
    const g = this.g; for (const k in this.sw) this.sw[k].begin();
    for (const e of this.list) { if (e.boss) continue; const rise = g.world.floor(e.x, e.z, e); if (rise > 1.7 && g.world.houses.now) { e.stand = rise; continue; } const w = this.sw[e.kind], q = e.sq * .18 + (e.state === 'spawn' ? Math.sin(clamp(e.t / .75) * Math.PI * 1.5) * -.2 : 0), jolt = e.st.jolt > 0 || e.dead && e.fall === 'lightning' ? .055 : 0, sh = jolt ? rand(-jolt, jolt) : e.state === 'wind' ? Math.sin(g.t * 60) * .015 : 0, sk = e.shrink ?? 1; const y = .006 + (e.lift || 0) + (e.stand = Math.abs((e.stand ?? rise) - rise) > 2 ? rise : damp(e.stand ?? rise, rise, 20, .016)) + e.h * .5 * (1 - sk); w.push(e.x + sh, y, e.z + (jolt ? rand(-jolt, jolt) : 0), e.size * sk, this.at(e), e.prev, 1 - e.blend * e.blend * (3 - 2 * e.blend), e.yaw, e.flash > .01 ? e.flash + 2 * (e.tint || 0) : 0, e.st.freeze > 0 ? 1 : e.st.chill > 0 ? .36 : e.tone ? e.tone[0] : 0, statusOf(e) || (e.tone && !e.dead ? e.tone[1] : 0), clamp(e.pres), 1 - q, 1 + q, e.state === 'wind' ? .35 + e.t / e.W * 1.05 + (e.cue ? .35 : 0) : e.elite ? 1 : 0, e.roll || 0, e.pitch || 0); this.adorn(e, y); if (!e.dead && Math.abs(e.stand) < .8) g.shadows.push({ x: e.x, z: e.z, r: e.r * 2 * e.pres }); }
    const T = this.sw.toad; if (g.state !== 'play' || Math.hypot(g.player.x - CAMP.x, g.player.z - CAMP.z) < 60) T.push(CAMP.x - .25, 0, CAMP.z - 2.05, 1.22, T.row('idle', g.t), 0, 0, this.ty = damp(this.ty ?? .2, clamp(Math.atan2(g.player.x - CAMP.x + .25, g.player.z - CAMP.z + 2.05), -.9, .9), 3, .016), 0, 0, 0, 1, 1, 1, 0); g.shadows.push({ x: CAMP.x - .25, z: CAMP.z - 2, r: 1.25 }); for (const p of g.spells.proj) if (p.prop && !p.dead) this.sw.bits.push(p.x, p.y, p.z, 1.35, this.sw.bits.row(p.prop, 0), 0, 0, p.t * 19, 0, 0, 0, 1, 1, 1, 0); for (const k in this.sw) this.sw[k].end();
  }
  /** What floats about them: a broken crown over the strong, loose leaves round the warded. */
  adorn(e, y) {
    if (e.dead || e.pres < 1) return; const t = this.g.t, B = this.sw.bits, k = e.captain ? 1.7 : 1.1; if (e.elite) B.push(e.x, y + e.K.top * e.size + .16 + Math.sin(t * 2.2 + e.size * 90) * .05, e.z, k * (e.K.heavy ? 1.25 : 1), B.row('crown', 0), 0, 0, t * .7, 0, 0, 0, 1, 1, 1, 0, 0, .08);
    if (e.ward > 0) { const q = clamp(Math.min(e.wardT * 3, (6 - e.wardT) * 4)); B.push(e.x, y + e.h * .55, e.z, (e.r + .45) * (.6 + .4 * q), B.row('leaves', 0), 0, 0, -t * 2.6, 0, 0, 4.7, 1, 1, 1 / (e.r + .45) + .3, 0); }
  }
}

export class Waves {
  constructor(game) { this.g = game; this.queue = []; this.t = 0; }
  start(n) {
    this.queue = []; this.t = 1.2; const add = (k, c, o) => { for (let i = 0; i < c; i++) this.queue.push([k, o]); }, l = n - 1; this.bossWave = n % 5 === 0;
    if (this.bossWave) { this.g.enemies.boss.spawn(n); this.total = 1; return; }
    add('capling', Math.min(26, 5 + Math.round(l * 2.1))); if (n >= 2) add('acolyte', Math.min(9, 1 + Math.floor(l * .8))); if (n >= 3) add('mossback', Math.min(6, Math.floor((n - 1) / 2))); if (n >= 4) add(pick(['capling', 'acolyte']), 1 + (n >> 2), { elite: true }); if (n >= 6) this.guests(Math.min(5, 1 + (n - 6 >> 1))); this.queue.sort(() => Math.random() - .5); this.total = this.queue.length;
  }
  /** From the sixth night the far countries send a few of their own; each takes the place of forest folk of the same weight. */
  guests(c) {
    const by = like => Object.keys(KIND).filter(k => KIND[k].like === like), Q = this.queue; for (const like of ['capling', 'acolyte', 'mossback', 'capling', 'acolyte'].slice(0, c)) { const i = Q.findIndex(q => q[0] === like); if (i < 0) continue; Q[i] = [pick(by(like)), Q[i][1]]; if (like === 'capling') { const j = Q.findIndex(q => q[0] === 'capling' && !q[1]); if (j >= 0) Q.splice(j, 1); } }
  }
  get left() { return this.queue.length + this.g.enemies.alive; }
  update(dt) {
    const g = this.g; if ((this.t -= dt) > 0) return false; const cap = Math.min(16, 6 + g.wave);
    if (this.queue.length && g.enemies.alive < cap) { const n = Math.min(this.queue.length, cap - g.enemies.alive, 2 + (g.wave >> 1), 5); for (let i = 0; i < n; i++) { const [k, o] = this.queue.pop(); let x, z, tries = 0; do { const a = rand(TAU), r = rand(6, 15); x = Math.cos(a) * r; z = Math.sin(a) * r; } while (Math.hypot(x - g.player.x, z - g.player.z) < 5 && tries++ < 9); g.enemies.spawn(k, x, z, g.wave - 1, o); } this.t = rand(1.1, 2); }
    return !this.left;
  }
}
