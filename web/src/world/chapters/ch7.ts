import * as THREE from "three";
import { memories } from "../story/memories";
import { buildLounge, STEPS, PARTITION, LOUNGE, LOUNGE_BOUNDS, LOUNGE_SPAWN, SEAT_ROW, SEAT_AT, DUTY_FREE, DUTY_ITEMS, WINDOW_VIEW, LY } from "./ch7-lounge";
import { natureNow } from "../engine/kit-nature";
import { kitTreesOn, kitTreesFlush } from "../engine/nature";
import type { ChapterApi, ChapterScene, Moment } from "./types";
import type { DialogueLine } from "../story/types";
import type { AmbienceSpec } from "../engine/ambience";
import { buildHall, buildSets, HALL, HALL_FURNITURE, COUNTER_Z, MY_WINDOW, AT_WINDOW, SEATS, INTERVIEW, EX, Y, HOME, CURB } from "./ch7-scene";
import { buildCabin, rearWindow, seatAt, SIT, type Cabin } from "./ch7-cabin";
import { AIRPORT, APPROVAL, ARRIVAL, AWAY_WE_GO, CHAIR, DM_GOODBYE, HELLO, HOME_GOODBYE, NUMBER, set, sizeFor, SIZES, START, VERDICT, type SetKey } from "./ch7-film";
export { AIRPORT, APPROVAL, ARRIVAL, AWAY_WE_GO, DM_GOODBYE, HELLO, HOME_GOODBYE, NUMBER, VERDICT };
import { growYeti } from "./ch6-yeti";
import { buildStudio, YETI_END, Y as SY } from "./ch6-scene";
import { YETI } from "./ch6";
import { roomBoxes } from "../engine/kit";
import { loadNpc, loadAvatarActor, loadPlayer, type Character } from "../engine/characters";
import { VLOGS } from "../story/vlogs";
import { audio } from "../engine/audio";
import { play } from "../engine/sfx";

const NPC = (name: string) => `journey/npcs/${name}.glb`;
const CLIP = (name: string) => `journey/clips/${name}.glb`;
const IX0 = HALL.x - HALL.w / 2, IX1 = HALL.x + HALL.w / 2, IZ0 = HALL.z - HALL.d / 2, IZ1 = HALL.z + HALL.d / 2;
const SPAWN = new THREE.Vector3(START.x, Y, START.z); // in front of the chairs, token in hand, facing the windows: the follow camera (4.4 m behind) stays inside the hall

// ---- waiting for your turn: the display serves 24, 25, 26, then calls your token, 27, to window 2 ----
export const TOKEN = 27, SERVING = [24, 25, 26], STEP = 4.5; // seconds a number stays up
export const WAIT_THOUGHTS = ["Breathe. You know your answers.", "Funny how three minutes at a window can decide the next three years."];
const WINDOW_LABEL = "Go to window 2 for your interview";
let hall: ReturnType<typeof buildHall> | null = null, officer: Character | null = null;
let wait = { api: null as ChapterApi | null, t: 0, shown: -1, called: false, hold: false };
const chime = () => { if (audio.ctx) play(audio, "chime", { dry: audio.bus.sfx, wet: audio.reverb }, { gain: 0.6 }); };
const it_ = (id: string) => chapter7.interactables.find((i) => i.id === id)!;
/** Your token is called: window 2 opens (its prompt, its marker), the skip goes. */
function call() {
  if (wait.called) return;
  wait.called = true;
  Object.assign(it_("window"), { label: WINDOW_LABEL, radius: 1.5 });
  Object.assign(it_("skip-wait"), { label: "", radius: 0 });
  hall?.setServing(TOKEN, 2); chime();
  wait.api?.toast(`Token ${TOKEN} · Window 2`);
  wait.api?.complete("wait");
}
/** The quiz screen's phase: your officer talks while a question is up, and listens between; each question is a closer shot. */
export function quizPhase(asking: boolean) { officer?.play(asking ? "talk" : "idle"); officer?.face?.say(asking ? "Tell me about your studies and your plans." : null); if (asking) asked++; }
let unlisten = () => {};
let interviewing = false, asked = 0; // the quiz: you stand square at window 2, the camera cuts with the questions
const HELD = SIZES.map(({ pos, look }) => ({ pos: new THREE.Vector3(...pos), look: new THREE.Vector3(...look) }));

