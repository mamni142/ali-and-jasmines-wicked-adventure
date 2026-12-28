// What can be found and worn: five tiers, seven places on the body, rolled bonuses, named legends. Rules only; the look lives elsewhere.
import { rand, pick, clamp } from '../engine/util.js';
import { Gifts } from './gifts.js';

/** How much every level adds to a piece, and where it stops. */
const GROW = .05, TOP = 30;
export const TIERS = [
  { id: 'common', name: 'Common', css: '#9ca3af', c: 0x9ca3af, mul: 1, roll: 0, w: 56, price: 1, trim: 0x8d8a92 },
  { id: 'uncommon', name: 'Uncommon', css: '#22c55e', c: 0x22c55e, mul: 1.22, roll: 1, w: 28, price: 2.2, trim: 0xa9793f },
  { id: 'rare', name: 'Rare', css: '#3b82f6', c: 0x3b82f6, mul: 1.48, roll: 2, w: 11.5, price: 5, trim: 0xa9bcd6 },
  { id: 'epic', name: 'Epic', css: '#a855f7', c: 0xa855f7, mul: 1.75, roll: 3, w: 3.6, price: 12, trim: 0xc99be8 },
  { id: 'legendary', name: 'Legendary', css: '#f59e0b', c: 0xf59e0b, mul: 2.2, roll: 3, w: .9, price: 30, trim: 0xffc64a }];
/** Where things are worn. Names come in pairs: what Ali calls it, what Jasmine calls it. */
export const SLOTS = { staff: ['Staff', 'Staff'], hat: ['Wizard Hat', 'Hood'], cloak: ['Cloak', 'Robe'], boots: ['Boots', 'Boots'], amulet: ['Amulet', 'Amulet'], ring1: ['Ring', 'Ring'], ring2: ['Ring', 'Ring'] };
export const KINDS = ['staff', 'hat', 'cloak', 'boots', 'amulet', 'ring'];
export const STATS = {
  power: { name: 'Spell Power', base: 4.5 }, crit: { name: 'Crit Chance', base: 2.5, pc: 1 }, critDmg: { name: 'Crit Damage', base: 9, pc: 1 }, cast: { name: 'Cast Speed', base: 3.5, pc: 1 }, move: { name: 'Move Speed', base: 2, pc: 1 }, hp: { name: 'Max Health', base: 8 }, armor: { name: 'Armor', base: 6 },
  fire: { name: 'Fire Damage', base: 6, pc: 1, el: 1 }, lightning: { name: 'Lightning Damage', base: 6, pc: 1, el: 1 }, frost: { name: 'Frost Damage', base: 6, pc: 1, el: 1 }, arcane: { name: 'Arcane Damage', base: 6, pc: 1, el: 1 } };
