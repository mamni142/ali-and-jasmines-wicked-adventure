// Living flames: every fire is two nested teardrop meshes, eaten into tongues by noise that climbs them.
// Wind, dashes and shockwaves bend the tips; the same slow flicker drives the lights.
import * as THREE from 'three/webgpu';
import { Fn, attribute, varying, vec2, vec3, vec4, float, sin, abs, mix, step, smoothstep, max, dot, cross, length, normalize, positionGeometry } from 'three/tsl';
import { U, nz, SPELL as PREMULT, unveil, indoors, strands, pyre, PYRE } from './shaders.js';
import { instanced } from './vfx.js';
import { rand, TAU, keep } from './util.js';

/** Smooth flicker around 1: three sines that never line up plus a slow drift. No strobing. */
export const flicker = (t, s) => 1 + Math.sin(t * 2.3 + s * 5.1) * .045 + Math.sin(t * 5.7 + s * 2.7) * .04 + Math.sin(t * 9.1 + s * 8.3) * .025 + Math.sin(t * .61 + s) * .06;

function teardrop(nu = 12, nv = 9) { const P = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const a = i / nu * TAU, v = j / nv, r = (.62 + .38 * Math.sin(Math.min(1, v / .3) * Math.PI / 2)) * (1 - v) ** .72; P.push(Math.cos(a) * r, v, Math.sin(a) * r); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; }

/** i0 = foot + height, i1 = (radius, seed, core?, 10 if small + how far it has burned out 0..1) */
export function flameMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.FrontSide }), a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), g = positionGeometry, T = U.time, v0 = g.y, sd0 = b.y.mul(7);
  m.positionNode = Fn(() => {
    const up = v0.pow(1.6), gust = nz(a.xz.mul(.02).add(vec2(T.mul(-.045), T.mul(.012)))).r.sub(.42), sp = T.add(sd0), lick = vec2(sin(v0.mul(8).sub(sp.mul(7))), sin(v0.mul(6.5).sub(sp.mul(5.6)).add(1.7))).mul(b.x).mul(v0).mul(.34), bend = vec2(gust.mul(.9).add(.06), gust.mul(.25)).toVar();
    for (let i = 0; i < 4; i++) { const q = U.push.element(i), d = a.xz.sub(q.xy), l = length(d).max(.05); bend.addAssign(d.div(l).mul(smoothstep(q.z.add(1.1), q.z.mul(.3), l)).mul(q.w).mul(.75)); }
    const o = bend.clamp(-1, 1).mul(up).mul(a.w).add(lick), stretch = sin(sp.mul(4.3)).mul(.05).add(sin(sp.mul(7.9)).mul(.035)).add(1);
    return a.xyz.add(vec3(g.x.mul(b.x).add(o.x), v0.mul(a.w).mul(stretch).sub(dot(o, o).mul(.3)), g.z.mul(b.x).add(o.y)));
  })();
  const G = varying(g), D = varying(b);
  m.colorNode = Fn(() => {
    const v = G.y, dir = normalize(G.xz.add(1e-4)), sd = D.y.mul(7), core = D.z, small = smoothstep(9, 9.9, D.w), burnt = D.w.sub(small.mul(10)), face = max(dot(dir, normalize(U.view.xz)), 0), side = dir.x;
    const n1 = nz(vec2(side.mul(.13).add(sd), v.mul(.3).sub(T.mul(.62)))).toVar(), n2 = nz(vec2(side.mul(.3).add(n1.g.sub(.5).mul(.24)).sub(sd), v.mul(.62).sub(T.mul(1.12)))).g, turb = n1.r.mul(.62).add(n2.mul(.38));
    const k = float(.62).add(turb.sub(.5).mul(mix(float(1.7), float(.75), small)).mul(smoothstep(.04, .5, v))).sub(v.pow(1.35).mul(mix(float(.72), float(.6), small))).sub(face.oneMinus().pow(2.2).mul(.26).mul(v.add(.35))).sub(burnt.mul(v.mul(.35).add(.42))).toVar();
    const body = smoothstep(.2, .235, k).mul(smoothstep(.0, .13, v.add(turb.sub(.5).mul(.16)))), char = smoothstep(.12, .17, k).mul(smoothstep(.3, .6, v)).mul(small.oneMinus()), wisp = smoothstep(.02, .13, k).mul(smoothstep(.5, .85, v)).mul(smoothstep(1, .92, v)).mul(small.oneMinus());
    const heat = k.add(v.oneMinus().mul(.24)), shell = mix(mix(vec3(.55, .012, .001), vec3(1.15, .062, .002), smoothstep(.25, .4, heat)), vec3(1.4, .36, .01), smoothstep(.55, .82, heat)), heart = mix(vec3(1.5, .5, .03), vec3(2.5, 1.62, .62), smoothstep(.62, .92, heat)), tone = mix(shell, heart, core);
    const dark = vec3(.024, .0022, .0006).mul(char.mul(body.oneMinus())), smoke = vec3(.05, .042, .066).mul(wisp.mul(char.oneMinus()).mul(body.oneMinus()).mul(.42)), shellOnly = core.oneMinus();
    return vec4(tone.mul(body).add(dark.add(smoke).mul(shellOnly)), max(body.mul(mix(float(.86), float(.95), core)), max(char.mul(.72), wisp.mul(.3)).mul(shellOnly)));
  })();
  return m;
}

