import * as THREE from "three";
import { natureNow, placeNature } from "../engine/kit-nature";
import { kitPotsOn, kitPotsTake } from "../engine/kit";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { put, rbox, mergeBuckets, tint, seeded } from "../engine/build";
import { furnish } from "../engine/kit-interior";
import { workplaces } from "./ch3-scene";
import { kanban } from "./ch4-scene";
import { motes, tickMotes } from "../engine/markers";
import { room, desk, chair, plant, poster, canvasTexture, kitMats, fitFont, type RoomSpec } from "../engine/kit";

// DarkMatter Production, Baneshwor: a modern studio around a floor-to-ceiling LED wall (north). Desks in two blocks
// either side of a central aisle that runs from the door (south) to the wall. The whole room starts drained of
// colour: every material shares one saturation uniform (patched in at the end of its shader), which the launch
// turns back up to 1. The three shapes, and the people, keep their colours.
export const Y = 0.025;
export const OFFICE: RoomSpec = { x: 0, z: 0, w: 14, d: 11, h: 4.2, t: 0.3, door: { side: "s", width: 1.6, height: 2.3 } }; // inner x -7..7, z -5.5..5.5
const IX0 = OFFICE.x - OFFICE.w / 2, IX1 = OFFICE.x + OFFICE.w / 2, IZ0 = OFFICE.z - OFFICE.d / 2, IZ1 = OFFICE.z + OFFICE.d / 2;
export const SCREEN = { x: 0, z: IZ0 + 0.07, w: 5.6, h: 2.9, y: 1.5 }; // the LED wall's face, floor to near the ceiling
export const DESK_X = [-5.4, -3.6, 3.6, 5.4];
export const ROW_A = 0.4, ROW_B = 3.4; // desk centres (z), every desk facing -z (toward the wall), chairs 0.75 behind
export const YETI_START: [number, number, number] = [2.1, Y, IZ0 - 0.5]; // behind the screen's face, inside the wall, beside the bench: where the painted snow comes down to the glass
export const YETI_END: [number, number, number] = [2.1, Y, IZ0 + 1.55];
export const SAT0 = 0.12; // how much colour the office has before the launch
export const SHAPES: { kind: "circle" | "triangle" | "square"; color: number; pos: [number, number, number]; spot: string }[] = [
  { kind: "circle", color: 0xffb020, pos: [DESK_X[0], 0.16, ROW_A - 0.1], spot: "under a desk" },
  { kind: "triangle", color: 0x2ab0ff, pos: [IX0 + 0.25, 1.35, -3.4], spot: "on a shelf" },
  { kind: "square", color: 0xff4aa0, pos: [IX1 - 1.75, 0.16, IZ0 + 1.3], spot: "by the plants" },
];

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const solid = (ax: number, az: number, bx: number, bz: number, h: number) => new THREE.Box3(V(ax, 0, az), V(bx, h, bz));
/** The closed door in the south wall. */
export const DOOR_BOX = solid(-0.8, IZ1, 0.8, IZ1 + (OFFICE.t ?? 0.3), 2.3);
/** The low media bench under the LED wall. */
export const BENCH_BOX = solid(-1.5, IZ0 + 0.35, 1.5, IZ0 + 0.85, 0.4);
/** Solid furniture: each desk row (out to its side wall; row B to the south wall), the shelf, the plant corner. */
export const OFFICE_FURNITURE = [
  solid(IX0, ROW_A - 0.375, -2.85, ROW_A + 1.01, 1.3), solid(IX0, ROW_B - 0.375, -2.85, IZ1, 1.3),
  solid(2.85, ROW_A - 0.375, IX1, ROW_A + 1.01, 1.3), solid(2.85, ROW_B - 0.375, IX1, IZ1, 1.3),
  solid(IX0, -4.4, IX0 + 0.45, -2.4, 1.9), // the shelf
  solid(IX1 - 1.5, IZ0, IX1, IZ0 + 1.7, 1.2), // the plant corner
  solid(IX1 - 1.1, -3.4, IX1, -1.2, 0.9), // the lounge couch
  BENCH_BOX,
];

const BOX = new THREE.BoxGeometry(1, 1, 1);

