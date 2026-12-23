import * as THREE from "three";
import { film, fitFov } from "../engine/sequence";
import type { Character } from "../engine/characters";
import type { Hero, V3 } from "./types";
import { AMB_DUSK } from "./ambience";
import { DOOR_Z, FRAME_X, INTERN_X, INTERN_Z, OFFICE, WALL_Z, Y, type buildRoom } from "./ch4-scene";

// Chapter 4's scenes: his first morning in charge, and the wall the team filled. `cast` is filled by build(); whoever failed
// to load is simply not there.
const IX1 = OFFICE.x + OFFICE.w / 2;
export const START = { x: 2.4, z: DOOR_Z }; // where play starts: in from the door, the windows on the right, the wall on the left
type Room = Pick<ReturnType<typeof buildRoom>, "door" | "lamp" | "marks" | "setPosters">;
/** The same five people, on their feet (their desk selves are hidden meanwhile). In the order of the chapter's npcs. */
export const TEAM = [{ name: "male-05", clip: "clapping" }, { name: "female-09", clip: "clapping" }, { name: "male-15", clip: "cheer-two-arms" }, { name: "female-08", clip: "clapping" }, { name: "male-06", clip: "clapping" }] as const;
export const cast: { room?: Room; team: (Character | undefined)[] } = { team: [] };

const ease = (u: number, a: number, b: number) => THREE.MathUtils.smoothstep(u, a, b);
const mix3 = (a: V3, b: V3, u: number) => a.map((v, i) => v + (b[i] - v) * u) as V3;
const brow = (h: Hero, dy = -0.08): V3 => { const e = h.head(); return [e.x, e.y + dy, e.z]; };
const desks = (h: Hero, on: boolean) => { for (let i = 0; i < TEAM.length; i++) { const c = h.npc(i); if (c) c.root.visible = on; } };
const put = (i: number, x: number, z: number, yaw: number, play: "idle" | "loop" = "idle") => { const c = cast.team[i]; if (!c) return; c.root.visible = true; c.root.position.set(x, Y, z); c.root.rotation.y = yaw; c.play(play); };
const walk = (i: number, x: number, z: number, v: number, dt: number, then = Math.PI) => { // a step toward a spot; there, they turn to `then` and stand
  const c = cast.team[i]; if (!c) return; const p = c.root.position, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
  const want = d > 0.03 ? Math.atan2(-dx, -dz) : then, turn = Math.atan2(Math.sin(want - c.root.rotation.y), Math.cos(want - c.root.rotation.y));
  c.root.rotation.y += turn * Math.min(1, dt * 6); if (d > 0.03) { const k = Math.min(1, (v * dt) / d); p.x += dx * k; p.z += dz * k; c.setMotion(v); } else c.play("idle");
};
const watch = (at: V3 | THREE.Vector3 | null) => cast.team.forEach((c) => c?.gaze?.(at ? (Array.isArray(at) ? new THREE.Vector3(...at) : at) : null));
const seen = (h: Hero, k: number) => { for (let i = 0; i < TEAM.length; i++) if (i < k) h.npc(i)?.gaze?.(h.head()); };

