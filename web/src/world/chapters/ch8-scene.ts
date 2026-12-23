import * as THREE from "three";
import { detailed, dapple, fineLeaves, leafCrown, leafMat, ripples } from "../engine/surface";
import { put as rawPut, rbox, tint, mergeBuckets } from "../engine/build";
import { qualityNow } from "../engine/renderer";
import { room, desk, chair, canvasTexture, poster, fitFont, kitMats, type RoomSpec } from "../engine/kit";
import { light, makeLoop, type Loop } from "../engine/traffic";
import type { Vehicle } from "../engine/fleet";
import { localThumb, VLOGS } from "../story/vlogs";
import { newProp, DEBRIS_CAP, type Prop, type PropKind, type Bit } from "../engine/props";
import type { CarState } from "../engine/car";
import { LAMPS_ON, NIGHT } from "./ch8-autos";
import { splitWheels, CHARRED, KENNEY_CARS, Q_CARS, type CarModel } from "./ch8-cars";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { DOWNTOWN_DIMS, DOWNTOWN_SETS, NO_KITS, downtownMats, natureMats, fit, type DowntownModel, type Kits } from "./ch8-kits";
import { ROADS, RH, LANE, PARK, SIDE, SLAB, EDGE, ART, BOUNDS, CAR_BOUNDS, groundY as townY, TENT, HOUSES, houseFront, JOG, PARK_PLOT, LAKE, DISTRICT_COLLIDERS, POLICE_DOOR, buildDistricts, districtsInView, type District } from "./ch8-districts";
import { awningRun, joiner, shopfront, upper } from "./ch8-fronts";
import { cabinetShape, farTrunk, propShapes, youngTrunk } from "./ch8-props";
import { WUST_DOOR, COLUMNS, CAMPUS_LAMPS, CAMPUS_COLLIDERS, CAMPUS_TREES, CAMPUS_BENCHES, HEDGES, buildCampus, campusMats, campusY, fallenLeaves } from "./ch8-campus";
export { ROADS, RH, LANE, PARK, SIDE, SLAB, EDGE, ART, BOUNDS, CAR_BOUNDS, TENT, POLICE_DOOR, WUST_DOOR, COLUMNS };
/** The ground's height (the town's, and the campus porch's). */
export const groundY = (x: number, z: number) => Math.max(townY(x, z), Math.abs(x) < 14 && z < -30 && z > -54 ? campusY(x, z) : 0);
/** Ch.8's sun over the town (degrees): low in the south-west, so the hall's front and the streets are lit. */
export const SUN8 = { az: 322, elev: 25 };

// Ch.8 · Maryland: a US downtown of 3 × 3 blocks on a street grid (right-hand traffic, two lanes and a parking strip each
// way), traffic lights at the junctions, sidewalks with autumn trees, storefronts, a red-brick colonial campus (WUST);
// around it the districts (ch8-districts.ts); breakable street props; and, off the map, the WUST lecture room.

export const JUNCTIONS: [number, number][] = ROADS.flatMap((x) => ROADS.map((z) => [x, z] as [number, number]));
export const LIT = JUNCTIONS.filter(([x, z]) => !(Math.abs(x) === 60 && Math.abs(z) === 60)); // the corners just turn
export const LIMIT_SIGNS: [number, number, number][] = [[-7.5, -26.5, 0], [26.5, 7.5, Math.PI / 2], [-26.5, -7.5, -Math.PI / 2], [7.5, 26.5, Math.PI], [-40, -66.7, 0], [40, 66.7, Math.PI]]; // x, z, facing

/** A block's slab (inside the streets): cell i (x), j (z), 0..2. */
export const block = (i: number, j: number) => ({ x0: ROADS[i] + RH, x1: ROADS[i + 1] - RH, z0: ROADS[j] + RH, z1: ROADS[j + 1] - RH });
const inner = (i: number, j: number) => { const b = block(i, j); return { x0: b.x0 + 3, x1: b.x1 - 3, z0: b.z0 + 3, z1: b.z1 - 3 }; };

// ---------- the places ----------
export const SPAWN: [number, number] = [0, -27.6]; // on the sidewalk outside WUST (the campus: ch8-campus.ts)
export const PLAYER_CAR = { x: 7, z: -20 - PARK, yaw: Math.PI / 2 }; // parked at the kerb, nose west (the westbound side)
export const BUS_STOP = { x: 8.5, z: -27.9 }; // on the sidewalk (the block ends at x 14, the cross street beyond), clear of the corner signal at 12.7

type Shop = { x0: number; x1: number; z0: number; z1: number; h: number; color: number; front: "n" | "s" | "e" | "w"; sign: string; signBg: string; signFg: string; awning: number; model?: DowntownModel };
// the job hunt's places, then the ordinary shops (one per remaining quadrant)
const Q = (i: number, j: number, qx: 0 | 1, qz: 0 | 1) => { const b = inner(i, j), mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2; return { x0: qx ? mx + 0.5 : b.x0, x1: qx ? b.x1 : mx - 0.5, z0: qz ? mz + 0.5 : b.z0, z1: qz ? b.z1 : mz - 0.5 }; };
export const PLACES = {
  tech: { ...Q(2, 0, 0, 1), h: 16, color: 0x7d8a96, front: "w", sign: "BRIGHTLOOP TECH · Now hiring: Game Developer", signBg: "#14324f", signFg: "#e8f4ff", awning: 0x14324f },
  cafe: { ...Q(0, 1, 1, 0), h: 6, color: 0xb98a5a, front: "e", sign: "Maple & Bean Café · Coffee · Wi-Fi", signBg: "#3b2416", signFg: "#ffd9a0", awning: 0x7a2e22 },
  studio: { ...Q(2, 2, 0, 0), h: 8, color: 0x5b4a6e, front: "w", sign: "Little Lantern Games · Indie Studio", signBg: "#241a35", signFg: "#ffcf6b", awning: 0x3d2b5a },
  library: { x0: inner(0, 2).x0 + 11.5, x1: inner(0, 2).x1, z0: inner(0, 2).z0, z1: inner(0, 2).z1, h: 11, color: 0xa8a08e, front: "e", sign: "Maryland Public Library", signBg: "#1e3a2c", signFg: "#f3ecd8", awning: 0x1e3a2c },
} satisfies Record<string, Shop>;
const out = (s: Shop, d = 1.5): [number, number] => { const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2; return ({ n: [cx, s.z0 - d], s: [cx, s.z1 + d], e: [s.x1 + d, cz], w: [s.x0 - d, cz] } as const)[s.front] as [number, number]; };
/** The job hunt: where you apply (on the sidewalk at each door). */
export const APPLY = { tech: out(PLACES.tech), cafe: out(PLACES.cafe), fair: [TENT.x, TENT.z + TENT.d / 2 + 0.9] as [number, number], studio: out(PLACES.studio), library: out(PLACES.library) };

const SHOP_NAMES: [string, string, string, number][] = [ // sign, background, letters, awning
  ["Chesapeake Bakery", "#6b3b1f", "#ffe7c2", 0x9b4a2a], ["Old Line Books", "#22313f", "#f5e6c8", 0x2e4a5e], ["Corner Pharmacy", "#f2f2f2", "#c0262d", 0x2b7a4b],
  ["Tony's Pizza", "#1f5a2c", "#fff4d6", 0xb3261e], ["Harbor Hardware", "#c9541c", "#fff7e8", 0x6a2c12], ["Crab Shack Deli", "#b83a26", "#fff3e0", 0xd9a441],
  ["Blue Door Barber", "#1e2b4a", "#ffffff", 0x2a4b8c], ["Fern & Petal Florist", "#3f5e3a", "#fdf1f4", 0x9c5a7a], ["Laundry Lane", "#e7eef5", "#2a5d9c", 0x5c8ac2],
  ["Sunrise Yoga", "#f6d7a7", "#7a3b1d", 0xd68a3a], ["First Savings Bank", "#18324d", "#e9d8a6", 0x18324d], ["Pixel Arcade Bar", "#160f2b", "#ff7ad9", 0x3a1f6b],
];

// the side quests: arcade cabinets around town, by a wall, facing the street (x, z, facing)
export const CABINETS: [number, number, number][] = [ // on the sidewalks, a step from the shop fronts; facing: forward is (-sin, -cos)
  [-28.4, -45, -Math.PI / 2], [28.4, 8, Math.PI / 2], [-12.6, 12, Math.PI / 2], [-6, 28.4, 0],
  [-51.6, -74, Math.PI / 2], [45, 28.4, 0], [-86, 10.6, Math.PI], [30, 72, 0], // ... and out in the districts: a front yard, the gas station, the park
];

// ---------- the lecture room (off the map: only seen in the opening) ----------
export const CLASS: RoomSpec = { x: 0, z: 420, w: 12, d: 10, h: 3.6, door: { side: "s", width: 1.6, height: 2.4 } };
export const DESK_X = [-3.4, 0, 3.4].map((x) => CLASS.x + x), DESK_Z = [-1.6, 0.6, 2.8].map((z) => CLASS.z + z);
export const MY_SEAT: [number, number] = [DESK_X[1], DESK_Z[1] + 0.75]; // middle row, middle desk
export const BOARD: [number, number, number] = [CLASS.x, 1.75, CLASS.z - CLASS.d / 2 + 0.03];

// ---------- traffic ----------
const rect = (x0: number, z0: number, x1: number, z1: number): [number, number][] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; // in this order every turn is a right turn
export const LOOPS: Loop[] = [
  makeLoop(rect(-60, -60, 60, 60), LANE), // the ring
  makeLoop(rect(-60, -60, -20, -20), LANE), makeLoop(rect(20, -60, 60, -20), LANE), makeLoop(rect(-60, 20, -20, 60), LANE),
  makeLoop(rect(20, 20, 60, 60), LANE), makeLoop(rect(-20, -20, 20, 20), LANE), makeLoop(rect(-60, -20, 60, 20), LANE),
  makeLoop(rect(-ART, -ART, ART, ART), LANE), makeLoop(rect(-60, -ART, 60, -20), LANE), makeLoop(rect(20, -60, ART, 60), LANE), // the arterial, and loops out through the districts
  makeLoop(rect(-ART, -60, -60, -20), LANE), // round the police station: the patrol's beat
];
export const AI_START: [number, number][] = [[0, 0.08], [0, 0.42], [0, 0.75], [1, 0.3], [2, 0.6], [3, 0.1], [4, 0.85], [5, 0.5], [6, 0.2], [7, 0.1], [7, 0.45], [7, 0.8], [8, 0.3], [9, 0.6]]; // [loop, fraction along]: 14 cars
/** The parked cars along the kerbs (x, z, yaw): away from the junctions and the player's own spot. */
export const PARKED: [number, number, number][] = [
  [-6, -20 - PARK, Math.PI / 2], [-40, -20 + PARK, -Math.PI / 2], [40, -20 - PARK, Math.PI / 2], [-33, 20 + PARK, -Math.PI / 2],
  [33, 20 - PARK, Math.PI / 2], [-20 - PARK, -40, 0], [20 + PARK, 40, Math.PI], [-60 + PARK, 0, Math.PI], [60 - PARK, -8, 0],
  [8, 60 - PARK, Math.PI / 2], [-20 + PARK, 33, Math.PI], [20 - PARK, -33, 0],
];
export const CAR_CAP = 44; // cars drawn at most (one instanced mesh)
const LONG = new Set([13, 14, 15]); // ambulance, garbage truck, firetruck: longer and wider than a car (never parked in a PARKED slot, which fits a car)
export const carBox = (x: number, z: number, yaw: number, model = 4) => { const al = Math.abs(Math.sin(yaw)) > 0.5, l = LONG.has(model) ? 3.4 : 2.2, w = LONG.has(model) ? 1.35 : 1.0, sn = Math.abs(Math.sin(yaw)), cs = Math.abs(Math.cos(yaw)), hx = al && sn > 0.99 ? l : sn * l + cs * w, hz = al && sn > 0.99 ? w : cs * l + sn * w; return new THREE.Box3(new THREE.Vector3(x - hx, 0, z - hz), new THREE.Vector3(x + hx, 1.5, z + hz)); }; // a parked car, roughly (it is axis-aligned at the kerb)

