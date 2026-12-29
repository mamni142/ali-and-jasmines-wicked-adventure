// The whole land in numbers, one square to the metre: how far to the edge, how far to the road, how high, and whose country it is. Worked out beside the game (world/worker.js), kept in the browser, drawn by ui/cartographer.js.
import { clamp } from '../engine/util.js';
import { SIZE, HALF, walk, roadAt, heightAt, biomeAt, outland } from './worldMap.js';
export const Q = 5, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), st = (a, b, v) => { const q = clamp((v - a) / (b - a)); return q * q * (3 - 2 * q); };
export const rnd = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Nearest and second nearest stone, and which one it is. */
export function cell(x, y) { const X = Math.floor(x), Y = Math.floor(y); let a = 9, b = 9, id = 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const u = X + i, v = Y + j, d = Math.hypot(u + .2 + rnd(u, v) * .6 - x, v + .2 + rnd(v + 9, u) * .6 - y); if (d < a) { b = a; a = d; id = rnd(u + 3, v + 5); } else if (d < b) b = d; } return [b - a, id]; }
/** Row by row, so whoever has to do it on the spot can stop in between. Two layers of four: [edge, road, height, gild], [frost, storm, astral, tide]. */
export function* landRows() { const N = SIZE, F = new Float32Array(N * N * 8), o = N * N * 4; for (let j = 0; j < N; j++, yield) for (let i = 0; i < N; i++) { const x = i + .5 - HALF, z = j + .5 - HALF, k = (j * N + i) * 4, [a, b] = z > 60 ? outland(x, z) : [0, 0]; F.set([clamp(walk(x, z), -30, 40), Math.min(9, roadAt(x, z)), heightAt(x, z), b], k); F.set([...biomeAt(x, z), a], o + k); } return F; }
export const defineMap = kit => kit.source('map:land', () => { const it = landRows(); let r; do r = it.next(); while (!r.done); return { land: r.value }; });
