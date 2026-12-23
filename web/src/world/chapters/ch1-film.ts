import { film } from "../engine/sequence";
import type { Hero, V3 } from "./types";
import { GATE_Z } from "./ch1-street";

// Chapter 1's two scenes. The morning: flags and the mountains, his shoes on the bricks, his face, and the street ahead (play
// goes on from the last frame). The gate: the bell, one look back at the street, and in with his friend against the sun.
const X = 0.8, SPAWN_Z = 8, FRIEND = 6; // the friend's place in chapter1.npcs
const near = (h: Hero, dx: number, y: number, dz: number): V3 => [h.pos.x + dx, y, h.pos.z + dz];
const face = (h: Hero, dy = -0.03): V3 => { const e = h.head(); return [h.pos.x, e.y + dy, h.pos.z]; }; // (not the head's own bob: a held frame)

export const MORNING = film([
  { dur: 5, cam: [[0.9, 7.3, 10], [0.7, 5.9, 5.5]], look: [[0, 8.9, -14], [0, 3.4, -34]], fov: 31, fade: [1.6, 0], start: (h) => { h.at(X, 13.6, 0); h.sfx("bell", 0.7); h.sfx("flag"); } },
  { dur: 2.7, cam: [0.42, 0.3, 9.7], look: (u) => [X, 0.32, 13 - 1.9 * u], fov: 30, ease: "none", blur: 0.9, start: (h) => h.at(X, 13.3, 0), play: (_u, dt, h) => void h.walk(X, 4, 1.15, dt) },
  {
    dur: 5, cam: (_u, h) => near(h, 0.85, 1.66, -1.2), look: (_u, h) => face(h, -0.14), fov: 24, ease: "none", blur: 0.9, shake: 0.7,
    start: (h) => { h.at(X, 13, 0); h.mood("calm"); h.gaze([0.4, 1.7, -20]); },
    play: (u, dt, h) => { h.walk(X, 2, 1.05, dt); if (u > 0.3) { h.gaze([-1.5, 5, h.pos.z - 7.5]); h.mood("warm"); } if (u > 0.8) h.gaze([0.2, 1.6, h.pos.z - 14]); },
  },
  {
    dur: 3.4, cam: (u, h) => { const f = h.follow().pos, a = near(h, 0.75, 1.15, 1.9); return a.map((v, i) => v + (f[i] - v) * u) as V3; }, look: (u, h) => { const f = h.follow().look, a: V3 = [h.pos.x - 0.25, 1.75, h.pos.z - 6]; return a.map((v, i) => v + (f[i] - v) * u) as V3; }, fov: [34, 58],
    start: (h) => { h.at(X, SPAWN_Z + 1.9, 0); h.gaze(null); }, play: (_u, dt, h) => void h.walk(X, SPAWN_Z, 1.05, dt),
  },
], {
  score: [[4.6, "alone", 0, 4]], // the first time it is heard
  lines: [{ at: 8.4, for: 4.4, who: "You", text: "Golden light on the bricks again. Another school day in Kathmandu." }],
  opening: true, finish: (h) => h.at(X, SPAWN_Z, 0),
});

/** After the friend's last word; `said` is the line he thinks as they walk in. */
export const atTheGate = (said: string) => film([
  {
    dur: 4.2, cam: [[1.15, 1.7, GATE_Z - 0.4], [0.95, 1.7, GATE_Z - 0.1]], look: (_u, h) => face(h, -0.06), fov: 27, blur: 0.85, shake: 0.25,
    start: (h) => { h.at(0.35, GATE_Z + 1.7, 0); h.sfx("bell"); h.mood("calm"); h.gaze([0.6, 1.8, GATE_Z - 6]); },
    play: (u, dt, h) => { if (u > 0.42) { h.gaze([-6, 1.9, GATE_Z + 7]); h.face(0.75, dt * 0.35); h.mood("warm"); } },
  },
  { dur: 4.4, cam: [[0.55, 2, GATE_Z + 3], [0.45, 2.05, GATE_Z + 4.4]], look: [0.1, 4.3, 2], fov: 17, ease: "out" },
  {
    dur: 6.6, cam: [-0.75, 1.02, GATE_Z - 3.9], look: [0.55, 1.52, GATE_Z + 4], fov: 34, blur: 0.4, focus: "hero", fade: [0, 1.5],
    start: (h) => {
      h.at(0.35, GATE_Z + 2.6, 0); h.mood("happy"); h.gaze(null);
      const f = h.npc(FRIEND); if (f) { f.root.position.set(1.25, 0.12, GATE_Z + 2.7); f.root.rotation.y = 0; }
    },
    play: (u, dt, h) => {
      h.walk(0.3, GATE_Z - 9, 1.25, dt); const f = h.npc(FRIEND); if (!f) return;
      f.root.position.z = h.pos.z + 0.12; f.root.position.y = h.pos.y; f.setMotion(1.25); const a = f.headAt?.(h.pos.clone()); if (a && u < 0.55) h.gaze(a); else h.gaze(null); f.gaze?.(u < 0.6 ? h.head() : null);
    },
  },
], {
  score: [[3.8, "warm", 4, 8]], lines: [{ at: 6.4, for: 5.4, who: "You", text: said }],
  finish: (h) => { h.at(0.3, GATE_Z + 1.7, 0); const f = h.npc(FRIEND); if (f) { f.root.position.set(1.4, 0.16, GATE_Z + 0.6); f.root.rotation.y = 0.9; f.gaze?.(null); f.play("idle"); } },
});
