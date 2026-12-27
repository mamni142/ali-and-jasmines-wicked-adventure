// GPU time of a standing picture. await cost(x, z)
window.cost = async (x, z, n = 24) => { const g = M.W, q = g.renderer.backend.device?.queue; g.enemies.list.length = 0; M.warp(x, z); M.go(1, 1); await q?.onSubmittedWorkDone(); const t = performance.now(); for (let i = 0; i < n; i++) { g.post.render(); } await q?.onSubmittedWorkDone(); return +((performance.now() - t) / n).toFixed(1); };
