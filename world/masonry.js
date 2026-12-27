// Dressed stone, boards and slate for things one can walk into. The shapes are plain solids; courses, joints and wear are cut into them by the shader, which reads the place on the wall (in metres) from `axis`.
import * as THREE from 'three/webgpu';
import { M, V, slab } from './props.js';
const { sin, cos, PI, min, max, abs, hypot, round } = Math, TAU = PI * 2;
export const ASHLAR = 20, FLAGS = 21, BOARDS = 22, SLATE = 23, RUG = 24, PLASTER = 25, GLASS = 26;
const finish = (P, N, Q, A, I) => { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['rim', Q, 4], ['axis', A, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setAttribute('tone', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3).fill(1), 1)); g.setIndex(I); g.userData.mass = true; return g; };
/** A squared block from corner to corner. Faces are gridded so that shade can settle in the corners of a room. `skip`: faces nobody will ever see, by letter (n s e w t b). */
export function block(x0, y0, z0, x1, y1, z1, type = ASHLAR, { step = .8, skip = '', uv0 = [0, 0] } = {}) {
  const P = [], N = [], Q = [], A = [], I = [], F = [['e', [1, 0, 0], [0, 0, -1], [0, 1, 0]], ['w', [-1, 0, 0], [0, 0, 1], [0, 1, 0]], ['s', [0, 0, 1], [1, 0, 0], [0, 1, 0]], ['n', [0, 0, -1], [-1, 0, 0], [0, 1, 0]], ['t', [0, 1, 0], [1, 0, 0], [0, 0, -1]], ['b', [0, -1, 0], [1, 0, 0], [0, 0, 1]]];
  const lo = [x0, y0, z0], hi = [x1, y1, z1], c = lo.map((v, i) => (v + hi[i]) / 2), h = lo.map((v, i) => (hi[i] - v) / 2), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], ab = a => a.map(abs);
  for (const [k, n, u, v] of F) { if (skip.includes(k)) continue; const hu = dot(ab(u), h), hv = dot(ab(v), h), hn = dot(ab(n), h), cut = H => { const L = [-H], e = min(.12, H * .5), m = max(1, round((H - e) * 2 / step)); for (let i = 0; i <= m; i++) L.push(-H + e + (H - e) * 2 * i / m); L.push(H); return L; }, U = cut(hu), W = cut(hv), o = P.length / 3;
    for (const b of W) for (const a of U) { const p = [0, 1, 2].map(i => c[i] + n[i] * hn + u[i] * a + v[i] * b), du = hu - abs(a), dv = hv - abs(b), r = min(du, dv), side = du < dv ? u.map(q => q * Math.sign(a)) : v.map(q => q * Math.sign(b)); P.push(...p); N.push(...n); const l = 1 / Math.SQRT2; Q.push(min(r, .5), (n[0] + side[0]) * l, (n[1] + side[1]) * l, (n[2] + side[2]) * l); A.push(type, dot(p, u) + uv0[0], dot(p, v) + uv0[1]); }
    const w = U.length; for (let j = 0; j < W.length - 1; j++) for (let i = 0; i < w - 1; i++) { const q = o + j * w + i; I.push(q, q + 1, q + w + 1, q, q + w + 1, q + w); } }
  return finish(P, N, Q, A, I);
}
/** A round of masonry turned on its own axis: rings of [radius, height]. Sharp corners stay sharp. */
export function drum(rings, type = ASHLAR, { n = 40, a0 = 0, a1 = TAU, inside = false } = {}) {
  const P = [], N = [], Q = [], A = [], I = [], full = a1 - a0 > TAU - .01, s = inside ? -1 : 1; let run = 0;
  for (let j = 0; j < rings.length - 1; j++) { const [r0, y0] = rings[j], [r1, y1] = rings[j + 1], L = hypot(r1 - r0, y1 - y0); if (L < 1e-4) continue; const nr = (y1 - y0) / L * s, ny = -(r1 - r0) / L * s, m = max(1, round(L / .8)), o = P.length / 3, rr = max(r0, r1, .4), turns = type === SLATE ? round(TAU * rr / .36) * .36 : TAU * rr;
    for (let k = 0; k <= m; k++) for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, t = k / m, r = r0 + (r1 - r0) * t, e = min(t, 1 - t) * L; P.push(cos(a) * r, y0 + (y1 - y0) * t, -sin(a) * r); N.push(cos(a) * nr, ny, -sin(a) * nr); Q.push(min(e, .5) + (type === SLATE ? .3 : .02), cos(a) * nr * .7, ny * .7 + (t > .5 ? .5 : -.2), -sin(a) * nr * .7); A.push(type, a / TAU * turns, run + t * L); }
    const w = n + 1; for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) { const q = o + k * w + i; inside ? I.push(q, q + w + 1, q + 1, q, q + w, q + w + 1) : I.push(q, q + 1, q + w + 1, q, q + w + 1, q + w); } run += L; }
  return finish(P, N, Q, A, I);
}
/** One stone of an arch: a bevelled wedge, cut to the curve. */
export function wedge(r0, r1, a0, a1, d, bevel = .035) {
  const s = new THREE.Shape(), g = .012 / r0, b = bevel; s.moveTo(cos(a0 + g) * (r0 + b), sin(a0 + g) * (r0 + b)); const n = 3; for (let i = 0; i <= n; i++) { const a = a0 + g + (a1 - a0 - 2 * g) * i / n; s.lineTo(cos(a) * (r1 - b), sin(a) * (r1 - b)); } for (let i = n; i > 0; i--) { const a = a0 + g + (a1 - a0 - 2 * g) * i / n; s.lineTo(cos(a) * (r0 + b), sin(a) * (r0 + b)); }
  return new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b * .8, bevelThickness: b, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, -d / 2 + b);
}
/** An arch of wedges over an opening `w` wide, springing at `y`: a round one, or `point` > 0 for a gothic one. */
export function arch(B, { x = 0, y, z, w, thick = .45, d = .9, n = 9, c, c2, key = 1.25, point = 0, moss = .2 }) {
  if (!point) { for (let i = 0; i < n; i++) { const a = PI * i / n, k = i === (n - 1) / 2; B.add(wedge(w / 2, w / 2 + thick * (k ? key : 1), a, a + PI / n, d * (k ? 1.18 : 1)), M(x, y, z), i % 2 ? c : c2, { disp: .012, moss, seed: i }); } return; }
  const R = w / 2 * (1 + point), off = R - w / 2, top = Math.acos(off / R), m = n / 2 | 0; for (const s of [-1, 1]) for (let i = 0; i < m; i++) { const a = top * i / m, b = top * (i + 1) / m; B.add(wedge(R, R + thick, a, b, d), M(x - s * off, y, z, 0, s < 0 ? PI : 0), i % 2 ? c : c2, { disp: .012, moss, seed: i }); } const h = Math.sqrt(R * R - off * off); B.add(new THREE.ExtrudeGeometry(new THREE.Shape([[-.2, -.12], [.2, -.12], [.34, thick * 1.35], [0, thick * 1.6], [-.34, thick * 1.35]].map(p => new THREE.Vector2(...p))), { depth: d * 1.1, bevelEnabled: true, bevelSize: .03, bevelThickness: .04, bevelSegments: 2 }).translate(0, 0, -d * .55), M(x, y + h, z), c, { disp: .01, moss });
}
/** Fluted column on a stepped plinth with a spreading capital. */
export function pier(B, x, z, y0, y1, r, c, c2, moss = .07) {
  const h = y1 - y0, k = r / .3, n = 44, part = (R, y, col = c) => B.add(drum(R.map(p => [p[0] * r, p[1] * k]), PLASTER, { n }), M(x, y, z), col, { moss }), f = .56 * k, t = .52 * k;
  part([[0, .16], [1.8, .16], [1.8, 0]].reverse(), y0, c2); part([[1.8, 0], [1.8, .15], [1.72, .18], [1.5, .18], [1.5, .27], [1.56, .31], [1.56, .36], [1.46, .41], [1.2, .43], [1.2, .47], [1.3, .5], [1.24, .56], [.9, .56]], y0);
  part([[.9, 0], [1.16, 0], [1.2, .05], [1.12, .09], [1.02, .1], [1.05, .17], [1.3, .3], [1.62, .38], [1.72, .38], [1.72, .52], [0, .52]], y1 - t);
  const g = new THREE.CylinderGeometry(r * .93, r * 1.04, h - f - t, 72, 6, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), q = 1 - .13 * abs(sin(a * 6)) ** .6; p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); } B.add(g, M(x, y0 + f + (h - f - t) / 2, z), c, { disp: .004, moss, vary: .06 });
}
/** Teeth along the top of a wall. */
export function merlons(B, x0, z0, x1, z1, y, c, { n, w = .72, h = .62, t = .5, moss = .5, cap = c } = {}) { const L = hypot(x1 - x0, z1 - z0), k = n || max(1, round(L / 1.35)), a = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i < k; i++) { const u = (i + .5) / k; B.add(block(-w / 2, 0, -t / 2, w / 2, h, t / 2, ASHLAR, { skip: 'b', uv0: [i * 3.1, 0] }), M(x0 + (x1 - x0) * u, y, z0 + (z1 - z0) * u, 0, a), c, { moss }).add(block(-w / 2 - .05, h, -t / 2 - .05, w / 2 + .05, h + .1, t / 2 + .05, PLASTER), M(x0 + (x1 - x0) * u, y, z0 + (z1 - z0) * u, 0, a), cap, { moss: min(1, moss * 1.6) }); } }
/** Pointed window with leaded panes, lit from behind; `n` faces out along +z of m. */
export function lancet(B, m, w, h, c, stone, deep = .32) {
  const s = new THREE.Shape(), r = w / 2, H = h - w * .8; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, H); s.quadraticCurveTo(r, H + w * .5, 0, h); s.quadraticCurveTo(-r, H + w * .5, -r, H); const g = new THREE.ShapeGeometry(s, 8), p = g.attributes.position, n = p.count, C = new Float32Array(n * 3), Q = new Float32Array(n * 4), T = new Float32Array(n).fill(1), N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { C.set([GLASS, p.getX(i), p.getY(i)], i * 3); Q.set([9, 0, 0, 1], i * 4); N[i * 3 + 2] = 1; } g.setAttribute('axis', new THREE.BufferAttribute(C, 3)); g.setAttribute('rim', new THREE.BufferAttribute(Q, 4)); g.setAttribute('tone', new THREE.BufferAttribute(T, 1)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.userData.mass = true; B.add(g, m, c, { glow: 1 });
  // The glass lies deep: a splayed inner jamb, then an outer order, a bar of stone and one across, a hood above and a sill on two corbels below
  const ring = (a, b, d, z, col) => { const pt = k => s.getPoints(8).map(p => new THREE.Vector2(p.x * k, p.y * (1 + (k - 1) * .3) - (k - 1) * .19)), o = new THREE.Shape(pt(b)); o.holes.push(new THREE.Path(pt(a))); B.add(new THREE.ExtrudeGeometry(o, { depth: d, bevelEnabled: true, bevelSize: .02, bevelThickness: .025, bevelSegments: 1 }), m.clone().multiply(M(0, 0, z)), col, { moss: .1 }); }, q = (g, x, y, z) => B.add(g, m.clone().multiply(M(x, y, z)), stone, { moss: 0, disp: .003 });
  ring(1, 1.2, deep * .55, -.04, stone); ring(1.17, 1.44, deep, -.04, stone); q(slab(.055, H + w * .28, .08, .018), 0, (H + w * .28) / 2, .05); q(slab(w, .05, .07, .016), 0, H * .62, .045);
  B.add(block(-w * .92, -.15, -.05, w * .92, -.03, deep + .16, PLASTER), m, stone, { moss: .1 }).add(slab(w * 1.6, .07, deep + .08, .02), m.clone().multiply(M(0, -.18, deep / 2)), stone, { moss: 0 }); for (const x of [-1, 1]) q(slab(.13, .17, deep * .7, .035), x * w * .55, -.29, deep * .33);
}
