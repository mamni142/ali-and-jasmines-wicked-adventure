// The numbers on the character sheet: a small sculpted sign for each, and in plain words what it does and how it is worked out.
import { pic, emblem } from './icons.js';
import { soak, mightAt } from '../combat/math.js';
const ico = (key, body) => pic('st' + key, 48, `<g filter="url(#drop)"><g filter="url(#metal)">${body}</g></g>`), g = 'fill="url(#gold)"', i = 'fill="url(#iron)"';
const BODY = {
  power: `<path ${g} d="M24 2 28 15 41 9 34 21 46 24 34 28 40 40 28 34 24 46 20 34 8 40 14 28 2 24 14 21 7 9 20 15Z"/><path fill="url(#arcaneA)" d="m24 14 7 10-7 11-7-11Z"/>`,
  crit: `<path ${g} d="M24 3a21 21 0 1 0 0 42 21 21 0 0 0 0-42Zm0 6a15 15 0 1 1 0 30 15 15 0 0 1 0-30Z"/><path ${i} d="M22 0h4v12h-4ZM22 36h4v12h-4ZM0 22h12v4H0ZM36 22h12v4H36Z"/><path fill="url(#fireA)" d="m24 15 3 6 6 3-6 3-3 6-3-6-6-3 6-3Z"/>`,
  critDmg: `<path ${i} d="M41 3 45 7 21 33l-6-6Z"/><path fill="#dfe6f5" d="M41 3 18 26l-1.500-1.500L36 5Z"/><path ${g} d="m9 23 16 16-4 3-5-5-9 9-5-5 9-9-5-5Z"/><path fill="url(#fireA)" d="M33 30c5 5 7 8 6 12a5 5 0 0 1-10 0c0-4 3-6 4-12Z"/>`,
  cast: `<path ${g} d="M9 2h30v7H9ZM9 39h30v7H9Z"/><path ${i} d="M13 9h22c0 8-7 11-7 15s7 7 7 15H13c0-8 7-11 7-15s-7-7-7-15Z"/><path fill="url(#lightningB)" d="M17 14h14c-2 4-5 6-7 9-2-3-5-5-7-9ZM16 38c2-5 5-7 8-9 3 2 6 4 8 9Z"/>`,
  move: `<path ${i} d="M18 6h13l-1 17 13 8c3 2 3 5 2 9H15c-1-10 3-20 3-34Z"/><path ${g} d="M15 40h31v5H15ZM17 6h15v6H17Z"/><path ${g} d="M17 20C10 21 4 18 1 12c0 7 2 11 7 13-3 0-4 0-6-1 2 5 5 7 9 7-2 1-3 1-5 1 3 3 7 4 10 2Z"/>`,
  hp: `<path ${g} d="M24 46C9 35 2 26 2 16 2 3 18-1 24 10c6-11 22-7 22 6 0 10-7 19-22 30Z"/><path fill="#a5101c" d="M24 40C12 31 7 24 7 16c0-8 12-11 17 2 5-13 17-10 17-2 0 8-5 15-17 24Z"/><path fill="#ff8f8a" d="M12 12c3-3 7-1 8 3-4-1-7 1-9 4-1-3 0-5 1-7Z"/>`,
  armor: `<path ${g} d="M24 1 44 8c1 18-5 31-20 39C9 39 3 26 4 8Z"/><path ${i} d="M24 7 38 12c0 13-4 22-14 28C14 34 10 25 10 12Z"/><path ${g} d="M22 9h4v29h-4ZM11 19h26v4H11Z"/><circle ${g} cx="24" cy="21" r="5"/>` };
export const statIcon = k => BODY[k] ? ico(k, BODY[k]) : emblem(k);
const pct = v => `${Math.round(v)}%`, EN = { fire: 'Fire', lightning: 'Lightning', frost: 'Frost', arcane: 'Arcane', steel: 'Steel', holy: 'Holy' };
/** For the note beside a number: what it does, the sum, and where it comes from. */
export function explain(k, G, name) {
  const s = G.sheet(), w = G.sum(), b = G.g.talents.over(G.g.base), v = s[k], from = (own, worn, cap) => [['You, talents and relics', own], [`Worn things${cap ? `, up to ${cap}` : ''}`, worn]];
  const T = {
    power: ['Every spell hits this much harder or softer than its plain damage.', `Damage = spell × ${pct(v)}`, [['Your level', `×${mightAt(G.g.talents.level).toFixed(2)}`], ...from(`+${pct(b.dmg * 100 - 100)}`, `+${w.power}%`)]],
    crit: ['The chance that a hit strikes critically.', `${v} hits of 100 deal ${pct(s.critDmg)} damage`, [...from(pct(b.crit * 100), `+${w.crit}%`), ['Over 65%, half goes to Crit Damage', pct(Math.max(0, b.crit * 100 + w.crit - 65))]]],
    critDmg: ['What a critical hit deals, compared with a plain one.', `Critical hit = damage × ${(v / 100).toFixed(2)}`, from(pct(b.critDmg * 100), `+${w.critDmg}%`)],
    cast: ['Gestures and the wait between primary spells grow shorter.', `Casting time ÷ ${(v / 100).toFixed(2)}, so ${pct(100 - 1e4 / v)} shorter`, from('100%', `+${w.cast}%`, '60%')],
    move: ['How fast you walk and run.', `Walking speed × ${(v / 100).toFixed(2)}`, from(pct(b.speed * 100), `+${w.move}%`, '35%')],
    hp: ['How much you can take before you fall.', `${v - w.hp} of your own + ${w.hp} worn`, null],
    armor: ['Softens every blow. Each point helps a little less than the one before.', `Taken off = ${v} ÷ (${v} + 50 × the foe's level)`, [1, 0, 2].map(i => { const l = G.g.talents.level + [0, 0, 5][i] * 1; return i ? [`From a foe of level ${l}`, pct(soak(v, l) * 100)] : null; }).filter(Boolean)] };
  if (T[k]) return T[k]; return [`${EN[k]} spells deal this much more. It is added to Power.`, `${EN[k]} damage = spell × ${pct(s.power + v * mightAt(G.g.talents.level))}`, from(`+${pct((b.el[k] - 1) * 100)}`, `+${w[k]}%`)];
}
