// Signature attacks: swirling ground waves in polar space, twisted columns and light ribbons that give them height.
// Every pattern samples noise at a point that has itself been wound round the centre, so nothing is straight and nothing has a seam.
import * as THREE from 'three/webgpu';
import { Fn, attribute, varying, vec2, vec3, vec4, float, sin, cos, abs, mix, smoothstep, step, exp, max, dot, cross, atan, length, normalize, floor, fract, positionGeometry, cameraPosition } from 'three/tsl';
import { U, nz, SPELL as PREMULT, unveil } from './shaders.js';

const TAU = 6.28318, inst = () => ['i0', 'i1', 'i2', 'i3'].map(k => attribute(k, 'vec4'));
const wind = (p, a) => { const c = cos(a), s = sin(a); return vec2(p.x.mul(c).sub(p.y.mul(s)), p.x.mul(s).add(p.y.mul(c))); };
/** Three octaves, each bent by the one before. Returns the sum and its finest layer. */
const fbm3 = (q, sd) => { const a = nz(q.mul(.085).add(sd)).toVar(), w = a.rg.sub(.5).toVar(), b = nz(q.mul(.19).add(w.mul(.34)).sub(sd)).toVar(), c = nz(q.mul(.43).add(b.rg.sub(.5).mul(.22)).add(sd.mul(2))); return { n: smoothstep(.27, .73, a.r.mul(.5).add(b.g.mul(.33)).add(c.r.mul(.17))), fine: c.r, soft: a.g }; };

