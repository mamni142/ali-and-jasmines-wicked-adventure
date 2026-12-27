// The heart of the Haven: an eight-sided monument in three tiers, water falling from bowl to bowl, a sapphire star turning above it.
import * as THREE from 'three/webgpu';
import { Fn, attribute, varying, texture, positionWorld, vec2, vec3, vec4, float, smoothstep, mix, sin, cos, exp, fract, floor, abs, length, atan, dot, normalize, max } from 'three/tsl';
import { M, V, slab } from './props.js';
import { U, noiseTex, PREMULT, ridge, FOUNT } from '../engine/shaders.js';
import { surf } from './water.js';
import { rng, TAU, rand } from '../engine/util.js';
const { sin: sn, cos: cs, PI, tan, hypot } = Math, STONE = 0x767a92, PALE = 0x9a93a0, WARM = 0x8e7f74, GOLD = 0xd09a3a, SEG = PI / 4;
/** What the water does: main pool, middle bowl, chalice. y = surface, r = how far it reaches, n = falls landing in it, at = how far out they land. */
const POOL = [{ y: .6, r: 2.34, n: 6, at: 1.72 }, { y: 1.64, r: 1.06, n: 4, at: .86 }, { y: 2.68, r: .5, n: 0, at: 0 }];
/** Falls: from a lip, out and down onto the pool below. */
const FALLS = [{ n: 6, r0: 1.24, y0: 1.7, r1: 1.72, y1: .6, w: .5 }, { n: 4, r0: .64, y0: 2.74, r1: .86, y1: 1.64, w: .34 }];

