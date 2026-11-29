import * as THREE from "three";
import { put, rbox, tint, mergeBuckets } from "../engine/build";
import { room, desk, chair, canvasTexture, poster, fitFont, kitMats, type RoomSpec } from "../engine/kit";
import { light, makeLoop, type Loop } from "../engine/traffic";
import type { Vehicle } from "../engine/fleet";
import { localThumb, VLOGS } from "../story/vlogs";

// Ch.8 · Maryland: a compact US downtown of 3 × 3 blocks on a street grid (right-hand traffic, two lanes and a parking
// strip each way), traffic lights at the junctions, sidewalks with autumn trees and warm lamps, storefronts, a red-brick
// colonial campus (WUST), a park with the career fair, a far low backdrop; and, off the map, the WUST lecture room.

export const ROADS = [-60, -20, 20, 60]; // street centre lines, both ways
export const RH = 6, LANE = 2.5, PARK = 5.1, SIDE = 9; // road half width; lane and parking-strip centres; the sidewalk's outer edge
export const SLAB = 0.15; // the sidewalk (and every block) stands this high
export const EDGE = 66; // the outer ring road's outer kerb
export const BOUNDS = { minX: -68.5, maxX: 68.5, minZ: -68.5, maxZ: 68.5 };
export const CAR_BOUNDS = { minX: -64.5, maxX: 64.5, minZ: -64.5, maxZ: 64.5 };
export const JUNCTIONS: [number, number][] = ROADS.flatMap((x) => ROADS.map((z) => [x, z] as [number, number]));
export const LIT = JUNCTIONS.filter(([x, z]) => !(Math.abs(x) === 60 && Math.abs(z) === 60)); // the corners just turn
export const LIMIT_SIGNS: [number, number, number][] = [[-7.5, -26.5, 0], [26.5, 7.5, Math.PI / 2], [-26.5, -7.5, -Math.PI / 2], [7.5, 26.5, Math.PI], [-40, -62.5, 0], [40, 62.5, Math.PI]]; // x, z, facing

/** A block's slab (inside the streets): cell i (x), j (z), 0..2. */
export const block = (i: number, j: number) => ({ x0: ROADS[i] + RH, x1: ROADS[i + 1] - RH, z0: ROADS[j] + RH, z1: ROADS[j + 1] - RH });
const inner = (i: number, j: number) => { const b = block(i, j); return { x0: b.x0 + 3, x1: b.x1 - 3, z0: b.z0 + 3, z1: b.z1 - 3 }; };

/** Feet height: the sidewalks and blocks stand a kerb above the road. */
export function groundY(x: number, z: number): number {
  const m = Math.max(Math.abs(x), Math.abs(z));
  if (m >= EDGE) return SLAB;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const b = block(i, j); if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) return SLAB; }
  return 0;
}

// ---------- the places ----------
export const WUST = { x0: -10, x1: 10, z0: -48, z1: -35, h: 10 }; // the hall, facing the street to the south
export const WUST_DOOR: [number, number] = [0, -35];
export const COLUMNS = [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].map((x) => [x, -32.6] as [number, number]);
export const SPAWN: [number, number] = [0, -27.6]; // on the sidewalk outside WUST
export const PLAYER_CAR = { x: 7, z: -20 - PARK, yaw: Math.PI / 2 }; // parked at the kerb, nose west (the westbound side)
export const TENT = { x: 0, z: 0, w: 9, d: 6 };
export const BUS_STOP = { x: 15, z: -27.9 };

