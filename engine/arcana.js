// The bodies of the great spells: things with volume that stand in the ring, not pictures laid over it.
// Every kind is one mesh drawn once for all its copies. i0 place + size · i1 life, turn, length, seed · i2 colour, strength · i3 whatever the kind needs.
import * as THREE from 'three/webgpu';
import { Fn, attribute, varying, vec2, vec3, vec4, float, sin, cos, abs, mix, smoothstep, step, max, min, dot, cross, normalize, length, fract, floor, cameraPosition, positionGeometry } from 'three/tsl';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { U, nz, SPELL as PREMULT, ridge } from './shaders.js';
const TAU = 6.28318, { PI } = Math, at = k => attribute('i' + k, 'vec4'), KEY = normalize(vec3(-.45, .8, .35));
const wind = (p, a) => { const c = cos(a), s = sin(a); return vec2(p.x.mul(c).sub(p.y.mul(s)), p.x.mul(s).add(p.y.mul(c))); };
const buffers = (base, n) => { const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); const b = new THREE.InstancedInterleavedBuffer(new Float32Array(n * 16), 16, 1); b.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < 4; i++) g.setAttribute('i' + i, new THREE.InterleavedBufferAttribute(b, 4, i * 4)); g.instanceCount = n; return [g, b]; };
/** A sheet of nu × nv points, f(u, v) → [x, y, z]; s marks which layer of the body it belongs to. */
const sheet = (nu, nv, f, s = 0) => { const P = [], L = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { P.push(...f(i / nu, j / nv)); L.push(s); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('shell', new THREE.Float32BufferAttribute(L, 1)); g.setIndex(I); return g; };
const solid = (L, s) => { const g = mergeGeometries(L.map((q, i) => { q = q.index ? q.toNonIndexed() : q; for (const k in q.attributes) if (k !== 'position') q.deleteAttribute(k); q.setAttribute('shell', new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count).fill(s?.[i] ?? 0), 1)); return q; })); g.computeVertexNormals(); return g; };
const soft = side => new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: side ?? THREE.DoubleSide }), hard = () => new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false });

class Kind {
  constructor(scene, geo, mat, max, order) { const [g, b] = buffers(geo, max); this.b = b; this.g = g; this.max = max; this.live = []; const q = this.mesh = new THREE.Mesh(g, mat); q.frustumCulled = false; q.visible = false; q.renderOrder = order; scene.add(q); }
  /** Returns the live thing: move it, or set dead and it goes out in .18 s. */
  add(x, y, z, s, dur, c, o = {}) { const q = { x, y, z, s, dur, c, a: 1, yaw: 0, len: 1, p: 0, q: 0, r: 0, w: 0, t: 0, out: 1, seed: Math.random(), ...o }; if (this.live.length >= this.max) this.live.shift(); this.live.push(q); return q; }
  step(dt) {
    const L = this.live; for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; q.t += dt; if (q.dead) q.out -= dt / .18; if (q.t >= q.dur || q.out <= 0) L.splice(i, 1); }
    const n = L.length; this.mesh.visible = n > 0; if (!n) return; const A = this.b.array; for (let i = 0; i < n; i++) { const q = L[i]; A.set([q.x, q.y, q.z, q.s, q.t / q.dur, q.yaw, q.len, q.seed * 7, q.c[0], q.c[1], q.c[2], q.a * q.out, q.p, q.q, q.r, q.w], i * 16); } this.g.instanceCount = n; this.b.needsUpdate = true;
  }
  clear() { this.live.length = 0; this.mesh.visible = false; }
}

