// The Shattered Crown of Aethelgard: one tale in five acts, told by the people of the Haven and ended on a mountain. It asks for nothing that the world does not already hold.
import { need, setHeroic, isHeroic } from './math.js';
import { roll, nameOf, TIERS } from './loot.js';
import { regionAt, KEEPS, POWERS, TOWN } from '../world/worldMap.js';
import { TRADES } from '../world/town.js';
import { ANVIL } from '../world/townsfolk.js';
import { FAR } from '../world/realms.js';
const KEY = 'wickwood-saga', keep = id => KEEPS.find(k => k.id === id), power = id => POWERS.find(p => p.id === id), trade = id => TRADES.find(t => t.id === id);
export const ACTS = [
  { no: 'Prologue', name: 'The Night It Broke', line: 'A crown fell out of the sky, and the wood began to dream badly.', lv: [1, 4], c: '#ffd27a' },
  { no: 'Act I', name: 'Heart of Cinders', line: 'Something under the Emberwoods has never stopped burning.', lv: [5, 9], c: '#ff8a3c' },
  { no: 'Act II', name: 'Wrath of the Sky-Spire', line: 'The storm over Stormcrag has a master. He is counting.', lv: [10, 14], c: '#7db4ff' },
  { no: 'Act III', name: 'The Architect\'s Betrayal', line: 'Whoever drew the crown also drew the place where it would break.', lv: [15, 19], c: '#c994ff' },
  { no: 'Act IV', name: 'The Glacial Ascent', line: 'Above the storm, below the stars, someone is wearing what is left.', lv: [20, 25], c: '#8fe6ff' }];
/** The pieces of the crown: who held them. */
export const SHARDS = [['Ember Seal Shard', '#ff8a3c'], ['Tempest Shard', '#7db4ff'], ['Astral Shard', '#c994ff']];
const STEPS = [
  { a: 0, k: 'talk', who: 'smith', t: 'Speak with Brannoc at his forge', pay: .3, say: 'You saw it too? A light like a dropped sun, and then three more, smaller. Now everything with teeth has come down to the Clearing. Thin them out, and I will tell you what I think it was.' },
  { a: 0, k: 'kill', n: 12, t: 'Put down the beasts that have lost their way', pay: .5, item: 1 },
  { a: 0, k: 'talk', who: 'enchanter', t: 'Ask Sivra what fell from the sky', pay: .3, say: 'The Crown of Aethelgard. It kept the seasons in their places. It is in pieces now, and three of the old powers have picked one up. You can tell by the weather.' },
  { a: 0, k: 'talk', who: 'alchemist', t: 'Let Mother Puddle look you over', pay: .4, item: 1, say: 'Hold out your tongue. Hm. Brave, mostly. Grimbark has the first piece, dear, under the burning trees. He was a kind old oak before it got into him.' },
  { a: 1, k: 'go', id: 'autumn', t: 'Follow the smoke into the Emberwoods', pay: .2 },
  { a: 1, k: 'hold', id: 'autumn', t: 'Break Captain Cinderhelm in Emberwatch Keep', pay: .5, item: 2 },
  { a: 1, k: 'lord', id: 'autumn', t: 'Free Grimbark from the ember in his heart', pay: .9, item: 2, shard: 0 },
  { a: 1, k: 'talk', who: 'smith', t: 'Bring the Ember Seal Shard to Brannoc', pay: .4, forge: true, say: 'Look at that. It does not go out. Lay it in my forge and I can work metal the way my grandmother did. Bring what you wear to the anvil whenever you like. It will cost you, but it will be worth it.' },
  { a: 2, k: 'go', id: 'storm', t: 'Climb towards the thunder over Stormcrag', pay: .2 },
  { a: 2, k: 'hold', id: 'storm', t: 'Break Captain Galebreaker in Thunderspire Keep', pay: .5, item: 2 },
  { a: 2, k: 'lord', id: 'storm', t: 'Bring Vaelen down out of his sky', pay: .9, item: 3, shard: 1 },
  { a: 2, k: 'talk', who: 'enchanter', t: 'Ask Sivra to read the Tempest Shard', pay: .4, say: 'There is a maker\'s mark on the inside. Malakor. He was the Architect of the crown, and he taught me my letters. He did not find his piece. He kept it. He built it to break.' },
  { a: 3, k: 'go', id: 'astral', t: 'Find the Architect\'s ruins', pay: .2 },
  { a: 3, k: 'hold', id: 'astral', t: 'Break Captain Voidmantle in Starfall Citadel', pay: .5, item: 2 },
  { a: 3, k: 'lord', id: 'astral', t: 'Unmake Malakor\'s last drawing', pay: .9, item: 3, shard: 2 },
  { a: 3, k: 'talk', who: 'enchanter', t: 'Lay the three shards before Sivra', pay: .4, item: 2, say: 'They fit. All but the band. The one who caught that has carried it up Frostspire, and the mountain has grown round them. The way up is open now. Korgath was only ever cold and alone. Be quick, and be kind if you can.' },
  { a: 4, k: 'go', id: 'peak', t: 'Set foot on Mount Frostspire', pay: .3 },
  { a: 4, k: 'go', id: 'peak4', t: 'Climb to the Crown of Zero', pay: .6, item: 3 },
  { a: 4, k: 'lord', id: 'peak', t: 'Take the last of the crown from Korgath', pay: 1.2, item: 3, end: true }];
