import * as THREE from "three";
import { memories } from "../story/memories";
import { loadNature } from "../engine/kit-nature";
import { loadVillage } from "../engine/kit-village";
import type { ChapterScene, DriveView } from "./types";
import { AMB1 } from "./ambience";
import { MORNING, petting, atTheGate } from "./ch1-film";
import { buildStreet, ROAD, WALK, CAFE_Z, TEA_Z, GATE_Z } from "./ch1-street";
import type { Dog } from "../engine/dog";
import { loadCreature, loadAvatarActor, type Character } from "../engine/characters";
import { makeBicycles } from "./ch1-bicycle";
import { takeSolids, pushOutPosts, type Post } from "../engine/build";
import { BODY_R } from "../engine/camera";

const NPC = (name: string) => `journey/npcs/${name}.glb`;
const DOG: [number, number, number] = [2.1, 0.01, -18]; // sitting at the edge of the road
let street: ReturnType<typeof buildStreet> | null = null;
let dog: Dog | null = null;
let visit = 0; // which build() is current
let posts: Post[] = []; // the street's poles, lamps, trees, stools and the dog: solid for the body only
type Bicycle = ReturnType<typeof makeBicycles>[number];
let bicycles: Bicycle[] = [], bicycle: Bicycle | null = null, rider: Character | null = null; // every parked bicycle can be ridden; `bicycle` is the one you're on, or the nearest
const BICYCLES: [number, number, number, number][] = [[-1.8, 3.5, 0, 0x1f5f58], [2.7, -8, 0.75, 0x9a2f26], [2.75, -10, 0.75, 0x23262b], [-2.7, -33, -0.75, 0x2f5f9a]]; // x, z, yaw, paint: the first by where you start, pointing at the school; the others nosed out into the road, free to ride off
const BICYCLE_AT = BICYCLES[0], you = { x: 0.8, z: 8 };
const nearest = () => bicycles.reduce<Bicycle | null>((a, b) => (!a || Math.hypot(b.c.x - you.x, b.c.z - you.z) < Math.hypot(a.c.x - you.x, a.c.z - you.z) ? b : a), null);
const bicycleSpot = () => bicycle?.c ?? { x: BICYCLE_AT[0], z: BICYCLE_AT[1] };

const RIDE_BOUNDS = { minX: -(ROAD + 1.2), maxX: ROAD + 1.2, minZ: GATE_Z + 2.5, maxZ: 13 }; // the road and its sidewalks, short of the school gate

const MEM = memories(1, [
  { id: "marbles", at: [-3.9, 0.16, TEA_Z + 1.3], name: "A pocket of marbles", thought: "My marbles! I lost these behind the tea shop in grade three." },
  { id: "kite", at: [3.9, 0.16, -47], name: "A torn kite", thought: "Dashain kites. We fought for the sky from every rooftop on this street." },
  { id: "comic", at: [-3.8, 0.16, -26], name: "A comic book", thought: "Swapped my lunch for this. Worth it." },
  { id: "token", at: [3.6, 0.16, 6], name: "A cyber café token", thought: "Ten rupees of game time. A fortune, back then." },
]); // the hidden memories (story/memories)

