import * as THREE from "three";
import { film } from "../engine/sequence";
import type { Character } from "../engine/characters";
import type { DialogueLine } from "../story/types";
import type { TimeName } from "../engine/sky";
import type { Hero, V3 } from "./types";
import { CLIPS } from "../story/vlogs";
import { AMB_FLIGHT, AMB_HUSH } from "./ambience";
import { YETI_END, type buildStudio } from "./ch6-scene";
import type { Yeti } from "./ch6-yeti";
import { A27, CABIN, type Cabin } from "./ch7-cabin";
import { BOARD, COUNTER_Z, CURB, cruiseAt, EX, FLAGS, HOME, landingAt, MY_WINDOW, oceanAt, SEATS, takeoffAt, TIA, USA, Y, type PlaneAt } from "./ch7-scene";

// Chapter 7's scenes: a number on a board, three minutes at a window, three goodbyes, and one face against a plane's window from
// Kathmandu to the morning on the other side. `set` is filled by build(); whoever failed to load is simply not there.
export type SetKey = "studio" | "home" | "tia" | "sky" | "ocean" | "usa" | "cabin" | "hall";
export const set: {
  show?(k: SetKey | null): void; plane?(at: PlaneAt | null, s?: number): void; lamp?(i: number, at: V3 | null, color?: number, power?: number): void; serving?(n: number, w: number): void; desk?: { papers: THREE.Object3D; stamp: THREE.Object3D; mark: THREE.Object3D; slip: THREE.Object3D };
  studio?: Pick<ReturnType<typeof buildStudio>, "key" | "dim" | "setGlow">; yeti?: Yeti | null; cabin?: Cabin; board?(): void; back?: THREE.Object3D; // back: a taxi's rear window, from inside
  officer?: Character | null; me?: Character; hood?: Character; seat?: Character; night?: boolean; home: Character[]; curb: Character[]; crew: Character[]; wavers: Set<Character>; hero?: Hero; cars: THREE.Object3D[];
} = { home: [], curb: [], crew: [], wavers: new Set(), cars: [] };

const ease = (u: number, a: number, b: number) => THREE.MathUtils.smoothstep(u, a, b), { lerp } = THREE.MathUtils;
const mix3 = (a: V3, b: V3, u: number) => a.map((v, i) => v + (b[i] - v) * u) as V3;
const v3 = (p: V3) => new THREE.Vector3(...p);
const once = (u: number, dt: number, dur: number, at: number) => u >= at && u - dt / dur < at; // the one frame in which `at` is passed
const tall = () => innerWidth < innerHeight;
const brow = (h: Hero, dy = -0.07): V3 => { const e = h.head(); return [e.x, e.y + dy, e.z]; };
const headOf = (c: Character | undefined, or: V3, dy = -0.05): V3 => { const h = c?.headAt?.(new THREE.Vector3()); return h ? [h.x, h.y + dy, h.z] : or; };
const wave = (cs: Character[], on: boolean) => cs.forEach((c) => (on ? set.wavers.add(c) : set.wavers.delete(c)));
const AWAY = (h: Hero) => h.at(EX, 40, 0, -30); // (his standing self is out of the way while the seated one acts)

