import * as THREE from "three";
import { film } from "../engine/sequence";
import type { Character } from "../engine/characters";
import type { DialogueLine } from "../story/types";
import type { Hero, V3 } from "./types";
import { AMB_LAUNCH } from "./ambience";
import type { Yeti } from "./ch6-yeti";
import { DESK_X, ROW_B, SAT0, SCREEN, YETI_END, YETI_START, Y, type buildStudio } from "./ch6-scene";

// Chapter 6's scenes: a long evening in a grey studio, the visitor from the screen, and the colour coming back from where he
// stands. `set` is filled by build(); whoever failed to load is simply not there.
type Studio = Pick<ReturnType<typeof buildStudio>, "setSaturation" | "wave" | "dim" | "key" | "figure" | "ripple" | "flakes" | "shape" | "setGlow">;
export const set: { studio?: Studio; yeti?: Character; fur?: Yeti | null; me?: Character } = {};
const ease = (u: number, a: number, b: number) => THREE.MathUtils.smoothstep(u, a, b), { lerp } = THREE.MathUtils;
const mix3 = (a: V3, b: V3, u: number) => a.map((v, i) => v + (b[i] - v) * u) as V3;
const v3 = (p: V3) => new THREE.Vector3(...p);
const once = (u: number, dt: number, dur: number, at: number) => u >= at && u - dt / dur < at; // the one frame in which `at` is passed
const tall = () => innerWidth < innerHeight; // an upright phone: past his shoulder rather than beside him
const brow = (h: Hero, dy = -0.07): V3 => { const e = h.head(); return [e.x, e.y + dy, e.z]; };

// ---------- the opening ----------
/** His own desk: by the windows, facing the big screen at the far end. */
export const SEAT: V3 = [DESK_X[1], Y, ROW_B + 0.75];
export const START = { x: 0, z: 0.8 };
const AWAY = 16, WALL: V3 = [0.3, 1.6, SCREEN.z]; // (his walking self waits outside the walls while the seated one acts)
const face = (dy = -0.06): V3 => { const h = set.me?.headAt?.(new THREE.Vector3()); return h ? [h.x, h.y + dy, h.z] : [SEAT[0], 1.2, SEAT[2]]; };
const seated = (h: Hero) => { h.at(AWAY, 0, 0); if (set.me) set.me.root.visible = true; set.studio?.dim(0.5); };
const MONITOR: V3 = [SEAT[0], 1.3, ROW_B + 0.12];

