import * as THREE from "three";
import { tiredClips } from "./tired";
import { human, RUN, WALK } from "./stride";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { Era } from "../story/types";
import { retarget } from "./retarget";
import { backpack, wearBag } from "./bag";
import { watchFor, shown } from "./sight";
import type { PunchPose } from "./punch";
import { cadence, runShare } from "./gait";
import { makeFace, type Face } from "./face";
import { sittingDog, type Dog } from "./dog";
import { palm, reach } from "./bikes";
import { dress, forPeople, isPerson, wear } from "./person";

export interface PoseWant { look?: { yaw: number; pitch: number }; crouch?: number; punch?: PunchPose; jump?: number; hurt?: number; chin?: number; pet?: { blend: number; at: THREE.Vector3 }; /* down on one knee, the right hand on `at` */ wave?: { blend: number; t: number; kind?: "raise" | "cheer" | "namaste" } }
export type Motion = "idle" | "walk" | "jog" | "talk" | "tired" | "tiredWalk" | "listen" | "greet" | "arms"; // the last three: the game's people only (elsewhere they are ignored)
export interface Character {
  root: THREE.Group;
  setMotion(speed: number): void;
  play(name: Motion | "loop"): void; // "loop": back to the clip it was loaded with
  update(dt: number): void;
  motion?(): Motion | "loop"; // the clip playing now ("loop": its own looping clip, e.g. sitting)
  setTired?(on: boolean): void; // out of breath: standing, the tired loop; walking, the slumped walk (the next setMotion picks them)
  pose?(k: PoseWant): void; // a code-made pose over the clip (no jump/punch clips in the pack), applied after the mixer: jump/hurt 0..1; punch = engine/punch.ts' sampled keyframe (upper body only)
  face?: Face | null; // his own face (blinks, moods, talking); null on models without facial shapes
  gaze?(p: THREE.Vector3 | null): void; // look at a point in the world: the eyes go first, the head follows
  nod?(): void;
  greet?(how: "wave" | "namaste"): void; // once, then back to what they were doing
  headAt?(out: THREE.Vector3): THREE.Vector3; // between the eyes, in the world
  feet?(): [number, number] | null; // the left/right foot bones' heights above the root, as the mixer last posed them (footsteps)
}

const NAMES: Motion[] = ["idle", "walk", "jog", "talk"];
const LOCO = new Set<string>(["walk", "jog", "tiredWalk"]);
const ALL: Motion[] = [...NAMES, "tired", "tiredWalk", "listen", "greet", "arms"]; // the four loaded clips, the two made in code (engine/tired.ts), then the people's own
/** Ground speed (m/s) a planted foot travels at timeScale 1 on a retargeted avatar (measured, see characters.test.ts), and the fastest
 *  cadence worth playing: the clip is sped up to the movement speed so the feet stay on the ground instead of skating. */
export const STRIDE: Record<"walk" | "jog" | "tiredWalk", { nominal: number; max: number }> = { walk: { nominal: 1.5, max: 2 }, jog: { nominal: 5.17, max: 2 }, tiredWalk: { nominal: 1.45, max: 1.2 } };
export const strideScale = (m: keyof typeof STRIDE, speed: number) => Math.min(STRIDE[m].max, Math.max(0.5, speed / STRIDE[m].nominal));
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // all models and clips are meshopt-compressed

// the four Mesh2Motion clips, loaded once
let clipsP: Promise<{ scene: THREE.Object3D; clips: THREE.AnimationClip[] }> | null = null;
const loadClips = () =>
  (clipsP ??= Promise.all(NAMES.map((n) => loader.loadAsync(`journey/${n}.glb`)))
    .then((g) => { const clips = g.map((x, i) => { const c = x.animations[0]; c.name = NAMES[i]; return c; }); /* named: retarget.ts keys its swing gains and lean on the name */ const rig = g[0].scene; clips[1] = human(rig, clips[1], WALK); clips[2] = human(rig, clips[2], RUN); return { scene: rig, clips: [...clips, ...tiredClips(rig, clips[0], clips[1])] }; }) // + the two tired clips, keyframed on the same rig
    .catch((e) => { clipsP = null; throw e; }));

// the game's people stand and walk their own way: a woman's and a man's clips, once each (their legs are stride.ts's; planted: the ground speed of the standing foot, measured)
const WAYS = { f: { idle: "idle-subtle", walk: "walk-female" }, m: { idle: "", walk: "walk-relaxed" } }, PLANTED = 1.37;
const people = new Map<string, Promise<THREE.AnimationClip[]>>();
function peopleClips(sex: "f" | "m"): Promise<THREE.AnimationClip[]> {
  let p = people.get(sex); if (p) return p;
  const w = WAYS[sex], url = (n: string) => `journey/clips/${n}.glb`;
  p = Promise.all([loadClips(), w.idle ? loadLoop(url(w.idle)) : null, loadLoop(url(w.walk)), ...["idle-listening", "greeting", "idle-foldarms"].map((n) => loadLoop(url(n)))])
    .then(([{ scene, clips }, idle, walk, ...more]) => [idle ?? clips[0], human(scene, walk!, WALK), ...clips.slice(2), ...(more as THREE.AnimationClip[])].map((c) => forPeople(scene, c)));
  p.catch(() => people.delete(sex)); people.set(sex, p); return p;
}

