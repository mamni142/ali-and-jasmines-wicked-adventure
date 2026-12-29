// Solid ground plan: circles, turned boxes and capsules. Bodies are pushed out along the surface normal, so whatever speed is left runs along the wall.
const out = { d: 0, x: 0, z: 0 };
/** Signed distance from a point to the solid, with the way out in out.x, out.z. */
function gap(c, x, z) {
  let dx = x - c.x, dz = z - c.z;
  if (c.box) { const [hx, hz, a] = c.box, C = Math.cos(a), S = Math.sin(a), lx = dx * C - dz * S, lz = dx * S + dz * C, qx = Math.abs(lx) - hx, qz = Math.abs(lz) - hz; let nx, nz, d; if (qx > 0 || qz > 0) { nx = Math.max(qx, 0) * Math.sign(lx); nz = Math.max(qz, 0) * Math.sign(lz); d = Math.hypot(nx, nz); nx /= d; nz /= d; } else if (qx > qz) { nx = Math.sign(lx) || 1; nz = 0; d = qx; } else { nx = 0; nz = Math.sign(lz) || 1; d = qz; } out.d = d; out.x = nx * C + nz * S; out.z = nz * C - nx * S; return d; }
  if (c.cap) { const [ax, az, bx, bz, r] = c.cap, ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz))); dx = x - ax - ux * t; dz = z - az - uz * t; const l = Math.hypot(dx, dz) || .001; out.x = dx / l; out.z = dz / l; return out.d = l - r; }
  const l = Math.hypot(dx, dz) || .001; out.x = dx / l; out.z = dz / l; return out.d = l - c.r;
}
export const box = (x, z, hx, hz, a, h = 1) => ({ x, z, r: Math.hypot(hx, hz), h, box: [hx, hz, a] });
export const capsule = (ax, az, bx, bz, r, h = .4) => ({ x: (ax + bx) / 2, z: (az + bz) / 2, r: Math.hypot(bx - ax, bz - az) / 2 + r, h, cap: [ax, az, bx, bz, r] });
export const inside = (c, x, z) => gap(c, x, z) < 0;
const slide = (o, nx, nz) => { if (o.vx !== undefined) { const v = o.vx * nx + o.vz * nz; if (v < 0) { if (-v > (o.hitV || 0)) { o.hitV = -v; o.hitX = nx; o.hitZ = nz; } o.vx -= nx * v; o.vz -= nz * v; } } if (o.kx) { const v = o.kx * nx + o.kz * nz; if (v < 0) { if (-v > (o.hitV || 0)) { o.hitV = -v; o.hitX = nx; o.hitZ = nz; } o.kx -= nx * v; o.kz -= nz * v; } } };
/** Move a body of radius r out of everything; a few rounds, so it settles in corners instead of trembling there. */
export function settle(o, r, solids, extra) {
  for (let n = 0; n < 4; n++) {
    let hit = false; for (let k = 0; k < solids.length + extra.length; k++) { const c = k < solids.length ? solids[k] : extra[k - solids.length]; if (c.alive === false || c.y1 !== undefined && ((o.fy || 0) < c.y0 || (o.fy || 0) >= c.y1)) continue; const dx = o.x - c.x, dz = o.z - c.z, m = c.r + r; if (dx * dx + dz * dz >= m * m) continue; const d = gap(c, o.x, o.z) - r + (o.heroes && !c.box && !c.cap && !c.wall ? Math.min(.17, c.r * .24) : 0); /* a hero brushes past what is round */ if (d < -1e-4) { o.x -= out.x * d; o.z -= out.z * d; slide(o, out.x, out.z); hit = true; } }
    if (!hit) return;
  }
}
/** Two bodies: the lighter one gives way more. `k` eases them apart instead of snapping. */
export function part(a, b, ma, mb, gapw, k = 1) {
  let dx = b.x - a.x, dz = b.z - a.z; const m = a.r + b.r + gapw, q = dx * dx + dz * dz; if (q >= m * m) return false; let d = Math.sqrt(q); if (d < .001) { dx = .01; dz = .007; d = .0122; } const p = (m - d) / d * k, t = ma + mb; a.x -= dx * p * mb / t; a.z -= dz * p * mb / t; b.x += dx * p * ma / t; b.z += dz * p * ma / t; return true;
}
