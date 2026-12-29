// WebGPU renderer (automatic WebGL2 fallback), post-processing stack and tactical camera.
import * as THREE from 'three/webgpu';
import { pass, uniform, uniformArray, uv, vec2, vec3, vec4, float, Fn, If, smoothstep, mix, dot, sin, fract, renderOutput, length, abs, max, int, texture, textureSize, screenCoordinate, perspectiveDepthToViewZ, inverseSqrt } from 'three/tsl';
import { bloom } from '../vendor/BloomNode.js';
import { noiseTex, U } from './shaders.js';
import { AIR, createAir } from './air.js';
import { clamp, damp, glide, lerp, noise3 } from './util.js';
import { grade } from './grade.js';

/** A lamp that costs one comparison wherever its light does not reach; within reach the same falloff as three's own, but no hotter than two paces off, so that nobody beside a fire burns out to white. */
class ReachingLight extends THREE.PointLightNode {
  static get type() { return 'ReachingLight'; }
  setupDirect(builder) {
    const D = this.getLightVector(builder), R = this.cutoffDistanceNode, P = this.decayExponentNode, on = this.colorNode;
    const k = Fn(() => { const o = vec2(0).toVar(), v = D.toVar(), q = dot(v, v).toVar(); If(q.lessThan(R.mul(R)).and(on.r.add(on.g).add(on.b).greaterThan(0)), () => { const w = q.div(R.mul(R)).toVar(), f = w.mul(w).oneMinus().toVar(); o.assign(vec2(f.mul(f).div(q.pow(P.mul(.5)).max(3)), inverseSqrt(q.max(1e-8)))); }); return o; })().toVar();
    return { lightDirection: D.mul(k.y), lightColor: on.mul(k.x) };
  }
}
THREE.PointLight.registerNode(ReachingLight);

export const PITCH = 50 * Math.PI / 180;
export const VISTA = 30.4; // how far off the lens stands out of doors: room for the clearing, the pack and the spell

export async function createRenderer(canvas) {
  const forceWebGL = /[?&]webgl/.test(location.search);
  const make = force => new THREE.WebGPURenderer({ canvas, antialias: false, forceWebGL: force, ...(/Windows/.test(navigator.userAgent) ? {} : { powerPreference: 'high-performance' }), trackTimestamp: /[?&]gpu/.test(location.search) });
  const r = make(forceWebGL);
  await r.init(); // three swaps to its WebGL2 backend by itself when WebGPU is missing
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.18;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  // Integrated GPUs share memory bandwidth, so they start on a lighter tier (?q=low or ?q=high overrides)
  let vendor = ''; try { vendor = (await navigator.gpu?.requestAdapter())?.info?.vendor || ''; } catch { }
  const q = /[?&]q=(low|high)/.exec(location.search)?.[1];
  r.low = q ? q === 'low' : !r.backend.isWebGPUBackend || /intel|qualcomm|arm|img/i.test(vendor);
  r.backendName = r.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2';
  return r;
}

