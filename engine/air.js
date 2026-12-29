// What lies between things: the small dark where one thing touches another, and mist that gathers in low places. Both are read from the depth of the
// finished picture in one light pass at half size; the picture itself is never softened, only darkened or veiled.
import * as THREE from 'three/webgpu';
import { Fn, If, fract, uniform, uv, vec2, vec3, vec4, float, texture, rtt, abs, min, max, smoothstep, exp, length, dot, screenCoordinate, textureSize, int, perspectiveDepthToViewZ } from 'three/tsl';
import { noiseTex, U } from './shaders.js';
import { grade } from './grade.js';
/** The sun's own shadow picture, read along every line of sight: light that falls between boughs, battlements and roofs stands in the air as shafts, just where the shade on the ground says it must. k 0: not worked out at all. */
const blank = new THREE.DepthTexture(1, 1); blank.compareFunction = THREE.LessEqualCompare;
export const SUNRAY = { k: uniform(0), c: uniform(new THREE.Color(1, .8, .5)), mat: uniform(new THREE.Matrix4()), map: texture(blank), base: uniform(0),
  follow(key) { const m = key.shadow.map?.depthTexture; if (!m) { this.k.value = 0; return; } if (this.map.value !== m) this.map.value = m; this.mat.value.copy(key.shadow.matrix); } };
const v3 = () => uniform(new THREE.Vector3());
/** mist: how much of it lies about; mistC: its colour; pool: the nearest water (x, z, radius, how much rises off it); contact: how deep the creases go. */
export const AIR = { mist: uniform(0), mistC: uniform(new THREE.Color(.5, .5, .6)), pool: uniform(new THREE.Vector4(0, 0, 1, 0)), contact: uniform(1), eye: v3(), right: v3(), up: v3(), front: v3(), tan: uniform(.25),
  /** Where the lens stands, for turning depth back into places. */
  look(cam) { const e = cam.matrixWorld.elements, t = this.tan.value = Math.tan(cam.fov * Math.PI / 360); this.eye.value.setFromMatrixPosition(cam.matrixWorld); this.right.value.set(e[0], e[1], e[2]).multiplyScalar(t * cam.aspect); this.up.value.set(e[4], e[5], e[6]).multiplyScalar(t); this.front.value.set(-e[8], -e[9], -e[10]); } };

