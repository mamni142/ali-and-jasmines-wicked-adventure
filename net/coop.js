// Two heroes in one wood. Each computer moves its own hero at once and looks after the foes it woke; the thread carries the rest across, so nobody ever waits for anybody.
import { CLASSES } from '../combat/classes.js';
import { setKin } from '../combat/loot.js';
import { DUO } from '../combat/math.js';
import { Link, now, codeOf } from './link.js';
import { Buddy, FL } from './buddy.js';
import { Signs, SIGN } from './signs.js';
import { CoopUI } from '../ui/coopPanel.js';
import { ELEMENTS } from '../combat/spells.js';
import { ACTS } from '../combat/enemies.js';
import { REACT, THERMAL } from '../combat/reactions.js';
import { gift } from '../combat/loot.js';
import { G, S } from '../engine/vfx.js';
import { HALLS } from '../combat/halls.js';
import { RING } from '../world/arenas.js';
import { WELLS } from '../world/wells.js';
import { soulOf } from './soul.js';
import { clamp, damp, rand, TAU } from '../engine/util.js';

const MORE = DUO.life, NEAR = 16, BOSS = 5000, SEEN = 44, UNSEEN = 54, STAY = 60, GOLD = 0xffcb62, NAMES = ['Ali', 'Jasmine', 'Warrior', 'Paladin'], REACTS = [...Object.values(REACT), THERMAL], IDX = Object.fromEntries(ELEMENTS.map((e, i) => [e.id, i]));
const num = (v, lo, hi, d = 0) => { v = +v; return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; }, MAP = 4600;
export class Coop {
  constructor(g) {
    this.g = g; g.door = door; this.on = false; this.buddy = null; this.taken = -1; this.F = new Map(); this.out = new Float32Array(16); this.pack5 = new Float32Array(5 + 64 * 8); this.hits = []; this.news = []; this.hq = 0; this.ack = 0; this.gifts = new Map(); this.gid = 0; this.lensO = { x: 0, z: 0, out: 0 }; this.k = 0; this.tS = this.tF = this.tU = 0; this.fight = this.offer = this.down = null; this.left = 0; this.tpT = 0; this.pingT = [];
    this.link = new Link({ view: (p, t) => this.ui.view(p, t), hello: () => this.hello(), open: m => this.open(m), msg: m => g.safe.run('thread', () => this.msg(m)), bin: f => g.safe.run('thread', () => this.bin(f)), gone: w => this.gone(w) }); this.ui = new CoopUI(this);
    document.addEventListener('visibilitychange', () => { if (this.on && !this.link.cfg.nohide) this.hide(document.hidden); });
    let c = ''; try { c = codeOf(new URLSearchParams(location.search).get('room')); } catch { } this.invited = c;
  }
  /* ---------- small questions others ask ---------- */
  get mate() { return this.on && this.buddy?.here ? this.buddy : null; }
  get name() { return this.nick || NAMES[this.buddy?.hero || 0]; }
  get url() { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('room', this.link.code); return u.href; }
  /** Whom a foe is after: the nearer of the two who can be fought, and it does not change its mind over a step. */
  prey(e) {
    const g = this.g, P = g.me, B = this.mate; if (!B) return P; const a = !P.dead && g.state === 'play', b = !B.dead && !B.away; if (a !== b) return e.prey = b ? B : P; if (!a) return P; const w = q => Math.hypot(q.x - e.x, q.z - e.z) + (Math.abs((q.fy || 0) - (e.fy || 0)) > 1.6 ? 14 : 0) - (e.prey === q ? 2.2 : 0); return e.prey = w(B) < w(P) ? B : P;
  }
  send(o) { return this.on && this.link.send(o); }
  /** What this hero does, stamped with the moment, so it is seen over there exactly where it happened. */
  act(o) { if (this.on) { o.at = now(); this.link.send(o); } }

