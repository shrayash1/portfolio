import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { film } from "../engine/sequence";
import { ripples } from "../engine/surface";
import { driverDoor } from "../engine/fleet";
import { forward, type CarState } from "../engine/car";
import type { Character } from "../engine/characters";
import type { Hero, SequenceSpec, V3 } from "./types";
import type { AmbienceSpec } from "../engine/ambience";
import { dayAt } from "./ch8-day";
import { BOARD, CLASS, CLASS_SUN, MY_SEAT, NOTEBOOK } from "./ch8-class";
import { JETTY, LAKE, SLAB } from "./ch8-districts";
import { SPAWN, WUST_DOOR } from "./ch8-scene";

// Chapter 8's scenes: an autumn quad, one lecture, the walk out into the town, and, once the fifth application is sent, an
// evening at the end of a jetty while the town's lights come on. `set` is filled by build(); whoever failed to load isn't there.
export const set: { me?: Character | null; prof?: Character; officer?: Character | null; leaves?: ReturnType<typeof leafFall>; mirror?: ReturnType<typeof lakeMirror> | null; dark: boolean } = { dark: false };

const ease = (u: number, a: number, b: number) => THREE.MathUtils.smoothstep(u, a, b);
const mix3 = (a: V3, b: V3, u: number) => a.map((v, i) => v + (b[i] - v) * u) as V3;
const once = (u: number, dt: number, dur: number, at: number) => u >= at && u - dt / dur < at; // the one frame in which `at` is passed
const brow = (h: Hero, dy = -0.07): V3 => { const e = h.head(); return [e.x, e.y + dy, e.z]; };
const v3 = (p: V3) => new THREE.Vector3(...p);

