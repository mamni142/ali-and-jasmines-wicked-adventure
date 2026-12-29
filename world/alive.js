// What stands about and does not break still answers: a blow rocks it on its foot, crystal chips and rings, iron throws sparks, a brazier coughs up embers, an open book sheds pages. Left alone, each keeps up a little life of its own.
import { rand, TAU } from '../engine/util.js';
import { Grid } from './worldMap.js';
const { sin, cos, hypot, exp } = Math;
const KIND = {
  ice: { r: .6, h: 1.1, as: 'gem', c: 0x9fe4ff }, gems: { r: .62, h: 1.1, as: 'gem', c: 0xc890ff }, icelamp: { r: .36, h: 1.45, as: 'gem', c: 0x8ae4ff }, astrolabe: { r: .48, h: 1.4, as: 'gem', c: 0xc890ff, iron: 1 }, totem: { r: .44, h: 1.9, as: 'gem', c: 0x6ab8ff },
  rack: { r: .85, h: .9, as: 'iron', c: 0xffc27a }, anvil: { r: .5, h: .7, as: 'iron', c: 0xffc27a }, pylon: { r: .42, h: 1.6, as: 'iron', c: 0x9ad2ff }, brazier: { r: .5, h: .95, as: 'fire', c: 0xff8a32, iron: 1 }, firebasket: { r: .55, h: 1.4, as: 'fire', c: 0xff8a32, iron: 1 }, obsidian: { r: .55, h: .7, as: 'fire', c: 0xff6a1c },
  firewood: { r: .8, h: .6, as: 'wood', c: 0x8a6038 }, woodpile: { r: .8, h: .6, as: 'wood', c: 0x6a5f5c }, stakes: { r: .95, h: .8, as: 'wood', c: 0x6a5a5c }, crates: { r: .9, h: .8, as: 'wood', c: 0x8a6038 }
};
export class Alive {
  constructor(kit, houses) {
    this.kit = kit; this.grid = new Grid(); this.list = []; this.on = new Set(); const tops = kit.parts.get('astroTop')?.list || [];
    for (const name in KIND) for (const l of kit.parts.get(name)?.list || []) { const K = KIND[name], u = { name, K, l, x: l[0], z: l[2], s: l[3], yaw: l[4], r: K.r * l[3], t: 9, n: 0, top: name === 'astrolabe' ? tops.find(q => q[0] === l[0] && q[2] === l[2]) : null }; if (l[1] > 1) continue; this.list.push(u); this.grid.add(u); }
    for (const h of houses.all) for (const [a, y, b] of h.plan.books || []) { const [x, z] = h.at(a, b), u = { K: { h: y + .15, as: 'book', c: 0xffd28a }, x, z, y: y * h.s, s: 1, r: .5, t: 9, n: 0 }; this.list.push(u); this.grid.add(u); }
  }
  /** Something struck here. */
  knock(g, x, z, r) {
    for (const u of this.grid.near(x, z)) { const d = hypot(u.x - x, u.z - z); if (u.t < .42 || d > r + u.r + .1 || this.on.size > 5) continue; const up = u.y === undefined ? 0 : u.y - (g.player.fy || 0); if (Math.abs(up) > 1.6) continue; if (u.y === undefined && g.player.fy > 1.5) continue; u.n = u.t < 4 ? u.n + 1 : 1; u.t = 0; u.dx = (u.x - x) / (d || 1); u.dz = (u.z - z) / (d || 1); if (u.l) this.on.add(u); this.answer(g, u, up, Math.min(1, .5 + r * .35)); }
  }
  answer(g, u, up, k) {
    const fx = g.fx, K = u.K, y = (u.y === undefined ? K.h * u.s * .6 : up + .15), dir = Math.atan2(u.dz, u.dx), S = g.sound, X = u.x - u.dx * u.r * .6, Z = u.z - u.dz * u.r * .6;
    if (K.as === 'gem') { const big = u.n > 2; if (big) u.n = 0; fx.shards(X, y, Z, big ? 16 : 6, K.c, { speed: big ? 5 : 3, up: big ? 6 : 3.6, size: big ? .11 : .07, glow: .55, life: 1.4 }); fx.embers(X, y, Z, big ? 16 : 7, K.c, { speed: 3, up: 3, g: 4, life: .8, size: .022, kind: 2 }); fx.light(u.x, y, u.z, K.c, big ? 22 : 12, .32); S.play(big ? 'shatter' : 'chip', .06); }
    if (K.as === 'iron' || K.iron) { fx.embers(X, y, Z, 10 * k | 0, K.c, { speed: 5, up: 3.2, g: 13, life: .4, size: .018 }); S.play('clank', .08); }
    if (K.as === 'fire') { fx.embers(u.x, K.h * u.s, u.z, 22 * k | 0, K.c, { dir, cone: .8, speed: 3.6, up: 5, g: 6, life: 1, size: .03 }); fx.light(u.x, K.h * u.s + .3, u.z, K.c, 20, .35); fx.puff(u.x, K.h * u.s + .3, u.z, .4, 0x4a3c38, 2, .15); }
    if (K.as === 'wood') { fx.shards(X, y, Z, 7 * k | 0, K.c, { speed: 3, up: 3.6, size: .075, life: 1.3 }); fx.puff(X, y * .6, Z, .3, 0x6b5a48, 2, .15); }
    if (K.as === 'book') { for (let i = 0; i < 7; i++) fx.shards(u.x, y, u.z, 1, 0xe6d2a2, { speed: 1.4, up: 3.4, size: .1, life: 1.6 }); fx.embers(u.x, y + .1, u.z, 9, K.c, { speed: 1, up: 1.6, g: -.4, life: 1.2, size: .018 }); }
  }
  update(g, dt) {
    for (const u of this.list) if (u.t < 9) u.t += dt;
    if (this.on.size) { const dirty = new Set(); for (const u of this.on) { const done = u.t > .75, a = done ? 0 : exp(-u.t * 6.5), w = sin(u.t * 38) * a, m = u.K.as === 'gem' ? .5 : 1; u.l[0] = u.x + u.dx * w * .035 * m; u.l[2] = u.z + u.dz * w * .035 * m; u.l[4] = u.yaw + sin(u.t * 31) * a * .07 * m; dirty.add(u.name); if (u.top) { u.top[0] = u.l[0]; u.top[2] = u.l[2]; u.top[4] = u.yaw + (done ? 0 : sin(u.t * 11) * a * 1.1); dirty.add('astroTop'); } if (done) this.on.delete(u); } for (const n of dirty) this.kit.redraw(n); }
    // Idle: motes circling the crystals, sparks off the coals, now and then a gleam along an edge of steel
    const P = g.player; if ((this.wait = (this.wait || 0) - dt) > 0) return; this.wait = .09; if (!this.seen || hypot(P.x - this.sx, P.z - this.sz) > 2) { this.sx = P.x; this.sz = P.z; this.seen = this.list.filter(u => Math.abs(u.x - P.x) < 13 && Math.abs(u.z - P.z) < 10); } const u = this.seen[Math.random() * this.seen.length | 0]; if (!u || (u.y === undefined) !== !(P.fy > 1.5)) return; const K = u.K, fx = g.fx, a = rand(TAU), q = u.r * rand(.7, 1.15);
    if (K.as === 'gem') fx.embers(u.x + cos(a) * q, K.h * u.s * rand(.25, 1), u.z + sin(a) * q, 1, K.c, { dir: a + 1.75, cone: .1, speed: .75, up: .32, g: -.1, drag: .5, life: 1.7, size: .017 }); else if (K.as === 'fire') fx.embers(u.x + cos(a) * .15, K.h * u.s + .1, u.z + sin(a) * .15, 1, K.c, { speed: .4, up: 1.6, g: -.5, drag: .7, life: 1.4, size: .018 }); else if (K.as === 'iron' && Math.random() < .3) fx.embers(u.x + rand(-.6, .6) * u.r, K.h * u.s * rand(.5, 1.1), u.z + .15, 1, 0xfff0d0, { speed: 0, up: .02, g: 0, life: .45, size: .035, kind: 2 }); else if (K.as === 'book' && Math.random() < .5) fx.embers(u.x + cos(a) * .3, u.y - (P.fy || 0) + rand(.1, .4), u.z + sin(a) * .2, 1, K.c, { dir: a + 1.7, cone: .1, speed: .5, up: .3, g: -.15, drag: .5, life: 1.5, size: .015 });
  }
}