  /* ---------- coming and going ---------- */
  build() { if (this.buddy) return; const g = this.g; this.buddy = new Buddy(g); this.signs = new Signs(g); for (const h of this.buddy.heroes) { h.rig.pose.reset(); h.rig.u.pos.value.set(0, -70, 0); h.rig.update(0); } this.warm = 3; for (const m of [...this.buddy.meshes, ...this.signs.meshes]) m.visible = true; }
  host() { this.g.sound.start(); this.ui.view('busy', 'Lighting a beacon'); setTimeout(() => { this.build(); this.link.host(); }, 40); }
  join(code) { this.g.sound.start(); if (!codeOf(code)) return this.link.set('off', 'A room code is five letters and numbers.'); this.ui.view('busy', 'Looking for the room'); setTimeout(() => { this.build(); this.link.join5(code); }, 40); }
  leave() { this.link.leave(); }
  hello() { const g = this.g, s = g.stats; return { soul: g.social?.soul.who || '', hero: g.me.hero, cls: g.talents.c, in: g.state !== 'title', look: g.gear.look, st: { speed: s.speed, sigR: s.sigR, cast: s.cast, home: s.home, pull: s.pull, chain: s.chain } }; }
  /** One school each. The host keeps theirs; a guest who chose the same takes the next free one. */
  school(c) { const g = this.g; if (!Number.isInteger(c) || c < 0 || c > 5) return; this.taken = c; if (this.buddy) this.buddy.el = c; if (c === g.talents.c) { if (this.link.role === 'guest') { this.taken = c; g.pickClass(c > 3 ? 9 - c : (c + 1) % 4); g.hud.toast(`Your friend is the ${CLASSES[c].name}. You are now the ${CLASSES[g.talents.c].name}`); } else this.chose(); } g.show?.schools.lock(c); }
  /** A gate was woken, or taken: one step carries both. */
  route(k, id) { if (this.on) this.send({ t: 'rg', k, id }); }
  chose() { if (this.on) { this.send({ t: 'cl', c: this.g.talents.c }); this.look(); } }
  open(m) {
    const g = this.g; g.ally?.leave(); this.build(); const again = this.on; this.on = true; this.nid = this.link.role === 'host' ? 2 : 1; this.hits.length = this.news.length = 0; this.hq = this.ack = 0; this.F.clear(); this.fight = this.offer = this.down = null; this.wait = null; for (const e of g.enemies.list) { e.nid = 0; e.shared = e.far = false; e.by = null; }
    const h = clamp(m.hero | 0, 0, 3); if (this.link.role === 'guest' && h < 2 && h === g.me.hero) { g.state === 'title' ? g.pickHero(1 - h) : g.me.setHero(1 - h); g.gear.apply(); } this.buddy.clear(); this.buddy.setHero(h > 1 || this.link.role === 'guest' || h !== g.me.hero ? h : 1 - g.me.hero); this.dress(m); setKin(true); this.school(m.cls);
    this.nick = ''; { const w = soulOf(m.soul); if (w) { this.nick = w.split('#')[0]; g.social?.soul.met(w); } } this.pal = this.name; g.sound.play('relic'); g.hud.toast(`${this.pal} is here`); this.ui.refresh(); this.ownFight(); this.hail = 1; g.lots?.met(); g.bank?.share(); g.saga?.meet(); // which companies are already up
    if (m.in && g.state === 'title') this.follow(); else if (m.in && !again && this.link.role === 'guest') this.hop = true; if (g.state === 'pause') this.g.sound.suspend(false);
  }
  /** The friend is already out there: go in, and step out beside them. */
  follow() { this.hop = true; this.g.show.wake?.(); this.g.start(); }
  dress(m) { this.buddy.dress(m.look, m.st); }
  /** Out of the title and into the wood. */
  entered() { this.still = false; if (!this.g.quitting) this.send({ t: 'in' }); }
  /** A totem stands at the same place in both worlds, and what either does to it counts in both. */
  pylon(q, i) { if (this.on && this.fight?.both) { q.nid = BOSS + 1 + i; this.F.set(q.nid, q); } }
  go() { if (this.offer && this.g.state === 'play') this.g.sound.play('gatherfoe'); this.portal(); }
  /** Clothes or talents changed; sent once the hands are still. */
  look() { this.lookT = .4; }
  gone(why) {
    const g = this.g; if (!this.on) return; g.lots?.part(); g.bank?.part(); g.saga?.part(); this.on = false; this.taken = -1; setKin(false); g.show?.schools.lock(-1); this.adopt(); for (const e of g.enemies.list) { if (e.duo && !e.dead) { e.duo = false; e.max /= MORE; e.hp = Math.max(1, e.hp / MORE); } e.nid = 0; e.shared = false; e.prey = null; if (e.by) e.by = null; } this.F.clear(); for (const p of g.roam.packs) p.held = false; if (this.fight && !this.fight.lead) g.waves.far = false; this.fight = this.offer = null; this.hits.length = this.news.length = 0;
    for (const it of this.gifts.values()) this.back(it); this.gifts.clear(); const fell = this.down; this.down = null; this.hop = false; this.buddy.clear(); this.signs.clear(); this.k = 0; this.lensO.x = this.lensO.z = this.lensO.out = 0; if (g.me.dead && fell) this.expire(); g.hud.toast(`${this.pal || 'Your friend'} has left. The road goes on`); g.sound.play('gatherfoe'); if (g.state === 'pause') g.sound.suspend(true); this.ui.refresh();
  }
  /** A tab nobody looks at stands still: the friend looks after everything until it is looked at again. */
  hide(v) {
    if (v) { this.send({ t: 'hid', v: 1 }); this.slept = true; return; } if (!this.slept) return; this.slept = false; const g = this.g; for (const e of g.enemies.list) if (e.shared && !e.far && !e.boss) { g.enemies.strip(e); e.gone = e.dead = true; e.solid = false; e.nid = 0; }
    if (this.fight) { this.fight.lead = false; this.fight.both = true; if (this.fight.k === 'n') { g.waves.far = true; g.waves.queue.length = 0; } const b = this.boss; if (b) b.far = true; } this.F.clear(); this.send({ t: 'hid', v: 0 }); this.send({ t: 'fj' });
  }
  /** Foes the friend was looking after are looked after here from now on. */
  adopt() { for (const e of this.g.enemies.list) if (e.far) { e.far = false; e.shared = false; e.pend = null; e.cd = Math.max(e.cd || 0, .6); if (!e.boss) { this.F.delete(e.nid); e.nid = 0; } } if (this.fight && !this.fight.lead) { this.fight.lead = true; this.g.waves.far = false; } }

