// What a great weapon leaves in the air: a sheet of light between the hilt end of the blade and its point, white along the edge, dark red with what it went through further back. And whole crescents that leave the weapon and go on alone.
import * as THREE from 'three/webgpu';
import { attribute, float, mix, smoothstep, vec2, vec3, vec4 } from 'three/tsl';
import { SPELL, nz } from './shaders.js';
import { TAU, clamp } from './util.js';

const NC = 14, COLS = 44, LIFE = .26, KEEP = 32, V = () => ({ x: 0, y: 0, z: 0 });
const bend = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), io = t => t * t * (3 - 2 * t);
/** kind 0: a white edge of steel and dark blood behind it. 1: gold. 2: the eclipse, black and red. 3: clean steel, for one that has cut nothing yet. */
function skin() {
  const d = attribute('d', 'vec4'), u = d.x, v = d.y, a = d.z, k = d.w, m = new THREE.MeshBasicNodeMaterial({ ...SPELL, side: THREE.DoubleSide });
  const long = nz(vec2(v.mul(1.9), u.mul(.11).add(k.mul(.37)))).x, fine = nz(vec2(v.mul(5.3).add(.3), u.mul(.23))).x, torn = nz(vec2(v.mul(2.2), u.mul(.9))).x, gold = smoothstep(.5, .9, k).mul(smoothstep(1.5, 1.1, k)), dark = smoothstep(1.5, 1.9, k).mul(smoothstep(2.6, 2.2, k)), clean = smoothstep(2.6, 2.9, k), gore = smoothstep(.5, .1, k);
  const lead = u.mul(-15).exp(), edge = smoothstep(.8, .97, v).mul(smoothstep(1, .985, v)), body = smoothstep(.02, .5, v).mul(smoothstep(1, .94, v)), age = u.oneMinus().max(0), hair = smoothstep(.5, .78, long.mul(.6).add(fine.mul(.55))), rip = smoothstep(u.mul(1.15).sub(.18), u.mul(1.15).add(.08), torn.mul(.75).add(.22)); // hair: what the eye reads as speed
  const cold = mix(vec3(.62, .52, .55), vec3(2.7, 2.45, 2.4), lead), red = mix(vec3(.17, .002, .006), vec3(1.35, .035, .03), hair.mul(hair)), sun = mix(vec3(1.5, .62, .08), vec3(3, 2.3, 1.1), hair), wrath = mix(vec3(.5, .0, .02), vec3(2.6, .22, .06), hair);
  const back = mix(mix(mix(red, sun, gold), wrath, dark), vec3(.32, .5, .8).mul(hair.mul(.8).add(.4)), clean), front = mix(mix(cold, vec3(3.4, 2.7, 1.4), gold), vec3(3.2, .8, .35), dark);
  const f = mix(body.mul(age.pow(1.25)).mul(rip), smoothstep(.04, .3, v).mul(smoothstep(1, .95, v)).mul(age.pow(.5)).mul(rip.mul(.55).add(.45)), gore).mul(a), g = lead.mul(body.mul(mix(float(.85), float(.3), gore)).add(edge)).add(edge.mul(age.pow(.8)).mul(mix(float(.95), float(.6), gore))).mul(a), solid = mix(mix(float(1), float(.2), gold), float(.86), dark).mul(clean.mul(-.7).add(1));
  m.colorNode = vec4(back.mul(f).mul(hair.mul(.75).add(.4)).add(front.mul(g)), f.mul(solid).mul(hair.mul(.45).add(.55)).add(g.mul(.18)).clamp(0, 1)); return m;
}
export class Cleaves {
  constructor(scene) {
    const n = NC * COLS * 2, g = this.g = new THREE.BufferGeometry(), ix = []; this.p = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); this.d = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.p); g.setAttribute('d', this.d);
    for (let s = 0; s < NC; s++) for (let i = 0; i < COLS - 1; i++) { const o = (s * COLS + i) * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } g.setIndex(ix); this.mesh = new THREE.Mesh(g, skin()); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
    this.list = [...Array(NC)].map((_, i) => ({ i, on: false, own: null, clean: true, n: 0, at: [...Array(KEEP)].map(() => ({ a: V(), b: V(), t: 0 })) }));
  }
  free() { let q = this.list.find(q => !q.on); if (!q) q = this.list.reduce((a, b) => (b.own ? a : !a || a.own || b.t > a.t ? b : a), null) || this.list[0]; q.on = true; q.n = 0; q.t = 0; q.own = null; q.cut = null; return q; }
  /** Follow a weapon in the hand. Call once a frame while it swings; stop calling and what is left fades. */
  track(own, a, b, kind = 0, w = 1) { let q = this.list.find(q => q.on && q.own === own); if (!q) { q = this.free(); q.own = own; } q.kind = kind; q.w = w; q.fed = true; const s = q.at.pop(); s.a.x = a.x; s.a.y = a.y; s.a.z = a.z; s.b.x = b.x; s.b.y = b.y; s.b.z = b.z; s.t = 0; q.at.unshift(s); q.n = Math.min(KEEP, q.n + 1); }
  /** A crescent of its own. yaw: where it goes, tilt: how it leans (0 lies flat), r: how far out, span: how much of a circle; flip: from the other side; v: paces a second; grow: how much larger it is at the end. */
  cut(x, y, z, yaw, o = {}) { const q = this.free(); q.cut = { x, y, z, yaw, tilt: 0, r: 1.6, span: 2.6, dur: .3, v: 0, grow: .2, w: .5, flip: 1, rise: .3, wait: 0, ...o }; q.t = -q.cut.wait; q.kind = o.kind ?? 0; return q; }
  clear() { for (const q of this.list) { q.on = false; q.own = q.cut = null; q.n = 0; } }
  blank(q) { if (q.clean) return; const o = q.i * COLS * 2; this.p.array.fill(0, o * 3, (o + COLS * 2) * 3); this.d.array.fill(0, o * 4, (o + COLS * 2) * 4); q.clean = true; this.mark(o); }
  mark(o) { this.lo = Math.min(this.lo, o); this.hi = Math.max(this.hi, o + COLS * 2); }
  put(o, a, b, u, al, k) { const P = this.p.array, D = this.d.array; for (let e = 0; e < 2; e++) { const s = e ? b : a, i = (o + e) * 3, j = (o + e) * 4; P[i] = s.x; P[i + 1] = s.y; P[i + 2] = s.z; D[j] = u; D[j + 1] = e; D[j + 2] = al; D[j + 3] = k; } }
  update(dt) {
    this.lo = 1e9; this.hi = 0; const A = this.A ||= V(), B = this.B ||= V();
    for (const q of this.list) {
      if (!q.on) { this.blank(q); continue; } const o = q.i * COLS * 2; q.t += dt;
      if (q.cut) {
        const c = q.cut; if (q.t < 0) { this.blank(q); continue; } const k = q.t / c.dur; if (k >= 1) { q.on = false; q.cut = null; this.blank(q); continue; }
        const head = io(clamp(k / c.rise)), go = c.v * q.t, X = c.x + Math.cos(c.yaw) * go, Z = c.z + Math.sin(c.yaw) * go, fx = Math.cos(c.yaw), fz = Math.sin(c.yaw), ct = Math.cos(c.tilt), st = Math.sin(c.tilt), sx = -fz * ct * c.flip, sy = st * c.flip, sz = fx * ct * c.flip, R = c.r * (1 + c.grow * k), al = (1 - k) ** .8 * (c.a ?? 1);
        for (let i = 0; i < COLS; i++) { const e = i / (COLS - 1), h = head * (1 - e), th = (h - .5) * c.span, w = c.w * Math.sin(Math.PI * clamp(h * .92 + .04)) ** .7, C = Math.cos(th), S = Math.sin(th), r0 = R * (1 - w); A.x = X + (fx * C + sx * S) * r0; A.y = Math.max(.05, c.y + sy * S * r0); A.z = Z + (fz * C + sz * S) * r0; B.x = X + (fx * C + sx * S) * R; B.y = Math.max(.05, c.y + sy * S * R); B.z = Z + (fz * C + sz * S) * R; this.put(o + i * 2, A, B, clamp(e * .75 + k * .35), al, q.kind); }
        q.clean = false; this.mark(o); continue;
      }
      for (let i = 0; i < q.n; i++) if (!(q.fed && !i)) q.at[i].t += dt; q.fed = false; while (q.n && q.at[q.n - 1].t > LIFE) q.n--; if (q.n < 3) { if (!q.n) { q.on = false; q.own = null; } this.blank(q); continue; }
      const L = q.n - 1, S = q.at; for (let i = 0; i < COLS; i++) { const f = i / (COLS - 1) * L, j = Math.min(L - 1, f | 0), t = f - j, a = S[Math.max(0, j - 1)], b = S[j], c = S[j + 1], d = S[Math.min(L, j + 2)]; for (const n of ['x', 'y', 'z']) { A[n] = bend(a.a[n], b.a[n], c.a[n], d.a[n], t); B[n] = bend(a.b[n], b.b[n], c.b[n], d.b[n], t); } const age = (b.t + (c.t - b.t) * t) / LIFE; this.put(o + i * 2, A, B, clamp(age), q.w * io(clamp((L - f) / 1.5)), q.kind); }
      q.clean = false; this.mark(o);
    }
    if (this.hi > this.lo) for (const [q, n] of [[this.p, 3], [this.d, 4]]) { q.addUpdateRange(this.lo * n, (this.hi - this.lo) * n); q.needsUpdate = true; }
  }
}
