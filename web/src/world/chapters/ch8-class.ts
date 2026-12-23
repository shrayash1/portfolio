import * as THREE from "three";
import { put, rbox, tint, seeded } from "../engine/build";
import { room, chair, canvasTexture, fitFont, plant, poster, type RoomSpec } from "../engine/kit";
import { furnish } from "../engine/kit-interior";
import { qualityNow } from "../engine/renderer";

// Ch.8's lecture room (off the map: only seen in the opening): an old brick college's classroom late on an autumn day. Tall
// windows down the west side, the low sun across the tables, today's design pattern on the board. The chairs, shelves and
// plants are kit pieces; the seminar tables, sash windows, radiators and panelling are code-made (no kit has them).

export const CLASS: RoomSpec = { x: 0, z: 420, w: 12, d: 10, h: 3.6, door: { side: "s", width: 1.6, height: 2.4, at: 4 } };
export const DESK_X = [-3.4, 0, 3.4].map((x) => CLASS.x + x), DESK_Z = [-1.6, 0.6, 2.8].map((z) => CLASS.z + z);
export const MY_SEAT: [number, number] = [DESK_X[1], DESK_Z[1] + 0.75]; // middle row, middle table
export const BOARD: [number, number, number] = [CLASS.x, 1.75, CLASS.z - CLASS.d / 2 + 0.03];
/** The low sun through the windows: it reaches the middle of the room. */
export const CLASS_SUN = { az: 288, elev: 17.5, sun: 0xffb46c, si: 13, exp: 0.7, hemi: 0.6, amb: 0.85, dens: 0.0012 };
const W = { x: CLASS.x - CLASS.w / 2, z: [-2.9, 0, 2.9].map((z) => CLASS.z + z), w: 2.1, sill: 0.95, head: 3.3 };
/** Your notebook: on the table before you. */
export const NOTEBOOK: [number, number, number] = [MY_SEAT[0] + 0.06, 0.757, DESK_Z[1] + 0.12];

const BOX = new THREE.BoxGeometry(1, 1, 1), PANEL = 0x6a4326, TRIM = 0x7d5330, WHITE = 0xe9e4d8, HAND = "'Segoe Print', 'Bradley Hand', 'Marker Felt', cursive";
const b = (key: string, col: number, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, rx = 0, rz = 0) => put(key, tint(BOX, col), x, y, z, ry, rx, rz, w, h, d);

