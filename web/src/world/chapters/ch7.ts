import * as THREE from "three";
import { memories } from "../story/memories";
import { buildLounge, newRace, raceStep, LOUNGE_BOUNDS, LOUNGE_SPAWN, SEAT_ROW, SEAT_AT, DUTY_FREE, DUTY_ITEMS, GATE, WINDOW_VIEW, LY, type Race } from "./ch7-lounge";
import { natureNow } from "../engine/kit-nature";
import { kitTreesOn, kitTreesFlush } from "../engine/nature";
import type { ChapterApi, ChapterScene, SequenceSpec, Moment } from "./types";
import type { DialogueLine } from "../story/types";
import type { TimeName } from "../engine/sky";
import type { AmbienceSpec } from "../engine/ambience";
import { buildHall, buildSets, HALL, HALL_FURNITURE, COUNTER_Z, MY_WINDOW, AT_WINDOW, SEATS, INTERVIEW, EX, Y, HOME, CURB, USA, along, takeoffAt, cruiseAt, oceanAt, landingAt, type PlaneAt } from "./ch7-scene";
import { buildStudio, yetiCoat, YETI_END, Y as SY } from "./ch6-scene";
import { YETI } from "./ch6";
import { roomBoxes } from "../engine/kit";
import { loadNpc, loadAvatarActor, type Character } from "../engine/characters";
import { VLOGS, CLIPS } from "../story/vlogs";
import { audio } from "../engine/audio";
import { play } from "../engine/sfx";

const NPC = (name: string) => `journey/npcs/${name}.glb`;
const CLIP = (name: string) => `journey/clips/${name}.glb`;
const IX0 = HALL.x - HALL.w / 2, IX1 = HALL.x + HALL.w / 2, IZ0 = HALL.z - HALL.d / 2, IZ1 = HALL.z + HALL.d / 2;
const SPAWN = new THREE.Vector3(EX - 0.6, Y, 1.0); // in front of the chairs, token in hand, facing the windows: the follow camera (4.4 m behind) stays inside the hall

// ---- waiting for your turn: the display serves 24, 25, 26, then calls your token, 27, to window 2 ----
export const TOKEN = 27, SERVING = [24, 25, 26], STEP = 4.5; // seconds a number stays up
export const WAIT_THOUGHTS = ["Breathe. You know your answers.", "Funny how three minutes at a window can decide the next three years."];
const WINDOW_LABEL = "Go to window 2 for your interview";
let hall: ReturnType<typeof buildHall> | null = null, officer: Character | null = null;
let wait = { api: null as ChapterApi | null, t: 0, shown: -1, called: false };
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
/** The quiz screen's phase: your officer talks while a question is up, and listens between. */
export function quizPhase(asking: boolean) { officer?.play(asking ? "talk" : "idle"); }
let unlisten = () => {};
let interviewing = false; // the hello and the quiz: you stand square at window 2, the camera over your shoulder
const OVER_SHOULDER = { pos: new THREE.Vector3(...INTERVIEW.cam), look: new THREE.Vector3(...INTERVIEW.look) };

const HELLO: DialogueLine[] = [
  { who: "Officer", text: "Good morning. Passport and your admission papers, please." },
  { who: "You", text: "Good morning. Here you are." },
];
const RETRY = "That didn't go well. Breathe. Back to window 2 when you're ready.";
const APPROVAL: DialogueLine[] = [{ who: "Officer", text: "Your visa is approved. Good luck with your studies." }, { who: "You", text: "Thank you. Really, thank you." }];
export const APPROVED: Moment = { title: "Visa approved 🎓", sub: "F-1 student visa · Washington University of Science and Technology, Maryland" };
export const TAKEOFF_CARD: Moment = { title: "Kathmandu → USA", sub: "2024 · a new chapter, in Maryland", vlog: VLOGS.nepalToUsa };

