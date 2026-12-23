import * as THREE from "three";

// A person's walk and run for the clips' own rig (Mesh2Motion; it faces +z): the upper body and the hips' sway come from a
// clip, the legs are made here. The pack's walks shuffle on bent knees, and stretching their swing made a march. Here each foot
// follows the path a foot takes: it lands ahead of the hips, the sole stays where it is on the ground, the heel lifts and the toes
// push off, then the leg swings through. The hips ride just high enough for the legs to be nearly straight; the knees follow.

const HEEL = 0.05; // the heel, behind the ankle (m)
/** duty: the share of a cycle a foot is on the ground (under .5 = a run, both feet off it in between); lap: ground per cycle, in leg lengths;
 *  reach: how much of the lap lies ahead of the hips at landing; bob: the hips' rise and fall (m), highest at `top`; lift: how high the ankle is picked up;
 *  arms: how far the whole swing of the arms is brought forward (degrees: the clips swing them behind the back). */
interface Gait { duty: number; lap: number; reach: number; bob: number; top: number; sway: number; lift: number; arms: number; pitch: (p: number) => number; seconds: number }
const RAD = Math.PI / 180, mod1 = (x: number) => ((x % 1) + 1) % 1;

/** Smooth curve through keys [at, value], looping over 0..1. */
function curve(keys: [number, number][]) {
  const n = keys.length, at = (i: number): [number, number] => { const k = keys[((i % n) + n) % n]; return [k[0] + Math.floor(i / n), k[1]]; };
  return (x: number) => {
    let i = n - 1; while (i >= 0 && keys[i][0] > x) i--;
    const [t0, a] = at(i - 1), [t1, b] = at(i), [t2, c] = at(i + 1), [t3, d] = at(i + 2), h = t2 - t1, u = (x - t1) / h, m1 = ((c - a) / (t2 - t0)) * h, m2 = ((d - b) / (t3 - t1)) * h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * b + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * c + (u3 - u2) * m2;
  };
}
// (pitch: the foot's tilt through a cycle that lands at 0, in degrees, + = toes up)
export const WALK: Gait = { duty: 0.62, lap: 1.8, arms: 7, reach: 0.23, bob: 0.027, top: 0.31, sway: 0.018, lift: 0, seconds: 1.04, pitch: curve([[0, 20], [0.05, 9], [0.1, 0], [0.2, 0], [0.32, 0], [0.42, -8], [0.52, -28], [0.62, -56], [0.7, -50], [0.79, -20], [0.87, 4], [0.94, 18]]) };
export const RUN: Gait = { duty: 0.3, lap: 3.7, arms: 22, reach: 0.092, bob: 0.034, top: 0.4, sway: 0.008, lift: 0.3, seconds: 0.62, pitch: curve([[0, 7], [0.04, 0], [0.12, 0], [0.2, -18], [0.3, -58], [0.4, -92], [0.5, -88], [0.64, -45], [0.78, -8], [0.9, 8]]) };