const RETRY = "That didn't go well. Breathe. Back to window 2 when you're ready.";
export const APPROVED: Moment = { title: "Visa approved 🎓", sub: "F-1 student visa · Washington University of Science and Technology, Maryland" };
export const TAKEOFF_CARD: Moment = { title: "Kathmandu → USA", sub: "2024 · a new chapter, in Maryland", vlog: VLOGS.nepalToUsa };

// ---- the goodbyes and the flight (ch7-film): one skippable group; each set is drawn only during its own shot ----
let studioObjs: THREE.Object3D[] = [], hallObjs: THREE.Object3D[] = [], hallWas: boolean[] = [];
let sets: ReturnType<typeof buildSets> | null = null, studio: ReturnType<typeof buildStudio> | null = null, cabin: Cabin | null = null;
let cast: { c: Character; set: SetKey }[] = [];
function show(key: SetKey | null) {
  for (const o of studioObjs) o.visible = key === "studio";
  if (sets) for (const k of ["home", "tia", "sky", "ocean", "usa"] as const) sets[k].visible = key === k;
  if (cabin) cabin.group.visible = key === "cabin";
}
const TO_AIRPORT = [DM_GOODBYE, HOME_GOODBYE, AIRPORT], FLIGHT = [AWAY_WE_GO, ARRIVAL]; // between them: the terminal, yours to walk through
export const GOODBYES = [...TO_AIRPORT, ...FLIGHT];
const HALL_B = { minX: IX0 + 0.4, maxX: IX1 - 0.4, minZ: COUNTER_Z, maxZ: IZ1 - 0.4 };
export const DEPARTURES: Moment = { title: "Departures", sub: "Ticket, security, gate 3. Look around as long as you like: the plane waits for you.", tag: "Tribhuvan International" };

const AMB7: AmbienceSpec = {
  room: 0.3, // a big hard hall
  beds: [{ noise: "brown", freq: 220, gain: 0.08 }], // a big quiet hall
  spots: [{ sfx: "murmur", every: [3, 7], gain: 0.7 }],
  music: { root: 174.61, mode: "durga", level: 0.7 }, // F
  surface: "stone",
};

let visit = 0, busy = false;
// ---- the terminal (ch7-lounge): check-in, security, then the departure lounge (duty free, the window seats) and gate 3 ----
const CHECK_IN: DialogueLine[] = [
  { who: "Check-in", text: "Namaste. Passport and ticket, please. Washington?" },
  { who: "You", text: "One way. For now." },
  { who: "Check-in", text: "Seat 27A, by the window. Security is just behind you, then gate 3. Safe journey." },
];
let step = 0, talking = false, cleared = false, crew: Character[] = []; // which of STEPS is next; the people who work and wait here
let sitter: Character | null = null, lounge: ReturnType<typeof buildLounge> | null = null, boarding: (() => void) | null = null, seated = false, browsed = 0, packed = false, onBelt = false; // packed: the hoodie and the backpack, from home on
const lastP = new THREE.Vector3(), HALL_BOUNDS = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
const EXTRAS: Record<string, [string, [number, number], number]> = { "duty-free": ["Browse the duty free", DUTY_FREE, 1.6], "window-seat": ["Sit by the window", [SEAT_AT[0], SEAT_ROW.z + 1.6], 1.4] };
const LOUNGE_IDS = [...STEPS.map((s) => s.id), ...Object.keys(EXTRAS)];
function loungeOpen(on: boolean) { // the terminal's prompts on (in reach) or off: the next step's, and the extras
  const set = (id: string, open: boolean, label: string, [x, z]: [number, number], r: number) => Object.assign(it_(id), { label: open ? label : "", radius: open ? r : 0, position: [x, LY, z] });
  STEPS.forEach((s, k) => set(s.id, on && k === step, s.label, s.at, 1.6));
  for (const [id, [label, at, r]] of Object.entries(EXTRAS)) set(id, on, label, at, r);
}
/** On to step k: its prompt, its line, the sparks on its spot (markerTarget). */
function toStep(k: number, api: ChapterApi) { step = k; loungeOpen(true); api.setObjective?.(STEPS[k].goal, STEPS[k].hint); }
/** The lounge is upstairs in the real airport: its set stands outside the glass (turned to the north, where the evening sun is; its apron 3.6 m down), the hall is
 *  away, and the hall's two lamps come along. */
