import * as THREE from "three";
import { memories } from "../story/memories";
import { arcade, arcadeBox, pingTable, tableBox } from "../engine/arcade";
import { GAMES } from "../../portfolio/data";
import { natureNow, placeNature } from "../engine/kit-nature";
import { kitPotsOn, kitPotsTake } from "../engine/kit";
import { kitTreesOn, kitTreesFlush } from "../engine/nature";
import type { ChapterScene, SequenceSpec, Moment } from "./types";
import { AMB4 } from "./ambience";
import type { DialogueLine } from "../story/types";
import { loadVillage } from "../engine/kit-village";
import { buildRoom, OFFICE, DOOR_BOX, OFFICE_FURNITURE, INTERN_X, INTERN_Z, FRAME_X, WALL_Z, MATES, Y } from "./ch4-scene";
import { roomBoxes } from "../engine/kit";

const NPC = (name: string) => `journey/npcs/${name}.glb`;
const CLIP = (name: string) => `journey/clips/${name}.glb`;
const IX0 = OFFICE.x - OFFICE.w / 2, IX1 = OFFICE.x + OFFICE.w / 2, IZ0 = OFFICE.z - OFFICE.d / 2, IZ1 = OFFICE.z + OFFICE.d / 2;

const INTERNS: Record<string, number> = { intern1: 0, intern2: 1, intern3: 2 }; // interactable (and objective) -> intern index
const NOT_YET: DialogueLine[] = [{ who: "You", text: "Seven empty frames. First, get everyone unstuck." }];
const THOUGHT = "Leading isn't knowing everything. It's helping everyone get unstuck.";
export const WALL_MOMENT: Moment = { title: "Seven games, one team", sub: "Arithmetica · Wack-a-Rat · Spell-Splatter · Frog Jump · Vidhya's Adventure · Rhythm Game · Multi-Brawl", kind: "wall" };
const SPAWN = new THREE.Vector3(2.4, Y, -1.7); // in from the door, looking down the room: windows on the right, the brick poster wall on the left

// the pan: along the poster wall at eye height, then back and up for the whole wall, filled
const ALONG = [6.3, 4.5, 2.7, 0.9, -0.9, -2.7, -4.5, -6.3]; // left to right as you face the wall (+z): from +x to -x
export const PAN: SequenceSpec = {
  duration: 9,
  points: [...ALONG.map((x) => [x, 1.65, 1.3] as [number, number, number]), [-3.2, 1.8, -0.6], [-0.4, 1.9, -2.3], [0, 1.9, -2.6]],
  look: [...ALONG.map((x) => [x - 0.3, 1.72, WALL_Z] as [number, number, number]), [-1.5, 1.75, WALL_Z], [-0.5, 1.75, WALL_Z], [-0.4, 1.75, WALL_Z]],
  hidePlayer: true, // the avatar would stand between the camera and the posters
  onFrame(t01) { room?.setPosters(revealed(t01)); }, // a skip lands on t01 = 1: every frame filled
};
// when each frame fills: as the camera comes up to it (sampled once from the rail)
const FILL_T = (() => {
  const curve = new THREE.CatmullRomCurve3(PAN.points.map((p) => new THREE.Vector3(...p)));
  return FRAME_X.map((fx) => { for (let i = 0; i <= 400; i++) if (curve.getPoint(i / 400).x <= fx + 0.4) return i / 400; return 1; });
})();
/** How many frames are filled at this point of the pan (0..7, in order; all 7 at the end). */
export const revealed = (t01: number) => (t01 >= 1 ? FILL_T.length : FILL_T.filter((t) => t <= t01).length);
// the still on the full wall while the thought is read: the player never gets control before the card
const last = <T,>(a: T[]) => a[a.length - 1];
// wide screens (~16:9 and wider): from the back of the room the whole wall fits; the gaze drifts gently across it. Anything
// narrower (16:10, 4:3, square, portrait phones) can't fit 14 m of wall, so the gaze travels along it and every poster passes.
const AT = last(PAN.points), WIDE: SequenceSpec = { duration: 3.5, hidePlayer: true, points: [AT, AT], look: [[-0.4, 1.75, WALL_Z], [0.4, 1.75, WALL_Z]] };
const NARROW: SequenceSpec = { duration: 5, hidePlayer: true, points: [AT, AT], look: [[FRAME_X[0], 1.72, WALL_Z], [FRAME_X[6], 1.72, WALL_Z]] };
export const holdFor = (aspect: number) => (aspect >= 1.7 || !Number.isFinite(aspect) ? WIDE : NARROW); // the held shot only fits ~16:9 and wider
export const HOLD = WIDE;