// ---------- canvases ----------
function screenArt(g: CanvasRenderingContext2D, img?: HTMLImageElement) { // KidSage Colorbook on the LED wall: the snowy village and the book
  const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, "#5ab4ff"); gr.addColorStop(0.6, "#bfe6ff"); gr.addColorStop(1, "#ffffff");
  g.fillStyle = gr; g.fillRect(0, 0, 2048, 1024);
  g.fillStyle = "#7a8ac8"; g.beginPath(); g.moveTo(0, 700); for (const [x, y] of [[300, 320], [520, 560], [800, 240], [1100, 600], [1400, 300], [1700, 560], [2048, 380]]) g.lineTo(x, y); g.lineTo(2048, 1024); g.lineTo(0, 1024); g.fill();
  g.fillStyle = "#ffffff"; for (const [x, y] of [[300, 320], [800, 240], [1400, 300]]) { g.beginPath(); g.moveTo(x - 90, y + 110); g.lineTo(x, y); g.lineTo(x + 90, y + 110); g.lineTo(x + 30, y + 90); g.lineTo(x - 20, y + 120); g.fill(); }
  g.fillStyle = "#e8f4ff"; g.fillRect(0, 820, 2048, 204);
  ["#e84a3c", "#f2c230", "#3cbf6a", "#3c7be8", "#e86ab0", "#f08a3c"].forEach((c, k) => { // the village
    const x = 1040 + k * 160, w = 120, y = 830 - (k % 2) * 20;
    g.fillStyle = c; g.fillRect(x, y - 110, w, 110);
    g.fillStyle = "#8a3a2a"; g.beginPath(); g.moveTo(x - 14, y - 110); g.lineTo(x + w / 2, y - 170); g.lineTo(x + w + 14, y - 110); g.fill();
    g.fillStyle = "#fff6c8"; g.fillRect(x + 40, y - 70, 36, 36);
  });
  if (img) { g.fillStyle = "#ffffff"; g.fillRect(90, 140, 760, 760); g.drawImage(img, 110, 160, 720, 720); }
  g.fillStyle = "#ffffff"; g.font = "900 120px 'Arial Black', Arial, sans-serif"; g.textAlign = "center"; g.lineWidth = 18; g.strokeStyle = "#2a3a8a";
  g.strokeText("KidSage Colorbook", 1410, 150, 1130); g.fillText("KidSage Colorbook", 1410, 150, 1130);
}
function walker(g: CanvasRenderingContext2D) { // the one who lives in there, as the painting shows him: a big white shape in the snow
  const rnd = seeded(23), blob = (x: number, y: number, w: number, h: number, n: number, len: number) => { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()), px = x + Math.cos(a) * r * w, py = y + Math.sin(a) * r * h, k = 0.4 + 0.3 * (0.5 - (px - x) / w / 2) * (1.15 - 0.3 * (py / 320)); g.strokeStyle = `rgb(${Math.round(225 * k)},${Math.round(238 * Math.min(1, k + 0.05))},${Math.round(255 * Math.min(1, k + 0.1))})`; g.lineWidth = 2 + rnd() * 2; g.beginPath(); g.moveTo(px, py); g.lineTo(px + (rnd() - 0.5) * 6, py + len * (0.7 + rnd() * 0.6)); g.stroke(); } };
  g.clearRect(0, 0, 256, 320); g.lineCap = "round";
  blob(100, 250, 24, 52, 260, 16); blob(156, 250, 24, 52, 260, 16); blob(100, 304, 28, 6, 60, 8); blob(158, 304, 28, 6, 60, 8); // legs, feet
  blob(58, 165, 18, 62, 260, 18); blob(198, 165, 18, 62, 260, 18); blob(128, 160, 58, 70, 900, 18); blob(128, 60, 40, 44, 420, 14); // arms, body, head
  g.fillStyle = "#33455a"; g.beginPath(); g.ellipse(128, 66, 25, 27, 0, 0, 7); g.fill();
}
function sign(g: CanvasRenderingContext2D) {
  g.fillStyle = "#101018"; g.fillRect(0, 0, 768, 192);
  g.fillStyle = "#7a5cff"; g.beginPath(); g.arc(96, 96, 54, 0, Math.PI * 2); g.fill(); g.fillStyle = "#101018"; g.beginPath(); g.arc(118, 84, 40, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#f4f1ff"; g.textBaseline = "middle"; fitFont(g, "DARKMATTER", 768 - 176 - 24, 66, "900"); g.fillText("DARKMATTER", 176, 76);
  g.font = "600 38px Arial, sans-serif"; g.fillStyle = "#b9a8ff"; g.fillText("PRODUCTION · Baneshwor", 180, 140);
}
function colorbookPages(g: CanvasRenderingContext2D) { // three framed colouring pages, half coloured in
  const page = (x: number, draw: () => void) => { g.fillStyle = "#2a2a30"; g.fillRect(x, 0, 256, 256); g.fillStyle = "#fffdf6"; g.fillRect(x + 12, 12, 232, 232); draw(); };
  g.lineWidth = 4; g.strokeStyle = "#222";
  page(0, () => { g.fillStyle = "#ffcf3a"; g.beginPath(); g.arc(128, 110, 50, 0, Math.PI * 2); g.fill(); g.stroke(); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.beginPath(); g.moveTo(128 + Math.cos(a) * 62, 110 + Math.sin(a) * 62); g.lineTo(128 + Math.cos(a) * 86, 110 + Math.sin(a) * 86); g.stroke(); } });
  page(256, () => { g.fillStyle = "#6ab0ff"; g.beginPath(); g.moveTo(256 + 30, 210); g.lineTo(256 + 110, 60); g.lineTo(256 + 170, 150); g.lineTo(256 + 200, 110); g.lineTo(256 + 230, 210); g.closePath(); g.fill(); g.stroke(); });
  page(512, () => { g.fillStyle = "#ff7aa8"; g.fillRect(512 + 60, 110, 136, 100); g.strokeRect(512 + 60, 110, 136, 100); g.beginPath(); g.moveTo(512 + 50, 112); g.lineTo(512 + 128, 50); g.lineTo(512 + 206, 112); g.stroke(); g.strokeRect(512 + 110, 150, 36, 60); });
}

