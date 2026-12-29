// What sets the elite of the deep places apart: fire at their heels, a cold that hangs about them, or a shell of light that keeps growing back.
import { G, S } from '../engine/shaders.js';
import { TAU, rand } from '../engine/util.js';
const { hypot: hyp, cos, sin } = Math;
export const AFFIX = { molten: { name: 'Molten', css: '#ff9a4a', c: 0xff6a1a, text: 'Leaves fire where it walks and bursts when it falls.' }, rime: { name: 'Frost Aura', css: '#9fe0ff', c: 0x7fd4ff, text: 'Slows whoever stands close.' }, ward: { name: 'Arcane Shield', css: '#d0a8ff', c: 0xb07aff, text: 'A shell of light that grows back until its bearer falls.' } };
const NAMES = Object.keys(AFFIX);
/** Which one: always the same for the same place, so that two players see the same. */
export const affixAt = (x, z, el) => { const n = Math.abs(Math.round(x * 3 + z * 7)); return n % 2 ? NAMES[n % 3] : { fire: 'molten', frost: 'rime', arcane: 'ward' }[el] || NAMES[n % 3]; };
export class Affixes {
  constructor(g) { this.g = g; this.L = []; this.pools = []; }
  put(e, k) { if (!AFFIX[k]) return; e.affix = k; e.aft = rand(1, 2.4); this.L.push(e); }
  clear() { this.L.length = 0; for (const p of this.pools) p.d.dead = true; this.pools.length = 0; }
  update(dt) {
    const g = this.g, fx = g.fx, P = g.player; if (!this.L.length && !this.pools.length) return;
    for (const p of this.pools) { p.t += dt; const live = p.t > p.warn; if (live && !p.lit) { p.lit = true; p.d.dead = true; p.d = fx.decal(G.FIRE, p.x, p.z, p.r * 1.15, p.T - p.warn, 0xff6a1a); g.sound.play('fire', .1, .5); if (p.burst) { fx.wave(p.x, p.z, p.r * 1.3, .4, 0xff7a2a, 1); g.rig.shake(.2); fx.embers(p.x, .3, p.z, 16, 0xff9a40, { speed: 6, up: 7 }); } } if (live && Math.random() < dt * 7) { const a = rand(TAU), r = rand(p.r); fx.blaze.add(p.x + cos(a) * r, p.z + sin(a) * r, rand(.4, .8), .28, .6); } if (live && !P.dead && !(P.dashT > 0) && p.t < p.T - .3 && hyp(P.x - p.x, P.z - p.z) < p.r && p.t - (p.hurt ?? -9) > .6) { p.hurt = p.t; P.hurt((p.burst && p.t - p.warn < .1 ? 18 : 7) * p.dmg, 0, 0); } }
    this.pools = this.pools.filter(p => p.t < p.T || (p.d.dead = true, false));
    for (const e of this.L) {
      if (e.gone || e.dead) { if (e.dead && e.affix === 'molten' && !e.gone && !e.aftd) { this.pool(e, 2.6, .9, 2.4, true); } e.aftd = true; continue; }
      if (e.state === 'spawn') continue; const d = hyp(P.x - e.x, P.z - e.z), A = AFFIX[e.affix]; if (d < 9 && !e.told) { e.told = true; g.hud.callout(e.x, e.h * e.size + .9, e.z, A.name, A.css); }
      if (e.affix === 'molten') { if (Math.random() < dt * 9) fx.embers(e.x + rand(-.5, .5), rand(.2, e.h), e.z, 1, 0xff8a30, { speed: .8, up: 2.6, g: -.4, life: .8, size: .035 }); if (e.woke !== false && d < 14 && (e.aft -= dt) < 0) { e.aft = 2.8; this.pool(e, 1.35, .75, 4.4); } }
      else if (e.affix === 'rime') { if ((e.aft -= dt) < 0) { e.aft = 1.1; fx.wave(e.x, e.z, 3.5, 1.1, 0x8fd8ff, .3); } if (Math.random() < dt * 8) { const a = rand(TAU); fx.embers(e.x + cos(a) * rand(3.4), .3, e.z + sin(a) * rand(3.4), 1, 0xcfeeff, { speed: .4, up: .8, g: -.1, life: 1.2, size: .05, kind: 1 }); } if (d < 3.5 && !P.dead) P.mired = g.t + .25; }
      else if (!(e.ward > 0) && !e.far && d < 14 && (e.aft -= dt) < 0) { e.aft = 7; const w = Math.round(e.max * .16); e.ward = w; e.hp += w; e.wardHp = e.hp; e.wardT = 6; e.wardC = A.c; fx.sprite(S.STAR, e.x, e.h * .7, e.z, 1.2, .3, A.c, { i: .9 }); fx.wave(e.x, e.z, e.r + 1.4, .45, A.c, .6); g.sound.play('merge', .1); }
    }
    this.L = this.L.filter(e => !e.gone && !e.aftd);
  }
  pool(e, r, warn, T, burst) { const fx = this.g.fx; if (this.pools.length > 13) { this.pools[0].d.dead = true; this.pools.shift(); } this.pools.push({ x: e.x, z: e.z, r, warn, T: warn + T, t: 0, dmg: e.dmg / (e.K?.dmg || e.dmg || 1), burst, d: fx.decal(G.CIRCLE, e.x, e.z, r, warn, 0xff4326) }); }
}
