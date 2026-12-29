// Cut ice for the frost talents: a faceted dome that can crack and fly apart, the plates that circle it, and a fan of runes.
import * as THREE from 'three/webgpu';
import { Fn, attribute, uniform, varying, positionGeometry, texture, uv, vec2, vec3, vec4, float, dot, min, max, abs, normalize, smoothstep, mix, sin, fwidth, reflect } from 'three/tsl';
import { U, nz, ridge, SPELL as PREMULT } from './shaders.js';
import { skyAt } from './skylight.js';
import { TAU, noise3, damp } from './util.js';

/** Triangles that know their own middle, face and edges. */
function faceted(P) {
  const n = P.length / 9, C = [], N = [], B = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Vector3(), f = new THREE.Vector3();
  for (let i = 0; i < n; i++) { a.fromArray(P, i * 9); b.fromArray(P, i * 9 + 3); c.fromArray(P, i * 9 + 6); m.copy(a).add(b).add(c).divideScalar(3); f.crossVectors(b.sub(a), c.sub(a)).normalize(); if (f.dot(m) < 0) f.negate(); for (let k = 0; k < 3; k++) { C.push(m.x, m.y, m.z); N.push(f.x, f.y, f.z); } B.push(1, 0, 0, 0, 1, 0, 0, 0, 1); }
  const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', P], ['normal', N], ['mid', C], ['bary', B]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); return g;
}
export function domeGeometry() { // an uneven gem, corners pushed about so no two faces match
  const p = new THREE.IcosahedronGeometry(1, 1).attributes.position.array, P = []; for (let i = 0; i < p.length; i += 3) { const [x, y, z] = [p[i], p[i + 1], p[i + 2]].map(v => Math.round(v * 1e4) / 1e4), q = (s, k) => noise3(x * 2.3 + s, y * 2.3 - s, z * 2.3 + s * 2) * k * 1.7, v = new THREE.Vector3(x + q(3, .3), y + q(7, .3), z + q(11, .3)).normalize().multiplyScalar(1 + q(5, .07)); P.push(v.x, v.y, v.z); } return faceted(P);
}
/** u: k how much is there, hit, wear 0..1 how cracked, out how far the pieces have flown, pos. */
export function domeMaterial({ k, hit, wear, out, pos, hue }) {
  const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.FrontSide }), mid = attribute('mid', 'vec3'), n = attribute('normal', 'vec3'), h = sin(mid.x.mul(91).add(mid.y.mul(57)).add(mid.z.mul(131))).mul(.5).add(.5);
  const piece = mix(positionGeometry, mid, out.mul(.28).min(.8)).add(n.mul(out).mul(h.mul(.6).add(.5))); m.positionNode = piece.mul(vec3(1.06, 1.2, 1.06)).mul(k.max(0).mul(.35).add(.65)).add(pos).add(vec3(0, float(1.02).sub(out.mul(out).mul(.12)), 0));
  const N = varying(n), M = varying(normalize(positionGeometry)), B = varying(attribute('bary', 'vec3')), H = varying(h), L = varying(positionGeometry);
  m.colorNode = Fn(() => {
    const V = U.view, nn = normalize(N), nv = abs(dot(nn, V)), body = dot(normalize(M), V).clamp(0, 1).oneMinus(), rim = body.pow(2.2), face = nv.oneMinus().pow(1.6), e = min(min(B.x, B.y), B.z), w = fwidth(e), edge = smoothstep(w.mul(1.5).add(.008), 0, e), soft = smoothstep(.16, 0, e);
    const q = vec2(L.x.add(L.z.mul(.7)), L.y.sub(L.z.mul(.4))).mul(.55).add(nn.xy.mul(.3)), cloud = nz(q.add(vec2(0, U.time.mul(.02)))).r, vein = ridge(nz(q.mul(1.3).add(H)).g, .045); // the picture behind each face jumps, the way cut glass breaks it up
    const key = max(dot(nn, normalize(vec3(-.45, .8, .35))), 0), spec = smoothstep(.9, .99, max(dot(nn, normalize(V.add(vec3(-.45, .8, .35)))), 0)), glint = smoothstep(.965, 1, sin(U.time.mul(1.7).add(H.mul(40)))).mul(.6);
    const crackN = nz(vec2(L.x.sub(L.z.mul(.5)), L.y.add(L.z.mul(.6))).mul(.85)), crack = ridge(crackN.r, .035).add(ridge(crackN.g, .025).mul(.7)).min(1).mul(smoothstep(wear.oneMinus(), wear.oneMinus().add(.12), crackN.b.mul(.35).add(H.mul(.6)))).mul(smoothstep(.02, .12, wear));
    const sky = skyAt(reflect(V.negate(), nn), float(.08)), foot = smoothstep(-.96, -.62, L.y), ice = vec3(.62, .95, 1), a = rim.mul(.62).add(face.mul(.1)).add(cloud.mul(body).mul(.34)).add(H.mul(.07)).add(.03).mul(mix(float(.42), float(1), smoothstep(.12, .62, body)));
    const c = mix(vec3(.004, .075, .3), vec3(.05, .42, .75), cloud.mul(.6).add(key.mul(.4))).mul(a.mul(1.25)).add(ice.mul(edge.mul(body.mul(.8).add(.05)).mul(smoothstep(.36, .62, cloud).mul(.8).add(.2)))).add(ice.mul(soft).mul(rim).mul(.28)).add(sky.mul(ice).mul(face.mul(.55).add(rim.mul(.3)).add(.05))).add(vec3(.9, 1, 1.05).mul(spec.mul(.2).add(glint.mul(edge.add(.15))))).add(ice.mul(vein).mul(rim).mul(.4)).add(vec3(.75, 1.25, 1.45).mul(crack).mul(hit.mul(1.6).add(.9))).add(ice.mul(hit).mul(face.mul(.5).add(rim.mul(.6)).add(.05)));
    const f = k.clamp(0, 1).mul(foot).mul(out.mul(.32).oneMinus().max(0)); const own = mix(c, hue.xyz.mul(dot(c, vec3(.2, .4, .4)).mul(1.5)).add(vec3(1).mul(spec.mul(.2))), hue.w); /* the same cut glass in another light: gold for an oath, red for iron */ return vec4(own.mul(f).clamp(0, 8), a.mul(.62).add(edge.mul(.25)).min(mix(float(.22), float(.85), smoothstep(.18, .7, body))).mul(f));
  })(); return m;
}
/** One floating plate of the guard: a kite of ice, thin, with a raised middle. Faces outward along x. */
export function plateGeometry() {
  const R = [[0, 1], [.34, .62], [.5, .1], [.3, -.5], [0, -1], [-.3, -.5], [-.5, .1], [-.34, .62]].map(([z, y]) => [0, y * .62, z * .92]), I = R.map(([, y, z]) => [.1, y * .62, z * .56]), J = R.map(([, y, z]) => [-.07, y * .55, z * .5]), P = [], t = (a, b, c) => P.push(...a, ...b, ...c);
  R.forEach((r, i) => { const j = (i + 1) % 8; t(r, R[j], I[i]); t(R[j], I[j], I[i]); t(I[i], I[j], [.15, .06, 0]); t(R[j], r, J[i]); t(J[j], R[j], J[i]); t(J[j], J[i], [-.08, 0, 0]); }); const g = faceted(P); g.deleteAttribute('mid'); return g;
}
/** Half a rose window of runes that opens behind the caster like a halo, turned to the camera so every lance can be counted. */
export class RuneFan {
  constructor(scene) {
    const S = 512, c = document.createElement('canvas'); c.width = S * 2; c.height = S; const x = c.getContext('2d'); x.translate(S, S); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = 'round'; x.lineJoin = 'round'; x.shadowColor = '#fff'; x.shadowBlur = 8; const arc = (r, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r, -Math.PI, 0); x.stroke(); }, at = (r, a) => [Math.cos(a) * r, Math.sin(a) * r], line = (...p) => { x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); };
    arc(486, 5); arc(470, 2); arc(392, 3); arc(210, 4); arc(196, 1.500); const R = ['0,-15,0,15;0,-15,10,-5;0,-3,10,7', '-8,-15,-8,15;-8,0,8,-14;-8,0,8,14', '0,-15,0,15;-9,-6,9,6', '-8,15,0,-15;0,-15,8,15;-4,3,4,3', '-7,-15,-7,15;-7,-15,8,-7;8,-7,-7,0', '0,-15,-9,0;-9,0,0,15;0,15,9,0;9,0,0,-15'];
    for (let i = 0; i <= 14; i++) { const a = -Math.PI + i / 14 * Math.PI; x.lineWidth = 2.500; line(at(210, a), at(392, a)); if (i === 14) break; const m = a + Math.PI / 28; x.lineWidth = 2; line(at(214, m - .06), at(300, m - .085), at(372, m), at(300, m + .085), at(214, m + .06)); line(at(240, m), at(352, m)); x.save(); x.rotate(m + Math.PI / 2); x.translate(0, -431); x.lineWidth = 4.500; for (const s of R[i % 6].split(';')) { const [p, q, u, v] = s.split(',').map(Number); line([p * 1.3, q * 1.3], [u * 1.3, v * 1.3]); } x.restore(); } // a socket and a letter for every lance
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; this.k = 0; this.on = 0; this.u = { k: uniform(0), out: uniform(1) }; const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide });
    m.colorNode = Fn(() => { const q = uv(), p = vec2(q.x.sub(.5).mul(2), q.y), r = p.length(), an = abs(p.x.atan(p.y)).mul(2 / Math.PI), ink = texture(t, q).a, seen = smoothstep(this.u.k.mul(1.2), this.u.k.mul(1.2).sub(.16), an), lead = smoothstep(.1, 0, abs(an.sub(this.u.k.mul(1.2).sub(.08)))).mul(smoothstep(1, .8, this.u.k)), g = nz(p.mul(.7)), pane = smoothstep(.4, .42, r).mul(smoothstep(.96, .94, r)), frost = ridge(g.g, .05).mul(.35).add(g.r.mul(.3)).mul(pane); return vec4(mix(vec3(.12, .62, .95), vec3(.75, 1, 1.05), ink).mul(ink.mul(1.15).add(frost.mul(.2)).add(lead.mul(pane).mul(.9))), pane.mul(.16)).mul(seen).mul(this.u.out); })();
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 1).translate(0, .5, 0), m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false; scene.add(this.mesh); this.X = new THREE.Vector3(1, 0, 0); this.Y = new THREE.Vector3(0, 1, 0); this.Z = new THREE.Vector3(); this.O = new THREE.Vector3(); this.M = new THREE.Matrix4();
  }
  open(s) { this.on = s; this.k = 0; this.u.out.value = 1; }
  place(P, a) { const c = Math.cos(a), d = Math.sin(a); this.O.set(P.x - c * .4, .55, P.z - d * .4 - .1); this.X.set(1, 0, c * .12).normalize(); this.Y.set(0, .66, -.75); this.Z.crossVectors(this.X, this.Y); }
  /** A point on the fan: angle from its middle, distance out. */
  at(f, r, o) { const s = Math.sin(f) * r, c = Math.max(.02, Math.cos(f)) * r; o[0] = this.O.x + this.X.x * s + this.Y.x * c; o[1] = this.O.y + this.Y.y * c; o[2] = this.O.z + this.X.z * s + this.Y.z * c; }
  update(dt) { this.on -= dt; const live = this.on > 0; if (live) this.k = Math.min(1, this.k + dt / .32); this.u.k.value = 1 - (1 - this.k) ** 2; this.u.out.value = damp(this.u.out.value, live && this.on > .25 ? 1 : 0, 9, dt); this.mesh.visible = this.k > 0 && (live || this.u.out.value > .02); if (!this.mesh.visible) return; this.mesh.matrixAutoUpdate = false; this.M.makeBasis(this.X, this.Y, this.Z).scale(new THREE.Vector3(1.95, 1.95, 1.95)).setPosition(this.O); this.mesh.matrix.copy(this.M); this.mesh.matrixWorldNeedsUpdate = true; }
}
