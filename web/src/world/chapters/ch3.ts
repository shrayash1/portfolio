import * as THREE from "three";
import { memories } from "../story/memories";
import { arcade, arcadeBox, pingTable, tableBox } from "../engine/arcade";
import { GAMES } from "../../portfolio/data";
import { natureNow, placeNature } from "../engine/kit-nature";
import { kitTreesOn, kitTreesFlush } from "../engine/nature";
import type { ChapterScene, Moment } from "./types";
import type { DialogueLine } from "../story/types";
import { buildStudio, OFFICE, DOOR_BOX, OFFICE_FURNITURE, DESK_X, ROW_A, ROW_B, HERO_X, BOARD_X, TABLE, DOOR_Z, BILLBOARD_IMG, Y } from "./ch3-scene";
import { roomBoxes, kitPotsOn, kitPotsTake } from "../engine/kit";
import { AMB3 } from "./ambience";
import { loadNpc, type Character } from "../engine/characters";
import { outfit } from "../engine/person";
import { bikeMaterial, holdOn, motorbikeGeometry } from "../engine/bikes";
import { FIRST_DESK, PACE, PEOPLE, SIGN_ON, START, street } from "./ch3-film";

const SEAT = 0.4; // lifts a "driving" rider onto the bike's seat (as in Chapter 2)
/** A lamp's soft glare. */
const glare = () => { const n = 64, d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const r = Math.min(1, Math.hypot((i % n) / 31.5 - 1, Math.floor(i / n) / 31.5 - 1)); d.fill(255, i * 4, i * 4 + 3); d[i * 4 + 3] = 255 * Math.min(1, 0.9 * (1 - r) ** 3 + (r < 0.12 ? 0.8 : 0)); } const t = new THREE.DataTexture(d, n, n); t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };

const NPC = (name: string) => `journey/npcs/${name}.glb`;
const CLIP = (name: string) => `journey/clips/${name}.glb`;
const IX0 = OFFICE.x - OFFICE.w / 2, IX1 = OFFICE.x + OFFICE.w / 2, IZ0 = OFFICE.z - OFFICE.d / 2;

const STATIONS: Record<string, string> = { whiteboard: "design", unity: "build", phones: "test", rack: "deploy" }; // interactable -> objective
const NOT_YET: DialogueLine[] = [{ who: "You", text: "Not yet, there's a game to ship first." }];
export const SHIPPED: Moment = { title: "Shipped", sub: "Super World Saga · 2 Player Football · Nimble Noggins · Ludo Super", image: BILLBOARD_IMG, kind: "billboard" };

const SPAWN = new THREE.Vector3(START.x, Y, START.z); // by the windows, the desks ahead on the left and the whiteboard at the far end
const LEAD: [number, number] = [-3.2, -4.6];

let studio: ReturnType<typeof buildStudio> | null = null;
let chars: Character[] = [];
let done = new Set<string>(), shipping = false, visit = 0; // visit: which build() is current

export { FIRST_DESK, SIGN_ON };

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
  sky: { golden: { hemi: 0.58, dens: 0.0016, exp: 0.64 }, dusk: { dens: 0.0018, exp: 1.05 } },
  colliders: [...roomBoxes(OFFICE), DOOR_BOX, ...OFFICE_FURNITURE, arcadeBox(...CAB3)],
  async build(scene) {
    MEM.build(scene);
    const me = ++visit, myChars: Character[] = [];
    done = new Set(); shipping = false; chars = myChars; street.people = []; street.rider = undefined;
    const ns = natureNow(); if (ns) kitPotsOn(); kitTreesOn(ns); studio = buildStudio(scene); kitTreesFlush(scene); if (ns) placeNature(scene, ns, kitPotsTake().map((p) => ({ ...p, c: 0x5d7a45 })), false, true); // the CC0 nature kit's trees and potted plants, if in
    { const g = GAMES.find((g) => g.n === "2 Player Football")!; arcade(scene, ...CAB3, g.n, g.c, Y); } // your own game, on a cabinet: play it
    street.studio = studio;
    // the street's own people, seen only in the two scenes; one that fails to load is left out
    const join = (c: Character) => { c.root.visible = false; scene.add(c.root); myChars.push(c); };
    await Promise.all([
      ...PEOPLE.map((w, k) => loadNpc(NPC(w.name), outfit(k + 1)).then((c) => {
        if (me !== visit) return; // left (or came back) while this was loading
        c.root.position.set(w.x, 0.15, w.z); c.root.rotation.y = w.dir > 0 ? Math.PI : 0; c.setMotion(PACE); join(c); street.people[k] = { c, x: w.x, z: w.z, dir: w.dir }; // facing the way they walk
      }).catch((e) => console.warn("passer-by failed to load", e))),
      loadNpc(NPC("male-05"), undefined, CLIP("driving")).then((c) => { // and one motorbike, its lamp on
        if (me !== visit) return;
        const g = new THREE.Group(), bike = new THREE.Mesh(motorbikeGeometry(0x8a2a26, false), bikeMaterial()), lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glare(), color: 0xffe9c4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        lamp.position.set(0, 0.98, -0.85); lamp.scale.setScalar(1.5); c.root.position.y = SEAT; g.add(bike, c.root, lamp); g.rotation.y = Math.PI; g.visible = false; scene.add(g); myChars.push(c); street.rider = { g, c };
      }).catch((e) => console.warn("the rider failed to load", e)),
    ]);
  },
  setLamps(level) { studio?.setLamps(level); },
  update(t, dt) { MEM.update(t); studio?.update(t); for (const c of chars) if (c.root.visible && c.root.parent?.visible !== false) c.update(dt); const r = street.rider; if (r?.g.visible) holdOn(r.g, r.c.root); },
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
    if (id === "t-spawn") { void api.sequence(FIRST_DESK); return true; } // the chapter opens on its own scene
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
    void (async () => {
      await api.sequence(SIGN_ON); // brings its own dusk
      if (me !== visit) return; // left and came back mid-way
      await api.moment(SHIPPED);
      if (me !== visit) return;
      api.complete("outside");
    })();
    return true;
  },
  npcs: [
    { url: NPC("male-32"), position: [LEAD[0], Y, LEAD[1]], rotationY: Math.atan2(-(SPAWN.x - LEAD[0]), -(SPAWN.z - LEAD[1])), motion: "talk", tint: { top: 0x3b4654, low: 0x2a2b30 } }, // the lead, facing the way in
    { url: NPC("male-06"), position: [DESK_X[1], Y, ROW_A + 0.75], rotationY: 0, motion: "idle", clip: CLIP("sitting-writing") },
    { url: NPC("female-08"), position: [DESK_X[0], Y, ROW_B + 0.75], rotationY: 0, motion: "idle", clip: CLIP("sitting-idle") },
    { url: NPC("female-09"), position: [IX1 - 1.5, Y, IZ0 + 1.3], rotationY: Math.PI / 2 + 0.5, motion: "idle", clip: CLIP("idle-talkingphone") }, // on a call by the window
  ],
};
