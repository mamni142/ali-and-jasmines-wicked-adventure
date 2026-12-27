// Enemy brains, swarm animation state, waves and the lamp-keeper NPC.
import { part } from '../engine/physics.js';
import * as THREE from 'three/webgpu';
import { Swarm } from '../characters/rigAnimator.js';
import { buildCapling, CAPLING, buildAcolyte, ACOLYTE, buildMossback, MOSSBACK, buildToad, TOAD } from '../characters/creatures.js';
import { Boss } from './boss.js';
import { Guardians } from './guardians.js';
import { EL } from './spells.js';
import { G, S } from '../engine/vfx.js';
import { CAMP, WORLD } from '../world/environment.js';
import { rand, clamp, TAU, damp, angDiff, pick } from '../engine/util.js';
import { Tactics } from './tactics.js';

const KIND = {
  capling: { hp: 34, r: .42, h: 1.1, mass: 1, sp: 3.7, dmg: 9, range: 1.75, wind: .62, rec: .5, poise: 1.4, cd: [1.1, 2], scale: 1.2, score: 10 },
  acolyte: { hp: 46, r: .42, h: 1.7, mass: 1.15, sp: 2.7, dmg: 11, range: 9, wind: .85, rec: .6, poise: 2, cd: [2, 3.2], scale: 1.2, score: 18 },
  mossback: { hp: 170, r: .85, h: 2.1, mass: 3.4, sp: 1.9, dmg: 22, range: 2.9, wind: 1.05, rec: .95, poise: 9, cd: [1.6, 2.6], scale: 1.22, score: 40 }
};
const FALL = { fire: .55, lightning: .18, frost: .02, arcane: .36 };
/** One number for the skin shader: burning 0..1, electrified 2..3, marked by gravity 4..5. */
export const statusOf = e => { const s = e.st; return e.dead ? (e.fall === 'fire' ? 1 : e.fall === 'lightning' ? 3 : e.fall === 'arcane' ? 5 : 0) : s.jolt > 0 ? 3 : s.burn > 0 ? 1 : s.shock > 0 ? 2.3 : s.arcane > 0 ? 4.7 : 0; };
const STRIKE = .62, HOT = 0xff4326;
export class Enemies {
  constructor(game) {
    this.g = game; this.list = []; const sc = game.scene, mk = (a, c, cap, glow) => new Swarm(a(), sc, c, cap, { glow });
    this.sw = { capling: mk(buildCapling, CAPLING, 48, 0xffc04a), acolyte: mk(buildAcolyte, ACOLYTE, 20, 0x59dcff), mossback: mk(buildMossback, MOSSBACK, 12, 0xffa030), toad: mk(buildToad, TOAD, 1, 0xffb050) }; this.boss = new Boss(game, this); this.guard = new Guardians(game, this); this.plan = new Tactics(game, this);
  }
  spawn(kind, x, z, lvl = 0, o = {}) {
    const K = KIND[kind]; const e = { kind, K, x, z, r: K.r, h: K.h, mass: K.mass, hp: K.hp * (1 + lvl * .16), sp: K.sp * rand(.9, 1.1) * (1 + Math.min(.3, lvl * .02)), dmg: K.dmg * (1 + lvl * .07), poise: K.poise, kx: 0, kz: 0, flash: 0, reactCd: 0, yaw: Math.atan2(this.g.player.x - x, this.g.player.z - z), st: { burn: 0, shock: 0, chill: 0, freeze: 0, arcane: 0 }, state: 'spawn', t: 0, cd: rand(.5, 1.6), pres: 0, clip: 'idle', ct: rand(2), prev: 0, blend: 1, solid: false, size: K.scale * rand(.94, 1.07), side: Math.random() < .5 ? -1 : 1, sq: 0, ...o };
    if (o.elite) { e.hp *= 2.1; e.size *= 1.24; e.r *= 1.2; e.poise *= 1.8; e.dmg *= 1.25; } e.max = e.hp; this.g.world.resolve(e, e.r); this.list.push(e); this.g.fx.decal(G.SIGIL, e.x, e.z, 1.1 + e.r, 1, 0xb0406a); return e;
  }
  clip(e, c, reset = true) { if (e.clip === c && !reset) return; e.prev = this.sw[e.kind].row(e.clip, e.ct); e.clip = c; e.ct = 0; e.blend = 0; }
  /** Whatever it was drawing on the ground or gathering in its hands goes with it. */
  strip(e) { this.interrupt(e); if (e.ring) { e.ring.dead = true; e.ring = null; } this.g.spells.free(e); }
  interrupt(e) { if (e.tele) { e.tele.dead = true; e.tele = null; } if (e.boss) return; if (e.state === 'wind' || e.state === 'strike') { e.state = 'chase'; e.cd = rand(.6, 1.2); this.clip(e, 'idle'); } }
  stagger(e, d) { if (e.boss) return (e.brain || this.boss).stagger(); if (e.state === 'wind' && !e.dead && e.hp > 0) { const g = this.g; if (g.t > (this.saidT || 0)) { this.saidT = g.t + .3; g.hud.callout(e.x, e.h + .5, e.z, 'INTERRUPTED', '#ffe9b0', 'small'); } g.sound.play('splinter', .08); g.fx.sprite(S.STAR, e.x, e.h * .9, e.z, .9, .2, 0xffe0a0, { i: .8 }); d = Math.max(d, .6); e.cd = rand(1, 1.8); } this.interrupt(e); e.poise = e.K.poise; e.state = 'stun'; e.t = d; e.sq = -.6; this.clip(e, 'hurt'); }
  kill(e, el, o = {}) {
    if (e.dead) return; e.dead = true; e.solid = false; e.t = 0; this.interrupt(e); this.g.spells.free(e); const g = this.g, c = EL[el].c; g.kills++; g.score += e.K?.score || 500; g.sound.play('kill', .05); g.drops.from(e); g.talents.slain(e); if (e.boss) { (e.brain || this.boss).die(); return; } if (o.big) g.stop(.035); if (e.ring) e.ring.dead = true;
    const fx = g.fx, { x, z, h } = e, fall = e.fall = e.st.freeze > 0 ? 'frost' : FALL[el] ? el : 'arcane'; e.yaw0 = e.yaw; if (e.kind === 'mossback' && fall !== 'arcane') fx.shards(x, .6, z, 10, 0x66647a, { speed: 6, up: 8, size: .2 });
    if (fall === 'frost') { e.pres = 0; g.sound.play('shatter', .08); for (let i = 0; i < 18; i++) fx.shards(x + rand(-.5, .5) * e.r, h * rand(.1, .95), z + rand(-.4, .4) * e.r, 1, i % 4 ? 0x1f7cc4 : 0x8fd8f4, { speed: rand(3, 8), up: rand(3, 8), size: rand(.07, .16) * (e.kind === 'mossback' ? 1.3 : 1), glow: .45, life: 1.9 }); fx.embers(x, h * .5, z, 14, 0xdaf8ff, { speed: 8, up: 5, size: .026, life: .8 }); fx.mist(x, z, .5, 5, 0x7fc4d8); fx.decal(G.FROST, x, z, e.r * 2.6, 2.6, EL.frost.c, { y: .016, p: rand(TAU) }); fx.light(x, 1, z, 0x4fc4ff, 16, .25); }
    else if (fall === 'fire') { e.kx *= 1.2; e.kz *= 1.2; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; fx.blaze.add(x + Math.cos(a) * e.r * .7, z + Math.sin(a) * e.r * .6, h * rand(.55, .95), e.r * .42, rand(.45, .65), { vx: e.kx * .5, vz: e.kz * .5, drag: 6, delay: i * .04 }); } fx.light(x, 1, z, 0xff7b20, 18, .5); }
    else if (fall === 'lightning') { e.kx = e.kz = 0; g.sound.play('lightning', .1); for (let i = 0; i < 3; i++) fx.bolts.add({ x: x + rand(-.4, .4), y: .06, z: z + rand(-.3, .3) }, { x: x + rand(-.3, .3), y: h + rand(.2, .7), z }, { w: .16, dur: .18, fork: .8, wild: 1.4 }); }
    else { e.kx = e.kz = 0; fx.sprite(S.GLOW, x, h * .5, z, e.r * 1.5, .36, EL.arcane.c, { i: .35 }); }
    { const p = g.stats.pass; if (p.moth) g.addCharge(6); if (p.lamp && Math.random() < .2) g.player.heal(12); if (p.pyre && (e.st.burn > 0 || el === 'fire')) g.after(.09, () => g.spells.blast(x, z, 2.1, 18, 'fire')); }
    if (g.stats.killHeal) g.player.heal(g.stats.killHeal); if (Math.random() < (e.kind === 'mossback' ? .7 : .1)) g.drop(e.x, e.z);
  }
  /** The dead keep their body for a moment; each element ends it in its own way. */
  fade(e, dt) {
    const g = this.g, fx = g.fx, T = FALL[e.fall], k = Math.min(1, (e.t += dt) / T), { x, z, h } = e;
    if (e.fall === 'fire') { e.pres = Math.min(.99, 1 - k); const y = h * k; if (Math.random() < dt * 70) fx.embers(x + rand(-.7, .7) * e.r, y, z + rand(-.5, .5) * e.r, 1, Math.random() < .5 ? 0xffc060 : 0xff5a10, { speed: .8, up: rand(1.5, 4), g: -1.5, life: rand(.6, 1.3), size: .03, drag: .9 }); if (Math.random() < dt * 45) fx.sprite(S.SMOKE, x + rand(-.6, .6) * e.r, y + rand(.2), z + rand(-.4, .4) * e.r, rand(.05, .12), rand(.7, 1.4), 0x0b0808, { vx: rand(-.5, .5), vy: rand(.9, 2.2), vz: rand(-.3, .3), a: 1 }); }
    if (e.fall === 'lightning') { e.pres = 1; e.lift = .4 * Math.sin(k * 1.57); e.flash = Math.sin(e.t * 190) > 0 ? 1 : 0; }
    if (e.fall === 'arcane') { e.pres = 1; e.shrink = Math.max(.01, 1 - k * k * k); e.yaw = e.yaw0 + k * k * 15; }
    if (k < 1) return; e.gone = true;
    if (e.fall === 'lightning') { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + rand(.6), q = rand(.9, 1.8); fx.bolts.add({ x, y: h * .55, z }, { x: x + Math.cos(a) * q, y: Math.max(.06, h * .55 + rand(-1, .9)), z: z + Math.sin(a) * q * .8 }, { w: .15, dur: rand(.12, .22), fork: .7, wild: 1.5 }); } fx.sprite(S.GLOW, x, h * .5, z, e.r * 1.5, .1, 0x5fb8ff, { i: .8 }); fx.light(x, 1, z, 0x7fd4ff, 16, .18); fx.embers(x, h * .5, z, 24, 0xe4fbff, { speed: 13, up: 8, g: 22, e: .55, size: .03, life: .8, drag: .7, i: 3 }); fx.puff(x, h * .4, z, .55, 0x2a2f52, 3, .25); }
    if (e.fall === 'arcane') { fx.sprite(S.IMPLODE, x, h * .5, z, .5 + e.r * .3, .4, EL.arcane.c); fx.wave(x, z, 1.3 + e.r, .34, EL.arcane.c, .5); fx.light(x, 1, z, 0xc070ff, 14, .25); g.after(.15, () => fx.embers(x, h * .5, z, 20, 0xe6b0ff, { speed: 8, up: 4, g: 6, size: .032, life: .7, i: 3 })); }
  }
  clear() { for (const e of this.list) this.strip(e); this.list.length = 0; this.boss.hide(); this.guard.hide(); }
  get alive() { return this.list.reduce((n, e) => n + !e.dead, 0); }

  update(dt) {
    const g = this.g, P = g.player; this.guard.arena.update(dt); this.plan.deal(dt); let attackers = 0; for (const e of this.list) if (e.state === 'wind') attackers++;
    for (const e of this.list) {
      e.flash = damp(e.flash, 0, 13, dt); e.reactCd -= dt; { const h = Math.min(dt, .03); e.sqv = (e.sqv || 0) + (-e.sq * 520 - (e.sqv || 0) * 19) * h; e.sq = clamp(e.sq + e.sqv * h, -1.2, 1.2); } const s = e.st; if (s.jolt > 0) s.jolt -= dt; if (e.ring) { e.ring.x = e.x; e.ring.z = e.z; e.ring.y = e.h * .5 + Math.sin(g.t * 3) * .08; } for (const k of ['shock', 'chill', 'arcane']) s[k] = Math.max(0, s[k] - dt);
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
      if (!frozen) { e.ct += D * (e.rate || 1); } e.blend = Math.min(1, e.blend + dt / (e.state === 'stun' ? .07 : .15)); { const w = e.state === 'wind' || e.state === 'strike' ? Math.atan2(e.ax, e.az) : e.wy ?? e.yaw; if (!frozen && !e.dead && e.state !== 'stun') { const y0 = e.yaw; e.yaw += angDiff(e.yaw, w) * (1 - Math.exp(-(e.kind === 'mossback' ? 5 : 9) * dt)); e.yv = damp(e.yv || 0, angDiff(y0, e.yaw) / (dt || 1), 10, dt); } const vf = (e.vx || 0) * Math.sin(e.yaw) + (e.vz || 0) * Math.cos(e.yaw), ac = (vf - (e.vf || 0)) / (dt || 1); e.vf = vf; e.roll = damp(e.roll || 0, clamp(-(e.yv || 0) * .05 * Math.min(1, Math.abs(vf) / 2), -.2, .2), 8, dt); e.pitch = damp(e.pitch || 0, clamp(vf * .018 + ac * .012, -.18, .2), 9, dt); } if (!e.dead) g.world.resolve(e, e.r * .85);
    }
    const fx0 = g.fx, L = this.list, me = g.player, W = g.world, body = !me.dead && me.dashT <= 0; this.firm = body ? Math.min(1, (this.firm || 0) + dt * 5) : 0; // a dash slips between them; afterwards they are eased apart
    for (let i = 0; i < L.length; i++) { const a = L[i]; if (a.dead || !a.solid) continue; let moved = false; for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (!b.dead && b.solid && Math.abs((a.fy || 0) - (b.fy || 0)) < 1.6 && part(a, b, a.mass, b.mass, .1, .5)) { this.plan.knock(a, b); this.plan.knock(b, a); moved = true; b.moved = true; } } if (body && Math.abs((a.fy || 0) - (me.fy || 0)) < 1.6 && part(me, a, a.st.freeze > 0 ? 1.2 : 2.6, a.mass, .06, (1 - Math.exp(-26 * dt)) * this.firm)) { moved = true; me.touch(a); } if (a.hitV > 3.2) { a.sqv = (a.sqv || 0) - Math.min(9, a.hitV); fx0.puff(a.x, .05, a.z, .3, 0x6b6472, 2, .25); W.jolt(a.x, a.z, a.r + .2, .7); } a.hitV = 0; if (moved || a.moved) { a.moved = false; W.resolve(a, a.boss ? 1 : a.r); } }
    if (body) W.resolve(me, me.r);
    this.list = this.list.filter(e => !e.gone); this.draw();
  }
  think(e, dt, nx, nz, d, attackers) {
    const g = this.g, K = e.K, P = g.player, fx = g.fx; e.t += dt; e.cd -= dt;
    if (e.state === 'spawn') { e.pres = clamp(e.t / .75); if (e.pres >= 1) { e.state = 'chase'; e.solid = true; } e.wy = Math.atan2(nx, nz); return; }
    if (e.state === 'stun') { e.t -= 2 * dt; if (e.t <= 0) { e.state = 'chase'; this.clip(e, 'idle'); } return; }
    if (e.state === 'chase') {
      const calm = e.roam && g.roam.tame(e, dt, d); e.wy = calm ? e.wy ?? e.yaw : Math.atan2(nx, nz); let mx = nx, mz = nz, want = 1; const ranged = e.kind === 'acolyte';
      if (calm) [mx, mz, want] = calm; else { [mx, mz, want] = this.plan.steer(e, nx, nz, d, e.cd < .45 && attackers < 3 + g.wave / 4); if (Math.random() < dt * .3) e.side *= -1; }
      if (P.dead && !calm) want = 0; if (e.via && !calm) { mx = nx; mz = nz; want = 1; } for (const c of g.world.near(e.x, e.z)) { if (c.wall) continue; const ax = c.x - e.x, az = c.z - e.z, l = Math.hypot(ax, az); if (l < c.r + e.r + 1 && ax * mx + az * mz > 0) { const s = ax * mz - az * mx > 0 ? 1 : -1; mx -= az / l * s; mz += ax / l * s; } } // steer around scenery
      const l = Math.hypot(mx, mz) || 1; { const k = 1 - Math.exp(-(e.kind === 'mossback' ? 6 : 11) * dt); e.vx = (e.vx || 0) + (mx / l * e.sp * want - (e.vx || 0)) * k; e.vz = (e.vz || 0) + (mz / l * e.sp * want - (e.vz || 0)) * k; e.x += e.vx * dt; e.z += e.vz * dt; } if (calm) { if (want) e.wy = Math.atan2(mx, mz); } else if (want && !ranged) e.wy = Math.atan2(mx / l + nx * .6, mz / l + nz * .6); const sv = Math.hypot(e.vx, e.vz), go = sv > (e.clip === 'move' ? .35 : .7); if (e.blend >= 1 || (e.clip !== 'move' && e.clip !== 'idle')) this.clip(e, go ? 'move' : 'idle', false); e.rate = e.clip === 'move' ? .4 + .75 * sv / K.sp : 1; // steps follow the real speed
      if (!calm && !P.dead && e.cd <= 0 && d < K.range && attackers < 3 + g.wave / 4 && g.state === 'play' && this.plan.may()) {
        e.state = 'wind'; e.t = 0; e.cue = false; if (e.kind === 'acolyte') g.sound.play('gatherfoe', .1); e.ax = nx; e.az = nz; this.clip(e, 'attack'); e.rate = STRIKE / K.wind; g.sound.play('tele', .12);
        if (e.kind === 'capling') e.tele = fx.decal(G.CONE, e.x, e.z, 2.35, K.wind, HOT, { rot: Math.atan2(nz, nx), p: .62 }); if (e.kind === 'acolyte') { const far = g.world.reach(e.x, e.z, nx, nz, 9, .35, .3), h = Math.max(.3, (far - .2) / 2); e.teleAt = .2 + h; e.tele = fx.decal(G.LINE, e.x + nx * e.teleAt, e.z + nz * e.teleAt, h, K.wind, 0xb04dff, { sz: .3, rot: Math.atan2(nz, nx), p: far < 9 ? 1 : 0 }); } if (e.kind === 'mossback') e.tele = fx.decal(G.CIRCLE, e.x + nx * 1.5, e.z + nz * 1.5, 2.75, K.wind, HOT);
      } return;
    }
    if (e.state === 'wind') {
      const left = K.wind - e.t; if (left < .2 && !e.cue) { e.cue = true; g.sound.play('cue', .06); if (e.tele) { e.tele.c = [1.6, 1.05, .6]; } fx.sprite(S.STAR, e.x + e.ax * .3, e.h * (e.kind === 'acolyte' ? 1.02 : .8), e.z + e.az * .3 + .1, e.kind === 'mossback' ? 1 : .62, .2, e.kind === 'acolyte' ? 0xe08aff : 0xffb060, { i: 1.3 }); } if (Math.random() < dt * 34) { const a = rand(TAU), q = rand(.5, 1) * (e.kind === 'mossback' ? 1.5 : .9), y = e.h * (e.kind === 'acolyte' ? .95 : .6); fx.embers(e.x + e.ax * .3 + Math.cos(a) * q, y + rand(-.3, .5), e.z + e.az * .3 + Math.sin(a) * q, 1, e.kind === 'acolyte' ? 0xd070ff : 0xff7a3a, { dir: a + Math.PI, cone: .1, speed: q * 4.5, up: .2, g: 0, life: .22, size: .026, drag: 1, i: 3 }); }
      if (e.tele) { e.tele.a = Math.min(1, e.t * 7); e.tele.t = Math.min(e.t, K.wind * .985); e.tele.dur = K.wind * 1.02; const o = e.kind === 'acolyte' ? e.teleAt : e.kind === 'mossback' ? 1.5 : 0; e.tele.x = e.x + e.ax * o; e.tele.z = e.z + e.az * o; } if (e.t < K.wind) return; if (e.tele) e.tele.dead = true; e.tele = null; e.state = 'strike'; e.t = 0; e.rate = (1 - STRIKE) / K.rec; const hit = (x, z, r, dmg) => (P.x - x) ** 2 + (P.z - z) ** 2 < (r + .25) ** 2 && P.hurt(dmg, nx, nz);
      if (e.kind === 'capling') { const a = Math.atan2(e.az, e.ax), pa = Math.atan2(P.z - e.z, P.x - e.x); let q = Math.abs(a - pa); if (q > Math.PI) q = TAU - q; if (q < .8) hit(e.x, e.z, 2.2, e.dmg); e.kx += e.ax * 7; e.kz += e.az * 7; fx.sprite(S.SLASH, e.x + e.ax * .8, .7, e.z + e.az * .8, 1, .22, 0xff6a4a, { ax: e.ax * 1.2, az: e.az * 1.2, w: 1.2, i: .9 }); }
      if (e.kind === 'acolyte') { const n = e.elite ? 3 : 1; for (let i = 0; i < n; i++) { const a = Math.atan2(e.az, e.ax) + (i - (n - 1) / 2) * .24, far = g.world.reach(e.x, e.z, Math.cos(a), Math.sin(a), 9, .35, .3); g.spells.shoot({ foe: true, type: S.THORN, el: 'arcane', c: new THREE.Color(0xd23cff), x: e.x + Math.cos(a) * .7, z: e.z + Math.sin(a) * .7, dx: Math.cos(a), dz: Math.sin(a), sp: 10.5, life: far < 9 ? Math.max(.03, (far - .7) / 10.5) : 1.5, /* what the warning promised, no further */ dmg: e.dmg, size: .62, r: .24, rw: .16 }); } g.sound.play('arcane'); }
      if (e.kind === 'mossback') { const x = e.x + e.ax * 1.5, z = e.z + e.az * 1.5; hit(x, z, 2.7, e.dmg); g.sound.play('slam'); g.rig.shake(.36); fx.wave(x, z, 3.6, .5, 0xff8a4a, 1.3); fx.shards(x, .2, z, 12, 0x5b5160, { speed: 6, up: 8, size: .16 }); fx.puff(x, .2, z, .9, 0x5a4c50, 5, 1.2); g.breakUrns(x, z, 2.7); }
      return;
    }
    if (e.state === 'strike' && e.t > K.rec) { e.state = 'chase'; e.cd = rand(...K.cd); this.clip(e, 'idle'); }
  }
  draw() {
    const g = this.g; for (const k in this.sw) this.sw[k].begin();
    for (const e of this.list) { if (e.boss) continue; const rise = g.world.floor(e.x, e.z, e); if (rise > 1.7 && g.world.houses.now) { e.stand = rise; continue; } const w = this.sw[e.kind], q = e.sq * .18 + (e.state === 'spawn' ? Math.sin(clamp(e.t / .75) * Math.PI) * -.2 : 0), jolt = e.st.jolt > 0 || e.dead && e.fall === 'lightning' ? .055 : 0, sh = jolt ? rand(-jolt, jolt) : e.state === 'wind' ? Math.sin(g.t * 60) * .015 : 0, sk = e.shrink ?? 1; w.push(e.x + sh, .006 + (e.lift || 0) + (e.stand = Math.abs((e.stand ?? rise) - rise) > 2 ? rise : damp(e.stand ?? rise, rise, 20, .016)) + e.h * .5 * (1 - sk), e.z + (jolt ? rand(-jolt, jolt) : 0), e.size * sk, w.row(e.clip, e.ct), e.prev, 1 - e.blend * e.blend * (3 - 2 * e.blend), e.yaw, e.flash > .01 ? e.flash + 2 * (e.tint || 0) : 0, e.st.freeze > 0 ? 1 : e.st.chill > 0 ? .3 : 0, statusOf(e), clamp(e.pres), 1 - q, 1 + q, e.state === 'wind' ? .35 + e.t / e.K.wind * 1.05 + (e.cue ? .35 : 0) : e.elite ? 1 : 0, e.roll || 0, e.pitch || 0); if (!e.dead && Math.abs(e.stand) < .8) g.shadows.push({ x: e.x, z: e.z, r: e.r * 2 * e.pres }); }
    const T = this.sw.toad; if (g.state !== 'play' || Math.hypot(g.player.x - CAMP.x, g.player.z - CAMP.z) < 60) T.push(CAMP.x - .25, 0, CAMP.z - 2.05, 1.22, T.row('idle', g.t), 0, 0, this.ty = damp(this.ty ?? .2, clamp(Math.atan2(g.player.x - CAMP.x + .25, g.player.z - CAMP.z + 2.05), -.9, .9), 3, .016), 0, 0, 0, 1, 1, 1, 0); g.shadows.push({ x: CAMP.x - .25, z: CAMP.z - 2, r: 1.25 }); for (const k in this.sw) this.sw[k].end();
  }
}