/* ---- a trench of running lava: basalt lips heaved up on both sides, plates of crust adrift on what flows between. q: how far it has torn open, w: half its width ---- */
function trench() {
  const m = soft(), a = at(0), b = at(1), e = at(3), g = positionGeometry, u = g.x, v = g.z, L = b.z, X = u.mul(L), sd = b.w;
  const jag = nz(vec2(X.mul(.19).add(sd), sd.mul(3.7))).r.sub(.5).mul(1.7).add(nz(vec2(X.mul(.63).add(sd), sd)).g.sub(.5).mul(.6)).mul(smoothstep(0, .12, u)), wide = e.w.mul(smoothstep(0, .05, u).mul(.6).add(.4)).mul(smoothstep(1, .86, u)).mul(nz(vec2(X.mul(.4), sd.add(.5))).b.mul(.8).add(.65)).mul(smoothstep(e.y, e.y.sub(.12), u)), heave = nz(vec2(X.mul(.8).add(v.mul(.3)), sd)).g;
  const z = jag.add(v.mul(wide).mul(1.7)), y = g.y.mul(heave.mul(1.3).add(.35)).mul(wide).mul(smoothstep(1, .85, b.x)).add(.035), c = cos(b.y), s = sin(b.y); m.positionNode = a.xyz.add(vec3(X.mul(c).sub(z.mul(s)), y, X.mul(s).add(z.mul(c))));
  const Q = varying(vec4(X, v, b.x, sd)), K = varying(vec2(b.x, e.x)), up = varying(g.y);
  m.colorNode = Fn(() => {
    const T = U.time, r = abs(Q.y), q = vec2(Q.x.mul(.34).sub(T.mul(.16)).add(Q.w), Q.y.mul(.2)), w1 = nz(q).toVar(), w2 = nz(q.mul(2.3).add(w1.rg.sub(.5).mul(.3)).sub(vec2(T.mul(.1), 0))).toVar(), rag = nz(vec2(Q.x.mul(.7), Q.y.mul(.5).add(Q.w))).g.sub(.5);
    const cool = smoothstep(.35, .95, K.x), melt = smoothstep(.6, .46, r.add(rag.mul(.2))).toVar(), crust = smoothstep(.36, .47, w2.r.add(cool.mul(.22)).add(r.mul(.12))).toVar(), seam = ridge(w2.g, .06).mul(crust);
    const hot = mix(vec3(.62, .045, .003), vec3(1.5, .42, .035), smoothstep(.44, .7, w1.b.add(r.oneMinus().mul(.12)))), lava = mix(hot, vec3(.035, .017, .014), crust.mul(.93)).add(vec3(1.1, .2, .012).mul(seam)).mul(mix(float(1), float(.22), cool));
    const rock = mix(vec3(.012, .008, .01), vec3(.075, .05, .05), rag.add(.5).mul(smoothstep(0, .3, up))).add(vec3(.9, .12, .01).mul(smoothstep(.68, .5, r)).mul(cool.oneMinus()).mul(.4)), al = smoothstep(1, .84, r.add(rag.mul(.24))).mul(smoothstep(1, .82, K.x));
    return vec4(mix(rock, lava, melt).mul(al), al);
  })(); return m;
}
const trenchGeo = () => sheet(56, 8, (u, v) => { const q = v * 2 - 1, r = Math.abs(q); return [u, r > .5 ? Math.sin((r - .5) * 2 * PI) * .62 : 0, q]; });

