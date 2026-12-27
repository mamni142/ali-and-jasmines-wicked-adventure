// The lie of the land: where one can walk, where the roads run, which country one is standing in. Plain numbers, no graphics.
import { rng, noise3, smooth, clamp, lerp } from '../engine/util.js';
export const SIZE = 220, HALF = SIZE / 2;
export const TOWN = { x: 0, z: 57, r: 18.5 };
export const HEARTS = [ // the seat of each country's old power
  { id: 'autumn', x: -75, z: 27, r: 11.5, name: 'Grimbark, the Scorched Elder', hint: 'Roots as thick as houses, still warm. Something under them is breathing.', c: 0xff7a2a },
  { id: 'frost', x: -53, z: -74, r: 11.5, name: 'The Frostbound Monarch', hint: 'A throne of blue ice. The crown on it turns its head when you do.', c: 0x6fd0ff },
  { id: 'storm', x: 59, z: -72, r: 11.5, name: 'Vaelen, Storm-Caller', hint: 'The stones hum. Every hair on your arms stands up.', c: 0x62a8ff },
  { id: 'astral', x: 80, z: 36, r: 11.5, name: 'Malakor, Astral Architect', hint: 'The seal is a map of stars that are not in your sky.', c: 0xb46cff }];
export const REGIONS = {
  clearing: ['The Hollow Clearing', 'The old shrine still answers to a touch.'], town: ['Askhögen Haven', 'Warm windows. Nothing hunts here.'],
  autumn: ['Whispering Autumn Woods', 'The leaves fall, but the trees never empty.'], frost: ['Frostveil Hollow', 'Snow keeps every secret but footprints.'],
  storm: ['Stormcrag Highlands', 'The wind has worn the names off the stones.'], astral: ['Sunken Astral Ruins', 'They built upward until the ground forgot them.'], road: ['The Old Road', ''],
  hold_autumn: ['Emberwatch Keep', 'The banners are singed. The guards are not gone.'], hold_frost: ['Rimehold Citadel', 'Every step rings. Something upstairs is counting them.'], hold_storm: ['Thunderspire Keep', 'The lightning always strikes here first.'], hold_astral: ['Starfall Citadel', 'The halls remember guests who have not arrived yet.'] };
/** Castles, the inn on the west road, and three towers of learning. */
export const KEEPS = [{ id: 'autumn', x: -72, z: -12, yaw: .12 }, { id: 'frost', x: -22, z: -84, yaw: -.08 }, { id: 'storm', x: 33, z: -86, yaw: .06 }, { id: 'astral', x: 76, z: -8, yaw: -.14 }];
export const INN = { x: -27.5, z: 45, yaw: -.1 }, WATCHES = [{ id: 'autumn', x: -53, z: -17, yaw: .2 }, { id: 'storm', x: 34, z: -16, yaw: .1 }, { id: 'frost', x: 9, z: -71, yaw: -.1 }];
const near = (x, z, m) => KEEPS.some(k => Math.hypot(x - k.x, z - k.z - 3) < 15 + m) || Math.hypot(x - INN.x, z - INN.z) < 8 + m || WATCHES.some(w => Math.hypot(x - w.x, z - w.z) < 7 + m);
export const holdAt = (x, z) => { const k = KEEPS.find(k => Math.hypot(x - k.x, z - k.z - 3) < 14); return k && 'hold_' + k.id; };
const DISCS = [...KEEPS.map(k => [k.x, k.z + 3, 15.5]), [INN.x, INN.z + 1, 8.5], ...WATCHES.map(w => [w.x, w.z + 1.5, 7.5]), [TOWN.x, TOWN.z, TOWN.r], [-13, 62, 11], [14, 62, 11],
  [-60, 21, 17], [-48, 31, 11], [-69, 8, 11], [-58, 42, 10], [-46, -57, 17], [-63, -49, 12], [-31, -65, 11], [-38, -44, 9],
  [50, -55, 17], [65, -45, 12], [36, -65, 11], [41, -43, 9], [63, 27, 17], [53, 44, 11], [75, 14, 11], [49, 14, 9], [-42, -8, 9], [42, -4, 9], [2, -61, 9], ...HEARTS.map(h => [h.x, h.z, h.r])];