// ---------- the opening: a number ----------
/** Where he waits: the front row, third chair but one. */
export const CHAIR: V3 = [SEATS[3][0], Y, SEATS[3][1]];
export const START = { x: EX - 0.6, z: 1.0 };
const seated = (h: Hero) => { AWAY(h); if (set.me) set.me.root.visible = true; if (set.desk) { set.desk.slip.visible = true; set.desk.slip.position.set(...LAP); } };
const LAP: V3 = [CHAIR[0], 0.62, CHAIR[2] - 0.3];
export const NUMBER = film([
  { // a quiet room full of people being quiet, from the other side of the glass
    dur: 4.8, cam: [[EX - 0.35, 1.7, COUNTER_Z - 2.35], [EX - 0.75, 1.68, COUNTER_Z - 2.15]], look: [[EX - 3.7, 1.12, 3], [EX - 4.0, 1.08, 3]], fov: [33, 29], fade: [1.5, 0], blur: 0.35, focus: [EX - 4.9, 1, 3],
    start: (h) => { set.hero = h; seated(h); set.serving?.(23, 1); set.me?.face?.mood("worried"); set.me?.gaze?.(v3(LAP)); }, play: (u, dt, h) => { if (once(u, dt, 4.8, 0.35)) h.sfx("keys", 0.25); for (const t of [0.2, 0.41, 0.62, 0.83]) if (once(u, dt, 4.8, t)) h.sfx("tick", 0.16); },
  },
  { // the board turns over
    dur: 3, cam: [[EX + 2.5, 1.75, 0.3], [EX + 2.7, 1.85, 0]], look: [BOARD[0] - 0.28, BOARD[1] - 0.16, BOARD[2]], fov: [27, 24], blur: 0.3,
    play: (u, dt, h) => { if (once(u, dt, 3, 0.42)) { set.serving?.(24, 3); h.sfx("chime", 0.6); } },
  },
  { // he looked up before the chime had finished
    dur: 4.6, cam: [[CHAIR[0] + 0.72, 1.2, CHAIR[2] - 1.3], [CHAIR[0] + 0.6, 1.21, CHAIR[2] - 1.2]], look: () => headOf(set.me, [CHAIR[0], 1.2, CHAIR[2]], -0.04), fov: 26, ease: "none", blur: 0.85, shake: 0.2,
    start: () => { set.me?.gaze?.(v3(BOARD)); set.lamp?.(0, [CHAIR[0] + 0.9, 2.3, CHAIR[2] - 1.5], 0xfff0dc, 5); }, play: (u, dt, h) => { if (once(u, dt, 4.6, 0.4)) set.me?.gaze?.(v3(LAP)); if (once(u, dt, 4.6, 0.55)) h.sfx("breath", 0.55); if (once(u, dt, 4.6, 0.8)) { set.me?.gaze?.(v3(BOARD)); set.me?.face?.mood("calm"); } },
  },
  { // twenty-seven
    dur: 3, cam: [[CHAIR[0] + 0.27, 1.3, CHAIR[2] - 0.08], [CHAIR[0] + 0.24, 1.25, CHAIR[2] - 0.1]], look: [LAP[0], LAP[1], LAP[2] - 0.04], fov: 36, blur: 0.7, shake: 0.25, start: () => { set.lamp?.(0, null); },
  },
  {
    dur: 3.4, cam: (u, h) => mix3([EX - 3.4, 1.5, -1.3], h.follow().pos, ease(u, 0.25, 1)), look: (u, h) => mix3(brow(h, -0.25), h.follow().look, ease(u, 0.25, 1)), fov: [36, 58], ease: "none",
    start: (h) => { if (set.me) set.me.root.visible = false; if (set.desk) set.desk.slip.visible = false; h.at(CHAIR[0] + 0.9, 1.35, -Math.PI / 2); h.mood("focus"); h.gaze(BOARD); }, play: (u, dt, h) => { if (h.walk(START.x, START.z, 1.35, dt)) h.face(0, dt); if (u > 0.85) h.gaze(null); },
  },
], {
  opening: true, score: [], lines: [{ at: 8.6, for: 4.4, who: "You", text: "Token 27. Now serving 24. Three to go." }],
  finish: (h) => { set.hero = h; if (set.me) set.me.root.visible = false; if (set.desk) set.desk.slip.visible = false; set.lamp?.(0, null); set.serving?.(24, 3); h.gaze(null); h.mood("calm"); h.at(START.x, START.z, 0); },
});