let entering = false; // the scene at the gate is running
export const chapter1: ChapterScene = {
  id: 1,
  time: "golden",
  sky: { golden: { az: 160, elev: 37, si: 9.5, sun: 0xffc88e, hemi: 1.05, exp: 0.72, dens: 0.0014, fog: 0xa8c4e2, dome: 0.32, clouds: 0.3, amb: 0.75, blue: 1 } }, // a clear afternoon: warm sun from ahead on the right, long shadows across the stones, blue ridges behind the temple
  ambience: AMB1,
  colliders: [],
  async build(scene) {
    MEM.build(scene);
    dog = null; bicycles = []; bicycle = null; rider = null;
    const me = ++visit; entering = false;
    // the dog is scenery: if it fails to load, the street still plays (its load starts now, alongside the nature kit's)
    const dogLoad = loadCreature("journey/animals/dog.glb")
      .then((d) => { if (me !== visit) return; /* left and came back while it loaded */ d.root.position.set(...DOG); d.root.rotation.y = -0.53; /* facing you as you come up the street */ scene.add(d.root); dog = d; })
      .catch((e) => console.warn("street dog failed to load", e));
    const [nature, village] = await Promise.all([loadNature(), loadVillage()]); // the CC0 kits: nature's trees, the village's houses (the street's own if they fail)
    if (me !== visit) return;
    takeSolids(); // (nothing left over from another chapter's build)
    street = buildStreet(scene, nature, village);
    const solids = takeSolids();
    chapter1.colliders!.length = 0;
    chapter1.colliders!.push(...street.colliders, ...solids.boxes); // the houses and the school; the parked bikes, the tea counter
    bicycles = makeBicycles(scene, BICYCLES); bicycle = bicycles[0];
    posts = [...solids.posts, { x: DOG[0], z: DOG[2], r: 0.4 }, ...bicycles.map((b) => b.post)];
    void loadAvatarActor("school", "journey/clips/driving.glb") // you on the bicycle (the walking body hides while you ride); without it the bicycle rides itself
      .then((c) => { if (me !== visit || !bicycle) return; rider = c; bicycle.setRider(c.root); })
      .catch((e) => console.warn("bicycle rider failed to load", e));
    await dogLoad;
  },
  setLamps(level) {
    if (!street) return;
    street.glass.emissiveIntensity = level * 1.2;
    street.bulb.emissiveIntensity = level * 4;
  },
  update(t, dt) { MEM.update(t);
    street?.updateFlags(t); dog?.update(dt, you); if (bicycle?.riding) { rider?.update(dt); bicycle.pose(); }
    if (!bicycle?.riding) bicycle = nearest();
    const it = chapter1.interactables.find((i) => i.id === "scooter")!, sp = bicycleSpot(); // the prompt follows the bicycle
    it.position[0] = sp.x; it.position[2] = sp.z; it.label = bicycle?.riding ? "Hop off the bicycle" : "Ride the bicycle";
  },
  drive(dt, ctl, api) {
    let view: DriveView | null = null;
    for (const b of bicycles) view = b.step(dt, ctl, api, chapter1.colliders!, posts.filter((q) => q !== b.post), RIDE_BOUNDS, chapter1.groundY!) ?? view;
    return view;
  },
  onInteract(id, api) {
    if (MEM.handle(id, api)) return true;
    if (id === "t-spawn") { void api.sequence(MORNING); return true; } // the chapter opens on its own film
    if (id === "dog") { if (dog) void api.sequence(petting(dog)); return true; }
    if (id === "school-gate") { // the friend, the bell, and in they go
      if (entering) return true;
      entering = true; const me = visit;
      const lines = chapter1.interactables.find((i) => i.id === "school-gate")!.dialogue!;
      void (async () => { await api.dialogue(lines.slice(0, 3)); if (me !== visit) return; await api.sequence(atTheGate(lines[3].text)); if (me !== visit) return; entering = false; api.complete("walk-to-school"); })();
      return true;
    }
    if (id !== "scooter" || !bicycle) return;
    if (rider && !bicycle.riding) bicycle.setRider(rider.root);
    if (bicycle.toggle(api) && bicycle.riding) { api.complete("scooter"); api.toast("H bell · E hop off"); }
    return true;
  },
  bag: () => true, // a school day
  spawn: new THREE.Vector3(0.8, 0.16, 8),
  bounds: { minX: -(WALK - 0.4), maxX: WALK - 0.4, minZ: GATE_Z + 1.5, maxZ: 14 },
  groundY: (x, z) => (Math.abs(x) > ROAD || z < GATE_Z ? 0.16 : 0.01), // the sidewalks, and the school's courtyard behind the gate
  constrain: (p) => { pushOutPosts(p, posts, BODY_R); you.x = p.x; you.z = p.z; },
  objectives: [
    { id: "walk-to-school", text: "Walk to school", target: "school-gate" },
    { id: "cyber-cafe", text: "Optional: the cyber café is open early today", optional: true, target: "cyber-cafe" },
    { id: "scooter", text: "Optional: take any bicycle for a spin", optional: true, target: "scooter" },
  ],
  interactables: [
    ...MEM.interactables,
    {
      id: "tea-shop", label: "Talk to the tea-shop owner", position: [-3.0, 0.16, TEA_Z], radius: 2.5,
      dialogue: [
        { who: "Tea-shop owner", text: "Running late again? Go on, but they say the cyber café got a new game this week…" },
        { who: "You", text: "Just a quick look, dai. I promise." },
        { who: "Tea-shop owner", text: "Ha! That's what you said yesterday." },
      ],
    },
    {
      id: "cyber-cafe", label: "Peek into the cyber café", position: [4, 0.16, CAFE_Z], radius: 4.6, completes: "cyber-cafe",
      dialogue: [
        { who: "Café owner", text: "Ten rupees for fifteen minutes. The new one's on machine three." },
        { who: "You", text: "A whole world inside a screen… how do people even make these?" },
        { who: "You", text: "Someday I'm going to make one." },
      ],
    },
    {
      id: "school-gate", label: "Go through the Galaxy Public School gate", position: [0, 0.01, GATE_Z + 1.5], radius: 3.2, completes: "walk-to-school", faces: [2.3, GATE_Z - 1.2],
      dialogue: [
        { who: "Friend", text: "There you are! Did you go to the café again?" },
        { who: "You", text: "Maybe. You have to see it. I'm going to make games one day." },
        { who: "Friend", text: "Sure. After you finish your homework." },
        { who: "You", text: "That was the day it started. I just didn't know it yet." },
      ],
    },
    { id: "scooter", label: "Ride the bicycle", position: [BICYCLE_AT[0], 0.01, BICYCLE_AT[1]], radius: 1.8 },
    { id: "t-spawn", label: "", position: [0.8, 0.16, 8], radius: 3, auto: true, thought: "Golden light on the bricks again. Another school day in Kathmandu." },
    { id: "t-flags", label: "", position: [0, 0.01, -2], radius: 3, auto: true, thought: "The flags are snapping in the wind today. They say every flutter carries a prayer up the valley." },
    { id: "t-bikes", label: "", position: [2.7, 0.16, -8.5], radius: 3, auto: true, thought: "One day I'll ride one of these all the way to the hills." },
    { id: "t-dog", label: "", position: [DOG[0], DOG[1], DOG[2]], radius: 3, auto: true, thought: "Even the street dog is in less of a hurry than me." },
    { id: "dog", label: "Pet the dog", position: [DOG[0], DOG[1], DOG[2]], radius: 1.7 },
    { id: "t-stupa", label: "", position: [-2, 0.01, -30], radius: 5, auto: true, thought: "The stupa's eyes watch over the whole street. Feels like they're watching me too." },
  ],
  npcs: [
    { url: NPC("male-32"), position: [-4.2, 0.16, TEA_Z + 0.05], rotationY: -Math.PI / 2, motion: "talk" }, // the tea-shop dai
    { url: NPC("male-15"), position: [-3.9, 0.16, -42], rotationY: Math.PI / 2, motion: "walk", patrol: { axis: "z", range: 8 } },
    { url: NPC("female-08"), position: [3.8, 0.16, -26], rotationY: -Math.PI / 2, motion: "walk", patrol: { axis: "z", range: 6 } },
    { url: NPC("male-06"), position: [-2.3, 0.01, -22], rotationY: Math.PI / 2, motion: "walk", patrol: { axis: "z", range: 5 } },
    { url: NPC("female-09"), position: [2.35, 0.01, -50], rotationY: -Math.PI / 2, motion: "walk", patrol: { axis: "z", range: 7 } },
    { url: NPC("male-10"), position: [3.95, 0.16, CAFE_Z - 0.75], rotationY: Math.PI / 2, motion: "idle" }, // the café owner, at his door
    { url: NPC("male-05"), position: [2.3, 0.16, GATE_Z - 1.2], rotationY: Math.PI, motion: "idle" }, // the school friend
    { url: NPC("female-31"), position: [-2.6, 0.16, GATE_Z - 0.8], rotationY: 0, motion: "idle" }, // a teacher at the gate, facing the street
  ],
};