/** list: { x, y, z, h, r, small } */
export function createFires(group, list) {
  const wicks = list.filter(f => f.small), open = list.filter(f => !f.small).sort((a, b) => a.z - b.z), add = (I, mat) => { const o = attribute('i0', 'vec4'); mat.positionNode = mat.positionNode.sub(vec3(0, indoors(o.xz).mul(step(U.houseCut.y.sub(.6).min(mix(float(99), float(8.2), U.houseTower.x)), o.y)).mul(80), 0)); /* a fire on the floor above goes with that floor */ I.buf.setUsage(THREE.StaticDrawUsage); const q = new THREE.Mesh(I.g, mat); q.frustumCulled = false; q.renderOrder = 3; group.add(q); };
  if (wicks.length) { const I = instanced(teardrop(), wicks.length * 2, 8); wicks.forEach((f, i) => { const s = (i * .381966) % 1; I.a.set([f.x, f.y, f.z, f.h, f.r, s, 0, 10], i * 8); I.a.set([f.x, f.y + f.h * .02, f.z, f.h * .56, f.r * .52, s, 1, 10], (wicks.length + i) * 8); }); add(I, flameMaterial()); } // shells first, cores on top of them
if (open.length) { const n = open.length, I = instanced(tear(), n * 2, 8); open.forEach((f, i) => { const sd = (i * .381966 + .13) % 1; I.a.set([f.x, f.y, f.z, f.h, f.r, sd, i * 2.4, 0], i * 8); I.a.set([f.x, f.y + f.h * .01, f.z, f.h * .56, f.r * .6, sd, i * 2.4, 1], (n + i) * 8); }); add(I, tearMaterial()); }
  const wisps = list.filter(f => f.wisp); if (wisps.length) { const I = instanced(sheet(14), wisps.length * 2, 8); wisps.forEach((f, i) => { for (let k = 0; k < 2; k++) I.a.set([f.x + (k ? .09 : -.07), f.y + f.h * .8, f.z, f.wisp * (k ? .8 : 1), .3, .37 * k + .11 * i, 0, 0], (i * 2 + k) * 8); }); add(I, wispMaterial()); }
  const big = list.filter(f => !f.small || f.sparks);
  /** Two or three sparks a second from each fire near enough to see. */
  return (dt, fx, px, pz, H) => { for (const f of big) if (!f.off && (!H || Math.abs(f.y - 1 - H.H) < 3) && Math.abs(f.x - px) < 17 && Math.abs(f.z - pz) < 14 && Math.random() < dt * 4.6 * (f.rate ?? 1)) { const a = rand(TAU); fx.embers(f.x + Math.cos(a) * f.r * .6, f.y - (H?.H || 0) + f.h * rand(.35, .8), f.z + Math.sin(a) * f.r * .6, 1, Math.random() < .4 ? 0xffc468 : 0xff7a22, { dir: a + 1.4, cone: .3, speed: f.small ? .5 : 1.1, up: f.small ? .8 : 1.7, g: -.5, life: rand(1.3, 2.2), size: f.small ? .016 : .026, drag: .7 }); } };
}

