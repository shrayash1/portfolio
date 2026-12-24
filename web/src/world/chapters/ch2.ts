import * as THREE from "three";
import { natureNow, placeNature, type Plant } from "../engine/kit-nature";
import { kitTreesOn, kitTreesFlush } from "../engine/nature";
import { VLOGS, CLIPS, localThumb } from "../story/vlogs";
import { buildTrip, TRIP_KEYS, TRIP_PEOPLE, type TripKey } from "./ch2-trip";
import type { TimeName } from "../engine/sky";
import type { ChapterApi, ChapterScene, SequenceSpec, Moment } from "./types";
import type { DialogueLine } from "../story/types";
import { buildCampus, CAMPUS_GREEN, MORNING, LAB, LAB_FURNITURE, COLLEGE_SOLID, ROOMS, SEATS, PODIUM, HALL, lightRoom, DESK_X, ROW_A, ROW_B, HERO_X, GATE_Z, ROAD, FALLS, Y, WALL_S, CAMPUS_FURNITURE, SCREEN, MY_STALL, HOOP_X, NOTICE, FINDS } from "./ch2-scene";
import { loadFinds, addFind } from "../story/finds";
import { MEMORY_LISTS } from "../story/memories";
import { takeSolids, pushOutPosts, solidPost, type Post } from "../engine/build";
import { BODY_R } from "../engine/camera";
import { motorbikeGeometry, bikeMaterial, holdOn } from "../engine/bikes";
import { makeFutsal, SPOT as PEN_SPOT, GOAL_Z } from "./ch2-futsal";
import { buildPokhara, GRADS, FACULTY } from "./ch2-pokhara";
import { roomBoxes } from "../engine/kit";
import { AMB2 } from "./ambience";
import { loadAvatarActor, loadNpc, type Character } from "../engine/characters";
import { outfit } from "../engine/person";
import { FIRST_DAY, IT_WORKS, POKHARA, RIDE, SEAT, TRIP, cast as riders, coder, hall, hills } from "./ch2-film";
import { buildFalls } from "./ch2-falls";

const NPC = (name: string) => `journey/npcs/${name}.glb`;
const CLIP = (name: string) => `journey/clips/${name}.glb`;

const LAB_LINES: DialogueLine[] = [
  { who: "You", text: "Okay… a square that jumps. That counts as a game, right?" },
  { who: "You", text: "It works. It actually works!" },
];
const GATE_LINES: DialogueLine[] = [
  { who: "Friend", text: "Lockdown's finally over! Six of us, Simba Falls, today." },
  { who: "Friend", text: "You're bringing the camera for the vlog, right?" },
  { who: "You", text: "Already charged. Let's go." },
];
const NOT_YET: DialogueLine[] = [{ who: "Friend", text: "Finish your game first, then we ride!" }];
export const GRADUATION: Moment = { title: "Graduation day", sub: "B.E. Software Engineering · First Class Honors · NCIT · Pokhara", kind: "graduation", vlog: [VLOGS.simbaFalls, VLOGS.pokharaCycling, VLOGS.ncitWelcome],
  photos: [{ src: "img/journey/graduation.jpg", caption: "Convocation · Pokhara, 2023" }, { src: "img/journey/simba-falls.jpg", caption: "Simba Falls" }] };
const AFTER = "Five years ago it was a square that jumped. Now it's a degree.";