const upstairs: { away: THREE.Object3D[]; lamps: THREE.Vector3[] } = { away: [], lamps: [] };
function loungeSet(on: boolean) {
  if (sets) { const a = sets.tia; a.visible = on; a.scale.z = on ? -1 : 1; if (on) a.position.set(LOUNGE.x - 2 - CURB.x, -3.6, LOUNGE.z - LOUNGE.d / 2 + CURB.z + 33.4); else a.position.set(0, 0, 0); }
  if (on) { upstairs.away = hallObjs.filter((o) => o.visible); upstairs.lamps = hall?.lights?.map((l) => l.position.clone()) ?? []; }
  for (const o of upstairs.away) o.visible = !on;
  hall?.lights?.forEach((l, i) => { if (on) l.position.set(LOUNGE.x + (i ? 5.5 : -5.5), LOUNGE.h - 1.2, LOUNGE.z + 1); else l.position.copy(upstairs.lamps[i]); l.intensity = on ? 16 : 11; l.distance = on ? 18 : 13; });
}
export async function enterLounge(api: ChapterApi) {
  if (!lounge) return;
  Object.assign(HALL_BOUNDS, chapter7.bounds); Object.assign(chapter7.bounds, LOUNGE_BOUNDS);
  chapter7.colliders!.push(...lounge.colliders); lounge.group.visible = true; loungeSet(true);
  api.setTime("golden", { fog: 0xf0c8a8, dens: 0.0014, hemi: 0.85 });
  api.placePlayer(LOUNGE_SPAWN[0], LOUNGE_SPAWN[1], 0); if (sitter) { lounge.group.add(sitter.root); sitter.root.position.set(SEAT_AT[0], LY, SEAT_AT[1] + SIT); }
  api.toast(""); api.thought(""); talking = cleared = false; toStep(0, api); // the hall's token pill and lines don't follow you here
  await api.moment(DEPARTURES);
  await new Promise<void>((res) => { boarding = res; });
  boarding = null; seated = false; if (sitter) sitter.root.visible = false; loungeOpen(false); lounge.group.visible = false; loungeSet(false);
  chapter7.colliders!.splice(chapter7.colliders!.length - lounge.colliders.length); Object.assign(chapter7.bounds, HALL_BOUNDS);
}
const MEM = memories(7, [
  { id: "photo", at: [EX + 7.2, Y, 5.2], name: "A visa photo", thought: "Two by two, white background, no smiling. I smiled anyway." },
  { id: "slip", at: [EX - 7.4, Y, 1.2], name: "An appointment slip", thought: "Window 2, 9:40. I got here at seven." },
  { id: "pen", at: [EX + 6.5, Y, -2.4], name: "A lucky pen", thought: "Borrowed from the guard at the gate. Gave it back. Mostly." },
]); // the hidden memories (story/memories)