export function createPost(renderer, scene, camera) {
  const u = { story: uniform(1), hurt: uniform(0), flash: uniform(0), tint: uniform(new THREE.Color(1, 1, 1)), chroma: uniform(0), calm: uniform(1), aspect: uniform(1.6), dim: uniform(0), near: uniform(camera.near), far: uniform(camera.far), dof: uniform(0), focus: uniform(8), haze: uniformArray([...Array(2)].map(() => new THREE.Vector4(0, 0, 0, 0)), 'vec4'), rings: uniformArray([...Array(3)].map(() => new THREE.Vector4(0, 0, 0, 0)), 'vec4') };
  const scenePass = pass(scene, camera, { samples: 4 }); // hardware MSAA
  const src = scenePass.getTextureNode();
  const glow = bloom(src, .7, .56, 1.05); glow.setResolutionScale?.(renderer.low ? .23 : .5); // only HDR values above 1 bloom

  const depthTex = scenePass.getTextureNode('depth'), viewZOf = p => perspectiveDepthToViewZ(depthTex.sample(p).r, u.near, u.far);
  const air = createAir(depthTex, u);
  // Circle of confusion from real depth: sharp around the focus plane, opening up behind it
  const coc = z => smoothstep(1.3, 11, z.negate().sub(u.focus)).add(smoothstep(1.6, 4.5, u.focus.add(z)).mul(.7)).min(1);
  const NB = renderer.low ? 8 : 20;
  const composite = Fn(() => {
    // Shockwaves bend the picture itself: x, y, radius, strength per ring
    const p = uv().toVar(); { const off = vec2(0).toVar(); for (let i = 0; i < 3; i++) { const q = u.rings.element(i), v = p.sub(q.xy).mul(vec2(u.aspect, 1.45)), l = length(v).max(.001), k = l.sub(q.z).div(.055); off.addAssign(v.div(l).mul(k).mul(k.mul(k).mul(-1).exp()).mul(q.w)); } p.subAssign(off.div(vec2(u.aspect, 1))); }
    If(abs(u.haze.element(0).w).add(abs(u.haze.element(1).w)).greaterThan(.0001), () => { // hot air trembles over what burns (w > 0); a singularity winds the picture round itself (w < 0). Outside the circle nothing is touched
      const p0 = p.toVar(); for (let i = 0; i < 2; i++) { const h = u.haze.element(i), v = p0.sub(h.xy).mul(vec2(u.aspect, 1.3)), f = smoothstep(1, .12, length(v).div(h.z.max(.001))), n = texture(noiseTex, p0.mul(vec2(u.aspect, 1)).mul(2.6).add(vec2(0, U.time.mul(.42)))).level(float(0)).rg.sub(.5); p.addAssign(n.mul(f).mul(h.w.max(0)).add(vec2(v.y.negate(), v.x).add(v.mul(.45)).mul(f.mul(f)).mul(h.w.min(0).negate()).div(vec2(u.aspect, 1)))); } });
    // One texel per pixel: what the scene pass drew is what reaches the screen. Depth blur exists on the title only
    const sum = src.sample(p).level(float(0)).rgb.mul(12).toVar(), eye = v => { const l = dot(v, vec3(.0249, .0492, .0092)); return l.div(l.add(.7)).sqrt(); }; // luminance as the eye sees it, 0..1
    If(u.dof.greaterThan(.01), () => { const c0 = coc(viewZOf(p)).toVar(), R = c0.mul(u.dof).mul(.0062).toVar(), jt = fract(fract(dot(screenCoordinate.xy, vec2(.06711056, .00583715))).mul(52.9829189)).mul(2.4).toVar(), jc = jt.cos().toVar(), js = jt.sin().toVar(); If(R.greaterThan(.0006), () => { const acc = src.sample(p).level(float(0)).rgb.mul(.15).toVar(), ws = float(.15).toVar(); for (let i = 0; i < NB; i++) { const a = i * 2.39996, r = Math.sqrt((i + .5) / NB), ox = jc.mul(Math.cos(a) * r).sub(js.mul(Math.sin(a) * r)), oy = js.mul(Math.cos(a) * r).add(jc.mul(Math.sin(a) * r)), q = p.add(vec2(R.mul(ox).div(u.aspect), R.mul(oy))), w = smoothstep(.0, .22, coc(viewZOf(q))).add(.002), s = src.sample(q).level(float(0)).rgb.min(1.6), b = w.mul(dot(s, vec3(.33)).mul(.45).add(.7)); acc.addAssign(s.mul(b)); ws.addAssign(b); } sum.assign(acc.div(ws).mul(12)); }); });
    If(u.dof.lessThan(.01), () => { // a light, contrast-limited edge: never brighter or darker than the neighbours allow, so no halos
      const px2 = vec2(1).div(vec2(textureSize(src, int(0)))), S = (x, y) => src.sample(p.add(vec2(px2.x.mul(x), px2.y.mul(y)))).level(float(0)).rgb.mul(12).toVar(), n1 = S(1, 0), n2 = S(-1, 0), n3 = S(0, 1), n4 = S(0, -1), lo = sum.min(n1).min(n2).min(n3).min(n4).toVar(), hi = sum.max(n1).max(n2).max(n3).max(n4).toVar(), room = hi.sub(lo).mul(.15);
      const avg = n1.add(n2).add(n3).add(n4).mul(.25).toVar(), e0 = eye(sum).toVar(), edge = smoothstep(.02, .12, max(max(abs(eye(n1).sub(e0)), abs(eye(n2).sub(e0))), max(abs(eye(n3).sub(e0)), abs(eye(n4).sub(e0))))).toVar();
      // Storybook: broad surfaces settle into gouache, contours get extra bite
      sum.assign(sum.add(sum.sub(avg).mul(mix(float(.55), mix(float(-.22), float(.73), edge), u.story))).clamp(lo.sub(room), hi.add(room)).max(0)); });
    If(u.chroma.greaterThan(.0004), () => { const e = p.sub(.5), ca = e.mul(dot(e, e)).mul(u.chroma), m = src.sample(p).level(float(0)).rgb, r = src.sample(p.add(ca)).level(float(0)).r, b = src.sample(p.sub(ca)).level(float(0)).b; sum.addAssign(vec3(r.sub(m.r), 0, b.sub(m.b)).mul(12)); sum.assign(max(sum, 0)); });
    const lum0 = dot(sum.div(12), vec3(.33)), hdr = sum.div(12).mul(mix(float(1), smoothstep(.12, .85, lum0).mul(.75).add(.3).min(1), u.dim)).toVar(); air(hdr, p); hdr.addAssign(glow.rgb);
    If(U.beam.w.greaterThan(.01), () => { // broad shafts slant in from the upper left and stay where they stand in the world as one walks
      const a = p.x.mul(u.aspect).add(p.y.mul(.62)).add(U.beamAt.x.mul(.082)).add(U.beamAt.y.mul(.045)), n = texture(noiseTex, vec2(a.mul(.21), U.time.mul(.0045))).level(float(0)).r.mul(.62).add(texture(noiseTex, vec2(a.mul(.83).add(.3), U.time.mul(.008))).level(float(0)).g.mul(.38)), far = smoothstep(1.05, .05, p.y.add(p.x.mul(.28)));
      hdr.addAssign(U.beam.rgb.mul(smoothstep(.47, .68, n).mul(far.mul(.85).add(.15)).mul(.26).mul(U.beam.w)).mul(lum0.mul(1.8).add(.3).min(1.1))); });
    const c = renderOutput(vec4(hdr, 1), THREE.ACESFilmicToneMapping, THREE.SRGBColorSpace).rgb.toVar();
    { const top = max(hdr.r, max(hdr.g, hdr.b)).max(1e-4).toVar(), k = smoothstep(.9, 3.2, top); If(k.greaterThan(0), () => { const hue = hdr.div(top).max(0).pow(vec3(.62)); c.assign(mix(c, hue.mul(max(c.r, max(c.g, c.b))), k.mul(.5))); }); } // the film curve bleaches what is very bright; fire keeps its gold and lightning its blue
    const l = dot(c, vec3(.3, .59, .11)).toVar(), px = screenCoordinate.xy, noise = fract(sin(dot(px, vec2(12.9898, 78.233))).mul(43758.5453)).sub(.5).toVar();
    If(u.story.greaterThan(.5), () => { // StorybookFilter: plum shade, amber light, cold-press grain that leaves glowing magic alone
      const pure = smoothstep(.7, 1.2, dot(hdr, vec3(.3, .59, .11))).oneMinus();
      c.assign(mix(c, vec3(.08, .06, .16), smoothstep(.35, .02, l).mul(.2)));
      c.mulAssign(mix(vec3(1), vec3(1.04, .99, .9), smoothstep(.45, .7, l).mul(pure)));
      c.assign(mix(vec3(l), c, 1.13)); c.addAssign(noise.mul(.025).mul(pure));
      c.mulAssign(smoothstep(.56, .707, length(p.sub(.5))).mul(-.1).add(1));
    }).Else(() => {
      c.assign(mix(c.mul(vec3(.93, .97, 1.1)), c.mul(mix(vec3(1.07, 1.01, .91), vec3(1), smoothstep(.6, .92, l))), smoothstep(.08, .6, l)));
      c.assign(mix(vec3(l), c, 1.13));
      c.mulAssign(float(1).add(sin(px.x.mul(1.57)).mul(sin(px.y.mul(1.57))).mul(.006)).add(texture(noiseTex, p.mul(vec2(u.aspect, 1)).mul(1.7)).level(float(0)).r.sub(.5).mul(.05)).add(noise.mul(.014)));
    });
    // Twilight vignette, hurt pulse and ultimate flash
    const q = p.sub(.5).mul(vec2(1.05, 1.12)), v = smoothstep(.34, .86, length(q));
    c.assign(mix(c, c.mul(vec3(.2, .19, .36)), v.mul(.88).mul(max(u.story.oneMinus(), u.dof))));
    c.assign(mix(c, vec3(.75, .06, .08), v.mul(u.hurt).mul(.75)));
    c.addAssign(u.tint.mul(u.flash));
    return vec4(c, 1);
  });
  const pipe = new THREE.RenderPipeline(renderer);
  pipe.outputColorTransform = false;
  pipe.outputNode = composite();
  return { pipe, u, scenePass, render: () => { AIR.look(camera); pipe.render(); } };
}

