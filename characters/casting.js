// Staff choreography. One cast is one wave through the body: hips lead, spine follows .03 s later, then the hand, then the staff.
// Hand and staff are placed in space (two-bone arm solve), so the crystal really points at the target when the spell leaves it.
import * as THREE from 'three/webgpu';
import { texture, uniform, uv, vec4 } from 'three/tsl';
import { TAU, clamp, lerp } from '../engine/util.js';
import { place } from './locomotion.js';
import { PREMULT } from '../engine/shaders.js';

/* The blow itself: it gathers, is fastest as it lands, runs on past its mark and swings back to it. */
const END = 1.1, blow = (T, D, W) => { const u = (T - D) / W; if (u <= 0) return 0; if (u < 1) return (4 - END) * u ** 3 + (END - 3) * u ** 4 - .85 * u * (1 - u) ** 4 /* coils a little deeper before it is let go, so nothing ever stands still */; const s = T - D - W, v = END / W; return 1 + v / 14 * Math.sin(14 * s) * Math.exp(-10 * s); };
/* The draw starts from rest, hurries, and is still on its way when the blow takes over. */
const draw = u => { u = clamp(u); return .45 * u * u * (3 - 2 * u) + .55 * (1 - (1 - u) ** 2.2); };
/** How much further the body goes into a blow than it was first drawn: hips and spine lead, the hands stay where they aim. */
const DEEP = { ht: 1.3, bt: 1.24, ln: 1.24, hz: 1.35, hy: 1.12 };
const out3 = t => 1 - (1 - t) ** 3, io2 = t => t < .5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2;
/** draw, sweep, how long the finished gesture is held before it settles. [drawn, released] per channel:
 *  hy by body turn · ln lean · hz hy shift of the hips · a r y hand (angle from the aim line, reach, height over the chest) · p t staff heading and tilt from upright
 *  lx lz le free arm · g second hand on the staff · f staff heel to the floor */
