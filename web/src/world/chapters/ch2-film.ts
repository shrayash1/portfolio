import * as THREE from "three";
import { film } from "../engine/sequence";
import type { Character } from "../engine/characters";
import type { Hero, SequenceSpec, Shot, V3 } from "./types";
import { CLIPS } from "../story/vlogs";
import { AMB_POKHARA, AMB_RIDE } from "./ambience";
import { ROAD, FALLS } from "./ch2-falls";
import { BCAM, GG, KX, KZ, LC, LOOP_CUT, TH, TS, TRIP_AIR, TRIP_PEOPLE, tsomgoH, type buildTrip, type TripKey } from "./ch2-trip";
import { GRADS, PKX, PKZ, MACHHA } from "./ch2-pokhara";
import { GATE_Z, HERO_X, ROW_A, Y } from "./ch2-scene";

const home = (h: Hero) => h.at(10.2, GATE_Z, Math.PI / 2); // from far away, back to the gate he left by (looking in at the college)

// Chapter 2's scenes. The ride to Simba Falls: the three bikes come round the bend, he films himself, the friends wave back, and then
// they stand under the water. `cast` is filled by build(); anyone who failed to load is simply not there.
export type Rider = { g: THREE.Group; bike: THREE.Object3D; c: Character; free?: number }; // free: his right hand is off the bar (0..1)
export const SEAT = 0.4; // lifts a "driving" rider (pelvis 0.54 m up in the clip) onto the bike seat (0.87 m)
export const cast: { friends: (Rider | undefined)[]; me?: Rider; time: number } = { friends: [], time: 0 };
const LEN = ROAD.getLength(), SPEED = 9.5; // m/s
const onRoad = (u: number, side: number) => { const p = ROAD.getPointAt(THREE.MathUtils.clamp(u, 0, 1)), t = ROAD.getTangentAt(THREE.MathUtils.clamp(u, 0, 1)); return { x: p.x + t.z * side, z: p.z - t.x * side, yaw: Math.atan2(-t.x, -t.z), t }; };
const ride = (r: Rider | undefined, u: number, side: number) => { if (!r) return; const q = onRoad(u, side); r.g.position.set(q.x, 0.05, q.z); r.g.rotation.y = q.yaw; r.c.root.position.setX(0).setY(SEAT); /* (how far forward they sit is holdOn's) */ r.c.root.rotation.y = 0; r.c.play("loop"); };
/** Where the three are along the road: him at `u`, the friends a little ahead or behind. */
let at = 0; const pack = (u: number, a: number, b: number) => { at = u; ride(cast.me, u, 0.75); ride(cast.friends[0], u + a / LEN, -0.7); ride(cast.friends[1], u + b / LEN, 0.55); };
const by = (dx: number, y: number, dz: number, side = 0.75): V3 => { const q = onRoad(at, side); return [q.x + q.t.x * dz + q.t.z * dx, 0.05 + y, q.z + q.t.z * dz - q.t.x * dx]; }; // from the bike: right (−) or left (+), up, forward
const go = (dt: number) => (dt * SPEED) / LEN;
const offstage = (h: Hero) => h.at(400, 400, 0, -60);
/** Off the bikes: parked by the road, the friends standing on the bank with him. */
const arrive = () => {
  const [x, , z] = [FALLS[0], 0, FALLS[2]]; if (cast.me) { cast.me.g.position.set(x + 3.6, 0.05, z + 27); cast.me.g.rotation.y = 0.5; cast.me.c.root.position.y = -50; }
  [[-1.75, 18.9, -0.3], [1.9, 18.2, 0.35]].forEach(([dx, dz, yaw], i) => { const r = cast.friends[i]; if (!r) return; r.g.position.set(x + dx, 0.05, z + dz); r.g.rotation.y = yaw; r.bike.visible = false; r.c.root.position.set(0, 0, 0); r.c.play("idle"); });
};
const mounted = () => { for (const r of [...cast.friends, cast.me]) if (r) r.bike.visible = true; };
const F = FALLS[0], W = FALLS[2];

