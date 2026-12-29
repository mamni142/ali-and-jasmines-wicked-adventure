// Keeps one bad moment from taking the whole game down: every part of a frame runs behind its own net, broken numbers are mended, and a lost graphics card is answered with a fresh start where one stood.
const ok = Number.isFinite, KEY = 'wickwood-resume', LOSS = 'wickwood-losses';
export class Guard {
  constructor(g) { this.g = g; this.log = new Map(); this.good = { x: 0, z: 2 }; this.lost = false; this.heal = {}; }
  /** Run one part of the frame. If it breaks, say so once, go on, and tidy that part up when it keeps breaking. */
  run(name, fn, a, b) {
    try { return fn(a, b); } catch (e) {
      let f = this.log.get(name); if (!f) this.log.set(name, f = { n: 0, run: 0, at: 0, last: '' }); const now = performance.now(), say = String(e?.message || e); f.run = now - f.at < 400 ? f.run + 1 : 1; f.at = now; f.n++; if (f.last !== say) { f.last = say; console.error(`[${name}]`, e); }
      if (f.run === 24 && this.heal[name]) { f.run = 0; try { this.heal[name](e); } catch (q) { console.error(`[${name}: tidy]`, q); } }
    }
  }
  /** A foe or a shot that breaks is taken out of play, so the others go on. */
  drop(name, thing, e) { this.run(name, () => { throw e; }); if (thing) { thing.dead = thing.gone = true; thing.solid = false; } }
  /** Numbers that are none (NaN, infinity) are put back before anything is drawn from them. */
  sane() {
    const g = this.g, P = g.player, G = this.good; if (ok(P.x) && ok(P.z)) { G.x = P.x; G.z = P.z; } else { P.x = G.x; P.z = G.z; P.vx = P.vz = 0; } if (!ok(P.vx) || !ok(P.vz)) P.vx = P.vz = 0; if (!ok(P.fy)) P.fy = 0; if (!ok(P.stand)) P.stand = 0; if (!ok(P.max)) P.max = 100; if (!ok(P.hp)) P.hp = P.max; if (!ok(g.charge)) g.charge = 0;
    for (const e of g.enemies.list) { if (!ok(e.x) || !ok(e.z)) { e.x = ok(e.sx0) ? e.sx0 : P.x + 6; e.z = ok(e.sz0) ? e.sz0 : P.z; e.kx = e.kz = e.vx = e.vz = 0; } else { e.sx0 = e.x; e.sz0 = e.z; } if (!ok(e.kx) || !ok(e.kz)) e.kx = e.kz = 0; if (!ok(e.vx) && e.vx !== undefined || !ok(e.vz) && e.vz !== undefined) e.vx = e.vz = 0; if (!ok(e.hp)) e.hp = 1; }
    for (const p of g.spells.proj) if (!p.dead && !(ok(p.x) && ok(p.z) && ok(p.y))) { p.x = p.z = p.y = 0; g.spells.endProj(p, false); } if (g.queue.length > 900) g.queue.splice(0, g.queue.length - 900);
  }
  /** The graphics card can be taken away at any time (sleep, driver update, too many tabs). Everything worth keeping is written down and the game opens again on the same spot. */
  watch(renderer) {
    renderer.onDeviceLost = info => { if (this.lost) return; this.lost = true; console.warn('graphics device lost', info?.message || ''); renderer.setAnimationLoop(null); renderer._isDeviceLost = true; this.save(); let n = 0; try { const L = JSON.parse(sessionStorage.getItem(LOSS)) || [], now = Date.now(), l = (Array.isArray(L) ? L : []).filter(t => now - t < 240000); l.push(now); n = l.length; sessionStorage.setItem(LOSS, JSON.stringify(l)); } catch { n = 9; } this.tell(n > 2); if (n <= 2) this.when(() => location.reload(), 1100); };
  }
  /** A hidden tab may not get a new device: wait until it is looked at. */
  when(fn, ms) { const go = () => setTimeout(fn, ms); if (document.hidden) document.addEventListener('visibilitychange', function f() { if (!document.hidden) { document.removeEventListener('visibilitychange', f); go(); } }); else go(); }
  tell(stuck) {
    const d = document.createElement('div'); d.id = 'lost'; d.setAttribute('role', 'alert'); d.innerHTML = `<div><h2>The light went out</h2><p>${stuck ? 'Your graphics card keeps letting go. Everything you carry is saved. Close a few other tabs, or play in the lighter mode.' : 'The graphics card let go for a moment. Everything you carry is saved. Lighting the lanterns again.'}</p>${stuck ? '<button class="again">Try again</button><button class="light">Lighter mode</button>' : ''}</div>`; document.body.append(d); document.body.classList.remove('play');
    d.querySelector('.again')?.addEventListener('click', () => location.reload()); d.querySelector('.light')?.addEventListener('click', () => { const u = new URL(location.href); u.searchParams.set('webgl', ''); location.href = u; });
  }
  save() {
    const g = this.g, P = g.player; try { g.gear.save(); g.talents.save(); } catch { }
    try { if (g.state !== 'title' && !P.dead) sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), x: P.x, z: P.z, fy: P.fy || 0, hp: P.hp, wave: g.wave - (g.world.sealed ? 1 : 0), own: g.own, charge: g.charge, won: g.world.houses.holds.map(h => +h.won), got: g.drops.chests.map((c, i) => c.got ? i : -1).filter(i => i >= 0) })); } catch { }
  }
  /** What the last session left behind when it was cut off, if it was only just now. */
  left() { try { const d = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); return d && ok(d.x) && ok(d.z) && Date.now() - d.t < 120000 ? d : null; } catch { return null; } }
}
