// Fire that takes hold of the clearing: a map of when each patch of ground caught, read by grass, flowers and hedges; and banners eaten from the hem up.
import * as THREE from 'three/webgpu';
import { texture, uniform, uniformArray, smoothstep, step, vec2, vec3, float, abs, mix, Fn, If } from 'three/tsl';
import { S, U, nz } from '../engine/shaders.js';
import { rand, clamp, TAU } from '../engine/util.js';
import { biomeAt } from './worldMap.js';
const N = 128, SPAN = 52, NEVER = 1e6, data = new Float32Array(N * N).fill(NEVER), CELL = SPAN / N, LN = 816, lush = new Uint8Array(LN * LN); // the fire map repeats every 52 m, twice as far as one can see; what grows where is kept for the whole world
const cellOf = v => Math.floor(v / CELL), wrap = (i, j) => ((j + N / 2) % N + N) % N * N + ((i + N / 2) % N + N) % N, plot = (i, j) => (j + LN / 2) * LN + i + LN / 2, known = (i, j) => i >= -LN / 2 && j >= -LN / 2 && i < LN / 2 && j < LN / 2;
// What the shaders read: (when it caught, counted from a moving zero, times lit; lit), blended smoothly between cells so no square ever shows
const half = THREE.DataUtils.toHalfFloat, soft = new Uint16Array(N * N * 2), epoch = uniform(0), map = new THREE.DataTexture(soft, N, N, THREE.RGFormat, THREE.HalfFloatType); map.minFilter = map.magFilter = THREE.LinearFilter; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.generateMipmaps = false; map.needsUpdate = true;
const NB = N / 4, close = new Uint8Array(NB * NB * 4), around = new THREE.DataTexture(close, NB, NB); around.wrapS = around.wrapT = THREE.RepeatWrapping; around.minFilter = around.magFilter = THREE.NearestFilter; around.generateMipmaps = false; around.needsUpdate = true; const burning = uniform(0); // does anything burn at all, and in which squares of 1.6 m or next to them
const fresh = uniform(-NEVER), cloth = uniformArray([...Array(4)].map(() => new THREE.Vector4()), 'vec4'), AGAIN = 16;
/** The fire here: `age` in seconds since it caught, `raw` how deep inside the burnt patch this lies once two octaves of noise have warped and gnawed its edge, `m` the same as a clean 0..1. */
export const burnAt = xz => { const r = Fn(() => {
  const p = xz.toVar(), o = vec2(U.time.sub(epoch), 0).toVar(); If(burning.greaterThan(.5), () => { If(texture(around, p.div(SPAN).add(.5)).level(float(0)).r.greaterThan(0), () => { // far from any fire there is nothing to look up
    const a = nz(p.mul(.19)), b = nz(p.mul(.83).add(.37)), c = nz(p.mul(2.6)), s = texture(map, p.add(a.rg.sub(.5).mul(1.9)).add(b.rg.sub(.5).mul(.75)).div(SPAN).add(.5)).level(float(0)); o.assign(vec2(U.time.sub(s.r.div(s.g.max(.004)).add(epoch)).add(b.g.sub(.5).mul(.7)), s.g.add(b.r.sub(.5).mul(.9).add(c.g.sub(.5).mul(.45)).mul(.38)).mul(step(.03, s.g)))); }); }); return o; })(); return { age: r.x, raw: r.y, m: smoothstep(.32, .68, r.y) }; };