export const RIDE = film([
  { dur: 3.6, cam: [[408.6, 1.5, 12], [408.4, 1.6, 12.6]], look: () => { const p = onRoad(at + 6 / LEN, 0); return [p.x, 1.6, p.z]; }, fov: 21, ease: "none", fade: [0.7, 0], start: (h) => { offstage(h); mounted(); pack(0.05, 9, 4.5); }, play: (_u, dt) => pack(at + go(dt), 9, 4.5) },
  {
    dur: 4.4, cam: () => by(0.34, 1.62, 1.02), look: () => by(0, 1.5, 0), fov: 46, ease: "none", shake: 1, blur: 0.4,
    start: () => { pack(0.2, 12, 6); const c = cast.me?.c; c?.face?.mood("happy"); c?.face?.say("Hey everyone, welcome back to the channel!"); }, play: (_u, dt) => { pack(at + go(dt), 12, 6); cast.me?.c.gaze?.(new THREE.Vector3(...by(0.34, 1.62, 1.02))); },
  },
  {
    dur: 3.4, cam: () => by(0, 1.62, 0.5), look: () => by(-0.4, 1.35, 7), fov: 44, ease: "none", shake: 0.8,
    start: () => { cast.me?.c.face?.say(null); cast.me?.c.gaze?.(null); cast.friends[0]?.c.face?.mood("happy"); cast.friends[0]?.c.face?.say("Wave for the camera!"); pack(0.42, 6.5, 10); }, play: (u, dt) => { pack(at + go(dt), 6.5, 10); const f = cast.friends[0]?.c, w = THREE.MathUtils.smoothstep(u, 0.12, 0.3) * (1 - THREE.MathUtils.smoothstep(u, 0.82, 1)); f?.gaze?.(w > 0.3 ? new THREE.Vector3(...by(0, 1.6, 0.4)) : null); if (cast.friends[0]) cast.friends[0].free = w; f?.pose?.({ wave: { blend: w, t: cast.time, kind: "raise" } }); },
  },
  { dur: 3, cam: () => by(3.2, 0.85, 1.9), look: () => by(-0.6, 1.05, 0.8), fov: 42, ease: "none", shake: 0.35, start: (h) => { h.clip?.(CLIPS.falls); cast.friends[0]?.c.gaze?.(null); cast.friends[0]?.c.pose?.({}); pack(0.6, 3.4, -4); }, play: (_u, dt) => pack(at + go(dt), 3.4, -4) },
  {
    dur: 5.6, cam: [[F + 0.9, 1.15, W + 26.4], [F + 0.6, 1.5, W + 25]], look: [[F, 1.5, W + 18], [F, 9.5, W + 1], [F, 10.6, W]], fov: [38, 56],
    start: (h) => { arrive(); h.at(F + 0.1, W + 21.8, 0, 0.05); h.mood("awe"); h.gaze([F, 24, W]); }, play: (_u, dt, h) => void h.walk(F + 0.05, W + 18.6, 0.95, dt),
  },
  {
    dur: 4.4, cam: (_u, h) => [h.pos.x - 0.62, 1.52, h.pos.z - 1.42], look: (_u, h) => [h.pos.x, 1.56, h.pos.z], fov: 25, blur: 0.75, shake: 0.2, fade: [0, 0.9],
    start: (h) => { h.at(F + 0.05, W + 18.6, 0, 0.05); h.gaze([F, 17, W]); }, play: (u, _dt, h) => { if (u > 0.5) { h.gaze([F - 1.6, 1.55, W + 10]); h.mood("happy"); } },
  },
], {
  finish: home, clip: CLIPS.ride, hideWorld: true, rec: true, ambience: AMB_RIDE, score: [[3.2, "full"]], title: "Shrayash's Vlogs · Way to Simba Falls", // the real ride plays, muted, in a corner, then the real falls
  lines: [
    { at: 4.2, for: 3.4, who: "You", text: "Hey everyone, welcome back to the channel!" },
    { at: 8.5, for: 2.6, who: "Friend", text: "Wave for the camera!" },
    { at: 20.6, for: 3.2, who: "You", text: "Worth every bump on that road." },
  ],
});

