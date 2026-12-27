// What the talent window knows beyond the rules: numbers for every rank, words to search by, builds worth trying, and codes to share them.
import { TALENTS, BY } from './talents.js';
const pc = (n, r) => `+${n * r}%`, R = (label, f) => ({ label, f });
/** Rows per talent: a label and its value at rank r. `g` gives the spells their real damage, gear and talents included. */
export const ROWS = {
  kindle: [R('Fire damage', r => pc(5, r)), R('Lightning damage', r => pc(5, r))], wild: [R('Burning damage', r => pc(30, r))], wire: [R('Chain Arc jumps', r => `+${r}`)], cruel: [R('Fire crit chance', r => pc(5, r)), R('Lightning crit chance', r => pc(5, r))], broad: [R('Fire blast size', r => pc(12, r)), R('Lightning blast size', r => pc(12, r))], edge: [R('Crit damage', r => pc(20, r))],
  storm: [R('Reaction damage', r => pc(30, r)), R('Cooldown per crit', () => '-0.5 s, twice a second')], cold: [R('Frost damage', r => pc(5, r)), R('Damage taken', r => `-${2 * r}%`)], brittle: [R('Damage to frozen foes', r => pc(15, r))], hide: [R('Max health', r => `+${15 * r}`)], deep: [R('Freeze duration', r => pc(15, r))], burst: [R('Shatter damage nearby', r => `${16 * r}`)], rime: [R('Frost Nova shield', r => `${14 * r}`)], ever: [R('Lances', () => 'Freeze on touch'), R('Shield per shatter', () => '+10')],
  reader: [R('Arcane damage', r => pc(5, r)), R('Signature cooldown', r => `-${3 * r}%`)], swarm: [R('Extra Seeker Orb', r => r > 1 ? 'Every cast' : 'Every 3rd cast')], feet: [R('Move speed', r => pc(4, r)), R('Dash cooldown', r => `-${10 * r}%`)], fold: [R('Signature cooldown', r => `-${7 * r}%`), R('Talent spell cooldown', r => `-${7 * r}%`)], well: [R('Vortex pull', r => pc(25, r)), R('Vortex size', r => pc(8, r))], step: [R('Dash charges', r => `+${r}`)], free: [R('Blink returns', () => 'All dashes'), R('Leaves behind', () => 'A singularity')]
};
const hit = (g, n, el) => Math.round(n * g.stats.dmg * g.stats.el[el]), s1 = v => `${Math.round(v * 10) / 10} s`;
export const SPELL = {
  meteor: g => [['Nine meteors', `${hit(g, 25, 'fire')} each`], ['The last one', `${hit(g, 44, 'fire')}`], ['Burning ground', `${hit(g, 5, 'fire')} per 0.4 s`]], surge: g => [['Three surges', `${hit(g, 19, 'lightning')} per leap`], ['Foes reached', `${8 + g.stats.chain}`], ['Final burst', `${hit(g, 18, 'lightning')}`]], lances: g => [['Fourteen lances', `${hit(g, 12, 'frost')} each`], ['Pierces', '2 foes'], ['Chills', '3 hits freeze']],
  aegis: g => [['Shield', '50 damage'], ['Shatter', `${hit(g, 26, 'frost')}`], ['Freeze', s1(1.6 * g.stats.freeze)]], twin: g => [['Pull', `${hit(g, 6, 'arcane')} per 0.2 s`], ['Collapse', `${hit(g, 60, 'arcane')}`], ['Lasts', '1.4 s']], blink: g => [['Reach', '7 paces'], ['Each end bursts', `${hit(g, 18, 'arcane')}`], ['Untouchable', '0.4 s']]
};
export const SCALE = { meteor: ['Spell Power', 'Fire Damage', 'Crit', 'Broad Ruin'], surge: ['Spell Power', 'Lightning Damage', 'Crit', 'Live Wire'], lances: ['Spell Power', 'Frost Damage', 'Crit', 'Everwinter'], aegis: ['Spell Power', 'Frost Damage', 'Deep Winter'], twin: ['Spell Power', 'Arcane Damage', 'Heavy Stars'], blink: ['Spell Power', 'Arcane Damage', 'Unbound'] };
export const TAGS = {
  kindle: 'Fire Lightning Damage', wild: 'Fire Burn Damage', wire: 'Lightning Chain AOE', cruel: 'Fire Lightning Crit', broad: 'Fire Lightning AOE', edge: 'Crit Damage', meteor: 'Spell Fire AOE Burn', surge: 'Spell Lightning Chain AOE', storm: 'Reactions Crit Cooldown', cold: 'Frost Damage Defence', brittle: 'Frost Freeze Damage', hide: 'Health Defence', deep: 'Frost Freeze', burst: 'Frost Freeze AOE Shatter', rime: 'Frost Shield Defence', lances: 'Spell Frost Freeze Pierce', aegis: 'Spell Frost Freeze Shield AOE', ever: 'Frost Freeze Shield Shatter',
  reader: 'Arcane Damage Cooldown', swarm: 'Arcane Seekers', feet: 'Move Dash Cooldown', fold: 'Cooldown', well: 'Arcane Vortex AOE', step: 'Dash Mobility', twin: 'Spell Arcane Vortex AOE', blink: 'Spell Arcane Mobility AOE', free: 'Arcane Dash Vortex Cooldown'
};
/** Every word of the query must be found in the name, the tags or the description. */
export const finds = (t, q) => { const s = `${t.name} ${TAGS[t.id]} ${TAGS[t.id].includes('Crit') ? 'critical' : ''} ${t.text(1)}`.toLowerCase(); return q.toLowerCase().split(/\s+/).filter(Boolean).every(w => s.includes(w)); };

