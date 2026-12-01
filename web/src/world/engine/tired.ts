import * as THREE from "three";

// Out of breath, on the Mesh2Motion rig (the clips' own rig; avatars get it retargeted like the others): a keyframed loop
// (bent over at the hips, hands toward the knees, head down, the back heaving with each breath) and a slumped, heavier
// walk (the walk clip with the spine and head bent forward). The rig faces +z: bending forward is a turn about +x.

const X = new THREE.Vector3(1, 0, 0);
/** Bend (radians about the world x axis, at the rig's rest pose) per bone: the tired stance. */
const STANCE: Record<string, number> = {
  spine_01: 0.38, spine_02: 0.36, spine_03: 0.3, neck_01: 0.1, head: 0.15, // bent over, head down
  upperarm_l: -1.0, upperarm_r: -1.0, lowerarm_l: -0.12, lowerarm_r: -0.12, // the arms down toward the knees
  thigh_l: -0.4, thigh_r: -0.4, calf_l: 0.65, calf_r: 0.65, foot_l: -0.25, foot_r: -0.25, // the knees bent
};
const SLUMP: Record<string, number> = { spine_01: 0.1, spine_02: 0.1, spine_03: 0.08, neck_01: 0.06, head: 0.12 }; // the tired walk

/** Each bone's local turn that makes `angle` about world x, at the rest pose (the idle clip's first frame). */
function localTurns(rig: THREE.Object3D, idle: THREE.AnimationClip, bends: Record<string, number>) {
  const saved: [THREE.Object3D, THREE.Quaternion, THREE.Vector3][] = []; rig.traverse((o) => saved.push([o, o.quaternion.clone(), o.position.clone()])); // (the rig is put back as it was: retargeting reads it)
  const mixer = new THREE.AnimationMixer(rig); mixer.clipAction(idle).play(); mixer.update(0); rig.updateMatrixWorld(true);
  const out = new Map<string, { turn: (k: number) => THREE.Quaternion; rest: THREE.Quaternion }>();
  for (const [name, angle] of Object.entries(bends)) {
    const b = rig.getObjectByName(name); if (!b?.parent) continue;
    const pw = b.parent.getWorldQuaternion(new THREE.Quaternion()); // (its own: the turn closes over it)
    const inv = pw.clone().invert(), rest = b.quaternion.clone();
    out.set(name, { rest, turn: (k: number) => inv.clone().multiply(new THREE.Quaternion().setFromAxisAngle(X, angle * k)).multiply(pw) });
  }
  mixer.stopAllAction(); mixer.uncacheRoot(rig);
  for (const [o, q, p] of saved) { o.quaternion.copy(q); o.position.copy(p); } rig.updateMatrixWorld(true);
  return out;
}