// ---- graduation, Pokhara: the lake, up the aisle in his gown, his face, the mountain, and the class photo ----
export const hall: { me?: Character; class: Map<string, Character> } = { class: new Map() }; // class: by the name in GRADS / FACULTY
const put = (c: Character | undefined, x: number, z: number, yaw: number) => { if (c) { c.root.position.set(PKX + x, 0, PKZ + z); c.root.rotation.y = yaw; } };
const seats = () => { for (const p of GRADS) put(hall.class.get(p.name), p.x, p.z, p.ry); };
const step = (dt: number, speed: number) => { const c = hall.me; if (!c) return; c.setMotion(speed); c.root.position.z += speed * dt; }; // up the aisle (+z)
const his = (dx: number, y: number, dz: number): V3 => { const p = hall.me?.root.position; return [(p?.x ?? PKX + 40) + dx, y, (p?.z ?? PKZ + 60) + dz]; };
const eyes = (): V3 => { const h = hall.me?.headAt?.(new THREE.Vector3()); return h ? [h.x, h.y - 0.05, h.z] : his(0, 1.55, 0); };
const GX = 7, GZ = 58; // where the class stands for the photo: beside the stage, the mountain behind them
const POSE = [["male-10", -1.75, 0.35, 0.2], ["female-08", -0.85, 0.15, 0.08], ["male-06", 0.9, 0.2, -0.1], ["female-09", 1.75, 0.4, -0.2], ["male-05", -1.3, 1.25, 0.1], ["male-15", 1.35, 1.3, -0.1]] as const;
let snapped = false;
export const POKHARA = film([
  { dur: 4.8, cam: [[PKX - 1.5, 1.25, PKZ - 67], [PKX + 1.5, 1.5, PKZ - 60.5]], look: [[MACHHA[0] - 24, 78, MACHHA[2]], [MACHHA[0] - 18, 74, MACHHA[2]]], fov: 30, ease: "none", fade: [1, 0], start: (h) => { h.at(PKX, 900, 0, -60); seats(); put(hall.me, 40, 53, Math.PI); hall.me?.face?.mood("proud"); } },
  { dur: 3.4, cam: () => his(0.95, 1.5, -2.7), look: () => his(-0.15, 1.6, 6), fov: 40, ease: "none", shake: 0.3, start: () => put(hall.me, 40, 55, Math.PI), play: (_u, dt) => step(dt, 1.05) },
  {
    dur: 4.2, cam: () => his(-0.62, 1.6, 1.75), look: eyes, fov: 25, ease: "none", blur: 0.7, shake: 0.35,
    start: () => put(hall.me, 40, 59, Math.PI), play: (u, dt) => { const c = hall.me; step(dt, 0.95); c?.gaze?.(new THREE.Vector3(...(u < 0.42 ? his(0.3, 1.9, 12) : [MACHHA[0], 230, MACHHA[2]] as V3))); if (u > 0.5) c?.face?.mood("happy"); },
  },
  { dur: 2.8, cam: [[PKX + 16, 1.7, PKZ + 40], [PKX + 16.6, 1.8, PKZ + 40]], look: [[MACHHA[0], 128, MACHHA[2]], [MACHHA[0], 136, MACHHA[2]]], fov: 19, ease: "out" },
  {
    dur: 4.3, cam: [[PKX + GX, 0.95, PKZ + GZ - 6], [PKX + GX, 0.95, PKZ + GZ - 5.5]], look: [PKX + GX + 0.5, 2.35, PKZ + GZ + 1], fov: 37, ease: "out", fade: [0, 0.22], white: true,
    start: () => { put(hall.me, GX, GZ, 0); hall.me?.play("loop"); hall.me?.face?.mood("happy"); hall.me?.gaze?.(new THREE.Vector3(PKX + GX, 1.5, PKZ + GZ - 5)); for (const [n, x, z, yaw] of POSE) { const c = hall.class.get(n); put(c, GX + x, GZ + z, yaw); c?.gaze?.(new THREE.Vector3(PKX + GX, 1.5, PKZ + GZ - 5)); } },
    play: (u, _dt, h) => { if (u > 0.94 && !snapped) { snapped = true; h.sfx("click"); } },
  },
], {
  clip: CLIPS.graduation, hideWorld: true, title: "Graduation day · Pokhara", ambience: AMB_POKHARA, score: [[4.6, "warm", 0, 6]],
  lines: [{ at: 0.9, for: 3.6, who: "You", text: "Pokhara. The whole class, one last time." }, { at: 12.5, for: 3.6, who: "You", text: "Even Machhapuchhre showed up for the photo." }],
  finish: (h) => { home(h); snapped = false; hall.me?.gaze?.(null); for (const c of hall.class.values()) c.gaze?.(null); },
});

