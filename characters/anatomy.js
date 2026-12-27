// Shared anatomy for the two heroes: a sculpted head, hair and beard shells, eyes, jointed limbs and hands.
import * as THREE from 'three/webgpu';
import { tube, blob, block, ring, lathe, piece as P } from './sculpt.js';
import { TAU, smooth, noise3, lerp } from '../engine/util.js';
const G = (x, s) => Math.exp(-(x / s) * (x / s)), sin = Math.sin, cos = Math.cos;
export const EYE = { x: .049, y: .006 };
/** One continuous head surface. o: jaw, w, h, nose, lips, brow. disp(x, y, z, X, Y, Z) moves the surface along its own direction (hair and beard shells). */
export function head(o = {}, disp, cols = 64, rows = 56) {
  const { jaw = .4, w = .126, h = .178, d = .148, nose = 1, lips = 1, brow = 1, cheek = 1, chin = 1 } = o, pos = [], idx = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j < cols; j++) {
    const v = i / rows * Math.PI, s = (j / cols) * 2 - 1, a = Math.sign(s) * Math.PI * Math.abs(s) ** 1.45, Y = -cos(v), r = sin(v), X = sin(a) * r, Z = cos(a) * r, k = smooth(.12, -1, Y); let x = X * w, y = Y * h, z = Z * d;
    x *= 1 - k * jaw; if (Z > 0) { z *= 1 - k * .12; z = Math.min(z, .137 + (z - .137) * .5); } else { z *= 1.1 - k * .62; y += .008 * (1 - Y * Y); }
    const F = smooth(.15, .62, Z), ax = Math.abs(x); if (F > 0) {
      let q = -.021 * G(ax - EYE.x, .029) * G(y - EYE.y, .02) + .009 * brow * G(ax - .045, .036) * G(y - .042, .014) + .011 * cheek * G(ax - .072, .026) * G(y + .042, .026) - .007 * G(ax - .062, .02) * G(y + .088, .024);
      const t = smooth(.036, -.05, y); q += nose * G(x, .0125 + t * .007) * (.008 + t * .029) * smooth(-.066, -.05, y) * smooth(.07, .02, y) + .009 * nose * G(ax - .015, .007) * G(y + .051, .008);
      q += lips * (.0095 * G(x, .026) * G(y + .0855, .0065) + .0115 * G(x, .022) * G(y + .1015, .0075) - .0065 * G(x, .032) * G(y + .0932, .0032)) - .006 * G(x, .03) * G(y + .117, .007) + .015 * chin * G(x, .03) * G(y + .143, .02); z += q * F;
    }
    if (disp) { const m = disp(x, y, z, X, Y, Z); x += X * m; y += Y * m; z += Z * m; } pos.push(x, y, z);
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * cols + j, b = i * cols + (j + 1) % cols, c = a + cols, e = b + cols; idx.push(a, b, c, b, e, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Depth of the sculpted face at (x, y), so lips and brows sit on the skin instead of floating or sinking. */
export const onFace = o => { const p = head(o).attributes.position; return (x, y) => { let w = 0, z = 0; for (let i = 0; i < p.count; i++) if (p.getZ(i) > .03) { const d = (p.getX(i) - x) ** 2 + (p.getY(i) - y) ** 2; if (d < 1.4e-4) { const k = 1 / (d + 2e-6); w += k; z += k * p.getZ(i); } } return w ? z / w : .1; }; };
export const lips = (F, c, c2, w = .027) => { const at = (x, y, d) => [x, y, F(x, y) + d], r = (a, e) => t => a * Math.sin(Math.PI * (t * .94 + .03)) ** e + .0008; return [P(tube([at(-w, -.0925, 0), at(-w * .45, -.0868, .0008), at(0, -.0885, .001), at(w * .45, -.0868, .0008), at(w, -.0925, 0)], r(.0052, .7), 22, 8, false, .62), c, { mat: 3, dye: -1, vary: 0 }), P(tube([at(-w * .9, -.0945, 0), at(-w * .4, -.1, .0008), at(0, -.1015, .0012), at(w * .4, -.1, .0008), at(w * .9, -.0945, 0)], r(.0066, .8), 22, 8, false, .66), c2, { mat: 3, dye: -1, vary: 0 })]; };
const mixC = (q, c, k) => { q.r = lerp(q.r, c[0], k); q.g = lerp(q.g, c[1], k); q.b = lerp(q.b, c[2], k); };
/** Painted skin: warm cheeks and nose, lip colour, shaded sockets. */
export const makeup = ({ lip, lipK = 1, blush = .3, shadow = [.2, .07, .05], shade = .35 }) => (q, x, y, z) => { if (z < .02) return; const ax = Math.abs(x); mixC(q, [q.r * 1.12, q.g * .66, q.b * .6], blush * (G(ax - .07, .026) * G(y + .035, .024) + .55 * G(x, .02) * G(y + .045, .014))); mixC(q, shadow, shade * G(ax - EYE.x, .03) * G(y - EYE.y - .013, .013)); const w = .031 * (1 - .55 * smooth(-.092, -.111, y)), m = smooth(w, w * .72, ax) * smooth(-.112, -.107, y) * smooth(-.0785 - .003 * G(x, .007), -.0835, y); mixC(q, lip, m * lipK); mixC(q, [.12, .02, .025], G(x, .028) * G(y + .0932, .0022) * .75); };
/** Eyes sit on their own part so blinking is a vertical squash. sy: openness, tilt: outer corner lift */
export const eyes = (iris, iris2, { sy = .0195, sx = .0255, r = .0128 } = {}) => [-1, 1].flatMap(s => { const X = s * EYE.x, ry = s * .3, pt = (dx, dy, dz) => [X + s * dx, dy, dz - Math.abs(dx) * .22]; return [
  P(blob(sx, sy, .012, 3), 0xe9dfd8, { dye: -1, glow: .1, vary: 0, at: [X, 0, 0], rot: [0, ry, 0], paint: (q, x, y) => { const k = .62 + .38 * smooth(sy, -sy * .2, y); q.multiplyScalar(k); } }), P(blob(r, r * 1.08, .0055, 2), iris, { dye: -1, c2: iris2, glow: .14, vary: 0, at: [X - s * .0015, -.0008, .0092], rot: [0, ry * .5, 0] }), P(blob(r * .5, r * .58, .004, 1), 0x070304, { dye: -1, vary: 0, at: [X - s * .0015, -.0006, .0128] }), P(blob(.0036, .0042, .002, 1), 0xffffff, { dye: -1, glow: 1.5, vary: 0, at: [X + .0045, .0062, .0158] }), P(blob(.0018, .002, .0015, 1), 0xffffff, { dye: -1, glow: .8, vary: 0, at: [X - .0052, -.0055, .0155] })]; });
export const lids = (skin, { sy = .0195, tilt = .003, lash = .0034, wing = 0, col = 0x0c0608 } = {}) => [-1, 1].flatMap(s => { const X = s * EYE.x, pt = (dx, dy, dz) => [X + s * dx, EYE.y + dy, dz]; return [
  P(tube([pt(-.027, -.002, .121), pt(-.013, sy * .8, .1295), pt(.004, sy + .0015, .1285), pt(.019, sy * .66 + tilt, .119), pt(.03 + wing * .4, tilt + wing * .3, .105 - wing * .3)], t => lash * (.55 + t * .7) * (t > .9 ? 1 - (t - .9) * 6 : 1), 14, 6), col, { dye: -1, vary: 0 }), P(tube([pt(-.026, .003, .1205), pt(-.012, sy * .95 + .004, .1275), pt(.005, sy + .0065, .126), pt(.022, sy * .7 + .005 + tilt, .1135)], .0048, 12, 6), skin, { dye: -1, vary: 0, mat: 3 }), P(tube([pt(-.024, -.006, .121), pt(0, -sy - .0012, .124), pt(.024, -.004 + tilt * .5, .111)], .0012, 10, 5), col, { dye: -1, vary: 0 })]; });
export const brows = (c, { y = .037, arch = .006, w = .0052, inner = 0 } = {}, F = () => .13) => [-1, 1].map(s => P(tube([[.019, EYE.y + y - .004 - inner], [.036, EYE.y + y + arch * .6], [.056, EYE.y + y + arch], [.077, EYE.y + y - .004]].map(([x, q]) => [s * x, q, F(s * x, q) + .003]), t => w * (.75 + Math.sin(t * 2.4) * .45) * (1 - t * .72), 12, 6, false, .7), c, { dye: -1, mat: 2 }));
export const ear = (s, c, c2) => [P(blob(.012, .03, .02, 2), c, { c2, at: [s * .124, -.004, -.012], rot: [-.15, s * .35, 0] }), P(blob(.007, .017, .01, 1), 0x9a5a3c, { mat: 3, dye: -1, at: [s * .133, -.001, -.004], rot: [-.15, s * .35, 0] })];

/** Upper limb segment ending in a rounded joint, muscle bulge included. */
export const limb = (L, r0, r1, bulge = 0, bend = 0) => tube([[0, .02, 0], [0, -L * .33, bend * .6], [0, -L * .66, bend], [0, -L - .012, 0]], t => lerp(r0, r1, t) + sin(t * Math.PI) * bulge, 12, 12);
export function hand(s, c, c2, k = 1) { // relaxed grip around the local y axis at z = .03
  const at = [0, 0, 0], f = [-1.5, -.5, .5, 1.5].map(i => P(tube([[i * .0135 * k, -.038 * k, .002], [i * .0142 * k, -.066 * k, .012 * k], [i * .0138 * k, -.07 * k, .036 * k], [i * .013 * k, -.05 * k, .047 * k]], t => .0092 * k * (1 - t * .28) * (t > .94 ? .6 : 1), 8, 7), c, { c2, at }));
  return [P(blob(.031 * k, .036 * k, .0165 * k, 2), c, { c2, at: [0, -.02 * k, .003] }), ...f, P(tube([[-s * .024 * k, -.008 * k, .008 * k], [-s * .034 * k, -.028 * k, .026 * k], [-s * .018 * k, -.044 * k, .045 * k]], t => .0108 * k * (1 - t * .3), 7, 7), c, { c2, at })];
}
/** Boot shaft with folds and a turned cuff, hanging from the knee. The foot below it is a joint of its own. */
export const boot = (L, c, c2, trim, trim2, slim = 1) => [
  P(lathe([[.05 * slim, -L + .03], [.0465 * slim, -L + .1], [.054 * slim, -L * .55], [.066 * slim, -L * .2], [.071 * slim, -L * .1]], 24, 14, { n: 3, fold: t => .05 * sin(t * 24) * (1 - t) }), c, { c2 }), P(lathe([[.071 * slim, -L * .24], [.079 * slim, -L * .15], [.083 * slim, -L * .06], [.07 * slim, -L * .055]], 24, 6), c2, { c2: trim }), P(ring(.081 * slim, -L * .06, .006, { seg: 22 }), trim2)
];
/** Foot around the ankle: ball .08 ahead, sole .063 below. */
export const foot = (c, c2, trim, trim2, slim = 1) => [
  P(blob(.052 * slim, .05, .056 * slim, 3), c, { c2, at: [0, .004, -.004] }), P(tube([[0, 0, -.05], [0, -.012, .005], [0, -.024, .065], [0, -.031, .128]], t => (.0475 - t * .011) * slim * Math.sqrt(Math.min(1, Math.min(t * 7 + .3, (1 - t) * 5 + .05))), 16, 14), c, { c2 }),
  P(block(.08 * slim, .02, .2, .48), 0x1a0f12, { at: [0, -.053, .035] }), P(block(.056 * slim, .034, .05, .35), 0x1a0f12, { at: [0, -.046, -.04] }), P(ring(.0525 * slim, .03, .0075, { seg: 18, flat: .6 }), trim), P(block(.026, .026, .012), trim2, { at: [0, .03, .056 * slim] })
];

/** Deep cowl: a drooping shell opened toward +z, with lining, gilded edge and nothing but shadow inside. */
export function hood({ w = .172, h = .2, d = .178, open = .8, peak = .03, tip = 0, lean = .03, c = 0x8c8c8c, c2 = 0xc4c4c4, lining = 0x1a0f22, trim = 0xc9892e, trim2 = 0xf0c25c } = {}) {
  const N = 44, R = 22, at = (t, j, k = 1) => { const f = j / N * TAU, up = Math.max(0, sin(f)), dn = Math.max(0, -sin(f)), th0 = open * (1 - .16 * Math.abs(cos(f)) + .1 * dn), th = lerp(th0, Math.PI, t), s = sin(th), rip = (.011 * sin(f * 7 + t * 3) + .007 * sin(f * 13 + 1)) * smooth(0, .3, t) * smooth(1, .8, t), r = s * k + rip; let x = cos(f) * r * w, y = sin(f) * r * h, z = cos(th) * d * k; y += peak * up * up * smooth(.75, .1, t); z += lean * up * smooth(.35, 0, t); y -= .05 * dn * smooth(0, .5, t); x *= 1 + .1 * dn - .26 * up * smooth(.45, 0, t); const q = smooth(.62, 1, t); y += q * tip * .32; z -= q * q * tip; return [x, y, z]; };
  const shell = (k, flip) => { const P = [], I = []; for (let i = 0; i <= R; i++) for (let j = 0; j < N; j++) P.push(...at(i / R, j, k)); for (let i = 0; i < R; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + (j + 1) % N, e = a + N, g = b + N; flip ? I.push(a, b, e, b, g, e) : I.push(a, e, b, b, e, g); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
  return [P(shell(1, false), c, { c2, dye: 1 }), P(shell(.93, true), lining, { dye: -1, vary: .05 }), P(tube([...Array(N / 2)].map((_, j) => at(0, j * 2, .985)), .0082, 66, 6, true), trim, { c2: trim2 }), P(tube([...Array(17)].map((_, i) => at(.02 + i / 16 * .9, N / 4, 1.012)), .0048, 40, 6), trim, { c2: trim2 }), P(tube([...Array(N / 2)].map((_, j) => at(.13, j * 2, 1.008)), .0034, 66, 6, true), trim, { c2: trim2 }), P(blob(w * .84, h * .86, d * .6, 3), 0x08060d, { dye: -1, vary: 0, mat: 6 })];
}
/** Two burning slivers in the dark. slant > 0 lifts the outer corner. */
export const embersEyes = ({ x = .047, sx = .025, sy = .0125, slant = .3, lash = 0 } = {}) => [-1, 1].flatMap(s => { const cut = blob(sx, sy, .006, 3), p = cut.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / sx * s; p.setY(i, p.getY(i) * (p.getY(i) > 0 ? .5 + .22 * u : 1) + u * u * .002); } cut.computeVertexNormals(); return [P(cut, 0xffa844, { c2: 0xffe2a6, dye: -1, glow: 1.75, vary: 0, at: [s * x, 0, -Math.abs(x) * .1], rot: [0, s * .25, s * slant] }), ...(lash ? [P(tube([[s * (x + sx * .72), sy * .5, -.002], [s * (x + sx * 1.35), sy * 1.5, -.006]], t => .0034 * (1 - t * .8), 5, 5), 0xffb860, { dye: -1, glow: 1.1, vary: 0 })] : [])]; });