const ELS = ['fire', 'lightning', 'frost', 'arcane'], CAP = { crit: 75, cast: 60, move: 35 };
/** Relics stack without end; here is where a stack stops mattering, so a long run stays a game. */
const LIMIT = { speed: 1.7, sigR: 2.2, freeze: 2.6 }, FLOOR = { sigCd: .35, dashCd: .4, artCd: .4 };
/** The first bonus names the piece and dyes its cloth. */
const DYE = { fire: ['Emberwoven', 0x9c2f1c], lightning: ['Stormlit', 0x3454b8], frost: ['Rimebound', 0x2f8ca4], arcane: ['Starwoven', 0x7434ac], power: ['Runed', 0x5a2a6e], crit: ['Keen', 0x8a2348], critDmg: ['Cruel', 0x6a1c22], cast: ['Quicksilver', 0x56708c], move: ['Windworn', 0x5f7a3a], hp: ['Hearty', 0x8a5a26], armor: ['Ironbound', 0x474c5c] };
const TAIL = { fire: 'of Cinders', lightning: 'of the Crag', frost: 'of Long Winters', arcane: 'of Drowned Stars', power: 'of the Old Tongue', crit: 'of the Owl', critDmg: 'of Thorns', cast: 'of Swift Hands', move: 'of the Road', hp: 'of the Hearth', armor: 'of the Boulder' };
const BASE = {
  staff: [[['Ashwood Staff', 'Ashwood Staff'], ['Crooked Stave', 'Willow Stave'], ['Lantern Staff', 'Moon Staff'], ['Raven Staff', 'Raven Staff'], ['Thornwood Staff', 'Rosewood Staff']], ['power']], hat: [[['Brimmed Hat', 'Deep Hood'], ['Crooked Hat', 'Velvet Cowl'], ['Feathered Hat', 'Flowered Hood'], ['Starbrim Hat', 'Star Veil'], ['Stormcrag Hat', 'Fur Hood']], ['hp', 'crit']],
  cloak: [[['Travel Cloak', 'Travel Robe'], ['Long Mantle', 'Dusk Robe'], ['Pilgrim Cloak', 'Pilgrim Robe'], ['Raven Mantle', 'Raven Robe'], ['Quilted Cloak', 'Quilted Robe']], ['armor']], boots: [[['Road Boots', 'Laced Boots'], ['Buckled Boots', 'Dancing Boots'], ['Fen Boots', 'Fen Boots'], ['Fur Boots', 'Fur Boots'], ['Winged Boots', 'Winged Boots']], ['move']],
  amulet: [[['Amulet', 'Amulet'], ['Talisman', 'Talisman'], ['Locket', 'Locket'], ['Pendant', 'Pendant'], ['Reliquary', 'Reliquary']], ELS], ring: [[['Ring', 'Ring'], ['Band', 'Band'], ['Signet', 'Signet'], ['Twin Ring', 'Twin Ring'], ['Thorn Ring', 'Thorn Ring']], ['crit', 'critDmg']] };
