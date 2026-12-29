// Shared uniforms, tileable noise and the analytic SDF effect shaders (TSL -> WGSL on WebGPU, GLSL on WebGL2).
import { COLS, ROWS, STEP, X0, Z0 } from '../world/peak.js';
import * as THREE from 'three/webgpu';
import { Fn, If, select, texture, uniform, uniformArray, attribute, varying, vec2, vec3, vec4, float, uv, sin, cos, abs, length, atan, fract, floor, max, min, mix, smoothstep, step, clamp, exp, sqrt, pow, normalize, cross, dot, fwidth, dFdx, dFdy, cameraViewMatrix, cameraPosition, positionGeometry, mod, positionWorld, output } from 'three/tsl';
import { rng } from './util.js';

/* ---------- tileable noise: R fbm, G fbm (other seed), B cell distance, A white ---------- */
function buildNoise(N = 256) {
  const d = new Uint8Array(N * N * 4), lat = (s, n) => { const r = rng(s), a = new Float32Array(n * n).map(r); return (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, f = t => t * t * (3 - 2 * t), g = (i, j) => a[((j % n + n) % n) * n + (i % n + n) % n], U = f(u), V = f(v); return (g(X, Y) * (1 - U) + g(X + 1, Y) * U) * (1 - V) + (g(X, Y + 1) * (1 - U) + g(X + 1, Y + 1) * U) * V; }; };
  const oct = s => [4, 8, 16, 32, 64].map((n, i) => [lat(s + i, n), n, .5 ** (i + 1) * 1.03]), A = oct(11), B = oct(97), r = rng(5);
  const C = 9, pts = [...Array(C * C)].map((_, i) => [(i % C + r()) / C, ((i / C | 0) + r()) / C]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = (y * N + x) * 4, f = o => o.reduce((s, [l, n, a]) => s + l(u * n, v * n) * a, 0); let m = 9;
    for (const [a, b] of pts) { let dx = Math.abs(a - u), dy = Math.abs(b - v); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); m = Math.min(m, dx * dx + dy * dy); }
    d[i] = f(A) * 255; d[i + 1] = f(B) * 255; d[i + 2] = Math.min(255, Math.sqrt(m) * C * 230); d[i + 3] = r() * 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export const noiseTex = buildNoise();
/** The same noise, with the slope of its second channel along the light ready in the third: stone reads its grain once instead of twice. */
export const GRAIN = .588, grainTex = (() => { // seven octaves up from the eye's own scale, a metre and seven tenths before it comes round again: a small tile laid often reads as quilting
  const N = 512, lat = (s, n) => { const r = rng(s), a = new Float32Array(n * n).map(r), k = n / N, X = new Int32Array(N), U = new Float32Array(N); for (let x = 0; x < N; x++) { const u = x * k + .37, f = Math.floor(u), t = u - f; X[x] = f % n; U[x] = t * t * (3 - 2 * t); } return (x, y) => { const i = X[x], j = X[y], u = U[x], v = U[y], i1 = (i + 1) % n, j1 = (j + 1) % n; return (a[j * n + i] * (1 - u) + a[j * n + i1] * u) * (1 - v) + (a[j1 * n + i] * (1 - u) + a[j1 * n + i1] * u) * v; }; };
  const oct = s => [32, 64, 128, 256].map((n, i) => [lat(s + i, n), .5 ** (i + 1) * 1.066]), layer = O => { const o = new Float32Array(N * N); for (const [l, w] of O) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) o[y * N + x] += l(x, y) * w; return o; }, A = layer(oct(311)), B = layer(oct(397)), d = new Uint8Array(N * N * 4), at = (x, y) => B[((y + N) % N) * N + (x + N) % N];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, q = (at(x + 2, y - 3) + at(x + 2, y - 2) + at(x + 3, y - 3)) / 3; d[i * 4] = A[i] * 255; d[i * 4 + 1] = B[i] * 255; d[i * 4 + 2] = Math.max(0, Math.min(255, Math.round((B[i] - q) * 127.5 + 127.5))); d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; })();
export const nz = p => texture(noiseTex, p).level(float(0));

/** The mountain's heights (and how far off its paths one is) as a picture, so that marks on the ground can lie on a slope. Filled by world/frostspire.js. */
export const peakTex = new THREE.DataTexture(new Uint16Array(COLS * ROWS * 2), COLS, ROWS, THREE.RGFormat, THREE.HalfFloatType); peakTex.minFilter = peakTex.magFilter = THREE.LinearFilter; peakTex.generateMipmaps = false;
/** The painted ground, so that what is spilt on it can find the joints between the stones. The pictures are put in by world/environment.js once they are painted. */
const plain1 = () => { const t = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; };
export const LAND = { clearing: texture(plain1()), road: texture(plain1()), square: texture(plain1()), splat: texture(plain1()), size: uniform(1), town: uniform(new THREE.Vector2(1e4, 1e4)) };
/** 1 down in a joint between two stones, 0 on their backs and wherever nothing is paved. */
const jointAt = W => { const low = (h, a, b) => smoothstep(b, a, h), home = smoothstep(24.5, 22, length(W)), town = smoothstep(14, 11.5, length(W.sub(LAND.town))), way = smoothstep(.42, .56, LAND.splat.sample(W.div(LAND.size).add(.5)).level(0).r); return mix(max(low(LAND.road.sample(W.div(20).mul(1.07).add(.31)).level(1).a, .36, .56).mul(way), low(LAND.square.sample(W.div(20)).level(1).a, .36, .56).mul(town)), low(LAND.clearing.sample(W.div(60).add(.5)).level(1).a, .34, .58).mul(smoothstep(19, 16, length(W))), home).mul(indoors(W).oneMinus()); };
/** Where the corner of that picture lies: the steep worlds take turns to use it. */
export const peakO = uniform(new THREE.Vector2(X0, Z0));
export const TILE_PEAK = 20, peakH = p => texture(peakTex, vec2(p.x.sub(peakO.x).div(STEP).add(.5).div(COLS), peakO.y.sub(p.y).div(STEP).add(.5).div(ROWS))).level(0).r;
export const U = {
  sway: (o, y) => sin(U.time.mul(.93).add(o.x)).mul(.021).add(sin(U.time.mul(1.61).add(o.x)).mul(.007)).mul(y), // a hanging crown of candles, y below its hook
  houseTower: uniform(new THREE.Vector4()), // castles only: 1, level the back towers are capped at, the front ones, how much higher the near parapet may stand
  peak: uniform(0), // 1 while the hero walks the mountain's slopes
  lift: uniform(0), // how high above the ground the hero's floor is; the world sinks by that much, so all that lives stays near zero
  houseStone: uniform(new THREE.Color(0x6b5d52)), // what its walls are made of, all the way through
  house: uniform(new THREE.Vector4(0, 0, 0, 0)), houseTurn: uniform(new THREE.Vector4(1, 0, 0, 0)), houseCut: uniform(new THREE.Vector4(0, 99, 0, 0)), // the building the hero is in: middle and half size; cos, sin, -, how far eaves reach; storey floor, ceiling, how far opened
  blaze: uniformArray([0, 1, 2].map(() => new THREE.Vector4(0, 3, 0, 0)), 'vec4'), // the three nearest fires: where, how strong; worn stone mirrors them
  time: uniform(0),            // game time, slows with hit-stop
  player: uniform(new THREE.Vector3()),
  playerNdc: uniform(new THREE.Vector2()),
  elem: uniform(new THREE.Color(1, .4, .1)),
  push: uniformArray([...Array(8)].map(() => new THREE.Vector4(0, 0, .01, 0)), 'vec4'), // x, z, radius, strength: bends grass
  view: uniform(new THREE.Vector3(0, .766, .643)),
  spark: uniform(new THREE.Vector4(0, -99, 0, 0)), sparkC: uniform(new THREE.Color(0, 0, 0)), // brightest spell light: position, reach
  shift: uniform(new THREE.Vector4(0, 0, 0, 0)), // element change: a ring of light, x, z, radius, strength
  windDir: uniform(new THREE.Vector2(.93, .37)), // the way it blows
  bright: uniform(.15), // how light the country is all round: .15 at night in the wood, .9 on open snow
  wet: uniform(0), open: uniform(0), sky: uniform(new THREE.Color(.05, .06, .1)), // rain on the ground, how little leaf there is overhead, what the puddles mirror
  weather: uniform(new THREE.Vector4(0, 0, .3, 0)), // rain, snow, leaves, stars: 0..1
  stage: uniform(0),           // 1 while the four stand round the fire on the title
  flash: uniform(0),           // sheet lightning far away, 0..1
  beam: uniform(new THREE.Vector4(1, .8, .5, 0)), beamAt: uniform(new THREE.Vector2()), // light slanting through the air: colour, strength, and where the picture stands in the world
  lure: uniformArray([...Array(5)].map(() => new THREE.Vector4(0, 0, 1, 0)), 'vec4'), lureC: uniformArray([...Array(5)].map(() => new THREE.Vector4()), 'vec4'), // the nearest things of magic: x, z, 1/reach and the light they throw on all around them
  sunny: uniform(0),           // how much richer the light lies in the gaps between leaves and clouds; 0 on Low and Medium
  gust: uniform(0),            // a passing gust of wind, 0..1
  rim: uniform(new THREE.Color(.6, .55, .6)), // the light of the country as it catches on outlines: sun and sky together
  power: uniform(0)            // plaza rune brightness
};

/** Leafy shade drifting over everything the low sun touches: broad boughs with small moving gaps, projected along the light. */
/** Close to a lamp the eye adapts: what is lit past the knee is eased back under white, hue kept, so a face by the hearth stays a face. k: how much of it to apply. */
export const knee = (c, k = float(1), at = .5, room = .42) => { const l = max(max(c.r, c.g), c.b).max(1e-4), e = l.sub(at).max(0), to = float(at).add(float(1).sub(exp(e.div(-1.15))).mul(room)); return mix(c.rgb, c.rgb.mul(to.div(l).min(1)), step(at, l).mul(k)); };
/** 1 under the open roof of the house the hero is in: no leaf, drop or firefly belongs there. */
export const indoors = p => { const q = p.sub(U.house.xy); return step(abs(q.x.mul(U.houseTurn.x).sub(q.y.mul(U.houseTurn.y))), U.house.z.add(.3)).mul(step(abs(q.x.mul(U.houseTurn.y).add(q.y.mul(U.houseTurn.x))), U.house.w.add(.3))).mul(U.houseCut.z); };
export const canopy = Fn(([P]) => {
  const W = P.toVar(), n = drift(W).toVar(), c = vec3(1).toVar(); If(U.open.lessThan(1), () => { c.assign(shade(W, n)); });
  If(U.open.greaterThan(0), () => { c.assign(mix(c, mix(vec3(.6, .6, .92), vec3(1.24, 1.18, 1.1).mul(vec3(.3, .27, .24).mul(U.sunny).add(1)), smoothstep(.41, .6, n.x.mul(.72).add(n.y.mul(.28)))), U.open)); }); return c.mul(lures(W)); });
/** Wells, seats, lamps and crystals tint whatever stands near them, stone and cloth alike, as real lamps would, at the price of a few additions. */
const lures = W => { const c = vec3(1).toVar(); for (let i = 0; i < 5; i++) { const l = U.lure.element(i), v = W.xz.sub(l.xy).mul(l.z).toVar(), q = dot(v, v).toVar(); If(q.lessThan(1), () => { const k = sqrt(q).oneMinus(); c.addAssign(U.lureC.element(i).xyz.mul(k.mul(k)).mul(W.y.mul(-.16).add(1).max(.25))); }); } return c; }; // out of a lamp's reach it costs one comparison
/** Broad and fine leaf shade, sliding slowly; under open sky the same drift is cloud over the moon. */
const drift = W => { const q = W.xz.add(vec2(W.y.mul(.62), W.y.mul(-.42))).toVar(), o = vec2(0).toVar(); If(SHADE.on.greaterThan(.5), () => { o.assign(texture(SHADE.rt.texture, q.sub(SHADE.at).div(SHADE.span).add(.5)).level(float(0)).rg); }).Else(() => { o.assign(drifting(q)); }); return o; };
/** Everything in the game's own picture lies under the same leaves and clouds, so they are laid out once a frame on one sheet that all surfaces read. Title and cutscenes look further than the sheet reaches and work it out for themselves. */
export const SHADE = { on: uniform(0), at: uniform(new THREE.Vector2()), span: uniform(48), rt: new THREE.RenderTarget(768, 768, { depthBuffer: false, generateMipmaps: false }),
  draw(renderer, x, z, dist, on) {
    this.on.value = on ? 1 : 0; if (!on) return; const span = this.span.value = Math.ceil(dist * 1.7 + 4), px = span / 768; this.at.value.set(Math.round(x / px) * px, Math.round((z - dist * .07) / px) * px); this.quad ||= (() => { const m = new THREE.NodeMaterial(); m.depthTest = m.depthWrite = false; m.fragmentNode = vec4(drifting(uv().sub(.5).mul(this.span).add(this.at)), 0, 1); return new THREE.QuadMesh(m); })();
    const old = renderer.getRenderTarget(); renderer.setRenderTarget(this.rt); this.quad.render(renderer); renderer.setRenderTarget(old);
  } };
