import * as THREE from "three";
import { detailed, brickFronts, flagstones, snowRange, dapple, leafCrown, leafMat, BRICK } from "../engine/surface";
import { tiledRoof, tiles } from "../engine/pagoda";
import { benchProp, lampPost, POT } from "../engine/kit-props";
import type { Plant } from "../engine/kit-nature";
import { buildVillage, villageNow } from "../engine/kit-village";
import { put, rbox, mergeBuckets, tint, solidBox, solidPost, seeded } from "../engine/build";
import { room, roomBoxes, shell, desk, monitor, heroScreen, chair, plant, windowLight, poster, canvasTexture, kitMats, fitFont, type RoomSpec } from "../engine/kit";
import { broadleaf, heightfield, roadCut, grassRock, wave } from "../engine/nature";
import { farCity } from "./ch1-street";
import { motorbikeGeometry, bikeMaterial } from "../engine/bikes";
import { buildGrounds, WALL_S } from "./ch2-grounds";
export { WALL_S, EXPO, SCREEN, STALLS, MY_STALL, COURT, HOOP_X, CANTEEN, LIBRARY, NOTICE, FINDS, CAMPUS_FURNITURE } from "./ch2-grounds";

// NCIT, Lalitpur: a campus lawn, the college block, the computer lab, the gate with the bikes, Lalitpur and the valley
// rim beyond the wall; and Simba Falls far off-map (x ≈ 400), seen only by the ride's camera. Nearly everything is
// vertex-coloured and merged: campus buckets plain ("vc"), the falls' with "@falls" so each area is culled on its own.
const CONCRETE = 0x857f73, SUN = { az: 40, elev: 38 }; // (the morning sun: over the gate, on the college's face)
export const MORNING = SUN;
export const Y = 0.025; // top of the paths and floors: where feet stand
export const LAB: RoomSpec = { x: -9, z: -4, w: 10, d: 8, h: 3.4, t: 0.3, door: { side: "e", width: 1.8, height: 2.4 } }; // inner x -14..-4, z -8..0
export const DESK_X = [-12.4, -10.5, -8.6, -6.7];
export const ROW_A = -6.6, ROW_B = -2.2; // desk centres (z); every desk faces -z, its chair 0.75 m behind it
export const HERO_X = DESK_X[2]; // the glowing computer, row A
// solid lab furniture for the body and camera: each desk row (desks + chairs, out to the walls behind and to the west)
// is one box, plus the big plant by the door; the aisle between the rows and the east end stay free
const LEAF = [0x4c7a30, 0x5d8a38, 0x3f6b2c];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const LAB_FURNITURE = [
  new THREE.Box3(V(LAB.x - LAB.w / 2, 0, LAB.z - LAB.d / 2), V(Math.max(...DESK_X) + 0.75, 1.3, ROW_A + 1.01)),
  new THREE.Box3(V(LAB.x - LAB.w / 2, 0, ROW_B - 0.375), V(Math.max(...DESK_X) + 0.75, 1.3, LAB.z + LAB.d / 2)),
  new THREE.Box3(V(LAB.x + LAB.w / 2 - 0.65, 0, LAB.z - LAB.d / 2), V(LAB.x + LAB.w / 2, 1.1, LAB.z - LAB.d / 2 + 0.65)),
];
export const COLLEGE = new THREE.Box3(new THREE.Vector3(-14, 0, -28), new THREE.Vector3(14, 15.2, -17));
/** Two more rooms to walk into: a classroom in the west wing, the seminar hall behind the main entrance. */
export const CLASS: RoomSpec = { x: -11.65, z: -12.65, w: 5.5, d: 8.1, h: 3.4, t: 0.3, door: { side: "e", width: 1.6, height: 2.3, at: 2.2 } }; // inner x -14.4..-8.9, z -16.7..-8.6
export const HALL: RoomSpec = { x: 3.3, z: -23.55, w: 10.8, d: 8.1, h: 3.4, t: 0.3, door: { side: "s", width: 2.6, height: 2.5, at: -3.3 } }; // inner x -2.1..8.7, z -27.6..-19.5
export const ROOMS = [LAB, CLASS, HALL];
const CLASS_X = [-13.35, -10.35], CLASS_Z = [-14.3, -12.5], HALL_X = [[1.6, 2.4, 3.2], [5.2, 6, 6.8]], HALL_Z = [-21, -22.3, -23.6];
export const SEATS = { pupil: [CLASS_X[0], CLASS_Z[1] + 0.75], guest: [HALL_X[0][1], HALL_Z[1]] }; // whose seats are taken
export const PODIUM: [number, number] = [6, -25.7];
/** What is solid of the college: the block round the hall, the upper floors, the wing over the classroom and the lab, the rooms' walls and furniture. */
export const COLLEGE_SOLID = (() => {
  const B = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
  return [
    B(-14, 0, -28, -2.4, 15.2, -17), B(9, 0, -28, 14, 15.2, -17), B(-2.4, 3.8, -28, 9, 15.2, -17), B(-14.7, 3.8, -17, -8.6, 11.4, 0.3), ...roomBoxes(CLASS), ...roomBoxes(HALL),
    ...CLASS_X.map((x) => B(x - 0.78, 0, CLASS_Z[0] - 0.42, x + 0.78, 1, CLASS_Z[1] + 1.05)), B(-13.9, 0, -16.35, -12.3, 1, -15.5),
    ...HALL_X.map((r) => B(r[0] - 0.4, 0, HALL_Z[2] - 0.35, r[2] + 0.4, 1, HALL_Z[0] + 0.45)), B(PODIUM[0] - 0.35, 0, PODIUM[1] - 0.25, PODIUM[0] + 0.35, 1.2, PODIUM[1] + 0.25),
  ];
})();
export const GATE_Z = 5.2, WALL_X = 14.7; // the gate is in the east compound wall
// the hill road to Simba Falls, ending in the waterfall clearing
export const ROAD = new THREE.CatmullRomCurve3([[400, 95], [410, 66], [397, 38], [404, 10], [416, -18], [408, -44], [401, -62], [400, -74]].map(([x, z]) => new THREE.Vector3(x, 0.03, z)));
export const FALLS: [number, number, number] = [400, 9, -94]; // where the camera ends up looking
const POOL_Z = FALLS[2] + 8;

