// Two friends, one fine piece: need, greed or pass. The host keeps the book, throws the dice for both and says who won, so both see the same numbers.
import { TIERS, nameOf, gift } from '../combat/loot.js';
import { S, G } from '../engine/vfx.js';
import { sheet, fitsMe, betterFor, esc } from './sheet.js';
import { handsOf as handsName } from '../characters/staveOf.js';
import { gearIcon } from './icons.js';
const FUSE = 20, KEY = 'wickwood-lots', MODES = { group: ['Group Loot', 'Both choose, the dice decide'], own: ['Personal', 'Everybody finds their own'], master: ['Master Looter', 'The host hands out the finds'] }, WORD = { need: 'Need', greed: 'Greed', pass: 'Pass' }, RANK = { need: 2, greed: 1, pass: 0 };
const DIE = '<svg class="die" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 2 43 13v22L24 46 5 35V13Z" fill="#7a1f22" stroke="#ffd98a" stroke-width="2"/><path d="M24 10 37 33H11Z" fill="#a8302e" stroke="#ffd98a" stroke-width="1.500"/><path d="M24 2v8M43 13 37 33M5 13l6 20M24 46 11 33M24 46l13-13M24 10 5 13M24 10l19 3M11 33 5 35M37 33l6 2" stroke="#ffd98a" stroke-width="1.200" opacity=".7"/><text x="24" y="29.500" text-anchor="middle">20</text></svg>', COIN = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="#c98a24" stroke="#ffe6a0" stroke-width="2.500"/><circle cx="24" cy="24" r="14.500" fill="none" stroke="#7a4a10" stroke-width="1.600" stroke-dasharray="2 2.600"/><path d="m24 13 3.200 7 7.600.8-5.700 5 1.700 7.500L24 29.400l-6.800 3.900 1.700-7.500-5.700-5 7.600-.8Z" fill="#fff0b8"/></svg>', CROSS = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="m12 7 12 12L36 7l5 5-12 12 12 12-5 5-12-12-12 12-5-5 12-12L7 12Z" fill="#d8402e" stroke="#ffc0a0" stroke-width="1.600"/></svg>';
export class Lots {
  constructor(g) {
    this.g = g; this.L = new Map(); this.n = 0; this.rules = { mode: 'group', from: 2 }; try { const d = JSON.parse(localStorage.getItem(KEY)); if (MODES[d?.mode] && (d.from === 2 || d.from === 3)) this.rules = d; } catch { } this.mine = this.rules;
    const e = this.el = document.createElement('div'); e.id = 'lots'; const r = this.box = document.createElement('div'); r.id = 'lotrules'; r.innerHTML = `<button type="button" class="now" aria-expanded="false"></button><div class="menu" role="group" aria-label="Loot rules"><h3>Loot rules</h3>${Object.entries(MODES).map(([k, [a, b]]) => `<button type="button" data-m="${k}"><b>${a}</b><small>${b}</small></button>`).join('')}<p>Applies to</p><div><button type="button" data-f="2">Rare and up</button><button type="button" data-f="3">Epic and up</button></div><small class="who"></small></div>`; const hud = document.querySelector('#hud'); hud.append(r, e);
    for (const x of [e, r]) x.addEventListener('mousedown', v => { if (v.target.closest('button,.plate')) { v.preventDefault(); v.stopPropagation(); } });
    r.addEventListener('click', v => { const b = v.target.closest('button'); if (!b) return; g.sound.play('ui'); if (b.className === 'now') this.open(!r.classList.contains('open')); else this.set({ mode: b.dataset.m || this.rules.mode, from: +b.dataset.f || this.rules.from }); });
    e.addEventListener('click', v => { const b = v.target.closest('[data-c]'), q = b && this.L.get(b.closest('.plate').dataset.id); if (q) q.master ? this.hand(q, +b.dataset.c) : this.choose(q, b.dataset.c); }); this.paint();
  }
  get host() { return this.g.coop.link.role === 'host'; }
  /** Is this piece for the two of them to share? */
  shared(it) { const g = this.g, B = g.coop?.mate; return !!B && !g.coop.away && this.rules.mode !== 'own' && it.tier >= this.rules.from && Math.hypot(B.x - g.me.x, B.z - g.me.z) < 90; }
  get split() { return !!this.g.coop?.mate && this.rules.mode !== 'own'; }
  open(on) { this.box.classList.toggle('open', on); this.box.firstChild.setAttribute('aria-expanded', on); }
  set(r) { if (!this.host) return this.g.hud.toast('Only the host sets the loot rules'); this.rules = this.mine = r; try { localStorage.setItem(KEY, JSON.stringify(r)); } catch { } this.g.coop.send({ t: 'lr', r }); this.paint(); this.g.hud.toast(`${MODES[r.mode][0]}, ${r.from > 2 ? 'epic' : 'rare'} and up`); }
  paint() { const r = this.rules; this.box.firstChild.textContent = `${MODES[r.mode][0]}${r.mode === 'own' ? '' : r.from > 2 ? ', Epic+' : ', Rare+'}`; this.box.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === r.mode)); this.box.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.f === r.from)); this.box.querySelector('.who').textContent = this.g.coop?.on && !this.host ? 'Set by the host' : ''; }
  /** Hello: the host's rules hold for as long as they walk together. */
  met() { if (this.host) { this.rules = this.mine; this.g.coop.send({ t: 'lr', r: this.rules }); } this.paint(); }
  /** They parted. What was not decided yet falls to whoever keeps the book. */
  part() { for (const q of this.L.values()) { if (!q.over && q.own) this.g.drops.spill(q.it, this.g.me.x, this.g.me.z); q.el.remove(); } this.L.clear(); this.rules = this.mine; this.open(false); this.paint(); }
  /** A find worth sharing. The guest hands it over to the book. */
  offer(it, x, z) { if (!this.shared(it)) return false; if (!this.host) return this.g.coop.send({ t: 'lf', it }); const id = `${++this.n}`; if (!this.g.coop.send({ t: 'lo', id, it, m: this.rules.mode === 'master' ? 1 : 0 })) return false; this.show(id, it, true, this.rules.mode === 'master'); return true; }
  hear(m) {
    const g = this.g, id = String(m.id).slice(0, 12), q = this.L.get(id); if (m.t === 'lr') { if (!this.host && MODES[m.r?.mode] && (m.r.from === 2 || m.r.from === 3)) { this.rules = { mode: m.r.mode, from: m.r.from }; this.paint(); } return; }
    if (m.t === 'lf') { const it = this.host && gift(m.it); if (it && !this.offer(it)) g.drops.spill(it, g.me.x, g.me.z); return; } if (m.t === 'lo') { const it = !this.host && gift(m.it); if (it && !q && this.L.size < 24) this.show(id, it, false, !!m.m); return; }
    if (m.t === 'lc') { if (q?.own && !q.over && RANK[m.c] !== undefined && !q.b) { q.b = m.c; this.mark(q); this.judge(q); } return; } if (m.t === 'lw' && q && !q.own && !q.over) this.close(q, m.w === 1 ? 0 : m.w === 0 ? 1 : -1, { a: m.y | 0, b: m.x | 0, how: WORD[m.how] ? m.how : 'greed', given: !!m.g });
  }
  show(id, it, own, master) {
    const g = this.g, H = g.player.hero, ok = fitsMe(g, it), el = document.createElement('section'); el.className = `plate t${it.tier}`; el.dataset.id = id; el.setAttribute('aria-label', nameOf(it, H)); const q = { id, it, own, master, el, t: 0, a: null, b: null }; const mate = esc(g.coop.name);
    el.innerHTML = `<i class="art">${gearIcon(it.kind, it.dye, TIERS[it.tier].trim, H, it)}</i><div class="mid"><b>${esc(nameOf(it, H))}</b><small>${ok ? betterFor(g, it) ? '<em>Better than what you wear</em>' : `${TIERS[it.tier].name} find` : `<s>Restricted to ${it.kind === 'staff' ? { sword: 'Warrior', hammer: 'Paladin' }[handsName(it)] || 'spellcasters' : 'another class'}</s>`}</small><span class="fuse"><u></u></span></div><div class="pick">${master ? own ? `<button type="button" data-c="0">To me</button><button type="button" data-c="1">To ${mate}</button>` : '<span>The host decides</span>' : `<button type="button" data-c="need"${ok ? '' : ' disabled title="Your class cannot use this"'} aria-label="Need">${DIE}<small>Need</small></button><button type="button" data-c="greed" aria-label="Greed">${COIN}<small>Greed</small></button><button type="button" data-c="pass" aria-label="Pass">${CROSS}<small>Pass</small></button>`}</div><div class="result" aria-live="polite"></div><div class="detail t${it.tier}">${sheet(g, it)}</div>`;
    this.el.append(el); this.L.set(id, q); g.sound.play('relic'); g.sound.play('chime', .08, .6);
  }
  get me() { return ['Ali', 'Jasmine', 'Warrior', 'Paladin'][this.g.me.hero]; }
  /** The keys 1, 2 and 3 answer the topmost plate. */
  key(c) { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(c); if (i < 0) return false; for (const q of this.L.values()) if (!q.over && !q.a) { if (q.master) { if (q.own && i < 2) this.hand(q, i); } else this.choose(q, ['need', 'greed', 'pass'][i]); return true; } return false; }
  choose(q, c) { if (q.over || q.a || RANK[c] === undefined) return; if (c === 'need' && !fitsMe(this.g, q.it)) return this.g.sound.play('deny'); q.a = c; this.g.sound.play(c === 'need' ? 'rattle' : c === 'greed' ? 'coin' : 'ui'); this.mark(q); if (q.own) this.judge(q); else this.g.coop.send({ t: 'lc', id: q.id, c }); }
  mark(q) { q.el.querySelectorAll('[data-c]').forEach(b => { b.classList.toggle('on', b.dataset.c === q.a); if (q.a) b.disabled = true; }); q.el.classList.toggle('done', !!q.a); q.el.querySelector('.result').textContent = q.a && !q.b ? `Waiting for ${this.g.coop.name}` : ''; }
  hand(q, to) { if (!q.own || q.over) return; this.settle(q, to, { a: 0, b: 0, how: 'greed', given: true }); }
  judge(q) { if (!q.a || !q.b || q.over) return; const A = RANK[q.a], B = RANK[q.b], die = () => 1 + Math.floor(Math.random() * 100); let a = A ? die() : 0, b = B ? die() : 0; while (A && A === B && a === b) b = die(); const w = !A && !B ? -1 : A !== B ? A > B ? 0 : 1 : a > b ? 0 : 1; this.settle(q, w, { a, b, how: w < 0 ? 'pass' : w ? q.b : q.a }); }
  settle(q, w, o) { this.g.coop.send({ t: 'lw', id: q.id, w, x: o.a, y: o.b, how: o.how, g: o.given ? 1 : 0 }); this.close(q, w, o); }
  /** w: 0 this hero, 1 the friend, -1 nobody. */
  close(q, w, o) {
    const g = this.g, el = q.el, R = el.querySelector('.result'), n = nameOf(q.it, g.player.hero), me = this.me, her = g.coop.name; q.over = true; q.w = w; q.o = o; q.t = 0; el.classList.add('done', 'over'); el.querySelectorAll('button').forEach(b => { b.disabled = true; }); const [X, Y, x, y] = w === 1 ? [her, me, o.b, o.a] : [me, her, o.a, o.b];
    q.text = w < 0 ? `Nobody wanted ${n}` : o.given ? `The host gives ${n} to ${X}` : `${X} wins ${n} with a ${WORD[o.how]} roll of ${x}!${y ? ` (${Y} rolled ${y})` : ''}`; if (w < 0 || o.given) { q.said = true; R.textContent = q.text; this.after(q); } else { R.innerHTML = `${DIE}<span>${esc(me)} <b>0</b></span><span>${esc(her)} <b>0</b></span>`; q.num = R.querySelectorAll('span b'); g.sound.play('rattle'); }
  }
  after(q) {
    const g = this.g, P = g.me, fx = g.fx, c = TIERS[q.it.tier].c; g.social?.log(q.text); if (q.w < 0) { if (q.own) g.drops.spill(q.it, P.x, P.z); return; } const W = q.w ? g.coop.mate : P; if (W) { fx.sprite(S.BEAM, W.x, 2.6, W.z, 5, .9, c, { w: 1.1, i: 1 }); fx.decal(G.SIGIL, W.x, W.z, 1.8, 1.4, c); fx.light(W.x, 1.8, W.z, c, 26, .8); fx.embers(W.x, 1.4, W.z, 36, c, { speed: 2.4, up: 6, g: 4, life: 1.1, size: .034 }); }
    if (q.w === 0) { if (g.gear.add(q.it)) { g.gear.fresh++; g.gear.save(); } else { g.drops.spill(q.it, P.x, P.z); g.hud.toast('Your bag is full. It lies at your feet'); } g.hud.found(q.it); g.sound.play('seal', 0, .8); g.sound.play('chime', .1); if (g.state === 'bag') g.bag.draw(); } else g.sound.play('chime', .1, .5);
  }
  update(dt) {
    const g = this.g, on = !!g.coop.mate && g.state === 'play'; if (on !== this.was) { this.was = on; this.box.classList.toggle('on', on); if (!on) this.open(false); } for (const q of this.L.values()) {
      q.t += dt; if (!q.over) { q.el.style.setProperty('--f', Math.max(0, 1 - q.t / FUSE)); q.el.classList.toggle('late', q.t > FUSE - 5); if (q.t > FUSE) { if (q.master) { if (q.own) this.hand(q, 0); } else if (!q.a) this.choose(q, 'pass'); if (q.own && !q.over && q.t > FUSE + 2.5) { q.b ||= 'pass'; this.judge(q); } if (!q.own && q.t > FUSE + 12) { q.el.remove(); this.L.delete(q.id); } } continue; }
      if (!q.said) { const k = Math.min(1, q.t / 1.5), slow = q.t * 22 * (1.25 - k * .8) | 0; if (slow !== q.tick) { q.tick = slow; const f = v => !v ? 'passed' : k >= 1 ? v : 1 + Math.floor(Math.random() * 100); q.num[0].textContent = f(q.o.a); q.num[1].textContent = f(q.o.b); if (k < 1 && slow % 3 === 0) g.sound.play('rattle', .3, .45); } if (k >= 1) { q.said = true; const s = q.el.querySelectorAll('.result span'); s[q.w].classList.add('won'); q.el.querySelector('.mid small').textContent = q.text; q.el.classList.add(q.w ? 'theirs' : 'ours'); this.after(q); } }
      if (q.said && q.t > 5.5) { q.el.classList.add('gone'); if (q.t > 6) { q.el.remove(); this.L.delete(q.id); } }
    }
  }
}