/** What the professor has drawn: the Observer pattern, in three pens. */
const boardTex = () => canvasTexture(1536, 540, (g) => {
  const bg = g.createLinearGradient(0, 0, 1536, 540); bg.addColorStop(0, "#f3f3ec"); bg.addColorStop(1, "#e6e8e4"); g.fillStyle = bg; g.fillRect(0, 0, 1536, 540);
  g.fillStyle = "rgba(90,110,150,.06)"; for (let i = 0; i < 9; i++) { g.save(); g.translate(120 + i * 170, 130 + (i * 97) % 300); g.rotate(-0.35 + (i % 3) * 0.2); g.fillRect(-110, -26, 220, 52); g.restore(); } // where last week was wiped off
  const ink = (c: string, w = 4) => { g.strokeStyle = g.fillStyle = c; g.lineWidth = w; g.lineCap = "round"; }, text = (s: string, x: number, y: number, size: number, al: CanvasTextAlign = "left") => { g.textAlign = al; g.font = `600 ${size}px ${HAND}`; g.fillText(s, x, y); };
  ink("#1f3b73"); g.textAlign = "left"; fitFont(g, "Software Design & Management", 760, 52, "700", HAND); g.fillText("Software Design & Management", 46, 74); ink("#1f3b73", 5); g.beginPath(); g.moveTo(46, 94); g.bezierCurveTo(260, 86, 520, 102, 800, 90); g.stroke();
  ink("#b3261e"); text("Week 3 · design patterns", 1490, 70, 34, "right"); text("(on the exam!)", 1490, 116, 32, "right");
  const box = (x: number, y: number, w: number, h: number, head: string, rows: string[]) => { ink("#22262c"); g.beginPath(); g.moveTo(x + 2, y - 2); g.lineTo(x + w, y + 3); g.lineTo(x + w - 3, y + h); g.lineTo(x - 2, y + h - 3); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(x, y + 52); g.lineTo(x + w, y + 54); g.stroke(); text(head, x + w / 2, y + 38, 32, "center"); rows.forEach((r, i) => text(r, x + 18, y + 94 + i * 38, 25)); };
  box(70, 170, 330, 200, "Subject", ["+ attach(o)", "+ detach(o)", "+ notify()"]); box(640, 170, 300, 124, "Observer", ["+ update()"]);
  box(470, 392, 240, 112, "HUD", ["+ update()"]); box(770, 392, 240, 112, "Sound", ["+ update()"]);
  ink("#22262c"); const arrow = (x0: number, y0: number, x1: number, y1: number, open = false) => { const a = Math.atan2(y1 - y0, x1 - x0); g.setLineDash(open ? [12, 10] : []); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]); g.beginPath(); for (const s of [0.45, -0.45]) { g.moveTo(x1, y1); g.lineTo(x1 - Math.cos(a + s) * 24, y1 - Math.sin(a + s) * 24); } g.stroke(); };
  arrow(406, 232, 632, 232); arrow(590, 390, 730, 300, true); arrow(890, 390, 830, 300, true); ink("#b3261e"); text("1", 420, 216, 26); text("many", 556, 216, 26);
  ink("#1b7a48"); text("“When one thing changes,", 1070, 214, 31); text("everyone who cares hears about it.”", 1070, 258, 27); ink("#1b7a48", 3); g.beginPath(); g.moveTo(1050, 180); g.lineTo(1050, 280); g.stroke();
  ink("#22262c"); text("health ↓  →  bar, music, screen", 1070, 360, 27); text("project: teams of 4, due Fri", 1070, 440, 27); ink("#b3261e", 4); g.beginPath(); g.ellipse(1402, 430, 74, 30, -0.05, 0, 7); g.stroke();
});
/** Your notes: the same pattern, and in the margin the little square from your first game, jumping. */
const notesTex = () => canvasTexture(512, 360, (g) => {
  g.fillStyle = "#f4efe2"; g.fillRect(0, 0, 512, 360); const f = g.createLinearGradient(216, 0, 296, 0); f.addColorStop(0, "rgba(90,70,40,0)"); f.addColorStop(0.5, "rgba(90,70,40,.38)"); f.addColorStop(1, "rgba(90,70,40,0)");
  g.strokeStyle = "rgba(70,110,170,.35)"; g.lineWidth = 1.5; for (let y = 48; y < 350; y += 21) { g.beginPath(); g.moveTo(12, y); g.lineTo(500, y); g.stroke(); } g.fillStyle = f; g.fillRect(216, 0, 80, 360);
  g.fillStyle = "#1d2c57"; g.font = `600 21px ${HAND}`; ["Design patterns", "", "Observer:", "one changes,", "all get told", "", "→ HUD, sound,", "   save game?", "", "teams of 4 (Fri)"].forEach((s, i) => g.fillText(s, 24, 44 + i * 31));
  g.strokeStyle = "#1d2c57"; g.lineWidth = 3; g.strokeRect(282, 214, 70, 44); g.strokeRect(400, 160, 70, 98); g.beginPath(); g.moveTo(272, 260); g.lineTo(492, 260); g.stroke(); g.setLineDash([5, 6]); g.beginPath(); g.moveTo(318, 196); g.quadraticCurveTo(360, 60, 420, 140); g.stroke(); g.setLineDash([]);
  g.fillStyle = "#e0702a"; g.save(); g.translate(362, 92); g.rotate(0.22); g.fillRect(-19, -19, 38, 38); g.fillStyle = "#fff"; g.fillRect(-11, -9, 7, 9); g.fillRect(4, -9, 7, 9); g.restore(); g.fillStyle = "#1d2c57"; g.fillText("jump!", 392, 60); // the first game's square
});
/** The quad outside the windows, soft with distance: the maples, the brick wing, the evening sky. */
const outsideTex = () => canvasTexture(1024, 512, (g) => {
  const s = g.createLinearGradient(0, 0, 0, 512); s.addColorStop(0, "#b9cadb"); s.addColorStop(0.45, "#f3dcb6"); s.addColorStop(1, "#f0c490"); g.fillStyle = s; g.fillRect(0, 0, 1024, 512);
  g.filter = "blur(3px)"; g.fillStyle = "#a55c45"; g.fillRect(560, 214, 464, 298); g.fillStyle = "#6b7079"; g.beginPath(); g.moveTo(540, 218); g.lineTo(610, 150); g.lineTo(1024, 150); g.lineTo(1024, 218); g.fill();
  g.fillStyle = "#efe6d2"; for (let x = 600; x < 1024; x += 74) for (const y of [250, 372]) g.fillRect(x, y, 34, 74); g.fillStyle = "#8fa3b2"; for (let x = 604; x < 1024; x += 74) for (const y of [254, 376]) g.fillRect(x, y, 26, 66);
  const r = seeded(11); g.filter = "blur(4px)"; g.fillStyle = "#77804a"; g.fillRect(0, 440, 1024, 72);
  for (let i = 0; i < 420; i++) { const x = r() * 560, k = r(); g.fillStyle = ["#a8602f", "#8d4527", "#b98a3f", "#6f7340"][Math.floor(r() * 4)]; g.globalAlpha = 0.6; g.beginPath(); g.ellipse(x, 330 + k * 120 + Math.sin(x / 60) * 26, 9 + r() * 15, 7 + r() * 9, r() * 3, 0, 7); g.fill(); } // the far side of the quad
  g.globalAlpha = 1; g.filter = "none";
});

