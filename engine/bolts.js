// Lightning with a body: every strike is a jagged main channel with branches on its branches, rebuilt several times a second.
import * as THREE from 'three/webgpu';
import { Fn, attribute, varying, vec3, vec4, float, abs, exp, mix, smoothstep, floor, sin } from 'three/tsl';
import { U, nz, SPELL as PREMULT } from './shaders.js';
import { rand, clamp, keep } from './util.js';

const MAXV = 9000;
export class Bolts {
  constructor(scene) {
    this.live = []; const g = this.g = new THREE.BufferGeometry(), dyn = n => new THREE.BufferAttribute(new Float32Array(MAXV * n), n).setUsage(THREE.DynamicDrawUsage), idx = new Uint32Array(MAXV * 3); // six indices for every two vertices
    this.pos = dyn(3); this.dat = dyn(4); for (let i = 0; i < MAXV / 2 - 1; i++) { const o = i * 2; idx.set([o, o + 1, o + 2, o + 1, o + 3, o + 2], i * 6); }
    g.setAttribute('position', this.pos); g.setAttribute('dat', this.dat); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setDrawRange(0, 6);
    const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide }), D = varying(attribute('dat', 'vec4')); // side, power, along, hue
    m.colorNode = Fn(() => {
      const u = abs(D.x), p = D.y, n = nz(vec4(D.z.mul(.21), floor(U.time.mul(30)).mul(.137), 0, 0).xy).r, w = n.mul(.12).add(.1), core = smoothstep(w, w.mul(.45), u), sheath = smoothstep(w.mul(2.7), w.mul(.8), u), halo = exp(u.mul(u).mul(-7)).sub(.0009).max(0), beat = sin(U.time.mul(95).add(D.z)).mul(.12).add(.9);
      const c = mix(mix(vec3(.035, .26, 1), vec3(.5, .2, 1.1), D.w.min(1)), vec3(.03, .95, .5), smoothstep(1.4, 1.6, D.w)).toVar(), sun = smoothstep(2.4, 2.6, D.w); c.assign(mix(c, vec3(1.5, .62, .03), sun)); return vec4(mix(vec3(1.75, 2.25, 2.7), vec3(2.7, 2.2, 1.05), sun).mul(core).add(c.mul(1.9).mul(sheath)).add(c.mul(halo).mul(.34)).mul(p).mul(beat), sheath.mul(.55).add(halo.mul(.12)).mul(p).min(.8));
    })();
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; scene.add(this.mesh);
  }
  /** a, b: points. o: { w width, dur, fork 0..1 how much it branches, wild how far it strays, flat keeps to the ground, hue 0 blue .. 1 violet, 2 the green of northern light, 3 sunlit yellow } */
  add(a, b, o = {}) { this.live.push({ a, b, w: .3, dur: .24, fork: 1, wild: 1, flat: false, hue: 0, delay: 0, ...o, t: 0, next: 0 }); if (this.live.length > 64) this.live.shift(); }
  /** A thin thread wound round the line from a to b, held at both ends. */
  _coil(a, b, L) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz) || 1, h = Math.hypot(dx, dz) || 1, X = [-dz / h, 0, dx / h], Y = [-dx * dy / l / h, h / l, -dz * dy / l / h], n = clamp(Math.round(l * 7), 10, 60), P = [], turn = L.t * 26 + L.coil.ph; for (let i = 0; i <= n; i++) { const u = i / n, q = u * L.coil.turns * 6.283 + turn, r = L.coil.r * Math.sin(u * Math.PI) ** .6 * rand(.8, 1.2), c = Math.cos(q) * r, s = Math.sin(q) * r; P.push([a.x + dx * u + X[0] * c + Y[0] * s, Math.max(.04, a.y + dy * u + Y[1] * s), a.z + dz * u + X[2] * c + Y[2] * s]); } L.paths.push({ P, w: L.w, power: .9, depth: 0, ph: rand(50) }); }
  _path(a, b, w, L, depth, power) { // midpoint displacement: large bends first, splinters last
    let P = [[a.x, a.y, a.z], [b.x, b.y, b.z]]; const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), steps = clamp(Math.round(Math.log2(len / .22)), 2, 6); let s = len * .13 * L.wild;
    for (let k = 0; k < steps; k++, s *= .54) { const Q = [P[0]]; for (let i = 1; i < P.length; i++) { const A = P[i - 1], B = P[i]; Q.push([(A[0] + B[0]) / 2 + rand(-s, s), L.flat ? (A[1] + B[1]) / 2 + rand(-.03, .05) : (A[1] + B[1]) / 2 + rand(-s, s) * .4, (A[2] + B[2]) / 2 + rand(-s, s) * (L.flat ? 1 : .5)], B); } P = Q; }
    L.paths.push({ P, w, power, depth, ph: rand(50) }); if (depth >= 2) return;
    const n = Math.round((depth ? 1.6 : 5) * L.fork * rand(.7, 1.3)); for (let i = 0; i < n; i++) { const j = Math.floor(P.length * rand(.12, .86)), A = P[j], B = P[Math.min(P.length - 1, j + 2)], dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], d = Math.hypot(dx, dy, dz) || 1, l = len * rand(.13, .34) * (1 - j / P.length * .35), k = rand(.6, 1.5) * (Math.random() < .5 ? -1 : 1); let ex = dx / d + (L.flat ? -dz / d * k : k), ez = dz / d + (L.flat ? dx / d * k : rand(-.4, .4)), ey = L.flat ? 0 : dy / d; const e = Math.hypot(ex, ey, ez); this._path({ x: A[0], y: A[1], z: A[2] }, { x: A[0] + ex / e * l, y: L.flat ? .05 : Math.max(.06, A[1] + ey / e * l), z: A[2] + ez / e * l }, w * rand(.38, .62), L, depth + 1, power * .72); }
  }
  update(dt) {
    const X = this.pos.array, D = this.dat.array, V = U.view.value; let v = 0; keep(this.live, L => (L.delay > 0 ? (L.delay -= dt, true) : (L.t += dt) < L.dur));
    for (const L of this.live) {
      if (L.delay > 0) continue; if (L.t >= L.next) { L.next = L.t + rand(.035, .06); L.paths = []; L.pw = L.next > L.dur * .6 ? rand(.45, .8) : rand(.85, 1.15); L.coil ? this._coil(L.a, L.b, L) : this._path(L.a, L.b, L.w, L, 0, 1); }
      const fade = Math.min(1, (1 - L.t / L.dur) * 2.4) * L.pw, reach = clamp(L.t / .035 + .35); // the leader races down before the flash
      for (const q of L.paths) { const P = q.P, n = P.length; if (v + n * 2 + 2 > MAXV) break;
        for (let i = 0; i < n; i++) { const p = P[i], a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; let sx = V.y * dz - V.z * dy, sy = V.z * dx - V.x * dz, sz = V.x * dy - V.y * dx; const l = Math.hypot(sx, sy, sz) || 1, f = i / (n - 1), w = q.w * (q.depth ? 1 - f * .85 : 1) / l, pw = q.power * fade * (q.depth ? 1 - f * f : 1) * (f <= reach ? 1 : 0);
          for (let e = 0; e < 2; e++) { const m = e ? 1 : -1, first = i === 0 && e === 0; if (first && v) { X.copyWithin(v * 3, v * 3 - 3, v * 3); D.copyWithin(v * 4, v * 4 - 4, v * 4); v++; X[v * 3] = p[0] - sx * w; X[v * 3 + 1] = p[1] - sy * w; X[v * 3 + 2] = p[2] - sz * w; D.fill(0, v * 4, v * 4 + 4); v++; } X[v * 3] = p[0] + sx * w * m; X[v * 3 + 1] = p[1] + sy * w * m; X[v * 3 + 2] = p[2] + sz * w * m; D[v * 4] = m; D[v * 4 + 1] = pw; D[v * 4 + 2] = q.ph + i; D[v * 4 + 3] = L.hue; v++; } } }
    }
    this.mesh.visible = v > 0; this.g.setDrawRange(0, Math.max(2, v - 2) * 3); if (v) this.pos.needsUpdate = this.dat.needsUpdate = true;
  }
}
