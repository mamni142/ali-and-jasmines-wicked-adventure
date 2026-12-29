// What the two in plate bring with them besides the weapon in the hand: hammers of light that turn by themselves, wings, and the ring of script on hallowed ground.
import * as THREE from 'three/webgpu';
import { attribute, cos, dot, float, max, min, mix, normalize, positionGeometry, sin, smoothstep, step, uniform, varying, vec2, vec3, vec4, abs, exp, length } from 'three/tsl';
import { SPELL, U, nz } from './shaders.js';
import { instanced } from './vfx.js';
import { TAU, clamp, damp } from './util.js';

export const HAMS = 26, MESHES = 5;
/** A war hammer drawn once, lying along x with its balance point in the middle: eight-sided head with raised faces, banded haft, a pommel. */
function hammer() {
  const P = [], N = [], K = [], tri = (a, b, c, k) => { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; for (const q of [a, b, c]) { P.push(...q); N.push(n[0] / l, n[1] / l, n[2] / l); K.push(k); } };
  const loft = (rings, k, cap = true) => { for (let r = 0; r < rings.length - 1; r++) { const A = rings[r], B = rings[r + 1], n = A.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(A[i], B[i], A[j], k); tri(A[j], B[i], B[j], k); } } if (cap) for (const [R, s] of [[rings[0], 1], [rings.at(-1), 0]]) for (let i = 1; i < R.length - 1; i++) s ? tri(R[0], R[i], R[i + 1], k) : tri(R[0], R[i + 1], R[i], k); };
  const oct = (z, w, h) => { const c = Math.min(w, h) * .32; return [[-w, -h + c], [-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c]].map(([x, y]) => [x + .42, y, z]); }, rod = (x, r, n = 8) => Array.from({ length: n }, (_, i) => [x, Math.cos(-i / n * TAU) * r, Math.sin(-i / n * TAU) * r]);
  loft([oct(-.36, .13, .11), oct(-.33, .165, .14), oct(-.24, .165, .14), oct(-.2, .12, .1), oct(-.1, .11, .092), oct(-.07, .145, .125), oct(.07, .145, .125), oct(.1, .11, .092), oct(.2, .12, .1), oct(.24, .165, .14), oct(.33, .165, .14), oct(.36, .13, .11)], 1);
  loft([rod(.56, .02), rod(.59, .05), rod(.66, .035), rod(.72, .004)], 1); loft([rod(-.62, .03), rod(-.58, .055), rod(-.52, .05), rod(-.5, .028), rod(-.3, .026), rod(-.29, .036), rod(-.26, .036), rod(-.25, .026), rod(.05, .026), rod(.06, .038), rod(.1, .038), rod(.11, .028), rod(.3, .028)], 0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(K, 1)); return g;
}
/** Metal that remembers being light: gold with a lit edge, script burning in the head. ghost: how much of it is only light. */
function gilt() {
  const a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), g = positionGeometry, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: true, fog: false, side: THREE.DoubleSide }), cy = cos(b.x), sy = sin(b.x), ct = cos(b.y), st = sin(b.y);
  const turn = v => { const y = v.y.mul(ct).sub(v.x.mul(st)), x = v.x.mul(ct).add(v.y.mul(st)); return vec3(x.mul(cy).sub(v.z.mul(sy)), y, x.mul(sy).add(v.z.mul(cy))); };
  m.positionNode = a.xyz.add(turn(g).mul(a.w)); const n = normalize(varying(turn(attribute('normal', 'vec3')))), L = varying(g), head = varying(attribute('kind', 'float')), k = varying(b.z), V = U.view, fr = abs(dot(n, V)).oneMinus(), key = max(dot(n, normalize(vec3(-.5, .75, .4))), 0), hot = smoothstep(.84, .99, max(dot(n, normalize(V.add(vec3(-.5, .75, .4)))), 0));
  const q = vec2(L.x.mul(1.1).add(L.y), L.z.mul(1.6)), wear = nz(q.mul(1.7)).r, rune = smoothstep(.05, .012, abs(nz(q.mul(2.3).add(.31)).g.sub(.5))).mul(smoothstep(.1, .16, abs(L.z))).mul(head), base = mix(vec3(.3, .115, .018), vec3(.92, .52, .13), wear.mul(.6).add(key.mul(.55)));
  const c = base.mul(key.mul(1.5).add(.42)).add(vec3(1.4, 1.02, .5).mul(hot)).add(vec3(1.5, .82, .24).mul(fr.pow(2.6)).mul(1.1)).add(vec3(2.5, 1.7, .62).mul(rune)); m.colorNode = vec4(c.add(vec3(1.4, .9, .35).mul(varying(b.w))), k.mul(smoothstep(1, .55, fr).mul(.12).add(.88))); return m;
}
/** Two wings of light: eleven quills to a side, each a long blade that opens from the shoulder. a: side, b: number, u along, v across. */
function wings() {
  const P = [], D = [], I = [], n = 13, S = 7; for (const s of [-1, 1]) for (let i = 0; i < n; i++) for (const row of [0, 1]) { if (row && i > 8) continue; const o = P.length / 3; for (let j = 0; j <= S; j++) for (const v of [-1, 1]) { P.push(j / S, v, 0); D.push(s, i / (n - 1), row, v); } for (let j = 0; j < S; j++) { const q = o + j * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('d', new THREE.Float32BufferAttribute(D, 4)); g.setIndex(I); return g;
}
function plume(w) {
  const d = attribute('d', 'vec4'), g = positionGeometry, s = d.x, i = d.y, row = d.z, u = g.x, m = new THREE.MeshBasicNodeMaterial({ ...SPELL, side: THREE.DoubleSide }), beat = sin(w.t.mul(2.6)).mul(.1).add(sin(w.t.mul(2.6).sub(i.mul(1.1))).mul(.07)).add(w.flap), open = w.k.mul(smoothstep(0, 1, w.k.mul(1.6).sub(i.mul(.6)))).max(.001);
  const ang = mix(float(1.32), float(-1.05), i).add(row.mul(-.12)).add(beat).sub(open.oneMinus().mul(.9)), len = mix(float(1.45), float(.72), i.sub(.18).abs().mul(1.25).min(1)).mul(row.mul(-.42).add(1)).mul(open), bend = u.mul(u).mul(.34), A = ang.sub(bend), root = vec2(mix(float(.1), float(.44), sin(i.mul(2.6)).max(0)), mix(float(.3), float(-.1), i)).mul(open);
  const wide = sin(u.min(.985).mul(3.14159).pow(float(.8))).mul(.085).mul(row.mul(.25).add(1)), X = root.x.add(cos(A).mul(u).mul(len)).add(sin(A).mul(g.y).mul(wide)), Y = root.y.add(sin(A).mul(u).mul(len)).sub(cos(A).mul(g.y).mul(wide)), Z = float(-.16).sub(X.mul(.3)).sub(row.mul(.05)).sub(beat.mul(X).mul(.8)), x = X.mul(s);
  m.positionNode = w.pos.add(vec3(x.mul(w.cs.x).add(Z.mul(w.cs.y)), Y.mul(1).add(1.45), Z.mul(w.cs.x).sub(x.mul(w.cs.y))).mul(w.size)); const U0 = varying(u), v = varying(g.y), I = varying(i), R = varying(row), barb = nz(vec2(U0.mul(1.6).sub(abs(v).mul(.35)).add(I.mul(3.7)), I.mul(5.1).add(v.mul(.05)))).r, quill = smoothstep(.2, 0, abs(v)), edge = smoothstep(1, .55, abs(v)), tip = smoothstep(1, .62, U0).mul(smoothstep(0, .08, U0)), f = edge.mul(tip).mul(barb.mul(.8).add(.42)).mul(w.k).mul(w.a);
  m.colorNode = vec4(mix(vec3(1.35, .66, .14), vec3(2.1, 1.6, .85), quill.mul(.7).add(U0.oneMinus().mul(.35))).mul(f).mul(R.mul(.25).add(.72)), f.mul(.34)); return m;
}
export class Relicry {
  constructor(scene) {
    this.h = instanced(hammer(), HAMS, 8); const add = (g, m, o) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = o; q.visible = false; scene.add(q); return q; }; this.hm = add(this.h.g, gilt(), 3); this.hm.castShadow = false; this.list = []; const wg = wings();
    this.pairs = [0, 1].map(() => { const u = { t: U.time, k: uniform(0), a: uniform(1), flap: uniform(0), size: uniform(1.12), pos: uniform(new THREE.Vector3()), cs: uniform(new THREE.Vector2(1, 0)) }; return { u, own: null, on: false, q: add(wg, plume(u), 5) }; });
  }
  /** One hammer. The caller moves x, y, z, yaw, tilt, s and k (0..1 there at all) and sets dead when it is over. */
  hammer(o) { const q = { x: 0, y: 0, z: 0, s: 1, yaw: 0, tilt: 0, k: 1, hot: 0, ...o }; this.list.push(q); return q; }
  wear(own, on) { let q = this.pairs.find(p => p.own === own); if (!q && on) { q = this.pairs.find(p => !p.own) || this.pairs[0]; q.own = own; q.u.k.value = 0; } if (q) q.on = on; }
  clear() { this.list.length = 0; for (const p of this.pairs) { p.on = false; p.own = null; p.u.k.value = 0; p.q.visible = false; } }
  update(dt) {
    let n = 0; const A = this.h.a; for (let i = this.list.length - 1; i >= 0; i--) { const q = this.list[i]; if (q.dead) { this.list.splice(i, 1); continue; } if (n >= HAMS) continue; const o = n++ * 8; q.hot = Math.max(0, q.hot - dt * 5); A[o] = q.x; A[o + 1] = q.y; A[o + 2] = q.z; A[o + 3] = q.s * (.4 + .6 * q.k); A[o + 4] = q.yaw; A[o + 5] = q.tilt; A[o + 6] = q.k; A[o + 7] = q.hot; } this.h.g.instanceCount = n; this.hm.visible = n > 0; if (n) this.h.buf.needsUpdate = true;
    for (const p of this.pairs) { if (!p.own) { p.q.visible = false; continue; } const u = p.u, P = p.own; u.k.value = damp(u.k.value, p.on ? 1 : 0, p.on ? 5 : 4, dt); if (!p.on && u.k.value < .02) { p.own = null; p.q.visible = false; continue; } p.q.visible = P.rig.mesh.visible; u.pos.value.copy(P.rig.u.pos.value); u.cs.value.copy(P.rig.u.cs.value); u.flap.value = damp(u.flap.value, clamp(Math.hypot(P.vx, P.vz) * .03 + (P.air || 0) * .3, 0, .5), 6, dt); }
  }
  /** Everything once, unseen, so that its first use costs nothing. */
  warm(on) { this.hm.visible = on; this.h.g.instanceCount = on ? 1 : 0; for (const p of this.pairs) p.q.visible = on; }
}
