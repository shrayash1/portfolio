import * as THREE from "three";
import { tiredClips } from "./tired";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { Era } from "../story/types";
import { retarget } from "./retarget";

export type Motion = "idle" | "walk" | "jog" | "talk" | "tired" | "tiredWalk";
export interface Character {
  root: THREE.Group;
  setMotion(speed: number): void;
  play(name: Motion): void;
  update(dt: number): void;
  motion?(): Motion | "loop"; // the clip playing now ("loop": its own looping clip, e.g. sitting)
  setTired?(on: boolean): void; // out of breath: standing, the tired loop; walking, the slumped walk (the next setMotion picks them)
  pose?(k: { punch?: number; jump?: number; hurt?: number }): void; // a code-made pose over the clip (no jump/punch clips in the pack): 0..1 each, applied after the mixer
  feet?(): [number, number] | null; // the left/right foot bones' heights above the root, as the mixer last posed them (footsteps)
}

const NAMES: Motion[] = ["idle", "walk", "jog", "talk"];
const ALL: Motion[] = [...NAMES, "tired", "tiredWalk"]; // the four loaded clips, then the two made in code (engine/tired.ts)
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // all models and clips are meshopt-compressed

// the four Mesh2Motion clips, loaded once
let clipsP: Promise<{ scene: THREE.Object3D; clips: THREE.AnimationClip[] }> | null = null;
const loadClips = () =>
  (clipsP ??= Promise.all(NAMES.map((n) => loader.loadAsync(`journey/${n}.glb`)))
    .then((g) => { const clips = g.map((x) => x.animations[0]); return { scene: g[0].scene, clips: [...clips, ...tiredClips(g[0].scene, clips[0], clips[1])] }; }) // + the two tired clips, keyframed on the same rig
    .catch((e) => { clipsP = null; throw e; }));

// a model plus its four clips (indexed like NAMES), cached by URL
interface Prepared { model: THREE.Object3D; clips: THREE.AnimationClip[]; shared: boolean }
const cache = new Map<string, Promise<Prepared>>();