const B = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.Box3(new THREE.Vector3(Math.min(x0, x1), y0, Math.min(z0, z1)), new THREE.Vector3(Math.max(x0, x1), y1, Math.max(z0, z1)));
/** Every building in town (the job hunt's places, then the shops), with its sign. */
export const SHOPS: Shop[] = (() => {
  const special: Record<string, Shop> = PLACES;
  const taken = new Set(["2,0,0,1", "0,1,1,0", "2,2,0,0", "0,2,1,0", "0,2,1,1"]);
  const list: Shop[] = Object.values(special);
  let n = 0, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const COLORS = [0x9c4a35, 0xb0563f, 0xc9b79c, 0x8a8f96, 0xd7cdb8, 0x6f7a63, 0xa86a4c, 0xbfa88a];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    if (i === 1 && j !== 2) continue; // the campus and the park
    for (const qx of [0, 1] as const) for (const qz of [0, 1] as const) {
      if (taken.has(`${i},${j},${qx},${qz}`)) continue;
      const q = Q(i, j, qx, qz), [name, bg, fg, aw] = SHOP_NAMES[n++ % SHOP_NAMES.length];
      const front = (i === 1 ? (qz ? "s" : "n") : qx ? "e" : "w") as Shop["front"]; // toward the nearer cross street
      list.push({ ...q, h: 5 + Math.floor(rnd() * 4) * 3, color: COLORS[Math.floor(rnd() * COLORS.length)], front, sign: name, signBg: bg, signFg: fg, awning: aw });
    }
  }
  // each a Quaternius brick building fitted to its lot (its height follows): the tech office the tallest
  list.forEach((s, k) => { s.model = k === 0 ? "large" : (["small", "large"] as const)[k % 2]; /* (not "medium": its ornate trim is ~18k triangles drawn at any distance; the others keep their detail in the metal grids, drawn only near you) */ const al = s.front === "n" || s.front === "s"; s.h = +fit(DOWNTOWN_DIMS[s.model], al ? s.x1 - s.x0 : s.z1 - s.z0, al ? s.z1 - s.z0 : s.x1 - s.x0).h.toFixed(2); });
  return list;
})();
/** The commercial strip as a table: each building's model, centre, facing (ry: its front's direction) and collider box. A
 *  different kit swaps in here (the model names and DOWNTOWN_DIMS). */
export const STRIP = SHOPS.map((s) => ({ model: s.model!, x: (s.x0 + s.x1) / 2, z: (s.z0 + s.z1) / 2, ry: { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 }[s.front], box: [s.x0, s.z0, s.x1, s.z1, s.h] as const }));

/** Static wall boxes for the body, the cars and the camera (the chapter adds the parked cars' boxes). */
export const COLLIDERS: THREE.Box3[] = [
  ...SHOPS.map((s) => B(s.x0 - 0.45, 0, s.z0 - 0.45, s.x1 + 0.45, s.h, s.z1 + 0.45)), // (the brick facades stand ~0.45 m proud of the lot: the body and the camera stop at the facade, not inside it)
  ...CAMPUS_COLLIDERS,
  B(BUS_STOP.x - 2, 0, BUS_STOP.z - 0.9, BUS_STOP.x + 2, 2.6, BUS_STOP.z - 0.6), // the shelter's back wall
  ...CABINETS.map(([x, z]) => B(x - 0.45, 0, z - 0.45, x + 0.45, 2, z + 0.45)),
  ...DISTRICT_COLLIDERS,
];
export const SHOP_N = SHOPS.length; // COLLIDERS[0..SHOP_N) are the shops, in SHOPS order

// ---------- breakable props: where they stand ----------
/** Downtown's kerb spots, every 6 m (away from the junctions); k: 0 a tree, 1 trash or a meter, 2 a lamp, 3 a meter. */
function kerbSpots(): { x: number; z: number; k: number }[] {
  const out: { x: number; z: number; k: number }[] = [];
  for (const R of ROADS) for (const side of [-1, 1]) for (let s = -62; s <= 62; s += 6) {
    const dj = Math.min(...ROADS.map((r) => Math.abs(r - s)));
    if (dj < 11 || Math.abs(R + side * 7.6) > 64) continue;
    const k = Math.round((s + 62) / 6) % 4;
    for (const [x, z] of [[R + side * 7.6, s], [s, R + side * 7.6]] as [number, number][]) out.push({ x, z, k });
  }
  return out;
}
const clearOf = (x: number, z: number, r = 3.5) => ![...Object.values(APPLY), [BUS_STOP.x, BUS_STOP.z], ...CABINETS.map(([cx, cz]) => [cx, cz])].some(([ax, az]) => Math.hypot(ax - x, az - z) < r) && Math.hypot(x - SPAWN[0], z - SPAWN[1]) > 4 && !PARKED.some(([px, pz]) => Math.hypot(px - x, pz - z) < 1.5) && !(Math.abs(x) < 11 && z < -30 && z > -34);
export const KERB = kerbSpots().filter((p) => clearOf(p.x, p.z));
/** Every breakable prop: lamps and limit signs, hydrants at the corners, meters and trash cans on the kerbs, benches, the
 *  café's chairs, the houses' mailboxes and picket fences. */
/** The traffic lights: a pole at the far right corner of each way into a lit junction, its head facing the traffic coming.
 *  Each is a breakable prop ("signal"); j: its junction (an index into LIT). */
export const SIGNALS = LIT.flatMap(([jx, jz], j) => ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).flatMap(([dx, dz]) => {
  if (Math.abs(jx - dx * 8) > 64 || Math.abs(jz - dz * 8) > 64) return []; // no arm off the map
  const px = jx + dx * 7.3 - dz * 7.3, pz = jz + dz * 7.3 + dx * 7.3; // ahead and to the right of that traffic
  return [{ x: px, z: pz, ry: Math.atan2(dx, dz), axis: (dx ? "x" : "z") as "x" | "z", dx, dz, j }];
}));
export const PROPS: Prop[] = (() => {
  const out: Prop[] = [], add = (k: PropKind, x: number, z: number, ry = 0) => out.push(newProp(k, x, z, ry));
  KERB.filter((p) => p.k === 2).forEach((p) => { const R = ROADS.reduce((a, r) => (Math.abs(r - p.x) < Math.abs(a - p.x) ? r : a), ROADS[0]), onX = Math.abs(R - p.x) < 8, T = onX ? ROADS.reduce((a, r) => (Math.abs(r - p.x) < Math.abs(a - p.x) ? r : a), ROADS[0]) - p.x : ROADS.reduce((a, r) => (Math.abs(r - p.z) < Math.abs(a - p.z) ? r : a), ROADS[0]) - p.z; add("lamp", p.x, p.z, onX ? Math.atan2(-Math.sign(T), 0) : Math.atan2(0, -Math.sign(T))); }); // (its arm over the road)
  KERB.filter((p) => p.k === 0).forEach((p) => add("sapling", p.x, p.z, p.x * 7 + p.z)); // the young kerb trees: they go over if hit
  KERB.filter((p) => p.k === 1).forEach((p, i) => add(i % 2 ? "meter" : "trash", p.x, p.z));
  KERB.filter((p) => p.k === 3).forEach((p, i) => { if (i % 2 === 0) add("meter", p.x, p.z); });
  for (const [x, z, ry] of LIMIT_SIGNS) add("sign", x, z, ry);
  for (const s of SIGNALS) add("signal", s.x, s.z, s.ry); // (PROPS order: the signals' props are found by position, below)
  for (const s of [-1, 1]) for (const a of [-80, -40, 0, 40, 80]) { add("sign", a + 10, s * (ART - 8.6), s > 0 ? Math.PI : 0); add("lamp", a - 10, s * (ART - 7.6), Math.atan2(0, -s)); add("lamp", s * (ART - 7.6), a - 10, Math.atan2(-s, 0)); }
  for (const [jx, jz] of LIT) { const x = jx + 8.2 * (jx >= 0 ? -1 : 1), z = jz + 8.2 * (jz >= 0 ? -1 : 1); if (clearOf(x, z, 2)) add("hydrant", x, z); }
  const [cfx, cfz] = APPLY.cafe; for (const [dx, dz] of [[1.2, 0.6], [1.2, -0.6], [0.0, 0.5]]) add("chair", cfx + dx, cfz + dz, Math.PI / 2);
  for (const [x, z] of [[-9, 8], [9, -8], [-8.5, -9], [8.5, 9]]) add("bench", x, z, Math.atan2(x, z));
  for (const h of HOUSES) {
    const f = houseFront(h); add("mailbox", f.x - Math.cos(f.ry) * 3.2, f.z + Math.sin(f.ry) * 3.2, f.ry);
    for (const u of [-3.05, 0.32]) add("fence", f.x - Math.sin(f.ry) * 1.6 + Math.cos(f.ry) * u, f.z - Math.cos(f.ry) * 1.6 - Math.sin(f.ry) * u, f.ry); // either side of the walk to the door, clear of the drive
  }
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + 0.3, x = JOG.x + Math.cos(a) * (JOG.rx + 2), z = JOG.z + Math.sin(a) * (JOG.rz + 2); if (z < PARK_PLOT.z1 - 3.5 && z > PARK_PLOT.z0 + 3.5) add("bench", x, z, Math.atan2(x - JOG.x, z - JOG.z)); }
  for (const [x, z] of [[-20, 72], [-4, 95], [40, 95], [-50, 90]]) add("trash", x, z);
  for (const x of [-6, -2, 2, 6]) add("stall", x, -7, 0); // a little food market in the downtown park
  for (const [x, z, ry] of CAMPUS_BENCHES) add("bench", x, z, ry);
  return out;
})();

// ---------- building ----------
const BOX = new THREE.BoxGeometry(1, 1, 1);

