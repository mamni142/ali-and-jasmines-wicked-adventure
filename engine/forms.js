// Sculpted effect meshes: slash arcs, flared shock crowns and rising helices.
// One shader for all: noise scrolls along the surface and eats it away, white core, saturated body, dark frame.
import * as THREE from 'three/webgpu';
import { Fn, attribute, varying, uv, vec2, vec3, vec4, float, sin, cos, abs, mix, smoothstep, step, exp, max, min, pow, atan, normalize, positionGeometry } from 'three/tsl';
import { U, nz, SPELL as PREMULT } from './shaders.js';
import { keep } from './util.js';
import { DISC, discGeometry, tubeGeometry, strandGeometry, discMaterial, wallGeometry, wallMaterial, columnMaterial, strandMaterial, muzzleMaterial } from './novas.js';

export const F = { SLASH: 0, CROWN: 1, HELIX: 2, FIREWAVE: 3, WALL: 4, ICEDISC: 5, VOLTDISC: 6, GALAXY: 7, PILLAR: 8, IONS: 9, STRANDS: 10, MUZZLE: 11, CONE: 12 };
const grid = (nu, nv, f) => { const P = [], T = [], I = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { P.push(...f(i / nu, j / nv)); T.push(i / nu, j / nv); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g; };
const { PI } = Math, SHAPES = [
  () => grid(96, 8, (u, v) => { const a = (u - .5) * 3.5, w = Math.sin(PI * u ** 1.25) ** 1.15 + .004, r = 1 - (1 - v) * .3 * w; return [Math.cos(a) * r, Math.sin(v * PI) * .1 * w + (1 - v) * .07, Math.sin(a) * r]; }),
  () => grid(64, 8, (u, v) => { const a = u * 2 * PI, r = .5 + .5 * v ** .75; return [Math.cos(a) * r, v * v * .62 + v * .12, Math.sin(a) * r]; }),
  () => { const one = grid(48, 4, (u, v) => { const a = u * 1.25 * PI, w = Math.sin(PI * Math.min(1, u * .96 + .03)) ** .6, r = .95 - u ** .7 * .6 + (v - .5) * .1; return [Math.cos(a) * r, u * .95 + (v - .5) * .42 * w, Math.sin(a) * r]; }), P = [], T = [], I = [], p = one.attributes.position, t = one.attributes.uv; for (let k = 0; k < 3; k++) { const c = Math.cos(k * 2 * PI / 3), s = Math.sin(k * 2 * PI / 3), h = 1 - k * .16; for (let i = 0; i < p.count; i++) { P.push(p.getX(i) * c - p.getZ(i) * s, p.getY(i) * h, p.getX(i) * s + p.getZ(i) * c); T.push(t.getX(i) + k * 2, t.getY(i)); } for (const i of one.index.array) I.push(i + k * p.count); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g; },
  () => grid(168, 12, (u, v) => [Math.cos(u * 2 * PI), v, Math.sin(u * 2 * PI)]),
  () => wallGeometry(), () => discGeometry(24, 6), () => discGeometry(48, 8), () => discGeometry(24, 6), () => tubeGeometry(), () => tubeGeometry(36, 8), () => strandGeometry(), () => tubeGeometry(60, 7), () => tubeGeometry(30, 9)
];
/** One continuous wall of fire sweeping outward. Everything is sampled on the circle itself, so no seam and no repeated tongue.
 *  v = 0 is the leading edge on the ground; roll 0 stands up as a wall, roll 1 lies down as the burning carpet behind it. */
function fireWave() {
  const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide }), a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), tint = attribute('i2', 'vec4'), e = attribute('i3', 'vec4'), g = positionGeometry, T = U.time;
  const t = b.y, sd = b.z.mul(7), v0 = g.y, dir0 = g.xz, R = a.w.mul(t.oneMinus().pow(2.7).oneMinus().mul(.9).add(.1)), l1 = nz(dir0.mul(.23).add(sd)).r, l2 = nz(dir0.mul(.62).add(sd.mul(1.7)).add(T.mul(.22))).g, lie = e.x;
  const high = b.w.mul(l1.sub(.5).mul(3).add(l2.sub(.5).mul(3.4)).add(1).max(.3)).mul(smoothstep(0, .12, t).mul(.6).add(.4)).mul(smoothstep(1.05, .35, t)), rad = R.mul(l1.sub(.5).mul(.36).add(l2.sub(.5).mul(.2)).add(1)), tw = v0.mul(l2.mul(.5).add(.12)).mul(lie.oneMinus()), c = cos(tw), s = sin(tw), dx = dir0.x.mul(c).sub(dir0.y.mul(s)), dz = dir0.x.mul(s).add(dir0.y.mul(c));
  const rr = rad.mul(mix(v0.mul(v0).mul(.2).add(.96), float(1).sub(v0.mul(.86)), lie)), y = mix(v0.mul(high), sin(v0.mul(PI)).mul(.16).add(.05), lie); m.positionNode = a.xyz.add(vec3(dx.mul(rr), y, dz.mul(rr)));
  const Q = varying(g), D = varying(b), L = varying(lie), C = varying(tint);
  m.colorNode = Fn(() => {
    const d = normalize(Q.xz), v = Q.y, t = D.y, sd = D.z.mul(7), T = U.time;
    const w1 = nz(d.mul(v.mul(.1).add(.5).sub(T.mul(.16))).add(sd)), w2 = nz(d.mul(v.mul(.2).add(1.15).sub(T.mul(.34))).add(sd.mul(2.3))), warp = vec2(w1.r.sub(.5), w2.g.sub(.5)); // two layers drifting at different speeds bend the ones below
    const n1 = nz(d.mul(v.mul(.24).add(1.05).sub(T.mul(.52))).add(warp.mul(.42)).add(sd)).r, n2 = nz(d.mul(v.mul(.4).add(1.9).sub(T.mul(.95))).add(warp.yx.mul(.5)).sub(sd)).g, n3 = nz(d.mul(v.mul(.7).add(3.6).sub(T.mul(1.5))).add(warp.mul(.3))).r, turb = smoothstep(.2, .8, n1.mul(.52).add(n2.mul(.33)).add(n3.mul(.15)));
    const gap = smoothstep(.62, .3, w1.g).mul(.42), age = smoothstep(.28, 1, t).mul(1.05), k = turb.mul(1.05).add(v.oneMinus().mul(.5)).sub(v.mul(mix(float(.62), float(.34), L))).sub(gap).sub(age).sub(L.mul(.16)).toVar();
    const top = smoothstep(1, .86, v), body = smoothstep(.36, .41, k).mul(top), smoke = smoothstep(.17, .3, k).mul(top).mul(smoothstep(.08, .4, v));
    const heat = k.sub(.36).mul(1.25).add(v.oneMinus().pow(2).mul(mix(float(.42), float(.2), L))).sub(t.mul(.3)), gold = smoothstep(.66, .78, heat), hot = smoothstep(.2, .44, heat), char = smoothstep(.13, .02, heat), lead = smoothstep(.11, .015, v).mul(L.oneMinus()).mul(t.oneMinus());
    const tone = mix(mix(mix(vec3(.55, .009, .002), vec3(1.3, .15, .006), hot), vec3(1, .68, .17).mul(1.7), gold), vec3(.03, .006, .004), char).add(vec3(1, .86, .5).mul(lead).mul(1.1));
    const cold = step(C.r, C.b), wisp = max(body.mul(.55), smoothstep(.14, .5, k).mul(top).mul(.5)).mul(smoothstep(1, .55, t)); // blue tint: the same wave as freezing vapour, thin and see-through
    const fire = vec4(tone.mul(body).add(vec3(.02, .009, .011).mul(smoke).mul(body.oneMinus())).clamp(0, 24), max(body.mul(.95), smoke.mul(.5)).mul(smoothstep(1, .9, t)));
    return mix(fire, vec4(mix(C.rgb.mul(.3), vec3(.5, .82, .9), turb.mul(.8)).mul(wisp).mul(.75).add(vec3(.7, .95, 1).mul(lead).mul(.5)), wisp.mul(.32)), cold);
  })();
  return m;
}
function material(kind) {
  if (kind === F.FIREWAVE) return fireWave(); if (kind === F.WALL) return wallMaterial(); if (kind >= F.ICEDISC && kind <= F.GALAXY) return discMaterial(kind - F.ICEDISC + DISC.ICE); if (kind === F.PILLAR || kind === F.IONS) return columnMaterial(kind === F.IONS); if (kind === F.STRANDS) return strandMaterial(); if (kind === F.MUZZLE || kind === F.CONE) return muzzleMaterial(kind === F.CONE);
  const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide }), a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), c = attribute('i2', 'vec4'), e = attribute('i3', 'vec4'), g = positionGeometry; // pos+size, yaw t seed height, colour alpha, roll spin
  const t = b.y, snap = float(1).sub(pow(float(2), t.mul(-11))), size = a.w.mul(snap.mul(.72).add(t.mul(.1)).add(.18)), yaw = b.x.add(e.y.mul(t)), cr = cos(e.x), sr = sin(e.x);
  const q0 = g.mul(vec3(size, size.mul(b.w), size)), q = vec3(q0.x, q0.y.mul(cr).sub(q0.z.mul(sr)), q0.z.mul(cr).add(q0.y.mul(sr))), cy = cos(yaw), sy = sin(yaw); m.positionNode = a.xyz.add(vec3(q.x.mul(cy).sub(q.z.mul(sy)), q.y, q.x.mul(sy).add(q.z.mul(cy))));
  const W = varying(uv()), D = varying(b), C = varying(c);
  m.colorNode = Fn(() => {
    const strand = W.x.mul(.5).floor(), u = W.x.sub(strand.mul(2)), v = W.y, t = D.y, sd = D.z.add(strand.mul(.31)), T = U.time, col = C.rgb;
    const flow = kind === F.CROWN ? vec2(u.mul(4), v.mul(.8).sub(T.mul(.7)).add(sd)) : vec2(u.mul(kind === F.HELIX ? 1.6 : .8).sub(T.mul(1.5)).add(sd), v.mul(.22).add(sd)), wob = nz(flow.mul(vec2(1, .6)).add(.37)).g, n = nz(flow.add(vec2(wob.mul(.12), wob.mul(.14)))).r.mul(.62).add(nz(flow.mul(vec2(3, 1.7))).g.mul(.38)), nn = smoothstep(.22, .78, n);
    // Where the shape is allowed to live, before the noise bites
    const shape = kind === F.SLASH ? smoothstep(0, .16, v).mul(smoothstep(1, .965, v)).mul(smoothstep(0, .42, u)).mul(smoothstep(1, .72, u)).mul(smoothstep(u.sub(.16), u, t.mul(5.5))) : kind === F.CROWN ? smoothstep(1, .25, v).mul(smoothstep(0, .06, v)) : smoothstep(0, .5, v).mul(smoothstep(1, .5, v)).mul(smoothstep(0, .06, u)).mul(smoothstep(1, .6, u));
    const tail = kind === F.SLASH ? u.oneMinus().mul(.5) : v.mul(kind === F.CROWN ? .5 : 0), dis = t.mul(1.35).add(tail.mul(t.min(.5).mul(2))).sub(.12), k = nn.mul(.65).add(.35).mul(shape), body = smoothstep(dis, dis.add(.15), k), frame = smoothstep(dis.sub(.2), dis.add(.02), k).mul(smoothstep(.02, .2, shape));
    const lead = kind === F.SLASH ? smoothstep(.62, .86, v) : kind === F.CROWN ? smoothstep(.2, .04, v).mul(.8) : smoothstep(.22, 0, abs(v.sub(.5))).mul(.75), core = smoothstep(.45, .95, lead.mul(.75).add(nn.mul(.45))).mul(t.oneMinus().max(0).pow(1.5)), fade = smoothstep(1, .8, t).mul(C.a);
    const rgb = mix(col.mul(nn.mul(.75).add(.3)), mix(col, vec3(1), .7).mul(kind === F.SLASH ? 2.4 : 1.5), core).mul(body).add(col.mul(.035).add(vec3(.012, .006, .02)).mul(frame));
    if (kind === F.HELIX) { // threads of light climbing, dark air between them
      const s1 = nz(vec2(u.mul(.7).sub(T.mul(1.5)).add(sd), v.mul(1.6).add(sd))).r, s2 = nz(vec2(u.mul(1.1).sub(T.mul(2.4)), v.mul(3.4).add(sd))).g, streak = smoothstep(.5, .72, s1.mul(.6).add(s2.mul(.4))), hair = smoothstep(.09, .01, abs(v.sub(.5).add(wob.sub(.5).mul(.5)))), q = shape.mul(smoothstep(dis.sub(.05), dis.add(.2), nn.mul(.65).add(.35)));
      return vec4(col.mul(streak.mul(1.1).add(.05)).add(mix(col, vec3(1, .9, .72), .6).mul(hair).mul(1.7)).mul(q).mul(fade).clamp(0, 24), q.mul(fade).mul(.05));
    }
    if (kind === F.SLASH) { // a slice of light: hairline leading edge, streaks racing along it, no solid body
      const s1 = nz(vec2(u.mul(.35).sub(T.mul(1.9)).add(sd), v.mul(2.1).add(sd))).r, s2 = nz(vec2(u.mul(.6).sub(T.mul(3.1)).add(sd.mul(2)), v.mul(4.3))).g, streak = smoothstep(.5, .74, s1.mul(.6).add(s2.mul(.4))), hair = smoothstep(.87, .955, v), second = smoothstep(.05, 0, abs(v.sub(.6))).mul(.5), eat = smoothstep(dis.sub(.05), dis.add(.2), nn.mul(.6).add(v.mul(.45))), q = shape.mul(eat);
      const light = col.mul(streak.mul(v).mul(1.5).add(v.mul(v).mul(.2))).add(mix(col, vec3(1, .9, .72), .72).mul(hair.mul(3).add(second.mul(streak).mul(1.6))).mul(t.oneMinus().max(0)));
      return vec4(light.mul(q).mul(fade).clamp(0, 24), q.mul(fade).mul(.08));
    }
    return vec4(rgb.mul(fade).clamp(0, 24), frame.mul(.62).add(body.mul(.15)).mul(fade).min(1));
  })();
  return m;
}
export class Forms {
  constructor(scene, instanced) { this.live = []; this.pool = SHAPES.map((s, i) => { const I = instanced(s(), 24), q = new THREE.Mesh(I.g, material(i)); q.frustumCulled = false; q.renderOrder = i >= F.ICEDISC && i <= F.GALAXY ? 3 : 4; scene.add(q); return { ...I, q }; }); }
  add(type, x, y, z, size, dur, c, { yaw = 0, h = 1, roll = 0, spin = 0, a = 1 } = {}) { const f = { type, x, y, z, size, dur, c, yaw, h, roll, spin, a, t: 0, seed: Math.random() }; this.live.push(f); if (this.live.length > 48) this.live.shift(); return f; }
  update(dt) {
    const n = this.n ||= []; n.length = 0; for (const _ of SHAPES) n.push(0); keep(this.live, f => (f.t += dt) < f.dur);
    for (const f of this.live) { const i = n[f.type]; if (i >= 24) continue; n[f.type]++; this.pool[f.type].a.set([f.x, f.y, f.z, f.size, f.yaw, f.t / f.dur, f.seed, f.h, f.c[0], f.c[1], f.c[2], f.a, f.roll, f.spin, f.dur, 0], i * 16); }
    this.pool.forEach((p, i) => { p.g.instanceCount = n[i]; p.q.visible = n[i] > 0; if (n[i]) p.buf.needsUpdate = true; });
  }
}
