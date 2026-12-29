// Four schools, one to a wizard. What each of them can do, which key it lies on, and the words the title page and the talent window use. Rules only; how a spell looks lives with the spells.
/** Every spell that is not a primary, a signature or an ultimate. kind: the gesture in casting.js. hold: how long the hands are busy. slot: q the core of the school, e its own way out of trouble, r learned. */
const B = (id, el, slot, name, cd, kind, hold, text) => ({ id, el, slot, name, cd, kind, hold, text });
export const BOOK = Object.fromEntries([
  B('nova', 'fire', 'q', 'Flame Nova', 5, 2, .5, 'A wall of fire runs out from you, throws foes back and leaves the ground burning.'),
  B('mantle', 'fire', 'e', 'Ember Mantle', 14, 8, .34, 'A coat of living fire takes the next 40 damage for 6 seconds and burns everything that comes close. It bursts when it ends.'),
  B('meteor', 'fire', 'r', 'Meteor Shower', 15, 5, .72, 'Nine burning stones fall round the point you aim at and leave it in flames.'),
  B('solar', 'fire', 'r', 'Solar Vortex', 13, 9, .5, 'A small sun hangs where you aim, draws foes in for 2 seconds and goes out in one great blast.'),
  B('ring', 'lightning', 'q', 'Storm Tethers', 6, 8, .36, 'A chaotic ring of lightning opens round you and ties itself to the two nearest foes. The tethers bite four times a second.'),
  B('rush', 'lightning', 'e', 'Tempest Dash', 7, 1, .1, 'You become the bolt: up to eight paces in a blink, through everything, striking all you pass.'),
  B('surge', 'lightning', 'r', 'Chain Overcharge', 12, 6, .3, 'Three surges leap from foe to foe, and each bursts in the last one it finds.'),
  B('spike', 'lightning', 'r', 'Lightning Rod', 13, 8, .36, 'A rod of black iron drives into the ground where you aim. For 5 seconds the sky strikes whoever is nearest to it.'),
  B('rime', 'frost', 'q', 'Frost Nova', 5.5, 2, .5, 'A crown of ice bursts up round you and freezes every foe it reaches.'),
  B('aegis', 'frost', 'e', 'Ice Aegis', 15, 8, .42, 'A shell of ice takes the next 50 damage. When it breaks or fades, it bursts and freezes foes close to you.'),
  B('lances', 'frost', 'r', 'Glacial Lance Barrage', 10, 7, .62, 'A fan of runes opens behind you, and fourteen lances fly from it where you aim.'),
  B('bubble', 'frost', 'r', 'Tidal Bubble', 6, 1, .3, 'A slow sphere of deep water. Foes inside barely move. It bursts on the third foe, at the end of its way or when you press again, and freezes them all.'),
  B('stones', 'arcane', 'q', 'Circle of Stones', 5, 8, .4, 'Two rings of hewn stone heave up out of the ground round you, the outer a breath after the inner, and throw foes outwards.'),
  B('blink', 'arcane', 'e', 'Arcane Blink', 7, 1, .1, 'Vanish and step out up to seven paces away. Both ends of the leap burst.'),
  B('twin', 'arcane', 'r', 'Twin Singularity', 16, 9, .5, 'Two dark stars circle each other, drag foes in and collapse into one.'),
  B('torrent', 'arcane', 'r', 'Starlight Torrent', 12, 7, .9, 'A river of falling stars follows your pointer for 1.6 seconds. Every star looks for a foe of its own.'),
  B('whirl', 'steel', 'q', 'Butcher\'s Whirl', 6.5, 13, .3, 'You turn, and the blade turns with you: nearly two seconds of steel in a full circle while you walk, and a last cut that throws back what is left.'),
  B('shoulder', 'steel', 'e', 'Iron Shoulder', 7, 15, .42, 'Six paces, shoulder first. Nothing hurts you on the way, and whatever is in the way ends up in the nearest wall.'),
  B('cross', 'steel', 'r', 'Crimson Cross', 10, 16, .62, 'Two cuts aslant, one through the other. The cross leaves the blade and goes on through everything for nine paces.'),
  B('toll', 'steel', 'r', 'Headsman\'s Toll', 12, 12, .7, 'One blow from as high as the arms reach. Foes below a third of their health take it more than twice over, and a kill brings it back at once.'),
  B('ground', 'holy', 'q', 'Consecrated Ground', 9, 20, .42, 'The hammer\'s heel wakes a circle of golden script for 6 seconds. It burns every foe on it and mends you and your friend.'),
  B('ram', 'holy', 'e', 'Aegis Charge', 8, 15, .4, 'Behind the shield, six paces straight on. Foes are thrown aside, and light closes round you that takes the next 35 damage.'),
  B('fist', 'holy', 'r', 'Fist of Heaven', 11, 18, .6, 'A pillar of white fire comes down where you point and shows the bones of whoever stands there. Bolts run out from it along the ground.'),
  B('thrown', 'holy', 'r', 'Returning Hammer', 8, 19, .4, 'The hammer leaves the hand, goes through everything for nine paces and comes back the same way.')
].map(b => [b.id, b]));