type Shop = { x0: number; x1: number; z0: number; z1: number; h: number; color: number; front: "n" | "s" | "e" | "w"; sign: string; signBg: string; signFg: string; awning: number };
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
  [-45, 28.4, 0], [45, 28.4, 0], [-45, 11.6, Math.PI], [45, -28.4, Math.PI],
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
];
export const AI_START: [number, number][] = [[0, 0.08], [0, 0.42], [0, 0.75], [1, 0.3], [2, 0.6], [3, 0.1], [4, 0.85], [5, 0.5], [6, 0.2]]; // [loop, fraction along]: 9 cars
/** The parked cars along the kerbs (x, z, yaw): away from the junctions and the player's own spot. */
export const PARKED: [number, number, number][] = [
  [-6, -20 - PARK, Math.PI / 2], [-40, -20 + PARK, -Math.PI / 2], [40, -20 - PARK, Math.PI / 2], [-33, 20 + PARK, -Math.PI / 2],
  [33, 20 - PARK, Math.PI / 2], [-20 - PARK, -40, 0], [20 + PARK, 40, Math.PI], [-60 + PARK, 0, Math.PI], [60 - PARK, -8, 0],
  [8, 60 - PARK, Math.PI / 2], [-20 + PARK, 33, Math.PI], [20 - PARK, -33, 0],
];
export const CAR_CAP = 30; // cars drawn at most (one instanced mesh)
export const carBox = (x: number, z: number, yaw: number) => { const al = Math.abs(Math.sin(yaw)) > 0.5, hx = al ? 2.2 : 0.95, hz = al ? 0.95 : 2.2; return new THREE.Box3(new THREE.Vector3(x - hx, 0, z - hz), new THREE.Vector3(x + hx, 1.5, z + hz)); }; // a parked car, roughly (it is axis-aligned at the kerb)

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
  return list;
})();

/** Static wall boxes for the body, the cars and the camera (the chapter adds the parked cars' boxes). */
export const COLLIDERS: THREE.Box3[] = [
  ...SHOPS.map((s) => B(s.x0, 0, s.z0, s.x1, s.h, s.z1)),
  B(WUST.x0, 0, WUST.z0, WUST.x1, WUST.h + 3, WUST.z1),
  ...COLUMNS.map(([x, z]) => B(x - 0.3, 0, z - 0.3, x + 0.3, 6.4, z + 0.3)),
  B(BUS_STOP.x - 2, 0, BUS_STOP.z - 0.9, BUS_STOP.x + 2, 2.6, BUS_STOP.z - 0.6), // the shelter's back wall
  ...CABINETS.map(([x, z]) => B(x - 0.45, 0, z - 0.45, x + 0.45, 2, z + 0.45)),
];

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
/** A plane w × h facing ry (+z when ry = 0), its UVs mapped to a rect of the atlas, into bucket key. */
function decal(key: string, x: number, y: number, z: number, ry: number, w: number, h: number, r: { u0: number; u1: number; v0: number; v1: number }) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, r.u0 + uv.getX(i) * (r.u1 - r.u0), r.v0 + uv.getY(i) * (r.v1 - r.v0));
  put(key, g, x, y, z, ry);
}

