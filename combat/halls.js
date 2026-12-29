// Everyone who holds a hall of their own: the old powers under the sky, and after them the masters of the deep places. A deep master borrows floor, light and element from the power it is `like` (that is its id); its `key` is its own.
import { POWERS } from '../world/worldMap.js';
import { REALMS, out } from '../world/realms.js';
export const HALLS = [...POWERS];
REALMS.forEach((D, n) => D.bosses?.forEach((b, k) => { const s = D.discs[b.at], o = out(n, s); HALLS.push({ id: b.like, key: b.key, x: o.x, z: o.z, r: 13.8, c: b.c, name: b.name, hint: b.lore, deep: D, k, last: !!b.last, b }); }));
export const hallOf = key => HALLS.findIndex(h => (h.key || h.id) === key);