/** Where one ankle is (z ahead of the hips, y over the ground) and how the foot is pitched, `p` of the way through its cycle. */
function step(g: Gait, p: number, lap: number, ankle: number, ball: number) {
  const on = (q: number) => { // on the ground: the flat foot slides back with the ground, tipped about the heel or the ball
    const th = g.pitch(q) * RAD, z = lap * (g.reach - q), px = th > 0 ? -HEEL : ball, c = Math.cos(th), s = Math.sin(th); // (toes up = the ankle turns back over the heel)
    return [z + px + -px * c - ankle * s, -px * s + ankle * c] as const;
  };
  if (p <= g.duty) { const [z, y] = on(p); return { z, y, pitch: g.pitch(p) }; }
  const w = 1 - g.duty, u = (p - g.duty) / w, [z0, y0] = on(g.duty), [z1, y1] = on(0), u2 = u * u, u3 = u2 * u, h = (a: number, b: number, va: number, vb: number) => (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * va * w + (3 * u2 - 2 * u3) * b + (u3 - u2) * vb * w;
  const pitch = g.pitch(p), th = pitch * RAD, z = g.lift ? h(z0, z1, -lap * 0.12, -lap * 0.3) : h(z0, z1, lap * 0.55, -lap * 0.35), low = Math.max(ball * Math.sin(-th) + ankle * Math.cos(th), HEEL * Math.sin(th) + ankle * Math.cos(th)); // the lowest the ankle may be: neither toe nor heel through the ground
  return { z, y: g.lift ? h(y0, y1, 0.6, -0.4) + g.lift * Math.sin(Math.PI * u ** 0.85) ** 1.2 : Math.max(h(y0, y1, 0.35, -0.12), low + 0.022 * Math.sin(Math.PI * Math.min(1, u * 1.02))), pitch };
}

/** `walk` (or a run) with legs that move like a person's: a new clip, the left foot landing at 0. */
export function human(rig: THREE.Object3D, walk: THREE.AnimationClip, g: Gait, fps = 40): THREE.AnimationClip {
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), at = (n: string) => rig.getObjectByName(n), pos = (n: string) => at(n)!.getWorldPosition(V()), pelvis = at("pelvis");
  if (!pelvis?.parent || !["thigh", "calf", "foot", "ball"].every((n) => at(`${n}_l`) && at(`${n}_r`))) return walk;
  const saved: [THREE.Object3D, THREE.Quaternion, THREE.Vector3][] = []; rig.traverse((o) => saved.push([o, o.quaternion.clone(), o.position.clone()]));
  const back = () => { for (const [o, q, p] of saved) { o.quaternion.copy(q); o.position.copy(p); } rig.updateMatrixWorld(true); }; back();
  const hip0 = pos("pelvis"), legs = (["l", "r"] as const).map((s) => { const hip = pos(`thigh_${s}`), knee = pos(`calf_${s}`), foot = pos(`foot_${s}`), ball = pos(`ball_${s}`);
    return { s, l1: hip.distanceTo(knee), l2: knee.distanceTo(foot), x: foot.x * 0.62 + hip.x * 0.1, ankle: foot.y, ball: ball.z - foot.z, thigh: knee.clone().sub(hip).normalize(), calf: foot.clone().sub(knee).normalize(), rest: new Map(["thigh", "calf", "foot", "ball"].map((n) => [n, at(`${n}_${s}`)!.getWorldQuaternion(Q())])), off: s === "l" ? 0 : 0.5 }; });
  const leg = legs[0].l1 + legs[0].l2, lap = g.lap * leg, n = Math.round(g.seconds * fps) + 1, mixer = new THREE.AnimationMixer(rig); mixer.clipAction(walk).play();
  // the clip's own landing of the left foot: where it is furthest ahead of the hips
  let t0 = 0, far = -9; for (let i = 0; i < 60; i++) { const t = (walk.duration * i) / 60; mixer.setTime(t); rig.updateMatrixWorld(true); const z = pos("foot_l").z - pos("pelvis").z; if (z > far) { far = z; t0 = t; } }
  const bob = (p: number) => g.bob * Math.cos(4 * Math.PI * (p - g.top)), sway = (p: number) => g.sway * Math.cos(2 * Math.PI * (p - g.duty / 2)); // over the foot that carries him
  const pose = (i: number) => { mixer.setTime((t0 + (walk.duration * i) / (n - 1)) % (walk.duration - 1e-4)); pelvis.position.copy(pelvis.parent!.worldToLocal(hip0.clone().setX(hip0.x + sway(i / (n - 1))))); rig.updateMatrixWorld(true); };
  let hy = 9; // the hips' height: as high as the longest reach of either leg allows
  for (let i = 0; i < n; i++) { const p = i / (n - 1); pose(i); for (const L of legs) { const q = mod1(p + L.off); if (q > g.duty) continue; const f = step(g, q, lap, L.ankle, L.ball), h = pos(`thigh_${L.s}`), dz = f.z + hip0.z - h.z, dx = L.x - h.x; hy = Math.min(hy, Math.sqrt(Math.max(0, (0.997 * (L.l1 + L.l2)) ** 2 - dz * dz - dx * dx)) + f.y - (h.y - hip0.y) - bob(p)); } }
  const times = new Float32Array(n), keys = new Map<string, Float32Array>(), hips = new Float32Array(n * 3), moved = new Set(walk.tracks.filter((t) => t.name.endsWith(".quaternion")).map((t) => t.name.slice(0, -11))); for (const L of legs) for (const k of L.rest.keys()) moved.add(`${k}_${L.s}`);
  for (const k of moved) if (at(k)) keys.set(k, new Float32Array(n * 4));
  const set = (o: THREE.Object3D, w: THREE.Quaternion) => { o.quaternion.copy(o.parent!.getWorldQuaternion(Q()).invert().multiply(w)); o.updateMatrixWorld(true); }, X = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i < n; i++) {
    const p = i / (n - 1); times[i] = p * g.seconds; pose(i); pelvis.position.copy(pelvis.parent.worldToLocal(V().set(hip0.x + sway(p), hy + bob(p), hip0.z))); pelvis.updateMatrixWorld(true); hips.set(pelvis.position.toArray(), i * 3);
    for (const L of legs) {
      const q = mod1(p + L.off), f = step(g, q, lap, L.ankle, L.ball), h = pos(`thigh_${L.s}`), to = V().set(L.x, f.y, f.z + hip0.z).sub(h), d = Math.min(to.length(), 0.998 * (L.l1 + L.l2)), dir = to.normalize(), a = (L.l1 ** 2 - L.l2 ** 2 + d * d) / (2 * d);
      const fwd = V().set((L.s === "l" ? 1 : -1) * 0.06, 0, 1); fwd.addScaledVector(dir, -fwd.dot(dir)).normalize(); // the knee points ahead, a touch outward
      const knee = dir.clone().multiplyScalar(a).addScaledVector(fwd, Math.sqrt(Math.max(0, L.l1 ** 2 - a * a))), shin = dir.multiplyScalar(d).sub(knee), tip = Q().setFromAxisAngle(X, -f.pitch * RAD), up = Math.max(0, -f.pitch) * (q < g.duty + 0.06 ? 1 : 0.35);
      set(at(`thigh_${L.s}`)!, Q().setFromUnitVectors(L.thigh, knee.normalize()).multiply(L.rest.get("thigh")!)); set(at(`calf_${L.s}`)!, Q().setFromUnitVectors(L.calf, shin.normalize()).multiply(L.rest.get("calf")!));
      set(at(`foot_${L.s}`)!, tip.multiply(L.rest.get("foot")!)); set(at(`ball_${L.s}`)!, Q().setFromAxisAngle(X, (-f.pitch - Math.min(up, 34)) * RAD).multiply(L.rest.get("ball")!)); // (the toes stay flat while the heel lifts)
    }
    for (const s of ["l", "r"]) { const arm = at(`upperarm_${s}`); if (arm) set(arm, Q().setFromAxisAngle(X, -g.arms * RAD).multiply(arm.getWorldQuaternion(Q()))); }
    for (const [k, v] of keys) v.set(at(k)!.quaternion.toArray(), i * 4);
  }
  mixer.stopAllAction(); mixer.uncacheRoot(rig); back();
  const T = times as unknown as number[]; return new THREE.AnimationClip(walk.name, g.seconds, [new THREE.VectorKeyframeTrack("pelvis.position", T, hips as unknown as number[]), ...[...keys].map(([k, v]) => new THREE.QuaternionKeyframeTrack(`${k}.quaternion`, T, v as unknown as number[]))]);
}