const drifting = q => { const t = U.time, sway = vec2(sin(t.mul(.6)).mul(.06), sin(t.mul(.47).add(1)).mul(.05)); return vec2(texture(noiseTex, q.mul(.03).add(vec2(t.mul(.0032), t.mul(.0014)))).level(float(0)).r, texture(noiseTex, q.add(sway.mul(3)).mul(vec2(.125, .16)).add(vec2(t.mul(.004), 0))).level(float(0)).g); };
const shade = (W, n) => { return mix(vec3(1.05, 1, .95), mix(vec3(.42, .39, .76), vec3(1.3, 1.15, .92).mul(vec3(.42, .33, .2).mul(U.sunny).add(1)), smoothstep(.44, .58, n.x.mul(.55).add(n.y.mul(.45)))), smoothstep(5, 11.5, length(W.xz)).mul(.55).add(.45)); }; // open in the arena, deep around its rim
/** One wind for everything that grows: broad waves rolling over the clearing along U.windDir, 0 in the lull and 1 on the crest. */
export const windAt = xz => { const T = U.time, D = U.windDir, q = dot(xz, D), k = texture(noiseTex, xz.mul(.0165).sub(D.mul(T.mul(.017)))).level(float(0)), n = k.r, m = k.g; return smoothstep(.25, 1, sin(q.mul(.46).sub(T.mul(2)).add(n.mul(6.5))).mul(.5).add(.5)).mul(smoothstep(.34, .6, m)); };
export const PREMULT = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, fog: false, toneMapped: true };
/** The same for spells. Over bright snow, light added to light is only white: there each spell covers what lies behind it instead, a little deeper and richer in colour, so its outline and its hue survive. */
export const SPELL = { ...PREMULT, outputNode: (() => { const k = smoothstep(.2, .9, U.bright), c = output.rgb, a = output.a, over = max(max(c.r, c.g), c.b).sub(a).clamp(0, 1), l = dot(c, vec3(.3, .55, .15)); return vec4(mix(vec3(l), c, k.mul(.4).add(1)).max(0).mul(k.mul(-.2).add(1)), a.add(a.oneMinus().mul(over).mul(k).mul(.82))); })() };

/** The star in the astral shrine, and what its violet and gold light adds to stone of colour `c` with normal `n`. */
export const SHRINE = { x: 120, y: 3.32, z: 45.4 };
const astralLight = Fn(([W, n, c]) => { const o = vec3(0).toVar(), D = vec3(SHRINE.x, SHRINE.y, SHRINE.z).sub(W).toVar(); If(dot(D, D).lessThan(90.25), () => { const d = length(D), k = smoothstep(9.5, 1, d).pow(2).mul(dot(n, D.div(d)).max(0).mul(.85).add(.15)).mul(sin(U.time.mul(1.9)).mul(.14).add(.95)), g = sin(atan(D.z, D.x).mul(3).add(U.time.mul(.4))).mul(.5).add(.5).mul(smoothstep(1.5, 5, d)); o.assign(mix(vec3(.62, .26, 1.5), vec3(1.5, .85, .32), g.mul(.75)).mul(c.add(.018)).mul(k).mul(1.9)); }); return o; });
/** The star over the town's fountain, and what its light does through moving water: a net of cyan and gold wandering over the stones round it. */
export const FOUNT = { x: 0, y: 4.08, z: 85.5 };
const fountLight = Fn(([W, n, c]) => { const o = vec3(0).toVar(), D = vec3(FOUNT.x, 2.2, FOUNT.z).sub(W).toVar(), d = length(D).toVar(); If(d.lessThan(8), () => {
  const T = U.time, q = W.xz.add(n.xz.mul(W.y.mul(.8))).mul(.16).toVar(), a = texture(noiseTex, q.add(vec2(T.mul(.012), T.mul(-.009)))).level(float(0)).r, b = texture(noiseTex, q.mul(1.23).add(vec2(T.mul(-.011), T.mul(.013))).add(.37)).level(float(0)).g, web = smoothstep(.075, 0, abs(a.sub(b))).pow(1.5), k = smoothstep(8, 1.5, d).pow(2), f = dot(n, D.div(d)).max(0).mul(.7).add(.3), g = sin(atan(D.z, D.x).mul(2).add(T.mul(.35))).mul(.5).add(.5).mul(.6);
  o.assign(mix(vec3(.08, .8, 1.35), vec3(1.5, .95, .35), g).mul(c.add(.012)).mul(k).mul(f).mul(web.mul(2.6).add(.55))); }); return o; });
/** Worn stone. Feet have polished what stands highest, in lanes and patches; joints and chipped places stay dull. It mirrors the nearest fires warm, and the moon behind the wood lays a cold edge on every shoulder turned away.
 *  n: the stone's own slope, h: its height (0 in the joint, 1 on top), k: how much of it is stone at all, g: its grain. */
const MOON = new THREE.Vector3(.34, .5, -.79).normalize();
export const polish = Fn(([W, n, h, k, g]) => { const o = vec3(0).toVar(); If(k.greaterThan(.01), () => {
  const wear = texture(noiseTex, W.xz.mul(.115)).level(float(1)), gloss = smoothstep(.36, .64, wear.r.mul(.7).add(wear.b.mul(.3))).mul(.75).add(.25).mul(smoothstep(.46, .74, h)).mul(g.sub(.5).mul(2.6).add(1).clamp(.25, 1.7)).mul(k).toVar(), V = U.view;
  for (let i = 0; i < 3; i++) { const b = U.blaze.element(i), D = b.xyz.sub(W).toVar(), d2 = dot(D, D).toVar(), L = D.div(sqrt(d2)).toVar(), s = dot(n, normalize(L.add(V))).max(0).toVar(); o.addAssign(vec3(1.25, .56, .2).mul(b.w).mul(smoothstep(110, 0, d2)).mul(s.pow(26).mul(.22).add(s.pow(110).mul(.5)))); }
  const m = dot(n, normalize(vec3(MOON).add(V))).max(0).toVar(), lee = dot(n, vec3(MOON)).sub(.42).max(0); o.addAssign(vec3(.36, .52, 1).mul(m.pow(70).mul(.17).add(lee.mul(.1)))); o.mulAssign(gloss);
}); return o; });
/** Light from the two great crystals of the world. */
export const shrineLight = (W, n, c) => astralLight(W, n, c).add(fountLight(W, n, c));

const TAU = 6.28318;
const rot = (p, a) => vec2(p.x.mul(cos(a)).sub(p.y.mul(sin(a))), p.x.mul(sin(a)).add(p.y.mul(cos(a))));
const line = (d, w, aa) => float(1).sub(smoothstep(w, w.add ? w.add(aa) : aa.add(w), abs(d))); // anti-aliased stroke
const fill = (d, aa) => float(1).sub(smoothstep(aa.negate(), aa, d));

/** Cheap 3D noise from two slices of the tileable 2D texture. */
const n3 = p => { const z = p.z.mul(7), f = floor(z), k = fract(z), o = q => q.mul(vec2(.371, .637)); return mix(nz(p.xy.add(o(vec2(f)))).r, nz(p.xy.add(o(vec2(f.add(1))))).r, k.mul(k).mul(k.mul(-2).add(3))); };
export const ridge = (n, w) => smoothstep(w, 0, abs(n.sub(.5)));
const seg2 = (q, a, b) => { const pa = q.sub(a), ba = b.sub(a), t = clamp(dot(pa, ba).div(dot(ba, ba).max(1e-4)), 0, 1); return length(pa.sub(ba.mul(t))); };

