// What a stroke of lightning shows and what a fire leaves standing: the skeleton of every foe, modelled bone by bone and set into the joints of the very figure that wears it.
// It moves with the figure's own movements (the place of every joint is written down once per kind, a row per moment), so ribs heave and jaws hang exactly where the body has them.
import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, clamp, cos, dot, float, floor, fract, int, ivec2, length, mix, normalize, sin, smoothstep, step, texture, textureLoad, varying, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { instanced } from './vfx.js';
import { U, nz } from './shaders.js';
import { TAU } from './util.js';
import { Pose } from '../characters/rigAnimator.js';

const { sin: sn, cos: cs, PI, hypot } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), WIDE = 30, ROWS = 2600, UPY = V(0, 1, 0);
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? V(...s) : V(s, s, s));

/* ---------- bones ---------- */
class Frame {
  constructor() { this.L = []; this.at = 0; }
  put(g, m, dark = 0) { g = g.index ? g : g.clone(); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); if (m) g.applyMatrix4(m); const n = g.attributes.position.count, k = new Float32Array(n * 2); for (let i = 0; i < n; i++) { k[i * 2] = this.at; k[i * 2 + 1] = typeof dark === 'function' ? dark(g.attributes.position, i) : dark; } const o = new THREE.BufferGeometry(); o.setIndex([...g.index.array]); o.setAttribute('position', g.attributes.position); o.setAttribute('normal', g.attributes.normal); o.setAttribute('knit', new THREE.BufferAttribute(k, 2)); this.L.push(o); return this; }
  /** A long bone from a to b: slender in the middle, two knuckles at either end. */
  long(a, b, r, knob = 1.9) {
    const l = a.distanceTo(b); if (l < .02) return this; const P = [[0, 0], [.75, .004], [1, .035], [.92, .075], [.62, .14], [.5, .3], [.46, .5], [.5, .7], [.62, .86], [.95, .925], [1, .965], [.75, .996], [0, 1]].map(([w, y]) => new THREE.Vector2(Math.max(1e-4, w * r * (w > .7 ? knob : 1.9)), y * l)), g = new THREE.LatheGeometry(P, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / l; if (y < .1 || y > .9) p.setX(i, p.getX(i) * 1.35); } g.computeVertexNormals();
    return this.put(g, new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(UPY, b.clone().sub(a).normalize()), V(1, 1, 1)));
  }
  tube(pts, r, n = 12, flat = 1) { const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, n, r, 5, false), p = g.attributes.position, q = V(); if (flat !== 1) for (let i = 0; i <= n; i++) { c.getPointAt(i / n, q); for (let j = 0; j < 6; j++) { const k = i * 6 + j; p.setY(k, q.y + (p.getY(k) - q.y) * flat); } } return this.put(g); }
  /** Vertebrae strung along a line: a drum each, with a spur behind. */
  spine(pts, n, r, back = V(0, 0, -1), taper = 0) { const c = new THREE.CatmullRomCurve3(pts), q = new THREE.Quaternion(); for (let i = 0; i < n; i++) { const u = (i + .5) / n, p = c.getPointAt(u), t = c.getTangentAt(u), k = r * (1 - taper * u); q.setFromUnitVectors(UPY, t); const m = new THREE.Matrix4().compose(p, q, V(1, 1, 1)), h = c.getLength() / n; this.put(new THREE.CylinderGeometry(k, k * 1.12, h * .72, 8), m); this.put(new THREE.ConeGeometry(k * .5, k * 2.1, 4), new THREE.Matrix4().compose(p.clone().addScaledVector(back, k * 1.5), new THREE.Quaternion().setFromUnitVectors(UPY, back.clone().addScaledVector(t, -.35).normalize()), V(1, 1, 1))); if (n < 14 && taper < .5) this.put(new THREE.CylinderGeometry(k * .22, k * .22, k * 3.6, 4).rotateZ(PI / 2), m); } return this; }
  /** Ribs about a line that runs up +y, breast towards +z; T turns the whole basket. */
  cage(y0, y1, w, d, n, r, T) {
    const s0 = this.L.length; for (let i = 0; i < n; i++) { const u = i / (n - 1), y = y0 + (y1 - y0) * u, k = Math.sin(PI * (.22 + .62 * (1 - u))) ** .8, W = w * k, D = d * (.72 + .28 * k), open = i < 2 ? .62 - i * .14 : 1, drop = (y1 - y0) * .2; for (const s of [-1, 1]) this.tube([0, .16, .34, .52, .7, .86, 1].map(q => { const a = q * open * PI * .97; return V(s * sn(a) * W + s * .012, y - drop * q * q + drop * .35, -cs(a) * D); }), r, 14, 1.5); }
    const g = new THREE.CylinderGeometry(w * .13, w * .05, (y1 - y0) * .82, 6).scale(1, 1, .45); this.put(g, M(0, (y0 + y1) / 2 + (y1 - y0) * .02, d * .98, -.06)); if (T) for (let i = s0; i < this.L.length; i++) this.L[i].applyMatrix4(T); return this;
  }
  pelvis(w, r, T) { const s0 = this.L.length; for (const s of [-1, 1]) { const g = new THREE.SphereGeometry(1, 12, 8, 0, PI).scale(w * .62, w * .62, w * .16), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, p.getZ(i) + (x * x + y * y) / w * .5); } g.computeVertexNormals(); this.put(g, M(s * w * .52, w * .16, -w * .06, -.25, s * .75, -s * .3)); this.put(new THREE.TorusGeometry(w * .3, r * .7, 6, 12), M(s * w * .32, -w * .4, w * .14, .3, s * .3)); this.put(new THREE.SphereGeometry(r * 1.7, 10, 8), M(s * w * .82, -w * .14, 0)); } this.put(new THREE.ConeGeometry(w * .3, w * .85, 6).rotateX(PI), M(0, -w * .1, -w * .22, .2, 0, 0, [1, 1, .55])); if (T) for (let i = s0; i < this.L.length; i++) this.L[i].applyMatrix4(T); return this; }
  /** A skull a hand's width of R across the temples: brow, cheekbones, hollow eyes and nose, two rows of teeth. beast: how far the snout runs out. */
  skull(R, m, beast = 0, jaw = true, open = .12) {
    const s0 = this.L.length, g = new THREE.SphereGeometry(1, 36, 26), p = g.attributes.position, K = [], G = (x, c, w) => Math.exp(-(((x - c) / w) ** 2)), eye = beast ? [.42, .12] : [.36, -.06];
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = Math.max(0, z); const ax = abs1(x);
      const pit = f > .2 ? Math.exp(-((((ax - eye[0]) / .2) ** 2 + ((y - eye[1]) / .185) ** 2) ** 1.6)) : 0, nose = f > .4 ? Math.exp(-(((x / .1) ** 2 + ((y + .36) / .15) ** 2) ** 1.4)) * (beast ? 0 : 1) : 0;
      const brow = G(y, eye[1] + .25, .1) * f * .1, cheek = G(y, -.36, .13) * G(ax, .62, .2) * .14, temple = G(y, .02, .24) * G(ax, .95, .2) * .12; let low = y < -.38 ? (y + .38) * .55 : 0;
      x *= (y < -.2 ? 1 + (y + .2) * .5 : 1) + cheek - temple; y = y * 1.02 - low * .6; z *= 1.14; if (z < 0) z *= 1.05; z += brow * 1.1 + cheek * .3 - pit * .48 - nose * .3; if (y < -.5) z -= (-.5 - y) * .4;
      if (beast && f > .1) { const k = Math.exp(-((x / .42) ** 2) - (((y + .32) / .36) ** 2)); z += k * beast * f; } p.setXYZ(i, x, y, z); K.push(Math.min(1, pit * 1.15 + nose)); }
    g.computeVertexNormals(); this.put(g, null, (_, i) => K[i]); const z0 = beast ? .62 + beast * .55 : .74, len = beast ? beast * .8 + .5 : .5;
    const row = (y, dir, w, z1, n) => { for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * 2, fang = beast && (i === 1 || i === n - 2) ? 2.1 : 1; this.put(new THREE.CylinderGeometry(.034, .046, .13 * fang, 5).scale(1, dir, .8), M(sn(a * 1.25) * w, y + dir * .05 * fang, z1 - len * (1 - cs(a * 1.25)) * 1.1)); } };
    row(-.72, -1, .34, z0, 9); if (jaw) { const J = this.L.length, w = .5, P = []; for (let i = 0; i <= 16; i++) { const a = (i / 16 - .5) * PI * 1.12; P.push(V(sn(a) * w * (abs1(a) > 1.2 ? 1.12 : 1), abs1(a) > 1.35 ? (abs1(a) - 1.35) * 1.5 : 0, cs(a) * len * 1.1 + z0 - len * 1.1 - .02)); } this.tube(P, .085, 26, 1.35); row(.03, 1, .33, z0 - .05, 8); const T = M(0, -.98, 0, open); for (let i = J; i < this.L.length; i++) this.L[i].applyMatrix4(T); }
    const T = m.clone().multiply(M(0, 0, 0, 0, 0, 0, R)); for (let i = s0; i < this.L.length; i++) this.L[i].applyMatrix4(T); return this;
  }
  hand(at, dir, r, up = V(0, 0, 1)) { const side = dir.clone().cross(up).normalize(); this.put(new THREE.IcosahedronGeometry(r * 1.5, 1), M(at.x, at.y, at.z)); for (let i = 0; i < 4; i++) { const o = (i - 1.5) * .55, a = at.clone().addScaledVector(side, o * r * 2.2).addScaledVector(dir, r * 1.4), b = a.clone().addScaledVector(dir, r * 3.2).addScaledVector(side, o * r * .8), c = b.clone().addScaledVector(dir, r * 2.4).addScaledVector(up, r * 1.5); this.long(a, b, r * .3).long(b, c, r * .25); } const t = at.clone().addScaledVector(side, -r * 1.6); return this.long(t, t.clone().addScaledVector(dir, r * 2.4).addScaledVector(up, r * 1.8).addScaledVector(side, -r * .8), r * .3); }
  foot(at, l, r) { this.put(new THREE.SphereGeometry(r * 1.5, 8, 6), M(at.x, at.y, at.z - r)); for (let i = 0; i < 4; i++) { const o = (i - 1.5) * r * 1.1, b = V(at.x + o * 1.25, at.y - r * .4, at.z + l * .6); this.long(V(at.x + o * .6, at.y, at.z), b, r * .4).long(b, V(at.x + o * 1.5, at.y - r * .7, at.z + l), r * .32); } return this; }
}
const abs1 = Math.abs;
/** A skeleton that fits a rig: read off its joints and the size of what hangs on them. */
export function skeleton(rig) {
  const G = rig.geo.attributes, N = {}, box = {}; rig.parts.forEach((p, i) => { N[p.n] = { ...p, i }; }); for (let v = 0; v < rig.verts; v++) { const n = rig.parts[G.skin.getZ(v)].n, b = box[n] ||= [9, 9, 9, -9, -9, -9]; for (let j = 0; j < 3; j++) { const q = G.position.array[v * 3 + j]; b[j] = Math.min(b[j], q); b[j + 3] = Math.max(b[j + 3], q); } }
  const F = new Frame(), used = [], on = n => { let k = used.indexOf(N[n].i); if (k < 0) k = used.push(N[n].i) - 1; F.at = k; return F; }, A = n => V(...N[n].at), kid = (n, re) => rig.parts.find(p => p.parent === n && re.test(p.n)), four = !!N.chest && !!N.thighFR, root = N.body ? 'body' : N.chest ? 'chest' : rig.parts[0].n, size = Math.max(.5, ...rig.parts.map(p => box[p.n]?.[4] || 0));
  const arms = ['armR', 'armL', 'wingR', 'wingL'].filter(n => N[n]), sh = arms.length ? N[arms[0]].at : null; let w = sh ? Math.max(.09, abs1(sh[0]) * .92) : (box[root]?.[3] || .2) * .72, head = N.head ? V(...N.head.at) : null; const thick = clampN(w * .1, .016, .05);
  // The head: as large as the eyes stand apart
  if (N.head || N.eyes) { const hn = N.head ? 'head' : N.eyes.parent || root, b = box.eyes || [-.07, 0, 0, .07, 0, 0], e = N.eyes ? A('eyes') : V(0, 0, .1); if (N.eyes && N.eyes.parent !== hn && N[N.eyes.parent]) e.add(A(N.eyes.parent)); const beast = N.jaw && four ? 1.25 : N.jaw && !N.mantle && (box.jaw[5] - box.jaw[2]) > .1 ? 1.5 : 0, R = clampN(Math.max(b[3] * (beast ? 1.35 : 1.5), .075), .07, .34); on(hn).skull(R, M(0, e.y + R * (beast ? -.05 : .16), e.z - R * (beast ? .75 : .8), beast ? -.12 : -.42), beast, true, .2); }
  if (four) { // on four legs: the back lies along z
    const T = M(0, 0, 0, PI / 2), c = N.chest.at, z = c[2]; on('hips').spine([V(0, .07, -.12), V(0, .1, z * .5), V(0, .08 + c[1], z * .96)], 9, thick * 1.1, V(0, 1, 0)); F.pelvis(w * 1.05 + .05, thick, M(0, .02, -.02, .9)); const cw = (box.chest[3]) * .74; on('chest').spine([V(0, .08, 0), V(0, .1, .1), V(0, .1, N.neck ? N.neck.at[2] : .18)], 4, thick * 1.1, V(0, 1, 0)); F.cage(-.2, .2, cw, cw * 1.05, 7, thick * .5, M(0, -.02, .02).multiply(T)); if (N.neck) on('neck').spine([V(0, 0, 0), V(0, N.head.at[1] * .55, N.head.at[2] * .4), A('head').multiplyScalar(.92)], 5, thick, V(0, 1, -.3).normalize());
  } else {
    const sy = sh ? sh[1] : head ? head.y * .8 : (box[root]?.[4] || .4) * .6, top = head || V(0, sy + .12, 0), low = N.body && N.hips ? -N.body.at[1] * .5 : 0, bird = !!N.wingR; const fat = Math.min(w * 1.02, .52), lift = Math.max(sy * 1.02, .14); on(root).spine([V(0, low, -.02), V(0, lift * .45, -fat * .4), V(0, lift * .95, -fat * .5), V(top.x, top.y * .97, top.z * .8 - .01)], bird ? 9 : 12, clampN(fat * .13, .017, .062), V(0, .15, -1).normalize());
    if (sh || N.body) F.cage(lift * .16, lift * 1.02, fat * .82, fat * .6, lift > .5 ? 8 : lift > .2 ? 7 : 5, clampN(fat * .045, .0085, .024), M(0, 0, -.01));
    if (sh) for (const s of [-1, 1]) { F.long(V(s * .02, lift * 1.03, fat * .52), V(s * abs1(sh[0]), sh[1], sh[2]), thick * .5); const g = new THREE.CircleGeometry(fat * .34, 3).toNonIndexed(); F.put(new THREE.ConeGeometry(fat * .3, fat * .62, 3).rotateX(PI).scale(1, 1, .22), M(s * fat * .56, lift * .78, -fat * .6, .12, s * -.3, s * .14)); g.dispose(); }
    const hn = N.hips ? 'hips' : root, legs = ['legR', 'legL'].filter(n => N[n]); if (!N.bell && !N.orb && hn !== root || legs.length) { on(hn).pelvis(legs.length ? clampN(abs1(N.legR.at[0]) * 1.15, .07, .3) : clampN(w * .8, .08, .2), thick); }
    if (!legs.length && N.robe && N.hips) { const hy = N.hips.at[1] * .97, x = clampN(w * .55, .06, .14); on('hips'); for (const s of [-1, 1]) { const a = V(s * x, -.03, 0), k = V(s * x * 1.15, -hy * .48, .05), f = V(s * x * 1.1, -hy * .93, -.01); F.long(a, k, thick * .62).long(k, f, thick * .52).long(k.clone().add(V(s * .03, 0, -.015)), f.clone().add(V(s * .022, 0, -.01)), thick * .3).foot(f, .13, thick * .62); } }
  }
  for (const p of rig.parts) { const n = p.n, b = box[n]; if (!b || !/^(arm|leg|thigh|shin|fore|wing|tip|claw|tail$)/.test(n) || /^legP$/.test(n)) continue; on(n); const s = Math.sign(p.at[0] || (/R$/.test(n) ? -1 : 1)), c = kid(n, /^(fore|shin|tip|hand[LR])/), r = clampN(thick * (/^(arm|leg|thigh)/.test(n) ? .8 : .66), .012, .05);
    if (/^arm\d/.test(n)) { F.spine([V(), V(b[0] + b[3] > 0 ? .03 : -.03, b[1] * .5, 0), V((b[0] + b[3]) * .5, b[1] * .96, 0)], 11, .021, V(0, 0, -1), .7); continue; }
    if (n === 'tail') { F.spine(/^/ && [V(), V(0, b[1] * .35, b[2] * .5), V(0, b[1] * .8, b[2] * .9)], 9, thick * .7, V(0, 1, 0), .75); continue; }
    if (/^claw/.test(n)) { const e = V(0, b[1] * .8, 0); F.long(V(0, .02, 0), e, r * .7); for (const o of [-1, 0, 1]) F.long(e, V(o * .035, b[1], .07), r * .4); continue; }
    if (/^(wing|tip)/.test(n)) { const x = Math.abs(b[0]) > b[3] ? b[0] : b[3], end = c ? V(...c.at) : V(x * .92, 0, b[2] * .35); F.long(V(), end, r * .75); for (let i = 0; i < 3; i++) { const u = .35 + i * .3; F.long(end.clone().multiplyScalar(u), V(x * (u + .12), 0, b[2] * (.92 - i * .16)), r * .34); } continue; }
    const flat = abs1(b[0] + b[3]) > abs1(b[1]) * 1.1, reach = flat ? (abs1(b[0]) > b[3] ? b[0] : b[3]) : b[1];
    if (c) { const e = V(...c.at); F.long(V(), e, r); if (/^hand/.test(c.n)) { on(c.n).hand(V(), V(0, -.35, 1).normalize(), .022 + r * .3); } continue; }
    if (/^(leg|shin)/.test(n)) { const f = V(0, reach + .055, 0); if (n[0] === 'l') { const k = V(0, f.y * .5, .035); F.long(V(), k, r).long(k, f, r * .85); } else F.long(V(), f, r * .9).long(V(.02, -.02, -.02), f.clone().add(V(.014, 0, -.012)), r * .42); F.foot(f, Math.max(.08, (b[5] || .1) * .8), r * .75); continue; }
    if (/^thigh/.test(n)) { F.long(V(), V(0, reach * .9, 0), r); continue; }
    const e = V(0, reach * .78, .01), hr = clampN(r * .72, .012, .034); if (/^arm/.test(n)) { const k = V(0, reach * .4, -.02); F.long(V(), k, r).long(k, e, r * .62).long(k.clone().add(V(s * r * 1.4, 0, .01)), e.clone().add(V(s * r * 1.2, 0, .01)), r * .5); } else F.long(V(), e, r * .72).long(V(s * r * 1.7, 0, .01), e.clone().add(V(s * r * 1.4, 0, .01)), r * .58); F.hand(e, V(0, -1, .1).normalize(), hr);
  }
  const geo = mergeGeometries(F.L); if (used.length > WIDE) console.warn('[bones] too many joints', used.length); return { geo, used };
}
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- on the field ---------- */
/** mode of a bone: 0 lit from within by the bolt, 1 burnt black with the fire still in the cracks, 2 bare and wet. */
const surface = (m, N, knit, wp, mode, power) => {
  const V3 = U.view, f = clamp(dot(N, V3), 0, 1), lit = clamp(dot(N, normalize(vec3(-.62, 1, .42))), 0, 1), dark = knit.oneMinus(), hum = sin(U.time.mul(151)).mul(.14).add(sin(U.time.mul(67).add(wp.y.mul(9))).mul(.12)).add(1), is = k => step(abs(mode.sub(k)), .4), n = nz(vec2(wp.x.add(wp.z.mul(.7)).mul(.9), wp.y.mul(.9))), vein = smoothstep(.02, .003, abs(n.r.sub(.5))).mul(smoothstep(.42, .62, n.b));
  const volt = mix(vec3(.015, .11, .3), vec3(.98, 1.18, 1.22), lit.mul(.55).add(f.mul(.5)).pow(1.35)).mul(dark.pow(1.6).mul(.97).add(.03)).mul(hum).mul(power), char = mix(vec3(.012, .01, .011), vec3(.1, .086, .084), lit.mul(n.g)).mul(dark.mul(.8).add(.2)).add(vec3(1.9, .34, .03).mul(vein.mul(.9).add(f.oneMinus().pow(4).mul(.16)).add(knit.pow(2).mul(.9))).mul(power)), bare = mix(vec3(.12, .05, .04), vec3(.62, .52, .4), lit.mul(.75).add(.2)).mul(dark);
  m.colorNode = volt.mul(is(0)).add(char.mul(is(1))).add(bare.mul(is(2)));
};
const CAP = 24, STRIDE = 16;
export class Bones {
  constructor(g) {
    this.g = g; this.kinds = {}; this.row = 0; this.tex = new THREE.DataTexture(new Float32Array(WIDE * 3 * ROWS * 4), WIDE * 3, ROWS, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    const m = this.mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), c = attribute('i2', 'vec4'), d = attribute('i3', 'vec4'), k = attribute('knit', 'vec2'), P0 = attribute('position', 'vec3'), N0 = attribute('normal', 'vec3'), col = int(k.x.add(.5)).mul(3), T = this.tex;
    const at = r => { const i = int(floor(r)), j = i.add(1), q = r.sub(floor(r)), R = n => mix(textureLoad(T, ivec2(col.add(n), i)), textureLoad(T, ivec2(col.add(n), j)), q), x = R(0), y = R(1), z = R(2); return [vec3(dot(x.xyz, P0).add(x.w), dot(y.xyz, P0).add(y.w), dot(z.xyz, P0).add(z.w)), vec3(dot(x.xyz, N0), dot(y.xyz, N0), dot(z.xyz, N0))]; }, A = at(b.x), B = at(b.y), C = cos(b.w), S = sin(b.w), spin = v => vec3(v.x.mul(C).add(v.z.mul(S)), v.y, v.z.mul(C).sub(v.x.mul(S))), p = mix(A[0], B[0], b.z).mul(vec3(c.x, c.y, c.x)), q = vec3(p.x.add(p.y.mul(c.z)), p.y, p.z.add(p.y.mul(c.w)));
    m.positionNode = a.xyz.add(spin(q).mul(a.w)); surface(m, normalize(varying(spin(mix(A[1], B[1], b.z)))), varying(k.y), varying(q), varying(d.x), varying(d.y));
    // A body falls to pieces from the top: bones above the line are gone
    m.maskNode = varying(q.y.div(d.w)).lessThan(varying(d.z));
  }
  /** Read once per kind, the first time one of them is about: a few milliseconds. */
  kind(name) {
    if (this.kinds[name] !== undefined) return this.kinds[name]; const sw = this.g.enemies.sw[name]; if (!sw) return null; try {
      const { geo, used } = skeleton(sw.rig), rig = sw.rig, pose = new Pose(rig), D = this.tex.image.data, r0 = this.row; if (r0 + sw.rows > ROWS) return this.kinds[name] = null; let probe = 0; for (let v = 0; v < rig.verts; v++) if (/^(body|hips|chest|orb|bell)$/.test(rig.parts[rig.geo.attributes.skin.getZ(v)].n)) { probe = v; break; }
      for (const n in sw.clips) { const c = sw.clips[n], src = sw.src[n]; for (let f = 0; f <= c.frames; f++) { src.pose(pose.reset(), f / c.frames); pose.resolve(); const up = sw.film[((c.row + f) * rig.verts + probe) * 4 + 1] - pose.skin(probe)[1], o = (r0 + c.row + f) * WIDE * 12; used.slice(0, WIDE).forEach((i, k) => { const e = pose.w[i].elements; D.set([e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13] + up, e[2], e[6], e[10], e[14]], o + k * 12); }); } }
      this.row += sw.rows; this.tex.needsUpdate = true; const I = instanced(geo, CAP, STRIDE), q = new THREE.Mesh(I.g, this.mat); q.frustumCulled = false; q.visible = false; q.castShadow = false; I.g.instanceCount = 0; this.g.scene.add(q); geo.computeBoundingBox(); return this.kinds[name] = { I, q, r0, n: 0, top: Math.max(.5, geo.boundingBox.max.y + 1), rows: sw.rows };
    } catch (e) { console.warn('[bones]', name, e); return this.kinds[name] = null; }
  }
  begin() { for (const k in this.kinds) if (this.kinds[k]) this.kinds[k].n = 0; }
  /** The same numbers the body is drawn with, so that the two never part. line: how much of it still stands, from the feet up. */
  push(name, x, y, z, s, ra, rb, k, yaw, sx, sy, roll, pitch, mode, power = 1, line = 9, h = 1) { const K = this.kind(name); if (!K || K.n >= CAP) return; const o = K.n++ * STRIDE; K.I.a.set([x, y, z, s, ra + K.r0, rb + K.r0, k, yaw, sx, sy, roll, pitch, mode, power, line, h], o); }
  end() { for (const k in this.kinds) { const K = this.kinds[k]; if (!K) continue; K.q.visible = K.n > 0; K.I.g.instanceCount = K.n; if (K.n) { K.I.buf.clearUpdateRanges(); K.I.buf.addUpdateRange(0, K.n * STRIDE); K.I.buf.needsUpdate = true; } } }
  warm() { this.kind('capling'); }
}
