import * as THREE from "three";
import { film } from "../engine/sequence";
import type { Character } from "../engine/characters";
import type { Hero, V3 } from "./types";
import { AMB_DUSK } from "./ambience";
import { BILLBOARD, DOOR_Z, FRONT_E, FRONT_W, KERB_E, KERB_W, OFFICE, type buildStudio } from "./ch3-scene";

// Chapter 3's scenes: his first morning at the studio, and the evening the sign goes on. `street` is filled by build(); whoever
// failed to load is simply not there.
const IX1 = OFFICE.x + OFFICE.w / 2, GAP = DOOR_Z + 0.45; // the open leaf of the glass door
export const START = { x: -2.2, z: 2.8 }; // where play starts: by the windows, the desks ahead on the left
type Studio = Pick<ReturnType<typeof buildStudio>, "door" | "sign" | "key">;
export type Passer = { c: Character; x: number; z: number; dir: 1 | -1 };
export const street: { studio?: Studio; people: (Passer | undefined)[]; rider?: { g: THREE.Group; c: Character } } = { people: [] };
export const PACE = 1.15; // the passers-by (m/s)
export const PEOPLE = [ // on the pavements: the far one under the sign, the near one past the studio's door
  { name: "male-15", x: KERB_E + 1, z: -13, dir: 1 }, { name: "female-31", x: FRONT_E - 1, z: 5, dir: -1 },
  { name: "female-08", x: KERB_W - 0.7, z: 8.5, dir: -1 }, { name: "male-10", x: KERB_E + 1.7, z: -4, dir: 1 },
] as const;

/** The street at `t` seconds into a scene: people walk, one motorbike comes by (its lamp towards us) at `bike` seconds. */
function traffic(t: number, bike = 1e9) {
  street.people.forEach((p) => { if (p) { p.c.root.visible = true; p.c.root.position.z = p.z + p.dir * PACE * t; } });
  const g = street.rider?.g; if (g) { g.visible = t > bike && t < bike + 8; g.position.set(7.7, 0.02, -46 + (t - bike) * 9.5); }
}
export const empty = () => { street.people.forEach((p) => { if (p) p.c.root.visible = false; }); if (street.rider) street.rider.g.visible = false; };
const ease = (u: number, a: number, b: number) => THREE.MathUtils.smoothstep(u, a, b);
const mix3 = (a: V3, b: V3, u: number) => a.map((v, i) => v + (b[i] - v) * u) as V3;
const brow = (h: Hero, dy = -0.09): V3 => { const e = h.head(); return [e.x, e.y + dy, e.z]; };

/** Morning: up the street, the studio's name over the door, in. */
export const FIRST_DESK = film([
  {
    dur: 4.2, cam: [[8.7, 3.3, 10.2], [8.1, 2.5, 8.2]], look: [[0.2, 2.9, -4], [0.1, 2.5, -3]], fov: 35, fade: [1.5, 0],
    start: (h) => { h.at(1.1, 5.4, 0); h.sfx("horn", 0.6); }, play: (u, dt, h) => { traffic(u * 4.2); h.walk(1.1, -4, 1.2, dt); },
  },
  {
    dur: 4, cam: (_u, h) => [h.pos.x + 0.75, 1.52, h.pos.z - 1.35], look: (_u, h) => [h.pos.x - 0.05, h.head().y - 0.1, h.pos.z], fov: 26, ease: "none", blur: 0.9, shake: 0.6,
    start: (h) => { h.at(1.1, 2.6, 0); h.mood("worried"); h.gaze([1, 1.6, -12]); },
    play: (u, dt, h) => { traffic(4.2 + u * 4); h.walk(1.1, -3, u < 0.6 ? 1.05 : 0.6, dt); if (u > 0.28) h.gaze([FRONT_W + 0.3, 3.4, DOOR_Z + 2.3]); if (u > 0.45) h.mood("awe"); if (u > 0.78) { h.gaze([-1, 1.5, DOOR_Z]); h.mood("warm"); } },
  },
  {
    dur: 3.4, cam: [[-5.9, 1.46, -1.5], [-5.6, 1.46, -1.6]], look: [[-1.2, 1.34, -2.5], [-1.6, 1.34, -2.4]], fov: 28, blur: 0.35, focus: "hero",
    start: (h) => { empty(); h.at(1.1, GAP, Math.PI / 2); h.gaze(null); h.sfx("door"); }, play: (u, dt, h) => { street.studio?.door(ease(u, 0, 0.2) - ease(u, 0.66, 0.95)); if (u > 0.1) h.walk(-2.3, GAP + 0.15, 1.2, dt); if (u > 0.6) h.gaze([-6, 1.3, 1]); },
  },
  {
    dur: 3, cam: (u, h) => mix3([h.pos.x + 0.62, 1.55, h.pos.z + 1.5], h.follow().pos, u), look: (u, h) => mix3([h.pos.x - 1.4, 1.2, h.pos.z - 4], h.follow().look, u), fov: [36, 58],
    start: (h) => { street.studio?.door(0); h.at(START.x, START.z + 1.5, 0); h.gaze(null); h.mood("happy"); }, play: (_u, dt, h) => void h.walk(START.x, START.z, 1.05, dt),
  },
], { opening: true, score: [[4, "thought", 0, 4]], lines: [{ at: 9.4, for: 4.2, who: "You", text: "Maitidevi. My first real desk at a real studio." }], finish: (h) => { empty(); street.studio?.door(0); h.at(START.x, START.z, 0); } });

