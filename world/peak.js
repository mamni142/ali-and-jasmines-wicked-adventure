// Mount Frostspire in plain numbers: where one can walk, how high it is there, what falls away beside the path. No graphics.
// It stands north of the old land's edge and climbs away from the lens, so a lower ledge never hides a higher one.
import { noise3, smooth, clamp, lerp } from '../engine/util.js';
export const EDGE = -209, SKIRT = 1, STEP = .75, X0 = -112, COLS = 249, ROWS = 369, X1 = X0 + (COLS - 1) * STEP, Z0 = -210 + SKIRT * STEP, Z1 = Z0 - (ROWS - 1) * STEP;
export const onPeak = z => z < EDGE;
export const CROWN = { x: -14, z: -447, y: 38, r: 19 };
// Broad places [x, z, r, y, name]
const DISCS = {
  foot: [-40, -214, 8, 0], meadow: [-75, -233, 12.5, 2], wreck: [-22, -241, 16, 4.6], falls: [31, -254, 11.5, 6.6], cave: [-30, -277, 12.5, 10],
  westwall: [-63, -313, 9, 14.2], gale: [-20, -310, 9.5, 15], eyrie: [25, -313, 9.5, 16], horn: [29, -343, 10, 21], shelf: [-17, -342, 10, 22.4],
  foothall: [-14, -365, 11, 24.4], landing: [-14, -392, 7.5, 29], sanctuary: [-14, -414, 10, 34], crown: [CROWN.x, CROWN.z, CROWN.r, CROWN.y] };
export const PLACES = Object.fromEntries(Object.entries(DISCS).map(([id, [x, z, r, y]]) => [id, { x, z, r, y }]));
// The way up: [half width, points as x, z, y...]. `s` marks what was built by hands and has straight edges.
export const WAYS = [
  [3.4, [-38, -190, 0], [-40, -214, 0]], [3.2, [-40, -214, 0], [-56, -223, .9], [-75, -233, 2]], [3, [-75, -233, 2], [-58, -243, 3.1], [-44, -245, 3.9], [-22, -241, 4.6]],
  [3.1, [-22, -241, 4.6], [3, -247, 5.3], [18, -253, 6.1], [31, -254, 6.6]], [2.9, [31, -254, 6.6], [22, -267, 7.5], [7, -274, 8.4], [-12, -277, 9.4], [-30, -277, 10]],
  [2.7, [-30, -277, 10], [-50, -282, 10.8], [-66, -288, 12]], [2.3, [-66, -288, 12], [-75, -297, 13.1], [-73, -306, 13.8], [-63, -313, 14.2]],
  [2.6, [25, -313, 16], [39, -317, 17]], [2.3, [39, -317, 17], [49, -326, 18.6], [46, -337, 20.2], [29, -343, 21]],
  [3, [-17, -342, 22.4], [-15.5, -353, 23.5], [-14, -365, 24.4]] ];
export const STAIRS = [[4.4, [-14, -374.5, 24.4], [-14, -386, 29]], [4.4, [-14, -397.500, 29], [-14, -408, 34]], [3.6, [-14, -422, 34], [-14, -431, 38]]];
/** Bridges of clear ice: over nothing at all. */
export const BRIDGES = [{ a: [-55, -312.5], b: [-28.5, -310.5], y0: 14.2, y1: 15, w: 1.75 }, { a: [-11.5, -310.5], b: [16.5, -312.5], y0: 15, y1: 16, w: 1.75 }, { a: [20.5, -343], b: [-8, -342.500], y0: 21, y1: 22.4, w: 1.75 }];
const RIFTS = [[6.5, [-41, -297, -7], [-42, -312, -9], [-39, -329, -5]], [7, [3, -291, -6], [3, -312, -10], [6, -343, -9], [9, -361, -2]]];
/** Waypoint fires: warmth, and the place one comes back to. */
export const CAMPS = [
  { id: 'cave', name: 'Shipwright\'s Fire', x: -35, z: -281, stage: 1 }, { id: 'gale', name: 'The Gale Camp', x: -20, z: -315, stage: 2 }, { id: 'sanctuary', name: 'The Last Sanctuary', x: -14, z: -416.5, stage: 3 }];
/** Where one may stop and look out: [x, z, name]. */
export const LOOKOUTS = [{ x: 39, z: -249, name: 'the lowlands' }, { x: -68.5, z: -309, name: 'the drowned ship' }, { x: 33, z: -337, name: 'the bridges' }];

const E = [], BR = []; { const add = (o, L) => { for (let i = 1; i < L.length; i++) E.push({ ...o, ax: L[i - 1][0], az: L[i - 1][1], ay: L[i - 1][2], bx: L[i][0], bz: L[i][1], by: L[i][2] }); };
  for (const [id, [x, z, r, y]] of Object.entries(DISCS)) E.push({ r, ax: x, az: z, ay: y, bx: x, bz: z, by: y, go: 1, id, rim: id === 'crown' }); for (const [r, ...L] of WAYS) add({ r, go: 1 }, L); for (const [r, ...L] of STAIRS) add({ r, go: 1, s: 1 }, L); for (const [r, ...L] of RIFTS) add({ r, rift: 1 }, L);
  for (const b of BRIDGES) BR.push({ r: b.w, ax: b.a[0], az: b.a[1], ay: b.y0, bx: b.b[0], bz: b.b[1], by: b.y1, go: 1, s: 1, bridge: 1 }); }
