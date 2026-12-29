// What makes a deep place more than a deep place: doors that wait for their masters, bridges that will not stay, hammers, tides of fire, a cold that gathers, a way in and a way out. The layout is dungeons.js, the rooms are dungeonKit.js.
import * as THREE from 'three/webgpu';
import { Fn, abs, uniform, varying, vec3, vec4, smoothstep, step, positionGeometry, fract, sin } from 'three/tsl';
import { U, nz, PREMULT, G, S } from '../engine/shaders.js';
import { HALLS, hallOf } from '../combat/halls.js';
import { REALMS, relief, realmOf, MID, OZ, out } from './realms.js';
import { DUNGEONS } from './dungeons.js';
import { SIGHTS } from './worldMap.js';
import { Crest } from '../ui/crest.js';
import { TAU, rand, clamp, damp, smooth } from '../engine/util.js';
const { hypot, cos, sin: sn, atan2, PI } = Math, KEY = 'wickwood-deep', HOT = 0xff4326;
const LIGHT = { foundry: 0xff8a34, vaults: 0x8fc4ff, hour: 0xc49aff }, HUB = { foundry: 'cross', vaults: 'rotunda', hour: null };
/** The hour's bridges: ten seconds round, each half of them there for six and a half. */
const ROUND = 11, STAY = 7, there = (g, t) => ((t + (g ? ROUND / 2 : 0)) % ROUND + ROUND) % ROUND;

