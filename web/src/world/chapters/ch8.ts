import * as THREE from "three";
import type { ChapterApi, ChapterScene, DriveView, Moment, SequenceSpec } from "./types";
import type { DialogueLine, Interactable, Objective } from "../story/types";
import type { AmbienceSpec, Here } from "../engine/ambience";
import {
  buildTown, groundY, type Town, BOUNDS, CAR_BOUNDS, COLLIDERS, LIT, LOOPS, AI_START, PARKED, PLAYER_CAR, SPAWN, SLAB, ROADS, RH, EDGE,
  APPLY, CABINETS, BUS_STOP, WUST_DOOR, CLASS, DESK_X, DESK_Z, MY_SEAT, BOARD, carBox, block, CAR_CAP,
} from "./ch8-scene";
import { stepCar, collideCar, boundCar, bump, forward, MPH, type CarState } from "../engine/car";
import { Fleet, exitSpot, driverDoor, type Vehicle, type Walker } from "../engine/fleet";
import { ranRed, Rules, LIMIT_MPH, absorbBump } from "../engine/traffic";
import { pushOut } from "../engine/camera";
import { loadNpc, loadAvatarActor, type Character } from "../engine/characters";
import { VLOGS, localThumb } from "../story/vlogs";
import { GAMES } from "../../portfolio/data";

const NPC = (name: string) => `journey/npcs/${name}.glb`;
const CLIP = (name: string) => `journey/clips/${name}.glb`;
export const N_AI = AI_START.length; // the traffic is kept at this many cars

// ---------- the job hunt ----------
export const JOBS = ["tech", "cafe", "fair", "studio", "library"] as const;
export type Job = (typeof JOBS)[number];
const JOB_LABEL: Record<Job, string> = { tech: "Apply: Game Developer at Brightloop Tech", cafe: "Open the laptop and apply", fair: "Talk to the recruiters", studio: "Apply at Little Lantern Games", library: "Use a library computer to apply" };
export const APPLY_LINES: Record<Job, string> = {
  tech: "\"Now hiring: Game Developer.\" That's me, literally. Résumé, cover letter, one tiny prayer. Sent.",
  cafe: "Laptop open, latte cooling, portfolio link pasted. Application sent. Okay, one more sip.",
  fair: "Shook a lot of hands, told three recruiters about a yeti. Résumé handed over. Sent.",
  studio: "An indie studio making cozy games? I'd fix their bugs for snacks. Sent, with my nicest cover letter.",
  library: "Free Wi-Fi, quiet desks, zero distractions. Fine, one distraction. Application sent.",
};
const ALREADY: DialogueLine[] = [{ who: "You", text: "Already sent that one. Fingers crossed." }];
export const OPEN_TO_ROLES: Moment = {
  title: "Open to roles", sub: "Game developer · Unity, C#, WebGL and mobile · five applications out, and yours could be the one that answers",
  links: [{ label: "Get in touch →", href: "portfolio.html#contact" }],
};
export const INTRO_CARD: Moment = { title: "Now · Maryland", sub: "WUST · Software Design & Management · send applications, take any car, find the arcade side quests" };
export const NYC: Moment = { title: VLOGS.nycCelebrities.title, sub: "A weekend in New York, on the vlog", image: localThumb(VLOGS.nycCelebrities.id), vlog: VLOGS.nycCelebrities };

// ---------- the side quests: one arcade cabinet per game (the portfolio's own list) ----------
export const QUESTS = GAMES.filter((g) => g.l.length > 0).slice(0, CABINETS.length);
const firstLine = (d: string) => d.split(/(?<=\.)\s/)[0];
export const questCard = (k: number): Moment => {
  const g = QUESTS[k];
  return { tag: "Side quest found", title: g.n, sub: `${firstLine(g.d)} · ${g.tag.join(" · ")}`, image: g.i ? `img/${g.i}` : undefined, links: [{ label: "Play ↗", href: g.l[0][1], external: true }, { label: "Details", href: "portfolio.html#work" }] };
};
const hex = (c: string) => parseInt(c.slice(1), 16);

