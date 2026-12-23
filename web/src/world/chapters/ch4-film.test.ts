import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { cast, FIRST_DAY, litAt, TEAM, WALL, wallShot, WIDE } from "./ch4-film";
import { chapter4 } from "./ch4";
import { FRAME_X, OFFICE, POSTERS, WALL_Z } from "./ch4-scene";
import { fitFov } from "../engine/sequence";
import { IN_WORLD } from "../ui/film/gate";
import type { Character } from "../engine/characters";
import type { Hero, SequenceSpec, V3 } from "./types";

const person = () => ({ root: new THREE.Group(), setMotion() {}, play: vi.fn(), update() {}, gaze: vi.fn() });
const actor = (desks: ReturnType<typeof person>[]) => { // a stand-in for the player: remembers where a scene puts him
  const pos = new THREE.Vector3(), h = { pos, turn: 0, npc: (i: number) => desks[i], head: () => pos.clone().setY(pos.y + 1.6), yaw: () => h.turn, at: (x: number, z: number, yaw = 0) => { pos.set(x, 0, z); h.turn = yaw; }, walk: (x: number, z: number, v: number, dt: number) => { const d = Math.hypot(x - pos.x, z - pos.z), k = Math.min(1, (v * dt) / (d || 1)); pos.x += (x - pos.x) * k; pos.z += (z - pos.z) * k; return d < 0.01; }, follow: () => ({ pos: [pos.x, 2, pos.z + 4] as V3, look: [pos.x, 1.5, pos.z] as V3 }) };
  return new Proxy(h, { get: (t, k) => (k in t ? t[k as keyof typeof t] : () => undefined) }) as unknown as Hero;
};
const at = (p: SequenceSpec["points"] | V3 | ((u: number, h: Hero) => V3), u: number, h: Hero): V3 => typeof p === "function" ? p(u, h) : (Array.isArray(p[0]) ? p[u < 0.5 ? 0 : p.length - 1] : p) as V3;
const stage = () => { const desks = TEAM.map(person), team = TEAM.map(person), room = { door: vi.fn(), lamp: vi.fn(), marks: vi.fn(), setPosters: vi.fn() }; cast.room = room; cast.team = team as unknown as Character[]; return { desks, team, room, h: actor(desks) }; };
const run = (s: SequenceSpec, h: Hero, each?: (shot: number, u: number, cam: V3) => void) => { s.shots!.forEach((x, i) => { x.start?.(h); const n = Math.ceil(x.dur * 30); for (let k = 0; k <= n; k++) { x.play?.(k / n, 1 / 30, h); const cam = at(x.cam as V3, k / n, h); expect([...cam, ...at(x.look as V3, k / n, h)].every(Number.isFinite)).toBe(true); each?.(i, k / n, cam); } }); s.finish?.(h); };
vi.stubGlobal("innerWidth", 1600); vi.stubGlobal("innerHeight", 900);
const inRoom = ([x, y, z]: V3) => Math.abs(x) < OFFICE.w / 2 && Math.abs(z) < OFFICE.d / 2 && y > 0.3 && y < OFFICE.h - 0.4;

describe("Chapter 4's scenes", () => {
  it("the first day: in through the door, everyone looks at him, and he is left where play starts with the door shut", () => {
    const { h, room, desks } = stage(); let most = 0;
    run(FIRST_DAY, h, (i, u, cam) => { if (i < 4) expect(inRoom(cam), `shot ${i} ${cam}`).toBe(true); if (i === 2 && u === 1) most = desks.filter((d) => d.gaze.mock.lastCall?.[0]).length; });
    expect(most).toBe(5); for (const d of desks) expect(d.gaze.mock.lastCall![0]).toBeNull();
    expect([h.pos.x, h.pos.z]).toEqual([chapter4.spawn.x, chapter4.spawn.z]); expect(Math.max(...room.door.mock.calls.map((c) => c[0] as number))).toBe(1); expect(room.door).toHaveBeenLastCalledWith(0);
    expect(room.marks.mock.calls.map((c) => c[0])).toEqual([false, true]); expect(IN_WORLD.has(4)).toBe(true); expect(FIRST_DAY.lines![0].text).toBe("Gairidhara. My first time leading a team. No pressure.");
  });
  it("the wall: the frames light one at a time as he walks, one is left dark until he has stood before it, and all seven stay", () => {
    const { h, room, desks, team } = stage(), seen: number[] = []; let n = 0; room.setPosters.mockImplementation((k: number) => { expect(k - n).toBeLessThanOrEqual(1); expect(k).toBeGreaterThanOrEqual(n); n = k; });
    run(WALL, h, (i, u, cam) => { expect(inRoom(cam), `shot ${i} ${cam}`).toBe(true); if (u === 1) seen[i] = n; if (i === 2 && u < 0.5) expect(n).toBe(6); if (i > 0) expect(desks.every((d) => !d.root.visible) && team.every((c) => c.root.visible)).toBe(true); });
    expect(seen).toEqual([0, 6, 7, 7, 7, 7]); expect(room.lamp).toHaveBeenLastCalledWith(null);
    expect(desks.every((d) => d.root.visible) && team.every((c) => !c.root.visible)).toBe(true); // back at their desks, once each
    expect(WALL.lines![0].text).toBe("Leading isn't knowing everything. It's helping everyone get unstuck.");
  });
  it("a skip from the first frame still fills the wall and puts everyone back", () => {
    const { h, room, desks, team } = stage(), light = vi.fn(); Object.assign(h, { light }); WALL.shots![0].start!(h); WALL.finish!(h); expect(light.mock.calls.at(-1)?.[0]).toBe("dusk");
    expect(room.setPosters).toHaveBeenLastCalledWith(7); expect(desks.every((d) => d.root.visible) && team.every((c) => !c.root.visible)).toBe(true); expect(Math.abs(h.pos.x) < 6 && h.pos.z < chapter4.bounds.maxZ).toBe(true);
  });
  it("each frame lights as he comes level with it", () => { expect(litAt(6)).toBe(0); FRAME_X.slice(0, 6).forEach((x, k) => expect(litAt(x)).toBe(k + 1)); expect(POSTERS).toHaveLength(7); });
  it("the last wide shows the whole wall on a wide screen, and travels past every poster on a narrower one", () => {
    const view = (aspect: number, u: number) => { const { cam, look } = wallShot(u, aspect), c = new THREE.PerspectiveCamera(fitFov(WIDE, aspect), aspect, 0.1, 100); c.position.set(...cam); c.lookAt(...look); c.updateMatrixWorld(); c.updateProjectionMatrix(); const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); return FRAME_X.map((x) => [-0.55, 0.55].every((d) => f.containsPoint(new THREE.Vector3(x + d, 1.72, WALL_Z)))); };
    for (const u of [0, 0.5, 1]) expect(view(16 / 9, u).every(Boolean), `u ${u}`).toBe(true);
    for (const a of [9 / 19.5, 0.75, 1, 1.33, 1.6]) { const seen = new Array(7).fill(false); for (let u = 0; u <= 1; u += 0.02) view(a, u).forEach((v, k) => { if (v) seen[k] = true; }); expect(seen.every(Boolean), `aspect ${a}`).toBe(true); }
  });
});
