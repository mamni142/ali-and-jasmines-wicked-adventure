// Small sculpting kit: smooth lathes with cloth folds, tapered tubes, weathered blobs. Characters face +Z.
import * as THREE from 'three/webgpu';
import { mergeVertices, mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { noise3, TAU, lerp, clamp } from '../engine/util.js';
import { bakeAO } from '../world/details.js';
// Surface kinds: 0 cloth, 1 metal, 2 hair, 3 skin, 4 embroidered cloth, 5 bone / polished
const KIND = new Map([...[0xc9892e, 0xf0c25c, 0xf6cf74, 0xcf9546, 0xb98440, 0xc08a40, 0x9a7434, 0x8a6230, 0xa87434, 0x8d6a30, 0xb37a34, 0xd9a550, 0x8a5a30].map(c => [c, 1]), ...[0x0b070c, 0x24121a, 0x38222c, 0x0c080b].map(c => [c, 2]), ...[0xb87850, 0xe0a478, 0xa9683f, 0xd69a6c, 0xd4966a, 0xe8ae84, 0xb56f48].map(c => [c, 3]), ...[0xb9a57c, 0xf4e8c8, 0xc7b48c, 0xf0e3c0, 0xe3d5ae].map(c => [c, 5])]);
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
function spline(pts, n) { const c = new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], 0)), false, 'centripetal'); return [...Array(n + 1)].map((_, i) => { const q = c.getPoint(i / n); return [Math.max(0, q.x), q.y]; }); }
/** prof: [radius, y] bottom to top. o: fold count n, fold(t) depth, hem(angle, t) y offset, arc [from, to] with 0 = front, sx/sz squash */
export function lathe(prof, seg = 32, rings = 16, o = {}) {
  const P = spline(prof, rings), full = !o.arc, [a0, a1] = o.arc || [0, TAU], cols = full ? seg : seg + 1, pos = [], idx = [];
  P.forEach(([r, y], i) => { const t = i / rings; for (let j = 0; j < cols; j++) { const a = a0 + (a1 - a0) * j / seg, k = r * (1 + (o.fold ? o.fold(t) * Math.cos(a * (o.n || 8) + t * 1.4 + (o.ph || 0)) : 0)) + (o.push || 0); pos.push(Math.sin(a) * k * (o.sx || 1), y + (o.hem ? o.hem(a, t) : 0), Math.cos(a) * k * (o.sz || 1)); } });
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * cols + j, b = i * cols + (full ? (j + 1) % seg : j + 1), c = a + cols, d = b + cols; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); for (const [i, d] of [[0, -1], [rings, 1]]) if (P[i][0] < 1e-5) for (let j = 0; j < cols; j++) g.attributes.normal.setXYZ(i * cols + j, 0, d, 0); return g; // closed ends share one normal
}
/** Tube through points with radius r(t); ends close when r(0) or r(1) is 0. */
export function tube(pts, r, seg = 14, rad = 8, closed = false, flat = 1) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(...p)), closed), g = new THREE.TubeGeometry(c, seg, 1, rad, closed), p = g.attributes.position, R = typeof r === 'function' ? r : () => r;
  const f = c.computeFrenetFrames(seg, closed); for (let i = 0; i <= seg; i++) { const o = c.getPointAt(i / seg), N = f.normals[i], B = f.binormals[i]; for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j, a = j / rad * TAU, q = R(i / seg); p.setXYZ(k, o.x + (-Math.cos(a) * N.x + Math.sin(a) * B.x * flat) * q, o.y + (-Math.cos(a) * N.y + Math.sin(a) * B.y * flat) * q, o.z + (-Math.cos(a) * N.z + Math.sin(a) * B.z * flat) * q); } } return g;
}
export const rounded = r => t => r * Math.sqrt(Math.max(0, Math.min(1, Math.min(t, 1 - t) * 9)));
export const taper = (a, b, p = 1) => t => lerp(a, b, t ** p) * (t > .985 ? .2 : 1);
export function blob(rx, ry = rx, rz = rx, d = 2, noise = 0, f = 2, s = 0) { if (d === 1 && Math.max(rx, ry, rz) > .03) d = 2; if (d === 2 && Math.max(rx, ry, rz) > .09) d = 3; const g = new THREE.IcosahedronGeometry(1, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (noise ? (noise3(x * f + s, y * f, z * f) + noise3(x * f * 2.6, y * f * 2.6 + s, z * f * 2.6) * .4) * noise : 0); p.setXYZ(i, x * k * rx, y * k * ry, z * k * rz); } return g; }
export function block(w, h, d, b = .2) { const g = new THREE.BoxGeometry(w, h, d, 4, 4, 4), p = g.attributes.position, m = Math.min(w, h, d) * b, H = [w / 2 - m, h / 2 - m, d / 2 - m]; for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)], c = v.map((q, k) => clamp(q, -H[k], H[k])), l = Math.hypot(...v.map((q, k) => q - c[k])) || 1; p.setXYZ(i, ...v.map((q, k) => c[k] + (q - c[k]) / l * m)); } return g; }
export const cone = (r, h, s = 7) => new THREE.ConeGeometry(r, h, s, 2).translate(0, h / 2, 0);
/** Trim ring that follows the same fold pattern as a lathe edge. */
export function ring(r, y, th, o = {}) { const [a0, a1] = o.arc || [0, TAU], n = o.seg || 40, pts = []; for (let i = 0; i < n + (o.arc ? 1 : 0); i++) { const a = a0 + (a1 - a0) * i / n, k = r * (1 + (o.f ? o.f * Math.cos(a * (o.n || 8) + (o.t || 0) * 1.4 + (o.ph || 0)) : 0)); pts.push([Math.sin(a) * k * (o.sx || 1), y + (o.hem ? o.hem(a, o.t || 0) : 0), Math.cos(a) * k * (o.sz || 1)]); } return tube(pts, th, n * (o.fine || 1), o.rad || 6, !o.arc, o.flat || 1); }
/** Pointed leaf, slightly cupped. */
export function leaf(l, w) { const g = new THREE.PlaneGeometry(1, 1, 2, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getY(i) + .5, x = p.getX(i) * 2, k = Math.sin(u ** .8 * Math.PI) * w; p.setXYZ(i, x * k, -u * l, Math.abs(x) * k * .35 - u * u * l * .2); } g.computeVertexNormals(); return g; }

