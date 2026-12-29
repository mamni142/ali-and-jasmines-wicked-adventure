// What a fight came to: a card when a great foe falls, and the last page when the hero does.
import { TOWN } from '../world/worldMap.js';
const time = s => `${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`, big = n => Math.round(n).toLocaleString('en-US');
const cell = ([k, v]) => `<div><b>${v}</b>${k}</div>`;
export class Tally {
  constructor(g) { this.g = g; this.reset(); this.duel = false; const el = this.el = document.createElement('section'); el.id = 'spoils'; el.setAttribute('aria-live', 'polite'); document.querySelector('#hud').append(el); }
  reset() { this.t0 = this.g.t; this.f = this.fresh(); this.run = this.fresh(); this.lords = 0; this.el?.classList.remove('on'); }
  fresh() { return { t: this.g.t, dealt: 0, best: 0, taken: 0, hits: 0, gold: this.g.gear?.gold || 0, kills: this.g.kills || 0 }; }
  blow(d) { for (const f of [this.f, this.run]) { f.dealt += d; if (d > f.best) f.best = d; } }
  wound(d) { for (const f of [this.f, this.run]) { f.taken += d; f.hits++; } }
  update() { const on = !!this.g.duel; if (on !== this.duel) { this.duel = on; if (on) { this.f = this.fresh(); this.el.classList.remove('on'); } } }
  /** A great foe has fallen. The card asks for nothing and goes by itself. */
  won(name, first, gems, coins) {
    const g = this.g, f = this.f; this.lords++; const T = g.t - f.t, gold = Math.max(0, (g.gear.gold || 0) - f.gold);
    g.after(4.4, () => { if (g.state !== 'play' || g.player.dead) return; this.el.innerHTML = `<small>${first ? 'First victory' : 'Victory'}</small><h2>${name}</h2><div class="nums">${[['Time', time(T)], ['Damage', big(f.dealt)], ['Best hit', big(f.best)], [f.hits ? 'Hits taken' : 'Untouched', f.hits]].map(cell).join('')}</div><p><span>+${gems} gems</span><span>+${coins} rune coins</span>${gold ? `<span>+${gold} gold</span>` : ''}</p><button type="button">Return to the Haven</button>`;
      this.el.querySelector('button').onclick = e => { e.stopPropagation(); this.el.classList.remove('on'); this.home(); }; this.el.classList.add('on'); clearTimeout(this.to); this.to = setTimeout(() => this.el.classList.remove('on'), 13000); });
  }
  home() { const g = this.g; if (g.duel || g.world.sealed || g.coop?.fight) { g.sound.play('deny'); g.hud.toast('Finish this fight first'); return false; } if (Math.hypot(g.player.x - TOWN.x, g.player.z - TOWN.z) < 9) { g.hud.toast('You are already in the Haven'); return false; } g.world.spire.go(g, { x: TOWN.x - .4, z: TOWN.z + 3.4 }, 1.15); return true; }
  /** The last page. */
  lost() { const g = this.g, r = this.run; document.querySelector('#stats').innerHTML = [['Time awake', time(g.t - r.t)], ['Foes laid to rest', g.kills], ['Damage', big(r.dealt)], ['Best hit', big(r.best)], ['Reactions', g.reactions], ['Great foes', this.lords], ['Relics', g.own.length]].map(cell).join(''); }
}