/* ---------- GROUND: telegraphs, shockwaves, sigils, vortices, scorch, frost ---------- */
export const G = { SHADOW: 0, CIRCLE: 1, CONE: 2, LINE: 3, WAVE: 4, SIGIL: 5, VORTEX: 6, FIRE: 7, FROST: 8, VOLT: 9, AIM: 10, GLOW: 11, LOCK: 12, METEOR: 13, RING: 14, DIAMOND: 15, DOTS: 16, BLOOD: 18, MELT: 19, GLASS: 20 };
export function groundMaterial() {
  const m = new THREE.MeshBasicNodeMaterial(SPELL);
  const a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), c = attribute('i2', 'vec4'), e = attribute('i3', 'vec4');
  const l = positionGeometry.xz.mul(a.zw), w = rot(l, b.x);
  { const at = vec2(w.x.add(a.x), w.y.add(a.y)), P = vec3(at.x, e.y.add(peakH(at).sub(peakH(a.xy)).mul(U.peak)), at.y); m.positionNode = P.add(normalize(cameraPosition.sub(P)).mul(U.bright.mul(.14).add(.1))); } // drawn a touch nearer the eye, so raised flagstones never swallow it
  const B = varying(b), C = varying(c), E = varying(e), S = varying(a.zw), P = varying(positionGeometry.xz), NB = [4, 5, 6].map(i => varying(attribute('i' + i, 'vec4')));
  /* Marks of one kind that touch are one: how far each reaches comes out of the ground (`lim`), so every mark can work out its neighbours' outlines as well as its own. D: how deep inside them all together, in metres; w: how much of this spot is this mark's to paint */
  const join = (q, dist, R, lim, need) => { const own = R.mul(lim).sub(dist).toVar(), sum = float(0).toVar(), take = float(0).toVar(); for (const n of NB) { const d = n.z.mul(lim).sub(length(q.sub(n.xy))), on = step(.01, n.z), k = d.sub(own); sum.addAssign(exp(k.mul(6).min(16)).mul(on)); take.addAssign(exp(k.mul(26).min(16)).mul(on).mul(need ? smoothstep(-.06, .04, d) : 1)); } return { D: own.add(sum.add(1).log().div(6)).toVar(), w: take.add(1).reciprocal().toVar() }; };
  m.colorNode = Fn(() => {
    const p = P.toVar(), b0w = rot(p.mul(S), B.x).add(varying(a.xy)), e0y = E.y, r = length(p).toVar(), gx0 = dFdx(P), gy0 = dFdy(P), un = p.div(r.max(1e-4)), aa = max(length(vec2(dot(un, gx0), dot(un, gy0))).mul(1.25), .0015).toVar(), ang = atan(p.y, p.x).toVar();
    const type = B.y, t = B.z, seed = B.w, col = C.rgb, A = C.a, T = U.time;
    const rgb = vec3(0).toVar(), al = float(0).toVar();
    const ax = fwidth(p.x).toVar(), ay = fwidth(p.y).toVar();
    // Shared telegraph look: dark wash, hatch, filling gauge, crisp hot rim
    const tele = (d, prog, da) => {
      const inside = fill(d, da), filled = inside.mul(float(1).sub(smoothstep(da.negate(), da, prog)));
      const front = line(prog, da.mul(1.5), da.mul(2)).mul(inside), rim = line(d.add(.022), float(.014), da);
      const hatch = smoothstep(.35, .5, abs(fract(p.x.mul(S.x).add(p.y.mul(S.y)).mul(1.6).sub(T.mul(.7))).sub(.5))).mul(inside).mul(.1);
      const edge = smoothstep(-.5, 0, d).mul(inside);
      rgb.assign(col.mul(filled.mul(.3).add(hatch).add(edge.mul(.22)).add(front.mul(1.1)).add(rim.mul(1.9))));
      al.assign(inside.mul(.26).add(rim.mul(.5)));
    };
    // distance to the nearest Voronoi edge: razor cracks for magma and ice
    const vor = q => { const c0 = floor(q), f0 = fract(q), d1 = float(9).toVar(), d2 = float(9).toVar(); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const o = vec2(a, b), h = fract(sin(vec2(dot(c0.add(o), vec2(127.1, 311.7)), dot(c0.add(o), vec2(269.5, 183.3)))).mul(4375.85)), l = length(o.add(h.mul(.86)).sub(f0)); d2.assign(min(d2, max(d1, l))); d1.assign(min(d1, l)); } return d2.sub(d1); };
    /* nothing fades like a sticker: age eats it grain by grain, the thin rim first and the thick heart last */ const worn = (t, n, d) => { const q = smoothstep(.62, 1, t).mul(1.5); return smoothstep(q.sub(.14), q, n.mul(.62).add(smoothstep(0, .4, d).mul(.62)).add(.14)); };
    If(type.lessThan(.5), () => { al.assign(exp(r.mul(r).mul(-3.6)).sub(.027).max(0).mul(.72).mul(smoothstep(1, .55, t))); })
      .ElseIf(type.greaterThan(19.5), () => { // lightning in snow: branching veins of dark blue glass, lit from inside while they are hot
        const W = b0w, Z = b0w.mul(.26), wq = nz(Z).rg.sub(.5), n = wq.x.add(.5), n2 = nz(Z.mul(2.7).add(wq.mul(.7))).g, arms = floor(fract(seed.mul(7)).mul(4)).add(3), e0 = abs(sin(ang.mul(arms.mul(.5)).add(seed.mul(23)).add(n.sub(.5).mul(4.6)).add(n2.sub(.5).mul(2.6)))).mul(r).mul(S.x).div(arms.mul(.5)), wd = r.oneMinus().max(0).mul(.19).mul(smoothstep(.02, .4, r).mul(.85).add(.15)), twig = smoothstep(.03, .012, abs(nz(W.mul(.3)).b.sub(.5))).mul(smoothstep(.8, .35, r)), c = max(smoothstep(wd, wd.mul(.55), e0), twig).mul(smoothstep(1, .8, r)).mul(smoothstep(.12, .42, r)), rim = smoothstep(wd.mul(2).add(.05), wd, e0).mul(smoothstep(.95, .6, r)).mul(smoothstep(.12, .42, r)).mul(c.oneMinus()), out = smoothstep(1, .75, t), hot = t.oneMinus().pow(16);
        rgb.assign(vec3(.004, .015, .06).add(vec3(.08, .2, .42).mul(smoothstep(.62, .75, n2))).add(vec3(.2, .8, 2.2).mul(hot)).mul(c).add(vec3(.03, .1, .24).add(vec3(.05, .4, 1.1).mul(hot)).mul(rim).mul(.6)).mul(out)); al.assign(c.mul(.93).add(rim.mul(.5)).mul(out).min(1));
      })
      .ElseIf(type.greaterThan(18.5), () => { // fire in snow: a pit down to the wet rock, glowing veins that die, a wall of slush round it
        const W = b0w, Z = b0w.mul(.24), wq = nz(Z).rg.sub(.5), n = nz(Z.mul(.5).add(.37)).g, n2 = nz(Z.mul(2.7).add(wq.mul(.7))).g, n3 = nz(W.mul(.95).add(wq.mul(1.3))).r, J = join(W, r.mul(S.x), smoothstep(0, .06, t).mul(smoothstep(.6, 1, t).mul(-.3).add(1)).mul(S.x), n.sub(.5).mul(.7).add(n2.sub(.5).mul(.4)).add(.66).clamp(.3, .86)), d = J.D.div(S.x.max(.6)), pit = smoothstep(.01, .14, d), slush = smoothstep(-.05, .02, d).mul(smoothstep(.2, .07, d)), out = smoothstep(1, .8, t).mul(J.w), hot = smoothstep(.42, 0, t), cell = nz(floor(W.mul(11)).div(97)).a, spark = step(.965, cell).mul(sin(T.mul(4).add(cell.mul(900))).mul(.5).add(.5).pow(3));
        const rock = mix(vec3(.009, .01, .014), vec3(.055, .058, .068), n3).add(vec3(.2, .3, .38).mul(smoothstep(.6, .72, n3.mul(.6).add(n2.mul(.4))))).add(vec3(2.4, .42, .025).mul(max(smoothstep(.022, .005, abs(n2.sub(.5))), smoothstep(.03, .008, abs(n3.sub(.5))).mul(.55)).mul(smoothstep(.36, .6, nz(Z.mul(1.6)).b))).mul(hot).mul(smoothstep(.02, .3, d))), ice = mix(vec3(.06, .17, .28), vec3(.62, .8, .92), n3.mul(smoothstep(.1, -.02, d)).mul(1.5).min(1)).add(spark.mul(2.2));
        rgb.assign(mix(rock, ice, slush).mul(max(pit, slush)).mul(out)); al.assign(max(pit.mul(.93), slush.mul(.85)).mul(out));
      })
      .ElseIf(type.lessThan(1.5), () => { tele(r.sub(.98), r.sub(t.mul(.98)), aa); })
      .ElseIf(type.lessThan(2.5), () => {
        const side = abs(ang).sub(E.x).mul(r); tele(max(r.sub(.98), side), r.sub(t.mul(.98)), aa);
      })
      .ElseIf(type.lessThan(3.5), () => {
        const thin = step(S.y, .5), ux = p.x.mul(S.x).add(seed.mul(31)), tear = nz(vec2(ux.mul(.11), seed)).r.sub(.5).mul(1.5).add(nz(vec2(ux.mul(.43), seed.add(.4))).g.sub(.5).mul(.75)).clamp(-.62, .62), d = max(abs(p.y.sub(tear.mul(thin))).sub(mix(float(.94), nz(vec2(ux.mul(.9), .7)).b.mul(.4).add(.08), thin)), abs(p.x).sub(.99)).toVar(); tele(d, p.x.mul(.5).add(.5).sub(t), max(ax, ay));
        const chev = fract(p.x.mul(S.x).mul(.45).sub(abs(p.y).mul(.35)).sub(T.mul(1.6)));
        const u = p.x.mul(.5).add(.5), back = t.sub(u), inn = fill(d, ay), run = fract(T.mul(1.35)), hot = smoothstep(.05, 0, abs(u.sub(run.mul(t)))).mul(step(u, t)).mul(run.oneMinus().mul(.6).add(.4)), wake = smoothstep(.34, 0, back).mul(step(0, back)); rgb.addAssign(col.mul(smoothstep(.86, .9, chev).mul(inn).mul(step(0, back).mul(.55).add(.2)))); rgb.addAssign(mix(col, vec3(1), .35).mul(wake.mul(wake).mul(.95).add(hot.mul(.55)).add(smoothstep(.014, .002, abs(back)).mul(1.5))).mul(inn)); rgb.addAssign(col.mul(line(p.x.sub(.965), float(.012), ax).mul(inn).mul(E.x).mul(1.6))); // the last: a bar where the way is shut
      })
      .ElseIf(type.lessThan(4.5), () => { // pressure front: razor leading edge, torn wake, radial dust streaks
        const R = t.oneMinus().pow(3).oneMinus().mul(.95), k = r.sub(R), dir = p.div(r.max(.001)); // a true circle; noise is sampled on the circle itself, so no angle ever wraps
        const st = nz(dir.mul(r.mul(.12).sub(t.mul(.16)).add(1.25)).add(seed)).g, fade = t.oneMinus().pow(1.6), w = t.oneMinus().mul(.016).add(.0025);
        const front = smoothstep(w.add(aa.mul(1.5)), w.mul(.3), abs(k)), halo = exp(k.mul(k).mul(-420)), wake = smoothstep(-.5, 0, k).mul(step(k, 0)).pow(2.2).mul(smoothstep(.42, .75, st));
        rgb.assign(mix(col, vec3(1), .45).mul(front).mul(E.x.mul(1.9).add(1.5)).add(col.mul(halo.mul(.5).add(wake.mul(1.1)))).mul(fade)); al.assign(wake.mul(.4).add(front.mul(.3)).add(smoothstep(-.2, -.03, k).mul(smoothstep(.0, -.02, k)).mul(E.x).mul(.5)).mul(fade));
      })
      .ElseIf(type.lessThan(5.5), () => { // engraved circle: strokes draw themselves on, glyphs are real line work
        const draw = smoothstep(0, .3, t), fade = smoothstep(1, .62, t), sc = smoothstep(-.25, .22, t), s = r.div(sc), q = rot(p, T.mul(.35).add(seed.mul(6))).div(sc), a2 = atan(q.y, q.x), q3 = rot(p, T.mul(-.6).add(seed)).div(sc), a3 = atan(q3.y, q3.x);
        const glow = (d, w) => smoothstep(aa.mul(1.3).add(w), float(w).mul(.5), d).add(exp(d.mul(-38)).mul(.22)), sweep = step(a2.div(TAU).add(.5), draw.mul(1.02)), sweep3 = step(a3.div(TAU).add(.5), draw.mul(1.02));
        const o = glow(abs(s.sub(.94)), .007).add(glow(abs(s.sub(.895)), .002)).add(glow(abs(s.sub(.7)), .004)).add(glow(abs(s.sub(.3)), .003)).mul(draw).mul(smoothstep(1, .985, r)).toVar(); // whole circles from the distance alone: they fade in, no angle, no seam
        const poly = (a0, n, rad) => { const h = Math.PI / n, w2 = mod(a0, 2 * h).sub(h); return abs(cos(w2).mul(s).sub(rad)); };
        o.addAssign(glow(poly(a3, 3, .35), .003).add(glow(poly(a3.add(Math.PI / 3), 3, .35), .003)).mul(step(s, .7)).mul(sweep3)); o.addAssign(glow(poly(a2.mul(1), 4, .212), .002).mul(step(s, .3)).mul(.7));
        const cell = a2.div(TAU).mul(20), id = floor(cell), gx = vec2(fract(cell).sub(.5).mul(s.mul(TAU / 20)), s.sub(.802)), h1 = nz(vec2(id.mul(.137).add(seed), .31)).a, h2 = nz(vec2(id.mul(.211).add(seed), .77)).a;
        const g1 = min(seg2(gx, vec2(0, -.06), vec2(0, .06)), min(seg2(gx, vec2(0, h1.mul(.1).sub(.03)), vec2(h2.sub(.5).mul(.12), h1.mul(.08).sub(.06))), seg2(gx, vec2(0, h2.mul(.1).sub(.05)), vec2(h1.sub(.5).mul(-.12), h2.mul(.1).sub(.02)))));
        o.addAssign(glow(g1, .004).mul(step(.7, s)).mul(step(s, .9)).mul(sweep)); const fine = step(.7, fract(a2.div(TAU).mul(90))).mul(step(.9, s)).mul(step(s, .932)).mul(.45).mul(sweep);
        const flick = nz(p.mul(.6).add(T.mul(.12))).r.mul(.7).add(.65), k = o.add(fine).mul(flick).mul(fade); rgb.assign(mix(col, vec3(1), o.min(1).mul(.18)).mul(k).mul(1.25).add(col.mul(exp(s.mul(s).mul(-3.2)).mul(.16).mul(fade)))); al.assign(k.mul(.25).min(.5).add(smoothstep(1, .7, s).mul(.22).mul(fade)));
      })
      .ElseIf(type.lessThan(6.5), () => { // accretion floor: thousands of thin filaments winding into the dark
        const env = smoothstep(0, .14, t).mul(smoothstep(1, .88, t)), lr = pow(r.max(.015), .38), lg = r.max(.015).log(), sw = ang.div(TAU).add(lg.mul(-.42)).sub(T.mul(.32));
        const wv = nz(vec2(sw.mul(2), lr.mul(.7).add(T.mul(.22)))).r, f1 = ridge(nz(vec2(sw.mul(3).add(wv.mul(.16)), lr.mul(1.5).add(T.mul(.35)))).r, .16), f2 = ridge(nz(vec2(sw.mul(7).add(wv.mul(.3)), lr.mul(2.6).add(T.mul(.6)))).g, .11);
        const arm = smoothstep(.36, .72, sin(sw.mul(TAU * 2)).mul(.28).add(wv)), edge = smoothstep(1, .55, r.add(wv.sub(.5).mul(.5))), inn = smoothstep(.62, .1, r), hole = smoothstep(.17, .1, r);
        const lava = step(col.b.mul(2), col.r), dust = arm.mul(.32).add(.07), fil = f1.mul(arm.mul(.8).add(.2)).mul(.9).add(f2.mul(.6).mul(arm)), deep = mix(mix(vec3(.1, .05, .42), vec3(.3, .02, .004), lava), col, smoothstep(.95, .4, r)), hotc = mix(col.mul(1.15), mix(vec3(1, .74, .95).mul(1.05), vec3(1.9, 1.15, .4), lava), inn.mul(inn));
        const glint = step(.965, nz(vec2(floor(sw.mul(90)).div(90), floor(lr.mul(40).add(T.mul(12))).div(40))).a).mul(edge);
        rgb.assign(deep.mul(dust).add(mix(deep, hotc, inn.add(f1.mul(.25)).min(1)).mul(fil).mul(inn.mul(.75).add(.7))).add(hotc.mul(glint).mul(.8)).mul(edge).mul(mix(hole.oneMinus(), hole.mul(1.6).add(1), lava)).mul(env)); al.assign(max(edge.mul(mix(float(.8), wv.mul(.7).add(.5), lava)).min(1), hole.mul(lava.oneMinus())).mul(env));
      })
      .ElseIf(type.lessThan(7.5), () => { // scorched crust, molten seams that cool from the rim inward
        const W0 = b0w, wp = W0.mul(.085), w1 = nz(wp).r, w2 = nz(wp.mul(2.6)).g, env = smoothstep(0, .05, t), limF = float(.66).add(nz(W0.mul(.115).add(.61)).b.sub(.5).mul(.7)).add(w2.sub(.5).mul(.55)).add(nz(W0.mul(.8)).g.sub(.5).mul(.2)).clamp(.3, .94), J = join(W0, r.mul(S.x), S.x.mul(smoothstep(.6, 1, t).mul(-.3).add(1)), limF), shape = smoothstep(0, S.x.mul(.2).min(.45), J.D).mul(smoothstep(1, .93, r)).mul(J.w); /* cracks and crust belong to the ground, so two burns side by side are one; how far it reached is its own */
        // Fissures, not a web: torn rays from the point of impact, a few warped main breaks whose width wanders to nothing, and stray hairlines
        const n3 = nz(W0.mul(.47)).r, pa = nz(W0.mul(.1).add(.3)).g, pb = nz(W0.mul(.16).add(.7)).r, rays = floor(fract(seed.mul(7)).mul(3)).add(3), blown = smoothstep(.3, .36, fract(seed.mul(3.7))), bendy = vec2(w1.sub(.5), w2.sub(.5)).mul(3.4).add(vec2(w2.sub(.5), n3.sub(.5)).mul(1.1)), cool = smoothstep(.12, .72, t), heat = smoothstep(1.1, .15, r.add(t.mul(.6)).add(w1.sub(.5).mul(.5)));
        const e0 = abs(sin(ang.mul(rays.mul(.5)).add(seed.mul(20)).add(w1.sub(.5).mul(7)).add(w2.sub(.5).mul(3.2)).add(n3.sub(.5).mul(.9)))).mul(r).mul(S.x).div(rays.mul(.5)), wd0 = r.oneMinus().max(0).pow(1.2).mul(pb.sub(.3).max(0)).mul(.34).mul(blown).mul(S.x.mul(.25).min(1)), e1 = vor(W0.mul(.6).add(bendy)), wd1 = pa.sub(.44).max(0).mul(1.1).mul(r.mul(-.8).add(1).max(0)), e2 = vor(W0.mul(1.45).add(bendy.mul(1.5)));
        const c0 = smoothstep(wd0, wd0.mul(.6), e0).mul(step(.006, wd0)), c1 = smoothstep(wd1, wd1.mul(.6), e1).mul(step(.01, wd1)), c2 = smoothstep(.04, .012, e2).mul(smoothstep(.54, .66, pb)).mul(.6), jt = jointAt(W0), run = jt.mul(smoothstep(.4, .56, pa.mul(.55).add(w2.mul(.45)))).mul(smoothstep(.8, .25, r.add(t.mul(.5)))), crack = max(max(max(c0, c1), c2), run.mul(.62)).mul(heat), heart = max(smoothstep(wd0.mul(.5), wd0.mul(.12), e0).mul(step(.03, wd0)), smoothstep(wd1.mul(.45), wd1.mul(.1), e1).mul(step(.05, wd1))).mul(smoothstep(.3, .7, heat)), rimD = max(smoothstep(wd0.mul(3).add(.16), wd0, e0), smoothstep(wd1.mul(2).add(.14), wd1, e1)).mul(.8).add(n3.sub(.3).mul(.5)).clamp(0, 1), pulse = sin(T.mul(2.4).add(w1.mul(9))).mul(.12).add(.95);
        rgb.assign(mix(vec3(.62, .012, .003), mix(vec3(1.7, .3, .012), vec3(.42, .012, .004), cool), smoothstep(.2, .7, crack)).mul(crack).mul(smoothstep(1, .66, t)).add(vec3(1, .72, .24).mul(2).mul(heart).mul(cool.oneMinus())).add(vec3(.075, .064, .067).mul(max(c0, c1)).mul(smoothstep(.5, .85, t))).mul(pulse).mul(shape).mul(env).add(vec3(.02, .012, .014).mul(shape))); const gone = worn(t, n3.mul(.6).add(w2.mul(.4)), J.D.div(S.x)); rgb.mulAssign(gone); al.assign(shape.mul(max(rimD, jt).mul(.4).add(.5)).mul(env).mul(gone));
      })
      .ElseIf(type.lessThan(8.5), () => { /* a skin of clear ice. Its cracks, clouds and glints belong to the ground and not to the mark, so two that touch are one sheet; only the outline and the blow that made it are its own */
        const Q = b0w, dir = p.div(r.max(.001)), a1 = nz(Q.mul(.045)).toVar(), a2 = nz(Q.mul(.17).add(a1.rg.mul(.3))).toVar(), a3 = nz(Q.mul(.62).add(a2.rg.mul(.22))).toVar(), wq = a1.rg.sub(.5).mul(1.5).add(a2.gb.sub(.5).mul(.7)).add(a3.rg.sub(.5).mul(.22));
        /* the outline: tongues that run out between the stones, edged with needles of rime. No two seeds agree */
        const nd = nz(dir.mul(1.25).add(r.mul(.05)).add(seed.mul(11))).b.sub(.5), nd2 = nz(dir.mul(3.1).add(r.mul(.09)).sub(seed.mul(13))).r.sub(.5), needle = smoothstep(.16, 0, abs(nd)).mul(.6).add(smoothstep(.14, 0, abs(nd2)).mul(.4)).toVar();
        const lim = float(.64).add(nz(Q.mul(.115).add(.37)).g.sub(.5).mul(.8)).add(a2.r.sub(.5).mul(.5)).add(a3.g.sub(.5).mul(.2)).clamp(.3, .9), J = join(Q, r.mul(S.x), t.oneMinus().pow(14).oneMinus().mul(smoothstep(.6, 1, t).mul(-.3).add(1)).mul(S.x), lim), d = J.D, reach = needle.mul(needle).mul(.12), rime = smoothstep(reach.negate(), reach.negate().mul(.35).add(.035), d).mul(smoothstep(1, .9, r)), melt = smoothstep(.45, 1, t), eaten = smoothstep(melt.mul(1.25).sub(.1), melt.mul(1.25), a2.r.mul(.62).add(a3.b.mul(.36)).add(.03)), live = mix(float(1), eaten, step(.45, t)).mul(smoothstep(1, .9, t)).mul(J.w), sheet = smoothstep(-.015, .07, d);
        /* what lies in it: long plates, a finer craze only where the ice is strained, clouds of air */
        const e1 = vor(Q.mul(.47).add(wq)).toVar(), e2 = vor(Q.mul(1.55).add(wq.mul(1.5))).toVar(), strain = smoothstep(.46, .64, a2.b).toVar(), w1 = a2.r.sub(.34).max(0).mul(.12).add(.006), c1 = smoothstep(w1, w1.mul(.25), e1).mul(smoothstep(.36, .5, a2.r)), c2 = smoothstep(.034, .006, e2).mul(strain).mul(.5), under = smoothstep(.2, 0, e1).mul(smoothstep(.36, .5, a2.r));
        /* the blow itself, on some of them: three to five torn rays that die before they reach the edge, from a point a little off the middle */
        const ct = p.sub(vec2(seed.mul(17).sin(), seed.mul(29).cos()).mul(.16)), cr = length(ct), rays = floor(fract(seed.mul(7)).mul(3)).add(3), ca = atan(ct.y, ct.x).mul(rays.mul(.5)).add(seed.mul(20)).add(a2.r.sub(.5).mul(3.6)).add(a3.g.sub(.5).mul(1.5)), er = abs(sin(ca)).mul(cr).mul(S.x).mul(.5), wr = float(.5).sub(cr).max(0).mul(.055).mul(S.x.min(2.4)), c0 = smoothstep(wr, wr.mul(.3), er).mul(step(.004, wr)).mul(step(.45, fract(seed.mul(3.7)))).mul(smoothstep(1.1, 1.7, S.x)).mul(smoothstep(.38, .5, a3.b));
        const crack = max(c0.mul(.85), max(c1.mul(.8), c2)).mul(sheet), cloud = smoothstep(.5, .78, a2.g.mul(.6).add(a3.r.mul(.4))), n = normalize(vec3(a3.r.sub(.5).mul(.34).add(a2.g.sub(.5).mul(.3)), 1, a3.g.sub(.5).mul(.34).add(a2.r.sub(.5).mul(.3)))), sheen = dot(n, normalize(vec3(-.06, 1, .1))).max(0).pow(2600), jt = jointAt(Q), cell = nz(floor(Q.mul(11)).div(97)).a, spark = step(.972, cell).mul(sin(T.mul(3).add(cell.mul(900))).mul(.5).add(.5).pow(4));
        const pale = mix(col, vec3(.8, .95, 1), .72), deepc = mix(vec3(.004, .03, .062), mix(vec3(.006, .05, .095), col.mul(.17), .5), a1.b.mul(.55).add(a2.r.mul(.45))).mul(under.mul(-.4).add(1)), edge = smoothstep(.2, .0, d).mul(a3.b.mul(.8).add(.2)).mul(needle.mul(.5).add(.5));
        rgb.assign(deepc.mul(jt.mul(-.6).add(1)).mul(sheet).add(pale.mul(cloud).mul(.045).mul(sheet)).add(pale.mul(crack).mul(.46)).add(pale.mul(edge).mul(rime).mul(.36)).add(vec3(.75, .95, 1).mul(sheen).mul(sheet).mul(.3)).add(spark.mul(sheet).mul(1.3)).mul(live)); al.assign(max(sheet.mul(float(.5).add(jt.mul(.24)).add(cloud.mul(.16)).add(under.mul(.16)).add(crack.mul(.2))), rime.mul(edge).mul(.42)).mul(live));
      })
      .ElseIf(type.lessThan(9.5), () => {
        const env = t.oneMinus(), fl = floor(T.mul(22)), n = nz(vec2(r.mul(.55), seed.add(fl.mul(.137)))).r.sub(.5), bent = nz(b0w.mul(.21).add(fl.mul(.031))).g.sub(.5), arms = floor(fract(seed.mul(7)).mul(5)).add(4), q = ang.add(n.mul(2.6)).add(bent.mul(2.4)).add(seed.mul(19)), idA = floor(q.div(TAU).mul(arms)), long = nz(vec2(mod(idA, arms).mul(.137), seed)).b.mul(1.1).add(.35);
        const sp = abs(fract(q.div(TAU).mul(arms)).sub(.5)).mul(r).mul(float(6.3).div(arms)), k = float(.012).div(sp.add(.012)).mul(smoothstep(1, .55, r.div(smoothstep(0, .2, t).max(.1)).div(long.min(1))));
        rgb.assign(col.mul(k.mul(k).mul(2.6)).mul(env)); al.assign(k.mul(k).mul(.4).mul(env).add(exp(r.mul(r).mul(-5)).mul(.35).mul(env)));
      })
      .ElseIf(type.lessThan(10.5), () => {
        // the mark of the pointer, measured in metres and drawn from distances alone, so it is equally sharp at any size: two hairlines, four chevrons that point inwards, a cut stone in the middle.
        // E.x: how far it is drawn together (0..1), seed: how brightly it flares
        const px = aa.div(1.25).mul(S.x).toVar(), w = r.mul(S.x).toVar(), hair = (d, h) => smoothstep(px.mul(.5).add(max(px.mul(.55), h)), max(px.mul(.55), h).sub(px.mul(.5)).max(0), abs(d)), pull = mix(float(1), float(.82), E.x);
        const lines = hair(w.sub(.55), .0065).add(hair(w.sub(.505), .003).mul(.6)).toVar(), q = rot(p, T.mul(.45)).mul(S.x), fold = vec2(max(abs(q.x), abs(q.y)), min(abs(q.x), abs(q.y))).toVar(), tip = pull.mul(.3);
        const wing = seg2(fold, vec2(tip, 0), vec2(tip.add(.085), .068)).sub(fold.x.sub(tip).mul(-.09).add(.0125).max(.003)), chev = smoothstep(px.mul(.6), px.mul(-.6), wing).toVar();
        const D = p.mul(S.x), stone = abs(D.x).add(abs(D.y)).sub(E.x.mul(.016).add(.07)), gem = smoothstep(px.mul(.8), px.mul(-.8), stone).toVar(), facet = mix(mix(float(.5), float(.85), step(0, D.x)), mix(float(.8), float(1.5), step(0, D.x.negate())), step(D.y, 0)), spark = smoothstep(.026, .008, abs(D.x).add(abs(D.y)));
        const gold = vec3(1, .88, .6), power = seed.mul(1.1).add(1), halo = exp(w.sub(.52).mul(9).pow(2).negate()).mul(.6).add(exp(w.mul(w).mul(-7))).mul(.35).mul(smoothstep(1, .8, r));
        rgb.assign(mix(col, gold, .45).mul(lines).mul(1.35).add(gold.mul(chev).mul(1.7)).add(mix(col, vec3(1), .35).mul(facet).mul(gem).mul(1.5)).add(vec3(1.2).mul(spark)).mul(power).add(col.mul(halo).mul(power))); al.assign(max(max(lines.mul(.6), chev.mul(.85)), gem.mul(.95)).add(smoothstep(.1, 0, abs(w.sub(.53))).mul(.07)).min(1));
      })
      .ElseIf(type.greaterThan(17.5), () => { /* blood: thrown, not stamped. A crooked little pool, streaks drawn out along the blow that swell to a drop at the far end, small drops flung past them; it runs down into the joints and shines while it is wet. E.x: 1 on snow */
        const h = k => fract(seed.mul(k).add(seed.mul(k * 1.7).sin().mul(3))), n1 = nz(b0w.mul(.16)).toVar(), n2 = nz(b0w.mul(.62)).toVar(), n3 = nz(b0w.mul(1.9)).toVar(), jt = jointAt(b0w).mul(E.x.oneMinus()).toVar(), warp = n1.rg.sub(.5).mul(.34).add(n2.gb.sub(.5).mul(.2)).add(n3.rb.sub(.5).mul(.05)), bend = h(9.7).sub(.5).mul(.5), q0 = p.add(vec2(.3, 0)), q = q0.add(warp).add(vec2(0, q0.x.mul(q0.x).mul(bend))).toVar(), wet = smoothstep(.8, .1, t), grow = smoothstep(0, .03, t).mul(.45).add(.55);
        const J = join(b0w, length(q0).mul(S.x), S.x.mul(grow), n1.g.sub(.5).mul(.3).add(n2.g.sub(.5).mul(.3)).add(.24), true), /* drip upon drip in one place must not fill the square it is drawn on: a small pool is held inside a crooked round */ small = smoothstep(.42, .26, S.x), hold = mix(float(1), smoothstep(.94, .6, length(p).add(n2.g.sub(.5).mul(.55)).add(n3.r.sub(.5).mul(.2))), small), D = max(J.D.div(S.x), float(.25).add(n2.g.sub(.5).mul(.3)).mul(grow).sub(length(q.mul(vec2(mix(.6, 1, h(3.1)), mix(1.5, 1, h(3.1))))))).toVar();
        for (let i = 0; i < 5; i++) { const a = h(11.3 + i * 5.9).sub(.5).mul(i < 2 ? .5 : 1.5), len = mix(.35, 1.12, h(17.1 + i * 3.7)).mul(grow), on = step(h(41.7), 1.05 - i * .17), ca = cos(a), sa = sin(a), u = q.x.mul(ca).add(q.y.mul(sa)), v = q.y.mul(ca).sub(q.x.mul(sa)).add(n2.r.sub(.5).mul(.09)), k = u.div(len).clamp(0, 1), w = mix(.095, .02, smoothstep(0, .6, k)).add(smoothstep(.7, 1, k).mul(h(23.9 + i * 2.3).mul(.05).add(.02))).mul(smoothstep(.3, .48, n3.g.add(k.oneMinus().mul(.3)))); D.assign(max(D, w.sub(length(vec2(u.sub(k.mul(len)).mul(.55), v))).mul(on).sub(on.oneMinus()))); }
        /* drops thrown past it, each drawn out the way it flew */
        const pol = vec2(length(q).mul(3.4), atan(q.y, q.x).mul(3.1)).add(seed.mul(40)), id = floor(pol), hh = fract(sin(vec2(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)))).mul(4375.85)), dl = fract(pol).sub(.5).sub(hh.sub(.5).mul(.5)), way = smoothstep(-.25, .8, q.x.div(length(q).max(.05))), dot0 = hh.x.mul(hh.x).mul(.2).add(.02).mul(way.mul(.9).add(.1)).sub(length(vec2(dl.x.mul(mix(1, .42, way)), dl.y.mul(length(q).add(.25))))).mul(.22); D.assign(max(D, dot0.sub(step(hh.y, .42)).sub(step(length(q), .2))));
        const d = D.add(jt.mul(smoothstep(-.1, .04, D)).mul(.045)).add(n3.g.sub(.5).mul(.016)).toVar(), soft = mix(aa.mul(1.2), float(.05), E.x), on = smoothstep(soft.mul(-.5), soft.mul(.5), d).mul(smoothstep(1, .93, max(abs(p.x), abs(p.y)))).mul(hold).mul(J.w).mul(worn(t, n3.r.mul(.6).add(n2.b.mul(.4)), d.mul(2))).toVar(), thick = max(smoothstep(0, .1, d), jt.mul(.9)).toVar(), lip = smoothstep(.035, .004, d).mul(on);
        /* the wet skin: flat as a mirror where it lies deep, drawn up at the lip; it holds lamps, spells, the moon and a pale strip of sky */
        const Nb = normalize(vec3(n2.g.sub(.5).mul(.36).add(n3.b.sub(.5).mul(.2)).sub(q.x.mul(lip).mul(1.4)), 1, n1.r.sub(.5).mul(.36).add(n3.g.sub(.5).mul(.2)).sub(q.y.mul(lip).mul(1.4)))), Wp = vec3(b0w.x, e0y, b0w.y), ls = U.spark.xyz.sub(Wp), ll = length(ls).max(.05), Hs = normalize(ls.div(ll).add(U.view)), Hm = normalize(normalize(vec3(-.62, 1, .42)).add(U.view)), R = Nb.mul(dot(Nb, U.view).mul(2)).sub(U.view), hs = max(dot(Nb, Hs), 0), hm = max(dot(Nb, Hm), 0);
        const shine = U.sparkC.mul(pow(hs, 260).mul(5).add(pow(hs, 16).mul(.16))).mul(smoothstep(U.spark.w, .5, ll)).add(vec3(1, .8, .62).mul(pow(hm, 420).mul(3.2).add(pow(hm, 60).mul(.2)))).add(mix(vec3(.05, .045, .1), vec3(.2, .2, .32), smoothstep(-.75, -.45, R.z)).mul(smoothstep(.45, .7, n2.b.mul(.5).add(n1.b.mul(.5)))).mul(.42));
        const body = mix(col.mul(1.8), col.mul(.42), thick); rgb.assign(body.mul(wet.mul(.45).add(.55)).add(shine.mul(wet).mul(thick.mul(.75).add(.25)).mul(E.x.mul(-.6).add(1))).mul(on)); al.assign(on.mul(mix(float(.8), float(.97), thick)));
        /* warm on snow: it melts itself a pit, dark and glassy down the side, with a glittering wet rim */
        const pit = smoothstep(-.17, .02, d.add(n3.r.sub(.5).mul(.07))).mul(E.x).mul(smoothstep(0, .1, t)).mul(smoothstep(1, .85, t)).mul(on.oneMinus()).mul(smoothstep(1, .8, max(abs(p.x), abs(p.y)))), deep = smoothstep(-.1, .0, d), gl = step(.95, nz(floor(b0w.mul(14)).div(97)).a).mul(1.2).add(pow(hm, 40).mul(.7)); rgb.addAssign(mix(vec3(.12, .25, .36), vec3(.05, .012, .024), deep).add(vec3(.8, .95, 1).mul(gl).mul(deep.oneMinus())).mul(pit).mul(.85)); al.assign(max(al, pit.mul(mix(float(.55), float(.9), deep))));
      })
      .ElseIf(type.greaterThan(15.5), () => { // from the boots to the mark: small beads that wander outward, brighter towards the end; E.x is how far along the line this piece begins
        const u = p.x.mul(.5).add(.5).mul(S.x.mul(2)), c0 = fract(u.add(E.x).sub(T.mul(1.6)).mul(2.6)).sub(.5).div(2.6), d = length(vec2(c0, p.y.mul(S.y))).sub(.036), a3 = max(ay.mul(S.y), .002).mul(1.2), k = smoothstep(a3, a3.negate(), d), edge = smoothstep(0, .1, u.add(E.x).sub(.5)), near = smoothstep(.05, .01, d);
        rgb.assign(mix(col, vec3(1), .3).mul(k).mul(1.35).mul(edge)); al.assign(max(k.mul(.55), near.mul(.07)).mul(edge));
      })
      .ElseIf(type.greaterThan(14.5), () => { // whoever is held: four corners of a diamond under the feet, drawn together as the hold tightens (E.x)
        const m = abs(p.x).add(abs(p.y)), o = E.x, side = abs(abs(p.x).sub(abs(p.y))), ad = max(ax.add(ay), .002), ln = (d, w) => smoothstep(ad.add(w), float(w).mul(.4), abs(d)), far = max(abs(p.x), abs(p.y)), beat = sin(T.mul(5)).mul(.012);
        const frame = ln(m.sub(float(.86).add(beat)), .016).mul(smoothstep(.3, .36, side)), inner = ln(m.sub(.7), .006).mul(smoothstep(.2, .12, side)), fang = fill(m.sub(.86).add(side.sub(.86).abs().mul(1.4)).sub(.1), ad).mul(step(.6, far)), k = max(max(frame, inner.mul(.8)), fang).toVar(), dark = smoothstep(.1, .02, abs(m.sub(.86))).mul(smoothstep(.24, .36, side));
        rgb.assign(mix(col, vec3(1), .5).mul(k).mul(1.9).mul(o)); al.assign(max(k.mul(.6), dark.mul(.07)).mul(o));
      })
      .ElseIf(type.greaterThan(12.5), () => { // where a falling rock will land: the true reach stands still, a burning ring closes on it, the middle fills up
        const R = float(.72), run = t.mul(t).mul(.35).add(t.mul(.65)), ring = mix(float(.97), R, run), dir = un, fl = nz(dir.mul(.42).add(seed).sub(dir.mul(T.mul(.5)))).r, fl2 = nz(dir.mul(1.1).add(seed).sub(dir.mul(T.mul(.9)))).g, open = smoothstep(0, .12, t), ln = (d, w) => smoothstep(aa.mul(1.3).add(w), float(w).mul(.4), abs(d));
        const rim = ln(r.sub(R), .009), rim2 = ln(r.sub(.655), .003).mul(.6), lead = ln(r.sub(ring), .007), lick = smoothstep(0, .02, r.sub(ring)).mul(smoothstep(fl.mul(.16).add(fl2.mul(.1)), 0, r.sub(ring))).mul(smoothstep(.98, .9, r)), full = smoothstep(run.mul(R), run.mul(R).sub(.03), r), front = exp(abs(r.sub(run.mul(R))).mul(-26)).mul(step(r, R));
        const a2 = ang.add(T.mul(.5)), cell = a2.div(TAU).mul(14), id = floor(cell), gx = vec2(fract(cell).sub(.5).mul(r.mul(TAU / 14)), r.sub(.58)), h1 = nz(vec2(id.mul(.137).add(seed), .31)).a, g1 = min(seg2(gx, vec2(0, -.045), vec2(0, .045)), seg2(gx, vec2(0, h1.mul(.07).sub(.03)), vec2(h1.sub(.5).mul(.11), h1.mul(.05).sub(.045)))), rune = smoothstep(aa.mul(1.3).add(.005), .002, g1).mul(step(abs(gx.y), .06)), heat = nz(p.mul(.5).add(seed).add(vec2(0, T.mul(.2)))).r;
        rgb.assign(mix(col, vec3(1, .8, .4), .6).mul(rim.mul(2).add(rim2).add(rune.mul(1.1)).add(lead.mul(2.2))).add(col.mul(full.mul(heat.mul(.75).add(.12)).add(front.mul(.85)).add(lick.mul(1.5)))).mul(open)); al.assign(max(full.mul(.34).add(rim.mul(.5)).add(rune.mul(.3)), max(lead.mul(.5), smoothstep(R.add(.01), R, r).mul(.2))).mul(open));
      })
      .ElseIf(type.greaterThan(11.5), () => { // target lock: broken outer ring, counter-turning inner ring, three fangs pointing in; E.x opens it
        const o = E.x, s = r.div(mix(float(1.35), float(1), o)), seg = abs(fract(ang.sub(T.mul(1.5)).div(TAU).mul(3)).sub(.5)), seg2 = abs(fract(ang.add(T.mul(2.4)).div(TAU).mul(6)).sub(.5)), ln = (d, w) => smoothstep(aa.mul(1.3).add(w), float(w).mul(.4), abs(d));
        const outer = ln(s.sub(.86), .018).mul(step(.1, seg)), inner = ln(s.sub(.62), .009).mul(step(.17, seg2)), fang = smoothstep(aa.mul(1.4), 0, seg.mul(TAU / 3).mul(s).sub(s.sub(.6).mul(.42))).mul(step(.6, s)).mul(step(s, .8)), k = max(max(outer, inner.mul(.7)), fang).toVar();
        rgb.assign(mix(col, vec3(1), .3).mul(k).mul(1.5).add(col.mul(exp(abs(s.sub(.86)).mul(-16))).mul(.14).mul(smoothstep(1, .9, r))).mul(o)); al.assign(max(k.mul(.5), smoothstep(.95, .8, s).mul(.16)).mul(o));
      })
      .Else(() => { const q = r.oneMinus().max(0), k = q.mul(q).mul(q.mul(-2).add(3)).mul(exp(r.mul(r).mul(-2.6))); rgb.assign(col.mul(k.mul(.55))); al.assign(0); });
    return vec4(rgb.mul(A).clamp(0, 24), al.mul(A).clamp(0, 1));
  })();
  return m;
}

