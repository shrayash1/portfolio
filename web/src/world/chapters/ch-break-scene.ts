import * as THREE from "three";
import { brickFronts, detailed, leafCrown, leafMat, stream, timber } from "../engine/surface";
import { put, rbox, mergeBuckets, tint, seeded } from "../engine/build";
import { room, desk, chair, plant, poster, canvasTexture, kitMats, fitFont, type RoomSpec } from "../engine/kit";
import { mountainRange, wave } from "../engine/nature";
import { natureNow, hillsNow, placeNature, placeNatureNear, type Plant } from "../engine/kit-nature";
import { furnish, interiorNow } from "../engine/kit-interior";
import { villageNow, buildVillage, houseBox, roofLines, PAINTS, type House } from "../engine/kit-village";

// The break: a small home study (the IELTS, at night), far off at x -400, and the trail to Api Base Camp, Darchula.
// The valley runs north (-z): a teahouse and a mani wall at the start, stone steps switchbacking up through red
// rhododendron forest, a suspension bridge with prayer flags over a milky glacial river in its gorge, scree switchbacks
// above the treeline, a last ridge to base camp, and the Api massif as a broad glaciated wall at the head of the valley.
// Everything here up to buildBreak() is pure: the terrain, the trail and the walking rules are plain functions.

const smooth = (a: number, b: number, x: number) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- the room ----------
export const Y_ROOM = 0.025;
export const ROOM: RoomSpec = { x: -400, z: 0, w: 4.4, d: 3.8, h: 2.7, t: 0.3, door: { side: "s", width: 0.9, height: 2.1 } }; // inner x -402.2..-397.8, z -1.9..1.9
const RX0 = ROOM.x - ROOM.w / 2, RX1 = ROOM.x + ROOM.w / 2, RZ0 = ROOM.z - ROOM.d / 2, RZ1 = ROOM.z + ROOM.d / 2;
export const ROOM_ZONE = -300; // x below this is the room; above, the trail
export const DESK: [number, number] = [ROOM.x, RZ0 + 0.45];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const solid = (ax: number, az: number, bx: number, bz: number, h: number, y0 = 0) => new THREE.Box3(V(ax, y0, az), V(bx, y0 + h, bz));
/** The things on the desk the opening cutscene looks at, in turn (their centres): getting ready for the USA. */
export const STUDY_PROPS: Record<"books" | "sheet" | "passport" | "folder" | "map", [number, number, number]> = {
  books: [DESK[0] - 0.55, 0.84, DESK[1] + 0.15],
  sheet: [DESK[0] - 0.2, 0.772, DESK[1] + 0.2],
  passport: [DESK[0] + 0.12, 0.78, DESK[1] + 0.22],
  folder: [DESK[0] + 0.48, 0.778, DESK[1] + 0.15],
  map: [ROOM.x - 1.25, 1.72, ROOM.z - ROOM.d / 2 + 0.02],
};
export const ROOM_DOOR = solid(ROOM.x - 0.45, RZ1, ROOM.x + 0.45, RZ1 + (ROOM.t ?? 0.3), 2.1);
export const ROOM_FURNITURE = [
  solid(DESK[0] - 0.75, RZ0, DESK[0] + 0.75, DESK[1] + 1.01, 1.3), // the desk and its chair
  solid(RX0, -0.7, RX0 + 1.0, RZ1, 0.6), // the bed (and its nightstand)
  solid(RX1 - 0.35, -1.2, RX1, 0.6, 1.8), // the bookshelf
];

// ---------- the land ----------
// the valley floor's height along z: the teahouse flat, the forest climb, the gorge banks, the scree climb, the camp plateau, the moraine
const FLOOR: [number, number][] = [[80, 0], [-10, 0], [-98, 18], [-126, 19], [-200, 42], [-214, 45.2], [-244, 46.5], [-420, 58], [-640, 88]];
function floorY(z: number) {
  if (z >= FLOOR[0][0]) return FLOOR[0][1];
  for (let i = 0; i < FLOOR.length - 1; i++) {
    const [z0, h0] = FLOOR[i], [z1, h1] = FLOOR[i + 1];
    if (z <= z0 && z >= z1) { const t = (z0 - z) / (z0 - z1), s = t * t * (3 - 2 * t) * 0.35 + t * 0.65; return h0 + (h1 - h0) * s; }
  }
  return FLOOR[FLOOR.length - 1][1];
}
export const RIVER_Z = -112;
export const riverBed = (x: number) => 3.4 + 0.012 * x;
/** The river's middle: straight under the bridge, then both ways round a bend, so the gorge closes behind rock (not a slot of sky). */
export const riverZ = (x: number) => RIVER_Z - 30 * smooth(12, 62, Math.abs(x)) + 1.6 * Math.sin(x * 0.13) * smooth(8, 20, Math.abs(x));
// Api and its neighbours: x, z, height above the valley floor, foot radius (from camp the summits stand ~14–21° up, with sky over them)
const PEAKS: [number, number, number, number][] = [[-75, -800, 150, 270], [105, -745, 84, 180], [-265, -715, 92, 190], [285, -775, 138, 250], [-480, -740, 140, 260], [510, -720, 125, 250], [15, -640, 26, 120]];
const vhash = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return (vhash(i, j) * (1 - u) + vhash(i + 1, j) * u) * (1 - v) + (vhash(i, j + 1) * (1 - u) + vhash(i + 1, j + 1) * u) * v; };
/** Sharp ridges and gullies (ridged noise), about 0..1. */
export const crag = (x: number, z: number, oct = 5) => { let a = 0.55, s = 0, w = 1; for (let o = 0; o < oct; o++) { const n = (1 - Math.abs(2 * vnoise(x, z) - 1)) ** 2 * w; s += a * n; w = Math.min(1, n * 1.8); [x, z] = [x * 1.72 + z * 1.1 + 3.7, z * 1.72 - x * 1.1 + 9.2]; a *= 0.48; } return s; };
/** The raw land: valley floor, walls rising to snowy ridges, the river gorge cut across, and the Api massif at the head. */
export function land(x: number, z: number) {
  const cx = 3 * Math.sin(z * 0.02), d = Math.abs(x - cx);
  let h = floorY(z)
    + smooth(13, 78, d) * (36 + 30 * wave(x, z, 3))
    + smooth(70, 280, d) * (150 + 90 * wave(x * 0.6, z * 0.6, 5)) * (1 - 0.8 * smooth(-262, -430, z)) // the valley opens beyond camp
    + smooth(22, 68, z) * (44 + 26 * wave(x, z, 3)) // a wooded hill closes the valley behind the hamlet
    + 1.3 * (wave(x * 4, z * 4, 9) - 0.5);
  if (z < -262) { // the massif: separate summits, their ridges and gullies cut into the walls either side too
    const k = smooth(-262, -420, z), r = crag(x / 150 + 4.2, z / 150 + 1.7); let up = 0;
    for (const [px, pz, ph, pr] of PEAKS) up = Math.max(up, ph * Math.pow(Math.max(0, 1 - Math.hypot(x - px, (z - pz) * 0.9) / pr), 1.12));
    h += k * (up * (0.72 + 0.62 * r) + (r - 0.3) * 34 * smooth(60, 150, d + up));
  }
  // the gorge: cut along the river (x), below everything else; steep sides, wide enough to hang the bridge over
  const dz = Math.abs(z - riverZ(x)) / (1 + (1.1 * vnoise(x * 0.13 + 3, z > riverZ(x) ? 1.5 : 7.5) - 0.35) * smooth(7, 16, Math.abs(x))); // (each bank in and out on its own)
  return Math.min(h, riverBed(x) + THREE.MathUtils.lerp(16.4 * Math.pow(Math.max(0, dz - 1.2) / 9.8, 1.35), 0.95 * Math.pow(dz, 1.5), smooth(10, 11, dz)));
}