/* ---- a column of wind and snow, three skins deep, that leans as it walks ---- */
function tornado() {
  const m = soft(), a = at(0), b = at(1), c = at(2), g = positionGeometry, s = attribute('shell', 'float'), T = U.time, v = g.y, sd = b.w, grow = smoothstep(0, .12, b.x).mul(smoothstep(1, .9, b.x));
  const lump = nz(wind(g.xz, v.mul(2.4).sub(T.mul(3))).mul(.22).add(vec2(sd, v.mul(.4)))).r.sub(.5), rad = a.w.mul(v.mul(v).mul(1.25).add(.42).add(smoothstep(.16, 0, v).mul(.4))).mul(s.mul(.28).add(.62)).mul(lump.mul(.5).add(1)).mul(grow), lean = vec2(sin(v.mul(3.1).sub(T.mul(2.3)).add(sd)), cos(v.mul(2.6).sub(T.mul(1.9)))).mul(v).mul(.42);
  const p = a.xyz.add(vec3(g.x.mul(rad).add(lean.x), v.mul(b.z).mul(grow), g.z.mul(rad).add(lean.y))); m.positionNode = p; const N = varying(vec3(g.x, .25, g.z)), Q = varying(vec4(g.x, v, g.z, s)), P = varying(p), C = varying(vec4(c.rgb, c.w.mul(grow))), S = varying(sd);
  m.colorNode = Fn(() => {
    const T = U.time, V = normalize(cameraPosition.sub(P)), face = abs(dot(normalize(N), V)), v = Q.y, d = wind(normalize(Q.xz), v.mul(4.2).sub(T.mul(Q.w.mul(1.4).add(3.4)))), n1 = nz(d.mul(.17).add(vec2(S.add(Q.w.mul(.37)), v.mul(.5).sub(T.mul(.34))))).toVar(), n2 = nz(d.mul(.42).add(n1.rg.sub(.5).mul(.36)).add(vec2(0, v.mul(1.1).sub(T.mul(.7))))).toVar(), n3 = nz(d.mul(1.05).add(n2.gb.sub(.5).mul(.3)).add(vec2(0, v.mul(2.1).sub(T.mul(1.2))))).r;
    const n = smoothstep(.3, .7, n1.r.mul(.45).add(n2.g.mul(.35)).add(n3.mul(.2))), k = smoothstep(.3, .75, n.add(smoothstep(.3, 0, v).mul(.2))).mul(smoothstep(1, .72, v)).mul(smoothstep(.06, .5, face)).mul(C.w).toVar(), snow = smoothstep(.7, .8, n3.add(n.mul(.16))), rim = smoothstep(.55, .12, face);
    return vec4(mix(vec3(.05, .13, .25), C.rgb, n.mul(n)).add(vec3(.75, .95, 1.1).mul(snow.mul(.6).add(rim.mul(n).mul(.35)))).mul(k), k.mul(.62));
  })(); return m;
}
const tornadoGeo = () => mergeGeometries([0, 1, 2].map(s => sheet(44, 18, (u, v) => [Math.cos(u * 2 * PI), v, Math.sin(u * 2 * PI)], s)));

/* ---- a beam with a body: white-gold plasma racing inside a dark violet sheath. len: how far, s: its thickness ---- */
function beam() {
  const m = soft(), a = at(0), b = at(1), c = at(2), g = positionGeometry, s = attribute('shell', 'float'), T = U.time, X = g.y.mul(b.z), on = smoothstep(0, .05, b.x).mul(smoothstep(1, .95, b.x)), swell = nz(wind(g.xz, X.mul(.7).sub(T.mul(5))).mul(.16).add(vec2(X.mul(.09).sub(T.mul(.8)), b.w))).r, rad = a.w.mul(mix(float(.42), float(1), s)).mul(swell.sub(.5).mul(s.mul(.55).add(.25)).add(1)).mul(smoothstep(-.4, 1.4, X)).mul(on);
  const cy = cos(b.y), sy = sin(b.y), z = g.x.mul(rad), p = a.xyz.add(vec3(X.mul(cy).sub(z.mul(sy)), g.z.mul(rad), X.mul(sy).add(z.mul(cy)))); m.positionNode = p; const N = varying(vec3(g.x.mul(sy).negate(), g.z, g.x.mul(cy))), Q = varying(vec4(g.x, X, g.z, s)), P = varying(p), C = varying(vec4(c.rgb, c.w.mul(on))), L = varying(b.z);
  m.colorNode = Fn(() => {
    const T = U.time, face = abs(dot(normalize(N), normalize(cameraPosition.sub(P)))), d = wind(normalize(Q.xz), Q.y.mul(1.1).sub(T.mul(6))), n1 = nz(d.mul(.16).add(vec2(Q.y.mul(.12).sub(T.mul(1.5)), .3))).toVar(), n2 = nz(d.mul(.4).add(n1.rg.sub(.5).mul(.4)).add(vec2(Q.y.mul(.3).sub(T.mul(2.6)), 0))).toVar(), n = smoothstep(.3, .7, n1.r.mul(.55).add(n2.g.mul(.45))), tip = smoothstep(L, L.sub(.7), Q.y);
    const cold = step(C.r.mul(3), C.b), core = mix(mix(vec3(.85, .34, .06), vec3(.03, .42, 1.1), cold), mix(vec3(1.35, 1.02, .55), vec3(.95, 1.35, 1.6), cold), smoothstep(.35, .8, n.mul(.5).add(face.mul(.6)))).mul(smoothstep(.1, .55, face)), hull = smoothstep(.42, .66, n.add(face.oneMinus().mul(.22))), skin = mix(mix(vec3(.05, .008, .11), vec3(.006, .04, .13), cold), C.rgb, smoothstep(.55, .9, n)).mul(hull).add(mix(vec3(1.25, .5, 1.5), vec3(.5, 1.2, 1.6), cold).mul(ridge(n2.r, .035)).mul(.8)), inner = step(Q.w, .5), al = mix(hull.mul(.6), smoothstep(.1, .5, face).mul(.9), inner);
    return vec4(mix(skin, core, inner), al).mul(C.w).mul(tip);
  })(); return m;
}
const beamGeo = () => mergeGeometries([0, 1].map(s => sheet(24, 40, (u, v) => [Math.cos(u * 2 * PI), v, Math.sin(u * 2 * PI)], s)));

