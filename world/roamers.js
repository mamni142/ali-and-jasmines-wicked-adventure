// Small companies that live out in the wide world. They wake when one comes close, lose interest at the town's lanterns, and gather again in time.
import { rng, rand, TAU } from '../engine/util.js';
import { HEARTS, TOWN, SIZE, CLEARINGS, walk, regionAt, holdAt } from './worldMap.js';
import { WELLS } from './wells.js';
import { S } from '../engine/vfx.js';
// Every other company is forest folk alone; between them go the ones with a creature of the country in it. A company that has fallen comes back as the next in the list
const WHO = {
  autumn: [[['capling', 4], ['acolyte', 1]], [['emberhound', 2], ['capling', 2]], [['capling', 4], ['acolyte', 1]], [['scarecrow', 1], ['capling', 3]]],
  frost: [[['acolyte', 2], ['capling', 3]], [['rimefox', 2], ['acolyte', 1], ['capling', 1]], [['acolyte', 2], ['capling', 3]], [['drifter', 1], ['capling', 2]]],
  storm: [[['mossback', 1], ['capling', 3]], [['galecrow', 2], ['capling', 2]], [['mossback', 1], ['capling', 3]], [['stonecoil', 1], ['capling', 1], ['galecrow', 1]]],
  astral: [[['acolyte', 3], ['mossback', 1]], [['starling', 2], ['acolyte', 1], ['capling', 1]], [['mossback', 1], ['acolyte', 2]], [['scribe', 1], ['starling', 1], ['capling', 3]]],
  tide: [[['drifter', 2], ['capling', 2]], [['acolyte', 2], ['rimefox', 1]], [['drifter', 1], ['mossback', 1], ['acolyte', 1]]],
  gild: [[['scarecrow', 2], ['acolyte', 1]], [['emberhound', 2], ['scribe', 1]], [['stonecoil', 1], ['scarecrow', 1], ['acolyte', 1]]],
  road: [[['capling', 3]]] }, LVL = { road: 0, autumn: 1, frost: 2, storm: 3, astral: 4, tide: 5, gild: 5.5 };
