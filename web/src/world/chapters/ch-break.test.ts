import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import * as THREE from "three";

// the scenery needs a browser (canvas signs); the chapter logic and the trail maths do not
vi.mock("./ch-break-scene", async (orig) => ({ ...(await orig<typeof import("./ch-break-scene")>()), buildBreak: () => ({ update() {} }) }));

import { chapterBreak, SUNRISE, CAMP_MOMENT, CONFIDENCE, GETTING_READY } from "./ch-break";
import { STUDY_PROPS, TRAIL, TRAIL_START, CHECKPOINTS, CAMP, TEAHOUSE, BRIDGE, ROOM, ROOM_ZONE, groundY, constrain, nearest, riverBed, campY, TRAIL_FURNITURE, ROOM_FURNITURE } from "./ch-break-scene";
import { pushOut, BODY_R } from "../engine/camera";
import { CHAPTERS } from "../story/chapters";
import type { ChapterApi, SequenceSpec } from "./types";

const it_ = (id: string) => chapterBreak.interactables.find((i) => i.id === id)!;
const LINES = [
  "I don't know if I can do this.",
  "One more step. Then one more.",
  "My legs hurt. My head feels clearer than it has in years.",
  "The bridge shakes. I don't.",
  "Base camp. I can do hard things. IELTS, a new country… bring it on.",
];
const fakeApi = () => {
  const log: string[] = [];
  const api = {
    complete: vi.fn((id: string) => { log.push(`complete:${id}`); }),
    moment: vi.fn(async (m: { title: string }) => { log.push(`moment:${m.title}`); }),
    sequence: vi.fn(async (s: SequenceSpec) => { log.push(s === SUNRISE ? "sunrise" : "seq"); s.onFrame?.(1); }),
    thought: vi.fn((t: string) => { log.push(`thought:${t}`); }),
    dialogue: vi.fn(async (lines: { text: string }[]) => { log.push(`dialogue:${lines.map((l) => l.text).join(" | ")}`); }),
    setTime: vi.fn((t: string) => { log.push(`time:${t}`); }),
    miniGame: vi.fn(async () => false),
    placePlayer: vi.fn((x: number, z: number) => { log.push(`place:${x},${z}`); }),
    setMeter: vi.fn((m: { label: string; value: number } | null) => { log.push(`meter:${m ? m.value : "off"}`); }),
  };
  return { api: api as unknown as ChapterApi & typeof api, log };
};
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
const climb = async (api: ChapterApi, order = [1, 2, 3, 4, 5]) => { for (const k of order) { chapterBreak.onInteract?.(`cp${k}`, api); await flush(); } };

