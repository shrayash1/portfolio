import { describe, expect, it, vi, beforeEach } from "vitest";
import * as THREE from "three";

const inp = { move: { x: 0, y: 0 }, run: false, lookDX: 0, lookDY: 0, interact: false, pause: false, held: false, brake: false, horn: false, map: false, manual: false };
vi.mock("./input", () => ({
  createInput: () => ({ state: () => ({ ...inp }), consumeLook() {}, dispose() {} }),
}));
vi.mock("./renderer", () => ({
  createRenderer: () => ({ ok: true, renderer: { dispose() {}, domElement: { addEventListener() {}, removeEventListener() {} } }, setQuality() {}, render() {}, resize() {} }),
}));
const sky = vi.hoisted(() => ({ calls: [] as unknown[][] }));
vi.mock("./sky", () => ({ createSky: () => ({ setTime: (...a: unknown[]) => (sky.calls.push(a), 0.5), followShadow() {}, sunDir: new THREE.Vector3() }) }));
const fake = () => ({ root: new THREE.Group(), setMotion() {}, play() {}, update() {} });
vi.mock("./characters", () => ({ loadPlayer: vi.fn(async () => fake()), loadNpc: vi.fn(async () => fake()) }));

const maps = vi.hoisted(() => ({ shown: [] as boolean[] }));
vi.mock("./minimap", () => ({ Minimap: class { update(_dt: number, _x: number, _z: number, _y: number, v: boolean) { maps.shown.push(v); } hide() { maps.shown.push(false); } dispose() {} } }));
vi.mock("./markers", async (orig) => ({ ...(await orig<typeof import("./markers")>()), Waypoint: class { update() {} hide() {} dispose() {} } }));
vi.stubGlobal("innerWidth", 800);
vi.stubGlobal("innerHeight", 600);
vi.stubGlobal("addEventListener", () => {});
vi.stubGlobal("removeEventListener", () => {});
vi.stubGlobal("requestAnimationFrame", () => 1);
vi.stubGlobal("cancelAnimationFrame", () => {});
vi.stubGlobal("document", { hidden: false });

import { Game, orbitView } from "./game";
import { loadNpc, loadPlayer } from "./characters";
import { store } from "../store";
import type { ChapterApi, ChapterScene } from "../chapters/types";

const chapter: ChapterScene = {
  id: 1, time: "golden", build: async () => {}, spawn: new THREE.Vector3(0, 0, 0),
  bounds: { minX: -1, maxX: 1, minZ: -5, maxZ: 5 },
  interactables: [{ id: "a", label: "Talk", position: [0, 0, -1], dialogue: [{ who: "A", text: "hi" }], completes: "o1" }],
  objectives: [{ id: "o1", text: "Meet A" }, { id: "o2", text: "Then B" }],
  npcs: [],
};

