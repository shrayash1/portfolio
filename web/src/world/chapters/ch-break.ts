import * as THREE from "three";
import { memories } from "../story/memories";
import { loadAlbum, addPhoto } from "../story/album";
import type { ChapterScene, SequenceSpec, Moment } from "./types";
import type { DialogueLine } from "../story/types";
import { buildBreak, groundY, constrain, terrain, ROOM, ROOM_DOOR, ROOM_FURNITURE, TRAIL_FURNITURE, SEAT_BOXES, STUDY_PROPS, TRAIL_START, CHECKPOINTS, CAMP, CAIRN, SIGN, campY, Y_ROOM, TRAIL, TEAHOUSE } from "./ch-break-scene";
import { roomBoxes } from "../engine/kit";
import { AMB5, AMB_SUNRISE } from "./ambience";

const NPC = (name: string) => `journey/npcs/${name}.glb`;
const CLIP = (name: string) => `journey/clips/${name}.glb`;

export const CONFIDENCE = "Confidence";
const CHECK_LINES = [ // spoken by the count reached, whichever checkpoint it is
  "I don't know if I can do this.",
  "One more step. Then one more.",
  "My legs hurt. My head feels clearer than it has in years.",
  "The bridge shakes. I don't.",
  "Base camp. I can do hard things. IELTS, a new country… bring it on.",
];
// the opening: getting ready for the USA, at the desk (a cutscene; nothing to play here)
const [B, S, P, F, M] = [STUDY_PROPS.books, STUDY_PROPS.sheet, STUDY_PROPS.passport, STUDY_PROPS.folder, STUDY_PROPS.map];
const over = ([x, , z]: [number, number, number], dx = -0.15): [number, number, number] => [x + dx, 1.3, z + 0.5]; // above and in front of a prop
export const GETTING_READY: SequenceSpec = {
  duration: 11,
  hidePlayer: true,
  points: [over(B), over(S), over(P), over(F), [M[0] + 1.1, 1.6, M[2] + 1.6], [M[0] + 1.0, 1.62, M[2] + 1.75]],
  look: [B, S, P, F, M, M],
  lines: [
    { at: 0.6, who: "You", text: "Six months. One test, one big decision." },
    { at: 6.0, who: "You", text: "Getting ready for the USA… but first, one long walk." },
  ],
};
const BREAK_CARD: Moment = { title: "Six months off. One big walk.", sub: "Api Base Camp · Darchula, far-west Nepal" };
export const CAMP_MOMENT: Moment = {
  title: "Api Base Camp", sub: "Six months · IELTS · one long walk · Darchula",
  photos: [{ src: "img/journey/api-trail.jpg", caption: "On the trail" }, { src: "img/journey/api-himal.jpg", caption: "Api Himal" }, { src: "img/journey/api-team.jpg", caption: "The team · Api Himal" }],
};
const NOT_YET: DialogueLine[] = [{ who: "You", text: "Not yet. I want to earn this view." }];
const NOT_HOME: DialogueLine[] = [{ who: "You", text: "Not before the sunrise. I came all this way." }];
const SPAWN = new THREE.Vector3(ROOM.x + 0.8, Y_ROOM, ROOM.z + 0.8);

// the sunrise: from beside the cairn, the camera lifts its gaze from the moraine up the face of Api to the summits
export const SUNRISE: SequenceSpec = {
  duration: 8,
  hidePlayer: true,
  ambience: AMB_SUNRISE,
  points: [[3.5, campY + 1.7, CAMP.z - 2], [2.0, campY + 2.4, CAMP.z - 7], [0.6, campY + 3.2, CAMP.z - 11]],
  look: [[0, campY + 30, -480], [0, campY + 120, -640], [0, campY + 190, -720]],
};

