import { AFTERNOON, dayAt } from "./ch8-day";
import * as THREE from "three";
import { memories } from "../story/memories";
import type { ChapterApi, ChapterScene, DriveView, Moment, SequenceSpec } from "./types";
import type { DialogueLine, Interactable, Objective } from "../story/types";
import type { AmbienceSpec, Here } from "../engine/ambience";
import {
  buildTown, groundY, SIGNALS, type Town, BOUNDS, CAR_BOUNDS, COLLIDERS, LIT, LOOPS, AI_START, PARKED, PLAYER_CAR, SPAWN, SLAB, ROADS, RH, EDGE,
  APPLY, PLACES, CABINETS, BUS_STOP, CLASS, DESK_X, DESK_Z, MY_SEAT, carBox, block, CAR_CAP, PROPS, SHOP_N, TENT, POLICE_DOOR, KERB,
} from "./ch8-scene";
import { HOUSES, houseFront } from "./ch8-districts";
import { LINES, WORLD, NAV_BOUNDS, beyond, isRoad, PARK_PLOT, LAKE, WATER, outOfLake, HIDEOUTS, GAS } from "./ch8-districts";
import { BAY_LINE, EDGE_LINE, keepIn, RING } from "./ch8-edge";
import { TREES } from "./ch8-scene";
import { Sandbox, newPed, type Ev, type Ped } from "./ch8-sandbox";
import { RagdollPool, chainPose } from "../engine/ragdoll";
import { loadNavigator, type Navigator } from "../engine/navmesh";
import { loadCarModels } from "./ch8-cars";
import { loadKits } from "./ch8-kits";
import { CabShift, FOOD, TOW, type Spot } from "./ch8-cab";
import { makeTowRig, TOW_MODEL } from "./ch8-tow";
import { buildPlay, Course, Jump, JOG_PTS, RACE_PTS, HOOP, DUCK_SPOT, RAMP } from "./ch8-play";
import { memoryCount } from "../story/memories";
import { dressOfficer } from "./ch8-officer";
import { lakeMirror, pond } from "../engine/mirror";
import { showers, underRain, weather } from "../engine/weather";
import { ARRIVE, enterShot, EVENING, EVENING_P, leafFall, LECTURE, set, stopShot, WALK_OUT } from "./ch8-film";
import { qualityNow } from "../engine/renderer";
import { PROP_R } from "../engine/props";
import { fineFor } from "../engine/wanted";
import { canFight, isFeisty } from "../engine/fight-back";
import type { Fighter } from "./types";
import { collideCar, boundCar, forward, type CarState } from "../engine/car";
import { stepVehicle, newSim, paramsFor, gearLabel, GRIP, type Sim } from "../engine/vehicle";
import { Fleet, exitSpot, driverDoor, type Vehicle, type Walker } from "../engine/fleet";
import { ranRed, Rules } from "../engine/traffic";
import { pushOut } from "../engine/camera";
import { loadNpc, loadAvatarActor, type Character } from "../engine/characters";
import { outfit } from "../engine/person";
import { wearBag } from "../engine/bag";
import { VLOGS, localThumb } from "../story/vlogs";
import { GAMES } from "../../portfolio/data";

const NPC = (name: string) => `journey/npcs/${name}.glb`;
const CLIP = (name: string) => `journey/clips/${name}.glb`;
export const N_AI = AI_START.length + 1; // the traffic is kept at this many cars (the patrol car included)

// ---------- the job hunt ----------
export const JOBS = ["tech", "cafe", "fair", "studio", "library"] as const;
export type Job = (typeof JOBS)[number];
const JOB_LABEL: Record<Job, string> = { tech: "Apply: Game Developer at Brightloop Tech", cafe: "Open the laptop and apply", fair: "Talk to the recruiters", studio: "Apply at Little Lantern Games", library: "Use a library computer to apply" };
/** Sending an application: he turns round to the street, the shop and its sign behind him (the fair is open ground: the usual shot works). */
const OUT = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] } as const, SIDE: Partial<Record<Job, number>> = {};
export function applyShot(job: Job) {
  if (job === "fair") return null;
  const [x, z] = APPLY[job], [nx, nz] = OUT[PLACES[job].front as keyof typeof OUT], k = SIDE[job] ?? 1, at = (n: number, l: number, y: number): [number, number, number] => [x + nx * n - nz * l * k, SLAB + y, z + nz * n + nx * l * k];
  return { x, z, yaw: Math.atan2(-nx, -nz), shot: { cam: at(2.0, 0.85, 1.5), look: at(0, -0.22, 1.36), fov: 38, blur: 0.35 } };
}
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
const ARREST_LINES = [
  "I told them I was only testing the traffic AI. They did not laugh.",
  "In my defence, the physics were very convincing.",
  "Note to self: the speed limit is not a suggestion. It is a sign.",
  "Officer, I build games. This was research. ...Yes, I'll pay the fine.",
];
export const arrestCard = (stars: number, k: number): Moment => ({ title: "You've been arrested", sub: `Fine: $${fineFor(stars)} · "${ARREST_LINES[k % ARREST_LINES.length]}"` });
export const NYC: Moment = { title: VLOGS.nycCelebrities.title, sub: "A weekend in New York, on the vlog", image: localThumb(VLOGS.nycCelebrities.id), vlog: VLOGS.nycCelebrities };

// ---------- the side quests: one arcade cabinet per game (the portfolio's own list) ----------
export const QUESTS = GAMES.filter((g) => g.l.length > 0).slice(0, CABINETS.length);
const firstLine = (d: string) => d.split(/(?<=\.)\s/)[0];
export const questCard = (k: number): Moment => {
  const g = QUESTS[k];
  return { tag: "Side quest found", title: g.n, sub: `${firstLine(g.d)} · ${g.tag.join(" · ")}`, image: g.i ? `img/${g.i}` : undefined, links: [{ label: "Play ↗", href: g.l[0][1], external: true }, { label: "Details", href: "portfolio.html#work" }] };
};
const hex = (c: string) => parseInt(c.slice(1), 16);

export { ARRIVE, EVENING, LECTURE, WALK_OUT };
const CX = CLASS.x, CZ = CLASS.z;
// ---------- the sound: a small downtown at golden hour ----------
const inTown = (h: Here) => (h.seq >= 0 && Math.abs(h.z - CZ) < 20 ? 0 : 1);
/** What the tyres (and feet) are on: grass in the parks, the sidewalks' stone, else road. */
const AMB8_SURFACE = (x: number, z: number) => ((beyond(x, z) && !isRoad(x, z)) || (Math.abs(x) < 11 && Math.abs(z) < 11) || (x > PARK_PLOT.x0 + 3 && x < PARK_PLOT.x1 - 3 && z > PARK_PLOT.z0 + 3 && z < PARK_PLOT.z1 - 3) ? "grass" : groundY(x, z) > 0 ? "stone" : "road");
export const AMB8: AmbienceSpec = {
  beds: [
    { noise: "brown", freq: 240, gain: 0.26, wobble: 0.35, level: inTown }, // traffic around the blocks
    { noise: "pink", freq: 1500, gain: 0.05, wobble: 0.5, level: inTown }, // open air
    { noise: "brown", freq: 180, gain: 0.08, level: (h) => 1 - inTown(h) }, // the lecture room's hush
    { noise: "pink", freq: 5200, gain: 0.17, wobble: 0.15, level: (h) => inTown(h) * weather.rain.value }, { noise: "brown", freq: 700, gain: 0.12, wobble: 0.2, level: (h) => inTown(h) * weather.rain.value }, // the night's shower: the patter and the roar behind it
  ],
  spots: [{ sfx: "horn", every: [8, 18], level: inTown }, { sfx: "bird", every: [4, 10], level: inTown }, { sfx: "murmur", every: [5, 9], level: (h) => 1 - inTown(h) }],
  music: { root: 196, mode: "bhupali", level: 0.75 },
  surface: (x, z) => AMB8_SURFACE(x, z),
};

