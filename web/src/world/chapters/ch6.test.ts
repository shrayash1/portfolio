import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import * as THREE from "three";

// the scenery needs a browser (canvas screen and signs); the chapter logic does not
const room = vi.hoisted(() => ({ sat: [] as number[], collected: [] as number[], glow: [] as number[] }));
vi.mock("./ch6-scene", async (orig) => ({
  ...(await orig<typeof import("./ch6-scene")>()),
  buildStudio: () => ({ update() {}, grey: () => {}, setSaturation: (s: number) => room.sat.push(s), collect: (k: number) => room.collected.push(k), setGlow: (g: number) => room.glow.push(g) }),
}));
vi.mock("../engine/characters", () => ({ loadNpc: vi.fn(() => Promise.reject(new Error("404"))) }));

import { chapter6, YETI, INTRO, LAUNCH, LAUNCH_MOMENT, sat } from "./ch6";
import { OFFICE, SHAPES, SAT0, SCREEN, YETI_START, YETI_END, OFFICE_FURNITURE, DOOR_BOX } from "./ch6-scene";
import { loadNpc, type Character } from "../engine/characters";
import { followCamera, pullInDistance, pushOut, BODY_R } from "../engine/camera";
import { Objectives } from "../story/objectives";
import { CHAPTERS } from "../story/chapters";
import { nextChapter } from "../story/progress";
import type { ChapterApi, SequenceSpec } from "./types";

const it_ = (id: string) => chapter6.interactables.find((i) => i.id === id)!;
const fakeApi = (frames = false) => {
  const log: string[] = [];
  const api = {
    complete: vi.fn((id: string) => { log.push(`complete:${id}`); }),
    moment: vi.fn(async (m: { title: string }) => { log.push(`moment:${m.title}`); }),
    sequence: vi.fn(async (s: SequenceSpec) => { log.push(s === INTRO ? "intro" : s === LAUNCH ? "launch" : "seq"); if (frames) for (const t of [0.1, 0.5, 1]) s.onFrame?.(t); }),
    thought: vi.fn((t: string) => { log.push(`thought:${t}`); }),
    dialogue: vi.fn(async (lines: { who: string; text: string }[]) => { log.push(`dialogue:${lines.map((l) => l.text).join(" | ")}`); }),
    setTime: vi.fn(),
    miniGame: vi.fn(async () => true),
  };
  return { api: api as unknown as ChapterApi & typeof api, log };
};
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
const YETI_LINES = "Namaste! My village lost all its colours. | Can you find my three shapes? They're hiding in your office. | A yeti. In the office. Sure, why not.";
const meet = async (api: ChapterApi) => { chapter6.onInteract?.("yeti-intro", api); await flush(); };
const shapes = async (api: ChapterApi, ids = ["circle", "triangle", "square"]) => { for (const id of ids) { chapter6.onInteract?.(id, api); await flush(); } };

