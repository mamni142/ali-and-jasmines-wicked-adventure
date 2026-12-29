// Warnings on the ground: engraved, measured in metres, cut off where a wall stands, laid over steps, and gone the moment the blow is.
import * as THREE from 'three/webgpu';
import { Fn, If, attribute, varying, vec2, vec3, vec4, ivec2, float, int, sin, cos, abs, length, atan, fract, floor, max, min, mix, smoothstep, step, exp, dot, sqrt, clamp, normalize, dFdx, dFdy, cameraPosition, positionGeometry, textureLoad } from 'three/tsl';
import { U, nz, PREMULT, peakH } from './shaders.js';
import { TAU } from './util.js';
const N = 56, RAYS = 64, SIDE = 8, EDGE = .3, FAR = 999, FLASH = .08, FADE = .12, cos0 = Math.cos, sin0 = Math.sin;
/** What the blow is made of decides the colour of its warning: [body, light]. */
export const HUES = { autumn: [0xff3c1a, 0xffb04a], frost: [0x26a8ff, 0xd4f6ff], storm: [0x5560ff, 0xa6dcff], astral: [0xd636ff, 0xffc860], tide: [0xff5236, 0x9ff4e4], gild: [0xff6a1a, 0xffdc8a], peak: [0x1a7cff, 0xe0faff], deep: [0xff2c3c, 0xffd2a8] };
const LIGHT = { 0xff4326: 0xffb04a, 0x58c8ff: 0xd4f6ff, 0x6fb4ff: 0xc0e4ff, 0xc026d3: 0xf43f5e, 0xffb050: 0xfff0c0 }, DANGER = new Set([0xff4326, 0x58c8ff, 0x6fb4ff, 0xc026d3, 0xffb050, 0x4fb4ff, 0x2fb0b8]);
const C = new THREE.Color(), rgb = h => { C.set(h); return [C.r, C.g, C.b]; };
export const SHAPE = { CIRCLE: 1, CONE: 2, LINE: 3, RING: 14, FAN: 17 };
const SLOT = 3, LANES = 9; // a volley is one shape: its middle, its bow and up to nine lanes lie in the spare half of its row in the table

