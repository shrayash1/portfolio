import * as THREE from "three";
import { memories } from "../story/memories";
import { arcade, arcadeBox, pingTable, tableBox } from "../engine/arcade";
import { GAMES } from "../../portfolio/data";
import { natureNow, placeNature } from "../engine/kit-nature";
import { kitTreesOn, kitTreesFlush } from "../engine/nature";
import type { ChapterScene, SequenceSpec, Moment } from "./types";
import type { DialogueLine } from "../story/types";
import { buildStudio, OFFICE, DOOR_BOX, OFFICE_FURNITURE, DESK_X, ROW_A, ROW_B, HERO_X, BOARD_X, TABLE, DOOR_Z, BILLBOARD, BILLBOARD_IMG, KERB_E, FRONT_E, Y } from "./ch3-scene";
import { roomBoxes, kitPotsOn, kitPotsTake } from "../engine/kit";
import { AMB3, AMB_DUSK } from "./ambience";
import { loadNpc, type Character } from "../engine/characters";

const NPC = (name: string) => `journey/npcs/${name}.glb`;
const CLIP = (name: string) => `journey/clips/${name}.glb`;
const IX0 = OFFICE.x - OFFICE.w / 2, IX1 = OFFICE.x + OFFICE.w / 2, IZ0 = OFFICE.z - OFFICE.d / 2;

const STATIONS: Record<string, string> = { whiteboard: "design", unity: "build", phones: "test", rack: "deploy" }; // interactable -> objective
const NOT_YET: DialogueLine[] = [{ who: "You", text: "Not yet, there's a game to ship first." }];
const THOUGHT = "Super World Saga. My game, lit up over Maitidevi.";
export const SHIPPED: Moment = { title: "Shipped", sub: "Super World Saga · 2 Player Football · Nimble Noggins · Ludo Super", image: BILLBOARD_IMG, kind: "billboard" };

const SPAWN = new THREE.Vector3(-2.2, Y, 2.8); // by the windows, the desks ahead on the left and the whiteboard at the far end
const LEAD: [number, number] = [-3.2, -4.6];
const DUR = 8, WALK = 1.15; // the rise (s); the passers-by's pace (m/s)
const WALKERS = [{ url: NPC("male-15"), x: KERB_E + 1.0, z: -12, dir: 1 }, { url: NPC("female-31"), x: FRONT_E - 1.0, z: 6, dir: -1 }]; // on the pavement across the road, passing under the billboard

let studio: ReturnType<typeof buildStudio> | null = null;
let walkers: THREE.Object3D[] = [], chars: Character[] = [];
let done = new Set<string>(), shipping = false, thought: (() => void) | null = null, visit = 0; // visit: which build() is current

// the door: step out at eye height, rise up the front of the block as dusk falls, and settle on the lit billboard
const B = BILLBOARD;
export const OUTSIDE: SequenceSpec = {
  duration: DUR,
  ambience: AMB_DUSK,
  points: [[IX1 + 0.7, 1.65, DOOR_Z], [IX1 + 1.0, 2.4, DOOR_Z - 0.1], [IX1 + 1.3, 4.6, DOOR_Z - 0.25], [IX1 + 1.6, 7.6, DOOR_Z - 0.4], [IX1 + 1.9, 9.9, DOOR_Z - 0.4], [IX1 + 2.0, 10.4, DOOR_Z - 0.35]],
  look: [[KERB_E, 1.7, DOOR_Z], [KERB_E + 1, 4, DOOR_Z], [B.x, 9.5, B.z], [B.x, 14.5, B.z], [B.x, B.y - 0.2, B.z], [B.x, B.y, B.z]],
  onFrame(t01) {
    if (t01 >= 0.45 && t01 < 1) thought?.(); // over the billboard, while the camera settles
    walkers.forEach((g, k) => { g.visible = t01 < 1; g.position.z = WALKERS[k].z + WALKERS[k].dir * t01 * DUR * WALK; }); // drawn only during the rise
  },
};

