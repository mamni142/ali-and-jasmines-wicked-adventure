// What the hero does when something new is put on: a short, proud gesture for each place on the body.
import * as THREE from 'three/webgpu';
import { TAU, clamp } from '../engine/util.js';
import { reach, turnStaff } from './casting.js';
import { place } from './locomotion.js';
const sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, env = (u, a, b) => sm(0, a, u) * (1 - sm(b, 1, u)), H = new THREE.Vector3(), V = new THREE.Vector3(), W = (p, n) => p.w[p.rig.bone[n]];
export const LASTS = { staff: 1.7, hat: 1.25, cloak: 1.3, boots: 1.15, amulet: 1.35, ring: 1.45 };
/** Which part the sparks fly from, and when. */
export const SPARK = { staff: ['orb', .74], hat: ['head', .4], cloak: ['body', .3], boots: ['footL', .5], amulet: ['body', .42], ring: ['foreL', .45] };
/** pose is the resting pose of this frame; u runs 0..1. */
export function flourish(pose, kind, u) {
  const b = pose.b, w = env(u, .2, .78);
  if (kind === 'staff') { // up it goes, twice round over the hand, and then the crystal is thrust at the sky
    const spin = sm(.16, .62, u), hit = sm(.6, .74, u), a = -Math.sin(spin * Math.PI) * .22; b.hips.y += hit * w * .02 - sm(.05, .2, u) * (1 - sm(.2, .4, u)) * .05; b.body.rx += w * (-.1 - hit * .1); b.body.ry += w * (-.2 + hit * .16); b.head.rx -= w * (.12 + hit * .16);
    place(pose, 'hips'); place(pose, 'body'); H.set(-.27 + hit * .06, .5 + hit * .2, .27 - hit * .07).applyMatrix4(W(pose, 'body')); reach(pose, 'R', H, w); const q = spin * TAU * 2 + a; turnStaff(pose, V.set(Math.sin(q), Math.cos(q), .22 * (1 - hit)).normalize(), w); b.armL.rz += w * (.35 + hit * .35); b.armL.rx -= w * .25; b.foreL.rx -= w * .5;
  } else if (kind === 'hat') { // a hand to the brim, a nod, and chin up
    const nod = sm(.18, .4, u) * (1 - sm(.46, .64, u)); b.head.rx += w * (nod * .34 - (1 - nod) * .1 * sm(.5, .66, u)); b.head.rz += w * .07; b.body.rx += w * nod * .1; place(pose, 'hips'); place(pose, 'body'); place(pose, 'head'); H.set(.2, .27, .17).applyMatrix4(W(pose, 'head')); reach(pose, 'L', H, w);
  } else if (kind === 'cloak') { // the turn itself is made by the whole body; the arms open to let the cloth fly
    b.hips.y -= w * .02; b.body.rx -= w * .07; b.armL.rz += w * 1.02; b.armR.rz -= w * .5; b.armL.rx -= w * .12; b.foreL.rx -= w * .22; b.head.rx -= w * .1;
  } else if (kind === 'boots') { // two light hops, the second one lands with a stamp
    const hop = Math.abs(Math.sin(clamp(u / .72) * TAU)) * (u < .36 ? .62 : u < .72 ? 1 : 0); pose.hop = hop * .17; for (const s of ['L', 'R']) { const k = hop * (s === 'L' === u < .36 ? 1 : .45); b['leg' + s].rx -= k * .75; b['shin' + s].rx += k * 1.15; b['foot' + s].rx += k * .28; } b.body.rx += w * .06 - hop * .1; b.armL.rz += hop * .42; b.armL.rx -= hop * .2; b.head.rx += w * .1;
  } else if (kind === 'amulet') { // hand on the heart, eyes down to it, then up
    const d = 1 - sm(.55, .74, u); b.head.rx += w * (d * .34 - .1); b.body.rx += w * (.05 * d - .06); place(pose, 'hips'); place(pose, 'body'); H.set(.035, .3, .155).applyMatrix4(W(pose, 'body')); reach(pose, 'L', H, w);
  } else { // the hand is held up to the light and turned
    b.head.rx += w * .1; b.head.ry += w * .32; b.head.rz -= w * .08; place(pose, 'hips'); place(pose, 'body'); H.set(.21, .35 + Math.sin(u * 9) * .012, .34).applyMatrix4(W(pose, 'body')); reach(pose, 'L', H, w); b.foreL.ry += w * Math.sin(u * TAU * 1.5) * .8;
  }
}