/** [tired, tiredWalk], keyframed for `rig` (the Mesh2Motion clips' scene). Pure but for posing the rig a moment. */
export function tiredClips(rig: THREE.Object3D, idle: THREE.AnimationClip, walk: THREE.AnimationClip): [THREE.AnimationClip, THREE.AnimationClip] {
  // the stance: every overridden bone held bent, the back and head heaving with each breath (a breath every 1.2 s)
  const stance = localTurns(rig, idle, STANCE), times = [0, 0.3, 0.6, 0.9, 1.2], breath = [0, 1, 0.4, -0.3, 0];
  const tracks = idle.tracks.filter((t) => !stance.has(t.name.split(".")[0]) || !t.name.endsWith(".quaternion")).map((t) => t.clone());
  for (const [name, { rest, turn }] of stance) {
    const heave = name === "spine_03" ? 0.08 : name === "head" ? -0.06 : name.startsWith("upperarm") ? 0.05 : 0, v: number[] = [];
    for (const b of breath) { const q = turn(1 + (heave / (STANCE[name] || 1)) * b).multiply(rest); v.push(q.x, q.y, q.z, q.w); }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, v));
  }
  const tired = new THREE.AnimationClip("tired", 1.2, tracks.map((t) => (t.times.length && t.times[t.times.length - 1] > 1.2 ? sliceTo(t, 1.2) : t)));
  sink(rig, idle, tired); // the knees bent: the hips come down so the feet stay on the ground
  handsOnKnees(rig, tired); // then the arms reach down: the hands planted on the knees
  // the walk, slumped: its spine and head tracks turned forward at every key
  const slump = localTurns(rig, idle, SLUMP), wt = walk.tracks.map((t) => {
    const s = slump.get(t.name.split(".")[0]); if (!s || !t.name.endsWith(".quaternion")) return t.clone();
    const v = Array.from(t.values), q = new THREE.Quaternion(), turn = s.turn(1);
    for (let i = 0; i < v.length; i += 4) { q.fromArray(v, i).premultiply(turn); q.toArray(v, i); }
    return new THREE.QuaternionKeyframeTrack(t.name, Array.from(t.times), v);
  });
  for (const name of Object.keys(SLUMP)) if (!walk.tracks.some((t) => t.name === `${name}.quaternion`)) { const s = slump.get(name); if (s) { const q = s.turn(1).multiply(s.rest); wt.push(new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, [0], [q.x, q.y, q.z, q.w])); } }
  return [tired, new THREE.AnimationClip("tiredWalk", walk.duration, wt)];
}
/** Lowers `clip`'s pelvis.position track by how far its feet rose above the idle's (at the first frame). */
function sink(rig: THREE.Object3D, idle: THREE.AnimationClip, clip: THREE.AnimationClip) {
  const track = clip.tracks.find((t) => t.name === "pelvis.position"), pelvis = rig.getObjectByName("pelvis");
  if (!track || !pelvis?.parent) return;
  const saved: [THREE.Object3D, THREE.Quaternion, THREE.Vector3][] = []; rig.traverse((o) => saved.push([o, o.quaternion.clone(), o.position.clone()]));
  const feet = (c: THREE.AnimationClip) => {
    const m = new THREE.AnimationMixer(rig); m.clipAction(c).play(); m.update(0); rig.updateMatrixWorld(true);
    const y = Math.min(...["foot_l", "foot_r"].map((n) => rig.getObjectByName(n)?.getWorldPosition(new THREE.Vector3()).y ?? 0));
    m.stopAllAction(); m.uncacheRoot(rig); return y;
  };
  const rise = feet(clip) - feet(idle);
  const parent = pelvis.parent, a = parent.worldToLocal(new THREE.Vector3()), d = parent.worldToLocal(new THREE.Vector3(0, -rise, 0)).sub(a); // world down, in the pelvis's parent's space
  for (let i = 0; i < track.values.length; i += 3) { track.values[i] += d.x; track.values[i + 1] += d.y; track.values[i + 2] += d.z; }
  for (const [o, q, p] of saved) { o.quaternion.copy(q); o.position.copy(p); } rig.updateMatrixWorld(true);
}
/** Replaces `clip`'s arm tracks with held turns that put each hand on its knee (a few CCD passes at the first frame). */
function handsOnKnees(rig: THREE.Object3D, clip: THREE.AnimationClip) {
  const saved: [THREE.Object3D, THREE.Quaternion, THREE.Vector3][] = []; rig.traverse((o) => saved.push([o, o.quaternion.clone(), o.position.clone()]));
  const m = new THREE.AnimationMixer(rig); m.clipAction(clip).play(); m.update(0); rig.updateMatrixWorld(true);
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), held: [string, THREE.Quaternion][] = [];
  for (const s of ["l", "r"]) {
    const up = rig.getObjectByName(`upperarm_${s}`), low = rig.getObjectByName(`lowerarm_${s}`), hand = rig.getObjectByName(`hand_${s}`), knee = rig.getObjectByName(`calf_${s}`);
    if (!up?.parent || !low?.parent || !hand || !knee) continue;
    const target = knee.getWorldPosition(V()).add(V().set(0, 0.09, 0.06)); // the wrist just above the kneecap: the palm on it
    for (let it = 0; it < 12; it++) for (const b of [low, up]) {
      const at = b.getWorldPosition(V()), turn = Q().setFromUnitVectors(hand.getWorldPosition(V()).sub(at).normalize(), target.clone().sub(at).normalize());
      b.quaternion.copy(b.parent!.getWorldQuaternion(Q()).invert().multiply(turn).multiply(b.getWorldQuaternion(Q()))); b.updateMatrixWorld(true);
    }
    held.push([`upperarm_${s}`, up.quaternion.clone()], [`lowerarm_${s}`, low.quaternion.clone()]);
  }
  m.stopAllAction(); m.uncacheRoot(rig);
  for (const [name, q] of held) { const i = clip.tracks.findIndex((t) => t.name === `${name}.quaternion`); const t = new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, [0], [q.x, q.y, q.z, q.w]); if (i >= 0) clip.tracks[i] = t; else clip.tracks.push(t); }
  for (const [o, q, p] of saved) { o.quaternion.copy(q); o.position.copy(p); } rig.updateMatrixWorld(true);
}
const sliceTo =(t: THREE.KeyframeTrack, end: number) => { const c = t.clone(); c.trim(0, end); return c; };
