import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { put, rbox, mergeBuckets, tint, seeded } from "../engine/build";
import { room, chair, plant, poster, windowLight, canvasTexture, fitFont, kitMats, type RoomSpec } from "../engine/kit";
import { heightfield, broadleaf, wave } from "../engine/nature";
import { farCity } from "./ch1-street";
import { buildVillage, villageNow, PAINTS } from "../engine/kit-village";
import { HOUSE_DIMS, type HouseModel } from "./ch8-kits";
import { prop, house, propsNow, kenneyCar } from "../engine/kit-props";
import { kanchH } from "./ch2-trip";
import { polished } from "../engine/surface";
import { airside, parkFleet, STAND } from "./ch7-airfield";

// Ch.7 "Take-off": the consular section's waiting hall (playable), and three off-map goodbye sets, each shown only during
// its own shot: DarkMatter's studio (Ch.6's, built at the origin), home, and Tribhuvan International Airport.
export const Y = 0.025;
export const EX = -60; // the hall sits west of the studio
export const HALL: RoomSpec = { x: EX, z: 0, w: 16, d: 12, h: 3.8, t: 0.3, door: { side: "s", width: 2, height: 2.6 } }; // inner x EX-8..EX+8, z -6..6
export const COUNTER_Z = -3.3; // the counter's front: the officers sit behind glass, north of it
export const WINDOWS = [EX - 5.4, EX - 1.8, EX + 1.8, EX + 5.4]; // windows 1-4: 1 and 3 mid-interview, 2 is yours, 4 closed
export const MY_WINDOW = WINDOWS[1];
/** Where the applicants stand at a window, and where its officer sits behind the glass (facing them). */
export const AT_WINDOW = (k: number) => ({ applicant: [WINDOWS[k], Y, COUNTER_Z + 0.7] as [number, number, number], officer: [WINDOWS[k], Y, COUNTER_Z - 1.55] as [number, number, number] });
/** The interview at window 2: where you stand (its centre, 0.65 m back from the counter, square to it), the over-the-
 *  shoulder camera (0.7 m right of your head, a little above and behind) and where it looks (below the officer's face,
 *  so his face sits in the upper third, clear of the quiz panel in the lower half). */
export const INTERVIEW = {
  stand: [MY_WINDOW, COUNTER_Z + 0.65] as [number, number],
  cam: [MY_WINDOW + 0.7, 1.88, COUNTER_Z + 1.55] as [number, number, number],
  look: [MY_WINDOW - 0.08, 1.12, COUNTER_Z - 1.55] as [number, number, number],
  face: [MY_WINDOW, 1.6, COUNTER_Z - 1.55] as [number, number, number], // the officer's face (he sits centred in window 2)
};
export const BOARD: [number, number, number] = [EX + 3.6, 3.3, COUNTER_Z + 0.03]; // the "now serving" display, over the windows
export const SEATS = Array.from({ length: 12 }, (_, i) => [EX - 8 + 1.1 + (i % 6) * 0.85, 2.7 + Math.floor(i / 6) * 1.3] as [number, number]); // the waiting chairs (two rows of six)
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const B = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.Box3(V(x0, y0, z0), V(x1, y1, z1));
const BOX = new THREE.BoxGeometry(1, 1, 1), BALL = new THREE.SphereGeometry(1, 14, 10);
const CYL = (r: number, h: number, n = 10) => new THREE.CylinderGeometry(r, r, h, n);
const IX0 = HALL.x - HALL.w / 2, IX1 = HALL.x + HALL.w / 2, IZ0 = HALL.z - HALL.d / 2, IZ1 = HALL.z + HALL.d / 2;

/** The hall's furniture for the body and camera: the counter with its glass (full height), the two rows of chairs, the
 *  queue lane's belts, the plants. The middle of the room stays free to walk to window 2. */
export const HALL_FURNITURE = [
  B(IX0, 0, IZ0, IX1, HALL.h, COUNTER_Z), // the counter, and its glass up to the soffit: nobody walks through
  B(IX0 + 0.4, 0, 2.3, EX - 2.2, 1.0, 4.3), // the chairs
  B(EX + 2, 0, -1.25, EX + 7.4, 1.0, -1.05), B(EX + 2, 0, 0.45, EX + 7.4, 1.0, 0.65), // the belts
  B(IX1 - 0.75, 0, IZ1 - 0.75, IX1, 1.2, IZ1), B(IX0, 0, IZ1 - 0.75, IX0 + 0.75, 1.2, IZ1), // plants by the door
  B(IX1 - 0.7, 0, COUNTER_Z, IX1, 1.2, COUNTER_Z + 0.9), B(IX0, 0, COUNTER_Z, IX0 + 0.7, 1.2, COUNTER_Z + 0.9), B(IX0 + 0.25, 0, -1.75, IX0 + 1.15, 1.6, -0.95), // plants at the counter's ends, the leaflet stand
];

function sign(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) { return canvasTexture(w, h, (g) => draw(g, w, h)); }
const centred = (g: CanvasRenderingContext2D, t: string, x: number, y: number, maxW: number, size: number, weight = "700") => { fitFont(g, t, maxW, size, weight); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y); };

const NAVY = "#14327a";
/** Honed stone tiles, 4 x 4 of them (60 cm each): a soft cloudy grey-brown, each a shade of its own, thin joints. */
function stoneTiles(g: CanvasRenderingContext2D) {
  let n = 11; const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 146 + r() * 12; g.fillStyle = `rgb(${v + 8}, ${v}, ${v - 9})`; g.fillRect(i * 256, j * 256, 256, 256); }
  for (let k = 0; k < 420; k++) { const x = r() * 1024, y = r() * 1024, s = 20 + r() * 90, q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, r() > 0.5 ? "rgba(205, 193, 176, .09)" : "rgba(96, 86, 75, .06)"); q.addColorStop(1, "rgba(0, 0, 0, 0)"); g.fillStyle = q; g.fillRect(x - s, y - s, s * 2, s * 2); }
  g.fillStyle = "#7a7064"; for (let k = 0; k < 4; k++) { g.fillRect(k * 256, 0, 3, 1024); g.fillRect(0, k * 256, 1024, 3); }
}
/** The student visa guide's cover: a statue with a torch against a morning sky, drawn here. */
function visaGuide(g: CanvasRenderingContext2D) {
  const sky = g.createLinearGradient(0, 150, 0, 594); sky.addColorStop(0, "#3f86c9"); sky.addColorStop(1, "#cfe5f2"); g.fillStyle = sky; g.fillRect(0, 0, 512, 594);
  g.fillStyle = NAVY; g.fillRect(0, 0, 512, 150); g.fillStyle = "#fff"; centred(g, "F-1 Visa", 256, 50, 440, 58); centred(g, "Guide", 256, 110, 440, 54);
  const path = (col: string, ...p: number[]) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < p.length; i += 2) if (i) g.lineTo(p[i], p[i + 1]); else g.moveTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
  path("#5f9c88", 200, 594, 214, 400, 236, 340, 292, 340, 316, 400, 334, 594); path("#4d8674", 250, 594, 262, 360, 292, 340, 316, 400, 334, 594); // the robe
  path("#5f9c88", 236, 352, 176, 232, 196, 224, 262, 340); path("#4d8674", 170, 236, 178, 206, 200, 206, 204, 230); path("#f6b93b", 178, 206, 172, 184, 188, 162, 204, 184, 200, 206); // the raised arm and the torch
  path("#4d8674", 300, 372, 352, 392, 340, 470, 296, 450); g.fillStyle = "#6fae99"; g.beginPath(); g.ellipse(266, 306, 24, 30, 0, 0, Math.PI * 2); g.fill(); // the tablet, the head
  for (let k = -3; k <= 3; k++) { const a = k * 0.36; path("#5f9c88", 266 + Math.sin(a - 0.1) * 24, 290 - Math.cos(a - 0.1) * 12, 266 + Math.sin(a) * 58, 292 - Math.cos(a) * 50, 266 + Math.sin(a + 0.1) * 24, 290 - Math.cos(a + 0.1) * 12); } // the crown
}