function material(tex) {
  const m = new THREE.MeshBasicNodeMaterial(PREMULT); m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -4;
  const a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), g = positionGeometry, l = g.xz.mul(a.zw), row = int(b.w.add(.5));
  const col = int(g.x.mul(.5).add(.5).mul(SIDE - 1).add(.5)).add(int(g.z.mul(.5).add(.5).mul(SIDE - 1).add(.5)).mul(SIDE)), floorY = textureLoad(tex, ivec2(col, row)).g;
  const at = vec2(l.x.mul(cos(b.x)).sub(l.y.mul(sin(b.x))).add(a.x), l.x.mul(sin(b.x)).add(l.y.mul(cos(b.x))).add(a.y)), W = vec3(at.x, attribute('i4', 'vec4').w.add(floorY).add(peakH(at).sub(U.lift).mul(U.peak)), at.y);
  m.positionNode = W.add(normalize(cameraPosition.sub(W)).mul(.12)); // the same place in the picture, a touch nearer the eye, so no raised flagstone swallows it
  const L = varying(l), B = varying(b), K = varying(attribute('i2', 'vec4')), S = varying(attribute('i3', 'vec4')), A = varying(attribute('i4', 'vec4'));
  m.colorNode = Fn(() => {
    const p = L.toVar(), r = length(p).toVar(), ang = atan(p.y, p.x).toVar(), T = U.time, t = B.y, type = B.z, R = S.x, w = S.y, fl = S.z, seed = S.w;
    const d = float(0).toVar(), u = float(0).toVar(), len = float(1).toVar(), s = float(0).toVar(), thin = float(1).toVar(), rw = int(B.w.add(.5)), lane = type.greaterThan(2.5).and(type.lessThan(3.5)).or(type.greaterThan(16)), way = vec2(0).toVar(), bow = float(0).toVar();
    // distance to the true edge, how far the wave has to run, and the way along the rim, all in metres
    If(type.lessThan(1.5), () => { d.assign(r.sub(R)); u.assign(r.div(R)); len.assign(R); s.assign(ang.div(TAU).add(.5).mul(floor(R.mul(TAU / .44).add(.5)))); thin.assign(R); })
      .ElseIf(type.lessThan(2.5), () => { const side = abs(ang).sub(w), e = r.mul(sin(clamp(side, -1.57, 1.57))), arc = r.sub(R); d.assign(max(arc, e)); u.assign(r.div(R)); len.assign(R); s.assign(mix(r.div(.44), ang.mul(R).div(.44), step(e, arc))); thin.assign(R.mul(min(w, 1)).mul(.6)); })
      .ElseIf(type.lessThan(3.5), () => { const y = abs(p.y).sub(w), x = abs(p.x).sub(R); d.assign(max(x, y)); u.assign(p.x.div(R).mul(.5).add(.5)); len.assign(R.mul(2)); way.assign(p); thin.assign(w); })
      .ElseIf(type.greaterThan(16), () => { // every lane of a volley at once: each keeps to its own share of the circle and starts on one bow before the caster, so none can cross another
        const at = k => textureLoad(tex, ivec2(k, rw)), h0 = at(0).toVar(), h1 = at(1).toVar(), span = at(2).b.toVar(), q = vec2(p.x.sub(h1.b), p.y).toVar(), rr = length(q).toVar(), aq = atan(q.y, q.x).toVar(), off = float(9).toVar(), L1 = float(1).toVar();
        for (let i = 0; i < LANES; i++) { const e = at(SLOT + i).toVar(), df = fract(aq.sub(e.b).div(TAU).add(.5)).sub(.5).mul(TAU).toVar(); If(e.a.greaterThan(0).and(abs(df).lessThan(abs(off))), () => { off.assign(df); L1.assign(e.a); }); }
        way.assign(vec2(rr.mul(cos(off)), rr.mul(sin(off)))); const y = abs(way.y), share = rr.mul(sin(clamp(abs(off).sub(h1.a), -1.57, 1.57))).add(.045); d.assign(max(max(y.sub(h0.b), share), max(h0.a.sub(rr), way.x.sub(L1).add(y.mul(.35)).div(1.06))));
        u.assign(rr.sub(h0.a).div(max(L1.sub(h0.a), .1))); len.assign(L1.sub(h0.a)); thin.assign(h0.b); const k = clamp(aq.div(span), -1, 1), th = mix(k.mul(k).oneMinus(), float(1), step(3.1, span)).mul(.055), px = max(length(vec2(dFdx(rr), dFdy(rr))), .002); bow.assign(clamp(th.sub(abs(rr.sub(h0.a).add(.17))).div(px).add(.5), 0, 1).mul(step(.004, th))); })
      .Else(() => { d.assign(abs(r.sub(R.add(w).mul(.5))).sub(R.sub(w).mul(.5))); u.assign(r.sub(w).div(R.sub(w))); len.assign(R.sub(w)); const o = step(R.add(w).mul(.5), r); s.assign(ang.div(TAU).add(.5).mul(floor(mix(w, R, o).mul(TAU / .44).add(.5)))); thin.assign(R.sub(w).mul(.5)); });
    const cut = d.toVar(); If(lane.not(), () => { // what stands in the way throws its shadow into the warning
      const q = ang.div(TAU).add(1).mul(RAYS), i = floor(q), at = k => textureLoad(tex, ivec2(int(i.add(k)).mod(RAYS), rw)).r; d.assign(max(d, r.sub(mix(at(0), at(1), fract(q))))); });
    const aa = max(length(vec2(dFdx(d), dFdy(d))), .002).min(.2).toVar(), inside = smoothstep(aa.mul(.5), aa.mul(-.5), d), hair = (at, wd) => smoothstep(aa.add(wd), float(wd).mul(.4), abs(d.add(at)));
    const band = min(float(.21), thin.mul(.34)).toVar(), late = smoothstep(.78, 1, t), open = smoothstep(0, .07, t);
    const rim = hair(.024, .013).toVar(), rim2 = hair(band, .004).mul(step(.06, band)), own = smoothstep(.06, 0, abs(d.sub(cut))); // runes only along the true rim, not where a wall cut it
    // little cut signs between the two lines
    const cell = s.add(T.mul(.09)), id = floor(cell), gx = fract(cell).sub(.5).mul(.44), gy = d.add(band.mul(.52)).add(.006), h = nz(vec2(id.mul(.137).add(seed), .31)), hs = band.mul(.27), px = max(aa, .003);
    const bar = (x, y, lx, ly) => smoothstep(px, 0, max(abs(x).sub(lx), abs(y).sub(ly))), glyph = max(max(bar(gx, gy, .006, hs), bar(gx.sub(h.r.sub(.5).mul(.5)).add(gy.mul(h.g.sub(.5).mul(5))), gy.sub(hs.mul(.4)), .006, hs.mul(.55))), bar(gx.add(h.g.sub(.5).mul(.4)).sub(gy.mul(h.r.sub(.5).mul(6))), gy.add(hs.mul(.35)), .005, hs.mul(.5))).mul(smoothstep(.12, .18, band)).mul(own).mul(inside);
    const tick = bar(fract(cell).mul(.44).sub(.01), d.add(band.mul(.5)), .004, band.mul(.5)).mul(step(.05, band)).mul(own).mul(.45);
    // the wave
    const back = t.sub(u).mul(len), full = smoothstep(-.03, .03, back), head = exp(max(back, 0).mul(-3.2)).mul(full), crest = smoothstep(float(.035).add(aa), .008, abs(back)).mul(step(.02, t)).mul(late.oneMinus().mul(.7).add(.3));
    const n = nz(p.mul(.13).add(seed).sub(vec2(0, T.mul(.03)))).r, n2 = nz(p.mul(.37).sub(seed).add(vec2(n.mul(.4), T.mul(.07)))).g, veil = smoothstep(.34, .68, n.mul(.55).add(n2.mul(.45)));
    const depth = smoothstep(-.9, 0, d).mul(.6).add(.4), c = K.rgb, li = A.rgb, beat = sin(T.mul(26)).mul(.18).add(.9);
    const col = c.mul(inside).mul(full.mul(veil.mul(.2).add(.1)).mul(depth).add(.018).add(head.mul(.26))).add(mix(c, li, .55).mul(crest).mul(inside).mul(.8)).add(mix(c, li, late.mul(.7).add(.18)).mul(rim.mul(late.mul(beat).mul(.9).add(1.35)).add(rim2.mul(.75)))).add(mix(c, li, .4).mul(glyph.mul(late.mul(.6).add(.85)).add(tick))).add(c.mul(exp(abs(d).mul(-16))).mul(.2)).toVar();
    const al = inside.mul(full.mul(.1).add(.15)).add(rim.mul(.42)).add(glyph.mul(.2)).toVar();
    If(lane, () => { // a lane: one fine line a pixel and a half wide with a fainter one inside, a soft body that fills from the caster to the tip as the blow draws near, and arrows running ahead in it
      const line = (at, wide) => clamp(float(wide).mul(.5).add(.5).sub(abs(d.add(at)).div(aa)), 0, 1), o1 = line(aa.mul(.9), 1.6).toVar(), o2 = line(.085, 1).mul(step(.2, thin)).mul(inside).mul(smoothstep(.16, .42, u)), hue = mix(c, li, smoothstep(.05, 1, u)).mul(.8).toVar(), hot = mix(hue.mul(1.2), vec3(1, .84, .5), late.mul(late).mul(.6));
      const body = mix(float(.03), mix(float(.08), float(.28), smoothstep(0, 1, u.div(max(t, .05)))), smoothstep(-.02, .7, back).mul(.65).add(full.mul(.35))).mul(veil.mul(.3).add(.8)), f = fract(way.x.add(abs(way.y).mul(.75)).div(1.5).sub(T.mul(.85))), room = smoothstep(-.1, -.2, d).mul(smoothstep(0, .12, u)).mul(smoothstep(1, .88, u));
      const arrow = smoothstep(aa.add(.014), .004, abs(f.sub(.9)).mul(1.2)).add(smoothstep(.35, .9, f).mul(step(f, .9)).mul(.16)).mul(room).mul(full.mul(.4).add(.24));
      col.assign(hue.mul(inside).mul(body.mul(1.35).add(arrow).add(crest.mul(.5)).add(head.mul(.1))).add(hot.mul(o1.mul(full.mul(.6).add(1)).add(o2.mul(.4)).add(bow.mul(1.5)))).add(hue.mul(exp(abs(d).mul(-15))).mul(.13)));
      al.assign(inside.mul(body.mul(.55).add(.07)).add(o1.mul(.45)).add(bow.mul(.5))); });
    col.addAssign(vec3(1.5, 1.12, .55).mul(fl).mul(inside.mul(.55).add(rim.mul(1.6)).add(bow.mul(2)).add(exp(abs(d).mul(-7)).mul(.35)))); al.assign(al.mul(open));
    return vec4(col.mul(max(open, fl)), al.clamp(0, .8)).mul(K.a);
  })();
  return m;
}

