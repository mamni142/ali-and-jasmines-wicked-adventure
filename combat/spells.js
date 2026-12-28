// Elements, spells, projectiles, lingering zones, status effects and elemental reactions.
import * as THREE from 'three/webgpu';
import { G, S } from '../engine/vfx.js';
import { F } from '../engine/forms.js';
import { rand, clamp, damp, TAU, angDiff, pick, noise3 } from '../engine/util.js';
import { react, meet, Wells } from './reactions.js';
import { TUNE } from './gifts.js';

export const ELEMENTS = [
  { id: 'fire', name: 'Fire', color: 0xff5a14, cloth: 0x86242e, css: '#ff7a3a', prim: 'Fireball', sig: 'Flame Nova', dash: 'Cinder Step', ult: 'Cinderfall', sigCd: 4.6 },
  { id: 'lightning', name: 'Lightning', color: 0x4f8dff, cloth: 0x3557bd, css: '#7fb0ff', prim: 'Chain Arc', sig: 'Thunderfall', dash: 'Bolt Blink', ult: 'Tempest', sigCd: 4.4 },
  { id: 'frost', name: 'Frost', color: 0x36c9e8, cloth: 0x3aa3b8, css: '#7be6f5', prim: 'Ice Lances', sig: 'Frost Nova', dash: 'Rime Slide', ult: 'Absolute Zero', sigCd: 4.8 },
  { id: 'arcane', name: 'Arcane', color: 0xb44dff, cloth: 0x7a3bb0, css: '#cf8bff', prim: 'Seeker Orbs', sig: 'Gravity Vortex', dash: 'Echo Phase', ult: 'Singularity', sigCd: 5.4 }
];
export const EL = Object.fromEntries(ELEMENTS.map(e => [e.id, e])); for (const e of ELEMENTS) e.c = new THREE.Color(e.color);
/** Numbers wear the colour of what dealt them. */
const INK = { fire: '#ff9a3c', lightning: '#5fe8ff', frost: '#c4ecff', arcane: '#ff6fe4' }, INDEX = { fire: 1, lightning: 2, frost: 3, arcane: 4 };

export class Spells {
  constructor(game) { this.g = game; this.proj = []; this.zones = []; this.locks = new Map(); this.wells = new Wells(game); }
  clear() { this.proj.length = this.zones.length = 0; this.wells.clear(); this.locks = new Map(); this.quills = 0; this.stormT = this.tideT = this.fireT = this.knotT = 0; this.g.gear?.gifts?.clear(); }
  /** Spells stay on the floor they were cast on. */
  same(e) { return Math.abs((e.fy || 0) - (this.g.player.fy || 0)) < 1.7; }
  near(x, z, r, fn) { for (const e of [...this.g.enemies.list]) if (!e.dead && e.solid && this.same(e) && (e.x - x) ** 2 + (e.z - z) ** 2 < (r + e.r) ** 2) fn(e); }
  nearest(x, z, r, skip) { let b = null, d = r * r; for (const e of this.g.enemies.list) { if (e.dead || !e.solid || skip?.has(e) || !this.same(e)) continue; const q = (e.x - x) ** 2 + (e.z - z) ** 2; if (q < d) { d = q; b = e; } } return b; }

  /** The foe closest to where the player is aiming; anything in front of the hero beats anything behind. */
  lock(x, z, a) { const A = this.g.aim; let b = null, best = 14; for (const e of this.g.enemies.list) { if (e.dead || !e.solid || !this.same(e)) continue; const ex = e.x - x, ez = e.z - z, d = Math.hypot(ex, ez), q = Math.abs(angDiff(a, Math.atan2(ez, ex))), m = Math.hypot(e.x - A.x, e.z - A.z); if (d > 12.5 || q > 1.15 && m > 2.5) continue; const s = m + q * 1.6 + d * .12 + (q > 1.57 ? 6 : 0); if (s < best) { best = s; b = e; } } return b; }
  /** Next living foe for a seeker already in the air: near it, and preferably ahead of it. */
  relock(p) { let b = null, best = 9; const a = Math.atan2(p.dz, p.dx); for (const e of this.g.enemies.list) { if (e.dead || !e.solid || p.hits.has(e) || !this.same(e)) continue; const d = Math.hypot(e.x - p.x, e.z - p.z), s = d + Math.abs(angDiff(a, Math.atan2(e.z - p.z, e.x - p.x))) * .9; if (d < 8 && s < best) { best = s; b = e; } } return b; }
  /** One turning sigil under every hunted foe, however many seekers share it. */
  sigils(dt) {
    const on = new Set(); for (const p of this.proj) if (p.seek && p.tgt && !p.dead) on.add(p.tgt); for (const e of on) if (!this.locks.has(e)) this.locks.set(e, { k: 0, it: this.g.fx.decal(G.LOCK, e.x, e.z, e.r * 1.5 + .5, 1e9, E('arcane'), { y: .05, a: 0 }) });
    for (const [e, L] of this.locks) { L.k = clamp(L.k + (on.has(e) && !e.dead ? dt / .1 : -dt / .22)); L.it.x = e.x; L.it.z = e.z; L.it.p = L.k * L.k * (3 - 2 * L.k); L.it.a = Math.min(1, L.k * 1.5); if (L.k <= 0) { L.it.dead = true; this.locks.delete(e); } }
  }
  implode(x, y, z, hit) { const g = this.g, fx = g.fx, c = E('arcane'); fx.sprite(S.IMPLODE, x, y, z, hit ? 1.15 : .7, .3, c); fx.light(x, 1, z, 0xc070ff, hit ? 30 : 14, .24); g.after(.13, () => { fx.embers(x, y, z, hit ? 15 : 6, 0xe6b0ff, { speed: 11, up: 5, size: .03, life: .5, drag: 2.4, g: 9, i: 3 }); fx.embers(x, y, z, hit ? 7 : 2, 0xff5fe0, { speed: 5, up: 4, size: .045, life: .75, g: 6 }); }); if (hit) { fx.decal(G.GLOW, x, z, 2.1, .3, c); g.sound.play('chime', .05); } }