// after a skipped rise: a still on the lit billboard while the thought is read, so control never comes back before Shipped
const last = <T,>(a: T[]) => a[a.length - 1];
export const HOLD: SequenceSpec = { duration: 3, ambience: AMB_DUSK, points: [last(OUTSIDE.points), last(OUTSIDE.points)], look: [last(OUTSIDE.look), last(OUTSIDE.look)] };

const CAB3: [number, number, number] = [-10.55, -2.4, Math.PI / 2]; // the arcade cabinet: on the clear west wall between the lamp and the plant, facing the room (+x)

const MEM = memories(3, [
  { id: "sketch", at: [-8.4, Y, -6.4], name: "A level sketch", thought: "The first level I drew for a real game. Far too many coins." },
  { id: "payslip", at: [-1.6, Y, 5.4], name: "My first payslip", thought: "Spent half of it on momo for the whole team." },
  { id: "phone", at: [-9.6, Y, -4.3], name: "The cracked test phone", thought: "Every build ran on this one first. If it worked here, it worked anywhere." },
]); // the hidden memories (story/memories)

export const chapter3: ChapterScene = {
  id: 3,
  time: "golden",
  ambience: AMB3,
  // the studio's own light: less flat fill and haze than the shared golden hour (the room reads warm, not washed out),
  // and a dusk a touch darker than the preset so the billboard and shop signs carry the glow
  sky: { golden: { hemi: 0.62, dens: 0.0016, exp: 0.64 }, dusk: { dens: 0.0018, exp: 1.05 } },
  colliders: [...roomBoxes(OFFICE), DOOR_BOX, ...OFFICE_FURNITURE, arcadeBox(...CAB3)],
  async build(scene) {
    MEM.build(scene);
    const me = ++visit, mine: THREE.Object3D[] = [], myChars: Character[] = [];
    done = new Set(); shipping = false; thought = null; walkers = mine; chars = myChars;
    const ns = natureNow(); if (ns) kitPotsOn(); kitTreesOn(ns); studio = buildStudio(scene); kitTreesFlush(scene); if (ns) placeNature(scene, ns, kitPotsTake().map((p) => ({ ...p, c: 0x5d7a45 })), false, true); // the CC0 nature kit's trees and potted plants, if in
    { const g = GAMES.find((g) => g.n === "2 Player Football")!; arcade(scene, ...CAB3, g.n, g.c, Y); } // your own game, on a cabinet: play it
    // two passers-by on the street, seen only from the rise; one that fails to load is left out
    await Promise.all(WALKERS.map((w, k) =>
      loadNpc(w.url)
        .then((c) => {
          if (me !== visit) return; // left (or came back) while this was loading
          c.root.position.set(w.x, 0.15, w.z); c.root.rotation.y = w.dir > 0 ? Math.PI : 0; c.root.visible = false; // facing the way they walk
          c.setMotion(WALK);
          scene.add(c.root); mine[k] = c.root; myChars.push(c);
        })
        .catch((e) => console.warn("passer-by failed to load", e))));
  },
  setLamps(level) { studio?.setLamps(level); },
  update(t, dt) { MEM.update(t); studio?.update(t); for (const c of chars) c.update(dt); },
  spawn: SPAWN,
  bounds: { minX: IX0 + 0.4, maxX: IX1 - 0.4, minZ: IZ0 + 0.4, maxZ: OFFICE.z + OFFICE.d / 2 - 0.4 },
  objectives: [
    { id: "design", text: "Sketch the levels", target: "whiteboard" },
    { id: "build", text: "Build it in Unity", target: "unity" },
    { id: "test", text: "Test on the phones", target: "phones" },
    { id: "deploy", text: "Ship it", target: "rack" },
    { id: "outside", text: "Step outside", target: "door" }, // last: the objective line only reaches it once the four are done
  ],
  interactables: [
    ...MEM.interactables,
    { id: "play-football", label: "Play 2 Player Football (one of yours)", position: [CAB3[0] + 0.95, Y, CAB3[1]], radius: 1.2 },
    { id: "lead", label: "Talk to the lead developer", position: [LEAD[0], Y, LEAD[1]], radius: 1.8, dialogue: [{ who: "Lead", text: "Welcome to Neo Digital. Your desk's by the window. Coffee's wherever you find it." }] },
    { id: "whiteboard", label: "Sketch the levels on the whiteboard", position: [BOARD_X, Y, IZ0 + 1.3], radius: 1.6, completes: "design", dialogue: [{ who: "You", text: "Levels on paper first. Always." }] },
    { id: "unity", label: "Sit at your desk and open Unity", position: [HERO_X, Y, ROW_A + 1.3], radius: 1.4, completes: "build", dialogue: [{ who: "You", text: "Unity open, chiya on the left. Let's build." }] },
    {
      id: "phones", label: "Test the build on the phones", position: [TABLE[0], Y, TABLE[1] + 1.2], radius: 1.5, completes: "test",
      dialogue: [{ who: "You", text: "Found a bug. Then three more. Classic." }, { who: "You", text: "Fixed. Probably." }],
    },
    { id: "rack", label: "Push the release from the server rack", position: [IX0 + 2.0, Y, -5.95], radius: 1.5, completes: "deploy", dialogue: [{ who: "You", text: "Uploading to the Play Store… and… live!" }] },
    { id: "door", label: "The street door", position: [IX1 - 0.7, Y, DOOR_Z], radius: 1.3, completes: "outside" },
    { id: "t-spawn", label: "", position: [SPAWN.x, Y, SPAWN.z], radius: 3, auto: true, thought: "Maitidevi. My first real desk at a real studio." },
  ],
  onInteract(id, api) {
    if (MEM.handle(id, api)) return true;
    if (id === "play-football") { void api.miniGame("football"); return true; } // until you quit
    const obj = STATIONS[id];
    if (obj) { // say the lines, then tick the station off
      const me = visit;
      void api.dialogue(chapter3.interactables.find((i) => i.id === id)!.dialogue!).then(() => {
        if (me !== visit) return; // a dialogue from an earlier visit
        done.add(obj); api.complete(obj);
      });
      return true;
    }
    if (id !== "door") return;
    if (shipping) return true; // already on the way out
    if (done.size < 4) { void api.dialogue(NOT_YET); return true; }
    shipping = true;
    const me = visit;
    let said = false;
    thought = () => { if (!said) { said = true; api.thought(THOUGHT); } };
    void (async () => {
      api.setTime("dusk");
      await api.sequence(OUTSIDE);
      if (me !== visit) return; // left and came back mid-way
      if (!said) { thought?.(); await api.sequence(HOLD); if (me !== visit) return; } // skipped early: hold on the billboard for the thought
      await api.moment(SHIPPED);
      if (me !== visit) return;
      api.complete("outside");
    })();
    return true;
  },
  npcs: [
    { url: NPC("male-32"), position: [LEAD[0], Y, LEAD[1]], rotationY: Math.atan2(-(SPAWN.x - LEAD[0]), -(SPAWN.z - LEAD[1])), motion: "talk" }, // the lead, facing the way in
    { url: NPC("male-06"), position: [DESK_X[1], Y, ROW_A + 0.75], rotationY: 0, motion: "idle", clip: CLIP("sitting-writing") },
    { url: NPC("female-08"), position: [DESK_X[0], Y, ROW_B + 0.75], rotationY: 0, motion: "idle", clip: CLIP("sitting-idle") },
    { url: NPC("female-09"), position: [IX1 - 1.5, Y, IZ0 + 1.3], rotationY: Math.PI / 2 + 0.5, motion: "idle", clip: CLIP("idle-talkingphone") }, // on a call by the window
  ],
};
