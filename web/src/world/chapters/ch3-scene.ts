import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { put, rbox, mergeBuckets, tint, seeded } from "../engine/build";
import { room, carve, desk, monitor, heroScreen, chair, plant, poster, canvasTexture, kitMats, fitFont, TWIN, type RoomSpec } from "../engine/kit";
import { counterRun, furnish, interiorNow } from "../engine/kit-interior";
import { buildVillage, villageNow, PAINTS, type House, type VillageSet } from "../engine/kit-village";
import { brickFronts } from "../engine/surface";
import { broadleaf, heightfield, mountainRange, wave } from "../engine/nature";
import { farCity } from "./ch1-street";
import { motorbikeGeometry, bikeMaterial } from "../engine/bikes";

// Neo Digital, Maitidevi: the studio is the ground floor of a four-storey block on a busy street that runs along z.
// The office's glass door (east wall) is shut until the game ships; then the rail camera steps out of it and rises to
// the Super World Saga billboard on the rooftop across the road. The street is only ever seen from that camera.
export const Y = 0.025; // the office floor: where feet stand
export const DOOR_Z = -3;
export const OFFICE: RoomSpec = { x: -6, z: 0, w: 10, d: 14, h: 3.4, t: 0.3, door: { side: "e", width: 1.8, height: 2.4, at: DOOR_Z } }; // inner x -11..-1, z -7..7
export const DESK_X = [-7.4, -5.7, -4.0];
export const ROW_A = 1.4, ROW_B = 4.6; // desk centres (z); every desk faces -z, its chair 0.75 m behind it
export const HERO_X = DESK_X[2]; // your desk: row A, the end nearest the street windows
export const BOARD_X = -6.5; // the whiteboard, on the north wall
export const TABLE: [number, number] = [-6.0, -2.6]; // the test-phone table
export const BILLBOARD = { x: 13.6, y: 18.2, z: DOOR_Z, w: 14.4, h: 7.2 }; // the panel's centre, on the roof across the road
export const BILLBOARD_IMG = "img/super-world-saga.jpg";
/** The office's street windows: real openings, glazed, looking out on the street (z centre, width). */
export const STREET_WINDOWS = [{ z: -5.4, w: 2.0 }, { z: 0.6, w: 2.6 }, { z: 3.8, w: 2.6 }];
const SILL = 0.8, HEAD = 2.6; // their sill and head heights
export const FRONT_W = -0.7, KERB_W = 2.6, KERB_E = 9.4, FRONT_E = 12.4; // building lines and kerbs (x), the road between the kerbs

const IX0 = OFFICE.x - OFFICE.w / 2, IX1 = OFFICE.x + OFFICE.w / 2, IZ0 = OFFICE.z - OFFICE.d / 2, IZ1 = OFFICE.z + OFFICE.d / 2; // inner faces
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const solid = (ax: number, az: number, bx: number, bz: number, h: number) => new THREE.Box3(V(ax, 0, az), V(bx, h, bz));
const PLANTS: [number, number, number][] = [[IX1 - 0.45, IZ1 - 0.5, 1.2], [IX0 + 0.5, -0.6, 1], [IX1 - 0.45, IZ0 + 0.5, 1.3]];
/** The closed glass door: it fills the doorway, so the body and the camera stay in the office. */
export const DOOR_BOX = solid(IX1, DOOR_Z - 0.9, IX1 + (OFFICE.t ?? 0.3), DOOR_Z + 0.9, 2.4);
/** Solid furniture for the body and the camera: each desk row (desks + chairs) is one box; the phone table, the server
 *  racks, the coffee counter and the plants have their own. The aisles between and around them stay free. */
export const OFFICE_FURNITURE = [
  solid(DESK_X[0] - 0.75, ROW_A - 0.375, DESK_X[2] + 0.75, ROW_A + 1.01, 1.3),
  solid(DESK_X[0] - 0.75, ROW_B - 0.375, DESK_X[2] + 0.75, ROW_B + 1.01, 1.3),
  solid(TABLE[0] - 0.9, TABLE[1] - 0.45, TABLE[0] + 0.9, TABLE[1] + 0.45, 0.85),
  solid(IX0, -6.9, IX0 + 1.0, -5.0, 2.1), // the two server racks
  solid(IX0, 4.6, IX0 + 0.7, IZ1, 1.0), // the coffee counter
  solid(-9.9, IZ0, -8.1, IZ0 + 0.55, 1.6), solid(-4.2, IZ0, -2.6, IZ0 + 0.55, 1.6), // the shelves
  ...PLANTS.map(([x, z]) => solid(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 1.0)),
];

const BOX = new THREE.BoxGeometry(1, 1, 1);
const FH = 3.2; // storey height outside

// ---------- canvases ----------
function whiteboard(g: CanvasRenderingContext2D) {
  g.fillStyle = "#f4f3ee"; g.fillRect(0, 0, 1024, 420);
  g.strokeStyle = "#b8bcc2"; g.lineWidth = 8; g.strokeRect(4, 4, 1016, 412);
  g.lineCap = "round"; g.lineJoin = "round";
  const pen = (c: string, w = 5) => { g.strokeStyle = c; g.fillStyle = c; g.lineWidth = w; };
  pen("#1f4fa8"); g.font = "600 40px 'Segoe Print', 'Comic Sans MS', cursive"; g.fillText("World 1-1: The Cave", 30, 58);
  pen("#222", 4); // the level: ground, a pit, a ledge, ? blocks, coins, the bat, the flag
  g.beginPath(); g.moveTo(30, 360); g.lineTo(330, 360); g.lineTo(330, 400); g.moveTo(430, 400); g.lineTo(430, 360); g.lineTo(700, 360); g.lineTo(700, 300); g.lineTo(990, 300); g.stroke();
  for (let k = 0; k < 3; k++) { g.strokeRect(170 + k * 52, 200, 50, 50); g.font = "700 32px Arial"; g.fillText("?", 186 + k * 52, 236); }
  pen("#d08a10", 4); for (const [x, y] of [[180, 150], [232, 150], [284, 150], [510, 250], [550, 230], [590, 250]]) { g.beginPath(); g.ellipse(x, y, 9, 15, 0, 0, Math.PI * 2); g.stroke(); }
  pen("#222", 4); g.beginPath(); g.arc(90, 318, 14, 0, Math.PI * 2); g.moveTo(90, 332); g.lineTo(90, 352); g.moveTo(78, 340); g.lineTo(102, 340); g.stroke(); // the hero
  pen("#c0392b", 4); g.setLineDash([10, 10]); g.beginPath(); g.moveTo(110, 300); g.quadraticCurveTo(380, 120, 460, 340); g.stroke(); g.setLineDash([]);
  g.font = "600 28px 'Segoe Print', cursive"; g.fillText("jump!", 330, 170);
  g.beginPath(); g.moveTo(780, 210); g.lineTo(800, 196); g.lineTo(820, 210); g.lineTo(840, 196); g.lineTo(860, 210); g.stroke(); g.fillText("bat", 790, 250); // a bat
  pen("#222", 4); g.beginPath(); g.moveTo(950, 300); g.lineTo(950, 170); g.stroke(); pen("#2f9e44"); g.beginPath(); g.moveTo(950, 170); g.lineTo(995, 188); g.lineTo(950, 206); g.fill();
  pen("#1f4fa8"); g.font = "500 24px 'Segoe Print', cursive"; g.fillText("coins = 200 cap", 640, 110); g.fillText("pit: too wide? playtest", 470, 400 - 8);
  [[352, 44, "#ffd84d"], [404, 52, "#ff9ec4"], [456, 42, "#8fd6ff"], [900, 34, "#ffd84d"], [946, 44, "#9be08a"], [900, 84, "#ff9ec4"], [566, 44, "#9be08a"], [618, 36, "#ffd84d"]].forEach(([x, y, col], k) => { // sticky notes
    g.save(); g.translate(x as number, y as number); g.rotate(((k * 37) % 11 - 5) * 0.02); g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(-18, -15, 42, 42); g.fillStyle = col as string; g.fillRect(-21, -20, 42, 42);
    g.fillStyle = "rgba(40,40,40,.6)"; for (let l = 0; l < 3; l++) g.fillRect(-15, -11 + l * 10, 18 + ((k * 7 + l * 5) % 12), 3); g.restore();
  });
}