// ---------- the interview ----------
const OFF: V3 = [MY_WINDOW, 1.55, COUNTER_Z - 1.55], ME: V3 = [MY_WINDOW, 1.6, COUNTER_Z + 0.65]; // the officer's face, yours
const speaks = (text: string | null) => { set.officer?.play(text ? "talk" : "listen"); set.officer?.face?.say(text); if (!text) set.officer?.nod?.(); };
export const HELLO: DialogueLine[] = [
  { who: "Officer", text: "Good morning. Passport and your admission papers, please.", shot: { cam: [MY_WINDOW + 0.66, 1.76, COUNTER_Z + 1.6], look: [MY_WINDOW - 0.12, 1.4, COUNTER_Z - 1.55], fov: 38, blur: 0.4, at: OFF, on: () => { speaks("Good morning. Passport and your admission papers, please."); set.hero?.mood("focus"); } } },
  { who: "You", text: "Good morning. Here you are.", shot: { cam: [MY_WINDOW - 0.72, 1.64, COUNTER_Z - 1.05], look: [MY_WINDOW + 0.06, 1.5, COUNTER_Z + 0.65], fov: 33, blur: 0.6, at: OFF, on: () => { speaks(null); if (set.desk) { set.desk.papers.visible = true; set.desk.mark.visible = false; } } } },
];
/** The questions, closer and closer: wide over your shoulder, across the glass, his side again, then only your face (its place in the frame leaves the lower half to the quiz). */
export const SIZES: { pos: V3; look: V3 }[] = [
  { pos: [MY_WINDOW + 0.7, 1.88, COUNTER_Z + 1.55], look: [MY_WINDOW - 0.08, 1.12, COUNTER_Z - 1.55] },
  { pos: [MY_WINDOW - 0.95, 1.7, COUNTER_Z - 1.15], look: [MY_WINDOW + 0.05, 1.2, COUNTER_Z + 0.65] },
  { pos: [MY_WINDOW + 0.5, 1.8, COUNTER_Z + 1.05], look: [MY_WINDOW - 0.05, 1.22, COUNTER_Z - 1.55] },
  { pos: [MY_WINDOW - 0.55, 1.66, COUNTER_Z - 0.7], look: [MY_WINDOW + 0.04, 1.32, COUNTER_Z + 0.65] },
];
export const sizeFor = (asked: number) => [0, 1, 2, 3, 2, 3][Math.min(5, Math.max(0, asked - 1))];
/** Nobody says anything. A stamp is lifted. */
export const VERDICT = film([
  {
    dur: 3.2, cam: [[MY_WINDOW + 0.78, 1.82, COUNTER_Z + 1.75], [MY_WINDOW + 0.62, 1.76, COUNTER_Z + 1.5]], look: [MY_WINDOW - 0.08, 1.38, COUNTER_Z - 1.55], fov: [37, 34], ease: "none", blur: 0.4,
    start: (h) => { set.hero = h; h.at(ME[0], ME[2], 0); h.gaze(OFF); h.mood("focus"); speaks(null); set.officer?.gaze?.(v3([MY_WINDOW, 0.9, COUNTER_Z - 0.9])); if (set.desk) { set.desk.papers.visible = true; set.desk.mark.visible = false; } },
    play: (u, dt, h) => { for (const t of [0.1, 0.17, 0.22]) if (once(u, dt, 3.2, t)) h.sfx("keys", 0.3); for (const t of [0.4, 0.72]) if (once(u, dt, 3.2, t)) h.sfx("tick", 0.45); },
  },
  { // the longest four seconds of the year
    dur: 4.6, cam: [[MY_WINDOW - 0.5, 1.62, COUNTER_Z - 0.62], [MY_WINDOW - 0.4, 1.62, COUNTER_Z - 0.48]], look: (_u, h) => brow(h, -0.05), fov: [29, 23], ease: "none", blur: 0.85, shake: 0.15,
    start: (h) => { h.mood("worried"); h.gaze([MY_WINDOW, 1.1, COUNTER_Z - 0.3]); set.lamp?.(0, [MY_WINDOW - 1.1, 2.2, COUNTER_Z + 0.1], 0xfff0dc, 3.4); },
    play: (u, dt, h) => { for (const t of [0.06, 0.28, 0.5, 0.72, 0.94]) if (once(u, dt, 4.6, t)) h.sfx("tick", 0.5); if (once(u, dt, 4.6, 0.36)) h.gaze(OFF); if (once(u, dt, 4.6, 0.44)) h.sfx("breath", 0.7); if (once(u, dt, 4.6, 0.7)) h.gaze([MY_WINDOW, 1.1, COUNTER_Z - 0.3]); },
  },
  {
    dur: 2, cam: [[MY_WINDOW + 0.4, 1.44, COUNTER_Z + 0.16], [MY_WINDOW + 0.36, 1.4, COUNTER_Z + 0.12]], look: [MY_WINDOW + 0.02, 1.1, COUNTER_Z - 0.2], fov: 31, ease: "none", blur: 0.6, start: () => { if (set.desk) set.desk.stamp.visible = true; },
    play: (u, dt, h) => { const d = set.desk; if (d) { d.stamp.position.y = 1.115 + 0.32 * (u < 0.4 ? 1 - ease(u, 0.12, 0.4) ** 2 : ease(u, 0.55, 0.95)); if (u >= 0.4) d.mark.visible = true; } if (once(u, dt, 2, 0.4)) h.sfx("stamp"); },
  },
], {
  ambience: AMB_HUSH, score: [], // nothing at all under it
  finish: (h) => { set.hero = h; h.at(ME[0], ME[2], 0); set.officer?.gaze?.(null); set.lamp?.(0, null); if (set.desk) { set.desk.stamp.visible = false; set.desk.papers.visible = set.desk.mark.visible = true; } },
});
export const APPROVAL: DialogueLine[] = [
  { who: "Officer", text: "Your visa is approved. Good luck with your studies.", shot: { cam: [MY_WINDOW + 0.5, 1.74, COUNTER_Z + 1.2], look: [MY_WINDOW - 0.1, 1.44, COUNTER_Z - 1.55], fov: 33, blur: 0.5, at: OFF, on: () => { speaks("Your visa is approved. Good luck with your studies."); set.officer?.face?.mood("warm"); set.hero?.mood("awe"); } } },
  { who: "You", text: "Thank you. Really, thank you.", shot: { cam: [MY_WINDOW - 0.52, 1.62, COUNTER_Z - 0.6], look: [MY_WINDOW + 0.03, 1.52, COUNTER_Z + 0.65], fov: 27, blur: 0.8, at: OFF, on: () => { speaks(null); set.hero?.mood("happy"); } } },
];