/** Morning: three people stuck at their screens; the door; the new lead. They all look at him. */
export const FIRST_DAY = film([
  {
    dur: 5, cam: [[-6.35, 1.42, -2.35], [-5.75, 1.36, -2.3]], look: [[INTERN_X[0], 1.18, INTERN_Z], [INTERN_X[1] + 0.5, 1.2, INTERN_Z + 0.2], [IX1 - 0.3, 1.4, DOOR_Z]], fov: 33, blur: 0.75, fade: [1.4, 0], // the focus goes from them to the door
    start: (h) => { cast.room?.marks(false); h.at(IX1 + 1.5, DOOR_Z, Math.PI / 2, Y); h.mood("worried"); h.gaze(null); },
    play: (u, dt, h) => { cast.room?.door(ease(u, 0.6, 0.78)); if (u > 0.58 && u < 0.6) h.sfx("door", 0.8); if (u > 0.72) h.walk(IX1 - 0.4, DOOR_Z, 1, dt); },
  },
  {
    dur: 3.8, cam: (_u, h) => [h.pos.x - 1.75, 1.5, h.pos.z - 0.62], look: (_u, h) => brow(h, -0.12), fov: 29, ease: "none", blur: 0.85, shake: 0.4,
    start: (h) => { h.at(IX1 - 0.1, DOOR_Z, Math.PI / 2); h.mood("worried"); h.gaze([1, 1.4, -2.6]); },
    play: (u, dt, h) => { h.walk(IX1 - 1.35, DOOR_Z, u < 0.4 ? 0.95 : 0.5, dt); cast.room?.door(1 - ease(u, 0.3, 0.62)); if (u > 0.6 && u < 0.62) h.sfx("thunk", 0.7); if (u > 0.55) h.gaze([-2, 1.3, 0.6]); if (u > 0.74 && u < 0.76) h.sfx("breath", 0.7); },
  },
  {
    dur: 3.4, cam: (u, h) => [h.pos.x + 0.98 - 0.12 * u, 1.66, h.pos.z + 0.52], look: (_u, h) => [h.pos.x - 4.4, 1.12, h.pos.z - 0.62], fov: 38, ease: "none", blur: 0.3, shake: 0.3,
    start: (h) => { cast.room?.door(0); h.at(IX1 - 1.35, DOOR_Z, Math.PI / 2); h.gaze([-2, 1.3, -2]); h.sfx("murmur", 0.4); },
    play: (u, _dt, h) => seen(h, u > 0.62 ? 5 : u > 0.42 ? 3 : u > 0.24 ? 2 : u > 0.1 ? 1 : 0), // one head turns, then the next
  },
  {
    dur: 3.2, cam: (_u, h) => [h.pos.x - 1.2, 1.56, h.pos.z - 0.42], look: (_u, h) => brow(h, -0.05), fov: 25, ease: "none", blur: 0.95, shake: 0.3,
    start: (h) => { h.at(IX1 - 1.35, DOOR_Z, Math.PI / 2); h.mood("worried"); h.gaze([INTERN_X[2], 1.3, INTERN_Z]); },
    play: (u, _dt, h) => { if (u > 0.3) h.gaze([-5, 1.4, 0.6]); if (u > 0.46) h.mood("warm"); if (u > 0.62 && u < 0.64) h.nod(); if (u > 0.8) h.mood("happy"); },
  },
  {
    dur: 3, cam: (u, h) => mix3([h.pos.x + 1.7, 1.62, h.pos.z + 0.75], h.follow().pos, u), look: (u, h) => mix3([h.pos.x - 4, 1.15, h.pos.z], h.follow().look, u), fov: [38, 58],
    start: (h) => { h.at(START.x + 1.9, START.z, Math.PI / 2); h.gaze(null); }, play: (u, dt, h) => { h.walk(START.x, START.z, 1.05, dt); if (u > 0.5) for (let i = 0; i < TEAM.length; i++) h.npc(i)?.gaze?.(null); },
  },
], {
  opening: true, score: [[8.4, "thought", 0, 4]], lines: [{ at: 9.4, for: 4.6, who: "You", text: "Gairidhara. My first time leading a team. No pressure." }],
  finish: (h) => { for (let i = 0; i < TEAM.length; i++) h.npc(i)?.gaze?.(null); cast.room?.door(0); cast.room?.marks(true); h.at(START.x, START.z, Math.PI / 2); },
});

