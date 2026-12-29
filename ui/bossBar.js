// The bar of a great foe: carved in obsidian and gold, with a stream of molten blood inside.
// The metal is worked from a height map (every rail, rivet and rune is raised or cut, then lit), once per foe; the blood is mixed per pixel, some thirteen thousand of them, thirty times a second.
import { clamp, lerp, rand, TAU } from '../engine/util.js';
import { tile, ramp, mote } from './orbs.js';
import { emblem } from './icons.js';
const W = 840, H = 112, K = 2, L = 100, LEN = 640, Y = 50, HALF = 10, GX = 292, GW = 256, GY = 83, GH = 8, M = 255, $ = s => document.querySelector(s), canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
/* The end pieces, one kind for each foe: scorched root, ice, wing, orrery, wave, lantern, broken horn, antler. Drawn for the left end, mirrored for the right */
const CAPS = {
  autumn: '<path d="M64 25C52 23 46 29 38 26 30 23 31 13 20 8c4 7 2 12 6 18-8-2-13-8-22-6 6 3 9 8 16 11-6 3-12 1-18 6 8 0 13 2 20 1-3 5-9 7-10 15 6-5 11-8 17-11 9-4 18 1 35-3Z"/><path class="g" d="M37 25c5 2 7 6 6 12-6 0-10-5-6-12Z"/><path class="n" d="M8 21c7 2 12 6 20 8M14 50c5-6 10-10 17-13M22 12c3 6 3 11 8 15"/><circle class="g" cx="21" cy="33" r="2.4"/><circle class="g" cx="29" cy="20" r="1.7"/>',
  frost: '<path d="M64 25 42 23 32 3 28 20 11 9 20 26 0 32 20 38 11 55 28 44 32 61 42 41 64 39Z"/><path class="n" d="M32 3 34 30M11 9 32 31M0 32H34M11 55 32 34M32 61 34 34"/><path class="g" d="m37 21 8 11-8 11-8-11Z"/>',
  storm: '<path d="M64 25C46 24 34 14 5 5c5 9 12 13 20 16C17 21 9 19 1 18c7 8 16 11 24 12-7 2-13 1-19 3 9 7 20 8 31 7 9-1 16 0 27-1Z"/><path class="n" d="M12 10c10 7 22 13 38 17M9 22c11 5 24 8 38 8M13 34c10 2 21 2 32-1"/><path class="g" d="M46 9 32 33l9-1-8 23 21-29-10 1 9-18Z"/>',
  astral: '<path d="M35 5a27 27 0 1 0 0 54 21 21 0 1 1 0-54Z"/><path d="M42 27h22v10H42l-5-5Z"/><path class="o" d="M56.600 18.400A29 9 -28 1 0 5.400 45.600 29 9 -28 1 0 56.600 18.400Z"/><path class="g" d="m31 20 3 9 9 3-9 3-3 9-3-9-9-3 9-3Z"/><circle class="g" cx="6" cy="45" r="3"/>',
  tide: '<path d="M64 26C54 25 48 27 44 31 38 20 40 9 26 6 14 4 8 12 9 21 3 25 1 33 5 40l33 4c2-3 3-6 6-7 6 3 12 3 20 1Z"/><path class="n" d="M9 21c10 1 20 4 31 10M6 32c10 0 21 2 34 6M27 7l-3 9 5 5-4 8 5 6-2 8"/><path d="M14 43c-4 6-1 12-6 17 7-2 11-7 11-16ZM26 45c0 6 4 9 2 16 6-5 6-11 3-16Z"/><circle class="g" cx="22" cy="49" r="4"/>',
  gild: '<path d="M64 25H48l-4-7h-9l-3-8-4-8-4 8-3 8h-9l-3 7H1l6 7-6 7h8l3 9h9l3 9h8l3-9h9l4-9h16Z"/><path class="n" d="M15 20h26M15 45h26M20 20v25M36 20v25M12 32h4M40 32h5"/><path class="g" d="M28 22c6 7 7 10 7 13a7 7 0 0 1-14 0c0-3 2-7 7-13Z"/>',
  peak: '<path d="M64 24C52 25 46 22 41 15 36 8 27 3 14 5l6 4-9 0c6 5 13 6 17 11 4 4 5 8 10 12-9-3-20-2-27 5l8-1-7 8c8-4 15-4 22-2 9 3 19 0 30-2Z"/><path class="n" d="M27 6c-1 5 0 8 4 12M36 10c-3 5-2 9 3 14M20 34c1 4 3 6 7 8M29 33c0 4 2 7 6 9M46 24c-2 5-2 11 1 16"/><path class="o" d="M52 24c-2 5-2 11 0 16M56 24c-2 5-2 11 0 16"/><path class="g" d="m42 25 5 7-5 7-5-7Z"/><path d="M8 50 26 46 40 47 30 52 20 62 21 53Z"/>',
  stag: '<path d="M64 26C52 27 45 24 41 17 38 11 40 5 45 1 35 3 31 10 33 18 27 16 25 11 26 4 19 11 20 19 27 25 19 25 13 21 9 14 8 25 16 32 28 33c12 2 22 6 36 5Z"/><path class="n" d="M40 6c-3 5-2 12 4 18M25 10c1 7 5 12 12 16M12 19c5 6 13 9 24 11"/><circle class="g" cx="46" cy="31" r="4"/>'
};
/* Ruby, sapphire, topaz, amethyst, aquamarine, amber: [night, body, light] */
const RUBY = ['#2c0208', '#c3122c', '#ff8a6a'], SAPPHIRE = ['#03113a', '#1b63e0', '#a4e4ff'], GEM = { autumn: RUBY, stag: RUBY, frost: SAPPHIRE, peak: SAPPHIRE, storm: ['#2e1602', '#e8940c', '#fff3a0'], astral: ['#17033a', '#8a2be4', '#ecbcff'], tide: ['#02201f', '#0f9c8c', '#b6fff0'], gild: ['#2c0c02', '#e0660e', '#ffe08a'] };
/** Where the fight turns. The Stag turns once, halfway. */
const TURNS = { stag: [.5] }, turns = id => TURNS[id] || [.65, .3];
const BLOOD = ramp(['#12010a', '#48041a', '#8f0c22', '#d42a1e', '#ff8a2c', '#ffe9b0']), GOLDEN = ramp(['#2c1204', '#8a4c0c', '#dc9a24', '#ffdc78', '#fffbe0']), METAL = ramp(['#090303', '#33190a', '#7a4a1c', '#c2903e', '#efcf82', '#fffbe6']), IRON = ramp(['#050508', '#1b1a22', '#4c4a55', '#9a98a4', '#f0f0f6']);
const GOLD = '#ff0000', STONE = '#00ff00', JEWEL = '#0000ff', STEEL = '#ffff00', grey = h => { const v = Math.round(h * 255); return `rgb(${v},${v},${v})`; }, noise = (x, y) => tile[((y & M) << 8) | (x & M)];

