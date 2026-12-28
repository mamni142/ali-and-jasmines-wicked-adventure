// The sky as polished things see it: a small picture of the whole heaven, painted at start and repainted as one walks from country to country.
// A warm sun low in the upper left, indigo overhead, haze along the horizon and light thrown back up from the ground. Each smaller copy of it is
// painted softer, so rough gold, wet stone and still water all read the same sky at their own sharpness.
import * as THREE from 'three/webgpu';
import { texture, abs, step, mix, vec2, float } from 'three/tsl';
const SIZE = 64, MIPS = 5, H = THREE.DataUtils.toHalfFloat, L = Math.hypot(.62, 1, .42), SUN = [-.62 / L, 1 / L, .42 / L], cl = v => v < 0 ? 0 : v > 1 ? 1 : v, sm = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const levels = [...Array(MIPS)].map((_, i) => { const n = SIZE >> i; return { width: n, height: n, data: new Uint16Array(n * n * 4).fill(H(1)) }; });
const map = new THREE.DataTexture(levels[0].data, SIZE, SIZE, THREE.RGBAFormat, THREE.HalfFloatType); map.mipmaps = levels; map.generateMipmaps = false; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.needsUpdate = true;

/** Where every texel looks (the sphere folded into a square, straight down lying in its corners), with what does not change from country to country. */
const rays = levels.map(({ width: n }, m) => { const r = m / (MIPS - 1), R = new Float32Array(n * n * 6); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
  let x = (i + .5) / n * 2 - 1, z = (j + .5) / n * 2 - 1; const y = 1 - Math.abs(x) - Math.abs(z); if (y < 0) { const a = (1 - Math.abs(z)) * (x < 0 ? -1 : 1), b = (1 - Math.abs(x)) * (z < 0 ? -1 : 1); x = a; z = b; } const l = Math.hypot(x, y, z), X = x / l, Y = y / l, Z = z / l, c = Math.max(0, X * SUN[0] + Y * SUN[1] + Z * SUN[2]);
  const veil = Math.sin(X * 5.1 + Z * 2.3) * .5 + Math.sin(X * 2.2 - Z * 7.4 + 1.3) * .3 + Math.sin(X * 13 + Z * 4.7 + Y * 9) * .2; // long thin clouds, only seen in what is truly polished
  R.set([sm(-.05 - r * .62, .05 + r * .62, Y), Math.pow(cl(Y), .62), Math.exp(-Math.abs(Y) / (.1 + r * .34)), c ** (150 - 144 * r ** .45) * (5.2 - 4.3 * r ** .5), c ** 5 * .42, sm(.25, .8, veil * .5 + .5) * sm(.02, .3, Y) * (1 - r)], (j * n + i) * 6); } return R; });

/** Paint it again for these colours: the sky and ground of the hemisphere light, the sun, the haze. */
function paint(sky, gnd, sun, fog, key) {
  const Z = [sky.r * .34 + .05, sky.g * .3 + .045, sky.b * .4 + .14], K = .16 * key, hz = [fog.r * 1.1 + sun.r * K + sky.r * .16, fog.g * 1.1 + sun.g * K + sky.g * .14, fog.b * 1.1 + sun.b * K * .85 + sky.b * .18], G = [gnd.r * .95 + sun.r * K * .3, gnd.g * .9 + sun.g * K * .22, gnd.b * .9 + sun.b * K * .16], S = [sun.r * key * .62, sun.g * key * .56, sun.b * key * .5];
  levels.forEach(({ data }, m) => { const R = rays[m]; for (let i = 0, q = 0, o = 0; q < R.length; q += 6, o += 4) { const up = R[q], h = R[q + 1], haze = R[q + 2], glow = R[q + 3] + R[q + 4], cloud = R[q + 5]; for (i = 0; i < 3; i++) { const heaven = hz[i] + (Z[i] - hz[i]) * h + S[i] * cloud * .16; data[o + i] = H(G[i] + (heaven - G[i]) * up + hz[i] * haze * .35 + S[i] * glow * up); } } });
  map.needsUpdate = true;
}
const seen = new Float32Array(13).fill(9), now = new Float32Array(13); let rest = 0;
/** Follows the weather's own colours, which already blend from one country to the next. Standing still it does nothing. */
export function skyFollow(dt, n, flash = 0) {
  rest -= dt; now.set([n.sky.r, n.sky.g, n.sky.b, n.gnd.r, n.gnd.g, n.gnd.b, n.sun.r, n.sun.g, n.sun.b, n.fog.r, n.fog.g, n.fog.b, n.key + flash]); let d = 0; for (let i = 0; i < 13; i++) d = Math.max(d, Math.abs(now[i] - seen[i])); if (d < .006 || rest > 0 && d < .4) return; rest = .06; seen.set(now); paint(n.sky, n.gnd, n.sun, n.fog, n.key + flash);
}
/** Light arriving from direction `d` (unit, in the world), as a surface of this roughness gathers it: 0 a mirror, 1 a matt one. One read. */
export const skyAt = (d, rough = float(0)) => { const s = abs(d.x).add(abs(d.y)).add(abs(d.z)), p = d.xz.div(s), fold = vec2(abs(p.y).oneMinus().mul(step(0, p.x).mul(2).sub(1)), abs(p.x).oneMinus().mul(step(0, p.y).mul(2).sub(1))); return texture(map, mix(fold, p, step(0, d.y)).mul(.5).add(.5)).level(float(rough).mul(MIPS - 1)).rgb; };
