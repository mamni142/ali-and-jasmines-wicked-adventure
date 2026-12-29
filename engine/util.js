// Small maths helpers shared by every module.
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)); // frame-rate independent
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const easeOut = t => 1 - (1 - t) ** 3;
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export function rng(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.random() * a.length | 0];

const P = new Uint8Array(512); { const r = rng(77), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
/** 3D value noise in -1..1 */
export function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t);
  const u = f(x - X), v = f(y - Y), w = f(z - Z), h = (a, b, c) => P[P[P[a & 255] + (b & 255)] + (c & 255)] / 127.5 - 1;
  return lerp(lerp(lerp(h(X, Y, Z), h(X + 1, Y, Z), u), lerp(h(X, Y + 1, Z), h(X + 1, Y + 1, Z), u), v),
    lerp(lerp(h(X, Y, Z + 1), h(X + 1, Y, Z + 1), u), lerp(h(X, Y + 1, Z + 1), h(X + 1, Y + 1, Z + 1), u), v), w);
}
/** Damped spring used for hats, cloaks and scarves. */
/** A soft follower without overshoot: sets off gently, arrives gently, and behaves the same at any frame rate. s holds the place in s[k] and its speed in s[v]. */
export function glide(s, k, v, to, w, dt) { const e = Math.exp(-w * dt), d = s[k] - to, q = ((s[v] || 0) + w * d) * dt; s[v] = ((s[v] || 0) - w * q) * e; return s[k] = to + (d + q) * e; }
/** Filter in place: the same array lives on, so nothing is left for the garbage collector. */
export function keep(a, f) { let n = 0; for (let i = 0; i < a.length; i++) { const v = a[i]; if (f(v)) a[n++] = v; } a.length = n; return a; }
export class Spring {
  constructor(k = 120, c = 10) { this.k = k; this.c = c; this.x = 0; this.v = 0; }
  step(target, dt) { let n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; while (n--) { this.v += ((target - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; }
}