// ---- the goodbyes and the flight: one skippable group; each set is drawn only during its own shot ----
type SetKey = "studio" | "home" | "tia" | "sky" | "ocean" | "usa" | "hall";
let studioObjs: THREE.Object3D[] = [], hallObjs: THREE.Object3D[] = [], hallWas: boolean[] = [];
let sets: ReturnType<typeof buildSets> | null = null, sceneRef: THREE.Scene | null = null, flowApi: ChapterApi | null = null, lit: TimeName | null = null;
let cast: { c: Character; set: SetKey }[] = [];
function show(key: SetKey | null) {
  for (const o of studioObjs) o.visible = key === "studio";
  if (sets) for (const k of ["home", "tia", "sky", "ocean", "usa"] as const) sets[k].visible = key === k;
}
// each shot's light and air: the studio and home in the chapter's morning, golden hour from the airport to the
// Himalayas, night over the ocean, dawn at landing
const SHOT: Record<Exclude<SetKey, "hall">, { time: TimeName; fog?: [number, number] }> = {
  studio: { time: "morning" }, home: { time: "morning" },
  tia: { time: "golden", fog: [0xf0c8a8, 0.0007] }, sky: { time: "golden", fog: [0xd88a7a, 0.0002] },
  ocean: { time: "dusk", fog: [0x0b1020, 0.0004] }, usa: { time: "golden", fog: [0xf2d2bc, 0.0005] },
};
const shot = (key: Exclude<SetKey, "hall">, spec: Omit<SequenceSpec, "onFrame" | "group" | "hideWorld">, plane?: (s: number) => PlaneAt, move?: (t01: number) => void): SequenceSpec => ({
  ...spec, group: "goodbye", hideWorld: true,
  onFrame(t01) {
    if (t01 >= 1) return; // the last frame holds until the next shot replaces it
    show(key);
    const { time, fog } = SHOT[key];
    if (flowApi && time !== lit) { lit = time; flowApi.setTime(time); }
    const f = sceneRef?.fog;
    if (fog && f instanceof THREE.FogExp2) { f.color.setHex(fog[0]); f.density = fog[1]; }
    sets?.placePlane(plane ? plane(t01 * spec.duration) : null, t01 * spec.duration);
    move?.(t01);
  },
});
export const DM_GOODBYE = shot("studio", {
  title: "DarkMatter · the last day", duration: 7,
  points: [[0.2, 1.7, 3.2], [0.4, 1.66, 2.2], [0.5, 1.62, 1.4]], look: [[-0.6, 1.6, -3.2], [-0.9, 1.55, -3.4], [-1.1, 1.5, -3.5]],
  lines: [{ at: 1.2, who: "You", text: "One launch, one yeti, a lot of chiya. I'll miss you all." }],
});
export const HOME_GOODBYE = shot("home", {
  title: "Home", duration: 6,
  points: [[HOME.x + 1.6, 1.6, HOME.z - 6.5], [HOME.x + 0.8, 1.62, HOME.z - 4.6]], look: [[HOME.x, 1.6, HOME.z + 3], [HOME.x - 0.2, 1.55, HOME.z + 2.6]],
  lines: [{ at: 1.2, who: "You", text: "I'll call every Sunday. And yes, I packed the achar." }],
});
export const AIRPORT = shot("tia", {
  title: "Tribhuvan International Airport", duration: 6, clip: CLIPS.usa,
  points: [[CURB.x + 0.7, 1.68, CURB.z - 4.6], [CURB.x + 0.4, 1.64, CURB.z - 3.9]], look: [[CURB.x, 1.55, CURB.z - 0.6], [CURB.x - 0.1, 1.55, CURB.z - 0.6]],
  lines: [{ at: 1.2, who: "You", text: "Don't cry. I'll be back, with stories." }],
});
export const WHEELS_UP = shot("tia", { title: "Wheels up", duration: 7, clip: CLIPS.usa, points: along(takeoffAt, 7, [-46, 16, -24]), look: along(takeoffAt, 7, [26, -10, 10]) }, takeoffAt);
export const HIMALAYAS = shot("sky", {
  title: "Over the Himalayas", duration: 10, clip: CLIPS.usa,
  points: along(cruiseAt, 10, [-48, 12, -34]), look: along(cruiseAt, 10, typeof innerWidth === "number" && innerWidth < innerHeight ? [4, -8, 10] : [40, -50, 160]), // (a portrait phone looks at the jet itself: its narrow view would lose it; wide screens keep the range-filling framing)
  lines: [{ at: 1.5, who: "You", text: "Everything I'd built so far started in that city. Now it was time to see how far it could go." }],
}, cruiseAt);
export const OCEAN_NIGHT = shot("ocean", { title: "Somewhere over the ocean", duration: 7, clip: CLIPS.usa, points: along(oceanAt, 7, [-32, 9, -28]), look: along(oceanAt, 7, [30, -12, 70]) }, oceanAt);
export const LANDING = shot("usa", {
  title: "Dawn · touchdown", duration: 8, clip: CLIPS.usa,
  points: [[USA.x - 90, 3, USA.z - 72], [USA.x - 70, 3.4, USA.z - 74]], look: along(landingAt, 8, [0, 2, 0]),
  lines: [{ at: 6.6, who: "You", text: "Hello, America." }],
}, landingAt);
export const GOODBYES = [DM_GOODBYE, HOME_GOODBYE, AIRPORT, WHEELS_UP, HIMALAYAS, OCEAN_NIGHT, LANDING];
const HALL_B = { minX: IX0 + 0.4, maxX: IX1 - 0.4, minZ: COUNTER_Z, maxZ: IZ1 - 0.4 };
const TO_AIRPORT = GOODBYES.slice(0, 3), FLIGHT = GOODBYES.slice(3); // between them: the departure lounge, yours to explore
export const DEPARTURES: Moment = { title: "Departures", sub: "Boarding soon. Look around the terminal, or head straight to gate 3.", tag: "Tribhuvan International" };

