import * as THREE from "three";
import { tint } from "../engine/build";
import { BRICK, SHINGLE, SIDING } from "../engine/surface";
import type { Put } from "./ch8-districts";

// Ch.8's fronts: shop windows and awnings, houses, the station, the pumps. Code-made, because the kits' pieces for these are
// flat boxes (white houses with mint roofs, slab awnings, walls without windows) and the owner asked for no basic objects.
// Glass, doors and displays come from one picture (the "sash" material, with the campus); the rest is painted wood, brick,
// siding and shingle in the town's "vc" mesh. So none of it adds a draw call downtown.

export const WHITE = 0xbdb7a9, STONE = 0xa39b8c, IRON = 0x1b1e22;
const BOX = new THREE.BoxGeometry(1, 1, 1);
/** Where each thing is in the 1024 × 1024 picture: x, y, width, height. */
export const PIC = {
  sash: [0, 0, 192, 384], door: [192, 0, 256, 384], clock: [448, 0, 256, 256], round: [704, 0, 256, 256],
  food: [0, 512, 256, 256], goods: [256, 512, 256, 256], books: [512, 512, 256, 256], plants: [768, 512, 256, 256],
  shopdoor: [0, 768, 128, 256], front: [128, 768, 128, 256], office: [256, 768, 256, 256], roller: [512, 768, 256, 256], garage: [768, 768, 256, 128], pump: [768, 896, 128, 128], menu: [896, 896, 128, 128],
} as const;
export type Pic = keyof typeof PIC;