/** Legends: a name, a passive found nowhere else, a colour. */
export const LEGENDS = {
  echo: { slot: 'staff', name: ['Twicespoken, the Echoing Staff', 'Twicespoken, the Echoing Staff'], text: 'Every fourth primary spell is cast a second time.', dye: 0x7434ac }, storm: { slot: 'staff', name: ['Skysplitter', 'Skysplitter'], text: 'Critical hits may call lightning down on the foe.', dye: 0x2c54c8 },
  moth: { slot: 'hat', name: ['Hat of Thirteen Moths', 'Hood of Thirteen Moths'], text: 'Each defeated foe gives 6 Signature Charge.', dye: 0x7d5a34 }, owl: { slot: 'hat', name: ['The Unblinking Brim', 'The Unblinking Cowl'], text: 'Foes below a third of their health take 30% more damage.', dye: 0x33285c },
  stag: { slot: 'cloak', name: ['Pelt of the Hollow Stag', 'Pelt of the Hollow Stag'], text: 'Falling below 30% health bursts into a Frost Nova and a shield that takes 25 damage. Once every 20 seconds.', dye: 0x2f6f86 }, dusk: { slot: 'cloak', name: ['Duskweaver', 'Duskweaver'], text: 'After a dash you take 30% less damage for 2 seconds.', dye: 0x3a2150 },
  road: { slot: 'boots', name: ['Last Step of the Long Road', 'Last Step of the Long Road'], text: 'Dashing leaves a blast of your element behind.', dye: 0x8e2f1c }, lamp: { slot: 'amulet', name: ['Heart of the Old Lantern', 'Heart of the Old Lantern'], text: 'Defeated foes have a 20% chance to restore 12 health.', dye: 0xc8752a }, star: { slot: 'amulet', name: ['The Second Star', 'The Second Star'], text: 'Elemental reactions deal 50% more damage.', dye: 0x6d3bc0 },
  pyre: { slot: 'ring', name: ["Emberwright's Promise", "Emberwright's Promise"], text: 'Foes that die burning explode.', dye: 0xc23a18 }, tide: { slot: 'ring', name: ['Ring of Quiet Water', 'Ring of Quiet Water'], text: 'Critical hits bring your signature spells back 0.4 seconds sooner, at most twice a second.', dye: 0x2f8ca4 }, miser: { slot: 'ring', name: ["The Miser's Knot", "The Miser's Knot"], text: 'You find twice as much gold.', dye: 0x9a7a1e },
  comet: { slot: 'staff', name: ['Longfall, the Patient Comet', 'Longfall, the Patient Comet'], text: 'Stand still for 1.5 seconds and your next primary spell calls down a small comet.', dye: 0xb8562a }, architect: { slot: 'staff', name: ["The Architect's Plumb Line", "The Architect's Plumb Line"], text: 'Every third signature spell returns at once.', dye: 0x4a3aa6 },
  wintercrown: { slot: 'hat', name: ['Crown of the Long Night', 'Veil of the Long Night'], text: 'A foe that strikes you is frozen where it stands. Bosses are only slowed.', dye: 0x3f7f9e }, stormwing: { slot: 'cloak', name: ["Vaelen's Broken Wing", "Vaelen's Broken Wing"], text: 'A dash leaves a bolt behind that leaps through up to four foes.', dye: 0x2b4a9a },
  raven: { slot: 'cloak', name: ['Mantle of the First Raven', 'Robe of the First Raven'], text: 'Your first hit on an unhurt foe is always critical.', dye: 0x241f33 }, tailwind: { slot: 'boots', name: ['The Wind at Your Heels', 'The Wind at Your Heels'], text: 'You move faster the longer no blow lands on you, up to 20% after 8 seconds.', dye: 0x4f8a86 },
  grimheart: { slot: 'amulet', name: ["Grimbark's Smouldering Heart", "Grimbark's Smouldering Heart"], text: 'Foes close to you burn 50% harder, and while one of them burns you take 15% less damage.', dye: 0xa33c16 }, eye: { slot: 'amulet', name: ['The Eye in the Well', 'The Eye in the Well'], text: 'Every hit on a foe makes the next one 2% stronger, up to 20%. After 3 seconds the Eye forgets.', dye: 0x2f7a62 },
  knot: { slot: 'ring', name: ['The Handfast Knot', 'The Handfast Knot'], text: 'Critical hits deal 30% of their damage to the nearest other foe as well.', dye: 0x8e2f4e }, ember: { slot: 'ring', name: ['The Ember That Would Not Die', 'The Ember That Would Not Die'], text: 'A blow that should end you leaves a fifth of your health and bursts into flame. Once every 2 minutes.', dye: 0xd0541e },
  toll: { slot: 'staff', name: ['Undersong, the Drowned Clapper', 'Undersong, the Drowned Clapper'], text: 'A signature spell leaves a sunken bell behind. It tolls a moment later, deals 24 damage in your element and draws foes to it.', dye: 0x1f7a70 }, vane: { slot: 'staff', name: ['Fourwinds, the Restless Vane', 'Fourwinds, the Restless Vane'], text: 'Change element and your next primary spell brings the great third one of the element you left with it. Once every 4 seconds.', dye: 0x3f6a94 },
  visor: { slot: 'hat', name: ['The Hollow Visor', 'The Hollow Visor'], text: 'No single blow can take more than 15% of your full health.', dye: 0x9c1626 }, candles: { slot: 'hat', name: ['The Vigil Brim', 'The Vigil Crown'], text: 'Defeated foes and critical hits light a candle, at most one a second. With all seven lit, your next signature spell bursts into flame for 60 damage.', dye: 0x4a2f6a },
  undertow: { slot: 'cloak', name: ['Shroud of the Drowned Choir', 'Shroud of the Drowned Choir'], text: '30% of every blow sinks, and is felt slowly over 4 seconds. Defeating a foe washes away what is left. It can never be what ends you.', dye: 0x175a5c }, crane: { slot: 'cloak', name: ['Mantle of a Thousand Folds', 'Robe of a Thousand Folds'], text: 'Three paper cranes circle you. Each catches one shot meant for you, flies at a foe for 10 damage and is folded anew after 5 seconds.', dye: 0x8a3044 },
  gilt: { slot: 'boots', name: ["Aldric's Last March", "Aldric's Last March"], text: 'Dash through a foe to set lantern fire to it. It burns, and takes 12% more damage for 4 seconds. Once every 6 seconds for each foe.', dye: 0x8e1522 }, miles: { slot: 'boots', name: ["The Cartographer's Soles", "The Cartographer's Soles"], text: 'For every 8 paces walked, your next primary spell is the great third one.', dye: 0x7a4f2c },
  minute: { slot: 'amulet', name: ['The Borrowed Minute', 'The Borrowed Minute'], text: 'Your ultimate gives back the health you lost in the last 6 seconds, up to 30% of all you have. Once every 20 seconds.', dye: 0xb84a6e }, tortoise: { slot: 'amulet', name: ['Old Unhurried', 'Old Unhurried'], text: 'After 4 seconds without a blow you mend 2 health a second, and the next blow is a third weaker.', dye: 0x2f7a68 },
  viper: { slot: 'ring', name: ['The Patient Creditor', 'The Patient Creditor'], text: 'Your great third primary spell costs 1 health and hits 70% harder. Below 30% health the serpent asks for nothing and gives nothing.', dye: 0xb01430 }, firefly: { slot: 'ring', name: ['Ember in Amber', 'Ember in Amber'], text: 'A firefly keeps you company. Every 6 seconds it stings the nearest foe with the element that comes after yours.', dye: 0xc87a1c } };