// ---- around the campus: all optional ----
export const NEXT_EXPO: Moment = { title: "NEXT · NCIT's IT expo", sub: "The vlogs from the expo: the stalls, the demos, the people", vlog: [VLOGS.next1, VLOGS.next2, VLOGS.next3, VLOGS.next4] };
const STALL_LINES: DialogueLine[] = [
  { who: "Student", text: "Wait, you made this? Can I try?" },
  { who: "You", text: "Go for it. Fair warning: the blocks get faster." },
];
const STALL_EMPTY = "My stall. Nothing to show yet: the game comes first. The lab.";
const CANTEEN_LINES: DialogueLine[] = [
  { who: "Canteen dai", text: "Same as always, bhai? One chiya, one samosa?" },
  { who: "You", text: "Two samosas today, dai. I'm debugging. It's an emergency." },
];
const NOTEBOOK = "Page one, in pencil: \"a square that jumps over things. make it fun??\" My first game idea, before a single line of code.";
const NOTICES = "Exam routine, NEXT this Friday, the spring fest… and someone lost a USB drive with their whole project on it. No backup. Classic.";
const FIND_INFO: Record<keyof typeof FINDS, { name: string; thought: string }> = {
  usb: { name: "Lost USB drive", thought: "A black 16 GB USB drive. Someone's whole project. Room 204 is going to be very happy." },
  sketch: { name: "Old project sketch", thought: "A level map on squared paper. Somebody's first game, before it was code." },
  cat: { name: "Sleeping cat", thought: "The campus cat, asleep on the wall. It has attended more lectures than most of us." },
  ball: { name: "Cricket ball", thought: "Every lunch break ends with this ball in the grass and nobody owning up." },
  key: { name: "Bike key", thought: "A bike key with a little Everest keyring. Somebody is walking home today." },
};
const FIND_IDS = Object.keys(FINDS) as (keyof typeof FINDS)[];
MEMORY_LISTS[2] = FIND_IDS.map((id) => ({ id, ...FIND_INFO[id] }));

// the convocation in Pokhara (Pokhara University, which NCIT is affiliated to): its set is drawn only during this shot
let pokhara: ReturnType<typeof buildPokhara> | null = null;
let castChars: Character[] = [];
POKHARA.onFrame = (t01) => {
  const on = t01 < 1; // at the end, or on a skip, the set goes away and the campus comes back
  if (pokhara) pokhara.root.visible = on;
  if (campus?.far) campus.far.visible = !on;
  if (campus?.ground) campus.ground.visible = !on;
};
export { POKHARA };

// ---- Sikkim and Darjeeling, April-May 2023: the trip after the convocation (February 2023) ----
// four short vignettes, one skippable group; each set is drawn only during its own shot, and keeps its last frame until the
// next shot replaces it (no empty frame between shots); all go after the trip
let trip: ReturnType<typeof buildTrip> | null = null;
function showTrip(key: TripKey | null) {
  if (trip) for (const k of TRIP_KEYS) trip.roots[k].visible = k === key;
  if (campus?.far) campus.far.visible = !key; // the trip brings its own land and peaks
  if (campus?.ground) campus.ground.visible = !key;
}
TRIP.forEach((v, i) => { const key = TRIP_KEYS[i]; v.onFrame = (t01) => { if (t01 < 1) { showTrip(key); trip?.place(key, t01); } }; }); // the last frame stays up until the next shot (or the end of the trip) takes it away
export { TRIP };
export const TRIP_CARD: Moment = {
  title: "Sikkim & Darjeeling", sub: "April–May 2023 · after the convocation",
  vlog: [VLOGS.tsomgoLake, VLOGS.gangtokNight, VLOGS.darjeelingZoo, VLOGS.darjeelingViews],
  photos: [{ src: localThumb(VLOGS.tsomgoLake.id), caption: "Tsomgo Lake · Sikkim" }, { src: localThumb(VLOGS.darjeelingViews.id), caption: "Tiger Hill & Batasia Loop" }],
};

