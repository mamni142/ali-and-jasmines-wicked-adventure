// What the four old powers share: small tools for building, and one language of gestures.
import * as THREE from 'three/webgpu';
import { piece as P, part } from './sculpt.js';
import { TAU, lerp, smooth, clamp } from '../engine/util.js';
export const both = f => [-1, 1].flatMap(f), sin = Math.sin, cos = Math.cos, PI = Math.PI, side = (s, n) => n + (s < 0 ? 'R' : 'L');
export const pop = t => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;
export const range = (n, f) => [...Array(n)].flatMap((_, i) => f(i, i / n));

export const halo = (name, n, r, make) => part(name, null, [0, 1.75, 0], range(n, i => { const a = i / n * TAU, y = sin(i * 2.4) * .55; return make(sin(a) * r, y, cos(a) * r, a, i); }));

/* ---------------------------- Surfaces: skins whose vertices keep their order, so they can be repainted one by one ---------------------------- */
export const hash = (a, b = 0) => { const s = sin(a * 127.1 + b * 311.7 + 3.7) * 43758.5453; return s - Math.floor(s); };
/** A closed skin of rings + 1 loops with cols points each; at(i, j) gives the point. Turns itself right side out. */
export function shell(cols, rings, at) {
  const pos = [], idx = []; for (let i = 0; i <= rings; i++) for (let j = 0; j < cols; j++) pos.push(...at(i, j));
  for (let i = 0; i < rings; i++) for (let j = 0; j < cols; j++) { const a = i * cols + j, b = i * cols + (j + 1) % cols, c = a + cols, d = b + cols; idx.push(a, b, c, b, d, c); }
  let v = 0; const p = i => pos.slice(i * 3, i * 3 + 3); for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [p(idx[i]), p(idx[i + 1]), p(idx[i + 2])]; v += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
  if (v < 0) for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Repaints a finished piece: f(colour, normal y, x, y, z, vertex) changes the colour and may return a new glow. */
export function repaint(g, f) { const T = g.attributes.tint, F = g.attributes.fx, N = g.attributes.normal, p = g.attributes.position, q = new THREE.Color(); for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(T, i); const e = f(q, N.getY(i), p.getX(i), p.getY(i), p.getZ(i), i); T.setXYZ(i, q.r, q.g, q.b); if (e !== undefined) F.setY(i, e); } return g; }