// ---- Sikkim and Darjeeling: four stops, each the place first and then him in it ----
export const hills: { set?: ReturnType<typeof buildTrip>; folk: Character[]; time: number; lamp?: V3 } = { folk: [], time: 0 }; // lamp: where the chapter's one lamp hangs instead of in a room (a shop window's light on a face)
const stop = (key: TripKey, title: string, clip: SequenceSpec["clip"], at: number, len: number, text: string, shots: Shot[]) => {
  const air = TRIP_AIR[key], first = shots[0].start; // each stop has its own light and air, whatever the player picked
  shots[0].start = (h) => { h.light(key === "gangtok" ? "dusk" : key === "tiger" ? "golden" : "morning", key === "gangtok" ? undefined : { ...(key === "tiger" ? { elev: 7, az: 262, hemi: 0.5, exp: 0.6 } : (key === "tsomgo" ? { hemi: 0.4, si: 3.4, exp: 0.44, clouds: 0.7, az: 118, elev: 26 } : { hemi: 0.5, si: 4.6, exp: 0.52, clouds: 0.7 })), ...(air && { fog: air.fog, dens: air.dens }) }); first?.(h); };
  return film(shots, { finish: home, group: "trip", groupLabel: "Skip trip", hideWorld: true, title, clip, lines: [{ at, for: len, who: "You", text }] });
};
const face = (dx: number, dy: number, dz: number) => (_u: number, h: Hero): V3 => [h.pos.x + dx, h.pos.y + dy, h.pos.z + dz];
const toHead = (_u: number, h: Hero): V3 => { const p = h.head(); return [p.x, p.y - 0.07, p.z]; };
const cold = (h: Hero) => hills.set?.breathe(h.head(), h.yaw(), hills.time);
const SHORE = [TS.x + 2, TS.z + 3.4] as const, shoreY = tsomgoH(...SHORE);
const TSOMGO = stop("tsomgo", "Tsomgo Lake · Sikkim", CLIPS.tsomgo, 4.6, 3.2, "Cold enough to freeze a momo. Worth it.", [
  { dur: 4.2, cam: [[TS.x + 6, tsomgoH(TS.x + 6, TS.z - 17) + 1.5, TS.z - 17], [TS.x + 4.6, tsomgoH(TS.x + 4.6, TS.z - 14) + 1.5, TS.z - 14]], look: [[TS.x + 2.5, shoreY + 4.2, TS.z + 12], [TS.x + 3, shoreY + 5.4, TS.z + 14]], fov: 42, start: (h) => { h.at(...SHORE, Math.PI, shoreY); h.gaze([TS.x + 30, 60, TS.z + 140]); h.mood("awe"); }, play: (_u, _dt, h) => cold(h) },
  { dur: 4, cam: face(-0.55, 1.62, -1.85), look: toHead, fov: 27, blur: 0.7, shake: 0.5, start: (h) => { h.at(...SHORE, Math.PI * 0.72, shoreY); h.gaze([TS.x + 1.4, shoreY + 1.6, TS.z + 1.4]); }, play: (u, dt, h) => { h.face(0.24, dt); cold(h); if (u > 0.55) h.mood("happy"); } },
]);
const GANGTOK = stop("gangtok", "Gangtok at night", CLIPS.gangtok, 2.4, 5.2, "MG Marg at night: spotless streets, endless momos. I could live here.", [
  { dur: 3.4, cam: [[GG.x + 1.9, 1.2, GG.z - 5], [GG.x + 1.8, 1.35, GG.z - 2.6]], look: [[GG.x + 1.4, 3.1, GG.z + 30], [GG.x + 1, 3.5, GG.z + 30]], fov: 42, ease: "none", start: (h) => { TRIP_PEOPLE.forEach((p, i) => hills.set?.stand(hills.folk[i], "gangtok", GG.x + p.x, 0.1, GG.z + p.z, p.ry)); h.at(GG.x + 3, GG.z + 2.4, Math.PI, 0.1); h.gaze([GG.x - 7, 5, GG.z + 20]); }, play: (_u, dt, h) => void h.walk(GG.x + 3, GG.z + 30, 1.1, dt) },
  { dur: 4.6, cam: face(-0.5, 1.6, -2.05), look: toHead, fov: 28, ease: "none", blur: 1, shake: 0.7, start: (h) => { h.at(GG.x + 2.9, GG.z + 41, 0, 0.1); h.mood("happy"); }, play: (u, dt, h) => { h.walk(GG.x + 2.9, GG.z + 30, 1, dt); hills.lamp = [h.pos.x + 1.7, 2.3, h.pos.z - 1.5]; h.gaze(u < 0.38 ? [h.pos.x + 4.4, 3.2, h.pos.z - 4] : [h.pos.x - 0.5, 1.7, h.pos.z - 2]); } },
]);
const BATASIA = stop("batasia", "Batasia Loop · Darjeeling", CLIPS.batasia, 4.2, 4, "A toy train older than my grandparents, still doing loops. Respect.", [
  { dur: 8.6 * LOOP_CUT, cam: BCAM, look: [[LC.x + 10, 4, LC.z + 26], [LC.x + 16, 6, LC.z + 34]], fov: 40, start: (h) => { hills.lamp = undefined; h.at(LC.x + 0.4, LC.z + 15.3, Math.PI * 0.75, 0.05); } },
  {
    dur: 8.6 * (1 - LOOP_CUT), cam: [[LC.x - 1, 1.5, LC.z + 12.4], [LC.x - 0.8, 1.55, LC.z + 12.7]], look: [LC.x + 0.1, 1.5, LC.z + 16], fov: 36, blur: 0.35, shake: 0.4,
    start: (h) => { h.at(LC.x + 0.4, LC.z + 15.3, Math.PI + 0.7, 0.05); h.mood("awe"); }, play: (u, dt, h) => { const a = Math.PI / 2 - 0.42 + 0.95 * u, x = LC.x + Math.cos(a) * 20, z = LC.z + Math.sin(a) * 20; if (u < 0.6) { h.face(Math.atan2(h.pos.x - x, h.pos.z - z), dt * 0.7); h.gaze([x, 1.6, z]); } else { h.face(0.35, dt); h.gaze([LC.x - 0.8, 1.55, LC.z + 12.7]); h.mood("happy"); } },
  },
]);
const RAILING = [TH.x - 0.5, TH.z + 2.2] as const;
const TIGER_HILL = stop("tiger", "Tiger Hill sunrise", CLIPS.tigerHill, 1, 5.8, "Up at four a.m. for this. Kanchenjunga, you were worth every yawn.", [
  { dur: 3.6, cam: face(-0.75, 1.58, 1.7), look: toHead, fov: 27, blur: 0.5, shake: 0.35, fade: [1, 0], start: (h) => { h.at(...RAILING, Math.PI, 0.3); h.gaze([KX, 160, KZ]); [[2.1, 2.2, 0.2], [-2.4, 2.1, -0.25], [3.4, 2.3, 0.1]].forEach(([x, z, r], i) => hills.set?.stand(hills.folk[i], "tiger", TH.x + x, 0.3, TH.z + z, Math.PI + r)); }, play: (u, _dt, h) => { cold(h); if (u > 0.4) h.mood("awe"); } },
  { dur: 2.4, cam: [[TH.x + 2, 4, TH.z + 5], [TH.x + 1, 4, TH.z + 5]], look: [[KX - 10, 176, KZ], [KX + 5, 184, KZ]], fov: 15 },
  { dur: 3.8, cam: [[TH.x + 1.7, 1.55, TH.z - 4.6], [TH.x + 1.1, 2.5, TH.z - 3.4]], look: [[TH.x - 0.2, 3.3, TH.z + 12], [TH.x - 0.4, 4.4, TH.z + 12]], fov: 44, ease: "out", start: (h) => h.at(...RAILING, Math.PI, 0.3), play: (_u, _dt, h) => cold(h) },
]);
export const TRIP = [TSOMGO, GANGTOK, BATASIA, TIGER_HILL];