const hit = { d: 0, y: 0, n: 0, t: 0 };
function to(e, x, z) { const ux = e.bx - e.ax, uz = e.bz - e.az, l = ux * ux + uz * uz, t = l ? clamp(((x - e.ax) * ux + (z - e.az) * uz) / l) : 0, dx = x - e.ax - ux * t, dz = z - e.az - uz * t, q = Math.sqrt(dx * dx + dz * dz); hit.d = q - e.r; hit.y = e.ay + (e.by - e.ay) * t; hit.n = q > .01 ? -dz / q : 0; hit.t = t; return hit; }
// Only what lies near is asked, square by square
const Q = 12, near = new Map(), local = (x, z) => { const i = Math.floor(x / Q), j = Math.floor(z / Q), k = i * 4096 + j; let L = near.get(k); if (!L) { const X = (i + .5) * Q, Z = (j + .5) * Q, D = E.map(e => to(e, X, Z).d), m = Math.min(...D.filter((_, n) => E[n].go)); near.set(k, L = { e: E.filter((e, n) => D[n] < Math.max(m, 0) + 46), b: BR.filter(e => to(e, X, Z).d < 14) }); } return L; };
const frayed = (x, z) => noise3(x * .16, 3, z * .16) * .9 + noise3(x * .5, 9, z * .5) * .35;
/** Signed distance to the edge of what can be walked; negative on it. */
export function peakWalk(x, z) { const L = local(x, z), f = frayed(x, z); let m = 1e9; for (const e of L.e) if (e.go) m = Math.min(m, to(e, x, z).d + (e.s ? 0 : e.rim ? f * .4 : f)); for (const e of L.b) m = Math.min(m, to(e, x, z).d); return m; }
/** Snow as the wind left it: long backs across the slope, a crest, a hollow in the lee. None where hands have built. */
const drift = (x, z, d) => { if (z < -354) return 0; const u = z * .3 - x * .1 + noise3(x * .07, 2, z * .07) * 2.2, f = u - Math.floor(u), k = smooth(.42, .62, noise3(x * .1, 12, z * .1) * .5 + .5) * smooth(-.3, -1.4, d); return k * .34 * (f < .72 ? (f / .72) ** 1.7 : ((1 - f) / .28) ** .8); };
/** Snow heaped against the wreck, highest under its low side. */
const bank = (x, z) => { const u = (x + 24) * .987 - (z + 246.5) * -.159, v = (z + 246.5) * .987 - (x + 24) * .159; if (Math.abs(u) > 11 || Math.abs(v) > 6) return 0; const e = smooth(10.5, 5, Math.abs(u)); return e * (.62 * Math.exp(-(((v - 1.9) / 1.05) ** 2)) * (.7 + noise3(x * .6, 4, z * .6) * .6) + .85 * Math.exp(-(((v + 2.3) / 1.3) ** 2))); };
/** The rock itself, without the bridges. */
export function rockAt(x, z) {
  let s = 0, w = 0, dm = 99; for (const e of local(x, z).e) { to(e, x, z); const d = hit.d, o = Math.max(0, d), k = (1 + Math.max(0, -d) ** 2) / (.03 + o * o * o); let y = hit.y; if (e.go) { dm = Math.min(dm, d); y += e.rim ? 6.5 * smooth(.8, 4.5, d) - 34 * smooth(6, 22, d) : smooth(.7, 9, d) * lerp(-17, 9, smooth(-.35, .5, hit.n)); } s += y * k; w += k; }
  const wild = smooth(.9, 6, dm), r = 1 - Math.abs(noise3(x * .13, 5, z * .13)) * 2, r2 = 1 - Math.abs(noise3(x * .34, 8, z * .34)) * 2; let top = s / w + wild * (r * 2.6 + r2 * 1.1 + noise3(x * .9, 2, z * .9) * .35) + (1 - wild) * (noise3(x * .21, 7, z * .21) * .07 + drift(x, z, dm)) + bank(x, z);
  /* under a flight of steps the ground keeps just below the treads, however broad the terrace at its head */ for (const e of local(x, z).e) if (e.s) { to(e, x, z); const k = smooth(1.3, .3, hit.d) * smooth(0, .06, hit.t) * smooth(1, .97, hit.t); if (k > 0) top = lerp(top, hit.y - .06, k); } return top;
}
/** What one stands on: the ice of a bridge where there is one. */
export function bridgeAt(x, z) { let y = -1e3; for (const e of local(x, z).b) { to(e, x, z); if (hit.d < .35) y = Math.max(y, hit.y + arch(hit.t)); } return y; }
export const arch = t => Math.sin(t * Math.PI) * .55;
let grid; /** Heights and distances on a square net, once, for the ground, the marks upon it and everybody's feet. */
export function lay(g) { grid = g; }
export function net() { if (grid) return grid; const H = new Float32Array(COLS * ROWS), D = new Float32Array(COLS * ROWS); for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const x = X0 + i * STEP, z = Z0 - j * STEP, k = j * COLS + i; D[k] = peakWalk(x, z); H[k] = rockAt(x, z); } return grid = { H, D }; }
const read = (F, x, z) => { const u = clamp((x - X0) / STEP, 0, COLS - 1.001), v = clamp((Z0 - z) / STEP, 0, ROWS - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * COLS + i; return (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + COLS] * (1 - a) + F[k + COLS + 1] * a) * b; };
export const groundAt = (x, z) => read(net().H, x, z), peakAt = (x, z) => read(net().D, x, z), peakLevel = (x, z) => Math.max(groundAt(x, z), bridgeAt(x, z));
/** 0..1 through the storm: it rises with the climb, howls round the stair, and the Crown stands above it. */
export const stormAt = y => smooth(2, 27, y) * (1 - .8 * smooth(33.5, 37.5, y));
export const stageAt = (x, z) => z < -424 ? 4 : z < -347 ? 3 : z < -283 ? 2 : 1;
