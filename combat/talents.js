// Growing stronger: experience, levels, and three paths of talents that can be mixed freely.
import * as THREE from 'three/webgpu';
import { G, S } from '../engine/vfx.js';
import { F } from '../engine/forms.js';
import { rand, clamp, TAU } from '../engine/util.js';

export const PATHS = [
  { id: 'ruin', name: 'Destruction', role: 'Pyromancer and Tempest', el: 'fire', el2: 'lightning', css: '#ff9147' },
  { id: 'ward', name: 'Control', role: 'Cryomancer and Warden', el: 'frost', el2: 'frost', css: '#7be6f5' },
  { id: 'star', name: 'Astral Weaver', role: 'Arcane and mobility', el: 'arcane', el2: 'arcane', css: '#cf8bff' }
];
const both = (o, a, b, v) => { o[a] = (o[a] || 0) + v; o[b] = (o[b] || 0) + v; };
/** row: 0 at the top. col: -1, 0, 1. need: any one of these must be known first. up(s, r) writes rank r into the stats. */
export const TALENTS = [
  { id: 'kindle', p: 0, row: 0, col: 0, max: 3, el: 'fire', name: 'Kindled Storm', text: r => `Fire and lightning deal ${5 * r}% more damage.`, up: (s, r) => { s.el.fire += .05 * r; s.el.lightning += .05 * r; } },
  { id: 'wild', p: 0, row: 1, col: -1, max: 2, el: 'fire', need: ['kindle'], name: 'Wildfire', text: r => `Burning deals ${30 * r}% more damage.`, up: (s, r) => s.burn += .3 * r },
  { id: 'wire', p: 0, row: 1, col: 1, max: 2, el: 'lightning', need: ['kindle'], name: 'Live Wire', text: r => `Chain Arc jumps to ${r} more ${r > 1 ? 'foes' : 'foe'}.`, up: (s, r) => s.chain += r },
  { id: 'cruel', p: 0, row: 2, col: 0, max: 3, el: 'fire', need: ['wild', 'wire'], name: 'Cruel Weather', text: r => `Fire and lightning are ${5 * r}% more likely to strike critically.`, up: (s, r) => both(s.critEl, 'fire', 'lightning', .05 * r) },
  { id: 'broad', p: 0, row: 3, col: -1, max: 2, el: 'fire', need: ['cruel'], name: 'Broad Ruin', text: r => `Fire and lightning blasts grow ${12 * r}% wider.`, up: (s, r) => both(s.area, 'fire', 'lightning', .12 * r) },
  { id: 'edge', p: 0, row: 3, col: 1, max: 2, el: 'lightning', need: ['cruel'], name: 'Keen Current', text: r => `Critical strikes deal ${20 * r}% more damage.`, up: (s, r) => s.critDmg += .2 * r },
  { id: 'meteor', p: 0, row: 4, col: -1, max: 1, el: 'fire', need: ['broad'], art: true, cd: 15, name: 'Meteor Shower', text: () => 'New spell. Nine burning stones fall round the point you aim at and leave it in flames.' },
  { id: 'surge', p: 0, row: 4, col: 1, max: 1, el: 'lightning', need: ['edge'], art: true, cd: 12, name: 'Chain Overcharge', text: () => 'New spell. Three surges leap from foe to foe, and each bursts in the last one it finds.' },
  { id: 'storm', p: 0, row: 5, col: 0, max: 1, el: 'fire', cap: true, need: ['meteor', 'surge'], name: 'Heart of the Stormfire', text: () => 'Elemental reactions deal 30% more damage. Critical strikes with fire or lightning bring your talent spells back half a second sooner, at most twice a second.', up: s => { s.react += .3; s.stormfire = true; } },

  { id: 'cold', p: 1, row: 0, col: 0, max: 3, el: 'frost', name: 'Cold Blood', text: r => `Frost deals ${5 * r}% more damage, and you take ${2 * r}% less.`, up: (s, r) => { s.el.frost += .05 * r; s.taken *= 1 - .02 * r; } },
  { id: 'brittle', p: 1, row: 1, col: -1, max: 2, el: 'frost', need: ['cold'], name: 'Brittle', text: r => `Frozen foes take ${15 * r}% more damage.`, up: (s, r) => s.frozenDmg += .15 * r },
  { id: 'hide', p: 1, row: 1, col: 1, max: 2, el: 'frost', need: ['cold'], name: 'Winter Coat', text: r => `Gain ${15 * r} maximum health.`, up: (s, r) => s.hp += 15 * r },
  { id: 'deep', p: 1, row: 2, col: 0, max: 3, el: 'frost', need: ['brittle', 'hide'], name: 'Deep Winter', text: r => `Freezes last ${15 * r}% longer.`, up: (s, r) => s.freeze += .15 * r },
  { id: 'burst', p: 1, row: 3, col: -1, max: 2, el: 'frost', need: ['deep'], name: 'Splinterburst', text: r => `Shattering a frozen foe deals ${16 * r} damage to everything near it.`, up: (s, r) => s.splinter = 16 * r },
  { id: 'rime', p: 1, row: 3, col: 1, max: 2, el: 'frost', need: ['deep'], name: 'Rime Ward', text: r => `Frost Nova leaves you a shield that takes ${14 * r} damage.`, up: (s, r) => s.novaWard = 14 * r },
  { id: 'lances', p: 1, row: 4, col: -1, max: 1, el: 'frost', need: ['burst'], art: true, cd: 10, name: 'Glacial Lance Barrage', text: () => 'New spell. A fan of runes opens behind you, and fourteen lances fly from it where you aim.' },
  { id: 'aegis', p: 1, row: 4, col: 1, max: 1, el: 'frost', need: ['rime'], art: true, cd: 18, name: 'Ice Aegis', text: () => 'New spell. A shell of ice takes the next 50 damage. When it breaks or fades, it bursts and freezes foes close to you.' },
  { id: 'ever', p: 1, row: 5, col: 0, max: 1, el: 'frost', cap: true, need: ['lances', 'aegis'], name: 'Everwinter', text: () => 'Barrage lances freeze at the first touch. Every foe you shatter gives you a shield that takes 10 damage.', up: s => { s.everwinter = true; } },

  { id: 'reader', p: 2, row: 0, col: 0, max: 3, el: 'arcane', name: 'Star Reader', text: r => `Arcane deals ${5 * r}% more damage, and signature spells return ${3 * r}% sooner.`, up: (s, r) => { s.el.arcane += .05 * r; s.sigCd *= 1 - .03 * r; } },
  { id: 'swarm', p: 2, row: 1, col: -1, max: 2, el: 'arcane', need: ['reader'], name: 'Restless Seekers', text: r => r > 1 ? 'Every cast of Seeker Orbs sends one more.' : 'Every third cast of Seeker Orbs sends one more.', up: (s, r) => s.seek = r },
  { id: 'feet', p: 2, row: 1, col: 1, max: 2, el: 'arcane', need: ['reader'], name: 'Weightless', text: r => `Move ${4 * r}% faster, and dash returns ${10 * r}% sooner.`, up: (s, r) => { s.speed += .04 * r; s.dashCd *= 1 - .1 * r; } },
  { id: 'fold', p: 2, row: 2, col: 0, max: 3, el: 'arcane', need: ['swarm', 'feet'], name: 'Folded Time', text: r => `Signature and talent spells return ${7 * r}% sooner.`, up: (s, r) => { s.sigCd *= 1 - .07 * r; s.artCd *= 1 - .07 * r; } },
  { id: 'well', p: 2, row: 3, col: -1, max: 2, el: 'arcane', need: ['fold'], name: 'Heavy Stars', text: r => `Vortices pull ${25 * r}% harder and grow ${8 * r}% wider.`, up: (s, r) => { s.pull += .25 * r; s.area.arcane = .08 * r; } },
  { id: 'step', p: 2, row: 3, col: 1, max: 2, el: 'arcane', need: ['fold'], name: 'Second Step', text: r => `Hold ${r} more dash ${r > 1 ? 'charges' : 'charge'}.`, up: (s, r) => s.dashes = r },
  { id: 'twin', p: 2, row: 4, col: -1, max: 1, el: 'arcane', need: ['well'], art: true, cd: 16, name: 'Twin Singularity', text: () => 'New spell. Two dark stars circle each other, drag foes in and collapse into one.' },
  { id: 'blink', p: 2, row: 4, col: 1, max: 1, el: 'arcane', need: ['step'], art: true, cd: 7, name: 'Arcane Blink', text: () => 'New spell. Vanish and step out up to seven paces away. Both ends of the leap burst.' },
  { id: 'free', p: 2, row: 5, col: 0, max: 1, el: 'arcane', cap: true, need: ['twin', 'blink'], name: 'Unbound', text: () => 'Arcane Blink returns all your dashes and leaves a small singularity behind.', up: s => { s.unbound = true; } }
];
export const BY = Object.fromEntries(TALENTS.map(t => [t.id, t]));
/** Points that must lie higher up on the same path before a row opens. */
export const GATE = [0, 1, 3, 4, 6, 8];
export const TOP = 30, PER_LEVEL = 3, need = l => 40 + (l - 1) * 22 + Math.max(0, l - 8) ** 2 * 3;
const KEY = 'wickwood-talents', XP = { capling: 8, acolyte: 14, mossback: 30 }, GOLD = 0xffc45a;

