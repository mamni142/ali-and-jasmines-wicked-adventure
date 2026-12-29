// What a hero keeps for good beside clothes and gold: charms in the pocket, marks cut into spells, runes, a medal, gems, and the notices still to be answered. Rules only.
import * as THREE from 'three/webgpu';
import { G, S } from '../engine/vfx.js';
import { rand, damp, TAU } from '../engine/util.js';
import { BOOK, CLASSES } from './classes.js';
import { EL } from './spells.js';

const KEY = 'wickwood-hoard', el = (s, k, v) => { s.el[k] += v; }, pc = v => Math.round(v * 100);
export const POCKETS = 10;
/** Charms: small things with one stubborn idea each. Ten fit in the pockets. c: what the picture is tinted with. */
export const CHARMS = {
  thimble: { name: 'Tin Thimble', icon: 'shield', c: '#cfd8e6', price: 120, text: '+30 maximum health', note: 'Too big for a thumb. Just right for a heart.', up: s => { s.hp += 30; } },
  match: { name: 'Wet Match', icon: 'fire', c: '#ff8a3a', price: 130, el: 'fire', text: '+14% fire damage', note: 'It lights when it wants to, and it wants to.', up: s => el(s, 'fire', .14) },
  cork: { name: 'Lightning Cork', icon: 'bolt', c: '#7fc4ff', price: 130, el: 'lightning', text: '+14% lightning damage', note: 'Whatever is in the bottle would like a word.', up: s => el(s, 'lightning', .14) },
  spoon: { name: 'Icicle Spoon', icon: 'ice', c: '#9fefff', price: 130, el: 'frost', text: '+14% frost damage', note: 'Every soup is cold soup.', up: s => el(s, 'frost', .14) },
  star: { name: 'Bent Star', icon: 'star', c: '#d59bff', price: 130, el: 'arcane', text: '+14% arcane damage', note: 'It fell on something hard. The something is gone.', up: s => el(s, 'arcane', .14) },
  pellet: { name: 'Owl Pellet', icon: 'eye', c: '#e8c87a', price: 170, text: '+8% critical chance', note: 'Do not open it. Do not ask.', up: s => { s.crit += .08; } },
  nail: { name: 'Rusty Nail', icon: 'hammer', c: '#d8764a', price: 160, text: '+30% critical damage', note: 'It has been in worse places than your pocket.', up: s => { s.critDmg += .3; } },
  boot: { name: 'Left Boot Lace', icon: 'swirl', c: '#a8e07a', price: 120, text: '+7% movement speed', note: 'The right one is still running.', up: s => { s.speed += .07; } },
  quill: { name: 'Impatient Quill', icon: 'book', c: '#f0e0b0', price: 160, text: '+8% cast speed', note: 'It has finished the sentence before you have thought it.', up: s => { s.castK += .08; } },
  hourglass: { name: 'Cracked Hourglass', icon: 'clock', c: '#ffd27a', price: 190, text: 'Q, E and R return 10% sooner', note: 'A little time leaks out on your side.', up: s => { s.artCd *= .9; } },
  feather: { name: 'Goose Feather', icon: 'swirl', c: '#eef2ff', price: 130, text: 'Dash recovers 15% sooner', note: 'The goose was not asked. The goose remembers.', up: s => { s.dashCd *= .85; } },
  dice: { name: 'Loaded Die', icon: 'gem', c: '#ff7a9a', price: 170, text: '+25% signature charge', note: 'All six sides say six. One of them is lying.', up: s => { s.charge *= 1.25; } },
  plate: { name: 'Old Shield Rivet', icon: 'shield', c: '#9ab0c8', price: 170, text: '8% less damage taken', note: 'All that is left of a very good idea.', up: s => { s.taken *= .92; } },
  globe: { name: 'Snow Globe', icon: 'orb', c: '#b8f0ff', price: 140, text: 'Freezing lasts 20% longer', note: 'The tiny house inside has a light on.', up: s => { s.freeze *= 1.2; } },
  bell: { name: 'Polite Bell', icon: 'crown', c: '#ffe09a', price: 180, text: '+20% damage to foes that are still unhurt', note: 'It rings once, so they know who it was.', hit: e => e.hp >= e.max * .98 ? .2 : 0 },
  apron: { name: "Butcher's Apron", icon: 'skull', c: '#e0605a', price: 180, text: '+20% damage to foes below 30% health', note: 'Wipe clean. Do not wash.', hit: e => e.hp < e.max * .3 ? .2 : 0 },
  button: { name: "Giant's Button", icon: 'orb', c: '#c8905a', price: 200, text: '+15% damage to elites, rivals and bosses', note: 'He is still holding his coat shut with one hand.', hit: e => e.boss || e.elite || e.K?.rival ? .15 : 0 },
  tooth: { name: 'Loose Tooth', icon: 'fire', c: '#ffe8d0', price: 180, text: '+15% damage to burning, chilled, shocked or otherwise suffering foes', note: 'Yours or theirs, it has not decided.', hit: (e, g) => g.spells.ails(e) ? .15 : 0 },
  moth: { name: 'Moth Lantern', icon: 'heart', c: '#ffb46a', price: 160, text: 'Defeated foes give back 3 health', note: 'They come to the light, and leave something behind.', kill: 3 },
  storm: { name: 'Pocket Storm', icon: 'bolt', c: '#8ad4ff', price: 220, text: 'Every eighth hit calls lightning down', note: 'Keep the pocket buttoned.', eighth: 1 },
  cake: { name: 'Honey Cake', icon: 'heart', c: '#ffcf5a', price: 150, text: 'Falling below 30% health heals 50. Once between rests', note: 'Nan Wicker bakes them. She will know if you do not eat it.', cake: 1 },
  thumb: { name: "Merchant's Thumb", icon: 'coin', c: '#ffd24a', price: 110, text: 'Charms cost 20% less', note: 'Kept on the scales, where it belongs.', thrift: .2 },
  /* the cursed ones: more of one thing, less of another. Only the rift gives these away */
  crown: { name: 'The Hollow Crown', icon: 'crown', c: '#c46bff', cursed: 1, text: '+35% spell damage, but 35 less maximum health', note: 'It was made for a smaller head.', up: s => { s.dmg *= 1.35; s.hp -= 35; } },
  heel: { name: 'Glass Heel', icon: 'swirl', c: '#e06bff', cursed: 1, text: '+18% movement speed and dash 25% sooner, but 20% more damage taken', note: 'Do not look down.', up: s => { s.speed += .18; s.dashCd *= .75; s.taken *= 1.2; } },
  candle: { name: 'The Greedy Candle', icon: 'fire', c: '#b45bff', cursed: 1, text: '+60% signature charge, but Q, E and R return 15% later', note: 'It burns at both ends, and in the middle.', up: s => { s.charge *= 1.6; s.artCd *= 1.15; } },
  thread: { name: 'Black Thread', icon: 'eye', c: '#a05bff', cursed: 1, text: '+15% critical chance and +50% critical damage, but 25% more damage taken', note: 'Something is still sewing.', up: s => { s.crit += .15; s.critDmg += .5; s.taken *= 1.25; } } };