/** A two-screen workplace for desks at (x, z), ry 0 or π: the engine with one of the owner's own games open beside code, or code on both. Merge its bucket "game" with `mat`. */
export function workplaces(picture: string) {
  const art = canvasTexture(512, 296, unityScreen), tw = interiorNow() ? TWIN : 0, mat = new THREE.MeshBasicMaterial({ map: art, color: new THREE.Color(1.1, 1.1, 1.1), toneMapped: false });
  if (typeof Image !== "undefined") { const img = new Image(); img.onload = () => { (art.image as HTMLCanvasElement).getContext("2d")!.drawImage(img, 0, img.height * 0.2, img.width, img.width * 0.59, 104, 26, 302, 178); art.needsUpdate = true; }; img.src = picture; }
  return { mat, at(x: number, z: number, ry: number, game: boolean) {
    monitor(x, z, ry, !game, true); if (!game) return;
    const s = ry ? -1 : 1, h = heroScreen(mat, x - tw * s, z, ry); put("game", h.geometry, h.position.x, h.position.y, h.position.z, ry, h.rotation.x * s);
  } };
}
export function unityScreen(g: CanvasRenderingContext2D) { // an engine editor: toolbar, hierarchy, the scene view (the cave level), inspector, project
  g.fillStyle = "#1e1e1e"; g.fillRect(0, 0, 512, 296);
  g.fillStyle = "#3c3c3c"; g.fillRect(0, 0, 512, 22);
  g.fillStyle = "#c8c8c8"; for (const x of [230, 252, 274]) g.fillRect(x, 6, 12, 10);
  g.fillStyle = "#2a2a2a"; g.fillRect(4, 26, 96, 178); g.fillRect(410, 26, 98, 266); g.fillRect(4, 208, 402, 84);
  g.fillStyle = "#9aa0a6"; for (let i = 0; i < 9; i++) g.fillRect(12 + (i % 3 ? 10 : 0), 34 + i * 18, 50 + ((i * 37) % 30), 6);
  for (let i = 0; i < 11; i++) { g.fillRect(418, 34 + i * 22, 36, 6); g.fillStyle = "#4a4a4a"; g.fillRect(460, 32 + i * 22, 42, 10); g.fillStyle = "#9aa0a6"; }
  for (let i = 0; i < 6; i++) { g.fillStyle = ["#e8a23c", "#4aa8ff", "#8fd16a"][i % 3]; g.fillRect(16 + i * 64, 222, 44, 34); g.fillStyle = "#9aa0a6"; g.fillRect(16 + i * 64, 262, 44, 5); }
  const sx = 104, sy = 26, sw = 302, sh = 178; // the scene view
  const gr = g.createLinearGradient(0, sy, 0, sy + sh); gr.addColorStop(0, "#4a4c58"); gr.addColorStop(1, "#2c2e38"); g.fillStyle = gr; g.fillRect(sx, sy, sw, sh);
  g.fillStyle = "#3a3c46"; for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo(sx + 20 + k * 44, sy); g.lineTo(sx + 34 + k * 44, sy + 40 + (k % 3) * 14); g.lineTo(sx + 48 + k * 44, sy); g.fill(); }
  g.fillStyle = "#e88a2c"; for (let k = 0; k < 3; k++) g.fillRect(sx + 110 + k * 30, sy + 70, 28, 28);
  g.fillStyle = "#ffe7b0"; for (let k = 0; k < 3; k++) g.fillRect(sx + 120 + k * 30, sy + 76, 8, 14);
  g.fillStyle = "#f2c230"; for (let k = 0; k < 5; k++) g.fillRect(sx + 40 + k * 50, sy + 30 + (k % 2) * 8, 6, 16);
  g.fillStyle = "#6b5a4a"; g.fillRect(sx, sy + sh - 22, sw, 22);
  g.fillStyle = "#3fbf6a"; g.fillRect(sx + 40, sy + sh - 52, 16, 26); g.fillStyle = "#f0c8a0"; g.fillRect(sx + 42, sy + sh - 62, 12, 11);
  g.strokeStyle = "#ff7b00"; g.lineWidth = 2; g.strokeRect(sx + 108, sy + 68, 92, 32); // the selected object
}

function postersStrip(g: CanvasRenderingContext2D) { // the studio's other games, framed on the wall
  const panel = (x: number, bg: [string, string], title: string, draw: () => void) => {
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]);
    g.fillStyle = "#e9e4da"; g.fillRect(x, 0, 256, 256);
    g.fillStyle = "#26282d"; g.fillRect(x + 14, 8, 228, 240);
    g.fillStyle = gr; g.fillRect(x + 22, 16, 212, 224);
    draw();
    g.fillStyle = "#fff"; g.font = "800 24px Arial, sans-serif"; g.textAlign = "center"; g.fillText(title, x + 128, 222); g.textAlign = "left";
  };
  panel(0, ["#3d9a4a", "#1f5e2a"], "2 Player Football", () => {
    g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 3; g.strokeRect(40, 40, 176, 140); g.beginPath(); g.moveTo(128, 40); g.lineTo(128, 180); g.stroke();
    g.beginPath(); g.arc(128, 110, 22, 0, Math.PI * 2); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.arc(150, 96, 9, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#e84a3c"; g.fillRect(80, 100, 14, 24); g.fillStyle = "#3c7be8"; g.fillRect(170, 112, 14, 24);
  });
  panel(256, ["#7b4ad8", "#3a1f78"], "Nimble Noggins", () => {
    for (const [x, y, c] of [[338, 96, "#ffcf5a"], [384, 120, "#ff7aa8"], [430, 92, "#6ad6ff"]] as const) { g.fillStyle = c; g.beginPath(); g.arc(x, y, 26, 0, Math.PI * 2); g.fill(); g.fillStyle = "#222"; g.fillRect(x - 10, y - 6, 5, 7); g.fillRect(x + 5, y - 6, 5, 7); }
  });
  panel(512, ["#f4efe2", "#d9cdb2"], "Ludo Super", () => {
    const c = ["#e84a3c", "#3c9a4a", "#f2c230", "#3c7be8"];
    for (let k = 0; k < 4; k++) { g.fillStyle = c[k]; g.fillRect(552 + (k % 2) * 92, 36 + Math.floor(k / 2) * 92, 84, 84); }
    g.fillStyle = "#fff"; g.fillRect(612, 96, 56, 56); g.fillStyle = "#222"; g.font = "800 40px Arial"; g.fillText("⚄", 620, 140);
  });
  g.fillStyle = "#fff";
}

function nameSign(bg: string, fg: string, sub: string) {
  return (g: CanvasRenderingContext2D) => {
    g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
    g.fillStyle = fg; g.textBaseline = "middle"; fitFont(g, "NEO DIGITAL", 512 - 34 - 20, 58, "800"); g.fillText("NEO DIGITAL", 34, 56);
    g.font = "500 22px Arial, sans-serif"; g.globalAlpha = 0.75; g.fillText(sub, 36, 104); g.globalAlpha = 1;
  };
}

// lit windows: one atlas (one draw call) of painted interiors, warm and never white. Top row: four rooms (curtains,
// a TV-blue room with someone in it, a half-drawn blind, a dim lamp-lit room); bottom row: two shops and an office.
const WIN_CELLS: [number, number, number, number][] = [[0, 0.5, 0.25, 1], [0.25, 0.5, 0.5, 1], [0.5, 0.5, 0.75, 1], [0.75, 0.5, 1, 1], [0, 0, 0.375, 0.5], [0.375, 0, 0.75, 0.5], [0.75, 0, 1, 0.5]];
const SHOP_CELL = 4, OFFICE_CELL = 6;
const WIN_IN = -0.1, WIN_Y = 1.62; // the kit window's glass: how far behind the wall's face, and its centre above the floor
function windowAtlas(g: CanvasRenderingContext2D) {
  const glow = (x: number, y: number, w: number, h: number, inner: string, outer: string, cx = 0.5, cy = 0.25) => {
    const gr = g.createRadialGradient(x + w * cx, y + h * cy, 4, x + w * cx, y + h * cy, Math.max(w, h) * 0.85);
    gr.addColorStop(0, inner); gr.addColorStop(1, outer); g.fillStyle = gr; g.fillRect(x, y, w, h);
  };
  // rooms
  glow(0, 0, 256, 256, "#e8a868", "#6e3c22");
  g.fillStyle = "#5e1e1a"; g.fillRect(0, 0, 58, 256); g.fillRect(198, 0, 58, 256);
  g.fillStyle = "rgba(0,0,0,.25)"; for (const x of [12, 30, 46, 210, 228, 244]) g.fillRect(x, 0, 6, 256);
  glow(256, 0, 256, 256, "#c98a5a", "#4a2c22", 0.3, 0.3);
  g.fillStyle = "rgba(90,130,200,.45)"; g.fillRect(256 + 150, 120, 106, 136);
  g.fillStyle = "#24160f"; g.beginPath(); g.arc(256 + 90, 160, 24, 0, Math.PI * 2); g.fill(); g.fillRect(256 + 50, 182, 80, 74);
  glow(512, 0, 256, 256, "#ecb070", "#7a4426", 0.5, 0.7);
  g.fillStyle = "#c9a878"; g.fillRect(512, 0, 256, 112); g.fillStyle = "rgba(80,50,30,.35)"; for (let y = 8; y < 112; y += 12) g.fillRect(512, y, 256, 3);
  g.fillStyle = "#2a1a10"; g.fillRect(512 + 170, 190, 30, 66); g.beginPath(); g.arc(512 + 185, 180, 26, 0, Math.PI * 2); g.fill();
  glow(768, 0, 256, 256, "#b8784a", "#3a2218", 0.75, 0.4);
  g.fillStyle = "#24160f"; g.fillRect(768 + 20, 60, 90, 8); g.fillRect(768 + 20, 110, 90, 8); g.fillRect(768 + 20, 60, 8, 196);
  g.fillStyle = "#5a3a24"; for (let k = 0; k < 6; k++) g.fillRect(768 + 32 + k * 13, 40 + (k % 2) * 4, 9, 20);
  // shops: a bright ceiling strip, shelves of goods, a counter, the shopkeeper
  const shop = (x: number, wall: string, goods: string[]) => {
    glow(x, 256, 384, 256, wall, "#5a3a26", 0.5, 0.1);
    g.fillStyle = "#f2d6a2"; g.fillRect(x + 20, 262, 344, 10);
    for (let r = 0; r < 3; r++) {
      g.fillStyle = "#4a3020"; g.fillRect(x + 16, 320 + r * 44, 352, 5);
      for (let k = 0; k < 18; k++) { g.fillStyle = goods[(k + r) % goods.length]; g.fillRect(x + 20 + k * 19, 296 + r * 44, 14, 22 + ((k * 7 + r) % 3) * 2); }
    }
    g.fillStyle = "#3a2418"; g.fillRect(x, 452, 384, 60);
    g.fillStyle = "#1e130c"; g.beginPath(); g.arc(x + 280, 432, 18, 0, Math.PI * 2); g.fill(); g.fillRect(x + 262, 448, 36, 20);
  };
  shop(0, "#e2b47a", ["#c0392b", "#2a55a8", "#e8c040", "#2f9e44", "#e8e0d0"]);
  shop(384, "#d8c89a", ["#e8e0d0", "#7fb08a", "#c8d8e8", "#e8a0a0"]);
  // an office floor: ceiling panels, desks and screens
  glow(768, 256, 256, 256, "#d8c8a0", "#4a4036", 0.5, 0.1);
  g.fillStyle = "#f0e2c0"; for (const x of [800, 900]) g.fillRect(x, 270, 60, 8);
  g.fillStyle = "#2a2620"; g.fillRect(768, 430, 256, 82);
  g.fillStyle = "#6a9ad0"; for (const x of [790, 860, 930]) g.fillRect(x, 400, 44, 28);
}
/** A 1 x 1 plane facing +z showing cell k of the window atlas. */
function winPlane(k: number) {
  const [u0, v0, u1, v1] = WIN_CELLS[k], g = new THREE.PlaneGeometry(1, 1), uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  return g;
}

