import * as THREE from "three";
import { memories } from "../story/memories";
import { arcade, arcadeBox, pingTable, tableBox } from "../engine/arcade";
import { GAMES } from "../../portfolio/data";
import type { ChapterScene, SequenceSpec, Moment } from "./types";
import type { DialogueLine } from "../story/types";
import { buildStudio, yetiCoat, OFFICE, DOOR_BOX, BENCH_BOX, OFFICE_FURNITURE, DESK_X, ROW_A, ROW_B, SCREEN, SHAPES, SAT0, YETI_START, YETI_END, Y } from "./ch6-scene";
import { roomBoxes } from "../engine/kit";
import { AMB6, AMB_LAUNCH } from "./ambience";
import { loadNpc, type Character } from "../engine/characters";

const NPC = (name: string) => `journey/npcs/${name}.glb`;
const CLIP = (name: string) => `journey/clips/${name}.glb`;
const IX0 = OFFICE.x - OFFICE.w / 2, IX1 = OFFICE.x + OFFICE.w / 2, IZ0 = OFFICE.z - OFFICE.d / 2, IZ1 = OFFICE.z + OFFICE.d / 2;

/** The visitor: the plain Mesh2Motion base, scaled up and tinted snow-white (its one material is "Main"). */
export const YETI = { url: NPC("base"), scale: 1.35, tint: { Main: 0xf4f8ff } };
const YETI_LINES: DialogueLine[] = [
  { who: "Yeti", text: "Namaste! My village lost all its colours." },
  { who: "Yeti", text: "Can you find my three shapes? They're hiding in your office." },
  { who: "You", text: "A yeti. In the office. Sure, why not." },
];
const SHAPE_THOUGHTS: Record<string, string> = {
  circle: "A circle, like the sun over the hills.",
  triangle: "A triangle, like the mountains back home.",
  square: "A square, like a page waiting for colour.",
};
const NOT_YET_SHAPE = "Something's glowing over there. Odd. Later.";
const NOT_YET_SCREEN: DialogueLine[] = [{ who: "You", text: "Not yet. The yeti's shapes first." }];
const THANKS: DialogueLine[] = [{ who: "Yeti", text: "My village has colours again! Thank you, friend." }];
export const LAUNCH_MOMENT: Moment = { title: "KidSage Colorbook launches", sub: "Led development · DarkMatter Production · 2024", image: "img/kidsage-colorbook.jpg", kind: "launch" };
const AFTER = "Next stop… somewhere far from home.";
const SPAWN = new THREE.Vector3(0, Y, 0.8); // far enough from the south wall for the follow camera to sit at its normal distance

const smooth = (a: number, b: number, x: number) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// the yeti steps out of the LED wall: the camera looks on from the aisle while the screen flares and he walks through it
export const INTRO: SequenceSpec = {
  duration: 5,
  hidePlayer: true, // you'd be standing right in front of the screen
  points: [[2.4, 1.55, -0.4], [1.9, 1.6, -1.0], [1.4, 1.65, -1.4]],
  look: [[-0.9, 1.7, SCREEN.z], [-1.8, 1.6, -4.6], [-2.1, 1.5, -4.2]],
  onFrame(t01) {
    const k = smooth(0.25, 0.85, t01);
    studio?.setGlow(1 + 1.6 * Math.sin(Math.PI * Math.min(1, t01 / 0.6))); // the screen flares as he comes through
    if (!yeti) return;
    yeti.root.position.set(YETI_START[0], YETI_START[1], THREE.MathUtils.lerp(YETI_START[2], YETI_END[2], k));
    yeti.root.visible = true;
    const walking = t01 > 0.25 && t01 < 0.85;
    if (walking !== yetiWalking) { yetiWalking = walking; yeti.play(walking ? "walk" : "idle"); }
  },
};
/** The studio's saturation through the launch: grey, flooding to full colour over ~3 s of the 6, full at the end. */
export const sat = (t01: number) => (t01 >= 1 ? 1 : SAT0 + (1 - SAT0) * smooth(0.15, 0.65, t01));
export const LAUNCH: SequenceSpec = {
  duration: 6,
  ambience: AMB_LAUNCH,
  hidePlayer: true,
  points: [[0, 1.9, 2.6], [0, 1.85, 1.2], [0.3, 1.8, 0.2]],
  look: [[0, 1.6, SCREEN.z], [-0.4, 1.6, SCREEN.z], [-0.6, 1.6, SCREEN.z]],
  onFrame(t01) {
    studio?.setSaturation(sat(t01));
    studio?.setGlow(1 + 2.2 * Math.exp(-(((t01 - 0.35) / 0.12) ** 2))); // the bloom pulse as the colour hits
  },
};

let studio: ReturnType<typeof buildStudio> | null = null;
let yeti: Character | null = null, yetiWalking = false;
let met = false, found = new Set<string>(), introStarted = false, launching = false, visit = 0;

const CAB6: [number, number, number] = [2.2, 5.05, Math.PI]; // the arcade cabinet: by the south wall, facing the room

const MEM = memories(6, [
  { id: "doodle", at: [-1.8, Y, 4.9], name: "A Tashi doodle", thought: "The very first Tashi. He had three eyes at first." },
  { id: "crayon", at: [6.1, Y, -2.5], name: "A crayon", thought: "Colorbook's palette came from a real box of crayons. This one's from it." },
  { id: "note", at: [-6.5, Y, -1.2], name: "A sticky note", thought: "\"Ship it before Dashain.\" We did. Just." },
]); // the hidden memories (story/memories)