// raised brick planters (x0, x1, z0, z1): along the college front, round the trees on the paving, beside the paths
export const PLANTERS: [number, number, number, number][] = [[-8, -3.4, -16.7, -15.7], [3.4, 13.4, -16.7, -15.7], [5.3, 7.9, -3.4, -1.6], [8.2, 10.8, -12, -10], [-4.1, -2.1, -13.7, -11.3], [11.1, 12.9, -5.4, -2.6], [2.7, 3.7, -9.6, -5.2], [-6.6, -4.4, 9.5, 11.5], [5.5, 7.6, 9.4, 11.5]];
const POTS: [number, number, number][] = [[-3.3, -14.4, 1.5], [3.3, -14.4, 1.5], [-3.1, -2.1, 1.4], [-3.1, -5.9, 1.2], [2.6, 7.1, 1.5], [2.6, 3.4, 1.2], [-2.6, 11.9, 1.4], [-7.9, 2.6, 1.5], [13.7, 3.2, 1.3]]; // x, z, size
/** The bushes in the planters and the pots (the CC0 nature kit). */
export const CAMPUS_GREEN: Plant[] = [
  ...PLANTERS.flatMap(([x0, x1, z0, z1], p) => { const long = x1 - x0 > z1 - z0, L = long ? x1 - x0 : z1 - z0, n = Math.round(L / 0.8); return Array.from({ length: n }, (_, i): Plant => { const a = ((i + 0.5) / n - 0.5) * (L - 0.2), b = 0.12 * Math.sin(i * 2.3 + p); return { kind: "bush", x: (x0 + x1) / 2 + (long ? a : b), y: 0.5, z: (z0 + z1) / 2 + (long ? b : a), s: 0.44 + 0.1 * Math.abs(Math.sin(i * 1.7 + p)), ry: i * 1.9 + p, c: LEAF[(i + p) % 3] }; }); }),
  ...POTS.map(([x, z, s], i): Plant => ({ kind: "bush", x, y: Y + 0.33 * s, z, s: 0.34 * s, ry: i * 1.7, c: LEAF[i % 3] })),
];

const BOX = new THREE.BoxGeometry(1, 1, 1);
const smooth = (a: number, b: number, x: number) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// the falls' hills: cut flat along the road, flattened around the pool, a plateau above the cliff behind the falls
const cut = roadCut(ROAD, { flat: 5, rise: 18, height: 22, seed: 4 });
export const fallsHeight = (x: number, z: number) => {
  const h = cut(x, z) * smooth(11, 22, Math.hypot(x - FALLS[0], z - POOL_Z));
  return Math.max(h, 27 * smooth(-95.5, -100, z) * (0.9 + 0.2 * wave(x, z, 9)) - 0.08);
};

/** The warm room light hangs in whichever room (x, z) is in, or is about to enter; the lab by default. */
export function lightRoom(scene: THREE.Object3D, x: number, z: number) {
  const r = ROOMS.find((q) => Math.abs(x - q.x) < q.w / 2 + 2.5 && Math.abs(z - q.z) < q.d / 2 + (q === HALL ? 3 : 0)) ?? LAB;
  scene.getObjectByName("room-light")?.position.set(r.x, r.h - 0.5, r.z);
}