/* ---- sound you can see: a dome that swells, ringed like a struck bowl ---- */
function dome() {
  const m = soft(), a = at(0), b = at(1), c = at(2), g = positionGeometry, p = a.xyz.add(g.mul(vec3(a.w, a.w.mul(.62), a.w)).mul(sin(g.y.mul(26).sub(U.time.mul(22))).mul(.012).add(1))); m.positionNode = p; const N = varying(g), P = varying(p), C = varying(c), R = varying(a.w);
  m.colorNode = Fn(() => {
    const T = U.time, h = N.y, face = abs(dot(normalize(N), normalize(cameraPosition.sub(P)))), rim = face.oneMinus().pow(2.2), d = normalize(N.xz.add(.0001)), n = nz(wind(d, h.mul(1.6).add(T.mul(.5))).mul(.35).add(vec2(h.mul(.6).sub(T.mul(.25)), 0))).toVar(), wave = sin(h.acos().mul(R).mul(3.4).sub(T.mul(16)).add(n.r.sub(.5).mul(3))), band = smoothstep(.35, 1, wave), foot = smoothstep(.13, .0, h), edge = smoothstep(.035, 0, h), two = mix(C.rgb, vec3(.62, .2, 1.5), smoothstep(-.3, .6, sin(h.mul(9).add(n.g.mul(4)))));
    const k = rim.mul(.55).add(band.mul(rim.mul(.7).add(.1)).mul(n.b.mul(.9).add(.4))).add(foot.mul(.55)), veil = smoothstep(.95, .4, h); return vec4(two.mul(k).add(vec3(1.1, 1.5, 1.7).mul(edge)).mul(veil.mul(.9).add(.1)), k.mul(.2)).mul(C.w);
  })(); return m;
}
const domeGeo = () => sheet(80, 20, (u, v) => { const a = u * 2 * PI, h = v * PI / 2; return [Math.cos(a) * Math.cos(h), Math.sin(h), Math.sin(a) * Math.cos(h)]; });

/* ---- a small black hole: nothing in the middle, and what falls into it going round, bent over the top by its weight ---- */
function hole() { const m = hard(), a = at(0), c = at(2), g = positionGeometry, p = a.xyz.add(g.mul(a.w).mul(c.w)); m.positionNode = p; const N = varying(g), P = varying(p); m.colorNode = Fn(() => { const f = abs(dot(normalize(N), normalize(cameraPosition.sub(P)))).oneMinus(); return vec3(1.5, .5, 1.25).mul(smoothstep(.72, 1, f).pow(3)).mul(.9); })(); return m; }
function accretion() {
  const m = soft(), a = at(0), b = at(1), c = at(2), g = positionGeometry, s = attribute('shell', 'float'), k = a.w.mul(c.w), V = U.view, rt = normalize(cross(vec3(0, 1, 0), V)), up = cross(V, rt), tl = float(.36), flat = vec3(g.x, g.x.mul(sin(b.w)).add(g.z.mul(cos(b.w))).mul(tl), g.z), ring = rt.mul(g.x).add(up.mul(g.z)).mul(.66); m.positionNode = a.xyz.add(mix(flat, ring, s).mul(k)); const Q = varying(vec3(g.x, g.z, s)), S = varying(b.w), C = varying(c);
  m.colorNode = Fn(() => { const T = U.time, r = length(Q.xy).toVar(), d = Q.xy.div(r), x = r.sub(1).div(1.9).clamp(0, 1).toVar(), w = wind(d, T.mul(-3.4).div(r.mul(.6)).add(x.mul(5))), n1 = nz(w.mul(.3).add(S)).toVar(), n2 = nz(w.mul(.75).add(vec2(x.mul(1.3).add(T.mul(.3)), n1.g.mul(.3)))).r, n = smoothstep(.32, .72, n1.r.mul(.55).add(n2.mul(.45))), body = smoothstep(0, .06, x).mul(smoothstep(1, mix(float(.35), float(.08), Q.z), x)).mul(n.mul(.95).add(.12)), heat = x.oneMinus().pow(2.4); return vec4(mix(vec3(.42, .03, .62), vec3(2.1, .75, 1.7), heat).add(vec3(2, 1.8, 1.7).mul(smoothstep(.14, .02, x)).mul(.75)).mul(body), body.mul(.55)).mul(smoothstep(0, .1, C.w)); })(); return m;
}
const holeGeo = () => solid([new THREE.SphereGeometry(1, 32, 22)]), accretionGeo = () => mergeGeometries([0, 1].map(s => sheet(72, 6, (u, v) => { const a = u * 2 * PI, r = 1 + v * 1.9; return [Math.cos(a) * r, 0, Math.sin(a) * r]; }, s)));