const CASTS = [
  { D: .11, W: .13, H: .05, k: { ht: [-.3, .26], bt: [-.46, .3], ln: [-.09, .17], hz: [-.05, .11], hy: [-.03, -.085], a: [-1.75, -.12], r: [.43, .46], y: [.14, .02], p: [-2.15, 0], t: [.72, 1.32], lx: [-.95, .8], lz: [.55, 1], le: [-.45, -.32], g: [0, 0], f: [0, 0] } },
  { D: .11, W: .13, H: .05, k: { ht: [.26, -.24], bt: [.42, -.34], ln: [-.07, .16], hz: [-.04, .11], hy: [-.03, -.08], a: [.62, -.42], r: [.36, .47], y: [.16, .03], p: [1.75, 0], t: [.7, 1.32], lx: [.5, -.35], lz: [.95, 1.15], le: [-.5, -.4], g: [0, 0], f: [0, 0] } },
  { D: .11, W: .13, H: .17, k: { ht: [-.1, .06], bt: [-.12, .06], ln: [-.17, .2], hz: [-.05, .06], hy: [.035, -.15], a: [-.16, -.16], r: [.45, .46], y: [.36, -.2], p: [0, 0], t: [.02, .05], lx: [-2, -1], lz: [.1, .1], le: [-.6, -.9], g: [1, 1], f: [0, 1] } },
  { D: .19, W: .21, H: .46, k: { ht: [0, 0], bt: [-.1, .04], ln: [.12, -.17], hz: [0, 0], hy: [-.08, 0], a: [-.12, -.14], r: [.4, .38], y: [-.02, .43], p: [0, 0], t: [.12, .02], lx: [-1, -2.4], lz: [.1, .2], le: [-1, -.4], g: [1, 1], f: [0, 0] } },
  { D: .12, W: .14, H: .1, k: { ht: [-.24, .16], bt: [-.32, .16], ln: [-.17, .25], hz: [-.07, .15], hy: [.02, -.12], a: [-.85, -.14], r: [.36, .46], y: [.32, .02], p: [.55, 0], t: [-.8, 1.36], lx: [-1.8, -1], lz: [.2, .1], le: [-.7, -.8], g: [1, 1], f: [0, 0] } },
  // The talent spells. 5 both hands to the sky · 6 a thrust · 7 a half circle drawn round the body · 8 staff into the stone · 9 arms wide, then both forward
  { D: .1, W: .12, H: .62, k: { ht: [.08, 0], bt: [.12, 0], ln: [.2, -.2], hz: [.04, -.03], hy: [-.12, .02], a: [.1, -.1], r: [.42, .34], y: [-.08, .46], p: [0, 0], t: [.35, .05], lx: [-1, -2.6], lz: [.1, .15], le: [-1, -.3], g: [1, 1], f: [0, 0] } },
  { D: .07, W: .09, H: .16, k: { ht: [-.3, .2], bt: [-.36, .2], ln: [-.16, .28], hz: [-.08, .17], hy: [0, -.13], a: [-.8, -.12], r: [.32, .48], y: [.26, .04], p: [.4, 0], t: [-.6, 1.42], lx: [-1.6, -1], lz: [.2, .1], le: [-.7, -.7], g: [1, 1], f: [0, 0] } },
  { D: .11, W: .23, H: .5, k: { ht: [-.34, .28], bt: [-.5, .36], ln: [-.05, .1], hz: [-.04, .08], hy: [-.05, -.05], a: [-1.85, .42], r: [.47, .45], y: [.02, .24], p: [-2.1, .5], t: [1.15, .95], lx: [-.5, .7], lz: [.7, 1.25], le: [-.4, -.3], g: [0, 0], f: [0, 0] } },
  { D: .1, W: .11, H: .3, k: { ht: [-.08, .04], bt: [-.1, .04], ln: [-.18, .22], hz: [-.05, .06], hy: [.05, -.2], a: [-.16, -.16], r: [.45, .46], y: [.38, -.22], p: [0, 0], t: [.02, .04], lx: [-2, -1], lz: [.1, .1], le: [-.6, -.9], g: [1, 1], f: [0, 1] } },
  { D: .13, W: .12, H: .36, k: { ht: [0, 0], bt: [-.06, .05], ln: [-.2, .24], hz: [-.05, .1], hy: [.05, -.04], a: [-1.5, -.24], r: [.5, .48], y: [.26, .06], p: [-1.5, -.1], t: [.45, 1.25], lx: [-.2, -1.5], lz: [1.6, .18], le: [-.12, -.12], g: [0, 0], f: [0, 0] } },
  // Steel, both hands on it (m: 1). The weight is in the hips; the blade comes last and goes furthest.
  /* 10 level cut from the right */ { m: 1, D: .13, W: .15, H: .07, k: { ht: [-.5, .42], bt: [-.62, .56], ln: [.06, .2], hz: [-.07, .16], hy: [-.05, -.11], a: [-1.15, .72], r: [.34, .4], y: [.08, -.08], p: [-2.55, 1.95], t: [1.2, 1.55] } },
  /* 11 and back again from the left */ { m: 1, D: .1, W: .15, H: .07, k: { ht: [.46, -.42], bt: [.6, -.56], ln: [.08, .2], hz: [-.03, .15], hy: [-.07, -.1], a: [.78, -1], r: [.36, .4], y: [-.04, .02], p: [2.35, -2.05], t: [1.62, 1.32] } },
  /* 12 from over the head into the ground */ { m: 1, D: .2, W: .13, H: .2, k: { ht: [-.12, .06], bt: [-.16, .08], ln: [-.3, .46], hz: [-.1, .18], hy: [.07, -.27], a: [-.2, -.08], r: [.24, .46], y: [.5, -.3], p: [.12, 0], t: [-1.35, 1.86] } },
  /* 13 round and round: the body does the turning */ { m: 1, D: .12, W: .1, H: 9, k: { ht: [-.3, 0], bt: [-.45, .1], ln: [.1, .12], hz: [0, 0], hy: [-.1, -.13], a: [-1.1, -.35], r: [.36, .46], y: [.02, -.02], p: [-2.3, -1.1], t: [1.3, 1.5] } },
  /* 14 leaping, the blade over everything */ { m: 1, D: .34, W: .12, H: .28, k: { ht: [-.1, .05], bt: [-.14, .06], ln: [-.36, .52], hz: [-.06, .16], hy: [.12, -.34], a: [-.16, -.06], r: [.22, .46], y: [.54, -.36], p: [.1, 0], t: [-1.75, 1.95] } },
  /* 15 shoulder first */ { m: 1, D: .06, W: .1, H: .34, k: { ht: [-.6, -.75], bt: [-.35, -.4], ln: [.2, .42], hz: [-.04, .1], hy: [-.08, -.17], a: [-1.7, -1.9], r: [.36, .38], y: [-.1, -.14], p: [-2.5, -2.7], t: [1.75, 1.85] } },
  /* 16 aslant, down from the right shoulder */ { m: 1, D: .14, W: .12, H: .03, k: { ht: [-.4, .36], bt: [-.55, .5], ln: [-.1, .3], hz: [-.06, .14], hy: [.04, -.15], a: [-.95, .7], r: [.32, .42], y: [.4, -.26], p: [-1.9, 1.5], t: [.35, 2.05] } },
  /* 17 aslant, down from the left */ { m: 1, D: .09, W: .12, H: .14, k: { ht: [.36, -.36], bt: [.5, -.5], ln: [-.08, .32], hz: [-.02, .16], hy: [.03, -.17], a: [.72, -.95], r: [.34, .42], y: [.4, -.26], p: [1.8, -1.6], t: [.4, 2.05] } },
  /* 18 the weapon lifted to the sky */ { m: 1, D: .22, W: .2, H: .5, k: { ht: [0, 0], bt: [-.08, 0], ln: [.16, -.24], hz: [0, 0], hy: [-.16, .03], a: [-.1, -.08], r: [.36, .3], y: [-.1, .5], p: [0, 0], t: [.5, .04] } },
  /* 19 flung out in a circle */ { m: 1, D: .14, W: .15, H: .12, k: { ht: [-.55, .5], bt: [-.6, .6], ln: [.04, .16], hz: [-.04, .1], hy: [-.05, -.1], a: [-1.2, .5], r: [.36, .46], y: [0, .12], p: [-2.7, 1.4], t: [1.5, 1.2] } },
  /* 20 driven down on its heel, head up */ { m: 1, D: .16, W: .12, H: .3, k: { ht: [-.05, .02], bt: [-.08, .03], ln: [-.18, .24], hz: [-.04, .06], hy: [.05, -.2], a: [-.12, -.1], r: [.4, .42], y: [.42, .0], p: [0, 0], t: [.02, .04] } }
];
for (const c of CASTS) for (const n in DEEP) if (c.k[n]) c.k[n] = c.k[n].map(v => v * (c.m && n !== 'hz' ? 1 + (DEEP[n] - 1) * .6 : DEEP[n]));
for (const c of CASTS) if (c.m) Object.assign(c.k, { lx: [-1, -1], lz: [.2, .2], le: [-.8, -.8], g: [1, 1], f: [0, 0] });
/** The older gesture whose cloth, hover and light each one borrows. */
export const BASE = [0, 1, 2, 3, 4, 5, 4, 2, 2, 3, 0, 1, 4, 0, 4, 0, 0, 1, 3, 0, 2];
/** How the two in plate stand with the weapon drawn: the Warrior trails it, the Paladin holds it across himself. */
export const STANCE = [{ ht: -.28, bt: -.24, ln: .08, hz: 0, hy: -.03, a: -.85, r: .37, y: -.2, p: -2.35, t: 1.78, g: 1, f: 0 }, { ht: -.2, bt: -.16, ln: .04, hz: 0, hy: -.02, a: -.34, r: .36, y: -.13, p: -1.15, t: .62, g: 1, f: 0 }];
/** Seconds from the button to the spell leaving the crystal. */
export const REL = CASTS.map(c => c.D + c.W), DRAW = CASTS.map(c => c.D);
const LEAD = { ht: .075, ln: .075, hz: .08, hy: .08, bt: .045, lx: .03, lz: .03, le: .03 }, DRAG = { p: -.016, t: -.016, r: -.006 }, LOOSE = { ht: .1, bt: .1, ln: .16, hz: .14, hy: .16, r: .05, y: .12, lx: .16, lz: .16 }; // includes what the joint filter eats
export class Cast {
  constructor() { this.t = 9; this.w = this.w0 = this.fl = 0; this.kind = 0; this.v = {}; this.v0 = {}; }
  /** A new gesture grows out of wherever the last one was. */
  start(kind) { const K = CASTS[kind].k; this.m = CASTS[kind].m; if (this.m) { this.dp = K.p[1] - K.p[0]; this.dt = K.t[1] - K.t[0]; } this.j ||= {}; for (const n in LOOSE) this.j[n] = 1 + (Math.random() * 2 - 1) * LOOSE[n]; /* no two blows are quite the same */ for (const n in K) this.v0[n] = this.w < .03 ? K[n][0] : this.v[n] ?? K[n][0]; this.w0 = this.w; this.t = 0; this.kind = kind; }
  stop() { this.t = 9; }
  step(dt) {
    if (this.t > 5) { this.w *= Math.exp(-14 * dt); if (this.w < .004) this.w = 0; this.fl *= Math.exp(-9 * dt); return; }
    const { D, W, H, k } = CASTS[this.kind], t = this.t += dt, d = out3(clamp(t / D)), q = Math.max(0, t - D - W - H); this.w = q > 0 ? (1 + 8 * q) * Math.exp(-8 * q) : lerp(this.w0, 1, d); // critically damped home
    for (const n in k) { const T = t + (LEAD[n] || (this.m && DRAG[n]) || 0), j = this.j[n] || 1, x = k[n][0] * j, y = k[n][1] * j; this.v[n] = T < D ? lerp(this.v0[n], x, draw(T / D)) : x + (y - x) * blow(T, D, W); } // passes the target on the release and glides a little beyond
    this.fl = t < D + W ? clamp(t / (D + W)) ** 1.5 : Math.exp(-5 * Math.max(0, q)); if (this.w < .004) { this.w = 0; this.t = 9; }
  }
}