/** Profile turned on eight sides, each face its own flat plane. */
function octa(P, turn = PI / 8) { const g = new THREE.LatheGeometry(P.map(p => new THREE.Vector2(...p)), 8, turn).toNonIndexed(); return g; }
export function defineFountain(kit) {
  kit.part('fount', B => {
    const R = rng(12), face = (k, fn) => { const a = k * SEG; fn((x, y, d, rx = 0, rz = 0) => M(sn(a) * d + cs(a) * x, y, cs(a) * d - sn(a) * x, 0, a, 0).multiply(M(0, 0, 0, rx, 0, rz)), a); }, side = d => 2 * d * tan(PI / 8), course = (d, y, h, t, n, o = {}) => { for (let k = 0; k < 8; k++) face(k, at => { const w = side(d) / n; for (let i = 0; i < n; i++) B.add(slab(w - .02, h, t, .045), at((i - (n - 1) / 2) * w, y, d - t / 2), o.c ?? [STONE, PALE, WARM][R() * 3 | 0], { disp: .016, moss: o.moss ?? .3, seed: k * 9 + i }); }); };
    course(3.12, .08, .17, .62, 4, { moss: .75 }); course(2.84, .24, .17, .42, 3, { moss: .5 }); // two steps
    course(2.66, .47, .34, .3, 3, { moss: .25 });
    for (let k = 0; k < 8; k++) face(k, at => { // the sunk frieze: dark stone, a gold line over and under, letters of the old script
      B.add(new THREE.BoxGeometry(side(2.6) - .06, .24, .05), at(0, .5, 2.665), 0x23243a, { disp: .004 }); for (const y of [.365, .635]) B.add(new THREE.BoxGeometry(side(2.62) - .04, .028, .07), at(0, y, 2.672), GOLD, { glow: .05 });
      for (let i = 0; i < 5; i++) { const x = (i - 2) * .34, c = (k + i) % 3 ? 0x58d8ff : 0xffc860, s = (a, b, l, t) => B.add(new THREE.BoxGeometry(.024, l, .02), at(x + a, .5 + b, 2.7, 0, t), c, { glow: 1.15 }), q = (k * 5 + i * 3) % 6; s(-.03, 0, .17, 0); if (q % 2) s(.02, .045, .11, .85); else s(.02, .05, .1, -.85); if (q > 1) s(.02, -.03, .1, q > 3 ? .8 : -.8); if (q === 5) s(.06, 0, .17, 0); }
    });
    course(2.76, .73, .15, .46, 3, { c: PALE, moss: .42 }); // the coping one could sit on
    B.add(octa([[2.53, .68], [2.53, .3]]), null, 0x3a4560, { flat: 1 }).add(new THREE.CylinderGeometry(2.55, 2.55, .04, 8, 1, false, PI / 8), M(0, .28, 0), 0x0d2a44, {});
    for (let k = 0; k < 8; k++) { const a = (k + .5) * SEG, d = 2.93; B.add(slab(.4, .92, .4, .06), M(sn(a) * d, .46, cs(a) * d, 0, a), STONE, { disp: .018, moss: .4, seed: k }).add(slab(.5, .12, .5, .04), M(sn(a) * d, .95, cs(a) * d, 0, a), PALE, { disp: .01, moss: .3 });
      if (k % 2) { B.add(octa([[.2, 0], [.15, .1], [.05, .18], [0, .2]]), M(sn(a) * d, 1.01, cs(a) * d, 0, a), PALE, { flat: 1, moss: .2 }); continue; }
      // every other corner carries a lantern: a turned shaft, a gold crown, a cut stone lit from inside
      const X = sn(a) * d, Z = cs(a) * d, blue = k % 4 === 0; B.add(octa([[.17, 0], [.19, .06], [.12, .13], [.1, .42], [.15, .5], [.2, .54], [.2, .6], [0, .6]]), M(X, 1.0, Z, 0, a), STONE, { flat: 1, moss: .16 }).add(new THREE.TorusGeometry(.19, .028, 8, 24).rotateX(PI / 2), M(X, 1.62, Z), GOLD, { glow: .08 });
      B.add(new THREE.OctahedronGeometry(.17), M(X, 1.92, Z, 0, a, 0, .85, 1.5, .85), blue ? 0x3fb8ff : 0xffb040, { flat: 1, paint: (x, y, z, nx, ny, nz, i, c) => { const q = .55 + .45 * (nx * -.6 + ny * .6 + nz * .5); return [c.r, c.g, c.b, .22 + q * q * .8]; } });
      for (let i = 0; i < 4; i++) { const b = a + i * PI / 2 + PI / 4; B.add(new THREE.TorusGeometry(.28, .016, 6, 14, 1.75), M(X, 1.9, Z, 0, -b, 0).multiply(M(-.08, 0, 0, 0, 0, -.875)), GOLD, { glow: .08 }); } B.add(new THREE.ConeGeometry(.075, .2, 8), M(X, 2.27, Z), GOLD, { glow: .08 }); }
    // the stem: a stepped foot standing in the water, fluted shaft, the middle bowl with a carved underside
    B.add(octa([[.98, .3], [.98, .62], [.86, .72], [.8, .86], [.56, .96], [.46, 1.06]]), null, STONE, { flat: 1, moss: .5 }); for (let k = 0; k < 8; k++) { const a = (k + .5) * SEG; B.add(slab(.15, .5, .17, .05), M(sn(a) * .5, 1.12, cs(a) * .5, 0, a).multiply(M(0, 0, 0, .16)), k % 2 ? PALE : WARM, { disp: .01, moss: .2, seed: k }); }
    const bowl = (y, r, h, c) => B.add(octa([[r * .34, -h], [r * .62, -h * .82], [r * .9, -h * .4], [r, -.1], [r + .05, -.06], [r + .05, .05], [r - .03, .08], [r - .1, .02], [r - .14, -.1], [r * .3, -.16]]), M(0, y, 0), c, { flat: 1, moss: .26 });
    bowl(1.6, 1.22, .42, PALE); for (let k = 0; k < 8; k++) face(k, at => { B.add(new THREE.BoxGeometry(side(1.24) - .05, .03, .03), at(0, 1.6, 1.18), GOLD, { glow: .06 }); B.add(new THREE.OctahedronGeometry(.045), at(0, 1.43, 1.12), k % 2 ? 0x58d8ff : 0xffc860, { glow: 1.1 }); });
    B.add(octa([[.5, 1.4], [.5, 1.68], [.4, 1.78], [.24, 1.9], [.18, 2.1], [.2, 2.26], [.3, 2.34]]), null, STONE, { flat: 1, moss: .3 }).add(new THREE.TorusGeometry(.2, .03, 8, 28).rotateX(PI / 2), M(0, 2.02, 0), GOLD, { glow: .08 }); bowl(2.64, .62, .34, PALE);
  }, { reach: 5 });
}
/** Where bowls sit in the middle of the pool the stone below must not show through: rings with a hole. */
const pool = (P, hole) => { const g = new THREE.RingGeometry(hole, P.r / cs(PI / 8), 8, 1, PI / 8).rotateX(-PI / 2).translate(0, P.y, 0), n = g.attributes.position.count, q = new Float32Array(n * 4); for (let i = 0; i < n; i++) q.set([P.n, P.at, P.r, hole], i * 4); g.setAttribute('q', new THREE.BufferAttribute(q, 4)); g.deleteAttribute('uv'); return g; };
function join(list) { const o = new THREE.BufferGeometry(), I = []; let base = 0; for (const g of list) { for (const i of g.index.array) I.push(i + base); base += g.attributes.position.count; } for (const k in list[0].attributes) { const s = list[0].attributes[k].itemSize; o.setAttribute(k, new THREE.Float32BufferAttribute(list.flatMap(g => [...g.attributes[k].array]), s)); } o.setIndex(I); return o; }

