// Loose pieces with weight: pottery and planks that tumble, bounce and come to rest against whatever stands in the way, and leaves shaken out of the trees.
import * as THREE from 'three/webgpu';
import { positionGeometry, texture, float, vec2, vec3, uv, mix, smoothstep, abs, select, frontFacing, varyingProperty } from 'three/tsl';
import { noiseTex } from '../engine/shaders.js';
import { settle } from '../engine/physics.js';
import { rand, rng, clamp, TAU } from '../engine/util.js';
const NP = 84, NL = 48, O = new THREE.Object3D(), Q = new THREE.Quaternion(), AX = new THREE.Vector3(), C = new THREE.Color();
const centred = g => { g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()); return g.translate(-c.x, -c.y, -c.z); };
const LEAF = [0xd0621f, 0xc23a22, 0xdb9029, 0xb8761f, 0x9c2f22];
export class Debris {
  constructor(group, solids) {
    this.solids = solids; this.live = []; this.leaves = [];
    const mesh = (g, m, n) => { const q = new THREE.InstancedMesh(g, m, n); q.count = 0; q.frustumCulled = false; q.castShadow = q.receiveShadow = true; q.setColorAt(0, C.set(0xffffff)); group.add(q); return q; };
    const P = positionGeometry, std = (o, col) => { const m = new THREE.MeshStandardNodeMaterial(o); m.colorNode = col; return m; }, grain = texture(noiseTex, vec2(P.y.mul(.35).add(P.x.mul(2.4)), P.z.mul(2.4).add(P.x)));
    const clay = std({ roughness: .62, side: THREE.DoubleSide }, vec3(texture(noiseTex, uv().mul(vec2(.6, .8))).r.mul(.7).add(.68)).mul(select(frontFacing, float(1), float(.45)))), wood = std({ roughness: .85 }, mix(vec3(.42, .4, .38), vec3(1.35, 1.3, 1.2), grain.g).mul(smoothstep(.2, .29, abs(P.y)).mul(.5).add(1))), iron = std({ roughness: .38, metalness: .55 }, vec3(grain.r.mul(.8).add(.6))), stone = std({ roughness: .9, flatShading: true }, vec3(grain.r.mul(.9).add(.55))), ice = std({ roughness: .18, flatShading: true }, vec3(grain.r.mul(.6).add(.7))); ice.emissiveNode = varyingProperty('vec3', 'vInstanceColor').mul(P.y.mul(1.6).add(.55));
    const Rn = rng(7), rough = (g, k, f = () => 1) => { const p = g.attributes.position, m = new Map(); for (let i = 0; i < p.count; i++) { const id = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join(), w = f(p.getX(i), p.getY(i), p.getZ(i)), d = m.get(id) || m.set(id, [(Rn() - .5) * k, (Rn() - .5) * k, (Rn() - .5) * k]).get(id); p.setXYZ(i, p.getX(i) + d[0] * w * .4, p.getY(i) + d[1] * w, p.getZ(i) + d[2] * w * .4); } g.computeVertexNormals(); return g; };
    const shell = (L, n, w) => { const o = L.map(p => new THREE.Vector2(...p)), i = L.map(p => new THREE.Vector2(p[0] - .024, p[1])).reverse(); return centred(rough(new THREE.LatheGeometry([...o, ...i, o[0]], n, 0, w), .05, (x, y) => y > L.at(-1)[1] - .02 && w > 1.2 ? .1 : 1)); }, split = (w, h, d) => rough(new THREE.BoxGeometry(w, h, d, 4, 4, 1), .13, (x, y) => Math.abs(y) > h * .45 ? 1 : .04);
    // shard, neck, plank, splinter, hoop, chunk, crystal
    this.parts = [mesh(shell([[.2, 0], [.29, .12], [.33, .24], [.3, .36]], 6, .95), clay, NP), mesh(shell([[.25, 0], [.17, .1], [.17, .16], [.21, .22]], 9, 1.8), clay, 30), mesh(split(.125, .56, .036), wood, NP), mesh(split(.07, .3, .05), wood, NP), mesh(centred(new THREE.TorusGeometry(.29, .017, 5, 24, 4.1).scale(1, 1, 1.7)), iron, 26), mesh(rough(new THREE.IcosahedronGeometry(.1, 1), .06), stone, NP), mesh(new THREE.CylinderGeometry(0, .045, .2, 5, 1).translate(0, .05, 0), ice, 60)];
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, .55, .16, 0, 0, 0, 1, -.55, .16, 0], 3)); lg.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); lg.setIndex([0, 2, 1, 0, 3, 2]); const lm = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }); this.lm = mesh(lg, lm, NL); this.lm.castShadow = false;
  }
  /** Ten to fourteen pieces of whatever it was, thrown away from (fx, fz). */
  burst(u, fx, fz) {
    const K = u.K || {}, n = 10 + (Math.random() * 5 | 0), dx = u.x - fx, dz = u.z - fz, a0 = Math.atan2(dz, dx), near = Math.hypot(dx, dz) < .2, body = K.c ?? (u.crate ? 0x7a5232 : 0x9c4a28), H = u.h || .5;
    for (let i = 0; i < n; i++) { const a = near ? rand(TAU) : a0 + rand(-1.35, 1.35), v = rand(1.4, 5), extra = i < (K.hoop ? 2 : K.gold ? 1 : 0), cold = K.cap === 1 && i % 4 === 3, gem = K.gem && i % 3 === 2, stone = K.stone || K.gem, k = extra ? 4 : cold || gem ? 6 : stone ? 5 : u.crate ? 2 + (i % 2) : i < 4 ? 1 : 0, flat = k < 2 || k === 4;
      if (this.live.length >= 112) this.live.shift(); const c = C.set(k === 4 ? K.hoop || 0xd8a03c : k === 6 ? K.fx : body); this.live.push({ k, x: u.x + Math.cos(a) * .14, y: rand(.15, .9) * H + .12, z: u.z + Math.sin(a) * .14, vx: Math.cos(a) * v, vy: rand(3, 6.8), vz: Math.sin(a) * v, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(TAU), rand(TAU), rand(TAU))), w: new THREE.Vector3(rand(-15, 15), rand(-9, 9), rand(-15, 15)), s: rand(.62, 1.12) * u.s * (k === 5 ? rand(.8, 1.7) : k === 6 ? 1.25 : 1), t: 0, life: rand(2.2, 2.7), rgb: [c.r, c.g, c.b].map(q => q * rand(.85, 1.2)), r: .1, h: flat ? .07 : .05, b: 0, dust: K.dust ?? 0x7a6456, hard: k > 3 ? K.fx || 0xffc870 : 0 }); }
  }
  shed(x, y, z, n, spread = 1.3) { for (let i = 0; i < n; i++) { if (this.leaves.length >= NL) this.leaves.shift(); this.leaves.push({ x: x + rand(-spread, spread), y: y + rand(-.6, .8), z: z + rand(-spread, spread), p: rand(TAU), f: rand(2.6, 4.2), a: rand(.5, 1.1), v: rand(.95, 1.5), s: rand(.1, .16), c: LEAF[Math.random() * LEAF.length | 0], t: 0, rest: 0, dx: rand(.1, .7), dz: rand(-.3, .3) }); } }
  clear() { this.live.length = this.leaves.length = 0; this.write(); }
  update(g, dt) {
    if (!this.live.length && !this.leaves.length) { if (this.was) { this.was = false; this.write(); } return; } this.was = true;
    for (const p of this.live) { p.t += dt; if (p.still) continue; p.vy -= 19 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const L = p.w.length(); if (L > .01) p.q.premultiply(Q.setFromAxisAngle(AX.copy(p.w).divideScalar(L), L * dt)); const x0 = p.x, z0 = p.z; if (p.y < .5) { settle(p, p.r, this.solids(p.x, p.z), []); const nx = p.x - x0, nz = p.z - z0, m = Math.hypot(nx, nz); if (m > 1e-4) { p.vx += nx / m * 1.1; p.vz += nz / m * 1.1; p.w.multiplyScalar(.7); } }
      if (p.y < p.h) { p.y = p.h; if (p.vy < -1.3) { p.vy *= -.4; p.vx *= .66; p.vz *= .66; p.w.set(p.vz * 5 + rand(-3, 3), rand(-3, 3), -p.vx * 5 + rand(-3, 3)); if (!p.b++) { g.sound.hiss?.(p.k === 4 ? 6200 : p.k > 1 ? rand(700, 1300) : rand(2600, 4200), p.k > 1 && p.k !== 4 ? 420 : 1500, .035, .025, { q: 3 }); if (p.hard) g.fx.embers(p.x, .06, p.z, 2, p.hard, { speed: 2.2, up: 1.8, g: 9, life: .35, size: .015 }); else if (Math.random() < .5) g.fx.puff(p.x, .05, p.z, .17, p.dust, 1, .04); } } else { p.vy = 0; const f = Math.exp(-9 * dt); p.vx *= f; p.vz *= f; p.w.multiplyScalar(f); if (Math.hypot(p.vx, p.vz) < .08) p.still = true; } } }
    this.live = this.live.filter(p => p.t < p.life);
    for (const l of this.leaves) { l.t += dt; if (l.y > .03) { const w = Math.sin(l.t * l.f + l.p); l.x += (w * l.a + l.dx) * dt; l.z += (Math.cos(l.t * l.f * .8 + l.p) * l.a * .6 + l.dz) * dt; l.y -= l.v * (.45 + .75 * w * w) * dt; } else { l.y = .03; l.rest += dt; } }
    this.leaves = this.leaves.filter(l => l.rest < 4.5);
    for (const p of this.live) g.shadows.push({ x: p.x, z: p.z + .03, r: .19 * p.s * (1 + p.y * .7), a: .75 * clamp(1 - p.y * .9) * clamp((p.life - p.t) * 2) }); this.write();
  }
  write() {
    const n = this.parts.map(() => 0); for (const p of this.live) { const m = this.parts[p.k]; if (n[p.k] >= m.instanceMatrix.count) continue; const e0 = clamp((p.life - p.t) / (p.life - 1.8)), e = e0 * (2 - e0); O.position.set(p.x, p.y - (1 - e) * .06, p.z); O.quaternion.copy(p.q); O.scale.setScalar(p.s * e); O.updateMatrix(); m.setMatrixAt(n[p.k], O.matrix); m.setColorAt(n[p.k]++, C.setRGB(...p.rgb)); }
    this.parts.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; if (n[i]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } });
    let i = 0; for (const l of this.leaves) { const w = l.t * l.f + l.p, air = l.y > .03 ? 1 : 0; O.position.set(l.x, l.y, l.z); O.rotation.set(Math.sin(w) * .9 * air, l.p + l.t * .8 * air, Math.cos(w * .8) * .8 * air); O.scale.setScalar(l.s * clamp((4.5 - l.rest) * 2) * clamp(l.t * 6)); O.updateMatrix(); this.lm.setMatrixAt(i, O.matrix); this.lm.setColorAt(i++, C.set(l.c)); } this.lm.count = i; this.lm.visible = i > 0; if (i) { this.lm.instanceMatrix.needsUpdate = true; this.lm.instanceColor.needsUpdate = true; }
  }
}
