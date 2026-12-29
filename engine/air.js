// What lies between things: the small dark where one thing touches another, and mist that gathers in low places. Both are read from the depth of the
// finished picture in one light pass at half size; the picture itself is never softened, only darkened or veiled.
import * as THREE from 'three/webgpu';
import { Fn, If, uniform, uv, vec2, vec3, vec4, float, texture, rtt, abs, min, max, smoothstep, exp, length, dot, screenCoordinate, textureSize, int, perspectiveDepthToViewZ } from 'three/tsl';
import { noiseTex, U } from './shaders.js';
import { grade } from './grade.js';
const v3 = () => uniform(new THREE.Vector3());
/** mist: how much of it lies about; mistC: its colour; pool: the nearest water (x, z, radius, how much rises off it); contact: how deep the creases go. */
export const AIR = { mist: uniform(0), mistC: uniform(new THREE.Color(.5, .5, .6)), pool: uniform(new THREE.Vector4(0, 0, 1, 0)), contact: uniform(1), eye: v3(), right: v3(), up: v3(), front: v3(), tan: uniform(.25),
  /** Where the lens stands, for turning depth back into places. */
  look(cam) { const e = cam.matrixWorld.elements, t = this.tan.value = Math.tan(cam.fov * Math.PI / 360); this.eye.value.setFromMatrixPosition(cam.matrixWorld); this.right.value.set(e[0], e[1], e[2]).multiplyScalar(t * cam.aspect); this.up.value.set(e[4], e[5], e[6]).multiplyScalar(t); this.front.value.set(-e[8], -e[9], -e[10]); } };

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
  grade.hear(rich => { sheet.setResolutionScale(rich ? 1 : .5); AIR.contact.value = rich ? 1.35 : 1; }); // Masterly: worked out for every single pixel, and a little deeper
  /** Darken and veil the finished light. Whatever shines by itself stays clear. */
  return (hdr, p) => {
    const z = far(p).toVar(), a = sheet.sample(p).level(float(0)).toVar();
    If(abs(a.z.sub(z)).greaterThan(z.mul(.01)), () => { // at an outline only the side one is on may speak
      const px = vec2(1).div(vec2(textureSize(sheet, int(0)))), sum = vec2(0).toVar(), ws = float(1e-4).toVar(); for (const [i, j] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) { const s = sheet.sample(p.add(px.mul(vec2(i, j)))).level(float(0)).toVar(), w = float(.02).div(abs(s.z.sub(z)).add(.02)); sum.addAssign(s.xy.mul(w)); ws.addAssign(w); } a.xy.assign(sum.div(ws)); });
    const shine = smoothstep(.55, 1.3, max(hdr.r, max(hdr.g, hdr.b))).oneMinus().toVar(), k = a.x.mul(AIR.contact).mul(shine), v = a.y.mul(.72).clamp(0, .62).mul(shine.mul(.7).add(.3));
    hdr.mulAssign(vec3(1).sub(vec3(.86, .9, .78).mul(k))); // the last light in a crease is a cool one
    hdr.assign(hdr.mul(v.oneMinus()).add(AIR.mistC.mul(1.12).mul(v)));
  };
}