  /* ---------- the thread speaks ---------- */
  bin(f) {
    if (!this.on) return; if (f[0] === 1 && f.length >= 16) return this.buddy.track.push(f); if (f[0] !== 2 || f.length < 5) return; if (!(f[1] > (this.lastF || 0)) && f[1] > (this.lastF || 0) - 5000) return; this.lastF = f[1]; const ack = f[2], n = Math.min(64, f[4] | 0), t = now(); this.left = num(f[3], 0, 99); let lost = 0;
    for (let i = 0, o = 5; i < n && o + 8 <= f.length; i++, o += 8) { const e = this.F.get(f[o]); if (!e) { lost++; continue; } if (!e.far || e.dead || !Number.isFinite(f[o + 1] + f[o + 2] + f[o + 3])) continue; e.sx = f[o + 1]; e.sz = f[o + 2]; e.svx = num(f[o + 4], -40, 40); e.svz = num(f[o + 5], -40, 40); e.swy = num(f[o + 6], -99, 99); e.sT = t; let hp = f[o + 3]; if (e.pend?.length) { let k = 0; for (const p of e.pend) if (p.q > ack) { e.pend[k++] = p; hp -= p.d; } e.pend.length = k; } e.hp = Math.max(1, hp); if (e.boss) e.poise = num(f[o + 7], 1, 999, 1); else e.fy = num(f[o + 7], 0, 9); }
    if (lost && !(this.fight && !this.fight.both)) { if ((this.lostN = (this.lostN || 0) + 1) > 12) { this.lostN = -30; this.send({ t: 'rs' }); } } else this.lostN = Math.min(0, this.lostN || 0);
  }
  msg(m) {
    if (!this.on) return; const g = this.g, E = g.enemies, B = this.buddy, F = this.F, e = m.n === undefined ? null : F.get(m.n); switch (m.t) {
      case 'c': case 'd': case 'a': case 'u': case 'tp': case 'ta': m.at = num(m.at, 0, 1e12); m.a = +m.a; m.el = m.el === undefined ? undefined : num(m.el, 0, 5) | 0; return B.hear(m);
      case 'fi': { const f = typeof m.id === 'string' && g.world.fires.byId.get(m.id); if (f) { if (m.on && f.way) g.world.fires.find(g, f, true); g.world.fires.set(g, f, !!m.on, true); } return; }
      case 'in': this.ui.refresh(); if (g.state === 'title') this.follow(); return;
      case 'rg': { const R = g.world.route, id = typeof m.id === 'string' && R.ways[m.id] ? m.id : null; if (!id) return; if (m.k === 'on') return R.wake(g, id, true); if (m.k === 'go') { if (R.go(g, id, true)) g.hud.toast(`${this.name} opens the rune gate`); } return; }
      case 'lk': return this.dress(m);
      case 'sm': return g.world.instance.called(num(m.x, -MAP, MAP), num(m.z, -MAP, MAP));
      case 'dw': { const h = HALLS[num(m.i, 0, HALLS.length - 1) | 0]; if (h?.key && !g.enemies.guard.won[HALLS.indexOf(h)]) g.world.instance.fell(h, true); return; }
      case 'pm': return g.social?.heard(m);
      case 'qs': case 'qh': return g.saga.hear(m);
      case 'ss': case 'sp': case 'st': case 'sk': case 'sg': return g.bank.hear(m);
      case 'lr': case 'lf': case 'lo': case 'lc': case 'lw': return g.lots.hear(m);
      case 'cl': return this.school(m.c);
      case 'n': if (this.fight && !this.fight.both) return; if (Array.isArray(m.L)) for (const q of m.L.slice(0, 64)) this.born(q); return;
      case 'x': if (Array.isArray(m.L)) for (const n of m.L) { const q = F.get(n); if (q?.far) { E.strip(q); q.dead = q.gone = true; q.solid = false; F.delete(n); } } return;
      case 'h': if (Array.isArray(m.L)) for (const h of m.L.slice(0, 200)) this.struckBy(h); return;
      case 'b': if (e?.far && !e.dead && !e.boss && ACTS[m.a] && e.K && (e.K.act === m.a || e.K.trick === m.a || e.K.feat === m.a) && !(e.st.freeze > 0)) { const x = num(m.x, -MAP, MAP), z = num(m.z, -MAP, MAP), a = num(m.r, -9, 9); if (e.state === 'spawn') { e.pres = 1; e.lift = 0; e.solid = true; } E.interrupt(e); e.x = x; e.z = z; E.begin(e, m.a, Math.cos(a), Math.sin(a), num(m.d, 0, 30, 3), { x: num(m.qx, -MAP, MAP), z: num(m.qz, -MAP, MAP) }); } return;
      case 's': if (e?.far && !e.dead) { if (e.boss) (e.brain || E.boss).stagger(); else if (e.state !== 'spawn') { E.stagger(e, num(m.d, .1, 4, .5)); e.stg = 0; } } return;
      case 'k': if (e && !e.dead) { if (e.boss) e.hp = 0; E.kill(e, ELEMENTS[num(m.el, 0, 5) | 0].id, { far: 1, big: true, gib: !!m.g, a: num(m.a, -7, 7) }); F.delete(m.n); } return;
      case 'rs': for (const q of E.list) if (q.shared && !q.far && !q.boss) { q.shared = false; F.delete(q.nid); } if (this.fight?.lead && this.fight.both) this.bossState(); return;
      case 'f': return this.asked(m);
      case 'fj': for (const q of E.list) if (!q.far && !q.boss) { q.shared = false; F.delete(q.nid); } if (this.fight?.lead) { this.fight.both = true; this.bossState(); } return;
      case 'bs': return this.meet(m);
      case 'bb': { const b = this.boss; if (!b?.far || b.dead) return; const x = num(m.x, -MAP, MAP), z = num(m.z, -MAP, MAP), Q = b.brain || E.boss; if (m.k === 'b' && Q.knows(m.a)) { if (Math.hypot(b.x - x, b.z - z) < 9) { b.x = x; b.z = z; } if (b.state === 'spawn' || b.state === 'shift') { b.solid = true; b.pres = 1; } Q.begin(m.a, num(m.r, -9, 9)); } if (m.k === 'p' && b.brain) { const p = num(m.p, 2, 3) | 0; if (b.phase < p) Q.shift(p); } if (m.k === 'j' && b.brain) Q.blink([x, z]); return; }
      case 'fd': this.offer = null; if (this.fight && !this.fight.lead) { const k = this.fight.k; this.fight = null; g.waves.far = false; if (k === 'n' && !g.rest) g.cleared(); else if (k === 'g' && E.guard.e && !E.guard.e.dead) E.guard.hide(); } return;
      case 'lv': this.offer = null; if (g.me.dead && !this.down) { this.fight = null; return; } this.adopt(); if (this.fight) { this.fight.both = false; this.ownFight(); } return;
      case 'hid': if (m.v) { this.adopt(); this.away = true; } else this.away = false; return;
      case 'pk': { const p = g.roam.packs[m.i | 0]; if (!p) return; if (m.u) { if (p.live && this.link.role === 'guest') { for (const q of p.live) if (!q.dead && !q.gone) { E.strip(q); q.dead = q.gone = true; q.solid = false; } p.live = null; p.held = true; } else if (!p.live) p.held = true; } else { p.held = false; if (!p.live && m.c) { p.cool = num(m.c, 0, 200); if (p.deep && p.cool > 100) p.done = true; p.v = (p.v || 0) + 1; } if (m.w && p.hold && !p.hold.won) g.world.houses.fell(p.hold, g); } return; }
      case 'pg': { const k = num(m.k, 0, 2) | 0; this.signs.put(k, num(m.x, -MAP, MAP), num(m.y, 0, 8), num(m.z, -MAP, MAP), e && !e.dead ? e : null, false); return; }
      case 'gf': { const it = gift(m.it); if (it) this.take(it); this.send({ t: 'gk', id: m.id, ok: !!it }); return; }
      case 'gk': { const it = this.gifts.get(m.id); this.gifts.delete(m.id); if (it && !m.ok) this.back(it); return; }
    }
  }

