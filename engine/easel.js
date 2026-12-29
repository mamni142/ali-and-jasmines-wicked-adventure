// Pictures painted once and then only looked at (the ground of every country). Their brushes are the heaviest shaders in the game, so all of them are mixed at the same time,
// beside the building of the world, and each picture is painted as soon as the brushes are ready.
import * as THREE from 'three/webgpu';
let jobs = [], wet = null;
/** three learns one lot at a time, so a lot is handed over in one go; the driver then works on all of it side by side. */
const mix = (r, list) => { const G = new THREE.Group(), T = r.getRenderTarget(); for (const l of list) { l.q.frustumCulled = false; l.q.render({ render: q => { l.v = q.material.vertexNode; } }); l.m.vertexNode = l.v; /* the corners a full-screen picture really uses */ G.add(l.q); } r.setRenderTarget(list[0].rt); const D = r.depth; r.depth = false; /* a canvas has no depth, and the brush must be mixed for exactly that */ const p = r.compileAsync(G, list[0].q.camera); r.depth = D; r.setRenderTarget(T); return p; };
export const Easel = {
  /** Layers [brush, canvas], each resting on the one before. The canvases may be used at once; they are filled before the first picture. */
  paint(layers, done) { jobs.push({ L: layers.map(([m, rt]) => ({ q: new THREE.QuadMesh(m), m, rt })), done }); },
  begin(r) {
    const J = jobs, was = globalThis.compileSlice; jobs = []; globalThis.compileSlice = 1e4; const depth = Math.max(...J.map(j => j.L.length)), lots = [];
    wet = (async () => { for (let i = 0; i < depth; i++) { lots.push(mix(r, J.map(j => j.L[i]).filter(Boolean))); await new Promise(q => setTimeout(q)); } globalThis.compileSlice = was; await Promise.all(lots);
      for (const j of J) { for (const { q, m, rt } of j.L) { const T = r.getRenderTarget(), M = r.getMRT(); r.setMRT(null); r.setRenderTarget(rt); q.removeFromParent(); q.render(r); r.setRenderTarget(T); r.setMRT(M); m.dispose(); } j.done?.(); await new Promise(q => setTimeout(q)); } })();
  },
  /** Everything is painted. */
  dry: () => wet
};