/** One lick of fire with a body: round at the foot, drawn out to a curling tip. */
function tear(nu = 20, nv = 20) { const P = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = i / nu * TAU, v = j / nv, r = 2.33 * v ** .42 * (1 - v) ** .95; P.push(Math.cos(a) * r, v, Math.sin(a) * r); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; }
/** i0 = foot + height, i1 = (radius, seed, heading of its curl, core) */
function tearMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.FrontSide }), a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), g = positionGeometry, T = U.time, v0 = g.y, V = U.view, sd = b.y.mul(9), dir0 = normalize(g.xz.add(1e-4));
  m.positionNode = Fn(() => {
    const curl = sin(v0.mul(3.6).sub(T.mul(3.1)).add(sd.mul(5))).mul(.15).add(sin(v0.mul(7.5).sub(T.mul(6.3)).add(sd.mul(9))).mul(.055)).mul(v0.pow(1.3)).add(v0.mul(v0).mul(.1)), h = vec2(sin(b.z), sin(b.z.add(1.571))), q = vec2(curl).mul(h).mul(a.w).toVar();
    q.addAssign(vec2(nz(a.xz.mul(.02).add(vec2(T.mul(-.045), 0))).r.sub(.45).mul(.22).add(U.gust.mul(sin(T.mul(11).add(v0.mul(5))).mul(.12).add(.42))), U.gust.mul(.1)).mul(v0.pow(1.7)).mul(a.w));
    for (let i = 0; i < 4; i++) { const p = U.push.element(i), d = a.xz.sub(p.xy), l = length(d).max(.05); q.addAssign(d.div(l).mul(smoothstep(p.z.add(1.1), p.z.mul(.3), l)).mul(p.w).mul(.4).mul(v0.pow(1.6)).mul(a.w)); }
    const swell = nz(vec2(dir0.x.mul(.17).add(dir0.y.mul(.11)).add(sd), v0.mul(.42).sub(T.mul(.62)))).r.sub(.5).mul(smoothstep(.08, .5, v0)).mul(1.5).add(1), rise = sin(T.mul(4.1).add(sd.mul(6))).mul(.06).add(sin(T.mul(7.3).add(sd.mul(3))).mul(.04)).add(1);
    return a.xyz.add(vec3(g.x.mul(b.x).mul(swell).add(q.x), v0.mul(a.w).mul(rise).sub(dot(q, q).mul(.35)), g.z.mul(b.x).mul(swell).add(q.y)));
  })();
  const G = varying(g), D = varying(b);
  m.colorNode = Fn(() => {
    const v = G.y, dir = normalize(G.xz.add(1e-4)), right = normalize(vec2(V.z, V.x.negate())), n = normalize(vec3(dir.x, v.sub(.32).mul(.9), dir.y)), face = dot(n, V).clamp(0, 1), side = dot(dir, right), s0 = D.y.mul(9), core = D.w;
    const n1 = nz(vec2(side.mul(.16).add(s0), v.mul(.34).sub(T.mul(.66)))).toVar(), n2 = nz(vec2(side.mul(.36).add(n1.g.sub(.5).mul(.3)).sub(s0), v.mul(.75).sub(T.mul(1.25)))).toVar(), n3 = nz(vec2(side.mul(.9).add(n2.r.sub(.5).mul(.3)), v.mul(1.5).sub(T.mul(2.1)).add(s0))).g, turb = n1.r.mul(.5).add(n2.g.mul(.34)).add(n3.mul(.16)).sub(.5);
    const k = face.pow(.8).mul(.95).add(turb.mul(2.1).mul(smoothstep(.02, .55, v))).sub(v.pow(1.3).mul(.62)).sub(.06).toVar(), /* the skin of a flame has no edge: it thins out to nothing, and its foot is lost in the embers */ body = smoothstep(.03, .52, k.add(n3.sub(.5).mul(.22))).mul(smoothstep(-.02, .2, v.add(turb.mul(.22)))), heat = k.mul(.62).add(v.oneMinus().pow(1.6).mul(.5)).add(turb.mul(.55)).add(core.mul(.16));
    const tone = mix(mix(mix(vec3(.03, .012, .012), mix(vec3(.5, .018, .002), vec3(1.45, .17, .006), smoothstep(.12, .36, heat)), smoothstep(.02, .17, heat)), vec3(1.9, .6, .04), smoothstep(.34, .62, heat)), vec3(2.3, 1.75, .92), smoothstep(.68, .98, heat));
    const st = strands(side.mul(.55), v, D.y.mul(5.1)), hot = heat.mul(.9).add(st.x.mul(.26)).sub(st.y.mul(.34)); return vec4(mix(tone, pyre(hot), PYRE).mul(body).mul(1.14), body.mul(mix(float(.7), float(.6), core)));
  })();
  return m;
}
/** A sheet that always turns its broad side to the camera and leans with it, so a flame seen from above still stands tall. */
function sheet(nv = 7) { const P = [], I = []; for (let j = 0; j <= nv; j++) P.push(-1, j / nv, 0, 1, j / nv, 0); for (let j = 0; j < nv; j++) { const a = j * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; }
/** i0 = foot + height, i1 = (half width, seed, lean sideways, how far it has burned out 0..1) */
function tongueMaterial(outdoors = false) {
  const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide }), a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), g = positionGeometry, T = U.time, V = U.view, v0 = g.y;
  const right = normalize(vec3(V.z, 0, V.x.negate())), scr = cross(V, right), up = normalize(scr.mul(.62).add(vec3(0, .5, 0))), sway = sin(v0.mul(5).sub(T.mul(8)).add(b.y.mul(40))).mul(.13).mul(v0).mul(b.x).add(b.z.mul(v0.pow(1.5)));
  let bend = vec2(0);
  if (outdoors) { const gust = nz(a.xz.mul(.02).add(vec2(T.mul(-.045), T.mul(.012)))).r.sub(.42); bend = Fn(() => { const o = vec2(gust.mul(.7).add(.05), gust.mul(.2)).toVar(); for (let i = 0; i < 4; i++) { const q = U.push.element(i), d = a.xz.sub(q.xy), l = length(d).max(.05); o.addAssign(d.div(l).mul(smoothstep(q.z.add(1.1), q.z.mul(.3), l)).mul(q.w).mul(.75)); } return o.clamp(-1, 1); })().mul(v0.pow(1.6)).mul(a.w); } // wind, dashes and shockwaves lean it
  const at = a.xyz.add(right.mul(g.x.mul(b.x).add(sway))).add(up.mul(v0.sub(.06).mul(a.w))).add(V.mul(.12)).add(vec3(bend.x, 0, bend.y)); m.positionNode = at; const W = varying(at), root = varying(a.xyz);
  const G = varying(g.xy), D = varying(b), R = varying(b.x.div(a.w.max(.05)));
  m.colorNode = Fn(() => {
    const x = G.x, v = G.y, sd = vec2(D.y.mul(7.3), D.y.mul(3.1)), burnt = D.w, ux = x.mul(R);
    const n1 = nz(vec2(ux.mul(.34), v.mul(.3).sub(T.mul(.7))).add(sd)).toVar(), xx = x.add(n1.r.sub(.5).mul(v.mul(1.5).add(.2))).toVar(), n2 = nz(vec2(xx.mul(R).mul(.62).add(n1.g.sub(.5).mul(.2)), v.mul(.5).sub(T.mul(1.15))).sub(sd)).toVar(), n3 = nz(vec2(xx.mul(R).mul(1.5), v.mul(1.1).sub(T.mul(2)).add(n2.r.sub(.5).mul(.3))).add(sd.yx)).g;
    const turb = n2.g.mul(.64).add(n3.mul(.36)), w = v.oneMinus().max(0).pow(.62).mul(.86).add(.02), k = float(1).sub(abs(xx).div(w)).mul(.85).add(turb.sub(.5).mul(2.5).mul(smoothstep(.0, .5, v).mul(.8).add(.2))).sub(v.mul(.24)).sub(burnt.mul(v.mul(.7).add(.75))).add(.06).toVar();
    const foot = smoothstep(.02, .2, v.add(n2.r.sub(.5).mul(.16))).mul(smoothstep(1, .72, abs(x))).mul(smoothstep(1, .9, v)), st = strands(xx.mul(R).mul(1.1), v, D.y.mul(5.1)), soft = smoothstep(.0, .3, k.sub(st.y.mul(v.mul(.5).add(.1))).add(st.x.mul(.1))).mul(foot), body = mix(smoothstep(.03, .1, k).mul(foot), soft, PYRE), ash = smoothstep(-.3, .02, k).mul(foot).mul(smoothstep(.15, .5, v)), heat = k.sub(v.mul(.42)).add(n3.sub(.5).mul(.5)).sub(burnt.mul(.5));
    const tone = mix(mix(mix(vec3(.2, .004, .0006), vec3(1.05, .045, .001), smoothstep(-.24, .02, heat)), vec3(1.45, .3, .008), smoothstep(.08, .34, heat)), vec3(1.9, 1.02, .2), smoothstep(.44, .7, heat));
    const hot = heat.mul(.78).add(st.x.mul(.34)).sub(st.y.mul(.44)).add(v.oneMinus().pow(3).mul(.22)).sub(.02), fine = mix(tone, pyre(hot), PYRE);
    return vec4(fine.mul(body).add(vec3(.0116, .0033, .0024).mul(ash.mul(body.oneMinus()))), max(body.mul(mix(float(.88), smoothstep(-.1, .6, hot).mul(.42).add(.42), PYRE)), ash.mul(mix(float(.42), float(.24), PYRE)))).mul(outdoors ? float(1) : max(unveil(W, root), smoothstep(1.4, 1.6, D.y)));
  })();
  return m;
}
/** Thin twilight smoke curling up from a fire. i0 = foot + height, i1 = (half width, seed) */
function wispMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide }), a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), g = positionGeometry, T = U.time, V = U.view, v0 = g.y, right = normalize(vec3(V.z, 0, V.x.negate())), up = normalize(cross(V, right).mul(.62).add(vec3(0, .5, 0)));
  const curl = U.gust.mul(v0.pow(1.4)).mul(.5).add(sin(v0.mul(5.5).sub(T.mul(1.5)).add(b.y.mul(17))).mul(.17).add(sin(v0.mul(11).sub(T.mul(2.3)).add(b.y.mul(31))).mul(.06)).mul(v0.pow(.8)).add(v0.pow(1.7).mul(.32)));
  m.positionNode = a.xyz.add(right.mul(g.x.mul(b.x).mul(v0.mul(.8).add(.45)).add(curl))).add(up.mul(v0.mul(a.w)));
  const G = varying(g.xy), D = varying(b);
  m.colorNode = Fn(() => {
    const x = G.x, v = G.y, n = nz(vec2(x.mul(.12).add(D.y.mul(5)), v.mul(.55).sub(T.mul(.13)))), off = n.r.sub(.5).mul(1.7), w = v.mul(.34).add(.1), thread = smoothstep(w, 0, abs(x.sub(off))), veil = smoothstep(w.mul(2.6), 0, abs(x.sub(off.mul(.5)))).mul(.35), k = thread.mul(.7).add(veil).mul(smoothstep(.25, .6, n.g.add(.12))).mul(smoothstep(0, .18, v)).mul(smoothstep(1, .35, v)).mul(smoothstep(1, .7, abs(x))).mul(.4);
    return vec4(mix(vec3(.5, .22, .12), vec3(.2, .165, .33), smoothstep(0, .3, v)).mul(k), k.mul(.6));
  })();
  return m;
}
/** Flames that come and go: rise fast, travel, burn out from the tips down. */
const byZ = (a, b) => a.z - b.z;
export class Blaze {
  constructor(scene, max = 150) { this.max = max; this.live = []; this.I = instanced(sheet(), max, 8); this.mesh = new THREE.Mesh(this.I.g, tongueMaterial()); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false; scene.add(this.mesh); }
  /** vx, vz: travel, eased out over drag; swirl turns the path round (cx, cz). */
  add(x, z, h, r, dur, o = {}) { const f = { x, z, y: 0, h, r, dur, vx: 0, vz: 0, drag: 3, spin: 0, cx: x, cz: z, delay: 0, ...o, t: 0, s: Math.random() }; if (this.live.length < this.max) this.live.push(f); return f; }
  update(dt) {
    const A = this.I.a; let n = 0; keep(this.live, f => f.dead ? false : f.delay > 0 ? (f.delay -= dt, true) : (f.t += dt) < f.dur).sort(byZ); // far to near
    for (const f of this.live) { if (f.delay > 0) continue; const e = Math.exp(-f.drag * dt); f.x += f.vx * dt; f.z += f.vz * dt; f.vx *= e; f.vz *= e; if (f.spin) { const a = f.spin * dt, c = Math.cos(a), s = Math.sin(a), dx = f.x - f.cx, dz = f.z - f.cz, vx = f.vx; f.x = f.cx + dx * c - dz * s; f.z = f.cz + dx * s + dz * c; f.vx = vx * c - f.vz * s; f.vz = vx * s + f.vz * c; f.spin *= Math.exp(-f.drag * .55 * dt); }
      const t = f.t / f.dur, up = Math.min(1, f.t / .13), g = (1 - (1 - up) ** 3) * (1 + t * .15), burn = Math.max(0, (t - .3) / .7) ** 1.3; const o = n++ * 8; A[o] = f.x; A[o + 1] = f.y; A[o + 2] = f.z; A[o + 3] = f.h * g * 1.25; A[o + 4] = f.r * 1.75 * (.6 + .4 * up); A[o + 5] = f.s + (f.solid ? 2 : 0); A[o + 6] = -Math.max(-.6, Math.min(.6, f.vx * .07)); A[o + 7] = burn; }
    this.I.g.instanceCount = n; this.mesh.visible = n > 0; if (n) this.I.buf.needsUpdate = true;
  }
}

