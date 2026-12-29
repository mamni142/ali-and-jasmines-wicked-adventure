// Heads, hair and hands for everybody who walks the Haven: one skull whose brow, eyes, nose, cheeks, jaw and chin are drawn from a handful of numbers, eyelids that close over real eyeballs, and hair that grows from a hairline.
import * as THREE from 'three/webgpu';
import { M, V } from './props.js';
import { TAU, lerp } from '../engine/util.js';
const { sin: S, cos: C, PI, max: mx, min: mn, hypot, atan2, abs, sqrt, exp } = Math, LEATHER = 1, SKIN = 3, HAIR = 4, col = c => new THREE.Color(c), mixc = (a, b, k) => col(a).lerp(col(b), k), up = (a, b, x) => { x = mn(1, mx(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, bell = (x, w) => exp(-(x * x) / (w * w));

/** A tapering stroke through points: r(t) gives its thickness, flat squeezes it front to back. */
export function sweep(pts, r, seg = 14, rad = 8, flat = 1) {
  const k = new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(...p))), f = k.computeFrenetFrames(seg, false), P = [], I = []; for (let i = 0; i <= seg; i++) { const t = i / seg, c = k.getPointAt(t), R = mx(.0004, r(t)); for (let j = 0; j < rad; j++) { const a = j / rad * TAU, n = f.normals[i], b = f.binormals[i]; P.push(c.x + (n.x * C(a) + b.x * S(a)) * R, c.y + (n.y * C(a) + b.y * S(a)) * R, c.z + (n.z * C(a) + b.z * S(a)) * R * flat); if (i) { const q = (i - 1) * rad, w = (j + 1) % rad; I.push(q + j, q + w, i * rad + j, q + w, i * rad + w, i * rad + j); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g;
}
export const lens = (R, p = .65, end = .12) => t => R * mx(end, S(PI * t) ** p);

/** The shape of a skull, in units of its own radius. at(x, y): how far forward the face lies there. */
export function skull({ wide = 1, tall = 1.14, jaw = .04, chin = .06, cheek = .05, brow = .04, nose = [1, 1, 0], socket = 1, eyeX = .4, plump = 0 }) {
  const [len, w, hook] = nose, my = -.5 - (tall - 1) * .4, narrow = v => 1 - (.2 - jaw * .9 - plump * .1) * up(-.02, -1.05 * tall, v) + (jaw * .55 + plump * .06) * bell(v + .56 * tall, .3) - .05 * bell(v - .3, .3), ty = -.24 - hook * .06;
  const face = (X, v) => {
    const x = abs(X), t = up(.3, ty, v), ridge = (.035 + .185 * len * t ** 1.5) * up(ty - .13, ty + .02, v), wn = lerp(.062, .108 * w, up(.05, ty, v));
    return ridge * up(.52, .28, v) * bell(x, wn) + .055 * w * bell(x - .125 * w, .062 * w) * bell(v - ty + .03, .065) /* nostrils */
      - .115 * socket * bell(x - eyeX * wide, .21) * bell(v - .1, .16) + (.035 + brow) * bell(x - .3 * wide, .3) * bell(v - .36, .11) + (.02 + cheek * .9) * bell(x - .56 * wide, .24) * bell(v + .17, .2)
      - .03 * bell(x - .37 * wide, .07) * bell(v + .36, .16) + .05 * bell(x, .3) * bell(v - my, .17) - .02 * bell(x, .035) * bell(v - my - .16, .07) - .045 * bell(x, .24) * bell(v - my + .2, .06)
      + (.13 + chin * 1.1) * bell(x, .34 + jaw) * bell(v + .86 * tall, .24);
  };
  const at = (X, v) => 1.03 * sqrt(mx(.02, 1 - (X / (wide * narrow(v))) ** 2 - (v / tall) ** 2)) + face(X, v);
  /* a direction → the point of the skin that way */
  const on = (x, y, z) => { const v = y * tall, X = x * wide * narrow(v); return [X, v, z * (z < 0 ? 1.1 : 1.03) + face(X, v) * up(.02, .42, z)]; };
  return { at, on, my, narrow };
}
/** A grid over the skull, closer together where the features are. */
const grid = (nu, nv, f, keep, front = .55) => { const P = [], I = [], K = []; for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) { const t = (i / nu - .5) * TAU, a = t - front * S(t), e = -PI / 2 + PI * j / nv, q = f(S(a) * C(e), S(e), C(a) * C(e), a, e); P.push(...q); K.push(q.k ?? 1); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * nu + i, b = j * nu + (i + 1) % nu, c = a + nu, d = b + nu; if (!keep || K[a] + K[b] + K[c] + K[d] > 0) I.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; };

/** Two eyes that sit in their sockets: ball, painted iris, lids that meet in the corners, a lash line and a brow of hair. */
export function eyes(T, y, z, dx, iris, s = 1, tilt = 0, { lash = .0021, brow = 1, open = s < .8 ? .74 : .9, white = 0xe6dccf } = {}) { if (s < .01) return T;
  const J = T.J, K = T.skull, r = K?.r || .15, zf = (X, Y) => K ? K.at(X / r, (Y - K.y) / r) * r : z, R = .0375 * s, c = zf(dx, y) - R * .42, by = y + .3 * r; J.eyes = J.lids = [0, y, c]; J.brows = [0, by, c]; const ir = col(iris), dk = ir.clone().multiplyScalar(.28), lt = ir.clone().lerp(col(0xfff0d0), .32);
  for (const e of [-1, 1]) {
    const m = M(e * dx, y, c, 0, 0, e * tilt * .45, 1, 1, .86), on = (b, g, k, o, q) => T.on(b, g, q ? m.clone().multiply(q) : m, k, o), cap = (lean, dn) => new THREE.SphereGeometry(R * 1.075, 26, 12, 0, TAU, 0, PI / 2).applyMatrix4(M(0, 0, 0, dn ? PI + lean : -lean));
    on('head', new THREE.SphereGeometry(R, 24, 16), white, { bark: SKIN, vary: 0, paint: (X, Y, Z, a, b, d, i, q) => { const v = (Y - y) / R, h = up(.05, .62, v) * .55, k = 1 - h; return [q.r * k, q.g * k * (1 - .06 * abs(X - e * dx) / R), q.b * k, 0]; } });
    on('eyes', new THREE.SphereGeometry(R * 1.014, 30, 9, 0, TAU, 0, .66).rotateX(PI / 2), iris, { vary: 0, paint: (X, Y) => { const d = hypot(X - e * dx * .985, Y - y) / (R * .62), an = atan2(Y - y, X - e * dx), k = d < .4 ? col(0x060406) : lt.clone().lerp(ir, up(.42, .72, d)).lerp(dk, up(.78, .98, d)).multiplyScalar(1 + S(an * 13) * .12 - up(.1, .9, (Y - y) / (R * .6)) * .4); return [k.r, k.g, k.b, d < .4 ? 0 : .09]; } }, M(-e * dx * .015, 0, 0));
    on('eyes', new THREE.SphereGeometry(R * .13, 8, 6), 0xffffff, { glow: .9, vary: 0 }, M(-R * .17, R * .24, R * .94)); on('eyes', new THREE.SphereGeometry(R * .06, 6, 5), 0xcfe0ff, { glow: .5, vary: 0 }, M(R * .2, -R * .2, R * .97));
    on('head', cap(.5 * open), T.lid, { bark: SKIN, vary: 0 }); on('head', cap(.4 * open, 1), mixc(T.lid, 0xffd8c0, .12), { bark: SKIN, vary: 0 });
    { const L = .5 * open, q = [...Array(11)].map((_, i) => { const a = .12 + i / 10 * (PI - .24), w = R * 1.09; return [C(a) * w * e, S(a) * S(L) * w, S(a) * C(L) * w]; }); q.unshift([R * 1.12 * e, R * .1, R * .02]); on('head', sweep(q, t => lash * (1.25 - t * .7), 20, 6), 0x1a0f10, { bark: LEATHER, vary: 0 }); }
    on('lids', new THREE.SphereGeometry(R * 1.085, 22, 16), T.lid, { bark: SKIN, vary: 0 });
    if (brow) { const p = (t, h = 0) => { const X = dx + lerp(-.17, .27, t) * r, Y = by + (S(t * PI * .74) * .05 - .05 * t + tilt * .1 * (t - .5) + .035 + h) * r; return [e * X, Y, zf(X, Y) + .005]; }, b = brow * .0088 * (.6 + s * .5); T.on('brows', sweep([p(0), p(.25), p(.5), p(.75), p(1)], t => b * (1 - t * .55) * mn(1, .45 + t * 6), 16, 8, .7), null, T.brow, { bark: HAIR }); for (let i = 0; i < 7; i++) { const t = i / 7; T.on('brows', sweep([p(t, -.03), p(t + .1, .02), p(mn(1.04, t + .24), .035 - t * .02)], lens(b * .42, .7), 6, 5), null, col(T.brow).multiplyScalar(.8 + (i * 3 % 5) * .13), { bark: HAIR }); } }
  } return T;
}

/** The whole head. o: y, r, c(olour) and the numbers above. */
export function bust(T, o) {
  const { y, r, c, wide = 1, tall = 1.14, flush = 0xd8604a, iris = 0x6a4a2a, nose = [1, 1, 0], ear = 0, lip = 0xa8554a, eye = .8, tilt = 0, smile = 1, wide_ = .4, mouth = 1, neck = 1 } = o, K = skull({ ...o, eyeX: wide_ }), dark = mixc(c, 0x3a1420, .45), rose = mixc(c, flush, .5); K.y = y; K.r = r; K.o = { wide, tall }; T.skull = K; T.brow = o.hair; T.lid = mixc(c, 0x8a4a44, .16); const { my, at } = K; T.J.jaw = T.J.lip = [0, y + my * r, at(0, my) * r];
  if (neck) T.on('spine', new THREE.CylinderGeometry(.05, .078, .2, 22, 4), M(0, y - r * 1.12, -.012), c, { bark: SKIN, paint: (X, Y, Z, a, b, d, i, q) => { const k = lerp(.62, 1, up(y - r * .85, y - r * 1.35, Y)); return [q.r * k, q.g * k * .97, q.b * k, 0]; } });
  T.on('head', grid(64, 48, (x, q, z) => K.on(x, q, z).map(v => v * r)), M(0, y, 0), c, { bark: SKIN, vary: .015, paint: (X, Y, Z, a, b, d, i, q) => { const x = abs(X) / r, v = (Y - y) / r, f = up(.15, .55, Z / r), ck = bell(x - .55 * wide, .22) * bell(v + .2, .17) * .42, nt = bell(x, .14) * bell(v + .24, .1) * .3, so = bell(x - wide_ * wide, .2) * bell(v - .15, .13) * .34 + bell(x - .13 * nose[1], .03) * bell(v + .3, .035) * .6 + bell(x, .25) * bell(v - my + .19, .05) * .16 + bell(x, .2) * bell(v + .37, .05) * .2 + bell(x - .145 * nose[1], .04) * up(.2, .02, v) * up(-.32, -.2, v) * .3, un = up(-.7 * tall, -1.02 * tall, v) * .35, st = (o.stubble || 0) * up(-.2, -.42, v) * up(-.1, .5, Z / r), fr = o.freckle && f > .5 && v < .1 && v > -.32 && S(X * 310) * S(Y * 290 + X * 90) > .66 ? .22 : 0, k = col(q).lerp(rose, (ck + nt) * f).lerp(dark, mn(.8, (so + fr) * f + un)).lerp(col(0x4a4048), st * .5); return [k.r, k.g, k.b, 0]; } });
  if (mouth) { const w = r * .3 * mouth, sm = .02 * smile, p = (u, h, d) => { const X = u * w / r, vv = my + h + sm * (abs(u) ** 2.4 - .25); return [u * w, y + vv * r, at(X, vv) * r + d]; }; T.on('head', sweep([p(-1.04, .012, -.002), p(-.6, .03, 0), p(-.22, .052, .001), p(0, .036, .001), p(.22, .052, .001), p(.6, .03, 0), p(1.04, .012, -.002)], lens(r * .048, .55), 26, 9, .85), null, lip, { bark: SKIN, vary: 0 }).on('lip', sweep([p(-.86, -.012, -.002), p(-.45, -.045, 0), p(0, -.062, .001), p(.45, -.045, 0), p(.86, -.012, -.002)], lens(r * .058, .6), 22, 9, .9), null, mixc(lip, c, .22), { bark: SKIN, vary: 0 }).on('jaw', new THREE.SphereGeometry(w * .74, 18, 9), M(0, y + (my - .003) * r, at(0, my) * r - .002, 0, 0, 0, .9, .2, .12), 0x22060c, { vary: 0 }); }
  for (const e of [-1, 1]) {
    const X = wide * K.narrow(0) * r * .97; if (ear) { T.on('head', sweep([[e * r * .82, y, 0], [e * r * (1.2 + ear * .4), y + .035 * ear, -.02], [e * r * (1.4 + ear), y + .1 * ear, -.055]], t => .052 * (1 - t) ** .8 + .003, 18, 14, .62), null, c, { bark: SKIN }).on('head', sweep([[e * r * .95, y, .022], [e * r * (1.2 + ear * .4), y + .035 * ear, .006], [e * r * (1.32 + ear * .85), y + .085 * ear, -.034]], t => .031 * (1 - t) ** .8 + .002, 16, 12, .5), null, mixc(c, dark, .45), { bark: SKIN }); continue; }
    const h = r * .235, m = M(e * (X + .002), y - r * .05, -.018, 0, e * .42, e * -.1), L = p => p.map(([a, b, n = 0]) => [e * n * h, b * h, a * h]); T.on('head', new THREE.SphereGeometry(h * .82, 16, 12), m.clone().multiply(M(e * h * .1, h * .02, -h * .1, 0, 0, 0, .28, 1.1, .74)), mixc(c, dark, .5), { bark: SKIN, vary: 0 }).on('head', sweep(L([[.46, .02, .1], [.5, .5, .2], [.1, 1, .34], [-.5, .84, .44], [-.72, .25, .46], [-.5, -.35, .36], [-.12, -.85, .22], [.24, -.92, .14], [.34, -.5, .06]]), t => h * (.17 + .1 * bell(t - .84, .12)), 34, 8), m, mixc(c, flush, .16), { bark: SKIN, vary: 0 }).on('head', sweep(L([[.05, .52, .3], [-.32, .28, .34], [-.3, -.18, .3], [.02, -.42, .2]]), lens(h * .13, .6), 14, 7), m, mixc(c, flush, .22), { bark: SKIN, vary: 0 });
  }
  return eyes(T, y + r * .1, r * .9, r * wide_ * wide, iris, eye, tilt, { lash: o.lash, brow: o.brows ?? 1, open: o.open, white: o.white });
}

const LINE = [[0, .66], [.45, .64], [.85, .46], [1.12, .1], [1.28, -.12], [1.42, .1], [1.62, .3], [1.85, -.18], [2.3, -.62], [PI, -.74]], along = (L, a) => { a = abs(a); for (let i = 1; i < L.length; i++) if (a <= L[i][0]) return lerp(L[i - 1][1], L[i][1], up(L[i - 1][0], L[i][0], a)); return L.at(-1)[1]; };
/** Hair that grows out of the skull along a hairline and is combed towards one point (a knot, a crown), strand beside strand. */
export function hair(T, c, { line = LINE, thick = .1, crown = [0, .62, -.78], n = 15, groove = .022, part = 0, lift = 0, top = 9 } = {}) {
  const K = T.skull, r = K.r, q = V(...crown).normalize(), A = V(1, 0, 0), B = q.clone().cross(A), d = V(), comb = () => { const an = atan2(d.dot(A), d.dot(B)); return an * n + S(an * 5 + 1) * 1.3; }, { wide = 1, tall = 1.14 } = K.o;
  const g = grid(128, 60, (x, y, z, a) => { const p = K.on(x, y, z), v = p[1], l = along(line, a), t = up(l - .07, l + .12, v) * up(top + .1, top - .12, v); d.set(x, y, z); const near = 1 - up(.94, 1, d.dot(q)), s = abs(S(comb())) ** .7, pt = part ? bell(x - part, .03) * up(.1, .4, y) * up(-.35, .2, z) : 0, h = lerp(-.07, thick + lift * bell(z - .7, .5) * up(.4, .8, y) + (s - .6) * groove * near - pt * .07, t), o = [x, y, z].map((u, i) => (p[i] + u * h) * r); o.k = t; return o; }, 1, .25);
  return T.on('head', g, M(0, K.y, 0), c, { bark: HAIR, vary: .02, paint: (X, Y, Z, a, b, e, i, u) => { const v = (Y - K.y) / r; d.set(X / r / wide / K.narrow(v), v / tall, Z / r / (Z < 0 ? 1.1 : 1.03)).normalize(); const w = comb(), k = .6 + abs(S(w)) ** .7 * .5 + S(w * 2.7) * .09; return [u.r * k, u.g * k, u.b * k, 0]; } });
}
/** A knot of hair: the strands wind round and tuck in. */
export function knot(T, x, y, z, R, c, { n = 9, flat = .82, turn = 1.5, tip = 0 } = {}) { const m = M(x, y, z, tip); T.on('head', new THREE.SphereGeometry(R * .84, 18, 12), m.clone().multiply(M(0, 0, 0, 0, 0, 0, 1, flat, 1)), col(c).multiplyScalar(.6), { bark: HAIR }); for (let i = 0; i < n; i++) { const a = i / n * TAU, p = [...Array(9)].map((_, k) => { const t = k / 8, e = lerp(-1.25, 1.35, t), q = a + t * turn, w = R * (.9 + (i % 3) * .035); return [S(q) * C(e) * w, S(e) * w * flat, C(q) * C(e) * w]; }); T.on('head', sweep(p, t => R * (.27 - .1 * t) * mn(1, .5 + S(PI * t)), 16, 7), m, col(c).multiplyScalar(.78 + (i * 4 % 7) * .075), { bark: HAIR }); } return T; }

/** A hand at rest: palm, four fingers of their own length with a bend in each, a thumb. s: which side, so the thumb falls forward and in. */
export function hand(T, bone, x, y, z, s, c, k = 1.12) {
  const o = { bark: SKIN, vary: .02 }, nail = mixc(c, 0xffe0d0, .4), m = M(x, y, z, 0, 0, 0, k); T.on(bone, new THREE.SphereGeometry(1, 18, 14), m.clone().multiply(M(0, .004, 0, .12, 0, 0, .046, .056, .026)), c, o).on(bone, new THREE.SphereGeometry(1, 12, 10), m.clone().multiply(M(-s * .024, .004, .012, 0, 0, -s * .4, .02, .034, .018)), c, o);
  for (let i = 0; i < 4; i++) { const X = (i - 1.5) * .0215 * -s, l = [.062, .072, .067, .05][i], y0 = -.034 + abs(i - 1.3) * .003, f = X * .12; T.on(bone, sweep([[X * .92, y0 + .02, 0], [X, y0 - l * .22, .004], [X + f, y0 - l * .62, .014], [X + f, y0 - l, .032]], t => .0122 * (1 - t * .3) * (1 + .09 * bell(t - .33, .07) + .07 * bell(t - .68, .06)) * mn(1, sqrt(mx(0, (1.02 - t) * 12))), 14, 9), m, c, o).on(bone, new THREE.SphereGeometry(1, 8, 6), m.clone().multiply(M(X + f, y0 - l * .93, .0225, .9, 0, 0, .0058, .0085, .003)), nail, { bark: SKIN, vary: 0 }); }
  return T.on(bone, sweep([[-s * .02, .02, .012], [-s * .046, .002, .02], [-s * .058, -.022, .028], [-s * .056, -.046, .037]], t => .0148 * (1 - t * .28) * mn(1, sqrt(mx(0, (1.02 - t) * 12))), 12, 9), m, c, o);
}
