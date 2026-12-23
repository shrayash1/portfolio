import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import * as THREE from "three";

// the scenery needs a browser (canvas signs); the chapter logic does not
const statics = vi.hoisted(() => [] as { visible: boolean }[]);
vi.mock("./ch2-scene", async (orig) => ({ ...(await orig<typeof import("./ch2-scene")>()), buildCampus: () => ({ update() {}, statics }) }));
vi.mock("./ch2-falls", async (orig) => ({ ...(await orig<typeof import("./ch2-falls")>()), buildFalls: () => { const root = new THREE.Group(); root.visible = false; return { root, update() {} }; } }));
vi.mock("./ch2-pokhara", async (orig) => ({
  ...(await orig<typeof import("./ch2-pokhara")>()),
  buildPokhara: () => { const root = new THREE.Group(); root.visible = false; return { root, add: (c: { root: THREE.Object3D }) => root.add(c.root), update() {} }; },
}));
const tripRoots = vi.hoisted(() => ({} as Record<string, THREE.Group>));
vi.mock("./ch2-trip", async (orig) => ({
  ...(await orig<typeof import("./ch2-trip")>()),
  buildTrip: () => {
    for (const k of ["tsomgo", "gangtok", "batasia", "tiger"]) tripRoots[k] = new THREE.Group(), tripRoots[k].visible = false;
    return { roots: tripRoots, add: (c: { root: THREE.Object3D }) => tripRoots.gangtok.add(c.root), place() {}, stand() {}, breathe() {} };
  },
}));
vi.mock("../engine/characters", () => ({ loadNpc: vi.fn(() => Promise.reject(new Error("404"))), loadAvatarActor: vi.fn(() => Promise.reject(new Error("404"))) }));

import { chapter2, IT_WORKS, RIDE, POKHARA, TRIP, TRIP_CARD } from "./ch2";
import { TRIP_PEOPLE } from "./ch2-trip";
import { loadNpc, type Character } from "../engine/characters";
import { LAB, LAB_FURNITURE, DESK_X, ROW_A, ROW_B, HERO_X, SCREEN, FINDS, EXPO, CANTEEN, LIBRARY } from "./ch2-scene";
import { followCamera, pullInDistance, pushOut, BODY_R } from "../engine/camera";
import { roomBoxes } from "../engine/kit";
import type { ChapterApi, SequenceSpec, V3 } from "./types";

const fixed = (s: SequenceSpec) => s.shots!.flatMap((x) => (typeof x.cam === "function" ? [] : typeof x.cam[0] === "number" ? [x.cam as V3] : (x.cam as V3[]))); // the cameras that stand on their own (the rest follow someone)
const it_ = (id: string) => chapter2.interactables.find((i) => i.id === id)!;
const fakeApi = (wins = true) => {
  const log: string[] = [];
  const api = {
    complete: vi.fn((id: string) => { log.push(`complete:${id}`); }),
    moment: vi.fn(async (m: { title: string }) => { log.push(`moment:${m.title}`); }),
    sequence: vi.fn(async (_s?: unknown) => { log.push("sequence"); }),
    thought: vi.fn((t: string) => { log.push(`thought:${t}`); }),
    dialogue: vi.fn(async (lines: { text: string }[]) => { log.push(`dialogue:${lines[0].text}`); }),
    setTime: vi.fn(),
    restoreTime: vi.fn(),
    miniGame: vi.fn(async (kind?: string) => { log.push(kind ? `miniGame:${kind}` : "miniGame"); return wins; }),
    toast: vi.fn((t: string) => { log.push(`toast:${t}`); }),
  };
  return { api: api as unknown as ChapterApi & typeof api, log };
};
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