/** Marks that can be cut into one spell, three deep. */
export const MARKS = {
  heavy: { name: 'Weight', icon: 'hammer', c: '#ffb04a', v: .12, text: v => `+${v}% damage` }, keen: { name: 'Edge', icon: 'eye', c: '#ff7a7a', v: .1, text: v => `+${v}% critical chance` }, cruel: { name: 'Barb', icon: 'star', c: '#ff5a9a', v: .3, text: v => `+${v}% critical damage` },
  first: { name: 'First Word', icon: 'bolt', c: '#8ad8ff', v: .3, text: v => `+${v}% damage to foes that are still unhurt` }, hunter: { name: 'Giant Bane', icon: 'crown', c: '#ffe07a', v: .2, text: v => `+${v}% damage to elites, rivals and bosses` }, ruin: { name: 'Salt', icon: 'skull', c: '#d8a0ff', v: .2, text: v => `+${v}% damage to suffering foes` },
  swift: { name: 'Haste', icon: 'clock', c: '#9affc0', v: .1, only: k => k !== 'prim' && k !== 'ult', text: v => `Returns ${v}% sooner` }, hungry: { name: 'Hunger', icon: 'heart', c: '#ff6a6a', v: .02, only: k => k !== 'prim', text: v => `Gives back ${v}% of its damage as health, a little at a time` }, bright: { name: 'Brightness', icon: 'orb', c: '#e0b0ff', v: .3, only: k => k !== 'ult', text: v => `+${v}% signature charge from its hits` } };