const SURFACE: [RegExp, number][] = [[/hair|lash/i, 0.78], [/head/i, 0.58], [/outfit/i, 0.88], [/cornea/i, 0.08], [/eyeball/i, 0.35], [/teeth/i, 0.4]]; // how rough each part of his own avatars is
// a model plus its clips (indexed like ALL), cached by URL
interface Prepared { model: THREE.Object3D; clips: THREE.AnimationClip[]; shared: boolean; planted?: number; rest?: Map<string, [THREE.Vector3, THREE.Quaternion]> } // rest: how the bones were in the file
const cache = new Map<string, Promise<Prepared>>();

function prepare(url: string): Promise<Prepared> {
  let p = cache.get(url);
  if (!p) {
    p = (async () => {
      const [{ scene, clips }, gltf] = await Promise.all([loadClips(), loader.loadAsync(url)]);
      const model = gltf.scene;
      model.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = !/Eyeball|Cornea|Teeth|Eyelashes/.test(o.name); o.receiveShadow = true; o.frustumCulled = false; } }); // (what lies inside the head's own shadow casts none)
      // Mesh2Motion models share the clips' rig, so they play them as they are
      const shared = !!model.getObjectByName("pelvis"), person = await dress(model, url);
      if (shared && !person) model.traverse((o) => { // their clothes are painted in pure white, brighter than any cloth: in sunlight a shirt burned out. The brightest come down a quarter, dark ones and skin hardly change
        const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && !Array.isArray(m)) m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb *= 1. - .28 * diffuseColor.rgb;"); };
      });
      { let h: THREE.Object3D | undefined; model.traverse((o) => { if (!h && /(^head|Head)$/.test(o.name)) h = o; }); if (h) { model.updateMatrixWorld(true); model.userData.headRest = model.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(h.getWorldQuaternion(new THREE.Quaternion())).invert().toArray(); } } // which way the face points on the head bone
      if (/(school|college|me)\.glb$/.test(url)) {
        model.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (!m?.isMeshStandardMaterial) return; m.metalness = 0; m.roughness = SURFACE.find(([re]) => re.test(m.name))?.[1] ?? 0.6; if (/head|outfit/i.test(m.name)) m.color.setRGB(0.68, 0.625, 0.585); }); // (the file has every part half metal: skin and hair like plastic; as cloth and skin they'd be too pale in the sun)
        backpack(model);
      }
      if (person) { const sex = /female/.test(url) ? "f" : "m"; return { model, clips: await peopleClips(sex), shared, planted: PLANTED }; }
      const rest = new Map<string, [THREE.Vector3, THREE.Quaternion]>(); model.traverse((o) => { if ((o as THREE.Bone).isBone) rest.set(o.name, [o.position.clone(), o.quaternion.clone()]); });
      return { model, clips: shared ? clips : retarget(model, scene, clips), shared, rest };
    })();
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

// extra looping clips (sitting, driving, cheering...), loaded once per URL
const loops = new Map<string, Promise<THREE.AnimationClip>>();
function loadLoop(url: string): Promise<THREE.AnimationClip> {
  let p = loops.get(url);
  if (!p) {
    p = loader.loadAsync(url).then((g) => g.animations[0]);
    p.catch(() => loops.delete(url));
    loops.set(url, p);
  }
  return p;
}