/** Fills the "k-…" buckets with the room (the caller merges them) and hangs its pictures on `lecture`. */
export function buildClass(lecture: THREE.Object3D) {
  const { x: X, z: Z, w, d, h } = CLASS, E = X + w / 2, N = Z - d / 2, S = Z + d / 2;
  room(CLASS, { wall: 0xe4d9c2, floor: 0x9a6f47, holes: W.z.map((z) => new THREE.Box3(new THREE.Vector3(W.x - 0.4, W.sill, z - W.w / 2), new THREE.Vector3(W.x + 0.1, W.head, z + W.w / 2))) });
  // the sash windows: a deep white case, six panes over six, a sill; a radiator under each
  for (const z of W.z) {
    const mid = (W.sill + W.head) / 2, hh = W.head - W.sill;
    for (const s of [-1, 1]) b("k-in", WHITE, W.x + 0.02, mid, z + s * (W.w / 2 + 0.06), 0.1, hh + 0.24, 0.12); b("k-in", WHITE, W.x + 0.03, W.head + 0.08, z, 0.13, 0.18, W.w + 0.36); b("k-in", WHITE, W.x + 0.07, W.sill - 0.03, z, 0.26, 0.05, W.w + 0.34);
    b("k-in", WHITE, W.x - 0.14, mid, z, 0.06, 0.07, W.w); for (const k of [-1, 1]) { b("k-in", WHITE, W.x - 0.15, mid, z + (k * W.w) / 6, 0.035, hh, 0.035); b("k-in", WHITE, W.x - 0.15, mid + k * hh * 0.25, z, 0.035, 0.035, W.w); b("k-in", WHITE, W.x - 0.14, mid, z + k * (W.w / 2 - 0.025), 0.06, hh, 0.05); }
    for (const y of [W.sill + 0.03, W.head - 0.03]) b("k-in", WHITE, W.x - 0.14, y, z, 0.06, 0.06, W.w);
    for (let k = 0; k < 13; k++) b("k-in", 0xd8d2c4, W.x + 0.17, 0.46, z - 0.72 + k * 0.12, 0.12, 0.62, 0.085); b("k-in", 0xd8d2c4, W.x + 0.17, 0.2, z, 0.07, 0.06, 1.6);
  }
  // oak panelling to the sills, its rail, a picture rail
  const run = (x0: number, z0: number, x1: number, z1: number) => { const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = alongX ? x1 - x0 : z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, at = (y: number, hh: number, t: number, c: number) => b("k-in", c, cx, y, cz, alongX ? L : t, hh, alongX ? t : L); at(0.45, 0.9, 0.05, PANEL); at(0.92, 0.07, 0.09, TRIM); at(0.08, 0.16, 0.08, TRIM); for (let k = 0; k <= Math.round(L / 0.9); k++) { const p = (k / Math.round(L / 0.9) - 0.5) * L; b("k-in", TRIM, cx + (alongX ? p : 0), 0.5, cz + (alongX ? 0 : p), 0.075, 0.8, 0.075); } };
  run(W.x, N + 0.03, E, N + 0.03); run(E - 0.03, N, E - 0.03, S); run(W.x + 0.02, N, W.x + 0.02, S); run(W.x, S - 0.03, X + 3.1, S - 0.03);
  b("k-in", WHITE, X, 3.12, N + 0.03, w, 0.07, 0.05); b("k-in", WHITE, E - 0.03, 3.12, Z, 0.05, 0.07, d);
  // the tables (a top, two steel legs, a panel), one seat each, someone's things on every one; the front ones empty of nothing
  const r = seeded(29), cols = [0x2f4f7a, 0x8a3b2c, 0x3f6b4a, 0xc9a24a, 0x4a4552];
  for (const x of DESK_X) for (const z of DESK_Z) {
    put("k-in", tint(rbox(1.7, 0.035, 0.62, 0.012), 0xb98654), x, 0.735, z); b("k-in", 0x9b6d42, x, 0.52, z - 0.24, 1.5, 0.3, 0.02); for (const s of [-1, 1]) { b("k-in-metal", 0x4a4d52, x + s * 0.76, 0.37, z, 0.04, 0.7, 0.05); b("k-in-metal", 0x4a4d52, x + s * 0.76, 0.03, z, 0.05, 0.04, 0.56); }
    chair(x, z + 0.75); const mine = x === MY_SEAT[0] && z === DESK_Z[1], a = r() * 0.4 - 0.2, side = r() < 0.5 ? -1 : 1, c = cols[Math.floor(r() * 5)];
    if (!mine) { put("k-in", tint(rbox(0.3, 0.012, 0.21, 0.004), 0xeee8da), x + 0.04, 0.76, z + 0.1, a); b("k-in", c, x + side * 0.52, 0.775, z - 0.04, 0.2, 0.045, 0.27, a * 2); }
    put("k-in", tint(new THREE.CylinderGeometry(0.04, 0.032, 0.12, 14), 0xf0ebe0), x - side * 0.56, 0.813, z - 0.08); put("k-in", tint(new THREE.CylinderGeometry(0.043, 0.043, 0.015, 14), c), x - side * 0.56, 0.88, z - 0.08); put("k-in", tint(new THREE.CylinderGeometry(0.0415, 0.036, 0.05, 14), 0x8a6a48), x - side * 0.56, 0.81, z - 0.08); // a paper cup
    put("k-in", tint(rbox(0.3, 0.4, 0.17, 0.06), c), x + side * 0.62, 0.21, z + 0.5, a * 3, 0.12); // a bag by the chair
  }
  // the front of the room: the lectern, the board in its frame with a tray of pens, a clock at a quarter past four, a flag of paper on the notice board
  put("k-in", tint(rbox(0.72, 1.06, 0.5, 0.03), PANEL), X - 3.5, 0.55, Z - 3.6); put("k-in", tint(rbox(0.8, 0.04, 0.58, 0.015), TRIM), X - 3.5, 1.11, Z - 3.6, 0, 0.16); b("k-in", 0xf3efe4, X - 3.5, 1.145, Z - 3.56, 0.3, 0.012, 0.22, 0.1, 0.16);
  b("k-in-metal", 0x9aa0a8, BOARD[0], BOARD[1], BOARD[2] - 0.01, 4.72, 1.72, 0.04); b("k-in-metal", 0x8a9098, BOARD[0], BOARD[1] - 0.88, BOARD[2] + 0.06, 4.5, 0.025, 0.11); [0x1f3b73, 0xb3261e, 0x1b7a48].forEach((c, k) => b("k-in", c, X + 1.3 + k * 0.17, BOARD[1] - 0.86, BOARD[2] + 0.07, 0.12, 0.018, 0.018));
  put("k-in", tint(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 28).rotateX(Math.PI / 2), 0x23262b), X + 3.6, 2.72, N + 0.04); put("k-in", tint(new THREE.CylinderGeometry(0.175, 0.175, 0.055, 28).rotateX(Math.PI / 2), 0xf4f0e6), X + 3.6, 2.72, N + 0.042); for (const [a, l, t] of [[2.22, 0.09, 0.018], [1.57, 0.14, 0.012]]) b("k-in", 0x1b1e22, X + 3.6 + (Math.sin(a) * l) / 2, 2.72 + (Math.cos(a) * l) / 2, N + 0.075, t, l, 0.006, 0, 0, -a);
  furnish("bookshelf", X - 4.6, S - 0.35, 0); furnish("tallshelf", E - 0.35, Z - 3.4, Math.PI / 2); plant(E - 0.6, N + 0.6, 1.3); plant(W.x + 0.75, S - 1.0, 1.2); plant(W.x + 0.55, N + 0.55, 1.1);
  b("k-in", TRIM, E - 0.03, 1.72, Z + 1.2, 0.05, 1.2, 2.2); b("k-in", 0xb58a5a, E - 0.045, 1.72, Z + 1.2, 0.05, 1.08, 2.08); for (let k = 0; k < 11; k++) b("k-in", [0xf3efe4, 0xe9c46a, 0x9fc3dd, 0xe0836a, 0xf3efe4, 0xbcd6a4][k % 6], E - 0.076, 1.4 + (k % 3) * 0.32 + r() * 0.05, Z + 0.36 + Math.floor(k / 3) * 0.5 + r() * 0.1, 0.008, 0.27, 0.2 + (k % 2) * 0.12, 0, (r() - 0.5) * 0.12);
  poster(lecture, BOARD[0], BOARD[1], BOARD[2] + 0.02, 0, 4.56, 1.6, boardTex(), 0.05, true);
  const notes = poster(lecture, NOTEBOOK[0], NOTEBOOK[1], NOTEBOOK[2], 0, 0.42, 0.295, notesTex(), 0, true); notes.rotation.set(-Math.PI / 2, 0, 0.08); put("k-in", tint(rbox(0.43, 0.012, 0.305, 0.004), 0x27313f), NOTEBOOK[0], 0.752 - 0.004, NOTEBOOK[2], 0.08);
  const out = new THREE.Mesh(new THREE.PlaneGeometry(36, 16), new THREE.MeshBasicMaterial({ map: outsideTex(), fog: false, color: new THREE.Color(1, 1, 1).multiplyScalar(1.75) })); out.position.set(W.x - 13, 2.6, Z); out.rotation.y = Math.PI / 2; out.name = "quad"; lecture.add(out);
  // the door, shut: oak, a pane with the corridor's light behind it
  { const dx = X + 4; b("k-in", PANEL, dx, 1.2, S + 0.12, 1.6, 2.4, 0.06); for (const s of [-1, 1]) { b("k-in", TRIM, dx + s * 0.86, 1.24, S - 0.02, 0.14, 2.48, 0.08); for (const y of [0.55, 1.12]) b("k-in", TRIM, dx + s * 0.38, y, S + 0.085, 0.6, 0.44, 0.02); } b("k-in", TRIM, dx, 2.47, S - 0.02, 1.86, 0.14, 0.08); b("k-glow", 0xd9c39a, dx, 1.85, S + 0.086, 1.1, 0.72, 0.01); for (const k of [-0.18, 0.18]) b("k-in", TRIM, dx + k * 1.02, 1.85, S + 0.08, 0.03, 0.72, 0.02); b("k-in-metal", 0xb9964e, dx - 0.66, 1.05, S + 0.05, 0.05, 0.16, 0.05); }
  lecture.add(shafts());
}