  /* ---------- damage ---------- */
  hit(e, dmg, el, o = {}) {
    if (e.dead || !e.solid) return; const g = this.g, st = g.stats, E = EL[el], first = !e.hitFlash;
    const iced = e.st.freeze > 0, ice = iced && !o.dot && e.cage && g.t > e.cage.t + .16; const set = o.dot || o.pure; /* a burn or a shared blow comes from a hit that already counted every bonus */ let d = (dmg + (ice ? 22 : 0)) * (set ? 1 : st.dmg * st.el[el]) * rand(.92, 1.08), d0 = 1; if (!set) d *= this.eye(e) * (st.flock && g.t < this.quillT ? 1 + st.flock * this.quills : 1);
    if (o.dot && st.pass.grimheart && this.close(e, 5)) d *= 1.5; if (!o.pure) { if (st.pass.owl && e.hp < e.max / 3) d0 *= 1.3; if (e.st.freeze > 0) d0 *= 1 + st.frozenDmg; if (st.pass.gilt && g.t < e.gilt) d0 *= TUNE.gilt.more; } if (ice) this.shatter(e); const crit = !set && (st.pass.raven && e.hp >= e.max || Math.random() < st.crit + (st.critEl?.[el] || 0) || st.wolf && !o.raw && g.gear.gifts.pounce());
    if (crit) { d *= st.critDmg; g.gear?.gifts?.light(); if (st.flock) { this.quills = g.t < this.quillT ? Math.min(5, this.quills + 1) : 1; this.quillT = g.t + 4; } if (st.stormfire && (el === 'fire' || el === 'lightning') && g.t > (this.fireT || 0)) { this.fireT = g.t + .5; g.arts.sooner(.5); } const P = g.player; if (st.pass.tide && g.t > (this.tideT || 0) && (this.tideT = g.t + .5)) for (let i = 0; i < 4; i++) if (P.sig[i] > .05) P.sig[i] = Math.max(.02, P.sig[i] - .4); if (st.pass.storm && !o.raw && g.t > (this.stormT || 0) && Math.random() < .35) { this.stormT = g.t + .7; g.after(.06, () => this.strike(e.x, e.z, 1.5, 20)); } if (st.pass.knot) this.tie(e, d * d0, el); }
    const ember = d; d = Math.max(1, Math.round(d * d0)); e.hp -= d; if (!o.dot) { e.flash = 1; e.tint = INDEX[el]; g.sound.play(crit ? 'crit' : 'hit', .045); }
    g.hud.number(e.x, e.h * .85, e.z, d, INK[el], crit || o.combo, o.dot, o.dx === undefined ? e.x - g.player.x : o.dx); if (!o.ult) g.addCharge(Math.min(d * .24, 5) * (o.dot ? .4 : 1));
    if (!o.dot) {
      const a = o.dx === undefined ? Math.atan2(e.z - g.player.z, e.x - g.player.x) : Math.atan2(o.dz, o.dx), k = (o.kb ?? 4) / e.mass; e.kx += Math.cos(a) * k; e.kz += Math.sin(a) * k;
      if (el === 'lightning') g.fx.sprite(S.STAR, e.x, e.h * .5, e.z, crit ? 1 : .65, .16, E.c, { i: .6 }); g.fx.embers(e.x, e.h * .5, e.z, crit ? 12 : 6, E.c, { dir: a, cone: .8, speed: 9, up: 5 });
      { const h = e.boss ? 0 : clamp((o.kb ?? 4) / 11, .35, 1), ca = Math.cos(a), sa = Math.sin(a), fy = Math.sin(e.yaw || 0), fz = Math.cos(e.yaw || 0); e.sq = -.75 * h; e.sqv = 0; e.pitch = clamp((e.pitch || 0) + (ca * fy + sa * fz) * .42 * h, -.45, .45); e.roll = clamp((e.roll || 0) - (ca * fz - sa * fy) * .42 * h, -.45, .45); if (el === 'lightning') { e.st.jolt = .18; for (let i = 0; i < 3; i++) { const b = rand(TAU), y = e.h * rand(.6, .95); g.fx.bolts.add({ x: e.x + Math.cos(b) * e.r * .5, y, z: e.z + Math.sin(b) * e.r * .5 }, { x: e.x + Math.cos(b) * (e.r + rand(.4, .9)), y: y + rand(-.5, .4), z: e.z + Math.sin(b) * (e.r + rand(.3, .7)) }, { w: .085, dur: rand(.1, .18), fork: .4, wild: 1.6 }); } } } if (crit || first && o.big) g.stop(.035); e.poise -= (o.stagger ?? 1) * (crit ? 1.6 : 1); if (e.poise <= 0 || o.heavy && !e.boss && e.state === 'wind') g.enemies.stagger(e, o.stun ?? (o.heavy ? .55 : .35));
      if (!o.raw) this.aura(e, el, ember, o, iced);
    }
    if (e.hp <= 0) g.enemies.kill(e, el, o);
  }
  close(e, r) { const P = this.g.player; return (e.x - P.x) ** 2 + (e.z - P.z) ** 2 < r * r; }
  /** The Eye in the Well: the longer it looks at a foe, the harder you hit it. */
  eye(e) { const g = this.g; if (!g.stats.pass.eye) return 1; e.eyeN = g.t < e.eyeT ? Math.min(10, e.eyeN + 1) : 0; e.eyeT = g.t + 3; return 1 + .02 * e.eyeN; }
  /** The Handfast Knot: a share of the blow runs down the thread to the nearest other foe. The share is never critical, so it ends there. */
  tie(e, d, el) {
    const g = this.g, q = this.nearest(e.x, e.z, 5.5, { has: t => t === e }); if (!q) return; if (g.t > (this.knotT || 0)) { this.knotT = g.t + .1; g.fx.bolts.add({ x: e.x, y: e.h * .5, z: e.z }, { x: q.x, y: q.h * .5, z: q.z }, { w: .1, dur: .2, fork: .1, wild: .5 }); }
    g.after(.05, () => this.hit(q, d * .3, el, { raw: true, pure: true, kb: 1.5, stagger: .5, dx: q.x - e.x, dz: q.z - e.z }));
  }
  /** What the foe who struck the hero gets back: found against the way the blow pushed. */
  answer(dx, dz) {
    const g = this.g, P = g.player, l = Math.hypot(dx, dz); let b = null, best = 13; for (const e of g.enemies.list) { if (e.dead || !e.solid || !this.same(e)) continue; const ex = e.x - P.x, ez = e.z - P.z, r = Math.hypot(ex, ez) || 1, off = l > .01 ? 1 + (ex * dx + ez * dz) / (r * l) : 0, s = r + off * 9 - (e.state === 'strike' ? 2 : 0); if (s < best && r < 11) { best = s; b = e; } } if (!b) return;
    const e = b; g.fx.bolt({ x: P.x, y: 1.2, z: P.z }, { x: e.x, y: e.h * .5, z: e.z }, EL.frost.c, .5, .24, 1); g.fx.embers(P.x, 1.7, P.z, 10, 0xdaf8ff, { speed: 4, up: 3, size: .026, life: .7 }); g.after(.06, () => { this.hit(e, 10, 'frost', { freeze: 1.5, kb: 0, stagger: 3, dx: e.x - P.x, dz: e.z - P.z }); if (!e.dead) g.fx.decal(G.FROST, e.x, e.z, 1.7, 2, EL.frost.c, { y: .016 }); });
  }
  /** Vaelen's Broken Wing: a bolt left standing where the dash began looks for company. */
  leap(x, z) {
    const g = this.g, c = EL.lightning.c, seen = new Set(); let p = { x, y: .7, z }, n = 0; this.zap(x, .7, z, c, .55); const go = () => { const t = this.nearest(p.x, p.z, n ? 5.5 : 6.5, seen); if (!t) return; seen.add(t); const q = { x: t.x, y: t.h * .5, z: t.z }; g.fx.bolt(p, q, c, .6, .22, 1); this.zap(q.x, q.y, q.z, c, .55); this.hit(t, 14 * .88 ** n, 'lightning', { kb: 3, dx: q.x - p.x, dz: q.z - p.z }); p = q; if (++n < 4) g.after(.06, go); }; go(); if (n) g.sound.play('lightning', .06);
  }
  /** Longfall: a small stone on whoever is aimed at. */
  comet(x, z, dx, dz) { const P = this.g.player, e = this.lock(x, z, Math.atan2(dz, dx)), [tx, tz] = e ? [e.x, e.z] : P.reach(7); this.g.sound.play('fall', .05); this.meteor(tx, tz, 1.5, 18, .4, { brief: true }); }
  aura(e, el, d, o, iced) {
    const s = e.st, has = { fire: s.burn > 0, lightning: s.shock > 0, frost: s.freeze > 0 || s.chill > 0, arcane: s.arcane > 0 };
    if (e.reactCd <= 0) for (const k of ['frost', 'arcane', 'fire', 'lightning']) if (k !== el && has[k]) { this.react(e, meet(el, k, iced), el); if (k === 'fire') s.burn = 0; if (k === 'lightning') s.shock = 0; if (k === 'arcane') { s.arcane = 0; if (e.ring) e.ring.dead = true; } if (k === 'frost') { s.freeze = s.chill = s.chillN = 0; } return; }
    if (el === 'fire') { s.burnD = Math.max(s.burn > 0 ? s.burnD || 0 : 0, d * .28); s.burn = 2.5; } if (el === 'lightning') s.shock = 4; if (el === 'arcane') { s.arcane = 4.5; if (!e.boss && !(e.ring && !e.ring.dead && e.ring.t < 3)) { if (e.ring) e.ring.dead = true; e.ring = this.g.fx.decal(G.SIGIL, e.x, e.z, e.r * 2.1, 4.5, EL.arcane.c, { y: e.h * .5 }); } }
    if (el === 'frost') { s.chill = 3; s.chillN = (s.chillN || 0) + (o.freeze ? 9 : 1); if (s.chillN >= (e.boss ? 14 : 3)) { s.chillN = 0; if (!e.boss) { s.freeze = (o.freeze || 1.3) * this.g.stats.freeze; this.encase(e, s.freeze); if (!o.nova) this.g.sound.play('freeze', .12); } } }
  }
  /** Lock a foe inside a grown cage of clear ice: tall at the back, low in front so the shape inside stays readable. */
  encase(e, dur) {
    const g = this.g, c = EL.frost.c, n = 7, id = []; g.enemies.interrupt(e); e.kx = e.kz = 0; this.free(e); const a0 = rand(TAU);
    for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU + rand(-.2, .2), back = .5 - .5 * Math.sin(a), h = e.h * (.62 + back * .62) * rand(.88, 1.12), q = e.r * .92; id.push(g.fx.crystal(e.x + Math.cos(a) * q, e.z + Math.sin(a) * q, h, e.r * rand(.42, .56), dur, c, -Math.cos(a) * .1 + rand(-.07, .07), -Math.sin(a) * .1, i * .008, { clear: .62 })); if (i % 2) id.push(g.fx.crystal(e.x + Math.cos(a + .4) * q * 1.4, e.z + Math.sin(a + .4) * q * 1.4, h * .42, e.r * .24, dur, c, Math.cos(a) * .6, Math.sin(a) * .6, .04, { clear: .3 })); }
    e.cage = { id, t: g.t }; g.fx.decal(G.FROST, e.x, e.z, e.r * 2.5, dur + .5, c); g.fx.embers(e.x, e.h * .6, e.z, 7, 0xc8f4ff, { speed: 3, up: 3, size: .035 });
  }
  free(e) { if (e.cage) for (const k of e.cage.id) this.g.fx.melt(k); e.cage = null; }
  shatter(e) {
    const g = this.g, fx = g.fx, { x, z } = e, c = EL.frost.c; this.free(e); e.st.freeze = 0; e.st.chillN = 0; e.sq = -.7; if (g.stats.everwinter) g.arts.ward(10); if (g.stats.splinter) g.after(.05, () => this.near(x, z, 2.9, q => { if (q !== e) this.hit(q, g.stats.splinter, 'frost', { raw: true, kb: 5, dx: q.x - x, dz: q.z - z }); })); g.stop(.05); g.rig.shake(.24); g.sound.play('shatter', .05);
    fx.shards(x, e.h * .25, z, 16, 0xa5ecff, { glow: .45, speed: 7, up: 8, size: .15, life: 1.7 }); fx.shards(x, e.h * .5, z, 12, 0xe2fbff, { glow: .7, speed: 9, up: 6, size: .07, life: 1.3 }); fx.embers(x, e.h * .5, z, 18, 0xc8f4ff, { speed: 10, up: 5, size: .04 }); fx.sprite(S.STAR, x, e.h * .5, z, 1.5, .24, c, { i: 1.1 }); fx.wave(x, z, 2.3, .34, c, .7); fx.mist(x, z, .6, 3, 0x7fc4d8); fx.light(x, 1.2, z, c, 24, .3); g.distort(x, z, 2.4, .3, .012);
  }
  /** Bend the grass and the picture without drawing a ring. */
  gust(x, z, r, d, k = 1.3) { const w = this.g.fx.waves; w.push({ x, z, r, t: 0, d, s: k }); if (w.length > 3) w.shift(); }
  /** Glacial Shatter Spire: frost swirls over the stones, a crooked crown of spires tears up behind the caster and bursts into ice. */
  frostNova(x, z) {
    this.g.world.burn.douse(this.g, x, z, 4.6 * this.g.stats.sigR); this.g.world.jolt(x, z, 3.5);
    if (this.g.stats.novaWard) this.g.arts.ward(this.g.stats.novaWard); const g = this.g, fx = g.fx, c = EL.frost.c, amp = this.wells.swell(x, z, 3.9 * g.stats.sigR, 'frost'), R = 3.9 * g.stats.sigR * (amp > 1 ? 1.35 : 1); g.player.squash = -1; g.stop(.045); g.rig.shake(.5); g.rig.kick(2); g.sound.play('frostnova'); g.rig.vista(1.1); g.distort(x, z, R * 1.4, .4, .012);
    this.gust(x, z, R * 1.5, .6); fx.form(F.ICEDISC, x, .03, z, R * 1.35 * 1.15, 3.2, c); fx.light(x, 1.3, z, 0x4fc4ff, 24, .5);
    for (let i = 0; i < 30; i++) { const a = rand(TAU), q = R * (.28 + Math.sqrt(rand(1)) * .74), h = rand(.1, .34) * (1.25 - q / R * .45); fx.crystal(x + Math.cos(a) * q, z + Math.sin(a) * q, h, rand(.13, .34), 2.1 + rand(.9), 0x2380c4, Math.cos(a) * rand(.3, 1.6) + rand(-.5, .5), Math.sin(a) * rand(.3, 1.6) + rand(-.5, .5), q * .022 + rand(.03), { clear: .25, melt: rand(.3, .7) }); } // rubble of ice heaved up out of the sheet
    const n = 7 + (rand(3) | 0), a0 = rand(-.25, .25), spires = []; for (let i = 0; i < n; i++) { // tallest in the middle of the crown, lower and leaning further out towards its ends
      const u = i / (n - 1) * 2 - 1, a = -Math.PI / 2 + a0 + u * 2.35 + rand(-.14, .14), q = R * (.3 + Math.abs(u) * .24 + (i % 2) * .13 + rand(.06)), h = (3.3 - Math.abs(u) * 1.9) * rand(.78, 1.12) * (i % 2 ? .72 : 1), l = .16 + Math.abs(u) * .5 + rand(.16), d = .02 + Math.abs(u) * .07 + rand(.03), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q, life = 1.15 + rand(.3); spires.push([px, pz, h, Math.cos(a) * l, Math.sin(a) * l]);
      const s = fx.crystal(px, pz, h, h * rand(.17, .23), life + .5, 0x1668c0, Math.cos(a) * l, Math.sin(a) * l, d, { clear: rand(.18, .34), melt: .12 });
      for (let k = 0; k < 4; k++) { const b = rand(TAU), o = h * rand(.12, .24), m = h * rand(.18, .4); fx.crystal(px + Math.cos(b) * o, pz + Math.sin(b) * o * .8, m, m * rand(.2, .32), life + .45, 0x1f7cd0, Math.cos(a) * l + Math.cos(b) * .7, Math.sin(a) * l + Math.sin(b) * .5, d + rand(.02, .08), { clear: .15, melt: .1 }); }
      g.after(d, () => { fx.shards(px, .1, pz, 3, 0xa5ecff, { speed: 4, up: 6, size: .07, glow: .5 }); }); g.after(d + life, () => { fx.melt(s); for (let k = 0; k < 3; k++) { const y = h * (.2 + k * .28); for (let j = 0; j < (h > 2 ? 4 : 3); j++) fx.shards(px + Math.cos(a) * l * y * .7 + rand(-.25, .25), y + rand(-.45, .2), pz + Math.sin(a) * l * y * .7 + rand(-.2, .2), 1, j % 2 ? 0x7fd6f5 : 0x2f9fdc, { speed: rand(2, 7), up: rand(2, 6), size: rand(.07, .2), glow: .35, life: 1.7 }); } fx.embers(px, h * .5, pz, 7, 0xdaf8ff, { speed: 5, up: 4, size: .024, life: .7 }); if (i % 3 === 0) g.sound.play('shatter', .12); }); }
    for (let i = 0; i < 26; i++) { const a = rand(TAU), q = rand(.5, R); fx.embers(x + Math.cos(a) * q, rand(.3, 1.8), z + Math.sin(a) * q, 1, 0xdaf8ff, { dir: a + 1.3, cone: .2, speed: rand(.6, 3), up: .5, g: .5, life: 2, size: .028 }); }
    g.after(.03, () => { for (let i = 0; i < 16; i++) { const a = rand(TAU), q = R * rand(.3, .85), v = rand(1.5, 4); fx.sprite(S.SMOKE, x + Math.cos(a) * q, rand(.12, .3), z + Math.sin(a) * q, rand(.5, 1.2), rand(.45, .95), 0x7fc9de, { vx: Math.cos(a + 1) * v, vz: Math.sin(a + 1) * v, vy: rand(.1, .5), grow: rand(.4, 1), a: rand(.08, .2) }); } });
    this.near(x, z, R, e => { const dx = e.x - x, dz = e.z - z; g.after(Math.hypot(dx, dz) * .022, () => this.hit(e, 34 * (amp > 1 ? 1.35 : 1), 'frost', { freeze: 2.2, nova: true, kb: 0, dx, dz, big: true, heavy: true, combo: amp > 1, stagger: 4 })); }); g.breakUrns(x, z, R);
  }
  /** Solar Vortex: liquid fire winding outward over the ground and a twisted pillar of flame round the caster. */
  flameNova(x, z) {
    const g = this.g, fx = g.fx, c = EL.fire.c, amp = this.wells.swell(x, z, 4 * g.stats.sigR, 'fire'), R = 4 * g.stats.sigR * (1 + (g.stats.area?.fire || 0)) * (amp > 1 ? 1.35 : 1); g.player.squash = -1; g.stop(.045); g.rig.shake(.5); g.rig.kick(2.6); g.sound.play('flamenova'); g.rig.vista(1.1); g.distort(x, z, R * 1.4, .5, .012); g.haze(x, z, R * 1.15, 1.7, .011);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + rand(-.2, .2), q = i % 2 ? 1.36 : 1.16; fx.blaze.add(x + Math.cos(a) * q, z + Math.sin(a) * q * .9, rand(2.7, 3.7) * (i % 2 ? .72 : 1), rand(.42, .58), rand(.55, .78), { cx: x, cz: z, spin: 7, drag: 2, delay: i * .008 }); } // the pillar: tall flames winding round the caster
    for (let k = 0; k < 3; k++) for (let i = 0; i < 13; i++) { const u = i / 12, a = k / 3 * TAU + u * 1.75 + rand(-.12, .12), v = R * (2.5 + u * 1.1) * rand(.86, 1.1), q = 1.15; fx.blaze.add(x + Math.cos(a) * q, z + Math.sin(a) * q, rand(.8, 1.75) * (1 - Math.abs(u - .4) * .55), rand(.3, .5), rand(.75, 1.25), { vx: Math.cos(a) * v, vz: Math.sin(a) * v, drag: 3.3, cx: x, cz: z, spin: 3.4, delay: .02 + (1 - u) * .09 }); } // three arms of standing fire sweep out behind each other
    this.gust(x, z, R * 1.5, .5); fx.form(F.FIREDISC, x, .03, z, R * 1.2, 1.15, c); fx.form(F.PILLAR, x, .03, z, 1.35, .5, c, { h: 3.5 }); fx.light(x, 1.5, z, 0xff7b00, 46, .55); fx.decal(G.FIRE, x, z, R * .7, 3, c, { y: .015, a: .85 });
    for (let i = 0; i < 25; i++) g.after(rand(.12), () => { const a = i / 25 * TAU + rand(-.2, .2), q = rand(.4, 1.3); fx.embers(x + Math.cos(a) * q, rand(.2, 1.1), z + Math.sin(a) * q, 1, i % 4 === 0 ? 0xffd890 : i % 2 ? 0xff8a20 : 0xff4d00, { dir: a + 1.05, cone: .18, speed: rand(6, 13), up: rand(4, 9), g: 15, e: .55, size: rand(.022, .075), life: rand(.9, 1.7), drag: rand(.8, 1.7), i: 2.6 }); });
    g.after(.26, () => { for (let i = 0; i < 22; i++) { const a = rand(TAU), y = rand(1.4, 3.4); fx.embers(x + Math.cos(a) * .4, y, z + Math.sin(a) * .4, 1, Math.random() < .4 ? 0xffc060 : 0xff6a10, { dir: a + 1.2, cone: .4, speed: rand(.6, 2.6), up: rand(1, 3.2), g: rand(-1, 1.5), size: rand(.014, .04), life: rand(.6, 1.5), drag: 1.4 }); } });
    for (let i = 0; i < 10; i++) g.after(rand(.25, .8), () => { const a = rand(TAU), q = R * rand(.5, 1); fx.sprite(S.SMOKE, x + Math.cos(a) * q, rand(.2, .6), z + Math.sin(a) * q, rand(.4, .9), rand(.7, 1.3), 0x1c1210, { vx: Math.cos(a + 1.2) * rand(.6, 1.8), vz: Math.sin(a + 1.2) * rand(.6, 1.8), vy: rand(.5, 1.2), grow: rand(.5, 1.1), a: rand(.14, .3) }); });
    this.near(x, z, R, e => { const dx = e.x - x, dz = e.z - z; g.after(Math.hypot(dx, dz) * .026, () => this.hit(e, 40 * (amp > 1 ? 1.35 : 1), 'fire', { kb: 11, dx, dz, big: true, heavy: true, combo: amp > 1, stagger: 4, stun: .45 })); }); g.world.burn.ignite(g, x, z, R * 1.08, 13); this.fireZone(x, z, R * .7, 1.3, 4, { quiet: true }); g.breakUrns(x, z, R);
  }
  /** Tempest Overcharge: four bolts come down round a spinning storm; they look for enemies first. */
  tempest(x, z, R) {
    const g = this.g, fx = g.fx, c = E('lightning'), a0 = rand(TAU); this.gust(x, z, R * 1.3, .5); fx.form(F.VOLTDISC, x, .03, z, R * 1.15, 1.05, c); g.after(.06, () => fx.form(F.IONS, x, .03, z, R * .5, .8, c, { h: 3.4 })); for (let i = 0; i < 12; i++) { const a = rand(TAU), b = a + rand(.5, 1.3), q = R * rand(.35, .95), y = i % 3 ? .07 : rand(.8, 2.6); fx.bolts.add({ x: x + Math.cos(a) * q, y, z: z + Math.sin(a) * q }, { x: x + Math.cos(b) * q, y: i % 3 ? .07 : y + rand(-.6, .6), z: z + Math.sin(b) * q }, { w: rand(.13, .22), dur: rand(.14, .26), fork: .7, wild: 1.4, flat: i % 3 > 0, hue: rand(.6), delay: rand(.75) }); } g.distort(x, z, R * 1.3, .45, .01); g.rig.shake(.25);
    for (let i = 0; i < 4; i++) g.after(.1 + i * .11, () => { const L = g.enemies.list.filter(e => !e.dead && e.solid && this.same(e) && Math.hypot(e.x - x, e.z - z) < R * 1.05), e = L.length ? pick(L) : null, a = a0 + i * TAU * .382 * 1.02, q = R * rand(.62, .85), X = e ? e.x : x + Math.cos(a) * q, Z = e ? e.z : z + Math.sin(a) * q; this.pillarBolt(X, Z); this.blast(X, Z, 1.5, 30, 'lightning', { boomless: true, plain: true, heavy: true }); });
  }
  /** Keeps a sky bolt off the wizard and inside the picture. */
  aside(x, z) { const P = this.g.player; if (Math.abs(x - P.x) < 1.1 && z > P.z - .6 && z < P.z + 3.5) x = P.x + (x < P.x || x === P.x && P.tip.x < P.x ? -1.15 : 1.15); return [x, Math.min(z, P.z + 4)]; }
  /** A thick bolt from the sky with its own branches; it is redrawn three times in .22 s, never twice the same way. */
  pillarBolt(x, z) {
    [x, z] = this.aside(x, z); const g = this.g, fx = g.fx, c = E('lightning'), sx = x + rand(-1.4, 1.4), at = k => ({ x: sx + (x - sx) * k, y: 12 - 11.92 * k, z: z - 2.6 + 2.6 * k });
    fx.bolts.add(at(0), at(1), { w: .36, dur: .27, fork: 1.2 }); this.impactStar(x, z);
    fx.sprite(S.GLOW, x, .3, z, .62, .14, 0x9fe4ff, { i: 1.8 }); fx.light(x, 1.2, z, 0x7fd4ff, 26, .2); fx.decal(G.FIRE, x, z, .8, 1.4, c, { a: .7 }); fx.embers(x, .2, z, 16, 0xe4fbff, { speed: 13, up: 9, g: 26, e: .6, size: .032, life: .95, drag: .6, i: 3 }); fx.embers(x, .2, z, 7, 0x5fb8ff, { speed: 7, up: 6, g: 24, e: .6, size: .05, life: .8, i: 3 }); g.sound.play('thunder', .07); g.rig.shake(.16);
  }
  /** Fire going off: a rolling ball of flame, dark smoke behind it, hair-thin sparks that arc and fall. */
  explode(x, y, z, r) {
    const fx = this.g.fx; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + rand(.8); fx.sprite(S.SMOKE, x + Math.cos(a) * r * .45, y + r * rand(.15, .5), z + Math.sin(a) * r * .3 - r * .3, r * rand(.6, .85), rand(.6, .95), 0x1c1622, { vx: Math.cos(a) * r * .8, vy: rand(.7, 1.4), vz: Math.sin(a) * r * .5 - .3, grow: .9, a: .75 }); }
    fx.bursts.add(x, y, z, r, .32 + r * .05); fx.embers(x, y, z, 10 + (rand(5) | 0), 0xffb050, { speed: 7 + r * 5, up: 8 + r * 2, g: 20, size: .02, life: .75, drag: 1, i: 3 });
  }
  /** What a fireball does where it lands. */
  scorch(x, y, z, big, struck) { this.g.world.burn.ignite(this.g, x, z, big ? 1.7 : 1.15);
    const g = this.g, fx = g.fx, c = EL.fire.c; if (struck) g.stop(.04); g.distort(x, z, big ? 3.2 : 1.7, .34, big ? .02 : .01); g.sound.play(big ? 'flamenova' : 'fireball', .06); fx.decal(G.FIRE, x, z, big ? 2 : 1.05, 3.5, c, { y: .016 }); fx.light(x, 1, z, c, big ? 40 : 22, .3);
    for (let i = 0, n = big ? 11 : 6; i < n; i++) { const a = i / n * TAU + rand(.5), v = big ? 5 : 2.6; fx.blaze.add(x + Math.cos(a) * .1, z + Math.sin(a) * .1, rand(.6, 1.1) * (big ? 1.6 : 1), rand(.2, .3) * (big ? 1.4 : 1), rand(.4, .65), { vx: Math.cos(a) * v, vz: Math.sin(a) * v, drag: 5, cx: x, cz: z, spin: 3 }); } this.explode(x, y, z, big ? 1.3 : .85);
  }
  react(e, r, el) { react(this, e, r, el); }
  blast(x, z, r, dmg, el, o = {}) {
    if (!o.amp) { const k = this.wells.swell(x, z, r, el); if (k > 1) { r *= k; dmg *= 1.35; o = { ...o, amp: true, combo: true, heavy: true }; } else o = { ...o, amp: true }; }
    if (!o.plain && el !== 'arcane') r *= 1 + (this.g.stats.area?.[el] || 0);
    const g = this.g, fx = g.fx, c = E(el); g.world.jolt(x, z, r); if (el !== 'frost' && el !== 'fire') g.world.water?.touch(g, x, z, Math.min(1.6, r * .7), .05, 12); if (el === 'frost') g.world.burn.douse(g, x, z, r); if (o.plain) { this.near(x, z, r, e => this.hit(e, dmg, el, { kb: 7, dx: e.x - x, dz: e.z - z, big: true, stagger: 2, ...o })); return g.breakUrns(x, z, r); } if (el === 'fire') { g.world.burn.ignite(g, x, z, r * .95); if (o.boomless !== 'done') this.explode(x, .5 + r * .25, z, r * .72); fx.light(x, 1.5, z, c, 20 + r * 8, .35); if (r > 2) g.distort(x, z, r * 1.5, .42, .016); return this.blast(x, z, r, dmg, el, { ...o, plain: true }); } fx.wave(x, z, r * 1.45, .46, c, 1); fx.form(F.CROWN, x, .05, z, r * 1.15, .45, c, { yaw: rand(TAU), h: .85 }); g.after(.1, () => fx.puff(x, .5, z, r * .4, 0x17111f, 3, r * .45)); if (o.boomless !== true) fx.boom(x, .55 + r * .25, z, r * .72, .5 + r * .1, c); fx.sprite(S.STAR, x, .8, z, r * 1.05, .3, c, { i: .75 }); if (r > 2) g.distort(x, z, r * 1.5, .42, .016); fx.light(x, 1.5, z, c, 20 + r * 10, .4); fx.embers(x, .4, z, 10 + r * 8 | 0, c, { speed: 4 + r * 2.4, up: 5 + r * 1.6, size: .07 });
    this.near(x, z, r, e => this.hit(e, dmg, el, { kb: 7, dx: e.x - x, dz: e.z - z, big: true, stagger: 2, ...o })); g.breakUrns(x, z, r);
  }
  strike(x, z, r, dmg, o = {}) { const g = this.g, c = E('lightning'), sx = x + rand(-1.6, 1.6); const P = g.player, [ex, ez] = this.aside(x, z), end = { x: ex, y: .06, z: ez }; const top = { x: ex + sx - x, y: 12, z: ez - 2.4 };
    g.fx.bolts.add(top, end, { w: .3, dur: .24, fork: 1.1 }); this.impactStar(ex, ez, .75);
    g.fx.decal(G.FIRE, x, z, r * .7, 1.5, c); g.fx.decal(G.VOLT, x, z, r * 1.5, .5, c); g.sound.play('thunder', .07); g.rig.shake(.13); this.blast(x, z, r, dmg, 'lightning', { ...o, boomless: true }); }
  /** The sky answers through the staff: the main bolt meets the crystal, never the hat. */