/** Evening: out of the door, tired. A light he doesn't expect; the sign; his face; and how small he is under it. */
const S: V3 = [1.35, 0.15, DOOR_Z + 0.35], SIGN: V3 = [S[0] + 7, 4.6, BILLBOARD.z]; // (toward the sign, but no higher than a neck bends comfortably)
const flicker = (t: number) => t < 0 ? 0 : t < 0.1 ? 0.8 : t < 0.34 ? 0.05 : t < 0.42 ? 0.6 : t < 0.8 ? 0.1 : Math.min(1, 0.35 + (t - 0.8) * 1.6); // tubes catching
const lit = (t: number, face = true) => { const k = flicker(t); street.studio?.sign(k); if (face) street.studio?.key([S[0] + 1.9, 3.1, S[2] - 0.5], 0.4 + 9 * k); };
const tall = () => innerWidth < innerHeight;
export const SIGN_ON = film([
  {
    dur: 4.4, cam: [[9.6, 1.5, 3.4], [9.1, 1.5, 3]], look: [[0.4, 1.75, -2.7], [0.6, 1.65, -2.7]], fov: 27, blur: 0.25, focus: "hero", fade: [0.7, 0],
    start: (h) => { h.light("dusk", { hemi: 1.15, exp: 1.12 }); h.at(-1.9, GAP, -Math.PI / 2); h.mood("tired"); h.gaze(null); street.studio?.sign(0); h.sfx("door"); },
    play: (u, dt, h) => { street.studio?.sign(0); traffic(u * 4.4); street.studio?.door(ease(u, 0.02, 0.2) - ease(u, 0.62, 0.86)); if (u > 0.1) h.walk(S[0], S[2], 0.92, dt); },
  },
  {
    dur: 5, cam: (_u, h) => [h.pos.x + 0.42, 1.5, h.pos.z - 1.5], look: (_u, h) => brow(h), fov: 26, ease: "none", blur: 0.9, shake: 0.35,
    start: (h) => { h.at(S[0], S[2], 0); h.mood("tired"); h.gaze([S[0], 0.7, S[2] - 2.4]); },
    play: (u, dt, h) => { const t = u * 5 - 1.7; traffic(4.4 + u * 5); lit(t); if (t > 0 && t < 0.05) h.sfx("click", 1.2); if (t > 0.25) { h.mood("calm"); h.gaze([S[0] + 5, 3, S[2] - 3]); } if (t > 1.1) { h.gaze(SIGN); h.face(-1.15, dt * 0.5); h.mood("awe"); } },
  },
  {
    dur: 4.2, cam: (u) => [S[0] - 1.25 + 0.2 * u, 1.16, S[2] + 0.62], look: [[8.6, 8.3, DOOR_Z - 0.6], [9.2, 9.2, DOOR_Z - 0.6]], fov: 52, blur: 0.12,
    start: (h) => { h.at(S[0], S[2], -Math.PI / 2); h.gaze(SIGN); h.sfx("swell", 0.7); }, play: (u) => { traffic(9.4 + u * 4.2); street.studio?.sign(1); street.studio?.key(null); },
  },
  {
    dur: 4.4, cam: (_u, h) => [h.pos.x + 1.5, 1.58, h.pos.z - 0.5], look: (_u, h) => brow(h, -0.06), fov: 25, ease: "none", blur: 0.95, shake: 0.25,
    start: (h) => { h.at(S[0], S[2], -Math.PI / 2); h.gaze(SIGN); h.mood("awe"); },
    play: (u, _dt, h) => { traffic(13.6 + u * 4.4); lit(9); if (u > 0.3) h.mood("warm"); if (u > 0.62) h.mood("proud"); }, // the smile comes slowly
  },
  {
    dur: 6, fov: 71, // the whole street, him small under his sign; on an upright phone aimed between the two, to hold both
    cam: (u) => (tall() ? [0.5, 0.9 + 0.2 * u, 4.4 + 0.7 * u] : [0.6 - 0.2 * u, 0.9 + 0.25 * u, 5.6 + 0.8 * u]), look: (u) => (tall() ? [4.2, 4.4 + 0.2 * u, -2.5] : [6.3 - 0.2 * u, 5.7 + 0.2 * u, -2.5 + 0.8 * u]), ease: "none", fade: [0, 1.4],
    start: (h) => { street.studio?.key(null); h.at(S[0], S[2], -Math.PI / 2); h.gaze(SIGN); }, play: (u) => traffic(8 + u * 6, 8.2), // (she passes him early on, not knowing)
  },
], {
  ambience: AMB_DUSK, score: [[9.2, "full"]], lines: [{ at: 14.4, for: 4.2, who: "You", text: "Super World Saga. My game, lit up over Maitidevi." }],
  finish: (h) => { empty(); street.studio?.door(0); street.studio?.key(null); street.studio?.sign(1); h.at(IX1 - 0.8, DOOR_Z, -Math.PI / 2); },
});