/* ---------- SPRITES: projectiles, bolts, crystals, smoke ---------- */
export const S = { GLOW: 0, FIRE: 1, FLAKE: 2, ORB: 3, BOLT: 4, STAR: 5, SMOKE: 6, SLASH: 7, VOLT: 8, SPIKE: 9, FLAME: 10, THORN: 11, BOOM: 12, HOLE: 13, BEAM: 14, SEEK: 15, IMPLODE: 16 };
export function spriteMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({ ...SPELL, side: THREE.DoubleSide });
  const a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), c = attribute('i2', 'vec4'), e = attribute('i3', 'vec4');
  const P0 = positionGeometry.xy, side = normalize(cross(U.view, b.xyz.add(vec3(1e-4, 0, 0))));
  const at = a.xyz.add(b.xyz.mul(P0.x)).add(side.mul(a.w).mul(P0.y)).add(U.view.mul(.35)), W0 = varying(at), root = varying(a.xyz); m.positionNode = at;
  const P = varying(P0), Ty = varying(b.w), D = varying(c), C = varying(e), As = varying(length(b.xyz).div(a.w.max(.001)));
  m.colorNode = Fn(() => {
    const p = P.toVar(), x = p.x, y = p.y, r = length(p).toVar(), aa = max(fwidth(r), .003).toVar(), ay = max(fwidth(y), .003).toVar();
    const t = D.x, seed = D.y, A = D.z, prm = D.w, col = C.rgb, I = C.a, T = U.time;
    const rgb = vec3(0).toVar(), al = float(0).toVar(), hot = mix(col, vec3(1), .72).toVar();
    If(Ty.lessThan(.5), () => { const k = exp(r.mul(r).mul(-5)).sub(.0067).max(0); rgb.assign(col.mul(k).add(hot.mul(k.pow(5)).mul(1.3))); })
      .ElseIf(Ty.greaterThan(15.5), () => { // mini implosion: ring and streaks fall inward, then a violet-white snap
        const R = mix(float(.92), float(.05), smoothstep(0, .5, t)), a2 = atan(y, x).div(TAU).add(seed), n = nz(vec2(a2.mul(3), seed)).g, st = ridge(nz(vec2(a2.mul(8), seed.mul(2))).r, .08).mul(smoothstep(R.mul(1.05), R.mul(1.05).add(n.mul(.3)).add(.06), r).oneMinus()).mul(smoothstep(R.mul(.4), R, r)), ring = smoothstep(.07, .0, abs(r.sub(R))).mul(smoothstep(.55, .4, t)), snap = smoothstep(.36, .5, t).mul(smoothstep(1, .5, t)), core = exp(r.mul(r).mul(mix(float(-26), float(-70), t))).mul(snap), R2 = smoothstep(.45, 1, t).mul(.7), out = smoothstep(.035, 0, abs(r.sub(R2))).mul(smoothstep(1, .55, t)).mul(step(.45, t));
        rgb.assign(hot.mul(ring).mul(1.6).add(col.mul(st).mul(1.8)).add(hot.mul(core).mul(3.2)).add(mix(col, hot, .4).mul(out).mul(1.2)).mul(smoothstep(1, .9, r))); al.assign(max(smoothstep(R, R.mul(.3), r).mul(smoothstep(.5, .2, t)).mul(.6), core.mul(.3).min(1)));
      })
      .ElseIf(Ty.greaterThan(14.5), () => { // seeker: white-magenta heart in a well of indigo, two rune rings turning against each other
        const n = nz(rot(p, T.mul(2.6)).mul(.35).add(seed)).r.sub(.5), core = smoothstep(.3, .17, r.add(n.mul(.16))), heart = smoothstep(.17, .03, r), well = smoothstep(.72, .42, r.add(n.mul(.2)));
        const q = rot(p, T.mul(4).add(seed.mul(6))), q2 = rot(p, T.mul(-5.5)), a1 = atan(q.y, q.x), e1 = q2.mul(vec2(1, 2.7)), l2 = length(e1), arc = smoothstep(aa.mul(1.5).add(.03), .008, abs(r.sub(.6))).mul(step(.16, abs(fract(a1.div(TAU).mul(3)).sub(.5)))), tick = smoothstep(.09, .04, abs(fract(a1.div(TAU).mul(12)).sub(.5))).mul(smoothstep(.05, .035, abs(r.sub(.7)))), orbit = smoothstep(aa.mul(3).add(.03), .008, abs(l2.sub(.86)));
        rgb.assign(mix(vec3(1.25, .12, 1.05), vec3(1.9, 1.7, 2), heart).mul(core).mul(1.5).add(vec3(.012, .004, .05).mul(well)).add(mix(col, vec3(1), .35).mul(arc.add(tick.mul(.6))).mul(1.5)).add(hot.mul(orbit).mul(.9)).add(col.mul(exp(r.mul(r).mul(-5)).sub(.0067).max(0)).mul(.28))); al.assign(max(well.mul(.86), arc.mul(.5)));
      })
      .ElseIf(Ty.lessThan(1.5), () => {
        const wv = nz(vec2(x.mul(.5).add(T.mul(1.5)).add(seed), y.mul(.4).add(seed.mul(3)))).g.sub(.5), Y = y.add(wv.mul(smoothstep(.45, -.9, x)).mul(.55)), n1 = nz(vec2(x.mul(.3).add(T.mul(1.9)).add(seed), Y.mul(.62).add(seed))).r, n2 = nz(vec2(x.mul(.62).add(T.mul(2.8)).add(seed.mul(2)), Y.mul(1.25))).g, hx = x.sub(.5), tail = smoothstep(.5, -1, x);
        const w = mix(smoothstep(-1.1, .5, x).mul(.5), sqrt(max(float(1).sub(hx.div(.36).mul(hx.div(.36))), .0001)).mul(.5), step(.5, x));
        const k = float(1).sub(abs(Y).div(w.max(.02))).sub(tail.mul(n1.sub(.2)).mul(1.5)).sub(tail.mul(tail).mul(n2.sub(.3)).mul(1.1)).sub(n2.sub(.5).mul(.3));
        const edge = smoothstep(1, .8, abs(x)).mul(smoothstep(1, .8, abs(y))), body = smoothstep(.02, .14, k).mul(edge), core = smoothstep(.45, .95, k.add(n2.sub(.5).mul(.3)));
        const st = strands(Y.mul(.9), x.mul(-.6), seed.mul(5)), h = k.mul(.85).add(st.x.mul(.28)).sub(st.y.mul(.3)).sub(tail.mul(.2)); rgb.assign(mix(mix(mix(vec3(.62, .012, .003), vec3(1.25, .15, .008), smoothstep(.12, .42, k)), vec3(1, .72, .24).mul(1.8), smoothstep(.62, .74, core)), pyre(h), PYRE).mul(body)); al.assign(body.mul(.8));
      })
      .ElseIf(Ty.lessThan(2.5), () => { // snowflake: six barbed arms, turning and glinting
        const q = rot(p, T.mul(seed.sub(.5).mul(5)).add(seed.mul(20))), a6 = abs(fract(atan(q.y, q.x).div(TAU).mul(6).add(.5)).sub(.5)).mul(TAU / 6), along = cos(a6).mul(r), off = sin(a6).mul(r), arm = smoothstep(.1, .03, off).mul(step(along, .9)), barb = smoothstep(.07, .02, abs(along.sub(off.mul(.6)).sub(.55))).add(smoothstep(.06, .02, abs(along.sub(off.mul(.6)).sub(.3)))).mul(step(off, .26)), k = max(arm, barb.min(1)).mul(smoothstep(1, .85, r)).mul(smoothstep(1, .55, t)), glint = sin(T.mul(13).add(seed.mul(50))).mul(.5).add(.5).pow(4);
        rgb.assign(mix(col, vec3(1), .6).mul(k).mul(glint.mul(1.8).add(.6))); al.assign(k.mul(.35));
      })
      .ElseIf(Ty.lessThan(3.5), () => { // arcane orb with orbiting rings
        const n = nz(rot(p, T.mul(2.4)).mul(.4).add(seed)).r, core = smoothstep(.42, .2, r.add(n.sub(.5).mul(.22))), q = rot(p, T.mul(3).add(seed)), q2 = rot(p, T.mul(-2.3).add(seed));
        const o = line(length(q.mul(vec2(1, 2.6))).sub(.72), float(.035), aa.mul(2.4)).add(line(length(q2.mul(vec2(2.6, 1))).sub(.72), float(.035), aa.mul(2.4)));
        rgb.assign(mix(col.mul(1.1), hot.mul(2), smoothstep(.3, .05, r)).mul(core).add(col.mul(o).mul(1.5)).add(col.mul(exp(r.mul(r).mul(-6)).sub(.0025).max(0)).mul(.6))); al.assign(max(core.mul(.7), smoothstep(.72, .3, r).mul(.5)));
      })
      .ElseIf(Ty.lessThan(4.5), () => { // multi-strand jagged lightning
        const fl = floor(T.mul(26)).mul(.173).add(seed), env = sin(x.mul(.5).add(.5).mul(3.1416)).pow(.55), u = x.mul(As).mul(.055), k = float(0).toVar();
        for (let i = 0; i < 3; i++) {
          const o = nz(vec2(u.add(i * .31), fl.add(i * .37))).r.sub(.5).mul(1.5).add(nz(vec2(u.mul(4).add(i * .2), fl.add(i * .11))).g.sub(.5).mul(.6));
          k.addAssign(float(i ? .012 : .03).div(abs(y.sub(o.mul(env).mul(i ? 1.35 : .8))).add(.012)).pow(1.5).mul(i ? .5 : 1));
        }
        { // a thin filament coiling round the main strand: bright in front of it, dim behind
          const o = nz(vec2(u, fl)).r.sub(.5).mul(1.5).add(nz(vec2(u.mul(4), fl.add(0))).g.sub(.5).mul(.6)), ph = x.mul(As).mul(1.15).sub(T.mul(46)).add(seed.mul(30)), jit = nz(vec2(u.mul(11).add(.4), fl.mul(2.3))).r.sub(.5).mul(.42), yy = o.mul(env).mul(.8).add(sin(ph).mul(.3).add(jit).mul(env));
          k.addAssign(float(.011).div(abs(y.sub(yy)).add(.011)).pow(1.6).mul(cos(ph).mul(.5).add(.95)).mul(prm));
        }
        const f = t.oneMinus().pow(1.4), ed = smoothstep(1, .6, abs(y)); rgb.assign(mix(col, vec3(1), smoothstep(1.3, 3.6, k)).mul(k).mul(f).mul(ed)); al.assign(max(k.mul(.18), smoothstep(.05, .5, k).mul(.42)).mul(f).mul(ed).min(.65));
      })
      .ElseIf(Ty.lessThan(5.5), () => { // impact: needle streaks of uneven length over a collapsing flash
        const a2 = atan(y, x).div(TAU).add(seed), n = nz(vec2(a2.mul(3), seed.mul(3.1))).g, fine = ridge(nz(vec2(a2.mul(9), seed)).r, .09), R = t.oneMinus().pow(4).oneMinus(), len = n.mul(1.15).add(.12).mul(R), head = r.div(len.max(.05));
        const st = fine.mul(smoothstep(1, .72, head)).mul(smoothstep(t.mul(1.25).sub(.35), t.mul(1.25), head)).mul(smoothstep(.96, .7, r)), fl = exp(r.mul(r).mul(t.mul(-60).sub(16))).mul(t.oneMinus().pow(2)), ring = smoothstep(.05, 0, abs(r.sub(R.mul(.6)))).mul(t.oneMinus().pow(3)).mul(.35);
        rgb.assign(mix(col.mul(1.9), hot.mul(2.2), smoothstep(.75, .1, head)).mul(st).add(hot.mul(fl).mul(1.3)).add(col.mul(ring).mul(1.4))); al.assign(fl.mul(.25));
      })
      .ElseIf(Ty.lessThan(6.5), () => {
        const n = nz(rot(p, seed.mul(9).add(t)).mul(.24).add(vec2(seed, t.mul(.18)))).r, k = smoothstep(.95, .2, r.add(n.sub(.42).mul(1.3)).add(t.mul(.35))).mul(t.oneMinus()).mul(smoothstep(0, .1, t));
        rgb.assign(col.mul(k).mul(float(.65).add(y.mul(.25)).add(n.mul(.3)))); al.assign(k.mul(.8));
      })
      .ElseIf(Ty.lessThan(7.5), () => { // crescent slash, sweeps with t
        const R = r.sub(.72), a2 = atan(y, x), sweep = smoothstep(-1.7, 1.7, a2), th = sin(sweep.mul(3.1416)).mul(.2).mul(t.oneMinus()), n = nz(vec2(a2.mul(.5), r.mul(.8).sub(T))).r;
        const k = smoothstep(th.add(.02), th.mul(.2), abs(R).add(n.mul(.05))).mul(step(abs(a2), 1.6)).mul(smoothstep(sweep.sub(.25), sweep, t.mul(2.4))).mul(t.oneMinus());
        rgb.assign(mix(col, hot, k).mul(k).mul(2)); al.assign(k.mul(.5));
      })
      .ElseIf(Ty.lessThan(8.5), () => { // crackling volt orb
        const fl = floor(T.mul(24)).mul(.19).add(seed), a2 = atan(y, x), n = nz(vec2(a2.div(TAU).mul(2), fl)).r, k = float(.05).div(abs(r.sub(n.mul(.55).add(.18))).add(.035)).pow(1.3).mul(smoothstep(1, .6, r)), core = smoothstep(.3, .08, r);
        rgb.assign(mix(col, vec3(1), smoothstep(.6, 1.4, k)).mul(k).add(hot.mul(core).mul(1.8))); al.assign(core.mul(.5));
      })
      .ElseIf(Ty.lessThan(9.5), () => { // crystal spike, x runs base to tip
        const u = x.mul(.5).add(.5), g = smoothstep(0, .1, t), w = min(u.oneMinus().mul(1.15), float(.62)).mul(.9), d = abs(y).sub(w), cut = step(u, g), body = fill(d, ay.mul(1.5)).mul(cut).mul(smoothstep(0, .06, u));
        const facet = step(y.sub(.08), u.mul(-.25).add(.15)).mul(.3).add(step(y.add(.35), u.mul(.3)).mul(.2)).add(.28), rim = line(d.add(.045), float(.035), ay).mul(cut), f = smoothstep(1, .75, t);
        rgb.assign(mix(col.mul(.75), vec3(.7, .93, 1), u.mul(u).mul(.7)).mul(facet).mul(.95).mul(body).add(mix(col, vec3(1), .45).mul(rim).mul(.5)).mul(f)); al.assign(body.mul(.93).mul(f));
      })
      .ElseIf(Ty.lessThan(10.5), () => { // living flame, x points up
        const u = x.mul(.5).add(.5), rise = T.mul(1.15).add(seed.mul(7)), n1 = nz(vec2(y.mul(.2).add(seed), u.mul(.34).sub(rise.mul(.62)))).r, sway = sin(u.mul(5.2).sub(rise.mul(5.5))).mul(.17).add(n1.sub(.5).mul(1.15)).mul(u), Y = y.add(sway);
        const tw = Y.add(u.mul(.35)), n2 = nz(vec2(tw.mul(.46).add(seed.mul(3)), u.mul(.5).sub(rise))).g, n3f = nz(vec2(tw.mul(1.05).sub(seed), u.mul(.95).sub(rise.mul(1.7)))).r, turb = n2.mul(.64).add(n3f.mul(.36));
        const w = smoothstep(0, .16, u).mul(.32).add(.3).mul(u.oneMinus().max(0).pow(.62)), k = float(1).sub(abs(Y).div(w.max(.02))), age = smoothstep(.5, 1, t).mul(.55).add(smoothstep(.1, 0, t).mul(step(1e-4, t)).mul(.35));
        const v = k.mul(.62).add(turb.mul(.62)).sub(u.mul(.3)).sub(age).add(.06), cutE = smoothstep(0, .05, u).mul(smoothstep(1, .93, abs(y))), body = smoothstep(.45, .52, v).mul(cutE), smokeE = smoothstep(.36, .43, v).mul(smoothstep(.4, .75, u)).mul(cutE);
        // Three flat tones with crisp borders: gold heart, vermilion body, charred tips
        const heat = v.sub(.45).mul(1.7).add(u.oneMinus().mul(.62)), gold = smoothstep(.8, .88, heat).mul(smoothstep(.5, .26, u)), hotO = smoothstep(.44, .6, heat), ember = smoothstep(.3, .1, heat.add(u.oneMinus().mul(.2)));
        const tone = mix(mix(mix(vec3(.6, .008, .002), vec3(1.25, .13, .005), hotO), vec3(1, .66, .16).mul(1.5), gold), vec3(.024, .003, .0015), ember);
        const st = strands(tw.mul(.8), u, seed.mul(5)), h = heat.mul(.86).add(st.x.mul(.3)).sub(st.y.mul(.42)).sub(.14), soft = smoothstep(.42, .62, v.sub(st.y.mul(.1)).add(st.x.mul(.05))).mul(cutE); rgb.assign(mix(tone.mul(body), pyre(h).mul(soft), PYRE).add(vec3(.024, .004, .002).mul(smokeE.mul(body.oneMinus())))); al.assign(max(mix(body.mul(.94), soft.mul(smoothstep(-.1, .5, h).mul(.35).add(.5)), PYRE), smokeE.mul(mix(float(.7), float(.42), PYRE))));
      })
      .ElseIf(Ty.greaterThan(13.5), () => { // light shaft, x points up
        const u = x.mul(.5).add(.5), n = nz(vec2(y.mul(.35).add(seed), u.mul(.12).sub(T.mul(.12)))).r, n2 = nz(vec2(y.mul(1.1).add(seed), u.mul(.1).add(T.mul(.05)))).g, env = smoothstep(0, .1, t).mul(t.oneMinus().pow(1.4)), k = exp(y.mul(y).mul(-4.5)).sub(.011).max(0).mul(u.oneMinus().max(0).pow(1.7)).mul(smoothstep(0, .06, u)).mul(n.mul(.8).add(ridge(n2, .12).mul(.8)).add(.1));
        rgb.assign(mix(col, vec3(1), u.oneMinus().pow(6).mul(.5)).mul(k).mul(env).mul(1.25));
      })
      .ElseIf(Ty.greaterThan(12.5), () => { // black hole: shadow, photon ring, tilted disc with a beamed bright side
        const env = smoothstep(0, .16, t).mul(smoothstep(1, .93, t)), hs = env.mul(.235), hole = smoothstep(hs.add(aa), hs.sub(aa), r), q = rot(p, float(-.16)), e2 = vec2(q.x, q.y.mul(3.6)), er = length(e2), ea = atan(e2.y, e2.x).div(TAU);
        const den = r2 => smoothstep(.27, .36, r2).mul(smoothstep(1, .46, r2)), fil = (r2, a0) => { const sp = a0.sub(T.mul(.55)).add(r2.mul(.9)); return ridge(nz(vec2(sp.mul(2), r2.mul(2.3))).r, .24).mul(.75).add(ridge(nz(vec2(sp.mul(5), r2.mul(4))).g, .15).mul(.6)).add(.22); };
        const beam = q.x.mul(-1).add(1).max(.02).pow(1.6), disc = den(er).mul(fil(er, ea)).mul(beam), front = step(q.y, 0).mul(disc), back = step(0, q.y).mul(disc).mul(hole.oneMinus()), lens = smoothstep(.13, 0, abs(r.sub(hs.mul(1.42)))).mul(smoothstep(-.25, .5, q.y.div(r.max(.05)))).mul(fil(r.mul(1.4), atan(q.y, q.x).div(TAU))).mul(beam);
        const ph = smoothstep(aa.mul(1.5).add(.012), 0, abs(r.sub(hs.mul(1.07)))), tone = smoothstep(.95, .32, er), em = v => mix(mix(vec3(.22, .07, .75), col.mul(1.35), tone), vec3(1, .8, .78).mul(1.35), smoothstep(.7, 1.9, v).mul(tone)).mul(v);
        const see = unveil(W0, root); rgb.assign(em(back.add(lens.mul(1.1))).mul(hole.oneMinus()).add(em(front).mul(1.25)).add(mix(col, vec3(1), .75).mul(ph).mul(1.5)).add(col.mul(exp(r.mul(r).mul(-5)).sub(.0067).max(0)).mul(hole.oneMinus()).mul(.4)).mul(env).mul(see)); al.assign(max(hole, front.mul(.75).min(.9)).mul(env).mul(see));
      })
      .ElseIf(Ty.greaterThan(11.5), () => { // raymarched blast: burning gas rolling over into smoke
        const R = t.oneMinus().pow(3).oneMinus().mul(.5).add(.2), dn = float(1).toVar(), acc = vec3(0).toVar(), jit = fract(sin(dot(p, vec2(127.1, 311.7))).mul(4375.5)), smoke = col.mul(.07).add(vec3(.035, .028, .04)), hc = mix(col, vec3(1, .74, .36), .55).mul(1.45);
        for (let i = 0; i < 8; i++) {
          const z = float(.78 - i * .195).sub(jit.mul(.19)), q = vec3(x, y, z), l = length(q), n = n3(q.mul(vec3(.34, .34, .1)).add(vec3(seed, seed.mul(1.7).sub(t.mul(.16)), t.mul(.12).add(seed)))), m = n3(q.mul(vec3(.95, .95, .2)).add(vec3(seed.mul(2), t.mul(-.3), 0)));
          const den = smoothstep(0, .3, R.sub(l).add(n.sub(.5).mul(1.15)).add(m.sub(.5).mul(.4))).mul(smoothstep(1, .86, l)), ht = R.mul(1.35).sub(l).add(n.sub(.45).mul(1.5)).sub(t.mul(1.5)).add(.36), a0 = den.mul(smoothstep(1, .35, t)).mul(.5);
          const lit = smoke.mul(z.mul(.6).add(y.mul(.5)).add(1.2)), em = mix(mix(lit, col.mul(.95), smoothstep(-.02, .28, ht)), hc, smoothstep(.28, .8, ht)); acc.addAssign(em.mul(a0).mul(dn)); dn.mulAssign(a0.oneMinus());
        }
        rgb.assign(acc.mul(1.02)); al.assign(dn.oneMinus());
      })
      .Else(() => { // hostile thorn bolt: dark heart, bright shell
        const d = length(vec2(x.mul(mix(float(.75), float(1.25), step(0, x))), y.mul(1.7))).sub(.52), n = nz(vec2(x.mul(.4).add(T), y.mul(.4).add(seed))).r;
        const body = fill(d, aa.mul(2)), rim = line(d.add(.06), float(.07), aa.mul(2)), tail = smoothstep(-1, 0, x).mul(step(x, .1)).mul(exp(y.mul(y).mul(-16))).mul(n);
        rgb.assign(mix(col, vec3(1), .3).mul(rim).mul(1.15).add(col.mul(tail).mul(1.4)).add(col.mul(exp(r.mul(r).mul(-4)).sub(.019).max(0)).mul(.5))); al.assign(body.mul(.95));
      });
    return vec4(rgb.mul(I).mul(A).clamp(0, 24), al.mul(A).clamp(0, 1));
  })();
  return m;
}