export const ROADS = [
  [[0, 8], [1.5, 13], [-1, 19], [0, 30], [1.5, 39], [0, 57]], [[8, 0], [13, 1.5], [18, -1], [30, 1], [42, -4]], [[-7, -1.700], [-8, -2], [-14, -5], [-20, -4], [-30, -7], [-42, -8]],
  [[-42, -8], [-48, 1], [-55, 9], [-60, 20], [-75, 27]], [[-42, -8], [-45, -20], [-40, -33], [-45, -45], [-46, -58], [-53, -74]], [[42, -4], [47, -17], [42, -31], [48, -44], [51, -56], [59, -72]],
  [[42, -4], [49, 7], [57, 16], [63, 27], [80, 36]], [[0, 57], [-15, 59], [-29, 53], [-42, 45], [-52, 34], [-60, 20]], [[0, 57], [16, 60], [31, 54], [44, 49], [54, 41], [63, 27]], [[-46, -58], [-31, -65], [-14, -59], [2, -62], [19, -58], [36, -65], [51, -56]],
  [[-60, 20], [-69, 12], [-71, 5], [-70.8, -2]], [[-31, -65], [-24.5, -69], [-22.8, -73.5]], [[36, -65], [34.5, -70], [33.6, -76]], [[63, 27], [71, 17], [75.5, 9], [74.6, 2]], [[-29, 53], [-28, 51.5], [-28, 50]]];
