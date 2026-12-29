// The clearing: GPU-baked painted ground, sculpted stone, canopy cards, grass, pond, lanterns, wind-borne life.
import * as THREE from 'three/webgpu';
import { cameraPosition, Fn, If, cameraWorldMatrix, attribute, varying, texture, uniform, uv, vec2, vec3, vec4, float, positionWorld, positionLocal, positionGeometry, normalLocal, normalWorld, cameraViewMatrix, transformDirection, mx_noise_float, mx_fractal_noise_float, mx_worley_noise_vec2, smoothstep, mix, step, sin, cos, atan, length, abs, floor, fract, max, min, sqrt, pow, exp, dot, normalize, fwidth, screenCoordinate, cameraProjectionMatrix, hash, instanceIndex, clamp } from 'three/tsl';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { mergeVertices } from './weld.js';
import { U, nz, noiseTex, grainTex, GRAIN, PREMULT, canopy, indoors, windAt, FOUNT, polish, LAND } from '../engine/shaders.js';
import { instanced } from '../engine/vfx.js';
import { shrine, camp, firepit, emberBed, trunk } from './landmarks.js';
import { boulder, talus } from './sculpt.js';
import { createFires, flicker } from '../engine/flames.js';
import { Breakables, bareHome } from './breakables.js';
import { Burn, rimeAt, burnAt, scar, seam as front, charred, emberFront, EMBER, hedgeBurn, jolts } from './burn.js';
import { Debris } from './debris.js';
import { PropBatch, M, V, rock, slab, tube, leafCanvas, Kit, lantern } from './props.js';
import { meadow, footpath, litter, bakeTiles, layLand, TILE } from './terrain.js';
import { SIZE, HALF, Grid, walk, confine, heightAt, biomeAt, TOWN, HEARTS, WOODX, WOODZ, roadAt } from './worldMap.js';
import { placeTown, TRADES } from './town.js';
import { Houses } from './buildings.js';
import { Flagstones } from './flagstones.js';
import { WELLS } from './wells.js';
import { Water } from './water.js';
import { sowWonders, Spores } from './wonders.js';
import { PONDS, sow, sunbeams } from './biomes.js';
import { Wells } from './wells.js';
import { Orrery } from './orrery.js';
import { Fountain } from './fountain.js';
import { Townsfolk } from './townsfolk.js';
import { Guests } from './guests.js';
import { Bell } from './bell.js';
import { Colossi } from './colossi.js';
import { Throne } from './throne.js';
import { defineAll } from './parts.js';
import { Easel } from '../engine/easel.js';
import { Alive } from './alive.js';
import { Beacon } from './beacon.js';
import { Lamps } from './lamps.js';
import { Townlife } from './townlife.js';
import { LandGlow, planPools, rounds } from './lands.js';
import { Weather } from './weather.js';
export { heightAt };
import { box, capsule, inside, settle } from '../engine/physics.js';
import { dress, column, bakeAO } from './details.js';
import { rng, noise3, smooth, TAU, lerp, clamp as cl } from '../engine/util.js';
import { EDGE, peakLevel } from './peak.js';
import { grade } from '../engine/grade.js';
import { lustreFor } from '../engine/lustre.js';
import { plaza } from './worldMap.js';
import { placePeak, Frostspire } from './frostspire.js';
import { Heights } from './heights.js';
import { Wilds } from './wilds.js';
import { FAR, realmLevel } from './realms.js';
import { REALMS } from './realms.js';
import { SIGHTS } from './worldMap.js';
import { Fires, sowFires } from './fires.js';
import { placeRoute, Route } from './route.js';
import { placeWayside, Wayside } from './wayside.js';
import { placeVoid, Frontiers } from './frontiers.js';

export const WORLD = { size: 60, radius: 20.5 };
export const POND = { x: -14, z: 7.5, r: 4.3 };
export const LANTERNS = [[-8.6, -6.4], [8.6, -6.4], [-8.4, 7.6], [9.6, 7.2], [6.2, -14.2]];
export const CAMP = { x: 13.2, z: 5.4 };
const SHRINE = { x: 0, z: -16.6 };
const ALTARS = [[-11.2, 0, 2.6], [11.2, -.6, 1.7], [-6.2, -10, 3.1], [6.2, -10, 2.2], [-5.6, 10.4, 1.3], [5.8, 10.2, 1.9]];
const PATHS = [[[0, 8], [1.5, 13], [-1, 19], [0, 30]], [[8, 0], [13, 1.5], [18, -1], [30, 1]], [[0, -8], [0, -17]], [[-7, 4], [-10.5, 6.5]], [[8, 3], [12, 5]], [[-8, -2], [-14, -5], [-20, -4], [-30, -7]]];
const BOULDERS = [[-17.6, -1.2, 1.3], [-10.3, 9.7, .75], [-17.2, 11.8, 1.1], [-9.6, 5, .42], [16.8, -7.2, 1.5], [15, -9, .8], [-14.8, -10.6, 1.4], [17.5, 10.5, 1.2], [2.8, 16.6, .8], [-6.5, 17, 1.1], [-18, 4.8, .8], [8.5, -14.7, 1], [-8.8, -14.8, .9], [19, 3.4, .9]];
const LOG = [[-6.3, .36, 14.1], [-3.3, .3, 15.2]];

export const pondDist = (x, z) => { const dx = x - POND.x, dz = (z - POND.z) * 1.25, a = Math.atan2(dz, dx); return Math.hypot(dx, dz) - POND.r * (1 + .11 * Math.sin(a * 3 + 1) + .06 * Math.sin(a * 5)); };

function buildMask() { // R path, G plaza, B occlusion
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.setTransform(N / WORLD.size, 0, 0, N / WORLD.size, N / 2, N / 2); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
  for (const [w, a] of [[3.4, .22], [2.7, .25], [2, .3], [1.3, .3]]) { g.lineWidth = w; g.strokeStyle = `rgba(255,0,0,${a})`; for (const p of PATHS) { g.beginPath(); p.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.stroke(); } }
  const disc = (x, z, r, col, soft = .5) => { const h = g.createRadialGradient(x, z, r * (1 - soft), x, z, r); h.addColorStop(0, `rgba(${col},1)`); h.addColorStop(1, `rgba(${col},0)`); g.fillStyle = h; g.beginPath(); g.arc(x, z, r, 0, TAU); g.fill(); };
  disc(0, 0, 9.6, '0,255,0', .14); disc(CAMP.x, CAMP.z, 3, '200,0,0', .8);
  for (const [x, z] of ALTARS) disc(x, z, 1.7, '0,0,220', .85); for (const [x, z] of LANTERNS) disc(x, z, .8, '0,0,200', .9); disc(SHRINE.x, SHRINE.z, 5.6, '0,0,230', .4); for (const [x, z, r] of BOULDERS) disc(x + r * .1, z + r * .12, r * 1.75, '0,0,235', .6); for (let i = 0; i <= 8; i++) disc(lerp(LOG[0][0], LOG[1][0], i / 8), lerp(LOG[0][2], LOG[1][2], i / 8) + .08, .72, '0,0,90', .7);
  return { c, data: g.getImageData(0, 0, N, N).data, N };
}

/* Render the painted ground once at 4K, then only sample it. RGB = sqrt albedo, A = height. */
async function bakeGround(renderer, mask) {
  const mt = new THREE.CanvasTexture(mask.c); mt.flipY = false; mt.colorSpace = THREE.NoColorSpace;
  const size = Math.min(4096, renderer.backend.isWebGPUBackend ? 4096 : 4096);
  const rt = new THREE.RenderTarget(size, size, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 });
  const m = new THREE.NodeMaterial(); m.depthTest = m.depthWrite = false;
  m.fragmentNode = Fn(() => {
    const p = uv().sub(.5).mul(WORLD.size).toVar(), fb = (q, o = 4) => mx_fractal_noise_float(q, o);
    const warp = vec2(mx_noise_float(p.mul(.9)), mx_noise_float(p.mul(.9).add(31))).mul(.35), mk = texture(mt, p.add(warp).div(WORLD.size).add(.5)), r = length(p).toVar();
    const land = meadow(p, warp), { c, h, stroke, mid } = land;
    // Trodden earth
    footpath(p, land, mk);
    // Ring-laid plaza stones: rounded-rect SDF per stone in polar space
    const wob = mx_noise_float(p.mul(1.7)).mul(.1), rr = r.add(wob).div(1.17).toVar(), ring = floor(rr).toVar(), cnt = ring.mul(5).add(6), th = atan(p.y, p.x).div(TAU).add(.5).add(hash(ring.add(3)).mul(.7)).add(mx_noise_float(p.mul(1.3).add(8)).mul(.006));
    const cell = th.mul(cnt), id = floor(cell).mod(cnt).add(ring.mul(37)), wid = r.mul(TAU).div(cnt), q = vec2(fract(cell).sub(.5).mul(wid), fract(rr).sub(.5).mul(1.17));
    const hx = abs(q).sub(vec2(wid.mul(.5).sub(.2), .385)), sd = length(max(hx, 0)).add(min(max(hx.x, hx.y), 0)).sub(.13).add(mx_noise_float(p.mul(3.6)).mul(.035)).add(max(mx_noise_float(p.mul(9)), 0).mul(.05)).toVar();
    const rnd = hash(id.add(11)), worn = mx_noise_float(p.mul(.5).add(70)).toVar(), pl = smoothstep(.35, .65, mk.g.add(mid.mul(.12))).toVar();
    const stone = mix(vec3(.15, .155, .19), vec3(.3, .265, .235), rnd.mul(.75).add(fb(p.mul(1.5)).mul(.35)).clamp(0, 1)).mul(stroke.mul(.3).add(1)).toVar();
    stone.mulAssign(smoothstep(.02, -.13, sd).mul(.38).add(.72)); // painted bevel
    const cq = p.mul(.85).add(rnd.mul(40)).add(vec2(mx_noise_float(p.mul(2.6)), mx_noise_float(p.mul(2.6).add(7))).mul(.16)), cw = mx_worley_noise_vec2(cq), crack = smoothstep(.035, .006, cw.y.sub(cw.x)).mul(step(.62, rnd)).mul(smoothstep(-.1, .25, mx_noise_float(p.mul(1.4).add(60)))).toVar();
    const pit = mx_worley_noise_vec2(p.mul(7.5)).x, pits = smoothstep(.24, .1, pit).mul(smoothstep(0, .4, mx_noise_float(p.mul(1.9).add(20)))).toVar(), layer = mx_fractal_noise_float(p.mul(3.2).add(rnd.mul(30)), 5).toVar(), speck = mx_noise_float(p.mul(26)).toVar(), lich = smoothstep(.2, .34, mx_noise_float(p.mul(1.5).add(33)).add(mx_noise_float(p.mul(7)).mul(.4))).toVar();
    stone.assign(stone.mul(mix(vec3(.82, .9, 1.12), vec3(1.14, .98, .86), hash(id.add(77))))); stone.mulAssign(layer.mul(.5).add(1)); stone.mulAssign(speck.mul(.16).add(1)); stone.assign(mix(stone, vec3(.3, .33, .24), lich.mul(.42))); stone.mulAssign(smoothstep(-.05, -.02, sd).mul(smoothstep(.012, -.012, sd)).mul(.34).add(1)); stone.mulAssign(max(crack.mul(.62), pits.mul(.4)).oneMinus());
    const gap = smoothstep(-.02, .035, sd), moss = smoothstep(.05, .5, worn.add(mid.mul(.5)).add(gap.mul(.35))).mul(.75);
    const tuft = mx_noise_float(p.mul(15)).mul(.6).add(mx_noise_float(p.mul(31)).mul(.4)), mossC = mix(vec3(.03, .06, .025), vec3(.15, .2, .055), smoothstep(-.4, .5, stroke.add(mid).mul(.5).add(tuft)));
    const plC = mix(mix(stone, vec3(.05, .05, .055), gap), mossC, max(moss.mul(gap.mul(.6).add(.25)), gap.mul(.5))), plH = mix(float(.74).add(rnd.mul(.12)), float(.26), gap).sub(crack.mul(.16)).sub(pits.mul(.05)).add(layer.mul(.07)).add(speck.mul(.012)).add(gap.mul(moss).mul(.16).mul(mx_noise_float(p.mul(11)).add(.6)));
    c.assign(mix(c, plC, pl)); h.assign(mix(h, plH, pl));
    // Pond banks: wet sand then dark silt
    const pp = p.sub(vec2(POND.x, POND.z)).mul(vec2(1, 1.25)), pa = atan(pp.y, pp.x), pd = length(pp).sub(float(POND.r).mul(float(1).add(sin(pa.mul(3).add(1)).mul(.11)).add(sin(pa.mul(5)).mul(.06)))).add(mx_noise_float(p.mul(2)).mul(.12));
    c.assign(mix(c, vec3(.17, .125, .08).mul(stroke.mul(.3).add(1)), smoothstep(.95, .25, pd).mul(.85))); c.assign(mix(c, vec3(.03, .045, .045), smoothstep(.2, -.35, pd))); h.assign(mix(h, float(.25), smoothstep(.7, 0, pd)));
    // Scattered autumn leaves
    // Two jittered grids of pointed, veined leaf SDFs
    litter(p, land, pd);
    // Occlusion under props, darkness beyond the clearing
    c.mulAssign(mk.b.mul(-.62).add(1)); c.mulAssign(smoothstep(20, 30, r).mul(-.22).add(1));
    return vec4(sqrt(c.max(0)), h.clamp(0, 1));
  })();
  Easel.paint([[m, rt]]); return rt.texture;
}