const GARRISON = { autumn: [['mossback', 0, -1.9], ['capling', -1.6, .6], ['capling', 1.6, .6], ['acolyte', -1.7, -2.4], ['emberhound', -4, 11, 1], ['capling', 4.6, 11.4, 1]], frost: [['mossback', 0, -1.9], ['acolyte', -1.8, -.4], ['acolyte', 1.8, -.4], ['capling', 1.5, 2], ['rimefox', -4.4, 11.6, 1], ['acolyte', 4.4, 11.6, 1]], storm: [['mossback', 0, -1.9], ['mossback', 1.6, 1.2], ['capling', -1.6, .8], ['acolyte', -1.8, -2.2], ['capling', -4.4, 11.6, 1], ['galecrow', 4.4, 11.6, 1]], astral: [['mossback', 0, -1.9], ['acolyte', -1.8, -.6], ['acolyte', 1.8, -.6], ['acolyte', 1.4, 2], ['scribe', -4.4, 11.6, 1], ['acolyte', 4.4, 11.6, 1]] };
export class Roamers {
  constructor(g) {
    this.g = g; const R = rng(515), P = this.packs = [], L = SIZE - 20, most = Math.round(30 * (SIZE / 220) ** 2), nth = {}; /* as many to the acre however wide the world is */ for (let i = 0; i < 34000 && P.length < most; i++) { const x = (R() - .5) * L, z = (R() - .5) * L, id = regionAt(x, z); if (walk(x, z) > -2.8 || !WHO[id] || Math.hypot(x, z) < 34 || Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.r + 13 || HEARTS.some(h => Math.hypot(x - h.x, z - h.z) < 12) || holdAt(x, z) || CLEARINGS.some(s => Math.hypot(x - s.x, z - s.z) < s.r + 1) || WELLS.some(w => Math.hypot(x - w.x, z - w.z) < 7.5) || P.some(p => Math.hypot(x - p.x, z - p.z) < (id === 'road' ? 22 : 13))) continue; P.push({ x, z, id, v: nth[id] = (nth[id] ?? -1) + 1, cool: 0, live: null }); }
    // Every castle keeps its garrison: two watchmen in the court, the rest in the hall round their captain
    for (const h of g.world.houses.holds) P.push({ x: h.x, z: h.z, id: h.id, hold: h, cool: 0, live: null });
  }
  clear() { for (const p of this.packs) { p.live = null; p.cool = Math.min(p.cool, 20); } }
  update(dt) {
    const g = this.g, P = g.player, E = g.enemies; this.hot = 0; for (const p of this.packs) {
      p.cool -= dt; const d = Math.hypot(p.x - P.x, p.z - P.z);
      if (p.hold && !p.live && (p.hold.won || P.fy > .5)) continue;
      if (!p.live && p.hold && p.cool <= 0 && d < 32 && E.alive < 12) { const h = p.hold, L = LVL[p.id] + 1; p.live = GARRISON[p.id].map(([k, a, b, post]) => { const [x, z] = h.at(a, b); return E.spawn(k, x, z, L, { roam: p, fy: post ? 0 : .12, post: [x, z], yard: !!post, elite: a === 0 && b === -1.9, sleep: true }); }); const c = p.live[0]; c.hp = c.max *= 1.9; c.captain = h; continue; }
      if (!p.live) { if (p.hold) continue; if (p.cool > 0 || d > 34 || d < 23 || E.alive > 11) continue; p.live = []; const who = WHO[p.id][p.v % WHO[p.id].length]; for (const [k, n] of who) for (let i = 0; i < n; i++) { const a = rand(TAU), r = rand(1, 3); p.live.push(E.spawn(k, p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, LVL[p.id] + Math.max(0, g.wave - 1) * .5, { roam: p, elite: p.id !== 'road' && i === 0 && k === who[0][0] && Math.random() < .22 })); } continue; }
      if (p.live.some(e => e.gone && !e.dead)) { p.live = null; p.cool = Math.min(p.cool, 20); continue; } /* swept away, not beaten */ const up = p.live.filter(e => !e.dead); if (p.hold && !p.live.some(e => e.captain && !e.dead)) p.hold.won || g.world.houses.fell(p.hold, g); if (!up.length) { p.live = null; p.cool = 110; p.v++; continue; } if (up.some(e => e.woke)) this.hot += up.length;
      if (d > 46 && up.every(e => Math.hypot(e.x - P.x, e.z - P.z) > 30)) { for (const e of up) { E.strip(e); e.dead = e.gone = true; } p.live = null; }
    }
  }
  /** Where a creature at peace wants to go; null when it is after the hero. */
  tame(e, dt, d) {
    const g = this.g, p = e.roam, P = g.player, home = Math.hypot(e.x - p.x, e.z - p.z), safe = Math.hypot(P.x - TOWN.x, P.z - TOWN.z) < TOWN.r + 3;
    if (e.woke && (safe || home > 34 || P.dead)) { e.woke = false; e.calm = 3; } if ((e.calm = (e.calm || 0) - dt) < 0 && !e.woke && !safe && !P.dead && (p.hold ? !e.yard && g.world.houses.in === p.hold && P.fy < 1 && P.z < p.z + 5 || e.yard && d < 7 : d < 9.5) || e.hp < e.max && !e.woke && !safe && e.calm < 0) { if (e.captain) { g.hud.banner(p.hold.name[2], 'Captain of the guard'); g.sound.play('slam'); } for (const q of (p.live || [e]).filter(q => !p.hold || !!q.yard === !!e.yard)) { q.woke = true; q.cd = rand(.6, 1.7); if (q.state === 'chase' && !q.K.heavy) q.hop = .3; q.sq = .6; q.sqv = 0; } g.fx.sprite(S.STAR, e.x, e.h + .5, e.z, .6, .3, 0xffd890, { i: .8 }); this.g.sound.play('tele', .3); }
    if (e.woke) return null; if (e.post) { const dx = e.post[0] - e.x, dz = e.post[1] - e.z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l, l < .5 ? 0 : .5]; } if ((e.idle = (e.idle || 0) - dt) < 0 || !e.goal) { e.idle = rand(2.5, 6); e.goal = [p.x + rand(-4, 4), p.z + rand(-4, 4)]; } const dx = e.goal[0] - e.x, dz = e.goal[1] - e.z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l, l < .6 ? 0 : home > 8 ? .9 : .32];
  }
}
