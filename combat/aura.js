// What hangs about the old powers: threads of force that wind round fist and shaft, the light a blade leaves behind, the dome of a broken seal, and stone torn open.
import * as THREE from 'three/webgpu';
import { Fn, attribute, varying, uniform, vec2, vec3, vec4, float, sin, cos, abs, mix, smoothstep, step, normalize, cross, dot, length, fract, cameraPosition, positionGeometry, normalGeometry, max } from 'three/tsl';
import { U, nz, PREMULT, G, S } from '../engine/shaders.js';
import { F } from '../engine/forms.js';
import { TAU, clamp, damp, smooth, rand, lerp } from '../engine/util.js';
import { place } from '../characters/locomotion.js';
import { reach } from '../characters/casting.js';
const HOT = 0xff4326, { cos: C, sin: Sn, hypot: hyp, atan2: at2 } = Math;
const mesh = (g, m, scene, order) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.visible = false; q.renderOrder = order; scene.add(q); return q; }, geo = (o, ix) => { const g = new THREE.BufferGeometry(); for (const [k, [a, n]] of Object.entries(o)) g.setAttribute(k, new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), n)); g.setIndex(ix); return g; };
const glow = side => new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: side ?? THREE.DoubleSide });

/* ---------- threads: thin bands of force, wound loosely round a line A..B, sliding along it and fraying as they go ---------- */
const THREADS = 15, SEG = 22;
function threads(slot, col) {
  const P = [], I = []; for (let s = 0; s < 2; s++) for (let k = 0; k < THREADS; k++) { const o = P.length / 4; for (let i = 0; i <= SEG; i++) P.push(i / SEG, -1, k, s, i / SEG, 1, k, s); for (let i = 0; i < SEG; i++) { const a = o + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = geo({ position: [new Float32Array(P.length / 4 * 3), 3], strip: [P, 4] }, I), m = glow(), q = attribute('strip', 'vec4'), u = q.x, id = q.z, sd = fract(id.mul(.618).add(q.w.mul(.37))), T = U.time, first = step(q.w, .5), A = mix(slot[2], slot[0], first), B = mix(slot[3], slot[1], first), ax = B.xyz.sub(A.xyz), L = length(ax).max(.05), d = ax.div(L), n1 = normalize(cross(d, vec3(.31, .2, .93))), n2 = cross(d, n1);
  const at = v => { const s = v.mul(.5).add(sd.mul(.7)).add(sin(T.mul(.9).add(id.mul(2.1))).mul(.14)).sub(.1), th = v.mul(sd.mul(3.2).add(1.8)).add(sin(v.mul(9).add(id.mul(3.3)).sub(T.mul(2.2))).mul(.45)).add(id.mul(2.399)).sub(T.mul(sd.mul(1.6).add(2.6))), r = A.w.mul(sd.mul(.7).add(.7)).mul(sin(v.mul(7).add(T.mul(3.1)).add(id.mul(1.7))).mul(.22).add(1)).mul(v.mul(v).mul(.9).add(1)); return A.xyz.add(ax.mul(s)).add(n1.mul(cos(th).mul(r))).add(n2.mul(sin(th).mul(r))).add(vec3(0, v.mul(v).mul(A.w).mul(1.3), 0)); };
  const p = at(u), t = normalize(at(u.add(.03)).sub(p)), side = normalize(cross(t, normalize(cameraPosition.sub(p)))), w = sin(u.mul(3.0).add(.07)).max(0).mul(A.w).mul(sd.mul(.17).add(.14)).mul(B.w.min(1).mul(.6).add(.4)); m.positionNode = p.add(side.mul(q.y).mul(w)).mul(1);
  const X = varying(vec4(u, q.y, id, B.w));
  m.colorNode = Fn(() => { const v = abs(X.y), n = nz(vec2(X.x.mul(.55).sub(T.mul(.62)).add(X.z.mul(.31)), X.y.mul(.07).add(X.z.mul(.173)))).r.mul(.62).add(nz(vec2(X.x.mul(1.5).sub(T.mul(1.25)), X.y.mul(.16).add(X.z.mul(.29)))).g.mul(.38)), ends = smoothstep(0, .2, X.x).mul(smoothstep(1, .55, X.x)), k = smoothstep(.4, .66, n.add(v.oneMinus().mul(.2)).sub(.07)).mul(ends).mul(smoothstep(1, .35, v)).mul(X.w.min(1.2)), core = smoothstep(.34, 0, v).mul(smoothstep(.5, .72, n)); return vec4(col.mul(k.mul(.8)).add(mix(col, vec3(1), .4).mul(core.mul(k).mul(.8))).clamp(0, 12), k.mul(.16)); })();
  return [g, m];
}

/* ---------- sweep: the whole edge of the weapon, drawn through the air ---------- */
const KEEP = 13, SUB = 4, ROWS = (KEEP - 1) * SUB + 1, ACROSS = 3, LIFE = .3;
class Sweep {
  constructor(scene, col) {
    const n = ROWS * (ACROSS + 1), I = []; for (let i = 0; i < ROWS - 1; i++) for (let j = 0; j < ACROSS; j++) { const a = i * (ACROSS + 1) + j, b = a + ACROSS + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } this.pos = new Float32Array(n * 3); this.inf = new Float32Array(n * 4); const g = geo({ position: [this.pos, 3], info: [this.inf, 4] }, I); for (const k of ['position', 'info']) g.attributes[k].setUsage(THREE.DynamicDrawUsage); const m = glow(), X = varying(attribute('info', 'vec4')); // age, across, run, strength
    m.colorNode = Fn(() => { const a = X.x, v = X.y, T = U.time, n1 = nz(vec2(X.z.mul(.16).sub(T.mul(.5)), v.mul(.34))).r, n2 = nz(vec2(X.z.mul(.42).sub(T.mul(1.1)), v.mul(.9).add(.4))).g, n = n1.mul(.6).add(n2.mul(.4)), young = a.oneMinus().max(0), body = smoothstep(a.mul(.62).add(.12), a.mul(.62).add(.4), n.mul(.72).add(v.mul(.34))).mul(smoothstep(0, .3, v)).mul(smoothstep(1, .94, v)).mul(young.pow(.7)), streak = smoothstep(.5, .7, nz(vec2(X.z.mul(.07).sub(T.mul(.3)), v.mul(2.7))).g), hair = smoothstep(.8, .93, v).mul(smoothstep(1, .95, v)).mul(young); return vec4(col.mul(body.mul(streak.mul(.8).add(.35))).add(mix(col, vec3(1), .7).mul(hair.mul(1.9).add(body.mul(smoothstep(.22, 0, a)).mul(.55)))).mul(X.w).mul(smoothstep(0, .13, a)).clamp(0, 14), body.mul(X.w).mul(smoothstep(0, .13, a)).mul(.2)); })();
    this.mesh = mesh(g, m, scene, 4); this.L = []; this.run = 0; this.a = new THREE.Vector3(); this.b = new THREE.Vector3();
  }
  clear() { this.L.length = 0; this.mesh.visible = false; }
  /** on: is the blade cutting now? a, b: its two ends. */
  step(dt, on, a, b) {
    const L = this.L; for (const q of L) q.t += dt; while (L.length && (L.at(-1).t > LIFE || L.length > KEEP - 1)) L.pop(); if (on && dt > 0) { const p = L[0], s = p ? hyp(b.x - p.b[0], b.y - p.b[1], b.z - p.b[2]) : 0; if (s > 4.5) L.length = 0; this.run += s; L.unshift({ a: [a.x, a.y, a.z], b: [b.x, b.y, b.z], t: 0, r: this.run, k: 1 }); }
    const m = L.length; if (m < 2) { this.mesh.visible = false; return; } this.mesh.visible = true; const cr = (p, k, i, f) => { const q = j => p(L[clamp(j, 0, m - 1)])[k], y0 = q(i - 1), y1 = q(i), y2 = q(i + 1), y3 = q(i + 2); return y1 + .5 * f * (y2 - y0 + f * (2 * y0 - 5 * y1 + 4 * y2 - y3 + f * (3 * (y1 - y2) + y3 - y0))); }, A = q => q.a, B = q => q.b, P = this.pos, N = this.inf;
    for (let r = 0; r < ROWS; r++) { const x = Math.min(m - 1, r / SUB), i = Math.min(m - 2, Math.floor(x)), f = x - i, t = lerp(L[i].t, L[i + 1].t, f) / LIFE, run = lerp(L[i].r, L[i + 1].r, f), p = [0, 1, 2].map(k => cr(A, k, i, f)), q = [0, 1, 2].map(k => cr(B, k, i, f)); for (let j = 0; j <= ACROSS; j++) { const v = j / ACROSS, o = r * (ACROSS + 1) + j; for (let k = 0; k < 3; k++) P[o * 3 + k] = lerp(p[k], q[k], v); N[o * 4] = clamp(t); N[o * 4 + 1] = v; N[o * 4 + 2] = run; N[o * 4 + 3] = smooth(0, 1, (m - 1) / 3) * (r / SUB > m - 1 ? 0 : 1); } }
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.info.needsUpdate = true;
  }
}

/* ---------- a seal breaks: a dome of the element, driven outward ---------- */
function dome(col, D) {
  const g = new THREE.SphereGeometry(1, 72, 20, 0, TAU, 0, Math.PI / 2), m = glow(), p = positionGeometry; m.positionNode = D.at.add(p.mul(vec3(D.k.y, D.k.y.mul(.82), D.k.y))); const N = varying(normalGeometry), W = varying(D.at.add(p.mul(D.k.y)));
  m.colorNode = Fn(() => { const t = D.k.x, V = normalize(cameraPosition.sub(W)), rim = abs(dot(normalize(N), V)).oneMinus().max(0).pow(2.4), T = U.time, up = N.y.clamp(0, 1).acos(), a = N.xz.div(length(N.xz).max(.04)).mul(up).mul(.42), n = nz(a.add(vec2(N.y.mul(.4).sub(T.mul(.35)), T.mul(.12)))).r.mul(.6).add(nz(a.mul(2.7).sub(vec2(T.mul(.3), N.y.mul(.9)))).g.mul(.4)), vein = smoothstep(.022, .002, abs(nz(a.mul(2.3).add(n.mul(.09)).add(vec2(T.mul(.05), 0))).b.sub(.5))).mul(smoothstep(.42, .62, n)), eat = smoothstep(t.mul(1.1).sub(.1), t.mul(1.1).add(.16), n.mul(.75).add(rim.mul(.35))), base = smoothstep(.16, 0, N.y), k = eat.mul(smoothstep(0, .06, t)).mul(smoothstep(1, .7, t)); return vec4(col.mul(rim.mul(.62).add(n.mul(n).mul(.16)).add(base.mul(.8))).add(mix(col, vec3(1), .6).mul(vein.mul(.6).add(base.mul(rim).mul(.9)))).mul(k).clamp(0, 12), k.mul(rim.mul(.22).add(.05))); })(); return [g, m];
}

/* ---------- rifts: stone split in jagged lines, with whatever is under it showing ---------- */
const RIFTS = 9, RS = 34;
class Rifts {
  constructor(scene, col, ice) {
    const P = [], I = []; for (let k = 0; k < RIFTS; k++) { const o = P.length / 3; for (let i = 0; i <= RS; i++) for (const v of [-1, -.4, .4, 1]) P.push(i / RS, v, k); for (let i = 0; i < RS; i++) for (let j = 0; j < 3; j++) { const a = o + i * 4 + j; I.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } }
    this.A = new Float32Array(P.length / 3 * 4); this.B = new Float32Array(P.length / 3 * 4); const g = geo({ position: [P, 3], ra: [this.A, 4], rb: [this.B, 4] }, I), m = glow(), q = positionGeometry, a = attribute('ra', 'vec4'), b = attribute('rb', 'vec4'), u = q.x, L = a.w, ca = cos(a.z), sa = sin(a.z), jag = nz(vec2(u.mul(L).mul(.19).add(b.z), b.z.mul(3.7))).r.sub(.5).mul(2.1).add(nz(vec2(u.mul(L).mul(.63).add(b.z), b.z)).g.sub(.5).mul(.75)).mul(smoothstep(0, .12, u)), wide = b.w.mul(u.oneMinus().pow(.6).mul(.9).add(.1)).mul(nz(vec2(u.mul(L).mul(.4), b.z.add(.5))).b.mul(1.1).add(.45)), x = u.mul(L), y = jag.add(q.y.mul(wide)); m.positionNode = vec3(a.x.add(x.mul(ca)).sub(y.mul(sa)), .045, a.y.add(x.mul(sa)).add(y.mul(ca)));
    const X = varying(vec4(u, q.y, b.x, b.y)), Z = varying(vec2(x, b.z));
    m.colorNode = Fn(() => { const t = X.z, v = abs(X.y), T = U.time, run = smoothstep(t.mul(9), t.mul(9).sub(.12), X.x), n = nz(vec2(Z.x.mul(.35).add(Z.y), X.y.mul(.12).sub(T.mul(.05)))).r, heat = smoothstep(1, .15, t).mul(X.w), gash = smoothstep(.62, .42, v.add(n.sub(.5).mul(.5))), lit = smoothstep(.5, .1, v.add(n.sub(.5).mul(.7))), burnt = smoothstep(1, .6, v.add(n.sub(.5).mul(.6))), core = smoothstep(.26, .02, v).mul(smoothstep(.3, .6, n)), fade = smoothstep(1, .72, t); return vec4(col.mul(lit.mul(heat).mul(1.5)).add(mix(col, vec3(1, .95, .85), .7).mul(core).mul(heat).mul(heat).mul(2.2)).add(ice.mul(burnt.mul(gash.oneMinus())).mul(.22)).mul(run).mul(fade).clamp(0, 12), max(gash.mul(.92), burnt.mul(.5)).mul(run).mul(fade)); })();
    this.mesh = mesh(g, m, scene, 1); this.L = []; this.g = g; for (const k of ['ra', 'rb']) g.attributes[k].setUsage(THREE.DynamicDrawUsage);
  }
  add(x, z, a, len, w, dur) { if (this.L.length >= RIFTS) this.L.shift(); this.L.push({ x, z, a, len, w, dur, t: 0, s: rand(9) }); }
  step(dt) { const L = this.L; for (let i = L.length - 1; i >= 0; i--) if ((L[i].t += dt) > L[i].dur) L.splice(i, 1); this.mesh.visible = L.length > 0; if (!L.length) return; const n = (RS + 1) * 4; for (let k = 0; k < RIFTS; k++) { const q = L[k]; for (let i = k * n; i < (k + 1) * n; i++) { this.A.set(q ? [q.x, q.z, q.a, q.len] : [0, -99, 0, 0], i * 4); this.B.set(q ? [q.t / q.dur, 1, q.s, q.w] : [0, 0, 0, 0], i * 4); } } this.g.attributes.ra.needsUpdate = this.g.attributes.rb.needsUpdate = true; }
}

/* ---------- whose hands and blades: [part, from, to] of the line the threads wind round, their reach; [part, inner end, outer end] of each cutting edge ---------- */
const LINES = {
  autumn: { t: [['foreR', [0, -.3, .04], [0, -1.08, .14], .24], ['foreL', [0, -.3, .04], [0, -1.08, .14], .24]], s: [['foreR', [0, -.45, .05], [0, -1.2, .2]], ['foreL', [0, -.45, .05], [0, -1.2, .2]]] },
  frost: { t: [['weapon', [0, .75, 0], [0, 2.2, .1], .15], ['foreL', [0, -.34, 0], [0, -.68, .03], .1]], s: [['weapon', [0, 1.18, .02], [0, 2.4, .12]]] },
  storm: { t: [['weapon', [0, .55, 0], [0, 1.5, 0], .1], ['foreL', [0, -.26, 0], [0, -.52, .03], .08]], s: [['weapon', [0, .85, 0], [0, 1.62, 0]]] },
  astral: { t: [['foreR', [0, -.28, 0], [0, -.62, .04], .09], ['foreL', [0, -.28, 0], [0, -.62, .04], .09]], s: [['foreR', [0, -.3, 0], [0, -.82, .06]], ['foreL', [0, -.3, 0], [0, -.82, .06]]] },
  tide: { t: [['weapon', [0, -.1, 0], [0, 1.2, 0], .13], ['foreL', [0, -.34, 0], [0, -.75, .05], .1]], s: [['weapon', [0, .45, 0], [0, 1.35, 0]]] },
  gild: { t: [['weapon', [0, -.3, 0], [0, .8, .04], .11], ['censer', [0, .12, 0], [0, -.3, 0], .2]], s: [] },
  peak: { t: [['weapon', [0, .7, 0], [0, 2.25, 0], .2], ['foreL', [0, -.3, 0], [0, -.78, .05], .17]], s: [['weapon', [0, 1, 0], [0, 2.45, 0]]] } };
const COL = { autumn: [1.5, .42, .06], frost: [.3, .85, 1.5], storm: [.25, .85, 1.7], astral: [.95, .42, 1.6], tide: [.2, 1.15, 1.05], gild: [1.5, .78, .2], peak: [.18, .7, 1.7] }, CRUST = { autumn: [.1, .03, .015], frost: [.55, .8, 1], storm: [.1, .16, .3], astral: [.3, .16, .5], tide: [.12, .4, .4], gild: [.4, .24, .08], peak: [.5, .78, 1.05] };
/** The hand that comes to help on a heavy blow: its arm's two lengths, and where along the shaft it may close. */
const HELP = { peak: { a: .5, b: .57, y: [-.5, .2] }, frost: { a: .42, b: .49, y: [.3, .85] }, storm: { a: .36, b: .41, y: [.28, .7] } }, BOTH = new Set(['slam', 'sweep', 'thrust', 'hew', 'hewR', 'hewL']), T3 = new THREE.Vector3(), SH = new THREE.Vector3(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3();
export function brace(R, id, w) {
  const h = HELP[id], pose = R.pose; if (!h || w < .01) return; for (const n of ['hips', 'body', 'armR', 'foreR', 'weapon']) place(pose, n); const B = pose.rig.bone, at = pose.rig.parts[B.armL].at, M = pose.w[B.weapon]; SH.set(...at).applyMatrix4(pose.w[B.body]); let best = 9, y = h.y[0]; for (let i = 0; i <= 8; i++) { const q = lerp(h.y[0], h.y[1], i / 8), d = Math.max(0, T3.set(0, q, 0).applyMatrix4(M).distanceTo(SH) - (h.a + h.b) * .98) + i * .004; if (d < best) { best = d; y = q; } } T3.set(0, y, 0).applyMatrix4(M); const k = w * smooth(.3, .04, best); if (k > .01) reach(pose, 'L', T3, k, h.a, h.b); if (pose.b.fingL) pose.b.fingL.rx = -1.15 * k;
}

export class Aura {
  constructor(B) {
    const scene = B.g.scene, v4 = () => uniform(new THREE.Vector4()); this.B = B; this.c = uniform(new THREE.Color(1, 1, 1)); this.crust = uniform(new THREE.Color(1, 1, 1)); this.slot = [v4(), v4(), v4(), v4()]; this.threads = mesh(...threads(this.slot, this.c), scene, 3); this.sweeps = [new Sweep(scene, this.c), new Sweep(scene, this.c)]; this.D = { at: uniform(new THREE.Vector3()), k: uniform(new THREE.Vector4()) }; this.dome = mesh(...dome(this.c, this.D), scene, 5); this.rifts = new Rifts(scene, this.c, this.crust); this.dt = 9; this.k = [0, 0]; this.help = 0;
  }
  get meshes() { return [this.threads, this.dome, this.rifts.mesh, ...this.sweeps.map(s => s.mesh)]; }
  open(id, own) { this.id = id; this.own = own || null; this.c.value.setRGB(...COL[id]); this.crust.value.setRGB(...CRUST[id]); this.hide(); this.k = [0, 0]; this.help = 0; }
  hide() { this.threads.visible = this.dome.visible = false; this.dt = 9; this.sweeps.forEach(s => s.clear()); this.rifts.L.length = 0; this.rifts.mesh.visible = false; }
  burst(x, z, r) { this.dt = 0; this.dr = r; this.D.at.value.set(x, .02, z); this.dome.visible = true; }
  /** Between posing and drawing: the second hand. */
  hands(dt, e, act) { const on = act && BOTH.has(act) && (e.state === 'wind' || e.state === 'hit' || e.state === 'rest' && e.t < .16) ? 1 : 0; this.help = damp(this.help, on, on ? 13 : 7, dt); if (!this.own) brace(this.B.rig, this.id, this.help); }
  step(dt, e, R, cutting) {
    const L = this.own || LINES[this.id]; if (!L) return; const s = e.state, live = s !== 'dying' && s !== 'stun', want = !live ? 0 : Math.max((e.phase - 1) * .3, s === 'wind' ? .25 + .85 * clamp(e.u.wind) ** 1.6 : s === 'hit' ? 1 : s === 'shift' ? 1.1 : 0) * clamp(e.pres), sc = R.scale; let any = 0;
    L.t.forEach(([p, a, b, r], i) => { const k = this.k[i] = damp(this.k[i], want * (i && !this.own && this.id !== 'autumn' && this.id !== 'astral' ? .7 : 1), 9, dt), q = this.slot; R.point(p, ...a, V1); R.point(p, ...b, V2); if (p === 'censer') { const c = R.cloth?.list.find(c => c.n === p); if (c) { const n = c.p[4]; if (hyp(n.x - V1.x, n.z - V1.z) < 4) { V1.copy(n); V2.copy(n); V1.y += .22; V2.y -= .2; } } } q[i * 2].value.set(V1.x, V1.y, V1.z, r * sc * (.7 + .3 * Math.min(1, k))); q[i * 2 + 1].value.set(V2.x, V2.y, V2.z, k); any = Math.max(any, k); }); this.threads.visible = any > .02;
    this.sweeps.forEach((w, i) => { const l = L.s[i]; if (!l) { w.clear(); return; } R.point(l[0], ...l[1], w.a); R.point(l[0], ...l[2], w.b); w.step(dt, cutting, w.a, w.b); });
    this.tick(dt);
  }
  /** What goes on whether he stands or not. */
  tick(dt) { this.rifts.step(dt); if (this.dt < 1.15) { this.dt += dt; const t = this.dt / 1.15; this.D.k.value.set(t, this.dr * (1 - (1 - Math.min(1, t)) ** 2.6), 0, 0); this.dome.visible = t < 1; } }
}

/* ---------- the great blow: he coils, the ground shows where, and then it opens ---------- */
/** What comes up out of the crack, for each of them. */
const RISEN = {
  autumn: (B, x, z, a, k) => { B.flame(x, z, 1.7 - k * .6); B.g.fx.shards(x, .2, z, 4, 0x4a2f22, { speed: 4, up: 9, size: .19 }); if (k < .5) B.pool(x, z, .8); },
  frost: (B, x, z, a, k) => { const q = rand(-.45, .45); B.g.fx.crystal(x - Sn(a) * q, z + C(a) * q, 2.4 - k * 1.1, .38, 1.4, 0x9fdcff, C(a) * .4 + rand(-.15, .15), Sn(a) * .4); B.g.fx.crystal(x + Sn(a) * q, z - C(a) * q, 1.3 - k * .5, .26, 1.3, 0xbfeaff, C(a) * .5, Sn(a) * .5, .05); B.g.fx.shards(x, .2, z, 3, 0xd8f4ff, { speed: 4, up: 7, glow: .4, size: .1 }); B.shove(x, z); },
  storm: (B, x, z, a, k) => { const fx = B.g.fx; fx.bolts.add({ x: x - C(a) * .9, y: .15, z: z - Sn(a) * .9 }, { x: x + rand(-.5, .5), y: 2.6 - k, z: z + rand(-.4, .4) }, { w: .22, dur: .28, fork: .8, wild: 1.5 }); fx.shards(x, .2, z, 4, 0x5a6484, { speed: 4, up: 10, size: .16 }); fx.embers(x, .3, z, 5, 0xd8f4ff, { speed: 6, up: 6 }); },
  astral: (B, x, z, a, k) => { const fx = B.g.fx; fx.crystal(x, z, 2.1 - k * .9, .3, .9, 0x8a5cff, C(a) * .4 + rand(-.2, .2), Sn(a) * .4); fx.crystal(x + rand(-.4, .4), z + rand(-.4, .4), 1.1 - k * .4, .2, .8, 0xe0b0ff, C(a) * .6, Sn(a) * .6, .05); fx.shards(x, .3, z, 4, 0x6a5a98, { speed: 2, up: 10, size: .17, glow: .2 }); fx.embers(x, .3, z, 5, 0xffd890, { speed: 2, up: 7, g: 2 }); },
  tide: (B, x, z, a, k) => { const fx = B.g.fx; fx.sprite(S.BEAM, x, 1.3 - k * .4, z, 1, .5, 0x5fe6d8, { ax: 0, ay: 1.4 - k * .5, az: 0, w: .34, i: .8 }); fx.shards(x, .1, z, 9, 0xc8fff4, { speed: 2.6, up: 10, glow: .45, size: .12 }); fx.wave(x, z, 1.7, .5, 0x3fd8c8, .4); },
  gild: (B, x, z, a, k) => { const fx = B.g.fx; fx.form(F.PILLAR, x, .04, z, .62, .75, 0xffa83a, { h: 3 - k * 1.2 }); fx.shards(x, .3, z, 4, 0xb98a4a, { speed: 4, up: 8, size: .13 }); } };
RISEN.peak = RISEN.frost;
const STONE = { autumn: 0x4a3a34, frost: 0xa8d4f0, storm: 0x5a6484, astral: 0x6a5a98, tide: 0x3f6a68, gild: 0x8a6a48, peak: 0xa8d4f0 };
export const SUNDER = { g: 'slam', cat: 'sunder', w: .82, h: .62, r: .6, open: 1.05, near: 8.5,
  go(B, e, W) {
    const P = B.g.player, fx = B.g.fx, c = B.h.c, d = Math.min(2.7, Math.max(1.7, hyp(P.x - e.x, P.z - e.z))), [x, z] = B.inside(e.x + e.dx * d, e.z + e.dz * d, .8), n = 3 + e.phase, a0 = at2(P.z - z, P.x - x); e.crk = []; B.tie(fx.decal(G.SIGIL, e.x, e.z, 2.7, W + .1, c, { a: .85 })); B.tie(fx.decal(G.GLOW, x, z, 2.6, W, c, { a: .5 }));
    for (let i = 0; i < n; i++) { const a = (hyp(P.x - x, P.z - z) > 1 ? a0 : e.an) + (i - (n - 1) / 2) * (e.phase > 2 ? 1.05 : .62), L = Math.min(7.2, B.reach(x, z, a) - .2); if (L < 1.6) continue; e.crk.push([a, L]); const mx = x + C(a) * L / 2, mz = z + Sn(a) * L / 2; B.mark({ d: [fx.decal(G.LINE, mx, mz, L / 2, W + .3, HOT, { sz: .65, rot: a })], T: W + .3, dmg: 17, own: true, px: x, pz: z, test: (X, Z) => { const u = (X - x) * C(a) + (Z - z) * Sn(a), v = Math.abs(-(X - x) * Sn(a) + (Z - z) * C(a)); return u > 0 && u < L && v < .65; } }); }
    B.circle(x, z, 2.5, W, 25, () => { const g = B.g; g.stop(.045); g.rig.shake(.75); g.rig.kick(5); g.rig.push?.(e.dx * .35, e.dz * .35); g.sound.play('slam'); g.sound.play('crack', .05); g.distort(x, z, 6.5, .5, .035); fx.wave(x, z, 6, .6, c, 1.5); fx.form(F.CROWN, x, .05, z, 3.1, .6, c, { h: .8 }); fx.light(x, 1.4, z, c, 70, .5); fx.shards(x, .2, z, 22, STONE[e.id], { speed: 8, up: 11, size: .22, glow: e.id === 'frost' || e.id === 'peak' ? .3 : 0 }); fx.puff(x, .15, z, 1.2, 0x5a4a4e, 6, 1.8); B.scar(x, z, 2); g.breakUrns(x, z, 2.6);
      for (const [a, L] of e.crk) { B.aura.rifts.add(x, z, a, L, .34, 2.6); for (let k = 0; k < 5; k++) { const u = (k + .8) / 5 * L; g.after(.05 + k * .055, () => RISEN[e.id](B, x + C(a) * u, z + Sn(a) * u, a, k / 5)); } } g.after(.16, () => g.sound.play('impact', .05)); }, true);
  },
  wind(B, e, dt) { const k = e.u.wind; if (Math.random() < dt * 34 * k) { const a = rand(TAU), r = rand(1.4, 2.6); B.g.fx.embers(e.x + C(a) * r, .08, e.z + Sn(a) * r, 1, B.W.spark, { dir: a + Math.PI, cone: .2, speed: r * 1.7, up: 2.4, g: -1, life: .7, size: .036, drag: .4 }); } if (Math.random() < dt * 9 * k) B.g.fx.shards(e.x + rand(-2, 2), .05, e.z + rand(-2, 2), 1, STONE[e.id], { speed: .4, up: 3.4, size: .08, life: .7 }); } };
