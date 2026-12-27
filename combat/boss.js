// The Hollow Stag: telegraphed boss with two phases, stagger bar and adds.
import * as THREE from 'three/webgpu';
import { LiveRig } from '../characters/rigAnimator.js';
import { buildStag, poseStag } from '../characters/creatures.js';
import { G, S } from '../engine/vfx.js';
import { rand, clamp, TAU, damp, angDiff, pick, Spring } from '../engine/util.js';
const HOT = 0xff4326, AMBER = new THREE.Color(0xff8a2a);
const ACT = { slam: [1, .16, .7], swipe: [.62, .16, .5], charge: [.95, .5, .75], cast: [.8, .9, .6], summon: [.9, .3, .8] };
export class Boss {
  constructor(g, en) { this.g = g; this.en = en; this.rig = new LiveRig(buildStag(), g.scene, { scale: 1.12 }); this.rig.u.glow.value.set(1, .62, .22); this.cx = new Spring(36, 5); this.cz = new Spring(36, 5); this.hoof = null; this.hide(); }
  hide() { this.rig.visible = false; this.e = null; this.g.hud?.boss(null); }
  spawn(wave) {
    const g = this.g, k = 1 + (wave / 5 - 1) * .75, e = this.e = { boss: true, kind: 'boss', x: 0, z: -9.5, r: 1.15, h: 3.4, mass: 14, hp: 1700 * k, dmg: 1 + (wave / 5 - 1) * .3, poise: 34, kx: 0, kz: 0, flash: 0, reactCd: 0, ph: 0, look: 0, st: { burn: 0, shock: 0, chill: 0, freeze: 0, arcane: 0 }, state: 'spawn', t: 0, pres: 0, solid: false, spd: 0, act: null, u: { wind: 0, hit: 0, rest: 0 }, rage: false, last: '' }; e.max = e.hp; this.en.list.push(e); this.rig.visible = true; this.rig.yaw = 0; this.rig.u.glow.value.set(1, .62, .22); g.hud.boss(e); g.sound.play('roar'); g.rig.shake(.6); g.fx.decal(G.SIGIL, e.x, e.z, 4, 2.2, HOT); g.fx.wave(e.x, e.z, 9, 1.4, HOT, 1.4);
  }
  /** Hooves on the floor in every act: lift or lower the hips by the lowest hoof point, leaps excepted. */
  ground(dt, down) {
    const R = this.rig, p = R.pose; if (!this.hoof) { const S = R.rig.geo.attributes.skin, B = R.rig.bone; this.hoof = []; for (let v = 0; v < S.count; v++) if (S.getZ(v) === B.shinL || S.getZ(v) === B.shinR) { if (R.rig.geo.attributes.position.getY(v) < -.52 || v % 9 === 0) this.hoof.push(v); } }
    if (down) return; p.resolve(); let low = 9; for (const v of this.hoof) low = Math.min(low, p.skin(v, true)[1]); p.b.hips.y -= low;
  }
  stagger() { const e = this.e; e.poise = 42; this.cancel(); e.act = null; e.state = 'stun'; e.t = 0; this.g.hud.callout(e.x, 4.4, e.z, 'Staggered', '#ffe08a'); this.g.rig.shake(.4); }
  cancel() { for (const d of this.tele || []) d.dead = true; this.tele = []; }
  die() { const g = this.g, e = this.e; this.cancel(); e.dead = true; e.state = 'dying'; e.t = 0; g.stop(.16); g.rig.shake(1); g.rig.kick(8); g.sound.play('roar'); g.flash(AMBER, .35); for (const p of g.spells.proj) if (p.foe) g.spells.endProj(p); for (const o of this.en.list) if (!o.boss && !o.dead) g.after(rand(.2, 1), () => this.en.kill(o, 'fire')); for (let i = 0; i < 9; i++) g.after(i * .17, () => { const x = e.x + rand(-1.4, 1.4), z = e.z + rand(-.8, .8); g.fx.sprite(S.STAR, x, rand(.6, 3.2), z, 1.6, .35, AMBER); g.fx.embers(x, 1.5, z, 24, AMBER, { speed: 9, up: 9 }); g.sound.play('boom'); g.rig.shake(.2); }); }
  begin(a) {
    const g = this.g, e = this.e, P = g.player, fx = g.fx, [w] = ACT[a], W = w * (e.rage ? .82 : 1), an = Math.atan2(P.z - e.z, P.x - e.x), dx = Math.cos(an), dz = Math.sin(an); Object.assign(e, { act: a, state: 'wind', t: 0, W, an, dx, dz, last: a, n: 0, hitP: false }); this.tele = []; g.sound.play('tele'); const T = d => this.tele.push(d);
    if (a === 'slam') { e.tx = e.x + dx * 2; e.tz = e.z + dz * 2; T(fx.decal(G.CIRCLE, e.tx, e.tz, 4, W, HOT)); } if (a === 'swipe') T(fx.decal(G.CONE, e.x, e.z, 5, W, HOT, { rot: an, p: 1 })); if (a === 'charge') { const far = g.world.reach(e.x, e.z, dx, dz, 13, 1.2), h = Math.max(1, far / 2); T(fx.decal(G.LINE, e.x + dx * h, e.z + dz * h, h, W, HOT, { sz: 1.35, rot: an, p: far < 13 ? 1 : 0 })); } if (a === 'cast') { fx.decal(G.SIGIL, e.x, e.z, 2.8, W + .9, AMBER); e.spin = rand(TAU); } if (a === 'summon') g.sound.play('roar');
  }
  strike() {
    const g = this.g, e = this.e, P = g.player, fx = g.fx, D = Math.hypot(P.x - e.x, P.z - e.z); this.tele = [];
    if (e.act === 'slam') { g.distort(e.tx, e.tz, 7, .55, .035); if (Math.hypot(P.x - e.tx, P.z - e.tz) < 4.1) P.hurt(24 * e.dmg, (P.x - e.tx) / 4, (P.z - e.tz) / 4); g.sound.play('slam'); g.sound.play('boom'); g.rig.shake(.8); g.stop(.05); fx.wave(e.tx, e.tz, 7, .7, HOT, 1.6); fx.form(1, e.tx, .05, e.tz, 5, .6, HOT, { h: .7 }); fx.shards(e.tx, .2, e.tz, 26, 0x5b5160, { speed: 9, up: 11, size: .2 }); fx.puff(e.tx, .2, e.tz, 1.5, 0x5a4a4e, 8, 2.4); fx.light(e.tx, 1.4, e.tz, HOT, 100, .5); g.breakUrns(e.tx, e.tz, 4); if (e.rage) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + e.an, x = e.tx + Math.cos(a) * 5.2, z = e.tz + Math.sin(a) * 5.2; fx.decal(G.CIRCLE, x, z, 1.5, .7, HOT); g.after(.7, () => { if (!e.dead) this.burst(x, z, 1.5, 14); }); } }
    if (e.act === 'swipe') { let q = Math.abs(Math.atan2(P.z - e.z, P.x - e.x) - e.an); if (q > Math.PI) q = TAU - q; if (D < 5.1 && q < 1.1) P.hurt(18 * e.dmg, e.dx, e.dz); fx.form(0, e.x, 1.1, e.z, 5.2, .4, HOT, { yaw: e.an, h: 1.3 }); g.sound.play('dash'); g.sound.play('slam'); g.rig.shake(.3); }
    if (e.act === 'charge') { g.sound.play('roar'); g.rig.shake(.3); } if (e.act === 'summon') { const n = e.rage ? 5 : 3; for (let i = 0; i < n; i++) { const a = i / n * TAU + rand(1); this.en.spawn(i === 0 && e.rage ? 'acolyte' : 'capling', e.x + Math.cos(a) * 4, e.z + Math.sin(a) * 4, g.wave - 2); } fx.wave(e.x, e.z, 6, .7, 0xb0406a); }
  }
  burst(x, z, r, d) { const g = this.g; if (Math.hypot(g.player.x - x, g.player.z - z) < r + .2) g.player.hurt(d * this.e.dmg, 0, 0); g.sound.play('boom', .06); g.fx.wave(x, z, r * 1.4, .4, HOT, .8); g.fx.sprite(S.FLAME, x, 1.1, z, 1, .5, AMBER, { ax: 0, ay: 1.4, az: 0, w: .9 }); g.fx.embers(x, .3, z, 14, AMBER, { up: 9 }); g.rig.shake(.1); }
  thorn(a, sp = 7.5) { const g = this.g, e = this.e; g.spells.shoot({ foe: true, type: S.THORN, el: 'fire', c: AMBER, x: e.x + Math.cos(a) * 1.3, z: e.z + Math.sin(a) * 1.3, dx: Math.cos(a), dz: Math.sin(a), sp, life: 2.4, dmg: 11 * e.dmg, size: .7, r: .26, rw: .16 }); }
  update(dt, e) {
    const g = this.g, P = g.player; if (e !== this.e) { e.gone = true; return; } const slow = e.st.chill > 0 ? .85 : 1, D = dt * slow; e.t += D; const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 1; let vx = 0, vz = 0; e.kx *= Math.exp(-7 * dt); e.kz *= Math.exp(-7 * dt); e.x += e.kx * dt; e.z += e.kz * dt;
    if (e.state === 'spawn') { e.pres = clamp(e.t / 1.7); if (e.t > 2) { e.state = 'idle'; e.solid = true; e.t = 0; e.wait = .6; } }
    else if (e.state === 'dying') { e.pres = 1 - clamp((e.t - 1) / 1.5); if (e.pres <= 0) { e.gone = true; this.rig.visible = false; this.e = null; g.hud.boss(null); for (let i = 0; i < 4; i++) g.drop(e.x + rand(-2, 2), e.z + rand(-1, 1)); } }
    else if (e.state === 'stun') { if (e.t > 2.1) { e.state = 'idle'; e.t = 0; e.wait = .3; } }
    else if (e.state === 'idle') {
      const want = d > 3.4 ? 1 : 0; vx = dx / d * 2.7 * want * (e.rage ? 1.3 : 1); vz = dz / d * 2.7 * want * (e.rage ? 1.3 : 1);
      if (!e.rage && e.hp < e.max * .5) { e.rage = true; g.hud.callout(e.x, 4.6, e.z, 'The heart kindles', '#ff9a4a'); g.rig.kick(5); this.rig.u.glow.value.set(1.35, .4, .12); this.begin('summon'); }
      else if (e.t > e.wait && !P.dead && g.state === 'play') { const adds = this.en.alive - 1, o = []; if (d < 5) o.push('slam', 'swipe', 'swipe'); if (d < 7.5) o.push('slam'); if (d > 4.5) o.push('charge', 'charge', 'cast'); o.push('cast'); if (adds < 2) o.push('summon'); let a = pick(o); if (a === e.last) a = pick(o); this.begin(a); }
    }
    else { // wind -> hit -> rest
      const [, H, R] = ACT[e.act]; if (e.state === 'wind') { e.u.wind = clamp(e.t / e.W); e.u.hit = e.u.rest = 0; if (e.t >= e.W) { e.state = 'hit'; e.t = 0; this.strike(); } }
      else if (e.state === 'hit') { e.u.wind = 1; e.u.hit = clamp(e.t / Math.min(H, .14)); if (e.act === 'charge') { vx = e.dx * 24; vz = e.dz * 24; if (!e.hitP && d < 1.9) { e.hitP = P.hurt(22 * e.dmg, e.dx, e.dz); } if (Math.random() < dt * 30) g.fx.puff(e.x, .2, e.z, 1, 0x5a4a4e, 1, .5); g.breakUrns(e.x, e.z, 1.6); } if (e.act === 'cast') { const N = e.rage ? 6 : 4; while (e.n < N && e.t > e.n * H / N) { const c = e.rage ? 12 : 9; for (let i = 0; i < c; i++) this.thorn(e.spin + i / c * TAU + e.n * .21, 6.5 + (e.n % 2) * 1.2); e.n++; g.sound.play('fire'); } } if (e.t >= H) { e.state = 'rest'; e.t = 0; } }
      else { e.u.hit = 1; e.u.rest = clamp(e.t / R); if (e.t >= R) { e.act = null; e.state = 'idle'; e.t = 0; e.wait = rand(.35, .9) * (e.rage ? .6 : 1); } }
    }
    e.x += vx * D; e.z += vz * D; g.world.resolve(e, 1); e.spd = damp(e.spd, Math.hypot(vx, vz) / 3, 8, dt); const R = this.rig, busy = e.state === 'wind' || e.state === 'hit' || e.state === 'rest', aimY = Math.atan2(dx, dz), wy = busy ? Math.atan2(e.dx, e.dz) : aimY, y0 = R.yaw; if (e.state !== 'dying' && e.state !== 'stun') R.yaw += angDiff(R.yaw, wy) * (1 - Math.exp(-(busy ? 9 : 4) * dt)); const yv = angDiff(y0, R.yaw) / (dt || 1), c = Math.cos(R.yaw), sn = Math.sin(R.yaw), fw = vx * sn + vz * c, sd = vx * c - vz * sn; e.ph += Math.hypot(vx, vz) * D * 1.15; e.look = damp(e.look, clamp(angDiff(R.yaw, aimY), -.9, .9), 5, dt); const st = Math.floor(e.ph / Math.PI + .5); if (st !== e.fk && e.spd > .4 && !busy) { g.fx.puff(e.x, .1, e.z, .55, 0x5a4a4e, 2, .5); g.rig.shake(.05); } e.fk = st; this.cx.step(clamp(fw * .07, -.25, 1.05) + .08 + Math.sin(g.t * 1.1) * .04, dt); this.cz.step(clamp(-sd * .08 - yv * .08, -.6, .6) + Math.sin(g.t * .8) * .05, dt);
    const u = this.rig.u, s = e.state; poseStag(this.rig.pose.reset(), { t: g.t * (e.rage ? 1.3 : 1), spd: busy ? 0 : Math.min(1, e.spd), ph: e.ph, look: s === 'dying' || s === 'stun' ? 0 : e.look, cx: this.cx.x, cz: this.cz.x, act: e.act, u: e.u, rage: e.rage, hurt: s === 'stun' ? 1.6 + Math.sin(g.t * 9) * .4 : e.flash, dead: s === 'dying' ? clamp(e.t / 1.4) : s === 'stun' ? .32 : 0 }); const sh = s === 'wind' ? Math.sin(g.t * 55) * .02 : 0; this.ground(dt, s === 'dying'); u.pos.value.set(e.x + sh, .006, e.z); u.fx.value.set(e.flash * .55, e.st.chill > 0 ? .25 : 0, e.st.burn > 0 ? .7 : e.rage ? .3 : 0, clamp(e.pres)); this.rig.update(dt); g.shadows.push({ x: e.x, z: e.z, r: 2.5 * e.pres }); if (s !== 'spawn' && Math.random() < dt * (e.rage ? 26 : 10)) g.fx.embers(e.x + rand(-.4, .4), 1.9, e.z + .2, 1, AMBER, { speed: 1, up: 2, g: 0, life: 1, size: .05, drag: .6 });
  }
}