/** The campus's planting (kit pieces): flower beds along the compound walls and by the paths, shrubs at the corners, rocks. */
const CAMPUS_PLANTS: Plant[] = (() => {
  const out: Plant[] = [];
  for (let z = 11.5; z <= 19; z += 1.5) out.push({ kind: "flowers", x: 13.6, y: Y, z, s: 0.38, ry: z }); // the east wall, north of the expo
  for (let z = 35; z <= 42; z += 1.75) out.push({ kind: z % 3.5 < 1 ? "bush" : "flowers", x: 13.4, y: Y, z, s: z % 3.5 < 1 ? 0.55 : 0.38, ry: z });
  for (let x = -1; x <= 12; x += 1.6) out.push({ kind: "flowers", x, y: Y, z: WALL_S - 0.7, s: 0.36, ry: x }); // the south wall
  for (const [x, z] of [[3.0, 19.3], [-3.0, 19.3], [13.2, 6.9], [-1.6, 43]] as const) out.push({ kind: "bush", x, y: Y, z, s: 0.6, ry: x + z, c: 0x4c7a30 });
  for (const [x, z, sc] of [[1.2, 41.5, 0.5], [13.4, 19.3, 0.4], [-4.6, 18.9, 0.35]] as const) out.push({ kind: "rock", x, y: Y, z, s: sc, ry: x });
  return out;
})();
let campus: ReturnType<typeof buildCampus> | null = null, falls: ReturnType<typeof buildFalls> | null = null;
RIDE.onFrame = (t01) => { const on = t01 < 1; if (falls) falls.root.visible = on; if (campus?.ground) campus.ground.visible = !on; }; // the valley is drawn only while it plays
IT_WORKS.onFrame = (t01) => { if (coder.me) coder.me.root.visible = t01 < 1; };
export { RIDE, FIRST_DAY, IT_WORKS };
let futsal: ReturnType<typeof makeFutsal> | null = null, goals = 0; const me2 = new THREE.Vector3(); // the court's kick-about; where you stand
let staticsWas: boolean[] = [], stage: THREE.Scene | null = null;
let labDone = false, riding = false, visit = 0; // visit: which build() is current, so a stale rider load is dropped
let found = new Set<string>(); // the finds found so far (kept between visits in story/finds)
let posts: Post[] = []; // the campus's trunks and thin poles: solid for the body only
const BASE_COLLIDERS = [...roomBoxes(LAB), ...LAB_FURNITURE, ...COLLEGE_SOLID, ...CAMPUS_FURNITURE];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const MIC_LINES: DialogueLine[] = [
  { who: "You", text: "Testing. One, two. Is this on?" },
  { who: "You", text: "Good morning, everyone. My project is a square. It jumps." },
  { who: "One classmate", text: "Does it double jump?" },
  { who: "You", text: "...That's version two." },
];
const BOAT_LINES = [
  { who: "Friend", text: "After the finals: Pokhara. Boats on Phewa, out to the temple on the island. You row, obviously." },
  { who: "You", text: "Left, right, left, right. How hard can it be?" },
];