export class Fountain {
  constructor(group) {
    const T = U.time, root = new THREE.Group(); root.position.set(FOUNT.x, 0, FOUNT.z); group.add(root); this.acc = 0;
    { // The water: sapphire in the deep, teal where it shallows, a web of light on it, foam and rings where the falls land
      const m = new THREE.MeshBasicNodeMaterial(), q = varying(attribute('q', 'vec4')), p = varying(attribute('position', 'vec3')).xz;
      m.colorNode = Fn(() => {
        const S0 = surf(p.add(vec2(FOUNT.x, FOUNT.z))), main = smoothstep(2.3, 2.34, q.z), r = length(p).toVar(), k = r.div(q.z).toVar(), an = atan(p.x, p.y).toVar(), step1 = float(TAU).div(max(q.x, 1)), fold = fract(an.div(step1).add(.5)).sub(.5).mul(step1).toVar(), hit = length(vec2(sin(fold).mul(r), cos(fold).mul(r).sub(q.y))).toVar(), has = smoothstep(.5, 1, q.x).toVar(), id = floor(an.div(step1).add(.5)).toVar();
        const ring = sin(hit.mul(21).sub(T.mul(7)).add(id.mul(2.1))).mul(exp(hit.mul(-2.3))).mul(has).toVar(), lap = sin(r.mul(9).add(T.mul(1.7))).mul(.25).toVar(), bend = vec2(sin(an), cos(an)).mul(ring.mul(.03).add(lap.mul(.012))).add(S0.slope.mul(main).mul(.35));
        const swirl = an.add(k.oneMinus().mul(1.5)).add(T.mul(.16)).toVar(), sp = vec2(cos(swirl), sin(swirl)).mul(r.mul(.2)).add(bend).toVar(), w = p.add(bend.mul(5)).toVar();
        const c1 = texture(noiseTex, w.mul(.31).add(vec2(T.mul(.021), T.mul(.013)))).r, c2 = texture(noiseTex, w.mul(.37).sub(vec2(T.mul(.017), T.mul(-.024))).add(.4)).g, web = smoothstep(.085, 0, abs(c1.sub(c2))).pow(1.7).toVar(), web2 = smoothstep(.05, 0, abs(texture(noiseTex, w.mul(.62).add(T.mul(.02))).g.sub(c1))).toVar(), flow = texture(noiseTex, sp.mul(1.2)).r.toVar(), big = texture(noiseTex, sp.mul(.45).add(.2)).g;
        const c = mix(vec3(.0015, .03, .2), vec3(.004, .17, .46), smoothstep(.3, .7, big.mul(.6).add(flow.mul(.4)))).toVar(); c.assign(mix(c, vec3(.01, .4, .6), smoothstep(.6, 1.05, k).mul(.5).add(smoothstep(1.1, .2, hit).mul(has).mul(.4)).clamp(0, 1))); c.addAssign(vec3(.16, .75, .95).mul(web.mul(.55).add(web2.mul(.16))).mul(flow.mul(.9).add(.35)));
        const n = normalize(vec3(ring.mul(.5).add(c1.sub(c2).mul(1.6)).sub(S0.slope.x.mul(main).mul(3)), 1, lap.mul(.3).add(flow.sub(.5).mul(1.2)).sub(S0.slope.y.mul(main).mul(3)))), hv = normalize(normalize(vec3(-.62, 1, .42)).add(U.view)), gl = dot(n, hv).max(0).pow(70); c.addAssign(vec3(1.2, 1, .75).mul(gl).mul(.5)); c.addAssign(vec3(.4, .8, .95).mul(ring.max(0)).mul(.5));
        const bub = texture(noiseTex, p.mul(1.5).add(vec2(sin(T.mul(1.9).add(id)).mul(.03), T.mul(.05)))).b, bub2 = texture(noiseTex, p.mul(2.7).sub(vec2(T.mul(.06), 0))).r, foam = smoothstep(.44, .04, hit.add(bub.sub(.4).mul(.32))).mul(has), froth = smoothstep(.34, .6, bub2.add(foam.mul(.42))).mul(foam), crest = smoothstep(.05, 0, abs(fract(hit.mul(1.9).sub(T.mul(.55)).add(id.mul(.37))).sub(.5)).mul(hit.add(.4))).mul(smoothstep(1.05, .3, hit)).mul(smoothstep(.36, .6, bub2)).mul(has), rim = smoothstep(.94, 1.0, k.mul(cos(fract(an.div(SEG).add(.5)).sub(.5).mul(SEG))).add(lap.mul(.05)).add(bub2.sub(.5).mul(.06))), foot = smoothstep(.1, .0, r.sub(q.w).add(bub2.sub(.5).mul(.1))).mul(has);
        c.assign(mix(c, vec3(.78, .92, .98), froth.mul(.95).add(crest.mul(.4)).add(rim.mul(.42)).add(foot.mul(.3)).clamp(0, .96))); c.addAssign(vec3(.35, .7, .85).mul(S0.h.mul(main).mul(4).clamp(-.2, .8)).mul(c.add(.1)));
        { const i1 = texture(noiseTex, p.mul(.41)), i2 = texture(noiseTex, p.mul(1.3)), raw = S0.ice.mul(main).add(i1.r.sub(.5).mul(.6)).mul(smoothstep(0, .12, S0.ice)), there = smoothstep(.42, .5, raw).mul(smoothstep(.1, .5, hit.add(i2.r.mul(.3)))), crk = smoothstep(.02, .002, abs(i1.g.sub(.5))), sheet = mix(vec3(.12, .36, .52), vec3(.3, .56, .7), i2.g).add(vec3(.5, .65, .75).mul(crk)).add(vec3(.4, .5, .55).mul(smoothstep(.72, .5, raw))); c.assign(mix(c, sheet, there.mul(.92))); }
        return vec4(c.mul(.86).mul(U.flash.mul(.6).add(1)), 1);
      })();
      const w = new THREE.Mesh(join([pool(POOL[0], .9), pool(POOL[1], .44), pool(POOL[2], .001)]), m); root.add(w);
    }
    { // The falls: curved sheets, thin in the middle and roped at the edges, streaks running down faster as they drop
      const P = [], K = [], I = []; FALLS.forEach((f, fi) => { for (let k = 0; k < f.n; k++) { const a0 = k / f.n * TAU, base = P.length / 3, S = 16, N = 8; for (let j = 0; j <= S; j++) { const t = j / S, out = t < .12 ? t / .12 * .3 : .3 + (t - .12) / .88 * .7, r = f.r0 - .1 + (f.r1 - f.r0 + .1) * out, d = Math.max(0, (t - .08) / .92), y = f.y0 + .025 * sn(Math.min(1, t / .16) * PI) - (f.y0 - f.y1) * d ** 1.75; for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1, wd = f.w * (.5 + .1 * t), x = u * wd, bow = (1 - u * u) * .05 * t; const X = x, Z = r + bow; P.push(sn(a0) * Z + cs(a0) * X, y, cs(a0) * Z - sn(a0) * X); K.push(u, t, k * .37 + fi * .5, f.y0 - f.y1); } } for (let j = 0; j < S; j++) for (let i = 0; i < N; i++) { const q = base + j * (N + 1) + i; I.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); } } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 4)); g.setIndex(I);
      const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide }), k = varying(attribute('k', 'vec4')), pos = attribute('position', 'vec3'), ka = attribute('k', 'vec4'); m.positionNode = pos.add(vec3(pos.x, 0, pos.z).mul(sin(T.mul(5).add(ka.y.mul(9)).add(ka.z.mul(20)).add(ka.x.mul(2))).mul(ka.y).mul(.012)));
      m.colorNode = Fn(() => { const u = k.x, t = k.y, run = t.sqrt().mul(k.w).mul(.5).sub(T.mul(.62)).toVar(), s1 = texture(noiseTex, vec2(u.mul(.34).add(k.z), run.mul(.32))).r.toVar(), s2 = texture(noiseTex, vec2(u.mul(.85).add(k.z.mul(3)), run.mul(.55).add(.3))).g.toVar(), str = smoothstep(.42, .74, s1.mul(.55).add(s2.mul(.5))).toVar(), edge = smoothstep(1, .8, abs(u).add(s2.sub(.5).mul(.32)).add(t.mul(.06))).toVar(), rope = smoothstep(.55, .86, abs(u)).mul(.35), white = smoothstep(.62, 1, t.add(s1.sub(.5).mul(.5))).toVar(), lip = smoothstep(.14, .02, t), a = str.mul(.5).add(.24).add(rope).add(white.mul(.5)).add(lip.mul(.15)).clamp(0, .94).mul(edge).mul(smoothstep(0, .05, t)).toVar(), c = mix(mix(vec3(.02, .26, .52), vec3(.3, .75, .92), str), vec3(.86, .96, 1), white.mul(.8).add(rope.mul(.8)).add(str.mul(str).mul(.4)).clamp(0, 1)); return vec4(c.mul(a), a.mul(.86)); })();
      const f = new THREE.Mesh(g, m); f.renderOrder = 3; root.add(f);
    }
    { // Mist lying over the landings, a slow breath each
      const N = 16, P = [], K = [], I = []; for (let i = 0; i < N; i++) { const low = i < 10, a = low ? i / 10 * TAU : i / 6 * TAU, r = low ? 1.75 : .9; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(sn(a) * r, low ? .85 : 1.75, cs(a) * r); K.push(x, y, i * .619 % 1, low ? .72 : .4); } const b = i * 4; I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 4)); g.setIndex(I); const m = new THREE.MeshBasicNodeMaterial(PREMULT), k = attribute('k', 'vec4'), v = varying(k), life = fract(T.mul(.22).add(k.z)), l = varying(life), size = k.w.mul(life.mul(.7).add(.5)), R = U.view, sx = normalize(vec3(R.z, 0, R.x.negate())), sy = vec3(0, 1, 0);
      m.positionNode = attribute('position', 'vec3').add(vec3(0, life.mul(.55).mul(k.w), 0)).add(sx.mul(k.x).add(sy.mul(k.y).mul(.75)).mul(size)); const d = length(v.xy), n = texture(noiseTex, v.xy.mul(.17).add(v.z).add(vec2(0, T.mul(-.03)))).r, a = smoothstep(1, .1, d).mul(smoothstep(.3, .75, n)).mul(smoothstep(0, .25, l)).mul(smoothstep(1, .4, l)).mul(.3); m.colorNode = vec4(vec3(.5, .78, .92).mul(a), a.mul(.35)); const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 4; root.add(q);
    }
  }
  /** Drops thrown up where the falls land, light shed by the rings into the bowls. */
  update(dt, fx, px, pz) {
    if (!fx || hypot(px - FOUNT.x, pz - FOUNT.z) > 15) return; this.acc += Math.min(dt, .05) * 60; while (this.acc > 1) { this.acc--; const q = Math.random();
      if (q < .7) { const f = FALLS[q < .5 ? 0 : 1], a = (Math.random() * f.n | 0) / f.n * TAU + rand(-.13, .13); fx.embers(FOUNT.x + sn(a) * f.r1, f.y1 + .03, FOUNT.z + cs(a) * f.r1, 1, Math.random() < .5 ? 0xe8faff : 0x8fdcff, { dir: PI / 2 - a, cone: 1.5, speed: .75, up: rand(.9, 2), g: 6.5, life: .55, size: rand(.018, .034), drag: .2, e: 0, i: .9 }); }
      else if (q < .8) { const a = Math.random() * TAU, r = rand(.2, 1.15); fx.embers(FOUNT.x + sn(a) * r, FOUNT.y + rand(-.9, .3), FOUNT.z + cs(a) * r, 1, Math.random() < .5 ? 0xffd27a : 0x7fe6ff, { speed: .16, up: .1, g: .75, life: 2.1, size: rand(.02, .036), drag: .5, e: .2, i: 1.7 }); } }
  }
}
