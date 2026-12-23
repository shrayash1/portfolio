import * as THREE from "three";
import { newCar, stepCar, collideCar, boundCar, forward, type CarState } from "../engine/car";
import { angleDiff } from "../engine/camera";
import { pushOutPosts, type Post } from "../engine/build";
import { bicycleGeometry, bikeMaterial, cranks, reach, CRANK } from "../engine/bikes";
import type { ChapterApi, DriveInput, DriveView } from "./types";

// Ch.1's bicycle: hop on (E), ride the street (the arcade car's maths, capped at a bicycle's pace, leaning into turns), your feet on the pedals,
// H for the bell, E again to hop off where you stop. Optional: the walk to school never needs it.

export const BICYCLE_MAX = 7; // m/s (~25 km/h)
const RIDER_Y = 0.44; // lifts the "driving" clip's pelvis onto the saddle

/** One step of the ride (pure but for c): the car's maths, capped, out of the walls and the posts. True if it hit something. */
export function rideStep(c: CarState, ctl: DriveInput, dt: number, walls: THREE.Box3[], posts: Post[], bounds: { minX: number; maxX: number; minZ: number; maxZ: number }): boolean {
  stepCar(c, { throttle: ctl.throttle, steer: ctl.steer, handbrake: ctl.brake }, dt);
  c.speed = Math.max(-2, Math.min(BICYCLE_MAX, c.speed));
  let hit = collideCar(c, walls);
  const p = new THREE.Vector3(c.x, 0, c.z); pushOutPosts(p, posts, 0.45);
  if (p.x !== c.x || p.z !== c.z) { c.x = p.x; c.z = p.z; c.speed *= 0.5; hit = true; } // a pole, a tree, the dog: a nudge
  boundCar(c, bounds);
  return hit;
}

/** The bicycles' looks, however many there are, in two draw calls: the frames, each in its paint, and the cranks. Returns what puts bicycle i in its place. */
function rack(scene: THREE.Scene, paints: number[]) {
  const frames = new THREE.InstancedMesh(bicycleGeometry(0xffffff, false), bikeMaterial(), paints.length), turning = new THREE.InstancedMesh(cranks().translate(0, -CRANK.y, -CRANK.z), bikeMaterial(), paints.length); // (a material each: one shared by a painted and an unpainted set picks its shader again every draw)
  paints.forEach((p, i) => frames.setColorAt(i, new THREE.Color(p)));
  for (const m of [frames, turning]) { m.castShadow = true; m.frustumCulled = false; scene.add(m); } // (one may be ridden anywhere)
  frames.name = "bicycles"; turning.name = "bicycle-cranks";
  return (i: number, lean: THREE.Object3D, crank: THREE.Object3D) => {
    lean.updateWorldMatrix(true, false); crank.updateWorldMatrix(false, false);
    frames.setMatrixAt(i, lean.matrixWorld); turning.setMatrixAt(i, crank.matrixWorld); frames.instanceMatrix.needsUpdate = turning.instanceMatrix.needsUpdate = true;
  };
}

/** The street's bicycles: [x, z, yaw, paint] each. */
export function makeBicycles(scene: THREE.Scene, list: [number, number, number, number][]) { const put = rack(scene, list.map((b) => b[3])); return list.map(([x, z, yaw], i) => makeBicycle(scene, x, z, yaw, (lean, crank) => put(i, lean, crank))); }

