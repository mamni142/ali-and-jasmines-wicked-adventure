// Where the four old powers are fought: a ring that closes, a floor that burns, freezes, charges or shatters phase by phase, and stones that break.
import * as THREE from 'three/webgpu';
import { Fn, texture, uniform, varying, vec2, vec3, vec4, float, uv, sin, abs, length, fract, floor, max, mix, smoothstep, step, atan, dFdx, dFdy, positionGeometry } from 'three/tsl';
import { U, noiseTex, nz, PREMULT } from '../engine/shaders.js';
import { HEARTS } from './worldMap.js';
import { damp, rand, TAU } from '../engine/util.js';
export const RING = 11.1;
/** A crack of even width in metres, however flat the noise beneath it runs. */
const vein = (n, p, w) => smoothstep(w, w * .3, abs(n.sub(.5)).mul(length(dFdx(p)).add(length(dFdy(p)))).div(length(vec2(dFdx(n), dFdy(n))).add(abs(dFdx(n))).max(2e-5)));
const line = (n, w) => smoothstep(w, w * .15, abs(n.sub(.5)));
/** p in metres from the middle, r 0..1, k how far the floor has turned. Returns premultiplied light and cover. */
const FLOOR = {
  autumn: (p, r, k) => { const T = U.time, w = nz(p.mul(.11)).g.sub(.5), q = p.add(vec2(w, w.negate()).mul(2.2)), n = nz(q.mul(.052)).r, n2 = nz(q.mul(.13).add(.37)).g, cover = smoothstep(k.mul(1.35), k.mul(1.35).sub(.4), r.add(w.mul(.5))), big = vein(n, p, .11), fine = vein(n2, p, .045).mul(.55), heat = nz(p.mul(.07).add(vec2(0, T.mul(.02)))).g.mul(1.3).add(.25), glow = vein(n, p, .5).pow(2).mul(.3);
    return vec4(vec3(1.9, .5, .07).mul(big.mul(heat).mul(1.5).add(fine.mul(heat)).add(glow)).add(vec3(.5, .3, .1).mul(big.mul(big).mul(heat))).mul(cover), cover.mul(k.mul(.34).add(.12)).mul(nz(p.mul(.2)).r.mul(.8).add(.5)).min(.72)); },
  frost: (p, r, k) => { const T = U.time, w = nz(p.mul(.16)).r.sub(.5), cover = smoothstep(k.mul(1.35), k.mul(1.35).sub(.16), r.add(w.mul(.7))), n = nz(p.mul(.075).add(w.mul(.12))).r, n2 = nz(p.mul(.19).add(.6)).g, crack = vein(n, p, .055).add(vein(n2, p, .03).mul(.5)), deep = nz(p.mul(.05).add(U.view.xz.mul(.08))).g, sheen = smoothstep(.5, .85, nz(p.mul(.04).add(vec2(T.mul(.008), 0))).r), rime = smoothstep(.12, .0, abs(k.mul(1.35).sub(.08).sub(r.add(w.mul(.7))))), spark = step(.985, nz(floor(p.mul(9)).div(71)).a).mul(sin(T.mul(3).add(p.x.mul(4)).add(p.y.mul(3))).mul(.5).add(.5));
    const a = cover.mul(.62), body = mix(vec3(.03, .12, .25), vec3(.2, .44, .62), deep.mul(.9)); return vec4(body.mul(a).add(vec3(.5, .78, .95).mul(crack.mul(.5).add(sheen.mul(.14)).add(spark.mul(.7))).add(vec3(.7, .9, 1).mul(rime.mul(.35))).mul(cover)), a); },
  storm: (p, r, k) => { const T = U.time, tick = floor(T.mul(11)), w = nz(p.mul(.12).add(tick.mul(.173))).g.sub(.5), v = nz(p.mul(.06).add(w.mul(.09)).add(tick.mul(.071))).r, live = smoothstep(.62, .8, nz(vec2(tick.mul(.137), .3)).a.mul(.5).add(nz(p.mul(.03).add(T.mul(.05))).g.mul(.8))), ang = atan(p.y, p.x).div(TAU), rings = smoothstep(.012, .002, abs(fract(r.mul(4)).sub(.5)).mul(.25)).mul(step(.25, fract(ang.mul(24).add(floor(r.mul(4)).mul(.37)).add(T.mul(.02))))), wet = nz(p.mul(.1)).r, cover = smoothstep(k.mul(1.3), k.mul(1.3).sub(.3), r);
    return vec4(vec3(.35, .75, 1.7).mul(vein(v, p, .06).mul(live).mul(1.5).add(vein(v, p, .4).mul(live).mul(.22)).add(rings.mul(.42).mul(sin(T.mul(2).sub(r.mul(9))).mul(.4).add(.6)))).mul(cover).add(vec3(.05, .09, .2).mul(smoothstep(.45, .75, wet)).mul(cover)), cover.mul(.34).mul(smoothstep(.3, .6, wet).mul(.6).add(.4))); },
  astral: (p, r, k) => { const T = U.time, w = nz(p.mul(.13)).r.sub(.5), edge = k.mul(1.35).sub(r.add(w.mul(.55))), cover = smoothstep(0, .05, edge), rim = vein(edge.add(.49), p, .09).add(vein(edge.add(.49), p, .45).mul(.25)), par = U.view.xz.mul(.9), q = p.add(par), stars = (s, o, c) => { const u = p.add(par.mul(o)).mul(s), i = floor(u), h = nz(i.mul(vec2(.137, .211)).add(.05)).a, f = length(fract(u).sub(.5)); return smoothstep(.16, .02, f).mul(step(c, h)).mul(sin(T.mul(2).add(h.mul(60))).mul(.35).add(.65)); }, neb = nz(q.mul(.045).add(vec2(T.mul(.006), 0))).r, neb2 = nz(q.mul(.09).sub(vec2(0, T.mul(.008)))).g, arc = smoothstep(.008, .001, abs(r.sub(.45))).add(smoothstep(.006, .001, abs(r.sub(.72)))).add(smoothstep(.006, .001, abs(r.sub(.76)))), ang = atan(p.y, p.x).div(TAU), rays = smoothstep(.02, .004, abs(fract(ang.mul(12).add(T.mul(.03))).sub(.5)).mul(r)).mul(step(.45, r)).mul(step(r, .72));
    return vec4(vec3(.008, .004, .035).add(mix(vec3(.12, .02, .38), vec3(.02, .16, .42), neb2).mul(smoothstep(.42, .8, neb)).mul(.9)).add(vec3(.8, .75, 1.2).mul(stars(1.7, .3, .82).add(stars(3.1, .8, .86).mul(.6)))).add(vec3(1.3, .8, .28).mul(arc.add(rays).mul(.55))).mul(cover).add(vec3(.9, .35, 1.6).mul(rim).mul(step(.02, k))), cover.mul(.86)); }
};
export class Arenas {
  constructor(g) {
    this.g = g; this.i = -1; this.k = uniform(0); this.wall = uniform(0); this.c = uniform(new THREE.Color()); this.want = 0; this.shut = 0; this.blocks = []; const disc = new THREE.CircleGeometry(RING + .5, 72).rotateX(-Math.PI / 2);
    this.floors = HEARTS.map(h => { const m = new THREE.MeshBasicNodeMaterial(PREMULT), p = varying(positionGeometry.xz), r = length(p).div(RING + .5); m.colorNode = Fn(() => { const c = FLOOR[h.id](p, r, this.k).toVar(), e = smoothstep(1, .93, r); return c.mul(e); })(); const q = new THREE.Mesh(disc, m); q.position.set(h.x, .14, h.z); q.renderOrder = 1; q.visible = false; q.receiveShadow = false; g.scene.add(q); return q; });
    const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide }), v = varying(uv()), n = texture(noiseTex, vec2(v.x.mul(6), v.y.mul(.4).sub(U.time.mul(.16)))).r, n2 = texture(noiseTex, vec2(v.x.mul(15), v.y.mul(.8).sub(U.time.mul(.3)))).g, rune = step(.5, fract(v.x.mul(60))).mul(smoothstep(.03, .01, abs(v.y.sub(.2)))); m.colorNode = vec4(mix(this.c, vec3(1), smoothstep(.62, .85, n2).mul(.45)).mul(smoothstep(.36, .72, n.mul(.65).add(n2.mul(.45))).mul(v.y.oneMinus().pow(1.5)).mul(.9).add(smoothstep(.05, 0, v.y).mul(.9)).add(rune.mul(.35))).mul(this.wall).mul(.8), 0);
    this.ring = new THREE.Mesh(new THREE.CylinderGeometry(RING + .35, RING + .35, 2.6, 96, 1, true).translate(0, 1.3, 0), m); this.ring.renderOrder = 5; this.ring.visible = false; this.ring.frustumCulled = false; g.scene.add(this.ring);
  }
  get meshes() { return [this.ring, ...this.floors]; }
  open(i) { const h = this.h = HEARTS[i]; this.i = i; this.k.value = 0; this.want = .3; this.shut = 1; this.c.value.set(h.c); this.floors.forEach((f, j) => f.visible = j === i); this.ring.position.set(h.x, 0, h.z); this.ring.visible = true; this.g.world.arena = { x: h.x, z: h.z, r: RING, blocks: this.blocks, hold: (o, r) => this.hold(o, r) }; }
  /** The fight is over, or lost. */
  close() { this.shut = 0; this.want = 0; this.blocks.length = 0; this.g.world.arena = null; }
  /** Nothing in the ring passes through a pillar of ice. */
  hold(o, r) { const A = this.g.world.arena; if (!A) return; for (const b of this.blocks) { const dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz) || .01, L = b.r + r; if (d < L) { o.x = b.x + dx / d * L; o.z = b.z + dz / d * L; } } const dx = o.x - A.x, dz = o.z - A.z, d = Math.hypot(dx, dz), L = A.r - r; if (d > L) { o.x = A.x + dx / d * L; o.z = A.z + dz / d * L; } }
  /** Every second stone of the ring goes with each phase. */
  shatter(phase) {
    const g = this.g, h = this.h, col = { autumn: 0x4a2f22, frost: 0xbfe6ff, storm: 0x747c98, astral: 0x6a5a98 }[h.id]; (h.stones || []).forEach((s, i) => { if (s.l.off || i % 2 !== phase % 2) return; g.after(.15 + i * .13, () => { if (s.l.off) return; s.l.off = true; s.c.alive = false; g.world.kit.redraw(s.n); g.fx.shards(s.l[0], .7, s.l[2], 26, col, { speed: 6, up: 9, size: .24, life: 2.6 }); g.fx.puff(s.l[0], .4, s.l[2], 1.2, 0x6a6070, 6, .8); g.fx.wave(s.l[0], s.l[2], 3, .5, h.c, .8); g.fx.embers(s.l[0], .8, s.l[2], 18, h.c, { speed: 6, up: 6 }); g.sound.play('crack', .05); g.rig.shake(.2); }); });
  }
  mend() { for (const h of HEARTS) for (const s of h.stones || []) if (s.l.off) { s.l.off = false; s.c.alive = true; this.g.world.kit.redraw(s.n); } }
  reset() { this.close(); this.wall.value = this.k.value = 0; this.meshes.forEach(m => m.visible = false); }
  update(dt) {
    if (this.i < 0) return; this.k.value = damp(this.k.value, this.want, this.want ? .8 : 1.1, dt); this.wall.value = damp(this.wall.value, this.shut, 3, dt); const on = this.shut || this.wall.value > .01 || this.k.value > .01; if (!on) { this.meshes.forEach(m => m.visible = false); this.i = -1; return; }
    if (this.shut && Math.random() < dt * 14) { const a = rand(TAU); this.g.fx.embers(this.h.x + Math.cos(a) * (RING + .3), rand(.1, 1), this.h.z + Math.sin(a) * (RING + .3), 1, this.h.c, { speed: .3, up: 1.8, g: -.4, life: 1.5, size: .035, drag: .4 }); }
  }
}