// ---------- three goodbyes ----------
type Air = Parameters<Hero["light"]>[1];
const place = (h: Hero, k: SetKey, time: TimeName, air?: Air) => { set.show?.(k); set.plane?.(null); h.light(time, air); };
const clear = (h: Hero) => { set.plane?.(null); set.wavers.clear(); set.studio?.key(null); set.studio?.dim(1); [0, 1].forEach((i) => set.lamp?.(i, null)); if (set.back) set.back.visible = false; set.cars.forEach((c) => { c.visible = true; }); h.wave?.(0); h.gaze(null); h.mood("calm"); };
const GOODBYE = { group: "goodbye", hideWorld: true };
const YE: V3 = [-2.2, 2.3, YETI_END[2] + 0.3];
export const DM_GOODBYE = film([
  { // everyone has stopped working
    dur: 4, cam: (u) => mix3([2.4, 1.66, -4.7], [3.05, 1.68, -4.5], Math.min(1, u / 0.6)), look: (_u, h) => brow(h, -0.18), fov: [30, 26], fade: [0.6, 0], blur: 0.45, focus: "hero",
    start: (h) => { place(h, "studio", "morning"); set.studio?.setGlow(1.2); h.at(0.9, 3.6, 0); h.mood("warm"); }, play: (u, dt, h) => { h.walk(0.25, 0.1, 1.5, dt); if (once(u, dt, 4, 0.45)) wave(set.crew.slice(0, 2), true); if (once(u, dt, 4, 0.55)) h.sfx("cheer", 0.3); },
  },
  {
    dur: 3.6, cam: (u, h) => [h.pos.x + 0.62 - 0.08 * u, 1.74, h.pos.z + 1.5 - 0.15 * u], look: [-0.35, 1.62, -3.2], fov: 43, blur: 0.3, focus: [-0.4, 1.5, -3], ease: "none",
    start: (h) => { h.at(0.25, 0.1, 0); h.gaze(YE); if (set.yeti) { set.yeti.look = v3([0.25, 1.6, 0.1]); set.yeti.smile = 1; } }, play: (u, dt, h) => { if (once(u, dt, 3.6, 0.12)) wave(set.crew, true); if (once(u, dt, 3.6, 0.3)) h.sfx("hoo", 0.35); if (once(u, dt, 3.6, 0.5)) h.nod(); },
  },
  {
    dur: 4.8, cam: (u, h) => [h.pos.x + 0.66 - 0.06 * u, 1.62, h.pos.z - 1.3], look: (_u, h) => brow(h, -0.05), fov: 27, ease: "none", blur: 0.85, shake: 0.2,
    start: (h) => { h.gaze([1.4, 1.6, -3]); set.studio?.key([1.3, 2.1, -1.1], 1.6, 0xffe2bd); }, play: (u, dt, h) => { if (once(u, dt, 4.8, 0.45)) h.gaze(YE); if (once(u, dt, 4.8, 0.85)) h.sfx("breath", 0.4); },
  },
  { // the door, and one more look
    dur: 4, cam: [[-0.5, 1.5, 5.15], [-0.35, 1.52, 5.05]], look: [[0.15, 1.45, -1], [0.05, 1.5, -1]], fov: [40, 36], fade: [0, 0.8], blur: 0.3, focus: [0, 1.5, -3],
    start: (h) => { h.at(0.35, 2.4, Math.PI); set.studio?.key(null); }, play: (u, dt, h) => { if (u < 0.3) h.walk(0.45, 3.3, 1.1, dt); else { h.face(0.25, dt); h.wave?.(ease(u, 0.4, 0.5) * (1 - ease(u, 0.85, 0.95))); h.gaze([-0.5, 1.7, -3]); } },
  },
], { ...GOODBYE, title: "DarkMatter · the last day", score: [[7.4, "low", 0, 4]], lines: [{ at: 8, for: 5, who: "You", text: "One launch, one yeti, a lot of chiya. I'll miss you all." }], finish: clear });

