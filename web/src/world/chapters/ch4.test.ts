import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import * as THREE from "three";

// the scenery needs a browser (canvas posters, the images); the chapter logic does not
const room = vi.hoisted(() => ({ posters: [] as number[], helped: [] as number[] }));
vi.mock("./ch4-scene", async (orig) => ({
  ...(await orig<typeof import("./ch4-scene")>()),
  buildRoom: () => ({ update() {}, setPosters: (n: number) => room.posters.push(n), helped: (k: number) => room.helped.push(k) }),
}));

import { chapter4, PAN, HOLD, WALL_MOMENT, revealed, holdFor } from "./ch4";
import { OFFICE, POSTERS, FRAME_X, WALL_Z, INTERN_X, INTERN_Z, OFFICE_FURNITURE, DOOR_Z } from "./ch4-scene";
import { followCamera, pullInDistance, pushOut, BODY_R } from "../engine/camera";
import { Objectives } from "../story/objectives";
import type { ChapterApi, SequenceSpec } from "./types";

const it_ = (id: string) => chapter4.interactables.find((i) => i.id === id)!;
const fakeApi = (frames = false) => {
  const log: string[] = [];
  const api = {
    complete: vi.fn((id: string) => { log.push(`complete:${id}`); }),
    moment: vi.fn(async (m: { title: string }) => { log.push(`moment:${m.title}`); }),
    sequence: vi.fn(async (s: SequenceSpec) => { log.push(s === HOLD ? "hold" : "pan"); if (frames) for (const t of [0.1, 0.5, 1]) s.onFrame?.(t); }),
    thought: vi.fn((t: string) => { log.push(`thought:${t}`); }),
    dialogue: vi.fn(async (lines: { text: string }[]) => { log.push(`dialogue:${lines[0].text}`); }),
    setTime: vi.fn(),
    miniGame: vi.fn(async () => true),
  };
  return { api: api as unknown as ChapterApi & typeof api, log };
};
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
const help = async (api: ChapterApi, ids = ["intern1", "intern2", "intern3"]) => { for (const id of ids) { chapter4.onInteract?.(id, api); await flush(); } };
const THOUGHT = "Leading isn't knowing everything. It's helping everyone get unstuck.";

