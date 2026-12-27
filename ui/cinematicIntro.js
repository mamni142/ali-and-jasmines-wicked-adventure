// The film before the title: the clearing, the shrine, the castle gate, and the wide view the name is written over.
// Everything runs off one clock that is fed by the frame; nothing here owns a timer, so stopping is one call.
import * as THREE from 'three/webgpu';
import { G, S, U, SHRINE } from '../engine/shaders.js';
import { F } from '../engine/forms.js';
import { clamp, lerp, rand, smooth, TAU } from '../engine/util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), ease = q => q < .5 ? 4 * q ** 3 : 1 - (2 - 2 * q) ** 3 / 2, glide = q => q * q * (3 - 2 * q);
const CUT = [0, 3.5, 7, 10.5], SETTLE = 5.4, NAME = 12.7, END = 16.2, GEM = V(SHRINE.x, SHRINE.y, SHRINE.z), VIOLET = 0xa866ff, GOLD = 0xffcf7a;
const curve = P => new THREE.CatmullRomCurve3(P.map(p => V(...p)), false, 'centripetal');
export class CinematicIntro {
  constructor(g) {
    this.g = g; this.on = false; this.t = 0; this.shot = -1; this.fade = 0; this.site = null; this.sparks = []; this.done = new Set();
    const el = this.el = document.querySelector('#title'); this.still = document.createElement('canvas'); this.still.className = 'still'; this.still.setAttribute('aria-hidden', 'true'); el.prepend(this.still);
    this.dust = document.createElement('canvas'); this.dust.className = 'dust'; this.dust.setAttribute('aria-hidden', 'true'); el.append(this.dust);
    el.insertAdjacentHTML('beforeend', '<i class="letter top"></i><i class="letter low"></i><button id="skip" type="button">Skip intro <kbd>Esc</kbd><kbd>Space</kbd></button>'); this.name = el.querySelector('h1');
    const K = this.keep = g.world.houses.holds.find(h => h.id === 'storm'), at = (x, y, z) => { const [a, b] = K.at(x, z); return [a, y, b]; }; this.eyes = [-1, 1].map(s => V(...at(s * .224, 4.19, 9.34))); this.gate = V(...at(0, 4.2, 10.4)); this.fires = [-1, 1].map(s => V(...at(s * 3.9, 1.7, 10.2)));
    // Per shot: the way the camera takes, what it looks at, the plane that is sharp, the lens
    const gem = (x, y, z) => [SHRINE.x + x, y, SHRINE.z + z];
    this.S = [
      { p: curve([[5.6, .62, 4.6], [3.4, .66, 4.9], [1.3, .84, 5.2]]), l: curve([[-1.6, .75, -2.2], [-.7, .85, -2], [.1, 1.05, -1.8]]), d: [7.6, 6.6], fov: 32, near: .8 },
      { p: curve([gem(6.4, 1.15, 10), gem(3.2, 2, 10.2), gem(-1.4, 3.2, 8.8)]), l: curve([gem(-.4, 2.7, 0), gem(-.1, 3.2, 0), gem(0, 3.4, 0)]), d: [11.6, 8.9], fov: 36, near: .8, site: { x: SHRINE.x, z: SHRINE.z + 6 } },
      { p: curve([at(3.4, .75, 19.4), at(1.7, 1.7, 17.6), at(-.5, 3.3, 15.4)]), l: curve([at(-.6, 2.1, 8), at(0, 3.5, 8), at(0, 4.7, 8.4)]), d: [11, 6.4], fov: 37, near: .8, site: { x: K.x, z: K.z + 11 } },
      { p: curve([[-7, 10.6, 21], [-4.4, 8.4, 16.5], [-1, 4.6, 10.4]]), l: curve([[3.4, 1.8, -28], [2.6, 1.7, -20], [.6, 1.5, -8]]), d: [30, 9], fov: 34, near: 2 }];
  }
  cls(o) { for (const k in o) document.body.classList.toggle(k, o[k]); }
  play() { this.stop(); this.on = true; this.t = 0; this.shot = -1; this.done.clear(); this.next = 0; this.cls({ film: true, bars: true, reveal: false }); this.g.sound.scene('film'); this.enter(0); }
  /** Straight to the name, from wherever the film is. */
  skip() { if (!this.on || this.t >= CUT[3]) { if (this.on && this.t < NAME) this.t = NAME; return; } this.jump = NAME; this.g.sound.unlock(() => { if (this.on) this.g.sound.film(3); }); this.done.add('m3'); }
  /** Everything the film ever switched on goes off here. */
  stop() { this.on = false; this.shot = -1; this.site = null; this.jump = 0; this.fade = 0; this.still.style.opacity = 0; this.sparks.length = 0; this.dust.width = this.dust.height = 0; this.cls({ film: false, bars: false, reveal: false }); const o = this.g.world.orrery; o.flare.value = 0; this.spin = 0; }
  once(k, at, fn) { if (this.t >= at && !this.done.has(k)) { this.done.add(k); fn(); } }
  enter(n) { this.shot = n; const s = this.S[n], W = this.g.world; if (this.site !== (s.site || null)) { this.site = s.site || null; W.sky.snap = true; } { const c = this.g.rig.cam; s.p.getPoint(0, c.position); c.lookAt(s.l.getPoint(0, B)); c.fov = s.fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); } /* the world is laid out for the new lens at once, not one picture late */ if (n < 3) this.g.sound.film(n); }
  /** After the picture is drawn: the old shot is kept as a still and melts away over the new one. */
  drawn() {
    if (!this.on) return; const n = this.shot, cut = this.jump ? 3 : n < 3 && this.t >= CUT[n + 1] ? n + 1 : -1; if (cut < 0) return; const c = this.g.canvas, s = this.still, w = c.width, h = c.height; if (s.width !== w) s.width = w; if (s.height !== h) s.height = h; s.getContext('2d').drawImage(c, 0, 0, w, h); this.fade = 1; s.style.opacity = 1;
    if (this.jump) { this.t = this.jump; this.jump = 0; this.settled = true; } else if (cut === 3) this.settled = false; this.enter(cut);
  }
  /** Moves the clock and writes the camera; `show` comes in holding the title's own endless path. */
  step(dt, show) {
    const g = this.g, fx = g.fx, O = g.world.orrery; if (this.fade > 0) { this.fade = Math.max(0, this.fade - dt / .75); this.still.style.opacity = glide(this.fade); }
    this.glow(dt); if (!this.on) return 0; this.t += dt; const t = this.t, n = this.shot, s = this.S[n], k = n < 3 ? clamp((t - CUT[n]) / 4.1) : clamp((t - CUT[3]) / SETTLE), q = n < 3 ? lerp(k, ease(k), .55) : glide(k);
    const m = n < 3 || !this.settled ? 1 - (n < 3 ? 0 : smooth(.45, 1, k)) : 0; if (m > 0) { s.p.getPoint(q, A); s.l.getPoint(q, B); if (this.wide > 1) A.sub(B).multiplyScalar(1 + (this.wide - 1) * .5).add(B); // a hand on the camera
      A.x += (Math.sin(t * 1.13) + Math.sin(t * 2.31) * .4) * .022; A.y += (Math.sin(t * 1.47 + 1) + Math.sin(t * 2.9) * .3) * .016; B.x += Math.sin(t * .91 + 2) * .028; B.y += Math.sin(t * 1.21) * .022; const mm = m * m * (3 - 2 * m); show.pos.lerp(A, mm); show.look.lerp(B, mm); show.fov = lerp(show.fov, s.fov, mm); this.dist = lerp(this.dist, lerp(s.d[0], s.d[1], q), mm); } show.near = m > .5 ? s.near : 4;
    if (n === 0) { if (Math.random() < dt * 26) fx.embers(rand(-7, 6), rand(.2, 2.4), rand(-9, 3), 1, Math.random() < .25 ? 0xc8ff8a : 0xffd070, { speed: .3, up: .25, g: -.03, life: rand(2, 3.6), size: rand(.012, .024), drag: .3, i: 2.6 }); }
    if (n === 1) { const u = t - CUT[1], hot = smooth(.2, 2.1, u) * (1 - smooth(2.6, 4.2, u) * .55); this.spin = lerp(this.spin || 0, 5.5 * hot, 1 - Math.exp(-3 * dt)); O.flare.value = .7 * smooth(.6, 2.05, u) + .9 * Math.exp(-Math.max(0, u - 2.05) * 2.2) * (u > 2.05);
      if (u < 2.05 && Math.random() < dt * 90 * hot) { const a = rand(TAU), r = rand(2.6, 4.2); fx.embers(GEM.x + Math.cos(a) * r, GEM.y + rand(-1.4, 1.6), GEM.z + Math.sin(a) * r, 1, Math.random() < .4 ? GOLD : VIOLET, { dir: a + Math.PI - .7, cone: .15, speed: r * 1.7, up: .1, g: 0, life: .75, size: rand(.022, .045), drag: .6, i: 2.8 }); }
      this.once('flare', CUT[1] + 2.05, () => this.flare()); }
    else { this.spin = lerp(this.spin || 0, 0, 1 - Math.exp(-1.2 * dt)); O.flare.value *= Math.exp(-1.6 * dt); } O.rev += this.spin * dt;
    if (n === 2) { const u = t - CUT[2], lit = smooth(1.35, 2, u); U.gust.value = .5 + .3 * Math.sin(t * 1.9); this.once('bolt', CUT[2] + .28, () => { g.world.sky.flashN = 0; g.sound.film(4); }); this.once('eyes', CUT[2] + 1.45, () => { g.sound.film(5); for (const e of this.eyes) { fx.sprite(S.STAR, e.x, e.y, e.z + .1, .62, .4, 0x9fd0ff, { i: .55 }); fx.embers(e.x, e.y, e.z + .1, 16, 0x6fb8ff, { speed: 2.4, up: 1.6, g: -.4, life: 1.1, size: .03, drag: 1.4, i: 2.6 }); } g.world.sky.flashN = 0; });
      if (lit > 0) for (const e of this.eyes) { if (Math.random() < dt * 22 * lit) fx.embers(e.x + rand(-.06, .06), e.y + .04, e.z + .05, 1, Math.random() < .3 ? 0xd8ecff : 0x4a9cff, { dir: rand(-.8, .8), cone: .3, speed: rand(.1, .5), up: rand(.7, 1.6), g: -.5, life: rand(.5, 1.1), size: rand(.018, .04), drag: .8, i: 2.6 }); if (Math.random() < dt * 14) fx.sprite(S.GLOW, e.x, e.y, e.z + .1, .2 * lit, .22, 0x5aa4ff, { i: .45 }); }
      for (const f of this.fires) if (Math.random() < dt * 16) fx.embers(f.x + rand(-.25, .25), f.y + rand(.2), f.z + rand(-.2, .2), 1, 0xffa040, { dir: rand(-.6, .4), cone: .3, speed: rand(.4, 1.4), up: rand(1.2, 2.6), g: -.4, life: rand(1, 1.9), size: rand(.016, .034), drag: .6, i: 2.6 }); }
    if (n === 3) { this.once('m3', CUT[3], () => g.sound.film(3)); if (t > CUT[3] + 1) this.once('bars', 0, () => this.cls({ bars: false })); this.once('name', NAME - .02, () => { this.cls({ film: false, bars: false, reveal: true }); this.write = 0; g.sound.play('ready'); }); if (t > END) { this.on = false; this.cls({ reveal: false }); g.sound.scene('title'); } }
    return m;
  }
  /** The crystal lets go: light, runes on the steps, a ring that runs out over the whole square. */
  flare() {
    const g = this.g, fx = g.fx, { x, y, z } = GEM; g.sound.film(6); fx.sprite(S.STAR, x, y, z + .8, 2.6, .5, 0xd9b4ff, { i: .5 }); fx.sprite(S.GLOW, x, y, z + .7, 1.5, .8, VIOLET, { grow: 2.6, i: .3 }); fx.wave(x, z, 9, 1.5, VIOLET, 1); fx.wave(x, z + 1, 21, 2.3, VIOLET, 1.6); g.after(.16, () => { if (this.on) fx.wave(x, z + 1, 16, 2.1, GOLD, 0); }); fx.decal(G.SIGIL, x, z, 4.6, 1.9, VIOLET); fx.form(F.CROWN, x, .06, z, 4, .8, VIOLET, { h: .8 }); g.rig.shake(.22); g.distort(x, z, 9, .9, .02);
    for (let i = 0; i < 90; i++) { const a = i / 90 * TAU, r = .7; fx.embers(x + Math.cos(a) * r, y + rand(-.6, .7), z + Math.sin(a) * r, 1, i % 3 ? 0xb884ff : 0xffd38a, { dir: a, cone: .1, speed: rand(3, 9), up: rand(.2, 3.4), g: rand(-.4, 1.4), life: rand(1.2, 2.6), size: rand(.026, .05), drag: 1.1, i: 2.8 }); }
  }
  /** Gold dust that comes off the letters as they are written. */
  glow(dt) {
    const c = this.dust, L = this.sparks; if (this.write !== undefined && this.write < 1 && this.on) {
      const box = this.box ||= this.name.getBoundingClientRect(); if (!this.write) { const r = this.box = this.name.getBoundingClientRect(), q = Math.min(2, devicePixelRatio); c.width = innerWidth * q; c.height = innerHeight * q; this.q = q; } this.write = Math.min(1, this.write + dt / 1.9); const w = this.write, X = box.left + box.width * (w * 1.15 - .05); this.due = (this.due || 0) + dt * 130;
      while (this.due > 1) { this.due--; L.push({ x: X + rand(-14, 10), y: box.top + rand(box.height), vx: rand(-46, 30), vy: rand(-58, 16), t: 0, d: rand(.6, 1.7), r: rand(1, 2.7), h: rand(26, 46) }); } }
    if (!L.length) return; const x = c.getContext('2d'), q = this.q; x.setTransform(q, 0, 0, q, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight); x.globalCompositeOperation = 'lighter';
    for (let i = L.length - 1; i >= 0; i--) { const p = L[i]; if ((p.t += dt) > p.d) { L.splice(i, 1); continue; } p.vx *= 1 - .9 * dt; p.vy -= 16 * dt; p.x += (p.vx + Math.sin(p.t * 5 + p.r * 9) * 14) * dt; p.y += p.vy * dt; const u = p.t / p.d, a = (1 - u) * Math.min(1, u * 9); x.fillStyle = `hsla(${p.h},100%,60%,${a * .16})`; x.beginPath(); x.arc(p.x, p.y, p.r * 4, 0, TAU); x.fill(); x.fillStyle = `hsla(${p.h + 8},100%,82%,${a})`; x.beginPath(); x.arc(p.x, p.y, p.r * (1 - u * .5), 0, TAU); x.fill(); }
    if (!L.length) { if (this.write !== 1) x.clearRect(0, 0, innerWidth, innerHeight); else if (c.width) c.width = c.height = 0; }
  }
}
const A = V(0, 0, 0), B = V(0, 0, 0);