/** How much of the scar is still open: it eats its way out, and later closes from its ragged edge inwards. */
export const scar = (f, a = .1, b = .7, c = 11.5, d = 15.5) => smoothstep(.32, .68, f.raw.sub(smoothstep(a, b, f.age).mul(smoothstep(d, c, f.age)).oneMinus().mul(1.15)));
/** A thin live line along the ragged edge while it is hot. */
export const seam = f => f.m.mul(f.m.oneMinus()).mul(4).mul(smoothstep(.02, .25, f.age)).mul(smoothstep(4.2, .8, f.age));
export const snowy = (x, z) => biomeAt(x, z)[0] > .45;
/** Blades: a glow that runs from tip to root, then ash, then green again after twelve seconds. */
export const charred = q => smoothstep(.06, .46, q).mul(smoothstep(15.5, 12, q));
export const emberFront = (q, t) => smoothstep(.5, 0, abs(t.sub(q.mul(-1.7).add(1.05)))).mul(1.25).min(1).mul(smoothstep(0, .06, q)).mul(smoothstep(.85, .5, q));
export const EMBER = k => mix(vec3(1.7, .24, .012), vec3(2.3, 1.15, .32), smoothstep(.55, 1, k)).mul(k);
/** Hedges stay bare until the next night begins. */
export const hedgeBurn = q => smoothstep(.1, 2.1, q).mul(U.time.sub(q).lessThan(fresh).select(smoothstep(1.6, 0, U.time.sub(fresh)), 1));
export const clothBurn = i => cloth.element(i).x, clothHeat = i => cloth.element(i).y;
/** Trees that were bumped or blasted: where, when, how hard. */
export const jolts = uniformArray([...Array(4)].map(() => new THREE.Vector4(0, 0, -99, 0)), 'vec4');