/** A car body (front -z), vertex coloured; white where the paint goes (an instance or material colour tints it). */
export function carGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, c: number, x: number, y: number, z: number, rx = 0, rz = 0) => { const t = tint(g, c); t.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(1, 1, 1))); parts.push(t); };
  add(rbox(1.86, 0.62, 4.3, 0.18), 0xffffff, 0, 0.62, 0);
  add(rbox(1.62, 0.56, 2.3, 0.2), 0x26323c, 0, 1.18, 0.25);
  add(rbox(1.5, 0.08, 2.0, 0.04), 0xffffff, 0, 1.47, 0.25); // the roof, painted
  for (const [x, z] of [[-0.86, -1.35], [0.86, -1.35], [-0.86, 1.35], [0.86, 1.35]]) add(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 14), 0x15161a, x, 0.36, z, 0, Math.PI / 2);
  for (const x of [-0.62, 0.62]) { add(BOX.clone().scale(0.42, 0.14, 0.05), 0xfff2c8, x, 0.72, -2.16); add(BOX.clone().scale(0.42, 0.12, 0.05), 0xc8221c, x, 0.74, 2.16); }
  const g = mergeGeoms(parts); g.computeBoundingSphere(); return g;
}
function mergeGeoms(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const n = parts.reduce((a, p) => a + p.getAttribute("position").count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) { const c = p.getAttribute("position").count; pos.set(p.getAttribute("position").array as Float32Array, o * 3); nor.set(p.getAttribute("normal").array as Float32Array, o * 3); col.set(p.getAttribute("color").array as Float32Array, o * 3); o += c; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

/** A shop front's breakable parts: the glass panes, the awnings (and how each hangs once torn), the sign (and where it lands). */
export type ShopParts = { glass: Range[]; awning: { r: Range; m: THREE.Matrix4 }[]; sign: { r: Range; m: THREE.Matrix4 } | null; at: [number, number]; drop?: THREE.Matrix4 };

type Sign = { text: string; bg: string; fg: string; aspect: number };
/** The signs, all on one canvas (one draw call): each sign is a row, as wide as its aspect needs; its plane's UVs pick it. */
function signAtlas(signs: Sign[]) {
  const W = 1024, RW = 64, H = THREE.MathUtils.ceilPowerOfTwo(signs.length * RW), wpx = (s: Sign) => Math.min(W, Math.round(RW * s.aspect));
  const tex = canvasTexture(W, H, (g) => {
    signs.forEach((s, k) => {
      const y = k * RW, w = wpx(s);
      g.fillStyle = s.bg; g.fillRect(0, y, w, RW);
      g.fillStyle = s.fg; g.textAlign = "center"; g.textBaseline = "middle";
      if (s.text === "SPEED LIMIT 25") { // a white US limit sign
        g.fillStyle = "#111"; g.fillRect(2, y + 2, w - 4, 1); g.font = "700 10px Arial"; g.fillText("SPEED", w / 2, y + 11); g.fillText("LIMIT", w / 2, y + 23); g.font = "700 28px Arial"; g.fillText("25", w / 2, y + 45);
        return;
      }
      fitFont(g, s.text, w - 36, 40, "700", "Georgia, 'Times New Roman', serif"); g.fillText(s.text, w / 2, y + RW / 2 + 2);
    });
  });
  const uv = (k: number) => ({ u0: 0, u1: wpx(signs[k]) / W, v0: 1 - ((k + 1) * RW) / H, v1: 1 - (k * RW) / H });
  return { tex, uv };
}
/** Where a put() piece sits in its merged mesh: the bucket key (with its district) and its vertex range. */
export type Range = { key: string; start: number; count: number };
let zone: District | "far" = "dt", tracking = false;
const counts: Record<string, number> = {};
/** Flat ground pieces and road markings (tiny, never broken) share one always-drawn mesh across districts: fewer draw calls than one each. */
const ALWAYS = new Set(["road", "walk", "ground", "flat"]);
/** put() into "key@<zone>" while the town builds (each district merges apart), returning the piece's vertex range. */
function put(key: string, geo: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1): Range {
  const k = tracking ? `${key}@${ALWAYS.has(key) ? "far" : zone}` : key, n = geo.index ? geo.index.count : geo.getAttribute("position").count, start = counts[k] ?? 0;
  counts[k] = start + n;
  rawPut(k, geo, x, y, z, ry, rx, rz, sx, sy, sz);
  return { key: k, start, count: n };
}
/** A plane w × h facing ry (+z when ry = 0), its UVs mapped to a rect of the atlas, into bucket key. */
function decal(key: string, x: number, y: number, z: number, ry: number, w: number, h: number, r: { u0: number; u1: number; v0: number; v1: number }) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, r.u0 + uv.getX(i) * (r.u1 - r.u0), r.v0 + uv.getY(i) * (r.v1 - r.v0));
  return put(key, g, x, y, z, ry);
}

/** The solid trees (a trunk the car and the body can't pass), as the town builds them (the small kerb trees are breakable props). */
export const TREES: { x: number; z: number; r: number }[] = [];
const GREENS = [0x5f8f34, 0x6f9a3a, 0x7fa244, 0x547f2e, 0x86a64c];
/** The nature kit's pieces to place (when it loaded): each instance's spot, size, turn and (trees) leaf colour. */
type Plant = { x: number; z: number; s: number; ry: number; c?: number };
let natureOn = false;
const plants: Record<string, Plant[]> = {};
const plant = (kind: string, x: number, z: number, s: number, ry: number, c?: number) => (plants[kind] ??= []).push({ x, z, s, ry, c });
const AUTUMN = [0xd9822b, 0xc4501f, 0xe8b33a, 0xa83a22, 0xcf6a1c, 0x8f6a2a];
/** A full, leafy crown in place of the kit's (a few broad leaves): five clumps of leaf cards filling the same space, for a fifth of its triangles. */
function crownOf(kit: THREE.BufferGeometry) {
  kit.computeBoundingBox(); const c = kit.boundingBox!.getCenter(new THREE.Vector3()), h = kit.boundingBox!.getSize(new THREE.Vector3()).multiplyScalar(0.5), w = (h.x + h.z) / 2;
  return mergeGeometries(Array.from({ length: 5 }, (_, k) => { const a = k * 1.57 + 0.4, o = k ? 0.52 * w : 0, r = w * (k ? 0.56 + 0.06 * Math.sin(k * 2.3) : 0.66); return fineLeaves(leafCrown(24)).rotateY(a * 2).scale(r, r * 0.84, r).translate(c.x + Math.cos(a) * o, c.y + h.y * (k ? -0.2 + 0.16 * Math.sin(k * 2.6) : 0.42), c.z + Math.sin(a) * o); }))!;
}
const barkMat = () => { const m = (natureMats().bark as THREE.MeshStandardMaterial).clone(); m.color.setRGB(0.36, 0.48, 0.56); return m; }; // greyer than the kit's
const crowns = (near?: number) => { const m = leafMat("leaves", near); if (m.map) m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; return m; };
function autumnTree(x: number, z: number, s: number, rnd: () => number) {
  const h = (2.8 + rnd()) * s, y = SLAB;
  if (tracking && Math.max(Math.abs(x), Math.abs(z)) < BOUNDS.maxX) TREES.push({ x, z, r: 0.22 * s });
  if (!natureOn) put("vc", tint(new THREE.CylinderGeometry(0.12 * s, 0.2 * s, h, 7), 0x4a3426), x, y + h / 2, z);
  for (let k = 0; k < 5; k++) { // (the same draws from rnd either way: the rest of the town comes out the same)
    const a = (k / 5) * Math.PI * 2 + rnd(), o = k ? (0.6 + rnd() * 0.5) * s : 0, r = (k ? 0.9 + rnd() * 0.5 : 1.3) * s, c = AUTUMN[Math.floor(rnd() * AUTUMN.length)], yy = y + h + (k ? 0.2 + rnd() * 0.7 : 0.7) * s, ry = rnd() * 6;
    if (!natureOn) put("vc", tint(new THREE.IcosahedronGeometry(1, 1), c), x + Math.sin(a) * o, yy, z + Math.cos(a) * o, ry, 0, 0, r, r * 0.8, r);
    else if (!k) plant("tree", x, z, 0.58 * s * (h / s / 3.3), ry, (plants.tree?.length ?? 0) % 5 === 2 ? 0x8a9a3c : c); // the kit's tree (9.4 m) to the old one's height; autumn, one in five still green
  }
}

/** The whiteboard: the course title, a little UML. */
const boardTex = () => canvasTexture(1024, 360, (g) => {
  g.fillStyle = "#f7f7f2"; g.fillRect(0, 0, 1024, 360);
  g.fillStyle = "#1f3b73"; g.textAlign = "center"; fitFont(g, "Software Design & Management", 940, 64, "700", "'Comic Sans MS', 'Segoe Print', cursive"); g.fillText("Software Design & Management", 512, 80);
  g.strokeStyle = "#2a2a2a"; g.lineWidth = 4; g.font = "600 26px 'Segoe Print', cursive"; g.fillStyle = "#2a2a2a";
  for (const [x, label] of [[180, "Requirements"], [512, "Design"], [844, "Sprint"]] as [number, string][]) { g.strokeRect(x - 120, 160, 240, 90); g.fillText(label, x, 215); }
  g.beginPath(); g.moveTo(300, 205); g.lineTo(392, 205); g.moveTo(632, 205); g.lineTo(724, 205); g.stroke();
  g.fillStyle = "#b3261e"; g.font = "600 24px 'Segoe Print', cursive"; g.fillText("Week 3 · UML + design patterns", 512, 320);
});