// ---------- the opening ----------
const CX = CLASS.x, CZ = CLASS.z;
/** The lecture: from the back of the room, past your seat, up to the board. */
export const LECTURE: SequenceSpec = {
  duration: 10, hideWorld: true, hidePlayer: true, group: "intro", groupLabel: "Skip intro",
  points: [[CX + 4.8, 2.4, CZ + 4.4], [CX + 2.2, 1.9, CZ + 3.2], [MY_SEAT[0] + 0.9, 1.5, MY_SEAT[1] + 1.1], [CX - 1.2, 1.7, CZ - 0.6], [CX + 0.6, 1.75, CZ - 1.8]],
  look: [[CX, 1.4, CZ - 2], [MY_SEAT[0], 1.0, MY_SEAT[1] - 0.6], [MY_SEAT[0], 1.0, MY_SEAT[1] - 0.8], BOARD, BOARD],
  lines: [
    { at: 0.6, who: "Professor", text: "Okay everyone: design patterns today. And yes, it's on the exam." },
    { at: 4.2, who: "You", text: "Maryland. A classroom on the other side of the world." },
    { at: 7.4, who: "You", text: "Software Design & Management. Okay. Let's do this." },
  ],
  onFrame(t01) { if (t01 < 1) seatActor(); },
};
const WALK_FROM: [number, number] = [WUST_DOOR[0], WUST_DOOR[1] - 0.3], WALK_TO: [number, number] = [SPAWN[0], SPAWN[1] - 0.8];
/** Class is out: you walk out of WUST, down the steps, into the street. */
export const WALK_OUT: SequenceSpec = {
  duration: 6.5, hidePlayer: true, group: "intro", groupLabel: "Skip intro",
  points: [[7, 2.2, -21], [5, 2.0, -22.5], [3, 1.9, -24.5]],
  look: [[0, 6, -33], [0, 2.5, -31], [WALK_TO[0], 1.4, WALK_TO[1]]],
  lines: [{ at: 0.45, who: "You", text: "Class done. Now: a job, a car, and this whole town to figure out." }],
  onFrame(t01) { walkActor(t01); },
};

// ---------- the sound: a small downtown at golden hour ----------
const inTown = (h: Here) => (h.seq >= 0 && Math.abs(h.z - CZ) < 20 ? 0 : 1);
export const AMB8: AmbienceSpec = {
  beds: [
    { noise: "brown", freq: 240, gain: 0.26, wobble: 0.35, level: inTown }, // traffic around the blocks
    { noise: "pink", freq: 1500, gain: 0.05, wobble: 0.5, level: inTown }, // open air
    { noise: "brown", freq: 180, gain: 0.08, level: (h) => 1 - inTown(h) }, // the lecture room's hush
  ],
  spots: [{ sfx: "horn", every: [8, 18], level: inTown }, { sfx: "bird", every: [4, 10], level: inTown }, { sfx: "murmur", every: [5, 9], level: (h) => 1 - inTown(h) }],
  music: { root: 196, mode: "bhupali", level: 0.75 },
  surface: (x, z) => (Math.abs(x) < 11 && Math.abs(z) < 11 ? "grass" : groundY(x, z) > 0 ? "stone" : "road"),
};

// ---------- state (per visit) ----------
let town: Town | null = null, fleet = new Fleet(LOOPS, CAR_CAP), driving: Vehicle | null = null, entering = false, rules = new Rules();
let visit = 0, now = 0, shake = 0, bumpCd = 0, respawnT = 0, camYaw = 0, meterKey = "", introStarted = false;
let applied = new Set<Job>(), found = new Set<number>();
let actor: Character | null = null, people: Character[] = [], walkers: { c: Character; w: Walker | null; t: number }[] = [];
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const me = new THREE.Vector3();
const COLS: THREE.Box3[] = [...COLLIDERS]; // static walls, then the parked cars (refreshed each frame)
const STATIC_N = COLLIDERS.length;
const carIt: Interactable = { id: "car", label: "Drive", position: [9999, 0, 9999], radius: 3.4 };

