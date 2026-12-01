import * as THREE from "three";
import { COURT, HOOP_X } from "./ch2-grounds";

// The campus court doubles as a futsal pitch (as NCIT's does): a goal at its north end, a ball to kick about (walk into it,
// run into it to blast it), "Goal!" when it goes in; the penalty shoot-out vs your classmates is the mini game at the spot.

export const GOAL_W = 3, GOAL_H = 2, GOAL_Z = COURT.z0 + 1.5; // the goal mouth: x HOOP_X ± 1.5, in from the court's north edge so its net sits over the court
export const CENTRE: [number, number] = [HOOP_X, GOAL_Z + 8];
export const SPOT: [number, number] = [HOOP_X, GOAL_Z + 6]; // the penalty spot (futsal: 6 m)
const R = 0.11, FOOT = 0.55; // the ball's radius; how close your feet must be to touch it

export interface Ball { x: number; z: number; vx: number; vz: number; y: number; vy: number }

/** One step of the ball (pure but for b): kicked if your feet are on it while you move (harder when you run), rolling,
 *  slowing, bouncing off the court's edges (and the goal's back); "goal" when it crosses the line between the posts. */
export function ballStep(b: Ball, dt: number, px: number, pz: number, pvx: number, pvz: number): "goal" | null {
  const dx = b.x - px, dz = b.z - pz, d = Math.hypot(dx, dz), sp = Math.hypot(pvx, pvz);
  if (d < FOOT && sp > 0.4) { // a touch: along your run, a little off your feet's line
    const k = sp > 4 ? 2.4 : 1.6, nx = d > 1e-3 ? dx / d : pvx / sp, nz = d > 1e-3 ? dz / d : pvz / sp;
    b.vx = (pvx / sp) * sp * k * 0.7 + nx * sp * k * 0.3; b.vz = (pvz / sp) * sp * k * 0.7 + nz * sp * k * 0.3;
    if (sp > 4) b.vy = 2.2; // a run-up lifts it
    b.x = px + nx * FOOT; b.z = pz + nz * FOOT;
  }
  const zWas = b.z; b.x += b.vx * dt; b.z += b.vz * dt; b.vy -= 9.8 * dt; b.y = Math.max(R, b.y + b.vy * dt); if (b.y <= R) b.vy = Math.abs(b.vy) > 1 ? -b.vy * 0.45 : 0;
  const f = Math.exp(-dt * (b.y > R + 0.01 ? 0.2 : 1.1)); b.vx *= f; b.vz *= f;
  const inMouth = Math.abs(b.x - HOOP_X) < GOAL_W / 2 - R && b.y < GOAL_H;
  if (zWas >= GOAL_Z && b.z < GOAL_Z && inMouth) return "goal"; // over the line from the pitch side (not round the back)
  const x0 = COURT.x0 + R, x1 = COURT.x1 - R, z0 = COURT.z0 + R, z1 = COURT.z1 - R;
  if (b.x < x0) { b.x = x0; b.vx = Math.abs(b.vx) * 0.6; } if (b.x > x1) { b.x = x1; b.vx = -Math.abs(b.vx) * 0.6; }
  if (b.z < z0) { b.z = z0; b.vz = Math.abs(b.vz) * 0.6; } if (b.z > z1) { b.z = z1; b.vz = -Math.abs(b.vz) * 0.6; }
  return null;
}

