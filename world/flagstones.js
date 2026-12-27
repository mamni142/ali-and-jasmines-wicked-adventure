// Flagstones with a body: every one its own shape, bevelled and sunk a little askew, laid along the roads and over old floors in each country's own stone.
import * as THREE from 'three/webgpu';
import { attribute, varying, positionWorld, normalWorld, cameraViewMatrix, transformDirection, texture, vec2, vec3, vec4, float, length, smoothstep, mix, step, sin, abs, max, min, dot, normalize, fract, floor, clamp, atan, cos } from 'three/tsl';
import { U, noiseTex, canopy, PREMULT, ridge, shrineLight } from '../engine/shaders.js';
import { rng, noise3, TAU } from '../engine/util.js';
import { burnAt, scar } from './burn.js';
import { SIZE, HALF, TOWN, SIGHTS, WOODX, WOODZ, WOOD, walk, roadAt, biomeAt } from './worldMap.js';
export const FROST = 0, FIRE = 1, STORM = 2, ASTRAL = 3, PLAIN = 4;
export const ASHEN = { x: WOODX, z: WOODZ, r: WOOD + 1 };
const floors = SIGHTS.filter(s => s.floor);
/** Whose stone lies here. */
export const stoneKind = (x, z) => { const [f, s, a] = biomeAt(x, z); return f > .5 ? FROST : s > .5 ? STORM : a > .5 ? ASTRAL : Math.hypot(x - ASHEN.x, z - ASHEN.z) < ASHEN.r + noise3(x * .12, 3, z * .12) * 4 ? FIRE : PLAIN; };

