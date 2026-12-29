# Roadmap: Ali and Jasmine's Wicked Adventure
Standing rule from the user: never lower the graphics, break or remove anything that exists. One milestone at a time; the user approves before the next. Zero console errors, 60+ fps after each.

1. **Open world** (done): seamless map, Askhögen Haven with three vendors, four biomes, weather, Health and Mana Wells, minimap with fog of war.
2. **Loot and inventory** (done) `[I]`/`[C]`: five tiers (Common #9ca3af, Uncommon #22c55e, Rare #3b82f6, Epic #a855f7, Legendary #f59e0b with named passives and a golden sky-beam), beams, chimes, drops from foes, chests, breakables and bosses. Paper doll with a live hero (hat/hood, cloak/robe, staff, boots, amulet, 2 rings), stats panel, bag with drag and drop or right-click, comparing tooltips, buying and selling.
3. **Levels and talents** (done) `[K]`/`[T]`: XP bar, golden level-up pillar, full heal, 3 max health and 1 point per level, top level 30. 27 talents on three paths (`combat/talents.js`), hybrids allowed, points can be taken back. Six spells on `[R]`/`[F]` (`combat/arts.js`): Meteor Shower, Chain Overcharge, Glacial Lance Barrage, Ice Aegis, Twin Singularity, Arcane Blink. Dash is Space or Shift. Saved in `wickwood-talents`.
4. **Four bosses** (done; `combat/guardians.js`, `characters/bosses.js`, `world/arenas.js`; test with `qa/boss.js`): Grimbark the Scorched Elder, Vaelen Storm-Caller, The Frostbound Monarch, Malakor Astral Architect. Three phases (100/65/30 %), clear ground telegraphs, arenas that break, burn, freeze; ornate bar with notches; fountain of gold, XP, high-tier gear.

**Polish between 3 and 4** (done): flagship talent spells, talent window with living skies, character window with pedestal and set tracker; the four elemental countries with real bevelled stones (`world/flagstones.js`), faceted crystals, charred trunks, storm veins, loot beams; warnings on the ground that stop at the full width of the beam (`world.reach`); the astral shrine (`world/orrery.js`), whose light on the stones is `shrineLight` in `engine/shaders.js`, not a lamp.

**World and combat pass** (done, before milestone 4): town square with tiered fountain, market and doves; living water; breakables per country; sculpted rocks; combat with crowd physics, wind-ups and elemental combos. Houses one can walk into (`world/buildings.js`, `keeps.js`, `masonry.js`, `furnish.js`): four castles, tavern, watchtowers and cottages with floors, stairs and roofs that open; guards and a captain in each castle, whose fall lights the rune gate before that country's boss seat. Rune gates with round vortex and floating crystals; tower roofs with battlements, woven banners with a crest per country (axis 33+ in `props.js`), deep windows, gargoyles that spout rain in Stormcrag. The gates lead nowhere yet: that is milestone 4.

**Bigger, brighter, smoother** (done): world 330 m across (was 220), roads half again as long and wider, 17 places to find (`world/sights.js`, `SIGHTS` in `world/worldMap.js`; old coordinates pass through `place`), each with a chest; eight new foes, two per country (`characters/wildCreatures.js`); bosses rebuilt (`characters/bossKit.js`, `skyBosses.js`) with a signature attack each; ten more legends, two more sets, 67 item models, rebalanced; coloured light from magic sources (`U.lure`), beams in every country; critically damped camera (`glide`); prop materials carry only the layers they need.

**Flagship pass** (done; 60 fps NOT reached: about 26-37 ms a frame outdoors and 40 ms inside a castle on Intel graphics at 1920x1080): world 420 m, 27 places, two deep bosses more (`characters/deepBosses.js`, `combat/deepMoves.js`), 34 legends (`combat/gifts.js`), a roomier camera that leans out in a fight. Light from the sky of each country (`engine/skylight.js`, `air.js`). Doors on real hinges, the Hollow Stag with guests (`world/guests.js`), bell shrine (`bell.js`), colossal landmarks (`colossi.js`), grass and mushrooms that bend. Boss weapons, chains and faces rebuilt; auras and rises (`combat/aura.js`).
- Warnings on the ground: `engine/telegraph.js`. Three signature attacks for each country's boss: `combat/signatures.js` (what they do) and `engine/arcana.js` (how lava, ice, storms, domes and black holes look).
- Characters: `weld` in `characters/sculpt.js` gives joints two bones; `skinNode` in `rigAnimator.js` bends them. Beard, braid, hat, cape and hem hang on chains.
- An open house is drawn twice: its shape first, then its stone only where it shows (`twice` in `world/props.js`), and only the storey one stands on (`storeys`).
- Never repeat a small ground tile unbroken: two scales and offsets (`world/terrain.js`, `engine/shaders.js`).

**Classes, campaign, dungeons and friends** (done):
- Classes `combat/classes.js`; Warrior and Paladin `characters/knights.js`, `combat/blades.js`. One element per hero; keys Q, E, R, F.
- Balance `combat/math.js`: `HEFT` (weight of a class), `STAND` (life of a boss). A boss lasts about 50-100 s.
- Campaign `combat/campaign.js`; loot `combat/catalogue.js`, `affixes.js`; bank `combat/bank.js`; saving `engine/keep.js`; online `net/`.
- Dungeons and heights are realms far to the east (`world/instance.js`). Mount Frostspire is `world/frostspire.js`.
- Icons and panels are forged in 3D: `ui/emblems.js`, `ui/tokens.js`, `ui/forged.css`.
- `engine/pace.js` never lets more than two pictures wait for the graphics card. Without it they pile up and the game stands still for a third of a second about once a second. Keep it.
- Everything that can be hit must know its height (`fy`), or it cannot be hit on the mountain.
- 60 fps is still not reached on Intel graphics: about 29-36 at 1600x900, evenly paced.

## After 1-4: the five-team pass (order: teams 1 and 2, then 3, 4, 5)
- **Team 1, story**: "The Shattered Astral Seal". From the Haven through four biomes to restore four Elemental Beacons, beat the corrupted bosses, then the Astral Architect. Dialogue cards with portraits, choices and lore; quest log `[J]`/`[L]`; objective tracker; golden compass guidance on the minimap.
- **Team 2, gear**: equipping changes the real 3D staff, crystal, runes, hat/hood, cloak/robe, mantle in the world and on the paper doll. Staffs: Phoenix Ash (floating ember core), Stormcaller Spire (crackling arcs), Glacial Scepter (orbiting shards), Astral Crescent (levitating void ring). Layered item icons. Set tooltips green/grey. Sets, 2-piece / 4-piece:
  - Archmage's Solar Regalia: fireballs leave magma trails / 3 fire spells trigger Combustion Avatar (+40 % cast speed, meteor procs).
  - Stormweaver Vestments: dashing chains lightning / crits summon orbiting Storm Orbs that zap foes.
  - Frostbound Sovereign's Rimeplate: frost spells give a Glacial Ice Barrier / shattering frozen foes causes a Mini Frost Nova.
  - Voidwalker Garments: seekers split in two / every 4th spell opens a Rift Singularity and refunds 30 % mana.
- **Team 3, monsters and bosses**: textures, rim light, locomotion, wind-ups, elemental deaths; no stuck AI, floating feet, stacked spawns or snapping turns. Bosses with multi-joint attacks, sharp telegraphs, camera zoom-out.
- **Team 4, graphics**: harmony across towns, roads, weather, water and the storybook filter; no seams, blur or light pops.
- **Team 5, speed and QA (last)**: pooling, no per-frame garbage, culling, 60-120 fps in boss fights with set procs; full bug sweep, vendors, drag and drop, save/load in localStorage, all transitions.