/** Disc in rings, so the wave can swell off the ground instead of lying flat. */
export function discGeometry(nu = 72, nv = 12) { const P = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const a = i / nu * TAU, r = j / nv; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; }
/** Open tube: x, z on the unit circle, y 0..1. */
export function tubeGeometry(nu = 48, nv = 14) { const P = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const a = i / nu * TAU; P.push(Math.cos(a), j / nv, Math.sin(a)); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; }
/** Five strips; x = side, y = 0..1 up, z = strip number. */
export function strandGeometry(n = 5, nv = 40) { const P = [], I = []; for (let k = 0; k < n; k++) { const o = P.length / 3; for (let j = 0; j <= nv; j++) P.push(-1, j / nv, k, 1, j / nv, k); for (let j = 0; j < nv; j++) { const a = o + j * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; }

export const DISC = { FIRE: 0, ICE: 1, VOLT: 2, GALAXY: 3 };
/** i0 = position + radius, i1 = (yaw, t, seed, height), i2 = colour + alpha, i3 = (roll, spin, seconds, 0) */
export function discMaterial(kind) {
  const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide }), [a, b, c, e] = inst(), g = positionGeometry, r0 = length(g.xz), t0 = b.y;
  // The burning crest stands proud of the stones and rolls round with the swirl
  const front0 = t0.oneMinus().pow(kind === DISC.FIRE ? 2.6 : 3).oneMinus(), hump = kind === DISC.FIRE ? .62 : kind === DISC.VOLT ? .22 : 0;
  const swell = hump ? smoothstep(.3, .82, r0).mul(smoothstep(1, .86, r0)).mul(nz(wind(g.xz, r0.mul(3.5).sub(U.time.mul(6))).mul(.42).add(b.z.mul(7))).r.sub(.25).max(0)).mul(2.2 * hump).mul(b.w).mul(smoothstep(0, .12, t0)).mul(smoothstep(1, .35, t0)) : float(0);
  const off = varying(a.xz.sub(U.player.xz).add(g.xz.mul(a.w).mul(front0.mul(.82).add(.18)))); // calm eye round the wizard
  const span = kind === DISC.FIRE || kind === DISC.VOLT ? front0.mul(.82).add(.18) : float(1);
  { const P = a.xyz.add(vec3(g.x.mul(a.w).mul(span), swell, g.z.mul(a.w).mul(span))); m.positionNode = P.add(normalize(cameraPosition.sub(P)).mul(U.bright.mul(.4))); } /* over the banks of trodden snow, not under them */
  const Q = varying(g.xz), D = varying(b), C = varying(c), R = varying(a.w), S = varying(e.z), Sp = varying(span);
  m.colorNode = Fn(() => {
    const wide = kind === DISC.ICE ? 1.15 : 1, p = Q.mul(wide).toVar(), r = length(p).toVar(), t = D.y, sd = D.z.mul(7), T = U.time, W = p.mul(R).mul(Sp).div(wide).toVar(), sec = t.mul(S);
    if (kind === DISC.FIRE) {
      const q = wind(W, r.mul(3.5).sub(T.mul(6))), f = fbm3(q.mul(1.15), sd), n = f.n.toVar(), hollow = smoothstep(.0, .62, r.sub(t.mul(.75))).mul(.52); // the middle burns out first
      const k = n.mul(.95).add(hollow).sub(smoothstep(.74, 1, r).mul(.72)).sub(smoothstep(.3, 1, t).mul(1.05)).sub(.44).toVar(), rim = smoothstep(1, .93, r);
      const body = smoothstep(0, .05, k).mul(rim), ash = smoothstep(-.34, -.06, k).mul(rim), heat = k.add(f.fine.sub(.5).mul(.34));
      const tone = mix(mix(vec3(.4, .008, .0008), vec3(1.25, .1, .002), smoothstep(.06, .24, heat)), vec3(3.2, 1.75, .46), smoothstep(.44, .74, heat).mul(t.mul(-.9).add(1)));
      const al = max(body.mul(.94), ash.mul(.82)).mul(smoothstep(1, .82, t));
      return vec4(tone.mul(body).add(vec3(.0116, .0033, .0024).mul(ash).mul(body.oneMinus())).mul(smoothstep(1, .82, t)), al).mul(smoothstep(.75, 1.25, length(off)));
    }
    if (kind === DISC.VOLT) {
      const jit = floor(T.mul(24)).mul(.0131), q = wind(W, r.mul(4.5).sub(T.mul(9))), f = fbm3(q, sd), kink = nz(W.mul(.33).add(jit)).rg.sub(.5).mul(.2), f2 = nz(q.mul(.13).add(vec2(f.soft.sub(.5), f.fine.sub(.5)).mul(.26)).add(kink).add(jit.mul(.2))).toVar(), env = smoothstep(0, .06, t).mul(smoothstep(1, .55, t)), fade = smoothstep(1, .72, r.add(f.soft.sub(.5).mul(.5)));
      const w1 = abs(f2.r.sub(.5)), w2 = abs(f2.g.sub(.5)), arc = smoothstep(.017, .004, w1).add(smoothstep(.009, .002, w2).mul(.6)).mul(smoothstep(.1, .3, r)), glow = smoothstep(.09, 0, w1).pow(2).mul(.34).add(smoothstep(.06, 0, w2).pow(2).mul(.2)), gas = smoothstep(.4, .85, f.n), white = smoothstep(.0065, .001, w1).mul(smoothstep(.5, .62, f.soft)), eye = exp(r.mul(r).mul(-190)).mul(smoothstep(.4, .05, t));
      return vec4(vec3(.02, .3, .92).mul(arc.mul(1.15).add(glow)).add(vec3(.03, .026, .17).mul(gas)).add(vec3(1.5, 1.9, 2.1).mul(white)).add(vec3(1.2, 1.8, 2.4).mul(eye)).add(vec3(.007, .0022, .024)).mul(fade).mul(env), fade.mul(.84).mul(env));
    }
    if (kind === DISC.ICE) {
      // Broken ice: long plates with straight edges, each at its own angle to the light, dark water-blue cracks between some of them, dull rime on top
      const turn = exp(sec.mul(-4.5)).oneMinus().mul(-.7), q = wind(W, r.mul(1.1).add(turn)).toVar(), lg = r.max(.08), a = nz(W.mul(.075).add(sd)).toVar(), g2 = vec2(atan(q.y, q.x).mul(2.55), r.mul(R).mul(.62 / 1.15)).add(a.rg.sub(.5).mul(.9)).toVar(), c0 = floor(g2).toVar(), f0 = fract(g2).toVar(), d1 = float(9).toVar(), d2 = float(9).toVar(), id = vec2(0).toVar();
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const o = vec2(i, j), cc = c0.add(o), cw = vec2(cc.x.add(16).mod(16), cc.y), h = fract(sin(vec2(dot(cw, vec2(127.1, 311.7)), dot(cw, vec2(269.5, 183.3)))).mul(4375.85)), l = length(o.add(h).sub(f0)); d2.assign(d2.min(d1.max(l))); id.assign(mix(id, h, step(l, d1))); d1.assign(d1.min(l)); }
      const crack = d2.sub(d1).toVar(), grow = exp(sec.mul(-7)).oneMinus(), lim = grow.mul(float(.5).add(id.x.sub(.5).mul(.3)).add(a.g.sub(.5).mul(.45))), d = lim.sub(r).sub(smoothstep(.96, 1.15, r).mul(.5)).toVar(), frost = nz(W.mul(.9).add(sd)).r.mul(.5).add(nz(W.mul(2.3)).g.mul(.5)).toVar();
      const melt = smoothstep(.55, 1, t), keep = mix(float(1), smoothstep(melt.mul(1.25).sub(.03), melt.mul(1.25), id.y.mul(.6).add(r.mul(.5)).add(.02)), step(.55, t)), body = smoothstep(0, .008, d).mul(keep), rim = smoothstep(-.05, -.01, d).mul(keep), seam = smoothstep(.07, .02, crack).mul(smoothstep(.3, .5, a.r)), bevel = smoothstep(.2, .07, crack).mul(smoothstep(.02, .08, crack)), lead = smoothstep(.035, .004, d).mul(mix(float(.35), float(3), exp(sec.mul(-5)))), cellN = nz(floor(W.mul(11)).div(97)).a, glint = step(.975, cellN).mul(sin(T.mul(4).add(cellN.mul(900))).mul(.5).add(.5).pow(4)).mul(2);
      const slab = mix(vec3(.008, .05, .115), vec3(.07, .24, .37), id.x.mul(.75).add(frost.sub(.5).mul(.6)).clamp(0, 1)), ice = mix(slab, vec3(.34, .5, .58), smoothstep(.5, .74, frost).mul(.5).add(smoothstep(.16, 0, d).mul(.4)).min(1)).add(vec3(.35, .6, .7).mul(bevel).mul(.35)).mul(seam.mul(-.9).add(1));
      return vec4(ice.add(vec3(.86, .97, 1).mul(lead)).add(glint).mul(body).add(vec3(.003, .0097, .031).mul(rim).mul(body.oneMinus())), max(body.mul(.9), rim.mul(.8)));
    }
    // GALAXY: two starlit arms wound inward over obsidian
    const lg = r.max(.03).log(), w = atan(p.y, p.x).div(TAU).add(lg.mul(-.62)).add(r.mul(.35)).sub(T.mul(.55)).toVar(), n1 = nz(vec2(w, lg.mul(.16).add(T.mul(.2))).add(vec2(0, sd))).toVar(), n2 = nz(vec2(w.mul(2).add(n1.g.sub(.5).mul(.22)), lg.mul(.36).add(T.mul(.42)))).toVar(), n3 = nz(vec2(w.mul(6).add(n2.r.sub(.5).mul(.3)), lg.mul(.8).add(T.mul(.8)))).r; // whole turns of a tiling texture: no seam, and time pulls everything inward
    const arm = sin(w.mul(TAU * 2).add(n1.r.sub(.5).mul(3.4))).mul(.5).add(.5).toVar(), cloud = smoothstep(.3, .72, n1.r.mul(.4).add(n2.g.mul(.35)).add(n3.mul(.25))), env = smoothstep(0, .1, t).mul(smoothstep(1, .93, t)), edge = smoothstep(1, .74, r.add(n2.r.sub(.5).mul(.4))), hole = smoothstep(.12, .2, r), lit = arm.pow(2.4).mul(cloud.mul(1.15).add(.12)), fil = smoothstep(.045, .006, abs(n2.g.sub(.5))).add(smoothstep(.04, .006, abs(n3.sub(.5))).mul(.5)).mul(arm);
    const cellP = wind(p, lg.mul(-2).sub(T.mul(2.2))).mul(R).mul(7), cellN = nz(floor(cellP).div(211)).a, star = step(.965, cellN).mul(smoothstep(.42, .1, length(fract(cellP).sub(.5)))).mul(sin(T.mul(9).add(cellN.mul(700))).mul(.4).add(.6));
    const hue = mix(mix(vec3(.12, .015, .5), vec3(.95, .05, .68), smoothstep(.12, .5, lit)), vec3(1.6, .74, .2), smoothstep(.55, .95, lit).mul(smoothstep(.95, .3, r)));
    return vec4(hue.mul(lit.mul(.9).add(fil.mul(.6))).add(vec3(1.4, 1.1, 1.4).mul(star)).mul(hole).add(vec3(.006, .0015, .0176)).mul(edge).mul(env), edge.mul(.9).mul(env));
  })();
  return m;
}

