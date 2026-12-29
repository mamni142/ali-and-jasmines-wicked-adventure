// DOM HUD: vector icons, conic-gradient cooldowns, minimap, floating combat text, sheets.
import * as THREE from 'three/webgpu';
import { ELEMENTS } from '../combat/spells.js';
import { clamp, damp } from '../engine/util.js';
import { Orb, Flow } from './orbs.js';
import { SEAL, crest, cradle, emblem, slotIcon } from './icons.js';
import { Minimap } from './minimap.js';
import { BossBar, prime } from './bossBar.js';
import { gearIcon, coin, artIcon } from './icons.js';
import { TOP, need } from '../combat/talents.js';
import { BOOK, CLASSES } from '../combat/classes.js';
import { TIERS, SLOTS, nameOf } from '../combat/loot.js';
import { CHARMS } from '../combat/hoard.js';
import { RouteMap } from './route.js';
import { glyph } from './signs.js';
import { token } from './tokens.js';
import { Plaques } from './plaques.js';
const $ = s => document.querySelector(s);
export class HUD {
  constructor(game) {
    this.g = game; this.v = new THREE.Vector3(); $('#life').insertAdjacentHTML('beforeend', cradle(0)); $('#mana').insertAdjacentHTML('beforeend', cradle(1)); this.life = new Orb($('#life canvas'), 'blood'); this.mana = new Orb($('#mana canvas'), 'fire'); this.flow = new Flow($('#flow')); this.pv = 0; this.ax = 0; this.ot = 0;
    $('#row').innerHTML = CLASSES.map((e, i) => `<div class="el" style="--c:${e.css}" title="${e.name}">${SEAL}<span class="art">${emblem(e.el)}</span></div>`).join('');
    $('#slots').innerHTML = [['prim', 'LMB'], ['sig', 'RMB'], ['a0', 'Q'], ['a1', 'E'], ['a2', 'R'], ['ult', 'F'], ['dash', 'Space']].map(([k, t]) => `<div class="ab" id="ab-${k}"><span class="crest"></span><span class="art"></span><i></i><em></em><span class="key">${t}</span></div>`).join(''); $('#ab-dash').insertAdjacentHTML('beforeend', '<u></u>');
    this.els = [...document.querySelectorAll('.el')]; this.ab = Object.fromEntries(['prim', 'sig', 'dash', 'ult', 'a0', 'a1', 'a2'].map(k => [k, $('#ab-' + k)])); this.pool = [...Array(44)].map(() => { const b = document.createElement('b'); $('#float').append(b); return { b, t: 9, d: 1 }; }); this.pi = 0; this.cache = {}; this.mt = 0;
    this.bar = new BossBar($('#boss'), game.sound); this.map = new Minimap($('#map'), game.world); this.map.ways = game.world.route.ways; this.route = new RouteMap(game);
    this.element(game.talents?.c || 0);
  }
  set(k, v, fn) { if (this.cache[k] !== v) { this.cache[k] = v; fn(v); } }
  element(i) { this.els.forEach((e, k) => e.classList.toggle('on', k === i)); const e = ELEMENTS[i]; document.documentElement.style.setProperty('--accent', e.css); for (const k of ['prim', 'sig', 'dash', 'ult']) { this.ab[k].querySelector('.crest').innerHTML = crest(e.id, k === 'sig' || k === 'ult' ? 1 : 0); this.ab[k].querySelector('.art').innerHTML = slotIcon[k](e.id); this.ab[k].title = e[k]; } $('#row').dataset.el = e.id; this.mana.kind = e.id; this.swap = true; this.living(); }
  /** Which spell lies under which key, for the forge that films them. */
  living() { const g = this.g; if (!g?.arts || !g.show) return; const n = this.els.findIndex(e => e.classList.contains('on')), w = {}; for (const k of ['prim', 'sig', 'ult', 'dash']) w[k] = [k + n, n]; for (let i = 0; i < 3; i++) { const id = g.arts.get(i); w['a' + i] = [id || '', id ? Math.max(0, ELEMENTS.findIndex(x => x.id === BOOK[id].el)) : n]; } g.show.schools.gems.dress(w); }
  /** Cooldown sweep, and a flash of gold the moment it is ready again (not when the element was merely swapped). */
  cool(k, v) { const e = this.ab[k]; e.style.setProperty('--cd', v); if (v <= 0 && e.cd > 0 && !this.swap) { e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash'); } e.cd = v; }
  deny(k) { const e = this.ab[k]; e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); }
  project(x, y, z) { const v = this.v.set(x, y, z).project(this.g.rig.cam); return [(v.x * .5 + .5) * innerWidth, (-v.y * .5 + .5) * innerHeight]; }
  float(x, y, z, txt, color, cls, d) { const p = this.pool[this.pi = (this.pi + 1) % this.pool.length], call = cls.startsWith('call'); Object.assign(p, { x: x + (call ? 0 : (Math.random() - .5) * .5), y, z, t: 0, d, vx: (Math.random() - .5) * 46, call, big: cls === 'crit' || cls === 'burst' || cls.includes('combo') }); p.b.textContent = txt; p.b.className = cls; p.b.style.color = color; return p; }
  /** Damage hops away from the blow in an arc; what counts double is gold, larger, and trembles. */
  number(x, y, z, n, color, crit, dot, dir) { const own = color === '#ff6b6b', p = this.float(x, y, z, crit === 2 && !own ? n.toLocaleString('en') : crit && !own ? n + '!' : n, crit === 2 ? '' : color, own && crit ? 'crit' : crit === 2 ? 'burst' : crit ? 'crit' : dot ? 'dot' : '', crit === 2 ? 1.3 : crit ? 1 : .75); if (dir !== undefined && !dot) p.vx = (Math.sign(dir) || 1) * (30 + Math.random() * 46); }
  callout(x, y, z, t, color, kind = '') { this.float(x, y, z, t, color, 'call' + (kind && ' ' + kind), kind === 'small' ? .9 : 1.25); }
  /** The bar of a great foe, or none. */
  boss(e) { this.be = e; e ? this.bar.open(e) : this.bar.close(); }
  toast(t) { const b = $('#toast'); b.textContent = t; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }
  banner(h, p) { const b = $('#banner'); b.innerHTML = '<h2></h2><p></p>'; b.children[0].textContent = h; b.children[1].textContent = p; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }
  say(text, x, y, z, who = '') { const s = $('#say'); this.set('say', text || '', t => { s.classList.toggle('on', !!t); if (t) { s.replaceChildren(this.said = document.createElement('span'), this.rest = document.createElement('i')); this.rest.textContent = t; this.spoke = { t, n: 0, at: performance.now(), f: 230 + [...(who || 'Tobb')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) % 310 }; if (who) { const b = document.createElement('b'); b.textContent = who; s.prepend(b); } } }); const V = this.spoke; if (text && V && V.n < V.t.length) { /* letter by letter, a soft note to every third */ const n = Math.min(V.t.length, (performance.now() - V.at) * .044 | 0); if (n > V.n) { if ((n / 3 | 0) > (V.n / 3 | 0) && /[a-z]/i.test(V.t[n - 1])) { const f = V.f * [1, 1.122, 1.26, 1.498, .891][V.t.charCodeAt(n - 1) % 5]; this.g.sound.tone(f, f * .97, .085, .022, { type: 'triangle', a: .012, wet: .25 }); } V.n = n; this.said.textContent = V.t.slice(0, n); this.rest.textContent = V.t.slice(n); } } if (text) { const [a, b] = this.project(x, y, z); s.style.transform = `translate(${a + 14}px,${b - 40}px)`; } }
  /** What E does here. */
  prompt(a) { const e = $('#act'); this.set('act', a ? a.text : '', t => { e.classList.toggle('on', !!t); if (t) e.lastElementChild.textContent = t; }); if (a) this.set('actd', !!a.dim, d => e.classList.toggle('dim', d)); }
  talk(t) { const e = $('#talk'); e.classList.toggle('on', !!t); if (!t) return; const [n, r, p, o] = e.children; n.textContent = t.name; r.textContent = t.role; p.textContent = t.say; o.textContent = t.offer || ''; }
  /** A card for what was just picked up. */
  found(it) { const H = this.g.player.hero, d = document.createElement('div'), T = TIERS[it.tier], box = $('#found'); d.className = 't' + it.tier; d.innerHTML = `${gearIcon(it.kind, it.dye, T.trim, H, it)}<span><b>${nameOf(it, H)}</b><small>${T.name} ${SLOTS[it.kind === 'ring' ? 'ring1' : it.kind][H]}</small></span>`; box.append(d); while (box.children.length > 4) box.firstChild.remove(); d.onanimationend = () => d.remove(); }
  atlas(on) { if (on) this.route.toggle(false); if (!!on !== !!this.big) this.g?.sound.play('parchment', .1, on ? 0 : 1); this.big = on; $('#atlas').classList.toggle('on', !!on); if (on) { this.map.open($('#atlas canvas'), this.g); this.map.atlas($('#atlas canvas'), this.g); } }
  brew(b) { let e = $('#brew'); if (!e) { e = document.createElement('div'); e.id = 'brew'; $('#quest').append(e); } e.classList.toggle('on', !!b); if (b) { e.style.setProperty('--c', b.c); e.innerHTML = glyph(b.icon, 24) + `<span>${b.name}. ${b.gain}</span>`; } }
  relics(own, R) { const m = {}; for (const id of own) m[id] = (m[id] || 0) + 1; $('#relics').innerHTML = Object.entries(m).map(([id, n]) => { const r = R.find(r => r.id === id); return `<span title="${r.name}">${r.svg}${n > 1 ? `<b>${n}</b>` : ''}</span>`; }).join(''); }
  draft(cards, own, cb) { this.plaques ||= new Plaques(this.g); this.plaques.deal(cards, own, cb); }
  update(dt) {
    this.route.update(dt); const g = this.g, P = g.player, S = this.set.bind(this), seen = (this.out = g.state === 'title' ? (this.out || 0) + dt : 0) < .6; // nothing is painted while the title hides it
    for (const p of this.pool) { if (p.t > p.d) continue; p.t += dt; const u = p.t / p.d, [x, y] = this.project(p.x, p.y, p.z), s = p.call ? 1 + .5 * Math.max(0, 1 - u * 7) : 1 + .7 * Math.max(0, 1 - u * 6), oy = p.call ? -50 * (1 - (1 - u) ** 3) : -(p.big ? 84 : 66) * Math.sin(Math.min(1, u * 1.25) * 1.95), q = p.big ? Math.max(0, 1 - u * 2.2) * 5 * Math.sin(p.t * 88) : 0; p.b.style.transform = `translate(${x + q + p.vx * u * (p.call ? 0 : 1.5)}px,${y + oy}px) translate(-50%,-50%) scale(${s})`; p.b.style.opacity = u >= 1 ? 0 : Math.min(1, (1 - u) * 3.4); }
    S('sh', Math.ceil(P.shield || 0), v => { $('#life').classList.toggle('ward', v > 0); $('#ward').textContent = v > 0 ? '+' + v : ''; });
    { const t = g.talents, top = t.level >= TOP; S('lvl', t.level, v => $('#xp b').textContent = v); S('xp', top ? 1000 : Math.round(t.xp / need(t.level) * 1000), v => $('#xp i').style.transform = `scaleX(${v / 1000})`); S('xpt', top ? 'Highest level' : `${Math.round(t.xp)} / ${need(t.level)}`, v => $('#xp em').textContent = v); S('pts', t.points, v => { $('#xp').classList.toggle('new', v > 0); $('#xp span').innerHTML = v > 0 ? `<kbd>K</kbd>${v} talent ${v === 1 ? 'point' : 'points'}` : ''; }); S('xpp', t.pulse > .5, v => $('#xp').classList.toggle('hit', v));
      for (let i = 0; i < 3; i++) { const id = g.arts.get(i), e = this.ab['a' + i]; S('a' + i, id || '-' + P.elem.id, v => { const b = BOOK[v]; e.classList.toggle('bare', !b); this.living(); e.querySelector('.crest').innerHTML = crest(P.elem.id, i % 2); e.querySelector('.art').innerHTML = b ? artIcon(v, b.el) : ''; e.title = b ? b.name : 'No spell here yet. Press K'; }); if (id) { const cd = g.arts.cd[id] || 0; S('ac' + i, Math.round(cd / g.arts.full(id) * 120), v => this.cool('a' + i, v / 120)); S('at' + i, cd > 0 ? Math.ceil(cd) : '', v => e.querySelector('em').textContent = v); } else this.cool('a' + i, 0); }
      S('dn', (g.stats.dashes || 0) + '.' + Math.min(P.spare, g.stats.dashes || 0), v => { const [n, k] = v.split('.').map(Number); $('#ab-dash u').innerHTML = n ? [...Array(n + 1)].map((_, i) => `<s class="${i <= k ? 'on' : ''}"></s>`).join('') : ''; }); }
    S('hp', Math.round(P.hp) + '/' + P.max, v => { this.life.set(clamp(P.hp / P.max)); $('#htxt').textContent = v.replace('/', ' / '); $('#life').classList.toggle('low', P.hp > 0 && P.hp < P.max * .3); });
    S('ch', Math.round(g.charge), v => { this.mana.set(v / 100); $('#ctxt').textContent = v >= 100 ? 'Ready' : v + '%'; $('#mana').classList.toggle('full', v >= 100); this.ab.ult.classList.toggle('ready', v >= 100); this.cool('ult', 1 - v / 100); });
    { const a = (P.vx - this.pv) / Math.max(dt, .004); this.pv = P.vx; this.ax = damp(this.ax, clamp(a * .012, -1, 1), 14, dt); this.life.sway(this.ax); this.mana.sway(this.ax * .85); }
    if ((this.ot += dt) > .025 && seen) { this.odd = !this.odd; if (this.odd) this.life.draw(Math.min(.1, this.ot * 2)); else { this.mana.draw(Math.min(.1, this.ot * 2)); this.flow.draw(Math.min(.1, this.ot * 2), g.charge / 100, this.mana.kind); } this.ot = 0; }
    const sg = P.sig[P.el], cd = P.elem.sigCd * g.stats.sigCd * g.hoard.swift('sig'); S('sg', Math.round(sg / cd * 120), v => this.cool('sig', v / 120)); S('sgt', sg > 0 ? Math.ceil(sg) : '', v => this.ab.sig.querySelector('em').textContent = v); S('dc', Math.round(clamp(P.dashCd / (.72 * g.stats.dashCd)) * 40), v => this.cool('dash', v / 40)); this.swap = false;
    if (this.be) this.bar.step(dt); else if (!this.forged && g.state === 'play') { this.forged = true; /* the heavy pieces are worked in a quiet moment, long before a great foe stands there */ setTimeout(() => (globalThis.requestIdleCallback || setTimeout)(() => prime('autumn'), { timeout: 4000 }), 2500); }
    S('wave', g.wave, w => { const b = Math.floor((w - 1) / 5) * 5; $('#pips').innerHTML = [1, 2, 3, 4, 5].map(i => `<i class="${b + i <= w ? 'on ' : ''}${i === 5 ? 'boss' : ''}"></i>`).join(''); }); S('qh', g.rest ? g.place || '' : `Night ${g.wave}`, t => $('#qh').textContent = t); S('obj', g.objective, t => $('#qp').textContent = t); S('fps', g.info, t => $('#fps').textContent = t);
    S('charms', g.hoard.charms.join(), v => { let e = $('#charms'); if (!e) { e = document.createElement('div'); e.id = 'charms'; $('#quest').append(e); } e.innerHTML = (v ? v.split(',') : []).map(k => `<span class="${CHARMS[k].cursed ? 'cursed' : ''}" style="--c:${CHARMS[k].c}" title="${CHARMS[k].name}: ${CHARMS[k].text}">${token(CHARMS[k].icon, CHARMS[k].c, 36)}</span>`).join(''); });
    S('gold', g.gear.gold, v => $('#purse span').innerHTML = coin + v); S('fresh', g.gear.fresh > 0, v => $('#purse').classList.toggle('new', v));
    if ((this.mt -= dt) <= 0 && seen) { this.mt = Math.max(0, this.mt + .032); this.big ? this.map.atlas($('#atlas canvas'), g) : this.map.draw(g, g.t); }
  }
}