/** The consular section's waiting hall, after the owner's picture: a blue sign, the flag and the embassy's name in plain letters (never its seal). Returns the "now serving"
 *  display's setter. */
export function buildHall(scene: THREE.Scene) {
  const c = (key: string, geo: THREE.BufferGeometry, color: number, ...a: number[]) => put(key, tint(geo, color), ...(a as [number, number, number]));
  room(HALL, { wall: 0xeadfcb, floor: 0xb9b3a8, panels: false });
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { c("k-in-metal", BOX, 0xcfccc4, EX - 6 + i * 3, HALL.h - 0.012, -1.9 + j * 2.7, 0, 0, 0, 1.0, 0.02, 0.7); c("k-glow", BOX, 0xfff0d6, EX - 6 + i * 3, HALL.h - 0.03, -1.9 + j * 2.7, 0, 0, 0, 0.9, 0.02, 0.6); } // square ceiling lights
  windowLight(IX0, 1.7, 2.5, Math.PI / 2, 2.2, 1.4); windowLight(IX1, 1.7, 2.5, -Math.PI / 2, 2.2, 1.4);
  const tiles = typeof document === "undefined" ? null : canvasTexture(1024, 1024, stoneTiles); if (tiles) { tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(HALL.w / 2.4, HALL.d / 2.4); tiles.anisotropy = 8; }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALL.w, HALL.d).rotateX(-Math.PI / 2), polished(tiles, 0xffffff, { panels: { at: [EX - 6, -1.9], step: [3, 2.7], n: [5, 3], half: [0.45, 0.3], y: HALL.h - 0.03 }, glass: { z: COUNTER_Z, x0: IX0, x1: IX1, h: HALL.h, pitch: 3.6, rails: [1.08, 2.62], tones: { low: [0.1, 0.05, 0.025], mid: [0.95, 0.88, 0.76], top: [0.6, 0.55, 0.47], split: 1.08 } } }));
  floor.position.set(EX, Y + 0.001, HALL.z); floor.receiveShadow = true; scene.add(floor);
  // the counter: wood below, a stone top, clear glass up to the soffit (a faint tint, see "pane"), the officers' side behind
  c("k-in", rbox(HALL.w, 1.05, 0.6, 0.02), 0x5a3520, EX, 0.525, COUNTER_Z - 0.3);
  for (const y of [0.4, 0.74]) c("k-in", BOX, 0x1e120b, EX, y, COUNTER_Z + 0.001, 0, 0, 0, HALL.w, 0.012, 0.006); for (let x = IX0 + 1.8; x < IX1; x += 1.8) c("k-in", BOX, 0x1e120b, x, 0.56, COUNTER_Z + 0.001, 0, 0, 0, 0.012, 0.98, 0.006); // its panel joints
  c("k-in-metal", BOX, 0x2a2420, EX, 0.05, COUNTER_Z + 0.004, 0, 0, 0, HALL.w, 0.1, 0.012); // the kick plate
  c("k-in", rbox(HALL.w, 0.05, 0.75, 0.01), 0xd9d4ca, EX, 1.075, COUNTER_Z - 0.3);
  c("pane", BOX, 0xdfeef4, EX, 1.9, COUNTER_Z - 0.32, 0, 0, 0, HALL.w, 1.6, 0.02);
  c("k-in", BOX, 0xd8d2c6, EX, 3.2, COUNTER_Z - 0.3, 0, 0, 0, HALL.w, 1.2, 0.3); // the soffit over the glass
  for (const x of [IX0 + 0.05, ...WINDOWS.slice(0, -1).map((w, k) => (w + WINDOWS[k + 1]) / 2), IX1 - 0.05]) c("k-in-metal", BOX, 0x8e949c, x, 1.9, COUNTER_Z - 0.3, 0, 0, 0, 0.06, 1.6, 0.06); // mullions, between the windows
  WINDOWS.forEach((x, k) => {
    for (const dx of [-1.3, 1.3]) c("k-in", BOX, 0xcfc8ba, x + dx, 1.9, COUNTER_Z - 1.1, 0, 0, 0, 0.06, 1.6, 1.5); // booth partitions
    c("k-in-metal", BOX, 0x8e949c, x, 1.25, COUNTER_Z - 0.1, 0, 0, 0, 0.5, 0.02, 0.3); // the document tray
    if (k === 3) c("k-in", BOX, 0xd9d4ca, x, 1.9, COUNTER_Z - 0.36, 0, 0, 0, 2.5, 1.55, 0.02); // window 4: its blind is down
    else { // a desk, a monitor, a chair for the officer
      c("k-in", BOX, 0x2b2f35, x + 0.55, 1.12, COUNTER_Z - 0.95, 0.3, 0, 0, 0.5, 0.32, 0.04);
      c("k-in", rbox(1.4, 0.04, 0.6, 0.01), 0xd9d4ca, x, 0.75, COUNTER_Z - 0.95);
      c("k-in", BOX, 0x2c4566, x, 0.5, COUNTER_Z - 1.75, 0, 0, 0, 0.5, 0.08, 0.5); c("k-in", BOX, 0x2c4566, x, 0.85, COUNTER_Z - 2.0, 0, 0, 0, 0.5, 0.6, 0.06);
    }
  });
  for (const [x, z] of SEATS) chair(x, z); // two rows facing the windows
  for (const [x, z] of [SEATS[1], SEATS[8], SEATS[11]]) c("k-in", BOX, 0xf6f3ea, x + 0.05, 0.52, z, 0.3, 0, 0, 0.21, 0.01, 0.3); // forms left on empty chairs
  for (const z of [-1.15, 0.55]) for (let x = EX + 2.1; x <= EX + 7.35; x += 1.75) { // the queue lane: posts and belts
    c("k-in-metal", CYL(0.035, 0.95, 14), 0xb9bec4, x, 0.475, z); c("k-in-metal", CYL(0.18, 0.05, 20), 0xb9bec4, x, 0.045, z); c("k-in-metal", CYL(0.045, 0.1, 14), 0x2a2d33, x, 0.93, z);
  }
  for (const z of [-1.15, 0.55]) c("k-in", BOX, 0xa81e22, EX + 4.72, 0.92, z, 0, 0, 0, 5.25, 0.07, 0.01);
  c("k-in", BOX, 0xa81e22, EX + 7.35, 0.92, -0.3, 0, 0, 0, 0.01, 0.07, 1.7); // the lane's end
  for (const [x, z, s] of [[IX1 - 0.4, IZ1 - 0.4, 1.4], [IX0 + 0.4, IZ1 - 0.4, 1.4], [IX1 - 0.45, COUNTER_Z + 0.5, 1.9], [IX0 + 0.45, COUNTER_Z + 0.5, 1.9], [EX - 3.6, IZ0 + 0.7, 1.7], [EX + 3.6, IZ0 + 0.7, 1.7]]) plant(x, z, s, 0, 0xe6e2da); // two of them behind the glass
  poster(scene, EX, 1.9, IZ0 + 0.03, 0, HALL.w, 2.2, sign(1024, 140, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, "#fbf3e2"); q.addColorStop(1, "#d9cfbd"); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = "rgba(120, 110, 96, .35)"; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 3, h); g.fillRect(0, 92, w, 3); }), 0.55, true); // frosted partitions behind the officers, lit from the back office
  const hallLight = [-4, 4].map((dx) => { const l = new THREE.PointLight(0xffe0b8, 11, 13, 1.6); l.position.set(EX + dx, HALL.h - 0.5, 0.5); return l; });
  scene.add(...hallLight);
  // signs: the section (plain text), each window's number, the big "now serving" display, a notice
  const section = sign(1024, 128, (g, w, h) => { g.fillStyle = NAVY; g.fillRect(0, 0, w, h); g.fillStyle = "#f7f4ea"; centred(g, "Consular Section", w / 2, h / 2 + 4, w - 120, 92, "700"); });
  c("k-in-metal", BOX, 0xb08a45, EX - 4, 3.36, COUNTER_Z - 0.14, 0, 0, 0, 4.72, 0.68, 0.06); poster(scene, EX - 4, 3.36, COUNTER_Z - 0.1, 0, 4.64, 0.6, section, 0.3, true);
  WINDOWS.forEach((x, k) => {
    const n = sign(128, 64, (g, w, h) => { g.fillStyle = NAVY; g.fillRect(0, 0, w, h); g.fillStyle = "#f2efe6"; centred(g, String(k + 1), w / 2, h / 2, w - 10, 44, "700"); });
    poster(scene, x, 2.8, COUNTER_Z + 0.02, 0, 0.46, 0.24, n, 0.35, true);
  });
  let serving = "", servingWin = "";
  const board = sign(512, 192, (g) => drawServing(g, "", ""));
  function drawServing(g: CanvasRenderingContext2D, token: string, win: string) {
    g.fillStyle = "#0a0f14"; g.fillRect(0, 0, 512, 192);
    g.fillStyle = "#8a96a6"; centred(g, "NOW SERVING", 256, 34, 460, 28, "600");
    g.fillStyle = "#ffb21e"; centred(g, token ? `Token ${token}` : "—", 256, 98, 460, 64, "800");
    if (win) { g.fillStyle = "#f4f2ec"; centred(g, `Window ${win}`, 256, 160, 460, 34, "700"); }
  }
  poster(scene, ...BOARD, 0, 1.6, 0.6, board, 1, true);
  const wall = sign(768, 1200, (g, w, h) => { // on the wall by window 4: the flag, the embassy's name in plain letters, the notice board
    g.fillStyle = "#e6dac4"; g.fillRect(0, 0, w, h); const fx = 204, fy = 34, fw = 360, fh = 234;
    for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#f6f3ee" : "#b22234"; g.fillRect(fx, fy + (i * fh) / 13, fw, fh / 13 + 0.6); }
    g.fillStyle = "#2f2f6b"; g.fillRect(fx, fy, fw * 0.4, (fh * 7) / 13); g.fillStyle = "#fff";
    for (let r = 0; r < 9; r++) for (let k = 0; k < (r % 2 ? 5 : 6); k++) { g.beginPath(); g.arc(fx + 12 + (k + (r % 2) / 2) * 24.4, fy + 10 + r * 13.4, 3.4, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = NAVY; centred(g, "U.S. Embassy", w / 2, 336, w - 80, 88, "700"); centred(g, "Kathmandu", w / 2, 430, w - 80, 80, "700");
    g.fillRect(84, 520, w - 168, 640); g.textAlign = "left"; g.fillStyle = "#fff"; fitFont(g, "Please Note:", 500, 60, "700"); g.fillText("Please Note:", 128, 594); g.fillRect(128, 644, w - 256, 3);
    ["Have your passport", "Bring your documents", "Wait for your number", "Phones on silent"].forEach((t, i) => { const y = 722 + i * 104; g.fillStyle = "#fff"; fitFont(g, t, 430, 44, "500"); g.fillText(t, 194, y); g.fillStyle = "#7ddc6a"; g.font = "700 48px Arial, sans-serif"; g.fillText("✓", 130, y); });
  });
  poster(scene, IX1 - 0.012, 2.1, -1.6, -Math.PI / 2, 1.8, 2.81, wall, 0.08, true);
  { // the leaflet stand: a leaning rack with a guide's poster and two shelves of leaflets
    const x = IX0 + 0.7, z = -1.35, ry = 0.75, at = (dx: number, dz: number) => [x + dx * Math.cos(ry) + dz * Math.sin(ry), z - dx * Math.sin(ry) + dz * Math.cos(ry)];
    const p = (col: number, dx: number, y: number, dz: number, rx: number, sx: number, sy: number, sz: number) => { const [px, pz] = at(dx, dz); c("k-in", BOX, col, px, y, pz, ry, rx, 0, sx, sy, sz); };
    p(0x33373d, 0, 0.8, 0, -0.14, 0.72, 1.6, 0.05); p(0x33373d, 0, 0.03, 0.1, 0, 0.74, 0.06, 0.5); p(0x2a2d33, 0, 0.52, 0.12, 0, 0.7, 0.03, 0.14); p(0x2a2d33, 0, 0.2, 0.16, 0, 0.7, 0.03, 0.14);
    [[-0.17, 0x2f6fb5], [0.17, 0xd8d2c4]].forEach(([dx, col], k) => { p(col, dx, 0.38, 0.14, -0.14, 0.26, 0.34, 0.03); p(k ? 0x7a2a2e : 0x24406b, dx, 0.69, 0.1, -0.14, 0.26, 0.3, 0.03); });
    const [px, pz] = at(0, -0.018), guide = poster(scene, px, 1.2, pz, ry, 0.62, 0.72, sign(512, 594, visaGuide), 0.15, true); guide.rotation.order = "YXZ"; guide.rotation.x = -0.14;
  }
  // the glass: clear, a faint cool tint and a soft reflection, not a mirror; it doesn't hide the officers
  const pane = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.14, roughness: 0.05, metalness: 0, envMapIntensity: 0.6, depthWrite: false });
  mergeBuckets(scene, { ...kitMats(), pane });
  return {
    lights: hallLight,
    /** The "now serving" display: a token, and the window it goes to. */
    setServing(token: string | number, win: string | number = "") {
      const t = String(token), w = String(win);
      if (t === serving && w === servingWin) return;
      serving = t; servingWin = w;
      const g = (board.image as HTMLCanvasElement).getContext?.("2d");
      if (g) drawServing(g, t, w);
      board.needsUpdate = true;
    },
  };
}

