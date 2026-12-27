// Weather that follows the hero: rain and its rings, snow, ground mist, star motes; and the light of each country, blended as one walks.
import * as THREE from 'three/webgpu';
import { attribute, varying, positionGeometry, positionWorld, vec2, vec3, vec4, float, uniform, hash, instanceIndex, fract, mod, sin, cos, exp, length, smoothstep, mix, step, abs, texture, max } from 'three/tsl';
import { U, noiseTex, PREMULT, indoors } from '../engine/shaders.js';
import { biomeAt, wooded, TOWN } from './worldMap.js';
import { clamp, damp, lerp, rand, smooth } from '../engine/util.js';
const C = h => new THREE.Color(h);
/** What the light is like in each country. The first is the clearing as it always was. */
const LIGHT = {
  home: { sky: C(0x8a88e4), gnd: C(0x3c2f58), hemi: 1.3, sun: C(0xffe2a8), key: 2.1, fog: C(0x101a2b), near: 30, far: 60, open: 0, exp: 1.18, mist: .0, mistC: C(0x8a90b8), beam: C(0xffc890), ray: .8 },
  autumn: { sky: C(0xa891d8), gnd: C(0x5a3a3a), hemi: 1.32, sun: C(0xffd08a), key: 2.75, fog: C(0x2a1c22), near: 28, far: 58, open: .12, exp: 1.2, mist: .16, mistC: C(0xd89a62), beam: C(0xff9a4a), ray: 1 },
  frost: { sky: C(0x9ab8f0), gnd: C(0x3c5078), hemi: 1.3, sun: C(0xd4e2ff), key: 1.55, fog: C(0x3c5474), near: 24, far: 50, open: .82, exp: 1.08, mist: .34, mistC: C(0xa8c8ec), beam: C(0xa8ccff), ray: .8 },
  storm: { sky: C(0x7482ac), gnd: C(0x2a2e42), hemi: 1.42, sun: C(0xa9bce8), key: 1.2, fog: C(0x151c2b), near: 24, far: 50, open: .9, exp: 1.14, mist: .34, mistC: C(0x59688a), beam: C(0x7fa8ff), ray: .5 },
  astral: { sky: C(0x8a86dc), gnd: C(0x2e2450), hemi: 1.3, sun: C(0xd9c4ff), key: 1.75, fog: C(0x1a1038), near: 25, far: 52, open: .75, exp: 1.18, mist: .3, mistC: C(0x6a58b8), beam: C(0xa878ff), ray: 1 },
  town: { sky: C(0x9a8ce0), gnd: C(0x5a3c44), hemi: 1.4, sun: C(0xffcf8c), key: 2.4, fog: C(0x1a1a2c), near: 30, far: 60, open: .35, exp: 1.2, mist: .0, mistC: C(0xd8a070), beam: C(0xffb070), ray: .7 } };
