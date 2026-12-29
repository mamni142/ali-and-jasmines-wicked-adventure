// Small signs struck in metal: the drawn mark of a charm, a task or an ailment raised in coloured glass on a gold-rimmed seal. Each is made once, the first time somebody asks for it; until then the drawing stands in its place.
import * as THREE from 'three/webgpu';
import { M, V } from '../world/props.js';
import { Cast, turned, cut, brilliant, GOLD, IRON, ENAMEL, GLASS, HOT } from './emblems.js';
import { SIGNS, glyph } from './signs.js';
const NS = 'http://www.w3.org/2000/svg', { PI, cos, sin, abs } = Math, HUES = [18, 218, 188, 274, 352, 40, 262, 33, 128, 333, 165], S = .056, struck = new Map(); export const orders = new Map();
const tone = css => { const h = {}; new THREE.Color(css).getHSL(h); if (h.s < .2) return 7; let b = 0, d = 1e9; HUES.forEach((q, i) => { const e = abs((h.h * 360 - q + 540) % 360 - 180); if (e < d) { d = e; b = i; } }); return b; };
/** The mark for a thing: a picture if the forge has struck it, else the drawing, which is exchanged when it has. */
export const token = (icon, css, size = 46) => { icon = SIGNS[icon] ? icon : 'star'; const n = tone(css), key = `tk${icon}${n}`, url = struck.get(key); if (!url) orders.set(key, [icon, n]); return url ? `<span class="tok real"><img alt="" draggable="false" src="${url}"></span>` : `<span class="tok" data-tk="${key}">${glyph(icon, size * .56)}</span>`; };
export const mint = (key, url) => { struck.set(key, url); orders.delete(key); document.querySelectorAll(`[data-tk="${key}"]`).forEach(e => { e.innerHTML = `<img alt="" draggable="false" src="${url}">`; e.classList.add('real'); e.removeAttribute('data-tk'); }); };
/** An outline of the drawing, walked point by point; corners are kept where the pen turns. */
function walk(e) {
  const L = e.getTotalLength(), n = Math.max(24, Math.min(120, Math.round(L * 2.2))), R = [], at = t => { const p = e.getPointAtLength(t * L); return [(p.x - 12) * S, (12 - p.y) * S]; }; for (let i = 0; i < n; i++) R.push(at(i / n)); const tr = /rotate\((-?[\d.]+)/.exec(e.getAttribute('transform') || ''); if (tr) { const a = -tr[1] * PI / 180; for (const p of R) { const [x, y] = p; p[0] = x * cos(a) - y * sin(a); p[1] = x * sin(a) + y * cos(a); } } return R;
}
const slim = P => P.filter((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length]; return abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 2e-5; });
export function tokenCast(icon, n) {
  const B = new Cast(n), svg = document.createElementNS(NS, 'svg'); svg.innerHTML = SIGNS[icon]; svg.style.cssText = 'position:absolute;width:0;height:0'; document.body.append(svg);
  B.add(turned([[.0001, -.14], [.3, -.12], [.55, -.05], [.74, .02]], 72), null, ENAMEL).add(turned([[.725, -.02], [.735, .08], [.765, .115], [.795, .08], [.81, .06], [.85, .05], [.87, .09], [.905, .135], [.94, .13], [.965, .07], [.975, -.05]], 84), null, GOLD, p => 0);
  for (let i = 0; i < 28; i++) { const a = i / 28 * PI * 2; B.add(new THREE.SphereGeometry(.02, 8, 6), M(cos(a) * .83, sin(a) * .83, .075), GOLD, .1); } for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; B.add(cut([[0, .13], [.085, .02], [.05, -.08], [-.05, -.08], [-.085, .02]], .03, .02, 1), M(cos(a) * .9, sin(a) * .9, .11, 0, 0, a - PI / 2), GOLD, 0, true); }
  for (const e of [...svg.children]) {
    const c = e.getAttribute('class'), parts = e.tagName === 'path' ? e.getAttribute('d').split(/(?=M)/).map(d => { const q = document.createElementNS(NS, 'path'); q.setAttribute('d', d); svg.append(q); return [q, /z\s*$/i.test(d)]; }) : [[e, true]];
    for (const [q, shut] of parts) { const P = walk(q);
      if (c === 'l' || c === 'k') { if (!shut) { const L = q.getTotalLength(), p = q.getPointAtLength(L); P.push([(p.x - 12) * S, (12 - p.y) * S]); } const r = c === 'l' ? .052 : .026, z = c === 'l' ? .1 : .215, pts = P.map(([x, y]) => V(x, y, z)), k = new THREE.CatmullRomCurve3(pts, shut, 'centripetal', 0); B.add(new THREE.TubeGeometry(k, Math.min(140, P.length * 2), r, 9, shut), null, c === 'l' ? GLASS : GOLD, c === 'l' ? .35 : .05); if (!shut) for (const p of [pts[0], pts.at(-1)]) B.add(new THREE.SphereGeometry(r, 12, 8), M(p.x, p.y, p.z), c === 'l' ? GLASS : GOLD, c === 'l' ? .35 : .05); }
      else if (c === 'h') B.add(cut(slim(P), .01, .02, 1), M(0, 0, .19), IRON, .8).add(cut(slim(P).map(([x, y]) => { const m = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]); return [m[0] + (x - m[0]) * .55, m[1] + (y - m[1]) * .55]; }), .02, .015, 2), M(0, 0, .22), HOT, .5);
      else { const O = slim(P); B.add(new THREE.ExtrudeGeometry(new THREE.Shape(O.map(p => new THREE.Vector2(...p))), { depth: .03, bevelEnabled: true, bevelThickness: .045, bevelSize: .05, bevelOffset: 0, bevelSegments: 3 }), M(0, 0, .015), GOLD, .05).add(cut(O, .05, .05, 4), M(0, 0, .08), GLASS, .3); } } }
  svg.remove(); return B.done();
}
