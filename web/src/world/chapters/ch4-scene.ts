import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { put, rbox, mergeBuckets, tint, seeded } from "../engine/build";
import { room, desk, monitor, chair, plant, poster, canvasTexture, kitMats, fitFont, type RoomSpec } from "../engine/kit";
import { counterRun, furnish } from "../engine/kit-interior";
import { brickFronts } from "../engine/surface";
import { workplaces } from "./ch3-scene";
import { liveScreens } from "./ch4-screens";
import { broadleaf, heightfield, mountainRange, wave } from "../engine/nature";
import { buildVillage, villageNow, PAINTS, type House, type VillageSet } from "../engine/kit-village";
import { farCity } from "./ch1-street";
import { motorbikeGeometry, bikeMaterial } from "../engine/bikes";

// ChimpVine (a Danson company), Gairidhara: the team room. Real windows in the north wall look out on a quiet residential lane (houses,
// compound walls, trees) with the morning sun coming in; the long south wall is the poster wall, seven empty frames
// that the ending fills. The interns sit under the windows, the team table runs down the middle, bean bags to
// the west, the kettle corner by the door (east).
export const Y = 0.025;
export const DOOR_Z = -1.7;
export const OFFICE: RoomSpec = { x: 0, z: 0, w: 14, d: 10, h: 3.9, t: 0.3, door: { side: "e", width: 1.4, height: 2.2, at: DOOR_Z } }; // inner x -7..7, z -5..5
const IX0 = OFFICE.x - OFFICE.w / 2, IX1 = OFFICE.x + OFFICE.w / 2, IZ0 = OFFICE.z - OFFICE.d / 2, IZ1 = OFFICE.z + OFFICE.d / 2;
export const INTERN_X = [-4.6, -2.4, -0.2];
export const DESK_Z = IZ0 + 1.0, INTERN_Z = DESK_Z + 0.75; // the interns' desks face the windows (-z), their chairs behind
export const TABLE_Z = 0.6; // the team table: x -3.5..3.5
export const WALL_Z = IZ1 - 0.065; // the poster faces on the south wall, just proud of the frames' mats
export const FRAME_X = Array.from({ length: 7 }, (_, k) => 5.4 - k * 1.8); // seen from the room (+z), screen-left is +x: k = 0 reads first
export const POSTERS: { title: string; img?: string }[] = [
  { title: "Arithmetica" }, { title: "Wack-a-Rat" }, { title: "Spell-Splatter", img: "img/spell-splatter.jpg" }, { title: "Frog Jump", img: "img/frog-jump.jpg" },
  { title: "Vidhya's Adventure" }, { title: "Rhythm Game" }, { title: "Multi-Brawl" },
];
/** The north windows: real openings, glazed (x centre, width). */
export const WINDOWS = [{ x: -3.5, w: 3.4 }, { x: 0.9, w: 2.6 }, { x: 4.6, w: 2.4 }];
const SILL = 0.85, HEAD = 2.95;
export const MATES = { beanbag: [-5.3, 0.8] as [number, number], kettle: [5.5, 2.3] as [number, number] }; // where the two teammates are

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const solid = (ax: number, az: number, bx: number, bz: number, h: number) => new THREE.Box3(V(ax, 0, az), V(bx, h, bz));
const PLANTS: [number, number, number][] = [[IX0 + 0.5, IZ0 + 0.5, 1.3], [IX1 - 0.5, IZ0 + 0.5, 1.1], [IX0 + 0.5, IZ1 - 0.5, 1.2]];
/** The closed door in the east wall: the body and the camera stay in the room. */
export const DOOR_BOX = solid(IX1, DOOR_Z - 0.7, IX1 + (OFFICE.t ?? 0.3), DOOR_Z + 0.7, 2.2);
/** Solid furniture: the interns' desk row, the team table with its chairs, the bean bags, the kettle counter, the plants. */
export const OFFICE_FURNITURE = [
  solid(INTERN_X[0] - 0.75, IZ0, INTERN_X[2] + 0.75, INTERN_Z + 0.26, 1.3),
  solid(-3.75, TABLE_Z - 1.28, 3.75, TABLE_Z + 1.28, 1.2),
  solid(IX0, -0.6, IX0 + 2.55, 2.1, 0.7), // bean bags
  solid(IX1 - 0.7, 1.0, IX1, 4.5, 1.0), // kettle counter and the water jar
  ...PLANTS.map(([x, z]) => solid(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 1.0)),
];

const BOX = new THREE.BoxGeometry(1, 1, 1);