// ---- the campus: the first morning at NCIT, and the first game that runs ----
const IN = 12; // where play starts (z)
const lerp3 = (a: V3, b: V3, u: number) => a.map((v, i) => v + (b[i] - v) * u) as V3;
export const FIRST_DAY = film([
  { dur: 4.6, cam: [[-7.5, 8.4, 31], [-5, 6, 25]], look: [[3, 5.4, -10], [1.6, 4, -8]], fov: 33, fade: [1.5, 0], start: (h) => { h.at(0.1, 21.5, 0); h.sfx("bell", 0.5); }, play: (_u, dt, h) => void h.walk(0.1, IN + 2, 1.15, dt) },
  { dur: 2.6, cam: (_u, h) => [h.pos.x + 0.7, 0.5, h.pos.z + 2.7], look: (_u, h) => [h.pos.x - 0.3, 1.5, h.pos.z - 3], fov: 42, ease: "none", blur: 0.35, focus: "hero", shake: 0.5, start: (h) => h.at(0.1, 18.4, 0), play: (_u, dt, h) => void h.walk(0.1, IN, 1.15, dt) },
  {
    dur: 5, cam: (_u, h) => [h.pos.x - 0.8, 1.62, h.pos.z - 1.35], look: (_u, h) => { const e = h.head(); return [h.pos.x, e.y - 0.12, h.pos.z]; }, fov: 25, ease: "none", blur: 0.9, shake: 0.6,
    start: (h) => { h.at(0.1, 17.2, 0); h.mood("worried"); h.gaze([2.5, 7.5, -8]); }, play: (u, dt, h) => { h.walk(0.1, IN, u < 0.55 ? 0.95 : 0.55, dt); if (u > 0.36) h.mood("awe"); if (u > 0.68) { h.mood("warm"); h.gaze([0.4, 2, 2]); } },
  },
  {
    dur: 3, cam: (u, h) => lerp3([h.pos.x + 0.8, 1.2, h.pos.z + 1.9], h.follow().pos, u), look: (u, h) => lerp3([h.pos.x - 0.2, 2.1, h.pos.z - 6], h.follow().look, u), fov: [36, 58],
    start: (h) => { h.at(0, IN + 1.6, 0); h.gaze(null); }, play: (_u, dt, h) => void h.walk(0, IN, 1.05, dt),
  },
], { opening: true, score: [[4.4, "warm", 0, 4]], lines: [{ at: 7.6, for: 4.8, who: "You", text: "NCIT. Four years of code, deadlines and too much chiya start here." }], finish: (h) => h.at(0, IN, 0) });