/** The lower half of the picture: four shop windows, doors, an office window, shutters (lit: what glows at night). */
export function drawFronts(g: CanvasRenderingContext2D, lit: boolean) {
  let seed = 5; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = <T>(l: T[]) => l[Math.floor(r() * l.length)];
  const rect = (c: string | CanvasGradient, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, only = (c: string, x: number, y: number, w: number, h: number) => { if (!lit) rect(c, x, y, w, h); };
  const down = (x: number, y: number, h: number, ...c: string[]) => { const q = g.createLinearGradient(x, y, x, y + h); c.forEach((s, i) => q.addColorStop(i / (c.length - 1), s)); return q; };
  const dot = (c: string, x: number, y: number, a: number, b = a) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
  const sheen = (x: number, y: number, w: number, h: number) => { if (lit) return; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); rect(down(x, y, h, "rgba(168,190,206,.34)", "rgba(120,140,150,.1)", "rgba(60,66,66,.16)"), x, y, w, h); g.fillStyle = "rgba(214,228,236,.13)"; for (const [a, b] of [[0.1, 0.2], [0.38, 0.09]]) { g.beginPath(); g.moveTo(x + w * (a + 0.32), y); g.lineTo(x + w * (a + b + 0.32), y); g.lineTo(x + w * (a + b), y + h); g.lineTo(x + w * a, y + h); g.fill(); } g.restore(); }; // the street and sky in the glass
  const JARS = ["#a83a2c", "#c98a2e", "#3f6b4a", "#2f4f74", "#cfc3a4", "#7a4a2c", "#8a5a7a", "#d4b25a"], BREAD = ["#b8762f", "#d29a4a", "#9a5a22", "#c98a3e", "#e2b566"];
  for (const [k, kind] of (["food", "goods", "books", "plants"] as const).entries()) {
    const [x, y, w, h] = PIC[kind], shelf = (sy: number, d = 7) => { rect("#5a3d26", x + 14, y + sy, w - 28, d); rect("#2a1b10", x + 14, y + sy + d, w - 28, 4); };
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    rect(down(x, y, h, ["#8a6440", "#77808a", "#6e4f34", "#8d9a7c"][k], ["#5a3f28", "#50585f", "#442e1c", "#5d6a52"][k], "#1f1712"), x, y, w, h); // the room behind, lit from above
    for (const px of [44, 128, 212]) { const q = g.createRadialGradient(x + px, y + 30, 4, x + px, y + 40, 86); q.addColorStop(0, "rgba(255,214,146,.95)"); q.addColorStop(0.2, "rgba(255,196,120,.4)"); q.addColorStop(1, "rgba(255,190,110,0)"); rect(q, x, y, w, h); rect("#17130f", x + px - 1, y, 2, 20); dot("#fff1cf", x + px, y + 26, 7, 8); }
    if (kind === "food") { // a board, shelves of bread, a glass case of cakes
      rect("#23211e", x + 18, y + 52, 74, 54); g.strokeStyle = "rgba(236,226,204,.75)"; g.lineWidth = 2; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(x + 26, y + 62 + i * 9); g.lineTo(x + 50 + r() * 34, y + 62 + i * 9); g.stroke(); }
      for (const sy of [84, 122]) { rect("#5a3d26", x + 106, y + sy, 134, 6); for (let i = 0; i < 9; i++) dot(pick(BREAD), x + 114 + i * 14.6, y + sy - 7, 8.5, 7); }
      rect("#3a2719", x, y + 150, w, 106); rect(down(x, y + 156, 64, "#e8d6b0", "#a98a5c"), x + 10, y + 156, w - 20, 62); for (const sy of [182, 212]) { rect("#8f7a58", x + 10, y + sy, w - 20, 3); for (let i = 0; i < 14; i++) { const cx = x + 22 + i * 16.4, c = pick(["#7a3a2a", "#e8d8c0", "#c25a5a", "#5a2f1c", "#d9a441", "#b8762f"]); if (i % 3) dot(c, cx, y + sy - 6, 6.6, 6); else { rect(c, cx - 7, y + sy - 14, 14, 14); rect("#f2e8d6", cx - 7, y + sy - 15, 14, 4); } } }
    } else if (kind === "goods") for (const sy of [86, 132, 178, 226]) { shelf(sy); for (let i = x + 18; i < x + w - 26;) { const bw = 8 + r() * 15, bh = 16 + r() * 20; rect(pick(JARS), i, y + sy - bh, bw, bh); rect("rgba(255,248,230,.5)", i + 2, y + sy - bh * 0.62, bw - 4, bh * 0.26); i += bw + 2 + r() * 3; } }
    else if (kind === "books") { for (const sy of [80, 118, 156]) { shelf(sy, 5); for (let i = x + 18; i < x + w - 20;) { const bw = 3.5 + r() * 5, bh = 21 + r() * 9; rect(pick(JARS), i, y + sy - bh, bw, bh); if (r() < 0.5) rect("rgba(240,226,190,.65)", i + 1, y + sy - bh + 4, bw - 2, 2); i += bw + 0.6; } } rect("#4a3020", x + 26, y + 204, w - 52, 9); rect("#2a1b10", x + 40, y + 213, 8, 43); rect("#2a1b10", x + w - 48, y + 213, 8, 43); for (let i = 0; i < 6; i++) for (let j = 0; j < 2 + (i % 3); j++) rect(pick(JARS), x + 38 + i * 31, y + 197 - j * 7, 26, 6); }
    else { for (const sy of [104, 160]) shelf(sy); for (const [sy, n] of [[104, 6], [160, 6], [246, 5]] as const) for (let i = 0; i < n; i++) { const cx = x + 30 + i * (196 / (n - 1)), s = sy > 200 ? 1.5 : 1; for (let j = 0; j < 9; j++) dot(pick(["#3f6b3a", "#587f3c", "#2f5432", "#6f9148"]), cx + (r() - 0.5) * 24 * s, y + sy - 24 * s - r() * 14 * s, 5 * s, 8 * s); for (let j = 0; j < 6; j++) dot(pick(["#d4574a", "#e8b84a", "#e6dccb", "#b85a86", "#d9803a"]), cx + (r() - 0.5) * 22 * s, y + sy - 28 * s - r() * 12 * s, 3.6 * s); rect(pick(["#9a5a3a", "#7d8790", "#c9bfa8"]), cx - 8 * s, y + sy - 16 * s, 16 * s, 16 * s); } }
    g.restore(); sheen(x, y, w, h);
  }
  { const [x, y, w, h] = PIC.shopdoor; only("#1d2024", x, y, w, h); rect(down(x, y, h, "#8a6440", "#4a3422", "#1a1410"), x + 14, y + 12, w - 28, h - 54); const q = g.createRadialGradient(x + 64, y + 40, 3, x + 64, y + 46, 70); q.addColorStop(0, "rgba(255,214,146,.9)"); q.addColorStop(1, "rgba(255,190,110,0)"); rect(q, x + 14, y + 12, w - 28, 120); sheen(x + 14, y + 12, w - 28, h - 54); only("#c9a24e", x + 98, y + 108, 6, 46); only("#1d2024", x + 14, y + 66, w - 28, 7); only("#d8d0bd", x + 46, y + 92, 36, 22); only("#a83a2c", x + 50, y + 97, 28, 12); } // a glazed shop door, its little "open" board
  { const [x, y, w, h] = PIC.front; only("#cfc8b8", x, y, w, h); rect(lit ? "#7a5a34" : "#5f6f78", x + 12, y + 8, w - 24, 30); only("#cfc8b8", x + 62, y + 8, 4, 30); only("#7a2a20", x + 14, y + 46, w - 28, h - 46); for (const [py, ph] of [[58, 60], [128, 48], [186, 58]]) for (const px of [24, 68]) { only("#571b14", x + px, y + py, 36, ph); only("#8c3527", x + px + 4, y + py + 4, 28, ph - 8); } only("#d2ad5c", x + 104, y + 140, 6, 14); dot(lit ? "#000" : "#d2ad5c", x + 64, y + 122, 6); } // a panelled front door under a fanlight
  { const [x, y, w, h] = PIC.office; only("#2a2e33", x, y, w, h); for (let c = 0; c < 3; c++) for (let q = 0; q < 2; q++) { const px = x + 8 + c * 82, py = y + 8 + q * 122; rect(lit ? pick(["#8a7450", "#a08a60", "#241c12", "#7a6a4c"]) : down(px, py, 116, "#8fa6b6", "#51626e", "#2b3339"), px, py, 76, 116); rect(lit ? "rgba(0,0,0,.35)" : "rgba(222,226,222,.5)", px, py, 76, 18 + r() * 44); } } // six panes, the blinds down to different heights
  { const [x, y, w, h] = PIC.roller; only("#7d838a", x, y, w, h); if (!lit) for (let i = 0; i < h; i += 13) { rect("rgba(255,255,255,.16)", x, y + i, w, 4); rect("rgba(0,0,0,.24)", x, y + i + 9, w, 4); } only("#54595f", x, y + h - 14, w, 14); }
  { const [x, y, w, h] = PIC.garage; only("#c9c2b2", x, y, w, h); for (let c = 0; c < 4; c++) for (let q = 0; q < 4; q++) { const px = x + 6 + c * 62, py = y + 4 + q * 31; if (q === 0) rect(lit ? "#6a5030" : "#55636b", px + 3, py + 3, 52, 21); else { only("#a9a292", px, py, 58, 27); only("#d3ccbd", px + 4, py + 4, 50, 19); } } }
  { const [x, y] = PIC.pump; rect(lit ? "#0c1014" : "#1c2126", x, y, 128, 128); rect("#b9d4dc", x + 24, y + 16, 80, 34); g.fillStyle = "#16323c"; g.font = "700 17px Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("$ 24.08", x + 64, y + 34); for (const [i, c] of ["#c9a23a", "#b9bec4", "#a83a2c"].entries()) { rect(c, x + 14 + i * 36, y + 64, 28, 28); only("#1c2126", x + 20 + i * 36, y + 72, 16, 4); } only("#4a5056", x + 40, y + 102, 48, 16); }
  { const [x, y] = PIC.menu; rect("#1d2320", x, y, 128, 128); rect("#b9322a", x, y, 128, 24); g.fillStyle = "#f4efe2"; g.font = "700 15px Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("FUEL", x + 64, y + 13); g.font = "700 20px Arial, sans-serif"; for (const [i, t] of ["3.29", "3.79", "4.09"].entries()) { g.fillStyle = "#cfd6cf"; g.fillRect(x + 10, y + 34 + i * 31, 30, 20); g.fillStyle = "#ffd27a"; g.fillText(t, x + 84, y + 45 + i * 31); } }
}

/** Builders that share a put(): a box between two corners, a picture on a wall, a sash window with its sill and lintel. */
export function joiner(put: Put) {
  const box = (key: string, col: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => put(key, tint(BOX, col), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, 0, 0, Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0));
  const pic = (k: Pic, x: number, y: number, z: number, ry: number, w: number, h: number, flip = false, off = false) => { // off: nobody home (two pictures along: campusMats leaves those dark at night)
    const g = new THREE.PlaneGeometry(w, h), uv = g.getAttribute("uv"), [u, v, pw, ph] = PIC[k];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (u + 0.5 + (flip ? 1 - uv.getX(i) : uv.getX(i)) * (pw - 1)) / 1024 + (off ? 2 : 0), 1 - (v + 0.5 + (1 - uv.getY(i)) * (ph - 1)) / 1024);
    return put("sash", g, x, y, z, ry);
  };
  /** A lamp's milk glass, w × h × d: it glows with the lanterns. */
  const glow = (x: number, y: number, z: number, ry: number, w: number, h: number, d: number) => { const g = new THREE.BoxGeometry(w, h, d), uv = g.getAttribute("uv"); for (let i = 0; i < uv.count; i++) uv.setXY(i, 32 / 1024, 1 - 432 / 1024); return put("sash", g, x, y, z, ry); };
  const sash = (x: number, y: number, z: number, ry: number, w = 1.05, h = 2.0) => {
    const nx = Math.sin(ry), nz = Math.cos(ry), h1 = Math.sin(x * 12.99 + y * 78.23 + z * 37.7) * 43758.5; pic("sash", x + nx * 0.05, y, z + nz * 0.05, ry, w, h, false, h1 - Math.floor(h1) < 0.45); // some of them dark at night
    for (const [dy, t, over] of [[-h / 2 - 0.07, 0.14, 0.26], [h / 2 + 0.11, 0.22, 0.34]]) put("vc", tint(BOX, STONE), x + nx * 0.06, y + dy, z + nz * 0.06, ry, 0, 0, w + over, t, 0.2);
  };
  /** The same three on a building's own axes: u along its front, v out from the middle, turned by ry about (cx, cz). */
  const at = (cx: number, cz: number, ry: number) => {
    const c = Math.cos(ry), s = Math.sin(ry), X = (u: number, v: number): [number, number] => [cx + u * c + v * s, cz - u * s + v * c];
    return {
      box: (col: number, u: number, v: number, y0: number, y1: number, w: number, d: number, key = "vc") => { const [x, z] = X(u, v); return put(key, tint(BOX, col), x, (y0 + y1) / 2, z, ry, 0, 0, w, y1 - y0, d); },
      geo: (g: THREE.BufferGeometry, col: number, u: number, y: number, v: number, turn = 0, key = "vc") => { const [x, z] = X(u, v); return put(key, tint(g, col), x, y, z, ry + turn); },
      pic: (k: Pic, u: number, y: number, v: number, w: number, h: number, turn = 0) => { const [x, z] = X(u, v); return pic(k, x, y, z, ry + turn, w, h); },
      sash: (u: number, y: number, v: number, w: number, h: number, turn = 0) => { const [x, z] = X(u, v); sash(x, y, z, ry + turn, w, h); },
      /** A gable roof over a w × d block, its ridge along u (or, cross, along v): the end walls' triangles, two shingled slopes, pale edge boards. */
      gable: (wall: number, tile: number, u: number, v: number, y: number, w: number, d: number, rise: number, cross = false) => {
        const [x, z] = X(u, v), turn = cross ? Math.PI / 2 : 0, len = cross ? d : w, half = (cross ? w : d) / 2, a = Math.atan2(rise, half), sl = Math.hypot(rise, half) + 0.42, m = new THREE.Matrix4().makeRotationY(ry + turn).setPosition(x, y, z);
        const tri = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, rise)]), { depth: len, bevelEnabled: false }).translate(0, 0, -len / 2).rotateY(Math.PI / 2); put("vc", tint(tri.applyMatrix4(m), wall), 0, 0, 0);
        for (const e of [-1, 1]) { const slab = (g: THREE.BufferGeometry, col: number) => put("vc", tint(g.rotateX(e * a).translate(0, rise / 2 + 0.03, e * (half + 0.15) / 2).applyMatrix4(m), col), 0, 0, 0); slab(new THREE.BoxGeometry(len + 0.5, 0.1, sl), tile); for (const q of [-1, 1]) slab(new THREE.BoxGeometry(0.09, 0.2, sl).translate(q * (len / 2 + 0.22), -0.1, 0), WHITE); }
      },
    };
  };
  return { box, pic, sash, glow, at };
}