export function buildCampus(scene: THREE.Scene) {
  const before = new Set(scene.children);
  const rnd = seeded(11);
  const c = (key: string, geo: THREE.BufferGeometry, color: number, ...a: number[]) => put(key, tint(geo, color), ...(a as [number, number, number]));
  const mats: Record<string, THREE.Material> = {
    ground: detailed(new THREE.MeshStandardMaterial({ color: 0x4f6a3a, roughness: 1 }), "land"),
    terrain: detailed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), "land"),
    far: detailed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), "land", 5), // the valley rim: terraced fields
    pool: new THREE.MeshStandardMaterial({ color: 0x2b6470, roughness: 0.05, metalness: 0.25 }),
    bike: bikeMaterial(), roof: tiles(), brick: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, envMapIntensity: 0.7 }), lane: flagstones(0.28, 0.14, 0xffffff, true), // clay pavers
  };

  // ---------- campus ----------
  put("ground", new THREE.PlaneGeometry(1400, 1400), 200, 0, 0, 0, -Math.PI / 2); // reaches the falls too
  // the lawn inside the compound: patchy greens, not one flat colour
  put("terrain", heightfield(0, (WALL_S - 17.2) / 2, WALL_X * 2, WALL_S + 17.2, 36, 74, () => 0.005, (_y, _s, x, z) =>
    new THREE.Color(0x3f562c).lerp(new THREE.Color(0x5f6d3a), wave(x * 5, z * 5, 3)).lerp(new THREE.Color(0x3c5c2c), 0.35 * wave(z * 11, x * 9, 8)).getHex()), 0, 0, 0);
  // the plaza: clay pavers in herringbone, laid round the lab, the canteen and the court (the lawns are what they leave)
  for (const [x0, x1, z0, z1] of [[-8.6, 14.55, -17, -8.4], [-3.66, 14.55, -8.4, 0.4], [-14.55, 14.55, 0.4, 3.4], [-8.6, 14.55, 3.4, 11.6], [-1.9, 1.9, 11.6, 41.5], [-14.55, -13.7, 20.4, 41.5], [-3.1, -1.9, 20.4, 41.5], [-13.7, -3.1, 20.4, 21.7], [-13.7, -3.1, 39.9, 41.5], [1.9, 14.55, 20.4, 34]]) put("lane", new THREE.PlaneGeometry(x1 - x0, z1 - z0), (x0 + x1) / 2, Y, (z0 + z1) / 2, 0, -Math.PI / 2);
  for (const s of [-1, 1]) c("flat", BOX, CONCRETE, s * 1.99, Y / 2 + 0.002, 12.25, 0, 0, 0, 0.18, Y + 0.004, 58.5); // concrete strips along the main path
  for (const z of [-9, 0, 11.7, 20.3, 34.1]) c("flat", BOX, CONCRETE, 0, Y / 2 + 0.002, z, 0, 0, 0, 3.8, Y + 0.004, 0.18); // and across it
  for (const z of [4.0, 6.4]) c("flat", BOX, CONCRETE, 8.3, Y / 2 + 0.002, z, 0, 0, 0, 12.4, Y + 0.004, 0.16); // the way to the gate
  for (const [x0, x1, z0, z1] of [[2.1, 14.5, 11.6, 11.75], [2.1, 14.5, 20.25, 20.4], [-8.6, -2.1, 11.6, 11.75], [-9.4, -2.1, 20.25, 20.4]]) c("flat", BOX, 0x8f8a80, (x0 + x1) / 2, 0.04, (z0 + z1) / 2, 0, 0, 0, x1 - x0, 0.08, z1 - z0); // the lawns' kerbs
  c("flat", BOX, 0x3f4044, 11.6, Y / 2 + 0.003, 9.1, 0, 0, 0, 4.8, Y, 2.8); // the bike parking

  // raised brick planters with stone copings, terracotta pots, lamps
  for (const [x0, x1, z0, z1] of PLANTERS) {
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    c("brick", BOX, BRICK[0], x, 0.23, z, 0, 0, 0, w, 0.46, d); c("vc", rbox(w + 0.14, 0.1, d + 0.14, 0.03), CONCRETE, x, 0.5, z); c("vc", BOX, 0x33271c, x, 0.55, z, 0, 0, 0, w - 0.3, 0.03, d - 0.3);
    solidBox(x0, z0, x1, z1, 0.6);
  }
  POTS.forEach(([x, z, s], i) => { c("vc", POT, i % 2 ? 0x9c4f33 : 0xa85c3c, x, Y, z, 0, 0, 0, s, s, s); solidPost(x, z, 0.28 * s); });
  for (const [x, z, s] of [[2.5, -11, 1], [-2.5, 1.4, -1], [2.5, 36, 1]]) if (lampPost("vc", x, z, s, 0x1f2024)) solidPost(x, z, 0.12);

  // the college, an L round the plaza: a four-storey block and a three-storey west wing over the lab, the canteen and the library;
  // red brick, open corridors behind concrete columns, tiled eaves, a stair tower at the corner, the NCIT board over the entrance
  {
    const { min, max } = COLLEGE, F = max.z, fh = 3.8, top = 4 * fh, cz = (min.z + max.z) / 2, back = F - 2.2, WX = -8.6, WS = 18.95, wtop = 3 * fh, wz = (F + WS) / 2, DARK = 0x2b2f35;
    const box = (key: string, color: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => c(key, BOX, color, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, 0, 0, x1 - x0, y1 - y0, z1 - z0);
    type Face = (key: string, color: number, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number) => void; // u: along the front, d: out from it
    const south = (z: number): Face => (k, col, u0, u1, y0, y1, d0, d1) => box(k, col, u0, u1, y0, y1, z + d0, z + d1);
    const east = (x: number): Face => (k, col, u0, u1, y0, y1, d0, d1) => box(k, col, x + d0, x + d1, y0, y1, u0, u1);
    const win = (p: Face, u: number, y: number, w: number, h: number, d = 0) => { // a dark aluminium window between a concrete lintel and sill
      p("k-glass", 0x2a3b4c, u - w / 2, u + w / 2, y - h / 2, y + h / 2, d, d + 0.03);
      for (const du of [-w / 2, 0, w / 2]) p("vc-metal", DARK, u + du - 0.035, u + du + 0.035, y - h / 2, y + h / 2, d, d + 0.08);
      for (const dy of [-h / 2, h * 0.22, h / 2]) p("vc-metal", DARK, u - w / 2, u + w / 2, y + dy - 0.035, y + dy + 0.035, d, d + 0.08);
      p("vc", CONCRETE, u - w / 2 - 0.15, u + w / 2 + 0.15, y - h / 2 - 0.15, y - h / 2 - 0.03, d, d + 0.16); p("vc", CONCRETE, u - w / 2 - 0.15, u + w / 2 + 0.15, y + h / 2 + 0.03, y + h / 2 + 0.2, d, d + 0.07);
    };
    /** One front: brick from u0 to a and from b to u1 with windows at `wins`, open corridors between a and b (a column at each of cols), floors f0 to f1. */
    const front = (p: Face, deep: number, u0: number, u1: number, cols: number[], f0: number, f1: number, wins: number[]) => {
      const a = cols[0], b = cols[cols.length - 1], y0 = f0 * fh, y1 = f1 * fh;
      for (const [x0, x1] of [[u0, a], [b, u1]]) {
        p("brick", BRICK[0], x0, x1, y0, y1, -deep, 0); if (!f0) p("vc", 0x8f8a80, x0, x1, 0, 0.6, 0, 0.07);
        for (let f = Math.max(1, f0); f < f1; f++) p("vc", CONCRETE, x0, x1, f * fh - 0.3, f * fh - 0.02, 0, 0.1);
      }
      p("vc", 0x786c5c, a, b, f0 ? y0 : 3.42, y1, -deep, -2.2); // the corridors' painted back wall (the hall is behind the ground floor's)
      for (let f = f0; f < f1; f++) {
        const y = f * fh;
        for (const u of wins) win(p, u, y + 2.0, 1.7, 1.8);
        p("vc", CONCRETE, a, b, f ? y - 0.35 : 0, f ? y : Y + 0.003, -2.2, 0.14); // the floor
        for (let k = 0; k < cols.length - 1; k++) {
          const l = cols[k], r = cols[k + 1], m = (l + r) / 2;
          if (f || k) { p("vc", 0x54301f, m - 1.35, m - 0.4, y + 0.02, y + 2.15, -2.2, -2.15); win(p, m + 0.6, y + 1.75, 1.3, 1.2, -2.2); } // a classroom door and window
          if (f) { p("brick", BRICK[0], l, r, y, y + 0.72, -0.22, -0.08); p("vc", CONCRETE, l, r, y + 0.72, y + 0.8, -0.26, -0.04); p("vc-metal", 0x8f969c, l, r, y + 1.06, y + 1.1, -0.17, -0.13); } // the parapet and its rail
        }
      }
      for (const u of cols) p("vc", CONCRETE, u - 0.2, u + 0.2, y0, y1, -0.38, 0.03);
    };
    const eave = (x0: number, x1: number, z0: number, z1: number, y: number, h = 1.2, inset = 1.5) => { // a slab, then the tiled eave all round
      box("vc", CONCRETE, x0 - 0.25, x1 + 0.25, y, y + 0.35, z0 - 0.25, z1 + 0.25);
      put("roof", tiledRoof((x1 - x0) / 2 + 0.7, (z1 - z0) / 2 + 0.7, h, (x1 - x0) / 2 - inset, (z1 - z0) / 2 - inset, 0), (x0 + x1) / 2, y + 0.33, (z0 + z1) / 2);
      box("vc", CONCRETE, x0 + inset - 0.1, x1 - inset + 0.1, y + h, y + h + 0.3, z0 + inset - 0.1, z1 - inset + 0.1);
    };

    // the main block
    front(south(F), F - min.z, min.x, max.x, [-2.4, 2.4, 5.7, 9], 0, 4, [-7, -4.3, 10.3, 12.7]);
    for (const u of [-12.4, -9.7]) win(south(F), u, 3 * fh + 2.0, 1.7, 1.8); // (above the wing's roof)
    put("roof", tiledRoof(max.x + 0.75, (max.z - min.z) / 2 + 0.75, 0.5, max.x, (max.z - min.z) / 2, 0), 0, wtop - 0.1, cz); // a tiled skirt under the top floor
    eave(min.x, max.x, min.z, max.z, top);

    // the west wing: its front over the plaza, its brick end, and what stands under it between the lab, the canteen and the library
    front(east(WX), WX + 14.7, F, WS, [-6.2, -2.5, 1.2, 4.9, 8.6, 12.3], 1, 3, [-15, -12, -9, 14.2, 17]);
    for (const u of [-13, -10.4]) for (const f of [1, 2]) win(south(WS), u, f * fh + 2.0, 1.5, 1.8);
    { // the classroom's front: brick round its door and two windows
      const e = east(WX), d0 = CLASS.z + CLASS.door.at! - 0.8, d1 = d0 + 1.6;
      e("brick", BRICK[0], F, d0, 0, 3.42, 0, 0.04); e("brick", BRICK[0], d1, -8.3, 0, 3.42, 0, 0.04); e("brick", BRICK[0], d0, d1, 2.3, 3.42, 0, 0.04); box("vc", CONCRETE, -14.7, WX + 0.1, 3.42, fh, F, -8.3);
      for (const z of [d0, d1]) e("vc-metal", DARK, z - 0.05, z + 0.05, 0, 2.35, 0, 0.1); e("vc-metal", DARK, d0, d1, 2.27, 2.37, 0, 0.1);
      for (const u of [-15.2, -12.9]) win(e, u, 1.95, 1.6, 1.6, 0.04);
    }
    for (const [z0, z1] of [[0.3, 3.4], [11.4, 13.2]]) { box("brick", BRICK[0], -14.6, WX, 0, fh, z0, z1); box("vc", 0x54301f, WX, WX + 0.05, 0.05, 2.2, (z0 + z1) / 2 - 0.5, (z0 + z1) / 2 + 0.5); box("vc", CONCRETE, WX, WX + 0.12, 2.25, 2.4, (z0 + z1) / 2 - 0.65, (z0 + z1) / 2 + 0.65); }
    box("vc", CONCRETE, -14.7, WX, 3.4, fh, 0.3, WS); box("brick", BRICK[0], WX - 0.25, WX, 2.98, 3.42, 0.3, WS); box("brick", BRICK[0], -14.6, WX, 2.98, 3.42, WS - 0.2, WS); // the first floor and its beam
    box("vc", CONCRETE, WX - 0.36, WX, 0, 3, WS - 0.36, WS); solidPost(WX - 0.18, WS - 0.18, 0.25); // the corner column by the library
    eave(-14.7, WX, F, WS, wtop);
    for (const [x0, x1, z0, z1] of [[-3.95, -3.9, -8.1, 0.1], [WX, -3.9, 0.05, 0.1], [WX, -3.9, -8.1, -8.05]]) for (const y of [4.35, 4.8]) box("vc-metal", 0x8f969c, x0, x1, y, y + 0.05, z0, z1); // the lab's roof terrace: its rail
    for (let k = 0; k <= 5; k++) box("vc-metal", 0x8f969c, -3.95, -3.9, 3.7, 4.85, -8.1 + k * 1.63, -8.05 + k * 1.63);

    // on the roof: the stair tower at the corner, the water tanks
    box("brick", BRICK[0], -8.6, -4.8, top, top + 4.1, F - 5.4, F - 1.7); for (const x of [-7.5, -5.9]) win(south(F - 1.7), x, top + 2.9, 0.8, 1.2);
    put("roof", tiledRoof(2.5, 2.45, 1.2, 0.3, 0.3, 0), -6.7, top + 4.05, F - 3.55);
    for (const x of [3.4, 5.2]) { c("vc", new THREE.CylinderGeometry(0.7, 0.7, 1.4, 14), 0x1d1f24, x, top + 2.6, F - 4); box("vc", CONCRETE, x - 0.6, x + 0.6, top + 1.5, top + 1.9, F - 4.6, F - 3.4); }
    c("vc", rbox(6, 0.3, 2.6, 0.05), CONCRETE, 0, 3.25, F + 1.3); // the entrance canopy
    for (const dx of [-2.6, 2.6]) c("vc", new THREE.CylinderGeometry(0.16, 0.16, 3.1, 12), CONCRETE, dx, 1.55, F + 2.3);
    for (const u of [-1.35, 1.35]) { box("vc-metal", DARK, u - 0.06, u + 0.06, 0, 2.6, back - 0.02, back + 0.1); box("vc-metal", DARK, u - 0.03, u + 0.03, 0.05, 2.45, back + 0.1, back + 1.25); box("k-glass", 0x2a3b4c, u - 0.035, u + 0.035, 0.2, 2.35, back + 0.2, back + 1.15); } // the glass doors, open
    box("vc-metal", DARK, -1.4, 1.4, 2.48, 2.6, back - 0.02, back + 0.1);
    for (const [x0, x1, y] of [[-2.4, -1.35, 0], [1.35, 9, 0], [-1.35, 1.35, 2.5]]) box("vc", 0x786c5c, x0, x1, y, 3.45, back - 0.01, back + 0.01); // the hall's outside wall
    for (const x of [-2.4, 2.4, 5.7, 9]) solidPost(x, F - 0.18, 0.28); for (const x of [-2.6, 2.6]) solidPost(x, F + 2.3, 0.2);
    const sign = canvasTexture(1024, 128, (g) => {
      g.fillStyle = "#1f4e8c"; g.fillRect(0, 0, 1024, 128);
      g.fillStyle = "#ffffff"; g.textBaseline = "middle";
      g.font = "800 86px Arial, sans-serif"; g.fillText("NCIT", 24, 68);
      g.font = "500 34px Arial, sans-serif"; g.fillStyle = "#dfe8f5"; g.fillText("Nepal College of Information Technology", 270, 68);
    });
    c("vc", rbox(7.8, 1.12, 0.1, 0.02), 0x1f4e8c, 0, 4.35, F + 0.2); poster(scene, 0, 4.35, F + 0.26, 0, 7.6, 0.95, sign, 0.35);
  }

  // the classroom and the seminar hall (kit desks and chairs; the lectern is code-made: no kit has one)
  {
    room(CLASS); room(HALL, { floor: 0x7a5a40 });
    for (const [x, z, w, d] of [[-8.7, CLASS.z + 2.2, 0.5, 1.6], [0, -19.3, 2.6, 0.5], [LAB.x + LAB.w / 2 + 0.2, LAB.z, 0.5, 1.8]]) c("flat", BOX, 0x8f8a80, x, Y / 2, z, 0, 0, 0, w, Y + 0.002, d); // the thresholds
    for (const z of [-15.2, -12.9]) windowLight(CLASS.x + CLASS.w / 2, 1.85, z, -Math.PI / 2, 1.5, 1.4); for (const z of [-14.6, -11]) windowLight(CLASS.x - CLASS.w / 2, 1.85, z, Math.PI / 2, 1.7, 1.4);
    for (const x of CLASS_X) for (const z of CLASS_Z) { desk(x, z); chair(x - 0.36, z + 0.75); chair(x + 0.36, z + 0.75); }
    desk(-13.1, -15.9, Math.PI); plant(-9.3, -16.3, 1.1); plant(-14, -9);
    const chalk = canvasTexture(1024, 384, (g) => {
      g.fillStyle = "#23402f"; g.fillRect(0, 0, 1024, 384); g.strokeStyle = "#7a5230"; g.lineWidth = 16; g.strokeRect(8, 8, 1008, 368);
      g.fillStyle = "#eef0e6"; g.strokeStyle = "#eef0e6"; g.lineWidth = 4; g.font = "600 46px 'Segoe Print', 'Comic Sans MS', cursive"; g.fillText("Data Structures: Linked List", 44, 76);
      ["7", "12", "31"].forEach((v, i) => { const x = 60 + i * 250; g.strokeRect(x, 130, 150, 80); g.strokeRect(x + 100, 130, 50, 80); g.fillText(v, x + 24, 186); g.beginPath(); g.moveTo(x + 126, 170); g.lineTo(x + 240, 170); g.lineTo(x + 222, 158); g.moveTo(x + 240, 170); g.lineTo(x + 222, 182); g.stroke(); });
      g.fillText("NULL", 822, 186); g.font = "34px 'Segoe Print', 'Comic Sans MS', cursive"; g.fillText("insert at head: O(1)     search: O(n)", 60, 278); g.fillStyle = "#f3d77a"; g.fillText("Quiz on Sunday. Yes, really.", 60, 340);
    });
    poster(scene, CLASS.x + 0.3, 1.75, CLASS.z - CLASS.d / 2 + 0.015, 0, 3.9, 1.46, chalk, 0, true);
    const sign = (text: string, sub: string) => canvasTexture(256, 96, (g) => { g.fillStyle = "#1f4e8c"; g.fillRect(0, 0, 256, 96); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "700 30px Arial, sans-serif"; g.fillText(text, 128, 38); g.font = "500 20px Arial, sans-serif"; g.fillStyle = "#dfe8f5"; g.fillText(sub, 128, 70); });
    poster(scene, -8.54, 1.75, -9.1, Math.PI / 2, 0.9, 0.34, sign("Classroom", "Room 1 · Ground floor"), 0.15);
    // the hall: rows of chairs, the screen between two curtains, the lectern with its microphone
    for (const x of HALL_X.flat()) for (const z of HALL_Z) chair(x, z);
    const N = HALL.z - HALL.d / 2, slide = canvasTexture(768, 432, (g) => {
      const gr = g.createLinearGradient(0, 0, 768, 432); gr.addColorStop(0, "#12305a"); gr.addColorStop(1, "#1f4e8c"); g.fillStyle = gr; g.fillRect(0, 0, 768, 432);
      g.fillStyle = "#ffffff"; g.font = "800 64px Arial, sans-serif"; g.fillText("Project Defence", 56, 170); g.fillStyle = "#f3b63c"; g.fillRect(56, 200, 150, 8);
      g.fillStyle = "#dfe8f5"; g.font = "500 32px Arial, sans-serif"; g.fillText("Seminar Hall · 15 minutes each", 56, 262); g.fillText("Speak up. Slow down. Breathe.", 56, 312);
    });
    poster(scene, HALL.x, 1.9, N + 0.03, 0, 3.7, 2.08, slide, 0.45, true); c("vc-metal", BOX, 0x2b2f35, HALL.x, 3.02, N + 0.06, 0, 0, 0, 3.9, 0.1, 0.1);
    for (const s2 of [-1, 1]) for (let k = 0; k < 7; k++) c("vc", new THREE.CylinderGeometry(0.11, 0.13, 3.1, 8), k % 2 ? 0x6d1f26 : 0x7d2730, HALL.x + s2 * (2.15 + k * 0.17), 1.58, N + 0.14);
    const [px, pz] = PODIUM; c("vc", rbox(0.62, 1.08, 0.42, 0.03), 0x5e3a22, px, 0.56, pz); c("vc", rbox(0.7, 0.05, 0.5, 0.02), 0x6f4629, px, 1.12, pz, 0, -0.18); c("vc", BOX, 0x1f4e8c, px, 0.66, pz + 0.215, 0, 0, 0, 0.36, 0.36, 0.01);
    c("vc-metal", new THREE.CylinderGeometry(0.01, 0.01, 0.34, 6), 0x1b1b22, px + 0.12, 1.28, pz, 0, 0.3); c("vc", new THREE.SphereGeometry(0.035, 10, 8), 0x1b1b22, px + 0.12, 1.45, pz + 0.05);
    plant(-1.6, N + 0.5, 1.2); plant(8.2, N + 0.5, 1.2); plant(8.2, -20);
    poster(scene, 1.95, 1.8, HALL.z + HALL.d / 2 + 0.33, 0, 0.9, 0.34, sign("Seminar Hall", "Ground floor"), 0.15);
  }

  // the computer lab: a room with an open doorway on its east side, dressed outside like the college block
  {
    room(LAB);
    shell(LAB, { key: "brick", wall: BRICK[0], accent: CONCRETE });
    const x1 = LAB.x + LAB.w / 2, t = LAB.t!, ox = x1 + t + 0.03; // ox: the cladding's outer face
    for (const dz of [-1.0, 1.0]) c("vc-metal", BOX, 0x2b2f35, ox + 0.04, 1.25, LAB.z + dz, 0, 0, 0, 0.08, 2.5, 0.12); // door frame
    c("vc-metal", BOX, 0x2b2f35, ox + 0.04, 2.46, LAB.z, 0, 0, 0, 0.08, 0.12, 2.1);
    c("flat", BOX, 0x8f8a80, ox + 0.5, 0.06, LAB.z, 0, 0, 0, 1.0, 0.12, 2.4); // doorstep
    for (const x of [-12, -9, -6]) windowLight(x, 1.65, LAB.z + LAB.d / 2, Math.PI, 1.9, 1.2); // south wall windows
    for (const z of [-6.2, -1.8]) windowLight(LAB.x - LAB.w / 2, 1.65, z, Math.PI / 2, 1.6, 1.2); // west wall windows
    for (const [row, x] of DESK_X.flatMap((x) => [ROW_A, ROW_B].map((r) => [r, x] as const))) {
      desk(x, row); monitor(x, row, 0, !(row === ROW_A && x === HERO_X)); chair(x, row + 0.75);
    }
    plant(LAB.x - LAB.w / 2 + 0.4, LAB.z - LAB.d / 2 + 0.4);
    plant(x1 - 0.4, LAB.z - LAB.d / 2 + 0.4, 1.2);
    // the whiteboard, a poster, the lab sign beside the door
    const board = canvasTexture(512, 192, (g) => {
      g.fillStyle = "#f2f1ea"; g.fillRect(0, 0, 512, 192);
      g.strokeStyle = "#9aa0a8"; g.lineWidth = 6; g.strokeRect(3, 3, 506, 186);
      g.fillStyle = "#2a55a8"; g.font = "600 30px 'Comic Sans MS', 'Segoe Print', cursive"; g.fillText("Lab 2: Game Loop", 24, 48);
      g.fillStyle = "#333"; g.font = "24px 'Courier New', monospace";
      ["while (running) {", "  input(); update(); draw();", "}"].forEach((l, i) => g.fillText(l, 34, 92 + i * 30));
      g.fillStyle = "#c0392b"; g.font = "600 24px 'Segoe Print', cursive"; g.fillText("Due Friday!!", 340, 170);
    });
    poster(scene, LAB.x, 1.6, LAB.z - LAB.d / 2 + 0.015, 0, 3.4, 1.28, board, 0, true);
    const hello = canvasTexture(192, 256, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#1b0f2e"); gr.addColorStop(1, "#e8407e");
      g.fillStyle = gr; g.fillRect(0, 0, 192, 256);
      g.fillStyle = "#fff6e6"; g.font = "800 30px Arial, sans-serif"; g.textAlign = "center";
      g.fillText("HELLO,", 96, 110); g.fillText("WORLD", 96, 146);
      g.font = "16px 'Courier New', monospace"; g.fillText("printf(\"...\");", 96, 200);
    });
    poster(scene, LAB.x - LAB.w / 2 + 0.015, 1.7, LAB.z, Math.PI / 2, 0.9, 1.2, hello, 0, true);
    const labSign = canvasTexture(256, 96, (g) => {
      g.fillStyle = "#1f4e8c"; g.fillRect(0, 0, 256, 96);
      g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = "700 30px Arial, sans-serif"; g.fillText("Computer Lab", 128, 38);
      g.font = "500 20px Arial, sans-serif"; g.fillStyle = "#dfe8f5"; g.fillText("Room 2 · Ground floor", 128, 70);
    });
    poster(scene, ox + 0.01, 1.75, LAB.z + 1.65, Math.PI / 2, 0.9, 0.34, labSign, 0.15);
    // the one glowing screen: the square that jumps
    const game = canvasTexture(256, 148, (g) => {
      g.fillStyle = "#0e1a2e"; g.fillRect(0, 0, 256, 148);
      g.fillStyle = "#29d17a"; g.fillRect(0, 112, 256, 36);
      g.fillStyle = "#1f9e5c"; for (let x = 0; x < 256; x += 32) g.fillRect(x, 112, 16, 6);
      g.fillStyle = "#ffd447"; g.fillRect(92, 50, 30, 30);
      g.fillStyle = "rgba(255,212,71,.35)"; g.fillRect(92, 84, 30, 4); g.fillRect(92, 94, 30, 3);
      g.fillStyle = "#e8407e"; g.fillRect(190, 88, 18, 24);
      g.fillStyle = "#ffffff"; g.font = "700 14px 'Courier New', monospace"; g.fillText("SCORE 0001", 10, 20);
    });
    const hero = heroScreen(new THREE.MeshBasicMaterial({ map: game, color: new THREE.Color(1.5, 1.5, 1.5), toneMapped: false }), HERO_X, ROW_A); scene.add(hero);
    // one warm light under the ceiling panels (the roof shades the room from the sun); it follows you from room to room (lightRoom).
    // Only one: every surface of the campus pays for each light, on every pixel, even outdoors
    const lamp = new THREE.PointLight(0xffd2a0, 13, 13, 1.5); lamp.name = "room-light"; lamp.position.set(LAB.x, LAB.h - 0.5, LAB.z); scene.add(lamp);
  }

  // the compound wall and the gate
  {
    const wall = (x: number, z: number, sx: number, sz: number) => {
      c("brick", BOX, BRICK[0], x, 0.9, z, 0, 0, 0, sx, 1.8, sz);
      c("vc", BOX, 0xbdb5a6, x, 1.85, z, 0, 0, 0, sx + 0.1, 0.1, sz + 0.1);
    };
    wall(WALL_X, (-17 + GATE_Z - 1.4) / 2, 0.3, GATE_Z - 1.4 + 17); wall(WALL_X, (GATE_Z + 1.4 + WALL_S) / 2, 0.3, WALL_S - GATE_Z - 1.4);
    wall(0, WALL_S, WALL_X * 2, 0.3); wall(-WALL_X, (WALL_S - 17) / 2, 0.3, WALL_S + 17);
    for (const dz of [-1.6, 1.6]) { c("brick", BOX, BRICK[0], WALL_X, 1.6, GATE_Z + dz, 0, 0, 0, 0.7, 3.2, 0.7); c("vc", rbox(0.85, 0.2, 0.85, 0.04), 0xbdb5a6, WALL_X, 3.3, GATE_Z + dz); }
    c("vc", rbox(0.4, 0.5, 3.9, 0.05), 0x1f4e8c, WALL_X, 3.7, GATE_Z);
    const gateSign = canvasTexture(512, 64, (g) => {
      g.fillStyle = "#1f4e8c"; g.fillRect(0, 0, 512, 64);
      g.fillStyle = "#fff"; fitFont(g, "NCIT · Balkumari, Lalitpur", 512 - 32, 34); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("NCIT · Balkumari, Lalitpur", 256, 34);
    });
    poster(scene, WALL_X - 0.21, 3.7, GATE_Z, -Math.PI / 2, 3.7, 0.46, gateSign, 0.2);
    poster(scene, WALL_X + 0.21, 3.7, GATE_Z, Math.PI / 2, 3.7, 0.46, gateSign, 0.2); // and on the street side: it reads from both ways
    // five parked motorbikes (the friends' and yours)
    [0xa83a2e, 0x1b1b22, 0x2f5f9a, 0xe9e4da, 0x1b1b22].forEach((col, i) => put("bike", motorbikeGeometry(col), 9.8 + i * 0.9, Y, 9.1 + (i % 2) * 0.15, 0.08 * (i - 2)));
    solidBox(9.35, 8.05, 13.85, 10.3, 1.15); // the parked row: you can't walk through the bikes
  }

  // the lawn: broad-leaf trees (clear of the canteen, the library, the tent and the court) and a bench
  const crowns: [number, number, number][] = [];
  for (const [x, z, s] of [[-5.5, 10.5, 1.75], [6.5, 10.5, 1.65], [6.5, 13.6, 1.2], [6.6, -2.5, 1.35], [9.5, -11, 1.5], [-3.1, -12.5, 1.2], [12, -4, 1.25], [12.6, 37.5, 1.15], [4.4, 41.6, 1.0], [-13.2, 42, 0.9], [-1.0, 42.4, 0.85]]) { const h = broadleaf("vc", x, 0, z, s, rnd); solidPost(x, z, 0.22 * s); if (h) crowns.push([x, h, z]); } // trunks: solid
  for (const [x, z, ry] of [[-4.6, 8.3, -Math.PI / 2], [5.5, 3.0, Math.PI], [4.2, -7.4, -Math.PI / 2]] as const) { // benches (Kenney's; a plain one when the kit isn't in)
    const across = ry !== Math.PI, hx = across ? 0.35 : 0.95, hz = across ? 0.95 : 0.35;
    if (!benchProp("vc", x, z, ry, 0x6e4a2e)) c("vc", rbox(1.8, 0.08, 0.45, 0.02), 0x7a5232, x, 0.45, z, across ? Math.PI / 2 : 0);
    solidBox(x - hx, z - hz, x + hx, z + hz, 0.5);
  }

  const grounds = buildGrounds(scene, rnd); // the expo, the court, the canteen, the library, the notice board, the finds

  // Lalitpur beyond the wall (Ch.1's layered city), the valley rim, the far Himalayas
  {
    // Ch.1's city, pushed out to 120–200 m either side and flattened to just over half height in hazy tones, so it
    // reads as valley rooftops low on the horizon, never as buildings next door
    const FAR: Record<string, number> = { far1: 0x9c8074, far2: 0xab968e, far3: 0xb6abb4, gold: 0xc9a24a };
    const CITY_OUT = 95, CITY_Y = 0.55;
    farCity((key, geo, x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
      put("far", tint(geo, FAR[key]), Math.sign(x) * (CITY_OUT + Math.abs(x)), y * CITY_Y - 1, z * 1.1 - 20, ry, rx, rz, sx, sy * CITY_Y, sz),
    seeded(99));
    put("far", heightfield(0, -40, 640, 640, 64, 64, (x, z) => {
      const r = Math.hypot(x, z + 40);
      return r < 150 ? -2 : smooth(150, 270, r) * (22 + 34 * wave(x, z, 2)) + 6 * wave(z * 3, x * 3, 6) - 2;
    }, (y, steep, x, z) => new THREE.Color(0x4d6a50).lerp(new THREE.Color(0x71836a), wave(x * 2, z * 2, 1)).lerp(new THREE.Color(0x7f9cbd), 0.42 + (steep > 0.45 ? 0.15 : 0)).getHex()), 0, 0, 0);
  }

  // ---------- Simba Falls (off-map) ----------
  {
    const ribbon = (half: number, y: number) => {
      const n = 180, pos: number[] = [], idx: number[] = [];
      for (let i = 0; i <= n; i++) {
        const p = ROAD.getPointAt(i / n), t = ROAD.getTangentAt(i / n);
        pos.push(p.x + t.z * half, y, p.z - t.x * half, p.x - t.z * half, y, p.z + t.x * half);
        if (i < n) idx.push(2 * i, 2 * i + 2, 2 * i + 1, 2 * i + 1, 2 * i + 2, 2 * i + 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      g.setAttribute("uv", new THREE.Float32BufferAttribute(new Array((n + 1) * 4).fill(0), 2));
      g.computeVertexNormals();
      if (g.attributes.normal.getY(0) < 0) { idx.reverse(); g.setIndex(idx); g.computeVertexNormals(); } // face up
      return g;
    };
    c("flat@falls", ribbon(3.6, 0.015), 0x8a7458, 0, 0, 0);
    c("flat@falls", ribbon(2.4, 0.03), 0x4e4b47, 0, 0, 0);
    put("terrain@falls", heightfield(400, -10, 150, 250, 75, 125, fallsHeight, grassRock(4)), 0, 0, 0);
    for (let i = 0; i < 46; i++) { // trees on the slopes either side of the road
      const u = rnd() * 0.9, p = ROAD.getPointAt(u), t = ROAD.getTangentAt(u), off = (rnd() < 0.5 ? -1 : 1) * (6 + rnd() * 14);
      const x = p.x + t.z * off, z = p.z - t.x * off;
      broadleaf("vc@falls", x, fallsHeight(x, z) - 0.2, z, 0.9 + rnd() * 0.7, rnd);
    }
    for (let i = 0; i < 10; i++) { // boulders on the cut
      const u = rnd(), p = ROAD.getPointAt(u), t = ROAD.getTangentAt(u), off = (rnd() < 0.5 ? -1 : 1) * (4.6 + rnd() * 2), x = p.x + t.z * off, z = p.z - t.x * off;
      c("vc@falls", new THREE.DodecahedronGeometry(0.5 + rnd() * 0.9, 1), 0x77706a, x, Math.max(0, fallsHeight(x, z)) + 0.2, z, rnd() * 3, rnd() * 3, 0, 1, 0.7, 1);
    }
    // the clearing: a pool, rocks, the cliff and the falling water
    const [fx, , fz] = FALLS;
    put("pool@falls", new THREE.CircleGeometry(9, 40), fx, 0.04, POOL_Z, 0, -Math.PI / 2);
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2, r = 9 + rnd() * 1.2;
      if (Math.sin(a) > 0.55) continue; // leave the near side open, toward the road
      c("vc@falls", new THREE.DodecahedronGeometry(0.6 + rnd() * 1.1, 1), [0x6b6660, 0x7a736a, 0x5e5953][k % 3], fx + Math.cos(a) * r, 0.3, POOL_Z - Math.sin(a) * r, rnd() * 3, rnd() * 3, 0, 1, 0.7, 1);
    }
    c("vc@falls", rbox(56, 26, 10, 0.8), 0x5a544e, fx, 13, fz - 6);
    for (let k = 0; k < 14; k++) {
      const r = 3.5 + rnd() * 3.5, x = fx + (k % 2 ? 1 : -1) * (4 + r + rnd() * 18); // clear of the water
      c("vc@falls", new THREE.DodecahedronGeometry(r, 1), [0x5a544e, 0x635c55, 0x514c47][k % 3], x, 2 + rnd() * 24, fz - 1.2 + rnd() * 1.5, rnd() * 3, rnd() * 3, 0, 1, 1.2, 0.6);
    }
    for (let k = 0; k < 12; k++) { const x = fx + (rnd() - 0.5) * 54, z = fz - 8 - rnd() * 20; broadleaf("vc@falls", x, fallsHeight(x, z) - 0.2, z, 0.9 + rnd() * 0.5, rnd); }
    c("vc@falls", new THREE.CircleGeometry(3.4, 24), 0xf2f7fa, fx, 0.06, fz + 1.6, 0, -Math.PI / 2, 0, 1.3, 1, 1); // foam
    for (let k = 0; k < 8; k++) c("vc@falls", new THREE.IcosahedronGeometry(0.5 + rnd() * 0.5, 1), 0xf2f7fa, fx + (rnd() - 0.5) * 5, 0.2, fz + 1 + rnd() * 1.5);
  }

  (mats.lane as THREE.MeshStandardMaterial).color.setRGB(2.1, 1.38, 1.12); // (brighter than the stone pictures they are cut from)
  const merged = mergeBuckets(scene, { ...kitMats(), ...mats });
  // the merged meshes all sit at the origin, so three can't sort them near to far: buildings first, then the paving, the land last (what they hide is never shaded)
  for (const [k, order] of [["brick", -4], ["vc", -3], ["k-wall", -3], ["roof", -3], ["lane", -2], ["terrain", 2], ["ground", 2], ["far", 3]] as const) if (merged[k]) merged[k].renderOrder = order;
  brickFronts(merged.brick, true, [1.2, 0.8, 0.74], 0.9); // (machine-made brick: less orange than the old town's)
  if (crowns.length) { // full leafy heads on the kit's trees: five clumps each
    const heads = new THREE.InstancedMesh(leafCrown(26), leafMat(), crowns.length * 5), m4 = new THREE.Matrix4(), col = new THREE.Color();
    crowns.forEach(([x, h, z], i) => { for (let k = 0; k < 5; k++) { const a = k * 1.57 + i, o = k ? 0.34 * h : 0, r = h * (k ? 0.33 + 0.05 * Math.sin(i * 3 + k * 2) : 0.42); heads.setMatrixAt(i * 5 + k, m4.makeRotationY(a * 2).scale(new THREE.Vector3(r, r * 0.86, r)).setPosition(x + Math.cos(a) * o, h * (k ? 1.12 + 0.07 * Math.sin(k * 2.6 + i) : 1.38), z + Math.sin(a) * o)); heads.setColorAt(i * 5 + k, col.setHex(LEAF[(i + k) % 3])); } });
    heads.castShadow = true; heads.name = "crowns"; heads.computeBoundingSphere(); scene.add(heads);
  }
  const peaks = Array.from({ length: 14 }, (_, i): [number, number, number, number] => [-900 + i * 140 + 40 * Math.sin(i * 5.3), -555 + 70 * Math.sin(i * 3.1), 60 + 42 * Math.abs(Math.sin(i * 2.3)), 260 + 70 * Math.sin(i * 1.7)]);
  for (const [k, sy, air, stone] of [[0, 1.35, 0x8fabd6, 0x5f7499], [1, 2.2, 0xaec4e8, 0x8ea0c4]] as const) { const r = snowRange(peaks.map(([x, z, h, f]) => [x + k * 70, z, h, f]), 1000, -720, -430, air, stone); r.scale.y = sy; r.position.z = -k * 260; r.renderOrder = 4; (r.material as THREE.MeshStandardMaterial).color.setHex(0x8fa8d0); merged.far.add(r); } // two blue ridges (with the valley rim: hidden together off-map)
  const village = villageNow(); // the houses across the lane (the CC0 village kit's modern ones): the town goes on beyond the wall
  if (village) for (const m of buildVillage(scene, village, ([[-21, 5, 4, BRICK[0]], [-9.5, 4, 3, 0xe2c08a], [15.5, 4, 3, BRICK[1]], [25.5, 5, 4, 0xe6dcc8], [37, 4, 3, 0xbcd3dd]] as const).map(([z, w, floors, paint]) => ({ x: 21, y: 0, z, ry: -Math.PI / 2, w, d: 4, floors, paint, modern: true, blind: "back" as const })))) { m.castShadow = false; if (m.name === "village-stone") brickFronts(m); }
  dapple(scene, [[-1.2, 9], [1.6, 4.5], [-5, 6], [5.5, 6.5], [0.4, -1], [-1.4, -7], [4.6, -8], [7.5, -13], [-6, -11.5], [9.5, 0.5], [0.6, 15], [-1, 23]], SUN.az, SUN.elev);

  // the water: a plane with streaks scrolling down, and a little mist at the bottom
  const [fx, , fz] = FALLS;
  const streaks = canvasTexture(128, 256, (g) => {
    g.fillStyle = "rgba(225,240,250,0.85)"; g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${0.4 + rnd() * 0.6})`; g.fillRect(rnd() * 128, rnd() * 256, 1 + rnd() * 3, 20 + rnd() * 60); }
    for (let i = 0; i < 20; i++) { g.fillStyle = "rgba(150,190,210,0.5)"; g.fillRect(rnd() * 128, rnd() * 256, 1 + rnd() * 2, 30 + rnd() * 50); }
  });
  streaks.wrapS = streaks.wrapT = THREE.RepeatWrapping; streaks.repeat.set(1, 3);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(6, 24), new THREE.MeshStandardMaterial({ map: streaks, transparent: true, roughness: 0.15, emissive: 0xcfe8ff, emissiveIntensity: 0.3, depthWrite: false }));
  water.position.set(fx, 12.4, fz - 0.6); scene.add(water);
  const blob = canvasTexture(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  });
  const mist = [0, 0.33, 0.66].map((off) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: blob, transparent: true, depthWrite: false, opacity: 0 }));
    sp.position.set(fx, 1, fz + 1.5); scene.add(sp); return { sp, off };
  });

  // the campus's own statics (not the falls, the far valley or the ground the ride needs): hidden during off-map shots
  const keep = new Set<THREE.Object3D>([water, ...mist.map((m) => m.sp), ...Object.entries(merged).filter(([k]) => k.includes("@") || k === "far" || k === "ground").map(([, m]) => m)]);
  const statics = scene.children.filter((o) => !before.has(o) && !keep.has(o) && !(o as THREE.Light).isLight);
  return {
    statics,
    far: merged.far, ground: merged.ground, // hidden while the Pokhara set is on screen (it brings its own valley and peaks)
    setFound: grounds.setFound,
    update(t: number) {
      grounds.update(t);
      streaks.offset.y = t * 0.9;
      for (const { sp, off } of mist) {
        const ph = (t * 0.25 + off) % 1;
        sp.position.y = 0.8 + ph * 3; sp.position.x = fx + Math.sin((t + off * 9) * 0.7) * 1.2; sp.scale.setScalar(4 + ph * 5);
        (sp.material as THREE.SpriteMaterial).opacity = Math.sin(ph * Math.PI) * 0.45;
      }
    },
  };
}
