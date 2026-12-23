import * as THREE from "three";
import { put, tint, rbox, mergeBuckets, solidBox, takeSolids } from "../engine/build";
import { room, poster, canvasTexture, kitMats, fitFont, type RoomSpec } from "../engine/kit";
import { furnish, interiorNow } from "../engine/kit-interior";
import { polished } from "../engine/surface";

// Ch.7's terminal at Tribhuvan, between the goodbyes at the curb and the take-off: yours to walk through. A ticket at
// check-in, your bag through the scanner and you through the arch, then the departure lounge (duty free, window seats)
// and gate 3. It stands upstairs in the airport set (ch7-scene's): the glass looks out on its real apron, jet and hills.

const S = -100; // (north of the consular hall, so nothing of it is in the view)
export const LOUNGE: RoomSpec = { x: -60, z: 46 + S, w: 22, d: 24, h: 6, t: 0.3, door: { side: "s", width: 2, height: 2.6, at: -7 } }; // inner x -71..-49, z -66..-42; the door is the way in from the curb (shut)
const X0 = LOUNGE.x - LOUNGE.w / 2, X1 = LOUNGE.x + LOUNGE.w / 2, Z0 = LOUNGE.z - LOUNGE.d / 2, Z1 = LOUNGE.z + LOUNGE.d / 2;
export const LY = 0.025;
export const LOUNGE_BOUNDS = { minX: X0 + 0.4, maxX: X1 - 0.4, minZ: Z0 + 0.6, maxZ: Z1 - 0.4 };
const P = Z0 + 12.5; // the glass partition: the check-in hall south of it, the departure lounge north
export const LOUNGE_SPAWN: [number, number] = [-60, P + 8];
export const SEAT_ROW = { x0: -67, x1: -56.5, z: Z0 + 2.2 }; // the window seats, facing the glass (north)
export const LOUNGE_DECOR: ReadonlyArray<readonly ["plant1" | "plant2" | "bin", number, number]> = [["plant2", -69.9, 35.1 + S], ["plant1", -49.8, 35.1 + S], ["bin", -55.2, P - 0.6], ["plant2", -55.3, P + 0.9], ["plant2", -49.9, P + 0.9], ["plant1", -70.1, Z1 - 0.9]]; // clear of the seat row and the shelves
export const SEAT_AT: [number, number] = [-61, SEAT_ROW.z]; // yours: the ninth chair (x0 + 8 x 0.75)
export const DUTY_FREE: [number, number] = [X1 - 2.2, 40 + S]; // where you browse (in front of the shelves on the east wall)
const GX = -53; // gate 3: a gate house in the glass wall
export const GATE: [number, number] = [GX, Z0 + 3.0]; // between its desks
const ARCH = -60.8, BELT = -58.7; // security: the arch you walk through, the belt beside it
/** The way to the plane, one spot after another: where, the prompt, the objective line while it's next. */
export const STEPS: ReadonlyArray<{ id: string; label: string; at: [number, number]; goal: string; hint: string }> = [
  { id: "check-in", label: "Check in", at: [-66.6, P + 4.1], goal: "Get your ticket at check-in", hint: "Kathmandu → Washington" },
  { id: "bag-drop", label: "Put your bag on the belt", at: [BELT, P + 3.2], goal: "Go through security", hint: "Your bag on the belt first" },
  { id: "bag-pick", label: "Take your bag", at: [BELT, P - 3.0], goal: "Walk through the scanner", hint: "Your bag is waiting on the other side" },
  { id: "board", label: "Board at gate 3", at: GATE, goal: "Board at gate 3", hint: "Duty free · window seats · take your time" },
];
export const PARTITION = P;
export const WINDOW_VIEW = { pos: new THREE.Vector3(-61, 1.45, Z0 + 6.5), look: new THREE.Vector3(-61.5, 1.55, Z0) }; // the row of seats, the glass, the apron beyond // from a window seat
export const DUTY_ITEMS = [
  ["Ilam tea", "Ilam tea. Mum has a whole cupboard of it. One more can't hurt."],
  ["A pashmina shawl", "Soft as anything. Too warm for Maryland in summer, they say. Maybe for the winters."],
  ["A singing bowl", "Ran a finger round the rim. It hummed for ages. So did I, a little."],
  ["A dhaka topi", "A proper dhaka topi. For the first Dashain away from home."],
  ["Momo masala", "A packet of momo masala. Some things you don't leave behind."],
] as const;

