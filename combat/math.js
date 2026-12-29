// Every number that decides how strong anything is, in one place and without chance except where a die is asked for: levels, blows, armour, foes, countries, two against one, and what falls.
import { clamp } from '../engine/util.js';
import { regionAt } from '../world/worldMap.js';

export const TOP = 30;
/* ---------- levels ---------- */
/** What it takes to leave level l. */
export const need = l => Math.round(100 * l ** 1.65);
/** What every level is worth on its own, before anything is worn. */
export const LIFE = .12, MIGHT = .06, lifeAt = l => Math.round(100 * LIFE) * (l - 1), mightAt = l => 1 + MIGHT * (l - 1), vitalAt = l => 1 + LIFE * (l - 1);
/** A stronger foe teaches more, 15% a level and at most 60%; one far below teaches less and less, but never nothing. */
export const lesson = (foe, own) => { const d = foe - own; return d > 0 ? Math.min(1.6, 1 + d * .15) : d < -4 ? Math.max(.1, 1 + (d + 4) * .15) : 1; };
/* ---------- countries ---------- */
/** From where to where each country is meant to be walked. */
export const LANDS = { clearing: [1, 4], town: [1, 4], road: [1, 5], wood: [1, 5], autumn: [5, 9], frost: [8, 12], storm: [10, 14], tide: [13, 17], astral: [15, 19], gild: [17, 21], terraces: [6, 10], crags: [11, 15], canopy: [4, 9], starstair: [16, 20], foundry: [10, 13], vaults: [16, 19], hour: [22, 25], void: [18, 22], peak1: [20, 22], peak2: [21, 23], peak3: [22, 24], peak4: [24, 26], peak: [24, 26] };
/** The guardian of each country stands a little above its people. */
export const LORDS = { autumn: 8, frost: 11, storm: 13, tide: 16, astral: 18, gild: 20, peak: 25, orrun: 11, quench: 12, skarn: 12, volgrim: 14, isolde: 17, choir: 18, hrodvar: 18, nerezza: 20, ansa: 23, hal: 24, oriel: 24, vesperin: 26 };
let heroic = 0; export const setHeroic = h => { heroic = h ? 5 : 0; }; export const isHeroic = () => heroic > 0;
/** Old roads never fall asleep: whoever has outgrown a country finds it at 85% of their own level. */
export const landLevel = (id, own) => id === 'void' ? Math.max(8, own + 1) : Math.min(TOP + 5, Math.max((LANDS[id] || LANDS.road)[0], Math.floor(own * .85)) + heroic), levelAt = (x, z, own) => landLevel(regionAt(x, z), own), lordLevel = (id, own) => Math.min(TOP + 5, Math.max(LORDS[id] || 6, Math.floor(own * .85) + 1) + heroic);
/* ---------- foes ---------- */
export const foeLife = l => 1 + .16 * (l - 1) + .008 * (l - 1) ** 2, foeHurt = l => 1 + .22 * (l - 1) + .004 * (l - 1) ** 2;
/** Two against one: more life than one can take, less than two can. */
export const DUO = { life: 1.65, hurt: 1.15 };
/* ---------- blows ---------- */
/** Who fights within arm's reach gets fewer blows in, so each of them weighs more; fire burns on by itself and needs less. */
export const HEFT = { fire: .82, steel: 1.3, holy: 1.3 };
/** How long a guardian stands beside anything else of its level. */
export const STAND = 2.1;
export const CRIT_CAP = .65, HASTE_FLOOR = .5, COMBO = 1.75;
/** What is over the cap is not lost: half of it goes into how hard a critical hit lands. */
export const crits = (chance, dmg) => ({ chance: Math.min(CRIT_CAP, chance), dmg: dmg + Math.max(0, chance - CRIT_CAP) * .5 });
/** Four buckets and a little weather: the plain blow, everything that makes it stronger added up, a critical hit, a reaction. */
export const blow = (base, more, crit = 1, combo = 1, dice = 1) => base * (1 + Math.max(-.8, more)) * crit * combo * dice;
/** The part of a blow that armour takes. It climbs for ever and never arrives. */
export const soak = (armor, lvl) => armor > 0 ? armor / (armor + 50 * Math.max(1, lvl)) : 0;
/** Armour is measured against the level it was made for; every other bonus grows slowly. */
export const GROW = .05, unit = (k, base, lvl) => k === 'armor' ? 9 * (lvl + 1) : base * (1 + Math.min(TOP, lvl) * GROW);

/* ---------- what falls ---------- */
/** Chance of [common, uncommon, rare, epic, legendary]; what is missing to one is no piece at all, only gold. */
export const TABLE = {
  foe: [.24, .055, .005, 0, 0], elite: [0, .62, .38, 0, 0], chest: [0, .62, .38, 0, 0], hoard: [0, .62, .36, .02, 0], urn: [.05, .01, 0, 0, 0], shop: [.45, .4, .15, 0, 0] };
export const LEGEND = .08, LEGEND_HEROIC = .15, EPIC = .18, PITY = .06;
export const draw = (table, r = Math.random()) => { const T = TABLE[table]; for (let i = 0; i < 5; i++) if ((r -= T[i]) < 0) return i; return -1; };
/** What a guardian gives: always a rare piece, sometimes an epic one, more often for every time there was none. Only the last one, on its summit, ever lets go of a legend. */
export const spoils = (id, dry = 0, roll = Math.random) => id === 'peak' ? { sure: 3, extra: roll() < (heroic ? LEGEND_HEROIC : LEGEND) ? 4 : -1, dry } : roll() < Math.min(1, EPIC + PITY * dry) ? { sure: 2, extra: 3, dry: 0 } : { sure: 2, extra: -1, dry: dry + 1 };
/** What a kill is worth in experience. */
const XP = { capling: 8, acolyte: 12, mossback: 26 };
export const bounty = (e, own) => { const l = e.lvl || 1, b = e.brain && e.id ? 200 : e.boss ? 120 : e.K?.rival ? 60 : XP[e.kind] || Math.round(6 + (e.K?.hp || 40) * .09); return Math.max(1, Math.round(b * l * (e.elite ? 2.5 : 1) * lesson(l, own))); };
