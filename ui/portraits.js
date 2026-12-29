// The two heroes on the title page, seen face to face in the bowl of their own badge: the very figures one plays, breathing, with a light that goes about them.
import * as THREE from 'three/webgpu';
import { abs, atan, dot, float, fract, length, mix, renderOutput, sin, smoothstep, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { LiveRig } from '../characters/rigAnimator.js';
import { TAU, damp } from '../engine/util.js';

const N = 144, LAYER = 5, UP = 46, SHOW = [{ fov: 21.5, d: 3.1, y: .2, yaw: -.42 }, { fov: 17.5, d: 3.1, y: .115, yaw: .36 }, { fov: 20, d: 3.1, y: .06, yaw: -.4 }, { fov: 20, d: 3.1, y: .06, yaw: .38 }], CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const HUE = [[1, .4, .1], [.62, .26, 1], [1, .1, .08], [1, .66, .22]], RIM = [[1.7, .85, .4], [.95, .6, 1.5], [1.3, .5, .6], [1.6, 1.2, .6]];
export class Portraits {
  /** seats: the two canvases. */
  constructor(g, seats) { this.g = g; this.seats = seats; this.n = 0; this.on = [0, 0, 0, 0]; this.cam = new THREE.PerspectiveCamera(20, 1, .4, 9); this.cam.layers.set(LAYER); }
  make(scene, pass) {
    if (this.rt) return; this.rt = pass.renderTarget.clone(); this.rt.setSize(N, N);
    this.rigs = this.g.player.heroes.map((h, i) => { const r = new LiveRig(h.rig.rig, scene, { scale: 1.12 }); for (const m of [r.mesh, r.line]) { m.layers.set(LAYER); m.castShadow = false; } r.u.pos.value.set(i * 6, UP, 0); r.u.rim.value.set(...RIM[i]); r.yaw = SHOW[i].yaw; return r; });
    scene.traverse(o => { if (o.isLight) o.layers.enable(LAYER); });
    const src = texture(this.rt.texture), at = src.sample(uv()), u = this.u = { t: uniform(0), c: uniform(new THREE.Vector3()), on: uniform(0) }, p = uv().sub(.5).mul(vec2(2, -2)), q = length(p), an = atan(p.y, p.x), ray = smoothstep(.2, .8, abs(fract(an.div(TAU).mul(18).add(u.t.mul(.05))).sub(.5)).mul(2)), glow = smoothstep(1.05, .05, q);
    const back = u.c.mul(glow.pow(1.5).mul(ray.mul(.35).add(.5)).mul(u.on.mul(.55).add(.3))).add(vec3(.02, .012, .035)).add(vec3(.8, .5, .18).mul(smoothstep(.05, 0, abs(q.sub(.86)))).mul(.16)).mul(sin(u.t.mul(1.3)).mul(.07).add(1));
    const lit = renderOutput(vec4(at.rgb, 1), THREE.ACESFilmicToneMapping, THREE.SRGBColorSpace).rgb, sky = renderOutput(vec4(back, 1), THREE.ACESFilmicToneMapping, THREE.SRGBColorSpace).rgb, c = mix(sky, lit, at.a.clamp(0, 1)); // the bowl is dark at the brim
    const m = new THREE.NodeMaterial(); m.depthTest = m.depthWrite = false; m.fragmentNode = vec4(mix(vec3(dot(c, vec3(.3, .59, .11))), c, float(1.12)).mul(smoothstep(.72, 1.02, q).mul(-.6).add(1)), 1); this.quad = new THREE.QuadMesh(m);
  }
  pose(i, dt) {
    const t = this.g.t + i * 7.3, h = this.g.player.heroes[i], r = this.rigs[i], z = { show: 1 + i, lev: 0, t, spd: 0, ph: 0, atk: 9, kind: 0, dash: 0, hurt: 0, dead: 0, hx: 0, hz: 0, cx: 0, cz: 0, tx: 0, fx: 0, fz: 0, look: Math.sin(t * .43) * .16 - r.yaw * .55, twist: 0, tor: 0, hr: Math.sin(t * 1.1) * .03, hs: Math.sin(t * .9) * .03, cw: 0, cv: 0, fl: 0, kx: 0, kz: 0, hy: 0, hv: 0, hb: 0, piv: 0, pd: 1, bank: 0, tilt: 0, acc: 0, gest: 0, gk: 0, gu: 0 };
    h.pose(r.pose.reset(), z); r.update(dt);
  }
  /** Learnt together with everything else, so that the page never stops for it. */
  async learn(renderer, scene, pass) {
    try { this.make(scene, pass); this.rigs.forEach((_, i) => this.pose(i, .016)); const T = renderer.getRenderTarget(), mrt = renderer.getMRT(); renderer.setMRT(null); renderer.setRenderTarget(this.rt); const w = renderer.compileAsync(scene, this.cam); renderer.setRenderTarget(T); renderer.setMRT(mrt); await w; this.ready = true; } catch (e) { console.warn('The portraits stay cast:', e); }
  }
  draw(renderer, scene) {
    const g = this.g; if (!this.ready || this.bad || g.state !== 'title' || !g.show?.awake || g.show.film.on || document.hidden || !this.seats[0].parentNode.offsetParent) return; const sel = g.who ?? g.player.hero, n = this.n++, i = !this.shown ? n % 4 : n % 4 === 2 ? (sel + 1 + (n >> 2) % 3) % 4 : sel; if (CALM && n > 7) return;
    const c = this.seats[i], x = c.getContext('2d'), now = performance.now() / 1000, dt = Math.min(.06, now - (this.on['w' + i] || now)); this.on['w' + i] = now; if (c.width !== N) c.width = c.height = N; this.on[i] = damp(this.on[i], i === sel ? 1 : 0, 7, dt); this.pose(i, dt);
    const S = SHOW[i], r = this.rigs[i], H = r.point('head', 0, S.y, 0, this.h ||= new THREE.Vector3()), u = this.cam, [K, Q] = g.fx.lights, s0 = [K, Q].map(l => [l.l.position.clone(), l.l.color.clone(), l.l.intensity]), sun = g.world.key, auto = sun?.shadow.autoUpdate, bg = scene.background, t = g.t;
    this.y ||= []; const Y = this.y[i] = this.y[i] === undefined ? H.y : damp(this.y[i], H.y, 3, dt); u.fov = S.fov - this.on[i] * 1.2; u.position.set(i * 6 + Math.sin(t * .31) * .1, Y + .1, S.d); u.lookAt(i * 6, Y, 0); u.updateProjectionMatrix(); u.updateMatrixWorld();
    const a = Math.sin(t * .5) * .5; K.l.position.set(i * 6 - 1.3 + a, Y + .7, 1.9); K.l.color.set(0xffdcb4); K.l.intensity = 7 + this.on[i] * 4; Q.l.position.set(i * 6 + 1.1 - a * .5, Y + .5, -.9); Q.l.color.setRGB(...HUE[i]); Q.l.intensity = 13; if (sun) sun.shadow.autoUpdate = false; scene.background = null;
    const T = renderer.getRenderTarget(), size = renderer.getSize(new THREE.Vector2()), k = renderer.getPixelRatio(), tone = renderer.toneMapping, space = renderer.outputColorSpace, col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha();
    try {
      renderer.setClearColor(0, 0); renderer.setRenderTarget(this.rt); renderer.render(scene, u); this.u.t.value = t; this.u.c.value.set(...HUE[i]); this.u.on.value = this.on[i];
      renderer.setRenderTarget(null); renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setViewport(0, 0, N / k, N / k); this.quad.render(renderer); x.drawImage(renderer.domElement, 0, 0, N, N, 0, 0, N, N); if (n > 3 && !this.shown) { this.shown = true; document.documentElement.classList.add('faces'); }
    } catch (e) { this.bad = true; console.warn('The portraits stay cast:', e); } finally { renderer.toneMapping = tone; renderer.outputColorSpace = space; renderer.setClearColor(col, al); renderer.setViewport(0, 0, size.x, size.y); renderer.setRenderTarget(T); scene.background = bg; [K, Q].forEach((l, j) => { l.l.position.copy(s0[j][0]); l.l.color.copy(s0[j][1]); l.l.intensity = s0[j][2]; }); if (sun) sun.shadow.autoUpdate = auto; }
  }
}