/** A shop's canvas awnings along `len` m, one over each bay: striped cloth from the wall (z 0) down over its front, with a scalloped edge; seen from above and below. */
export function awningRun(len: number, color: number, plain = false): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], a = new THREE.Color(color), b = plain ? a.clone().multiplyScalar(0.86) : new THREE.Color(0xcfc6b2), n = Math.max(1, Math.round(len / 3.5)), bay = len / n, W = bay - 0.36, D = 1.15, H = 0.62, N = Math.round(W / 0.42), under = 0.42;
  const quad = (c: THREE.Color, p: number[][]) => { for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) { for (const q of [i, j, k]) { pos.push(...p[q]); col.push(c.r, c.g, c.b); } for (const q of [k, j, i]) { pos.push(p[q][0], p[q][1] - 0.012, p[q][2] - 0.004); col.push(c.r * under, c.g * under, c.b * under); } } };
  for (let i = 0; i < n; i++) { const x0 = -len / 2 + i * bay + 0.18;
    for (let k = 0; k < N; k++) { const c = k % 2 ? b : a, u = x0 + (k / N) * W, v = x0 + ((k + 1) / N) * W, m = (u + v) / 2;
      quad(c, [[u, H, 0.02], [u, H * 0.42, D * 0.52], [v, H * 0.42, D * 0.52], [v, H, 0.02]]); quad(c, [[u, H * 0.42, D * 0.52], [u, 0, D], [v, 0, D], [v, H * 0.42, D * 0.52]]); // the cloth sags a little
      quad(c, [[u, 0, D], [u, -0.16, D + 0.02], [m, -0.25, D + 0.02], [m, 0, D]]); quad(c, [[m, 0, D], [m, -0.25, D + 0.02], [v, -0.16, D + 0.02], [v, 0, D]]); }
    for (const x of [x0, x0 + W]) quad(a, [[x, H, 0.02], [x, 0, 0.02], [x, 0, D], [x, H * 0.42, D * 0.52]]); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.computeVertexNormals(); return g;
}