/* ---------- PARTICLES: closed-form ballistics with bounces, evaluated entirely in the vertex shader ---------- */
const flight = Fn(([p0, v, age, g, e]) => { // returns y after up to three analytic bounces
  const vy = v.y.toVar(), h = p0.y.max(.03), g2 = g.max(.01), disc = sqrt(vy.mul(vy).add(g2.mul(2).mul(h))), t = age.toVar(), y = float(0).toVar();
  const t0 = vy.add(disc).div(g2);
  If(g.lessThan(.02), () => { y.assign(h.add(vy.mul(age))); })
    .ElseIf(t.lessThan(t0), () => { y.assign(h.add(vy.mul(t)).sub(g2.mul(.5).mul(t).mul(t))); })
    .Else(() => {
      t.subAssign(t0); vy.assign(disc.mul(e));
      for (let i = 0; i < 3; i++) {
        const dur = vy.mul(2).div(g2), inside = step(0, t).mul(step(t, dur));
        y.addAssign(vy.mul(t).sub(g2.mul(.5).mul(t).mul(t)).mul(inside)); t.subAssign(dur); vy.mulAssign(e);
      }
    });
  return y.max(.03);
});
const partAttr = () => [attribute('i0', 'vec4'), attribute('i1', 'vec4'), attribute('i2', 'vec4'), attribute('i3', 'vec4')];
const partPos = (a, b, d, age) => { const k = d.z.max(.01), s = float(1).sub(exp(age.mul(k).negate())).div(k); return vec3(a.x.add(b.x.mul(s)), flight(a.xyz, b.xyz, age, d.x, d.y), a.z.add(b.z.mul(s))); };