/** The last hour of a long day: everything is grey, and something in the big screen flickers. */
export const LATE = film([
  {
    dur: 4.8, cam: [[6.1, 3.05, -4.5], [5.2, 2.75, -3.7]], look: [[-1.4, 0.9, 1.4], [-1.8, 0.95, 1.9]], fov: 46, fade: [1.5, 0],
    start: (h) => { seated(h); set.studio?.key(MONITOR, 1.1, 0xbcd4ff); set.me?.face?.mood("tired"); set.me?.gaze?.(v3([SEAT[0] - 0.25, 1, ROW_B - 0.2])); },
    play: (u, dt, h) => { for (const t of [0.3, 0.36, 0.47, 0.62, 0.68, 0.8]) if (once(u, dt, 4.8, t)) h.sfx("tick", 0.22); },
  },
  { // over his shoulder: pages waiting for colour
    dur: 3.8, cam: [[SEAT[0] + 0.72, 1.5, SEAT[2] + 0.62], [SEAT[0] + 0.5, 1.46, SEAT[2] + 0.45]], look: [[SEAT[0] - 0.12, 1.06, ROW_B - 0.2], [SEAT[0] - 0.16, 1.05, ROW_B - 0.2]], fov: 38, blur: 0.4, focus: [SEAT[0] - 0.2, 1.05, ROW_B - 0.2],
    play: (u, dt, h) => { for (const t of [0.1, 0.18, 0.5, 0.58, 0.63]) if (once(u, dt, 3.8, t)) h.sfx("tick", 0.4); },
  },
  { // his face in the light of it; then the light changes
    dur: 4.8, cam: [[SEAT[0] + 1.0, 1.24, SEAT[2] - 0.72], [SEAT[0] + 0.86, 1.25, SEAT[2] - 0.7]], look: () => face(-0.05), fov: 28, ease: "none", blur: 0.85, shake: 0.25,
    start: () => { set.studio?.key(MONITOR, 1.6, 0xbcd4ff); set.me?.face?.mood("tired"); },
    play: (u, dt, h) => {
      const f = u > 0.6 && u < 0.72 ? (Math.sin(u * 260) > 0 ? 1 : 0.2) : 1; set.studio?.setGlow(f); set.studio?.key(MONITOR, 1.6 * (0.55 + 0.45 * f), 0xbcd4ff);
      if (once(u, dt, 4.8, 0.3)) h.sfx("breath", 0.6); if (once(u, dt, 4.8, 0.6)) h.sfx("shift", 0.4);
      if (u > 0.66) { set.me?.gaze?.(v3(WALL)); set.me?.face?.mood("calm"); }
    },
  },
  { // what he looks at: a village with no colour, very big, very still
    dur: 3.6, cam: [[SEAT[0] - 0.42, 1.52, SEAT[2] + 1.05], [SEAT[0] - 0.2, 1.5, SEAT[2] + 0.62]], look: [WALL, [0.6, 1.6, SCREEN.z]], fov: [37, 32], blur: 0.35, focus: WALL,
    play: (u, dt) => { set.studio?.setGlow(u > 0.55 && u < 0.62 ? 0.35 : 1); if (once(u, dt, 3.6, 0.55)) set.studio?.setGlow(0.3); },
  },
  {
    dur: 3, cam: (u, h) => mix3([1.75, 1.35, 2.7], h.follow().pos, u), look: (u, h) => mix3([-0.1, 1.45, -1.2], h.follow().look, u), fov: [40, 58],
    start: (h) => { if (set.me) set.me.root.visible = false; set.studio?.dim(1); set.studio?.key(null); h.at(START.x, START.z + 1.6, 0); h.mood("calm"); h.gaze(null); }, play: (_u, dt, h) => { h.walk(START.x, START.z, 0.9, dt); },
  },
], {
  opening: true, score: [], lines: [{ at: 9.6, for: 4, who: "You", text: "Baneshwor. New studio, bigger dreams." }],
  finish: (h) => { if (set.me) set.me.root.visible = false; set.studio?.dim(1); set.studio?.key(null); set.studio?.setGlow(1); h.gaze(null); h.at(START.x, START.z, 0); },
});

// ---------- the arrival ----------
/** Where you stand when he steps out, and which way you face. */
export const STAND: V3 = [0.95, Y, -1.75];
const FACING = Math.atan2(-(YETI_END[0] - STAND[0]), -(YETI_END[2] - STAND[2])), GLASS = SCREEN.z, HAND: V3 = [1.6, 1.5, GLASS + 0.6];
const across = (x: number) => (x - SCREEN.x) / SCREEN.w + 0.5;
/** He comes down through the painted snow: 0 far off by the mountains, 1 right behind the glass (across, feet, metres tall). */
export const figureAt = (u: number): [number, number, number] => { const k = u ** 1.5; return [lerp(0.6, across(YETI_START[0]), Math.sqrt(k)), lerp(0.225, 0.01, k), lerp(0.24, 2.55, k)]; };
const step = (z: number, v: number, dt: number) => { const c = set.yeti; if (!c) return true; const p = c.root.position, d = z - p.z, k = Math.min(Math.abs(d), v * dt); p.z += Math.sign(d) * k; c.play(Math.abs(d) > 0.02 ? "walk" : "idle"); return Math.abs(d) <= 0.02; };
const yetiEyes = (): V3 => (set.fur ? (set.fur.eyes(new THREE.Vector3()).toArray() as V3) : [YETI_END[0], 2.3, YETI_END[2]]);
let rang = 0;

