import * as THREE from "three";
import { put, tint } from "./build";
import { canvasTexture } from "./kit";
import { BRICK } from "./surface";

// Newari temple parts: code-made, because no kit has a tiered Nepali roof. Draws into the "vc", "roof" and "gold" buckets.
const BOX = new THREE.BoxGeometry(1, 1, 1), WOOD = 0x4a2a18;

/** Clay tiles: half-round ribs running down the slope, lapped every row. */
export function tiles(color = 0xb0785c) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.92, side: THREE.DoubleSide });
  if (typeof document === "undefined") return m;
  const t = canvasTexture(256, 256, (c) => {
    for (let r = 0; r < 4; r++) for (let k = 0; k < 8; k++) {
      const g = c.createLinearGradient(k * 32, 0, k * 32 + 32, 0), n = ((k * 37 + r * 61) % 17) / 17, s = 150 + 70 * n;
      g.addColorStop(0, "#2c1a14"); g.addColorStop(0.3, `rgb(${s},${s * 0.86},${s * 0.8})`); g.addColorStop(0.6, `rgb(${s * 0.82},${s * 0.7},${s * 0.64})`); g.addColorStop(1, "#24150f"); c.fillStyle = g; c.fillRect(k * 32, r * 64, 32, 64);
      c.fillStyle = "rgba(20,10,8,.6)"; c.fillRect(k * 32, r * 64 + 58, 32, 6);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; m.map = m.bumpMap = t; m.bumpScale = 2; return m;
}

/** A hipped roof with a hollow sweep and lifted corners: half sizes at the eave (hx, hz) and at the top (tx, tz), its eave at y 0. */
export function tiledRoof(hx: number, hz: number, h: number, tx: number, tz: number, lift = 0.35, rows = 5, cols = 6) {
  const pos: number[] = [], uv: number[] = [];
  for (let side = 0; side < 4; side++) {
    const at = (i: number, j: number) => { // j: up the slope, i: along the eave
      const t = j / rows, k = (i / cols) * 2 - 1, X = THREE.MathUtils.lerp(hx, tx, t), Z = THREE.MathUtils.lerp(hz, tz, t), y = h * t ** 1.5 + lift * k ** 4 * (1 - t) ** 3;
      return side === 0 ? [k * X, y, Z, k * X] : side === 1 ? [X, y, -k * Z, k * Z] : side === 2 ? [-k * X, y, -Z, k * X] : [-X, y, k * Z, k * Z];
    };
    const run = Math.hypot(h, side % 2 ? hx - tx : hz - tz);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const p = at(i + a, j + b); pos.push(p[0], p[1], p[2]); uv.push(p[3] / 1.6, ((j + b) / rows) * run / 1.6); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}

/** A tiered temple at (x, z) on ground y, `s` its scale (1: about 21 m to the finial's tip), on a stepped brick plinth. */
export function pagoda(x: number, z: number, y = 0, s = 1, tiers = 3, at = "") {
  const v = (geo: THREE.BufferGeometry, color: number, px: number, py: number, pz: number, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => put("vc" + at, tint(geo, color), x + px * s, y + py * s, z + pz * s, ry, rx, rz, sx * s, sy * s, sz * s);
  for (let i = 0; i < 4; i++) { const w = 12.5 - i * 1.7; v(BOX, BRICK[0], 0, 0.35 + i * 0.7, 0, 0, 0, 0, w, 0.7, w); v(BOX, 0xa39a8a, 0, 0.67 + i * 0.7, 0, 0, 0, 0, w + 0.14, 0.1, w + 0.14); }
  for (let i = 0; i < 8; i++) v(BOX, 0x9a9184, 0, 0.175 * (i + 1), 7.6 - i * 0.43, 0, 0, 0, 2.6, 0.35 * (i + 1), 0.43); // the steps up the front
  let base = 2.8;
  for (let t = 0; t < tiers; t++) {
    const w = [5.6, 3.9, 2.5, 1.7][t], h = [3.6, 2.3, 1.7, 1.3][t], e = w / 2 + [2.5, 1.9, 1.4, 1][t], rh = [2.1, 1.7, 2.1, 1.6][t] * (t === tiers - 1 ? 1.25 : 1), top = base + h;
    v(BOX, BRICK[0], 0, base + h / 2, 0, 0, 0, 0, w, h, w);
    v(BOX, WOOD, 0, top - 0.12, 0, 0, 0, 0, w + 0.3, 0.24, w + 0.3); v(BOX, 0x6a3c22, 0, base + 0.1, 0, 0, 0, 0, w + 0.24, 0.2, w + 0.24);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2, sn = Math.sin(a), cs = Math.cos(a), f = (u: number, d: number): [number, number] => [cs * u + sn * d, -sn * u + cs * d];
      for (const u of t ? [-w * 0.27, w * 0.27] : [-w * 0.31, 0, w * 0.31]) { // carved wooden windows, and a door in the middle below
        const door = !t && u === 0, [px, pz] = f(u, w / 2 + 0.05), hh = door ? 2.5 : h * 0.42, py = door ? base + 1.35 : base + h * 0.5;
        v(BOX, WOOD, px, py, pz, a, 0, 0, (door ? 1.5 : w * 0.2) + 0.25, hh + 0.25, 0.14); v(BOX, 0x1a100c, px + sn * 0.05, py, pz + cs * 0.05, a, 0, 0, door ? 1.1 : w * 0.17, hh - 0.1, 0.1);
      }
      const n = [7, 5, 4, 3][t]; for (let i = 0; i < n; i++) { // the struts that carry the eave
        const [px, pz] = f(((i + 0.5) / n - 0.5) * (w + 0.2), w / 2 + (e - w / 2) * 0.42), L = (e - w / 2) * 1.12;
        const g = BOX.clone().scale(0.13, L, 0.16).rotateX(0.86); put("vc" + at, tint(g, i % 2 ? 0x7a3a24 : WOOD), x + px * s, y + (top - (e - w / 2) * 0.22) * s, z + pz * s, a, 0, 0, s, s, s);
      }
      const [vx, vz] = f(0, e - 0.04); v(BOX, 0x9a2a22, vx, top + 0.02, vz, a, 0, 0, e * 2 - 0.5, 0.26, 0.03); // the red cloth under the eave
    }
    const next = t === tiers - 1 ? 0.3 : [3.9, 2.5, 1.7][t] / 2 + 0.1;
    put("roof" + at, tiledRoof(e, e, rh, next, next), x, y + (top + 0.1) * s, z, 0, 0, 0, s, s, s);
    v(BOX, 0x3a2116, 0, top + 0.12, 0, 0, 0, 0, e * 2 - 0.35, 0.06, e * 2 - 0.35); // boards under the tiles
    base = top + rh * 0.93;
  }
  const g = (geo: THREE.BufferGeometry, py: number) => put("gold" + at, geo, x, y + (base + py) * s, z, 0, 0, 0, s, s, s); // the gilded finial
  g(new THREE.CylinderGeometry(0.28, 0.62, 0.4, 14), 0.2); g(new THREE.SphereGeometry(0.42, 14, 10), 0.72); for (let i = 0; i < 5; i++) g(new THREE.CylinderGeometry(0.3 - i * 0.05, 0.34 - i * 0.05, 0.13, 12), 1.15 + i * 0.17); g(new THREE.ConeGeometry(0.1, 1.1, 10), 2.4);
}
