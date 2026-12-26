import { describe, expect, it, vi, beforeEach } from "vitest";
import * as THREE from "three";

const shops = vi.hoisted(() => ({ calls: [] as [number, number][] }));
vi.mock("./ch8-scene", async (orig) => ({ ...(await orig<typeof import("./ch8-scene")>()), buildTown: () => ({ lecture: new THREE.Group(), town: new THREE.Group(), tintCabinets() {}, updateLights() {}, drawCars() {}, setLamps() {}, cull() {}, drawDebris() {}, drawBars() {}, drawProp() {}, setCarModels() {}, drawPlayerCar() {}, drawCones() {}, damageShop: (k: number, l: number) => { shops.calls.push([k, l]); } }) }));
vi.mock("./ch8-cars", () => ({ loadCarModels: async () => [null, null, null, null] }));
// the cutscene actor (you, in class and walking out): a stand-in that tracks its clip the way characters.build does
const actor = vi.hoisted(() => ({ clip: "loop" as string, made: 0 }));
vi.mock("../engine/characters", async () => {
  const THREE = await import("three");
  return {
    loadNpc: vi.fn(async () => { throw new Error("no models in tests"); }),
    loadAvatarActor: vi.fn(async () => { actor.made++; actor.clip = "loop"; return { root: new THREE.Group(), play: (n: string) => { actor.clip = n; }, setMotion: (v: number) => { actor.clip = v < 0.25 ? "idle" : v < 3 ? "walk" : "jog"; }, update() {}, motion: () => actor.clip }; }),
  };
});

import { chapter8, ch8State, JOBS, OPEN_TO_ROLES, QUESTS, N_AI, ARRIVE, EVENING, LECTURE, WALK_OUT, INTRO_CARD } from "./ch8";
import { EVENING_P, set } from "./ch8-film";
import { dayAt } from "./ch8-day";
import { PROPS, POLICE_DOOR, SIGNALS } from "./ch8-scene";
import { HIDEOUTS, GAS } from "./ch8-districts";
import { forward } from "../engine/car";
import { APPLY, PLAYER_CAR, SPAWN, COLLIDERS, BOUNDS, SLAB, MY_SEAT } from "./ch8-scene";
import { CHAPTERS } from "../story/chapters";
import { Objectives } from "../story/objectives";
import { pickTarget } from "../engine/markers";
import { driverDoor } from "../engine/fleet";
import type { ChapterApi, SequenceSpec, Moment } from "./types";

vi.spyOn(console, "warn").mockImplementation(() => {}); // the figures fail to load in tests, on purpose
const fakeApi = () => {
  const log: string[] = [];
  const api = {
    complete: vi.fn((id: string) => { log.push(`complete:${id}`); }),
    moment: vi.fn(async (m: Moment) => { log.push(`moment:${m.title}`); }),
    sequence: vi.fn(async (s: SequenceSpec) => { log.push(s === ARRIVE ? "arrive" : s === LECTURE ? "lecture" : s === WALK_OUT ? "walk-out" : s === EVENING ? "evening" : "seq"); }),
    thought: vi.fn(), dialogue: vi.fn(async (l: { text: string }[]) => { log.push(`dialogue:${l[0].text}`); }),
    setTime: vi.fn(), restoreTime: vi.fn((p?: number) => { log.push(p === undefined ? "time" : "time:evening"); }), miniGame: vi.fn(async () => false),
    toast: vi.fn((t: string) => { log.push(`toast:${t}`); }),
    placePlayer: vi.fn((x: number, z: number) => { log.push(`place:${x.toFixed(2)},${z.toFixed(2)}`); }),
    setMeter: vi.fn(), sfx: vi.fn((n: string) => { log.push(`sfx:${n}`); }), wanted: vi.fn(), gauge: vi.fn(),
  };
  return { api: api as unknown as ChapterApi & typeof api, log };
};
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
const at = (x: number, z: number) => new THREE.Vector3(x, SLAB, z);
const STILL = { throttle: 0, steer: 0, brake: false, horn: false };