function seatActor() { if (!actor) return; actor.root.visible = true; actor.root.position.set(MY_SEAT[0], 0, MY_SEAT[1]); actor.root.rotation.y = 0; }
let walking = false;
function walkActor(t01: number) {
  if (!actor) return;
  if (t01 >= 1) { actor.root.visible = false; actor.setMotion(0); return; } // out of shot, and off its sitting loop for good
  if (!walking) { walking = true; actor.setMotion(1.15); }
  const k = Math.min(1, t01 / 0.85);
  actor.root.visible = true;
  actor.root.position.set(WALK_FROM[0] + (WALK_TO[0] - WALK_FROM[0]) * k, k < 0.3 ? 0.45 : SLAB, WALK_FROM[1] + (WALK_TO[1] - WALK_FROM[1]) * k); // the portico floor, then the sidewalk
  actor.root.rotation.y = Math.PI; // facing the street (+z)
  if (k >= 1) actor.setMotion(0);
}

/** The fleet as it starts: your blue car at the kerb outside WUST, the parked cars, the traffic. */
export function startFleet(): Fleet {
  const f = new Fleet(LOOPS, CAR_CAP);
  f.park(PLAYER_CAR.x, PLAYER_CAR.z, PLAYER_CAR.yaw, 0x2f7de1);
  for (const [x, z, yaw] of PARKED) f.park(x, z, yaw);
  for (const [l, s] of AI_START) f.addAi(LOOPS[l], LOOPS[l].len * s);
  return f;
}
/** The colliders now: the static walls and every parked car (not the traffic, not the one you drive). */
export function syncColliders() {
  COLS.length = STATIC_N;
  for (const v of fleet.cars) if (!v.ai && !v.driven) COLS.push(carBox(v.body.x, v.body.z, v.body.yaw));
}
/** A released driver: one of the two walkers steps out and heads for the sidewalk; gone after a few seconds. */
function release(w: Walker) {
  const slot = walkers.find((s) => !s.w) ?? walkers.sort((a, b) => b.t - a.t)[0];
  if (!slot) return;
  slot.w = { ...w }; slot.t = 0;
  slot.c.root.visible = true; slot.c.root.position.set(w.x, groundY(w.x, w.z), w.z); slot.c.setMotion(1.3);
}
const enterShot = (c: CarState): SequenceSpec => {
  const [fx, fz] = forward(c.yaw), [dx, dz] = driverDoor(c, 3.2);
  return { duration: 0.9, points: [[dx - fx * 1.5, 1.9, dz - fz * 1.5], [c.x - fx * 7.5, 3.2, c.z - fz * 7.5]], look: [[c.x, 1.1, c.z], [c.x + fx * 4, 1.2, c.z + fz * 4]] };
};

function exitCar(api: ChapterApi) {
  const v = driving!, c = v.body;
  if (Math.abs(c.speed) > 3) { api.toast("Slow down to get out"); return; }
  syncColliders();
  const spot = exitSpot(c, COLS, BOUNDS, fleet.cars.map((o) => o.body));
  if (!spot) { api.toast("No room to get out here"); return; }
  fleet.leave(v); driving = null; meterKey = "";
  api.placePlayer(spot[0], spot[1], c.yaw); api.setMeter(null);
  syncColliders();
}

