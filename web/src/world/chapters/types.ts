import type { Vlog, Clip } from "../story/vlogs";
import type * as THREE from "three";
import type { Preset, TimeName } from "../engine/sky";
import type { DialogueLine, Interactable, Objective } from "../story/types";
import type { AmbienceSpec } from "../engine/ambience";
import type { Cue } from "../engine/score";
import type { MiniKind } from "../store";
import type { Era } from "../story/types";
import type { SfxName } from "../engine/sfx";
import type { Character } from "../engine/characters";
import type { MinimapSpec } from "../engine/minimap";

export interface NpcSpec {
  url: string;
  position: [number, number, number];
  rotationY: number;
  motion: "idle" | "talk" | "walk";
  tint?: Record<string, number>; // material name -> flat colour, so shared models look like different people
  elder?: boolean; // greeted with a namaste, not a wave (the two older models always are)
  patrol?: { axis: "z"; range: number };
  noHit?: boolean; // a punch never staggers this one (default false)
  clip?: string; // a looping clip from journey/clips/ (e.g. sitting-writing) played instead of `motion`
}

export type Moment = { title: string; sub?: string; image?: string; kind?: "graduation" | "launch" | "billboard" | "wall"; vlog?: Vlog | Vlog[]; photos?: { src: string; caption: string }[]; tag?: string; links?: { label: string; href: string; external?: boolean }[] }; // tag: a small label over the title (e.g. "Side quest found"); links: buttons to pages (the portfolio) // vlog: "▶ Watch the real vlog" button(s); photos: the owner's own, as 1-2 polaroids

export type V3 = [number, number, number];
/** One shot of a cutscene: where the camera is and looks (a point, a path, or a function of its progress 0..1), its lens and focus, and who does what. */
export interface Shot {
  dur: number;
  cam: V3 | V3[] | ((u: number, h: Hero) => V3);
  look: V3 | V3[] | ((u: number, h: Hero) => V3);
  fov?: number | [number, number]; // the lens, vertical degrees on a wide screen: 24 wide, 35 normal, 12 long (default 35)
  ease?: "both" | "in" | "out" | "none"; // how the move starts and stops (default both)
  shake?: number; // a hand holding the camera, 0..1
  blur?: number; focus?: number | V3 | "hero"; // how soft the rest is (0..1), and what is sharp (default: what the camera looks at)
  fade?: [number, number]; white?: boolean; // seconds up from black at the start, down to black at the end (white: a camera's flash)
  start?(h: Hero): void; // at the cut: put people in place
  play?(u: number, dt: number, h: Hero): void; // every frame of the shot
}
/** The player as an actor, while a cutscene made of shots runs. */
export interface Hero {
  pos: THREE.Vector3; // the feet
  head(): THREE.Vector3; // between the eyes
  yaw(): number;
  at(x: number, z: number, yaw?: number, y?: number): void; // stand there now (a cut); y: the ground's height on a set of its own, off the chapter's map
  walk(x: number, z: number, speed: number, dt: number): boolean; // a step toward a spot; true once there
  face(yaw: number, dt: number): void; // turn on the spot
  gaze(p: V3 | THREE.Vector3 | null): void; // look at it: the eyes first, then the head
  mood(m: import("../engine/face").Mood): void;
  nod(): void;
  wave?(k: number, kind?: "namaste"): void; // an arm up, waving, 0..1 (or palms together)
  pet?(k: number, at: THREE.Vector3): void; // down on one knee, a hand on that spot, 0..1
  wear?(c: Character): void; // the same person in other clothes (loaded beforehand), from here on
  talk(on: boolean): void; // the talking gestures
  clip?(c: Clip): void; // from here on, this piece of the real video in the corner
  npc(i: number): Character | undefined; // one of the chapter's people, by its place in `npcs`, to join the scene
  sfx(name: SfxName, gain?: number): void;
  light(name: TimeName, over?: Parameters<ChapterApi["setTime"]>[1]): void; // the scene's own time of day (the chapter calls api.restoreTime() afterwards)
  follow(): { pos: V3; look: V3 }; // where the walking camera would be: end a film there and play goes on without a cut
}

