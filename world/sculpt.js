// Stone as one mass. A rock is described as a solid (leaning columns with chamfered faces, beds of different hardness, joints split open by frost), and the surface is then drawn over it as an even skin.
// Normals, hollows and worn crests are read from the solid itself, so they are finer than the mesh.
import * as THREE from 'three/webgpu';
import { rng, noise3, TAU, clamp } from '../engine/util.js';
const { exp, abs, min, max, floor, hypot, sqrt, cos, sin } = Math;
export const smax = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * .25; }, smin = (a, b, k) => -smax(-a, -b, k), step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Beds of uneven thickness: how far each stands out, with a rounded lip above and a shadowed seam below. */
function strata(R, thick, out) {
  const at = [-9], push = [0], hard = [.5]; for (let y = -1.2; y < 9;) { y += thick * (.55 + R() * .95); at.push(y); push.push((R() - .5) * 2 * out); hard.push(R()); } let i = 0;
  const f = y => { while (i > 0 && y < at[i]) i--; while (i < at.length - 2 && y >= at[i + 1]) i++; const h = at[i + 1] - at[i], u = y - at[i], v = h - u, e = min(h * .3, thick * .3), a = push[i], b = i ? push[i - 1] : 0; f.tone = hard[i]; f.seam = exp(-((min(u, v) / (thick * .1)) ** 2)); return b + (a - b) * step(0, e, u) - out * .75 * f.seam; }; return f;
}
/** columns: [x, z, radius, height, lean] · joints: [angle, offset, width, depth, lit] */
export function mass({ seed = 1, columns, joints = [], bed = .5, out = .1, tilt = [.12, .05], flare = .45, rough = .1, cell = .13, kind = 0, sink = .35, round = .16 }) {
  const R = rng(seed), S = strata(R, bed, out), C = columns.map(([x, z, r, h, lean = 0]) => { const n = 6 + (R() * 2 | 0), a0 = R() * TAU, la = R() * TAU; return { x, z, r, h, lx: cos(la) * lean, lz: sin(la) * lean, cut: [(R() - .5) * .5, (R() - .5) * .4], F: [...Array(n)].map((_, i) => { const a = a0 + (i + (R() - .5) * .45) / n * TAU; return [cos(a), sin(a), r * (.82 + R() * .26), (R() - .35) * .16]; }) }; }), J = joints.map(([a, o, w, d, lit = 1], i) => ({ a: cos(a), b: sin(a), o, w, d, lit, s: i * 7.3 + seed }));
  let cr = 9, lit = 0;
  const f = (x, y, z) => {
    const wx = x + noise3(y * .5 + seed, z * .4, 3) * .3, wz = z + noise3(x * .4, y * .5, seed + 9) * .3, foot = flare * exp(-max(0, y + .1) / .3); let d = 9;
    for (const c of C) { const px = wx - c.x - c.lx * y, pz = wz - c.z - c.lz * y; let q = -9; for (const [a, b, r, k] of c.F) q = smax(q, a * px + b * pz - r + y * k * c.r / c.h - foot * c.r * .7, round * c.r + .06); q += .3 * c.r * max(0, y / c.h) ** 2.2; q = smax(q, y - c.h - px * c.cut[0] - pz * c.cut[1], .34 * c.r + .1); d = smin(d, q, .22); }
    const yb = y + x * tilt[0] + z * tilt[1] + noise3(x * .55, y * .3 + seed, z * .55) * .3, top = step(.2, .9, y); d -= S(yb) * (.55 + top * .45);
    d += noise3(x * 1.1 + seed, y * 1.4, z * 1.1) * rough * 1.2 + noise3(x * 3.1, y * 3.6 + seed, z * 3.1) * rough * .42 + abs(noise3(x * 2, y * .7, z * 2 + seed)) * rough * .5; cr = 9; lit = 0;
    for (const j of J) { const c = j.a * x + j.b * z - j.o + noise3(j.s, y * .9, 1) * .34 + noise3(j.s + 5, y * 2.6, 4) * .11 + noise3(x * 1.7, y * 1.7, z * 1.7 + j.s) * .1, g = exp(-((c / j.w) ** 2)), m = step(-.25, .5, y); d += j.d * g * (.4 + m * .6); if (abs(c) < abs(cr)) { cr = c; lit = j.lit * g ** .5; } }
    return max(d, -y - sink);
  };
  // the skin: one point in every cell the surface runs through
  const b = [9, -sink - cell, 9, -9, 0, -9]; for (const c of C) { const e = c.r * (1.3 + flare * .8) + .35, l = c.h; b[0] = min(b[0], c.x - e + min(0, c.lx * l)); b[3] = max(b[3], c.x + e + max(0, c.lx * l)); b[2] = min(b[2], c.z - e + min(0, c.lz * l)); b[5] = max(b[5], c.z + e + max(0, c.lz * l)); b[4] = max(b[4], c.h + c.r * .5 + .3); }
  return skin(f, b, cell, { kind, seen: () => [cr, lit, S.tone, S.seam] });
}
/** An even skin over any solid f (below 0 inside) within the box b = [x0, y0, z0, x1, y1, z1]. */
export function skin(f, b, cell, { kind = 2, seen = () => [2, 0, .5, 0] } = {}) {
  const nx = ((b[3] - b[0]) / cell | 0) + 3, ny = ((b[4] - b[1]) / cell | 0) + 3, nz = ((b[5] - b[2]) / cell | 0) + 3, D = new Float32Array(nx * ny * nz), id = new Int32Array(D.length).fill(-1), P = [], ix = [], at = (i, j, k) => i + nx * (j + ny * k), sx = nx, sz = nx * ny;
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) D[at(i, j, k)] = f(b[0] + i * cell, b[1] + j * cell, b[2] + k * cell);
  const O = [0, 1, sx, sx + 1, sz, sz + 1, sz + sx, sz + sx + 1], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const q = at(i, j, k); let s = 0; for (const o of O) s += D[q + o] < 0 ? 1 : 0; if (!s || s === 8) continue; let X = 0, Y = 0, Z = 0, n = 0; for (const [a, c] of E) { const u = D[q + O[a]], v = D[q + O[c]]; if (u < 0 === v < 0) continue; const t = u / (u - v); X += (a & 1) + t * ((c & 1) - (a & 1)); Y += (a >> 1 & 1) + t * ((c >> 1 & 1) - (a >> 1 & 1)); Z += (a >> 2) + t * ((c >> 2) - (a >> 2)); n++; } id[q] = P.length / 3; P.push(b[0] + (i + X / n) * cell, b[1] + (j + Y / n) * cell, b[2] + (k + Z / n) * cell); }
  const quad = (a, c, d, e, flip) => { if (a < 0 || c < 0 || d < 0 || e < 0) return; flip ? ix.push(a, d, c, a, e, d) : ix.push(a, c, d, a, d, e); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = at(i, j, k), u = D[q] < 0; if (u !== D[q + 1] < 0) quad(id[q - sx - sz], id[q - sz], id[q], id[q - sx], !u); if (u !== D[q + sx] < 0) quad(id[q - 1 - sz], id[q - sz], id[q], id[q - 1], u); if (u !== D[q + sz] < 0) quad(id[q - 1 - sx], id[q - sx], id[q], id[q - 1], !u); }
  const n = P.length / 3, N = new Float32Array(n * 3), RIM = new Float32Array(n * 4), AX = new Float32Array(n * 3), TONE = new Float32Array(n), h = cell * .35;
  for (let i = 0; i < n; i++) { let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; const v = f(x, y, z); let gx = f(x + h, y, z) - f(x - h, y, z), gy = f(x, y + h, z) - f(x, y - h, z), gz = f(x, y, z + h) - f(x, y, z - h); const l = hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; const k = clamp(v / max(.5, l / (2 * h)), -cell * .5, cell * .5); x -= gx * k; y -= gy * k; z -= gz * k; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; N.set([gx, gy, gz], i * 3);
    const open = clamp(f(x + gx * .13, y + gy * .13, z + gz * .13) / .13, 0, 1.4) * .5 + clamp(f(x + gx * .34, y + gy * .34, z + gz * .34) / .34, 0, 1.3) * .5, crest = clamp(1.05 + f(x - gx * .12, y - gy * .12, z - gz * .12) / .12, 0, 1); f(x, y, z); RIM.set([.13 - crest * .3 > 0 ? .13 - crest * .3 + .02 : .005, gx, gy, gz], i * 4); const [cr, lit, tone, seam] = seen(); AX.set([10 + clamp(cr, -2, 2), lit * (kind === 2 ? 1 : step(-.1, .35, y)), kind], i * 3); TONE[i] = clamp(.22 + open * .82, .16, 1.12) * (.72 + tone * .52) * (1 - seam * .22); }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', new Float32Array(P), 3], ['normal', N, 3], ['rim', RIM, 4], ['axis', AX, 3], ['tone', TONE, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, s)); g.setIndex(ix); g.userData.mass = true; return g;
}

