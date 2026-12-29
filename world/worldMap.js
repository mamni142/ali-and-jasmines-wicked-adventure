// The lie of the land: where one can walk, where the roads run, which country one is standing in. Plain numbers, no graphics.
import { rng, noise3, smooth, clamp, lerp } from '../engine/util.js';
import { realmWalk, realmAt } from './realms.js';
import { EDGE, net, peakWalk, peakAt, groundAt, stageAt } from './peak.js';
export const SIZE = 420, HALF = SIZE / 2;
// The land was drawn at 220 m and then pulled apart: [x, z, r, how far it moves]. Within r of an anchor everything travels together, so whatever was composed there stays composed; between them the country stretches.
const PULL = .5, ANCHORS = [[0, 0, 31, 0], [0, 57, 21], [-27.5, 47, 8], [-72, -3, 10], [-22, -74, 11], [33, -76, 11], [75.5, 1, 10], [-53, -15, 6.5], [34, -14, 6.5], [9, -68, 7], [-75, 27, 8], [-53, -74, 11], [59, -72, 11], [80, 36, 9], [.5, 38.5, 5.5], [-42, -10, 4.5], [42, -6, 5]];
/** Where a point of the old, small land lies now. Every coordinate written down in old metres goes through here exactly once. */
export function place(x, z) { let w = 1 / 1600, X = x * PULL * w, Z = z * PULL * w; for (const [a, b, r, k = PULL] of ANCHORS) { const d = Math.hypot(x - a, z - b) - r; if (d <= 1e-6) return [x + a * k, z + b * k]; const q = 1 / (d * d); w += q; X += a * k * q; Z += b * k * q; } return [x + X / w, z + Z / w]; }
const settle = (o, x, z) => { [o.x, o.z] = place(x, z); return o; }, moved = L => L.map(([x, z, ...q]) => [...place(x, z), ...q]);
export const TOWN = settle({ r: 18.5 }, 0, 57);
/** The Royal Vault looks down over the square from its north-eastern corner. */
export const BANK = { x: TOWN.x + 15.5, z: TOWN.z - 21.5, yaw: -.35 };
export const HEARTS = [ // the seat of each country's old power
  { id: 'autumn', x: -75, z: 27, r: 11.5, name: 'Grimbark, the Scorched Elder', hint: 'Roots as thick as houses, still warm. Something under them is breathing.', c: 0xff7a2a },
  { id: 'frost', x: -53, z: -74, r: 11.5, name: 'The Frostbound Monarch', hint: 'A throne of blue ice. The crown on it turns its head when you do.', c: 0x6fd0ff },
  { id: 'storm', x: 59, z: -72, r: 11.5, name: 'Vaelen, Storm-Caller', hint: 'The stones hum. Every hair on your arms stands up.', c: 0x62a8ff },
  { id: 'astral', x: 80, z: 36, r: 11.5, name: 'Malakor, Astral Architect', hint: 'The seal is a map of stars that are not in your sky.', c: 0xb46cff }].map(h => settle(h, h.x, h.z)).concat([ // the two that were never sealed in: far down the southern road, already in today's metres
  { id: 'tide', x: -128, z: 136, r: 11.5, name: 'Morwenna, the Drowned Bell', hint: 'A bell under black water. It rings when you hold your breath.', c: 0x3fd8c8 },
  { id: 'gild', x: 130, z: 138, r: 11.5, name: 'Ser Aldric, the Hollow Lantern', hint: 'Empty armour, polished every night by someone. The lantern is still lit.', c: 0xffc24a }]);