export const coder: { me?: Character; frame: number; glow?: boolean } = { frame: 0 }; // him at the lab's computer (a second copy, seated); glow: the screen lights his face
const DESK = ROW_A + 0.75, GLASS: V3 = [HERO_X, 1.12, ROW_A - 0.2], brow = (): V3 => { const h = coder.me?.headAt?.(new THREE.Vector3()); return h ? [h.x, h.y - 0.07, h.z] : [HERO_X, 1.25, DESK]; };
export const IT_WORKS = film([
  { dur: 2.8, cam: [[HERO_X + 0.5, 1.5, DESK + 0.85], [HERO_X + 0.4, 1.42, DESK + 0.5]], look: [[HERO_X - 0.05, 1.08, ROW_A - 0.1], [HERO_X, 1.08, ROW_A - 0.1]], fov: 38, blur: 0.4, shake: 0.2, start: (h) => { h.at(HERO_X + 3.2, DESK + 0.3, 0); const c = coder.me; c?.face?.mood("focus"); c?.gaze?.(new THREE.Vector3(...GLASS)); h.sfx("click", 0.6); } },
  {
    start: () => { coder.glow = true; },
    dur: 4.8, cam: [[HERO_X - 0.52, 1.3, ROW_A - 0.16], [HERO_X - 0.46, 1.27, ROW_A - 0.1]], look: brow, fov: 33, blur: 0.75, shake: 0.25,
    play: (u) => { const c = coder.me; if (!c) return; if (u < 0.34) c.gaze?.(new THREE.Vector3(HERO_X + 0.12 * Math.sin(u * 40), 1.12 + 0.05 * Math.abs(Math.sin(u * 26)), GLASS[2])); else if (u < 0.62) c.face?.mood("awe"); else { c.face?.mood("happy"); if (u > 0.8) c.gaze?.(new THREE.Vector3(HERO_X - 1.4, 1.35, ROW_A + 1)); } if (u > 0.36) c.face?.say(u < 0.8 ? "It works. It actually works!" : null); },
  },
  { dur: 3, cam: [[HERO_X + 3.4, 1.85, DESK + 4.6], [HERO_X + 3.6, 2, DESK + 5]], look: [[HERO_X + 0.4, 1.1, DESK], [HERO_X + 0.6, 1.1, DESK]], fov: 38, ease: "none", start: () => { coder.glow = false; } },
], { hidePlayer: true, score: [[2.8, "thought", 4, 8]], lines: [{ at: 4.5, for: 3.2, who: "You", text: "It works. It actually works!" }], finish: (h) => { coder.glow = false; coder.me?.gaze?.(null); coder.me?.face?.say(null); h.at(HERO_X, ROW_A + 1.1, 0); } });