// ---------- the trail ----------
// the route (x, z), hairpin to hairpin; the bridge is the straight from z -99 to -125
const ROUTE: [number, number][] = [
  [0, 10], [0, 2], [-1, -8], [-6, -18], [7, -29], [-7, -41], [7, -53], [-7, -65], [6, -77], [-3, -88], [0, -95], [0, -99],
  [0, -112], [0, -125], [0, -129], [7, -139], [-7, -151], [8, -163], [-7, -175], [5, -187], [-1, -197], [0, -206], [0, -214],
];
export const BRIDGE = { z0: -99, z1: -125 };
export const CAMP = { x: 0, z: -222, r: 11 };
export const TEAHOUSE = { x: -2, z: 4, r: 8 };
export const TRAIL_START: [number, number] = [0, 8];
const HW = 1.0, HW_BRIDGE = 0.55; // how far from the centre line you can walk
const CAMP_Y = land(0, -222);
/** The camp plateau and the teahouse yard are levelled. */
const levelled = (x: number, z: number, h: number) => {
  h += (CAMP_Y - h) * (1 - smooth(11, 16, Math.hypot(x, z + 222)));
  return h + (0 - h) * (1 - smooth(8, 13, Math.hypot(x + 2, z - 4)));
};
const deckAt = (z: number) => { const a = land(0, BRIDGE.z0), b = land(0, BRIDGE.z1), t = (BRIDGE.z0 - z) / (BRIDGE.z0 - BRIDGE.z1); return a + (b - a) * t - 0.55 * Math.sin(Math.PI * t) + 0.12; };
export type TrailPt = { x: number; z: number; y: number; bridge: boolean; dx: number; dz: number };
/** The trail centre line, sampled every ~0.3 m: position, height (the land, or the bridge deck), direction. */
export const TRAIL: TrailPt[] = (() => {
  const curve = new THREE.CatmullRomCurve3(ROUTE.map(([x, z]) => V(x, 0, z)), false, "centripetal");
  const n = Math.round(curve.getLength() / 0.3), pts = curve.getSpacedPoints(n);
  const raw = pts.map((p) => ({ x: p.x, z: p.z, bridge: p.z < BRIDGE.z0 - 0.3 && p.z > BRIDGE.z1 + 0.3 }));
  const ys = raw.map((p) => (p.bridge ? deckAt(p.z) : levelled(p.x, p.z, land(p.x, p.z))));
  const sm = ys.map((y, i) => raw[i].bridge ? y : ys.slice(Math.max(0, i - 4), i + 5).reduce((a, b) => a + b, 0) / (Math.min(ys.length, i + 5) - Math.max(0, i - 4))); // smooth out bumps
  return raw.map((p, i) => {
    const q = raw[Math.min(raw.length - 1, i + 1)], r = raw[Math.max(0, i - 1)], dx = q.x - r.x, dz = q.z - r.z, l = Math.hypot(dx, dz) || 1;
    return { ...p, y: sm[i], dx: dx / l, dz: dz / l };
  });
})();
// a coarse grid over the samples, so "the nearest trail point" is cheap
const CELL = 6, grid = new Map<string, number[]>();
TRAIL.forEach((p, i) => { const k = `${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`; (grid.get(k) ?? grid.set(k, []).get(k)!).push(i); });
/** The nearest trail sample to (x, z) within maxR (null if none); with maxR = Infinity it always finds one. */
export function nearest(x: number, z: number, maxR = 8): { i: number; d: number; p: TrailPt } | null {
  let best = -1, bd = maxR * maxR;
  if (Number.isFinite(maxR)) {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), r = Math.ceil(maxR / CELL);
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (const i of grid.get(`${cx + a},${cz + b}`) ?? []) {
      const q = (TRAIL[i].x - x) ** 2 + (TRAIL[i].z - z) ** 2; if (q < bd) { bd = q; best = i; }
    }
  } else TRAIL.forEach((p, i) => { const q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < bd) { bd = q; best = i; } });
  return best < 0 ? null : { i: best, d: Math.sqrt(bd), p: TRAIL[best] };
}
export const campY = CAMP_Y;
/** The terrain: the land, cut flat across the trail (not under the bridge), the camp plateau and the teahouse yard. */
export function terrain(x: number, z: number) {
  let h = levelled(x, z, land(x, z));
  const t = nearest(x, z, 6);
  if (t && !t.p.bridge) h += (t.p.y - h) * (1 - smooth(2.2, 5.5, t.d));
  return h;
}
/** Where feet stand: the room floor; the bridge deck when on it; else the terrain (the trail follows its slope). */
export function groundY(x: number, z: number) {
  if (x < ROOM_ZONE) return Y_ROOM;
  const t = nearest(x, z, 2);
  if (t && t.p.bridge && t.d < 1.5) return t.p.y;
  return terrain(x, z);
}
/** Keeps the body on the trail (a narrower path on the bridge), free in the teahouse yard and at camp. Mutates p. */
export function constrain(p: THREE.Vector3) {
  if (p.x < ROOM_ZONE) return;
  const discs = [CAMP, TEAHOUSE];
  for (const c of discs) if (Math.hypot(p.x - c.x, p.z - c.z) <= c.r) return;
  const t = nearest(p.x, p.z, 10) ?? nearest(p.x, p.z, Infinity)!;
  const hw = t.p.bridge ? HW_BRIDGE : HW;
  let bx = p.x, bz = p.z, bd = Infinity;
  if (t.d > hw) { const k = hw / t.d; bx = t.p.x + (p.x - t.p.x) * k; bz = t.p.z + (p.z - t.p.z) * k; bd = t.d - hw; } else return;
  for (const c of discs) { // or the nearest point of a free disc, if that's closer
    const d = Math.hypot(p.x - c.x, p.z - c.z), dd = d - c.r;
    if (dd < bd) { bd = dd; bx = c.x + ((p.x - c.x) / d) * c.r; bz = c.z + ((p.z - c.z) / d) * c.r; }
  }
  p.x = bx; p.z = bz;
}
// base camp's furniture (and the teahouse): solid, for the body and the camera
export const TEAHOUSE_BOX = solid(-9.9, 1.9, -4.5, 6.5, 6.6);
export const WOODPILE: [number, number] = [-11.2, 3.2], TAP: [number, number] = [-3.9, 8.4]; // stacked firewood by the teahouse; the yard's water tap
export const CAIRN: [number, number] = [CAMP.x, CAMP.z - 7];
export const TENTS: [number, number, number, number][] = [[-5.5, CAMP.z + 1.5, 0.3, 0xe8742a], [-3.2, CAMP.z + 4.2, -0.2, 0xe8c02a]];
export const SIGN: [number, number] = [5.3, CAMP.z + 6.5];
/** The trailhead hamlet (the Medieval Village kit, in Nepali colours): the teahouse (stone below, whitewash above, its door
 *  to the trail), two old houses and a modern concrete one with a water tank, behind it on the slope. y: the lowest ground
 *  under each footprint (they sit into the slope). */
export const HAMLET: House[] = (() => {
  const spots: Omit<House, "y">[] = [
    { x: -7.2, z: 4.2, ry: Math.PI / 2, w: 2, d: 2, floors: 2, paint: PAINTS.whitewash, tin: 0x2f6aa8 }, // the teahouse: whitewashed upstairs, a blue tin roof
    { x: -16, z: 6, ry: Math.PI / 2, w: 3, d: 2, floors: 2, paint: PAINTS.ochre, tin: 0x9a3a2c },
    { x: -15.5, z: -5, ry: Math.PI / 2, w: 2, d: 1, floors: 2, paint: PAINTS.blue },
    { x: -15, z: 16, ry: Math.PI / 2, w: 3, d: 2, floors: 2, paint: PAINTS.pink, modern: true },
  ];
  return spots.map((s) => { const [x0, z0, x1, z1] = houseBox({ ...s, y: 0 }); return { ...s, y: Math.min(terrain(x0, z0), terrain(x1, z0), terrain(x0, z1), terrain(x1, z1), terrain(s.x, s.z)) - 0.05 }; });
})();
const rnd2 = (r: () => number) => r();
export const TRAIL_FURNITURE = [
  TEAHOUSE_BOX, solid(WOODPILE[0] - 0.6, WOODPILE[1] - 1.0, WOODPILE[0] + 0.6, WOODPILE[1] + 1.0, 1.1), solid(TAP[0] - 0.2, TAP[1] - 0.2, TAP[0] + 0.2, TAP[1] + 0.2, 1.0),
  ...HAMLET.slice(1).map((h) => { const [x0, z0, x1, z1, hh] = houseBox(h); return solid(x0, z0, x1, z1, hh, h.y); }),
  solid(CAIRN[0] - 1.0, CAIRN[1] - 1.0, CAIRN[0] + 1.0, CAIRN[1] + 1.0, 1.8, campY),
  ...TENTS.map(([x, z]) => solid(x - 1.3, z - 1.3, x + 1.3, z + 1.3, 1.3, campY)),
  solid(SIGN[0] - 0.9, SIGN[1] - 0.2, SIGN[0] + 0.9, SIGN[1] + 0.2, 2, campY),
  solid(1.85, -2.6, 2.35, 7.0, 0.85), // the mani wall (you walk round it)
  solid(-4.0, 3.6, -3.6, 5.6, 0.5), // the teahouse bench
];
/** Log benches for the sitting trekkers: [x, seat height, z, facing]: past the bridge, and at camp. */
export const SEATS: [number, number, number, number][] = [[1.7, terrain(1.7, -129) + 0.45, -129, Math.PI * 0.85], [1.6, CAMP_Y + 0.45, -222 + 3.8, 0]];
/** The log benches, solid: each log (1.3 m, along its facing turned a quarter) as its box. */
export const SEAT_BOXES = SEATS.map(([x, y, z, ry]) => { const hx = Math.abs(Math.cos(ry)) * 0.65 + 0.22, hz = Math.abs(Math.sin(ry)) * 0.65 + 0.22; return solid(x - hx, z - hz, x + hx, z + hz, 0.5, y - 0.45); });
/** Trail sample nearest to a given z (for placing things along the route). */
const atZ = (z: number) => TRAIL.reduce((a, p) => (Math.abs(p.z - z) < Math.abs(a.z - z) ? p : a));
/** The five confidence checkpoints, in route order: the forest gate, a hairpin, before the bridge, mid-bridge, camp. */
export const CHECKPOINTS: [number, number][] = [atZ(-13), atZ(-53), atZ(-96), atZ(-112), atZ(-211)].map((p) => [p.x, p.z]);

