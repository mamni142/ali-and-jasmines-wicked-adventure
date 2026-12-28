// The things one remembers of a country: a wonder or two standing off the road, and the small growth that fills the ground between.
// All of it goes through the kit, so only what is near the hero is ever sent to the graphics card.
import * as THREE from 'three/webgpu';
import { M, V, rock, slab, tube, facet } from './props.js';
import { mass, talus, boulder } from './sculpt.js';
import { rng, noise3, TAU, lerp, clamp } from '../engine/util.js';
import { HALF, SIZE, TOWN, HEARTS, CLEARINGS, WOOD, wooded, walk, roadAt, biomeAt, heightAt } from './worldMap.js';
import { WELLS } from './wells.js';
import { stoneKind, FIRE } from './flagstones.js';
import { greatsword } from './colossi.js';
const { sin, cos, PI } = Math, range = (n, f) => Array.from({ length: n }, (_, i) => f(i)), round = (rx, rz) => (a, q) => [cos(a) * rx * q, sin(a) * rz * q];
const DUSK = 0x4c4774, GOLD = 0xb8862e, ICE = 0x8fc6ee;
const spike = (B, x, y, z, h, r, rx, rz, c, glow, turn = 0) => { const m = M(x, y, z, rx, turn, rz); B.add(facet(new THREE.CylinderGeometry(r * .72, r, h * .7, 6, 1).translate(0, h * .35, 0), m, 6), null, c, { flat: 1, glow, vary: .2 }).add(facet(new THREE.ConeGeometry(r * .72, h * .3, 6, 1).translate(0, h * .85, 0), m, 6), null, new THREE.Color(c).lerp(new THREE.Color(0xffffff), .2), { flat: 1, glow: glow * 1.1, vary: .2 }); };
/** A leaf or blade that bends: root to tip, flat, with a fold along the middle. */
const frond = (B, x, z, yaw, len, wide, lift, c, o = {}) => { const g = new THREE.PlaneGeometry(1, 1, 2, 9), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getY(i) + .5, s = p.getX(i) * 2, saw = o.saw ? .55 + .45 * (Math.round(u * 9) % 2) : 1, w = wide * sin(Math.min(1, u * .92 + .08) * PI) ** .7 * saw; p.setXYZ(i, s * w, (o.y || 0) + lift * sin(u * PI * .62) - u * u * len * .28 + Math.abs(s) * w * .4, u * len); } B.add(g, M(x, 0, z, 0, yaw), c, { glow: o.glow || .01, vary: .2, paint: (X, Y, Z, a, b, d, k, q) => { const u = clamp(Math.hypot(X - x, Z - z) / len, 0, 1), v = .5 + u * .65; return [q.r * v, q.g * v, q.b * v, o.glow || .01]; } }); };

