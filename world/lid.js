// A castle's walls are hollow shells. Where one of them is cut open over the hero, this lid of dressed stone lies in the cut, level or sloping just as the cut does, so nobody looks down between the two faces of a wall.
import * as THREE from 'three/webgpu';
import { attribute, varying, texture, vec2, vec3, float, mix, step, smoothstep, abs, fract, sin, length, transformDirection, cameraViewMatrix, screenCoordinate, dot } from 'three/tsl';
import { U, noiseTex } from '../engine/shaders.js';
const X0 = 7.27, X1 = 8.03, Z = 5.82, TOP = 7.1; // TOP: the coping, for where a wall still stands to its full height
export class WallLid {
  constructor(group) {
    const P = [], I = [], strip = (x0, z0, x1, z1, n, along) => { const o = P.length / 3; for (let i = 0; i <= n; i++) { const k = i / n; if (along) P.push(x0, 0, z0 + (z1 - z0) * k, x1, 0, z0 + (z1 - z0) * k); else P.push(x0 + (x1 - x0) * k, 0, z1, x0 + (x1 - x0) * k, 0, z0); if (i < n) { const a = o + i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } };
    strip(-X1, -Z, -X0, Z, 146, true); strip(X0, -Z, X1, Z, 146, true); strip(-6.3, -6.53, 6.3, -5.77, 12, false);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => +(i % 3 === 1)), 3)); g.setIndex(I);
    const m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }), l = attribute('position', 'vec3'), c = U.houseTurn.x, s = U.houseTurn.y, T = U.houseTower, low = step(T.z, 6), over = (n, h) => mix(float(99), h.sub(n[1].mul(n[0].sign())).div(abs(n[0]).max(.05)), step(.35, abs(n[0])));
    // The very height the walls are cut at (world/props.js)
    const D = over([c, l.z], U.house.w).min(over([s.negate(), l.x], U.house.z)), cut = mix(U.houseCut.x.add(.85).add(T.w).add(D.sub(.45).max(0).mul(1.25)), T.z.add(.035).add(l.z.negate().add(5.66).max(0).mul(1.25)), low).min(U.houseCut.y), y = mix(cut.add(.004), float(TOP), step(6.95, cut));
    m.positionNode = vec3(U.house.x.add(l.x.mul(c)).add(l.z.mul(s)), y, U.house.y.sub(l.x.mul(s)).add(l.z.mul(c)));
    const q = varying(l), W = varying(m.positionNode), dith = fract(fract(dot(screenCoordinate.xy, vec2(.06711056, .00583715))).mul(52.9829189)), back = step(q.z, -5.77).mul(step(abs(q.x), 6.31)), u = mix(q.z, q.x, back), v = mix(abs(q.x).sub(X0), q.z.add(6.53), back);
    m.maskNode = U.houseCut.y.lessThan(12).and(length(vec2(abs(q.x).sub(8), abs(q.z).sub(6.5))).greaterThan(1.93)).and(dith.lessThan(U.houseCut.z.mul(1.01)));
    const row = step(.36, v), e = u.div(.84).add(row.mul(.46)), a = abs(fract(e).sub(.5)), id = fract(sin(e.floor().mul(12.99).add(row.mul(78.2))).mul(437.5)), n = texture(noiseTex, W.xz.mul(.9)), n2 = texture(noiseTex, W.xz.mul(3.1)), n3 = texture(noiseTex, W.xz.mul(7.3)).r, wob = n2.r.sub(.5).mul(.03), joint = smoothstep(.496, .462, a.add(wob)).mul(smoothstep(.006, .034, abs(v.sub(.36)).add(wob))).mul(smoothstep(0, .04, v.min(float(X1 - X0).sub(v))).mul(.5).add(.5));
    m.normalNode = transformDirection(vec3(n2.r.sub(.5).mul(.5), 1, n2.g.sub(.5).mul(.5)).normalize(), cameraViewMatrix); m.colorNode = U.houseStone.mul(id.mul(.3).add(.72)).mul(n.r.sub(.5).mul(.8).add(n2.g.sub(.5).mul(.7)).add(n3.sub(.5).mul(.5)).add(1)).mul(joint.mul(.74).add(.26));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = false; /* the walls cast the shadow they would have uncut: it would lie black over their own tops */ this.mesh.visible = false; group.add(this.mesh);
  }
  update(house, k) { this.mesh.visible = !!house?.hold && k > .01; }
}

