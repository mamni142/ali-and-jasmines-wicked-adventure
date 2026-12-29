// When two elements meet: what they are called, how hard they go off and what is left hanging in the air. And what a storm of any kind does inside an open singularity.
import * as THREE from 'three/webgpu';
import { G, S } from '../engine/vfx.js';
import { F } from '../engine/forms.js';
import { rand, TAU } from '../engine/util.js';
export const REACT = {
  'frost|lightning': { name: 'Superconduct Shatter', dmg: 34, r: 3.3, c: 0x9fe4ff, ice: 1, arcs: 1 }, 'arcane|fire': { name: 'Astral Detonation', dmg: 44, r: 3.9, c: 0xff5fc0, soot: 1 }, 'fire|frost': { name: 'Thermal Shock', dmg: 36, r: 3, c: 0xffc27a, soot: 1, steam: 1 },
  'fire|lightning': { name: 'Plasma Overload', dmg: 36, r: 4.1, c: 0xffa040, kb: 15, soot: 1, web: 1, stun: .8 }, 'arcane|lightning': { name: 'Flux Cascade', dmg: 26, r: 2.6, c: 0x9a7bff, arcs: 1 }, 'arcane|frost': { name: 'Crystal Collapse', dmg: 30, r: 3.6, c: 0x8fb4ff, kb: -9, ice: 1 }
};
/** Something frozen solid, struck by fire or lightning. */
export const THERMAL = { name: 'Thermal Shatter', dmg: 48, r: 4.3, c: 0xffd9a8, kb: 10, ice: 2, steam: 2, stop: .05, stun: .7 };
export const meet = (a, b, iced) => iced && (a === 'fire' || a === 'lightning') && b === 'frost' ? THERMAL : REACT[[a, b].sort().join('|')];
const hex = c => '#' + new THREE.Color(c).getHexString();

