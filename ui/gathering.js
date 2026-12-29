// Four round one fire: the heroes of the title page as they stand in the clearing. The chosen one steps into the light and takes hold of the weapon; when the road calls, the others go out like sparks.
import * as THREE from 'three/webgpu';
import { LiveRig } from '../characters/rigAnimator.js';
import { Feet } from '../characters/locomotion.js';
import { wield, STANCE } from '../characters/casting.js';
import { heroOf } from '../characters/player.js';
import { ELEMENTS } from '../combat/spells.js';
import { G, S } from '../engine/shaders.js';
import { clamp, damp, rand, TAU } from '../engine/util.js';

const FIRE = { x: .02, z: -1.35 }, WARM = new THREE.Color(1.5, .78, .36), C = new THREE.Color();
/** Where each of them stands, as seen from the fire, and which way the feet point. */
const SPOT = [{ x: -.86, z: -1.05, yaw: .3 }, { x: -1.78, z: -.42, yaw: .66 }, { x: 1.84, z: -.36, yaw: -.62 }, { x: .9, z: -1.08, yaw: -.28 }];
const OWN = [0, 2, 4, 5];
export class Gathering {
  constructor(g) { this.g = g; this.k = [0, 0, 0, 0]; this.here = [0, 0, 0, 0]; this.sh = [1, 1, 1, 1]; this.rings = [null, null]; this.H = new THREE.Vector3(); this.on = false; }
  spot(i) { const s = SPOT[i]; return { x: FIRE.x + s.x, z: FIRE.z + s.z, yaw: s.yaw }; }
  make(scene) {
    if (this.rigs) return; this.rigs = this.g.player.heroes.map((h, i) => { const r = new LiveRig(h.rig.rig, scene, { ghosts: 1, scale: 1.12 }), p = this.spot(i); r.arm(''); r.u.pos.value.set(p.x, .006, p.z); r.yaw = p.yaw; r.u.fx.value.set(0, 0, 0, 0); r.visible = false; return r; }); this.feet = this.rigs.map(() => new Feet(1.12)); this.sync();
  }
  /** The chosen one wears what the bag holds; the others keep what they last had on. */
  sync() { if (this.rigs) this.g.player.heroes.forEach((h, i) => { if (i !== (this.g.who ?? 0)) return; const r = this.rigs[i]; h.rig.W?.forEach((v, k) => { r.W[k].copy(v); r.M[k].copy(h.rig.M[k]); }); if (h.rig.armed) r.arm(h.rig.armed); }); }
  el(i) { const g = this.g, c = g.talents.c; return i === g.who ? c : i > 1 ? OWN[i] : i === 0 ? c === 0 || g.mage === undefined ? 0 : g.mage : OWN[1]; }
  /** Whose light a friend has taken. */
  friend() { const c = this.g.coop; if (!c || !(c.taken >= 0)) return -1; return c.mate?.hero ?? heroOf(c.taken, 0); }
  pose(i, dt) {
    const g = this.g, r = this.rigs[i], h = g.player.heroes[i], p = this.spot(i), t = g.t + i * 7.3, k = this.k[i], iron = i > 1, sway = Math.sin(t * 1.3) * .05 + Math.sin(t * 2.9 + 1) * .025; this.sh[i] = iron ? damp(this.sh[i], k > .5 ? 0 : 1, 5, dt) : 0; const sh = r.sheath = this.sh[i] < .004 ? 0 : this.sh[i] > .996 ? 1 : this.sh[i];
    const look = (Math.sin(t * .43) * .2 + Math.sin(t * .19) * .14) * (1 - k * .7) - p.yaw * (.25 + k * .55), z = { sh, fury: 0, show: iron && sh < .5 ? 0 : 1 + i, lev: 0, t, spd: 0, ph: 0, atk: 9, kind: 0, dash: 0, hurt: 0, dead: 0, hx: sway * .6, hz: sway * .6, cx: .05 + sway * .6, cz: sway * .7, tx: .12 + sway, fx: sway * .6, fz: sway * .6, look, twist: 0, tor: look * .3, hr: sway * .5, hs: sway * .6, cw: 0, cv: 0, fl: 0, kx: sway * .4, kz: sway * .3, hy: 0, hv: 0, hb: 0, piv: 0, pd: 1, bank: 0, tilt: 0, acc: 0, gest: 0, gk: 0, gu: 0 };
    h.pose(r.pose.reset(), z); if (iron) wield(r.pose, { w: 1 - sh, v: STANCE[i - 2], m: 1, kind: 0 }, 0); const o = { x: p.x, z: p.z, yaw: p.yaw, vx: 0, vz: 0, spd: 0, ph: 0, stance: 0, dash: 0, dead: 0, lev: 0, turn: false, base: 0, ground: null, wade: 0 }; this.feet[i].update(dt, o, () => { }); this.feet[i].solve(r, r.pose.b, o);
    const e = ELEMENTS[this.el(i)], u = r.u, now = this.here[i]; u.pos.value.set(p.x, .006, p.z); u.tint.value.lerp(C.set(e.cloth), 1 - Math.exp(-8 * dt)); u.glow.value.copy(e.c).multiplyScalar(.7 + k * (1 + .3 * Math.sin(t * 2.2))); u.flare.value = k * .9; const f = .85 + Math.sin(g.t * 9 + i) * .1 + Math.sin(g.t * 14.3) * .06; u.rim.value.copy(WARM).multiplyScalar(f * (.75 + k * .35)).lerp(C.copy(e.c), k * .3); u.fx.value.w = now; r.visible = now > .002; r.update(dt);
  }
  /** One of them is chosen: a breath of light goes up round them. */
  chosen(i) { this.sync(); if (!this.on || !this.rigs) return; const g = this.g, p = this.spot(i), fx = g.fx, c = ELEMENTS[this.el(i)].c; fx.wave(p.x, p.z, 1.9, .7, c, 1); fx.decal(G.GLOW, p.x, p.z, 1.6, 1.1, c, { a: .5 }); fx.embers(p.x, .5, p.z, 26, c, { speed: 1, up: 2.6, g: -.5, life: 1.3, size: .032, drag: 1.2 }); if (i > 1) g.after(.12, () => g.state === 'title' && g.sound.play(i === 2 ? 'swing' : 'swingbig', .05, .4)); }
  /** Leaving: the chosen one is already in the player's hands, the others turn to sparks. */
  go() { this.on = false; this.rings.fill(null); if (this.rigs) this.here[this.g.who ?? 0] = 0; }
  come() { this.on = true; this.sync(); this.feet?.forEach(f => f.snap()); this.rigs?.forEach(r => r.cloth?.snap()); }
  update(dt, menu) {
    if (!this.rigs) return; const g = this.g, sel = g.who ?? 0, mate = this.on ? this.friend() : -1;
    for (let i = 0; i < 4; i++) {
      const was = this.here[i], want = this.on && !g.show.film.site ? 1 : 0; if (!want && was <= 0) { if (this.rigs[i].mesh.visible) this.rigs[i].visible = false; continue; } this.here[i] = clamp(was + (want ? dt / 1.1 : -dt / .9)); this.k[i] = damp(this.k[i], i === sel || i === mate ? menu : 0, 4, dt); this.pose(i, dt);
      if (!want && Math.random() < dt * 60) { const p = this.spot(i); g.fx.embers(p.x + rand(-.3, .3), rand(.1, 1.7), p.z + rand(-.2, .2), 2, ELEMENTS[this.el(i)].c, { speed: .5, up: 2.2, g: -.6, life: 1.1, size: .03, drag: 1 }); }
      const T = this.rigs[i]; if (this.on && this.k[i] > .5 && Math.random() < dt * 7) { const q = T.staff && T.edge ? T.edgeAt(T.edge[0] + Math.random() * (T.edge[1] - T.edge[0]), this.H) : T.point('orb', 0, 0, 0, this.H); g.fx.embers(q.x, q.y, q.z, 1, ELEMENTS[this.el(i)].c, { speed: .25, up: .8, g: -.4, life: .9, size: .026, drag: .6 }); }
    }
    if (!this.on) return; [sel, mate].forEach((i, n) => { let r = this.rings[n]; if (r && (r.i !== i || r.el !== this.el(i) || r.d.dead)) { r.d.dead = true; r = this.rings[n] = null; } if (!r && i >= 0 && menu > .4) { const p = this.spot(i); this.rings[n] = { i, el: this.el(i), d: g.fx.decal(G.SIGIL, p.x, p.z, .95, 1e9, ELEMENTS[this.el(i)].c, { a: .55 }) }; } });
  }
}
