// Wells of blood-red and star-blue water: living liquid in a stone ring, motes rising, one deep drink at a time.
import * as THREE from 'three/webgpu';
import { Fn, attribute, varying, positionGeometry, vec2, vec3, vec4, float, length, atan, smoothstep, mix, sin, cos, exp, fract, texture } from 'three/tsl';
import { U, noiseTex, PREMULT, FOUNT } from '../engine/shaders.js';
import { instanced, G, S } from '../engine/vfx.js';
import { abs, dot, normalize } from 'three/tsl';
import { TAU, rand, damp } from '../engine/util.js';
import { place, roadAt } from './worldMap.js';
// The first seven pairs were set out in the old, smaller land; the rest stand where the roads have grown long. The wide roads push them a little aside.
export const WELLS = [...[[-3.6, 38.5, 0], [4.6, 38.5, 1], [-45.4, -12.6, 0], [-38.6, -12.6, 1], [38.6, -8.6, 0], [45.2, -8.6, 1], [-64.5, 26, 0], [-67.6, 19.4, 1], [-45.2, -65.1, 0], [-51.8, -62.3, 1], [57.2, -60.4, 0], [50.8, -63.6, 1], [67.3, 33.4, 0], [70.7, 27, 1]].map(([x, z, m]) => [...place(x, z), m]),
  [-63.5, -57, 0], [-52.5, -57, 1], [55, -56, 0], [67, -58, 1], [9.5, -90.5, 0], [16.5, -90, 1], [43.5, 63, 0], [48.5, 72, 1], [-72, 41.5, 0], [-62, 52.5, 1], [-34.5, -3.5, 0], [-33, -12.5, 1]].map(([x, z, mana]) => { for (let n = 0; n < 30 && roadAt(x, z) < 3.15; n++) { const e = .4, a = roadAt(x + e, z) - roadAt(x - e, z), b = roadAt(x, z + e) - roadAt(x, z - e), l = Math.hypot(a, b) || 1; x += a / l * .2; z += b / l * .2; } return { x, z, mana, cd: 0, full: 1 }; }).concat([[-20.5, -411.5, 0], [-7.5, -411.5, 1]].map(([x, z, mana]) => ({ x, z, mana, y: 34, cd: 0, full: 1 }))); // the last two stand high on the mountain
