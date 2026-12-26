import * as THREE from "three";
import { film } from "../engine/sequence";
import type { Character } from "../engine/characters";
import type { Hero, V3 } from "./types";
import { AMB_SUNRISE } from "./ambience";
import { CAMP, DESK, ROOM, STUDY_PROPS, TRAIL_START, campY, groundY, type buildBreak } from "./ch-break-scene";

// Chapter 5's scenes: the last evening at the desk before the walk, and first light at Api Base Camp. `set` is filled by build();
// if the seated copy of him failed to load, the desk is simply empty.
type World = Pick<ReturnType<typeof buildBreak>, "door" | "lamp" | "key" | "dawn" | "breathe">;
export const set: { world?: World; me?: Character; packed: boolean; time: number; coldAt: number } = { packed: false, time: 0, coldAt: -9 };
const ease = (u: number, a: number, b: number) => THREE.MathUtils.smoothstep(u, a, b);
const mix3 = (a: V3, b: V3, u: number) => a.map((v, i) => v + (b[i] - v) * u) as V3;
const v3 = (p: V3) => new THREE.Vector3(...p);
const [DX, DZ] = DESK, SEAT = DZ + 0.75, AWAY = ROOM.x + 6; // (his walking self waits outside the walls while the seated one acts)
const brow = (dy = -0.07): V3 => { const h = set.me?.headAt?.(new THREE.Vector3()); return h ? [h.x, h.y + dy, h.z] : [DX, 1.2, SEAT]; };
const at = ([x, y, z]: V3, dx = 0, dy = 0, dz = 0): V3 => [x + dx, y + dy, z + dz];
const { sheet, passport, folder, map } = STUDY_PROPS;
const seated = (h: Hero) => { h.at(AWAY, 0, 0); if (set.me) set.me.root.visible = true; };