/** Every buffer follows the screen: window size times the pixel ratio of the chosen grade, with no automatic reduction. */
export class Resolution {
  constructor(renderer, camera, post) {
    Object.assign(this, { renderer, camera, post }); this.resize(); addEventListener('resize', () => this.resize());
    const watch = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { this.resize(); watch(); }, { once: true }); watch(); // moved to another screen, or browser zoom
  }
  resize() {
    const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight);
    this.renderer.setPixelRatio(grade.dots(!this.renderer.low)); this.renderer.setSize(w, h); // the scene pass and bloom size themselves from the renderer
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.post.u.aspect.value = w / h;
  }
}

const SV = new THREE.Vector3(), SM = new THREE.Matrix4(), SQ = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
export class CameraRig {
  constructor() {
    this.cam = new THREE.PerspectiveCamera(28, 1.6, 4, 110);
    this.pos = new THREE.Vector3(); this.look = new THREE.Vector3();
    this.zoom = 1; this.zoomT = 1; this.trauma = 0; this.punch = 0; this.t = 0; this.dist = VISTA; this.vast = VISTA / 22; this.out = 0; this.outT = 0; this.pitch = PITCH; this.lift = .6;
    addEventListener('wheel', e => { if (this.locked) return; this.zoomT = clamp(this.zoomT * Math.exp(-e.deltaY * .0011), .78, 2.4); }, { passive: true });
  }
  shake(v) { this.trauma = Math.min(1, this.trauma + v); }
  kick(v) { this.punch = Math.max(this.punch, v); this.holdT = 0; }
  /** A shove in one direction: the picture jumps that way and swings back. */
  push(x, z) { this.sx = (this.sx || 0) + x; this.sz = (this.sz || 0) + z; const l = Math.hypot(this.sx, this.sz); if (l > .6) { this.sx *= .6 / l; this.sz *= .6 / l; } }
  /** Lean in for a wind-up; the next kick lets go. */
  tighten(s) { this.holdT = s; }
  /** Open the lens for a burst of speed; a damped spring brings it home afterwards. */
  widen(v, s) { this.wideTo = v; this.wideT = s; }
  /** Step back for a great spell: s seconds. */
  vista(s) { this.outT = Math.max(this.outT, s); }
  /** Indoors the lens comes down closer and looks more steeply; k 0..1. */
  room(k) { this.pitch = PITCH + k * .15; this.rk = k; U.view.value.set(0, Math.sin(this.pitch), Math.cos(this.pitch)); }
  update(dt, x, z, aimX, aimZ, look = 1) {
    this.t += dt;
    glide(this.look, 'x', 'vx', aimX * look, 8.5, dt); glide(this.look, 'z', 'vz', aimZ * look, 8.5, dt);
    { const far = Math.hypot(x - this.pos.x, z - this.pos.z) > 9 ? 9 : 13; glide(this.pos, 'x', 'vx', x, far, dt); glide(this.pos, 'z', 'vz', z, far, dt); } // sets off and settles softly behind the hero
    glide(this, 'zoom', 'zoomV', this.zoomT, 8, dt); this.outT = Math.max(0, this.outT - dt);
    glide(this, 'out', 'outV', this.locked ? 0 : Math.max(this.want || 0, this.outT > 0 ? .12 : 0), this.want || this.outT > 0 ? 3.4 : 1.9, dt); // steps back briskly, comes home slowly
    this.trauma = Math.max(0, this.trauma - dt * 1.7); this.punch = damp(this.punch, 0, 7, dt);
    const s = this.trauma ** 2, n = i => noise3(this.t * 19, i * 9.7, 3) * s;
    const d = Math.min(this.dist / this.zoom * (1 + this.out), 41) * (1 + .62 * (this.scout || 0)) * clamp(1.5 / this.cam.aspect, 1, 1.7), tx = this.pos.x + this.look.x + n(1) * .7 + (this.sx = damp(this.sx || 0, 0, 9, dt)), tz = (this.vast = d / 22, this.pos.z) + this.look.z + n(2) * .7 + (this.sz = damp(this.sz || 0, 0, 9, dt));
    this.cam.position.set(tx, Math.sin(this.pitch) * d + this.lift + n(3) * .4 - (this.sag = damp(this.sag || 0, 0, 11, dt)), tz + Math.cos(this.pitch) * d);
    this.cam.rotation.set(-this.pitch, 0, n(4) * .035);
    this.holdT = Math.max(0, (this.holdT || 0) - dt); this.tight = damp(this.tight || 0, this.holdT > 0 ? 1.5 : 0, this.holdT > 0 ? 16 : 9, dt); this.wideT = Math.max(0, (this.wideT || 0) - dt); { const go = this.wideT > 0, k = go ? 900 : 170, c = go ? 48 : 19; this.wide ??= 0; this.wideV ??= 0; for (let i = 0; i < 3; i++) { const h = Math.min(dt, .05) / 3; this.wideV += ((go ? this.wideTo : 0) - this.wide) * k * h - this.wideV * c * h; this.wide += this.wideV * h; } } const fov = 28 + this.punch - this.tight + this.wide;
    if (Math.abs(fov - this.cam.fov) > .001) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
    const S = this.show; if (S && S.k > .0005) { // title shot; k eases to 0 so the camera swoops up into the fight
      const m = SM.lookAt(S.pos, S.look, UP); SQ.setFromRotationMatrix(m); this.cam.position.lerp(S.pos, S.k); this.cam.quaternion.slerp(SQ, S.k); U.view.value.lerp(SV.set(0, 0, 1).applyQuaternion(SQ), Math.min(1, S.k * 1.2)).normalize(); /* cards face the lens that is really there */ this.cam.fov = lerp(fov, S.fov, S.k); this.cam.near = S.near || 4; this.cam.updateProjectionMatrix(); this.was = true; } else if (this.was) { this.was = false; this.cam.fov = fov; this.cam.near = 4; this.cam.updateProjectionMatrix(); }
    { const S = this.gaze; if (S && S.k > .0005) { SQ.setFromRotationMatrix(SM.lookAt(S.pos, S.look, UP)); this.cam.position.lerp(S.pos, S.k); this.cam.quaternion.slerp(SQ, S.k); this.cam.fov = lerp(fov, S.fov, S.k); this.cam.near = lerp(4, .5, S.k); this.cam.updateProjectionMatrix(); this.gazed = true; } else if (this.gazed) { this.gazed = false; this.cam.fov = fov; this.cam.near = 4; this.cam.updateProjectionMatrix(); } }
    this.cam.updateMatrixWorld();
  }
}