export class Telegraphs {
  constructor(scene, instanced) {
    this.data = new Float32Array(RAYS * N * 4).fill(0); for (let i = 0; i < RAYS * N; i++) this.data[i * 4] = FAR;
    this.tex = new THREE.DataTexture(this.data, RAYS, N, THREE.RGBAFormat, THREE.FloatType); this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter; this.tex.needsUpdate = true;
    this.buf = instanced(new THREE.PlaneGeometry(2, 2, SIDE - 1, SIDE - 1).rotateX(-Math.PI / 2), N, 20); const q = this.mesh = new THREE.Mesh(this.buf.g, material(this.tex)); q.frustumCulled = false; q.renderOrder = 2; scene.add(q);
    this.list = []; this.rows = [...Array(N)].map((_, i) => i); this.hue = null; this.world = null; this.last = 0; this.buf.g.instanceCount = 0;
  }
  /** o: rot, p (half angle of a cone, inner radius of a ring), sz (half width of a lane), own (whose it is), sky (comes from above: only walls cut it), free (nothing cuts it), quiet (no flash when it runs out). */
  add(type, x, z, size, dur, color, o = {}) {
    const hot = color === 0xff4326, hue = hot && this.hue ? HUES[this.hue] : [color, LIGHT[color]], base = rgb(hue[0]), it = { type, x, z, sx: size, sz: size, rot: 0, p: 0, a: 1, dur, t: 0, y: .025, seed: Math.random(), quiet: !DANGER.has(color) || dur > 20, ...o, c: base, li: hue[1] !== undefined ? rgb(hue[1]) : base.map(v => v + (1 - v) * .5), row: -1, end: 0, fl: 0, dead: false, fired: false, lim: null };
    if (!this.rows.length) { it.dead = true; it.free = true; return it; }
    it.row = this.rows.pop(); it.soft = DANGER.has(color) ? 1 : .62; this.lay(it); this.list.push(it); return it;
  }
  /** Where walls and steps are, seen from here. */
  lay(it) {
    const D = this.data, W = this.world, r0 = it.row * RAYS * 4, full = it.type === SHAPE.CONE ? it.p : Math.PI, reach = it.type !== SHAPE.LINE && it.type !== SHAPE.FAN && !it.free && W; it.lx = it.x; it.lz = it.z; it.lr = it.rot; it.lim = null;
    let any = false; const L = reach ? new Float32Array(RAYS) : null, A = W?.arena; for (let i = 0; i < RAYS; i++) {
      let v = FAR; if (reach) { let q = i / RAYS * TAU; if (q > Math.PI) q -= TAU; if (Math.abs(q) < full + .12) { const c = cos0(it.rot + q), s = sin0(it.rot + q); v = it.sx + .5; if (A) { const X = it.x - A.x, Z = it.z - A.z, b = X * c + Z * s, k = b * b - X * X - Z * Z + A.r * A.r; v = Math.min(v, k > 0 ? Math.max(0, -b + Math.sqrt(k)) : 0); if (!it.sky) for (const e of A.blocks || []) { const ex = e.x - it.x, ez = e.z - it.z, al = ex * c + ez * s, la = ex * s - ez * c; if (al > 0 && la * la < e.r * e.r) v = Math.min(v, Math.max(.1, al - Math.sqrt(e.r * e.r - la * la))); } } else v = W.reach(it.x, it.z, c, s, v, 0, .6, it.sky); if (v < it.sx) any = true; else v = FAR; } L[i] = v; }
      D[r0 + i * 4] = v; D[r0 + i * 4 + 1] = 0; }
    if (any) it.lim = L; const H = W?.houses, P = this.hero; if (H?.now && P) { const hx = this.half(it), hz = this.half(it, 1), c = cos0(it.rot), s = sin0(it.rot), o = {}; for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) { const X = (i / (SIDE - 1) * 2 - 1) * hx, Z = (j / (SIDE - 1) * 2 - 1) * hz; o.x = it.x + X * c - Z * s; o.z = it.z + X * s + Z * c; o.fy = P.fy || 0; const y = H.level(o) - H.H; D[r0 + (j * SIDE + i) * 4 + 1] = Math.abs(y) < 1.4 ? y : 0; } }
    if (it.lanes) { const q = it.lanes, put = (i, b, a) => { D[r0 + i * 4 + 2] = b; D[r0 + i * 4 + 3] = a; }; put(0, it.w, it.r0); put(1, it.cx, it.share); put(2, it.span, 0); for (let i = 0; i < LANES; i++) put(SLOT + i, q[i]?.[0] || 0, q[i]?.[1] || 0); }
    this.tex.needsUpdate = true;
  }
  /** A volley from one place: `lanes` = [turn from rot, length] each, w = half width, r0 = how far before the caster they begin. */
  fan(x, z, rot, lanes, w, r0, dur, color, o = {}) {
    lanes = lanes.slice(0, LANES).map(([f, l]) => [f, Math.max(l, r0 + .25)]); const T = lanes.map(l => l[0]).sort((a, b) => a - b), n = T.length, mid = (T[0] + T[n - 1]) / 2, wide = (T[n - 1] - T[0]) / 2, far = Math.max(...lanes.map(l => l[1])); let gap = 9; for (let i = 1; i < n; i++) gap = Math.min(gap, T[i] - T[i - 1]); if (n > 1) gap = Math.min(gap, TAU - 2 * wide);
    const open = wide < 1.3, h = open ? (far + .1) / 2 : far, it = this.add(SHAPE.FAN, x, z, h, dur, color, { rot: rot + mid, sz: open ? Math.sin(wide) * far + w : far, lanes: lanes.map(l => [l[0] - mid, l[1]]), w, r0, cx: open ? -h : 0, share: gap / 2, span: n > 2 && TAU - 2 * wide < gap * 1.5 ? 9 : wide + Math.min(1.1, w * .8 / r0 + .12), ...o }); this.seat(it, x, z); return it;
  }
  /** Set a volley down again where its caster now stands. */
  seat(it, x, z) { const c = cos0(it.rot), s = sin0(it.rot); it.x = x - c * it.cx; it.z = z - s * it.cx; }
  half(it, z) { return ((it.type === SHAPE.LINE || it.type === SHAPE.FAN) && z ? it.sz : it.sx) + EDGE; }
  /** Is the way from its middle to this place open? The same table the picture is cut with, so the edge one sees is the edge that counts. */
  open(it, x, z) { const L = it?.lim; if (!L) return true; const dx = x - it.lx, dz = z - it.lz, q = ((Math.atan2(dz, dx) - it.lr) / TAU % 1 + 1) % 1 * RAYS, i = Math.floor(q), f = q - i; return Math.hypot(dx, dz) <= L[i % RAYS] * (1 - f) + L[(i + 1) % RAYS] * f; }
  drop(it) { this.rows.push(it.row); it.dead = true; }
  update(dt) {
    const now = performance.now() / 1000, real = Math.min(.05, now - this.last); this.last = now; const a = this.buf.a, live = []; let n = 0;
    for (const it of this.list) {
      if (!it.end) { it.t += dt; const o = it.own; if (o && !it.fired && !it.dead && (o.dead || o.gone || o.state !== 'wind')) it.dead = true; if (it.dead) it.end = FADE; else if (it.fired || it.t >= it.dur) { it.fl = it.quiet ? 0 : 1; it.end = it.quiet ? FADE : FLASH; it.fired = true; } }
      else if ((it.end -= dt > 0 ? real : 0) <= 0) { this.drop(it); continue; }
      live.push(it); if (it.type !== SHAPE.LINE && it.type !== SHAPE.FAN && !it.free && Math.abs(it.x - it.lx) + Math.abs(it.z - it.lz) + Math.abs(it.rot - it.lr) > .12) this.lay(it);
      const out = it.end && !it.fl ? it.end / FADE : 1, k = it.fl ? Math.max(.001, it.end / FLASH) : 0, o = n++ * 20;
      a[o] = it.x; a[o + 1] = it.z; a[o + 2] = this.half(it); a[o + 3] = this.half(it, 1); a[o + 4] = it.rot; a[o + 5] = it.fired ? 1 : Math.min(1, it.t / it.dur); a[o + 6] = it.type; a[o + 7] = it.row; a[o + 8] = it.c[0]; a[o + 9] = it.c[1]; a[o + 10] = it.c[2]; a[o + 11] = out * it.soft * (.55 + .45 * Math.min(1, it.a)); a[o + 12] = it.sx; a[o + 13] = it.type === SHAPE.LINE || it.type === SHAPE.FAN ? it.sz : it.p; a[o + 14] = k; a[o + 15] = it.seed; a[o + 16] = it.li[0]; a[o + 17] = it.li[1]; a[o + 18] = it.li[2]; a[o + 19] = it.y;
    }
    this.list = live; this.buf.g.instanceCount = n; if (n) this.buf.buf.needsUpdate = true;
  }
  clear() { for (const it of this.list) this.drop(it); this.list.length = 0; }
}
