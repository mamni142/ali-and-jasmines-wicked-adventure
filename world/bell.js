// The Drowned Bell: bronze gone green, hung on forged links over water that keeps the light. It can be rung.
import * as THREE from 'three/webgpu';
import { Fn, varying, positionGeometry, vec2, vec3, vec4, float, length, smoothstep, mix, sin, abs, exp, dot, normalize, texture, uniform, atan } from 'three/tsl';
import { U, noiseTex } from '../engine/shaders.js';
import { G } from '../engine/vfx.js';
import { PropBatch, M, V, tube } from './props.js';

import { HEARTS } from './worldMap.js';
import { TAU, rand, noise3 } from '../engine/util.js';
const { sin: S, cos: C, PI, max: mx, min: mn, hypot } = Math, VERD = [0x2f7a6e, 0x8a5a2a], REST = 75, TOP = 4.44;
const L = HEARTS.find(h => h.id === 'tide');
/** Hammered bronze: dents from the smith, green where the rain runs, bare metal where it is touched. */
function body() {
  const B = new PropBatch(), P = [[.0, -.34], [.2, -.35], [.36, -.42], [.5, -.56], [.585, -.78], [.62, -1.05], [.66, -1.32], [.74, -1.56], [.87, -1.76], [.99, -1.88], [1.02, -1.95], [.97, -1.985], [.9, -1.95], [.76, -1.74], [.63, -1.45], [.55, -1.05], [.5, -.75], [.3, -.52], [0, -.48]].map(p => new THREE.Vector2(...p)), g = new THREE.LatheGeometry(new THREE.SplineCurve(P).getPoints(90), 72), p = g.attributes.position, green = new THREE.Color(VERD[0]), bare = new THREE.Color(VERD[1]), k = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = hypot(x, z) || 1, d = 1 - mx(0, noise3(x * 7, y * 7, z * 7)) * .02; p.setXYZ(i, x * d, y, z * d); }
  B.add(g, null, VERD[1], { vary: .05, paint: (x, y, z, a, b, c) => { const run = noise3(Math.atan2(x, z) * 5, y * .7, 3) * .7 + noise3(x * 5, y * 5, z * 5) * .5, t = mn(1, mx(0, .5 + run * 1.5 - (y < -1.8 ? .5 : 0))), in_ = hypot(x, z) < (y > -1.5 ? .6 : .85) && a * x + c * z < 0; k.copy(bare).lerp(green, t); const q = in_ ? .3 : 1; return [k.r * q, k.g * q, k.b * q, in_ ? 0 : .025]; } });
  for (const [y, r, w] of [[-.62, .545, .022], [-.7, .57, .014], [-1.4, .69, .02], [-1.5, .725, .014], [-1.93, 1.02, .034]]) B.add(new THREE.TorusGeometry(r, w, 8, 60).rotateX(PI / 2), M(0, y, 0), 0xb8862e, {});
  // Letters nobody reads aloud: a band round the waist of the lip, and a smaller one under the shoulder
  for (const [n, y, r, h, lean] of [[18, -1.7, .85, .17, .62], [14, -.98, .625, .11, .12]]) for (let i = 0; i < n; i++) { const a = i / n * TAU, m = M(S(a) * r, y, C(a) * r, -lean, 0, 0).premultiply(new THREE.Matrix4()), q = M(0, 0, 0, 0, a).multiply(M(0, y, r, -lean)), on = (u, v, l, t) => B.add(new THREE.BoxGeometry(.017, l * h, .012), q.clone().multiply(M(u * h, v * h, 0, 0, 0, t)), 0x7ff4e4, { glow: 1.15, vary: 0 }), s = i * 7 % 5; on(-.2, 0, 1, 0); if (s < 3) on(.08, .28 - s * .2, .6, 1); if (s % 2) on(.08, -.2, .6, -.9); if (s > 2) on(.22, 0, 1, 0); if (s === 4) on(0, 0, .5, 1.57); }
  // Crown: four loops cast in one with the shoulder, and the ring they gather under
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + PI / 4; B.add(tube([V(S(a) * .2, -.36, C(a) * .2), V(S(a) * .24, -.22, C(a) * .24), V(S(a) * .1, -.12, C(a) * .1), V(0, -.13, 0)], .045, .04, 12, 8), null, 0xb8862e); } B.add(new THREE.SphereGeometry(.075, 14, 10), M(0, -.13, 0), 0xb8862e, {});
  const link = (y, t, s = 1) => B.add(new THREE.TorusGeometry(.075 * s, .025 * s, 9, 22), M(0, y, 0, 0, t, 0, 1, 1.45, 1), 0x34333f, {}); link(-.03, 0); link(.06, PI / 2, .9); return B.build();
}
function clapper() { const B = new PropBatch(); B.add(tube([V(0, 0, 0), V(0, -.7, 0), V(0, -1.36, 0)], .028, .04, 8, 9), null, 0x34333f).add(new THREE.TorusGeometry(.06, .02, 7, 18), M(0, .02, 0), 0x34333f, {}).add(new THREE.SphereGeometry(.17, 22, 16), M(0, -1.42, 0, 0, 0, 0, 1, 1.1, 1), 0xb8693a, { disp: .008 }).add(new THREE.CapsuleGeometry(.05, .12, 5, 10), M(0, -1.66, 0), 0xb8862e, {}); return B.build(); }
export class Bell {
  constructor(group) {
    this.x = L.x; this.z = L.z - 8.6; this.cd = 0; this.a = 0; this.v = 0; this.b = 0; this.w = 0; const R = this.root = new THREE.Group(); R.position.set(L.x, 0, L.z - 8.6); group.add(R); this.swing = new THREE.Group(); this.swing.position.set(0, TOP, 0); this.swing.add(body()); this.tongue = new THREE.Group(); this.tongue.position.y = -.56; this.tongue.add(clapper()); this.swing.add(this.tongue); R.add(this.swing); this.hit = uniform(99); this.full = uniform(1);
    const m = new THREE.MeshBasicNodeMaterial(), p = varying(positionGeometry.xz), T = U.time, hit = this.hit; m.colorNode = Fn(() => {
      const r = length(p).toVar(), lean = U.view.xz.mul(-.5), q = p.mul(.42), n = texture(noiseTex, q.add(vec2(T.mul(.021), T.mul(-.016)))), n2 = texture(noiseTex, q.mul(1.7).add(vec2(T.mul(-.03), T.mul(.024)))), net = (s, d) => smoothstep(.085, 0, abs(texture(noiseTex, p.add(lean.mul(d)).mul(s).add(T.mul(.028))).r.sub(texture(noiseTex, p.add(lean.mul(d)).mul(s * 1.21).sub(T.mul(.023)).add(.4)).g))).pow(1.7);
      // Rings from under the bell: slow ones that never quite stop, and tall ones when it has been struck
      const calm = sin(r.mul(9).sub(T.mul(2.1))).mul(exp(r.mul(-1.1))).mul(.5), struck = sin(r.mul(15).sub(hit.mul(11))).mul(smoothstep(hit.mul(2.6), hit.mul(2.6).sub(1), r)).mul(exp(hit.mul(-.75))), h = calm.add(struck.mul(1.5)), N = normalize(vec3(p.x.div(r.max(.1)).mul(h).mul(.4).add(n.r.sub(n2.g).mul(.55)), 1, p.y.div(r.max(.1)).mul(h).mul(.4).add(n.g.sub(n2.r).mul(.55))));
      const depth = smoothstep(2.15, .7, r.add(n.r.sub(.5).mul(.3))), bed = mix(vec3(.1, .24, .22), vec3(.03, .09, .1), smoothstep(.35, .7, n2.b)), c = mix(bed.mul(vec3(.5, 1.15, 1)), mix(vec3(.012, .2, .2), vec3(.008, .055, .24), smoothstep(.2, 1.3, r).oneMinus()), depth.mul(.78).add(.12)).toVar();
      c.addAssign(vec3(.14, .8, .68).mul(net(.36, .5).mul(.36).add(net(.7, .12).mul(.22)))); c.addAssign(vec3(.12, .75, .72).mul(smoothstep(.15, 1, h)).mul(.26)); c.addAssign(vec3(.3, 1, .85).mul(exp(r.mul(r).mul(-2.4))).mul(.17));
      c.addAssign(vec3(1.3, .95, .45).mul(smoothstep(.2, 1, struck)).mul(.8)); const spec = dot(N, normalize(normalize(vec3(-.62, 1, .42)).add(U.view))).max(0); c.addAssign(vec3(1.2, 1.1, .95).mul(spec.pow(190)).mul(1.3)); c.addAssign(vec3(.2, .27, .42).mul(float(1).sub(dot(N, U.view).max(0)).pow(2)).mul(.8));
      c.mulAssign(smoothstep(.35, 1.25, length(p.sub(vec2(.25, -.1)))).mul(.42).add(.58)); /* the bell's own shade */ c.mulAssign(smoothstep(2.2, 1.95, r).mul(.6).add(.4)); return vec4(c.add(vec3(.5, .62, .6).mul(smoothstep(1.95, 2.12, r.add(n2.r.mul(.12)))).mul(smoothstep(.45, .62, n.g)).mul(.35)), 1); })();
    const q = this.water = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48).rotateX(-PI / 2), m); q.position.y = .5; R.add(q);
  }
  reset() { this.cd = 0; this.a = this.v = this.b = this.w = 0; }
  near(P) { return hypot(P.x - this.x, P.z - this.z) < 4.4; }
  ring(g) {
    if (this.cd > 0) { g.sound.play('deny'); return; }
    const P = g.player, x = this.x, z = this.z, d = hypot(x - P.x, z - P.z) || 1; this.cd = REST; this.v += (x - P.x) / d > 0 || Math.abs(x - P.x) < .5 ? -1.5 : 1.5; this.hit.value = 0; const fx = g.fx; g.sound.play('temple'); g.rig.shake(.12); g.distort(x, z, 9, .9, .02);
    for (const [t, r, c, k] of [[0, 6, 0xffd27a, .8], [.16, 10, 0x7ff4e4, .4], [.42, 14, 0xffc45a, 0]]) g.after(t, () => fx.wave(x, z, r, 1.1 + t, c, k)); fx.light(x, 2.4, z, 0xffd890, 34, 1.4); fx.decal(G.SIGIL, x, z, 3.6, 1.8, 0xffd27a);
    for (let i = 0; i < 34; i++) { const a = i / 34 * TAU; fx.embers(x + C(a) * 2.2, .75, z + S(a) * 2.2, 1, i % 2 ? 0xffd27a : 0x7ff4e4, { dir: a, cone: .3, speed: rand(1.4, 3), up: rand(1, 2.6), g: .6, life: rand(1, 1.9), size: rand(.02, .036), drag: .9 }); }
    g.after(.35, () => { if (P.dead) return; P.hp = mn(P.max, P.hp + P.max * .6); g.addCharge(60 / g.stats.charge); g.hud.callout(P.x, 2.5, P.z, 'The bell remembers you', '#ffe3a0'); fx.decal(G.SIGIL, P.x, P.z, 2, 1.2, 0x7ff4e4); for (let i = 0; i < 18; i++) g.after(i * .022, () => { const a = i * .9, r = 1 - i * .03; fx.embers(P.x + C(a) * r, .1 + i * .1, P.z + S(a) * r, 2, i % 2 ? 0xffd27a : 0x7ff4e4, { speed: .3, up: 1.7, g: -.4, life: 1, size: .034, drag: .8 }); }); });
  }
  update(dt, t, px, pz) {
    const far = hypot(px - this.x, pz - this.z) > 34; this.root.visible = !far; if (this.cd > 0) this.cd -= dt; if (far) return; this.hit.value = mn(99, this.hit.value + dt); const n = 2, h = mn(dt, .05) / n; // two pendulums, the tongue hung from the bell and a little late
    for (let i = 0; i < n; i++) { this.v += (-7.2 * S(this.a) - .42 * this.v) * h; this.a += this.v * h; this.w += (-15 * S(this.b) + 7.2 * S(this.a) * 1.3 - 1.1 * this.w) * h; this.b += this.w * h; if (Math.abs(this.b) > .46) { this.b = Math.sign(this.b) * .46; this.w *= -.35; } }
    this.swing.rotation.set(S(t * .5) * .008, 0, this.a + S(t * .7) * .012); this.tongue.rotation.z = this.b + S(t * 1.1) * .02;
  }
}
