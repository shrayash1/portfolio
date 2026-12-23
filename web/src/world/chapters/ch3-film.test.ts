import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { FIRST_DESK, SIGN_ON, street } from "./ch3-film";
import { chapter3 } from "./ch3";
import { BILLBOARD } from "./ch3-scene";
import { IN_WORLD } from "../ui/film/gate";
import type { Hero, SequenceSpec, V3 } from "./types";

vi.stubGlobal("innerWidth", 1600); vi.stubGlobal("innerHeight", 900);

const actor = () => { // a stand-in for the player: remembers where a scene puts him
  const pos = new THREE.Vector3(), h = { pos, turn: 0, head: () => pos.clone().setY(pos.y + 1.6), yaw: () => h.turn, at: (x: number, z: number, yaw = 0) => { pos.set(x, 0, z); h.turn = yaw; }, walk: (x: number, z: number, v: number, dt: number) => { const d = Math.hypot(x - pos.x, z - pos.z), k = Math.min(1, (v * dt) / (d || 1)); pos.x += (x - pos.x) * k; pos.z += (z - pos.z) * k; return d < 0.01; }, follow: () => ({ pos: [pos.x, 2, pos.z + 4] as V3, look: [pos.x, 1.5, pos.z] as V3 }) };
  return new Proxy(h, { get: (t, k) => (k in t ? t[k as keyof typeof t] : () => undefined) }) as unknown as Hero;
};
const run = (s: SequenceSpec, each?: (shot: number, u: number, cam: V3) => void) => {
  const h = actor();
  s.shots!.forEach((x, i) => { x.start?.(h); const n = Math.ceil(x.dur * 20); for (let k = 0; k <= n; k++) { x.play?.(k / n, 1 / 20, h); const cam = typeof x.cam === "function" ? x.cam(k / n, h) : (Array.isArray(x.cam[0]) ? x.cam[0] : x.cam) as V3; expect(cam.every(Number.isFinite)).toBe(true); each?.(i, k / n, cam); } });
  s.finish?.(h); return h;
};

describe("Chapter 3's scenes", () => {
  it("the opening walks him in and leaves him where play starts, the door shut behind him", () => {
    const door = vi.fn(); street.studio = { door, sign: () => {}, key: () => {} };
    const h = run(FIRST_DESK); expect([h.pos.x, h.pos.z]).toEqual([chapter3.spawn.x, chapter3.spawn.z]);
    expect(Math.max(...door.mock.calls.map((c) => c[0] as number))).toBe(1); expect(door).toHaveBeenLastCalledWith(0); expect(IN_WORLD.has(3)).toBe(true);
  });
  it("the evening: the sign is dark until the light catches his face, then stays on; he ends inside, by the door", () => {
    let k = 1; const seen: number[] = []; street.studio = { door: () => {}, sign: (v) => { k = v; }, key: () => {} };
    const h = run(SIGN_ON, (i, u) => { if (u === 1) seen[i] = k; if (i === 1 && u < 0.3) expect(k).toBe(0); });
    expect(seen.map((v) => Math.round(v * 10) / 10)).toEqual([0, 1, 1, 1, 1]); expect(k).toBe(1);
    expect(h.pos.x).toBeLessThan(chapter3.bounds.maxX); expect(SIGN_ON.ambience).toBeDefined();
  });
  it("he looks toward the sign, but no higher than a neck bends (under 45 degrees)", () => {
    const s = SIGN_ON.shots![2], gazes: V3[] = [], h = actor() as Hero & { gaze: unknown }; const p = new Proxy(h, { get: (t, k) => (k === "gaze" ? (g: V3 | null) => { if (g) gazes.push(g); } : t[k as "pos"]) }) as Hero;
    s.start!(p); const [x, y, z] = gazes[0]; expect(Math.sign(x - h.pos.x)).toBe(Math.sign(BILLBOARD.x - h.pos.x)); expect(y - 1.6).toBeLessThan(Math.hypot(x - h.pos.x, z - h.pos.z));
  });
});