function nightPosters(g: CanvasRenderingContext2D) { // two concept paintings: a lone figure under the moon, a village in the snow
  for (const [k, sky] of [["#0b1330", "#24427a", "#7fb2d8"], ["#1a0f33", "#5a2f78", "#e08a8a"]].entries()) {
    const x0 = k * 384; g.save(); g.beginPath(); g.rect(x0, 0, 372, 512); g.clip();
    const gr = g.createLinearGradient(0, 0, 0, 512); sky.forEach((s, i) => gr.addColorStop(i / 2, s)); g.fillStyle = gr; g.fillRect(x0, 0, 372, 512);
    g.fillStyle = "rgba(255,246,220,.95)"; g.beginPath(); g.arc(x0 + (k ? 100 : 250), 130, k ? 34 : 62, 0, Math.PI * 2); g.fill();
    for (let r = 0; r < 4; r++) { g.fillStyle = ["#4a6f9c", "#2f4d78", "#1b2f52", "#0b1426"][r]; g.beginPath(); g.moveTo(x0, 512); for (let i = 0; i <= 24; i++) g.lineTo(x0 + i * 16, 250 + r * 58 - Math.abs(Math.sin(i * (0.42 + r * 0.13) + k * 2 + r)) * (86 - r * 17)); g.lineTo(x0 + 384, 512); g.fill(); }
    if (k) { for (let h = 0; h < 5; h++) { const hx = x0 + 60 + h * 56, hy = 418 + (h % 2) * 14; g.fillStyle = "#0a0f1c"; g.fillRect(hx, hy, 34, 26); g.beginPath(); g.moveTo(hx - 6, hy); g.lineTo(hx + 17, hy - 20); g.lineTo(hx + 40, hy); g.fill(); g.fillStyle = "#ffcf7a"; g.fillRect(hx + 12, hy + 8, 9, 9); } }
    else { g.fillStyle = "#05080f"; g.beginPath(); g.arc(x0 + 176, 372, 9, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(x0 + 158, 436); g.lineTo(x0 + 176, 376); g.lineTo(x0 + 196, 436); g.fill(); g.fillRect(x0 + 198, 352, 3, 86); } // a walker with a staff
    g.restore();
  }
}

/** Points every Standard/Basic material in `root` (not marked userData.keepColour) at one saturation uniform. */
function desaturate(root: THREE.Object3D, uSat: { value: number }, uWave: { value: THREE.Vector3 }) {
  const patch = (m: THREE.Material) => {
    if (m.userData.keepColour || !((m as THREE.MeshStandardMaterial).isMeshStandardMaterial || (m as THREE.MeshBasicMaterial).isMeshBasicMaterial)) return;
    const prev = m.onBeforeCompile.bind(m); // (a material's own patch first: the nature kit's leaf tint)
    m.onBeforeCompile = (sh, r) => {
      prev(sh, r);
      sh.uniforms.uSat = uSat; sh.uniforms.uWave = uWave;
      sh.vertexShader = "varying vec3 vSatW;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n  { vec4 w6 = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n w6 = instanceMatrix * w6;\n#endif\n vSatW = (modelMatrix * w6).xyz; }");
      sh.fragmentShader = "uniform float uSat; uniform vec3 uWave; varying vec3 vSatW;\n" + sh.fragmentShader.replace("#include <opaque_fragment>",
        `#include <opaque_fragment>
  float s6 = uSat, e6 = 0.; // the colour comes back as a wave: round uWave.xy, as far as uWave.z
  if (uWave.z > 0.) { float d6 = length(vSatW.xz - uWave.xy) + .2 * sin(vSatW.y * 2.3 + vSatW.x * 1.7) + .14 * sin(vSatW.z * 3.1 + vSatW.y * 4.), k6 = 1. - smoothstep(uWave.z - 1., uWave.z, d6); s6 = mix(uSat, 1., k6); e6 = k6 * (1. - k6) * 4.; }
  gl_FragColor.rgb = mix(vec3(.84, 1., 1.2) * dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722)), gl_FragColor.rgb, s6) * (1. + e6 * .7); // (drained to a cold night grey)`);
    };
    const prevKey = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => "desat-" + prevKey();
    m.needsUpdate = true;
  };
  root.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) ([] as THREE.Material[]).concat(m).forEach(patch); });
}

