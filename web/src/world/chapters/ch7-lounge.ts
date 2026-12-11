import * as THREE from "three";
import { put, tint, mergeBuckets, solidBox, takeSolids } from "../engine/build";
import { room, poster, canvasTexture, kitMats, fitFont, type RoomSpec } from "../engine/kit";
import { furnish, interiorNow } from "../engine/kit-interior";
import { prop } from "../engine/kit-props";

// Ch.7's departure lounge at Tribhuvan, between the goodbyes at the curb and the take-off: a stop you can explore (or
// board straight away). Duty free to browse, window seats with the apron outside, and a luggage trolley to race round
// the cones (push it: it rolls in front of you; the course is timed, lap after lap, until you let go).

export const LOUNGE: RoomSpec = { x: -60, z: 40, w: 22, d: 12, h: 4, t: 0.3, door: { side: "s", width: 2, height: 2.6, at: -7 } }; // inner x -71..-49, z 34..46
const X0 = LOUNGE.x - LOUNGE.w / 2, X1 = LOUNGE.x + LOUNGE.w / 2, Z0 = LOUNGE.z - LOUNGE.d / 2, Z1 = LOUNGE.z + LOUNGE.d / 2;
export const LY = 0.025;
export const LOUNGE_BOUNDS = { minX: X0 + 0.4, maxX: X1 - 0.4, minZ: Z0 + 0.6, maxZ: Z1 - 0.4 };
export const LOUNGE_SPAWN: [number, number] = [-60, 43];
export const SEAT_ROW = { x0: -67, x1: -56.5, z: Z0 + 2.2 }; // the window seats, facing the glass (north)
export const LOUNGE_DECOR: ReadonlyArray<readonly ["plant1" | "plant2" | "floorlamp" | "bin", number, number]> = [["plant2", -69.3, 35.2], ["plant1", -54.6, 35.2], ["floorlamp", -52.8, 35.0], ["bin", -57.5, 45.3]]; // clear of the seat row, the cones and the shelves
export const SEAT_AT: [number, number] = [-61, SEAT_ROW.z]; // yours: the ninth chair (x0 + 8 x 0.75)
export const DUTY_FREE: [number, number] = [X1 - 2.2, 40]; // where you browse (in front of the shelves on the east wall)
export const GATE: [number, number] = [LOUNGE.x - 7, Z1 - 1.0]; // gate 3's door, on the south wall
export const TROLLEY_AT: [number, number] = [-68.5, 44.2]; // parked by the west wall
export const CONES: [number, number][] = [[-63, 41], [-56, 39.5], [-54, 43.5], [-60, 44.6], [-66, 42.2]]; // the course: round them in order
export const WINDOW_VIEW = { pos: new THREE.Vector3(-61, 1.45, Z0 + 6.5), look: new THREE.Vector3(-61.5, 1.55, Z0) }; // the row of seats, the glass, the apron beyond // from a window seat
export const DUTY_ITEMS = [
  ["Ilam tea", "Ilam tea. Mum has a whole cupboard of it. One more can't hurt."],
  ["A pashmina shawl", "Soft as anything. Too warm for Maryland in summer, they say. Maybe for the winters."],
  ["A singing bowl", "Ran a finger round the rim. It hummed for ages. So did I, a little."],
  ["A dhaka topi", "A proper dhaka topi. For the first Dashain away from home."],
  ["Momo masala", "A packet of momo masala. Some things you don't leave behind."],
] as const;

/** The race: pass the cones in order (within 1.4 m), a lap is all five; returns what happened this step. Pure. */
export interface Race { next: number; t: number; laps: number; best: number; last: number; running: boolean }
export const newRace = (): Race => ({ next: 0, t: 0, laps: 0, best: 0, last: 0, running: false });
export function raceStep(r: Race, dt: number, x: number, z: number): "start" | "cone" | "lap" | null {
  if (r.running) r.t += dt;
  const [cx, cz] = CONES[r.next];
  if (Math.hypot(x - cx, z - cz) > 1.4) return null;
  if (r.next === 0 && !r.running) { r.running = true; r.t = 0; r.next = 1; return "start"; }
  r.next = (r.next + 1) % CONES.length;
  if (r.next === 1 && r.running) { r.laps++; r.last = r.t; r.best = r.best ? Math.min(r.best, r.t) : r.t; r.t = 0; return "lap"; } // back at the first cone: a lap
  return "cone";
}

const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => (typeof document === "undefined" ? (null as unknown as THREE.Texture) : canvasTexture(w, h, draw)); // (no canvas in a test)

