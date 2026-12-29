// Growing stronger: experience, levels, and three paths of talents that can be mixed freely.
import { TOP, need, bounty, lifeAt } from './math.js';
import * as THREE from 'three/webgpu';
import { G, S } from '../engine/vfx.js';
import { F } from '../engine/forms.js';
import { rand, clamp, TAU } from '../engine/util.js';

import { BOOK, CLASSES } from './classes.js';
import { ELEMENTS } from './spells.js';
import { setSchool } from './loot.js';

/** What a talent can lend, in one place: how it reads, how it is counted, and what it does to the numbers. v: per rank. */
const W = { fire: 'Fire', lightning: 'Lightning', frost: 'Frost', arcane: 'Arcane', steel: 'Steel', holy: 'Holy' }, sum = (o, k, v) => { o[k] = (o[k] || 0) + v; }, more = (key, label, words, tags, up) => [key, { label, words, tags, up }], P = n => `${Math.round(n)}%`;
export const LEND = Object.fromEntries([
  more('dmg', el => `${W[el]} damage`, (n, el) => `${W[el]} deals ${P(n)} more damage`, 'Damage', (s, n, el) => { s.el[el] += n / 100; }),
  more('crit', el => 'Crit chance', (n, el) => `${W[el]} is ${P(n)} more likely to strike critically`, 'Crit', (s, n, el) => sum(s.critEl, el, n / 100)),
  more('critDmg', () => 'Crit damage', n => `critical strikes deal ${P(n)} more damage`, 'Crit Damage', (s, n) => { s.critDmg += n / 100; }),
  more('area', () => 'Spell size', (n, el) => `${W[el]} blasts and circles grow ${P(n)} wider`, 'AOE', (s, n, el) => sum(s.area, el, n / 100)),
  more('burn', () => 'Burning damage', n => `burning deals ${P(n)} more damage`, 'Burn Damage', (s, n) => { s.burn += n / 100; }),
  more('burnT', () => 'Burn lasts', n => `foes burn ${P(n)} longer`, 'Burn', (s, n) => sum(s, 'burnT', n / 100)),
  more('chain', () => 'Extra leaps', n => `your chains leap to ${n} more ${n > 1 ? 'foes' : 'foe'}`, 'Chain AOE', (s, n) => { s.chain += n; }),
  more('freeze', () => 'Freeze lasts', n => `freezes last ${P(n)} longer`, 'Freeze', (s, n) => { s.freeze += n / 100; }),
  more('ice', () => 'Damage to frozen foes', n => `frozen foes take ${P(n)} more damage`, 'Freeze Damage', (s, n) => { s.frozenDmg += n / 100; }),
  more('splinter', () => 'Shatter damage nearby', n => `shattering a frozen foe deals ${n} damage to everything near it`, 'Freeze Shatter AOE', (s, n) => { s.splinter += n; }),
  more('hp', () => 'Max health', n => `gain ${n} maximum health`, 'Health Defence', (s, n) => { s.hp += n; }),
  more('guard', () => 'Damage taken', n => `you take ${P(n)} less damage`, 'Defence', (s, n) => { s.taken *= 1 - n / 100; }),
  more('shield', () => 'Shield strength', n => `your shields hold ${P(n)} more`, 'Shield Defence', (s, n) => sum(s, 'shieldK', n / 100)),
  more('sig', () => 'Signature cooldown', n => `your signature returns ${P(n)} sooner`, 'Cooldown', (s, n) => { s.sigCd *= 1 - n / 100; }),
  more('cd', () => 'Spell cooldown', n => `your Q, E and R return ${P(n)} sooner`, 'Cooldown', (s, n) => { s.artCd *= 1 - n / 100; }),
  more('dash', () => 'Dash cooldown', n => `dash returns ${P(n)} sooner`, 'Dash Cooldown Mobility', (s, n) => { s.dashCd *= 1 - n / 100; }),
  more('dashes', () => 'Dash charges', n => `hold ${n} more dash ${n > 1 ? 'charges' : 'charge'}`, 'Dash Mobility', (s, n) => { s.dashes += n; }),
  more('after', () => 'Damage after a dash', n => `spells cast right after a dash deal ${P(n)} more damage`, 'Dash Damage', (s, n) => { s.dashDmg += n / 100; }),
  more('speed', () => 'Move speed', n => `move ${P(n)} faster`, 'Move Mobility', (s, n) => { s.speed += n / 100; }),
  more('cast', () => 'Cast speed', n => `cast ${P(n)} faster`, 'Cast', (s, n) => sum(s, 'castK', n / 100)),
  more('pull', () => 'Pull', n => `what draws foes in pulls ${P(n)} harder`, 'Vortex', (s, n) => { s.pull += n / 100; }),
  more('seek', () => 'Extra Seeker Orb', n => n > 1 ? 'every cast of Seeker Orbs sends one more' : 'every third cast of Seeker Orbs sends one more', 'Seekers', (s, n) => { s.seek += n; }),
  more('charge', () => 'Ultimate charge', n => `your ultimate charges ${P(n)} faster`, 'Ultimate', (s, n) => { s.charge += n / 100; }),
  more('fresh', () => 'Damage to unhurt foes', n => `foes with nearly all their health take ${P(n)} more damage`, 'Damage', (s, n) => sum(s, 'fresh', n / 100)),
  more('last', () => 'Damage to weak foes', n => `foes below a third of their health take ${P(n)} more damage`, 'Damage', (s, n) => sum(s, 'lastK', n / 100)),
  more('great', () => 'Damage to great foes', n => `bosses and elites take ${P(n)} more damage`, 'Boss Damage', (s, n) => sum(s, 'great', n / 100)),
  more('slam', () => 'Slam damage', n => `foes thrown into walls take ${P(n)} more slam damage`, 'Slam Damage', (s, n) => sum(s, 'slamK', n / 100)),
  more('hurt', () => 'Damage to afflicted foes', n => `foes under any status effect take ${P(n)} more damage`, 'Status Damage', (s, n) => sum(s, 'hurtK', n / 100)),
  more('mend', () => 'Health per defeated foe', n => `every defeated foe gives back ${n} health`, 'Health', (s, n) => { s.killHeal += n; })
]);
const cap1 = t => t[0].toUpperCase() + t.slice(1), join = L => cap1(L.length > 1 ? `${L.slice(0, -1).join(', ')}, and ${L.at(-1)}` : L[0]) + '.';
/** Three branches for every school. A row is [id, name, picture, max, what it lends]; a spell is only its id; a gift is [id, name, picture, words] and is looked up as stats.mod[id]. */
const TREES = [
  [ // Pyromancer
    { id: 'burst', name: 'Cataclysm', role: 'Burst', css: '#ff9147', tip: 'Fewer, larger blows. Bring the sky down on them and be gone before it lands.', L: [
      ['spark', 'Quick Tinder', 'kindle', 3, { dmg: 5 }], ['bellows', 'Bellows', 'broad', 2, { area: 10 }], ['flint', 'Struck Flint', 'cruel', 2, { crit: 5 }], ['anvil', 'Hammer and Anvil', 'edge', 3, { critDmg: 12 }], ['breach', 'First Breach', 'storm', 2, { fresh: 12 }], ['toll', 'Fall of Giants', 'meteor', 2, { great: 8 }],
      'meteor', ['aftershock', 'Aftershock', 'broad', 'The great third Fireball bursts 40% wider and leaves a pool of fire.'], ['sky', 'The Sky Is Falling', 'storm', 'Cinderfall calls six stones more, and your ultimate charges 20% faster.', { charge: 20 }]] },
    { id: 'cinder', name: 'Burning Cinders', role: 'Damage over time', css: '#ff5a2a', tip: 'Light everything, and then wait. Nobody outruns what they carry with them.', L: [
      ['coals', 'Banked Coals', 'wild', 3, { burn: 15 }], ['pitch', 'Pitch and Tar', 'kindle', 2, { burnT: 20 }], ['draught', 'Draught', 'swarm', 2, { dmg: 4, cast: 3 }], ['smoke', 'Where There Is Smoke', 'wild', 3, { hurt: 5 }], ['ash', 'Ash to Ash', 'cruel', 2, { last: 12 }], ['hearthfire', 'Hearthfire', 'kindle', 2, { mend: 2 }],
      'solar', ['wildfire', 'Wildfire', 'wild', 'When a burning foe falls, its fire leaps to everything within three paces.'], ['ever', 'What Burns Twice', 'storm', 'Burning foes take 15% more damage from everything you do.']] },
    { id: 'phoenix', name: 'Phoenix', role: 'Agility and survival', css: '#ffc04a', tip: 'Stand close, leave quickly and refuse to stay dead.', L: [
      ['wing', 'Warm Wind', 'feet', 3, { speed: 3 }], ['down', 'Cinder Down', 'hide', 2, { hp: 15 }], ['leap', 'Leaping Flame', 'step', 2, { dash: 10 }], ['updraft', 'Updraft', 'fold', 3, { cd: 6 }], ['talon', 'Talons', 'edge', 2, { after: 12 }], ['plume', 'Thick Plumage', 'rime', 2, { shield: 20 }],
      ['feather', 'Healing Feather', 'mantle', 'Ember Mantle mends 4 health a second for as long as it holds.'], ['trail', 'Burning Tracks', 'step', 'The fire your dash leaves behind burns wider, hotter and twice as long.'], ['rise', 'Rise Again', 'mantle', 'A blow that should end you leaves 35% of your health and bursts into flame. Once every 90 seconds.']] }
  ], [ // Stormcaller
    { id: 'chain', name: 'Tempest Chain', role: 'Leaps', css: '#7fb0ff', tip: 'The more of them there are, the better it goes.', L: [
      ['static', 'Static', 'wire', 3, { dmg: 5 }], ['fork', 'Forked Tongue', 'wire', 2, { chain: 1 }], ['front', 'Storm Front', 'broad', 2, { area: 10 }], ['pressure', 'Falling Pressure', 'fold', 3, { sig: 6 }], ['copper', 'Copper Blood', 'wire', 2, { hurt: 7 }], ['thunderhead', 'Thunderhead', 'storm', 2, { charge: 12 }],
      'surge', ['endless', 'No Loss in the Wire', 'wire', 'Chain Arc and Chain Overcharge keep almost all their force from leap to leap.'], ['breaker', 'Skybreaker', 'storm', 'The last foe in every chain is struck by lightning from above for 18 damage. Once every 0.7 seconds.']] },
    { id: 'volt', name: 'High Voltage', role: 'Critical strikes', css: '#b9d4ff', tip: 'One good strike is worth ten. Learn where to put it.', L: [
      ['needle', 'Needlepoint', 'cruel', 3, { crit: 4 }], ['amp', 'Amplitude', 'edge', 2, { critDmg: 15 }], ['spark', 'Live Hands', 'edge', 2, { cast: 4 }], ['fault', 'Fault Line', 'cruel', 3, { crit: 3, dmg: 2 }], ['ground', 'No Ground', 'surge', 2, { great: 8 }], ['weak', 'Weakest Point', 'brittle', 2, { last: 12 }],
      'spike', ['overload', 'Overload', 'surge', 'Shocked foes are 15% more likely to be struck critically.'], ['heart', 'Heart of the Storm', 'storm', 'Critical strikes bring your Q, E and R back half a second sooner, at most twice a second.']] },
    { id: 'step', name: 'Stormstep', role: 'Mobility', css: '#8fe6ff', tip: 'If they can see where you are, you have already left.', L: [
      ['heel', 'Light Heels', 'feet', 3, { speed: 3 }], ['gap', 'Spark Gap', 'step', 2, { dash: 10 }], ['coat', 'Rubber Soles', 'hide', 2, { hp: 12 }], ['tailwind', 'Tailwind', 'feet', 3, { after: 10 }], ['second', 'Second Flash', 'step', 2, { dashes: 1 }], ['slip', 'Slipstream', 'fold', 2, { cd: 7 }],
      ['wake', 'Thunder in the Wake', 'rush', 'Every dash leaves a bolt behind that leaps through up to four foes.'], ['again', 'And Again', 'rush', 'Every defeated foe brings Tempest Dash back 1.5 seconds sooner.'], ['eye', 'Eye of the Storm', 'ring', 'After Tempest Dash you deal 25% more damage for 3 seconds.']] }
  ], [ // Cryomancer
    { id: 'lance', name: 'Shatter Lance', role: 'Burst on ice', css: '#a8f0ff', tip: 'Freeze it first. Then hit it as hard as you can.', L: [
      ['cold', 'Cold Blood', 'cold', 3, { dmg: 5 }], ['brittle', 'Brittle', 'brittle', 2, { ice: 12 }], ['point', 'Whetted Ice', 'lances', 2, { crit: 5 }], ['hoar', 'Hoarfrost', 'cold', 3, { cast: 3, dmg: 2 }], ['burst', 'Splinterburst', 'burst', 2, { splinter: 16 }], ['giant', 'Old Ice', 'brittle', 2, { great: 8 }],
      'lances', ['pierce', 'Straight Through', 'lances', 'Ice Lances pass through two foes more, and the great third cast throws two lances more.'], ['glass', 'Glass Winter', 'ever', 'Barrage lances freeze at the first touch. Every foe you shatter gives you a shield that takes 10 damage.']] },
    { id: 'frost', name: 'Permafrost', role: 'Control', css: '#6fc4ff', tip: 'They will not reach you. They will not reach anyone.', L: [
      ['deep', 'Deep Winter', 'deep', 3, { freeze: 12 }], ['drift', 'Snowdrift', 'rime', 2, { area: 10 }], ['still', 'Stillness', 'deep', 2, { hurt: 6 }], ['long', 'Long Nights', 'fold', 3, { cd: 6 }], ['tide', 'Under the Ice', 'bubble', 2, { sig: 8 }], ['drag', 'Undertow', 'bubble', 2, { pull: 20, dmg: 3 }],
      'bubble', ['field', 'Frozen Ground', 'rime', 'Frost Nova leaves a field of frost for 3 seconds that slows everything on it.'], ['night', 'The Long Night', 'deep', 'Slowed, chilled and frozen foes take 15% more damage from everything you do.']] },
    { id: 'wall', name: 'Glacial Bastion', role: 'Shields', css: '#d2f4ff', tip: 'Let them come. The wall was here before them.', L: [
      ['coat', 'Winter Coat', 'hide', 3, { hp: 12 }], ['wallice', 'Thick Ice', 'aegis', 2, { shield: 20 }], ['skin', 'Cold Skin', 'cold', 2, { guard: 5 }], ['patience', 'Patience', 'fold', 3, { cd: 5, guard: 1 }], ['store', 'Winter Stores', 'hide', 2, { mend: 2 }], ['keep', 'Keep of Rime', 'rime', 2, { charge: 12 }],
      ['thorn', 'Thorns of Ice', 'aegis', 'Foes that strike your shield take 12 damage and are slowed.'], ['ward', 'Rime Ward', 'rime', 'Frost Nova leaves you a shield that takes 24 damage.'], ['stand', 'Unbroken', 'ever', 'While a shield holds, you take 20% less damage and deal 10% more.']] }
  ], [ // Astral Weaver
    { id: 'well', name: 'Singularity', role: 'Gravity', css: '#cf8bff', tip: 'Gather them all in one place. The rest follows by itself.', L: [
      ['reader', 'Star Reader', 'reader', 3, { dmg: 5 }], ['heavy', 'Heavy Stars', 'well', 2, { pull: 25 }], ['wide', 'Wide Orbit', 'well', 2, { area: 9 }], ['weight', 'Weight of the Sky', 'stones', 3, { slam: 20, dmg: 2 }], ['crush', 'Crushing Dark', 'twin', 2, { hurt: 7 }], ['tides', 'Tides', 'fold', 2, { sig: 8 }],
      'twin', ['collapse', 'Collapse', 'well', 'The last breath of a Gravity Vortex deals 60% more damage and fractures what it hits.'], ['horizon', 'Event Horizon', 'twin', 'Foes marked by arcane magic take 15% more damage from everything you do.']] },
    { id: 'time', name: 'Time Warp', role: 'Cooldowns', css: '#9fa8ff', tip: 'Every spell a little sooner, until they no longer stop.', L: [
      ['fold', 'Folded Time', 'fold', 3, { cd: 5 }], ['page', 'Turned Page', 'reader', 2, { sig: 8 }], ['feet', 'Weightless', 'feet', 2, { speed: 4 }], ['hour', 'Stolen Hours', 'fold', 3, { cast: 3, cd: 2 }], ['charge', 'Borrowed Light', 'reader', 2, { charge: 12 }], ['step', 'Second Step', 'step', 2, { dashes: 1 }],
      ['unbound', 'Unbound', 'free', 'Arcane Blink returns all your dashes and leaves a small singularity behind.'], ['slow', 'Slow Hands', 'fold', 'Circle of Stones slows every foe it touches for 3.5 seconds.'], ['minute', 'The Hour Given Back', 'free', 'Your ultimate brings every other spell back at once.']] },
    { id: 'star', name: 'Starlight', role: 'Barrage', css: '#ff9ae0', tip: 'So many small lights that nobody can count them. Or dodge them.', L: [
      ['bright', 'Bright Stars', 'swarm', 3, { cast: 4 }], ['swarm', 'Restless Seekers', 'swarm', 2, { seek: 1 }], ['keen', 'Keen Light', 'cruel', 2, { crit: 5 }], ['meteor', 'Shooting Stars', 'torrent', 3, { critDmg: 12 }], ['lost', 'Last Light', 'reader', 2, { last: 12 }], ['north', 'North Star', 'swarm', 2, { great: 8 }],
      'torrent', ['bloom', 'Star Bloom', 'torrent', 'Seeker Orbs burst where they land and hurt whatever stands beside.'], ['sign', 'Constellation', 'free', 'The great third cast of Seeker Orbs sends two orbs more, and they hit 25% harder.']] }
  ], [ // Warrior
    { id: 'slayer', name: 'Slayer', role: 'Cleaving blows', css: '#ff6a5a', tip: 'One arm\'s length of iron, and nobody inside it for long.', L: [
      ['whet', 'Whetstone', 'edge', 3, { dmg: 5 }], ['reach', 'A Longer Arm', 'broad', 2, { area: 10 }], ['notch', 'Every Notch a Name', 'cruel', 2, { crit: 5 }], ['weight', 'Full Weight', 'edge', 3, { critDmg: 12 }], ['first', 'First Blood', 'storm', 2, { fresh: 12 }], ['giants', 'Giants Fall Too', 'stones', 2, { great: 8 }],
      'cross', ['verdict', 'No Second Swing', 'cruel', 'The third Heavy Cleave deals twice as much to foes below a third of their health.'], ['twice', 'Twice Through', 'cross', 'Crimson Cross sends a second cross after the first.']] },
    { id: 'jugger', name: 'Juggernaut', role: 'Iron and impact', css: '#c9d2de', tip: 'Walls are only slower foes.', L: [
      ['scar', 'Scar Tissue', 'hide', 3, { hp: 15 }], ['black', 'Black Iron', 'aegis', 2, { guard: 5 }], ['door', 'Door Breaker', 'stones', 2, { slam: 20 }], ['rest', 'No Rest', 'fold', 3, { cd: 6 }], ['plate', 'Mended Plate', 'aegis', 2, { shield: 20 }], ['stride', 'Longer Stride', 'feet', 2, { speed: 4 }],
      ['anvil', 'Living Anvil', 'shoulder', 'Iron Shoulder leaves you a shield that takes 30 damage.'], ['grave', 'Gravedigger', 'stones', 'Grave Leap strikes twice: a second shock runs out half as far again.'], ['unmoved', 'The Eye of It', 'whirl', 'Butcher\'s Whirl draws foes in, and you take 30% less damage while it turns.']] },
    { id: 'reaver', name: 'Blood Reaver', role: 'Wounds and fury', css: '#ff3a4e', tip: 'What runs out of them has to go somewhere.', L: [
      ['wages', 'Red Wages', 'mantle', 3, { mend: 2 }], ['open', 'Open Wounds', 'wild', 2, { hurt: 7 }], ['fever', 'Fever', 'swarm', 2, { cast: 4 }], ['hunger', 'Rune Hunger', 'reader', 3, { charge: 10 }], ['end', 'Smell of the End', 'cruel', 2, { last: 12 }], ['deep', 'Deep Cuts', 'edge', 2, { crit: 3, dmg: 3 }],
      'toll', ['thirst', 'Thirst', 'mantle', 'Heavy Cleave gives back 1 health for every foe it cuts, 5 at most.'], ['longnight', 'The Longer Eclipse', 'whirl', 'Eclipse Fury lasts 3 seconds more, and every kill inside it gives back 4 health.']] }
  ], [ // Paladin
    { id: 'sworn', name: 'Hammersworn', role: 'Turning hammers', css: '#ffd05a', tip: 'Walk slowly. The hammers do the hurrying.', L: [
      ['blessed', 'Blessed Iron', 'edge', 3, { dmg: 5 }], ['wide', 'The Wider Circle', 'broad', 2, { area: 10 }], ['beat', 'Steady Beat', 'fold', 2, { sig: 8 }], ['arm', 'Smith\'s Arm', 'swarm', 3, { cast: 3, dmg: 2 }], ['zeal', 'Zeal', 'reader', 2, { charge: 12 }], ['tall', 'The Tall Ones First', 'stones', 2, { great: 8 }],
      'thrown', ['orbit', 'Two More', 'swarm', 'Turning Hammers sends out two hammers more.'], ['bells', 'Answering Bells', 'storm', 'A turning hammer that strikes a judged foe rings out and hurts whatever stands beside it.']] },
    { id: 'vindic', name: 'Vindicator', role: 'Judgment', css: '#fff0b8', tip: 'First the name. Then the light.', L: [
      ['clear', 'Clear Sight', 'cruel', 3, { crit: 4 }], ['truth', 'The Whole Truth', 'edge', 2, { critDmg: 15 }], ['accuse', 'First Accuser', 'storm', 2, { fresh: 12 }], ['named', 'Named and Known', 'reader', 3, { hurt: 5 }], ['last', 'Last Rites', 'cruel', 2, { last: 12 }], ['swift', 'Swift Justice', 'fold', 2, { cd: 7 }],
      'fist', ['sentence', 'Passing Sentence', 'storm', 'The third Oath Blow brings a bolt of light down on the foe nearest to it.'], ['host', 'The Host', 'storm', 'Fist of Heaven sends out six bolts more, and every one looks for a foe.']] },
    { id: 'templar', name: 'Templar', role: 'Shield and sanctuary', css: '#d9e4f2', tip: 'Stand in front of them. That is all it ever was.', L: [
      ['oak', 'Heart of Oak', 'hide', 3, { hp: 15 }], ['silver', 'Silvered Plate', 'aegis', 2, { guard: 5 }], ['vow', 'Vow of the Shield', 'aegis', 2, { shield: 20 }], ['watch', 'The Long Watch', 'fold', 3, { cd: 5, guard: 1 }], ['alms', 'Alms', 'mantle', 2, { mend: 2 }], ['road', 'Pilgrim\'s Road', 'feet', 2, { speed: 4 }],
      ['riposte', 'The Shield Answers', 'aegis', 'Foes that strike your shield take 12 damage and are judged.'], ['sanctum', 'Sanctuary', 'reader', 'Consecrated Ground is 30% wider and lasts 3 seconds longer.'], ['dawn', 'Dawn', 'mantle', 'A blow that should end you leaves 35% of your health and calls down the light. Once every 90 seconds.']] }
  ]
];
/** Where the nine talents of a branch sit: [row, col, the ones it can stand on]. */
const SEAT = [[0, 0, []], [1, -1, [0]], [1, 1, [0]], [2, 0, [1, 2]], [3, -1, [3]], [3, 1, [3]], [4, -1, [4]], [4, 1, [5]], [5, 0, [6, 7]]];
/** Three branches of nine for each school. A talent: id, c (school), p (branch), row, col, max, el, need, name, pic, text(r), up(s, r), and for spells art. */
export const BRANCHES = TREES.map((T, c) => T.map((b, p) => ({ ...b, c, el: ELEMENTS[c].id })));
export const TREE = BRANCHES.map((T, c) => T.flatMap((b, p) => { const ids = b.L.map(q => typeof q === 'string' ? q : `${CLASSES[c].id}.${b.id}.${q[0]}`); return b.L.map((q, i) => {
  const [row, col, need] = SEAT[i], el = b.el, base = { id: ids[i], c, p, row, col, el, need: need.length ? need.map(k => ids[k]) : undefined, cap: i === 8 }; if (typeof q === 'string') { const a = BOOK[q]; return { ...base, max: 1, art: true, name: a.name, pic: q, cd: a.cd, text: () => `New spell. ${a.text}`, tags: 'Spell ' + W[el] }; }
  const [key, name, pic] = q; if (typeof q[3] === 'string') return { ...base, max: 1, name, pic, gift: key, lend: q[4], text: () => q[3], up: s => { s.mod[key] = true; for (const k in q[4]) LEND[k].up(s, q[4][k], el); }, tags: 'Gift ' + W[el] };
  const E = Object.entries(q[4]); return { ...base, max: q[3], name, pic, lend: q[4], text: r => join(E.map(([k, v]) => LEND[k].words(v * r, el))), up: (s, r) => { for (const [k, v] of E) LEND[k].up(s, v * r, el); }, tags: [W[el], ...E.map(([k]) => LEND[k].tags)].join(' ') };
}); }));
const ALL = TREE.flat();
export const BY = Object.fromEntries(ALL.map(t => [t.id, t]));
/** Points that must lie higher up on the same path before a row opens. */
export const GATE = [0, 1, 3, 4, 6, 8];
export { TOP, need };
const KEY = 'wickwood-talents', GOLD = 0xffc45a;

