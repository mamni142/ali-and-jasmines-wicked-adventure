// Boot, input, game state and the frame loop.
import { loadModels } from './characters/characterLoader.js';
import * as THREE from 'three/webgpu';
import { createRenderer, createPost, Resolution, CameraRig, PITCH } from './engine/renderer.js';
import { U } from './engine/shaders.js';
import { VFX, G, S } from './engine/vfx.js';
import { createWorld, CAMP } from './world/environment.js';
import { Player } from './characters/player.js';
import { Spells, EL } from './combat/spells.js';
import { Enemies, Waves } from './combat/enemies.js';
import { HUD } from './ui/hud.js';
import { RELICS, baseStats } from './ui/relics.js';
import { TitleScreen } from './ui/titleScreen.js';
import { Sound } from './audio/sound.js';
import { regionAt, holdAt, REGIONS, HEARTS, TOWN } from './world/worldMap.js';
import { TRADES } from './world/town.js';
import { BOARD } from './world/market.js';
import { Roamers } from './world/roamers.js';
import { Drops } from './world/drops.js';
import { Gear, Market } from './combat/loot.js';
import { Inventory } from './ui/inventory.js';
import { Talents } from './combat/talents.js';
import { Arts } from './combat/arts.js';
import { TalentTree } from './ui/talentTree.js';
import { damp, rand, clamp, TAU } from './engine/util.js';

const $ = s => document.querySelector(s), tick = () => new Promise(r => setTimeout(r, 16));
const progress = async (k, t) => { $('#lbar').style.transform = `scaleX(${k})`; $('#ltxt').textContent = t; await tick(); };
const store = { get: () => { try { return +localStorage.getItem('wickwood-best') || 0; } catch { return 0; } }, set: v => { try { localStorage.setItem('wickwood-best', v); } catch { } } };