export function emberMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({ ...SPELL, side: THREE.DoubleSide }), [a, b, c, d] = partAttr();
  const age = U.time.sub(a.w), k = age.div(b.w), live = step(0, age).mul(step(k, 1));
  const pos = partPos(a, b, d, age), prev = partPos(a, b, d, max(age.sub(.035), 0)), dir = pos.sub(prev).add(vec3(1e-4, 0, 0)), len = length(dir), ax = dir.div(len);
  const side = normalize(cross(U.view, ax)), sz = c.w.mul(k.oneMinus().pow(.6)).mul(live);
  const kind = d.w, mote = step(.5, kind), speed = len.div(.035), pace = mix(speed.mul(1.35).clamp(1.5, 13), float(1), mote), fast = smoothstep(.9, 2.4, pace).mul(mote.oneMinus()), flat = normalize(cross(U.view, vec3(0, 1, 0))), rise = cross(flat, U.view), sw = a.w.mul(37).add(age.mul(b.w.mul(3).add(1).fract().sub(.5).mul(3))), ex = mix(ax, flat.mul(cos(sw)).add(rise.mul(sin(sw))), mote), ey = mix(side, rise.mul(cos(sw)).sub(flat.mul(sin(sw))), mote); // length = size x speed, down to a round dot when it has all but stopped
  m.positionNode = pos.add(ex.mul(positionGeometry.x).mul(sz).mul(pace)).add(ey.mul(positionGeometry.y).mul(sz).mul(mix(float(1), float(.42), fast))).add(U.view.mul(.2));
  const P = varying(positionGeometry.xy), C = varying(c.rgb), K = varying(k), Q = varying(vec2(fast, kind));
  m.colorNode = Fn(() => { const kd = Q.y, an = atan(P.y, P.x), rr = length(P), six = abs(mod(an.add(Math.PI / 6), Math.PI / 3).sub(Math.PI / 6)), F = vec2(cos(six).mul(rr), sin(six).mul(rr)), barb = abs(F.y.sub(F.x.sub(.42).max(0).mul(.9))).add(step(F.x, .42).mul(9)).add(step(.66, F.x).mul(9)), barb2 = abs(F.y.sub(F.x.sub(.2).max(0).mul(.9))).add(step(F.x, .2).mul(9)).add(step(.38, F.x).mul(9)), flake = max(smoothstep(.075, .02, F.y).mul(smoothstep(.96, .8, rr)), max(smoothstep(.08, .02, barb), smoothstep(.07, .02, barb2))).add(exp(rr.mul(rr).mul(-9)).mul(.2)); // six arms with barbs
    const star = exp(abs(P.x.mul(P.y)).mul(-60)).mul(rr.oneMinus().max(0).pow(1.7)).add(exp(rr.mul(rr).mul(-40))), ash = smoothstep(.06, -.02, abs(P.x.add(P.y.mul(.35))).add(abs(P.y).mul(1.5)).sub(.62).add(sin(an.mul(5).add(kd)).mul(.12))), life = smoothstep(0, .12, K).mul(smoothstep(1, .6, K));
    const mote = vec4(select(kd.greaterThan(2.5), C.mul(ash), mix(C, vec3(1), .35).mul(select(kd.greaterThan(1.5), star, flake))), select(kd.greaterThan(2.5), ash.mul(.85), select(kd.greaterThan(1.5), float(0), flake.mul(.3)))).mul(life); const dot2 = P.x.mul(P.x).add(P.y.mul(P.y)), spot = exp(dot2.mul(-7)).sub(.0009).max(0), along = smoothstep(-1, .55, P.x).mul(smoothstep(1, .62, P.x)), y = abs(P.y).div(along.mul(.9).add(.1)), r = y.min(1), g = mix(spot, exp(y.mul(y).mul(-4)).sub(.018).max(0).mul(along), Q.x); return mix(vec4(mix(C, vec3(1), mix(smoothstep(.12, 0, dot2), smoothstep(.55, 0, r).mul(along), Q.x).mul(.75)).mul(g).mul(K.oneMinus().mul(1.6).add(.5)), g.mul(.3)), mote, step(.5, kd)); })();
  return m;
}
export function shardMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: .55, flatShading: true }), [a, b, c, d] = partAttr();
  const age = U.time.sub(a.w), k = age.div(b.w), live = step(0, age).mul(step(k, 1)), pos = partPos(a, b, d, age);
  const moving = min(age, 1.3), an = moving.mul(b.x.add(b.z).mul(2.2).add(5)), s = c.w.mul(smoothstep(1, .75, k)).mul(live), ice = step(.44, d.w).mul(step(d.w, .75)), g = positionGeometry.mul(mix(vec3(1), vec3(1.75, .62, .5), ice));
  const y1 = g.y.mul(cos(an)).sub(g.z.mul(sin(an))), z1 = g.y.mul(sin(an)).add(g.z.mul(cos(an))), x2 = g.x.mul(cos(an)).add(y1.mul(sin(an))), y2 = y1.mul(cos(an)).sub(g.x.mul(sin(an)));
  m.positionNode = pos.add(vec3(x2, y2, z1).mul(s));
  const C = varying(c.rgb), W = varying(d.w); m.colorNode = C; m.emissiveNode = C.mul(W);
  return m;
}
export function ribbonMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({ ...SPELL, side: THREE.DoubleSide }), c = attribute('tint', 'vec4'), s = attribute('edge', 'float');
  const wd = attribute('wid', 'float'), C = varying(c), E = varying(s.mul(wd)).div(varying(wd).max(1e-4)); // divided per pixel, so tapering segments cannot kink the pattern into beads
  // tint.w carries the life along the trail plus the kind: 0 light, 2 frost mist, 4 liquid fire, 6 light with a corkscrew filament, 8 charcoal smoke lit from its head
  m.colorNode = Fn(() => {
    const mist = step(1.5, C.a).mul(step(C.a, 3.5)), ash = step(7.5, C.a), arc = step(5.5, C.a).mul(ash.oneMinus()), fire = step(3.5, C.a).mul(step(5.5, C.a).oneMinus()), life = C.a.sub(mist.mul(2)).sub(fire.mul(4)).sub(arc.mul(6)).sub(ash.mul(8)).clamp(0, 1), back = life.oneMinus(), T = U.time;
    const w1 = nz(vec2(life.mul(.55).sub(T.mul(.9)), E.mul(.16).add(.2))).r.sub(.5), w2 = nz(vec2(life.mul(1.25).sub(T.mul(1.7)), E.mul(.3).add(.6))).g.sub(.5), y = E.add(w1.mul(1.5).add(w2.mul(.7)).mul(back.mul(.85).add(.12))), e = float(1).sub(abs(y)).max(0), guard = smoothstep(1, .8, abs(E));
    const n = nz(vec2(life.mul(.7).sub(T.mul(1.45)).add(w2.mul(.12)), y.mul(.42))).r, f = nz(vec2(life.mul(.42).sub(T.mul(2.1)).add(w1.mul(.16)), y.mul(.9).add(.4))).g, ends = smoothstep(0, .5, life).mul(smoothstep(1, .92, life)), eat = smoothstep(back.mul(.75), back.mul(.75).add(.24), n.mul(.7).add(.3).mul(smoothstep(0, .5, e))).mul(guard);
    const wid = n.mul(.3).add(.06).mul(life.mul(.7).add(.3)), vein = smoothstep(wid, wid.mul(.15), abs(y)).mul(smoothstep(.3, .62, f.mul(.6).add(life.mul(.45)))).mul(life), str = smoothstep(.48, .74, f).mul(smoothstep(0, .4, e)), k = eat.mul(ends);
    const light = C.rgb.mul(str.mul(.75).add(.16)).add(mix(C.rgb, vec3(1), .6).mul(vein).mul(1.2)).mul(k);
    const cph = life.mul(13).add(T.mul(15)), cork = smoothstep(.2, .02, abs(E.sub(sin(cph).mul(.62).mul(back.mul(.5).add(.5))))).mul(cos(cph).mul(.4).add(.6)).mul(ends).mul(arc); // a filament wound round the trail
    const heat = eat.mul(.35).add(str.mul(.35)).add(vein.mul(.6)).add(life.mul(.12)), lava = mix(mix(vec3(.5, .012, .002), vec3(1.25, .2, .008), smoothstep(.3, .62, heat)), vec3(1, .7, .22).mul(1.7), smoothstep(.72, 1.05, heat)).mul(k);
    /* a wake of fire: feathered to nothing at both sides, bitten into tongues, crimson and then soot towards its point */
    const fine = nz(vec2(life.mul(1.9).sub(T.mul(2.5)).add(w1.mul(.2)), y.mul(.62).add(w2.mul(.3)))).g, feather = float(1).sub(abs(E).min(1).pow(1.5)), tongue = smoothstep(back.mul(.3).add(.2), back.mul(.3).add(.52), feather.mul(fine.mul(1.15).add(n.mul(.45)))).mul(feather.sqrt()).mul(smoothstep(0, .2, life));
    const wake = mix(vec3(.035, .012, .01), mix(lava.add(vec3(1.5, .5, .04).mul(smoothstep(.55, 1, life)).mul(feather).mul(.5)), vec3(.75, .03, .003).mul(k.add(.15)), smoothstep(.62, .25, life)), smoothstep(.06, .3, life.add(fine.sub(.5).mul(.3)))).mul(tongue);
    const c1 = nz(vec2(life.mul(.5).sub(T.mul(.55)).add(w2.mul(.2)), y.mul(.3).add(.1))).r, c2 = nz(vec2(life.mul(1.3).sub(T.mul(.95)), y.mul(.62).add(w1.mul(.3)))).g, body = smoothstep(back.mul(.42).add(.24), back.mul(.42).add(.62), c1.mul(.62).add(c2.mul(.38)).mul(smoothstep(0, .75, e).mul(.55).add(.6))).mul(guard).mul(smoothstep(0, .3, life)).mul(smoothstep(1, .9, life)), fog = mix(C.rgb.mul(.3), vec3(.42, .72, .8), body.mul(c2)).mul(body);
    const coal = mix(vec3(.018, .013, .017), vec3(.075, .058, .066), c2).add(vec3(1, .17, .015).mul(life.pow(5)).mul(c1).mul(1.6)).mul(body);
    return vec4(mix(mix(mix(light, wake, fire), fog, mist), coal, ash).add(mix(C.rgb, vec3(1), .65).mul(cork).mul(.7)), mix(mix(k.mul(.1), tongue.mul(.66), fire), body.mul(.34), mist).mul(ash.oneMinus()).add(body.mul(.86).mul(ash)));
  })();
  return m;
}