/** A piece worked in relief. put(path, height, bevel, stuff, line): a filled shape with a rounded shoulder, or a line with a round back. */
function carve(w, h, work, gem, k = K) {
  const A = canvas(w * k, h * k), B = canvas(w * k, h * k), a = A.getContext('2d', { willReadFrequently: true }), b = B.getContext('2d', { willReadFrequently: true }), n = w * k, m = h * k; a.fillStyle = '#000'; a.fillRect(0, 0, n, m); for (const c of [a, b]) { c.scale(k, k); c.lineCap = c.lineJoin = 'round'; }
  work((p, top, bevel = 2, stuff = GOLD, line = 0, base = 0) => {
    const q = typeof p === 'string' ? new Path2D(p) : p; b.fillStyle = b.strokeStyle = stuff;
    if (line) { for (let i = 0; i < 6; i++) { a.strokeStyle = grey(lerp(base, top, Math.sqrt(1 - (1 - (i + 1) / 6) ** 2))); a.lineWidth = line * (1 - i / 6.5); a.stroke(q); } if (stuff) { b.lineWidth = line; b.stroke(q); } return; }
    a.save(); a.clip(q); a.fillStyle = grey(top * .55); a.fill(q); a.filter = `blur(${bevel * k * .5}px)`; a.fillStyle = grey(top); a.fill(q); a.restore(); a.save(); a.clip(q); a.filter = `blur(${bevel * k * .25}px)`; a.globalAlpha = .4; a.fillStyle = grey(top); a.fill(q); a.restore(); b.fill(q);
  });
  const P = a.getImageData(0, 0, n, m).data, D = b.getImageData(0, 0, n, m), d = D.data, N = n * m, z = new Float32Array(N), low = new Float32Array(N), G = ramp([gem[0], gem[1], gem[1], gem[2], '#ffffff']);
  for (let y = 0, i = 0; y < m; y++) for (let x = 0; x < n; x++, i++) { const o = i * 4; z[i] = P[o] + (d[o + 1] > 128 && d[o] < 128 ? (Math.abs(noise(x * .8, y * 1.1) - 128) - 40) * .11 : (noise(x * 1.6, y * 1.6) - 128) * .035); }
  { const r = 5 * k | 0, t = new Float32Array(N); for (let y = 0; y < m; y++) { let s = 0; for (let x = -r; x < n; x++) { if (x + r < n) s += z[y * n + x + r]; if (x - r - 1 >= 0) s -= z[y * n + x - r - 1]; if (x >= 0) t[y * n + x] = s / (2 * r + 1); } } for (let x = 0; x < n; x++) { let s = 0; for (let y = -r; y < m; y++) { if (y + r < m) s += t[(y + r) * n + x]; if (y - r - 1 >= 0) s -= t[(y - r - 1) * n + x]; if (y >= 0) low[y * n + x] = s / (2 * r + 1); } } }
  for (let y = 1; y < m - 1; y++) for (let x = 1; x < n - 1; x++) {
    const i = y * n + x, o = i * 4; if (!d[o + 3]) continue; const al = d[o + 3] / 255; /* light from above, a little from the left */ let nx = (z[i - 1] - z[i + 1]) * .034, ny = (z[i - n] - z[i + n]) * .034; const q = 1 / Math.sqrt(nx * nx + ny * ny + 1), nz = q; nx *= q; ny *= q;
    const lit = Math.max(0, -nx * .36 - ny * .7 + nz * .616), half = Math.max(0, -nx * .2 - ny * .39 + nz * .9), cav = clamp((low[i] - z[i]) / 90), hi = clamp((z[i] - low[i]) / 120), r = d[o] > 128, g = d[o + 1] > 128; let R, C;
    if (r) { const s = noise(x * .12, y * 5.3) / 255, pat = noise(x * .45 + 60, y * .45) / 255, back = Math.max(0, ny) * .22; let t = (.05 + lit * .52 + half ** 26 * .62 + back + hi * .12) * (.74 + s * .42) * (.72 + pat * .5) * (1 - cav * .85); if (pat < .3) t *= .75 + pat * .8; C = g ? IRON : METAL; R = clamp(t) * 255 | 0; d[o] = C[R * 3]; d[o + 1] = C[R * 3 + 1]; d[o + 2] = C[R * 3 + 2]; }
    else if (g) { const v = noise(x * .7, y * .9), e = Math.abs(noise(x * .55 + 30, y * .8 + 90) - 128) < 3.5 ? 1 : 0, f = (.4 + lit * 1.1) * (1 - cav * .75), s = half ** 60 * 150 + half ** 14 * 26 * (v / 255); d[o] = 13 * f + s * .82 + e * 26; d[o + 1] = 11 * f + s * .8 + e * 19; d[o + 2] = 21 * f + s + e * 24; }
    else { const v = noise(x * 1.7, y * 1.7) / 255, t = clamp(.12 + lit * .38 + half ** 30 * .8 + Math.max(0, ny) * .55 + v * .12); R = t * 255 | 0; d[o] = G[R * 3]; d[o + 1] = G[R * 3 + 1]; d[o + 2] = G[R * 3 + 2]; }
    d[o + 3] = al * 255;
  }
  const O = canvas(n, m), c = O.getContext('2d'); c.putImageData(D, 0, 0); return O;
}
/** A cut stone in its bezel, facet by facet. */
function stone(c, x, y, rx, ry, [dark, body, light]) {
  const n = 8, P = (i, k) => { const a = (i + .5) / n * TAU; return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]; }; c.save();
  for (let i = 0; i < n; i++) { const a = (i + 1) / n * TAU, s = -Math.cos(a) * .4 - Math.sin(a) * .9, g = c.createLinearGradient(...P(i, 1), ...P(i, .5)); g.addColorStop(0, s > .3 ? body : dark); g.addColorStop(1, s > .55 ? light : s > -.2 ? body : s < -.75 ? light : dark); c.fillStyle = g; c.beginPath(); c.moveTo(...P(i, 1)); c.lineTo(...P(i + 1, 1)); c.lineTo(...P(i + 1, .54)); c.lineTo(...P(i, .54)); c.closePath(); c.fill(); c.strokeStyle = light; c.globalAlpha = .4; c.lineWidth = .35; c.beginPath(); c.moveTo(...P(i, .54)); c.lineTo(...P(i, 1)); c.stroke(); c.globalAlpha = 1; }
  const t = c.createLinearGradient(x - rx * .4, y - ry * .5, x + rx * .4, y + ry * .55); t.addColorStop(0, light); t.addColorStop(.28, body); t.addColorStop(.62, dark); t.addColorStop(1, body); c.fillStyle = t; c.beginPath(); for (let i = 0; i < n; i++) c.lineTo(...P(i, .56)); c.closePath(); c.fill(); c.strokeStyle = light; c.lineWidth = .5; c.globalAlpha = .75; c.stroke(); c.globalAlpha = 1;
  c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x - rx * .24, y - ry * .3, rx * .17, ry * .1, -.6, 0, TAU); c.fill(); c.globalAlpha = .7; c.beginPath(); c.ellipse(x + rx * .5, y + ry * .55, rx * .1, ry * .05, -.7, 0, TAU); c.fill(); c.restore();
}
const plaque = 'M73 50 91 25.500 H376 L390 19 400 9 410 19 424 25.500 H749 L767 50 749 74.500 H562 L548 96 H292 L278 74.500 H91Z', slot = 'M100 45 105 40 H735 L740 45 V55 L735 60 H105 L100 55Z', well = `M${GX} ${GY + GH / 2} ${GX + 5} ${GY} H${GX + GW - 5} L${GX + GW} ${GY + GH / 2} ${GX + GW - 5} ${GY + GH} H${GX + 5}Z`;
const RUNES = ['M0 0V6M0 1 3 3 0 5', 'M0 0V6M0 0 3 2V6', 'M0 0V6M0 1 3 0M0 3.500 3 2.500', 'M1.500 0V6M0 2 1.500 0 3 2', 'M0 0 3 6M3 0 0 6', 'M0 0V6M3 0V6M0 2 3 4', 'M0 6 1.500 0 3 6', 'M1.500 0 3 2 1.500 4 0 2ZM1.500 4V6', 'M0 0V6M0 0 3 1.500 0 3 3 6', 'M3 0 0 2 3 4 0 6'], move = (d, x, y, k = 1, f = 1) => { const p = new Path2D(); p.addPath(new Path2D(d), new DOMMatrix([k * f, 0, 0, k, x, y])); return p; };
const disc = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; };
/** The slab itself, the same for all of them but for its stones. */
const slab = gem => carve(W, H, put => {
  put(plaque, .5, 5, STONE); put(slot, .06, 1, STONE); put(well, .06, 1, STONE);
  // runes cut into the stone and filled with gold, scrolls towards the ends
  for (let i = 0; i < 46; i++) { const x = 172 + i * 11, k = i * 7 + (i * i) % 5; if (Math.abs(x - 400) < 30 || Math.abs(x - 292) < 22 || Math.abs(x - 516) < 22) continue; put(move(RUNES[k % 10], x, 28.900, .92), .9, 1, GOLD, 1.25, .45); if (x < 270 || x > 566) put(move(RUNES[(k + 3) % 10], x, 65.600, .92), .9, 1, GOLD, 1.25, .45); }
  for (const f of [1, -1]) for (const [y, g] of [[31.700, 1], [68.300, -1]]) { const X = v => 420 - f * (420 - v); put(`M${X(160)} ${y} C${X(148)} ${y - 5 * g} ${X(138)} ${y + 4 * g} ${X(128)} ${y} C${X(122)} ${y - 3 * g} ${X(118)} ${y - 1 * g} ${X(120)} ${y + 1.500 * g} C${X(122)} ${y + 3 * g} ${X(126)} ${y + 1 * g} ${X(124)} ${y - .5 * g}`, .8, 1, GOLD, 1.5, .5); put(`M${X(146)} ${y - 1 * g} C${X(142)} ${y - 4 * g} ${X(136)} ${y - 4 * g} ${X(134)} ${y - 2 * g}`, .75, 1, GOLD, 1.1, .5); put(`M${X(118)} ${y} C${X(112)} ${y - 2 * g} ${X(108)} ${y + 1 * g} ${X(100)} ${y + 2.500 * g}`, .78, 1, GOLD, 1.4, .5); }
  for (const x of [324, 516]) put(`M${x - 34} 73 C${x - 16} 80 ${x + 16} 80 ${x + 34} 73`, .75, 1, GOLD, 1.3, .5);
  put(plaque, .92, 1, GOLD, 4.4, .3); put(plaque, .55, 1, GOLD, 1.1, .92); // a rail with a groove along its back
  put('M106 37.200 H734 L742.800 45 V55 L734 62.800 H106 L97.200 55 V45Z', 1, 1, GOLD, 4.2, .3); put('M106 37.200 H734 M106 62.800 H734', .62, 1, GOLD, .8, 1);
  put(`M${GX - 2.500} ${GY + GH / 2} ${GX + 4} ${GY - 2} H${GX + GW - 4} L${GX + GW + 2.500} ${GY + GH / 2} ${GX + GW - 4} ${GY + GH + 2} H${GX + 4}Z`, .95, 1, GOLD, 2.6, .3);
  for (let x = 112; x < 740; x += 44) for (const y of [25.5, 74.5]) if (!(y < 50 && Math.abs(x - 400) < 40) && !(y > 50 && x > 270 && x < 570)) { put(disc(x, y, 3.3), .7, 1, STEEL); put(disc(x, y, 2.3), 1, 2, STEEL); }
  put('M387 25.500 400 8 413 25.500 400 34Z', .98, 3, GOLD); for (const x of [90, 750]) { put(disc(x, 50, 1), 0, 1, GOLD); const p = new Path2D(); p.ellipse(x, 50, 13, 17, 0, 0, TAU); put(p, .96, 3.500, GOLD); for (const y of [29, 71]) put(disc(x, y, 2.8), 1, 2, GOLD); }
}, gem);
/** Two blades and a spur that open like a wing behind each end. */
const wing = gem => carve(104, 112, put => { for (const [d, n] of [['M96 40C84 30 74 18 72 0 62 10 60 24 70 38 56 36 42 28 34 14 30 32 42 46 62 48L96 52Z', 'M90 40C80 32 73 22 71 8M84 44C68 44 50 38 38 24'], ['M96 60 62 54C46 56 34 64 30 82 42 72 56 66 70 66 62 76 62 90 70 104 74 90 84 74 98 66Z', 'M88 60C70 56 48 62 36 74M90 64C78 74 72 84 69 96']]) { put(d, .85, 5, GOLD); put(n, .4, 1, GOLD, 1.4, .85); } }, gem);
const head = (id, gem) => carve(76, 76, put => {
  for (const [, tag, at] of CAPS[id].matchAll(/<(path|circle)([^>]*)\/>/g)) { const v = k => +at.match(new RegExp(` ${k}="([^"]*)"`))[1], cls = at.match(/class="(\w)"/)?.[1], q = tag === 'circle' ? disc(v('cx') + 6, v('cy') + 6, v('r')) : move(at.match(/ d="([^"]*)"/)[1], 6, 6); if (cls === 'n') put(q, .45, 1, GOLD, 1.15, .9); else if (cls === 'o') put(q, 1, 1, GOLD, 2.6, .5); else if (cls === 'g') { put(q, .98, 1, GOLD, 3.2, .5); put(q, .8, 2.500, JEWEL); } else put(q, .92, 5.500, GOLD); }
}, gem);
/** The seal: a crowned skull on the rail, a bar of iron down through the blood. */
const seal = gem => carve(48, 72, put => {
  put('M21.500 24 H26.500 V60 H21.500Z', .75, 1.6, STEEL); put('M24 53 31 60 24 70 17 60Z', .95, 3, GOLD); put('M24 57 27 60 24 65 21 60Z', .8, 1.500, JEWEL);
  put('M24 0 28 6 36 3 36 10 44 12 40 19 44 26 36 29 33 36 24 40 15 36 12 29 4 26 8 19 4 12 12 10 12 3 20 6Z', .62, 4, GOLD); put(disc(24, 20, 13), .35, 1.500, STONE); put(disc(24, 20, 13), .9, 1, GOLD, 1.8, .35);
  put('M24 9.500C31 9.500 34.500 14 34 19.500 33.800 22.500 32 24 31 25L30.500 29.500 27.500 30.500 27 33H21L20.500 30.500 17.500 29.500 17 25C16 24 14.200 22.500 14 19.500 13.500 14 17 9.500 24 9.500Z', 1, 5, GOLD);
  for (const s of [-1, 1]) { const p = new Path2D(); p.ellipse(24 + s * 4.500, 20, 3.200, 3, s * .35, 0, TAU); put(p, .1, 1, STONE); put(disc(24 + s * 4.500, 20.300, 1.4), .8, 1, JEWEL); } put('M24 22.500 25.500 26 H22.500Z', .1, .6, STONE); put('M21 29V33M24 29V33M27 29V33', .3, 1, GOLD, .7, .9);
}, gem, 3);
const bought = {}, common = {};
/** The pieces for one foe; what is the same for all of them is worked only once. */
export function prime(id) { if (id && !bought[id]) { const g = GEM[id] || RUBY; bought[id] = { slab: common.slab ||= slab(g), cap: head(CAPS[id] ? id : 'stag', g), wing: common.wing ||= wing(g), seal: seal(g), gem: g }; } return bought[id]; }

export class BossBar {
  constructor(box, sound) {
    this.box = box; this.sound = sound; this.bar = box.querySelector('#bbar'); this.fill = this.layer('fill', LEN, 20); this.gold = this.layer('pose', GW, GH); this.frame = this.layer('frame', W * K, H * K); this.fx = this.layer('fx', W, H + 96); this.im = this.fill.createImageData(LEN, 20); this.ig = this.gold.createImageData(GW, GH); this.bar.insertAdjacentHTML('beforeend', '<i class="tip"></i><i class="gleam l"></i><i class="gleam r"></i>'); this.tip = this.bar.querySelector('.tip'); this.marks = box.querySelector('#bmarks'); this.calm = matchMedia('(prefers-reduced-motion:reduce)').matches; this.S = []; this.e = null;
  }
  layer(k, w, h) { const c = canvas(w, h); c.className = k; this.bar.append(c); return c.getContext('2d'); }
  /** A foe with a name of its own: the wings unfold, the name is written letter by letter, the blood runs in. */
  open(e) {
    this.e = e; const b = this.box, id = e.id || 'stag', name = e.name || 'The Hollow Stag', h = b.querySelector('h3'); let i = 0; const art = this.A = prime(id); b.className = 'shadow on ' + id; void b.offsetWidth; b.classList.add('come');
    h.setAttribute('aria-label', name); h.innerHTML = name.split(' ').map(w => `<span aria-hidden="true">${[...w].map(c => `<b style="--i:${i++}">${c}</b>`).join('')}</span>`).join(' '); $('#btitle').textContent = e.title || 'Who used to be kind'; b.style.setProperty('--gem', art.gem[1]); b.style.setProperty('--gem2', art.gem[2]);
    const p = e.phase || (e.rage ? 2 : 1); Object.assign(this, { t: 0, ot: 9, clock: rand(50), v: 1, lag: 1, from: 1, hold: 0, held: 0, glide: 0, jt: 0, flash: 0, gone: 0, stun: 0, shine: 0, phase: p, still: false, beat: false, last: '' }); this.S.length = 0; this.seals = (e.K?.rival ? [] : turns(id)).map((at, n) => ({ at, t: p > n + 1 ? 9 : -1 }));
  }
  close() { this.e = null; this.box.classList.remove('on'); }
  spark(x, y, n, o = {}) { for (let i = 0; i < n && this.S.length < 220; i++) { const a = rand(TAU), v = rand(.3, 1) * (o.v || 120); this.S.push({ x: x + rand(-1, 1) * (o.w || 2), y: y + rand(-1, 1) * (o.h || 2), vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 40), t: 0, d: rand(.35, 1) * (o.d || .9), s: rand(1.2, 3.4) * (o.s || 1), c: o.c || 0 }); } }
  /** dt: seconds of the game. What was just lost stays white for a quarter of a second, then burns down. */
  step(dt) {
    const e = this.e; if (!e) return; const t = this.t += dt, id = e.id || 'stag', hp = clamp(e.hp / e.max), lost = this.v - hp, C = this.box.classList; this.v = hp; this.jt -= dt;
    if (!this.beat && t > .3) { this.beat = true; this.sound?.play('barrise', .02); }
    if (lost > .0004) { this.held = this.hold > 0 ? this.held + dt : 0; if (this.held < 1.1) this.hold = .25; this.from = this.lag; this.glide = 0; if (lost > .014 && this.jt <= 0) { const k = clamp(lost / .05, .35, 1); this.jt = .16; this.flash = Math.max(this.flash, k); this.recoil(k); this.spark(L + hp * LEN, Y, 5 + k * 9 | 0, { v: 150, h: 8, d: .6 }); } }
    if (this.lag > hp) { if ((this.hold -= dt) <= 0) { this.glide += dt; const u = clamp(this.glide / .6); this.lag = hp + (Math.max(this.from, hp) - hp) * (1 - u) ** 3; if (u >= 1) this.lag = hp; } } else { this.lag = this.from = hp; this.glide = 0; }
    const p = e.phase || (e.rage ? 2 : 1); if (p > this.phase) { for (let i = this.phase; i < p; i++) { const s = this.seals[i - 1]; if (s && s.t < 0) { s.t = 0; this.flash = 1; this.recoil(1); this.spark(L + s.at * LEN, 30, 70, { v: 210, up: 70, d: 1.2, s: 1.3, w: 9, h: 12 }); } } this.phase = p; } for (const s of this.seals) if (s.t >= 0) s.t += dt;
    const down = e.state === 'stun'; if (down && !this.stun) { this.shine = 1; this.spark(W / 2, GY + 4, 40, { v: 130, w: GW / 2, h: 3, up: 20, c: 1 }); } this.stun = down; this.shine = Math.max(0, this.shine - dt * 1.3); this.poise = down ? 1 - clamp(e.t / 2.4) : 1 - clamp(e.poise / (e.poiseMax || (e.brain ? 64 : 34))); C.toggle('stun', down); C.toggle('weak', !down && !e.dead && this.poise > .66);
    if (e.dead) { if (!this.gone) { C.add('fallen'); this.spark(W / 2, Y, 80, { v: 120, w: 330, h: 14, up: 50, d: 1.3 }); } this.gone += dt; } this.flash = Math.max(0, this.flash - dt * 4);
    if ((this.ot += dt) < .03) return; const d = Math.min(.1, this.ot); this.ot = 0; this.clock += d; this.paint(d); this.status(e, down);
  }
  recoil(k) { if (this.calm) return; const x = 2 + k, f = v => ({ transform: `translateX(${v}px)` }); this.jolt?.cancel(); this.jolt = this.bar.animate([f(0), f(-x), f(x * .8), f(-x * .5), f(x * .25), f(0)], { duration: 170 + 90 * k, easing: 'ease-out' }); }
  /** What it suffers from, below the bar. */
  status(e, down) { const s = e.st || {}, L = []; if (s.burn > 0) L.push(['fire', 'Ignited']); if (s.freeze > 0) L.push(['frost', 'Frozen']); else if (s.chill > 0) L.push(['frost', 'Chilled']); if (s.shock > 0) L.push(['lightning', 'Shocked']); if (s.bleed > 0) L.push(['steel', 'Bleeding']); if (s.judge > 0) L.push(['holy', 'Judged']); if (s.arcane > 0) L.push(['arcane', 'Unravelled']); if (s.fracture > 0) L.push(['arcane', 'Fractured']); if (s.shackle > 0) L.push(['lightning', 'Shackled']); if (down) L.push(['stun', 'Staggered']); const k = e.dead ? '' : L.join(); if (k === this.last) return; this.last = k; const old = new Set([...this.marks.children].map(c => c.dataset.k)); this.marks.innerHTML = k && L.map(([el, n]) => `<span data-k="${n}" class="${el}${old.has(n) ? ' old' : ''}"><i>${el === 'stun' ? '<svg viewBox="0 0 24 24"><path d="M12 1 14.500 8 22 5 17 11 23 16 15 15.500 14 23 10.500 16 3 19 7.500 13 1 9 9 9Z" fill="#ffe7a0" stroke="#7a4408" stroke-width="1"/></svg>' : emblem(el)}</i>${n}</span>`).join(''); }
  paint(dt) {
    const t = this.t, still = this.calm, open = still ? 1 : clamp(t / .7), rise = 1 - (1 - clamp((t - .3) / .75)) ** 3; this.blood(this.v * rise, this.lag * rise); this.pour();
    const moving = open < 1 || this.gone > 0 || this.seals.some(s => s.t >= 0 && s.t < 1.2); if (moving || !this.still) { this.build(open); this.still = !moving; } this.sparks(dt);
    const x = this.v * rise; this.tip.style.transform = `translateX(${x * LEN / W * this.bar.offsetWidth}px)`; this.tip.style.opacity = x > .002 && !this.gone ? .75 + .25 * Math.sin(this.clock * 17) * Math.sin(this.clock * 7) : 0;
  }
  /** The stream: a dark ruby heart, brighter waves that run forward, and an edge as sharp as a knife. */
  blood(v, lag) {
    const d = this.im.data, t = this.clock * (1 + (this.phase - 1) * .3), X = v * LEN, G = lag * LEN, h = 20, s1 = t * 38, s2 = t * 84, hot = this.flash * 60, fade = clamp(1 - this.glide / .6);
    for (let y = 0; y < h; y++) {
      const q = (y + .5) / h * 2 - 1, cyl = Math.sqrt(1 - q * q * .82), gloss = q > -.78 && q < -.3 ? 46 * (1 - Math.abs(q + .54) / .24) : 0, base = q > .55 ? (q - .55) * 70 : 0, Yw = (y * 4.200 + t * 7 | 0) & M, Yn = y * 5 - t * 9;
      for (let x = 0; x < LEN; x++) {
        const o = (y * LEN + x) * 4; let r, g, b;
        if (x < X) {
          const w = tile[(Yw << 8) | (x * 1.05 - s1 & M)], n = tile[((Yn + w * .3 & M) << 8) | (x * 1.35 - s2 + w * .34 & M)], f = X - x; let c = n * .36 + w * .22; const k = 255 - Math.abs(n - 128) * 8; if (k > 0) c += k * .34; const p = Math.sin(x * .026 - t * 4.600 + w * .012); if (p > .5) c += (p - .5) * 116; /* the wave that runs with the heart */
          c = c * cyl + hot; if (f < 60) c += 130 * Math.exp(-f * .075) * (.6 + n * .0028); c = (c > 255 ? 255 : c | 0) * 3; r = BLOOD[c] + gloss; g = BLOOD[c + 1] + gloss * .72; b = BLOOD[c + 2] + gloss * .66 + base * .3; r += base * .5; if (f < 2.6) { const k = f < 1.6 ? 1 : (2.6 - f); r += (255 - r) * k; g += (250 - g) * k; b += (226 - b) * k; }
        } else if (x < G) { const n = tile[((y * 6 + 40 & M) << 8) | (x * 1.6 + t * 30 & M)] / 255, u = clamp((G - x) / 9), k = (.72 + .28 * cyl) * (.86 + n * .2); r = 255 * k; g = lerp(150, 238, fade * .8 + .2 * n) * k; b = lerp(40, 196, fade) * k; if (u < 1) { r = lerp(255, r, u); g = lerp(178, g, u); b = lerp(70, b, u); } }
        else { const n = tile[((y * 3 & M) << 8) | (x * .9 & M)], f = x - Math.max(X, G), a = f < 40 ? Math.exp(-f * .11) * 90 * cyl : 0, top = y < 4 ? .35 + y * .16 : 1; r = (9 + n * .07) * top + a; g = (6 + n * .045) * top + a * .3; b = (15 + n * .09) * top + a * .12; }
        d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
      }
    }
    this.fill.putImageData(this.im, 0, 0);
  }
  /** Balance, as liquid gold that gathers from both ends: when it meets, the foe reels. */
  pour() { const d = this.ig.data, t = this.clock, k = this.poise || 0, full = k > .66 && !this.stun ? .5 + .5 * Math.sin(t * (9 + k * 9)) : 0, half = GW / 2, X = k * half, white = this.stun ? .35 + this.shine * .65 : full * .4; for (let y = 0; y < GH; y++) { const q = (y + .5) / GH * 2 - 1, cyl = Math.sqrt(1 - q * q * .8); for (let x = 0; x < GW; x++) { const o = (y * GW + x) * 4, u = x < half ? x : GW - 1 - x; let r, g, b; if (u < X) { const f = X - u, w = noise(u * .8 - t * 34, y * 2.500 + t * 9), v = Math.max(0, 1 - Math.abs(noise(u * 1.1 - t * 58 + w * .2, y * 3) - 128) / 30); let c = clamp((.3 + w / 900 + v * .3) * cyl + (y === 1 || y === 2 ? .2 : 0) + (f < 7 ? (7 - f) * .075 : 0) + white) * 255 | 0; if (k > .985) c = Math.min(255, c + 40); c *= 3; r = GOLDEN[c]; g = GOLDEN[c + 1]; b = GOLDEN[c + 2]; } else { const n = noise(x, y * 4); r = 10 + n * .06; g = 7 + n * .04; b = 15 + n * .07; } d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255; } } this.gold.putImageData(this.ig, 0, 0); }
  /** The frame, put together from its pieces: only while something in it moves. */
  build(open) {
    const c = this.frame, A = this.A, k = K, back = u => { const q = u - 1; return 1 + 2.2 * q * q * q + 1.2 * q * q; }, w = back(clamp((open - .15) / .85)), s = 1 - (1 - clamp(open / .6)) ** 3; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, W * k, H * k); if (this.gone > 2.2) return; c.scale(k, k);
    c.shadowColor = '#000c'; c.shadowBlur = 7 * k; c.shadowOffsetY = 2.500 * k;
    for (const f of [1, -1]) { c.save(); c.translate(W / 2, 0); c.scale(f, 1); c.translate(-W / 2, 0); const go = (1 - s) * 300; c.translate(go, 0); c.globalAlpha = clamp(open * 3); c.save(); c.translate(98, 52); c.rotate((1 - w) * 1.5); c.scale(.35 + .65 * w, .35 + .65 * w); c.drawImage(A.wing, -98, -52, 104, 112); c.restore(); c.save(); c.translate(82, 50); c.scale(w, w); c.drawImage(A.cap, -76, -38, 76, 76); c.restore(); c.restore(); }
    if (s < 1) { c.save(); c.beginPath(); c.rect(W / 2 - 350 * s, 0, 700 * s, H); c.clip(); } c.drawImage(A.slab, 0, 0, W, H); if (s < 1) c.restore(); c.shadowColor = '#0000'; c.shadowBlur = c.shadowOffsetY = 0;
    // the hollows where blood and gold are seen, with the shadow the rails throw into them
    if (s < 1) { c.save(); c.beginPath(); c.rect(W / 2 - 350 * s, 0, 700 * s, H); c.clip(); } for (const [d, y, h] of [[slot, 40, 20], [well, GY, GH]]) { const p = new Path2D(d); c.globalCompositeOperation = 'destination-out'; c.fill(p); c.globalCompositeOperation = 'source-over'; const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#000d'); g.addColorStop(.2, '#0003'); g.addColorStop(.32, '#0000'); g.addColorStop(.82, '#0000'); g.addColorStop(1, '#0009'); c.fillStyle = g; c.fill(p); c.strokeStyle = '#0a0304'; c.lineWidth = 1; c.stroke(p); } if (s < 1) c.restore();
    c.save(); c.globalAlpha = clamp(open * 4 - 2); for (const x of [90, 750]) stone(c, x, 50, 8.5, 12.500, A.gem); stone(c, 400, 22, 5, 7.500, A.gem); c.restore(); if (open >= .5) for (const q of this.seals) this.mark(c, q, L + q.at * LEN, clamp(open * 4 - 2)); if (this.gone) this.fade(c);
  }
  /** A seal that holds, or the two halves of one that did not. */
  mark(c, q, x, a) {
    const S = this.A.seal, k = 3; c.save(); c.globalAlpha = a; c.translate(x, 14); if (q.t < 0) { c.shadowColor = '#000b'; c.shadowBlur = 8; c.shadowOffsetY = 3; c.drawImage(S, -24, 0, 48, 72); c.restore(); return; }
    const u = clamp(q.t / .55), o = 1 - (1 - u) ** 3, hot = Math.max(0, 1 - q.t / 1.1); 
    for (const f of [-1, 1]) { c.save(); c.translate(f * 5 * o, 3 * o); c.rotate(f * .2 * o); c.beginPath(); c.moveTo(f * 30, -6); c.lineTo(1, -6); for (const [X, Y1] of [[-3, 6], [3, 13], [-2, 20], [3, 27], [-1, 34], [2, 41]]) c.lineTo(X, Y1); c.lineTo(f * 30, 41); c.closePath(); c.save(); c.clip(); c.drawImage(S, -24, 0, 48, 72); c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(20,6,4,${.5 * o})`; c.fillRect(-24, 0, 48, 42); c.restore(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = hot > .3 ? '#fff0b8' : '#ff7a22'; c.globalAlpha = .55 + hot * .45; c.lineWidth = .9 + hot * 1.6; c.beginPath(); [[-3, 7], [3, 13], [-2, 20], [3, 27], [-1, 34]].forEach(([X, Y1], i) => i ? c.lineTo(X, Y1) : c.moveTo(X, Y1)); c.stroke(); c.restore(); }
    c.save(); c.beginPath(); c.rect(-10, 48, 20, 24); c.clip(); c.drawImage(S, -24, 0, 48, 72); c.restore(); c.restore();
  }
  /** Beaten: light breaks out through every joint, then gold and stone go up in embers. */
  fade(c) {
    const t = this.gone, k = K, f = clamp(t / .35) * clamp((1.7 - t) / .5); this.veins ||= [...Array(15)].map((_, i) => { const x = 96 + i * 46 + rand(-10, 10), p = new Path2D(); let X = x, Y1 = 30 + rand(-2, 40); p.moveTo(X, Y1); for (let j = 0; j < 5; j++) p.lineTo(X += rand(4, 13) * (i % 2 ? 1 : -1), Y1 += rand(-11, 11)); return p; });
    c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(255,226,150,${.5 * f})`; c.fillRect(0, 0, W, H); c.lineJoin = 'round'; for (const p of this.veins) { c.strokeStyle = `rgba(255,170,60,${f * .6})`; c.lineWidth = 4 * f; c.stroke(p); c.strokeStyle = `rgba(255,252,230,${f})`; c.lineWidth = 1.5 * f; c.stroke(p); } c.restore(); if (t < .7) return;
    const w = W, h = H, S = this.half ||= canvas(w, h).getContext('2d', { willReadFrequently: true }), th = (t - .7) / 1.25 * 330 - 40; S.clearRect(0, 0, w, h); S.drawImage(c.canvas, 0, 0, w, h); const I = S.getImageData(0, 0, w, h), d = I.data; let n = 0;
    for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) { if (!d[o + 3]) continue; const q = noise(x * 2.300 + (y >> 2), y * 2.300) * .42 + noise(x * .61 + 40, y * .9 + x * .13) * .4 + Math.abs(x - w / 2) * .11 - th; if (q < 0) d[o + 3] = 0; else if (q < 26) { const u = 1 - q / 26; d[o] = lerp(d[o], 255, u); d[o + 1] = lerp(d[o + 1], 120 + u * 120, u); d[o + 2] = lerp(d[o + 2], 30 + u * 90, u); if (u > .8 && n < 7 && Math.random() < .004) { n++; this.spark(x, y, 1, { v: 26, up: 46, d: 1.5, s: .9 }); } } }
    S.putImageData(I, 0, 0); c.save(); c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h); c.drawImage(S.canvas, 0, 0, w, h); c.restore();
  }
  sparks(dt) {
    const c = this.fx, busy = this.S.length || this.flash > 0 || this.shine > 0 || this.gone || this.seals.some(q => q.t >= 0 && q.t < 1.15); if (!busy && !this.dirty) return; this.dirty = busy; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H + 96); if (this.gone > 2.6 && !this.S.length) return; c.translate(0, 48); c.globalCompositeOperation = 'lighter'; for (const q of this.seals) if (q.t >= 0 && q.t < 1.1) { const h = 1 - q.t / 1.1, r = 40 + 34 * (1 - h * h); c.globalAlpha = h; c.drawImage(mote, L + q.at * LEN - r, 34 - r, r * 2, r * 2); c.globalAlpha = h * h; c.drawImage(mote, L + q.at * LEN - r * 2.4, 34 - 5, r * 4.800, 10); c.globalAlpha = 1; }
    if (this.flash > .02) { const p = this.rim ||= new Path2D(plaque); for (const [w, a] of [[9, .22], [4.500, .4], [1.600, .8]]) { c.strokeStyle = `rgba(255,42,40,${a * this.flash})`; c.lineWidth = w; c.stroke(p); } } if (this.shine > .02) { const g = c.createRadialGradient(W / 2, 0, 0, W / 2, 0, 190); g.addColorStop(0, `rgba(255,240,190,${this.shine})`); g.addColorStop(1, 'rgba(255,190,70,0)'); c.save(); c.translate(0, GY + 4); c.scale(1, .13); c.fillStyle = g; c.fillRect(W / 2 - 200, -200, 400, 400); c.restore(); }
    this.S = this.S.filter(p => (p.t += dt) < p.d); for (const p of this.S) { p.vy += 190 * dt * (this.gone ? -.25 : 1); p.vx *= Math.exp(-1.6 * dt); p.x += p.vx * dt; p.y += p.vy * dt; const u = 1 - p.t / p.d, r = p.s * (1 + u); c.globalAlpha = Math.min(1, u * 2); c.fillStyle = p.c ? '#ffe9a0' : u > .6 ? '#ffe2a0' : u > .3 ? '#ffa040' : '#d8481c'; c.save(); c.translate(p.x, p.y); c.rotate(Math.atan2(p.vy, p.vx)); c.fillRect(-r, -r * .22, r * 2, r * .44); c.restore(); c.globalAlpha *= .5; c.drawImage(mote, p.x - r * 2, p.y - r * 2, r * 4, r * 4); } c.globalAlpha = 1;
  }
}