export class Waves {
  constructor(game) { this.g = game; this.queue = []; this.t = 0; }
  start(n) {
    this.queue = []; this.t = 1.2; const add = (k, c, o) => { for (let i = 0; i < c; i++) this.queue.push([k, o]); }, l = n - 1; this.bossWave = n % 5 === 0;
    if (this.bossWave) { this.g.enemies.boss.spawn(n); this.total = 1; return; }
    add('capling', Math.min(26, 5 + Math.round(l * 2.1))); if (n >= 2) add('acolyte', Math.min(9, 1 + Math.floor(l * .8))); if (n >= 3) add('mossback', Math.min(6, Math.floor((n - 1) / 2))); if (n >= 4) add(pick(['capling', 'acolyte']), 1 + (n >> 2), { elite: true }); this.queue.sort(() => Math.random() - .5); this.total = this.queue.length;
  }
  get left() { return this.queue.length + this.g.enemies.alive; }
  update(dt) {
    const g = this.g; if ((this.t -= dt) > 0) return false; const cap = Math.min(16, 6 + g.wave);
    if (this.queue.length && g.enemies.alive < cap) { const n = Math.min(this.queue.length, cap - g.enemies.alive, 2 + (g.wave >> 1), 5); for (let i = 0; i < n; i++) { const [k, o] = this.queue.pop(); let x, z, tries = 0; do { const a = rand(TAU), r = rand(6, 15); x = Math.cos(a) * r; z = Math.sin(a) * r; } while (Math.hypot(x - g.player.x, z - g.player.z) < 5 && tries++ < 9); g.enemies.spawn(k, x, z, g.wave - 1, o); } this.t = rand(1.1, 2); }
    return !this.left;
  }
}