/* ---------- CRYSTALS: solid hexagonal ice with spring growth, inner glow and shadows ---------- */
const orient = (v, Y) => { const X = normalize(cross(Y, vec3(.13, .05, 1))), Z = cross(X, Y); return X.mul(v.x).add(Y.mul(v.y)).add(Z.mul(v.z)); };
export function crystalMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: .3, metalness: 0, transparent: true, depthWrite: true }), [a, b, c, d] = partAttr(), g = positionGeometry, age = U.time.sub(d.x).max(0), Y = normalize(b.xyz);
  const on = step(d.x, U.time).mul(step(age, d.y)), grow = float(1).sub(exp(age.mul(-15)).mul(cos(age.mul(26)))), out = smoothstep(d.y, d.y.sub(c.w.max(.1)), age), h = a.w.mul(grow).mul(on).mul(out), w = b.w.mul(grow.min(1.1)).mul(on).mul(out.mul(.5).add(.5));
  m.positionNode = a.xyz.add(orient(vec3(g.x.mul(w), g.y.mul(h), g.z.mul(w)), Y)); const N = normalize(orient(attribute('normal', 'vec3'), Y)); m.normalNode = varying(N).transformDirection(cameraViewMatrix);
  const L = varying(g.y), P = varying(g), C = varying(c.rgb), sd = varying(d.z), nv = varying(N), V = U.view, fr = float(1).sub(clamp(dot(normalize(nv), V), 0, 1)), q = vec2(P.x.add(P.z.mul(.7)).mul(.22), L.mul(.4)).add(sd), par = q.add(vec2(nv.x, nv.y).mul(.07)), v1 = ridge(nz(q.mul(1.3)).r, .035), v2 = ridge(nz(par.mul(2.1)).g, .06), cloud = nz(par.mul(.9)).r;
  const pale = mix(C, vec3(.86, .97, 1), .72); m.colorNode = mix(mix(C.mul(.12).add(vec3(.005, .03, .07)), C.mul(.55), smoothstep(.25, .7, cloud)), pale, L.max(0).pow(3.5).mul(.42).add(v1.mul(.3)).min(1));
  m.opacityNode = clamp(varying(d.w).oneMinus().add(fr.pow(1.5).mul(.8)).add(v1.mul(.3)).add(L.max(0).pow(4).mul(.25)), 0, 1); const pop = exp(varying(age).mul(-5)); m.emissiveNode = C.mul(L.oneMinus().pow(2).mul(.34).add(v2.mul(.22)).add(fr.pow(2.2).mul(.95))).add(pale.mul(v1).mul(.12)).add(pale.mul(pop).mul(.22)).add(vec3(.72, .95, 1).mul(smoothstep(.56, .74, fr)).mul(1.15)); return m;
}
/* ---------- FROST LANCE: a cut spear, turning slowly round its own axis ---------- */
export function lanceGeometry() {
  const P = [], B = [];  // bary: distance to each edge, with a quad's diagonal pushed out of sight
  const T3 = (p, q, r, hidePQ, hideQR, hideRP) => { P.push(...p, ...q, ...r); const e = [hideQR ? 9 : 0, hideRP ? 9 : 0, hidePQ ? 9 : 0]; for (const [i, j, k] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) B.push(e[0] || i, e[1] || j, e[2] || k); };
  const spear = (L, w, off, dir, sd) => { const D = new THREE.Vector3(...dir).normalize(), X = new THREE.Vector3().crossVectors(D, new THREE.Vector3(.2, 1, .1)).normalize(), Y = new THREE.Vector3().crossVectors(D, X), at = (u, a, r) => [0, 1, 2].map(i => off[i] + D.getComponent(i) * u * L + (X.getComponent(i) * Math.cos(a) + Y.getComponent(i) * Math.sin(a)) * r * w), rad = i => [1, .62, .92, .7, 1.08, .58][i] * (1 + Math.sin(sd * 7 + i * 2.3) * .1), ring = (u, r, tw = 0) => [...Array(6)].map((_, i) => at(u + Math.sin(sd + i * 1.9) * .035, i / 6 * TAU + tw, r * rad(i)));
    const R = [ring(-.3, .34), ring(.02, .72), ring(.3, 1, .1), ring(.62, .56, .1)], tail = at(-.46, 0, 0), tip = at(1, .6, .06); for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; T3(tail, R[0][j], R[0][i]); for (let k = 0; k < 3; k++) { T3(R[k][i], R[k][j], R[k + 1][i], 0, 1, 0); T3(R[k][j], R[k + 1][j], R[k + 1][i], 0, 0, 1); } T3(R[3][i], R[3][j], tip); } };
  spear(1.12, .13, [0, 0, 0], [1, 0, 0], 1); for (const [a, L, u, sp] of [[.3, .5, -.2, .34], [1.7, .34, -.05, .5], [2.8, .56, -.28, .28], [4.0, .3, -.12, .62], [5.2, .42, -.24, .42]]) spear(L, .055, [u, Math.sin(a) * .06, Math.cos(a) * .06], [1, Math.sin(a) * sp, Math.cos(a) * sp], a);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('bary', new THREE.Float32BufferAttribute(B, 3)); g.computeVertexNormals(); return g;
}
export function lanceMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), g = positionGeometry, cy = cos(b.x), sy = sin(b.x), turn = v => { const q = rot(v.yz, b.y); return vec3(v.x.mul(cy).sub(q.y.mul(sy)), q.x, v.x.mul(sy).add(q.y.mul(cy))); };
  m.positionNode = a.xyz.add(turn(g).mul(a.w)); const N0 = varying(turn(attribute('normal', 'vec3'))), P = varying(g), B = varying(attribute('bary', 'vec3')), sd = varying(b.z);
  m.colorNode = Fn(() => {
    const N = normalize(N0), V = U.view, nv = abs(dot(N, V)), fr = nv.oneMinus(), q = vec2(P.x.mul(.5).add(P.z), P.y.mul(1.3).add(P.x.mul(.2))).add(sd), par = q.add(N.xy.mul(.16)), cloud = nz(par.mul(.8)).r, vein = ridge(nz(par.mul(1.7)).g, .05), key = max(dot(N, normalize(vec3(-.45, .8, .35))), 0), spec = smoothstep(.93, .995, max(dot(N, normalize(V.add(vec3(-.45, .8, .35)))), 0));
    const E1 = B.min(1), eg = min(min(E1.x, E1.y), E1.z), edge = smoothstep(fwidth(eg).mul(1.6).add(.012), 0, eg), deep = mix(vec3(.001, .048, .254), vec3(0, .184, .47), smoothstep(.3, .7, cloud)), core = smoothstep(.15, .85, nv).mul(smoothstep(-.35, .15, P.x)).mul(smoothstep(.95, .35, P.x)), ice = vec3(.62, .95, 1);
    return deep.mul(key.mul(1.15).add(.45)).add(vec3(.02, .42, .62).mul(core.pow(2)).mul(.75)).add(ice.mul(fr.pow(3.4)).mul(.6)).add(ice.mul(edge).mul(.7)).add(ice.mul(vein).mul(.22)).add(vec3(.8, 1, 1.05).mul(spec)).add(ice.mul(smoothstep(.85, 1.12, P.x)).mul(.4)).clamp(0, 6);
  })();
  return m;
}
/* ---------- METEORS: basalt with molten seams ---------- */
export function meteorMaterial() {
  const m = new THREE.MeshLambertNodeMaterial(), a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), g = positionGeometry, sp = b.x, r1 = v => { const q = rot(v.xy, sp); return vec3(q.x, rot(vec2(q.y, v.z), sp.mul(.7))); };
  m.positionNode = a.xyz.add(r1(g).mul(a.w)); m.normalNode = varying(r1(attribute('normal', 'vec3'))).transformDirection(cameraViewMatrix); const P = varying(g), q = vec2(P.x.add(P.z.mul(.6)), P.y.add(P.z.mul(.4))).mul(.4), n = nz(q).r, s = ridge(nz(q.mul(1.2).add(n.mul(.2))).g, .13).add(ridge(nz(q.mul(2.7)).r, .06).mul(.6));
  m.colorNode = vec3(.05, .035, .04).mul(n.add(.5)); const rk = varying(b.y); m.emissiveNode = mix(mix(vec3(1, .16, .02), vec3(1, .75, .3).mul(2.4), s.min(1)).mul(s.add(.12)).mul(1.5), mix(vec3(.5, .035, .002), vec3(2.4, .55, .05), s.mul(s).min(1)).mul(s.mul(s).mul(s).mul(.85).add(.02)), rk).add(vec3(1, .68, .26).mul(smoothstep(.55, 1, varying(r1(attribute('normal', 'vec3'))).y.negate())).mul(rk.mul(-1.2).add(1.5))).mul(rk.mul(-.2).add(1)); return m;
}