function autumnTree(x: number, z: number, s: number, rnd: () => number) {
  const h = (2.8 + rnd()) * s, y = SLAB;
  put("vc", tint(new THREE.CylinderGeometry(0.12 * s, 0.2 * s, h, 7), 0x4a3426), x, y + h / 2, z);
  const leaves = [0xd9822b, 0xc4501f, 0xe8b33a, 0xa83a22, 0xcf6a1c, 0x8f6a2a];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + rnd(), o = k ? (0.6 + rnd() * 0.5) * s : 0, r = (k ? 0.9 + rnd() * 0.5 : 1.3) * s;
    put("vc", tint(new THREE.IcosahedronGeometry(1, 1), leaves[Math.floor(rnd() * leaves.length)]), x + Math.sin(a) * o, y + h + (k ? 0.2 + rnd() * 0.7 : 0.7) * s, z + Math.cos(a) * o, rnd() * 6, 0, 0, r, r * 0.8, r);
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

export function buildTown(scene: THREE.Scene) {
  const mats: Record<string, THREE.Material> = {
    ...kitMats(),
    road: new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.95 }),
    ground: new THREE.MeshStandardMaterial({ color: 0x5f6d3c, roughness: 1 }),
    win: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.4, emissive: 0xffc27a, emissiveIntensity: 0 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xfff0d0, emissive: 0xffc070, emissiveIntensity: 0.4 }),
  };
  // ---- the lecture room, in its own group (shown only in the opening) ----
  const lecture = new THREE.Group(); lecture.visible = false; scene.add(lecture);
  room(CLASS, { wall: 0xe6dfd0, floor: 0x7a6a58 });
  for (const x of DESK_X) for (const z of DESK_Z) { desk(x, z); chair(x, z + 0.75, Math.PI); }
  put("k-in", tint(BOX, 0x8a6a48), CLASS.x - 3.5, 0.5, CLASS.z - 3.6, 0, 0, 0, 1.2, 1.0, 0.6); // the lectern
  put("k-in-metal", tint(BOX, 0x9aa0a8), BOARD[0], BOARD[1], BOARD[2] - 0.01, 0, 0, 0, 4.4, 1.7, 0.04); // the board's frame
  mergeBuckets(lecture, mats);
  poster(lecture, BOARD[0], BOARD[1], BOARD[2] + 0.02, 0, 4.2, 1.48, boardTex(), 0.05, true);

  // ---- the town ----
  const town = new THREE.Group(); scene.add(town);
  put("road", new THREE.PlaneGeometry(2 * EDGE, 2 * EDGE), 0, 0, 0, 0, -Math.PI / 2);
  put("ground", new THREE.PlaneGeometry(900, 900), 0, -0.03, 0, 0, -Math.PI / 2);
  // blocks (the sidewalk slab) and the outer sidewalk ring
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const b = block(i, j); put("vc", tint(BOX, 0xb9b4aa), (b.x0 + b.x1) / 2, SLAB / 2, (b.z0 + b.z1) / 2, 0, 0, 0, b.x1 - b.x0, SLAB, b.z1 - b.z0); }
  for (const s of [-1, 1]) {
    put("vc", tint(BOX, 0xb9b4aa), 0, SLAB / 2, s * (EDGE + 7), 0, 0, 0, 2 * EDGE + 28, SLAB, 14);
    put("vc", tint(BOX, 0xb9b4aa), s * (EDGE + 7), SLAB / 2, 0, 0, 0, 0, 14, SLAB, 2 * EDGE);
  }
  // the park and the campus lawn
  const park = inner(1, 1), campus = inner(1, 0);
  put("ground", new THREE.PlaneGeometry(park.x1 - park.x0, park.z1 - park.z0), 0, SLAB + 0.01, 0, 0, -Math.PI / 2);
  put("ground", new THREE.PlaneGeometry(campus.x1 - campus.x0, campus.z1 - campus.z0), 0, SLAB + 0.01, (campus.z0 + campus.z1) / 2, 0, -Math.PI / 2);
  put("vc", tint(BOX, 0xc9bfae), 0, SLAB + 0.02, (WUST.z1 + campus.z1) / 2, 0, 0, 0, 3, 0.04, campus.z1 - WUST.z1); // the path to the door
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
  // shops: the box, a storefront (glass, awning) on each street side, a sign over the front, window bands above
  const signs: Sign[] = [];
  const signAt: { k: number; x: number; y: number; z: number; ry: number; w: number; h: number }[] = [];
  const faceOf = (s: { x0: number; x1: number; z0: number; z1: number }, f: Shop["front"]) => ({ n: { x: (s.x0 + s.x1) / 2, z: s.z0, ry: Math.PI, len: s.x1 - s.x0 }, s: { x: (s.x0 + s.x1) / 2, z: s.z1, ry: 0, len: s.x1 - s.x0 }, e: { x: s.x1, z: (s.z0 + s.z1) / 2, ry: Math.PI / 2, len: s.z1 - s.z0 }, w: { x: s.x0, z: (s.z0 + s.z1) / 2, ry: -Math.PI / 2, len: s.z1 - s.z0 } })[f];
  const onFace = (f: ReturnType<typeof faceOf>, off: number): [number, number] => [f.x + Math.sin(f.ry) * off, f.z + Math.cos(f.ry) * off];
  for (const s of SHOPS) {
    const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2;
    put("vc", tint(BOX, s.color), cx, s.h / 2, cz, 0, 0, 0, s.x1 - s.x0, s.h, s.z1 - s.z0);
    put("vc", tint(BOX, 0x4a4540), cx, s.h + 0.25, cz, 0, 0, 0, s.x1 - s.x0 + 0.3, 0.5, s.z1 - s.z0 + 0.3); // the cornice
    const onStreet = (c: number) => ROADS.some((R) => Math.abs(Math.abs(c - R) - SIDE) < 0.1); // a face 3 m back from a kerb
    const sides = (["n", "s", "e", "w"] as const).filter((f) => onStreet({ n: s.z0, s: s.z1, e: s.x1, w: s.x0 }[f]));
    for (const side of sides) {
      const f = faceOf(s, side), len = f.len - 1;
      const [gx, gz] = onFace(f, 0.04); put("k-glass", tint(new THREE.PlaneGeometry(len, 2.4), 0x2c3a44), gx, SLAB + 1.6, gz, f.ry);
      const [ax, az] = onFace(f, 0.6); put("vc", tint(BOX, s.awning), ax, SLAB + 3.1, az, f.ry, 0, 0, len, 0.08, 1.2);
      for (let y = 4.6; y < s.h - 0.8; y += 3.2) { const [wx, wz] = onFace(f, 0.03); put("win", tint(new THREE.PlaneGeometry(len - 0.6, 1.4), 0x3d4c5a), wx, y, wz, f.ry); }
    }
    const f = faceOf(s, s.front), w = Math.min(f.len - 1.5, 10.5), [sx, sz] = onFace(f, 0.06);
    signAt.push({ k: signs.length, x: sx, y: SLAB + 3.75, z: sz, ry: f.ry, w, h: 0.9 }); signs.push({ text: s.sign, bg: s.signBg, fg: s.signFg, aspect: w / 0.9 });
  }
  // WUST: red brick, white columns and pediment, a white frieze with the name
  const wx = (WUST.x0 + WUST.x1) / 2, wz = (WUST.z0 + WUST.z1) / 2, ww = WUST.x1 - WUST.x0, wd = WUST.z1 - WUST.z0;
  put("vc", tint(BOX, 0x9a3b2b), wx, WUST.h / 2, wz, 0, 0, 0, ww, WUST.h, wd);
  put("vc", tint(BOX, 0xf2efe6), wx, 0.5, wz, 0, 0, 0, ww + 0.4, 1.0, wd + 0.4); // the white base
  put("vc", tint(BOX, 0xf2efe6), wx, WUST.h + 0.3, wz, 0, 0, 0, ww + 0.5, 0.6, wd + 0.5); // the cornice
  for (let fl = 0; fl < 3; fl++) for (let k = 0; k < 7; k++) { // tall white-framed windows
    const x = WUST.x0 + 1.4 + k * ((ww - 2.8) / 6);
    if (fl === 0 && Math.abs(x) < 2.5) continue; // the door
    put("vc", tint(BOX, 0xf2efe6), x, 2.2 + fl * 3, WUST.z1 + 0.02, 0, 0, 0, 1.3, 2.1, 0.08);
    put("win", tint(new THREE.PlaneGeometry(1.0, 1.8), 0x2b3540), x, 2.2 + fl * 3, WUST.z1 + 0.07);
  }
  put("vc", tint(BOX, 0x3a2418), WUST_DOOR[0], 1.5, WUST.z1 + 0.03, 0, 0, 0, 2.2, 2.8, 0.1); // the door
  put("vc", tint(BOX, 0xf2efe6), 0, 0.3, -33.4, 0, 0, 0, 18, 0.3, 3.4); // the portico's steps and floor
  for (const [x, z] of COLUMNS) put("vc", tint(new THREE.CylinderGeometry(0.32, 0.38, 6.2, 14), 0xf6f3ea), x, 0.45 + 3.1, z);
  put("vc", tint(BOX, 0xf2efe6), 0, 6.95, -33.2, 0, 0, 0, 18, 0.9, 3.2); // the entablature
  const ped = new THREE.Shape([new THREE.Vector2(-9.2, 0), new THREE.Vector2(9.2, 0), new THREE.Vector2(0, 2.6)]);
  put("vc", tint(new THREE.ExtrudeGeometry(ped, { depth: 3.0, bevelEnabled: false }), 0xf2efe6), 0, 7.4, -34.7);
  put("vc", tint(BOX, 0x5a2a22), wx, WUST.h + 1.4, wz, 0, 0, 0, ww * 0.95, 1.6, wd * 0.8); // the roof
  put("vc", tint(BOX, 0xf2efe6), 0, WUST.h + 3.0, wz, 0, 0, 0, 2.2, 1.6, 2.2); put("vc", tint(new THREE.ConeGeometry(1.4, 2.2, 8), 0x2f5b4a), 0, WUST.h + 4.9, wz); // the cupola
  signAt.push({ k: signs.length, x: 0, y: 6.95, z: -31.58, ry: 0, w: 14.4, h: 0.9 }); signs.push({ text: "WUST · Washington University of Science and Technology", bg: "#f2efe6", fg: "#6e2418", aspect: 16 });
  // the career fair: a white canopy on poles, tables, a banner
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put("vc-metal", tint(new THREE.CylinderGeometry(0.06, 0.06, 2.8, 8), 0xdddddd), TENT.x + sx * TENT.w / 2, SLAB + 1.4, TENT.z + sz * TENT.d / 2);
  put("vc", tint(new THREE.ConeGeometry(TENT.w * 0.74, 1.6, 4, 1), 0xf7f7f7), TENT.x, SLAB + 3.6, TENT.z, Math.PI / 4, 0, 0, 1, 1, TENT.d / TENT.w);
  for (const x of [-2.6, 0, 2.6]) put("vc", tint(BOX, 0x2a4a7a), TENT.x + x, SLAB + 0.4, TENT.z + 1.2, 0, 0, 0, 2.2, 0.8, 0.8);
  signAt.push({ k: signs.length, x: TENT.x, y: SLAB + 2.55, z: TENT.z + TENT.d / 2 + 0.02, ry: 0, w: 6, h: 0.6 }); signs.push({ text: "Career Fair Today · Tech & Games", bg: "#c0262d", fg: "#ffffff", aspect: 10 });
  // the café's outdoor table with an open laptop
  const [cfx, cfz] = APPLY.cafe;
  put("vc-metal", tint(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 8), 0x2b2f35), cfx + 0.6, SLAB + 0.37, cfz); put("vc", tint(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 16), 0x2b2f35), cfx + 0.6, SLAB + 0.76, cfz);
  put("vc", tint(BOX, 0xc0c4c8), cfx + 0.6, SLAB + 0.79, cfz, 0, 0, 0, 0.34, 0.02, 0.24); put("k-glow", tint(BOX, 0x9fc4ff), cfx + 0.6, SLAB + 0.9, cfz - 0.11, 0, -0.25, 0, 0.34, 0.22, 0.01);
  // sidewalk trees and street lamps
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const nearSpot = (x: number, z: number) => [...Object.values(APPLY), [BUS_STOP.x, BUS_STOP.z], ...CABINETS.map(([cx, cz]) => [cx, cz])].some(([ax, az]) => Math.hypot(ax - x, az - z) < 3.5) || Math.hypot(x - SPAWN[0], z - SPAWN[1]) < 4 || PARKED.some(([px, pz]) => Math.hypot(px - x, pz - z) < 1);
  const lampAt: [number, number, number][] = [];
  for (const R of ROADS) for (const side of [-1, 1]) for (let s = -62; s <= 62; s += 6) {
    const dj = Math.min(...ROADS.map((r) => Math.abs(r - s)));
    if (dj < 11 || Math.abs(R + side * 7.6) > 64) continue;
    const k = Math.round((s + 62) / 6) % 4;
    for (const [x, z] of [[R + side * 7.6, s], [s, R + side * 7.6]] as [number, number][]) {
      if (nearSpot(x, z) || (Math.abs(x) < 11 && z < -30 && z > -34)) continue;
      if (k === 0) autumnTree(x, z, 0.9 + rnd() * 0.3, rnd);
      else if (k === 2) lampAt.push([x, z, x === R + side * 7.6 ? (side > 0 ? -Math.PI / 2 : Math.PI / 2) : side > 0 ? Math.PI : 0]);
    }
  }
  for (let k = 0; k < 40 && seed; k++) { const x = -9.5 + rnd() * 19, z = -9.5 + rnd() * 19; if (Math.abs(x) < 7 && Math.abs(z) < 6) continue; autumnTree(x, z, 1 + rnd() * 0.4, rnd); } // the park, around the fair
  for (const [x, z] of [[-9, -40], [9, -40], [-9, -44], [9, -44]]) autumnTree(x * 1.05, z + 9.5, 1.2, rnd); // the campus lawn
  for (const [x, z] of lampAt) {
    put("vc-metal", tint(new THREE.CylinderGeometry(0.06, 0.09, 4.4, 8), 0x1f2328), x, SLAB + 2.2, z);
    put("lamp", tint(new THREE.SphereGeometry(0.26, 12, 8), 0xffffff), x, SLAB + 4.5, z);
  }
  // traffic lights: a pole at the far right corner for each way in, the head facing the traffic coming (bulbs: instanced)
  const heads: { x: number; z: number; axis: "x" | "z"; dx: number; dz: number }[] = [];
  for (const [jx, jz] of LIT) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const ax = jx - dx * 8, az = jz - dz * 8; // the way in comes from there
    if (Math.abs(ax) > 64 || Math.abs(az) > 64) continue;
    const px = jx + dx * 7.3 - dz * 7.3, pz = jz + dz * 7.3 + dx * 7.3; // ahead and to the right of that traffic
    put("vc-metal", tint(new THREE.CylinderGeometry(0.08, 0.1, 4.6, 8), 0x22262b), px, SLAB + 2.3, pz);
    put("vc", tint(BOX, 0x1a1c1f), px - dx * 0.22, SLAB + 4.0, pz - dz * 0.22, Math.atan2(dx, dz), 0, 0, 0.42, 1.3, 0.32);
    heads.push({ x: px - dx * 0.4, z: pz - dz * 0.4, axis: dx ? "x" : "z", dx, dz });
  }
  for (const [x, z, ry] of LIMIT_SIGNS) put("vc-metal", tint(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), 0x8e949c), x, SLAB + 1.2, z, ry);
  // the bus stop (its ad shows the NYC vlog)
  put("vc-metal", tint(BOX, 0x2b2f35), BUS_STOP.x, SLAB + 2.55, BUS_STOP.z, 0, 0, 0, 4.2, 0.1, 1.6);
  put("k-glass", tint(BOX, 0x9fb4c0), BUS_STOP.x, SLAB + 1.3, BUS_STOP.z - 0.75, 0, 0, 0, 4, 2.4, 0.05);
  put("vc", tint(BOX, 0x6b4a2a), BUS_STOP.x, SLAB + 0.45, BUS_STOP.z - 0.45, 0, 0, 0, 3, 0.08, 0.45);
  // the outer row of low buildings past the ring, and the far, low backdrop: hills and a hazy skyline
  for (const s of [-1, 1]) for (let a = -70; a < 70; a += 14) {
    const h = 4 + ((a * 7 + s * 13 + 140) % 9), c = [0xa98a6a, 0x9b9b94, 0xb8a58a, 0x8a6f5a][Math.abs(a / 14 + s) % 4];
    put("vc", tint(BOX, c), a + 7, h / 2, s * 76, 0, 0, 0, 12.5, h, 10); put("vc", tint(BOX, c), s * 76, h / 2, a + 7, 0, 0, 0, 10, h, 12.5);
  }
  for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2, r = 230 + (k % 3) * 40; put("far", tint(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0x6c7a5a), Math.cos(a) * r, -2, Math.sin(a) * r, 0, 0, 0, 70 + (k % 4) * 20, 18 + (k % 5) * 5, 50); }
  for (let k = 0; k < 14; k++) { const x = -120 + k * 18, h = 20 + ((k * 37) % 30); put("far", tint(BOX, 0x8a93a0), x, h / 2, -200 - (k % 3) * 12, 0, 0, 0, 12, h, 12); } // a hazy city to the north
  // the signs, as one atlas
  signs.push({ text: "SPEED LIMIT 25", bg: "#ffffff", fg: "#111111", aspect: 52 / 64 });
  const atlas = signAtlas(signs), speedRow = signs.length - 1;
  for (const s of signAt) decal("signs", s.x, s.y, s.z, s.ry, s.w, s.h, atlas.uv(s.k));
  for (const [x, z, ry] of LIMIT_SIGNS) decal("signs", x + Math.sin(ry) * 0.05, SLAB + 2.25, z + Math.cos(ry) * 0.05, ry, 0.62, 0.76, atlas.uv(speedRow));
  mats.signs = new THREE.MeshStandardMaterial({ map: atlas.tex, roughness: 0.6, emissive: 0xffffff, emissiveMap: atlas.tex, emissiveIntensity: 0.12 });
  const merged = mergeBuckets(town, mats);

  // the bus-stop ad: the vlog's thumbnail
  const ad = new THREE.TextureLoader().load(localThumb(VLOGS.nycCelebrities.id)); ad.colorSpace = THREE.SRGBColorSpace;
  poster(town, BUS_STOP.x + 2.06, SLAB + 1.35, BUS_STOP.z - 0.3, Math.PI / 2, 1.1, 1.9, ad, 0.35);

  // every car (parked, traffic, yours): one instanced mesh, each its own paint
  const cars = new THREE.InstancedMesh(carGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.35 }), CAR_CAP);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  for (let i = 0; i < CAR_CAP; i++) cars.setColorAt(i, col.setHex(0xffffff)); // the colour attribute exists from the first frame
  cars.count = 0; cars.castShadow = true; cars.receiveShadow = true; cars.frustumCulled = false; town.add(cars);
  // traffic-light bulbs: three per head, one instanced mesh, lit by colour each frame
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), heads.length * 3);
  heads.forEach((h, k) => [4.4, 4.0, 3.6].forEach((y, i) => bulbs.setMatrixAt(k * 3 + i, m4.compose(v.set(h.x, SLAB + y, h.z), q.identity(), one))));
  town.add(bulbs);
  // arcade cabinets: bodies (tinted per game) and glowing screens, two instanced meshes
  const cabGeo = mergeGeoms([tint(rbox(0.8, 1.75, 0.75, 0.05), 0xffffff).translate(0, 0.875, 0), tint(BOX.clone().scale(0.84, 0.3, 0.8), 0xffffff).translate(0, 1.9, -0.02), tint(BOX.clone().scale(0.7, 0.06, 0.3), 0x202020).translate(0, 1.05, -0.45)]);
  const cabs = new THREE.InstancedMesh(cabGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), CABINETS.length);
  const screens = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.62, 0.5), new THREE.MeshBasicMaterial({ toneMapped: false }), CABINETS.length);
  CABINETS.forEach(([x, z, ry], k) => {
    q.setFromAxisAngle(up, ry);
    cabs.setMatrixAt(k, m4.compose(v.set(x, SLAB, z), q, one));
    screens.setMatrixAt(k, m4.compose(v.set(x - Math.sin(ry) * 0.385, SLAB + 1.38, z - Math.cos(ry) * 0.385), new THREE.Quaternion().setFromAxisAngle(up, ry + Math.PI).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.2)), one));
  });
  cabs.castShadow = true; town.add(cabs, screens);

  let lastLights = "";
  return {
    lecture, town, cars, bulbs, cabs, screens, merged, heads,
    /** Draws the fleet: each car where it is, on the kerb's height. */
    drawCars(list: Vehicle[]) {
      cars.count = Math.min(CAR_CAP, list.length);
      for (let i = 0; i < cars.count; i++) { const b = list[i].body; cars.setMatrixAt(i, m4.compose(v.set(b.x, groundY(b.x, b.z) * 0.6, b.z), q.setFromAxisAngle(up, b.yaw), one)); cars.setColorAt(i, col.setHex(list[i].paint)); }
      cars.instanceMatrix.needsUpdate = true; if (cars.instanceColor) cars.instanceColor.needsUpdate = true;
    },
    /** The cabinets' colours (and their screens' glow, dimmer once found). */
    tintCabinets(colors: number[], found: boolean[]) {
      colors.forEach((c, k) => { cabs.setColorAt(k, new THREE.Color(c)); screens.setColorAt(k, new THREE.Color(c).lerp(new THREE.Color(0xffffff), found[k] ? 0.1 : 0.45).multiplyScalar(found[k] ? 0.6 : 1.6)); });
      if (cabs.instanceColor) cabs.instanceColor.needsUpdate = true; if (screens.instanceColor) screens.instanceColor.needsUpdate = true;
    },
    /** The lights at time t: only re-tinted when a phase changes. */
    updateLights(t: number) {
      const lx = light("x", t), lz = light("z", t), key = lx + lz;
      if (key === lastLights) return; lastLights = key;
      const on = { red: new THREE.Color(3, 0.15, 0.1), yellow: new THREE.Color(2.6, 1.6, 0.1), green: new THREE.Color(0.2, 2.6, 0.9) }, off = new THREE.Color(0.08, 0.08, 0.08);
      heads.forEach((h, k) => (["red", "yellow", "green"] as const).forEach((c, i) => bulbs.setColorAt(k * 3 + i, (h.axis === "x" ? lx : lz) === c ? on[c] : off)));
      if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
    },
    setLamps(level: number) {
      (mats.win as THREE.MeshStandardMaterial).emissiveIntensity = level * 0.7;
      (mats.lamp as THREE.MeshStandardMaterial).emissiveIntensity = 0.4 + level * 2.6;
      (mats.signs as THREE.MeshStandardMaterial).emissiveIntensity = 0.12 + level * 0.6;
    },
  };
}
export type Town = ReturnType<typeof buildTown>;