export const WIDE = 50; // the last shot's lens
/** The last wide: from the back of the room all seven posters fit a wide screen; a narrower one travels along the wall so each passes. */
export const wallShot = (u: number, aspect = innerWidth / innerHeight): { cam: V3; look: V3 } => {
  const z = -2.7 - 0.6 * u, half = (WALL_Z - z) * Math.tan(THREE.MathUtils.degToRad(fitFov(WIDE, aspect)) / 2) * aspect, x = Math.max(0, FRAME_X[0] + 0.75 - half) * (1 - 2 * u);
  return { cam: [x, 2.6 + 0.1 * u, z], look: [x, 1.42, WALL_Z] };
};
const LAST = FRAME_X[6], STOP: V3 = [LAST + 1.35, Y, 3.62]; // where he stops: the last dark frame ahead of him
/** Frames lit while he walks: each as he comes level with it. */
export const litAt = (x: number) => Math.min(6, FRAME_X.filter((f) => x <= f + 0.25).length);
let lit = 0;
const evening = (h: Hero) => h.light("dusk", { hemi: 0.95, exp: 1.05 }); // the wall's last light: stays on after it, watched or skipped
const light = (h: Hero, n: number) => { if (n > lit) { h.sfx("click", 1.4); h.sfx("thunk", 0.45); } lit = n; cast.room?.setPosters(n); };

