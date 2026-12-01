import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import * as THREE from "three";

// the scenery needs a browser (canvas signs, the billboard image); the chapter logic does not
const lamps = vi.fn();
vi.mock("./ch3-scene", async (orig) => ({ ...(await orig<typeof import("./ch3-scene")>()), buildStudio: () => ({ update() {}, setLamps: lamps }) }));
vi.mock("../engine/characters", () => ({ loadNpc: vi.fn(() => Promise.reject(new Error("404"))) }));

import { chapter3, OUTSIDE, SHIPPED, HOLD } from "./ch3";
import { OFFICE, DESK_X, ROW_A, ROW_B, HERO_X, DOOR_Z, BILLBOARD, BILLBOARD_IMG, OFFICE_FURNITURE } from "./ch3-scene";
import { followCamera, pullInDistance, pushOut, BODY_R } from "../engine/camera";
import { Objectives } from "../story/objectives";
import { loadNpc, type Character } from "../engine/characters";
import type { ChapterApi, SequenceSpec } from "./types";

const it_ = (id: string) => chapter3.interactables.find((i) => i.id === id)!;
const STATIONS = { whiteboard: "design", unity: "build", phones: "test", rack: "deploy" } as const;
const fakeApi = (frames = false) => {
  const log: string[] = [];
  const api = {
    complete: vi.fn((id: string) => { log.push(`complete:${id}`); }),
    moment: vi.fn(async (m: { title: string }) => { log.push(`moment:${m.title}`); }),
    sequence: vi.fn(async (s: SequenceSpec) => { log.push("sequence"); if (frames) for (const t of [0.2, 0.5, 0.8, 1]) s.onFrame?.(t); }),
    thought: vi.fn((t: string) => { log.push(`thought:${t}`); }),
    dialogue: vi.fn(async (lines: { text: string }[]) => { log.push(`dialogue:${lines[0].text}`); }),
    setTime: vi.fn((t: string) => { log.push(`time:${t}`); }),
    miniGame: vi.fn(async () => true),
  };
  return { api: api as unknown as ChapterApi & typeof api, log };
};
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
const doStations = async (api: ChapterApi, ids = Object.keys(STATIONS)) => { for (const id of ids) { chapter3.onInteract?.(id, api); await flush(); } };

