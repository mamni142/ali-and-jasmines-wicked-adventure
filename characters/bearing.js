// How a hero is found again at a glance, from as far off as the game is played: light on the stones underfoot, a crystal that burns, and the power of the school circling whoever carries it.
// Only looks. It rests on the title, in death, and wherever the full light is turned off.
import { G, S } from '../engine/shaders.js';
import { LUSTRE } from '../engine/lustre.js';
import { TAU, damp } from '../engine/util.js';
const N = 9, r = n => (Math.random() - .5) * n;
/** one way of circling for each school: height, reach, speed, size, how much they bob */
const RING = { fire: [.75, .62, 2.1, .05, .5], lightning: [.95, .66, 4.6, .042, .75], frost: [.7, .7, 1.1, .055, .35], arcane: [1, .72, 1.7, .058, .6], steel: [.5, .6, 2.6, .04, .3], holy: [1.25, .56, 1.2, .055, .22] };
export const BEARING = {
  /** Every frame, once the pose is set. */
  bearing(dt, title) {
    const g = this.g, fx = g.fx, B = this.aura ||= {}, on = g.state === 'play' && !title && !this.dead && this.born > 1.2 && LUSTRE.value > 0; B.k = damp(B.k || 0, on ? 1 : 0, on ? 4 : 14, dt);
    if (!on && B.k < .02) { if (B.pool) this.unbear(); return; }
    if (B.pool && !fx.items.includes(B.pool)) { this.unbear(); } // the stage was swept
    const e = this.elem, c = this.ec, T = this.tip, y = this.rig.u.pos.value.y, t = g.t, k = B.k, P = RING[e.id] || RING.fire, busy = this.atk < .6 ? 1 : 0; B.busy = damp(B.busy || 0, busy, 7, dt);
    if (!B.pool) { const L = { i: 1, a: 0 }; B.dark = fx.decal(G.SHADOW, this.x, this.z, 1.35, 1e9, 0x000000, { a: 0, y: .012 }); B.pool = fx.decal(G.GLOW, this.x, this.z, 2, 1e9, e.c, { a: 0 }); B.gem = fx.sprite(S.GLOW, T.x, T.y, T.z, .5, 1e9, e.c, { ...L }); B.star = fx.sprite(S.GLOW, T.x, T.y, T.z, .2, 1e9, e.c, { ...L }); B.motes = [...Array(N)].map((_, i) => ({ a: i / N * TAU, q: Math.random(), s: fx.sprite(S.GLOW, T.x, T.y, T.z, .05, 1e9, e.c, { ...L }) })); }
    const dye = (o, f = 1) => { o.c[0] = c.r * f; o.c[1] = c.g * f; o.c[2] = c.b * f; }, beat = 1 + Math.sin(t * 2.3) * .08;
    Object.assign(B.dark, { x: this.x, z: this.z, y: y + .008, a: .8 * k }); Object.assign(B.pool, { x: this.x, z: this.z, y: y + .02, sx: (2.3 + B.busy * .8) * beat, sz: (2.3 + B.busy * .8) * beat, a: (e.id === 'fire' || e.id === 'steel' ? .45 : .7) * (1 + B.busy * .5) * k /* red on the ground is how the foes give warning: ours stays below it */ }); dye(B.pool, 1.5);
    const iron = this.melee, drawn = iron ? 1 - (this.sheath || 0) : 1, big = (.42 + B.busy * .22) * beat * k * drawn; for (const [o, w, i] of [[B.gem, big, .55], [B.star, big * .36, 1.9]]) { o.x = T.x; o.y = T.y; o.z = T.z; o.w = o.ax = Math.max(.001, w * (iron ? .7 : 1)); o.i = i; o.a = k * drawn; dye(o); }
    const back = Math.min(1, this.spd) * .5, vx = this.vx || 0, vz = this.vz || 0, l = Math.hypot(vx, vz) || 1;
    for (const m of B.motes) { m.a += dt * P[2] * (1 + B.busy * 1.5) * (.8 + m.q * .4); const q = P[1] * (1 + Math.sin(t * 1.3 + m.q * 9) * .14) * (1 + B.busy * .25), o = m.s, w = 1.7 * P[3] * (.75 + .5 * m.q) * (1 + Math.sin(t * 7 + m.q * 40) * .2) * k, u = back * (.4 + m.q * .8), f = Math.min(1, dt * 14), X = this.x + Math.cos(m.a) * q - vx / l * u, Y = y + P[0] + Math.sin(m.a * .7 + m.q * 12) * P[4] * .6, Z = this.z + Math.sin(m.a) * q - vz / l * u; if (m.on && Math.hypot(X - o.x, Z - o.z) < 4) { o.x += (X - o.x) * f; o.y += (Y - o.y) * f; o.z += (Z - o.z) * f; } else { o.x = X; o.y = Y; o.z = Z; m.on = true; } o.w = o.ax = Math.max(.001, w); o.i = 2.4; o.a = k; dye(o, m.q > .7 ? 1.5 : 1); }
    if (Math.random() < dt * 15 * k) { const m = B.motes[Math.random() * N | 0].s; fx.embers(m.x, m.y, m.z, 1, c, { speed: .15, up: e.id === 'frost' ? -.4 : .5, g: e.id === 'frost' ? .4 : -.4, life: .8, size: .022, drag: 1, i: 2.6, kind: e.id === 'frost' ? 1 : e.id === 'arcane' || e.id === 'holy' ? 2 : 0 }); }
    if (e.id === 'lightning' && Math.random() < dt * 2.6) { const a = Math.random() * TAU, d = .5 + Math.random() * .4; fx.bolts.add({ x: T.x, y: T.y, z: T.z }, { x: this.x + Math.cos(a) * d, y: y + .05, z: this.z + Math.sin(a) * d }, { w: .055, dur: .16, fork: .4, wild: 1.5 }); }
    if (this.spd > .5 && this.dashT <= 0 && Math.random() < dt * 24) fx.embers(this.x + r(.5), y + .06 + Math.random() * .5, this.z + r(.4), 1, c, { speed: .5, up: .9, g: .2, life: .75, size: .028, drag: 1.4, i: 2.4 }); // the hem leaves a little of it behind
  },
  unbear() { const B = this.aura; for (const o of [B.gem, B.star, ...B.motes.map(m => m.s)]) o.dead = true; for (const o of [B.pool, B.dark]) { o.dur = 0; o.t = 1; o.dead = true; } B.pool = null; }
};