function build(model: THREE.Object3D, clips: THREE.AnimationClip[], loop?: THREE.AnimationClip, planted = STRIDE.walk.nominal): Character {
  model.rotation.y = Math.PI; // the rig faces +z; the player group faces -z
  const root = new THREE.Group(); root.add(model);
  const mixer = new THREE.AnimationMixer(model);
  const actions = Object.fromEntries(ALL.map((n, i) => [n, clips[i] ? mixer.clipAction(clips[i]) : null]).filter(([, a]) => a)) as Record<Motion, THREE.AnimationAction>;
  let tired = false, want: PoseWant = {};
  const bones: Record<string, THREE.Object3D | undefined> = {}; model.traverse((o) => { for (const [n, re] of ARM) if (!bones[n] && re.test(o.name)) bones[n] = o; });
  const fingersR: THREE.Object3D[] = []; // the right hand's four fingers (the thumb keeps its clip pose)
  bones.handR?.traverse((o) => { if (/index|middle|ring|pinky/i.test(o.name)) fingersR.push(o); });
  const fingers: THREE.Object3D[] = []; for (const h of [bones.handR, bones.handL]) h?.traverse((o) => { if (/thumb|index|middle|ring|pinky/i.test(o.name)) fingers.push(o); });
  // Every clip plays at once with its own weight: the wanted one's rises, the others' fall. The walk and the run are one
  // gait: their weights follow the speed, and they share one phase, so the feet always agree.
  const open = fingers.map((f) => (model.getObjectByName("pelvis") ? f.quaternion.clone() : _id)); // an open hand: the shared rig's fingers as it stands at rest, the avatars' own straight ones
  const looping = loop ? mixer.clipAction(loop) : null;
  const every: [string, THREE.AnimationAction][] = [...Object.entries(actions), ...(looping ? [["loop", looping] as [string, THREE.AnimationAction]] : [])];
  let current: Motion | "loop" = loop ? "loop" : "idle", gaitV = 0, phase = 0;
  const weight: Record<string, number> = { [current]: 1 };
  for (const [n, a] of every) { a.play(); a.setEffectiveWeight(weight[n] ?? 0); if (LOCO.has(n)) a.timeScale = 0; }
  const metres = (m: keyof typeof STRIDE) => (m === "walk" ? planted : STRIDE[m].nominal) * (actions[m]?.getClip().duration ?? 1); // ground covered per cycle
  const play = (name: Motion | "loop") => {
    if (name === "loop") { if (looping) current = "loop"; return; }
    if (name === current || !actions[name]) return;
    if (!LOCO.has(name)) actions[name].time = 0; else if (!LOCO.has(current)) phase = 0; // from standing: the same first foot
    current = name;
  };
  const blend = (dt: number) => {
    const gait = current === "walk" || current === "jog", run = runShare(gaitV);
    if (LOCO.has(current)) phase = (phase + dt * (gait ? cadence(gaitV, metres("walk"), metres("jog")) : strideScale("tiredWalk", gaitV) / actions.tiredWalk.getClip().duration)) % 1;
    let sum = 0;
    for (const [n] of every) {
      const to = gait ? (n === "walk" ? 1 - run : n === "jog" ? run : 0) : n === current ? 1 : 0, w = weight[n] ?? 0, next = w + (to - w) * (1 - Math.exp(-dt * 11));
      sum += weight[n] = Math.abs(next - to) < 0.004 ? to : next;
    }
    for (const [n, a] of every) { a.setEffectiveWeight(weight[n] / (sum || 1)); if (LOCO.has(n)) a.time = phase * a.getClip().duration; }
  };
  let lookYaw = 0, lookPitch = 0, hello: { how: "wave" | "namaste"; t: number; then: Motion | "loop" } | null = null;
  const HELLO = { wave: 2.7, namaste: 2.1 };
  // looking at something: the eyes jump to it, the head comes after, the shoulders a little; on its own the eyes still wander
  const face = makeFace(model), eyes: THREE.Object3D[] = []; for (const re of [/LeftEye$/, /RightEye$/]) { let e: THREE.Object3D | undefined; model.traverse((o) => { if (!e && re.test(o.name)) e = o; }); if (e) eyes.push(e); }
  const rest = model.userData.headRest ? new THREE.Quaternion().fromArray(model.userData.headRest) : null, aimAt = new THREE.Vector3(), _f = new THREE.Vector3(), _h = new THREE.Vector3();
  let gazing = false, gw = 0, aimY = 0, aimP = 0, nodT = 9, dart = 0, dy = 0, dp = 0;
  const watch = (dt: number) => {
    gw += ((gazing ? 1 : 0) - gw) * (1 - Math.exp(-dt * 5)); nodT += dt;
    const nod = nodT < 0.7 ? Math.sin((nodT / 0.7) * Math.PI) ** 2 * 0.17 : 0; let ey = 0, ep = 0;
    if (bones.head && rest && gw > 0.01) {
      model.updateWorldMatrix(true, false); bones.head.updateWorldMatrix(true, false); model.getWorldQuaternion(_m);
      bones.head.getWorldQuaternion(_q); _f.set(0, 0, 1).applyQuaternion(rest).applyQuaternion(_q).applyQuaternion(_m.clone().invert()); // where the clip has the face pointing, in the body's own frame
      _h.setFromMatrixPosition(bones.head.matrixWorld); _h.y += 0.09; _h.subVectors(aimAt, _h).applyQuaternion(_m.clone().invert());
      const wy = THREE.MathUtils.clamp(Math.atan2(_h.x, _h.z), -1.3, 1.3), wp = THREE.MathUtils.clamp(Math.atan2(_h.y, Math.hypot(_h.x, _h.z)), -0.7, 0.8), k = 1 - Math.exp(-dt * 4.5);
      aimY += (wy - aimY) * k; aimP += (wp - aimP) * k;
      const y0 = Math.atan2(_f.x, _f.z), p0 = Math.asin(THREE.MathUtils.clamp(_f.y, -1, 1)), yaw = (aimY * 0.88 - y0) * gw, pitch = (aimP * 0.85 - p0) * gw;
      turnBone(model, bones.spine, [0, 1, 0], yaw * 0.22); turnBone(model, bones.head, [0, 1, 0], yaw * 0.78);
      const a = y0 + yaw; turnBone(model, bones.head, [Math.cos(a), 0, -Math.sin(a)], -pitch);
      ey = THREE.MathUtils.clamp(wy - aimY * 0.88, -0.45, 0.45) * gw; ep = THREE.MathUtils.clamp(wp - aimP * 0.85, -0.3, 0.3) * gw;
    }
    if (nod) turnBone(model, bones.head, [1, 0, 0], nod);
    if (eyes.length) {
      if ((dart -= dt) <= 0) { dart = 0.5 + Math.random() * 2.2; const r = gazing ? 0.035 : 0.13; dy = (Math.random() - 0.5) * 2 * r; dp = (Math.random() - 0.5) * r; if (!gazing && Math.random() < 0.3) face?.blink(); }
      const y = ey + dy, p = ep + dp; for (const e of eyes) { turnBone(model, e, [0, 1, 0], y); turnBone(model, e, [1, 0, 0], -p); }
      face?.lids(Math.max(0, -p) * 0.9); // the lids follow the eyes down
    }
  };
  // nobody is ever quite still: breath in the chest, and the weight going slowly from one foot to the other (on their feet only), on top of any clip and never in step with the next person
  let age = Math.random() * 60;
  const alive = (dt: number) => {
    age += dt; const still = 1 - (weight.walk ?? 0) - (weight.jog ?? 0) - (weight.tiredWalk ?? 0); if (still < 0.05) return;
    const b = Math.sin(age * 1.55) * still, s = (Math.sin(age * 0.41) + 0.5 * Math.sin(age * 0.93 + 1)) * still * (1 - (weight.loop ?? 0));
    turnBone(model, bones.spine, [1, 0, 0], -0.016 * b); turnBone(model, bones.head, [1, 0, 0], 0.009 * b);
    if (Math.abs(s) > 0.02) { turnBone(model, bones.spine0, [0, 0, 1], 0.017 * s); turnBone(model, bones.head, [0, 0, 1], -0.011 * s); }
  };
  const clipPose: [THREE.Object3D, THREE.Quaternion][] = []; model.traverse((o) => { if ((o as THREE.Bone).isBone) clipPose.push([o, o.quaternion.clone()]); });
  // the foot bones: foot_l/foot_r on the Mesh2Motion rig, LeftFoot/RightFoot (any prefix) on the avatars
  const bone = (m: (n: string) => boolean) => { let b: THREE.Object3D | null = null; model.traverse((o) => { if (!b && m(o.name)) b = o; }); return b as THREE.Object3D | null; };
  const footL = bone((n) => n === "foot_l" || /LeftFoot$/.test(n)), footR = bone((n) => n === "foot_r" || /RightFoot$/.test(n));
  const wp = new THREE.Vector3(), sight = watchFor(root, model); let owed = 0, beat = Math.floor(Math.random() * 6), posed = false; // (far-off people take turns)
  const heightOf = (b: THREE.Object3D) => { b.updateWorldMatrix(true, false); return wp.setFromMatrixPosition(b.matrixWorld).y - root.matrixWorld.elements[13]; };
  return {
    root, play,
    motion: () => current,
    setTired(on) { tired = on && !!actions.tired; },
    feet: () => (footL && footR ? [heightOf(footL), heightOf(footR)] : null),
    setMotion(speed) {
      play(speed < 0.25 ? (tired ? "tired" : "idle") : speed < 3 ? (tired ? "tiredWalk" : "walk") : "jog");
      if (LOCO.has(current)) gaitV = speed; // (slowing to a stop, the last step keeps its size while it fades out)
    },
    pose(k) { want = k; },
    face, nod() { nodT = 0; }, greet(how) { if (hello) return; if (how === "wave" && looping) { nodT = 0; return; } /* (seated, or on the phone: a nod) */ hello = { how, t: 0, then: current }; if (how === "wave") play("greet"); }, gaze(p) { if (p) { if (!gazing && gw < 0.02) { aimY = 0; aimP = 0; } aimAt.copy(p); } gazing = !!p; },
    headAt(out) { if (!bones.head) return out.copy(root.position).setY(root.position.y + 1.6); bones.head.updateWorldMatrix(true, false); out.setFromMatrixPosition(bones.head.matrixWorld); out.y += 0.09; return out; },
    update: (step) => {
      owed = Math.min(owed + step, 0.1); if (posed && (!shown(root) || !sight.every || ++beat % sight.every)) return; // not in the picture, or not this one's turn (engine/sight.ts)
      const dt = owed; owed = 0; posed = true;
      for (const [b, q] of clipPose) b.quaternion.copy(q); // undo last frame's code-made pose: the mixer rewrites a bone only when its clip moves it, so in a still clip a look would add up and spin
      if (hello && (hello.t += dt) >= HELLO[hello.how]) { if (current === "greet") play(hello.then); hello = null; }
      const wave = want.wave ?? (hello?.how === "namaste" ? { kind: "namaste" as const, t: hello.t, blend: THREE.MathUtils.smoothstep(hello.t, 0, 0.45) * (1 - THREE.MathUtils.smoothstep(hello.t, 1.6, HELLO.namaste)) } : undefined);
      blend(dt); mixer.update(dt);
      for (const [b, q] of clipPose) q.copy(b.quaternion);
      const k = 1 - Math.exp(-dt * 5); lookYaw += ((want.look?.yaw ?? 0) - lookYaw) * k; lookPitch += ((want.look?.pitch ?? 0) - lookPitch) * k;
      if (Math.abs(lookYaw) > 0.01) { turnBone(model, bones.spine, [0, 1, 0], lookYaw * 0.25); turnBone(model, bones.head, [0, 1, 0], lookYaw * 0.75); }
      if (Math.abs(lookPitch) > 0.01) turnBone(model, bones.head, [1, 0, 0], -lookPitch);
      alive(dt); watch(dt); face?.update(dt);
      if (want.punch || want.jump || want.hurt || wave || want.chin) applyPose(model, bones, { ...want, wave });
      model.position.y = want.crouch ? -crouch(model, bones, want.crouch) : 0;
      if (want.pet) kneel(model, bones, want.pet.blend, want.pet.at);
      const loose = want.punch ? 0 : 0.62 * Math.max(0, 1 - (weight.loop ?? 0) - (weight.jog ?? 0)); // standing, walking, talking: the hands hang loosely open (the clips hold fists)
      if (loose > 0.01) fingers.forEach((f, i) => f.quaternion.slerp(open[i], /thumb/i.test(f.name) ? loose * 0.4 : loose));
      if (want.pet) for (const f of fingersR) f.quaternion.slerp(open[fingers.indexOf(f)], want.pet.blend * 0.85); // stroking: the fingers long, a little bent
      if (wave) for (const f of wave.kind === "namaste" ? fingers : fingersR) f.quaternion.slerp(open[fingers.indexOf(f)], wave.blend); // an open hand: the fingers straight, not curled like the idle fist
    },
  };
}