/** The six, and the one above them all: he has no country and no castle, only a summit. Kept apart, so that nothing that belongs to a country is laid out for him. */
export const POWERS = [...HEARTS, { id: 'peak', x: -14, z: -447, r: 11.5, name: 'Korgath, the Titanic Frost-Behemoth', hint: 'The ice under your feet has a pulse.', c: 0x4fb4ff }];
export const REGIONS = {
  peak1: ['Mount Frostspire', 'The Glacial Foothills. A ship lies here, two hundred leagues from any sea.'], peak2: ['The Sapphire Chasm', 'The bridges hold. They have always held. Do not look down.'], peak3: ['The Aurora Stairway', 'Who cut these steps, and for feet of what size?'], peak4: ['The Crown of Zero', 'Above the storm. Below the stars. Someone has been waiting.'],
  terraces: ['The Cinderstep Terraces', 'The mountain cooled in six-sided thoughts. Mind the one that did not.'], crags: ['The Skychain Crags', 'Somebody chained the hills down. The hills have been pulling ever since.'], canopy: ['The Crownwood', 'The tree is older than the word for tree. It allows visitors.'], starstair: ['The Star Stair', 'Water runs up it. So, in the end, does everyone.'],
  foundry: ['The Drowned Foundry', 'They dug down for iron until something down there began to dig up.'], vaults: ['The Vaults of the Long Night', 'A king was afraid of dying in the dark. He had the dark taken prisoner.'], hour: ['The Unmoored Hour', 'The clock stopped. The hour did not notice and went on without it.'],
  void: ['The Astral Void', 'Nothing holds this up. It has not noticed yet.'],
  clearing: ['The Hollow Clearing', 'The old shrine still answers to a touch.'], town: ['Askhögen Haven', 'Warm windows. Nothing hunts here.'],
  autumn: ['Whispering Autumn Woods', 'The leaves fall, but the trees never empty.'], frost: ['Frostveil Hollow', 'Snow keeps every secret but footprints.'],
  storm: ['Stormcrag Highlands', 'The wind has worn the names off the stones.'], astral: ['Sunken Astral Ruins', 'They built upward until the ground forgot them.'], road: ['The Old Road', ''], tide: ['The Drowned Mere', 'The water remembers a village. It hums the names.'], gild: ['The Gilded March', 'An army kept its lanterns burning long after it forgot the war.'],
  hold_autumn: ['Emberwatch Keep', 'The banners are singed. The guards are not gone.'], hold_frost: ['Rimehold Citadel', 'Every step rings. Something upstairs is counting them.'], hold_storm: ['Thunderspire Keep', 'The lightning always strikes here first.'], hold_astral: ['Starfall Citadel', 'The halls remember guests who have not arrived yet.'] };
