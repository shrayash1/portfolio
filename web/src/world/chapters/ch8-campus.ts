import * as THREE from "three";
import { tint } from "../engine/build";
import { canvasTexture } from "../engine/kit";
import { BRICK } from "../engine/surface";
import { SLAB } from "./ch8-districts";

// Ch.8's campus (after the owner's picture): a brick quad on the block north of the first street. The hall with its clock
// tower stands at the back, a wing down each side, and a brick-edged path runs up the lawn between maples, lamps and
// benches. Code-made: the CC0 kits have shop fronts and houses, no colonial college. Everything is merged with the town.

type Rect = { x0: number; x1: number; z0: number; z1: number };
type Put = (key: string, geo: THREE.BufferGeometry, x: number, y: number, z: number, ry?: number, rx?: number, rz?: number, sx?: number, sy?: number, sz?: number) => unknown;

export const WUST = { x0: -8, x1: 8, z0: -51, z1: -44, h: 7.4 }; // the hall, facing the street to the south
export const WUST_DOOR: [number, number] = [0, WUST.z1];
export const WINGS: Rect[] = [{ x0: -11, x1: -7.6, z0: -42, z1: -31 }, { x0: 7.6, x1: 11, z0: -42, z1: -31 }];
const WING_H = 6.4, PORCH = { x: 5, z1: WUST.z1 + 3.2, y: 0.45 }, PATH = 1.6, CROSS = -36.5; // half the path's width; the cross path to the wings' doors
export const COLUMNS = [-4.3, -1.5, 1.5, 4.3].map((x) => [x, PORCH.z1 - 0.45] as [number, number]);
export const CAMPUS_TREES: [number, number, number][] = [[-5.2, -32.6, 1.7], [5.2, -32.9, 1.6], [-5.1, -39.4, 1.2], [5.1, -39.2, 1.25]]; // x, z, size: the two big maples frame the tower
export const CAMPUS_LAMPS: [number, number][] = [[-2.35, -30.6], [2.35, -30.6], [-2.35, -38.6], [2.35, -38.6]];
export const CAMPUS_BENCHES: [number, number, number][] = [[-2.75, -34.4, Math.PI / 2], [2.75, -34.4, -Math.PI / 2]]; // beside the path, facing it
export const HEDGES: [number, number, number, number][] = [-32.2, -34.3, -38.7, -40.8].flatMap((z, k) => [-1, 1].map((s): [number, number, number, number] => [s * 6.95, z, 0.5 + (k % 2) * 0.08, [0x6f7d35, 0xb0452a, 0x7a8a3a, 0xd08a2c][(k + (s > 0 ? 1 : 0)) % 4]])); // x, z, size, colour: along the wings
const B = (r: Rect, h: number, y0 = 0) => new THREE.Box3(new THREE.Vector3(r.x0, y0, r.z0), new THREE.Vector3(r.x1, h, r.z1));
const post = ([x, z]: [number, number], r: number) => B({ x0: x - r, x1: x + r, z0: z - r, z1: z + r }, 5);
export const CAMPUS_COLLIDERS = [B(WUST, WUST.h + 3), ...COLUMNS.map((c) => post(c, 0.34)), ...WINGS.map((w) => B(w, WING_H + 2)), ...CAMPUS_LAMPS.map((l) => post(l, 0.12))];
/** The ground's height on campus: the hall's porch and its step, else the sidewalk's. */
export const campusY = (x: number, z: number) => (Math.abs(x) < PORCH.x && z > WUST.z1 && z < PORCH.z1 + 0.7 ? (z < PORCH.z1 ? PORCH.y : 0.3) : SLAB);

