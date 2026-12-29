// Joining points that lie on top of one another. Gives exactly what three's mergeVertices gives, in the same order, but compares numbers instead of building a text for every point.
import * as THREE from 'three/webgpu';

export function mergeVertices(geometry, tolerance = 1e-4) {
  const A = Object.entries(geometry.attributes), ix = geometry.index, n = ix ? ix.count : geometry.attributes.position.count, W = A.reduce((s, [, a]) => s + a.itemSize, 0), mul = 10 ** Math.log10(1 / tolerance), half = tolerance * .5 * mul;
  if (Object.keys(geometry.morphAttributes).length || A.some(([, a]) => a.isInterleavedBufferAttribute || a.normalized || !(a.array instanceof Float32Array))) throw new Error('weld: plain float attributes only');
  let bits = 4; while (1 << bits < n * 2) bits++; const table = new Int32Array(1 << bits).fill(-1), mask = (1 << bits) - 1, rows = new Float64Array(n * W), row = new Float64Array(W), from = new Uint32Array(n), index = n > 65535 ? new Uint32Array(n) : new Uint16Array(n); let m = 0;
  for (let i = 0; i < n; i++) {
    const v = ix ? ix.getX(i) : i; let h = 0, c = 0; for (const [, a] of A) { const s = a.itemSize, p = a.array; for (let k = v * s, e = k + s; k < e; k++) { let q = Math.trunc(p[k] * mul + half); if (q !== q) q = 1e300; row[c++] = q; h = Math.imul(h ^ q, 0x9E3779B1); h ^= h >>> 15; } }
    let j = h & mask; for (; ; j = j + 1 & mask) { const t = table[j]; if (t < 0) { table[j] = m; rows.set(row, m * W); from[m] = v; index[i] = m++; break; } let o = t * W, k = 0; while (k < W && rows[o + k] === row[k]) k++; if (k === W) { index[i] = t; break; } }
  }
  const out = new THREE.BufferGeometry(); out.name = geometry.name; for (const [name, a] of A) { const s = a.itemSize, q = new Float32Array(m * s), p = a.array; for (let i = 0; i < m; i++) for (let k = 0; k < s; k++) q[i * s + k] = p[from[i] * s + k]; out.setAttribute(name, new THREE.BufferAttribute(q, s)); }
  out.setIndex(new THREE.BufferAttribute(index, 1)); return out;
}
