// What a piece does, set against the piece worn now. The chronicle, the lots and the vault all read from this one page.
import { TIERS, SLOTS, STATS, SETS, nameOf, fmt, score } from '../combat/loot.js';
import { CAT } from '../combat/catalogue.js';
import { handsOf } from '../characters/staveOf.js';
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const HANDS = { sword: 'the Warrior', hammer: 'the Paladin', staff: 'wizards and witches' };
/** Can this hero use it at all? Weapons go by the hands, everything else fits everybody. */
export const fitsMe = (g, it) => it.kind !== 'staff' || handsOf(it) === g.gear.hands;
export const betterFor = (g, it) => fitsMe(g, it) && score(it) > score(g.gear.on[g.gear.slotFor(it)]) * 1.02;
export const kindName = (it, H) => { const h = it.kind === 'staff' && handsOf(it); return `${TIERS[it.tier].name} ${SLOTS[it.kind === 'ring' ? 'ring1' : it.kind][h === 'sword' ? 2 : h === 'hammer' ? 3 : h ? Math.min(H, 1) : H]}`; };
export function sheet(g, it, more = '') {
  const G = g.gear, H = g.player.hero, old = G.on[G.slotFor(it)], keys = [...new Set([...Object.keys(it.st), ...Object.keys(old?.st || {})])], c = CAT[it.uniq], S = SETS[it.set], own = fitsMe(g, it);
  return `<h4>${esc(nameOf(it, H))}</h4><small>${kindName(it, H)}${own ? betterFor(g, it) ? '<em>Better than what you wear</em>' : '' : `<s>For ${HANDS[handsOf(it)]}</s>`}</small><table>${keys.map(k => { const v = it.st[k] || 0, d = v - (old?.st[k] || 0); return `<tr><th>${STATS[k].name}</th><td>${v ? fmt(k, v) : '0'}</td><td class="${d > 0 ? 'more' : d < 0 ? 'less' : ''}">${d ? fmt(k, d) : 'same'}</td></tr>`; }).join('')}</table>${c?.text ? `<p class="gift">${esc(c.text)}</p>` : ''}${S ? `<p class="gift"><b>${esc(S.name)}</b></p><p>2 pieces: ${esc(S.text2)}</p><p>4 pieces: ${esc(S.text4)}</p>` : ''}${c ? `<p class="lore">${esc(c.lore)}</p>` : ''}${more}`;
}
