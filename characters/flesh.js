// Which foe is made of what. Pieces that were cut from "cloth" get the stuff they were meant to be: stone, pelt, feather, leather. Straps and wood on a stone body stay leather, a wet nose stays bare.
const STONE = 8, FUR = 9, FEATHER = 10, LEATHER = 11, JELLY = 13;
export const FLESH = { capling: [LEATHER], mossback: [STONE], toad: [LEATHER], emberhound: [FUR, .05], rimefox: [FUR, .075], direwolf: [FUR, .11], drifter: [FUR, .1], yeti: [FUR, .12], galecrow: [FEATHER], harpy: [FEATHER], stonecoil: [STONE], cindergolem: [STONE], automaton: [LEATHER], starling: [JELLY], voidwatcher: [JELLY], chronoknight: [LEATHER] };
/** What shows where they have been struck: [colour, how much it glows]. */
export const WOUND = { default: [[.3, .01, .013], 0], mossback: [[.03, .035, .02], 0], stonecoil: [[.03, .028, .035], 0], cindergolem: [[1, .22, .03], 1.6], automaton: [[.02, .016, .014], 0], scarecrow: [[.5, .33, .11], 0], drifter: [[.12, .3, .5], .4], starling: [[.35, .14, .9], .8], scribe: [[.3, .12, .6], .7], voidwatcher: [[.4, .16, .95], .9], chronoknight: [[.25, .4, 1], .8], rimewraith: [[.2, .6, .95], .7], flameweaver: [[1, .3, .05], 1.2] };
export function flesh(rig, kind) {
  const Q = FLESH[kind]; if (!Q) return rig; const [k, fur] = Q, F = rig.geo.attributes.fx, T = rig.geo.attributes.tint; rig.fur = fur || 0;
  for (let i = 0; i < F.count; i++) if (F.getW(i) === 0 && F.getX(i) <= 0 && F.getY(i) === 0) { const r = T.getX(i), g = T.getY(i), b = T.getZ(i), l = r * .3 + g * .55 + b * .15; F.setW(i, k !== LEATHER && k !== JELLY && kind !== 'emberhound' && r > b * 1.9 && r > g * 1.25 && l < .2 || k === FUR && l < (kind === 'emberhound' ? .0022 : .009) ? LEATHER : k); } return rig;
}