const REST = 60, HUE = [0xff4a5c, 0x5aa2ff], CSS = ['#ff9aa2', '#a8ccff'];
export class Wells {
  constructor(group, { kit, solid, pool, glows }) {
    const I = this.I = instanced(new THREE.CircleGeometry(.88, 40).rotateX(-Math.PI / 2), WELLS.length, 8); WELLS.forEach((w, i) => { kit.put(w.mana ? 'wellM' : 'wellH', w.x, w.y || 0, w.z); solid({ x: w.x, z: w.z, r: 1.22, h: .7 }); pool(w.x, w.z, 1.9); I.a.set([w.x, .74 + (w.y || 0), w.z, i * .37, w.mana, 1, 1, 0], i * 8); });
    const m = new THREE.MeshBasicNodeMaterial(), a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), p = varying(positionGeometry.xz), T = U.time, B = varying(b), sd = varying(a.w);
    m.positionNode = vec3(positionGeometry.x.mul(b.z).add(a.x), a.y.sub(b.y.oneMinus().mul(.34)).add(sin(T.mul(1.6).add(positionGeometry.x.mul(5)).add(a.w.mul(9))).mul(.012)), positionGeometry.z.mul(b.z).add(a.z));
    m.colorNode = Fn(() => { // two sheets of noise wound round the middle against each other
      const r = length(p).div(.88).toVar(), an = atan(p.y, p.x), full = B.y, wind = (k, sp) => { const q = an.add(r.oneMinus().mul(k)).add(T.mul(sp)); return vec2(cos(q), sin(q)).mul(r.mul(.3)).add(sd); };
      const n1 = texture(noiseTex, wind(3.4, .55)).r, n2 = texture(noiseTex, wind(5.2, .85).mul(2.1).add(n1.mul(.12))).g, n3 = texture(noiseTex, wind(2.2, .3).mul(3.3)).b, fil = smoothstep(.1, .012, n1.sub(n2).abs()).toVar(), body = smoothstep(.25, .8, n1.mul(.6).add(n2.mul(.5)));
      const deep = mix(vec3(.13, .003, .016), vec3(.006, .022, .16), B.x), mid = mix(vec3(.75, .035, .07), vec3(.05, .24, .95), B.x), hot = mix(vec3(1.25, .2, .17), vec3(.18, .62, 1.35), B.x);
      const c = mix(deep, mid, body).add(hot.mul(fil).mul(.75)).add(hot.mul(exp(r.mul(r).mul(-14))).mul(.8)).add(hot.mul(smoothstep(.72, .9, n3)).mul(.28)).toVar(); c.addAssign(hot.mul(smoothstep(.045, .0, fract(r.mul(1.5).sub(T.mul(.22))).sub(.5).abs())).mul(.14).mul(r.oneMinus()));
      { // light nets at two depths, foam lapping at the ring, sparks of sky on the ripples
        const lean = U.view.xz.mul(-.5), w = p.add(sd), net = (q, t) => smoothstep(.07, 0, abs(texture(noiseTex, q.add(t)).r.sub(texture(noiseTex, q.mul(1.23).sub(t).add(.4)).g))).pow(1.6), lo = net(w.add(lean.mul(.5)).mul(.42), vec2(T.mul(.03), T.mul(.021))), hi = net(w.add(lean.mul(.12)).mul(.75), vec2(T.mul(-.035), T.mul(.03))), bub = texture(noiseTex, w.mul(1.5)), lap = smoothstep(.3, .95, sin(r.oneMinus().mul(24).sub(T.mul(3.5)).add(bub.r.mul(4)))).mul(smoothstep(.62, .95, r)).mul(smoothstep(.38, .6, bub.g)), nn = normalize(vec3(n1.sub(n2).mul(1.1).add(bub.g.sub(.5).mul(.5)), 1, n2.sub(.5).mul(1.1).add(bub.r.sub(.5).mul(.5)))), hv = normalize(normalize(vec3(-.62, 1, .42)).add(U.view)); c.addAssign(hot.mul(lo.mul(.32).add(hi.mul(.24)))); c.assign(mix(c, hot.mul(.35).add(vec3(.5, .58, .66)), lap.mul(.6))); c.addAssign(vec3(1.2, 1.1, 1).mul(dot(nn, hv).max(0).pow(160)).mul(1.1)); }
      c.mulAssign(smoothstep(1, .84, r).mul(.72).add(.28)); c.addAssign(vec3(.5, .55, .7).mul(smoothstep(.6, .78, texture(noiseTex, p.mul(.35).add(vec2(T.mul(.03), sd))).r)).mul(.16)); return vec4(c.mul(full.mul(.9).add(.1)), 1);
    })();
    const q = new THREE.Mesh(I.g, m); q.frustumCulled = false; group.add(q); for (const w of WELLS) glows.push([w.x, .95 + (w.y || 0), w.z, 1.7, w.mana ? 2 : 1]); glows.push([FOUNT.x, FOUNT.y, FOUNT.z, 2, 2]);
  }
  reset() { for (const w of WELLS) { w.cd = 0; w.full = 1; } this.dirty = true; }
  near(x, z) { return WELLS.find(w => (w.x - x) ** 2 + (w.z - z) ** 2 < 5.8); }
  label(w) { return w.cd > 0 ? `The water is rising. ${Math.ceil(w.cd)} s` : w.mana ? 'Drink from the Sapphire Well: full magic' : 'Drink from the Crimson Well: full health'; }
  drink(g, w) {
    const P = g.player, need = w.mana ? g.charge < 100 : P.hp < P.max; if (w.cd > 0) { g.sound.play('deny'); return; } if (!need) { g.hud.toast(w.mana ? 'Your magic is already full' : 'You are already in full health'); return; }
    w.cd = REST; const c = HUE[w.mana], fx = g.fx; g.sound.play('heal'); g.sound.play('ready'); g.sound.hiss?.(500, 1500, .7, .12, { q: 1.4, a: .05, to: 380 }); if (w.mana) { g.addCharge(100 / g.stats.charge); g.hud.callout(P.x, 2.4, P.z, 'Magic restored', CSS[1]); } else { P.hp = P.max; g.hud.callout(P.x, 2.4, P.z, 'Health restored', CSS[0]); }
    fx.decal(G.SIGIL, P.x, P.z, 2.1, 1.1, c); fx.wave(w.x, w.z, 3.2, .7, c, .6); fx.light(P.x, 1.4, P.z, c, 26, .7); for (let i = 0; i < 26; i++) { const k = i / 26; g.after(k * .42, () => { const a = k * 9, r = 1.1 * (1 - k * .5); fx.embers(P.x + Math.cos(a) * r, .1 + k * 2, P.z + Math.sin(a) * r, 2, i % 3 ? c : 0xffffff, { speed: .4, up: 1.8, g: -.4, life: 1, size: .036, drag: .8 }); }); }
    for (let i = 0; i < 14; i++) fx.embers(w.x + rand(-.5, .5), .8, w.z + rand(-.5, .5), 1, c, { speed: 1.6, up: rand(2.5, 5), g: 9, life: .9, size: .04 });
  }
  update(dt, t, fx, px, pz) {
    let ch = this.dirty; this.dirty = false; WELLS.forEach((w, i) => { if (w.cd > 0) w.cd -= dt; const f = w.cd > 0 ? Math.max(.06, 1 - w.cd / REST) * .9 : 1, o = w.full; w.full = damp(w.full, f, w.cd > REST - 2 ? 4 : 1.5, dt); if (Math.abs(w.full - o) > 1e-4) { this.I.a[i * 8 + 5] = w.full; ch = true; }
      if (fx && Math.abs(w.x - px) < 15 && Math.abs(w.z - pz) < 13 && Math.random() < dt * 11 * w.full) { const a = rand(TAU), r = rand(.7); fx.embers(w.x + Math.cos(a) * r, .85 + (w.y ? w.y - U.lift.value : 0), w.z + Math.sin(a) * r, 1, Math.random() < .25 ? 0xffffff : HUE[w.mana], { dir: a + 1.6, cone: .3, speed: .35, up: rand(.7, 1.5), g: -.12, life: rand(1.6, 2.6), size: rand(.018, .034), drag: .5, i: 1.7 }); } });
    if (ch) this.I.buf.needsUpdate = true;
  }
}
