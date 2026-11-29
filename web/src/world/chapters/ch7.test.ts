import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import * as THREE from "three";

// the scenery needs a browser (canvas signs); the chapter logic does not
const sets = vi.hoisted(() => ({ plane: [] as unknown[] }));
vi.mock("./ch7-scene", async (orig) => ({
  ...(await orig<typeof import("./ch7-scene")>()),
  buildHall: (scene: THREE.Scene) => { scene.add(new THREE.Group()); },
  buildSets: (scene: THREE.Scene) => {
    const g = Object.fromEntries(["home", "tia", "sky", "ocean", "usa"].map((k) => { const x = new THREE.Group(); x.visible = false; scene.add(x); return [k, x]; }));
    return { ...g, plane: new THREE.Group(), placePlane: (at: unknown) => sets.plane.push(at) };
  },
}));
vi.mock("./ch6-scene", async (orig) => ({
  ...(await orig<typeof import("./ch6-scene")>()),
  buildStudio: (scene: THREE.Scene) => { scene.add(new THREE.Group(), new THREE.PointLight()); return { update() {}, setSaturation() {}, setGlow() {}, collect() {} }; },
  yetiCoat: () => null,
}));
vi.mock("../engine/characters", () => ({ loadNpc: vi.fn(() => Promise.reject(new Error("404"))) }));

import { chapter7, GOODBYES, DM_GOODBYE, HOME_GOODBYE, AIRPORT, WHEELS_UP, HIMALAYAS, OCEAN_NIGHT, LANDING, APPROVED, TAKEOFF_CARD } from "./ch7";
import { HALL, HALL_FURNITURE, COUNTER_Z, EX } from "./ch7-scene";
import { pushOut, BODY_R } from "../engine/camera";
import { roomBoxes } from "../engine/kit";
import { CHAPTERS } from "../story/chapters";
import { VLOGS } from "../story/vlogs";
import type { ChapterApi } from "./types";

const it_ = (id: string) => chapter7.interactables.find((i) => i.id === id)!;
const fakeApi = (pass = true) => {
  const log: string[] = [];
  const api = {
    complete: vi.fn((id: string) => { log.push(`complete:${id}`); }),
    moment: vi.fn(async (m: { title: string }) => { log.push(`moment:${m.title}`); }),
    sequence: vi.fn(async (s: unknown) => { log.push(`sequence:${(s as { title?: string }).title}`); }),
    thought: vi.fn((t: string) => { log.push(`thought:${t}`); }),
    dialogue: vi.fn(async (lines: { who: string; text: string }[]) => { log.push(`dialogue:${lines[0].who}`); }),
    setTime: vi.fn(), restoreTime: vi.fn(),
    miniGame: vi.fn(async (kind?: string) => { log.push(`miniGame:${kind}`); return pass; }),
  };
  return { api: api as unknown as ChapterApi & typeof api, log };
};
const flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
let scene: THREE.Scene;

