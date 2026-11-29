import * as THREE from "three";
import type { ChapterApi, ChapterScene, SequenceSpec, Moment } from "./types";
import type { DialogueLine } from "../story/types";
import type { TimeName } from "../engine/sky";
import type { AmbienceSpec } from "../engine/ambience";
import { buildHall, buildSets, HALL, HALL_FURNITURE, COUNTER_Z, WINDOWS, EX, Y, HOME, CURB, USA, along, takeoffAt, cruiseAt, oceanAt, landingAt, type PlaneAt } from "./ch7-scene";
import { buildStudio, yetiCoat, YETI_END, Y as SY } from "./ch6-scene";
import { YETI } from "./ch6";
import { roomBoxes } from "../engine/kit";
import { loadNpc, type Character } from "../engine/characters";
import { VLOGS, CLIPS } from "../story/vlogs";

const NPC = (name: string) => `journey/npcs/${name}.glb`;
const CLIP = (name: string) => `journey/clips/${name}.glb`;
const IX0 = HALL.x - HALL.w / 2, IX1 = HALL.x + HALL.w / 2, IZ0 = HALL.z - HALL.d / 2, IZ1 = HALL.z + HALL.d / 2;
const SPAWN = new THREE.Vector3(EX + 1.2, Y, IZ1 - 1.4);

const HELLO: DialogueLine[] = [
  { who: "Officer", text: "Good morning. Passport and your admission papers, please." },
  { who: "You", text: "Good morning. Here you are." },
];
const RETRY = "That didn't go well. Breathe. Back to window 2 when you're ready.";
const APPROVAL: DialogueLine[] = [{ who: "Officer", text: "Your visa is approved. Good luck with your studies." }, { who: "You", text: "Thank you. Really, thank you." }];
export const APPROVED: Moment = { title: "Visa approved 🎓", sub: "F-1 student visa · Washington University of Science and Technology, Maryland" };
export const TAKEOFF_CARD: Moment = { title: "Kathmandu → USA", sub: "2024 · a new chapter, in Maryland", vlog: VLOGS.nepalToUsa };

// ---- the goodbyes and the flight: one skippable group; each set is drawn only during its own shot ----
type SetKey = "studio" | "home" | "tia" | "sky" | "ocean" | "usa";
let studioObjs: THREE.Object3D[] = [], hallObjs: THREE.Object3D[] = [], hallWas: boolean[] = [];
let sets: ReturnType<typeof buildSets> | null = null, sceneRef: THREE.Scene | null = null, flowApi: ChapterApi | null = null, lit: TimeName | null = null;
let cast: { c: Character; set: SetKey }[] = [];
function show(key: SetKey | null) {
  for (const o of studioObjs) o.visible = key === "studio";
  if (sets) for (const k of ["home", "tia", "sky", "ocean", "usa"] as const) sets[k].visible = key === k;
}
// each shot's light and air: the studio and home in the chapter's morning, golden hour from the airport to the
// Himalayas, night over the ocean, dawn at landing
const SHOT: Record<SetKey, { time: TimeName; fog?: [number, number] }> = {
  studio: { time: "morning" }, home: { time: "morning" },
  tia: { time: "golden", fog: [0xf0c8a8, 0.0007] }, sky: { time: "golden", fog: [0xd88a7a, 0.0002] },
  ocean: { time: "dusk", fog: [0x0b1020, 0.0004] }, usa: { time: "golden", fog: [0xf2d2bc, 0.0005] },
};
const shot = (key: SetKey, spec: Omit<SequenceSpec, "onFrame" | "group" | "hideWorld">, plane?: (s: number) => PlaneAt, move?: (t01: number) => void): SequenceSpec => ({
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
  points: along(cruiseAt, 10, [-48, 12, -34]), look: along(cruiseAt, 10, [40, -50, 160]),
  lines: [{ at: 1.5, who: "You", text: "Everything I'd built so far started in that city. Now it was time to see how far it could go." }],
}, cruiseAt);
export const OCEAN_NIGHT = shot("ocean", { title: "Somewhere over the ocean", duration: 7, clip: CLIPS.usa, points: along(oceanAt, 7, [-32, 9, -28]), look: along(oceanAt, 7, [30, -12, 70]) }, oceanAt);
export const LANDING = shot("usa", {
  title: "Dawn · touchdown", duration: 8, clip: CLIPS.usa,
  points: [[USA.x - 90, 3, USA.z - 72], [USA.x - 70, 3.4, USA.z - 74]], look: along(landingAt, 8, [0, 2, 0]),
  lines: [{ at: 6.6, who: "You", text: "Hello, America." }],
}, landingAt);
export const GOODBYES = [DM_GOODBYE, HOME_GOODBYE, AIRPORT, WHEELS_UP, HIMALAYAS, OCEAN_NIGHT, LANDING];