const L = s => s.split(' ').flatMap(w => { const [id, n = 1] = w.split('*'); return Array(+n).fill(id); });
export const BUILDS = [
  { p: 0, name: 'Stormfire', text: 'Start here. Burn a crowd, then let every critical strike bring your meteors back sooner.', order: L('kindle*3 wire cruel*2 broad meteor edge surge cruel storm wild*2 wire edge broad reader feet reader fold*3 feet reader step swarm step swarm') },
  { p: 1, name: 'Everwinter', text: 'The safest road. Freeze them, break them, and stand behind the ice while they come.', order: L('cold*3 hide deep*2 burst lances rime aegis deep ever brittle*2 hide burst rime reader feet reader fold*3 feet reader step swarm step swarm') },
  { p: 2, name: 'Falling Star', text: 'Never where they strike. Drag them into the dark and be gone before it closes.', order: L('reader*3 feet fold*2 step blink well twin fold free swarm*2 feet well step cold*3 hide deep*3 hide rime*2 brittle*2') }
];
/** The first n points of a build, as ranks. */
export const plan = (b, n) => { const has = {}; b.order.slice(0, n).forEach(id => { has[id] = (has[id] || 0) + 1; }); return has; };

/** A build as a short word: two bits for every talent, then the two keys. */
export const encode = T => { let n = 1n; for (const t of TALENTS) n = n * 4n + BigInt(T.rank(t.id)); const q = T.quick.map(k => k ? TALENTS.findIndex(t => t.id === k).toString(36) : '-').join(''); return `WW${n.toString(36).toUpperCase()}.${q}`; };
export function decode(s) {
  const m = /^WW([0-9A-Z]{2,14})(?:\.([0-9a-z-]{2}))?$/.exec(s.trim()); if (!m) return null; let n = 0n; for (const c of m[1]) n = n * 36n + BigInt(parseInt(c, 36)); const has = {}; for (const t of [...TALENTS].reverse()) { const r = Number(n % 4n); n /= 4n; if (r > t.max) return null; if (r) has[t.id] = r; } if (n !== 1n) return null;
  return { has, quick: [...(m[2] || '--')].map(c => c === '-' ? null : TALENTS[parseInt(c, 36)]?.id).map(id => BY[id]?.art ? id : null) };
}