// code-made jump/punch/hurt poses on the avatar's bones, after the mixer (works on both rigs; the rig faces +z, its left is +x)
const ARM: [string, RegExp][] = [["armR", /(^upperarm_r|RightArm)$/], ["foreR", /(^lowerarm_r|RightForeArm)$/], ["handR", /(^hand_r|RightHand)$/], ["armL", /(^upperarm_l|LeftArm)$/], ["foreL", /(^lowerarm_l|LeftForeArm)$/], ["handL", /(^hand_l|LeftHand)$/], ["spine", /(^spine_02|Spine1)$/], ["spine0", /(^spine_01|Spine)$/], ["head", /(^head|Head)$/], ["thighR", /(^thigh_r|RightUpLeg)$/], ["calfR", /(^calf_r|RightLeg)$/], ["footR", /(^foot_r|RightFoot)$/], ["thighL", /(^thigh_l|LeftUpLeg)$/], ["calfL", /(^calf_l|LeftLeg)$/], ["footL", /(^foot_l|LeftFoot)$/]];
type Bones = Record<string, THREE.Object3D | undefined>;
const _id = new THREE.Quaternion(), _q = new THREE.Quaternion(), _m = new THREE.Quaternion(), _ax = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _pw = new THREE.Quaternion();
/** Turns `b` by the world rotation `r` (its parent's rotation is unchanged): local = inv(parent) * r * parent * local. */
function turnWorld(b: THREE.Object3D, r: THREE.Quaternion) {
  if (!b.parent) return;
  b.parent.updateWorldMatrix(true, false); b.parent.getWorldQuaternion(_pw);
  b.quaternion.premultiply(_q.copy(_pw).invert().multiply(r).multiply(_pw));
}
function turnBone(model: THREE.Object3D, b: THREE.Object3D | undefined, axis: [number, number, number], ang: number) {
  if (!b?.parent || !ang) return;
  model.updateWorldMatrix(false, false); model.getWorldQuaternion(_m); _ax.set(...axis).applyQuaternion(_m);
  turnWorld(b, new THREE.Quaternion().setFromAxisAngle(_ax, ang));
}
/** Swings `b` so it points at `child` along `dir` (rig space, unit), `w` of the way from where the clip left it: an aim, so it overrides any underlying pose. */
function aim(model: THREE.Object3D, b: THREE.Object3D | undefined, child: THREE.Object3D | undefined, dir: THREE.Vector3, w: number) {
  if (!b || !child || w <= 0) return;
  b.updateWorldMatrix(true, true);
  _a.setFromMatrixPosition(child.matrixWorld).sub(_b.setFromMatrixPosition(b.matrixWorld)).normalize();
  model.getWorldQuaternion(_m);
  const r = new THREE.Quaternion().setFromUnitVectors(_a, dir.clone().applyQuaternion(_m).normalize());
  turnWorld(b, r.slerp(new THREE.Quaternion(), 1 - w));
}
// arm directions in rig space for a puncher on side s (+1 = the avatar's left, x+): [upper arm, forearm] in guard, wound up, and fully out
const D = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize();
const GUARD = (s: number): [THREE.Vector3, THREE.Vector3] => [D(0.12 * s, -0.75, 0.5), D(-0.3 * s, 0.8, 0.5)]; // elbows tucked, fists up by the chin
const WIND = (s: number): [THREE.Vector3, THREE.Vector3] => [D(0.3 * s, -0.8, -0.2), D(-0.1 * s, 0.7, 0.45)]; // the elbow drawn back
const OUT = (s: number): [THREE.Vector3, THREE.Vector3] => [D(-0.1 * s, 0.1, 1), D(-0.12 * s, 0.22, 1)]; // straight out at head height
const mix = (a: [THREE.Vector3, THREE.Vector3], b: [THREE.Vector3, THREE.Vector3], k: number): [THREE.Vector3, THREE.Vector3] => [a[0].clone().lerp(b[0], k).normalize(), a[1].clone().lerp(b[1], k).normalize()];
function applyPunch(model: THREE.Object3D, bones: Bones, k: PunchPose) {
  const { ext, twist, lean, blend: w, side } = k;
  // the torso first (the shoulders then sit where the arms aim from): turn in, lean into it, head kept on the target
  turnBone(model, bones.spine0, [0, 1, 0], twist * 0.4 * w); turnBone(model, bones.spine, [0, 1, 0], twist * 0.6 * w);
  turnBone(model, bones.spine, [1, 0, 0], lean * w); turnBone(model, bones.head, [0, 1, 0], -twist * 0.7 * w);
  const guard = (s: number) => GUARD(s), lead = ext < 0 ? mix(GUARD(side), WIND(side), -ext) : mix(GUARD(side), OUT(side), ext);
  const arms: [number, [THREE.Vector3, THREE.Vector3]][] = [[1, side === 1 ? lead : guard(1)], [-1, side === -1 ? lead : guard(-1)]];
  for (const [s, [up, fore]] of arms) {
    const n = s === 1 ? "L" : "R";
    aim(model, bones[`arm${n}`], bones[`fore${n}`], up, w); aim(model, bones[`fore${n}`], bones[`hand${n}`], fore, w); // (upper arm first: the forearm moves with it)
  }
}
/** Palms together at the chest, a small bow: each wrist to a point in front of the breastbone, then the hand turned fingers up. */
function namaste(model: THREE.Object3D, bones: Bones, w: number) {
  turnBone(model, bones.spine, [1, 0, 0], 0.07 * w); turnBone(model, bones.head, [1, 0, 0], 0.2 * w);
  const inv = model.getWorldQuaternion(new THREE.Quaternion()).invert(), at = (b: THREE.Object3D) => { b.updateWorldMatrix(true, false); return new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).applyQuaternion(inv); };
  if (!bones.armL || !bones.armR || !bones.handL || !bones.handR) return; const mid = at(bones.armL).add(at(bones.armR)).multiplyScalar(0.5);
  for (const [n, s] of [["L", 1], ["R", -1]] as const) {
    const arm = bones[`arm${n}`]!, fore = bones[`fore${n}`]!, hand = bones[`hand${n}`]!, S = at(arm), E = at(fore), H = at(hand), l1 = S.distanceTo(E), l2 = E.distanceTo(H);
    const to = mid.clone().add(new THREE.Vector3(0.028 * s, -0.2, 0.25)).sub(S), d = Math.min(to.length(), (l1 + l2) * 0.98), dir = to.clone().normalize(), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), pole = D(0.75 * s, -0.7, -0.1); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const elbow = dir.clone().multiplyScalar(a).addScaledVector(pole, Math.sqrt(Math.max(0, l1 * l1 - a * a)));
    aim(model, arm, fore, elbow.clone().normalize(), w); aim(model, fore, hand, to.clone().sub(elbow).normalize(), w);
    const f: Record<string, THREE.Object3D | undefined> = {}; hand.traverse((o) => { const k = /(index|middle|pinky)/i.exec(o.name)?.[1].toLowerCase(); if (k) f[k] ??= o; }); if (!f.index || !f.middle || !f.pinky) continue;
    const p = at(hand), basis = (x: THREE.Vector3, y: THREE.Vector3) => { x.normalize(); y.addScaledVector(x, -y.dot(x)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y))); };
    const now = basis(at(f.middle).sub(p), at(f.index).sub(at(f.pinky))), goal = basis(D(-0.1 * s, 1, 0.28), D(0, 0, -1)), q = model.getWorldQuaternion(new THREE.Quaternion()); // (fingers up, the first finger towards him)
    turnWorld(hand, new THREE.Quaternion().slerp(q.clone().multiply(goal.multiply(now.invert())).multiply(q.clone().invert()), w));
  }
}
/** Bends both knees by `a` radians, feet flat; returns how far the hips come down (m). */
function crouch(model: THREE.Object3D, bones: Bones, a: number) {
  for (const s of ["L", "R"]) { turnBone(model, bones[`thigh${s}`], [1, 0, 0], -a); turnBone(model, bones[`calf${s}`], [1, 0, 0], 2 * a); turnBone(model, bones[`foot${s}`], [1, 0, 0], -a); }
  return 0.86 * (1 - Math.cos(a));
}
/** Down on the left knee, leaning in, the right hand resting on a point (world); `w` 0..1 of the way there. */
function kneel(model: THREE.Object3D, bones: Bones, w: number, to: THREE.Vector3) {
  const X: [number, number, number] = [1, 0, 0], y = (b?: THREE.Object3D) => b ? b.getWorldPosition(new THREE.Vector3()).y : 0; model.updateWorldMatrix(true, true); const floor = Math.min(y(bones.footL), y(bones.footR));
  turnBone(model, bones.thighR, X, -1.62 * w); turnBone(model, bones.calfR, X, 1.6 * w); turnBone(model, bones.thighL, X, -0.1 * w); turnBone(model, bones.calfL, X, 1.55 * w); turnBone(model, bones.footL, X, 0.35 * w);
  turnBone(model, bones.spine, X, 0.72 * w); turnBone(model, bones.head, X, -0.38 * w); model.updateWorldMatrix(true, true);
  model.position.y -= (Math.min(y(bones.footR), y(bones.footL), y(bones.calfL) + 0.02) - floor) / (model.parent?.getWorldScale(new THREE.Vector3()).y ?? 1); model.updateWorldMatrix(true, true); // whatever is lowest stays on the ground
  if (!bones.armR || !bones.foreR || !bones.handR) return; const q = model.getWorldQuaternion(new THREE.Quaternion()), hand = bones.handR.getWorldPosition(new THREE.Vector3());
  reach(bones.armR, bones.foreR, bones.handR, hand.lerp(to.clone().add(new THREE.Vector3(0, 0.05, -0.04).applyQuaternion(q)), w), new THREE.Vector3(-0.8, -0.5, -0.2).applyQuaternion(q).normalize());
  aim(model, bones.handR, bones.handR.children[0], D(0.05, -0.3, 1), w); // the hand along its head, palm down
  const f = (r: RegExp) => { let b: THREE.Object3D | undefined; bones.handR!.traverse((o) => { if (!b && r.test(o.name)) b = o; }); return b; }, mid = f(/middle/i), index = f(/index/i), pinky = f(/pinky/i); if (mid && index && pinky) palm(bones.handR, mid, index, pinky, D(-1, 0, 0).applyQuaternion(q), w, bones.foreR);
}
function applyPose(model: THREE.Object3D, bones: Bones, k: PoseWant) {
  const j = k.jump ?? 0, h = k.hurt ?? 0, X: [number, number, number] = [1, 0, 0];
  if (j || h) {
    turnBone(model, bones.spine, X, 0.14 * j - 0.3 * h); // over the knees on a jump, back when hurt
    turnBone(model, bones.armR, X, -0.75 * j - 2 * h); turnBone(model, bones.armL, X, -0.45 * j - 2 * h); // arms out for balance on a jump, up on a stumble
    if (j) {
      turnBone(model, bones.armR, [0, 0, 1], -0.45 * j); turnBone(model, bones.armL, [0, 0, 1], 0.45 * j); turnBone(model, bones.foreR, X, -0.5 * j); turnBone(model, bones.foreL, X, -0.5 * j);
      turnBone(model, bones.thighR, X, -0.95 * j); turnBone(model, bones.calfR, X, 1.35 * j); turnBone(model, bones.thighL, X, -0.2 * j); turnBone(model, bones.calfL, X, 0.75 * j); // one knee leads
    }
  }
  if (k.chin) turnBone(model, bones.head, X, -k.chin); // head up (the idle and sitting clips hang it forward)
  if (k.punch) applyPunch(model, bones, k.punch);
  if (k.wave) { // a hello: elbow out and bent, forearm upright with the palm to the front, the hand swinging side to side
    const { blend: w, t } = k.wave, sw = Math.sin(t * 8);
    if (k.wave.kind === "namaste") { namaste(model, bones, w); return; }
    if (k.wave.kind === "cheer") { // both arms up, hands swaying: a win
      aim(model, bones.armR, bones.foreR, D(-0.5, 0.9, 0.1), w); aim(model, bones.foreR, bones.handR, D(-0.15 + 0.2 * sw, 1, 0.1), w);
      aim(model, bones.armL, bones.foreL, D(0.5, 0.9, 0.1), w); aim(model, bones.foreL, bones.handL, D(0.15 - 0.2 * sw, 1, 0.1), w);
      return;
    }
    if (k.wave.kind === "raise") { // presenting something on an open palm, held out in front
      aim(model, bones.armR, bones.foreR, D(-0.45, -0.1, 0.8), w); aim(model, bones.foreR, bones.handR, D(-0.15, 0.55, 0.85), w);
      return;
    }
    aim(model, bones.armR, bones.foreR, D(-0.8, -0.25, 0.3), w);
    aim(model, bones.foreR, bones.handR, D(-0.2 + 0.5 * sw, 1, 0.25), w);
    turnBone(model, bones.foreR, [0, 1, 0], -0.1 * w); // palm to the front (tuned by eye on the avatar)
  }
}