/** Small places worth the walk: a glade at the end or the bend of a footpath. `way` starts on a road (or in open country) and ends at the glade's rim. `floor`: how far old paving reaches; `chest`: where a reward fits. What stands there is set out in sights.js. */
export const SIGHTS = [
  { id: 'burner', name: 'The Charcoal Burner\'s Camp', land: 'autumn', x: -61, z: 39, r: 8, chest: [-3.6, 1.2], way: [[-76, 45], [-69, 43], [-64, 41.5]] },
  { id: 'wayshrine', name: 'The Lantern Shrine', land: 'autumn', x: -34, z: 27, r: 8.5, floor: 3.6, chest: [1.5, -5.2], way: [[-55.5, 42.5], [-47, 37.5], [-40, 34], [-34, 33.4], [-26, 37], [-15, 42.5], [0, 46]] },
  { id: 'rootgate', name: 'The Root Gate', land: 'autumn', x: -132, z: 14, r: 8.5, chest: [-1.9, -4.9], way: [[-105, 12], [-115, 15.5], [-123, 13], [-128, 14.5]] },
  { id: 'ford', name: 'The Frozen Ford', land: 'frost', x: -106, z: -50, r: 9, chest: [5.6, 0.6], way: [[-69.5, -28], [-80, -34], [-91, -34.5], [-101, -36], [-106, -44], [-106, -56], [-103, -64], [-94, -70]] },
  { id: 'icecamp', name: 'The Camp That Never Woke', land: 'frost', x: -119, z: -92, r: 8.5, chest: [0.9, -2.6], way: [[-90, -82], [-101, -84], [-109, -90], [-115, -91]] },
  { id: 'gemgrove', name: 'The Singing Grove', land: 'frost', x: -60, z: -137, r: 9, chest: [0.2, -1.6], way: [[-54, -97], [-56, -107], [-55, -118], [-59, -127], [-60, -132]] },
  { id: 'ring', name: 'The Nine Sisters', land: 'frost', x: -18, z: -62, r: 9.5, floor: 4.4, chest: [0.1, -3.6], way: [[-42, -62], [-33, -58], [-25, -60.5], [-21, -62]] },
  { id: 'dome', name: 'The Blind Observatory', land: 'old', x: 4, z: -65, r: 10, floor: 5.6, chest: [-0.2, -4], way: [[-14, -64], [-8, -60], [-1, -56.5], [8, -56.5], [15, -63], [20, -73], [25, -89]] },
  { id: 'toll', name: 'The Unpaid Toll House', land: 'old', x: -9, z: -104.5, r: 8, floor: 2.6, chest: [-1, -2.8], way: [[-11, -95], [-10, -98], [-9.6, -100.5]] },
  { id: 'rods', name: 'The Struck Circle', land: 'storm', x: 119, z: -84, r: 9, chest: [1.6, -1.6], way: [[95, -74], [104, -80], [111, -80], [115, -83]] },
  { id: 'aerie', name: 'The Wind-Reader\'s Seat', land: 'storm', x: 71, z: -139, r: 9, floor: 4, chest: [-0.1, -1.3], way: [[71, -97], [69.5, -108], [70, -119], [73, -128], [71.5, -134]] },
  { id: 'caravan', name: 'The Caravan That Turned Back', land: 'storm', x: 105.4, z: -39, r: 8.5, chest: [0.7, -6], way: [[90, -58], [98, -51], [101, -43.5], [97.5, -34], [90, -24], [82, -9], [76, 3]] },
  { id: 'starpool', name: 'The Fallen Constellation', land: 'astral', x: 140, z: 25, r: 9, floor: 4.4, chest: [1.3, -3.6], way: [[111, 13], [121, 18], [129, 18], [136, 23]] },
  { id: 'arches', name: 'The Colonnade of Hours', land: 'astral', x: 40, z: 33.5, r: 9, floor: 5.2, chest: [0, -5], way: [[60, 12], [50, 17], [43, 25], [37, 27.5], [29, 34], [17, 42], [0, 46]] },
  { id: 'lens', name: 'The Broken Lens', land: 'astral', x: 104, z: 87, r: 9, floor: 5, chest: [0.3, -5.2], way: [[80, 63], [88, 71], [96.5, 77], [95.8, 83], [98.4, 88.6]] },
  { id: 'cart', name: 'The Tinker\'s Last Stop', land: 'old', x: -80, z: 92, r: 8, chest: [-3.4, 0.9], way: [[-52, 71], [-60, 80], [-69, 86], [-73.5, 93], [-76, 94.6]] },
  { id: 'orchard', name: 'The Resting Stones', land: 'old', x: 2, z: 127, r: 9, chest: [-0.4, -5], way: [[-19, 91], [-27, 103], [-22, 114], [-17, 124], [-9, 130], [-3, 130.6]] },
  { id: 'whale', name: 'The Whale Under the Snow', land: 'frost', x: -151, z: -125, r: 9.5, chest: [0.2, -1.8], way: [[-119, -95], [-128, -105], [-139, -113], [-145, -119]] },
  { id: 'beacon', name: 'The Last Lighthouse', land: 'frost', x: -34, z: -172, r: 9.5, floor: 5.6, chest: [5.6, .5], way: [[-60, -140], [-54, -151], [-45, -160], [-38, -167]] },
  { id: 'choir', name: 'The Sunken Choir', land: 'storm', x: 20, z: -170, r: 9.5, floor: 5.4, chest: [0, -5.4], way: [[69, -142], [55, -151], [42, -157], [31, -161], [20, -161.5], [8, -165], [-6, -171], [-22, -174], [-34, -170]] },
  { id: 'kites', name: 'The Kite Field', land: 'storm', x: 153, z: -122, r: 9.5, chest: [-2.8, -3.4], way: [[121, -87], [131, -98], [140, -108], [147, -115]] },
  { id: 'stair', name: 'The Unfinished Stair', land: 'astral', x: 177, z: -29, r: 9.5, floor: 5.4, chest: [0.2, -4.8], way: [[107, -38], [124, -36], [142, -34], [158, -30], [170, -29]] },
  { id: 'starfield', name: 'The Star Gleaners\' Rest', land: 'astral', x: 174, z: 63, r: 9.5, floor: 4.4, chest: [-3.4, -2.8], way: [[142, 28], [152, 40], [161, 50], [168, 58]] },
  { id: 'emberorchard', name: 'The Ember Orchard', land: 'autumn', x: -172, z: 36, r: 9.5, chest: [0.4, -4.2], way: [[-134, 15], [-147, 22], [-157, 27], [-165, 32]] },
  { id: 'westwatch', name: 'The Watch That Stayed', land: 'old', x: -169, z: -35, r: 9, floor: 4, chest: [-1.2, -3.8], way: [[-108, -51], [-126, -47], [-142, -41], [-156, -37], [-163, -35.5]] },
  { id: 'ferry', name: 'The Reed Ferry', land: 'tide', x: -57, z: 169, r: 9.5, chest: [3.2, -2.4], way: [[-1, 128], [-20, 139], [-35, 150], [-47, 160], [-52, 165]] },
  { id: 'muster', name: 'The Muster Ground', land: 'gild', x: 65, z: 167, r: 9.5, floor: 5.4, chest: [0, -4.6], way: [[5, 129], [23, 139], [37, 149], [51, 159], [59, 164]] }];