export function react(s, e, r, el) {
  const g = s.g, fx = g.fx, { x, z } = e, near = []; e.reactCd = .7; g.hoard.count('react'); if (g.stats.pass?.confluence && g.t > (s.riverT || 0)) { s.riverT = g.t + 1; g.addCharge(15); } s.boomN = g.t - (s.boomT ?? -9) < .3 ? s.boomN + 1 : 0; s.boomT = g.t; const lead = s.boomN < 2, sm = lead ? 1 : .5; /* when a whole pack goes off together the first two carry the show */ g.stop(r.stop || .04); g.rig.shake(r.ice === 2 || r.web ? .5 : .42); g.sound.play('react', .1); g.reactions++;
  if (g.t > (s.saidT || 0) || r.name !== s.said) { s.saidT = g.t + .35; s.said = r.name; g.hud.callout(x, e.h + .6, z, r.name, hex(r.c)); } g.addCharge(5);
  if (lead) fx.wave(x, z, r.r * 1.5, .55, r.c, 1.3); if (el === 'fire' || r.web) s.explode(x, 1, z, r.r * (lead ? .55 : .3)); else { fx.boom(x, 1, z, r.r * .8 * sm, .75, r.c); fx.sprite(S.STAR, x, 1, z, r.r * .9 * sm, .3, r.c, { i: .5 }); } if (lead) g.distort(x, z, r.r * 1.6, .5, .028); fx.light(x, 1.6, z, r.c, lead ? 40 : 12, .5); fx.embers(x, .8, z, 42 * sm | 0, r.c, { speed: 13, up: 10, life: 1.1, size: .08 });
  if (r.ice) { const big = r.ice > 1; fx.shards(x, .6, z, (big ? 26 : 16) * sm | 0, 0x9fe6ff, { speed: big ? 11 : 8, up: big ? 11 : 9, glow: .5, size: big ? .2 : .16, life: big ? 2.4 : 1.6 }); if (big) { fx.shards(x, .9, z, 22 * sm | 0, 0xe2fbff, { speed: 14, up: 8, glow: .8, size: .08, life: 2 }); g.sound.play('shatter', .04); } if (lead) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + rand(.4), h = rand(.9, 1.7) * (big ? .7 : 1); fx.crystal(x + Math.cos(a) * .5, z + Math.sin(a) * .45, h, h * .2, rand(.5, .8), 0x36c9e8, Math.cos(a) * 1.1, Math.sin(a) * .9); } fx.mist(x, z, 1.6, 5, 0x7fc4d8); }
  if (r.steam) { g.sound.play('burn'); for (let i = 0; i < 4 * r.steam + 3; i++) { const a = rand(TAU), q = r.r * Math.sqrt(rand(1)) * .55; g.after(rand(.16), () => g.world.burn.cloud(g, x + Math.cos(a) * q, rand(.2, .9), z + Math.sin(a) * q * .8, rand(.6, 1) * (r.steam > 1 ? 1.2 : .9))); } }
  if (r.soot) { fx.puff(x, .6, z, 1.1, 0x33283a, 4, .9); fx.decal(G.FIRE, x, z, r.r * .85, 3.2, r.c); }
  if (r.web && lead) web(s, e, r);
  if (r.arcs) { const seen = new Set([e]); let p = e; for (let i = 0; i < 4; i++) { const n = s.nearest(p.x, p.z, 6, seen); if (!n) break; seen.add(n); fx.bolt({ x: p.x, y: 1, z: p.z }, { x: n.x, y: 1, z: n.z }, r.c, .9, .3); const m = n; g.after(.05 * i, () => s.hit(m, r.dmg * .55, 'lightning', { raw: true, big: true, stagger: 3 })); p = n; } }
  s.near(x, z, r.r, t => near.push(t)); for (const t of near) { const again = g.t - (t.brunt ?? -9) < .3 ? .35 : 1; t.brunt = g.t; s.hit(t, r.dmg * .72 * (g.stats.pass?.confluence ? 1.4 : 1) * (t === e ? 1.15 : .8) * again, el, { how: 'blast', core: t === e || Math.hypot(t.x - x, t.z - z) < r.r * .5, raw: true, big: true, heavy: true, combo: true, kb: r.kb ?? 7, dx: t === e ? undefined : t.x - x, dz: t.z - z, stagger: 5, stun: r.stun || .6 }); }
}
/** Overload: a ring of white-hot plasma, and for a third of a second everyone in it is wired to everyone else. */
function web(s, e, r) {
  const g = s.g, fx = g.fx, { x, z } = e; g.sound.play('thunder', .05); fx.wave(x, z, r.r * 1.15, .3, 0x6fb8ff, 1.2); g.gustAt?.(x, z);
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + rand(.4), q = r.r * rand(.6, .95); fx.bolts.add({ x: x + Math.cos(a) * .3, y: .7, z: z + Math.sin(a) * .3 }, { x: x + Math.cos(a) * q, y: .08, z: z + Math.sin(a) * q }, { w: rand(.11, .18), dur: rand(.14, .24), fork: .5, wild: 1.4, hue: rand(.5) }); }
  for (const d of [.03, .13, .24]) g.after(d, () => { const L = []; s.near(x, z, r.r + 2.6, t => L.push(t)); for (let i = 1; i < Math.min(9, L.length); i++) { const a = L[i - 1], b = L[i]; fx.bolts.add({ x: a.x, y: a.h * .6, z: a.z }, { x: b.x, y: b.h * .6, z: b.z }, { w: .14, dur: .12, fork: .25, wild: 1.4 }); b.st.jolt = .2; fx.embers(b.x, b.h * .6, b.z, 5, Math.random() < .5 ? 0xffd080 : 0xbfe8ff, { speed: 7, up: 4, g: 18, e: .5, size: .024, life: .5, i: 3 }); } });
}

/** An open singularity drinks whatever goes off inside it and gives it back larger. */
export class Wells {
  constructor(g) { this.g = g; this.list = []; }
  open(x, z, r, dur) { this.list.push({ x, z, r, until: this.g.t + dur, next: 0 }); }
  clear() { this.list.length = 0; }
  /** How much larger a blast of `el` becomes here: 1 when nothing is open. */
  swell(x, z, r, el) {
    if (el === 'arcane') return 1; const g = this.g, fx = g.fx; this.list = this.list.filter(w => w.until > g.t); const w = this.list.find(w => Math.hypot(w.x - x, w.z - z) < w.r * .9 + r * .5); if (!w) return 1;
    if (g.t > w.next) { w.next = g.t + .45; const c = { fire: 0xff9a3c, lightning: 0x7fd4ff, frost: 0xa8f0ff }[el]; g.hud.callout(w.x, 3, w.z, 'COMBO!', '#ffd24a', 'combo'); g.addCharge(12); g.stop(.04); g.sound.play('react', .1); g.sound.play('chime'); g.flash(new THREE.Color(c), .08); fx.wave(w.x, w.z, w.r * 1.7, .5, c, 1.3); fx.form(F.GALAXY, w.x, .04, w.z, w.r * 1.35, .5, new THREE.Color(c)); fx.light(w.x, 1.8, w.z, c, 50, .45); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, q = w.r * rand(.5, 1); fx.embers(w.x + Math.cos(a) * q, rand(.3, 1.4), w.z + Math.sin(a) * q, 1, i % 3 ? c : 0xffe08a, { dir: a + 1.2, cone: .2, speed: rand(4, 9), up: rand(3, 8), g: 9, life: rand(.7, 1.2), size: .036, i: 3 }); } }
    return 1.45;
  }
}