const HX = HOME.x, HZ = HOME.z, GATE: V3 = [HX, 1.5, HZ + 2.5], MORNING: Air = { elev: 16, az: 128, sun: 0xffd9a8, si: 4.4, hemi: 0.7, fog: 0xe9d9c6, dens: 0.0035, exp: 0.6 };
const taxiX = (u: number) => HX - 8 - 8 * u ** 1.6;
export const HOME_GOODBYE = film([
  {
    dur: 4.2, cam: [[HX + 6.6, 1.5, HZ - 5.6], [HX + 5.6, 1.55, HZ - 5]], look: [[HX - 1.4, 2.1, HZ + 3], [HX - 1.1, 1.85, HZ + 3]], fov: [42, 38], fade: [0.8, 0], blur: 0.2, focus: GATE,
    start: (h) => { if (set.hood) h.wear?.(set.hood); place(h, "home", "morning", MORNING); h.at(HX, HZ + 1, Math.PI, 0.05); h.mood("warm"); h.gaze(GATE); }, play: (u, dt, h) => { if (once(u, dt, 4.2, 0.2)) h.sfx("bird", 0.6); if (once(u, dt, 4.2, 0.7)) h.sfx("bell", 0.2); },
  },
  { // over her shoulder
    dur: 5.2, cam: [[HX + 1.74, 1.66, HZ + 3.3], [HX + 1.62, 1.65, HZ + 3.2]], look: (_u, h) => brow(h, -0.08), fov: 29, ease: "none", blur: 0.7, focus: "hero", shake: 0.2,
    start: (h) => { h.at(HX, HZ + 1, Math.PI, 0.05); h.gaze([HX + 0.7, 1.55, HZ + 2.6]); }, play: (u, dt, h) => { if (once(u, dt, 5.2, 0.52)) h.gaze([HX - 0.7, 1.6, HZ + 2.4]); if (once(u, dt, 5.2, 0.7)) h.mood("happy"); if (once(u, dt, 5.2, 0.88)) h.sfx("breath", 0.4); },
  },
  {
    dur: 3.2, cam: (u, h) => [h.pos.x - 1.3, 1.7, h.pos.z - 0.95 + 0.12 * u], look: [HX - 0.02, 1.5, HZ + 2.5], fov: 36, ease: "none", blur: 0.35, focus: GATE, start: (h) => { h.mood("warm"); h.gaze(GATE); }, play: (u, dt, h) => { if (once(u, dt, 3.2, 0.45)) h.nod(); },
  },
  { // out of the back of a taxi: they get smaller, and keep waving
    dur: 5.6, cam: (u) => [taxiX(u) - 0.95, 1.33, HZ - 1.97], look: (u) => mix3([HX, 1.3, HZ + 1.2], [HX, 1.25, HZ + 1.6], u), fov: 38, ease: "none", fade: [0, 1.1], shake: 0.5, blur: 0.35, focus: GATE,
    start: (h) => { wave(set.home, true); set.cars.forEach((c) => { c.visible = false; }); if (set.back) set.back.visible = true; h.mood("worried"); h.sfx("shift", 0.5); },
    play: (u, _dt, h) => { const x = taxiX(u); h.at(x - 0.22, HZ - 1.4, -2.0, -0.42); h.gaze([HX, 1.4, HZ + 2.5]); if (set.back) set.back.position.set(x + 0.2, 1.31, HZ - 1.6); },
  },
], { ...GOODBYE, title: "Home", score: [[4, "alone", 0, 5]], lines: [{ at: 4.9, for: 5.3, who: "You", text: "I'll call every Sunday. And yes, I packed the achar." }], finish: (h) => { if (set.hood) h.wear?.(set.hood); clear(h); } });