export async function loadPlayer(era: Era, onNote: (text: string) => void): Promise<Character> {
  try {
    const { model, clips } = await prepare(`journey/${era}.glb`);
    return build(model, clips); // ponytail: one live player per era (retargeted tracks are tied to this model's bones)
  } catch (e) {
    onNote(`Couldn't load your avatar (${(e as Error)?.message ?? e}). Showing the stand-in figure.`);
    return standIn();
  }
}

/** An NPC; with `clip` (a URL in journey/clips/) it loops that clip from the start instead of idle. */
export async function loadNpc(url: string, tint?: Record<string, number>, clip?: string): Promise<Character> {
  const [{ model, clips, shared, planted }, loop] = await Promise.all([prepare(url), clip ? loadLoop(clip) : undefined]);
  // each NPC gets its own skeleton; the clips address bones by name, so they carry over
  const copy = cloneSkinned(model), person = isPerson(copy);
  if (tint && person) wear(copy, tint);
  else if (tint) {
    // clone the materials first: the cached model's are shared with every other NPC
    copy.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.material = (Array.isArray(m.material) ? m.material : [m.material]).map((mat) => {
        const c = (mat as THREE.MeshStandardMaterial).clone();
        if (c.name in tint) { c.color.setHex(tint[c.name]); c.map = null; }
        return c;
      }) as THREE.Material[];
      if (m.material.length === 1) m.material = m.material[0];
    });
  }
  return build(copy, clips, loop && person ? forPeople((await loadClips()).scene, loop) : shared ? loop : undefined, planted); // ponytail: loops are Mesh2Motion-rig only; retarget them if a non-M2M NPC ever needs one
}