const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => (typeof document === "undefined" ? (null as unknown as THREE.Texture) : canvasTexture(w, h, draw)); // (no canvas in a test)

export function buildLounge(scene: THREE.Scene) {
  const g = new THREE.Group(); g.name = "lounge"; scene.add(g);
  takeSolids();
  const c = (key: string, geo: THREE.BufferGeometry, color: number, ...a: number[]) => put(key, tint(geo, color), ...(a as [number, number, number]));
  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const H = LOUNGE.h, T = LOUNGE.t!, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), DARK = 0x2b2d30, STEEL = 0xb4b9be;
  const boxes = room(LOUNGE, { wall: 0xe0d7c8, floor: 0x9a9286, holes: [new THREE.Box3(V(X0, 0.12, Z0 - T - 0.1), V(X1, H - 0.35, Z0 + 0.05))] });
  // the glass wall, floor to ceiling: a dark grid of mullions, clear panes, two columns (code-made: the kits have no curtain wall)
  for (let k = 0; k <= 10; k++) c("k-in-metal", BOX, DARK, X0 + 0.05 + k * 2.19, H / 2, Z0 - 0.08, 0, 0, 0, 0.1, H, 0.18);
  for (const y of [0.14, 2.1, 4.05, H - 0.32]) c("k-in-metal", BOX, DARK, LOUNGE.x, y, Z0 - 0.08, 0, 0, 0, LOUNGE.w, 0.09, 0.16);
  put("pane", BOX, LOUNGE.x, H / 2, Z0 - 0.08, 0, 0, 0, LOUNGE.w, H - 0.4, 0.02);
  for (const x of [X0 + 3 * 2.19, X0 + 6.5 * 2.19]) { c("k-in", new THREE.CylinderGeometry(0.34, 0.34, H, 24), 0xd5cab8, x, H / 2, Z0 + 0.6); c("k-in-metal", new THREE.CylinderGeometry(0.36, 0.36, 0.14, 24), STEEL, x, 0.1, Z0 + 0.6); c("k-in", BOX, 0xd5cab8, x, H - 0.18, LOUNGE.z, 0, 0, 0, 0.6, 0.36, LOUNGE.d); solidBox(x - 0.34, Z0 + 0.2, x + 0.34, Z0 + 0.94, H); }
  // a polished terrazzo floor over the plain one: stone chips, thin joints, the evening in its shine
  const chips = tex(1024, 1024, terrazzo); if (chips) { chips.wrapS = chips.wrapT = THREE.RepeatWrapping; chips.repeat.set(LOUNGE.w / 4, LOUNGE.d / 4); chips.anisotropy = 8; }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(LOUNGE.w, LOUNGE.d).rotateX(-Math.PI / 2), polished(chips, 0xb5a591, { panels: { at: [LOUNGE.x - 9, LOUNGE.z - LOUNGE.d / 4], step: [3, LOUNGE.d / 2], n: [7, 2], half: [0.6, 0.15], y: H - 0.03 }, glass: { z: Z0, x0: X0 + 0.05, x1: X1, h: H - 0.35, pitch: 2.19, rails: [2.1, 4.05] } }));
  floor.position.set(LOUNGE.x, LY + 0.001, LOUNGE.z); floor.receiveShadow = true; g.add(floor);
  // airport seating: linked blue seats on a beam, steel arms and feet (code-made: the kits only have armchairs). ry 0 faces -z; x, z = the first seat, the rest to its right
  const seats = (x: number, z: number, ry: number, n: number) => {
    const cs = Math.cos(ry), sn = Math.sin(ry), at = (key: string, geo: THREE.BufferGeometry, col: number, dx: number, y: number, dz: number, rx = 0, sx = 1, sy = 1, sz = 1) => c(key, geo, col, x + dx * cs + dz * sn, y, z - dx * sn + dz * cs, ry, rx, 0, sx, sy, sz);
    const L = (n - 1) * 0.75;
    for (let k = 0; k < n; k++) { at("k-in", rbox(0.64, 0.08, 0.5, 0.03), 0x24406b, k * 0.75, 0.45, 0, 0.06); at("k-in", rbox(0.64, 0.52, 0.07, 0.03), 0x24406b, k * 0.75, 0.76, 0.29, 0.2); }
    for (let k = 0; k <= n; k++) { const dx = (k - 0.5) * 0.75; at("k-in-metal", BOX, STEEL, dx, 0.66, 0.02, 0, 0.045, 0.03, 0.42); at("k-in-metal", BOX, STEEL, dx, 0.52, 0.16, 0, 0.035, 0.28, 0.04); }
    at("k-in-metal", BOX, STEEL, L / 2, 0.36, 0.08, 0, L + 0.75, 0.06, 0.08);
    for (let k = 0; k < n; k += 3) for (const dx of [Math.min(k * 0.75 + 0.2, L)]) { at("k-in-metal", BOX, STEEL, dx, 0.19, 0.08, 0, 0.06, 0.34, 0.07); at("k-in-metal", BOX, STEEL, dx, 0.045, 0.06, 0, 0.06, 0.04, 0.62); }
  };
  seats(SEAT_ROW.x0, SEAT_ROW.z, 0, 14); seats(SEAT_ROW.x0 + 13 * 0.75, SEAT_ROW.z + 0.78, Math.PI, 14); // the window seats, and a row back to back with them
  solidBox(SEAT_ROW.x0 - 0.35, SEAT_ROW.z - 0.3, SEAT_ROW.x1 + 0.35, SEAT_ROW.z + 1.06, 1.0);
  seats(X0 + 0.65, Z0 + 4.2, -Math.PI / 2, 5); solidBox(X0, Z0 + 3.8, X0 + 1.0, Z0 + 7.6, 1.0); // five more along the west wall
  for (const [x0, n] of [[-68, 7], [-57.9, 4]]) { seats(x0, Z0 + 7.0, 0, n); seats(x0 + (n - 1) * 0.75, Z0 + 7.78, Math.PI, n); solidBox(x0 - 0.35, Z0 + 6.7, x0 + (n - 1) * 0.75 + 0.35, Z0 + 8.06, 1.0); } // two more blocks in the middle
  seats(X1 - 0.65, P + 9, Math.PI / 2, 5); solidBox(X1 - 1, P + 5.6, X1, P + 9.4, 1.0); // and a row in the check-in hall
  // the partition: a waist-high panel, glass over it, open above; one way through, at security
  const D0 = ARCH - 0.75, D1 = ARCH + 0.75, B0 = BELT - 0.6, B1 = BELT + 0.6;
  for (const [a, b] of [[X0, D0], [D1, B0], [B1, X1]]) {
    c("k-in", BOX, 0xcabfae, (a + b) / 2, 0.5, P, 0, 0, 0, b - a, 1.0, 0.12); put("pane", BOX, (a + b) / 2, 2.1, P, 0, 0, 0, b - a, 2.2, 0.02); c("k-in-metal", BOX, DARK, (a + b) / 2, 1.02, P, 0, 0, 0, b - a, 0.06, 0.14);
    const n = Math.max(1, Math.round((b - a) / 2.2)); for (let k = 0; k <= n; k++) c("k-in-metal", BOX, DARK, a + (k * (b - a)) / n, 1.6, P, 0, 0, 0, 0.07, 3.2, 0.12);
  }
  c("k-in-metal", BOX, DARK, LOUNGE.x, 3.2, P, 0, 0, 0, LOUNGE.w, 0.1, 0.14);
  solidBox(X0, P - 0.1, D0 + 0.12, P + 0.1, 3.2); solidBox(D1 - 0.12, P - 0.1, X1, P + 0.1, 3.2);
  // check-in: three desks with their screens and baggage belts, the board over them (code-made: no airport pieces in the kits)
  for (const x of [-69.2, -66.6, -64.0]) {
    c("k-in", BOX, 0xc6bba9, x - 0.3, 0.52, P + 2.9, 0, 0, 0, 1.5, 1.04, 0.6); c("k-in", BOX, 0x2456a8, x - 0.3, 0.8, P + 3.21, 0, 0, 0, 1.5, 0.16, 0.01); c("k-in", BOX, DARK, x - 0.3, 1.07, P + 2.9, 0, 0, 0, 1.56, 0.05, 0.68);
    c("k-in", BOX, 0x1b1d22, x - 0.75, 1.28, P + 2.75, 0.25, 0, 0, 0.44, 0.3, 0.04); c("k-in-metal", BOX, STEEL, x + 0.8, 0.2, P + 2.9, 0, 0, 0, 0.66, 0.36, 1.3); c("k-in", BOX, 0x1d1e21, x + 0.8, 0.385, P + 2.9, 0, 0, 0, 0.54, 0.02, 1.28);
  }
  solidBox(X0, P, -62.85, P + 3.55, 1.1);
  const board = (x: number, y: number, z: number, w: number, h: number, text: string, bg = "#123c94", fg = "#ffffff") => { // a hanging sign
    c("k-in", BOX, 0x15181d, x, y, z, 0, 0, 0, w + 0.08, h + 0.08, 0.08); for (const s of [-1, 1]) c("k-in-metal", BOX, DARK, x + s * w * 0.4, (H + y + h / 2) / 2, z, 0, 0, 0, 0.04, H - y - h / 2, 0.04);
    poster(g, x, y, z + 0.045, 0, w, h, tex(1024, 96, sign(text, bg, fg, 1024)), 0.75, true);
  };
  board(-66.6, 3.9, P + 2.6, 5.4, 0.5, "CHECK-IN   चेक-इन"); board(-59.9, 3.75, P + 0.3, 4.2, 0.4, "SECURITY CHECK   सुरक्षा जाँच", "#17202c", "#ffc24a");
  // security: the arch, a belt through the scanner, trays, a belted lane up to it
  for (const s of [-1, 1]) c("k-in", BOX, 0xd8dade, ARCH + s * 0.66, 1.12, P, 0, 0, 0, 0.18, 2.24, 0.7);
  c("k-in", BOX, 0xd8dade, ARCH, 2.33, P, 0, 0, 0, 1.5, 0.3, 0.7);
  c("k-in", BOX, 0xd8dade, BELT, 1.0, P, 0, 0, 0, 1.1, 1.2, 1.7); c("k-in", BOX, 0x2456a8, BELT, 1.42, P, 0, 0, 0, 1.11, 0.14, 1.71); // the scanner
  for (const s of [-1, 1]) c("k-in", BOX, 0x141518, BELT, 0.98, P + s * 0.855, 0, 0, 0, 0.74, 0.5, 0.01); // its rubber curtains
  c("k-in", BOX, 0x1d1e21, BELT, 0.72, P + 0.1, 0, 0, 0, 0.72, 0.08, 4.8); for (const s of [-1, 1]) c("k-in-metal", BOX, STEEL, BELT + s * 0.42, 0.72, P + 0.1, 0, 0, 0, 0.1, 0.14, 4.8);
  for (const dz of [-2.0, -1.2, 1.4, 2.2]) for (const s of [-1, 1]) c("k-in-metal", BOX, STEEL, BELT + s * 0.42, 0.34, P + dz, 0, 0, 0, 0.06, 0.66, 0.06);
  for (let k = 0; k < 4; k++) c("k-in", BOX, 0x7d858c, BELT + 0.95, 0.5 + k * 0.07, P + 2.2, 0, 0, 0, 0.42, 0.05, 0.6); c("k-in-metal", BOX, STEEL, BELT + 0.95, 0.24, P + 2.2, 0, 0, 0, 0.44, 0.46, 0.62);
  solidBox(B0, P - 2.35, B1, P + 2.55, 1.0); solidBox(BELT + 0.7, P + 1.85, BELT + 1.2, P + 2.55, 0.8);
  for (const x of [-62.4, -57.2]) { for (const dz of [3.9, 5.7]) { c("k-in-metal", new THREE.CylinderGeometry(0.03, 0.03, 0.95, 10), STEEL, x, 0.475, P + dz); c("k-in-metal", new THREE.CylinderGeometry(0.16, 0.16, 0.03, 16), STEEL, x, 0.03, P + dz); } c("k-in", BOX, 0x2456a8, x, 0.9, P + 4.8, 0, 0, 0, 0.01, 0.06, 1.8); solidBox(x - 0.05, P + 3.8, x + 0.05, P + 5.8, 1.0); }
  // the check-in hall's walls: a big departures screen, a welcome
  const flights = tex(768, 432, departures);
  c("k-in", BOX, 0x15181d, X0 + 0.04, 2.4, P + 7, 0, 0, 0, 0.08, 1.66, 2.86); poster(g, X0 + 0.085, 2.4, P + 7, Math.PI / 2, 2.7, 1.52, flights, 0.9, true);
  poster(g, X1 - 0.02, 2.6, P + 7.5, -Math.PI / 2, 4.2, 0.62, tex(1024, 96, sign("NAMASTE   नमस्ते", "#7a2a1e", "#ffd9a0", 1024)), 0.5, true);
  for (const [piece, x, z] of LOUNGE_DECOR) furnish(piece, x, z, 0, LY, 1); // plants, a bin: interior kit; no-ops until it has loaded
  // gate 3: a gate house in the glass wall with steel doors, two desks and a belted lane, departure screens over it
  c("k-in", BOX, 0xc6bba9, GX, 1.55, Z0 + 0.8, 0, 0, 0, 4.4, 3.1, 1.7); c("k-in-metal", BOX, DARK, GX, 3.13, Z0 + 0.8, 0, 0, 0, 4.5, 0.08, 1.8);
  c("k-in-metal", BOX, DARK, GX, 1.2, Z0 + 1.655, 0, 0, 0, 2.1, 2.4, 0.03);
  for (const s of [-1, 1]) {
    c("k-in-metal", BOX, 0x9aa0a6, GX + s * 0.49, 1.17, Z0 + 1.68, 0, 0, 0, 0.93, 2.26, 0.04); c("k-in-metal", BOX, 0x3a4c5c, GX + s * 0.3, 1.45, Z0 + 1.705, 0, 0, 0, 0.16, 1.1, 0.01); // a leaf and its narrow window
    c("k-in", BOX, 0xb7ab98, GX + s * 1.75, 0.53, Z0 + 2.5, 0, 0, 0, 1.3, 1.06, 0.6); c("k-in", BOX, DARK, GX + s * 1.75, 1.08, Z0 + 2.5, 0, 0, 0, 1.36, 0.05, 0.68); // a desk
    c("k-in", BOX, 0x1b1d22, GX + s * 1.75, 1.28, Z0 + 2.4, 0, 0, 0, 0.46, 0.3, 0.04); solidBox(GX + s * 1.75 - 0.65, Z0 + 2.2, GX + s * 1.75 + 0.65, Z0 + 2.8, 1.1);
    for (const z of [3.1, 4.5]) { c("k-in-metal", new THREE.CylinderGeometry(0.03, 0.03, 0.95, 10), STEEL, GX + s * 0.95, 0.475, Z0 + z); c("k-in-metal", new THREE.CylinderGeometry(0.16, 0.16, 0.03, 16), STEEL, GX + s * 0.95, 0.03, Z0 + z); }
    c("k-in", BOX, 0x2456a8, GX + s * 0.95, 0.9, Z0 + 3.8, 0, 0, 0, 0.01, 0.06, 1.4); solidBox(GX + s * 0.95 - 0.05, Z0 + 3.0, GX + s * 0.95 + 0.05, Z0 + 4.6, 1.0);
  }
  solidBox(GX - 2.2, Z0, GX + 2.2, Z0 + 1.7, 3.1);
  poster(g, GX, 2.75, Z0 + 1.67, 0, 2.6, 0.5, tex(512, 96, sign("GATE 3 · BOARDING", "#17202c", "#ffc24a")), 0.7, true);
  for (const s of [-1, 1]) { c("k-in", BOX, 0x15181d, GX + s * 0.86, 3.85, Z0 + 1.7, 0, 0.12, 0, 1.62, 0.96, 0.07); c("k-in-metal", BOX, DARK, GX + s * 0.86, (H + 4.2) / 2, Z0 + 1.68, 0, 0, 0, 0.06, H - 4.2, 0.06); poster(g, GX + s * 0.86, 3.845, Z0 + 1.745, 0, 1.54, 0.87, flights, 0.9, true).rotation.x = 0.12; }
  // the way in from the terminal: steel doors, shut behind you
  for (const s of [-1, 1]) c("k-in-metal", BOX, 0x9aa0a6, LOUNGE.x - 7 + s * 0.5, 1.3, Z1 + 0.1, 0, 0, 0, 0.98, 2.6, 0.08);
  solidBox(LOUNGE.x - 8, Z1, LOUNGE.x - 6, Z1 + T, 2.6);
  // duty free: shelves along the east wall, a counter, goods in bright packs; its sign
  const shelfX = X1 - 0.35;
  const SHELVES = [37.0, 38.6, 40.2, 41.8, 43.4].map((z) => z + S), LEVELS = [0.333, 0.646, 0.96, 1.274, 1.588]; // bookcases side by side, their shelf heights (the kit's)
  for (const z of SHELVES) if (!(interiorNow() && furnish("bookshelf", shelfX, z, Math.PI / 2, LY, 1))) c("k-in", BOX, 0xe8e0d0, shelfX, 1.1, z, 0, 0, 0, 0.38, 2.2, 1.16);
  const goods = [0x7e2c22, 0xb98a35, 0x3e6147, 0x2b456e, 0xd2c7b2, 0x5f3a26];
  SHELVES.forEach((z, i) => LEVELS.forEach((y, j) => { for (const dz of [-0.36, 0, 0.36]) { const h = 0.16 + ((i + j) % 3) * 0.04; c("k-in", BOX, goods[(i * 5 + j * 3 + (dz < 0 ? 0 : dz > 0 ? 2 : 1)) % goods.length], shelfX - 0.02, LY + y + h / 2, z + dz, 0, 0, 0, 0.24, h, 0.26); c("k-in", BOX, 0xe6dcc6, shelfX - 0.142, LY + y + h * 0.5, z + dz, 0, 0, 0, 0.004, h * 0.34, 0.2); /* its label */ } }));
  c("k-in", BOX, 0x6b5a48, X1 - 2.0, 0.5, 44.6 + S, 0, 0, 0, 1.6, 1.0, 0.6); c("k-in", BOX, 0xd9d4ca, X1 - 2.0, 1.02, 44.6 + S, 0, 0, 0, 1.64, 0.04, 0.64); // the till
  solidBox(X1 - 0.6, 36.2 + S, X1, 44.2 + S, 2.2); solidBox(X1 - 2.8, 44.3 + S, X1 - 1.2, 44.9 + S, 1.1);
  poster(g, X1 - 0.02, 2.75, 40 + S, -Math.PI / 2, 3.2, 0.6, tex(512, 96, sign("DUTY FREE", "#14324f", "#ffd447")), 0.5, true);
  const merged = mergeBuckets(g, { ...kitMats(), pane: new THREE.MeshStandardMaterial({ color: 0xc8d2d8, transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0.1, depthWrite: false }) });
  merged.pane.castShadow = false; // (the evening sun comes through it)
  // what moves at security: a belt across the arch until your bag is on its way, the arch's lamps (red, then green), your bag
  const lamp = new THREE.MeshBasicMaterial({ color: 0xff3b30, toneMapped: false }), across = new THREE.Mesh(tint(new THREE.BoxGeometry(1.2, 0.07, 0.01), 0x2456a8), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
  across.position.set(ARCH, 0.95, P + 0.3); g.add(across);
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.3, 0.01), lamp); l.position.set(ARCH + s * 0.66, 1.4, P + 0.356); g.add(l); }
  const bag = new THREE.Group(), cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  for (const [geo, col, y, z] of [[rbox(0.4, 0.26, 0.6, 0.06), 0x7a2f2a, 0.13, 0], [rbox(0.34, 0.03, 0.4, 0.01), 0x2a2d33, 0.27, 0], [new THREE.BoxGeometry(0.2, 0.03, 0.05), 0x2a2d33, 0.16, 0.32]] as [THREE.BufferGeometry, number, number, number][]) { const m = new THREE.Mesh(tint(geo, col), cloth); m.position.set(0, y, z); m.castShadow = true; bag.add(m); }
  bag.position.set(BELT, 0.77, P + 2.1); bag.visible = false; g.add(bag);
  const barrier = new THREE.Box3(V(ARCH - 0.7, 0, P - 0.1), V(ARCH + 0.7, 3.2, P + 0.1));
  const solids = takeSolids();
  g.visible = false;
  return {
    group: g, colliders: [...boxes, ...solids.boxes, barrier],
    /** Your bag goes on the belt: the way through the arch opens. */
    send() { bag.visible = true; across.visible = false; lamp.color.setHex(0x2ee06a); barrier.translate(V(0, 0, 1e4)); },
    /** The bag rolls through the scanner (0.9 m/s) and waits at the belt's end. */
    step(dt: number) { if (bag.visible) bag.position.z = Math.max(P - 1.9, bag.position.z - dt * 0.9); },
    /** Picks the bag up, if it has come out. */
    take() { if (!bag.visible || bag.position.z > P - 1.2) return false; bag.visible = false; return true; },
  };
}