/* ---- cut crystal: a pylon that hangs in the air, or an icicle on its way down. p: how much it was just hurt, q: tumble ---- */
function crystal() {
  const m = hard(), a = at(0), b = at(1), c = at(2), e = at(3), g = positionGeometry, sh = attribute('shell', 'float'), T = U.time, an = b.y.add(T.mul(mix(float(.7), float(-1.7), sh))), turn = v => { const h = wind(v.xz, an), l = wind(vec2(h.x, v.y), e.y); return vec3(l.x, l.y, h.y); }, off = vec3(0, sh.mul(sin(T.mul(2.2).add(g.x.mul(2)))).mul(.08), 0); const p = a.xyz.add(turn(g.mul(vec3(1, b.z, 1)).add(off)).mul(a.w).mul(c.w)); m.positionNode = p; const N = varying(turn(attribute('normal', 'vec3'))), G = varying(g), P = varying(p), C = varying(c.rgb), F = varying(vec2(e.x, b.w));
  m.colorNode = Fn(() => { const N0 = normalize(N), V = normalize(cameraPosition.sub(P)), nv = abs(dot(N0, V)), q = vec2(G.x.add(G.z.mul(.7)), G.y.mul(.8)).mul(.5).add(N0.xy.mul(.14)).add(F.y), cl = nz(q).toVar(), vein = ridge(nz(q.mul(1.7)).g, .05), key = max(dot(N0, KEY), 0), spec = smoothstep(.9, .99, max(dot(N0, normalize(V.add(KEY))), 0)), core = smoothstep(.2, 1, nv).mul(sin(U.time.mul(5)).mul(.18).add(.8)); return C.mul(.03).add(C.mul(key.mul(.3).mul(cl.r.add(.35)))).add(C.mul(core.mul(core).mul(.22).add(vein.mul(.75)))).add(vec3(.55, .75, 1.05).mul(nv.oneMinus().pow(3).mul(.42).add(spec.mul(1.1)))).add(vec3(2, 1.8, 1.6).mul(F.x)); })(); return m;
}
const crystalGeo = () => { const L = [new THREE.CylinderGeometry(.34, .26, .7, 6, 1, true).translate(0, .15, 0), new THREE.ConeGeometry(.34, .62, 6, 1, true).translate(0, .81, 0), new THREE.ConeGeometry(.26, 1.0, 6, 1, true).rotateX(PI).translate(0, -.7, 0)], S = [0, 0, 0]; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; L.push(new THREE.ConeGeometry(.075, .34, 4).rotateZ(.4 * Math.cos(a)).translate(Math.cos(a) * .66, .1 + (i % 2) * .28, Math.sin(a) * .66), new THREE.ConeGeometry(.075, .2, 4).rotateX(PI).translate(Math.cos(a) * .66, -.16 + (i % 2) * .28, Math.sin(a) * .66)); S.push(1, 1); } return solid(L, S); };

