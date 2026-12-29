// Every shape the world is furnished with, in one place: the game and its workshop (world/worker.js) must know the very same list.
import { defineLamps } from './lamps.js';
import { defineTown } from './town.js';
import { defineVault } from './vault.js';
import { defineKeeps } from './keeps.js';
import { defineBiomes } from './biomes.js';
import { defineLands } from './lands.js';
import { defineWonders } from './wonders.js';
import { defineColossi } from './colossi.js';
import { defineSights } from './sights.js';
import { defineBeacon } from './beacon.js';
import { defineWares } from './breakables.js';
import { defineFalls } from './icefall.js';
import { definePeak } from './frostspire.js';
import { defineFires } from './fires.js';
import { defineMap } from './landmap.js';
import { defineRoute } from './route.js';
import { defineWayside } from './wayside.js';
import { defineFrontiers } from './frontiers.js';
import { defineFoes } from '../characters/foes.js';
export function defineAll(kit) { defineLamps(kit); defineTown(kit); defineVault(kit); defineKeeps(kit); defineBiomes(kit); defineLands(kit); defineFalls(kit); defineWonders(kit); defineColossi(kit); defineSights(kit); defineFrontiers(kit); defineBeacon(kit); defineWares(kit); defineFoes(kit); definePeak(kit); defineFires(kit); defineMap(kit); defineRoute(kit); defineWayside(kit); }