/** Crisp front with a soft wake behind it. */
const ringOf = p => { const d = length(p.sub(U.shift.xy)).sub(U.shift.z); return smoothstep(.35, 0, d).mul(smoothstep(-2.6, 0, d).pow(2)).mul(U.shift.w); };
export async function createWorld(renderer, scene, say = async () => { }) {
  const R = rng(4242), mask = buildMask(), colliders = [], grid = new Grid(), solid = (...L) => { for (const o of L) grid.add(o); }, group = new THREE.Group(); scene.add(group);
  const maskAt = (x, z) => { const i = ((cl((z / WORLD.size + .5) * mask.N | 0, 0, mask.N - 1)) * mask.N + cl((x / WORLD.size + .5) * mask.N | 0, 0, mask.N - 1)) * 4; return [mask.data[i] / 255, mask.data[i + 1] / 255, mask.data[i + 2] / 255]; };
  const gt = await bakeGround(renderer, mask), gUv = xz => xz.div(WORLD.size).add(.5); await say(.26, 'Laying the old roads'); const tiles = bakeTiles(renderer); LAND.clearing.value = gt; LAND.road.value = tiles.road; LAND.square.value = tiles.square; LAND.town.value.set(TOWN.x, TOWN.z); Easel.begin(renderer); await say(.32, 'Raising the hills');
  // The world in squares: ground in big ones, everything that grows in small ones, both switched off beyond the horizon
  const CN = 16, CS = SIZE / CN /* 26 m, however large the land grows */, TS = CS / 2, chunks = [], cells = new Map(), mid = i => i === CN / 2 - 1 || i === CN / 2; for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) { const x = (i + .5) * CS - HALF, z = (j + .5) * CS - HALF, g = new THREE.Group(), w = [0, 0, 0]; for (let a = -8; a <= 8; a++) for (let b = -8; b <= 8; b++) biomeAt(x + a * CS / 15, z + b * CS / 15).forEach((v, k) => w[k] = Math.max(w[k], v)); const near = (a, b, r) => Math.hypot(x - a, z - b) < r; group.add(g); chunks.push({ x, z, group: g, half: CS / 2, kind: [mid(i) && mid(j) && 'home', w[0] > .004 && 'frost', w[1] > .004 && 'storm', w[2] > .004 && 'astral', near(TOWN.x, TOWN.z, 40) && 'town', near(WOODX, WOODZ, 84) && 'autumn'].filter(Boolean).join() || 'plain' /* every layer that touches it, so no edge shows */ }); }
  const tile = (x, z) => { const i = Math.floor((x + HALF) / TS), j = Math.floor((z + HALF) / TS), k = i * 64 + j; return cells.get(k) || cells.set(k, { x: (i + .5) * TS - HALF, z: (j + .5) * TS - HALF, half: TS / 2, cards: [], blades: [], pools: [], group: new THREE.Group() }).get(k); };
  /* Lighting */
  scene.background = new THREE.Color(0x0b1220); scene.fog = new THREE.Fog(0x101a2b, 30, 60);
  const hemi = new THREE.HemisphereLight(0x8a88e4, 0x3c2f58, 1.3); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffe2a8, 2.1); key.castShadow = true; key.shadow.mapSize.set(renderer.low ? 1536 : 2048, renderer.low ? 1536 : 2048); Object.assign(key.shadow.camera, { left: -21, right: 21, top: 19, bottom: -19, near: 1, far: 70 }); key.shadow.bias = -.0006; key.shadow.normalBias = .03; 
  // Nine evenly spaced taps, each blended by the hardware: a soft edge without jaggies and without noise
  const S0 = key.shadow.mapSize.x, soft = uniform(1.55 / S0); grade.hear(rich => { const n = rich ? 4096 : S0; key.shadow.mapSize.set(n, n); soft.value = (rich ? 1.9 : 1.55) / n; });
  key.shadow.filterNode = Fn(({ depthTexture, shadowCoord }) => { const e = soft, tap = (x, y) => texture(depthTexture, shadowCoord.xy.add(vec2(e.mul(x), e.mul(y)))).compare(shadowCoord.z); let k = tap(0, 0).mul(.25); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) k = k.add(tap(x, y).mul(.125)); for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) k = k.add(tap(x, y).mul(.0625)); return k; }); scene.add(key, key.target);
  const LD = V(-.62, 1, .42).normalize();
  const hearth = new THREE.PointLight(0xffb070, 16, 13, 1.5); scene.add(hearth);
  const spots = [{ x: CAMP.x, z: CAMP.z + .2, y: 2.5, p: .5 }], lamps = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xff9d45, 0, 10.5, 1.6); scene.add(l); return l; }); // three lights follow the nearest lanterns

  /* Ground */
  {
    const m = new THREE.MeshLambertNodeMaterial(), w = gUv(positionWorld.xz), s = texture(gt, w), e = 1 / 2600;
    const hx = texture(gt, w.add(vec2(e, 0))).a.sub(texture(gt, w.sub(vec2(e, 0))).a), hz = texture(gt, w.add(vec2(0, e))).a.sub(texture(gt, w.sub(vec2(0, e))).a);
    // Relief lighting, wet sheen on worn stone and shallow puddles that mirror the dusk
    const W2 = positionWorld.xz, big = texture(noiseTex, W2.mul(.031).add(.4)), pud = smoothstep(.62, .67, big.r.add(s.a.oneMinus().mul(.22)).sub(.06)).mul(smoothstep(8.8, 8.2, length(W2))).toVar(), rel = pud.oneMinus(), rip = texture(noiseTex, W2.mul(.22).add(vec2(U.time.mul(.012), U.time.mul(.009)))).rg.sub(.5);
    const n = normalize(normalWorld.add(vec3(hx.mul(-2.5), 0, hz.mul(-2.5)).mul(rel)).add(vec3(rip.x, 0, rip.y).mul(pud).mul(.14))), gr = texture(grainTex, W2.mul(GRAIN)), alb = s.rgb.mul(s.rgb).mul(texture(noiseTex, W2.mul(.9)).r.sub(.5).mul(.24).add(1)).mul(gr.r.sub(.5).mul(.42).add(gr.b.sub(.5).mul(2.1)).add(1).clamp(.55, 1.5)), hv = normalize(vec3(-.62, 1, .42).normalize().add(U.view)), nh = dot(n, hv).max(0), cavity = smoothstep(.2, .62, s.a);
    // Leaf shadows swaying around the rim of the arena, twig-sized gaps of light between them
    const sw = vec2(sin(U.time.mul(.8).add(W2.y.mul(.35))).mul(.13), cos(U.time.mul(.63).add(W2.x.mul(.3))).mul(.09)), lf = texture(noiseTex, W2.add(sw).mul(vec2(.34, .27))), leafy = mix(vec3(1), mix(vec3(.58, .53, .8), vec3(1.12, 1.07, .97), smoothstep(.47, .55, lf.r.mul(.6).add(lf.b.mul(.22)).add(.09))), smoothstep(6.5, 10.5, length(W2)).mul(smoothstep(24, 19, length(W2))).mul(.8));
    // Where grass burned: ash with a ragged edge, and embers glowing on in its cracks
    const bw = lf.r.sub(.5), an1 = texture(noiseTex, W2.mul(.83)), fire = burnAt(W2), heat = fire.age, ash = scar(fire).mul(an1.g.mul(.5).add(.62)).min(.94), vein = smoothstep(.03, .003, abs(an1.r.sub(.5))).mul(smoothstep(.36, .6, lf.g).mul(.85).add(.15)).add(smoothstep(.66, .8, an1.g).mul(.12)).mul(smoothstep(.12, .5, heat)).mul(smoothstep(6.5, 1.2, heat)).mul(sin(U.time.mul(2.6).add(W2.x.mul(3)).add(an1.g.mul(9))).mul(.25).add(.75)).mul(fire.m);
    m.colorNode = mix(alb, vec3(.012, .01, .012), ash).mul(cavity.mul(.42).add(.68)).mul(mix(vec3(1), vec3(.42, .45, .55), pud)).mul(canopy(positionWorld)).mul(leafy);
    m.normalNode = transformDirection(n, cameraViewMatrix);
    const sheen = nh.pow(22).mul(.16).mul(cavity).mul(smoothstep(.35, .65, big.g)).mul(rel), sky = mix(vec3(.05, .07, .16), vec3(.42, .2, .14), smoothstep(-.25, .3, rip.x.add(n.x.mul(2)))).mul(.42).add(vec3(1, .62, .32).mul(nh.pow(90)).mul(.8));
    m.emissiveNode = vec3(1, .72, .5).mul(sheen).mul(alb.add(.12)).add(sky.mul(pud).mul(.55)).add(U.elem.mul(ringOf(W2)).mul(cavity.mul(.5).add(alb.g.mul(1.6)).add(.06)).mul(.75)).add(vec3(1.35, .2, .014).mul(vein)).add(vec3(1.9, .5, .06).mul(front(fire)).mul(.55)).add(polish(positionWorld, n, s.a, rel.mul(ash.oneMinus()).mul(smoothstep(.02, .09, max(alb.b.mul(1.9).sub(alb.g), 0))), gr.b));
    // Past the rim the clearing's own paint runs out into the land's
    layLand(group, { tiles, chunks, CS, home: { m, edge: smoothstep(23.2, 26.6, length(W2).add(lf.r.sub(.5).mul(3.4))) } });
  }
  /* Carved plaza runes: pure SDF overlay tinted by the active element */
  {
    const m = new THREE.MeshBasicNodeMaterial(PREMULT); m.colorNode = Fn(() => {
      const p = positionWorld.xz.toVar(), r = length(p).toVar(), a = atan(p.y, p.x), aa = fwidth(r).toVar(), ln = (d, w) => smoothstep(aa.add(w), float(w), abs(d));
      const pulse = sin(r.mul(1.3).sub(U.time.mul(1.4))).mul(.5).add(.5), wear = smoothstep(.36, .56, texture(noiseTex, p.mul(.16)).r), k = ln(r.sub(7.05), .035).add(ln(r.sub(5.72), .025)).add(ln(r.sub(2.4), .03)).toVar();
      const seg = a.div(TAU).mul(24), id = floor(seg), q = vec2(fract(seg).sub(.5).mul(r.mul(TAU / 24)), r.sub(6.4)), h = hash(id.add(100)), h2 = hash(id.add(131));
      const strokeSeg = (A, B) => { const pa = q.sub(A), ba = B.sub(A), t = clamp(dot(pa, ba).div(dot(ba, ba)), 0, 1); return smoothstep(aa.add(.03), float(.03), length(pa.sub(ba.mul(t)))); };
      k.addAssign(strokeSeg(vec2(0, -.38), vec2(0, .38))); k.addAssign(strokeSeg(vec2(0, h.mul(.6).sub(.1)), vec2(select2(h2), h.mul(.5).sub(.35)))); k.addAssign(strokeSeg(vec2(0, h2.mul(.5).sub(.35)), vec2(select2(h).negate(), h2.mul(.6).sub(.1))));
      const star = abs(fract(a.div(TAU).mul(8)).sub(.5)).mul(r.mul(TAU / 8)); k.addAssign(smoothstep(aa.add(.02), float(.02), star).mul(step(2.4, r)).mul(step(r, 5.72)).mul(.35));
      k.mulAssign(wear.mul(.75).add(.12)); return vec4(U.elem.mul(k).mul(pulse.mul(.55).add(.35)).mul(U.power.mul(1.5).add(.35)).mul(ringOf(p).mul(2.6).add(1)), k.mul(.12));
    })(); function select2(h) { return h.sub(.5).mul(.62); }
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(7.3, 48).rotateX(-Math.PI / 2), m); mesh.position.y = .012; mesh.renderOrder = 1; group.add(mesh);
  }

  /* Stone, iron and timber */
  const B = new PropBatch(), stone = 0x6f7186, warm = 0x85776f, iron = 0x2b2a38, wood = 0x4a3227;
  for (const [i, [x, z, h]] of ALTARS.entries()) {
    B.add(slab(1.5, .42, 1.5), M(x, .2, z, 0, i, 0), stone, { disp: .05, moss: 1, seed: i }).add(column(h), M(x, .4 + h / 2, z, .02, i, i % 2 ? .05 : -.04), i % 2 ? warm : stone, { disp: .035, freq: 1.7, moss: .9, seed: i * 3 });
    if (h > 2.5) B.add(slab(1.25, .34, 1.25), M(x, .5 + h, z, .05, i + .3, -.04), stone, { disp: .05, moss: 1, seed: i }); else B.add(rock(.34), M(x + .95, .2, z + .5, 1, 2, i), warm, { disp: .1, moss: .7 }).add(slab(.8, .5, .5), M(x - .9, .2, z + .6, .3, i, .4), stone, { disp: .06, moss: 1 });
    colliders.push(box(x, z, .74, .74, i, h)); if (h <= 2.5) colliders.push({ x: x - .9, z: z + .6, r: .36, h: .5 }, { x: x + .95, z: z + .5, r: .3, h: .4 });
  }
  let crystal; { // Shrine
    const { x, z } = SHRINE; crystal = shrine(group, { R, B, M, V, SHRINE, slab, rock, tube, stone, warm });
    colliders.push({ x, z, r: 4.58, h: 1 });
  }
  const tufts = [], pools = [], mossy = (g, m) => { const q = g.toNonIndexed().applyMatrix4(m).attributes.position, a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), n = V(0, 0, 0), e = V(0, 0, 0); for (let i = 0; i < q.count; i += 3) { a.fromBufferAttribute(q, i); b.fromBufferAttribute(q, i + 1); c.fromBufferAttribute(q, i + 2); n.subVectors(b, a).cross(e.subVectors(c, a)); const A = n.length() / 2; n.normalize(); if (n.y < .72) continue; for (let k = A * 9 + R(); k > 1; k--) { let u = R(), v = R(); if (u + v > 1) { u = 1 - u; v = 1 - v; } tufts.push([a.x + (b.x - a.x) * u + (c.x - a.x) * v, a.y + (b.y - a.y) * u + (c.y - a.y) * v - .015, a.z + (b.z - a.z) * u + (c.z - a.z) * v, .1 + R() * .09, (R() - .5) * 1.9, R(), R() * .8, 1]); } } };
  BOULDERS.forEach(([x, z, r], i) => { mossy(boulder(r, i + 1), M(x, r * .5, z, 0, i * 2, (i % 3 - 1) * .12)); pools.push([x, heightAt(x, z), z, r * 1.75]); for (let k = 0; k < r * 16; k++) { const a = R() * TAU, q = r * (1 + R() * .28), X = x + Math.cos(a) * q * 1.12, Z = z + Math.sin(a) * q; if (maskAt(X, Z)[0] < .3 && pondDist(X, Z) > .4) tufts.push([X, heightAt(X, Z), Z, .2 + R() * .2, (R() - .5) * 1.9, R(), R(), 0]); } B.add(boulder(r, i + 1), M(x, r * .5, z, 0, i * 2, (i % 3 - 1) * .12), i % 3 ? stone : warm, { moss: 1, flat: 1 }); talus(B, (X, Y, Z, ...t) => M(x + X, heightAt(x + X, z + Z) + Y, z + Z, ...t), R, (a, q) => [Math.cos(a) * r * 1.2 * q, Math.sin(a) * r * 1.1 * q], 8 + r * 7 | 0, [stone, warm]); if (r > .7) { B.add(boulder(r * .42, i + 31), M(x + r * 1.12, r * .2, z + r * .5, 0, i), stone, { moss: 1, flat: 1 }).add(boulder(r * .24, i + 61), M(x + r * .55, r * .1, z + r * 1.12, .3, i * 3), warm, { flat: 1 }); } if (Math.hypot(x, z) < 21) { colliders.push({ x, z, r: r * .95, h: r }); if (r > .7) colliders.push({ x: x + r * 1.12, z: z + r * .5, r: r * .38, h: r * .4 }, { x: x + r * .55, z: z + r * 1.12, r: r * .2, h: r * .2 }); } });
  { // Loose slabs and pebbles where the paths fray into the grass
    let n = 0; for (let t = 0; t < 4000 && n < 150; t++) { const a = R() * TAU, q = 9.5 + R() * 13, x = Math.cos(a) * q, z = Math.sin(a) * q, k = maskAt(x, z); if (k[0] < .16 || k[0] > .62 || k[1] > .1 || pondDist(x, z) < .8 || Math.hypot(x - CAMP.x, z - CAMP.z) < 3.6) continue; n++; const big = n % 3 === 0, r = big ? .2 + R() * .17 : .05 + R() * .07; B.add(boulder(r, n * 3 + 7, big ? .3 : .7, 11), M(x, big ? .035 : r * .25, z, (R() - .5) * .1, R() * 6, (R() - .5) * .1), n % 2 ? 0x7d7a86 : 0x8f8378, { flat: 1, moss: big ? .4 : 0 }); }
  }
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU + R() * .15, k = POND.r * (1 + .11 * Math.sin(a * 3 + 1) + .06 * Math.sin(a * 5)) + .28; if (a > 5.5 || a < .35) continue; const r = .17 + R() * .22; B.add(rock(r, 2), M(POND.x + Math.cos(a) * k, r * .3, POND.z + Math.sin(a) * k / 1.25, R() * 6, R() * 6, 0, 1, .7, 1), R() > .5 ? stone : warm, { disp: r * .2, freq: 3, moss: .8, seed: i }); }
  camp(B, { M, V, tube, rock, slab, R, CAMP, colliders }); group.add(emberBed(CAMP));
  trunk(B, { M, V, tube, R }, ...LOG, .38); colliders.push(capsule(LOG[0][0], LOG[0][2], LOG[1][0], LOG[1][2], .4, .6)); for (let i = 0; i < 7; i++) { const k = i / 6, x = LOG[0][0] + (LOG[1][0] - LOG[0][0]) * k, z = LOG[0][2] + (LOG[1][2] - LOG[0][2]) * k; tile(x, z).pools.push([x, heightAt(x, z), z, -.66]); }

  /* Trees: twisted trunks + leaf-card canopies */
  const trees = [], hues = [0xd0621f, 0xc23a22, 0xdb9029, 0x8c3a3c, 0x46706a, 0x3a5e58, 0xb8761f, 0x355a5e];
  const plant = (x, z, s, c) => trees.push({ x, z, s, c, y: heightAt(x, z) });
  [[-15.6, -6.8, 1.05, 0], [13.9, -12, 1.1, 2], [-17.6, 14, 1, 1], [17.8, 12.6, .95, 0], [18.6, -3.6, .9, 6], [-18.6, 2, .8, 2]].forEach(a => { plant(...a); colliders.push({ x: a[0], z: a[1], r: .6, h: 3 }); });
  for (let i = 0; i < 52; i++) { const a = i / 52 * TAU + R() * .1, r = 23.3 + R() * 9, x = Math.cos(a) * r * 1.08, z = Math.sin(a) * r; if (z > 19 && Math.abs(x) < 5) continue; if (z > 23 || (z > 17 && R() < .35)) continue; plant(x, z, .95 + R() * .55, R() < .45 ? 4 + (R() * 4 | 0) : R() * 4 | 0); }
  for (let i = trees.length - 1; i > 5; i--) if (walk(trees[i].x, trees[i].z) < .9) trees.splice(i, 1); // the ways out stay clear
  const cards = [], bushes = [];
  for (const t of trees) {
    const { x, y, z, s } = t, lx = (R() - .5) * 1.5, lz = (R() - .5) * .8, top = V(x + lx * s, y + 3.7 * s, z + lz * s);
    B.add(tube([V(x, y - .2, z), V(x + lx * .15 * s + .1, y + 1.2 * s, z), V(x + lx * .75 * s - .12, y + 2.6 * s, z + lz * .5 * s), top], .36 * s, .13 * s, 12, 9, 1.1), null, wood, { disp: .05, bark: 1, moss: .45, seed: x });
    const blobs = [[0, 4.5, 0, 1.55], [-1.15, 3.7, .35, 1.1], [1.2, 3.85, .25, 1.15], [.2, 5.5, -.2, 1.05], [.15, 3.6, .85, .95]].map(([a, b, c, r]) => [x + (lx * .8 + a + (R() - .5) * .5) * s, y + b * s, z + (lz + c) * s, r * s]);
    for (const b of blobs.slice(1, 3)) B.add(tube([V(x + lx * .7 * s, y + 2.4 * s, z), V(lerp(x, b[0], .7), b[1] - .5, b[2])], .12 * s, .05 * s, 5, 6), null, wood, { bark: 1 });
    const c = new THREE.Color(hues[t.c]); for (const [bx, by, bz, br] of blobs) { const n = Math.round(24 * br); for (let k = 0; k < n; k++) { const u = R() * 2 - 1, a = R() * TAU, q = Math.sqrt(1 - u * u), nx = q * Math.cos(a), ny = u, nzz = q * Math.sin(a); if (ny < -.55 || nzz < -.6) continue; const rr = br * (.68 + R() * .32); cards.push([bx + nx * rr, by + ny * rr * .82, bz + nzz * rr, (.62 + R() * .3) * s, nx, ny, nzz, R() * TAU, c.r * (.85 + R() * .3), c.g * (.85 + R() * .3), c.b * (.85 + R() * .3), cl((by + ny * rr - y - 2.6 * s) / (3.8 * s))]); } }
  }
  for (let i = 0; i < 46; i++) { // undergrowth hedges at the treeline
    const a = i / 46 * TAU, r = 21.6 + R() * 1.6, x = Math.cos(a) * r * 1.05, z = Math.sin(a) * r; if ((Math.abs(x) < 3.2 && z > 0) || (Math.abs(z) < 2.6 && x > 0) || (x < 0 && Math.abs(z + 5) < 2.5) || walk(x, z) < .5) continue; const y = heightAt(x, z), s = .6 + R() * .5, c = new THREE.Color(hues[4 + (R() * 2 | 0)]).lerp(new THREE.Color(0x6a7a30), R() * .6); bushes.push({ x, z, y: 1, t: -9 });
    for (let k = 0; k < 16; k++) { const u = R(), b = R() * TAU, q = Math.sqrt(1 - u * u), nx = q * Math.cos(b), nn = q * Math.sin(b); cards.push([x + nx * s * 1.2, y + .15 + u * s, z + nn * s, .5 + R() * .2, nx, u, nn, R() * TAU, c.r, c.g, c.b, u + 2]); } for (let k = 0; k < 40; k++) Burn.plant(x + (R() - .5) * s * 3, z + (R() - .5) * s * 2.6, 2);
  }
  let leafy; {
    const m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }), a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), c0 = attribute('i2', 'vec4'), hedge = step(1.5, c0.w), c = vec4(c0.xyz, c0.w.sub(hedge.mul(2))), g = positionGeometry, T = U.time, blz = burnAt(a.xz), eaten = varying(hedgeBurn(blz.age).mul(blz.m).mul(hedge));
    let shake = float(0); for (let i = 0; i < 4; i++) { const j = jolts.element(i), t = T.sub(j.z).max(0); shake = shake.add(sin(t.mul(19).add(a.y.mul(.8))).mul(exp(t.mul(-2.7))).mul(j.w).mul(smoothstep(3.4, 1.2, length(a.xz.sub(j.xy))))); } const heat = varying(smoothstep(0, .1, blz.age).mul(smoothstep(2.2, 1.4, blz.age)).mul(blz.m).mul(hedge));
    const gust = nz(a.xz.mul(.018).add(vec2(T.mul(.028), T.mul(.013)))).r, sway = sin(T.mul(1.5).add(a.x.mul(.7)).add(a.y)).mul(.045).add(gust.sub(.5).mul(.55)).add(U.gust.mul(sin(T.mul(6).add(a.y.mul(2)).add(a.x)).mul(.12).add(.3))).add(shake).add(windAt(a.xz.add(a.y.mul(.3))).mul(sin(T.mul(9).add(a.x.mul(4)).add(a.y.mul(5))).mul(.075).add(.26))).add(heat.mul(sin(T.mul(15).add(a.x.mul(3))).mul(.35))).mul(c.w.mul(.7).add(.3)), an = b.w.add(sway.mul(.7)), q = vec2(g.x.mul(cos(an)).sub(g.y.mul(sin(an))), g.x.mul(sin(an)).add(g.y.mul(cos(an)))).mul(a.w);
    m.positionNode = a.xyz.add(vec3(sway.mul(.55), sway.mul(-.1).add(shake.mul(.22)).add(heat.mul(c.w).mul(.25)), shake.mul(.3))).add(vec3(q.x, q.y.mul(.72), q.y.mul(-.69)));
    // Canopies between the camera and the player melt away
    const cp = cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(a.xyz, 1))), nd = cp.xy.div(cp.w).sub(U.playerNdc).mul(vec2(1.6, 1)), hide = varying(max(smoothstep(.2, .5, length(nd)), step(a.z, U.player.z.sub(.4))));
    const lt = texture(leafCanvas(), uv()), C = varying(c), N = varying(b.xyz); const cut = lt.a.mul(mix(fract(sin(dot(floor(screenCoordinate.xy), vec2(12.99, 78.23))).mul(43758.5)).mul(.35), float(1), hide));
    const bn = nz(varying(a.xz.mul(.31)).add(uv().mul(.3))).r.sub(.18).mul(1.5).clamp(0, 1), left = bn.sub(eaten.mul(1.02)), ash = smoothstep(.3, .04, left).mul(smoothstep(0, .05, eaten)); m.maskNode = cut.greaterThan(.38).and(left.greaterThan(-.001)); m.maskShadowNode = lt.a.greaterThan(.4);
    m.colorNode = C.rgb.mul(lt.r.mul(1.25)).mul(mix(vec3(.45, .4, .62), vec3(1.12, 1.06, .95), smoothstep(.05, .95, C.a.mul(.6).add(N.y.mul(.35)).add(.15))));
    m.normalNode = transformDirection(normalize(N.add(vec3(0, .25, .15))), cameraViewMatrix); m.colorNode = m.colorNode.mul(ash.mul(-.94).add(1)); const thin = smoothstep(.95, .45, lt.a).mul(.6).add(smoothstep(.35, .9, lt.r).mul(.55)), back = smoothstep(-.35, .75, dot(N, vec3(LD.x, LD.y, LD.z)).negate()).mul(.75).add(smoothstep(.75, .1, abs(dot(N, U.view))).mul(.5)), breeze = varying(windAt(a.xz)); const amber = varying(smoothstep(51, 38, length(a.xz.sub(vec2(WOODX, WOODZ))))), cosy = varying(smoothstep(38, 28, length(a.xz.sub(vec2(TOWN.x, TOWN.z))))); m.emissiveNode = m.colorNode.mul(amber.mul(.12).add(.1)).add(U.rim.mul(C.rgb.mul(lt.r)).mul(smoothstep(.62, .05, dot(N, U.view))).mul(smoothstep(-.1, .6, N.y.sub(N.x.mul(.5)))).mul(.45).mul(ash.oneMinus())).add(vec3(1.5, .42, .05).mul(amber).mul(smoothstep(.62, .85, bn.mul(.6).add(lt.r.mul(.45)))).mul(sin(T.mul(1.3).add(a.x.mul(2)).add(a.y)).mul(.25).add(.6)).mul(.5)).add(C.rgb.mul(C.rgb.mul(.6).add(.4)).mul(vec3(1.25, .8, .34)).mul(thin).mul(back).mul(breeze.mul(.35).add(.8)).mul(ash.oneMinus()).mul(cosy.mul(.3).add(.62))).add(C.rgb.mul(vec3(1.15, .85, .45)).mul(cosy).mul(smoothstep(.45, .95, lt.r)).mul(smoothstep(.35, 1, C.a)).mul(.3)).add(EMBER(smoothstep(.13, .015, left).mul(smoothstep(0, .06, eaten)).mul(smoothstep(1, .93, eaten))));
    const quad = new THREE.PlaneGeometry(2, 2); leafy = (cards, G) => { cards.sort((a, b) => b[2] - a[2]); /* front to back for early depth rejection */ const I = instanced(quad, cards.length, 12), box = new THREE.Box3(); cards.forEach((c, i) => { I.a.set(c, i * 12); box.expandByPoint(V(c[0], c[1], c[2])); }); I.buf.setUsage(THREE.StaticDrawUsage); box.expandByScalar(1.6); I.g.boundingBox = box; I.g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const mesh = new THREE.Mesh(I.g, m); mesh.castShadow = mesh.receiveShadow = true; G.add(mesh); }; leafy(cards, group);
  }

  /* Glowing mushrooms */
  const shroom = (x, z, s) => { // a cap lit from within: deep in the crown, brightest where the flesh is thin, pale warts on top
    const spots = [...Array(9)].map((_, i) => { const a = i * 2.39996 + x, q = Math.sqrt((i + .6) / 9) * .95; return [Math.sin(q * 1.35) * Math.cos(a), Math.cos(q * 1.35), Math.sin(q * 1.35) * Math.sin(a), .14 + (i % 3) * .035]; }), cy = .27 * s, R0 = .15 * s, y0 = heightAt(x, z);
    const cap = new THREE.SphereGeometry(R0, 30, 14, 0, TAU, 0, 1.72), p = cap.attributes.position; for (let i = 0; i < p.count; i++) { const h = p.getY(i) / R0, a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + .06 * Math.sin(a * 5 + x * 9) * (1 - h); p.setXYZ(i, p.getX(i) * f * (1 + Math.max(0, .35 - h) * .22), p.getY(i) * .82, p.getZ(i) * f * (1 + Math.max(0, .35 - h) * .22)); }
    pools.push([x, y0, z, .3 * s]); B.add(tube([V(x, y0 - .02, z), V(x + .02 * s, y0 + .13 * s, z), V(x, y0 + .28 * s, z)], .052 * s, .034 * s, 6, 9, .5), null, 0xe6dcc4, { paint: (X, Y, Z, nx, ny, nz_, k, c) => { const q = cl((Y - y0) / (.28 * s)); return [c.r * (.35 + q * .5), c.g * (.4 + q * .6), c.b * (.4 + q * .7), q * q * .5]; } });
    B.add(cap, M(x, y0 + cy, z, .1, 0, .1), 0x2fb9b4, { paint: (X, Y, Z) => { const dx = (X - x) / R0, dy = (Y - y0 - cy) / R0 / .82, dz = (Z - z) / R0, l = Math.hypot(dx, dy, dz) || 1, rim = cl(1 - dy / l) ** 2; let w = 0; for (const [a, b, c, r] of spots) w = Math.max(w, cl((r - Math.acos(Math.min(1, (dx * a + dy * b + dz * c) / l))) / .05 + .5)); const q = cl(.12 + rim * .95); return [lerp(lerp(.012, .2, q), .8, w), lerp(lerp(.16, .95, q), .92, w), lerp(lerp(.24, .8, q), .78, w), lerp(.12 + q * .62, .42, w)]; } });
    B.add(new THREE.ConeGeometry(R0 * .98, R0 * .3, 26, 1, true).rotateX(Math.PI), M(x, y0 + cy - R0 * .02, z, .1, 0, .1), 0x9ffff0, { paint: (X, Y, Z) => { const g = .55 + .45 * Math.sin(Math.atan2(Z - z, X - x) * 26); return [.2 * g, .85 * g, .75 * g, .8]; } });
  };
  for (let i = 0; i < 17; i++) { const a = R() * TAU, r = 13 + R() * 7, x = Math.cos(a) * r, z = Math.sin(a) * r; if (pondDist(x, z) < .8 || maskAt(x, z)[0] > .2) continue; for (let k = 0; k < 4; k++) shroom(x + (R() - .5) * .8, z + (R() - .5) * .7, .6 + R() * .9); }
  const fires = [];
  const W0 = new Burn(dress(group, { fires, R, low: renderer.low, maskAt, heightAt, pondDist, SHRINE, B, M, V, colliders, pools: [...pools, ...trees.filter(t => Math.hypot(t.x, t.z) < 27).map(t => [t.x, t.y, t.z, 1.35 * t.s])] }));
  group.add(B.build());

  let field, wide, sown; const turf = []; /* every bed of grass, for the second sowing (Masterly) */
  /* Grass: every blade bends to wind, footsteps and shockwaves in the vertex shader */
  {
    const pos = [], idx = [], bl = 9; /* fewer blades, each broader at the foot and with one joint more, so it can droop */ for (let b = 0; b < bl; b++) { const a = b * 2.39996, q = Math.sqrt((b + .5) / bl), ox = Math.cos(a) * q * .3, oz = Math.sin(a) * q * .26, lean = .1 + (b * 7 % 5) * .035, la = a * .35 + .3, h = .58 + (b * 5 % 7) / 7 * .42, base = pos.length / 3; const droop = 1.25 + (b % 3) * .3, at = t => [ox + Math.cos(la) * lean * droop * t ** 2.2, h * t * (1 - .13 * droop * t * t), oz + Math.sin(la) * lean * droop * t ** 2.2]; for (const [t, w] of [[0, .0175], [.4, .0155], [.76, .0098]]) for (const s of [-1, 1]) { const [x, y, z] = at(t); pos.push(x + s * w * Math.sin(la + 1.2), y, z - s * w * Math.cos(la + 1.2) * .5); } pos.push(...at(1)); idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4, base + 3, base + 5, base + 4, base + 4, base + 5, base + 6); }
    const L = []; let tries = 0; while (L.length < (renderer.low ? 11500 : 19000) && tries++ < 120000) { const a = R() * TAU, r = Math.sqrt(R()) * 25, x = Math.cos(a) * r, z = Math.sin(a) * r, k = maskAt(x, z); if (k[0] > .28 || bareHome(x, z) || pondDist(x, z) < .55 || Math.hypot(x, z - SHRINE.z) < 4.85 || Math.hypot(x - CAMP.x - 2, z - CAMP.z + 2.1) < 1.75) continue; if (k[1] > .5 ? R() > .02 : R() > .62 + noise3(x * .35, 0, z * .35) * 1.1) continue; L.push([x, heightAt(x, z), z, (.3 + R() * .26) * (k[1] > .5 ? .55 : 1) * (1 + noise3(x * .2, 4, z * .2) * .5), (R() - .5) * 1.9, R(), R(), 0]); }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setIndex(idx);
    // Split into tiles so the GPU only ever sees the grass in view
    for (const l of L) if (maskAt(l[0], l[2])[0] < .1) Burn.plant(l[0], l[2]); // tufts between the flagstones do not carry a fire
     L.push(...tufts); const plots = new Map(); for (const l of L) { const k = Math.floor(l[0] / 7) + ',' + Math.floor(l[2] / 7); (plots.get(k) || plots.set(k, []).get(k)).push(l); }
    const blades = world => { const m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }), a = attribute('i0', 'vec4'), b = attribute('i1', 'vec4'), g = positionGeometry, T = U.time, hot = burnAt(a.xz), age = hot.age.add(b.y.mul(.22)), rime = world ? smoothstep(.4, .1, abs(b.w.sub(4))) : float(0), took = scar({ raw: hot.raw, age }, .06, .46, 12, 15.5), burnt = took.mul(rime.oneMinus()), thawed = varying(took.mul(rime)), live = varying(hot.m.mul(rime.oneMinus())), wave = windAt(a.xz);
    m.positionNode = Fn(() => {
      const c = cos(b.x), s = sin(b.x), h2 = g.y.mul(g.y).toVar(), bend = vec2(0).toVar(), press = float(0).toVar(), w = nz(a.xz.mul(.02).add(vec2(T.mul(-.045), T.mul(.012)))).r, fl = sin(T.mul(3.1).add(b.y.mul(20)).add(a.x)).mul(.05);
      bend.assign(vec2(w.sub(.42).mul(1.35).add(fl).add(.3).add(U.gust.mul(sin(T.mul(9).sub(a.x.mul(1.6))).mul(.25).add(.85))), w.sub(.5).mul(.35).add(.1)));
      for (let i = 0; i < (renderer.low ? 6 : 8); i++) { const q = U.push.element(i), d = a.xz.sub(q.xy), l = length(d).max(.02), k = smoothstep(q.z, q.z.mul(.25), l).mul(q.w); bend.addAssign(d.div(l).mul(k).mul(1.5)); press.addAssign(k.mul(.4)); }
      const ch = burnt.toVar(); bend.addAssign(U.windDir.mul(wave).mul(sin(T.mul(8).add(b.y.mul(9))).mul(.1).add(1.15))); bend.addAssign(vec2(cos(b.y.mul(40)), sin(b.y.mul(40))).mul(ch).mul(1.5)); const len = a.w.mul(ch.mul(-.6).add(1)).toVar(), o = bend.clamp(-1.7, 1.7).mul(h2).mul(len); return vec3(a.x.add(g.x.mul(c).sub(g.z.mul(s)).mul(len.mul(1.5))).add(o.x), a.y.add(g.y.mul(len).mul(float(1).sub(press.min(.75).mul(g.y))).sub(dot(o, o).mul(.35))), a.z.add(g.x.mul(s).add(g.z.mul(c)).mul(len.mul(1.5))).add(o.y));
    })();
    const base = varying(a.xz), t = varying(g.y), rr = varying(b.z), gs = (world ? texture(tiles.meadow, base.div(TILE)) : texture(gt, gUv(base))).level(float(3)).rgb, gc = gs.mul(gs), who = varying(b.w), is = k => world ? smoothstep(.4, .1, abs(who.sub(k))) : float(0), st = is(3), fr0 = is(4), as = is(5), sc = is(6);
    let tip = mix(mix(vec3(.06, .15, .075), vec3(.19, .235, .05), smoothstep(.02, .1, gc.g).mul(.55).add(rr.mul(.45))), vec3(.3, .185, .04), smoothstep(.86, .98, rr)), root = world ? vec3(.0045, .0095, .0072) : mix(vec3(.0045, .0095, .0072), vec3(.085, .115, .03), who);
    if (world) { tip = mix(tip, mix(vec3(.15, .15, .075), vec3(.27, .205, .115), rr), st); tip = mix(tip, mix(vec3(.2, .3, .34), vec3(.62, .72, .86), t.mul(.8).add(rr.mul(.25))), fr0); tip = mix(tip, mix(vec3(.075, .09, .27), vec3(.2, .13, .42), rr), as); root = mix(root, vec3(.12, .17, .24), fr0); tip = mix(tip, mix(vec3(.012, .06, .035), vec3(.045, .17, .075), rr.mul(.5).add(t.mul(.5))), thawed); root = mix(root, vec3(.004, .014, .012), thawed); tip = mix(tip, mix(vec3(.045, .03, .026), vec3(.42, .17, .035), rr.mul(.75).add(t.mul(.3)).clamp(0, 1)), sc); root = mix(root, vec3(.009, .006, .006), sc); } m.colorNode = mix(mix(root, gc.mul(.42), world ? float(.7).mul(fr0.max(sc).max(as).oneMinus()) : float(.75)) /* the foot of the blade is the ground it grows from, in its own shade */, mix(gc.mul(.35).add(tip.mul(.42)), tip.mul(1.75), smoothstep(.3, 1, t)), smoothstep(.03, .36, t)).mul(canopy(vec3(base.x, 0, base.y))); m.normalNode = transformDirection(vec3(0, .94, .34), cameraViewMatrix); const crest = varying(wave); m.colorNode = m.colorNode.mul(crest.mul(t).mul(vec3(.75, .72, .45)).add(1)); const q0 = varying(age), ch = varying(burnt), fr = smoothstep(11.5, 13.5, q0).mul(smoothstep(22, 16, q0)).mul(live); m.colorNode = mix(m.colorNode.mul(mix(vec3(1), vec3(.75, 1.45, .7), fr)), vec3(.011, .009, .011), ch.mul(.96)); { const ice = rimeAt(base).mul(ch.oneMinus()).toVar(); m.colorNode = mix(m.colorNode, mix(vec3(.05, .12, .17), vec3(.5, .7, .86), t), ice.mul(smoothstep(.1, .8, t)).mul(.85)); } /* hoar frost, thickest at the tips */ m.emissiveNode = m.colorNode.mul(t).mul(.12).add(EMBER(emberFront(q0, t).mul(live))).add(vec3(1.5, .2, .012).mul(smoothstep(.6, .9, rr)).mul(t).mul(smoothstep(.5, .7, q0)).mul(smoothstep(3.6, 1, q0)).mul(live)).add(vec3(.5, .75, .8).mul(thawed).mul(smoothstep(.75, 1, t)).mul(smoothstep(.55, .9, rr)).mul(.35)); // the front, then tips that go on glowing
    { // Light through the blade: from the low sun always a little, and from whoever carries a light behind it; dew (or rime) that catches the eye as it moves
      const lantern = varying(exp(attribute('i0', 'vec4').xz.sub(U.player.xz).length().pow(2).mul(-.22)).mul(smoothstep(-.4, .9, attribute('i0', 'vec4').z.sub(U.player.z)))), dew = varying(smoothstep(.965, 1, sin(b.y.mul(610).add(dot(cameraPosition.xz, vec2(1.9, 1.3))).add(positionGeometry.x.mul(37)).add(T.mul(.35)))).mul(smoothstep(.86, 1, positionGeometry.y.add(.1)))), thin = smoothstep(.25, 1, t).mul(ch.oneMinus());
      m.emissiveNode = m.emissiveNode.add(tip.mul(vec3(1.5, 1.25, .45)).mul(thin.mul(thin)).mul(crest.mul(.3).add(.1))).add(tip.mul(vec3(2.4, 1.45, .5)).mul(lantern).mul(thin).mul(.6)).add(mix(vec3(1, .92, .7), vec3(.7, .92, 1.15), fr0).mul(dew).mul(thin).mul(.8)); }
    if (world) m.emissiveNode = m.emissiveNode.add(vec3(.16, .3, 1).mul(as).mul(smoothstep(.7, 1, t)).mul(smoothstep(.55, .9, rr)).mul(crest.mul(.8).add(.35)).mul(ch.oneMinus()).mul(.8)); return m; };
    const bald = (x, z, world) => world ? roadAt(x, z) < 1.75 || plaza(x, z) > .3 || PONDS.some(p => Math.hypot(x - p[0], z - p[1]) < p[2] + .2) || stones.at(x, z) || houses.under(x, z, .15) || HEARTS.some(h => Math.hypot(x - h.x, z - h.z) < 6.2) : maskAt(x, z)[0] > .08 || bareHome(x, z) || pondDist(x, z) < .55 || Math.hypot(x, z - SHRINE.z) < 4.85 || Math.hypot(x - CAMP.x - 2, z - CAMP.z + 2.1) < 1.75;
    const bed = (m, list) => { const I = instanced(bg, list.length, 8), box = new THREE.Box3(); list.forEach((l, i) => { I.a.set(l, i * 8); box.expandByPoint(V(l[0], l[1], l[2])); }); I.buf.setUsage(THREE.StaticDrawUsage); box.expandByScalar(.9); I.g.boundingBox = box; I.g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const mesh = new THREE.Mesh(I.g, m); mesh.receiveShadow = true; return mesh; };
    const tuft = (m, list, G) => { const mesh = bed(m, list); G.add(mesh); turf.push({ mesh, G, m, a: mesh.geometry.attributes.i0.data.array, n: list.length, world: m !== home }); }, home = blades(false);
    /** Masterly: new tufts between the old ones, from dice of their own, so that nothing else in the land moves; and the old ones throw shadows. Sown the first time somebody asks. */
    sown = rich => { const D = rng(90210), v = new Float32Array(8); for (const q of turf) { q.mesh.castShadow = rich; if (rich && !q.more) { const L = []; for (let i = 0; i < q.n; i++) { v.set(q.a.subarray(i * 8, i * 8 + 8)); const w = D() * TAU, r = .14 + D() * .24, x = v[0] + Math.cos(w) * r, z = v[2] + Math.sin(w) * r; if (v[1] !== .01 && !bald(x, z, q.world)) L.push([x, heightAt(x, z), z, v[3] * (.72 + D() * .34), (D() - .5) * 1.9, D(), D(), v[7]]); } q.more = L.length ? bed(q.m, L) : new THREE.Group(); q.G.add(q.more); } if (q.more) q.more.visible = rich; } }; field = list => { wide ||= blades(true); tuft(wide, list.blades, list.group); };
    for (const list of plots.values()) tuft(home, list, group);
  }
  /* Drifting leaves and fireflies: no per-frame CPU work at all */
  {
    const m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }), i = float(instanceIndex), h = k => hash(i.mul(7).add(k)), T = U.time, g = positionGeometry, t = fract(T.mul(.055).mul(h(1).mul(.6).add(.7)).add(h(2))), w = T.mul(h(3).add(1)).add(h(4).mul(9));
    const near = (v, L, o) => v.add(L / 2).sub(o).mod(L).sub(L / 2).add(o), gone = step(U.weather.z, h(9)).mul(-50), c = vec3(near(h(5).sub(.5).mul(46).add(t.mul(7)).add(U.gust.mul(t.mul(9))).add(sin(w).mul(.6)), 46, U.player.x), t.oneMinus().mul(8).add(.05).add(gone), near(h(6).sub(.5).mul(42).add(cos(w.mul(.8)).mul(.5)), 42, U.player.z)), dry = c => c.sub(vec3(0, indoors(c.xz).mul(60), 0)), a = w.mul(1.7), s = h(7).mul(.07).add(.08).mul(smoothstep(0, .06, t)).mul(smoothstep(1, .96, t)).mul(/* no leaf hangs before a hero's coat on the title */ mix(float(1), smoothstep(3, 3.9, length(c.xz.sub(vec2(.1, -.9)))), U.stage));
    m.positionNode = dry(c).add(vec3(g.x.mul(cos(a)), g.x.mul(sin(a)).mul(.7).add(g.y.mul(.3)), g.y.mul(.8)).mul(s)); m.maskNode = varying(g.xy).length().lessThan(1).and(abs(varying(g.y)).lessThan(varying(g.x).mul(-.35).add(.55))); m.colorNode = varying(mix(vec3(.62, .17, .04), vec3(.75, .42, .07), h(8))); m.emissiveNode = m.colorNode.mul(.22);
    const quad = new THREE.PlaneGeometry(2, 2), im = Object.assign(new THREE.InstancedBufferGeometry(), { index: quad.index, attributes: quad.attributes, instanceCount: 620 }); const lm = new THREE.Mesh(im, m); lm.frustumCulled = false; group.add(lm);
    const f = new THREE.MeshBasicNodeMaterial(PREMULT), T2 = T.mul(.32), c2 = vec3(near(h(11).sub(.5).mul(42).add(sin(T2.mul(h(12).add(.6)).add(h(13).mul(40))).mul(2)), 42, U.player.x), U.open.mul(U.open).mul(-40).add(h(14).mul(2)).add(.5).add(sin(T2.mul(2).add(h(15).mul(20))).mul(.4)), near(h(16).sub(.5).mul(38).add(cos(T2.mul(h(17).add(.5)).add(h(18).mul(30))).mul(2)), 38, U.player.z));
    f.positionNode = dry(c2).add(vec3(g.x, g.y.mul(.64), g.y.mul(-.77)).mul(.11)); const bl = varying(smoothstep(-.2, .9, sin(T.mul(h(19).add(.8)).add(h(20).mul(30))))), r = varying(g.xy).length(); f.colorNode = vec4(vec3(1, .78, .25).mul(exp(r.mul(r).mul(-7)).sub(.001).max(0).mul(.5).add(smoothstep(.22, .1, r).mul(2.2))).mul(bl), 0);
    const fm = new THREE.Mesh(Object.assign(new THREE.InstancedBufferGeometry(), { index: im.index, attributes: im.attributes, instanceCount: 130 }), f); fm.frustumCulled = false; fm.renderOrder = 3; group.add(fm);
  }
  await say(.38, 'Building Askhögen Haven');
  const kit = new Kit(group), glows = [], smoke = [], wild = [], pool = (x, z, r, y = heightAt(x, z)) => tile(x, z).pools.push([x, y, z, r]), street = kit.lamps = new Lamps(kit), lampAt = (x, z, shade = true) => { const c = { x, z, r: .26, h: 3, lamp: 1 }; solid(c); street.put(x, z, { spots, glows, fires }, c); if (shade) pool(x, z, .62); }; defineAll(kit); for (const [x, z] of LANTERNS) lampAt(x, z, false);
  await say(.44, 'Growing four countries'); const wares = new Breakables(kit); placeTown({ kit, solid, lampAt, pool, smoke, fires, glows }); const houses = new Houses(group, { kit, solid, pool, fires, glows, spots, smoke }); const peak = placePeak({ kit, solid, fires, glows, spots }); const surf = planPools(houses, [...WELLS.map(w => [w.x, w.z, 2.6]), ...PONDS.map(([x, z, r]) => [x, z, r + .8])]), still = rounds(surf), stones = new Flagstones([...still, ...WELLS.map(w => [w.x, w.z, 1.7]), ...PONDS.map(([x, z, r]) => [x, z, r * 1.12]), ...HEARTS.map(h => [h.x, h.z, 6.4]), ...HEARTS.map(h => [h.x, h.z - 8.6, 2.2])]); const wells = new Wells(group, { kit, solid, pool, glows }), orrery = new Orrery(group), star = new Orrery(group, { ...FOUNT, s: .56, town: true }), fount = new Fountain(group), folk = new Townsfolk(group, TRADES), guests = new Guests(group, houses), bell = new Bell(group), life = new Townlife(group, renderer.low);
  const water = new Water(group, { pools: [{ ...POND, zs: 1.25, wob: [.11, 1, .06, 0], ice: 0, snow: 0 }, ...PONDS.map(([x, z, r], i) => ({ x, z, r, zs: 1, wob: [.09, i * 1.7, .05, 2], ice: 1, snow: 1 }))], rocks: BOULDERS.filter(b => pondDist(b[0], b[1]) < b[2] + .6), lamps: LANTERNS.map(([x, z]) => [x + .46, 2.3, z + .16]).sort((a, b) => Math.hypot(a[0] - POND.x, a[2] - POND.z) - Math.hypot(b[0] - POND.x, b[2] - POND.z)).slice(0, 2).map(l => [...l, 1.5, .72, .26]) }); const open = (x, z, r) => colliders.every(c => (c.x - x) ** 2 + (c.z - z) ** 2 > (c.r + r) ** 2) && grid.near(x, z).every(c => (c.x - x) ** 2 + (c.z - z) ** 2 > (c.r + r) ** 2) && PONDS.every(p => Math.hypot(p[0] - x, p[1] - z) > p[2] + r) && pondDist(x, z) > r && still.every(p => (p[0] - x) ** 2 + (p[1] - z) ** 2 > (p[2] + r) ** 2); sowFires({ kit, solid, fires, glows, open, pool }); const ways = placeRoute({ kit, solid, open, pool }), wayside = new Wayside(placeWayside({ kit, solid, open, pool, ways, walk, roadAt, glows })), route = new Route(group, ways, glows), frontiers = (placeVoid({ kit, glows, solid }), new Frontiers(group)); const lands = sow({ surf,  houses, wares, free: open, fires, glows, kit, solid, lampAt, tile, trees: wild, low: renderer.low, stones, smoke }); const landGlow = new LandGlow(group, lands.surf), colossi = new Colossi(kit), spores = new Spores(kit); group.userData.wonders = sowWonders({ kit, solid, houses, wares, stones, tile, low: renderer.low, first: o => colossi.sow({ ...o, solid, houses, tile, open, wares }) }); const throne = new Throne(group, kit); sowFires({ kit, solid, fires, glows, open, pool }, true); group.traverse(q => { if (q.isMesh && !q.material.transparent && q.geometry.attributes.position?.count === 625) q.renderOrder = 900; }); /* the ground last of the solid things: what stands on it is then never painted twice */ stones.build(tile); performance.mark('boot: things placed'); await kit.ready(() => new Promise(r => setTimeout(r))); performance.mark('boot: things built'); sunbeams(group); await say(.5, 'Sowing the grass');
  { const m = new THREE.MeshBasicNodeMaterial(PREMULT), a = attribute('i0', 'vec4'), g = positionGeometry, e = varying(g.xz), d = length(e), flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); const wr = a.w.abs(), firm = varying(step(a.w, 0)); /* a negative radius: something heavy, a deeper shadow */ m.positionNode = vec3(a.x.add(g.x.mul(wr)).add(wr.mul(firm.mul(-.08).add(.12))), a.y.add(.022), a.z.add(g.z.mul(wr)).sub(wr.mul(firm.mul(-.06).add(.08)))).add(U.view.mul(.12)); m.colorNode = vec4(0, 0, 0, smoothstep(1, mix(float(.15), float(.4), firm), d).mul(mix(float(.52), float(.8), firm)));
    var wilds = new Wilds(group, { solid, spots, pool, near: (x, z) => [...grid.near(x, z), ...colliders.filter(c => c.x !== undefined && Math.abs(c.x - x) < 8 && Math.abs(c.z - z) < 8)] });
    for (const r of REALMS) if (r.kind === 'dungeon') { const q = SIGHTS.find(q => q.id === r.gate); if (q) for (const s of [-1, 1]) { pool(q.x + s * 3.3, q.z - 4.8, -1.75); if (r.id === 'hour') pool(q.x + s * 5.4, q.z - 3.7, -1.35); } }
    { /* whatever stands on the ground touches it: a firm dark foot under everything that has none yet */ let feet = 0; const seen = new Map(), key = (x, z) => (x >> 2) + ',' + (z >> 2); for (const c of cells.values()) for (const p of c.pools) { const k = key(p[0], p[2]); seen.has(k) ? seen.get(k).push(p) : seen.set(k, [p]); }
      const has = (x, z, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of seen.get(key(x + i * 4, z + j * 4)) || []) if (p[3] < 0 && Math.hypot(p[0] - x, p[2] - z) < r * .7) return true; return false; };
      for (const c of new Set([...colliders, ...[...grid.m.values()].flat()])) { if (c.y || c.cap || c.z < EDGE || houses.under(c.x, c.z, .3) || pondDist(c.x, c.z) < c.r || PONDS.some(p => Math.hypot(p[0] - c.x, p[1] - c.z) < p[2] + c.r) || Math.hypot(c.x - FOUNT.x, c.z - FOUNT.z) < 6 || Math.abs(heightAt(c.x, c.z)) > .3) continue; const r = c.box ? Math.min(c.box[0], c.box[1]) * 1.15 : c.r; if (r > .16 && r < 1.9 && !has(c.x, c.z, r)) { pool(c.x, c.z, -(r * 1.24 + .1)); feet++; } } performance.mark('boot: feet ' + feet); }
    for (const c of cells.values()) { group.add(c.group); if (c.cards.length) leafy(c.cards, c.group); if (c.blades.length) field(c); if (c.pools.length) { const I = instanced(flat, c.pools.length, 4); c.pools.forEach((p, i) => I.a.set(p, i * 4)); I.buf.setUsage(THREE.StaticDrawUsage); const q = new THREE.Mesh(I.g, m); q.frustumCulled = false; q.renderOrder = 1; c.group.add(q); } c.cards = c.blades = c.pools = null; } }
  for (const c of colliders) grid.add(c);
  grade.hear(rich => sown(rich)); lustreFor(renderer);
  const alive = new Alive(kit, houses);
  let seal; { // While the vigil lasts, a wall of rising light closes the ways out
    const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide }), v = varying(uv()), k = uniform(0), n = texture(noiseTex, vec2(v.x.mul(9), v.y.mul(.35).sub(U.time.mul(.12)))).r, n2 = texture(noiseTex, vec2(v.x.mul(23), v.y.mul(.8).sub(U.time.mul(.21)))).g; m.colorNode = vec4(mix(vec3(.3, .1, .75), vec3(.95, .6, 1.5), smoothstep(.5, .75, n2)).mul(smoothstep(.36, .72, n.mul(.7).add(n2.mul(.4))).mul(v.y.oneMinus().pow(1.6)).add(smoothstep(.05, .0, v.y).mul(.8))).mul(k).mul(.75), 0); seal = new THREE.Mesh(new THREE.CylinderGeometry(20.9, 20.9, 2.3, 96, 1, true).translate(0, 1.15, 0), m); seal.renderOrder = 5; seal.visible = false; seal.k = k; group.add(seal); }
  const sky = new Weather(scene, renderer, { hemi, key }), magic = [...glows.filter(q => q[3] > 1.2 || q[4]).map(q => ({ x: q[0], z: q[2], r: 4.6 + q[3] * 1.6, c: [[2.6, 1.15, .3], [4.1, .5, .8], [.4, 2.2, 6.2], [2.4, .9, 5.6]][q[4] || 0].map(v => v * (q[5] || 1)) })), ...HEARTS.map(h => { const c = new THREE.Color(h.c); return { x: h.x, z: h.z - 5, r: 11, c: [c.r * 3.4, c.g * 3.4, c.b * 3.4] }; }), { x: SHRINE.x, z: SHRINE.z + 1, r: 10, c: [2.6, 1.2, 5] }, { x: FOUNT.x, z: FOUNT.z, r: 12, c: [.3, 1.9, 4.6] }], charm = [], beacon = new Beacon(group, magic);
  let halo; { // Lit air around the lanterns and the campfire, breathing with the flame
    const L = [[CAMP.x, .75, CAMP.z, 2.7], ...glows], I = halo = instanced(new THREE.PlaneGeometry(2, 2), L.length, 8); L.forEach((l, i) => I.a.set([...l.slice(0, 4), l[4] || 0, 0, 0, 0], i * 8)); I.buf.setUsage(THREE.StaticDrawUsage);
    const m = new THREE.MeshBasicNodeMaterial(PREMULT), a = attribute('i0', 'vec4'), fl = nz(vec2(U.time.mul(.11).add(a.x.mul(.37)), a.z.mul(.21))).r.sub(.5).mul(1.1).add(sin(U.time.mul(11).add(a.x)).mul(.03)).add(1), hue = varying(attribute('i1', 'vec4').x), k = varying(fl.mul(mix(float(.5), float(.17), step(1.2, a.w)))), p = varying(positionGeometry.xy);
    m.positionNode = a.xyz.add(cameraWorldMatrix.mul(vec4(positionGeometry.xy.mul(a.w).mul(fl.mul(.12).add(.88)), .9, 0)).xyz); m.colorNode = Fn(() => { const r = length(p).toVar(); const warm = mix(vec3(1, .3, .07), vec3(1, .62, .24), smoothstep(.6, .05, r)), c = mix(mix(warm, vec3(1.3, .12, .2), smoothstep(.5, .9, hue)), vec3(.1, .4, 1.5), smoothstep(1.5, 1.9, hue)).mul(1).add(vec3(.45, -.22, 0).mul(smoothstep(2.5, 2.9, hue))); return vec4(c.mul(exp(r.mul(r).mul(-5.5)).sub(.0041).max(0).mul(.3).add(exp(r.mul(-9)).mul(.35).mul(smoothstep(1, .5, r)))).mul(k), 0); })();
    const q = new THREE.Mesh(I.g, m); q.frustumCulled = false; q.renderOrder = 4; group.add(q);
  }
  fires.push({ x: CAMP.x, y: .1, z: CAMP.z, h: 1.35, r: .36, rate: 2.2, wisp: 2.5, kept: true }, { x: CAMP.x - .22, y: .1, z: CAMP.z + .12, h: .82, r: .22, rate: .4 }, { x: CAMP.x + .24, y: .1, z: CAMP.z + .06, h: .74, r: .2, rate: .4 }, { x: CAMP.x + .02, y: .1, z: CAMP.z - .24, h: .9, r: .22, rate: 0 });
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .4; fires.push({ x: CAMP.x - 1.9 + Math.cos(a) * .27, y: .02, z: CAMP.z - .2 + Math.sin(a) * .27, h: .3 + (i % 2) * .08, r: .08, rate: i ? 0 : 1 }); } // licking up round the cauldron
  const heights = new Heights(group, { solid, spots, magic, fires });
  const lit0 = group.children.length, mine = new Set(street.list.map(u => u.flame)), hearths = fires.filter(f => !f.small && f.h > .45 && !mine.has(f)), sparks = createFires(group, fires.filter(f => !hearths.includes(f))), tongues = group.children.slice(lit0).map(q => { const buf = q.geometry.attributes.i0.data; return { q, buf, all: buf.array.slice() }; }), seat = { x: 1e9, z: 0, far: false }; street.tie({ glows, halo, tongues, magic, first: 1, seat, group }); const embers = new Fires(group, [...hearths, ...peak.blue.map(b => ({ ...b, el: 2, name: 'the ice brazier' }))], { glows, spots, magic, smoke, halo });
  /** Every lamp in the land has a flame; only those one could see are sent on. Shells stay ahead of cores, as they were laid out. */
  const kindle = (px, pz, far = false) => { if (seat.far === far && Math.abs(px - seat.x) + Math.abs(pz - seat.z) < 1.6) return; Object.assign(seat, { x: px, z: pz, far }); const w = far ? 74 : 25, zn = far ? 74 : 29, zs = far ? 60 : 20; for (const { q, buf, all } of tongues) { const a = buf.array; let n = 0; for (let i = 0; i < all.length; i += 8) if (Math.abs(all[i] - px) < w && all[i + 2] - pz > -zn && all[i + 2] - pz < zs) { for (let k = 0; k < 8; k++) a[n * 8 + k] = all[i + k]; n++; } if (!n) { for (let k = 0; k < 8; k++) a[k] = all[k]; n = 1; } q.geometry.instanceCount = n; buf.clearUpdateRanges(); buf.addUpdateRange(0, n * 8); buf.needsUpdate = true; } };
  // A second fire in the middle of the great circle, lit only while the title shows
  const vigil = new THREE.Group(), VG = { x: .02, z: -1.35 }; { const T = new PropBatch(); firepit(T, { M, V, tube, R: rng(77), CAMP: VG }); vigil.add(T.build(), emberBed(VG)); } vigil.sparks = createFires(vigil, [[.03, -.1, 1.12, .19, 3, 2.4], [-.27, .06, .8, .15, .5], [.29, .03, .68, .15, .5], [.08, .25, .48, .14, 0], [-.15, -.3, .88, .14, 0]].map(([x, z, h, r, rate, wisp]) => ({ x: VG.x + x, y: .1, z: VG.z + z, h, r, rate, wisp }))); group.add(vigil);
  const spire = new Frostspire(group, { chunks, tiles, blue: peak.blue, ropes: peak.ropes }); const loose = wares.list, debris = new Debris(group, (x, z) => grid.near(x, z)); let jn = 0;

    const four = [], W = {
    key, colliders, near: (x, z) => grid.near(x, z), solid, houses, guests, folk, bell, colossi, throne, /* how much higher or lower than the hero's own floor a body stands */ floor: (x, z, o) => { const far = x > FAR, high = far || z < EDGE, y = o ? houses.level(o) : far ? realmLevel(x, z) : high ? peakLevel(x, z) : 0; return y > .01 || high ? y - houses.H : (water.wades(x, z) ? -.2 : stones.at(x, z)) - houses.H; }, wells, route, wayside, frontiers, sky, kit, wild, pines: [...kit.parts.get('pineA').list, ...kit.parts.get('pineB').list], chunks, cells, urns: loose, wares, debris, LD, vigil, sun: key, trees, maskAt, boulders: BOULDERS,
    SHRINE, contacts: [...trees.filter(t => Math.hypot(t.x, t.z) < 23).map(t => ({ x: t.x, z: t.z, r: 1.7 * t.s })), ...LANTERNS.map(([x, z]) => ({ x, z, r: .62 })), { x: CAMP.x - .75, z: CAMP.z - 1.75, r: 1.15 }, { x: CAMP.x - 1.9, z: CAMP.z - .15, r: .8 }], // soft shade under everything that stands here
    /** How far one can throw or charge from here before something solid stands in the way. */
    reach(x, z, dx, dz, max, w = 0, low = .6, walls = false) {
      const fy = W.fy || 0;      let end = max; const seen = new Set(); for (let d = 0; d <= end; d += .5) {
        const X = x + dx * d, Z = z + dz * d; if (walk(X, Z) > 2.5) { end = Math.min(end, d); break; }
        for (const c of grid.near(X, Z)) { if (c.lamp || c.h <= low || walls && !c.wall || c.alive === false || c.y1 !== undefined && (fy < c.y0 || fy >= c.y1) || seen.has(c)) continue; seen.add(c); const ex = c.x - x, ez = c.z - z, along = ex * dx + ez * dz, lat = Math.max(0, Math.abs(ex * dz - ez * dx) - w); if (along <= 0 || lat >= c.r) continue; let hit = along - Math.sqrt(c.r * c.r - lat * lat); // where the flat front of the beam, edges and all, first touches
          if (c.box) { hit = Math.max(.1, hit); while (hit < along + c.r && ![-w, 0, w].some(o => inside(c, x + dx * hit - dz * o, z + dz * hit + dx * o))) hit += .06; if (hit >= along + c.r) continue; }
          if (hit > .15) end = Math.min(end, hit); } } return end; },
    /** Do these two stand on ground that meets? On the mountain a slope counts as one floor. */
    even: (a, b, m = 1.65) => { const d = Math.abs((a.fy || 0) - (b.fy || 0)); return d < m || a.z < EDGE && b.z < EDGE && d < 1.2 + .5 * Math.hypot(a.x - b.x, a.z - b.z) && d < 6; },
    alive, landGlow, spire, heights, wilds, breakUrn(u) { wares.break(u); }, resetUrns() { wares.reset(); street.reset(); }, lamps: street,
    burn: W0, water, orrery, seal, fires: embers,
    /** Shake whatever is in leaf round here; it drops a few. */
    jolt(x, z, r, k = 1) { const G = this.game; if (G?.snow) { G.snow.shake(x, z, r, k); G.snow.crater(x, z, r * .8); } const T = U.time.value; let n = 0; for (const t of Math.hypot(x, z) < 30 ? trees.concat(bushes) : wild) { if (n > 1 || T - (t.t ?? -9) < .7 || (t.x - x) ** 2 + (t.z - z) ** 2 > (r + 1.3) ** 2) continue; t.t = T; n++; jolts.array[jn = (jn + 1) % 4].set(t.x, t.z, T, .5 * k); const s = t.s; debris.shed(t.x + (x - t.x) * .3, s ? t.y + 3.5 * s : 1.1, t.z + (z - t.z) * .3 + (s ? .8 : 0), 4 + (Math.random() * 3 | 0), s ? 1.5 : .7); } return n; },
    /** Push a circle out of solid scenery and back inside the clearing; what is left of its speed slides along. */
    resolve(o, r) {
      for (let n = 0; n < 2; n++) {
      settle(o, r, grid.near(o.x, o.z), wares.near(o.x, o.z));
      water.hold(o, r);
      if (W.sealed) { const d = Math.hypot(o.x, o.z), L = WORLD.radius - r; if (d > L) { o.x *= L / d; o.z *= L / d; } } else if (W.arena) W.arena.hold(o, r); else confine(o, r); if (W.instance?.doors.length) W.instance.hold(o, r);
      }
      settle(o, r, grid.near(o.x, o.z), wares.near(o.x, o.z));
    },
    blocked(x, z) { const fy = W.fy || 0; if (W.arena) for (const b of W.arena.blocks || []) if ((x - b.x) ** 2 + (z - b.z) ** 2 < b.r * b.r) return true; for (const c of grid.near(x, z)) if (c.h > .6 && c.alive !== false && (c.y1 === undefined || fy >= c.y0 && fy < c.y1) && (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r && inside(c, x, z)) return true; return walk(x, z) > 2.5; },
    /** Switch on what can be seen from here. */
    show(px, pz, far) { kindle(px, pz, !!far); { const on = Math.hypot(px - TOWN.x, pz - TOWN.z) < (far ? 60 : 25 + 12 * W.vast) && (!far || !kit.see || kit.see(TOWN.x, TOWN.z, TOWN.r)); folk.show(on); guests.show(on); life.show(on); } const v = W.vast, wx = far ? 46 : 5 + 13 * v, zn = far ? 46 : 9 + 12 * v, zs = far ? 30 : 4 + 9 * v; for (const L of [chunks, cells.values()]) for (const c of L) c.group.visible = Math.abs(c.x - px) < wx + c.half && c.z - pz > -zn - c.half && c.z - pz < zs + c.half && (!far || !kit.see || kit.see(c.x, c.z, c.half * 1.42)); },
    /** Seen far and wide (title, film, bag) only what lies before the lens is drawn; the margin keeps shadows that reach in from outside. */
    aim(cam, far) {
      if (!far) { kit.see = kit.eye = W.eye = null; return; } const e = cam.matrixWorld.elements, x = cam.position.x, z = cam.position.z, l = Math.hypot(e[8], e[10]) || 1, dx = -e[8] / l, dz = -e[10] / l, E = W.eye; const demo = !!W.game?.demo?.on; if (E && E.demo === demo && Math.abs(E.x - x) + Math.abs(E.z - z) < 1.2 && E.dx * dx + E.dz * dz > .9985) return; W.eye = kit.eye = { x, z, dx, dz, demo }; kit.turned = true;
      const tan = Math.tan(cam.fov * Math.PI / 360) * cam.aspect * 1.08, side = Math.sqrt(1 + tan * tan); kit.see = (X, Z, r) => { const ax = X - x, az = Z - z, f = ax * dx + az * dz; return f > -r - 5 && Math.abs(ax * dz - az * dx) < Math.max(0, f) * tan + (r + 4.5) * side || !!W.game?.demo?.on && Math.hypot(X - W.game.demo.at.x, Z - W.game.demo.at.z) < 11 + r; };
    },
    update(dt, t, px, pz, g) {
      houses.update(dt, g, group); if (g.state !== 'title') alive.update(g, dt);
      const far = g?.state === 'title' || g?.bag?.k > 0; W.vast = kit.vast = g?.rig?.vast || 1.4; W.aim(g?.rig?.cam, far && !!g?.rig); W.show(px, pz, far); if (far !== W.far) { W.far = kit.far = far; kit.near(px, pz, true); } else kit.near(px, pz, false, far ? null : g?.rig?.cam); sky.update(dt, t, px, pz, g); landGlow.update(sky.w, px, pz); spire.update(dt, t, g, px, pz); heights.update(dt, t, W.game, px, pz); wilds.update(dt, t, W.game, px, pz); U.flash.value = sky.flash; wells.update(dt, t, W.fx, px, pz); if (W.fx) { route.update(dt, t, W.game, px, pz); wayside.update(dt, W.game, px, pz); frontiers.update(dt, t, W.game, px, pz); } orrery.update(t, px, pz); star.update(t, px, pz); fount.update(dt, W.fx, px, pz); folk.update(dt, t, g, W.fx, px, pz); guests.update(dt, t, g, W.fx, px, pz); bell.update(dt, t, px, pz); colossi.update(dt, t, g, W.fx, px, pz); throne.update(dt, t, g, W.fx, px, pz); beacon.update(t, px, pz, far, houses); if (g?.player && g.fx) street.update(g, dt); spores.update(dt, W.fx, px, pz); life.update(dt, g, px, pz); water.update(dt, g, px, pz); seal.k.value += ((W.sealed ? 1 : 0) - seal.k.value) * (1 - Math.exp(-3 * dt)); seal.visible = seal.k.value > .01;
      if (W.fx) for (const s of smoke) if (Math.abs(s[0] - px) < 21 && s[2] - pz > -23 && s[2] - pz < 15 && Math.random() < dt * 3.2 * (s[4] ?? 1)) W.fx.sprite(6, s[0], s[1], s[2], .28 * s[3], s[1] < 1 ? 2.4 : 3.4, s[1] < 1 ? 0x3c3436 : 0x8a8290, { vy: 1.1, vx: .45, vz: -.1, grow: .55, a: .26 });
      { const s = far ? 1 : Math.max(1, Math.ceil(W.vast / 1.38 * 10 - .2) / 10) * 1.08, c = key.shadow.camera; if (Math.abs(c.right - 21 * s) > .01) { c.right = 21 * s; c.left = -c.right; c.top = 19 * s; c.bottom = -c.top; c.updateProjectionMatrix(); } } /* shadows reach as far as the picture does */
      const step = 42 / 2048 * 4, sx = Math.round(px / step) * step, sz = Math.round((pz - 2) / step) * step; key.target.position.set(sx, 0, sz); key.position.set(sx + LD.x * 36, LD.y * 36, sz + LD.z * 36);
      { const q = W.staff, k = q ? .35 : 0, X = px + .3, Z = pz + 1.6; hearth.position.set(q ? lerp(X, q.x, k) : X, 2.9, q ? lerp(Z, q.z + .5, k) : Z); W.pulse = Math.max(0, (W.pulse || 0) - dt * 3.2); hearth.color.setRGB(1, .47, .19).lerp(W.tint || hearth.color, .3 + W.pulse * .45); hearth.intensity = 14 + W.pulse * 30; } const near = four; near.length = 0; for (const s of spots) { s.d = Math.hypot(s.x - px, s.z - pz) + (s.home ? s.home === houses.now ? Math.abs(s.y - 2 - houses.H) * 3 : 60 : houses.in ? 14 : 0); let i = near.length; while (i && near[i - 1].d > s.d) i--; if (i < 4) { near.splice(i, 0, s); if (near.length > 4) near.pop(); } } const lim = near[3].d; { // the five nearest things of magic light their surroundings; the fifth fades to nothing before another takes its place
        charm.length = 0; for (const s of magic) { s.d = Math.hypot(s.x - px, s.z - pz + 1) - s.r * .5; let i = charm.length; while (i && charm[i - 1].d > s.d) i--; if (i < 6) { charm.splice(i, 0, s); if (charm.length > 6) charm.pop(); } } const lim = charm[5]?.d ?? 99;
        for (let i = 0; i < 5; i++) { const s = charm[i]; if (!s) { U.lureC.array[i].set(0, 0, 0, 0); continue; } const k = smooth(0, 2.5, lim - s.d) * (houses.in ? .3 : 1) * (.86 + .1 * Math.sin(t * 1.3 + s.x) + .04 * Math.sin(t * 7.1 + s.z)); U.lure.array[i].set(s.x, s.z, 1 / s.r, 0); U.lureC.array[i].set(s.c[0] * k, s.c[1] * k, s.c[2] * k, 0); } } lamps.forEach((l, i) => { const s = near[i]; const f = flicker(t, s.x); l.position.set(s.x + Math.sin(t * 3.1 + s.x) * .04, s.y + (f - 1) * .5 - houses.H, s.z); l.color.set(s.c || 0xff9d45); l.distance = 10.5 * (.94 + f * .06); l.intensity = (s.home ? 9.5 : 33) * s.p * smooth(0, 2.5, lim - s.d) * f; U.blaze.array[i].set(l.position.x, l.position.y, l.position.z, s.c || s.home ? 0 : l.intensity / 33); l.decay = s.home ? 1.1 : 1.6; /* in a room the light also comes back from the walls: softer near, further reaching */ }); if (W.fx) sparks(dt, W.fx, px, pz, houses); embers.update(W.game, dt, t, px, pz);
      crystal(t);
    }
  };
  return W;
}
