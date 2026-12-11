import * as THREE from "three";
import { isCapable } from "./capable";

// A short car-hit ragdoll on capable devices: a chain of 3 bodies (hips, chest, head) simulated by Jolt for ~2 s. The Jolt
// code lives in ragdoll-jolt.ts, loaded with a dynamic import after the capability gate (own chunk; phones never fetch it).
// Everything here is plain code (testable with a fake backend); on any failure the figure keeps the simple knockdown pose.
export const RAGDOLL_CAP = 4, RAGDOLL_TIME = 2, FIXED_DT = 1 / 60, MAX_SUBSTEPS = 3;

export interface Chain { hips: [number, number, number]; chest: [number, number, number]; head: [number, number, number] } // world positions, y above the ground
export interface RagdollBody { chain(): Chain; dispose(): void }
export interface RagdollBackend {
  /** x, z: where the figure stands; (vx, vz): the shove (m/s). */
  spawn(x: number, z: number, vx: number, vz: number): RagdollBody;
  step(dt: number): void;
  dispose(): void;
}

/** The figure's root pose from the chain: it lies where the hips are, its up axis along hips -> head (the way it falls). */
export function chainPose(c: Chain, groundY: number, q = new THREE.Quaternion()) {
  const up = new THREE.Vector3(c.head[0] - c.hips[0], c.head[1] - c.hips[1], c.head[2] - c.hips[2]);
  if (up.lengthSq() < 1e-6) up.set(0, 1, 0);
  q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up.normalize());
  const u = up.clone(); // the root is at the feet: the hips' standing height back along the axis
  return { x: c.hips[0] - u.x * 0.95, y: groundY + Math.max(0, c.hips[1] - u.y * 0.95), z: c.hips[2] - u.z * 0.95, q, lieX: u.x, lieZ: u.z };
}

export class RagdollPool {
  private live = new Map<unknown, { body: RagdollBody; t: number }>();
  private acc = 0;
  private backend: RagdollBackend | null = null;
  private loading: Promise<void> | null = null;
  private failed = false;
  constructor(private load: () => Promise<RagdollBackend> = () => import("./ragdoll-jolt").then((m) => m.createJoltBackend()), private gate: () => boolean = () => isCapable()) {}
  get count() { return this.live.size; }
  get ready() { return !!this.backend; }
  /** Start loading Jolt (if capable). Safe to call often; resolves whether or not it worked. */
  warm(): Promise<void> {
    if (this.backend || this.failed || !this.gate()) return Promise.resolve();
    return (this.loading ??= this.load().then((b) => { this.backend = b; }).catch(() => { this.failed = true; }));
  }
  /** Ragdoll `key` now? False (keep the simple knockdown pose) if not capable, not loaded, at the cap, or already running. */
  start(key: unknown, x: number, z: number, vx: number, vz: number): boolean {
    if (!this.backend || !this.gate() || this.live.has(key) || this.live.size >= RAGDOLL_CAP) return false;
    try { this.live.set(key, { body: this.backend.spawn(x, z, vx, vz), t: 0 }); return true; } catch { this.failed = true; return false; }
  }
  has(key: unknown) { return this.live.has(key); }
  /** Chain of a running ragdoll (null: none, or its time is up). */
  chain(key: unknown): Chain | null { const r = this.live.get(key); return r && r.t < RAGDOLL_TIME ? r.body.chain() : null; }
  /** Stop and free one (e.g. it got up). Returns its last chain. */
  end(key: unknown): Chain | null {
    const r = this.live.get(key); if (!r) return null;
    const c = r.body.chain(); r.body.dispose(); this.live.delete(key); return c;
  }
  /** Fixed 1/60 s steps (at most 3 a frame); ragdolls past their time are freed and returned (key + last chain). */
  step(dt: number): { key: unknown; chain: Chain }[] {
    if (!this.backend || !this.live.size) { this.acc = 0; return []; }
    this.acc = Math.min(this.acc + dt, FIXED_DT * MAX_SUBSTEPS);
    try { while (this.acc >= FIXED_DT) { this.backend.step(FIXED_DT); this.acc -= FIXED_DT; } } catch { this.failed = true; this.dispose(); return []; }
    const done: { key: unknown; chain: Chain }[] = [];
    for (const [key, r] of this.live) { r.t += dt; if (r.t >= RAGDOLL_TIME) done.push({ key, chain: this.end(key)! }); }
    return done;
  }
  /** Free every body and the physics world (chapter exit). */
  dispose() {
    for (const r of this.live.values()) r.body.dispose();
    this.live.clear(); this.backend?.dispose(); this.backend = null; this.loading = null; this.acc = 0;
  }
}