const CX = CURB.x, CZ = CURB.z, FOLK: V3 = [CX, 1.6, CZ - 0.55], GOLD: Air = { elev: 9, az: 205, fog: 0xf0c8a8, dens: 0.0011, hemi: 0.7 };
const turnFolk = (away: boolean) => set.curb.forEach((c, i) => { c.root.rotation.y = (away ? Math.PI : 0) + (i ? -0.2 : 0.12); });
export const AIRPORT = film([
  {
    dur: 4, cam: [[CX - 15, 2.1, CZ - 19], [CX - 13, 2.2, CZ - 18]], look: [[CX + 2, 5.4, CZ + 8], [CX + 1.4, 4.8, CZ + 8]], fov: 44, fade: [0.8, 0],
    start: (h) => { if (set.hood) h.wear?.(set.hood); place(h, "tia", "golden", GOLD); turnFolk(false); h.at(CX, CZ - 2.2, Math.PI, 0.12); h.mood("warm"); h.gaze(FOLK); }, play: (u, dt, h) => { if (once(u, dt, 4, 0.1)) h.sfx("murmur", 0.6); },
  },
  {
    dur: 4.8, cam: [[CX + 1.66, 1.76, CZ + 0.3], [CX + 1.54, 1.75, CZ + 0.2]], look: (_u, h) => brow(h, -0.08), fov: 28, ease: "none", blur: 0.7, focus: "hero", shake: 0.2,
    start: (h) => { h.at(CX, CZ - 2.2, Math.PI, 0.12); h.gaze([CX + 0.6, 1.6, CZ - 0.5]); }, play: (u, dt, h) => { if (once(u, dt, 4.8, 0.1)) h.sfx("breath", 0.4); if (once(u, dt, 4.8, 0.6)) { h.gaze([CX - 0.7, 1.66, CZ - 0.6]); h.mood("happy"); } },
  },
  {
    dur: 3, cam: (u, h) => [h.pos.x - 1.3, 1.8, h.pos.z - 0.95 + 0.1 * u], look: [CX, 1.58, CZ - 0.5], fov: 36, ease: "none", blur: 0.35, focus: FOLK, start: (h) => { h.mood("warm"); }, play: (u, dt, h) => { if (once(u, dt, 3, 0.4)) h.nod(); },
  },
  { // the doors, and he turns round once
    dur: 5.6, cam: [[CX - 0.05, 1.62, CZ - 3.1], [CX - 0.02, 1.62, CZ - 2.7]], look: [[CX + 0.1, 1.62, CZ + 6], [CX + 0.1, 1.55, CZ + 6]], fov: [38, 31], ease: "none", fade: [0, 0.9], blur: 0.35, focus: "hero",
    start: (h) => { turnFolk(true); h.at(CX + 0.1, CZ + 1, Math.PI, 0.12); h.gaze(null); },
    play: (u, dt, h) => { if (u < 0.5) h.walk(CX + 0.1, CZ + 5.4, 1.7, dt); else { h.face(0, dt); h.gaze([CX, 1.6, CZ - 0.5]); h.wave?.(ease(u, 0.58, 0.68), "namaste"); } if (once(u, dt, 5.6, 0.7)) wave(set.curb, true); /* a namaste to his parents, and they wave him off */ },
  },
], { ...GOODBYE, title: "Tribhuvan International Airport", score: [[3.8, "low", 4, 8]], clip: CLIPS.goodbye, lines: [{ at: 4.7, for: 4.3, who: "You", text: "Don't cry. I'll be back, with stories." }], finish: (h) => { if (set.hood) h.wear?.(set.hood); turnFolk(false); clear(h); } });

