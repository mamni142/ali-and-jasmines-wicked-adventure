// A ball of fire in flight: a white-gold heart inside two shells of flame that turn against each other, drawn out backwards, torn by the noise and swaying like a wake; round them two threads of fire wind back from the nose.
import * as THREE from 'three/webgpu';
import { Fn, attribute, varying, vec2, vec3, vec4, float, sin, cos, abs, mix, step, smoothstep, max, dot, cross, normalize, positionGeometry } from 'three/tsl';
import { U, nz, SPELL as PREMULT } from './shaders.js';
import { instanced } from './vfx.js';
import { keep } from './util.js';

const MAX = 24, ST = 34;
/** What one ball is made of; `lay`: 0 outer shell, 1 inner shell, 2 heart, 3 and 4 the two threads (x = how far back, y = side). */
function body() {
  const P = [], L = [], add = (g, l) => { const p = (g.index ? g.toNonIndexed() : g).attributes.position; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); L.push(l); } };
  add(new THREE.IcosahedronGeometry(1, 3), 2); add(new THREE.IcosahedronGeometry(1, 5), 1); add(new THREE.IcosahedronGeometry(1, 7), 0); /* from the inside out, so that the flames lick over the heart */
  for (const k of [3, 4]) for (let i = 0; i < ST; i++) for (const [u, s] of [[i, -1], [i + 1, -1], [i, 1], [i, 1], [i + 1, -1], [i + 1, 1]]) { P.push(u / ST, s, 0); L.push(k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('lay', new THREE.Float32BufferAttribute(L, 1)); return g;
}
/** i0 = centre + radius, i1 = (heading x, heading z, seed, how far it has caught 0..1) */
function material() {
  const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide }), a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), lay = attribute('lay', 'float'), g = positionGeometry, T = U.time, sd = b.z.mul(9);
  const F = vec3(b.x, 0, b.y), R = vec3(b.y.negate(), 0, b.x), out = v => F.mul(v.x).add(vec3(0, v.y, 0)).add(R.mul(v.z)), thread = step(2.5, lay), outer = step(lay, .5), heart = step(1.5, lay).mul(thread.oneMinus());
  /* the wake swings from side to side, more the further back it trails */
  const sway = x => { const k = x.negate().max(0); return vec3(0, sin(x.mul(1.5).add(T.mul(13)).add(sd)).mul(.075).mul(k), sin(x.mul(1.25).add(T.mul(17)).add(sd.mul(2))).mul(.13).mul(k)); };
  const back = g.x.negate().max(0), size = mix(mix(float(.74), float(1), outer), float(.42), heart), long = mix(mix(float(1.5), float(2.7), outer), float(.55), heart).mul(b.w);
  const lick = nz(vec2(g.x.mul(.42).add(T.mul(1.5)).add(sd), g.y.mul(.3).add(g.z.mul(.23)).add(lay.mul(.37)))).r.sub(.5), S = vec3(g.x.add(back.pow(1.4).mul(long).negate()), g.y.mul(back.mul(-.42).add(1)), g.z.mul(back.mul(-.42).add(1))).mul(size).mul(lick.mul(mix(mix(float(1.1), float(1.7), outer), float(.3), heart)).mul(back.mul(1.05).add(.26)).add(1)).add(vec3(g.x.max(0).mul(size).mul(.1), 0, 0));
  const helix = u => { const q = u.mul(8.2).sub(T.mul(15)).add(lay.sub(3).mul(3.1416)).add(sd), r = u.mul(-.5).add(.8).mul(smoothstep(-.05, .16, u)), x = float(.62).sub(u.mul(3.9).mul(b.w)); return vec3(x, cos(q).mul(r), sin(q).mul(r)).add(sway(x)); };
  const u0 = g.x, h0 = helix(u0), along = helix(u0.add(.012)).sub(h0), wide = normalize(cross(U.view, out(along)).add(vec3(1e-5, 0, 0))).mul(g.y).mul(smoothstep(0, .12, u0).mul(u0.oneMinus().max(0).pow(.6)).mul(.17));
  const ball = S.add(sway(S.x));
  m.positionNode = a.xyz.add(mix(out(ball), out(h0).add(wide), thread).mul(a.w)).add(U.view.mul(mix(float(0), float(.3), thread)));
  const n0 = normalize(vec3(g.x.mul(mix(float(1), float(.3), smoothstep(0, -1, g.x))), g.y, g.z).add(vec3(1e-5, 0, 0))), N = varying(out(n0)), G = varying(g), Lr = varying(lay), Sd = varying(sd), Kd = varying(ball.x.negate().max(0));
  m.colorNode = Fn(() => {
    const isT = step(2.5, Lr), isO = step(Lr, .5), isH = step(1.5, Lr).mul(isT.oneMinus()), turn = T.mul(mix(float(-7), float(5.5), isO)).add(Sd), c = cos(turn), s = sin(turn), y = G.y.mul(c).sub(G.z.mul(s)), z = G.y.mul(s).add(G.z.mul(c)), w = abs(y).div(abs(y).add(abs(z)).add(.001)), x = Kd.mul(.24).negate().add(G.x.mul(.12)).add(T.mul(2.3)).add(Sd);
    const f = (q, k) => mix(nz(vec2(x.mul(q).add(k), y.mul(q * .34))), nz(vec2(x.mul(q).add(k).add(.37), z.mul(q * .34))), smoothstep(.3, .7, w)), n1 = f(1, 0).toVar(), n2 = f(2.3, n1.r.sub(.5).mul(.16).add(.2)).toVar(), v = n1.r.mul(.52).add(n2.g.mul(.34)).add(n1.b.mul(.14)).toVar();
    const face = abs(dot(normalize(N), U.view)), tail = smoothstep(.1, 2.6, Kd), dis = mix(mix(float(.33), float(.43), isO), float(.02), isH).add(tail.mul(.34)).add(smoothstep(.72, .1, face).mul(mix(float(.34), float(.1), isH))).add(isO.mul(smoothstep(.55, 1, face)).mul(tail.oneMinus()).mul(.13)), left = v.sub(dis).toVar(), al = smoothstep(0, .13, left).mul(mix(mix(smoothstep(.06, .75, face), smoothstep(.02, .3, face), isO), smoothstep(.12, .8, face.add(n2.g.sub(.5).mul(.35))), isH)).mul(mix(mix(float(.5), float(.3), isO), float(1), max(isH, smoothstep(.95, .4, face).mul(isO))));
    const heat = left.mul(1.9).add(face.mul(.3)).sub(tail.mul(.42)).add(isO.mul(-.4)).add(isH).toVar();
    const tone = mix(mix(mix(vec3(.02, .007, .006), vec3(.62, .02, .002), smoothstep(-.12, .12, heat)), vec3(1.45, .13, .003), smoothstep(.1, .4, heat)), mix(vec3(2.1, .55, .025), vec3(3.8, 2.9, .85), smoothstep(.7, 1.05, heat)), smoothstep(.36, .72, heat));
    /* the threads: frayed at the sides, burnt through towards the end */
    const e = abs(G.y).oneMinus(), tn = nz(vec2(G.x.mul(1.3).add(T.mul(1.8)).add(Lr), G.y.mul(.12).add(Sd))).r, ta = smoothstep(.05, .8, e.sub(G.x.mul(.4)).add(tn.sub(.5).mul(1.5))).mul(e.sqrt()).mul(smoothstep(1, .7, G.x)), tc = mix(vec3(1.1, .07, .003), vec3(2.2, .72, .07), smoothstep(.35, 1, e).mul(G.x.oneMinus()));
    return mix(vec4(tone.mul(al), al.mul(mix(float(.72), float(.62), isO))), vec4(tc.mul(ta), ta.mul(.55)), isT);
  })();
  return m;
}
export class Fireballs {
  constructor(scene) { this.live = []; this.I = instanced(body(), MAX, 8); this.mesh = new THREE.Mesh(this.I.g, material()); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false; scene.add(this.mesh); }
  /** q: { x, y, z, s radius, dx, dz heading, seed }; whoever throws it moves it and sets `dead`. */
  add(q) { q.t = 0; this.live.push(q); return q; }
  update(dt) { let n = 0; keep(this.live, q => !q.dead); for (const q of this.live) if (n < MAX) { q.t += dt; this.I.a.set([q.x, q.y, q.z, q.s * Math.min(1, .4 + q.t * 8), q.dx, q.dz, q.seed, Math.min(1, .25 + q.t * 6)], n++ * 8); } this.I.g.instanceCount = n; this.mesh.visible = n > 0; if (n) this.I.buf.needsUpdate = true; }
}