/** One line for whoever holds a legend up to the light. */
export const LORE = {
  echo: 'It has never once been interrupted.', storm: 'The mountain is still a little shorter on that side.', comet: 'It asks only that you hold still and trust it.', architect: 'Every tower he drew still stands. He never drew a door.', toll: 'The village went under at evensong. The bell saw no reason to stop.', vane: 'It has pointed at every storm there is, and apologised to none.',
  moth: 'Twelve of them are asleep. Nobody has found the other one.', owl: 'It watched its last owner leave. It is watching the next.', wintercrown: 'She wore it for one night. The night has not finished.', visor: 'Someone still polishes it. There is nobody inside to thank them.', candles: 'Lit for the ones who were late coming home.',
  stag: 'The heart was gone long before the hunters came.', dusk: 'Spun between the last light and the first excuse.', stormwing: 'He fell for three days and was angry for all of them.', raven: 'It stole the dark first and the sun afterwards.', undertow: 'If you hold your breath, you can hear the second verse.', crane: 'Every one of them was a letter, once. None were sent.',
  road: 'The road ended here. Whoever wore these did not.', tailwind: 'Something has been trying to catch up with you, kindly.', gilt: 'They were polished for a parade that turned into a war.', miles: 'The river on the left heel has moved twice since.',
  lamp: 'Somebody left it burning, so that somebody could find the way.', star: 'The first one fell. This one was pushed.', grimheart: 'It was a forest. It remembers every axe.', eye: 'Drop a coin in and it looks up.', minute: 'It is due back. It has always been due back.', tortoise: 'It has outlived eleven owners by not hurrying.',
  pyre: 'I will keep you warm, he wrote. He was precise about it.', tide: 'Hold it to your ear and it listens.', miser: 'Untie it and everything you ever owed comes due.', knot: 'Two hands, one thread, and no agreement on who let go.', ember: 'It has been put out nine times. It counts.', viper: 'It holds the stone for you. It keeps the interest.', firefly: 'Asleep since before there were roads. Mostly.' };
/** What each guardian carries, and nobody else. */
export const BOSS_LEGEND = { autumn: 'grimheart', frost: 'wintercrown', storm: 'stormwing', astral: 'architect', tide: ['toll', 'undertow'], gild: ['visor', 'gilt'] };