  /* ---------- foes ---------- */
  get boss() { const E = this.g.enemies; return E.guard.e || E.boss.e; }
  born(q) {
    const g = this.g, E = g.enemies, n = num(q?.n, 1, 1e6) | 0; if (!E.kinds.has(q.k) || n === BOSS) return; const old = this.F.get(n); if (old && !old.dead && !old.gone) { if (!old.far) return; E.strip(old); old.dead = old.gone = true; old.solid = false; } if (E.list.length > 90) return;
    const x = num(q.x, -MAP, MAP), z = num(q.z, -MAP, MAP), e = E.spawn(q.k, x, z, 0, { far: true, nid: n, elite: !!q.e, fy: num(q.f, -60, 90), sleep: true }); e.max = num(q.m, 1, 1e6, 10); e.hp = num(q.h, 1, e.max, e.max); e.dmg = num(q.d, 0, 400, 5); e.size = num(q.s, .3, 4, e.size); e.r = num(q.r, .1, 3, e.r); if (q.c) e.captain = true; e.x = e.sx = x; e.z = e.sz = z; e.svx = e.svz = 0; e.sT = now(); e.pend = []; e.shared = true; this.F.set(n, e); if (Array.isArray(q.st)) this.marks(e, q.st);
  }
  /** Which of the foes here the friend can see, and where they are, fifteen times a second. */
  share() {
    const g = this.g, B = this.mate, L = g.enemies.list, f = this.pack5; let n = 0, gone = null; const near = B && !this.away; for (const e of L) {
      if (e.far || e.prop || e.dead || e.gone) continue; if (e.boss) { if (!this.fight?.both || !this.fight.lead) continue; } else {
        const d = B ? Math.hypot(e.x - B.x, e.z - B.z) : 1e9; if (!e.roam && !this.fight && g.rest && !g.duel && Math.hypot(e.x - g.me.x, e.z - g.me.z) > 46) { g.enemies.strip(e); e.dead = e.gone = true; e.solid = false; if (e.nid) { (gone ||= []).push(e.nid); this.F.delete(e.nid); } continue; } if (!e.shared) { if (!near || d > SEEN || n > 62) continue; e.nid = this.nid += 2; e.shared = true; this.F.set(e.nid, e); this.grow(e); this.news.push({ n: e.nid, k: e.kind, x: r2(e.x), z: r2(e.z), f: r2(e.fy || 0), h: r2(e.hp), m: r2(e.max), d: r2(e.dmg), s: r2(e.size), r: r2(e.r), e: e.elite ? 1 : 0, c: e.captain ? 1 : 0, st: this.marksOf(e) }); }
        else if (!B || d > UNSEEN) { (gone ||= []).push(e.nid); this.F.delete(e.nid); e.shared = false; e.nid = 0; continue; } }
      if (n > 63) continue; const o = 5 + n++ * 8; f[o] = e.nid; f[o + 1] = e.x; f[o + 2] = e.z; f[o + 3] = e.hp; f[o + 4] = e.boss ? e.nvx || 0 : e.vx || 0; f[o + 5] = e.boss ? e.nvz || 0 : e.vz || 0; f[o + 6] = e.wy ?? e.yaw ?? 0; f[o + 7] = e.boss ? e.poise : e.fy || 0;
    }
    if (gone) this.send({ t: 'x', L: gone }); if (this.news.length) { this.send({ t: 'n', L: this.news }); this.news.length = 0; } f[0] = 2; f[1] = now(); f[2] = this.ack; f[3] = g.waves.left; f[4] = n; this.link.shout(f.subarray(0, 5 + n * 8));
  }
  /** Two against one: it has that much more life, once. */
  grow(e) { if (e.duo) return; e.duo = true; e.max *= DUO.life; e.hp *= DUO.life; e.dmg *= DUO.hurt; if (e.wardHp) e.wardHp = e.hp; }
  /** Every foe has gone from here at once (a night begins, a duel opens, somebody wakes in town). */
  swept() { this.still = false; if (!this.on) return; const L = []; for (const e of this.g.enemies.list) if (e.nid && !e.boss) { if (!e.far && e.shared) L.push(e.nid); this.F.delete(e.nid); e.nid = 0; e.shared = false; } this.F.delete(BOSS); if (L.length) this.send({ t: 'x', L }); }
  began(e, n, d) { if (this.on && e.shared && !e.far) this.send({ t: 'b', n: e.nid, a: n, x: r2(e.x), z: r2(e.z), r: Math.round(Math.atan2(e.az, e.ax) * 1e4) / 1e4, d: r2(e.zone?.k === 'spot' && !e.A.far ? e.go : d), qx: r2(e.zone?.x || 0), qz: r2(e.zone?.z || 0) }); }
  staggered(e, d) { if (!this.on || !e.nid || this.hush) return; if (e.far) e.stg = d; else if (!e.boss) this.send({ t: 's', n: e.nid, d: r2(d) }); }
  killed(e, el, far, gib, a) { if (!this.on || !e.nid) return; if (!far) this.send({ t: 'k', n: e.nid, el: IDX[el] ?? 0, g: gib ? 1 : 0, a: +(a || 0).toFixed(2) }); this.F.delete(e.nid); }
  marksOf(e) { const s = e.st; return [s.burn, s.shock, s.chill, s.freeze, s.arcane, s.burnD || 0, s.chillN || 0, s.bleed, s.bleedD, s.judge].map(v => r2(Math.max(0, v || 0))); }
  /** The state the friend's blow left a foe in; what is new in it is the friend's doing. */
  marks(e, L) { const s = e.st, by = e.by ||= {}, v = L.map(q => num(q, 0, 999)), was = s.freeze > 0; if (v[0] > s.burn + .2) by.fire = 2; if (v[1] > s.shock + .2) by.lightning = 2; if (v[2] > s.chill + .2 || v[3] > s.freeze + .2) by.frost = 2; if (v[4] > s.arcane + .2) by.arcane = 2; s.burn = v[0]; s.shock = v[1]; s.chill = v[2]; s.arcane = v[4]; s.burnD = v[5]; s.chillN = v[6]; if (v.length > 9) { s.bleed = v[7]; s.bleedD = v[8]; s.judge = v[9]; } if (e.boss) return; s.freeze = v[3]; const sp = this.g.spells; if (s.freeze > 0 && !was && !e.dead) sp.encase(e, s.freeze); if (was && !(s.freeze > 0)) sp.free(e); if (s.arcane <= 0 && e.ring) { e.ring.dead = true; e.ring = null; } }
  /** This hero hit something both can see. */
  struck(e, d, el, crit, o) { if (!this.on || !e.nid || !this.mate) return; const q = ++this.hq, rx = e.rx; e.rx = null; this.hits.push({ n: e.nid, q, d, e: IDX[el] ?? 0, f: (crit ? 1 : 0) | (o.dot ? 2 : 0) | (o.combo ? 4 : 0) | (rx?.co ? 8 : 0), k: e.boss ? undefined : [r2(e.kx), r2(e.kz)], s: e.stg ? r2(e.stg) : undefined, p: r2((o.stagger ?? 1) * (crit ? 1.6 : 1)), st: o.dot ? undefined : this.marksOf(e), r: rx ? REACTS.indexOf(rx.r) : undefined }); e.stg = 0; if (e.far) (e.pend ||= []).push({ q, d }); }
  /** The friend hit something. If it is looked after here, this is where it counts. */
  struckBy(h) {
    const g = this.g, E = g.enemies, q = num(h?.q, 0, 1e9); if (q > this.ack) this.ack = q; const e = this.F.get(h.n); if (!e || e.dead || e.gone || !e.solid && e.boss) return; const own = !e.far, d = num(h.d, 0, 1e5), el = ELEMENTS[num(h.e, 0, 5) | 0], f = h.f | 0, dot = f & 2; if (own) e.hp -= d; if (!dot) { e.flash = 1; e.tint = num(h.e, 0, 5) | 0; }
    if (d >= 1) g.hud.number(e.x, e.h * .85, e.z, Math.round(d), el.css, f & 5, dot, Math.random() - .5); if (!dot && !e.boss) { e.sq = -.6; e.sqv = 0; if (own && Array.isArray(h.k)) { e.kx = num(h.k[0], -40, 40); e.kz = num(h.k[1], -40, 40); } } if (own && !dot) e.poise -= num(h.p, 0, 20);
    if (h.r !== undefined && REACTS[h.r | 0]) { const B = this.buddy; if (B.dist < 60) B.g.spells.react(e, REACTS[h.r | 0], el.id); if (f & 8) this.combo(e); } if (Array.isArray(h.st)) this.marks(e, h.st); if (own && h.s && !e.boss && e.hp > 0) { this.hush = true; E.stagger(e, num(h.s, .1, 4)); this.hush = false; } if (own && e.boss && !e.prop && e.poise <= 0 && e.hp > 0 && !e.brain) E.stagger(e);
    if (own && e.hp <= 0) E.kill(e, el.id, { big: true, mate: 1 });
  }
  /** One laid the ice, the other brought the fire. */
  combo(e) { const g = this.g, x = e.x, z = e.z; g.hud.callout(x, e.h + 1.7, z, 'CO-OP COMBO!', '#ffd968', 'combo'); g.addCharge(8); g.fx.wave(x, z, 5.4, .6, GOLD, 1); g.fx.decal(G.SIGIL, x, z, 2.6, .9, GOLD); g.fx.embers(x, e.h * .5, z, 26, 0xffdf9a, { speed: 8, up: 8, g: 9, life: .9, size: .034, i: 3 }); g.sound.play('chime', .1); g.sound.play('perfect', .1); }
  /** Where the friend's computer has it, eased, with the last step carried on for a moment. */
  pull(e, dt, k) { if (e.sx === undefined) return 0; const u = Math.min(.2, (now() - e.sT) / 1000), x = e.sx + e.svx * u - e.x, z = e.sz + e.svz * u - e.z, q = Math.hypot(x, z) > 4.5 ? 1 : 1 - Math.exp(-k * dt); e.x += x * q; e.z += z * q; return 1; }