const AMB7: AmbienceSpec = {
  beds: [{ noise: "brown", freq: 220, gain: 0.08 }], // a big quiet hall
  spots: [{ sfx: "murmur", every: [3, 7], gain: 0.7 }],
  music: { root: 174.61, mode: "durga", level: 0.7 }, // F
  surface: "stone",
};

let visit = 0, busy = false;
// ---- the departure lounge (ch7-lounge): duty free, the window seats, the trolley race, gate 3 ----
let sitter: Character | null = null, lounge: ReturnType<typeof buildLounge> | null = null, boarding: (() => void) | null = null, seated = false, browsed = 0;
let pushing = false, race: Race = newRace(), tYaw = 0; const lastP = new THREE.Vector3(), HALL_BOUNDS = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
const LOUNGE_IDS = ["duty-free", "window-seat", "trolley", "board"] as const;
function loungeOpen(on: boolean) { // the lounge's prompts on (in reach) or off
  const at: Record<(typeof LOUNGE_IDS)[number], [string, [number, number], number]> = {
    "duty-free": ["Browse the duty free", DUTY_FREE, 1.6], "window-seat": ["Sit by the window", [-61, SEAT_ROW.z + 1.0], 1.3],
    trolley: ["Push the luggage trolley (race the cones)", [lounge?.trolley.position.x ?? 0, lounge?.trolley.position.z ?? 0], 1.4], board: ["Board at gate 3", GATE, 1.6],
  };
  for (const id of LOUNGE_IDS) { const [label, [x, z], r] = at[id]; Object.assign(it_(id), { label: on ? label : "", radius: on ? r : 0, position: [x, LY, z] }); }
}
async function enterLounge(api: ChapterApi) {
  if (!lounge) return;
  Object.assign(HALL_BOUNDS, chapter7.bounds); Object.assign(chapter7.bounds, LOUNGE_BOUNDS);
  chapter7.colliders!.push(...lounge.colliders); lounge.group.visible = true;
  api.placePlayer(LOUNGE_SPAWN[0], LOUNGE_SPAWN[1], 0); loungeOpen(true);
  api.toast(""); api.thought(""); api.setObjective?.("Board at gate 3", "Duty free · window seats · trolley race"); // the hall's token pill and lines don't follow you here
  await api.moment(DEPARTURES);
  await new Promise<void>((res) => { boarding = res; });
  boarding = null; seated = false; if (sitter) sitter.root.visible = false; pushing = false; loungeOpen(false); lounge.group.visible = false;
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
    MEM.build(scene); lounge = null; sitter = null; boarding = null; seated = false; pushing = false; browsed = 0; race = newRace();
    const mine = ++visit;
    busy = false; flowApi = null; lit = null; sceneRef = scene; cast = []; officer = null; interviewing = false;
    wait = { api: null, t: 0, shown: -1, called: false };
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
    const studio = buildStudio(scene);
    studio.setSaturation(1); studio.setGlow(1.2); for (const k of [0, 1, 2]) studio.collect(k);
    studioObjs = scene.children.filter((o) => !b0.has(o));
    const b1 = new Set(scene.children);
    hall = buildHall(scene);
    hallObjs = scene.children.filter((o) => !b1.has(o) && !(o as THREE.Light).isLight);
    kitTreesOn(natureNow()); sets = buildSets(scene); kitTreesFlush(scene); // the CC0 nature kit's trees, if in
    lounge = buildLounge(scene); loungeOpen(false);
    const studioCast = new THREE.Group(); scene.add(studioCast); studioObjs.push(studioCast);
    show(null);
    const place = (set: SetKey, parent: THREE.Object3D, url: string, pos: [number, number, number], ry: number, clip?: string, motion: "idle" | "talk" = "idle") =>
      loadNpc(url, undefined, clip && CLIP(clip))
        .then((c) => { if (mine !== visit) return; c.root.position.set(...pos); c.root.rotation.y = ry; if (!clip) c.play(motion); parent.add(c.root); myCast.push({ c, set }); })
        .catch((e) => console.warn("a goodbye guest failed to load", e));
    await Promise.all([
      loadAvatarActor("college", CLIP("sitting-idle")).then((c) => { if (mine !== visit || !lounge) return; c.root.visible = false; c.root.position.set(SEAT_AT[0], LY, SEAT_AT[1] + 0.12); lounge.group.add(c.root); sitter = c; }).catch((e) => console.warn("the lounge seat actor failed to load", e)), // you, seated at the window
      // your officer at window 2, behind the glass, facing you (the chapter drives his talk / idle during the quiz)
      loadNpc(NPC("male-32")).then((c) => {
        if (mine !== visit) return;
        c.root.position.set(...AT_WINDOW(1).officer); c.root.rotation.y = Math.PI; c.play("idle");
        scene.add(c.root); hallObjs.push(c.root); officer = c; myCast.push({ c, set: "hall" });
      }).catch((e) => console.warn("the officer failed to load", e)),
      // the studio: colleagues waving by the screen (rotationY π faces the room), the yeti among them
      ...([["male-06", -0.6, "cheer-two-arms"], ["female-08", 0.4, "clapping"], ["male-10", 1.5, "cheer-two-arms"], ["female-31", 2.6, "clapping"]] as const)
        .map(([n, x, clip], k) => place("studio", studioCast, NPC(n), [x, SY, -2.7 - (k % 2) * 0.4], Math.PI, clip)),
      loadNpc(YETI.url, YETI.tint, CLIP("cheer-two-arms")).then((c) => {
        if (mine !== visit) return;
        c.root.scale.setScalar(YETI.scale); c.root.position.set(YETI_END[0], YETI_END[1], YETI_END[2] + 0.2); c.root.rotation.y = Math.PI; yetiCoat(c.root);
        studioCast.add(c.root); myCast.push({ c, set: "studio" });
      }).catch((e) => console.warn("the yeti failed to load", e)),
      // home: the family at the gate (generic adults); the airport: the family again, and you in your hoodie
      place("home", sets.home, NPC("male-32"), [HOME.x - 0.7, Y, HOME.z + 2.4], 0, undefined, "idle"),
      place("home", sets.home, NPC("female-31"), [HOME.x + 0.7, Y, HOME.z + 2.6], -0.15, undefined, "talk"),
      place("tia", sets.tia, NPC("male-32"), [CURB.x - 0.7, 0.12, CURB.z - 0.6], 0.1, undefined, "idle"),
      place("tia", sets.tia, NPC("female-31"), [CURB.x + 0.6, 0.12, CURB.z - 0.5], -0.2, undefined, "talk"),
      place("tia", sets.tia, "journey/college.glb", [CURB.x + 0.2, 0.12, CURB.z - 2.6], Math.PI), // you, in the hoodie, your back to the camera
    ]);
  },
  showWorld(visible) { // the hall goes for the off-map shots, and comes back as it was
    if (!visible) { hallWas = hallObjs.map((o) => o.visible); for (const o of hallObjs) o.visible = false; }
    else hallObjs.forEach((o, i) => { o.visible = hallWas[i] ?? true; });
  },
  update(_t, dt, player) { MEM.update(_t);
    if (player && lounge && boarding) { // the trolley in front of you, facing the way you go
      const dx = player.x - lastP.x, dz = player.z - lastP.z; if (Math.hypot(dx, dz) > 0.002) tYaw = Math.atan2(-dx, -dz);
      lastP.copy(player);
      if (pushing) { const t = lounge.trolley; t.rotation.y = tYaw; t.position.set(player.x - Math.sin(tYaw) * 0.85, LY, player.z - Math.cos(tYaw) * 0.85); it_("trolley").position = [t.position.x, LY, t.position.z]; }
    }
    for (const { c, set } of cast) if (set === "hall" ? c.root.visible : set === "studio" ? studioObjs[0]?.visible : sets?.[set as "home"].visible) c.update(dt);
    if (!wait.api || wait.called) return; // waiting for your turn: the display moves on every STEP seconds
    wait.t += dt;
    const k = Math.floor(wait.t / STEP);
    if (k === wait.shown) return;
    wait.shown = k;
    if (k >= SERVING.length) { call(); return; }
    hall?.setServing(SERVING[k], [3, 1, 3][k]);
    if (k > 0) { chime(); wait.api.toast(`Now serving ${SERVING[k]}`); wait.api.thought(WAIT_THOUGHTS[k - 1]); Object.assign(it_("skip-wait"), { label: "Skip the wait", radius: 40 }); }
  },
  shot: () => (interviewing ? OVER_SHOULDER : seated ? { pos: WINDOW_VIEW.pos.clone(), look: WINDOW_VIEW.look.clone() } : null), // (the window seat: the apron)
  drive(dt, _ctl, api) { // (not a vehicle: the frame hook with the api) the trolley rolls in front of you; the race times it
    if (!lounge || !boarding) return null;
    const p = lastP, t = lounge.trolley;
    if (seated) { sitter?.update(dt); return { seat: new THREE.Vector3(SEAT_AT[0], LY, SEAT_AT[1]), yaw: 0, cam: WINDOW_VIEW.pos.clone(), look: WINDOW_VIEW.look.clone(), speed: 0, sit: true }; } // held on the chair (no vehicle HUD)
    if (!pushing) return null;
    const ev = raceStep(race, dt, t.position.x, t.position.z);
    if (ev === "start") api.toast("Go! Round the cones");
    if (ev === "lap") { api.toast(`Lap ${race.laps}: ${race.last.toFixed(1)} s · best ${race.best.toFixed(1)} s`); api.sfx("bell", 0.5); }
    return null;
  },
  bag: (x, z) => !!lounge?.group.visible && x >= LOUNGE_BOUNDS.minX && x <= LOUNGE_BOUNDS.maxX && z >= LOUNGE_BOUNDS.minZ && z <= LOUNGE_BOUNDS.maxZ, // at the airport, not at the embassy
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
    if (id === "board") { if (pushing) { pushing = false; } boarding?.(); return true; }
    if (id === "duty-free") { const [name, line] = DUTY_ITEMS[browsed % DUTY_ITEMS.length]; browsed++; api.toast(`Duty free · ${name}`); api.thought(line); return true; }
    if (id === "window-seat") { // sit: your avatar takes the chair (the sitting-idle clip, facing the glass) and the player is held there; get up: back in front of it
      seated = !seated; pushing = false; if (sitter) sitter.root.visible = seated;
      if (seated) { api.thought("The jet at its stand, the hills behind. In a few hours, all of this will be the other side of the world."); Object.assign(it_("window-seat"), { label: "Get up" }); }
      else { api.placePlayer(SEAT_AT[0], SEAT_AT[1] + 1.0, 0); Object.assign(it_("window-seat"), { label: "Sit by the window" }); }
      return true;
    }
    if (id === "trolley") {
      pushing = !pushing; Object.assign(it_("trolley"), { label: pushing ? "Let go of the trolley" : "Push the luggage trolley (race the cones)" });
      if (pushing) { race = newRace(); api.toast("Round the five cones in order, from the first by the seats · E to let go"); } else if (race.best) api.toast(`Best lap ${race.best.toFixed(1)} s`);
      return true;
    }
    if (id === "t-spawn") { // you're in: token 27, the display at 24
      if (!wait.api) { wait.api = api; api.toast(`Your token: ${TOKEN}`); api.thought(`Token ${TOKEN}. Now serving ${SERVING[0]}. Three to go.`); }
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
      interviewing = true;
      officer?.play("talk");
      await api.dialogue(HELLO);
      if (mine !== visit) return;
      const passed = await api.miniGame("quiz");
      officer?.play("idle");
      if (!passed) { busy = false; interviewing = false; api.thought(RETRY); return; } // left, or not yet: try again at the window
      officer?.play("talk");
      if (mine !== visit) return;
      await api.dialogue(APPROVAL);
      officer?.play("idle"); interviewing = false;
      await api.moment(APPROVED);
      if (mine !== visit) return;
      api.complete("interview");
      flowApi = api; lit = null;
      for (const s of TO_AIRPORT) await api.sequence(s);
      if (mine !== visit) return;
      show(null); sets?.placePlane(null); flowApi = null;
      if (lit) { lit = null; api.restoreTime(); }
      await enterLounge(api); // explore until you board
      if (mine !== visit) return;
      flowApi = api; lit = null;
      for (const s of FLIGHT) await api.sequence(s);
      if (mine !== visit) return;
      show(null); sets?.placePlane(null); flowApi = null;
      if (lit) { lit = null; api.restoreTime(); } // the player's own time of day (and its fog) again
      await api.moment(TAKEOFF_CARD);
      api.complete("fly");
    })();
    return true;
  },
  npcs: [ // (your officer at window 2 is loaded by build(), so the chapter can drive him)
    // windows 1 and 3, mid-interview: an officer behind the glass facing an applicant at the counter
    { url: NPC("female-31"), position: AT_WINDOW(0).officer, rotationY: Math.PI, motion: "talk" },
    { url: NPC("male-05"), position: AT_WINDOW(0).applicant, rotationY: 0, motion: "talk" },
    { url: NPC("male-32"), position: AT_WINDOW(2).officer, rotationY: Math.PI, motion: "idle" },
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