/* ---------------------------- Gestures: [drawn back, landed] of hips (rx, y, z, x), head, jaw, twist, both arms and both feet ---------------------------- */
export const GEST = {
  slam: { hip: [-.36, .6], y: [.07, -.22], z: [-.12, .2], head: [-.12, -.2], jaw: [.12, .3], R: [[-2.95, -1.1], [-.2, .12], [-.7, -.12]], L: [[-2.95, -1.1], [.2, -.12], [-.7, -.12]], w: [-.5, 1.75], fR: [-.14, -.18], fL: [0, .24] },
  sweep: { hip: [-.04, .26], y: [-.1, -.13], z: [-.08, .12], x: [-.08, .08], tw: [-1.05, 1.15], jaw: [0, .2], R: [[-1.3, -1.5], [-1.25, .5], [-.8, -.05]], L: [[-.3, .5], [.5, .8], [-.8, -.4]], w: [.5, 1.6], fR: [-.2, .18], fL: [.1, -.08] },
  thrust: { hip: [-.08, .4], y: [-.1, -.2], z: [-.2, .34], tw: [-.75, .55], jaw: [0, .15], R: [[.5, -1.5], [-.3, -.05], [-1.9, -.08]], L: [[-1.2, .4], [.15, .5], [-.3, -.5]], w: [1.5, 1.62], fR: [-.2, -.24], fL: [.08, .46] },
  cast: { hip: [.12, -.16], y: [-.14, .06], z: [-.03, .04], head: [.3, -.16], jaw: [0, .22], R: [[-.95, -1.8], [.2, -1.05], [-1.5, -.25]], L: [[-.95, -1.8], [-.2, 1.05], [-1.5, -.25]], w: [.1, -.1], fR: [-.08, -.12] },
  call: { hip: [.22, -.22], y: [-.2, .05], z: [.02, -.02], head: [.3, -.42], jaw: [.05, .4], R: [[-.5, -2.85], [.1, -.55], [-1.6, -.2]], L: [[-.5, -2.85], [-.1, .55], [-1.6, -.2]], w: [.2, 0], wide: [0, .05] },
  dive: { hip: [-.25, 1.05], y: [.3, -.3], head: [.1, -.6], R: [[.4, -2.2], [-.5, -.2], [-1.3, -.1]], L: [[.4, 1], [.5, .4], [-1, -.3]], w: [.8, 1.5] },
  roar: { hip: [.34, -.26], y: [-.22, .03], z: [.06, -.04], head: [.42, -.52], jaw: [-.05, .62], R: [[-1.05, .42], [.28, -.92], [-1.55, -.5]], L: [[-1.05, .42], [-.28, .92], [-1.55, -.5]], w: [.35, -.35], fR: [-.05, -.14], fL: [0, .1], wide: [0, .09] },
  spin: { hip: [.16, .12], y: [-.2, -.14], x: [-.06, 0], tw: [-1.1, .3], head: [.05, 0], jaw: [0, .25], R: [[-.7, -.12], [-.5, -1.42], [-1.1, -.08]], L: [[-.8, .15], [.35, 1.2], [-1, -.35]], w: [.9, 3], out: [0, 1], fR: [-.12, 0], fL: [.1, 0], wide: [.03, .1] },
  stomp: { hip: [-.2, .3], y: [.02, -.26], z: [-.05, .12], x: [.15, -.05], head: [-.05, .1], jaw: [.05, .35], R: [[-.9, .3], [-.75, -.6], [-1.05, -.55]], L: [[-.75, .3], [.85, .6], [-1.05, -.55]], w: [-.15, .15], fR: [.2, .24], fL: [-.06, -.12], knee: [.56, 0] },
  point: { hip: [-.08, .12], y: [-.05, -.04], z: [-.06, .08], tw: [-.35, .32], head: [-.1, .04], jaw: [0, .18], R: [[-.55, -1.52], [-.35, -.02], [-1.75, -.05]], L: [[-.2, .3], [.35, .32], [-.9, -.55]], w: [.4, 1.56], fR: [-.05, .16], fL: [0, -.12] }
};
/** What a body remembers between two frames: its walk and its fall fade in and out, and a blow rings on after it lands. */
export function recall(b, o) {
  const s = b.past ||= {}, dt = o.t - s.t; if (!(dt >= 0 && dt < .3)) Object.assign(s, { spd: o.spd, dead: o.dead, daze: o.hurt > 1 ? 1 : 0, tau: 0 });
  else { s.spd = lerp(s.spd, o.spd, 1 - Math.exp(-9 * dt)); s.dead = lerp(s.dead, o.dead, 1 - Math.exp(-11 * dt)); s.daze = lerp(s.daze, o.hurt > 1 ? 1 : 0, 1 - Math.exp(-6 * dt)); s.tau = o.act && o.u.hit ? s.tau + dt : 0; } s.t = o.t; return s;
}
/** One small habit: rises and falls once within len seconds, every T seconds. */
export const habit = (t, T, len, at = 0) => { const q = ((t + at) % T) / len; return q < 1 ? sin(q * PI) ** 2 : 0; };
/** o: t, spd, ph, act, u {wind, hit, rest}, cx, cz (cloth), look, rage, hurt, dead, fly */
export function gestures(b, o, R0, L0, hold) {
  { const k = clamp(o.aura), q = clamp(o.aura - 1), pull = 1 - smooth(0, .8, o.u.wind) * .22 * (1 - o.u.rest) + (o.u.hit && !o.u.rest ? .35 * (1 - o.u.hit * .6) : 0); b.aura.ry = o.t * 1.1; b.aurb.ry = -o.t * .75; b.aurb.rx = sin(o.t * .5) * .16; b.aura.y = sin(o.t * 1.2) * .1; b.aura.sx = b.aura.sy = b.aura.sz = Math.max(.001, k * pull); b.aurb.sx = b.aurb.sy = b.aurb.sz = Math.max(.001, q * pull); }
  const { u, ph, t } = o, { spd, dead, tau } = recall(b, o), S = sin(ph), br = sin(t * 1.6), g = o.act && (GEST[o.act] || GEST.cast);
  // d delays a joint: hips lead, the chest follows, hands and head come last. The swing starts just before the wind-up ends, so the blow lands on time.
  const blow = u.hit ? .3 + .7 * clamp(u.hit) : .3 * clamp((u.wind - .85) / .15) ** 1.4, draw = d => smooth(d * .5, .72 + d * .5, u.wind) + Math.max(0, u.wind - .7) * .22 - .07 * sin(PI * clamp(u.wind / .2)), land = d => blow > d ? pop((blow - d) / (1 - d)) : 0, back = d => smooth(d, 1, u.rest);
  const m = (a, [x, y] = [0, 0], d = 0) => lerp(lerp(lerp(a, x, draw(d)), y, land(d)), a, back(d)), live = g ? 1 - back(0) : 0, w = g ? draw(0) : 0, h = g ? land(0) : 0, ringing = g && u.hit ? Math.exp(-tau * 6.5) * live : 0, shock = ringing * sin(tau * 24), strain = g && u.hit >= 1 && tau > .3 ? sin(t * 27) * .012 * live : 0;
  const R = [...R0], L = [...L0]; let tw = 0, turn = 0, tilt = hold, out = 0, jaw = 0; R[0] += sin(ph - .35) * .34 * spd + br * .05; L[0] += -sin(ph - .35) * .34 * spd + sin(t * 1.6 - .5) * .05; R[2] -= Math.max(0, -sin(ph - .8)) * .28 * spd; L[2] -= Math.max(0, sin(ph - .8)) * .28 * spd;
  if (g) {
    const hip = m(0, g.hip); b.hips.rx += hip * .64 + shock * .04; b.body.rx += m(0, g.hip, .08) * .36 + shock * .05; b.hips.y += m(0, g.y) - Math.abs(shock) * .035; b.hips.z += m(0, g.z); b.hips.x += m(0, g.x); b.head.rx += m(0, g.head, .14) - shock * .09; jaw = m(0, g.jaw, .1); turn = m(0, g.tw); tw = m(0, g.tw, .08);
    for (let i = 0; i < 3; i++) { const d = .03 + i * .045; R[i] = m(R[i], g.R[i], d) + shock * .05 + strain; L[i] = m(L[i], g.L[i], d + .02) + shock * .05 - strain; } tilt = m(hold, g.w, .06); out = m(0, g.out, .06);
  }
  const pain = clamp(o.hurt) * (1 - dead); b.body.ry += tw * .75 + pain * .07; b.hips.ry += turn * .3; b.head.ry -= tw * .55; b.armR.rx = R[0] + pain * .35 - dead * .4; b.armR.rz = R[1] - pain * .4; b.foreR.rx = R[2] - dead * .3; b.armL.rx = L[0] + pain * .4 - dead * .3; b.armL.rz = L[1] + pain * .4; b.foreL.rx = L[2] - dead * .3;
  b.body.rx += dead * .4 - pain * .12; b.head.rx += dead * .5 - pain * .15; b.head.ry += o.look * .9; b.head.rz += sin(t * 9) * pain * .06; if (b.jaw) b.jaw.rx = Math.max(-.02, jaw + pain * .2 + dead * .2);
  if (b.weapon) { b.weapon.rx = tilt - b.armR.rx - b.foreR.rx - b.hips.rx - b.body.rx; b.weapon.rz = -b.armR.rz * .8 * (1 - out); }
  const foot = n => [g ? m(0, g['f' + n]) : 0, g ? Math.max(4 * clamp(h) * (1 - clamp(h)), sin(back(0) * PI)) * Math.min(1, Math.abs((g['f' + n] || [0, 0])[1]) * 5) * .07 : 0];
  return { w: w * live, h: h * live, br, S, spd, dead, daze: b.past.daze, shock, foot, knee: g ? Math.max(0, m(0, g.knee)) : 0, wide: m(0, g?.wide) };
}
const _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), turned = (q, x, y, z) => q.setFromEuler(_e.set(x, y, z, 'YXZ'));
/** Keeps a sole level with the ground (pitch, yaw) whatever hips, thigh and shin above it do. */
const level = (F, pitch, yaw, H, L, bend) => { turned(_q, H.rx, H.ry, H.rz).multiply(turned(_r, L.rx, L.ry, L.rz)).multiply(turned(_r, bend, 0, 0)).invert().multiply(turned(_r, pitch, yaw, 0)); _e.setFromQuaternion(_q, 'YXZ'); F.rx = _e.x; F.ry = _e.y; F.rz = _e.z; };
/** Height of a point on the last part of a chain [[name, at], ...], and that part's upward tilt: to keep fists and blades out of the floor. */
export function height(b, links, x, y, z) { _q.identity(); let h = 0; for (const [n, a] of links) { const o = b[n]; h += _v.set(a[0] + o.x, a[1] + o.y, a[2] + o.z).applyQuaternion(_q).y; _q.multiply(turned(_r, o.rx, o.ry, o.rz)); } const up = _v.set(0, 1, 0).applyQuaternion(_q).y; return [h + _v.set(x, y, z).applyQuaternion(_q).y, up]; }
/** Stands the body on its feet whatever the hips do: walks, plants, steps and kneels by bending the knees to reach the ground.
 *  K: H hip height, x and y of the hip joint, a and b thigh and shin, an ankle height, toe foot length, wide stance, step length, lift. Needs parts leg, shin, sole. */
