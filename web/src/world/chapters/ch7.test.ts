import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import * as THREE from "three";

// the scenery needs a browser (canvas signs); the chapter logic does not
const sets = vi.hoisted(() => ({ plane: [] as unknown[], serving: [] as string[] }));
vi.mock("./ch7-scene", async (orig) => ({
  ...(await orig<typeof import("./ch7-scene")>()),
  buildHall: (scene: THREE.Scene) => { scene.add(new THREE.Group()); return { setServing: (t: unknown, w: unknown = "") => sets.serving.push(`${t}:${w}`) }; },
  buildSets: (scene: THREE.Scene) => {
    const g = Object.fromEntries(["home", "tia", "sky", "ocean", "usa"].map((k) => { const x = new THREE.Group(); x.visible = false; scene.add(x); return [k, x]; }));
    return { ...g, plane: new THREE.Group(), placePlane: (at: unknown) => sets.plane.push(at) };
  },
}));
vi.mock("./ch6-scene", async (orig) => ({
  ...(await orig<typeof import("./ch6-scene")>()),
  buildStudio: (scene: THREE.Scene) => { scene.add(new THREE.Group(), new THREE.PointLight()); return { update() {}, grey() {}, setSaturation() {}, setGlow() {}, collect() {}, key() {}, dim() {} }; },
}));
vi.mock("./ch7-lounge", async (orig) => ({
  ...(await orig<typeof import("./ch7-lounge")>()),
  buildLounge: (scene: THREE.Scene) => { const group = new THREE.Group(); scene.add(group); group.visible = false; return { group, colliders: [new THREE.Box3()], send() {}, step() {}, take: () => true }; },
}));
vi.mock("./ch7-cabin", async (orig) => ({
  ...(await orig<typeof import("./ch7-cabin")>()),
  buildCabin: (scene: THREE.Scene) => { const group = new THREE.Group(); group.visible = false; scene.add(group); return { group, view() {}, tick() {}, cove() {}, ahead() {} }; },
  rearWindow: () => new THREE.Group(),
}));
vi.mock("../engine/characters", () => ({ loadNpc: vi.fn(() => Promise.reject(new Error("404"))), loadAvatarActor: vi.fn(() => Promise.reject(new Error("404"))), loadPlayer: vi.fn(async () => ({})) }));

import { chapter7, quizPhase, TOKEN, STEP, WAIT_THOUGHTS, GOODBYES, DM_GOODBYE, HOME_GOODBYE, AIRPORT, AWAY_WE_GO, ARRIVAL, NUMBER, VERDICT, APPROVED, TAKEOFF_CARD } from "./ch7";
import { sizeFor, SIZES } from "./ch7-film";
import { HALL, HALL_FURNITURE, COUNTER_Z, MY_WINDOW, AT_WINDOW, BOARD, INTERVIEW } from "./ch7-scene";
import { followCamera } from "../engine/camera";
import { loadNpc } from "../engine/characters";
import { blocks } from "../engine/walk";
import { pushOut, BODY_R } from "../engine/camera";
import { roomBoxes } from "../engine/kit";
import { CHAPTERS } from "../story/chapters";
import { VLOGS } from "../story/vlogs";
import type { ChapterApi, Hero, SequenceSpec } from "./types";

const it_ = (id: string) => chapter7.interactables.find((i) => i.id === id)!;
const fakeApi = (pass = true) => {
  const log: string[] = [];
  const api = {
    complete: vi.fn((id: string) => { log.push(`complete:${id}`); }),
    moment: vi.fn(async (m: { title: string }) => { log.push(`moment:${m.title}`); }),
    sequence: vi.fn(async (s: unknown) => { log.push(`sequence:${(s as { title?: string }).title}`); }),
    thought: vi.fn((t: string) => { log.push(`thought:${t}`); }),
    dialogue: vi.fn(async (lines: { who: string; text: string; shot?: { on?(): void } }[]) => { log.push(`dialogue:${lines[0].who}`); lines.forEach((l) => l.shot?.on?.()); }),
    setTime: vi.fn(), restoreTime: vi.fn(), placePlayer: vi.fn(),
    toast: vi.fn((t: string) => { log.push(`toast:${t}`); }),
    miniGame: vi.fn(async (kind?: string) => { log.push(`miniGame:${kind}`); return pass; }),
  };
  return { api: api as unknown as ChapterApi & typeof api, log };
};
const flush = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
vi.stubGlobal("innerWidth", 1600); vi.stubGlobal("innerHeight", 900);
/** Arrive (the spawn's auto spot), then take the "Skip the wait" prompt: your token is called. */
const called = (api: ChapterApi, log?: string[]) => { chapter7.onInteract?.("t-spawn", api); chapter7.onInteract?.("skip-wait", api); if (log) log.length = 0; };
/** Through the terminal: a ticket, the bag on the belt, the bag off it, the gate. */
const through = async (api: ChapterApi) => { for (const id of ["check-in", "bag-drop", "bag-pick", "board"]) { chapter7.onInteract?.(id, api); await flush(); } };
let scene: THREE.Scene;

