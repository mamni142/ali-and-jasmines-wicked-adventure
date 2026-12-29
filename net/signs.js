// Signs two players leave each other: a standing rune of light for "strike this", "loot here" and "come here", and the ghostly shell and golden circle round somebody who has fallen.
import * as THREE from 'three/webgpu';
import { Fn, uniform, uv, vec3, float, texture, smoothstep, abs, sin, fract, dot, normalize, normalView, positionViewDirection } from 'three/tsl';
import { U, PREMULT, G } from '../engine/shaders.js';
import { clamp, damp, rand, TAU } from '../engine/util.js';
import { S } from '../engine/vfx.js';

export const SIGN = [{ name: 'Strike this!', c: 0xff3b46, css: '#ff6a70', f: [392, 587] }, { name: 'Loot here', c: 0xffc04a, css: '#ffd676', f: [659, 988] }, { name: 'Regroup', c: 0x43dcff, css: '#8ceaff', f: [523, 784] }];
const LIFE = 7, GOLD = 0xffcb62;
/** The three glyphs, drawn once side by side: crossed swords, a cut stone, a waypoint. */
function glyphs() {
  const c = document.createElement('canvas'); c.width = 768; c.height = 256; const x = c.getContext('2d'); x.lineJoin = x.lineCap = 'round';
  const ink = f => { x.save(); x.shadowColor = '#fff'; x.shadowBlur = 16; x.strokeStyle = '#ffffff'; x.fillStyle = '#ffffff'; f(); x.restore(); }, at = (i, f) => { x.save(); x.translate(128 + i * 256, 128); ink(f); x.restore(); };
  at(0, () => { for (const s of [-1, 1]) { x.save(); x.rotate(s * .72); x.beginPath(); x.moveTo(0, -100); x.lineTo(11, -78); x.lineTo(9, 30); x.lineTo(-9, 30); x.lineTo(-11, -78); x.closePath(); x.fill(); x.lineWidth = 11; x.beginPath(); x.moveTo(-28, 36); x.quadraticCurveTo(0, 26, 28, 36); x.stroke(); x.lineWidth = 9; x.beginPath(); x.moveTo(0, 40); x.lineTo(0, 72); x.stroke(); x.beginPath(); x.arc(0, 82, 8, 0, TAU); x.fill(); x.restore(); } });
  at(1, () => { x.lineWidth = 9; x.beginPath(); x.moveTo(0, -88); x.lineTo(64, -20); x.lineTo(0, 88); x.lineTo(-64, -20); x.closePath(); x.stroke(); x.lineWidth = 5; x.beginPath(); x.moveTo(-64, -20); x.lineTo(64, -20); x.moveTo(-24, -20); x.lineTo(0, -88); x.lineTo(24, -20); x.lineTo(0, 88); x.closePath(); x.stroke(); });
  at(2, () => { x.lineWidth = 10; for (let i = 0; i < 3; i++) { x.globalAlpha = 1 - i * .28; x.beginPath(); x.moveTo(-46, 30 - i * 40); x.lineTo(0, 72 - i * 40); x.lineTo(46, 30 - i * 40); x.stroke(); } x.globalAlpha = 1; x.beginPath(); x.arc(0, 0, 100, -2.3, -.84); x.stroke(); x.beginPath(); x.arc(0, 0, 100, .84, 2.3); x.stroke(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t;
}
class Beacon {
  constructor(scene, map) {
    this.k = uniform(0); this.c = uniform(new THREE.Color(1, 1, 1)); this.kind = uniform(0); this.t = 99; const k = this.k, c = this.c, mk = (geo, f, o = 6) => { const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide }), q = new THREE.Mesh(geo, m); f(m); q.renderOrder = o; q.frustumCulled = false; q.visible = false; scene.add(q); return q; };
    this.icon = mk(new THREE.PlaneGeometry(1.5, 1.5), m => { const p = uv(), a = texture(map, p.mul(vec3(1 / 3, 1, 0).xy).add(vec3(this.kind.div(3), 0, 0).xy)).a, scan = sin(p.y.mul(90).sub(U.time.mul(7))).mul(.14).add(.86), swipe = smoothstep(.09, 0, abs(fract(U.time.mul(.45)).mul(1.6).sub(.3).sub(p.y))); m.colorNode = c.mul(a.mul(scan).mul(1.5)).add(vec3(1).mul(a.mul(swipe).mul(1.2))).add(vec3(1).mul(smoothstep(.75, 1, a).mul(.3))).mul(k); m.opacityNode = a.mul(.55).mul(k); }, 8);
    this.beam = mk(new THREE.CylinderGeometry(.5, .34, 3.4, 40, 1, true).translate(0, 1.7, 0), m => { const p = uv(), n = abs(dot(normalize(normalView), normalize(positionViewDirection))), v = p.y.oneMinus(), run = smoothstep(.08, 0, abs(fract(p.y.mul(2.2).sub(U.time.mul(.7))).sub(.5))); m.colorNode = c.mul(v.pow(1.7).mul(n.oneMinus().pow(1.4).mul(.85).add(.1)).add(run.mul(v).mul(.28))).mul(k); m.opacityNode = float(.001); });
    this.ring = [0, 1].map(i => mk(new THREE.TorusGeometry(.72 + i * .22, .02 - i * .006, 6, 72).rotateX(Math.PI / 2), m => { const p = uv(), dash = i ? smoothstep(.42, .46, abs(fract(p.x.mul(18)).sub(.5))).oneMinus() : float(1); m.colorNode = c.mul(1.9).add(.12).mul(dash).mul(k); m.opacityNode = dash.mul(.5).mul(k); })); this.all = [this.icon, this.beam, ...this.ring];
  }
  show(v) { for (const m of this.all) m.visible = v; }
}
export class Signs {
  constructor(g) { this.g = g; const map = glyphs(); this.pool = [0, 1, 2, 3].map(() => new Beacon(g.scene, map)); this.shell = [0, 1].map(() => this.ghost()); }
  get meshes() { return [...this.pool.flatMap(b => b.all), ...this.shell.map(s => s.m)]; }
  ghost() { // a bubble that is only seen at its edge
    const k = uniform(0), m = new THREE.MeshBasicNodeMaterial({ ...PREMULT }), q = new THREE.Mesh(new THREE.SphereGeometry(1.05, 40, 24), m), n = dot(normalize(normalView), normalize(positionViewDirection)).clamp(0, 1).oneMinus(), p = uv(), band = smoothstep(.05, 0, abs(fract(p.y.mul(3).add(sin(p.x.mul(TAU * 3)).mul(.05)).sub(U.time.mul(.25))).sub(.5)));
    m.colorNode = vec3(1.55, 1.2, .62).mul(n.pow(4.5).mul(1.5)).add(vec3(1.6, 1.45, 1.05).mul(smoothstep(.82, .97, n)).mul(.55)).add(vec3(1.3, .85, .35).mul(band).mul(n.mul(n).mul(.4))).add(vec3(.035, .03, .018)).mul(k); m.opacityNode = n.pow(4).mul(.16).mul(k); /* clear glass in the middle, so whoever lies there is seen; a crisp gold rim */ q.scale.set(1, .92, 1); q.renderOrder = 7; q.visible = false; q.frustumCulled = false; this.g.scene.add(q); return { m: q, k, r: 0 };
  }
  /** Set a sign: kind 0..2 at (x, y, z), or riding on a foe. */
  put(kind, x, y, z, foe, mine) {
    const g = this.g, K = SIGN[kind], b = this.pool.reduce((a, q) => q.t > a.t ? q : a); if (b.d) b.d.forEach(d => d.dead = true); Object.assign(b, { t: 0, x, y, z, foe, sort: kind, mine }); b.c.value.set(K.c); b.kind.value = kind; b.show(true); b.d = [g.fx.decal(G.SIGIL, x, z, 1.5, LIFE, K.c, { y: y + .05 }), g.fx.decal(G.GLOW, x, z, 2.1, LIFE, K.c, { y: y + .03, a: .4 })];
    g.fx.wave(x, z, 3, .6, K.c, 0, { y: y + .06 }); g.fx.embers(x, y + .3, z, 18, K.c, { speed: 2.4, up: 6, g: 5, life: .9, size: .032, i: 3 }); g.fx.light(x, y + 1.6, z, K.c, 22, .5); g.hud.callout(x, y + 3.1, z, K.name, K.css, 'small'); this.chime(kind, x, z); return b;
  }
  chime(kind, x, z) { const g = this.g, s = g.sound; if (!s.on || s.ctx.state !== 'running') return; const P = g.player, v = .5 + .5 * clamp(1 - Math.hypot(P.x - x, P.z - z) / 60), [a, b] = SIGN[kind].f; s.tone(a, a, .5, .13 * v, { type: 'triangle' }); s.tone(a * 2, a * 2, .35, .05 * v, {}); s.tone(b, b, .8, .15 * v, { type: 'triangle', at: .09 }); s.tone(b * 2.01, b * 2, .6, .05 * v, { at: .09 }); if (!kind) s.tone(b * 1.5, b * 1.5, .6, .07 * v, { type: 'square', at: .18, wet: .5 }); }
  clear() { for (const b of this.pool) { b.t = 99; b.show(false); b.d?.forEach(d => d.dead = true); b.d = null; } for (const s of this.shell) { s.m.visible = false; s.k.value = 0; s.d?.forEach(d => d.dead = true); s.d = null; } }
  get live() { return this.pool.filter(b => b.t < LIFE); }
  update(dt) {
    const g = this.g, cam = g.rig.cam; for (const b of this.pool) {
      if (b.t >= LIFE) continue; b.t += dt; if (b.foe && (b.foe.dead || b.foe.gone)) { b.y = b.foe.fy || 0; b.foe = null; b.t = Math.max(b.t, LIFE - .4); } if (b.t >= LIFE) { b.show(false); b.d?.forEach(d => d.dead = true); b.d = null; continue; } const f = b.foe; if (f) { b.x = f.x; b.z = f.z; b.y = f.fy || 0; }
      const o = clamp(b.t / .22), k = (1 - (1 - o) ** 3) * clamp((LIFE - b.t) / .4), pop = 1 + .5 * Math.sin(Math.min(1, b.t / .35) * Math.PI) * (1 - o * .4), h = b.y + (f ? f.h + .95 : 2.25) + Math.sin(b.t * 2.6) * .09; b.k.value = k; b.icon.position.set(b.x, h, b.z); b.icon.quaternion.copy(cam.quaternion); b.icon.scale.setScalar(pop * (.8 + .2 * k)); b.beam.position.set(b.x, b.y + .04, b.z); b.beam.scale.set(k, .3 + .7 * k, k);
      b.ring.forEach((r, i) => { r.position.set(b.x, b.y + .25 + ((b.t * .5 + i * .5) % 1) * 1.5 * (i ? 1 : .35), b.z); r.rotation.y = b.t * (i ? -1.6 : .9); r.scale.setScalar(k * (f ? 1 + f.r * .5 : 1)); }); if (b.d) { for (const d of b.d) { d.x = b.x; d.z = b.z; } }
    }
  }
  /** The fallen: i 0 is oneself, 1 the friend; u how far the circle has closed. */
  fallen(i, on, x, y, z, u, near, dt) {
    const g = this.g, s = this.shell[i]; s.k.value = damp(s.k.value, on ? 1 : 0, on ? 5 : 9, dt); const v = s.k.value > .01; s.m.visible = v; if (!on) { if (s.d) { s.d.forEach(d => d.dead = true); s.d = null; } s.u = 0; if (!v) return; }
    s.m.position.set(x, y + .72 + Math.sin(g.t * 1.7) * .05, z); s.m.rotation.y = g.t * .5; if (!on) return; if (!s.d) s.d = [g.fx.decal(G.SIGIL, x, z, 2.5, 1e9, GOLD, {}), g.fx.decal(G.GLOW, x, z, 2.6, 1e9, GOLD, { a: .3 }), g.fx.decal(G.SIGIL, x, z, .1, 1e9, 0xfff0c0, {})];
    const [a, b, c] = s.d; for (const d of s.d) { d.x = x; d.z = z; d.y = y + .05; d.t = 3e8; } a.rot = g.t * .2; b.a = .16 + .06 * Math.sin(g.t * 3) + .2 * u; c.sx = c.sz = Math.max(.02, 2.5 * u); c.rot = -g.t * .7; c.a = u > .01 ? 1 : 0;
    if (near) { for (let j = Math.random() < dt * (26 + 60 * u) ? 1 + (u > .6) : 0; j > 0; j--) { const q = rand(TAU), R = Math.sqrt(Math.random()) * 2.2; g.fx.embers(x + Math.cos(q) * R, y + .08, z + Math.sin(q) * R, 1, Math.random() < .35 ? 0xfff2c8 : 0xffc85a, { speed: .3, up: 3 + 3.5 * u, g: -.8, life: 1.3, size: .032, drag: .35, i: 3 }); } if (Math.random() < dt * 10) { const q = rand(TAU), R = rand(.6, 2.1); g.fx.embers(x + Math.cos(q) * R, y + .2, z + Math.sin(q) * R, 1, 0xffe6a8, { speed: .2, up: 1.5, g: -.2, life: 1.6, size: .11, drag: .3, i: 1.6, kind: 2 }); } /* they climb faster the nearer it is */ if (Math.random() < dt * 40) { const q = rand(TAU); g.fx.embers(x + Math.cos(q) * 2.4, y + .1, z + Math.sin(q) * 2.4, 1, i % 2 ? 0xffd27a : GOLD, { dir: q + Math.PI, cone: .1, speed: 3.4, up: 1.6, g: 0, life: .75, size: .034, drag: .3, i: 3 }); } if ((s.beat = (s.beat || 0) - dt) <= 0) { s.beat = .5; const o = g.sound; if (o.on && o.ctx.state === 'running') { const f = 330 * 2 ** (u * 1.2); o.tone(f, f * 1.01, .6, .07, { type: 'triangle' }); o.tone(f * 1.5, f * 1.5, .5, .035); } } }
    else if (Math.random() < dt * 9) g.fx.embers(x + rand(-.8, .8), y + .2, z + rand(-.8, .8), 1, 0x9fc8ff, { speed: .2, up: 1.4, g: -.3, life: 1.3, size: .026, drag: .8 });
  }
  risen(x, y, z) { const g = this.g, fx = g.fx; fx.wave(x, z, 6.5, .8, GOLD, 1.3, { y: y + .06 }); fx.wave(x, z, 3.6, .5, 0xfff0c0, 0, { y: y + .07 }); fx.sprite(S.BEAM, x, y + 3.6, z, 1.5, 1.2, 0xffe9b0, { ax: 0, ay: 4, az: -.9, w: 1.5, i: .8 }); fx.sprite(S.BEAM, x, y + 3.6, z, .5, 1.35, 0xfff6dc, { ax: 0, ay: 4.4, az: -.95, w: .5, i: 1.3 }); fx.sprite(S.GLOW, x, y + 1.2, z, 1.7, .4, 0xffe6a0, { i: .6 }); for (let i = 0; i < 60; i++) { const a = i * 2.4, r = .25 + (i % 12) * .13; fx.embers(x + Math.cos(a) * r, y + rand(.1, 1.4), z + Math.sin(a) * r, 1, i % 3 ? 0xffd77a : 0xffffff, { dir: a + 1.5, cone: .1, speed: 1.6, up: rand(5, 11), g: 1, life: 1.4, size: .034, drag: .5, i: 3 }); } fx.decal(G.SIGIL, x, z, 3, 1.4, GOLD); fx.sprite(S.BEAM, x, y + 3.2, z, 1, .9, GOLD, { ax: 0, ay: 3.5, az: -.8, w: .7 }); fx.light(x, y + 1.6, z, GOLD, 46, .8); fx.embers(x, y + .4, z, 44, 0xffdf9a, { speed: 3, up: 9, g: 6, life: 1.2, size: .036, i: 3 }); g.sound.play('relic'); g.sound.play('heal'); }
}
