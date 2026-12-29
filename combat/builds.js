// What the talent window knows beyond the rules: numbers for every rank, words to search by, builds worth trying, and codes to share them.
import { TREE, BRANCHES, BY, LEND } from './talents.js';
import { BOOK, CLASSES } from './classes.js';
import { IRON as I } from './blades.js';
const R = (label, f) => ({ label, f }), PLAIN = new Set(['chain', 'splinter', 'hp', 'dashes', 'mend']), LESS = new Set(['guard', 'sig', 'cd', 'dash']);
/** Rows of a talent: a label and its value at rank r. */
export const rows = t => t.lend ? Object.entries(t.lend).map(([k, v]) => R(LEND[k].label(t.el), r => k === 'seek' ? r > 1 ? 'Every cast' : 'Every 3rd cast' : `${LESS.has(k) ? '-' : '+'}${v * r}${PLAIN.has(k) ? '' : '%'}`)) : [];
const hit = (g, n, el) => Math.round(n * g.stats.dmg * g.stats.el[el]), s1 = v => `${Math.round(v * 10) / 10} s`;
/** The real damage of every spell, gear and talents included. */
export const SPELL = {
  whirl: g => [['Ten cuts', `${hit(g, I.whirl.dmg, 'steel')} each`], ['The last one', `${hit(g, I.whirl.last, 'steel')}`], ['Turns for', `${I.whirl.dur} s`]], shoulder: g => [['Everybody met', `${hit(g, I.shoulder.dmg, 'steel')}`], ['Reach', `${I.shoulder.far} paces`], ['Dazed for', '1.1 s']],
  cross: g => [['The cross', `${hit(g, I.cross.dmg, 'steel')}`], ['Reach', `${I.cross.far} paces`]], toll: g => [['The blow', `${hit(g, I.toll.dmg, 'steel')}`], ['Foes below a third', `${hit(g, I.toll.dmg * I.toll.more, 'steel')}`], ['After a kill', 'Ready at once']],
  ground: g => [['Holy ground', `${hit(g, I.ground.dmg, 'holy')} per 0.5 s`], ['Mends', `${I.ground.mend} per 0.5 s, friends too`], ['Lasts', `${I.ground.dur} s`]], ram: g => [['Everybody met', `${hit(g, I.ram.dmg, 'holy')}`], ['Shield', `${Math.round(I.ram.shield * (1 + (g.stats.shieldK || 0)))} damage`], ['Reach', `${I.ram.far} paces`]],
  fist: g => [['The pillar', `${hit(g, I.fist.dmg, 'holy')}`], ['Bolts along the ground', `${hit(g, I.fist.side, 'holy')} each`]], thrown: g => [['On the way out', `${hit(g, I.thrown.dmg, 'holy')}`], ['And back', `${hit(g, I.thrown.dmg, 'holy')}`], ['Reach', `${I.thrown.far} paces`]],
  nova: g => [['The wall', `${hit(g, 40, 'fire')}`], ['Burning ground', `${hit(g, 4, 'fire')} per 0.4 s`], ['Throws foes', 'Back']], mantle: g => [['Shield', `${Math.round(40 * (1 + (g.stats.shieldK || 0)))} damage`], ['Close foes burn', `${hit(g, 6, 'fire')} per 0.4 s`], ['Last burst', `${hit(g, 32, 'fire')}`]], solar: g => [['The sun', `${hit(g, 6, 'fire')} per 0.2 s`], ['Last blast', `${hit(g, 58, 'fire')}`], ['Lasts', '2 s']],
  meteor: g => [['Nine meteors', `${hit(g, 25, 'fire')} each`], ['The last one', `${hit(g, 44, 'fire')}`], ['Burning ground', `${hit(g, 5, 'fire')} per 0.4 s`]],
  ring: g => [['The ring', `${hit(g, 24, 'lightning')}`], ['Two tethers', `${hit(g, 8, 'lightning')} per 0.25 s`], ['Hold for', '2.2 s']], rush: g => [['Everything passed', `${hit(g, 26, 'lightning')}`], ['Reach', '8 paces'], ['Untouchable', '0.35 s']], spike: g => [['Each strike', `${hit(g, 22, 'lightning')}`], ['Strikes', '10 in 5 s'], ['Reach', '5 paces']],
  surge: g => [['Three surges', `${hit(g, 19, 'lightning')} per leap`], ['Foes reached', `${8 + g.stats.chain}`], ['Final burst', `${hit(g, 18, 'lightning')}`]],
  rime: g => [['The crown', `${hit(g, 34, 'frost')}`], ['Freeze', s1(2.2 * g.stats.freeze)]], aegis: g => [['Shield', `${Math.round(50 * (1 + (g.stats.shieldK || 0)))} damage`], ['Shatter', `${hit(g, 26, 'frost')}`], ['Freeze', s1(1.6 * g.stats.freeze)]], lances: g => [['Fourteen lances', `${hit(g, 12, 'frost')} each`], ['Pierces', '2 foes'], ['Chills', '3 hits freeze']], bubble: g => [['When it bursts', `${hit(g, 36, 'frost')}`], ['Freeze', s1(2 * g.stats.freeze)], ['Slows', '45%']],
  stones: g => [['Inner ring', `${hit(g, 26, 'arcane')}`], ['Outer ring', `${hit(g, 22, 'arcane')}`], ['Throws foes', 'Outwards']], twin: g => [['Pull', `${hit(g, 6, 'arcane')} per 0.2 s`], ['Collapse', `${hit(g, 60, 'arcane')}`], ['Lasts', '1.4 s']], blink: g => [['Reach', '7 paces'], ['Each end bursts', `${hit(g, 18, 'arcane')}`], ['Untouchable', '0.4 s']], torrent: g => [['Twenty-four stars', `${hit(g, 7.5, 'arcane')} each`], ['Lasts', '1.6 s'], ['Fracture', '4 s']]
};
export const SCALE = Object.fromEntries(Object.values(BOOK).map(b => [b.id, ['Power', `${b.el[0].toUpperCase()}${b.el.slice(1)} Damage`, ...({ aegis: ['Shields'], mantle: ['Shields'], surge: ['Chains'], rime: ['Freeze'], bubble: ['Freeze'], twin: ['Pull'], solar: ['Pull'] }[b.id] || ['Crit'])]]));
/** Every word of the query must be found in the name, the tags or the description. */
export const finds = (t, q) => { const s = `${t.name} ${t.tags} ${t.tags.includes('Crit') ? 'critical' : ''} ${t.text(1)}`.toLowerCase(); return q.toLowerCase().split(/\s+/).filter(Boolean).every(w => s.includes(w)); };