/** The player's own avatar as a cutscene actor (a second copy, not the player), looping a clip retargeted from the
 *  Mesh2Motion rig (e.g. sitting-writing); setMotion() moves it on to walking. */
export async function loadAvatarActor(era: Era, clipUrl: string, bag = !/sitting/.test(clipUrl)): Promise<Character> { // (off your back on a chair)
  const [{ model, rest }, { scene, clips }, loop] = await Promise.all([prepare(`journey/${era}.glb`), loadClips(), loadLoop(clipUrl)]);
  const copy = cloneSkinned(model); copy.rotation.set(0, 0, 0); copy.position.set(0, 0, 0);
  copy.traverse((o) => { const r = rest?.get(o.name); if (r) { o.position.copy(r[0]); o.quaternion.copy(r[1]); } }); // back to rest: the model is the player himself, mid-step (a copy made from that stood bent over)
  wearBag(copy, bag);
  // every clip retargeted to the copy itself: retargeted tracks address bones by uuid, so the player's own clips would not
  // move the copy's bones (it would stay frozen in the last pose it had: seated)
  const all = retarget(copy, scene, [...clips, loop]);
  return build(copy, all.slice(0, -1), all[all.length - 1]); // (the loop is the last one: ALL also names moves only the game's people have)
}

/** The street dog, sitting (engine/dog.ts). */
export async function loadCreature(url: string): Promise<Dog> {
  const root = (await loader.loadAsync(url)).scene;
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; (m.material as THREE.MeshStandardMaterial).color.setRGB(0.57, 0.71, 0.95); } }); // (its orange down to a street dog's tan)
  return sittingDog(root);
}