const AMB7: AmbienceSpec = {
  beds: [{ noise: "brown", freq: 220, gain: 0.08 }], // a big quiet hall
  spots: [{ sfx: "murmur", every: [3, 7], gain: 0.7 }],
  music: { root: 174.61, mode: "durga", level: 0.7 }, // F
  surface: "stone",
};

let visit = 0, busy = false;
export const chapter7: ChapterScene = {
  id: 7,
  time: "morning",
  ambience: AMB7,
  colliders: [...roomBoxes(HALL), ...HALL_FURNITURE],
  async build(scene) {
    const mine = ++visit;
    busy = false; flowApi = null; lit = null; sceneRef = scene; cast = [];
    const myCast = cast;
    // DarkMatter's studio (Ch.6's, at the origin), in full colour, its shapes long found: only for its goodbye shot
    const b0 = new Set(scene.children);
    const studio = buildStudio(scene);
    studio.setSaturation(1); studio.setGlow(1.2); for (const k of [0, 1, 2]) studio.collect(k);
    studioObjs = scene.children.filter((o) => !b0.has(o));
    const b1 = new Set(scene.children);
    buildHall(scene);
    hallObjs = scene.children.filter((o) => !b1.has(o) && !(o as THREE.Light).isLight);
    sets = buildSets(scene);
    const studioCast = new THREE.Group(); scene.add(studioCast); studioObjs.push(studioCast);
    show(null);
    const place = (set: SetKey, parent: THREE.Object3D, url: string, pos: [number, number, number], ry: number, clip?: string, motion: "idle" | "talk" = "idle") =>
      loadNpc(url, undefined, clip && CLIP(clip))
        .then((c) => { if (mine !== visit) return; c.root.position.set(...pos); c.root.rotation.y = ry; if (!clip) c.play(motion); parent.add(c.root); myCast.push({ c, set }); })
        .catch((e) => console.warn("a goodbye guest failed to load", e));
    await Promise.all([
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
  update(_t, dt) { for (const { c, set } of cast) if (set === "studio" ? studioObjs[0]?.visible : sets?.[set as "home"].visible) c.update(dt); },
  spawn: SPAWN,
  bounds: { minX: IX0 + 0.4, maxX: IX1 - 0.4, minZ: COUNTER_Z, maxZ: IZ1 - 0.4 },
  objectives: [
    { id: "interview", text: "Your visa interview: window 2", target: "window" },
    { id: "fly", text: "Say your goodbyes" },
  ],
  interactables: [
    { id: "window", label: "Go to window 2 for your interview", position: [WINDOWS[1], Y, COUNTER_Z + 0.75], radius: 1.5 },
    { id: "t-spawn", label: "", position: [SPAWN.x, Y, SPAWN.z], radius: 2.5, auto: true, thought: "The consular section. Breathe. Honest, specific, calm." },
  ],
  onInteract(id, api) {
    if (id !== "window") return;
    if (busy) return true;
    busy = true;
    const mine = visit;
    void (async () => {
      await api.dialogue(HELLO);
      if (mine !== visit) return;
      if (!(await api.miniGame("quiz"))) { busy = false; api.thought(RETRY); return; } // left, or not yet: try again at the window
      if (mine !== visit) return;
      await api.dialogue(APPROVAL);
      await api.moment(APPROVED);
      if (mine !== visit) return;
      api.complete("interview");
      flowApi = api; lit = null;
      for (const s of GOODBYES) await api.sequence(s);
      if (mine !== visit) return;
      show(null); sets?.placePlane(null); flowApi = null;
      if (lit) { lit = null; api.restoreTime(); } // the player's own time of day (and its fog) again
      await api.moment(TAKEOFF_CARD);
      api.complete("fly");
    })();
    return true;
  },
  npcs: [
    { url: NPC("male-32"), position: [WINDOWS[1], Y, COUNTER_Z - 1.6], rotationY: Math.PI, motion: "idle" }, // your officer, behind the glass
    { url: NPC("female-31"), position: [WINDOWS[0], Y, COUNTER_Z - 1.6], rotationY: Math.PI, motion: "talk" }, // window 1's
    { url: NPC("male-05"), position: [WINDOWS[0], Y, COUNTER_Z + 0.7], rotationY: 0, motion: "talk" }, // being interviewed at window 1
    { url: NPC("female-08"), position: [IX0 + 1.95, Y, 2.7], rotationY: 0, motion: "idle", clip: CLIP("sitting-idle") },
    { url: NPC("male-15"), position: [IX0 + 3.65, Y, 4.0], rotationY: 0, motion: "idle", clip: CLIP("sitting-writing") },
    { url: NPC("female-09"), position: [EX + 5.5, Y, -0.3], rotationY: Math.PI / 2, motion: "idle" }, // in the queue lane
  ],
};
