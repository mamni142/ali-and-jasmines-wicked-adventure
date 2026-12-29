// What the four schools call up: drakes of fire and water, hewn stones that heave out of the ground, a sphere of deep water and a small sun. Three meshes, three draw calls, and nothing drawn while nobody casts.
import * as THREE from 'three/webgpu';
import { Fn, attribute, varying, vec2, vec3, vec4, float, sin, cos, abs, mix, step, smoothstep, max, min, dot, cross, normalize, reflect, positionGeometry, cameraViewMatrix } from 'three/tsl';
import { U, nz, SPELL as PREMULT } from './shaders.js';
import { keep, clamp, noise3 } from './util.js';
import { shark, sharkMaterial } from './shark.js';

const TAU = Math.PI * 2, ridge = (v, w) => smoothstep(w, 0, abs(v.sub(.5)));
/* ---------- drakes ---------- */
/** One drake, nose at x = .62, tail at x = -4. part: 0 hide, 1 fin, 2 horn, 3 eye, 4 throat. */
function drake() {
  const P = [], N = [], K = [], tri = (a, b, c, k, n) => { let m = n; if (!m) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...q) || 1; m = [q, q, q].map(w => w.map(s => s / l)); } P.push(...a, ...b, ...c); N.push(...m[0], ...m[1], ...m[2]); K.push(k, k, k); };
  /** A tube through rings [x, y, half height, half width, z]; `sharp` lifts the crest of the back into a keel. */
  const tube = (R, k, seg = 12, sharp = 0) => { const at = (r, j) => { const a = j / seg * TAU, s = Math.sin(a), c = Math.cos(a), t = 1 + sharp * Math.max(0, s) ** 6; return [r[0], r[1] + s * r[2] * t, (r[4] || 0) + c * r[3]]; }, nm = (r, j) => { const a = j / seg * TAU, y = Math.sin(a) / (r[2] + .01), z = Math.cos(a) / (r[3] + .01), l = Math.hypot(y, z); return [0, y / l, z / l]; }; for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < seg; j++) { const a = R[i], b = R[i + 1], q = [at(a, j), at(b, j), at(b, j + 1), at(a, j + 1)], n = [nm(a, j), nm(b, j), nm(b, j + 1), nm(a, j + 1)]; tri(q[0], q[1], q[2], k, [n[0], n[1], n[2]]); tri(q[0], q[2], q[3], k, [n[0], n[2], n[3]]); } };
  const body = []; for (let i = 0; i <= 46; i++) { const u = i / 46, x = -.3 - u * 3.7, r = (.15 + .15 * Math.sin(Math.min(1, u * 2.7) * Math.PI * .62)) * (1 - u) ** .8 + .004; body.push([x, 0, r * 1.06, r * .92]); } tube(body, 0, 14, .25);
  tube([[-.34, 0, .16, .145], [-.2, .03, .2, .2], [-.04, .06, .2, .215], [.1, .07, .165, .19], [.24, .05, .115, .14], [.42, .035, .09, .115], [.56, .03, .075, .1], [.625, .025, .035, .055], [.635, .025, .002, .002]], 0, 14, .35); /* skull: broad behind the eyes, a long muzzle */
  tube([[-.16, -.1, .06, .12], [0, -.13, .06, .13], [.16, -.165, .045, .1], [.34, -.2, .036, .08], [.48, -.215, .022, .05], [.5, -.215, .002, .002]], 0, 10); tube([[-.1, -.045, .05, .1], [.2, -.075, .05, .08], [.4, -.09, .03, .05], [.42, -.09, .002, .002]], 4, 8); /* the open jaw and the light in the throat */
  for (const s of [-1, 1]) {
    tube([[0, .2, .05, .05, s * .13], [-.14, .3, .046, .046, s * .19], [-.32, .37, .036, .036, s * .23], [-.52, .39, .024, .024, s * .22], [-.7, .36, .002, .002, s * .17]], 2, 7); tube([[-.08, .06, .04, .04, s * .2], [-.22, .06, .03, .03, s * .29], [-.4, .1, .002, .002, s * .36]], 2, 6);
    tube([[.115, .145, .002, .002, s * .15], [.08, .15, .036, .02, s * .165], [.03, .155, .002, .002, s * .18]], 3, 6); for (let i = 0; i < 4; i++) { const x = .5 - i * .1, z = s * (.07 + i * .012); tri([x, -.02, z], [x - .035, -.02, z], [x - .02, -.1 + i * .012, z], 2); }
    for (const [x0, l, h] of [[-.75, .8, .55], [-1.5, .55, .32]]) for (let i = 0; i < 3; i++) tri([x0 - i * .12, .02, s * .2], [x0 - .14 - i * .12, .02, s * .2], [x0 - l * (.7 + i * .22), h * (.5 - i * .3), s * (.42 + h * (1 - i * .18))], 1); /* small swept wings */
  }
  for (let i = 0; i < 26; i++) { const u = i / 26, x = -.15 - u * 3.5, r = i < 2 ? .22 : (.15 + .15 * Math.sin(Math.min(1, u * 2.7) * Math.PI * .62)) * (1 - u) ** .8 * 1.2, h = (.2 + .16 * Math.sin(u * 9)) * (1 - u * .7); tri([x + .06, r * .9, 0], [x - .11, r * .9, 0], [x - .26, r + h, 0], 1); } /* the crest down the back */
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(K, 1)); return g;
}
/** i0 = head x y z, scale. i1 = heading x z, seed, how far out 0..1 (+2 for water, +4 while it fades: the part after the point is what is left). */
function drakeMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide, depthWrite: true }), a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), part = attribute('part', 'float'), g = positionGeometry, T = U.time, sd = b.z.mul(9), wet = step(1.999, b.w), grow = b.w.sub(wet.mul(2)).clamp(0, 1);
  const F = vec3(b.x, 0, b.y), R = vec3(b.y.negate(), 0, b.x), out = v => F.mul(v.x).add(vec3(0, v.y, 0)).add(R.mul(v.z)), s = g.x.negate().max(0), swing = s.min(1.5).div(1.5), w1 = s.mul(2.3).sub(T.mul(11)).add(sd), w2 = s.mul(1.7).sub(T.mul(8.5)).add(sd.mul(1.7));
  const off = vec3(0, sin(w1).mul(.17).mul(swing), sin(w2).mul(.27).mul(swing)), flap = step(.5, part).mul(step(part, 1.5)).mul(sin(T.mul(16).add(s.mul(3)).add(sd))).mul(abs(g.z)).mul(.32), breath = nz(vec2(s.mul(.33).sub(T.mul(.9)).add(sd), g.y.add(g.z).mul(.4))).r.sub(.5).mul(.12).mul(swing);
  const p = vec3(g.x.max(0).add(g.x.min(0).mul(grow)), g.y.mul(breath.add(1)).add(off.y).add(flap), g.z.mul(breath.add(1)).add(off.z)); m.positionNode = a.xyz.add(out(p).mul(a.w));
  const N0 = varying(out(attribute('normal', 'vec3'))), G = varying(g), Pt = varying(part), Sd = varying(sd), Wt = varying(wet), Gr = varying(grow);
  m.colorNode = Fn(() => {
    const V = U.view, N = normalize(N0), nv = abs(dot(N, V)), rim = nv.oneMinus(), fin = step(.5, Pt).mul(step(Pt, 1.5)), horn = step(1.5, Pt).mul(step(Pt, 2.5)), eye = step(2.5, Pt).mul(step(Pt, 3.5)), throat = step(3.5, Pt), back = G.x.negate().max(0), key = max(dot(N, normalize(vec3(-.45, .8, .35))), 0);
    const q = vec2(G.x.mul(.5).add(T.mul(1.25)).add(Sd), abs(G.z).mul(.9).add(G.y.mul(.7))), n1 = nz(q).toVar(), n2 = nz(q.mul(2.3).add(n1.rg.mul(.14))).toVar(), sx = G.x.mul(9), sy = G.y.mul(13).add(abs(G.z).mul(9)), scale = abs(sin(sx.add(sin(sy).mul(1.2)))).mul(abs(sin(sy))), v = n1.r.mul(.6).add(n2.g.mul(.4));
    const tail = smoothstep(.7, 3.6, back.div(Gr.max(.3))), torn = smoothstep(0, .12, v.sub(tail.mul(.62)).sub(fin.mul(.12)).sub(.1)).mul(smoothstep(0, .1, Gr));
    /* fire: a dark hide, glowing seams between the scales, a head of white gold */
    const heat = v.sub(.5).mul(2.4).add(.34).add(key.mul(.3)).add(smoothstep(-.5, .55, G.x).mul(.3)).sub(tail.mul(.25)).add(scale.mul(-.34)).add(fin.mul(.16)).toVar(), fire = mix(mix(vec3(.09, .012, .006), vec3(.95, .06, .003), smoothstep(.22, .52, heat)), mix(vec3(1.9, .4, .015), vec3(3, 1.9, .42), smoothstep(.92, 1.25, heat)), smoothstep(.5, .92, heat)).add(vec3(1.6, .32, .02).mul(rim.pow(2.6)).mul(.8)).toVar();
    fire.assign(mix(fire, vec3(.13, .05, .035).add(vec3(1.8, .6, .1).mul(rim.pow(2))).add(vec3(.5, .2, .1).mul(key)), horn)); 
    /* water: deep cobalt, light that runs through it, foam on every edge */
    const spec = smoothstep(.965, .999, max(dot(N, normalize(V.add(vec3(-.45, .8, .35)))), 0)).mul(smoothstep(.42, .62, n2.g)).mul(.7), foam = smoothstep(.56, .72, n2.r.mul(.55).add(n1.b.mul(.25)).add(rim.mul(.34)).add(tail.mul(.16)).add(fin.mul(.12))), caus = ridge(n2.b, .06).mul(.6), sea = mix(vec3(.003, .04, .22), vec3(.01, .3, .6), key.mul(.7).add(n1.r.mul(.4))).add(vec3(.08, .8, 1).mul(rim.pow(2.4)).mul(.8)).add(vec3(.1, .8, 1).mul(caus).mul(.6)).add(scale.mul(vec3(.0, .05, .1))).toVar();
    sea.assign(mix(sea, vec3(.72, .95, 1).mul(key.mul(.5).add(.55)), foam.mul(.6)).add(vec3(.8, 1.1, 1.2).mul(spec))); sea.assign(mix(sea, vec3(.2, .85, 1).mul(key.mul(.7).add(.45)).add(vec3(.6, 1, 1).mul(rim.pow(2)).mul(.5)), horn));
    const c = mix(fire, sea, Wt).toVar(); c.assign(mix(c, mix(vec3(3.4, 2.3, .7), vec3(1.4, 2.6, 2.8), Wt), max(eye, throat.mul(.85)))); const al = torn.mul(mix(float(1), float(.8), fin)); return vec4(c.mul(al), al.mul(mix(float(.94), float(.9), Wt)));
  })();
  return m;
}
/* ---------- hewn stones ---------- */
/** A pillar as tall as one, foot at 0: six rough sides, a slanting broken top, every face its own. */
function pillar() {
  const S = 7, H = [0, .22, .5, .76, .93, 1], at = (i, j) => { const a = (j % S) / S * TAU, h = H[i], top = i === 5, r = (top ? .3 : .5 - h * .13) * (1 + noise3(Math.cos(a) * 2.2, h * 3.1, Math.sin(a) * 2.2) * .34), y = h + (i > 3 ? Math.cos(a - .7) * .055 * (top ? 1.3 : 1) : 0); return [Math.cos(a) * r, y, Math.sin(a) * r]; }, P = [], B = [], t = (a, b, c, k) => { P.push(...a, ...b, ...c); B.push(...(k || [1, 0, 0, 0, 1, 0, 0, 0, 1])); };
  for (let i = 0; i < 5; i++) for (let j = 0; j < S; j++) { const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j + 1), d = at(i + 1, j); t(a, d, c, [1, 1, 0, 0, 1, 0, 0, 1, 1]); t(a, c, b, [1, 0, 1, 0, 1, 1, 0, 0, 1]); } for (let j = 0; j < S; j++) t([0, 1.015, 0], at(5, j + 1), at(5, j), [1, 1, 1, 0, 1, 1, 0, 1, 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('bary', new THREE.Float32BufferAttribute(B, 3)); g.computeVertexNormals(); return g;
}
/** i0 = foot x y z, thickness. i1 = yaw, lean away from yaw, light in the runes (gold above 0, storm blue below), height. */
function stoneMaterial() {
  const m = new THREE.MeshLambertNodeMaterial(), a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), g = positionGeometry, cy = cos(b.x), sy = sin(b.x), cl = cos(b.y), sl = sin(b.y), turn = v => { const x = v.x.mul(cl).add(v.y.mul(sl)), y = v.y.mul(cl).sub(v.x.mul(sl)); return vec3(x.mul(cy).sub(v.z.mul(sy)), y, x.mul(sy).add(v.z.mul(cy))); };
  m.positionNode = a.xyz.add(turn(g.mul(vec3(a.w, b.w, a.w)))); const N = varying(normalize(turn(attribute('normal', 'vec3').div(vec3(a.w, b.w, a.w))))); m.normalNode = N.transformDirection(cameraViewMatrix); const P = varying(g), L = varying(b.z), S = varying(b.x), H = varying(b.w), B = varying(attribute('bary', 'vec3')), iron = step(varying(a.w), .3);
  const q = vec2(P.x.add(P.z).mul(.5).add(S), P.y.mul(H).mul(.42)), n = nz(q), n2 = nz(q.mul(3.1)), edge = smoothstep(.09, 0, min(min(B.x, B.y), B.z)).mul(n2.g), soil = smoothstep(.34, 0, P.y.add(n.b.sub(.5).mul(.2)));
  const rock = mix(vec3(.1, .092, .1), vec3(.27, .24, .235), n.r.mul(.75).add(n2.r.mul(.35))).mul(ridge(n.g, .03).mul(-.55).add(1)).add(edge.mul(.09)); m.colorNode = mix(mix(rock, vec3(.05, .034, .026).mul(n2.r.add(.5)), soil.mul(.85)), vec3(.026, .028, .036).add(edge.mul(.1)), iron);
  /* letters cut into the sides: short strokes in a column, lit from inside */
  const col = P.y.mul(H).mul(3.4), row = col.floor(), f = col.fract(), side = P.x.mul(1.1).add(P.z.mul(.35)), k1 = sin(row.mul(12.9).add(S)).mul(.12), k2 = sin(row.mul(7.3).add(S.mul(3))).mul(.12), stroke = max(smoothstep(.05, .015, abs(side.sub(k1).sub(f.sub(.5).mul(.34)))), max(smoothstep(.05, .015, abs(side.sub(k2).add(f.sub(.5).mul(.26)))), smoothstep(.09, .03, abs(f.sub(.5))).mul(step(abs(side), .16)))).mul(step(.16, f)).mul(step(f, .84)).mul(smoothstep(.2, .3, P.y)).mul(smoothstep(.92, .84, P.y));
  const pow = abs(L), hue = mix(vec3(.16, .5, 1.5), vec3(1.7, .82, .2), step(0, L)); m.emissiveNode = hue.mul(stroke.mul(1.25).add(ridge(n.g, .014).mul(.3)).add(soil.mul(.035))).mul(pow); return m;
}
/* ---------- spheres ---------- */
/** i0 = centre and radius, i1 = (kind: 0 water, 1 sun), seed, wobble, what is left 0..1. */
function orbMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.FrontSide }), a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), g = positionGeometry, T = U.time, sd = b.y.mul(7), sun = b.x; const w = sin(g.x.mul(3.1).add(T.mul(5.1)).add(sd)).add(sin(g.y.mul(3.7).sub(T.mul(4.3)))).add(sin(g.z.mul(2.9).add(T.mul(6.2)).add(sd))).mul(.026).mul(b.z.mul(3).add(1)).mul(sun.mul(-.8).add(1)); m.positionNode = a.xyz.add(g.mul(w.add(1)).mul(a.w));
  const N = varying(normalize(g)), Sn = varying(sun), Sd = varying(sd), Left = varying(b.w), wob = varying(w);
  m.colorNode = Fn(() => {
    const V = U.view, nv = max(dot(N, V), 0), rim = nv.oneMinus(), q = vec2(N.x.add(N.z.mul(.6)), N.y.sub(N.z.mul(.5))), a1 = nz(q.mul(.34).add(vec2(T.mul(.05), T.mul(-.09))).add(Sd)).toVar(), a2 = nz(q.mul(.62).add(a1.rg.mul(.2)).sub(vec2(T.mul(.07), 0))).toVar(), spec = smoothstep(.95, .99, max(dot(N, normalize(V.add(vec3(-.5, .85, .3)))), 0)), spec2 = smoothstep(.985, .997, max(dot(N, normalize(V.add(vec3(.7, .2, .5)))), 0));
    const caus = ridge(a1.g, .05).add(ridge(a2.r, .035).mul(.7)), sky = max(reflect(V.negate(), N).y, 0), wa = rim.pow(2.1).mul(.62).add(.26).add(caus.mul(.12)).clamp(0, .94), water = mix(vec3(.002, .06, .2), vec3(.02, .34, .56), a1.r.mul(.7).add(N.y.mul(.3))).mul(wa.mul(1.3)).add(vec3(.2, .95, 1.1).mul(caus).mul(nv).mul(.28)).add(vec3(.3, .95, 1.1).mul(rim.pow(3.2)).mul(.75)).add(vec3(.25, .5, .6).mul(sky.pow(3)).mul(.35)).add(vec3(1.1, 1.2, 1.2).mul(spec.add(spec2.mul(.6)))).add(vec3(.5, .9, 1).mul(wob.max(0)).mul(1.6));
    const s1 = nz(q.mul(.8).add(vec2(T.mul(.09), T.mul(-.13))).add(Sd)), s2 = nz(q.mul(1.7).add(s1.rg.mul(.26)).sub(vec2(T.mul(.12), 0))), cell = s2.r.mul(.6).add(s1.b.mul(.4)).sub(.5).mul(2.5).add(.5), h = cell.mul(.8).add(nv.mul(.26)).sub(.08), star = mix(mix(vec3(.45, .02, .002), vec3(1.7, .24, .008), smoothstep(.24, .5, h)), mix(vec3(2.1, .62, .03), vec3(2.8, 1.75, .42), smoothstep(.72, .95, h)), smoothstep(.46, .74, h)).add(vec3(2, .4, .02).mul(rim.pow(3))), sa = smoothstep(0, .24, nv.add(cell.sub(.5).mul(.5)));
    return mix(vec4(water, wa), vec4(star.mul(sa), sa), Sn).mul(Left);
  })();
  return m;
}
const MAX = [10, 26, 5, 6];
export class Summons {
  constructor(scene, instanced) {
    const add = (geo, mat, n, order, stride = 8) => { const I = instanced(geo, n, stride), q = new THREE.Mesh(I.g, mat); q.frustumCulled = false; q.renderOrder = order; q.visible = false; scene.add(q); return { I, q, live: [] }; };
    this.pool = [add(drake(), drakeMaterial(), MAX[0], 4), add(pillar(), stoneMaterial(), MAX[1], 0), add(new THREE.IcosahedronGeometry(1, 7), orbMaterial(), MAX[2], 5), add(shark(), sharkMaterial(), MAX[3], 4, 12)];
  }
  get meshes() { return this.pool.map(p => p.q); }
  /** q: { x, y, z, s, dx, dz, seed, wet }. Whoever sent it moves it; `go` lets it dissolve behind itself. */
  drake(q) { Object.assign(q, { t: 0, left: 1 }); this.pool[0].live.push(q); return q; }
  /** q: { x, z, w thickness, h height, yaw, lean, delay, dur, hue 1 gold, -1 storm }. Rises by itself, stands, sinks. */
  stone(q) { this.pool[1].live.push(Object.assign({ delay: 0, dur: 1.4, hue: 1, lean: .1, yaw: 0, y: 0 }, q, { t: 0 })); return this.pool[1].live.at(-1); }
  /** q: { x, y, z, r, sun, seed, wob }. Whoever made it moves it and sets `dead`. */
  orb(q) { this.pool[2].live.push(Object.assign({ sun: 0, seed: Math.random(), wob: 0, left: 1 }, q, { t: 0 })); return this.pool[2].live.at(-1); }
  /** q: { x, y, z, s, yaw, pitch, roll, jaw, thrash, blood }. The hunt moves it (combat/sharks.js); `go` lets it fall apart into water. */
  shark(q) { this.pool[3].live.push(Object.assign({ pitch: 0, roll: 0, jaw: 0, thrash: 0, blood: 0, seed: Math.random(), left: 1 }, q, { t: 0 })); return this.pool[3].live.at(-1); }
  clear() { for (const p of this.pool) { p.live.length = 0; p.q.visible = false; } }
  update(dt) {
    this.pool.forEach((p, k) => {
      keep(p.live, q => !q.dead); if (!p.live.length) { p.q.visible = false; return; } const A = p.I.a; let n = 0;
      for (const q of p.live) {
        if (n >= MAX[k]) break; q.t += dt;
        if (k === 0) { if (q.go) { q.left -= dt * 3.4; if (q.left <= 0) { q.dead = true; continue; } } A.set([q.x, q.y, q.z, q.s * Math.min(1, .55 + q.t * 4), q.dx, q.dz, q.seed, Math.min(.998, Math.max(.02, Math.min(1, q.t * 5) * q.left)) + (q.wet ? 2 : 0)], n++ * 8); }
        else if (k === 1) { const t = q.t - q.delay; if (t < 0) continue; if (t > q.dur + .5) { q.dead = true; continue; } const u = Math.min(1, t / .13), up = u < 1 ? 1.12 * (1 - (1 - u) ** 2) : 1 + .12 * Math.exp(-(t - .13) * 12) * Math.cos((t - .13) * 34), down = clamp((t - q.dur) / .5) ** 2; A.set([q.x, q.y - q.h * (1 - up) - q.h * 1.15 * down, q.z, q.w, q.yaw, q.lean, q.hue * (Math.exp(-t * 2.6) * 2.4 + .55) * (1 - down), q.h], n++ * 8); }
        else if (k === 3) { if (q.go) { q.left -= dt * 3; if (q.left <= 0) { q.dead = true; continue; } } A.set([q.x, q.y, q.z, q.s * Math.min(1, .5 + q.t * 4), q.yaw, q.pitch, q.roll, q.jaw, q.seed, q.thrash, q.left, q.blood], n++ * 12); }
        else A.set([q.x, q.y, q.z, q.r, q.sun, q.seed, q.wob, q.left], n++ * 8);
      }
      p.I.g.instanceCount = n; p.q.visible = n > 0; if (n) p.I.buf.needsUpdate = true;
    });
  }
}
