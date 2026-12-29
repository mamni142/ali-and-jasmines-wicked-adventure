// What lies behind the pause: a book with two leaves. What the magic does to a foe, and how the game looks and sounds. Kept for next time.
import { STATUS } from '../combat/classes.js';
import { GRADES, grade } from '../engine/grade.js';
import { token } from './tokens.js';
const SIGN = { burn: 'fire', shock: 'bolt', shackle: 'shield', fracture: 'star', freeze: 'ice', slow: 'eye', slam: 'heart', air: 'star', bleed: 'heart', judge: 'star' }, HUE = { fire: '#ff9a4a', lightning: '#8fd0ff', arcane: '#d69bff', frost: '#8ff0ff', steel: '#ff7a70', holy: '#ffdc86' };
const TIPS = [['Throw them together', 'A foe that hits a wall takes damage. One that is frozen when it lands breaks.'], ['Mix two elements', 'Hit a foe with one, then another: relics, the firefly and a friend all bring a second element.'], ['Great foes hold firm', 'They cannot be frozen, thrown or chained. Fill the bar under their health to stagger them instead.']];
const ROWS = [['all', 'Master'], ['music', 'Music'], ['fx', 'Effects']];
export class Settings {
  constructor(g) {
    this.g = g; const box = this.el = document.createElement('div'); box.id = 'panel'; const s = g.sound;
    box.innerHTML = `<h3>Sound</h3>${ROWS.map(([k, n]) => `<label><span>${n}</span><input type="range" min="0" max="100" step="5" data-k="${k}" aria-label="${n} volume"><output></output></label>`).join('')}<button type="button" class="gilt" data-mute></button>`;
    const lore = document.createElement('div'); lore.id = 'lore'; lore.setAttribute('role', 'tabpanel'); lore.setAttribute('aria-labelledby', 'tab0'); box.setAttribute('role', 'tabpanel'); box.setAttribute('aria-labelledby', 'tab1');
    lore.innerHTML = Object.entries(STATUS).map(([k, q]) => `<article style="--c:${HUE[q.el] || '#ffd98a'}"><i>${token(SIGN[k], HUE[q.el] || '#ffd98a', 54)}</i><div><h3>${q.name}</h3><p>${q.text}</p></div></article>`).join('') + `<footer>${TIPS.map(([a, b]) => `<p><b>${a}.</b> ${b}</p>`).join('')}</footer>`;
    box.insertAdjacentHTML('afterbegin', `<h3>Picture</h3><div class="grades" role="radiogroup" aria-label="Picture quality">${GRADES.map((q, i) => `<button type="button" role="radio" data-i="${i}">${q.name}</button>`).join('')}</div><p class="say"></p><button class="gilt" data-gore type="button">Gore: Full</button>`);
    document.querySelector('#book').append(lore, box); this.grades = [...box.querySelectorAll('[data-i]')]; for (const b of this.grades) { b.addEventListener('click', () => { grade.set(+b.dataset.i, g.res); s.play('ui'); this.show(); }); b.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const n = this.grades[(+b.dataset.i + d + GRADES.length) % GRADES.length]; n.focus(); n.click(); }); }
    this.tabs = [0, 1].map(i => document.querySelector('#tab' + i)); this.tabs.forEach((b, i) => { b.addEventListener('click', () => { this.leaf(i); s.play('parchment', .1, i); }); b.addEventListener('keydown', e => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; this.leaf(1 - i); this.tabs[1 - i].focus(); }); }); this.lore = lore; this.leaf(0);
    document.querySelector('#home').addEventListener('click', () => { document.querySelector('#resume').click(); g.tally.home(); }); this.rows = [...box.querySelectorAll('input')];
    const paint = i => { i.style.setProperty('--v', i.value + '%'); i.nextElementSibling.textContent = i.value; };
    for (const i of this.rows) { i.addEventListener('input', () => { paint(i); if (s.muted) this.mute(false); s.volume(i.dataset.k, i.value / 100); }); i.addEventListener('change', () => { if (i.dataset.k !== 'music') s.play('loot1', 0); i.blur(); }); i.addEventListener('keydown', e => { if (/^Arrow|^Home|^End/.test(e.key)) e.stopPropagation(); }); }
    this.btn = box.querySelector('[data-mute]'); this.btn.addEventListener('click', () => this.mute(!s.muted)); this.paint = paint; this.show();
  }
  leaf(i) { this.lore.hidden = i !== 0; this.el.hidden = i !== 1; this.tabs.forEach((b, k) => { b.setAttribute('aria-selected', k === i); b.tabIndex = k === i ? 0 : -1; }); }
  mute(v) { this.g.sound.mute(v); this.show(); }
  show() { const s = this.g.sound; this.grades.forEach((b, i) => { b.setAttribute('aria-checked', i === grade.i); b.tabIndex = i === grade.i ? 0 : -1; }); this.el.querySelector('.say').textContent = GRADES[grade.i].text; for (const i of this.rows) { i.value = Math.round(s.loud[i.dataset.k] * 100); this.paint(i); } this.btn.textContent = s.muted ? 'Sound is off' : 'Sound is on'; this.btn.setAttribute('aria-pressed', !s.muted); this.el.classList.toggle('off', s.muted); }
}