describe("chapter 7: Take-off", () => {
  beforeEach(async () => { vi.spyOn(console, "warn").mockImplementation(() => {}); scene = new THREE.Scene(); await chapter7.build(scene); });
  afterEach(() => vi.restoreAllMocks());

  it("is available, in the suit era, with the interview then the goodbyes", () => {
    expect(chapter7.id).toBe(7);
    expect(CHAPTERS[6]).toMatchObject({ id: 7, en: "Take-off", era: "me", available: true });
    expect(chapter7.objectives.map((o) => [o.id, o.target])).toEqual([["interview", "window"], ["fly", undefined]]);
    expect(it_("window").label).toBe("Go to window 2 for your interview");
  });

  it("at the window: the officer, then the quiz; a fail lets you try again, and completes nothing", async () => {
    const { api, log } = fakeApi(false);
    expect(chapter7.onInteract?.("window", api)).toBe(true);
    await flush();
    expect(log).toEqual(["dialogue:Officer", "miniGame:quiz", expect.stringMatching(/^thought:/)]);
    expect(api.complete).not.toHaveBeenCalled();
    log.length = 0;
    chapter7.onInteract?.("window", api); await flush();
    expect(log).toContain("miniGame:quiz"); // a retry at the window
  });

  it("approved: the card, then the goodbyes (studio, home, boarding, take-off), the Kathmandu → USA card, complete", async () => {
    const { api, log } = fakeApi(true);
    chapter7.onInteract?.("window", api); await flush();
    chapter7.onInteract?.("window", api); // pressing E again mid-way does nothing
    await flush();
    expect(log).toEqual([
      "dialogue:Officer", "miniGame:quiz", "dialogue:Officer",
      "moment:Visa approved 🎓", "complete:interview",
      ...GOODBYES.map((s) => `sequence:${s.title}`),
      "moment:Kathmandu → USA", "complete:fly",
    ]);
  });

  it("the goodbyes and the flight: one skippable group, off-map, 40-60 s; the board's shot list; Crossing Continents from the airport on", () => {
    expect(GOODBYES).toEqual([DM_GOODBYE, HOME_GOODBYE, AIRPORT, WHEELS_UP, HIMALAYAS, OCEAN_NIGHT, LANDING]);
    for (const s of GOODBYES) {
      expect(s.group).toBe("goodbye");
      expect(s.hideWorld).toBe(true);
      expect(s.duration).toBeGreaterThanOrEqual(5); expect(s.duration).toBeLessThanOrEqual(10);
      expect((s.lines ?? []).every((l) => l.who === "You" && l.at < s.duration - 1)).toBe(true);
    }
    const total = GOODBYES.reduce((a, s) => a + s.duration, 0);
    expect(total).toBeGreaterThanOrEqual(40); expect(total).toBeLessThanOrEqual(60);
    for (const s of [AIRPORT, WHEELS_UP, HIMALAYAS, OCEAN_NIGHT, LANDING]) expect(s.clip?.id).toBe(VLOGS.nepalToUsa.id);
    expect(HIMALAYAS.lines![0].text).toBe("Everything I'd built so far started in that city. Now it was time to see how far it could go.");
    expect(APPROVED.title).toBe("Visa approved 🎓");
    expect(([] as { id: string }[]).concat(TAKEOFF_CARD.vlog ?? []).map((v) => v.id)).toEqual([VLOGS.nepalToUsa.id]);
  });

  it("each set shows only in its own shot; the airport in golden light, then the player's own time; the plane rolls and climbs", async () => {
    const shown = () => scene.children.filter((o) => o.visible).length;
    const hiddenBefore = shown();
    const { api } = fakeApi(true);
    const seen: string[] = [];
    api.sequence.mockImplementation(async (s: unknown) => {
      const v = s as typeof DM_GOODBYE; v.onFrame?.(0.5); seen.push(`${v.title}:${shown() - hiddenBefore}`); v.onFrame?.(1);
    });
    chapter7.onInteract?.("window", api); await flush();
    expect(seen.every((x) => /:[1-3]$/.test(x))).toBe(true); // one set at a time (the studio: its group, its cast, its light)
    expect(shown()).toBe(hiddenBefore); // all hidden again after the trip
    expect(api.setTime.mock.calls.map((c) => (c as unknown[])[0])).toEqual(["morning", "golden", "dusk", "golden"]); // golden hour, night over the ocean, dawn
    expect(api.restoreTime).toHaveBeenCalledTimes(1);
    expect(sets.plane.filter((p) => p !== null).length).toBeGreaterThan(0);
  });

  it("a skipped run of goodbyes (only last frames) still lands on the card, and lights nothing", async () => {
    const { api, log } = fakeApi(true);
    api.sequence.mockImplementation(async (s: unknown) => { (s as typeof DM_GOODBYE).onFrame?.(1); });
    chapter7.onInteract?.("window", api); await flush();
    expect(log.slice(-2)).toEqual(["moment:Kathmandu → USA", "complete:fly"]);
    expect(api.setTime).not.toHaveBeenCalled();
    expect(api.restoreTime).not.toHaveBeenCalled();
  });

  it("the take-off: the plane accelerates down the runway, lifts off, and climbs", async () => {
    const { takeoffAt } = await import("./ch7-scene");
    const a = takeoffAt(0), b = takeoffAt(2.5), c = takeoffAt(7);
    expect(b.x - a.x).toBeGreaterThan(0); expect(b.y).toBe(0);
    expect(c.x - b.x).toBeGreaterThan(b.x - a.x); // faster
    expect(c.y).toBeGreaterThan(40);
    expect(c.pitch).toBeGreaterThan(0.1);
  });

  it("casting: the officer behind the counter, young applicants, generic adult family at home, colleagues and the yeti in the studio", () => {
    const url = (n: string) => `journey/npcs/${n}.glb`;
    const officer = chapter7.npcs.find((n) => n.url === url("male-32"))!;
    expect(officer.position[2]).toBeLessThan(COUNTER_Z);
    expect(chapter7.npcs.filter((n) => n.position[2] > COUNTER_Z).every((n) => ["male-05", "male-15", "female-08", "female-09", "male-06", "male-10"].map(url).includes(n.url))).toBe(true);
    expect(chapter7.npcs.every((n) => !n.tint)).toBe(true);
  });

  it("walkable: the body reaches window 2 from the door round the chairs and the queue lane", () => {
    const cols = chapter7.colliders!, b = chapter7.bounds, h = 0.2;
    expect(cols).toEqual(expect.arrayContaining([...roomBoxes(HALL), ...HALL_FURNITURE]));
    const free = (x: number, z: number) => { const p = new THREE.Vector3(x, 0.025, z); pushOut(p, cols, BODY_R); return Math.hypot(p.x - x, p.z - z) < 1e-6; };
    const nx = Math.floor((b.maxX - b.minX) / h) + 1, nz = Math.floor((b.maxZ - b.minZ) / h) + 1, seen = new Uint8Array(nx * nz);
    const q = [Math.round((chapter7.spawn.x - b.minX) / h) + Math.round((chapter7.spawn.z - b.minZ) / h) * nx]; seen[q[0]] = 1;
    while (q.length) {
      const c = q.pop()!, cx = c % nx, cz = (c - cx) / nx;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = cx + dx, z = cz + dz, k = x + z * nx;
        if (x < 0 || z < 0 || x >= nx || z >= nz || seen[k]) continue;
        seen[k] = free(b.minX + x * h, b.minZ + z * h) ? 1 : 2; if (seen[k] === 1) q.push(k);
      }
    }
    const w = it_("window"), r = w.radius! - 0.15;
    let ok = false;
    for (let k = 0; k < seen.length && !ok; k++) if (seen[k] === 1) { const x = b.minX + (k % nx) * h, z = b.minZ + Math.floor(k / nx) * h; ok = Math.hypot(x - w.position[0], z - w.position[2]) < r; }
    expect(ok).toBe(true);
    expect(Math.abs(w.position[0] - EX)).toBeLessThan(0.01); // window 2
  });
});
