// CPU side of the effect system: fixed-size pools feeding a handful of instanced draw calls.
import { grade } from './grade.js';
import * as THREE from 'three/webgpu';
import { PYRE, groundMaterial, spriteMaterial, emberMaterial, shardMaterial, ribbonMaterial, crystalMaterial, meteorMaterial, lanceGeometry, lanceMaterial, U, G, S } from './shaders.js';
import { Blaze, Burst } from './flames.js';
import { Bolts } from './bolts.js';
import { Cleaves } from './cleave.js';
import { Relicry } from './relicry.js';
import { Summons } from './summons.js';
import { Fireballs } from './fireball.js';
import { Forms, F } from './forms.js';
import { Telegraphs } from './telegraph.js';
import { TAU, rand, clamp, noise3, keep } from './util.js';
const BLACK = [0, 0, 0], alive = q => !q.dead, ease = q => { q = clamp(q); return q * q * (3 - 2 * q); }, bend = (B, L, f, k) => { const j = Math.floor(f), t = f - j, A = B[Math.max(0, j - 1)][k], b = B[Math.min(j, L - 1)][k], c = B[Math.min(j + 1, L - 1)][k], d = B[Math.min(j + 2, L - 1)][k]; return b + .5 * t * (c - A + t * (2 * A - 5 * b + 4 * c - d + t * (3 * (b - c) + d - A))); };
export { G, S, F };

export function instanced(base, count, stride = 16) {
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index;
  for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
  const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(count * stride), stride, 1); buf.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < stride / 4; i++) g.setAttribute('i' + i, new THREE.InterleavedBufferAttribute(buf, 4, i * 4));
  g.instanceCount = count; return { g, buf, a: buf.array };
}
const col = new THREE.Color(), rgb = (c, k = 1) => { if (Array.isArray(c)) return [c[0] * k, c[1] * k, c[2] * k]; col.set(c); return [col.r * k, col.g * k, col.b * k]; };

