// The small stage on a school's page is no painting: out of sight behind the clearing the real hero casts the real spells at real foes, and a second lens looks on.
import { heroOf } from '../characters/player.js';
import * as THREE from 'three/webgpu';
import { dot, mix, renderOutput, smoothstep, texture, uv, vec2, vec3, vec4 } from 'three/tsl';
import { CLASSES } from '../combat/classes.js';

const AT = { x: 0, z: 21.5 }, W = 600, H = 264, FAR = [[1.3, -.7], [2.5, .8], [3.6, -.9], [4.3, .7], [2.9, -2]], ROUND = [[2.6, 0], [-2.5, .5], [.9, -2.1], [-1.1, -2], [1, 2.1]];
const LONG = { prim: 3.4, sig: 3.8, core: 3.4, util: 3.8, ult: 6 };
export class LiveStage {
  constructor(g) { this.g = g; this.on = false; this.t = 0; this.el = 0; this.what = 'ult'; this.cam = new THREE.PerspectiveCamera(30, W / H, 2, 60); this.n = 0; }
  get at() { return AT; }
  /** What to show: a school and one of its five spells. */
  show(el, what) { if (el === this.el && what === this.what && this.on) return; this.el = el; this.what = what; this.again = true; }
  /** Only while somebody looks at the page, and never while a friend is on the line: what is cast here is not meant for them. */
  want() { const g = this.g; return g.state === 'title' && g.show?.awake && !g.show.film.on && !g.online && !document.hidden && !!this.canvas?.offsetParent && g.warm?.done; }
  /** The last spell goes before the next one comes; the title's own fire and lights lie on the other side of the clearing and stay. */
  clear() {
    const g = this.g, E = g.enemies, fx = g.fx, near = q => (q.z ?? 0) > 10; for (const e of E.list) { E.strip(e); e.gone = true; } E.list = E.list.filter(e => !e.gone); g.spells.clear(); g.gore.clear(); g.queue.length = 0; g.arts.reset();
    for (const L of [fx.items, fx.sprites, fx.waves]) for (const q of L) if (near(q)) q.dead = true; for (const k of ['items', 'sprites', 'waves']) fx[k] = fx[k].filter(q => !(near(q) && q.dead)); for (const r of fx.ribbons) if (r.on && (!r.pts.length || r.pts.some(near))) { r.on = false; r.src = null; r.pts.length = 0; } fx.tele.clear(); fx.summon.clear(); for (const k of ['bursts', 'blaze', 'bolts', 'balls']) fx[k].live.length = 0; if (fx.forms) fx.forms.live.length = 0; fx.meteors.length = fx.lances.length = 0; for (let i = 0; i < fx.NC; i++) fx.cry.a[i * 16 + 12] = -99; fx.cry.buf.clearUpdateRanges(); fx.cry.dirty = true; g.world.burn.reset(g.t); g.world.debris.clear();
  }
  begin() {
    const g = this.g, P = g.player; this.clear(); this.t = 0; this.k = 0; this.again = false; const mid = this.what === 'core' || this.what === 'util' && this.el !== 1 && this.el !== 3; this.home = { x: AT.x - (mid ? 0 : 2.9), z: AT.z + .2 }; P.act.stop(); P.pend = null; { const h = heroOf(this.el, (g.who ?? P.hero) % 2 === 1 && (g.who ?? 0) < 2); if (h !== P.hero) P.setHero(h); } P.sheath = 0; P.armT = g.t; P.whirling = P.furyT = P.wrathT = P.vT = P.whA = 0; P.buf = {};
    Object.assign(P, { ...this.home, vx: 0, vz: 0, el: this.el, atk: 9, castLock: 0, dashT: 0, combo: 0, comboT: 0, sig: [0, 0, 0, 0, 0, 0], dead: false, hp: P.max, born: 9, aimA: 0, shield: 0, inv: 0 }); P.heroes[P.hero].feet.snap(); P.rig.cloth.snap(); if (P.trail) { g.fx.release(P.trail); P.trail = null; }
    this.foes = (mid ? ROUND : FAR).map(([x, z], i) => g.enemies.spawn('capling', AT.x + x, AT.z + z, 0, { state: 'chase', solid: true, lift: 0, pres: 1, cd: mid && this.what === 'util' ? .5 : 9, hp: 260, max: 260 })); for (const e of this.foes) { e.sp *= mid && this.what === 'util' ? .9 : .22; e.hp = this.what === 'ult' ? 230 : 160; }
  }
  /** One step, before the hero's own. Returns the presses the hero should make. */
  step(dt) {
    const g = this.g, P = g.player; if (this.on !== this.want()) { this.on = !this.on; if (this.on) this.again = true; else { this.clear(); P.el = g.talents.c; if (g.who !== undefined && P.hero !== g.who) P.setHero(g.who); g.sound.far = 1; } } if (!this.on) return false; if (this.again) this.begin(); const was = this.t; this.t += dt; const at = s => was < s && this.t >= s, c = CLASSES[this.el]; g.charge = 0; g.sound.far = 0; g.mouseAim = true;
    { let x = AT.x + 2.7, z = AT.z; const L = this.foes.filter(e => !e.dead); if (L.length) { x = z = 0; for (const e of L) { x += e.x / L.length; z += e.z / L.length; } } if (this.home.x === AT.x) { x = AT.x + 2.5; z = AT.z; } g.aim.x = x; g.aim.z = z; g.aim.y = 0; g.aim.lock = null; }
    if (this.what === 'prim') { for (const s of [.55, .95, 1.4]) if (at(s)) P.press('prim'); } else if (at(.6)) { P.sig.fill(0); if (this.what === 'sig') P.press('sig'); else if (this.what === 'ult') { g.charge = 100; P.press('ult'); } else { P.aimA = 0; g.arts.go(this.what === 'core' ? c.core : c.util, 0); } }
    if (this.t > LONG[this.what]) this.again = true; return true;
  }
  /** What a spell does to the whole picture belongs to the small one alone. */
  calm() { const g = this.g; g.stopT = g.slowT = g.dimT = g.flashV = g.chroma = 0; g.rings.length = g.hazes.length = 0; Object.assign(g.rig, { trauma: 0, punch: 0, outT: 0, holdT: 0, wideT: 0 }); }
  /** The second lens: every third picture, on the big canvas for a blink, then carried over to the page. */
  draw(renderer, scene, pass) {
    if (!this.on || this.again) return; const c = this.canvas, P = this.g.player; if (c.width !== W) { c.width = W; c.height = H; } this.x ||= c.getContext('2d');
    if (!this.rt) {
      this.rt = pass.renderTarget.clone(); this.rt.setSize(W, H); const m = new THREE.NodeMaterial(); m.depthTest = m.depthWrite = false; const src = texture(this.rt.texture);
      let glow = vec3(0); for (let i = 0; i < 14; i++) { const r = .012 + .05 * Math.sqrt(i / 14), t = i * 2.4; glow = glow.add(src.sample(uv().add(vec2(Math.cos(t) * r, Math.sin(t) * r * 2.27))).rgb.sub(.85).clamp(0, 3)); }
      const c = renderOutput(vec4(src.sample(uv()).rgb.add(glow.mul(.06)), 1), THREE.ACESFilmicToneMapping, THREE.SRGBColorSpace).rgb, d = uv().sub(.5).length(); m.fragmentNode = vec4(mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.13).mul(smoothstep(.42, .74, d).mul(-.55).add(1)), 1); this.quad = new THREE.QuadMesh(m);
    }
    const mid = this.home.x === AT.x, cx = AT.x + (mid ? 0 : .55), D = this.what === 'ult' ? 11.4 : 9.2, u = this.cam, a = .62; u.position.set(cx, .8 + Math.sin(a) * D, AT.z + Math.cos(a) * D); u.lookAt(cx, this.what === 'ult' ? 1.25 : .75, AT.z); u.updateMatrixWorld();
    const [K, Q] = this.g.fx.lights, s0 = [K, Q].map(l => [l.l.position.clone(), l.l.color.clone(), l.l.intensity]), sun = this.g.world.key, auto = sun?.shadow.autoUpdate; K.l.position.set(P.x + 1.6, 2.6, P.z + 2.6); K.l.color.set(0xffd9a8); K.l.intensity = 34; Q.l.position.set(AT.x + 2.6, 2.4, AT.z + .6); Q.l.color.set(CLASSES[this.el].css); Q.l.intensity = 26; if (sun) sun.shadow.autoUpdate = false;
    const T = renderer.getRenderTarget(), size = renderer.getSize(new THREE.Vector2()), k = renderer.getPixelRatio(), tone = renderer.toneMapping, space = renderer.outputColorSpace; renderer.setRenderTarget(this.rt); renderer.render(scene, u); renderer.setRenderTarget(null); renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setViewport(0, 0, W / k, H / k); this.quad.render(renderer); renderer.toneMapping = tone; renderer.outputColorSpace = space; renderer.setViewport(0, 0, size.x, size.y); renderer.setRenderTarget(T); this.x.drawImage(renderer.domElement, 0, 0, W, H, 0, 0, W, H);
    [K, Q].forEach((l, i) => { l.l.position.copy(s0[i][0]); l.l.color.copy(s0[i][1]); l.l.intensity = s0[i][2]; }); if (sun) sun.shadow.autoUpdate = auto;
  }
}
