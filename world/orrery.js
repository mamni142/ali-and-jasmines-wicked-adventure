// The heart of the Sunken Astral Ruins: a gimbal of engraved gold rings carrying cut stones around a cluster of crystal with a star inside.
import * as THREE from 'three/webgpu';
import { attribute, varying, texture, positionWorld, normalWorld, uniform, vec2, vec3, vec4, float, smoothstep, mix, step, sin, cos, exp, fract, floor, abs, length, dot, cross, normalize, reflect, max, min, cameraViewMatrix, transformDirection } from 'three/tsl';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { U, noiseTex, PREMULT, ridge, SHRINE } from '../engine/shaders.js';
import { rng, TAU } from '../engine/util.js';
const { sin: sn, cos: cs, PI, hypot } = Math, KEY = normalize(vec3(-.62, 1, .42)), H = .1, T = .036;

/* ---------- shapes ---------- */
const sub = (a, b) => a.map((v, i) => v - b[i]), dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => hypot(...a) || 1;
/** Flat faces (3 or 4 corners each); every vertex knows its true distance to each edge of its own face, so edges stay crisp at any size. */
function faceted(faces, seed = 0) {
  const P = [], N = [], E = [], S = []; faces.forEach((f, fi) => { let n = crs(sub(f[1], f[0]), sub(f[2], f[0])); const l = len(n), mid = f.reduce((a, p) => a.map((v, i) => v + p[i] / f.length), [0, 0, 0]); n = n.map(v => v / l); const far = p => { const q = [9, 9, 9, 9]; f.forEach((a, i) => { const b = f[(i + 1) % f.length], d = sub(b, a); q[i] = len(crs(d, sub(p, a))) / len(d); }); return q; };
    for (let i = 1; i < f.length - 1; i++) for (const p of [f[0], f[i], f[i + 1]]) { P.push(...p); N.push(...n); E.push(...far(p)); S.push(fract1(seed + fi * .618)); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(E, 4)); g.setAttribute('cut', new THREE.Float32BufferAttribute(S, 1)); return g;
}
const fract1 = v => v - Math.floor(v);
/** A stone turned on the wheel: n sides through the levels [y, r]; r = 0 closes it in a point. */
function gem(n, L, seed = 0, wob = 0) {
  const R = rng(seed + 5), w = [...Array(n)].map(() => 1 + (R() - .5) * wob), at = (k, i) => { const [y, r, tw = 0] = L[k], a = (i + tw) / n * TAU; return [cs(a) * r * w[i % n], y, sn(a) * r * w[i % n]]; }, F = []; for (let k = 0; k < L.length - 1; k++) for (let i = 0; i < n; i++) { const a = at(k, i), b = at(k, i + 1), c = at(k + 1, i + 1), d = at(k + 1, i); F.push(L[k][1] < 1e-4 ? [a, d, c] : L[k + 1][1] < 1e-4 ? [a, d, b] : [a, d, c, b]); } return faceted(F, seed);
}
/** One ring: a band with raised lips and bevels, a sunk field inside and out for the engraving. `o` = turn, place across the field, 1 in the field. */
function band(r) {
  const b = .016, lip = .03, d = .011, half = [[H, T - b, 0], [H - b, T, 0], [H - b - lip, T, 0], [H - b - lip - .006, T - d, 1], [-(H - b - lip - .006), T - d, 1], [-(H - b - lip), T, 0], [-(H - b), T, 0], [-H, T - b, 0]], prof = [...half, ...half.map(([x, y, k]) => [-x, -y, k])], P = [], N = [], O = [], I = [], S = 144, f = H - b - lip - .006;
  prof.forEach(([z0, r0, k0], i) => { const [z1, r1, k1] = prof[(i + 1) % prof.length], dz = z1 - z0, dr = r1 - r0, l = hypot(dz, dr), nz = dr / l, nr = -dz / l, base = P.length / 3, field = k0 && k1 ? 1 : 0; for (let s = 0; s <= S; s++) { const a = s / S * TAU; for (const [z, q] of [[z0, r0], [z1, r1]]) { P.push(cs(a) * (r + q), sn(a) * (r + q), z); N.push(cs(a) * nr, sn(a) * nr, nz); O.push(s / S * r, z / f, field); } } for (let s = 0; s < S; s++) { const v = base + s * 2; I.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('o', new THREE.Float32BufferAttribute(O, 3)); g.setIndex(I); return g;
}
const plain = (g, m) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.applyMatrix4(m); const n = g.attributes.position.count, o = new Float32Array(n * 3); for (let i = 0; i < n; i++) o[i * 3] = i % 7 * .01; g.setAttribute('o', new THREE.BufferAttribute(o, 3)); return g; };
const mat = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));

/* ---------- materials ---------- */
function gold(pulse) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: .85, roughness: .22, side: THREE.DoubleSide }), o = varying(attribute('o', 'vec3')), W = positionWorld, N = normalize(normalWorld), V = U.view, u = o.x.mul(TAU), v = o.y;
  const brush = texture(noiseTex, vec2(u.mul(.22), v.mul(1.7))).r.sub(.5), wear = texture(noiseTex, W.xz.mul(.9).add(W.y)).g, NB = normalize(N.add(vec3(brush.mul(.22), brush.mul(.12), brush.mul(-.18)))), R = reflect(V.negate(), NB);
  // Marks cut into the field: a small stroke for every step, a letter of the old script in every cell
  const cell = u.div(.2), id = floor(cell), q = vec2(fract(cell).sub(.5).mul(.2), v.mul(.05)), h = k => fract(sin(id.mul(12.9898).add(k)).mul(43758.5453)), line = (p, a, b, w) => { const pa = p.sub(a), ba = b.sub(a), k = dot(pa, ba).div(dot(ba, ba)).clamp(0, 1); return smoothstep(w, w.mul(.35), length(pa.sub(ba.mul(k)))); }, w = float(.0095);
  const stem = line(q, vec2(0, -.036), vec2(0, .036), w), arm = line(q, vec2(0, h(1).sub(.5).mul(.05)), vec2(h(2).sub(.5).sign().mul(.03), h(3).sub(.5).mul(.066)), w), arm2 = line(q, vec2(0, h(4).sub(.5).mul(.06)), vec2(h(5).sub(.5).sign().mul(-.028), h(6).sub(.5).mul(.06)), w), tick = smoothstep(.007, .003, abs(abs(q.x).sub(.1))).mul(smoothstep(.35, .5, abs(v))), rune = max(max(stem, max(arm, arm2)), tick).mul(o.z);
  const run = smoothstep(.55, 1, sin(u.mul(1.7).sub(U.time.mul(1.3))).mul(.5).add(.5)), pit = o.z;
  m.colorNode = mix(vec3(.86, .52, .17), vec3(1, .74, .34), wear).mul(brush.mul(.5).add(1)).mul(mix(float(1), float(.3), pit)).mul(rune.mul(-.75).add(1)); m.roughnessNode = mix(float(.22), float(.42), pit).add(brush.mul(.12)); m.normalNode = transformDirection(NB, cameraViewMatrix);
  // What polished gold would mirror here: violet dusk above, a warm band along the horizon, dark stone below
  const sky = mix(vec3(.05, .025, .07), vec3(.5, .4, .85), smoothstep(-.2, .9, R.y)).add(vec3(1.5, 1, .5).mul(smoothstep(.3, .0, abs(R.y.sub(.22).add(R.x.mul(.25)))))), spec = dot(NB, normalize(KEY.add(V))).max(0), fr = dot(N, V).clamp(0, 1).oneMinus().pow(3);
  m.emissiveNode = sky.mul(vec3(1, .66, .27)).mul(mix(float(.36), float(.1), pit)).mul(wear.mul(.4).add(.75)).add(vec3(1.5, 1.12, .62).mul(spec.pow(46)).mul(pit.oneMinus())).add(vec3(1, .7, .4).mul(fr).mul(.28)).add(mix(vec3(.75, .34, 1.5), vec3(1.6, 1.05, .5), run).mul(rune).mul(run.mul(1.3).add(.4)).mul(pulse.mul(.35).add(.75)));
  return m;
}
/** Cut crystal looked into, not at: flaws at two depths, a star at the middle, light caught on every arris. `C`: where the star sits. */
function crystal(pulse, C, reach, deepC, coreC, tint, rimC = vec3(1.3, .85, 1.35)) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: .12 }), e = varying(attribute('edge', 'vec4')), cut = varying(attribute('cut', 'float')), W = positionWorld, N = normalize(normalWorld), V = U.view, nv = dot(N, V).clamp(0, 1), D = normalize(V.negate().add(N.mul(-.5)));
  const inside = z => { const q = W.sub(C).add(D.mul(z)).div(reach); return texture(noiseTex, vec2(q.x.add(q.z.mul(.7)), q.y.mul(.5).add(q.z.mul(.3))).mul(.42).add(vec2(cut, cut.mul(.37)))); }, a = inside(.15), b = inside(.55), edge = min(min(e.x, e.y), min(e.z, e.w)).div(reach), arris = smoothstep(.03, .008, edge), halo = smoothstep(.13, .0, edge), fr = nv.oneMinus().pow(2.4), key = dot(N, KEY).mul(.5).add(.5), flash = dot(N, normalize(KEY.add(V))).max(0);
  const ray = length(cross(W.sub(C), D)).div(reach), star = exp(ray.mul(ray).mul(-30)), glint = exp(ray.mul(-6)).mul(ray.mul(1.2).oneMinus().max(0)), bend = smoothstep(.36, .72, a.r.mul(.6).add(key.mul(.4)));
  const c = tint || vec3(1); m.colorNode = deepC.mul(.35).mul(c);
  m.emissiveNode = mix(deepC.mul(.12), deepC, bend).mul(key.mul(.8).add(.35)).mul(c).add(coreC.mul(c).mul(ridge(a.g, .02).mul(.5).add(ridge(b.r, .028).mul(.35)).add(smoothstep(.56, .78, b.g).mul(.35)))).add(coreC.mul(star).mul(2.8).mul(pulse)).add(coreC.mul(glint).mul(pulse).mul(.5)).add(rimC.mul(arris.mul(key.mul(.9).add(.6)).add(halo.mul(.09)).add(fr.mul(.38)))).add(vec3(1.3, 1.15, 1.3).mul(flash.pow(34)));
  m.normalNode = transformDirection(N, cameraViewMatrix); return m;
}
/** Sparks a stone leaves on the air as it goes round. */
function trail() {
  const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide }), t = varying(attribute('t', 'vec3')), c = varying(attribute('tint', 'vec3')), k = t.x, v = t.y, fade = k.oneMinus().pow(1.7), n = texture(noiseTex, vec2(k.mul(.9).add(U.time.mul(.06)).add(t.z), v.mul(.12).add(t.z))).r, core = smoothstep(.16, 0, abs(v.add(n.sub(.5).mul(k).mul(1.4)))), g = vec2(k.mul(26).add(U.time.mul(.9)), v.mul(2.5).add(t.z.mul(9))), id = floor(g), f = fract(g).sub(.5), r = fract(sin(dot(id, vec2(12.9898, 78.233))).mul(43758.5453)), dotS = smoothstep(.3, 0, length(f.sub(vec2(r.sub(.5).mul(.5), fract(r.mul(7)).sub(.5).mul(.5))))).mul(step(.62, r)).mul(sin(U.time.mul(9).add(r.mul(40))).mul(.5).add(.5)), ends = smoothstep(1, .55, abs(v));
  m.colorNode = vec4(c.mul(core.mul(.55).add(smoothstep(1, 0, abs(v)).mul(.07))).add(mix(c, vec3(1), .5).mul(dotS).mul(2.2)).mul(fade).mul(ends), 0); return m;
}
function wake(r, a0, dir, c, seed) { // an arc in the plane the stone sweeps (square to the ring's own axis), in two crossed strips
  const P = [], K = [], C = [], I = [], S = 40, col = new THREE.Color(c); for (const flat of [0, 1]) { const o = P.length / 3; for (let i = 0; i <= S; i++) { const k = i / S, a = a0 - dir * (k * 1.35 + .1), w = .1 * (1 - k * .45); for (const s of [-1, 1]) { const q = flat ? r + s * w : r; P.push(flat ? 0 : s * w, cs(a) * q, sn(a) * q); K.push(k, s, seed); C.push(col.r, col.g, col.b); } } for (let i = 0; i < S; i++) { const v = o + i * 2; I.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('t', new THREE.Float32BufferAttribute(K, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}

/* ---------- the shrine ---------- */
export class Orrery {
  /** `s` size; `town`: the smaller one over the fountain, two rings and a heart of clear water-blue. */
  constructor(scene, { x, y, z, s: size = 1, town = false } = SHRINE) {
    this.at = { x, y, z }; const root = this.root = new THREE.Group(); root.position.set(x, y, z); root.scale.setScalar(size); scene.add(root);
    this.flare = uniform(0); this.rev = 0; const pulse = sin(U.time.mul(1.9)).mul(.5).add(.5).mul(.35).add(.8).add(this.flare), metal = gold(pulse), dust = trail(), C = uniform(new THREE.Vector3(x, y, z)); this.C = C; this.rings = [];
    const add = (p, g, m, shade = true) => { const q = new THREE.Mesh(g, m); q.castShadow = shade; q.receiveShadow = false; p.add(q); return q; };
    const L = [[2.06, .3, 0x5fd0ff, [.1, .42, 1], [.4, .85, 1.3], PI / 2], [1.68, -.46, 0xffa04a, [1, .3, .06], [1.4, .7, .25], 1.05], [1.3, .66, 0xff6ad8, [.95, .12, .75], [1.4, .5, 1.2], -1.2]]; let parent = root, up = 0;
    L.forEach(([r, w, c, deep, core, turn], i) => { // each ring turns on pins set in the one outside it
      const seat = new THREE.Group(), g = new THREE.Group(); seat.rotation.z = turn + (i ? 0 : .26); parent.add(seat); seat.add(g); const parts = [band(r).toNonIndexed()], s = i ? 1 : 1.1;
      if (up) for (const e of [-1, 1]) { const a = r + T - .01, b = up - T + .01; parts.push(plain(new THREE.CylinderGeometry(.026, .026, b - a, 12), mat(e * (a + b) / 2, 0, 0, 0, 0, PI / 2)), plain(new THREE.SphereGeometry(.052, 14, 10), mat(e * (a + b) / 2, 0, 0)), plain(new THREE.CylinderGeometry(.06, .06, .022, 16), mat(e * (a + .012), 0, 0, 0, 0, PI / 2)), plain(new THREE.CylinderGeometry(.06, .06, .022, 16), mat(e * (b - .012), 0, 0, 0, 0, PI / 2))); }
      else for (const e of [-1, 1]) parts.push(plain(new THREE.SphereGeometry(.07, 16, 12), mat(e * (r + .06), 0, 0)), plain(new THREE.ConeGeometry(.034, .15, 12), mat(e * (r + .17), 0, 0, 0, 0, -e * PI / 2)));
      // the bezel: a plate across the band, a collar, and four claws over the girdle of the stone
      for (const [e, k] of [[1, 1], [-1, .58]]) { const Y = e * r; parts.push(plain(new THREE.TorusGeometry(.135 * k * s, .026 * k, 10, 28), mat(0, Y, H + .012)), plain(new THREE.TorusGeometry(.135 * k * s, .026 * k, 10, 28), mat(0, Y, -H - .012)), plain(new THREE.CylinderGeometry(.15 * k * s, .15 * k * s, H * 2, 24, 1, true), mat(0, Y, 0, PI / 2))); for (const f of [-1, 1]) for (let n = 0; n < 4; n++) { const a = n / 4 * TAU + PI / 4; parts.push(plain(new THREE.CapsuleGeometry(.016 * k, .07 * k, 4, 8), mat(cs(a) * .118 * k * s, Y + sn(a) * .118 * k * s, f * (H + .055 * k), f * -sn(a) * .5, f * cs(a) * .5, 0).multiply(mat(0, 0, 0, PI / 2)))); }
        const st = add(g, gem(8, [[-.3, 0], [-.2, .09], [-.09, .13], [.09, .13], [.2, .09], [.3, 0]].map(([a, b]) => [a * (k < 1 ? .75 : 1) * s, b * k * s]), i * 7 + e + 2).rotateX(PI / 2), null, false); const cc = uniform(new THREE.Vector3()); st.position.set(0, Y, 0); st.material = crystal(pulse, cc, k * .3 * size, vec3(...deep), vec3(...core)); st.at = cc; (this.stones ??= []).push(st);
        add(g, wake(r, e > 0 ? 0 : PI, Math.sign(w), c, i * .31 + (e > 0 ? 0 : .5)), dust, false).renderOrder = 4; }
      add(g, mergeGeometries(parts.map(p => { p = p.index ? p.toNonIndexed() : p; return p; })), metal); this.rings.push([g, w, i * 1.3 + .5]); parent = g; up = r;
    });
    { // the cluster: one tall prism, lesser ones grown out of its waist
      const R = rng(19), parts = [gem(7, [[1.2, 0], [.62, .3, .05], [-.42, .34], [-1.12, 0]], 3, .22)]; for (let i = 0; i < 9; i++) { const a = i * 2.4 + .3, dn = i % 3 === 2 ? -1 : 1, h = .42 + R() * .3, q = .085 + R() * .045; parts.push(gem(6, [[h, 0], [h * .68, q], [0, q * 1.12], [-.16, q * .5]], 11 + i, .25).applyMatrix4(mat(0, 0, 0, 0, a, 0).multiply(mat(.2, -.2 + (i % 4) * .1, 0, 0, 0, dn > 0 ? -.62 - R() * .4 : -2.3 - R() * .3)))); }
      this.heart = add(root, mergeGeometries(parts), town ? crystal(pulse, C, .62 * size, vec3(.012, .17, .66), vec3(.3, .95, 1.4), null, vec3(.85, 1.3, 1.4)) : crystal(pulse, C, .62, vec3(.17, .055, .74), vec3(.85, .42, 1.4))); }
    if (!town) { // its weight on the stone beneath
      const m = new THREE.MeshBasicNodeMaterial(PREMULT), p = varying(attribute('position', 'vec3')).xz.div(.8), d = length(p); m.colorNode = vec4(0, 0, 0, smoothstep(1, .1, d).mul(.62)); const q = add(root, new THREE.PlaneGeometry(1.6, 1.6).rotateX(-PI / 2), m, false); q.position.y = .84 - y; q.renderOrder = 1; }
    this.update(0, x, z); root.updateMatrixWorld(true);
  }
  update(t, px, pz) {
    t += this.rev; /* turned on faster than time alone would */ const A = this.at; if (hypot(px - A.x, pz - A.z) > 60) return; for (const [g, w, a] of this.rings) g.rotation.x = a + t * w; const H = this.heart; H.rotation.y = t * .16; H.position.y = sn(t * 1.1) * .05; this.C.value.set(A.x, A.y + H.position.y * this.root.scale.x, A.z);
    this.root.updateMatrixWorld(true); for (const s of this.stones) s.at.value.setFromMatrixPosition(s.matrixWorld);
  }
}