export const WHITE = 0xbdb7a9;
const STONE = 0xa39b8c, SLATE = 0x575e69, COPPER = 0x4c7a68, IRON = 0x1b1e22;
const BOX = new THREE.BoxGeometry(1, 1, 1);
const PIC = { sash: [0, 192, 384], door: [192, 256, 384], clock: [448, 256, 256], round: [704, 256, 256] } as const; // x, width, height in the 1024 × 512 picture
/** The campus's joinery in one picture: a sash window, the panelled doors, the clock's face, a round window. */
function joinery(lit: boolean) {
  return canvasTexture(1024, 512, (g) => {
    if (lit) { g.fillStyle = "#000"; g.fillRect(0, 0, 1024, 512); }
    const pane = (x: number, y: number, w: number, h: number, k: number) => { // old glass: the sky above, trees below, each pane tilted its own way
      if (lit) { g.fillStyle = k % 5 === 3 ? "#34200b" : "#9c7648"; g.fillRect(x, y, w, h); return; }
      const s = g.createLinearGradient(x, y, x + w * 0.3, y + h), v = ((k * 37) % 17) - 8; s.addColorStop(0, `rgb(${120 + v}, ${142 + v}, ${160 + v})`); s.addColorStop(1, `rgb(${62 + v}, ${68 + v}, ${72 + v})`); g.fillStyle = s; g.fillRect(x, y, w, h);
    };
    const white = (x: number, y: number, w: number, h: number, c = "#ddd7c9") => { if (lit) return; g.fillStyle = c; g.fillRect(x, y, w, h); };
    white(0, 0, 192, 384); white(10, 10, 172, 364, "#d9d3c4"); white(16, 16, 160, 352);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) pane(24 + c * 50, 24 + r * 85 + (r > 1 ? 6 : 0), 44, 78, r * 3 + c); // six over six
    white(16, 190, 160, 9, "#cfc8b8"); // the meeting rail
    white(192, 0, 256, 384); white(204, 12, 232, 372, "#d9d3c4");
    for (let c = 0; c < 4; c++) pane(214 + c * 55, 20, 48, 56, c); // the light over the doors
    for (const x of [212, 324]) { white(x, 88, 108, 296, "#4a2416"); pane(x + 16, 104, 76, 104, x); for (const y of [224, 304]) { white(x + 16, y, 76, 64, "#371a0f"); white(x + 21, y + 5, 66, 54, "#552b1b"); } white(x === 212 ? x + 96 : x + 4, 216, 7, 40, "#d2ad5c"); }
    g.fillStyle = lit ? "#ffe2b0" : "#ddd7c9"; g.fillRect(0, 400, 64, 64); // the lanterns' milk glass (the windows burn a third as bright)
    for (const [cx, face] of [[576, true], [832, false]] as const) { // the clock, the round window
      white(cx - 128, 0, 256, 256);
      const ring = (r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(cx, 128, r, 0, Math.PI * 2); g.fill(); };
      if (face) {
        ring(116, lit ? "#52401f" : "#c9a75a"); ring(106, lit ? "#aa9674" : "#ece7d9"); g.fillStyle = "#1d2024"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "700 30px Georgia, 'Times New Roman', serif";
        ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"].forEach((n, k) => { const a = (k / 12) * Math.PI * 2; g.fillText(n, cx + Math.sin(a) * 82, 128 - Math.cos(a) * 82); });
        g.strokeStyle = "#1d2024"; g.lineCap = "round"; for (const [a, l, w] of [[2.36, 46, 10], [1.6, 72, 6]]) { g.lineWidth = w; g.beginPath(); g.moveTo(cx, 128); g.lineTo(cx + Math.sin(a) * l, 128 - Math.cos(a) * l); g.stroke(); } // a quarter past four
      } else { ring(118, lit ? "#000" : "#d9d3c4"); ring(104, lit ? "#9c7648" : "#70828f"); if (!lit) { g.fillStyle = "#ddd7c9"; g.fillRect(cx - 104, 123, 208, 10); g.fillRect(cx - 5, 24, 10, 208); } }
    }
  });
}
/** The campus's own materials (the rest is the town's). */
export function campusMats(): Record<string, THREE.Material> {
  const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, alphaTest: 0.4, envMapIntensity: 0.5 });
  if (typeof document !== "undefined") {
    leaf.map = new THREE.TextureLoader().load("journey/nature/leaves.png"); leaf.map.wrapS = leaf.map.wrapT = THREE.RepeatWrapping;
    leaf.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "diffuseColor.a *= texture2D(map, vMapUv).a;"); }; // the picture's outline, our colours
    leaf.customProgramCacheKey = () => "fallenLeaf";
  }
  return {
    leaf,
    sash: new THREE.MeshStandardMaterial({ map: joinery(false), emissiveMap: joinery(true), emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.42, envMapIntensity: 0.7 }),
  };
}

const LEAF = [0xc9661f, 0xb2401c, 0xdba02c, 0x94391f, 0x8a5a24];
/** Fallen leaves lying in drifts at `spots` (x, y, z): flat cards of small leaves, each corner its own colour (two to a drift, turned apart, so the pattern doesn't show). */
export function fallenLeaves(put: Put, spots: [number, number, number][]) {
  const c = new THREE.Color();
  spots.flatMap((s) => [s, s]).forEach(([x, y, z], i) => { const s = 0.8 + (i % 4) * 0.16; const card = tint(new THREE.PlaneGeometry(1, 1), 0xffffff), uv = card.getAttribute("uv"), col = card.getAttribute("color");
    for (let k = 0; k < uv.count; k++) { const u = uv.getX(k), v = uv.getY(k); c.setHex(LEAF[(i * 3 + u * 2 + v * 3) % 5]); col.setXYZ(k, c.r, c.g, c.b); uv.setXY(k, u * 3.1 + i * 0.37, v * 3.1 + i * 0.61); }
    put("leaf", card, x, y + 0.004 * (i % 5), z, 0, -Math.PI / 2, i * 1.1, s, s, 1);
  });
}

