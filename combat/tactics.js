// How a pack behaves: who stands where, whose turn it is, what happens when bodies meet at speed, and the hair's breadth that makes a dodge perfect.
import * as THREE from 'three/webgpu';
import { S } from '../engine/vfx.js';
import { rand, clamp, angDiff, TAU } from '../engine/util.js';
const GOLD = new THREE.Color(0xffc84a), JUST = .3;
export class Tactics {
  constructor(g, foes) { this.g = g; this.foes = foes; this.t = 0; this.turn = 0; }
  /** Places in the ring round the hero, dealt out a few times a second in the order they already stand, so nobody has to cross anybody. */
  deal(dt) {
    if ((this.t -= dt) > 0) return; this.t = .22; const P = this.g.player; for (const far of [false, true]) { const L = this.foes.list.filter(e => !e.dead && !e.boss && e.solid && !!e.K.far === far && (!e.roam || e.woke) && Math.hypot(e.x - P.x, e.z - P.z) < 16); const n = L.length; if (!n) continue; for (const e of L) e.ang = Math.atan2(e.z - P.z, e.x - P.x); L.sort((a, b) => a.ang - b.ang);
      const seats = far ? Math.max(n, 3) : Math.max(n, 5), gap = Math.min(TAU / seats, far ? 1.25 : 1.05); let cx = 0, cz = 0; L.forEach((e, i) => { const o = e.ang - i * gap; cx += Math.cos(o); cz += Math.sin(o); }); const a0 = Math.atan2(cz, cx); L.forEach((e, i) => { e.slot = a0 + i * gap; e.row = !far && i % 2 && n > 5 ? 1 : 0; e.packed = far && L.some(q => q !== e && Math.hypot(q.x - e.x, q.z - e.z) < 2.6); }); }
  }
  /** Which way to walk to take one's place: [x, z, how fast]. */
  steer(e, nx, nz, d, ready) {
    const K = e.K, far = K.far, R = (far ? K.range * .81 + (e.packed ? .9 : 0) : ready ? K.range * .74 : (K.keep || K.range * 1.3 + .5) + (e.row || 0) * 1.1) * (e.lost ? .6 : 1) + (e.back > 0 ? 1.2 : 0), ux = -nx, uz = -nz, da = angDiff(Math.atan2(uz, ux), e.slot ?? Math.atan2(uz, ux)), out = R - d, close = d < R + 3.5; let side = clamp(da * Math.min(d, R), -2.6, 2.6) * (close ? 1 : .3); if (ready && Math.abs(da) < .7) side *= .25; if (!ready && Math.abs(side) < .35 && Math.abs(out) < .5) side = e.side * .3; if (K.orbit && !ready && close) side = e.side * 1.7;
    const mx = ux * out - uz * side, mz = uz * out + ux * side, l = Math.hypot(mx, mz), run = far ? (d < 4.4 ? 1.2 : 1) : 1; return [mx / (l || 1), mz / (l || 1), l < .16 ? 0 : Math.min(run, l / .9) * (!ready && close && out > -1.2 && !K.orbit ? .62 : 1)];
  }
  /** One wind-up starts at a time; the next has to wait a beat, and whoever has waited longest goes first. */
  may(e) { const t = this.g.t; e.askT = t; if (t < this.turn) return false; for (const q of this.foes.list) if (q !== e && !q.dead && q.state === 'chase' && t - (q.askT ?? -9) < .1 && q.wait > e.wait + .35) return false; this.turn = t + rand(.15, .32); return true; }
  /** A body thrown into another hands on its speed, a little lost to flesh and ground each time. */
  knock(a, b) {
    if (a.boss || b.boss || a.st.freeze > 0 && b.st.freeze > 0) return; const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = dx / l, nz = dz / l, rel = (a.kx - b.kx) * nx + (a.kz - b.kz) * nz; if (rel < 2.2) return;
    const ma = a.st.freeze > 0 ? 9 : a.mass, mb = b.st.freeze > 0 ? 9 : b.mass, j = 1.18 * rel / (1 / ma + 1 / mb) * .86; a.kx -= nx * j / ma; a.kz -= nz * j / ma; b.kx += nx * j / mb; b.kz += nz * j / mb;
    if (rel > 4 && (b.bumpT || 0) < this.g.t) { b.bumpT = this.g.t + .25; const fx = this.g.fx, fy = Math.sin(b.yaw), fz = Math.cos(b.yaw), h = Math.min(1, rel / 12); b.sq = -.6 * h; b.sqv = 0; b.pitch = clamp((b.pitch || 0) + (nx * fy + nz * fz) * .4 * h, -.45, .45); b.roll = clamp((b.roll || 0) - (nx * fz - nz * fy) * .4 * h, -.45, .45); b.flash = Math.max(b.flash, .45); fx.puff((a.x + b.x) / 2, .1, (a.z + b.z) / 2, .3, 0x6b6472, 2, .2); if (rel > 6) this.foes.stagger(b, .28); }
  }
  /** Is a blow about to land right here? */
  threat(x, z) {
    if (this.foes.guard.threat(x, z, JUST) || this.foes.boss.threat(x, z, JUST)) return true;
    for (const e of this.foes.list) { if (e.dead || e.boss || !e.zone) continue; const A = e.A, left = e.state === 'wind' ? e.W - e.t : e.state !== 'strike' ? 9 : e.air ? (A.arc ? A.fly - e.t : 0) : e.t < .05 ? 0 : 9; if (left <= JUST && this.foes.inside(e, x, z, .5)) return true; }
    for (const p of this.g.spells.proj) if (p.foe && !p.dead) { const dx = x - p.x, dz = z - p.z, al = dx * p.dx + dz * p.dz; if (al > -.3 && al < p.sp * JUST && Math.abs(dx * p.dz - dz * p.dx) < .9) return true; } return false;
  }
  /** Called while a dash is under way, until it has been rewarded once. */
  dodge(P) {
    if (P.sly || !this.threat(P.x, P.z)) return; P.sly = true; const g = this.g, fx = g.fx, st = g.stats; g.stop(.03); g.sound.play('perfect'); g.flash(GOLD, .07); P.rig.ghost(GOLD, .7); P.flash = .5; g.addCharge(15); for (let i = 0; i < 4; i++) if (P.sig[i] > .05) P.sig[i] = Math.max(.02, P.sig[i] - .15 * 4.6 * st.sigCd); P.inv = Math.max(P.inv, .34);
    g.hud.callout(P.x, 2.6, P.z, 'PERFECT DODGE', '#ffd24a'); fx.sprite(S.STAR, P.x, 1.1, P.z, 1.7, .26, GOLD, { i: 1 }); fx.wave(P.x, P.z, 2.4, .36, GOLD, .7); fx.light(P.x, 1.2, P.z, 0xffc050, 26, .3); fx.embers(P.x, 1, P.z, 22, 0xffdc80, { speed: 6, up: 4, g: 5, life: .7, size: .028, i: 3 });
  }
}