export const chapter2: ChapterScene = {
  id: 2,
  time: "morning",
  ambience: AMB2,
  // a clearer, crisper morning than the shared preset: less haze, less flat fill light, so the campus has contrast
  sky: { morning: { ...MORNING, hemi: 0.6, si: 7.6, sun: 0xffe9cf, fog: 0xa8c4e2, dens: 0.0013, exp: 0.62, clouds: 0.4, amb: 0.62, dome: 0.46, blue: 1 } },
  colliders: [...BASE_COLLIDERS],
  async build(scene) {
    const natureSet = natureNow(); // the CC0 nature kit's trees, if in (else the chapter's own); built without waiting
    // build-local lists: a load from an earlier visit (the player left and came back) never reaches this one
    const me = ++visit, myCast: Character[] = [];
    labDone = false; riding = false; riders.friends = []; riders.me = undefined; castChars = myCast;
    const myTripChars: Character[] = []; hills.folk = myTripChars; stage = scene;
    found = new Set(loadFinds(2));
    takeSolids(); // (nothing left over from another build)
    kitTreesOn(natureSet); campus = buildCampus(scene); kitTreesFlush(scene);
    if (natureSet) { placeNature(scene, natureSet, [...CAMPUS_PLANTS, ...CAMPUS_GREEN]); for (const p of CAMPUS_PLANTS) if (p.kind === "rock") solidPost(p.x, p.z, 2.2 * p.s); } // rocks are solid; the lawns' flower beds, shrubs and a few rocks (the CC0 nature kit)
    futsal = makeFutsal(scene, Y); goals = 0;
    campus.setFound?.([...found]);
    const solids = takeSolids(); // the parked bikes, the bench; the trunks and poles
    chapter2.colliders!.length = 0; chapter2.colliders!.push(...BASE_COLLIDERS, ...solids.boxes);
    posts = solids.posts;
    kitTreesOn(natureSet); const pk = (pokhara = buildPokhara()); kitTreesFlush(pk.root);
    scene.add(pk.root);
    const tp = (trip = hills.set = buildTrip());
    for (const k of TRIP_KEYS) scene.add(tp.roots[k]);
    // the ride's valley, with him and two friends on their bikes; a rider that fails to load is left out
    const valley = (falls = buildFalls()), mat = bikeMaterial(); scene.add(valley.root);
    const mount = (c: Character, paint: number) => { const g = new THREE.Group(), bike = new THREE.Mesh(motorbikeGeometry(paint, false), mat); bike.castShadow = true; c.root.position.y = SEAT; g.add(bike, c.root); valley.root.add(g); return { g, bike, c }; };
    const rides = ["male-10", "male-06"].map((name, k) => loadNpc(NPC(name), k ? outfit(1) : undefined, CLIP("driving")).then((c) => { if (me === visit) riders.friends[k] = mount(c, k ? 0x2f5f9a : 0xa83a2e); }) // (me !== visit: the player left, or came back, while this was loading)
      .catch((e) => console.warn("rider failed to load", e)));
    void loadAvatarActor("college", CLIP("driving")).then((c) => { if (me === visit) riders.me = mount(c, 0x23272d); }).catch((e) => console.warn("your own ride failed to load", e));
    // the convocation: young graduates (gowned) cheering and clapping, two adults on the stage; anyone missing is left out
    const people = [...GRADS.map((p) => ({ ...p, stage: false })), ...FACULTY.map((p) => ({ ...p, stage: true }))];
    const cast = people.map((p) =>
      loadNpc(NPC(p.name), undefined, p.clip && CLIP(p.clip))
        .then((c) => { if (me !== visit) return; pk.add(c, p, p.stage, !p.stage); myCast.push(c); hall.class.set(p.name, c); })
        .catch((e) => console.warn("graduation guest failed to load", e)));
    coder.me = undefined; void loadAvatarActor("college", CLIP("sitting-writing")).then((c) => { if (me !== visit) return; c.root.position.set(HERO_X, Y, ROW_A + 0.75); c.root.visible = false; scene.add(c.root); coder.me = c; }).catch((e) => console.warn("you at the lab's computer failed to load", e));
    hall.me = undefined; hall.class.clear();
    void loadAvatarActor("college", CLIP("cheer-two-arms"), false).then((c) => { if (me !== visit) return; pk.add(c, { x: 40, z: 53, ry: Math.PI }, false, true); myCast.push(c); hall.me = c; }).catch((e) => console.warn("your own graduation failed to load", e));
    // the trip's people on MG Marg (loaded last)
    const locals = TRIP_PEOPLE.map((p, k) => loadNpc(NPC(p.name), outfit(k + 2), "clip" in p && p.clip ? CLIP(p.clip) : undefined)
      .then((c) => { if (me !== visit) return; if (!("clip" in p && p.clip)) c.play(p.motion); tp.add(c, p); myTripChars[TRIP_PEOPLE.indexOf(p)] = c; })
      .catch((e) => console.warn("Gangtok local failed to load", e)));
    await Promise.all([...rides, ...cast, ...locals]);
  },
  showWorld(visible) { // hide the campus for an off-map shot, then put each piece back as it was
    const st = campus?.statics ?? [];
    if (!visible) { staticsWas = st.map((o) => o.visible); for (const o of st) o.visible = false; }
    else st.forEach((o, i) => { o.visible = staticsWas[i] ?? true; });
    for (const m of futsal?.meshes ?? []) m.visible = visible;
  },
  update(t, dt, player) {
    if (player) { me2.copy(player); if (stage) lightRoom(stage, player.x, player.z); }
    campus?.update(t);
    if (falls?.root.visible) { falls.update(t); riders.time = t; for (const r of [...riders.friends, riders.me]) if (r) { r.c.update(dt); if (r.bike.visible) holdOn(r.g, r.c.root, r.free, t); } } // only animate what is on screen
    if (pokhara?.root.visible) { for (const c of castChars) c.update(dt); pokhara.update(t); }
    if (trip?.roots.gangtok.visible || trip?.roots.tiger.visible) for (const c of hills.folk) c?.update(dt);
    if (coder.me?.root.visible) { coder.me.update(dt); if (Math.floor(t * 24) !== coder.frame) { coder.frame = Math.floor(t * 24); campus?.playScreen(t); } }
    const lamp = stage?.getObjectByName("room-light") as THREE.PointLight | undefined; if (lamp) { lamp.color.setHex(coder.glow ? 0xbcd6ff : 0xffd2a0); lamp.intensity = coder.glow ? 1.5 : 13; if (coder.glow) lamp.position.set(HERO_X + 0.1, 1.3, ROW_A - 0.05); } // his face by the light of his own game
    hills.time = t; if (hills.lamp && trip?.roots.gangtok.visible) lamp?.position.set(...hills.lamp);
  },
  drive(dt, _ctl, api) { // (not a vehicle: the frame hook with the api) the futsal ball, kicked about
    if (futsal?.meshes[0].visible && futsal.step(dt, me2)) { goals++; api.toast(goals === 1 ? "GOAL!" : `GOAL! That's ${goals}`); api.sfx("bell", 0.5); }
    return null;
  },
  bag: (x, z) => !ROOMS.some((r) => Math.abs(x - r.x) <= r.w / 2 && Math.abs(z - r.z) <= r.d / 2), // on campus; off in the lab and the classrooms
  spawn: new THREE.Vector3(0, Y, 12),
  bounds: { minX: LAB.x - LAB.w / 2 + 0.4, maxX: 13.6, minZ: HALL.z - HALL.d / 2 + 0.4, maxZ: WALL_S - 0.8 },
  // the expo's big screen plays a muted clip of NEXT Part 1 in the corner, only while you are near it (nothing loads before)
  constrain: (p) => pushOutPosts(p, posts, BODY_R),
  ambientClip: (p) => (Math.hypot(p.x - SCREEN[0], p.z - SCREEN[2]) < 8 ? CLIPS.next : null),
  objectives: [
    { id: "lab", text: "Build your first game in the lab", target: "lab-pc" },
    { id: "ride", text: "Meet your friends at the gate", target: "gate-friend" },
    { id: "classmate", text: "Say hi to a classmate", optional: true, target: "classmate" },
  ],
  interactables: [
    { id: "lab-pc", label: "Sit at the glowing computer", position: [HERO_X, Y, ROW_A + 1.1], radius: 1.4, completes: "lab", dialogue: LAB_LINES },
    {
      id: "classmate", label: "Say hi to your classmate", position: [DESK_X[1], Y, ROW_B - 1.1], radius: 1.6, completes: "classmate",
      dialogue: [
        { who: "Classmate", text: "Did you sleep at all? Your eyes are the same colour as the error messages.", shot: { cam: [DESK_X[1] - 1.75, Y + 1.62, ROW_B - 2.0], look: [DESK_X[1] + 0.25, Y + 1.22, ROW_B + 0.1], fov: 40, blur: 0.4 } } /* past her monitor */,
        { who: "You", text: "Sleep is a feature for version two." },
      ],
    },
    { id: "gate-friend", label: "Talk to your friends at the gate", position: [11.4, Y, GATE_Z + 0.8], radius: 2.4, completes: "ride", dialogue: GATE_LINES },
    { id: "t-spawn", label: "", position: [0, Y, 12], radius: 3, auto: true, thought: "NCIT. Four years of code, deadlines and too much chiya start here." },
    { id: "t-lab", label: "", position: [LAB.x + LAB.w / 2 + 1, Y, LAB.z], radius: 1.6, auto: true, thought: "The lab smells like warm computers." },
    // around the campus (optional)
    { id: "expo-vlogs", label: "Watch the NEXT expo vlogs", position: [SCREEN[0], Y, SCREEN[2] - 1.8], radius: 1.8 },
    { id: "my-stall", label: "Show your game at your stall", position: [MY_STALL.x - 1.25, Y, MY_STALL.z], radius: 1.4 },
    { id: "hoops", label: "Shoot some hoops", position: [HOOP_X, Y, 34.2], radius: 1.6 },
    { id: "penalty", label: "Penalty shoot-out vs your classmates", position: [PEN_SPOT[0], Y, PEN_SPOT[1]], radius: 1.4 },
    { id: "boat", label: "Plan the Pokhara trip: row on Phewa Lake", position: [9.3, Y, 9.1], radius: 1.3 },
    { id: "canteen", label: "Order at the canteen", position: [-11.7, Y, 7.4], radius: 1.5, faces: [-13.8, 7.4], dialogue: CANTEEN_LINES },
    { id: "notebook", label: "Open your old idea notebook", position: [-11.0, Y, 17.15], radius: 1.5 },
    { id: "class-seat", label: "Look around the classroom", position: [-11.85, Y, -12.6], radius: 1.5 },
    { id: "hall-mic", label: "Step up to the microphone", position: [PODIUM[0], Y, PODIUM[1] - 0.95], radius: 1.4, faces: SEATS.guest as [number, number], dialogue: MIC_LINES },
    { id: "notices", label: "Read the notice board", position: [NOTICE.x - 0.9, Y, NOTICE.z], radius: 1.4 },
    { id: "t-expo", label: "", position: [SCREEN[0], Y, 19.6], radius: 2.2, auto: true, thought: "NEXT week. The whole college turns into one big demo day." },
    ...FIND_IDS.map((k) => ({ id: `find-${k}`, label: "", position: [FINDS[k][0], Y, FINDS[k][2]] as [number, number, number], radius: k === "cat" ? 1.7 : 1.3, auto: true })),
  ],
  onInteract(id, api) {
    if (id === "t-spawn") { void api.sequence(FIRST_DAY); return true; } // the chapter opens on its own film
    if (id === "lab-pc") { // say the first line, play the square that jumps; a win says the second line and finishes the lab
      void (async () => {
        await api.dialogue([LAB_LINES[0]]);
        if (!(await api.miniGame())) return; // quit: try again at the computer
        await api.sequence(IT_WORKS); // his last line, on his face
        labDone = true; api.complete("lab");
      })();
      return true;
    }
    if (id.startsWith("find-")) { // a hidden find: counted once (and kept), with a toast and a thought; never blocks anything
      const k = id.slice(5) as keyof typeof FINDS;
      if (!(k in FINDS)) return;
      if (!found.has(k)) {
        found.add(k); addFind(2, k); campus?.setFound?.([...found]);
        api.toast(`Found ${found.size}/${FIND_IDS.length} · ${FIND_INFO[k].name}`);
        api.thought(FIND_INFO[k].thought);
      }
      return true;
    }
    if (id === "expo-vlogs") { void api.moment(NEXT_EXPO); return true; }
    if (id === "hoops") { void api.miniGame("hoops"); return true; } // free throws, until you quit
    if (id === "classmate") { api.placePlayer(DESK_X[1], ROW_B - 1.1, Math.PI); return; } // in front of her desk, so he never stands in her shot
    if (id === "penalty") { void api.miniGame("penalty"); return true; } // shoot-outs vs your classmates, until you quit
    if (id === "boat") { void (async () => { await api.dialogue(BOAT_LINES); await api.miniGame("boat"); })(); return true; } // rowing on Phewa, until you quit
    if (id === "notebook") { api.thought(NOTEBOOK); return true; }
    if (id === "class-seat") { api.thought("Second row, by the window. Close enough to listen, far enough to draw game levels in the margins."); return true; }
    if (id === "notices") { api.thought(NOTICES); return true; }
    if (id === "my-stall") { // once the game exists: a visitor asks, and you hand over the square that jumps
      if (!labDone) { api.thought(STALL_EMPTY); return true; }
      void (async () => { await api.dialogue(STALL_LINES); await api.miniGame(); })();
      return true;
    }
    if (id !== "gate-friend") return;
    if (riding) return true; // already on the way
    if (!labDone) { void api.dialogue(NOT_YET); return true; }
    riding = true;
    void (async () => {
      await api.dialogue(GATE_LINES);
      await api.sequence(RIDE);
      await api.sequence(POKHARA); // its own cutscene: Esc skips one at a time (the ride, then this); skipping this one lands on the card
      await api.moment(GRADUATION);
      api.thought(AFTER);
      await wait(3500); // let the thought be read
      // the trip: Esc skips a vignette, Skip trip (or holding Esc) all of them; the card always lands
      for (const v of TRIP) await api.sequence(v);
      showTrip(null); api.restoreTime(); // the player's own time of day (and its fog) again
      await api.moment(TRIP_CARD);
      api.complete("ride");
    })();
    return true;
  },
  npcs: [
    { url: NPC("male-10"), position: [11.0, Y, 6.9], rotationY: Math.PI / 2 + 0.6, motion: "talk" }, // the friends at the gate
    { url: NPC("male-06"), position: [HOOP_X, Y, GOAL_Z + 0.7], rotationY: Math.PI, motion: "idle" }, // a classmate in the futsal goal
    { url: NPC("male-06"), position: [12.1, Y, 7.3], rotationY: Math.PI / 2 - 0.2, motion: "idle" },
    { url: NPC("female-09"), position: [DESK_X[1], Y, ROW_B + 0.75], rotationY: 0, motion: "idle", clip: CLIP("sitting-writing") }, // the classmate
    { url: NPC("male-15"), position: [DESK_X[0], Y, ROW_A + 0.75], rotationY: 0, motion: "idle", clip: CLIP("sitting-writing") },
    { url: NPC("male-05"), position: [0.9, Y, 2], rotationY: 0, motion: "walk", patrol: { axis: "z", range: 5 } },
    { url: NPC("female-08"), position: [4.5, Y, 10], rotationY: 2.4, motion: "idle", clip: CLIP("idle-talkingphone") },
    { url: NPC("female-08"), position: [SEATS.pupil[0] - 0.36, Y, SEATS.pupil[1]], rotationY: 0, motion: "idle", clip: CLIP("sitting-writing") }, // in the classroom, and in the hall
    { url: NPC("male-10"), position: [SEATS.guest[0], Y, SEATS.guest[1]], rotationY: 0, motion: "idle", clip: CLIP("sitting-idle") },
    // the expo: students browsing the stalls (rotationY 0 faces -z; π/2 faces -x)
    { url: NPC("male-15"), position: [6.5, Y, 24.6], rotationY: Math.PI / 2, motion: "talk" },
    { url: NPC("female-08"), position: [9.9, Y, 29.3], rotationY: -Math.PI / 2, motion: "idle" },
    { url: NPC("male-10"), position: [9.75, Y, 22.8], rotationY: -Math.PI / 2 + 0.3, motion: "idle" }, // at your stall
    // the canteen: the dai behind the counter, two friends at a table
    { url: NPC("male-32"), position: [-13.8, Y, 7.4], rotationY: -Math.PI / 2, motion: "idle" },
    { url: NPC("male-05"), position: [-10.3, Y, 10.15], rotationY: 0, motion: "idle", clip: CLIP("sitting-talking") },
    { url: NPC("female-09"), position: [-10.3, Y, 8.65], rotationY: Math.PI, motion: "idle", clip: CLIP("sitting-idle") },
    // the library: the librarian at her desk
    { url: NPC("female-31"), position: [-12.9, Y, 18.35], rotationY: 0, motion: "idle", clip: CLIP("sitting-writing") },
  ],
};