// ---------- the flight ----------
const flies = (at: (s: number) => PlaneAt, s: number, off: V3 = [0, 0, 0]): V3 => { const p = at(s); return [p.x + off[0], p.y + off[1], p.z + off[2]]; };
/** Low sun from the left, straight in at the windows. */
const INSIDE: Record<"gold" | "night" | "dawn", [TimeName, Air]> = {
  gold: ["golden", { az: 262, elev: 7, si: 5.6, hemi: 0.45, fog: 0xeab088, dens: 0.0002 }], night: ["dusk", { night: 1, az: 262, elev: -6, si: 0.15, hemi: 0.16, fog: 0x0a1020, dens: 0.0002, exp: 1.2, amb: 0.3 }], dawn: ["golden", { az: 262, elev: 5, si: 5.8, hemi: 0.5, sun: 0xffa66a, fog: 0xf2c8a8, dens: 0.0002 }],
};
const inside = (h: Hero, k: keyof typeof INSIDE) => { place(h, "cabin", ...INSIDE[k]); AWAY(h); set.board?.(); set.night = k === "night"; set.cabin?.ahead(true); };
const mine = (dy = -0.04) => headOf(set.seat, [A27[0], 1.2, A27[2]], dy), OUT: V3 = [CABIN.x - 9, 0.1, CABIN.z - 5];
/** Outside, a hand's width from the glass: his face in it, and the world sliding over it. */
const GLASS = { cam: (u: number): V3 => { const m = mine(); return [CABIN.x - 1.28, m[1] + 0.04, m[2] - 0.5 + 0.06 * u]; }, look: (): V3 => { const m = mine(-0.05); return [m[0] - 0.1, m[1], m[2] - 0.02]; } };
export const AWAY_WE_GO = film([
  { // straight down the runway, and over
    dur: 5, cam: [TIA.x + 66, 1.5, TIA.z + 10], look: (u) => flies(takeoffAt, 0.2 + u * 5, [0, 3 + 2 * u, 0]), fov: [11, 46], ease: "in", fade: [0.9, 0], shake: 0.6,
    start: (h) => { place(h, "tia", "golden", GOLD); AWAY(h); h.sfx("whoosh", 0.3); }, play: (u, dt, h) => { set.plane?.(takeoffAt(0.2 + u * 5), u * 5); if (once(u, dt, 5, 0.8)) h.sfx("whoosh", 1); },
  },
  {
    dur: 5.2, ...GLASS, fov: 27, ease: "none", blur: 0.45, shake: 0.35,
    start: (h) => { inside(h, "gold"); set.cabin?.view("city", 0.12); set.cabin?.cove(0.35); set.seat?.face?.mood("awe"); set.seat?.gaze?.(v3(OUT)); },
    play: (u, dt, h) => { set.cabin?.view("city", 0.12 + 0.16 * u); if (once(u, dt, 5.2, 0.55)) { set.seat?.face?.mood("worried"); h.sfx("breath", 0.6); } if (u > 0.85) set.seat?.face?.mood("warm"); },
  },
  { // a hill of prayer flags, and a plane
    dur: 3.8, cam: [[FLAGS.x + 8.5, 8.6, FLAGS.z + 10], [FLAGS.x + 9.2, 8.7, FLAGS.z + 10.4]], look: (u) => mix3([FLAGS.x - 40, 15, FLAGS.z - 12], flies(takeoffAt, 3 + u * 3.3), 0.2 + 0.5 * u), fov: 44, ease: "none", shake: 0.4,
    start: (h) => { place(h, "tia", "golden", GOLD); h.sfx("flag", 0.9); }, play: (u, dt, h) => { set.plane?.(takeoffAt(3 + u * 3.3), u * 4); if (once(u, dt, 3.8, 0.5)) h.sfx("whoosh", 0.7); },
  },
  {
    dur: 7.6, cam: (u) => flies(cruiseAt, 1 + u * 5, tall() ? [-34, 22, -46] : [-52, 26, -66]), look: (u) => flies(cruiseAt, 1 + u * 5, tall() ? [22, -14, 60] : [46, -34, 150]), fov: 42, ease: "none",
    start: (h) => { place(h, "sky", "golden", { az: 62, elev: 7, si: 4.8, hemi: 0.55, fog: 0xe6b9a0, dens: 0.0006, blue: 0.35, exp: 0.6 }); h.sfx("swell", 0.5); }, play: (u) => { set.plane?.(cruiseAt(1 + u * 5), u * 7.6); },
  },
  { // seat 27A
    dur: 5, cam: [[CABIN.x + 0.56, 1.36, CABIN.z + 0.2], [CABIN.x + 0.48, 1.34, CABIN.z + 0.16]], look: [[CABIN.x - 0.4, 1.19, CABIN.z - 0.16], [CABIN.x - 0.4, 1.19, CABIN.z - 0.2]], fov: 40, ease: "none", blur: 0.3, focus: [CABIN.x - 0.4, 1.2, CABIN.z - 0.3], fade: [0, 1], shake: 0.2,
    start: (h) => { inside(h, "gold"); set.cabin?.view("range", 0); set.cabin?.cove(0.5); set.seat?.face?.mood("proud"); set.seat?.gaze?.(v3([CABIN.x - 9, 1, CABIN.z - 4])); }, play: (u, dt, h) => { if (once(u, dt, 5, 0.3)) h.sfx("chime", 0.25); },
  },
], { ...GOODBYE, ambience: AMB_FLIGHT, score: [[10, "full"]], title: "Wheels up", clip: CLIPS.takeoff, lines: [{ at: 15, for: 7.4, who: "You", text: "Everything I'd built so far started in that city. Now it was time to see how far it could go." }], finish: clear });