SIGHTS.push({ id: 'spiregate', name: 'The Frostspire Gate', land: 'frost', x: -40, z: -199, r: 8, chest: [5.2, -1.4], way: [[-35, -179], [-37, -185], [-39, -191]] },
  { id: 'ruin', name: 'The Mossen Threshold', land: 'old', x: 50, z: 118, r: 9, floor: 3.4, chest: [2.6, 1.2], way: [[25, 83.7], [32, 93], [38, 102], [43, 109], [48, 113]] },
  { id: 'rainbridge', name: 'The Rainward Bridge', land: 'tide', x: -82, z: 138, r: 9.5, chest: [8, 1.4], way: [[-85.3, 165.7], [-94, 158], [-98, 148], [-95, 140], [-90, 138]] },
  { id: 'basin', name: 'The Cracked Basin', land: 'gild', x: 146, z: 94, r: 9.5, chest: [-2.4, -5.6], way: [[116, 112], [123, 106], [131, 101], [139, 97]] },
  { id: 'bruised', name: 'The Bruised Wood', land: 'old', x: -122, z: 86, r: 9.5, chest: [.9, -4], way: [[-101, 113], [-107, 104], [-113, 96], [-117, 91]] },
  { id: 'balcony', name: 'The Balcony Between', land: 'astral', x: 178, z: 20, r: 9.5, floor: 6, chest: [-6.2, 1.8], way: [[142, 27], [151, 27], [160, 25], [168, 23], [174, 22]] });
/** Doors to the steep worlds, and to three that go down. */
SIGHTS.push({ id: 'cindergate', name: "The Cinder Gate", land: 'autumn', x: -83, z: 61, r: 9, chest: [5.6, 1.6], way: [[-76, 45], [-82.1, 55.2], [-83, 67]] },
  { id: 'crowngate', name: "The Crown Gate", land: 'old', x: -44, z: 115, r: 9, chest: [5.6, 1.6], way: [[-25.4, 106.5], [-35.8, 112.3], [-44, 121]] },
  { id: 'chaingate', name: "The Chain Gate", land: 'storm', x: 109, z: -128, r: 9, chest: [5.6, 1.6], way: [[88.5, -108], [94.4, -114.1], [101.2, -118.8], [109, -122]] },
  { id: 'stargate', name: "The Star Gate", land: 'astral', x: 61, z: 76, r: 9, chest: [5.6, 1.6], way: [[52.9, 63], [55.3, 73.2], [61, 82]] },
  { id: 'forgegate', name: "The Drowned Foundry", land: 'autumn', x: -161, z: 73, r: 13, chest: [9, 1.6], way: [[-165, 32], [-163.8, 41.4], [-160.7, 50.6], [-160.3, 60], [-161.9, 69.6], [-161, 82]] },
  { id: 'vaultgate', name: "The Vaults of the Long Night", land: 'frost', x: -110, z: -146, r: 13, chest: [9, 1.6], way: [[-133.3, -109.8], [-129.8, -116.7], [-126.1, -123.5], [-119.7, -128.2], [-113.6, -133.2], [-110, -138]] },
  { id: 'sanctgate', name: "The Unmoored Hour", land: 'astral', x: 169, z: -77, r: 13, chest: [9, 1.6], way: [[136.3, -102.7], [142.4, -95.9], [147.4, -88], [154.5, -82.2], [162.7, -77.6], [169, -68]] });