describe("chapter 3", () => {
  beforeEach(async () => { vi.spyOn(console, "warn").mockImplementation(() => {}); vi.useFakeTimers(); lamps.mockClear(); await chapter3.build(new THREE.Scene()); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it("is Neo Digital at golden hour with the five objectives, Step outside last", () => {
    expect(chapter3.id).toBe(3);
    expect(chapter3.time).toBe("golden");
    expect(chapter3.objectives.map((o) => { const { target, icon, ...rest } = o; void target; void icon; return rest; })).toEqual([
      { id: "design", text: "Sketch the levels" },
      { id: "build", text: "Build it in Unity" },
      { id: "test", text: "Test on the phones" },
      { id: "deploy", text: "Ship it" },
      { id: "outside", text: "Step outside" },
    ]);
  });

  it("only shows Step outside once the four stations are done, in any order", () => {
    const o = new Objectives(chapter3.objectives);
    for (const id of ["deploy", "test", "design"]) { o.complete(id); expect(o.active()?.id).not.toBe("outside"); }
    expect(o.active()?.id).toBe("build");
    o.complete("build");
    expect(o.active()?.id).toBe("outside");
  });

  it("has the four stations, the lead, the door and the spawn thought, with the brief's lines", () => {
    expect(chapter3.interactables.filter((i) => !i.auto).map((i) => i.id).sort()).toEqual(["door", "lead", "phones", "play-football", "rack", "unity", "whiteboard"]);
    for (const [id, obj] of Object.entries(STATIONS)) expect(it_(id).completes).toBe(obj);
    expect(it_("t-spawn").thought).toBe("Maitidevi. My first real desk at a real studio.");
    expect(it_("lead").dialogue).toEqual([{ who: "Lead", text: "Welcome to Neo Digital. Your desk's by the window. Coffee's wherever you find it." }]);
    expect(it_("whiteboard").dialogue).toEqual([{ who: "You", text: "Levels on paper first. Always." }]);
    expect(it_("unity").dialogue).toEqual([{ who: "You", text: "Unity open, chiya on the left. Let's build." }]);
    expect(it_("phones").dialogue).toEqual([{ who: "You", text: "Found a bug. Then three more. Classic." }, { who: "You", text: "Fixed. Probably." }]);
    expect(it_("rack").dialogue).toEqual([{ who: "You", text: "Uploading to the Play Store… and… live!" }]);
    expect(it_("door").completes).toBe("outside");
    expect(it_("t-spawn").position[2]).toBeCloseTo(chapter3.spawn.z);
  });

  it("each station says its lines and then completes its objective", async () => {
    const { api, log } = fakeApi();
    expect(chapter3.onInteract?.("phones", api)).toBe(true);
    await flush();
    expect(api.dialogue).toHaveBeenCalledWith(it_("phones").dialogue);
    expect(log).toEqual(["dialogue:Found a bug. Then three more. Classic.", "complete:test"]);
  });

  it("leaves the lead to the default dialogue", () => {
    expect(chapter3.onInteract?.("lead", fakeApi().api)).toBeFalsy();
  });

  it("the door stays shut until all four stations are done", async () => {
    const { api, log } = fakeApi();
    expect(chapter3.onInteract?.("door", api)).toBe(true);
    await flush();
    expect(log).toEqual(["dialogue:Not yet, there's a game to ship first."]);
    await doStations(api, ["whiteboard", "unity", "phones"]);
    log.length = 0;
    chapter3.onInteract?.("door", api); await flush();
    expect(log).toEqual(["dialogue:Not yet, there's a game to ship first."]);
    expect(api.sequence).not.toHaveBeenCalled();
    expect(api.setTime).not.toHaveBeenCalled();
  });

  it("door after the four: dusk, the rise to the billboard, the thought, Shipped, then the chapter completes", async () => {
    const { api, log } = fakeApi();
    await doStations(api, ["rack", "phones", "unity", "whiteboard"]); // any order
    log.length = 0;
    expect(chapter3.onInteract?.("door", api)).toBe(true);
    await flush();
    expect(api.setTime).toHaveBeenCalledWith("dusk");
    expect(api.sequence).toHaveBeenCalledWith(OUTSIDE);
    chapter3.onInteract?.("door", api); // pressing E again mid-way does not restart it
    await flush(); // no timers: nothing waits with the player in control
    expect(log).toEqual([
      "time:dusk",
      "sequence",
      "thought:Super World Saga. My game, lit up over Maitidevi.",
      "sequence", // the still on the billboard while the thought is read
      "moment:Shipped",
      "complete:outside",
    ]);
    expect(api.sequence).toHaveBeenLastCalledWith(HOLD);
    expect(api.moment).toHaveBeenCalledWith({ title: "Shipped", sub: "Super World Saga · 2 Player Football · Nimble Noggins · Ludo Super", image: "img/super-world-saga.jpg", kind: "billboard" });
  });

  it("the thought plays over the billboard during the rise, once", async () => {
    const { api, log } = fakeApi(true);
    await doStations(api);
    log.length = 0;
    chapter3.onInteract?.("door", api);
    await vi.advanceTimersByTimeAsync(5000);
    expect(log).toEqual(["time:dusk", "sequence", "thought:Super World Saga. My game, lit up over Maitidevi.", "moment:Shipped", "complete:outside"]);
    expect(api.thought).toHaveBeenCalledTimes(1);
  });

  it("Esc during the rise (R1): the thought and Shipped follow at once, in a held shot on the billboard, never handing back control", async () => {
    const { api, log } = fakeApi();
    api.sequence.mockImplementation(async (s: SequenceSpec) => { log.push("sequence"); s.onFrame?.(1); }); // skipped straight away
    await doStations(api);
    log.length = 0;
    chapter3.onInteract?.("door", api);
    await flush(); // no timers advanced
    expect(log).toEqual(["time:dusk", "sequence", "thought:Super World Saga. My game, lit up over Maitidevi.", "sequence", "moment:Shipped", "complete:outside"]);
    const end = OUTSIDE.points[OUTSIDE.points.length - 1], look = OUTSIDE.look[OUTSIDE.look.length - 1];
    expect(HOLD.points.every((p) => p.every((v, i) => v === end[i]))).toBe(true); // the camera stays on the billboard
    expect(HOLD.look.every((p) => p.every((v, i) => v === look[i]))).toBe(true);
    expect(HOLD.duration).toBeGreaterThanOrEqual(2.5);
  });

  it("a station or the finale from an earlier visit never touches the new play-through (R2)", async () => {
    const { api } = fakeApi();
    let finish!: () => void;
    api.dialogue.mockImplementationOnce(() => new Promise<void>((r) => { finish = r; }));
    chapter3.onInteract?.("whiteboard", api); // its dialogue is still open...
    await chapter3.build(new THREE.Scene()); // ...when the player leaves and comes back
    finish(); await flush();
    expect(api.complete).not.toHaveBeenCalled();
    await doStations(api, ["unity", "phones", "rack"]);
    chapter3.onInteract?.("door", api); await flush();
    expect(api.sequence).not.toHaveBeenCalled(); // the stale whiteboard did not count
    // and a finale still running from the old visit stops at the next step
    await doStations(api, ["whiteboard"]);
    let rise!: () => void;
    api.sequence.mockImplementationOnce(() => new Promise<void>((r) => { rise = r; }));
    api.complete.mockClear();
    chapter3.onInteract?.("door", api); await flush();
    await chapter3.build(new THREE.Scene());
    rise(); await flush();
    expect(api.moment).not.toHaveBeenCalled();
    expect(api.complete).not.toHaveBeenCalled();
  });

  it("a new play-through starts with the door shut again", async () => {
    const { api } = fakeApi();
    await doStations(api);
    await chapter3.build(new THREE.Scene());
    chapter3.onInteract?.("door", api); await flush();
    expect(api.sequence).not.toHaveBeenCalled();
  });

  it("the outside rise is about 8 s, from the office door up to the billboard", () => {
    expect(OUTSIDE.duration).toBeGreaterThanOrEqual(7);
    expect(OUTSIDE.duration).toBeLessThanOrEqual(9);
    const [x0, y0, z0] = OUTSIDE.points[0], [x1, y1] = OUTSIDE.points[OUTSIDE.points.length - 1];
    expect(Math.abs(x0 - (OFFICE.x + OFFICE.w / 2))).toBeLessThan(1.5); // just outside the street-side door
    expect(Math.abs(z0 - DOOR_Z)).toBeLessThan(1);
    expect(y0).toBeLessThan(2);
    expect(y1).toBeGreaterThan(8); // risen
    const end = OUTSIDE.look[OUTSIDE.look.length - 1];
    expect(Math.hypot(end[0] - BILLBOARD.x, end[1] - BILLBOARD.y, end[2] - BILLBOARD.z)).toBeLessThan(1.5);
    expect(x1).toBeLessThan(BILLBOARD.x);
  });

  it("the billboard and the Shipped card show Super World Saga", () => {
    expect(BILLBOARD_IMG).toBe("img/super-world-saga.jpg");
    expect(SHIPPED.image).toBe(BILLBOARD_IMG);
  });

  it("the billboard glows at dusk: setLamps reaches the scene", () => {
    chapter3.setLamps?.(1);
    expect(lamps).toHaveBeenLastCalledWith(1);
  });

  it("casts the lead (male-32), two co-workers at desks and one on the phone; no tints", () => {
    const url = (n: string) => `journey/npcs/${n}.glb`, clip = (n: string) => `journey/clips/${n}.glb`;
    const by = (n: string) => chapter3.npcs.find((s) => s.url === url(n))!;
    expect(chapter3.npcs.every((n) => !n.tint)).toBe(true);
    const lead = by("male-32"), [lx, , lz] = it_("lead").position;
    expect(Math.hypot(lead.position[0] - lx, lead.position[2] - lz)).toBeLessThan(0.5);
    expect(by("male-06").clip).toBe(clip("sitting-writing"));
    expect([clip("sitting-idle"), clip("sitting-talking")]).toContain(by("female-08").clip);
    expect(by("female-09").clip).toBe(clip("idle-talkingphone"));
    for (const n of ["male-06", "female-08"]) { // each sits on a chair at a desk
      const [x, , z] = by(n).position;
      expect(DESK_X.some((dx) => Math.abs(dx - x) < 0.01)).toBe(true);
      expect([ROW_A + 0.75, ROW_B + 0.75].some((cz) => Math.abs(cz - z) < 0.01)).toBe(true);
    }
    expect(chapter3.npcs.length).toBeLessThanOrEqual(6);
  });

  it("the desks, rack, tables and plants are solid", () => {
    for (const b of OFFICE_FURNITURE) {
      const c = b.getCenter(new THREE.Vector3()), p = new THREE.Vector3(c.x, 0.025, c.z);
      pushOut(p, chapter3.colliders!, BODY_R);
      expect(Math.hypot(p.x - c.x, p.z - c.z), `furniture at ${c.x},${c.z}`).toBeGreaterThan(0.3);
    }
    for (const x of DESK_X) for (const row of [ROW_A, ROW_B]) { // every desk and chair
      const p = new THREE.Vector3(x, 0.025, row + 0.4);
      pushOut(p, chapter3.colliders!, BODY_R);
      expect(Math.hypot(p.x - x, p.z - row - 0.4)).toBeGreaterThan(0.3);
    }
    expect(OFFICE_FURNITURE.length).toBeLessThanOrEqual(10);
  });

  it("from the spawn you can walk to every interact spot (free aisles, nothing walled off)", () => {
    const cols = chapter3.colliders!, b = chapter3.bounds, S = 0.15;
    const free = (x: number, z: number) => {
      if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return false;
      const p = new THREE.Vector3(x, chapter3.spawn.y, z); pushOut(p, cols, BODY_R);
      return Math.hypot(p.x - x, p.z - z) < 1e-6;
    };
    const key = (i: number, j: number) => `${i},${j}`, x0 = chapter3.spawn.x, z0 = chapter3.spawn.z;
    expect(free(x0, z0)).toBe(true);
    const seen = new Set([key(0, 0)]), q: [number, number][] = [[0, 0]];
    while (q.length) {
      const [i, j] = q.shift()!;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = key(i + di, j + dj);
        if (seen.has(k) || !free(x0 + (i + di) * S, z0 + (j + dj) * S)) continue;
        seen.add(k); q.push([i + di, j + dj]);
      }
    }
    const cells = [...seen].map((k) => k.split(",").map(Number)).map(([i, j]) => [x0 + i * S, z0 + j * S]);
    for (const it of chapter3.interactables.filter((i) => !i.auto)) {
      const r = (it.radius ?? 2.2) - 0.2;
      expect(cells.some(([x, z]) => Math.hypot(x - it.position[0], z - it.position[2]) < r), `reach ${it.id}`).toBe(true);
    }
    // the aisle between the desk rows is open the whole way along
    for (const x of DESK_X) expect(free(x, (ROW_A + ROW_B) / 2 + 0.3), `aisle at ${x}`).toBe(true);
    // and the hero desk (the Unity screen) is right by its spot
    const u = it_("unity").position;
    expect(Math.abs(u[0] - HERO_X)).toBeLessThan(0.5);
  });

  it("the player stays in the office: the street door is closed glass until the rise", () => {
    const b = chapter3.bounds, ix1 = OFFICE.x + OFFICE.w / 2;
    for (const dz of [-0.8, 0, 0.8]) { // walk into the doorway, as the game moves the body: clamp to the bounds, then out of the walls
      const p = new THREE.Vector3(ix1 + 0.5, chapter3.spawn.y, DOOR_Z + dz);
      p.x = THREE.MathUtils.clamp(p.x, b.minX, b.maxX); p.z = THREE.MathUtils.clamp(p.z, b.minZ, b.maxZ);
      pushOut(p, chapter3.colliders!, BODY_R);
      expect(p.x).toBeLessThan(ix1 - BODY_R + 1e-6);
    }
    // and the glass door fills the gap for the camera: a ray out through the doorway is stopped at the wall line
    const ray = new THREE.Ray(new THREE.Vector3(ix1 - 1, 1.6, DOOR_Z), new THREE.Vector3(1, 0, 0)), hp = new THREE.Vector3();
    const hits = chapter3.colliders!.flatMap((c) => (ray.intersectBox(c, hp) ? [hp.x] : []));
    expect(Math.min(...hits)).toBeLessThanOrEqual(ix1 + 1e-6);
  });

  it("inside the office the follow camera never ends up outside the walls (Review Focus 5)", () => {
    const cols = chapter3.colliders!, ray = new THREE.Ray(), hp = new THREE.Vector3(), t = OFFICE.t ?? 0.3;
    const minX = OFFICE.x - OFFICE.w / 2 - t, maxX = OFFICE.x + OFFICE.w / 2 + t, minZ = OFFICE.z - OFFICE.d / 2 - t, maxZ = OFFICE.z + OFFICE.d / 2 + t;
    const e = OFFICE.x + OFFICE.w / 2 - BODY_R, w = OFFICE.x - OFFICE.w / 2 + BODY_R, n = OFFICE.z - OFFICE.d / 2 + BODY_R, s = OFFICE.z + OFFICE.d / 2 - BODY_R;
    const spots = [[chapter3.spawn.x, chapter3.spawn.z], [e, DOOR_Z], [e, n], [w, s], [OFFICE.x, OFFICE.z], [e, s]];
    for (const [px, pz] of spots) for (let k = 0; k < 16; k++) for (const pitch of [0.16, 0.7]) {
      const p = new THREE.Vector3(px, 0.02, pz), yaw = (k / 16) * Math.PI * 2;
      const { pos } = followCamera(p, yaw, pitch, 4.4);
      const head = new THREE.Vector3(p.x, p.y + 1.6, p.z), dir = pos.clone().sub(head), len = dir.length();
      ray.set(head, dir.divideScalar(len));
      let best: number | null = null;
      for (const b of cols) if (ray.intersectBox(b, hp)) { const d = hp.distanceTo(head); if (best === null || d < best) best = d; }
      const cam = head.clone().addScaledVector(dir, pullInDistance(best, len));
      expect(cam.x > minX && cam.x < maxX && cam.z > minZ && cam.z < maxZ && cam.y < OFFICE.h + t, `spot ${px},${pz} yaw ${k}/16 pitch ${pitch}`).toBe(true);
    }
  });

  it("two passers-by walk the street during the rise only; a stale load never joins a new visit (Review Focus 1)", async () => {
    const pending: ((c: Character) => void)[] = [];
    for (let i = 0; i < 4; i++) vi.mocked(loadNpc).mockImplementationOnce(() => new Promise((res) => { pending.push(res); }));
    const mk = (): Character => ({ root: new THREE.Group(), update: vi.fn(), play: vi.fn(), setMotion: vi.fn() });
    const s1 = new THREE.Scene(), s2 = new THREE.Scene();
    const b1 = chapter3.build(s1), b2 = chapter3.build(s2);
    const old = [mk(), mk()], neu = [mk(), mk()];
    pending[2](neu[0]); pending[3](neu[1]); pending[0](old[0]); pending[1](old[1]);
    await b1; await b2;
    chapter3.update!(0, 0.1);
    for (const c of old) expect(c.update).not.toHaveBeenCalled();
    for (const c of neu) expect(c.update).toHaveBeenCalled();
    const inScene = (s: THREE.Scene, c: Character) => { let f = false; s.traverse((o) => { if (o === c.root) f = true; }); return f; };
    expect(old.some((c) => inScene(s1, c) || inScene(s2, c))).toBe(false);
    expect(neu.every((c) => inScene(s2, c))).toBe(true);
    expect(neu.every((c) => !c.root.visible)).toBe(true);
    const z0 = neu.map((c) => (OUTSIDE.onFrame!(0.1), c.root.position.z));
    OUTSIDE.onFrame!(0.6);
    expect(neu.every((c) => c.root.visible)).toBe(true);
    expect(neu.some((c, k) => Math.abs(c.root.position.z - z0[k]) > 1)).toBe(true); // they walk
    for (const c of neu) expect(c.root.position.x).toBeGreaterThan(OFFICE.x + OFFICE.w / 2); // out on the street
    OUTSIDE.onFrame!(1);
    expect(neu.every((c) => !c.root.visible)).toBe(true);
  });

  it("has its own golden hour and dusk that don't wash out", () => {
    expect(chapter3.sky?.golden?.hemi).toBeLessThan(0.6);
    expect(chapter3.sky?.golden?.dens).toBeLessThan(0.0022);
    expect(chapter3.sky?.dusk?.exp).toBeLessThan(1.25);
  });
});