/** One coloured piece of a part. c -> c2 runs bottom to top; dye = takes the element colour (-1: no ink outline); glow = emissive. */
export function piece(g, c, o = {}) {
  g = g.clone(); g.deleteAttribute('uv'); const keep = g.index && !(g.type.includes('Tube') || g.type.includes('Box') || o.weld); if (!keep) { g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); g.computeVertexNormals(); } if (!g.index) g = mergeVertices(g);
  const m = new THREE.Matrix4().compose(V(...(o.at || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot || [0, 0, 0]))), typeof o.sc === 'number' ? V(o.sc, o.sc, o.sc) : V(...(o.sc || [1, 1, 1]))); g.computeBoundingBox(); const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y, p = g.attributes.position, n = p.count, C = new Float32Array(n * 3), kind = o.mat ?? KIND.get(c) ?? 0, F = new Float32Array(n * 4), a = new THREE.Color(c), b = new THREE.Color(o.c2 ?? c), q = new THREE.Color();
  for (let i = 0; i < n; i++) { const u = (p.getY(i) - y0) / (y1 - y0 || 1), v = 1 + noise3(p.getX(i) * 9 + 7, p.getY(i) * 9, p.getZ(i) * 9) * (o.vary ?? .07); q.copy(a).lerp(b, u).multiplyScalar(v); if (o.paint) o.paint(q, p.getX(i), p.getY(i), p.getZ(i), u); C.set([q.r, q.g, q.b], i * 3); F.set([o.dye || 0, o.glow || 0, 1, kind], i * 4); }
  g.setAttribute('tint', new THREE.BufferAttribute(C, 3)); g.setAttribute('fx', new THREE.BufferAttribute(F, 4)); if (m.determinant() < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } } g.applyMatrix4(m); return g;
}
/** dir: which way cloth bends ('up' | 'down'), L its length, mode 1 = ribbon wave instead of radial flutter. */
export const part = (n, parent, at, pieces, o = {}) => ({ n, parent, at, pieces, ...o });
export function compile(parts, outline = .014) {
  const geos = [], bone = {}; parts.forEach((p, i) => { bone[p.n] = i; if (!p.pieces.length) return; const g = mergeGeometries(p.pieces), q = g.attributes.position, K = new Float32Array(q.count * 3); for (let k = 0; k < q.count; k++) { const s = p.w ? p.w(q.getX(k), q.getY(k), q.getZ(k)) : p.dir ? clamp((p.dir === 'up' ? q.getY(k) : -q.getY(k)) / p.L, 0, 1.15) : 0; K.set([s, (p.mode || (p.over ? 1 + p.over : 0)) + (p.chain ? 10 * (1 + parts.filter((o, j) => o.chain && j < i).length) : 0), i], k * 3); } g.setAttribute('skin', new THREE.BufferAttribute(K, 3)); geos.push(g); });
  const geo = mergeGeometries(geos), at = parts.map(p => { const o = [...p.at]; for (let q = p.parent; q;) { const r = parts[bone[q]]; o[0] += r.at[0]; o[1] += r.at[1]; o[2] += r.at[2]; q = r.parent; } return o; }), P = new Float32Array(geo.attributes.position.array), S = geo.attributes.skin; let top = 0; for (let i = 0; i < S.count; i++) { const o = at[S.getZ(i)]; for (let k = 0; k < 3; k++) P[i * 3 + k] += o[k]; top = Math.max(top, P[i * 3 + 1]); }
  const ao = bakeAO(P, geo.attributes.normal.array, geo.index.array, top / 34), F = geo.attributes.fx; for (let i = 0; i < ao.length; i++) F.setZ(i, ao[i]); return { parts, bone, geo, outline, n: parts.length, chains: parts.filter(p => p.chain).length, verts: geo.attributes.position.count };
}