let room: ReturnType<typeof buildRoom> | null = null;
let helped = new Set<string>(), asking = new Set<string>(), panning = false, visit = 0; // visit: which build() is current

const CAB4: [number, number, number] = [2.0, -4.55, 0], TT: [number, number] = [4.3, -3.0]; // the cabinet by the north wall; the table-tennis table

const MEM = memories(4, [
  { id: "sticker", at: [-5.6, Y, 3.0], name: "A frog sticker", thought: "After Frog Jump shipped, the interns stuck frogs on everything." },
  { id: "spelling", at: [0, Y, -0.9], name: "A spelling list", thought: "B-A-L-L-O-O-N. We tested Spell-Splatter until we dreamed in letters." },
  { id: "mug", at: [5.4, Y, 4.4], name: "A team mug", thought: "\"World's okayest team lead.\" They meant it kindly. I think." },
]); // the hidden memories (story/memories)

export const chapter4: ChapterScene = {
  id: 4,
  time: "morning",
  ambience: AMB4,
  // a clear, contrasty morning like Ch.2's (and a golden hour like Ch.3's, for the pause-menu time setting)
  sky: { morning: { hemi: 0.5, si: 4.6, fog: 0xc6d2dc, dens: 0.0012, exp: 0.58 }, golden: { hemi: 0.45, dens: 0.0016, exp: 0.62 } },
  colliders: [...roomBoxes(OFFICE), DOOR_BOX, ...OFFICE_FURNITURE, arcadeBox(...CAB4), tableBox(...TT)],
  async build(scene) {
    MEM.build(scene);
    visit++;
    helped = new Set(); asking = new Set(); panning = false;
    const ns = natureNow(); if (ns) kitPotsOn(); kitTreesOn(ns); const village = await loadVillage(); room = buildRoom(scene, village); kitTreesFlush(scene); if (ns) placeNature(scene, ns, kitPotsTake().map((p) => ({ ...p, c: 0x5d7a45 })), false, true); // the CC0 nature kit's trees and potted bushes, if in
    { const g = GAMES.find((g) => g.n === "Frog Jump")!; arcade(scene, ...CAB4, g.n, g.c, Y); } pingTable(scene, ...TT, Y); // a cabinet with one of yours; the table-tennis table
  },
  update(t) { MEM.update(t); room?.update(t); },
  spawn: SPAWN, spawnYaw: Math.PI / 2,
  bounds: { minX: IX0 + 0.4, maxX: IX1 - 0.4, minZ: IZ0 + 0.85, maxZ: IZ1 - 0.4 }, // minZ: the camera never slips past the window glass (M3)
  objectives: [
    { id: "intern1", text: "Help the interns", group: "interns", target: "intern1" },
    { id: "intern2", text: "Help the interns", group: "interns", target: "intern2" },
    { id: "intern3", text: "Help the interns", group: "interns", target: "intern3" },
    { id: "wall", text: "See what the team shipped", target: "wall" },
  ],
  interactables: [
    ...MEM.interactables,
    { id: "play-frog", label: "Play Frog Jump (one of yours)", position: [CAB4[0], Y, CAB4[1] + 0.95], radius: 1.2 },
    { id: "pingpong", label: "Table tennis vs a coworker", position: [TT[0], Y, TT[1] + 1.15], radius: 1.4 },
    {
      id: "intern1", label: "Help the intern with the frog", position: [INTERN_X[0], Y, INTERN_Z + 1.1], radius: 1.4, completes: "intern1",
      dialogue: [{ who: "Intern", text: "My frog keeps falling through the floor!" }, { who: "You", text: "Check the collider, and the physics layer. Gravity's not the bug." }],
    },
    {
      id: "intern2", label: "Help the intern with the spelling game", position: [INTERN_X[1], Y, INTERN_Z + 1.1], radius: 1.4, completes: "intern2",
      dialogue: [{ who: "Intern", text: "The spelling words come out in the same order every time." }, { who: "You", text: "Shuffle once at the start. Fisher–Yates. You'll love it." }],
    },
    {
      id: "intern3", label: "Help the intern with the phone build", position: [INTERN_X[2], Y, INTERN_Z + 1.1], radius: 1.4, completes: "intern3",
      dialogue: [{ who: "Intern", text: "It runs fine on my PC but lags on the phone." }, { who: "You", text: "Profile it first. Then batch those draw calls." }],
    },
    { id: "wall", label: "Look at the poster wall", position: [0, Y, IZ1 - 1.4], radius: 1.8, completes: "wall" },
    { id: "t-spawn", label: "", position: [SPAWN.x, Y, SPAWN.z], radius: 3, auto: true, thought: "Gairidhara. My first time leading a team. No pressure." },
  ],
  onInteract(id, api) {
    if (MEM.handle(id, api)) return true;
    if (id === "play-frog") { void api.miniGame("frog"); return true; } // until you quit
    if (id === "pingpong") { void api.miniGame("pingpong"); return true; }
    const me = visit;
    if (id in INTERNS) { // the intern's question and your answer; then their ? goes and the counter ticks
      if (asking.has(id) || helped.has(id)) return true; // each intern once (a stale prompt can't reopen it)
      asking.add(id);
      void api.dialogue(chapter4.interactables.find((i) => i.id === id)!.dialogue!).then(() => {
        if (me !== visit) return; // a dialogue from an earlier visit
        helped.add(id); room?.helped(INTERNS[id]); api.complete(id);
      });
      return true;
    }
    if (id !== "wall") return;
    if (panning) return true;
    if (helped.size < 3) { void api.dialogue(NOT_YET); return true; }
    panning = true;
    void (async () => {
      await api.sequence(PAN);
      if (me !== visit) return;
      room?.setPosters(7); // and they stay
      api.thought(THOUGHT);
      await api.sequence(holdFor(typeof innerWidth === "number" ? innerWidth / innerHeight : NaN));
      if (me !== visit) return;
      await api.moment(WALL_MOMENT);
      if (me !== visit) return;
      api.complete("wall");
    })();
    return true;
  },
  npcs: [
    { url: NPC("male-05"), position: [INTERN_X[0], Y, INTERN_Z], rotationY: 0, motion: "idle", clip: CLIP("sitting-writing") },
    { url: NPC("female-09"), position: [INTERN_X[1], Y, INTERN_Z], rotationY: 0, motion: "idle", clip: CLIP("sitting-idle") },
    { url: NPC("male-15"), position: [INTERN_X[2], Y, INTERN_Z], rotationY: 0, motion: "idle", clip: CLIP("sitting-writing") },
    { url: NPC("female-08"), position: [MATES.beanbag[0], Y, MATES.beanbag[1]], rotationY: -Math.PI / 2, motion: "idle", clip: CLIP("sitting-idle") }, // on a bean bag
    { url: NPC("male-06"), position: [MATES.kettle[0], Y, MATES.kettle[1]], rotationY: Math.PI / 2, motion: "talk" }, // by the kettle
  ],
};
