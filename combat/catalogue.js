// Every piece with a name of its own: who made it, what it is good for, and what it does that no other piece does. Numbers are rolled in loot.js; here is what they are made of.
const sum = (s, k, el, v) => { s[k] = { ...s[k], [el]: (s[k]?.[el] || 0) + v }; }, area = (s, el, v) => sum(s, 'area', el, v), sharp = (s, el, v) => sum(s, 'critEl', el, v), plus = (s, k, v) => { s[k] = (s[k] || 0) + v; };
const F = 'fire', L = 'lightning', I = 'frost', A = 'arcane', S = 'steel', H = 'holy';
/** [kind, tier, school, base shape, dye, sign, name, lore, bonuses in order, what it does, how] */
const RAW = {
  /* ---- common: what people walked here in ---- */
  splinter: ['staff', 0, null, 0, 0x6b5138, 'leaf', 'Splintered Ashwood Staff', 'It was a good branch once. It is still trying.', ['power']],
  walking: ['staff', 0, null, 1, 0x7a5a3a, 'ring', 'Chipped Walking Stave', 'Older than the road it was cut for.', ['power']],
  goose: ['staff', 0, null, 2, 0x5d4c44, 'feather', "Goose Girl's Crook", 'The geese were not impressed either.', ['power']],
  cowl: ['hat', 0, null, 0, 0x4a4650, 'drop', 'Sootsmeared Cowl', 'It belonged to an apprentice who asked what happens if.', ['hp']],
  frayed: ['hat', 0, null, 1, 0x5c5060, 'stitch', 'Frayed Learner\'s Hood', 'The lining is full of answers to other people\'s questions.', ['hp']],
  linen: ['cloak', 0, null, 0, 0x7d7462, 'stitch', 'Worn Linen Travel Robe', 'Every stain is a town.', ['armor']],
  patched: ['cloak', 0, null, 4, 0x6a5a46, 'leaf', 'Seven-Patch Cloak', 'Nobody remembers which patch was the cloak.', ['armor']],
  mudboots: ['boots', 0, null, 0, 0x57402c, 'drop', 'Mud-Caked Boots', 'About a third of this is boot.', ['move']],
  cobbled: ['boots', 0, null, 1, 0x6b4a34, 'stitch', "Traveller's Patched Boots", 'They know the way home and will not say it.', ['move']],
  pewter: ['ring', 0, null, 0, 0x77767e, 'ring', 'Dented Pewter Ring', 'Won at cards, and then again.', ['crit']],
  copper: ['ring', 0, null, 1, 0x8a5a3c, 'coin', 'Tarnished Copper Signet', 'The house it stood for sells turnips now.', ['critDmg']],
  bead: ['amulet', 0, null, 0, 0x5a6a5a, 'eye', 'Painted Clay Bead', 'A child made it to keep wolves off. No wolves so far.', ['hp']],
  thimble: ['amulet', 0, null, 1, 0x6a6470, 'drop', 'Thimble on a String', 'She sewed the whole village with it.', ['hp']],
  key: ['amulet', 0, null, 2, 0x7a6a4a, 'key', 'Key to Nothing', 'Everybody who has owned it still looks at doors.', ['armor']],
  /* ---- iron for two hands: greatswords ---- */
  notched: ['staff', 0, S, 0, 0x5a4a48, 'shield', 'Notched Greatsword', 'Every notch was an argument.', ['power']],
  headsman: ['staff', 0, S, 0, 0x4a2a2c, 'drop', "Headsman's Rest", 'It has no point. It never needed to make one.', ['power']],
  wolfsteel: ['staff', 1, S, 0, 0x5c6a78, 'fang', 'Wolfsteel Greatsword', 'Quenched on the coldest night anyone could find.', ['power', S]],
  butcher: ['staff', 1, S, 0, 0x7a3a30, 'drop', "Old Butcher's Cleaver", 'The shop closed. The work went on.', ['power', 'critDmg']],
  bellcleaver: ['staff', 2, S, 0, 0x9a7432, 'bell', 'Bellcleaver', 'It was cut from a bell that had rung too late.', ['power', S, 'crit'], 'Steel strikes critically 12% more often.', s => sharp(s, S, .12)],
  thornblade: ['staff', 2, S, 0, 0x4a6a3a, 'leaf', 'Thornblade', 'Leave it in the ground a night and it will not come out.', ['power', S, 'hp'], 'You take 8% less damage from every blow.', s => { s.taken *= .92; }],
  sawtooth: ['staff', 2, S, 0, 0x8a4a34, 'fang', 'Sawtooth', 'The way in is easy. The way out is what it is for.', ['power', S, 'critDmg'], 'Q, E and R return 10% sooner.', s => { s.artCd = (s.artCd || 1) * .9; }],
  rimecleaver: ['staff', 2, S, 0, 0x4a92ac, 'flake', 'Rimecleaver', 'Blood does not stick to it. Neither do hands, afterwards.', ['power', S, I], 'Frozen foes take 20% more damage.', s => plus(s, 'frozenDmg', .2)],
  stormsplitter: ['staff', 2, S, 0, 0x4a6ac0, 'bolt', 'Stormsplitter', 'It was held up once, in a field, by somebody braver than this.', ['power', S, 'cast'], 'Signature attacks return 12% sooner.', s => { s.sigCd *= .88; }],
  tombslab: ['staff', 3, S, 0, 0x6a6472, 'hour', 'Tombslab', 'The name on it has been worn away from the inside.', ['power', S, 'armor', 'hp'], 'Every steel attack reaches 20% wider.', s => area(s, S, .2)],
  emberfang: ['staff', 3, S, 0, 0xc0401c, 'flame', 'Emberfang', 'It went into the forge a sword and came out hungry.', ['power', S, 'critDmg', F], 'Steel strikes critically 20% more often.', s => sharp(s, S, .2)],
  chainblade: ['staff', 3, S, 0, 0x6e2028, 'ring', 'The Unchained', 'He broke the chain and kept both halves.', ['power', S, 'cast', 'crit'], 'Q, E and R return 18% sooner.', s => { s.artCd = (s.artCd || 1) * .82; }],
  moonreaver: ['staff', 3, S, 0, 0x7a8ab8, 'star', 'Moonreaver', 'There used to be two of them up there.', ['power', S, 'crit', 'critDmg'], 'Grave Leap lands 25% wider and returns 12% sooner.', s => { s.sigR *= 1.25; s.sigCd *= .88; }],
  /* ---- and war-hammers ---- */
  oathmaul: ['staff', 0, H, 0, 0x8a744a, 'hammer', 'Oath-Hammer', 'You say the words, and then you lift it.', ['power']],
  masons: ['staff', 0, H, 0, 0x7a7068, 'hammer', "Mason's Hammer", 'It has only ever built things. It is willing to learn.', ['power']],
  bellhammer: ['staff', 1, H, 0, 0x9a7a3a, 'bell', "Bellringer's Hammer", 'The bell cracked first.', ['power', H]],
  gatebreaker: ['staff', 1, H, 0, 0x6a5a52, 'shield', 'Gatebreaker', 'It knocks once.', ['power', 'armor']],
  lionmaul: ['staff', 2, H, 0, 0xb8842c, 'fang', 'The Lion of Saint Oda', 'She rode it as a child. She was not lying.', ['power', H, 'hp'], 'You take 8% less damage from every blow.', s => { s.taken *= .92; }],
  lanternmaul: ['staff', 2, H, 0, 0xc8802a, 'flame', 'Lantern-Hammer', 'So the ones behind you can see where you are going.', ['power', H, 'crit'], 'Holy attacks strike critically 12% more often.', s => sharp(s, H, .12)],
  antlermaul: ['staff', 2, H, 0, 0x7a6a44, 'leaf', 'Antlered Maul', 'The stag gave it. Nobody asked twice.', ['power', H, 'move'], 'Q, E and R return 10% sooner.', s => { s.artCd = (s.artCd || 1) * .9; }],
  frostmaul: ['staff', 2, H, 0, 0x5aa0b8, 'flake', 'Winter Vow', 'Sworn in January, kept in July.', ['power', H, I], 'Frozen foes take 20% more damage.', s => plus(s, 'frozenDmg', .2)],
  thundermaul: ['staff', 2, H, 0, 0x5a78c8, 'bolt', 'Thunder in the Hand', 'First the hammer. Count. Then the hill.', ['power', H, 'cast'], 'Turning Hammers return 12% sooner.', s => { s.sigCd *= .88; }],
  reliquary: ['staff', 3, H, 0, 0xc09a48, 'key', 'The Walking Reliquary', 'Somebody is in there, and approves.', ['power', H, 'hp', 'armor'], 'Your shields take 40% more.', s => plus(s, 'shieldK', .4)],
  sunforged: ['staff', 3, H, 0, 0xe0a030, 'star', 'Sunforged', 'The smith worked with closed eyes and still went blind.', ['power', H, 'crit', 'critDmg'], 'Holy attacks strike critically 20% more often.', s => sharp(s, H, .2)],
  cathedral: ['staff', 3, H, 0, 0x9a92a8, 'hour', 'The Fallen Cathedral', 'All of it still hangs together, more or less.', ['power', H, 'hp', 'cast'], 'Holy ground and turning hammers reach 25% wider.', s => area(s, H, .25)],
  anchor: ['staff', 3, H, 0, 0x4a7a80, 'ring', 'Anchor of the Pilgrim Ship', 'The ship is still looking for it.', ['power', H, 'armor', 'move'], 'Q, E and R return 18% sooner.', s => { s.artCd = (s.artCd || 1) * .82; }],
  /* ---- uncommon: made with care, and with what the country gives ---- */
  cinderrod: ['staff', 1, F, 4, 0x8a3218, 'flame', 'Emberwood Cinder-Rod', 'Cut from a tree that had been burning for nine years.', ['power', F]],
  coilstaff: ['staff', 1, L, 1, 0x3b5fa8, 'bolt', 'Stormcrag Copper Coil', 'Do not hold it by the copper.', ['power', L]],
  rimestave: ['staff', 1, I, 3, 0x3a7f98, 'flake', 'Rimebark Stave', 'It drips in summer. It never gets shorter.', ['power', I]],
  shardstaff: ['staff', 1, A, 2, 0x6a3a98, 'star', 'Splinter of the Observatory', 'It points at a star that is no longer there.', ['power', A]],
  wolfpelt: ['cloak', 1, I, 4, 0x5f8296, 'fang', 'Frostveil Pelt Mantle', 'The wolf was old, and the winter was older.', ['armor', I]],
  militia: ['cloak', 1, null, 1, 0x7a2f34, 'shield', 'Haven Watch Mantle', 'Smells of rain, onions and long nights on a wall.', ['armor', 'hp']],
  charred: ['cloak', 1, F, 2, 0x6e2a1a, 'flame', "Charcoal Burner's Coat", 'It has been on fire before and did not think much of it.', ['armor', F]],
  brannoc: ['boots', 1, null, 1, 0x5a4636, 'hammer', "Brannoc's Nailed Boots", 'Forty nails a foot. He counted, and charged for each.', ['move', 'armor']],
  crag: ['boots', 1, L, 4, 0x4a628e, 'feather', "Cragrunner's Boots", 'Made by people who had seen what happens to slow ones.', ['move', L]],
  fen: ['boots', 1, null, 2, 0x4e6a4a, 'leaf', 'Fenwalker Boots', 'They have stepped on things that stepped back.', ['move', 'hp']],
  shardband: ['ring', 1, A, 2, 0x7a45a8, 'star', 'Astral Shard Band', 'Look through it and the room is a little further away.', ['crit', A]],
  coalring: ['ring', 1, F, 0, 0xa8401c, 'flame', 'Coal-Eye Ring', 'It blinks.', ['critDmg', F]],
  conduit: ['ring', 1, L, 1, 0x4a78b8, 'bolt', "Lineman's Loop", 'He wore it on the other hand as well, for a while.', ['crit', L]],
  icicle: ['amulet', 1, I, 3, 0x4a94ac, 'drop', 'Everdrop', 'An icicle that has been about to fall since her grandmother\'s time.', ['hp', I]],
  acornhat: ['hat', 1, null, 2, 0x7a5a2a, 'leaf', "Forester's Acorn Cap", 'Squirrels take it as a promise.', ['hp', 'crit']],
  gazer: ['hat', 1, A, 3, 0x54398a, 'eye', "Stargazer's Brim", 'Holes were cut in it for the brighter ones.', ['crit', A]],
  /* ---- rare: masterworks that lean on one spell ---- */
  tidefin: ['staff', 2, I, 1, 0x1f7f9c, 'fang', 'Tidal Fin Sceptre', 'The sea wants it back, and has sent someone.', ['power', I, 'crit'], 'Frost strikes critically 12% more often, and signature spells return 8% sooner.', s => { sharp(s, I, .12); s.sigCd *= .92; }],
  pyreglass: ['staff', 2, F, 2, 0xb5441a, 'flame', 'Pyre-Glass Focus', 'Blown from the sand under a funeral.', ['power', F, 'critDmg'], 'Fire blasts reach 25% further.', s => area(s, F, .25)],
  spire: ['staff', 2, L, 3, 0x3563c0, 'bolt', 'Voltaic Spire Focus', 'The tower it topped is a crater, and very proud.', ['power', L, 'cast'], 'Lightning strikes critically 12% more often.', s => sharp(s, L, .12)],
  weaver: ['staff', 2, A, 4, 0x7a2fb0, 'moon', "Night-Loom Distaff", 'What is spun on it is only seen from the side.', ['power', A, 'cast'], 'Every third cast of Seeker Orbs sends one more, and what draws foes in pulls 20% harder.', s => { plus(s, 'seek', 1); s.pull += .2; }],
  arccirclet: ['hat', 2, L, 3, 0x4a6fd0, 'bolt', 'Arc-Conductor Circlet', 'Her hair never lay down again.', ['hp', L, 'crit'], 'Your chains leap to one more foe.', s => { s.chain += 1; }],
  cindercowl: ['hat', 2, F, 1, 0x9c3018, 'flame', 'Cinderweave Cowl', 'Warm, if worn briefly.', ['hp', F, 'critDmg'], 'Fire strikes critically 14% more often.', s => sharp(s, F, .14)],
  deephood: ['hat', 2, I, 4, 0x2c6f8e, 'flake', 'Hood of the Still Lake', 'Speak into it and it freezes over.', ['hp', I, 'armor'], 'Freezes last 25% longer, and frozen foes take 10% more damage.', s => { s.freeze += .25; s.frozenDmg += .1; }],
  bannerhat: ['hat', 2, null, 0, 0x6a4a86, 'shield', "The Marshal's Good Hat", 'The bad one is still on the battlefield.', ['hp', 'armor', 'critDmg'], 'Bosses and elites take 10% more damage.', s => plus(s, 'great', .1)],
  slippers: ['boots', 2, A, 4, 0x8a5ac8, 'hour', 'Chrono-Weave Slippers', 'They arrive slightly before you do.', ['move', A, 'cast'], 'Your dash returns 15% sooner.', s => { s.dashCd *= .85; }],
  sootstep: ['boots', 2, F, 3, 0x7c2c1c, 'flame', 'Sootstep Boots', 'The floor remembers them.', ['move', F, 'armor'], 'Spells cast right after a dash deal 25% more damage.', s => { s.dashDmg += .25; }],
  drumcoat: ['cloak', 2, L, 3, 0x33509a, 'bolt', "Thunder-Drummer's Coat", 'Stand near it and count: one, two.', ['armor', 'hp', L], 'Foes thrown into walls take 30% more damage, and shields hold 15% more.', s => { plus(s, 'slamK', .3); plus(s, 'shieldK', .15); }],
  lakecoat: ['cloak', 2, I, 2, 0x2f7f9c, 'flake', 'Mantle of Slow Water', 'It moves when you stop.', ['armor', 'hp', I], 'You take 6% less damage. Shattering a frozen foe deals 14 damage around it.', s => { s.taken *= .94; s.splinter += 14; }],
  astrolabe: ['ring', 2, A, 3, 0x8a48c8, 'star', 'Starlight Astrolabe Ring', 'Tells the hour in a city that sank.', ['crit', A, 'power'], 'Your Q, E and R return 10% sooner.', s => { s.artCd *= .9; }],
  bellring: ['ring', 2, null, 1, 0xa87a2c, 'bell', "Sexton's Last Ring", 'It is only heard by whoever is next.', ['crit', 'critDmg', 'power'], 'Foes below a third of their health take 15% more damage.', s => plus(s, 'lastK', .15)],
  coalheart: ['amulet', 2, F, 4, 0xc04a18, 'flame', 'Banked Coal', 'Kept alight under ash for three generations, out of spite.', [F, 'hp', 'power'], 'Burning deals 25% more damage and lasts 20% longer.', s => { s.burn += .25; plus(s, 'burnT', .2); }],
  lodestone: ['amulet', 2, L, 2, 0x4c86d8, 'eye', 'Lodestone of the High Pass', 'Every compass in the valley disagrees with it.', [L, 'crit', 'power'], 'Foes under any status effect take 12% more damage.', s => plus(s, 'hurtK', .12)],
  /* ---- epic: taken off the great ones ---- */
  magmabranch: ['staff', 3, F, 4, 0xc23c10, 'flame', "Grimbark's Living Magma Branch", 'Plant it, and in a hundred years somebody else will have this problem.', ['power', F, 'critDmg', 'cast'], 'Fire blasts reach 20% further and burning deals 30% more damage.', s => { area(s, F, .2); s.burn += .3; }, 'autumn'],
  heartwood: ['amulet', 3, F, 1, 0xa84a1c, 'leaf', 'Scorched Heartwood Knot', 'The last ring in it is the year you came.', [F, 'hp', 'armor', 'power'], 'Every defeated foe gives back 3 health, and you take 5% less damage.', s => { s.killHeal += 3; s.taken *= .95; }, 'autumn'],
  thundercrown: ['hat', 3, L, 4, 0x3f6fe0, 'bolt', "Vaelen's Thunder-Crown", 'It does not like being indoors.', ['hp', L, 'crit', 'cast'], 'Your chains leap to one more foe, and lightning strikes critically 10% more often.', s => { s.chain += 1; sharp(s, L, .1); }, 'storm'],
  drumboots: ['boots', 3, L, 4, 0x3a58b0, 'feather', "Skyhook Treads", 'He never once needed them on the ground.', ['move', L, 'armor', 'crit'], 'Your dash returns 20% sooner and strikes after it deal 25% more damage.', s => { s.dashCd *= .8; s.dashDmg += .25; }, 'storm'],
  voidlens: ['amulet', 3, A, 4, 0x8a2fd0, 'eye', "Malakor's Void-Lens", 'He ground it for twenty years to see one thing, and then covered it.', [A, 'crit', 'power', 'cast'], 'Your signature and your Q, E and R return 10% sooner.', s => { s.sigCd *= .9; s.artCd *= .9; }, 'astral'],
  voidcrown: ['hat', 3, A, 3, 0x6a2ab8, 'star', "Malakor's Void-Glass Crown", 'Five points. Four are here.', ['hp', A, 'critDmg', 'power'], 'Arcane blasts and wells grow 20% wider.', s => area(s, A, .2), 'astral'],
  monarchrobe: ['cloak', 3, I, 3, 0x2a7ea6, 'flake', "The Monarch's Winter Train", 'Four pages carried it. They are still in there somewhere.', ['armor', 'hp', I, 'critDmg'], 'Freezes last 30% longer and shields hold 25% more.', s => { s.freeze += .3; plus(s, 'shieldK', .25); }, 'frost'],
  monarchring: ['ring', 3, I, 2, 0x3c96bc, 'moon', 'Seal of the Long Winter', 'Every treaty he sealed is still frozen shut.', ['crit', I, 'critDmg', 'power'], 'Frozen foes take 20% more damage.', s => { s.frozenDmg += .2; }, 'frost'],
  bellstaff: ['staff', 3, I, 0, 0x1f7a78, 'bell', "Morwenna's Drowned Verger", 'It taps out the hour on the bottom of the bay.', ['power', I, 'hp', 'crit'], 'Signature spells return 15% sooner and grow a little larger.', s => { s.sigCd *= .85; s.sigR += .12; }, 'tide'],
  lanternmail: ['cloak', 3, null, 1, 0x9a6a1e, 'shield', "Ser Aldric's Lantern Mail", 'There is room inside. There always was.', ['armor', 'hp', 'critDmg', 'power'], 'You take 10% less damage, and bosses and elites take 10% more.', s => { s.taken *= .9; plus(s, 'great', .1); }, 'gild'],
  oathring: ['ring', 3, null, 4, 0xb0842a, 'coin', 'The Unpaid Oath', 'He swore on it. It noticed.', ['critDmg', 'crit', 'power', 'hp'], 'Foes with nearly all their health take 20% more damage.', s => plus(s, 'fresh', .2), 'gild'],
  nightboots: ['boots', 3, A, 0, 0x54309a, 'moon', 'Steps Between Stars', 'Walk far enough in them and you are behind yourself.', ['move', A, 'cast', 'armor'], 'Hold one more dash charge.', s => plus(s, 'dashes', 1), 'astral'],
  /* ---- out of the deep places: the Drowned Foundry ---- */
  w_bellows: ['boots', 2, F, 3, 0x8a3a1c, 'flame', "Bellows-Treader's Boots", 'He pumped them for sixty years. They still want to.', ['move', F, 'hp'], 'Your dash returns 18% sooner.', s => { s.dashCd *= .82; }, 'orrun'],
  w_grate: ['staff', 2, F, 0, 0x4a3a36, 'hammer', 'The Little Anvil', 'For work too small for the big one, and quarrels of any size.', ['power', F, 'armor'], 'Fire blasts reach 15% further and shields hold 20% more.', s => { area(s, F, .15); plus(s, 'shieldK', .2); }, 'orrun'],
  w_quench: ['ring', 2, I, 2, 0x3f9c98, 'drop', 'Quencher\'s Band', 'It hisses when shaken by a warm hand.', ['crit', I, 'power'], 'Foes under any status effect take 12% more damage.', s => plus(s, 'hurtK', .12), 'quench'],
  w_chain: ['amulet', 3, null, 1, 0x5c7a78, 'ring', 'Nine Links of the Anchor', 'The tenth is still in the lake, holding on to something.', ['hp', 'armor', 'power', 'crit'], 'You take 10% less damage, and what draws foes in pulls 25% harder.', s => { s.taken *= .9; s.pull += .25; }, 'quench'],
  w_slagheart: ['amulet', 2, F, 4, 0xc8481a, 'flame', 'Slagheart', 'It has never once been comfortable to wear.', [F, 'power', 'critDmg'], 'Burning deals 35% more damage.', s => { s.burn += .35; }, 'skarn'],
  w_sixfold: ['staff', 3, F, 4, 0xd04a14, 'flame', 'The Sixfold Crucible', 'Six smiths poured into it. Five of them stopped at metal.', ['power', F, 'crit', 'cast'], 'Fire blasts reach 25% further, and fire strikes critically 10% more often.', s => { area(s, F, .25); sharp(s, F, .1); }, 'skarn'],
  w_worldhammer: ['staff', 3, H, 1, 0xc08a34, 'hammer', 'Hammer of the Ninth Floor', 'There was to be a tenth. The floor disagreed.', ['power', H, 'hp', 'critDmg'], 'Every holy attack reaches 20% wider, and bosses and elites take 10% more damage.', s => { area(s, H, .2); plus(s, 'great', .1); }, 'volgrim'],
  w_forgecrown: ['hat', 3, null, 3, 0x9a5a20, 'hammer', "The Last Forgemaster's Crown", 'He made it for whoever finished the work. Then he finished the work.', ['hp', 'power', 'critDmg', 'armor'], 'Bosses and elites take 14% more damage.', s => plus(s, 'great', .14), 'volgrim'],
  w_ninth: ['staff', 3, S, 0, 0xb84018, 'flame', 'Ninth and Last', 'Eight generations made swords. This one is what they were practising for.', ['power', S, 'critDmg', 'crit'], 'Steel strikes critically 15% more often, and foes below a third of their health take 15% more damage.', s => { sharp(s, S, .15); plus(s, 'lastK', .15); }, 'volgrim'],
  /* ---- the Vaults of the Long Night ---- */
  w_warden: ['cloak', 2, null, 4, 0x3a5a86, 'shield', "Lockwarden's Greatcoat", 'Forty pockets. Every one of them locked.', ['armor', 'hp', 'crit'], 'You take 9% less damage from every blow.', s => { s.taken *= .91; }, 'isolde'],
  w_keyring: ['ring', 3, null, 4, 0x7a8aa8, 'key', 'The Ring With Every Key', 'One of them is for you.', ['crit', 'critDmg', 'power', 'cast'], 'Your Q, E and R return 14% sooner.', s => { s.artCd *= .86; }, 'isolde'],
  w_choirbell: ['staff', 3, I, 0, 0x7fb0dc, 'bell', 'Censer of the Forty Voices', 'It smokes without a coal. It hums without a throat.', ['power', I, 'cast', 'hp'], 'Freezes last 30% longer, and signature spells return 12% sooner.', s => { s.freeze += .3; s.sigCd *= .88; }, 'choir'],
  w_hymnal: ['amulet', 2, I, 2, 0x5a86b8, 'moon', 'The Second Verse', 'Nobody who learnt it has taught it.', [I, 'cast', 'power'], 'Signature spells return 12% sooner.', s => { s.sigCd *= .88; }, 'choir'],
  w_jarlaxe: ['staff', 3, S, 0, 0x5a9ac0, 'flake', "The Jarl's Good Morning", 'He kept it by the bed for four hundred years.', ['power', S, I, 'critDmg'], 'Frozen foes take 25% more damage, and steel reaches 12% wider.', s => { s.frozenDmg += .25; area(s, S, .12); }, 'hrodvar'],
  w_barrowhelm: ['hat', 2, null, 4, 0x4a6e88, 'fang', 'Barrowhelm', 'There is still some barrow in it.', ['hp', 'armor', 'power'], 'Every defeated foe gives back 3 health.', s => { s.killHeal += 3; }, 'hrodvar'],
  w_nightscythe: ['staff', 3, I, 4, 0x3a4ac0, 'moon', 'What the Night Leans On', 'She left it by the door when they let her in. They kept it.', ['power', I, 'crit', 'critDmg'], 'Frozen foes take 20% more damage, and shattering one deals 20 damage around it.', s => { s.frozenDmg += .2; s.splinter += 20; }, 'nerezza'],
  w_candle: ['amulet', 3, null, 0, 0xc89a4a, 'flame', 'The Candle She Could Not Put Out', 'It is a very small light. It has been a very long night.', ['hp', 'power', 'crit', 'armor'], 'You take 8% less damage, and every defeated foe gives back 4 health.', s => { s.taken *= .92; s.killHeal += 4; }, 'nerezza'],
  w_longdark: ['cloak', 3, null, 3, 0x1e2a5c, 'star', 'A Yard and a Half of Night', 'Cut from the middle, where nobody would miss it.', ['armor', 'hp', 'critDmg', 'cast'], 'Shields hold 30% more, and strikes after a dash deal 25% more damage.', s => { plus(s, 'shieldK', .3); s.dashDmg += .25; }, 'nerezza'],
  /* ---- the Unmoored Hour ---- */
  w_mainspring: ['staff', 2, A, 3, 0xb8862c, 'hour', "Winder's Crank", 'Forty turns every evening. She lost count once, and look.', ['power', A, 'cast'], 'Your Q, E and R return 12% sooner.', s => { s.artCd *= .88; }, 'ansa'],
  w_gearring: ['ring', 3, null, 3, 0xc0902c, 'hour', 'The Thirteenth Tooth', 'The clock ran perfectly well without it. That was the trouble.', ['cast', 'crit', 'power', 'critDmg'], 'Signature spells return 15% sooner.', s => { s.sigCd *= .85; }, 'ansa'],
  w_tomorrow: ['staff', 3, S, 0, 0x8a6ad0, 'bolt', "Tomorrow's Edge", 'The nicks in it are from fights you have not had.', ['power', S, 'crit', 'cast'], 'Q, E and R return 16% sooner, and strikes after a dash deal 25% more damage.', s => { s.artCd *= .84; s.dashDmg += .25; }, 'hal'],
  w_seconds: ['boots', 2, null, 4, 0x6a58a0, 'hour', 'Boots of the Stolen Second', 'You will not remember putting them on.', ['move', 'cast', 'crit'], 'Your dash returns 20% sooner.', s => { s.dashCd *= .8; }, 'hal'],
  w_quill: ['amulet', 3, A, 3, 0xd8b45a, 'feather', 'The Quill She Drew It With', 'It is waiting for the rest of the sentence.', [A, 'power', 'crit', 'critDmg'], 'Arcane blasts and wells grow 18% wider, and foes with nearly all their health take 15% more damage.', s => { area(s, A, .18); plus(s, 'fresh', .15); }, 'oriel'],
  w_halfhalo: ['hat', 2, null, 3, 0xd0a04a, 'star', 'Half a Halo', 'The other half would have made it unbearable.', ['hp', 'crit', 'power'], 'Bosses and elites take 10% more damage.', s => plus(s, 'great', .1), 'oriel'],
  w_astrolabe: ['ring', 3, A, 4, 0x9a6ae0, 'star', 'Ring of the Unput Hour', 'Turn it, and it is a little earlier for everyone but you.', ['crit', A, 'power', 'cast'], 'Your signature and your Q, E and R return 11% sooner.', s => { s.sigCd *= .89; s.artCd *= .89; }, 'vesperin'],
  w_hourglass: ['staff', 3, A, 2, 0x9a5ae0, 'hour', 'The Hour Itself', 'She cut it out of the year with a ruler.', ['power', A, 'cast', 'crit'], 'What draws foes in pulls 25% harder, and arcane strikes critically 14% more often.', s => { s.pull += .25; sharp(s, A, .14); }, 'vesperin'],
  w_thirteenth: ['cloak', 3, null, 1, 0x4a3690, 'moon', 'Mantle of Not Quite Midnight', 'It is always about to be over your shoulders.', ['armor', 'hp', 'cast', 'power'], 'Hold one more dash charge.', s => plus(s, 'dashes', 1), 'vesperin']
};
export const CAT = Object.fromEntries(Object.entries(RAW).map(([id, [kind, tier, el, b, dye, sign, name, lore, st, text, up, of]]) => [id, { id, kind, tier, el, b, dye, sign, name, lore, st, text, up, of }]));
const LIST = Object.values(CAT);
/** What may be found: the tier, and if asked the place on the body, the school, and who carried it. */
export const find = (tier, kind, ok = () => true, of) => LIST.filter(c => c.tier === tier && (!kind || c.kind === kind) && ok(c.el) && (c.of ? !of || c.of === of : !of));
/** A small sign laid over the drawing, so that no two pieces look the same in the bag: 24 wide, its middle at 0 0. */
const G = 'fill="url(#tA)" stroke="#170b06" stroke-width="1" stroke-linejoin="round"', J = 'fill="url(#gA)" stroke="#170b06" stroke-width=".9" stroke-linejoin="round"';
const ray = (n, a, b) => [...Array(n * 2)].map((_, i) => { const w = i / n * Math.PI - Math.PI / 2, r = i % 2 ? b : a; return `${(Math.cos(w) * r).toFixed(1)} ${(Math.sin(w) * r).toFixed(1)}`; }).join('L');
export const SIGN = {
  flame: `<path ${J} d="M0 8C-7 7-7 0-3-4-3-1-1-1-1-3-2-6 0-9 3-10 2-6 7-3 6 2 6 6 3 8 0 8Z"/><path fill="#fff6d0" d="M0 7c-3 0-3-4 0-6 0 2 3 3 0 6Z"/>`, flake: `<path ${J} d="M${ray(6, 9, 3)}Z"/><circle r="1.800" fill="#fff"/>`, bolt: `<path ${J} d="M3-10-6 1h4l-3 9L6-2H1Z"/>`, star: `<path ${J} d="M${ray(4, 10, 2.8)}Z"/><circle r="1.600" fill="#fff"/>`,
  moon: `<path ${G} d="M3-9A9 9 0 1 0 8 4 7 7 0 0 1 3-9Z"/><circle ${J} cx="4" cy="-2" r="2.200"/>`, eye: `<path ${G} d="M-10 0Q0-9 10 0 0 9-10 0Z"/><circle ${J} r="3.600"/><path fill="#170b06" d="M0-3 1.200 0 0 3-1.200 0Z"/>`, fang: `<path fill="#f1e8d2" stroke="#170b06" stroke-width="1" d="M-6-8Q5-8 6 9-5 4-6-8Z"/><path ${G} d="M-9-9H-1L-3-5h-5Z"/>`, leaf: `<path ${J} d="M-7 7C-9-4 0-9 8-8 8 1 2 8-7 7Z"/><path fill="none" stroke="#170b06" stroke-width=".9" d="M-7 7 5-5"/>`,
  feather: `<path ${J} d="M-8 9C-7-2 0-9 9-10 7 0 2 5-5 6Z"/><path fill="none" stroke="#170b06" stroke-width=".9" d="M-8 9 6-7M-2 3l4 0M1 0l4-1"/>`, shield: `<path ${G} d="M-8-8Q0-5 8-8 9 4 0 10-9 4-8-8Z"/><path ${J} d="M0-4 4 0 0 6-4 0Z"/>`, coin: `<circle ${G} r="8"/><circle r="5.500" fill="none" stroke="#170b06" stroke-width=".8"/><path ${J} d="M${ray(4, 4.6, 2)}Z"/>`, ring: `<circle r="6.500" fill="none" stroke="#170b06" stroke-width="5"/><circle r="6.500" fill="none" stroke="url(#tA)" stroke-width="3.200"/>`,
  drop: `<path ${J} d="M0-10C5-3 7 0 7 3A7 7 0 0 1-7 3C-7 0-5-3 0-10Z"/><path fill="#fff" opacity=".8" d="M-4 3c0-2 1-3 2-5 0 3 0 5 1 7-2 0-3-1-3-2Z"/>`, stitch: '<path fill="none" stroke="#170b06" stroke-width="3.400" stroke-linecap="round" d="M-8-6 8 6M-6 3-1-5M-1 6 4-2M4 8 8 1"/><path fill="none" stroke="url(#tA)" stroke-width="1.700" stroke-linecap="round" d="M-8-6 8 6M-6 3-1-5M-1 6 4-2M4 8 8 1"/>', key: `<path ${G} d="M-9-3a5 5 0 1 1 9 3H9v5H6V3H4v3H1V3h-1a5 5 0 0 1-9-6Zm3-1a2 2 0 1 0 4 0 2 2 0 0 0-4 0Z"/>`,
  hammer: `<path fill="#6a4426" stroke="#170b06" stroke-width="1" d="M-2-2h4V10h-4Z"/><path ${G} d="M-9-9H7l3 3-3 4H-9Z"/>`, bell: `<path ${G} d="M-1-10h2v2C6-7 6 0 8 5H-8C-6 0-6-7-1-8Z"/><circle ${J} cy="7" r="2.600"/>`, hour: `<path ${G} d="M-7-10H7v3H-7ZM-7 7H7v3H-7Z"/><path ${J} d="M-5-7H5C5-2 1-2 1 0 1 2 5 2 5 7H-5C-5 2-1 2-1 0-1-2-5-2-5-7Z"/>` };
/** Where the sign sits on each kind of thing. */
const SEAT = { staff: [13, 13, .74], hat: [24, 40, .62], cloak: [24, 27, .78], boots: [37, 38, .66], amulet: [36, 13, .6], ring: [37, 38, .62] };
export const signOf = it => { const c = CAT[it?.uniq]; if (!c) return ''; const [x, y, s] = SEAT[c.kind]; return `<g transform="translate(${x} ${y}) scale(${s})">${SIGN[c.sign] || ''}</g>`; };
