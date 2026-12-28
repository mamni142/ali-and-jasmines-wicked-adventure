// DOM HUD: vector icons, conic-gradient cooldowns, minimap, floating combat text, sheets.
import * as THREE from 'three/webgpu';
import { ELEMENTS } from '../combat/spells.js';
import { clamp, damp } from '../engine/util.js';
import { Orb, Flow } from './orbs.js';
import { SEAL, crest, cradle, emblem, slotIcon } from './icons.js';
import { Minimap } from './minimap.js';
import { gearIcon, coin, artIcon } from './icons.js';
import { BY, TOP, need } from '../combat/talents.js';
import { TIERS, SLOTS, nameOf } from '../combat/loot.js';
const $ = s => document.querySelector(s);
/* The end pieces of the boss bar, one kind for each foe: scorched root, ice, wing, orrery, antler. Drawn for the left end, mirrored for the right */
const CAPS = {
  autumn: '<path d="M64 25C52 23 46 29 38 26 30 23 31 13 20 8c4 7 2 12 6 18-8-2-13-8-22-6 6 3 9 8 16 11-6 3-12 1-18 6 8 0 13 2 20 1-3 5-9 7-10 15 6-5 11-8 17-11 9-4 18 1 35-3Z"/><path class="g" d="M37 25c5 2 7 6 6 12-6 0-10-5-6-12Z"/><path class="n" d="M8 21c7 2 12 6 20 8M14 50c5-6 10-10 17-13M22 12c3 6 3 11 8 15"/><circle class="g" cx="21" cy="33" r="2.4"/><circle class="g" cx="29" cy="20" r="1.7"/>',
  frost: '<path d="M64 25 42 23 32 3 28 20 11 9 20 26 0 32 20 38 11 55 28 44 32 61 42 41 64 39Z"/><path class="n" d="M32 3 34 30M11 9 32 31M0 32H34M11 55 32 34M32 61 34 34"/><path class="g" d="m37 21 8 11-8 11-8-11Z"/><path class="w" d="m37 21 8 11h-8Z"/>',
  storm: '<path d="M64 25C46 24 34 14 5 5c5 9 12 13 20 16C17 21 9 19 1 18c7 8 16 11 24 12-7 2-13 1-19 3 9 7 20 8 31 7 9-1 16 0 27-1Z"/><path class="n" d="M12 10c10 7 22 13 38 17M9 22c11 5 24 8 38 8M13 34c10 2 21 2 32-1"/><path class="g" d="M46 9 32 33l9-1-8 23 21-29-10 1 9-18Z"/>',
  astral: '<path d="M35 5a27 27 0 1 0 0 54 21 21 0 1 1 0-54Z"/><path d="M42 27h22v10H42l-5-5Z"/><ellipse class="o" cx="31" cy="32" rx="29" ry="9" transform="rotate(-28 31 32)"/><path class="g" d="m31 20 3 9 9 3-9 3-3 9-3-9-9-3 9-3Z"/><circle class="g" cx="6" cy="45" r="3"/><circle class="w" cx="55" cy="18" r="2"/>',
  tide: '<path d="M64 26C54 25 48 27 44 31 38 20 40 9 26 6 14 4 8 12 9 21 3 25 1 33 5 40l33 4c2-3 3-6 6-7 6 3 12 3 20 1Z"/><path class="n" d="M9 21c10 1 20 4 31 10M6 32c10 0 21 2 34 6M27 7l-3 9 5 5-4 8 5 6-2 8"/><path d="M14 43c-4 6-1 12-6 17 7-2 11-7 11-16ZM26 45c0 6 4 9 2 16 6-5 6-11 3-16Z"/><circle class="g" cx="22" cy="49" r="4"/><circle class="w" cx="47" cy="32" r="2.2"/>',
  gild: '<path d="M64 25H48l-4-7h-9l-3-8-4-8-4 8-3 8h-9l-3 7H1l6 7-6 7h8l3 9h9l3 9h8l3-9h9l4-9h16Z"/><path class="n" d="M15 20h26M15 45h26M20 20v25M36 20v25M12 32h4M40 32h5"/><path class="g" d="M28 22c6 7 7 10 7 13a7 7 0 0 1-14 0c0-3 2-7 7-13Z"/><path class="w" d="M28 31c2 3 3 4 3 6a3 3 0 0 1-6 0c0-2 1-3 3-6Z"/>',
  stag: '<path d="M64 26C52 27 45 24 41 17 38 11 40 5 45 1 35 3 31 10 33 18 27 16 25 11 26 4 19 11 20 19 27 25 19 25 13 21 9 14 8 25 16 32 28 33c12 2 22 6 36 5Z"/><path class="n" d="M40 6c-3 5-2 12 4 18M25 10c1 7 5 12 12 16M12 19c5 6 13 9 24 11"/><circle class="g" cx="46" cy="31" r="4"/>'
}, cap = (id, r) => `<svg class="cap${r ? ' r' : ''}" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="bc${+r}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--m1)"/><stop offset=".48" stop-color="var(--m2)"/><stop offset=".62" stop-color="var(--m3)"/><stop offset="1" stop-color="var(--m2)"/></linearGradient></defs><g fill="url(#bc${+r})">${CAPS[id] || CAPS.stag}</g></svg>`;
export class HUD {
  constructor(game) {
    this.g = game; this.v = new THREE.Vector3(); $('#life').insertAdjacentHTML('beforeend', cradle(0)); $('#mana').insertAdjacentHTML('beforeend', cradle(1)); this.life = new Orb($('#life canvas'), 'blood'); this.mana = new Orb($('#mana canvas'), 'fire'); this.flow = new Flow($('#flow')); this.pv = 0; this.ax = 0; this.ot = 0;
    $('#row').innerHTML = ELEMENTS.map((e, i) => `<div class="el" style="--c:${e.css}">${SEAL}<span class="art">${emblem(e.id)}</span><span class="key">${i + 1}</span></div>`).join('');
    $('#slots').innerHTML = [['prim', 'LMB'], ['sig', 'RMB'], ['dash', 'Space'], ['ult', 'Q']].map(([k, t]) => `<div class="ab" id="ab-${k}"><span class="crest"></span><span class="art"></span><i></i><em></em><span class="key">${t}</span></div>`).join('') + ['R', 'F'].map((t, i) => `<div class="ab spell" id="ab-a${i}" hidden><span class="crest"></span><span class="art"></span><i></i><em></em><span class="key">${t}</span></div>`).join(''); $('#ab-dash').insertAdjacentHTML('beforeend', '<u></u>');
    this.els = [...document.querySelectorAll('.el')]; this.ab = Object.fromEntries(['prim', 'sig', 'dash', 'ult', 'a0', 'a1'].map(k => [k, $('#ab-' + k)])); this.pool = [...Array(44)].map(() => { const b = document.createElement('b'); $('#float').append(b); return { b, t: 9, d: 1 }; }); this.pi = 0; this.cache = {}; this.mt = 0;
    this.map = new Minimap($('#map'), game.world);
    this.element(0);
  }
  set(k, v, fn) { if (this.cache[k] !== v) { this.cache[k] = v; fn(v); } }
  element(i) { this.els.forEach((e, k) => e.classList.toggle('on', k === i)); const e = ELEMENTS[i]; document.documentElement.style.setProperty('--accent', e.css); for (const k of ['prim', 'sig', 'dash', 'ult']) { this.ab[k].querySelector('.crest').innerHTML = crest(e.id, k === 'sig' || k === 'ult' ? 1 : 0); this.ab[k].querySelector('.art').innerHTML = slotIcon[k](e.id); } this.mana.kind = e.id; this.swap = true; }
  /** Cooldown sweep, and a flash of gold the moment it is ready again (not when the element was merely swapped). */
  cool(k, v) { const e = this.ab[k]; e.style.setProperty('--cd', v); if (v <= 0 && e.cd > 0 && !this.swap) { e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash'); } e.cd = v; }
  deny(k) { const e = this.ab[k]; e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); }
  project(x, y, z) { const v = this.v.set(x, y, z).project(this.g.rig.cam); return [(v.x * .5 + .5) * innerWidth, (-v.y * .5 + .5) * innerHeight]; }
  float(x, y, z, txt, color, cls, d) { const p = this.pool[this.pi = (this.pi + 1) % this.pool.length], call = cls.startsWith('call'); Object.assign(p, { x: x + (call ? 0 : (Math.random() - .5) * .5), y, z, t: 0, d, vx: (Math.random() - .5) * 46, call, big: cls === 'crit' || cls.includes('combo') }); p.b.textContent = txt; p.b.className = cls; p.b.style.color = color; return p; }
  /** Damage hops away from the blow in an arc; what counts double is gold, larger, and trembles. */
  number(x, y, z, n, color, crit, dot, dir) { const own = color === '#ff6b6b', p = this.float(x, y, z, n, crit && !own ? '#ffd24a' : color, crit ? 'crit' : dot ? 'dot' : '', crit ? 1 : .75); if (dir !== undefined && !dot) p.vx = (Math.sign(dir) || 1) * (30 + Math.random() * 46); }
  callout(x, y, z, t, color, kind = '') { this.float(x, y, z, t, color, 'call' + (kind && ' ' + kind), kind === 'small' ? .9 : 1.25); }
  /** A foe with a name of its own: the frame unfolds, the name is written letter by letter, the bar fills. */
  boss(e) {
    this.be = e; const b = $('#boss'); b.classList.toggle('on', !!e); if (!e) return; const id = e.id || 'stag', name = e.name || 'The Hollow Stag', h = b.querySelector('h3'); let i = 0;
    b.className = 'shadow on ' + id; b.dataset.phase = e.phase || 0; for (const k of ['bn', 'bw', 'bs', 'bk', 'bd']) delete this.cache[k]; Object.assign(this, { bt: 0, bv: 1, bl: 1, bhold: 0, bage: 0, bjolt: 0 });
    h.setAttribute('aria-label', name); h.innerHTML = name.split(' ').map(w => `<span aria-hidden="true">${[...w].map(c => `<b style="--i:${i++}">${c}</b>`).join('')}</span>`).join(' '); $('#btitle').textContent = e.title || 'Who used to be kind';
    b.querySelectorAll('.cap').forEach(c => c.remove()); $('#bbar').insertAdjacentHTML('beforeend', cap(id, false) + cap(id, true)); void b.offsetWidth; b.classList.add('come');
  }
  /** The bar while the fight lasts: what was just lost stays white, turns red and drains; a heavy blow rattles the frame. */
  duel(dt) {
    const e = this.be, S = this.set.bind(this), v = clamp(e.hp / e.max), lost = this.bv - v, come = 1 - (1 - clamp(((this.bt += dt) - .45) / 1.1)) ** 3; this.bv = v; this.bjolt -= dt;
    if (lost > .0004) { if (this.bage < 1.2) this.bhold = .36; if (lost > .018 && this.bjolt <= 0) { this.bjolt = .16; this.rattle(clamp(lost / .06, .35, 1)); } }
    if (this.bl > v) { this.bage += dt; if ((this.bhold -= dt) <= 0) this.bl = Math.max(v, this.bl - dt * Math.max(.1, (this.bl - v) * 3.4)); } else { this.bl = v; this.bage = this.bhold = 0; }
    S('bh', Math.round(v * come * 800), n => { $('#bfill').style.transform = `scaleX(${n / 800})`; $('#btip').style.transform = `translateX(${n / 8 - 100}%)`; }); S('blg', Math.round(this.bl * come * 800), n => $('#blag').style.transform = `scaleX(${n / 800})`); S('bw', Math.round(clamp(this.bhold / .24) * 8), n => $('#blag>u').style.opacity = n / 8);
    const down = e.state === 'stun', p = down ? clamp(e.t / 2.1) : clamp(e.poise / (e.poiseMax || 42)), C = $('#boss').classList; // while it reels the gauge winds itself up again
    S('bn', e.phase || 0, n => $('#boss').dataset.phase = n); S('bp', Math.round(p * 80), n => $('#bpoise>i').style.transform = `scaleX(${n / 80})`); S('bs', down, n => C.toggle('stun', n)); S('bk', !down && p < .34 && !e.dead, n => C.toggle('weak', n)); S('bd', !!e.dead, n => C.toggle('fallen', n));
  }
  rattle(k) { if ((this.calm ??= matchMedia('(prefers-reduced-motion:reduce)')).matches) return; const n = 7 * k, f = (x, y, r) => ({ transform: `translate(${x * n}px,${y * n}px) rotate(${r * k}deg)` }); this.jolt?.cancel(); this.jolt = $('#bbar').animate([f(0, 0, 0), f(-1, .5, -.35), f(.8, -.6, .3), f(-.5, .35, -.15), f(.25, -.1, 0), f(0, 0, 0)], { duration: 200 + 130 * k, easing: 'ease-out' }); }
  toast(t) { const b = $('#toast'); b.textContent = t; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }
  banner(h, p) { const b = $('#banner'); b.innerHTML = '<h2></h2><p></p>'; b.children[0].textContent = h; b.children[1].textContent = p; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }
  say(text, x, y, z, who = '') { const s = $('#say'); this.set('say', text || '', t => { s.classList.toggle('on', !!t); if (t) { s.textContent = t; if (who) { const b = document.createElement('b'); b.textContent = who; s.prepend(b); } } }); if (text) { const [a, b] = this.project(x, y, z); s.style.transform = `translate(${a + 14}px,${b - 40}px)`; } }
  /** What E does here. */
  prompt(a) { const e = $('#act'); this.set('act', a ? a.text : '', t => { e.classList.toggle('on', !!t); if (t) e.lastElementChild.textContent = t; }); if (a) this.set('actd', !!a.dim, d => e.classList.toggle('dim', d)); }
  talk(t) { const e = $('#talk'); e.classList.toggle('on', !!t); if (!t) return; const [n, r, p, o] = e.children; n.textContent = t.name; r.textContent = t.role; p.textContent = t.say; o.textContent = t.offer || ''; }
  /** A card for what was just picked up. */
  found(it) { const H = this.g.player.hero, d = document.createElement('div'), T = TIERS[it.tier], box = $('#found'); d.className = 't' + it.tier; d.innerHTML = `${gearIcon(it.kind, it.dye, T.trim, H, it)}<span><b>${nameOf(it, H)}</b><small>${T.name} ${SLOTS[it.kind === 'ring' ? 'ring1' : it.kind][H]}</small></span>`; box.append(d); while (box.children.length > 4) box.firstChild.remove(); d.onanimationend = () => d.remove(); }
  atlas(on) { this.big = on; $('#atlas').classList.toggle('on', !!on); if (on) this.map.atlas($('#atlas canvas'), this.g); }
  relics(own, R) { const m = {}; for (const id of own) m[id] = (m[id] || 0) + 1; $('#relics').innerHTML = Object.entries(m).map(([id, n]) => { const r = R.find(r => r.id === id); return `<span title="${r.name}">${r.svg}${n > 1 ? `<b>${n}</b>` : ''}</span>`; }).join(''); }
  draft(cards, own, cb) { const el = $('#cards'); el.innerHTML = cards.map((r, i) => { const n = own.filter(o => o === r.id).length; return `<button class="card">${r.svg}<h3>${r.name}</h3><p>${r.text}</p><small>${n ? `You carry ${n}. Press ${i + 1}` : `New relic. Press ${i + 1}`}</small></button>`; }).join(''); [...el.children].forEach((b, i) => b.onclick = () => cb(cards[i])); }
  update(dt) {
    const g = this.g, P = g.player, S = this.set.bind(this), seen = (this.out = g.state === 'title' ? (this.out || 0) + dt : 0) < .6; // nothing is painted while the title hides it
    for (const p of this.pool) { if (p.t > p.d) continue; p.t += dt; const u = p.t / p.d, [x, y] = this.project(p.x, p.y, p.z), s = p.call ? 1 + .5 * Math.max(0, 1 - u * 7) : 1 + .7 * Math.max(0, 1 - u * 6), oy = p.call ? -50 * (1 - (1 - u) ** 3) : -(p.big ? 84 : 66) * Math.sin(Math.min(1, u * 1.25) * 1.95), q = p.big ? Math.max(0, 1 - u * 2.2) * 5 * Math.sin(p.t * 88) : 0; p.b.style.transform = `translate(${x + q + p.vx * u * (p.call ? 0 : 1.5)}px,${y + oy}px) translate(-50%,-50%) scale(${s})`; p.b.style.opacity = u >= 1 ? 0 : Math.min(1, (1 - u) * 3.4); }
    S('sh', Math.ceil(P.shield || 0), v => { $('#life').classList.toggle('ward', v > 0); $('#ward').textContent = v > 0 ? '+' + v : ''; });
    { const t = g.talents, top = t.level >= TOP; S('lvl', t.level, v => $('#xp b').textContent = v); S('xp', top ? 1000 : Math.round(t.xp / need(t.level) * 1000), v => $('#xp i').style.transform = `scaleX(${v / 1000})`); S('xpt', top ? 'Highest level' : `${Math.round(t.xp)} / ${need(t.level)}`, v => $('#xp em').textContent = v); S('pts', t.points, v => { $('#xp').classList.toggle('new', v > 0); $('#xp span').innerHTML = v > 0 ? `<kbd>K</kbd>${v} talent ${v === 1 ? 'point' : 'points'}` : ''; }); S('xpp', t.pulse > .5, v => $('#xp').classList.toggle('hit', v));
      for (let i = 0; i < 2; i++) { const id = t.quick[i], e = this.ab['a' + i]; S('a' + i, id || '', v => { e.hidden = !v; if (v) { e.querySelector('.crest').innerHTML = crest(BY[v].el, i); e.querySelector('.art').innerHTML = artIcon(v); e.title = BY[v].name; } }); if (id) { const cd = g.arts.cd[id] || 0; S('ac' + i, Math.round(cd / g.arts.full(id) * 120), v => this.cool('a' + i, v / 120)); S('at' + i, cd > 0 ? Math.ceil(cd) : '', v => e.querySelector('em').textContent = v); } }
      S('dn', (g.stats.dashes || 0) + '.' + Math.min(P.spare, g.stats.dashes || 0), v => { const [n, k] = v.split('.').map(Number); $('#ab-dash u').innerHTML = n ? [...Array(n + 1)].map((_, i) => `<s class="${i <= k ? 'on' : ''}"></s>`).join('') : ''; }); }
    S('hp', Math.round(P.hp) + '/' + P.max, v => { this.life.set(clamp(P.hp / P.max)); $('#htxt').textContent = v.replace('/', ' / '); $('#life').classList.toggle('low', P.hp > 0 && P.hp < P.max * .3); });
    S('ch', Math.round(g.charge), v => { this.mana.set(v / 100); $('#ctxt').textContent = v >= 100 ? 'Ready' : v + '%'; $('#mana').classList.toggle('full', v >= 100); this.ab.ult.classList.toggle('ready', v >= 100); this.cool('ult', 1 - v / 100); });
    { const a = (P.vx - this.pv) / Math.max(dt, .004); this.pv = P.vx; this.ax = damp(this.ax, clamp(a * .012, -1, 1), 14, dt); this.life.sway(this.ax); this.mana.sway(this.ax * .85); }
    if ((this.ot += dt) > .025 && seen) { this.odd = !this.odd; if (this.odd) this.life.draw(Math.min(.1, this.ot * 2)); else { this.mana.draw(Math.min(.1, this.ot * 2)); this.flow.draw(Math.min(.1, this.ot * 2), g.charge / 100, this.mana.kind); } this.ot = 0; }
    const sg = P.sig[P.el], cd = P.elem.sigCd * g.stats.sigCd; S('sg', Math.round(sg / cd * 120), v => this.cool('sig', v / 120)); S('sgt', sg > 0 ? Math.ceil(sg) : '', v => this.ab.sig.querySelector('em').textContent = v); S('dc', Math.round(clamp(P.dashCd / (.72 * g.stats.dashCd)) * 40), v => this.cool('dash', v / 40)); this.swap = false;
    if (this.be) this.duel(dt);
    S('wave', g.wave, w => { const b = Math.floor((w - 1) / 5) * 5; $('#pips').innerHTML = [1, 2, 3, 4, 5].map(i => `<i class="${b + i <= w ? 'on ' : ''}${i === 5 ? 'boss' : ''}"></i>`).join(''); }); S('qh', g.rest ? g.place || '' : `Night ${g.wave}`, t => $('#qh').textContent = t); S('obj', g.objective, t => $('#qp').textContent = t); S('fps', g.info, t => $('#fps').textContent = t);
    S('gold', g.gear.gold, v => $('#purse span').innerHTML = coin + v); S('fresh', g.gear.fresh > 0, v => $('#purse').classList.toggle('new', v));
    if ((this.mt -= dt) <= 0 && seen) { this.mt = .05; this.map.draw(g, g.t); }
  }
}