/* ---- burning roots: three strands twisted round each other, thorned, breaking the floor and bending inward. p: how far up ---- */
function root() {
  const m = hard(), a = at(0), b = at(1), e = at(3), g = positionGeometry, c = cos(b.y), s = sin(b.y), turn = v => vec3(v.x.mul(c).sub(v.z.mul(s)), v.y, v.x.mul(s).add(v.z.mul(c))), sway = sin(U.time.mul(1.7).add(b.w)).mul(g.y).mul(.035); const q = g.add(vec3(sway, 0, sway)).mul(a.w), p = a.xyz.add(turn(q)).sub(vec3(0, e.x.oneMinus().mul(a.w).mul(3), 0)); m.positionNode = p; const N = varying(turn(attribute('normal', 'vec3'))), G = varying(g), P = varying(p), S = varying(b.w);
  m.colorNode = Fn(() => { const N0 = normalize(N), V = normalize(cameraPosition.sub(P)), q = vec2(G.x.add(G.z).mul(1.1).add(S), G.y.mul(.42)), n = nz(q).toVar(), f = nz(q.mul(vec2(3.1, 1.2)).add(n.r.mul(.2))).g, key = max(dot(N0, KEY), 0), crack = ridge(nz(q.mul(1.6).add(n.g.mul(.25))).r, .026), pulse = nz(vec2(S, G.y.mul(.25).sub(U.time.mul(.35)))).r, heat = smoothstep(.35, .7, pulse); return mix(vec3(.012, .007, .007), vec3(.09, .042, .026), f).mul(key.mul(1.1).add(.35)).add(mix(vec3(.8, .08, .005), vec3(1.9, .5, .05), heat).mul(crack).mul(heat.mul(.9).add(.35))).add(vec3(1.3, .3, .04).mul(abs(dot(N0, V)).oneMinus().pow(3)).mul(.5)).add(vec3(1.4, .3, .03).mul(smoothstep(.5, 0, P.y)).mul(.4)); })(); return m;
}
const rootGeo = () => { const L = [], bend = t => [t * t * .95, t * 2.7 - .12, 0]; for (let k = 0; k < 3; k++) { const P = [...Array(9)].map((_, i) => { const t = i / 8, [x, y, z] = bend(t), a = t * 7 + k * TAU / 3, r = .17 * (1 - t * .75); return new THREE.Vector3(x + Math.cos(a) * r, y, z + Math.sin(a) * r); }), c = new THREE.CatmullRomCurve3(P), g = new THREE.TubeGeometry(c, 20, 1, 7), p = g.attributes.position; for (let i = 0; i <= 20; i++) { const o = c.getPointAt(i / 20), w = .125 * (1 - i / 20) ** .8 + .008; for (let j = 0; j <= 7; j++) { const n = i * 8 + j; p.setXYZ(n, o.x + (p.getX(n) - o.x) * w, o.y + (p.getY(n) - o.y) * w, o.z + (p.getZ(n) - o.z) * w); } } L.push(g); } for (let i = 0; i < 7; i++) { const t = .15 + i * .11, [x, y, z] = bend(t), a = i * 2.3; L.push(new THREE.ConeGeometry(.05 * (1.2 - t), .3, 5).rotateX(PI / 2).rotateY(PI / 2 - a).translate(x + Math.cos(a) * .24 * (1 - t * .5), y, z + Math.sin(a) * .24 * (1 - t * .5))); } const g = mergeGeometries(L.map(q => { q = q.index ? q.toNonIndexed() : q; q.deleteAttribute('uv'); return q; })); return g; };

