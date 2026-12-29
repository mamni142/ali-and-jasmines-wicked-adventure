// How evenly the packed game runs, place by place, in the real loop. const { flow } = await import('/qa/flow.js'); await flow()
// Per place: frames a second, median / 99th / worst ms between pictures, stops over 25 ms, ms of the processor, ms of the graphics card for one picture, draw calls, triangles.
const g = window.wickwood, wait = ms => new Promise(r => setTimeout(r, ms)), q = g.renderer.backend.device?.queue, P = g.player;
export const ready = async () => { while (!g.warm?.done) await wait(200); if (g.state === 'title') { g.start(); await wait(3500); } P.hurt = () => false; };
export const put = async (x, z) => { if (g.state !== 'play') g.setMode('play'); g.enemies.clear(); g.roam.clear(); P.x = x; P.z = z; P.fy = 0; P.vx = P.vz = 0; P.hp = P.max; g.world.resolve(P, P.r); g.rig.pos.set(P.x, 0, P.z); g.world.sky.snap = true; await wait(1800); };
export const gpu = async (n = 30) => { const loop = g.pace; g.pace = { free: false, sent() { } }; await q?.onSubmittedWorkDone(); const t = performance.now(); for (let i = 0; i < n; i++) { g.renderer._nodes.nodeFrame.update(); g.post.render(); } const c = performance.now() - t; await q?.onSubmittedWorkDone(); const all = performance.now() - t; g.pace = loop; return { gpu: +(all / n).toFixed(2), rec: +(c / n).toFixed(2) }; };
export const watch = async (s = 3, act) => { const D = [], C = []; let p = performance.now(); const t0 = p; await new Promise(res => { const f = n => { D.push(n - p); p = n; act?.(n - t0); if (n - t0 < s * 1000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); }); D.shift(); const S = [...D].sort((a, b) => a - b), at = k => +S[Math.min(S.length - 1, S.length * k | 0)].toFixed(1); return { fps: Math.round(1000 * D.length / D.reduce((a, b) => a + b, 0)), med: at(.5), p99: at(.99), max: at(1), stops: D.filter(d => d > 25).length, cpu: +(g.cpuMs || 0).toFixed(1) }; };
export async function flow() {
  await ready(); const H = g.world.houses, out = { size: `${g.canvas.width}x${g.canvas.height}`, low: g.renderer.low };
  const spot = async (n, x, z, act) => { await put(x, z); const w = await watch(3, act), c = await gpu(), I = g.renderer.info.render; out[n] = { ...w, ...c, calls: I.drawCalls, tri: I.triangles }; };
  await spot('clearing', 0, 4); await spot('town', g.world.houses.inn.x + 8, g.world.houses.inn.z + 12);
  for (const k in H.holds) { const h = H.holds[k]; await spot('front ' + (h.id || k), ...h.at(0, 14)); await spot('hall ' + (h.id || k), ...h.at(0, 4)); }
  return out;
}
