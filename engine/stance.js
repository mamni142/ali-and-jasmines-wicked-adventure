// What the hero stands on: a small arc that shows which way they face, and, when the great spell is ready, a turning star of runes underfoot with four lights round the shoulders.
import * as THREE from 'three/webgpu';
import { Fn, varying, uniform, vec2, vec3, vec4, float, sin, cos, abs, length, max, min, mix, smoothstep, step, fract, floor, atan, exp, dot, dFdx, dFdy, positionGeometry } from 'three/tsl';
import { U, nz, PREMULT, S } from './shaders.js';
import { damp, clamp, TAU } from './util.js';
export class Stance {
  constructor(g) {
    this.g = g; this.k = this.show = 0; this.t = 0; this.a = null; this.orbs = []; const u = this.u = { at: uniform(new THREE.Vector3()), c: uniform(new THREE.Color()), k: uniform(0), show: uniform(0), face: uniform(0) }, m = new THREE.MeshBasicNodeMaterial(PREMULT), p0 = positionGeometry; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -4;
    m.positionNode = vec3(p0.x.mul(1.45), 0, p0.z.mul(1.45)).add(u.at).add(U.view.mul(.13)); const V = varying(p0.xz.mul(1.45));
    m.colorNode = Fn(() => { const r = length(V).toVar(), px = max(length(vec2(dFdx(r), dFdy(r))), .004).toVar(), T = U.time.mul(.45), line = (d, w) => smoothstep(px.add(w), px.mul(.2).add(w * .3), abs(d));
      const q = vec2(V.x.mul(cos(T)).sub(V.y.mul(sin(T))), V.x.mul(sin(T)).add(V.y.mul(cos(T)))).toVar(), star = float(0).toVar(); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; star.assign(max(star, line(dot(q, vec2(Math.cos(a), Math.sin(a))).sub(1.08 * Math.cos(TAU / 5)), .008))); } star.mulAssign(smoothstep(1.09, 1.07, r));
      const an = atan(q.y, q.x).div(TAU).add(1).mul(20), id = floor(an), f = fract(an).sub(.5), h = nz(vec2(id.mul(.137), .31)), glyph = smoothstep(.13, .08, min(abs(f), abs(f.add(h.r.sub(.5).mul(.5)).add(r.sub(1.17).mul(h.g.sub(.5).mul(14)))))).mul(smoothstep(.055, .035, abs(r.sub(1.17))));
      const rings = max(line(r.sub(1.08), .011), line(r.sub(1.26), .008)), run = nz(q.mul(.22).add(vec2(T.mul(.3), 0))).r, grow = smoothstep(u.k.mul(1.5), u.k.mul(1.5).sub(.35), r), body = exp(abs(r.sub(1.08)).mul(-6)).mul(.16);
      const ready = u.c.mul(max(star.mul(.55), max(rings, glyph.mul(.8))).mul(run.mul(1.3).add(.55)).add(body)).mul(grow).mul(u.k);
      const af = atan(V.y, V.x).sub(u.face), da = abs(fract(af.div(TAU).add(.5)).sub(.5)).mul(TAU), tip = smoothstep(.62, .1, da), arc = line(r.sub(.84).sub(da.mul(da).mul(-.05)), .026).mul(tip).add(exp(abs(r.sub(.84)).mul(-15)).mul(tip).mul(.22)), chev = line(r.add(da.mul(.9)).sub(1.02), .02).mul(smoothstep(.13, .09, da));
      return vec4(ready.add(vec3(1.25, .2, .12).mul(arc.add(chev)).mul(.9)).mul(u.show), arc.mul(.3).mul(u.show)); })();
    const q = this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m); q.frustumCulled = false; q.renderOrder = 3; g.scene.add(q);
  }
  update(dt) {
    const g = this.g, P = g.me || g.player, on = g.state !== 'title' && !P.dead && g.state !== 'dying', y = g.world.floor(P.x, P.z, P), u = this.u; this.k = damp(this.k, on && g.charge >= 100 ? 1 : 0, 5, dt); this.show = damp(this.show, on ? 1 : 0, 9, dt); this.t += dt; const a = P.aimA ?? Math.atan2(g.aim.z - P.z, g.aim.x - P.x);
    this.y = this.y === undefined || Math.abs(y - this.y) > 1.5 ? y : damp(this.y, y, 20, dt); u.at.value.set(P.x, this.y + .05, P.z); u.k.value = this.k; u.show.value = this.show; u.face.value = Number.isFinite(a) ? Math.atan2(g.aim.z - P.z, g.aim.x - P.x) || 0 : 0; u.c.value.copy(P.elem.c); this.mesh.visible = this.show > .01;
    if (this.k < .02) { for (const o of this.orbs) o.a = 0; return; } const L = g.fx.sprites; for (let i = 0; i < 4; i++) { let o = this.orbs[i]; if (!o || !L.includes(o)) o = this.orbs[i] = g.fx.sprite(S.GLOW, P.x, 1, P.z, .3, 1e9, 0xffffff, { i: 1.2 }); const c = P.elem.c, b = this.t * 1.5 + i / 4 * TAU, r = .7 + .05 * Math.sin(this.t * 2 + i); o.x = P.x + Math.cos(b) * r; o.z = P.z + Math.sin(b) * r; o.y = this.y + 1.12 + Math.sin(this.t * 3 + i * 1.7) * .09; o.t = 0; o.a = this.k * this.show * .85; o.ax = o.w = .072 * this.k; if (Math.random() < dt * 5) g.fx.embers(o.x, o.y, o.z, 1, P.hero === 2 ? 0x9c0a0c : c, { speed: .15, up: .5, g: -.2, life: .45, size: .016, drag: 2, i: 3 }); if (P.hero === 2) { o.c[0] = 2.3; o.c[1] = .07; o.c[2] = .06; } else { o.c[0] = c.r * 2.6 + .5; o.c[1] = c.g * 2.6 + .5; o.c[2] = c.b * 2.6 + .5; } }
  }
}