/** Four pieces that were made for each other. Two of them wake the first gift, all four the second. */
export const SETS = {
  cinder: { name: 'Cinder Court', el: 'fire', dye: 0xa8321a, two: { fire: 20 }, text2: '+20% Fire Damage', text4: 'Fire blasts and Flame Nova grow 25% wider, and burning deals 40% more damage.', four: s => { s.burn += .4; s.area = { ...s.area, fire: (s.area?.fire || 0) + .25 }; } },
  oath: { name: 'Stormcaller', el: 'lightning', dye: 0x2f58c4, two: { crit: 8 }, text2: '+8% Crit Chance', text4: 'Lightning is 20% more likely to strike critically.', four: s => { s.critEl = { ...s.critEl, lightning: (s.critEl?.lightning || 0) + .2 }; } },
  winter: { name: 'Winterborn', el: 'frost', dye: 0x2b88a8, two: { armor: 35 }, text2: '+35 Armor', text4: 'You take 20% less damage from every blow, and frozen foes take 15% more.', four: s => { s.taken *= .8; s.frozenDmg += .15; } },
  astral: { name: 'Astral Weave', el: 'arcane', dye: 0x7a35b8, two: { arcane: 20 }, text2: '+20% Arcane Damage', text4: 'Talent spells return 20% sooner, and signature spells 12% sooner.', four: s => { s.artCd = (s.artCd || 1) * .8; s.sigCd *= .88; } },
  raven: { name: 'Ravenfeather', el: null, dye: 0x2b2740, two: { critDmg: 25 }, text2: '+25% Crit Damage', text4: 'Each critical hit gathers a feather for 4 seconds. Every feather, up to five, gives 3% more damage.', four: s => { s.flock = .03; } },
  hearth: { name: 'Hearthkeeper', el: null, dye: 0x8a4a22, two: { hp: 40 }, text2: '+40 Max Health', text4: 'Defeated foes give back 3 health. So does a signature spell, once every 4 seconds.', four: s => { s.hearth = 3; } },
  // Pairs: a pendant and a ring. There is only one neck, so nobody wears two of them
  wolf: { name: 'Wolfmoon', el: null, kinds: ['amulet', 'ring'], dye: 0x5a78b0, two: { critDmg: 12 }, text2: '+12% Crit Damage', text4: 'Your first hit after a dash is always critical. Once every 3 seconds.', four: s => { s.wolf = true; } },
  thistle: { name: 'Thistledown', el: null, kinds: ['amulet', 'ring'], dye: 0x9a3fae, two: { armor: 18 }, text2: '+18 Armor', text4: 'A blow that reaches you throws back every foe near you for 12 damage. Once every 4 seconds.', four: s => { s.thistle = true; } },
  moon: { name: 'Moonwell', el: null, kinds: ['amulet', 'ring'], dye: 0x6a58c4, two: { cast: 5 }, text2: '+5% Cast Speed', text4: 'Changing element brings your signature spells back 1.5 seconds sooner. Once every 5 seconds.', four: s => { s.moon = true; } } };