const KEYS = ['hemi', 'key', 'near', 'far', 'open', 'exp', 'mist', 'ray'], COLS = ['sky', 'gnd', 'sun', 'fog', 'mistC', 'beam'];
export class Weather {
  constructor(scene, renderer, { hemi, key }) {
    Object.assign(this, { scene, renderer, hemi, key, flash: 0, flashN: 9, next: 6, amt: 0, gale: 0, galeT: 25 }); this.now = {}; for (const k of KEYS) this.now[k] = LIGHT.home[k]; for (const k of COLS) this.now[k] = LIGHT.home[k].clone(); this.w = { home: 1, autumn: 0, frost: 0, storm: 0, astral: 0, town: 0 }; this.still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const low = renderer.low, g = positionGeometry, T = U.time, i = float(instanceIndex), h = k => hash(i.mul(13).add(k)), P = U.player, Wv = U.weather, wrap = (v, L, o) => mod(v.sub(o), L).sub(L / 2).add(o), quad = new THREE.PlaneGeometry(2, 2), flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), add = (base, n, m, order) => { const q = new THREE.Mesh(Object.assign(new THREE.InstancedBufferGeometry(), { index: base.index, attributes: base.attributes, instanceCount: n }), m); if (order !== 4) m.positionNode = m.positionNode.sub(vec3(0, indoors(m.positionNode.xz).mul(U.houseCut.w).mul(60), 0)); q.frustumCulled = false; q.renderOrder = order; q.visible = false; scene.add(q); return q; };
    const center = (sx, sz, L, D) => [wrap(sx, L, P.x), wrap(sz, D, P.z.sub(1))];
    { // Rain: thin slanted streaks, brighter towards the falling end
      const m = new THREE.MeshBasicNodeMaterial(PREMULT), sp = h(1).mul(.35).add(1), y = fract(h(2).sub(T.mul(sp).mul(1.95))).mul(11), [x, z] = center(h(3).mul(30).add(y.mul(-.32)), h(4).mul(26), 30, 26), on = step(h(5), Wv.x), len = h(6).mul(.3).add(.42);
      m.positionNode = vec3(x.add(g.x.mul(.011)).add(g.y.mul(len).mul(-.32)), y.add(g.y.mul(len)).add(.1), z).mul(on).add(vec3(0, on.oneMinus().mul(-60), 0)); const v = varying(g.xy), br = varying(h(7).mul(.5).add(.5)); m.colorNode = vec4(vec3(.42, .54, .78).mul(smoothstep(1, 0, abs(v.x))).mul(smoothstep(-1, -.2, v.y.negate())).mul(br).mul(.34), 0); this.rain = add(quad, low ? 900 : 1500, m, 7);
      const s = new THREE.MeshBasicNodeMaterial(PREMULT), t = fract(T.mul(h(11).mul(.5).add(1.5)).add(h(12))), k = T.mul(h(11).mul(.5).add(1.5)).add(h(12)).floor(), hx = hash(i.mul(31).add(k.mod(64).mul(7))), hz = hash(i.mul(17).add(k.mod(64).mul(11)).add(5)), [X, Z] = center(hx.mul(26), hz.mul(22), 26, 22), r = t.oneMinus().mul(t.oneMinus()).oneMinus().mul(.24).add(.02); // where a drop lands, a ring
      s.positionNode = vec3(X.add(g.x.mul(r)), .035, Z.add(g.z.mul(r))); const d = varying(g.xz).length(), a = varying(t.oneMinus().mul(step(h(13), Wv.x))); s.colorNode = vec4(vec3(.45, .56, .8).mul(smoothstep(.13, 0, abs(d.sub(.82))).add(smoothstep(.12, 0, abs(d.sub(.45))).mul(.5)).add(smoothstep(.2, .05, d).mul(step(t, .2)).mul(2))).mul(a).mul(.42), 0); this.rings = add(flat, low ? 220 : 360, s, 3);
    }
    { // Snow: soft flakes near and far, each with its own dance
      const m = new THREE.MeshBasicNodeMaterial(PREMULT), sp = h(1).mul(.05).add(.07), y = fract(h(2).sub(T.mul(sp))).mul(9), w = T.mul(h(8).mul(.8).add(.5)).add(h(9).mul(30)), [x, z] = center(h(3).mul(30).add(T.mul(h(10).mul(.5).add(.5))).add(sin(w).mul(.55)), h(4).mul(26).add(cos(w.mul(.8)).mul(.45)), 30, 26), s = h(6).pow(3).mul(.045).add(.018);
      m.positionNode = vec3(x, y.sub(step(Wv.y, h(5)).mul(60)), z).add(vec3(g.x, g.y.mul(.64), g.y.mul(-.77)).mul(s)); const r = varying(g.xy).length(); m.colorNode = vec4(vec3(.82, .9, 1), 1).mul(smoothstep(1, .25, r)).mul(varying(h(7).mul(.4).add(.45)).mul(smoothstep(0, .5, varying(y)))); this.snow = add(quad, low ? 850 : 1300, m, 7);
    }
    { // Star motes: slow, rising, now and then flaring into a four-pointed glint
      const m = new THREE.MeshBasicNodeMaterial(PREMULT), y = fract(h(2).add(T.mul(h(1).mul(.02).add(.018)))).mul(5.5), w = T.mul(h(8).mul(.4).add(.25)).add(h(9).mul(30)), [x, z] = center(h(3).mul(28).add(sin(w).mul(.9)), h(4).mul(25).add(cos(w.mul(.7)).mul(.9)), 28, 25), tw = sin(T.mul(h(5).mul(2).add(1.2)).add(h(6).mul(40))).mul(.5).add(.5).pow(3);
      m.positionNode = vec3(x, y.sub(step(Wv.w, h(12)).mul(60)), z).add(vec3(g.x, g.y.mul(.64), g.y.mul(-.77)).mul(h(7).mul(.09).add(.07))); const v = varying(g.xy), r = length(v), ray = exp(abs(v.x).mul(-16)).mul(exp(abs(v.y).mul(-3.4))).add(exp(abs(v.y).mul(-16)).mul(exp(abs(v.x).mul(-3.4)))), hue = varying(h(11)); m.colorNode = vec4(mix(vec3(.55, .3, 1), vec3(.4, .85, 1), smoothstep(.45, .6, hue)).mul(exp(r.mul(r).mul(-14)).mul(1.5).add(ray.mul(varying(tw)).mul(.9)).mul(smoothstep(1, .6, r))), 0); this.motes = add(quad, low ? 240 : 380, m, 7);
    }
    { // Embers: gold and orange, climbing in slow spirals, cooling to red as they rise
      this.ash = uniform(0); const m = new THREE.MeshBasicNodeMaterial(PREMULT), life = fract(h(2).add(T.mul(h(1).mul(.05).add(.055)))), w = T.mul(h(8).mul(1.1).add(.6)).add(h(9).mul(30)), [x, z] = center(h(3).mul(28).add(sin(w).mul(.5)).add(life.mul(3.4)), h(4).mul(25).add(cos(w.mul(.83)).mul(.45)), 28, 25), sz = h(7).pow(2).mul(.04).add(.022), k = sin(T.mul(h(5).mul(5).add(3)).add(h(6).mul(40))).mul(.3).add(.7).mul(smoothstep(0, .08, life)).mul(smoothstep(1, .55, life));
      m.positionNode = vec3(x, life.mul(6).add(.05).sub(step(this.ash, h(12)).mul(60)), z).add(vec3(g.x, g.y.mul(.64), g.y.mul(-.77)).mul(sz.mul(3))); const r = length(varying(g.xy)); m.colorNode = vec4(mix(mix(vec3(1.5, .16, .02), vec3(1.9, .7, .12), varying(h(11))), vec3(1, .1, .02), varying(life)).mul(exp(r.mul(r).mul(-26)).mul(1.7).add(exp(r.mul(-5)).mul(.16)).mul(smoothstep(1, .6, r))).mul(varying(k)), 0); this.embers = add(quad, low ? 170 : 280, m, 7);
    }
    { // Mist lying along the ground, two sheets sliding over each other
      this.mist = uniform(0); this.mistC = uniform(new THREE.Color()); const m = new THREE.MeshBasicNodeMaterial(PREMULT), W = positionWorld, lay = varying(i), f = W.xz.sub(P.xz), n1 = texture(noiseTex, W.xz.mul(.021).add(vec2(T.mul(.0065), T.mul(.002))).add(lay.mul(.37))).r, n2 = texture(noiseTex, W.xz.mul(.063).add(vec2(T.mul(-.009), T.mul(.006))).add(lay.mul(.21))).g, k = smoothstep(.42, .82, n1.mul(.68).add(n2.mul(.42))).mul(smoothstep(3, 9, length(f)).mul(.62).add(.38)).mul(smoothstep(16.5, 12, abs(f.x).max(abs(f.y)))).mul(this.mist);
      m.positionNode = vec3(g.x.mul(17).add(P.x), i.mul(.62).add(.4), g.z.mul(17).add(P.z)); m.colorNode = vec4(this.mistC.mul(k).mul(.5), k.mul(.44)); this.fogs = add(flat, 2, m, 4);
    }
  }
  /** 0..1 for every country the hero stands in or near; the rest is the old forest. */
  weigh(x, z) {
    const w = this.w, [f, s, a] = biomeAt(x, z), t = smooth(26, 17, Math.hypot(x - TOWN.x, z - TOWN.z)), h = Math.max(smooth(27, 17, Math.hypot(x, z))), rest = clamp(1 - f - s - a - t - h), au = rest * smooth(66, 39, wooded(x, z)); Object.assign(w, { frost: f, storm: s, astral: a, town: t, autumn: au, home: h + rest - au }); return w;
  }
  update(dt, t, x, z, g, W) {
    const title = g?.state === 'title', S = g?.rig.show, w = this.weigh(title ? S.site?.x ?? 0 : x, title ? S.site?.z ?? 0 : z), air = S?.air || 0, n = this.now, jump = this.snap, k = jump ? 1 : 1 - Math.exp(-1.7 * dt); this.snap = false; let sum = 0; for (const id in w) sum += w[id]; const lit = this.acc ||= { c: Object.fromEntries(COLS.map(q => [q, new THREE.Color()])) };
    for (const q of KEYS) { let v = 0; for (const id in w) v += LIGHT[id][q] * w[id]; n[q] += (v / sum - n[q]) * k; } for (const q of COLS) { const c = lit.c[q].setRGB(0, 0, 0); for (const id in w) { const L = LIGHT[id][q], m = w[id] / sum; c.r += L.r * m; c.g += L.g * m; c.b += L.b * m; } n[q].lerp(c, k); }
    // Showers come and go; nothing falls in a straight line for long
    const ease = v => v * v * (3 - 2 * v), wave = (p, o) => ease(clamp(.5 + .62 * Math.sin(t / p + o) + .2 * Math.sin(t / p * 2.7 + o * 3))), V = U.weather.value, a = jump ? 1 : 1 - Math.exp(-.9 * dt), rain = w.storm * (.38 + .62 * wave(13, 1)), snow = w.frost * (.3 + .7 * wave(11, 0));
    if ((this.galeT -= dt) < 0) { this.gale = this.gale ? 0 : 1; this.galeT = this.gale ? rand(7, 10) : rand(22, 38); } const leaf = title ? .3 : .3 * (1 - w.frost - w.storm * .6 - w.astral * .7) + w.autumn * (.3 + this.gale * .4);
    V.x += (rain - V.x) * a; V.y += (snow - V.y) * a; V.z += (Math.max(0, leaf) - V.z) * a; V.w += (w.astral - V.w) * a; U.wet.value += (Math.max(w.storm * .9, 0) - U.wet.value) * a * .7; U.open.value = n.open; if (!title) U.gust.value = damp(U.gust.value, this.still ? 0 : clamp(w.autumn * this.gale * (.55 + .3 * Math.sin(t * .9)) + w.storm * (.3 + .3 * wave(4, 2)) + snow * .16), 1.6, dt);
    this.rain.visible = this.rings.visible = V.x > .01; this.snow.visible = V.y > .01; this.motes.visible = V.w > .01; this.ash.value += (w.autumn - this.ash.value) * a; this.embers.visible = this.ash.value > .01 && !title; this.mist.value = n.mist * (.8 + .2 * Math.sin(t * .13)); this.mistC.value.copy(n.mistC); this.fogs.visible = n.mist > .03 && !title;
    // Lightning a long way off, thunder some time after
    if (w.storm > .5 && g && g.state === 'play' && (this.next -= dt) < 0) { this.next = rand(6, 15); this.flashN = 0; const far = rand(.5, 2.4), S = g.sound; if (S.on) { S.hiss(420, 60, rand(1.8, 3), .3 / (1 + far * .5), { type: 'lowpass', a: .12, at: far, wet: .9 }); S.tone(58, 30, 1.8, .16 / (1 + far * .4), { a: .1, at: far, wet: .7 }); } } this.flashN += dt; const f = this.flashN; this.flash = this.still ? 0 : f < .07 ? 1 : f < .13 ? .15 : f < .2 ? .75 : Math.max(0, .75 * Math.exp(-(f - .2) * 7) - .003);
    const F = this.flash; this.hemi.color.copy(n.sky).lerp(C1, F * .6); this.hemi.groundColor.copy(n.gnd); this.hemi.intensity = n.hemi * (1 + F * 1.3); this.key.color.copy(n.sun).lerp(C1, F * .7); this.key.intensity = n.key + F * 2.3; this.scene.fog.color.copy(n.fog); this.scene.fog.near = n.near + air * .35; this.scene.fog.far = n.far + air; this.scene.background.copy(n.fog).multiplyScalar(.75).lerp(C1, F * .08); this.renderer.toneMappingExposure = n.exp; U.beam.value.set(n.beam.r, n.beam.g, n.beam.b, title || g?.world?.houses?.in ? 0 : n.ray); U.beamAt.value.set(x, z); U.sky.value.copy(n.sky).multiplyScalar(.14 + F * .8);
    // The sound of it: rain in short overlapping breaths, wind in the open
    if (g?.sound.on && g.state === 'play' && (this.amt -= dt) < 0) { this.amt = .7; const S = g.sound; if (V.x > .06) S.hiss(2600, 2200, 1.5, .045 * V.x, { q: .35, a: .5, wet: .1 }); const wd = V.y * .5 + U.gust.value; if (wd > .12) S.hiss(rand(260, 420), rand(300, 620), 1.9, .05 * wd, { q: .9, a: .8, to: 240, wet: .4 }); if (V.w > .3 && Math.random() < .25) { const q = [880, 1108, 1318, 1660][Math.random() * 4 | 0]; S.tone(q, q, 2.2, .012, { a: .3, wet: 1 }); } }
  }
}
const C1 = C(0xcfe0ff);