  /* ---------- fights that close a ring ---------- */
  engage(k, i) { if (!this.on) return; this.fight = { k, i, lead: true, both: false }; this.offer = null; this.ownFight(); }
  ownFight() { const f = this.fight; if (f?.lead) this.send({ t: 'f', k: f.k, i: f.i }); }
  spotOf(o) { return o.k === 'g' ? HALLS[o.i] : { x: 0, z: 0 }; }
  asked(m) { const k = m.k === 'g' ? 'g' : 'n', i = num(m.i, 0, k === 'g' ? HALLS.length - 1 : 999) | 0; this.offer = { k, i }; const g = this.g; if (this.fight?.lead && this.fight.k === k && this.fight.i === i) { if (this.link.role === 'host') { this.offer = null; return; } /* both opened it in the same breath: the host leads */ this.fight = null; this.enter(); return; } if (!this.inReach()) g.sound.play('gatherfoe'); }
  get title() { const o = this.offer; return !o ? '' : o.k === 'g' ? this.g.enemies.guard.nameOf(o.i) : o.i % 5 ? `night ${o.i}` : 'the Hollow Stag'; }
  get bossy() { const o = this.offer; return !!o && (o.k === 'g' || o.i % 5 === 0); }
  inReach() { const o = this.offer, P = this.g.me, c = this.spotOf(o); return Math.hypot(P.x - c.x, P.z - c.z) < (o.k === 'g' ? RING + 7 : 21); }
  /** The ring opens for the second one too. */
  enter() {
    const g = this.g, o = this.offer; this.offer = null; if (!o) return; if (g.state !== 'play') g.mode('play'); if (g.talk) { g.talk = null; g.hud.talk(null); } this.fight = { k: o.k, i: o.i, lead: false, both: true }; if (o.k === 'n') { g.wave = Math.max(0, o.i - 1); g.nextWave(true); } else g.enemies.guard.open(o.i, true); const b = this.boss; if (b) { b.far = true; b.nid = BOSS; b.pend = []; this.F.set(BOSS, b); } this.send({ t: 'fj' });
  }
  bossState() { const b = this.boss; if (!b || b.dead) return; if (!b.duo) this.grow(b); b.nid = BOSS; b.shared = true; this.F.set(BOSS, b); this.send({ t: 'bs', h: r2(b.hp), m: r2(b.max), d: r2(b.dmg), p: b.phase || (b.rage ? 2 : 1), x: r2(b.x), z: r2(b.z), up: b.state !== 'spawn' ? 1 : 0, u: r2(b.t) }); }
  meet(m) { const b = this.boss; if (!b || !this.fight || this.fight.lead) return; b.far = true; b.nid = BOSS; b.duo = true; b.pend ||= []; this.F.set(BOSS, b); b.max = num(m.m, 1, 1e7, b.max); b.hp = num(m.h, 1, b.max, b.max); b.dmg = num(m.d, .1, 20, b.dmg); b.x = b.sx = num(m.x, -MAP, MAP); b.z = b.sz = num(m.z, -MAP, MAP); b.svx = b.svz = 0; b.sT = now(); if (m.up && b.state === 'spawn') { b.t = b.brain ? 2.41 : 2.01; b.landed = b.cried = true; b.pres = 1; } const p = num(m.p, 1, 3) | 0; if (b.brain && p > b.phase) { b.solid = true; b.state = 'idle'; b.brain.shift(p); } else if (!b.brain && p > 1) b.rage = true; }
  bossDid(k, o) { const b = this.boss; if (this.on && b && !b.far && this.fight?.both) this.send(k === 's' ? { t: 's', n: BOSS, d: 1 } : { t: 'bb', k, x: r2(b.x), z: r2(b.z), ...o }); }
  /** This hero goes away from the fight; whoever stays keeps it. */
  quit() { if (!this.on) return; for (const e of this.g.enemies.list) if (!e.far) { e.shared = false; if (!e.boss) e.nid = 0; } this.send({ t: 'lv' }); this.fight = null; this.g.waves.far = false; this.down = null; this.still = true; }
  pack(p, up, cool = 0, won = false) { if (this.on) this.send({ t: 'pk', i: this.g.roam.packs.indexOf(p), u: up ? 1 : 0, c: cool, w: won ? 1 : 0 }); }