/** Where frost has just gone by: x, z, reach, how white it still is. */
const chill = uniformArray([...Array(3)].map(() => new THREE.Vector4(0, 0, 1, 0)), 'vec4');
export const rimeAt = xz => { let o = float(0); for (let i = 0; i < 3; i++) { const q = chill.element(i), d = xz.sub(q.xy); o = o.max(smoothstep(1, .55, d.dot(d).div(q.z.mul(q.z))).mul(q.w)); } return o; };
export class Burn {
  constructor(banners) { this.banners = banners.map(([x, z, a]) => ({ x, z: z + .24, a, p: 0, on: false })); this.dirty = false; this.creep = []; this.hissT = 0; }
  static plant(x, z, kind = 1) { const i = cellOf(x), j = cellOf(z); if (known(i, j)) lush[plot(i, j)] |= kind; }
  /** Set a disc alight; the front runs outward at `speed`. */
  ignite(g, x, z, r, speed = 11, gen = 0) {
    if (g.world.water?.fire(g, x, z, r)) return 0; const T = g.t, c = CELL, lit = [], cold = snowy(x, z), i0 = cellOf(x - r), i1 = cellOf(x + r), j0 = cellOf(z - r), j1 = cellOf(z + r);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (!known(i, j)) continue; const k = wrap(i, j); let L = lush[plot(i, j)]; if (cold && !(L & 2) && snowy((i + .5) * c, (j + .5) * c)) L |= 4; if (!L || !(L & 2) && Math.max(Math.abs(i), Math.abs(j)) > N / 2 && lush[plot(((i + N / 2) % N + N) % N - N / 2, ((j + N / 2) % N + N) % N - N / 2)] & 2) continue; const X = (i + .5) * c, Z = (j + .5) * c, d = Math.hypot(X - x, Z - z); if (d > r * rand(.82, 1.05)) continue;
      const was = data[k]; if (was < NEVER && (T - was < AGAIN || (L & 2) && was > fresh.value)) continue; const w = d / speed + rand(.08); data[k] = T + w; lit.push([X, Z, w, L & 2]); this.dirty = true;
    }
    const fx = g.fx, low = g.fx.blaze.live.length < 90; if (!lit.length) { if (!this.fuel(x, z)) fx.embers(x + rand(-.3, .3) * r, .06, z + rand(-.3, .3) * r, 2, 0xff8a2a, { speed: 1.2, up: 1.4, g: 5, life: .5, size: .02 }); } // bare stone: a few sparks, nothing to burn
    if (cold && lit.length) { // snow: no soot, it sinks away into meltwater and goes up white
      for (let i = 0, n = Math.min(9, 2 + Math.ceil(lit.length * .16)); i < n; i++) { const [X, Z, w] = lit[Math.random() * lit.length | 0]; g.after(w + rand(.7), () => { this.cloud(g, X, .12, Z, rand(.32, .6)); if (i < 4) fx.embers(X, .08, Z, 2, 0xcdefff, { speed: .9, up: 1.8, g: 7, life: .5, size: .022, e: 0, i: .8 }); }); if (i < 5) g.after(w + rand(1.2, 5), () => fx.sprite(S.SMOKE, X, .2, Z, rand(.22, .4), rand(1.8, 2.8), 0xd5e6ee, { vy: rand(.5, .95), vx: rand(.1, .35), grow: .7, a: .26 })); } if (T - this.hissT > .35) { this.hissT = T; g.sound.hiss?.(4600, 2200, .9, .1, { q: .5, a: .01, to: 1400 }); }
    } else for (let i = 0, n = Math.min(16, Math.ceil(lit.length * .55)); i < n; i++) { const [X, Z, w, bush] = lit[Math.random() * lit.length | 0], px = X + rand(-.14, .14), pz = Z + rand(-.14, .14);
      if (low && bush) fx.blaze.add(px, pz, bush ? rand(.45, .75) : rand(.15, .27), bush ? rand(.28, .4) : rand(.15, .25), rand(.9, 1.7), { delay: w + rand(.15), y: rand(.1, .5) }); // low and wide, in among the blades
      g.after(w + .15, () => fx.embers(px, .12, pz, bush ? 1 : 3, Math.random() < .4 ? 0xffd070 : 0xff6a14, { speed: .5, up: 1.8, g: -.6, life: 1.1, size: .02, drag: .9 }));
      if (i < 6) g.after(w + rand(.5, 3), () => fx.sprite(S.SMOKE, px, .22, pz, rand(.13, .22), rand(1.6, 2.5), 0x5a5358, { vy: rand(.45, .8), vx: rand(.12, .4), grow: .4, a: .2 })); }
    for (const u of g.world.urns) if (u.crate && u.alive && !u.hot && Math.hypot(u.x - x, u.z - z) < r + .35) this.kindle(g, u);
    if (gen < 3 && !cold) for (let i = 0; i < (gen ? 1 : 3) && lit.length > 3; i++) { const l = lit[Math.random() * lit.length | 0], a = Math.atan2(l[1] - z, l[0] - x) + rand(-.6, .6); if (this.creep.length < 26) this.creep.push({ x: x + Math.cos(a) * (r + rand(.1, .5)), z: z + Math.sin(a) * (r + rand(.1, .5)), t: r / speed + rand(.55, .8), gen: gen + 1 }); } // it feels its way into what grows next to it
    for (const b of this.banners) if (!b.on && b.p === 0 && Math.hypot(b.x - x, b.z - z) < r + .55) { b.on = true; b.wet = false; g.sound.hiss?.(900, 2200, 1.8, .05, { q: .5, a: .2, to: 500 }); }
    return lit.length;
  }
  /** Is there anything here that burns? */
  fuel(x, z) { const i = cellOf(x), j = cellOf(z); return known(i, j) && lush[plot(i, j)] > 0; }
  /** A crate takes longer: flames lick over the lid, then it falls apart. */
  kindle(g, u) { u.hot = true; for (let i = 0; i < 12; i++) g.after(i * .13, () => { if (!u.alive || !u.hot) return; const a = rand(TAU), q = .3 * u.s; g.fx.blaze.add(u.x + Math.cos(a) * q, u.z + Math.sin(a) * q + .06, rand(.24, .42), rand(.16, .24), rand(.45, .75), { y: rand(.15, .6) }); g.fx.embers(u.x, .7, u.z, 1, 0xff9a30, { speed: .7, up: 2, g: -.4, life: 1, size: .022 }); if (i % 3 === 0) g.fx.sprite(S.SMOKE, u.x, .8, u.z, .3, 1.6, 0x3a3336, { vy: .9, vx: .2, grow: .6, a: .28 }); }); g.after(1.7, () => { if (u.alive && u.hot) g.breakUrns(u.x, u.z, .02); u.hot = false; }); }
  /** Frost on fire: flames die, embers turn to wet ash, and it all goes up as steam. */
  douse(g, x, z, r) {
    if (r > 1.2 && !snowy(x, z)) { const q = chill.array[this.ci = ((this.ci || 0) + 1) % 3]; q.set(x, z, r * 1.15, 1); }
    g.world.fires?.touch(g, x, z, r, 'frost');
    g.world.water?.frost(g, x, z, r); const T = g.t, c = CELL, a = cellOf, hot = []; for (let j = a(z - r); j <= a(z + r); j++) for (let i = a(x - r); i <= a(x + r); i++) { if (!known(i, j)) continue; const k = wrap(i, j), was = data[k], L = lush[plot(i, j)]; if (was >= NEVER) continue; const age = T - was, X = (i + .5) * c, Z = (j + .5) * c; if (age > 9 || (X - x) ** 2 + (Z - z) ** 2 > r * r) continue; if (!L) data[k] = Math.min(was, T - 12.5); else if (!(L & 2) && age < 5.5 || age < 0) data[k] = age < 0 ? NEVER : T - 5.5; this.dirty = true; if (age < 5) hot.push([X, Z]); }
    for (const u of g.world.urns) if (u.hot && Math.hypot(u.x - x, u.z - z) < r + .4) { u.hot = false; hot.push([u.x, u.z]); }
    this.creep = this.creep.filter(s => (s.x - x) ** 2 + (s.z - z) ** 2 > (r + .6) ** 2); let n = 0; for (const f of g.fx.blaze.live) if ((f.x - x) ** 2 + (f.z - z) ** 2 < r * r) { f.dur = Math.min(f.dur, f.t + .1); if (f.delay > 0) f.dead = true; n++; }
    for (const b of this.banners) if (b.on && !b.wet && b.p < .75 && Math.hypot(b.x - x, b.z - z) < r + .5) { b.wet = true; for (let i = 0; i < 5; i++) hot.push([b.x + rand(-.4, .4), b.z]); this.cloud(g, b.x, 2.2, b.z, .8); }
    if (!hot.length && n < 2) return; const m = Math.min(11, 2 + Math.ceil(hot.length * .3)); for (let i = 0; i < m; i++) { const p = hot.length ? hot[Math.random() * hot.length | 0] : [x + rand(-r, r) * .5, z + rand(-r, r) * .5]; g.after(rand(.18), () => this.cloud(g, p[0], .25, p[1], rand(.5, .85))); }
    if (T - this.hissT > .3) { this.hissT = T; g.sound.hiss?.(5200, 2600, .85, .16, { q: .5, a: .006, to: 1600 }); g.sound.hiss?.(900, 500, .7, .06, { q: .7, a: .05 }); }
  }
  cloud(g, x, y, z, s) { for (let i = 0; i < 2; i++) g.fx.sprite(S.SMOKE, x + rand(-.15, .15), y + rand(.2), z + rand(-.1, .1), s * rand(.6, 1), rand(1, 1.7), i ? 0xdfeef4 : 0xaec6d2, { vy: rand(1, 2), vx: rand(-.3, .5), grow: rand(.9, 1.5), a: rand(.34, .5) }); }
  /** A new night: whole banners, leafy hedges. */
  mend(T) { fresh.value = T; this.mendT = T + 2; for (const b of this.banners) b.on = b.wet = false; }
  /** Rewrite what the shaders see. The zero moves along, so half floats stay exact. */
  bake(T) { const e = epoch.value = T; let any = false; const W = j => (j + N) % N, gap = (i, j) => { let n = 0, s = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const t = data[W(j + b) * N + W(i + a)]; if (t < NEVER && T - t < 23) { n++; s += t; } } return n > 3 ? s / n : NEVER; }; for (let k = 0, q = 0; k < data.length; k++, q += 2) { let t = data[k]; if (t >= NEVER) { t = gap(k % N, k / N | 0); if (t >= NEVER) { soft[q] = soft[q + 1] = 0; continue; } soft[q] = half(t - e); soft[q + 1] = 15360; continue; } /* bare specks inside a burnt patch burn with it */ const a = T - t; if (a > 23 && !this.keep(k)) { data[k] = NEVER; soft[q] = soft[q + 1] = 0; continue; } any = true; soft[q] = half(Math.max(-60, t - e)); soft[q + 1] = 15360; } this.any = any; map.needsUpdate = true; close.fill(0); let some = 0; for (let k = 0; k < data.length; k++) if (soft[k * 2 + 1]) { some = 1; const I = (k % N) >> 2, J = (k / N | 0) >> 2; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) close[((J + b + NB) % NB * NB + (I + a + NB) % NB) * 4] = 255; } burning.value = some; around.needsUpdate = true; }
  /** Hedges stay bare, and so must the cells their edge blends with. */
  keep(k) { if (!this.stay) { this.stay = new Uint8Array(N * N); for (let j = -LN / 2 + 1; j < LN / 2 - 1; j++) for (let i = -LN / 2 + 1; i < LN / 2 - 1; i++) if (lush[plot(i, j)] & 2) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) this.stay[wrap(i + a, j + b)] = 1; } return this.stay[k]; }
  reset(T) { data.fill(NEVER); this.creep.length = 0; this.dirty = true; fresh.value = T; for (const b of this.banners) { b.on = b.wet = false; b.p = 0; } }
  update(g, dt) {
    for (const q of chill.array) if (q.w > 0) q.w = Math.max(0, q.w - dt / 6);
    for (let i = this.creep.length - 1; i >= 0; i--) { const s = this.creep[i]; if ((s.t -= dt) <= 0) { this.creep.splice(i, 1); this.ignite(g, s.x, s.z, .85, 1.6, s.gen); } }
    if (this.mendT && g.t > this.mendT) { this.mendT = 0; for (let k = 0; k < data.length; k++) if (data[k] < fresh.value) data[k] = NEVER; this.dirty = true; } if (this.any && g.t - epoch.value > 26) this.dirty = true;
    if (this.dirty) { this.bake(g.t); this.dirty = false; }
    this.banners.forEach((b, i) => {
      if (b.on && !b.wet && b.p < .76) { b.p = Math.min(.76, b.p + dt / 3.6); const y = 3 - 2.15 * (1 - b.p), c = Math.cos(b.a), s = Math.sin(b.a);
        if (Math.random() < dt * 15) { const u = rand(-.48, .48); g.fx.blaze.add(b.x + u * c, b.z - u * s + .06, rand(.5, .95), rand(.13, .22), rand(.32, .55), { y: y - .16 }); }
        if (Math.random() < dt * 26) { const u = rand(-.5, .5); g.fx.embers(b.x + u * c, y, b.z - u * s + .1, 1, Math.random() < .5 ? 0xffb040 : 0xff5a10, { speed: .6, up: 1.8, g: -.5, life: 1.3, size: .024, drag: .8 }); }
        if (Math.random() < dt * 11) { const u = rand(-.5, .5); g.fx.embers(b.x + u * c, y - .1, b.z - u * s + .15, 1, 0xff5a14, { speed: .5, up: .3, g: 1.1, e: .1, life: 2.2, size: .03, drag: 1.8, i: 1.6 }); }
        if (Math.random() < dt * 14) { const u = rand(-.5, .5); g.fx.sprite(S.SMOKE, b.x + u * c, y, b.z - u * s + .1, rand(.035, .07), rand(1.2, 2), 0x15100f, { vy: rand(-.9, -.35), vx: rand(-.1, .5), a: .85 }); } // flakes of ash
      } else if (!b.on && b.p > 0) b.p = Math.max(0, b.p - dt / 1.1);
      b.heat = (b.heat || 0) + ((b.on && !b.wet && b.p < .76 ? 1 : 0) - (b.heat || 0)) * (1 - Math.exp(-5 * dt)); cloth.array[i].x = b.p; cloth.array[i].y = b.heat;
    });
  }
}