/** Something small and white moves in the painting. It walks up to the glass, and does not stop there. */
export const INTRO = film([
  { // the screen, past him
    dur: 4, cam: (_u, h) => (tall() ? [h.pos.x - 0.5, 1.72, h.pos.z + 2.3] : [h.pos.x + 1.15, 1.36, h.pos.z + 1.75]), look: [[0.9, 1.5, GLASS], [1.35, 1.42, GLASS]], fov: [46, 38], ease: "none", blur: 0.3, focus: [1.4, 1.2, GLASS], shake: 0.3,
    start: (h) => { rang = 0; if (set.yeti) { set.yeti.root.visible = false; set.yeti.root.position.set(...YETI_START); set.yeti.root.rotation.y = Math.PI; } set.studio?.dim(0.55); h.at(0.45, -0.4, FACING); h.mood("calm"); h.gaze([1.3, 1.2, GLASS]); },
    play: (u, dt, h) => { h.walk(STAND[0], STAND[2], 0.55, dt); set.studio?.figure(...figureAt(0.32 * ease(u, 0.2, 1))); set.studio?.setGlow(1 + 0.12 * Math.sin(u * 40) * ease(u, 0.3, 0.5)); if (once(u, dt, 4, 0.42)) h.sfx("crunch", 0.14); if (once(u, dt, 4, 0.62)) h.sfx("crunch", 0.18); if (once(u, dt, 4, 0.82)) h.sfx("crunch", 0.24); },
  },
  { // he has seen it
    dur: 3, cam: (u, h) => [h.pos.x + 0.62 - 0.08 * u, 1.62, h.pos.z - 1.2 + 0.1 * u], look: (_u, h) => brow(h, -0.05), fov: 26, ease: "none", blur: 0.9, shake: 0.35,
    start: (h) => { h.at(STAND[0], STAND[2], FACING); h.mood("focus"); h.gaze([1.5, 1.3, GLASS]); set.studio?.key([1.7, 1.7, -3.2], 1.5, 0xcfe2ff); },
    play: (u, dt, h) => { set.studio?.figure(...figureAt(0.32 + 0.3 * u)); set.studio?.key([1.7, 1.7, -3.2], 1.5 + u * 0.8, 0xcfe2ff); if (u > 0.45) h.mood("worried"); h.gaze([1.6, 1.3 + 0.5 * u, GLASS]); if (once(u, dt, 3, 0.25) || once(u, dt, 3, 0.7)) h.sfx("crunch", 0.32); },
  },
  { // up to the glass; a hand on it; a hand through it
    dur: 4.6, cam: [[0.62, 1.5, -3.1], [0.86, 1.52, -3.35]], look: [[1.95, 1.45, GLASS], [1.8, 1.55, GLASS]], fov: 42, ease: "none", blur: 0.35, focus: [1.8, 1.5, GLASS], shake: 0.3,
    start: () => { const f = set.fur; if (f) { f.reach = v3(HAND); f.reachK = 1; f.look = null; f.stoop = 0; } },
    play: (u, dt, h) => {
      const near = ease(u, 0, 0.34), out = ease(u, 0.52, 0.8), c = set.yeti, tap = u * 4.6 - 1.95; set.studio?.figure(...figureAt(0.62 + 0.38 * near));
      if (c) { c.root.visible = u > 0.45; c.root.position.set(YETI_START[0], Y, YETI_START[2] - 0.75 * (1 - out)); }
      if (tap > 0) set.studio?.ripple(HAND[0], HAND[1], tap, 1.1 * Math.exp(-tap * 0.5)); set.studio?.setGlow(1 + 0.9 * Math.max(0, 1 - Math.abs(tap) * 2) + 0.4 * out);
      if (once(u, dt, 4.6, 0.12) || once(u, dt, 4.6, 0.28)) h.sfx("crunch", 0.45); if (once(u, dt, 4.6, 0.424)) { h.sfx("boom", 0.4); h.sfx("chime", 0.5); } if (once(u, dt, 4.6, 0.6)) h.sfx("whoosh", 0.35);
    },
  },
  { // his side of it: he steps back
    dur: 2.4, cam: [[2.42, 1.72, -5.3], [2.38, 1.72, -5.26]], look: (_u, h) => { const b = brow(h, -0.12); return [b[0] + 0.22, b[1], b[2]]; }, fov: 20, ease: "none", blur: 0.6, focus: "hero", shake: 0.7,
    start: (h) => { h.mood("awe"); h.gaze(HAND); h.sfx("breath", 0.9); }, play: (u, dt, h) => { const k = ease(u, 0.12, 0.5) * 0.38; h.at(STAND[0] + 0.18 * k, STAND[2] + k, FACING); h.gaze([1.8, 1.7 + 0.5 * u, GLASS + 0.6]); if (once(u, dt, 2.4, 0.2)) h.sfx("thunk", 0.35); },
  },
  { // under the frame, and through, with the weather of the place he came from
    dur: 5, cam: [[-1.55, 0.82, -2.35], [-1.3, 0.95, -2.2]], look: [[1.5, 1.35, -4.5], [1.5, 1.45, -3.9]], fov: 47, ease: "none", blur: 0.25, focus: [2, 1.5, -4.4], shake: 0.45,
    start: (h) => { h.at(STAND[0] + 0.07, STAND[2] + 0.38, FACING); set.studio?.key([2.1, 2.4, -4.9], 2.6, 0xdceaff); },
    play: (u, dt, h) => {
      const c = set.yeti, f = set.fur, t = u * 5; if (c) { c.root.visible = true; step(YETI_END[2], u < 0.12 ? 0.35 : 0.72, dt); }
      if (f) { const z = c?.root.position.z ?? 0; f.stoop = 1.15 * (1 - ease(z, GLASS + 0.25, YETI_END[2] - 0.35)); f.reachK = 1 - ease(u, 0.1, 0.4); f.look = v3([1.2, 1.2, 0.5]); }
      set.studio?.figure(u > 0.1 ? null : 1); set.studio?.ripple(YETI_START[0], 1.5, t, 1.7 * Math.exp(-t * 0.55)); set.studio?.setGlow(1.5 - 0.5 * ease(u, 0.3, 0.8) + 0.7 * Math.exp(-(((t - 0.7) / 0.5) ** 2))); set.studio?.flakes("snow", [YETI_START[0], 0, GLASS + 0.05], t);
      if (once(u, dt, 5, 0.04)) { h.sfx("whoosh", 0.8); h.sfx("swell", 0.5); } const beat = Math.floor(t / 0.85); if (beat !== rang && u < 0.62) { rang = beat; h.sfx("thunk", 0.7); } if (u > 0.4) h.gaze([2.1, 2.2, YETI_END[2]]);
    },
  },
  { // a face
    dur: 4.2, cam: (u) => { const e = yetiEyes(); return [YETI_END[0] - 0.5 + 0.06 * u, e[1] - 0.22, YETI_END[2] + 1.62 - 0.1 * u]; }, look: () => { const e = yetiEyes(); return [YETI_END[0] - 0.02, e[1] - 0.06, e[2] - 0.2]; }, fov: 31, ease: "none", blur: 0.8, shake: 0.2,
    start: () => { const c = set.yeti, f = set.fur; if (c) { c.root.visible = true; c.root.position.set(...YETI_END); c.play("idle"); } if (f) { f.stoop = 0; f.reach = null; f.reachK = 0; f.brow = 0.6; f.smile = 0; } set.studio?.key([1.0, 2.5, -2.3], 2.2, 0xfff0dc); },
    play: (u, dt, h) => { const f = set.fur; if (f) { f.look = v3(u < 0.26 ? [-1.5, 2.9, 0] : u < 0.5 ? [4.5, 1.9, -1] : [h.pos.x, 1.62, h.pos.z]); f.brow = u > 0.5 ? 1 : 0.5; f.smile = ease(u, 0.66, 0.9) * 0.9; } set.studio?.flakes("snow", [YETI_START[0], 0, GLASS + 0.05], 5 + u * 4.2); if (once(u, dt, 4.2, 0.56)) h.sfx("hoo", 0.6); },
  },
  { // and from up there: one designer, very small, starting to smile
    dur: 3.4, cam: [[1.36, 2.46, -4.75], [1.32, 2.4, -4.62]], look: (_u, h) => { const b = brow(h, -0.2); return [b[0] + 0.26, b[1], b[2]]; }, fov: 25, ease: "none", blur: 0.6, focus: "hero", shake: 0.2,
    start: (h) => { h.mood("awe"); h.gaze(yetiEyes()); set.studio?.key([1.7, 2.1, -3], 1.6, 0xdceaff); set.studio?.flakes("snow", [0, 0, 0], -1); }, play: (u, dt, h) => { h.gaze([2.1, 2.2, YETI_END[2]]); if (once(u, dt, 3.4, 0.34)) h.sfx("breath", 0.6); if (u > 0.5) h.mood("warm"); },
  },
], {
  score: [[22.4, "thought", 0, 4]], // nothing, until he smiles
  finish: (h) => {
    const s = set.studio, c = set.yeti, f = set.fur; s?.figure(null); s?.ripple(0, 0, 0, 0); s?.setGlow(1); s?.dim(1); s?.key(null); s?.flakes("snow", [0, 0, 0], -1);
    if (c) { c.root.visible = true; c.root.position.set(...YETI_END); c.root.rotation.y = Math.PI; c.play("idle"); } if (f) { f.stoop = 0; f.reach = null; f.reachK = 0; f.smile = 0.5; f.brow = 0.3; }
    h.at(STAND[0] + 0.07, STAND[2] + 0.38, FACING); h.gaze(null); h.mood("warm");
  },
});

