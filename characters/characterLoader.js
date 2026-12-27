// Optional sculpted heroes: put ali.glb or jasmine.glb in models/ and they replace the built-in figure.
// The hidden LiveRig keeps running underneath, so staff light, spell origins and hit logic stay the same.
import * as THREE from 'three/webgpu';
import { texture, uniform, uv, vec3, float, mix, smoothstep, dot, normalize, normalLocal, normalWorld, positionLocal, positionWorld, step } from 'three/tsl';
import { U, canopy } from '../engine/shaders.js';

const FILES = ['ali', 'jasmine'], CLIPS = { idle: /idle|stand|breath/i, run: /run|jog|sprint/i, walk: /walk/i, cast: /cast|spell|magic|attack|shoot|staff/i, dash: /dash|roll|dodge/i, hurt: /hit|hurt|damage/i, dead: /death|dead|die/i };
/** The same look as the built-in heroes: three painted bands, warm rim, spell sheen, darker near the boots. */
function paint(src, u) {
  const m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide }), base = (src.map ? texture(src.map, uv()).rgb : vec3(1)).mul(uniform(src.color ? src.color.clone() : new THREE.Color(1, 1, 1)));
  const N = normalize(normalWorld), L = dot(N, normalize(vec3(-.62, 1, .42))), fr = dot(N, U.view).clamp(0, 1).oneMinus().pow(2.6), sv = U.spark.xyz.sub(positionWorld), sl = sv.length().max(.05);
  const band = mix(mix(vec3(.46, .38, .82), vec3(.78, .7, .95), smoothstep(-.2, -.1, L)), vec3(1.12, 1.07, 1), smoothstep(.3, .4, L)), c = base.mul(band).mul(smoothstep(0, 1.7, positionWorld.y).mul(.35).add(.72));
  m.colorNode = c.mul(mix(vec3(1), canopy(positionWorld), .6));
  m.emissiveNode = c.mul(.11).add(c.add(.04).mul(fr).mul(u.rim).mul(.9)).add(U.sparkC.mul(smoothstep(U.spark.w, .4, sl)).mul(fr.add(.12)).mul(dot(N, sv.div(sl)).mul(.6).add(.4).clamp(0, 1))).add(vec3(1, .86, .72).mul(u.fx.x).mul(fr.add(.16)));
  if (src.emissive && (src.emissiveMap || src.emissive.getHex())) m.emissiveNode = m.emissiveNode.add((src.emissiveMap ? texture(src.emissiveMap, uv()).rgb : vec3(1)).mul(uniform(src.emissive.clone())).mul(2.5));
  if (src.map && (src.alphaTest > 0 || src.transparent)) m.maskNode = texture(src.map, uv()).a.greaterThan(Math.max(.3, src.alphaTest));
  return m;
}
export class ModelHero {
  constructor(gltf, rig, scene, height = 1.95) {
    const inner = gltf.scene, box = new THREE.Box3().setFromObject(inner), k = height / Math.max(.01, box.max.y - box.min.y); this.root = new THREE.Group(); inner.scale.multiplyScalar(k); inner.position.set(-(box.min.x + box.max.x) / 2 * k, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k); this.root.add(inner); this.rig = rig;
    const all = []; inner.traverse(o => { if (o.isMesh) all.push(o); });
    for (const o of all) {
      const mats = [].concat(o.material).map(s => paint(s, rig.u)); o.material = Array.isArray(o.material) ? mats : mats[0]; o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
      const size = new THREE.Vector3(); o.getWorldScale(size); const ink = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, color: 0x0a0610 }); ink.positionNode = positionLocal.add(normalLocal.mul(.011 / Math.max(1e-5, size.x)));
      const line = o.clone(false); line.material = ink; line.castShadow = line.receiveShadow = false; line.frustumCulled = false; if (o.isSkinnedMesh) line.bind(o.skeleton, o.bindMatrix); o.parent.add(line);
    }
    this.mix = new THREE.AnimationMixer(inner); this.act = {}; for (const n in CLIPS) { const c = gltf.animations.find(a => CLIPS[n].test(a.name)); if (c) { const a = this.act[n] = this.mix.clipAction(c); if (n === 'dead' || n === 'cast' || n === 'hurt' || n === 'dash') { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } } }
    this.act.idle ||= gltf.animations[0] && this.mix.clipAction(gltf.animations[0]); this.act.run ||= this.act.walk; scene.add(this.root);
  }
  play(n) { const a = this.act[n] || this.act.idle; if (!a || a === this.cur) return; a.reset().setEffectiveWeight(1).fadeIn(.12).play(); this.cur?.fadeOut(.12); this.cur = a; }
  /** s is the same state the built-in pose functions read. */
  drive(s, dt) {
    const casting = s.atk < 1; if (casting && s.atk < (this.lastAtk ?? 9) && this.cur === this.act.cast) this.act.cast?.reset(); this.lastAtk = s.atk;
    this.play(s.dead > 0 ? 'dead' : s.dash > .4 && this.act.dash ? 'dash' : casting && this.act.cast ? 'cast' : s.hurt > .3 && this.act.hurt ? 'hurt' : s.spd > .15 ? 'run' : 'idle'); if (this.cur === this.act.run && this.cur) this.cur.timeScale = Math.max(.5, s.spd); this.mix.update(dt);
    const u = this.rig.u; this.root.position.copy(u.pos.value); this.root.rotation.set(0, this.rig.yaw, 0); this.root.scale.set(u.sq.value.x, u.sq.value.y, u.sq.value.x); this.root.rotateX(s.dash * .3);
  }
}
/** data: ArrayBuffer of a .glb file */
export async function applyModel(rig, scene, data) { const { GLTFLoader } = await import('../vendor/gltf/GLTFLoader.js'), gltf = await new GLTFLoader().parseAsync(data, ''); rig.model = new ModelHero(gltf, rig, scene); return rig.model; }
export async function loadModels(heroes, scene) {
  const listed = (document.querySelector('meta[name="hero-models"]')?.content || '').split(/[\s,]+/); // index.html names the files that exist, so nothing is requested in vain
  await Promise.all(FILES.map(async (n, i) => { if (!listed.includes(n)) return; try { const r = await fetch(`./models/${n}.glb`); if (!r.ok) return; const d = await r.arrayBuffer(); if (d.byteLength > 20 && new DataView(d).getUint32(0, true) === 0x46546c67) await applyModel(heroes[i].rig, scene, d); } catch (e) { console.warn(`models/${n}.glb was skipped:`, e.message); } }));
}
