import * as THREE from "three";
import { qualityNow } from "./renderer";

// The game's people: Microsoft Rocketbox bodies (MIT) on the Mesh2Motion skeleton, made by scripts/convert-people.mjs. Each file
// holds a "near" body with facial shapes and a light "far" one; one picture (.webp, -s.webp on phones) dresses both. The
// picture's alpha says what a body pixel is (1 skin and shoes, .8 the top, .65 the trousers), so a coat can be any colour.
export type Outfit = { top?: number; low?: number };

/** Clothes for someone whose twin is already in the scene (the first keeps their own). Muted, everyday colours. */
const WARDROBE: Outfit[] = [{}, { top: 0x2f4a63, low: 0x2b2a2c }, { top: 0x6b6a45, low: 0x3a3d47 }, { top: 0x8a4a32, low: 0x24303f }, { top: 0x9a9186, low: 0x33302e }];
export const outfit = (nth: number): Record<string, number> => WARDROBE[nth % WARDROBE.length] as Record<string, number>;

/** The near body only when it is big enough on screen to tell: about 7 m away in play, further through a long lens. */
class Body extends THREE.Object3D { // (not a Group: three never updates those)
  readonly isLOD = true; readonly autoUpdate = true; // three calls update() before it draws
  update(camera: THREE.Camera) {
    const [near, far] = this.children, e = this.matrixWorld.elements, c = camera.matrixWorld.elements, lens = (camera as THREE.PerspectiveCamera).projectionMatrix.elements[5]; if (!far) return;
    const close = Math.hypot(e[12] - c[12], e[13] - c[13], e[14] - c[14]) / lens < (near.visible ? 4.2 : 3.8) * (qualityNow === "lite" ? 0.45 : 1); near.visible = close; far.visible = !close;
  }
}