const E = new THREE.Euler(), a = new THREE.Vector3(), b_ = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Vector3(), T = new THREE.Vector3(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), pq = new THREE.Quaternion();
const rot = (o, q, w) => { q0.setFromEuler(E.set(o.rx, o.ry, o.rz, 'YXZ')).slerp(q, w); E.setFromQuaternion(q0, 'YXZ'); o.rx = E.x; o.ry = E.y; o.rz = E.z; };
/** Two-bone arm: hand to `t` (rig space), elbow low and outside. */
export function reach(pose, side, t, w, L1 = .25, L2 = .292) {
  const B = pose.rig.bone, s = side === 'L' ? 1 : -1, body = pose.w[B.body], at = pose.rig.parts[B['arm' + side]].at; p.set(at[0], at[1], at[2]).applyMatrix4(body); pq.setFromRotationMatrix(M1.extractRotation(body)).invert(); p.subVectors(t, p).applyQuaternion(pq);
  let d = p.length(); const max = (L1 + L2) * .985; if (d > max) { p.multiplyScalar(max / d); d = max; } if (d < .14) d = .14; const e = Math.acos(clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1));
  const basis = (m, x, pole) => { a.copy(x).normalize(); b_.copy(pole).addScaledVector(a, -pole.dot(a)).normalize(); n.crossVectors(a, b_); return m.makeBasis(a, b_, n); }; basis(M1, p, T.set(s * .6, -1, -.4)); basis(M2, p.set(0, -L1 - L2 * Math.cos(e), L2 * Math.sin(e)), T.set(0, -1, 0)); q1.setFromRotationMatrix(M1.multiply(M2.transpose()));
  rot(pose.b['arm' + side], q1, w); q1.setFromAxisAngle(a.set(1, 0, 0), -e); rot(pose.b['fore' + side], q1, w); place(pose, 'arm' + side); place(pose, 'fore' + side);
}
/** Turn the staff in the right hand to point along `dir` (rig space). */
export function turnStaff(pose, dir, w) { pq.setFromRotationMatrix(M1.extractRotation(pose.w[pose.rig.bone.foreR])).invert(); q1.setFromUnitVectors(Y, dir).premultiply(pq); rot(pose.b.staff, q1, w); }
const hand = new THREE.Vector3();
/** rel: where the target is, seen from the body. */
export function wield(pose, c, rel) {
  const w = c.w, v = c.v; if (w < .002 || v.a === undefined) return; const W = m => pose.w[pose.rig.bone[m]]; place(pose, 'hips'); place(pose, 'body'); C.set(0, .3, 0).applyMatrix4(W('body')); const A = rel + v.a, f = clamp(v.f); hand.set(C.x + Math.sin(A) * v.r, C.y + v.y, C.z + Math.cos(A) * v.r); hand.y = lerp(hand.y, .745, f); reach(pose, 'R', hand, w);
  const P = rel + v.p, s = Math.sin(v.t); a.set(s * Math.sin(P), Math.cos(v.t), s * Math.cos(P)); pq.setFromRotationMatrix(M1.extractRotation(W('foreR'))).invert(); if (c.m) { /* steel cuts with its edge: the flat of it lies in the plane of the swing */ const dp = c.dp ?? 1, dt = c.dt ?? 0, ct = Math.cos(v.t); b_.set(ct * Math.sin(P) * dt + s * Math.cos(P) * dp, -s * dt, ct * Math.cos(P) * dt - s * Math.sin(P) * dp).addScaledVector(a, -b_.dot(a)); if (b_.lengthSq() < 1e-6) b_.set(Math.cos(P), 0, -Math.sin(P)); b_.normalize(); n.crossVectors(b_, a); q1.setFromRotationMatrix(M1.makeBasis(b_, a, n)); } else q1.setFromUnitVectors(Y, a); q1.premultiply(pq); rot(pose.b.staff, q1, w); const g = clamp(v.g) * w; if (g > .01) { place(pose, 'staff'); hand.set(0, c.m ? -.235 : c.kind === 4 || c.kind === 6 ? -.2 : .17, 0).applyMatrix4(W('staff')); reach(pose, 'L', hand, g); }
}