/** Far east of the last hill, where the map has nothing to say: an isle, a bridge and a landing. */
export const VOID = { x: 360, z: 0 }; const voidAt = (x, z) => { const X = x - VOID.x, Z = z - VOID.z; return Math.min(Math.hypot(X, Z) - 12.7, Math.hypot(X, Z - 23) - 4.7, Math.max(Math.abs(X) - 1.35, Math.abs(Z - 15.6) - 5)); };
/** Castles, the inn on the west road, and three towers of learning. */
export const KEEPS = [{ id: 'autumn', x: -72, z: -12, yaw: .12 }, { id: 'frost', x: -22, z: -84, yaw: -.08 }, { id: 'storm', x: 33, z: -86, yaw: .06 }, { id: 'astral', x: 76, z: -8, yaw: -.14 }].map(k => settle(k, k.x, k.z));
export const INN = settle({ yaw: -.1 }, -27.5, 45), WATCHES = [{ id: 'autumn', x: -53, z: -17, yaw: .2 }, { id: 'storm', x: 34, z: -16, yaw: .1 }, { id: 'frost', x: 9, z: -71, yaw: -.1 }].map(w => settle(w, w.x, w.z));
const near = (x, z, m) => KEEPS.some(k => Math.hypot(x - k.x, z - k.z - 3) < 15 + m) || Math.hypot(x - INN.x, z - INN.z) < 8 + m || Math.hypot(x - BANK.x, z - BANK.z - 1) < 10 + m || WATCHES.some(w => Math.hypot(x - w.x, z - w.z) < 7 + m);
export const holdAt = (x, z) => { const k = KEEPS.find(k => Math.hypot(x - k.x, z - k.z - 3) < 14); return k && 'hold_' + k.id; };
/** Glades beside the roads where the seven great relics lie (colossi.js), and everything small growth must keep clear of. */
export const LAIRS = Object.entries({ sword: [-87, -90], colossus: [112.5, 28], hand: [-43.8, 45.2], hammer: [91, -67.6], phoenix: [-93, 12.2], wizard: [19.8, 30.8], ring: [53, -92] }).map(([id, [x, z]]) => ({ id, x, z, r: 6.8 }));
export const CLEARINGS = [...SIGHTS, ...LAIRS];
const DISCS = [...LAIRS.map(s => [s.x, s.z, s.r]), ...SIGHTS.map(s => [s.x, s.z, s.r]), ...KEEPS.map(k => [k.x, k.z + 3, 15.5]), [INN.x, INN.z + 1, 8.5], [BANK.x - .5, BANK.z + 1.5, 10.5], ...WATCHES.map(w => [w.x, w.z + 1.5, 7.5]), [TOWN.x, TOWN.z, TOWN.r], [-13, 90.5, 11], [14, 90.5, 11], /* a little room round the wells */ [-4, 67, 4.2], [6, 67, 4.2], [-69, -103, 4.4], [-65, -57, 4.4], [-34.5, -3, 4.4], [-33, -13, 4.4], ...HEARTS.map(h => [h.x, h.z, h.r]),
  ...moved([[-60, 21, 23], [-48, 31, 15], [-69, 8, 14], [-58, 42, 14], [-46, -57, 23], [-63, -49, 16], [-31, -65, 13], [-38, -44, 13], [50, -55, 23], [65, -45, 16], [36, -65, 14], [41, -43, 13], [63, 27, 23], [53, 44, 15], [75, 14, 15], [49, 14, 13], [-42, -8, 11], [42, -4, 11], [2, -61, 12]])];
const WAYS = [
  [[0, 8], [1.5, 13], [-1, 19], [0, 30], [1.5, 39], [0, 57]], [[8, 0], [13, 1.5], [18, -1], [30, 1], [42, -4]], [[-7, -1.700], [-8, -2], [-14, -5], [-20, -4], [-30, -7], [-42, -8]],
  [[-42, -8], [-48, 1], [-55, 9], [-60, 20], [-75, 27]], [[-42, -8], [-45, -20], [-40, -33], [-45, -45], [-46, -58], [-53, -74]], [[42, -4], [47, -17], [42, -31], [48, -44], [51, -56], [59, -72]],
  [[42, -4], [49, 7], [57, 16], [63, 27], [80, 36]], [[0, 57], [-15, 59], [-22.5, 60], [-29, 53], [-42, 45], [-52, 34], [-60, 20]], [[0, 57], [16, 60], [31, 54], [44, 49], [54, 41], [63, 27]], [[-46, -58], [-31, -65], [-14, -59], [2, -62], [19, -58], [36, -65], [51, -56]],
  [[-60, 20], [-69, 12], [-71, 5], [-70.8, -2]], [[-31, -65], [-24.5, -69], [-22.8, -73.5]], [[36, -65], [34.5, -70], [33.6, -76]], [[63, 27], [71, 17], [75.5, 9], [74.6, 2]], [[-29, 53], [-28, 51.5], [-28, 50]]].map(moved).concat([ // the southern loop
  [[-77, 95], [-88, 104], [-101, 113], [-113, 124], [-128, 136]], [[-57, 168], [-76, 169], [-95, 163], [-112, 151], [-128, 136]], [[100, 89], [109, 100], [116, 112], [122, 124], [130, 138]], [[65, 166], [83, 169], [101, 163], [117, 151], [130, 138]]]);