// ---------- state (per visit) ----------
let town: Town | null = null, fleet = new Fleet(LOOPS, CAR_CAP), driving: Vehicle | null = null, entering = false, rules = new Rules();
let visit = 0, now = 0, shake = 0, bumpCd = 0, respawnT = 0, camYaw = 0, meterKey = "", introStarted = false, arresting = false, arrests = 0;
let treeBoxes: THREE.Box3[] = [], repaired = false;
/** The cab job: where fares wait and go (downtown's kerbs, the houses' front walks); the shift while you drive a taxi. */
export const FARE_SPOTS: Spot[] = [...KERB.filter((_, k) => k % 3 === 0).map((p): Spot => [p.x, p.z]), ...HOUSES.filter((_, k) => k % 4 === 1).map((h): Spot => { const f = houseFront(h); return [f.x, f.z]; })];
export const TAXI_STAND = PARKED[0];
const isTaxi = (v: Vehicle) => v.model === 21 || v.model === 9;
// the other odd jobs, in the cab's frame: food delivery (orders from the kerbs by the restaurants to the houses) and tow
// jobs (a broken-down car at a kerb, to the gas station's garage); start one on foot (the café / the garage), then take any car
export const FOOD_FROM: Spot[] = KERB.filter((_, k) => k % 5 === 2).slice(0, 8).map((p): Spot => [p.x, p.z]);
export const FOOD_TO: Spot[] = HOUSES.map((h): Spot => { const f = houseFront(h); return [f.x, f.z]; });
export const GARAGE: Spot = [(GAS.canopy.x0 + GAS.canopy.x1) / 2, (GAS.canopy.z0 + GAS.canopy.z1) / 2];
export const TOW_FROM: Spot[] = KERB.filter((_, k) => k % 4 === 1).map((p): Spot => [p.x, p.z]);
export const JOB_SPOTS = { food: [APPLY.cafe[0], APPLY.cafe[1] + 3.5] as Spot, tow: [GARAGE[0], GAS.canopy.z1 - 1.2] as Spot };
let pending: "food" | "tow" | null = null, towed: ReturnType<typeof makeTowRig> | null = null;
const jobsDone = { cab: 0, food: 0, tow: 0 };
// the park and the streets (ch8-play): hoops, the jogging trial, the ducks; the street race, the stunt ramp
let rain: ReturnType<typeof showers> | null = null, dayNow: number | null = null; // the shower; where in the day it is while the day runs
let play: ReturnType<typeof buildPlay> | null = null, jog = new Course(JOG_PTS, 4.5), race = new Course(RACE_PTS, 7), jump = new Jump(), jogging = false;
const played = { hoops: 0, fed: 0 };
const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
export const PLAY_SPOTS = { hoops: [HOOP.x - 3.2, HOOP.z] as Spot, jog: JOG_PTS[0], ducks: DUCK_SPOT };
/** The park and street activities each frame (from drive(): it has the api): the jog on foot, the race and the ramp in a car. */
function stepPlay(dt: number, api: ChapterApi) {
  if (jogging && !driving) {
    const e = jog.step(dt, me.x, me.z);
    if (e === "start") api.toast("Time trial: once round the lake!");
    if (e === "lap") { api.toast(`Lap ${fmt(jog.last)} · best ${fmt(jog.best)}`); api.sfx("bell", 0.5); }
    const off = Math.min(...JOG_PTS.map(([x, z]) => Math.hypot(me.x - x, me.z - z))) > 16;
    if (off) { jogging = false; jog.stop(); api.toast("Time trial stopped"); api.setMeter(null); meterKey = ""; }
    else { const m = { label: jog.running ? `Jog ${fmt(jog.t)}${jog.best ? ` · best ${fmt(jog.best)}` : ""}` : "Jog: start at the marker", value: jog.running ? Math.round((jog.next / JOG_PTS.length) * 100) : 0 }; if (m.label + m.value !== meterKey) { meterKey = m.label + m.value; api.setMeter(m); } }
  }
}
/** In a car: the race's rings and the ramp (after the traffic rules, so a jump's score isn't hidden by a ticket's toast). */
function stepDrivePlay(dt: number, api: ChapterApi) {
  if (!driving) return;
  const c = driving.body, e = race.step(dt, c.x, c.z);
  if (e === "start") api.toast("Street race! Through the rings round downtown");
  if (e === "cp") api.sfx("shift", 0.6);
  if (e === "lap") { api.toast(`Race ${fmt(race.last)} · best ${fmt(race.best)}`); api.sfx("bell", 0.6); race.stop(); }
  const j = jump.step(dt, c);
  if (j === "launch") api.toast("Air!");
  else if (typeof j === "number") { api.toast(`Jump ${jump.dist.toFixed(1)} m · score ${j}${j === jump.best ? " · best!" : ` · best ${jump.best}`}`); api.sfx("thunk", 1.2); }
}
let cab: CabShift | null = null, cabFigs: Character[] = [], dropFig: { k: number; x: number; z: number; yaw: number; t: number } | null = null;
/** Fighting back (engine/fight-back.ts, run by game.ts): the sidewalk people who may (adults only, about 1 in 5 feisty by the hash of their id) and the officer on foot. */
const pedFighters = new WeakMap<Ped, Fighter>(), officerFighter: Fighter = { id: "ch8-officer", cop: true, get x() { return sandbox?.officer.x ?? 0; }, set x(v) { if (sandbox) sandbox.officer.x = v; }, get z() { return sandbox?.officer.z ?? 0; }, set z(v) { if (sandbox) sandbox.officer.z = v; }, yaw: 0 };
function pedFighter(p: Ped, k: number): Fighter {
  let f = pedFighters.get(p);
  if (!f) { const id = `ch8-ped-${k}`; pedFighters.set(p, f = { id, feisty: isFeisty(id, PED_CAST[k]), get x() { return p.x; }, set x(v) { p.x = v; }, get z() { return p.z; }, set z(v) { p.z = v; }, get yaw() { return p.yaw; }, set yaw(v) { p.yaw = v; }, get down() { return p.state !== "walk" && !p.fight; }, get fight() { return !!p.fight; }, set fight(v) { p.fight = v; } }); }
  return f;
}
const FIGHTERS: Fighter[] = [];
let sandbox: Sandbox | null = null, officer: Character | null = null, station: Character[] = [], arrestShot = false, evening = false, pedFigs: Character[] = [];
/** The pedestrians' sidewalks (x0, z0, x1, z1): up and down a block each. */
export const PED_PATHS: [number, number, number, number][] = [[-14, -27.6, 12, -27.6], [27.6, 26, 27.6, 54], [-14, 12.4, 14, 12.4], [26, -12.4, 54, -12.4], [-27.6, -54, -27.6, -26], [-54, 27.6, -26, 27.6]];
const PED_CAST = ["male-32", "female-09", "male-15", "female-31", "male-06", "male-32"]; // ids hash: ped 0 is feisty; 0 and 3 are the adults added so someone can fight back
let sims = new Map<number, Sim>(), hood = false, lastShift = 0, lastGround = 0, manual = false; // each car's sim state; the hood cam; the manual gearbox
let applied = new Set<Job>(), found = new Set<number>();
let people: Character[] = [], walkers: { c: Character; w: Walker | null; t: number }[] = [];
// capable devices only (pointer + above Lite): Jolt ragdolls for a car hit, a Recast navmesh for the people's detours. Elsewhere both stay null: the pose tumble and the straight walks.
let rag: RagdollPool | null = null, nav: Navigator | null = null; const pedLast = new WeakMap<Ped, Ped["state"]>();
export const NAV_BUILD_DELAY = 1500; // ms after the chapter is up (the build is one synchronous WASM call: keep it off the first frames)
/** A ped changed state: give it a detour (flee / run away from the hit around the buildings; back to its sidewalk after). */
function replan(p: Ped, prev: Ped["state"]) {
  if (!nav) return;
  if (p.state === "flee" || p.state === "run") p.nav = nav.route(p.x, p.z, p.x + p.fx * 7, p.z + p.fz * 7) ?? undefined;
  else if (p.state === "walk" && (prev === "flee" || prev === "run" || prev === "shaken")) { const [x0, z0, x1, z1] = p.path; p.nav = nav.route(p.x, p.z, x0 + (x1 - x0) * p.s, z0 + (z1 - z0) * p.s) ?? undefined; }
}
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const me = new THREE.Vector3();
const COLS: THREE.Box3[] = [...COLLIDERS]; // static walls, then the parked cars (refreshed each frame)
const STATIC_N = COLLIDERS.length;
const carIt: Interactable = { id: "car", label: "Drive", position: [9999, 0, 9999], radius: 3.4 };