export function defineWonders(kit) {
  // Emberwoods: a root as thick as a house, risen out of the ground in a bow; the fire inside shows where the bark split
  kit.part('w_root', B => {
    B.add(tube([V(-2.9, -.5, .2), V(-2.3, 1.5, 0), V(-.7, 3.1, -.15), V(1.1, 2.9, .1), V(2.4, 1.3, .1), V(2.9, -.5, -.1)], .62, .4, 40, 16, .5), null, 0x4a3026, { bark: 1, disp: .1, freq: 1.6, seed: 3 });
    B.add(tube([V(-2.2, 1.1, .5), V(-1.4, 2.4, .6), V(.2, 2.9, .5), V(1.7, 2.1, .5), V(2.6, .2, .6)], .2, .12, 26, 9, .4), null, 0x6a4632, { bark: 1, disp: .04, seed: 8 });
    for (const [a, b, c] of [[[-2.4, .9, -.4], [-3.2, .3, -.9], [-4.1, -.2, -1.1]], [[2.4, .8, .3], [3.3, .3, .9], [4, -.2, 1.5]], [[-2.5, .5, .5], [-3, .1, 1.3], [-3.5, -.2, 2]], [[2.3, .7, -.4], [2.9, .2, -1.2], [3.5, -.2, -1.8]]]) B.add(tube([V(...a), V(...b), V(...c)], .3, .07, 12, 9, .3), null, 0x2c1e19, { bark: 1, disp: .05 });
    { const bow = new THREE.CatmullRomCurve3([V(-2.9, -.5, .2), V(-2.3, 1.5, 0), V(-.7, 3.1, -.15), V(1.1, 2.9, .1), V(2.4, 1.3, .1), V(2.9, -.5, -.1)]), R = rng(77); for (let q = 0; q < 9; q++) { const t0 = .12 + q * .087, up = .25 + R() * .9, P = range(6, i => { const t = t0 + i * .022, p = bow.getPoint(t), n = bow.getTangent(t), k = lerp(.62, .4, t) * 1.0 + .015, a = up + (R() - .5) * .35; return V(p.x - n.y * cos(a) * k, p.y + n.x * cos(a) * k, p.z + sin(a) * k); }); B.add(tube(P, .036, .012, 14, 6), null, 0xff3a04, { glow: 1.5, vary: .3 }); } }
    for (let i = 0; i < 7; i++) { const a = PI * (.2 + i * .1), h = .5 + (i % 3) * .3; B.add(tube([V(cos(a) * 2.5, sin(a) * 2.9 - .4, .2), V(cos(a) * 2.5 + .06, sin(a) * 2.9 - .5 - h * .5, .25), V(cos(a) * 2.5, sin(a) * 2.9 - .5 - h, .2)], .03, .012, 6, 5), null, 0x3a2820, { bark: 1 }); if (i % 2) B.add(new THREE.SphereGeometry(.12, 12, 9), M(cos(a) * 2.5, sin(a) * 2.9 - .6 - h, .2, 0, 0, 0, 1, 1.3, 1), 0xff6a10, { glow: 1.5 }); }
  }, { reach: 5 });
  // Frostveil: a sword some giant left standing, ice grown up its blade
  kit.part('w_sword', B => {
greatsword(B, M(0, -.35, 0, .1, .35, -.16, .82));
    const R = rng(17); for (let i = 0; i < 13; i++) { const a = i * 2.4, q = .3 + Math.sqrt(i / 13) * .95; spike(B, cos(a) * q, -.08, sin(a) * q * .9, 1.6 - q * .75 + R() * .5, .2 - q * .07, sin(a) * (.12 + q * .3), -cos(a) * (.12 + q * .3), i % 2 ? 0x5aa6dc : ICE, .26, a); }
    talus(B, M, rng(18), round(1.9, 1.5), 16, [0x9cb6d2, 0x86a0c0], .08);
  }, { reach: 4 });
  // Stormcrag: a standing stone the storm keeps in the air, in three pieces, bound by bronze
  kit.part('w_rod', B => {
    B.add(mass({ seed: 210, columns: [[0, 0, .95, .8, .04], [.7, .4, .5, .45], [-.65, .35, .5, .4]], joints: [[.3, .1, .07, .24], [1.7, -.1, .06, .2]], bed: .34, out: .07, rough: .08, cell: .13, tilt: [.05, .04] }), null, 0x6a7088, { moss: .2 }); talus(B, M, rng(211), round(1.7, 1.4), 22, [0x7a8098, 0x857f8a], .1);
    [[1.75, .92, .9, .05], [2.85, .78, .8, -.09], [3.9, .56, .95, .07]].forEach(([y, w, h, t], i) => { B.add(slab(w, h, w * .85, .09), M(t, y, 0, t, i * .22, t), i % 2 ? 0x7c7682 : 0x6a7088, { disp: .045, freq: 2.3, seed: i * 5, moss: .1 }); for (const q of [-1, 0, 1]) B.add(slab(.045, .34 - Math.abs(q) * .08, .02, .006), M(t + q * w * .24, y + q * .06, w * .43 + .015, t, i * .22, q * .5), 0x6adcff, { glow: 1.6, vary: 0 }); });
    [[1.25, .72], [2.34, .62], [3.38, .5]].forEach(([y, r], i) => B.add(new THREE.TorusGeometry(r, .045, 8, 40), M(0, y, 0, PI / 2 + .12 * (i - 1), .1), 0x9a6a34, {}).add(new THREE.CylinderGeometry(.07, .07, .3, 8), M(0, y, 0), 0x9fe8ff, { glow: 1.7 }));
    B.add(new THREE.ConeGeometry(.09, 1.1, 8), M(.07, 4.9, 0), 0xb07a3a, {}).add(new THREE.SphereGeometry(.1, 12, 9), M(.07, 5.45, 0), 0xc8f4ff, { glow: 1.8 });
  }, { reach: 5 });
  // The drowned observatory: half a great brass circle still stands in the ground, its stars still lit
  kit.part('w_dial', B => {
    const arc = (r, t, w, a0, a1, m, c, o = {}) => { const n = 46, g = new THREE.TorusGeometry(r, t, 6, n, a1 - a0); g.rotateZ(a0); g.scale(1, 1, w); B.add(g, m, c, o); }, m = M(0, .25, 0, -.16, .3, .1);
    arc(2.35, .13, 1.7, -.1, PI * .93, m, GOLD, { disp: .012, freq: 5 }); arc(1.72, .07, 1.5, .1, PI * .8, m.clone().multiply(M(0, .1, 0, 0, .75)), 0x9a7434, { disp: .008 }); arc(2.35, .035, 1, 0, PI * .9, m.clone().multiply(M(0, 0, .22)), 0xffe2a0, { glow: .8 });
    for (let i = 0; i < 12; i++) { const a = .1 + i / 12 * PI * .84; B.add(slab(.05, i % 3 ? .2 : .36, .3, .01), m.clone().multiply(M(cos(a) * 2.12, sin(a) * 2.12, 0, 0, 0, a - PI / 2)), 0xd0a050, {}); if (i % 3 === 0) B.add(new THREE.OctahedronGeometry(.11, 0), m.clone().multiply(M(cos(a) * 2.6, sin(a) * 2.6, 0)), 0xfff0c0, { glow: 1.6 }); }
    B.add(new THREE.IcosahedronGeometry(.42, 3), M(.1, 1.45, 0), 0x6a4ad8, { disp: .03, glow: .55 }).add(new THREE.TorusGeometry(.66, .022, 6, 44), M(.1, 1.45, 0, 1.2, .3), 0xffd890, { glow: .9 });
    for (const [x, z, r, s] of [[-2.2, .1, .3, 1], [2.1, -.1, -.4, .9], [-.4, .7, .8, .6], [1, .8, 1.4, .5]]) B.add(slab(1.05 * s, .55 * s, .85 * s, .09), M(x, .14 * s, z, .1, r, .08), s > .8 ? DUSK : 0x5e5888, { disp: .04, moss: .25, seed: x * 3 });
  }, { reach: 4 });
  // The old wood: a carved face, sunk to the chin, that somebody still brings candles
  kit.part('w_face', B => {
    const g = new THREE.SphereGeometry(1, 60, 44), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = clamp(z * 1.6, 0, 1), ax = Math.abs(x), G = (a, b, r) => Math.exp(-((ax - a) ** 2 + (y - b) ** 2) / (r * r)); let d = f * (.17 * Math.exp(-(x * x) / .012 - (y + .02) ** 2 / .07) + .12 * Math.exp(-((y - .34 - ax * .12) ** 2) / .006) * (ax < .62) - .17 * G(.3, .17, .16) + .07 * G(.42, -.13, .2) - .1 * Math.exp(-((y + .4) ** 2) / .0035) * (ax < .33) + .06 * Math.exp(-((y + .3) ** 2) / .004) * (ax < .28)); const k = 1 + d; p.setXYZ(i, x * k * 1.12, y * k * 1.42, z * k * 1.0); }
    B.at = M(0, .12, 0, -.42); B.add(g, M(0, .85, 0, -.2, 0, .07), 0x6f7186, { disp: .025, freq: 3.4, moss: .55 }); B.add(slab(1.7, .34, 1.5, .1), M(.02, 2.0, -.22, -.2, .05, .07), 0x7a7488, { disp: .04, moss: .6 }); for (let i = 0; i < 5; i++) B.add(slab(.3, .42 - Math.abs(i - 2) * .07, .3, .05), M((i - 2) * .36, 2.3 - Math.abs(i - 2) * .05, -.22, -.2, 0, .07), 0x6f7186, { disp: .025, moss: .4, seed: i });
    for (const q of [-1, 1]) B.add(new THREE.SphereGeometry(.075, 10, 8), M(q * .34 - .07, 1.23, .77), 0x7fffd0, { glow: 1.2 });
    B.at = null; [[-.95, 1.25, .2], [-.72, 1.5, .13], [.6, 1.3, .24], [.86, 1.1, .16], [.1, 1.42, .14]].forEach(([x, z, h]) => B.add(new THREE.CylinderGeometry(.055, .065, h, 9), M(x, h / 2, z), 0xe6d8b8, {}).add(new THREE.ConeGeometry(.026, .1, 7), M(x, h + .06, z), 0xffc060, { glow: 2 })); talus(B, M, rng(33), round(1.6, 1.3), 18, [0x6f7186, 0x85776f], .08);
  }, { reach: 3 });
  // Undergrowth
  kit.part('fern', B => { const R = rng(5); for (let i = 0; i < 10; i++) frond(B, 0, 0, i / 10 * TAU + R() * .3, .5 + R() * .22, .075, .3 + R() * .14, i % 3 ? 0x2f5f42 : 0x3d7048, { saw: 1 }); }, { reach: 1, shadow: false, soft: 1 });
  kit.part('bracken', B => { const R = rng(6); for (let i = 0; i < 9; i++) frond(B, 0, 0, i / 9 * TAU + R() * .3, .5 + R() * .25, .08, .3 + R() * .12, [0xa84a1c, 0xc06a20, 0x7a3418][i % 3], { saw: 1 }); }, { reach: 1, shadow: false, soft: 1 });
  kit.part('twigs', B => { const R = rng(7); for (let i = 0; i < 6; i++) { const a = R() * TAU, x = (R() - .5) * .6, z = (R() - .5) * .5, l = .22 + R() * .3; B.add(tube([V(x, .03, z), V(x + cos(a) * l * .5, .07 + R() * .04, z + sin(a) * l * .5), V(x + cos(a + .3) * l, .03, z + sin(a + .3) * l)], .02, .008, 6, 5), null, i % 2 ? 0x4b362a : 0x6a4c36, { bark: 1 }); } for (let i = 0; i < 4; i++) { const s = .04 + R() * .05; B.add(rock(s, 1), M((R() - .5) * .8, s * .4, (R() - .5) * .7, R(), R(), 0, 1, .7, 1), 0x6f7186, {}); } }, { reach: 1, shadow: false });
  kit.part('rime', B => { const R = rng(9); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = Math.sqrt(i / 9) * .28; spike(B, cos(a) * q, -.02, sin(a) * q, .12 + R() * .2, .028, sin(a) * .5, -cos(a) * .5, i % 2 ? 0xcfeaff : ICE, .3, a); } }, { reach: 1, shadow: false, soft: 1 });
  kit.part('fulgur', B => { const R = rng(10); for (let i = 0; i < 5; i++) { const a = i * 1.35, l = .28 + R() * .24, x = cos(a) * .08, z = sin(a) * .08; B.add(tube([V(x, -.03, z), V(x + cos(a) * l * .3, l * .5, z + sin(a) * l * .3), V(x + cos(a + .8) * l * .5, l, z + sin(a + .8) * l * .5)], .035, .012, 7, 6), null, 0x4a5068, { disp: .008, freq: 9 }).add(new THREE.SphereGeometry(.02, 6, 5), M(x + cos(a + .8) * l * .5, l, z + sin(a + .8) * l * .5), 0x8fe8ff, { glow: 1.6 }); } }, { reach: 1, shadow: false });
  kit.part('tiles', B => { const R = rng(11); for (let i = 0; i < 6; i++) { const s = .1 + R() * .14; B.add(slab(s * 1.4, .06, s, .012), M((R() - .5) * .9, .03, (R() - .5) * .8, (R() - .5) * .3, R() * 6, (R() - .5) * .3), i % 3 ? 0x5e5888 : GOLD, { disp: .008 }); } B.add(new THREE.OctahedronGeometry(.05, 0), M(.1, .12, .1), 0xffe6a8, { glow: 1.3 }); }, { reach: 1, shadow: false });
}