export const chapter7: ChapterScene = {
  id: 7,
  time: "morning",
  ambience: AMB7,
  colliders: [...roomBoxes(HALL), ...HALL_FURNITURE],
  async build(scene) {
    chapter7.colliders!.length = 0; chapter7.colliders!.push(...roomBoxes(HALL), ...HALL_FURNITURE); Object.assign(chapter7.bounds, HALL_B); // (as built: not the lounge's, if you left from there)
    MEM.build(scene); lounge = null; sitter = null; boarding = null; seated = false; browsed = 0; step = 0; crew = []; packed = onBelt = false; asked = 0;
    const mine = ++visit;
    busy = false; cast = []; officer = null; cabin = null; interviewing = false;
    wait = { api: null, t: 0, shown: -1, called: false, hold: false };
    Object.assign(set, { me: undefined, hood: undefined, seat: undefined, officer: null, yeti: null, cabin: undefined, desk: undefined, back: undefined, home: [], curb: [], crew: [], cars: [], night: false, hero: undefined }); set.wavers.clear();
    Object.assign(it_("window"), { label: "", radius: 0 }); // not until your token is called
    Object.assign(it_("skip-wait"), { label: "", radius: 0 });
    unlisten();
    if (typeof addEventListener === "function") {
      const h = (e: Event) => { if (mine === visit) quizPhase(!!(e as CustomEvent<{ asking: boolean }>).detail?.asking); };
      addEventListener("journey:quiz", h); unlisten = () => removeEventListener("journey:quiz", h);
    }
    const myCast = cast;
    // DarkMatter's studio (Ch.6's, at the origin), in full colour, its shapes long found: only for its goodbye shot
    const b0 = new Set(scene.children);
    studio = buildStudio(scene);
    studio.setSaturation(1); studio.setGlow(1.2); for (const k of [0, 1, 2]) studio.collect(k);
    studioObjs = scene.children.filter((o) => !b0.has(o));
    const b1 = new Set(scene.children);
    hall = buildHall(scene);
    hallObjs = scene.children.filter((o) => !b1.has(o) && !(o as THREE.Light).isLight);
    kitTreesOn(natureNow()); sets = buildSets(scene); kitTreesFlush(scene); // the CC0 nature kit's trees, if in
    lounge = buildLounge(scene); loungeOpen(false);
    cabin = buildCabin(scene);
    const lamps = (hall.lights ?? []).map((l) => ({ l, at: l.position.clone(), color: l.color.clone(), power: l.intensity, reach: l.distance })); // the hall's two lamps light every indoor scene (a new light would rebuild every material)
    Object.assign(set, {
      show, studio, cabin, desk: hall.desk, back: rearWindow(sets.home), cars: sets.home.children.filter((o) => o.name === "taxi" || o.name === "case"),
      plane: (at, s) => sets?.placePlane(at, s), serving: (n, w) => hall?.setServing(n, w),
      lamp: (i, at, color = 0xffffff, power = 1) => { const k = lamps[i]; if (!k) return; if (at) { k.l.position.set(...at); k.l.color.set(color); k.l.intensity = power; k.l.distance = 6; } else { k.l.position.copy(k.at); k.l.color.copy(k.color); k.l.intensity = k.power; k.l.distance = k.reach; } },
      board: () => { if (sitter && cabin) { cabin.group.add(sitter.root); sitter.root.position.set(0, 0, SIT); sitter.root.visible = true; } },
    } satisfies Partial<typeof set>);
    const studioCast = new THREE.Group(); scene.add(studioCast); studioObjs.push(studioCast);
    show(null);
    const MUM = { top: 0x8a2436, low: 0x3f2430 }; // the same crimson at the gate and at the airport
    const place = (key: SetKey, parent: THREE.Object3D, url: string, pos: [number, number, number], ry: number, clip?: string, motion: "idle" | "talk" = "idle", list?: Character[], tint?: Record<string, number>) =>
      loadNpc(url, tint, clip && CLIP(clip))
        .then((c) => { if (mine !== visit) return; c.root.position.set(...pos); c.root.rotation.y = ry; if (!clip) c.play(motion); parent.add(c.root); myCast.push({ c, set: key }); list?.push(c); })
        .catch((e) => console.warn("a goodbye guest failed to load", e));
    await Promise.all([
      loadAvatarActor("me", CLIP("sitting-idle")).then((c) => { if (mine !== visit) return; c.root.position.set(...CHAIR); c.root.visible = false; scene.add(c.root); set.me = c; }).catch((e) => console.warn("you in the waiting row failed to load", e)),
      loadPlayer("college", (t) => console.warn(t)).then((c) => { if (mine === visit) set.hood = c; }), // the hoodie you travel in
      ...([["female-08", -2, 1], ["male-10", 1, 0], ["female-09", 1, 2], ["male-06", 0, 3], ["male-15", 1, 4]] as [string, number, number][]).map(([who, row, k]) => { const [x, y, z] = seatAt(row, k), g = cabin!.group.position; return place("cabin", cabin!.group, NPC(who), [x - g.x, y, z - g.z], 0, "sitting-idle"); }), // the other passengers
      loadAvatarActor("college", CLIP("sitting-idle")).then((c) => { if (mine !== visit || !lounge) return; c.root.visible = false; c.root.position.set(SEAT_AT[0], LY, SEAT_AT[1] + SIT); lounge.group.add(c.root); sitter = c; set.seat = c; }).catch((e) => console.warn("the lounge seat actor failed to load", e)),
      ...([["female-31", [-66.9, PARTITION + 1.9], Math.PI], ["male-32", [-62.2, PARTITION + 0.9], Math.PI], ["female-08", [-66.5, SEAT_ROW.z + 4.8 + SIT], 0, "sitting-idle"], ["male-10", [-57.15, SEAT_ROW.z + 4.8 + SIT], 0, "sitting-idle"]] as [string, [number, number], number, string?][]) // the check-in agent, the officer at the arch, two passengers
        .map(([who, [x, z], ry, clip]) => loadNpc(NPC(who), clip ? undefined : { top: 0x1f2a44, low: 0x1a1d26 }, clip && CLIP(clip)).then((c) => { if (mine !== visit || !lounge) return; c.root.position.set(x, LY, z); c.root.rotation.y = ry; if (!clip) c.play("idle"); lounge.group.add(c.root); crew.push(c); }).catch((e) => console.warn("someone at the airport failed to load", e))), // you, seated at the window
      // your officer at window 2, behind the glass, facing you (the chapter drives his talk / idle during the quiz)
      loadNpc(NPC("male-10"), { top: 0x232a38, low: 0x1b1f29 }).then((c) => { // (not the face that waits at home)
        if (mine !== visit) return;
        c.root.position.set(...AT_WINDOW(1).officer); c.root.rotation.y = Math.PI; c.play("idle");
        scene.add(c.root); hallObjs.push(c.root); officer = set.officer = c; myCast.push({ c, set: "hall" });
      }).catch((e) => console.warn("the officer failed to load", e)),
      // the studio: colleagues waving by the screen (rotationY π faces the room), the yeti among them
      ...([["male-06", -0.6], ["female-08", 0.4], ["male-10", 1.5], ["female-31", 2.6]] as const)
        .map(([n, x], k) => place("studio", studioCast, NPC(n), [x, SY, -2.7 - (k % 2) * 0.4], Math.PI + (x - 0.4) * 0.12, undefined, "idle", set.crew)),
      loadNpc(YETI.url, YETI.tint).then((c) => {
        if (mine !== visit) return;
        c.root.scale.setScalar(YETI.scale); c.root.position.set(-2.2, SY, YETI_END[2] + 0.2); c.root.rotation.y = Math.PI; { const y = growYeti(c); if (y) y.smile = 0.8; set.yeti = y; }
        c.play("idle"); studioCast.add(c.root); set.crew.push(c); myCast.push({ c, set: "studio" });
      }).catch((e) => console.warn("the yeti failed to load", e)),
      // home: the family at the gate (generic adults); the airport: the family again, and you in your hoodie
      place("home", sets.home, NPC("male-32"), [HOME.x - 0.7, Y, HOME.z + 2.4], 0, undefined, "idle", set.home),
      place("home", sets.home, NPC("female-31"), [HOME.x + 0.7, Y, HOME.z + 2.6], -0.15, undefined, "idle", set.home, MUM),
      place("tia", sets.tia, NPC("male-32"), [CURB.x - 0.7, 0.12, CURB.z - 0.6], 0.1, undefined, "idle", set.curb),
      place("tia", sets.tia, NPC("female-31"), [CURB.x + 0.6, 0.12, CURB.z - 0.5], -0.2, undefined, "idle", set.curb, MUM),
      // (other people's goodbyes, further along the kerb)
      place("tia", sets.tia, NPC("female-09"), [CURB.x + 5.4, 0.12, CURB.z - 0.6], 0.9, undefined, "talk"),
      place("tia", sets.tia, NPC("male-15"), [CURB.x + 4.3, 0.12, CURB.z + 0.1], -2.3, undefined, "idle"),
      place("tia", sets.tia, NPC("male-05"), [CURB.x - 6.6, 0.12, CURB.z + 1.6], 2.6, undefined, "idle"),
    ]);
  },
  showWorld(visible) { // the hall goes for the off-map shots, and comes back as it was
    if (!visible) { hallWas = hallObjs.map((o) => o.visible); for (const o of hallObjs) o.visible = false; }
    else hallObjs.forEach((o, i) => { o.visible = hallWas[i] ?? true; });
  },
  update(_t, dt, player) { MEM.update(_t); sets?.drift?.(_t); cabin?.tick(_t);
    if (set.me?.root.visible) set.me.update(dt); if (cabin?.group.visible) sitter?.update(dt); if (studioObjs[0]?.visible) studio?.update(_t);
    if (player) lastP.copy(player);
    if (lounge?.group.visible) for (const c of crew) c.update(dt);
    for (const { c, set: k } of cast) if (k === "hall" ? c.root.visible : k === "studio" ? studioObjs[0]?.visible : k === "cabin" ? cabin?.group.visible : sets?.[k].visible) {
      if (k !== "hall") c.pose?.({ wave: set.wavers.has(c) ? { blend: 1, t: _t + c.root.position.x } : undefined, chin: k === "cabin" && set.night ? -0.55 : 0 }); // (asleep: chins on their chests)
      c.update(dt);
    }
    if (!wait.api || wait.called || wait.hold) return; // waiting for your turn: the display moves on every STEP seconds
    wait.t += dt;
    const k = Math.floor(wait.t / STEP);
    if (k === wait.shown) return;
    wait.shown = k;
    if (k >= SERVING.length) { call(); return; }
    hall?.setServing(SERVING[k], [3, 1, 3][k]);
    if (k > 0) { chime(); wait.api.toast(`Now serving ${SERVING[k]}`); wait.api.thought(WAIT_THOUGHTS[k - 1]); Object.assign(it_("skip-wait"), { label: "Skip the wait", radius: 40 }); }
  },
  shot: () => (interviewing ? { ...HELD[sizeFor(asked)], cut: sizeFor(asked) } : seated ? { pos: WINDOW_VIEW.pos.clone(), look: WINDOW_VIEW.look.clone() } : null), // (the window seat: the apron)
  people: () => (lounge?.group.visible ? crew : []), // the check-in agent and the others at the airport
  markerTarget: (id) => (id === "fly" && boarding ? [STEPS[step].at[0], LY, STEPS[step].at[1]] : undefined), // the sparks lead through the terminal
  drive(dt, _ctl, api) { // (not a vehicle: the frame hook with the api) your bag on the belt, you through the arch
    if (!lounge || !boarding) return null;
    lounge.step(dt);
    if (step === 2 && !cleared && lastP.z < PARTITION - 0.2) { cleared = true; api.sfx("bell", 0.4); api.toast("All clear"); }
    if (seated) { sitter?.update(dt); return { seat: new THREE.Vector3(SEAT_AT[0], LY, SEAT_AT[1]), yaw: 0, cam: WINDOW_VIEW.pos.clone(), look: WINDOW_VIEW.look.clone(), speed: 0, sit: true }; } // held on the chair (no vehicle HUD)
    return null;
  },
  bag: () => packed && !onBelt, // travelling: from your gate to the plane, except while it is in the scanner
  spawn: SPAWN,
  bounds: { ...HALL_B }, // (the lounge swaps in its own while you are there)
  objectives: [
    { id: "wait", text: `Wait for your token: ${TOKEN}` },
    { id: "interview", text: "Your turn: window 2", target: "window" },
    { id: "fly", text: "Say your goodbyes" },
  ],
  interactables: [
    ...MEM.interactables,
    ...LOUNGE_IDS.map((id) => ({ id, label: "", position: [0, 0, 0] as [number, number, number], radius: 0 })), // the departure lounge (opened in the flow)
    { id: "window", label: "", position: [MY_WINDOW, Y, COUNTER_Z + 0.75], radius: 0 }, // opens when your token is called
    { id: "skip-wait", label: "", position: [EX, Y, 0.5], radius: 0 }, // "Skip the wait", once the first number has passed
    { id: "t-spawn", label: "", position: [SPAWN.x, Y, SPAWN.z], radius: 2.5, auto: true },
  ],
  onInteract(id, api) {
    if (MEM.handle(id, api)) return true;
    const at = STEPS.findIndex((s) => s.id === id);
    if (at >= 0) { // the way to the plane, step by step
      if (at !== step || !boarding || !lounge || talking) return true;
      if (id === "check-in") { talking = true; const mine = visit; void api.dialogue(CHECK_IN).then(() => { talking = false; if (mine !== visit || !boarding) return; api.toast("Boarding pass · Washington · Gate 3 · Seat 27A"); toStep(1, api); }); }
      if (id === "bag-drop") { lounge.send(); onBelt = true; api.thought("Laptop, camera, achar. Please don't open the achar."); toStep(2, api); }
      if (id === "bag-pick") { if (!lounge.take()) { api.toast("Your bag is still in the scanner"); return true; } onBelt = false; api.thought("Through. Nothing left now but a window and a gate."); toStep(3, api); }
      if (id === "board") boarding();
      return true;
    }
    if (id === "duty-free") { const [name, line] = DUTY_ITEMS[browsed % DUTY_ITEMS.length]; browsed++; api.toast(`Duty free · ${name}`); api.thought(line); return true; }
    if (id === "window-seat") { // sit: your avatar takes the chair (the sitting-idle clip, facing the glass) and the player is held there; get up: back in front of it
      seated = !seated; if (sitter) sitter.root.visible = seated;
      if (seated) { api.thought("The jet at its stand, the hills behind. In a few hours, all of this will be the other side of the world."); Object.assign(it_("window-seat"), { label: "Get up", position: [SEAT_AT[0], LY, SEAT_AT[1]] }); } // (in reach from the chair: it is where you are held)
      else { api.placePlayer(SEAT_AT[0], SEAT_AT[1] + 1.6, 0); Object.assign(it_("window-seat"), { label: "Sit by the window", position: [SEAT_AT[0], LY, SEAT_AT[1] + 1.6] }); }
      return true;
    }
    if (id === "t-spawn") { // you're in: the opening, then token 27, the display at 24
      if (!wait.api) { wait.api = api; wait.hold = true; const mine = visit; void api.sequence(NUMBER).then(() => { if (mine !== visit) return; wait.hold = false; if (!wait.called) api.toast(`Your token: ${TOKEN}`); }); }
      return true;
    }
    if (id === "skip-wait") { if (wait.api && !wait.called) call(); return true; }
    if (id !== "window") return;
    if (!wait.called) return true; // not your turn yet
    if (busy) return true;
    busy = true;
    const mine = visit;
    void (async () => {
      api.placePlayer(...INTERVIEW.stand, 0); // the centre of window 2, square to the counter, facing the officer
      if (hall?.desk) hall.desk.papers.visible = hall.desk.mark.visible = false;
      await api.dialogue(HELLO);
      if (mine !== visit) return;
      interviewing = true; asked = 0;
      const passed = await api.miniGame("quiz");
      officer?.play("idle"); interviewing = false;
      if (!passed) { busy = false; api.thought(RETRY); return; } // left, or not yet: try again at the window
      if (mine !== visit) return;
      await api.sequence(VERDICT);
      if (mine !== visit) return;
      await api.dialogue(APPROVAL);
      officer?.play("idle");
      await api.moment(APPROVED);
      if (mine !== visit) return;
      api.complete("interview");
      for (const s of TO_AIRPORT) { packed = s !== DM_GOODBYE; await api.sequence(s); }
      if (mine !== visit) return;
      show(null);
      await enterLounge(api); // explore until you board
      if (mine !== visit) return;
      for (const s of FLIGHT) await api.sequence(s);
      if (mine !== visit) return;
      show(null); packed = false; api.placePlayer(SPAWN.x, SPAWN.z, 0); api.restoreTime(); // the player's own time of day (and its fog) again
      await api.moment(TAKEOFF_CARD);
      api.complete("fly");
    })();
    return true;
  },
  npcs: [ // (your officer at window 2 is loaded by build(), so the chapter can drive him)
    // windows 1 and 3, mid-interview: an officer behind the glass facing an applicant at the counter
    { url: NPC("female-31"), position: AT_WINDOW(0).officer, rotationY: Math.PI, motion: "talk", tint: { top: 0x2a3040, low: 0x1b1f29 } },
    { url: NPC("male-05"), position: AT_WINDOW(0).applicant, rotationY: 0, motion: "talk" },
    { url: NPC("male-32"), position: AT_WINDOW(2).officer, rotationY: Math.PI, motion: "idle", tint: { top: 0x2b2f36, low: 0x1b1f29 } },
    { url: NPC("female-09"), position: AT_WINDOW(2).applicant, rotationY: 0, motion: "talk" },
    // the waiting area: applicants of all ages on the chairs, filling in forms or on their phones, one in the queue lane
    { url: NPC("female-08"), position: [SEATS[0][0], Y, SEATS[0][1]], rotationY: 0, motion: "idle", clip: CLIP("sitting-idle") },
    { url: NPC("male-15"), position: [SEATS[9][0], Y, SEATS[9][1]], rotationY: 0, motion: "idle", clip: CLIP("sitting-writing") },
    { url: NPC("male-06"), position: [SEATS[4][0], Y, SEATS[4][1]], rotationY: 0, motion: "idle", clip: CLIP("sitting-talking") },
    { url: NPC("female-31"), position: [SEATS[7][0], Y, SEATS[7][1]], rotationY: 0, motion: "idle", clip: CLIP("sitting-writing") },
    { url: NPC("male-10"), position: [SEATS[2][0], Y, SEATS[2][1]], rotationY: 0, motion: "idle", clip: CLIP("sitting-idle") },
    { url: NPC("female-08"), position: [EX + 5.5, Y, -0.3], rotationY: Math.PI / 2, motion: "idle", clip: CLIP("idle-talkingphone") },
  ],
};
