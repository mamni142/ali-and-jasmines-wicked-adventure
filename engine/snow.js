// Deep snow that remembers. A sheet of 48 x 48 m lies round the hero, wrapped like a carpet on a roller so it never has to be moved: soles, hems, falling bodies and blasts press into it,
// the snow they drive out stands up along the edge, and the wind slowly fills it all again. The ground reads it for height, light and colour.
import * as THREE from 'three/webgpu';
import { Fn, If, attribute, varying, positionGeometry, texture, uniform, uv, vec2, vec3, vec4, float, fract, abs, max, step, smoothstep, length, mix, dot, exp } from 'three/tsl';
import { U, noiseTex, grainTex } from './shaders.js';
import { S } from './vfx.js';
import { biomeAt, roadAt } from '../world/worldMap.js';
import { EDGE, CROWN, peakAt, bridgeAt } from '../world/peak.js';
import { clamp, damp, rand, smooth, TAU } from './util.js';
const N = 768, SPAN = 48, MAX = 420, HEAL = 14, on = uniform(0), at = uniform(new THREE.Vector2());
const rt = new THREE.RenderTarget(N, N, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: false }); rt.texture.wrapS = rt.texture.wrapT = THREE.RepeatWrapping; rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter;
/** How deep a full step goes and how high the snow stands beside it. */
export const DEEP = .22, BERM = .13;
const tap = p => texture(rt.texture, p.div(SPAN)).level(float(0)).rg, tall = q => q.g.mul(q.r.oneMinus()).mul(BERM).sub(q.r.mul(DEEP));
/** x, z slope of the trodden snow; z how pressed it is; w how much is thrown up here. All 0 where nobody has walked. */
export const trailAt = xz => Fn(() => { const o = vec4(0).toVar(), d = abs(xz.sub(at)).toVar(); If(on.greaterThan(.5).and(max(d.x, d.y).lessThan(22)), () => { const a = tap(xz).toVar(), h = tall(a), k = smoothstep(22, 20, max(d.x, d.y)); o.assign(vec4(h.sub(tall(tap(xz.add(vec2(.075, 0))))).div(.075), h.sub(tall(tap(xz.add(vec2(0, .075))))).div(.075), a.r, a.g.mul(a.r.oneMinus())).mul(k)); }); return o; })().toVar();
/** How far the surface itself has moved, for a mesh fine enough to follow. */
export const sunkAt = xz => { const d = abs(xz.sub(at)); return tall(tap(xz)).mul(smoothstep(22, 20, max(d.x, d.y))).mul(on); };
/** Paint for trodden snow: glacier blue where it is packed, bright crumbs along the rim. */
export const trodden = (c, t, W, k = float(1)) => {
  const g = texture(grainTex, W.mul(1.7)).r, g2 = texture(grainTex, W.mul(.63).add(.4)).g, p = t.z.mul(k), b = t.w.mul(k), sun = dot(t.xy, vec2(-.62, .42)).mul(k).clamp(-1, 1), l = dot(c, vec3(.3, .5, .2)), cool = mix(vec3(.6, .67, .75), vec3(.29, .56, .98), smoothstep(.15, .9, p)).mul(l.mul(1.25)); /* packed snow is only a little colder than the rest; light and shade do the work */
  return { c: mix(c, cool, p.mul(.35)).mul(p.mul(-.3).add(1)).mul(sun.mul(.24).add(1)).mul(g.sub(.5).mul(p.add(b)).mul(.34).add(1)).add(vec3(.15, .165, .185).mul(smoothstep(.08, .5, b)).mul(g.mul(.5).add(.6))), n: vec3(t.x.add(g.sub(.5).mul(p.add(b)).mul(.35)), 0, t.y.add(g2.sub(.5).mul(p.add(b)).mul(.35))).mul(k).mul(.95), e: vec3(.75, .88, 1).mul(b).mul(smoothstep(.74, .82, texture(noiseTex, W.mul(2.3).add(U.player.xz.mul(.017))).b)).mul(.7) };
};
/** Snow lying on whoever stands out in it, one figure for every foe; each hero has its own. */
export const coat = uniform(0);
/** 0..1: is there deep snow under this spot? Not on bridges, laid stone or swept ice. */
export const deepAt = (x, z) => { if (z < EDGE) { if (bridgeAt(x, z) > -99) return 0; const c = Math.hypot(x - CROWN.x, z - CROWN.z); if (c < 18) return 0; return z < -354 ? smooth(-.6, .4, peakAt(x, z)) * .8 : 1; } const f = biomeAt(x, z)[0]; return f < .5 ? 0 : smooth(.5, .8, f) * smooth(.8, 2, roadAt(x, z)); };