export class Talents {
  constructor(g) { this.g = g; this.level = 1; this.xp = 0; this.has = {}; this.quick = [null, null]; this.pulse = 0; this.pillar = null; this.load(); }
  load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY)); if (!d) return; this.level = clamp(Math.floor(+d.level) || 1, 1, TOP); this.xp = clamp(+d.xp || 0, 0, need(this.level) - 1);
      const want = d.has || {}; for (const t of TALENTS) { const n = clamp(Math.floor(+want[t.id]) || 0, 0, t.max); if (n) this.has[t.id] = n; } if (this.spent > this.level - 1 || !this.sound()) this.has = {}; // a save that does not add up gives every point back
      [0, 1].forEach(i => { const q = d.quick?.[i]; if (BY[q]?.art && this.has[q]) this.quick[i] = q; }); if (this.quick[0] === this.quick[1]) this.quick[1] = null;
    } catch { }
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, level: this.level, xp: Math.round(this.xp), has: this.has, quick: this.quick })); } catch { } }
  rank(id) { return this.has[id] || 0; }
  get spent() { let n = 0; for (const k in this.has) n += this.has[k]; return n; }
  get points() { return this.level - 1 - this.spent; }
  above(p, row, has = this.has) { let n = 0; for (const t of TALENTS) if (t.p === p && t.row < row) n += has[t.id] || 0; return n; }
  open(t, has = this.has) { return this.above(t.p, t.row, has) >= GATE[t.row] && (!t.need || t.need.some(k => has[k])); }
  /** Does every known talent still stand on something? */
  sound(has = this.has) { return TALENTS.every(t => !has[t.id] || this.open(t, has)); }
  learn(id) {
    const t = BY[id], r = this.rank(id); if (r >= t.max) return 'full'; if (!this.open(t)) return 'locked'; if (this.points < 1) return 'points';
    this.has[id] = r + 1; if (t.art) { const i = this.quick.indexOf(null); if (i >= 0) this.quick[i] = id; } this.done(); return 'ok';
  }
  forget(id) { const r = this.rank(id); if (!r) return 'none'; const has = { ...this.has }; if (r > 1) has[id] = r - 1; else delete has[id]; if (!this.sound(has)) return 'held'; this.has = has; if (!has[id]) this.quick = this.quick.map(q => q === id ? null : q); this.done(); return 'ok'; }
  reset() { this.has = {}; this.quick = [null, null]; this.done(); }
  /** Take on a whole set of talents at once. Refused unless it adds up. */
  adopt(has, quick = []) { let n = 0; for (const k in has) { if (!BY[k] || !(has[k] > 0) || has[k] > BY[k].max) return 'broken'; n += has[k]; } if (!this.sound(has)) return 'broken'; if (n > this.level - 1) return 'points'; this.has = { ...has }; const Q = quick.filter((q, i) => q && has[q] && BY[q].art && quick.indexOf(q) === i); for (const t of this.arts()) if (Q.length < 2 && !Q.includes(t.id)) Q.push(t.id); this.quick = [Q[0] || null, Q[1] || null]; this.done(); return 'ok'; }
  bind(i, id) { if (!this.rank(id)) return; const j = this.quick.indexOf(id); if (j >= 0) this.quick[j] = this.quick[i]; this.quick[i] = id; this.save(); }
  arts() { return TALENTS.filter(t => t.art && this.has[t.id]); }
  done() { this.g.gear.apply(); this.save(); }
  /** The run's stats with levels and talents laid over them; gear goes on top of this. */
  over(b) { const s = { ...b, el: { ...b.el }, critEl: {}, area: {}, artCd: 1, hp: (this.level - 1) * PER_LEVEL, seek: 0, dashes: 0, splinter: 0, novaWard: 0 }; for (const t of TALENTS) { const r = this.has[t.id]; if (r && t.up) t.up(s, r); } return s; }

  /* ---------- experience ---------- */
  slain(e) {
    const g = this.g, P = g.player; if (P.dead) return; const n = Math.round((e.brain ? 420 : e.boss ? 240 : XP[e.kind] || 10) * (e.elite ? 2.5 : 1) * (1 + .07 * Math.max(0, g.wave - 1))); this.motes(e, e.boss ? 14 : e.elite ? 6 : e.kind === 'mossback' ? 4 : 2); this.gain(n);
  }
  gain(n) {
    if (this.level >= TOP) return; this.xp += n; let up = 0; while (this.level < TOP && this.xp >= need(this.level)) { this.xp -= need(this.level); this.level++; up++; } if (this.level >= TOP) this.xp = 0; if (up) this.rise(up); this.save();
  }
  /** What was in them drifts to the hero as small lights. */
  motes(e, n) {
    const g = this.g, fx = g.fx, P = g.player; for (let i = 0; i < n; i++) { const a = rand(TAU), v = rand(1.2, 2.6), h = e.h * rand(.4, .8), x0 = e.x, z0 = e.z, dur = rand(.7, 1.05), s = fx.sprite(S.GLOW, x0, h, z0, .12, dur + .1, i % 2 ? 0xffd27a : 0xc99aff, { i: 2.6 });
      g.spells.zones.push({ dur, t: 0, step() { const k = Math.min(1, this.t / dur), q = k * k * k, o = 1 - (1 - k) ** 2, X = x0 + Math.cos(a) * v * o, Z = z0 + Math.sin(a) * v * o, Y = h + Math.sin(k * Math.PI) * 1.1; s.x = X + (P.x - X) * q; s.z = Z + (P.z - Z) * q; s.y = Y + (1 - Y) * q; if (Math.random() < .4) fx.embers(s.x, s.y, s.z, 1, 0xffdf9a, { speed: .2, up: .3, g: 0, life: .35, size: .02 }); }, end: () => { s.dead = true; this.pulse = 1; g.sound.play('mote', .1); } }); }
  }
  /** A new level: a pillar of gold round the hero, every wound closed. */
  rise(up) {
    const g = this.g, fx = g.fx, P = g.player, { x, z } = P; g.gear.apply(); P.hp = P.max; this.pillar = { t: 0, d: 2.6 }; g.sound.play('level'); g.stop(.05); g.rig.shake(.3); g.rig.kick(2.5); g.flash(new THREE.Color(1, .72, .28), .16); g.distort(x, z, 6, .7, .025);
    g.hud.callout(x, 3.1, z, `Level ${this.level}`, '#ffdf8e'); g.after(.9, () => g.hud.toast(`${this.points} talent ${this.points === 1 ? 'point' : 'points'} to spend. Press K`));
    fx.wave(x, z, 6.5, .9, GOLD, 1.6); fx.decal(G.SIGIL, x, z, 3, 2.4, GOLD); fx.decal(G.GLOW, x, z, 4.2, 2, GOLD, { a: .38 }); fx.light(x, 2, z, 0xffb648, 38, 1.6); fx.form(F.CROWN, x, .05, z, 2.6, .7, GOLD, { h: .8 }); for (let i = 0; i < 3; i++) g.after(i * .16, () => fx.form(F.HELIX, P.x, .05, P.z, 1.35 + i * .3, 1.3, GOLD, { yaw: i * 2.1, h: 3 - i * .4, spin: 6 }));
    for (let i = 0; i < 6; i++) g.after(i * .2, () => { for (let k = 0; k < 9; k++) { const a = rand(TAU), r = rand(.4, 1.5); fx.embers(P.x + Math.cos(a) * r, rand(.05, .5), P.z + Math.sin(a) * r, 1, k % 3 ? 0xffd27a : 0xfff4d0, { dir: a + 1.4, cone: .2, speed: 1.2, up: rand(3, 6.5), g: -.8, life: rand(1, 1.7), size: rand(.026, .05), drag: .8 }); } });
    this.g.enemies.list.forEach(e => { if (!e.dead && !e.boss && e.solid) { const dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz) || 1; if (d < 5) { e.kx += dx / d * 9 / e.mass; e.kz += dz / d * 9 / e.mass; } } }); // room to breathe
  }
  update(dt) { this.pulse = Math.max(0, this.pulse - dt * 3); const p = this.pillar; if (p && (p.t += dt) >= p.d) this.pillar = null; }
}