/** A ball of fire with volume: it swells in lumps, tears open from the noise and rolls away as smoke.
 *  i0 = centre + radius, i1 = (t 0..1, seed, seconds, soot: 1 = a billow of black smoke lit from beneath by the fire it left) */
function burstMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.FrontSide }), a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), g = positionGeometry, t = b.x, T = U.time;
  const vol = (p, n) => { const w = n.abs().pow(3), s = w.x.add(w.y).add(w.z); return nz(p.yz).mul(w.x).add(nz(p.zx).mul(w.y)).add(nz(p.xy).mul(w.z)).div(s); }; // the noise seen from three sides: no pole, no seam
  const lump = vol(g.mul(.3).add(b.y.mul(7)).add(vec3(0, t.mul(-.16), 0)), g).r.sub(.5), soot = b.w, size = mix(float(1).sub(t.mul(-6.5).exp()).mul(.95).add(.12), t.sqrt().mul(.85).add(.35), soot);
  m.positionNode = a.xyz.add(g.mul(a.w).mul(size).mul(lump.mul(1.5).add(1)).mul(vec3(1, .92, 1))).add(vec3(t.mul(t).mul(soot).mul(a.w).mul(.5), t.mul(a.w).mul(mix(float(.42), float(2.1), soot)), 0));
  const G = varying(g), D = varying(b);
  m.colorNode = Fn(() => {
    const n = normalize(G), t = D.x, sd = D.y.mul(7), face = dot(n, U.view).clamp(0, 1), roll = vec3(0, t.mul(-.34), t.mul(.1));
    const n1 = vol(n.mul(.34).add(sd).add(roll), n).toVar(), n2 = vol(n.mul(.86).add(n1.rgr.sub(.5).mul(.32)).sub(sd).add(roll.mul(2.2)), n).toVar(), n3 = vol(n.mul(1.9).add(n2.grg.sub(.5).mul(.4)).add(sd.mul(3)).add(roll.mul(3)), n).r.toVar(), v = smoothstep(.27, .73, n1.r.mul(.46).add(n2.g.mul(.34)).add(n3.mul(.2))).sub(smoothstep(.62, .1, face).mul(.34)).toVar();
    const dis = mix(float(-.3), float(.98), t.pow(mix(float(.9), float(1.25), D.w))), al = smoothstep(dis, dis.add(.18), v).mul(smoothstep(.04, .3, face)), left = v.sub(dis), heat = left.mul(.72).add(face.mul(.22)).sub(t.mul(.3)).add(n2.r.sub(.5).mul(1.1)).add(n3.sub(.5).mul(.8));
    const tone = mix(mix(mix(vec3(.0137, .003, .0015), vec3(.5, .012, .001), smoothstep(.02, .2, heat)), vec3(1.5, .115, .001), smoothstep(.16, .38, heat)), mix(vec3(1.9, .75, .07), vec3(3, 2.3, 1.25), smoothstep(.86, 1.1, heat)), smoothstep(.56, .84, heat));
    const under = smoothstep(.35, -.75, n.y.add(n2.g.sub(.5).mul(.7))).mul(t.oneMinus().pow(2.4)), coal = mix(vec3(.007, .005, .007), vec3(.062, .05, .056), smoothstep(.35, .75, n2.g.mul(.6).add(n3.mul(.4))).mul(smoothstep(-.5, .8, n.y))).add(vec3(1.5, .2, .016).mul(under).mul(n1.r.mul(1.2))), veil = al.mul(mix(float(.96), smoothstep(0, .12, t).mul(.82), D.w));
    return vec4(mix(tone.mul(al), coal.mul(veil), D.w), veil);
  })();
  return m;
}
export class Burst {
  constructor(scene, max = 30) { this.max = max; this.live = []; this.I = instanced(new THREE.IcosahedronGeometry(1, 5), max, 8); this.mesh = new THREE.Mesh(this.I.g, burstMaterial()); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false; scene.add(this.mesh); }
  add(x, y, z, r, dur = .32, soot = 0) { this.live.push({ x, y, z, r, dur, soot, t: 0, s: Math.random() }); if (this.live.length > this.max) this.live.shift(); }
  update(dt) { let n = 0; keep(this.live, f => (f.t += dt) < f.dur).sort(byZ); for (const f of this.live) this.I.a.set([f.x, f.y, f.z, f.r, f.t / f.dur, f.s, f.dur, f.soot], n++ * 8); this.I.g.instanceCount = n; this.mesh.visible = n > 0; if (n) this.I.buf.needsUpdate = true; }
}