/** A long straight stretch gets a gentle bend, so there is always something round the corner. */
const wind = L => L.flatMap((p, i) => { const q = L[i + 1]; if (!q) return [p]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 13 || Math.hypot(...p) < 28) return [p]; const a = L[i - 1] || p, b = L[i + 2] || q, w = Math.sin(p[0] * .7 + q[1] * 1.3) * Math.min(1.7, l * .06); return [p, [(9 * (p[0] + q[0]) - a[0] - b[0]) / 16 - (q[1] - p[1]) / l * w, (9 * (p[1] + q[1]) - a[1] - b[1]) / 16 + (q[0] - p[0]) / l * w]]; });
export const ROADS = WAYS.map(wind), TRAILS = SIGHTS.map(s => wind(s.way));
// The paved roads are wider than they were drawn: their stored distance starts at the paving's old edge, so everything that asks "how near the road" follows. Footpaths stay narrower than the old road was.
const WIDE = 1.15, FOOT = -.5, broad = r => smooth(26, 40, r), segs = [...ROADS.map(p => [p, 0]), ...TRAILS.map(p => [p, 1])].flatMap(([p, t]) => p.slice(1).map((b, i) => [...p[i], ...b, t]));
const seg = ([a, b, c, d], x, z) => { const ux = c - a, uz = d - b, t = clamp(((x - a) * ux + (z - b) * uz) / (ux * ux + uz * uz)); const X = x - a - ux * t, Z = z - b - uz * t; return Math.sqrt(X * X + Z * Z); };
/** [distance to the nearest road as the painters see it, distance to the edge of what the roads keep open]. */
function lanes(x, z, L, w) { let m = 1e9, e = 1e9; for (const s of L) { const q = seg(s, x, z); if (s[4]) { m = Math.min(m, q - FOOT); e = Math.min(e, q - 4.4); } else { m = Math.min(m, q - WIDE * w); e = Math.min(e, q - 4.6 - 1.9 * w); } } return [Math.max(0, m), e]; }
/** Distance to the nearest road, counted from where its paving is solid. */
export const roadDist = (x, z) => lanes(x, z, segs, broad(Math.hypot(x, z)))[0];
const smin = (a, b, k) => { const h = clamp(.5 + (b - a) / k * .5); return lerp(b, a, h) - k * h * (1 - h); };
const RIM = HALF - 15, N = 488, C = SIZE / (N - 1), sd = new Float32Array(N * N), rd = new Float32Array(N * N), bio = [new Float32Array(N * N), new Float32Array(N * N), new Float32Array(N * N)];
const SEATS = [[[-47, -60, 43], [-62, -50, 29], [-30, -66, 22]], [[52, -58, 43], [66, -46, 29], [36, -66, 22]], [[66, 28, 40], [54, 46, 25], [78, 16, 26]]].map(moved); // each sight lies in the country it belongs to
['frost', 'storm', 'astral'].forEach((c, b) => { for (const s of SIGHTS) if (s.land === c) SEATS[b].push([s.x, s.z, s.r + 7]); });
/* and the open country behind each of them, out to the end of the world */
SEATS[0].push([-142, -128, 62], [-60, -158, 44], [-168, -62, 36]); SEATS[1].push([142, -128, 62], [62, -158, 44], [170, -62, 38]); SEATS[2].push([168, 22, 46], [150, 78, 44]);
/** The heart of the old autumn wood, and how far its colours reach. */
export const [WOODX, WOODZ] = place(-61, 24), WOOD = 45;
export const wooded = (x, z) => Math.min(Math.hypot(x - WOODX, z - WOODZ), ...SIGHTS.map(s => s.land === 'autumn' ? Math.hypot(x - s.x, z - s.z) + 30 : 1e3));
const TL = 16, cells = new Map(), local = (i, j) => { const I = i / TL | 0, J = j / TL | 0, k = J * 64 + I; let L = cells.get(k); if (!L) { const x = (I + .5) * TL * C - HALF, z = (J + .5) * TL * C - HALF, D = segs.map(s => seg(s, x, z)), m = Math.min(...D) + TL * C * 1.5 + 5; cells.set(k, L = segs.filter((s, n) => D[n] < m)); } return L; }; // only the stretches that can be nearest in this square
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = i * C - HALF, z = j * C - HALF, k = j * N + i, r = Math.hypot(x, z), rough = noise3(x * .11, 3, z * .11) * 1.7 + noise3(x * .31, 9, z * .31) * .6, w = broad(r), [q, e] = lanes(x, z, local(i, j), w);
  rd[k] = q; let d = e; for (const [a, b, R] of DISCS) { const far = d + 4 + R, X = x - a, Z = z - b, l = X * X + Z * Z; if (far > 0 && l < far * far) d = smin(d, Math.sqrt(l) - R, 4); } d += rough * smooth(22, 30, r);
  /* open country from the clearing's own ring of hills to the end of the world: whatever still stands in the way is an isle one can walk round */ d = smin(d, Math.max(Math.abs(x) - RIM, z - RIM, -181 - z, 34 - r) + rough * 1.4, 3); sd[k] = Math.min(r - 20.5, d);
  let hall = 1e9; for (const k of KEEPS) hall = Math.min(hall, (x - k.x) ** 2 + (z - k.z) ** 2); hall = Math.sqrt(hall); // under a castle's own floors no country lies: no snow to melt in the hall
  SEATS.forEach((S, b) => { let w = 0; for (const [a, c, R] of S) { const X = x - a, Z = z - c, l = X * X + Z * Z, e = R + 14; if (l < e * e) w = Math.max(w, smooth(R + 6, R - 5, Math.sqrt(l) + rough * 2.6)); } bio[b][k] = w * smooth(7.5, 11, hall); });
}
const at = (f, x, z) => { const u = clamp((x + HALF) / C, 0, N - 1.001), v = clamp((z + HALF) / C, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + N] * (1 - a) + f[k + N + 1] * a) * b; };
/** Groves and crags standing inside the open country, clear of roads, wells and seats. */
const TARNS = moved([[-57, -52, 7.5], [-37.5, -51, 6.4], [-33, -69.5, 6]]);
export const ISLES = []; { const R = rng(733), H2 = HEARTS; for (let n = 0; n < 64000 && ISLES.length < 400; n++) { const x = (R() - .5) * (SIZE - 20), z = (R() - .5) * (SIZE - 20), r = 1.7 + R() * 1.9 + Math.max(0, R() - .72) * 13; if (Math.hypot(x, z) < 40 || at(sd, x, z) > -r - 2.6 || at(rd, x, z) < r + 3.6 || Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.r + 7 || H2.some(h => Math.hypot(x - h.x, z - h.z) < h.r + r - 1) || CLEARINGS.some(s => Math.hypot(x - s.x, z - s.z) < s.r + r) || near(x, z, r) || TARNS.some(t => Math.hypot(x - t[0], z - t[1]) < t[2] + r) || ISLES.some(q => Math.hypot(x - q[0], z - q[1]) < q[2] + r + 4)) continue; ISLES.push([x, z, r]); }
  for (const [a, b, r] of ISLES) { const cell = v => clamp(Math.round((v + HALF) / C), 0, N - 1); for (let j = cell(b - r - 5); j <= cell(b + r + 5); j++) for (let i = cell(a - r - 5); i <= cell(a + r + 5); i++) { const x = i * C - HALF, z = j * C - HALF, d = Math.hypot(x - a, z - b), k = j * N + i; if (d < r + 5) sd[k] = Math.max(sd[k], r - d + noise3(x * .5, 6, z * .5) * .5); } } }
