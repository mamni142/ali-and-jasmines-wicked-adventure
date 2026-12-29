// Steep country in plain numbers: broad places, ways, stairs, halls and bridges, each at its own height. The lens looks north and down, so ground climbs away from it and falls towards it. No graphics.
import { noise3, smooth, clamp, lerp } from '../engine/util.js';
import { COLS, ROWS, STEP } from './peak.js';
/** OZ: how far south of its own drawing a realm lies, so that nothing in it is mistaken for the mountain in the north. */
/** Everything east of this belongs to a realm of its own. Realm n has its middle at MID(n). */
export const FAR = 600, WIDE = 420, OZ = 90, MID = n => 900 + n * WIDE, realmOf = x => x < FAR ? -1 : Math.round((x - 900) / WIDE);
const Q = 12, hit = { d: 0, y: 0, n: 0 };
function to(e, x, z) {
  if (e.box) { const u = Math.abs(x - e.ax) - e.w, v = Math.abs(z - e.az) - e.l, o = Math.hypot(Math.max(u, 0), Math.max(v, 0)); hit.d = o || Math.max(u, v); hit.y = e.ay; hit.n = e.az - z > e.l * .8 ? 1 : z - e.az > e.l * .8 ? -1 : 0; return hit; }
  const ux = e.bx - e.ax, uz = e.bz - e.az, l = ux * ux + uz * uz, t = l ? clamp(((x - e.ax) * ux + (z - e.az) * uz) / l) : 0, dx = x - e.ax - ux * t, dz = z - e.az - uz * t, q = Math.sqrt(dx * dx + dz * dz); hit.d = q - e.r; hit.y = e.ay + (e.by - e.ay) * t; hit.n = q > .01 ? -dz / q : 0; hit.t = t; return hit;
}
export class Relief {
  /** def, all in metres from the realm's middle, z running from 0 away to -260: discs {id: [x, z, r, y]}, halls {id: [x, z, half width, half length, y]}, ways [[r, [x,z,y]…]], stairs, bridges [{a, b, y0, y1, w}], pits [[r, [x,z,y]…]], up/down: what the land beyond does behind and before a path. */
  constructor(def, n) {
    this.def = def; this.n = n; this.mid = MID(n); this.x0 = this.mid - (COLS - 1) * STEP / 2; this.z0 = 12 + OZ; const E = this.E = [], B = this.B = [], put = (o, L) => { for (let i = 1; i < L.length; i++) E.push({ ...o, ax: L[i - 1][0], az: L[i - 1][1], ay: L[i - 1][2], bx: L[i][0], bz: L[i][1], by: L[i][2] }); };
    for (const [id, [x, z, r, y]] of Object.entries(def.discs || {})) E.push({ r, ax: x, az: z, ay: y, bx: x, bz: z, by: y, go: 1, id }); for (const [id, [x, z, w, l, y]] of Object.entries(def.halls || {})) E.push({ box: 1, ax: x, az: z, w, l, ay: y, go: 1, id, s: 1 });
    for (const [r, ...L] of def.ways || []) put({ r, go: 1 }, L); for (const [r, ...L] of def.stairs || []) put({ r, go: 1, s: 1, tread: 1 }, L); for (const [r, ...L] of def.pits || []) put({ r, pit: 1 }, L); for (const b of def.bridges || []) B.push({ r: b.w, ax: b.a[0], az: b.a[1], ay: b.y0, bx: b.b[0], bz: b.b[1], by: b.y1, go: 1, s: 1, arch: b.arch ?? .4, b });
    /* the drawing says roughly where a bridge lands; it is cut to the very rim of the floors it joins, and meets them level */
    const rim = -.2 - .9 * (def.ragged ?? 1), into = (x, z) => { let m = 1e9, y = 0; for (const e of E) if (e.go) { const d = to(e, x, z).d; if (d < m) { m = d; y = hit.y; } } return [m, y]; };
    for (const e of B) { const { ax, az, ay, bx, bz, by } = e, L = Math.hypot(bx - ax, bz - az), end = to => { for (let s = L / 2; s <= L; s += .05) { const t = to ? s / L : 1 - s / L, x = ax + (bx - ax) * t, z = az + (bz - az) * t, [d, y] = into(x, z); if (d < rim) return [x, z, y]; } return to ? [bx, bz, by] : [ax, az, ay]; }, p = end(0), q = end(1); [e.ax, e.az, e.ay] = p; [e.bx, e.bz, e.by] = q; /* what hangs in chains or ropes hangs: the longer, the deeper */ if (e.arch < 0) e.arch = -clamp(Math.hypot(q[0] - p[0], q[1] - p[1]) * .062, .7, 1.6); }
    /* a chest stands on the floor, inside the ring, not on the rim */ for (const c of def.chests || []) for (const e of E) if (e.id && !e.box) { const X = c[0] - e.ax, Z = c[1] - e.az, d = Math.hypot(X, Z), m = e.r - 2.7; if (d < e.r + 1 && d > m) { c[0] = e.ax + X / d * m; c[1] = e.az + Z / d * m; } }
    this.near = new Map();
  }
  local(x, z) { const i = Math.floor(x / Q), j = Math.floor(z / Q), k = i * 4096 + j; let L = this.near.get(k); if (!L) { const X = (i + .5) * Q, Z = (j + .5) * Q, D = this.E.map(e => to(e, X, Z).d), m = Math.min(...D.filter((_, n) => this.E[n].go)); this.near.set(k, L = { e: this.E.filter((e, n) => D[n] < Math.max(m, 0) + 30), b: this.B.filter(e => to(e, X, Z).d < 14) }); } return L; }
  /** Signed distance to the edge of what can be walked, in the realm's own metres. */
  off(x, z, bare) { const L = this.local(x, z), f = this.def.ragged === 0 ? 0 : (noise3(x * .16, 3, z * .16) * .9 + noise3(x * .5, 9, z * .5) * .35) * (this.def.ragged ?? 1); let m = 1e9; for (const e of L.e) if (e.go) m = Math.min(m, to(e, x, z).d + (e.s ? 0 : f)); if (!bare) for (const e of L.b) if (!e.b.shut) m = Math.min(m, to(e, x, z).d); return m; }
  /** The same without the wear at the edges and without bridges: where something is in the way of a rail. */
  bare(x, z) { let m = 1e9; for (const e of this.local(x, z).e) if (e.go) m = Math.min(m, to(e, x, z).d); return m; }
  /** Every flight of steps: [x, y, z, turn, width, depth, rise], a slab for each. */
  flights() { const out = []; for (const e of this.E) if (e.tread) { const L = Math.hypot(e.bx - e.ax, e.bz - e.az), n = Math.max(1, Math.round(Math.max(Math.abs(e.by - e.ay) / .24, L / .8))), yaw = -Math.atan2(e.bz - e.az, e.bx - e.ax); for (let i = 0; i < n; i++) { const t = (i + .5) / n, X = e.ax + (e.bx - e.ax) * t, Z = e.az + (e.bz - e.az) * t; if (this.E.some(q => !q.tread && q.go && to(q, X, Z).d < -.45)) continue; /* no steps across a floor; and they lie where the ground does */ out.push([X, this.rock(X, Z), Z, yaw, e.r * 2, L / n, (e.by - e.ay) / n]); } } return out; }
  rock(x, z) {
    const D = this.def, { up = 8, down = -18, soft = 7, rough = 1 } = D; let s = 0, w = 0, dm = 99; for (const e of this.local(x, z).e) { to(e, x, z); const d = hit.d, o = Math.max(0, d), k = (1 + Math.max(0, -d) ** 2) / (.03 + o * o * o); let y = hit.y; if (e.go) { dm = Math.min(dm, d); y += smooth(.35, soft, d) * lerp(down, up, smooth(-.35, .5, hit.n)); } s += y * k; w += k; }
    const wild = smooth(.7, 5, dm), r = 1 - Math.abs(noise3(x * .13, 5, z * .13)) * 2, r2 = 1 - Math.abs(noise3(x * .34, 8, z * .34)) * 2; let y = s / w + wild * rough * (r * 2.4 + r2 * 1.1 + noise3(x * .9, 2, z * .9) * .35) + (1 - wild) * noise3(x * .21, 7, z * .21) * .05 * rough;
    /* the bank gives way beneath a bridge, or the rock would come up through its floor */ if (dm > -.1) for (const e of this.local(x, z).b) { to(e, x, z); const k = smooth(1.5, .7, hit.d) * smooth(-.05, .3, dm); if (k > 0) y = lerp(y, Math.min(y, hit.y + Math.sin(hit.t * Math.PI) * e.arch - .55), k); }
    return y;
  }
  span(x, z) { let y = -1e3; for (const e of this.local(x, z).b) { if (e.b.shut) continue; to(e, x, z); if (hit.d < .4) y = Math.max(y, hit.y + Math.sin(hit.t * Math.PI) * e.arch); } return y; }
  /** Heights and distances on a square net, once. */
  net() { if (this.grid) return this.grid; const H = new Float32Array(COLS * ROWS), D = new Float32Array(COLS * ROWS), x0 = -(COLS - 1) * STEP / 2; for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const x = x0 + i * STEP, z = 12 - j * STEP, k = j * COLS + i; D[k] = this.off(x, z, this.def.moving); H[k] = this.rock(x, z); } return this.grid = { H, D }; }
  read(F, x, z) { const u = clamp((x - this.x0) / STEP, 0, COLS - 1.001), v = clamp((this.z0 - z) / STEP, 0, ROWS - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * COLS + i; return (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + COLS] * (1 - a) + F[k + COLS + 1] * a) * b; }
  /** World metres from here on. A bridge that is up or down is asked every time, the rest is read off the net. */
  walk(x, z) { return this.def.moving ? this.off(x - this.mid, z - OZ) : this.read(this.net().D, x, z); }
  ground(x, z) { return this.read(this.net().H, x, z); }
  level(x, z) { return Math.max(this.ground(x, z), this.span(x - this.mid, z - OZ)); }
  /** Every way and bridge as a line of points s metres apart along both its edges: where rails stand. */
  edges(s = 1.6) {
    const out = [];
    for (const e of [...this.E.filter(e => e.go && !e.box && (e.s || e.rail) && (e.ax !== e.bx || e.az !== e.bz)), ...this.B]) {
      const L = Math.hypot(e.bx - e.ax, e.bz - e.az), dx = (e.bx - e.ax) / L, dz = (e.bz - e.az) / L, N = Math.ceil(L / .1);
      for (const side of [-1, 1]) {
        const p = t => [e.ax + dx * L * t - dz * side * (e.r + .12), e.ay + (e.by - e.ay) * t + (e.arch ? Math.sin(t * Math.PI) * e.arch : 0), e.az + dz * L * t + dx * side * (e.r + .12)], clear = i => { const q = p(i / N); return this.bare(q[0], q[2]) >= -.12; };
        /* a rail runs from floor to floor, to the very edge of both, and is shared out in even lengths between */
        for (let i = 0; i <= N; i++) { if (!clear(i)) continue; const i0 = i; while (i < N && clear(i + 1)) i++; const l = (i - i0) / N * L; if (l < .5) continue; const n = Math.max(1, Math.round(l / s)), at = k => (i0 + (i - i0) * k / n) / N; for (let k = 0; k < n; k++) out.push({ a: p(at(k)), b: p(at(k + 1)), side, e, bridge: !!e.b, first: k === 0, last: k === n - 1 }); }
      }
    }
    return out;
  }
}