describe("chapter 2", () => {
  beforeEach(async () => { vi.spyOn(console, "warn").mockImplementation(() => {}); vi.useFakeTimers(); await chapter2.build(new THREE.Scene()); }); // build resets the chapter's state (the riders 404 here)
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it("is NCIT in the morning light with the three objectives", () => {
    expect(chapter2.id).toBe(2);
    expect(chapter2.time).toBe("morning");
    expect(chapter2.objectives.map((o) => { const { target, icon, ...rest } = o; void target; void icon; return rest; })).toEqual([
      { id: "lab", text: "Build your first game in the lab" },
      { id: "ride", text: "Meet your friends at the gate" },
      { id: "classmate", text: "Say hi to a classmate", optional: true },
    ]);
  });

  it("has the lab computer, the classmate and the gate, plus the two thoughts", () => {
    expect(chapter2.interactables.filter((i) => !i.auto).map((i) => i.id)).toEqual(["lab-pc", "classmate", "gate-friend", "expo-vlogs", "my-stall", "hoops", "penalty", "boat", "canteen", "notebook", "class-seat", "hall-mic", "notices"]); // the path, then the campus extras
    expect(it_("t-spawn").thought).toBe("NCIT. Four years of code, deadlines and too much chiya start here.");
    expect(it_("t-lab").thought).toBe("The lab smells like warm computers.");
    expect(it_("lab-pc").completes).toBe("lab");
    expect(it_("lab-pc").dialogue).toEqual([
      { who: "You", text: "Okay… a square that jumps. That counts as a game, right?" },
      { who: "You", text: "It works. It actually works!" },
    ]);
    expect(it_("classmate").completes).toBe("classmate");
    expect(it_("classmate").dialogue).toMatchObject([
      { who: "Classmate", text: "Did you sleep at all? Your eyes are the same colour as the error messages." },
      { who: "You", text: "Sleep is a feature for version two." },
    ]);
    expect(it_("gate-friend").completes).toBe("ride");
  });

  it("the lab computer and the thought at the door are inside / at the lab", () => {
    const [x, , z] = it_("lab-pc").position;
    expect(Math.abs(x - LAB.x)).toBeLessThan(LAB.w / 2);
    expect(Math.abs(z - LAB.z)).toBeLessThan(LAB.d / 2);
    expect(it_("t-lab").position[0]).toBeGreaterThan(LAB.x + LAB.w / 2); // just outside the east doorway
  });

  it("the gate friend waits until the lab game is done", async () => {
    const { api, log } = fakeApi();
    expect(chapter2.onInteract?.("gate-friend", api)).toBe(true);
    await flush();
    expect(log).toEqual(["dialogue:Finish your game first, then we ride!"]);
    expect(api.sequence).not.toHaveBeenCalled();
  });

  it("lab → gate: dialogue, the ride, graduation, the thought, then the chapter completes", async () => {
    const { api, log } = fakeApi();
    expect(chapter2.onInteract?.("lab-pc", api)).toBe(true);
    await flush();
    expect(log).toEqual(["dialogue:Okay… a square that jumps. That counts as a game, right?", "miniGame", "sequence", "complete:lab"]);
    expect(api.sequence).toHaveBeenLastCalledWith(IT_WORKS); expect(IT_WORKS.lines!.map((l) => l.text)).toEqual(["It works. It actually works!"]); // said on his face, in a scene of its own
    api.sequence.mockClear();
    log.length = 0;
    expect(chapter2.onInteract?.("gate-friend", api)).toBe(true);
    await flush();
    expect(api.dialogue).toHaveBeenLastCalledWith([
      { who: "Friend", text: "Lockdown's finally over! Six of us, Simba Falls, today." },
      { who: "Friend", text: "You're bringing the camera for the vlog, right?" },
      { who: "You", text: "Already charged. Let's go." },
    ]);
    expect(api.sequence.mock.calls.map((c) => (c as unknown[])[0])).toEqual([RIDE, POKHARA]); // the ride, then the convocation in Pokhara (the trip waits for the thought)
    expect(api.moment).toHaveBeenCalledWith(expect.objectContaining({ title: "Graduation day", sub: "B.E. Software Engineering · First Class Honors · NCIT · Pokhara", kind: "graduation" }));
    expect(api.complete).not.toHaveBeenCalledWith("ride"); // the thought gets a moment on screen first
    chapter2.onInteract?.("gate-friend", api); // pressing E again mid-way does not restart the ride
    await vi.advanceTimersByTimeAsync(5000);
    expect(log).toEqual([
      "dialogue:Lockdown's finally over! Six of us, Simba Falls, today.",
      "sequence",
      "sequence",
      "moment:Graduation day",
      "thought:Five years ago it was a square that jumped. Now it's a degree.",
      "sequence", "sequence", "sequence", "sequence", // then Sikkim and Darjeeling, April-May 2023
      "moment:Sikkim & Darjeeling",
      "complete:ride",
    ]);
    expect(api.sequence.mock.calls.slice(2).map((c) => (c as unknown[])[0])).toEqual(TRIP);
  });

  it("quitting the mini game leaves the lab unfinished: try again at the computer", async () => {
    const { api, log } = fakeApi(false);
    chapter2.onInteract?.("lab-pc", api); await flush();
    expect(log).toEqual(["dialogue:Okay… a square that jumps. That counts as a game, right?", "miniGame"]);
    expect(api.complete).not.toHaveBeenCalled();
    chapter2.onInteract?.("gate-friend", api); await flush();
    expect(api.sequence).not.toHaveBeenCalled();
  });

  it("the desk rows are solid, with free aisles to the glowing computer and the classmate (F1)", () => {
    const cols = chapter2.colliders!;
    expect(LAB_FURNITURE.length).toBeLessThanOrEqual(4); // one box per desk row (+ plants), not one per chair
    expect(cols).toEqual(expect.arrayContaining(LAB_FURNITURE));
    for (const row of [ROW_A, ROW_B]) {
      const p = new THREE.Vector3(DESK_X[1], 0.025, row);
      pushOut(p, cols, BODY_R);
      expect(Math.abs(p.z - row)).toBeGreaterThan(0.9); // pushed out of the row
    }
    const aisle = new THREE.Vector3(HERO_X, 0.025, (ROW_A + ROW_B) / 2 - 0.3);
    pushOut(aisle, cols, BODY_R);
    expect(aisle.toArray()).toEqual([HERO_X, 0.025, (ROW_A + ROW_B) / 2 - 0.3]);
    for (const id of ["lab-pc", "classmate"]) {
      const spot = it_(id), p = new THREE.Vector3(...spot.position);
      pushOut(p, cols, BODY_R);
      expect(Math.hypot(p.x - spot.position[0], p.z - spot.position[2])).toBeLessThan(spot.radius! - 0.3);
    }
  });

  it("a new play-through starts with the gate locked again", async () => {
    const { api } = fakeApi();
    chapter2.onInteract?.("lab-pc", api); await flush();
    await chapter2.build(new THREE.Scene());
    chapter2.onInteract?.("gate-friend", api); await flush();
    expect(api.sequence).not.toHaveBeenCalledWith(RIDE);
  });

  it("leaves the classmate to the default dialogue", () => {
    const { api } = fakeApi(), placePlayer = vi.fn();
    expect(chapter2.onInteract?.("classmate", { ...api, placePlayer })).toBeFalsy();
    expect(placePlayer).toHaveBeenCalledWith(DESK_X[1], ROW_B - 1.1, Math.PI); // in front of the desk, out of the shot
  });

  it("the ride is a ≥12 s vlog with the three lines, ending at Simba Falls", () => {
    expect(RIDE.rec).toBe(true);
    expect(RIDE.title).toBe("Shrayash's Vlogs · Way to Simba Falls");
    expect(RIDE.duration).toBeGreaterThanOrEqual(12);
    expect(RIDE.lines!.map((l) => [l.who, l.text])).toEqual([["You", "Hey everyone, welcome back to the channel!"], ["Friend", "Wave for the camera!"], ["You", "Worth every bump on that road."]]);
    expect(RIDE.lines!.every((l) => l.at + 2 < RIDE.duration)).toBe(true);
    expect(fixed(RIDE).every((p) => p[0] > 300)).toBe(true); // off-map, out by the falls
    expect(() => { RIDE.onFrame?.(0); RIDE.onFrame?.(0.5); RIDE.onFrame?.(1); }).not.toThrow(); // riders failed to load: still fine
  });

  it("the Pokhara convocation: a titled scene off-map to the west, in the owner's voice", () => {
    expect(POKHARA.title).toBe("Graduation day · Pokhara");
    expect(POKHARA.rec).toBeFalsy();
    expect(POKHARA.duration).toBeGreaterThanOrEqual(15);
    expect(POKHARA.duration).toBeLessThanOrEqual(21);
    expect(fixed(POKHARA).every((p) => p[0] < -300)).toBe(true);
    expect(POKHARA.lines!.length).toBeGreaterThanOrEqual(1);
    expect(POKHARA.lines!.length).toBeLessThanOrEqual(2);
    expect(POKHARA.lines!.every((l) => l.who === "You" && l.at < POKHARA.duration)).toBe(true);
    expect(POKHARA.lines![0].text).toBe("Pokhara. The whole class, one last time.");
    expect(() => { POKHARA.onFrame?.(0); POKHARA.onFrame?.(1); }).not.toThrow(); // nothing loaded: still fine
  });

  it("casts the convocation: young graduates cheering or clapping, the two friends among them, adults on stage", async () => {
    vi.mocked(loadNpc).mockClear();
    await chapter2.build(new THREE.Scene());
    const name = (u?: string) => u?.replace(/.*\//, "").replace(".glb", "");
    const calls = vi.mocked(loadNpc).mock.calls.slice(0, -TRIP_PEOPLE.length).map(([url, , clip]) => ({ who: name(url)!, clip: name(clip) })); // (the Gangtok locals load last)
    const grads = calls.filter((c) => c.clip === "cheer-two-arms" || c.clip === "clapping");
    for (const n of ["male-05", "male-06", "male-10", "male-15", "female-08", "female-09"]) expect(grads.map((g) => g.who)).toContain(n);
    expect(calls.filter((c) => c.who === "male-32" || c.who === "female-31")).toHaveLength(2); // faculty and guests only
    expect(calls.filter((c) => c.clip === "driving").map((c) => c.who)).toEqual(["male-10", "male-06"]); // the riders still load first
    expect(calls.slice(0, 2).every((c) => c.clip === "driving")).toBe(true);
  });

  it("casts young students and friends: male-10 and male-06 at the gate, female-09 at a lab desk", () => {
    const url = (n: string) => `journey/npcs/${n}.glb`;
    const urls = chapter2.npcs.map((n) => n.url);
    expect(urls).toEqual(expect.arrayContaining(["male-10", "male-06", "female-09", "male-05", "male-15", "female-08"].map(url)));
    const old = chapter2.npcs.filter((n) => n.url === url("male-32") || n.url === url("female-31"));
    expect(old.map((n) => n.url).sort()).toEqual([url("female-31"), url("male-32")]); // staff only: the canteen dai, the librarian
    expect(chapter2.npcs.every((n) => !n.tint)).toBe(true);
    const cm = chapter2.npcs.find((n) => n.url === url("female-09"))!;
    expect(cm.clip).toBe("journey/clips/sitting-writing.glb");
    const [x, , z] = it_("classmate").position;
    expect(Math.hypot(cm.position[0] - x, cm.position[2] - z)).toBeLessThan(2.5);
  });

  it("inside the lab the follow camera never ends up outside the walls (Review Focus 5)", () => {
    const cols = chapter2.colliders!, ray = new THREE.Ray(), hp = new THREE.Vector3();
    const minX = LAB.x - LAB.w / 2 - LAB.t!, maxX = LAB.x + LAB.w / 2 + LAB.t!, minZ = LAB.z - LAB.d / 2 - LAB.t!, maxZ = LAB.z + LAB.d / 2 + LAB.t!;
    const spots = [[LAB.x, LAB.z], [LAB.x - LAB.w / 2 + BODY_R, LAB.z], [LAB.x - LAB.w / 2 + BODY_R, LAB.z - LAB.d / 2 + BODY_R], [LAB.x + 1, LAB.z + LAB.d / 2 - BODY_R]];
    for (const [px, pz] of spots) for (let k = 0; k < 16; k++) for (const pitch of [0.16, 0.7]) {
      const p = new THREE.Vector3(px, 0.02, pz), yaw = (k / 16) * Math.PI * 2;
      const { pos } = followCamera(p, yaw, pitch, 4.4);
      const head = new THREE.Vector3(p.x, p.y + 1.6, p.z), dir = pos.clone().sub(head), len = dir.length();
      ray.set(head, dir.divideScalar(len));
      let best: number | null = null;
      for (const b of cols) if (ray.intersectBox(b, hp)) { const d = hp.distanceTo(head); if (best === null || d < best) best = d; }
      const cam = head.clone().addScaledVector(dir, pullInDistance(best, len));
      const inside = cam.x > minX && cam.x < maxX && cam.z > minZ && cam.z < maxZ && cam.y < LAB.h + LAB.t!;
      const outDoor = cam.x > LAB.x + LAB.w / 2 && Math.abs(cam.z - LAB.z) < 3; // looking in through the open doorway is fine
      expect(inside || outDoor, `spot ${px},${pz} yaw ${k}/16 pitch ${pitch}`).toBe(true);
    }
  });

  it("a character still loading from an earlier visit never joins the new play-through (Review Focus 1)", async () => {
    const pending: ((c: Character) => void)[] = [];
    vi.mocked(loadNpc).mockImplementation(() => new Promise((res) => { pending.push(res); }));
    try {
      const mk = (): Character => ({ root: new THREE.Group(), update: vi.fn(), play() {}, setMotion() {} });
      const s1 = new THREE.Scene(), s2 = new THREE.Scene();
      const b1 = chapter2.build(s1), n = pending.length, b2 = chapter2.build(s2); // left during loading, came back
      expect(pending.length).toBe(2 * n);
      const old = Array.from({ length: n }, mk), neu = Array.from({ length: n }, mk);
      neu.forEach((c, i) => pending[n + i](c)); old.forEach((c, i) => pending[i](c)); // the old loads finish last
      await b1; await b2;
      const inScene = (s: THREE.Scene, c: Character) => { let f = false; s.traverse((o) => { if (o === c.root) f = true; }); return f; };
      const drawn = (c: Character) => { for (let o: THREE.Object3D | null = c.root; o; o = o.parent) if (!o.visible) return false; return true; };
      expect(old.some((c) => inScene(s1, c) || inScene(s2, c))).toBe(false);
      expect(neu.every((c) => inScene(s2, c))).toBe(true);
      // nobody off-map is drawn (or animated) outside their sequence
      chapter2.update!(0, 0.1);
      expect(neu.some(drawn)).toBe(false);
      for (const c of [...old, ...neu]) expect(c.update).not.toHaveBeenCalled();
      const [r1, r2] = neu, cast = neu.slice(2, -TRIP_PEOPLE.length), locals = neu.slice(-TRIP_PEOPLE.length);
      RIDE.onFrame!(0.5);
      expect([r1, r2].every(drawn)).toBe(true);
      expect(cast.some(drawn)).toBe(false);
      chapter2.update!(0, 0.1);
      expect(r1.update).toHaveBeenCalled();
      RIDE.onFrame!(1);
      expect([r1, r2].some(drawn)).toBe(false);
      POKHARA.onFrame!(0.5);
      expect(cast.every(drawn)).toBe(true);
      chapter2.update!(0, 0.1);
      for (const c of cast) expect(c.update).toHaveBeenCalled();
      expect(locals.some(drawn)).toBe(false); // the trip's people: only in Gangtok's shot
      TRIP[1].onFrame!(0.5);
      expect(locals.every(drawn)).toBe(true);
      POKHARA.onFrame!(1); // the end, or a skip: hidden again, straight on to the card
      expect(cast.some(drawn)).toBe(false);
      for (const c of old) expect(c.update).not.toHaveBeenCalled();
    } finally {
      vi.mocked(loadNpc).mockImplementation(() => Promise.reject(new Error("404")));
    }
  });

  it("has its own clearer, higher-contrast morning", () => {
    expect(chapter2.sky?.morning?.dens).toBeLessThan(0.0019);
    expect(chapter2.sky?.morning?.hemi).toBeLessThan(0.75);
  });

  it("keeps the player in the campus and the lab", () => {
    const b = chapter2.bounds;
    expect(b.minX).toBeLessThan(LAB.x - LAB.w / 2 + 1);
    expect(chapter2.spawn.z).toBeLessThan(b.maxZ);
    expect(it_("t-spawn").position[2]).toBeCloseTo(chapter2.spawn.z);
  });
});

describe("off-map shots (draw calls)", () => {
  it("the ride and Pokhara hide the campus (its statics, the NPCs, the player) while they play", async () => {
    expect(RIDE.hideWorld).toBe(true);
    expect(POKHARA.hideWorld).toBe(true);
    const a = { visible: true }, b = { visible: true };
    statics.splice(0, statics.length, a, b);
    await chapter2.build(new THREE.Scene());
    chapter2.showWorld!(false);
    expect([a.visible, b.visible]).toEqual([false, false]);
    chapter2.showWorld!(true);
    expect([a.visible, b.visible]).toEqual([true, true]);
    b.visible = false; // hidden before the shot: it comes back hidden
    chapter2.showWorld!(false); chapter2.showWorld!(true);
    expect([a.visible, b.visible]).toEqual([true, false]);
  });
});

describe("the real vlogs", () => {
  it("the ride plays muted clips of the owner's vlog, the graduation his own photo; the graduation card offers the full videos", async () => {
    const { CLIPS, VLOGS } = await import("../story/vlogs");
    expect(RIDE.clip).toEqual(CLIPS.ride);
    expect(POKHARA.clip).toEqual(CLIPS.graduation); // (no video of that day: his own photo)
    const { GRADUATION } = await import("./ch2");
    const ids = ([] as { id: string }[]).concat(GRADUATION.vlog ?? []).map((v) => v.id);
    expect(ids).toEqual([VLOGS.simbaFalls.id, VLOGS.pokharaCycling.id, VLOGS.ncitWelcome.id]);
  });
});

it("the graduation card carries the owner's photos: the convocation and Simba Falls", async () => {
  const { GRADUATION } = await import("./ch2");
  expect(GRADUATION.photos).toEqual([{ src: "img/journey/graduation.jpg", caption: "Convocation · Pokhara, 2023" }, { src: "img/journey/simba-falls.jpg", caption: "Simba Falls" }]);
});

describe("the NCIT expansion: things to find and do around the campus", () => {
  let mem: Record<string, string> = {};
  beforeEach(async () => {
    mem = {};
    vi.stubGlobal("localStorage", { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await chapter2.build(new THREE.Scene());
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  const NEW = ["expo-vlogs", "my-stall", "hoops", "canteen", "notebook", "class-seat", "hall-mic", "notices"];
  const FIND_IDS = ["find-usb", "find-sketch", "find-cat", "find-ball", "find-key"];

  it("all of it is optional: the objectives (and so the markers) are still the lab, the gate and the classmate", () => {
    expect(chapter2.objectives.map((o) => [o.id, o.target])).toEqual([["lab", "lab-pc"], ["ride", "gate-friend"], ["classmate", "classmate"]]);
    for (const id of [...NEW, ...FIND_IDS]) expect(it_(id), id).toBeDefined();
    for (const id of [...NEW, ...FIND_IDS]) expect(it_(id).completes, id).toBeUndefined();
    for (const id of FIND_IDS) expect(it_(id).auto, id).toBe(true); // walk up to it: found
  });

  it("the expo: 'Watch the NEXT expo vlogs' opens Parts 1-4, as often as you like", async () => {
    const { VLOGS } = await import("../story/vlogs");
    const { api } = fakeApi();
    expect(it_("expo-vlogs").label).toBe("Watch the NEXT expo vlogs");
    expect(chapter2.onInteract?.("expo-vlogs", api)).toBe(true);
    chapter2.onInteract?.("expo-vlogs", api);
    await flush();
    expect(api.moment).toHaveBeenCalledTimes(2);
    const m = api.moment.mock.calls[0][0] as unknown as { vlog: { id: string }[] };
    expect(m.vlog.map((v) => v.id)).toEqual([VLOGS.next1, VLOGS.next2, VLOGS.next3, VLOGS.next4].map((v) => v.id));
    expect(api.complete).not.toHaveBeenCalled();
  });

  it("your stall: empty until the lab's game exists; then a visitor asks and you hand over the square that jumps (it completes nothing)", async () => {
    const { api, log } = fakeApi();
    expect(chapter2.onInteract?.("my-stall", api)).toBe(true); // before the lab: nothing to show yet
    await flush();
    expect(log).toEqual([expect.stringMatching(/^thought:.*lab/i)]);
    chapter2.onInteract?.("lab-pc", api); await flush(); // the lab's game is done
    log.length = 0; api.complete.mockClear();
    expect(chapter2.onInteract?.("my-stall", api)).toBe(true);
    await flush();
    expect(log[0]).toMatch(/^dialogue:/);
    expect(log).toContain("miniGame");
    expect(api.complete).not.toHaveBeenCalled();
  });

  it("the court: free throws until you quit, any number of times", async () => {
    const { api, log } = fakeApi(false);
    expect(it_("hoops").label).toBe("Shoot some hoops");
    chapter2.onInteract?.("hoops", api); await flush();
    chapter2.onInteract?.("hoops", api); await flush();
    expect(log.filter((l) => l === "miniGame:hoops")).toHaveLength(2);
    expect(api.complete).not.toHaveBeenCalled();
  });

  it("the futsal goal's penalty shoot-out and the Phewa boats: mini games until you quit, any number of times", async () => {
    const { api, log } = fakeApi(false);
    chapter2.onInteract?.("penalty", api); await flush(); chapter2.onInteract?.("penalty", api); await flush();
    expect(log.filter((l) => l === "miniGame:penalty")).toHaveLength(2);
    chapter2.onInteract?.("boat", api); await flush();
    expect(log.filter((l) => l === "miniGame:boat")).toHaveLength(1);
    expect(api.complete).not.toHaveBeenCalled();
  });

  it("the canteen counter: the dai, then a funny line in your own voice", () => {
    const d = it_("canteen").dialogue!;
    expect(d.length).toBeGreaterThanOrEqual(2);
    expect(d.at(-1)!.who).toBe("You");
    expect(chapter2.onInteract?.("canteen", fakeApi().api)).toBeFalsy(); // the default dialogue
  });

  it("the library: the notebook where your first game idea lives is a thought; the notice board too", () => {
    const { api } = fakeApi();
    expect(it_("notebook").label).toMatch(/notebook/i);
    expect(chapter2.onInteract?.("notebook", api)).toBe(true);
    expect(api.thought).toHaveBeenLastCalledWith(expect.stringMatching(/game/i));
    expect(chapter2.onInteract?.("notices", api)).toBe(true);
    expect(api.thought).toHaveBeenLastCalledWith(expect.stringMatching(/USB/));
  });

  it("five hidden finds: each counts once with a 'Found n/5' toast and a thought, and stays found on the next visit", async () => {
    const { api, log } = fakeApi();
    for (const id of FIND_IDS) expect(chapter2.onInteract?.(id, api), id).toBe(true);
    const toasts = log.filter((l) => l.startsWith("toast:"));
    expect(toasts.map((t) => t.replace(/ ·.*/, ""))).toEqual([1, 2, 3, 4, 5].map((n) => `toast:Found ${n}/5`));
    expect(api.thought).toHaveBeenCalledTimes(5);
    log.length = 0;
    chapter2.onInteract?.("find-usb", api); // again: nothing
    expect(log).toEqual([]);
    await chapter2.build(new THREE.Scene()); // a new visit
    chapter2.onInteract?.("find-key", api);
    expect(log).toEqual([]);
    expect(JSON.parse(mem["journey-finds"])["2"]).toHaveLength(5);
    expect(api.complete).not.toHaveBeenCalled();
  });

  it("a find on a later visit carries on the count", async () => {
    const { api, log } = fakeApi();
    chapter2.onInteract?.("find-usb", api); chapter2.onInteract?.("find-cat", api);
    await chapter2.build(new THREE.Scene());
    log.length = 0;
    chapter2.onInteract?.("find-ball", api);
    expect(log[0]).toMatch(/^toast:Found 3\/5 · /);
  });

  it("each find's spot is where the scene puts it", () => {
    for (const [k, p] of Object.entries(FINDS)) {
      const it = it_(`find-${k}`);
      expect(Math.hypot(it.position[0] - p[0], it.position[2] - p[2]), k).toBeLessThan(0.01);
    }
  });

  it("the expo's big screen: its muted clip of NEXT Part 1 loads only within ~8 m", async () => {
    const { CLIPS } = await import("../story/vlogs");
    const at = (dx: number, dz: number) => chapter2.ambientClip!(new THREE.Vector3(SCREEN[0] + dx, 0.025, SCREEN[2] + dz));
    expect(chapter2.ambientClip!(chapter2.spawn)).toBeNull();
    expect(at(0, -2)).toBe(CLIPS.next);
    expect(at(0, -7.5)).toBe(CLIPS.next);
    expect(at(0, -8.5)).toBeNull();
    expect(at(6, -6)).toBeNull();
  });

  it("the bounds take in the new south lawn; every new spot is inside them", () => {
    const b = chapter2.bounds;
    expect(b.maxZ).toBeGreaterThan(40);
    for (const id of [...NEW, ...FIND_IDS]) {
      const [x, , z] = it_(id).position, r = it_(id).radius ?? 2.2;
      expect(x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ, id).toBe(true);
    }
  });

  it("walkable: from the spawn the body reaches every interactable, new and old, round the furniture (colliders)", () => {
    const cols = chapter2.colliders!, b = chapter2.bounds, h = 0.2;
    const free = (x: number, z: number) => { const p = new THREE.Vector3(x, 0.025, z); pushOut(p, cols, BODY_R); return Math.hypot(p.x - x, p.z - z) < 1e-6; };
    const nx = Math.floor((b.maxX - b.minX) / h) + 1, nz = Math.floor((b.maxZ - b.minZ) / h) + 1, seen = new Uint8Array(nx * nz);
    const ix = (x: number) => Math.round((x - b.minX) / h), iz = (z: number) => Math.round((z - b.minZ) / h);
    const q = [ix(chapter2.spawn.x) + iz(chapter2.spawn.z) * nx]; seen[q[0]] = 1;
    while (q.length) {
      const c = q.pop()!, cx = c % nx, cz = (c - cx) / nx;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = cx + dx, z = cz + dz, k = x + z * nx;
        if (x < 0 || z < 0 || x >= nx || z >= nz || seen[k]) continue;
        if (!free(b.minX + x * h, b.minZ + z * h)) { seen[k] = 2; continue; }
        seen[k] = 1; q.push(k);
      }
    }
    for (const it of chapter2.interactables.filter((i) => i.label || i.id.startsWith("find-"))) {
      const r = (it.radius ?? 2.2) - 0.15;
      let ok = false;
      for (let x = ix(it.position[0] - r); x <= ix(it.position[0] + r) && !ok; x++) for (let z = iz(it.position[2] - r); z <= iz(it.position[2] + r) && !ok; z++) {
        if (x < 0 || z < 0 || x >= nx || z >= nz || seen[x + z * nx] !== 1) continue;
        ok = Math.hypot(b.minX + x * h - it.position[0], b.minZ + z * h - it.position[2]) < r;
      }
      expect(ok, `${it.id} reachable`).toBe(true);
    }
  });

  it("casts young students at the expo and in the canteen, the older models as the canteen dai and the librarian", () => {
    const url = (n: string) => `journey/npcs/${n}.glb`, young = ["male-05", "male-06", "male-10", "male-15", "female-08", "female-09"].map(url);
    const inBox = (n: { position: [number, number, number] }, a: { x0: number; x1: number; z0: number; z1: number }) => n.position[0] >= a.x0 - 1 && n.position[0] <= a.x1 + 1 && n.position[2] >= a.z0 - 1 && n.position[2] <= a.z1 + 1;
    const expo = chapter2.npcs.filter((n) => inBox(n, EXPO));
    expect(expo.length).toBeGreaterThanOrEqual(2);
    expect(expo.length).toBeLessThanOrEqual(3);
    expect(expo.every((n) => young.includes(n.url))).toBe(true);
    const dai = chapter2.npcs.find((n) => n.url === url("male-32"))!, lib = chapter2.npcs.find((n) => n.url === url("female-31"))!;
    expect(inBox(dai, CANTEEN)).toBe(true);
    expect(inBox(lib, LIBRARY)).toBe(true);
    const canteen = chapter2.npcs.filter((n) => inBox(n, CANTEEN) && n !== dai);
    expect(canteen.length).toBeGreaterThanOrEqual(1);
    expect(canteen.every((n) => young.includes(n.url) && /sitting/.test(n.clip ?? ""))).toBe(true);
    expect(chapter2.npcs.every((n) => !n.tint)).toBe(true);
  });
});

describe("the Sikkim and Darjeeling trip (the end of Ch.2)", () => {
  beforeEach(async () => { vi.spyOn(console, "warn").mockImplementation(() => {}); vi.useFakeTimers(); await chapter2.build(new THREE.Scene()); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
  const visible = () => Object.entries(tripRoots).filter(([, r]) => r.visible).map(([k]) => k);

  it("four short vignettes, 30-40 s in all, each titled, off-map, in the owner's voice, one group (Skip trip)", () => {
    expect(TRIP.map((v) => v.title)).toEqual(["Tsomgo Lake · Sikkim", "Gangtok at night", "Batasia Loop · Darjeeling", "Tiger Hill sunrise"]);
    for (const v of TRIP) {
      expect(v.duration).toBeGreaterThanOrEqual(7); expect(v.duration).toBeLessThanOrEqual(10);
      expect(v.group).toBe("trip");
      expect(v.hideWorld).toBe(true);
      expect(v.lines).toHaveLength(1);
      expect(v.lines![0].who).toBe("You");
      expect(v.lines![0].at).toBeLessThan(v.duration - 3); // time to read it
      expect(fixed(v).length).toBeGreaterThan(0); expect(fixed(v).every((p) => p[2] > 600)).toBe(true); // far off-map, south of the campus
    }
    const total = TRIP.reduce((a, v) => a + v.duration, 0);
    expect(total).toBeGreaterThanOrEqual(30); expect(total).toBeLessThanOrEqual(40);
  });

  it("each vignette plays its own real vlog, muted, in the corner", async () => {
    const { VLOGS } = await import("../story/vlogs");
    const { CLIPS } = await import("../story/vlogs");
    expect(TRIP.map((v) => v.clip)).toEqual([CLIPS.tsomgo, CLIPS.gangtok, CLIPS.batasia, CLIPS.tigerHill]);
    expect([CLIPS.tsomgo.id, CLIPS.gangtok.id, CLIPS.batasia.id, CLIPS.tigerHill.id]).toEqual([VLOGS.tsomgoLake.id, VLOGS.gangtokNight.id, VLOGS.darjeelingViews.id, VLOGS.darjeelingViews.id]);
  });

  it("the card: Sikkim & Darjeeling, 4 real vlogs, two polaroids (Tsomgo and Tiger Hill)", async () => {
    const { VLOGS, localThumb } = await import("../story/vlogs");
    expect(TRIP_CARD.title).toBe("Sikkim & Darjeeling");
    expect(([] as { id: string; label: string }[]).concat(TRIP_CARD.vlog ?? []).map((v) => [v.id, v.label])).toEqual([
      [VLOGS.tsomgoLake.id, "Tsomgo Lake · Sikkim"], [VLOGS.gangtokNight.id, "Gangtok at night"], [VLOGS.darjeelingZoo.id, "Darjeeling Zoo"], [VLOGS.darjeelingViews.id, "Tiger Hill & Batasia Loop"],
    ]);
    expect(TRIP_CARD.photos!.map((p) => p.src)).toEqual([localThumb(VLOGS.tsomgoLake.id), localThumb(VLOGS.darjeelingViews.id)]);
    expect(VLOGS.tsomgoLake.title).toBe("Tsomgo Lake | Changu Lake | Sikkim | Changu Ropeway");
  });

  it("each set shows only during its own shot, then the player's own light again", async () => {
    const { api } = fakeApi();
    expect(visible()).toEqual([]);
    const order: string[] = [];
    api.sequence.mockImplementation(async (s: unknown) => { const v = s as (typeof TRIP)[number]; v.onFrame?.(0); v.onFrame?.(0.5); order.push(visible().join()); v.onFrame?.(1); order.push(visible().join()); });
    chapter2.onInteract?.("lab-pc", api); await flush();
    chapter2.onInteract?.("gate-friend", api); await vi.advanceTimersByTimeAsync(5000);
    expect(order.slice(6)).toEqual(["tsomgo", "tsomgo", "gangtok", "gangtok", "batasia", "batasia", "tiger", "tiger"]); // the last frame holds (no flash between shots)
    expect(visible()).toEqual([]); // and all gone after the trip
    expect(api.restoreTime).toHaveBeenCalledTimes(1); // then the player's own time again
  });

  it("a skipped trip (every shot only gets its last frame) still hides the sets and lands on the card", async () => {
    const { api, log } = fakeApi();
    api.sequence.mockImplementation(async (s: unknown) => { (s as (typeof TRIP)[number]).onFrame?.(1); });
    chapter2.onInteract?.("lab-pc", api); await flush();
    chapter2.onInteract?.("gate-friend", api); await vi.advanceTimersByTimeAsync(5000);
    expect(visible()).toEqual([]);
    expect(log.slice(-2)).toEqual(["moment:Sikkim & Darjeeling", "complete:ride"]);
    expect(api.setTime).not.toHaveBeenCalled(); // never lit for a shot that never played
  });

  it("each stop has its own light and air: night for Gangtok, dawn for Tiger Hill, near-clear at altitude, a light mist at Batasia", async () => {
    const { TRIP_AIR } = await import("./ch2-trip");
    const lit: [string, { dens?: number; fog?: number } | undefined][] = [], hero = new Proxy({ light: (n: string, o?: object) => lit.push([n, o]) }, { get: (t, k) => (k in t ? t[k as "light"] : () => {}) }) as unknown as import("./types").Hero;
    for (const v of TRIP) v.shots![0].start!(hero);
    expect(lit.map((l) => l[0])).toEqual(["morning", "dusk", "morning", "golden"]);
    expect(lit[0][1]).toMatchObject({ dens: TRIP_AIR.tsomgo!.dens, fog: TRIP_AIR.tsomgo!.fog }); expect(lit[1][1]).toBeUndefined(); expect(lit[2][1]).toMatchObject({ dens: TRIP_AIR.batasia!.dens });
    expect(TRIP_AIR.tsomgo!.dens).toBeLessThan(0.0006); expect(TRIP_AIR.tiger!.dens).toBeLessThan(0.0006); expect(TRIP_AIR.gangtok).toBeNull();
  });
});