/** One unbroken wall of fire running outwards: four skins one behind the other. x = round the ring 0..1, y = up, z = skin 0 (front) .. 1. */
export function wallGeometry(nu = 132, nv = 11, ns = 4) { const P = [], I = []; for (let k = ns - 1; k >= 0; k--) { const o = P.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) P.push(i / nu, j / nv, k / (ns - 1)); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = o + i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; }
export function wallMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide }), [a, b, , e] = inst(), g = positionGeometry, T = U.time, t = b.y, v0 = g.y, k0 = g.z, sd0 = b.z.mul(7);
  const run = t.oneMinus().pow(2.6).oneMinus(), n1 = nz(vec2(g.x.mul(5).add(k0.mul(.21)).add(T.mul(.12)), sd0.add(T.mul(.35)))).r, n2 = nz(vec2(g.x.mul(16).sub(k0.mul(.37)).sub(T.mul(.3)), sd0.sub(T.mul(.8)))).g; /* whole turns of the noise, so the ring has no seam */
  const tall = smoothstep(.28, .72, n1).mul(1.05).add(n2.sub(.5).mul(1.25)).add(.38).max(.12).mul(b.w).mul(smoothstep(0, .16, t)).mul(smoothstep(1, .45, t).mul(.75).add(.25)).mul(k0.mul(-.3).add(1)), lean = v0.mul(v0).mul(.1).add(n2.sub(.5).mul(v0).mul(.22));
  const rad = a.w.mul(run.mul(.84).add(.16)).mul(n1.sub(.5).mul(.2).add(1)).sub(k0.mul(a.w).mul(run.mul(.06).add(.03))).add(lean).max(.05), an = g.x.mul(TAU).add(v0.mul(.22)).add(run.mul(1.1)).add(k0.mul(.3)).add(b.x);
  const at = a.xyz.add(vec3(cos(an).mul(rad), v0.mul(tall), sin(an).mul(rad))); m.positionNode = at; const G = varying(g), D = varying(b), W0 = varying(at), R0 = varying(rad);
  m.colorNode = Fn(() => {
    const x = G.x, v = G.y, s = G.z, sd = D.z.mul(7), t = D.y, tw = v.mul(.35).add(R0.mul(.12)).add(s.mul(.31)).sub(T.mul(.42)); /* the turbulence itself is wound round the middle */
    const n1 = nz(vec2(x.mul(7).add(tw), v.mul(.24).sub(T.mul(.62)).add(sd))).toVar(), n2 = nz(vec2(x.mul(17).add(tw.mul(1.4)).add(n1.g.sub(.5).mul(.3)), v.mul(.52).sub(T.mul(1.15)).sub(sd))).toVar(), n3 = nz(vec2(x.mul(38).sub(tw).add(n2.r.sub(.5).mul(.3)), v.mul(1.1).sub(T.mul(1.9)))).r;
    const n = smoothstep(.27, .73, n1.r.mul(.46).add(n2.g.mul(.34)).add(n3.mul(.2))), end = smoothstep(.42, 1, t), k = n.mul(1.25).sub(v.mul(.78)).sub(end.mul(v.mul(.35).add(.95))).sub(.1).toVar(), foot = smoothstep(0, .18, v), crest = smoothstep(1, .84, v);
    const body = smoothstep(0, .13, k).mul(foot).mul(crest), soot = smoothstep(-.4, -.04, k).mul(smoothstep(.18, .5, v)).mul(crest).mul(smoothstep(1, .7, t)), heat = k.add(v.oneMinus().mul(.34)).add(n3.sub(.5).mul(.35)).sub(end.mul(.3)).sub(s.mul(.12)).sub(.15);
    const tone = mix(mix(mix(vec3(.05, .01, .006), vec3(.85, .03, .001), smoothstep(.04, .22, heat)), vec3(1.9, .3, .008), smoothstep(.2, .5, heat)), vec3(3.4, 2, .5), smoothstep(.62, 1.02, heat));
    return vec4(tone.mul(body).add(vec3(.012, .008, .009).mul(soot).mul(body.oneMinus())), max(body.mul(.8), soot.mul(.5))).mul(unveil(W0, W0));
  })();
  return m;
}
/** Fire funnel (volt = false) or a cylinder of ionised air (volt = true). */
export function columnMaterial(volt) {
  const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide }), [a, b, , e] = inst(), g = positionGeometry, t = b.y, v0 = g.y, sd0 = b.z.mul(7), T = U.time;
  const d = wind(g.xz, v0.mul(3.2).sub(T.mul(volt ? 9 : 7))), wob = nz(d.mul(.3).add(vec2(sd0, v0.mul(.5).sub(T.mul(.9))))).r.sub(.5), rise = volt ? smoothstep(0, .12, t) : smoothstep(-.12, .24, t), prof = volt ? v0.mul(-.12).add(1) : mix(float(1.12), float(.3), smoothstep(0, .9, v0)).add(sin(v0.mul(9).sub(T.mul(8))).mul(.05)), rad = a.w.mul(prof.add(wob.mul(volt ? .16 : .55))).mul(volt ? float(1) : t.mul(.25).add(.9));
  const at = a.xyz.add(vec3(d.x.mul(rad).add(volt ? 0 : sin(v0.mul(4).sub(T.mul(5))).mul(v0).mul(.22)), v0.mul(b.w).mul(rise), d.y.mul(rad))); m.positionNode = at; const W0 = varying(at);
  const N = varying(d), G = varying(g), D = varying(b);
  m.colorNode = Fn(() => {
    const v = G.y, dir = normalize(G.xz), sd = D.z.mul(7), t = D.y, face = abs(dot(normalize(N), vec2(0, 1))), w = wind(dir, v.mul(volt ? 5.5 : 3.6));
    const n1 = nz(w.mul(.2).add(vec2(sd, v.mul(.42).sub(T.mul(volt ? 1.1 : .85))))).toVar(), n2 = nz(w.mul(.46).add(vec2(n1.g.sub(.5).mul(.34), v.mul(.8).sub(T.mul(1.7)))).sub(sd)).toVar(), n3 = nz(w.mul(1.05).add(vec2(n2.r.sub(.5).mul(.3), v.mul(1.5).sub(T.mul(2.7))))).r;
    if (volt) {
      const jit = floor(T.mul(24)).mul(.017), l1 = abs(nz(w.mul(.27).add(vec2(jit, v.mul(.5).sub(T.mul(.4)))).add(n1.rg.sub(.5).mul(.24))).r.sub(.5)), arc = smoothstep(.026, .004, l1), env = smoothstep(0, .08, t).mul(smoothstep(1, .5, t)).mul(smoothstep(1, .45, v)).mul(smoothstep(0, .06, v)).mul(smoothstep(.02, .4, face)), haze = smoothstep(.45, .8, n1.r.mul(.6).add(n2.g.mul(.4)));
      return vec4(vec3(.03, .26, .9).mul(arc.mul(.8).add(haze.mul(.2)).add(smoothstep(.1, 0, l1).mul(.22))).add(vec3(.5, .8, 1.1).mul(smoothstep(.006, .001, l1))).mul(env), haze.mul(.2).add(arc.mul(.2)).mul(env));
    }
    const n = smoothstep(.28, .72, n1.r.mul(.48).add(n2.g.mul(.34)).add(n3.mul(.18))), k = n.mul(1.05).sub(v.mul(v).mul(.36)).sub(smoothstep(.5, 1, t).mul(v.mul(.5).add(.75))).sub(smoothstep(.45, .05, face).mul(.3)).add(v.oneMinus().pow(3).mul(.1)).sub(.17).toVar();
    const body = smoothstep(0, .06, k).mul(smoothstep(1, .9, v)), ash = smoothstep(-.18, -.01, k).mul(smoothstep(1, .85, v)), heat = k.add(n3.sub(.5).mul(.3)), tone = mix(mix(vec3(.42, .008, .0008), vec3(1.3, .115, .002), smoothstep(.05, .22, heat)), vec3(2.6, 1.35, .32), smoothstep(.42, .72, heat).mul(v.mul(-.45).add(1)));
    return vec4(tone.mul(body).add(vec3(.0116, .0033, .0024).mul(ash).mul(body.oneMinus())), max(body.mul(.86), ash.mul(.5))).mul(unveil(W0, W0));
  })();
  return m;
}