export const PIECES = ['staff', 'hat', 'cloak', 'boots'], PIECE = { staff: ['Staff', 'Staff'], hat: ['Hat', 'Hood'], cloak: ['Mantle', 'Robe'], boots: ['Boots', 'Boots'], amulet: ['Pendant', 'Pendant'], ring: ['Ring', 'Ring'] };
/** Which places a set fills: four for the great ones, two for the pairs. */
export const piecesOf = id => SETS[id]?.kinds || PIECES;
/** How many pieces of each set are worn. */
export const setsOn = on => { const n = {}; for (const k in on) { const s = on[k]?.set; if (s && !(k === 'ring2' && on.ring1?.set === s)) n[s] = (n[s] || 0) + 1; } return n; };
const GUARDED = new Set(Object.values(BOSS_LEGEND).flat());
let uid = Date.now() % 1e9;
export const rollTier = (luck = 1, min = 0) => { const w = TIERS.map((t, i) => i < min ? 0 : t.w * luck ** i); let r = Math.random() * w.reduce((a, b) => a + b); return Math.max(min, w.findIndex(v => (r -= v) < 0)); };
/** How strong one plain bonus is on a piece of this tier and level. */
const scale = (tier, lvl) => TIERS[tier].mul * (1 + Math.min(TOP, lvl) * GROW);
export function roll({ lvl = 1, tier = 0, kind = pick(KINDS), legend, set } = {}) {
  if (tier > 1 && tier < 4) { if (set === undefined && Math.random() < (PIECES.includes(kind) ? tier === 3 ? .65 : .5 : tier === 3 ? .45 : .35)) set = pick(Object.keys(SETS).filter(s => piecesOf(s).includes(kind))); } else set = undefined;
  if (set && !(SETS[set] && piecesOf(set).includes(kind))) set = null;
  if (tier === 4) { if (!LEGENDS[legend]) legend = pick(Object.keys(LEGENDS).filter(k => LEGENDS[k].slot === kind && !GUARDED.has(k))); kind = LEGENDS[legend].slot; } else legend = null;
  const T = TIERS[tier], q = scale(tier, lvl), [names, own] = BASE[kind], st = {}, put = (k, m = 1) => { st[k] = (st[k] || 0) + Math.max(1, Math.round(STATS[k].base * m * q * rand(.85, 1.12))); }, main = pick(own); put(main, 1.45); if (kind === 'cloak') put('hp', .8); if (kind === 'boots') put('armor', .5);
  const pool = Object.keys(STATS).filter(k => k !== main); let first = null; for (let i = 0; i < T.roll; i++) { const k = pool.splice(Math.random() * pool.length | 0, 1)[0]; first ??= k; if (i === 1) st.tail = k; put(k); }
  const tail = st.tail; delete st.tail; const b = Math.random() * names.length | 0, dye = first || main; return { id: ++uid, kind, tier, lvl: Math.round(lvl), st, b, a: first, z: tail, dye: legend ? LEGENDS[legend].dye : set ? SETS[set].dye : DYE[dye][1], el: set ? SETS[set].el : ELS.includes(dye) ? dye : null, legend, ...(set && { set }) };
}
export const nameOf = (it, hero = 0) => it.legend ? LEGENDS[it.legend].name[hero] : it.set ? `${SETS[it.set].name} ${PIECE[it.kind][hero]}` : [it.a && DYE[it.a][0], BASE[it.kind][0][it.b][hero], it.z && TAIL[it.z]].filter(Boolean).join(' ');
export const fmt = (k, v, sign = true) => `${v < 0 ? '-' : sign ? '+' : ''}${Math.abs(v)}${STATS[k].pc ? '%' : ''}`;
export const worth = it => Math.round((5 + it.lvl * 1.6) * TIERS[it.tier].price);
/** One number for "is it better": every bonus measured against its own scale. A legend's gift weighs as much as a bonus and a half, a set's name as half of one. */
export const score = it => it ? Object.entries(it.st).reduce((s, [k, v]) => s + v / STATS[k].base * (STATS[k].el ? .6 : 1), it.legend ? 1.6 * scale(it.tier, it.lvl) : it.set ? .5 * scale(it.tier, it.lvl) : 0) : 0;

