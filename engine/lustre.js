// The light on everything that lives: a low sun that runs along silk and steel, the moon behind it, the nearest fires, and whatever burns in one's own hand.
// Only looks. Low and Medium leave it out, and so does a weak graphics chip.
import { Fn, If, uniform, texture, vec2, vec3, vec4, float, dot, cross, normalize, mix, smoothstep, sqrt, sin } from 'three/tsl';
import { U, PYRE, noiseTex } from './shaders.js';
import { skyAt } from './skylight.js';
import { grade, GRADES } from './grade.js';
/** 0 as before, 1 the full light, a little more in Masterly. */
export const LUSTRE = uniform(0);
export const lustreFor = renderer => grade.hear(rich => { const id = GRADES[grade.i].id; LUSTRE.value = rich ? 1.2 : renderer.low || id === 'low' || id === 'medium' ? 0 : 1; PYRE.value = Math.min(1, LUSTRE.value); });
const SUN = normalize(vec3(-.62, .8, .42)), MOON = normalize(vec3(.62, .34, -.72)), at = (u, l = 0) => texture(noiseTex, u).level(float(l));
/** Heavy cloth hangs in folds: how much a normal is turned by them. q: place on the garment, k: how much of it is cloth, down: 0 at the shoulder, 1 at the hem. */
export const folds = Fn(([q, k, down]) => { const o = vec3(0).toVar(); If(k.mul(LUSTRE).greaterThan(.02), () => {
  const u = q.mul(vec3(1.9, .24, 0).xy), a = at(u, 1).r, b = at(u.add(vec3(.018, 0, 0).xy), 1).r, c = at(u.mul(2.3).add(.4), 1).g, d = at(u.mul(2.3).add(vec3(.43, .4, 0).xy), 1).g, s = a.sub(b).mul(4.2).add(c.sub(d).mul(2)); o.assign(vec3(s, 0, s.mul(-.7)).mul(k).mul(down.mul(.7).add(.5)).mul(LUSTRE)); }); return o; });
/** What a hide, a pelt, a stone or a forged plate looks like close by: xyz how it turns the light, w how dark or bright it is there. */
export const pelt = Fn(([q, hide, metal]) => { const o = vec4(0).toVar(); If(hide.add(metal).mul(LUSTRE).greaterThan(.02), () => {
  const w = texture(noiseTex, q.mul(1.7)).rgb, u = q.add(w.xy.sub(.5).mul(.05)), a = texture(noiseTex, u.mul(vec2(10, 2.6))).rgb, b = texture(noiseTex, u.mul(vec2(23, 7))).rgb, d = texture(noiseTex, q.mul(3.1).add(.2)).rgb; // long hairs and cracks, and finer ones between; the hammer's marks
  o.assign(vec4(a.xyz.sub(.5).mul(.62).add(b.xyz.sub(.5).mul(.5)).mul(hide).add(d.xyz.sub(.5).mul(.55).mul(metal)), a.g.sub(.5).mul(1).add(b.g.sub(.5).mul(.75)).add(w.b.sub(.5).mul(.7)).mul(hide).add(d.g.sub(.5).mul(.6).add(b.r.sub(.5).mul(.5)).mul(metal)))); o.mulAssign(LUSTRE.min(1)); }); return o; });
/** n normal, W place in the world, c own colour; metal, silk, hide, skin, hair: how much of each; occ: how open it lies; lamp: xyz the light it carries, w its reach; tint: its colour. */
export const lustre = Fn(([n, W, c, m0, m1, occ, lamp, tint, q]) => { const o = vec3(0).toVar(); If(LUSTRE.greaterThan(.01), () => {
  const metal = m0.x, silk = m0.y, hide = m0.z, skin = m1.x, hair = m1.y, bone = m1.z, V = U.view, nv = dot(n, V).clamp(0, 1).toVar(), fr = nv.oneMinus().toVar(), grain = at(q.mul(5.3)).toVar(), body = c.add(.025).toVar(), pol = metal.mul(.8).add(silk.mul(.42)).add(hide.mul(.34)).add(bone.mul(.4)).add(skin.mul(.2)).add(hair.mul(.3)).min(1).toVar();
  // the low sun: a sharp core and a wide sheen, each in the colour of what it falls on
  const nl = dot(n, SUN), sunny = smoothstep(-.05, .5, nl), h = dot(n, normalize(SUN.add(V))).max(0).toVar(), tone = mix(vec3(1, .88, .68), body.mul(3.2), metal.mul(.75).add(silk.mul(.55)).min(1));
  o.addAssign(tone.mul(h.pow(120).mul(1.7).add(h.pow(22).mul(.42)).mul(pol).mul(grain.g.mul(.9).add(.55)).mul(sunny)));
  o.addAssign(body.mul(vec3(1.25, 1.02, .74)).mul(smoothstep(.15, .95, nl)).mul(.16));
  // silk and hair draw the light out into a band across the threads
  const T = normalize(vec3(0, 1, 0).sub(n.mul(n.y)).add(vec3(grain.r.sub(.5).mul(.3), .001, grain.b.sub(.5).mul(.3)))), th = dot(T, normalize(SUN.add(V))), band = sqrt(th.mul(th).oneMinus().max(0));
  o.addAssign(body.mul(vec3(2.1, 1.8, 1.6)).mul(band.pow(18).mul(sunny.mul(.8).add(.2)).mul(silk.mul(.2).add(hair.mul(.45)))));
  // the moon stands behind them and cuts them out of the ground
  const back = dot(n, MOON).mul(.6).add(.52).clamp(0, 1); o.addAssign(vec3(.42, .6, 1.12).mul(fr.pow(3).mul(back)).mul(body.mul(1.4).add(.24)).mul(2));
  // metal sees the sky
  o.addAssign(skyAt(normalize(n.mul(nv.mul(2)).sub(V)), grain.r.mul(.25).add(.1)).mul(body).mul(metal).mul(fr.mul(fr).mul(1.4).add(.28)));
  // the nearest fires, each from its own side
  for (let i = 0; i < 3; i++) { const b = U.blaze.element(i), D = b.xyz.sub(W).toVar(), d2 = dot(D, D).toVar(), L = D.div(sqrt(d2).max(.05)).toVar(), k = b.w.mul(smoothstep(70, 0, d2)).toVar(), s = dot(n, normalize(L.add(V))).max(0); o.addAssign(vec3(1.3, .58, .2).mul(k).mul(body.mul(dot(n, L).mul(.7).add(.3).clamp(0, 1)).mul(.85).add(s.pow(34).mul(pol).mul(.6)).add(fr.pow(3).mul(dot(n, L).max(0)).mul(.35)))); }
  // what is carried lights the one who carries it
  const D = lamp.xyz.sub(W).toVar(), dl = D.length().max(.08).toVar(), L = D.div(dl).toVar(), k = smoothstep(lamp.w, .1, dl).toVar(); k.mulAssign(k); const hl = dot(n, normalize(L.add(V))).max(0);
  o.addAssign(tint.mul(k).mul(body.mul(dot(n, L).mul(.65).add(.35).clamp(0, 1)).mul(1.1).add(hl.pow(30).mul(pol).mul(.8)).add(fr.pow(2.5).mul(.12))));
  o.mulAssign(occ.mul(.8).add(.2)); o.mulAssign(LUSTRE.div(dot(c, vec3(.3, .55, .15)).mul(5).add(1))); // what is pale already needs little more
}); return o; });
