import * as THREE from "three";
import { newCar, stepCar, collideCar, boundCar, forward, type CarState } from "../engine/car";
import { angleDiff } from "../engine/camera";
import { pushOutPosts, type Post } from "../engine/build";
import { motorbikeGeometry, bikeMaterial } from "./ch1-street";
import type { ChapterApi, DriveInput, DriveView } from "./types";

// Ch.1's scooter: hop on (E), ride the street (the arcade car's maths, capped at a scooter's pace, leaning into turns),
// H for the horn, E again to hop off where you stop. Optional: the walk to school never needs it.

export const SCOOTER_MAX = 8.5; // m/s (~30 km/h): a street, not a race track
export const RIDER_Y = 0.4; // the "driving" clip's pelvis onto the seat (as Ch.2's riders)

/** One step of the ride (pure but for c): the car's maths, capped, out of the walls and the posts. True if it hit something. */
export function rideStep(c: CarState, ctl: DriveInput, dt: number, walls: THREE.Box3[], posts: Post[], bounds: { minX: number; maxX: number; minZ: number; maxZ: number }): boolean {
  stepCar(c, { throttle: ctl.throttle, steer: ctl.steer, handbrake: ctl.brake }, dt);
  c.speed = Math.max(-2, Math.min(SCOOTER_MAX, c.speed));
  let hit = collideCar(c, walls);
  const p = new THREE.Vector3(c.x, 0, c.z); pushOutPosts(p, posts, 0.45);
  if (p.x !== c.x || p.z !== c.z) { c.x = p.x; c.z = p.z; c.speed *= 0.5; hit = true; } // a pole, a tree, the dog: a nudge
  boundCar(c, bounds);
  return hit;
}

export function makeScooter(scene: THREE.Scene, x: number, z: number, yaw: number) {
  const c = newCar(x, z, yaw), root = new THREE.Group(), lean = new THREE.Group();
  const bike = new THREE.Mesh(motorbikeGeometry(0x3a8a7a), bikeMaterial()); bike.castShadow = true;
  lean.add(bike); root.add(lean); scene.add(root);
  const post: Post = { x, z, r: 0.6 }; // parked, you walk round it
  let riding = false, rider: THREE.Object3D | null = null, camYaw = yaw, hornCd = 0;
  const place = (y: number) => { root.position.set(c.x, y, c.z); root.rotation.y = c.yaw; post.x = c.x; post.z = c.z; };
  return {
    c, post, get riding() { return riding; },
    setRider(o: THREE.Object3D) { rider = o; o.position.y = RIDER_Y; o.visible = riding; lean.add(o); },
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
      if (ctl.horn && (hornCd -= dt) <= 0) { api.sfx("honk", 0.7); hornCd = 0.3; } else if (!ctl.horn) hornCd = 0;
      const k = Math.min(1, Math.abs(c.speed) / 6);
      lean.rotation.z += (-c.steer * k * 0.35 * Math.sign(c.speed || 1) - lean.rotation.z) * (1 - Math.exp(-dt * 8)); // leaning into the turn
      place(groundY(c.x, c.z));
      camYaw += angleDiff(c.yaw, camYaw) * (1 - Math.exp(-dt * 6));
      const [fx, fz] = forward(camYaw), back = 4.2 + k * 0.8, gy = root.position.y;
      return {
        seat: new THREE.Vector3(c.x, gy, c.z), yaw: c.yaw, scooter: true, speed: c.speed, rpm: 1400 + Math.abs(c.speed) * 650, load: Math.max(0, ctl.throttle), fov: 58 + k * 6,
        cam: new THREE.Vector3(c.x - fx * back, gy + 1.9, c.z - fz * back), look: new THREE.Vector3(c.x + fx * 3, gy + 1.0, c.z + fz * 3),
      };
    },
  };
}
