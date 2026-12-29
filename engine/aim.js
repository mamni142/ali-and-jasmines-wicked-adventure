// Where the pointer rests in the world: on the floor or stair under it, gently drawn to a foe or a pot, with the marks that show it.
import * as THREE from 'three/webgpu';
import { G } from './shaders.js';
import { clamp, damp } from './util.js';
import { walk } from '../world/worldMap.js';

const FAR = 26, PULL = .9, ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), at = { x: 0, y: 0, z: 0 }, here = { x: 0, z: 0, fy: 0 };
const ok = Number.isFinite, ease = t => t * t * (3 - 2 * t);
export class Aim {
  constructor(g) { this.g = g; this.x = this.z = this.y = 0; this.k = 0; this.lock = null; this.show = 0; this.hold = 0; this.items = null; this.last = { x: 0, z: 1, y: 0 }; }
  /** Height of the walkable ground at a spot, seen from the storey the hero is on. */
  floor(x, z) { const P = this.g.player; here.x = x; here.z = z; here.fy = P.fy || 0; const y = this.g.world.floor(x, z, here); return ok(y) ? y : 0; }
  /** The spot under the pointer: the ray meets the hero's own floor first and is then settled on whatever step or landing is really there. */
  cast(mx, my, cam) {
    const P = this.g.player, base = this.floor(P.x, P.z); ndc.set(clamp(mx / (innerWidth || 1) * 2 - 1, -1, 1), clamp(1 - my / (innerHeight || 1) * 2, -1, 1)); ray.setFromCamera(ndc, cam); const o = ray.ray.origin, d = ray.ray.direction;
    let y = base; for (let i = 0; i < 5; i++) {
      let t = d.y < -1e-3 ? (y - o.y) / d.y : 1e4; if (!(t > 0)) t = 1e4; t = Math.min(t, 1e4); at.x = o.x + d.x * t; at.z = o.z + d.z * t; let dx = at.x - P.x, dz = at.z - P.z; const l = Math.hypot(dx, dz); if (l > FAR) { at.x = P.x + dx / l * FAR; at.z = P.z + dz / l * FAR; } // the sky and the far hills are simply "that way"
      const h = this.floor(at.x, at.z); if (Math.abs(h - base) > (P.z < -209 ? 7 : 2.2) || Math.abs(h - y) < .015) break; y += (h - y) * (i < 3 ? 1 : .5);
    }
    /* pointed out over nothing: the hand aims at the hero's own height, and no mark is laid on the depths */ this.void = P.x > 600 && walk(at.x, at.z) > .3; if (this.void) { y = base; const t = d.y < -1e-3 ? (y - o.y) / d.y : 1e4, X = o.x + d.x * t, Z = o.z + d.z * t, dx = X - P.x, dz = Z - P.z, l = Math.hypot(dx, dz) || 1, k = Math.min(1, FAR / l); at.x = P.x + dx * k; at.z = P.z + dz * k; }
    if (ok(at.x) && ok(at.z) && ok(y)) { this.last.x = at.x; this.last.z = at.z; this.last.y = y; } return this.last;
  }
  /** How far the pointer is from a thing: from its foot, or from its middle as the eye sees it. */
  gap(x, z, y, h) { const o = ray.ray.origin, d = ray.ray.direction, q = Y => { const t = d.y < -1e-3 ? (Y - o.y) / d.y : 0; return Math.hypot(o.x + d.x * t - x, o.z + d.z * t - z); }; return Math.min(q(y), q(y + h * .5)); }
  /** The nearest thing worth hitting within reach of the pointer. Whoever is held already is let go a little later than it was caught, so the mark never flickers. */
  seek() {
    const g = this.g, P = g.player, L = this.last; let b = null, best = 1; const old = this.lock?.ref;
    const weigh = (ref, x, z, r, h, foe, y) => { const R = (PULL + r * .55) * (ref === old ? 1.35 : 1) * (foe ? 1 : .8), q = this.gap(x, z, y, h) / R + (foe ? 0 : .12); if (q < best) { best = q; b = { ref, x, z, y, r, foe, q }; } };
    for (const e of g.enemies.list) if (!e.dead && !e.gone && e.solid && g.world.even(e, P, 1.7) && Math.abs(e.x - L.x) < 8 && Math.abs(e.z - L.z) < 8) weigh(e, e.x, e.z, e.r, e.h || 1, true, e.boss ? this.floor(e.x, e.z) : e.stand || 0);
    if (!b) for (const u of g.world.urns) if (u.alive && Math.abs(u.x - L.x) < 3 && Math.abs(u.z - L.z) < 4 && (u.x - P.x) ** 2 + (u.z - P.z) ** 2 < 400) { const y = this.floor(u.x, u.z); weigh(u, u.x, u.z, .36, u.h || .6, false, y); }
    return b;
  }
  /** One step. Writes g.aim: x, z, y, and `lock`, the foe or pot that is held. */
  update(dt, mx, my, cam) {
    const g = this.g, P = g.player, A = g.aim; let raw, want = 0;
    if (g.mouseAim) { raw = this.cast(mx, my, cam); const b = this.seek(); if (b) { want = 1 - ease(clamp((b.q - .4) / .6)); this.lock = b; } }
    else { const n = g.spells.nearest(P.x, P.z, 11), a = P.moveA ?? -Math.PI / 2; raw = this.last; raw.x = n ? n.x : P.x + Math.cos(a) * 6; raw.z = n ? n.z : P.z + Math.sin(a) * 6; raw.y = n ? n.stand || 0 : this.floor(raw.x, raw.z); if (n) { this.lock = { ref: n, x: n.x, z: n.z, y: raw.y, r: n.r, foe: true, q: 0 }; want = 1; } }
    const L = this.lock, e = L?.ref; if (L && (L.foe ? e.dead || e.gone || !e.solid : !e.alive)) { this.lock = null; this.k = 0; want = 0; } // the fallen are let go at once
    this.k = damp(this.k, want, want > this.k ? 26 : 16, dt); if (this.k < .02 && !want) this.lock = null;
    if (this.lock) { const q = this.lock; q.x = e.x; q.z = e.z; }
    const k = this.lock ? this.k : 0, x = raw.x + ((this.lock?.x ?? raw.x) - raw.x) * k, z = raw.z + ((this.lock?.z ?? raw.z) - raw.z) * k, y = raw.y + ((this.lock?.y ?? raw.y) - raw.y) * k;
    if (ok(x) && ok(z) && ok(y)) { A.x = x; A.z = z; A.y = y; } else { A.x = P.x; A.z = P.z + 2; A.y = 0; this.k = 0; this.lock = null; } A.lock = k > .35 ? this.lock.ref : null;
  }
  /** The marks on the ground are made once and only moved afterwards. */
  marks() { const fx = this.g.fx, mk = (t, r, o) => fx.decal(t, 0, 0, r, 1e9, 0xffffff, { a: 0, seed: .37, ...o }); return this.items = { ring: mk(G.AIM, .85, { y: .05 }), diamond: mk(G.DIAMOND, 1, { y: .055 }), line: [0, 1, 2, 3].map(() => mk(G.DOTS, 1, { y: .045 })) }; }
  get all() { const I = this.items || this.marks(); return [I.ring, I.diamond, ...I.line]; }
  draw(dt, holding) {
    const g = this.g, P = g.player, A = g.aim, I = this.items || this.marks(), on = g.state === 'play' && !P.dead ? 1 : 0, c = P.ec || P.elem.c, busy = P.atk < 1 || P.windT > 0;
    this.show = damp(this.show, on, 16, dt); this.hold = damp(this.hold, on && holding ? 1 : 0, holding ? 18 : 9, dt); this.beat = damp(this.beat || 0, busy ? 1 : 0, busy ? 30 : 7, dt);
    const set = (d, x, z, a) => { d.x = x; d.z = z; d.a = a; d.t = 0; d.c[0] = c.r; d.c[1] = c.g; d.c[2] = c.b; };
    this.seen = damp(this.seen ?? 1, this.void && !A.lock ? 0 : 1, this.void ? 40 : 16, dt); set(I.ring, A.x, A.z, this.show * (this.seen < .05 ? 0 : this.seen)); I.ring.y = A.y + .05; if (A.lock !== this.held) { this.held = A.lock; if (A.lock) this.pulse = 1; } this.pulse = damp(this.pulse || 0, 0, 6, dt); I.ring.p = Math.max(this.beat, A.lock ? this.k : 0); I.ring.seed = Math.max(this.beat, this.pulse); // drawn together by a cast or a hold, bright for a moment at the start of either
    const L = this.lock, k = L ? this.k * this.show : 0; set(I.diamond, L?.x ?? A.x, L?.z ?? A.z, k); I.diamond.y = (L?.y ?? A.y) + .055; I.diamond.p = k; I.diamond.sx = I.diamond.sz = ((L?.r ?? .4) * 1.25 + .5) * (1.35 - .35 * k);
    // from the boots to the mark, step by step where the floor climbs
    const dx = A.x - P.x, dz = A.z - P.z, len = Math.hypot(dx, dz), a0 = .5, a1 = Math.max(a0, len - .72), y0 = this.floor(P.x, P.z), flat = Math.abs(A.y - y0) < .04, n = flat ? 1 : I.line.length;
    I.line.forEach((d, i) => { if (i >= n || a1 - a0 < .3 || this.hold < .01) { d.a = 0; return; } const u0 = a0 + (a1 - a0) * i / n, u1 = a0 + (a1 - a0) * (i + 1) / n, m = (u0 + u1) / 2 / len, x = P.x + dx * m, z = P.z + dz * m; set(d, x, z, this.hold * .85 * this.show * this.seen); d.rot = Math.atan2(dz, dx); d.sx = (u1 - u0) / 2; d.sz = .085; d.p = u0; d.y = (flat ? A.y : this.floor(x, z)) + .045; });
  }
}