// ---------- the airliner (one merged mesh; local +x is forward, wheels at y 0) ----------
/** Puts a jet model in the airliner's frame whatever axes its file used: the tail fin's top sits on the fuselage's line,
 *  far behind the middle, so where the highest points lie tells the fuselage's axis and its back; turned so the nose is +x. */
export function squareJet(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.computeBoundingBox(); const b = geo.boundingBox!, c = b.getCenter(new THREE.Vector3()), p = geo.getAttribute("position");
  const top = b.max.y - (b.max.y - b.min.y) * 0.05; let sx = 0, sz = 0, n = 0;
  for (let i = 0; i < p.count; i++) if (p.getY(i) >= top) { sx += p.getX(i) - c.x; sz += p.getZ(i) - c.z; n++; }
  if (!n) return geo;
  const tail = Math.abs(sx) >= Math.abs(sz) ? new THREE.Vector2(Math.sign(sx), 0) : new THREE.Vector2(0, Math.sign(sz)); // where the fin is
  geo.rotateY(Math.atan2(-tail.y, -tail.x)); // the fin to -x, so the nose points +x
  return geo;
}

/** The jet's landmarks (convert-jumbo.mjs): its extents, the fuselage's top and belly at the middle, where the fin rises. */
export type JetMarks = { x0: number; x1: number; y1: number; z1: number; ftop: number; fbot: number; finX: number; frad: number };
/** Our own paint for the jumbo, drawn here (1024 px): the top half is the side view (the body and the fin), the bottom half
 *  the top view (the wings and tailplanes, plain). A white fuselage with faint panel lines, a window row, door outlines and a thin burgundy
 *  cheatline over a grey belly; a deep burgundy fin; plain darker grey wings. No name, emblem or livery. */
