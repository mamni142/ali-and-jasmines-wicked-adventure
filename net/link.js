// The thread between two players: a five-letter room code finds the friend, then everything runs straight from browser to browser.
// Two channels: one that never waits (where everybody is, thirty times a second) and one that never loses anything (what happened).
const VER = 1, PRE = 'wickwood-coop-', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LOST = 12000, BROKER = ['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected', 'ssl-unavailable'];
export const now = () => performance.now();
/** Five letters nobody can misread, or '' when that is not what was typed. */
export const codeOf = s => { const c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 9); return c.length === 5 && [...c].every(q => ABC.includes(q)) ? c : ''; };
const fresh = () => { const r = new Uint8Array(5); crypto.getRandomValues(r); return [...r].map(v => ABC[v % ABC.length]).join(''); };
const SAY = {
  rtc: 'This browser cannot connect two players directly. Try a current Chrome, Edge, Firefox or Safari.', lib: 'The online part of the game could not be loaded. Check the connection and try again.',
  broker: 'The meeting place cannot be reached from here. If you play inside another page, open the game in a tab of its own.', none: 'Nobody is waiting behind that code. Check the five letters with your friend.',
  p2p: 'The room was found, but the two computers cannot reach each other. Try another network, a phone hotspot for example.', full: 'That adventure already has two heroes.', ver: 'You run different versions of the game. Reload the page on both computers.', lost: 'The connection broke. Your adventure goes on alone.'
};
export class Link {
  /** on: { view(phase, text), open(hello), msg(m), bin(array), gone(why) }, hello(): what to tell the other side first. */
  constructor(on) { this.on = on; this.cfg = window.WICKNET || {}; this.phase = 'off'; this.role = ''; this.code = ''; this.up = false; this.ping = -1; this.n = 0; this.beat = 0; this.raw = new Float32Array(3); addEventListener('pagehide', () => { if (this.up) { this.send({ t: 'bye' }); this.close(); } }); }
  get alive() { return this.up && now() - this.rx < 4000; }
  lib() { return new Promise((ok, no) => { if (!window.RTCPeerConnection) return no('rtc'); if (window.Peer) return ok(); const s = document.createElement('script'); s.src = new URL('./peerjs.min.js', import.meta.url).href; s.onload = () => window.Peer ? ok() : no('lib'); s.onerror = () => no('lib'); document.head.append(s); }); }
  make(id) { const o = { debug: 0, config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }], sdpSemantics: 'unified-plan' } }; for (const k of ['host', 'port', 'path', 'secure', 'key', 'config']) if (this.cfg[k] !== undefined) o[k] = this.cfg[k]; return new window.Peer(id, o); }
  set(phase, text = '') { this.phase = phase; this.on.view(phase, text); }
  fail(why) { const code = this.role === 'guest' ? this.code : ''; this.close(); this.pre = code; this.set('off', SAY[why] || SAY.broker); }
  wait(ms, why) { clearTimeout(this.tm); const id = this.n; this.tm = setTimeout(() => { if (this.n === id && this.phase === 'busy') this.fail(why()); }, ms); }

  /* ---------- opening a room ---------- */
  async host() {
    this.close(); const id = this.n; this.role = 'host'; this.set('busy', 'Lighting a beacon'); try { await this.lib(); } catch (e) { if (this.n === id) this.fail(e); return; } if (this.n !== id) return;
    const go = k => {
      let kept = ''; try { kept = codeOf(sessionStorage.getItem('wickwood-room')); } catch { } const code = !k && kept ? kept : fresh(); let p; try { p = this.peer = this.make(PRE + code); } catch { return this.fail('broker'); } const mine = () => this.n === id && this.peer === p; this.wait(15000, () => 'broker');
      p.on('open', () => { if (!mine()) return; if (this.phase === 'busy') { clearTimeout(this.tm); this.code = code; try { sessionStorage.setItem('wickwood-room', code); } catch { } this.set('room'); } });
      p.on('connection', c => { if (mine()) this.greet(c); }); p.on('disconnected', () => { if (mine() && !p.destroyed) setTimeout(() => { try { if (mine() && !p.destroyed && p.disconnected) p.reconnect(); } catch { } }, 3000); });
      p.on('error', e => { if (!mine() || this.phase !== 'busy') return; if (e?.type === 'unavailable-id' && k < 4) { try { p.destroy(); } catch { } return go(k + 1); } this.fail(e?.type === 'browser-incompatible' ? 'rtc' : 'broker'); });
    }; go(0);
  }
  /** Somebody knocks: the first word has to be a greeting in the same version. */
  greet(c) {
    let ok = false; const tm = setTimeout(() => { if (!ok) try { c.close(); } catch { } }, 20000), no = t => { try { c.send(JSON.stringify({ t })); } catch { } setTimeout(() => { try { c.close(); } catch { } }, 1200); };
    c.on('data', d => { const m = read(d); if (!m) return; if (ok) { if (this.conn === c) this.take(m, String(d).length); return; } if (m.t !== 'hello') return; clearTimeout(tm); if (this.up && this.conn !== c && now() - this.rx < 2500) return no('full'); if (m.v !== VER) return no('ver'); ok = true; if (this.up) this.drop('left'); this.join(c); this.send({ t: 'welcome', v: VER, ...this.on.hello() }); this.on.open(m); this.set('joined'); });
    c.on('close', () => { clearTimeout(tm); if (this.conn === c) { this.drop('left'); this.set('room'); } }); c.on('error', () => { });
  }

  /* ---------- finding a room ---------- */
  async join5(raw) {
    const code = codeOf(raw); if (!code) return this.set('off', 'A room code is five letters and numbers.'); const again = this.tries || 0; this.close(); this.tries = again; const id = this.n; this.role = 'guest'; this.code = code; this.set('busy', again ? 'The thread broke. Tying it again' : `Looking for ${code}`); try { await this.lib(); } catch (e) { if (this.n === id) this.fail(e); return; } if (this.n !== id) return;
    let p, stage = 0; const r = new Uint32Array(2); crypto.getRandomValues(r); try { p = this.peer = this.make(PRE + 'g-' + r[0].toString(36) + r[1].toString(36)); } catch { return this.fail('broker'); } const mine = () => this.n === id && this.peer === p; this.wait(14000, () => stage ? 'p2p' : 'broker');
    p.on('open', () => {
      if (!mine() || stage) return; stage = 1; this.wait(25000, () => 'p2p'); const c = p.connect(PRE + code, { reliable: true, serialization: 'raw' });
      c.on('open', () => { if (!mine()) return; this.conn = c; c.send(JSON.stringify({ t: 'hello', v: VER, ...this.on.hello() })); });
      c.on('data', d => { const m = read(d); if (!m || !mine() || this.conn !== c) return; if (this.up) return this.take(m, String(d).length); if (m.t === 'full' || m.t === 'ver') return this.fail(m.t); if (m.t !== 'welcome') return; if (m.v !== VER) return this.fail('ver'); clearTimeout(this.tm); this.tries = 0; this.join(c); this.on.open(m); this.set('joined'); });
      c.on('close', () => { if (mine() && this.conn === c) this.torn(); }); c.on('error', () => { });
    });
    p.on('error', e => { if (!mine() || this.phase !== 'busy') return; const t = e?.type; if (t === 'peer-unavailable') { if (this.tries) return this.torn(); return this.fail('none'); } this.fail(t === 'browser-incompatible' ? 'rtc' : BROKER.includes(t) ? 'broker' : 'p2p'); });
  }
  /** The guest lost the thread without a goodbye: three more tries before the game goes on alone. */
  torn() { const n = (this.tries || 0) + 1, code = this.code; if (this.up) this.drop('torn'); if (n > 3) { this.tries = 0; return this.fail('lost'); } this.set('busy', 'The thread broke. Tying it again'); const id = this.n; setTimeout(() => { if (this.n === id) { this.tries = n; this.join5(code); } }, 1200); }

  /* ---------- while it holds ---------- */
  join(c) {
    this.conn = c; this.pc = c.peerConnection; this.up = true; this.rx = now(); this.ping = -1; this.late = 0; const pc = this.pc; try { const d = pc.createDataChannel('fast', { negotiated: true, id: 77, ordered: false, maxRetransmits: 0 }); d.binaryType = 'arraybuffer'; d.onmessage = e => { if (this.fast === d && e.data instanceof ArrayBuffer && e.data.byteLength % 4 === 0) this.lag(() => this.quick(new Float32Array(e.data)), true); }; this.fast = d; } catch { this.fast = null; }
    clearInterval(this.iv); this.iv = setInterval(() => this.pulse(), 500);
  }
  pulse() { if (!this.up) return; const r = this.raw; r[0] = 8; r[1] = now(); this.shout(r); if (++this.beat % 4 === 0) { this.send({ t: 'hb' }); this.path(); } if (now() - this.rx > LOST) { if (this.role === 'host') { const c = this.conn; this.drop('left'); try { c.close(); } catch { } this.set('room'); } else this.torn(); } }
  /** Straight from one computer to the other, or by way of a relay? */
  path() { const pc = this.pc; if (!pc?.getStats) return; pc.getStats().then(S => { let id, L = {}; S.forEach(r => { L[r.id] = r; if (r.type === 'transport' && r.selectedCandidatePairId) id = r.selectedCandidatePairId; }); const p = L[id] || Object.values(L).find(r => r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded'); if (p) this.relay = L[p.localCandidateId]?.candidateType === 'relay' || L[p.remoteCandidateId]?.candidateType === 'relay'; }).catch(() => { }); }
  send(o) { try { if (this.conn?.open) { this.conn.send(JSON.stringify(o)); return true; } } catch { } return false; }
  /** The channel that never waits. Until it is open the other one carries the same numbers. */
  shout(f) { const d = this.fast; try { if (d?.readyState === 'open') { if (d.bufferedAmount < 4096) d.send(f); } else if (f[0] !== 8 && (this.slow = !this.slow)) this.send({ t: 'q', f: Array.from(f) }); } catch { } }
  quick(f) { this.rx = now(); if (f[0] === 8) { f[0] = 9; this.shout(f); } else if (f[0] === 9) { const t = now() - f[1]; if (t >= -1 && t < 5000) this.ping = this.ping < 0 ? t : this.ping * .75 + t * .25; } else this.on.bin(f); }
  take(m) { this.lag(() => { if (!this.up) return; this.rx = now(); if (m.t === 'hb') return; if (m.t === 'bye') { if (this.role === 'host') { this.drop('left'); this.set('room'); } else { this.close('left'); this.set('off', 'Your friend closed the room. Your adventure goes on alone.'); } return; } if (m.t === 'q') { if (Array.isArray(m.f) && m.f.length < 900) this.quick(Float32Array.from(m.f)); return; } this.on.msg(m); }); }
  /** For tests: window.WICKNET = { lag: { ms, jit, loss } } makes the thread as bad as wanted. */
  lag(fn, lossy) { const L = this.cfg.lag; if (!L) return fn(); if (lossy && Math.random() < (L.loss || 0)) return; const d = (L.ms || 0) + Math.random() * (L.jit || 0); if (lossy) return void setTimeout(fn, d); this.late = Math.max(now() + d, this.late || 0); setTimeout(fn, this.late - now()); }
  drop(why) { if (!this.up) return; this.up = false; clearInterval(this.iv); this.conn = this.pc = this.fast = null; this.ping = -1; this.on.gone(why); }
  close(why = 'left') { this.n++; clearTimeout(this.tm); const { conn, peer } = this; this.drop(why); this.conn = this.peer = null; this.tries = 0; this.role = this.code = ''; this.phase = 'off'; try { conn?.close(); } catch { } try { peer?.destroy(); } catch { } }
  leave() { if (this.up) this.send({ t: 'bye' }); const { conn, peer } = this; this.peer = null; setTimeout(() => { try { conn?.close(); } catch { } try { peer?.destroy(); } catch { } }, 250); this.close(); this.set('off'); }
}
const read = d => { try { const m = typeof d === 'string' && d.length < 200000 ? JSON.parse(d) : null; return m && typeof m === 'object' && typeof m.t === 'string' ? m : null; } catch { return null; } };