/** The pointer itself: one small cut stone in the colour of the element carried, and a hairline that shows when the great spell is ready again. It moves with the hand, not with the frame; the mark on the ground is drawn by the shader. */
export class Cursor {
  constructor(g) {
    this.g = g; const el = this.el = document.createElement('div'); el.id = 'cursor'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<svg viewBox="-24 -24 48 48" width="48" height="48"><defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".45" stop-color="#e9b44c"/><stop offset="1" stop-color="#8a5418"/></linearGradient></defs><circle class="cd0" r="16.500"/><circle class="cd" r="16.500" pathLength="100" transform="rotate(-90)"/><g class="gem"><path class="f" d="M0-4 3 0 0 4-3 0Z"/><path class="s" d="M0-4 0 0-3 0Z"/><path class="t" d="M0 4 0 0 3 0Z"/></g></svg>`;
    document.body.append(el); this.cd = el.querySelector('.cd'); this.gem = el.querySelector('.gem'); this.k = 0; this.was = {};
  }
  move(x, y) { this.el.style.transform = `translate3d(${x - 24}px,${y - 24}px,0)`; }
  put(k, v, f) { if (this.was[k] !== v) { this.was[k] = v; f(v); } }
  update(dt) {
    const g = this.g, P = g.player, busy = P.atk < 1 || P.windT > 0, full = Math.max(.01, P.elem.sigCd * (g.stats.sigCd || 1)), cd = clamp(P.sig[P.el] / full); this.k = damp(this.k, busy ? 1 : 0, busy ? 34 : 9, dt);
    this.put('on', g.state === 'play' && g.mouseAim, v => this.el.classList.toggle('off', !v)); this.put('c', P.elem.css, v => this.el.style.setProperty('--el', v));
    this.put('cd', Math.round(cd * 100), v => { this.cd.style.strokeDashoffset = v; this.el.classList.toggle('wait', v > 0); });
    this.put('k', Math.round(this.k * 40), () => { this.gem.setAttribute('transform', `scale(${(1 + .42 * this.k).toFixed(3)})`); });
  }
}