export const isle = (x, z) => ISLES.some(q => (x - q[0]) ** 2 + (z - q[1]) ** 2 < (q[2] + 1.6) ** 2);
/** Signed distance to the edge of the walkable land; negative on it. */
export const walk = (x, z) => x > 600 ? realmWalk(x, z) : x > 290 ? voidAt(x, z) : z > -188 ? at(sd, x, z) : z < EDGE ? peakAt(x, z) : Math.min(at(sd, x, z), peakWalk(x, z)), roadAt = (x, z) => z < EDGE || x > 290 ? 9 : at(rd, x, z);
/** [frost, storm, astral], each 0..1. What is left over is autumn. */
export const biomeAt = (x, z) => x > 290 ? [0, 0, 1] : z < EDGE ? [1, 0, 0] : [at(bio[0], x, z), at(bio[1], x, z), at(bio[2], x, z)];
/** The two lands at the ends of the southern road: how deep in each one stands. They wear the old forest's ground under a light of their own. */
export const outland = (x, z) => ['tide', 'gild'].map((id, i) => { const h = HEARTS[4 + i], s = SIGHTS.find(s => s.land === id); return Math.max(smooth(52, 34, Math.hypot(x - h.x, z - h.z)), smooth(34, 22, Math.hypot(x - s.x, z - s.z))); });
export const plaza = (x, z) => smooth(TOWN.r - 5.5, TOWN.r - 8, Math.hypot(x - TOWN.x, z - TOWN.z) + noise3(x * .4, 1, z * .4));
export const heightAt = (x, z) => { if (x > 290) return 0; if (z < EDGE) return groundAt(x, z); const d = walk(x, z); if (d <= 0) return 0; const [f, s, a] = biomeAt(x, z), k = smooth(1.2, 11, d); return k * (1.3 + noise3(x * .12, 2, z * .12) * 1.6 + noise3(x * .4, 5, z * .4) * .25) * (1 + s * 1.3 + f * .6 - a * .3) + k * .5; };
export function regionAt(x, z) { if (x > 600) return realmAt(x)?.id || 'void'; if (x > 290) return 'void'; if (z < EDGE) return 'peak' + stageAt(x, z); if (Math.hypot(x, z) < 23) return 'clearing'; if (Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.r + 5 || Math.hypot(x - INN.x, z - INN.z) < 9 || Math.hypot(x - BANK.x, z - BANK.z) < 10) return 'town'; const [f, s, a] = biomeAt(x, z); if (f > .5) return 'frost'; if (s > .5) return 'storm'; if (a > .5) return 'astral'; const o = outland(x, z); if (o[0] > .5) return 'tide'; if (o[1] > .5) return 'gild'; return wooded(x, z) < WOOD ? 'autumn' : 'road'; }
/** Keep a body on walkable land: out of the hillside along its slope. */
export function confine(o, r) { for (let n = 0; n < 3; n++) { const d = walk(o.x, o.z) + r + (o.z < EDGE ? .25 : o.x > 600 && o.heroes ? .35 : 0); if (d <= 0) return; /* a brink is given a hand's breadth more */ const e = .7, gx = walk(o.x + e, o.z) - walk(o.x - e, o.z), gz = walk(o.x, o.z + e) - walk(o.x, o.z - e), l = Math.hypot(gx, gz) || 1; o.x -= gx / l * d; o.z -= gz / l * d; if (o.vx !== undefined) { const v = (o.vx * gx + o.vz * gz) / l; if (v > 0) { o.vx -= gx / l * v; o.vz -= gz / l * v; } } } }
/** Solid things sorted into squares, so a step only asks its own neighbourhood. */
export class Grid {
  constructor(cell = 6) { this.c = cell; this.m = new Map(); this.none = []; }
  add(o) { const p = o.r + 2.2; for (let i = Math.floor((o.x - p) / this.c); i <= Math.floor((o.x + p) / this.c); i++) for (let j = Math.floor((o.z - p) / this.c); j <= Math.floor((o.z + p) / this.c); j++) { const k = i * 4096 + j; (this.m.get(k) || this.m.set(k, []).get(k)).push(o); } }
  near(x, z) { return this.m.get(Math.floor(x / this.c) * 4096 + Math.floor(z / this.c)) || this.none; }
}
/** R road, G frost, B storm, A astral: what the ground shader mixes by. */
export function splat() { const S = 976, d = new Uint8Array(S * S * 4); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = (i + .5) / S * SIZE - HALF, z = (j + .5) / S * SIZE - HALF, b = biomeAt(x, z); d.set([Math.max(smooth(2.3, .8, roadAt(x, z)), plaza(x, z)) * 255, b[0] * 255, b[1] * 255, b[2] * 255], (j * S + i) * 4); } return { d, S }; }