/** Neighbouring rows travel to the graphics card as one parcel. */
const span = (b, s) => { const R = b.updateRanges, q = R[R.length - 1]; if (q && q.start + q.count === s) q.count += 16; else b.addUpdateRange(s, 16); };
/** How far a mark of each kind has spread at the moment t of its life; the same curves as in groundMaterial. */
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, back = t => 1 - .3 * ss(.6, 1, t), MERGE = { [G.FIRE]: back, [G.FROST]: t => (1 - (1 - t) ** 14) * back(t), [G.MELT]: t => ss(0, .06, t) * back(t), [G.BLOOD]: t => .55 + .45 * ss(0, .03, t) };
export class VFX {
  constructor(scene) {
    this.NG = 210; this.NS = 260; this.NE = 3200; this.ND = 760; this.items = []; this.sprites = []; this.lights = [];
    const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), quad = new THREE.PlaneGeometry(2, 2);
    const add = (d, mat, order) => { const m = new THREE.Mesh(d.g, mat); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; };
    this.ground = instanced(flat, this.NG, 28); this.gm = add(this.ground, groundMaterial(), 2); this.tele = new Telegraphs(scene, instanced);
    this.spr = instanced(quad, this.NS); this.sm = add(this.spr, spriteMaterial(), 6);
    this.emb = instanced(quad, this.NE); add(this.emb, emberMaterial(), 5);
    const sg = new THREE.IcosahedronGeometry(1, 0); sg.scale(1, .55, .7); this.shd = instanced(sg, this.ND); const sh = add(this.shd, shardMaterial(), 0); sh.receiveShadow = true;
    for (const b of [this.emb, this.shd]) for (let i = 0; i < b.a.length; i += 16) { b.a[i + 3] = -99; b.a[i + 7] = 1; }
    this.ei = this.di = 0;
    // Solid crystals and meteors are real lit geometry
    const cg = (() => { const P = [], ring = (r, y, o = 0) => [...Array(6)].map((_, i) => { const a = (i + o) / 6 * TAU, k = r * (i % 2 ? 1 : .8); return [Math.cos(a) * k, y, Math.sin(a) * k]; }), A = ring(.72, -.12), B = ring(1, .3), C = ring(.8, .7), T = [.12, 1, -.06], tri = (...v) => v.forEach(q => P.push(...q)); for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; tri(A[i], B[i], A[j]); tri(A[j], B[i], B[j]); tri(B[i], C[i], B[j]); tri(B[j], C[i], C[j]); tri(C[i], T, C[j]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g; })();
    this.NC = 420; this.cry = instanced(cg, this.NC); this.ci = 0; for (let i = 0; i < this.cry.a.length; i += 16) { this.cry.a[i + 5] = 1; this.cry.a[i + 12] = -99; this.cry.a[i + 13] = .1; } const cm = add(this.cry, crystalMaterial(), 0); cm.castShadow = cm.receiveShadow = true;
    const mg = new THREE.IcosahedronGeometry(1, 3), mp = mg.attributes.position; for (let i = 0; i < mp.count; i++) { const x = mp.getX(i), y = mp.getY(i), z = mp.getZ(i), k = 1 + noise3(x * 1.6, y * 1.6, z * 1.6) * .3 + noise3(x * 4, y * 4, z * 4) * .1; mp.setXYZ(i, x * k, y * k, z * k); }
    for (let c = 0; c < 17; c++) { const u = 1 - 2 * (c + .5) / 17, a = c * 2.4 + 1, r = Math.sqrt(1 - u * u), N = [r * Math.cos(a), u, r * Math.sin(a)], D = .68 + .2 * ((c * 7) % 5) / 4; for (let i = 0; i < mp.count; i++) { const o = mp.getX(i) * N[0] + mp.getY(i) * N[1] + mp.getZ(i) * N[2] - D; if (o > 0) mp.setXYZ(i, mp.getX(i) - N[0] * o * .92, mp.getY(i) - N[1] * o * .92, mp.getZ(i) - N[2] * o * .92); } } // broken faces, like rock torn from a mountain
    mg.computeVertexNormals(); this.met = instanced(mg, 20); this.meteors = []; this.mm = add(this.met, meteorMaterial(), 0); this.mm.castShadow = true;
    this.lnc = instanced(lanceGeometry(), 40, 8); this.lances = []; this.lm = add(this.lnc, lanceMaterial(), 0); this.lm.castShadow = true; this.lm.visible = false;
    // Ribbons
    const NR = this.NR = 30, NP = this.NP = 72, NH = this.NH = 18, V = NR * NP * 2, rg = new THREE.BufferGeometry(), idx = [];
    for (let r = 0; r < NR; r++) for (let i = 0; i < NP - 1; i++) { const o = (r * NP + i) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    this.rp = new THREE.BufferAttribute(new Float32Array(V * 3), 3).setUsage(THREE.DynamicDrawUsage); this.rc = new THREE.BufferAttribute(new Float32Array(V * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const ed = new Float32Array(V).map((_, i) => i % 2 ? 1 : -1); rg.setIndex(idx); rg.setAttribute('position', this.rp); rg.setAttribute('tint', this.rc); rg.setAttribute('edge', new THREE.BufferAttribute(ed, 1)); this.rw = new THREE.BufferAttribute(new Float32Array(V).fill(1), 1).setUsage(THREE.DynamicDrawUsage); rg.setAttribute('wid', this.rw);
    const rm = new THREE.Mesh(rg, ribbonMaterial()); rm.frustumCulled = false; rm.renderOrder = 4; scene.add(rm);
    this.ribbons = [...Array(NR)].map((_, i) => ({ i, on: false, pts: [], w: .2, c: [1, 1, 1], src: null, dead: 0 }));
    for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xffffff, 0, 11, 1.7); scene.add(l); this.lights.push({ l, t: 0, d: 1, i: 0 }); }
    this.waves = []; this.forms = new Forms(scene, instanced); this.blaze = new Blaze(scene); this.bursts = new Burst(scene); this.bolts = new Bolts(scene); this.balls = new Fireballs(scene); this.summon = new Summons(scene, instanced); this.cleave = new Cleaves(scene); this.relicry = new Relicry(scene);
  }
  form(type, x, y, z, size, dur, color, o) { this.forms.add(type, x, y, z, size, dur, rgb(color, o?.k), o); }
  /** Timed ground decal. Returns the live object so callers can move or end it. */
  decal(type, x, z, size, dur, color, o = {}) {
    if (type > 0 && type < 4 || type === G.RING) return this.tele.add(type, x, z, size, dur, color, o);
    if (this.deep && (type === G.FIRE || type === G.VOLT) && this.deep(x, z) > .35) { if (type === G.FIRE) { type = G.MELT; dur *= 1.7; size *= 1.15; this.thaw(x, z, size); } else this.decal(G.GLASS, x, z, size * .75, 5, color, { y: .02, rot: Math.random() * TAU }); } /* deep snow answers in its own way */
    const it = { type, x, z, sx: size, sz: o.sz ?? size, dur, t: 0, rot: 0, seed: Math.random(), c: rgb(color), a: 1, p: 0, y: .03 + Math.random() * .012, loop: false, lies: o.y === undefined || o.y >= 0 && o.y < .1, ...o };
    if (this.items.length < this.NG - 30) this.items.push(it); return it;
  }
  sprite(type, x, y, z, size, dur, color, o = {}) {
    const it = { type, x, y, z, ax: size, ay: 0, az: 0, w: size, dur, t: 0, seed: Math.random(), a: 1, i: 1, p: 0, vx: 0, vy: 0, vz: 0, grow: 0, c: rgb(color), ...o };
    if (this.sprites.length < this.NS) this.sprites.push(it); return it;
  }
  bolt(a, b, color, w = .7, dur = .22, p = 0) {
    return this.sprite(S.BOLT, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, 1, dur, color, { ax: (b.x - a.x) / 2, ay: (b.y - a.y) / 2, az: (b.z - a.z) / 2, w, i: 1.5, p });
  }
  /** Light needs something dark to stand against: a breath of soot over pale stone, gone as softly as it came. */
  shade(x, z, r, dur, a = .8, y) { return this.decal(G.SHADOW, x, z, r, dur, 0x000000, { a, y: y ?? .012 }); }
  wave(x, z, size, dur, color, push = 1, o) { this.decal(G.WAVE, x, z, size, dur, color, o); if (push) this.waves.push({ x, z, r: size, t: 0, d: dur, s: push }); if (this.waves.length > 3) this.waves.shift(); }
  /** One solid ice crystal; growth, idle and collapse run on the GPU from its birth time. */
  crystal(x, z, h, w, dur, color, lx = 0, lz = 0, delay = 0, { clear = .12, melt = .16 } = {}) { const i = this.ci = (this.ci + 1) % this.NC, c = rgb(color); this.cry.a.set([x, -.05, z, h, lx, 1, lz, w, c[0], c[1], c[2], melt, U.time.value + delay, dur, Math.random(), clear], i * 16); span(this.cry.buf, i * 16); this.cry.dirty = true; return { i, born: this.cry.a[i * 16 + 12] }; }
  /** Remove a crystal early, unless its slot has already been reused. */
  melt({ i, born }) { if (this.cry.a[i * 16 + 12] !== born) return; this.cry.a[i * 16 + 13] = .001; this.cry.buf.addUpdateRange(i * 16, 16); this.cry.dirty = true; }
  /** A main spire with leaning satellites reads as one grown formation. */
  cluster(x, z, h, dur, color, dx = 0, dz = 0, n = 5) { this.crystal(x, z, h, h * .2, dur, color, dx * .35 + rand(-.1, .1), dz * .35 + rand(-.08, .08)); for (let i = 0; i < n; i++) { const a = i / n * TAU + rand(.6), k = rand(.28, .68), r = h * rand(.14, .27); this.crystal(x + Math.cos(a) * r, z + Math.sin(a) * r * .8, h * k, h * k * rand(.19, .27), dur - rand(.02, .3), color, Math.cos(a) * rand(.35, .8) + dx * .3, Math.sin(a) * rand(.25, .6) + dz * .3, rand(.02, .09)); } }
  boom(x, y, z, size, dur, color, o = {}) { return this.sprite(S.BOOM, x, y, z, size, dur, color, { grow: .25, vy: .7, ...o }); }
  mist(x, z, r, n, color) { for (let i = 0; i < n; i++) { const a = rand(TAU), q = r * Math.sqrt(rand(1)); this.sprite(S.SMOKE, x + Math.cos(a) * q, rand(.2, .5), z + Math.sin(a) * q, rand(1, 1.9), rand(1.1, 2.2), color, { vx: Math.cos(a) * rand(.2, .9), vz: Math.sin(a) * rand(.1, .5), vy: .15, grow: .7, a: rand(.16, .32) }); } }
  puff(x, y, z, size, color, n = 3, spread = .5) { for (let i = 0; i < n; i++) this.sprite(S.SMOKE, x + rand(-spread, spread), y + rand(.3), z + rand(-spread, spread) * .6, size * rand(.7, 1.2), rand(.45, .9), color, { vy: rand(.4, 1.1), vx: rand(-.6, .6), grow: .8, a: .38 }); }
  _emit(b, i, x, y, z, vx, vy, vz, life, c, size, g, e, drag, w) { b.a.set([x, y, z, U.time.value, vx, vy, vz, life, c[0], c[1], c[2], size, g, e, drag, w], i * 16); span(b.buf, i * 16); b.dirty = true; }
  embers(x, y, z, n, color, o = {}) {
    const { speed = 6, up = 4, life = .8, size = .06, g = 14, e = .45, drag = 1.6, dir = null, cone = .5, i = 2, kind = 0 } = o, c = rgb(color, i); if (!o.all) n = grade.some(n); // kind 0 a glowing streak, 1 a snowflake, 2 a star, 3 a flake of ash
    for (let k = 0; k < n; k++) { const a = dir === null ? rand(TAU) : dir + rand(-cone, cone), s = speed * rand(.3, 1); this._emit(this.emb, this.ei = (this.ei + 1) % this.NE, x, y, z, Math.cos(a) * s, up * rand(.1, 1), Math.sin(a) * s, life * rand(.5, 1.2), c, size * rand(.6, 1.4), g, e, drag, kind); }
  }
  shards(x, y, z, n, color, o = {}) {
    const { speed = 4, up = 6, life = 2, size = .13, glow = 0, dir = null, cone = .5 } = o, c = rgb(color);
    for (let k = 0; k < n; k++) { const a = dir === null ? rand(TAU) : dir + rand(-cone, cone), s = speed * rand(.3, 1), v = rand(.75, 1.2); this._emit(this.shd, this.di = (this.di + 1) % this.ND, x, y + rand(.4), z, Math.cos(a) * s, up * rand(.3, 1), Math.sin(a) * s, life * rand(.6, 1.2), c.map(q => q * v), size * rand(.5, 1.5), 20, .38, 1.9, glow); }
  }
  /** src: object with x,y,z. The ribbon follows until release() and then tapers away. */
  ribbon(src, color, w = .22, kind = 0) { const r = this.ribbons.find(r => !r.on); if (!r) return null; Object.assign(r, { arc: 0, kind, on: true, src, w, c: rgb(color, 1.5), pts: [{ x: src.x, y: src.y, z: src.z }], dead: 0, acc: 0 }); return r; }
  /** A trail whose points are laid by the caller (several per frame, along a true arc); each point lives `life` seconds. */
  arc(color, w, life = .17) { const r = this.ribbon({ x: 0, y: 0, z: 0 }, color, w); if (r) { r.arc = life; r.pts = []; } return r; }
  release(r) { if (r) r.src = null; }
  light(x, y, z, color, i = 40, d = .35) { let s = this.lights[0]; for (const l of this.lights) if (l.i * (1 - l.t / l.d) < s.i * (1 - s.t / s.d)) s = l; s.l.color.set(Array.isArray(color) ? new THREE.Color(...color) : color); s.l.position.set(x, y, z); s.t = 0; s.d = d; s.i = i > 14 ? 14 + (i - 14) * .45 : i; /* bright enough to see by, never so bright that pale stone drowns the spell */ }

  /** The three marks of the same kind that lie most into this one: the shader grows them together. */
  touching(it, g, o) {
    const T = it.type, Q = this.items; let m = 0; const best = this.best ||= [[0, null], [0, null], [0, null]]; for (const b of best) b[0] = 0;
    for (const q of Q) { if (q === it || q.type !== T || q.t >= q.dur) continue; const d = Math.hypot(q.x - it.x, q.z - it.z), k = (q.sx + it.sx) * .95 + .2 - d; if (k <= 0) continue; let w = best[0]; for (const b of best) if (b[0] < w[0]) w = b; if (k > w[0]) { w[0] = k; w[1] = q; } }
    for (const [k, q] of best) if (k > 0) { const t = q.t / q.dur, i = o + m++ * 4, a = T === G.BLOOD ? .3 * q.sx : 0; g[i] = q.x - Math.cos(q.rot) * a; g[i + 1] = q.z - Math.sin(q.rot) * a; g[i + 2] = q.sx * MERGE[T](t); }
  }
  update(dt, shadows) {
    // Ground: contact shadows first, then decals
    let n = 0; const g = this.ground.a;
    const put = (x, z, sx, sz, rot, type, t, seed, c, a, p, y, lies) => { if (n >= this.NG) return; if (lies && this.ground2) y += this.ground2(x, z); const o = n++ * 28; g.fill(0, o + 16, o + 28); g[o] = x; g[o + 1] = z; g[o + 2] = sx; g[o + 3] = sz; g[o + 4] = rot; g[o + 5] = type; g[o + 6] = t; g[o + 7] = seed; g[o + 8] = c[0]; g[o + 9] = c[1]; g[o + 10] = c[2]; g[o + 11] = a; g[o + 12] = p; g[o + 13] = y; };
    for (const s of shadows) put(s.x, s.z, s.r, s.r * .72, 0, G.SHADOW, 0, 0, BLACK, s.a ?? 1, 0, .022, true);
    for (let i = this.items.length - 1; i >= 0; i--) { const it = this.items[i]; it.t += dt; if (it.t >= it.dur && it.loop) it.t = it.dur * .4; if (it.t >= it.dur || it.dead) { this.items.splice(i, 1); continue; } put(it.x, it.z, it.sx, it.sz, it.rot, it.type, it.t / it.dur, it.seed, it.c, it.a, it.p, it.y, it.lies); if (MERGE[it.type] && n) this.touching(it, g, (n - 1) * 28 + 16); }
    this.ground.g.instanceCount = n; this.ground.buf.needsUpdate = true; this.tele.update(dt);
    const s = this.spr.a; n = 0;
    for (let i = this.sprites.length - 1; i >= 0; i--) {
      const q = this.sprites[i]; q.t += dt; if (q.dead || q.t >= q.dur) { this.sprites.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const t = q.t / q.dur, k = 1 + q.grow * t, o = n++ * 16;
      s[o] = q.x; s[o + 1] = q.y; s[o + 2] = q.z; s[o + 3] = q.w * k; s[o + 4] = q.ax * k; s[o + 5] = q.ay * k; s[o + 6] = q.az * k; s[o + 7] = q.type; s[o + 8] = t; s[o + 9] = q.seed; s[o + 10] = q.a; s[o + 11] = q.p; s[o + 12] = q.c[0]; s[o + 13] = q.c[1]; s[o + 14] = q.c[2]; s[o + 15] = q.i;
    }
    this.spr.g.instanceCount = n; this.sm.visible = n > 0; this.spr.buf.needsUpdate = true;
    for (const b of [this.emb, this.shd, this.cry]) if (b.dirty) { b.buf.needsUpdate = true; b.dirty = false; }
    this._ribbons(dt); const M = this.met.a; n = 0; keep(this.meteors, alive); for (const q of this.meteors) if (n < 20) { const o = n++ * 16; M[o] = q.x; M[o + 1] = q.y; M[o + 2] = q.z; M[o + 3] = q.s; M[o + 4] = q.spin += dt * (q.dim ? 3 : 7); M[o + 5] = q.dim || 0; } this.met.g.instanceCount = n; this.mm.visible = n > 0; this.met.buf.needsUpdate = true;
    n = 0; keep(this.lances, alive); for (const q of this.lances) if (n < 40) { const o = n++ * 8, A = this.lnc.a; A[o] = q.x; A[o + 1] = q.y; A[o + 2] = q.z; A[o + 3] = q.s; A[o + 4] = q.yaw; A[o + 5] = q.spin += dt * 5.5; A[o + 6] = q.seed; A[o + 7] = 0; } this.lnc.g.instanceCount = n; this.lm.visible = n > 0; if (n) this.lnc.buf.needsUpdate = true;
    this.forms.update(dt); this.blaze.update(dt); if (PYRE.value) for (const f of this.blaze.live) if (f.delay <= 0 && !f.pale && Math.random() < dt * 2.6 * Math.min(2, f.h)) this.embers(f.x + (Math.random() - .5) * f.r, f.y + f.h * (.4 + Math.random() * .6), f.z, 1, Math.random() < .35 ? 0xffd078 : 0xff6e1c, { speed: .6, up: 1.9, g: -.7, life: .7 + Math.random() * .7, size: .012 + Math.random() * .014, drag: .8 }); /* the tips tear loose and go up as sparks */ this.bursts.update(dt); this.bolts.update(dt); this.balls.update(dt); this.summon.update(dt); this.cleave.update(dt); this.relicry.update(dt);
    for (const l of this.lights) { l.t = Math.min(l.d, l.t + dt); const to = Math.min(60, l.i * (1 - l.t / l.d) ** 1.6) * (1.1 - U.bright.value * .5); l.now = to > (l.now || 0) ? to : (l.now || 0) + (to - l.now) * (1 - Math.exp(-10 * dt)); l.l.intensity = l.now < .05 ? 0 : l.now; } /* never more than these two, neither casts a shadow, and both die away softly */
    { // a light nobody is using rides along with the nearest spell in flight
      const q = this.travel, l = this.lights.find(l => l.t >= l.d); this.travelK = q && l ? Math.min(1, (this.travelK || 0) + dt * 9) : 0; if (q && l) { Array.isArray(q.c) ? l.l.color.setRGB(...q.c) : l.l.color.set(q.c); const m = Math.max(l.l.color.r, l.l.color.g, l.l.color.b, .01); l.l.color.multiplyScalar(1 / m); l.l.position.set(q.x, q.y + .25, q.z); l.l.intensity = l.now = 24 * (1.1 - U.bright.value * .5) * this.travelK * (q.flick ? .86 + .14 * Math.sin(U.time.value * 41) + .1 * Math.sin(U.time.value * 67) : 1); } }
    { let b = this.lights[0]; for (const l of this.lights) if (l.l.intensity > b.l.intensity) b = l; const p = b.l.position; U.spark.value.set(p.x, p.y, p.z, 7); U.sparkC.value.copy(b.l.color).multiplyScalar(Math.min(1.6, b.l.intensity / 45)); }
    for (let i = this.waves.length - 1; i >= 0; i--) if ((this.waves[i].t += dt) > this.waves[i].d) this.waves.splice(i, 1);
  }
  _ribbons(dt) {
    const P = this.rp.array, C = this.rc.array, NP = this.NP, V = U.view.value; let any = false, lo = 1e9, hi = 0; const use = b => { any = true; lo = Math.min(lo, b); hi = Math.max(hi, b + NP * 2); };
    for (const r of this.ribbons) {
      const base = r.i * NP * 2;
      if (!r.on) { if (!r.clean) { P.fill(0, base * 3, (base + NP * 2) * 3); C.fill(0, base * 4, (base + NP * 2) * 4); r.clean = true; use(base); } continue; }
      r.clean = false; use(base); r.acc += dt;
      if (r.arc) { for (const p of r.pts) p.t = (p.t || 0) + dt; while (r.pts.length && r.pts[r.pts.length - 1].t > r.arc) r.pts.pop(); if (r.pts.length < 3) { P.fill(0, base * 3, (base + NP * 2) * 3); if (!r.src) r.on = false; continue; } }
      else if (r.src) { const h = r.pts[0] ||= { x: 0, y: 0, z: 0 }; h.x = r.src.x; h.y = r.src.y; h.z = r.src.z; if (r.acc > .012 && dt > 0) { r.acc = 0; const o = r.pts.length >= this.NH ? r.pts.pop() : { x: 0, y: 0, z: 0 }; o.x = h.x; o.y = h.y; o.z = h.z; r.pts.unshift(o); } /* the oldest sample becomes the newest */ }
      else { r.dead += dt; if (r.acc > .012) { r.acc = 0; r.pts.pop(); } if (r.pts.length < 2) { r.on = false; continue; } }
      const L = r.pts.length, B = r.pts, pt = this.pt ||= [...Array(NP)].map(() => ({ x: 0, y: 0, z: 0 })); for (let i = 0; i < NP; i++) { const f = i / (NP - 1) * (L - 1), o = pt[i]; o.x = bend(B, L, f, 'x'); o.y = bend(B, L, f, 'y'); o.z = bend(B, L, f, 'z'); } // smooth curve through the samples
      for (let i = 0; i < NP; i++) {
        const p = pt[i], q = pt[Math.min(i + 1, NP - 1)], o = pt[Math.max(i - 1, 0)], dx = o.x - q.x, dy = o.y - q.y, dz = o.z - q.z;
        let sx = V.y * dz - V.z * dy, sy = V.z * dx - V.x * dz, sz = V.x * dy - V.y * dx; const l = Math.hypot(sx, sy, sz) || 1, k = 1 - i / (NP - 1), w = r.w * (r.arc ? ease((1 - k) / .3) * ease(k / .75) : r.kind === 4 ? k : Math.sqrt(k) * Math.min(1, .15 + i * .07)) / l, wd = Math.max(.001, w * l / r.w); sx *= w; sy *= w; sz *= w;
        for (let e = 0; e < 2; e++) { const v = base + i * 2 + e, m = e ? 1 : -1; P[v * 3] = p.x + sx * m; P[v * 3 + 1] = p.y + sy * m; P[v * 3 + 2] = p.z + sz * m; C[v * 4] = r.c[0]; C[v * 4 + 1] = r.c[1]; C[v * 4 + 2] = r.c[2]; C[v * 4 + 3] = k + r.kind; this.rw.array[v] = wd; }
      }
    }
    if (any) { for (const [q, n] of [[this.rp, 3], [this.rc, 4], [this.rw, 1]]) { q.addUpdateRange(lo * n, (hi - lo) * n); q.needsUpdate = true; } }
  }
  clear() { this.tele.clear(); this.cleave.clear(); this.relicry.clear(); this.summon.clear(); this.bursts.live.length = this.blaze.live.length = this.bolts.live.length = this.balls.live.length = 0; this.meteors.length = this.lances.length = 0; for (let i = 0; i < this.NC; i++) this.cry.a[i * 16 + 12] = -99; this.cry.buf.clearUpdateRanges(); this.cry.dirty = true; this.items.length = this.sprites.length = this.waves.length = 0; for (const r of this.ribbons) { r.on = false; r.src = null; } }
}