describe("the break (chapter 5)", () => {
  beforeEach(async () => { await chapterBreak.build(new THREE.Scene()); });
  afterEach(() => { vi.restoreAllMocks(); });

  it("is chapter 5, The break, at Api Base Camp, in the morning; objectives: the climb and the way home (the IELTS is a cutscene now)", () => {
    expect(chapterBreak.id).toBe(5);
    expect(CHAPTERS[4]).toMatchObject({ id: 5, en: "The break", dv: "आत्मविश्वास", place: "Api Base Camp, Darchula", years: "2023–2024", era: "college", available: true });
    expect(chapterBreak.time).toBe("morning");
    expect(chapterBreak.objectives.map((o) => o.id)).toEqual(["camp", "home"]);
    expect(chapterBreak.interactables.some((i) => i.id === "study")).toBe(false); // nothing to play at the desk
    expect(Math.hypot(chapterBreak.spawn.x - ROOM.x, chapterBreak.spawn.z - ROOM.z)).toBeLessThan(2); // you start in the study
  });

  it("it opens with the getting-ready cutscene in the study (on the spot, once), then the cut to the trail under the card, the meter at 0", async () => {
    const { api, log } = fakeApi();
    const intro = it_("intro");
    expect(intro.auto).toBe(true); // fires the moment the chapter starts: you spawn inside it
    expect(Math.hypot(intro.position[0] - chapterBreak.spawn.x, intro.position[2] - chapterBreak.spawn.z)).toBeLessThan(intro.radius! - 0.5);
    expect(chapterBreak.onInteract?.("intro", api)).toBe(true);
    chapterBreak.onInteract?.("intro", api); // once
    await flush();
    expect(log).toEqual(["seq", `place:${TRAIL_START[0]},${TRAIL_START[1]}`, "meter:0", "moment:Six months off. One big walk."]);
    expect(api.sequence).toHaveBeenCalledWith(GETTING_READY);
    expect(api.complete).not.toHaveBeenCalled();
  });

  it("the cutscene: ~10-12 s over the desk (books, the Band 7 sheet, the passport, the USA visa folder, the map), the avatar hidden, the owner's two lines", () => {
    expect(GETTING_READY.duration).toBeGreaterThanOrEqual(10); expect(GETTING_READY.duration).toBeLessThanOrEqual(12);
    expect(GETTING_READY.hidePlayer).toBe(true);
    expect(GETTING_READY.lines!.map((l) => [l.who, l.text])).toEqual([["You", "Six months. One test, one big decision."], ["You", "Getting ready for the USA… but first, one long walk."]]);
    for (const p of GETTING_READY.points) expect(p[0]).toBeLessThan(ROOM_ZONE); // all in the study
    // it looks at each prop in turn
    const looks = GETTING_READY.look.map((l) => new THREE.Vector3(...l));
    for (const prop of Object.values(STUDY_PROPS)) expect(Math.min(...looks.map((l) => l.distanceTo(new THREE.Vector3(...prop)))), JSON.stringify(prop)).toBeLessThan(0.3);
  });

  it("five checkpoints raise confidence 0 → 100 in 20s, each once, the thoughts following the count whatever the order", async () => {
    const { api, log } = fakeApi();
    expect(CONFIDENCE).toBe("Confidence");
    await climb(api, [2, 1, 1, 4, 3, 5, 2]);
    expect(log).toEqual(LINES.flatMap((l, k) => [`thought:${l}`, `meter:${(k + 1) * 20}`]));
    expect(api.setMeter).toHaveBeenLastCalledWith({ label: "Confidence", value: 100 });
    for (let k = 1; k <= 5; k++) expect(it_(`cp${k}`).auto).toBe(true);
  });

  it("the checkpoints sit on the route: forest, a hairpin, before the bridge, on the bridge, at camp", () => {
    expect(CHECKPOINTS).toHaveLength(5);
    CHECKPOINTS.forEach(([x, z], k) => {
      const i = it_(`cp${k + 1}`);
      expect(i.position[0]).toBeCloseTo(x); expect(i.position[2]).toBeCloseTo(z);
      expect(nearest(x, z, 1)).not.toBeNull();
    });
    for (let k = 1; k < 5; k++) expect(CHECKPOINTS[k][1]).toBeLessThan(CHECKPOINTS[k - 1][1]); // up the valley, in order
    expect(nearest(...CHECKPOINTS[3], 1)!.p.bridge).toBe(true);
    expect(Math.hypot(CHECKPOINTS[4][0] - CAMP.x, CHECKPOINTS[4][1] - CAMP.z)).toBeLessThan(CAMP.r + 3);
  });

  it("the sunrise at camp waits for all five; then dusk-to-dawn light, ~8 s over Api (avatar hidden), the moment — and you keep roaming", async () => {
    const { api, log } = fakeApi();
    await climb(api, [1, 2, 3, 4]);
    log.length = 0;
    chapterBreak.onInteract?.("sunrise", api); await flush();
    expect(log).toHaveLength(1); expect(log[0]).toMatch(/^dialogue:/);
    await climb(api, [5]);
    log.length = 0;
    expect(chapterBreak.onInteract?.("sunrise", api)).toBe(true);
    chapterBreak.onInteract?.("sunrise", api); // once
    await flush();
    expect(log).toEqual(["time:golden", "sunrise", "moment:Api Base Camp", "complete:camp"]);
    expect(api.moment).toHaveBeenCalledWith(CAMP_MOMENT);
    expect(CAMP_MOMENT).toEqual({ title: "Api Base Camp", sub: "Six months · IELTS · one long walk · Darchula", photos: [{ src: "img/journey/api-trail.jpg", caption: "On the trail" }, { src: "img/journey/api-himal.jpg", caption: "Api Himal" }, { src: "img/journey/api-team.jpg", caption: "The team · Api Himal" }] });
    expect(SUNRISE.duration).toBeGreaterThanOrEqual(7); expect(SUNRISE.duration).toBeLessThanOrEqual(9);
    expect(SUNRISE.hidePlayer).toBe(true);
    expect(api.complete).not.toHaveBeenCalledWith("home"); // the chapter stays open: roam as long as you like
  });

  it("\"Head back to Kathmandu\" ends the chapter, only after the sunrise", async () => {
    const { api } = fakeApi();
    chapterBreak.onInteract?.("home", api); await flush();
    expect(api.complete).not.toHaveBeenCalled();
    await climb(api);
    chapterBreak.onInteract?.("sunrise", api); await flush();
    chapterBreak.onInteract?.("home", api); await flush();
    expect(api.complete).toHaveBeenLastCalledWith("home");
    expect(it_("home").label).toBe("Head back to Kathmandu");
    expect(it_("home").completes).toBe("home");
  });

  it("callbacks from an earlier visit never touch a new one", async () => {
    const { api } = fakeApi();
    let finish!: () => void;
    api.sequence.mockImplementationOnce(() => new Promise<void>((r) => { finish = r; }));
    chapterBreak.onInteract?.("intro", api);
    await chapterBreak.build(new THREE.Scene());
    finish(); await flush();
    expect(api.complete).not.toHaveBeenCalled();
    expect(api.placePlayer).not.toHaveBeenCalled();
    await climb(api, [1, 2]);
    await chapterBreak.build(new THREE.Scene()); // a new visit starts at zero confidence
    await climb(api, [3]);
    expect(api.setMeter).toHaveBeenLastCalledWith({ label: "Confidence", value: 20 });
  });

  it("groundY follows the trail: up the steps, over the bridge deck (high above the river), to camp", () => {
    for (const p of TRAIL.filter((_, i) => i % 15 === 0)) expect(Math.abs(groundY(p.x, p.z) - p.y), `at ${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBeLessThan(0.15);
    expect(groundY(...TRAIL_START)).toBeLessThan(1);
    expect(groundY(CAMP.x, CAMP.z)).toBeCloseTo(campY, 1);
    expect(campY).toBeGreaterThan(38);
    const mid = TRAIL.find((p) => p.bridge && Math.abs(p.z - (BRIDGE.z0 + BRIDGE.z1) / 2) < 0.3)!;
    expect(groundY(mid.x, mid.z) - riverBed(mid.x)).toBeGreaterThan(10);
    // it climbs: the trail rises, section by section
    const at = (z: number) => TRAIL.reduce((a, p) => (Math.abs(p.z - z) < Math.abs(a.z - z) ? p : a)).y;
    expect(at(-60)).toBeGreaterThan(at(-10) + 5);
    expect(at(-180)).toBeGreaterThan(at(-130) + 10);
    // and the slope is real under your feet: a step up the trail is a step up
    const a = TRAIL[200], b = TRAIL[230];
    expect(Math.abs(groundY(b.x, b.z) - groundY(a.x, a.z))).toBeGreaterThan(0.2);
  });

  it("the route keeps you on it: off the edge is pulled back, the bridge is narrower, the yard and camp are open", () => {
    const p = TRAIL[300], off = new THREE.Vector3(p.x - p.dz * 5, 0, p.z + p.dx * 5);
    constrain(off);
    expect(nearest(off.x, off.z, Infinity)!.d).toBeLessThanOrEqual(1.0 + 1e-6);
    const br = TRAIL.find((q) => q.bridge)!, side = new THREE.Vector3(br.x + 3, 0, br.z);
    constrain(side);
    expect(Math.abs(side.x - br.x)).toBeLessThanOrEqual(0.56);
    for (const c of [CAMP, TEAHOUSE]) { const q = new THREE.Vector3(c.x + c.r * 0.7, 0, c.z); constrain(q); expect(q.x).toBeCloseTo(c.x + c.r * 0.7); }
    const room = new THREE.Vector3(ROOM.x + 1, 0, ROOM.z + 1); constrain(room); expect(room.x).toBeCloseTo(ROOM.x + 1);
    expect(ROOM.x).toBeLessThan(ROOM_ZONE);
    expect(chapterBreak.constrain).toBe(constrain);
    expect(chapterBreak.groundY).toBe(groundY);
  });

  it("walking from the trailhead reaches every checkpoint and every spot at camp; the study desk is reachable in the room", () => {
    const cols = chapterBreak.colliders!, b = chapterBreak.bounds, S = 0.35;
    const reach = (x0: number, z0: number) => {
      const free = (x: number, z: number) => {
        if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return false;
        const p = new THREE.Vector3(x, 0, z); p.y = groundY(x, z); pushOut(p, cols, BODY_R); constrain(p);
        return Math.hypot(p.x - x, p.z - z) < 1e-6;
      };
      expect(free(x0, z0)).toBe(true);
      const key = (i: number, j: number) => `${i},${j}`, seen = new Set([key(0, 0)]), q: [number, number][] = [[0, 0]];
      while (q.length) {
        const [i, j] = q.shift()!;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + di, j + dj); if (seen.has(k) || !free(x0 + (i + di) * S, z0 + (j + dj) * S)) continue; seen.add(k); q.push([i + di, j + dj]); }
      }
      return [...seen].map((k) => k.split(",").map(Number)).map(([i, j]) => [x0 + i * S, z0 + j * S]);
    };
    const trail = reach(...TRAIL_START), room = reach(chapterBreak.spawn.x, chapterBreak.spawn.z);
    for (const it of chapterBreak.interactables) {
      const r = (it.radius ?? 2.2) - 0.2, cells = it.position[0] < ROOM_ZONE ? room : trail;
      expect(cells.some(([x, z]) => Math.hypot(x - it.position[0], z - it.position[2]) < r), `reach ${it.id}`).toBe(true);
    }
    for (const box of [...TRAIL_FURNITURE, ...ROOM_FURNITURE]) expect(cols).toContain(box);
  });

  it("casts the teahouse didi and a porter (adults) and one or two young trekkers; no tints", () => {
    const url = (n: string) => `journey/npcs/${n}.glb`;
    const urls = chapterBreak.npcs.map((n) => n.url);
    expect(urls).toContain(url("female-31"));
    expect(urls).toContain(url("male-32"));
    const young = urls.filter((u) => ["male-05", "male-06", "male-10", "male-15", "female-08", "female-09"].map(url).includes(u));
    expect(young.length).toBeGreaterThanOrEqual(1); expect(young.length).toBeLessThanOrEqual(2);
    expect(chapterBreak.npcs.every((n) => !n.tint)).toBe(true);
    for (const n of chapterBreak.npcs) expect(Math.abs(n.position[1] - groundY(n.position[0], n.position[2]))).toBeLessThan(0.6); // standing (or sitting) on the land
  });

  it("its own clear mountain morning, and a sunrise from the east", () => {
    expect(chapterBreak.sky?.morning?.dens).toBeLessThan(0.0019);
    expect(chapterBreak.sky?.morning?.hemi).toBeLessThan(0.75);
    const az = THREE.MathUtils.degToRad(chapterBreak.sky!.golden!.az!);
    expect(Math.sin(az)).toBeGreaterThan(0.9); // the sun's x: east
    expect(chapterBreak.sky!.golden!.elev).toBeLessThan(10);
  });
});

describe("fog by altitude", () => {
  it("thin at the trailhead, thicker up the valley, the full (approved) density at camp; smooth; it follows setTime's preset", async () => {
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xffffff, 0.0008);
    await chapterBreak.build(scene);
    const at = (x: number, z: number, secs = 8) => { const p = new THREE.Vector3(x, groundY(x, z), z); for (let t = 0; t < secs; t += 1 / 30) chapterBreak.update!(t, 1 / 30, p); return (scene.fog as THREE.FogExp2).density; };
    const low = at(...TRAIL_START);
    expect(low).toBeLessThan(0.0008 * 0.5);
    const mid = at(0, (BRIDGE.z0 + BRIDGE.z1) / 2);
    expect(mid).toBeGreaterThan(low); expect(mid).toBeLessThan(0.0008);
    const top = at(CAMP.x, CAMP.z);
    expect(top).toBeCloseTo(0.0008, 5);
    // smooth: one frame of a jump from the trailhead to camp moves it only a little
    at(...TRAIL_START);
    const before = (scene.fog as THREE.FogExp2).density, one = at(CAMP.x, CAMP.z, 1 / 30);
    expect(one - before).toBeLessThan(0.0008 * 0.1);
    // a new time of day (a new fog from setTime): its density is the new maximum
    at(CAMP.x, CAMP.z);
    scene.fog = new THREE.FogExp2(0xffffff, 0.0012);
    expect(at(CAMP.x, CAMP.z)).toBeCloseTo(0.0012, 5);
  });
});

it("fog after a setTime: one update with dt 0 already applies the altitude scale to the new fog (no full-density frame)", async () => {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xffffff, 0.0008);
  await chapterBreak.build(scene);
  const p = new THREE.Vector3(TRAIL_START[0], groundY(...TRAIL_START), TRAIL_START[1]);
  for (let t = 0; t < 10; t += 1 / 30) chapterBreak.update!(t, 1 / 30, p);
  scene.fog = new THREE.FogExp2(0xffffff, 0.0012); // setTime installs the new preset's full fog…
  chapterBreak.update!(10, 0, p); // …and the game runs this before it renders
  expect((scene.fog as THREE.FogExp2).density).toBeLessThan(0.0012 * 0.5);
});

it("I2: its own dusk (and morning): never the shared dusk fog's whiteout at Api; at most the approved base-camp density", () => {
  for (const t of ["morning", "golden", "dusk"] as const) {
    expect(chapterBreak.sky?.[t], t).toBeDefined();
    expect(chapterBreak.sky![t]!.dens!, t).toBeLessThanOrEqual(0.0009);
  }
});

it("no whiteout: the sky's own light on the snow stays low enough that it never blooms over the picture", () => {
  for (const t of ["morning", "golden"] as const) expect(chapterBreak.sky![t]!.amb!, t).toBeLessThanOrEqual(0.5);
});

it("B3: the sitting trekkers sit on something (a log bench under each)", async () => {
  const { SEATS } = await import("./ch-break-scene");
  for (const n of chapterBreak.npcs.filter((n) => n.clip?.includes("sitting"))) {
    const seat = SEATS.find((s) => Math.hypot(s[0] - n.position[0], s[2] - n.position[2]) < 0.3);
    expect(seat, n.url).toBeDefined();
    expect(seat![1] - n.position[1]).toBeGreaterThan(0.35); // seat height above the feet
    expect(seat![1] - n.position[1]).toBeLessThan(0.55);
  }
});

it("the climb's marker points at the next checkpoint not yet reached, then the camp", async () => {
  const { CHECKPOINTS } = await import("./ch-break-scene");
  await chapterBreak.build(new THREE.Scene());
  const at = (id: string) => chapterBreak.markerTarget!(id);
  expect(at("camp")!.slice(0, 1).concat(at("camp")![2])).toEqual([CHECKPOINTS[0][0], CHECKPOINTS[0][1]]);
  const api = { thought() {}, setMeter() {} } as unknown as import("./types").ChapterApi;
  chapterBreak.onInteract?.("cp1", api); chapterBreak.onInteract?.("cp3", api);
  expect([at("camp")![0], at("camp")![2]]).toEqual([CHECKPOINTS[1][0], CHECKPOINTS[1][1]]);
  for (const k of [2, 4, 5]) chapterBreak.onInteract?.(`cp${k}`, api);
  expect(at("camp")).toBeUndefined(); // all reached: the objective's own target (the sunrise spot)
});
