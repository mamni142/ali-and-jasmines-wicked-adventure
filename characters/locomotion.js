// Footwork and self-collision for the live heroes.
//  - Feet:  world-locked soles. Running plants each foot for exactly the distance the body travels, standing takes real steps.
//  - guard: turns arms and staff away from hood, hat, chest and floor after the pose has been blended.
import * as THREE from 'three/webgpu';
import { TAU, clamp, lerp, smooth, damp, angDiff } from '../engine/util.js';

const L1 = .35, L2 = .305, ANKLE = .063, BALL = .08; // thigh, shin, sole to ankle, ankle to ball
const E = new THREE.Euler(), H = new THREE.Vector3(), D = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), qh = new THREE.Quaternion(), ql = new THREE.Quaternion(), qs = new THREE.Quaternion(), qf = new THREE.Quaternion(), ez = t => t * t * (3 - 2 * t);
const wrap = a => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
/** Stride length grows with speed; the cadence follows so that a planted sole never slides. */
export const stride = (spd, scale = 1.12) => { const k = clamp(spd), A = lerp(.1, .36, k ** .7), duty = lerp(.62, .3, k); return { A, duty, perMetre: Math.PI * duty / (A * scale) }; };

export class Feet {
  constructor(scale = 1.12) { this.scale = scale; this.f = [1, -1].map(s => ({ s, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, lx: 0, ly: 0, lz: 0, lyaw: 0, lp: 0, u: 1, down: true })); this.on = false; this.dx = 0; this.dz = 1; this.fresh = true; }
  snap() { this.fresh = true; }
  /** o: x z yaw (body), vx vz, spd 0..1, ph, stance 0..1 (casting), dash 0..1. onStep(x, z) fires on every touchdown. */
  update(dt, o, onStep) {
    const v = Math.hypot(o.vx, o.vz), k = this.scale, c = Math.cos(o.yaw), s = Math.sin(o.yaw), { A, duty } = stride(o.spd, k), was = this.on; this.on = v > (was ? .7 : 1.1);
    if (this.on) { this.dx = o.vx / v; this.dz = o.vz / v; } if (was && !this.on) { for (const f of this.f) { f.sw = null; f.lx = f.x; f.ly = f.y; f.lz = f.z; f.lyaw = f.yaw; f.lp = f.pitch; f.u = f.y > .015 || Math.abs(f.pitch) > .2 ? 0 : 1; f.fx = f.x; f.fy = f.y; f.fz = f.z; f.fyaw = f.yaw; f.fp = f.pitch; } }
    const st = o.stance || 0; if (!(o.dash > .02)) this.lead = (this.f[0].x - this.f[1].x) * s + (this.f[0].z - this.f[1].z) * c >= 0 ? 1 : -1;
    this.f.forEach((f, i) => {
      const g = this.f[1 - i], a = f.s > 0, X = (f.s * (.088 + st * .03)) * k, Z = ((a ? .045 : -.04) + BALL + (a ? .19 : -.17) * st) * k, tx = o.x + X * c + Z * s, tz = o.z + Z * c - X * s, tyaw = o.yaw + f.s * (.2 + st * .1);
      if (this.fresh) Object.assign(f, { lx: tx, ly: 0, lz: tz, lyaw: tyaw, lp: 0, u: 1, sw: null });
      if (!this.on) { // standing: hold the ground, then take a proper step
        const d = Math.hypot(tx - f.lx, tz - f.lz), r = Math.abs(angDiff(f.lyaw, tyaw)); if (f.u >= 1 && (d > .09 || r > .42) && (g.u >= 1 || g.u > .6 || d > .34)) { f.u = 0; f.fx = f.lx; f.fy = f.ly; f.fz = f.lz; f.fyaw = f.lyaw; f.fp = f.lp; }
        if (f.u < 1) { f.u = Math.min(1, f.u + dt / (st > .3 || d > .34 ? .11 : .19)); const e = ez(f.u), q = Math.sin(f.u * Math.PI); f.lx = lerp(f.fx, tx, e); f.lz = lerp(f.fz, tz, e); f.ly = f.fy * (1 - e) + q * .065; f.lp = f.fp * (1 - e) + q * .35; f.lyaw = f.fyaw + angDiff(f.fyaw, tyaw) * e; if (f.u >= 1) f.ly = f.lp = 0; }
      }
      if (this.on) { // running: the planted sole is nailed to the world, the free leg swings to where the body will be
        let u = (o.ph - Math.PI + (a ? 0 : Math.PI)) / TAU; u -= Math.floor(u + .5); const h = duty / 2, run = clamp(o.spd), far = Math.hypot(f.lx - o.x, f.lz - o.z) > .56 * k || !!f.sw?.hop && f.sw.q < 1; let p = 0;
        if (Math.abs(u) <= h && !far) { if (f.sw) { f.sw = null; onStep?.(f.lx, f.lz); } const q = Math.max(0, u / h - .2) / .8; p = q * lerp(.35, .95, run); f.ly = damp(f.ly, 0, 60, dt); }
        else {
          const hop = Math.abs(u) <= h, q = hop ? Math.min(1, (f.sw?.hop ? f.sw.q : 0) + dt / .1) : (u > 0 ? u - h : u + 1 - h) / (1 - duty); if (!f.sw || q < f.sw.q - .3) f.sw = { hop, q: 0, q0: Math.min(q, .8), x: f.lx, y: f.ly, z: f.lz, yaw: f.lyaw }; const w = f.sw; w.q = q; const e0 = clamp((q - w.q0) / (1 - w.q0)), e = ez(e0), X = f.s * .066 * k, Z = BALL * k * .9, ahead = A * k;
          f.lx = lerp(w.x, o.x + X * c + Z * s + this.dx * ahead, e); f.lz = lerp(w.z, o.z + Z * c - X * s + this.dz * ahead, e); f.ly = w.y * (1 - e) + Math.sin(Math.PI * e0 ** .8) * (lerp(.05, .2, run) + (o.wade || 0) * .11); f.lyaw = w.yaw + angDiff(w.yaw, o.yaw + f.s * .05) * e; p = lerp(lerp(.6, 1.15, run), -.16, smooth(.1, .82, q)) * (1 - smooth(.86, 1, q));
        }
        f.lp = damp(f.lp, p, 38, dt); f.u = 1;
      }
      { const w = o.ground ? clamp((o.ground(f.lx, f.lz) - o.base) / k, -.3, .3) : 0; f.gy = this.fresh ? w : damp(f.gy || 0, w, 24, dt); } // the stone under this very sole, seen from where the body stands
      f.x = f.lx; f.y = f.ly; f.z = f.lz; f.yaw = f.lyaw; f.pitch = f.lp;
    }); this.fresh = false;
  }
  /** Two-bone solve in rig space, written over the legs of pose b. k = how much of it applies. */
  solve(rig, b, o) {
    const P = rig.rig.parts, B = rig.rig.bone, at = P[B.hips].at, C = Math.cos(o.yaw), S = Math.sin(o.yaw), K = this.scale, d = o.dash, k = 1 - (o.dead || 0), firm = k * (1 - clamp((o.lev || 0) / .25)) * (1 - d); b.hips.y += Math.min(0, this.f[0].gy || 0, this.f[1].gy || 0) * firm; /* the hips sink until the lower foot reaches its step */ H.set(at[0] + b.hips.x, at[1] + b.hips.y, at[2] + b.hips.z); qh.setFromEuler(E.set(b.hips.rx, b.hips.ry, b.hips.rz, 'YXZ'));
    for (const f of this.f) {
      const n = f.s > 0 ? 'L' : 'R', leg = b['leg' + n], sh = b['shin' + n], ft = b['foot' + n], wx = (f.x - o.x) / K, wz = (f.z - o.z) / K; let x = wx * C - wz * S, y = f.y + (f.gy || 0) * firm, z = wx * S + wz * C, yaw = angDiff(o.yaw, f.yaw), p = f.pitch;
      if (o.lev > .005) { const q = clamp(o.lev / .25); y += o.lev * .92; z = lerp(z, f.s > 0 ? .02 : -.1, q); x = lerp(x, f.s * .05, q); p = lerp(p, f.s > 0 ? .75 : 1.05, q); } // floating: toes point down, one knee tucked
      if (d > .001) { const q = f.s === (this.lead || 1) ? [.085, .04, .47, .02] : [.08, .13, -.42, 1.15]; x = lerp(x, q[0] * f.s, d); y = lerp(y, q[1], d); z = lerp(z, q[2], d); p = lerp(p, q[3], d); yaw *= 1 - d; }
      const hx = P[B['leg' + n]].at, max = (L1 + L2) * .995; let len = 0;
      const lim = Math.max(p, 1.15 * (1 - clamp(z / .2))); for (let i = 0; i < 26; i++) { const cp = Math.cos(p), sp = Math.sin(p), up = ANKLE * cp + BALL * sp, back = BALL * cp - ANKLE * sp; D.set(x - Math.sin(yaw) * back, y + up, z - Math.cos(yaw) * back).sub(H).applyQuaternion(qf.copy(qh).invert()); D.x -= hx[0]; D.y -= hx[1]; D.z -= hx[2]; len = D.length(); if (len <= max || p >= lim) break; p = Math.min(lim, p + .05); } // out of reach: roll up onto the toes instead of sliding
      if (len > max) { D.multiplyScalar(max / len); len = max; } if (len < .2) len = .2;
      const ry = clamp(yaw * .6 - b.hips.ry * .7, -.7, .7); D.applyAxisAngle(Y, -ry); const th = Math.acos(clamp((len * len - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1)), be = Math.atan2(L2 * Math.sin(th), L1 + L2 * Math.cos(th)), cb = Math.cos(be), rz = Math.asin(clamp(D.x / len / cb, -.9, .9)), rx = wrap(Math.atan2(D.z, D.y) - Math.atan2(-Math.sin(be), -cb * Math.cos(rz)));
      leg.rx = lerp(leg.rx, rx, k); leg.ry = lerp(leg.ry, ry, k); leg.rz = lerp(leg.rz, rz, k); sh.rx = lerp(sh.rx, th, k); sh.ry = sh.rz = 0;
      ql.setFromEuler(E.set(leg.rx, leg.ry, leg.rz, 'YXZ')); qs.setFromEuler(E.set(sh.rx, 0, 0, 'YXZ')); qf.copy(qh).multiply(ql).multiply(qs).invert().multiply(qs.setFromEuler(E.set(p, yaw, 0, 'YXZ'))); E.setFromQuaternion(qf, 'YXZ'); ft.rx = lerp(.3, E.x, k); ft.ry = E.y * k; ft.rz = E.z * k;
    }
  }
}

/* ------------------------------------------------ keeping props out of bodies ------------------------------------------------ */
const m = new THREE.Matrix4(), po = new THREE.Vector3(), sc = new THREE.Vector3(), O = new THREE.Vector3(), Q = new THREE.Vector3(), N = new THREE.Vector3(), ax = new THREE.Vector3(), best = new THREE.Vector3(), arm = new THREE.Vector3(), dq = new THREE.Quaternion(), pq = new THREE.Quaternion(), lq = new THREE.Quaternion();
export const place = (pose, n) => { const i = pose.rig.bone[n], p = pose.rig.parts[i], b = pose.b[n]; m.compose(po.set(p.at[0] + b.x, p.at[1] + b.y, p.at[2] + b.z), lq.setFromEuler(E.set(b.rx, b.ry, b.rz, 'YXZ')), sc.set(b.sx, b.sy, b.sz)); p.parent ? pose.w[i].multiplyMatrices(pose.w[pose.rig.bone[p.parent]], m) : pose.w[i].copy(m); return pose.w[i]; };
const VP = Array.from({ length: 10 }, () => new THREE.Vector3()), GUARDED = ['hips', 'body', 'head'], IV = new THREE.Quaternion(), CHEST = [[0, .29, 0], [0, .12, 0], [0, -.06, 0]];
const STAFF = [[0, -.7, .02], [0, -.55, .02], [0, -.4, .02], [0, -.27, .02], [0, -.14, .02], [0, .14, .025], [0, .27, .03], [0, .4, .045], [.02, .52, .075], [.03, .64, .115], [.03, .75, .1]];
const STAFFS_ = STAFF.map(p => ['staff', p[0], p[1], 0, p[2]]);
/** hero: { head: [x, y, z, r], hat?: [x, y, z, r] } in head space */
export function guard(pose, hero, k = 1) {
  const b = pose.b; for (const n of GUARDED) place(pose, n); const W = n => pose.w[pose.rig.bone[n]], body = W('body'), at = (M, q) => VP[vi++].set(q[0], q[1], q[2]).applyMatrix4(M); let vi = 0;
  const head = [at(W('head'), hero.head), hero.head[3]], hat = hero.hat && [at(W('head'), hero.hat), hero.hat[3]], chest = [[at(body, CHEST[0]), .14], [at(body, CHEST[1]), .125], [at(body, CHEST[2]), .14]], hard = [head, ...(hat ? [hat] : []), ...chest];
  const STAFFS = pose.rig.arms ? [] : STAFFS_; const turn = (name, pts, obs, chain, floor, tries) => { for (let it = 0; it < tries; it++) {
    for (const n of chain) place(pose, n); let deep = .002; O.setFromMatrixPosition(W(name));
    for (const [part, x, y, z, r] of pts) { Q.set(x, y, z).applyMatrix4(W(part)); for (const [c, R] of obs) { N.subVectors(Q, c); const d = N.length() || 1e-4, e = R + r - d; if (e > deep) { deep = e; best.copy(N).multiplyScalar(e / d); arm.subVectors(Q, O); } } if (floor && .02 - Q.y > deep) { deep = .02 - Q.y; best.set(0, deep, 0); arm.subVectors(Q, O); } }
    if (deep <= .002) return; ax.crossVectors(arm, best); const l = ax.length(), a2 = arm.lengthSq(); if (l < 1e-5) return; dq.setFromAxisAngle(ax.divideScalar(l), Math.min(.5, l / a2 * 1.05) * k);
    const p = pose.rig.parts[pose.rig.bone[name]], q = b[name]; pq.setFromRotationMatrix(m.extractRotation(W(p.parent))); lq.setFromEuler(E.set(q.rx, q.ry, q.rz, 'YXZ')); lq.premultiply(IV.copy(pq).invert().multiply(dq).multiply(pq)); E.setFromQuaternion(lq, 'YXZ'); q.rx = E.x; q.ry = E.y; q.rz = E.z;
  } for (const n of chain) place(pose, n); };
  for (const s of ['L', 'R']) { const F = 'fore' + s, A = 'arm' + s, c = hero.cuff || .06; turn(A, [[F, 0, 0, 0, .045], [F, 0, -.13, 0, .045], [F, 0, -.21, 0, c], [F, 0, -.3, .02, .072]], [[head[0], head[1] - .012], ...chest], [A, F], true, 5); }
  turn('staff', STAFFS, hard, ['staff'], true, 9);
}
