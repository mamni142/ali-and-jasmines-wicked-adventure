// The machine that draws is never handed more pictures than it can keep up with. Left alone the browser lets them pile up, a dozen and more: the hand is then answered a third of a second late, and every so often everything stands still until the pile is gone.
export class Pace {
  constructor(renderer, most = 2) { this.most = most; this.n = 0; this.at = 0; this.queue = renderer.backend.device?.queue; this.gl = this.queue ? null : renderer.backend.gl; this.marks = []; this.back = () => { this.n = Math.max(0, this.n - 1); }; }
  /** May another picture be begun? A drawer that never answers is not waited for longer than a moment. */
  get free() {
    const gl = this.gl, L = this.marks; if (gl) while (L.length) { const s = gl.clientWaitSync(L[0], 0, 0); if (s === gl.TIMEOUT_EXPIRED) break; gl.deleteSync(L.shift()); this.n = L.length; }
    if (this.n < this.most) return true; if (performance.now() - this.at < 400) return false; this.n = 0; for (const s of L.splice(0)) gl.deleteSync(s); return true;
  }
  sent() { this.at = performance.now(); if (this.queue) { this.n++; this.queue.onSubmittedWorkDone().then(this.back, this.back); } else if (this.gl?.fenceSync) { const s = this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (s) { this.marks.push(s); this.gl.flush(); this.n = this.marks.length; } } }
}