// ---------- the simple figure shown while (or instead of) the avatar ----------
export function standIn(): Character {
  const M = (color: number, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });
  const skin = M(0xc98d68, 0.6), shirt = M(0xa9c7e4), pants = M(0x1f2a44), hair = M(0x17110e, 0.55), shoe = M(0x1b1b1f, 0.5);
  const rbox = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
  const root = new THREE.Group();
  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; parent.add(m); return m;
  };
  const legs: THREE.Group[] = [], arms: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.1, 0.94, 0); root.add(hip); legs.push(hip);
    add(hip, new THREE.CapsuleGeometry(0.075, 0.74, 4, 10), pants, 0, -0.44, 0);
    add(hip, rbox(0.12, 0.09, 0.27, 0.04), shoe, 0, -0.88, -0.04);
    const sh = new THREE.Group(); sh.position.set(s * 0.215, 1.44, 0); root.add(sh); arms.push(sh);
    add(sh, new THREE.CapsuleGeometry(0.062, 0.2, 4, 10), shirt, 0, -0.12, 0);
    add(sh, new THREE.CapsuleGeometry(0.048, 0.32, 4, 10), skin, 0, -0.4, 0);
    add(sh, new THREE.SphereGeometry(0.05, 10, 8), skin, 0, -0.62, 0);
  }
  add(root, new THREE.CapsuleGeometry(0.16, 0.36, 6, 14), shirt, 0, 1.26, 0, 1.05, 1, 0.64);
  add(root, new THREE.CylinderGeometry(0.05, 0.055, 0.12, 10), skin, 0, 1.55, 0);
  add(root, new THREE.SphereGeometry(0.112, 20, 16), skin, 0, 1.68, 0, 0.9, 1.08, 0.98);
  add(root, new THREE.SphereGeometry(0.12, 20, 12, 0, Math.PI * 2, 0, 1.75), hair, 0, 1.7, 0.012, 0.94, 0.95, 1.02);
  add(root, rbox(0.3, 0.38, 0.14, 0.05), M(0x2b3a55), 0, 1.27, 0.16);

  let speed = 0, phase = 0;
  return {
    root,
    setMotion: (s) => { speed = s; },
    play: () => {}, // the stand-in only walks or stands
    update(dt) {
      phase += dt * (3 + speed * 1.6);
      const a = Math.min(1, speed / 2.2) * 0.6;
      legs[0].rotation.x = Math.sin(phase) * a; legs[1].rotation.x = -Math.sin(phase) * a;
      arms[0].rotation.x = -Math.sin(phase) * a * 0.8; arms[1].rotation.x = Math.sin(phase) * a * 0.8;
    },
  };
}