/* ---- what is left lying: p 0 black ice, p 1 stone where the air still crackles ---- */
function patch() {
  const m = soft(), a = at(0), b = at(1), c = at(2), e = at(3), g = positionGeometry; m.positionNode = a.xyz.add(vec3(g.x, 0, g.z).mul(a.w)); m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; const Q = varying(g.xz), W = varying(a.xz.add(g.xz.mul(a.w))), D = varying(vec4(b.x, b.w, e.x, c.w));
  m.colorNode = Fn(() => {
    const T = U.time, r = length(Q), n = nz(W.mul(.16).add(D.y)).toVar(), k = r.add(n.r.sub(.5).mul(.55)), inn = smoothstep(.86, .8, k).mul(smoothstep(0, .07, D.x)).mul(smoothstep(1, .82, D.x)).mul(D.w), rime = smoothstep(.6, .82, k), f = nz(W.mul(.5).add(n.gb.mul(.2))).toVar(), crack = ridge(f.g, .018).add(ridge(nz(W.mul(.23)).b, .008)).min(1), shine = smoothstep(.52, .7, nz(vec2(W.x.mul(.07).add(W.y.mul(.21)), W.y.mul(.05)).add(U.view.xz.mul(.3))).r);
    const ice = mix(vec3(.004, .014, .035), vec3(.03, .12, .22), f.r).add(vec3(.22, .5, .68).mul(crack).mul(.5)).add(vec3(.5, .75, .95).mul(shine).mul(.34)).add(vec3(.55, .8, .95).mul(rime).mul(f.b.add(.2)).mul(.7)), beat = floor(T.mul(14)).mul(.137), arc = smoothstep(.03, .003, abs(nz(W.mul(.34).add(vec2(beat, beat.mul(.7)))).r.sub(.5))), volt = vec3(.02, .07, .22).mul(f.r.add(.3)).add(vec3(.35, .75, 1.7).mul(arc)).add(vec3(.24, .3, 1.1).mul(rime).mul(f.r).mul(.8));
    return vec4(mix(ice, volt, D.z), mix(float(.86), float(.4), D.z)).mul(inn);
  })(); return m;
}
const patchGeo = () => sheet(36, 5, (u, v) => [Math.cos(u * 2 * PI) * v, 0, Math.sin(u * 2 * PI) * v]);

/* ---- the astrolabe that opens round him: three hoops of old gold, each turning its own way ---- */
function halo() {
  const m = hard(), a = at(0), b = at(1), c = at(2), g = positionGeometry, s = attribute('shell', 'float'), T = U.time.add(b.w), turn = v => { const p = wind(v.xy, T.mul(s.mul(.35).add(.45)).mul(s.mod(2).mul(-2).add(1))), l = wind(vec2(p.y, v.z), s.mul(.9).add(.25).add(sin(T.mul(.6).add(s.mul(2))).mul(.3))), h = wind(vec2(p.x, l.y), T.mul(.4).mul(s.sub(1.2)).add(b.y)); return vec3(h.x, l.x, h.y); }; const p = a.xyz.add(turn(g).mul(a.w).mul(c.w)); m.positionNode = p; const N = varying(turn(attribute('normal', 'vec3'))), P = varying(p), G = varying(g), C = varying(c.rgb);
  m.colorNode = Fn(() => { const N0 = normalize(N), V = normalize(cameraPosition.sub(P)), R = N0.mul(dot(N0, V).mul(2)).sub(V), env = smoothstep(-.2, .9, R.y).mul(.7).add(smoothstep(.86, .98, dot(R, KEY)).mul(1.6)).add(.12), wear = nz(G.xy.mul(1.3)).r, run = smoothstep(.72, .95, sin(G.x.mul(5).add(G.y.mul(4)).sub(U.time.mul(4)))); return vec3(.95, .58, .17).mul(env).mul(wear.mul(.8).add(.45)).add(C.mul(run.mul(.9).add(.12))).add(C.mul(abs(dot(N0, V)).oneMinus().pow(3)).mul(.5)); })(); return m;
}
const haloGeo = () => { const L = [], S = []; [1, .84, .69].forEach((r, i) => { L.push(new THREE.TorusGeometry(r, .026, 6, 90), new THREE.TorusGeometry(r - .055, .009, 5, 90)); S.push(i, i); const n = [24, 12, 8][i]; for (let k = 0; k < n; k++) { const a = k / n * TAU, big = k % 3 === 0; L.push(new THREE.BoxGeometry(.014, big ? .11 : .06, .03).translate(0, r - .05, 0).rotateZ(a)); S.push(i); if (big) { L.push(new THREE.OctahedronGeometry(.045).translate(0, r + .04, 0).rotateZ(a)); S.push(i); } } }); return solid(L, S); };