export function jetTexture(L: JetMarks): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const cv = document.createElement("canvas"); cv.width = cv.height = 1024; const g = cv.getContext("2d"); if (!g) return null;
  const X = (x: number) => ((x - L.x0) / (L.x1 - L.x0)) * 1024, Y = (y: number) => 512 - (y / L.y1) * 512, Z = (z: number) => 1024 - ((z + L.z1) / (2 * L.z1)) * 512;
  const px = 1024 / (L.x1 - L.x0), py = 512 / L.y1, h = L.ftop - L.fbot, BURG = "#5c0632";
  // the side: white, the grey belly, the cheatline, panel lines, doors, windows; the fin
  g.fillStyle = "#f1f0ec"; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "#b8bcc1"; g.fillRect(0, Y(L.fbot + h * 0.3), 1024, 512 - Y(L.fbot + h * 0.3));
  g.fillStyle = BURG; g.fillRect(0, Y(L.fbot + h * 0.4), 1024, Math.max(2, 0.14 * py));
  g.strokeStyle = "rgba(40,44,52,.10)"; g.lineWidth = 1; for (let x = L.x0; x < L.x1; x += 2.2) { g.beginPath(); g.moveTo(X(x), Y(L.ftop + 0.5)); g.lineTo(X(x), Y(L.fbot)); g.stroke(); }
  g.strokeStyle = "rgba(40,44,52,.35)"; g.lineWidth = 1.5;
  for (const x of [L.x1 - 4.2, L.x1 - 13, -2, -9.5, L.finX + 1.5]) g.strokeRect(X(x), Y(L.fbot + h * 0.82), 0.9 * px, h * 0.48 * py); // the doors
  g.fillStyle = "rgba(34,40,54,.22)"; g.fillRect(X(L.finX + 1), Y(L.fbot + h * 0.66) - 0.06 * py, X(L.x1 - 5.0) - X(L.finX + 1), 0.44 * py); /* the window band, a shade darker than the skin */ g.fillStyle = "#2a3140"; for (let x = L.x1 - 5.4; x > L.finX + 1; x -= 0.62) if (![L.x1 - 4.2, L.x1 - 13, -2, -9.5].some((d) => x > d - 0.4 && x < d + 1.2)) g.fillRect(X(x), Y(L.fbot + h * 0.66), 0.24 * px, 0.32 * py); // the window row
  g.fillStyle = BURG; g.fillRect(0, 0, X(L.finX + 2.5), Y(L.fbot + h * 0.72)); // the whole fin (and the tail cone's top)
  // the top: the wings, darker grey, the flaps along their trailing edges, a panel line or two
  g.fillStyle = "#9aa0a8"; g.fillRect(0, 512, 1024, 512);
  g.fillStyle = "#c3c7cc"; g.fillRect(0, Z(L.frad), 1024, Z(-L.frad) - Z(L.frad)); // (the fuselage's top, if seen from above: lighter)
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function airliner(): THREE.BufferGeometry {
  const W = 0xf2f2f0, G = 0xc9ccd0, T = 0x1f4e8c, R = 0xc8342a, D = 0x1b1d24;
  const parts = [
    tint(new THREE.CylinderGeometry(1.95, 1.95, 28, 24).rotateZ(Math.PI / 2).translate(0, 3.2, 0), W),
    tint(new THREE.SphereGeometry(1.95, 24, 14).scale(2.2, 1, 1).translate(14, 3.2, 0), W),
    tint(new THREE.CylinderGeometry(0.45, 1.95, 7.5, 24).rotateZ(Math.PI / 2).translate(-17.7, 3.75, 0), W),
    tint(new THREE.BoxGeometry(26, 0.4, 3.94).translate(0.5, 3.55, 0), D), // the window band
    tint(new THREE.BoxGeometry(29, 0.22, 3.95).translate(-0.5, 2.85, 0), R), // the cheatline
    tint(new THREE.BoxGeometry(22, 0.9, 3.7).translate(0, 1.55, 0), G), // the belly
    tint(new THREE.BoxGeometry(1.2, 0.5, 3.0).translate(17.2, 3.75, 0), D), // the cockpit windows
    ...[-1, 1].map((s) => tint(new THREE.BoxGeometry(5, 0.32, 16).rotateY(s * 0.42).translate(-2.2, 2.2, s * 9.6), G)), // the wings, swept
    ...[-1, 1].map((s) => tint(new THREE.CylinderGeometry(0.85, 0.75, 3.4, 16).rotateZ(Math.PI / 2).translate(1.2, 1.45, s * 5.6), W)), // the engines
    ...[-1, 1].map((s) => tint(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 16).rotateZ(Math.PI / 2).translate(2.95, 1.45, s * 5.6), D)),
    tint(new THREE.BoxGeometry(5, 6.6, 0.32).rotateZ(0.45).translate(-19, 7.2, 0), T), // the fin
    ...[-1, 1].map((s) => tint(new THREE.BoxGeometry(3.4, 0.24, 6).rotateY(s * 0.35).translate(-19.8, 4.1, s * 3.4), G)), // the tailplanes
    ...[[12, 0], [-1.5, 1.6], [-1.5, -1.6]].map(([x, z]) => tint(new THREE.CylinderGeometry(0.45, 0.45, 0.35, 12).rotateX(Math.PI / 2).translate(x, 0.45, z), D)), // the wheels
    ...[[12, 0], [-1.5, 1.6], [-1.5, -1.6]].map(([x, z]) => tint(new THREE.BoxGeometry(0.18, 1.2, 0.18).translate(x, 1.1, z), G)),
  ];
  return mergeGeometries(parts)!;
}