/** Leaves coming down through the shot (one instanced mesh, out of sight between scenes). */
export function leafFall(n = 70) {
  const m = new THREE.InstancedMesh(new THREE.CircleGeometry(0.055, 5).scale(1, 0.66, 1), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9, envMapIntensity: 0.6 }), n), c = new THREE.Color(), o = new THREE.Object3D();
  m.visible = false; m.frustumCulled = false; for (let i = 0; i < n; i++) m.setColorAt(i, c.setHex([0xd9701f, 0xc23a1c, 0xe0a02a, 0xb9481b, 0xf0b040][i % 5]));
  let t = 0;
  return { mesh: m, at(x: number, z: number) { m.position.set(x, 0, z); m.visible = true; }, off() { m.visible = false; },
    step(dt: number) { t += dt; for (let i = 0; i < n; i++) { const a = i * 2.4, r = 1.2 + ((i * 37) % 60) / 9, k = (t * (0.11 + (i % 5) * 0.014) + (i * 0.618) % 1) % 1; o.position.set(Math.cos(a) * r + Math.sin(t * 1.3 + i) * 0.35, 6.2 * (1 - k) + 0.18, Math.sin(a) * r + Math.cos(t * 1.1 + i * 2) * 0.3); o.rotation.set(t * 1.7 + i, t * 1.2 + i * 2, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; } };
}

/** The lake as a mirror, for the evening scene only (a second look at the town every frame: too dear for play, and not made on Lite). */
export function lakeMirror() {
  const n = ripples(), m = new Reflector(new THREE.CircleGeometry(1, 48), { textureWidth: 1024, textureHeight: 576, multisample: 0, clipBias: 0.003, shader: {
    name: "lake", uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, nMap: { value: null }, t: { value: 0 } },
    vertexShader: "uniform mat4 textureMatrix; varying vec4 vUv4; varying vec3 vAt;\nvoid main() { vUv4 = textureMatrix * vec4(position, 1.); vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform sampler2D tDiffuse, nMap; uniform float t; varying vec4 vUv4; varying vec3 vAt;
void main() {
  vec2 n = (texture2D(nMap, vAt.xz * vec2(.09, .21) + vec2(t * .012, t * .02)).xy + texture2D(nMap, vAt.zx * vec2(.27, .13) - t * .017).xy) - 1.;
  vec3 e = cameraPosition - vAt; float d = length(e), f = pow(1. - max(e.y / d, 0.), 4.);
  vec4 p = vUv4; p.xy += n * vec2(.022, .085) * p.w * min(1., 9. / d + .3); // long wavering reflections, as on slow water
  vec3 up = texture2DProj(tDiffuse, p).rgb; p.y += p.w * .012 * n.x; up = mix(up, texture2DProj(tDiffuse, p).rgb, .5);
  gl_FragColor = vec4(mix(vec3(.006, .016, .022), up, .3 + .66 * f), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` } });
  m.rotation.x = -Math.PI / 2; m.scale.set(LAKE.rx, LAKE.rz, 1); m.position.set(LAKE.x, SLAB + 0.045, LAKE.z); m.visible = false;
  const u = (m.material as THREE.ShaderMaterial).uniforms; u.nMap.value = n;
  return { mesh: m, on(v: boolean) { m.visible = v; }, step(dt: number) { u.t.value += dt; } };
}

// ---------- the opening ----------
const CX = CLASS.x, CZ = CLASS.z, PORCH_Z = WUST_DOOR[1] + 2.4;
/** The old hall between its maples; he's a small figure on the path, on his way in. */
export const ARRIVE = film([
  {
    dur: 5.4, cam: [[0.95, 0.5, -27.2], [0.55, 0.95, -29.4]], look: [[-0.1, 7.6, -46], [0, 5.6, -46]], fov: [47, 43], fade: [1.6, 0], blur: 0.12, focus: "hero",
    start: (h) => { h.at(0.15, -30.6, 0); h.mood("calm"); set.leaves?.at(0.2, -34); }, play: (u, dt, h) => { h.walk(0, PORCH_Z, 1.45, dt); set.leaves?.step(dt); if (once(u, dt, 5.4, 0.55)) h.sfx("bell", 0.35); h.sfx("gust", 0.8); },
  },
], { opening: true, group: "intro", groupLabel: "Skip intro", score: [[0.6, "warm", 0, 2]], finish: () => set.leaves?.off() });

const seated = (h: Hero) => { h.at(CX + 5, CZ + 4, 0, -30); if (set.me) { set.me.root.visible = true; } }; // (his standing self is out of the way while the seated one acts)
const face = (dy = -0.05): V3 => { const p = set.me?.headAt?.(new THREE.Vector3()); return p ? [p.x, p.y + dy, p.z] : [MY_SEAT[0], 1.18 + dy, MY_SEAT[1] - 0.15]; };
const PROF: V3 = [CX - 2.5, 1.55, CZ - 3.8], WINDOW: V3 = [CX - 6, 2.0, CZ - 0.2];
/** The seminar room in Maryland: old radiators, a big window, paper. */
const AMB_CLASS: AmbienceSpec = { beds: [{ noise: "brown", freq: 240, gain: 0.09 }, { tone: { type: "sine", freq: 98 }, freq: 300, gain: 0.006 }], spots: [{ sfx: "paper", every: [3, 7], gain: 0.7 }, { sfx: "chair", every: [7, 14], gain: 0.4 }, { sfx: "pen", every: [3, 6], gain: 0.5 }], surface: "wood", room: 0.18 };
/** One lecture: the room, his notes, the light on the other side of the world, and a small nod to himself. */
export const LECTURE = film([
  { // the room: the low sun across nine tables, the board at the far end
    dur: 5, cam: [[CX + 4.7, 1.72, CZ + 4.35], [CX + 3.7, 1.62, CZ + 3.7]], look: [[CX - 1.5, 1.32, CZ - 2.4], [CX - 1.3, 1.36, CZ - 2.8]], fov: [48, 44],
    start: (h) => { seated(h); h.light("golden", { ...dayAt(0), ...CLASS_SUN }); set.prof?.play("talk"); set.me?.face?.mood("focus"); }, play: (u, dt, h) => { if (once(u, dt, 5, 0.82)) h.sfx("murmur", 0.25); },
  },
  { // what he writes down
    dur: 2.8, cam: [[NOTEBOOK[0] + 0.3, 1.34, NOTEBOOK[2] + 0.3], [NOTEBOOK[0] + 0.22, 1.24, NOTEBOOK[2] + 0.24]], look: [NOTEBOOK[0] + 0.03, NOTEBOOK[1], NOTEBOOK[2] - 0.02], fov: 34, blur: 0.5, shake: 0.2,
    play: (u, dt, h) => { if (once(u, dt, 2.8, 0.15)) h.sfx("pen", 1.4); },
  },
  { // he looks up from it, and out
    dur: 4.2, cam: [[CX - 0.95, 1.24, MY_SEAT[1] - 1.55], [CX - 0.82, 1.25, MY_SEAT[1] - 1.42]], look: () => face(), fov: 25, ease: "none", blur: 0.85, shake: 0.18,
    start: () => { set.me?.gaze?.(v3(NOTEBOOK)); set.me?.face?.mood("calm"); }, play: (u, dt, h) => { if (once(u, dt, 4.2, 0.22)) set.me?.gaze?.(v3(WINDOW)); if (once(u, dt, 4.2, 0.5)) { set.me?.face?.mood("awe"); h.sfx("breath", 0.4); } },
  },
  { // the maples in the last of the sun
    dur: 2.8, cam: [[CX - 2.4, 1.34, CZ + 0.9], [CX - 2.75, 1.4, CZ + 0.7]], look: [CX - 7, 2.0, CZ - 0.35], fov: [38, 35], blur: 0.35, focus: [CX - 9, 2.2, CZ],
  },
  { // back in the room, and in it
    dur: 5, cam: [[CX + 1.05, 1.36, MY_SEAT[1] - 1.75], [CX + 0.8, 1.33, MY_SEAT[1] - 1.5]], look: () => face(-0.03), fov: [25, 22], blur: 0.75, fade: [0, 0.9],
    start: () => { set.me?.gaze?.(v3(WINDOW)); }, play: (u, dt, h) => { if (once(u, dt, 5, 0.16)) set.me?.gaze?.(v3([BOARD[0], BOARD[1], BOARD[2]])); if (once(u, dt, 5, 0.3)) set.me?.face?.mood("proud"); if (once(u, dt, 5, 0.58)) set.me?.nod?.(); if (once(u, dt, 5, 0.86)) h.sfx("bell", 0.6); },
  },
], {
  hideWorld: true, group: "intro", groupLabel: "Skip intro", ambience: AMB_CLASS, score: [],
  lines: [
    { at: 0.8, for: 4, who: "Professor", text: "Okay everyone: design patterns today. And yes, it's on the exam." },
    { at: 8.9, for: 4.8, who: "You", text: "Maryland. A classroom on the other side of the world." },
    { at: 15.6, for: 3.4, who: "You", text: "Software Design & Management. Okay. Let's do this." },
  ],
  finish: () => { if (set.me) { set.me.root.visible = false; set.me.gaze?.(null); } },
});

/** Class is out: down off the porch under the clock, along the path, and the whole town at the end of it. */
export const WALK_OUT = film([
  { // a quarter past four, then him coming down the steps under it
    dur: 4.4, cam: [[-1.3, 1.0, -27.6], [-0.95, 1.35, -32]], look: (u, h) => mix3([0, 12.7, -45.2], brow(h, -0.3), ease(u, 0.2, 0.8)), fov: [24, 27], ease: "out", fade: [0.8, 0], blur: 0.2, focus: "hero",
    start: (h) => { h.at(0, PORCH_Z - 1.2, Math.PI); h.mood("happy"); h.gaze(null); set.leaves?.at(0, -36); }, play: (u, dt, h) => { if (u > 0.25) h.walk(0.1, -36.2, 1.4, dt); set.leaves?.step(dt); },
  },
  { // beside him, the lamps and the maples going by between us
    dur: 3.6, cam: (_u, h) => [h.pos.x + 5.2, 1.35, h.pos.z + 0.9], look: (_u, h) => [h.pos.x, 1.22, h.pos.z + 0.35], fov: 30, ease: "none", blur: 0.45, focus: "hero", shake: 0.2,
    start: (h) => { h.at(0.05, -35.2, Math.PI); h.gaze([2.5, 2.3, -18]); set.leaves?.at(0, -32.5); }, play: (u, dt, h) => { h.walk(0, SPAWN[1] - 0.2, 1.4, dt); set.leaves?.step(dt); if (once(u, dt, 3.6, 0.5)) h.sfx("bird", 0.5); },
  },
  { // the kerb: he stops, and takes it in
    dur: 4.2, cam: [[-0.75, 1.62, -24.6], [-0.62, 1.63, -25.0]], look: (_u, h) => brow(h, -0.05), fov: 29, ease: "none", blur: 0.7, shake: 0.15,
    start: (h) => { h.at(0, SPAWN[1] - 0.7, Math.PI); h.gaze([-14, 3, 8]); }, play: (u, dt, h) => { h.walk(SPAWN[0], SPAWN[1], 1.2, dt); set.leaves?.step(dt); if (once(u, dt, 4.2, 0.36)) h.gaze([12, 3, 4]); if (once(u, dt, 4.2, 0.62)) { h.gaze([7, 1.3, -25]); h.mood("focus"); } },
  },
  { // the town, and the car at the kerb: yours from here
    dur: 3.2, cam: (u, h) => mix3([0.9, 2.0, SPAWN[1] - 2.6], h.follow().pos, ease(u, 0.3, 1)), look: (u, h) => mix3([2.6, 1.5, SPAWN[1] + 9], h.follow().look, ease(u, 0.3, 1)), fov: [40, 58], ease: "none",
    start: (h) => { h.at(SPAWN[0], SPAWN[1], Math.PI); h.gaze(null); }, play: (u, dt, h) => { if (u > 0.28) h.face(-Math.PI / 2, dt); set.leaves?.step(dt); if (once(u, dt, 3.2, 0.4)) h.sfx("horn", 0.3); },
  },
], {
  group: "intro", groupLabel: "Skip intro", score: [[4.2, "thought", 0, 4]], lines: [{ at: 8.5, for: 5, who: "You", text: "Class done. Now: a job, a car, and this whole town to figure out." }],
  finish: (h) => { set.leaves?.off(); if (set.me) set.me.root.visible = false; h.gaze(null); h.mood("calm"); h.at(SPAWN[0], SPAWN[1], -Math.PI / 2); },
});

// ---------- in play ----------
/** Into the car: him at the door, then round behind to where the chase camera waits. Short: it plays at every car. side: which end of the car has room for the camera. */
export function enterShot(c: CarState, side: 1 | -1 = 1): SequenceSpec {
  const [fx, fz] = forward(c.yaw), [dx, dz] = driverDoor(c), [ox, oz] = driverDoor(c, 3.6), toCar = Math.atan2(-(c.x - dx), -(c.z - dz)), y = 0.15;
  return film([
    { dur: 0.75, cam: [[ox + fx * 2.5 * side, y + 1.15, oz + fz * 2.5 * side], [ox + fx * 2.2 * side, y + 1.2, oz + fz * 2.2 * side]], look: [dx * 0.7 + c.x * 0.3, y + 1.15, dz * 0.7 + c.z * 0.3], fov: 42, blur: 0.3, focus: "hero", shake: 0.2, start: (h) => { h.at(dx, dz, toCar); h.gaze([c.x, 1, c.z]); } },
    { dur: 0.75, cam: [[c.x - fx * 4.9 + (dx - c.x) * 0.5, y + 1.3, c.z - fz * 4.9 + (dz - c.z) * 0.5], [c.x - fx * 6.4, y * 0.6 + 2.35, c.z - fz * 6.4]], look: [[c.x, y + 0.9, c.z], [c.x + fx * 4, y * 0.6 + 1.2, c.z + fz * 4]], fov: [48, 58], ease: "out", start: (h) => { h.sfx("thunk", 0.9); h.at(c.x, c.z, c.yaw, -30); } },
  ], { finish: (h) => { h.gaze(null); h.at(dx, dz, c.yaw); } });
}

/** Stopped by the police: over the officer's shoulder, then only his face, which already knows. (dirX, dirZ): from you to the officer. */
export function stopShot(at: [number, number], dir: [number, number], text: string): SequenceSpec {
  const [x, z] = at, [ux, uz] = dir, [sx, sz] = [-uz, ux], yaw = Math.atan2(-ux, -uz), o: V3 = [x + ux * 1.35, 1.7, z + uz * 1.35];
  return film([
    { dur: 2.3, cam: [[x + ux * 2.5 + sx * 0.75, 1.78, z + uz * 2.5 + sz * 0.75], [x + ux * 2.35 + sx * 0.7, 1.75, z + uz * 2.35 + sz * 0.7]], look: (_u, h) => brow(h, -0.12), fov: 36, blur: 0.45, focus: "hero", shake: 0.8, start: (h) => { h.at(x, z, yaw); h.mood("worried"); h.gaze(o); } },
    { dur: 2.1, cam: [[x + ux * 1.15 - sx * 0.7, 1.6, z + uz * 1.15 - sz * 0.7], [x + ux * 1.05 - sx * 0.62, 1.6, z + uz * 1.05 - sz * 0.62]], look: (_u, h) => brow(h, -0.05), fov: 28, blur: 0.8, shake: 0.5, play: (u, dt, h) => { if (once(u, dt, 2.1, 0.3)) h.gaze([x + ux * 0.6, 0.6, z + uz * 0.6]); if (once(u, dt, 2.1, 0.4)) h.sfx("breath", 0.6); if (once(u, dt, 2.1, 0.72)) h.nod(); } },
  ], { lines: [{ at: 0.2, for: 3.6, who: "Officer", text }], finish: (h) => { h.gaze(null); h.mood("calm"); } });
}

// ---------- five applications out ----------
export const EVENING_P = 0.285; // where in the day it leaves the town: the lights on, the sky not yet black
const J = JETTY, END_Z = J.z0 + 0.75, ACROSS: V3 = [J.x, 3.2, 40];
const dusk = (h: Hero, p: number) => { const d = dayAt(p); h.light(d.night > 0.5 ? "dusk" : "golden", d); };
const water = (dt: number) => set.mirror?.step(dt);
const tall = () => innerWidth < innerHeight; // an upright phone: him nearer the middle
/** The evening after the fifth one: a walk to the end of the jetty, and the town lighting up across the water, a little later in every shot. */
export const EVENING = film([
  { // the lake at sundown, one person walking out over it
    dur: 5.6, cam: [[8.6, 1.0, 87.6], [9.4, 0.95, 86.4]], look: [[J.x - 1.2, 1.35, J.z0 + 0.6], [J.x - 1.6, 1.4, J.z0 - 0.6]], fov: [40, 37], fade: [1.4, 0], blur: 0.15, focus: "hero",
    start: (h) => { dusk(h, 0.172); set.mirror?.on(true); h.at(J.x, J.z1 + 0.9, 0); h.mood("tired"); h.gaze(null); }, play: (u, dt, h) => { h.walk(J.x, END_Z, 1.25, dt); water(dt); if (once(u, dt, 5.6, 0.5)) h.sfx("lap", 0.5); },
  },
  { // five of them. Sent.
    dur: 5, cam: [[J.x + 0.95, 1.98, J.z0 - 1.15], [J.x + 0.78, 2.0, J.z0 - 0.9]], look: (_u, h) => brow(h, -0.05), fov: 27, ease: "none", blur: 0.85, shake: 0.15,
    start: (h) => { dusk(h, 0.19); h.at(J.x, END_Z, 0); h.gaze([J.x - 0.3, 0.2, J.z0 - 1.6]); }, play: (u, dt, h) => { water(dt); if (once(u, dt, 5, 0.3)) h.sfx("breath", 0.6); if (once(u, dt, 5, 0.5)) { h.gaze(ACROSS); h.mood("calm"); } },
  },
  { // over his shoulder: the first windows, and the same windows in the water
    dur: 5.4, cam: (u) => [J.x + (tall() ? -0.42 : -1.15) + 0.15 * u, 1.95, J.z0 + 4.3 - 0.7 * u], look: (u) => [J.x + (tall() ? 0.2 : -0.6) + 0.15 * u, 2.2, 60], fov: [38, 35], blur: 0.2, focus: [J.x, 3, 50],
    start: (h) => dusk(h, 0.222), play: (u, dt, h) => { water(dt); if (once(u, dt, 5.4, 0.25)) h.sfx("lap", 0.4); },
  },
  { // close, from the side: the lights are in his eyes now
    dur: 5, cam: [[J.x - 1.5, 2.02, END_Z - 0.42], [J.x - 1.34, 2.04, END_Z - 0.34]], look: (_u, h) => brow(h, -0.03), fov: 26, ease: "none", blur: 0.9, shake: 0.12,
    start: (h) => { h.light("dusk", { ...dayAt(0.245), exp: 1.75, hemi: 1.25 }); h.gaze(ACROSS); }, play: (u, dt, h) => { water(dt); if (once(u, dt, 5, 0.42)) h.mood("happy"); if (once(u, dt, 5, 0.7)) h.gaze([J.x, 7, 40]); },
  },
  { // small against all of it, and not lost in it
    dur: 6.6, cam: [[J.x + 1.6, 3.0, J.z1 + 4.2], [J.x + 2.6, 6.4, J.z1 + 9]], look: [[J.x - 1.5, 3.0, 62], [J.x - 3, 4.6, 50]], fov: [40, 46], ease: "in", fade: [0, 0.8],
    start: (h) => { dusk(h, EVENING_P); h.at(J.x, END_Z, 0); h.sfx("swell", 0.7); }, play: (_u, dt) => water(dt),
  },
], {
  score: [[5.2, "alone", 0, 4], [16.2, "full"]], // the whole tune, everyone, over the lights
  lines: [
    { at: 6.4, for: 3.6, who: "You", text: "Five applications. Sent, sent, sent, sent, sent." },
    { at: 11.4, for: 4.4, who: "You", text: "From a school gate in Kathmandu to a lake in Maryland." },
    { at: 16.8, for: 3.8, who: "You", text: "One of them is going to answer." },
  ],
  finish: (h) => { set.mirror?.on(false); h.gaze(null); h.mood("calm"); h.at(J.x, J.z0 + 2.2, 0); },
});