// ---------- canvases ----------
const PW = 384, PH = 512; // one poster cell in the atlas (4 x 2)
function cell(k: number) { return { x: (k % 4) * PW, y: Math.floor(k / 4) * PH }; }
function titleBlock(g: CanvasRenderingContext2D, x: number, y: number, title: string, fill: string, stroke: string, size = 52, at = 0.86) {
  g.save(); g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  g.font = `900 ${size}px 'Arial Black', Arial, sans-serif`;
  const words = title.toUpperCase().split(" "), lines = words.length > 1 && title.length > 12 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : [title.toUpperCase()];
  lines.forEach((l, i) => {
    const ly = y + PH * at + (i - (lines.length - 1) / 2) * size * 1.05;
    g.lineWidth = size * 0.22; g.strokeStyle = stroke; g.strokeText(l, x + PW / 2, ly, PW - 40);
    g.fillStyle = fill; g.fillText(l, x + PW / 2, ly, PW - 40);
  });
  g.font = "700 15px Arial, sans-serif"; g.fillStyle = "rgba(255,255,255,.75)"; g.fillText("CHIMPVINE", x + PW / 2, y + PH - 16);
  g.restore();
}
function grad(g: CanvasRenderingContext2D, x: number, y: number, stops: string[], vertical = true) {
  const gr = vertical ? g.createLinearGradient(0, y, 0, y + PH) : g.createLinearGradient(x, 0, x + PW, 0);
  stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c)); g.fillStyle = gr; g.fillRect(x, y, PW, PH);
}
const DRAW: Record<string, (g: CanvasRenderingContext2D, x: number, y: number, img?: HTMLImageElement) => void> = {
  Arithmetica(g, x, y) { // numbers and maths floating in a deep teal space, a glowing equation
    grad(g, x, y, ["#06263a", "#0b4a5e", "#0a2a40"]);
    const r = seeded(5);
    const glyphs = ["1", "2", "3", "7", "9", "+", "−", "×", "÷", "=", "π", "√", "%", "4", "8"];
    g.textAlign = "center"; g.textBaseline = "middle";
    for (let i = 0; i < 34; i++) { g.font = `800 ${14 + r() * 48}px 'Courier New', monospace`; g.fillStyle = `rgba(${120 + r() * 100},${220 + r() * 35},255,${0.15 + r() * 0.45})`; g.fillText(glyphs[i % glyphs.length], x + r() * PW, y + 20 + r() * PH * 0.7); }
    g.shadowColor = "#7ff0ff"; g.shadowBlur = 24; g.font = "900 64px 'Arial Black', Arial"; g.fillStyle = "#e9fdff"; g.fillText("7×6=42", x + PW / 2, y + PH * 0.42); g.shadowBlur = 0;
    titleBlock(g, x, y, "Arithmetica", "#ffd84a", "#06263a", 50);
  },
  "Wack-a-Rat"(g, x, y) { // a green lawn, three holes, a rat popping up, the mallet coming down
    grad(g, x, y, ["#8fd3ff", "#bfe8ff", "#5aa83a", "#3f7f2a"]);
    for (const [hx, hy] of [[0.22, 0.62], [0.72, 0.58], [0.5, 0.74]]) { g.fillStyle = "#2a1a10"; g.beginPath(); g.ellipse(x + PW * hx, y + PH * hy, 52, 18, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = "#6b4a2a"; g.beginPath(); g.ellipse(x + PW * hx, y + PH * hy + 6, 58, 16, 0, 0, Math.PI); g.fill(); }
    const rx = x + PW * 0.72, ry = y + PH * 0.5; // the rat
    g.fillStyle = "#9a9aa2"; g.beginPath(); g.ellipse(rx, ry, 34, 40, 0, 0, Math.PI * 2); g.fill();
    for (const s of [-1, 1]) { g.beginPath(); g.arc(rx + s * 26, ry - 34, 15, 0, Math.PI * 2); g.fill(); g.fillStyle = "#e8a0b0"; g.beginPath(); g.arc(rx + s * 26, ry - 34, 8, 0, Math.PI * 2); g.fill(); g.fillStyle = "#9a9aa2"; }
    g.fillStyle = "#111"; for (const s of [-1, 1]) { g.beginPath(); g.arc(rx + s * 12, ry - 8, 5, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = "#e86a8a"; g.beginPath(); g.arc(rx, ry + 6, 6, 0, Math.PI * 2); g.fill();
    g.save(); g.translate(x + PW * 0.42, y + PH * 0.26); g.rotate(-0.6); // the mallet
    g.fillStyle = "#c08a4a"; g.fillRect(-8, 0, 16, 150); g.fillStyle = "#8a3a2a"; g.fillRect(-48, -34, 96, 46); g.fillStyle = "#b04a36"; g.fillRect(-48, -34, 96, 12); g.restore();
    g.fillStyle = "#fff6a0"; for (const [dx, dy] of [[-60, -40], [50, -54], [70, 10]]) { g.beginPath(); g.moveTo(rx + dx, ry + dy); g.lineTo(rx + dx * 0.7, ry + dy * 0.7); g.lineWidth = 5; g.strokeStyle = "#fff6a0"; g.stroke(); }
    titleBlock(g, x, y, "Wack-a-Rat", "#ff5a3a", "#ffffff", 52, 0.14);
  },
  "Spell-Splatter"(g, x, y, img) { // the game's own art, a paint-splat title band
    grad(g, x, y, ["#3a1460", "#e0408a"]);
    if (img) g.drawImage(img, x + 20, y + 20, PW - 40, PW - 40);
    else { g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(x + 20, y + 20, PW - 40, PW - 40); }
    g.fillStyle = "#ffd84a"; for (const [dx, dy, r] of [[30, 420, 22], [350, 400, 16], [60, 470, 10], [330, 470, 12]]) { g.beginPath(); g.arc(x + dx, y + dy, r, 0, Math.PI * 2); g.fill(); }
    titleBlock(g, x, y, "Spell-Splatter", "#ffffff", "#6a1a7a", 46, 0.86);
  },
  "Frog Jump"(g, x, y, img) {
    grad(g, x, y, ["#0e5a3a", "#7fd65a"]);
    if (img) g.drawImage(img, x + 20, y + 20, PW - 40, PW - 40);
    else { g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(x + 20, y + 20, PW - 40, PW - 40); }
    titleBlock(g, x, y, "Frog Jump", "#fff36a", "#0e3a22", 54, 0.87);
  },
  "Vidhya's Adventure"(g, x, y) { // a girl walking a winding path of books toward a sunrise
    grad(g, x, y, ["#2a1a5a", "#a04a8a", "#ffb060"]);
    g.fillStyle = "#ffe0a0"; g.beginPath(); g.arc(x + PW * 0.7, y + PH * 0.42, 44, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#3a2a5a"; g.beginPath(); g.moveTo(x, y + PH * 0.55); for (let i = 0; i <= 8; i++) g.lineTo(x + (i / 8) * PW, y + PH * (0.5 + 0.06 * Math.sin(i * 1.7))); g.lineTo(x + PW, y + PH); g.lineTo(x, y + PH); g.fill();
    const books = ["#e84a3c", "#3c9ae8", "#f2c230", "#3cbf6a", "#e86ab0", "#f08a3c"];
    for (let i = 0; i < 9; i++) { // the book path, winding up into the distance
      const t = i / 8, bx = x + PW * (0.5 + 0.28 * Math.sin(t * 5)) , by = y + PH * (0.82 - t * 0.3), w = 120 * (1 - t * 0.75), h = 16 * (1 - t * 0.6);
      g.fillStyle = books[i % books.length]; g.fillRect(bx - w / 2, by - h / 2, w, h); g.fillStyle = "rgba(255,255,255,.7)"; g.fillRect(bx - w / 2 + 4, by - h / 2 + 2, w - 8, h * 0.25);
    }
    const gx = x + PW * 0.36, gy = y + PH * 0.66; // the girl, a silhouette with a ponytail and a book bag
    g.fillStyle = "#1a1028"; g.beginPath(); g.arc(gx, gy - 58, 14, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(gx + 10, gy - 64); g.quadraticCurveTo(gx + 30, gy - 60, gx + 24, gy - 40); g.lineTo(gx + 18, gy - 46); g.fill();
    g.beginPath(); g.moveTo(gx - 16, gy); g.lineTo(gx, gy - 44); g.lineTo(gx + 16, gy); g.fill(); g.fillRect(gx - 9, gy, 5, 22); g.fillRect(gx + 4, gy, 5, 22);
    g.fillRect(gx - 22, gy - 36, 10, 22);
    titleBlock(g, x, y, "Vidhya's Adventure", "#fff1c8", "#3a1a5a", 46, 0.13);
  },
  "Rhythm Game"(g, x, y) { // neon lanes converging, notes falling to a glowing hit line
    grad(g, x, y, ["#0a0618", "#1e0a3a"]);
    const cx = x + PW / 2, top = y + PH * 0.12, bot = y + PH * 0.78, cols = ["#3ae8ff", "#ff3ab0", "#ffe23a", "#7aff6a"];
    for (let i = 0; i <= 4; i++) { g.strokeStyle = "rgba(160,120,255,.55)"; g.lineWidth = 2; g.beginPath(); g.moveTo(cx + (i - 2) * 18, top); g.lineTo(cx + (i - 2) * 80, bot); g.stroke(); }
    g.shadowBlur = 18;
    for (let n = 0; n < 12; n++) {
      const lane = (n * 7) % 4, t = ((n * 0.37) % 1), ny = top + (bot - top) * t, nx = cx + (lane - 1.5) * (18 + 62 * t), w = 18 + 44 * t;
      g.shadowColor = cols[lane]; g.fillStyle = cols[lane]; g.fillRect(nx - w / 2, ny - 4 - 6 * t, w, 8 + 8 * t);
    }
    g.shadowColor = "#ffffff"; g.fillStyle = "#ffffff"; g.fillRect(cx - 170, bot - 3, 340, 6); g.shadowBlur = 0;
    g.fillStyle = "rgba(255,255,255,.85)"; g.font = "800 30px Arial"; g.textAlign = "center"; g.fillText("♪  ♫  ♪", cx, y + PH * 0.06 + 14);
    titleBlock(g, x, y, "Rhythm Game", "#3ae8ff", "#2a0a5a", 52, 0.88);
  },
  "Multi-Brawl"(g, x, y) { // a versus split: red against blue, two fighters, VS in the middle
    g.fillStyle = "#c8282e"; g.fillRect(x, y, PW, PH);
    g.fillStyle = "#1e4ab8"; g.beginPath(); g.moveTo(x + PW * 0.62, y); g.lineTo(x + PW, y); g.lineTo(x + PW, y + PH); g.lineTo(x + PW * 0.38, y + PH); g.fill();
    g.strokeStyle = "#fff"; g.lineWidth = 8; g.beginPath(); g.moveTo(x + PW * 0.62, y); g.lineTo(x + PW * 0.38, y + PH); g.stroke();
    const fighter = (fx: number, s: number, c: string) => {
      g.fillStyle = c; g.beginPath(); g.arc(fx, y + PH * 0.36, 26, 0, Math.PI * 2); g.fill();
      g.fillRect(fx - 26, y + PH * 0.42, 52, 90); g.fillRect(fx - 22, y + PH * 0.42 + 90, 18, 60); g.fillRect(fx + 4, y + PH * 0.42 + 90, 18, 60);
      g.fillRect(fx + s * 20, y + PH * 0.44, s * 70, 16); g.beginPath(); g.arc(fx + s * 96, y + PH * 0.44 + 8, 16, 0, Math.PI * 2); g.fill(); // the punch
    };
    fighter(x + PW * 0.24, 1, "#2a0a0a"); fighter(x + PW * 0.78, -1, "#0a1230");
    g.save(); g.translate(x + PW / 2, y + PH * 0.48); g.rotate(-0.2); g.font = "900 92px 'Arial Black', Arial"; g.textAlign = "center"; g.textBaseline = "middle";
    g.lineWidth = 14; g.strokeStyle = "#1a1a1a"; g.strokeText("VS", 0, 0); g.fillStyle = "#ffd84a"; g.fillText("VS", 0, 0); g.restore();
    titleBlock(g, x, y, "Multi-Brawl", "#ffffff", "#1a1a1a", 54, 0.12);
  },
};
export function kanban(g: CanvasRenderingContext2D) { // the team's board: four columns of sticky notes
  g.fillStyle = "#f4f5f3"; g.fillRect(0, 0, 1024, 432); g.textAlign = "left"; g.textBaseline = "middle";
  ["TO DO", "BUILDING", "TESTING", "DONE"].forEach((t, k) => {
    g.fillStyle = "#2b3440"; g.font = "700 26px Arial, sans-serif"; g.fillText(t, 30 + k * 252, 32); g.fillStyle = "#8b96a3"; g.fillRect(28 + k * 252, 52, 214, 3); if (k) g.fillRect(8 + k * 252, 16, 2, 400);
    for (let i = 0; i < [6, 5, 4, 7][k]; i++) {
      const x = 30 + k * 252 + (i % 3) * 72 + ((i * 7 + k) % 4), y = 70 + Math.floor(i / 3) * 112 + ((i * 5 + k * 3) % 9);
      g.save(); g.translate(x + 31, y + 44); g.rotate((((i * 3 + k) % 5) - 2) * 0.025); g.fillStyle = "rgba(40,50,60,.16)"; g.fillRect(-28, -39, 62, 88);
      g.fillStyle = ["#ffd84d", "#ff9ec4", "#8fd6ff", "#9be08a", "#ffb566"][(i * 2 + k) % 5]; g.fillRect(-31, -44, 62, 88); g.fillStyle = "rgba(30,40,50,.6)"; for (let l = 0; l < 4; l++) g.fillRect(-23, -28 + l * 15, 28 + ((l * 13 + i * 7) % 19), 4); g.restore();
    }
  });
}
function bubble(g: CanvasRenderingContext2D) { // a small speech bubble with a "?"
  g.fillStyle = "#ffffff"; g.strokeStyle = "#2a2f3a"; g.lineWidth = 6;
  g.beginPath(); g.roundRect(10, 8, 108, 86, 26); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(52, 92); g.lineTo(64, 120); g.lineTo(76, 92); g.fill(); g.stroke();
  g.fillStyle = "#ffffff"; g.fillRect(54, 86, 20, 10);
  g.fillStyle = "#f08a1c"; g.font = "900 70px Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("?", 64, 54);
}
function chimpvine(g: CanvasRenderingContext2D) {
  g.fillStyle = "#1c2b3a"; g.fillRect(0, 0, 640, 160);
  g.fillStyle = "#f2a93a"; g.beginPath(); g.arc(70, 80, 42, 0, Math.PI * 2); g.fill(); g.fillStyle = "#1c2b3a"; g.beginPath(); g.arc(84, 80, 26, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#f4f1ea"; g.textBaseline = "middle"; fitFont(g, "CHIMPVINE", 640 - 130 - 20, 54, "800"); g.fillText("CHIMPVINE", 130, 66);
  g.font = "500 28px Arial, sans-serif"; g.fillStyle = "#b9c6d4"; g.fillText("A Danson company · Gairidhara", 134, 118);
}

// ---------- the scene ----------
export function buildRoom(scene: THREE.Scene, village: VillageSet | null = villageNow()) {
  const rnd = seeded(31);
  const c = (key: string, geo: THREE.BufferGeometry, color: number, ...a: number[]) => put(key, tint(geo, color), ...(a as [number, number, number]));
  const mats: Record<string, THREE.Material> = {
    pane: new THREE.MeshStandardMaterial({ color: 0xa9c2d2, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.1, depthWrite: false }),
    bike: bikeMaterial(),
  };

  // ---------- the room ----------
  const T = OFFICE.t!, gz = IZ0 - T / 2; // the glass sits mid-wall
  const holes = WINDOWS.map(({ x, w }) => new THREE.Box3(V(x - w / 2, SILL, IZ0 - T - 0.05), V(x + w / 2, HEAD, IZ0 + 0.05)));
  room(OFFICE, { wall: 0xb4b4b4, floor: 0x939393, holes, panels: false }); // a loft in raw concrete
  // overhead: concrete beams, a round air duct with its outlets, a square one, two rails of spotlights (code-made: the kits have none)
  for (const x of [-3.5, 0, 3.5]) c("k-in", BOX, 0x9b9892, x, OFFICE.h - 0.17, 0, 0, 0, 0, 0.36, 0.36, OFFICE.d);
  c("k-in-metal", new THREE.CylinderGeometry(0.2, 0.2, OFFICE.w, 20), 0xaab0b4, 0, 3.32, 1.7, 0, 0, Math.PI / 2);
  for (let x = -6.3; x < 7; x += 1.4) c("k-in-metal", new THREE.CylinderGeometry(0.216, 0.216, 0.035, 20), 0x8d9397, x, 3.32, 1.7, 0, 0, Math.PI / 2);
  for (const x of [-4.9, -0.7, 4.9]) { c("k-in-metal", new THREE.CylinderGeometry(0.12, 0.12, 0.3, 16), 0xaab0b4, x, 3.02, 1.7); c("k-in-metal", new THREE.CylinderGeometry(0.12, 0.23, 0.1, 18), 0x9aa0a4, x, 2.84, 1.7); c("k-in", new THREE.CylinderGeometry(0.2, 0.2, 0.01, 18), 0x1c1e21, x, 2.786, 1.7); }
  c("k-in-metal", BOX, 0x9aa0a4, 0, 3.36, -3.7, 0, 0, 0, OFFICE.w, 0.3, 0.5); for (let x = -6; x < 7; x += 2) c("k-in-metal", BOX, 0x83898d, x, 3.36, -3.7, 0, 0, 0, 0.05, 0.34, 0.54);
  for (const [z, a] of [[-1.0, 0.5], [2.9, -0.62]]) { // a: which way the spots lean (the south rail lights the poster wall)
    c("k-in-metal", BOX, 0x17181b, 0, 3.0, z, 0, 0, 0, 12.6, 0.04, 0.05);
    for (const x of [-5.6, -1.9, 1.9, 5.6]) c("k-in-metal", BOX, 0x17181b, x, 3.45, z, 0, 0, 0, 0.015, 0.9, 0.015);
    for (let k = 0; k < 7; k++) {
      const x = -5.4 + k * 1.8, up = Math.cos(a) * 0.09, back = Math.sin(a) * 0.09;
      c("k-in-metal", BOX, 0x17181b, x, 2.94, z, 0, 0, 0, 0.02, 0.1, 0.02);
      c("k-in", new THREE.CylinderGeometry(0.055, 0.06, 0.18, 14), 0x17181b, x, 2.84, z, 0, a); c("k-glow", new THREE.CylinderGeometry(0.046, 0.046, 0.006, 14), 0xffedcc, x, 2.84 - up, z - back, 0, a);
    }
  }
  for (const { x, w } of WINDOWS) {
    put("pane", BOX, x, (SILL + HEAD) / 2, gz, 0, 0, 0, w, HEAD - SILL, 0.02);
    for (let k = 0; k <= 3; k++) c("k-in-metal", BOX, 0x2b2f35, x - w / 2 + (w * k) / 3, (SILL + HEAD) / 2, gz, 0, 0, 0, 0.06, HEAD - SILL, 0.09);
    for (const y of [0, 1, 2, 3, 4].map((k) => SILL + ((HEAD - SILL) * k) / 4)) c("k-in-metal", BOX, 0x2b2f35, x, y, gz, 0, 0, 0, w + 0.06, 0.05, 0.09);
    c("k-in", BOX, 0x8f8c86, x, SILL - 0.02, IZ0 + 0.08, 0, 0, 0, w + 0.12, 0.04, 0.2); // inside sill
    c("vc", BOX, 0xbab4a8, x, SILL - 0.05, IZ0 - T - 0.06, 0, 0, 0, w + 0.2, 0.06, 0.16); // outside sill
  }
  // the door: a solid wooden door with a steel handle, a mat
  const leaf = new THREE.Group(); leaf.position.set(IX1 + 0.12, 0, DOOR_Z - 0.68); leaf.name = "door"; scene.add(leaf); // on its hinges: it swings out in the opening
  const leafGeo = mergeGeometries([tint(rbox(0.06, 2.18, 1.36, 0.01).translate(0, 1.1, 0.68), 0x7a5232), tint(new THREE.BoxGeometry(0.05, 0.03, 0.14).translate(-0.06, 1, 1.18), 0xb9bec6), tint(new THREE.BoxGeometry(0.05, 0.03, 0.14).translate(0.06, 1, 1.18), 0xb9bec6)].map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!["position", "normal", "color"].includes(k)) n.deleteAttribute(k); return n; }))!;
  c("k-in", BOX, 0x4a4f57, IX1 - 0.6, 0.024, DOOR_Z, 0, 0, 0, 1.0, 0.006, 1.4);

  // the interns' desks under the windows; a frog figurine, flash cards, a phone on a stand
  const work = workplaces("img/frog-jump.jpg"), station = work.at; // the team's own game, open in the editor
  INTERN_X.forEach((x) => { desk(x, DESK_Z); monitor(x, DESK_Z, 0, false, true); chair(x, INTERN_Z); }); // (the left screen of each is live)
  const live = liveScreens(INTERN_X, DESK_Z); scene.add(live.mesh);
  c("k-in", new THREE.IcosahedronGeometry(0.06, 1), 0x4cbf3a, INTERN_X[0] - 0.5, 0.8, DESK_Z + 0.05, 0, 0, 0, 1.2, 0.8, 1);
  for (const s of [-1, 1]) c("k-in", new THREE.SphereGeometry(0.018, 8, 6), 0xffffff, INTERN_X[0] - 0.5 + s * 0.03, 0.84, DESK_Z + 0.08);
  for (let k = 0; k < 5; k++) c("k-in", BOX, k % 2 ? 0xfff4c8 : 0xffffff, INTERN_X[1] - 0.48, 0.77 + k * 0.006, DESK_Z + 0.1, 0.15 * k, 0, 0, 0.12, 0.005, 0.08);
  c("k-in-metal", BOX, 0x3a3d42, INTERN_X[2] - 0.5, 0.79, DESK_Z + 0.08, 0, 0, 0, 0.07, 0.04, 0.07);
  c("k-in", rbox(0.075, 0.155, 0.01, 0.004), 0x15171b, INTERN_X[2] - 0.5, 0.88, DESK_Z + 0.07, 0, -0.2);
  c("k-glow", BOX, 0x5ac8ff, INTERN_X[2] - 0.5, 0.881, DESK_Z + 0.077, 0, -0.2, 0, 0.066, 0.138, 0.002);

  // the team bench: one long oak top on black steel, six places back to back with a felt screen between them, drawers, mugs, notebooks, a plant
  c("k-in", rbox(7.0, 0.05, 1.5, 0.02), 0xae7d49, 0, 0.745, TABLE_Z);
  for (const x of [-3.1, 0, 3.1]) {
    c("k-in-metal", BOX, 0x2b2f35, x, 0.36, TABLE_Z, 0, 0, 0, 0.05, 0.72, 1.3);
    c("k-in-metal", BOX, 0x2b2f35, x, 0.04, TABLE_Z, 0, 0, 0, 0.08, 0.04, 1.4);
  }
  for (const x of [-2.4, 0, 2.4]) {
    chair(x, TABLE_Z + 1.0); chair(x, TABLE_Z - 1.0, Math.PI);
    station(x, TABLE_Z + 0.4, 0, x === 0); station(x, TABLE_Z - 0.4, Math.PI, x !== 0);
    c("k-in", rbox(1.5, 0.36, 0.03, 0.01), 0x50565c, x, 0.95, TABLE_Z); // felt
  }
  for (const x of [-1.2, 1.2]) for (const s of [-1, 1]) { // drawers between the places
    c("k-in", rbox(0.4, 0.56, 0.6, 0.012), 0x34383e, x, 0.32, TABLE_Z + s * 0.36);
    for (let d = 0; d < 3; d++) c("k-in-metal", BOX, 0x8e949c, x, 0.14 + d * 0.18, TABLE_Z + s * 0.666, 0, 0, 0, 0.13, 0.012, 0.014);
  }
  for (const [x, s] of [[-0.62, -1], [1.75, -1], [3.1, 1]]) { // headphones, put down
    c("k-in", new THREE.TorusGeometry(0.085, 0.011, 8, 18, Math.PI), 0x17181b, x, 0.79, TABLE_Z + s * 0.5, 0.4, -Math.PI / 2);
    for (const e of [-1, 1]) c("k-in", new THREE.CylinderGeometry(0.042, 0.042, 0.036, 14), 0x202227, x + e * 0.078, 0.79, TABLE_Z + s * 0.5 - e * 0.033);
  }
  furnish("desklamp", -3.2, TABLE_Z - 0.2, 0.6, 0.77, 1.35); furnish("desklamp", 1.2, TABLE_Z + 0.2, -0.5, 0.77, 1.35);
  for (const [x, z, col] of [[-1.3, 0.35, 0xf4efe6], [1.3, 1.0, 0xa8443a], [3.25, 0.2, 0x2f5f7a], [-3.2, 0.95, 0xd9a93c]] as const) c("k-in", new THREE.CylinderGeometry(0.04, 0.035, 0.09, 10), col, x, 0.815, z);
  c("k-in", BOX, 0x2f5f8a, -1.15, 0.775, 1.05, 0.3, 0, 0, 0.2, 0.012, 0.28); c("k-in", BOX, 0xe8e4da, 1.2, 0.775, 0.15, -0.2, 0, 0, 0.21, 0.012, 0.29);
  c("k-in", new THREE.CylinderGeometry(0.09, 0.07, 0.14, 12), 0x9a4e34, -1.2, 0.84, TABLE_Z); // a small plant in the middle
  for (let k = 0; k < 3; k++) c("k-in", new THREE.IcosahedronGeometry(0.1, 1), [0x3f6b34, 0x4d7d3b, 0x5b8a40][k], -1.2 + Math.sin(k * 2.1) * 0.05, 0.97 + k * 0.03, TABLE_Z + Math.cos(k * 2.1) * 0.05);

  // bean bags on a round rug, and the two big plants by the windows and the poster wall
  put("k-floor", tint(new THREE.CircleGeometry(1.5, 32), 0x7a8aa0), IX0 + 1.4, 0.023, 0.75, 0, -Math.PI / 2);
  const bag = (x: number, z: number, col: number, s: number) => c("k-in", new THREE.IcosahedronGeometry(0.5, 2), col, x, 0.26 * s, z, rnd() * 3, 0, 0, 0.95 * s, 0.55 * s, 0.9 * s);
  bag(MATES.beanbag[0] - 0.2, MATES.beanbag[1], 0xd99a2a, 1); bag(IX0 + 0.75, -0.05, 0x2f8a8a, 0.95); bag(IX0 + 0.8, 1.6, 0xd8584a, 0.9);
  for (const [x, z, s] of PLANTS) plant(x, z, s);
  for (const x of [-4.9, -2.1, 0.1, 5.5]) plant(x, IZ0 + 0.09, 0.34, SILL); // on the sills
  // the west wall: the team's board of sticky notes, a cork board of papers under the sign
  c("k-in-metal", BOX, 0xb9bec6, IX0 + 0.02, 1.75, -2.5, 0, 0, 0, 0.04, 1.5, 3.4); poster(scene, IX0 + 0.045, 1.75, -2.5, Math.PI / 2, 3.3, 1.4, canvasTexture(1024, 432, kanban), 0, true);
  c("k-in", BOX, 0x4a2f1e, IX0 + 0.02, 1.8, 0.8, 0, 0, 0, 0.03, 1.2, 2.5); c("k-in", BOX, 0x9a7048, IX0 + 0.035, 1.8, 0.8, 0, 0, 0, 0.02, 1.1, 2.4);
  for (let k = 0; k < 14; k++) c("k-in", BOX, [0xf1eee4, 0xe8d27a, 0xf1eee4, 0xb9d3e6, 0xf1eee4, 0xe6b9c4][k % 6], IX0 + 0.05, 2.07 - Math.floor(k / 7) * 0.52 + ((k * 7) % 5) * 0.02, -0.2 + (k % 7) * 0.33, 0, (((k * 5) % 7) - 3) * 0.02, 0, 0.006, 0.3, 0.22);
  furnish("floorlamp", IX0 + 0.3, 2.7); furnish("tallshelf", IX0 + 0.25, 3.4, -Math.PI / 2); // a reading lamp and a shelf by the bean bags (the CC0 interior, if in)

  // the kettle corner by the door: a counter, the kettle, mugs, the blue water jar on its stand
  if (!counterRun(IX1 - 0.33, 1.13, ["counter", "counter", "counter", "sink"], Math.PI / 2)) { // the CC0 kitchen units, else its own counter
    c("k-in", rbox(0.65, 0.9, 2.4, 0.02), 0x6b5a48, IX1 - 0.33, 0.45, 2.3);
    c("k-in", rbox(0.69, 0.04, 2.44, 0.01), 0xd9d4ca, IX1 - 0.34, 0.92, 2.3);
  }
  c("k-in-metal", new THREE.CylinderGeometry(0.08, 0.1, 0.22, 16), 0xc9ced4, IX1 - 0.3, 1.05, 1.6); // the kettle
  c("k-in", new THREE.TorusGeometry(0.06, 0.012, 6, 12, Math.PI), 0x22252b, IX1 - 0.3, 1.12, 1.6, Math.PI / 2, 0, -Math.PI / 2);
  for (let k = 0; k < 4; k++) c("k-in", new THREE.CylinderGeometry(0.04, 0.035, 0.09, 10), [0xf4efe6, 0x2f8a8a, 0xc0392b, 0xf4efe6][k], IX1 - 0.32, 0.985, 2.1 + k * 0.15);
  c("k-in", new THREE.CylinderGeometry(0.06, 0.06, 0.14, 12), 0xc04a2a, IX1 - 0.32, 1.01, 2.85); // the tea tin
  c("k-in-metal", BOX, 0x8e949c, IX1 - 0.32, 0.45, 4.05, 0, 0, 0, 0.36, 0.9, 0.36); // the water stand
  c("k-in", new THREE.CylinderGeometry(0.15, 0.15, 0.42, 16), 0x4a8ad8, IX1 - 0.32, 1.12, 4.05); // the jar

  // the poster wall: old red brick, seven frames with picture lights, the posters (filled later)
  c("brick", BOX, 0x9a4632, 0, OFFICE.h / 2, IZ1 - 0.012, 0, 0, 0, OFFICE.w - 0.02, OFFICE.h - 0.02, 0.02);
  for (const x of FRAME_X) {
    c("k-in", rbox(1.3, 1.75, 0.04, 0.01), 0x1a1410, x, 1.72, IZ1 - 0.035);
    c("k-in", BOX, 0x3a4656, x, 1.72, IZ1 - 0.055, 0, 0, 0, 1.16, 1.58, 0.005); // the empty mat
    c("k-in-metal", BOX, 0x2b2f35, x, 2.72, IZ1 - 0.12, 0, 0, 0, 0.5, 0.05, 0.2);
    c("k-glow", BOX, 0xfff0d0, x, 2.69, IZ1 - 0.18, 0, 0, 0, 0.46, 0.012, 0.05);
  }
  const atlas = canvasTexture(PW * 4, PH * 2, (g) => POSTERS.forEach((p, k) => DRAW[p.title](g, cell(k).x, cell(k).y)));
  POSTERS.forEach((p, k) => {
    if (!p.img) return;
    const img = new Image();
    img.onload = () => { DRAW[p.title]((atlas.image as HTMLCanvasElement).getContext("2d")!, cell(k).x, cell(k).y, img); atlas.needsUpdate = true; };
    img.src = p.img;
  });
  const posterGeo = mergeGeometries(FRAME_X.map((x, k) => {
    const g = new THREE.PlaneGeometry(1.1, 1.47).toNonIndexed(), uv = g.getAttribute("uv"), { x: px, y: py } = cell(k);
    const u0 = px / (PW * 4), u1 = (px + PW) / (PW * 4), v1 = 1 - py / (PH * 2), v0 = v1 - 0.5;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    return g.rotateY(Math.PI).translate(x, 1.72, WALL_Z);
  }))!;
  posterGeo.setDrawRange(0, 0); // empty until the ending fills them
  const posters = new THREE.Mesh(posterGeo, new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.45, emissive: 0xffffff, emissiveMap: atlas, emissiveIntensity: 0.12, envMapIntensity: 0.35 }));
  posters.name = "posters"; posters.receiveShadow = true; scene.add(posters);
  // each picture light's pool on the brick and the poster: it multiplies what is behind it, so the brick stays brick
  const PN = 48, pd = new Uint8Array(PN * PN * 4);
  for (let i = 0; i < PN * PN; i++) { const u = ((i % PN) + 0.5) / PN * 2 - 1, v = (Math.floor(i / PN) + 0.5) / PN, w = 0.42 + (1 - v) * 0.5, k = THREE.MathUtils.clamp(1 - (Math.abs(u) / w) ** 2.4, 0, 1) * THREE.MathUtils.smoothstep(v, 0, 0.45) * (0.55 + 0.45 * v) * THREE.MathUtils.smoothstep(1 - v, 0, 0.06); pd.set([255 * k, 226 * k, 176 * k, 255], i * 4); }
  const poolTex = new THREE.DataTexture(pd, PN, PN); poolTex.magFilter = poolTex.minFilter = THREE.LinearFilter; poolTex.needsUpdate = true;
  const poolGeo = mergeGeometries(FRAME_X.map((x) => new THREE.PlaneGeometry(1.78, 2.5).toNonIndexed().rotateY(Math.PI).translate(x, 1.44, WALL_Z - 0.015)))!; poolGeo.setDrawRange(0, 0);
  const pools = new THREE.Mesh(poolGeo, new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor }));
  pools.name = "pools"; pools.renderOrder = 5; scene.add(pools);

  poster(scene, IX0 + 0.02, 2.95, MATES.beanbag[1], Math.PI / 2, 2.6, 0.65, canvasTexture(640, 160, chimpvine), 0.3, true);

  // the interns' ? bubbles (sprites: not in the shadow or AO passes)
  const bubbleTex = canvasTexture(128, 128, bubble), solved = new Set<number>();
  const bubbles = INTERN_X.map((x) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex, depthWrite: false }));
    s.position.set(x, 1.72, INTERN_Z); s.scale.setScalar(0.34); scene.add(s); return s;
  });

  // morning room light: a little warm under the panels (the sun comes in through the windows)
  const lamps = [-3.6, 3.6].map((x) => { const l = new THREE.PointLight(0xffe9cc, 15, 13, 1.6); l.position.set(x, 2.75, 1.5); scene.add(l); return l; }); // (two: every surface pays for each)

  // ---------- Gairidhara outside the windows ----------
  const YARD = IZ0 - T - 3.0, LANE0 = YARD - 0.4, LANE1 = LANE0 - 3.8, FRONT = LANE1 - 3.2; // our yard wall, the lane, the houses' fronts (z)
  c("flat", new THREE.PlaneGeometry(1400, 1400), 0x7c8455, 0, 0, 0, 0, -Math.PI / 2);
  c("flat", BOX, 0x6f8a4a, 0, 0.01, (IZ0 - T + YARD) / 2, 0, 0, 0, 30, 0.02, IZ0 - T - YARD); // our lawn
  c("flat", BOX, 0x9a948a, IX1 + 1.5, 0.015, (IZ0 - T + YARD) / 2, 0, 0, 0, 1.6, 0.02, IZ0 - T - YARD); // the path to the gate
  c("flat", BOX, 0x5e5d5c, 0, 0.012, (LANE0 + LANE1) / 2, 0, 0, 0, 90, 0.024, LANE0 - LANE1); // the lane
  for (let i = 0; i < 12; i++) c("flat", new THREE.CircleGeometry(0.4 + rnd() * 0.9, 10), 0x4a4a4a, -40 + rnd() * 80, 0.026, LANE1 + 0.6 + rnd() * 2.6, 0, -Math.PI / 2, 0, 1.6, 1, 1);
  for (const z of [LANE0 - 0.15, LANE1 + 0.15]) c("flat", BOX, 0x8a8478, 0, 0.04, z, 0, 0, 0, 90, 0.08, 0.3); // drain edges
  // what the open door shows: a paved step, the side wall of the compound with pots along it, a tree over it
  c("flat", BOX, 0xa7a096, IX1 + 1.7, 0.012, DOOR_Z, 0, 0, 0, 2.9, 0.024, 3.2);
  c("vc", BOX, 0xe2d6bf, IX1 + 3.5, 1.05, -0.6, 0, 0, 0, 0.22, 2.1, 9.4); c("vc", BOX, 0x9a4632, IX1 + 3.5, 2.13, -0.6, 0, 0, 0, 0.32, 0.08, 9.5); c("vc", BOX, 0x9a4632, IX1 + 3.38, 0.22, -0.6, 0, 0, 0, 0.04, 0.44, 9.4);
  for (const [z, s, g] of [[-3.1, 1, 0x4d7d3b], [-2.35, 0.8, 0x5b8a40], [-0.7, 1.1, 0x3f6b34], [0.1, 0.85, 0x4d7d3b]] as const) { c("vc", new THREE.CylinderGeometry(0.17 * s, 0.12 * s, 0.3 * s, 10), 0x9a4e34, IX1 + 3.1, 0.15 * s, z); for (let k = 0; k < 4; k++) c("vc", new THREE.IcosahedronGeometry(0.2 * s, 1), g, IX1 + 3.1 + Math.sin(k * 1.9) * 0.1, (0.42 + k * 0.13) * s, z + Math.cos(k * 1.9) * 0.1); }
  broadleaf("vc", IX1 + 5.2, 0, -3.2, 1.05, seeded(8)); broadleaf("vc", IX1 + 5.6, 0, 1.6, 0.9, seeded(9));
  // our yard wall: low brick with a cream cap and a steel railing, a gate by the path
  for (const [a, b] of [[-15, IX1 + 0.7], [IX1 + 2.3, 15]]) {
    c("vc", BOX, 0x9a4632, (a + b) / 2, 0.55, YARD, 0, 0, 0, b - a, 1.1, 0.25);
    c("vc", BOX, 0xe8dcc4, (a + b) / 2, 1.13, YARD, 0, 0, 0, b - a + 0.04, 0.06, 0.3);
    c("vc-metal", BOX, 0x2b2f35, (a + b) / 2, 1.42, YARD, 0, 0, 0, b - a, 0.04, 0.04);
    for (let x = a + 0.1; x < b; x += 0.25) c("vc-metal", BOX, 0x2b2f35, x, 1.28, YARD, 0, 0, 0, 0.025, 0.3, 0.025);
  }
  c("vc-metal", BOX, 0x2f5a3a, IX1 + 1.5, 0.75, YARD, 0, 0, 0, 1.5, 1.4, 0.05); // the gate

  // houses across the lane: two rows of Kathmandu family homes, compound walls with gates, trees in the yards
  const BODY = [0xe9e1cf, 0xe3cfa0, 0xd8b49a, 0xc9d3c0, 0xd9d3c8, 0xf0e6d8, 0xcdbfa8];
  const kitHouses: House[] = []; // the family homes: Quaternius's village kit (stone/plaster modules, dark-wood windows, shutters, doors, flat roof), brick-red or painted
  const BRICK4 = [0xcf8566, 0xdb9272, 0xc27a5e]; let nth = 0; const KITPAINT = [0xf0c27a, PAINTS.blue, 0xf3e3b0, PAINTS.whitewash, PAINTS.pink, 0xf0d0a8, 0xe8e0c8];
  const house = (cx: number, fz: number, w0: number, d0: number, floors: number, body0: number, wall = true) => {
    const kit = !!village, nm = Math.max(3, Math.floor(w0 / 2)), w = kit ? nm * 2 : w0, d = kit ? 8 : d0; // the kit house is whole 2 m modules wide
    const FH = kit ? 3.12 : 3, h = floors * FH + (kit ? 0.05 : 0.3), n = nth++;
    const body = !kit ? body0 : n % 3 === 1 ? BRICK4[n % BRICK4.length] : KITPAINT[BODY.indexOf(body0) % KITPAINT.length]; // (the cream BODY tints read grey on the kit's stone: painted concrete needs stronger colours) // about a third are brick (kit stone tinted brick-red), the rest painted concrete
    const trim = new THREE.Color(body).multiplyScalar(0.8).getHex();
    if (kit) kitHouses.push({ x: cx, y: 0, z: fz - 4, ry: 0, w: nm, d: 4, floors, paint: body, modern: true, doorAt: 0 });
    else c("vc", rbox(w, h, d, 0.08), body, cx, h / 2, fz - d / 2);
    for (let f = 0; f < floors; f++) {
      if (!kit) {
        if (f) c("vc", BOX, trim, cx, f * 3 + 0.05, fz + 0.05, 0, 0, 0, w + 0.08, 0.16, 0.12);
        const n = Math.max(1, Math.floor(w / 2.4));
        for (let k = 0; k < n; k++) {
          const wx = cx + (k - (n - 1) / 2) * (w / n), y = f * 3 + 1.55;
          if (!f && k === 0) { c("vc", BOX, 0x5a3a24, wx, 1.05, fz + 0.03, 0, 0, 0, 1.0, 2.1, 0.06); continue; } // the front door
          put("k-glass", BOX, wx, y, fz + 0.02, 0, 0, 0, 1.1, 1.3, 0.04);
          c("vc", BOX, trim, wx, y - 0.72, fz + 0.06, 0, 0, 0, 1.3, 0.08, 0.14); c("vc", BOX, trim, wx, y + 0.72, fz + 0.06, 0, 0, 0, 1.3, 0.1, 0.12);
          c("vc-metal", BOX, 0x3a3d42, wx, y, fz + 0.05, 0, 0, 0, 0.04, 1.3, 0.03);
        }
      }
      if (f && rnd() < 0.45) { // a balcony with a railing and potted plants (code-made: the kit has none)
        const bw = Math.min(w - 1, 3.6);
        c("vc", rbox(bw, 0.12, 0.9, 0.03), trim, cx, f * FH + 0.1, fz + 0.45);
        c("vc-metal", BOX, 0x2b2f35, cx, f * FH + 1.0, fz + 0.88, 0, 0, 0, bw, 0.04, 0.04);
        for (let b = -bw / 2; b <= bw / 2 + 1e-6; b += 0.3) c("vc-metal", BOX, 0x2b2f35, cx + b, f * FH + 0.6, fz + 0.88, 0, 0, 0, 0.025, 0.8, 0.025);
        for (let p = 0; p < 3; p++) { const px = cx - bw / 2 + 0.4 + p * (bw - 0.8) / 2; c("vc", new THREE.CylinderGeometry(0.12, 0.09, 0.2, 8), 0x9a4e34, px, f * FH + 0.26, fz + 0.6); c("vc", new THREE.IcosahedronGeometry(0.16, 1), [0x4d7d3b, 0x5b8a40, 0xc0392b][p], px, f * FH + 0.46, fz + 0.6); }
      }
    }
    // the roof: a railing, a black water tank, a stair head, sometimes a solar water heater
    for (const [rx, rz, rw, rd] of [[cx, fz - 0.05, w, 0.05], [cx, fz - d + 0.05, w, 0.05], [cx - w / 2 + 0.05, fz - d / 2, 0.05, d], [cx + w / 2 - 0.05, fz - d / 2, 0.05, d]]) c("vc-metal", BOX, 0x3a3d42, rx, h + 0.9, rz, 0, 0, 0, rw, 0.04, rd);
    for (let x = cx - w / 2 + 0.1; x <= cx + w / 2; x += 0.9) c("vc-metal", BOX, 0x3a3d42, x, h + 0.45, fz - 0.05, 0, 0, 0, 0.04, 0.9, 0.04);
    c("vc", rbox(2.2, 2.4, 2.4, 0.05), body, cx - w / 2 + 1.5, h + 1.2, fz - d + 1.6); // the stair head (left: the kit's own black water tank sits back right)
    if (!kit) { c("vc", new THREE.CylinderGeometry(0.55, 0.55, 1.1, 14), 0x1d1f24, cx + w / 2 - 1.3, h + 0.85, fz - d + 1.4); c("vc-metal", BOX, 0x6d7076, cx + w / 2 - 1.3, h + 0.15, fz - d + 1.4, 0, 0, 0, 1.2, 0.3, 1.2); }
    if (rnd() < 0.5) {
      c("vc-metal", BOX, 0x1e2a4a, cx, h + 0.7, fz - d / 2, 0, -0.6, 0, 1.8, 0.05, 1.2); // the panel, tilted to the south sky
      c("vc", new THREE.CylinderGeometry(0.2, 0.2, 1.8, 12), 0xe8e8e8, cx, h + 1.15, fz - d / 2 - 0.55, 0, 0, Math.PI / 2);
    }
    if (wall) { // the compound wall in front, cream plaster with a gate
      const wz = LANE1 - 0.2, gx = cx - w / 2 + (kit ? 1 : 1.3);
      for (const [a, b] of [[cx - w / 2 - 1, gx - 0.8], [gx + 0.8, cx + w / 2 + 1]]) { c("vc", BOX, 0xe0d6c2, (a + b) / 2, 0.8, wz, 0, 0, 0, b - a, 1.6, 0.22); c("vc", BOX, trim, (a + b) / 2, 1.63, wz, 0, 0, 0, b - a + 0.04, 0.08, 0.28); }
      c("vc-metal", BOX, [0x6a1a1a, 0x1a4a2a, 0x2a2a4a][Math.floor(rnd() * 3)], gx, 0.8, wz, 0, 0, 0, 1.6, 1.5, 0.05);
    }
  };
  for (let x = -40; x < 40; ) {
    const w = 7 + rnd() * 3; house(x + w / 2, FRONT, w, 9, 2 + Math.floor(rnd() * 2), BODY[Math.floor(rnd() * BODY.length)]);
    if (rnd() < 0.7) broadleaf("vc", x + w + 1.2, 0, FRONT + 1.2, 0.8 + rnd() * 0.4, rnd); // a tree between the houses
    x += w + 2.2 + rnd() * 1.5;
  }
  for (let x = -46; x < 46; ) { // the second row, taller, behind
    const w = 8 + rnd() * 4; house(x + w / 2, FRONT - 13, w, 9, 3 + Math.floor(rnd() * 2), BODY[Math.floor(rnd() * BODY.length)], false);
    x += w + 1.5 + rnd() * 3;
  }
  if (village && kitHouses.length) for (const m of buildVillage(scene, village, kitHouses)) { m.renderOrder = 2; if (m.name === "village-stone") brickFronts(m); }
  for (const [x, z, s] of [[-11, YARD + 1.5, 1.1], [11.5, YARD + 1.6, 0.95], [-20, LANE1 - 1, 1.2], [18, LANE1 - 1.2, 1.0]]) broadleaf("vc", x, 0, z, s, rnd);
  // a pole and wires along the lane, two scooters parked by the walls
  {
    const tops: THREE.Vector3[] = [];
    for (const x of [-30, -10, 10, 30]) { c("vc", new THREE.CylinderGeometry(0.1, 0.15, 8.5, 8), 0x8f8b84, x, 4.25, LANE1 + 0.3); c("vc", BOX, 0x8f8b84, x, 8.0, LANE1 + 0.3, 0, 0, 0, 0.12, 0.12, 1.4); tops.push(V(x, 8.0, LANE1 + 0.3)); }
    for (let i = 0; i < tops.length - 1; i++) for (let k = 0; k < 3; k++) {
      const a = tops[i].clone().add(V(0, -k * 0.1, (k - 1) * 0.35)), b = tops[i + 1].clone().add(V(0, -k * 0.1, (k - 1) * 0.35)), m = a.clone().lerp(b, 0.5); m.y -= 0.9 + k * 0.3;
      c("vc", new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 14, 0.016, 4, false), 0x17181b, 0, 0, 0);
    }
    put("bike", motorbikeGeometry(0xa83a2e), -6.5, 0.02, LANE1 + 0.8, Math.PI / 2 + 0.2);
    put("bike", motorbikeGeometry(0x2f5f9a), 14, 0.02, LANE0 - 0.8, -Math.PI / 2 - 0.15);
  }
  // the valley beyond: Ch.1's rooftops far out and low, the rim, the Himalayas to the north
  {
    const FAR: Record<string, number> = { far1: 0x9c8074, far2: 0xab968e, far3: 0xb6abb4, gold: 0xc9a24a };
    farCity((key, geo, x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
      put("far", tint(geo, FAR[key]), z * 1.3 - 40, y * 0.5 - 1, -Math.sign(x) * (95 + Math.abs(x)) - 30, ry + Math.PI / 2, rx, rz, sx, sy * 0.5, sz),
    seeded(53));
    put("far", heightfield(0, -30, 640, 640, 64, 64, (x, z) => {
      const r = Math.hypot(x, z + 30);
      return r < 150 ? -2 : THREE.MathUtils.smoothstep(r, 150, 270) * (34 + 40 * wave(x, z, 5)) + 6 * wave(z * 3, x * 3, 9) - 2;
    }, (_y, steep, x, z) => new THREE.Color(0x4f7a3e).lerp(new THREE.Color(0x7b8f5a), wave(x * 2, z * 2, 1)).lerp(new THREE.Color(0x6c6a5e), steep > 0.45 ? 0.6 : 0).getHex()), 0, 0, 0);
    put("far", mountainRange(0, -640, 2400, 260, 380, 4), 0, 0, 0);
  }

  const merged = mergeBuckets(scene, { ...kitMats(), game: work.mat, brick: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.35 }), ...mats });
  brickFronts(merged.brick, false, [0.98, 0.76, 0.68], 1.6); merged.brick.castShadow = merged.game.castShadow = false;
  for (const [k, order] of [["vc", 2], ["vc-metal", 2], ["bike", 2], ["flat", 3], ["far", 4]] as const) if (merged[k]) merged[k].renderOrder = order; // the room first, then the lane behind its walls, the land last

  { const m = new THREE.Mesh(leafGeo, merged["k-in"].material); m.receiveShadow = true; leaf.add(m); }

  return {
    /** The door: 0 shut, 1 open (out to the path). */
    door(k: number) { leaf.rotation.y = 1.4 * k; },
    /** For a scene, one of the room's two lamps goes where the picture lights are (null: back in its place). */
    lamp(at: [number, number, number] | null, power = 15) { const [a, b] = lamps; if (at) b.position.set(...at); else b.position.set(3.6, 2.75, 1.5); b.intensity = at ? power : 15; a.intensity = at ? 6 : 15; },
    /** Intern k's screen starts working, `after` seconds from now. */
    fix(k: number, after = 0) { live.fix(k, after); },
    /** The interns' question marks, off while a scene plays. */
    marks(on: boolean) { bubbles.forEach((b, k) => { b.visible = on && !solved.has(k); }); },
    update(t: number) { live.update(t); bubbles.forEach((b, k) => { b.position.y = 1.72 + Math.sin(t * 2.2 + k * 1.7) * 0.03; }); },
    /** Shows the first n posters (in wall order) under their lights, one draw call for all of them and one for the lights. */
    setPosters(n: number) { const k = THREE.MathUtils.clamp(Math.floor(n), 0, POSTERS.length) * 6; posterGeo.setDrawRange(0, k); poolGeo.setDrawRange(0, k); },
    /** Intern k has been helped: their ? goes. */
    helped(k: number) { live.fix(k); solved.add(k); if (bubbles[k]) bubbles[k].visible = false; },
  };
}