export const chapter8: ChapterScene = {
  id: 8,
  time: "golden",
  era: "college", // the hoodie in Maryland
  ambience: AMB8,
  // a warm, clear autumn light over a small downtown (the town is small: less haze than the shared presets)
  sky: { golden: { dens: 0.0014, exp: 0.7, hemi: 0.62 }, morning: { dens: 0.0012 }, dusk: { dens: 0.0018, exp: 1.15 } },
  colliders: COLS,
  async build(scene) {
    const mine = ++visit;
    fleet = startFleet(); driving = null; entering = false; rules = new Rules(); shake = bumpCd = respawnT = 0; meterKey = ""; introStarted = false; walking = false;
    applied = new Set(); found = new Set(); actor = null; people = []; walkers = []; seed = 1;
    carIt.position = [9999, 0, 9999]; carIt.label = "Drive";
    town = buildTown(scene);
    town.tintCabinets(QUESTS.map((g) => hex(g.c)), QUESTS.map(() => false));
    town.updateLights(0); town.drawCars(fleet.cars); syncColliders();
    const myPeople: Character[] = [], myWalkers: typeof walkers = [];
    people = myPeople; walkers = myWalkers;
    const lecture = town.lecture;
    const CAST: [string, string][] = [["male-05", "sitting-writing"], ["female-08", "sitting-idle"], ["male-06", "sitting-writing"], ["female-09", "sitting-writing"], ["male-10", "sitting-idle"], ["male-15", "sitting-writing"]];
    const seats = DESK_X.flatMap((x) => DESK_Z.map((z) => [x, z + 0.75] as [number, number])).filter(([x, z]) => !(x === MY_SEAT[0] && z === MY_SEAT[1]));
    const ok = <T,>(p: Promise<T>) => p.catch((e) => { console.warn("ch8: a figure failed to load", e); return null; });
    await Promise.all([
      ok(loadNpc(NPC("male-32"))).then((c) => { if (!c || mine !== visit) return; c.root.position.set(CX - 2.6, 0, CZ - CLASS.d / 2 + 1.1); c.root.rotation.y = Math.PI * 0.92; c.play("talk"); lecture.add(c.root); myPeople.push(c); }), // the professor, at the board
      ...CAST.map(([n, clip], k) => ok(loadNpc(NPC(n), undefined, CLIP(clip))).then((c) => { if (!c || mine !== visit) return; const [x, z] = seats[[0, 2, 3, 5, 6, 7][k]]; c.root.position.set(x, 0, z); lecture.add(c.root); myPeople.push(c); })),
      ok(loadAvatarActor("college", CLIP("sitting-writing"))).then((c) => { if (!c || mine !== visit) return; c.root.visible = false; scene.add(c.root); actor = c; }), // you, in class and walking out
      ...["male-05", "female-08"].map((n) => ok(loadNpc(NPC(n))).then((c) => { if (!c || mine !== visit) return; c.root.visible = false; scene.add(c.root); myWalkers.push({ c, w: null, t: 0 }); })), // drivers who get out
    ]);
  },
  setLamps(level) { town?.setLamps(level); },
  showWorld(v) { if (!town) return; town.town.visible = v; town.lecture.visible = !v; },
  update(t, dt, player) {
    now = t;
    if (player) me.copy(player);
    for (const c of people) c.update(dt);
    actor?.update(dt);
    fleet.step(LIT, t, dt, driving || !player ? [] : [player]);
    if ((respawnT -= dt) <= 0) { respawnT = 1; fleet.respawn(N_AI, me, rnd); }
    syncColliders();
    town?.drawCars(fleet.cars); town?.updateLights(t);
    // the "E · Drive" prompt sits on the nearest car you could take (or yours, to get out)
    const v = driving ?? (entering ? null : fleet.nearest(me.x, me.z));
    carIt.position = v ? [v.body.x, groundY(v.body.x, v.body.z), v.body.z] : [9999, 0, 9999];
    carIt.label = driving ? "Get out" : "Drive";
    for (const s of walkers) {
      if (!s.w) continue;
      s.t += dt;
      const w = s.w, [dx, dz] = s.t < 1.4 ? [w.bx, w.bz] : [w.dx, w.dz];
      w.x += dx * 1.3 * dt; w.z += dz * 1.3 * dt;
      const p = s.c.root.position.set(w.x, 0, w.z); pushOut(p, COLLIDERS, 0.4); w.x = p.x; w.z = p.z; p.y = groundY(p.x, p.z);
      s.c.root.rotation.y = Math.atan2(-dx, -dz);
      s.c.update(dt);
      if (s.t > 7) { s.w = null; s.c.root.visible = false; } // off along the sidewalk, and gone
    }
  },
  drive(dt, ctl, api): DriveView | null {
    if (!driving) return null;
    const c = driving.body, prev = { x: c.x, z: c.z };
    stepCar(c, { throttle: ctl.throttle, steer: ctl.steer, handbrake: ctl.brake }, dt);
    collideCar(c, COLLIDERS); boundCar(c, CAR_BOUNDS);
    bumpCd -= dt;
    for (const o of fleet.cars) {
      if (o === driving) continue;
      const before = { x: o.body.x, z: o.body.z }, j = bump(c, o.body);
      if (!j) continue;
      if (o.ai) absorbBump(o.ai, before);
      if (bumpCd <= 0) { api.sfx("honk"); shake = Math.min(1, 0.35 + j / 10); bumpCd = 1; }
    }
    if (ctl.horn) api.sfx("honk");
    for (const e of rules.step(dt, { speed: c.speed, red: ranRed(prev, c, LIT, now) }))
      api.toast(e === "red" ? `Ticket! Red light · Tickets: ${rules.tickets}` : e === "speed" ? `Ticket! Speeding · Tickets: ${rules.tickets}` : `Good driver ${"★".repeat(rules.stars)}`);
    const mph = Math.round(Math.abs(c.speed) * MPH), label = `mph · limit ${LIMIT_MPH} · Tickets ${rules.tickets}${rules.stars ? " · " + "★".repeat(rules.stars) : ""}`;
    if (label + mph !== meterKey) { meterKey = label + mph; api.setMeter({ label, value: mph }); }
    // the chase camera: behind the car, swinging round after it; a bump shakes it
    let d = c.yaw - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); camYaw += d * (1 - Math.exp(-dt * 3.5));
    shake *= Math.exp(-dt * 5);
    const [fx, fz] = forward(camYaw), sh = shake * 0.35, y = groundY(c.x, c.z) * 0.6;
    return {
      seat: new THREE.Vector3(c.x, y, c.z), yaw: c.yaw, speed: c.speed,
      cam: new THREE.Vector3(c.x - fx * 7.2 + (rnd() - 0.5) * sh, y + 3.1 + (rnd() - 0.5) * sh, c.z - fz * 7.2 + (rnd() - 0.5) * sh),
      look: new THREE.Vector3(c.x + fx * 4, y + 1.2, c.z + fz * 4),
    };
  },
  spawn: new THREE.Vector3(SPAWN[0], SLAB, SPAWN[1]),
  bounds: BOUNDS,
  groundY,
  objectives: [
    ...JOBS.map((j): Objective => ({ id: `app-${j}`, text: "Applications sent", group: "apps", target: `apply-${j}` })),
    { id: "roam", text: "Maryland is yours: drive, explore, find the side quests" }, // never completes: a sandbox, no ending
    ...QUESTS.map((_, k): Objective => ({ id: `sq-${k}`, text: "Side quests", group: "sq", optional: true })),
  ],
  interactables: [
    { id: "intro", label: "", position: [SPAWN[0], SLAB, SPAWN[1]], radius: 3, auto: true }, // you start inside it: the opening plays at once
    carIt,
    ...JOBS.map((j): Interactable => ({ id: `apply-${j}`, label: JOB_LABEL[j], position: [APPLY[j][0], SLAB, APPLY[j][1]], radius: 2.2, completes: `app-${j}` })),
    { id: "nyc", label: "Watch the NYC vlog", position: [BUS_STOP.x + 2.9, SLAB, BUS_STOP.z + 0.4], radius: 2.0 },
    ...CABINETS.slice(0, QUESTS.length).map(([x, z, ry], k): Interactable => ({ id: `cab-${k}`, label: `Play: ${QUESTS[k].n}`, position: [x - Math.sin(ry) * 1.0, SLAB, z - Math.cos(ry) * 1.0], radius: 1.8 })),
  ],
  minimap: {
    extent: 72,
    roads: ROADS.flatMap((R) => [{ x0: R - RH, z0: -EDGE, x1: R + RH, z1: EDGE, w: 0 }, { x0: -EDGE, z0: R - RH, x1: EDGE, z1: R + RH, w: 0 }]),
    blocks: [{ ...block(1, 1), color: "#4f6b34" }, { ...block(1, 0), color: "#7a3a2c" }],
    dots: () => [
      ...JOBS.filter((j) => !applied.has(j)).map((j) => ({ x: APPLY[j][0], z: APPLY[j][1], color: "#ffb347" })),
      ...CABINETS.slice(0, QUESTS.length).filter((_, k) => !found.has(k)).map(([x, z]) => ({ x, z, color: "#c084fc" })),
    ],
  },
  onInteract(id, api) {
    const mine = visit;
    if (id === "intro") {
      if (introStarted) return true;
      introStarted = true;
      void (async () => {
        await api.sequence(LECTURE);
        if (mine !== visit) return;
        await api.sequence(WALK_OUT);
        if (mine !== visit) return;
        if (actor) actor.root.visible = false;
        api.placePlayer(SPAWN[0], SPAWN[1], -Math.PI / 2); // on the sidewalk, facing your car down the street
        await api.moment(INTRO_CARD); // holds the screen: a skipped opening never hands back control mid-shot
      })();
      return true;
    }
    if (id === "car") {
      if (entering) return true;
      if (driving) { exitCar(api); return true; }
      const v = fleet.nearest(me.x, me.z);
      if (!v) return true;
      entering = true;
      const w = fleet.take(v); // a traffic car stops; its driver gets out
      if (w) release(w);
      syncColliders();
      const [dx, dz] = driverDoor(v.body);
      api.placePlayer(dx, dz, v.body.yaw); // at the driver's door
      void (async () => {
        await api.sequence(enterShot(v.body)); // in, and the camera slides round behind
        if (mine !== visit) return;
        entering = false; driving = v; camYaw = v.body.yaw;
      })();
      return true;
    }
    const job = /^apply-(\w+)$/.exec(id)?.[1] as Job | undefined;
    if (job && JOBS.includes(job)) {
      if (applied.has(job)) { void api.dialogue(ALREADY); return true; }
      applied.add(job);
      void (async () => {
        await api.dialogue([{ who: "You", text: APPLY_LINES[job] }]);
        if (mine !== visit) return;
        api.complete(`app-${job}`);
        if (applied.size === JOBS.length) await api.moment(OPEN_TO_ROLES); // then the town carries on
      })();
      return true;
    }
    if (id === "nyc") { void api.moment(NYC); return true; }
    const cab = /^cab-(\d+)$/.exec(id);
    if (cab) {
      const k = Number(cab[1]);
      if (!found.has(k)) { found.add(k); api.complete(`sq-${k}`); town?.tintCabinets(QUESTS.map((g) => hex(g.c)), QUESTS.map((_, i) => found.has(i))); }
      void api.moment(questCard(k));
      return true;
    }
  },
  npcs: [
    { url: NPC("female-31"), position: [2.6, SLAB, 1.9], rotationY: Math.PI, motion: "talk" }, // a recruiter at the fair
    { url: NPC("male-32"), position: [-2.4, SLAB, 1.9], rotationY: Math.PI, motion: "idle" }, // and another
    { url: NPC("female-31"), position: [APPLY.cafe[0] + 0.9, SLAB, APPLY.cafe[1] + 2.2], rotationY: -Math.PI / 2, motion: "idle" }, // the barista, out front
    { url: NPC("female-08"), position: [12.6, SLAB, 0], rotationY: 0, motion: "walk", patrol: { axis: "z", range: 7 } }, // students walking by the park
    { url: NPC("male-06"), position: [-12.6, SLAB, -2], rotationY: 0, motion: "walk", patrol: { axis: "z", range: 6 } },
  ],
};

/** For tests: the live state. */
export const ch8State = () => ({ fleet, driving, entering, applied, found, rules, cols: COLS, carIt });