/** The fleet as it starts: your blue car at the kerb outside WUST, the parked cars, the traffic. */
export function startFleet(): Fleet {
  const f = new Fleet(LOOPS, CAR_CAP);
  f.park(PLAYER_CAR.x, PLAYER_CAR.z, PLAYER_CAR.yaw, 0x2a4a72, 5); // yours: the sports sedan, in a deep blue
  PARKED.forEach(([x, z, yaw], k) => f.park(x, z, yaw, k === 0 ? 0xffffff : undefined, k === 0 ? 9 : k === 2 ? 7 : undefined)); // the first: a cab at the taxi stand (take it: a cab shift); the third: an SUV outside the tech office
  // the only police about when nobody's wanted: a cruiser parked at the station, one on patrol round it (no lights, no siren)
  const parkedCruiser = f.park(-70.6, -37, 0, 0xffffff, 0); parkedCruiser.police = true; parkedCruiser.driven = true;
  const patrol = f.addAi(LOOPS[LOOPS.length - 1], 20); patrol.police = true; patrol.model = 0;
  f.rare = 0.06; // now and then it turns up in traffic too
  for (const [l, s] of AI_START) f.addAi(LOOPS[l], LOOPS[l].len * s);
  return f;
}
/** The colliders now: the static walls and every car on the road, parked or moving (not the one you drive): the walker can't enter a car's box. */
export function syncColliders() {
  COLS.length = STATIC_N;
  for (const v of fleet.cars) if (v !== driving) COLS.push(carBox(v.body.x, v.body.z, v.body.yaw, v.model));
}
/** A released driver: one of the two walkers steps out and heads for the sidewalk; gone after a few seconds. */
function release(w: Walker) {
  const slot = walkers.find((s) => !s.w) ?? walkers.sort((a, b) => b.t - a.t)[0];
  if (!slot) return;
  slot.w = { ...w }; slot.t = 0;
  slot.c.root.visible = true; slot.c.root.position.set(w.x, groundY(w.x, w.z), w.z); slot.c.setMotion(1.3);
}
/** Whether a camera (or a person) can stand here: clear of the walls and of every car. */
const roomAt = (x: number, z: number, r = 0.35) => !COLS.some((b) => x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r);
const FRONT = (c: CarState) => { const [fx, fz] = forward(c.yaw), [x, z] = driverDoor(c, 3.6); return roomAt(x + fx * 2.4, z + fz * 2.4) ? 1 : -1; };

/** Clocking off the cab: the takings on a small card (the shift plays on until you get out, like a mini game). */
function endShift(api: ChapterApi) {
  if (!cab) return;
  const card = cab.summary(); cab = null; dropFig = null; for (const f of cabFigs) if (f) f.root.visible = false;
  void api.moment(card);
}
function exitCar(api: ChapterApi) {
  const v = driving!, c = v.body;
  if (Math.abs(c.speed) > 3) { api.toast("Slow down to get out"); return; }
  syncColliders();
  COLS.push(carBox(c.x, c.z, c.yaw, v.model)); // the car you leave is a wall too, so the spot is outside its box
  const spot = exitSpot(c, COLS, BOUNDS, fleet.cars.map((o) => o.body));
  if (!spot) { api.toast("No room to get out here"); return; }
  fleet.leave(v); driving = null; meterKey = ""; api.sfx("cardoor"); api.gauge(null); sims.delete(v.id);
  endShift(api);
  api.placePlayer(spot[0], spot[1], c.yaw); api.setMeter(null);
  syncColliders();
}

const MEM = memories(8, [
  { id: "map", at: [-12, SLAB, -28.6], name: "A campus map", thought: "The first week, this map lived in my pocket." },
  { id: "ticket", at: [5.6, SLAB, -27.2], name: "A bus ticket", thought: "My first bus here. Wrong direction, twice." }, // by the bus shelter, just west of it
  { id: "sleeve", at: [-3.4, SLAB, -33.2], name: "A coffee sleeve", thought: "The coffee here is enormous. Still not used to it." },
  { id: "postcard", at: [3.1, 0.45, -42.9], name: "A postcard home", thought: "Wrote it, never sent it. Some things you say in person." },
]); // the hidden memories (story/memories)

