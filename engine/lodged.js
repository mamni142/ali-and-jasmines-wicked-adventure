// Icicles that stay where they went in. Each remembers three points of the skin round the wound and moves with them, so it follows a shoulder or a thigh through every step; when the body gives way they fall out and break.
import * as THREE from 'three/webgpu';
import { Fn, attribute, varying, vec2, vec3, float, abs, cross, dot, mix, max, min, step, smoothstep, normalize, positionGeometry } from 'three/tsl';
import { U, nz, lanceGeometry } from './shaders.js';
import { rand, TAU } from './util.js';

const CAP = 110, EACH = 6, a_ = new THREE.Vector3(), b_ = new THREE.Vector3(), c_ = new THREE.Vector3(), q_ = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), M = new THREE.Matrix4();
export const limb = n => /thigh|shin|leg|foot|hoof|paw/i.test(n) ? 'leg' : /arm|hand|shoulder|claw|slv|wing|fist/i.test(n) ? 'arm' : /head|jaw|neck|cap|hat|hood/i.test(n) ? 'head' : 'chest';
function material() {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), a = attribute('i0', 'vec4'), q = attribute('i1', 'vec4'), b = attribute('i2', 'vec4'), g = positionGeometry, turn = v => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2)); m.positionNode = a.xyz.add(turn(g).mul(a.w));
  const N0 = varying(turn(attribute('normal', 'vec3'))), P = varying(g), B = varying(attribute('bary', 'vec3')), sd = varying(b.x), wet = varying(b.y), deep = varying(b.z);
  m.colorNode = Fn(() => {
    const N = normalize(N0), V = U.view, nv = abs(dot(N, V)), q1 = vec2(P.x.mul(.5).add(P.z), P.y.mul(1.3).add(P.x.mul(.2))).add(sd), n = nz(q1.mul(1.1)).toVar(), key = max(dot(N, normalize(vec3(-.45, .8, .35))), 0), spec = smoothstep(.93, .995, max(dot(N, normalize(V.add(vec3(-.45, .8, .35)))), 0)), E = B.min(1), edge = smoothstep(.06, 0, min(min(E.x, E.y), E.z));
    const ice = mix(vec3(.004, .07, .3), vec3(.03, .3, .56), n.r).mul(key.mul(1.1).add(.45)).add(vec3(.5, .9, 1).mul(nv.oneMinus().pow(3)).mul(.55)).add(vec3(.5, .85, .95).mul(edge).mul(.45)).add(vec3(.8, 1, 1.05).mul(spec));
    const near = smoothstep(.34, .02, abs(P.x.sub(deep)).add(n.g.sub(.5).mul(.34))), blood = mix(vec3(.13, .004, .008), vec3(.34, .012, .02), n.g).mul(key.mul(.8).add(.5)).add(vec3(.9, .5, .5).mul(spec).mul(.6)), frost = vec3(.72, .5, .55).mul(smoothstep(.62, .75, n.b)).mul(near).mul(.4); return mix(ice, blood, near.mul(wet)).add(frost.mul(wet));
  })(); return m;
}
export class Lodged {
  constructor(g, instanced) { this.g = g; this.live = []; this.I = instanced(lanceGeometry(), CAP, 12); this.mesh = new THREE.Mesh(this.I.g, material()); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.visible = false; this.I.g.instanceCount = 0; g.scene.add(this.mesh); }
  clear() { for (const s of this.live) if (s.e) s.e.shafts = 0; this.live.length = 0; }
  /** Where a point of the skin is just now, in the world. */
  skin(e, w, row, v, out) { const V = w.rig.verts, d = w.film, n = w.rows - 1, f = Math.floor(row), k = row - f, i = (f * V + v) * 4, j = (Math.min(f + 1, n) * V + v) * 4, x = d[i] + (d[j] - d[i]) * k, y = d[i + 1] + (d[j + 1] - d[i + 1]) * k, z = d[i + 2] + (d[j + 2] - d[i + 2]) * k, s = e.size * (e.shrink ?? 1), A = e.yaw + (e.tw || 0), c = Math.cos(A), q = Math.sin(A), px = x + y * ((e.roll || 0) + (e.ro || 0)), pz = z + y * ((e.pitch || 0) + (e.pi || 0)); return out.set(e.x + (px * c + pz * q) * s, .006 + (e.lift || 0) + (e.stand || 0) + y * s, e.z + (pz * c - px * q) * s); }
  basis(p, q, r, out) { b_.copy(q).sub(p).normalize(); c_.copy(r).sub(p).cross(b_).normalize(); a_.copy(b_).cross(c_); return out.setFromRotationMatrix(M.makeBasis(b_, c_, a_)); }
  /** p: the shaft that hit, flying along dx dz at height y. Gives back which part it met: { limb, side }. */
  stick(e, x, y, z, dx, dz, size = .62) {
    if (e.prop || e.dead && e.fall !== 'nailed' || e.K?.ghost) return null; const d = new THREE.Vector3(dx, rand(-.32, .16), dz).applyAxisAngle(new THREE.Vector3(0, 1, 0), rand(-.32, .32)).normalize(), s = { e, seed: rand(9), size: size * rand(.86, 1.12), deep: rand(.42, .74), wet: 0, t: 0, d }; let part, w;
    if (e.boss) { const R = (e.brain || this.g.enemies.boss)?.rig; if (!R?.point || !R.pose?.w) return null; const L = R.rig.parts; let best = 9; const o = new THREE.Vector3(), H = Math.min(y + rand(.1, .9), e.h * .8); for (const p of L) { if (p.chain || /crown|cloth|cape|cloak|skirt|weapon|sword|staff|ring|halo/i.test(p.n)) continue; R.point(p.n, 0, 0, 0, o); const l = Math.abs((o.x - x) * -dz + (o.z - z) * dx) + Math.abs(o.y - H) * .8 + rand(.25); if (l < best) { best = l; part = p.n; } } if (!part) return null; s.R = R; s.bone = part; s.off = [rand(-.12, .12), rand(-.1, .16), rand(-.12, .12)]; s.m0 = R.pose.w[R.rig.bone[part]].clone(); s.yaw0 = R.yaw + R.spin; s.ex = e.r * .35; }
    else {
      w = this.g.enemies.sw[e.kind]; if (!w?.film) return null; const V = w.rig.verts, row = this.g.enemies.at(e), S = w.rig.geo.attributes.skin, o = new THREE.Vector3(), aim = y + rand(-.42, .4) * e.h; const kin = this.live.filter(k => k.e === e); let v0 = -1, best = 99; for (let i = 0; i < 90; i++) { const v = Math.random() * V | 0; this.skin(e, w, row, v, o); const rx = o.x - e.x, rz = o.z - e.z, side = Math.abs(-(o.x - x) * dz + (o.z - z) * dx), l = side * 1.2 + Math.abs(o.y - aim) + (rx * dx + rz * dz) * .5 + kin.reduce((q, k) => { const u = b_.copy(X).applyQuaternion(k.now).multiplyScalar(k.deep * k.size).add(k.p).distanceTo(o); return q + Math.max(0, .34 * e.size - u) * 2.6; }, 0); if (l < best) { best = l; v0 = v; } }
      if (v0 < 0) return null; const bone = S.getZ(v0) | 0; part = w.rig.parts[bone].n; const near = []; this.skin(e, w, row, v0, o); s.at = o.clone(); for (let i = 0, v = Math.random() * V | 0; i < V && near.length < 2; i++, v = (v + 1) % V) if ((S.getZ(v) | 0) === bone && v !== v0) { this.skin(e, w, row, v, o); if (o.distanceTo(s.at) < .05 * e.size) continue; if (near[0] && Math.abs(o.clone().sub(s.at).normalize().dot(near[0].p.clone().sub(s.at).normalize())) > .93) continue; near.push({ v, p: o.clone() }); } if (near.length < 2) return null;
      s.w = w; s.v = [v0, near[0].v, near[1].v]; this.basis(s.at, near[0].p, near[1].p, q_); s.q0 = q_.clone().invert();
    }
    s.q = new THREE.Quaternion().setFromUnitVectors(X, d).multiply(q_.setFromAxisAngle(X, rand(TAU))); s.now = s.q.clone(); s.p = new THREE.Vector3(); let n = 0, old = null; for (const k of this.live) if (k.e === e) { n++; old ||= k; } if (n >= EACH) this.loose(old, 2); if (this.live.length >= CAP) this.live.shift(); this.live.push(s); e.shafts = Math.min(EACH, n + 1); this.follow(s); const side = Math.sign((s.p.x - e.x) * Math.cos(e.yaw) - (s.p.z - e.z) * Math.sin(e.yaw)) || 1; return { limb: limb(part), side, x: s.p.x, y: s.p.y, z: s.p.z };
  }
  follow(s) {
    const e = s.e; if (s.R) { const R = s.R; R.point(s.bone, ...s.off, s.p); s.p.y += .0; M.copy(R.pose.w[R.rig.bone[s.bone]]).multiply(s.inv ||= s.m0.clone().invert()); q_.setFromRotationMatrix(M.extractRotation(M)); const y = new THREE.Quaternion().setFromAxisAngle(b_.set(0, 1, 0), R.yaw + R.spin - s.yaw0); s.now.copy(y).multiply(q_.copy(y.setFromAxisAngle(b_, s.yaw0)).multiply(new THREE.Quaternion().setFromRotationMatrix(M)).multiply(new THREE.Quaternion().setFromAxisAngle(b_, -s.yaw0))).multiply(s.q); if (s.ex) { b_.copy(X).applyQuaternion(s.now); s.p.addScaledVector(b_, -s.ex); } }
    else { const row = this.g.enemies.at(e), P = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]; s.v.forEach((v, i) => this.skin(e, s.w, row, v, P[i])); this.basis(P[0], P[1], P[2], q_); s.now.copy(q_).multiply(s.q0).multiply(s.q); s.p.copy(P[0]); }
    b_.copy(X).applyQuaternion(s.now); s.p.addScaledVector(b_, -s.deep * s.size); /* the wound is `deep` along the shaft */
  }
  /** Out it comes, and falls. k: how hard it is thrown. */
  loose(s, k = 1, a = rand(TAU)) { if (!s.e) return; s.e.shafts = Math.max(0, (s.e.shafts || 1) - 1); s.e = null; s.t = 0; s.vx = Math.cos(a) * rand(1, 4) * k; s.vz = Math.sin(a) * rand(1, 4) * k; s.vy = rand(2, 5) * Math.sqrt(k); s.ax = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(); s.sp = rand(6, 16); }
  drop(e, k = 1, way) { for (const s of this.live) if (s.e === e) this.loose(s, k, way === undefined ? undefined : way + rand(-.9, .9)); e.shafts = 0; }
  update(dt) {
    const L = this.live, g = this.g; if (!L.length) { this.mesh.visible = false; return; } let n = 0, m = 0; const A = this.I.a;
    for (const s of L) {
      s.t += dt; let z = 1; if (s.e) { const e = s.e; s.wet = Math.min(1, s.wet + dt * 5); if (e.gone || e.dead && e.pres <= 0 || !e.dead && e.solid === false && e.state === 'spawn') { this.loose(s, e.gone ? .5 : 1.7); } else if (!e.dead && s.t > 14) this.loose(s, .3); else this.follow(s); }
      if (!s.e) { const f = g.world.floor(s.p.x, s.p.z) || 0; s.vy -= 20 * dt; s.p.x += s.vx * dt; s.p.y += s.vy * dt; s.p.z += s.vz * dt; if (s.p.y < f + .07) { s.p.y = f + .07; if (s.vy < -2.2) { s.vy *= -.34; g.sound.play('chip', .06); g.fx.shards(s.p.x, s.p.y, s.p.z, 2, 0xb8ecff, { speed: 2.5, up: 2.5, size: .04, life: .6, glow: .4 }); } else s.vy = 0; s.vx *= .6; s.vz *= .6; s.sp *= .45; } s.now.premultiply(q_.setFromAxisAngle(s.ax, s.sp * dt)); z = Math.min(1, (2.1 - s.t) / .5); if (z <= 0) { s.dead = true; m++; continue; } }
      const o = n++ * 12, c = s.now; A[o] = s.p.x; A[o + 1] = s.p.y; A[o + 2] = s.p.z; A[o + 3] = s.size * z; A[o + 4] = c.x; A[o + 5] = c.y; A[o + 6] = c.z; A[o + 7] = c.w; A[o + 8] = s.seed; A[o + 9] = s.wet; A[o + 10] = s.deep; A[o + 11] = 0;
    }
    if (m) { let j = 0; for (const s of L) if (!s.dead) L[j++] = s; L.length = j; } this.I.g.instanceCount = n; this.mesh.visible = n > 0; if (n) this.I.buf.needsUpdate = true;
  }
}