export class Instance {
  constructor(g) {
    this.g = g; this.D = null; this.n = -1; this.doors = []; this.flow = 0; this.cold = 0; this.t = 0; this.crest = new Crest(); this.stones = [];
    this.book = { runs: {}, best: {}, kills: {} }; try { const b = JSON.parse(localStorage.getItem(KEY)); if (b && typeof b === 'object') for (const k of ['runs', 'best', 'kills']) if (b[k] && typeof b[k] === 'object') for (const [i, v] of Object.entries(b[k])) if (Number.isFinite(v)) this.book[k][i] = v; } catch { }
    this.state = new Map(DUNGEONS.map(D => [D.id, { t: 0, over: false, last: null, fresh: true }]));
    this.k = uniform(1); this.tint = uniform(new THREE.Color(1, 1, 1)); this.veilM = this.wall();
    this.hammers = g.world.heights.hammers(5); g.scene.add(...this.hammers);
  }
  get meshes() { return this.hammers; }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.book)); } catch { } }
  /** Which of its masters lie down. */
  down(D = this.D) { return D ? D.bosses.map(b => !!this.g.enemies.guard.won[hallOf(b.key)]) : []; }
  get goal() { const D = this.D; if (!D) return null; const L = this.down(), n = L.filter(Boolean).length, s = this.state.get(D.id); return s.over ? 'It is done. The light in the middle leads out' : `${D.name}: ${n} of ${L.length} masters at rest`; }
  /** A curtain of light over a way that is still shut. */
  wall() { const m = new THREE.MeshBasicNodeMaterial({ ...PREMULT, side: THREE.DoubleSide }), p = varying(positionGeometry.xy), T = U.time; m.colorNode = Fn(() => { const n = nz(p.mul(.16).add(vec3(T.mul(.03), T.mul(-.06), 0).xy)).toVar(), n2 = nz(p.mul(.42).add(n.rg.mul(.5))), y = p.y.div(3.4), side = smoothstep(4.6, 3.6, abs(p.x)), cell = abs(fract(p.x.mul(.9).add(sin(p.y.mul(2.2).add(T)).mul(.1))).sub(.5)), rune = smoothstep(.05, .01, cell).mul(step(.35, n2.b)).mul(.7), thread = smoothstep(.07, 0, abs(n2.g.sub(.5))), top = smoothstep(1, .55, y.add(n.r.sub(.5).mul(.4))); const c = vec3(this.tint.r, this.tint.g, this.tint.b); return vec4(c.mul(thread.mul(.9).add(rune).add(n2.r.mul(.22)).add(smoothstep(.12, 0, y).mul(.9))).mul(top).mul(side).mul(this.k), top.mul(side).mul(.34).mul(this.k)); })(); return m; }

  /* ---------- in and out ---------- */
  /** Through the gate: the crest covers the picture while the rooms are laid out and their masters learnt. */
  async enter(D, at, how) {
    const g = this.g, P = g.me; if (this.busy) return; this.busy = true; const n = REALMS.indexOf(D), s = this.state.get(D.id); if (s.over && realmOf(P.x) !== n) this.fresh(D); g.sound.play('portal'); const T0 = performance.now(); this.crest.show(D, this.book.runs[D.id] || 0); const nap = ms => new Promise(r => setTimeout(r, ms));
    try {
      await nap(480); if (P.dead || g.duel) return; P.inv = 9; const c = at || out(n, D.start); P.fy = 99; g.world.spire.land(g, c.x, c.z); this.crest.step(.25); await nap(160);
      const B = g.enemies.guard; for (const [i, b] of D.bosses.entries()) { const k = hallOf(b.key), had = B.rigs[k]; B.body(k); this.crest.step(.3 + .3 * (i + 1) / D.bosses.length); if (!had) await nap(30); }
      if (g.warm?.done && !D.known) { D.known = true; const L = D.bosses.map(b => B.rigs[hallOf(b.key)]); for (const r of L) { r.visible = true; r.pose.reset(); r.update(0); } try { await Promise.race([g.warm.look(false, q => this.crest.step(.6 + .35 * q)), nap(9000)]); } catch (e) { console.warn('[deep]', e); } for (const r of L) r.visible = false; }
      if (how) g.sound.play(how);
    } finally { const left = 1900 - (performance.now() - T0); if (left > 0) await nap(left); this.crest.step(1); await nap(160); this.crest.hide(); P.inv = Math.max(.8, Math.min(P.inv, .8)); this.busy = false; this.ms = Math.round(performance.now() - T0); if (this.D) { g.hud.banner(D.name, D.line); s.start ??= g.t; } }
  }
  /** Out again, to the court before the gate. */
  exit() { const g = this.g, D = this.D, q = SIGHTS.find(q => q.id === D?.gate); if (!q || g.duel) return; g.world.spire.go(g, { x: q.x - .4, z: q.z - 1.4 }, .7); }
  /** Everybody back in their places. */
  fresh(D) { const g = this.g, s = this.state.get(D.id), n = REALMS.indexOf(D); Object.assign(s, { t: 0, over: false, last: null, start: undefined }); for (const b of D.bosses) g.enemies.guard.won[hallOf(b.key)] = 0; for (const p of g.roam.packs) if (p.deep === D && !p.yard) { p.done = false; p.memo = null; p.cool = 0; } for (const c of g.drops.chests) if (realmOf(c.x) === n) { c.got = false; c.open = c.want = 0; } if (this.D === D) this.shut(); }
  /** Where one gets up again: at the light the last master left behind. */
  bed() { const D = this.D, s = D && this.state.get(D.id); if (!D) return null; const c = out(this.n, s.last || D.start); return { x: c.x, z: c.z }; }

  /** Laid out anew: which ways are shut now. */
  begin(n) {
    const D = REALMS[n]; if (D?.kind !== 'dungeon') { this.close(); return; } this.D = D; this.n = n; this.R = relief[n]; this.cold = 0; this.t = 0; this.still = 0; this.safe = null; this.ham = []; this.tide = 0; this.wave = 0; this.fires = (D.fire || []).map(q => out(n, q)); this.dials = (D.dials || []).map(q => ({ ...out(n, q), k: 0 })); this.tint.value.setHex(LIGHT[D.id]); for (const b of D.bridges) b.off = false; this.shut(true);
  }
  close() { if (!this.D) return; for (const d of this.doors) this.g.scene.remove(d.m); this.doors.length = 0; for (const M of this.hammers) M.visible = false; this.g.enemies.guard.sleep(); this.D = null; this.n = -1; this.meter(0); }
  /** Curtains are hung where a master still stands, and taken down where none does. */
  shut(first) {
    const D = this.D, L = this.down(), g = this.g; if (!D) return; if (first) { for (const d of this.doors) g.scene.remove(d.m); this.doors = []; for (const [p, i] of D.doors || []) { const h = D.discs[D.bosses[i].at]; this.doors.push({ ...out(this.n, p), a: atan2(p[1] - h[1], p[0] - h[0]), need: [i], y: this.R.rock(...p) }); } for (const b of D.bridges) if (b.door) { const a = atan2(b.b[1] - b.a[1], b.b[0] - b.a[0]), p = [b.a[0] + cos(a) * .4, b.a[1] + sn(a) * .4]; this.doors.push({ ...out(this.n, p), a, need: b.door, y: b.y0, b }); } for (const d of this.doors) { const m = d.m = new THREE.Mesh(this.sheet ||= new THREE.PlaneGeometry(9.2, 3.4, 1, 1).translate(0, 1.7, 0), this.veilM); m.rotation.y = -d.a - PI / 2; m.renderOrder = 6; m.position.set(d.x, 0, d.z); g.scene.add(m); d.k = 1; } }
    for (const d of this.doors) { d.open = d.need.every(i => L[i]); if (d.b) d.b.shut = !d.open; } g.world.heights.at = null;
  }
  /** Nobody walks through a curtain, whichever side it is met from. */
  hold(o, r) { for (const d of this.doors) { if (d.open) continue; const dx = o.x - d.x, dz = o.z - d.z, u = dx * cos(d.a) + dz * sn(d.a), v = Math.abs(dz * cos(d.a) - dx * sn(d.a)); if (v < 5 && Math.abs(u) < r + .3) { const k = (u < 0 ? -1 : 1) * (r + .3) - u; o.x += cos(d.a) * k; o.z += sn(d.a) * k; if (o === this.g.me && !(this.said > this.g.t)) { this.said = this.g.t + 6; const n = d.need.filter(i => !this.down()[i]).map(i => this.D.bosses[i].name); this.g.hud.toast(n.length > 1 ? `The way opens when ${n.slice(0, -1).join(', ')} and ${n.at(-1)} are at rest` : `The way opens when ${n[0]} is at rest`); } } } }

  /* ---------- what one can do here ---------- */
  gate(q) { const g = this.g, D = q.r, l = g.talents.level || 1, P = g.me, s = this.state.get(D.id), go = { text: `Enter ${D.name}${l < D.need ? ` (meant for level ${D.need})` : s.over ? ' anew' : ''}`, use: () => { if (g.world.heights.busy(g)) { g.sound.play('deny'); return g.hud.toast('Finish this fight first'); } this.enter(D); } }; return hypot(q.x - P.x, q.z + 1 - P.z) < 3 ? go : null; }
  stone(P) { const g = this.g; for (const q of this.stones) if (hypot(q.x - P.x, q.z + .9 - P.z) < 2.3) return { text: g.online ? 'Summon your friend to this place' : 'Read the Summoning Stone', use: () => { if (!g.online) { g.sound.play('relic', .3); return g.hud.toast('Two hands wake it. In co-op it brings your friend here in a breath'); } if (this.rung > g.t) return g.hud.toast('The stone is still warm'); this.rung = g.t + 8; g.coop.send({ t: 'sm', x: q.x, z: q.z + 2.4 }); this.pillar(q.x, q.z, 0xffc860); g.hud.toast('The stone calls your friend'); } }; return null; }
  /** A friend's stone calls: for half a minute one may answer it. */
  called(x, z) { this.call = { x, z, t: this.g.t + 30 }; this.g.sound.play('gatherfoe'); this.g.hud.banner('You are called', 'Your friend stands at a Summoning Stone.'); }
  act(g) {
    const P = g.me, near = (o, r) => hypot(o.x - P.x, o.z - P.z) < r; if (!this.D) { const s = this.stone(P); if (s) return s; return this.call && this.call.t > g.t && !near(this.call, 20) ? { text: 'Answer the summons', use: () => { const c = this.call; this.call = null; g.world.spire.go(g, { x: c.x - .4, z: c.z - 2.6 }, .8); } } : null; }
    const D = this.D, L = this.down(), s = this.state.get(D.id), S0 = out(this.n, D.start); if (g.duel) return null;
    if (near({ x: S0.x, z: S0.z + 4 }, 3)) return { text: `Leave ${D.name}`, use: () => this.exit() }; if (s.last && near({ x: S0.x + 4.6, z: S0.z - 1 }, 2.4)) return { text: 'Follow the light to where you were', use: () => this.enterAt(s.last) };
    for (const [i, b] of D.bosses.entries()) { if (!L[i]) continue; const h = HALLS[hallOf(b.key)]; if (!near(h, 2.8)) continue; if (b.last) return { text: `Leave ${D.name}`, use: () => this.exit() }; const hub = HUB[D.id]; return hub ? { text: `Follow the light to ${{ foundry: 'the Cross', vaults: 'the Rotunda' }[D.id]}`, use: () => this.enterAt(D.discs[hub]) } : null; }
    for (const d of this.dials) if (near(d, 2.3)) return { text: this.still > 0 ? `The bridges wait. ${Math.ceil(this.still)} s` : 'Touch the still clock', dim: this.still > 0, use: () => { if (this.still > 0) return; this.still = 18; d.k = 1; g.sound.play('chime'); g.sound.play('tele'); g.fx.wave(d.x, d.z, 9, .9, 0xffd890, 1); g.hud.toast('Every bridge holds its breath'); } }; return null;
  }
  enterAt([x, z]) { const c = out(this.n, [x, z]), g = this.g; this.pillar(g.me.x, g.me.z, LIGHT[this.D.id]); g.world.spire.go(g, { x: c.x - .4, z: c.z + .4 }, .6); }
  pillar(x, z, c) { const fx = this.g.fx; fx.sprite(S.BEAM, x, 4, z, 1, 1, c, { ax: 0, ay: 4, az: 0, w: .8, i: 1 }); fx.wave(x, z, 4, .6, c, 1); fx.embers(x, .4, z, 22, c, { speed: 3, up: 9 }); this.g.sound.play('relic', .2); }
  /** A master has fallen, here or on the friend's side. */
  fell(h, far) {
    const g = this.g, D = h.deep, s = this.state.get(D.id), k = hallOf(h.key); g.enemies.guard.won[k] = 1; if (!far) g.coop?.send({ t: 'dw', i: k }); this.book.kills[h.key] = (this.book.kills[h.key] || 0) + 1; s.last = [D.discs[h.b.at][0], D.discs[h.b.at][1] + 2]; if (this.D === D) g.after(2.6, () => { const was = this.doors.filter(d => !d.open).length; this.shut(); if (this.doors.filter(d => !d.open).length < was) { g.sound.play('seal'); g.sound.play('portal'); g.rig.shake(.4); if (!h.last) g.hud.toast('Somewhere a curtain falls'); } });
    if (h.last && !s.over) { s.over = true; const T = Math.round(g.t - (s.start ?? g.t)); this.book.runs[D.id] = (this.book.runs[D.id] || 0) + 1; if (T > 30 && (!this.book.best[D.id] || T < this.book.best[D.id])) this.book.best[D.id] = T; g.after(7.5, () => { if (this.D === D) g.hud.banner(`${D.name} is still`, `Cleared in ${Math.floor(T / 60)} min ${String(T % 60).padStart(2, '0')} s. A way out has opened.`); }); } this.save();
  }

  /* ---------- every moment ---------- */
  meter(v) { const e = this.dial ||= document.querySelector('#chill'); if (!e) return; const on = v > .02; if (on !== this.shown) { this.shown = on; e.classList.toggle('on', on); } if (on) e.style.setProperty('--k', v.toFixed(3)); }
  update(dt, g) {
    const P = g.me, n = g.state === 'title' ? -1 : g.world.heights.n; if (n !== this.n && (n >= 0 && REALMS[n].kind === 'dungeon' || this.D)) this.begin(n); if (!this.D) { this.yard(dt, g); return; } const D = this.D, fx = g.fx, B = g.enemies.guard, s = this.state.get(D.id), H = U.lift.value; this.t += dt; if (g.state !== 'play') return;
    for (const d of this.doors) { const dist = hypot(d.x - P.x, d.z - P.z); d.k = damp(d.k, d.open ? 0 : 1, 2, dt); d.m.visible = d.k > .03 && dist < 40; d.m.position.y = d.y - H; d.m.scale.y = Math.max(.01, d.k); if (!d.open && dist < 18 && Math.random() < dt * 8) { const u = rand(-3.4, 3.4); fx.embers(d.x - sn(d.a) * u, d.y - H + .2, d.z + cos(d.a) * u, 1, LIGHT[D.id], { speed: .4, up: 2, g: -.3, life: 1.2, size: .035 }); } }
    // a master stands in his room and waits, until somebody comes too near
    if (!g.duel) { let k = -1; for (const b of D.bosses) { const i = hallOf(b.key); if (!B.won[i] && hypot(HALLS[i].x - P.x, HALLS[i].z - P.z) < 34) { k = i; break; } } B.idle(k, dt); if (k >= 0 && !P.dead && !this.busy && !g.coop?.offer && P.born >= 1 && hypot(HALLS[k].x - P.x, HALLS[k].z - 2.4 - P.z) < 7) B.open(k, false, true); }
    for (const [i, b] of D.bosses.entries()) if (this.down()[i]) { const h = HALLS[hallOf(b.key)]; if (hypot(h.x - P.x, h.z - P.z) < 26 && Math.random() < dt * 22) { const a = rand(TAU), r = rand(.3, 1.1); fx.embers(h.x + cos(a) * r, .1, h.z + sn(a) * r, 1, b.last ? 0xffe0a0 : LIGHT[D.id], { dir: a + 1.7, cone: .2, speed: 1.2, up: 4, g: -.6, life: 1.6, size: .045, drag: .3 }); if (b.last && Math.random() < .12) fx.sprite(S.BEAM, h.x, 3, h.z, 1, 1.2, 0xffe0a0, { ax: 0, ay: 3, az: 0, w: .5, i: .35 }); } }
    if (this.leaveT !== undefined) this.leaveT = undefined; if (!g.duel && !P.dead) { this.bridges(dt, g); this.crush(dt, g); this.surge(dt, g); } else for (const M of this.hammers) M.visible = false; if (D.cold) this.frost(dt, g);
  }
  /** Bridges of the hour. */
  bridges(dt, g) {
    const D = this.D, P = g.me, fx = g.fx, x = P.x - MID(this.n), z = P.z - OZ; if (!D.bridges.some(b => b.g !== undefined)) return; this.still = Math.max(0, (this.still || 0) - dt); if (this.still <= 0) this.beat = (this.beat || 0) + dt; let on = null;
    for (const b of D.bridges) {
      if (b.g === undefined) continue; const q = there(b.g, this.beat || 0), shut = this.still <= 0 && q > STAY, leave = !shut && this.still <= 0 && q > STAY - 1.7, ux = b.b[0] - b.a[0], uz = b.b[1] - b.a[1], l = hypot(ux, uz), t = ((x - b.a[0]) * ux + (z - b.a[1]) * uz) / (l * l), off = Math.abs((x - b.a[0]) * uz - (z - b.a[1]) * ux) / l, mine = t > .02 && t < .98 && off < b.w + .4, d = hypot(x - (b.a[0] + b.b[0]) / 2, z - (b.a[1] + b.b[1]) / 2);
      if (mine) on = b; if (d < 26 && (leave || shut && q > ROUND - .5)) { if (Math.random() < dt * 60) { const u = rand(1), w = rand(-b.w, b.w); fx.embers(MID(this.n) + b.a[0] + ux * u - uz / l * w, b.y0 + (b.y1 - b.y0) * u - U.lift.value + .3, OZ + b.a[1] + uz * u + ux / l * w, 2, leave ? 0xffd070 : 0xc49aff, { speed: .6, up: 3, g: -.4, life: .9, size: .05, kind: 2 }); } if (leave && d < 16 && !b.hum) { b.hum = true; g.sound.play('chime', .1, .5); } } if (!leave) b.hum = false;
      if (shut !== !!b.off) { b.off = shut; if (shut && mine && this.R.bare(x, z) > -.2) this.fall(g); b.shut = shut; g.world.heights.at = null; if (d < 24) { g.sound.play(shut ? 'dash' : 'arcane', .1, .35); for (let i = 0; i < 9; i++) { const u = (i + .5) / 9; fx.sprite(S.GLOW, MID(this.n) + b.a[0] + ux * u, b.y0 + (b.y1 - b.y0) * u - U.lift.value + .3, OZ + b.a[1] + uz * u, 1.5, .5, 0xc49aff, { i: .7, vy: shut ? -2 : 1 }); } } }
    }
    if (!on && this.R.bare(x, z) < -1 && P.dashT <= 0) this.safe = [P.x, P.z];
  }
  fall(g) { const P = g.me, c = this.safe || Object.values(out(this.n, this.D.start)); g.sound.play('fall'); g.flash(0x2a1450, .5); g.fx.sprite(S.IMPLODE, P.x, 1, P.z, 2, .5, 0xc49aff); g.world.spire.land(g, c[0], c[1]); P.inv = 0; P.hurt(Math.round(P.max * .12), 0, 0); P.inv = 1.4; g.hud.toast('The hour puts you back, a little older'); }
  /** Five great hammers that keep time. */
  crush(dt, g) {
    const D = this.D, P = g.me, [cx, cz, hw, hl] = D.crush?.[0] || [], M = this.hammers; if (cx === undefined) return; const o = out(this.n, [cx, cz]), near = Math.abs(P.x - o.x) < hw + 24 && Math.abs(P.z - o.z) < 30; for (const m of M) m.visible = near; if (!near) return; const T = 3.7, y0 = this.R.rock(cx, cz) - U.lift.value;
    for (let i = 0; i < 5; i++) {
      const h = this.ham[i] ||= {}, q = ((this.t + i * .74) % T) / T, x = o.x + (i - 2) * 5.9, y = q < .62 ? 5.4 * smooth(.12, .56, q) : q < .86 ? 5.4 + sn(this.t * 50) * .03 : 5.4 * (1 - clamp((q - .86) / .06) ** 2);
      M[i].position.set(x, y0 + y + .04, o.z);
      if (q > .58 && !h.told) { h.told = true; h.down = false; if (Math.abs(P.x - x) < 16) { h.d = g.fx.decal(G.LINE, x, o.z, hl, T * .34, HOT, { sz: 1.5, rot: PI / 2, p: 1 }); g.sound.play('clank', .06, .3); } } if (q > .905 && !h.down) { h.down = true; if (h.d) h.d.fired = true; const d = hypot(P.x - x, P.z - o.z); if (d < 26) { g.sound.play('slam', .05, clamp(1.2 - d / 24)); g.rig.shake(.32 * clamp(1.1 - d / 16)); for (let k = 0; k < 8; k++) g.fx.puff(x + (k % 2 ? 1.7 : -1.7), y0 + .1, o.z + rand(-hl, hl), .7, 0x4a3a34, 2, .8); g.fx.embers(x, y0 + .2, o.z, 14, 0xffa040, { speed: 6, up: 3 }); } if (Math.abs(P.x - x) < 1.65 && Math.abs(P.z - o.z) < hl + .3) { const s = Math.sign(P.x - x) || 1; P.hurt(Math.round(P.max * .34), s, 0); P.vx += s * 9; } for (const e of g.enemies.list) if (!e.boss && !e.dead && Math.abs(e.x - x) < 1.5 && Math.abs(e.z - o.z) < hl) g.spells.hit(e, Math.round(e.max * .4), 'steel', { raw: true }); } if (q < .5) h.told = false;
      if (y < 1.5 && (h.down || q < .5) && Math.abs(P.x - x) < 1.5 + P.r && Math.abs(P.z - o.z) < hl + .3) { const s = Math.sign(P.x - x) || 1; P.x = x + s * (1.5 + P.r); }
    }
  }
  /** Fire comes up through the casting floor, row by row. */
  surge(dt, g) {
    const q = this.D.surge?.[0], P = g.me; if (!q) return; const o = out(this.n, q), [, , w, l] = q; if (Math.abs(P.x - o.x) > w + 3 || Math.abs(P.z - o.z) > l + 5) { this.tide = .8; return; } if ((this.tide -= dt) > 0) return; this.tide = 2.5; const odd = this.wave++ % 2, y = this.R.rock(q[0], q[1]) - U.lift.value;
    for (let z = -l + 2.2 + odd * 3.4; z < l; z += 6.8) { if (Math.abs(o.z + z - P.z) > 24) continue; const Z = o.z + z; g.fx.decal(G.LINE, o.x, Z, w, 1.35, HOT, { sz: 1.55, rot: 0, p: 1 }); g.after(1.35, () => { if (this.D?.id !== 'foundry') return; for (let i = 0; i < 9; i++) { const x = o.x + (i / 8 * 2 - 1) * w; g.fx.blaze.add(x, Z + rand(-.9, .9), rand(1.2, 2.3), .7, rand(.5, .9), { y }); g.fx.embers(x, y + .2, Z, 3, 0xffa040, { speed: 2, up: 8 }); } g.sound.play('fire', .08, .7); if (!P.dead && Math.abs(P.z - Z) < 1.6 && Math.abs(P.x - o.x) < w) P.hurt(Math.round(P.max * .15), 0, 0); }); }
  }
  /** The night in the vaults settles on whoever stands away from a fire. */
  frost(dt, g) {
    const P = g.me, warm = g.duel || P.dead || this.fires.some(f => hypot(f.x - P.x, f.z - P.z) < 7.5), was = this.cold; this.cold = clamp(this.cold + dt * (warm ? -.6 : .034)); this.meter(this.cold); if (warm) { if (was > .3 && this.cold <= .3 && !P.dead) g.sound.play('heal', .3, .4); return; } if (this.cold > .7) { P.mired = Math.max(P.mired || 0, g.t + .2); if (Math.random() < dt * 9) g.fx.embers(P.x + rand(-.5, .5), rand(.4, 1.8), P.z + rand(-.4, .4), 1, 0xcfe8ff, { speed: .3, up: .5, g: .2, life: 1.2, size: .06, kind: 1 }); }
    if (this.cold >= 1 && (this.bite = (this.bite || 0) - dt) < 0) { this.bite = 1.7; P.hurt(Math.round(P.max * .07), 0, 0); g.hud.toast('The night has you by the hand. Find a fire'); }
  }
  /** In the open world: the stones by the gates breathe. */
  yard(dt, g) { if (!this.stones.length) { for (const q of g.world.heights.gates) if (q.r.kind === 'dungeon') this.stones.push({ x: q.s.x + 5.6, z: q.s.z + 2.6, D: q.r }); } const P = g.me; for (const q of this.stones) if (hypot(q.x - P.x, q.z - P.z) < 24 && Math.random() < dt * 9) { const a = rand(TAU); g.fx.embers(q.x + cos(a) * .8, rand(.2, 2), q.z + sn(a) * .8, 1, LIGHT[q.D.id], { dir: a + 1.6, cone: .1, speed: .8, up: 1, g: -.2, life: 1.3, size: .035 }); } }
}