/** Five ribbons of starlight standing round the vortex; they wind inward and are gone when it collapses. */
export function strandMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide }), [a, b] = inst(), g = positionGeometry, t = b.y, v = g.y, T = U.time, fall = t.mul(t).mul(t), an = g.z.mul(TAU / 5).add(v.mul(2.6)).add(T.mul(2.2)).add(fall.mul(7)).add(b.z.mul(6)), rad = a.w.mul(fall.oneMinus().mul(.94).add(.06)).mul(sin(v.mul(3.14)).mul(-.24).add(1)).mul(sin(g.z.mul(2.4)).mul(.08).add(1));
  const wide = sin(v.mul(3.1416)).max(0).pow(1.35).mul(nz(vec2(v.mul(.5).sub(T.mul(.3)), g.z.mul(.17))).r.mul(1.3).add(.2)).mul(.42);
  const at = a.xyz.add(vec3(cos(an).mul(rad).add(g.x.mul(wide)), v.mul(b.w).mul(smoothstep(0, .16, t)).mul(fall.mul(-.55).add(1)), sin(an).mul(rad))), W0 = varying(at); m.positionNode = at;
  const P = varying(g), D = varying(b);
  m.colorNode = Fn(() => {
    const u = P.x, v = P.y, t = D.y, s = P.z.mul(.31), n = nz(vec2(u.mul(.09).add(s), v.mul(.75).sub(T.mul(.9)))).r, h = abs(u.add(n.sub(.5).mul(1.1))), env = smoothstep(0, .12, t).mul(smoothstep(1, .96, t)).mul(smoothstep(0, .36, v).pow(1.4)).mul(smoothstep(1, .5, v).pow(1.4)), core = smoothstep(.2, .03, h), veil = smoothstep(1, .15, abs(u)).mul(n), dust = step(.93, nz(vec2(floor(u.mul(3)).mul(.13).add(s), floor(v.mul(46).sub(T.mul(26))).div(61))).a).mul(smoothstep(1, .5, abs(u)));
    return vec4(mix(vec3(.55, .09, 1.3), vec3(1.5, .72, .2), smoothstep(.35, .7, n)).mul(veil.mul(.75)).add(vec3(1.7, 1.15, 1.6).mul(core)).add(vec3(1.5, 1.1, .7).mul(dust)).mul(env), veil.mul(.22).add(core.mul(.25)).mul(env)).mul(unveil(W0, W0));
  })();
  return m;
}