export function buildLounge(scene: THREE.Scene) {
  const g = new THREE.Group(); g.name = "lounge"; scene.add(g);
  takeSolids();
  const c = (key: string, geo: THREE.BufferGeometry, color: number, ...a: number[]) => put(key, tint(geo, color), ...(a as [number, number, number]));
  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const boxes = room(LOUNGE, { wall: 0xe4ddd0, floor: 0x9a9286 });
  for (let k = 0; k < 4; k++) put("k-glow", tint(BOX, 0xfff1dc), LOUNGE.x - 8 + k * 5.3, LOUNGE.h - 0.03, LOUNGE.z, 0, 0, 0, 2.4, 0.02, 0.5); // ceiling panels
  // the window wall: the apron, the hills and a jet at its stand, painted (the glass a frame of mullions over it)
  poster(g, LOUNGE.x, 1.9, Z0 + 0.03, 0, LOUNGE.w - 1.2, 3.0, tex(2048, 280, apron), 0.55, true);
  for (let k = 0; k <= 8; k++) c("k-in-metal", BOX, 0x3a3d44, X0 + 0.6 + k * ((LOUNGE.w - 1.2) / 8), 1.9, Z0 + 0.06, 0, 0, 0, 0.08, 3.0, 0.06);
  // the window seats: a row of linked chairs facing the glass
  for (let k = 0; k < 14; k++) { const x = SEAT_ROW.x0 + k * 0.75; if (prop("k-in", "loungeChair", x, SEAT_ROW.z, Math.PI, LY, 1.45)) continue; /* Kenney's lounge chairs (front +z: turned to the glass), else the boxes */ c("k-in", BOX, 0x2a55a8, x, 0.45, SEAT_ROW.z, 0, 0, 0, 0.6, 0.08, 0.55); c("k-in", BOX, 0x2a55a8, x, 0.8, SEAT_ROW.z + 0.26, 0, 0, 0, 0.6, 0.6, 0.06); }
  c("k-in-metal", BOX, 0x8e949c, (SEAT_ROW.x0 + SEAT_ROW.x1) / 2, 0.22, SEAT_ROW.z, 0, 0, 0, SEAT_ROW.x1 - SEAT_ROW.x0 + 0.6, 0.05, 0.1);
  solidBox(SEAT_ROW.x0 - 0.35, SEAT_ROW.z - 0.3, SEAT_ROW.x1 + 0.35, SEAT_ROW.z + 0.32, 1.0);
  for (const [piece, x, z] of LOUNGE_DECOR) furnish(piece, x, z, 0, LY, 1); // plants at the row's ends, a lamp, a bin by the gate: interior kit; no-ops until it has loaded
  // duty free: shelves along the east wall, a counter, goods in bright packs; its sign
  const shelfX = X1 - 0.35;
  const SHELVES = [37.0, 38.6, 40.2, 41.8, 43.4], LEVELS = [0.333, 0.646, 0.96, 1.274, 1.588]; // bookcases side by side, their shelf heights (the kit's)
  for (const z of SHELVES) if (!(interiorNow() && furnish("bookshelf", shelfX, z, Math.PI / 2, LY, 1))) c("k-in", BOX, 0xe8e0d0, shelfX, 1.1, z, 0, 0, 0, 0.38, 2.2, 1.16);
  const goods = [0xc0392b, 0xf2c230, 0x2f9e44, 0x2a55a8, 0xe8e0d0, 0x8a4a2a];
  SHELVES.forEach((z, i) => LEVELS.forEach((y, j) => { for (const dz of [-0.36, 0, 0.36]) { const h = 0.16 + ((i + j) % 3) * 0.04; c("k-in", BOX, goods[(i * 5 + j * 3 + (dz < 0 ? 0 : dz > 0 ? 2 : 1)) % goods.length], shelfX - 0.02, LY + y + h / 2, z + dz, 0, 0, 0, 0.24, h, 0.26); } }));
  c("k-in", BOX, 0x6b5a48, X1 - 2.0, 0.5, 44.6, 0, 0, 0, 1.6, 1.0, 0.6); c("k-in", BOX, 0xd9d4ca, X1 - 2.0, 1.02, 44.6, 0, 0, 0, 1.64, 0.04, 0.64); // the till
  solidBox(X1 - 0.6, 36.2, X1, 44.2, 2.2); solidBox(X1 - 2.8, 44.3, X1 - 1.2, 44.9, 1.1);
  poster(g, X1 - 0.02, 2.75, 40, -Math.PI / 2, 3.2, 0.6, tex(512, 96, sign("DUTY FREE", "#14324f", "#ffd447")), 0.5, true);
  // gate 3: its sign over the door
  poster(g, GATE[0], 2.85, Z1 - 0.02, Math.PI, 2.4, 0.5, tex(512, 96, sign("GATE 3 · BOARDING", "#1a1226", "#ffb347")), 0.6, true);
  // the course: five cones
  for (const [x, z] of CONES) { c("vc", new THREE.ConeGeometry(0.2, 0.55, 12), 0xff6a1a, x, 0.3, z); c("vc", new THREE.CylinderGeometry(0.15, 0.15, 0.06, 12), 0xf4f4f0, x, 0.36, z); }
  mergeBuckets(g, kitMats());
  // the trolley: a frame, a handle, two bags; a group it can be pushed in
  const trolley = new THREE.Group(), tm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.4 });
  const part = (w: number, h: number, d: number, x: number, y: number, z: number, col: number) => { const m = new THREE.Mesh(tint(new THREE.BoxGeometry(w, h, d), col), tm); m.position.set(x, y, z); m.castShadow = true; trolley.add(m); };
  part(0.6, 0.04, 0.9, 0, 0.18, 0, 0x8e949c); part(0.04, 0.8, 0.04, -0.28, 0.55, 0.42, 0x8e949c); part(0.04, 0.8, 0.04, 0.28, 0.55, 0.42, 0x8e949c); part(0.6, 0.04, 0.04, 0, 0.95, 0.44, 0x2a2d33);
  part(0.5, 0.35, 0.6, 0, 0.38, -0.05, 0xc0392b); part(0.4, 0.25, 0.45, 0, 0.68, -0.05, 0x2a55a8); // the bags
  for (const [x, z] of [[-0.25, -0.38], [0.25, -0.38], [-0.25, 0.38], [0.25, 0.38]]) part(0.05, 0.12, 0.12, x, 0.06, z, 0x1a1226);
  trolley.position.set(TROLLEY_AT[0], LY, TROLLEY_AT[1]); g.add(trolley);
  const solids = takeSolids();
  g.visible = false;
  return { group: g, colliders: [...boxes, ...solids.boxes], trolley };
}