export const chapter8: ChapterScene = {
  id: 8,
  time: "golden",
  era: "college", // the hoodie in Maryland
  ao: false, // a big sunlit town: no AO pass (it would draw every mesh twice)
  ambience: AMB8,
  // a warm, clear autumn light over a small downtown (the town is small: less haze than the shared presets)
  day: { minutes: 16, at: (p) => { dayNow = p; return underRain(dayAt(p), weather.rain.value); } }, // afternoon, sunset, a lit night, morning (chapters/ch8-day.ts)
  sky: { golden: AFTERNOON, morning: { dens: 0.0012, clouds: 0.6 }, dusk: { dens: 0.0018, exp: 1.15 } },
  colliders: COLS,
  async build(scene) {
    MEM.build(scene);
    const mine = ++visit;
    sims = new Map(); hood = false; manual = false; lastGround = 0;
    fleet = startFleet(); driving = null; entering = false; rules = new Rules(); shake = bumpCd = respawnT = 0; meterKey = ""; introStarted = false;
    applied = new Set(); found = new Set(); cab = null; pending = null; play = buildPlay(scene); rain = showers(); scene.add(rain.all); jog = new Course(JOG_PTS, 4.5); race = new Course(RACE_PTS, 7); jump = new Jump(); jogging = false; towed = makeTowRig(scene); cabFigs = []; dropFig = null; evening = false; people = []; walkers = []; seed = 1;
    carIt.position = [9999, 0, 9999]; carIt.label = "Drive";
    for (const p of PROPS) Object.assign(p, { down: false, t: 0, fall: 0 });
    const kits = await loadKits(); if (mine !== visit) return; // the brick downtown and the houses (the town's own boxes if they fail)
    town = buildTown(scene, kits);
    Object.assign(set, { me: null, prof: undefined, officer: null, leaves: leafFall(), mirror: lakeMirror({ ...WATER, y: WATER.y + 0.015, pond: true }) }); scene.add(set.leaves!.mesh); if (set.mirror) scene.add(set.mirror.mesh);
    sandbox = new Sandbox(fleet, PROPS, COLLIDERS.slice(0, SHOP_N), COLLIDERS, CAR_BOUNDS, rnd); sandbox.hideouts = HIDEOUTS; sandbox.peds = PED_PATHS.map((p, k) => newPed(p, (k * 0.37) % 1)); pedFigs = [];
    rag?.dispose(); nav?.dispose(); nav = null; rag = new RagdollPool(); void rag.warm();
    if (import.meta.env.DEV) (globalThis as unknown as { __ch8: unknown }).__ch8 = { get sandbox() { return sandbox; }, get rag() { return rag; }, get nav() { return nav; }, get driving() { return driving; }, replan };
    setTimeout(() => { if (mine === visit) void loadNavigator(NAV_BOUNDS, COLLIDERS.map((b) => ({ x0: b.min.x, z0: b.min.z, x1: b.max.x, z1: b.max.z, h: b.max.y }))).then((n) => { if (n && mine === visit) { nav = n; if (import.meta.env.DEV) console.info(`navmesh built in ${n.ms.toFixed(0)} ms`); } else n?.dispose(); }); }, NAV_BUILD_DELAY);
    treeBoxes = TREES.map((t) => new THREE.Box3(new THREE.Vector3(t.x - t.r, 0, t.z - t.r), new THREE.Vector3(t.x + t.r, 3, t.z + t.r))); repaired = false; arresting = false; arrests = 0; officer = null; station = []; arrestShot = false;
    void loadCarModels().then((g) => { if (mine === visit) { town?.setCarModels(g); towed?.setModel(g[TOW_MODEL]); } }).catch(() => { /* the procedural cars stay */ });
    town.tintCabinets(QUESTS.map((g) => hex(g.c)), QUESTS.map(() => false));
    town.updateLights(0); town.drawCars(fleet.cars); syncColliders();
    const myPeople: Character[] = [], myWalkers: typeof walkers = [];
    people = myPeople; walkers = myWalkers;
    const lecture = town.lecture;
    const CAST: [string, string][] = [["male-05", "sitting-writing"], ["female-08", "sitting-idle"], ["male-06", "sitting-writing"], ["female-09", "sitting-writing"], ["male-10", "sitting-idle"], ["male-15", "sitting-writing"]];
    const seats = DESK_X.flatMap((x) => DESK_Z.map((z) => [x, z + 0.75] as [number, number])).filter(([x, z]) => !(x === MY_SEAT[0] && z === MY_SEAT[1]));
    const ok = <T,>(p: Promise<T>) => p.catch((e) => { console.warn("ch8: a figure failed to load", e); return null; });
    await Promise.all([
      ok(loadNpc(NPC("male-32"), outfit(2))).then((c) => { if (!c || mine !== visit) return; c.root.position.set(CX - 2.6, 0, CZ - CLASS.d / 2 + 1.1); c.root.rotation.y = Math.PI * 0.92; c.play("talk"); lecture.add(c.root); myPeople.push(c); set.prof = c; }), // the professor, at the board
      ...CAST.map(([n, clip], k) => ok(loadNpc(NPC(n), undefined, CLIP(clip))).then((c) => { if (!c || mine !== visit) return; const [x, z] = seats[[0, 2, 3, 5, 6, 7][k]]; c.root.position.set(x, 0, z); lecture.add(c.root); myPeople.push(c); })),
      ok(loadAvatarActor("college", CLIP("sitting-writing"))).then((c) => { if (!c || mine !== visit) return; c.root.visible = false; wearBag(c.root, false); c.root.position.set(MY_SEAT[0], 0, MY_SEAT[1]); c.root.rotation.y = 0; scene.add(c.root); set.me = c; }), // you, in class
    ]);
    // whoever is not in the opening comes one at a time while it plays: everyone at once was too much for a phone
    const later: (() => Promise<unknown>)[] = [
      ...["male-05", "female-08"].map((n, k) => () => ok(loadNpc(NPC(n), outfit(k + 2))).then((c) => { if (!c || mine !== visit) return; c.root.visible = false; scene.add(c.root); myWalkers.push({ c, w: null, t: 0 }); })), // drivers who get out
      () => ok(loadNpc(NPC("male-10"))).then((c) => { if (!c || mine !== visit) return; dressOfficer(c); c.root.visible = false; scene.add(c.root); officer = c; }), // the officer on foot (and at an arrest)
      ...PED_CAST.map((n, k) => () => ok(loadNpc(NPC(n), outfit(k))).then((c) => { if (!c || mine !== visit) return; c.setMotion(1.25); scene.add(c.root); pedFigs[k] = c; })), // people on the sidewalks
      ...["male-10", "female-08", "male-32", "female-31"].map((n, k) => () => ok(loadNpc(NPC(n), outfit(k + 1))).then((c) => { if (!c || mine !== visit) return; c.root.visible = false; scene.add(c.root); cabFigs[k] = c; })), // the cab's fares (the last two older)
      ...(["female-08", "male-06"] as const).map((n, k) => () => ok(loadNpc(NPC(n))).then((c) => { if (!c || mine !== visit) return; dressOfficer(c); c.root.position.set(POLICE_DOOR[0] - 1.6, SLAB, POLICE_DOOR[1] + (k ? 2.2 : -2.2)); c.root.rotation.y = -Math.PI / 2 + (k ? 0.5 : -0.5); c.play(k ? "talk" : "idle"); scene.add(c.root); station.push(c); })), // two at the station's door
    ];
    void (async () => { for (const come of later) { await new Promise((r) => setTimeout(r, 250)); if (mine !== visit) return; await come(); } })();
  },
  setLamps(level) { town?.setLamps(level); },
  showWorld(v) { if (!town) return; town.town.visible = v; town.lecture.visible = !v; },
  update(t, dt, player) { MEM.update(t);
    now = t;
    if (player) me.copy(player);
    for (const c of people) c.update(dt);
    if (set.me?.root.visible) set.me.update(dt);
    const dark = darkJunctions(); // knocked-down traffic lights: their junction is a 4-way stop
    fleet.step(LIT, t, dt, driving || !player ? [] : [player], dark);
    if ((respawnT -= dt) <= 0) { respawnT = 1; fleet.respawn(N_AI, me, rnd); }
    syncColliders();
    { const sm = driving ? sims.get(driving.id) ?? null : null; town?.drawPlayerCar(driving, sm && jump.y > 0 ? { ...sm, lift: jump.y, tilt: -jump.vy * 0.03 } : sm); } play?.update(t, dt, race.running ? race.next : null, !!driving, me); rain?.step(dt, dayNow); dayNow = null; pond.t.value += dt; play?.duck.forEach((d, k) => pond.ducks.value[k].set(d.x, d.z, d.yaw)); set.mirror?.near(me.x, me.z, !!driving); // (off the ramp: up in the air) // before drawCars: it leaves this one out
    town?.drawCars(fleet.cars); town?.updateLights(t, dark); if (sandbox) town?.drawSpikes?.(sandbox.spikes); town?.cull(me.x, me.z);
    if (sandbox) { town?.drawCones(sandbox.fans, t); town?.drawDebris(sandbox.debris.bits); town?.drawBars([...sandbox.units.map((u) => u.v.body), ...sandbox.blocks.map((b) => b.body)], t); }
    for (const p of PROPS) if (p.down && p.fall < 1) town?.drawProp(p);
    for (const c of station) c.update(dt);
    // the cab's fare: waiting at the kerb (looking out for you), then gone in the car; at the stop, walking off
    cabFigs.forEach((f, k) => { if (f) f.root.visible = false; void k; });
    if (towed) { // the broken-down car: at its kerb, then on the hook behind you, then gone
      const tow = cab?.p.kind === "tow" ? cab : null, g = towed.group; g.visible = !!tow && tow.state !== "wait";
      if (tow?.state === "pickup") { // pulled over at the kerb: on the road beside the spot, along it
        const [fx, fz] = tow.fare.from, rx = ROADS.reduce((a, r) => (Math.abs(fx - r) < Math.abs(fx - a) ? r : a)), rz = ROADS.reduce((a, r) => (Math.abs(fz - r) < Math.abs(fz - a) ? r : a)), alongZ = Math.abs(fx - rx) < Math.abs(fz - rz);
        const x = alongZ ? fx + Math.sign(rx - fx) * 2.2 : fx, z = alongZ ? fz : fz + Math.sign(rz - fz) * 2.2;
        g.position.set(x, groundY(x, z) * 0.6, z); g.rotation.y = alongZ ? 0 : Math.PI / 2; towed.pose("kerb", t);
      }
      else if (tow?.state === "ride" && driving) { const b = driving.body, [fx, fz] = forward(b.yaw), back = driving.model === 2 ? 6.1 : 5.4; g.position.set(b.x - fx * back, groundY(b.x, b.z) * 0.6, b.z - fz * back); g.rotation.y = b.yaw; towed.pose("hook", t, back - 4.4); } // nose to your bumper, a strap between
    }
    if (cab && cab.state === "pickup") { const f = cabFigs[cab.fare.who % 4]; if (f) { const [fx, fz] = cab.fare.from; f.root.visible = true; f.root.position.set(fx, groundY(fx, fz), fz); f.root.rotation.set(0, Math.atan2(-(me.x - fx), -(me.z - fz)), 0); f.setMotion(0); f.update(dt); } }
    if (dropFig && (dropFig.t += dt) < 4) { const f = cabFigs[dropFig.k]; if (f) { dropFig.x += Math.sin(dropFig.yaw) * 1.25 * dt; dropFig.z += Math.cos(dropFig.yaw) * 1.25 * dt; f.root.visible = true; f.root.position.set(dropFig.x, groundY(dropFig.x, dropFig.z), dropFig.z); f.root.rotation.set(0, dropFig.yaw + Math.PI, 0); f.setMotion(1.25); f.update(dt); } } else dropFig = null;
    // the pedestrians: walking, or tumbling over and getting up after a knock (no harm shown), then running off
    for (const d of rag?.step(dt) ?? []) { // a ragdoll's time is up: it lies where it came to rest, then the get-up pose takes over
      const p = d.key as Ped, g = chainPose(d.chain, 0), l = Math.hypot(g.lieX, g.lieZ);
      p.x = g.x; p.z = g.z; if (l > 0.3) { p.fx = g.lieX / l; p.fz = g.lieZ / l; }
    }
    sandbox?.peds.forEach((p, k) => {
      const c = pedFigs[k]; if (!c) return;
      const was = pedLast.get(p); pedLast.set(p, p.state); if (was && was !== p.state) replan(p, was);
      const ch = p.state === "down" ? rag?.chain(p) : null;
      if (ch) { const g = chainPose(ch, groundY(p.x, p.z)); c.root.position.set(g.x, g.y, g.z); c.root.quaternion.copy(g.q); c.setMotion(0); c.update(dt); return; } // the ragdoll has it
      const fell = p.state === "down" || p.state === "up";
      c.root.position.set(p.x, groundY(p.x, p.z) + (fell ? p.tilt * 0.12 : p.state === "dodge" ? p.tilt * 0.9 : 0), p.z); // (a leap: off the ground a little)
      c.root.rotation.set(fell ? -p.tilt * 1.45 : -p.tilt, fell ? Math.atan2(-p.fx, -p.fz) : p.yaw, 0, "YXZ");
      const fg = p.fight ? pedFighters.get(p) : undefined; c.pose?.({ punch: fg?.punch }); // an angry one swings (the punch pose rides the clip; {} clears it)
      c.setMotion(fg ? (fg.speed ?? 0) : p.state === "down" || p.state === "shaken" ? 0 : p.state === "up" ? 0.3 : p.state === "run" || p.state === "flee" || p.state === "dodge" ? 4.2 : 1.25);
      c.update(dt);
    });
    if (arrestShot) officer?.update(dt);
    if (officer && sandbox && !arrestShot) { const o = sandbox.officer; officer.root.visible = o.active; if (o.active) { officer.root.position.set(o.x, groundY(o.x, o.z), o.z); officer.root.rotation.y = Math.atan2(-(me.x - o.x), -(me.z - o.z)); officer.setMotion(Math.hypot(me.x - o.x, me.z - o.z) > 1 ? 3 : 0); officer.pose?.({ punch: officerFighter.punch }); officer.update(dt); } }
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
    // the world's rules run every frame (on foot too): props and shops growing back, smoke and spray, the police
    if (sandbox && !arresting && !evening) handle(sandbox.step(dt, now, driving ? driving.body : me, driving), api);
    if (sandbox) api.wanted(sandbox.wanted.stars, sandbox.wanted.searching);
    stepPlay(dt, api);
    if (!driving) return null;
    const c = driving.body, prev = { x: c.x, z: c.z }, v0 = Math.abs(c.speed);
    let sim = sims.get(driving.id);
    if (!sim) { sim = newSim(c.speed < 0 ? -1 : 1); sims.set(driving.id, sim); lastShift = sim.shifted; }
    if (ctl.manual) { manual = !manual; api.toast(manual ? "Manual gearbox: R up, Q down" : "Automatic gearbox"); }
    if (ctl.cam) hood = !hood;
    sim.manual = manual;
    const gy = groundY(c.x, c.z), kerb = Math.abs(gy - lastGround) > 0.05 ? Math.min(0.5, v0 * 0.05) : 0; lastGround = gy; // up or down a kerb: a bounce
    if (kerb > 0.05) { api.sfx("thunk", Math.min(3.5, 1.2 + v0 * 0.14)); shake = Math.max(shake, 0.25 + v0 * 0.02); } // ...a thunk through the springs, a jolt
    const p = paramsFor(driving.model, driving.police), surf = GRIP[AMB8_SURFACE(c.x, c.z)] ?? 1;
    stepVehicle(c, sim, p, { throttle: sandbox ? sandbox.throttleFor(driving, ctl.throttle) : ctl.throttle, steer: ctl.steer, handbrake: ctl.brake, shiftUp: ctl.shiftUp, shiftDown: ctl.shiftDown, assist: ctl.touch ? 1 : 0.5 }, dt, surf, driving.damage, kerb);
    if (sim.shifted !== lastShift) { lastShift = sim.shifted; api.sfx("gear"); }
    const hitTree = collideCar(c, treeBoxes); // a big tree stops the car dead (with damage); the young ones are props, they go over
    const hit = collideCar(c, COLLIDERS) || hitTree; outOfLake(c, 1.6); boundCar(c, CAR_BOUNDS);
    // the gas station fixes the car: roll in under the canopy
    const inGas = c.x > GAS.canopy.x0 && c.x < GAS.canopy.x1 && c.z > GAS.canopy.z0 && c.z < GAS.canopy.z1;
    if (inGas && !repaired && driving.damage > 0.05 && Math.abs(c.speed) < 3) { driving.damage = 0; sandbox?.stalled.delete(driving.id); repaired = true; api.toast("Patched up at the gas station. Good as new."); }
    if (!inGas) repaired = false;
    if (cab?.p.kind === "tow" && cab.state === "ride") c.speed = Math.min(c.speed, 14); // a car on the hook: steady does it
    bumpCd -= dt;
    if (sandbox) handle(sandbox.afterDrive(driving, v0, hit), api);
    if (!driving) return null; // it blew up: you're on foot
    if (cab) for (const e of cab.step(dt, c, (sandbox?.wanted.stars ?? 0) > 0)) { // the fare: in, the ride, paid (or they bail)
      if (e.toast) api.toast(e.toast);
      if (e.line) void api.dialogue([e.line]);
      if (e.paid !== undefined) { jobsDone[cab.p.kind]++; api.sfx("shift"); const [tx, tz] = cab.fare.to; dropFig = { k: cab.fare.who % 4, x: tx, z: tz, yaw: Math.atan2(tx - c.x, tz - c.z), t: 0 }; }
      if (e.bailed) dropFig = { k: cab.fare.who % 4, x: c.x + 2, z: c.z, yaw: c.yaw + Math.PI / 2, t: 0 };
      meterKey = "";
    }
    if (ctl.horn) api.sfx("honk");
    for (const e of rules.step(dt, { speed: c.speed, red: ranRed(prev, c, LIT, now, darkJunctions()) })) { // forgiving: only repeat offences count
      sandbox?.wanted.add(e.kind);
      if (e.kind === "offence") api.toast(e.what === "red" ? "Ran too many reds, police!" : "Too much speeding, police!");
    }
    stepDrivePlay(dt, api);
    // the meter: only for a cab shift or a race (the speed is on the gauges)
    const m = cab ? cab.hud() : race.running ? { label: `Race ${fmt(race.t)} · ring ${race.next}/${RACE_PTS.length - 1}`, value: Math.round((race.next / (RACE_PTS.length - 1)) * 100) } : null;
    const key = m ? m.label + m.value : "none";
    if (key !== meterKey) { meterKey = key; api.setMeter(m); }
    api.gauge({ speed: c.speed, rpm: sim.rpm, redline: p.redline, gear: gearLabel(sim, c.speed), health: Math.round(Math.max(0, 1 - driving.damage) * 100) / 100 });
    // the cameras: a chase cam that trails further and widens with speed (C: the hood cam); a bump shakes it
    const au = Math.abs(c.speed);
    let d = c.yaw - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); camYaw += d * (1 - Math.exp(-dt * 9)); // firm: a little lag only in quick turns
    shake *= Math.exp(-dt * 5);
    if (au > 18) shake = Math.max(shake, (au - 18) * 0.012); // a little road shake at speed
    const y = groundY(c.x, c.z) * 0.6, sh = shake * 0.35, [cx, cz] = forward(c.yaw);
    if (sim.slip > 0.2 && au > 5) sandbox?.skid(c, dt);
    const view = { seat: new THREE.Vector3(c.x, y, c.z), yaw: c.yaw, speed: c.speed, rpm: sim.rpm, load: sim.load, screech: au > 4 && sim.slip > 0.14 ? Math.min(1, (sim.slip - 0.14) * 3) : 0, fov: 58 + Math.min(14, au * 0.45) };
    if (hood) return { ...view, snap: true, cam: new THREE.Vector3(c.x + cx * 0.4, y + 1.3 + sim.heave, c.z + cz * 0.4), look: new THREE.Vector3(c.x + cx * 12, y + 1.1, c.z + cz * 12) };
    const [fx, fz] = forward(camYaw), back = 6.4 + Math.min(2.5, au * 0.1) + (towing() ? 7 : 0); // (a car on the hook: the camera stands off behind it too) // close and low enough to see the wheels on the road
    return {
      ...view,
      cam: new THREE.Vector3(c.x - fx * back + (rnd() - 0.5) * sh, y + 2.35 + (towing() ? 2.8 : 0) + Math.min(0.5, au * 0.02) + (rnd() - 0.5) * sh, c.z - fz * back + (rnd() - 0.5) * sh),
      look: new THREE.Vector3(c.x + fx * 4, y + 1.2, c.z + fz * 4),
    };
  },
  siren: () => sandbox?.siren(me) ?? 0,
  constrain(p) { // the lake, and the props still standing (a body can't walk through a hydrant)
    outOfLake(p, 0.4); keepIn(p, 1);
    for (const t of TREES) { const dx = p.x - t.x, dz = p.z - t.z, r = t.r + 0.4, d = Math.hypot(dx, dz); if (d < r && d > 1e-6) { p.x = t.x + (dx / d) * r; p.z = t.z + (dz / d) * r; } } // tree trunks
    for (const q of PROPS) { if (q.down) continue; const dx = p.x - q.x, dz = p.z - q.z, r = PROP_R[q.kind] + 0.4, d = Math.hypot(dx, dz); if (d < r && d > 1e-6) { p.x = q.x + (dx / d) * r; p.z = q.z + (dz / d) * r; } }
  },
  bag: (x, z) => Math.abs(x) < 16 && z > -52 && z < -24, // on campus only: not at work, in cars or about town
  spawn: new THREE.Vector3(SPAWN[0], SLAB, SPAWN[1]),
  bounds: BOUNDS,
  groundY,
  objectives: [
    ...JOBS.map((j): Objective => ({ id: `app-${j}`, text: "Applications sent", group: "apps", target: `apply-${j}` })),
    { id: "roam", text: "Maryland is yours: drive, explore, find the side quests" }, // never completes: a sandbox, no ending
    ...QUESTS.map((_, k): Objective => ({ id: `sq-${k}`, text: "Side quests", group: "sq", optional: true })),
  ],
  interactables: [
    ...MEM.interactables,
    { id: "intro", label: "", position: [SPAWN[0], SLAB, SPAWN[1]], radius: 3, auto: true }, // you start inside it: the opening plays at once
    carIt,
    ...JOBS.map((j): Interactable => ({ id: `apply-${j}`, label: JOB_LABEL[j], position: [APPLY[j][0], SLAB, APPLY[j][1]], radius: 2.2, completes: `app-${j}` })),
    { id: "hoops8", label: "Shoot some hoops", position: [PLAY_SPOTS.hoops[0], SLAB, PLAY_SPOTS.hoops[1]], radius: 1.8 },
    { id: "jog", label: "Jogging time trial: once round the lake", position: [PLAY_SPOTS.jog[0], SLAB, PLAY_SPOTS.jog[1]], radius: 2.2 },
    { id: "ducks", label: "Feed the ducks", position: [PLAY_SPOTS.ducks[0], SLAB, PLAY_SPOTS.ducks[1]], radius: 2.0 },
    { id: "job-food", label: "Food delivery: start a shift", position: [JOB_SPOTS.food[0], SLAB, JOB_SPOTS.food[1]], radius: 1.8 },
    { id: "job-tow", label: "Tow jobs: start a shift", position: [JOB_SPOTS.tow[0], SLAB, JOB_SPOTS.tow[1]], radius: 2.2 },
    { id: "nyc", label: "Watch the NYC vlog", position: [BUS_STOP.x + 2.9, SLAB, BUS_STOP.z + 0.4], radius: 2.0 },
    ...CABINETS.slice(0, QUESTS.length).map(([x, z, ry], k): Interactable => ({ id: `cab-${k}`, label: `Play: ${QUESTS[k].n}`, position: [x - Math.sin(ry) * 1.0, SLAB, z - Math.cos(ry) * 1.0], radius: 1.8 })),
  ],
  markerTarget: () => { const t = cab?.target(); if (t) return [t[0], SLAB, t[1]]; if (race.running) { const [x, z] = RACE_PTS[race.next]; return [x, SLAB, z]; } if (pending && !driving) return null; return undefined; }, // on a shift the marker shows the pickup (or the drop) // on a cab shift the marker shows the fare (or their stop)
  minimap: {
    extent: WORLD, view: 60, // the whole world, a 120 m window round you
    roads: [...ROADS.flatMap((R) => [{ x0: R - RH, z0: -EDGE, x1: R + RH, z1: EDGE, w: 0 }, { x0: -EDGE, z0: R - RH, x1: EDGE, z1: R + RH, w: 0 }]),
      ...LINES.map((l) => (l.axis === "x" ? { x0: l.from, z0: l.at - RH, x1: l.to, z1: l.at + RH, w: 0 } : { x0: l.at - RH, z0: l.from, x1: l.at + RH, z1: l.to, w: 0 }))],
    ring: { pts: RING, w: 2 * RH }, edge: { land: EDGE_LINE, bay: BAY_LINE },
    blocks: [{ ...block(1, 1), color: "#4f6b34" }, { ...block(1, 0), color: "#7a3a2c" }, { ...PARK_PLOT, color: "#4f6b34" }], water: LAKE,
    buildings: COLLIDERS.filter((b) => b.max.y > 3.4 && b.max.x - b.min.x > 4 && b.max.z - b.min.z > 4).map((b) => [b.min.x, b.min.z, b.max.x, b.max.z]),
    landmarks: [
      { x: 0, z: -46, label: "WUST" }, { x: TENT.x, z: TENT.z - 6, label: "Career fair" }, { x: LAKE.x, z: LAKE.z, label: "Lake" },
      { x: -84, z: -42, label: "Police" }, { x: -84, z: 0, label: "Gas" }, { x: 82, z: -82, label: "Homes" }, { x: -34, z: 40, label: "Library" }, { x: TAXI_STAND[0], z: TAXI_STAND[1], label: "Taxi stand" },
    ],
    legend: [{ label: "Job to apply for", color: "#ffb347", icon: "job" }, { label: "Arcade side quest", color: "#c084fc", icon: "arcade" }, { label: "Hideout (lie low)", color: "#5eead4", icon: "hideout" }, { label: "Police", color: "#ff3b3b", icon: "police" }, { label: "Pickup (fare, order, breakdown)", color: "#ffd166", icon: "person" }, { label: "Drop-off", color: "#4ade80", icon: "flag" }, { label: "Gas station", color: "#60a5fa", icon: "fuel" }, { label: "Taxi stand", color: "#fbbf24", icon: "car" },{ label: "Odd jobs (café, garage)", color: "#f97316", icon: "cup" }, { label: "Park, hoops, stunt ramp", color: "#f472b6", icon: "ball" }, { label: "Street race", color: "#5eead4", icon: "chequered" }],
    todo: () => thingsToDo(),
    cones: () => sandbox?.fans ?? [],
    badge: () => (sandbox?.wanted.stars ? { text: "★".repeat(sandbox.wanted.stars), blink: sandbox.wanted.searching } : null),
    dots: () => [
      ...(sandbox ? [...sandbox.units.map((u) => u.v.body), ...sandbox.blocks.map((b) => b.body)].map((b) => ({ x: b.x, z: b.z, color: Math.floor(now * 4) % 2 ? "#ff3b3b" : "#3b6bff", icon: "police" as const })) : []),
      ...HIDEOUTS.map((h) => ({ x: h.x, z: h.z, color: "#5eead4", icon: "hideout" as const })),
      { x: -84, z: 0, color: "#60a5fa", icon: "fuel" as const },
      { x: TAXI_STAND[0], z: TAXI_STAND[1], color: "#fbbf24", icon: "car" as const },
      ...(cab ? [] : ([["food", "cup"], ["tow", "wrench"]] as const).map(([k, icon]) => ({ x: JOB_SPOTS[k][0], z: JOB_SPOTS[k][1], color: "#f97316", icon }))),
      ...[PLAY_SPOTS.hoops, PLAY_SPOTS.jog, PLAY_SPOTS.ducks, [RAMP.x, RAMP.z] as Spot].map(([x, z], i) => ({ x, z, color: "#f472b6", icon: (i === 3 ? "ramp" : "ball") as "ramp" | "ball" })),
      ...(race.running ? [RACE_PTS[race.next]] : [RACE_PTS[0]]).map(([x, z]) => ({ x, z, color: "#5eead4", icon: "chequered" as const })),
      ...(cab?.target() ? [{ x: cab.target()![0], z: cab.target()![1], color: cab.state === "pickup" ? "#ffd166" : "#4ade80", icon: cab.state === "pickup" ? "person" as const : "flag" as const }] : []),
      ...JOBS.filter((j) => !applied.has(j)).map((j) => ({ x: APPLY[j][0], z: APPLY[j][1], color: "#ffb347", icon: "job" as const })),
      ...CABINETS.slice(0, QUESTS.length).filter((_, k) => !found.has(k)).map(([x, z]) => ({ x, z, color: "#c084fc", icon: "arcade" as const })),
    ],
  },
  onInteract(id, api) {
    if (MEM.handle(id, api)) return true;
    if (id === "hoops8") { played.hoops++; void api.miniGame("hoops"); return true; } // free throws (Ch.2's), until you quit
    if (id === "jog") { jogging = !jogging; if (jogging) { jog = new Course(JOG_PTS, 4.5); api.toast("Run round the lake and back here. Shift to sprint (mind your breath)"); } else { jog.stop(); api.setMeter(null); meterKey = ""; } chapter8.interactables.find((i) => i.id === "jog")!.label = jogging ? "Stop the time trial" : "Jogging time trial: once round the lake"; return true; }
    if (id === "ducks") { if (!play?.feeding) { play?.feed(); played.fed++; api.toast(played.fed === 1 ? "Quack! Here they come." : `Quack! Fed them ${played.fed} times`); api.thought("The ducks here are bolder than the pigeons at home."); } return true; }
    if (id === "job-food" || id === "job-tow") {
      if (cab) { api.toast("Finish this shift first: get out of the car to clock off"); return true; }
      pending = id === "job-food" ? "food" : "tow";
      api.toast(pending === "food" ? "Delivery shift: take any car, then pick up the order (see the marker)" : "Tow shift: take any car, then find the breakdown (see the marker)");
      return true;
    }
    const mine = visit;
    if (id === "intro") {
      if (introStarted) return true;
      introStarted = true;
      void (async () => {
        await api.sequence(ARRIVE); if (mine !== visit) return;
        await api.sequence(LECTURE); if (mine !== visit) return;
        api.restoreTime(); // (the classroom had its own light)
        await api.sequence(WALK_OUT); if (mine !== visit) return;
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
      if (sandbox?.swappedCars()) api.toast("New wheels, out of sight: they're looking for the old car. One star less.");
      if (w) release(w);
      syncColliders();
      const [dx, dz] = driverDoor(v.body);
      api.placePlayer(dx, dz, v.body.yaw); // at the driver's door
      api.sfx("cardoor");
      void (async () => {
        await api.sequence(enterShot(v.body, FRONT(v.body))); // in, and the camera slides round behind
        if (mine !== visit) return;
        entering = false; driving = v; camYaw = v.body.yaw; api.sfx("ignition");
        if (!cab && pending) { // a shift you signed up for on foot: in any car
          cab = new CabShift(FARE_SPOTS, rnd, [v.body.x, v.body.z], pending === "food" ? FOOD(FOOD_FROM, FOOD_TO) : TOW(TOW_FROM, GARAGE)); pending = null;
          api.toast(cab.p.kind === "food" ? "Delivery shift on! An order is waiting." : "Tow shift on! A car has broken down.");
        } else if (isTaxi(v) && !cab) { cab = new CabShift(FARE_SPOTS, rnd, [v.body.x, v.body.z]); api.toast("Cab shift on! A fare is waiting."); }
      })();
      return true;
    }
    const job = /^apply-(\w+)$/.exec(id)?.[1] as Job | undefined;
    if (job && JOBS.includes(job)) {
      if (applied.has(job)) { void api.dialogue(ALREADY); return true; }
      applied.add(job);
      void (async () => {
        const s = applyShot(job); if (s) api.placePlayer(s.x, s.z, s.yaw);
        await api.dialogue([{ who: "You", text: APPLY_LINES[job], ...(s && { shot: s.shot }) }]);
        if (mine !== visit) return;
        api.complete(`app-${job}`);
        if (applied.size !== JOBS.length) return;
        evening = true; await api.sequence(EVENING); evening = false; // the lake at dusk; nobody chases you there
        if (mine !== visit) return;
        await api.moment(OPEN_TO_ROLES);
        if (mine === visit) api.restoreTime(EVENING_P); // then the town carries on, from that evening
      })();
      return true;
    }
    if (id === "nyc") { void api.moment(NYC); return true; }
    const arcade = /^cab-(\d+)$/.exec(id);
    if (arcade) {
      const k = Number(arcade[1]);
      if (!found.has(k)) { found.add(k); api.complete(`sq-${k}`); town?.tintCabinets(QUESTS.map((g) => hex(g.c)), QUESTS.map((_, i) => found.has(i))); }
      void api.moment(questCard(k));
      return true;
    }
  },
  // fighting back: the adult sidewalk people (feisty by id hash, or after 3 punches in 10 s) and the officer on foot (a shove, a tackle on a 2nd punch: +1 star)
  fighters() {
    FIGHTERS.length = 0;
    sandbox?.peds.forEach((p, k) => { if (canFight(PED_CAST[k]) && !arresting && !arrestShot) FIGHTERS.push(pedFighter(p, k)); });
    if (sandbox?.officer.active && !arresting && !arrestShot) FIGHTERS.push(officerFighter);
    return FIGHTERS;
  },
  onFightHit(kind) { if (kind === "tackle") sandbox?.wanted.raise(); },
  npcs: [
    { url: NPC("female-31"), position: [TENT.x + 2.6, SLAB, TENT.z + 1.9], rotationY: Math.PI, motion: "talk" }, // a recruiter at the fair, in the park
    { url: NPC("male-32"), position: [TENT.x - 2.4, SLAB, TENT.z + 1.9], rotationY: Math.PI, motion: "idle" }, // and another
    { url: NPC("female-31"), position: [APPLY.cafe[0] + 0.9, SLAB, APPLY.cafe[1] + 2.2], rotationY: -Math.PI / 2, motion: "idle" }, // the barista, out front
    { url: NPC("female-08"), position: [12.6, SLAB, 0], rotationY: 0, motion: "walk", patrol: { axis: "z", range: 7 } }, // students walking by the park
    { url: NPC("male-06"), position: [-12.6, SLAB, -2], rotationY: 0, motion: "walk", patrol: { axis: "z", range: 6 } },
  ],
};

/** The sandbox's events, as sounds, toasts, redraws, a camera shake, an arrest. */
/** Your car went up: you're thrown clear beside the shell, unhurt. */
function blownOut(api: ChapterApi) {
  const v = driving!, c = v.body, spot = (COLS.push(carBox(c.x, c.z, c.yaw, v.model)), exitSpot(c, COLS, BOUNDS, fleet.cars.map((o) => o.body))) ?? [c.x + 3, c.z];
  fleet.leave(v); driving = null; meterKey = ""; sims.delete(v.id);
  api.placePlayer(spot[0], spot[1], c.yaw); api.setMeter(null); api.gauge(null);
  api.toast("Boom! Out without a scratch."); endShift(api);
  syncColliders();
}
function handle(evs: Ev[], api: ChapterApi) {
  const sounds = new Set<string>();
  for (const e of evs) {
    if (e.sfx && !sounds.has(e.sfx)) { sounds.add(e.sfx); if (e.sfx !== "crunch" || bumpCd <= 0) { api.sfx(e.sfx); if (e.sfx === "crunch") { bumpCd = 0.6; if (e.car) api.sfx("honk", 0.6); } } }
    if (e.toast) api.toast(e.toast);
    if (e.sfx === "crunch" || e.prop || e.ped || e.shop !== undefined) cab?.hit(); // a knock with a fare aboard comes off the fare
    if (e.prop) town?.drawProp(e.prop);
    if (e.ped && rag) rag.start(e.ped, e.ped.x, e.ped.z, e.ped.fx * 5, e.ped.fz * 5); // a capable device: a ragdoll for this knock (False: the pose tumble)
    if (e.shop !== undefined && sandbox) town?.damageShop(e.shop, sandbox.shopLevel[e.shop]);
    if (e.shake) shake = Math.max(shake, e.shake);
    if (e.arrested) arrest(api);
    if (e.exploded && e.exploded === driving) blownOut(api);
  }
}
/** Arrested: the card with the fine and a line, then you're outside the police station, the stars gone. */
function arrest(api: ChapterApi) {
  if (arresting || !sandbox) return;
  arresting = true;
  const mine = visit, stars = sandbox.wanted.stars;
  void (async () => {
    // out of the car, the officer in front of you (the side with room for them and the camera), then the card
    const wasDriving = !!driving, [x, z] = driving ? driverDoor(driving.body, 2.2) : [me.x, me.z] as [number, number];
    if (driving) { fleet.leave(driving); driving = null; meterKey = ""; api.setMeter(null); api.gauge(null); }
    const a = Array.from({ length: 8 }, (_, k) => (k * Math.PI) / 4).find((q) => { const ux = Math.sin(q), uz = Math.cos(q); return [[1.35, 0], [2.5, 0.75], [1.1, -0.7]].every(([f, s]) => roomAt(x + ux * f - uz * s, z + uz * f + ux * s)); }) ?? 0, dir: [number, number] = [Math.sin(a), Math.cos(a)];
    if (officer) { arrestShot = true; const ox = x + dir[0] * 1.35, oz = z + dir[1] * 1.35; officer.root.visible = true; officer.root.position.set(ox, groundY(ox, oz), oz); officer.root.rotation.y = Math.atan2(dir[0], dir[1]); officer.play("talk"); }
    const order = wasDriving ? "Step out of the car, please. License and registration." : "Hold it right there. You're coming with me."; officer?.face?.mood("focus"); officer?.face?.say(order);
    await api.sequence(stopShot([x, z], dir, order));
    if (mine !== visit) return;
    await api.moment(arrestCard(stars, arrests++));
  })().then(() => {
    arrestShot = false;
    if (mine !== visit || !sandbox) return;
    if (driving) { fleet.leave(driving); driving = null; meterKey = ""; api.setMeter(null); }
    endShift(api);
    sandbox.clearPolice();
    api.placePlayer(POLICE_DOOR[0], POLICE_DOOR[1], -Math.PI / 2);
    api.wanted(0, false);
    arresting = false;
  });
}

/** For tests: the live state. */
/** The junctions (LIT indices) with a traffic-light pole down: their lights are out. */
const darkJunctions = () => new Set(SIGNALS.filter((s, k) => SIGNAL_PROPS[k]?.down).map((s) => s.j));
const SIGNAL_PROPS = SIGNALS.map((s) => PROPS.find((p) => p.kind === "signal" && p.x === s.x && p.z === s.z));
const towing = () => cab?.p.kind === "tow" && cab.state === "ride";
/** The map's "Things to do": everything open, in any order (the story's applications among them). */
export function thingsToDo(): { label: string; done?: string }[] {
  const mem = memoryCount(8);
  return [
    { label: "Apply for jobs", done: `${applied.size}/${JOBS.length}` },
    { label: "Arcade side quests", done: `${found.size}/${QUESTS.length}` },
    { label: "Drive a cab (the taxi stand)", done: jobsDone.cab ? `${jobsDone.cab} fares` : undefined },
    { label: "Deliver food (by the café)", done: jobsDone.food ? `${jobsDone.food} deliveries` : undefined },
    { label: "Tow broken-down cars (the garage)", done: jobsDone.tow ? `${jobsDone.tow} tows` : undefined },
    { label: "Shoot hoops in the park", done: played.hoops ? "played" : undefined },
    { label: "Jog round the lake (time trial)", done: jog.best ? `best ${fmt(jog.best)}` : undefined },
    { label: "Feed the ducks", done: played.fed ? `${played.fed}×` : undefined },
    { label: "Street race (the ring by WUST)", done: race.best ? `best ${fmt(race.best)}` : undefined },
    { label: "Stunt ramp (south road)", done: jump.best ? `best ${jump.best}` : undefined },
    { label: "Hidden memories", done: `${mem.found}/${mem.total}` },
  ];
}
export const ch8State = () => ({ cab, pending, jobsDone, jog, race, jump, played, jogging, dark: darkJunctions(), fleet, driving, entering, applied, found, rules, cols: COLS, carIt, sandbox, arresting, trees: TREES, sims });
if (import.meta.env?.DEV) (globalThis as unknown as { __ch8: typeof ch8State }).__ch8 = ch8State; // the dev console's view of the sandbox