async function boot() {
  const canvas = $('#view'), renderer = await createRenderer(canvas), scene = new THREE.Scene(), rig = new CameraRig(), post = createPost(renderer, scene, rig.cam), res = new Resolution(renderer, rig.cam, post);
  await progress(.2, 'Painting the forest floor');
  const g = window.wickwood = { canvas, renderer, scene, rig, post, res, U, t: 0, state: 'title', wave: 0, charge: 0, kills: 0, score: 0, reactions: 0, base: baseStats(), stats: baseStats(), own: [], pickups: [], shadows: [], queue: [], aim: { x: 0, z: 0 }, stopT: 0, hurtFx: 0, flashV: 0, objective: '', info: '', mouseAim: true, sound: new Sound(),
    hold: .09, /** Time catches on a blow. However many land at once, they share one short allowance, so the game never stands still. */ stop(s) { this.stopT = Math.max(this.stopT, Math.min(s, this.hold)); }, after(d, fn) { this.queue.push({ t: d, fn }); }, distort(x, z, r, d, s, y = .4) { this.chroma = Math.max(this.chroma || 0, Math.min(.06, s * 1.5)); this.rings.push({ x, z, y, r, d, s, t: 0 }); if (this.rings.length > 3) this.rings.shift(); }, rings: [], dimV: 0, cinematic(v) { this.dimT = Math.max(this.dimT || 0, v); }, flash(c, v) { post.u.tint.value.copy(c); this.flashV = v; },
    addCharge(v) { const o = this.charge; this.charge = Math.min(100, o + v * this.stats.charge); if (o < 100 && this.charge >= 100) { this.sound.play('ready'); this.hud.callout(this.player.x, 2.5, this.player.z, 'Ultimate ready', this.player.elem.css); } },
    drop(x, z, mana) { this.pickups.push({ x, z, mana, t: 0, s: this.fx.sprite(S.GLOW, x, .6, z, .42, 999, mana ? 0x5aa8ff : 0x6dff7a, { i: 1.5 }), v: 0 }); },
    breakUrns(x, z, r) { let hit = false; for (const u of this.world.urns) if (u.alive && (u.x - x) ** 2 + (u.z - z) ** 2 < (r + .36) ** 2) { hit = true; this.world.breakUrn(u); this.sound.play(u.crate ? 'crack' : u.K.stone || u.K.gem ? 'shatter' : 'pot'); if (u.K.hoop) this.sound.play('clank'); this.world.debris.burst(u, x, z); this.fx.puff(u.x, u.h * .5, u.z, .6, u.K.dust ?? 0x6b5148, 4, .25); if (u.K.fx) { this.fx.embers(u.x, u.h * .6, u.z, 16, u.K.fx, { speed: 4, up: 4.5, g: 8, life: .8, size: .028 }); this.fx.light(u.x, .8, u.z, u.K.fx, 18, .3); } if (Math.random() < .4) this.drop(u.x, u.z, Math.random() < .5); else this.addCharge(4); this.drops.broke(u); } return hit; },
    onDeath() { this.after(.01, () => { }); this.deadT = 0; this.state = 'dying'; const b = store.get(); if (this.wave > b) store.set(this.wave); }
  };
  const world = g.world = await createWorld(renderer, scene, progress); await progress(.55, 'Stitching cloaks');
  g.fx = new VFX(scene); g.hud = new HUD(g); await tick(); g.player = new Player(g); await progress(.7, 'Waking the mushrooms'); g.spells = new Spells(g); g.enemies = new Enemies(g); g.waves = new Waves(g); g.roam = new Roamers(g); g.drops = new Drops(g); g.talents = new Talents(g); g.arts = new Arts(g); g.gear = new Gear(g); g.market = new Market(g); g.bag = new Inventory(g); g.tree = new TalentTree(g); await progress(.85, 'Lighting the lanterns');

  /* ---------- input ---------- */
  const keys = new Set(), mouse = { x: 0, y: 0, l: false, r: false }, ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.6), ndc = new THREE.Vector2(), hitP = new THREE.Vector3();
  const mode = s => { g.state = s; document.body.className = s === 'dying' ? 'play' : s; if (s !== 'title' && s !== 'play') delete document.body.dataset.dive; if (s !== 'play') { keys.clear(); mouse.l = mouse.r = false; } };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(c) && g.state === 'play') e.preventDefault(); if (e.repeat) return;
    if (c === 'F8') { e.preventDefault(); const k = post.u.story.value = 1 - post.u.story.value; try { localStorage.setItem('wickwood-story', k); } catch { } g.hud.toast(`Storybook Filter: ${k ? 'ON' : 'OFF'}`); return; } if (c === 'KeyM') g.sound.mute(); if (c === 'Tab' && g.state === 'play') { g.hud.atlas(!g.hud.big); return; } if (c === 'Escape' && g.state === 'play' && (g.hud.big || g.talk)) { g.hud.atlas(false); g.talk = null; g.hud.talk(null); return; } if (c === 'Escape' || c === 'KeyP') { if (g.state === 'play') pause(); else if (g.state === 'pause') resume(); return; }
    if (g.state === 'bag') { if (['KeyI', 'KeyC', 'Escape'].includes(c)) { e.preventDefault(); g.bag.toggle(false); } return; }
    if (g.state === 'tree') { if (['KeyK', 'KeyT', 'Escape'].includes(c)) { e.preventDefault(); g.tree.toggle(false); } else if (c === 'KeyR' || c === 'KeyF') g.tree.bind(c === 'KeyR' ? 0 : 1); return; }
    if (g.state === 'draft') { const i = +c.slice(-1); if (/^Digit[123]$/.test(c)) $('#cards').children[i - 1]?.click(); return; } if (g.state !== 'play') return; keys.add(c);
    if (c === 'KeyI' || c === 'KeyC') { const t = g.talk && TRADES.find(q => q.id === g.talk.id); g.bag.toggle(true, t || null); return; }
    if (c === 'KeyK' || c === 'KeyT') { g.tree.toggle(true); return; } if (c === 'KeyR') g.player.press('a0'); if (c === 'KeyF') g.player.press('a1');
    if (c === 'KeyE') g.act?.use(); if (/^Digit[1234]$/.test(c)) g.player.setElement(+c.slice(-1) - 1); if (c === 'Space' || c === 'ShiftLeft' || c === 'ShiftRight') g.player.press('dash'); if (c === 'KeyQ' || c === 'KeyU') g.player.press('ult'); if (c === 'KeyJ') { g.mouseAim = false; g.player.press('prim'); } if (c === 'KeyL') { g.mouseAim = false; g.player.press('sig'); }
  });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); mouse.l = mouse.r = false; if (g.state === 'play') pause(); }); addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; if (Math.abs(e.movementX) + Math.abs(e.movementY) > 1) g.mouseAim = true; });
  canvas.addEventListener('pointerdown', e => { if (g.state !== 'play') return; mouse.x = e.clientX; mouse.y = e.clientY; g.mouseAim = true; if (e.button === 0) { mouse.l = true; g.player.press('prim'); } if (e.button === 2) { mouse.r = true; g.player.press('sig'); } }); addEventListener('pointerup', e => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; });

  /* ---------- run flow ---------- */
  const nextWave = () => { g.roam.clear(); g.enemies.clear(); world.sealed = true; g.wave++; world.burn.mend(g.t); g.waves.start(g.wave); g.rest = false; g.healed = false; g.sound.play('wave'); const b = g.waves.bossWave; g.hud.banner(b ? 'The Hollow Stag' : `Night ${g.wave}`, b ? 'It remembers the old wizards.' : ['Little caps in the grass.', 'Antlered lights between the trees.', 'The boulders are walking.', 'Something is leading them.'][Math.min(3, (g.wave - 1) % 5)]); };
  const P0 = () => { g.player.hp = g.player.max; };
  const start = () => { const dive = g.state === 'title'; g.sound.start(); g.sound.scene('play'); g.fx.clear(); g.spells.clear(); g.enemies.clear(); g.queue.length = 0; g.pickups.length = 0; world.resetUrns(); world.burn.reset(g.t); world.debris.clear(); Object.assign(g, { wave: 0, charge: 0, kills: 0, score: 0, reactions: 0, base: baseStats(), own: [], hurtFx: 0, stopT: 0, healed: true, deals: {}, talk: null, region: '', seen: {} }); world.sealed = false; world.wells.reset(); world.houses.reset(); world.sky.snap = true; g.roam.clear(); for (const p of g.roam.packs) p.cool = 0; g.hud.talk(null); g.hud.atlas(false); g.hud.map.forget(); g.player.reset(); g.player.stagT = g.player.duskT = -99; g.arts.reset(); g.talents.pillar = null; g.gear.hp = 0; g.gear.apply(); P0(); g.drops.reset(); g.market.fill(); g.hud.element(0); g.hud.relics([], RELICS); mode('play'); canvas.focus({ preventScroll: true }); g.rest = true; g.regionT = dive ? 2.3 : .7; if (dive) { g.player.summon(.02, .95); document.body.dataset.dive = ''; clearTimeout(g.diveT); g.diveT = setTimeout(() => delete document.body.dataset.dive, 2600); } };
  const pause = () => { mode('pause'); g.sound.suspend(true); }, resume = () => { mode('play'); g.sound.suspend(false); canvas.focus({ preventScroll: true }); };
  /** Falling is not the end: the townsfolk carry you home, relics and all, and the night waits. */
  const wake = () => { const P = g.player, max = P.max; g.fx.clear(); g.spells.clear(); g.enemies.clear(); g.roam.clear(); g.queue.length = 0; g.pickups.length = 0; world.debris.clear(); world.resetUrns(); if (world.sealed) g.wave = Math.max(0, g.wave - 1); world.sealed = false; Object.assign(g, { rest: true, hurtFx: 0, stopT: 0, talk: null, region: '', regionT: 1 }); g.hud.boss(null); P.reset(); g.arts.reset(); P.max = P.hp = max; P.x = TOWN.x; P.z = TOWN.z + 4.6; world.sky.snap = true; rig.pos.set(P.x, 0, P.z); g.hud.element(0); mode('play'); canvas.focus({ preventScroll: true }); P.summon(P.x, P.z); };
  const cleared = () => { g.rest = true; g.market.fill(); for (const c of g.drops.coins) c.pull = true; world.sealed = false; g.hud.banner(g.waves.bossWave ? 'The clearing is quiet' : 'Night survived', g.waves.bossWave ? 'Deeper nights will come, when you ask for them.' : 'The roads are open. Old Tobb keeps a fire to the east.'); g.sound.play('relic'); for (const p of g.pickups) p.pull = true; g.after(2.3, () => { if (g.state !== 'play') return; const pool = [...RELICS].sort(() => Math.random() - .5).slice(0, 3); mode('draft'); g.hud.draft(pool, g.own, r => { if (g.state !== 'draft') return; r.up(g.base, g); g.gear.apply(); g.own.push(r.id); g.hud.relics(g.own, RELICS); g.sound.play('relic'); mode('play'); canvas.focus({ preventScroll: true }); }); }); };
  let show; const hero = i => { g.player.setHero(i); show?.chosen(i); document.querySelectorAll('#heroes button').forEach((b, k) => { b.setAttribute('aria-checked', k === i); b.tabIndex = k === i ? 0 : -1; }); try { localStorage.setItem('wickwood-hero', i); } catch { } }; g.pickHero = hero;
  document.querySelectorAll('#heroes button').forEach((b, k) => { b.onclick = () => { hero(k); g.sound.play('element'); }; b.onkeydown = e => { if (/^Arrow/.test(e.key)) { e.preventDefault(); hero(1 - k); document.querySelectorAll('#heroes button')[1 - k].focus(); } }; });
  $('#play').onclick = start; $('#again').onclick = wake; $('#resume').onclick = resume; $('#quit').onclick = () => { g.sound.suspend(false); start(); mode('title'); g.queue.length = 0; g.enemies.clear(); g.wave = 0; showBest(); }; const showBest = () => { const b = store.get(); $('#best').textContent = b ? `Best run: night ${b}` : ''; }; showBest(); Object.assign(g, { start, wake, cleared, nextWave, mode, mouse, keys });

  show = new TitleScreen(g, i => { hero(i); g.sound.play('element'); });

  /* ---------- the wide world: places, people, wells ---------- */
  const NOTICES = ['LOST: one toad, green, answers to Gerald. Reward: another toad.', 'Whoever feeds the doves honey cake: they now expect it. M. Puddle', 'The four seals still hold. Do not lick them. By order of the Council.', 'WANTED: strong arms for the forge. Must like noise. B. Coalhand', 'Star reading, Thursdays, top of the tower. Bring your own star. S. Halfmoon'];
  const open = t => { g.talk = t; g.hud.talk(t); g.sound.play('ui'); };
  function explore(dt) {
    const P = g.player, id = holdAt(P.x, P.z) || regionAt(P.x, P.z), near = (o, r) => (o.x - P.x) ** 2 + (o.z - P.z) ** 2 < r * r; if (id !== g.region && (g.regionT = (g.regionT ?? 0) - dt) <= 0) { const last = g.seen[id] ?? -99; g.region = id; g.place = REGIONS[id][0]; if (g.rest && id !== 'road' && g.t - last > 70) { g.hud.banner(...REGIONS[id]); if (last < 0 && id !== 'clearing') g.sound.play('relic'); } g.seen[id] = g.t; } if (id === g.region) { g.seen[id] = g.t; g.regionT = .9; }
    let act = null; if (!P.dead && g.rest) {
      const w = world.wells.near(P.x, P.z), ch = g.drops.chest(P.x, P.z), t = TRADES.find(q => near(q, 2.5)), h = HEARTS.find(q => near(q, 4.6));
      if (t) { const c = g.talk?.id === t.id, sold = g.deals[t.id]; act = !c ? { text: `Talk to ${t.name}`, use: () => open({ id: t.id, at: t, name: t.name, role: t.role, say: sold ? t.done : t.say, offer: sold ? null : `${t.offer}: ${t.gain.toLowerCase()}. A gift, once.` }) } : sold ? { text: 'Browse the wares', use: () => g.bag.toggle(true, t) } : { text: t.offer, use: () => { g.deals[t.id] = true; t.use(g); g.gear.apply(); g.sound.play('relic'); g.hud.callout(P.x, 2.4, P.z, t.gain, '#ffe3a0'); g.fx.decal(G.SIGIL, P.x, P.z, 2, 1.2, 0xffc45a); g.fx.embers(P.x, .3, P.z, 30, 0xffd27a, { speed: 2, up: 4, g: 1, life: 1.2, size: .034 }); open({ ...g.talk, say: t.done, offer: null }); } }; }
      else if (ch) act = { text: 'Open the chest', use: () => g.drops.open(ch) };
      else if (near(BOARD, 2.2)) act = { text: 'Read the notices', use: () => open({ id: 'board', at: BOARD, r: 3.2, name: 'The notice board', role: 'Askhögen Haven', say: NOTICES[g.notice = ((g.notice ?? -1) + 1) % NOTICES.length] }) };
      else if (w) act = { text: world.wells.label(w), dim: w.cd > 0, use: () => world.wells.drink(g, w) };
      else if (near(world.SHRINE, 6.6)) act = { text: g.wave % 5 === 4 ? `Begin night ${g.wave + 1}: the Hollow Stag` : `Begin the vigil: night ${g.wave + 1}`, use: nextWave };
      else if (h) act = { text: 'Read the seal', use: () => open({ id: h.id, at: h, r: 6, name: h.name, role: 'The seal holds', say: h.hint }) };
    } g.act = act; g.hud.prompt(act); if (g.talk && !near(g.talk.at, g.talk.r || 3.4)) { g.talk = null; g.hud.talk(null); }
  }

  /* ---------- simulation ---------- */
  const lines = ['Sit a while. The fire does not mind.', 'Frost first, then lightning. Trust an old toad.', 'Arcane and fire make a lovely mess.', 'Mind the stag. He used to be kind.']; let camX = 0, camZ = 3, held = { l: 0, r: 0 };
  function sim(dt) {
    const P = g.player, inp = { x: 0, z: 0 }, K = (...c) => c.some(k => keys.has(k)); if (g.state === 'play') { inp.x = K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft'); inp.z = K('KeyS', 'ArrowDown') - K('KeyW', 'ArrowUp'); if (mouse.l || K('KeyJ')) P.press('prim'); if (mouse.r || K('KeyL')) { if (P.sig[P.el] <= 0) P.press('sig'); } }
    if (g.mouseAim) { ndc.set(mouse.x / innerWidth * 2 - 1, 1 - mouse.y / innerHeight * 2); ray.setFromCamera(ndc, rig.cam); if (ray.ray.intersectPlane(plane, hitP)) { g.aim.x = hitP.x; g.aim.z = hitP.z; } }
    else { const n = g.spells.nearest(P.x, P.z, 11), a = P.moveA ?? -Math.PI / 2; g.aim.x = n ? n.x : P.x + Math.cos(a) * 6; g.aim.z = n ? n.z : P.z + Math.sin(a) * 6; }
    world.fy = P.fy || 0; g.t += dt; U.time.value = g.t; g.shadows.length = 0; for (let i = g.queue.length - 1; i >= 0; i--) { const q = g.queue[i]; if ((q.t -= dt) <= 0) { g.queue.splice(i, 1); q.fn(); } }
    P.update(dt, inp); g.enemies.update(dt); g.spells.update(dt); g.arts.update(dt); g.talents.update(dt); world.burn.update(g, dt); world.debris.update(g, dt); g.shadows.push(g.state === 'title' ? { x: .02, z: -1.35, r: 1.1 } : { x: P.x, z: P.z, r: 1.05 }, ...(Math.hypot(P.x, P.z) < 45 ? world.contacts : [])); world.wares.shadows(g, g.state === 'title' ? 0 : P.x, g.state === 'title' ? 0 : P.z); world.wares.update(g, dt);
    for (let i = g.pickups.length - 1; i >= 0; i--) { const p = g.pickups[i], dx = P.x - p.x, dz = P.z - p.z, d = Math.hypot(dx, dz) || 1; p.t += dt; if (d < 3 || p.pull) { p.v = Math.min(15, p.v + 32 * dt); p.x += dx / d * p.v * dt; p.z += dz / d * p.v * dt; } p.s.x = p.x; p.s.z = p.z; p.s.y = .65 + Math.sin(p.t * 3) * .12; if (d < .7 && p.t > .25) { p.s.dead = true; g.pickups.splice(i, 1); if (p.mana) g.addCharge(12); else P.heal(8); g.sound.play('heal', .1); g.fx.embers(P.x, 1, P.z, 10, p.mana ? 0x5aa8ff : 0x6dff7a, { speed: 3, up: 5 }); } }
    g.drops.update(dt);
    if (g.state === 'play') {
      if (!g.rest && g.waves.update(dt)) cleared(); if (g.rest) g.roam.update(dt); else g.roam.hot = 0; explore(dt); const n = g.waves.left; g.objective = g.rest ? (g.resting ? 'Resting by the fire' : g.region === 'clearing' ? (g.wave ? 'Touch the shrine for the next night, or take a road' : 'Touch the shrine to begin the vigil, or take a road') : g.region === 'town' ? 'Talk to the traders, drink from the wells' : g.wave < 1 ? 'The vigil waits at the shrine in the clearing' : `Night ${g.wave + 1} waits at the shrine`) : g.waves.bossWave ? 'Put the Hollow Stag to rest' : `${n} ${n === 1 ? 'creature remains' : 'creatures remain'}`;
      const near = Math.hypot(P.x - CAMP.x, P.z - CAMP.z) < 3.6; { // Between nights the fire mends wounds, and the next night waits until the hero is whole or walks off
        const was = g.resting; g.resting = near && g.rest && !P.dead && P.hp < P.max; if (g.resting && !was) { g.sound.play('heal'); g.healN = 0; }
        if (g.resting) { P.hp = Math.min(P.max, P.hp + 8 * dt); g.healN += 8 * dt; if (g.healN >= 8 || P.hp >= P.max) { g.hud.number(P.x, 2.1, P.z, '+' + Math.max(1, Math.round(g.healN)), '#c8f08a'); g.healN = 0; } if (P.hp >= P.max) { g.sound.play('heal'); g.fx.decal(G.SIGIL, P.x, P.z, 1.8, .8, 0x9fe06a); }
          if (Math.random() < dt * 34) { const a = Math.random() * 6.283, r = .25 + Math.random() * .75; g.fx.embers(P.x + Math.cos(a) * r, .1, P.z + Math.sin(a) * r, 1, Math.random() < .55 ? 0xffc94a : 0x8fe85a, { speed: .15, up: 2.2, g: -.5, life: 1.5, size: .045, drag: .6 }); } }
        aura.x = P.x; aura.z = P.z; aura.a = damp(aura.a, g.resting ? .85 + Math.sin(g.t * 2.4) * .15 : 0, 4, dt); cosy.a = damp(cosy.a, g.rest && P.hp < P.max ? .55 + Math.sin(g.t * 1.8) * .12 : 0, 3, dt); } g.hud.say(near ? lines[Math.max(0, g.wave - 1) % lines.length] : '', CAMP.x - .25, 1.75, CAMP.z - 2);
    }
    if (g.state === 'dying' && (g.deadT += dt) > 1.9) { mode('dead'); $('#dtxt').textContent = world.sealed ? `Night ${g.wave} was too long. It will wait for you.` : 'The road was longer than your breath.'; $('#stats').innerHTML = [['Foes laid to rest', g.kills], ['Reactions', g.reactions], ['Relics', g.own.length]].map(([k, v]) => `<div><b>${v}</b>${k}</div>`).join(''); }
    if (g.state === 'play') g.shadowReticle = g.fx.decal(G.AIM, g.aim.x, g.aim.z + .5, .42, dt * .5 + 1e-4, P.elem.c, { y: .05 });
    g.fx.update(dt, g.shadows);
    // Bend the grass: player, shockwaves, then the closest movers
    const A = U.push.array; let i = 0; const put = (x, z, r, s) => { if (i < 8) A[i++].set(x, z, r, s); }; if (g.state !== 'title') put(P.x, P.z, 1.15 + P.dashK * .8, .75 + P.dashK * .6); for (const w of g.fx.waves) { const k = w.t / w.d; w.hold ? put(w.x, w.z, w.r, w.s) : put(w.x, w.z, w.r * (1 - (1 - k) ** 2.6) + .1, w.s * (1 - k)); } for (const e of g.enemies.list) if (!e.dead && i < 8) put(e.x, e.z, e.r * 2.2, .7); while (i < 8) A[i++].set(0, 0, .01, 0);
  }
  world.fx = g.fx; const campFire = [g.fx.decal(G.GLOW, CAMP.x, CAMP.z, 6.2, 1e9, 0xff7a2a, { a: .34 })]; const aura = g.fx.decal(G.GLOW, 0, 0, 1.9, 1e9, 0xb6d84a, { a: 0 }), cosy = g.fx.decal(G.GLOW, CAMP.x, CAMP.z, 5.4, 1e9, 0xd0b040, { a: 0 }); const oldClear = g.fx.clear.bind(g.fx); g.fx.clear = () => { oldClear(); g.fx.items.push(campFire[0], aura, cosy); };

  let last = performance.now(), fT = 0, fN = 0, cpu = 0; const ph = new THREE.Vector3();
  // Even motion: browsers report frame times that wobble by a few ms although the screen ticks steadily. Step in whole screen ticks and pay the small remainder back slowly.
  const past = new Float32Array(31).fill(1 / 60), sorted = new Float32Array(31); let pi = 0, owed = 0;
  const pace = raw => { past[pi = (pi + 1) % 31] = raw; sorted.set(past); sorted.sort(); const T = clamp(sorted[15], 1 / 240, 1 / 30), n = Math.max(1, Math.round(raw / T)); if (raw > .1 || Math.abs(raw - n * T) > T * .45) { owed = 0; return Math.min(raw, .05); } owed = clamp(owed + raw - n * T, -T, T); const pay = owed * .08; owed -= pay; return Math.min(n * T + pay, .05); };
  function frame(now) {
    const t0 = performance.now(), raw = Math.max(0, (now - last) / 1000); last = now; const real = pace(raw), P = g.player; let dt = real; if (g.stopT > 0) { g.stopT -= real; g.hold -= real; dt *= .04; } else g.hold = Math.min(.09, g.hold + real * .22); if (g.state === 'dying') dt *= .45; const live = g.state !== 'pause' && g.state !== 'draft' && g.state !== 'dead' && g.state !== 'bag' && g.state !== 'tree';
    if (live) { const n = dt > .02 ? 2 : 1; for (let i = 0; i < n; i++) sim(dt / n); } else if (g.state === 'bag') { if (g.bag.quiet) { g.t += real; U.time.value = g.t; } g.bag.live(real); } else if (g.state !== 'pause') { g.t += real * .25; U.time.value = g.t; }
    const title = g.state === 'title'; rig.locked = g.state !== 'play'; const ax = clamp((g.aim.x - P.x) * .16, -1.9, 1.9), az = clamp((g.aim.z - P.z) * .16, -1.5, 1.5); { const H = world.houses, roof = H.in?.hold && H.storey === 2, in0 = !title && H.in ? roof ? .25 : H.in.id === 'home' ? 1.25 : 1 : 0; g.roomK = damp(g.roomK || 0, in0, 5.5, real); rig.dist = damp(rig.dist, 22 + 5 * (g.bk || 0) - 5.6 * in0, in0 || g.roomK > .05 ? 5.5 : 2.6, real); rig.room(g.roomK); } rig.lift = .6; { const B = !title && g.enemies.boss.e; g.bk = damp(g.bk || 0, B ? 1 : 0, 2, real); if (B) { g.bx = B.x; g.bz = B.z; } } show.update(real, now); g.bag.view(real, show); post.u.dof.value = rig.show.k * .72; post.u.focus.value = show.dist || 8; camX = title ? 0 : P.x + ((g.bx || 0) - P.x) * .28 * g.bk; camZ = title ? 3 : P.z - .3 + ((g.bz || 0) - 1.5 - P.z) * .32 * g.bk; rig.update(real, camX, camZ, title ? 0 : ax, title ? 0 : az);
    world.update(real, g.t, P.x, P.z, g); U.player.value.set(P.x, 0, P.z); ph.set(P.x, .9, P.z).project(rig.cam); U.playerNdc.value.set(ph.x, ph.y); U.power.value = damp(U.power.value, g.state === 'play' && !g.rest ? 1 : title ? .55 + Math.sin(now * .0009) * .25 : .35, 2, real);
    g.hurtFx = damp(g.hurtFx, P.hp < P.max * .3 && !P.dead && !title ? .4 + Math.sin(now * .006) * .15 : 0, 4, real); g.flashV = damp(g.flashV, 0, 6, real); g.chroma = damp(g.chroma || 0, 0, 7, real); post.u.chroma.value = g.chroma; post.u.hurt.value = g.hurtFx; post.u.flash.value = g.flashV; g.dimT = Math.max(0, (g.dimT || 0) - real); g.dimV = damp(g.dimV, g.dimT > 0 ? 1 : 0, g.dimT > 0 ? 9 : 3, real); post.u.dim.value = g.dimV; g.rings = g.rings.filter(q => (q.t += dt) < q.d); post.u.rings.array.forEach((v, i) => { const q = g.rings[i]; if (!q) return v.set(0, 0, 0, 0); const k = q.t / q.d, [a, b] = g.hud.project(q.x, q.y, q.z), [, c] = g.hud.project(q.x, q.y, q.z + 1); v.set(a / innerWidth, b / innerHeight, Math.abs(c - b) / innerHeight * 1.9 * q.r * (1 - (1 - k) ** 2.4), q.s * (1 - k) ** 1.5); }); if (g.sound.on) g.sound.intensity = damp(g.sound.intensity, g.state === 'play' && (!g.rest || g.roam.hot) ? (!g.rest && g.waves.bossWave ? 1 : .45 + Math.min(.35, g.enemies.alive * .05)) : 0, .8, real);
    g.hud.update(live ? dt : 0); g.tree.live(real); if (g.state !== 'tree' || g.tree.age < .8) post.render(); /* behind the open talent window the clearing holds still, so its own skies get the whole graphics card */ cpu += performance.now() - t0; fT += raw; fN++; if (fT > .5) { g.fps = fN / fT; g.cpuMs = cpu / fN; g.info = `${Math.round(g.fps)} fps, ${renderer.backendName}`; fT = fN = cpu = 0; }
  }
  g.frame = frame;
  await loadModels(g.player.heroes, scene);
  // Warm every pipeline behind the loading screen so the first fight never hitches
  const boss = g.enemies.boss.rig, hid = [boss.mesh, boss.line, ...g.player.heroes.flatMap(h => [h.rig.mesh, h.rig.line, ...h.rig.ghosts.map(x => x.mesh)]), g.fx.sm, g.fx.lm, g.fx.mm, g.fx.blaze.mesh, g.fx.bursts.mesh, g.fx.bolts.mesh, ...g.drops.meshes, ...g.arts.meshes, ...g.bag.stage.meshes, ...g.fx.forms.pool.map(p => p.q)]; for (const k in g.enemies.sw) hid.push(...g.enemies.sw[k].meshes); g.enemies.boss.rig.update(0); sim(.001); hid.forEach(m => m.visible = true); g.bag.stage.root.visible = true; for (const I of [...Object.values(g.drops.I), g.drops.beam, g.drops.halo]) I.g.instanceCount = 1; for (const [x, z] of [[0, 60], [-60, 18], [-47, -56], [54, -58], [60, 22], [-68, 24], [0, 40]]) { world.show(x, z); world.kit.near(x, z, true); rig.pos.set(x, 0, z); rig.update(.016, x, z, 0, 0); post.render(); await tick(); } /* one look at every country, so none stutters on the first visit */ world.show(0, 2, true); world.kit.near(0, 2, true); rig.pos.set(0, 0, 2); rig.update(.016, 0, 2, 0, 0); post.render(); await progress(1, 'Ready'); await new Promise(r => setTimeout(r, 250)); boss.visible = false; for (const m of g.arts.meshes) m.visible = false; g.player.heroes.forEach(h => h.rig.ghosts.forEach(x => { x.mesh.visible = false; }));
  try { if (localStorage.getItem('wickwood-story') === '0') post.u.story.value = 0; } catch { }
  let h0 = 0; try { h0 = +localStorage.getItem('wickwood-hero') ? 1 : 0; } catch { } hero(h0); mode('title'); last = performance.now(); renderer.setAnimationLoop(frame);
}
boot().catch(e => { console.error(e); $('#ltxt').textContent = 'This browser could not start the renderer. Try a current version of Chrome, Edge, Firefox or Safari with hardware acceleration on.'; });