/** A piece from another version of the game keeps its numbers; only names nobody knows any more are taken off it. */
const mend = it => { if (!it || typeof it !== 'object') return null; if (it.legend && !LEGENDS[it.legend]) it.legend = null; if (it.set && !SETS[it.set]) delete it.set; if (it.a && !DYE[it.a]) it.a = null; if (it.z && !TAIL[it.z]) it.z = null; if (BASE[it.kind] && !BASE[it.kind][0][it.b]) it.b = 0; return valid(it) ? it : null; };
const KEY = 'wickwood-gear', BAG = 42, valid = it => it && Number.isFinite(it.lvl) && (!it.a || DYE[it.a]) && (!it.z || TAIL[it.z]) && KINDS.includes(it.kind) && TIERS[it.tier] && it.st && Object.keys(it.st).every(k => STATS[k] && Number.isFinite(it.st[k])) && BASE[it.kind][0][it.b] && (!it.legend || LEGENDS[it.legend]) && (!it.set || SETS[it.set] && piecesOf(it.set).includes(it.kind));
export class Gear {
  constructor(g) { this.g = g; this.gifts = new Gifts(g); this.size = BAG; this.bag = Array(BAG).fill(null); this.on = Object.fromEntries(Object.keys(SLOTS).map(k => [k, null])); this.gold = 0; this.hp = 0; this.fresh = 0; this.load(); }
  load() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (!d) return; for (const k in this.on) { const it = mend(d.on?.[k]); if (it && this.fits(it, k)) this.on[k] = it; } (d.bag || []).slice(0, BAG).forEach((it, i) => { this.bag[i] = mend(it); }); this.gold = Math.max(0, Math.round(+d.gold) || 0); } catch { } }
  save() { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, on: this.on, bag: this.bag, gold: this.gold })); } catch { } }
  fits(it, slot) { return !!it && slot.replace(/\d/, '') === it.kind; }
  /** The place a piece would take: for rings the empty finger, else the one with the same legend (its gift does not count twice), else the weaker one. */
  slotFor(it) { if (it.kind !== 'ring') return it.kind; if (!this.on.ring1) return 'ring1'; if (!this.on.ring2) return 'ring2'; const twin = it.legend && ['ring1', 'ring2'].find(k => this.on[k] !== it && this.on[k].legend === it.legend); if (twin) return twin; return score(this.on.ring1) <= score(this.on.ring2) ? 'ring1' : 'ring2'; }
  sum(on = this.on) { const s = Object.fromEntries(Object.keys(STATS).map(k => [k, 0])); for (const k in on) if (on[k]) for (const q in on[k].st) s[q] += on[k].st[q]; const n = setsOn(on); for (const k in n) if (n[k] > 1) for (const q in SETS[k].two) s[q] += SETS[k].two[q]; for (const k in CAP) s[k] = Math.min(s[k], CAP[k]); return s; }
  /** What the sheet would read with these pieces on: relics and town gifts included. */
  sheet(on = this.on) { const s = this.sum(on), b = this.g.talents.over(this.g.base), P = this.g.player, el = k => Math.round((b.el[k] - 1) * 100) + s[k]; return { power: Math.round(100 * b.dmg * (1 + s.power / 100)), crit: Math.min(100, Math.round(b.crit * 100 + s.crit)), critDmg: Math.round(b.critDmg * 100 + s.critDmg), cast: 100 + s.cast, move: Math.round(Math.min(LIMIT.speed * 100, b.speed * 100 + s.move)), hp: P.max - this.hp + s.hp + b.hp, armor: s.armor, fire: el('fire'), lightning: el('lightning'), frost: el('frost'), arcane: el('arcane') }; }
  /** Lay the worn pieces over the run's own stats. Relics keep writing to g.base. */
  apply() {
    const g = this.g, b = g.talents.over(g.base), s = this.sum(), pass = {}; for (const k in this.on) if (this.on[k]?.legend) pass[this.on[k].legend] = true;
    g.stats = { ...b, dmg: b.dmg * (1 + s.power / 100), crit: b.crit + s.crit / 100, critDmg: b.critDmg + s.critDmg / 100, cast: 1 + s.cast / 100, speed: b.speed + s.move / 100, taken: b.taken * 100 / (100 + s.armor), react: b.react + (pass.star ? .5 : 0), el: Object.fromEntries(ELS.map(k => [k, b.el[k] + s[k] / 100])), pass }; { const n = setsOn(this.on); for (const k in n) if (n[k] >= piecesOf(k).length) SETS[k].four(g.stats); } g.world?.colossi?.bless(g.stats); for (const k in LIMIT) g.stats[k] = Math.min(LIMIT[k], g.stats[k]); for (const k in FLOOR) g.stats[k] = Math.max(FLOOR[k], g.stats[k] || 1);
    const P = g.player, hp = s.hp + b.hp, d = hp - this.hp; if (d) { this.hp = hp; P.max += d; P.hp = P.dead ? P.hp : clamp(P.hp + d, 1, P.max); } this.dress();
  }
  dress() { const on = this.on, look = k => on[k] && { cloth: on[k].dye, trim: TIERS[on[k].tier].trim, tier: on[k].tier, el: on[k].el || ELS.reduce((a, q) => (on[k].st[q] || 0) > (on[k].st[a] || 0) ? q : a, null) }; for (const h of this.g.player.heroes) h.rig.wear({ staff: look('staff'), hat: look('hat'), cloak: look('cloak'), boots: look('boots'), amulet: look('amulet'), ring: look('ring1') || look('ring2') }); }
  /** A foe fell: what the newer gifts make of it. */
  onKill(e) { const g = this.g, P = g.player; this.gifts.onKill(e); if (!P.dead && g.stats.hearth) P.heal(g.stats.hearth); }
  add(it, at) { const i = at ?? this.bag.indexOf(null); if (i < 0 || this.bag[i]) return false; this.bag[i] = it; this.save(); return true; }
  get full() { return !this.bag.includes(null); }
  equip(i, slot) { const it = this.bag[i]; slot ??= it && this.slotFor(it); if (!it || !this.fits(it, slot)) return false; this.bag[i] = this.on[slot]; this.on[slot] = it; this.done(); return true; }
  unequip(slot, at) { const it = this.on[slot]; if (!it) return false; if (at !== undefined && this.bag[at]) return this.fits(this.bag[at], slot) ? this.equip(at, slot) : false; const i = at ?? this.bag.indexOf(null); if (i < 0) return false; this.bag[i] = it; this.on[slot] = null; this.done(); return true; }
  done() { this.apply(); this.save(); }
  swap(a, b) { [this.bag[a], this.bag[b]] = [this.bag[b], this.bag[a]]; this.save(); }
  /** Common and Uncommon pieces that would not be an improvement. */
  junk() { return this.bag.map((it, i) => it && it.tier < 2 && score(it) <= score(this.on[this.slotFor(it)]) ? i : -1).filter(i => i >= 0); }
  /** Break them down for half of what a trader pays. Returns what is needed to take it back. */
  salvage() { const L = this.junk().map(i => [i, this.bag[i]]), gold = L.reduce((s, [, it]) => s + Math.max(1, Math.round(worth(it) * .5)), 0); for (const [i] of L) this.bag[i] = null; this.gold += gold; this.save(); return { L, gold }; }
  restore({ L, gold }) { if (this.gold < gold || this.bag.filter(it => !it).length < L.length) return false; this.gold -= gold; for (const [i, it] of L) this.bag[this.bag[i] ? this.bag.indexOf(null) : i] = it; this.save(); return true; }
  sort() { const L = this.bag.filter(Boolean).sort((a, b) => b.tier - a.tier || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || score(b) - score(a)); this.bag = [...L, ...Array(BAG - L.length).fill(null)]; this.save(); }
}