export function makeFutsal(scene: THREE.Scene, Y: number) {
  // a box goal: posts and crossbar on the line, a frame DEPTH behind it, nets on the back, sides and top (all over the court)
  const frame = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.5 }), parts: THREE.BufferGeometry[] = [];
  const DEPTH = 0.9, bz = GOAL_Z - DEPTH, hw = GOAL_W / 2;
  const bar = (len: number) => new THREE.CylinderGeometry(0.04, 0.04, len, 8);
  for (const x of [-hw, hw]) {
    parts.push(bar(GOAL_H).translate(HOOP_X + x, Y + GOAL_H / 2, GOAL_Z)); // the posts
    parts.push(bar(GOAL_H).scale(0.6, 1, 0.6).translate(HOOP_X + x, Y + GOAL_H / 2, bz)); // the back posts
    parts.push(bar(DEPTH).scale(0.6, 1, 0.6).rotateX(Math.PI / 2).translate(HOOP_X + x, Y + GOAL_H, GOAL_Z - DEPTH / 2)); // top sides
    parts.push(bar(DEPTH).scale(0.6, 1, 0.6).rotateX(Math.PI / 2).translate(HOOP_X + x, Y + 0.03, GOAL_Z - DEPTH / 2)); // ground sides
  }
  parts.push(bar(GOAL_W).rotateZ(Math.PI / 2).translate(HOOP_X, Y + GOAL_H, GOAL_Z)); // the crossbar
  for (const y of [GOAL_H, 0.03]) parts.push(bar(GOAL_W).scale(0.6, 1, 0.6).rotateZ(Math.PI / 2).translate(HOOP_X, Y + y, bz)); // the back bars
  const goal = new THREE.Mesh(mergeAll(parts), frame); goal.castShadow = true; scene.add(goal);
  const nets = [
    new THREE.PlaneGeometry(GOAL_W, GOAL_H, 12, 8).translate(HOOP_X, Y + GOAL_H / 2, bz), // back
    new THREE.PlaneGeometry(GOAL_W, DEPTH, 12, 4).rotateX(Math.PI / 2).translate(HOOP_X, Y + GOAL_H, GOAL_Z - DEPTH / 2), // top
    ...[-hw, hw].map((x) => new THREE.PlaneGeometry(DEPTH, GOAL_H, 4, 8).rotateY(Math.PI / 2).translate(HOOP_X + x, Y + GOAL_H / 2, GOAL_Z - DEPTH / 2)), // sides
  ];
  const net = new THREE.Mesh(mergeAll(nets), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.35 }));
  scene.add(net);
  const ballMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(R, 1), new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.55, flatShading: true }));
  ballMesh.castShadow = true; scene.add(ballMesh);
  const ball: Ball = { x: CENTRE[0], z: CENTRE[1], vx: 0, vz: 0, y: R, vy: 0 };
  let last: THREE.Vector3 | null = null, reset = 0;
  return {
    ball, meshes: [goal, net, ballMesh],
    /** Each frame, with where the player stands: true on a goal (then the ball goes back to the centre). */
    step(dt: number, p: THREE.Vector3): boolean {
      const pv = last && dt > 0 ? [(p.x - last.x) / dt, (p.z - last.z) / dt] : [0, 0]; last = p.clone();
      if (reset > 0) { if ((reset -= dt) <= 0) Object.assign(ball, { x: CENTRE[0], z: CENTRE[1], vx: 0, vz: 0, y: R, vy: 0 }); }
      const scored = reset <= 0 && ballStep(ball, Math.min(dt, 0.05), p.x, p.z, pv[0], pv[1]) === "goal";
      if (scored) { reset = 1.5; ball.vx *= 0.2; ball.vz = -0.5; }
      if (reset > 0 && ball.z < GOAL_Z - 0.75) ball.vz = 0; // in the net (the back net is 0.9 behind the line)
      if (reset > 0) { ball.x += ball.vx * dt; ball.z += ball.vz * dt; }
      ballMesh.position.set(ball.x, Y + ball.y, ball.z);
      ballMesh.rotation.x -= (ball.vz * dt) / R; ballMesh.rotation.z += (ball.vx * dt) / R; // rolling
      return scored;
    },
  };
}

function mergeAll(gs: THREE.BufferGeometry[]) {
  const pos: number[] = [], nor: number[] = [];
  for (const g of gs) { const n = g.index ? g.toNonIndexed() : g; pos.push(...n.getAttribute("position").array); nor.push(...n.getAttribute("normal").array); }
  const out = new THREE.BufferGeometry(); out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); return out;
}