// the dusk sky: Ch.3's own evening over Maitidevi. An afterglow band low down (it climbs higher toward the glow, behind
// the billboard), then pink, purple and deep blue overhead. Drawn at the far plane after the scene, so it only fills
// what is still sky, and only at dusk.
const DOME_VS = [
  "varying vec3 vDir;",
  "void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vDir = wp.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * wp; gl_Position.z = gl_Position.w; }",
].join("\n");
const DOME_FS = [
  "uniform vec3 cH, cP, cM, cU, cZ, warm; varying vec3 vDir;",
  "void main() {",
  "  vec3 d = normalize(vDir);",
  "  float g = max(dot(normalize(vec3(d.x, 0.0, d.z) + 1e-5), warm), 0.0);",
  "  float y = max(d.y, 0.0) / (1.0 + 1.7 * g * g);",
  "  vec3 c = mix(cH, cP, smoothstep(0.0, 0.08, y));",
  "  c = mix(c, cM, smoothstep(0.06, 0.22, y));",
  "  c = mix(c, cU, smoothstep(0.18, 0.45, y));",
  "  c = mix(c, cZ, smoothstep(0.42, 0.9, y));",
  "  c *= 1.0 + 0.45 * g * (1.0 - smoothstep(0.0, 0.3, y));",
  "  gl_FragColor = vec4(c, 1.0);",
  "}",
].join("\n");
function duskDome() {
  const L = (hex: number) => new THREE.Color(hex).multiplyScalar(0.55); // linear, scaled down for the ACES curve at dusk exposure
  const mat = new THREE.ShaderMaterial({
    uniforms: { cH: { value: L(0xff8a4c) }, cP: { value: L(0xe86a7e) }, cM: { value: L(0x7a4f8e) }, cU: { value: L(0x2d3470) }, cZ: { value: L(0x1a2250) }, warm: { value: new THREE.Vector3(1, 0, 0.25).normalize() } },
    vertexShader: DOME_VS, fragmentShader: DOME_FS, side: THREE.BackSide, depthWrite: false,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), mat);
  m.name = "dusk-sky"; m.renderOrder = 1; m.frustumCulled = false; m.visible = false;
  return m;
}

// the shop signs on the street, one canvas (one draw call): eight 1024 × 128 rows
const SIGNS: [string, string, string, string][] = [
  ["#b8322a", "#fff3d6", "Maitidevi Momo House", "मैतीदेवी"],
  ["#1f7a4a", "#ffffff", "New Life Pharmacy", "फार्मेसी"],
  ["#1f4fa8", "#ffffff", "Om Mobile Centre", "मोबाइल"],
  ["#6e3a26", "#ffe3b0", "Chiya Ghar · Tea & Snacks", "चिया घर"],
  ["#f2c230", "#2a2420", "Annapurna Stationery", "किताब · कापी"],
  ["#5a2a78", "#f6e8ff", "Sagarmatha Tailors", "टेलर्स"],
  ["#d9661c", "#fff6e6", "Pokhara Sweets & Bakery", "मिठाई"],
  ["#14284a", "#cfe4ff", "Ideal Computer Institute", "कम्प्युटर"],
];
function signAtlas(g: CanvasRenderingContext2D) {
  SIGNS.forEach(([bg, fg, name, dv], k) => {
    const y = k * 128;
    g.fillStyle = bg; g.fillRect(0, y, 1024, 128);
    g.strokeStyle = fg; g.globalAlpha = 0.6; g.lineWidth = 6; g.strokeRect(8, y + 8, 1008, 112); g.globalAlpha = 1;
    g.fillStyle = fg; g.textBaseline = "middle"; fitFont(g, name, 640, 56, "800"); g.fillText(name, 36, y + 66); // leaves room for the Devanagari on the right
    g.font = "600 40px 'Noto Sans Devanagari', 'Nirmala UI', sans-serif"; g.textAlign = "right"; g.fillText(dv, 990, y + 66); g.textAlign = "left";
  });
}
/** A 1 × 1 plane facing +z showing sign row k of the atlas. */
function signPlane(k: number) {
  const g = new THREE.PlaneGeometry(1, 1), uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (k + 1) / 8 + uv.getY(i) / 8);
  return g;
}

function billboardArt(g: CanvasRenderingContext2D, img?: HTMLImageElement) {
  const gr = g.createLinearGradient(0, 0, 2048, 1024); gr.addColorStop(0, "#2b2e3a"); gr.addColorStop(1, "#14151c");
  g.fillStyle = gr; g.fillRect(0, 0, 2048, 1024);
  g.fillStyle = "#f2b630"; g.fillRect(0, 0, 2048, 18); g.fillRect(0, 1006, 2048, 18);
  if (img) { g.fillStyle = "#f2b630"; g.fillRect(52, 52, 920, 920); g.drawImage(img, 64, 64, 896, 896); }
  g.textBaseline = "alphabetic"; g.lineJoin = "round";
  const title = (t: string, y: number) => { g.font = "900 168px 'Arial Black', Arial, sans-serif"; g.lineWidth = 22; g.strokeStyle = "#5a2a08"; g.strokeText(t, 1040, y); g.fillStyle = "#ffb52e"; g.fillText(t, 1040, y); };
  title("SUPER", 300); title("WORLD", 470); title("SAGA", 640);
  g.fillStyle = "#ffffff"; g.font = "700 64px Arial, sans-serif"; g.fillText("Run. Jump. Grab every coin.", 1046, 780);
  g.fillStyle = "#ffd98a"; g.font = "800 58px Arial, sans-serif"; g.fillText("OUT NOW ON ANDROID", 1046, 880);
  g.fillStyle = "#9aa3b5"; g.font = "600 38px Arial, sans-serif"; g.fillText("A Neo Digital game · Maitidevi, Kathmandu", 1046, 950);
}

