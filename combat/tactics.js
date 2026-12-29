// How a pack behaves: who stands where, whose turn it is, what happens when bodies meet at speed, and the hair's breadth that makes a dodge perfect.
import * as THREE from 'three/webgpu';
import { S } from '../engine/vfx.js';
import { rand, clamp, angDiff, TAU } from '../engine/util.js';
const GOLD = new THREE.Color(0xffc84a), JUST = .3, COS = Array.from({ length: 16 }, (_, i) => Math.cos(i / 16 * TAU)), SIN = Array.from({ length: 16 }, (_, i) => Math.sin(i / 16 * TAU));
export class Tactics {
  constructor(g, foes) { this.g = g; this.foes = foes; this.t = 0; this.turn = 0; }
  /** What somebody is for: the heavy hold the front, the far keep their distance and help, the rest worry the flanks. */
  role(e) { return e.K.heavy ? 'front' : e.K.far ? 'mage' : e.K.orbit || e.K.wild ? 'flank' : 'front2'; }
  /**
   * Places round the hero, dealt out a few times a second. The strong take the front and the two shoulders (65 degrees to either side), light folk fill in behind them,
   * and the quick ones run the outer ring behind the hero's back. The whole front leans so that whoever backs away from it backs towards fire or a wall.
   */
  deal(dt) {
    if ((this.t -= dt) > 0) return; this.t = .22; const C = this.g.coop?.mate ? this.g.coop : null; for (const P of C ? [this.g.me, C.mate] : [this.g.me]) {
      const all = this.foes.list.filter(e => !e.dead && !e.boss && !e.far && e.solid && (!C || e.prey === P) && (!e.roam || e.woke) && Math.hypot(e.x - P.x, e.z - P.z) < 18); if (!all.length) continue; for (const e of all) { e.ang = Math.atan2(e.z - P.z, e.x - P.x); e.job = this.role(e); }
      const mean = L => { let x = 0, z = 0; for (const e of L) { x += Math.cos(e.ang); z += Math.sin(e.ang); } return Math.atan2(z, x); }, F = all.filter(e => e.job === 'front' || e.job === 'front2').sort((a, b) => (a.job > b.job) - (a.job < b.job)), Q = all.filter(e => e.job === 'flank'), M = all.filter(e => e.job === 'mage');
      let a0 = mean(F.length ? F : all); { const h = this.trap(P); if (h !== null) a0 += clamp(angDiff(a0, h + Math.PI), -.45, .45); } this.front = a0;
      const seat = (L, spots, row) => { const S = spots.slice(0, L.length).sort((a, b) => a - b), by = L.slice().sort((a, b) => angDiff(a0, a.ang) - angDiff(a0, b.ang)); by.forEach((e, i) => { e.slot = a0 + S[i]; e.row = row; }); };
      seat(F.slice(0, 5), F.length > 3 ? [0, 1.13, -1.13, .57, -.57] : [0, 1.13, -1.13], 0); F.slice(5).forEach((e, i) => { e.slot = a0 + (i % 2 ? 1 : -1) * (.3 + .5 * (i >> 1)); e.row = 1; });
      seat(Q, [2.35, -2.35, 3.05, -1.75, 1.75, -2.8, 2.8], 0); { const gap = Math.min(TAU / Math.max(3, M.length), .95); seat(M, M.map((_, i) => (i - (M.length - 1) / 2) * gap), 0); } for (const e of M) e.packed = M.some(q => q !== e && Math.hypot(q.x - e.x, q.z - e.z) < 2.6);
    }
  }
  /** Where the hero should not go: the nearest burning patch, or else a wall close by. A direction, or null. */
  trap(P) {
    let best = 7, a = null; for (const q of this.foes.pools) { const d = Math.hypot(q.x - P.x, q.z - P.z); if (d < best && d > .3) { best = d; a = Math.atan2(q.z - P.z, q.x - P.x); } } if (a !== null) return a;
    let near = 5; for (let i = 0; i < 8; i++) { const b = i / 8 * TAU, d = this.g.world.reach(P.x, P.z, Math.cos(b), Math.sin(b), 5, .3, .5); if (d < near) { near = d; a = b; } } return a;
  }
  /** Is the hero busy with a spell just now? Then the quick ones see their chance. */
  casting(P) { return !P.dead && (P.windT > .12 || P.castLock > .3 && P.kind > 1); }
  /** Which way to walk to take one's place: [x, z, how fast]. */
  steer(e, nx, nz, d, ready) {
    const K = e.K, far = K.far, t = this.g.t, P = this.g.player, flank = e.job === 'flank'; if (flank && ready && e.cd > 0 && this.casting(P)) { const back = Math.cos(angDiff(Math.atan2(-nz, -nx), P.aimA ?? 0)); if (back < .35) { e.cd = 0; e.wait += .5; } } /* a spell half spoken, and nobody watching this side */
    if (!far && !ready && e.cd > .5 && t > (e.feint || 0)) { e.feint = t + rand(2.4, 4.6); e.fake = Math.random() < .55 ? .42 : 0; } if (e.fake > 0) e.fake -= .016; /* half a step in, as if, and out again */
    const R = (far ? clamp(K.range * .84, 7.6, 9.4) + (e.packed ? .9 : 0) : ready ? K.range * .74 : (K.keep || K.range * 1.3 + .5) + (e.row || 0) * 1.1 - (e.fake > 0 ? 1 : 0)) * (e.lost ? .6 : 1) + (e.back > 0 ? 1.2 : 0), ux = -nx, uz = -nz, da = angDiff(Math.atan2(uz, ux), e.slot ?? Math.atan2(uz, ux)), out = R - d, close = d < R + 3.5; let side = clamp(da * Math.min(d, R), -2.6, 2.6) * (close ? 1 : .3); if (ready && Math.abs(da) < .7) side *= .25; if (!ready && Math.abs(side) < .35 && Math.abs(out) < .5) side = e.side * .3; if (K.orbit && !ready && close) side = e.side * 1.7;
    const mx = ux * out - uz * side, mz = uz * out + ux * side, l = Math.hypot(mx, mz), run = far ? (d < 4.4 ? 1.25 : d < 7 ? 1.05 : 1) : 1; return [mx / (l || 1), mz / (l || 1), l < .16 ? 0 : Math.min(run, l / .9) * (!ready && close && out > -1.2 && !K.orbit ? .62 : 1)];
  }
  /**
   * Sixteen ways lie open to everybody. Each is worth as much as it leads where one wants to go, and less for every wall, comrade or burning patch on it;
   * the best is taken, leaning a little towards the last choice so nobody dithers. Ten times a second is enough; between looks the choice is kept.
   */
  way(e, mx, mz, dt) {
    const w = e.nav ||= { t: Math.random() * .1, a: Math.atan2(mz, mx), k: 1, x: mx, z: mz }; w.t -= dt; const turned = mx * w.gx + mz * w.gz; if (w.t > 0 && turned > .8) return [w.x, w.z, w.k];
    w.t = .1; w.gx = mx; w.gz = mz; const g = this.g, W = g.world, near = [], see = e.r + 1.7, L = this.foes.list; for (const q of L) if (q !== e && !q.dead && q.solid && Math.abs(q.x - e.x) < 3 && Math.abs(q.z - e.z) < 3) near.push(q); const B = this.foes.boss.e, H = this.foes.pools, fire = e.K.wild === 'autumn';
    let best = -9, ba = 0; for (let i = 0; i < 16; i++) { const c = COS[i], s = SIN[i], go = c * mx + s * mz; if (go < -.55) continue; let v = go + .14 * (c * w.x + s * w.z);
      const free = W.reach(e.x, e.z, c, s, see, e.r * .8, .3); if (free < see) v -= (1 - free / see) ** 1.5 * 2.2;
      for (const q of near) { const x = q.x - e.x, z = q.z - e.z, al = x * c + z * s, D = Math.hypot(x, z) || 1, room = e.r + q.r + .7; if (al > 0 && D < room + .8) { const off = Math.abs(x * s - z * c); if (off < room) v -= .75 * (1 - off / room) * (1 - Math.max(0, D - room) / .8) * (q.K?.heavy ? 1.4 : 1); } }
      if (!fire) for (const q of H) { const x = e.x + c * 1.3 - q.x, z = e.z + s * 1.3 - q.z; if (Math.hypot(x, z) < q.r + e.r + .2) v -= 1; } if (B && B !== e) { const x = B.x - e.x, z = B.z - e.z, al = x * c + z * s; if (al > 0 && al < 4 && Math.abs(x * s - z * c) < 1.6) v -= .8; }
      if (v > best) { best = v; ba = i; } }
    /* between two of the sixteen: the pull of what one wants bends the choice */
    const c = COS[ba], s = SIN[ba], dot = c * mx + s * mz; if (dot > .92 && best > .8) { w.x = mx; w.z = mz; } else { const k = dot > .7 && best > .4 ? .35 : 0, x = c + mx * k, z = s + mz * k, l = Math.hypot(x, z) || 1; w.x = x / l; w.z = z / l; } w.k = best < -.2 ? .35 : 1; return [w.x, w.z, w.k];
  }
  /** Whoever wants to walk and has not got a quarter of a pace in eight tenths of a second is given a point to the side, where the way is longest, and goes there first. */
  dog(e, mx, mz, want, dt) {
    const q = e.stuck ||= { x: e.x, z: e.z, t: 0, to: null, n: 0 }; if (q.to) { q.d -= dt; const x = q.to[0] - e.x, z = q.to[1] - e.z, l = Math.hypot(x, z); if (l > .35 && q.d > 0) return [x / l, z / l, 1]; q.to = null; q.x = e.x; q.z = e.z; q.t = 0; }
    if (want < .5) { q.t = 0; q.x = e.x; q.z = e.z; return null; } if ((q.t += dt) < .8) return null; const got = Math.hypot(e.x - q.x, e.z - q.z); q.x = e.x; q.z = e.z; q.t = 0; if (got >= .25) { q.n = 0; return null; }
    let best = 0, a = 0; const far = 2.2 + Math.min(3, q.n++) * .9; for (let i = 0; i < 16; i++) { const go = COS[i] * mx + SIN[i] * mz; if (go > .75 && q.n < 3) continue; const r = this.g.world.reach(e.x, e.z, COS[i], SIN[i], far, e.r * .9, .3) * (1.1 - Math.abs(go) * .5 + rand(.12)); if (r > best) { best = r; a = i; } }
    const r = Math.max(.6, Math.min(far, best) - e.r); q.to = [e.x + COS[a] * r, e.z + SIN[a] * r]; q.d = r / Math.max(1, e.sp) + .5; this.saved = (this.saved || 0) + 1; if (q.n > 5) { q.n = 0; this.g.world.resolve(e, e.r); } return [COS[a], SIN[a], 1];
  }
  /** How many of a kind are striking at this hero now. Counted afresh from what they do, so a turn can never be lost with whoever held it. */
  held(far, P, not) { let n = 0; const C = this.g.coop?.mate; for (const q of this.foes.list) if (q !== not && !q.dead && !q.boss && (q.state === 'wind' || q.state === 'strike' && q.t < q.A?.rec * .6) && q.act !== 'ward' && !!q.K.far === !!far && (!C || q.prey === P)) n++; return n; }
  /** Two may strike and two may shoot at a time (a third of each only late in the vigil); one wind-up starts at a time, and whoever has waited longest goes first. */
  free(e) { return e.captain || this.held(e.K.far, this.g.player, e) < 2 + (this.g.wave > 9 && !this.g.rest ? 1 : 0); }
  may(e) { const t = this.g.t; e.askT = t; if (t < this.turn) return false; const ward = e.K.trick === 'ward' && e.trickT <= 0; if (!ward && !this.free(e)) return false; for (const q of this.foes.list) if (q !== e && !q.dead && q.state === 'chase' && !!q.K?.far === !!e.K.far && t - (q.askT ?? -9) < .1 && q.wait > e.wait + .35) return false; this.turn = t + rand(.15, .32); return true; }
  /** A body thrown into another hands on its speed, a little lost to flesh and ground each time. */
  knock(a, b) {
    if (a.boss || b.boss || b.far || a.st.freeze > 0 && b.st.freeze > 0) return; const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = dx / l, nz = dz / l, rel = (a.kx - b.kx) * nx + (a.kz - b.kz) * nz; if (rel < 2.2) return;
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
    if (P.sly || !this.threat(P.x, P.z)) return; P.sly = true; const g = this.g, fx = g.fx, st = g.stats; g.stop(.03); g.sound.play('perfect'); g.flash(GOLD, .07); P.rig.ghost(GOLD, .7); P.flash = .5; g.addCharge(15); for (let i = 0; i < 6; i++) if (P.sig[i] > .05) P.sig[i] = Math.max(.02, P.sig[i] - .15 * 4.6 * st.sigCd); P.inv = Math.max(P.inv, .34);
    g.hud.callout(P.x, 2.6, P.z, 'PERFECT DODGE', '#ffd24a'); fx.sprite(S.STAR, P.x, 1.1, P.z, 1.7, .26, GOLD, { i: 1 }); fx.wave(P.x, P.z, 2.4, .36, GOLD, .7); fx.light(P.x, 1.2, P.z, 0xffc050, 26, .3); fx.embers(P.x, 1, P.z, 22, 0xffdc80, { speed: 6, up: 4, g: 5, life: .7, size: .028, i: 3 });
  }
}