const RAYS = 12;
export function createAir(depthTex, u) {
  const far = p => perspectiveDepthToViewZ(depthTex.sample(p).level(float(0)).r, u.near, u.far).negate();
  const sheet = rtt(Fn(() => {
    const p = uv().toVar(), z = far(p).toVar(), dark = float(0).toVar(), veil = float(0).toVar();
    // Opposite neighbours cancel out on any flat slope, however steep; only a crease, where both stand nearer than the middle, is left over
    If(z.lessThan(70), () => { for (const [a, R] of [[.39, .2], [1.96, .2], [1.18, .55], [2.75, .55]]) { const r = float(R).div(z.mul(AIR.tan).mul(2)), o = vec2(r.mul(Math.cos(a)).div(u.aspect), r.mul(Math.sin(a))), d1 = z.sub(far(p.add(o))).toVar(), d2 = z.sub(far(p.sub(o))).toVar(), near = smoothstep(R * 2.8, R * 1.3, max(abs(d1), abs(d2))); dark.addAssign(d1.add(d2).mul(near).div(R * 1.5).sub(.06).clamp(0, 1)); } });
    If(AIR.mist.add(AIR.pool.w).greaterThan(.02), () => {
      const T = U.time, x = p.x.mul(2).sub(1), y = p.y.mul(-2).add(1), W = AIR.eye.add(AIR.front.add(AIR.right.mul(x)).add(AIR.up.mul(y)).mul(z)).toVar(), low = exp(max(W.y, 0).mul(-1.15)).toVar(), w = W.xz.add(AIR.eye.xz.sub(W.xz).mul(float(.7).div(AIR.eye.y.sub(W.y).max(1)))).toVar(), f = w.sub(U.player.xz).toVar();
      const n1 = texture(noiseTex, w.mul(.021).add(vec2(T.mul(.0065), T.mul(.002)))).level(float(0)).r, n2 = texture(noiseTex, w.mul(.063).add(vec2(T.mul(-.009), T.mul(.006)))).level(float(0)).g, bank = n1.mul(.68).add(n2.mul(.42)).toVar(), open = smoothstep(2.5, 9, length(f)).mul(.66).add(.34);
      const wet = smoothstep(2.1, .55, length(w.sub(AIR.pool.xy)).div(AIR.pool.z)).mul(AIR.pool.w); veil.assign(smoothstep(.4, .82, bank).mul(AIR.mist).add(smoothstep(.3, .74, bank).mul(wet)).mul(low).mul(open));
    });
    return vec4(dark.mul(.34).clamp(0, 1), veil, z, 1);
  })(), null, null, { type: THREE.HalfFloatType, depthBuffer: false, resolutionScale: .5 });
  /* light in the air has no hard edges of its own, so it is worked out at half size in every grade */
  const shafts = rtt(Fn(() => { const p = uv().toVar(), rays = float(0).toVar();
    If(SUNRAY.k.greaterThan(.01), () => {
      const z = far(p).toVar(), x = p.x.mul(2).sub(1), y = p.y.mul(-2).add(1), W = AIR.eye.add(AIR.front.add(AIR.right.mul(x)).add(AIR.up.mul(y)).mul(z)).toVar(), top = SUNRAY.base.add(7.5), s = top.sub(W.y).div(AIR.eye.y.sub(W.y).max(1)).clamp(0, .9), step1 = AIR.eye.sub(W).mul(s).div(RAYS).toVar(), jt = fract(fract(dot(screenCoordinate.xy, vec2(.06711056, .00583715))).mul(52.9829189)), P = W.add(step1.mul(jt)).toVar(), sum = float(0).toVar();
      for (let i = 0; i < RAYS; i++) { const q = SUNRAY.mat.mul(vec4(P, 1)).xyz, c = vec3(q.x, q.y.oneMinus(), q.z.sub(.0015)); const h = P.xz.add(vec2(P.y.mul(.62), P.y.mul(-.42))).toVar(), gap = smoothstep(.5, .64, texture(noiseTex, h.mul(.115).add(vec2(U.time.mul(.0035), U.time.mul(.002)))).level(float(0)).r.mul(.7).add(texture(noiseTex, h.mul(.31)).level(float(0)).g.mul(.3))); /* the same slant as the light itself, so every gap between the leaves draws one long shaft */ const g = gap.toVar(); If(g.greaterThan(.004), () => { sum.addAssign(SUNRAY.map.sample(c.xy).level(float(0)).compare(c.z).mul(g)); }); P.addAssign(step1); }
      const lit = sum.div(RAYS).toVar(), dust = texture(noiseTex, W.xz.mul(.05).add(vec2(U.time.mul(.008), U.time.mul(-.005)))).level(float(0)).r; rays.assign(smoothstep(.06, .8, lit).mul(1.5).mul(dust.mul(.9).add(.5)));
    });
    return vec4(rays, 0, 0, 1);
  })(), null, null, { type: THREE.HalfFloatType, depthBuffer: false, resolutionScale: .5 });
  grade.hear(rich => { sheet.setResolutionScale(rich ? 1 : .5); AIR.contact.value = rich ? 1.35 : 1; }); // Masterly: worked out for every single pixel, and a little deeper
  /** Darken and veil the finished light. Whatever shines by itself stays clear. */
  return (hdr, p) => {
    const z = far(p).toVar(), a = sheet.sample(p).level(float(0)).toVar();
    If(abs(a.z.sub(z)).greaterThan(z.mul(.01)), () => { // at an outline only the side one is on may speak
      const px = vec2(1).div(vec2(textureSize(sheet, int(0)))), sum = vec2(0).toVar(), ws = float(1e-4).toVar(); for (const [i, j] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) { const s = sheet.sample(p.add(px.mul(vec2(i, j)))).level(float(0)).toVar(), w = float(.02).div(abs(s.z.sub(z)).add(.02)); sum.addAssign(s.xy.mul(w)); ws.addAssign(w); } a.xy.assign(sum.div(ws)); });
    const shine = smoothstep(.55, 1.3, max(hdr.r, max(hdr.g, hdr.b))).oneMinus().toVar(), k = a.x.mul(AIR.contact).mul(shine), v = a.y.mul(.72).clamp(0, .62).mul(shine.mul(.7).add(.3));
    hdr.mulAssign(vec3(1).sub(vec3(.86, .9, .78).mul(k))); // the last light in a crease is a cool one
    hdr.assign(hdr.mul(v.oneMinus()).add(AIR.mistC.mul(1.12).mul(v)));
    If(SUNRAY.k.greaterThan(.01), () => { const px = vec2(1).div(vec2(textureSize(shafts, int(0)))), at = (i, j) => shafts.sample(p.add(px.mul(vec2(i, j)))).level(float(0)).r, soft = at(-1, -.5).add(at(.5, -1)).add(at(1, .5)).add(at(-.5, 1)).mul(.25); hdr.addAssign(SUNRAY.c.mul(soft).mul(SUNRAY.k).mul(shine.mul(.75).add(.25))); });
  };
}