describe("chapter 6 (DarkMatter)", () => {
  beforeEach(async () => { vi.spyOn(console, "warn").mockImplementation(() => {}); vi.useFakeTimers(); room.sat.length = 0; room.collected.length = 0; room.glow.length = 0; await chapter6.build(new THREE.Scene()); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it("is DarkMatter at golden hour, in the `me` era; the objectives are yeti → shapes 0/3 → launch", () => {
    expect(chapter6.id).toBe(6);
    expect(chapter6.time).toBe("golden");
    expect(CHAPTERS[chapter6.id - 1].era).toBe("me"); // Game.start loads the avatar from this (game.test: "loads the avatar for the chapter's era")
    expect(chapter6.objectives.map((o) => { const { target, icon, ...rest } = o; void target; void icon; return rest; })).toEqual([
      { id: "yeti", text: "Meet the visitor from the screen" },
      { id: "shape-circle", text: "Find the shapes", group: "shapes" },
      { id: "shape-triangle", text: "Find the shapes", group: "shapes" },
      { id: "shape-square", text: "Find the shapes", group: "shapes" },
      { id: "launch", text: "Launch KidSage Colorbook" },
    ]);
    const o = new Objectives(chapter6.objectives);
    expect(o.text()).toBe("Meet the visitor from the screen");
    o.complete("yeti"); expect(o.text()).toBe("Find the shapes: ○ △ □");
    o.complete("shape-square"); expect(o.text()).toBe("Find the shapes: ○ △ ■");
    o.complete("shape-circle"); o.complete("shape-triangle"); expect(o.text()).toBe("Launch KidSage Colorbook");
  });

  it("the spawn thought, and the yeti intro is an approach trigger by the screen (not at spawn)", () => {
    expect(it_("t-spawn").thought).toBe("Baneshwor. New studio, bigger dreams.");
    expect(it_("t-spawn").position[2]).toBeCloseTo(chapter6.spawn.z);
    const near = it_("yeti-intro");
    expect(near.auto).toBe(true);
    expect(Math.hypot(near.position[0] - chapter6.spawn.x, near.position[2] - chapter6.spawn.z)).toBeGreaterThan((near.radius ?? 2.2) + 1);
    expect(Math.abs(near.position[2] - SCREEN.z)).toBeLessThan(4);
  });

  it("approach: the yeti steps out of the screen (~5 s, avatar hidden), says his lines, and the visitor is met", async () => {
    const { api, log } = fakeApi();
    expect(chapter6.onInteract?.("yeti-intro", api)).toBe(true);
    chapter6.onInteract?.("yeti-intro", api); // only once
    await flush();
    expect(log).toEqual(["intro", `dialogue:${YETI_LINES}`, "complete:yeti"]);
    expect(api.dialogue).toHaveBeenCalledWith([
      { who: "Yeti", text: "Namaste! My village lost all its colours." },
      { who: "Yeti", text: "Can you find my three shapes? They're hiding in your office." },
      { who: "You", text: "A yeti. In the office. Sure, why not." },
    ]);
    expect(INTRO.duration).toBeGreaterThanOrEqual(4);
    expect(INTRO.duration).toBeLessThanOrEqual(6.5);
    expect(INTRO.hidePlayer).toBe(true);
  });

  it("the yeti is the base model, scaled 1.35, tinted snow-white", () => {
    expect(YETI.url).toBe("journey/npcs/base.glb");
    expect(YETI.scale).toBe(1.35);
    const c = new THREE.Color(Object.values(YETI.tint)[0]);
    expect(Math.min(c.r, c.g, c.b)).toBeGreaterThan(0.9);
  });

  it("the yeti walks out of the screen during the intro: hidden behind it at first, out in the room at the end", async () => {
    const y = new THREE.Group(), ch: Character = { root: y, update: vi.fn(), play: vi.fn(), setMotion: vi.fn() };
    vi.mocked(loadNpc).mockResolvedValueOnce(ch);
    await chapter6.build(new THREE.Scene());
    expect(vi.mocked(loadNpc)).toHaveBeenLastCalledWith(YETI.url, YETI.tint);
    expect(y.scale.x).toBeCloseTo(1.35);
    INTRO.onFrame!(0);
    expect(y.position.z).toBeCloseTo(YETI_START[2]);
    expect(YETI_START[2]).toBeLessThan(SCREEN.z); // behind the screen's face
    INTRO.onFrame!(0.5);
    expect(y.position.z).toBeGreaterThan(YETI_START[2]);
    expect(ch.play).toHaveBeenCalledWith("walk");
    INTRO.onFrame!(1);
    expect(y.position.toArray().map((v) => +v.toFixed(3))).toEqual(YETI_END.map((v) => +v.toFixed(3)));
    expect(YETI_END[2]).toBeGreaterThan(SCREEN.z + 1);
    expect(room.glow.length).toBeGreaterThan(0); // the screen glows as he comes through
  });

  it("a yeti still loading from an earlier visit never joins the new one", async () => {
    let resolve!: (c: Character) => void;
    vi.mocked(loadNpc).mockImplementationOnce(() => new Promise((r) => { resolve = r; }));
    const s1 = new THREE.Scene(), b1 = chapter6.build(s1);
    const s2 = new THREE.Scene(); vi.mocked(loadNpc).mockRejectedValueOnce(new Error("404")); await chapter6.build(s2);
    const old: Character = { root: new THREE.Group(), update: vi.fn(), play: vi.fn(), setMotion: vi.fn() };
    resolve(old); await b1;
    chapter6.update!(0, 0.1);
    expect(old.update).not.toHaveBeenCalled();
    expect(s1.children.includes(old.root) || s2.children.includes(old.root)).toBe(false);
  });

  it("shapes: nothing before the yeti; then each gives its own thought, is collected and counts once", async () => {
    const { api, log } = fakeApi();
    chapter6.onInteract?.("triangle", api); await flush();
    expect(api.complete).not.toHaveBeenCalled();
    expect(room.collected).toEqual([]);
    await meet(api);
    log.length = 0;
    await shapes(api, ["square", "circle", "square", "triangle"]);
    expect(log).toEqual([
      "thought:A square, like a page waiting for colour.", "complete:shape-square",
      "thought:A circle, like the sun over the hills.", "complete:shape-circle",
      "thought:A triangle, like the mountains back home.", "complete:shape-triangle",
    ]);
    expect(room.collected).toEqual([2, 0, 1]);
  });

  it("three distinct glowing shapes, hidden under a desk, on a shelf and by the plants", () => {
    expect(SHAPES.map((s) => s.kind)).toEqual(["circle", "triangle", "square"]);
    expect(new Set(SHAPES.map((s) => s.color)).size).toBe(3);
    expect(SHAPES.map((s) => s.spot)).toEqual(["under a desk", "on a shelf", "by the plants"]);
    SHAPES.forEach((s) => { const i = it_(s.kind); expect(Math.hypot(i.position[0] - s.pos[0], i.position[2] - s.pos[2])).toBeLessThan(i.radius! + 0.2); });
  });

  it("the screen waits for the shapes; then the launch: colour floods back, thank-you, the moment, the thought, complete", async () => {
    const { api, log } = fakeApi(true);
    await meet(api);
    await shapes(api, ["circle", "triangle"]);
    log.length = 0;
    chapter6.onInteract?.("screen", api); await flush();
    expect(log).toHaveLength(1);
    expect(api.sequence).toHaveBeenCalledTimes(1); // only the intro so far
    await shapes(api, ["square"]);
    log.length = 0; room.sat.length = 0;
    expect(chapter6.onInteract?.("screen", api)).toBe(true);
    chapter6.onInteract?.("screen", api); // once
    await flush();
    expect(log.slice(0, 4)).toEqual(["launch", "dialogue:My village has colours again! Thank you, friend.", "moment:KidSage Colorbook launches", "thought:Next stop… somewhere far from home."]);
    expect(api.complete).not.toHaveBeenCalledWith("launch"); // the thought is read first
    await vi.advanceTimersByTimeAsync(4000);
    expect(log.at(-1)).toBe("complete:launch");
    expect(api.moment).toHaveBeenCalledWith({ title: "KidSage Colorbook launches", sub: "Led development · DarkMatter Production · 2024", image: "img/kidsage-colorbook.jpg", kind: "launch" });
    expect(api.moment).toHaveBeenCalledWith(LAUNCH_MOMENT);
    expect(room.sat.at(-1)).toBe(1); // full colour, and it stays
    expect(LAUNCH.hidePlayer).toBe(true);
    expect(LAUNCH.duration).toBeGreaterThanOrEqual(5);
    expect(LAUNCH.duration).toBeLessThanOrEqual(7);
  });

  it("the launch lerps the saturation from grey to full colour (and a skip lands on full colour)", () => {
    expect(sat(0)).toBe(SAT0);
    expect(SAT0).toBeLessThan(0.4);
    expect(sat(1)).toBe(1);
    let last = sat(0);
    for (let t = 0; t <= 1.0001; t += 0.02) { expect(sat(t)).toBeGreaterThanOrEqual(last - 1e-9); last = sat(t); }
    room.sat.length = 0; room.glow.length = 0;
    LAUNCH.onFrame!(0.5); LAUNCH.onFrame!(1);
    expect(room.sat).toEqual([sat(0.5), 1]);
    expect(Math.max(...room.glow)).toBeGreaterThan(1); // the bloom pulse
  });

  it("re-entering starts grey again", async () => {
    room.sat.length = 0;
    await chapter6.build(new THREE.Scene());
    expect(room.sat[0]).toBe(SAT0);
  });

  it("callbacks from an earlier visit do nothing", async () => {
    const { api } = fakeApi();
    let finish!: () => void;
    api.sequence.mockImplementationOnce(() => new Promise<void>((r) => { finish = r; }));
    chapter6.onInteract?.("yeti-intro", api);
    await chapter6.build(new THREE.Scene());
    finish(); await flush();
    expect(api.dialogue).not.toHaveBeenCalled();
    expect(api.complete).not.toHaveBeenCalled();
  });

  it("Ch.7 isn't available: the complete card offers no Continue", () => {
    expect(nextChapter(6, { 1: {}, 2: {}, 3: {}, 4: {}, 5: {}, 6: chapter6 }, CHAPTERS)).toBeNull();
  });

  it("casts young co-workers at desks, at most one adult head of studio, no tints", () => {
    const url = (n: string) => `journey/npcs/${n}.glb`;
    const young = ["male-06", "female-08", "male-10"].map(url), adults = ["male-32", "female-31"].map(url);
    expect(chapter6.npcs.every((n) => !n.tint)).toBe(true);
    const seated = chapter6.npcs.filter((n) => young.includes(n.url));
    expect(seated.length).toBeGreaterThanOrEqual(2);
    expect(seated.every((n) => /sitting-(writing|idle|talking)/.test(n.clip ?? ""))).toBe(true);
    expect(chapter6.npcs.filter((n) => adults.includes(n.url)).length).toBeLessThanOrEqual(1);
  });

  it("the furniture is solid, and every spot is reachable from the spawn", () => {
    const cols = chapter6.colliders!, b = chapter6.bounds;
    for (const box of OFFICE_FURNITURE) {
      const c = box.getCenter(new THREE.Vector3()), p = new THREE.Vector3(c.x, chapter6.spawn.y, c.z);
      pushOut(p, cols, BODY_R);
      expect(Math.hypot(p.x - c.x, p.z - c.z), `furniture at ${c.x},${c.z}`).toBeGreaterThan(0.3);
    }
    const S = 0.15, x0 = chapter6.spawn.x, z0 = chapter6.spawn.z, key = (i: number, j: number) => `${i},${j}`;
    const free = (x: number, z: number) => {
      if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return false;
      const p = new THREE.Vector3(x, chapter6.spawn.y, z); pushOut(p, cols, BODY_R);
      return Math.hypot(p.x - x, p.z - z) < 1e-6;
    };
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
    for (const i of chapter6.interactables.filter((x) => x.id !== "t-spawn")) {
      const r = (i.radius ?? 2.2) - 0.2;
      expect(cells.some(([x, z]) => Math.hypot(x - i.position[0], z - i.position[2]) < r), `reach ${i.id}`).toBe(true);
    }
  });

  it("the door is shut and the follow camera stays inside the walls", () => {
    const cols = chapter6.colliders!, t = OFFICE.t ?? 0.3, ray = new THREE.Ray(), hp = new THREE.Vector3();
    expect(cols).toContain(DOOR_BOX);
    const minX = OFFICE.x - OFFICE.w / 2 - t, maxX = OFFICE.x + OFFICE.w / 2 + t, minZ = OFFICE.z - OFFICE.d / 2 - t, maxZ = OFFICE.z + OFFICE.d / 2 + t;
    const e = maxX - t - BODY_R, w = minX + t + BODY_R, n = minZ + t + BODY_R, s = maxZ - t - BODY_R;
    for (const [px, pz] of [[chapter6.spawn.x, chapter6.spawn.z], [0, s], [e, n], [w, n], [0, 0]]) for (let k = 0; k < 16; k++) for (const pitch of [0.16, 0.7]) {
      const p = new THREE.Vector3(px, 0.02, pz), yaw = (k / 16) * Math.PI * 2;
      const { pos } = followCamera(p, yaw, pitch, 4.4);
      const head = new THREE.Vector3(p.x, p.y + 1.6, p.z), dir = pos.clone().sub(head), len = dir.length();
      ray.set(head, dir.divideScalar(len));
      let best: number | null = null;
      for (const bx of cols) if (ray.intersectBox(bx, hp)) { const d = hp.distanceTo(head); if (best === null || d < best) best = d; }
      const cam = head.clone().addScaledVector(dir, pullInDistance(best, len));
      expect(cam.x > minX && cam.x < maxX && cam.z > minZ && cam.z < maxZ && cam.y < OFFICE.h + t, `spot ${px},${pz} yaw ${k}/16`).toBe(true);
    }
  });

  it("Y3: at spawn the follow camera sits at its normal distance, nothing in the way", () => {
    const p = chapter6.spawn.clone(), { pos } = followCamera(p, 0, 0.16, 4.4);
    const head = new THREE.Vector3(p.x, p.y + 1.6, p.z), dir = pos.clone().sub(head), len = dir.length(), hp = new THREE.Vector3();
    const ray = new THREE.Ray(head, dir.divideScalar(len));
    let best: number | null = null;
    for (const b of chapter6.colliders!) if (ray.intersectBox(b, hp)) { const d = hp.distanceTo(head); if (best === null || d < best) best = d; }
    expect(pullInDistance(best, len)).toBe(len);
  });

  it("has its own golden hour that doesn't wash out", () => {
    expect(chapter6.sky?.golden?.hemi).toBeLessThan(0.6);
    expect(chapter6.sky?.golden?.dens).toBeLessThan(0.0022);
  });
});