const fresh = c => ({ has: {}, quick: [CLASSES[c].util, null] });
/** One level for the hero, one set of points and keys for each school. */
export class Talents {
  constructor(g) { this.g = g; this.level = 1; this.xp = 0; this.c = 0; this.own = CLASSES.map((_, c) => fresh(c)); this.pulse = 0; this.pillar = null; this.load(); setSchool(this.c); }
  get has() { return this.own[this.c].has; } set has(v) { this.own[this.c].has = v; }
  get quick() { return this.own[this.c].quick; } set quick(v) { this.own[this.c].quick = v; }
  get list() { return TREE[this.c]; }
  get branches() { return BRANCHES[this.c]; }
  get school() { return CLASSES[this.c]; }
  load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY)); if (!d) return; this.level = clamp(Math.floor(+d.level) || 1, 1, TOP); this.xp = clamp(+d.xp || 0, 0, need(this.level) - 1); if (d.v !== 2) { this.moved = this.level > 1; return; } // the old tree is gone: its points are free again, the level stays
      this.c = CLASSES[d.c] ? d.c : 0; CLASSES.forEach((C, c) => {
        const o = d.own?.[C.id], q = this.own[c]; if (!o) return; for (const t of TREE[c]) { const n = clamp(Math.floor(+o.has?.[t.id]) || 0, 0, t.max); if (n) q.has[t.id] = n; } if (Object.values(q.has).reduce((a, b) => a + b, 0) > this.level - 1 || !this.sound(q.has, c)) q.has = {}; // a save that does not add up gives every point back
        q.quick = this.keys(o.quick || [], q.has, c); });
    } catch { }
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify({ v: 2, c: this.c, level: this.level, xp: Math.round(this.xp), own: Object.fromEntries(CLASSES.map((C, c) => [C.id, this.own[c]])) })); } catch { } }
  /** Another school: other spells, other talents, other keys. */
  study(c) { if (!CLASSES[c]) return; this.c = c; setSchool(c); this.save(); }
  /** Two keys from a wish, without doubles and only with what is known; the spell every student has is always on one of them. */
  keys(want, has = this.has, c = this.c) { const know = id => id === CLASSES[c].util || BOOK[id] && has[id], Q = [0, 1].map(i => know(want[i]) ? want[i] : null); if (Q[0] === Q[1]) Q[1] = null; for (const id of [CLASSES[c].util, ...TREE[c].filter(t => t.art && has[t.id]).map(t => t.id)]) if (!Q.includes(id) && Q.includes(null)) Q[Q.indexOf(null)] = id; return Q; }
  rank(id) { return this.has[id] || 0; }
  get spent() { let n = 0; for (const k in this.has) n += this.has[k]; return n; }
  get points() { return this.level - 1 - this.spent; }
  above(p, row, has = this.has, c = this.c) { let n = 0; for (const t of TREE[c]) if (t.p === p && t.row < row) n += has[t.id] || 0; return n; }
  open(t, has = this.has, c = this.c) { return this.above(t.p, t.row, has, c) >= GATE[t.row] && (!t.need || t.need.some(k => has[k])); }
  /** Does every known talent still stand on something? */
  sound(has = this.has, c = this.c) { return TREE[c].every(t => !has[t.id] || this.open(t, has, c)); }
  learn(id) {
    const t = BY[id], r = this.rank(id); if (!t || t.c !== this.c) return 'locked'; if (r >= t.max) return 'full'; if (!this.open(t)) return 'locked'; if (this.points < 1) return 'points';
    this.has[id] = r + 1; if (t.art) { const i = this.quick.indexOf(null); if (i >= 0) this.quick[i] = id; } this.done(); return 'ok';
  }
  forget(id) { const r = this.rank(id); if (!r) return 'none'; const has = { ...this.has }; if (r > 1) has[id] = r - 1; else delete has[id]; if (!this.sound(has)) return 'held'; this.has = has; this.quick = this.keys(this.quick); this.done(); return 'ok'; }
  reset() { this.has = {}; this.quick = [this.school.util, null]; this.done(); }
  /** Take on a whole set of talents at once. Refused unless it adds up. */
  adopt(has, quick = []) { let n = 0; for (const k in has) { if (BY[k]?.c !== this.c || !(has[k] > 0) || has[k] > BY[k].max) return 'broken'; n += has[k]; } if (!this.sound(has)) return 'broken'; if (n > this.level - 1) return 'points'; this.has = { ...has }; this.quick = this.keys(quick); this.done(); return 'ok'; }
  bind(i, id) { if (!this.knows(id)) return; const j = this.quick.indexOf(id); if (j >= 0) this.quick[j] = this.quick[i]; this.quick[i] = id; this.save(); }
  knows(id) { return id === this.school.util || !!(BOOK[id] && this.has[id]); }
  /** The spells that can lie on E and R. */
  arts() { return [this.school.util, ...this.list.filter(t => t.art && this.has[t.id]).map(t => t.id)].map(id => BOOK[id]); }
  done() { this.g.gear.apply(); this.save(); }
  /** The run's stats with levels and talents laid over them; gear goes on top of this. */
  over(b) { const s = { ...b, el: { ...b.el }, critEl: {}, area: {}, mod: {}, artCd: 1, hp: lifeAt(this.level), seek: 0, dashes: 0, splinter: 0, novaWard: 0, castK: 0 }; for (const t of this.list) { const r = this.has[t.id]; if (r && t.up) t.up(s, r); } const m = s.mod; if (m.glass) s.everwinter = true; if (m.heart) s.stormfire = true; if (m.unbound) s.unbound = true; if (m.ward) s.novaWard = 24; return s; }

  /* ---------- experience ---------- */
  slain(e) {
    const g = this.g, P = g.player; if (P.dead) return; const n = bounty(e, this.level); this.motes(e, e.boss ? 14 : e.elite ? 6 : e.kind === 'mossback' ? 4 : 2); this.gain(n);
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