describe("Game", () => {
  let g: Game;
  beforeEach(async () => {
    inp.interact = false; inp.move = { x: 0, y: 0 };
    g = new Game({ host: {} as HTMLElement });
    await g.start(chapter);
  });

  it("a chapter's vehicle: while drive() returns a view the player rides it (hidden, at the seat), W/S/A/D/Space/H reach it, the camera chases it; then back on foot", async () => {
    let on = true; const seen: unknown[] = [];
    const view = { seat: new THREE.Vector3(0.5, 0, -3), yaw: 1, cam: new THREE.Vector3(0, 3, 4), look: new THREE.Vector3(0, 1, -6), speed: 9 };
    const g2 = new Game({ host: {} as HTMLElement });
    await g2.start({ ...chapter, era: "college", drive: (_dt, ctl) => { seen.push(ctl); return on ? view : null; } });
    expect(vi.mocked(loadPlayer).mock.calls.at(-1)![0]).toBe("college"); // the chapter's own era wins
    inp.move = { x: 1, y: 1 }; g2.step(0.016); inp.move = { x: 0, y: 0 };
    expect(seen.at(-1)).toMatchObject({ throttle: 1, steer: 1, brake: false });
    expect(g2.player.visible).toBe(false); expect(g2.player.position.x).toBe(0.5); expect(g2.player.position.z).toBe(-3);
    expect(store.get().driving).toBe(true);
    on = false; g2.step(0.016);
    expect(g2.player.visible).toBe(true); expect(store.get().driving).toBe(false);
  });

  it("an optional group is counted on the optional line (Side quests: 1/2)", async () => {
    const g2 = new Game({ host: {} as HTMLElement });
    const objectives = [{ id: "o1", text: "Meet A" }, { id: "s1", text: "Side quests", group: "sq", optional: true }, { id: "s2", text: "Side quests", group: "sq", optional: true }];
    await g2.start({ ...chapter, objectives, interactables: [{ id: "q", label: "Play", position: [0, 0, 0], completes: "s1" }] });
    expect(store.get().optional).toBe("Side quests: 0/2");
    g2.step(0.016); inp.interact = true; g2.step(0.016); inp.interact = false; g2.step(0.016);
    expect(store.get().optional).toBe("Side quests: 1/2");
  });

  it("the minimap is hidden while a cutscene or a card holds the screen, shown on foot", async () => {
    vi.stubGlobal("document", { hidden: false, createElement: () => ({}) });
    const g2 = new Game({ host: { append() {} } as unknown as HTMLElement });
    let api!: ChapterApi;
    await g2.start({ ...chapter, interactables: [{ id: "x", label: "", position: [0, 0, 0], auto: true }], onInteract: (_id, a) => { api = a; return true; }, minimap: { extent: 10, roads: [], dots: () => [] } });
    vi.stubGlobal("document", { hidden: false });
    maps.shown.length = 0; g2.step(0.016); expect(maps.shown.at(-1)).toBe(true);
    void api.sequence({ points: [[0, 1, 0], [0, 1, 1]], look: [[0, 0, -1], [0, 0, -1]], duration: 5 });
    g2.step(0.016); expect(maps.shown.at(-1)).toBe(false);
    g2.skip(); await Promise.resolve(); g2.step(0.016); expect(maps.shown.at(-1)).toBe(true);
    void api.moment({ title: "Card" }); g2.step(0.016); expect(maps.shown.at(-1)).toBe(false);
    g2.continueMoment(); g2.step(0.016); expect(maps.shown.at(-1)).toBe(true);
  });

  it("the full map: Tab (or M on foot) opens it and pauses the game; closing resumes; M in a car is the gearbox, not the map", async () => {
    vi.stubGlobal("document", { hidden: false, createElement: () => ({}) });
    let riding = false;
    const g2 = new Game({ host: { append() {} } as unknown as HTMLElement });
    await g2.start({ ...chapter, minimap: { extent: 10, roads: [], dots: () => [] }, drive: () => (riding ? { seat: new THREE.Vector3(), yaw: 0, cam: new THREE.Vector3(0, 2, 5), look: new THREE.Vector3(), speed: 0 } : null) });
    vi.stubGlobal("document", { hidden: false });
    expect(store.get().hasMap).toBe(true);
    inp.map = true; g2.step(0.016); inp.map = false;
    expect(store.get().map).toBe(true); expect((g2 as unknown as { paused: boolean }).paused).toBe(true);
    expect(g2.mapView()).toMatchObject({ x: 0, z: 0, target: null });
    g2.closeMap(); expect(store.get().map).toBe(false); expect((g2 as unknown as { paused: boolean }).paused).toBe(false);
    inp.manual = true; g2.step(0.016); inp.manual = false; expect(store.get().map).toBe(true); g2.closeMap(); // M on foot
    riding = true; g2.step(0.016); inp.manual = true; g2.step(0.016); inp.manual = false; expect(store.get().map).toBe(false); // M in the car: the gearbox
    g2.dispose();
  });

  it("free-look in a car: a drag orbits the chase cam round the car (it doesn't fight the drag), then it eases back behind", async () => {
    const view = { seat: new THREE.Vector3(0, 0, 0), yaw: 0, cam: new THREE.Vector3(0, 2.4, 6.5), look: new THREE.Vector3(0, 1.2, -4), speed: 0 };
    const g2 = new Game({ host: {} as HTMLElement });
    await g2.start({ ...chapter, bounds: { minX: -50, maxX: 50, minZ: -50, maxZ: 50 }, drive: () => view });
    const cam = (g2 as unknown as { camera: THREE.Camera }).camera;
    g2.step(0.016); expect(cam.position.z).toBeGreaterThan(5); // behind (+z)
    inp.lookDX = -314; g2.step(0.016); inp.lookDX = 0; // a drag: ~90° round
    expect(Math.abs(cam.position.x)).toBeGreaterThan(4); expect(Math.abs(cam.position.z)).toBeLessThan(2.5); // beside the car
    g2.step(0.5); expect(Math.abs(cam.position.x)).toBeGreaterThan(4); // held while the drag is fresh
    for (let k = 0; k < 120; k++) g2.step(0.033);
    expect(cam.position.z).toBeGreaterThan(5); expect(Math.abs(cam.position.x)).toBeLessThan(0.6); // back behind
  });

  it("orbitView: a half turn puts the camera ahead of the car looking back at it; the hood cam only turns its head", () => {
    const ride = { seat: new THREE.Vector3(), yaw: 0, cam: new THREE.Vector3(0, 2.4, 6.5), look: new THREE.Vector3(0, 1.2, -4), speed: 0 };
    const o = orbitView(ride, ride.cam.clone(), ride.look.clone(), Math.PI, 0);
    expect(o.pos.z).toBeLessThan(-5); expect(o.look.z).toBeCloseTo(0, 1);
    const h = orbitView({ ...ride, snap: true }, new THREE.Vector3(0, 1.3, -0.4), new THREE.Vector3(0, 1.1, -12), 3, 0);
    expect(h.pos.z).toBeCloseTo(-0.4); expect(h.look.z).toBeGreaterThan(-12); // the head turned, limited (not all the way round)
  });

  it("prompts near an interactable, talks, completes the objective", () => {
    expect(store.get().objective).toBe("Meet A");
    g.step(0.016);
    expect(store.get().prompt).toBe("Talk");
    inp.interact = true; g.step(0.016); inp.interact = false;
    expect(store.get().dialogue).toEqual({ who: "A", text: "hi" });
    inp.interact = true; g.step(0.016); inp.interact = false;
    expect(store.get().dialogue).toBeNull();
    expect(store.get().objective).toBe("Then B");
  });

  it("lifts the player onto the sidewalk using groundY", async () => {
    const g2 = new Game({ host: {} as HTMLElement });
    await g2.start({ ...chapter, bounds: { minX: -5, maxX: 5, minZ: -5, maxZ: 5 }, groundY: (x) => (Math.abs(x) > 3.2 ? 0.16 : 0.01) });
    g2.step(0.016);
    expect(g2.player.position.y).toBe(0.01);
    inp.move = { x: 1, y: 0 };
    for (let i = 0; i < 100; i++) g2.step(0.05);
    expect(g2.player.position.y).toBeCloseTo(0.16);
  });

  it("does not start after dispose", async () => {
    const g3 = new Game({ host: {} as HTMLElement });
    const p = g3.start({ ...chapter, build: async () => { g3.dispose(); } });
    await p;
    expect((g3 as unknown as { pc?: unknown }).pc).toBeUndefined();
  });

  it("calls the optional setLamps and update hooks", async () => {
    const setLamps = vi.fn(), update = vi.fn();
    const g4 = new Game({ host: {} as HTMLElement });
    await g4.start({ ...chapter, setLamps, update });
    expect(setLamps).toHaveBeenCalledWith(0.5);
    g4.step(0.25);
    expect(update).toHaveBeenLastCalledWith(expect.any(Number), 0.25, expect.any(THREE.Vector3)); // and where the player stands
  });

  it("setTime re-lights the lamps and setQuality reaches the renderer", async () => {
    const setLamps = vi.fn();
    const g5 = new Game({ host: {} as HTMLElement });
    await g5.start({ ...chapter, setLamps });
    setLamps.mockClear();
    g5.setTime("dusk");
    expect(setLamps).toHaveBeenCalledWith(0.5);
    expect(() => g5.setQuality("lite")).not.toThrow();
  });

  it("lights the sky with the chapter's own override for that time of day", async () => {
    const g5b = new Game({ host: {} as HTMLElement });
    await g5b.start({ ...chapter, sky: { golden: { exp: 0.5 }, dusk: { dens: 0.001 } } });
    expect(sky.calls.at(-1)).toEqual(["golden", { exp: 0.5 }]);
    g5b.setTime("dusk"); // also for a chapter without setLamps (an optional call skips its arguments)
    expect(sky.calls.at(-1)).toEqual(["dusk", { dens: 0.001 }]);
    g5b.setTime("morning");
    expect(sky.calls.at(-1)).toEqual(["morning", undefined]);
  });

  it("calls setLamps only after build has run", async () => {
    const order: string[] = [];
    const g5 = new Game({ host: {} as HTMLElement });
    await g5.start({ ...chapter, build: async () => { order.push("build"); }, setLamps: () => { order.push("lamps"); } });
    expect(order).toEqual(["build", "lamps"]);
  });

  it("clamps the player to the chapter bounds", () => {
    inp.move = { x: 1, y: 0 };
    for (let i = 0; i < 100; i++) g.step(0.05);
    expect(g.player.position.x).toBeLessThanOrEqual(1);
  });

  it("starts without an NPC whose model fails to load", async () => {
    vi.mocked(loadNpc).mockRejectedValueOnce(new Error("404"));
    const g6 = new Game({ host: {} as HTMLElement });
    await g6.start({ ...chapter, npcs: [{ url: "x.glb", position: [0, 0, 0], rotationY: 0, motion: "idle" }] });
    expect(store.get().loading).toBe(false);
  });

  it("plays an NPC's own looping clip instead of its motion", async () => {
    const npc = { ...fake(), play: vi.fn() };
    vi.mocked(loadNpc).mockResolvedValueOnce(npc);
    const g6b = new Game({ host: {} as HTMLElement });
    await g6b.start({ ...chapter, npcs: [{ url: "x.glb", position: [0, 0, 0], rotationY: 0, motion: "talk", clip: "journey/clips/sitting-writing.glb" }] });
    expect(vi.mocked(loadNpc)).toHaveBeenLastCalledWith("x.glb", undefined, "journey/clips/sitting-writing.glb");
    expect(npc.play).not.toHaveBeenCalled();
  });

  it("an NPC off screen is not drawn: its skinned meshes get a posed bounding sphere and frustum culling (draw calls)", async () => {
    const geo = new THREE.BoxGeometry(0.5, 1.8, 0.3), n = geo.getAttribute("position").count;
    geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(new Array(n * 4).fill(0), 4));
    geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
    const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial()), bone = new THREE.Bone();
    mesh.add(bone); mesh.bind(new THREE.Skeleton([bone])); mesh.frustumCulled = false;
    const npc = fake(); npc.root.add(mesh);
    vi.mocked(loadNpc).mockResolvedValueOnce(npc);
    const g7 = new Game({ host: {} as HTMLElement });
    await g7.start({ ...chapter, npcs: [{ url: "x.glb", position: [0, 0, 0], rotationY: 0, motion: "idle" }] });
    expect(mesh.frustumCulled).toBe(true);
    expect(mesh.boundingSphere!.radius).toBeGreaterThan(Math.hypot(0.25, 0.9, 0.15)); // with room for the animation
  });

  it("a chapter's held shot: the camera eases to it while the chapter returns one, then back to following", async () => {
    let held = true;
    const at = { pos: new THREE.Vector3(3, 2, 3), look: new THREE.Vector3(0, 1.5, -2) };
    const g8 = new Game({ host: {} as HTMLElement });
    await g8.start({ ...chapter, shot: () => (held ? at : null) });
    const cam = (g8 as unknown as { camera: THREE.PerspectiveCamera }).camera;
    for (let i = 0; i < 60; i++) g8.step(0.05);
    expect(cam.position.distanceTo(at.pos)).toBeLessThan(0.05);
    held = false;
    for (let i = 0; i < 60; i++) g8.step(0.05);
    expect(cam.position.distanceTo(at.pos)).toBeGreaterThan(1); // following again
  });

  it("walls (colliders) stop the player", async () => {
    const wall = new THREE.Box3(new THREE.Vector3(-5, 0, -1.2), new THREE.Vector3(5, 3, -1));
    const g6c = new Game({ host: {} as HTMLElement });
    await g6c.start({ ...chapter, colliders: [wall] });
    inp.move = { x: 0, y: 1 };
    for (let i = 0; i < 100; i++) g6c.step(0.05);
    inp.move = { x: 0, y: 0 };
    expect(g6c.player.position.z).toBeGreaterThan(-0.5);
  });

  it("fires an auto thought once, not again on re-entry", async () => {
    const g7 = new Game({ host: {} as HTMLElement });
    store.set({ thought: null });
    await g7.start({ ...chapter, interactables: [{ id: "th", label: "", position: [0, 0, 0], auto: true, thought: "hm" }] });
    expect(store.get().thought).toBe("hm");
    store.set({ thought: null });
    g7.step(0.016);
    expect(store.get().thought).toBeNull();
    inp.move = { x: 1, y: 0 };
    for (let i = 0; i < 40; i++) g7.step(0.05);
    inp.move = { x: -1, y: 0 };
    for (let i = 0; i < 40; i++) g7.step(0.05);
    expect(store.get().thought).toBeNull();
  });

  it("marks the chapter complete once and stops re-prompting a finished spot", () => {
    const onComplete = vi.fn();
    store.set({ complete: false });
    const g8 = new Game({ host: {} as HTMLElement, onComplete });
    return g8.start({ ...chapter, objectives: [{ id: "o1", text: "Meet A" }] }).then(() => {
      g8.step(0.016);
      inp.interact = true; g8.step(0.016); inp.interact = false;
      inp.interact = true; g8.step(0.016); inp.interact = false;
      expect(onComplete).toHaveBeenCalledTimes(1);
      expect(store.get().complete).toBe(true);
      g8.step(0.016);
      expect(store.get().prompt).toBeNull();
    });
  });

  it("an auto interactable is offered to onInteract once when reached; true takes it over from the thought", async () => {
    const seen: string[] = [];
    store.set({ thought: null });
    const g13 = new Game({ host: {} as HTMLElement });
    await g13.start({
      ...chapter,
      interactables: [{ id: "near", label: "", position: [0, 0, 0], radius: 3, auto: true, thought: "a thought" }, { id: "t2", label: "", position: [0, 0, 0], radius: 3, auto: true, thought: "plain" }],
      onInteract: (id) => { seen.push(id); return id === "near" ? true : undefined; },
    });
    g13.step(0.016); g13.step(0.016);
    expect(seen).toEqual(["near", "t2"]); // once each
    expect(store.get().thought).toBe("plain"); // "near" was taken over, so only t2's thought shows
  });

  it("hideWorld: an off-map shot hides the player, the NPCs and the chapter's own statics, and brings them back (also through a chained shot)", async () => {
    let api!: import("../chapters/types").ChapterApi;
    const shown: boolean[] = [];
    const g20 = new Game({ host: {} as HTMLElement });
    await g20.start({ ...chapter, npcs: [{ url: "x.glb", position: [0, 0, -3], rotationY: 0, motion: "idle" }], showWorld: (v) => { shown.push(v); }, onInteract: (_id, a) => { api = a; return true; } });
    g20.step(0.016); inp.interact = true; g20.step(0.016); inp.interact = false;
    const npc = (g20 as unknown as { npcs: { c: { root: THREE.Object3D } }[] }).npcs[0].c.root;
    const seq = (extra = {}) => ({ points: [[0, 2, 5], [0, 2, -5]] as [number, number, number][], look: [[0, 1, 0]] as [number, number, number][], duration: 4, ...extra });
    let both = false;
    void api.sequence(seq({ hideWorld: true })).then(() => api.sequence(seq({ hideWorld: true }))).then(() => { both = true; });
    expect([g20.player.visible, npc.visible, shown.at(-1)]).toEqual([false, false, false]);
    g20.step(5); for (let i = 0; i < 5; i++) await Promise.resolve();
    expect([g20.player.visible, npc.visible, shown.at(-1)]).toEqual([false, false, false]); // still away between the two
    g20.step(5); for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(both).toBe(true);
    expect([g20.player.visible, npc.visible, shown.at(-1)]).toEqual([true, true, true]);
    void api.sequence(seq({ hideWorld: true }));
    g20.skip(); for (let i = 0; i < 5; i++) await Promise.resolve(); // a skip restores too
    expect([g20.player.visible, npc.visible, shown.at(-1)]).toEqual([true, true, true]);
    npc.visible = false; // hidden by the chapter for its own reasons: it stays hidden after an off-map shot
    void api.sequence(seq({ hideWorld: true })); g20.skip(); for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(npc.visible).toBe(false);
  });

  it("setTime lets the chapter's per-frame update run (dt 0, the player's spot) before it renders, so scaled fog never flashes", async () => {
    const calls: unknown[][] = [];
    const g21 = new Game({ host: {} as HTMLElement });
    await g21.start({ ...chapter, update: (...a: unknown[]) => { calls.push(a); } });
    calls.length = 0;
    g21.setTime("dusk");
    expect(calls).toHaveLength(1);
    expect(calls[0][1]).toBe(0);
    expect(calls[0][2]).toBe(g21.player.position);
  });

  it("a sequence's clip shows (in the store) while it plays, and goes on its end, on a skip and on dispose; a chained clip carries on", async () => {
    let api!: import("../chapters/types").ChapterApi;
    const g22 = new Game({ host: {} as HTMLElement });
    await g22.start({ ...chapter, onInteract: (_id, a) => { api = a; return true; } });
    g22.step(0.016); inp.interact = true; g22.step(0.016); inp.interact = false;
    const seq = (extra = {}) => ({ points: [[0, 2, 5], [0, 2, -5]] as [number, number, number][], look: [[0, 1, 0]] as [number, number, number][], duration: 4, ...extra });
    const c1 = { id: "LQ-QJ7D0bXA", start: 30, end: 45 }, c2 = { id: "Gup68VCRwNI", start: 30, end: 45 };
    void api.sequence(seq({ clip: c1 })).then(() => api.sequence(seq({ clip: c2 }))).then(() => api.sequence(seq()));
    expect(store.get().clip).toEqual(c1);
    g22.step(5); for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(store.get().clip).toEqual(c2);
    g22.skip(); for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(store.get().clip).toBeNull(); // the next shot has none
    g22.skip(); for (let i = 0; i < 5; i++) await Promise.resolve();
    void api.sequence(seq({ clip: c1 }));
    expect(store.get().clip).toEqual(c1);
    g22.dispose();
    expect(store.get().clip).toBeNull();
  });

  it("api.placePlayer moves the player (onto the ground), turns them, and snaps the camera behind", async () => {
    let api!: import("../chapters/types").ChapterApi;
    const g15 = new Game({ host: {} as HTMLElement });
    await g15.start({ ...chapter, bounds: { minX: -500, maxX: 500, minZ: -500, maxZ: 500 }, groundY: (x) => x * 0.1, onInteract: (_id, a) => { api = a; return true; } });
    g15.step(0.016); inp.interact = true; g15.step(0.016); inp.interact = false;
    api.placePlayer(100, -50, Math.PI / 2);
    expect(g15.player.position.toArray()).toEqual([100, 10, -50]);
    expect(g15.player.rotation.y).toBeCloseTo(Math.PI / 2);
    const cam = (g15 as unknown as { camera: THREE.PerspectiveCamera }).camera;
    expect(cam.position.distanceTo(g15.player.position)).toBeLessThan(6); // already there: no long glide across the map
    expect(cam.position.x).toBeGreaterThan(100); // behind the player, who now faces -x
    api.placePlayer(-100, 0, 0); // ground rising behind (+x, +z): the snapped camera is above it too
    expect(cam.position.y).toBeGreaterThan(-100 * 0.1 + 0.59);
  });

  it("placePlayer's snapped camera stays above a hillside behind the player", async () => {
    let api!: import("../chapters/types").ChapterApi;
    const g19 = new Game({ host: {} as HTMLElement });
    await g19.start({ ...chapter, bounds: { minX: -500, maxX: 500, minZ: -500, maxZ: 500 }, groundY: (_x, z) => (z > 1 ? 40 : 0), onInteract: (_id, a) => { api = a; return true; } });
    g19.step(0.016); inp.interact = true; g19.step(0.016); inp.interact = false;
    api.placePlayer(0, 0, 0);
    expect((g19 as unknown as { camera: THREE.PerspectiveCamera }).camera.position.y).toBeGreaterThanOrEqual(40.6);
  });

  it("a chapter's constrain() keeps the body on its route, after the walls and before the ground height", async () => {
    const g16 = new Game({ host: {} as HTMLElement });
    await g16.start({ ...chapter, bounds: { minX: -50, maxX: 50, minZ: -50, maxZ: 50 }, constrain: (p) => { p.x = THREE.MathUtils.clamp(p.x, -1, 1); }, groundY: (x) => x });
    inp.move = { x: 1, y: 0 }; for (let i = 0; i < 60; i++) g16.step(0.05); inp.move = { x: 0, y: 0 };
    expect(g16.player.position.x).toBeCloseTo(1);
    expect(g16.player.position.y).toBeCloseTo(1); // the ground height is taken where the body ends up
  });

  it("the follow camera never sinks into the ground (a hillside behind the player)", async () => {
    const g17 = new Game({ host: {} as HTMLElement });
    await g17.start({ ...chapter, bounds: { minX: -50, maxX: 50, minZ: -50, maxZ: 50 }, groundY: (_x, z) => (z > 1 ? 30 : 0) }); // a wall of ground behind (+z)
    for (let i = 0; i < 60; i++) g17.step(0.05);
    const cam = (g17 as unknown as { camera: THREE.PerspectiveCamera }).camera;
    expect(cam.position.y).toBeGreaterThan(30);
  });

  it("api.setMeter shows a HUD meter (and null hides it)", async () => {
    let api!: import("../chapters/types").ChapterApi;
    const g18 = new Game({ host: {} as HTMLElement });
    await g18.start({ ...chapter, onInteract: (_id, a) => { api = a; return true; } });
    g18.step(0.016); inp.interact = true; g18.step(0.016); inp.interact = false;
    api.setMeter({ label: "Confidence", value: 40 });
    expect(store.get().meter).toEqual({ label: "Confidence", value: 40 });
    api.setMeter(null);
    expect(store.get().meter).toBeNull();
  });

  it("loads the avatar for the chapter's era", async () => {
    const g9 = new Game({ host: {} as HTMLElement });
    await g9.start({ ...chapter, id: 6 });
    expect(vi.mocked(loadPlayer)).toHaveBeenLastCalledWith("me", expect.any(Function));
    await new Game({ host: {} as HTMLElement }).start({ ...chapter, id: 2 });
    expect(vi.mocked(loadPlayer)).toHaveBeenLastCalledWith("college", expect.any(Function));
  });

  it("onInteract returning true suppresses the default dialogue", async () => {
    const onInteract = vi.fn(() => true);
    const g10 = new Game({ host: {} as HTMLElement });
    store.set({ dialogue: null });
    await g10.start({ ...chapter, onInteract });
    g10.step(0.016);
    inp.interact = true; g10.step(0.016); inp.interact = false;
    expect(onInteract).toHaveBeenCalledWith("a", expect.objectContaining({ complete: expect.any(Function), dialogue: expect.any(Function) }));
    expect(store.get().dialogue).toBeNull();
  });

  it("a counted objective group updates the objective line live", async () => {
    const g12 = new Game({ host: {} as HTMLElement });
    let api!: Parameters<NonNullable<ChapterScene["onInteract"]>>[1];
    await g12.start({ ...chapter, objectives: [{ id: "x1", text: "Fix", group: "x" }, { id: "x2", text: "Fix", group: "x" }, { id: "o2", text: "Then B" }], onInteract: (_id, a) => { api = a; return true; } });
    expect(store.get().objective).toBe("Fix: 0/2");
    g12.step(0.016); inp.interact = true; g12.step(0.016); inp.interact = false;
    api.complete("x2");
    expect(store.get().objective).toBe("Fix: 1/2");
    api.complete("x1");
    expect(store.get().objective).toBe("Then B");
  });

  it("api.complete marks the objective and fires onComplete once", async () => {
    const onComplete = vi.fn();
    store.set({ complete: false });
    const g11 = new Game({ host: {} as HTMLElement, onComplete });
    await g11.start({ ...chapter, objectives: [{ id: "o1", text: "Meet A" }], onInteract: (_id, api) => { api.complete("o1"); api.complete("o1"); return true; } });
    g11.step(0.016);
    inp.interact = true; g11.step(0.016); inp.interact = false;
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(store.get().complete).toBe(true);
  });

  it("api.dialogue resolves after the last line is closed", async () => {
    let done = false;
    const g12 = new Game({ host: {} as HTMLElement });
    await g12.start({ ...chapter, onInteract: (_id, api) => { void api.dialogue([{ who: "A", text: "1" }, { who: "A", text: "2" }]).then(() => { done = true; }); return true; } });
    g12.step(0.016);
    inp.interact = true; g12.step(0.016); inp.interact = false;
    expect(store.get().dialogue).toEqual({ who: "A", text: "1" });
    inp.interact = true; g12.step(0.016); inp.interact = false;
    await Promise.resolve();
    expect(done).toBe(false);
    inp.interact = true; g12.step(0.016); inp.interact = false;
    await Promise.resolve();
    expect(done).toBe(true);
    expect(store.get().dialogue).toBeNull();
  });

  it("api.thought shows an inner thought and setTime reaches the sky", async () => {
    let api!: import("../chapters/types").ChapterApi;
    const g13 = new Game({ host: {} as HTMLElement });
    await g13.start({ ...chapter, onInteract: (_id, a) => { api = a; return true; } });
    g13.step(0.016);
    inp.interact = true; g13.step(0.016); inp.interact = false;
    api.thought("hm");
    expect(store.get().thought).toBe("hm");
    expect(() => api.setTime("dusk")).not.toThrow();
    expect(sky.calls.at(-1)?.[0]).toBe("dusk"); // a chapter-driven switch (Ch.3's rise to dusk) reaches the sky
  });

  it("api.restoreTime goes back to the player's own pick (the pause menu), or the chapter's time if they made none", async () => {
    let api!: import("../chapters/types").ChapterApi;
    const g14 = new Game({ host: {} as HTMLElement });
    await g14.start({ ...chapter, onInteract: (_id, a) => { api = a; return true; } });
    g14.step(0.016); inp.interact = true; g14.step(0.016); inp.interact = false;
    api.setTime("dusk"); api.restoreTime();
    expect(sky.calls.at(-1)?.[0]).toBe("golden"); // the chapter's own
    g14.setTime("morning"); // the player picks morning in the pause menu
    api.setTime("dusk"); api.setTime("golden"); api.restoreTime();
    expect(sky.calls.at(-1)?.[0]).toBe("morning");
  });

  it("a disposed game's api does nothing", async () => {
    const onComplete = vi.fn();
    store.set({ complete: false, thought: null });
    let api!: import("../chapters/types").ChapterApi;
    const g14 = new Game({ host: {} as HTMLElement, onComplete });
    await g14.start({ ...chapter, objectives: [{ id: "o1", text: "Meet A" }], onInteract: (_id, a) => { api = a; return true; } });
    g14.step(0.016);
    inp.interact = true; g14.step(0.016); inp.interact = false;
    g14.dispose();
    api.complete("o1"); api.thought("late");
    await expect(api.dialogue([{ who: "A", text: "x" }])).resolves.toBeUndefined();
    await expect(api.moment({ title: "x" })).resolves.toBeUndefined();
    await expect(api.sequence({ points: [], look: [], duration: 1 })).resolves.toBeUndefined();
    expect(() => api.setTime("dusk")).not.toThrow();
    expect(onComplete).not.toHaveBeenCalled();
    expect(store.get().complete).toBe(false);
    expect(store.get().thought).toBeNull();
  });

  describe("cinema", () => {
    const seq = (extra = {}) => ({ points: [[0, 2, 5], [0, 2, -5]] as [number, number, number][], look: [[0, 1, 0]] as [number, number, number][], duration: 4, ...extra });
    const boot = async (extra = {}, opts = {}) => {
      let api!: import("../chapters/types").ChapterApi;
      const gg = new Game({ host: {} as HTMLElement, ...opts });
      await gg.start({ ...chapter, ...extra, onInteract: (_id, a) => { api = a; return true; } });
      gg.step(0.016);
      inp.interact = true; gg.step(0.016); inp.interact = false;
      return { gg, api };
    };
    it("plays a sequence: letterbox, subtitle, REC, frozen player, resolves at the end", async () => {
      const { gg, api } = await boot();
      let done = false; const frames: number[] = [];
      void api.sequence(seq({ rec: true, title: "Vlog", lines: [{ at: 1, who: "Me", text: "hi" }], onFrame: (t: number) => frames.push(t) })).then(() => { done = true; });
      expect(store.get().cinema).toBe(true);
      expect(store.get().rec).toEqual({ title: "Vlog" });
      inp.move = { x: 1, y: 0 };
      const x0 = gg.player.position.x;
      gg.step(1.5);
      inp.move = { x: 0, y: 0 };
      expect(gg.player.position.x).toBe(x0);
      expect(store.get().subtitle).toEqual({ who: "Me", text: "hi" });
      gg.step(3);
      await Promise.resolve();
      expect(done).toBe(true);
      expect(frames[frames.length - 1]).toBe(1);
      expect(store.get()).toMatchObject({ cinema: false, rec: null, subtitle: null });
    });
    it("a titled sequence without REC shows its title as a cinematic caption, cleared at the end", async () => {
      const { gg, api } = await boot();
      void api.sequence(seq({ title: "Graduation day · Pokhara" }));
      expect(store.get()).toMatchObject({ rec: null, seqTitle: "Graduation day · Pokhara" });
      gg.step(5); await Promise.resolve(); // the letterbox clears once no cutscene follows on
      expect(store.get().seqTitle).toBeNull();
      void api.sequence(seq({ rec: true, title: "Vlog" }));
      expect(store.get()).toMatchObject({ rec: { title: "Vlog" }, seqTitle: null }); // a vlog keeps its title in the REC badge
      gg.skip();
    });
    it("hidePlayer hides the avatar for the shot, through a chained hidden shot, and brings it back after (V8)", async () => {
      const { gg, api } = await boot();
      let both = false;
      void api.sequence(seq({ hidePlayer: true })).then(() => api.sequence(seq({ hidePlayer: true }))).then(() => { both = true; });
      expect(gg.player.visible).toBe(false);
      gg.step(5); // the first ends; the chapter chains the second
      for (let i = 0; i < 5; i++) await Promise.resolve();
      expect(gg.player.visible).toBe(false); // never shown between the two
      gg.step(5);
      for (let i = 0; i < 5; i++) await Promise.resolve();
      expect(both).toBe(true);
      expect(gg.player.visible).toBe(true);
      void api.sequence(seq()); // a sequence without the flag leaves the avatar in shot
      expect(gg.player.visible).toBe(true);
      void api.sequence(seq({ hidePlayer: true }));
      gg.dispose();
      expect(gg.player.visible).toBe(true); // restored on dispose too
    });
    it("the frame a scene ends in is not drawn: its set, lens and actor are already put away (the last picture stays up)", async () => {
      const { gg, api } = await boot();
      const g = gg as unknown as { r: { render(): void }; render(): void }, draw = vi.spyOn(g.r, "render");
      const frame = (dt: number) => { gg.step(dt); g.render(); };
      void api.sequence(seq({ hidePlayer: true }));
      frame(0.5); expect(draw).toHaveBeenCalledTimes(1);
      frame(5); expect(draw).toHaveBeenCalledTimes(1); // it ended here
      for (let i = 0; i < 5; i++) await Promise.resolve();
      expect(gg.player.visible).toBe(true);
      frame(0.016); expect(draw).toHaveBeenCalledTimes(2); // and play is drawn from the next one
    });
    it("skipping one of two chained cutscenes: no campus frame and no overlay flicker in between (I2)", async () => {
      const { gg, api } = await boot();
      const cam = (gg as unknown as { camera: THREE.PerspectiveCamera }).camera;
      const seen: boolean[] = [];
      const off = store.subscribe((s) => seen.push(s.cinema));
      const second = seq({ points: [[50, 9, 50], [60, 9, 60]] as [number, number, number][] });
      let both = false;
      void api.sequence(seq()).then(() => api.sequence(second)).then(() => { both = true; });
      gg.step(1);
      const railPos = cam.position.clone();
      inp.pause = true; gg.step(0.016); inp.pause = false; // Esc skips the first one only
      expect(cam.position.toArray()).toEqual(railPos.toArray()); // this frame renders the rail shot, not the follow camera
      for (let i = 0; i < 5; i++) await Promise.resolve(); // the chapter starts the next cutscene
      expect(seen.includes(false)).toBe(false); // the letterbox never dropped between them
      gg.step(0.016);
      expect(cam.position.distanceTo(new THREE.Vector3(50, 9, 50))).toBeLessThan(1); // straight into the second shot
      expect(both).toBe(false);
      inp.pause = true; gg.step(0.016); inp.pause = false; // Esc again skips the second one (one cutscene per press)
      for (let i = 0; i < 5; i++) await Promise.resolve();
      expect(both).toBe(true);
      expect(store.get().cinema).toBe(false);
      off();
    });
    it("Esc skips: resolves, controls return, no pause menu", async () => {
      const onPause = vi.fn();
      const { gg, api } = await boot({}, { onPause });
      let done = false;
      void api.sequence(seq()).then(() => { done = true; });
      gg.step(1);
      inp.pause = true; gg.step(0.016); inp.pause = false;
      await Promise.resolve();
      expect(done).toBe(true);
      expect(onPause).not.toHaveBeenCalled();
      expect(store.get().cinema).toBe(false);
      inp.move = { x: 1, y: 0 };
      const x0 = gg.player.position.x;
      for (let i = 0; i < 5; i++) gg.step(0.05);
      inp.move = { x: 0, y: 0 };
      expect(gg.player.position.x).not.toBe(x0);
    });
    it("a cutscene that may not be skipped yet: Esc pauses, a tap and a held Esc do nothing; watched to its end it is remembered", async () => {
      const onPause = vi.fn(), onSeen = vi.fn();
      const { gg, api } = await boot({}, { onPause, canSkip: () => false, onSeen });
      let done = false; const spec = seq({ group: "trip" });
      void api.sequence(spec).then(() => { done = true; });
      gg.step(0.1); expect(store.get().seqLocked).toBe(true);
      inp.pause = true; gg.step(0.016); inp.pause = false; expect(onPause).toHaveBeenCalledTimes(1);
      gg.skip(); gg.skipGroup(); inp.held = true; for (let i = 0; i < 10; i++) gg.step(0.1); inp.held = false;
      await Promise.resolve(); expect(done).toBe(false); expect(onSeen).not.toHaveBeenCalled();
      for (let t = 0; t < spec.duration + 0.5; t += 0.1) gg.step(0.1);
      await Promise.resolve(); expect(done).toBe(true); expect(onSeen).toHaveBeenCalledWith(spec);
    });
    it("tap skip() ends it too, and the camera glides back (no jump)", async () => {
      const { gg, api } = await boot();
      let done = false;
      void api.sequence(seq()).then(() => { done = true; });
      gg.step(2);
      const cam = (gg as unknown as { camera: THREE.PerspectiveCamera }).camera;
      gg.skip(); await Promise.resolve();
      expect(done).toBe(true);
      const before = cam.position.clone();
      gg.step(0.016);
      expect(cam.position.distanceTo(before)).toBeLessThan(1);
    });
    it("a paused game does not advance the sequence", async () => {
      const cbs: FrameRequestCallback[] = [];
      vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => (cbs.push(cb), 1));
      try {
        const { gg, api } = await boot();
        const frames: number[] = [];
        void api.sequence(seq({ onFrame: (t: number) => frames.push(t) }));
        gg.resume();
        cbs[cbs.length - 1](16); cbs[cbs.length - 1](32);
        const n = frames.length;
        expect(n).toBeGreaterThan(0);
        gg.pause();
        cbs[cbs.length - 1](5000); cbs[cbs.length - 1](9000);
        expect(frames.length).toBe(n);
        gg.resume();
        cbs[cbs.length - 1](9016); cbs[cbs.length - 1](9032);
        expect(frames[frames.length - 1]).toBeLessThan(0.1); // resumed where it left off, not jumped by the pause
      } finally { vi.stubGlobal("requestAnimationFrame", () => 1); }
    });
    it("a moment resolves on continue; input is ignored meanwhile", async () => {
      const { gg, api } = await boot();
      let done = false;
      void api.moment({ title: "Grad", kind: "graduation" }).then(() => { done = true; });
      expect(store.get().moment).toEqual({ title: "Grad", kind: "graduation" });
      inp.move = { x: 1, y: 0 };
      const x0 = gg.player.position.x;
      gg.step(0.5);
      inp.move = { x: 0, y: 0 };
      expect(gg.player.position.x).toBe(x0);
      gg.continueMoment(); await Promise.resolve();
      expect(done).toBe(true);
      expect(store.get().moment).toBeNull();
    });
    it("Esc on a moment card does nothing: no pause menu opening behind the card (I1)", async () => {
      const onPause = vi.fn();
      const { gg, api } = await boot({}, { onPause });
      void api.moment({ title: "Grad" });
      inp.pause = true; gg.step(0.016); inp.pause = false;
      expect(onPause).not.toHaveBeenCalled();
      expect(store.get().moment).toEqual({ title: "Grad" });
      gg.continueMoment(); await Promise.resolve();
      inp.pause = true; gg.step(0.016); inp.pause = false; // no card: Esc pauses as usual
      expect(onPause).toHaveBeenCalledTimes(1);
    });
    it("a mini game owns the screen until won or quit; Esc quits it without the pause menu", async () => {
      const onPause = vi.fn();
      const { gg, api } = await boot({}, { onPause });
      let r: boolean | null = null;
      void api.miniGame().then((v) => { r = v; });
      expect(store.get().miniGame).toBe(true);
      inp.move = { x: 1, y: 0 };
      const x0 = gg.player.position.x;
      gg.step(0.5);
      inp.move = { x: 0, y: 0 };
      expect(gg.player.position.x).toBe(x0);
      inp.pause = true; gg.step(0.016); inp.pause = false;
      await Promise.resolve();
      expect(r).toBe(false);
      expect(onPause).not.toHaveBeenCalled();
      expect(store.get().miniGame).toBe(false);
      void api.miniGame().then((v) => { r = v; });
      gg.miniGameWon(); // the overlay reports reaching the goal; the game keeps running
      expect(store.get().miniGame).toBe(true);
      inp.pause = true; gg.step(0.016); inp.pause = false; // Esc after a win
      await Promise.resolve();
      expect(r).toBe(true);
      void api.miniGame().then((v) => { r = v; });
      gg.endMiniGame(); await Promise.resolve(); // a fresh session: Quit without reaching the goal
      expect(r).toBe(false);
      void api.miniGame().then((v) => { r = v; });
      gg.endMiniGame(true); await Promise.resolve();
      expect(r).toBe(true);
      expect(store.get().miniGame).toBe(false);
      void api.miniGame().then((v) => { r = v; });
      gg.dispose(); await Promise.resolve();
      expect(r).toBe(false); // dispose resolves it as a quit
      await expect(api.miniGame()).resolves.toBe(false);
      store.set({ miniGame: false });
    });
    it("a mini game names its kind: the lab's square by default, the court's free throws", async () => {
      const { gg, api } = await boot();
      void api.miniGame();
      expect(store.get().miniKind).toBe("jumper");
      gg.endMiniGame(); await Promise.resolve();
      void api.miniGame("hoops");
      expect(store.get()).toMatchObject({ miniGame: true, miniKind: "hoops" });
      gg.endMiniGame(); await Promise.resolve();
      expect(store.get().miniGame).toBe(false);
    });
    it("a toast shows for a few seconds, then goes", async () => {
      const { gg, api } = await boot();
      api.toast("Found 1/5");
      expect(store.get().toast).toBe("Found 1/5");
      gg.step(1); expect(store.get().toast).toBe("Found 1/5");
      gg.step(1); gg.step(1.1);
      expect(store.get().toast).toBeNull();
      api.toast("Found 2/5"); gg.dispose();
      api.toast("late"); expect(store.get().toast).not.toBe("late");
      store.set({ toast: null });
    });
    it("a chapter's ambient clip (a screen in the world) loads only while the chapter asks for it, never over a cutscene, a card or a mini game", async () => {
      const amb = { id: "amb", start: 1, end: 2 }, cut = { id: "cut", start: 1, end: 2 };
      let near = false;
      const { gg, api } = await boot({ ambientClip: () => (near ? amb : null) });
      gg.step(0.016);
      expect(store.get().clip).toBeNull(); // far: nothing loads
      near = true; gg.step(0.016);
      expect(store.get().clip).toEqual(amb);
      void api.sequence(seq({ clip: cut })); gg.step(0.016);
      expect(store.get().clip).toEqual(cut); // the cutscene's own clip wins
      gg.skip(); await Promise.resolve(); await Promise.resolve(); gg.step(0.016);
      expect(store.get().clip).toEqual(amb); // and the screen's comes back after it
      void api.moment({ title: "Card" }); gg.step(0.016);
      expect(store.get().clip).toBeNull();
      gg.continueMoment(); gg.step(0.016);
      expect(store.get().clip).toEqual(amb);
      void api.miniGame(); gg.step(0.016);
      expect(store.get().clip).toBeNull();
      gg.endMiniGame(); gg.step(0.016);
      near = false; gg.step(0.016);
      expect(store.get().clip).toBeNull(); // walked away: it goes
      near = true; gg.step(0.016); gg.dispose();
      expect(store.get().clip).toBeNull(); // it never outlives the chapter
    });
    it("a group of cutscenes (a trip): Esc skips one at a time; Skip trip ends this one and the rest of the group; the card after it lands", async () => {
      const { gg, api } = await boot();
      const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
      const ended: number[] = []; let card = false;
      void (async () => {
        for (const k of [1, 2, 3, 4]) await api.sequence(seq({ group: "trip", title: `v${k}`, onFrame: (t: number) => { if (t >= 1) ended.push(k); } }));
        await api.moment({ title: "Card" }); card = true;
      })();
      await flush();
      expect(store.get()).toMatchObject({ seqTitle: "v1", seqGroup: "trip", cinema: true });
      gg.skip(); await flush();
      expect(store.get().seqTitle).toBe("v2"); // one at a time
      expect(store.get().cinema).toBe(true); // no gap: straight on
      gg.skipGroup(); await flush();
      expect(ended).toEqual([1, 2, 3, 4]); // every skipped shot still gets its last frame (its set goes away)
      expect(store.get().moment).toEqual({ title: "Card" });
      expect(store.get().seqGroup).toBeNull();
      gg.continueMoment(); await flush();
      expect(card).toBe(true);
      void api.sequence(seq({ group: "trip", title: "again" })); // a new trip later plays again
      expect(store.get().seqTitle).toBe("again");
      gg.skip(); await flush();
    });
    it("holding Esc through a trip skips the rest of it (a tap skips only one)", async () => {
      const { gg, api } = await boot();
      const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
      void (async () => { for (const k of [1, 2, 3]) await api.sequence(seq({ group: "trip", title: `v${k}` })); await api.moment({ title: "Card" }); })();
      await flush();
      inp.pause = true; inp.held = true; gg.step(0.016); inp.pause = false; await flush();
      expect(store.get().seqTitle).toBe("v2");
      gg.step(0.3); await flush();
      expect(store.get().seqTitle).toBe("v2"); // not yet: a short hold
      gg.step(0.3); gg.step(0.3); await flush();
      expect(store.get().moment).toEqual({ title: "Card" });
      inp.held = false;
      gg.continueMoment(); await flush();
    });
    it("dispose resolves a running sequence and moment without touching the store", async () => {
      const { gg, api } = await boot();
      let a = false, b = false, c = false;
      void api.sequence(seq()).then(() => { a = true; });
      gg.step(1);
      gg.dispose(); await Promise.resolve();
      expect(a).toBe(true);
      store.set({ cinema: true, moment: { title: "x" } });
      void api.moment({ title: "late" }).then(() => { b = true; });
      void api.sequence(seq()).then(() => { c = true; });
      await Promise.resolve();
      expect(b && c).toBe(true);
      expect(store.get().cinema).toBe(true);
      expect(store.get().moment).toEqual({ title: "x" });
      store.set({ cinema: false, moment: null });
    });
  });
});

