// Water that fell, and stopped: fused columns of clear ice with bevelled faces, long icicles between them, dark slate at the foot, and cold air rolling out over the snow.
import * as THREE from 'three/webgpu';
import { attribute, varying, positionGeometry, texture, vec2, vec3, vec4, float, smoothstep, instancedDynamicBufferAttribute, uv, positionWorld, sin } from 'three/tsl';
import { facet, M } from './props.js';
import { mass } from './sculpt.js';
import { U, noiseTex, PREMULT } from '../engine/shaders.js';
import { rng, clamp, lerp, noise3, TAU } from '../engine/util.js';
const { sin: sn, cos: cs, abs, hypot } = Math, SLATE = [0x252c3e, 0x2e364a, 0x1e2433];
/** Every fall that stands in the world: [x, y, z, yaw, half width]. */
export const FALLS = [];

/** One column hewn along its own fall: P = [[x, y, z, radius]...], n faces. Every face is flat; where the water paused it left a shelf. */
export function hewn(P, n, R) {
  const rings = P.map(([x, y, z, r], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = hypot(...t) || 1; t = t.map(v => v / l); const d = t[0], u = [1 - d * t[0], -d * t[1], -d * t[2]], m = hypot(...u) || 1, U1 = u.map(v => v / m), W = [t[1] * U1[2] - t[2] * U1[1], t[2] * U1[0] - t[0] * U1[2], t[0] * U1[1] - t[1] * U1[0]]; return { c: [x, y, z], r, U1, W }; });
  const ph = R() * TAU, A = [...Array(n)].map((_, j) => ph + (j + (R() - .5) * .5) / n * TAU), K = A.map((_, j) => (j % 2 ? .74 : .98) + R() * .3), at = (i, j) => { const q = rings[i], a = A[j % n], k = q.r * K[j % n]; return q.c.map((v, d) => v + (q.U1[d] * cs(a) + q.W[d] * sn(a)) * k); };
  const V = [], T = [], tri = (a, b, c, ua, ub, uc) => { V.push(...a, ...b, ...c); T.push(ua, 0, ub, 0, uc, 0); };
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j), d = at(i + 1, j + 1), u = j / n, v = (j + 1) / n; tri(a, b, c, u, v, u); tri(b, d, c, v, v, u); }
  { const e = rings[0]; for (let j = 0; j < n; j++) tri(e.c, at(0, j + 1), at(0, j), (j + .5) / n, (j + 1) / n, j / n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.computeVertexNormals(); return facet(g, null, n);
}
const DEEP = [.03, .07, .46], MID = [.05, .27, .84], PALE = [.62, .9, 1];
/** Sapphire where it is thick and shaded, near white where it breaks over a shelf, at the lip and out in the thin points. 1.045 marks it as ice to the stone shader. */
export const tint = (H, w, k) => (x, y, z, nx, ny, nz, i, c) => { const t = clamp(y / H), front = clamp((z + .4) / 1.3), q = clamp(clamp((t - .74) / .26) ** 1.5 * .75 + clamp((ny - .12) * 1.5) * .8 + k), a = clamp(.08 + front * .5 + nx * -.28 + t * .15); return [...DEEP.map((v, d) => lerp(lerp(v, MID[d], a), PALE[d], q)), 1.045]; };

/** w half width, H height, many: how many fused columns; rows go from the back to the front. */
export function cascade(B, { w, H, seed, big = 7, mid = 16, thin = 34 }) {
  const R = rng(seed), top = x => H * (1 - .16 * (x / w) ** 2) + (R() - .5) * H * .05, lip = z => z * .9, fall = (x, r, z0, len, n, k, tip, from) => {
    const t = from ?? top(x), P = from ? [[x, t + r * .9, z0 - r * 1.5, r * .5], [x, t + r * .35, z0 - r * .3, r], [x, t - .12, z0 + r * .25, r * 1.05]] : [[x * .88, t + .1, z0 - w * .52, r * .7], [x * .95, t + .16, z0 - w * .2, r], [x, t - .12, z0 + r * .25, r * 1.08]], lean = (R() - .5) * .22, m = Math.max(2, Math.round(len / (H * (tip ? .13 : .2)))); let rr = r, z = z0 + r * .35, X = x;
    for (let i = 1; i <= m; i++) { const q = i / m, y = t - .12 - (len - .12) * q, y1 = y + len / m * (.3 + R() * .35), sharp = tip ? (1 - q) ** .8 : 1; const was = rr; rr = r * (tip ? 1 : 1 + q * .34) * (tip ? .8 + R() * .4 : .86 + R() * .26); X += lean / m + (R() - .5) * r * .35; z += (R() - .35) * r * .3; if (y1 < t - .2) P.push([X, y1, z, Math.max(.004, was * (tip ? (1 - q + .5 / m) ** .8 : 1))]); P.push([X, y, z + (R() - .3) * r * .22, Math.max(.004, rr * sharp)]); }
    if (!tip) { const e = P.at(-1); P.push([e[0], e[1] - .35, e[2] + r * .15, e[3] * 1.25]); } B.add(hewn(P, n, R), null, 0xffffff, { flat: 1, glow: .6, vary: .16, seed, paint: tint(H, w, k) }); };
  for (let i = 0; i < big; i++) { const u = (i + .5 + (R() - .5) * .5) / big * 2 - 1; fall(u * w * .93, w * (.15 + R() * .07), -.18 + R() * .16, top(u * w) * (.99 - .02 * R()), 8 + (R() * 3 | 0), -.1, false); }
  for (let i = 0; i < mid; i++) { const u = (i + R()) / mid * 2 - 1, long = R() < .5; fall(u * w, w * (.055 + R() * .06), .18 + R() * .3, top(u * w) * (long ? .98 : .34 + R() * .5), 6 + (R() * 2 | 0), R() * .1, !long); }
  /* hanging in tiers, one curtain of points over the next: this is what the eye reads as fallen water */
  for (let i = 0; i < thin * 2.4; i++) { const tier = i % 4, u = R() * 2 - 1, x = u * w * 1.02, T = top(x), from = tier ? T * (1 - tier * .235 + (R() - .5) * .16) : undefined, r = w * (.018 + R() ** 1.8 * .062), len = Math.min((from ?? T) - .15, H * (.13 + R() * .3)); fall(x, r, w * (tier ? .19 : .16) + R() * w * .1, len, 5 + (i & 1), .04 + R() * .16, true, from); }
  /* blades that rose where the spray struck */ for (let i = 0; i < 15; i++) { const u = (i + R()) / 15 * 2 - 1, h = H * (.05 + R() ** 2 * .13), r = h * (.16 + R() * .1), x = u * w * 1.04, z = w * (.3 + R() * .16), l = (R() - .5) * .5; B.add(hewn([[x + l * h, h, z + .3 * h, .004], [x + l * h * .5, h * .55, z + .14 * h, r * .8], [x, -.12, z, r]], 5, R), null, 0xffffff, { flat: 1, glow: .6, vary: .16, seed: i, paint: tint(H, w, .1) }); }
}
/** What carries it: a cliff behind, sculpted slate below, all of it under snow wherever snow can lie. */
export function bed(B, { w, H, seed }) {
  const R = rng(seed + 5), k = w / 1.8; B.add(mass({ seed: 310 + seed, columns: [[-.92 * w, -.36 * w, .6 * w, H * .9, .04], [0, -.5 * w, .66 * w, H * 1.03, .05], [.94 * w, -.36 * w, .6 * w, H * .86, .04]], joints: [[.12, -.8, .1, .4], [-.12, .9, .1, .4]], bed: .55 * k, out: .12 * k, rough: .12, cell: .17 * k }), null, SLATE[0], { moss: .62 });
  for (let i = 0; i < 19; i++) { const a = (i + R() * .7) / 18.5 * Math.PI, near = i % 3 === 0, d = near ? 1.24 : 1.04, s = w * (near ? .07 + R() * .06 : .12 + R() * .12); { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, q = R() * 40; for (let v = 0; v < p.count; v++) { const X = p.getX(v), Y = p.getY(v), Z = p.getZ(v), e = .72 + noise3(X * 1.3 + q, Y * 1.3, Z * 1.3) * .75, cut = Math.min(1, .62 / Math.max(.01, Y * e)); p.setXYZ(v, X * e, Y * e * cut, Z * e); } B.add(g, M(cs(a) * w * d, s * .18, .5 + sn(a) * w * .4 * d, (R() - .5) * .5, R() * TAU, (R() - .5) * .5, s * (1.1 + R() * .5), s * (1.1 + R() * .7), s * 1.1), SLATE[i % 3], { flat: 1, moss: i % 4 === 1 ? .6 : .035, vary: .2 }); }; }
}
export function defineFalls(kit) {
  kit.part('greatfall', B => cascade(B, { w: 3.6, H: 9.4, seed: 37, big: 8, mid: 20, thin: 44 }), { reach: 9 }); kit.part('greatbed', B => bed(B, { w: 3.6, H: 9.2, seed: 37 }), { reach: 9 });
  kit.part('icefall', B => cascade(B, { w: 1.8, H: 4.15, seed: 31, big: 6, mid: 13, thin: 26 }), { reach: 5 }); kit.part('icebed', B => bed(B, { w: 1.8, H: 4.05, seed: 31 }), { reach: 5 });
}
export function putFall(kit, great, x, y, z, s, yaw) { kit.put(great ? 'greatfall' : 'icefall', x, y, z, s, yaw, { cap: 2 }); kit.put(great ? 'greatbed' : 'icebed', x, y, z, s, yaw, { cap: 1 }); FALLS.push([x, y, z, yaw, (great ? 3.6 : 1.8) * s]); }

/** Cold air that pours off the ice and rolls away over the snow, in three thin sheets. */
export class FrostMist {
  constructor(group) {
    const n = FALLS.length * 3, g = new THREE.PlaneGeometry(2, 1, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, .5), m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, fog: false }), T = U.time, L = new THREE.InstancedMesh(g, m, Math.max(1, n)), O = new THREE.Object3D(); let i = 0;
    for (const [x, y, z, yaw, w] of FALLS) for (let k = 0; k < 3; k++) { O.position.set(x + sn(yaw) * (.48 * w + .55), y + .1 + k * .14, z + cs(yaw) * (.48 * w + .55)); O.rotation.y = yaw; O.scale.set(w * (1.75 - k * .2), 1, w * (2.1 - k * .45)); O.updateMatrix(); L.setMatrixAt(i++, O.matrix); }
    const w = positionWorld.xz, v = uv(), out = v.y.oneMinus(), a = texture(noiseTex, w.mul(.05).add(vec2(T.mul(.008), T.mul(-.021)))), b = texture(noiseTex, w.mul(.16).add(vec2(a.g.mul(.3), T.mul(-.047)))), c = texture(noiseTex, w.mul(.47).add(vec2(b.r.mul(.2), T.mul(-.06)))), side = v.x.sub(.5).abs().mul(2), d = a.r.mul(.5).add(b.g.mul(.4)).add(c.r.mul(.16)), k = smoothstep(.4, .74, d.add(smoothstep(.75, .1, out).mul(.16))).mul(smoothstep(1, .42, side)).mul(smoothstep(0, .16, out)).mul(smoothstep(1, .35, out));
    m.colorNode = vec4(vec3(.5, .66, .9).mul(d.mul(.7).add(.5)), 1).mul(k.mul(.26)); L.count = i; L.frustumCulled = false; L.renderOrder = 3; group.add(L); this.q = L; this.at = FALLS;
  }
  update(x, z) { this.q.visible = FALLS.some(f => abs(f[0] - x) < 26 && abs(f[2] - z) < 30); }
}