channel() {
    const g = this.g, P = g.player, T = P.tip, side = T.x < P.x ? -1 : 1, x = P.x + side * 1.2, z = P.z + clamp(T.z - P.z, -.55, .1), top = { x: x + side * rand(.3, 1.1), y: 12, z: z - 2.4 }; // beside the wizard on the staff's side, never across the face
    g.fx.bolts.add(top, { x, y: .06, z }, { w: .28, dur: .24, fork: .9, wild: .7, delay: .03 }); g.after(.04, () => { g.fx.bolts.add({ x: x + side * .05, y: T.y + .1, z: z - .3 }, T, { w: .1, dur: .16, fork: .4, wild: 1.3 }); this.impactStar(x, z, .8); });
  }
  /** Where a bolt meets the stone: a bright star, short arcs along the ground, sparks. */
  impactStar(x, z, k = 1) {
    const fx = this.g.fx, c = E('lightning'); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + rand(.7), q = rand(.55, 1.25) * k; fx.bolts.add({ x, y: .06, z }, { x: x + Math.cos(a) * q, y: .06, z: z + Math.sin(a) * q * .75 }, { w: .14 * k, dur: rand(.16, .34), fork: .5, wild: 1.3, flat: true, delay: rand(.04) }); }
    fx.sprite(S.STAR, x, .12, z, 1.15 * k, .2, 0xa8e6ff, { i: 1.3 }); fx.sprite(S.GLOW, x, .15, z, .5 * k, .16, 0xc8f0ff, { i: 1.6 }); fx.decal(G.VOLT, x, z, 1.1 * k, .35, c);
  }
  /** Where a chain bolt lands: white-cyan core, a blink of light on the stones, sparks that bounce. */
  zap(x, y, z, c, k = 1, dir = null) { const fx = this.g.fx; fx.sprite(S.GLOW, x, y, z, .62 * k, .15, 0xb8f2ff, { i: 4 }); fx.sprite(S.STAR, x, y, z, 1.35 * k, .2, 0x9fe8ff, { i: 1.5 }); fx.light(x, Math.max(.7, y), z, 0x9fe4ff, 38 * k, .22); fx.decal(G.GLOW, x, z, 2.5 * k, .24, 0x7fd4ff, { a: 1.3 }); fx.decal(G.VOLT, x, z, 1.15 * k, .3, c); for (const [n, s, w] of [[9, 9, .034], [6, 5, .05]]) fx.embers(x, y, z, Math.round(n * k), n > 6 ? 0xe4fbff : 0x7fd0ff, { dir, cone: 1.5, speed: s, up: 7, g: 24, e: .58, size: w, life: .85, drag: .7, i: 3 }); }
  /** The lance bursts into cut splinters: ring, chips, and a patch of ice left on the stone. */
  iceBurst(x, y, z, a, hit = true) { this.g.world.burn.douse(this.g, x, z, 1.7); 
    const g = this.g, fx = g.fx, c = E('frost'), n = hit ? 12 + (rand(5) | 0) : 6; fx.shards(x, Math.max(.1, y - .25), z, n, 0x8fe0ff, { glow: .6, speed: 7.5, up: 7, size: .1, life: 1.25 }); fx.embers(x, y, z, n, 0xdaf8ff, { dir: a, cone: 1.2, speed: 8, up: 4, size: .024, life: .7 }); fx.sprite(S.STAR, x, y, z, hit ? 1.25 : .8, .2, c, { i: .9 });
    if (!hit || this.iceT > g.t && Math.hypot(this.iceX - x, this.iceZ - z) < .9) return; this.iceT = g.t + .12; this.iceX = x; this.iceZ = z; fx.wave(x, z, 1.7, .32, c, .4); fx.decal(G.FROST, x, z, 1.5, 2.4, c, { y: .016, p: rand(TAU) }); for (let i = 0; i < 4; i++) { const b = rand(TAU); fx.sprite(S.SMOKE, x, .25, z, rand(.3, .55), rand(.35, .6), 0x9fdcea, { vx: Math.cos(b) * 2, vz: Math.sin(b) * 2, vy: .4, grow: .8, a: .2 }); }
  }
  meteor(x, z, r, dmg, delay = .45, o = {}) {
    const g = this.g, fx = g.fx, c = E('fire'), F0 = o.from || { x: x - 4.5, y: 12, z: z - 3 }, src = { ...F0 }, rk = { x: src.x, y: src.y, z: src.z, s: .24 + r * .13, spin: rand(6) }, sp = fx.sprite(S.FIRE, src.x, src.y, src.z, 2, delay, c, { w: 1.25 }), rb = fx.ribbon(src, c, .7, 4), sm = fx.ribbon(src, c, .95 + r * .14, 8), rune = fx.decal(o.from ? G.METEOR : G.SIGIL, x, z, r * (o.from ? 1.39 : 1.7), delay + (o.from ? .02 : .1), c), T = delay, d = [(x - F0.x) / T, -(F0.y - .2) / T, (z - F0.z) / T]; fx.meteors.push(rk); const zt = this; const dl = Math.hypot(...d), L = 1.1 + r * .42; sp.ax = d[0] / dl * L; sp.ay = d[1] / dl * L; sp.az = d[2] / dl * L; sp.w = .55 + r * .17;
    this.zones.push({ dur: delay, t: 0, step(dt) { const q = Math.min(1, this.t / delay), n = 1 - (1 - q) ** 2; if (!o.from) { rune.sx = rune.sz = r * (1.75 - .95 * n); rune.rot = q * 1.6; rune.a = .45 + q * .75; } src.x += d[0] * dt; src.y = Math.max(.3, src.y + d[1] * dt); src.z += d[2] * dt; sp.x = src.x - sp.ax * .5; sp.y = src.y - sp.ay * .5; sp.z = src.z - sp.az * .5; rk.x = src.x; rk.y = src.y; rk.z = src.z; if (Math.random() < dt * 70) { fx.embers(src.x, src.y, src.z, 1, c, { speed: 1.5, up: 2, life: .7 }); if (Math.random() < .35) fx.sprite(S.SMOKE, src.x, src.y, src.z, .55, .8, 0x2c2228, { a: .6, grow: 1 }); } }, end: () => { rk.dead = true; fx.release(rb); fx.release(sm); g.distort(x, z, r * 1.7, .5, o.ult ? .02 : .028); g.haze(x, z, r * 1.5, 1.5, .01); g.sound.play('impact', .05, o.mega ? 1 : 0); g.rig.shake(o.mega ? .7 : .3); g.rig.push(clamp(d[0] * .02, -.24, .24) || .1, .2); if (o.mega) { g.stop(.025); g.rig.kick(5); g.flash(c, .1); } fx.sprite(S.GLOW, x, .5, z, r * .75, .13, o.from ? 0xffb45a : 0xfff0c0, { i: o.from ? 1 : 2.6 }); fx.wave(x, z, r * 1.7, .4, 0xff9a40, .8); fx.embers(x, .4, z, 12, 0xffb040, { speed: 8, up: 9, g: 22, e: .6, size: .034, life: 1.3, drag: .7, i: 3 }); zt.blast(x, z, r, dmg, 'fire', { ...o, boomless: true }); fx.shards(x, .2, z, 9, 0x2e2226, { speed: 6, up: 9, size: .17 }); fx.shards(x, .2, z, 7, 0xff5a14, { speed: 8, up: 10, size: .08, glow: 2 }); fx.puff(x, .4, z, 1.1, 0x3d3040, 4, 1); fx.decal(G.FIRE, x, z, r * 1.25, o.from ? 3.6 : 5, c); if (o.from) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + rand(.8); fx.sprite(S.SMOKE, x + Math.cos(a) * r * .5, .4, z + Math.sin(a) * r * .4, r * rand(.4, .6), rand(.9, 1.4), 0x1a1418, { vx: Math.cos(a) * 1.6, vy: rand(.8, 1.6), vz: Math.sin(a), grow: 1.1, a: .6 }); } zt.fireZone(x, z, r * .8, o.ult ? 1.6 : o.brief ? 1 : 3, 5, o); } });
  }
  fireZone(x, z, r, dur, dmg, o = {}) { if (!o.quiet) this.g.world.burn.ignite(this.g, x, z, r); if (r < 1.3) this.g.fx.decal(G.FIRE, x, z, r * 1.2, dur * 1.3, E('fire'), { a: .32 }); this.g.fx.decal(G.GLOW, x, z, r * 1.5, dur, E('fire'), { a: .16 }); let k = 0; this.zones.push({ dur, t: 0, step: dt => { if ((k -= dt) <= 0) { k = .4; this.near(x, z, r, e => this.hit(e, dmg, 'fire', { kb: 0, stagger: 0, ...o })); } if (!o.quiet && Math.random() < dt * (7 + r * 7)) { const a = rand(TAU), q = r * Math.sqrt(rand(1)) * .85, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q * .8; if (this.g.world.burn.fuel(X, Z)) this.g.fx.blaze.add(X, Z, rand(.16, .28), rand(.16, .26), rand(.6, 1)); if (Math.random() < .5) this.g.fx.embers(x + Math.cos(a) * q, .15, z + Math.sin(a) * q * .8, 2, Math.random() < .5 ? 0xffb030 : 0xff5a10, { speed: 3.6, up: 6, size: .022, life: .7 }); } } }); }
  vortex(x, z, r, dur, tick, final, o = {}) {
    const g = this.g, fx = g.fx, c = E('arcane'); fx.form(F.GALAXY, x, .03, z, r * 1.2, dur, c); fx.form(F.STRANDS, x, .03, z, r * .92, dur, c, { h: 3.9 }); const orb = fx.sprite(S.HOLE, x, 1.5, z, r * .62, dur, c); g.fx.light(x, 1.7, z, c, 26, dur * 1.6); g.cinematic(dur * .85); let k = 0, m = 0; g.sound.play('vortex'); g.fx.waves.push({ x, z, r: r * 1.2, t: 0, d: dur, s: -.8, hold: true });
    g.haze(x, z, r * 1.05, dur, -.26, 1); this.wells.open(x, z, r, dur); this.zones.push({ dur, t: 0, step: dt => { orb.y = 1.05 + r * .16 + Math.sin(g.t * 6) * .1; this.near(x, z, r, e => { const dx = x - e.x, dz = z - e.z, l = Math.hypot(dx, dz) || 1, f = 26 * g.stats.pull / e.mass * Math.min(1, l) * dt; e.kx += dx / l * f; e.kz += dz / l * f; }); if ((k -= dt) <= 0) { k = .24; this.near(x, z, r, e => this.hit(e, tick, 'arcane', { kb: 0, stagger: .5, heavy: true, ...o })); } if ((m -= dt) <= 0) { m = .022; if (Math.random() < .22) { const a = rand(TAU), q = r * rand(.7, 1); fx.shards(x + Math.cos(a) * q, .3, z + Math.sin(a) * q, 1, 0x4c4260, { speed: .1, up: 5, size: .12, life: .9 }); } const a = rand(TAU), q = r * rand(.6, 1); fx.embers(x + Math.cos(a) * q, rand(.2, 1.5), z + Math.sin(a) * q, 1, c, { dir: a + Math.PI * .72, cone: .1, speed: q * 3.2, up: .4, g: 0, life: .45, drag: 1.2 }); } }, end: () => { g.sound.play('boom'); g.rig.shake(o.ult ? .8 : .36); this.blast(x, z, r * .85, final, 'arcane', { ...o, plain: true }); fx.wave(x, z, r * 1.45, .5, c, 1.3); fx.light(x, 1.5, z, c, 44, .4); fx.sprite(S.GLOW, x, .9, z, 1.5, .2, c, { i: 2 }); g.distort(x, z, r * 1.5, .42, .016); fx.puff(x, .5, z, r * .3, 0x1a0c2c, 4, r * .3); for (let i = 0; i < 44; i++) { const a = rand(TAU); fx.embers(x + Math.cos(a) * .3, rand(.4, 1.6), z + Math.sin(a) * .3, 1, i % 3 ? c : 0xffcf80, { dir: a + .7, cone: .25, speed: rand(6, 16), up: rand(1, 6), g: 9, size: rand(.022, .06), life: rand(.5, 1.1), drag: 2 }); } if (o.ult) { g.stop(.09); g.rig.kick(7); g.flash(c, .35); fx.wave(x, z, r * 2.2, .9, c, 1.6); fx.boom(x, 1.8, z, r * .75, 1.1, c); g.distort(x, z, r * 2.4, .8, .05); fx.shards(x, .5, z, 30, 0x8a5fc0, { speed: 13, up: 12, glow: .8 }); } } });
  }

  /* ---------- projectiles ---------- */
  shoot(o) {
    const fx = this.g.fx, p = { y: .95, r: .34, life: 1.1, sp: 19, pierce: 0, hits: new Set(), home: 0, size: .6, foe: false, t: 0, ...o }, l = Math.hypot(p.dx, p.dz) || 1; p.dx /= l; p.dz /= l; const c = p.c || E(p.el);
    p.spr = fx.sprite(p.type, p.x, p.y, p.z, p.size, 60, c, { w: p.w ?? p.size, i: p.i ?? 1.15 }); p.glow = fx.decal(G.GLOW, p.x, p.z, p.size * 3, 60, c, { a: p.ga ?? .8 }); p.rib = fx.ribbon(p, c, p.rw ?? p.size * .32, p.seek ? 6 : p.lance ? 2 : p.type === S.FIRE && !p.foe ? 4 : 0); if (p.lance) fx.lances.push(p.ice = { x: p.x, y: p.y, z: p.z, s: .3, yaw: Math.atan2(p.dz, p.dx), spin: rand(TAU), seed: rand(1) }); this.proj.push(p); return p;
  }
  endProj(p, pop = true) { const fx = this.g.fx; if (pop) this.g.world.jolt(p.x, p.z, .8, .8); p.dead = p.spr.dead = p.glow.dead = true; fx.release(p.rib); if (p.seek) { if (pop) this.implode(p.x, p.y, p.z, p.hits.size > 0 || p.t <= p.life); return; } if (p.ice) { p.ice.dead = true; if (pop) this.iceBurst(p.x, p.y, p.z, Math.atan2(p.dz, p.dx), p.t <= p.life); return; } if (pop && p.el === 'fire' && !p.foe && p.type === S.FIRE) this.scorch(p.x, p.y, p.z, !!p.boom, p.hits.size > 0); if (pop) { if (p.el !== 'fire' || p.foe) { fx.sprite(S.STAR, p.x, p.y, p.z, p.size * 1.9, .24, p.c || E(p.el)); fx.embers(p.x, p.y, p.z, 7, p.c || E(p.el), { speed: 5 }); } if (p.boom) this.blast(p.x, p.z, p.boom, p.dmg * .8, p.el, p.el === 'fire' ? { boomless: 'done' } : {}); if (p.el === 'frost' && !p.foe) fx.shards(p.x, .7, p.z, 3, 0xa5ecff, { size: .08, glow: .5 }); } }

  update(dt) {
    const g = this.g, W = g.world, P = g.player;
    for (const p of this.proj) {
      if (p.dead) continue; p.t += dt;
      if (p.seek) { // fan out, then bend in ever harder while gathering speed
        if (p.tgt && (p.tgt.dead || !p.tgt.solid) || !p.tgt && p.t > .12) p.tgt = this.relock(p); const T = p.tgt, k = Math.max(0, p.t - .12), a = Math.atan2(p.dz, p.dx), b = T ? Math.atan2(T.z - p.z, T.x - p.x) : p.a0, w = Math.min(24, k * 52 + (k > 0 ? 1.5 + p.home * .15 : 0)), n = a + clamp(angDiff(a, b), -w * dt, w * dt); p.dx = Math.cos(n); p.dz = Math.sin(n); p.sp = 11 + 13 * Math.min(1, p.t / .6) ** 1.6; if (T) p.y = damp(p.y, clamp(T.h * .5, .6, 1.6), 5, dt);
        if (Math.random() < dt * 34) g.fx.embers(p.x + rand(-.1, .1), p.y + rand(-.1, .1), p.z + rand(-.1, .1), 1, Math.random() < .5 ? 0xffb0f4 : 0x9a5cff, { speed: .6, up: .5, g: .4, life: .55, size: .022, i: 3 });
      } else if (p.home) { const t = this.nearest(p.x + p.dx * 2, p.z + p.dz * 2, 6.5, p.hits); if (t) { const a = Math.atan2(p.dz, p.dx), b = Math.atan2(t.z - p.z, t.x - p.x), n = a + clamp(angDiff(a, b), -p.home * dt, p.home * dt); p.dx = Math.cos(n); p.dz = Math.sin(n); } }
      if (p.curve) { const a = Math.atan2(p.dz, p.dx) + p.curve * dt; p.dx = Math.cos(a); p.dz = Math.sin(a); p.curve *= Math.exp(-3 * dt); }
      p.x += p.dx * p.sp * dt; p.z += p.dz * p.sp * dt; const s = p.spr, L = p.size * Math.min(1, .3 + p.t * 7); s.x = p.x; s.y = p.y; s.z = p.z; { const fast = 1 + clamp((p.sp - 8) / 26) * (p.type === S.ORB || p.type === S.VOLT ? .45 : .7); if (p.seek) { s.ax = p.dx * p.size * fast; s.az = p.dz * p.size * fast; } else { s.ax = p.dx * (p.type === S.ORB || p.type === S.VOLT ? p.size : L) * fast; s.az = p.dz * (p.type === S.ORB || p.type === S.VOLT ? p.size : L) * fast; } } // the faster it goes, the longer it is drawn p.glow.x = p.x; p.glow.z = p.z; if (p.ice) { const q = p.ice; q.x = p.x; q.y = p.y; q.z = p.z; q.yaw = Math.atan2(p.dz, p.dx); q.s = p.lance * Math.min(1, .45 + p.t * 7); s.ax = p.size; s.az = 0; const bx = p.x - p.dx * .4, bz = p.z - p.dz * .4; if (Math.random() < dt * 55) g.fx.embers(bx + rand(-.1, .1), p.y + rand(-.1, .12), bz + rand(-.1, .1), 1, Math.random() < .5 ? 0xffffff : 0x9fe9ff, { speed: .9, up: .8, g: 1.6, life: .75, size: .022, i: 3 }); if (Math.random() < dt * 26) g.fx.shards(bx, p.y - .2, bz, 1, 0xbdf2ff, { glow: .7, speed: 1.1, up: 1.4, size: .032, life: .8 }); if (Math.random() < dt * 20) g.fx.sprite(S.FLAKE, bx, p.y + rand(-.12, .16), bz, rand(.06, .12), rand(.5, .85), 0xbfefff, { vx: p.dx * 2 + rand(-.5, .5), vz: p.dz * 2 + rand(-.5, .5), vy: rand(-.5, .3) }); }
      if (p.y < 1.7 && p.el !== 'fire' && W.water?.on && (p.wk = (p.wk || 0) + p.sp * dt) > .3) { p.wk = 0; W.water.touch(g, p.x, p.z, .32, p.foe ? .012 : .02); }
      if (p.ice && !p.foe && (p.lit = (p.lit || 0) + p.sp * dt) > .7) { p.lit = 0; g.world.burn.douse(g, p.x, p.z, .9); }
      if (p.el === 'fire' && !p.foe && (p.lit = (p.lit || 0) + p.sp * dt) > .55) { p.lit = 0; g.world.burn.ignite(g, p.x, p.z, .62); }
      if (p.el === 'fire' && !p.foe && Math.random() < dt * 60) g.fx.embers(p.x, p.y, p.z, 1, Math.random() < .5 ? 0xffc050 : 0xff6a14, { speed: 1.4, up: 1.6, g: 3, life: .55, size: .03 });
      if (p.foe) { if (g.gear?.gifts?.snatch(p)) this.endProj(p); else if (!P.dead && (P.x - p.x) ** 2 + (P.z - p.z) ** 2 < (p.r + .2) ** 2 && P.hurt(p.dmg, p.dx, p.dz)) this.endProj(p); }
      else for (const e of g.enemies.list) if (!e.dead && e.solid && this.same(e) && !p.hits.has(e) && (e.x - p.x) ** 2 + (e.z - p.z) ** 2 < (p.r + e.r) ** 2) { p.hits.add(e); this.hit(e, p.dmg, p.el, { dx: p.dx, dz: p.dz, kb: p.kb ?? 5, big: !!p.boom, freeze: p.freeze || undefined, stagger: p.freeze ? 2 : undefined }); if (p.ice && p.pierce > 0) this.iceBurst(p.x, p.y, p.z, Math.atan2(p.dz, p.dx)); if (p.pierce-- <= 0) { this.endProj(p); break; } }
      if (!p.dead && !p.foe && g.breakUrns(p.x, p.z, p.r)) { if (p.pierce-- <= 0) this.endProj(p); } if (!p.dead && (p.t > p.life || W.blocked(p.x, p.z))) this.endProj(p, true);
    }
    this.proj = this.proj.filter(p => !p.dead); this.sigils(dt); { let b = null, bd = 200; for (const p of this.proj) { const d = (p.x - P.x) ** 2 + (p.z - P.z) ** 2 + (p.foe ? 40 : 0); if (d < bd) { bd = d; b = p; } } const T = this.trav ??= {}; g.fx.travel = b ? Object.assign(T, { x: b.x, y: b.y, z: b.z, c: b.c || E(b.el) }) : null; }
    for (const z of [...this.zones]) { z.t += dt; z.step?.(dt); if (z.t >= z.dur) { z.done = true; z.end?.(); } } this.zones = this.zones.filter(z => !z.done);
  }

  /* ---------- casting ---------- */
  primary(el, step, x, z, dx, dz) {
    const g = this.g, st = g.stats, a = Math.atan2(dz, dx), big = step === 2, sx = x + dx * .75, sz = z + dz * .75, m = P => P * g.player.empower(), fin = big ? 1.7 : 1; g.sound.play(el === 'fire' ? 'cast' : el); g.rig.shake(big ? .1 : el === 'fire' ? .08 : .035); g.fx.light(x + dx * 1.7, 1.1, z + dz * 1.7, E(el), 12, .16);
    // Bolts leave the staff crystal, kept close enough to the aim line to hit what is aimed at
    const T0 = g.player.staffTip, px = T0.x - x, pz = T0.z - z, fw = Math.max(.45, Math.min(1.25, px * dx + pz * dz)), sd = Math.max(-.32, Math.min(.32, pz * dx - px * dz)), mx = x + dx * fw - dz * sd, mz = z + dz * fw + dx * sd, my = Math.max(.8, Math.min(1.45, T0.y));
    const dir = q => ({ dx: Math.cos(a + q), dz: Math.sin(a + q), x: mx, z: mz, y: my, el, home: st.home });
    if (el === 'fire') { this.muzzle(mx, my, mz, a, big ? 1.35 : 1); if (big) this.shoot({ ...dir(0), type: S.FIRE, dmg: m(17), size: 1.05, w: .8, sp: 16, r: .5, boom: 1.9 }); else this.shoot({ ...dir(0), type: S.FIRE, dmg: m(12), size: .86, w: .6, sp: 23, r: .4, kb: 7, rw: .26 }); }
    if (el === 'frost') for (const q of big ? [-.24, -.12, 0, .12, .24] : [step ? .05 : -.05]) this.shoot({ ...dir(q), type: S.GLOW, lance: big ? .82 : 1.05, dmg: m(big ? 7.5 : 10.5), size: .5, w: .5, i: .16, sp: 25, life: .62, pierce: 2, rw: big ? .24 : .34 });
    if (el === 'arcane') { const tgt = this.lock(x, z, a); for (const q of big ? (st.seek ? [-.62, -.2, .2, .62] : [-.44, .14, .44]) : st.seek > 1 ? (step ? [.5, -.2] : [-.5, .2]) : [step ? .42 : -.42]) this.shoot({ ...dir(q), type: S.SEEK, seek: true, a0: a, tgt, dmg: m(big ? 8.5 : 10), size: .56, sp: 11, life: 1.7, home: 6 + st.home, i: 1.1, rw: .24 }); }
    if (el === 'lightning') {
      let t = null, best = 1e9; for (const e of g.enemies.list) { if (e.dead || !e.solid || !this.same(e)) continue; const ex = e.x - x, ez = e.z - z, d = Math.hypot(ex, ez), q = Math.abs(angDiff(a, Math.atan2(ez, ex))); if (d < 9 + e.r && q < .6 + .5 / Math.max(.5, d) && d + q * 7 < best) { best = d + q * 7; t = e; } }
      const c = E(el), s = { x: T0.x, y: T0.y, z: T0.z }; if (!t) { const r = 7.5, ex = x + dx * r, ez = z + dz * r; g.fx.bolt(s, { x: ex, y: .3, z: ez }, c, .8, .22, 1); this.zap(ex, .3, ez, c, fin > 1 ? 1.25 : 1); for (let i = 1; i < 9; i++) g.breakUrns(x + dx * i * .85, z + dz * i * .85, .5); return; }
      const seen = new Set(); let p = s; for (let i = 0; i < (big ? 4 : 2) + st.chain && t; i++) { seen.add(t); g.fx.bolt(p, { x: t.x, y: t.h * .5, z: t.z }, c, (i ? .7 : 1) * fin * .75, .22, 1); this.zap(t.x, t.h * .5, t.z, c, (big ? 1.25 : 1) * .82 ** i, Math.atan2(t.z - p.z, t.x - p.x)); this.hit(t, m(big ? 17 : 11) * .82 ** i, el, { kb: 3, dx: t.x - p.x, dz: t.z - p.z, big }); p = { x: t.x, y: t.h * .5, z: t.z }; t = this.nearest(p.x, p.z, 5, seen); } if (big) g.fx.decal(G.VOLT, p.x, p.z, 1.7, .4, c);
    }
  }
  /** Before the shot: sparks drawn out of the air in a tight spiral onto the crystal. */
  kindle(dur) {
    const g = this.g, P = g.player, L = [...Array(9)].map((_, i) => ({ a: i / 9 * TAU + rand(.4), r: rand(.45, .8), y: rand(-.35, .4), s: g.fx.sprite(S.GLOW, 0, -9, 0, .07, dur + .02, i % 3 ? 0xff8a24 : 0xffd27a, { i: 2.4 }) }));
    const z = { dur, t: 0, step: () => { const T = P.staffTip, k = Math.min(1, z.t / dur), q = 1 - k * k; for (const p of L) { const a = p.a + k * 5; p.s.x = T.x + Math.cos(a) * p.r * q; p.s.y = T.y + p.y * q; p.s.z = T.z + Math.sin(a) * p.r * q; p.s.w = p.s.ax = .04 + .05 * k; } }, end: () => { for (const p of L) p.s.dead = true; } }; this.zones.push(z);
  }
  /** The shot itself: a standing ring of fire the ball flies through, a tongue of flame, dark smoke rolling off it, sparks, a blink of warm light. */
  muzzle(x, y, z, a, k) {
    const g = this.g, fx = g.fx, dx = Math.cos(a), dz = Math.sin(a), X = x + dx * .3, Z = z + dz * .3, c = EL.fire.c;
    fx.form(F.MUZZLE, X, y, Z, .74 * k, .2, c, { yaw: a }); fx.form(F.CONE, x + dx * .1, y, z + dz * .1, 1.5 * k, .15, c, { yaw: a }); fx.light(x - dx * .25, y + .35, z - dz * .25, 0xff8a30, 30 * k, .12);
    for (let i = 0; i < 11; i++) { const b = i / 11 * TAU + rand(.3), s = Math.cos(b), u = Math.sin(b), q = .34 * k; fx.sprite(S.SMOKE, X - dz * s * q, y + u * q, Z + dx * s * q, rand(.13, .22) * k, rand(.28, .46), i % 3 ? 0x140b0c : 0x3a0d08, { vx: dx * 2.6 - dz * s * 1.5, vy: u * 1.5 + .3, vz: dz * 2.6 + dx * s * 1.5, grow: 1.1, a: .5 }); }
    fx.embers(X, y, Z, 8, 0xffb040, { dir: a, cone: .3, speed: 17, up: 2.4, g: 9, size: .034, life: .42, drag: 2.2, i: 3 }); g.player.kick(3.4 * k, 0, .7);
  }
  /** The well opens in front of the wizard, never on top; aimed toward the camera it needs a little more room. */
  ahead(x, z, dx, dz, tx, tz) { const d = Math.max(1.8 + 1.5 * Math.max(0, dz), Math.hypot(tx - x, tz - z)); return [x + dx * d, z + dz * d]; }
  signature(el, x, z, dx, dz, tx, tz) {
    if (el === 'frost') return this.frostNova(x, z); if (el === 'fire') return this.flameNova(x, z);
    const g = this.g, R = g.stats.sigR, c = E(el); g.rig.kick(2.2); g.fx.decal(G.SIGIL, x, z, 1.7, .55, c); g.fx.form(F.HELIX, x, .05, z, 1.5, .55, c, { h: 1.5, spin: 5 }); g.sound.play(el);
    if (el === 'lightning') { this.channel(); this.tempest(tx, tz, 4 * R * (1 + (g.stats.area?.lightning || 0))); }
    if (el === 'arcane') this.vortex(...this.ahead(x, z, dx, dz, tx, tz), 4.3 * R * (1 + (g.stats.area?.arcane || 0)), 2.1, 4, 24);
  }
  ultimate(el, x, z, dx, dz, tx, tz) {
    const g = this.g, c = E(el), o = { ult: true }; g.rig.kick(8); g.rig.shake(.6); g.flash(c, .16); g.fx.wave(x, z, 8, .8, c, 1.5); g.fx.decal(G.SIGIL, x, z, 4.5, 1.6, c); g.fx.form(F.CROWN, x, .05, z, 5, .7, c, { h: .8 }); for (let i = 0; i < 3; i++) g.after(i * .12, () => g.fx.form(F.HELIX, x, .05, z, 1.5 + i * .5, 1.1, c, { yaw: i * 2.1, h: 2.4 - i * .35, spin: 7 })); g.fx.sprite(S.BEAM, x, 3.4, z, 1, .9, c, { ax: 0, ay: 3.6, az: -1, w: 1.7 }); g.distort(x, z, 8, .6, .03); if (el !== 'frost') g.cinematic(el === 'arcane' ? 2.6 : 2.2); g.sound.play('react');
    if (el === 'fire') for (let i = 0; i < 14; i++) g.after(.2 + i * .15, () => { const e = Math.random() < .65 && this.nearest(tx + rand(-6, 6), tz + rand(-6, 6), 7), a = rand(TAU), r = rand(1, 6.5); this.meteor(e ? e.x : tx + Math.cos(a) * r, e ? e.z : tz + Math.sin(a) * r, 2.5, 34, .42, o); });
    if (el === 'lightning') this.channel(); if (el === 'lightning') for (let i = 0; i < 34; i++) g.after(.15 + i * .11, () => { const P = g.player, e = Math.random() < .8 && this.nearest(P.x + rand(-7, 7), P.z + rand(-6, 6), 8), a = rand(TAU), r = rand(2, 7.5); this.strike(e ? e.x : P.x + Math.cos(a) * r, e ? e.z : P.z + Math.sin(a) * r, 1.5, 21, o); });
    if (el === 'frost') { g.world.burn.douse(g, x, z, 10); g.sound.play('freeze'); g.fx.decal(G.FROST, x, z, 11, 4.4, c); g.cinematic(1.3); g.distort(x, z, 11, .8, .045); g.fx.mist(x, z, 7, 16, 0x7fc4d8); for (let i = 0; i < 60; i++) { const a = rand(TAU), q = rand(1, 9); g.fx.embers(x + Math.cos(a) * q, rand(.5, 4), z + Math.sin(a) * q, 1, 0xc8f4ff, { speed: .4, up: .2, g: .3, life: 3, size: .035 }); } for (let q = 0; q < 4; q++) g.after(q * .09, () => { const r = 2.4 + q * 2.1, n = 5 + q * 3; for (let i = 0; i < n; i++) { const a = i / n * TAU + rand(-.16, .16) + q * .4, h = rand(1.2, 1.9) + q * .22, rr = r + rand(-.35, .35); g.fx.cluster(x + Math.cos(a) * rr, z + Math.sin(a) * rr, h, rand(2.3, 3.1), c, Math.cos(a), Math.sin(a) * .8, 3); } this.near(x, z, r + 1, e => { if ((e.riftT || 0) > g.t) return; e.riftT = g.t + 1; this.hit(e, 72, el, { freeze: 3.4, big: true, stagger: 9, ...o }); }); g.breakUrns(x, z, r); }); g.fx.light(x, 3, z, c, 70, 1.2); }
    if (el === 'arcane') this.vortex(...this.ahead(x, z, dx, dz, tx, tz), 7, 3, 7, 105, o);
  }
  /** Take-off: a small rune ring and sparks thrown back along the path. */
  dashStart(el, x, z, a) { const fx = this.g.fx, c = E(el); fx.decal(G.SIGIL, x, z, 1.15, .5, c); fx.embers(x, .35, z, 14, c, { dir: a + Math.PI, cone: .55, speed: 9, up: 3.5, size: .035, life: .5, drag: 2.6, i: 3 }); fx.light(x, .8, z, c, 14, .22); }
  /** What each element leaves on the stone, a step at a time. */
  dashWake(el, x, z, dx, dz) {
    const fx = this.g.fx, c = E(el), s = rand(-.28, .28), px = x - dz * s, pz = z + dx * s; fx.decal(G.GLOW, x, z, .75, .5, c, { a: .5 });
    if (el === 'fire') fx.embers(px, .08, pz, 4, Math.random() < .5 ? 0xffb040 : 0xff5a14, { speed: 1, up: 2.6, g: .6, life: .9, size: .03 });
    if (el === 'lightning') fx.bolt({ x: px, y: .06, z: pz }, { x: px + dx * .5 + rand(-.55, .55), y: .06, z: pz + dz * .5 + rand(-.55, .55) }, c, .22, rand(.14, .3));
    if (el === 'frost') for (let i = 0; i < 2; i++) { const o = rand(-.4, .4), h = rand(.14, .36); fx.crystal(x - dz * o, z + dx * o, h, h * .3, rand(.55, .9), c, dx * .4 + rand(-.3, .3), dz * .4 + rand(-.3, .3), 0, { clear: .25, melt: .35 }); }
    if (el === 'arcane') { fx.embers(px, rand(.1, .7), pz, 2, Math.random() < .5 ? 0xffc0f8 : 0xa070ff, { speed: .4, up: .7, g: -.3, life: 1.1, size: .026, i: 3 }); fx.sprite(S.STAR, px, rand(.15, .6), pz, rand(.14, .26), rand(.25, .5), c, { i: 1.1 }); }
  }
  dashFx(el, x0, z0, x1, z1) {
    const g = this.g, c = E(el), dx = x1 - x0, dz = z1 - z0; g.fx.wave(x1, z1, 1.5, .5, c, .5, { a: .45 }); g.fx.puff(x1, .06, z1, .3, 0x6b6472, 2, .25); if (el === 'fire') for (let i = 0; i < 4; i++) g.after(i * .035, () => this.fireZone(x0 + dx * i / 3, z0 + dz * i / 3, .95, 1.7, 4));
    if (el === 'lightning') { g.fx.bolt({ x: x0, y: .8, z: z0 }, { x: x1, y: .8, z: z1 }, c, .8, .26, 1); g.fx.decal(G.VOLT, x0, z0, 1.6, .4, c); g.fx.decal(G.VOLT, x1, z1, 1.6, .4, c); g.sound.play('lightning'); const l = Math.hypot(dx, dz) || 1; this.near((x0 + x1) / 2, (z0 + z1) / 2, l / 2 + 1, e => { const t = clamp(((e.x - x0) * dx + (e.z - z0) * dz) / (l * l)), d = Math.hypot(e.x - x0 - dx * t, e.z - z0 - dz * t); if (d < 1.1 + e.r) this.hit(e, 12, el, { stagger: 2 }); }); }
    if (el === 'frost') { g.fx.decal(G.FROST, x0, z0, 2.1, 1.5, c); g.fx.shards(x0, .3, z0, 6, 0xa5ecff, { glow: .5 }); this.near(x0, z0, 2.1, e => this.hit(e, 8, el, { freeze: 1 })); }
    if (el === 'arcane') { g.fx.sprite(S.ORB, x0, 1, z0, .8, .4, c); g.fx.decal(G.SIGIL, x0, z0, 2, .42, c); g.after(.38, () => { g.sound.play('arcane'); this.blast(x0, z0, 2.1, 17, el); }); }
  }
}
const E = el => EL[el].c;