/** The poster wall: seven empty frames; he walks it with the team behind him and it fills; one is left; and then they clap. */
export const WALL = film([
  {
    dur: 4, cam: [[1.05, 1.5, 4.72], [0.8, 1.52, 4.7]], look: (_u, h) => brow(h, -0.1), fov: 36, blur: 0.6, focus: "hero", fade: [0.5, 0],
    start: (h) => {
      lit = 0; cast.room?.setPosters(0); desks(h, false); watch(null); h.at(0.25, 2.2, Math.PI); h.mood("calm"); h.gaze([0.4, 1.95, WALL_Z]);
      put(0, -3.1, 2.35, -Math.PI / 2); put(1, -2.3, 2.3, -Math.PI / 2); put(2, 2.9, 2.35, Math.PI / 2); put(3, 3.9, 2.4, Math.PI / 2); put(4, 4.9, 2.6, Math.PI / 2);
    },
    play: (u, dt, h) => { h.walk(0.05, 3.3, 0.8, dt); walk(0, -1.55, 2.6, 0.95, dt); walk(1, -0.75, 2.35, 0.95, dt); walk(2, 1.05, 2.4, 0.95, dt); walk(3, 1.95, 2.75, 0.95, dt); walk(4, 2.9, 2.5, 0.95, dt); if (u > 0.5) { h.gaze([FRAME_X[1], 1.8, WALL_Z]); watch([1.8, 1.8, WALL_Z]); } if (u > 0.72) h.gaze([FRAME_X[5], 1.8, WALL_Z]); },
  },
  {
    dur: 7.6, cam: (_u, h) => [Math.max(-5.7, h.pos.x - 2.2), 1.48, 2.75], look: (_u, h) => [h.pos.x + 0.35, 1.44, 4.05], fov: 38, ease: "none", blur: 0.35, focus: "hero", shake: 0.45,
    start: (h) => { h.light("golden"); h.at(5.6, 3.95, Math.PI / 2); h.mood("calm"); h.gaze(null); [[6.35, 3.3], [6.5, 4.35], [7.2, 3.75], [7.6, 3.1], [8, 4.2]].forEach(([x, z], i) => put(i, Math.min(6.6, x), z, Math.PI / 2)); },
    play: (u, dt, h) => {
      h.walk(STOP[0], u > 0.86 ? STOP[2] : 3.95, 1.32, dt); const n = litAt(h.pos.x), f = FRAME_X[Math.max(0, n - 1)];
      light(h, n); cast.room?.lamp([h.pos.x - 0.5, 2.5, 4.3], 7); h.gaze(h.pos.x > LAST + 2 ? [f - 0.9, 1.78, WALL_Z] : null); if (n > 1) h.mood("warm"); if (n > 4) h.mood("happy");
      [[1.15, 3.3], [1.35, 4.3], [2.1, 3.7], [2.75, 3.05], [3, 4.25]].forEach(([dx, z], i) => { walk(i, Math.max(STOP[0] + dx, h.pos.x + dx), z, 1.36, dt, Math.PI / 2); cast.team[i]?.gaze?.(new THREE.Vector3(f, 1.75, WALL_Z)); });
    },
  },
  {
    dur: 3.6, cam: (u, h) => [h.pos.x + 0.42 - 0.08 * u, 1.6, h.pos.z - 1.3 + 0.1 * u], look: [LAST + 0.62, 1.62, 4.5], fov: 40, ease: "none", blur: 0.3, focus: [LAST, 1.72, WALL_Z], shake: 0.25,
    start: (h) => { light(h, 6); h.at(STOP[0], STOP[2], 0.8 * Math.PI); h.mood("calm"); h.gaze([LAST, 1.75, WALL_Z]); cast.room?.lamp([STOP[0], 2.5, 4.3], 5); },
    play: (u, dt, h) => { h.face(0.76 * Math.PI, dt * 0.4); if (u > 0.55) { light(h, 7); cast.room?.lamp([LAST + 0.5, 2.5, 4.3], 8); } }, // a breath of nothing first
  },
  {
    dur: 3.6, cam: (_u, h) => [h.pos.x + 1.3, 1.55, h.pos.z + 0.85], look: (_u, h) => brow(h, -0.05), fov: 27, ease: "none", blur: 0.95, shake: 0.25, focus: "hero",
    start: (h) => { h.at(STOP[0], STOP[2], 0.76 * Math.PI); h.mood("awe"); h.gaze([LAST, 1.75, WALL_Z]); cast.room?.lamp([STOP[0] + 1, 2.3, 4.5], 7); },
    play: (u, dt, h) => { if (u > 0.2 && u < 0.215) h.sfx("cheer", 0.35); if (u > 0.3) { h.gaze([STOP[0] + 2.4, 1.55, 3.6]); h.face(-0.42 * Math.PI, dt * 0.8); h.mood("happy"); } if (u > 0.75) h.mood("proud"); },
  },
  {
    dur: 3.4, cam: (u, h) => [h.pos.x - 0.78, 1.64, h.pos.z + 0.5 + 0.06 * u], look: [STOP[0] + 2.2, 1.28, 3.5], fov: 37, ease: "none", blur: 0.25, shake: 0.35,
    start: (h) => { h.at(STOP[0], STOP[2], -Math.PI / 2); h.mood("happy"); h.gaze([STOP[0] + 2.2, 1.5, 3.4]); [[1.75, 3.15], [1.95, 4.2], [2.55, 3.65], [3.45, 3.02], [3.7, 3.86]].forEach(([dx, z], i) => put(i, STOP[0] + dx, z, Math.PI / 2, "loop")); watch(h.head()); cast.room?.lamp([STOP[0] + 1.2, 2.5, 4], 10); },
    play: (u, _dt, h) => { watch(h.head()); if (u > 0.55 && u < 0.57) h.nod(); },
  },
  {
    dur: 6.4, cam: (u) => wallShot(u).cam, look: (u) => wallShot(u).look, fov: WIDE, ease: "none", fade: [0, 1.2],
    start: (h) => {
      evening(h); light(h, 7); h.sfx("swell", 0.6); cast.room?.lamp([0, 2.6, 3.9], 7);
      h.at(0, 3.35, Math.PI); h.mood("proud"); h.gaze([0.6, 1.9, WALL_Z]); [[-0.95, 3.3], [-1.8, 3.1], [0.9, 3.25], [1.75, 3.35], [2.6, 3.05]].forEach(([x, z], i) => put(i, x, z, Math.PI + (i % 2 ? 0.1 : -0.12))); watch([0, 1.9, WALL_Z]);
    },
    play: (u, _dt, h) => { if (u > 0.4) { cast.team[0]?.gaze?.(h.head()); cast.team[2]?.gaze?.(h.head()); } if (u > 0.55) h.gaze([-1.4, 1.6, 3.6]); },
  },
], {
  ambience: AMB_DUSK, score: [[4.2, "low", 0, 2], [18.6, "full"]], lines: [{ at: 16.6, for: 9, who: "You", text: "Leading isn't knowing everything. It's helping everyone get unstuck." }],
  finish: (h) => { evening(h); lit = 7; cast.room?.setPosters(7); cast.room?.lamp(null); cast.team.forEach((c) => { if (c) c.root.visible = false; }); watch(null); desks(h, true); h.at(0, 3.35, Math.PI); },
});