export function plant(b, o, k, K) {
  k.reach = 0; const H = b.hips, kneel = smooth(0, .3, k.dead);
  for (const [n, s] of [['L', 1], ['R', -1]]) {
    const S = sin(o.ph) * s, C = cos(o.ph) * s, [gz, gl] = k.foot(n), push = Math.max(0, -S - .3) * k.spd, down = s < 0 ? kneel : 0, knee = s < 0 ? k.knee : 0; // the swinging foot rolls off its toes and lands on its heel
    const X = s * (K.wide + k.wide) - H.x, z0 = s * .07 * (1 - k.spd) + S * K.step * k.spd + gz + (s < 0 ? -.52 : .16) * kneel, Y = K.an + Math.max(0, C) ** .8 * K.lift * k.spd + K.toe * sin(push * .75) * .9 + gl + knee + K.toe * .9 * sin(down * 2.7) - K.H - H.y; let x = X, y = Y, z = z0 - H.z;
    { const c = cos(H.ry), d = sin(H.ry); [x, z] = [x * c - z * d, x * d + z * c]; } { const c = cos(H.rx), d = sin(H.rx); [y, z] = [y * c + z * d, z * c - y * d]; } { const c = cos(H.rz), d = sin(H.rz); [x, y] = [x * c + y * d, y * c - x * d]; }
    x -= s * K.x; y -= K.y; const D = clamp(Math.hypot(x, y, z), Math.abs(K.a - K.b) + .06, (K.a + K.b) * .998), bend = PI - Math.acos(clamp((K.a * K.a + K.b * K.b - D * D) / (2 * K.a * K.b), -1, 1)), len = K.a + K.b * cos(bend), roll = Math.asin(clamp(x / len, -.9, .9));
    const L = b['leg' + n], F = b['sole' + n]; L.rz = roll; L.rx = Math.atan2(-z, -y) - Math.atan2(K.b * sin(bend), len * cos(roll)); k.reach = Math.max(k.reach, K.a * sin(-L.rx)); b['shin' + n].rx = bend; level(F, push * .75 - Math.max(0, C) * Math.max(0, S) * .3 * k.spd + down * 2.7 + knee * .5, s * .16, H, L, bend);
  }
}
export const cloth = (n, o, k, wave, sp) => { if (!n) return; n.bx = clamp(o.cx * k, -.35, 1.15); n.bz = clamp(o.cz * k, -.7, .7); n.wave = wave + o.spd * .02; n.ph = -o.t * sp; };