// ---------- the flight: where the plane is in each shot (s: seconds into the shot) ----------
export const HOME = { x: 150, z: 0 }, TIA = { x: 0, z: 1500 }, SKY = { x: 2000, z: 0 }, OCEAN = { x: 4000, z: 0 }, USA = { x: 6000, z: 0 };
export const CURB = { x: TIA.x - 150, z: TIA.z - 90 }; // the departures curb, in front of the terminal (it faces -z)
export const FLAGS = { x: TIA.x + 200, z: TIA.z + 40 }; // a hill of prayer flags past the runway's end
const RUN0 = TIA.x - 420, ACC = 14, LIFT = 3.2, CLIMB = Math.tan(THREE.MathUtils.degToRad(12));
/** Wheels up at Tribhuvan: the end of the take-off run, lift-off, the climb out over the valley (s 0..7). */
export function takeoffAt(s: number) {
  const t = s + 3, x = RUN0 + 0.5 * ACC * t * t, xl = RUN0 + 0.5 * ACC * (LIFT + 3) ** 2;
  const y = t <= LIFT + 3 ? 0 : (x - xl) * CLIMB * THREE.MathUtils.smoothstep(t, LIFT + 3, LIFT + 4.2);
  return { x, y, z: TIA.z, pitch: t <= LIFT + 2.6 ? 0 : 0.2 * THREE.MathUtils.smoothstep(t, LIFT + 2.6, LIFT + 3.8), roll: 0 };
}
/** Over the Himalayas at sunset: cruising east along the range, high above its snows (s 0..10). */
export const cruiseAt = (s: number) => ({ x: SKY.x - 260 + 55 * s, y: 430, z: SKY.z, pitch: 0, roll: 0.05 * Math.sin(s * 0.6) });
/** Night over the ocean (s 0..7). */
export const oceanAt = (s: number) => ({ x: OCEAN.x - 150 + 50 * s, y: 260, z: OCEAN.z, pitch: 0, roll: 0 });
/** Dawn: the approach, the flare and the touchdown on an American runway (s 0..8). */
export function landingAt(s: number) {
  const x = USA.x - 600 + 72 * s - 2.2 * s * s, touch = 6.4;
  const y = s >= touch ? 0 : Math.max(0, 33 * (1 - s / touch) ** 1.25);
  return { x, y, z: USA.z, pitch: s < touch - 1.5 ? 0.03 : s < touch ? 0.09 : 0.09 * (1 - THREE.MathUtils.smoothstep(s, touch, touch + 1)), roll: 0 };
}
export type PlaneAt = ReturnType<typeof takeoffAt>;
/** n+1 points of a flight path, offset (the camera's rail riding along, or its look target). */
export const along = (f: (s: number) => PlaneAt, dur: number, off: [number, number, number], n = 8): [number, number, number][] =>
  Array.from({ length: n + 1 }, (_, k) => { const p = f((k / n) * dur); return [p.x + off[0], p.y + off[1], p.z + off[2]]; });