/* ---------- trade ---------- */
const SELLS = { smith: ['hat', 'cloak', 'boots'], enchanter: ['staff', 'amulet', 'ring'], alchemist: ['ring', 'amulet', 'boots'] };
export class Market {
  constructor(g) { this.g = g; this.stock = {}; this.fill(); }
  /** New wares after every night survived. */
  fill() { const lvl = 1 + this.g.wave; for (const id in SELLS) this.stock[id] = [...Array(8)].map((_, i) => { const it = roll({ lvl, tier: rollTier(1.35, i > 5 ? 2 : 0), kind: SELLS[id][i % 3] }); return { it, price: worth(it) * 4 }; }); }
  buy(id, i, at) { const G = this.g.gear, w = this.stock[id][i]; if (!w) return 'gone'; if (G.gold < w.price) return 'gold'; if (at !== undefined && G.bag[at]) at = undefined; if (G.full) return 'full'; G.gold -= w.price; this.stock[id][i] = null; G.add(w.it, at); return 'ok'; }
  /** Sold pieces go on the shelf at the price paid, so a slip of the hand can be undone. */
  sell(id, i) { const G = this.g.gear, it = G.bag[i]; if (!it) return 0; const v = worth(it), S = this.stock[id]; G.bag[i] = null; G.gold += v; const free = S.indexOf(null), w = { it, price: v, back: true }; if (free >= 0) S[free] = w; else if (S.length < 16) S.push(w); else { S.splice(8, 1); S.push(w); } G.save(); return v; }
}