export function buildCampus(put: Put) {
  const box = (key: string, col: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => put(key, tint(BOX, col), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, 0, 0, Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0));
  const pic = (k: keyof typeof PIC, x: number, y: number, z: number, ry: number, w: number, h: number) => {
    const g = new THREE.PlaneGeometry(w, h), uv = g.getAttribute("uv"), [u, pw, ph] = PIC[k];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (u + uv.getX(i) * pw) / 1024, 1 - ((1 - uv.getY(i)) * ph) / 512);
    put("sash", g, x, y, z, ry);
  };
  /** A window on a wall facing ry at (x, z): the sash, its stone sill and lintel. */
  const sash = (x: number, y: number, z: number, ry: number, w = 1.05, h = 2.0) => {
    const nx = Math.sin(ry), nz = Math.cos(ry); pic("sash", x + nx * 0.05, y, z + nz * 0.05, ry, w, h);
    for (const [dy, t, over] of [[-h / 2 - 0.07, 0.14, 0.26], [h / 2 + 0.11, 0.22, 0.34]]) put("vc", tint(BOX, STONE), x + nx * 0.06, y + dy, z + nz * 0.06, ry, 0, 0, w + over, t, 0.2);
  };
  /** Brick walls on a stone base, a white cornice, and a slate roof with brick gables (its ridge along x, or along z). */
  const hall = (r: Rect, h: number, rise: number, alongX: boolean) => {
    box("vc", BRICK[2], r.x0, r.x1, 0, h, r.z0, r.z1); box("vc", STONE, r.x0 - 0.08, r.x1 + 0.08, 0, 0.75, r.z0 - 0.08, r.z1 + 0.08);
    box("vc", WHITE, r.x0 - 0.12, r.x1 + 0.12, h - 0.5, h - 0.2, r.z0 - 0.12, r.z1 + 0.12); box("vc", WHITE, r.x0 - 0.36, r.x1 + 0.36, h - 0.2, h + 0.06, r.z0 - 0.36, r.z1 + 0.36);
    const span = alongX ? r.z1 - r.z0 : r.x1 - r.x0, len = alongX ? r.x1 - r.x0 : r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, half = span / 2, a = Math.atan2(rise, half), sl = Math.hypot(rise, half) + 0.5;
    const tri = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, rise)]), { depth: len, bevelEnabled: false }).translate(0, 0, -len / 2);
    put("vc", tint(tri, BRICK[2]), cx, h, cz, alongX ? Math.PI / 2 : 0);
    for (const s of [-1, 1]) { // the two slopes (their eaves over the cornice), a white board along each gable's edge
      const o = (half + 0.18) / 2, y = h + rise / 2 + 0.02;
      if (alongX) put("vc", tint(BOX, SLATE), cx, y, cz + s * o, 0, s * a, 0, len + 0.7, 0.14, sl); else put("vc", tint(BOX, SLATE), cx + s * o, y, cz, 0, 0, -s * a, sl, 0.14, len + 0.7);
      for (const e of [-1, 1]) if (alongX) put("vc", tint(BOX, WHITE), cx + e * (len / 2 + 0.3), y - 0.14, cz + s * o, 0, s * a, 0, 0.14, 0.24, sl); else put("vc", tint(BOX, WHITE), cx + s * o, y - 0.14, cz + e * (len / 2 + 0.3), 0, 0, -s * a, sl, 0.24, 0.14);
    }
  };

  // ---- the hall at the back: two floors of windows, a porch on four columns, chimneys
  hall(WUST, WUST.h, 2.3, true);
  for (const y of [2.35, 5.45]) for (const x of [-6.8, -5.1, -3, -1.5, 0, 1.5, 3, 5.1, 6.8]) { if (y < 3 && Math.abs(x) < 2.6) continue; sash(x, y, WUST.z1, 0, 0.98, y < 3 ? 2.1 : 1.8); if (Math.abs(x) > 1) sash(x, y, WUST.z0, Math.PI, 0.98, y < 3 ? 2.1 : 1.8); }
  for (const s of [-1, 1]) for (const y of [2.35, 5.45]) for (const z of [-49.3, -47.5, -45.7]) sash(s > 0 ? WUST.x1 : WUST.x0, y, z, (s * Math.PI) / 2, 0.98, 1.9);
  pic("door", 0, PORCH.y + 1.65, WUST.z1 + 0.06, 0, 2.2, 3.3); for (const s of [-1, 1]) box("vc", WHITE, s * 1.12, s * 1.38, PORCH.y, 3.9, WUST.z1, WUST.z1 + 0.2);
  box("vc", WHITE, -1.55, 1.55, 3.75, 4.05, WUST.z1, WUST.z1 + 0.3);
  box("vc", STONE, -PORCH.x, PORCH.x, 0, PORCH.y, WUST.z1, PORCH.z1); box("vc", STONE, -PORCH.x - 0.1, PORCH.x + 0.1, 0, 0.3, WUST.z1, PORCH.z1 + 0.7);
  for (const [x, z] of COLUMNS) { put("vc", tint(new THREE.CylinderGeometry(0.27, 0.33, 5.3, 18), WHITE), x, PORCH.y + 2.75, z); box("vc", WHITE, x - 0.42, x + 0.42, PORCH.y, PORCH.y + 0.2, z - 0.42, z + 0.42); box("vc", WHITE, x - 0.4, x + 0.4, 5.75, 5.95, z - 0.4, z + 0.4); }
  box("vc", WHITE, -PORCH.x, PORCH.x, 5.95, 6.95, WUST.z1, PORCH.z1); box("vc", WHITE, -PORCH.x - 0.25, PORCH.x + 0.25, 6.95, 7.13, WUST.z1, PORCH.z1 + 0.25);
  const ped = (w: number, h: number, d: number) => new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]), { depth: d, bevelEnabled: false });
  put("vc", tint(ped(10.1, 1.75, 3.1), 0xe6e0d2), 0, 7.13, WUST.z1); pic("round", 0, 7.78, PORCH.z1 - 0.08, 0, 0.95, 0.95);
  for (const s of [-1, 1]) { put("vc", tint(BOX, WHITE), s * 2.66, 8.06, WUST.z1 + 1.65, 0, 0, -s * 0.334, 5.75, 0.2, 3.55); for (const x of [s * 5.6]) { box("vc", BRICK[0], x - 0.45, x + 0.45, WUST.h, 11, -49, -48.2); box("vc", STONE, x - 0.55, x + 0.55, 11, 11.18, -49.1, -48.1); } }
  // ---- the clock tower over it: brick, a white clock stage, an open belfry, a copper dome
  const tz = -46.6, sq = (key: string, col: number, r: number, y0: number, y1: number) => box(key, col, -r, r, y0, y1, tz - r, tz + r), cyl = (col: number, r0: number, r1: number, h: number, y: number, n = 16, x = 0, z = tz) => put("vc", tint(new THREE.CylinderGeometry(r0, r1, h, n), col), x, y + h / 2, z);
  sq("vc", BRICK[2], 1.65, WUST.h, 11.4); sq("vc", WHITE, 1.85, 11.4, 11.7); sq("vc", WHITE, 1.42, 11.7, 14.1); sq("vc", WHITE, 1.66, 14.1, 14.35);
  for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; pic("clock", Math.sin(a) * 1.44, 12.9, tz + Math.cos(a) * 1.44, a, 1.9, 1.9); sash(Math.sin(a) * 1.65, 10.1, tz + Math.cos(a) * 1.65, a, 0.8, 1.5); }
  cyl(WHITE, 1.25, 1.3, 0.3, 14.35, 8); cyl(0x3a3f45, 0.42, 0.42, 0.5, 15.1, 12); // the bell
  for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * Math.PI * 2; cyl(WHITE, 0.1, 0.12, 1.7, 14.65, 8, Math.sin(a) * 1.05, tz + Math.cos(a) * 1.05); }
  cyl(WHITE, 1.32, 1.22, 0.28, 16.35, 8); put("vc", tint(new THREE.SphereGeometry(1.14, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), COPPER), 0, 16.63, tz); cyl(WHITE, 0.2, 0.24, 0.45, 17.72, 10); cyl(COPPER, 0.02, 0.17, 1.2, 18.17, 8); put("vc-metal", tint(new THREE.SphereGeometry(0.1, 10, 8), 0xd9b04a), 0, 19.4, tz);

  // ---- the wings: windows to the quad, to the street behind and on the gable, a door under a little pediment
  for (const [k, w] of WINGS.entries()) {
    const s = k ? 1 : -1, inn = k ? w.x0 : w.x1, out = k ? w.x1 : w.x0, mid = (w.x0 + w.x1) / 2;
    hall(w, WING_H, 1.7, false);
    for (const y of [2.05, 4.7]) for (const z of [-40.6, -38.8, CROSS, -34.2, -32.4]) { if (y > 3 || z !== CROSS) sash(inn, y, z, (-s * Math.PI) / 2, 0.92, y < 3 ? 1.8 : 1.55); sash(out, y, z, (s * Math.PI) / 2, 0.92, y < 3 ? 1.8 : 1.55); }
    for (const y of [2.05, 4.7]) sash(mid, y, w.z1, 0, 1.0, y < 3 ? 1.8 : 1.55); pic("round", mid, WING_H + 0.62, w.z1 + 0.03, 0, 0.72, 0.72);
    pic("door", inn - s * 0.06, 1.5, CROSS, (-s * Math.PI) / 2, 1.6, 2.6); box("vc", STONE, inn, inn - s * 1.0, 0, 0.22, CROSS - 1.2, CROSS + 1.2);
    box("vc", WHITE, inn, inn - s * 0.85, 2.95, 3.15, CROSS - 1.15, CROSS + 1.15); put("vc", tint(ped(2.3, 0.6, 0.85), WHITE), k ? inn - 0.85 : inn, 3.15, CROSS, Math.PI / 2); for (const e of [-1, 1]) box("vc", WHITE, inn, inn - s * 0.16, 0.2, 2.95, CROSS + e * 0.98 - 0.12, CROSS + e * 0.98 + 0.12);
  }

  // ---- the path up the quad and the one across it: pale stone between bands of brick
  const z0 = PORCH.z1 + 0.7, z1 = -29, walk = (x0: number, x1: number, a: number, b: number) => box("walk", 0xc9bfae, x0, x1, SLAB, SLAB + 0.02, a, b);
  const band = (x0: number, x1: number, a: number, b: number) => box("vc", BRICK[0], x0, x1, SLAB, SLAB + 0.024, a, b);
  walk(-PATH, PATH, z0, z1); for (const s of [-1, 1]) {
    walk(s > 0 ? PATH : -6.6, s > 0 ? 6.6 : -PATH, CROSS - 0.8, CROSS + 0.8);
    const [a, b] = s > 0 ? [PATH, PATH + 0.42] : [-PATH - 0.42, -PATH]; band(a, b, z0, CROSS - 0.8); band(a, b, CROSS + 0.8, z1);
    for (const e of [-1, 1]) { const zz = CROSS + e * 0.95; band(s > 0 ? b : -6.6, s > 0 ? 6.6 : a, zz - 0.15, zz + 0.15); }
  }
  for (const [x, z] of CAMPUS_LAMPS) { // iron lanterns
    put("vc-metal", tint(new THREE.CylinderGeometry(0.045, 0.065, 2.9, 10), IRON), x, SLAB + 1.45, z); put("vc-metal", tint(new THREE.CylinderGeometry(0.12, 0.17, 0.5, 12), IRON), x, SLAB + 0.25, z); put("vc-metal", tint(new THREE.CylinderGeometry(0.17, 0.09, 0.08, 6), IRON), x, SLAB + 2.94, z);
    const glass = new THREE.CylinderGeometry(0.17, 0.12, 0.42, 6), uv = glass.getAttribute("uv"); for (let i = 0; i < uv.count; i++) uv.setXY(i, 32 / 1024, 1 - 432 / 512); put("sash", glass, x, SLAB + 3.19, z); // (in the joinery's picture, so it's one mesh)
    put("vc-metal", tint(new THREE.ConeGeometry(0.25, 0.24, 6), IRON), x, SLAB + 3.52, z); put("vc-metal", tint(new THREE.SphereGeometry(0.04, 6, 5), IRON), x, SLAB + 3.67, z);
  }
  let n = 5; const r = () => (n = (n * 16807) % 2147483647) / 2147483647; // (a count of its own: the town's layout stays as it is)
  fallenLeaves(put, Array.from({ length: 120 }, (_, i): [number, number, number] => { const t = CAMPUS_TREES[i % 4], d = i < 80 ? Math.sqrt(r()) * 3.6 : 0, a = r() * 6.3; return i < 80 ? [THREE.MathUtils.clamp(t[0] + Math.cos(a) * d, -7, 7), SLAB + 0.03, t[1] + Math.sin(a) * d] : [-6.8 + r() * 13.6, SLAB + 0.03, -40 + r() * 12.5]; }).filter(([, , z]) => z > z0 + 0.5 && z < -26.6));
}