/** The moment a fireball leaves the staff. cone = false: a flared ring of fire with runes in it, square to the shot; true: the tongue of flame through it.
 *  yaw is the aim. The ring leans a little toward the camera so it never closes to a line. */
export function muzzleMaterial(cone) {
  const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide }), [a, b, , e] = inst(), g = positionGeometry, T = U.time, t = b.y, v0 = g.y, aim = vec3(cos(b.x), 0, sin(b.x));
  const N = cone ? aim : normalize(aim.add(U.view.mul(step(0, dot(aim, U.view)).mul(2).sub(1)).mul(.75))), X = normalize(vec3(sin(b.x).negate(), 0, cos(b.x))), Y = cross(X, N).negate(), open = exp(t.mul(-9)).oneMinus(), d0 = wind(g.xz, cone ? v0.mul(2).sub(T.mul(16)) : t.mul(3.2));
  const wob = nz(d0.mul(.33).add(vec2(b.z.mul(7), T.mul(cone ? 2 : .7)))).r.sub(.5), rad = cone ? a.w.mul(v0.pow(.7).mul(.3).add(.07)).mul(wob.mul(.9).add(1)) : a.w.mul(open).mul(v0.mul(wob.mul(.5).add(.62)).add(.58)), along = cone ? v0.mul(a.w).mul(smoothstep(-.1, .22, t)).mul(1.25) : v0.mul(v0).mul(a.w).mul(.24);
  m.positionNode = a.xyz.add(X.mul(d0.x.mul(rad))).add(Y.mul(d0.y.mul(rad))).add(N.mul(along));
  const G = varying(g), D = varying(b);
  m.colorNode = Fn(() => {
    const v = G.y, dir = normalize(G.xz), t = D.y, sd = D.z.mul(7);
    if (cone) {
      const n1 = nz(dir.mul(.24).add(vec2(sd, v.mul(.6).sub(T.mul(2.6))))).toVar(), n2 = nz(wind(dir, v.mul(1.6)).mul(.5).add(vec2(n1.g.mul(.3), v.mul(1.1).sub(T.mul(4.2))))).g, k = n1.r.mul(.6).add(n2.mul(.4)).sub(.5).mul(1.8).add(.62).sub(v.mul(.72)).sub(smoothstep(.25, 1, t).mul(1.2)).toVar(), body = smoothstep(.05, .13, k).mul(smoothstep(1, .85, v)).mul(smoothstep(0, .08, v)), heat = k.sub(v.mul(.25));
      return vec4(mix(mix(vec3(.55, .012, .001), vec3(1.5, .2, .004), smoothstep(.05, .28, heat)), vec3(2.4, 1.35, .34), smoothstep(.38, .62, heat)).mul(body), body.mul(.8));
    }
    const n1 = nz(dir.mul(.36).add(vec2(sd, v.mul(.4).sub(T.mul(1.3))))).toVar(), n2 = nz(wind(dir, v.mul(.5).add(T.mul(1.5))).mul(.85).add(n1.rg.sub(.5).mul(.3))).g, turb = n1.r.mul(.5).add(n2.mul(.5)).sub(.5), gone = smoothstep(.35, 1, t);
    const k = v.oneMinus().mul(1.1).add(turb.mul(1.9)).sub(.42).sub(gone.mul(1.15)).toVar(), body = smoothstep(.0, .08, k).mul(smoothstep(0, .02, v)), char = smoothstep(-.22, 0, k).mul(smoothstep(1, .8, v)), rim = smoothstep(.02, .06, v).mul(smoothstep(.14, .08, v)).mul(smoothstep(gone.mul(1.5).sub(.12), gone.mul(1.5), n1.r.mul(.6).add(n2.mul(.4)))).mul(smoothstep(.8, .3, t));
    const cell = atan(dir.y, dir.x).div(TAU).mul(12), id = floor(cell), f = fract(cell).sub(.5), rv = v.sub(.4).div(.2), h = fract(sin(id.mul(12.99)).mul(43.7)), stem = smoothstep(.09, .04, abs(f)).mul(smoothstep(1, .85, abs(rv))), arm = smoothstep(.16, .06, abs(abs(f).mul(2.4).add(rv.mul(h.sub(.5).sign())).sub(h.mul(.5)))).mul(smoothstep(.32, .26, abs(f))).mul(smoothstep(1, .85, abs(rv))), rune = max(stem, arm).mul(smoothstep(.85, .4, t));
    const tone = mix(vec3(.62, .012, .001), vec3(1.5, .19, .004), smoothstep(.12, .5, k));
    return vec4(tone.mul(body).mul(rune.mul(-.4).add(1)).add(vec3(3.2, 1.95, .7).mul(max(rim, rune.mul(.6).mul(body)))).add(vec3(.0116, .0033, .0024).mul(char.mul(body.oneMinus()))), max(max(body.mul(.85), char.mul(.5)), rim.mul(.6)));
  })();
  return m;
}