// ---------- the scene ----------
export function buildStudio(scene: THREE.Scene, village: VillageSet | null = villageNow()) {
  const rnd = seeded(23);
  const c = (key: string, geo: THREE.BufferGeometry, color: number, ...a: number[]) => put(key, tint(geo, color), ...(a as [number, number, number]));
  const signTex = canvasTexture(1024, 1024, signAtlas);
  const mats: Record<string, THREE.Material> = {
    // lit windows and shopfronts: a warm glow by day, bright at dusk (setLamps)
    win: new THREE.MeshStandardMaterial({ name: "win", color: 0x0e0c0a, roughness: 0.2, metalness: 0.3, emissive: 0xffffff, emissiveMap: canvasTexture(1024, 512, windowAtlas), emissiveIntensity: 0.12 }),
    pane: new THREE.MeshStandardMaterial({ color: 0xa9c2d2, transparent: true, opacity: 0.14, roughness: 0.05, metalness: 0.1, depthWrite: false }), // window glass
    signs: new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.55, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.12 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xfff1c8, emissive: 0xffd28a, emissiveIntensity: 0 }),
    rooms: new THREE.MeshStandardMaterial({ color: 0x0e0c0a, roughness: 0.6, emissive: 0xffbe78, emissiveIntensity: 0.1 }), // lit rooms behind the houses' barred windows (the same painted interiors)
    flood: new THREE.MeshStandardMaterial({ color: 0xfff1c8, emissive: 0xffe2b0, emissiveIntensity: 0 }), // the billboard's own lamps
    bike: bikeMaterial(),
  };
  (mats.rooms as THREE.MeshStandardMaterial).emissiveMap = (mats.win as THREE.MeshStandardMaterial).emissiveMap;

  // ---------- the office ----------
  // the street wall has real openings, glazed and framed, so you see Maitidevi outside (the colliders stay solid)
  const T = OFFICE.t!, gx = IX1 + T / 2; // the glass sits mid-wall
  const holes = STREET_WINDOWS.map(({ z, w }) => new THREE.Box3(V(IX1 - 0.05, SILL, z - w / 2), V(IX1 + T + 0.05, HEAD, z + w / 2)));
  room(OFFICE, { wall: 0xebe6dc, floor: 0x484746, holes }); // charcoal carpet tiles
  for (const x of [-7.5, -4.5]) c("k-in", BOX, 0xc9c3b6, x, OFFICE.h - 0.17, 0, 0, 0, 0, 0.3, 0.34, OFFICE.d); // the ceiling's concrete beams
  c("k-in", BOX, 0xc9c3b6, OFFICE.x, OFFICE.h - 0.17, 0, 0, 0, 0, OFFICE.w, 0.34, 0.3);
  const glaze = (z: number, w: number, y0: number, y1: number, split: number) => { // a pane in a dark frame, split into leaves
    put("pane", BOX, gx, (y0 + y1) / 2, z, 0, 0, 0, 0.02, y1 - y0, w);
    for (let k = 0; k <= split; k++) c("k-in-metal", BOX, 0x2b2f35, gx, (y0 + y1) / 2, z - w / 2 + (w * k) / split, 0, 0, 0, 0.09, y1 - y0, 0.06);
    for (const y of [y0, y1]) c("k-in-metal", BOX, 0x2b2f35, gx, y, z, 0, 0, 0, 0.09, 0.06, w + 0.06);
  };
  for (const { z, w } of STREET_WINDOWS) {
    glaze(z, w, SILL, HEAD, 2);
    c("k-in", BOX, 0xf4f1ea, IX1 - 0.07, SILL - 0.02, z, 0, 0, 0, 0.18, 0.04, w + 0.12); // the inside sill
  }
  glaze(DOOR_Z - 0.45, 0.9, 0, 2.4, 1); // the glass double door: this leaf stays shut, the other swings out to the street
  const leaf = new THREE.Group(); leaf.position.set(gx, 0, DOOR_Z + 0.9); leaf.name = "door"; scene.add(leaf);
  { const bar = (h: number, w: number, y: number, z: number, d = 0.06) => new THREE.BoxGeometry(d, h, w).translate(0, y, z), pane = new THREE.Mesh(new THREE.BoxGeometry(0.02, 2.36, 0.88).translate(0, 1.2, -0.45), mats.pane);
    leaf.add(pane, new THREE.Mesh(mergeGeometries([bar(2.4, 0.06, 1.2, -0.03), bar(2.4, 0.06, 1.2, -0.87), bar(0.06, 0.9, 0.03, -0.45), bar(0.06, 0.9, 2.37, -0.45), bar(0.12, 0.9, 1, -0.45), bar(0.4, 0.03, 1.05, -0.76, 0.27)])!, new THREE.MeshStandardMaterial({ color: 0x2b2f35, roughness: 0.4, metalness: 0.6 }))); }
  c("k-in-metal", BOX, 0x2b2f35, gx, 1.0, DOOR_Z - 0.45, 0, 0, 0, 0.09, 0.12, 0.9); // kick rail
  for (const dx of [-0.12, 0.12]) for (const dz of [-0.14]) c("k-in-metal", BOX, 0x9ea4ac, gx + dx, 1.05, DOOR_Z + dz, 0, 0, 0, 0.03, 0.4, 0.03); // pull handles, both sides
  c("k-in", BOX, 0x4a4f57, IX1 - 0.7, 0.024, DOOR_Z, 0, 0, 0, 1.2, 0.006, 1.8); // door mat

  // the desks: two rows of three, your desk at the window end of row A
  const WALNUT = 0x74492c, tw = interiorNow() ? TWIN : 0, SCREEN = new THREE.MeshBasicMaterial({ map: canvasTexture(512, 296, unityScreen), color: new THREE.Color(1.15, 1.15, 1.15), toneMapped: false });
  [ROW_A, ROW_B].forEach((row, r) => DESK_X.forEach((x, k) => {
    const i = r * 3 + k, top = 0.762, game = i % 2 === 0; // game: the engine on the left screen (yours is one), code on the right
    desk(x, row); monitor(x, row, 0, !game, true); chair(x, row + 0.75);
    if (game) { const h = heroScreen(SCREEN, x - tw, row); put("game", h.geometry, h.position.x, h.position.y, h.position.z, 0, h.rotation.x); }
    c("k-in", rbox(0.4, 0.58, 0.6, 0.012), WALNUT, x + 0.5, 0.31, row); // drawers
    for (let d = 0; d < 3; d++) { c("k-in", BOX, 0x1c130c, x + 0.5, 0.2 + d * 0.19, row + 0.3, 0, 0, 0, 0.38, 0.008, 0.006); c("k-in-metal", BOX, 0x8e949c, x + 0.5, 0.12 + d * 0.19, row + 0.308, 0, 0, 0, 0.13, 0.012, 0.014); }
    c("k-in", rbox(0.2, 0.44, 0.46, 0.012), 0x17191d, x - 0.55, 0.24, row - 0.02); c("k-glow", BOX, 0x5ac8ff, x - 0.55, 0.41, row + 0.212, 0, 0, 0, 0.03, 0.01, 0.004); // the computer
    c("k-in", BOX, 0x15171b, x + 0.34, top, row + 0.12, 0, 0, 0, 0.24, 0.004, 0.2); // mouse mat
    if (i !== 2) c("k-in", new THREE.CylinderGeometry(0.038, 0.034, 0.09, 14), [0xe8e4da, 0x2f5f7a, 0, 0xa8443a, 0xe8e4da, 0x2b2f35][i], x - 0.62 + (i % 2) * 0.05, top + 0.045, row + 0.16); // mugs
    if (i % 2) { c("k-in", BOX, 0xf1eee4, x - 0.42, top + 0.004, row + 0.24, 0.2, 0, 0, 0.2, 0.008, 0.28); c("k-in", BOX, 0x23262c, x - 0.36, top + 0.014, row + 0.25, 0.5, 0, 0, 0.012, 0.01, 0.14); } // papers and a pen
    if (i % 3 !== 1) { // headphones, put down
      c("k-in", new THREE.TorusGeometry(0.085, 0.011, 8, 18, Math.PI), 0x17181b, x + 0.6, top + 0.02, row - 0.04, 0.4, -Math.PI / 2);
      for (const e of [-1, 1]) c("k-in", new THREE.CylinderGeometry(0.042, 0.042, 0.036, 14), 0x202227, x + 0.6 + e * 0.078, top + 0.02, row - 0.04 - e * 0.033);
    } else furnish("desklamp", x + 0.63, row - 0.2, -0.5, 0.76, 1.35);
  }));
  c("k-in", new THREE.CylinderGeometry(0.04, 0.034, 0.08, 12), 0xf4efe6, HERO_X - 0.48, 0.8, ROW_A + 0.12); // the chiya, on the left
  c("k-in", new THREE.CylinderGeometry(0.065, 0.065, 0.008, 16), 0xf4efe6, HERO_X - 0.48, 0.764, ROW_A + 0.12);
  c("k-in", new THREE.CylinderGeometry(0.03, 0.026, 0.006, 12), 0x8a5a2a, HERO_X - 0.48, 0.838, ROW_A + 0.12); // milk tea
  c("k-in", BOX, 0x3a6ea8, DESK_X[1] + 0.56, 0.77, ROW_A + 0.2, 0.3, 0, 0, 0.21, 0.015, 0.29); // a sketchbook
  c("k-in", BOX, 0xe8e4da, DESK_X[0] - 0.4, 0.8, ROW_B, 0, 0, 0, 0.09, 0.09, 0.09); // a mug of pens

  // the whiteboard with the level sketches
  c("k-in-metal", rbox(3.5, 1.5, 0.04, 0.015), 0xb9bec6, BOARD_X, 1.6, IZ0 + 0.02);
  poster(scene, BOARD_X, 1.6, IZ0 + 0.045, 0, 3.4, 1.4, canvasTexture(1024, 420, whiteboard), 0, true);
  c("k-in-metal", BOX, 0xb9bec6, BOARD_X, 0.86, IZ0 + 0.09, 0, 0, 0, 1.6, 0.03, 0.08); // marker tray
  [0x1f4fa8, 0xc0392b, 0x222222, 0x2f9e44].forEach((col, k) => c("k-in", new THREE.CylinderGeometry(0.01, 0.01, 0.13, 8), col, BOARD_X - 0.3 + k * 0.16, 0.885, IZ0 + 0.09, 0, 0, Math.PI / 2));

  // the test-phone table: a wooden top, phones lying and on stands, a tablet, a charging hub
  {
    const [tx, tz] = TABLE;
    c("k-in", rbox(1.8, 0.05, 0.9, 0.02), WALNUT, tx, 0.76, tz);
    for (const [lx, lz] of [[-0.84, -0.4], [0.84, -0.4], [-0.84, 0.4], [0.84, 0.4]]) c("k-in-metal", BOX, 0x2a2d33, tx + lx, 0.37, tz + lz, 0, 0, 0, 0.04, 0.74, 0.04);
    c("k-in", rbox(0.34, 0.016, 0.24, 0.006), 0x3a3d42, tx - 0.62, 0.793, tz - 0.22, 0.25); c("k-in", rbox(0.34, 0.22, 0.012, 0.005), 0x2a2d33, tx - 0.65, 0.9, tz - 0.36, 0.25, -0.2); // a laptop reading the phones' logs
    put("k-screen", new THREE.PlaneGeometry(0.31, 0.19), tx - 0.648, 0.902, tz - 0.352, 0.25, -0.2);
    const screens = [0xffa64a, 0x5ac8ff, 0x8fe07a, 0xffd25a, 0xff7aa8, 0x7aa8ff];
    for (let k = 0; k < 6; k++) { // lying flat in two rows
      const x = tx - 0.7 + (k % 3) * 0.28 + (k > 2 ? 0.1 : 0), z = tz - 0.12 + (k > 2 ? 0.22 : 0), ry = (rnd() - 0.5) * 0.4;
      c("k-in", rbox(0.075, 0.009, 0.155, 0.004), 0x15171b, x, 0.79, z, ry);
      c("k-glow", BOX, screens[k], x, 0.795, z, ry, 0, 0, 0.066, 0.002, 0.138);
    }
    for (let k = 0; k < 3; k++) { // upright on little stands, screens toward the player's side (+z)
      const x = tx + 0.25 + k * 0.2, z = tz + 0.05;
      c("k-in-metal", BOX, 0x3a3d42, x, 0.8, z + 0.03, 0, 0, 0, 0.06, 0.03, 0.08);
      c("k-in", rbox(0.075, 0.155, 0.009, 0.004), 0x15171b, x, 0.87, z, 0, -0.15);
      c("k-glow", new THREE.PlaneGeometry(0.066, 0.138), screens[(k + 2) % 6], x, 0.871, z + 0.006, 0, -0.15);
    }
    c("k-in", rbox(0.25, 0.012, 0.18, 0.006), 0x15171b, tx + 0.55, 0.792, tz - 0.25, 0.2); // tablet
    c("k-glow", BOX, 0x5ac8ff, tx + 0.55, 0.798, tz - 0.25, 0.2, 0, 0, 0.23, 0.002, 0.16);
    c("k-in", rbox(0.18, 0.04, 0.08, 0.01), 0xe8e4da, tx + 0.05, 0.805, tz - 0.32); // charging hub
  }

  // the server corner: two racks against the west wall, rows of units, blinking LEDs (below), a tangle of cable
  const RACKS = [-6.4, -5.5];
  for (const rz of RACKS) {
    c("k-in", rbox(0.95, 2.0, 0.85, 0.02), 0x1b1d22, IX0 + 0.475, 1.0, rz);
    for (let k = 0; k < 9; k++) c("k-in-metal", BOX, k % 2 ? 0x2a2d33 : 0x363a41, IX0 + 0.955, 0.36 + k * 0.17, rz, 0, 0, 0, 0.03, 0.13, 0.72);
    c("k-in-metal", BOX, 0x8e949c, IX0 + 0.96, 1.0, rz - 0.39, 0, 0, 0, 0.02, 1.96, 0.03);
    c("k-in-metal", BOX, 0x8e949c, IX0 + 0.96, 1.0, rz + 0.39, 0, 0, 0, 0.02, 1.96, 0.03);
  }
  c("k-in", new THREE.TorusGeometry(0.2, 0.025, 6, 16), 0x2a55a8, IX0 + 0.45, 2.04, -5.95, 0, Math.PI / 2); // cable on top
  c("k-in", new THREE.TorusGeometry(0.16, 0.02, 6, 16), 0xd9a937, IX0 + 0.55, 2.05, -5.95, 0.4, Math.PI / 2);
  const ledCols = [0x38ff7a, 0x4aa8ff, 0xffb02e].map((h) => new THREE.Color(h)), off = new THREE.Color(0x0b0d10);
  const leds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.018, 0.03), new THREE.MeshBasicMaterial({ toneMapped: false }), RACKS.length * 27);
  const ledInfo: { col: THREE.Color; speed: number; ph: number; thr: number }[] = [];
  {
    const m = new THREE.Matrix4();
    RACKS.forEach((rz, r) => { for (let k = 0; k < 9; k++) for (let j = 0; j < 3; j++) {
      const i = r * 27 + k * 3 + j;
      leds.setMatrixAt(i, m.makeTranslation(IX0 + 0.975, 0.36 + k * 0.17, rz - 0.3 + j * 0.05));
      ledInfo.push({ col: ledCols[j], speed: 2 + rnd() * 9, ph: rnd() * 6, thr: j === 0 ? -0.6 : rnd() * 0.6 });
      leds.setColorAt(i, ledCols[j]);
    } });
  }
  scene.add(leds);

  // the coffee corner: a counter, the machine, mugs, a small fridge
  if (!counterRun(IX0 + 0.35, IZ1 - 2.4, ["sink", "counter", "counter", "counter"], -Math.PI / 2)) { // the CC0 kitchen units, else its own counter
    c("k-in", rbox(0.7, 0.9, 2.4, 0.02), 0x6b5a48, IX0 + 0.35, 0.45, IZ1 - 1.2);
    c("k-in", rbox(0.74, 0.04, 2.44, 0.01), 0xd9d4ca, IX0 + 0.37, 0.92, IZ1 - 1.2);
  }
  c("k-in", rbox(0.3, 0.38, 0.28, 0.03), 0x22252b, IX0 + 0.3, 1.13, IZ1 - 0.6); // the coffee machine
  c("k-in-metal", BOX, 0xb9bec6, IX0 + 0.42, 1.02, IZ1 - 0.6, 0, 0, 0, 0.1, 0.03, 0.12);
  for (let k = 0; k < 4; k++) c("k-in", new THREE.CylinderGeometry(0.04, 0.035, 0.09, 10), [0xf4efe6, 0xc0392b, 0x2a55a8, 0xf4efe6][k], IX0 + 0.3, 0.985, IZ1 - 0.95 - k * 0.12);
  c("k-in", rbox(0.3, 0.32, 0.26, 0.02), 0xbfc4ca, IX0 + 0.28, 1.1, IZ1 - 1.55); // the kettle stand
  for (const [x, z, s] of PLANTS) plant(x, z, s);
  if (interiorNow()) { for (const x of [-9.3, -8.7, -3.7]) plant(x, IZ0 + 0.24, 0.62, 2.22); for (const [k, x] of [-3.3, -3.02].entries()) c("k-in", rbox(0.24, 0.32, 0.28, 0.01), k ? 0x9b8360 : 0x3b4a5c, x, 2.38, IZ0 + 0.24, k * 0.1); } // on top of the shelves: plants and boxes
  for (const [z, s] of [[0.1, 0.5], [1.4, 0.42], [3.2, 0.46]]) plant(IX1 - 0.09, z, s, SILL); // on the sills
  c("k-in", rbox(0.95, 0.3, 0.22, 0.05), 0xecebe4, -6.5, 2.72, IZ0 + 0.12); c("k-in", BOX, 0x4a4e54, -6.5, 2.6, IZ0 + 0.235, 0, 0, 0, 0.8, 0.03, 0.01); // the air conditioner
  furnish("bookshelf", -9.0, IZ0 + 0.25, Math.PI); furnish("bookshelf", -3.4, IZ0 + 0.25, Math.PI); furnish("floorlamp", IX0 + 0.3, -4.4); // the north wall's shelves and a reading lamp by the racks (the CC0 interior, if in)
  if (interiorNow()) { const br = seeded(11); // books on both shelves (the kit's shelf is a bare frame; its own seed, the layout's rnd() untouched)
    for (const cx of [-9.0, -3.4]) for (const [k, sy] of [0.333, 0.646, 0.96, 1.274, 1.588].entries()) for (let x = cx - 0.5 + (k % 2) * 0.1; x < cx + 0.42; ) {
      const t = 0.03 + br() * 0.03, h = 0.2 + br() * 0.08; c("k-in", BOX, [0x7c2f28, 0x2b4668, 0xb7964c, 0x3c5f49, 0xd6cebf, 0x24262b][Math.floor(br() * 6)], x + t / 2, sy + h / 2, IZ0 + 0.25, 0, 0, 0, t, h, 0.24);
      x += t + (br() < 0.12 ? 0.12 : 0.004);
    }
  }

  // the south wall: a cork board full of papers, two shelves of boxes and binders
  c("k-in", BOX, 0x5e3b25, -5.2, 1.65, IZ1 - 0.02, 0, 0, 0, 2.1, 1.2, 0.03); c("k-in", BOX, 0x9a7048, -5.2, 1.65, IZ1 - 0.035, 0, 0, 0, 2.0, 1.1, 0.02);
  for (let k = 0; k < 11; k++) c("k-in", BOX, [0xf1eee4, 0xe8d27a, 0xf1eee4, 0xb9d3e6, 0xf1eee4, 0xe6b9c4][k % 6], -6.0 + (k % 6) * 0.32, 1.92 - Math.floor(k / 6) * 0.5 + ((k * 7) % 5) * 0.02, IZ1 - 0.05, 0, 0, (((k * 5) % 7) - 3) * 0.02, 0.2, 0.28, 0.006);
  for (const x of [-8.4, -2.6]) if (furnish("shelf", x, IZ1 - 0.15, 0, 1.55)) for (let k = 0; k < 5; k++) c("k-in", rbox(0.1, 0.27, 0.2, 0.006), [0x2b4668, 0xd6cebf, 0x7c2f28, 0x24262b, 0xb7964c][k], x - 0.3 + k * 0.115, 1.55 + 0.29 + 0.14, IZ1 - 0.15);

  // signs and the games wall
  poster(scene, -2.75, 2.76, IZ0 + 0.02, 0, 2.2, 0.55, canvasTexture(512, 128, nameSign("#103a44", "#e9fbff", "Games · Apps · Maitidevi")), 0.3, true);
  poster(scene, IX0 + 0.02, 1.75, (ROW_A + ROW_B) / 2, Math.PI / 2, 2.7, 0.9, canvasTexture(768, 256, postersStrip), 0, true);

  // warm light under the ceiling panels (the floors above shade the room), and the glow of your screen
  // three lamps do both halves of the chapter (every surface pays for each light): two in the office and the daylight at its windows;
  // once you're outside at dusk they become the two street lamps across the road and the billboard's floodlight. [x, y, z, colour, power, reach]
  const DAY = [[OFFICE.x, 2.9, -3.4, 0xffeed8, 15, 13], [OFFICE.x, 2.9, 3.4, 0xffeed8, 15, 13], [IX1 - 0.5, 2.0, 1.8, 0xe4eeff, 7, 8]];
  const DUSK = [[OFFICE.x + 1.6, 2.6, -1.6, 0xffdcaa, 20, 14], [3.55, 6.4, -9, 0xffc27a, 26, 18], [BILLBOARD.x - 3, BILLBOARD.y - 2, BILLBOARD.z, 0xfff0d8, 30, 20]];
  let signK = 1, lampLevel = 0; // the billboard: 0 dark … 1 lit (its scene switches it on)
  const lights = DAY.map(() => new THREE.PointLight(0xffffff, 0, 0, 1.6)); scene.add(...lights);
  const light = (level: number) => lights.forEach((l, i) => { const out = level > 0.5, [x, y, z, col, power, reach] = (out ? DUSK : DAY)[i]; l.position.set(x, y, z); l.color.set(col); l.intensity = power * (out ? level * (i === 2 ? signK : 1) : 1); l.distance = reach; });
  light(0);
  // the sun through the street windows and the door, lying on the carpet: one flat glowing mesh, the frames' shadows in its picture (it needs no shadow map, so phones get it too)
  const pos: number[] = [], uv: number[] = [];
  for (const { z, w } of [...STREET_WINDOWS, { z: DOOR_Z, w: 1.8 }]) {
    const x0 = IX1 - (z === DOOR_Z ? 0.05 : 0.5), x1 = IX1 - 2.15, a = [x0, z - w / 2 - 0.15], b = [x0, z + w / 2 - 0.15], d = [x1, z - w / 2 - 0.85], e = [x1, z + w / 2 - 0.85];
    for (const [[x, pz], u, v] of [[a, 0, 0], [e, 1, 1], [b, 1, 0], [a, 0, 0], [d, 0, 1], [e, 1, 1]] as [number[], number, number][]) { pos.push(x, 0.034, pz); uv.push(u, v); }
  }
  const sunGeo = new THREE.BufferGeometry(); sunGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); sunGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const sunMat = new THREE.MeshBasicMaterial({ color: 0x77674c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, map: canvasTexture(256, 256, (g) => {
    g.fillStyle = "#000"; g.fillRect(0, 0, 256, 256); g.filter = "blur(7px)"; g.fillStyle = "#fff"; g.fillRect(14, 14, 108, 228); g.fillRect(134, 14, 108, 228); g.filter = "none";
  }) });
  const sunlight = new THREE.Mesh(sunGeo, sunMat); sunlight.name = "sunlight"; sunlight.renderOrder = 2; scene.add(sunlight);
  // and the other way round at dusk: the room's warm light lying on the pavement outside
  const px = new Uint8Array(64 * 64 * 4); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) px.fill((1 - x / 63) ** 1.6 * THREE.MathUtils.smoothstep(1 - Math.abs(y / 63 - 0.5) * 2, 0, 0.45) * 95, (y * 64 + x) * 4, (y * 64 + x) * 4 + 4);
  const warm = new THREE.DataTexture(px, 64, 64); warm.magFilter = THREE.LinearFilter; warm.needsUpdate = true;
  const spill = new THREE.Mesh(mergeGeometries([...STREET_WINDOWS, { z: DOOR_Z, w: 1.8 }].map(({ z, w }) => new THREE.PlaneGeometry(2.5, w * 1.25).rotateX(-Math.PI / 2).translate(FRONT_W + 1.25, 0.158, z)))!, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffb768, map: warm }));
  spill.name = "spill"; spill.visible = false; spill.renderOrder = 5; scene.add(spill);

  // ---------- the Neo Digital block (outside) ----------
  {
    const t = OFFICE.t!, bx0 = IX0 - t, bx1 = IX1 + t, bz0 = IZ0 - t, bz1 = IZ1 + t, top = 4 * FH + 0.4, fx = bx1; // fx: the street face
    c("vc", rbox(bx1 - bx0, top - (OFFICE.h + t), bz1 - bz0, 0.06), 0xd6d2ca, (bx0 + bx1) / 2, (top + OFFICE.h + t) / 2, (bz0 + bz1) / 2); // the floors above
    const cladding = new THREE.Box3(V(fx, 0, bz0), V(fx + 0.04, OFFICE.h + t, bz1)), sz = new THREE.Vector3(), cc = new THREE.Vector3();
    const openings = [...STREET_WINDOWS.map(({ z, w }) => new THREE.Box3(V(fx - 0.1, SILL, z - w / 2), V(fx + 0.2, HEAD, z + w / 2))), new THREE.Box3(V(fx - 0.1, 0, DOOR_Z - 0.9), V(fx + 0.2, 2.4, DOOR_Z + 0.9))];
    for (const b of carve([cladding], openings)) { b.getSize(sz); b.getCenter(cc); c("vc", BOX, 0x30343a, cc.x, cc.y, cc.z, 0, 0, 0, sz.x, sz.y, sz.z); } // ground-floor cladding, open at the glass
    c("vc", BOX, 0x30343a, fx + 0.1, 3.25, 0, 0, 0, 0, 0.2, 0.7, bz1 - bz0 + 0.1); // the fascia over the windows
    c("flat", rbox(0.9, 0.12, 2.2, 0.03), 0x8f8a80, fx + 0.45, 0.06, DOOR_Z); // the step
    for (let f = 1; f < 4; f++) { // office floors above: glass bands with mullions
      const y = f * FH + 1.7;
      const lit = rnd() < 0.6, pw = (bz1 - bz0 - 1.2) / 6;
      for (let k = 0; k < 6; k++) { // six panes between the mullions, some desks still lit
        const pz = bz0 + 0.6 + (k + 0.5) * pw;
        if (lit && (k + f) % 3) put("win", winPlane(OFFICE_CELL), fx + 0.055, y, pz, Math.PI / 2, 0, 0, pw, 1.8, 1);
        else put("k-glass", BOX, fx + 0.03, y, pz, 0, 0, 0, 0.04, 1.8, pw);
      }
      for (let z = bz0 + 0.6; z <= bz1 - 0.6 + 1e-6; z += (bz1 - bz0 - 1.2) / 6) c("vc-metal", BOX, 0x50555c, fx + 0.07, y, z, 0, 0, 0, 0.06, 1.8, 0.07);
      c("vc", BOX, 0xbab5ac, fx + 0.08, f * FH + 0.4, 0, 0, 0, 0, 0.16, 0.25, bz1 - bz0 + 0.1);
    }
    c("vc", BOX, 0xbab5ac, fx + 0.06, top + 0.3, 0, 0, 0, 0, 0.25, 0.6, bz1 - bz0 + 0.1); // parapet over the street
    for (const z of [-3, 2.5]) c("vc", new THREE.CylinderGeometry(0.6, 0.6, 1.25, 16), 0x1d1f24, bx0 + 3, top + 0.65, z); // water tanks
  }
  const neoOut = poster(scene, IX1 + OFFICE.t! + 0.21, 3.25, DOOR_Z + 2.3, Math.PI / 2, 2.6, 0.62, canvasTexture(512, 128, nameSign("#0e2f38", "#e9fbff", "Game studio · Maitidevi")), 0.4);

  // ---------- the street ----------
  // ground, the road with its markings and a zebra crossing by the door, kerbs, pavements
  c("flat", new THREE.PlaneGeometry(1400, 1400), 0x8b8170, 6, 0, 0, 0, -Math.PI / 2);
  c("flat", new THREE.PlaneGeometry(KERB_E - KERB_W, 104), 0x45464b, (KERB_W + KERB_E) / 2, 0.012, 0, 0, -Math.PI / 2);
  const mid = (KERB_W + KERB_E) / 2;
  for (let z = -50; z < 50; z += 4) if (Math.abs(z - 1.5) > 3) c("flat", BOX, 0xe2ded2, mid, 0.016, z, 0, 0, 0, 0.12, 0.004, 1.8);
  for (let k = 0; k < 8; k++) c("flat", BOX, 0xeae6da, KERB_W + 0.55 + k * 0.83, 0.017, 1.5, 0, 0, 0, 0.45, 0.004, 3.0);
  for (const x of [KERB_W, KERB_E]) c("flat", rbox(0.22, 0.18, 104, 0.04), 0x9a958b, x, 0.09, 0);
  for (const [x0, x1] of [[FRONT_W, KERB_W], [KERB_E, FRONT_E]]) {
    c("flat", BOX, 0xa9a397, (x0 + x1) / 2, 0.075, 0, 0, 0, 0, x1 - x0, 0.15, 104);
    for (let z = -51; z < 52; z += 1.2) c("flat", BOX, 0x8f897d, (x0 + x1) / 2, 0.151, z, 0, 0, 0, x1 - x0, 0.002, 0.03); // paving joints
  }
  for (let i = 0; i < 9; i++) c("flat", new THREE.CircleGeometry(0.6 + rnd() * 1.4, 10), 0x3c3d42, KERB_W + 1 + rnd() * 5, 0.0135, -40 + rnd() * 80, 0, -Math.PI / 2, 0, 1, 1.6, 1); // patched asphalt

  // the blocks either side: plastered concrete in Kathmandu's pastels, 3–6 storeys, shops on the ground floor with
  // backlit signs, shutters or glass, balconies, black water tanks on the roofs
  const BODY = [0xe6dccb, 0xe3c98f, 0xd7a184, 0xbfcdb8, 0xcfcac2, 0xa8553c, 0xe8e2d4, 0xc9b79c, 0xd9c2c9];
  let sign = 0, roomN = 0;
  // with the village kit in, the walls, windows and roofs of these blocks come from Quaternius's village modules (stone, plaster tinted Kathmandu pastels/brick,
  // dark-wood windows), as in Ch.1/Ch.4; the shops, signs, awnings, balconies, tanks stay code-made on top. The downtown kit reads US brownstone/glass, so it is not used.
  const kitHouses: House[] = [], KITPAINT: Record<number, number> = { 0xe6dccb: 0xf0d9a8, 0xe3c98f: 0xf0c27a, 0xd7a184: 0xe0a07c, 0xbfcdb8: PAINTS.green, 0xcfcac2: PAINTS.blue, 0xa8553c: 0xcf8566, 0xe8e2d4: PAINTS.whitewash, 0xc9b79c: 0xe8c9a0, 0xd9c2c9: PAINTS.pink, 0xd8d2c4: PAINTS.whitewash };
  const block = (side: -1 | 1, z0: number, z1: number, floors: number, body0: number) => {
    const kit = !!village, body = kit ? KITPAINT[body0] ?? 0xf0e6d8 : body0, nm = Math.max(2, Math.round((z1 - z0) / 2)), hk = floors * 3.12, fh = kit ? 3.12 : FH;
    const fx = side < 0 ? FRONT_W : FRONT_E, out = -side, w = z1 - z0, cz = (z0 + z1) / 2, h = floors * FH + 0.4, D = 12, ry = out * Math.PI / 2;
    const at = (d: number) => fx + out * d; // d metres out from the facade
    if (!kit) c("vc", rbox(D, h, w - 0.12, 0.08), body, fx - out * D / 2, h / 2, cz);
    else { // the kit house (6 m deep, whole 2 m modules wide) under a code-made roof slab that tops it out at the old roof line
      kitHouses.push({ x: fx - out * 3, y: 0, z: side > 0 ? cz : z1 <= bz0 ? z1 - nm : z0 + nm, ry, w: nm, d: 3, floors, paint: body, modern: true, shop: true, blind: true, doorAt: -1 }); // (whole modules can be wider than the plot: beside the office they grow away from it) // no kit door: the shopfront is the way in
      c("vc", rbox(6, h - hk + 0.05, w - 0.12, 0.05), body, fx - out * 3, (hk + h) / 2 + 0.02, cz);
    }
    const trim = new THREE.Color(body).multiplyScalar(0.78).getHex();
    if (!kit) c("vc", BOX, 0x8a857c, at(0.04), 0.3, cz, 0, 0, 0, 0.1, 0.6, w - 0.1); // plinth
    // the shop: glass or a rolling shutter, a sign above, sometimes an awning
    const sw = Math.min(w - 1.2, 6.5);
    if (rnd() < 0.55) {
      put("win", winPlane(SHOP_CELL + (sign % 2)), at(0.03), 1.4, cz, ry, 0, 0, sw, 2.2, 1);
      c("vc-metal", BOX, 0x3a3d42, at(0.06), 1.4, cz, 0, 0, 0, 0.05, 2.28, 0.06);
      c("vc-metal", BOX, 0x3a3d42, at(0.06), 2.5, cz, 0, 0, 0, 0.06, 0.06, sw + 0.06);
    } else {
      const sh = (kit ? [0x8a8f96, 0x7b8188, 0x9a9ea4, 0x6e747b] : [0x3a6a9a, 0x3f7a52, 0x8a8f96, 0xa83a2e])[Math.floor(rnd() * 4)]; // (kit blocks: grey steel shutters)
      c("vc", BOX, sh, at(0.04), 1.3, cz, 0, 0, 0, 0.08, 2.5, sw);
      for (let y = 0.25; y < 2.5; y += 0.22) c("vc", BOX, new THREE.Color(sh).multiplyScalar(0.7).getHex(), at(0.085), y, cz, 0, 0, 0, 0.02, 0.025, sw);
    }
    put("signs", signPlane(sign++ % SIGNS.length), at(0.135), 3.05, cz, ry, 0, 0, Math.min(w * 0.85, 6), 0.75, 1);
    c("vc", BOX, trim, at(0.07), 3.05, cz, 0, 0, 0, 0.1, 0.85, Math.min(w * 0.85, 6) + 0.12); // the sign's backing box
    if (rnd() < 0.35) c("vc", BOX, [0xc8402e, 0x2f5f9a, 0x3f7a52][Math.floor(rnd() * 3)], at(0.7), 2.45, cz, 0, 0, -out * 0.3, 1.4, 0.05, sw); // awning, sloping down to the street
    // upper floors
    for (let f = 1; f < floors; f++) {
      if (!kit) c("vc", BOX, trim, at(0.06), f * FH + 0.05, cz, 0, 0, 0, 0.14, 0.18, w - 0.1); // floor band
      const n = Math.max(1, Math.floor((w - 0.8) / 2.3)), balcony = rnd() < 0.3;
      for (let k = 0; k < n; k++) {
        const wz = cz + (k - (n - 1) / 2) * ((w - 0.8) / n), y = f * FH + 1.65;
        const lit = rnd() < 0.5; // (the kit has its own windows; the draws still run)
        if (kit) { if (lit) roomN++; continue; }
        if (lit) put("win", winPlane(roomN++ % 4), at(0.045), y, wz, ry, 0, 0, 1.3, 1.45, 1); // a lit room
        else put("k-glass", BOX, at(0.02), y, wz, 0, 0, 0, 0.04, 1.45, 1.3);
        c("vc", BOX, trim, at(0.06), y - 0.8, wz, 0, 0, 0, 0.14, 0.08, 1.5); // sill
        c("vc", BOX, trim, at(0.06), y + 0.78, wz, 0, 0, 0, 0.12, 0.12, 1.5); // lintel
        c("vc-metal", BOX, 0x3a3d42, at(0.05), y, wz, 0, 0, 0, 0.03, 1.45, 0.04); // mullion
      }
      if (balcony) {
        const bw = Math.min(w - 1, 4.5);
        c("vc", rbox(0.9, 0.12, bw, 0.03), trim, at(0.45), f * fh + 0.1, cz);
        c("vc-metal", BOX, 0x2b2f35, at(0.88), f * fh + 1.0, cz, 0, 0, 0, 0.04, 0.04, bw);
        for (let b = -bw / 2; b <= bw / 2 + 1e-6; b += 0.3) c("vc-metal", BOX, 0x2b2f35, at(0.88), f * fh + 0.6, cz + b, 0, 0, 0, 0.025, 0.8, 0.025);
      }
    }
    // roof: parapet, tanks, now and then a dish or a railing
    c("vc", BOX, trim, at(0.02), h + 0.3, cz, 0, 0, 0, 0.25, 0.6, w - 0.1);
    for (let k = 0; k < 1 + Math.floor(rnd() * 2); k++) {
      const tz = cz + (rnd() - 0.5) * (w - 2.5), td = 3 + rnd() * 6, tx = fx - out * (kit ? Math.min(td, 5.2) : td); // (kit houses are 6 m deep)
      c("vc", new THREE.CylinderGeometry(0.55, 0.55, 1.15, 14), 0x1d1f24, tx, h + 0.9, tz);
      c("vc-metal", BOX, 0x6d7076, tx, h + 0.17, tz, 0, 0, 0, 1.2, 0.35, 1.2);
    }
    if (rnd() < 0.3) c("vc-metal", new THREE.CylinderGeometry(0.5, 0.5, 0.06, 16), 0xd9dde2, fx - out * 2, h + 1.1, cz + (rnd() - 0.5) * 2, 0, out * 0.7, 0);
  };
  const row = (side: -1 | 1, from: number, to: number) => {
    for (let z = from; to - z > 3; ) {
      const w = Math.min(6 + rnd() * 5, to - z);
      block(side, z, z + w, 3 + Math.floor(rnd() * 4), BODY[Math.floor(rnd() * BODY.length)]);
      z += w;
    }
  };
  const bz0 = IZ0 - OFFICE.t!, bz1 = IZ1 + OFFICE.t!;
  row(-1, -50, bz0); row(-1, bz1 + 2.2, 50); // the side alley south of the office keeps its windows honest
  row(1, -50, BILLBOARD.z - 8); row(1, BILLBOARD.z + 8, 50);
  block(1, BILLBOARD.z - 8, BILLBOARD.z + 8, 4, 0xd8d2c4); // the billboard's block, across from the door
  for (const h of kitHouses) for (let f = 1; f < h.floors; f++) for (let k = f % 2; k < h.w; k += 2) if ((k * 5 + f * 3 + h.floors + Math.round(h.x)) % 5 < 3) { // somebody is home: a lit room behind the kit's window (its layout: every other module)
    const out = h.x < 6 ? 1 : -1; put("rooms", winPlane((k + f * 3 + h.w) % 4), h.x + out * (3 + WIN_IN), f * 3.12 + WIN_Y, h.z - out * (-(h.w - 1) + k * 2), h.ry, 0, 0, 1.02, 1.36, 1);
  }
  if (village && kitHouses.length) for (const m of buildVillage(scene, village, kitHouses)) { m.renderOrder = 2; if (m.name === "village-stone") brickFronts(m); }

  // the billboard on its roof: a steel frame, a catwalk with flood lamps, the panel (lit at dusk)
  {
    const roof = 4 * FH + 0.4, { x, y, z, w, h } = BILLBOARD, bx = x + 0.5;
    c("vc", BOX, 0x23262b, x + 0.17, y, z, 0, 0, 0, 0.3, h + 0.4, w + 0.4); // the panel's back box
    for (const dz of [-w / 2 + 1, -w / 6, w / 6, w / 2 - 1]) {
      c("vc-metal", BOX, 0x5a5e64, bx + 0.4, (roof + y + h / 2) / 2, z + dz, 0, 0, 0, 0.18, y + h / 2 - roof, 0.18); // legs
      c("vc-metal", BOX, 0x5a5e64, bx + 1.6, (roof + y) / 2, z + dz, 0, 0, -0.42, 0.12, (y - roof) * 1.1, 0.12); // braces
    }
    for (const dy of [-h / 2 + 0.6, 0, h / 2 - 0.6]) c("vc-metal", BOX, 0x5a5e64, bx + 0.4, y + dy, z, 0, 0, 0, 0.14, 0.14, w);
    c("vc-metal", BOX, 0x3a3d42, x - 0.4, y - h / 2 - 0.3, z, 0, 0, 0, 1.0, 0.06, w); // catwalk
    c("vc-metal", BOX, 0x3a3d42, x - 0.88, y - h / 2 + 0.25, z, 0, 0, 0, 0.04, 0.04, w);
    for (let k = 0; k < 5; k++) {
      const lz = z - w / 2 + 1.4 + k * ((w - 2.8) / 4);
      c("vc-metal", BOX, 0x2b2f35, x - 0.75, y - h / 2 - 0.1, lz, 0, 0, 0.6, 0.06, 0.6, 0.06);
      put("flood", new THREE.SphereGeometry(0.16, 12, 8), x - 0.95, y - h / 2 + 0.12, lz, 0, 0, 0, 1, 0.7, 1.4);
    }
  }
  const art = canvasTexture(2048, 1024, (g) => billboardArt(g));
  const board = poster(scene, BILLBOARD.x - 0.02, BILLBOARD.y, BILLBOARD.z, -Math.PI / 2, BILLBOARD.w, BILLBOARD.h, art, 0.25);
  const img = new Image();
  img.onload = () => { billboardArt((art.image as HTMLCanvasElement).getContext("2d")!, img); art.needsUpdate = true; };
  img.src = BILLBOARD_IMG;
  const dome = duskDome(); dome.position.set(6, 0, 0); dome.renderOrder = 6; scene.add(dome);

  // poles, tangled wires and street lamps; parked bikes; two trees
  {
    const tops: THREE.Vector3[][] = [[], []];
    const poles: [number, number[]][] = [[2.25, [-29, -11, 7, 25, 43]], [9.75, [-38, -20, 12, 30, 48]]];
    poles.forEach(([x, zs], s) => zs.forEach((z) => {
      const toward = s ? -1 : 1; // the lamp arm leans over the road
      if (!furnish("epole", x, z, 0, 0.15)) { // Kenney's electricity pole (its crossarm at 8.4 m, where the wires hang), or the old concrete pole
        c("vc", new THREE.CylinderGeometry(0.11, 0.16, 9, 8), 0x8f8b84, x, 4.5 + 0.15, z);
        c("vc", BOX, 0x8f8b84, x, 8.4, z, 0, 0, 0, 1.6, 0.12, 0.12); // crossarm
      }
      c("vc-metal", BOX, 0x3a3d42, x + toward * 0.7, 6.9, z, 0, 0, toward * -0.12, 1.4, 0.07, 0.07);
      put("lamp", new THREE.SphereGeometry(0.17, 12, 8), x + toward * 1.35, 6.72, z, 0, 0, 0, 1.2, 0.6, 1);
      c("vc", new THREE.CylinderGeometry(0.14, 0.14, 0.5, 10), 0x5a5e64, x - toward * 0.18, 6.2, z); // a transformer can
      tops[s].push(V(x, 8.4, z));
    }));
    const wire = (a: THREE.Vector3, b: THREE.Vector3, sag: number, r = 0.016) => {
      const m = a.clone().lerp(b, 0.5); m.y -= sag;
      c("vc", new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 14, r, 4, false), 0x17181b, 0, 0, 0);
    };
    for (const t of tops) for (let i = 0; i < t.length - 1; i++) for (let k = 0; k < 4; k++) wire(t[i].clone().add(V((k - 1.5) * 0.3, -k * 0.12, 0)), t[i + 1].clone().add(V((k - 1.5) * 0.3, -k * 0.15, 0)), 0.8 + k * 0.4 + rnd() * 0.3, k === 3 ? 0.03 : 0.016);
    for (const [a, b] of [[1, 1], [2, 2], [3, 3]]) for (let k = 0; k < 3; k++) wire(tops[0][a].clone().add(V(0.3, -k * 0.2, 0)), tops[1][b].clone().add(V(-0.3, -k * 0.25, 0)), 1.1 + k * 0.35);
    for (const t of tops) for (const p of t) if (rnd() < 0.7) { // service drops to the buildings
      const fx = p.x < 6 ? FRONT_W : FRONT_E;
      wire(p.clone().add(V(0, -0.3, 0)), V(fx, 5.4 + rnd() * 2, p.z + (rnd() - 0.5) * 6), 0.4);
    }
    [[1.9, -5.2, 0xa83a2e], [1.9, -6.0, 0x1b1b22], [1.95, -6.8, 0x2f5f9a], [10.2, -16, 0x3f7a52], [10.2, 4.4, 0xe9e4da]]
      .forEach(([x, z, col]) => put("bike", motorbikeGeometry(col), x, 0.15, z, (x < 6 ? -Math.PI / 2 : Math.PI / 2) + (rnd() - 0.5) * 0.3));
    for (const [z, s] of [[18, 0.9], [-27, 1]]) broadleaf("vc", 11.3, 0.15, z, s, rnd);
  }

  // the city beyond: Ch.1's layered rooftops pushed out past 120 m and flattened, the valley rim, the far Himalayas
  {
    const FAR: Record<string, number> = { far1: 0x9c8074, far2: 0xab968e, far3: 0xb6abb4, gold: 0xc9a24a };
    const OUT = 95, SY = 0.55;
    farCity((key, geo, x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
      put("far", tint(geo, FAR[key]), 6 + Math.sign(x) * (OUT + Math.abs(x)), y * SY - 1, z * 1.3 + 60, ry, rx, rz, sx, sy * SY, sz),
    seeded(41));
    put("far", heightfield(6, 0, 640, 640, 64, 64, (x, z) => {
      const r = Math.hypot(x - 6, z);
      return r < 150 ? -2 : THREE.MathUtils.smoothstep(r, 150, 270) * (38 + 48 * wave(x, z, 3)) + 6 * wave(z * 3, x * 3, 7) - 2;
    }, (_y, steep, x, z) => new THREE.Color(0x4f7a3e).lerp(new THREE.Color(0x7b8f5a), wave(x * 2, z * 2, 1)).lerp(new THREE.Color(0x6c6a5e), steep > 0.45 ? 0.6 : 0).getHex()), 0, 0, 0);
    put("far", mountainRange(100, -640, 2400, 260, 380, 6), 0, 0, 0);
  }

  const merged = mergeBuckets(scene, { ...kitMats(), game: SCREEN, ...mats });
  for (const k of ["game", "rooms", "flood"]) if (merged[k]) merged[k].castShadow = false; // (screens, lit rooms, lamps)
  for (const [k, order] of [["vc", 2], ["vc-metal", 2], ["flat", 3], ["far", 4]] as const) if (merged[k]) merged[k].renderOrder = order; // the room first, then the street behind its walls, the land last

  return {
    update(t: number) { // the LEDs blink, each at its own pace
      ledInfo.forEach((l, i) => leds.setColorAt(i, Math.sin(t * l.speed + l.ph) > l.thr ? l.col : off));
      leds.instanceColor!.needsUpdate = true;
    },
    /** The street door: 0 shut … 1 open. */
    door(k: number) { leaf.rotation.y = -1.4 * k; },
    /** The billboard's switch: 0 dark … 1 lit. */
    sign(k: number) { signK = k; this.setLamps(lampLevel); },
    /** Lends the street lamp's light to a shot (a face lit by the sign), or gives it back. */
    key(p: [number, number, number] | null, k = 1, hex = 0xffd9a0) { light(lampLevel); if (p) { lights[1].position.set(...p); lights[1].color.set(hex); lights[1].intensity = k; lights[1].distance = 9; } },
    setLamps(level: number) {
      (mats.rooms as THREE.MeshStandardMaterial).emissiveIntensity = 0.1 + level * 1.5;
      lampLevel = level; spill.visible = level > 0.5;
      (mats.win as THREE.MeshStandardMaterial).emissiveIntensity = 0.12 + level * 0.73; // painted interiors, at most 0.85: lit rooms, not white
      light(level); sunlight.visible = level < 0.5;
      dome.visible = level > 0.5;
      (mats.signs as THREE.MeshStandardMaterial).emissiveIntensity = 0.12 + level * 0.8;
      (mats.lamp as THREE.MeshStandardMaterial).emissiveIntensity = level * 4;
      (board.material as THREE.MeshStandardMaterial).emissiveIntensity = (0.25 + level * 0.9) * (0.03 + 0.97 * signK);
      (mats.flood as THREE.MeshStandardMaterial).emissiveIntensity = level * 5 * signK;
      (neoOut.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.4 + level * 0.8;
    },
  };
}