let world: ReturnType<typeof buildBreak> | null = null;
// the fog thickens as you climb: thin at the trailhead, hazier by the bridge and the snowline, the preset's own (approved)
// density at camp. It scales whatever fog the current time of day set (a new FogExp2 from setTime is the new maximum).
let fogScene: THREE.Scene | null = null, fogRef: THREE.FogExp2 | null = null, fogMax = 0, fogK = -1, litY = 0;
const FOG_LOW = 0.32;
// the light changes as you climb: green and soft in the forest, cooler at the bridge, crisp with deep shadows on the snow (how much sky light fills the shade, its colour, the haze's tint)
const ZONES: { y: number; fill: number; sky: number; ground: number; air: number }[] = [
  { y: 6, fill: 6.4, sky: 0xe2efd2, ground: 0x5c6a3e, air: 0xe4f2de }, { y: 19, fill: 3.6, sky: 0xcfdff0, ground: 0x6a665c, air: 0xf0f6fa }, { y: 40, fill: 0.7, sky: 0xb4cdf0, ground: 0x8a9ab0, air: 0xffffff },
];
let hemi: THREE.HemisphereLight | null = null, hemiBase = 0; const airBase = new THREE.Color(), _c = new THREE.Color();
function light(y: number, fog: THREE.FogExp2) {
  let i = 0; while (i < ZONES.length - 2 && y > ZONES[i + 1].y) i++;
  const a = ZONES[i], b = ZONES[i + 1], k = THREE.MathUtils.smoothstep(y, a.y, b.y);
  if (hemi) { hemi.intensity = hemiBase * (a.fill + (b.fill - a.fill) * k); hemi.color.setHex(a.sky).lerp(_c.setHex(b.sky), k); hemi.groundColor.setHex(a.ground).lerp(_c.setHex(b.ground), k); }
  fog.color.copy(airBase).multiply(_c.setHex(a.air).lerp(new THREE.Color(b.air), k));
}
const fogTarget = (y: number) => FOG_LOW + (1 - FOG_LOW) * THREE.MathUtils.smoothstep(y, 0, campY - 2);
let reached = new Set<string>(), introStarted = false, rising = false, campDone = false, visit = 0;

// viewpoints: E frames the view (the camera goes there), E again takes the photo; it lands as a polaroid in your album
// (story/album), which you can look through at the teahouse yard or at base camp
const view = (z: number, side: number, look: (x: number, y: number, z: number) => [number, number, number]) => {
  const p = TRAIL.reduce((a, b) => (Math.abs(b.z - z) < Math.abs(a.z - z) ? b : a)), x = p.x + side * 0.6, y = groundY(x, p.z) + 1.65;
  const lk = new THREE.Vector3(...look(x, y, p.z)), ahead = lk.clone().sub(new THREE.Vector3(x, y, p.z)).setY(0).normalize().multiplyScalar(0.9); // the lens a step ahead of you: your head stays out of the shot
  return { at: [x, groundY(x, p.z), p.z] as [number, number, number], pos: new THREE.Vector3(x, y + 0.15, p.z).add(ahead), look: lk };
};
export const PHOTO_SPOTS = [
  { id: "hamlet", caption: "The teahouse hamlet", ...view(-12, 0, () => [TEAHOUSE.x, groundY(TEAHOUSE.x, TEAHOUSE.z) + 3, TEAHOUSE.z]) },
  { id: "river", caption: "Over the river", ...view(-95, 0, (x, y) => [x + 3, y - 5, -120]) },
  { id: "api", caption: "Api from base camp", ...view(-216, 0, (x, y) => [x, y + 40, -620]) },
];
let framing: (typeof PHOTO_SPOTS)[number] | null = null; // the viewpoint whose view the camera holds now
const ALBUM_AT: [number, number][] = [[-1.2, 9.6], [3.2, -216]]; // the teahouse yard; base camp

const MEM = memories(5, (() => { // a step off the trail, on the ground there
  const off = (z: number, side: number): [number, number, number] => { const p = TRAIL.reduce((a, b) => (Math.abs(b.z - z) < Math.abs(a.z - z) ? b : a)); const x = p.x + side * 1.6; return [x, groundY(x, p.z), p.z]; };
  return [
    { id: "flag", at: off(-30, 1), name: "A prayer-flag scrap", thought: "Someone tied this for luck. I could use some." },
    { id: "bell", at: off(-80, -1), name: "A yak bell", thought: "You hear them long before you see them." },
    { id: "pole", at: off(-160, 1), name: "A trekking-pole tip", thought: "Someone's pole gave up here. Mine nearly did too." },
    { id: "postcard", at: off(-214, -1), name: "A postcard of Api", thought: "Api Himal on a postcard. And there's the real thing, right there." },
  ];
})()); // the hidden memories (story/memories)

const setLabel = (id: string, label: string) => { const it = chapterBreak.interactables.find((i) => i.id === id); if (it) it.label = label; };