/** What the town says between errands; [act] is where the tale stands, 5 when it is over. */
const WORDS = {
  smith: [null, 'Emberwatch Keep holds the gate to Grimbark. Take the captain first, then the tree.', 'The shard sings when the hammer lands. I have not slept, and I have not minded.', 'Malakor paid me once, for a door with no other side. I should have asked.', 'Mountain steel goes brittle. Let me look at it before you climb.', 'My anvil has a crown on its sign now. Too much? Good.'],
  enchanter: [null, 'Fire remembers what it was before. Remind Grimbark.', 'Vaelen counts between the flash and the thunder. Move on the last number.', 'He taught me to draw a straight line. I am going to be very cross with him.', 'Three shards and a mountain. I have laid out a cushion, in case it all fits.', 'The seasons are back in their places. Spring apologised.'],
  alchemist: [null, 'If you catch fire, dear, do not run. I have a salve for walking.', 'Metal buttons, in that weather? Suit yourself.', 'Never trust a man who draws his own ceiling.', 'Drink something warm first. Then something warmer.', 'I made a cake shaped like a crown. It sank. It is still a crown.'] };
const WATCH = [null, ['Smoke in the west, every night. That is not chimneys.', 'Emberwatch stopped answering our lamps a month ago.', 'If you go to the red wood, stay on the stones.'], ['One light fewer in the sky since Grimbark. I will take it.', 'Thunder out of a clear sky. I have written it down.', 'They say the Haven has a champion. I say wipe your feet.'], ['The stars moved. I was watching. They MOVED.', 'Sivra has not shouted at anyone all day. I am worried.', 'Two shards in a sergeant\'s town. I have doubled the watch.'], ['Nobody comes down from Frostspire. Be the first.', 'I have packed you a sandwich. That is an order.', 'We will keep a lamp in the south window.'], ['Quiet. ACTUALLY quiet. I do not know what to do with my hands.', 'They want to put up a statue. I asked for one of the lamp boy as well.', 'Evening, your... no. Just evening. Well done.']];
export class Campaign {
  constructor(g) { this.g = g; this.step = 0; this.n = 0; this.opened = -1; this.tier = false; this.loops = 0; this.hush = 0; try { const d = JSON.parse(localStorage.getItem(KEY)); if (d) { this.step = Math.min(STEPS.length, Math.max(0, d.step | 0)); this.n = d.n | 0; this.opened = d.opened ?? -1; this.tier = !!d.tier; this.loops = d.loops | 0; } } catch { } setHeroic(this.tier); }
  save() { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, step: this.step, n: this.n, opened: this.opened, tier: this.tier, loops: this.loops })); } catch { } }
  get now() { return STEPS[this.step] || null; }
  get act() { return this.now ? this.now.a : 5; }
  get shards() { return SHARDS.map((_, i) => STEPS.findIndex(s => s.shard === i) < this.step); }
  get forge() { return this.loops > 0 || this.step > STEPS.findIndex(s => s.forge); }
  /** Where the needle points: at the gate that is still shut, it points to the keep instead. */
  goal() {
    const s = this.now, g = this.g, P = g.player; if (!s || P.x > 290) return null; if (s.k === 'talk') return trade(s.who); if (s.k === 'kill') return Math.hypot(P.x - TOWN.x, P.z - TOWN.z) < TOWN.r + 4 ? { x: 0, z: 0 } : null;
    if (s.id === 'peak' || s.id === 'peak4') return P.z > -196 ? { x: -14, z: -206 } : power('peak'); if (s.k === 'lord' && this.barred(s)) return keep(s.id); return s.k === 'lord' ? power(s.id) : keep(s.id);
  }
  barred(s) { const i = POWERS.findIndex(p => p.id === s.id); return i < 4 && !this.g.world.houses.on[i]; }
  text() { const s = this.now; if (!s) return ''; return s.k === 'lord' && s.id !== 'peak' && this.barred(s) ? `${s.t}. The keep still bars the gate` : s.t; }
  /** Somebody in the town has something to say about it. */
  talk(t) { const s = this.now, g = this.g; if (s?.k !== 'talk' || s.who !== t.id) return null; return { text: `Speak with ${t.name}`, use: () => { g.talk = { id: t.id, at: t, name: t.name, role: t.role, say: s.say, offer: ACTS[s.a].name }; g.hud.talk(g.talk); g.sound.play('ui'); this.done(); } }; }
  word(id) { return this.act ? WORDS[id]?.[this.act] : null; }
  killed() { const s = this.now; if (s?.k !== 'kill' || this.g.state === 'title') return; this.n++; this.fresh = true; if (this.n >= s.n) this.done(); }
  met(s) { const g = this.g, P = g.player; if (s.k === 'go') { const r = P.x > FAR ? '' : regionAt(P.x, P.z); return s.id === 'peak' ? r.startsWith('peak') : r === s.id; } if (s.k === 'hold') return !!g.world.houses.holds.find(h => h.id === s.id)?.won; if (s.k === 'lord') return !!g.enemies.guard.won[POWERS.findIndex(p => p.id === s.id)]; return false; }
  update(dt) {
    const g = this.g; if (g.state !== 'play' || g.player.dead) return; this.hush = Math.max(0, this.hush - dt); if (this.hush > 0 || g.duel || g.enemies.guard.scene) return; const s = this.now;
    if (s && this.opened < s.a) { this.opened = s.a; this.save(); this.hush = 5.4; g.quest.open(s.a); return; } if (s && this.met(s)) { this.done(); return; }
    if (!this.said || this.said !== this.act + 1) { this.said = this.act + 1; const n = g.world.guests.all.find(q => q.id === 'holt'); this.first ||= n?.lines; if (n) { n.lines = WATCH[this.act] || this.first; n.said = -1; } }
  }
  done(far) {
    const g = this.g, s = this.now, P = g.me, A = ACTS[s.a]; if (!s) return; const lvl = Math.max(1, Math.min(g.talents.level, A.lv[1] + (this.tier ? 5 : 0))), gold = Math.round((20 + 22 * (s.a + 1)) * (s.pay + .4)), xp = Math.round(need(lvl) * s.pay * .5); this.step++; this.n = 0; this.save();
    g.gear.gold += gold; g.gear.save(); g.talents.gain(xp); if (s.item !== undefined) { const it = roll({ lvl: Math.max(lvl, A.lv[0]), tier: s.item }); if (!g.gear.add(it)) g.drops.spill(it, P.x, P.z); else g.hud.found?.(it); g.social?.log?.(`You received ${nameOf(it, P.hero)}`); }
    g.quest.reward(s, { gold, xp, shard: s.shard }); if (!far && g.coop?.on) g.coop.send({ t: 'qs', s: this.step - 1 }); this.hush = s.shard !== undefined ? 4.6 : s.k === 'talk' ? 5 : 1.6; if (s.end) { this.hush = 99; g.after(5, () => this.finale()); }
  }
  /** Two who walk together walk through the tale together, as long as they stand on the same page. */
  hear(m) { const g = this.g; if (m.t === 'qh') { if (g.coop.link.role === 'guest') setHeroic(!!m.h); this.mate = m.s | 0; return; } if (m.t === 'qs' && (m.s | 0) === this.step && this.now) { g.hud.toast(`${g.coop.name} did this for you both`); this.done(true); } }
  meet() { this.g.coop.send({ t: 'qh', s: this.step, h: this.tier ? 1 : 0 }); }
  part() { setHeroic(this.tier); this.mate = undefined; }
  finale() {
    const g = this.g; this.hush = 0; if (g.state !== 'play') { g.after(2, () => this.finale()); return; } g.quest.finale(() => g.offer.cards({ title: 'The crown is whole', sub: 'The seasons are back in their places. What will you do with a world at peace?', wait: .8, out: 'Leave it for now', items: [{ name: 'Heroic World', tag: 'The tale begins again', text: 'Every foe grows five levels stronger, and Korgath guards more legends. You keep everything you own.', note: 'It can be turned off in the pause book', c: '#ffb04a', icon: 'crown' }, { name: 'A quiet evening', tag: 'The world as it is', text: 'Roam, delve and collect. Everybody in the Haven knows your name.', note: 'The Heroic World waits in the pause book', c: '#9fd8ff', icon: 'heart' }], pick: (q, i) => { if (!i) this.again(); } }));
  }
  again() { this.loops++; this.step = 0; this.n = 0; this.opened = -1; this.heroic(true); this.g.world.houses.holds.forEach(h => { h.won = false; }); for (let i = 0; i < 7; i++) this.g.enemies.guard.won[i] = 0; this.save(); }
  heroic(on) { this.tier = on; setHeroic(on); this.save(); this.g.sound.play(on ? 'ready' : 'ui'); this.g.hud.banner(on ? 'Heroic World' : 'The world breathes out', on ? 'Every foe stands five levels taller. So does what they carry.' : 'The foes are as they were.'); if (this.g.coop?.on && this.g.coop.link.role === 'host') this.meet(); }
  /* ---------- Brannoc's anvil, once the ember lies in it ---------- */
  smithy() {
    const g = this.g, P = g.me, t = trade('smith'), a = ANVIL(t); if (!this.forge || Math.hypot(P.x - a.x, P.z - a.z) > 1.7) return null; return { text: 'Use the masterwork forge', use: () => {
      const G = g.gear, L = Object.entries(G.on).filter(([, it]) => it).sort((x, y) => (x[1].m || 0) - (y[1].m || 0) || y[1].tier - x[1].tier).slice(0, 4); if (!L.length) return g.hud.toast('Wear something first. Brannoc works on what you wear'); const cost = it => Math.round((40 + it.lvl * 14) * (it.tier + 1) * ((it.m || 0) + 1) * .5);
      g.offer.cards({ title: 'The masterwork forge', sub: `The ember burns white. Each piece can be worked three times. You carry ${G.gold} gold.`, out: 'Leave the anvil', items: L.map(([k, it]) => { const m = it.m || 0, c = cost(it); return { name: nameOf(it, P.hero), k, it, c: TIERS[it.tier].css, icon: 'hammer', off: m > 2 || G.gold < c, tag: m > 2 ? 'Finished' : `Masterwork ${m + 1} of 3`, text: m > 2 ? 'There is nothing left to teach it.' : 'Every number on it grows by a tenth.', note: m > 2 ? '' : `${c} gold` }; }), pick: q => { const it = q.it; G.gold -= cost(it); it.m = (it.m || 0) + 1; for (const s in it.st) it.st[s] = Math.max(it.st[s] + 1, Math.round(it.st[s] * 1.1)); G.done(); g.sound.play('impact'); g.sound.play('clank', .1); g.after(.35, () => g.sound.play('ready')); g.fx.embers(a.x, 1.1, a.z, 60, 0xffb84a, { speed: 4, up: 5, g: 6, life: 1, size: .03, i: 3 }); g.fx.light(a.x, 1.6, a.z, 0xffa040, 40, .7); g.rig.kick?.(0, .3); g.hud.callout(a.x, 2.3, a.z, `Masterwork ${it.m}`, '#ffd27a'); } });
    } };
  }
}
export { isHeroic };
