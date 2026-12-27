// Dev-only pose audit: skins real poses on the CPU and measures contact, clipping and joint gaps.
import * as THREE from 'three/webgpu';
import { Pose } from '../characters/rigAnimator.js';
const V = new THREE.Vector3(), I = new THREE.Matrix4();
export function prep(rig) { const S = rig.geo.attributes.skin, by = {}; for (let v = 0; v < S.count; v++) (by[rig.parts[S.getZ(v)].n] ||= []).push(v); return by; }
const inEll = (p, c, r) => ((p.x - c[0]) / r[0]) ** 2 + ((p.y - c[1]) / r[1]) ** 2 + ((p.z - c[2]) / r[2]) ** 2 < 1;
export function hero(pose, by, H) {
  const o = {}, W = n => pose.w[pose.rig.bone[n]], pts = (n, st = 1) => (by[n] || []).filter((_, i) => i % st === 0).map(v => { const q = pose.skin(v); return new THREE.Vector3(q[0], q[1], q[2]); });
  const feet = [pose.rig.bone.footL ? 'footL' : 'shinL', pose.rig.bone.footR ? 'footR' : 'shinR'].map(n => Math.min(...pts(n).map(p => p.y))); o.foot = Math.min(...feet); o.feet = feet;
  const cnt = (list, bone, f) => { I.copy(W(bone)).invert(); let k = 0; for (const p of list) if (f(V.copy(p).applyMatrix4(I))) k++; return k; };
  const st = [...pts('staff'), ...pts('orb'), ...pts('halo')], arms = [...pts('foreL'), ...pts('foreR')], hood = p => inEll(p, [0, .165, .012], H.hood), cone = p => inEll(p, [0, .32, -.03], [.15, .1, .15]), brim = p => H.brim && Math.abs(p.y - .275) < .03 && Math.hypot(p.x, p.z + .02) < .25;
  o.staffHood = cnt(st, 'head', p => hood(p) || (H.brim && cone(p))); o.staffBrim = cnt(st, 'head', brim); o.armHood = cnt(arms, 'head', hood); o.staffTorso = cnt(st, 'body', p => p.y > 0 && p.y < .4 && (p.x / .145) ** 2 + (p.z / .11) ** 2 < 1); o.armTorso = cnt(arms, 'body', p => p.y > 0 && p.y < .4 && (p.x / .125) ** 2 + (p.z / .09) ** 2 < 1); o.staffGround = Math.min(...st.map(p => p.y));
  // Garment order: anything inside must stay under what is worn outside, compared by angle and height around the hips
  const layer = (inner, outer, m = .012) => { I.copy(W('hips')).invert(); const g = new Map(), key = p => (Math.round(Math.atan2(p.x, p.z) * 5.1) + 40) * 100 + Math.round(p.y * 22) + 50; for (const n of outer) for (const q of pts(n)) { const p = V.copy(q).applyMatrix4(I), k = key(p), r = Math.hypot(p.x, p.z); g.set(k, Math.max(g.get(k) || 0, r)); } let c = 0, d = 0; for (const n of inner) for (const q of pts(n, 2)) { const p = V.copy(q).applyMatrix4(I), r = g.get(key(p)); if (r) { const e = Math.hypot(p.x, p.z) - r; if (e > m) { c++; d = Math.max(d, e); } } } return [c, +d.toFixed(3)]; };
  o.legSkirt = layer(['legL', 'legR'], ['skirt', 'cloak']); o.skirtCloak = layer(['skirt'], ['cloak'], .03);
  return o;
}
export function bakedMin(rig, by, clips, parts) { const pose = new Pose(rig), out = {}; for (const k in clips) { const c = clips[k], r = []; for (let f = 0; f <= c.frames; f++) { c.pose(pose.reset(), f / c.frames); pose.resolve(); r.push(Math.min(...parts.flatMap(n => by[n] || []).map(v => pose.skin(v)[1]))); } out[k] = [Math.min(...r), Math.max(...r)].map(x => +x.toFixed(3)); } return out; }
/** Angle between vertices sharing a position but not a normal: visible seams on curved surfaces. */
export function seams(rig) { const P = rig.geo.attributes.position, N = rig.geo.attributes.normal, F = rig.geo.attributes.fx, S = rig.geo.attributes.skin, m = new Map(), out = {}; for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map(x => Math.round(x * 2e4)).join() + ',' + S.getZ(i) + ',' + F.getW(i); const a = m.get(k); if (!a) { m.set(k, [i]); continue; } for (const j of a) { const d = N.getX(i) * N.getX(j) + N.getY(i) * N.getY(j) + N.getZ(i) * N.getZ(j); if (d < .94 && d > -.3) { const n = rig.parts[S.getZ(i)].n; out[n] = (out[n] || 0) + 1; break; } } a.push(i); } return out; }