export const chapterBreak: ChapterScene = {
  id: 5,
  staminaDrain: 1.6, // base camp's thin air: a sprint is over in under 4 s
  time: "morning",
  ambience: AMB5,
  // a clear, crisp mountain morning (the valley is long: thin haze, so Api reads), and a sunrise from the east for the camp
  sky: {
    // amb: the sky's own light on the snow was what washed base camp out (snow over 1 / exp blooms over everything); hemi then lights each zone
    morning: { az: 122, elev: 38, si: 4.4, hemi: 0.5, fog: 0x9fb6d0, dens: 0.0009, exp: 0.58, clouds: 0.45, amb: 0.35, dome: 0.62 },
    golden: { az: 95, elev: 5, sun: 0xffb07a, si: 4.2, hemi: 0.42, fog: 0xd9a98c, dens: 0.0009, exp: 0.66, amb: 0.5 },
    dusk: { fog: 0x4a4466, dens: 0.0009, exp: 1.0 }, // never the shared dusk fog (≈3.7× this): no whiteout at Api; altitude still scales it
  },
  colliders: [...roomBoxes(ROOM), ROOM_DOOR, ...ROOM_FURNITURE, ...TRAIL_FURNITURE, ...SEAT_BOXES],
  async build(scene) {
    MEM.build(scene); framing = null;
    visit++;
    reached = new Set(); introStarted = false; rising = false; campDone = false;
    world = buildBreak(scene);
    fogScene = scene; fogRef = null; fogK = -1;
  },
  shot: () => (framing ? { pos: framing.pos.clone(), look: framing.look.clone() } : null), // a viewpoint framed: the camera holds its view
  update(t, dt, player) { MEM.update(t);
    if (framing && player && Math.hypot(player.x - framing.at[0], player.z - framing.at[2]) > 2.2) { setLabel(`photo-${framing.id}`, "Viewpoint: frame a photo"); framing = null; } // walked away: cancelled
    world?.update(t); if (player) world?.cull?.(player.x, player.z);
    const fog = fogScene?.fog as THREE.FogExp2 | null | undefined;
    if (!fog || !("density" in fog) || !player) return;
    if (fog !== fogRef) { fogRef = fog; fogMax = fog.density; airBase.copy(fog.color); fogScene!.traverse((o) => { if ((o as THREE.HemisphereLight).isHemisphereLight) hemi = o as THREE.HemisphereLight; }); hemiBase = hemi?.intensity ?? 0; } // a new time of day: its density is the new maximum
    const target = player.x < -300 ? 1 : fogTarget(player.y);
    const first = fogK < 0; fogK = first ? target : fogK + (target - fogK) * (1 - Math.exp(-dt * 0.8)); // eased: no pops, even after a cut
    fog.density = fogMax * fogK; litY = first ? player.y : litY + (player.y - litY) * (1 - Math.exp(-dt * 0.8)); if (player.x > -300) light(litY, fog);
  },
  bag: (x) => x > -300, // on the trek, not in your room
  spawn: SPAWN,
  bounds: { minX: ROOM.x - ROOM.w / 2 + 0.4, maxX: 820, minZ: -1050, maxZ: 70 },
  groundY,
  constrain,
  objectives: [
    { id: "camp", text: "Climb to Api Base Camp", target: "sunrise" },
    { id: "home", text: "Head back to Kathmandu", target: "home" },
  ],
  interactables: [
    ...PHOTO_SPOTS.map((s) => ({ id: `photo-${s.id}`, label: "Viewpoint: frame a photo", position: s.at, radius: 1.6 })),
    ...ALBUM_AT.map(([x, z], k) => ({ id: `album-${k}`, label: "Look through your photo album", position: [x, groundY(x, z), z] as [number, number, number], radius: 1.3 })),
    ...MEM.interactables,
    { id: "intro", label: "", position: [SPAWN.x, Y_ROOM, SPAWN.z], radius: 3, auto: true }, // you start inside it: the opening cutscene plays at once
    {
      id: "didi", label: "Talk to the teahouse didi", position: [-4.0, 0, 4.2], radius: 1.8,
      dialogue: [{ who: "Didi", text: "Going up to Api? Drink your tea first, bhai." }, { who: "You", text: "Yes, didi. Slowly, slowly." }],
    },
    ...CHECKPOINTS.map(([x, z], k) => ({ id: `cp${k + 1}`, label: "", position: [x, groundY(x, z), z] as [number, number, number], radius: k === 3 ? 2.0 : 2.6, auto: true })),
    { id: "sunrise", label: "Watch the sunrise over Api", position: [CAIRN[0] + 2.2, campY, CAIRN[1] + 1.5], radius: 2.2, completes: "camp" },
    { id: "home", label: "Head back to Kathmandu", position: [SIGN[0] - 1.2, campY, SIGN[1] - 1.0], radius: 1.8, completes: "home" },
  ],
  markerTarget(id) { // on the climb, point at the next checkpoint not yet reached; then the camp's own spot
    if (id !== "camp") return undefined;
    const k = CHECKPOINTS.findIndex((_, i) => !reached.has(`cp${i + 1}`));
    if (k < 0) return undefined;
    const [x, z] = CHECKPOINTS[k];
    return [x, groundY(x, z), z];
  },
  onInteract(id, api) {
    if (MEM.handle(id, api)) return true;
    if (id.startsWith("photo-")) {
      const s = PHOTO_SPOTS.find((x) => `photo-${x.id}` === id)!;
      if (framing !== s) { framing = s; setLabel(id, "Take the photo"); api.toast("Photo mode · E to take it · walk away to cancel"); return true; }
      const src = api.snapshot?.() ?? null; framing = null; setLabel(id, "Viewpoint: frame a photo");
      if (!src) { api.toast("The camera didn't take it. Try again?"); return true; }
      api.sfx("shift", 0.6); const album = addPhoto(5, { spot: s.id, src, caption: s.caption });
      void api.moment({ title: s.caption, sub: `Saved to your album · ${album.length}/${PHOTO_SPOTS.length}`, tag: "Photo", photos: [{ src, caption: s.caption }] });
      return true;
    }
    if (id.startsWith("album-")) {
      const album = loadAlbum(5);
      if (!album.length) { api.thought("No photos yet. There are viewpoints along the trail."); return true; }
      void api.moment({ title: "Your album", sub: `${album.length}/${PHOTO_SPOTS.length} viewpoints`, tag: "Photos", photos: album.slice(-3).map((p) => ({ src: p.src, caption: p.caption })) });
      return true;
    }
    const me = visit;
    if (id === "intro") { // the getting-ready cutscene, then the cut to the trailhead under the card
      if (introStarted) return true;
      introStarted = true;
      void (async () => {
        await api.sequence(GETTING_READY);
        if (me !== visit) return;
        api.placePlayer(TRAIL_START[0], TRAIL_START[1], 0); // facing up the valley
        api.setMeter({ label: CONFIDENCE, value: 0 });
        await api.moment(BREAK_CARD);
      })();
      return true;
    }
    if (/^cp[1-5]$/.test(id)) { // a checkpoint: once each; the thought and the meter follow how many you've reached
      if (reached.has(id)) return true;
      reached.add(id);
      const n = reached.size;
      api.thought(CHECK_LINES[n - 1]);
      api.setMeter({ label: CONFIDENCE, value: n * 20 });
      return true;
    }
    if (id === "sunrise") {
      if (rising || campDone) return true;
      if (reached.size < 5) { void api.dialogue(NOT_YET); return true; }
      rising = true;
      void (async () => {
        api.setTime("golden"); // dawn over the massif
        await api.sequence(SUNRISE);
        if (me !== visit) return;
        await api.moment(CAMP_MOMENT);
        if (me !== visit) return;
        campDone = true; api.complete("camp"); // then roam as long as you like
      })();
      return true;
    }
    if (id === "home") {
      if (!campDone) { void api.dialogue(NOT_HOME); return true; }
      api.complete("home");
      return true;
    }
  },
  npcs: [
    { url: NPC("female-31"), position: [-4.0, 0, 4.2], rotationY: -Math.PI / 2, motion: "talk" }, // the teahouse didi
    { url: NPC("male-32"), position: [3.4, 0, 1.0], rotationY: Math.PI / 2, motion: "idle" }, // a porter resting by the mani wall
    { url: NPC("female-09"), position: [1.7, terrain(1.7, -129), -129], rotationY: Math.PI * 0.85, motion: "idle", clip: CLIP("sitting-idle") }, // a trekker resting past the bridge
    { url: NPC("male-10"), position: [1.6, campY, CAMP.z + 3.8], rotationY: 0, motion: "idle", clip: CLIP("sitting-idle") }, // at camp, facing Api
  ],
};