describe("Ch.8 · Now · Maryland", () => {
  beforeEach(async () => { await chapter8.build(new THREE.Scene()); });

  it("is registered and available: chapter 8, the hoodie outdoors (an era override), a sandbox with no ending", () => {
    expect(CHAPTERS[7]).toMatchObject({ id: 8, en: "Now", place: "Maryland", available: true });
    expect(chapter8.id).toBe(8); expect(chapter8.era).toBe("college");
    const o = new Objectives(chapter8.objectives);
    expect(o.text()).toBe("Applications sent: 0/5");
    for (const j of JOBS) o.complete(`app-${j}`);
    expect(o.allRequiredDone()).toBe(false); // the town carries on
  });

  it("opens on the campus and in the lecture room, walks you out into the street, then hands over under a card", async () => {
    const { api, log } = fakeApi();
    expect(chapter8.onInteract?.("intro", api)).toBe(true);
    chapter8.onInteract?.("intro", api); await flush();
    expect(log).toEqual(["arrive", "lecture", "time", "walk-out", `place:${SPAWN[0].toFixed(2)},${SPAWN[1].toFixed(2)}`, `moment:${INTRO_CARD.title}`]);
    expect([ARRIVE.opening, LECTURE.hideWorld, WALK_OUT.hideWorld]).toEqual([true, true, undefined]); for (const s of [ARRIVE, LECTURE, WALK_OUT]) { expect(s.group).toBe("intro"); expect(s.hidePlayer).toBeUndefined(); } // he's in every one of them; holding Esc skips the whole opening
  });

  it("the seated you waits at your own table, out of sight until class and after it", async () => {
    expect(actor.made).toBeGreaterThan(0); const r = set.me!.root; expect(r.position.toArray()).toEqual([MY_SEAT[0], 0, MY_SEAT[1]]); expect(r.visible).toBe(false);
    r.visible = true; LECTURE.finish!({} as never); expect(r.visible).toBe(false);
  });

  it("five applications, each a line in your voice; after the fifth, an evening by the lake and the Open to roles card with the contact link", async () => {
    const { api, log } = fakeApi();
    for (const j of JOBS) { chapter8.onInteract?.(`apply-${j}`, api); await flush(); }
    expect(log.filter((l) => l.startsWith("complete:"))).toEqual(JOBS.map((j) => `complete:app-${j}`));
    expect(log.filter((l) => l.startsWith("dialogue:"))).toHaveLength(5);
    expect(log.slice(-3)).toEqual(["evening", "moment:Open to roles", "time:evening"]); expect(log.filter((l) => l === "evening")).toHaveLength(1); // the lake at dusk, once; then the town goes on from that evening
    expect(dayAt(EVENING_P).lamps).toBe(1);
    expect(OPEN_TO_ROLES.links![0].href).toBe("portfolio.html#contact");
    chapter8.onInteract?.("apply-tech", api); await flush();
    expect(log.at(-1)).toMatch(/Already sent/); expect(api.complete).toHaveBeenCalledTimes(5);
  });

  it("the marker points at the nearest application not yet sent", () => {
    const o = new Objectives(chapter8.objectives);
    const resolve = (t: unknown) => { const it = chapter8.interactables.find((i) => i.id === t); return it ? new THREE.Vector3(...it.position) : null; };
    const near = (x: number, z: number) => pickTarget(o, chapter8.objectives, resolve as never, at(x, z));
    expect(near(APPLY.tech[0] + 2, APPLY.tech[1])!.x).toBeCloseTo(APPLY.tech[0]);
    expect(near(APPLY.library[0], APPLY.library[1] - 3)!.z).toBeCloseTo(APPLY.library[1]);
    o.complete("app-library");
    expect(near(APPLY.library[0], APPLY.library[1] - 3)!.z).not.toBeCloseTo(APPLY.library[1]);
  });

  it("E · Drive by your car: the driver's door, in, you drive; E again gets you out on a clear spot, the car left parked", async () => {
    const { api, log } = fakeApi();
    chapter8.update?.(0, 0, at(PLAYER_CAR.x, PLAYER_CAR.z - 2.4));
    expect(ch8State().carIt.label).toBe("Drive"); expect(ch8State().carIt.position[0]).toBeCloseTo(PLAYER_CAR.x);
    expect(chapter8.drive?.(0.016, STILL, api)).toBeNull(); // on foot
    chapter8.onInteract?.("car", api); await flush();
    const [dx, dz] = driverDoor(ch8State().driving!.body);
    expect(log[0]).toBe(`place:${dx.toFixed(2)},${dz.toFixed(2)}`); expect(log.slice(1, 3)).toEqual(["sfx:cardoor", "seq"]);
    const v = chapter8.drive?.(0.016, { ...STILL, throttle: 1 }, api)!;
    expect(v).not.toBeNull(); expect(v.cam.distanceTo(v.seat)).toBeGreaterThan(5); // the chase camera, behind
    for (let k = 0; k < 60; k++) chapter8.drive?.(0.016, { ...STILL, throttle: 1 }, api);
    chapter8.onInteract?.("car", api); expect(log.at(-1)).toBe("toast:Slow down to get out");
    for (let k = 0; k < 200; k++) chapter8.drive?.(0.016, { ...STILL, brake: true }, api);
    const car = ch8State().driving!;
    chapter8.onInteract?.("car", api);
    expect(ch8State().driving).toBeNull(); expect(car.driven).toBe(false); expect(car.ai).toBeNull();
    const [x, z] = /place:(.+),(.+)/.exec(log.at(-1)!)!.slice(1).map(Number);
    expect(COLLIDERS.some((b) => x > b.min.x - 0.5 && x < b.max.x + 0.5 && z > b.min.z - 0.5 && z < b.max.z + 0.5 && b.min.y < 1.5)).toBe(false);
    expect(x > BOUNDS.minX && x < BOUNDS.maxX).toBe(true);
    chapter8.update?.(5, 0.016, at(x, z));
    expect(ch8State().cols.length).toBeGreaterThan(COLLIDERS.length); // parked cars are solid
  });

  it("any traffic car: it stops, leaves the traffic, you take it; the traffic is topped up again off-screen", async () => {
    const { api } = fakeApi();
    const ai = ch8State().fleet.traffic.find((v) => !v.police)!; // (not the patrol car: police cars cannot be taken)
    expect(ch8State().fleet.traffic).toHaveLength(N_AI);
    chapter8.update?.(1, 0, at(ai.body.x + 1.5, ai.body.z));
    chapter8.onInteract?.("car", api); await flush();
    expect(ch8State().driving).toBe(ai); expect(ai.ai).toBeNull();
    expect(ch8State().fleet.traffic).toHaveLength(N_AI - 1);
    for (let k = 0; k < 90; k++) { chapter8.update?.(1 + k * 0.016, 0.016, at(ai.body.x, ai.body.z)); chapter8.drive?.(0.016, STILL, api); }
    expect(ch8State().fleet.traffic).toHaveLength(N_AI);
  });

  it("bumping a traffic car: a honk and a jolt, nothing breaks; the horn is on H", async () => {
    const { api, log } = fakeApi();
    chapter8.update?.(0, 0, at(PLAYER_CAR.x, PLAYER_CAR.z - 2.4)); chapter8.onInteract?.("car", api); await flush();
    const target = ch8State().fleet.traffic[0], me = ch8State().driving!;
    me.body.x = target.body.x; me.body.z = target.body.z; me.body.yaw = target.body.yaw;
    const [fx, fz] = [-Math.sin(target.body.yaw), -Math.cos(target.body.yaw)];
    me.body.x -= fx * 3.6; me.body.z -= fz * 3.6; me.body.speed = 8; // right behind it, closing
    chapter8.drive?.(0.016, STILL, api);
    expect(log).toContain("sfx:honk");
    expect(Math.hypot(target.ai!.kx, target.ai!.kz)).toBeGreaterThan(1);
    log.length = 0; chapter8.drive?.(0.016, { ...STILL, horn: true }, api); expect(log).toContain("sfx:honk");
  });

  it("arcade cabinets are side quests: E · Play, a Side quest found card with Play and Details, counted once", async () => {
    const { api, log } = fakeApi();
    expect(QUESTS.length).toBeGreaterThanOrEqual(6); expect(QUESTS.length).toBeLessThanOrEqual(8);
    expect(chapter8.interactables.find((i) => i.id === "cab-0")!.label).toBe(`Play: ${QUESTS[0].n}`);
    chapter8.onInteract?.("cab-0", api); chapter8.onInteract?.("cab-0", api); await flush();
    expect(log.filter((l) => l === "complete:sq-0")).toHaveLength(1);
    const card = api.moment.mock.calls[0][0] as Moment;
    expect(card.tag).toBe("Side quest found"); expect(card.links!.map((l) => l.label)).toEqual(["Play ↗", "Details"]);
    expect(card.links![1].href).toBe("portfolio.html#work");
    expect(new Objectives(chapter8.objectives).text()).toBe("Applications sent: 0/5"); // optional: never in the way
  });

  it("the bus-stop ad plays the NYC vlog", () => {
    const { api } = fakeApi();
    chapter8.onInteract?.("nyc", api);
    expect((api.moment.mock.calls[0][0] as Moment).vlog).toMatchObject({ id: "C8r1ldQQn-Y" });
  });
  it("driving through a lamp at speed knocks it over (debris, heat); it comes back a minute later, once you've gone", async () => {
    const { api } = fakeApi();
    chapter8.update?.(0, 0, at(PLAYER_CAR.x, PLAYER_CAR.z - 2.4)); chapter8.onInteract?.("car", api); await flush();
    const me = ch8State().driving!, lamp = PROPS.find((p) => p.kind === "lamp")!;
    me.body.yaw = 0; me.body.x = lamp.x; me.body.z = lamp.z + 2.2; me.body.speed = 9;
    chapter8.drive?.(0.016, STILL, api);
    expect(lamp.down).toBe(true);
    const sb = ch8State().sandbox!;
    expect(sb.debris.live).toBeGreaterThan(0); expect(sb.wanted.heat).toBeGreaterThan(0);
    me.body.x = lamp.x + 90; me.body.z = lamp.z; me.body.speed = 0; // far away
    for (let k = 0; k < 62 * 10; k++) chapter8.drive?.(0.1, STILL, api);
    expect(lamp.down).toBe(false);
  });

  it("a hard hit on a shop front shatters its glass (then the awning, then the sign)", async () => {
    const { api } = fakeApi(); shops.calls.length = 0;
    chapter8.update?.(0, 0, at(PLAYER_CAR.x, PLAYER_CAR.z - 2.4)); chapter8.onInteract?.("car", api); await flush();
    const me = ch8State().driving!, box = COLLIDERS[0]; // the first shop
    me.body.yaw = Math.PI / 2; me.body.x = box.max.x + 2.3; me.body.z = (box.min.z + box.max.z) / 2; me.body.speed = 12; // nose -x, into its east face
    chapter8.drive?.(0.016, STILL, api);
    expect(shops.calls[0]).toEqual([0, 1]);
    expect(api.sfx).toHaveBeenCalledWith("shatter");
  });

  it("enough heat brings the police: units spawn off-screen and close in; stopped beside one, you're arrested (a card with a fine), then you're outside the station, the stars gone", async () => {
    const { api, log } = fakeApi();
    chapter8.update?.(0, 0, at(PLAYER_CAR.x, PLAYER_CAR.z - 2.4)); chapter8.onInteract?.("car", api); await flush();
    const sb = ch8State().sandbox!, me = ch8State().driving!;
    sb.wanted.add("police"); // a big one: 2 stars
    expect(sb.wanted.stars).toBe(2);
    chapter8.update?.(1, 0.016, at(me.body.x, me.body.z)); chapter8.drive?.(0.016, STILL, api);
    expect(sb.units).toHaveLength(1);
    const u = sb.units[0].v.body; expect(Math.hypot(u.x - me.body.x, u.z - me.body.z)).toBeGreaterThanOrEqual(55); // off-screen
    expect(api.wanted).toHaveBeenLastCalledWith(2, false);
    u.x = me.body.x + 3; u.z = me.body.z; me.body.speed = 0; // it pulls up beside you
    for (let k = 0; k < 40 && !api.moment.mock.calls.length; k++) { u.speed = 0; chapter8.drive?.(0.1, STILL, api); await flush(); }
    const card = api.moment.mock.calls[0][0] as Moment;
    expect(card.title).toBe("You've been arrested"); expect(card.sub).toMatch(/Fine: \$\d+/);
    expect(card.title + card.sub).not.toMatch(/busted|wasted/i);
    await flush();
    expect(log.at(-1)).toBe(`place:${POLICE_DOOR[0].toFixed(2)},${POLICE_DOOR[1].toFixed(2)}`);
    expect(sb.wanted.stars).toBe(0); expect(sb.units).toHaveLength(0); expect(ch8State().driving).toBeNull();
  });
  it("lying low: in a hideout, out of every cone, the stars clear in ~3 s (with a toast); a car swap out of sight drops one", async () => {
    const { api, log } = fakeApi();
    const sb = ch8State().sandbox!, h = HIDEOUTS[0];
    for (let k = 0; k < 4; k++) sb.wanted.add("police"); const stars = sb.wanted.stars; expect(stars).toBeGreaterThanOrEqual(3);
    chapter8.update?.(1, 0.016, at(h.x, h.z));
    sb.units.length = 0; // nobody near (no cones on you)
    let t = 0; for (; t < 6 && sb.wanted.stars; t += 0.1) { chapter8.drive?.(0.1, STILL, api); sb.units.length = 0; } // (units that spawn are sent away: no cone has you)
    expect(log).toContain("toast:Lying low…");
    expect(sb.wanted.stars).toBe(0); expect(t).toBeLessThan(4.5);
    sb.wanted.add("police"); sb.wanted.add("police"); const before = sb.wanted.stars; sb.seen = false;
    chapter8.update?.(2, 0, at(PLAYER_CAR.x, PLAYER_CAR.z - 2.4)); chapter8.onInteract?.("car", api); await flush();
    expect(sb.wanted.stars).toBe(before - 1); expect(log.some((l) => l.includes("One star less"))).toBe(true);
  });

  it("the car's condition on the gauges; the gas station repairs it; police cars (the patrol) can't be taken", async () => {
    const { api, log } = fakeApi();
    chapter8.update?.(0, 0, at(PLAYER_CAR.x, PLAYER_CAR.z - 2.4)); chapter8.onInteract?.("car", api); await flush();
    const me = ch8State().driving!; me.damage = 0.75;
    chapter8.drive?.(0.016, STILL, api);
    expect((api.gauge.mock.calls.at(-1)![0] as { health: number }).health).toBeCloseTo(0.25);
    me.body.x = (GAS.canopy.x0 + GAS.canopy.x1) / 2; me.body.z = (GAS.canopy.z0 + GAS.canopy.z1) / 2; me.body.speed = 1;
    chapter8.drive?.(0.016, STILL, api);
    expect(me.damage).toBe(0); expect(log.some((l) => l.includes("gas station"))).toBe(true);
    const patrol = ch8State().fleet.cars.find((v) => v.police && v.ai)!;
    expect(patrol).toBeDefined(); expect(ch8State().fleet.nearest(patrol.body.x + 1, patrol.body.z)).not.toBe(patrol);
  });
  it("pedestrians: a car knocks one down (a tumble, no harm shown), it's heat; they get up and run off, then walk on", async () => {
    const { api, log } = fakeApi();
    chapter8.update?.(0, 0, at(PLAYER_CAR.x, PLAYER_CAR.z - 2.4)); chapter8.onInteract?.("car", api); await flush();
    const sb = ch8State().sandbox!, me = ch8State().driving!, p = sb.peds[0];
    me.body.x = p.x + 2.6; me.body.z = p.z; me.body.yaw = Math.PI / 2; me.body.speed = 8; // the car bearing down on them (it faces -x)
    chapter8.drive?.(0.016, STILL, api);
    expect(p.state).toBe("down"); expect(sb.wanted.heat).toBeGreaterThan(0); expect(log.some((l) => l.includes("Watch the sidewalk"))).toBe(true);
    for (let k = 0; k < 40; k++) chapter8.drive?.(0.1, STILL, api);
    expect(["run", "walk", "flee"]).toContain(p.state); expect(p.tilt).toBe(0); // back on their feet
  });

  it("a traffic light knocked down: its junction goes dark (a 4-way stop, no red to run there), it's heat; a spike strip pops a tyre", async () => {
    const { api, log } = fakeApi();
    chapter8.update?.(0, 0, at(PLAYER_CAR.x, PLAYER_CAR.z - 2.4)); chapter8.onInteract?.("car", api); await flush();
    const sb = ch8State().sandbox!, me = ch8State().driving!, sig = SIGNALS[0], pole = PROPS.find((q) => q.kind === "signal" && q.x === sig.x && q.z === sig.z)!;
    me.body.yaw = 0; me.body.x = sig.x; me.body.z = sig.z + 1.6; me.body.speed = 9;
    chapter8.drive?.(0.016, STILL, api);
    expect(pole.down).toBe(true); expect(ch8State().dark.has(sig.j)).toBe(true); expect(sb.wanted.heat).toBeGreaterThan(0);
    const before = me.damage; me.body.x = 0; me.body.z = -20; me.body.yaw = 0; me.body.speed = 10;
    sb.wanted.heat = 260; sb.wanted.stars = 4; sb.spikes.push({ x: 0, z: -20.5, yaw: 0, t: 0 }); // (strips are down only at 4+ stars)
    chapter8.drive?.(0.016, STILL, api);
    expect(me.damage).toBeGreaterThan(before + 0.25); expect(sb.spikes).toHaveLength(0); expect(log.some((l) => l.includes("Spike strip"))).toBe(true);
  });

  it("the cab job: take the cab at the taxi stand and a shift starts (the marker on the fare); a fare rides and pays; getting out clocks off with a summary card", async () => {
    const { api, log } = fakeApi();
    const taxi = ch8State().fleet.cars.find((v) => v.model === 9)!;
    chapter8.update?.(0, 0, at(taxi.body.x, taxi.body.z - 2.4)); chapter8.onInteract?.("car", api); await flush();
    const s = ch8State().cab!, me = ch8State().driving!;
    expect(me).toBe(taxi); expect(s.state).toBe("pickup"); expect(log.some((l) => l.includes("Cab shift on"))).toBe(true); // (get out of the cab to clock off)
    const [fx, fz] = s.target()!; expect(chapter8.markerTarget?.("roam")).toEqual([fx, SLAB, fz]);
    me.body.x = fx; me.body.z = fz; me.body.speed = 0;
    for (let k = 0; k < 10; k++) chapter8.drive?.(0.1, STILL, api);
    expect(s.state).toBe("ride"); expect(log.some((l) => l.startsWith("dialogue:"))).toBe(true);
    const [tx, tz] = s.target()!; me.body.x = tx; me.body.z = tz; me.body.speed = 0;
    for (let k = 0; k < 10; k++) chapter8.drive?.(0.1, STILL, api);
    expect(s.fares).toBe(1); expect(log.some((l) => l.includes("toast:Paid $"))).toBe(true);
    chapter8.onInteract?.("car", api); await flush(); // out of the cab
    expect(ch8State().cab).toBeNull(); expect(log).toContain("moment:Cab shift over");
  });

  it("a food stall smashes like the other props; at full damage the car goes up and you're thrown clear, the shell goes later", async () => {
    const { api, log } = fakeApi();
    chapter8.update?.(0, 0, at(PLAYER_CAR.x, PLAYER_CAR.z - 2.4)); chapter8.onInteract?.("car", api); await flush();
    const me = ch8State().driving!, stall = PROPS.find((q) => q.kind === "stall")!;
    me.body.yaw = 0; me.body.x = stall.x; me.body.z = stall.z + 2.9; me.body.speed = 9;
    chapter8.drive?.(0.016, STILL, api);
    expect(stall.down).toBe(true);
    me.damage = 1.2; me.body.speed = 0;
    chapter8.drive?.(0.016, STILL, api);
    expect(me.charred).toBe(0); expect(ch8State().driving).toBeNull();
    expect(api.sfx).toHaveBeenCalledWith("boom"); expect(log.some((l) => l.includes("Boom!"))).toBe(true);
    expect(api.placePlayer).toHaveBeenCalled(); expect(ch8State().fleet.nearest(me.body.x, me.body.z)).not.toBe(me); // a shell can't be driven
    chapter8.update?.(1, 0, at(me.body.x + 100, me.body.z)); for (let k = 0; k < 65; k++) chapter8.drive?.(1, STILL, api);
    expect(ch8State().fleet.cars).not.toContain(me); // gone once out of sight
    const near = ch8State().fleet.cars.find((c) => !c.ai && !c.police)!; near.charred = 0; chapter8.update?.(0, 0, at(near.body.x + 5, near.body.z)); // one you are looking at stays twenty seconds
    for (let k = 0; k < 15; k++) chapter8.drive?.(1, STILL, api); expect(ch8State().fleet.cars).toContain(near);
    for (let k = 0; k < 7; k++) chapter8.drive?.(1, STILL, api); expect(ch8State().fleet.cars).not.toContain(near);
  });
});

it("sending an application: he turns to the street, and the camera looks back at him and the shop", async () => {
  const { applyShot, JOBS: ALL } = await import("./ch8"), { APPLY: AT } = await import("./ch8-scene");
  expect(applyShot("fair")).toBeNull();
  for (const job of ALL.filter((j) => j !== "fair")) { const s = applyShot(job)!, dx = s.shot.cam[0] - AT[job][0], dz = s.shot.cam[2] - AT[job][1], d = Math.hypot(dx, dz);
    expect([s.x, s.z]).toEqual(AT[job]); expect((-Math.sin(s.yaw) * dx - Math.cos(s.yaw) * dz) / d).toBeGreaterThan(0.85); } // he faces the camera, a little aside
});
