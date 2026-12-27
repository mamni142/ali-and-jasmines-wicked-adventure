// Chained cloth: every hat tip, strand of hair, cloak, skirt, scarf and sleeve is four masses on a string.
// Position-based Verlet in world space, so inertia, centrifugal force and overshoot come from the motion itself.
import * as THREE from 'three/webgpu';
export const N = 4;
const V = () => new THREE.Vector3(), a0 = V(), ax = V(), t = V(), d = V(), q = V(), G = new THREE.Vector3(0, -1, 0), m = new THREE.Matrix4(), rot = new THREE.Matrix4(), base = new THREE.Matrix4(), qt = new THREE.Quaternion();
/** spec: k stiffness toward the rest shape, c air drag, g how much gravity (not the body) decides the rest direction, soft = tip/root stiffness,
 *  fwd / back / side: how far a node may stray in body space, per metre of chain */
export class Chains {
  constructor(rig) {
    this.rig = rig; const P = rig.rig.parts; this.list = P.filter(p => p.chain).map((p, i) => ({ n: p.n, i, bone: rig.rig.bone[p.n], up: p.dir === 'up' ? 1 : -1, L: p.L, s: { k: 60, c: 6, g: .5, soft: .5, fwd: .5, back: 9, side: 9, top: -.12, ...p.chain }, p: [...Array(N + 1)].map(V), v: [...Array(N + 1)].map(V), T: [...Array(N + 1)].map(V) })); this.fresh = true; this.lift = 0; this.wind = V(); this.acc = 0;
  }
  snap() { this.fresh = true; }
  /** World-space shove; grows toward the free end. */
  push(x, y, z, only) { for (const c of this.list) if (!only || only.includes(c.n)) for (let j = 1; j <= N; j++) { const k = j / N * (c.s.kick ?? 1); c.v[j].x += x * k; c.v[j].y += y * k; c.v[j].z += z * k; } }
  toWorld(v) { const r = this.rig, y = r.yaw + r.spin, C = Math.cos(y), S = Math.sin(y), o = r.u.pos.value, K = r.scale, x = v.x, z = v.z; return v.set(o.x + (x * C + z * S) * K, o.y + v.y * K, o.z + (z * C - x * S) * K); }
  toRoot(v) { const r = this.rig, y = r.yaw + r.spin, C = Math.cos(y), S = Math.sin(y), o = r.u.pos.value, K = r.scale, x = (v.x - o.x) / K, z = (v.z - o.z) / K; return v.set(x * C - z * S, (v.y - o.y) / K, x * S + z * C); }
  step(dt) {
    const r = this.rig, pose = r.pose, K = r.scale, y = r.yaw + r.spin, C = Math.cos(y), S = Math.sin(y);
    for (const c of this.list) {
      if (c.s.avoid) { c.A ||= c.s.avoid.map(() => V()); c.s.avoid.forEach(([n, x, yy, z], i) => this.toWorld(c.A[i].set(x, yy, z).applyMatrix4(pose.w[r.rig.bone[n]]))); } const lower = c.s.over && this.list.find(q => q.n === c.s.over), outer = c.s.under && (this.by ||= Object.fromEntries(this.list.map(q => [q.n, q])))[c.s.under];
      const M = pose.w[c.bone], b = pose.b[c.n], s = c.s, seg = c.L * K / N; a0.setFromMatrixPosition(M); this.toWorld(a0); ax.set(0, c.up, 0).transformDirection(M); ax.lerp(q.set(0, c.up, 0), s.g).normalize(); // root space
      // rest curve: the styled bend of the pose, spread over the joints
      const l = Math.hypot(b.bx, b.bz); c.T[0].copy(a0); for (let j = 1; j <= N; j++) { const f = (j - .5) / N * l * 1.0, e = Math.sin(f) / (l || 1), k = Math.cos(f); d.set(-c.up * -b.bz * -1 * e, 0, c.up * b.bx * e).add(q.copy(ax).multiplyScalar(k)).normalize(); const X = d.x, Z = d.z; d.x = X * C + Z * S; d.z = Z * C - X * S; c.T[j].copy(c.T[j - 1]).addScaledVector(d, seg); }
      if (this.fresh || c.p[0].distanceToSquared(a0) > 36) { for (let j = 0; j <= N; j++) { c.p[j].copy(c.T[j]); c.v[j].set(0, 0, 0); } }
      if (dt > .002) {
        const n = Math.min(8, Math.ceil(dt / .0085)), h = dt / n, sx = (a0.x - c.p[0].x) / n, sy = (a0.y - c.p[0].y) / n, sz = (a0.z - c.p[0].z) / n;
        for (let it = 0; it < n; it++) {
          c.p[0].x += sx; c.p[0].y += sy; c.p[0].z += sz; const rest = n - 1 - it;
          for (let j = 1; j <= N; j++) {
            const p = c.p[j], v = c.v[j], f = j / N, k = s.k * (1 - (1 - s.soft) * f), px = p.x, py = p.y, pz = p.z, lift = this.lift * f;
            t.set(c.T[j].x - sx * rest, c.T[j].y - sy * rest, c.T[j].z - sz * rest); const w = this.wind;
            v.x += ((t.x - p.x) * k - (v.x - w.x * f) * s.c) * h; v.y += ((t.y - p.y) * k - v.y * s.c + lift) * h; v.z += ((t.z - p.z) * k - (v.z - w.z * f) * s.c) * h; if (lift) { v.x -= S * lift * .3 * h; v.z -= C * lift * .3 * h; }
            const sp = v.length(); if (sp > 45) v.multiplyScalar(45 / sp); p.addScaledVector(v, h);
            for (let u = 0; u < 2; u++) { // string length, then the limits of the body, then the floor
              d.subVectors(p, c.p[j - 1]); const L = d.length() || 1e-5; p.copy(c.p[j - 1]).addScaledVector(d, seg / L); const X = p.x - c.p[0].x, Z = p.z - c.p[0].z, len = seg * j; let bx = X * C - Z * S, bz = X * S + Z * C; let back = s.back; if (outer) { const o = outer.p[Math.max(1, Math.round(j * c.L / outer.L))], ob = (o.x - outer.p[0].x) * S + (o.z - outer.p[0].z) * C; back = Math.min(back, Math.max(.04, -ob / len * .85)); } let fwd = s.fwd; if (lower) { const o = lower.p[Math.min(N, Math.max(1, Math.round(j * c.L / lower.L)))], ob = (o.x - lower.p[0].x) * S + (o.z - lower.p[0].z) * C, e = ob / len; fwd = Math.max(-.8, Math.min(fwd, e - s.gap * Math.max(0, 1 + 1.6 * e))); } const cz = Math.max(-back * len, Math.min(fwd * len, bz)), cx = Math.max(-s.side * len, Math.min(s.side * len, bx)); if (cz !== bz || cx !== bx) { p.x += (cx - bx) * C + (cz - bz) * S; p.z += (cz - bz) * C - (cx - bx) * S; } if (c.up < 0 && p.y - c.p[0].y > s.top * len) p.y = c.p[0].y + s.top * len; if (s.min && p.y - c.p[0].y < s.min * len) p.y = c.p[0].y + s.min * len; if (c.A) for (let i = 0; i < c.A.length; i++) { const o = c.A[i], rr = s.avoid[i][4] * K, ox = p.x - o.x, oz = p.z - o.z, dy = p.y - o.y, hr = Math.sqrt(Math.max(0, rr * rr - dy * dy)), l = Math.hypot(ox, oz) || 1e-4; if (l < hr) { p.x = o.x + ox / l * hr; p.z = o.z + oz / l * hr; } } if (p.y < .03) p.y = .03;
            }
            v.set((p.x - px) / h, (p.y - py) / h, (p.z - pz) / h);
          }
        }
      } else if (!this.fresh) { q.subVectors(a0, c.p[0]); for (const p of c.p) p.add(q); }
      // nodes -> segment matrices in rig space
      base.extractRotation(M); const e = M.elements; let row = (r.rig.n + c.i * N) * 3; const A = pose.R;
      for (let j = 0; j < N; j++) {
        this.toRoot(t.copy(c.p[j])); d.copy(c.p[j + 1]).sub(c.p[j]); const X = d.x, Z = d.z; d.x = X * C - Z * S; d.z = X * S + Z * C; d.normalize(); ax.set(0, c.up, 0).transformDirection(M); qt.setFromUnitVectors(ax, d); rot.makeRotationFromQuaternion(qt); m.copy(M).setPosition(0, 0, 0).premultiply(rot); const g = m.elements, ry = c.up * c.L * j / N, sy = seg / K / (c.L / N) / (Math.hypot(e[4], e[5], e[6]) || 1);
        for (let k = 0; k < 3; k++, row++) { const o = k === 0 ? t.x : k === 1 ? t.y : t.z; A[row].set(g[k], g[4 + k] * sy, g[8 + k], o - g[4 + k] * sy * ry); }
      }
    }
    this.fresh = false;
  }
}
