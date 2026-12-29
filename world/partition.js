// The land as a chessboard of 24-pace squares, seen from every hero in it. The nine squares round a hero live, the sixteen outside them are only looked after now and then,
// and all beyond sleeps: nothing there is thought about, moved or drawn; a note says who was there and how things stood. Whatever wakes does so a bite at a time.
export const CELL = 24, LIVE = 0, NEAR = 1, ASLEEP = 2;
const at = v => Math.floor(v / CELL + .5);
export class Partition {
  constructor(g) { this.g = g; this.anchors = []; this.jobs = []; this.notes = new Map(); this.beat = 0; this.spent = 0; }
  /** Where the heroes stand, once a frame. A friend who is far away keeps their own nine squares awake. */
  update() {
    const g = this.g, A = this.anchors, B = g.coop?.mate; A.length = 0; A.push(at(g.me.x), at(g.me.z)); if (B) A.push(at(B.x), at(B.z)); this.beat++;
    const t = performance.now(); while (this.jobs.length && performance.now() - t < 2) { const f = this.jobs.shift(); g.safe.run('waking', f); } this.spent = performance.now() - t;
  }
  /** Squares to the nearest hero, counted like a king walks. */
  far(x, z) { const A = this.anchors, X = at(x), Z = at(z); let d = 99; for (let i = 0; i < A.length; i += 2) d = Math.min(d, Math.max(Math.abs(A[i] - X), Math.abs(A[i + 1] - Z))); return d; }
  ring(x, z) { const d = this.far(x, z); return d < 2 ? LIVE : d < 3 ? NEAR : ASLEEP; }
  /** Work that may take several pictures: never more than 2 ms of any one. */
  later(f) { this.jobs.push(f); }
  /** Is it this one's turn, out in the second ring? Every fourth picture, not all in the same one. */
  turn(i) { return (this.beat + i) % 4 === 0; }
  note(key, v) { if (v === null) this.notes.delete(key); else if (v !== undefined) this.notes.set(key, v); return this.notes.get(key); }
  clear() { this.jobs.length = 0; this.notes.clear(); }
}