/** A small ring of runes that turns round the crystal while it is being filled. */
export class RuneRing {
  constructor(scene) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.translate(128, 128); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 7; const ring = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }; ring(112, 3.500); ring(78, 2); g.lineWidth = 3.500; const R = [[[0, -11, 0, 11], [0, -11, 7, -4], [0, -2, 7, 5]], [[-6, -11, -6, 11], [-6, 0, 6, -10], [-6, 0, 6, 10]], [[0, -11, 0, 11], [-7, -4, 7, 4]], [[-6, 11, 0, -11], [0, -11, 6, 11], [-3, 2, 3, 2]], [[-5, -11, -5, 11], [-5, -11, 6, -5], [6, -5, -5, 0]]];
    for (let i = 0; i < 10; i++) { g.save(); g.rotate(i / 10 * TAU); g.translate(0, -95); for (const [x, y, X, Z] of R[i % 5]) { g.beginPath(); g.moveTo(x, y); g.lineTo(X, Z); g.stroke(); } g.restore(); } for (let i = 0; i < 5; i++) { const q = i / 5 * TAU; g.beginPath(); g.arc(Math.cos(q) * 112, Math.sin(q) * 112, 6, 0, TAU); g.fill(); }
    const t = new THREE.CanvasTexture(c), m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide }); this.c = uniform(new THREE.Color()); m.colorNode = vec4(texture(t, uv()).a.mul(this.c), 0); this.m = [0, 1].map(() => { const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); q.frustumCulled = false; q.renderOrder = 6; q.visible = false; scene.add(q); return q; }); this.a = 0;
  }
  update(dt, tip, axis, k, color, big) { const on = k > .02; this.a += dt * 7.5; this.c.value.copy(color).multiplyScalar(k * 2.6); this.m.forEach((q, i) => { q.visible = on && (!i || big); if (!q.visible) return; q.position.copy(tip); q.quaternion.setFromUnitVectors(n.set(0, 0, 1), axis).multiply(q0.setFromAxisAngle(n, i ? -this.a * .7 : this.a)); if (i) q.position.addScaledVector(axis, .24); q.scale.setScalar((i ? .5 : .74) * (.55 + .45 * k) * (big ? 1.3 : 1)); }); }
}