  /* ---------- falling and being helped up ---------- */
  /** True when the friend can still come. */
  fall() { const B = this.mate; if (!B || B.dead || this.away || !this.link.alive) { this.quit(); return false; } this.down = { t: 0, u: 0 }; const g = this.g; g.hud.banner('You have fallen', `${this.name} can bring you back`); g.sound.play('fall'); return true; }
  expire() { const g = this.g; this.quit(); this.down = null; g.deadT = 0; if (g.state !== 'play') g.mode('play'); g.state = 'dying'; }
  rise() { const g = this.g, P = g.me; this.down = null; P.dead = false; P.deadT = 0; P.hp = Math.max(1, Math.round(P.max * .5)); P.inv = P.blink = 2.2; P.buf = {}; P.squash = -.6; this.signs.risen(P.x, P.fy || 0, P.z); g.hud.callout(P.x, 2.7, P.z, 'Risen', '#ffe08a'); g.flash(ELEMENTS[P.el].c, .12); }
  /** What E does while one lies there. */
  get deed() { return this.down ? this.deedO ||= { text: 'Let go, and wake in Haven', use: () => this.expire() } : null; }

  /* ---------- signs, portals, gifts ---------- */
  /** What is under the pointer decides what the sign says. */
  point() {
    if (!this.on || this.g.state !== 'play') return; const t = now(); this.pingT = this.pingT.filter(q => t - q < 3000); if (this.pingT.length > 3) { this.g.sound.play('deny', .2); return; } this.pingT.push(t); const g = this.g, A = g.aim, x = A.x, z = A.z, y = A.y || 0, by = (L, r, ok = () => true) => { let b = null, m = r; for (const q of L) { if (!ok(q)) continue; const d = Math.hypot(q.x - x, q.z - z) - (q.r && q.st ? q.r : 0); if (d < m) { m = d; b = q; } } return b; };
    const foe = by(g.enemies.list, 1.9, e => !e.dead && e.solid); let k = 2, at = { x, z }; const loot = foe ? null : by(g.drops.chests, 2.2, c => !c.got) || by(g.drops.items, 1.7) || null; if (foe) { k = 0; at = foe; } else if (loot) { k = 1; at = loot; } else at = by(WELLS, 2.8) || by(g.world.houses.doors, 2.4) || at;
    const X = at.x, Z = at.z, Y = foe ? foe.fy || 0 : y; this.signs.put(k, X, Y, Z, foe, true); this.send({ t: 'pg', k, x: r2(X), y: r2(Y), z: r2(Z), n: foe?.nid || undefined });
  }
  /** A door of stars from here to the friend's side. */
  portal() {
    const g = this.g, P = g.me, B = this.mate, no = t => { g.sound.play('deny', .3); g.hud.toast(t); }; if (!this.on) return; if (g.state === 'pause') g.mode('play'); if (g.state !== 'play' || P.dead || P.born < 1.05 || this.leap) return; if (!B) return no(`${this.name} is not in the world yet`); if (this.fight) return no('Finish this fight first'); if (this.tpT > 0) return no(`The portal gathers itself. ${Math.ceil(this.tpT)} s`); if (Math.hypot(B.x - P.x, B.z - P.z) < 4 && !this.offer) return no(`${this.name} is right here`);
    this.tpT = 6; this.leap = true; const fx = g.fx, x = P.x, z = P.z, c = 0xb46cff; P.inv = Math.max(P.inv, 2); P.buf = {}; this.act({ t: 'tp' }); door(g, x, z, P.stand || 0); g.sound.play('portal'); g.rig.tighten(.4); g.after(.42, () => { this.leap = false; const T = this.mate; if (!T || P.dead) return; P.rig.ghost(ELEMENTS[P.el].c, .7); this.beside(T); this.act({ t: 'ta' }); g.flash(c, .1); fx.wave(P.x, P.z, 4, .6, c, 1); });
  }
  beside(T) {
    const g = this.g, P = g.me, W = g.world; let best = null, m = 9; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .6, q = { x: T.x + Math.cos(a) * 1.6, z: T.z + Math.sin(a) * 1.6, fy: T.fy || 0, r: P.r }, X = q.x, Z = q.z; W.resolve(q, P.r); const d = Math.hypot(q.x - X, q.z - Z) + Math.abs(W.floor(q.x, q.z, q) - W.floor(T.x, T.z, T)) * 3; if (d < m) { m = d; best = q; } } best ||= T;
    const far = Math.hypot(best.x - P.x, best.z - P.z) > 24; P.vx = P.vz = 0; P.fy = T.fy || 0; P.stand = W.floor(best.x, best.z, best); if (far) { W.sky.snap = true; g.rig.pos.set(best.x, 0, best.z); g.leadX = g.leadZ = 0; } P.summon(best.x, best.z); P.born = .3;
  }
  /** Hand a piece from the bag to the friend. It is only gone when it has arrived. */
  give(i) { const g = this.g, L = g.gear, it = L.bag[i]; if (!it || !this.on) return false; const id = ++this.gid; if (!this.send({ t: 'gf', id, it })) return false; L.bag[i] = null; L.done(); this.gifts.set(id, it); setTimeout(() => { if (this.gifts.has(id)) { this.gifts.delete(id); this.back(it); } }, 15000); g.sound.play('relic'); g.hud.toast(`Given to ${this.name}`); const P = g.me; g.fx.embers(P.x, 1.3, P.z, 30, 0xffd77a, { speed: 3, up: 6, g: 3, life: 1.1, size: .032, i: 3 }); return true; }
  back(it) { const g = this.g; if (!g.gear.add(it)) g.drops.spill(it, g.me.x, g.me.z); g.gear.save(); if (g.state === 'bag') g.bag.draw(); }
  take(it) { const g = this.g, P = g.me, fx = g.fx; if (g.gear.add(it)) g.gear.fresh++; else g.drops.spill(it, P.x, P.z); g.hud.found(it); g.hud.toast(`A gift from ${this.name}`); g.hud.callout(P.x, 2.7, P.z, `A gift from ${this.name}`, '#ffdf8a'); fx.decal(G.SIGIL, P.x, P.z, 1.9, 1.5, GOLD); fx.sprite(S.STAR, P.x, 1.5, P.z, 1.1, .4, GOLD, { i: 1 }); fx.light(P.x, 1.6, P.z, GOLD, 30, .6); for (let i = 0; i < 40; i++) { const a = i * 2.4, r = .3 + i * .03; fx.embers(P.x + Math.cos(a) * r, .1 + i * .05, P.z + Math.sin(a) * r, 1, i % 4 ? 0xffd77a : 0xffffff, { dir: a + 1.6, cone: .1, speed: 1.2, up: 1.6, g: -.4, life: 1.2, size: .034, drag: 1, i: 3 }); } g.sound.play('relic'); g.sound.play('chime', .02); if (g.state === 'bag') g.bag.draw(); }

  /* ---------- every step, every picture ---------- */
  /** With the world's own clock: the friend's body and spells. */
  sim(dt) { if (this.on) this.buddy.step(dt); }
  frame(dt) {
    const g = this.g; if (this.warm > 0 && --this.warm === 0) { this.buddy.fade(false); for (const m of this.signs.meshes) m.visible = false; } this.ui.frame(dt); if (this.signs) this.signs.update(dt); if (!this.on) return; const P = g.me, B = this.mate, t = now(); this.tpT -= dt;
    if (t - this.tS >= 31) { this.tS = t - this.tS > 90 ? t : this.tS + 33; const f = this.out; f[0] = 1; f[1] = t; f[2] = P.x; f[3] = P.z; f[4] = P.fy || 0; f[5] = P.vx; f[6] = P.vz; f[7] = g.aim.x; f[8] = g.aim.z; f[9] = P.hp; f[10] = P.max; f[11] = g.charge; f[12] = P.el; f[13] = (P.dead ? FL.down : 0) | (g.state !== 'play' && g.state !== 'dying' ? FL.away : 0) | (g.state !== 'title' ? FL.here : 0) | (g.jas ? FL.jas : 0) | (g.mouseAim ? FL.aims : 0) | (P.dashT > 0 ? FL.dash : 0); f[14] = this.down ? this.down.u : 0; f[15] = P.shield || 0; this.link.shout(f); }
    if (this.hits.length) { this.send({ t: 'h', L: this.hits }); this.hits.length = 0; } if (t - this.tF >= 64) { this.tF = t; if (g.state !== 'title' && !this.still) this.share(); } if (this.hail > 0 && (this.hail -= dt) <= 0) for (const p of g.roam.packs) if (p.live) this.pack(p, true); if (this.lookT > 0 && (this.lookT -= dt) <= 0) { const h = this.hello(); this.send({ t: 'lk', look: h.look, st: h.st }); }
    if (this.hop && B && g.state === 'play' && B.track.n > 4) { this.hop = false; const d = Math.hypot(B.x - P.x, B.z - P.z); if (!this.fight && (d > 3 || d < 1)) this.beside(B); }
    if (this.fight && !g.enemies.guard.e && !g.enemies.boss.e && (this.fight.k === 'g' ? !g.duel : g.rest)) { if (this.fight.lead) this.send({ t: 'fd' }); this.fight = null; g.waves.far = false; }
    if (this.offer && g.state === 'play' && !P.dead && g.rest && !g.duel && P.born > .6 && this.inReach()) this.enter();
    const D = this.down; if (D) { D.t += dt; const near = B && !B.dead && !B.away && Math.hypot(B.x - P.x, B.z - P.z) < 2.7 && Math.abs((B.fy || 0) - (P.fy || 0)) < 1.6; D.near = near; D.u = clamp(D.u + (near ? dt / 3 : -dt / 5)); if (D.u >= 1) this.rise(); else if (!B || B.dead || this.away || D.t > STAY) this.expire(); }
    const d = this.down; this.signs.fallen(0, !!d, P.x, P.stand || 0, P.z, d?.u || 0, d?.near, dt); this.signs.fallen(1, !!B?.dead, B?.x || 0, B?.stand || 0, B?.z || 0, B?.rv || 0, B?.rv > .02, dt);
  }
  /** The camera leans toward a friend who is close and lets go of one who is not. Nothing ever holds a hero back. */
  lens(dt) { const P = this.g.me, B = this.mate, L = this.lensO, d = B ? Math.hypot(B.x - P.x, B.z - P.z) : 99, on = B && d < (this.held ? NEAR + 1 : NEAR) && Math.abs((B.fy || 0) - (P.fy || 0)) < 2.4; this.held = on; this.k = damp(this.k, on ? 1 : 0, on ? 2.4 : 3.2, dt); if (this.k < .001) this.k = 0; const k = this.k; if (B && d < NEAR + 6) { L.x = damp(L.x, (B.x - P.x) * .35 * k, 7, dt); L.z = damp(L.z, (B.z - P.z) * .35 * k, 7, dt); } else { L.x = damp(L.x, 0, 3.2, dt); L.z = damp(L.z, 0, 3.2, dt); } L.out = .25 * k * clamp((d - 4) / 11); return L; }
  /** The friend and the signs on the little map. */
  map(c, X, Y, H, R, t, M) {
    const B = this.mate, P = this.g.me, edge = (x, z) => { let a = X(x) - H, b = Y(z) - H; const l = Math.hypot(a, b), m = R - 15, out = l > m; if (out) { a *= m / l; b *= m / l; } return [H + a, H + b, out]; }; for (const b of this.signs?.live || []) { const K = SIGN[b.sort], [x, y] = edge(b.x, b.z), k = b.t * 1.1 % 1; c.strokeStyle = K.css; c.lineWidth = 4 * (1 - k) + 1; c.globalAlpha = 1 - k; c.beginPath(); c.arc(x, y, 6 + 30 * k, 0, TAU); c.stroke(); c.globalAlpha = 1; c.fillStyle = K.css; c.beginPath(); c.moveTo(x, y - 9); c.lineTo(x + 7, y); c.lineTo(x, y + 9); c.lineTo(x - 7, y); c.fill(); }
    if (!B) return; const [x, y, out] = edge(B.x, B.z), a = out ? Math.atan2(B.z - P.z, B.x - P.x) : B.aimA; c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#170c06'; c.beginPath(); c.moveTo(29, 0); c.lineTo(13, 10); c.lineTo(13, -10); c.fill(); c.fillStyle = '#f0bd5a'; c.beginPath(); c.moveTo(26, 0); c.lineTo(14, 7.5); c.lineTo(14, -7.5); c.fill(); c.restore(); M.pin(c, x, y, B, t);
  }
}
/** The door itself: a turning pool of stars that folds shut. */
export function door(g, x, z, y = 0) { const fx = g.fx, c = 0xb46cff; fx.decal(G.VORTEX, x, z, 2.3, 1, c, { y: y + .06 }); fx.decal(G.SIGIL, x, z, 1.9, 1.1, GOLD, { y: y + .07 }); fx.sprite(S.IMPLODE, x, y + 1.1, z, 1.7, .45, c); fx.light(x, y + 1.4, z, c, 40, .6); for (let i = 0; i < 34; i++) { const a = i / 34 * TAU, r = rand(1.2, 2); fx.embers(x + Math.cos(a) * r, y + rand(.1, 1.8), z + Math.sin(a) * r, 1, i % 4 ? 0xd9a8ff : 0xffe0a0, { dir: a + 2.5, cone: .1, speed: r * 3, up: 1.2, g: 0, life: .5, size: .036, drag: .2, i: 3 }); } }
const r2 = v => Math.round(v * 100) / 100;
