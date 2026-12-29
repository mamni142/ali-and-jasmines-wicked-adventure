// Everything the graphics card must learn before it can draw it, learnt in small bites while the title stands: three builds each surface piece by piece and lets go
// between the pieces, the driver compiles beside it, and what casts a shadow is then shown to the sun a couple at a time, drawing nothing.
import { damp } from './util.js';
const lamp = o => { let n = false; o.traverse(q => { if (q.isLight) n = true; }); return n; };
export class Warm {
  constructor(g) { this.g = g; this.done = false; this.k = 0; this.shown = 0; this.waits = []; this.hold = []; this.ms = 7; }
  /** How long a bite may be, in ms: small while the picture moves, large while somebody waits. */
  pace(ms) { globalThis.compileSlice = this.ms = ms; }
  /** All that the scene shows now (or all it could ever show) for the lens of the game. The state is handed back at once; only the work goes on. */
  look(all, note) {
    const { renderer: r, scene, rig, post } = this.g, P = post.scenePass, T = r.getRenderTarget(), M = r.getMRT(), back = []; if (all) scene.traverse(o => { if (o.isLight) return; if (!o.visible && !lamp(o)) { o.visible = true; back.push([o, 'visible', false]); } if (o.frustumCulled) { o.frustumCulled = false; back.push([o, 'frustumCulled', true]); } });
    P.renderTarget.samples = P.options.samples; P.renderTarget.texture.type = r.getOutputBufferType(); r.setRenderTarget(P.renderTarget); r.setMRT(P._mrt); const work = r.compileAsync(scene, rig.cam, null, e => note?.(e.loaded / Math.max(1, e.total))); r.setRenderTarget(T); r.setMRT(M); for (const [o, k, v] of back) o[k] = v; return work;
  }
  /** Shadows are drawn with a surface of their own, and only a real picture makes it. Each caster stands in one picture with nothing of it to draw. */
  casters() {
    const L = [], had = new Set(), of = new Map(); for (const p of this.g.world.kit.parts.values()) for (const q of [p.mesh, p.pre]) if (q) of.set(q, p);
    this.g.scene.traverse(o => { if (!o.isMesh || !o.castShadow && !of.has(o) || lamp(o)) return; const p = of.get(o); if (!p) { L.push([o, o.material]); return; }
      for (const m of new Set(o === p.pre ? [p.first] : [p.m, p.mk, p.m2, p.then].filter(Boolean))) { const G = o.geometry, k = m.id + Object.entries(G.attributes).map(([k, a]) => k + a.itemSize + (a.array || a.data.array).constructor.name + (a.data?.stride || a.array.length / a.count) + a.normalized).join() + (G.index?.array.BYTES_PER_ELEMENT || 0) + o.castShadow; if (!had.has(k)) { had.add(k); L.push([o, m]); } } }); return L; /* a part of the kit wears several surfaces: one of each kind is enough */
  }
  before() {
    const L = this.queue; if (!L?.length) return; for (let i = 0; i < this.many && L.length; i++) { const [o, m] = L.pop(), up = [], m0 = o.material; o.material = m; for (let p = o; p; p = p.parent) if (!p.visible) { if (p !== o && p.children.some(c => c !== o && c.visible && !up.includes(c))) for (const c of p.children) if (c !== o && c.visible) { c.visible = false; up.push([c, true]); } p.visible = true; up.push([p, false]); }
      const G = o.geometry, n = G.instanceCount, c = o.count, d = G.drawRange.count, f = o.frustumCulled; if (n !== undefined) G.instanceCount = 0; else if (o.isInstancedMesh) o.count = 0; else G.drawRange.count = 0; o.frustumCulled = false; this.hold.push(() => { o.material = m0; for (const [q, v] of up) q.visible = v; if (n !== undefined) G.instanceCount = n; else if (o.isInstancedMesh) o.count = c; else G.drawRange.count = d; o.frustumCulled = f; }); } this.t = performance.now();
  }
  after() { if (!this.hold.length) return; const t = performance.now() - this.t; for (const f of this.hold.reverse()) f(); this.hold.length = 0; this.many = Math.max(1, Math.min(8, Math.round(this.many * (t < this.ms * 2 ? 1.5 : .6)))); if (!this.queue.length) this.gone?.(); }
  shadows() { this.queue = this.casters(); this.all = this.queue.length; this.many = 1; return this.all ? new Promise(r => { this.gone = r; }) : Promise.resolve(); }
  /** Steps with their share of the bar: [share, note => promise]. */
  async run(steps) { const sum = steps.reduce((a, s) => a + s[0], 0); let at = 0; for (const [w, f] of steps) { try { await f(q => { this.k = Math.max(this.k, (at + w * q) / sum); }); } catch (e) { console.error('[warm]', e); } at += w; this.k = at / sum; performance.mark(`boot: step ${at}`); } this.done = true; this.pace(8); for (const f of this.waits.splice(0)) f(); document.body.classList.remove('waking'); }
  /** Somebody wants in before it is finished: the bar comes forward and the bites get larger. */
  hurry(then) { if (this.waits.length) return; this.waits.push(then); this.pace(250); document.body.classList.add('waking'); }
  /** While the picture moves, a bite takes what the processor has left over of each picture: a slow card leaves more room. */
  bar(dt) { if (this.easy && !this.waits.length && !this.done) this.pace(Math.max(6, Math.min(18, 1000 / Math.max(20, this.g.fps || 60) - (this.g.cpuMs || 6) - 4))); if (this.done && this.shown > .999) return; this.shown = damp(this.shown, this.k, 6, dt); this.el ||= document.querySelector('#ready'); if (this.el) { this.el.style.setProperty('--k', this.shown.toFixed(3)); this.el.classList.toggle('full', this.done); } }
}