export type SequenceSpec = { opening?: boolean; /* the chapter's first scene: its name shows over it */ shots?: Shot[]; finish?(h: Hero): void; /* shots: directed shots instead of the one move along points; finish: once, at the end or on a skip */ points: [number, number, number][]; look: [number, number, number][]; duration: number; rec?: boolean; title?: string; lines?: { at: number; for?: number; who: string; text: string }[]; onFrame?(t01: number): void; hidePlayer?: boolean; hideWorld?: boolean; ambience?: AmbienceSpec; score?: Cue[]; /* where the game's tune comes in, and how (engine/score.ts); [] = no music at all */ clip?: Clip; group?: string; groupLabel?: string }; // groupLabel: the group-skip button's words ("Skip trip", "Skip intro"; default "Skip") // group: chained shots of one trip: "Skip trip" (or holding Esc) skips the rest of the group // clip: a muted picture-in-picture of the real vlog while it plays // hideWorld: an off-map scene: the NPCs, the chapter's statics (showWorld) and, unless it is made of shots, the player are hidden while it plays // hidePlayer: the avatar is hidden for this shot (e.g. it would stand in front of what the camera shows)

/** Someone the player can punch who may hit back (a chapter lists them live; game.ts runs engine/fight-back.ts on them and writes the fields below). */
export interface Fighter {
  id: string; x: number; z: number; yaw: number; // where it stands (the game moves it while it fights, unless `cop`)
  cop?: boolean; feisty?: boolean; down?: boolean; // down: knocked over / busy, the fight is dropped
  fight?: boolean; speed?: number; punch?: import("../engine/punch").PunchPose; // written by the game: take over steering; how fast it moves now; the swing pose to show
}

export interface ChapterApi {
  complete(objectiveId: string): void;
  moment(m: Moment): Promise<void>;
  sequence(s: SequenceSpec): Promise<void>;
  thought(text: string): void;
  dialogue(lines: DialogueLine[]): Promise<void>;
  setTime(name: TimeName, over?: Partial<Preset>): void; // over: this scene's own light in place of the chapter's
  restoreTime(p?: number): void; // p: a chapter with a moving day goes on from here in it (0..1). Back to the player's own time of day (their pause-menu pick, else the chapter's)
  miniGame(kind?: MiniKind): Promise<boolean>; // a mini game overlay (default: the lab PC's "square that jumps"): true if a level was cleared, false on Quit / Esc without one
  toast(text: string): void;
  setObjective?(text: string, optional?: string | null): void; // the objective lines for now (a stop off the objective list, e.g. Ch.7's lounge); the next complete() resets them
  snapshot?(): string | null; // a photo: the view as the camera sees it now, a small 4:3 JPEG data URL (null if it can't) // a short HUD note (e.g. "Found 2/5"), gone after a few seconds
  placePlayer(x: number, z: number, yaw?: number): void; // a cut: move the player (onto the ground there), turn them, snap the camera behind
  setMeter(m: { label: string; value: number } | null): void; // a small HUD meter (e.g. Confidence 0-100); null hides it
  sfx(name: SfxName, gain?: number): void; // a one-shot sound (a car horn, a bump)
  gauge(g: { speed: number; rpm: number; redline: number; gear: string; health?: number } | null): void; // the speedometer, tachometer and gear (speed in m/s; the HUD shows mph or km/h)
  wanted(stars: number, searching: boolean): void; // the wanted stars in the HUD (0 hides them; searching: they blink)
}