describe("Game sound hooks", () => {
  it("cues a blip, ticks, the yeti's hoo, a chime, a whoosh once per chain, a stinger and the flourish; dispose silences it all", async () => {
    const { Soundscape } = await import("./ambience");
    const cue = vi.spyOn(Soundscape.prototype, "cue").mockImplementation(() => {});
    const disposeSpy = vi.spyOn(Soundscape.prototype, "dispose");
    const cues = () => cue.mock.calls.map((c) => c[0]);
    let api!: ChapterApi;
    const g = new Game({ host: {} as HTMLElement });
    await g.start({
      ...chapter,
      interactables: [{ id: "x", label: "Go", position: [0, 0, -1], dialogue: [{ who: "A", text: "hi" }, { who: "Yeti", text: "hoo" }] }],
      onInteract: (_id, a) => { api = a; return false; },
    });
    g.step(0.016);
    inp.interact = true; g.step(0.016); g.step(0.016); inp.interact = false; // open (blip), next (the yeti's line: hoo)
    expect(cues()).toEqual(["blip", "hoo"]);
    cue.mockClear();
    api.complete("o1"); api.complete("o1"); // a chime once, not for a repeat
    expect(cues()).toEqual(["chime"]);
    cue.mockClear();
    const spec = { points: [[0, 1, 0]] as [number, number, number][], look: [[0, 1, -1]] as [number, number, number][], duration: 1 };
    void (async () => { await api.sequence(spec); await api.sequence(spec); })(); // a chained pair: one whoosh
    g.step(1.1); await Promise.resolve(); await Promise.resolve();
    g.step(1.1); await Promise.resolve();
    void api.moment({ title: "m" });
    api.complete("o2");
    expect(cues()).toEqual(["whoosh", "stinger", "flourish"]);
    g.dispose();
    expect(disposeSpy).toHaveBeenCalled();
    cue.mockClear();
    api.complete("o1"); void api.moment({ title: "late" });
    expect(cues()).toEqual([]); // no sound from a disposed game
    cue.mockRestore(); disposeSpy.mockRestore();
  });

  it("feeds the soundscape the player's speed", async () => {
    const { Soundscape } = await import("./ambience");
    const upd = vi.spyOn(Soundscape.prototype, "update").mockImplementation(() => {});
    const g = new Game({ host: {} as HTMLElement });
    await g.start(chapter);
    inp.move = { x: 0, y: 1 };
    for (let i = 0; i < 30; i++) g.step(0.016);
    expect(upd.mock.calls.at(-1)![1].speed).toBeGreaterThan(1.8);
    inp.move = { x: 0, y: 0 };
    upd.mockRestore();
    g.dispose();
  });
});

it("going full screen while the chapter loads: the camera takes the new shape (nothing is stretched)", async () => {
  const g = new Game({ host: { append() {} } as unknown as HTMLElement }), was = [innerWidth, innerHeight];
  const loading = g.start({ ...chapter });
  vi.stubGlobal("innerWidth", 1920); vi.stubGlobal("innerHeight", 1080);
  await loading;
  expect((g as unknown as { camera: THREE.PerspectiveCamera }).camera.aspect).toBeCloseTo(16 / 9);
  g.dispose(); vi.stubGlobal("innerWidth", was[0]); vi.stubGlobal("innerHeight", was[1]);
});