const groundTex = (f: string) => { const t = new THREE.TextureLoader().load(`journey/downtown/${f}.jpg`); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
/** Trees within NEAR_TREES (m) are all drawn, those within SHADOW_TREES casting shadows; beyond, every other one. */
const NEAR_TREES = 48, SHADOW_TREES = 28;
/** Within this (m) a brick building draws its metal window grids (High only). */
const METAL_NEAR = 32;
/** The renderer's quality as last seen (Lite: no shadow map), read off a mesh that is always drawn. */
const quality = { lite: false };
/** The flashing bar's height: on the police car's roof (Quaternius's cruiser). */
const BAR_Y = 1.52;
/** How far the kit's facades stand out from a lot's line (m). */
const RELIEF = 0.45;
export function buildTown(scene: THREE.Scene, kits: Kits = NO_KITS) {
  const mats: Record<string, THREE.Material> = {
    ...kitMats(), ...campusMats(),
    road: kits.downtown ? detailed(new THREE.MeshStandardMaterial({ map: groundTex("asphalt"), color: new THREE.Color(1.9, 1.86, 1.8), roughness: 0.97 }), "land") : new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.95 }),
    walk: kits.downtown ? detailed(new THREE.MeshStandardMaterial({ map: groundTex("concrete"), color: new THREE.Color(1.5, 1.42, 1.28), roughness: 0.94 }), "land") : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
    ground: detailed(new THREE.MeshStandardMaterial({ color: 0x55663a, roughness: 1 }), "land"),
    win: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.4, emissive: 0xffc27a, emissiveIntensity: 0 }),
    far: detailed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), "woods"),
    lamp: new THREE.MeshStandardMaterial({ color: 0xfff0d0, emissive: 0xffc070, emissiveIntensity: 0.4 }),
  };
  // ---- the lecture room, in its own group (shown only in the opening) ----
  const lecture = new THREE.Group(); lecture.visible = false; scene.add(lecture);
  room(CLASS, { wall: 0xe6dfd0, floor: 0x7a6a58 });
  for (const x of DESK_X) for (const z of DESK_Z) { desk(x, z); chair(x, z + 0.75); } // facing the board (-z), the back behind the sitter, as in every chapter
  put("k-in", tint(BOX, 0x8a6a48), CLASS.x - 3.5, 0.5, CLASS.z - 3.6, 0, 0, 0, 1.2, 1.0, 0.6); // the lectern
  put("k-in-metal", tint(BOX, 0x9aa0a8), BOARD[0], BOARD[1], BOARD[2] - 0.01, 0, 0, 0, 4.4, 1.7, 0.04); // the board's frame
  mergeBuckets(lecture, mats);
  poster(lecture, BOARD[0], BOARD[1], BOARD[2] + 0.02, 0, 4.2, 1.48, boardTex(), 0.05, true);

  // ---- the town ----
  const town = new THREE.Group(); scene.add(town);
  tracking = true; for (const k of Object.keys(counts)) delete counts[k]; TREES.length = 0;
  natureOn = !!kits.nature; for (const k of Object.keys(plants)) delete plants[k];
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  zone = "far"; put("ground", new THREE.PlaneGeometry(900, 900), 0, -0.03, 0, 0, -Math.PI / 2);
  zone = "dt"; put("road", new THREE.PlaneGeometry(2 * EDGE, 2 * EDGE), 0, 0, 0, 0, -Math.PI / 2);
  // blocks (the sidewalk slab) and the outer sidewalk ring
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const b = block(i, j); put("walk", tint(BOX, 0xb9b4aa), (b.x0 + b.x1) / 2, SLAB / 2, (b.z0 + b.z1) / 2, 0, 0, 0, b.x1 - b.x0, SLAB, b.z1 - b.z0); }
  // the park and the campus lawn
  const park = inner(1, 1), campus = inner(1, 0);
  put("ground", new THREE.PlaneGeometry(park.x1 - park.x0, park.z1 - park.z0), 0, SLAB + 0.01, 0, 0, -Math.PI / 2);
  put("ground", new THREE.PlaneGeometry(campus.x1 - campus.x0, campus.z1 - campus.z0), 0, SLAB + 0.01, (campus.z0 + campus.z1) / 2, 0, -Math.PI / 2);
  // lane markings, stop lines and crosswalks
  const strip = (x: number, z: number, w: number, d: number, c: number) => put("flat", tint(new THREE.PlaneGeometry(w, d), c), x, 0.012, z, 0, -Math.PI / 2);
  for (const R of ROADS) for (let k = 0; k < 3; k++) {
    const a = ROADS[k] + 9.4, b = ROADS[k + 1] - 9.4, m = (a + b) / 2, L = b - a;
    for (const o of [-0.13, 0.13]) { strip(R + o, m, 0.1, L, 0xe0b23a); strip(m, R + o, L, 0.1, 0xe0b23a); } // double yellow (along z, along x)
    for (const o of [-4.25, 4.25]) { strip(R + o, m, 0.12, L, 0xe8e8e0); strip(m, R + o, L, 0.12, 0xe8e8e0); } // the parking strips' lines
    strip(R - 2.1, b + 0.2, 4.2, 0.4, 0xf2f2ea); strip(R + 2.1, a - 0.2, 4.2, 0.4, 0xf2f2ea); // stop lines, along z (each lane's own end)
    strip(b + 0.2, R + 2.1, 0.4, 4.2, 0xf2f2ea); strip(a - 0.2, R - 2.1, 0.4, 4.2, 0xf2f2ea); // and along x
  }
  for (const [jx, jz] of JUNCTIONS) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const ax = jx + dx * 7.6, az = jz + dz * 7.6;
    if (Math.abs(ax) > 64 || Math.abs(az) > 64) continue; // no arm off the map
    for (let s = -5; s <= 5; s += 1.1) dx ? strip(ax, jz + s, 2.4, 0.5, 0xf2f2ea) : strip(jx + s, az, 0.5, 2.4, 0xf2f2ea);
  }
  // shops: a brick building, a timber shopfront with canvas awnings on each street side, a sign over the front
  const signs: Sign[] = [];
  const signAt: { k: number; x: number; y: number; z: number; ry: number; w: number; h: number; d?: District; range?: Range; shop?: number }[] = [];
  const faceOf = (s: { x0: number; x1: number; z0: number; z1: number }, f: Shop["front"]) => ({ n: { x: (s.x0 + s.x1) / 2, z: s.z0, ry: Math.PI, len: s.x1 - s.x0 }, s: { x: (s.x0 + s.x1) / 2, z: s.z1, ry: 0, len: s.x1 - s.x0 }, e: { x: s.x1, z: (s.z0 + s.z1) / 2, ry: Math.PI / 2, len: s.z1 - s.z0 }, w: { x: s.x0, z: (s.z0 + s.z1) / 2, ry: -Math.PI / 2, len: s.z1 - s.z0 } })[f];
  const onFace = (f: ReturnType<typeof faceOf>, off: number): [number, number] => [f.x + Math.sin(f.ry) * off, f.z + Math.cos(f.ry) * off];
  const parts: ShopParts[] = [];
  const tilt = (f: { ry: number }, pivot: [number, number, number], angle: number, after = new THREE.Vector3()) => { // a turn about the wall's horizontal line through pivot
    const t = new THREE.Vector3(Math.cos(f.ry), 0, -Math.sin(f.ry)), pv = new THREE.Vector3(...pivot);
    return new THREE.Matrix4().makeTranslation(pv.x + after.x, pv.y + after.y, pv.z + after.z).multiply(new THREE.Matrix4().makeRotationAxis(t, angle)).multiply(new THREE.Matrix4().makeTranslation(-pv.x, -pv.y, -pv.z));
  };
  // the brick buildings (when the kit loaded): every building's pieces merged by texture set (4 draw calls in all)
  const nearMetal: { geo: THREE.BufferGeometry; x: number; z: number }[] = []; // each building's metal window grids (most of its triangles): drawn only near you, on High
  const dtGeo: Record<string, THREE.BufferGeometry[]> = {}, xf = new THREE.Matrix4(), xq = new THREE.Quaternion(), xs = new THREE.Vector3(), xp = new THREE.Vector3();
  const kp = kits.props;
  for (const [k, s] of SHOPS.entries()) {
    const part: ShopParts = { glass: [], awning: [], sign: null, at: [0, 0] }; parts.push(part);
    const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2, kit = s.model && kits.downtown?.[s.model];
    if (kit) {
      const al = s.front === "n" || s.front === "s", sc = fit(DOWNTOWN_DIMS[s.model!], al ? s.x1 - s.x0 : s.z1 - s.z0, al ? s.z1 - s.z0 : s.x1 - s.x0);
      xf.compose(xp.set(cx, SLAB, cz), xq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), STRIP[k].ry), xs.set(sc.sx, sc.sy, sc.sz));
      for (const set of DOWNTOWN_SETS) if (kit[set]) { const gg = kit[set]!.clone().applyMatrix4(xf); if (set === "metal") nearMetal.push({ geo: gg, x: cx, z: cz }); else (dtGeo[set] ??= []).push(gg); }
    } else {
      put("vc", tint(BOX, s.color), cx, s.h / 2, cz, 0, 0, 0, s.x1 - s.x0, s.h, s.z1 - s.z0);
      put("vc", tint(BOX, 0x4a4540), cx, s.h + 0.25, cz, 0, 0, 0, s.x1 - s.x0 + 0.3, 0.5, s.z1 - s.z0 + 0.3); // the cornice
    }
    const out0 = kit ? RELIEF : 0; // the kit's facades stand proud of the lot's line: the awnings and the sign hang off them
    const onStreet = (c: number) => ROADS.some((R) => Math.abs(Math.abs(c - R) - SIDE) < 0.1); // a face 3 m back from a kerb
    const sides = (["n", "s", "e", "w"] as const).filter((f) => onStreet({ n: s.z0, s: s.z1, e: s.x1, w: s.x0 }[f]));
    for (const side of sides) {
      const f = faceOf(s, side), len = f.len - 1, turn = Math.round((f.ry - STRIP[k].ry) / (Math.PI / 2)) & 3; // 0 its front, 1 its right-hand side, 2 its back, 3 its left
      const [gx, gz] = onFace(f, 0.25), [bx, bz] = onFace(f, s.model === "large" ? -0.12 : 0), [ax, az] = onFace(f, 0.36), [wx0, wz0] = onFace(f, out0);
      part.glass.push(...shopfront(put, gx, gz, f.ry, f.len + 0.2, s.sign, k, s.model === "small" && !turn ? 2.1 : 0.42)); // (over the kit's ground floor: its doors are open holes, its sides bare; the small one's front stands 1.5 m back)
      if (!kit || (turn && !(turn === 3 && s.model === "large"))) upper(put, bx, bz, f.ry, f.len, s.h); // the kit's blank walls
      part.awning.push({ r: put("vc", awningRun(len, s.awning), ax, 2.52, az, f.ry), m: tilt(f, [wx0, SLAB + 3.1, wz0], 1.15) }); // torn: it hangs off the wall
    }
    const f = faceOf(s, s.front), w = Math.min(f.len - 1.5, 10.5), [sx, sz] = onFace(f, 0.06 + out0);
    signAt.push({ k: signs.length, x: sx, y: SLAB + 3.75, z: sz, ry: f.ry, w, h: 0.9, shop: parts.length - 1 }); signs.push({ text: s.sign, bg: s.signBg, fg: s.signFg, aspect: w / 0.9 });
    const [ox, oz] = onFace(f, 1.2); part.at = [ox, oz];
    part.drop = tilt(f, [sx, SLAB + 3.3, sz], -1.35, new THREE.Vector3(Math.sin(f.ry) * 0.5, -(3.3 - 0.05), Math.cos(f.ry) * 0.5)); // dropped: face up on the sidewalk
  }
  buildCampus(put); // WUST: the hall and its clock tower, the wings, the path
  signAt.push({ k: signs.length, x: 0, y: 6.45, z: -40.78, ry: 0, w: 9.3, h: 0.58 }); signs.push({ text: "WUST · Washington University of Science and Technology", bg: "#bdb7a9", fg: "#4a140c", aspect: 16 });
  // the café's outdoor table with an open laptop
  const [cfx, cfz] = APPLY.cafe;
  put("vc-metal", tint(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 8), 0x2b2f35), cfx + 0.6, SLAB + 0.37, cfz); put("vc", tint(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 16), 0x2b2f35), cfx + 0.6, SLAB + 0.76, cfz);
  put("vc", tint(BOX, 0xc0c4c8), cfx + 0.6, SLAB + 0.79, cfz, 0, 0, 0, 0.34, 0.02, 0.24); put("k-glow", tint(BOX, 0x9fc4ff), cfx + 0.6, SLAB + 0.9, cfz - 0.11, 0, -0.25, 0, 0.34, 0.22, 0.01);
  if (kp?.["parasol-a"]) put("vc", kp["parasol-a"], cfx + 0.6, SLAB, cfz, 0, 0, 0, 5, 5, 5); // a parasol over it
  // sidewalk trees (the lamps are breakable props, instanced below)
  for (let k = 0; k < 30; k++) { const x = -9.5 + rnd() * 19, z = -9.5 + rnd() * 19; if ((Math.abs(x) < 3 && Math.abs(z) < 3) || Math.abs(z + 7) < 2.4) continue; autumnTree(x, z, 1 + rnd() * 0.4, rnd); } // the little park downtown (the market row kept clear: a car can get in at it)
  for (const [x, z, s] of CAMPUS_TREES) autumnTree(x, z, s, rnd); // the quad's maples
  fallenLeaves(put, [...TREES.slice(0, -4).map((t) => [t.x, t.z]), ...KERB.filter((p) => p.k === 0).map((p) => [p.x, p.z])].flatMap(([x, z], i) => [0, 1].map((k): [number, number, number] => [x + Math.cos(i * 2.1 + k * 3) * (0.5 + k * 0.4), SLAB + 0.03, z + Math.sin(i * 2.1 + k * 3) * (0.5 + k * 0.4)]))); // and the leaves under the park's and the kerbs' trees
  // traffic lights: a pole at the far right corner for each way in, the head facing the traffic coming (bulbs: instanced)
  // (the poles and heads are breakable props, "signal"; their bulbs are instanced below)
  const heads = SIGNALS.map((s) => ({ x: s.x - s.dx * 0.46, z: s.z - s.dz * 0.46, axis: s.axis, dx: s.dx, dz: s.dz, j: s.j, prop: PROPS.find((p) => p.kind === "signal" && p.x === s.x && p.z === s.z)! }));
  // the bus stop (its ad shows the NYC vlog)
  { const { x, z } = BUS_STOP, metal = (w: number, h: number, d: number, dx: number, y: number, dz: number, c = 0x1f2327, rx = 0) => put("vc-metal", tint(BOX, c), x + dx, SLAB + y, z + dz, 0, rx, 0, w, h, d);
    metal(4.4, 0.07, 1.75, 0, 2.56, -0.02); metal(4.3, 0.12, 0.06, 0, 2.47, 0.82); metal(4.44, 0.03, 1.79, 0, 2.61, -0.02, 0x5a636b); // a thin roof on slim posts
    for (const dx of [-1.98, -0.66, 0.66, 1.98]) metal(0.06, 2.5, 0.06, dx, 1.25, -0.75); for (const dx of [-1.98, 1.98]) metal(0.05, 2.5, 0.05, dx, 1.25, 0.62);
    for (const y of [0.3, 2.3]) metal(4, 0.05, 0.05, 0, y, -0.75); for (const dx of [-1.32, 0, 1.32]) metal(1.24, 1.94, 0.02, dx, 1.3, -0.75, 0x74868f);
    for (const dz of [-0.58, -0.46, -0.34]) put("vc", tint(BOX, 0x7a5232), x - 0.2, SLAB + 0.47, z + dz, 0, 0, 0, 2.9, 0.035, 0.1); for (const dx of [-1.4, 0, 1.0]) { metal(0.05, 0.45, 0.05, dx, 0.23, -0.46); metal(0.05, 0.03, 0.36, dx, 0.44, -0.46); }
    metal(0.14, 2.2, 1.3, 2.02, 1.3, -0.3, 0x15181b); metal(0.3, 0.16, 1.1, 2.02, 0.1, -0.3); // the lit ad case
    metal(0.05, 2.9, 0.05, -2.5, 1.45, 0.6); put("vc", tint(BOX, 0x23405f), x - 2.5, SLAB + 2.72, z + 0.6, 0, 0, 0, 0.05, 0.42, 0.42); put("vc", tint(BOX, 0xc4bca9), x - 2.5, SLAB + 2.72, z + 0.6, 0, 0, 0, 0.056, 0.2, 0.3); } // the stop's flag
  // the districts round downtown, then the far, low backdrop: hills and a hazy skyline
  buildDistricts(put, (d) => { zone = d; }, (x, z, sc) => autumnTree(x, z, sc, rnd), rnd, (d, text, bg, fg, x, y, z, ry, w, h) => { signAt.push({ k: signs.length, x, y, z, ry, w, h, d }); signs.push({ text, bg, fg, aspect: w / h }); }, kits.props);
  zone = "far";
  // the hills: rolling, wooded in autumn colours (each corner its own tree); before the northern ones a hazy city, its floors in bands
  { const c = new THREE.Color(), WOODS = [0x5d6a43, 0x7a6b3a, 0x8f5a2e, 0x6b7346, 0x94703a, 0x7f4a2c], h1 = (x: number) => { const v = Math.sin(x * 127.1) * 43758.5; return v - Math.floor(v); };
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2, r = 230 + (k % 3) * 40, g = tint(new THREE.SphereGeometry(1, 34, 9, 0, Math.PI * 2, 0, Math.PI / 2), 0xffffff), p = g.getAttribute("position"), col = g.getAttribute("color");
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), id = Math.round(x * 50) * 7.3 + Math.round(z * 50) * 3.1 + k, n = h1(id), roll = 1 + 0.1 * Math.sin(x * 5 + k) * Math.cos(z * 4 + k * 2) + 0.045 * n; p.setXYZ(i, x * roll, y * (roll + 0.03 * n), z * roll); c.setHex(WOODS[Math.floor(h1(id + 9) * 6)]).multiplyScalar(0.72 + 0.4 * h1(id + 3)); col.setXYZ(i, c.r, c.g, c.b); }
      g.computeVertexNormals(); put("far", g, Math.cos(a) * r, -2, Math.sin(a) * r, 0, 0, 0, 70 + (k % 4) * 20, 18 + (k % 5) * 5, 50);
    }
    for (let k = 0; k < 14; k++) { const x = -120 + k * 18, h = 20 + ((k * 37) % 30), z = -200 - (k % 3) * 12, w = 9 + (k % 4) * 2, wall = [0x8b8f98, 0x9a8f86, 0x7f8792, 0xa09a90][k % 4], glass = [0x5f6b7a, 0x6b7180][k % 2]; put("far", tint(BOX, glass), x, h / 2, z, 0, 0, 0, w, h, w); for (let y = 2.4; y < h; y += 3.2) put("far", tint(BOX, wall), x, y, z, 0, 0, 0, w + 0.5, 1.5, w + 0.5); for (const e of [-1, 0, 1]) put("far", tint(BOX, wall), x + (e * w) / 2.05, h / 2, z, 0, 0, 0, 1, h, w + 0.6); put("far", tint(BOX, wall), x, h + 1.4, z, 0, 0, 0, w * 0.55, 3.4, w * 0.55); if (k % 3 === 0) put("far", tint(BOX, 0x6f757d), x, h + 6, z, 0, 0, 0, 0.35, 8, 0.35); } }
  // the signs, as one atlas
  signs.push({ text: "SPEED LIMIT 25", bg: "#ffffff", fg: "#111111", aspect: 52 / 64 });
  const atlas = signAtlas(signs), speedRow = signs.length - 1;
  { const n = ripples(); n.repeat.set(13, 7); n.rotation = 0.5; mats.lake = new THREE.MeshStandardMaterial({ color: 0x1d3a40, roughness: 0.2, metalness: 0, envMapIntensity: 0.62, normalMap: n, normalScale: new THREE.Vector2(0.13, 0.13) }); } // dark water, the sky in its ripples
  for (const s of signAt) { zone = s.d ?? "dt"; s.range = decal("signs", s.x, s.y, s.z, s.ry, s.w, s.h, atlas.uv(s.k)); if (s.shop !== undefined) parts[s.shop].sign = { r: s.range, m: parts[s.shop].drop! }; }
  mats.signs = new THREE.MeshStandardMaterial({ map: atlas.tex, roughness: 0.6, emissive: 0xffffff, emissiveMap: atlas.tex, emissiveIntensity: 0.12 });
  tracking = false;
  const merged = mergeBuckets(new THREE.Group(), mats);
  // each district in its own group (culled apart): "key@district"
  const groups: Partial<Record<District | "far", THREE.Group>> = {};
  // the ground to match the brick: the kit's asphalt and concrete, mapped from above (a tile every 6 m / 3 m)
  for (const [k, m] of Object.entries(merged)) { const base = k.split("@")[0], tile = base === "road" ? 6 : base === "walk" ? 3 : 0; if (!tile) continue; const p = m.geometry.getAttribute("position"), uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / tile; uv[i * 2 + 1] = p.getZ(i) / tile; } m.geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); m.castShadow = false; }
  for (const k of ["leaf@dt", "sash@dt"]) if (merged[k]) merged[k].castShadow = false;
  dapple(town, [[-1.4, -31.5], [1.2, -34], [-4.4, -35.2], [4.8, -36], [-0.6, -38.4], [-1.8, -27.4], [4.2, -29.6], [7.4, -27.2]], SUN8.az, SUN8.elev);
  const metalMeshes: { m: THREE.Mesh; x: number; z: number }[] = [];
  if (Object.keys(dtGeo).length) { const dm = downtownMats(); for (const [k, b] of nearMetal.entries()) { const m = new THREE.Mesh(b.geo, dm.metal); m.name = `strip-metal-${k}`; m.receiveShadow = true; m.visible = false; merged[`strip-metal-${k}@dt`] = m; metalMeshes.push({ m, x: b.x, z: b.z }); } Object.assign(mats, { "dt-glass": dm.glass }); for (const set of DOWNTOWN_SETS) if (dtGeo[set]) { const m = new THREE.Mesh(mergeGeometries(dtGeo[set])!, dm[set]); m.name = `strip-${set}`; m.castShadow = set === "brick"; /* the brick carries the shadow; the trim (cornices, frames: most of the triangles) and the glass stay out of the shadow pass */ m.receiveShadow = true; merged[`strip-${set}@dt`] = m; } }
  for (const [k, m] of Object.entries(merged)) { m.name ||= k; const d = (k.split("@")[1] ?? "dt") as District | "far"; (groups[d] ??= Object.assign(new THREE.Group(), { name: d })).add(m); }
  const gnd = merged["ground@far"]; if (gnd) gnd.onBeforeRender = (rr) => { quality.lite = !rr.shadowMap.enabled; }; // (Lite turns the shadow map off)
  for (const [d, g] of Object.entries(groups)) { town.add(g!); if (d !== "dt") g!.traverse((o) => { o.castShadow = false; }); } // only downtown (round the start) casts shadows: fewer shadow-pass draws

  // the nature kit: trees (placed with the town), bushes, grass and flowers on the lawns and the park, rocks by the lake,
  // stepping stones along the jogging path. One instanced mesh per piece and texture; only those near you are drawn.
  const drawPlants = (() => {
    if (!kits.nature) return (_x: number, _z: number, _lite?: boolean) => {};
    const col = new THREE.Color(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v2 = new THREE.Vector3();
    let sd = 5; const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (const h of HOUSES) { // the front lawn: a bush by each front corner, tufts and flowers by the walk
      const cx = (h.x0 + h.x1) / 2, cz = (h.z0 + h.z1) / 2, ry = { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 }[h.front], fx = Math.sin(ry), fz = Math.cos(ry), lx = Math.cos(ry), lz = -Math.sin(ry), fd = (h.front === "n" || h.front === "s" ? h.z1 - h.z0 : h.x1 - h.x0) / 2;
      for (const sd2 of [-1, 1]) plant("bush", cx + fx * (fd + 0.8) + lx * sd2 * 3.2, cz + fz * (fd + 0.8) + lz * sd2 * 3.2, 0.55 + rr() * 0.25, rr() * 6);
      for (let k = 0; k < 3; k++) { const out = fd + 1.5 + rr() * 2, side = (k % 2 ? 1 : -1) * (2.2 + rr() * 1.4); plant("grass", cx + fx * out + lx * side, cz + fz * out + lz * side, 0.6 + rr() * 0.4, rr() * 6); } // on the lawn either side of the front walk, never on it
      plant("flowers", cx + fx * (fd + 1.2) - lx * 1.6, cz + fz * (fd + 1.2) - lz * 1.6, 0.45, rr() * 6);
    }
    const P = PARK_PLOT, onPath = (x: number, z: number) => { const e = ((x - JOG.x) / JOG.rx) ** 2 + ((z - JOG.z) / JOG.rz) ** 2; return e > 0.8 && e < 1.25; }, inLake = (x: number, z: number, m = 2) => ((x - LAKE.x) / (LAKE.rx + m)) ** 2 + ((z - LAKE.z) / (LAKE.rz + m)) ** 2 < 1;
    const free = (x: number, z: number) => !onPath(x, z) && !inLake(x, z) && !(Math.abs(x - TENT.x) < 7 && Math.abs(z - TENT.z) < 6);
    for (const [kind, n, s0] of [["grass", 70, 0.7], ["flowers", 26, 0.5], ["bush", 18, 0.7]] as const) for (let k = 0; k < n; k++) { const x = P.x0 + 3 + rr() * (P.x1 - P.x0 - 6), z = P.z0 + 3 + rr() * (P.z1 - P.z0 - 6); if (free(x, z)) plant(kind, x, z, s0 + rr() * 0.35, rr() * 6); }
    for (const [x, z] of [[37, 71.5], [42.5, 73], [47, 77]]) { plant("bush", x + 1.2, z - 0.8, 0.8 + rr() * 0.2, rr() * 6); plant("flowers", x - 0.9, z + 0.9, 0.5, rr() * 6); } // the lakeside lawn where the campers' tents were: bushes and flowers from the nature kit
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2 + rr() * 0.4; plant("rock", LAKE.x + Math.cos(a) * (LAKE.rx + 1.6), LAKE.z + Math.sin(a) * (LAKE.rz + 1.4), 0.35 + rr() * 0.3, rr() * 6); }
    for (let k = 0; k < 90; k++) { const a = (k / 90) * Math.PI * 2; const nx = Math.cos(a) / JOG.rx, nz = Math.sin(a) / JOG.rz, nl = Math.hypot(nx, nz); for (const o of [-1.9, 1.9]) plant("stone", JOG.x + Math.cos(a) * JOG.rx + (nx / nl) * o, JOG.z + Math.sin(a) * JOG.rz + (nz / nl) * o, 0.55 + rr() * 0.2, rr() * 6); } // the path's edges (out along the ellipse's normal)
    for (let k = 0; k < 14; k++) { const a = rr() * Math.PI * 2, d = 8.6 + rr() * 0.8; plant(k % 3 ? "grass" : "bush", Math.cos(a) * d, Math.sin(a) * d, 0.55 + rr() * 0.2, rr() * 6); } // the little park downtown, round its edge
    for (const [x, z, s, c] of HEDGES) plant("bush", x, z, s, x * 3 + z, c); // along the campus wings
    // each piece's ranges: trees near you full and casting shadows, past NEAR_TREES every other one and no shadow; on Lite
    // the trees stop at NEAR_TREES (48 m)
    type Band = { m: THREE.InstancedMesh; list: Plant[]; tinted: boolean; from: number; to: (lite: boolean) => number; every: number };
    const nm: Record<string, THREE.Material> = { ...natureMats(), bark: barkMat() }, crownMat = crowns(), meshes: Band[] = [];
    for (const [kind, sets] of Object.entries(kits.nature)) {
      const list = plants[kind]; if (!list?.length || !sets) continue;
      for (const [set, geo] of Object.entries(sets)) {
        const tinted = set === "leaves" || set === "bush", bands = kind === "tree" ? [{ from: 0, to: () => SHADOW_TREES, every: 1, cast: true }, { from: SHADOW_TREES, to: () => NEAR_TREES, every: 1, cast: false }, { from: NEAR_TREES, to: (l: boolean) => (l ? NEAR_TREES : 90), every: 2, cast: false }] : [{ from: 0, to: () => (kind === "stone" || kind === "rock" ? 70 : 55), every: 1, cast: false }];
        for (const b of bands) {
          const m = new THREE.InstancedMesh(kind !== "tree" ? geo : set === "leaves" ? crownOf(geo) : b.from ? farTrunk(9.4) : qualityNow === "lite" ? farTrunk(9.4, 9) : geo, kind === "tree" && set === "leaves" ? crownMat : nm[set] ?? nm.bark, list.length); m.count = 0; m.frustumCulled = false;
          m.castShadow = b.cast; m.receiveShadow = kind !== "tree"; m.name = `nature-${kind}-${set}${b.from ? `-${b.from}` : ""}`;
          if (tinted) list.forEach((p, i) => m.setColorAt(i, col.setHex(p.c ?? GREENS[i % GREENS.length]))); // the leaves' (and bushes') colour
          town.add(m); meshes.push({ m, list, tinted, from: b.from, to: b.to, every: b.every });
        }
      }
    }
    let lx = 1e9, lz = 1e9, lastLite = false;
    return (x: number, z: number, lite = false) => {
      if (Math.hypot(x - lx, z - lz) < 5 && lite === lastLite) return; lx = x; lz = z; lastLite = lite;
      for (const { m, list, tinted, from, to, every } of meshes) {
        let n = 0; const far = to(lite);
        for (const [i, p] of list.entries()) {
          const d = Math.hypot(p.x - x, p.z - z); if (d < from || d > far || i % every) continue;
          m.setMatrixAt(n, m4.compose(v.set(p.x, groundY(p.x, p.z), p.z), q.setFromAxisAngle(up, p.ry), v2.setScalar(p.s)));
          if (tinted) m.setColorAt(n, col.setHex(p.c ?? GREENS[i % GREENS.length]));
          n++;
        }
        m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    };
  })();

  // the bus-stop ad: the vlog's thumbnail
  const ad = new THREE.TextureLoader().load(localThumb(VLOGS.nycCelebrities.id)); ad.colorSpace = THREE.SRGBColorSpace;
  poster(town, BUS_STOP.x + 2.1, SLAB + 1.35, BUS_STOP.z - 0.3, Math.PI / 2, 1.1, 1.9, ad, 0.35);

  // cars, by model (car-1, car-2, the rare truck, police): one instanced mesh each, every car its own paint. They start as
  // the procedural car; setCarModels() swaps in the owner's models once loaded
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color(), zero = new THREE.Vector3(0, 0, 0);
  const carMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.3 }), proc = carGeometry();
  const carMeshes = [CAR_CAP, CAR_CAP, 3, 10, ...KENNEY_CARS.map(() => CAR_CAP), ...Q_CARS.map(() => CAR_CAP)].map((n) => { // + Kenney's (Vehicle.model 4..)
    const m = new THREE.InstancedMesh(proc, carMat, n);
    for (let i = 0; i < n; i++) m.setColorAt(i, col.setHex(0xffffff)); // the colour attribute exists from the first frame
    m.count = 0; m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; town.add(m); return m; // (the blob under each car is its shadow: no shadow-pass draw per model)
  });
  const cars = carMeshes[0];
  // a soft dark patch under every car (the sun is low; without it a car seems to hover): one instanced mesh
  const blobTex = canvasTexture(64, 128, (g) => { g.scale(1, 2); const r = g.createRadialGradient(32, 32, 4, 32, 32, 31); r.addColorStop(0, "rgba(0,0,0,0.55)"); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.3, 4.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, toneMapped: false }), CAR_CAP + 1);
  blobs.count = 0; blobs.frustumCulled = false; blobs.renderOrder = 1; town.add(blobs);
  // light on the ground at night, as real light falls (it multiplies what it falls on): a warm pool under each street lamp,
  // and each driven car's headlamps ahead of it with the red of its tail lamps behind; none by day
  const glow = (tex: THREE.Texture, geo: THREE.BufferGeometry, n: number, c: THREE.Color) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: tex, color: c, transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor }), n); m.frustumCulled = false; m.renderOrder = 2; m.visible = false; m.userData.full = c.clone(); town.add(m); return m; };
  const poolTex = canvasTexture(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [t, a] of [[0, 1], [0.18, 0.8], [0.4, 0.36], [0.68, 0.09], [1, 0]]) r.addColorStop(t, `rgba(255,255,255,${a})`); g.fillStyle = "#000"; g.fillRect(0, 0, 128, 128); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const beamTex = canvasTexture(128, 256, (g) => { // up the picture is ahead of the car
    g.fillStyle = "#000"; g.fillRect(0, 0, 128, 256); g.globalCompositeOperation = "lighter";
    for (const x of [52, 76]) { g.save(); g.translate(x, 176); g.scale(1, 3.1); const r = g.createRadialGradient(0, -14, 1, 0, -22, 38); r.addColorStop(0, "rgba(255,240,214,0.85)"); r.addColorStop(0.45, "rgba(255,232,196,0.3)"); r.addColorStop(1, "rgba(255,225,180,0)"); g.fillStyle = r; g.fillRect(-64, -57, 128, 57); g.restore(); }
    const r = g.createRadialGradient(64, 236, 1, 64, 236, 20); r.addColorStop(0, "rgba(255,30,16,0.6)"); r.addColorStop(1, "rgba(255,30,16,0)"); g.fillStyle = r; g.fillRect(40, 216, 48, 40);
  });
  const LAMPS8 = PROPS.filter((p) => p.kind === "lamp"), pools = glow(poolTex, new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), LAMPS8.length + CAMPUS_LAMPS.length, new THREE.Color(1, 0.7, 0.4).multiplyScalar(26));
  const beams = glow(beamTex, new THREE.PlaneGeometry(7, 18).rotateX(-Math.PI / 2).translate(0, 0, -4.6), CAR_CAP + 1, new THREE.Color(1, 1, 1).multiplyScalar(36)); beams.count = 0;
  CAMPUS_LAMPS.forEach(([x, z], i) => pools.setMatrixAt(LAMPS8.length + i, new THREE.Matrix4().makeScale(9, 1, 9).setPosition(x, SLAB + 0.05, z)));
  // the car you drive, apart: the body on its springs, four wheels that steer and spin (split off the model's geometry)
  const pcar = new THREE.Group(), pbody = new THREE.Group(), pmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.3 });
  pcar.add(pbody); pcar.visible = false; town.add(pcar);
  const models: (CarModel | null)[] = carMeshes.map(() => null);
  let pbodyInst: THREE.InstancedMesh | null = null;
  let pkey: unknown = null, pwheels: THREE.InstancedMesh | null = null, phubs: { hub: THREE.Vector3; front: boolean }[] = [], pbodyMat: THREE.MeshStandardMaterial = pmat, ptextured = false, playerId = -1;
  /** The car you drive as two draw calls: the body (on its springs) and one instanced mesh for its four wheels. */
  const buildPlayer = (mi: number) => {
    pbody.clear(); pwheels?.removeFromParent(); pwheels = null; phubs = [];
    const m = models[mi], sp = m ? null : splitWheels(carMeshes[mi].geometry);
    const body = m ? m.body : sp ? sp.body : carMeshes[mi].geometry, wheels = m ? m.wheels : sp?.wheels ?? [];
    pbodyMat = m ? (m.material as THREE.MeshStandardMaterial).clone() : pmat; ptextured = !!m?.textured;
    const b = new THREE.InstancedMesh(body, m ? m.material : pmat, 1); b.castShadow = true; b.frustumCulled = false; b.setMatrixAt(0, new THREE.Matrix4()); b.setColorAt(0, new THREE.Color(0xffffff)); pbody.add(b); pbodyInst = b; // one instance: its colour paints the body like the traffic's
    if (wheels.length) {
      pwheels = new THREE.InstancedMesh((wheels.find((w) => w.hub.x < 0) ?? wheels[0]).geo, m ? m.material : pmat, 4); // a left wheel; the right pair is it turned round
      pwheels.castShadow = true; pwheels.frustumCulled = false; pcar.add(pwheels);
      phubs = wheels.map((w) => ({ hub: w.hub, front: w.front }));
    }
  };
  // breakable props: one instanced mesh per kind (the lamps' heads and the signs' faces apart)
  const PG = propShapes(atlas.uv(speedRow)), propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  const slot = new Map<Prop, number>(), byKind: Record<string, Prop[]> = {};
  for (const pr of PROPS) { const l = (byKind[pr.kind] ??= []); slot.set(pr, l.length); l.push(pr); }
  const propMeshes: Record<string, THREE.InstancedMesh> = {};
  // the young kerb trees (they go over if hit): the nature kit's leaves, when it loaded, on a slim trunk
  const kitTree = kits.nature?.tree, nmat = kitTree ? natureMats() : null;
  if (kitTree?.leaves) { PG.sapling = youngTrunk(); PG.saplingLeaves = crownOf(kitTree.leaves).scale(0.32, 0.32, 0.32); }
  for (const k of Object.keys(PG)) {
    const base = k === "lampHead" ? "lamp" : k === "signFace" ? "sign" : k === "saplingLeaves" ? "sapling" : k, n = byKind[base]?.length ?? 0;
    if (!n) continue;
    const m = new THREE.InstancedMesh(PG[k], k === "lampHead" ? mats.lamp : k === "signFace" ? mats.signs : nmat && k === "saplingLeaves" ? crowns(2.4) : propMat, n);
    if (nmat && k === "saplingLeaves") for (let i = 0; i < n; i++) m.setColorAt(i, col.setHex(AUTUMN[(i * 5) % 6]));
    m.castShadow = false; m.receiveShadow = true; propMeshes[k] = m; town.add(m); // small things: no shadow pass
  }
  const ax = new THREE.Vector3(), qf = new THREE.Quaternion(), qy = new THREE.Quaternion();
  const drawProp = (pr: Prop) => {
    const i = slot.get(pr); if (i === undefined) return; // (too far to see: drawn when you come near)
    const y = groundY(pr.x, pr.z);
    qy.setFromAxisAngle(up, pr.ry);
    if (pr.down) { ax.set(pr.fz, 0, -pr.fx).normalize(); qf.setFromAxisAngle(ax, pr.fall * Math.PI * 0.47); q.copy(qf).multiply(qy); } else q.copy(qy);
    m4.compose(v.set(pr.x, y, pr.z), q, pr.down && pr.kind === "hydrant" ? zero : one); // a burst hydrant is gone (its spray stays)
    if (pr.kind === "lamp") { const r = pr.down ? 0 : 13; pools.setMatrixAt(LAMPS8.indexOf(pr), new THREE.Matrix4().makeScale(r, 1, r).setPosition(pr.x - Math.sin(pr.ry) * 0.95, y + 0.05, pr.z - Math.cos(pr.ry) * 0.95)); pools.instanceMatrix.needsUpdate = true; } // knocked over: its light is out
    for (const k of pr.kind === "lamp" ? ["lamp", "lampHead"] : pr.kind === "sign" ? ["sign", "signFace"] : pr.kind === "sapling" && propMeshes.saplingLeaves ? ["sapling", "saplingLeaves"] : [pr.kind]) { const m = propMeshes[k]; m.setMatrixAt(i, m4); m.instanceMatrix.needsUpdate = true; }
  };
  for (const pr of PROPS) drawProp(pr);
  for (const m of Object.values(propMeshes)) m.computeBoundingSphere();
  /** Draws only the props you can make out from (x, z): the small ones within 80 m, the tall ones farther. */
  let px = 1e9, pz = 1e9;
  const nearProps = (x: number, z: number) => {
    if (Math.hypot(x - px, z - pz) < 8) return; px = x; pz = z;
    for (const [kind, list] of Object.entries(byKind)) {
      const far = kind === "lamp" || kind === "signal" ? 130 : 80, ms = [kind, kind === "lamp" ? "lampHead" : kind === "sign" ? "signFace" : kind === "sapling" ? "saplingLeaves" : ""].flatMap((k) => propMeshes[k] ?? []); let n = 0;
      for (const [i, pr] of list.entries()) { if (Math.hypot(pr.x - x, pr.z - z) > far) { slot.delete(pr); continue; } if (propMeshes.saplingLeaves && kind === "sapling") propMeshes.saplingLeaves.setColorAt(n, col.setHex(AUTUMN[(i * 5) % 6])); slot.set(pr, n++); drawProp(pr); }
      for (const m of ms) { m.count = n; m.visible = n > 0; if (n) m.computeBoundingSphere(); if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    }
  };
  // debris: a capped pool of little boxes, one instanced mesh
  const debris = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.6 }), DEBRIS_CAP);
  for (let i = 0; i < DEBRIS_CAP; i++) { debris.setColorAt(i, col.setHex(0xffffff)); debris.setMatrixAt(i, m4.compose(v.set(0, -10, 0), q.identity(), zero)); }
  debris.frustumCulled = false; debris.visible = false; town.add(debris);
  // smoke: soft round grey puffs (not the debris' little boxes), see-through, swelling and shrinking away
  const smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshLambertMaterial({ color: 0x8a8c90, transparent: true, opacity: 0.38, depthWrite: false }), DEBRIS_CAP);
  for (let i = 0; i < DEBRIS_CAP; i++) smoke.setMatrixAt(i, m4.compose(v.set(0, -10, 0), q.identity(), zero));
  smoke.frustumCulled = false; smoke.visible = false; smoke.renderOrder = 2; town.add(smoke);
  // fire: bright puffs (unlit, past white: the bloom makes them glow), only while something burns
  const fire = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false }), DEBRIS_CAP);
  for (let i = 0; i < DEBRIS_CAP; i++) { fire.setMatrixAt(i, m4.compose(v.set(0, -10, 0), q.identity(), zero)); fire.setColorAt(i, col.setHex(0xffffff)); }
  fire.frustumCulled = false; fire.visible = false; fire.renderOrder = 4; town.add(fire);
  // police light bars: two boxes on each roof, flashing red and blue
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.14, 0.3), new THREE.MeshBasicMaterial({ toneMapped: false }), 20);
  for (let i = 0; i < 20; i++) bars.setColorAt(i, col.setHex(0xffffff));
  bars.count = 0; bars.visible = false; bars.frustumCulled = false; town.add(bars);
  // the police's view cones: a faint red fan on the ground per cop (one small mesh each, a pool of 8), stopped by walls
  const coneMats = [new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })];
  const cones = Array.from({ length: 8 }, () => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(16 * 9), 3)); const m = new THREE.Mesh(g, coneMats[0]); m.visible = false; m.frustumCulled = false; m.renderOrder = 3; town.add(m); return m; });
  // spike strips (4+ stars): a dark strip with teeth across the road, a few at most
  const spikeGeo = mergeGeoms([tint(new THREE.BoxGeometry(7, 0.05, 0.42), 0x1d1f22), ...Array.from({ length: 14 }, (_, k) => tint(new THREE.ConeGeometry(0.05, 0.14, 4), 0xb8bcc2).translate(-3.25 + k * 0.5, 0.09, 0))]);
  const spikesMesh = new THREE.InstancedMesh(spikeGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.5 }), 4);
  spikesMesh.count = 0; spikesMesh.frustumCulled = false; town.add(spikesMesh);
  // traffic-light bulbs: three per head, one instanced mesh, lit by colour each frame
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), heads.length * 3);
  heads.forEach((h, k) => [4.4, 4.0, 3.6].forEach((y, i) => bulbs.setMatrixAt(k * 3 + i, m4.compose(v.set(h.x, SLAB + y, h.z), q.identity(), one))));
  town.add(bulbs);
  // arcade cabinets: bodies (tinted per game) and glowing screens, two instanced meshes
  const cabs = new THREE.InstancedMesh(cabinetShape(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), CABINETS.length);
  const screens = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.62, 0.5), new THREE.MeshBasicMaterial({ toneMapped: false }), CABINETS.length);
  CABINETS.forEach(([x, z, ry], k) => {
    q.setFromAxisAngle(up, ry);
    cabs.setMatrixAt(k, m4.compose(v.set(x, SLAB, z), q, one));
    screens.setMatrixAt(k, m4.compose(v.set(x - Math.sin(ry) * 0.385, SLAB + 1.38, z - Math.cos(ry) * 0.385), new THREE.Quaternion().setFromAxisAngle(up, ry + Math.PI).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.2)), one));
  });
  cabs.castShadow = true; town.add(cabs, screens);

  const v2 = new THREE.Vector3(), orig = new Map<Range, Float32Array>(), DENT = new THREE.Color(0x3a3632), WHITE = new THREE.Color(0xffffff), wq = new THREE.Quaternion(), we = new THREE.Euler();
  /** Moves one piece of a merged mesh: a matrix on its original vertices, "hide" (all to its centre), null (back as built). */
  function xform(r: Range, mtx: THREE.Matrix4 | "hide" | null) {
    const mesh = merged[r.key]; if (!mesh) return;
    const a = mesh.geometry.getAttribute("position") as THREE.BufferAttribute, arr = a.array as Float32Array;
    let o = orig.get(r); if (!o) { o = arr.slice(r.start * 3, (r.start + r.count) * 3); orig.set(r, o); }
    if (mtx === null) arr.set(o, r.start * 3);
    else if (mtx === "hide") { const c = [0, 0, 0]; for (let i = 0; i < o.length; i++) c[i % 3] += o[i] / r.count; for (let i = 0; i < o.length; i++) arr[r.start * 3 + i] = c[i % 3]; }
    else for (let i = 0; i < r.count; i++) v2.fromArray(o, i * 3).applyMatrix4(mtx).toArray(arr, (r.start + i) * 3);
    a.needsUpdate = true;
  }
  let lastLights = "";
  return {
    lecture, town, cars, carMeshes, bulbs, cabs, screens, merged, heads, groups, propMeshes, debris, bars, drawProp, parts,
    /** Draws the fleet: each car where it is, on the kerb's height, in its model's mesh; damage darkens the paint. */
    drawCars(list: Vehicle[]) {
      const n = carMeshes.map(() => 0);
      for (const veh of list) {
        const mi = veh.police ? 3 : Math.min(carMeshes.length - 1, veh.model ?? 0), m = carMeshes[mi];
        if (n[mi] >= m.instanceMatrix.count) continue;
        if (veh.id === playerId) continue; // drawn apart, with its springs and wheels
        const b = veh.body, i = n[mi]++;
        m.setMatrixAt(i, m4.compose(v.set(b.x, groundY(b.x, b.z) * 0.6, b.z), q.setFromAxisAngle(up, b.yaw), one));
        col.setHex(veh.police ? 0xffffff : veh.paint); if (models[mi]?.textured && !models[mi]?.paintable) col.setHex(0xffffff);
        col.lerp(DENT, Math.min(1, veh.damage ?? 0) * 0.6);
        if (veh.charred !== undefined) col.setHex(CHARRED); // a burnt-out shell: the paint shader blackens the whole car for it
        else if (models[mi]?.lamps && (veh.ai || veh.driven)) col.addScalar(LAMPS_ON);
        m.setColorAt(i, col);
      }
      let nb = 0;
      for (const veh of list) { if (nb >= CAR_CAP) break; const b = veh.body; blobs.setMatrixAt(nb++, m4.compose(v.set(b.x, groundY(b.x, b.z) + 0.02, b.z), q.setFromAxisAngle(up, b.yaw), one)); }
      blobs.count = nb; blobs.instanceMatrix.needsUpdate = true;
      if (NIGHT.value > 0) { let k = 0; for (const veh of list) if ((veh.ai || veh.driven) && veh.charred === undefined && k < CAR_CAP) { const b = veh.body; beams.setMatrixAt(k++, m4.compose(v.set(b.x, groundY(b.x, b.z) + 0.045, b.z), q.setFromAxisAngle(up, b.yaw), one)); } beams.count = k; beams.instanceMatrix.needsUpdate = true; }
      carMeshes.forEach((m, k) => { m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }); // an empty mesh is no draw call
    },
    /** The car you drive (null: none): where it is, its body pitched, rolled and bounced, its wheels steered and spun. */
    drawPlayerCar(veh: Vehicle | null, s: { pitch: number; roll: number; heave: number; spin: number; steer: number; lift?: number; tilt?: number } | null) {
      if (!veh || !s) { pcar.visible = false; playerId = -1; return; }
      const mi = veh.police ? 3 : Math.min(carMeshes.length - 1, veh.model ?? 0), key = models[mi] ?? carMeshes[mi].geometry;
      if (key !== pkey) { pkey = key; buildPlayer(mi); }
      playerId = veh.id; pcar.visible = true;
      col.setHex(veh.police || (ptextured && !models[mi]?.paintable) ? 0xffffff : veh.paint).lerp(DENT, Math.min(1, veh.damage ?? 0) * 0.6); if (models[mi]?.lamps) col.addScalar(LAMPS_ON);
      pbodyInst?.setColorAt(0, col); if (pbodyInst?.instanceColor) pbodyInst.instanceColor.needsUpdate = true;
      const b = veh.body; pcar.position.set(b.x, groundY(b.x, b.z) * 0.6 + (s.lift ?? 0), b.z); pcar.rotation.set(-(s.tilt ?? 0), b.yaw, 0, "YXZ"); // lift/tilt: off a ramp the whole car flies, wheels too
      pbody.position.y = s.heave; pbody.rotation.set(-s.pitch, 0, -s.roll); // nose down under braking, leaning out of a turn
      // the wheels: the right-hand pair turned round (so they mirror the left), spun by the road, the front pair steered
      phubs.forEach((h, i) => { const right = h.hub.x > 0; wq.setFromEuler(we.set(right ? s.spin : -s.spin, (h.front ? s.steer : 0) + (right ? Math.PI : 0), 0, "YXZ")); pwheels?.setMatrixAt(i, m4.compose(h.hub, wq, one)); });
      if (pwheels) pwheels.instanceMatrix.needsUpdate = true;
    },
    /** The owner's car models in place of the procedural one (car-1, car-2, the truck, police); a null keeps the fallback. */
    setCarModels(list: (CarModel | null)[]) { list.forEach((md, k) => { if (!md || !carMeshes[k]) return; models[k] = md; carMeshes[k].geometry = md.instanced; carMeshes[k].material = md.material as THREE.MeshStandardMaterial; }); pkey = null; },
    /** The debris pool as it is now. */
    drawDebris(bits: Bit[]) {
      for (let i = 0; i < DEBRIS_CAP; i++) {
        const b = bits[i], hide = m4.compose(v.set(0, -10, 0), q.identity(), zero);
        if (!b || b.life <= 0) { debris.setMatrixAt(i, hide); smoke.setMatrixAt(i, hide); fire.setMatrixAt(i, hide); continue; }
        if (b.fire) { fire.setMatrixAt(i, m4.compose(v.set(b.x, b.y, b.z), q.identity(), v2.setScalar(b.size * Math.min(1, b.life / 0.6)))); fire.setColorAt(i, col.setHex(b.color).multiplyScalar(1 + b.life * 1.5)); debris.setMatrixAt(i, hide); smoke.setMatrixAt(i, hide); continue; }
        fire.setMatrixAt(i, hide);
        const fade = Math.min(1, b.life / 0.5); // the last half second: shrinking away
        if (b.rise) { smoke.setMatrixAt(i, m4.compose(v.set(b.x, b.y, b.z), q.identity(), v2.setScalar(b.size * fade))); debris.setMatrixAt(i, hide); continue; }
        smoke.setMatrixAt(i, hide);
        debris.setMatrixAt(i, m4.compose(v.set(b.x, b.y, b.z), q.setFromAxisAngle(up, b.x * 3 + b.z), v2.setScalar(b.size * fade)));
        debris.setColorAt(i, col.setHex(b.color));
      }
      debris.visible = bits.some((b) => b.life > 0 && !b.rise); smoke.visible = bits.some((b) => b.life > 0 && b.rise && !b.fire); fire.visible = bits.some((b) => b.life > 0 && b.fire); // no draw call while there's none
      fire.instanceMatrix.needsUpdate = true; if (fire.instanceColor) fire.instanceColor.needsUpdate = true;
      smoke.instanceMatrix.needsUpdate = true;
      debris.instanceMatrix.needsUpdate = true; if (debris.instanceColor) debris.instanceColor.needsUpdate = true;
    },
    /** The light bars on these police cars, flashing at time t. */
    drawBars(units: CarState[], t: number) {
      bars.count = Math.min(20, units.length * 2); bars.visible = bars.count > 0;
      units.slice(0, 10).forEach((b, k) => { for (const s of [0, 1]) {
        const [rx, rz] = [Math.cos(b.yaw), -Math.sin(b.yaw)], off = s ? 0.3 : -0.3;
        bars.setMatrixAt(k * 2 + s, m4.compose(v.set(b.x + rx * off, groundY(b.x, b.z) * 0.6 + BAR_Y, b.z + rz * off), q.setFromAxisAngle(up, b.yaw), one));
        bars.setColorAt(k * 2 + s, col.setHex((Math.floor(t * 4) + s) % 2 ? 0xff2a2a : 0x2a5cff).multiplyScalar(2));
      } });
      bars.instanceMatrix.needsUpdate = true; if (bars.instanceColor) bars.instanceColor.needsUpdate = true;
    },
    /** The police cones (fans of points from the eye), brighter where one sees you; the rest hidden. */
    drawCones(fans: { pts: [number, number][]; seeing: boolean }[], t: number) {
      cones.forEach((m, k) => {
        const f = fans[k]; m.visible = !!f;
        if (!f) return;
        const a = m.geometry.getAttribute("position") as THREE.BufferAttribute, arr = a.array as Float32Array, [ex, ez] = f.pts[0], y = groundY(ex, ez) + 0.05;
        let i = 0;
        for (let p = 1; p + 1 < f.pts.length && i < arr.length; p++) for (const [x, z] of [f.pts[0], f.pts[p], f.pts[p + 1]]) { arr[i++] = x; arr[i++] = y; arr[i++] = z; }
        a.needsUpdate = true; m.geometry.setDrawRange(0, i / 3);
        m.material = coneMats[f.seeing ? 1 : 0]; coneMats[1].opacity = 0.24 + 0.12 * Math.sin(t * 9); // spotted: brighter, pulsing
      });
    },
    /** The spike strips down now: across the road, square to the way it runs. */
    drawSpikes(list: { x: number; z: number; yaw: number }[]) {
      let n = 0; for (const s of list.slice(0, 4)) spikesMesh.setMatrixAt(n++, m4.compose(v.set(s.x, groundY(s.x, s.z) + 0.01, s.z), q.setFromAxisAngle(up, s.yaw + Math.PI / 2), one));
      spikesMesh.count = n; spikesMesh.visible = n > 0; spikesMesh.instanceMatrix.needsUpdate = true;
    },
    /** A shop's storefront damage: 1 the glass shatters, 2 the awnings tear, 3 the sign drops; 0 repairs it all. */
    damageShop(k: number, level: number) {
      const pt = parts[k]; if (!pt) return;
      for (const r of pt.glass) xform(r, level >= 1 ? "hide" : null);
      for (const a of pt.awning) xform(a.r, level >= 2 ? a.m : null);
      if (pt.sign) xform(pt.sign.r, level >= 3 ? pt.sign.m : null);
    },
    /** Shows only the districts near (x, z). */
    cull(x: number, z: number) {
      const near = new Set<string>(districtsInView(x, z)); for (const [d, g] of Object.entries(groups)) g!.visible = d === "far" || near.has(d);
      for (const b of metalMeshes) b.m.visible = !quality.lite && Math.hypot(b.x - x, b.z - z) < METAL_NEAR; // farther (or on Lite) the brick, trim and glass carry the facade
      drawPlants(x, z, quality.lite); nearProps(x, z);
    },
    /** The cabinets' colours (and their screens' glow, dimmer once found). */
    tintCabinets(colors: number[], found: boolean[]) {
      colors.forEach((c, k) => { cabs.setColorAt(k, new THREE.Color(c)); screens.setColorAt(k, new THREE.Color(c).lerp(new THREE.Color(0xffffff), found[k] ? 0.1 : 0.45).multiplyScalar(found[k] ? 0.6 : 1.6)); });
      for (let k = colors.length; k < CABINETS.length; k++) { cabs.setColorAt(k, new THREE.Color(0x2b2b33)); screens.setColorAt(k, new THREE.Color(0x0b0b10)); } // more cabinets than games: these are switched off
      if (cabs.instanceColor) cabs.instanceColor.needsUpdate = true; if (screens.instanceColor) screens.instanceColor.needsUpdate = true;
    },
    /** The lights at time t: only re-tinted when a phase (or a knocked-down pole) changes. dark: junctions whose lights are out. */
    updateLights(t: number, dark: ReadonlySet<number> = new Set()) {
      const lx = light("x", t), lz = light("z", t), key = lx + lz + [...dark].join(",") + heads.map((h) => (h.prop?.down ? 1 : 0)).join("");
      if (key === lastLights) return; lastLights = key;
      const on = { red: new THREE.Color(3, 0.15, 0.1), yellow: new THREE.Color(2.6, 1.6, 0.1), green: new THREE.Color(0.2, 2.6, 0.9) }, off = new THREE.Color(0.08, 0.08, 0.08);
      heads.forEach((h, k) => (["red", "yellow", "green"] as const).forEach((c, i) => {
        bulbs.setColorAt(k * 3 + i, !dark.has(h.j) && (h.axis === "x" ? lx : lz) === c ? on[c] : off); // its junction dark: every bulb off
        bulbs.setMatrixAt(k * 3 + i, m4.compose(v.set(h.x, SLAB + [4.4, 4.0, 3.6][i], h.z), q.identity(), h.prop?.down ? zero : one)); // its pole down: the bulbs go with it
      }));
      if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true; bulbs.instanceMatrix.needsUpdate = true;
    },
    setLamps(level: number) {
      NIGHT.value = level; for (const m of [pools, beams]) { m.visible = level > 0.02; (m.material as THREE.MeshBasicMaterial).color.copy(m.userData.full as THREE.Color).multiplyScalar(level); }
      (mats.win as THREE.MeshStandardMaterial).emissiveIntensity = level * 0.7;
      if (mats["dt-glass"]) (mats["dt-glass"] as THREE.MeshStandardMaterial).emissiveIntensity = level * 0.3; // the brick buildings' windows
      (mats.lamp as THREE.MeshStandardMaterial).emissiveIntensity = 0.4 + level * 2.6; (mats.sash as THREE.MeshStandardMaterial).emissiveIntensity = level * 2.4;
      (mats.signs as THREE.MeshStandardMaterial).emissiveIntensity = 0.12 + level * 0.6;
    },
  };
}
export type Town = ReturnType<typeof buildTown>;