function material(map: THREE.Texture, means: { top: number; low: number }, o: Outfit = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.85, alphaTest: 0.45, side: THREE.DoubleSide, name: "person" });
  const dye = (hex: number | undefined, mean: number) => { const c = new THREE.Color(hex ?? 0); return new THREE.Vector4(c.r, c.g, c.b, hex === undefined ? 0 : 1 / Math.max(mean, 0.004)); }; // (w: 0 keeps the cloth as it is painted)
  const u = { uTop: { value: dye(o.top, means.top) }, uLow: { value: dye(o.low, means.low) } }; m.userData = { means, u };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec4 uTop, uLow; float pSkin;")
      .replace("#include <map_fragment>", `#include <map_fragment>
        pSkin = .6; if (vMapUv.x < .5 || vMapUv.y < .6667) { // not the strands of hair: their alpha is a cut-out
          float a = diffuseColor.a, lum = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)); vec4 dye = a > .9 ? vec4(0.) : a > .725 ? uTop : uLow;
          if (dye.w > 0.) diffuseColor.rgb = dye.rgb * clamp(mix(1., lum * dye.w, .8), .25, 2.2);
          pSkin = a > .9 ? 1. : 0.; diffuseColor.a = 1.; }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(.9, .62, pSkin);")
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.specularF90 = .3; material.specularColor *= .75;"); // (cloth, hair and skin do not mirror the sky at their edges)
  };
  m.customProgramCacheKey = () => "person"; return m;
}

/** Readies a loaded file (once): its picture, its two bodies as one that switches by size on screen. False if it is some other model. */
export async function dress(model: THREE.Object3D, url: string): Promise<boolean> {
  const near = model.getObjectByName("near") as THREE.SkinnedMesh | undefined, far = model.getObjectByName("far") as THREE.SkinnedMesh | undefined; if (!near?.isSkinnedMesh || !far) return false;
  const map = await new THREE.TextureLoader().loadAsync(url.replace(/\.glb$/, qualityNow === "lite" ? "-s.webp" : ".webp")); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const means = (near.userData.cloth ?? { top: 0.2, low: 0.1 }) as { top: number; low: number }, mat = material(map, means), body = new Body(); body.name = "body"; near.parent!.add(body);
  for (const m of [near, far]) { body.add(m); m.material = mat; m.castShadow = m.receiveShadow = true; m.frustumCulled = true; m.boundingSphere = new THREE.Sphere(m.geometry.boundingSphere!.center.clone(), m.geometry.boundingSphere!.radius * 1.35); }
  near.visible = false; return true;
}
/** Other clothes for one copy (the cached model keeps its own). */
export function wear(root: THREE.Object3D, o: Outfit): void {
  let mat: THREE.Material | null = null;
  root.traverse((x) => { const m = x as THREE.SkinnedMesh; if (!m.isSkinnedMesh || (m.material as THREE.Material).name !== "person") return; const was = m.material as THREE.MeshStandardMaterial; m.material = mat ??= material(was.map!, was.userData.means, o); });
}
export const isPerson = (root: THREE.Object3D) => !!root.getObjectByName("body") && !!root.getObjectByName("far");

/** The clips as these people play them: only the turns of the bones and where the hips are (the clips carry their own body's
 *  proportions too), and less of the clips' slouch in the back and neck; the arms still point where the clip has them. */
const KEEP: Record<string, number> = { spine_01: 0.7, spine_02: 0.45, spine_03: 0.35, neck_01: 0.4, head: 0.5, clavicle_l: 0.5, clavicle_r: 0.5, upperarm_l: 1, upperarm_r: 1 };
const done = new WeakMap<THREE.AnimationClip, THREE.AnimationClip>();
export function forPeople(rig: THREE.Object3D, clip: THREE.AnimationClip, fps = 30): THREE.AnimationClip {
  const old = done.get(clip); if (old) return old;
  const names = Object.keys(KEEP), at = (n: string) => rig.getObjectByName(n)!; if (!names.every(at)) { done.set(clip, clip); return clip; }
  const Q = () => new THREE.Quaternion(), bones: [THREE.Object3D, THREE.Quaternion, THREE.Vector3, THREE.Vector3][] = []; rig.traverse((o) => bones.push([o, o.quaternion.clone(), o.position.clone(), o.scale.clone()]));
  const back = () => { for (const [o, q, p, s] of bones) { o.quaternion.copy(q); o.position.copy(p); o.scale.copy(s); } rig.updateMatrixWorld(true); }; back();
  const rest = new Map(names.map((n) => [n, at(n).getWorldQuaternion(Q())])), n = Math.max(2, Math.round(clip.duration * fps) + 1), times = new Float32Array(n), out = new Map(names.map((k) => [k, new Float32Array(n * 4)]));
  const mixer = new THREE.AnimationMixer(rig), whole = clip.name.startsWith("tired"), id = Q(); mixer.clipAction(clip).play();
  for (let i = 0; i < n; i++) {
    times[i] = Math.min(clip.duration, i / fps); mixer.setTime(i === n - 1 ? clip.duration - 1e-4 : times[i]); rig.updateMatrixWorld(true);
    const world = new Map(names.map((k) => [k, at(k).getWorldQuaternion(Q())])), own = new Map(names.map((k) => [k, at(k).parent!.getWorldQuaternion(Q())]));
    for (const k of names) { const w = world.get(k)!; if (!whole && KEEP[k] < 1) { const d = w.clone().multiply(rest.get(k)!.clone().invert()).slerp(id, 1 - KEEP[k]); w.copy(d.multiply(rest.get(k)!)); }
      out.get(k)!.set((world.get(at(k).parent!.name) ?? own.get(k)!).clone().invert().multiply(w).toArray(), i * 4); }
  }
  mixer.stopAllAction(); mixer.uncacheRoot(rig); back();
  const kept = clip.tracks.filter((t) => t.name === "pelvis.position" || (t.name.endsWith(".quaternion") && !(t.name.slice(0, -11) in KEEP)));
  const made = new THREE.AnimationClip(clip.name, clip.duration, [...kept, ...names.map((k) => new THREE.QuaternionKeyframeTrack(`${k}.quaternion`, times as unknown as number[], out.get(k)! as unknown as number[]))]); done.set(clip, made); return made;
}
