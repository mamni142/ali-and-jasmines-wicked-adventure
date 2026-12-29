// Who moves by a baked film of itself: the shape, its movements, how many at once and what glows. The game and its workshop (world/worker.js) read the same list.
import { buildCapling, CAPLING, buildAcolyte, ACOLYTE, buildMossback, MOSSBACK, buildToad, TOAD } from './creatures.js';
import * as Wild from './wildCreatures.js';
import * as Lords from './countryCreatures.js';
import { bakeFilm } from './rigAnimator.js';
import { flesh } from './flesh.js';
export const FOES = { capling: [buildCapling, CAPLING], acolyte: [buildAcolyte, ACOLYTE], mossback: [buildMossback, MOSSBACK], toad: [buildToad, TOAD], bits: [Wild.buildTokens, Wild.TOKENS] };
for (const k of ['emberhound', 'scarecrow', 'rimefox', 'drifter', 'galecrow', 'stonecoil', 'starling', 'scribe']) FOES[k] = [Wild['build' + k[0].toUpperCase() + k.slice(1)], Wild[k.toUpperCase()]];
export const LORDS = ['cindergolem', 'flameweaver', 'direwolf', 'rimewraith', 'yeti', 'automaton', 'harpy', 'voidwatcher', 'chronoknight'];
for (const k of LORDS) FOES[k] = [Lords['build' + k[0].toUpperCase() + k.slice(1)], Lords[k.toUpperCase()]];
Lords.DUELLISTS.forEach((k, i) => { FOES[k] = [() => Lords.buildRival(i), Lords.RIVAL_CLIPS]; });
for (const k in FOES) { const build = FOES[k][0]; FOES[k][0] = () => flesh(build(), k); }
export function defineFoes(kit) { for (const k in FOES) kit.source('film:' + k, () => ({ film: bakeFilm(FOES[k][0](), FOES[k][1]) })); }