/** How finely fire is drawn: 0 as before, 1 with threads of light, dark hollows and torn edges. */
export const PYRE = uniform(0);
/** What a flame is made of close to: x bright threads that climb and twist, y hollows where the air shows through. u: across, v: up, sd: its own seed. */
export const strands = (u, v, sd) => { const T = U.time, w = nz(vec2(u.mul(.7).add(sd), v.mul(.62).sub(T.mul(.95)))), a = nz(vec2(u.mul(1.5).add(w.r.sub(.5).mul(.55)).sub(sd), v.mul(.72).add(w.g.sub(.5).mul(.2)).sub(T.mul(1.35)))), b = nz(vec2(u.mul(3.3).add(w.g.sub(.5).mul(.9)).add(sd.mul(2)), v.mul(1.25).sub(T.mul(2.1)))), line = s => q => smoothstep(s, 0, abs(q.sub(.5))); return vec2(line(.085)(a.r).mul(.75).add(line(.07)(b.g).mul(.5)).min(1), smoothstep(.56, .36, w.g.mul(.55).add(a.g.mul(.45)))); };
/** Fire by its heat: soot, blood red, vermilion, amber, and only at the very heart white gold. */
export const pyre = h => mix(mix(mix(vec3(.022, .004, .002), vec3(.62, .016, .001), smoothstep(-.12, .1, h)), vec3(1.5, .13, .004), smoothstep(.08, .32, h)), mix(vec3(2, .56, .03), vec3(2.9, 2, .82), smoothstep(.72, 1.02, h)), smoothstep(.3, .66, h));
/** 0 where something at p, standing at foot, would cover the wizard on screen; 1 outside a soft oval round hat, robe and boots. */
export const unveil = (p, foot) => {
  const V = U.view, X = normalize(vec3(V.z, 0, V.x.negate())), Y = cross(V, X), r = p.sub(U.player).sub(vec3(0, .92, 0)), infront = smoothstep(-.35, .1, dot(foot.xz.sub(U.player.xz), normalize(V.xz)));
  return mix(float(1), smoothstep(.72, 1.28, length(vec2(dot(r, X).div(.72), dot(r, Y).div(1.12)))), infront);
};