export const ARRIVAL = film([
  {
    dur: 4.8, cam: (u) => flies(oceanAt, 1 + u * 4, [-44, 16, -46]), look: (u) => flies(oceanAt, 1 + u * 4, [34, -12, 60]), fov: 42, ease: "none", fade: [1.1, 0],
    start: (h) => { AWAY(h); place(h, "ocean", "dusk", { night: 1, az: 38, elev: -20, sun: 0xb4c8f4, si: 1.2, hemi: 0.45, fog: 0x18222f, dens: 0.0009, exp: 1.3 }); }, play: (u) => { set.plane?.(oceanAt(1 + u * 4), u * 4.8); },
  },
  { // everyone else is asleep
    dur: 4.8, cam: [[CABIN.x + 1.5, 1.6, CABIN.z - 1.75], [CABIN.x + 1.3, 1.55, CABIN.z - 1.5]], look: [[CABIN.x + 0.2, 1.08, CABIN.z + 0.1], [CABIN.x + 0.12, 1.1, CABIN.z]], fov: [38, 34], ease: "none", blur: 0.5, focus: [CABIN.x, 1.15, CABIN.z],
    start: (h) => { inside(h, "night"); set.cabin?.view("sea", 0); set.cabin?.ahead(false); set.cabin?.cove(0.1, 0x6f8fe0); set.lamp?.(0, [CABIN.x + 0.05, 1.02, CABIN.z - 0.36], 0x9fbcff, 0.2); set.lamp?.(1, [CABIN.x + 1.6, 2.1, CABIN.z - 1.4], 0x4a68b8, 1.1); set.seat?.face?.mood("tired"); set.seat?.gaze?.(v3([CABIN.x, 1, CABIN.z - 0.5])); },
    play: (u, dt, h) => { if (once(u, dt, 4.8, 0.45)) h.sfx("breath", 0.5); if (once(u, dt, 4.8, 0.62)) set.seat?.gaze?.(v3([CABIN.x - 6, 1.1, CABIN.z - 3])); },
  },
  { // the lights of the other side
    dur: 5.2, ...GLASS, fov: 27, ease: "none", blur: 0.4, shake: 0.25,
    start: (h) => { inside(h, "night"); set.cabin?.view("lights", 0.2); set.cabin?.cove(0.1, 0x6f8fe0); set.seat?.face?.mood("awe"); set.seat?.gaze?.(v3(OUT)); },
    play: (u) => { const t = u * 5.2, k = Math.max(0, Math.sin(t * 3.1)) ** 3 + 0.7 * Math.max(0, Math.sin(t * 4.7 + 1)) ** 4; set.lamp?.(0, [CABIN.x - 1.1, 1.05, CABIN.z - 0.9 + 1.1 * ((t * 0.9) % 1)], 0xffb060, 0.25 + 1.5 * k); set.cabin?.view("lights", 0.2 + 0.08 * u); },
  },
  { // the same window; the sun
    dur: 4.6, ...GLASS, fov: [27, 25], ease: "none", blur: 0.45, shake: 0.2,
    start: (h) => { inside(h, "dawn"); set.lamp?.(0, null); set.cabin?.view("dawn", 0.06); set.cabin?.cove(0.6, 0xffd9b0); set.seat?.gaze?.(v3([CABIN.x - 9, 1.3, CABIN.z - 3])); set.seat?.face?.mood("calm"); h.sfx("swell", 0.5); }, play: (u) => { if (u > 0.55) set.seat?.face?.mood("warm"); },
  },
  { // down through the lights
    dur: 5.6, cam: [[USA.x - 172, 1.2, USA.z - 29], [USA.x - 166, 1.3, USA.z - 30]], look: (u) => flies(landingAt, 3.4 + u * 4.4, [0, 2.6, 0]), get fov(): [number, number] { return tall() ? [26, 44] : [17, 38]; }, ease: "none", shake: 0.45,
    start: (h) => { AWAY(h); place(h, "usa", "golden", { az: 246, elev: 5, sun: 0xffae72, si: 4.4, hemi: 0.5, fog: 0xf2c3a2, dens: 0.0011, exp: 0.6 }); }, play: (u, dt, h) => { set.plane?.(landingAt(3.4 + u * 4.4), u * 5.6); if (once(u, dt, 5.6, 0.68)) { h.sfx("spray", 0.5); h.sfx("thunk", 0.6); } if (once(u, dt, 5.6, 0.6)) h.sfx("whoosh", 0.9); },
  },
  {
    dur: 4.4, cam: () => { const m = mine(); return [m[0] + 0.6, m[1] + 0.06, m[2] - 0.82]; }, look: () => { const m = mine(-0.03); return [m[0] - 0.05, m[1], m[2]]; }, fov: 32, ease: "none", blur: 0.7, fade: [0, 1.3], white: true, shake: 0.2,
    start: (h) => { inside(h, "dawn"); set.cabin?.ahead(false); set.cabin?.view("dawn", -0.02); set.cabin?.cove(0.8, 0xffe6c8); set.lamp?.(1, [CABIN.x + 0.7, 1.7, CABIN.z - 1.3], 0xffe0c0, 1.6); set.seat?.gaze?.(v3([CABIN.x - 6, 1.2, CABIN.z - 4])); set.seat?.face?.mood("warm"); },
    play: (u, dt) => { if (once(u, dt, 4.4, 0.3)) set.seat?.face?.say("Hello, America."); if (once(u, dt, 4.4, 0.62)) { set.seat?.face?.say(null); set.seat?.face?.mood("happy"); } },
  },
], { ...GOODBYE, ambience: AMB_FLIGHT, score: [[4.8, "alone", 0, 3], [14.6, "warm", 4, 8]], title: "Somewhere over the ocean", lines: [{ at: 26.3, for: 2.6, who: "You", text: "Hello, America." }], finish: (h) => { set.seat?.face?.say(null); clear(h); } });