/** In the order of ELEMENTS: fire, lightning, frost, arcane, and the two who never learnt to read: steel, holy. A hero's element is their school. */
export const CLASSES = [
  { id: 'pyro', el: 'fire', name: 'Pyromancer', role: 'Burst and burning ground', css: '#ff7a3a', tint: 0x9c2f1c, line: 'Everything ends. A Pyromancer decides when.', good: ['Large areas', 'Burning over time', 'A mantle that strikes back'], core: 'nova', util: 'mantle', learn: ['meteor', 'solar'], start: 'Fireball, Ember Drakes, Flame Nova, Ember Mantle', last: 'Fourteen burning stones fall wherever you point.' },
  { id: 'storm', el: 'lightning', name: 'Stormcaller', role: 'Speed and critical strikes', css: '#7fb0ff', tint: 0x3454b8, line: 'There is no time between the flash and the thunder.', good: ['Leaps from foe to foe', 'High crit chance', 'The fastest feet of all'], core: 'ring', util: 'rush', learn: ['surge', 'spike'], start: 'Chain Arc, Thunderfall, Storm Tethers, Tempest Dash', last: 'The storm stands over you and strikes for four seconds.' },
  { id: 'cryo', el: 'frost', name: 'Cryomancer', role: 'Control and shields', css: '#7be6f5', tint: 0x2f8ca4, line: 'Winter does not hurry. It has never had to.', good: ['Freezes whole crowds', 'Shields that burst', 'Hits hard on ice'], core: 'rime', util: 'aegis', learn: ['lances', 'bubble'], start: 'Ice Lances, Tide Sharks, Frost Nova, Ice Aegis', last: 'Everything round you stops, and then it breaks.' },
  { id: 'weaver', el: 'arcane', name: 'Astral Weaver', role: 'Gravity and distance', css: '#cf8bff', tint: 0x7434ac, line: 'Space is only cloth. A Weaver knows where to pull.', good: ['Gathers foes in one place', 'Stars that find their own way', 'Never where the blow lands'], core: 'stones', util: 'blink', learn: ['twin', 'torrent'], start: 'Seeker Orbs, Gravity Vortex, Circle of Stones, Arcane Blink', last: 'A singularity opens and takes the battlefield with it.' },
  { id: 'warrior', el: 'steel', hero: 2, arms: 'sword', name: 'Warrior', role: 'Cleaving and blood', css: '#ff6f70', tint: 0x5a141a, line: 'He was told the sword was too large to lift. Then he was told to stop.', good: ['Cuts through whole crowds', 'Wounds that keep bleeding', 'Stronger the closer they stand'], core: 'whirl', util: 'shoulder', learn: ['cross', 'toll'], start: 'Heavy Cleave, Grave Leap, Butcher\'s Whirl, Iron Shoulder', last: 'The sun goes out behind him, and the blade no longer waits for his hands.' },
  { id: 'paladin', el: 'holy', hero: 3, arms: 'hammer', name: 'Paladin', role: 'Hammers and holy ground', css: '#ffdc86', tint: 0x8f7a4a, line: 'He swore to stand where the light ends, so that it would not.', good: ['Hammers that circle by themselves', 'Mends friends and burns foes', 'Hard to move, harder to stop'], core: 'ground', util: 'ram', learn: ['fist', 'thrown'], start: 'Oath Blows, Turning Hammers, Consecrated Ground, Aegis Charge', last: 'Wings of light open, and eight hammers turn round him.' }
];
/** What lies on a key: 0 is Q, 1 is E, 2 is R. */
export const onKey = (c, quick, i) => i ? quick[i - 1] : CLASSES[c].core;
export const KEYS = ['Q', 'E', 'R'];
/** Status effects: what they are called, how long they hold, what they do. The pause book reads this too. */
export const STATUS = {
  burn: { el: 'fire', name: 'Burn', dur: 3.5, text: 'Fire eats at the foe for 3.5 seconds. A harder blow burns harder.' },
  shock: { el: 'lightning', name: 'Shock', dur: 2, text: 'The foe stands locked for a moment and takes small jolts for 2 seconds.' },
  shackle: { el: 'arcane', name: 'Shackle', dur: 4, share: .6, most: 4, text: 'Up to four foes are chained together for 4 seconds. 60% of what one of them takes runs down the chain.' },
  fracture: { el: 'arcane', name: 'Fracture', dur: 4, text: 'For 4 seconds the foe takes damage from its own movement. Throw it, and it breaks faster.' },
  freeze: { el: 'frost', name: 'Freeze', text: 'Held in ice until the next hit, which shatters it for extra damage, or until it thaws.' },
  slow: { el: 'frost', name: 'Slow', dur: 3.5, by: .55, text: 'Moves and strikes at little more than half speed for 3.5 seconds.' },
  bleed: { el: 'steel', name: 'Bleeding', dur: 4, text: 'The wound stays open for 4 seconds. A deeper cut bleeds more.' },
  judge: { el: 'holy', name: 'Judged', dur: 4, more: .1, text: 'The foe is named: for 4 seconds it takes 10% more damage from both of you.' },
  slam: { el: null, name: 'Slam', dmg: 18, text: 'A foe thrown into a wall, a pillar or a cliff takes extra damage.' },
  air: { el: null, name: 'Airborne', dur: 1.45, text: 'The third hit of your primary spell throws light foes into the air. They cannot act until they land.' }
};
