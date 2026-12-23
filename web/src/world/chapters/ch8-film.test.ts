import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { ARRIVE, enterShot, EVENING, EVENING_P, LECTURE, set, stopShot, WALK_OUT } from "./ch8-film";
import { CLASS, MY_SEAT } from "./ch8-class";
import { JETTY, LAKE, outOfLake, SLAB } from "./ch8-districts";
import { COLLIDERS, groundY, PLAYER_CAR, SPAWN } from "./ch8-scene";
import { dayAt } from "./ch8-day";
import { driverDoor } from "../engine/fleet";
import { IN_WORLD } from "../ui/film/gate";
import type { Character } from "../engine/characters";
import type { Hero, SequenceSpec, V3 } from "./types";

vi.stubGlobal("innerWidth", 1600); vi.stubGlobal("innerHeight", 900);
const actor = () => { // a stand-in for the player: remembers where a scene puts him, and what he does
  const pos = new THREE.Vector3(), log = { mood: "", lights: [] as number[] };
  const h = { pos, log, turn: 0, head: () => pos.clone().setY(pos.y + 1.6), yaw: () => h.turn, at: (x: number, z: number, yaw?: number, y = groundY(x, z)) => { pos.set(x, y, z); h.turn = yaw ?? h.turn; }, face: (yaw: number) => { h.turn = yaw; }, mood: (m: string) => { log.mood = m; }, light: (_n: string, o: { p: number }) => { log.lights.push(o.p); },
    walk: (x: number, z: number, v: number, dt: number) => { const d = Math.hypot(x - pos.x, z - pos.z), s = Math.min(d, v * dt); if (d < 1e-3) return true; pos.x += ((x - pos.x) / d) * s; pos.z += ((z - pos.z) / d) * s; pos.y = groundY(pos.x, pos.z); return false; }, follow: () => ({ pos: [pos.x - 4, 3, pos.z] as V3, look: [pos.x, 1.6, pos.z] as V3 }) };
  return new Proxy(h, { get: (t, k) => (k in t ? t[k as keyof typeof t] : () => undefined) }) as unknown as Hero & typeof h;
};
const stage = () => { const me = { root: new THREE.Group(), gaze: vi.fn(), nod: vi.fn(), face: { mood: vi.fn() } } as unknown as Character, mirror = { on: vi.fn(), step: vi.fn() }, leaves = { at: vi.fn(), off: vi.fn(), step: vi.fn() }; me.root.visible = false; Object.assign(set, { me, mirror, leaves, prof: { play: vi.fn() } }); return { me, mirror, leaves, h: actor() }; };
const at = (p: V3 | V3[] | ((u: number, h: Hero) => V3), u: number, h: Hero): V3 => typeof p === "function" ? p(u, h) : (Array.isArray(p[0]) ? new THREE.Vector3(...(p as V3[])[0]).lerp(new THREE.Vector3(...(p as V3[]).at(-1)!), u).toArray() : p) as V3;
const run = (s: SequenceSpec, h: Hero, ok: (cam: V3) => boolean, each?: (shot: number, u: number) => void) => { s.shots!.forEach((x, i) => { x.start?.(h); const n = Math.ceil(x.dur * 30); for (let k = 0; k <= n; k++) { x.play?.(k / n, 1 / 30, h); const c = at(x.cam, k / n, h), l = at(x.look, k / n, h); expect(ok(c), `shot ${i} at ${k / n}: ${c}`).toBe(true); expect([...c, ...l].every(Number.isFinite)).toBe(true); each?.(i, k / n); } }); s.finish?.(h); };
const clear = ([x, y, z]: V3) => y > groundY(x, z) + 0.2 && !COLLIDERS.some((b) => b.containsPoint(new THREE.Vector3(x, y, z))); // never under the ground or in a wall

