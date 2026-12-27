// The film as a visitor sees it, from the first picture: await import('/qa/live.js'). Frames, median and worst ms per shot, and every stop over 120 ms.
while (!document.body.classList.contains('title') || document.body.classList.contains('load')) await new Promise(r => setTimeout(r, 20));
const F = window.wickwood.show.film, P = window.wickwood.renderer._pipelines, D = []; let p = performance.now(), n0 = P.caches.size; const t0 = p;
await new Promise(res => { const f = n => { D.push([F.t, n - p, P.caches.size - n0]); n0 = P.caches.size; p = n; if (F.on && n - t0 < 28000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
const med = (a, b) => { const v = D.filter(d => d[0] >= a && d[0] < b).map(d => d[1]).sort((x, y) => x - y); return [v.length, +(v[v.length >> 1] || 0).toFixed(1), Math.round(v.at(-1) || 0)]; };
window.LIVE = { load: Math.round(t0), shots: [med(0, 3.5), med(3.5, 7), med(7, 10.5), med(10.5, 99)], stops: D.filter(d => d[1] > 120 || d[2]).map(d => [+d[0].toFixed(2), Math.round(d[1]), d[2]]).slice(0, 14) };