export const RUNES = [
  { id: 'might', name: 'Rune of Might', icon: 'fire', c: '#ff9a4a', per: '+2% spell damage', up: (s, n) => { s.dmg *= 1 + .02 * n; } }, { id: 'vigour', name: 'Rune of Vigour', icon: 'heart', c: '#ff6a6a', per: '+6 maximum health', up: (s, n) => { s.hp += 6 * n; } },
  { id: 'hours', name: 'Rune of Hours', icon: 'clock', c: '#9ad0ff', per: 'Every spell returns 1.5% sooner', up: (s, n) => { s.artCd *= 1 - .015 * n; s.sigCd *= 1 - .015 * n; } }, { id: 'stone', name: 'Rune of Stone', icon: 'shield', c: '#b8c4d8', per: '1.5% less damage taken', up: (s, n) => { s.taken *= 1 - .015 * n; } },
  { id: 'thrift', name: 'Rune of Thrift', icon: 'coin', c: '#ffd24a', per: 'Charms cost 4% less', up: () => { } }];
export const RUNE_TOP = 5, runeCost = n => 2 + 2 * n;
export const MEDALS = [
  { id: 'hearth', name: 'The Hearth Penny', icon: 'heart', c: '#ff8a5a', price: 6, text: '+25 maximum health', up: s => { s.hp += 25; } }, { id: 'swallow', name: 'The Swallow', icon: 'swirl', c: '#8ad8ff', price: 8, text: 'Dash recovers 20% sooner', up: s => { s.dashCd *= .8; } },
  { id: 'anvil', name: 'The Little Anvil', icon: 'hammer', c: '#ffb04a', price: 10, text: '+10% spell damage', up: s => { s.dmg *= 1.1; } }, { id: 'owl', name: 'The Barn Owl', icon: 'eye', c: '#ffe07a', price: 10, text: '+8% critical chance', up: s => { s.crit += .08; } },
  { id: 'moon', name: 'The Second Moon', icon: 'orb', c: '#c8a0ff', price: 12, text: '+30% signature charge', up: s => { s.charge *= 1.3; } }, { id: 'wick', name: 'The Last Candle', icon: 'fire', c: '#ffd27a', price: 16, text: 'A blow that should end you leaves a quarter of your health. Once between rests', up: () => { } }];
