// The stage under the hero in the character window: a carved rune stone, a shaft of warm light, gold dust that climbs in it, and a burst when something is put on.
import * as THREE from 'three/webgpu';
import { attribute, cameraWorldMatrix, float, instanceIndex, mix, normalLocal, positionLocal, positionWorld, positionGeometry, cameraPosition, normalWorld, smoothstep, step, sin, cos, fract, abs, atan, length, texture, uniform, uv, varying, vec2, vec3, vec4, normalize, dot, max, exp } from 'three/tsl';
import { U, nz, PREMULT } from '../engine/shaders.js';
import { TAU } from '../engine/util.js';
export const RISE = .15; const R = .86, DUST = 84, BURST = 96;
/** What is cut into the top. Red: grooves that glow. Green: inlaid gold. Blue: plain chisel work. */
function carving() {
  const c = document.createElement('canvas'), N = c.width = c.height = 1024, g = c.getContext('2d'), k = N / 2 / R; g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.translate(N / 2, N / 2); g.scale(k, k); g.lineCap = 'round'; g.lineJoin = 'round'; g.globalCompositeOperation = 'lighter';
  const ring = (r, w, s) => { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }, line = (P, w, s) => { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
  ring(.645, .014, '#0f0'); ring(.63, .005, '#00f'); ring(.44, .012, '#0f0'); ring(.425, .005, '#f00'); ring(.605, .005, '#f00'); ring(.2, .009, '#0f0');
  const RUNES = [[[0, -1, 0, 1], [0, -1, .6, -.4], [0, -.1, .6, .5]], [[-.5, -1, -.5, 1], [-.5, 0, .5, -.9], [-.5, 0, .5, .9]], [[0, -1, 0, 1], [-.6, -.35, .6, .35]], [[-.5, 1, 0, -1], [0, -1, .5, 1], [-.25, .2, .25, .2]], [[-.45, -1, -.45, 1], [-.45, -1, .5, -.45], [.5, -.45, -.45, 0]], [[-.5, -1, .5, 1], [.5, -1, -.5, 1]], [[0, 1, 0, -1], [-.55, -.35, 0, -1], [.55, -.35, 0, -1]]];
  for (let i = 0; i < 18; i++) { g.save(); g.rotate(i / 18 * TAU); g.translate(0, -.517); g.scale(.058, .058); for (const [a, b, d, e] of RUNES[i * 3 % 7]) line([[a, b], [d, e]], .24, '#f00'); g.restore(); g.save(); g.rotate((i + .5) / 18 * TAU); line([[0, -.58], [0, -.46]], .006, '#00f'); g.restore(); }
  for (let s = 0; s < 2; s++) line([0, 1, 2, 3, 4].map(i => { const a = (i + s * .5) / 4 * TAU; return [Math.cos(a) * .42, Math.sin(a) * .42]; }), .008, s ? '#00f' : '#f00'); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, u = [Math.cos(a), Math.sin(a)]; line([[u[0] * .21, u[1] * .21], [u[0] * .29, u[1] * .29]], .012, '#0f0'); g.fillStyle = '#0f0'; g.beginPath(); g.arc(u[0] * .42, u[1] * .42, .018, 0, TAU); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
export class Pedestal {
  constructor(scene) {
    const u = this.u = { k: uniform(0), c: uniform(new THREE.Color(0xffb84a)), t: uniform(0), b: uniform(9), bc: uniform(new THREE.Color()), from: uniform(new THREE.Vector3()), glow: uniform(0) }, root = this.root = new THREE.Group(); root.visible = false; scene.add(root);
    // Two steps with worn bevels; doubled points keep the edges crisp
    const P = [[.0001, RISE], [.655, RISE], [.657, RISE], [.682, RISE - .02], [.684, RISE - .022], [.684, .078], [.686, .076], [.8, .074], [.802, .073], [.838, .045], [.84, .043], [.84, -.05]].map(([x, y]) => new THREE.Vector2(x, y)), geo = new THREE.LatheGeometry(P.reverse(), 72).toNonIndexed(); geo.computeVertexNormals();
    const m = new THREE.MeshLambertNodeMaterial(), p = positionGeometry, tx = carving(), q = p.xz.div(R * 2).add(.5), M = texture(tx, q), M2 = texture(tx, q.add(vec2(.0022, .0022))), top = varying(smoothstep(.8, .95, normalLocal.y)).mul(step(RISE - .004, p.y)), an = atan(p.x, p.z).div(TAU).add(.5), r = length(p.xz);
    const n1 = nz(p.xz.mul(1.4).add(p.y.mul(2))).r, n2 = nz(vec2(an.mul(5), p.y.mul(2.4)).add(p.xz.mul(.6)).mul(2)).g, grain = nz(p.xz.mul(6).add(p.y.mul(5))).a, crack = smoothstep(.02, .0, abs(nz(p.xz.mul(.8).add(.3)).r.sub(.52))).mul(.55);
    const groove = max(max(M.r, M.g), M.b).mul(top), lip = max(max(M2.r, M2.g), M2.b).sub(max(max(M.r, M.g), M.b)).mul(top), side = top.oneMinus(), slab = smoothstep(.03, .0, abs(fract(an.mul(12)).sub(.5)).oneMinus().sub(.5)).mul(step(p.y, .07)), band = smoothstep(.006, .002, abs(p.y.sub(.106))).mul(side).mul(step(.6, r)), stud = smoothstep(.0115, .008, length(vec2(fract(an.mul(24)).sub(.5).mul(.18), p.y.sub(.106)))).mul(side);
    const stone = mix(vec3(.014, .011, .022), vec3(.062, .05, .082), n1.mul(.7).add(n2.mul(.45))).mul(grain.mul(.22).add(.88)).mul(crack.oneMinus()).mul(slab.mul(.7).oneMinus()), gold = max(max(M.g.mul(top), band), stud);
    m.colorNode = mix(stone.mul(groove.mul(.72).oneMinus()).mul(lip.mul(1.1).add(1)), vec3(.42, .23, .05).mul(n2.mul(.6).add(.7)), gold);
    const run = fract(an.sub(u.t.mul(.07))).pow(5), beat = sin(u.t.mul(1.7)).mul(.12).add(.62), v = normalize(cameraPosition.sub(positionWorld)), fr = dot(normalWorld, v).clamp(0, 1).oneMinus().pow(3);
    m.emissiveNode = u.c.mul(M.r.mul(top).mul(beat.mul(1.5).add(run.mul(2.6)).add(u.glow.mul(3)))).add(u.c.mul(smoothstep(.34, 0, abs(r.sub(.517))).mul(top).mul(u.glow.mul(.3).add(.045)))).add(vec3(.75, .45, .14).mul(gold).mul(fr.mul(.9).add(.13))).add(vec3(.3, .24, .5).mul(fr).mul(.16)).mul(u.k);
    const base = this.base = new THREE.Mesh(geo, m); base.receiveShadow = true; base.castShadow = true;
    // The spotlight: a soft shaft from above
    const lm = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide }), h = uv().y, face = abs(dot(normalWorld, v)); lm.colorNode = vec4(vec3(1, .74, .4).mul(face.pow(2.2)).mul(smoothstep(0, .22, h)).mul(smoothstep(1, .55, h).mul(.6).add(.4)).mul(nz(vec2(an.mul(3).add(u.t.mul(.013)), .3)).r.mul(.9).add(.45)).mul(.105).mul(u.k), 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.2, .7, 3.6, 48, 1, true).translate(0, 1.8 + RISE, 0), lm); shaft.renderOrder = 4;
    // Dust and burst: every mote is worked out on the graphics card
    const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(2, 2), S = new Float32Array((DUST + BURST) * 4).map(() => Math.random()); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv); g.setAttribute('seed', new THREE.InstancedBufferAttribute(S, 4)); g.instanceCount = DUST + BURST;
    const dm = new THREE.MeshBasicNodeMaterial({ ...PREMULT }), s = attribute('seed', 'vec4'), late = step(DUST - .5, float(instanceIndex)), life = fract(s.x.add(u.t.mul(s.y.mul(.1).add(.09)))), a = s.z.mul(TAU).add(u.t.mul(s.w.sub(.35).mul(.8))).add(life.mul(1.4)), rr = s.w.mul(.42).add(.33).mul(life.mul(-.25).add(1)), dust = vec3(cos(a).mul(rr), life.mul(2.1).add(RISE), sin(a).mul(rr));
    const bt = u.b, e = exp(bt.mul(-3.4)).oneMinus(), ba = s.x.mul(TAU), up = s.y.mul(2).sub(.75), sp = s.z.mul(.62).add(.2), burst = u.from.add(vec3(cos(ba).mul(sp).mul(e), up.mul(sp).mul(e).add(bt.mul(.1)).sub(bt.mul(bt).mul(.32)), sin(ba).mul(sp).mul(e))), at = mix(dust, burst, late), fade = mix(smoothstep(0, .12, life).mul(smoothstep(1, .45, life)).mul(sin(u.t.mul(3).add(s.x.mul(40))).mul(.4).add(.6)), smoothstep(s.w.mul(.9).add(.55), .1, bt), late), size = mix(s.y.mul(.0085).add(.0065), s.w.mul(.03).add(.014), late).mul(fade.mul(.6).add(.4)).mul(step(.002, fade));
    const E = cameraWorldMatrix, cx = E.mul(vec4(1, 0, 0, 0)).xyz, cy = E.mul(vec4(0, 1, 0, 0)).xyz; dm.positionNode = at.add(cx.mul(positionGeometry.x).add(cy.mul(positionGeometry.y)).mul(size)); const d = uv().sub(.5).mul(2), l = length(d), star = smoothstep(1, 0, l).pow(3).mul(1.1).add(smoothstep(.16, 0, abs(d.x)).add(smoothstep(.16, 0, abs(d.y))).mul(smoothstep(1, .1, l)).mul(.6));
    dm.colorNode = vec4(mix(vec3(1, .72, .3), u.bc.add(.12), varying(late)).mul(star).mul(varying(fade)).mul(2.1).mul(u.k), 0); const dust3 = new THREE.Mesh(g, dm); dust3.renderOrder = 5;
    this.meshes = [base, shaft, dust3]; for (const q of this.meshes) { q.frustumCulled = false; root.add(q); }
  }
  /** k: how far the window is open. */
  step(dt, x, z, k, tint) { const u = this.u; this.root.visible = k > .002; if (k <= .002) return; u.t.value += dt; u.b.value += dt; u.glow.value *= Math.exp(-2.6 * dt); u.k.value = k; if (tint) u.c.value.lerp(tint, 1 - Math.exp(-3 * dt)); this.root.position.set(x, (k - 1) * (RISE + .03), z); }
  /** Sparks from a point on the hero (world space). */
  burst(p, color) { const u = this.u; u.b.value = 0; u.bc.value.set(color); u.from.value.copy(p).sub(this.root.position); u.glow.value = 1; }
}