function makeBicycle(scene: THREE.Scene, x: number, z: number, yaw: number, show: (lean: THREE.Object3D, crank: THREE.Object3D) => void) {
  const c = newCar(x, z, yaw), root = new THREE.Group(), lean = new THREE.Group();
  const crank = new THREE.Object3D(); crank.position.set(0, CRANK.y, CRANK.z);
  lean.add(crank); root.add(lean); scene.add(root);
  const post: Post = { x, z, r: 0.6 }; // parked, you walk round it
  let riding = false, rider: THREE.Object3D | null = null, camYaw = yaw, hornCd = 0;
  let turn = 0; const legs: THREE.Object3D[][] = [], arms: THREE.Object3D[][] = [], at = new THREE.Vector3(), bend = new THREE.Vector3();
  /** After the rider's own clip has moved: feet on the turning pedals, hands on the grips. */
  const pose = () => {
    if (!rider || !legs.length) return; root.updateMatrixWorld(true);
    legs.forEach((b, i) => { const s = i ? 1 : -1, a = -turn + (s > 0 ? 0 : Math.PI); at.set(s * CRANK.x, CRANK.y + Math.cos(a) * CRANK.r + 0.11, CRANK.z + Math.sin(a) * CRANK.r + 0.05).applyMatrix4(lean.matrixWorld); bend.set(s * 0.12, 0.35, -1).transformDirection(lean.matrixWorld); reach(b[0], b[1], b[2], at, bend); });
    arms.forEach((b, i) => { const s = i ? 1 : -1; at.set(s * 0.27, 1.075, -0.02).applyMatrix4(lean.matrixWorld); bend.set(s * 0.7, -0.6, 0.4).transformDirection(lean.matrixWorld); reach(b[0], b[1], b[2], at, bend); });
  };
  const place = (y: number) => { root.position.set(c.x, y, c.z); root.rotation.y = c.yaw; post.x = c.x; post.z = c.z; show(lean, crank); };
  place(0);
  return {
    c, post, get riding() { return riding; },
    /** The one rider, moved to whichever bicycle you take. */
    setRider(o: THREE.Object3D) { rider = o; legs.length = arms.length = 0; o.position.y = RIDER_Y; o.visible = riding; lean.add(o);
      const bone = (n: string) => o.getObjectByName(n)!, sides = ["Left", "Right"]; if (bone("LeftUpLeg")) sides.forEach((s) => { legs.push([bone(s + "UpLeg"), bone(s + "Leg"), bone(s + "Foot")]); arms.push([bone(s + "Arm"), bone(s + "ForeArm"), bone(s + "Hand")]); }); },
    pose,
    /** On: you sit (the game hides your body). Off: only when nearly stopped; you stand beside it. */
    toggle(api: ChapterApi): boolean {
      if (!riding) { riding = true; c.speed = 0; camYaw = c.yaw; if (rider) rider.visible = true; post.r = 0; return true; }
      if (Math.abs(c.speed) > 2) { api.toast("Slow down to hop off"); return false; }
      riding = false; c.speed = 0; if (rider) rider.visible = false; post.r = 0.6; lean.rotation.z = 0;
      const [fx, fz] = forward(c.yaw); api.placePlayer(c.x - fz * 0.9, c.z + fx * 0.9, c.yaw); // off on its left side
      return true;
    },
    step(dt: number, ctl: DriveInput, api: ChapterApi, walls: THREE.Box3[], posts: Post[], bounds: { minX: number; maxX: number; minZ: number; maxZ: number }, groundY: (x: number, z: number) => number): DriveView | null {
      const y = groundY(c.x, c.z);
      if (!riding) { place(y); return null; }
      if (rideStep(c, ctl, dt, walls, posts, bounds) && Math.abs(c.speed) > 3) api.sfx("thunk", 0.6);
      if (ctl.horn && (hornCd -= dt) <= 0) { api.sfx("bell", 0.7); hornCd = 0.45; } else if (!ctl.horn) hornCd = 0;
      const k = Math.min(1, Math.abs(c.speed) / 6);
      lean.rotation.z += (-c.steer * k * 0.35 * Math.sign(c.speed || 1) - lean.rotation.z) * (1 - Math.exp(-dt * 8)); // leaning into the turn
      turn += (c.speed / 0.33 / 2.2) * dt * (ctl.throttle > 0.05 || Math.abs(c.speed) < 0.5 ? 1 : 0); crank.rotation.x = -turn; place(groundY(c.x, c.z)); // (geared 2.2 to 1; coasting, the feet rest)
      camYaw += angleDiff(c.yaw, camYaw) * (1 - Math.exp(-dt * 6));
      const [fx, fz] = forward(camYaw), back = 4.2 + k * 0.8, gy = root.position.y;
      return {
        seat: new THREE.Vector3(c.x, gy, c.z), yaw: c.yaw, scooter: true, speed: c.speed, fov: 58 + k * 6,
        cam: new THREE.Vector3(c.x - fx * back, gy + 1.9, c.z - fz * back), look: new THREE.Vector3(c.x + fx * 3, gy + 1.0, c.z + fz * 3),
      };
    },
  };
}