/** The sunlight you can see in the air: each window's opening carried along the light, a third at a time, fading as it goes. */
function shafts() {
  const a = THREE.MathUtils.degToRad(CLASS_SUN.az), e = THREE.MathUtils.degToRad(CLASS_SUN.elev), dir = new THREE.Vector3(-Math.sin(a) * Math.cos(e), -Math.sin(e), -Math.cos(a) * Math.cos(e)), pos: number[] = [], col: number[] = [];
  const quad = (p: THREE.Vector3[], c: number[]) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...p[i].toArray()); col.push(c[i], c[i] * 0.74, c[i] * 0.44); } };
  for (const z of W.z) for (let k = -1; k <= 1; k++) {
    const hw = W.w / 6 - 0.04, zc = z + (k * W.w) / 3, near = [[W.sill, -hw], [W.sill, hw], [W.head, hw], [W.head, -hw]].map(([y, o]) => new THREE.Vector3(W.x, y, zc + o)), far = near.map((n) => n.clone().addScaledVector(dir, Math.min(7.5, (n.y - 0.03) / -dir.y))), g = far.map((f, i) => 0.055 * (1 - f.distanceTo(near[i]) / 8.2));
    for (let i = 0; i < 4; i++) { const m = (i + 1) % 4; quad([near[i], near[m], far[m], far[i]], [0.055, 0.055, g[m], g[i]]); }
  }
  const geo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)).setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color().setScalar(qualityNow === "lite" ? 0.3 : 1), /* (phones add light after the tone curve, where it counts for far more) */ transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false })); m.name = "shafts"; return m;
}