/** The desk by lamplight, his face, the way he'll go; then the door, and the valley. */
export const GETTING_READY = film([
  {
    dur: 3.8, cam: [[ROOM.x + 1.45, 1.5, 1.45], [ROOM.x + 1.2, 1.45, 1.05]], look: [[ROOM.x - 0.45, 1.06, DZ], [ROOM.x - 0.35, 1.06, DZ]], fov: 40, blur: 0.25, fade: [1.4, 0],
    start: (h) => { seated(h); set.me?.face?.mood("focus"); set.me?.gaze?.(v3(at(sheet, 0, 0, 0.05))); h.sfx("tick", 0.5); },
  },
  { // from the papers up to him
    dur: 4.8, cam: [[DX + 0.6, 1.02, DZ - 0.3], [DX + 0.5, 1.08, DZ - 0.3]], look: (u) => mix3(at(folder, -0.14, 0.02, 0.05), brow(-0.09), ease(u, 0.12, 0.6)), fov: 36, ease: "none", blur: 0.8, shake: 0.25,
    start: () => { set.me?.gaze?.(v3(sheet)); set.me?.face?.mood("tired"); },
    play: (u) => { const m = set.me; if (u > 0.5) m?.gaze?.(v3([DX + 0.9, 1.2, DZ - 0.7])); if (u > 0.62) m?.face?.mood("calm"); },
  },
  { // the sheet, the passport, the folder: six months on one desk
    dur: 4, cam: [[DX - 0.24, 1.98, DZ + 0.42], [DX + 0.26, 1.9, DZ + 0.42]], look: [[DX - 0.2, 0.77, DZ + 0.1], [DX + 0.3, 0.77, DZ + 0.1]], fov: 27, ease: "both", blur: 0.3, shake: 0.2, // from straight above: his hands among them
    start: (h) => h.sfx("tick", 0.35), play: (u, _dt, h) => { if (u > 0.5 && u < 0.52) h.sfx("tick", 0.35); },
  },
  { // he looks up from it, the moon in the window behind him
    dur: 3, cam: [[DX + 1.15, 1.22, SEAT - 0.35], [DX + 1.02, 1.22, SEAT - 0.36]], look: () => brow(-0.05), fov: 30, blur: 0.7, shake: 0.25,
    start: () => { set.me?.gaze?.(v3(passport)); }, play: (u) => { if (u > 0.3) { set.me?.gaze?.(v3(map)); set.me?.face?.mood(u > 0.6 ? "warm" : "calm"); } },
  },
  { // the map over the desk, past his shoulder
    dur: 3.4, cam: [[DX + 0.12, 1.42, SEAT + 0.62], [DX - 0.12, 1.5, SEAT + 0.3]], look: [at(map, 0.3, -0.12, 0), at(map, 0.1, -0.04, 0)], fov: 34, blur: 0.35, focus: map,
  },
  { // the bag is packed; the lamp is off; the door
    dur: 4.4, cam: [[ROOM.x - 0.62, 1.12, -1.1], [ROOM.x - 0.5, 1.2, -0.75]], look: [[ROOM.x + 0.02, 1.2, 2], [ROOM.x + 0.02, 1.25, 2]], fov: 42, white: true, fade: [0, 1.1],
    start: (h) => { if (set.me) set.me.root.visible = false; set.packed = true; set.world?.lamp(null, 0); h.at(ROOM.x, 0.62, Math.PI); h.gaze(null); h.mood("calm"); h.sfx("click", 0.7); },
    play: (u, dt, h) => { set.world?.door(ease(u, 0.16, 0.5)); if (u > 0.16 && u < 0.18) h.sfx("door"); if (u > 0.5) h.walk(ROOM.x, 4, 0.9, dt); },
  },
  { // out of the white: the valley
    dur: 4.6, cam: [[1.9, 3.7, 20.5], [1.4, 2.7, 18.6]], look: [[-0.8, 11, -40], [-0.5, 5.4, -40]], fov: 44, white: true, fade: [1.3, 0], ease: "out",
    start: (h) => { set.world?.door(0); set.world?.lamp(); set.packed = false; h.at(0.2, 11.6, 0); h.gaze([0, 60, -400]); h.sfx("bird", 0.8); }, play: (_u, dt, h) => void h.walk(0.1, 7, 0.85, dt),
  },
  {
    dur: 3.2, cam: (u, h) => mix3([h.pos.x + 0.95, h.pos.y + 1.5, h.pos.z - 1.75], h.follow().pos, ease(u, 0.42, 1)), look: (u, h) => mix3(at(h.head().toArray() as V3, 0, -0.1, 0), h.follow().look, ease(u, 0.42, 1)), fov: [30, 58], ease: "none", blur: 0.4,
    start: (h) => { h.at(0.1, 9.4, 0); h.gaze([0, 40, -300]); h.mood("awe"); }, play: (u, dt, h) => { h.walk(TRAIL_START[0], TRAIL_START[1], 0.7, dt); if (u > 0.25) h.mood("happy"); if (u > 0.5) h.gaze(null); },
  },
], {
  opening: true, score: [[8.6, "thought", 0, 4], [23.2, "warm", 0, 4]],
  lines: [{ at: 4.6, for: 4.5, who: "You", text: "Six months. One test, one big decision." }, { at: 16, for: 5.5, who: "You", text: "Getting ready for the USA… but first, one long walk." }],
  finish: (h) => { set.packed = false; set.world?.door(0); set.world?.lamp(); if (set.me) { set.me.root.visible = false; set.me.gaze?.(null); } h.gaze(null); h.mood("calm"); h.at(TRAIL_START[0], TRAIL_START[1], 0); },
});

