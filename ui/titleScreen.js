// The title: the empty clearing at night. A fire in the great circle, the shrine beyond it, and a camera that breathes.
import * as THREE from 'three/webgpu';
import { G, S, U, SHRINE } from '../engine/shaders.js';
import { clamp, damp, lerp, rand, TAU } from '../engine/util.js';
import { Foreground } from './foreground.js';
import { cap } from './icons.js';
import { Schools } from './schools.js';
import { CinematicIntro } from './cinematicIntro.js';
import { Portraits } from './portraits.js';
import { Gathering } from './gathering.js';

const FIRE = { x: .02, z: -1.35 }, GEM = { x: 0, y: 3.3, z: -16.6 }, HUE = [0xff7a2a, 0x6a9cff, 0x5fdcf2, 0xb06cff, 0xff3a30, 0xffc658], EMBER = new THREE.Color(0xff8a3c), v0 = new THREE.Color(), V = (x, y, z) => new THREE.Vector3(x, y, z);
// The establishing shot: where the camera is, what it looks at, how far away the sharp plane lies
const SHOT = [[[1.5, 2.05, 6.4], [-.7, 1.3, -1.35], 7.8], [[-2.9, 1.25, 5.6], [-.2, 1.25, -2.4], 7.4], [[-3.4, 2.3, 4.6], [-.2, 2.5, -13], 13], [[-.6, 2.9, 6.4], [.2, .3, -15], 15], [[2.7, 2.2, 4.7], [-.2, 2.2, -11], 13], [[4.2, 1.45, 5.7], [-.6, 1.3, -2.2], 8]], LAP = 58, GLIDE = 1.1;
const path = k => new THREE.CatmullRomCurve3(SHOT.map(s => k < 2 ? V(...s[k]) : V(s[2], 0, 0)), true, 'centripetal'), ease = q => q < .5 ? 4 * q ** 3 : 1 - (2 - 2 * q) ** 3 / 2;
export class TitleScreen {
  constructor(g) {
    this.g = g; this.k = 1; this.want = -1; this.hold = 0; this.mx = this.my = this.sx = this.sy = this.tint = 0; this.look = 0; this.on = false; this.menu = 0; this.awake = false; this.age = 0; this.still = matchMedia('(prefers-reduced-motion:reduce)').matches; g.rig.show = { k: 1, pos: V(0, 2, 7), look: V(0, 1, 0), fov: 32 }; this.near = new Foreground(g.scene); this.P = [path(0), path(1), path(2)]; this.gust = { t: 99, next: 3.5 }; this.pulse = 2; this.film = new CinematicIntro(g);
    const el = document.querySelector('#title'), tabs = [...document.querySelectorAll('#heroes button')]; tabs.forEach((b, i) => { b.insertAdjacentHTML('afterbegin', '<i class="sig"></i><canvas class="face" aria-hidden="true"></canvas>'); }); this.folk = new Gathering(g); this.schools = new Schools(g); this.faces = new Portraits(g, tabs.map(b => b.querySelector('.face'))); document.querySelector('#play').insertAdjacentHTML('beforeend', cap(0) + cap(1));
    el.addEventListener('pointermove', e => { this.mx = e.clientX / innerWidth - .5; this.my = e.clientY / innerHeight - .5; });
    el.addEventListener('click', e => { if (!this.awake) { e.stopPropagation(); e.preventDefault(); this.press(); } }, true);
    addEventListener('keydown', e => { if (this.awake || e.code === 'KeyM' || e.code === 'KeyN' || document.body.classList.contains('load') || g.state !== 'title' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^F\d|Shift|Control|Alt|Meta/.test(e.key) || e.key === 'Escape' && !this.film.on) return; e.preventDefault(); this.press(); });
    document.querySelector('#replay').addEventListener('click', () => { const F = this.film; this.awake = false; document.body.classList.remove('awake'); this.menu = 0; g.sound.start(); const live = g.sound.on && g.sound.ctx.state === 'running'; F.play(); if (!live) g.sound.unlock(() => { if (F.on && F.shot === 0) g.sound.film(0); }); });
  }
  /** While the film runs a press goes on to the name; once the name stands, to the menu. */
  press() { const F = this.film; if (F.on && F.t < 13.6) return F.skip(); this.wake(); }
  /** One look at a far place through the film's lens, behind the loading screen. */
  warm(n) { const g = this.g, s = this.film.S[n], S = g.rig.show; g.world.show(s.site.x, s.site.z, true); g.world.kit.far = true; g.world.kit.near(s.site.x, s.site.z, true); g.world.houses.far(true); s.p.getPoint(1, S.pos); s.l.getPoint(1, S.look); S.k = 1; S.near = s.near; S.fov = s.fov; g.rig.update(.016, s.site.x, s.site.z, 0, 0); }
  /** Any key: the music starts and the menu comes in. */
  wake() { if (this.awake) return; this.awake = true; document.body.classList.add('awake'); const s = this.g.sound; s.start(); if (this.film.on) this.film.stop(); s.scene('title'); s.play('ready'); this.gust.next = Math.min(this.gust.next, .15); setTimeout(() => { if (this.g.state === 'title') document.querySelector('#play').focus({ preventScroll: true }); }, 700); }
  /** Another school, another fire. */
  school(i) { this.schools.show(i); this.chosen(); }
  /** Choosing feeds the fire: it flares in the colour of the school. */
  chosen() { const i = this.look = this.g.talents.c; this.folk.chosen(this.g.who ?? 0); this.hold = 2.2; if (!this.on) return; const fx = this.g.fx; for (let n = 0; n < 34; n++) { const a = rand(TAU), r = rand(.1, .9); fx.embers(FIRE.x + Math.cos(a) * r, rand(.1, .7), FIRE.z + Math.sin(a) * r, 1, HUE[i], { speed: .5, up: rand(1.6, 3.6), g: -.4, life: rand(1, 1.9), size: rand(.018, .038), drag: .7 }); } }
  enter() { this.on = true; this.folk.come(); this.g.world.houses.far(true); const fx = this.g.fx, w = this.g.world.vigil; w.visible = true; w.position.y = 0; this.sink = 0; if (this.awake) document.body.classList.add('awake'); if (!this.film.on) this.g.sound.scene('title'); this.glow = fx.decal(G.GLOW, FIRE.x, FIRE.z, 3.2, 1e9, 0xff7a2a, { a: .26 }); }
  leave() { this.on = false; this.folk.go(); this.film.stop(); this.g.rig.show.near = 4; this.glow.dead = true; this.sink = 1.5; U.gust.value = 0; for (const l of this.g.fx.lights) l.t = l.d; }
  /** Wind through the clearing every five to seven seconds. */
  wind(dt) {
    const G0 = this.gust, g = this.g, fx = g.fx; G0.t += dt; if ((G0.next -= dt) <= 0) { G0.next = rand(5, 7); G0.t = 0; g.sound.gust(); for (let i = 0; i < 22; i++) fx.embers(rand(-8, 3), rand(.4, 2.6), rand(-9, 1.5), 1, 0xffd070, { dir: rand(-.35, .35), cone: .3, speed: rand(1.4, 2.8), up: rand(.2, 1), g: rand(-.2, .3), life: rand(2.2, 3.6), size: rand(.014, .026), drag: .5, i: 2.4 }); }
    const t = G0.t; U.gust.value = this.still ? 0 : clamp(t / .7) ** 2 * (3 - 2 * clamp(t / .7)) * Math.exp(-Math.max(0, t - 1) * .95); return clamp(t / 4.4);
  }
  /** The crystal breathes: a ring of light over the steps, motes climbing to the sky. */
  shrine(dt) {
    const fx = this.g.fx; if ((this.pulse -= dt) <= 0) { this.pulse = rand(4.2, 5.4); fx.wave(GEM.x, GEM.z, 7.5, 2.1, 0xa060ff, 0, { y: 1.02 }); fx.wave(GEM.x, GEM.z, 4.6, 1.5, 0xffc070, 0, { y: 1.04 }); fx.sprite(S.GLOW, GEM.x, GEM.y, GEM.z + .7, 1.3, 1.5, 0xb47aff, { grow: 1.8, i: .45 }); fx.sprite(S.STAR, GEM.x, GEM.y, GEM.z + .8, 1.2, .7, 0xe0c0ff, { i: .45 }); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; fx.embers(GEM.x + Math.cos(a) * .7, GEM.y + rand(-.6, .6), GEM.z + Math.sin(a) * .7, 1, i % 3 ? 0xb884ff : 0xffd38a, { dir: a, cone: .1, speed: rand(2, 3.4), up: rand(.4, 1.8), g: -.5, life: rand(1.6, 2.8), size: .034, drag: 1.1 }); } }
    if (Math.random() < dt * 20) { const a = rand(TAU), r = rand(.5, 1.7); fx.embers(GEM.x + Math.cos(a) * r, rand(1.1, 3.4), GEM.z + Math.sin(a) * r, 1, Math.random() < .35 ? 0xffd08a : 0xb27cff, { dir: a + 1.6, cone: .2, speed: .6, up: rand(1.2, 2.2), g: -.45, life: rand(2.8, 4.4), size: rand(.024, .042), drag: .25, i: 2.2 }); }
  }
  update(dt, now) {
    const g = this.g, on = g.state === 'title', show = g.rig.show; if (on !== this.on) on ? this.enter() : this.leave(); { const s = Math.max(0, Math.min(.12, (now - (this.at ?? now)) / 1000)); this.at = now; this.k = on ? 1 : Math.max(0, this.k - s / GLIDE); } /* by the clock on the wall: a slow machine glides as long as a fast one */ show.k = ease(this.k); show.air = 46 * show.k; this.sx = damp(this.sx, this.mx, 2.6, dt); this.sy = damp(this.sy, this.my, 2.6, dt); const a = g.rig.cam.aspect, W = g.world.vigil; const film = this.film; show.site = film.site; this.near.update(on && !film.site, a, this.sx, this.sy, on ? film.site ? 0 : 1 : clamp(this.k * 2 - 1), on ? this.wind(dt) : 1); this.folk.update(dt, on ? this.menu : 0);
    if (!on) { if (this.sink > 0) { this.sink -= dt; const q = 1 - clamp(this.sink / 1.5); W.position.y = -2.4 * q * q; if (this.sink <= 0) { W.visible = false; g.world.houses.far(false); } } return; } // the fire folds itself away into the stone
    if (!(this.film.on && this.film.shot < 3)) this.age += dt; this.menu = damp(this.menu, this.awake ? 1 : 0, 1.5, dt); const t = this.still ? 0 : this.age, m = this.menu * this.menu * (3 - 2 * this.menu), wide = clamp((a - 1) / .5), far = clamp(1.5 / a, 1, 2);
    // Behind the menu: a slow orbit with the fire on the right. Before it: the long glide round the clearing.
    const yaw = .1 + Math.sin(t * .13) * .13, pitch = .165 + Math.sin(t * .29) * .014, who = this.folk.spot(g.who ?? 0), near = this.lean = damp(this.lean || 0, this.awake ? 1 : 0, 2, dt), d = (9 + Math.sin(t * .21) * .28 - near * .55) * far, side = (.3 - (this.fx = damp(this.fx || 0, who.x * .16, 2.6, dt))) * wide, c = Math.cos(yaw), s = Math.sin(yaw); B.set(FIRE.x - c * side, .74, FIRE.z + s * side); A.set(B.x + s * Math.cos(pitch) * d, B.y + Math.sin(pitch) * d, B.z + c * Math.cos(pitch) * d);
    const u = t / LAP % 1, f = lerp(this.P[2].getPoint(u).x, d, m); this.P[0].getPoint(u, show.pos); this.P[1].getPoint(u, show.look); if (far > 1) show.pos.sub(show.look).multiplyScalar(1 + (far - 1) * .6).add(show.look); show.pos.lerp(A, m); show.look.lerp(B, m); show.fov = 32; film.dist = f; film.wide = far; const lead = film.step(dt, show); this.dist = film.dist;
    C.subVectors(show.look, show.pos); const L = C.length(); C.cross(UP).normalize(); show.pos.addScaledVector(C, this.sx * L * .1); show.pos.y = Math.max(.7, show.pos.y - this.sy * .7); // the pointer tilts the view a little
    this.hold = Math.max(0, this.hold - dt); const foc = this.schools.want >= 0 ? this.schools.want : this.g.talents.c; this.hue = foc || this.hue || 1; this.schools.update(dt); this.tint = damp(this.tint, foc ? .5 : 0, 3, dt);
    const n = Math.sin(t * 9) * .5 + Math.sin(t * 14.3) * .3, [K, Q] = g.fx.lights; K.l.color.copy(EMBER).lerp(v0.set(HUE[this.hue]), this.tint); K.l.position.set(FIRE.x + n * .03 + U.gust.value * .2, 1.25, FIRE.z + .62); K.i = 17.5 + n * 1.5 + this.hold * 5; K.t = 0; K.d = 1; Q.l.color.set(0x9a5cff); Q.l.position.set(0, 3.4, GEM.z + 2.4); Q.i = 24 + Math.max(0, this.pulse - 3.4) * 26 + g.world.orrery.flare.value * 9; Q.t = 0; Q.d = 1; // the shrine's own light
    if (film.shot === 1) { const F = GEM_; Q.l.position.set(F.x, F.y + .2, F.z + 2.6); K.l.color.set(0xffb45a); K.l.position.set(F.x - 3, 1.4, F.z + 4); K.i = 10; } else if (film.site) { const e = film.gate, b = film.fires[0], h = film.done.has('eyes') ? clamp((film.t - 8.45) / .6) : 0; Q.l.color.set(0x6ab0ff); Q.l.position.copy(e); Q.i = 15 * h * (1 + n * .1); K.l.color.copy(EMBER); K.l.position.set(b.x, b.y + .5, b.z + .3); K.i = 20 + n * 3; }
    W.sparks(dt, g.fx, FIRE.x, FIRE.z); if (!lead) this.shrine(dt); if (Math.random() < dt * 5) g.fx.embers(rand(-6, 6), rand(.4, 2.6), rand(-8, 1.5), 1, 0xffd070, { speed: .22, up: .16, g: -.03, life: rand(2.5, 4), size: rand(.014, .024), drag: .3, i: 2.4 }); // golden motes
  }
}
const GEM_ = SHRINE, A = V(0, 0, 0), B = V(0, 0, 0), C = V(0, 0, 0), UP = V(0, 1, 0);