const segs = ROADS.flatMap(p => p.slice(1).map((b, i) => [...p[i], ...b]));
/** Distance to the middle of the nearest road. */
export function roadDist(x, z) { let m = 1e9; for (const [a, b, c, d] of segs) { const ux = c - a, uz = d - b, t = clamp(((x - a) * ux + (z - b) * uz) / (ux * ux + uz * uz)), q = Math.hypot(x - a - ux * t, z - b - uz * t); if (q < m) m = q; } return m; }
const smin = (a, b, k) => { const h = clamp(.5 + (b - a) / k * .5); return lerp(b, a, h) - k * h * (1 - h); };
const N = 256, C = SIZE / (N - 1), sd = new Float32Array(N * N), rd = new Float32Array(N * N), bio = [new Float32Array(N * N), new Float32Array(N * N), new Float32Array(N * N)];
const SEATS = [[[-47, -60, 30], [-62, -50, 20], [-30, -66, 15]], [[52, -58, 30], [66, -46, 20], [36, -66, 15]], [[66, 28, 28], [54, 46, 17], [78, 16, 18]]];
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = i * C - HALF, z = j * C - HALF, k = j * N + i, r = Math.hypot(x, z), rough = noise3(x * .11, 3, z * .11) * 1.7 + noise3(x * .31, 9, z * .31) * .6, q = rd[k] = roadDist(x, z);
  let d = q - 4.6; for (const [a, b, R] of DISCS) d = smin(d, Math.hypot(x - a, z - b) - R, 4); d += rough * smooth(22, 30, r); sd[k] = Math.min(r - 20.5, d);
  SEATS.forEach((S, b) => { let w = 0; for (const [a, c, R] of S) w = Math.max(w, smooth(R + 6, R - 5, Math.hypot(x - a, z - c) + rough * 2.6)); bio[b][k] = w; });
}
const at = (f, x, z) => { const u = clamp((x + HALF) / C, 0, N - 1.001), v = clamp((z + HALF) / C, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + N] * (1 - a) + f[k + N + 1] * a) * b; };
/** Groves and crags standing inside the open country, clear of roads, wells and seats. */
export const ISLES = []; { const R = rng(733), H2 = HEARTS; for (let n = 0; n < 16000 && ISLES.length < 60; n++) { const x = (R() - .5) * 200, z = (R() - .5) * 200, r = 1.7 + R() * 1.7; if (Math.hypot(x, z) < 34 || at(rd, x, z) < r + 3.6 || at(sd, x, z) > -r - 2.6 || Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.r + 7 || H2.some(h => Math.hypot(x - h.x, z - h.z) < h.r + r - 1) || near(x, z, r) || Math.hypot(x + 57, z + 52) < 7.5 + r || Math.hypot(x + 37.5, z + 51) < 6.4 + r || Math.hypot(x + 33, z + 69.5) < 6 + r || ISLES.some(q => Math.hypot(x - q[0], z - q[1]) < q[2] + r + 4)) continue; ISLES.push([x, z, r]); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * C - HALF, z = j * C - HALF, k = j * N + i; for (const [a, b, r] of ISLES) { const d = Math.hypot(x - a, z - b); if (d < r + 5) sd[k] = Math.max(sd[k], r - d + noise3(x * .5, 6, z * .5) * .5); } } }
export const isle = (x, z) => ISLES.some(q => (x - q[0]) ** 2 + (z - q[1]) ** 2 < (q[2] + 1.6) ** 2);
/** Signed distance to the edge of the walkable land; negative on it. */
export const walk = (x, z) => at(sd, x, z), roadAt = (x, z) => at(rd, x, z);
/** [frost, storm, astral], each 0..1. What is left over is autumn. */
export const biomeAt = (x, z) => [at(bio[0], x, z), at(bio[1], x, z), at(bio[2], x, z)];
export const plaza = (x, z) => smooth(TOWN.r - 5.5, TOWN.r - 8, Math.hypot(x - TOWN.x, z - TOWN.z) + noise3(x * .4, 1, z * .4));
export const heightAt = (x, z) => { const d = walk(x, z); if (d <= 0) return 0; const [f, s, a] = biomeAt(x, z), k = smooth(1.2, 11, d); return k * (1.3 + noise3(x * .12, 2, z * .12) * 1.6 + noise3(x * .4, 5, z * .4) * .25) * (1 + s * 1.3 + f * .6 - a * .3) + k * .5; };
export function regionAt(x, z) { if (Math.hypot(x, z) < 23) return 'clearing'; if (Math.hypot(x - TOWN.x, z - TOWN.z) < TOWN.r + 5 || Math.hypot(x - INN.x, z - INN.z) < 9) return 'town'; const [f, s, a] = biomeAt(x, z); if (f > .5) return 'frost'; if (s > .5) return 'storm'; if (a > .5) return 'astral'; return Math.hypot(x + 60, z - 24) < 30 ? 'autumn' : 'road'; }
/** Keep a body on walkable land: out of the hillside along its slope. */
export function confine(o, r) { for (let n = 0; n < 3; n++) { const d = walk(o.x, o.z) + r; if (d <= 0) return; const e = .7, gx = walk(o.x + e, o.z) - walk(o.x - e, o.z), gz = walk(o.x, o.z + e) - walk(o.x, o.z - e), l = Math.hypot(gx, gz) || 1; o.x -= gx / l * d; o.z -= gz / l * d; if (o.vx !== undefined) { const v = (o.vx * gx + o.vz * gz) / l; if (v > 0) { o.vx -= gx / l * v; o.vz -= gz / l * v; } } } }
/** Solid things sorted into squares, so a step only asks its own neighbourhood. */
export class Grid {
  constructor(cell = 6) { this.c = cell; this.m = new Map(); this.none = []; }
  add(o) { const p = o.r + 2.2; for (let i = Math.floor((o.x - p) / this.c); i <= Math.floor((o.x + p) / this.c); i++) for (let j = Math.floor((o.z - p) / this.c); j <= Math.floor((o.z + p) / this.c); j++) { const k = i * 4096 + j; (this.m.get(k) || this.m.set(k, []).get(k)).push(o); } }
  near(x, z) { return this.m.get(Math.floor(x / this.c) * 4096 + Math.floor(z / this.c)) || this.none; }
}
/** R road, G frost, B storm, A astral: what the ground shader mixes by. */
export function splat() { const S = 512, d = new Uint8Array(S * S * 4); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = (i + .5) / S * SIZE - HALF, z = (j + .5) / S * SIZE - HALF, b = biomeAt(x, z); d.set([Math.max(smooth(2.3, .8, roadAt(x, z)), plaza(x, z)) * 255, b[0] * 255, b[1] * 255, b[2] * 255], (j * S + i) * 4); } return { d, S }; }