describe("Chapter 8's scenes", () => {
  it("the opening: he walks up to the hall, sits in class at his own table, and comes out to the kerb where play starts, facing the car", () => {
    const { h, me, leaves } = stage(); run(ARRIVE, h, clear); expect(h.pos.z).toBeLessThan(-37); expect(leaves.off).toHaveBeenCalled(); expect(IN_WORLD.has(8)).toBe(true);
    run(LECTURE, h, ([x, y, z]) => Math.abs(x - CLASS.x) < CLASS.w / 2 && Math.abs(z - CLASS.z) < CLASS.d / 2 && y > 0.8 && y < CLASS.h, () => { expect(me.root.visible).toBe(true); expect(h.pos.y).toBe(-30); }); expect(me.root.visible).toBe(false);
    expect(Math.hypot(MY_SEAT[0] - CLASS.x, MY_SEAT[1] - CLASS.z)).toBeLessThan(2);
    run(WALK_OUT, h, clear); expect([h.pos.x, h.pos.z]).toEqual(SPAWN); expect(h.turn).toBeCloseTo(-Math.PI / 2); expect(PLAYER_CAR.x).toBeGreaterThan(SPAWN[0]);
  });
  it("the evening: out to the end of the jetty, each shot a little later, the lake a mirror only while it plays", () => {
    const { h, mirror } = stage(); run(EVENING, h, clear, () => { if (h.pos.z < JETTY.z1) expect(h.pos.y).toBe(JETTY.y); });
    const p = h.log.lights; expect(p).toHaveLength(6); // (the last one again as it ends, for a skip)
    expect([...p].sort((a, b) => a - b)).toEqual(p); expect(p.at(-1)).toBeCloseTo(EVENING_P); expect(dayAt(p[0]).lamps).toBeLessThan(0.8);
    expect(mirror.on.mock.calls).toEqual([[true], [false]]); expect(Math.abs(h.pos.x - JETTY.x)).toBeLessThan(JETTY.hw); expect(EVENING.lines!.every((l) => l.who === "You")).toBe(true);
  });
  it("the jetty holds you: you can walk out over the lake on it, its edges stop you, and the water still keeps you out elsewhere", () => {
    const p = { x: JETTY.x + 0.2, z: JETTY.z0 + 2 }; outOfLake(p, 0.4); expect([p.x, p.z]).toEqual([JETTY.x + 0.2, JETTY.z0 + 2]);
    const q = { x: JETTY.x + 1.2, z: JETTY.z0 - 0.3 }; outOfLake(q, 0.4); expect(q.x).toBeCloseTo(JETTY.x + JETTY.hw - 0.25); expect(q.z).toBeCloseTo(JETTY.z0 + 0.3);
    const w = { x: LAKE.x - 4, z: LAKE.z + 1 }; expect(outOfLake(w, 0.4)).toBe(true); expect(((w.x - LAKE.x) / LAKE.rx) ** 2 + ((w.z - LAKE.z) / LAKE.rz) ** 2).toBeGreaterThan(1); expect(groundY(JETTY.x, JETTY.z0 + 1)).toBe(JETTY.y); expect(groundY(JETTY.x + 3, JETTY.z0 + 1)).toBe(SLAB);
  });
  it("into the car: short, at the driver's door, ending right behind it where the chase camera waits", () => {
    const { h } = stage(), c = { x: 0, z: 0, yaw: 0.6, speed: 0 } as Parameters<typeof enterShot>[0]; const s = enterShot(c); expect(s.duration).toBeLessThanOrEqual(1.6); s.shots![0].start!(h); const [dx, dz] = driverDoor(c); expect([h.pos.x, h.pos.z]).toEqual([dx, dz]);
    const e = (s.shots![1].cam as V3[])[1]; expect(Math.hypot(e[0], e[2])).toBeCloseTo(6.4); s.finish!(h); expect(h.pos.y).toBeGreaterThan(-1);
  });
  it("the police stop: over the officer's shoulder, then his face; the officer keeps the line", () => {
    const { h } = stage(), s = stopShot([0, 0], [0, 1], "Hold it right there."); run(s, h, ([x, y, z]) => Math.hypot(x, z) > 0.8 && y > 1); expect(s.lines).toEqual([{ at: 0.2, for: 3.6, who: "Officer", text: "Hold it right there." }]); expect(h.log.mood).toBe("calm"); expect(Math.abs(h.turn)).toBeCloseTo(Math.PI); // facing them
  });
  it("whoever failed to load (and, on Lite, the mirror) is simply not there: the scenes still play", () => { const { h } = stage(); Object.assign(set, { me: null, prof: undefined, mirror: null, leaves: undefined }); for (const s of [ARRIVE, LECTURE, WALK_OUT, EVENING]) run(s, h, () => true); });
});