const cache = new Map(), one = (k, f) => cache.get(k) || cache.set(k, f()).get(k);
/** A boulder about its own middle, `r` its rough radius: ten shapes, each cut once and scaled. */
export function boulder(r, seed, flatY = .78) {
  const s = abs(floor(seed * 7.13)) % 10, big = r > .55, g = one(`${s}${big}`, () => { const R = rng(900 + s * 31), q = mass({ seed: 40 + s * 13, columns: [[0, 0, .86, 1.15 + R() * .25, .08], [(R() - .5) * .9, .4 + R() * .3, .5, .5 + R() * .3, 0]], joints: [[R() * TAU, (R() - .5) * .3, .07, .16]], bed: .34, out: .055, flare: .24, rough: .07, cell: big ? .13 : .22, kind: 2, sink: .2, round: .3, tilt: [(R() - .5) * .5, (R() - .5) * .3] }); q.translate(0, -.62, 0); return q; }), o = g.clone(); o.scale(r * 1.12, r * 1.2 * flatY / .78, r * 1.05); o.userData.mass = true; return o;
}
const PB = [0, 1, 2, 3].map(() => null);
/** Rubble shed round a foot: small worn stones, larger the nearer they lie. */
export function talus(B, M, R, foot, n, colors, moss = .5) {
  for (let i = 0; i < n; i++) { const a = i * 2.39996 + R() * .5, k = R() ** 1.6, s = (.045 + R() ** 2 * .15) * (1.5 - k), [x, z] = foot(a, .98 + k * .42), w = i % 4, g = PB[w] || (PB[w] = (() => { const q = new THREE.IcosahedronGeometry(1, 2), p = q.attributes.position; for (let j = 0; j < p.count; j++) { const X = p.getX(j), Y = p.getY(j), Z = p.getZ(j), e = .84 + noise3(X * 1.2 + w * 9, Y * 1.2, Z * 1.2) * .5; p.setXYZ(j, X * e * 1.25, Y * e * .72, Z * e); } return q; })()); B.add(g, M(x, s * .22, z, (R() - .5) * .5, R() * 6, (R() - .5) * .5, s), colors[i % colors.length], { moss, vary: .14 }); }
}