const says = (on: boolean) => () => { if (set.fur) { set.fur.talking = on; if (on) set.fur.smile = 0.45; } set.yeti?.play(on ? "talk" : "idle"); };
/** Three lines between someone 2.6 m tall and someone who has had a long day. */
export const TALK: DialogueLine[] = [
  { who: "Yeti", text: "Namaste! My village lost all its colours.", shot: { cam: [0.42, 1.68, -0.35], look: [1.98, 2.02, -3.9], fov: 37, blur: 0.5, at: [2.1, 2.2, -3.8], on: says(true) } },
  { who: "Yeti", text: "Can you find my three shapes? They're hiding in your office.", shot: { cam: [1.35, 1.72, -2.35], look: [2.08, 2.2, -3.95], fov: 36, blur: 0.7, at: [2.1, 2.2, -3.8], on: says(true) } },
  { who: "You", text: "A yeti. In the office. Sure, why not.", shot: { cam: [1.72, 1.74, -2.62], look: [1.0, 1.57, -1.37], fov: 31, blur: 0.8, at: [2.1, 2.2, -3.8], on: says(false) } },
];

// ---------- the launch ----------
const YOU: V3 = [0.12, Y, -2.95]; export const BESIDE: V3 = [-1.2, Y, -3.05];
const SLOT: V3[] = [[-0.55, 1.75, GLASS + 0.1], [0.15, 1.75, GLASS + 0.1], [0.85, 1.75, GLASS + 0.1]];
/** How far the colour has come from him, in metres, t seconds after it starts: slowly at first, then the whole room (15 m) is in it. */
export const reachAt = (t: number) => (t <= 0 ? 0 : 0.35 + 0.35 * t + 0.62 * t * t);
const hangs = (k: number, t: number): V3 => [YOU[0] + (k - 1) * 0.24, 1.0 + 0.4 * ease(t, k * 0.35, 1.5 + k * 0.35) + 0.02 * Math.sin(t * 2 + k), YOU[2] - 0.42 - 0.12 * ease(t, 0, 2)];
const both = (h: Hero) => { h.at(YOU[0], YOU[2], 0); const c = set.yeti; if (c) { c.root.visible = true; c.root.position.set(...BESIDE); c.root.rotation.y = 0; c.play("idle"); } if (set.fur) { set.fur.talking = false; set.fur.reach = null; set.fur.reachK = 0; set.fur.flat = false; } };
const wave = (t: number, r = reachAt(t)) => { set.studio?.wave(YOU[0], YOU[2], r); set.studio?.flakes("paint", [YOU[0], 1.1, YOU[2]], t); };