function sign(text: string, bg: string, fg: string) {
  return (g: CanvasRenderingContext2D) => { g.fillStyle = bg; g.fillRect(0, 0, 512, 96); g.fillStyle = fg; fitFont(g, text, 470, 52, "800"); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 256, 50); };
}
function apron(g: CanvasRenderingContext2D) {
  g.scale(2, 2); // (drawn at 1024 x 140, on a canvas twice that)
  const w = 1024, h = 140, sky = g.createLinearGradient(0, 0, 0, 80); sky.addColorStop(0, "#f2b27a"); sky.addColorStop(1, "#f6dcc0");
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.fillStyle = "#8a9a8a"; g.beginPath(); g.moveTo(0, 74); for (let x = 0; x <= w; x += 32) g.lineTo(x, 62 - Math.abs(Math.sin(x * 0.011)) * 22 - Math.abs(Math.sin(x * 0.031)) * 8); g.lineTo(w, 80); g.lineTo(0, 80); g.fill(); // the hills round the valley
  g.fillStyle = "#f4f4f8"; g.beginPath(); g.moveTo(300, 46); g.lineTo(340, 24); g.lineTo(372, 44); g.fill(); g.beginPath(); g.moveTo(620, 44); g.lineTo(668, 18); g.lineTo(700, 42); g.fill(); // snow peaks far off
  g.fillStyle = "#5a5c62"; g.fillRect(0, 80, w, h - 80); g.fillStyle = "#e8d070"; for (let x = 0; x < w; x += 60) g.fillRect(x, 118, 30, 3); // the apron, its lines
  // a jet at its stand, side on: white, a grey-blue stripe, no livery
  g.fillStyle = "#f4f4f2"; g.beginPath(); g.ellipse(560, 96, 170, 14, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(700, 92); g.lineTo(748, 52); g.lineTo(760, 52); g.lineTo(738, 94); g.fill(); // the tail
  g.fillStyle = "#c9ccd4"; g.beginPath(); g.moveTo(520, 98); g.lineTo(600, 98); g.lineTo(640, 122); g.lineTo(610, 122); g.fill(); // a wing
  g.fillStyle = "#5c7a9a"; g.fillRect(400, 96, 320, 3);
  g.fillStyle = "#2a3040"; for (let x = 420; x < 690; x += 10) g.fillRect(x, 89, 4, 3); // windows
  g.fillStyle = "#2a2d33"; for (const x of [470, 600, 615]) g.fillRect(x, 108, 6, 14); // the gear
}
