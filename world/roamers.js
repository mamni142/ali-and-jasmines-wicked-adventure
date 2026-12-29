// Small companies that live out in the wide world. They wake when one comes close, lose interest at the town's lanterns, and gather again in time.
import { rng, rand, TAU } from '../engine/util.js';
import { HEARTS, SIGHTS, TOWN, SIZE, CLEARINGS, walk, regionAt, holdAt } from './worldMap.js';
import { WELLS } from './wells.js';
import { REALMS, out, muster, marked } from './realms.js';
import { affixAt } from '../combat/affixes.js';
import { S } from '../engine/vfx.js';
import { ASLEEP } from './partition.js';
// Every other company is forest folk alone; between them go the ones with a creature of the country in it. A company that has fallen comes back as the next in the list
const WHO = {
  autumn: [[['capling', 4], ['acolyte', 1]], [['emberhound', 2], ['capling', 2]], [['capling', 4], ['acolyte', 1]], [['scarecrow', 1], ['capling', 3]], [['cindergolem', 1], ['emberhound', 2]], [['flameweaver', 1], ['capling', 3]]],
  frost: [[['acolyte', 2], ['capling', 3]], [['rimefox', 2], ['acolyte', 1], ['capling', 1]], [['acolyte', 2], ['capling', 3]], [['drifter', 1], ['capling', 2]], [['direwolf', 3]], [['rimewraith', 1], ['capling', 2], ['rimefox', 1]]],
  storm: [[['mossback', 1], ['capling', 3]], [['galecrow', 2], ['capling', 2]], [['mossback', 1], ['capling', 3]], [['stonecoil', 1], ['capling', 1], ['galecrow', 1]], [['automaton', 1], ['capling', 2]], [['harpy', 2], ['capling', 1]]],
  astral: [[['acolyte', 3], ['mossback', 1]], [['starling', 2], ['acolyte', 1], ['capling', 1]], [['mossback', 1], ['acolyte', 2]], [['scribe', 1], ['starling', 1], ['capling', 3]], [['voidwatcher', 1], ['starling', 2]], [['chronoknight', 2], ['acolyte', 1]]],
  tide: [[['drifter', 2], ['capling', 2]], [['acolyte', 2], ['rimefox', 1]], [['drifter', 1], ['mossback', 1], ['acolyte', 1]], [['direwolf', 3]]],
  gild: [[['scarecrow', 2], ['acolyte', 1]], [['emberhound', 2], ['scribe', 1]], [['stonecoil', 1], ['scarecrow', 1], ['acolyte', 1]]],
  road: [[['capling', 3]]] };