const KIND = (x, z) => { const [f, s, a] = biomeAt(x, z); return f > .5 ? 'frost' : s > .5 ? 'storm' : a > .5 ? 'astral' : wooded(x, z) < WOOD + 6 ? 'autumn' : 'old'; };
const WONDER = { autumn: ['w_root', 5, 1.5], frost: ['w_sword', 6, 1.25], storm: ['w_rod', 6, 1.15], astral: ['w_dial', 5, 2.1], old: ['w_face', 7, 1.35] };
const GROWTH = { autumn: ['bracken', 'twigs', 'bracken'], frost: ['rime', 'rime', 'twigs'], storm: ['fulgur', 'twigs', 'twigs'], astral: ['tiles', 'tiles', 'fulgur'], old: ['fern', 'fern', 'twigs'] };
/** Last of all: into the gaps the rest has left. */
export function sowWonders({ tile, kit, solid, houses, wares, stones, low, first }) {
  const R = rng(4242), taken = [], tall = [...kit.parts].filter(([n]) => /^(trunk|char|pine|spire|cliff|mono|pillar|arch|snag|relic|shard)/.test(n)).flatMap(([, p]) => p.list), big = [...kit.parts].filter(([n]) => !/^(aster|caps|heather|frostbell|starbloom)$/.test(n)).flatMap(([, p]) => p.list.map(l => [l[0], l[2], p.reach > 1 ? 1.1 * l[3] : .5])), free = (x, z, m) => !big.some(q => Math.abs(q[0] - x) < q[2] + m && Math.hypot(q[0] - x, q[1] - z) < q[2] + m), left = Object.fromEntries(Object.entries(WONDER).map(([k, w]) => [k, w[1]]));
  const large = [...kit.parts].filter(([, p]) => p.reach > 1).flatMap(([, p]) => p.list.map(l => [l[0], l[2], Math.min(2.2, p.reach * .5) * l[3]]));
  first?.({ taken, tall, free: (x, z, m) => !large.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + m) });
  for (let i = 0; i < 54000 && Object.values(left).some(Boolean); i++) {
    const x = (R() - .5) * (SIZE - 24), z = (R() - .5) * (SIZE - 24), k = KIND(x, z); if (!left[k]) continue; const [n, , r] = WONDER[k], d = walk(x, z), rd = roadAt(x, z);
    if (d > -1 || rd < 3.6 + r || rd > 10 || Math.hypot(x, z) < 25 || Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.r + 3 || HEARTS.some(h => Math.hypot(x - h.x, z - h.z) < h.r + 2.5) || WELLS.some(w => Math.hypot(x - w.x, z - w.z) < 4 + r) || CLEARINGS.some(s => Math.hypot(x - s.x, z - s.z) < s.r + r) || houses.under(x, z, 3) || !free(x, z, r) || tall.some(q => Math.abs(q[0] - x) < r + 2.6 && q[2] - z > -1.5 && q[2] - z < 8.5) || taken.some(t => Math.hypot(t[0] - x, t[1] - z) < 24)) continue;
    taken.push([x, z]); left[k]--; const yaw = (R() - .5) * .7, s = .95 + R() * .15, l = [x, heightAt(x, z), z]; kit.put(n, ...l, s, yaw, { cap: k === 'frost' ? 1 : k === 'autumn' && stoneKind(x, z) === FIRE ? 2 : 0 });
    if (n === 'w_root' || n === 'w_dial') { const w = n === 'w_root' ? 2.6 : 2.2; for (const q of [-1, 1]) solid({ x: x + cos(yaw) * w * q * s, z: z - sin(yaw) * w * q * s, r: .75, h: 2.5 }); if (n === 'w_dial') solid({ x, z, r: .55, h: 2 }); } else solid({ x, z, r: r * .85, h: 3 }); big.push([x, z, r + 1]); tile(x, z).pools.push([x, l[1], z, r * 1.7]);
  }
  const grid = new Set(), n = low ? 14000 : 32000; for (let i = 0; i < n; i++) {
    const x = (R() - .5) * (SIZE - 10), z = (R() - .5) * (SIZE - 10), d = walk(x, z), k = KIND(x, z), c = noise3(x * .16, 21, z * .16), key = (x / 1.1 | 0) + ',' + (z / 1.1 | 0); if (d > 2 || c < (d > -1.6 ? -.4 : -.1) || grid.has(key) || taken.some(t => t[2] && Math.hypot(t[0] - x, t[1] - z) < t[2]) || Math.hypot(x, z) < 23 || roadAt(x, z) < 2.4 || stones.at(x, z) || wares.under(x, z) || houses.under(x, z, .6) || Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.r || HEARTS.some(h => Math.hypot(x - h.x, z - h.z) < 11.4)) continue;
    grid.add(key); const g = GROWTH[k][R() * 3 | 0]; kit.put(stoneKind(x, z) === FIRE && g === 'bracken' && R() < .4 ? 'twigs' : g, x, heightAt(x, z), z, .75 + R() * .6, R() * TAU, { cap: g === 'rime' ? 2 : 0 });
  }
  return taken;
}
/** Spores over the glowing mushrooms near the hero: they rise, hang a while and are gone. */
export class Spores {
  constructor(kit) { this.kit = kit; this.near = []; this.t = 0; }
  update(dt, fx, px, pz) {
    if (!fx) return; if ((this.t -= dt) < 0) { this.t = .7; this.near = [['moonbell', 0x7fffe0], ['violetcap', 0xd09aff]].flatMap(([n, c]) => (this.kit.parts.get(n)?.list || []).filter(l => Math.abs(l[0] - px) < 12 && Math.abs(l[2] - pz) < 9).map(l => [l[0], l[1], l[2], c])); }
    const n = this.near.length; if (!n || Math.random() > dt * Math.min(16, n * 2.2)) return; const [x, y, z, c] = this.near[Math.random() * n | 0], a = Math.random() * TAU, r = Math.random() * .4; fx.embers(x + cos(a) * r, y + .3, z + sin(a) * r, 1, c, { speed: .1, up: .28, g: -.03, life: 2.4 + Math.random() * 1.8, size: .012 + Math.random() * .014, drag: .4 });
  }
}