const C = .2, N = Math.ceil(SIZE / C);
export class Flagstones {
  constructor(keep = []) {
    this.keep = keep; this.h = new Uint8Array(N * N); this.cells = new Map(); this.count = 0; const R = this.R = rng(5150);
    for (const [kind, s, jit] of [[FROST, 1.18, .4], [FIRE, 1.08, .42], [STORM, 1.28, .36]]) this.voronoi(kind, s, jit);
    this.temple(); this.verge();
  }
  /** How high the stone stands above the ground here. */
  at = (x, z) => { const i = (x + HALF) / C | 0, j = (z + HALF) / C | 0; return i < 0 || j < 0 || i >= N || j >= N ? 0 : this.h[j * N + i] / 1000; };
  free(x, z, r) { return this.keep.every(k => (k[0] - x) ** 2 + (k[1] - z) ** 2 > (k[2] + r) ** 2); }
  /** 0..1: the roads whole in the middle and gappy at the sides, and the floors of what once stood here. */
  want(x, z, r) {
    if (walk(x, z) > -.35 || Math.hypot(x, z) < 25 || Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.r + 1 || !this.free(x, z, r)) return 0;
    const d = roadAt(x, z) + noise3(x * .55, 8, z * .55) * .55, n2 = noise3(x * .37, 12, z * .37) * .22, old = Math.max(noise3(x * .1, 40, z * .1) + n2, ...floors.map(s => (s.floor - Math.hypot(x - s.x, z - s.z)) * .3 + .33 + n2)); // whatever stood at the sights had a floor once
    return d < 1.75 ? .95 : d < 2.5 ? .6 : old > .33 && walk(x, z) < -1 ? .86 : old > .24 && walk(x, z) < -1 ? .4 : 0;
  }
  voronoi(kind, s, jit) {
    const R = this.R, n = Math.ceil(SIZE / s), P = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) P.push([(i + .5 + (R() * 2 - 1) * jit) * s - HALF, (j + .5 + (R() * 2 - 1) * jit) * s - HALF]);
    for (let j = 2; j < n - 2; j++) for (let i = 2; i < n - 2; i++) {
      const [x, z] = P[j * n + i], roll = R(); if (walk(x, z) > -.35 || stoneKind(x, z) !== kind || roll > this.want(x, z, .5)) continue; let q = [[-s, -s], [s, -s], [s, s], [-s, s]]; const gap = .035 + R() * .03;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { if (!a && !b) continue; const [u, v] = P[(j + b) * n + i + a], dx = u - x, dz = v - z, l = Math.hypot(dx, dz), nx = dx / l, nz = dz / l, D = l / 2 - gap, o = []; for (let k = 0; k < q.length; k++) { const A = q[k], B = q[(k + 1) % q.length], da = A[0] * nx + A[1] * nz - D, db = B[0] * nx + B[1] * nz - D; if (da <= 0) o.push(A); if (da * db < 0) { const t = da / (da - db); o.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); } } q = o; if (q.length < 3) break; }
      if (q.length > 2) this.stone(kind, x, z, this.worn(q, .2, .022), .05 + R() * .03, .03);
    }
  }
  /** The astral floor is laid in courses, the same courses its ground is painted with. */
  temple() {
    const R = this.R, H = 1.25, L = 2; for (let j = 0; j < SIZE / H; j++) for (let i = 0; i < SIZE / L; i++) {
      const row = j - Math.round(HALF / H), x = (i - Math.floor(HALF / L) + .5) * L - ((row & 1) ? 1 : 0), z = (row + .5) * H, roll = R(), split = R() < .3; if (walk(x, z) > -.35 || stoneKind(x, z) !== ASTRAL || roll > this.want(x, z, .8)) continue;
      for (const [ox, w] of split ? [[-.5, .5], [.5, .5]] : [[0, 1]]) { const a = w - .055, b = H / 2 - .055; this.stone(ASTRAL, x + ox, z, this.worn([[-a, -b], [a, -b], [a, b], [-a, b]], .07, .008), .055 + R() * .02, .02); }
    }
  }
  /** Small cobbles kicked loose along the border of every road, half in the grass. */
  verge() {
    const R = this.R; this.tufts = []; for (let z = -HALF + 6; z < HALF - 6; z += .42) for (let x = -HALF + 6; x < HALF - 6; x += .42) {
      const X = x + (R() - .5) * .4, Z = z + (R() - .5) * .4, a = R(), b = R(), d = roadAt(X, Z); if (d < 1.5 || d > 3.1) continue; const e = d + noise3(X * .55, 8, Z * .55) * .55 - 2.15; if (Math.abs(e) > .62 || walk(X, Z) > -.2 || Math.hypot(X, Z) < 24.5 || Math.hypot(X - TOWN.x, Z - TOWN.z) < TOWN.r - 4 || !this.free(X, Z, .3)) continue;
      const on = this.at(X, Z) > 0; if (a < .21 * (1 - Math.abs(e)) && !on) { const r = .085 + b * b * .17, n = 6 + (b * 40 | 0) % 3, q = [...Array(n)].map((_, i) => { const t = (i + (R() - .5) * .5) / n * TAU, k = r * (.82 + R() * .34); return [Math.cos(t) * k * 1.15, Math.sin(t) * k]; }); this.stone(stoneKind(X, Z), X, Z, this.worn(q, .22, .005), .035 + r * .2, .1); }
      else if (a > .8 && b < .62) this.tufts.push([X, Z, stoneKind(X, Z), .15 + R() * .16]);
    }
  }
  /** Something flat to walk on that is no stone: planks over ice. */
  deck(x, z, hx, hz, h) { for (let b = -hz; b < hz; b += C) for (let a = -hx; a < hx; a += C) this.h[((z + b + HALF) / C | 0) * N + ((x + a + HALF) / C | 0)] = h * 1000; }
  /** Break the long edges and round the corners, as feet and frost do. */
  worn(q, cut, chip) {
    const R = this.R, o = []; q = q.filter((a, i) => { const b = q[(i + 1) % q.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > .03; }); q.forEach((a, i) => { const b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = Math.min(cut, .12 / l), L = [c, 1 - c]; if (l > .55) L.splice(1, 0, .36 + R() * .1, .6 + R() * .08); for (const t of L) { const k = 1 - chip * R() * 2.4; o.push([(a[0] + (b[0] - a[0]) * t) * k, (a[1] + (b[1] - a[1]) * t) * k]); } }); return o;
  }
  /** Where a sign fits on a slab: the middle of its widest free circle, a size that stays inside the bevel, and a shape none of its neighbours has. */
  sign(x, z, q, size, bev) {
    const n = q.length, room = (X, Z) => { let m = 9; for (let i = 0; i < n; i++) { const [ax, az] = q[i], [bx, bz] = q[(i + 1) % n], l = Math.hypot(bx - ax, bz - az) || 1; m = Math.min(m, Math.abs((bx - ax) * (Z - az) - (bz - az) * (X - ax)) / l * (((bx - ax) * (Z - az) - (bz - az) * (X - ax)) > 0 ? 1 : -1)); } return m; };
    let X = 0, Z = 0, m = room(0, 0); for (let s = size * .3; s > .01; s *= .6) for (let k = 0; k < 8; k++) { const a = X + Math.cos(k * TAU / 8) * s, b = Z + Math.sin(k * TAU / 8) * s, v = room(a, b); if (v > m) { m = v; X = a; Z = b; } }
    const all = this.signs ||= [], h = Math.abs(Math.floor(Math.sin(Math.round(x * 4) * 127.1 + Math.round(z * 4) * 311.7) * 43758.5)) % 5, far = [0, 1, 2, 3, 4].map(k => { const g = (h + k) % 5; return [g, Math.min(4.5, ...all.filter(s => s.g === g).map(s => Math.hypot(s.X - x, s.Z - z)))]; }).sort((a, b) => b[1] - a[1])[0][0]; all.push({ X: x, Z: z, g: far });
    const k = Math.min(size * .85, (m - bev * 1.5 - .035) / .54); return { x: k > .2 ? X : 99, z: Z, k: Math.max(.2, k), g: far };
  }
  stone(kind, x, z, q, h, lean) {
    const n = q.length; if (n < 3) return; const R = this.R; let id = R(); const T = 13.75, key = Math.floor((x + HALF) / T) * 64 + Math.floor((z + HALF) / T), c = this.cells.get(key) || this.cells.set(key, { x, z, s: [0, 1, 2, 3, 4].map(() => ({ p: [], n: [], i: [], f: [] })), k: { p: [], f: [], i: [] } }).get(key), S = c.s[kind], lx = (R() - .5) * lean, lz = (R() - .5) * lean; let area = 0; q.forEach((a, i) => { const b = q[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }); if (area < 0) q.reverse(); this.count++;
    const out = q.map((a, i) => { const p = q[(i + n - 1) % n], r = q[(i + 1) % n]; let nx = r[1] - p[1], nz = p[0] - r[0]; const l = Math.hypot(nx, nz) || 1; return [nx / l, nz / l]; }), size = Math.max(...q.map(a => Math.hypot(...a))), bev = Math.min(.045, size * .16), mark = kind === STORM && id >= .9 ? this.sign(x, z, q, size, bev) : null, at = (X, Z) => mark ? [(X - mark.x) / mark.k, (Z - mark.z) / mark.k] : [X / size, Z / size]; if (mark) id = .9 + (mark.g + .1 + id * 7 % .8) * .02; const base = S.p.length / 3, inr = size * .62;
    const rings = [[-.02, -.03, .9, .1], [0, h - bev * .8, .82, .57], [bev * .55, h - bev * .22, .5, .87], [bev * 1.5, h, .08, 1]]; for (const [d, y, no, ny] of rings) for (let i = 0; i < n; i++) { const X = q[i][0] - out[i][0] * d, Z = q[i][1] - out[i][1] * d, l = Math.hypot(no, ny); S.p.push(x + X, y > 0 ? y + X * lx + Z * lz : y, z + Z); S.n.push(out[i][0] * no / l, ny / l, out[i][1] * no / l); S.f.push(Math.max(0, d), id, ...at(X, Z)); }
    S.p.push(x, h, z); S.n.push(0, 1, 0); S.f.push(inr, id, ...at(0, 0)); for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) { const a = base + r * n + i, b = base + r * n + (i + 1) % n; S.i.push(a, a + n, b, b, a + n, b + n); } for (let i = 0; i < n; i++) S.i.push(base + 3 * n + i, base + 4 * n, base + 3 * n + (i + 1) % n);
    { const K = c.k, b = K.p.length / 3, w = Math.min(.24, size * .55); for (const [d, a] of [[-.03, 1], [w, 0]]) for (let i = 0; i < n; i++) { K.p.push(x + q[i][0] + out[i][0] * d + (d > 0 ? .03 : 0), .008, z + q[i][1] + out[i][1] * d + (d > 0 ? -.02 : 0)); K.f.push(a, kind); } for (let i = 0; i < n; i++) { const a = b + i, e = b + (i + 1) % n; K.i.push(a, e, a + n, e, e + n, a + n); } }
    const r = Math.ceil(size / C), I = Math.round((x + HALF) / C - .5), J = Math.round((z + HALF) / C - .5); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = (I + i + .5) * C - HALF - x, Z = (J + j + .5) * C - HALF - z; let on = false; for (let k = 0, m = n - 1; k < n; m = k++) { const [ax, az] = q[k], [bx, bz] = q[m]; if (az > Z !== bz > Z && X < (bx - ax) * (Z - az) / (bz - az) + ax) on = !on; } if (on) this.h[(J + j) * N + I + i] = h * 1000; }
  }
  /** Hand each square of land its stones. */
  build(tile) {
    const mats = [0, 1, 2, 3, 4].map(material), sm = contact(); for (const c of this.cells.values()) {
      const G = tile(c.x, c.z).group, geo = (o, a) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); if (o.n) g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('st', new THREE.Float32BufferAttribute(o.f, a)); g.setIndex(o.i); g.computeBoundingSphere(); return g; };
      c.s.forEach((o, k) => { if (!o.i.length) return; const m = new THREE.Mesh(geo(o, 4), mats[k]); m.receiveShadow = true; G.add(m); }); const k = new THREE.Mesh(geo(c.k, 2), sm); k.renderOrder = 1; G.add(k);
    } this.cells = null;
  }
}

