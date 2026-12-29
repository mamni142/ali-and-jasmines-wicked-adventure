// How much the picture asks of the computer. Auto is the game as it was drawn: nobody but the player ever turns it down.

const auto = strong => strong ? { dpr: 2, sparks: 1.6 } : { dpr: 1.5, sparks: 1.15 };
export const GRADES = [
  { id: 'auto', name: 'Auto', text: 'The full picture, fitted to your graphics chip. This is how the game is meant to look.' },
  { id: 'low', name: 'Low', scale: .7, sparks: .5, text: 'For old computers. Softer edges and fewer sparks, and by far the lightest.' },
  { id: 'medium', name: 'Medium', dpr: 1.25, sparks: .8, text: 'A step lighter: fewer dots on very fine screens, and a few sparks less.' },
  { id: 'high', name: 'High', dpr: 1.5, sparks: 1.5, text: 'Sharp on fine screens, with more embers in the air.' },
  { id: 'ultra', name: 'Ultra', dpr: 2, over: 1.25, sparks: 2.2, text: 'Drawn finer than the screen can show, then drawn down. For strong graphics cards.' },
  { id: 'masterly', name: 'Masterly', dpr: 2, sparks: 2, rich: true, text: 'Twice the grass, each blade with a shadow of its own. Finer shadows, and a deeper shade where things meet the ground. For the strongest computers.' }
];
export const grade = {
  i: 0, sparks: 1.15, ratio: 1.5, ears: [],
  /** Masterly: what the other grades never draw. */
  get rich() { return !!GRADES[this.i].rich; },
  /** fn(rich) now, and again whenever the player changes the grade. */
  hear(fn) { this.ears.push(fn); fn(this.rich); },
  load() { try { const k = GRADES.findIndex(q => q.id === localStorage.getItem('wickwood-grade')); this.i = Math.max(0, k); } catch { } },
  /** The pixel ratio for this screen. */
  dots(strong) { const G = GRADES[this.i], A = auto(strong), d = devicePixelRatio || 1; this.sparks = G.sparks ?? A.sparks; return G.scale ? Math.min(d, 1.5) * G.scale : Math.min(Math.max(d, G.over || 0), G.dpr || A.dpr); },
  set(i, res) { this.i = i; try { localStorage.setItem('wickwood-grade', GRADES[i].id); } catch { } res.resize(); for (const f of this.ears) f(this.rich); },
  /** So many sparks out of n; what is left over is a chance of one more. */
  some(n) { const v = n * this.sparks; return Math.floor(v) + (Math.random() < v % 1 ? 1 : 0); }
};
grade.load();