export const chapter6: ChapterScene = {
  id: 6,
  time: "golden",
  ambience: AMB6,
  sky: { golden: { hemi: 0.45, dens: 0.0016, exp: 0.62 } },
  colliders: [...roomBoxes(OFFICE), DOOR_BOX, ...OFFICE_FURNITURE, BENCH_BOX, arcadeBox(...CAB6)], // and the media bench under the screen
  async build(scene) {
    MEM.build(scene);
    const me = ++visit;
    met = false; found = new Set(); introStarted = false; launching = false; yeti = null; yetiWalking = false;
    studio = buildStudio(scene);
    { const g = GAMES.find((g) => g.n === "KidSage")!; arcade(scene, ...CAB6, g.n, g.c, Y); } // your own game, on a cabinet: play it
    studio.setSaturation(SAT0); // every visit starts grey
    await loadNpc(YETI.url, YETI.tint)
      .then((c) => {
        if (me !== visit) return; // left (or came back) while it loaded
        c.root.scale.setScalar(YETI.scale);
        c.root.position.set(...YETI_START); c.root.rotation.y = Math.PI; c.root.visible = false; // waiting inside the screen, facing the room
        yetiCoat(c.root); // shaggy fur, a big head, a friendly blue face
        c.setMotion(0.75);
        c.play("idle");
        scene.add(c.root); yeti = c;
      })
      .catch((e) => console.warn("the yeti failed to load", e));
  },
  update(t, dt, player) { MEM.update(t); studio?.update(t, player); yeti?.update(dt); },
  spawn: SPAWN,
  bounds: { minX: IX0 + 0.4, maxX: IX1 - 0.4, minZ: IZ0 + 0.4, maxZ: IZ1 - 0.4 },
  objectives: [
    { id: "yeti", text: "Meet the visitor from the screen", target: "yeti-intro" },
    { id: "shape-circle", text: "Find the shapes", group: "shapes", icon: ["○", "●"], target: "circle" },
    { id: "shape-triangle", text: "Find the shapes", group: "shapes", icon: ["△", "▲"], target: "triangle" },
    { id: "shape-square", text: "Find the shapes", group: "shapes", icon: ["□", "■"], target: "square" },
    { id: "launch", text: "Launch KidSage Colorbook", target: "screen" },
  ],
  interactables: [
    ...MEM.interactables,
    { id: "play-kidsage", label: "Play KidSage (one of yours)", position: [CAB6[0], Y, CAB6[1] - 0.95], radius: 1.2 },
    { id: "yeti-intro", label: "", position: [0, Y, -2.6], radius: 2.0, auto: true }, // on first approach to the screen
    { id: "circle", label: "Pick up the glowing circle", position: [DESK_X[0], Y, ROW_A - 1.25], radius: 1.4, completes: "shape-circle" },
    { id: "triangle", label: "Take the glowing triangle", position: [IX0 + 1.3, Y, -3.4], radius: 1.5, completes: "shape-triangle" },
    { id: "square", label: "Pick up the glowing square", position: [IX1 - 2.7, Y, IZ0 + 1.2], radius: 1.5, completes: "shape-square" },
    { id: "screen", label: "Launch KidSage Colorbook", position: [0, Y, IZ0 + 2.0], radius: 1.6, completes: "launch" },
    { id: "t-spawn", label: "", position: [SPAWN.x, Y, SPAWN.z], radius: 2.5, auto: true, thought: "Baneshwor. New studio, bigger dreams." },
  ],
  onInteract(id, api) {
    if (MEM.handle(id, api)) return true;
    if (id === "play-kidsage") { void api.miniGame("shapes"); return true; } // until you quit
    const me = visit;
    if (id === "yeti-intro") {
      if (introStarted) return true;
      introStarted = true;
      void (async () => {
        await api.sequence(INTRO);
        if (me !== visit) return;
        yeti?.play("talk");
        await api.dialogue(YETI_LINES);
        if (me !== visit) return;
        yeti?.play("idle");
        met = true; api.complete("yeti");
      })();
      return true;
    }
    const k = SHAPES.findIndex((s) => s.kind === id);
    if (k >= 0) { // each shape says its own line (the brief's lines name their shapes), then it's gone and counted
      if (!met) { api.thought(NOT_YET_SHAPE); return true; }
      if (found.has(id)) return true;
      found.add(id); studio?.collect(k);
      api.thought(SHAPE_THOUGHTS[id]); api.complete(`shape-${id}`);
      return true;
    }
    if (id !== "screen") return;
    if (launching) return true;
    if (!met || found.size < 3) { void api.dialogue(NOT_YET_SCREEN); return true; }
    launching = true;
    void (async () => {
      await api.sequence(LAUNCH);
      if (me !== visit) return;
      studio?.setSaturation(1); studio?.setGlow(1); // and it stays in colour
      yeti?.play("talk");
      await api.dialogue(THANKS);
      if (me !== visit) return;
      yeti?.play("idle");
      await api.moment(LAUNCH_MOMENT);
      if (me !== visit) return;
      api.thought(AFTER);
      await wait(3500); // let the thought be read before the chapter-complete card
      if (me !== visit) return;
      api.complete("launch");
    })();
    return true;
  },
  npcs: [
    { url: NPC("male-06"), position: [DESK_X[1], Y, ROW_A + 0.75], rotationY: 0, motion: "idle", clip: CLIP("sitting-writing") },
    { url: NPC("female-08"), position: [DESK_X[2], Y, ROW_A + 0.75], rotationY: 0, motion: "idle", clip: CLIP("sitting-idle") },
    { url: NPC("male-10"), position: [DESK_X[3], Y, ROW_B + 0.75], rotationY: 0, motion: "idle", clip: CLIP("sitting-writing") },
    { url: NPC("female-31"), position: [4.6, Y, -2.0], rotationY: Math.atan2(1, -0.3), motion: "idle" }, // the studio head, by the screen, facing the aisle
  ],
};