export class SnowField {
  constructor(g) {
    this.g = g; this.n = 0; this.live = 0; this.healT = 0; this.last = new Map(); this.blow = 0; this.squall = 0; this.shedT = new Map(); this.gustT = 1; this.clean = true; this.fresh = [];
    const sc = this.scene = new THREE.Scene(), q = new THREE.PlaneGeometry(2, 2), ig = Object.assign(new THREE.InstancedBufferGeometry(), { index: q.index, attributes: { position: q.attributes.position, uv: q.attributes.uv, normal: q.attributes.normal } }); this.a = new Float32Array(MAX * 8); const buf = this.buf = new THREE.InstancedInterleavedBuffer(this.a, 8).setUsage(THREE.DynamicDrawUsage); ig.setAttribute('i0', new THREE.InterleavedBufferAttribute(buf, 4, 0)); ig.setAttribute('i1', new THREE.InterleavedBufferAttribute(buf, 4, 4)); this.ig = ig;
    const fm = new THREE.NodeMaterial(), off = abs(fract(uv().flipY().sub(at.div(SPAN)).add(.5)).sub(.5)), keep = this.keep = uniform(1); fm.vertexNode = vec4(positionGeometry.xy, 0, 1); fm.fragmentNode = vec4(vec3(keep.mul(step(max(off.x, off.y), .472))), 1); Object.assign(fm, { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, fog: false, toneMapped: false }); this.fade = new THREE.Mesh(q, fm); this.fade.frustumCulled = false; this.fade.renderOrder = 0;
    const m = new THREE.NodeMaterial(), i0 = attribute('i0', 'vec4'), i1 = attribute('i1', 'vec4'), l = positionGeometry.xy.mul(1.8), w = vec2(l.x.mul(i0.z), l.y.mul(i0.w)), p = vec2(w.x.mul(i1.x).add(w.y.mul(i1.y)), w.y.mul(i1.x).sub(w.x.mul(i1.y))).div(SPAN).add(i0.xy); m.vertexNode = vec4(p.x.mul(2).sub(1), float(1).sub(p.y.mul(2)), 0, 1); const e = varying(l), W = varying(p.mul(SPAN)), k = varying(i1.zw), d = length(e).add(texture(noiseTex, W.mul(.9)).level(float(0)).r.sub(.5).mul(.34)); const lump = texture(noiseTex, W.mul(.41).add(.2)).level(float(0)).g; m.fragmentNode = vec4(exp(d.mul(d).mul(-1.7)).sub(.03).max(0).mul(k.x), exp(d.sub(1.12).div(.3).pow(2).negate()).mul(lump.mul(1.1).add(.35)).min(1).mul(k.y), 0, 1); Object.assign(m, { side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, fog: false, toneMapped: false }); this.marks = new THREE.Mesh(ig, m); this.marks.frustumCulled = false; this.marks.renderOrder = 1; sc.add(this.fade, this.marks); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  /** Press an oval into the snow: half as wide as rx, as long as rz along yaw; `deep` 0..1, `up` how much stands up round it. */
  press(x, z, rx, rz = rx, yaw = 0, deep = 1, up = deep, ice = 0) {
    const P = this.g.player; if (Math.abs(x - P.x) > 21 || Math.abs(z - P.z) > 21) return 0; const s = ice || deepAt(x, z); if (s < .05) return 0; const c = Math.cos(yaw), q = Math.sin(yaw), R = Math.max(rx, rz) * 1.8, u = x / SPAN - Math.floor(x / SPAN), v = z / SPAN - Math.floor(z / SPAN), e = R / SPAN;
    for (const a of u < e ? [0, 1] : u > 1 - e ? [0, -1] : [0]) for (const b of v < e ? [0, 1] : v > 1 - e ? [0, -1] : [0]) { if (this.n >= MAX) return s; this.a.set([u + a, v + b, rx, rz, c, q, deep * s, up * s], this.n++ * 8); } return s;
  }
  /** Whoever walks leaves a furrow; whoever flies past low, a scratch. The mark hangs a little way behind, as if on a string, so it rounds every corner. */
  drag(o, r, deep, up, lag = Math.min(.42, r * 1.25)) {
    const l = this.last.get(o); if (!l) { this.last.set(o, { x: o.x, z: o.z, sx: o.x, sz: o.z, n: this.tick }); return; } l.n = this.tick; const D = Math.hypot(o.x - l.x, o.z - l.z); if (D > 5) { l.x = l.sx = o.x; l.z = l.sz = o.z; return; } const N1 = Math.max(1, Math.ceil(D / .12)), x0 = l.px ?? o.x, z0 = l.pz ?? o.z; l.px = o.x; l.pz = o.z;
    for (let i = 1; i <= N1; i++) { const hx = x0 + (o.x - x0) * i / N1, hz = z0 + (o.z - z0) * i / N1, d = Math.hypot(hx - l.x, hz - l.z); if (d <= lag) continue; const k = (d - lag) / d; l.x += (hx - l.x) * k; l.z += (hz - l.z) * k; const e = Math.hypot(l.x - l.sx, l.z - l.sz); if (e < r * .34) continue; this.press(l.x, l.z, r * (.94 + .12 * Math.sin((l.x + l.z) * 2.1)), r * 1.05, Math.atan2(l.x - l.sx, l.z - l.sz), deep, up); l.sx = l.x; l.sz = l.z; }
  }
  /** A sole set down: the print, the powder it kicks loose and the sound of it. */
  step(x, z, yaw = 0, k = 1, own = true) {
    if (z < EDGE && bridgeAt(x, z) > -99) { this.press(x, z, .15 * k, .24 * k, yaw, .9, 0, 1); this.g.sound.crunch?.(own ? .6 : .2, k * .6); return true; }
    const s = this.press(x, z, .125 * k, .24 * k, yaw, 1, .55); if (s < .3) return false; const g = this.g, y = g.world.floor(x, z), n = own ? 7 : 3; if (own || Math.random() < .5) { g.fx.embers(x, y + .06, z, n, 0xeaf5ff, { speed: 1.3 * k, up: 1.9, g: 6, life: .55, size: .024 }); g.fx.sprite(S.SMOKE, x, y + .1, z, .26 * k, .55, 0xe6f0ff, { vy: .5, vx: -Math.sin(yaw) * .5, vz: -Math.cos(yaw) * .5, grow: .9, a: .2 }); } g.sound.crunch?.(own ? 1 : .35, k); return true;
  }
  /** Something bursts: a bowl with a wall round it. */
  crater(x, z, r) { const s = this.press(x, z, r * .72, r * .72, rand(TAU), 1, 1); if (s > .3 && r > .7) { const g = this.g, y = g.world.floor(x, z); for (let i = 0; i < Math.min(8, 2 + r * 2); i++) { const a = rand(TAU); g.fx.sprite(S.SMOKE, x + Math.cos(a) * r * .5, y + .25, z + Math.sin(a) * r * .5, rand(.4, .8), rand(.7, 1.2), 0xe6f0ff, { vx: Math.cos(a) * rand(1, 2.6), vz: Math.sin(a) * rand(1, 2.6), vy: rand(.5, 1.4), grow: 1.2, a: .24 }); } g.fx.embers(x, y + .15, z, Math.min(26, 8 + r * 7 | 0), 0xeaf5ff, { speed: 2.4 * r ** .5, up: 4.2, g: 9, life: .9, size: .032 }); } }
  deep(x, z) { return deepAt(x, z); }
  /** How far a body sinks where it stands. */
  sink(x, z) { return deepAt(x, z) * (z < EDGE ? .15 : .05); }
  /** Boughs let go of what they carry. */
  shake(x, z, r, k = 1) {
    const g = this.g, T = g.t; let n = 0; for (const p of g.world.pines || []) { if (n > 2) break; if (Math.abs(p[0] - x) > r + 1.8 || Math.hypot(p[0] - x, p[2] - z) > r + 1.8 || T - (this.shedT.get(p) ?? -99) < 9) continue; this.shedT.set(p, T); n++; const s = p[3], y = p[1] - U.lift.value, X = p[0], Z = p[2];
      for (let i = 0; i < 15; i++) { const h = rand(.9, 4.2) * s, q = (1 - h / (5 * s)) * 1.7 * s, a = rand(TAU); g.after(rand(.35), () => g.fx.sprite(S.SMOKE, X + Math.cos(a) * q, y + h, Z + Math.sin(a) * q + .3, rand(.45, .95) * s, rand(1, 1.7), 0xeaf2ff, { vy: rand(-2.6, -1), vx: rand(-.3, .5) + U.gust.value * 1.6, grow: 1.1, a: .34 * k })); } g.fx.embers(X, y + 2.4 * s, Z + .4, 34, 0xf2f8ff, { speed: 1.9, up: .4, g: 5, life: 1.3, size: .036 }); g.after(.55, () => { this.press(X, Z + 1.1 * s, 1.3 * s, .8 * s, 0, .28, 1); g.sound.hiss?.(700, 240, .5, .07, { q: .5, a: .04, wet: .3 }); }); }
    return n;
  }
  /** Is there warmth here? */
  warm(x, z) { const W = this.g.world; if (W.houses.now) return 1; return W.fires?.near(x, z, 3.8) ? 1 : 0; }
  dress(o, dt, snowing, own) {
    const u = o?.rig?.u?.coat; if (!u || o.id === 'peak') return; const C = o.act, fire = C && C.fl > .45 && (o.el === 0 || o.g?.player?.el === 0 && own), hot = fire || this.warm(o.x, o.z), v = u.value; u.value = hot ? Math.max(0, v - dt / .9) : snowing > .05 ? Math.min(1, v + dt * (.35 + .65 * Math.min(1, snowing)) / 20) : Math.max(0, v - dt / 30);
    if (o.dashT > 0) u.value = Math.max(0, u.value - dt * 1.2); if (hot && v > .06) { o.steam = (o.steam || 0) + dt * 26 * Math.min(1, v + .3); while (o.steam > 1) { o.steam--; this.g.fx.sprite(S.SMOKE, o.x + rand(-.22, .22), rand(1, 1.75), o.z + rand(-.15, .15), rand(.16, .3), rand(.7, 1.2), 0xdfeaf2, { vy: rand(.7, 1.3), vx: rand(-.1, .25), grow: .8, a: .24 }); } if (!o.fizz) { o.fizz = true; this.g.sound.hiss?.(3200, 1400, .9, .035, { q: .5, a: .05, wet: .3 }); } } else if (v > .25) o.fizz = false;
  }
  update(dt) {
    const g = this.g, P = g.player, play = g.state === 'play', here = g.state !== 'title' && !g.world.houses.now && (deepAt(P.x, P.z) > .02 || P.z < -196 || biomeAt(P.x, P.z)[0] > .25); this.tick = (this.tick || 0) + 1; const snowing = here ? U.weather.value.y : 0; coat.value = damp(coat.value, Math.min(.85, snowing * 1.1), .12, dt); const M = g.coop?.mate; this.dress(P, dt, snowing, true); if (M) this.dress(M, dt, snowing, false);
    on.value = here ? 1 : 0; if (!here) { this.n = 0; return; } if (Math.hypot(P.x - at.value.x, P.z - at.value.y) > 8) { this.clean = true; this.last.clear(); } at.value.set(P.x, P.z); if (!play) return;
    for (const h of M ? [P, M] : [P]) if (!h.dead && !(h.lev > .1)) { const d = h.dashT > 0; this.drag(h, d ? .44 : .3, d ? .95 : .4, d ? 1 : .8); if (d && Math.random() < dt * 60) g.fx.sprite(S.SMOKE, h.x + rand(-.3, .3), .15, h.z + rand(-.3, .3), rand(.3, .55), .7, 0xeaf3ff, { vy: rand(.8, 1.6), grow: 1.2, a: .26 }); }
    for (const e of g.enemies.list) { if (e.gone || e.air || (e.lift || 0) > .45 || /wisp|bat|harpy|wraith|watcher/.test(e.kind || '')) continue; const r = Math.min(1.1, (e.r || .4) * (e.boss ? .85 : .62)), was = this.last.get(e), l0 = was && was.sx; this.drag(e, r, e.boss || r > .5 ? 1 : .75, 1); if (was && was.sx !== l0 && r > .4 && !e.dead) { was.walk = (was.walk || 0) + 1; if (was.walk % 3 === 0) this.step(e.x, e.z, e.yaw || 0, 1 + r, false); } }
    for (const p of g.spells.proj) if (!p.dead && p.y < 1.3) this.drag(p, .16 + (p.size || .3) * .16, .32, .5); if (this.tick % 240 === 0) for (const [o, l] of this.last) if (this.tick - l.n > 200) this.last.delete(o);
    if (U.gust.value > .5 && (this.gustT -= dt) < 0) { this.gustT = rand(.9, 2.2); const L = (g.world.pines || []).filter(p => Math.abs(p[0] - P.x) < 15 && Math.abs(p[2] - P.z) < 11); if (L.length) { const p = L[Math.random() * L.length | 0]; this.shake(p[0], p[2], .1, .8); } }
  }
  /** Lays this frame's marks on the sheet. */
  draw(r, dt) {
    if (!on.value) return; this.healT += dt; const heal = this.healT > .12 || this.clean; if (!this.n && !heal) return; this.fade.visible = heal; if (heal) { this.keep.value = this.clean ? 0 : Math.exp(-this.healT / HEAL); this.healT = 0; this.clean = false; } this.ig.instanceCount = this.n; this.marks.visible = this.n > 0; if (this.n) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * 8); this.buf.needsUpdate = true; }
    const T = r.getRenderTarget(), M = r.getMRT(), c = r.autoClear; r.setMRT(null); r.setRenderTarget(rt); r.autoClear = !this.born; this.born = true; r.render(this.scene, this.cam); r.autoClear = c; r.setRenderTarget(T); r.setMRT(M); this.n = 0;
  }
}