const JOINERY = [0x243a30, 0x25282d, 0x4b211d, 0x22324a, 0x4d3a28]; // shopfront paint: bottle green, charcoal, oxblood, navy, walnut
/** What a shop has in its windows, by its sign. */
const stock = (sign: string): Pic => (/bak|caf|coffee|pizza|deli|bar$/i.test(sign) ? "food" : /book|library|game/i.test(sign) ? "books" : /floral|florist|yoga|barber/i.test(sign) ? "plants" : /tech|bank/i.test(sign) ? "office" : "goods");
/** A timber shopfront along one street face (middle x, z on the lot's line, facing ry, len m long): display windows either side of a glazed door, on a stone base, under a fascia. Returns the panes (they can be smashed). */
export function shopfront<R>(put: (...a: Parameters<Put>) => R, x: number, z: number, ry: number, len: number, sign: string, k: number, deep = 0.42): R[] { // deep: how far back it is built (a shop standing forward of its building's wall gets a flat roof and a parapet behind its sign)
  const J = joiner(put).at(x, z, ry), c = JOINERY[k % 5], n = Math.max(1, Math.round(len / 10.5)), bay = len / n, panes: R[] = [], win = (bay - 0.6 - 1.5 - 0.96) / 2;
  J.box(c, 0, 0.07 - deep / 2, 0.15, 3.24, len - 0.5, deep); if (deep > 1) { J.box(BRICK[0], 0, 0.02, 3.3, 4.5, len - 0.3, 0.3); J.box(STONE, 0, 0.02, 4.5, 4.62, len - 0.2, 0.42); J.box(0x4a4d50, 0, 0.07 - deep / 2, 3.24, 3.34, len - 0.3, deep); } J.box(c, 0, 0.12, 2.76, 3.2, len - 0.4, 0.14); J.box(WHITE, 0, 0.14, 3.2, 3.3, len - 0.3, 0.34);
  for (let i = 0; i < n; i++) { const o = -len / 2 + (i + 0.5) * bay, u = 0.75 + 0.24 + win / 2;
    for (const s of [-1, 1]) { panes.push(J.pic(stock(sign), o + s * u, 1.68, 0.085, win, 2.1) as R); J.box(STONE, o + s * u, 0.02, 0.15, 0.6, win + 0.02, 0.3); J.box(c, o + s * u, 0.1, 2.16, 2.21, win, 0.05); J.box(c, o + s * u, 0.1, 0.63, 2.73, 0.05, 0.05); for (const e of [0.87, 0.99 + win + 0.12]) J.box(c, o + s * e, 0.08, 0.15, 2.76, 0.24, 0.16); }
    panes.push(J.pic("shopdoor", o, 1.44, 0.085, 1.5, 2.56) as R); J.box(STONE, o, 0.12, 0.15, 0.17, 1.6, 0.5); }
  return panes;
}