/** What the haven wants done. k: what is counted. */
export const TASKS = [
  ['kills1', 'kill', 60, 'Quieter Roads', 'Defeat 60 creatures', 'skull', 0, 2, 'The carts are late. Something keeps eating the horses.'], ['elite1', 'elite', 8, 'The Big Ones', 'Defeat 8 elites', 'crown', 2, 0, 'You will know them. They glow, and they know it.'], ['gate3', 'gate', 3, 'Doors of Stone', 'Wake 3 rune gates', 'orb', 2, 1, 'My grandfather walked to Frostveil. I would rather not.'],
  ['font2', 'font', 2, 'A Long Drink', 'Drink from 2 healing fonts', 'heart', 0, 2, 'Bring back a jar, if you think of it.'], ['rival1', 'rival', 1, 'Mind Your Manners', 'Win a duel against a rival wizard', 'star', 3, 1, 'She has been standing in that road since spring.'], ['trap2', 'trap', 2, 'Watch Your Step', 'Pass 2 gauntlets of wards', 'bolt', 1, 2, 'The wards were put there to keep someone out. Nobody remembers whom.'],
  ['charm3', 'charm', 3, 'Full Pockets', 'Come by 3 charms', 'gem', 1, 1, 'Ottoline is asking after customers. Loudly.'], ['brew3', 'brew', 3, 'One for the Road', 'Drink 3 brews', 'swirl', 0, 2, 'It is on the house. The house would like it finished.'], ['forge3', 'mark', 3, 'Fine Print', 'Cut 3 marks into your spells', 'hammer', 2, 0, 'Ines says a spell without a mark is only a rumour.'],
  ['boss1', 'boss', 1, 'Something Old', 'Put a guardian to rest', 'crown', 4, 2, 'It was asleep when we moved here. Truly.'], ['chest6', 'chest', 6, 'Finders', 'Open 6 chests', 'coin', 1, 1, 'Not stealing, if there is moss on it.'], ['urn40', 'urn', 40, 'Spring Cleaning', 'Break 40 urns, crates and barrels', 'hammer', 0, 2, 'Nobody will miss them. Nobody ever does.'],
  ['react25', 'react', 25, 'Bad Chemistry', 'Set off 25 elemental reactions', 'swirl', 1, 2, 'S. Halfmoon is taking notes from a safe distance.'], ['dmgF', 'fire', 6000, 'Ash Wednesday', 'Deal 6000 fire damage', 'fire', 1, 1, 'Not near the thatch.'], ['dmgL', 'lightning', 6000, 'Loud Weather', 'Deal 6000 lightning damage', 'bolt', 1, 1, 'The weathercock has resigned.'], ['dmgI', 'frost', 6000, 'An Early Winter', 'Deal 6000 frost damage', 'ice', 1, 1, 'Mother Puddle needs ice. A great deal of ice.'], ['dmgA', 'arcane', 6000, 'Loose Threads', 'Deal 6000 arcane damage', 'star', 1, 1, 'Something is pulling at the hem of the sky. Pull back.'],
  ['trade3', 'trade', 3, 'Fair Is Fair', 'Swap 3 charms with Fenn Toadsworth', 'coin', 1, 1, 'He has never been cheated. He checks.'], ['kills2', 'kill', 400, 'Much Quieter Roads', 'Defeat 400 creatures', 'skull', 3, 3, 'The horses have written to thank you.'], ['rival4', 'rival', 4, 'The Last Word', 'Win 4 duels', 'star', 4, 3, 'There is a very small club for people like you.'], ['boss6', 'boss', 6, 'Good Night, All', 'Put 6 guardians to rest', 'crown', 8, 5, 'Then perhaps we can have the festival.'], ['peak', 'peak', 1, 'The Top of the World', 'Defeat Korgath on Mount Frostspire', 'ice', 10, 6, 'If you get that high, wave.'], ['clean', 'clean', 1, 'Not a Scratch', 'Pass a gauntlet without being hit', 'eye', 3, 2, 'I will not believe it. Do it anyway.']
].map(([id, k, n, name, text, icon, gems, runes, say]) => ({ id, k, n, name, text, icon, gems, runes, say }));