/* ---- a bank of snow on the move: it climbs, curls over and eats its own foot. x along the way it goes, len: half its width ---- */
function roll() {
  const m = hard(), a = at(0), b = at(1), c = at(2), g = positionGeometry, T = U.time, u = g.z, v = attribute('shell', 'float'), grow = smoothstep(0, .06, b.x).mul(smoothstep(1, .9, b.x)), end = smoothstep(1, .62, abs(u)), run = v.mul(1.3).sub(T.mul(1.5));
  const n = nz(vec2(u.mul(b.z).mul(.19).add(b.w), run.mul(.45))).r.sub(.5), n2 = nz(vec2(u.mul(b.z).mul(.52).add(b.w), run.mul(.9))).g.sub(.5), hi = a.w.mul(end.mul(.72).add(.28)).mul(nz(vec2(u.mul(.3).add(b.w), T.mul(.35))).b.mul(.55).add(.72)).mul(grow), l = vec3(g.x.mul(hi).mul(n.mul(.5).add(1)).sub(end.oneMinus().mul(1.1)).add(n2.mul(.5)), g.y.mul(hi).mul(n.mul(.75).add(n2.mul(.35)).add(1)).add(n2.mul(.22).mul(g.y)), u.mul(b.z).mul(1.08)), k = cos(b.y), s = sin(b.y), p = a.xyz.add(vec3(l.x.mul(k).sub(l.z.mul(s)), l.y, l.x.mul(s).add(l.z.mul(k)))); m.positionNode = p;
  const P = varying(p), Q = varying(vec4(u.mul(b.z), v, b.w, g.y)), C = varying(c.rgb);
  m.colorNode = Fn(() => { const N = normalize(cross(P.dFdx(), P.dFdy())), V = normalize(cameraPosition.sub(P)), Nf = N.mul(step(0, dot(N, V)).mul(2).sub(1)), run = Q.y.mul(1.3).sub(U.time.mul(1.5)), f = nz(vec2(Q.x.mul(.85).add(Q.z), run.mul(1.7))).toVar(), f2 = nz(vec2(Q.x.mul(2.1), run.mul(3.7).add(f.r.mul(.3)))).g, clod = smoothstep(.36, .62, f.g.mul(.6).add(f2.mul(.4))), key = max(dot(Nf, KEY), 0), under = smoothstep(.55, .95, Q.y), body = mix(vec3(.05, .13, .29), C, key.mul(.8).add(.06).mul(clod.mul(.78).add(.26)));
    return mix(body, vec3(.03, .1, .25), under.mul(.75)).add(vec3(.75, .88, 1).mul(smoothstep(.62, .8, f2).mul(key).mul(.5))).add(vec3(.1, .34, .7).mul(abs(dot(Nf, V)).oneMinus().pow(3)).mul(.5)); })(); return m;
}
const rollGeo = () => { const L = [[-2.1, 0], [-1.5, .28], [-.95, .62], [-.45, .9], [0, 1.02], [.36, .96], [.56, .78], [.55, .58], [.38, .42], [.3, .28], [.42, .13], [.72, 0]].map(([x, y]) => new THREE.Vector3(x, y, 0)), C = new THREE.CatmullRomCurve3(L), g = sheet(34, 26, (u, v) => { const p = C.getPoint(v); return [p.x, Math.max(0, p.y), u * 2 - 1]; }), p = g.attributes.position, s = g.attributes.shell; for (let i = 0; i < p.count; i++) s.setX(i, (i % 27) / 26); return g; };

export class Arcana {
  /** only: names of the kinds wanted, when not all of them are. */
  constructor(scene, only) {
    const all = { patches: [patchGeo, patch, 16, 1], trenches: [trenchGeo, trench, 10, 2], crystals: [crystalGeo, crystal, 14, 0], roots: [rootGeo, root, 40, 0], halos: [haloGeo, halo, 1, 0], holes: [holeGeo, hole, 4, 0], discs: [accretionGeo, accretion, 4, 4], winds: [tornadoGeo, tornado, 2, 5], beams: [beamGeo, beam, 2, 5], domes: [domeGeo, dome, 4, 6], rolls: [rollGeo, roll, 4, 0] };
    this.all = Object.keys(all).filter(k => only ? only.includes(k) : k !== 'rolls').map(k => { const [g, m, n, o] = all[k]; return this[k] = new Kind(scene, g(), m(), n, o); });
  }
  get meshes() { return this.all.map(k => k.mesh); }
  step(dt) { for (const k of this.all) k.step(dt); }
  clear() { for (const k of this.all) k.clear(); }
}
