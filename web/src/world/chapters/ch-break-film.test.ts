import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { dawnAt, EDGE, GETTING_READY, reveal, set, SUNRISE, WATCH } from "./ch-break-film";
import { chapterBreak } from "./ch-break";
import { CAMP, campY, constrain, groundY, ROOM, ROOM_ZONE, TRAIL_START } from "./ch-break-scene";
import { fitFov } from "../engine/sequence";
import { IN_WORLD } from "../ui/film/gate";
import type { Character } from "../engine/characters";
import type { Hero, SequenceSpec, V3 } from "./types";

const actor = () => { // a stand-in for the player: remembers where a scene puts him, held to the trail as in play
  const pos = new THREE.Vector3(), light = vi.fn(), h = { pos, turn: 0, light, head: () => pos.clone().setY(pos.y + 1.6), yaw: () => h.turn, at: (x: number, z: number, yaw = 0) => { pos.set(x, groundY(x, z), z); h.turn = yaw; }, walk: (x: number, z: number, v: number, dt: number) => { const d = Math.hypot(x - pos.x, z - pos.z), k = Math.min(1, (v * dt) / (d || 1)); pos.x += (x - pos.x) * k; pos.z += (z - pos.z) * k; pos.y = groundY(pos.x, pos.z); return d < 0.01; }, follow: () => ({ pos: [pos.x, pos.y + 2, pos.z + 4] as V3, look: [pos.x, pos.y + 1.5, pos.z] as V3 }) };
  return new Proxy(h, { get: (t, k) => (k in t ? t[k as keyof typeof t] : () => undefined) }) as unknown as Hero & { light: typeof light };
};
const at = (p: V3 | V3[] | ((u: number, h: Hero) => V3), u: number, h: Hero): V3 => typeof p === "function" ? p(u, h) : (Array.isArray(p[0]) ? new THREE.Vector3(...(p as V3[])[0]).lerp(new THREE.Vector3(...(p as V3[]).at(-1)!), u).toArray() : p) as V3;
const stage = () => { const world = { door: vi.fn(), lamp: vi.fn(), key: vi.fn(), dawn: vi.fn(), breathe: vi.fn() }, me = { root: new THREE.Group(), gaze: vi.fn(), headAt: (v: THREE.Vector3) => v.set(ROOM.x, 1.25, -0.8) }; me.root.visible = false; set.world = world as never; set.me = me as unknown as Character; return { world, me, h: actor() }; };
const run = (s: SequenceSpec, h: Hero, each?: (shot: number, u: number, cam: V3) => void) => { s.shots!.forEach((x, i) => { x.start?.(h); const n = Math.ceil(x.dur * 30); for (let k = 0; k <= n; k++) { x.play?.(k / n, 1 / 30, h); const cam = at(x.cam as V3, k / n, h); expect([...cam, ...at(x.look as V3, k / n, h)].every(Number.isFinite)).toBe(true); each?.(i, k / n, cam); } }); s.finish?.(h); };
vi.stubGlobal("innerWidth", 1600); vi.stubGlobal("innerHeight", 900);

describe("Chapter 5's scenes", () => {
  it("getting ready: seated at the desk, then out of the door with the bag on, and left at the trailhead with the room as it was", () => {
    const { h, world, me } = stage(); let bag = false;
    run(GETTING_READY, h, (i, _u, [x, y, z]) => {
      if (i < 6) { expect(Math.abs(x - ROOM.x) < ROOM.w / 2 && Math.abs(z - ROOM.z) < ROOM.d / 2 && y > 0.3 && y < ROOM.h - 0.2, `shot ${i}`).toBe(true); expect(me.root.visible).toBe(i < 5); }
      else { expect(x).toBeGreaterThan(ROOM_ZONE); expect(y).toBeGreaterThan(groundY(x, z) + 0.4); }
      if (i === 5) bag = chapterBreak.bag!(h.pos.x, h.pos.z);
    });
    expect(bag).toBe(true); expect(chapterBreak.bag!(ROOM.x, 0)).toBe(false); expect(me.root.visible).toBe(false);
    expect(Math.max(...world.door.mock.calls.map((c) => c[0] as number))).toBe(1); expect(world.door).toHaveBeenLastCalledWith(0); expect(world.lamp).toHaveBeenLastCalledWith();
    expect([h.pos.x, h.pos.z]).toEqual(TRAIL_START); expect(IN_WORLD.has(5)).toBe(true);
    expect(GETTING_READY.lines!.map((l) => [l.who, l.text])).toEqual([["You", "Six months. One test, one big decision."], ["You", "Getting ready for the USA… but first, one long walk."]]);
  });
  it("the sunrise: night first, the light only ever comes down the mountain, reaches him last, and the camp is left in the sun", () => {
    const { h, world } = stage(), lines: number[] = []; world.dawn.mockImplementation((y: number, k: number) => { if (k > 0) lines.push(y); });
    run(SUNRISE, h, (i, _u, [x, y, z]) => { expect(y, `shot ${i}`).toBeGreaterThan(groundY(x, z) + 0.4); if (i < 2) expect(lines).toHaveLength(0); });
    for (let i = 1; i < lines.length; i++) expect(lines[i]).toBeLessThanOrEqual(lines[i - 1] + 1e-6);
    expect(lines[0]).toBeGreaterThan(150); expect(lines.at(-1)).toBeLessThan(campY); expect(dawnAt(0)).toBeGreaterThan(dawnAt(1));
    expect(h.light.mock.calls[0][0]).toBe("dusk"); expect(h.light).toHaveBeenLastCalledWith("golden");
    expect(world.dawn).toHaveBeenLastCalledWith(0, 0); expect(world.key).toHaveBeenLastCalledWith(null); expect(world.breathe).toHaveBeenLastCalledWith(null);
    expect([h.pos.x, h.pos.z]).toEqual(WATCH); expect(SUNRISE.lines ?? []).toHaveLength(0); // nobody speaks
  });
  it("a skip from the first frame of either leaves the same place", () => {
    const { h, me, world } = stage(); GETTING_READY.shots![0].start!(h); GETTING_READY.finish!(h); expect(me.root.visible).toBe(false); expect([h.pos.x, h.pos.z]).toEqual(TRAIL_START);
    SUNRISE.shots![0].start!(h); SUNRISE.finish!(h); expect(h.light).toHaveBeenLastCalledWith("golden"); expect(world.lamp).toHaveBeenLastCalledWith(); expect([h.pos.x, h.pos.z]).toEqual(WATCH);
  });
  it("where he stands to watch is a place you can walk to", () => { for (const [x, z] of [EDGE, WATCH]) { const p = new THREE.Vector3(x, campY, z); constrain(p); expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.01); expect(Math.hypot(x - CAMP.x, z - CAMP.z)).toBeLessThan(CAMP.r); } });
  it("he and the mountain share the picture on every screen as the light comes down", () => {
    for (const a of [9 / 19.5, 0.75, 1, 1.33, 1.6, 16 / 9]) for (const u of [0, 0.5, 1]) {
      const { cam, look } = reveal(u, a), c = new THREE.PerspectiveCamera(fitFov(43 - 5 * u, a), a, 0.1, 2000); c.position.set(...cam); c.lookAt(...look); c.updateMatrixWorld();
      const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)), y = groundY(...EDGE);
      expect(f.containsPoint(new THREE.Vector3(EDGE[0], y + 1.6, EDGE[1])), `him, ${a} ${u}`).toBe(true); expect(f.containsPoint(new THREE.Vector3(-75, 145, -800)), `Api, ${a} ${u}`).toBe(true);
    }
  });
});
