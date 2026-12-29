// [J] The Delver's Chronicle: every deep place and every old power, each of its masters on a turning plinth, alive, with what to know about it and what it leaves behind. A weapon one points at is laid in one's own hands.
import * as THREE from 'three/webgpu';
import { abs, atan, dot, float, fract, length, mix, renderOutput, sin, smoothstep, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { DUNGEONS } from '../world/dungeons.js';
import { HALLS, hallOf } from '../combat/halls.js';
import { CAT } from '../combat/catalogue.js';
import { TIERS, SETS, roll, nameOf, useful } from '../combat/loot.js';
import { handsOf, staveOf } from '../characters/staveOf.js';
import { LiveRig } from '../characters/rigAnimator.js';
import { gearIcon } from './icons.js';
import { sheet, esc } from './sheet.js';
import { VIEW } from './crest.js';
import { TAU, clamp, damp, smooth } from '../engine/util.js';

const LAYER = 6, AT = { x: 120, y: 46, z: 0 }, W = 960, H = 900, OLD = { id: 'old', name: 'The Old Powers', line: 'Seven who were here before the roads.' }, WHERE = { foundry: 'In the Emberwoods, far to the west', vaults: 'On the northern snows, under the mountain', hour: 'In the Astral Ruins, far to the east' }, CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const HUE = { foundry: [1, .42, .1], vaults: [.35, .65, 1], hour: [.65, .4, 1], autumn: [1, .4, .1], frost: [.35, .75, 1], storm: [.4, .5, 1], astral: [.75, .35, 1], tide: [.2, .9, .8], gild: [1, .7, .25], peak: [.45, .8, 1] };
/** Who is wider than tall, or carries something longer than themselves. */
const FIT = { skarn: 7.6, ansa: 6.4, volgrim: 6.1, peak: 7.4, vesperin: 6, nerezza: 5.8 };
export class Journal {
  constructor(g) {
    this.g = g; this.age = 0; this.p = 0; this.b = 0; this.tab = 0; this.pick = -1; this.yaw = -.35; this.spin = .22; this.zoom = 1; this.items = new Map(); this.hero = new Map(); this.shown = null; const e = this.el = document.createElement('section'); e.id = 'journal'; e.setAttribute('aria-label', "The Delver's Chronicle");
    e.innerHTML = `<header><div><h2>The Delver's Chronicle</h2><p></p></div><nav role="tablist" aria-label="Places"></nav><button class="shut" aria-label="Close">Close</button></header><div class="spread"><ol role="listbox" aria-label="Masters"></ol><div class="plinth"><canvas width="${W}" height="${H}" aria-label="The master, in the round. Drag to turn."></canvas><i class="wait"></i><button class="unhand" hidden></button><div class="who"><h3></h3><p></p></div><div class="acts" role="group" aria-label="Watch it move"></div></div><article><div class="leafs" role="tablist"><button role="tab">The tale</button><button role="tab">The spoils</button></div><div class="page"></div></article></div>`; document.body.append(e); this.q = s => e.querySelector(s); this.c = this.q('canvas');
    this.places = [...DUNGEONS, OLD]; this.q('nav').innerHTML = this.places.map((D, i) => `<button role="tab" data-p="${i}" style="--c:rgb(${(HUE[D.id] || [1, .8, .45]).map(v => v * 255 | 0)})">${VIEW[D.id] ? `<svg viewBox="130 130 940 290" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${VIEW[D.id][2]}</svg>` : '<svg viewBox="0 0 100 46" aria-hidden="true"><path fill="#e8b85a" d="M50 5 55 17 68 18 58 26 61 39 50 32 39 39 42 26 32 18 45 17Z"/></svg>'}<b>${D.name}</b><small>${D.need ? `From level ${D.need}` : 'Under the open sky'}</small></button>`).join('');
    e.addEventListener('click', v => { const t = v.target.closest('button,li'); if (!t) return; const d = t.dataset; if (t.className === 'shut') return this.toggle(false); if (d.p) this.place(+d.p); else if (d.b) this.master(+d.b); else if (d.m) this.act(+d.m); else if (d.i) this.look(+d.i); else if (t.classList.contains('unhand')) this.look(-1); else if (t.parentNode.className === 'leafs') { this.tab = [...t.parentNode.children].indexOf(t); g.sound.play('ui'); this.page(); } });
    e.addEventListener('pointerover', v => { const t = v.target.closest('[data-i]'); if (t && v.pointerType === 'mouse') this.detail(+t.dataset.i); });
    let at = null; this.c.addEventListener('pointerdown', v => { at = [v.clientX, this.yaw]; this.held = true; this.c.setPointerCapture(v.pointerId); }); this.c.addEventListener('pointermove', v => { if (at) { const w = at[1] + (v.clientX - at[0]) * .009; this.spin = clamp((w - this.yaw) * 30, -6, 6); this.yaw = w; } }); for (const k of ['pointerup', 'pointercancel']) this.c.addEventListener(k, () => { at = null; this.held = false; }); this.c.addEventListener('wheel', v => { v.preventDefault(); this.zoom = clamp(this.zoom + v.deltaY * .0008, .62, 1.25); }, { passive: false });
  }
  get D() { return this.places[this.p]; }
  /** The masters of a place, as HALLS counts them. */
  get L() { return this.D === OLD ? HALLS.map((h, i) => i).filter(i => !HALLS[i].key) : this.D.bosses.map(b => hallOf(b.key)); }
  get h() { return HALLS[this.L[this.b]]; }
  toggle(on, key) {
    const g = this.g; if (on) { if (g.state !== 'play' || g.player.dead) return; if (g.duel) { g.sound.play('deny'); return g.hud.toast('No time to read'); } if (!g.warm?.done) return g.hud.toast('The ink is still wet. A moment'); this.age = 0; g.setMode('journal'); g.enemies.guard.sleep(); g.sound.play('take'); g.sound.play('chime', .1, .5); const D = g.world.instance?.D; if (key) { const i = this.places.findIndex(p => p.bosses?.some(b => b.key === key)); this.p = i < 0 ? 3 : i; } else if (D) this.p = DUNGEONS.indexOf(D); this.b = Math.max(0, key ? this.L.indexOf(hallOf(key)) : D ? Math.max(0, g.world.instance.down().indexOf(false)) : this.b); this.place(this.p, this.b); this.q('nav button.on').focus({ preventScroll: true }); }
    else if (g.state === 'journal') { this.leave(); g.sound.play('ui'); g.setMode('play'); document.querySelector('#view').focus({ preventScroll: true }); }
  }
  key(c) {
    const n = this.L.length; if (c === 'KeyJ' || c === 'Escape') this.pick >= 0 && c === 'Escape' ? this.look(-1) : this.toggle(false); else if (c === 'ArrowLeft' || c === 'KeyA') this.place((this.p + this.places.length - 1) % this.places.length); else if (c === 'ArrowRight' || c === 'KeyD') this.place((this.p + 1) % this.places.length); else if (c === 'ArrowUp' || c === 'KeyW') this.master((this.b + n - 1) % n); else if (c === 'ArrowDown' || c === 'KeyS') this.master((this.b + 1) % n); else if (c === 'Digit1' || c === 'Digit2') { this.tab = +c[5] - 1; this.page(); } else return false; return true;
  }
  place(i, b = 0) {
    this.p = i; const D = this.D, g = this.g, I = g.world.instance, k = I.book, own = D !== OLD, e = this.el; g.sound.play('ui'); const c = HUE[D.id] || [1, .8, .45]; e.style.setProperty('--c', `rgb(${c.map(v => v * 255 | 0)})`); e.querySelectorAll('nav button').forEach((t, j) => { t.classList.toggle('on', j === i); t.setAttribute('aria-selected', j === i); });
    const T = k.best[D.id]; this.q('header p').textContent = own ? `${WHERE[D.id]}. ${D.size}, ${D.time}.${k.runs[D.id] ? ` Cleared ${k.runs[D.id]} ${k.runs[D.id] === 1 ? 'time' : 'times'}${T ? `, best ${Math.floor(T / 60)}:${String(T % 60).padStart(2, '0')}` : ''}.` : ' Not cleared yet.'}` : D.line;
    this.q('ol').innerHTML = this.L.map((n, j) => { const h = HALLS[n], won = h.key ? k.kills[h.key] : g.enemies.guard.won[n]; return `<li role="option" tabindex="0" data-b="${j}" style="--n:${j};--h:#${h.c.toString(16).padStart(6, '0')}"><i>${h.last || h.id === 'peak' ? '<svg viewBox="0 0 24 24"><path d="M3 18 2 7l5.500 4L12 4l4.500 7L22 7l-1 11Z"/></svg>' : j + 1}</i><span><b>${esc(this.name(h))}</b><small>${won ? h.key ? `Defeated ${won} ${won === 1 ? 'time' : 'times'}` : 'At rest' : 'Not yet met in battle'}</small></span></li>`; }).join(''); this.master(b);
  }
  name(h) { return h.key ? h.name : this.g.enemies.guard.who(h).name; }
  master(j) {
    this.b = j; const g = this.g, h = this.h, B = g.enemies.guard, w = B.who(h); g.sound.play('ui', .05); this.el.querySelectorAll('ol li').forEach((t, i) => { t.classList.toggle('on', i === j); t.setAttribute('aria-selected', i === j); if (i === j) t.scrollIntoView({ block: 'nearest' }); });
    this.q('.who h3').textContent = w.name; this.q('.who p').textContent = w.title; const M = h.b ? h.b.moves.map(m => m[0]) : ['Watch it strike', 'Watch it rage']; this.q('.acts').innerHTML = M.map((m, i) => `<button data-m="${i}">${esc(m)}</button>`).join(''); this.pick = -1; this.q('.unhand').hidden = true; this.el.classList.remove('arms'); this.page(); this.stage(HALLS.indexOf(h));
  }
  /** What it can leave: made once for the level one has, so that the page and the numbers stay put. */
  loot() {
    const h = this.h, lvl = this.g.talents.level || 1, key = `${h.key || h.id}|${lvl}|${this.g.talents.c}`; let L = this.items.get(key); if (L) return L; const of = h.key || h.id; L = Object.values(CAT).filter(c => c.of === of).map(c => ({ ...roll({ lvl, tier: c.tier, uniq: c.id }), own: useful(c.id) })); if (h.deep) { const s = h.deep.sets[0]; for (const kind of ['staff', 'hat', 'cloak', 'boots']) L.push({ ...roll({ lvl, tier: 3, set: s, kind }), own: true }); } L.sort((a, b) => b.own - a.own || !!a.set - !!b.set || b.tier - a.tier); this.items.set(key, L); return L;
  }
  page() {
    const h = this.h, D = this.D, e = this.q('.page'), w = this.g.enemies.guard.who(h); this.el.querySelectorAll('.leafs button').forEach((t, i) => { t.classList.toggle('on', i === this.tab); t.setAttribute('aria-selected', i === this.tab); }); e.scrollTop = 0;
    if (!this.tab) { e.innerHTML = `<p class="lore">${esc(h.hint || w.lines[0])}</p>${h.b ? `<h4>How it fights</h4><dl>${h.b.moves.map(([a, b], i) => `<div data-m="${i}"><dt><button data-m="${i}">${esc(a)}</button></dt><dd>${esc(b)}</dd></div>`).join('')}</dl><h4>About the place</h4>${D.lore.map(t => `<p>${esc(t)}</p>`).join('')}<ul>${D.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : `<h4>What it says</h4>${w.lines.map(t => `<p>${esc(t)}</p>`).join('')}`}`; return; }
    const L = this.loot(), H = this.g.player.hero; e.innerHTML = `<p>${h.b ? `Always leaves something with its own name on it${h.last ? ', and a piece of the regalia' : '. Every other time, a piece of the regalia too'}.` : 'A rare piece for certain, an epic one when luck allows.'} Point at a piece to compare it, press a weapon to hold it.</p><div class="spoils">${L.map((it, i) => `<button data-i="${i}" class="t${it.tier}${it.own ? '' : ' other'}" aria-label="${esc(nameOf(it, H))}">${gearIcon(it.kind, it.dye, TIERS[it.tier].trim, H, it)}${it.set ? '<u></u>' : ''}</button>`).join('')}</div><div class="detail" aria-live="polite"></div>`; this.at = -1; this.detail(0);
  }
  detail(i) {
    const it = this.loot()[i], el = this.q('.detail'); if (!it || !el || i === this.at) return; this.at = i; this.el.querySelectorAll('.spoils button').forEach((t, j) => t.classList.toggle('on', j === i)); el.className = `detail t${it.tier}`; el.innerHTML = sheet(this.g, it, handsOf(it) ? `<button class="hold" data-i="${i}">Hold it</button>` : '');
  }
  /** A weapon goes into the hands it was made for. */
  look(i) {
    const it = i < 0 ? null : this.loot()[i]; if (i >= 0) this.detail(i); if (it && !handsOf(it)) return; this.pick = i; this.g.sound.play(it ? 'equip' : 'ui'); this.el.classList.toggle('arms', !!it); const k = this.q('.unhand'); k.hidden = !it; k.textContent = `Back to ${this.name(this.h)}`; if (!it) { const w = this.g.enemies.guard.who(this.h); this.q('.who h3').textContent = w.name; this.q('.who p').textContent = w.title; return this.stage(HALLS.indexOf(this.h)); }
    this.q('.who h3').textContent = nameOf(it, this.g.player.hero); this.q('.who p').textContent = CAT[it.uniq]?.lore || SETS[it.set]?.name || ''; const h = handsOf(it), H = h === 'sword' ? 2 : h === 'hammer' ? 3 : Math.min(this.g.player.hero, 1); this.stage('h' + (H > 1 || this.g.player.hero < 2 ? H : 0), it);
  }

  /* ---------- the plinth ---------- */
  make() {
    if (this.rt) return; const g = this.g; this.rt = g.pass.renderTarget.clone(); this.rt.setSize(W, H); this.cam = new THREE.PerspectiveCamera(26, W / H, .5, 40); this.cam.layers.set(LAYER); g.scene.traverse(o => { if (o.isLight) o.layers.enable(LAYER); }); this.foot = g.world.heights.plinth(); this.foot.layers.set(LAYER); this.foot.position.set(AT.x, AT.y, AT.z); g.scene.add(this.foot);
    const src = texture(this.rt.texture), at = src.sample(uv()), u = this.u = { t: uniform(0), c: uniform(new THREE.Vector3(1, .6, .2)), k: uniform(0) }, p = uv().sub(vec2(.5, .44)).mul(vec2(2.13, -2)), q = length(p), an = atan(p.y, p.x), ray = smoothstep(.25, .9, abs(fract(an.div(TAU).mul(14).add(u.t.mul(.02))).sub(.5)).mul(2)), ray2 = smoothstep(.3, .9, abs(fract(an.div(TAU).mul(9).sub(u.t.mul(.013))).sub(.5)).mul(2));
    const halo = smoothstep(.022, 0, abs(q.sub(.74))).mul(.5).add(smoothstep(.008, 0, abs(q.sub(.8))).mul(.7)).add(smoothstep(.028, 0, abs(q.sub(.77))).mul(smoothstep(.3, .1, abs(fract(an.div(TAU).mul(36).add(u.t.mul(.01))).sub(.5)))).mul(.55)); const back = u.c.mul(smoothstep(1.05, 0, q).pow(1.6).mul(ray.mul(.22).add(ray2.mul(.2)).add(.34))).add(vec3(.95, .6, .22).mul(halo).mul(.2)).add(vec3(.012, .008, .02)).mul(sin(u.t.mul(.8)).mul(.05).add(1));
    let bloom = vec3(0); for (let i = 0; i < 16; i++) { const r = .006 + .04 * Math.sqrt(i / 16), t = i * 2.4; bloom = bloom.add(src.sample(uv().add(vec2(Math.cos(t) * r, Math.sin(t) * r * 1.07))).rgb.sub(1).clamp(0, 2.5)); }
    const lit = renderOutput(vec4(mix(back, at.rgb, at.a.clamp(0, 1)).add(bloom.mul(.05)), 1), THREE.ACESFilmicToneMapping, THREE.SRGBColorSpace).rgb, m = new THREE.NodeMaterial(); m.depthTest = m.depthWrite = false; m.fragmentNode = vec4(mix(vec3(dot(lit, vec3(.3, .59, .11))), lit, float(1.1)).mul(u.k), 1); this.quad = new THREE.QuadMesh(m);
  }
  /** Somebody steps up; the first time their body has to be learnt, off the clock. */
  async stage(k, it) {
    const g = this.g, id = this.turn = (this.turn || 0) + 1; this.make(); this.el.classList.add('busy'); this.fade = 0; await new Promise(r => setTimeout(r, 130)); if (id !== this.turn) return; let r;
    if (typeof k === 'number') r = g.enemies.guard.body(k); else { const i = +k[1]; r = this.hero.get(i); if (!r) { this.hero.set(i, r = new LiveRig(g.player.heroes[i].rig.rig, g.scene, { scale: 1.12, ghosts: 1 })); r.mesh.visible = r.line.visible = false; } r.wear({ staff: { m: staveOf(it), cloth: it.dye, trim: TIERS[it.tier].trim, tier: it.tier, el: it.el } }); r.arm(staveOf(it)); }
    for (const m of [r.mesh, r.line, r.staff]) if (m) m.layers.set(LAYER); const S = { k, r, hero: typeof k === 'string' ? +k[1] : -1, h: typeof k === 'number' ? g.enemies.guard.who(HALLS[k]) : null, key: k + (r.armed || ''), t: 0 }; this.seen ||= new Set();
    if (!this.seen.has(S.key)) { this.seen.add(S.key); const was = r.mesh.visible; r.mesh.visible = r.line.visible = true; if (r.staff) r.staff.visible = true; this.pose(S, .016); try { const R = g.renderer, T = R.getRenderTarget(), mrt = R.getMRT(); R.setMRT(null); R.setRenderTarget(this.rt); const w = R.compileAsync(g.scene, this.cam); R.setRenderTarget(T); R.setMRT(mrt); await w; } catch (e) { console.warn('[journal]', e); } if (id !== this.turn) { if (this.now?.r !== r) this.off(S, was); return; } }
    if (this.now && this.now.r !== r) this.off(this.now); this.now = S; r.visible = true; r.mesh.visible = r.line.visible = true; if (r.staff) r.staff.visible = true; r.cloth?.snap(); this.move = null; this.next = 1.6; this.nth = 0; this.yaw = S.hero < 0 ? -.35 : -.5; this.spin = .22; this.el.classList.remove('busy');
  }
  /** Back into the world they came from. */
  off(S) { const r = S.r; for (const m of [r.mesh, r.line, r.staff]) if (m) m.layers.set(0); r.visible = false; r.mesh.visible = r.line.visible = false; if (r.staff) r.staff.visible = false; r.u.sq.value.set(1, 1, 1); }
  leave() { this.turn = (this.turn || 0) + 1; if (this.now) this.off(this.now); this.now = null; if (this.foot) this.foot.visible = false; }
  act(i) { const S = this.now; if (this.pick >= 0) { this.look(-1); return; } if (!S?.h) return; const M = this.g.enemies.guard.moves, L = S.h.set, a = L[i % L.length]; this.move = { a, g: M[a].g, W: Math.max(.6, M[a].w), H: Math.min(1.3, M[a].h + .15), R: M[a].r + .2, t: 0 }; this.next = 2.4; this.nth = i + 1; this.el.querySelectorAll('.acts button').forEach((t, j) => t.classList.toggle('on', j === i)); }
  pose(S, dt) {
    const g = this.g, r = S.r, t = S.t += dt; r.yaw = this.yaw; r.u.pos.value.set(AT.x, AT.y + (S.h ? .02 : .02), AT.z);
    if (S.h) {
      const M = this.move, u = { wind: 0, hit: 0, rest: 0 }; let on = null; if (M) { M.t += dt; on = M.g; const q = M.t; u.wind = clamp(q / M.W); if (q > M.W && !M.hit) { M.hit = true; g.sound.play('slam', .1, .45); this.jolt = 1; } if (q > M.W) u.hit = clamp((q - M.W) / .14); if (q > M.W + M.H) u.rest = clamp((q - M.W - M.H) / M.R); if (q > M.W + M.H + M.R) { this.move = null; this.el.querySelectorAll('.acts .on').forEach(b => b.classList.remove('on')); } } else if ((this.next -= dt) < 0 && !CALM) { this.act(this.nth % (this.h.b?.moves.length || 2)); this.next = 2.8; }
      S.h.pose(r.pose.reset(), { t, spd: 0, ph: 0, look: Math.sin(t * .4) * .2, cx: Math.sin(t * 1.1) * .03, cz: 0, act: on, u, rage: 0, aura: 0, orb: t * .6, hurt: 0, dead: 0 }); r.u.flare.value = damp(r.u.flare.value, on && !u.hit ? u.wind ** 2 * .5 : 0, 7, dt); r.u.fx.value.set(0, 0, 0, 1);
    } else { const z = { show: 1 + S.hero, lev: 0, t, spd: 0, ph: 0, atk: 9, kind: 0, dash: 0, hurt: 0, dead: 0, hx: 0, hz: 0, cx: 0, cz: 0, tx: 0, fx: 0, fz: 0, look: Math.sin(t * .43) * .14, twist: 0, tor: 0, hr: Math.sin(t * 1.1) * .03, hs: Math.sin(t * .9) * .03, cw: 0, cv: 0, fl: 0, kx: 0, kz: 0, hy: 0, hv: 0, hb: 0, piv: 0, pd: 1, bank: 0, tilt: 0, acc: 0, gest: 0, gk: 0, gu: 0 }; g.player.heroes[S.hero].pose(r.pose.reset(), z); r.u.fx.value.set(0, 0, 0, 1); }
    r.update(dt);
  }
  /** While the book is open the world waits, and all the light there is falls on the plinth. */
  draw(dt) {
    const g = this.g, S = this.now; if (g.state !== 'journal') return; this.age += dt; if (!S || this.age < .25) return; const renderer = g.renderer, scene = g.scene, busy = this.el.classList.contains('busy'); this.fade = damp(this.fade || 0, busy ? 0 : 1, 7, dt); if (!this.held) { this.spin = damp(this.spin, CALM ? 0 : .22, 1.6, dt); this.yaw = (this.yaw + this.spin * dt) % TAU; } this.jolt = damp(this.jolt || 0, 0, 7, dt); this.pose(S, dt);
    const top = S.h ? FIT[this.h.key || this.h.id] || Math.max(3.4, S.h.h + .5) : 2.5, u = this.cam, a = .3, d = top * (S.h ? 3.05 : 2.7) * this.zoom, y = AT.y + top * (.42 + (1 - this.zoom) * .25), jx = Math.sin(this.age * 70) * this.jolt * .05; u.position.set(AT.x + jx, y + Math.sin(a) * d, AT.z + Math.cos(a) * d); u.lookAt(AT.x + jx, y, AT.z); u.updateMatrixWorld(); this.foot.visible = true; this.foot.scale.setScalar(S.h ? 1 : .55); this.foot.rotation.y = this.yaw * .35;
    const [K, Q] = g.fx.lights, s0 = [K, Q].map(l => [l.l.position.clone(), l.l.color.clone(), l.l.intensity]), sun = g.world.key, auto = sun?.shadow.autoUpdate, bg = scene.background, c = HUE[this.h.deep?.id || this.h.id] || HUE.gild, k = top * top; K.l.position.set(AT.x - top * .7, AT.y + top * 1.25, AT.z + top * 1.1); K.l.color.set(0xffe2c0); K.l.intensity = k * 5.2; Q.l.position.set(AT.x + top * .85, AT.y + top * .9, AT.z - top * .6); Q.l.color.setRGB(...c); Q.l.intensity = k * 5; if (sun) sun.shadow.autoUpdate = false; scene.background = null;
    const T = renderer.getRenderTarget(), mrt = renderer.getMRT(), size = renderer.getSize(this.sz ||= new THREE.Vector2()), pr = renderer.getPixelRatio(), tone = renderer.toneMapping, space = renderer.outputColorSpace, col = renderer.getClearColor(this.cc ||= new THREE.Color()), al = renderer.getClearAlpha(), cv = renderer.domElement, f = Math.min(1, cv.width / W, cv.height / H), w = W * f | 0, h = H * f | 0;
    try { renderer.setMRT(null); renderer.setClearColor(0, 0); renderer.setRenderTarget(this.rt); renderer.render(scene, u); this.u.t.value = this.age; this.u.c.value.set(...c); this.u.k.value = this.fade; renderer.setRenderTarget(null); renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setViewport(0, 0, w / pr, h / pr); this.quad.render(renderer); (this.x ||= this.c.getContext('2d')).drawImage(cv, 0, 0, w, h, 0, 0, W, H); }
    finally { renderer.toneMapping = tone; renderer.outputColorSpace = space; renderer.setClearColor(col, al); renderer.setViewport(0, 0, size.x, size.y); renderer.setRenderTarget(T); renderer.setMRT(mrt); scene.background = bg; [K, Q].forEach((l, j) => { l.l.position.copy(s0[j][0]); l.l.color.copy(s0[j][1]); l.l.intensity = s0[j][2]; }); if (sun) sun.shadow.autoUpdate = auto; }
  }
}