function sign(text: string, bg: string, fg: string, w = 512) {
  return (g: CanvasRenderingContext2D) => { g.fillStyle = bg; g.fillRect(0, 0, w, 96); g.fillStyle = fg; fitFont(g, text, w - 42, 52, "800"); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, 50); };
}
/** Terrazzo, 4 m of it: chips of stone in a warm ground, a joint every 2 m. */
function terrazzo(g: CanvasRenderingContext2D) {
  let n = 7; const r = () => (n = (n * 16807) % 2147483647) / 2147483647, tone = ["#8f7d66", "#d9c9ae", "#a89176", "#efe3cc", "#6f6254", "#b9835e"];
  g.fillStyle = "#b8a78c"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 9000; i++) { g.fillStyle = tone[i % 6]; g.globalAlpha = 0.35 + r() * 0.5; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 1 + r() * 3.2, 1 + r() * 2, r() * 3, 0, Math.PI * 2); g.fill(); }
  g.globalAlpha = 1; g.fillStyle = "#7d6d58"; for (const k of [0, 512]) { g.fillRect(k, 0, 3, 1024); g.fillRect(0, k, 1024, 3); }
}
/** The departures screen (places only, no airlines). */
function departures(g: CanvasRenderingContext2D) {
  g.fillStyle = "#0b2a6b"; g.fillRect(0, 0, 768, 432); g.fillStyle = "#123c94"; g.fillRect(0, 0, 768, 74);
  g.textBaseline = "middle"; g.fillStyle = "#fff"; g.font = "700 40px Arial, sans-serif"; g.fillText("DEPARTURES", 28, 39); g.fillStyle = "#ffd447"; g.font = "600 28px Arial, sans-serif"; g.fillText("प्रस्थान", 330, 39);
  [["18:05", "Pokhara", "1", "DEPARTED"], ["18:20", "Delhi", "2", "DEPARTED"], ["18:45", "Washington", "3", "BOARDING"], ["19:10", "Doha", "4", "ON TIME"], ["19:35", "Bangkok", "5", "ON TIME"], ["20:15", "Lukla", "1", "TOMORROW"]].forEach(([t, to, gate, st], i) => {
    const y = 108 + i * 56; if (i % 2) { g.fillStyle = "#0f3380"; g.fillRect(0, y - 28, 768, 56); }
    g.font = "600 30px Arial, sans-serif"; g.fillStyle = "#ffd447"; g.fillText(t, 28, y); g.fillStyle = "#fff"; g.fillText(to, 160, y); g.fillText(gate, 440, y); g.fillStyle = st === "BOARDING" ? "#7dff9a" : "#cfe0ff"; g.fillText(st, 520, y);
  });
}