/** Dark where stone meets ground; in two countries something shines up out of the joints. */
function contact() {
  const m = new THREE.MeshBasicNodeMaterial(PREMULT), s = varying(attribute('st', 'vec2')), f = s.x, W = positionWorld.xz, is = k => step(abs(s.y.sub(k)), .4), n = texture(noiseTex, W.mul(.11).add(vec2(U.time.mul(.013), U.time.mul(-.009)))).r, n2 = texture(noiseTex, W.mul(.7)).g, dark = f.mul(f).mul(mix(float(.62), float(.8), is(FIRE))), beat = smoothstep(.4, .68, n.add(n2.sub(.5).mul(.3)));
  const lava = mix(vec3(.62, .045, .003), vec3(1.8, .5, .05), smoothstep(.6, 1, f).mul(beat)).mul(smoothstep(.35, 1, f)).mul(beat.mul(.9).add(.1)), star = mix(vec3(.34, .13, 1), vec3(1.25, .8, .3), smoothstep(.5, .62, texture(noiseTex, W.mul(.06)).g)).mul(smoothstep(.62, 1, f)).mul(beat.mul(.75).add(.25));
  m.colorNode = vec4(lava.mul(is(FIRE)).add(star.mul(is(ASTRAL)).mul(.55)).add(vec3(.02, .035, .08).mul(is(FROST)).mul(dark)), dark); return m;
}
/** The five signs of the storm country, four strokes each (x, y to x, y). */
const SIGNS = [[[-.12, -.36, -.12, .36], [-.12, -.32, .2, -.17], [-.12, -.08, .2, .07], [-.12, .36, .06, .27]], [[-.2, -.3, .2, -.3], [.2, -.3, -.2, .3], [-.2, .3, .2, .3], [.2, .3, -.2, -.3]], [[-.18, -.36, -.18, .36], [.18, -.36, .18, .36], [-.18, -.14, .18, .02], [-.18, .0, .18, .16]], [[-.14, -.36, -.14, .36], [-.14, -.36, .18, -.18], [.18, -.18, -.14, 0], [-.14, 0, .2, .34]], [[0, -.38, .24, 0], [.24, 0, 0, .38], [0, .38, -.24, 0], [-.24, 0, 0, -.38]]];
function material(kind) {
  const m = new THREE.MeshLambertNodeMaterial(), s = varying(attribute('st', 'vec4')), e = s.x, id = s.y, L = s.zw, W = positionWorld, w = W.xz, T = U.time, tx = (q, o) => texture(noiseTex, o ? q.add(o) : q);
  const g1 = tx(w.mul(3.9)), g2 = tx(w.mul(3.9), vec2(.022, -.026)), grain = g1.g.sub(g2.g).mul(2.2).add(g1.r.sub(.5).mul(.45)), n1 = tx(w.mul(.33), id.mul(7)).r, n2 = tx(w.mul(1.15), id.mul(3)).g, n3 = tx(w.mul(2.6)).r, up = smoothstep(.35, .8, normalWorld.y);
  const crackN = tx(w.mul(.29).add(vec2(n2.sub(.5).mul(.07))), id.mul(5)).r, crack = ridge(crackN, .009).mul(smoothstep(.5, .6, n1)), lip = ridge(tx(w.mul(.29).add(vec2(n2.sub(.5).mul(.07))).add(vec2(.004, -.005)), id.mul(5)).r, .008).mul(smoothstep(.5, .6, n1)), pits = smoothstep(.17, .08, g1.g), edge = smoothstep(.075, .012, e.add(n3.sub(.5).mul(.05))), rise = smoothstep(-.01, .045, W.y);
  const pick = (a, b, c) => mix(mix(a, b, smoothstep(.2, .6, id)), c, smoothstep(.75, .9, id)), wear = k => vec3(1).add(edge.mul(k)).mul(grain.mul(.55).add(1)).mul(n1.sub(.5).mul(.6).add(n2.sub(.5).mul(.45)).add(1)).mul(crack.mul(-.8).add(1)).mul(pits.mul(-.35).add(1)).add(lip.mul(.16)).max(.05);
  let c, glow = vec3(0), gloss = float(.05), power = float(24), sheenC = vec3(1, .74, .5), N = normalize(normalWorld.add(vec3(n2.sub(.5).mul(.35).add(grain.mul(.12)), 0, n3.sub(.5).mul(.35).add(grain.mul(.12))).mul(up)));
  if (kind === FROST) {
    c = pick(vec3(.115, .14, .19), vec3(.155, .18, .225), vec3(.1, .15, .2)).mul(wear(.35)); // blue-grey slate, snow blown over its rim and lying in its hollows
    const lie = n2.sub(.5).mul(.34).add(n3.sub(.5).mul(.1)).add(.085).sub(e).max(n1.sub(.565).add(n2.sub(.5).mul(.3))), thaw = scar(burnAt(w)), snow = smoothstep(0, .022, lie.sub(thaw.mul(.6))).mul(up), rim = smoothstep(-.035, 0, lie).mul(snow.oneMinus()).mul(up); c = c.mul(rim.mul(-.45).add(1)); c = mix(c, mix(vec3(.2, .29, .5), vec3(.56, .63, .75), smoothstep(0, .09, lie).mul(.75).add(grain.mul(.35)).add(.12).clamp(0, 1)), snow); const cam = U.player.xz.mul(.03), fl = smoothstep(.8, .84, tx(w.mul(1.9).add(U.player.xz.mul(.013))).b).mul(smoothstep(.6, .72, tx(w.mul(.37).sub(cam)).r)); glow = vec3(.7, .85, 1).mul(fl).mul(snow).mul(.9); sheenC = vec3(.7, .85, 1); c = c.mul(thaw.mul(-.4).add(1)); gloss = mix(float(.14).add(thaw.mul(.4)), float(.02), snow);
  } else if (kind === FIRE) {
    c = pick(vec3(.028, .024, .03), vec3(.05, .043, .047), vec3(.038, .026, .028)).mul(wear(1.1)); const ash = smoothstep(.55, .63, n1.add(n2.sub(.5).mul(.35)).add(grain.mul(.1))).mul(up); c = mix(c, vec3(.13, .118, .116).mul(grain.mul(.5).add(1)), ash.mul(.75)); // obsidian: glassy, ash in the dips, fire showing through the finest splits
    const beat = smoothstep(.42, .66, tx(w.mul(.09).add(vec2(T.mul(.012), T.mul(.01)))).r); glow = vec3(1.9, .42, .035).mul(crack).mul(beat.mul(.9).add(.15)).mul(up).add(vec3(.9, .16, .015).mul(rise.oneMinus()).mul(beat).mul(.8)); gloss = ash.oneMinus().mul(.3); power = float(46); sheenC = vec3(1, .62, .34);
  } else if (kind === STORM) {
    const bed = tx(vec2(w.x.mul(.16).add(w.y.mul(.07)), w.y.mul(1.1).sub(w.x.mul(.5))), id.mul(9)).r; c = pick(vec3(.07, .082, .11), vec3(.1, .112, .14), vec3(.082, .088, .102)).mul(wear(.6)).mul(smoothstep(.35, .62, bed).mul(.5).add(.75)); // split slate; one in five still carries a cut sign
    const r = length(L), a = atan(L.y, L.x), h1 = fract(id.mul(91.7)), g = floor(id.sub(.9).mul(50)).clamp(0, 4), seg = q => { const pa = L.sub(q.xy), ba = q.zw.sub(q.xy); return length(pa.sub(ba.mul(clamp(dot(pa, ba).div(dot(ba, ba)), 0, 1)))); }, sign = k => { let v = vec4(...SIGNS[0][k]); for (let n = 1; n < 5; n++) v = mix(v, vec4(...SIGNS[n][k]), step(n - .5, g)); return v; };
    let d = min(min(seg(sign(0)), seg(sign(1))), min(seg(sign(2)), seg(sign(3)))); d = min(d, abs(r.sub(.5)).add(step(.86, fract(a.mul(.955).add(h1))).mul(.2))); // one of five signs, in a broken ring
    const has = step(.9, id).mul(up), cut = smoothstep(.036, .02, d).mul(has), halo = smoothstep(.17, .02, d).mul(has).mul(smoothstep(.0, .09, e)), beat = sin(T.mul(1.1).add(id.mul(40))).mul(.28).add(.72), worn = smoothstep(.34, .5, n2.mul(.6).add(n1.mul(.4))); c = c.mul(cut.mul(-.8).add(1)); glow = vec3(.14, .85, 1.35).mul(cut.mul(worn.mul(.85).add(.15)).add(halo.mul(.09))).mul(beat).mul(.95); const inlay = smoothstep(.014, .006, abs(e.sub(.125))).mul(step(.7, id)).mul(step(id, .9)).mul(up); c = mix(c, vec3(.34, .165, .075).mul(grain.mul(.6).add(1)), inlay.mul(.85)); gloss = U.wet.mul(.55).add(.08).add(inlay.mul(.3)); power = float(38); sheenC = vec3(.62, .78, 1.1); c = c.mul(U.wet.mul(-.3).add(1));
  } else if (kind === ASTRAL) {
    const v = tx(w.mul(.21).add(vec2(n2.sub(.5).mul(.12), n3.sub(.5).mul(.05))), id.mul(4)).g, vein = ridge(v, .014).add(ridge(tx(w.mul(.5), id).r, .009).mul(.5)).mul(smoothstep(.35, .6, n1)); c = pick(vec3(.07, .064, .15), vec3(.105, .092, .2), vec3(.052, .056, .13)).mul(wear(.75)); c = c.add(vec3(.2, .17, .34).mul(vein).mul(up).mul(.6)); // night-blue marble, veined, a gold line let in along the edge; on some a constellation
    const line = smoothstep(.013, .006, abs(e.sub(.115))).mul(up).mul(step(.38, id)), gold = vec3(.62, .4, .13).mul(grain.mul(.8).add(1)); c = mix(c, gold, line.mul(smoothstep(.3, .48, n2)).mul(.9)); const cell = floor(id.mul(977)), at = k => vec2(fract(sin(cell.add(k * 17.3)).mul(437.5)).sub(.5).mul(1.15), fract(sin(cell.add(k * 31.7)).mul(271.9)).sub(.5).mul(.62)), P = [0, 1, 2, 3].map(at); let star = float(0), wire = float(0); P.forEach((q, i) => { const r = length(L.sub(q)); star = star.add(smoothstep(.034, .012, r)).add(smoothstep(.1, 0, r).pow(3).mul(.4)); if (i) { const A = P[i - 1], pa = L.sub(A), ba = q.sub(A); wire = wire.add(smoothstep(.013, .005, length(pa.sub(ba.mul(clamp(dot(pa, ba).div(dot(ba, ba).max(.001)), 0, 1)))))); } });
    const has = step(.72, id).mul(up).mul(smoothstep(.05, .14, e.add(.09))), tw = sin(T.mul(1.6).add(id.mul(50)).add(L.x.mul(4))).mul(.3).add(.75); glow = vec3(1.25, .86, .4).mul(star).mul(tw).add(vec3(.42, .25, 1.05).mul(wire.min(1))).mul(has).add(vec3(.24, .1, .7).mul(rise.oneMinus()).mul(.45)); gloss = float(.2).add(line.mul(.25)); power = float(40); sheenC = vec3(.86, .72, 1.1);
  } else { c = pick(vec3(.15, .15, .17), vec3(.22, .2, .185), vec3(.175, .165, .16)).mul(wear(.3)); const moss = smoothstep(.58, .66, n1.add(n2.sub(.5).mul(.4))).mul(up); c = mix(c, vec3(.06, .09, .03).mul(grain.mul(.8).add(1)), moss.mul(.7)); }
  c = c.mul(mix(vec3(.42, .4, .52), vec3(1), rise)); const nh = dot(N, normalize(normalize(vec3(-.62, 1, .42)).add(U.view))).max(0); m.colorNode = c.mul(canopy(W)); m.normalNode = transformDirection(N, cameraViewMatrix); m.emissiveNode = glow.add(shrineLight(W, N, c)).add(sheenC.mul(nh.pow(power)).mul(gloss).mul(edge.mul(.6).add(.7)).mul(crack.oneMinus())); return m;
}