const REVEAL_FOV: [number, number] = [43, 38];
/** The edge of camp, past the flags: where he watches from. */
export const EDGE: [number, number] = [1.9, CAMP.z - 10];
export const WATCH: [number, number] = [2.2, CAMP.z - 5.5]; // where he is left after
const [EX, EZ] = EDGE, Y = campY, EY = groundY(EX, EZ);
/** The line between night and day on the mountain, u into its way down: from over the summit to the snow at his feet. */
export const dawnAt = (u: number) => THREE.MathUtils.lerp(186, Y - 8, u ** 0.8);
/** Where the camera looks at the mountain from behind him: on a narrow screen it turns toward him, so both stay in the picture. */
export const reveal = (u: number, aspect: number): { cam: V3; look: V3 } => ({ cam: mix3([EX - 0.9, EY + 1.5, EZ + 2.7], [EX - 1.05, EY + 1.62, EZ + 3.3], u), look: [EX + THREE.MathUtils.lerp(13, -11, Math.min(1, aspect / 1.6)), EY + 17 + u, EZ - 90] });
const screen = () => innerWidth / innerHeight;
const SKY: V3 = [EX - 0.6, EY + 28, EZ - 60];
const cold = (h: Hero) => { set.coldAt = set.time; set.world?.breathe(h.head(), h.yaw(), set.time); };
/** Before the sun: k 1 = stars, less = the sky already paling. */
const night = (h: Hero, k: number) => h.light("dusk", { az: 95, elev: -1.2, sun: 0x9fb4ee, si: 1.3, hemi: 1.1, fog: k > 0.6 ? 0x26355c : 0x4a5c8c, dens: 0.0009, exp: 1.15, night: k, blue: 0.9 });
export const SUNRISE = film([
  { // before dawn: two tents, one lantern, one person up
    dur: 5.4, cam: [[0.3, Y + 1.2, -210.4], [0.1, Y + 1.5, -212]], look: [[-0.6, Y + 3.8, -232], [-0.5, Y + 5, -232]], fov: 42, blur: 0.15, fade: [1.4, 0],
    start: (h) => { night(h, 0.86); set.world?.dawn(0, 0); set.world?.lamp([-3.9, Y + 0.7, CAMP.z + 1.8], 14); h.at(-1.7, CAMP.z + 3, 0); h.gaze(null); h.mood("tired"); h.sfx("flag", 0.8); },
    play: (_u, dt, h) => { h.walk(-1.8, EZ, 0.95, dt); cold(h); },
  },
  { // his face in the cold
    dur: 5, cam: [[EX + 0.62, EY + 1.56, EZ - 1.95], [EX + 0.5, EY + 1.57, EZ - 1.7]], look: (_u, h) => at(h.head().toArray() as V3, 0, -0.09, 0), fov: 27, blur: 0.85, shake: 0.4,
    start: (h) => { night(h, 0.7); h.at(EX, EZ + 0.9, 0); h.gaze([EX, EY + 1.1, EZ - 6]); h.sfx("breath", 0.8); },
    play: (u, dt, h) => { h.walk(EX, EZ, 0.6, dt); cold(h); if (u > 0.4) h.gaze(SKY); if (u > 0.45) h.mood("calm"); if (u > 0.62 && u < 0.63) h.sfx("breath", 0.7); },
  },
  { // what he came for: the light comes down the mountain
    dur: 8.4, cam: (u) => reveal(u, screen()).cam, look: (u) => reveal(u, screen()).look, fov: REVEAL_FOV, ease: "both", focus: 60,
    start: (h) => { night(h, 0.42); h.at(EX, EZ, 0); h.gaze(SKY); h.sfx("swell", 0.8); }, play: (u, _dt, h) => { set.world?.dawn(dawnAt(ease(u, 0.08, 1) * 0.72), ease(u, 0.04, 0.2)); cold(h); if (u > 0.2) h.mood("awe"); },
  },
  { // and reaches him
    dur: 5.4, cam: [[EX + 0.95, EY + 1.55, EZ - 1.5], [EX + 0.8, EY + 1.57, EZ - 1.3]], look: (_u, h) => at(h.head().toArray() as V3, 0, -0.08, 0), fov: 26, blur: 0.85, shake: 0.3,
    start: (h) => { night(h, 0.25); h.mood("awe"); h.gaze(SKY); },
    play: (u, _dt, h) => { const k = ease(u, 0.12, 0.62); set.world?.dawn(dawnAt(0.72 + 0.28 * k), 1); set.world?.key([EX + 2.2, EY + 2, EZ - 1.6], 16 * k); cold(h); if (u > 0.5) h.mood("warm"); if (u > 0.72) h.mood("proud"); if (u > 0.8 && u < 0.81) h.sfx("breath", 0.6); },
  },
  { // how small he is, and how far he got
    dur: 6.4, cam: [[7.4, Y + 1.7, -221.5], [9, Y + 4.6, -217]], look: [[0.4, Y + 4.6, -240], [-0.4, Y + 6.2, -250]], fov: 42, ease: "both", fade: [0, 0.5],
    start: (h) => { h.light("golden"); set.world?.dawn(0, 0); set.world?.key(null); set.world?.lamp(); h.at(EX, EZ, 0); h.gaze(SKY); h.npc(3)?.gaze?.(v3(SKY)); h.sfx("flag", 0.9); }, play: (_u, _dt, h) => cold(h),
  },
], {
  ambience: AMB_SUNRISE, score: [[10.2, "alone", 0, 2], [18.6, "full"]],
  finish: (h) => { h.light("golden"); set.world?.dawn(0, 0); set.world?.key(null); set.world?.lamp(); set.world?.breathe(null); h.npc(3)?.gaze?.(null); h.gaze(null); h.mood("proud"); h.at(WATCH[0], WATCH[1], 0); },
});