describe("chapter 7: Take-off", () => {
  beforeEach(async () => { vi.spyOn(console, "warn").mockImplementation(() => {}); scene = new THREE.Scene(); await chapter7.build(scene); });
  afterEach(() => vi.restoreAllMocks());

  it("is available, in the suit era, with the interview then the goodbyes", () => {
    expect(chapter7.id).toBe(7);
    expect(CHAPTERS[6]).toMatchObject({ id: 7, en: "Take-off", era: "me", available: true });
    expect(chapter7.objectives.map((o) => [o.id, o.target])).toEqual([["wait", undefined], ["interview", "window"], ["fly", undefined]]);
    expect(chapter7.objectives[1].text).toBe("Your turn: window 2");
  });

  it("at the window: the officer, then the quiz; a fail lets you try again, and completes nothing", async () => {
    const { api, log } = fakeApi(false);
    called(api, log);
    expect(chapter7.onInteract?.("window", api)).toBe(true);
    await flush();
    expect(log).toEqual(["dialogue:Officer", "miniGame:quiz", expect.stringMatching(/^thought:/)]);
    expect(api.complete).not.toHaveBeenCalledWith("interview");
    log.length = 0;
    chapter7.onInteract?.("window", api); await flush();
    expect(log).toContain("miniGame:quiz"); // a retry at the window
  });

  it("approved: the card, then the goodbyes (studio, home, boarding, take-off), the Kathmandu → USA card, complete", async () => {
    const { api, log } = fakeApi(true);
    called(api, log);
    chapter7.onInteract?.("window", api); await flush();
    chapter7.onInteract?.("window", api); // pressing E again mid-way does nothing
    await flush();
    expect(log).toEqual([
      "dialogue:Officer", "miniGame:quiz", `sequence:${VERDICT.title}`, "dialogue:Officer",
      "moment:Visa approved 🎓", "complete:interview",
      ...GOODBYES.slice(0, 3).map((s) => `sequence:${s.title}`),
      "toast:", "thought:", // the hall's token pill and line cleared
      "moment:Departures", // the departure lounge: yours until you board
    ]);
    expect(it_("check-in").radius).toBeGreaterThan(0); expect(it_("board").radius).toBe(0); expect(chapter7.bounds.maxZ).toBeLessThan(-30); // in the terminal now
    chapter7.onInteract?.("board", api); await flush(); // not without a ticket
    expect(log).not.toContain(`sequence:${AWAY_WE_GO.title}`);
    for (const id of ["check-in", "bag-drop", "bag-pick"]) { chapter7.onInteract?.(id, api); await flush(); }
    expect(it_("board").radius).toBeGreaterThan(0); expect(chapter7.markerTarget?.("fly")).toEqual(it_("board").position);
    log.length = 0;
    chapter7.onInteract?.("board", api); await flush();
    expect(log).toEqual([...GOODBYES.slice(3).map((s) => `sequence:${s.title}`), "moment:Kathmandu → USA", "complete:fly"]);
    expect(it_("board").radius).toBe(0); expect(chapter7.bounds.maxZ).toBeLessThan(10); // back to the hall's bounds
  });

  it("the departure lounge: duty free to browse (item after item), the window seat's view", async () => {
    const { api, log } = fakeApi(true);
    called(api, log);
    chapter7.onInteract?.("window", api); await flush();
    chapter7.onInteract?.("duty-free", api); chapter7.onInteract?.("duty-free", api);
    expect(log.filter((l) => l.startsWith("toast:Duty free"))).toHaveLength(2);
    chapter7.onInteract?.("window-seat", api);
    expect(chapter7.shot?.(new THREE.Vector3())).not.toBeNull();
    const held = chapter7.drive!(0.016, {} as never, api)!.seat, up = it_("window-seat"); // "Get up" is in reach from the chair
    expect(Math.hypot(held.x - up.position[0], held.z - up.position[2])).toBeLessThan(up.radius!);
    chapter7.onInteract?.("window-seat", api);
    expect(chapter7.shot?.(new THREE.Vector3())).toBeNull();
    await through(api);
    expect(log).toContain("complete:fly");
  });

  it("the goodbyes and the flight: one skippable group, off-map, a minute and a half; Crossing Continents from the airport on; the words as they always were", () => {
    expect(GOODBYES).toEqual([DM_GOODBYE, HOME_GOODBYE, AIRPORT, AWAY_WE_GO, ARRIVAL]);
    for (const s of GOODBYES) { expect(s).toMatchObject({ group: "goodbye", hideWorld: true }); expect((s.lines ?? []).every((l) => l.who === "You" && l.at + (l.for ?? 0) <= s.duration)).toBe(true); }
    const total = GOODBYES.reduce((a, s) => a + s.duration, 0); expect(total).toBeGreaterThanOrEqual(80); expect(total).toBeLessThanOrEqual(110);
    for (const s of [AIRPORT, AWAY_WE_GO]) expect(s.clip).toMatchObject({ id: VLOGS.nepalToUsa.id });
    expect(GOODBYES.flatMap((s) => s.lines!.map((l) => l.text))).toEqual(["One launch, one yeti, a lot of chiya. I'll miss you all.", "I'll call every Sunday. And yes, I packed the achar.", "Don't cry. I'll be back, with stories.", "Everything I'd built so far started in that city. Now it was time to see how far it could go.", "Hello, America."]);
    expect(APPROVED.title).toBe("Visa approved 🎓");
    expect(([] as { id: string }[]).concat(TAKEOFF_CARD.vlog ?? []).map((v) => v.id)).toEqual([VLOGS.nepalToUsa.id]);
  });

  it("each set shows only in its own shot, in its own light; then the hall and the player's own time; the plane rolls and climbs", async () => {
    const shown = () => scene.children.filter((o) => o.visible), before = shown();
    const { api } = fakeApi(true), counts: number[] = [], lights: string[] = [];
    const h = new Proxy({ pos: new THREE.Vector3(), head: () => new THREE.Vector3(0, 1.6, 0), light: (t: string) => { lights.push(t); } }, { get: (t, k) => (k in t ? t[k as keyof typeof t] : () => undefined) }) as unknown as Hero;
    api.sequence.mockImplementation(async (s: unknown) => { const f = s as SequenceSpec; for (const x of f.shots!) { x.start?.(h); x.play?.(0.5, 1 / 60, h); if (f.hideWorld) counts.push(shown().filter((o) => !before.includes(o)).length); } f.finish?.(h); });
    called(api);
    chapter7.onInteract?.("window", api); await flush();
    await through(api);
    expect(counts.length).toBe(GOODBYES.reduce((a, s) => a + s.shots!.length, 0)); expect(counts.every((n) => n >= 1 && n <= 3)).toBe(true); // one set at a time (the studio: its group, its cast, its light)
    expect(shown()).toEqual(before); // all hidden again after the trip
    expect(new Set(lights)).toEqual(new Set(["morning", "golden", "dusk"])); // home's morning, the airport's evening, a night over the ocean
    expect(api.setTime.mock.calls.map((c) => (c as unknown[])[0])).toEqual(["golden"]); expect(api.restoreTime).toHaveBeenCalledTimes(1); // the terminal; then the player's own time
    expect(sets.plane.filter((p) => p !== null).length).toBeGreaterThan(0);
  });

  it("the backpack: not in the hall or on the last day at work; from home to the plane, except while it is in the scanner", async () => {
    const { api } = fakeApi(true), worn: Record<string, boolean> = {}, bag = () => chapter7.bag!(0, 0);
    api.sequence.mockImplementation(async (s: unknown) => { worn[(s as SequenceSpec).title ?? "hall"] = bag(); });
    called(api); chapter7.onInteract?.("window", api); await flush();
    expect(worn).toEqual({ hall: false, [DM_GOODBYE.title!]: false, [HOME_GOODBYE.title!]: true, [AIRPORT.title!]: true }); expect(bag()).toBe(true);
    chapter7.onInteract?.("check-in", api); await flush(); chapter7.onInteract?.("bag-drop", api); expect(bag()).toBe(false);
    chapter7.onInteract?.("bag-pick", api); expect(bag()).toBe(true); chapter7.onInteract?.("board", api); await flush(); expect(bag()).toBe(false);
  });

  it("a skipped run of goodbyes still lands on the card, and lights only the terminal", async () => {
    const { api, log } = fakeApi(true);
    called(api);
    chapter7.onInteract?.("window", api); await flush();
    await through(api);
    expect(log.slice(-2)).toEqual(["moment:Kathmandu → USA", "complete:fly"]);
    expect(api.setTime).toHaveBeenCalledTimes(1); // the terminal's evening
    expect(api.restoreTime).toHaveBeenCalledTimes(1);
  });

  it("the take-off: the plane accelerates down the runway, lifts off, and climbs", async () => {
    const { takeoffAt } = await import("./ch7-scene");
    const a = takeoffAt(0), b = takeoffAt(2.5), c = takeoffAt(7);
    expect(b.x - a.x).toBeGreaterThan(0); expect(b.y).toBe(0);
    expect(c.x - b.x).toBeGreaterThan(b.x - a.x); // faster
    expect(c.y).toBeGreaterThan(40);
    expect(c.pitch).toBeGreaterThan(0.1);
  });

  it("casting: officers (older models) behind the glass, applicants of all ages at windows 1 and 3, on the chairs, in the queue", () => {
    const url = (n: string) => `journey/npcs/${n}.glb`, older = [url("male-32"), url("female-31")];
    const behind = chapter7.npcs.filter((n) => n.position[2] < COUNTER_Z), front = chapter7.npcs.filter((n) => n.position[2] > COUNTER_Z);
    expect(behind.every((n) => older.includes(n.url) && Math.abs(n.rotationY - Math.PI) < 1e-6)).toBe(true); // facing the applicants
    for (const k of [0, 2]) {
      const { officer, applicant } = AT_WINDOW(k);
      expect(chapter7.npcs.some((n) => n.position.every((v, i) => Math.abs(v - officer[i]) < 1e-6))).toBe(true);
      expect(chapter7.npcs.some((n) => n.position.every((v, i) => Math.abs(v - applicant[i]) < 1e-6))).toBe(true);
    }
    expect(front.filter((n) => /sitting/.test(n.clip ?? "")).length).toBeGreaterThanOrEqual(4); // waiting on the chairs
    expect(chapter7.npcs.length + 1).toBeGreaterThanOrEqual(10); // + your officer, loaded by the chapter
    expect(chapter7.npcs.every((n) => !n.tint || n.position[2] < COUNTER_Z)).toBe(true); // only the officers are re-dressed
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
    called(fakeApi().api); // window 2 opens
    const w = it_("window"), r = w.radius! - 0.15;
    let ok = false;
    for (let k = 0; k < seen.length && !ok; k++) if (seen[k] === 1) { const x = b.minX + (k % nx) * h, z = b.minZ + Math.floor(k / nx) * h; ok = Math.hypot(x - w.position[0], z - w.position[2]) < r; }
    expect(ok).toBe(true);
    expect(Math.abs(w.position[0] - MY_WINDOW)).toBeLessThan(0.01); // window 2
  });

  it("waiting for your turn: the opening (the numbers hold still), then token 27; the display serves 24, 25, 26 (a chime, a toast, a thought each), then calls 27 to window 2", async () => {
    const { api, log } = fakeApi();
    sets.serving.length = 0;
    expect(chapter7.onInteract?.("t-spawn", api)).toBe(true);
    for (let t = 0; t < 2 * STEP; t += 0.25) chapter7.update!(0, 0.25);
    expect(sets.serving).toEqual([]); await flush(); // held while the opening plays
    expect(api.sequence).toHaveBeenCalledWith(NUMBER); expect(NUMBER.lines![0].text).toBe("Token 27. Now serving 24. Three to go.");
    expect(log.at(-1)).toBe(`toast:Your token: ${TOKEN}`);
    log.length = 0;
    chapter7.update!(0, 0.016);
    expect(sets.serving).toEqual(["24:3"]);
    for (let t = 0; t < STEP; t += 0.25) chapter7.update!(0, 0.25);
    expect(sets.serving.at(-1)).toBe("25:1");
    expect(log).toEqual(["toast:Now serving 25", `thought:${WAIT_THOUGHTS[0]}`]);
    expect(it_("skip-wait")).toMatchObject({ label: "Skip the wait" }); // after the first number
    expect(it_("window").radius).toBe(0);
    for (let t = 0; t < STEP; t += 0.25) chapter7.update!(0, 0.25);
    expect(sets.serving.at(-1)).toBe("26:3");
    expect(log).toContain(`thought:${WAIT_THOUGHTS[1]}`);
    expect(api.complete).not.toHaveBeenCalled();
    for (let t = 0; t < STEP; t += 0.25) chapter7.update!(0, 0.25);
    expect(sets.serving.at(-1)).toBe("27:2");
    expect(log).toContain("toast:Token 27 · Window 2");
    expect(api.complete).toHaveBeenCalledWith("wait");
    expect(it_("window")).toMatchObject({ label: "Go to window 2 for your interview", radius: 1.5 });
    expect(it_("skip-wait").radius).toBe(0);
  });

  it("window 2 is shut until your token is called; Skip the wait calls it at once", async () => {
    const { api, log } = fakeApi();
    chapter7.onInteract?.("t-spawn", api); await flush(); log.length = 0;
    expect(it_("window").radius).toBe(0); // no prompt, no reach
    expect(chapter7.onInteract?.("window", api)).toBe(true);
    await flush();
    expect(api.miniGame).not.toHaveBeenCalled();
    expect(chapter7.onInteract?.("skip-wait", api)).toBe(true);
    expect(api.complete).toHaveBeenCalledWith("wait");
    chapter7.onInteract?.("window", api); await flush();
    expect(api.miniGame).toHaveBeenCalledWith("quiz");
    expect(api.placePlayer).toHaveBeenCalled(); // at the counter, with the officer in view
  });

  it("the glass and the counter are one solid collider, full height: nobody walks through to the officers", () => {
    const counter = HALL_FURNITURE[0];
    expect(counter.max.z).toBeGreaterThanOrEqual(COUNTER_Z);
    expect(counter.max.y).toBeGreaterThanOrEqual(2.6); // the glass's top
    expect(counter.min.x).toBeLessThanOrEqual(HALL.x - HALL.w / 2); expect(counter.max.x).toBeGreaterThanOrEqual(HALL.x + HALL.w / 2);
    expect(blocks(chapter7, MY_WINDOW - 1, COUNTER_Z - 1.2, MY_WINDOW + 1, COUNTER_Z - 0.1)).toBe(true);
  });

  it("your officer talks while a question is up and listens between (the quiz screen's phases)", async () => {
    const officers: { play: ReturnType<typeof vi.fn> }[] = [];
    vi.mocked(loadNpc).mockImplementation(async (url: string) => {
      const c = { root: new THREE.Group(), play: vi.fn(), setMotion() {}, update() {} };
      if (url.includes("male-10")) officers.push(c);
      return c as never;
    });
    try {
      await chapter7.build(new THREE.Scene());
      const mine = officers.find((o) => (o as unknown as { root: THREE.Group }).root.position.distanceTo(new THREE.Vector3(...AT_WINDOW(1).officer)) < 1e-6)!;
      expect(mine).toBeDefined();
      mine.play.mockClear();
      quizPhase(true); expect(mine.play).toHaveBeenLastCalledWith("talk");
      quizPhase(false); expect(mine.play).toHaveBeenLastCalledWith("idle");
      const { api } = fakeApi(true);
      called(api);
      mine.play.mockClear();
      chapter7.onInteract?.("window", api); await flush();
      expect(mine.play.mock.calls.map((c) => c[0])).toEqual(["talk", "listen", "idle", "talk", "listen", "idle"]); // his hello, yours, the quiz ends, approval, your thanks, the card
    } finally {
      vi.mocked(loadNpc).mockImplementation(() => Promise.reject(new Error("404")));
    }
  });

  it("the opening shot: the camera starts inside the hall, nothing between it and you, and a clear view of the token board", () => {
    const { pos } = followCamera(chapter7.spawn, 0, 0.16, 4.4); // the game's opening camera (yaw 0: facing the windows)
    const [x0, x1, z0, z1] = [HALL.x - HALL.w / 2, HALL.x + HALL.w / 2, HALL.z - HALL.d / 2, HALL.z + HALL.d / 2];
    expect(pos.x > x0 + 0.3 && pos.x < x1 - 0.3 && pos.z > z0 + 0.3 && pos.z < z1 - 0.3 && pos.y < HALL.h - 0.2).toBe(true);
    const clear = (a: THREE.Vector3, b: THREE.Vector3) => {
      const d = b.clone().sub(a), len = d.length(), ray = new THREE.Ray(a, d.normalize()), hit = new THREE.Vector3();
      return chapter7.colliders!.every((box) => { const h = ray.intersectBox(box, hit); return !h || h.distanceTo(a) > len - 0.05; });
    };
    const head = chapter7.spawn.clone().add(new THREE.Vector3(0, 1.6, 0));
    expect(clear(head, pos)).toBe(true); // no pull-in needed
    expect(clear(pos, new THREE.Vector3(...BOARD))).toBe(true); // the board, in view
    for (const k of [0, 1, 2]) expect(clear(pos, new THREE.Vector3(...AT_WINDOW(k).applicant).setY(1.5))).toBe(true); // the windows too
  });

  it("the interview: you stand at the exact centre of window 2, square to the counter; an over-the-shoulder camera holds through the hello and the quiz, then lets go", async () => {
    const { api } = fakeApi(true);
    let during: unknown = "unset";
    api.miniGame.mockImplementation(async () => { during = chapter7.shot!(new THREE.Vector3()); return true; });
    called(api);
    expect(chapter7.shot!(new THREE.Vector3())).toBeNull(); // before: the normal follow camera
    chapter7.onInteract?.("window", api); await flush();
    const [x, z, yaw] = api.placePlayer.mock.calls[0] as unknown as [number, number, number];
    expect(Math.abs(x - MY_WINDOW)).toBeLessThanOrEqual(0.05);
    expect(z - COUNTER_Z).toBeGreaterThanOrEqual(0.55); expect(z - COUNTER_Z).toBeLessThanOrEqual(0.7);
    expect(yaw).toBe(0); // facing the officer, square to the counter
    expect(during).not.toBeNull(); // held through the quiz
    expect(chapter7.shot!(new THREE.Vector3())).toBeNull(); // and let go after
    expect(Math.abs(AT_WINDOW(1).officer[0] - MY_WINDOW)).toBeLessThan(1e-6); // the officer sits centred in window 2, in line with you
  });

  it("the questions come closer and closer: his side, across the glass, then your face; whoever it is on is in the top 60% at 16:9 and 9:19.5, with nothing in between", () => {
    const [sx, sz] = INTERVIEW.stand, me = new THREE.Vector3(sx, 1.65, sz), him = new THREE.Vector3(...INTERVIEW.face), hit = new THREE.Vector3();
    expect([1, 2, 3, 4, 5, 6, 9].map(sizeFor)).toEqual([0, 1, 2, 3, 2, 3, 3]);
    const far = SIZES.map(({ pos }, i) => new THREE.Vector3(...pos).distanceTo(i % 2 ? me : him)); expect(far[2]).toBeLessThan(far[0]); expect(far[3]).toBeLessThan(far[1]);
    SIZES.forEach(({ pos, look }, i) => {
      const cam = new THREE.Vector3(...pos), face = i % 2 ? me : him, ray = new THREE.Ray(cam, face.clone().sub(cam).normalize());
      expect(pos[2] > COUNTER_Z).toBe(i % 2 === 0); // his face from your side, yours from his
      for (const b of chapter7.colliders!) if (b !== HALL_FURNITURE[0]) { const h = ray.intersectBox(b, hit); expect(!h || h.distanceTo(cam) > cam.distanceTo(face)).toBe(true); }
      const atGlass = cam.clone().addScaledVector(ray.direction, (COUNTER_Z - cam.z) / ray.direction.z); expect(atGlass.y).toBeGreaterThan(1.12); expect(atGlass.y).toBeLessThan(2.6); // through the glass: over the counter, under the soffit
      for (const aspect of [16 / 9, 9 / 19.5]) {
        const c = new THREE.PerspectiveCamera(58, aspect, 0.1, 100); c.position.copy(cam); c.lookAt(new THREE.Vector3(...look)); c.updateMatrixWorld();
        const ndc = face.clone().project(c), at = `question ${i + 1}, aspect ${aspect.toFixed(2)}`;
        expect(ndc.y, at).toBeGreaterThan(-0.2); expect(ndc.y, at).toBeLessThan(1); expect(Math.abs(ndc.x), at).toBeLessThan(0.9);
      }
    });
  });
});