// ---------- canvases ----------
function bookCover(g: CanvasRenderingContext2D) {
  const gr = g.createLinearGradient(0, 0, 0, 320); gr.addColorStop(0, "#c8202e"); gr.addColorStop(1, "#7a1020"); g.fillStyle = gr; g.fillRect(0, 0, 256, 320);
  g.fillStyle = "#ffffff"; g.font = "900 70px Arial, sans-serif"; g.textAlign = "center"; g.fillText("IELTS", 128, 110);
  g.font = "600 22px Arial, sans-serif"; g.fillText("Academic", 128, 150); g.fillText("Practice Tests", 128, 178);
  g.fillStyle = "rgba(255,255,255,.9)"; g.fillRect(40, 220, 176, 6); g.font = "500 18px Arial"; g.fillText("Listening · Reading", 128, 258); g.fillText("Writing · Speaking", 128, 282);
}
function stickyNote(g: CanvasRenderingContext2D) {
  g.fillStyle = "#ffe66a"; g.fillRect(0, 0, 128, 128); g.fillStyle = "rgba(0,0,0,.08)"; g.fillRect(0, 0, 128, 14);
  g.fillStyle = "#1a2a6a"; g.font = "600 22px 'Segoe Print', 'Comic Sans MS', cursive"; g.textAlign = "center"; g.fillText("Band goal:", 64, 58); g.font = "700 46px 'Segoe Print', cursive"; g.fillText("7", 64, 106);
}
function scoreSheet(g: CanvasRenderingContext2D) { // the result, as a plain printed sheet: no fake breakdown, just the band
  g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, 256, 320);
  g.fillStyle = "#c8202e"; g.fillRect(0, 0, 256, 44); g.fillStyle = "#fff"; g.font = "800 26px Arial"; g.textAlign = "center"; g.fillText("IELTS", 128, 31);
  g.fillStyle = "#2a2a30"; g.font = "600 18px Arial"; g.fillText("Test Report", 128, 80);
  g.fillStyle = "#c9c4b8"; for (let k = 0; k < 6; k++) g.fillRect(28, 102 + k * 16, 200 - (k % 3) * 30, 5);
  g.fillStyle = "#2a2a30"; g.font = "700 20px Arial"; g.fillText("Overall Band", 128, 230);
  g.strokeStyle = "#c8202e"; g.lineWidth = 5; g.beginPath(); g.arc(128, 272, 30, 0, Math.PI * 2); g.stroke();
  g.fillStyle = "#c8202e"; g.font = "900 38px Arial"; g.fillText("7", 128, 286);
}
function passportCover(g: CanvasRenderingContext2D) { // a generic passport, no real seal
  g.fillStyle = "#6a1a22"; g.fillRect(0, 0, 128, 176);
  g.strokeStyle = "#d9b25a"; g.lineWidth = 3; g.beginPath(); g.arc(64, 82, 26, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(64, 82, 14, 0, Math.PI * 2); g.stroke();
  g.fillStyle = "#d9b25a"; g.textAlign = "center"; g.font = "700 15px Georgia, serif"; g.fillText("PASSPORT", 64, 36); g.font = "600 12px Georgia, serif"; g.fillText("NEPAL", 64, 140);
}
function visaFolder(g: CanvasRenderingContext2D) {
  g.fillStyle = "#d9b67a"; g.fillRect(0, 0, 256, 320); g.fillStyle = "#c9a468"; g.fillRect(0, 0, 256, 28);
  g.fillStyle = "#fbfaf6"; g.fillRect(48, 110, 160, 70); g.strokeStyle = "#2a2a30"; g.lineWidth = 2; g.strokeRect(48, 110, 160, 70);
  g.fillStyle = "#1f3a6a"; g.textAlign = "center"; g.font = "800 30px Arial"; g.fillText("USA", 128, 146); g.font = "600 18px Arial"; g.fillText("Visa", 128, 170);
  g.fillStyle = "#8a6a3a"; g.font = "500 14px 'Segoe Print', cursive"; g.fillText("DS-160 · I-20 · bank letter", 128, 230);
}
function worldMap(g: CanvasRenderingContext2D) { // a simple world map with the route marked: Kathmandu → the USA
  g.fillStyle = "#e8e2d0"; g.fillRect(0, 0, 512, 288); g.strokeStyle = "#5a4a3a"; g.lineWidth = 8; g.strokeRect(0, 0, 512, 288);
  g.fillStyle = "#9ab08a";
  const blob = (pts: number[][]) => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const [x, y] of pts.slice(1)) g.lineTo(x, y); g.closePath(); g.fill(); };
  blob([[40, 60], [130, 50], [150, 90], [120, 120], [95, 160], [70, 130], [50, 100]]); // North America
  blob([[105, 165], [130, 170], [140, 210], [120, 260], [105, 230], [98, 190]]); // South America
  blob([[230, 60], [300, 45], [420, 55], [470, 90], [430, 120], [370, 130], [330, 115], [290, 100], [250, 95]]); // Eurasia
  blob([[240, 120], [290, 120], [305, 170], [280, 230], [255, 200], [235, 160]]); // Africa
  blob([[420, 200], [470, 195], [480, 230], [440, 240]]); // Australia
  const ktm = [352, 112], usa = [118, 92];
  g.strokeStyle = "#c8202e"; g.lineWidth = 4; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(ktm[0], ktm[1]); g.quadraticCurveTo(240, 10, usa[0], usa[1]); g.stroke(); g.setLineDash([]);
  g.fillStyle = "#c8202e"; for (const [x, y] of [ktm, usa]) { g.beginPath(); g.arc(x, y, 8, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#2a2a30"; g.font = "700 18px Arial"; g.fillText("Kathmandu", ktm[0] - 30, ktm[1] + 28); g.fillText("USA", usa[0] - 18, usa[1] + 28);
}
function nightWindow(g: CanvasRenderingContext2D) {
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#070b1e"); gr.addColorStop(1, "#1e2a52"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const r = seeded(3);
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; g.fillRect(r() * 256, r() * 170, 1 + r() * 1.5, 1 + r() * 1.5); }
  g.fillStyle = "#f4f0d8"; g.beginPath(); g.arc(190, 54, 18, 0, Math.PI * 2); g.fill(); g.fillStyle = "#0b1026"; g.beginPath(); g.arc(198, 48, 16, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#0a0e1c"; g.beginPath(); g.moveTo(0, 256); for (let x = 0; x <= 256; x += 16) g.lineTo(x, 196 + 14 * Math.sin(x * 0.05) + (x % 48 === 0 ? -6 : 0)); g.lineTo(256, 256); g.fill();
  g.fillStyle = "#ffcf7a"; for (const [x, y] of [[40, 214], [92, 222], [150, 210], [210, 220]]) g.fillRect(x, y, 3, 3);
  g.strokeStyle = "#2a2f3a"; g.lineWidth = 8; g.strokeRect(0, 0, 256, 256); g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.moveTo(0, 128); g.lineTo(256, 128); g.stroke();
}
function teaSign(g: CanvasRenderingContext2D) {
  g.fillStyle = "#5a3a22"; g.fillRect(0, 0, 320, 112); g.strokeStyle = "#e8c48a"; g.lineWidth = 5; g.strokeRect(6, 6, 308, 100);
  g.fillStyle = "#fff1d6"; g.textAlign = "center"; g.font = "700 22px Arial"; g.fillText("NAMASTE", 160, 36); fitFont(g, "TEA HOUSE", 320 - 40, 40, "800"); g.fillText("TEA HOUSE", 160, 80);
  g.font = "600 16px 'Noto Sans Devanagari', 'Nirmala UI', sans-serif"; g.fillText("चिया · खाना · बास", 160, 102);
}
function campSign(g: CanvasRenderingContext2D) {
  g.fillStyle = "#6a4a2a"; g.fillRect(0, 0, 384, 160); g.strokeStyle = "#f2d6a2"; g.lineWidth = 6; g.strokeRect(8, 8, 368, 144);
  g.fillStyle = "#fff6e6"; g.textAlign = "center"; fitFont(g, "API BASE CAMP", 384 - 2 * 28, 54, "900"); g.fillText("API BASE CAMP", 192, 78);
  fitFont(g, "Darchula · far-west Nepal", 384 - 2 * 28, 24, "600"); g.fillText("Darchula · far-west Nepal", 192, 122);
}

// ---------- the scene ----------
const BOX = new THREE.BoxGeometry(1, 1, 1);
/** A terrain mesh on a grid that is fine near the trail and coarse far out (one draw call for the whole valley). */
function gridField(xs: number[], zs: number[], h: (x: number, z: number) => number, color: (y: number, steep: number, x: number, z: number) => number) {
  const pos: number[] = [], idx: number[] = [], nx = xs.length;
  for (const z of zs) for (const x of xs) pos.push(x, h(x, z), z);
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (g.getAttribute("normal").getY(0) < 0) { idx.reverse(); g.setIndex(idx); g.computeVertexNormals(); } // face up
  const n = g.getAttribute("normal"), col = new Float32Array(pos.length), c = new THREE.Color();
  for (let i = 0; i < pos.length / 3; i++) { c.setHex(color(pos[i * 3 + 1], 1 - n.getY(i), pos[i * 3], pos[i * 3 + 2])); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  return g.toNonIndexed();
}
const axis = (lo: number, hi: number, fine: [number, number], step: number, grow: number) => { // fine spacing inside [fine], growing outside
  const out: number[] = [];
  for (let v = lo; v <= hi; ) { out.push(v); const d = v < fine[0] ? fine[0] - v : v > fine[1] ? v - fine[1] : 0; v += step + d * grow; }
  if (out[out.length - 1] < hi) out.push(hi);
  return out;
};
const lerpHex = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), THREE.MathUtils.clamp(t, 0, 1)).getHex();
/** The snowline: patches from ~15 m up (mid-route, around the bridge), continuous cover from ~36 m (the last climb and camp). */
export const SNOW_START = 15, SNOW_FULL = 36;
/** How snowed-over the ground is at (x, y, z): 0 bare … 1 white; in between, patches. */
export function snowAt(y: number, x: number, z: number) {
  const s = smooth(SNOW_START, SNOW_FULL, y + 5 * (wave(x * 1.7, z * 1.7, 11) - 0.5));
  return s <= 0 ? 0 : smooth(-0.06, 0.06, s * 1.15 - wave(x * 3.1, z * 2.7, 13));
}
const SNOW = (n: number) => lerpHex(0xdbe4ee, 0xeef3f9, n); // (a shade under white: pure white leaves the light no room)
export function landColor(y: number, steep: number, x: number, z: number) {
  const bare = bareColor(y, steep, x, z), sn = snowAt(y, x, z);
  if (sn <= 0 || (Math.abs(z - riverZ(x)) < 16 && y < 16)) return bare;
  return lerpHex(bare, SNOW(wave(x * 2, z * 2, 4)), sn * (steep > 0.72 ? 0.35 : 1)); // the steepest faces stay mostly rock
}
function bareColor(y: number, steep: number, x: number, z: number) {
  const n = wave(x * 2, z * 2, 4), snowLine = 150 + 40 * wave(x * 0.5, z * 0.5, 6) - Math.max(0, -z - 400) * 0.35;
  if (z < -470 || y > snowLine) { // snow and ice; bare rock only on the steepest faces; blue-white glacier low on the massif
    if (steep > 0.72) return lerpHex(0x4f4c55, 0x6a6670, n);
    return z < -470 && y < 220 ? lerpHex(0xc8d7e5, 0xdfe8f2, n) : SNOW(n);
  }
  if (Math.abs(z - riverZ(x)) < 16 && y < 16) return lerpHex(0x3e3c3a, 0x5a5650, n); // wet gorge rock
  const t = nearest(x, z, 3.5);
  if (t && !t.p.bridge) return lerpHex(0x6e5a44, 0x82705a, n); // the worn edges of the trail
  const forest = z > -104 && y < 70, rock = smooth(0.42, 0.62, steep);
  const litter = vnoise(x * 0.4, z * 0.4) * 0.6 + vnoise(x * 1.3 + 5, z * 1.3) * 0.4, base = forest ? lerpHex(lerpHex(0x34452a, 0x5d7038, n), lerpHex(0x5a4630, 0x7a6040, n), smooth(0.45, 0.68, litter)) : y < 80 ? lerpHex(0x6f6a5c, lerpHex(0x6a7244, 0x8a8574, wave(z, x, 2)), n) : lerpHex(0x6c6660, 0x8a8278, n);
  return lerpHex(base, lerpHex(0x5c5852, 0x7a7570, n), rock);
}