/** A vehicle's controls this frame (all zero while a cutscene, card or dialogue holds the screen). */
export type DriveInput = { throttle: number; steer: number; brake: boolean; horn: boolean; cam?: boolean; shiftUp?: boolean; shiftDown?: boolean; manual?: boolean; touch?: boolean }; // touch: a phone (more steering assist)
/** While the player rides: where they sit (hidden), the way the car faces, the chase camera, the speed (the engine's pitch). */
export type DriveView = { seat: THREE.Vector3; yaw: number; cam: THREE.Vector3; look: THREE.Vector3; speed: number; fov?: number; rpm?: number; load?: number; screech?: number; snap?: boolean; scooter?: boolean; sit?: boolean }; // scooter: a two-wheeler (its own help line: no handbrake, camera or gearbox) // fov: wider at speed; rpm/load: the engine's sound; screech 0..1: tyres; snap: the camera sits exactly there (the hood cam)

export interface ChapterScene {
  id: number;
  time: TimeName;
  sky?: Partial<Record<TimeName, Partial<Preset>>>; // this chapter's own fog / exposure / light per time of day
  build(scene: THREE.Scene): Promise<void>;
  spawn: THREE.Vector3;
  spawnYaw?: number; // which way you start facing (0 = -z, π/2 = -x)
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  interactables: Interactable[];
  people?(): Character[]; // the chapter's own cast you can talk to (npcs are known anyway): he turns to them, they answer
  objectives: Objective[];
  npcs: NpcSpec[];
  fighters?(): Fighter[]; // opt in to fighting back (Ch.8 only): the people the punch can reach and who answer it
  onFightHit?(kind: "punch" | "shove" | "tackle", f: Fighter): void; // it landed on the player (a tackle: the chapter raises the wanted level)
  colliders?: THREE.Box3[]; // static wall boxes the camera must not pass through
  day?: { minutes: number; at(p: number): Preset }; // a moving day: how long it takes, its light at p (0..1); it runs while you play and the pause menu's time of day is Auto
  setLamps?(level: number): void; // 0 = lamps off (day), 1 = fully lit (dusk)
  update?(t: number, dt: number, player?: THREE.Vector3): void; // per-frame scenery, e.g. fluttering flags; player: where the player stands
  showWorld?(visible: boolean): void;
  markerTarget?(objectiveId: string): [number, number, number] | null | undefined; // point the marker somewhere else for now (undefined: the objective's own target) // hide / show the chapter's own statics around a hideWorld (off-map) shot
  onInteract?(id: string, api: ChapterApi): boolean | void; // return true = handled: skips the default dialogue/complete
  groundY?(x: number, z: number): number; // feet height at a spot; defaults to spawn.y (the follow camera also stays above it)
  ambience?: AmbienceSpec; // its sound: beds, spots, music, footstep surfaces (chapters/ambience.ts)
  ambientClip?(player: THREE.Vector3): Clip | null; // a screen in the world playing the real vlog: its muted clip (in the corner) while this returns one; nothing loads otherwise
  bag?(x: number, z: number): boolean; // is the backpack on, here? (default: no: offices, cars, home)
  era?: Era; // the player's avatar here, if not CHAPTERS[id].era (e.g. the hoodie in Ch.8's Maryland)
  drive?(dt: number, ctl: DriveInput, api: ChapterApi): DriveView | null; // a vehicle: called every frame; while it returns a view, the player rides
  minimap?: MinimapSpec; // a small round map in the corner
  staminaDrain?: number; // how fast a sprint tires you (1: sea level; more at altitude)
  siren?(): number;
  ao?: boolean; // ambient occlusion (default on); off for a big open world (it doubles the draw calls) // police near (0..1): the siren's level
  shot?(player: THREE.Vector3): { pos: THREE.Vector3; look: THREE.Vector3; cut?: number } | null; // a held camera (e.g. an over-the-shoulder interview): while it returns one, the camera eases there instead of following (cut: a shot's number; a new number cuts to it, and walls don't push it)
  constrain?(p: THREE.Vector3): void; // keeps the body on the chapter's walkable area (e.g. a trail); runs after the walls, before groundY
}
