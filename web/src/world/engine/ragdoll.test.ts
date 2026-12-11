import { describe, expect, it, vi } from "vitest";
import { RagdollPool, RAGDOLL_CAP, RAGDOLL_TIME, chainPose, type RagdollBackend } from "./ragdoll";

const mock = () => {
  const b = { spawned: 0, disposed: 0, steps: 0, worldGone: false };
  const be: RagdollBackend = {
    spawn: () => { b.spawned++; return { chain: () => ({ hips: [1, 0.2, 2], chest: [1, 0.3, 2.4], head: [1, 0.25, 2.8] }), dispose: () => { b.disposed++; } }; },
    step: () => { b.steps++; },
    dispose: () => { b.worldGone = true; },
  };
  return { b, be };
};

describe("ragdoll pool", () => {
  it("is idle and never loads when not capable", async () => {
    const load = vi.fn(); const pool = new RagdollPool(load, () => false);
    await pool.warm(); expect(load).not.toHaveBeenCalled(); expect(pool.start({}, 0, 0, 1, 0)).toBe(false);
  });
  it("falls back (start returns false) when the import fails", async () => {
    const pool = new RagdollPool(() => Promise.reject(new Error("no wasm")), () => true);
    await pool.warm(); expect(pool.ready).toBe(false); expect(pool.start({}, 0, 0, 1, 0)).toBe(false);
  });
  it("caps concurrent ragdolls, frees them after their time, and disposes everything", async () => {
    const { b, be } = mock(); const pool = new RagdollPool(async () => be, () => true); await pool.warm();
    const keys = Array.from({ length: RAGDOLL_CAP + 2 }, () => ({}));
    const started = keys.map((k) => pool.start(k, 0, 0, 1, 0));
    expect(started.filter(Boolean)).toHaveLength(RAGDOLL_CAP); expect(pool.count).toBe(RAGDOLL_CAP);
    expect(pool.start(keys[0], 0, 0, 1, 0)).toBe(false); // already running
    let done: unknown[] = [];
    for (let t = 0; t < RAGDOLL_TIME + 0.2; t += 1 / 60) done = done.concat(pool.step(1 / 60));
    expect(done).toHaveLength(RAGDOLL_CAP); expect(pool.count).toBe(0); expect(b.disposed).toBe(RAGDOLL_CAP);
    expect(b.steps).toBeGreaterThan(100);
    pool.start({}, 0, 0, 1, 0); pool.dispose(); expect(b.disposed).toBe(RAGDOLL_CAP + 1); expect(b.worldGone).toBe(true); expect(pool.ready).toBe(false);
  });
  it("steps at a fixed 1/60 s, at most 3 per frame", async () => {
    const { b, be } = mock(); const pool = new RagdollPool(async () => be, () => true); await pool.warm(); pool.start({}, 0, 0, 1, 0);
    pool.step(1); expect(b.steps).toBe(3);
  });
  it("a gate that closes mid-session stops new ragdolls", async () => {
    const { be } = mock(); let ok = true; const pool = new RagdollPool(async () => be, () => ok); await pool.warm();
    ok = false; expect(pool.start({}, 0, 0, 1, 0)).toBe(false);
  });
  it("the pose: root under the hips, up axis along hips -> head", () => {
    const g = chainPose({ hips: [0, 0.2, 0], chest: [0, 0.25, 0.4], head: [0, 0.2, 0.8] }, 1);
    expect(g.lieZ).toBeGreaterThan(0.9); expect(g.z).toBeCloseTo(-0.95, 1);
  });
});