const num = v => Math.max(0, Math.round(+v) || 0);
export class Hoard {
  constructor(g) { this.book = CHARMS; this.g = g; this.stock = []; this.hits = 0; this.ate = this.saved = false; this.T = 0; this.gemless = 0; this.load(); this.fill(); this.make(); }
  /* ---------- kept between visits ---------- */
  load() { Object.assign(this, { gems: 0, coins: 0, charms: [], marks: {}, life: 0, runes: {}, medals: [], medal: null, n: {}, got: {} }); try { const d = JSON.parse(localStorage.getItem(KEY)); if (d?.v !== 1) return; this.gems = num(d.gems); this.coins = num(d.coins); this.life = Math.min(100, num(d.life)); this.charms = [...new Set((d.charms || []).filter(k => Object.hasOwn(CHARMS, k)))].slice(0, POCKETS); for (const r of RUNES) this.runes[r.id] = Math.min(RUNE_TOP, num(d.runes?.[r.id])); this.medals = MEDALS.map(m => m.id).filter(k => d.medals?.includes(k)); this.medal = this.medals.includes(d.medal) ? d.medal : null; for (const t of TASKS) { this.n[t.k] = num(d.n?.[t.k]); if (d.got?.[t.id]) this.got[t.id] = 1; } for (const C of CLASSES) for (const s of this.slots(C)) for (const k in MARKS) { const v = Math.min(3, num(d.marks?.[C.id]?.[s]?.[k])); if (v) ((this.marks[C.id] ||= {})[s] ||= {})[k] = v; } } catch { } }
  save() { this.dirty = false; try { localStorage.setItem(KEY, JSON.stringify({ v: 1, gems: this.gems, coins: this.coins, charms: this.charms, marks: this.marks, life: this.life, runes: this.runes, medals: this.medals, medal: this.medal, n: this.n, got: this.got })); } catch { } }
  done() { this.g.gear.apply(); this.save(); this.news = (this.news || 0) + 1; }
  /* ---------- how it bends the numbers ---------- */
  over(s) { s.hp += this.life; for (const k of this.charms) CHARMS[k].up?.(s); for (const r of RUNES) if (this.runes[r.id]) r.up(s, this.runes[r.id]); MEDALS.find(m => m.id === this.medal)?.up(s); return s; }
  get cls() { return CLASSES[this.g.talents.c]; }
  slots(C = this.cls) { return ['prim', 'sig', C.core, C.util, ...C.learn, 'ult']; }
  spell(k, C = this.cls) { return BOOK[k]?.name || { prim: 'Left click spell', sig: 'Right click spell', ult: 'Signature' }[k]; }
  mark(k) { return this.g.src && this.g.player === this.g.me ? this.marks[this.cls.id]?.[this.g.src]?.[k] || 0 : 0; }
  swift(k) { return this.g.player === this.g.me ? 1 - (this.marks[this.cls.id]?.[k]?.swift || 0) * MARKS.swift.v : 1; }
  /** One blow of one's own: how much more, how much likelier, how much crueller. */
  strike(e, kind) {
    const g = this.g, H = this.H ||= {}; H.m = 1; H.crit = H.cd = 0; H.ch = 1; if (g.player !== g.me) return H; let m = 0; for (const k of this.charms) m += CHARMS[k].hit?.(e, g) || 0; const v = k => this.mark(k) * MARKS[k].v; m += v('heavy'); if (e.hp >= e.max * .98) m += v('first'); if (e.boss || e.elite || e.K?.rival) m += v('hunter'); const r = v('ruin'); if (r && g.spells.ails(e)) m += r; H.m = 1 + m; H.crit = v('keen'); H.cd = v('cruel'); H.ch = 1 + v('bright');
    if (this.charms.includes('storm') && !e.prop && ++this.hits % 8 === 0) { const x = e.x, z = e.z; g.after(.08, () => { g.src = null; g.spells.strike(x, z, 1.5, 22); }); } return H;
  }
  dealt(d, kind, e) { if (e.prop || this.g.player !== this.g.me) return; this.count(kind, d); const h = this.mark('hungry') * MARKS.hungry.v; if (h) { this.owed = Math.min(12, (this.owed || 0) + d * h); if (this.owed >= 1 && !this.g.me.dead) { const n = Math.floor(this.owed); this.owed -= n; this.g.me.hp = Math.min(this.g.me.max, this.g.me.hp + n); } } }
  killed(e) { this.count('kill'); if (e.elite) this.count('elite'); const P = this.g.me; if (this.charms.includes('moth') && !P.dead) P.mend(3); if (e.elite && Math.random() < .25) this.give(1, 0, e); }
  /** The last candle. */
  spare(P) { const g = this.g; if (this.medal !== 'wick' || this.saved || P !== g.me) return false; this.saved = true; P.hp = Math.max(1, Math.round(P.max * .25)); P.inv = P.blink = 1.8; g.hud.callout(P.x, 2.6, P.z, 'The last candle', '#ffd27a'); g.sound.play('ready'); g.fx.embers(P.x, 1, P.z, 30, 0xffd27a, { speed: 3, up: 7, g: 3, life: 1.2, size: .034 }); return true; }
  /* ---------- counting ---------- */
  count(k, n = 1) { if (this.g.demo?.on) return; const was = this.n[k] || 0; this.n[k] = was + n; this.dirty = true; for (const t of TASKS) if (t.k === k && was < t.n && was + n >= t.n && !this.got[t.id]) this.g.hud?.toast(`Notice answered: ${t.name}. Collect at the board in Askhögen Haven`); }
  ready(t) { return !this.got[t.id] && (this.n[t.k] || 0) >= t.n; }
  claim(t) { if (!this.ready(t)) return false; this.got[t.id] = 1; this.gems += t.gems; this.coins += t.runes; this.save(); return true; }
  give(gems, coins, at) { const g = this.g; this.gems += gems; this.coins += coins; this.dirty = true; const w = [gems && `+${gems} ${gems > 1 ? 'gems' : 'gem'}`, coins && `+${coins} rune ${coins > 1 ? 'coins' : 'coin'}`].filter(Boolean).join('   '), P = at || g.me; if (w) { g.hud.callout(P.x, 2.9, P.z, w, '#8fe8ff', 'small'); g.sound.play('chime', .1); g.fx.embers(P.x, .8, P.z, 14, 0x7fe0ff, { speed: 2.4, up: 6, g: 6, life: .9, size: .034 }); } }
  /* ---------- charms ---------- */
  price(k) { const less = (this.charms.includes('thumb') ? .2 : 0) + (this.runes.thrift || 0) * .04; return Math.round(CHARMS[k].price * (1 - less) / 5) * 5; }
  draw(n, not = []) { const mine = this.cls.el, L = Object.keys(CHARMS).filter(k => !CHARMS[k].cursed && !this.charms.includes(k) && !not.includes(k) && (!CHARMS[k].el || CHARMS[k].el === mine)).map(k => [k, Math.random()]).sort((a, b) => a[1] - b[1]).slice(0, n).map(q => q[0]); return L; }
  cursed(n) { return Object.keys(CHARMS).filter(k => CHARMS[k].cursed && !this.charms.includes(k)).sort(() => Math.random() - .5).slice(0, n); }
  fill() { this.stock = this.g.talents ? this.draw(5) : []; }
  add(k) { if (this.charms.includes(k) || this.charms.length >= POCKETS) return false; this.charms.push(k); this.count('charm'); this.done(); return true; }
  drop(k) { const i = this.charms.indexOf(k); if (i < 0) return false; this.charms.splice(i, 1); this.done(); return true; }
  rest() { this.ate = this.saved = false; this.fill(); }
  /* ---------- marks ---------- */
  /** Three marks for three of the spells one has. */
  choose(n = 3) { const own = this.slots().filter(k => !BOOK[k] || this.g.arts.on(k)), M = this.marks[this.cls.id] || {}, L = own.flatMap(s => Object.keys(MARKS).filter(k => (!MARKS[k].only || MARKS[k].only(s)) && (M[s]?.[k] || 0) < 3).map(k => ({ s, k }))), out = []; while (out.length < n && L.length) { const q = L.splice(Math.random() * L.length | 0, 1)[0]; if (!out.some(o => o.k === q.k) && (out.filter(o => o.s === q.s).length < 1 || L.length < 6)) out.push(q); } return out; }
  cut({ s, k }) { const M = (this.marks[this.cls.id] ||= {})[s] ||= {}; M[k] = Math.min(3, (M[k] || 0) + 1); this.count('mark'); this.done(); const g = this.g, P = g.me, m = MARKS[k]; g.sound.play('merge'); g.sound.play('ready'); g.hud.callout(P.x, 2.6, P.z, `${m.name} ${'I'.repeat(M[k])}`, m.c); g.fx.decal(G.SIGIL, P.x, P.z, 2, 1.1, 0xffb04a); g.fx.embers(P.x, 1.2, P.z, 34, 0xffc060, { speed: 6, up: 5, g: 11, life: .9, size: .034, i: 3 }); g.coop?.look?.(); }
  forge(sub, then, out = 'Leave it') { const g = this.g, L = this.choose(), M = this.marks[this.cls.id] || {}; if (!L.length) { g.hud.toast('Every spell you know carries all it can'); return false; } g.offer.cards({ title: 'The mark takes hold', sub, out, items: L.map(q => { const m = MARKS[q.k], n = M[q.s]?.[q.k] || 0; return { name: m.name, icon: m.icon, c: m.c, tag: this.spell(q.s), text: `${m.text(Math.round(m.v * 100 * (n + 1)))}${n ? `. Now ${Math.round(m.v * 100 * n)}%` : ''}`, note: `Mark ${'I'.repeat(n + 1)} of III`, q }; }), pick: it => { then?.(); this.cut(it.q); }, leave: () => { } }); return true; }
  words(k, n) { const m = MARKS[k]; return m.text(Math.round(m.v * 100 * n)); }
  /* ---------- the crystal that is left where a fight was won ---------- */
  make() {
    const g = this.g, geo = new THREE.OctahedronGeometry(.42, 0).toNonIndexed(), n = geo.attributes.position.count, C = new Float32Array(n * 3), a = new THREE.Color(0xffb347), b = new THREE.Color(0xfff0c0), d = new THREE.Color(0xc2502a); geo.scale(.72, 1.35, .72); for (let i = 0; i < n; i++) { const f = i / 3 | 0, c = [a, b, d, a, d, a, b, d][f % 8]; c.toArray(C, i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(C, 3)); const m = new THREE.MeshBasicNodeMaterial({ vertexColors: true }); this.gem = new THREE.Mesh(geo, m); this.gem.visible = false; this.gem.frustumCulled = false; g.scene?.add(this.gem); this.at = null;
  }
  crystal(x, z) { const g = this.g; if (this.at) return; const q = { x, z }; g.world.resolve?.(q, .8); this.at = { x: q.x, z: q.z, t: 0, glow: null }; g.sound.play('chime'); g.fx.wave(q.x, q.z, 3.4, .7, 0xffb04a, .8); g.hud.toast('A forge crystal rises. It can cut one mark into a spell'); }
  act(g) { const q = this.at, P = g.me; if (!q || q.t < .5 || Math.hypot(q.x - P.x, q.z - P.z) > 2.3) return null; return { text: 'Touch the forge crystal', use: () => { if (!this.forge('The crystal is hot, and will only write once. Which spell, and what?', () => this.shatter())) this.shatter(); } }; }
  shatter() { const g = this.g, q = this.at; if (!q) return; this.at = null; this.gem.visible = false; g.fx.shards(q.x, 1.2, q.z, 14, 0xffb04a, { speed: 6, up: 5, size: .09, glow: 1 }); g.fx.embers(q.x, 1.2, q.z, 30, 0xffd27a, { speed: 6, up: 4, g: 8, life: .8, size: .032, i: 3 }); g.sound.play('crack'); }
  /* ---------- each frame ---------- */
  reset() { this.at = null; if (this.gem) this.gem.visible = false; this.rest(); this.owed = 0; }
  update(dt) {
    const g = this.g, P = g.me; if (this.dirty && (this.T -= dt) <= 0) { this.T = 3; this.save(); }
    if (!this.ate && this.charms.includes('cake') && !P.dead && P.hp < P.max * .3) { this.ate = true; P.mend(50); g.hud.callout(P.x, 2.5, P.z, 'Honey cake', '#ffcf5a'); g.sound.play('heal'); }
    const q = this.at; if (!q) return; q.t += dt; const far = Math.hypot(q.x - P.x, q.z - P.z) > 60; if (far) return void this.reset2(); const m = this.gem, k = Math.min(1, q.t / .7), y = (g.world.floor?.(q.x, q.z) || 0) + 1.25 * k + Math.sin(g.t * 1.8) * .1; m.visible = true; m.position.set(q.x, y, q.z); m.rotation.y = g.t * 1.3; m.scale.setScalar(k * (1 + Math.sin(g.t * 5) * .03));
    if ((q.n = (q.n || 0) - dt) <= 0) { q.n = .9; g.fx.decal(G.SIGIL, q.x, q.z, 1.25, 1.4, 0xffa040, { a: .55 }); g.fx.sprite(S.GLOW, q.x, y, q.z, 2, 1.3, 0xff9a3a, { i: .35 }); } if (Math.random() < dt * 12) g.fx.embers(q.x + rand(-.4, .4), y - .4, q.z + rand(-.4, .4), 1, 0xffc060, { speed: .6, up: 2.2, g: -.4, life: 1.1, size: .026, i: 2.4 });
  }
  reset2() { this.at = null; this.gem.visible = false; }
}