/** The wall between the corner piers, as shares of the lot's side: [its middle, its width]. By the side's turn from the front (1 right, 2 back, 3 left). */
export const WALL = { small: { 1: [0.075, 0.684], 2: [0, 0.8], 3: [-0.075, 0.684] }, large: { 1: [0, 0.96], 2: [0, 0.96], 3: [0, 0.96] } } as const; // (the small one's upper floors stand 2 m back at the front, so its side walls start later; measured from the kit's brick)
/** Rows of sash windows on a building's blank wall above the shops (the lot's side: its middle x, z, facing ry), up to h, centred on the wall there is; small ones under the roof when there's room. */
export function upper(put: Put, x: number, z: number, ry: number, len: number, h: number, [mid, width]: readonly [number, number] = [0, 0.96]) {
  const J = joiner(put).at(x, z, ry), W = len * width, n = Math.max(2, Math.round(W / 2.7)); let y = 5.9;
  const row = (w: number, wh: number, yy: number) => { for (let i = 0; i < n; i++) J.sash(len * mid + ((i + 0.5) / n - 0.5) * W, yy, 0, w, wh); };
  for (; y < h - 1.3; y += 3.1) row(1.2, 1.9, y);
  if (h - (y - 2.15) > 2.1) row(0.8, 1.0, y - 0.55);
}

