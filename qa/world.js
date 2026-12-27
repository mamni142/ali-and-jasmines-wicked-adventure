// Look at the countries. await import('/qa/world.js'); await see('name', [[x,z],...])
await import('/qa/tree.js'); const g = M.W; if (g.state === 'title') { for (let i = 0; i < 40 && g.state === "title"; i++) { M.go(.5, 0); if (i > 2) g.start(); await new Promise(r => setTimeout(r, 150)); } M.go(4, 0); } g.gear.save = () => { }; g.talents.save = () => { };
window.see = async (name, L, box = [.1, .02, .9, .98], w = 1000) => { await crop(name, L.map(([x, z, f]) => () => { M.warp(x, z); M.go(1.4, 1); f && f(g); }), ...box, w); return { calls: g.renderer.info.render.drawCalls, tri: g.renderer.info.render.triangles }; };
/** Loot of every tier in a row, and a caster aiming past a boulder. */
window.spread = async (x, z) => { const L = M.L; M.warp(x, z); M.go(1, 0); g.enemies.list.length = 0; g.drops.items.length = 0; ['boots', 'hat', 'cloak', 'amulet', 'staff'].forEach((slot, t) => { const it = L.roll({ lvl: 5, tier: t, slot }); g.drops.spill(it, x - 5 + t * 2.5, z - 2.2, { v: 0 }); }); M.go(2, 1); };
window.aimAt = async (P0) => { const W = g.world, K = [...new Set([...W.near(...P0)])].filter(c => c.h > .6 && c.r > .4).sort((a, b) => b.r - a.r)[0]; return K; };