/** Who holds the mountain, from its foot to its last step: [x, z, how strong, companies in turn]. */
const CLIMB = [[-75, -234, 5, [[['direwolf', 3]], [['direwolf', 2], ['rimefox', 2]]]], [-14, -236, 5.5, [[['direwolf', 2], ['acolyte', 1]], [['yeti', 1], ['direwolf', 1]]]], [32, -254, 6, [[['yeti', 1], ['direwolf', 2]]]], [-52, -283, 6.5, [[['direwolf', 3]], [['rimewraith', 1], ['direwolf', 1]]]], [-63, -313, 7, [[['yeti', 1], ['rimefox', 2]]]], [25, -313, 7.5, [[['yeti', 2]], [['yeti', 1], ['direwolf', 2]]]], [30, -343, 8, [[['rimewraith', 1], ['yeti', 1]]]], [-17, -343, 8, [[['rimewraith', 1], ['direwolf', 2]]]], [-14, -363, 8.5, [[['rimewraith', 2], ['direwolf', 1]]]], [-14, -392, 9, [[['rimewraith', 1], ['yeti', 2]], [['rimewraith', 2], ['yeti', 1]]]]];
const GATEWAYS = REALMS.filter(D => D.kind === 'dungeon').map(D => SIGHTS.find(s => s.id === D.gate)).filter(Boolean);
/** The patrol before the gate of each deep place. */
const YARD = { foundry: ['cindergolem', 'emberhound'], vaults: ['yeti', 'rimefox'], hour: ['chronoknight', 'starling'] };
const GARRISON = { autumn: [['mossback', 0, -1.9], ['capling', -1.6, .6], ['capling', 1.6, .6], ['acolyte', -1.7, -2.4], ['emberhound', -4, 11, 1], ['flameweaver', 4.6, 11.4, 1]], frost: [['mossback', 0, -1.9], ['acolyte', -1.8, -.4], ['acolyte', 1.8, -.4], ['capling', 1.5, 2], ['direwolf', -4.4, 11.6, 1], ['rimewraith', 4.4, 11.6, 1]], storm: [['mossback', 0, -1.9], ['mossback', 1.6, 1.2], ['capling', -1.6, .8], ['acolyte', -1.8, -2.2], ['capling', -4.4, 11.6, 1], ['harpy', 4.4, 11.6, 1]], astral: [['mossback', 0, -1.9], ['acolyte', -1.8, -.6], ['acolyte', 1.8, -.6], ['acolyte', 1.4, 2], ['chronoknight', -4.4, 11.6, 1], ['acolyte', 4.4, 11.6, 1]] };
export class Roamers {
  constructor(g) {
    this.g = g; const R = rng(515), P = this.packs = [], L = SIZE - 20, most = Math.round(30 * (SIZE / 220) ** 2), nth = {}; /* as many to the acre however wide the world is */ for (let i = 0; i < 34000 && P.length < most; i++) { const x = (R() - .5) * L, z = (R() - .5) * L, id = regionAt(x, z); if (walk(x, z) > -2.8 || !WHO[id] || Math.hypot(x, z) < 34 || Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.r + 13 || HEARTS.some(h => Math.hypot(x - h.x, z - h.z) < 12) || holdAt(x, z) || CLEARINGS.some(s => Math.hypot(x - s.x, z - s.z) < s.r + 1) || WELLS.some(w => Math.hypot(x - w.x, z - w.z) < 7.5) || GATEWAYS.some(s => Math.hypot(x - s.x, z - s.z - 9) < 26) || P.some(p => Math.hypot(x - p.x, z - p.z) < (id === 'road' ? 22 : 13))) continue; P.push({ x, z, id, v: nth[id] = (nth[id] ?? -1) + 1, cool: 0, live: null }); }
    for (const [x, z, lvl, who] of CLIMB) P.push({ x, z, id: 'peak', lvl, who, v: 0, cool: 0, live: null });
    REALMS.forEach((D, n) => { for (const [x, z, who] of D.packs || []) { const q = out(n, [x, z]), deep = D.kind === 'dungeon' && D; P.push({ ...q, id: D.id, lvl: 1, who: [muster(who).map(k => [k, 1])], v: 0, cool: 0, live: null, ...(deep && { deep, best: marked(who) }) }); } if (D.kind === 'dungeon') { const s = SIGHTS.find(s => s.id === D.gate); if (s) P.push({ x: s.x - 6.5, z: s.z + 13, id: D.land, lvl: 1, deep: D, yard: true, best: [true], who: [YARD[D.id].map(k => [k, 1])], v: 0, cool: 0, live: null }); } if (D.champion) { const [x, z, k, name] = D.champion, q = out(n, [x, z]); P.push({ ...q, id: D.id, lvl: 2, who: [[[k, 1], [k === 'chronoknight' ? 'starling' : k === 'automaton' ? 'harpy' : 'capling', 2]]], champ: name, realm: D, v: 0, cool: 0, live: null }); } });
    // Every castle keeps its garrison: two watchmen in the court, the rest in the hall round their captain
    for (const h of g.world.houses.holds) P.push({ x: h.x, z: h.z, id: h.id, hold: h, cool: 0, live: null });
  }
  clear() { this.g.land?.clear(); for (const p of this.packs) { p.memo = p.deep && !p.yard && p.live && !p.todo ? this.rest(p, p.live.filter(e => !e.dead)) : p.deep ? p.memo : null; p.todo = 0; if (p.live) this.g.coop?.pack(p, false); p.live = null; p.cool = Math.min(p.cool, 20); } }
  update(dt) {
    const g = this.g, P = g.player, E = g.enemies, W = g.land; this.hot = 0; for (const p of this.packs) {
      if (!p.live && W.ring(p.x, p.z) === ASLEEP) { if (p.cool > 0) p.cool -= dt; continue; } /* asleep: only its clock runs */
      p.cool -= dt; if (p.held || p.done) continue; /* the friend has woken this one */ const d = Math.hypot(p.x - P.x, p.z - P.z);
      if (p.hold && !p.live && (p.hold.won || P.fy > .5)) continue;
      if (!p.live && p.hold && p.cool <= 0 && d < 32 && E.alive < 12) { const h = p.hold, L = 1; p.live = GARRISON[p.id].map(([k, a, b, post]) => { const [x, z] = h.at(a, b); return E.spawn(k, x, z, L, { roam: p, fy: post ? 0 : .12, post: [x, z], yard: !!post, elite: a === 0 && b === -1.9, sleep: true }); }); const c = p.live[0]; c.hp = c.max *= 1.9; c.captain = h; g.coop?.pack(p, true); continue; }
      if (!p.live) { if (p.hold) continue; if (p.cool > 0 || d > 34 || d < (p.deep && !p.yard ? 11 : 23) || E.alive + this.due() > 11) continue; p.live = []; const list = p.who || WHO[p.id], who = list[p.v % list.length]; /* those who went to sleep wake as they were; a new company is drawn by lot */
        p.memo ||= who.flatMap(([k, n], j) => Array.from({ length: n }, (_, i) => { const a = rand(TAU), r = rand(1, 3); return { k, x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r, elite: p.best ? !!p.best[j] : p.champ ? k === who[0][0] : p.id !== 'road' && i === 0 && k === who[0][0] && Math.random() < .22 }; }));
        const L = p.live; p.todo = p.memo.length; for (const m of p.memo) W.later(() => { if (p.live !== L) return; p.todo--; const e = E.spawn(m.k, m.x, m.z, p.champ ? 2 : Math.abs(p.x * 7 + p.z * 3 | 0) % 3, { roam: p, elite: m.elite }); L.push(e); if (p.deep && m.elite) g.affixes.put(e, affixAt(p.x, p.z, p.deep.el)); if (p.champ && m.elite) { e.hp = e.max *= 3.4 * Math.sqrt(125 / e.K.hp); e.size *= 1.16; e.champ = p.champ; } }); g.coop?.pack(p, true); continue; }
      if (p.todo > 0) continue;
      if (p.live.some(e => e.gone && !e.dead)) { p.live = null; p.cool = Math.min(p.cool, 20); g.coop?.pack(p, false); continue; } /* swept away, not beaten */ const up = p.live.filter(e => !e.dead); if (p.hold && !p.live.some(e => e.captain && !e.dead)) p.hold.won || (g.world.houses.fell(p.hold, g), g.coop?.pack(p, true, 0, true)); if (!up.length) { if (p.champ) this.fell(p); p.live = null; p.memo = null; if (p.deep && !p.yard) p.done = true; p.cool = p.champ ? 900 : p.yard ? 420 : 110; p.v++; g.coop?.pack(p, false, 110, !!p.hold); continue; } if (up.some(e => e.woke)) this.hot += up.length;
      if ((d > 46 || W.ring(p.x, p.z) === ASLEEP) && up.every(e => Math.hypot(e.x - P.x, e.z - P.z) > 30 && !(g.coop?.mate && Math.hypot(e.x - g.coop.mate.x, e.z - g.coop.mate.z) < 40))) { if (!p.hold) p.memo = this.rest(p, up); /* the fallen stay fallen, the others will have rested */ for (const e of up) { E.strip(e); e.dead = e.gone = true; } p.live = null; g.coop?.pack(p, false); }
    }
  }
  /** The one who ruled a height is down: what they guarded is given up. */
  fell(p) { const g = this.g, P = g.me; if (Math.hypot(P.x - p.x, P.z - p.z) > 45) return; g.sound.play('relic'); g.hud.banner(`${p.champ} has fallen`, `${p.realm.name} is quiet for a while.`); g.after(.7, () => { g.fx.wave(p.x, p.z, 7, .9, 0xffd27a, 1); g.rig.shake(.3); g.drops.prize({ tier: Math.random() < .25 ? 3 : 2 }, p.x, p.z, { v: 2 }); g.drops.prize({ tier: 2 }, p.x, p.z, { v: 2 }); g.hoard.give(6, 14, p); g.talents.gain(120 + (g.talents.level || 1) * 22); }); }
  rest(p, up) { return up.map(e => ({ k: e.kind, x: p.x + rand(-2.5, 2.5), z: p.z + rand(-2.5, 2.5), elite: !!e.elite })); }
  due() { let n = 0; for (const p of this.packs) n += p.todo || 0; return n; }
  /** Where a creature at peace wants to go; null when it is after the hero. */
  tame(e, dt, d) {
    const g = this.g, p = e.roam, P = g.player, home = Math.hypot(e.x - p.x, e.z - p.z), safe = Math.hypot(P.x - TOWN.x, P.z - TOWN.z) < TOWN.r + 3;
    if (e.woke && (safe || home > (p.lvl ? 26 : 34) || P.dead || !p.hold && g.land.far(p.x, p.z) > 2)) { e.woke = false; e.calm = 3; e.leash = !P.dead; if (e.state === 'wind') g.enemies.interrupt(e); }
    if (e.leash) { /* called off: home at a run, and whole again by the time it is there */ e.hp = Math.min(e.max, e.hp + e.max * .4 * dt); e.st.burn = e.st.shock = e.st.arcane = 0; if (home < 5 && e.hp >= e.max) e.leash = false; } if ((e.calm = (e.calm || 0) - dt) < 0 && !e.woke && !safe && !P.dead && (p.hold ? !e.yard && g.world.houses.in === p.hold && P.fy < 1 && P.z < p.z + 5 || e.yard && d < 7 : d < 9.5) || e.hp < e.max && !e.woke && !safe && e.calm < 0) { if (e.captain) { g.hud.banner(p.hold.name[2], 'Captain of the guard'); g.sound.play('slam'); } else if (p.champ && !p.told) { p.told = 1; g.hud.banner(p.champ, 'Nobody has come up here in a long time.'); g.sound.play('slam'); } for (const q of (p.live || [e]).filter(q => !p.hold || !!q.yard === !!e.yard)) { q.woke = true; q.cd = rand(.6, 1.7); if (q.state === 'chase' && !q.K.heavy) q.hop = .3; q.sq = .6; q.sqv = 0; } g.fx.sprite(S.STAR, e.x, e.h + .5, e.z, .6, .3, 0xffd890, { i: .8 }); this.g.sound.play('tele', .3); }
    if (e.woke) return null; if (e.post) { const dx = e.post[0] - e.x, dz = e.post[1] - e.z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l, l < .5 ? 0 : .5]; } if ((e.idle = (e.idle || 0) - dt) < 0 || !e.goal) { e.idle = rand(2.5, 6); e.goal = [p.x + rand(-4, 4), p.z + rand(-4, 4)]; } const dx = e.goal[0] - e.x, dz = e.goal[1] - e.z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l, l < .6 ? 0 : e.leash ? 1.5 : home > 8 ? .9 : .32];
  }
}