export function buildBreak(scene: THREE.Scene) {
  const edgeStones: (Plant & { frost: boolean })[] = []; let cullNature = (_x: number, _z: number) => {}; // (the hills kit's pieces near you: see the climb below)
  const rnd = seeded(41);
  const c = (key: string, geo: THREE.BufferGeometry, color: number, ...a: number[]) => put(key, tint(geo, color), ...(a as [number, number, number]));
  const mats: Record<string, THREE.Material> = { ground3d: detailed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }), "crag", 0, [-80, 3.4, 0.012]), timber: timber() };
  // dawn: over the height dawnU.x the mountains stand in the first sun (dawnU.y: how strongly), below it they are still in the night
  const dawnU = { value: new THREE.Vector2(0, 0) };
  { const m = mats.ground3d, look = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { look.call(m, s, r); s.uniforms.uDawn = dawnU;
    s.fragmentShader = s.fragmentShader.replace("void main() {", "uniform vec2 uDawn;\nvoid main() {").replace("#include <opaque_fragment>", `if (uDawn.y > 0.) {
    float day = smoothstep(uDawn.x - 5., uDawn.x + 9., vAt.y + 5. * sin(vAt.x * .021 + vAt.z * .013)) * uDawn.y, sunward = max(0., dot(normalize(normal), normalize((viewMatrix * vec4(1., .16, .22, 0.)).xyz)));
    outgoingLight += diffuseColor.rgb * mix(vec3(1.05, .42, .3), vec3(1.25, .72, .42), sunward) * day * (.16 + 1.5 * sunward);
  }
  #include <opaque_fragment>`); }; m.customProgramCacheKey = () => "breakGround"; }

  // ---------- the study ----------
  room(ROOM, { wall: 0xd9cdb8, floor: 0x7a5a3e, panels: false }); // (a home: no office lights)
  c("k-in", BOX, 0x8a6a48, ROOM.x, ROOM.h - 0.03, ROOM.z, 0, 0, 0, ROOM.w, 0.04, ROOM.d); for (let k = -3; k <= 3; k++) c("k-in", BOX, 0x4a3222, ROOM.x + k * 0.64, ROOM.h - 0.11, ROOM.z, 0, 0, 0, 0.1, 0.13, ROOM.d); // boards on beams, as in the old houses
  desk(DESK[0], DESK[1]); chair(DESK[0], DESK[1] + 0.75);
  c("k-in-metal", rbox(0.34, 0.018, 0.24, 0.006), 0x9aa0a8, DESK[0] + 0.05, 0.775, DESK[1] - 0.16); // the laptop, pushed back
  c("k-in-metal", rbox(0.34, 0.23, 0.012, 0.006), 0x9aa0a8, DESK[0] + 0.05, 0.89, DESK[1] - 0.28, 0, -0.25);
  put("k-screen", new THREE.PlaneGeometry(0.3, 0.19), DESK[0] + 0.05, 0.892, DESK[1] - 0.272, 0, -0.25);
  const flat = (tex: THREE.Texture, w: number, d: number, [x, y, z]: [number, number, number], ry: number) => { // a printed thing lying on the desk
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, color: 0xc4c0b8, roughness: 0.6, envMapIntensity: 0.35 })); // (paper, not a lamp)
    m.position.set(x, y, z); m.rotation.y = ry; scene.add(m);
  };
  { // the IELTS prep books: a stack, the top one open to its cover
    const [bx, by, bz] = STUDY_PROPS.books;
    [0x2a55a8, 0xe8a020, 0x2f9e44].forEach((col, k) => c("k-in", BOX, col, bx, 0.78 + k * 0.03, bz, 0.25 + k * 0.12, 0, 0, 0.2, 0.028, 0.26));
    flat(canvasTexture(256, 320, bookCover), 0.2, 0.25, [bx, by + 0.012, bz], 0.25 + 0.24);
  }
  flat(canvasTexture(256, 320, scoreSheet), 0.21, 0.27, STUDY_PROPS.sheet, -0.08); // Band 7
  { const [px, py, pz] = STUDY_PROPS.passport; c("k-in", BOX, 0x6a1a22, px, py - 0.006, pz, 0.3, 0, 0, 0.09, 0.012, 0.125); flat(canvasTexture(128, 176, passportCover), 0.088, 0.123, [px, py + 0.001, pz], 0.3); }
  { const [fx, fy, fz] = STUDY_PROPS.folder; c("k-in", BOX, 0xc9a468, fx, fy - 0.008, fz, -0.12, 0, 0, 0.24, 0.014, 0.31); flat(canvasTexture(256, 320, visaFolder), 0.235, 0.3, [fx, fy + 0.001, fz], -0.12); }
  poster(scene, ...STUDY_PROPS.map, 0, 1.0, 0.56, canvasTexture(512, 288, worldMap), 0, true); // Kathmandu → USA
  c("k-in", new THREE.CylinderGeometry(0.04, 0.034, 0.08, 12), 0xf4efe6, DESK[0] + 0.58, 0.8, DESK[1] - 0.22); // tea
  c("k-in", new THREE.CylinderGeometry(0.03, 0.026, 0.006, 12), 0x8a5a2a, DESK[0] + 0.58, 0.838, DESK[1] - 0.22);
  poster(scene, DESK[0] - 0.1, 1.28, RZ0 + 0.02, 0, 0.14, 0.14, canvasTexture(128, 128, stickyNote), 0, true); // Band goal: 7
  c("k-in-metal", new THREE.CylinderGeometry(0.06, 0.07, 0.02, 12), 0x2a2d33, DESK[0] - 0.6, 0.77, DESK[1] - 0.2); // the desk lamp
  c("k-in-metal", BOX, 0x2a2d33, DESK[0] - 0.6, 0.98, DESK[1] - 0.2, 0, 0, 0, 0.02, 0.42, 0.02);
  c("k-in", new THREE.CylinderGeometry(0.07, 0.11, 0.12, 14, 1, true), 0x2f6a5a, DESK[0] - 0.52, 1.17, DESK[1] - 0.2);
  c("k-glow", new THREE.SphereGeometry(0.035, 8, 6), 0xffe0a8, DESK[0] - 0.52, 1.14, DESK[1] - 0.2);
  const lamp = new THREE.PointLight(0xffc98a, 3.5, 5, 1.6); lamp.position.set(DESK[0] - 0.5, 1.05, DESK[1] - 0.1); scene.add(lamp);
  const fill = new THREE.PointLight(0x9fb0e0, 0.8, 6, 1.6); fill.position.set(ROOM.x, ROOM.h - 0.3, ROOM.z + 0.5); scene.add(fill); // moonlight-ish fill
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.89, 2.08, 0.05).translate(0.445, 1.04, 0), new THREE.MeshStandardMaterial({ color: 0x6a4630, roughness: 0.6, envMapIntensity: 0.35 })); leaf.position.set(ROOM.x - 0.445, Y_ROOM, RZ1 + 0.04); scene.add(leaf); // the door, on its hinges
  { const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshStandardMaterial({ color: 0xb9a070, roughness: 0.35, metalness: 0.8 })); knob.position.set(0.8, 1, -0.05); leaf.add(knob); }
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.6, 1.45), side: THREE.DoubleSide, fog: false, toneMapped: false })); outside.position.set(ROOM.x, 1.4, RZ1 + 0.8); outside.visible = false; scene.add(outside); // the morning behind it
  poster(scene, RX0 + 0.02, 1.5, -1.0, Math.PI / 2, 0.9, 0.9, canvasTexture(256, 256, nightWindow), 0.3, true); // the window, at night
  if (interiorNow()) { // the CC0 house interior: a real bed, the bookshelf, a rug, curtains at the window, a nightstand, a plant
    furnish("bed", RX0 + 0.5, 0.85, 0, Y_ROOM); furnish("nightstand", RX0 + 0.3, -0.42, 0, Y_ROOM); furnish("bookshelf", RX1 - 0.2, -0.3, Math.PI / 2, Y_ROOM);
    const br = seeded(7); // (its own seed: the valley's stays as it was)
    for (const [k, sy] of [0.333, 0.646, 0.96, 1.274].entries()) for (let z = -0.8 + (k % 2) * 0.12; z < 0.12 + (k % 2) * 0.08; ) { // books along four of its shelves, a gap here and there
      const t = 0.03 + br() * 0.03, h = 0.2 + br() * 0.08; c("k-in", BOX, [0xc0392b, 0x2a55a8, 0xf2c230, 0x2f9e44, 0xe8e0d0, 0x6a3a7a][Math.floor(br() * 6)], RX1 - 0.2, Y_ROOM + sy + h / 2, z + t / 2, 0, 0, 0, 0.24, h, t);
      z += t + (br() < 0.12 ? 0.12 : 0.004);
    }
    furnish("rug", ROOM.x + 0.35, 0.45, 0, Y_ROOM); furnish("curtains", RX0 + 0.13, -1.0, -Math.PI / 2, Y_ROOM); furnish("plant2", RX1 - 0.3, RZ1 - 0.3, 0, Y_ROOM);
  } else { // (its own, if the kit isn't in)
    c("k-in", rbox(1.0, 0.4, 2.2, 0.04), 0x6a5a48, RX0 + 0.5, 0.2, 0.75); c("k-in", rbox(0.96, 0.14, 2.1, 0.05), 0x3a5a8a, RX0 + 0.5, 0.46, 0.8); c("k-in", rbox(0.5, 0.1, 0.35, 0.05), 0xf4efe6, RX0 + 0.5, 0.56, 1.6); // the bed
    c("k-in", rbox(0.32, 1.8, 1.8, 0.02), 0x8a6a4a, RX1 - 0.17, 0.9, -0.3); // the bookshelf
    for (let k = 0; k < 24; k++) c("k-in", BOX, [0xc0392b, 0x2a55a8, 0xf2c230, 0x2f9e44, 0xe8e0d0][k % 5], RX1 - 0.18, 0.45 + Math.floor(k / 8) * 0.5, -1.05 + (k % 8) * 0.2, 0, 0, 0, 0.22, 0.3 + (k % 3) * 0.04, 0.12);
    plant(RX1 - 0.35, RZ1 - 0.35, 0.9);
  }

  // ---------- the valley ----------
  const xs = axis(-820, 820, [-45, 45], 2, 0.07), zs = axis(-300, 70, [-240, 30], 2, 0.08);
  put("ground3d", gridField(xs, zs, terrain, landColor), 0, 0, 0);
  // the head of the valley on a grid of its own, fine enough for ridges (tucked under the near one where they meet), and two farther ranges in the haze
  const even = (lo: number, hi: number, n: number) => Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) * i) / n);
  put("ground3d", gridField(even(-760, 760, 152), even(-960, -282, 66), (x, z) => land(x, z) - 4 * smooth(-298, -286, z), landColor), 0, 0, 0);
  put("ground3d", mountainRange(60, -1420, 2600, 420, 470, 3, 30), 0, 0, 0); put("ground3d", mountainRange(-200, -2050, 3600, 520, 760, 8, 40), 0, 0, 0);

  // the trail: a worn earth ribbon, stone steps where it climbs, stones along its edges
  {
    const pos: number[] = [], col: number[] = [], cc = new THREE.Color();
    const seg = TRAIL.filter((p) => !p.bridge);
    for (let i = 0; i < seg.length - 1; i++) {
      const a = seg[i], b = seg[i + 1];
      if (Math.hypot(b.x - a.x, b.z - a.z) > 1) continue; // the gap at the bridge
      const L = (p: TrailPt, s: number) => [p.x - p.dz * s * 1.1, p.y + 0.04, p.z + p.dx * s * 1.1];
      const q = [L(a, 1), L(a, -1), L(b, 1), L(b, -1)];
      pos.push(...q[0], ...q[2], ...q[1], ...q[1], ...q[2], ...q[3]);
      const sn = snowAt(a.y, a.x, a.z) * 0.6 + smooth(SNOW_START + 6, SNOW_FULL, a.y) * 0.4; // trodden snow higher up
      for (let k = 0; k < 6; k++) { cc.setHex(lerpHex(lerpHex(0x6a5844, 0x8a7458, wave(a.x * 6 + k, a.z * 6, 2)), lerpHex(lerpHex(0x98a4b2, 0xb2bdc9, wave(a.z, a.x, 3)), 0xdbe4ee, smooth(-208, -212, a.z)), sn)); col.push(cc.r, cc.g, cc.b); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2)); g.computeVertexNormals();
    if (g.getAttribute("normal").getY(0) < 0) { for (let i = 0; i < pos.length; i += 9) for (let k = 0; k < 3; k++) { const t = pos[i + 3 + k]; pos[i + 3 + k] = pos[i + 6 + k]; pos[i + 6 + k] = t; } g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); }
    put("flat", g, 0, 0, 0);
    let since = 0;
    for (let i = 2; i < seg.length - 2; i++) {
      const p = seg[i], grade = Math.abs(seg[i + 2].y - seg[i - 2].y) / Math.max(0.1, Math.hypot(seg[i + 2].x - seg[i - 2].x, seg[i + 2].z - seg[i - 2].z));
      since += 0.3;
      if (grade > 0.1 && since >= 0.6) { // a stone step, set level, its front lip toward the downhill side
        since = 0;
        c("flat", BOX, lerpHex(lerpHex(0x6e6a64, 0x8e8a82, rnd()), 0xc3cdd8, 0.55 * smooth(SNOW_START + 4, SNOW_FULL - 4, p.y)), p.x, p.y + 0.02, p.z, Math.atan2(p.dx, p.dz) + (rnd() - 0.5) * 0.08, 0, 0, 2.0 + (rnd() - 0.5) * 0.3, 0.16, 0.5);
      }
      if (i % 6 === 0) for (const s of [-1, 1]) { // edge stones (snow-capped up high)
        const o = 1.25 + rnd() * 0.35, r = 0.16 + rnd() * 0.22, cc = lerpHex(lerpHex(0x5e5a54, 0x8a857c, rnd()), 0xeaf0f6, snowAt(p.y, p.x, p.z) * 0.2), ex = p.x - p.dz * s * o, ez = p.z + p.dx * s * o, rx = rnd() * 3, ry = rnd() * 3;
        if (hillsNow()) edgeStones.push({ kind: "pebble", x: ex, y: p.y - 0.02, z: ez, s: r * 2.6, ry: rx + ry, frost: snowAt(p.y, p.x, p.z) > 0.35 }); // the kit's pebbles (the same draws)
        else c("vc", new THREE.DodecahedronGeometry(r, 0), cc, ex, p.y + r * 0.3, ez, rx, ry, 0, 1, 0.7, 1);
      }
    }
  }

  // boulders: on the slopes and the scree, never on the trail
  // (with the hills set: its boulders, frosted where the snow lies; ferns in the forest, pines above it, a few dead trees
  // on the scree; the same random draws either way, so the rest keeps its numbers)
  const hills = hillsNow(), rocks: Plant[] = [], snowy: Plant[] = [], placed: Plant[] = [];
  for (let k = 0; k < 260; k++) {
    const x = (rnd() - 0.5) * 140, z = 10 - rnd() * 260;
    if (nearest(x, z, 4) || Math.abs(z - RIVER_Z) < 10 || Math.hypot(x - CAMP.x, z - CAMP.z) < CAMP.r + 2 || Math.hypot(x - TEAHOUSE.x, z - TEAHOUSE.z) < TEAHOUSE.r) continue;
    const r = 0.4 + rnd() ** 2 * 2.4, y = terrain(x, z), col0 = lerpHex(lerpHex(0x5a5652, 0x8c867e, rnd()), 0xe8eef4, snowAt(y + r, x, z) * 0.8), rx = rnd() * 3, ry = rnd() * 3, sy = 0.62 + rnd() * 0.3;
    if (hills) (snowAt(y + r, x, z) > 0.35 ? snowy : rocks).push({ kind: "boulder", x, y: y - r * 0.2, z, s: r * 0.55, ry: ry + rx });
    else c("vc", new THREE.DodecahedronGeometry(r, 0), col0, x, y + r * 0.25, z, rx, ry, 0, 1, sy, 1);
  }
  if (hills) {
    const rr = seeded(41); // (their own stream: the layout's numbers stay)
    for (let k = 0; k < 900 && rocks.length + snowy.length < 360; k++) { // pines from the forest's top edge up to the snow, along the climb
      const x = (rnd2(rr) - 0.5) * 110, z = -60 - rr() * 150; if (nearest(x, z, 3.5) || Math.abs(z - RIVER_Z) < 12 || Math.abs(z - riverZ(x)) < 13 || Math.hypot(x - CAMP.x, z - CAMP.z) < CAMP.r + 3) continue;
      const y = terrain(x, z), sn = snowAt(y, x, z); if (sn > 0.85 || rr() < 0.62) continue;
      (sn > 0.3 ? snowy : rocks).push({ kind: "pine", x, y: y - 0.2, z, s: 0.55 + rr() * 0.35, ry: rr() * 6 });
      if ((rocks.length + snowy.length) % 23 === 0) (sn > 0.3 ? snowy : rocks).push({ kind: "deadtree", x: x + 3, y: terrain(x + 3, z) - 0.2, z, s: 0.4 + rr() * 0.2, ry: rr() * 6 });
    }
    for (let k = 0; k < 400 && rocks.filter((p) => p.kind === "fern").length < 60; k++) { // ferns by the trail in the forest
      const t = nearest((rr() - 0.5) * 60, 4 - rr() * 100, 9); if (!t || t.d < 1.6) continue;
      const x = t.p.x + (rr() - 0.5) * 6, z = t.p.z + (rr() - 0.5) * 6; if (nearest(x, z, 1.4)) continue;
      rocks.push({ kind: "fern", x, y: terrain(x, z) - 0.05, z, s: 0.35 + rr() * 0.2, ry: rr() * 6 });
    }
    for (const e of edgeStones) (e.frost ? snowy : rocks).push(e);
    const fr = seeded(131); // the forest's own mix: dark pines among the rhododendrons on both slopes, more ferns
    for (let k = 0, n = 0; k < 400 && n < 22; k++) { const x = (fr() - 0.5) * 100, z = 2 - fr() * 98, s = 0.55 + fr() ** 2 * 0.8, ry = fr() * 6; if (nearest(x, z, 4.6) || Math.hypot(x - TEAHOUSE.x, z - TEAHOUSE.z) < 16 || Math.abs(z - RIVER_Z) < 12) continue; rocks.push({ kind: "pine", x, y: terrain(x, z) - 0.25, z, s, ry }); n++; }
    for (let k = 0, n = 0; k < 700 && n < 110; k++) { const p = TRAIL[Math.floor(fr() * 330)], a = fr() * 6.28, d = 1.7 + fr() * 6, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, s = 0.22 + fr() * 0.34, ry = fr() * 6; if (p.bridge || nearest(x, z, 1.5) || Math.abs(z - RIVER_Z) < 12 || Math.hypot(x - TEAHOUSE.x, z - TEAHOUSE.z) < TEAHOUSE.r) continue; rocks.push({ kind: "fern", x, y: terrain(x, z) - 0.05, z, s, ry }); n++; }
    // big rocks half buried in the snow around the last climb and the camp
    for (let k = 0, n = 0; k < 500 && n < 34; k++) { const a = fr() * 6.28, d = 14 + fr() ** 1.5 * 46, x = CAMP.x + Math.cos(a) * d, z = CAMP.z + 14 + Math.sin(a) * d, s = 0.5 + fr() ** 2 * 1.9, ry = fr() * 6; if (nearest(x, z, 3 + s * 2) || Math.hypot(x - CAMP.x, z - CAMP.z) < CAMP.r + 2 + s * 2) continue; snowy.push({ kind: "boulder", x, y: terrain(x, z) - s * 0.5, z, s, ry }); n++; }
  }
  // the gorge: the milky glacial river (engine/surface: stream), and rocks in the water
  const riverGeo = new THREE.PlaneGeometry(260, 11, 130, 2).rotateX(-Math.PI / 2), rp = riverGeo.getAttribute("position"); // wider than the bed everywhere: the banks draw its edge
  for (let i = 0; i < rp.count; i++) rp.setXYZ(i, rp.getX(i), riverBed(rp.getX(i)) + 1.0, rp.getZ(i) + riverZ(rp.getX(i)));
  riverGeo.computeVertexNormals();
  const water = stream(0x4c6663), river = new THREE.Mesh(riverGeo, water);
  river.receiveShadow = true; scene.add(river);
  for (const [sx, sy, sz, ry] of SEATS) { // log benches for the sitting trekkers (seat top at sy)
    c("vc", new THREE.CylinderGeometry(0.2, 0.22, 1.3, 10), 0x6a4a2e, sx, sy - 0.2, sz, ry, 0, Math.PI / 2);
  }
  for (let k = 0; k < 26; k++) { const x = (rnd() - 0.5) * 120, r = 0.4 + rnd() * 1.1; c("vc", new THREE.DodecahedronGeometry(r, 0), lerpHex(0x4a4642, 0x6a6560, rnd()), x, riverBed(x) + 0.75, riverZ(x) + (rnd() - 0.5) * 4, rnd() * 3, rnd() * 3); }

  // the suspension bridge (code-made: no kit has one): a masonry abutment and piers dug into each bank, timber towers, the
  // main cables over them and back to their anchor stones, hangers down to the deck, two long beams and cross beams under the planks
  const flagLines: { a: THREE.Vector3; b: THREE.Vector3; sag: number }[] = [];
  {
    const br = seeded(97), L = BRIDGE.z0 - BRIDGE.z1, at = (k: number) => BRIDGE.z0 - L * k; // (its own numbers, after the planks' three each: the valley's stay)
    for (let z = BRIDGE.z0; z >= BRIDGE.z1; z -= 0.28) { // the planks: no two the same length, shade or lie; a few split short, a few new
      const tone = rnd(), dx = (rnd() - 0.5) * 0.03, ry = (rnd() - 0.5) * 0.04, old = br(), len = 1.34 + (br() - 0.5) * 0.16 - (old < 0.06 ? 0.3 : 0);
      c("timber", BOX, old > 0.93 ? 0xe0c49a : lerpHex(0x8f8272, 0xc7ae8e, tone), dx + (old < 0.06 ? 0.13 : 0), deckAt(z) - 0.035 + (br() - 0.5) * 0.012, z, ry * 1.6, (br() - 0.5) * 0.02, (br() - 0.5) * 0.015, len, 0.055, 0.2 + br() * 0.045);
    }
    const line = (s: number, x: number, y: (z: number, k: number) => number, r: number, hex: number, key = "vc-metal") => c(key, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 17 }, (_, i) => V(s * x, y(at(i / 16), i / 16), at(i / 16)))), 28, r, 5), hex, 0, 0, 0);
    const tower = 3.0, main = (z: number) => { const k = (BRIDGE.z0 - 0.6 - z) / (L - 1.2), a = land(0, BRIDGE.z0) + tower, b = land(0, BRIDGE.z1) + tower; return a + (b - a) * k - 1.95 * 4 * k * (1 - k); };
    for (let z = BRIDGE.z0 - 0.5; z > BRIDGE.z1 + 0.4; z -= 1.3) { // cross beams, a hanger at each end up to the main cable
      c("timber", BOX, lerpHex(0x6f6252, 0x8c7a62, br()), 0, deckAt(z) - 0.21, z, 0, 0, 0, 1.78, 0.13, 0.13);
      for (const s of [-1, 1]) { const y0 = deckAt(z) - 0.2, y1 = main(z); c("vc-metal", BOX, 0x6a6e74, s * 0.8, (y0 + y1) / 2, z, 0, 0, 0, 0.022, y1 - y0, 0.022); c("vc-metal", BOX, 0x3e4146, s * 0.8, y0 + 0.02, z, 0, 0, 0, 0.07, 0.17, 0.17); }
    }
    for (const s of [-1, 1]) {
      line(s, 0.42, (z) => deckAt(z) - 0.115, 0.05, 0x7d6c56, "timber"); // the long beams under the planks
      line(s, 0.8, (z) => main(Math.min(BRIDGE.z0 - 0.6, Math.max(BRIDGE.z1 + 0.6, z))), 0.04, 0x54585e); // the main cable
      line(s, 0.78, (z) => deckAt(z) + 1.02, 0.024, 0x9a8a6c); line(s, 0.78, (z) => deckAt(z) + 0.55, 0.016, 0x9a8a6c); // hand ropes
      flagLines.push({ a: V(s * 0.84, main(BRIDGE.z0 - 0.7) - 0.25, BRIDGE.z0 - 0.7), b: V(s * 0.84, main(BRIDGE.z1 + 0.7) - 0.25, BRIDGE.z1 + 0.7), sag: 1.9 });
    }
    for (const [z, out] of [[BRIDGE.z0 - 0.6, 1], [BRIDGE.z1 + 0.6, -1]] as const) { // each bank (out: away from the river)
      const y = land(0, z + out * 0.6);
      for (const s of [-1, 1]) {
        for (let k = 0; k < 7; k++) for (let j = 0; j < 2; j++) c("vc", BOX, lerpHex(0x5f5b54, 0x938c80, br()), s * 1.02 + (br() - 0.5) * 0.05, y + 0.72 - k * 0.29, z + (j - 0.5) * 0.5, (br() - 0.5) * 0.12, 0, 0, 0.52 + br() * 0.08, 0.28, 0.5 + br() * 0.1); // a pier in courses, down into the bank
        c("timber", BOX, 0x8a765c, s * 0.98, y + 0.8 + (tower - 0.7) / 2, z, 0, 0, 0, 0.2, tower - 0.6, 0.2); // its post
        c("vc-metal", BOX, 0x3a3d42, s * 0.98, y + 0.92, z, 0, 0, 0, 0.25, 0.12, 0.25); c("vc-metal", BOX, 0x3a3d42, s * 0.98, y + tower, z, 0, 0, 0, 0.26, 0.1, 0.26);
        c("timber", BOX, 0x7a684f, s * 0.68, y + tower - 0.42, z, 0, 0, s * 0.8, 0.1, 0.8, 0.1); // a brace to the beam
        const a = V(s * 0.8, y + tower, z), b = V(s * 2.5, terrain(s * 2.5, z + out * 5.2) + 0.15, z + out * 5.2); // the back stay to its anchor stone
        c("vc-metal", new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, 0.035, 6), 0x54585e, 0, 0, 0); c("vc", rbox(0.8, 0.7, 0.9, 0.1), 0x8a8378, b.x, b.y - 0.1, b.z, br());
      }
      c("timber", BOX, 0x8a765c, 0, y + tower - 0.05, z, 0, 0, 0, 2.5, 0.2, 0.2);
      for (let k = 0; k < 7; k++) for (let j = 0; j < 5; j++) c("vc", BOX, lerpHex(0x55514b, 0x8b8478, br()), (j - 2 + (k % 2) * 0.4 - 0.2) * 0.58, deckAt(z) - 0.42 - k * 0.31, z - out * (0.45 - k * 0.09), (br() - 0.5) * 0.1, 0, 0, 0.56 + br() * 0.05, 0.3, 0.55); // the abutment the deck lands on
    }
    if (hillsNow()) for (let k = 0; k < 26; k++) { const s = k % 2 ? 1 : -1, out = k % 4 < 2 ? 1 : -1, x = s * (2.2 + br() * 7), z = RIVER_Z + out * (5.5 + br() * 5.5); placed.push({ kind: "boulder", x, y: terrain(x, z) - 0.3, z, s: 0.35 + br() * 0.75, ry: br() * 6 }); } // rocks shoring up the banks
  }

  // the teahouse at the trailhead: stone walls, a blue tin roof, a bench; a mani wall beside the trail
  {
    const tx = -7.2, tz = 4.2;
    const kitV = villageNow(); // the hamlet from the village kit (the teahouse among it); else the teahouse of its own
    if (kitV) brickFronts(buildVillage(scene, kitV, HAMLET).find((m) => m.name === "village-stone")!, false);
    { // stacked firewood (logs in rows, ends out) and the yard's water tap (a concrete post, a pipe, a bucket)
      const [wx, wz] = WOODPILE, wy = terrain(wx, wz);
      for (let row = 0; row < 4; row++) for (let k = 0; k < 6 - (row % 2); k++) c("vc", new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6), lerpHex(0x6a4a30, 0x8a6a48, wave(k, row, 7)), wx, wy + 0.1 + row * 0.17, wz - 0.85 + k * 0.33 + (row % 2) * 0.16, 0, 0, Math.PI / 2);
      const [px, pz] = TAP, py = terrain(px, pz);
      c("vc", BOX, 0x9a958c, px, py + 0.45, pz, 0, 0, 0, 0.3, 0.9, 0.3); c("vc-metal", new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8), 0x8a8e94, px + 0.15, py + 0.75, pz, 0, 0, Math.PI / 2);
      c("vc-metal", new THREE.CylinderGeometry(0.16, 0.13, 0.28, 12), 0x3a6ab0, px + 0.32, py + 0.14, pz);
    }
    if (!kitV) c("vc", rbox(5.2, 2.6, 4.2, 0.08), 0x8a7f72, tx, 1.3, tz);
    for (let k = 0; k < 40; k++) { const cc0 = lerpHex(0x6e6458, 0x9a8f80, rnd()); if (!kitV) c("vc", BOX, cc0, tx + 2.62, 0.3 + (k % 8) * 0.3, tz - 1.8 + Math.floor(k / 8) * 0.9 + (k % 2) * 0.3, 0, 0, 0, 0.04, 0.22, 0.55); } // stones in the wall
    if (!kitV) for (const s of [-1, 1]) c("vc-metal", BOX, 0x2f6aa8, tx, 3.0, tz + s * 1.15, 0, s * 0.42, 0, 5.8, 0.06, 2.6); // the tin roof
    if (!kitV) c("vc", BOX, 0x4a3020, tx + 2.63, 1.0, tz - 0.6, 0, 0, 0, 0.05, 2.0, 0.9); // the door
    if (!kitV) c("vc", BOX, 0x1e2228, tx + 2.63, 1.6, tz + 1.1, 0, 0, 0, 0.05, 0.7, 0.9); // a window
    c("vc", rbox(0.4, 0.08, 2.0, 0.02), 0x7a5232, tx + 3.4, 0.45, tz + 0.4); for (const dz of [-0.8, 0.8]) c("vc", BOX, 0x5a3a22, tx + 3.4, 0.22, tz + 0.4 + dz, 0, 0, 0, 0.3, 0.44, 0.08); // a bench
    for (let k = 0; k < 9; k++) c("vc", new THREE.CylinderGeometry(0.07, 0.07, 0.9, 6), 0x7a5a3a, tx - 2.8, 0.1 + Math.floor(k / 3) * 0.14, tz - 1 + (k % 3) * 0.15, 0, 0, Math.PI / 2); // firewood
    for (let z = -2.4; z < 7; z += 0.42) { // the mani wall: courses of flat dry stones, one stone leaning on the next
      const top = 0.75 + (rnd() - 0.5) * 0.1, tone = rnd(), turn = (rnd() - 0.5) * 0.1;
      for (let k = 0; k < 6; k++) { const w = wave(z * 9, k * 7, 5); c("vc", BOX, lerpHex(lerpHex(0x4c4842, 0x6e675d, tone), lerpHex(0x5d5348, 0x85796a, tone), w), 2.1 + (w - 0.5) * 0.07, (k + 0.5) * top / 6, z + (k % 2) * 0.14, turn + (w - 0.5) * 0.22, 0, (w - 0.5) * 0.05, 0.5 + (w - 0.5) * 0.12, top / 6 - 0.012, 0.4 + (w - 0.5) * 0.1); }
    }
    for (let z = -2.4; z < 7; z += 0.84) c("vc", BOX, lerpHex(0x8b8478, 0xa9a294, wave(z * 5, 1, 3)), 2.1, 0.79, z, (wave(z * 3, 4, 3) - 0.5) * 0.2, 0, 0, 0.62, 0.07, 0.72); // its cap slabs
    poster(scene, tx + 2.66, 2.3, tz - 0.6, Math.PI / 2, 1.6, 0.56, canvasTexture(320, 112, teaSign), 0.15);
    flagLines.push({ a: V(tx + 2.6, villageNow() ? 6.6 : 3.3, tz + 2), b: V(2.1, 3.0, -1.5), sag: 0.6 });
    if (villageNow()) flagLines.push(...roofLines(HAMLET)); // prayer flags strung roof to roof
  }

  if (hills) {
    rocks.push(...placed);
    const far = (k: string) => (k === "pine" || k === "deadtree" ? 105 : k === "boulder" ? 95 : 36); // drawn near you only (like Ch.8's)
    for (const l of [rocks, snowy]) l.sort((a, b) => b.z - a.z); // nearest first as you climb: the ones behind are then never shaded
    const near1 = placeNatureNear(scene, hills, rocks, false, far), near2 = placeNatureNear(scene, hills, snowy, true, far);
    cullNature = (x, z) => { near1(x, z); near2(x, z); };
  }
  // the forest: red rhododendrons, dense below the gorge, thinning into scree shrubs above it (instanced: 3 draw calls)
  const trees: { x: number; y: number; z: number; s: number }[] = [], shrubs: { x: number; y: number; z: number; s: number }[] = [];
  for (let k = 0; k < 4000 && trees.length < 540; k++) {
    const x = (rnd() - 0.5) * 170, z = 4 - rnd() * 108, dEdge = Math.abs(x) - 70;
    if (dEdge > 0 && rnd() < dEdge / 20) continue; // fewer high on the walls
    if (nearest(x, z, 2.8) || Math.abs(z - RIVER_Z) < 11 || Math.hypot(x - TEAHOUSE.x, z - TEAHOUSE.z) < TEAHOUSE.r + 1) continue;
    const y = terrain(x, z);
    if (rnd() < smooth(SNOW_START - 8, SNOW_START, y)) continue; // thinning, and gone below the snowline
    trees.push({ x, y, z, s: 0.8 + rnd() * 0.6 });
  }
  for (let k = 0; k < 2000 && shrubs.length < 170; k++) {
    const x = (rnd() - 0.5) * 120, z = -126 - rnd() * 90;
    if (nearest(x, z, 2.2) || Math.hypot(x - CAMP.x, z - CAMP.z) < CAMP.r + 1) continue;
    const y = terrain(x, z);
    if (snowAt(y, x, z) > 0.3) continue; // only on the bare patches
    shrubs.push({ x, y, z, s: 0.3 + rnd() * 0.45 });
  }
  trees.forEach((t, i) => { const h = vhash(i, 7); t.s *= nearest(t.x, t.z, 5) ? 0.75 + 0.3 * h : 0.62 + 0.95 * h ** 1.7; }); // saplings to old giants (small ones by the trail)
  const own = trees.length, south = seeded(53); // the wooded hill behind the hamlet (its own numbers: the layout's stay)
  for (let k = 0; k < 1500 && trees.length < own + 70; k++) { const x = (south() - 0.5) * 90, z = 15 + south() * 40, y = terrain(x, z); if (y > SNOW_START - 1 || Math.hypot(x + 14, z - 9) < 13 || Math.hypot(x, z - 8) < 9) continue; trees.push({ x, y, z, s: 0.9 + south() * 0.6 }); }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(), col = new THREE.Color();
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.55, 1, 1, 7, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.9 }), trees.length);
  // crowns near the trail are round and cast shadows; distant ones are low-detail and don't (the shadow pass draws every caster)
  const nearT = trees.map((t) => !!nearest(t.x, t.z, 9));
  const foliage = leafMat();
  const leaves = new THREE.InstancedMesh(leafCrown(30), foliage, nearT.filter(Boolean).length * 3);
  const leavesFar = new THREE.InstancedMesh(leafCrown(11, false), foliage, nearT.filter((n) => !n).length * 3 + shrubs.length);
  const flowers = new THREE.InstancedMesh(leafCrown(4, false), leafMat("bush"), trees.length * 5);
  const GREENS = [0x3d5c34, 0x4a6c36, 0x587c3a, 0x456238, 0x527236].map((h) => new THREE.Color(h)), REDS = [0xc8182e, 0xd8283e, 0xe84a62, 0xb01828, 0xf06a8a].map((h) => new THREE.Color(h));
  let li = 0, lf = 0, fi = 0;
  const crown = (near: boolean, m: THREE.Matrix4, c: THREE.Color) => { if (near) { leaves.setMatrixAt(li, m); leaves.setColorAt(li++, c); } else { leavesFar.setMatrixAt(lf, m); leavesFar.setColorAt(lf++, c); } };
  trees.forEach((t, i) => {
    const rn = i < own ? rnd : south;
    const h = (2.0 + rn() * 1.6) * t.s, lean = (rn() - 0.5) * 0.35;
    m4.compose(p3.set(t.x, t.y - 0.1, t.z), q.setFromEuler(e.set(lean, rn() * 6, (rn() - 0.5) * 0.35)), s3.set(0.2 * t.s, h, 0.2 * t.s)); trunks.setMatrixAt(i, m4);
    trunks.setColorAt(i, col.setHex(lerpHex(0x4a3a2e, 0x6a5848, rn())));
    for (let k = 0; k < 3; k++) {
      const a = rn() * 6.28, o = k ? (0.6 + rn() * 0.5) * t.s : 0, cy = t.y + h * (0.85 + rn() * 0.25), cx = t.x + Math.cos(a) * o, cz = t.z + Math.sin(a) * o, r = (1.1 + rn() * 0.6) * t.s;
      m4.compose(p3.set(cx, cy, cz), q.setFromEuler(e.set(0, rn() * 6, 0)), s3.set(r, r * 0.72, r)); crown(nearT[i], m4, GREENS[Math.floor(rn() * GREENS.length)]);
      if (k < 2) for (let f = 0; f < (k ? 1 : nearT[i] ? 3 : 2); f++) { // blossoms on the crown's surface
        const u = rn() * 6.28, v = 0.2 + rn() * 0.9, fx = cx + Math.cos(u) * Math.cos(v) * r * 0.95, fz = cz + Math.sin(u) * Math.cos(v) * r * 0.95, fy = cy + Math.sin(v) * r * 0.68;
        const fs = (0.2 + rn() * 0.12) * t.s;
        m4.compose(p3.set(fx, fy, fz), q.setFromEuler(e.set(rn() * 3, rn() * 3, 0)), s3.set(fs, fs, fs)); flowers.setMatrixAt(fi, m4); flowers.setColorAt(fi++, REDS[Math.floor(rn() * REDS.length)]);
      }
    }
  });
  shrubs.forEach((t) => { // juniper and dwarf rhododendron on the scree
    m4.compose(p3.set(t.x, t.y + 0.15 * t.s, t.z), q.setFromEuler(e.set(0, rnd() * 6, 0)), s3.set(t.s * 1.3, t.s * 0.6, t.s * 1.1)); crown(false, m4, col.setHex(lerpHex(0x3a4a2a, 0x5a6238, rnd())));
  });
  leaves.count = li; leavesFar.count = lf; flowers.count = fi;
  for (const m of [trunks, leaves]) { m.castShadow = true; m.receiveShadow = true; }
  for (const m of [leaves, leavesFar, flowers, trunks]) { // nearest first, as above
    const a = m.instanceMatrix.array, c = m.instanceColor!.array, A = a.slice(), C = c.slice(), order = Array.from({ length: m.count }, (_, i) => i).sort((i, j) => A[j * 16 + 14] - A[i * 16 + 14]);
    order.forEach((from, to) => { for (let k = 0; k < 16; k++) a[to * 16 + k] = A[from * 16 + k]; for (let k = 0; k < 3; k++) c[to * 3 + k] = C[from * 3 + k]; });
  }
  scene.add(trunks, leaves, leavesFar, flowers);

  // the checkpoints: a small cairn beside the trail with a pole of flags (the mid-bridge one is the bridge's own flags)
  CHECKPOINTS.forEach(([x, z], k) => {
    if (k === 3) return;
    const t = nearest(x, z, 3)!.p, side = k % 2 ? 1 : -1, cx = x - t.dz * side * 1.9, cz = z + t.dx * side * 1.9, y = terrain(cx, cz);
    for (let s = 0; s < 5; s++) c("vc", new THREE.CylinderGeometry(0.32 - s * 0.05, 0.36 - s * 0.05, 0.16, 7), lerpHex(0x7a756c, 0xa29d94, rnd()), cx, y + 0.08 + s * 0.15, cz, rnd() * 3);
    c("vc", new THREE.CylinderGeometry(0.03, 0.035, 2.4, 6), 0x6a4a2a, cx, y + 1.2, cz);
    flagLines.push({ a: V(cx, y + 2.35, cz), b: V(cx + t.dx * 2.4, terrain(cx + t.dx * 2.4, cz + t.dz * 2.4) + 0.3, cz + t.dz * 2.4), sag: 0.3 });
  });

  // base camp: the cairn with its flag lines, two tents with a stone windbreak, the sign
  {
    const y = campY, [cx, cz] = CAIRN;
    for (let s = 0; s < 8; s++) c("vc", new THREE.CylinderGeometry(0.9 - s * 0.1, 1.0 - s * 0.1, 0.22, 8), lerpHex(0x7a756c, 0xa29d94, rnd()), cx, y + 0.11 + s * 0.21, cz, rnd() * 3);
    c("vc", new THREE.CylinderGeometry(0.05, 0.06, 4.2, 6), 0x6a4a2a, cx, y + 2.1, cz);
    for (let k = 0; k < 7; k++) { // flag lines out to stones in a ring
      const a = (k / 7) * Math.PI * 2 + 0.3, r = 7 + rnd() * 2.5, bx = cx + Math.cos(a) * r, bz = cz + Math.sin(a) * r * 0.8;
      c("vc", new THREE.DodecahedronGeometry(0.35, 0), 0x8a857c, bx, terrain(bx, bz) + 0.15, bz, rnd() * 3);
      flagLines.push({ a: V(cx, y + 4.1, cz), b: V(bx, terrain(bx, bz) + 0.4, bz), sag: 0.5 });
    }
    const tri = new THREE.Shape([new THREE.Vector2(-0.95, 0), new THREE.Vector2(0.95, 0), new THREE.Vector2(0, 1.25)]);
    const tentGeo = new THREE.ExtrudeGeometry(tri, { depth: 2.2, bevelEnabled: false }).translate(0, 0, -1.1);
    for (const [tx, tz, ry, hex] of TENTS) {
      c("vc", tentGeo, hex, tx, y, tz, ry);
      c("vc", BOX, 0x2a2a30, tx + Math.sin(ry) * 1.11, y + 0.4, tz + Math.cos(ry) * 1.11, ry, 0, 0, 0.6, 0.8, 0.02); // the door flap
    }
    for (let a = 2.2; a < 4.4; a += 0.16) c("vc", rbox(0.5, 0.6, 0.4, 0.05), lerpHex(0x6e6a64, 0x8e8a82, rnd()), -4.3 + Math.cos(a) * 3.2, y + 0.3, CAMP.z + 2.8 + Math.sin(a) * 3.2, a); // a dry-stone windbreak
    c("vc", new THREE.CylinderGeometry(0.09, 0.11, 0.05, 10), 0x2a2d33, -3.9, y + 0.03, CAMP.z + 1.8); c("vc", new THREE.CylinderGeometry(0.03, 0.09, 0.06, 10), 0x2a2d33, -3.9, y + 0.31, CAMP.z + 1.8); c("k-glow", new THREE.CylinderGeometry(0.06, 0.06, 0.2, 10), 0xffd08a, -3.9, y + 0.16, CAMP.z + 1.8); // the camp lantern, between the tents
    for (const dx of [-0.7, 0.7]) c("vc", BOX, 0x5a3a22, SIGN[0] + dx, y + 0.9, SIGN[1], 0, 0, 0, 0.1, 1.8, 0.1);
    poster(scene, SIGN[0], y + 1.6, SIGN[1] + 0.06, 0, 1.6, 0.66, canvasTexture(384, 160, campSign), 0.1, false, true); // a solid board from behind
  }

  // prayer flags: every line, one instanced mesh, fluttering
  const FLAG_COLORS = [0x1e5bb8, 0xf5f1e6, 0xd8262e, 0x2f9e44, 0xf4c20d].map((h) => new THREE.Color(h));
  const spots: { p: THREE.Vector3; dir: THREE.Vector3; ph: number }[] = [];
  for (const { a, b, sag } of flagLines) {
    const mid = a.clone().lerp(b, 0.5); mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b), n = Math.max(3, Math.round(a.distanceTo(b) / 0.42));
    c("vc", new THREE.TubeGeometry(curve, 12, 0.008, 3, false), 0x2a2420, 0, 0, 0);
    for (let i = 1; i < n; i++) spots.push({ p: curve.getPoint(i / n), dir: curve.getTangent(i / n), ph: rnd() * 6 });
  }
  const flagGeo = new THREE.PlaneGeometry(0.28, 0.34); flagGeo.translate(0, -0.17, 0);
  const flags = new THREE.InstancedMesh(flagGeo, new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }), spots.length);
  spots.forEach((_, i) => flags.setColorAt(i, FLAG_COLORS[i % 5]));
  scene.add(flags);

  mergeBuckets(scene, { ...kitMats(), ...mats });

  const mist = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTexture(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,.9)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false, opacity: 0, color: 0xe4ecf6 })); mist.visible = false; scene.add(mist); // his breath, up in the cold
  const fm = new THREE.Matrix4(), fq = new THREE.Quaternion(), fe = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  return {
    /** The room's door: 0 shut … 1 open, on a white morning. */
    door(k: number) { leaf.rotation.y = 1.5 * k; outside.visible = k > 0; if (k > 0) { fill.color.setHex(0xfff0d8); fill.position.set(ROOM.x, 1.6, RZ1 + 0.3); fill.intensity = 14 * k; } else { fill.color.setHex(0x9fb0e0); fill.position.set(ROOM.x, ROOM.h - 0.3, ROOM.z + 0.5); fill.intensity = 0.8; } },
    /** The desk lamp's light: elsewhere, as strong as `power` (the camp lantern); no arguments: back on the desk. */
    lamp(at: [number, number, number] | null = null, power = 3.5) { if (at) lamp.position.set(...at); else lamp.position.set(DESK[0] - 0.5, 1.05, DESK[1] - 0.1); lamp.intensity = power; },
    /** The first sun on a face at camp. */
    key(at: [number, number, number] | null, power = 0) { if (at) { fill.color.setHex(0xffa860); fill.position.set(...at); fill.intensity = power; } else { fill.color.setHex(0x9fb0e0); fill.position.set(ROOM.x, ROOM.h - 0.3, ROOM.z + 0.5); fill.intensity = 0.8; } },
    /** Sunlight on the mountains over the height `line`, `k` strong. */
    dawn(line: number, k: number) { dawnU.value.set(line, k); },
    breathe(at: THREE.Vector3 | null, yaw = 0, t = 0) { mist.visible = !!at; if (!at) return; const p = (t % 2.9) / 1.6; mist.material.opacity = p < 1 ? 0.34 * Math.min(1, p * 7) * (1 - p) : 0; const f = 0.13 + 0.34 * p; mist.position.set(at.x - Math.sin(yaw) * f, at.y - 0.09 + 0.08 * p, at.z - Math.cos(yaw) * f); mist.scale.setScalar(0.07 + 0.32 * p); },
    /** The hills kit's pieces near (x, z) only. */
    cull(x: number, z: number) { cullNature(x, z); },
    update(t: number) {
      water.u.t.value = t;
      spots.forEach((f, i) => { fe.set(Math.sin(t * 2.4 + f.ph) * 0.4, Math.atan2(f.dir.x, f.dir.z) + Math.PI / 2, 0); flags.setMatrixAt(i, fm.compose(f.p, fq.setFromEuler(fe), one)); });
      flags.instanceMatrix.needsUpdate = true;
    },
  };
}
