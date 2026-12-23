import * as THREE from "three";
import { aim, reach } from "./bikes";

/** The street dog, sitting: it looks at whoever comes near, wags, and leans into a hand. (Mesh2Motion's dog has no sitting clip, so
 *  the sit is made here, on its bones; its cartoon-sized head is brought down to a dog's.) */
export interface Dog { root: THREE.Object3D; pet: number; update(dt: number, near?: { x: number; z: number }): void; crown(back?: number): THREE.Vector3 }
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), HEAD = 0.7;

export function sittingDog(root: THREE.Object3D, scale = 0.42): Dog {
  root.updateMatrixWorld(true); // (still at the origin, full size: the numbers below are the model's own, nose toward +z)
  const b = (n: string) => root.getObjectByName(n)!, at = (n: string) => b(n).getWorldPosition(v()), dq = new THREE.Quaternion(), W = new THREE.Quaternion();
  const turn = (n: string, axis: THREE.Vector3, a: number) => { // about an axis of the dog's own
    const o = b(n), r = root.getWorldQuaternion(new THREE.Quaternion()); dq.setFromAxisAngle(axis.clone().applyQuaternion(r), a);
    o.getWorldQuaternion(W).premultiply(dq); o.quaternion.copy(o.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(W)); o.updateMatrixWorld(true);
  };
  const X = v(1), Y = v(0, 1), Z = v(0, 0, 1), top = b("head").worldToLocal(v(0, 1.84, 0.78)), nape = b("head").worldToLocal(v(0, 1.78, 0.5)), rear = 0.76;
  const hips = b("hips"); hips.position.copy(hips.parent!.worldToLocal(v(0, 0.46, -0.44))); hips.updateMatrixWorld(true); turn("hips", X, -rear); // down on its haunches, chest up
  for (const [s, k] of [["l", 1], ["r", -1]] as const) {
    const to = (p: string, q: string, d: THREE.Vector3) => aim(b(p + s), at(q + s), at(p + s).add(d));
    reach(b("back_leg_upper_" + s), b("back_leg_lower_" + s), b("back_leg_ankle_" + s), v(k * 0.33, 0.1, -0.4), v(k * 0.45, 0.5, 1).normalize()); // the hock on the ground, the knee up beside the belly
    to("back_leg_ankle_", "back_leg_foot_", v(k * 0.12, -0.12, 1)); to("back_leg_foot_", "back_leg_toe_", v(k * 0.1, -0.35, 1)); to("back_leg_toe_", "back_leg_tip_", v(k * 0.1, -0.05, 1));
    to("front_leg_shoulder_", "front_leg_upper_", v(k * 0.05, -0.24, 0.97));
    reach(b("front_leg_upper_" + s), b("front_leg_lower_" + s), b("front_leg_ankle_" + s), v(k * 0.2, 0.14, 0.34), v(0, 0, -1)); // forelegs straight down
    to("front_leg_ankle_", "front_leg_foot_", v(0, -0.94, 0.34)); to("front_leg_foot_", "front_leg_tip_", v(0, -0.1, 1));
  }
  const tail = ["tail_1", "tail_2", "tail_3", "tail_4", "tail_tip"]; [[-0.75, -0.66], [-0.45, -0.9], [0, -1], [0.35, -0.94]].forEach(([y, z], i) => aim(b(tail[i]), at(tail[i + 1]), at(tail[i]).add(v(0, y, z)))); // down to the road and out behind
  turn("spine_4", X, 0.12); turn("head", X, rear - 0.2); b("head").scale.setScalar(HEAD); // (the head level again, looking up a little)
  const moved = ["spine_2", "spine_4", "head", "ear_1_l", "ear_1_r", ...tail.slice(0, 4)].map((n) => [b(n), b(n).quaternion.clone()] as const);
  root.scale.setScalar(scale); root.updateMatrixWorld(true);

  let t = 0, yaw = 0, nod = 0, wag = 0, phase = 0; const eye = v();
  const dog: Dog = {
    root, pet: 0,
    crown: (back = 0) => b("head").localToWorld(top.clone().lerp(nape, back)),
    update(dt, near) {
      t += dt; for (const [o, q] of moved) o.quaternion.copy(q); root.updateMatrixWorld(true);
      let to = Math.sin(t * 0.23) * 0.7 + Math.sin(t * 0.61 + 1) * 0.25, up = 0, glad = 0; // alone: watching the street
      if (near) { root.worldToLocal(eye.set(near.x, 0, near.z)); const a = Math.atan2(eye.x, eye.z), d = Math.hypot(eye.x, eye.z) * scale; if (d < 5 && Math.abs(a) < 1.9) { to = THREE.MathUtils.clamp(a, -1.1, 1.1); up = d < 2.5 ? 0.16 : 0.05; glad = d < 2.5 ? 0.55 : 0.2; } }
      const k = 1 - Math.exp(-dt * 4); yaw += (to * (1 - dog.pet * 0.8) - yaw) * k; nod += (THREE.MathUtils.lerp(up, 0.3, dog.pet) - nod) * k; wag += (Math.max(glad, dog.pet) - wag) * k; phase += dt * (5 + 9 * wag);
      turn("spine_2", X, Math.sin(t * 2.1) * 0.012); turn("spine_4", Y, yaw * 0.35); turn("head", Y, yaw * 0.65); turn("head", X, -nod + Math.sin(t * 2.1) * 0.01); turn("head", Z, dog.pet * Math.sin(t * 2.6) * 0.1);
      const flick = Math.max(0, Math.sin(t * 1.3) - 0.985) * 20, fold = 0.5 * dog.pet; turn("ear_1_l", X, -fold - flick); turn("ear_1_r", X, -fold);
      tail.slice(0, 4).forEach((n, i) => turn(n, Y, Math.sin(phase - i * 0.5) * wag * [0.32, 0.28, 0.2, 0.15][i]));
    },
  };
  return dog;
}