/** A gradient sky dome over the sky shader (stops: [height 0..1, colour]); drawn under everything else. */
function skyDome(cx: number, cz: number, r: number, stops: [number, number][]) {
  const g = new THREE.SphereGeometry(r, 32, 16), pos = g.getAttribute("position"), col: number[] = [], c0 = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.max(0, pos.getY(i) / r);
    let k = 0; while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
    const [t0, a] = stops[k], [t1, b] = stops[k + 1];
    c0.set(a).lerp(new THREE.Color(b), THREE.MathUtils.smoothstep(t, t0, t1)); col.push(c0.r, c0.g, c0.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  put("sky", g, cx, 0, cz);
}

/** The goodbye sets, each its own hidden group (the studio is Ch.6's, built by the chapter), and the plane. */
const HOUSES = Object.keys(HOUSE_DIMS) as HouseModel[];
export function buildSets(scene: THREE.Scene) {
  const rnd = seeded(71);
  const c = (key: string, geo: THREE.BufferGeometry, color: number, ...a: number[]) => put(key, tint(geo, color), ...(a as [number, number, number]));
  const mats: Record<string, THREE.Material> = {
    ...kitMats(), far: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
    peaks: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, fog: false }),
    sky: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
    sea: new THREE.MeshStandardMaterial({ color: 0x0a1a33, roughness: 0.22, metalness: 0.25 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };
  const groups = Object.fromEntries(["home", "tia", "sky", "ocean", "usa"].map((k) => { const g = new THREE.Group(); g.name = `set-${k}`; g.visible = false; scene.add(g); return [k, g]; })) as Record<"home" | "tia" | "sky" | "ocean" | "usa", THREE.Group>;
  const merge = (g: THREE.Group) => { const m = mergeBuckets(g, mats); if (g.name === "set-tia") m.far.name = "hills"; if (m.sky) { m.sky.castShadow = m.sky.receiveShadow = false; m.sky.renderOrder = 1; m.sky.frustumCulled = false; } };
  const FLAG = [0x2f6fb5, 0xf4efe6, 0xc8342a, 0x2f8a4a, 0xf2c230];
  const flags = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, n: number, size: number) => {
    const ry = -Math.atan2(bz - az, bx - ax);
    for (let i = 1; i < n; i++) { const u = i / n; c("vc", BOX, FLAG[i % 5], ax + (bx - ax) * u, ay + (by - ay) * u - size * 2.5 * 4 * u * (1 - u) - size * 0.55, az + (bz - az) * u, ry + (rnd() - 0.5) * 0.4, 0, (rnd() - 0.5) * 0.2, size * 0.8, size, 0.01); }
  };

  // ======== home: a Kathmandu house behind its gate, a taxi waiting ========
  {
    const { x: hx, z: hz } = HOME;
    c("flat", BOX, 0x6f6b66, hx, 0.02, hz, 0, 0, 0, 60, 0.04, 40); // the lane and the yard
    c("flat", BOX, 0x8f8a80, hx, 0.03, hz + 6, 0, 0, 0, 14, 0.04, 6);
    const KP = !!propsNow(), VS = villageNow(); // the kits, when in: Kenney's fence, planters, box, taxi; the village kit's houses (else the boxes below)
    for (const s of [-1, 1]) { // the compound wall (Kenney's fence), the gate pillars (code-made: no kit piece is a gate post)
      if (KP) for (let k = 0; k < 3; k++) prop("vc", "fence", hx + s * (3.25 + k * 1.9), hz + 3.6, 0, 0, 4);
      else { c("vc", BOX, 0x9a4632, hx + s * 5.2, 0.8, hz + 3.6, 0, 0, 0, 6.4, 1.6, 0.25); c("vc", BOX, 0xd8d3ca, hx + s * 5.2, 1.65, hz + 3.6, 0, 0, 0, 6.5, 0.1, 0.32); }
      c("vc", rbox(0.6, 2.2, 0.6, 0.04), 0x9a4632, hx + s * 1.7, 1.1, hz + 3.6); c("vc", rbox(0.75, 0.18, 0.75, 0.03), 0xd8d3ca, hx + s * 1.7, 2.28, hz + 3.6);
    }
    const fz = hz + 9.5; // the house, its front (door) toward -z: three storeys, stone below, whitewash above; the neighbours modern (painted, a water tank)
    if (VS) buildVillage(groups.home, VS, [
      { x: hx, y: 0, z: fz + 4, ry: Math.PI, w: 5, d: 4, floors: 3, paint: PAINTS.whitewash },
      { x: hx - 9.5, y: 0, z: fz + 3, ry: Math.PI, w: 4, d: 3, floors: 2, paint: PAINTS.blue, modern: true },
      { x: hx + 9.5, y: 0, z: fz + 3, ry: Math.PI, w: 4, d: 3, floors: 3, paint: PAINTS.pink, modern: true },
    ]);
    else {
      c("vc", BOX, 0x9a4632, hx, 4.8, fz + 4, 0, 0, 0, 10, 9.6, 8);
      for (let f = 0; f < 3; f++) {
        c("vc", BOX, 0xece6da, hx, f * 3.2 + 3.15, fz - 0.03, 0, 0, 0, 10.2, 0.22, 0.12);
        for (const x of f === 0 ? [-3.2, 3.2] : [-3.2, 0, 3.2]) {
          c("vc", BOX, 0x4a2e1c, hx + x, f * 3.2 + 1.6, fz - 0.04, 0, 0, 0, 1.3, 1.5, 0.1);
          c("vc", BOX, 0x22262e, hx + x, f * 3.2 + 1.6, fz - 0.08, 0, 0, 0, 1.0, 1.2, 0.02);
          for (const dx of [-0.25, 0.25]) c("vc", BOX, 0x5e3a22, hx + x + dx, f * 3.2 + 1.6, fz - 0.1, 0, 0, 0, 0.05, 1.2, 0.03);
          c("vc", BOX, 0x5e3a22, hx + x, f * 3.2 + 2.45, fz - 0.12, 0, 0, 0, 1.5, 0.18, 0.12);
        }
      }
      c("vc", BOX, 0x5e3a22, hx, 1.15, fz - 0.05, 0, 0, 0, 1.3, 2.3, 0.12); // the door
      c("vc", BOX, 0xece6da, hx, 9.75, fz + 4, 0, 0, 0, 10.2, 0.3, 8.2); c("vc", CYL(0.6, 1.3, 12), 0x1b1b22, hx + 3, 10.6, fz + 6);
      for (const s of [-1, 1]) c("vc", BOX, s > 0 ? 0xc9d3c8 : 0xd8c3a5, hx + s * 11, 4, fz + 4, 0, 0, 0, 10, 8 + s, 8);
    }
    for (let i = 0; i <= 16; i++) { const u = i / 16; c("vc", new THREE.IcosahedronGeometry(0.07, 0), i % 2 ? 0xf28c1a : 0xf2c230, hx - 0.75 + 1.5 * u, 2.25 - 0.35 * 4 * u * (1 - u), fz - 0.15); } // the marigold garland
    for (const s of [-1, 1]) if (!prop("vc", "planter", hx + s * 1.1, fz - 0.7, 0, 0, 2.2)) { c("vc", CYL(0.25, 0.4, 12), 0x9a4e34, hx + s * 1.1, 0.2, fz - 0.6); c("vc", new THREE.IcosahedronGeometry(0.3, 1), 0x3f6b34, hx + s * 1.1, 0.55, fz - 0.6); }
    flags(hx - 5, 10.4, fz + 1, hx + 5, 10.4, fz + 1, 24, 0.32); // prayer flags off the roof terrace
    const tx = hx - 6, tz = hz - 1.5; // the taxi (Kenney's, loaded in; the one the hall's goodbye cast stands by)
    if (KP) { kenneyCar("taxi").then((car) => { car.position.set(tx, 0, tz); car.rotation.y = Math.PI / 2; groups.home.add(car); }).catch((e) => console.warn("the taxi failed to load", e)); }
    else { c("vc", rbox(4.2, 0.8, 1.75, 0.15), 0xf2f2f0, tx, 0.75, tz); c("vc", rbox(2.4, 0.65, 1.6, 0.15), 0xf2f2f0, tx - 0.2, 1.45, tz); c("vc", BOX, 0x22303a, tx - 0.2, 1.48, tz, 0, 0, 0, 2.42, 0.45, 1.62); for (const [dx, dz] of [[1.3, 0.85], [-1.3, 0.85], [1.3, -0.85], [-1.3, -0.85]]) c("vc", CYL(0.32, 0.22, 14), 0x1b1b22, tx + dx, 0.32, tz + dz, 0, Math.PI / 2); }
    if (!prop("vc", "box", hx - 2.6, hz + 1.2, 0.3, 0, 0.8)) { c("vc", rbox(0.55, 0.75, 0.3, 0.05), 0x1f4e8c, hx - 2.6, 0.42, hz + 1.2); c("vc", BOX, 0x2b2f35, hx - 2.6, 0.95, hz + 1.2, 0, 0, 0, 0.3, 0.3, 0.04); } // the suitcase: Kenney's box (the car kit's), else boxes
    for (const [x, z, s] of [[-9, 6, 1], [9.5, 5, 0.9]]) broadleaf("vc", hx + x, 0, hz + z, s, rnd);
  }
  merge(groups.home);

  // ======== Tribhuvan International: the departures curb, the runway, the valley, the snow range beyond ========
  {
    const { x: ax, z: az } = TIA;
    const valley = (x: number, z: number) => THREE.MathUtils.smoothstep(Math.hypot(x - ax, z - az), 480, 1000) * 360 * (0.55 + 0.6 * wave(x * 0.5, z * 0.5, 5)) * (1 - 0.75 * THREE.MathUtils.smoothstep(z, az + 300, az + 700)) - 1;
    put("far", heightfield(ax, az, 2200, 2200, 90, 90, valley, (y, s, x, z) => (y < 2 ? new THREE.Color(0x6f8a4a).lerp(new THREE.Color(0x8a9a5c), wave(x * 2, z * 2, 3)).getHex() : new THREE.Color(0x3f5a34).lerp(new THREE.Color(0x5e6a4a), s).getHex())), 0, 0, 0);
    c("flat", BOX, 0x3a3b3f, ax, 0.04, az, 0, 0, 0, 1100, 0.06, 45); // the runway, its centre line and edges
    for (let x = ax - 520; x < ax + 520; x += 30) c("flat", BOX, 0xf2f2f0, x, 0.075, az, 0, 0, 0, 15, 0.01, 0.7);
    for (const s of [-1, 1]) c("flat", BOX, 0xf2f2f0, ax, 0.075, az + s * 21.5, 0, 0, 0, 1100, 0.01, 0.5);
    c("flat", BOX, 0x4a4b50, CURB.x + 60, 0.035, CURB.z + 40, 0, 0, 0, 220, 0.05, 60); // the apron
    // the terminal: long, brick red, white trim, tiered roofs over its middle; its entrance faces the curb (-z)
    const tz = CURB.z + 9;
    c("vc", BOX, 0xa0472f, CURB.x, 5, tz + 12, 0, 0, 0, 150, 10, 24);
    c("vc", BOX, 0xece6da, CURB.x, 10.3, tz + 12, 0, 0, 0, 151, 0.6, 25);
    c("k-glass", BOX, 0x2a3b4c, CURB.x, 2.2, tz - 0.05, 0, 0, 0, 30, 3.6, 0.1); // the departures doors
    for (let k = 0; k < 3; k++) { c("vc", BOX, 0x7a3020, CURB.x, 11.2 + k * 2.2, tz + 12, 0, 0, 0, 44 - k * 12, 1.2, 18 - k * 4); c("vc", BOX, 0x4a2e1c, CURB.x, 10.7 + k * 2.2, tz + 12, 0, 0, 0, 46 - k * 12, 0.35, 20 - k * 4); }
    c("vc", BOX, 0xece6da, CURB.x, 3.9, tz - 2, 0, 0, 0, 34, 0.25, 4); // the canopy over the curb
    for (let x = -15; x <= 15; x += 6) c("vc", CYL(0.18, 3.8, 12), 0xece6da, CURB.x + x, 1.9, tz - 3.8);
    c("flat", BOX, 0x8f8a80, CURB.x, 0.06, tz - 3, 0, 0, 0, 40, 0.12, 8); // the pavement
    for (const s of [-1, 1]) if (!prop("vc", "box", CURB.x + 1.2 * s, CURB.z - 0.6, 0.4 * s, 0.12, s > 0 ? 0.7 : 0.85)) c("vc", rbox(0.5, 0.7, 0.3, 0.05), s > 0 ? 0x2b2f35 : 0x1f4e8c, CURB.x + 1.2 * s, 0.47, CURB.z - 0.6);
    c("vc", CYL(2.5, 26, 16), 0xece6da, CURB.x + 110, 13, tz + 30); c("k-glass", CYL(4, 3.2, 16), 0x2a3b4c, CURB.x + 110, 27.6, tz + 30); c("vc", CYL(4.4, 0.6, 16), 0xece6da, CURB.x + 110, 29.5, tz + 30);
    // prayer flags strung over a little hill past the runway's end: the plane climbs out over them
    c("far", new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0x5f7f44, FLAGS.x, -1, FLAGS.z, 0, 0, 0, 40, 9, 30);
    for (const [dx, dz] of [[-18, -10], [-6, 6], [10, -8]]) {
      const p = new THREE.Vector3(FLAGS.x + dx, 0, FLAGS.z + dz);
      c("vc", CYL(0.12, 9, 8), 0x6b4a2e, p.x, 7.5 - 0.004 * (dx * dx + dz * dz), p.z);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; flags(p.x, 12, p.z, p.x + Math.cos(a) * 14, 3, p.z + Math.sin(a) * 14, 16, 0.7); }
    }
    // Kathmandu across the valley (Ch.1's layered city, low and hazy) and the snow range on the horizon
    const FAR: Record<string, number> = { far1: 0x9c8074, far2: 0xab968e, far3: 0xb6abb4, gold: 0xc9a24a };
    farCity((key, geo, x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => put("far", tint(geo, FAR[key]), ax + 60 + x * 2.2, y * 0.6, az + 300 + z * 1.3, ry, rx, rz, sx, sy * 0.6, sz), seeded(7));
    put("peaks", heightfield(0, 0, 1800, 600, 120, 40, (x, z) => kanchH(x, z + 3620), snowRock), ax, 60, az + 960);
  }
  airside(c, TIA, CURB); parkFleet(groups.tia, TIA);
  merge(groups.tia);

  // ======== over the Himalayas at sunset: range after range below, a purple-to-orange sky ========
  {
    const { x: sx, z: sz } = SKY;
    put("peaks", heightfield(0, 0, 1800, 600, 140, 46, (x, z) => kanchH(x, z + 3620), snowRock), sx + 150, 0, sz + 420);
    put("peaks", heightfield(0, 0, 1800, 600, 100, 34, (x, z) => kanchH(x * 1.3, z + 3620) * 0.75, snowRock), sx - 300, -40, sz + 900);
    put("peaks", heightfield(0, 0, 1800, 600, 100, 34, (x, z) => kanchH(-x, z + 3620) * 0.7, snowRock), sx + 500, -60, sz - 380);
    for (let i = 0; i < 40; i++) { const x = sx + (rnd() - 0.5) * 2000, z = sz + (rnd() - 0.5) * 1400, s = 40 + rnd() * 60; c("far", new THREE.IcosahedronGeometry(1, 1), 0xe6a9a0, x, 20, z, rnd() * 3, 0, 0, s, 6 + rnd() * 6, s * 0.6); } // a cloud sea in the valleys
    skyDome(sx, sz, 1000, [[0, 0xff9a4a], [0.08, 0xf06a5a], [0.22, 0xb04a8a], [0.5, 0x4a2a7a], [1, 0x1a1440]]);
  }
  merge(groups.sky);

  // ======== night over the ocean: stars, a moon, a dark sea ========
  {
    const { x: ox, z: oz } = OCEAN;
    put("sea", new THREE.PlaneGeometry(4000, 4000), ox, 0, oz, 0, -Math.PI / 2);
    c("glow", new THREE.CircleGeometry(14, 32), 0xf4f0e0, ox + 300, 420, oz + 700, Math.PI); // the moon
    skyDome(ox, oz, 900, [[0, 0x1c2a4a], [0.15, 0x0e1630], [1, 0x03050c]]);
  }
  merge(groups.ocean);
  {
    const pg = new THREE.BufferGeometry(), sp: number[] = [];
    for (let i = 0; i < 1400; i++) { const a = rnd() * Math.PI * 2, e = Math.asin(0.05 + rnd() * 0.95), r = 850; sp.push(OCEAN.x + Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, OCEAN.z + Math.sin(a) * Math.cos(e) * r); }
    pg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    const stars = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9 }));
    stars.frustumCulled = false; stars.renderOrder = 2; groups.ocean.add(stars);
  }

  // ======== dawn, the US: a long runway with approach lights, fields and a grid of roads, a suburb ========
  {
    const { x: ux, z: uz } = USA;
    put("far", heightfield(ux, uz, 2400, 2400, 60, 60, (x, z) => 2 * wave(x * 0.3, z * 0.3, 4) * THREE.MathUtils.smoothstep(Math.abs(z - uz), 60, 200) - 0.3, (_y, _s, x, z) => {
      const cell = (Math.floor((x - ux) / 120) * 7 + Math.floor((z - uz) / 90) * 13) % 4;
      return [0x6f8a4a, 0x8a9a5c, 0x9a8a5a, 0x5e7a44][(cell + 4) % 4];
    }), 0, 0, 0);
    c("flat", BOX, 0x3a3b3f, ux, 0.04, uz, 0, 0, 0, 1400, 0.06, 45);
    for (let x = ux - 660; x < ux + 660; x += 30) c("flat", BOX, 0xf2f2f0, x, 0.075, uz, 0, 0, 0, 15, 0.01, 0.7);
    for (const s of [-1, 1]) c("flat", BOX, 0xf2f2f0, ux, 0.075, uz + s * 21.5, 0, 0, 0, 1400, 0.01, 0.5);
    for (let k = 0; k < 8; k++) c("flat", BOX, 0xf2f2f0, ux - 690, 0.075, uz - 15 + k * 4.3, 0, 0, 0, 30, 0.01, 1.8); // the threshold
    for (let x = ux - 1000; x < ux - 700; x += 30) for (const dz of [-6, 0, 6]) c("glow", new THREE.SphereGeometry(0.4, 8, 6), 0xffe9b0, x, 1, uz + dz); // the approach lights
    for (let k = -4; k <= 4; k++) { c("flat", BOX, 0x55575c, ux + k * 260, 0.05, uz + 520, 0, 0, 0, 12, 0.05, 900); c("flat", BOX, 0x55575c, ux, 0.05, uz + 200 + Math.abs(k) * 90, 0, 0, 0, 2200, 0.05, 10); }
    for (let i = 0; i < 160; i++) { // a suburb past the airfield: houses, pale walls, dark roofs
      const x = ux + (rnd() - 0.5) * 1800, z = uz + 260 + rnd() * 600, w = 10 + rnd() * 6, d = 8 + rnd() * 5;
      if (house("vc", HOUSES[i % HOUSES.length], x, z, 0, w, d)) continue; // Kenney's suburban houses, else the boxes
      c("vc", BOX, [0xe9e4da, 0xd8d0c0, 0xc9d3c8, 0xd9c2a8][i % 4], x, 3, z, 0, 0, 0, w, 6, d);
      c("vc", BOX, [0x3a3d44, 0x5a4034, 0x4a5058][i % 3], x, 6.3, z, 0, 0, 0, w + 0.6, 0.6, d + 0.6);
    }
    for (let i = 0; i < 26; i++) broadleaf("vc", ux + (rnd() - 0.5) * 1400, 0, uz + 70 + rnd() * 140, 2.2 + rnd(), rnd);
    c("vc", CYL(3, 24, 16), 0xece6da, ux + 200, 12, uz - 120); c("k-glass", CYL(4.4, 3.2, 16), 0x2a3b4c, ux + 200, 25.6, uz - 120);
    skyDome(ux, uz, 1000, [[0, 0xffc29a], [0.12, 0xf6a8a0], [0.35, 0x9fb6dc], [1, 0x4d6fa6]]);
  }
  merge(groups.usa);

  // the plane: one mesh, moved from shot to shot, with its wingtip lights
  const plane = new THREE.Mesh(airliner(), mats.vc); plane.castShadow = true; plane.name = "the-plane"; plane.visible = false;
  // the jumbo jet (journey/plane/jumbo.glb, web/scripts/convert-jumbo.mjs): the same frame, our own plain paint; this
  // procedural airliner until it loads (and if it fails)
  if (typeof fetch === "function") new GLTFLoader().loadAsync("journey/plane/jumbo.glb").then((g) => { const m = g.scene.getObjectByName("jumbo") as THREE.Mesh | undefined; if (m) { plane.geometry.dispose(); plane.geometry = m.geometry; // (already in the airliner's frame: the converter finds the fuselage's line)
    const L = m.userData.landmarks as JetMarks | undefined, map = L ? jetTexture(L) : null;
    plane.material = new THREE.MeshPhysicalMaterial({ map, vertexColors: true, color: 0xeceae6, roughness: 0.5, metalness: 0.12, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 0.7, side: THREE.DoubleSide }); /* satin white with a faint painted sheen, held under the bloom */
    tips.forEach((t) => t.removeFromParent()); /* (the procedural plane's wingtip lights: the jet's winglets don't sit where they did) */
    // nav lights at the jumbo's real wingtips (red port / green starboard, steady), white strobes on the fin and belly (blinking), and the same steady pair on the parked one
    const p = m.geometry.getAttribute("position"); let wi = 0, ti = 0; for (let i = 1; i < p.count; i++) { if (Math.abs(p.getZ(i)) > Math.abs(p.getZ(wi))) wi = i; if (p.getY(i) > p.getY(ti)) ti = i; }
    const lamp = (col: number, x: number, y: number, z: number, r = 0.26) => { const l = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({ color: col, toneMapped: false })); l.position.set(x, y, z); return l; };
    const wx = p.getX(wi), wy = p.getY(wi), wz = Math.abs(p.getZ(wi));
    const navs = [lamp(0xff3030, wx, wy, -wz), lamp(0x30ff60, wx, wy, wz)]; navs.forEach((l) => plane.add(l));
    blinkers = [lamp(0xffffff, p.getX(ti), p.getY(ti) + 0.2, 0, 0.3), lamp(0xffffff, 0, (L?.fbot ?? 0.8) - 0.1, 0, 0.3), lamp(0xffffff, wx, wy + 0.1, wz * 0.98, 0.2), lamp(0xffffff, wx, wy + 0.1, -wz * 0.98, 0.2)]; blinkers.forEach((l) => plane.add(l));
    // the parked jet at its stand, nose to the apron's open end, left door toward the jet bridge (same geometry and paint as the flying one)
    const parked = new THREE.Mesh(plane.geometry, plane.material); parked.name = "ch7-parked-jet"; parked.castShadow = parked.receiveShadow = true;
    parked.position.set(TIA.x + STAND.dx, 0, TIA.z + STAND.dz); navs.forEach((l) => parked.add(l.clone())); groups.tia.add(parked);
  } }).catch((e) => console.warn("the jumbo jet failed to load: the plane of its own", e));
  let blinkers: THREE.Mesh[] = [];
  const tips = [0xff3030, 0x30ff60].map((col, k) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshBasicMaterial({ color: col, toneMapped: false })); m.position.set(-3.2, 2.3, (k ? 1 : -1) * 17); plane.add(m); return m; });
  scene.add(plane);
  return {
    ...groups, plane,
    /** The plane where it is in this shot (null: away). */
    placePlane(at: PlaneAt | null, t = 0) {
      plane.visible = !!at;
      if (!at) return;
      plane.position.set(at.x, at.y, at.z); plane.rotation.set(at.roll, 0, at.pitch);
      const on = Math.sin(t * 9) > 0.6; (blinkers.length ? blinkers : tips).forEach((m) => { m.visible = on; }); // the strobes blink (the nav lights stay on)
    },
  };
}

const snowRock = (y: number, s: number, x: number, z: number) => (y > 30 + 30 * wave(x * 2, z * 2, 8) - s * 60 ? (s > 0.6 ? 0xe8cfc8 : 0xfbe9e2) : 0x4a4652);