describe("chapter 4", () => {
  beforeEach(async () => { room.posters.length = 0; room.helped.length = 0; await chapter4.build(new THREE.Scene()); });
  afterEach(() => { vi.restoreAllMocks(); });

  it("is ChimpVine (a Danson company) in the morning: three counted intern objectives, then the wall", () => {
    expect(chapter4.id).toBe(4);
    expect(chapter4.time).toBe("morning");
    expect(chapter4.objectives.map((o) => { const { target, icon, ...rest } = o; void target; void icon; return rest; })).toEqual([
      { id: "intern1", text: "Help the interns", group: "interns" },
      { id: "intern2", text: "Help the interns", group: "interns" },
      { id: "intern3", text: "Help the interns", group: "interns" },
      { id: "wall", text: "See what the team shipped" },
    ]);
  });

  it("the objective line counts the interns live, in any order, and shows the wall after 3/3", () => {
    const o = new Objectives(chapter4.objectives);
    expect(o.text()).toBe("Help the interns: 0/3");
    o.complete("intern2"); expect(o.text()).toBe("Help the interns: 1/3");
    o.complete("intern3"); expect(o.text()).toBe("Help the interns: 2/3");
    o.complete("intern1"); expect(o.text()).toBe("See what the team shipped");
  });

  it("has the brief's lines: the three interns, the spawn thought", () => {
    expect(it_("t-spawn").thought).toBe("Gairidhara. My first time leading a team. No pressure.");
    expect(it_("t-spawn").position[2]).toBeCloseTo(chapter4.spawn.z);
    expect(it_("intern1").dialogue).toEqual([
      { who: "Intern", text: "My frog keeps falling through the floor!" },
      { who: "You", text: "Check the collider, and the physics layer. Gravity's not the bug." },
    ]);
    expect(it_("intern2").dialogue).toEqual([
      { who: "Intern", text: "The spelling words come out in the same order every time." },
      { who: "You", text: "Shuffle once at the start. Fisher–Yates. You'll love it." },
    ]);
    expect(it_("intern3").dialogue).toEqual([
      { who: "Intern", text: "It runs fine on my PC but lags on the phone." },
      { who: "You", text: "Profile it first. Then batch those draw calls." },
    ]);
    for (const k of [1, 2, 3]) expect(it_(`intern${k}`).completes).toBe(`intern${k}`);
    expect(it_("wall").completes).toBe("wall");
  });

  it("helping an intern: the dialogue, then the objective, then their ? bubble goes", async () => {
    const { api, log } = fakeApi();
    expect(chapter4.onInteract?.("intern2", api)).toBe(true);
    await flush();
    expect(api.dialogue).toHaveBeenCalledWith(it_("intern2").dialogue);
    expect(log).toEqual(["dialogue:The spelling words come out in the same order every time.", "complete:intern2"]);
    expect(room.helped).toEqual([1]);
  });

  it("an intern can't be asked twice: a second E while (or after) they're being helped does nothing (M2)", async () => {
    const { api } = fakeApi();
    chapter4.onInteract?.("intern1", api);
    expect(chapter4.onInteract?.("intern1", api)).toBe(true);
    await flush();
    chapter4.onInteract?.("intern1", api); await flush();
    expect(api.dialogue).toHaveBeenCalledTimes(1);
    expect(api.complete).toHaveBeenCalledTimes(1);
  });

  it("the wall waits for all three interns", async () => {
    const { api, log } = fakeApi();
    await help(api, ["intern1", "intern3"]);
    log.length = 0;
    expect(chapter4.onInteract?.("wall", api)).toBe(true);
    await flush();
    expect(log).toHaveLength(1);
    expect(log[0]).toMatch(/^dialogue:/);
    expect(api.sequence).not.toHaveBeenCalled();
  });

  it("the wall after 3/3: the pan fills the frames, then the thought over a held shot, the moment, complete; no gaps", async () => {
    const { api, log } = fakeApi(true);
    await help(api, ["intern3", "intern1", "intern2"]);
    log.length = 0;
    expect(chapter4.onInteract?.("wall", api)).toBe(true);
    chapter4.onInteract?.("wall", api); // pressing E again does nothing
    await flush(); // no timers: the player never gets control between the pan and the card
    expect(log).toEqual(["pan", `thought:${THOUGHT}`, "hold", "moment:Seven games, one team", "complete:wall"]);
    expect(api.moment).toHaveBeenCalledWith({
      title: "Seven games, one team",
      sub: "Arithmetica · Wack-a-Rat · Spell-Splatter · Frog Jump · Vidhya's Adventure · Rhythm Game · Multi-Brawl",
      kind: "wall",
    });
    expect(api.moment).toHaveBeenCalledWith(WALL_MOMENT);
    expect(room.posters.at(-1)).toBe(7); // all filled, and they stay
    for (let i = 1; i < room.posters.length; i++) expect(room.posters[i]).toBeGreaterThanOrEqual(room.posters[i - 1]);
  });

  it("the pan is ~8 s along the poster wall, filling the frames one by one as it passes", () => {
    expect(PAN.duration).toBeGreaterThanOrEqual(7.5);
    expect(PAN.duration).toBeLessThanOrEqual(10);
    expect(revealed(0)).toBe(0);
    expect(revealed(1)).toBe(7);
    let last = 0;
    for (let t = 0; t <= 1.0001; t += 0.01) { const n = revealed(t); expect(n - last).toBeLessThanOrEqual(1); expect(n).toBeGreaterThanOrEqual(last); last = n; }
    // each frame fills as the camera comes up to it
    for (let k = 0; k < 7; k++) {
      const t = (() => { for (let s = 0; s <= 1; s += 0.001) if (revealed(s) > k) return s; return 2; })();
      const camX = new THREE.CatmullRomCurve3(PAN.points.map((p) => new THREE.Vector3(...p))).getPoint(t).x;
      expect(Math.abs(camX - FRAME_X[k]), `frame ${k}`).toBeLessThan(1.2);
    }
    expect(PAN.look.slice(0, 7).every((l) => Math.abs(l[2] - WALL_Z) < 0.01)).toBe(true); // looking at the wall
    const end = PAN.points[PAN.points.length - 1];
    expect(HOLD.points.every((p) => p.every((v, i) => v === end[i]))).toBe(true);
    expect(HOLD.duration).toBeGreaterThanOrEqual(3);
    expect(PAN.hidePlayer && HOLD.hidePlayer).toBe(true); // the avatar never stands between the camera and the posters (V8)
  });

  it("the wall reads left to right in the moment's order (M1): looking at it (+z), screen-left is +x", () => {
    for (let k = 1; k < 7; k++) expect(FRAME_X[k]).toBeLessThan(FRAME_X[k - 1]);
    expect(PAN.points[0][0]).toBeGreaterThan(PAN.points[6][0]); // the pan runs the same way
  });

  it("the player can't stand close enough to the windows for the camera to slip past the glass (M3)", () => {
    expect(chapter4.bounds.minZ).toBeGreaterThanOrEqual(OFFICE.z - OFFICE.d / 2 + 0.85);
  });

  it("Esc during the pan still fills every frame and goes straight on to the thought and the card", async () => {
    const { api, log } = fakeApi();
    api.sequence.mockImplementation(async (s: SequenceSpec) => { log.push(s === HOLD ? "hold" : "pan"); s.onFrame?.(1); });
    await help(api);
    log.length = 0;
    chapter4.onInteract?.("wall", api);
    await flush();
    expect(room.posters.at(-1)).toBe(7);
    expect(log).toEqual(["pan", `thought:${THOUGHT}`, "hold", "moment:Seven games, one team", "complete:wall"]);
  });

  it("seven posters in the brief's order, two from the game images, five drawn", () => {
    expect(POSTERS.map((p) => p.title)).toEqual(["Arithmetica", "Wack-a-Rat", "Spell-Splatter", "Frog Jump", "Vidhya's Adventure", "Rhythm Game", "Multi-Brawl"]);
    expect(POSTERS.find((p) => p.title === "Spell-Splatter")!.img).toBe("img/spell-splatter.jpg");
    expect(POSTERS.find((p) => p.title === "Frog Jump")!.img).toBe("img/frog-jump.jpg");
    expect(POSTERS.filter((p) => !p.img)).toHaveLength(5);
    expect(FRAME_X).toHaveLength(7);
    expect(Math.abs(FRAME_X[6] - FRAME_X[0])).toBeGreaterThan(OFFICE.w * 0.6); // one long wall
  });

  it("a callback from an earlier visit never touches the new play-through", async () => {
    const { api } = fakeApi();
    let finish!: () => void;
    api.dialogue.mockImplementationOnce(() => new Promise<void>((r) => { finish = r; }));
    chapter4.onInteract?.("intern1", api);
    await chapter4.build(new THREE.Scene());
    finish(); await flush();
    expect(api.complete).not.toHaveBeenCalled();
    expect(room.helped).toEqual([]);
    await help(api, ["intern2", "intern3"]);
    chapter4.onInteract?.("wall", api); await flush();
    expect(api.sequence).not.toHaveBeenCalled(); // the stale intern1 did not count
    await help(api, ["intern1"]);
    let pan!: () => void;
    api.sequence.mockImplementationOnce(() => new Promise<void>((r) => { pan = r; }));
    api.complete.mockClear();
    chapter4.onInteract?.("wall", api); await flush();
    await chapter4.build(new THREE.Scene());
    pan(); await flush();
    expect(api.moment).not.toHaveBeenCalled();
    expect(api.complete).not.toHaveBeenCalled();
  });

  it("casts three young interns at desks (sitting clips) and 1–2 young teammates; no older people, no tints", () => {
    const url = (n: string) => `journey/npcs/${n}.glb`, clip = (n: string) => `journey/clips/${n}.glb`;
    const by = (n: string) => chapter4.npcs.find((s) => s.url === url(n))!;
    expect(chapter4.npcs.every((n) => !n.tint)).toBe(true);
    expect(chapter4.npcs.map((n) => n.url)).not.toContain(url("male-32"));
    expect(chapter4.npcs.map((n) => n.url)).not.toContain(url("female-31"));
    ["male-05", "female-09", "male-15"].forEach((n, k) => {
      const s = by(n);
      expect([clip("sitting-writing"), clip("sitting-idle")]).toContain(s.clip);
      expect(s.position[0]).toBeCloseTo(INTERN_X[k]);
      expect(s.position[2]).toBeCloseTo(INTERN_Z);
      const spot = it_(`intern${k + 1}`).position;
      expect(Math.hypot(spot[0] - s.position[0], spot[2] - s.position[2])).toBeLessThan(1.6);
    });
    const mates = chapter4.npcs.length - 3;
    expect(mates).toBeGreaterThanOrEqual(1);
    expect(mates).toBeLessThanOrEqual(2);
  });

  it("the furniture is solid", () => {
    for (const b of OFFICE_FURNITURE) {
      const c = b.getCenter(new THREE.Vector3()), p = new THREE.Vector3(c.x, chapter4.spawn.y, c.z);
      pushOut(p, chapter4.colliders!, BODY_R);
      expect(Math.hypot(p.x - c.x, p.z - c.z), `furniture at ${c.x},${c.z}`).toBeGreaterThan(0.3);
    }
    for (const x of INTERN_X) { // each intern's desk and chair
      const p = new THREE.Vector3(x, chapter4.spawn.y, INTERN_Z - 0.4);
      pushOut(p, chapter4.colliders!, BODY_R);
      expect(Math.hypot(p.x - x, p.z - INTERN_Z + 0.4)).toBeGreaterThan(0.3);
    }
  });

  it("from the spawn you can walk to every interact spot", () => {
    const cols = chapter4.colliders!, b = chapter4.bounds, S = 0.15;
    const free = (x: number, z: number) => {
      if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return false;
      const p = new THREE.Vector3(x, chapter4.spawn.y, z); pushOut(p, cols, BODY_R);
      return Math.hypot(p.x - x, p.z - z) < 1e-6;
    };
    const x0 = chapter4.spawn.x, z0 = chapter4.spawn.z, key = (i: number, j: number) => `${i},${j}`;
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
    for (const it of chapter4.interactables.filter((i) => !i.auto)) {
      const r = (it.radius ?? 2.2) - 0.2;
      expect(cells.some(([x, z]) => Math.hypot(x - it.position[0], z - it.position[2]) < r), `reach ${it.id}`).toBe(true);
    }
  });

  it("the door is shut: the player stays in the room", () => {
    const b = chapter4.bounds, ix1 = OFFICE.x + OFFICE.w / 2;
    const p = new THREE.Vector3(ix1 + 0.5, chapter4.spawn.y, DOOR_Z);
    p.x = THREE.MathUtils.clamp(p.x, b.minX, b.maxX);
    pushOut(p, chapter4.colliders!, BODY_R);
    expect(p.x).toBeLessThan(ix1 - BODY_R + 1e-6);
    const ray = new THREE.Ray(new THREE.Vector3(ix1 - 1, 1.6, DOOR_Z), new THREE.Vector3(1, 0, 0)), hp = new THREE.Vector3();
    expect(Math.min(...chapter4.colliders!.flatMap((c) => (ray.intersectBox(c, hp) ? [hp.x] : [])))).toBeLessThanOrEqual(ix1 + 1e-6);
  });

  it("inside the room the follow camera never ends up outside the walls (Review Focus 5)", () => {
    const cols = chapter4.colliders!, ray = new THREE.Ray(), hp = new THREE.Vector3(), t = OFFICE.t ?? 0.3;
    const minX = OFFICE.x - OFFICE.w / 2 - t, maxX = OFFICE.x + OFFICE.w / 2 + t, minZ = OFFICE.z - OFFICE.d / 2 - t, maxZ = OFFICE.z + OFFICE.d / 2 + t;
    const e = maxX - t - BODY_R, w = minX + t + BODY_R, n = minZ + t + BODY_R, s = maxZ - t - BODY_R;
    for (const [px, pz] of [[chapter4.spawn.x, chapter4.spawn.z], [e, n], [w, s], [0, 3.6], [e, s], [w, n + 1]]) for (let k = 0; k < 16; k++) for (const pitch of [0.16, 0.7]) {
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

  it("has its own clear morning (and golden hour) that don't wash out", () => {
    expect(chapter4.sky?.morning?.dens).toBeLessThan(0.0019);
    expect(chapter4.sky?.morning?.hemi).toBeLessThan(0.75);
    expect(chapter4.sky?.golden?.hemi).toBeLessThan(0.6);
  });
});

describe("the closing hold frames the finished wall (all 7 posters)", () => {
  const inView = (aspect: number, spec: SequenceSpec, t01: number) => {
    const pos = new THREE.CatmullRomCurve3(spec.points.map((p) => new THREE.Vector3(...p))).getPoint(t01);
    const look = new THREE.CatmullRomCurve3(spec.look.map((p) => new THREE.Vector3(...p))).getPoint(t01);
    const cam = new THREE.PerspectiveCamera(58, aspect, 0.1, 1200); cam.position.copy(pos); cam.lookAt(look); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    return FRAME_X.map((x) => [-0.55, 0.55].every((dx) => fr.containsPoint(new THREE.Vector3(x + dx, 1.72, WALL_Z))));
  };
  it("on a wide screen every poster is in frame for the whole hold, looking at the wall (+z)", () => {
    const h = holdFor(16 / 9);
    expect(h.hidePlayer).toBe(true);
    expect(h.duration).toBeGreaterThanOrEqual(3);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) expect(inView(16 / 9, h, t).every(Boolean), `t ${t}`).toBe(true);
    expect(h.look[0][2]).toBeGreaterThan(h.points[0][2]); // facing the poster wall, not the windows
  });
  it("on a portrait phone, and on 16:10, 4:3 and square screens, the hold travels along the wall so every poster comes into frame", () => {
    for (const aspect of [9 / 19.5, 1.6, 1.33, 1.0]) {
      const h = holdFor(aspect), seen = new Array(7).fill(false);
      for (let t = 0; t <= 1.0001; t += 0.02) inView(aspect, h, t).forEach((v, k) => { if (v) seen[k] = true; });
      expect(seen.every(Boolean), `aspect ${aspect}`).toBe(true);
    }
    expect(holdFor(1.6)).not.toBe(holdFor(16 / 9)); // the held wide shot only where it fits
    expect(holdFor(1.7)).toBe(holdFor(16 / 9));
  });
});