/** A detached house on its lot (front: its street side's middle, facing ry; gw wide, gd deep): two storeys with a gable roof and
 *  shutters, a porch at the door, a garage beside it in line with the drive. k varies walls, roof, dormers, porch. */
export function house(put: Put, cx: number, cz: number, ry: number, gw: number, gd: number, y: number, k: number) {
  const J = joiner(put).at(cx, cz, ry), brick = k % 3 === 0, wall = brick ? BRICK[k % 2 ? 0 : 2] : SIDING[k % SIDING.length], tile = SHINGLE[k % SHINGLE.length], shut = [0x23303a, 0x2c3f33, 0x3a2320, 0x26282c][k % 4], W = gw - 2.7, u0 = -1.35, H = 5.3, f = gd / 2, wings = 3.0;
  J.box(wall, u0, 0, y, y + H, W, gd - 0.2); J.box(STONE, u0, 0, y, y + 0.42, W + 0.1, gd - 0.1); J.gable(wall, tile, u0, 0, y + H, W, gd - 0.2, 2.1); J.box(WHITE, u0, 0, y + H - 0.24, y + H, W + 0.16, gd - 0.04);
  if (!brick) for (const a of [-1, 1]) for (const b of [-1, 1]) J.box(WHITE, u0 + (a * W) / 2, b * (f - 0.1), y + 0.42, y + H - 0.24, 0.16, 0.16); // corner boards
  const gu = gw / 2 - 1.35, gdp = gd - 1.6; J.box(wall, gu, -0.3, y, y + wings, 2.7, gdp); J.gable(wall, tile, gu, -0.3, y + wings, 2.7, gdp, 1.0, true); // the garage, gable to the street
  J.pic("garage", gu, y + 1.12, -0.3 + gdp / 2 + 0.05, 2.2, 2.2); J.box(WHITE, gu, -0.3 + gdp / 2 + 0.03, y + 2.24, y + 2.42, 2.5, 0.12); for (const s of [-1, 1]) J.box(WHITE, gu + s * 1.18, -0.3 + gdp / 2 + 0.03, y, y + 2.3, 0.14, 0.1);
  const front = f - 0.1, cols = W > 4.8 ? [-1.95, 0, 1.95] : [-1.5, 0, 1.5];
  for (const [i, u] of cols.entries()) for (const yy of [1.65, 4.05]) { if (i === 1 && yy < 2) continue; J.sash(u0 + u, y + yy, front, 0.86, yy < 2 ? 1.6 : 1.42); for (const s of [-1, 1]) J.box(shut, u0 + u + s * 0.62, front + 0.04, y + yy - 0.74, y + yy + 0.74, 0.3, 0.07); }
  J.pic("front", u0, y + 1.42, front + 0.04, 1.04, 2.1); for (const s of [-1, 1]) J.box(WHITE, u0 + s * 0.6, front + 0.03, y + 0.35, y + 2.6, 0.16, 0.12);
  for (const yy of [1.65, 4.05]) { for (const v of [-1.6, 1.4]) { J.sash(u0 - W / 2, y + yy, v, 0.86, 1.4, -Math.PI / 2); if (yy > 2) J.sash(u0 + W / 2, y + yy, v, 0.86, 1.4, Math.PI / 2); } for (const u of cols) J.sash(u0 + u, y + yy, -front, 0.86, 1.4, Math.PI); }
  // the porch: steps, a floor, slim posts, a little roof (its whole width on every other house)
  const wide = k % 2 === 1, pw = wide ? W : 2.0, ph = 2.78; J.box(STONE, u0, front + 0.62, y, y + 0.35, pw, 1.24); J.box(STONE, u0, front + 1.38, y, y + 0.18, 1.5, 0.34);
  for (const u of wide ? [-W / 2 + 0.15, -0.85, 0.85, W / 2 - 0.15] : [-0.85, 0.85]) J.geo(new THREE.CylinderGeometry(0.065, 0.08, ph - 0.35, 8), WHITE, u0 + u, y + 0.35 + (ph - 0.35) / 2, front + 1.1);
  J.box(WHITE, u0, front + 0.62, y + ph, y + ph + 0.18, pw + 0.16, 1.4); if (wide) { const [a, l] = [0.42, 1.5]; J.geo(new THREE.BoxGeometry(W + 0.3, 0.08, l).rotateX(a), tile, u0, y + ph + 0.48, front + 0.62); for (const s of [-1, 1]) { J.box(WHITE, u0 + s * (W / 4 + 0.35), front + 1.12, y + 1.02, y + 1.09, W / 2 - 1.0, 0.06); for (let i = 0; i < 5; i++) J.box(WHITE, u0 + s * (1.05 + (i * (W / 2 - 1.25)) / 4), front + 1.12, y + 0.35, y + 1.02, 0.035, 0.035); } } else J.gable(WHITE, tile, u0, front + 0.6, y + ph + 0.16, 2.0, 1.4, 0.6, true);
  // the chimney, and dormers on some
  J.box(BRICK[0], u0 - W / 2 - 0.02, -0.6, y, y + H + 2.7, 0.55, 0.9); J.box(STONE, u0 - W / 2 - 0.02, -0.6, y + H + 2.7, y + H + 2.82, 0.7, 1.05);
  if (k % 4 < 2) for (const u of [-1.2, 1.2]) { J.box(wall, u0 + u, f - 1.7, y + H + 0.2, y + H + 1.55, 1.0, 1.5); J.gable(wall, tile, u0 + u, f - 1.75, y + H + 1.55, 1.0, 1.6, 0.42, true); J.sash(u0 + u, y + H + 1.0, f - 0.95, 0.62, 0.82); }
  J.geo(new THREE.CylinderGeometry(0.07, 0.05, 0.2, 6), IRON, u0 + 0.86, y + 2.0, front + 0.14); // the porch lamp
}