// ---------- the scene ----------
export function buildStudio(scene: THREE.Scene) {
  if (natureNow()) kitPotsOn(); // the pots' plants: the nature kit's bush (placed below), if in
  const c = (key: string, geo: THREE.BufferGeometry, color: number, ...a: number[]) => put(key, tint(geo, color), ...(a as [number, number, number]));
  const studio = new THREE.Group(); scene.add(studio); // everything that greys out lives here

  // a night studio in raw concrete; the east wall opens through a grid of glass onto the server and meeting room
  const T = OFFICE.t!, G0 = 0.9, G1 = 5.1, GH = 2.95, hole = [new THREE.Box3(V(IX1 - 0.05, 0.02, G0), V(IX1 + T + 0.1, GH, G1))];
  room(OFFICE, { wall: 0x868686, floor: 0x6b6b6b, holes: hole, panels: false });
  room({ x: IX1 + T + 1.81, z: 2.95, w: 3.6, d: 4.9, h: 3.4, t: T, door: { side: "e", width: 1, height: 2.2 } }, { wall: 0x868686, floor: 0x6b6b6b, holes: hole, panels: false });
  {
    const rx = IX1 + T, gx = IX1 + T / 2, STEEL = 0x1b1e23;
    c("k-in", BOX, 0x23272d, rx + 3.75, 1.1, 2.95, 0, 0, 0, 0.1, 2.2, 1.04); // its far door, shut
    put("pane", BOX, gx, GH / 2, (G0 + G1) / 2, 0, 0, 0, 0.02, GH, G1 - G0);
    for (let k = 0; k <= 5; k++) c("k-in-metal", BOX, STEEL, gx, GH / 2, G0 + ((G1 - G0) * k) / 5, 0, 0, 0, 0.09, GH, 0.06);
    for (const y of [0.05, 1.05, 2.3, GH - 0.03]) c("k-in-metal", BOX, STEEL, gx, y, (G0 + G1) / 2, 0, 0, 0, 0.09, 0.06, G1 - G0);
    for (let k = 0; k < 3; k++) { // three server racks along its north wall
      const x = rx + 0.75 + k * 0.72, z = 0.98; c("k-in", rbox(0.66, 2.1, 0.8, 0.01), 0x14161a, x, 1.07, z);
      for (let u = 0; u < 13; u++) { const y = 0.24 + u * 0.145; c("k-in-metal", BOX, u % 4 === 2 ? 0x2c3138 : 0x1d2126, x, y, z + 0.405, 0, 0, 0, 0.58, 0.12, 0.02); if (u % 4 !== 2) for (let l = 0; l < 3; l++) c("k-glow", BOX, [0x3ae0a0, 0x4ab8ff, 0xffb040][(u * 5 + l * 3 + k) % 3], x + 0.12 + l * 0.05, y, z + 0.418, 0, 0, 0, 0.018, 0.012, 0.004); }
    }
    c("k-in", rbox(1.1, 0.05, 2.2, 0.02), 0x5a4030, rx + 2.0, 0.74, 3.6); for (const z of [2.8, 4.4]) c("k-in-metal", BOX, STEEL, rx + 2.0, 0.36, z, 0, 0, 0, 0.7, 0.72, 0.06); // the meeting table
    for (const z of [3.1, 4.1]) { chair(rx + 2.85, z, Math.PI / 2); chair(rx + 1.15, z, -Math.PI / 2); }
    c("k-in", rbox(0.04, 0.95, 1.6, 0.01), 0x0c0d10, rx + 3.55, 1.65, 4.3); // its wall screen, off
  }
  // high windows with the last blue of the dusk behind them (painted light: nothing to see out there but sky)
  for (const z of [-3.4, 0, 3.4]) {
    c("k-glow", BOX, 0x4e6c92, IX0 + 0.012, 3.55, z, 0, 0, 0, 0.02, 0.8, 2.6);
    for (let k = 0; k <= 4; k++) c("k-in-metal", BOX, 0x1b1e23, IX0 + 0.03, 3.55, z - 1.3 + k * 0.65, 0, 0, 0, 0.05, 0.86, 0.045);
    for (const y of [3.13, 3.55, 3.97]) c("k-in-metal", BOX, 0x1b1e23, IX0 + 0.03, y, z, 0, 0, 0, 0.05, 0.045, 2.66);
  }
  // overhead: beams, a square duct, fluorescent tubes on wires (code-made: the kits have none)
  for (const x of [-3.5, 0, 3.5]) c("k-in", BOX, 0x76736d, x, OFFICE.h - 0.19, 0, 0, 0, 0, 0.36, 0.4, OFFICE.d);
  // what the launch gives back: light strips under the beams, on the walls and round the screen, and rugs down the aisle (cold white and grey till then)
  [[-3.5, 0xff7a2a], [0, 0xffc02a], [3.5, 0x8a4aff]].forEach(([x, col]) => c("k-glow", BOX, col, x, OFFICE.h - 0.4, 0, 0, 0, 0, 0.06, 0.02, OFFICE.d - 0.3));
  c("k-glow", BOX, 0x1fd0c0, IX0 + 0.02, 2.75, 0, 0, 0, 0, 0.03, 0.05, OFFICE.d - 0.3); c("k-glow", BOX, 0xff4aa0, IX1 - 0.02, 3.1, 0, 0, 0, 0, 0.03, 0.05, OFFICE.d - 0.3);
  for (const s of [-1, 1]) c("k-glow", BOX, s < 0 ? 0x1fd0c0 : 0xff4aa0, SCREEN.x + s * (SCREEN.w / 2 + 0.2), SCREEN.y, IZ0 + 0.02, 0, 0, 0, 0.04, SCREEN.h + 0.2, 0.03);
  [0xc8502f, 0x238f84, 0xc99a2a, 0x6348c8].forEach((col, k) => c("k-floor", BOX, col, 0, 0.023 + k * 0.0005, 3.8 - k * 1.9, 0, 0, 0, 2.2, 0.002, 1.7));
  c("k-in-metal", BOX, 0x4d545b, 5.2, 3.62, 0, 0, 0, 0, 0.55, 0.32, OFFICE.d); for (let z = -5; z < 5.5; z += 1.6) c("k-in-metal", BOX, 0x3b4147, 5.2, 3.62, z, 0, 0, 0, 0.6, 0.37, 0.05);
  for (const x of [-4.5, 4.5]) for (const z of [-2.6, 0.3, 3.3]) {
    c("k-in-metal", BOX, 0x5c636b, x, 3.12, z, 0, 0, 0, 1.7, 0.05, 0.24);
    for (const s of [-1, 1]) { c("k-glow", new THREE.CylinderGeometry(0.018, 0.018, 1.6, 8), 0xf2f8ff, x, 3.075, z + s * 0.06, 0, 0, Math.PI / 2); c("k-in-metal", BOX, 0x1b1e23, x + s * 0.7, 3.62, z, 0, 0, 0, 0.012, 1.0, 0.012); }
  }
  // the LED wall: a dark bezel and the screen itself (its own mesh: it glows, and pulses at the yeti and the launch)
  c("k-in-metal", BOX, 0x15161a, SCREEN.x, SCREEN.y, IZ0 + 0.02, 0, 0, 0, SCREEN.w + 0.3, SCREEN.h + 0.2, 0.04);
  const art = canvasTexture(2048, 1024, (g) => screenArt(g));
  const img = new Image();
  img.onload = () => { screenArt((art.image as HTMLCanvasElement).getContext("2d")!, img); art.needsUpdate = true; };
  img.src = "img/kidsage-colorbook.jpg";
  const screenMat = new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.3, emissive: 0xffffff, emissiveMap: art, emissiveIntensity: 0.85 });
  const uFig = { value: new THREE.Vector4(0.5, 0.2, 0.1, 0) }, uRip = { value: new THREE.Vector4(0.5, 0.5, 0, 0) }, figure = canvasTexture(256, 320, walker);
  screenMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uFig, uRip, tFig: { value: figure } });
    sh.fragmentShader = "uniform sampler2D tFig; uniform vec4 uFig, uRip;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", `
  vec2 a6 = vec2(${SCREEN.w.toFixed(2)}, ${SCREEN.h.toFixed(2)}), r6 = (vEmissiveMapUv - uRip.xy) * a6; float l6 = length(r6) + 1e-4, g6 = sin(l6 * 15. - uRip.z * 10.) * exp(-l6 * 1.6) * uRip.w;
  vec2 u6 = vEmissiveMapUv + r6 / l6 * g6 * .022, f6 = (u6 - uFig.xy) * a6 / uFig.z; // f6: feet at 0, the top of the head at 1
  vec4 art6 = texture2D(emissiveMap, u6), who6 = texture2D(tFig, vec2(f6.x / .8 + .5, f6.y), 1.5 + uFig.z); // (softer the nearer he is: breath on the glass)
  who6.rgb /= max(who6.a, .05);
  who6.a *= step(abs(f6.x), .39) * step(0., f6.y) * step(f6.y, .99) * uFig.w;
  totalEmissiveRadiance *= mix(art6.rgb, who6.rgb, who6.a) * (1. + g6 * 1.6);`);
  };
  screenMat.customProgramCacheKey = () => "led-wall";
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), screenMat); screen.name = "led-wall"; // in front of its bezel
  screen.position.set(SCREEN.x, SCREEN.y, SCREEN.z); studio.add(screen);
  const screenLight = new THREE.PointLight(0xcfe4ff, 4, 9, 1.6); screenLight.position.set(0, 1.6, IZ0 + 1.2); scene.add(screenLight);
  c("k-in", rbox(3.0, 0.4, 0.5, 0.04), 0x2a2a30, 0, 0.2, IZ0 + 0.6); // the low media bench under it (the yeti steps out beside it)

  // the desks: two blocks either side of the aisle, two screens each, drawers, a tower with lit fans, lamps, headphones, papers
  const work = workplaces("img/kidsage-colorbook.jpg");
  DESK_X.forEach((x, i) => [ROW_A, ROW_B].forEach((row, r) => {
    const n = i * 2 + r, top = 0.762; desk(x, row); work.at(x, row, 0, (i + r) % 2 === 0); chair(x, row + 0.75);
    c("k-in", rbox(0.22, 0.48, 0.48, 0.012), 0x131519, x + 0.56, 0.27, row + 0.02);
    for (let f = 0; f < 3; f++) c("k-glow", new THREE.TorusGeometry(0.052, 0.008, 6, 20), 0x3fb4ff, x + 0.56, 0.13 + f * 0.14, row + 0.266);
    if (n % 3) { c("k-in", BOX, 0xe9e6dc, x - 0.5, top + 0.004, row + 0.22, 0.2 - n * 0.07, 0, 0, 0.2, 0.008, 0.28); c("k-in", new THREE.CylinderGeometry(0.038, 0.034, 0.09, 14), [0xe8e4da, 0x7a5cff, 0xe8603a, 0x2f5f7a][n % 4], x + 0.62, top + 0.045, row + 0.2); }
    if (n % 2) furnish("desklamp", x - 0.64, row - 0.2, 0.5, 0.76, 1.35);
    else { c("k-in", new THREE.TorusGeometry(0.085, 0.011, 8, 18, Math.PI), 0x17181b, x - 0.62, top + 0.02, row, 0.4, -Math.PI / 2); for (const e of [-1, 1]) c("k-in", new THREE.CylinderGeometry(0.042, 0.042, 0.036, 14), 0x202227, x - 0.62 + e * 0.078, top + 0.02, row - e * 0.033); }
  }));
  c("k-in", rbox(0.2, 0.28, 0.2, 0.03), 0xf2c230, DESK_X[1] + 0.5, 0.9, ROW_A + 0.05); // desk toys: a yellow cube, a mug
  c("k-in", new THREE.CylinderGeometry(0.04, 0.035, 0.09, 10), 0xe8603a, DESK_X[2] - 0.45, 0.8, ROW_A + 0.1);

  furnish("couch", IX1 - 0.55, -2.3, Math.PI / 2); furnish("floorlamp", IX1 - 0.3, -3.6); furnish("plant2", IX1 - 0.35, -0.9); furnish("rug", IX1 - 1.6, -2.3, Math.PI / 2); // the lounge corner by the east wall (the CC0 interior, if in)
  // the shelf on the west wall (books, a figure, the triangle), the plant corner (the square)
  {
    const sx = IX0 + 0.22;
    c("k-in", BOX, 0x3d281a, IX0 + 0.025, 0.95, -3.4, 0, 0, 0, 0.03, 1.9, 2.0); c("k-in", BOX, 0x5e3b25, sx, 1.89, -3.4, 0, 0, 0, 0.42, 0.04, 2.0); c("k-in", BOX, 0x5e3b25, sx, 0.1, -3.4, 0, 0, 0, 0.42, 0.2, 2.0);
    for (const z of [-4.38, -2.42]) c("k-in", BOX, 0x5e3b25, sx, 0.95, z, 0, 0, 0, 0.42, 1.9, 0.04);
    for (const y of [0.45, 0.85, 1.25, 1.65]) c("k-in", BOX, 0x5e3b25, sx + 0.02, y - 0.03, -3.4, 0, 0, 0, 0.4, 0.04, 1.92);
    const books = [0xb0443a, 0x35639a, 0xc99f3c, 0x3f8a5a, 0x6a55b8, 0xb85a88];
    let b = 0;
    for (const y of [0.45, 0.85, 1.65]) for (let z = -4.3; z < -2.6; z += 0.09) if ((b++ * 7) % 11 < 8) c("k-in", BOX, books[b % books.length], sx + 0.02, y + 0.13, z, 0, 0, 0, 0.26, 0.26 + (b % 3) * 0.03, 0.07);
  }
  for (const [x, z, s] of [[IX1 - 0.45, IZ0 + 0.45, 1.5], [IX1 - 1.15, IZ0 + 0.5, 1.1], [IX1 - 0.5, IZ0 + 1.2, 0.9], [IX0 + 0.45, IZ1 - 0.45, 1.2]] as const) plant(x, z, s);

  // the sign, and colouring pages on the west wall
  poster(studio, IX1 - 0.02, 2.3, -1.2, -Math.PI / 2, 3.0, 0.75, canvasTexture(768, 192, sign), 0.4, true);
  poster(studio, IX0 + 0.02, 1.7, -1.2, Math.PI / 2, 2.4, 0.8, canvasTexture(768, 256, colorbookPages), 0.05, true);

  // the north wall: the plan on a whiteboard, two concept paintings
  c("k-in-metal", BOX, 0xb9bec6, -4.95, 1.75, IZ0 + 0.02, 0, 0, 0, 2.7, 1.3, 0.04); poster(studio, -4.95, 1.75, IZ0 + 0.045, 0, 2.6, 1.2, canvasTexture(1024, 432, kanban), 0, true);
  poster(studio, 4.7, 2.35, IZ0 + 0.03, 0, 2.4, 1.6, canvasTexture(768, 512, nightPosters), 0.12, true);

  // two cold lamps under the tubes (every surface pays for each); with the colours back, one warms and one turns violet
  const COLD = new THREE.Color(0xdce9ff), WARM = [new THREE.Color(0xffa65c), new THREE.Color(0xb08aff)];
  const lamps = [-4.2, 4.2].map((x) => { const l = new THREE.PointLight(COLD.getHex(), 13, 14, 1.6); l.position.set(x, 2.9, 0.6); scene.add(l); return l; });

  const merged = mergeBuckets(studio, { ...kitMats(), game: work.mat, pane: new THREE.MeshStandardMaterial({ color: 0x9fb8cc, transparent: true, opacity: 0.13, roughness: 0.05, metalness: 0.1, depthWrite: false }) });
  merged.game.castShadow = merged.pane.castShadow = false;

  // the three shapes: their own colours (never greyed), glowing
  const shapeGeo = { circle: new THREE.CylinderGeometry(0.14, 0.14, 0.1, 32).rotateX(Math.PI / 2), triangle: new THREE.CylinderGeometry(0.18, 0.18, 0.1, 3).rotateX(-Math.PI / 2), square: new THREE.BoxGeometry(0.24, 0.24, 0.1) };
  const faces = { circle: Math.PI, triangle: Math.PI / 2, square: -Math.PI / 2 }; // toward where you'll find them from
  const shapes = SHAPES.map((s) => {
    const mat = new THREE.MeshStandardMaterial({ color: s.color, emissive: s.color, emissiveIntensity: 1.1, roughness: 0.35 });
    mat.userData.keepColour = true;
    const m = new THREE.Mesh(shapeGeo[s.kind], mat); m.name = `shape-${s.kind}`; m.position.set(...s.pos); m.rotation.y = faces[s.kind]; m.castShadow = true;
    scene.add(m); return m; // the glow is emissive + bloom (no light each: fewer lights)
  });
  const held = new Set<number>();
  // so they can be found: sparks in the shape's own colour circling it and rising above the desks
  const sparks = SHAPES.map((s) => { const p = motes(s.color); p.name = `sparks-${s.kind}`; p.visible = true; p.position.set(s.pos[0], s.pos[1] - 0.12, s.pos[2]); p.scale.setScalar(0.8); scene.add(p); return p; });

  const ns = natureNow(); if (ns) placeNature(studio, ns, kitPotsTake(), false, true); // the potted bushes (own copies: greyed with the rest)
  const uSat = { value: SAT0 }, uWave = { value: new THREE.Vector3(0, 0, 0) };
  desaturate(studio, uSat, uWave);

  // a light for the scenes (a monitor on a face, the colour arriving), off in play
  const key = new THREE.PointLight(0xffffff, 0, 5, 1.8); scene.add(key);
  // what is in the air in the scenes: snow out of the screen, then paint
  const FLAKES = 240, fr = seeded(31), seeds = Array.from({ length: FLAKES }, () => [fr(), fr(), fr(), fr(), fr()]), flakeGeo = new THREE.BufferGeometry();
  flakeGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(FLAKES * 3), 3)); flakeGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(FLAKES * 3), 3));
  const air = new THREE.Points(flakeGeo, new THREE.PointsMaterial({ size: 0.05, map: canvasTexture(32, 32, (g) => { const d = g.createRadialGradient(16, 16, 0, 16, 16, 15); d.addColorStop(0, "#fff"); d.addColorStop(0.5, "rgba(255,255,255,.75)"); d.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = d; g.fillRect(0, 0, 32, 32); }), vertexColors: true, transparent: true, depthWrite: false })); air.name = "air"; air.visible = false; air.frustumCulled = false; scene.add(air);
  const PAINT = [0xff7a2a, 0xffc02a, 0x1fd0c0, 0xff4aa0, 0x8a4aff, 0x3cbf6a].map((h) => new THREE.Color(h)), SNOW = new THREE.Color(0xf4f8ff), lampK = (k: number, i: number) => { lamps[i].color.lerpColors(COLD, WARM[i], k); lamps[i].intensity = (13 + 7 * k) * dimmed; }; let dimmed = 1, level = 0;

  return {
    update(t: number, player?: THREE.Vector3) {
      shapes.forEach((m, k) => {
        if (held.has(k)) { m.rotation.z = Math.sin(t * 1.3 + k) * 0.15; return; } // the launch holds it
        m.rotation.z = Math.sin(t * 1.3 + k) * 0.15; m.position.y = SHAPES[k].pos[1] + Math.sin(t * 2 + k * 2) * 0.02;
        const near = player ? 1 - THREE.MathUtils.smoothstep(Math.hypot(player.x - SHAPES[k].pos[0], player.z - SHAPES[k].pos[2]), 1.5, 4) : 0; // busier when you're close
        tickMotes(sparks[k], t + k); sparks[k].scale.setScalar(0.8 + near * 0.25);
      });
    },
    /** 0 = grey, 1 = full colour; one write recolours the whole studio. */
    setSaturation(s: number) { uSat.value = s; uWave.value.z = 0; level = (s - SAT0) / (1 - SAT0); lamps.forEach((_l, i) => lampK(level, i)); },
    /** The colour comes back in a wave: a circle round (x, z), r metres out so far (0 = not begun). */
    wave(x: number, z: number, r: number) { uWave.value.set(x, z, r); lamps.forEach((l, i) => lampK(Math.max(level, THREE.MathUtils.smoothstep(r - Math.hypot(l.position.x - x, l.position.z - z), -1, 1)), i)); },
    /** The room's lamps, 1 = as in play. */
    dim(k: number) { dimmed = k; lamps.forEach((_l, i) => lampK(level, i)); },
    key(at: [number, number, number] | null, power = 0, color = 0xffffff) { key.intensity = at ? power : 0; if (at) key.position.set(...at); key.color.set(color); },
    /** Someone in the painting: x across the screen 0..1, his feet y, his height in metres; null = nobody. */
    figure(x: number | null, y = 0, h = 1) { uFig.value.set(x ?? 0, y, h, x === null ? 0 : 1); },
    /** Rings in the glass round a point of the room, t seconds old. */
    ripple(x: number, y: number, t: number, k: number) { uRip.value.set((x - SCREEN.x) / SCREEN.w + 0.5, (y - SCREEN.y) / SCREEN.h + 0.5, t, k); },
    /** Snow blown in through the screen, or paint thrown off the wave; t seconds since it began, under 0 = none. */
    flakes(kind: "snow" | "paint", from: [number, number, number], t: number) {
      air.visible = t >= 0; if (t < 0) return;
      const p = flakeGeo.getAttribute("position"), c = flakeGeo.getAttribute("color"), out = (1 - Math.exp(-1.5 * t)) / 1.5;
      seeds.forEach(([a, b, d, e, f], i) => {
        const late = Math.max(0, t - d * 0.9), go = kind === "snow" ? (1 - Math.exp(-1.4 * late)) / 1.4 : out, sway = Math.sin(t * (1 + e) + i) * 0.12;
        if (kind === "snow") p.setXYZ(i, from[0] + (a - 0.5) * 1.1 + (e - 0.5) * 2.6 * go + sway, Math.max(0.03, from[1] + b * 2.4 + (0.4 * go - 0.32 * late * (0.5 + f)) * (late > 0 ? 1 : 0)), late > 0 ? from[2] + (1.5 + 3 * e) * go : from[2] - 1);
        else { const an = a * 6.283, sp = 2 + 7 * b; p.setXYZ(i, from[0] + Math.cos(an) * sp * out + sway, Math.max(0.03, from[1] + (1.2 + 3 * d) * out - 0.42 * t * t * (0.35 + 0.4 * e)), from[2] + Math.sin(an) * sp * out); }
        const k = kind === "snow" ? SNOW : PAINT[i % PAINT.length]; c.setXYZ(i, k.r, k.g, k.b);
      });
      p.needsUpdate = c.needsUpdate = true;
    },
    /** A found shape, back for the launch: where it hangs and how big (null = gone). */
    shape(k: number, at: [number, number, number] | null, size = 1) { shapes[k].visible = !!at && size > 0.01; if (at) { held.add(k); shapes[k].position.set(...at); shapes[k].rotation.y = 0; shapes[k].scale.setScalar(Math.max(0.01, size)); } },
    /** Greys something added later along with the studio. */
    grey(o: THREE.Object3D) { desaturate(o, uSat, uWave); },
    /** The screen's brightness (1 = normal); the yeti's arrival and the launch pulse it, and its glow blooms. */
    setGlow(g: number) { screenMat.emissiveIntensity = 0.85 * g; screenLight.intensity = 4 * g; },
    /** Shape k has been collected: it and its sparks go. */
    collect(k: number) { for (const o of [shapes[k], sparks[k]]) if (o) o.visible = false; },
  };
}