/** A build for each branch: straight down to its crown, then what helps most from the branch beside it. */
const order = (c, p) => { const O = [], down = (b, part) => { const L = TREE[c].filter(t => t.p === b); for (const t of L) if (!part || t.row < 4) for (let i = 0; i < t.max; i++) O.push(t.id); }; down(p); down((p + 1) % 3, true); return O.slice(0, 29); };
export const BUILDS = BRANCHES.map((T, c) => T.map((b, p) => ({ p, c, name: b.name, text: b.tip, order: order(c, p) })));
/** The first n points of a build, as ranks. */
export const plan = (b, n) => { const has = {}; b.order.slice(0, n).forEach(id => { has[id] = (has[id] || 0) + 1; }); return has; };

const MARK = 'PSCWKH';
/** A build as a short word: the school, two bits for every talent, then the two keys. */
export const encode = T => { let n = 1n; for (const t of T.list) n = n * 4n + BigInt(T.rank(t.id)); const K = [T.school.util, ...T.school.learn], q = T.quick.map(k => k ? K.indexOf(k) : '-').join(''); return `W${MARK[T.c]}${n.toString(36).toUpperCase()}.${q}`; };
export function decode(s) {
  const m = /^W([PSCWKH])([0-9A-Z]{2,14})(?:\.([0-2-]{2}))?$/.exec(s.trim()); if (!m) return null; const c = MARK.indexOf(m[1]), K = [CLASSES[c].util, ...CLASSES[c].learn]; let n = 0n; for (const q of m[2]) n = n * 36n + BigInt(parseInt(q, 36)); const has = {}; for (const t of [...TREE[c]].reverse()) { const r = Number(n % 4n); n /= 4n; if (r > t.max) return null; if (r) has[t.id] = r; } if (n !== 1n) return null;
  return { c, has, quick: [...(m[3] || '--')].map(q => q === '-' ? null : K[+q]) };
}