function prepare(url: string): Promise<Prepared> {
  let p = cache.get(url);
  if (!p) {
    p = (async () => {
      const [{ scene, clips }, gltf] = await Promise.all([loadClips(), loader.loadAsync(url)]);
      const model = gltf.scene;
      model.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
      // Mesh2Motion models share the clips' rig, so they play them as they are
      const shared = !!model.getObjectByName("pelvis");
      return { model, clips: shared ? clips : retarget(model, scene, clips), shared };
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

function build(model: THREE.Object3D, clips: THREE.AnimationClip[], loop?: THREE.AnimationClip): Character {
  model.rotation.y = Math.PI; // the rig faces +z; the player group faces -z
  const root = new THREE.Group(); root.add(model);
  const mixer = new THREE.AnimationMixer(model);
  const actions = Object.fromEntries(ALL.map((n, i) => [n, clips[i] ? mixer.clipAction(clips[i]) : null]).filter(([, a]) => a)) as Record<Motion, THREE.AnimationAction>;
  let tired = false, want: { punch?: number; jump?: number; hurt?: number } = {};
  const bones: Record<string, THREE.Object3D | undefined> = {}; model.traverse((o) => { for (const [n, re] of ARM) if (!bones[n] && re.test(o.name)) bones[n] = o; });
  let current = loop ? mixer.clipAction(loop) : actions.idle; current.play();
  const play = (name: Motion) => {
    const next = actions[name];
    if (next === current) return;
    next.reset().play(); current.crossFadeTo(next, 0.25, false); current = next;
  };
  // the foot bones: foot_l/foot_r on the Mesh2Motion rig, LeftFoot/RightFoot (any prefix) on the avatars
  const bone = (m: (n: string) => boolean) => { let b: THREE.Object3D | null = null; model.traverse((o) => { if (!b && m(o.name)) b = o; }); return b as THREE.Object3D | null; };
  const footL = bone((n) => n === "foot_l" || /LeftFoot$/.test(n)), footR = bone((n) => n === "foot_r" || /RightFoot$/.test(n));
  const wp = new THREE.Vector3();
  const heightOf = (b: THREE.Object3D) => { b.updateWorldMatrix(true, false); return wp.setFromMatrixPosition(b.matrixWorld).y - root.matrixWorld.elements[13]; };
  return {
    root, play,
    motion: () => (ALL.find((n) => actions[n] === current) ?? "loop"),
    setTired(on) { tired = on && !!actions.tired; },
    feet: () => (footL && footR ? [heightOf(footL), heightOf(footR)] : null),
    setMotion(speed) {
      play(speed < 0.25 ? (tired ? "tired" : "idle") : speed < 3 ? (tired ? "tiredWalk" : "walk") : "jog");
      if (current === actions.walk) current.timeScale = speed / 1.8;
      if (current === actions.tiredWalk) current.timeScale = (speed / 1.8) * 0.85; // a heavier cadence
      if (current === actions.jog) current.timeScale = Math.max(1, speed / 4.5);
    },
    pose(k) { want = k; },
    update: (dt) => { mixer.update(dt); if (want.punch || want.jump || want.hurt) applyPose(model, bones, want); },
  };
}

// code-made jump/punch/hurt poses: world-axis turns on the arm bones after the mixer (works on both rigs; the rig faces +z)
const ARM: [string, RegExp][] = [["armR", /(^upperarm_r|RightArm)$/], ["foreR", /(^lowerarm_r|RightForeArm)$/], ["armL", /(^upperarm_l|LeftArm)$/], ["foreL", /(^lowerarm_l|LeftForeArm)$/], ["spine", /(^spine_02|Spine1)$/]];
const _q = new THREE.Quaternion(), _m = new THREE.Quaternion(), _ax = new THREE.Vector3();
function turnBone(model: THREE.Object3D, b: THREE.Object3D | undefined, axis: [number, number, number], ang: number) {
  if (!b?.parent || !ang) return;
  model.updateWorldMatrix(false, false); b.parent.updateWorldMatrix(true, false);
  model.getWorldQuaternion(_m); _ax.set(...axis).applyQuaternion(_m);
  b.parent.getWorldQuaternion(_q);
  const pw = _q.clone(); b.quaternion.premultiply(_q.invert().multiply(new THREE.Quaternion().setFromAxisAngle(_ax, ang)).multiply(pw)); // inv(parent) * R * parent * local
}
function applyPose(model: THREE.Object3D, bones: Record<string, THREE.Object3D | undefined>, k: { punch?: number; jump?: number; hurt?: number }) {
  const p = k.punch ?? 0, j = k.jump ?? 0, h = k.hurt ?? 0, X: [number, number, number] = [1, 0, 0];
  turnBone(model, bones.spine, X, 0.25 * p + 0.1 * j - 0.3 * h); // a lean into the punch; back when hurt
  turnBone(model, bones.armR, X, -1.5 * p - 2.5 * j - 2 * h); // the right arm out front; both arms up on a hop or a stumble
  turnBone(model, bones.foreR, X, -0.2 * p);
  turnBone(model, bones.armL, X, -2.5 * j - 2 * h);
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
  const [{ model, clips, shared }, loop] = await Promise.all([prepare(url), clip ? loadLoop(clip) : undefined]);
  // each NPC gets its own skeleton; the clips address bones by name, so they carry over
  const copy = cloneSkinned(model);
  if (tint) {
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
  return build(copy, clips, shared ? loop : undefined); // ponytail: loops are Mesh2Motion-rig only; retarget them if a non-M2M NPC ever needs one
}

/** The player's own avatar as a cutscene actor (a second copy, not the player), looping a clip retargeted from the
 *  Mesh2Motion rig (e.g. sitting-writing); setMotion() moves it on to walking. */
export async function loadAvatarActor(era: Era, clipUrl: string): Promise<Character> {
  const [{ model }, { scene, clips }, loop] = await Promise.all([prepare(`journey/${era}.glb`), loadClips(), loadLoop(clipUrl)]);
  const copy = cloneSkinned(model); copy.rotation.set(0, 0, 0); copy.position.set(0, 0, 0); // at rest, as prepare() retargeted it
  // every clip retargeted to the copy itself: retargeted tracks address bones by uuid, so the player's own clips would not
  // move the copy's bones (it would stay frozen in the last pose it had: seated)
  const all = retarget(copy, scene, [...clips, loop]);
  return build(copy, all.slice(0, ALL.length), all[ALL.length]);
}

// an animal (or any model) looping one clip made for its own rig, e.g. the Mesh2Motion dog asleep
export async function loadCreature(url: string, clipUrl: string, scale = 1): Promise<{ root: THREE.Object3D; update(dt: number): void }> {
  const [gltf, anim] = await Promise.all([loader.loadAsync(url), loader.loadAsync(clipUrl)]);
  const root = gltf.scene;
  root.scale.setScalar(scale);
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  const mixer = new THREE.AnimationMixer(root);
  mixer.clipAction(anim.animations[0]).play();
  return { root, update: (dt) => mixer.update(dt) };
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