/** The same for a house of timber: an oak plate lies on every wall that is cut, so nobody looks into a wall or at the back of a shutter. One shape for each plan. */
export class WallPlate {
  constructor(group) {
    const m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }), l = attribute('position', 'vec3'), k = varying(attribute('k', 'vec3')), c = U.houseTurn.x, s = U.houseTurn.y, over = (n, h) => mix(float(99), h.sub(n[1].mul(n[0].sign())).div(abs(n[0]).max(.05)), step(.35, abs(n[0])));
    const D = over([c, l.z], U.house.w).min(over([s.negate(), l.x], U.house.z)), cut = U.houseCut.x.add(.85).add(D.sub(.45).max(0).mul(1.25)).min(U.houseCut.y); m.positionNode = vec3(U.house.x.add(l.x.mul(c)).add(l.z.mul(s)), cut.add(.006), U.house.y.sub(l.x.mul(s)).add(l.z.mul(c)));
    const W = varying(m.positionNode), dith = fract(fract(dot(screenCoordinate.xy, vec2(.06711056, .00583715))).mul(52.9829189)); m.maskNode = dith.lessThan(U.houseCut.z.mul(1.01));
    const u = k.x, v = k.y, w = k.z, plank = u.div(1.7).add(.31), id = fract(sin(plank.floor().mul(12.99)).mul(437.5)), grain = texture(noiseTex, vec2(u.mul(.16).add(id), v.mul(2.6))), fine = texture(noiseTex, vec2(u.mul(.5), v.mul(7.5).add(id))).g, seam = smoothstep(.498, .49, abs(fract(plank).sub(.5))), rim = v.min(w.sub(v)), worn = smoothstep(.045, .008, rim.add(grain.g.sub(.5).mul(.03))), peg = smoothstep(.016, .022, length(vec2(abs(fract(plank).sub(.5)).sub(.43).mul(1.7), v.sub(w.mul(.5)))));
    m.normalNode = transformDirection(vec3(grain.r.sub(.5).mul(.35), 1, fine.sub(.5).mul(.5)).normalize(), cameraViewMatrix); m.colorNode = mix(vec3(.105, .058, .032), vec3(.2, .118, .066), grain.r.mul(.75).add(fine.mul(.4)).sub(.12).clamp(0, 1)).mul(id.mul(.3).add(.8)).mul(seam.mul(.7).add(.3)).mul(peg.mul(.6).add(.4)).mul(worn.mul(.75).add(1));
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), m); this.mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)); this.mesh.geometry.setAttribute('k', new THREE.Float32BufferAttribute(new Float32Array(9), 3)); this.mesh.geometry.setIndex([0, 1, 2]); this.mesh.frustumCulled = false; this.mesh.visible = false; group.add(this.mesh); this.made = new Map();
  }
  shape(p, s, inn) {
    const P = [], K = [], I = [], T = inn ? .31 : .26, X = p.hx, Z = p.hz, Ix = X - T, Iz = Z - T, Oz = Z + (inn ? .13 : .1), d = inn ? 0 : p.door, g = inn ? .8 : .55, strip = (x0, z0, x1, z1) => { const long = z1 - z0 > x1 - x0, L = (long ? z1 - z0 : x1 - x0) * s, w = (long ? x1 - x0 : z1 - z0) * s, n = Math.max(2, Math.ceil(L / .12)); for (let i = 0; i <= n; i++) { const t = i / n, o = P.length / 3; for (const e of [0, 1]) { P.push((long ? e ? x1 : x0 : x0 + (x1 - x0) * t) * s, 0, (long ? z0 + (z1 - z0) * t : e ? z1 : z0) * s); K.push(t * L, e * w, w); } if (i < n) I.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } };
    strip(-X - .015, -Oz, -Ix, Oz); strip(Ix, -Oz, X + .015, Oz); strip(-Ix, -Oz, Ix, -Iz); strip(-Ix, Iz, d - g, Oz); strip(d + g, Iz, Ix, Oz);
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('k', new THREE.Float32BufferAttribute(K, 3)); G.setIndex(I); return G;
  }
  update(h, k) { const on = !!h && (h.id === 'home' || h.id === 'inn') && k > .01; this.mesh.visible = on; if (!on) return; const p = h.plan, key = h.id + p.hx + p.hz + h.s; let G = this.made.get(key); if (!G) this.made.set(key, G = this.shape(p, h.s, h.id === 'inn')); if (this.mesh.geometry !== G) this.mesh.geometry = G; }
}