/** Three shapes go back into the screen; for a second nothing happens; then the colour starts with him. */
export const LAUNCH = film([
  { // the two of them, lit by a grey village
    dur: 4.6, cam: [[-0.42, 1.52, -5.02], [-0.44, 1.56, -4.86]], look: [[-0.5, 1.66, -3], [-0.48, 1.7, -3]], fov: 55, ease: "none", blur: 0.3, focus: "hero", fade: [0.4, 0],
    start: (h) => { both(h); set.studio?.setSaturation(SAT0); set.studio?.dim(0.6); set.studio?.key([0, 1.9, -4.7], 1.6, 0xcfe0f4); h.mood("focus"); if (set.fur) { set.fur.brow = 0.7; set.fur.smile = 0.1; } },
    play: (u, dt, h) => { const t = u * 4.6; for (let k = 0; k < 3; k++) { set.studio?.shape(k, hangs(k, t), ease(t, k * 0.35, 0.6 + k * 0.35) * 0.42); if (once(u, dt, 4.6, (k * 0.35 + 0.15) / 4.6)) h.sfx("bell", 0.35 + 0.1 * k); } const m = hangs(1, t); h.gaze(m); if (set.fur) set.fur.look = v3(u < 0.72 ? m : [YOU[0], 1.6, YOU[2]]); if (u > 0.55) h.mood("warm"); },
  },
  { // into the glass; and then nothing
    dur: 3.8, cam: [[1.0, 1.82, -0.75], [0.92, 1.8, -0.95]], look: [[-0.12, 1.62, GLASS], [-0.08, 1.62, GLASS]], fov: 42, ease: "none", blur: 0.2, focus: [0, 1.7, GLASS],
    play: (u, dt, h) => {
      for (let k = 0; k < 3; k++) { const g = ease(u, 0.06 + k * 0.09, 0.34 + k * 0.09), a = hangs(k, 4.6), p = mix3(a, SLOT[k], g); p[1] += 0.35 * Math.sin(Math.PI * g); set.studio?.shape(k, p, 0.42 * (1 - ease(u, 0.36 + k * 0.09, 0.44 + k * 0.09)) * (1 + g)); if (once(u, dt, 3.8, 0.38 + k * 0.09)) { h.sfx("chime", 0.5); rang = k; } }
      const t = u - (0.38 + rang * 0.09); if (u > 0.38) set.studio?.ripple(SLOT[rang][0], SLOT[rang][1], t * 3.8, 1.2 * Math.exp(-t * 5)); const dark = ease(u, 0.68, 0.76); set.studio?.setGlow((1 + 0.8 * ease(u, 0.38, 0.6)) * (1 - dark) + 0.12 * dark); set.studio?.dim(0.6 - 0.35 * dark); set.studio?.key([0, 1.9, -4.7], 1.6 * (1 - dark), 0xcfe0f4);
      h.gaze(SLOT[Math.min(2, Math.max(0, Math.floor((u - 0.3) / 0.09)))]); if (set.fur) set.fur.look = v3(SLOT[1]); if (once(u, dt, 3.8, 0.7)) h.sfx("thunk", 0.5);
    },
  },
  { // his face. It starts here
    dur: 4.4, cam: (u, h) => [h.pos.x - 0.98 + 0.05 * u, 1.62, h.pos.z - 1.02 - 0.1 * u], look: (_u, h) => brow(h, -0.05), fov: [27, 33], ease: "none", blur: 0.55, focus: "hero", shake: 0.15,
    start: (h) => { h.mood("focus"); h.gaze([0.1, 1.7, GLASS]); for (let k = 0; k < 3; k++) set.studio?.shape(k, null); rang = 0; },
    play: (u, dt, h) => { const t = u * 4.4 - 1; set.studio?.key([h.pos.x - 0.35, 1.8, h.pos.z - 0.95], 3.6 * ease(t, -0.1, 0.9), 0xffb870); wave(t); set.studio?.dim(0.25 + 0.75 * ease(t, 0.6, 3)); if (once(u, dt, 4.4, 1 / 4.4)) { h.sfx("swell", 0.8); h.sfx("breath", 0.5); } if (t > 0.35) h.mood("awe"); if (t > 1.9) h.mood("happy"); if (t > 1.2) h.gaze([-0.2, 2, GLASS]); },
  },
  { // and goes through the whole room
    dur: 4.4, cam: [[6.2, 3.15, 4.7], [5.4, 2.9, 4.0]], look: [[-0.9, 1.0, -1.4], [-0.8, 1.1, -2.0]], fov: 50, ease: "none",
    start: (h) => { h.sfx("flourish", 0.8); h.npc(3)?.play("talk"); }, play: (u, dt, h) => { wave(0.9 + u * 4.4, 2.4 + 12.6 * u ** 1.15); // (seen again from up here: the cut goes back a moment)
      set.studio?.setGlow(0.12 + 1.1 * ease(u, 0.12, 0.42) + 0.5 * Math.exp(-(((u - 0.42) / 0.1) ** 2))); if (once(u, dt, 4.4, 0.4)) h.sfx("cheer", 0.5); },
  },
  { // a hand on a shoulder
    dur: 4.4, cam: [[-0.38, 1.7, -4.98], [-0.42, 1.74, -4.82]], look: [[-0.5, 1.74, -3], [-0.52, 1.78, -3]], fov: 50, ease: "none", blur: 0.35, focus: "hero", shake: 0.15,
    start: (h) => { set.studio?.setSaturation(1); set.studio?.dim(1); set.studio?.setGlow(1.1); set.studio?.key([0.3, 2, -4.6], 2, 0xffe2b8); h.npc(3)?.play("idle"); h.mood("happy"); h.gaze([0, 1.8, GLASS]); if (set.fur) { set.fur.look = v3([0.3, 1.8, GLASS]); set.fur.smile = 1; set.fur.brow = 1; set.fur.flat = true; set.fur.reach = v3([YOU[0] - 0.36, 1.68, YOU[2] + 0.02]); } },
    play: (u, dt, h) => { const f = set.fur; set.studio?.flakes("paint", [YOU[0], 2.4, YOU[2] + 0.6], 1.4 + u * 3); if (f) { f.reachK = ease(u, 0.2, 0.48); if (u > 0.42) f.look = v3([YOU[0], 1.6, YOU[2]]); } if (once(u, dt, 4.4, 0.47)) h.sfx("cloth", 2); if (u > 0.56) h.gaze([BESIDE[0], 2.15, BESIDE[2] - 0.3]); if (u > 0.62) h.mood("proud"); },
  },
  { // the village, as it should be
    dur: 3.8, cam: [[-0.15, 1.42, -0.9], [-0.05, 1.7, 1.5]], look: [[-0.25, 1.75, GLASS], [-0.15, 1.72, GLASS]], fov: 44, ease: "both",
    start: (h) => { set.studio?.flakes("paint", [0, 0, 0], -1); h.gaze([0.4, 1.8, GLASS]); if (set.fur) set.fur.look = v3([0.6, 1.6, GLASS]); }, play: (u) => { if (set.fur) set.fur.reachK = 1 - ease(u, 0.7, 1) * 0.4; },
  },
], {
  ambience: AMB_LAUNCH, score: [[8.8, "warm", 0, 2], [13.6, "full"]],
  finish: (h) => {
    const s = set.studio, f = set.fur; both(h); s?.setSaturation(1); s?.dim(1); s?.setGlow(1); s?.key(null); s?.ripple(0, 0, 0, 0); s?.flakes("paint", [0, 0, 0], -1); for (let k = 0; k < 3; k++) s?.shape(k, null);
    if (set.yeti) set.yeti.root.rotation.y = -0.9; h.npc(3)?.play("idle"); if (f) { f.smile = 0.8; f.brow = 0.6; } h.at(YOU[0], YOU[2], 1.2); h.mood("happy"); h.gaze(null);
  },
});
/** Said looking down at him, over his shoulder. */
export const THANKS: DialogueLine[] = [{ who: "Yeti", text: "My village has colours again! Thank you, friend.", shot: { cam: [0.95, 1.72, -2.5], look: [-1.0, 2.02, -3.1], fov: 38, blur: 0.5, at: [-1.05, 2.2, -3.05], on: says(true) } }];
