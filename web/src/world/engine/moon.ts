import * as THREE from "three";

// The moon as you see it from the north, three days before full: the dark seas where they are, craters that throw shadows along the
// edge of the light, the bright rays round the young ones. Worked out once, into a small picture; the sky (engine/sky.ts) draws it.

const SEAS: [number, number, number, number, number][] = [ // x (right), y (up), half width, half height, how dark
  [-0.26, 0.5, 0.29, 0.25, 1], [0.27, 0.45, 0.17, 0.16, 0.95], [0.44, 0.16, 0.24, 0.17, 1], [0.8, 0.28, 0.075, 0.11, 1], [0.73, -0.1, 0.12, 0.19, 0.8], [0.52, -0.26, 0.095, 0.1, 0.8],
  [-0.66, 0.22, 0.2, 0.44, 0.85], [-0.42, 0.02, 0.24, 0.17, 0.7], [-0.58, -0.4, 0.11, 0.1, 0.95], [-0.24, -0.34, 0.24, 0.17, 0.8], [0.03, 0.17, 0.1, 0.07, 0.7], [-0.1, 0.83, 0.46, 0.05, 0.6], [0.24, 0.78, 0.26, 0.045, 0.5], [-0.35, -0.13, 0.13, 0.1, 0.7],
];
const RAYED: [number, number, number, number][] = [[-0.13, -0.68, 0.045, 1.1], [-0.33, 0.17, 0.045, 0.34], [-0.6, 0.14, 0.02, 0.2], [-0.68, 0.4, 0.022, 0.16], [0.62, 0.27, 0.016, 0.14], [0.83, -0.16, 0.03, 0.2]]; // Tycho, Copernicus, Kepler, Aristarchus, Proclus, Langrenus: x, y, radius, how far the rays run
const SUN = new THREE.Vector3(Math.sin(0.85), 0.12, Math.cos(0.85)).normalize(); // from the right, a little behind you
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = step(0, 1, x - i), v = step(0, 1, y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const rough = (x: number, y: number) => noise(x, y) * 0.5 + noise(x * 2.1 + 7, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 3) * 0.2;

let made: THREE.DataTexture | null = null;
/** The disc in a square picture, up is up; stored as square roots (the shader squares it). */
export function moonTexture(n = 256): THREE.DataTexture {
  if (made) return made;
  const pits: [number, number, number, number][] = RAYED.map(([x, y, r]) => [x, y, Math.sqrt(1 - x * x - y * y), r]);
  for (let i = 1; pits.length < 230 && i < 900; i++) { // small ones everywhere, few big ones, hardly any in the seas; a sphere's worth, so they flatten toward the edge
    const z = 0.12 + 0.88 * hash(i, 1), a = hash(i, 2) * Math.PI * 2, s = Math.sqrt(1 - z * z), x = Math.cos(a) * s, y = Math.sin(a) * s;
    if (SEAS.some(([sx, sy, w, h]) => Math.hypot((x - sx) / w, (y - sy) / h) < 1) && hash(i, 3) > 0.12) continue;
    pits.push([x, y, z, 0.013 + 0.055 * hash(i, 4) ** 4 + (y < -0.2 ? 0.008 : 0)]);
  }
  const high = new Float32Array(n * n), glow = new Float32Array(n * n), at = (i: number) => ((i + 0.5) / n) * 2 - 1, out = new Uint8Array(n * n * 4);
  const ball = (i: number, j: number) => { let x = at(i), y = at(j); const r = Math.hypot(x, y); if (r > 0.985) { x *= 0.985 / r; y *= 0.985 / r; } return [x, y, Math.sqrt(1 - x * x - y * y)]; }; // (past the edge: the edge's own colour, so the small copies stay clean)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const [x, y, z] = ball(i, j), k = j * n + i; let h = rough(x * 14, y * 14) * 0.012;
    for (const [px, py, pz, r] of pits) { const d = Math.sqrt((x - px) ** 2 + (y - py) ** 2 + (z - pz) ** 2) / r; if (d < 1.6) h += r * (d < 1 ? -0.34 + 0.5 * d * d : 0.16 * (1 - step(1, 1.6, d))); }
    high[k] = h;
    for (const [px, py, r, far] of RAYED) { const dx = x - px, dy = y - py, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx); if (d > far) continue; const streak = step(0.52, 0.85, noise(a * 5.5 + px * 40, 3) * 0.75 + noise(a * 13, d * 5) * 0.25); glow[k] += (1 - d / far) ** 1.6 * (0.2 + 0.8 * streak) * step(r, r * 1.5, d) * 0.5 + 0.25 * step(r * 3, r, d); }
  }
  const N = new THREE.Vector3(); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const [x, y, z] = ball(i, j), k = j * n + i, l = high[j * n + Math.max(0, i - 1)], r = high[j * n + Math.min(n - 1, i + 1)], d = high[Math.max(0, j - 1) * n + i], u = high[Math.min(n - 1, j + 1) * n + i];
    N.set(x - (r - l) * n * 0.25, y - (u - d) * n * 0.25, z).normalize();
    const mu = Math.max(0, N.dot(SUN)), lit = Math.min(1, (1.75 * mu) / (mu + z + 0.12)); // (dust shines back the way the light came: bright right to the edge, no soft ball's shading)
    let sea = 0; const wx = (rough(x * 5 + 9, y * 5) - 0.5) * 0.22, wy = (rough(x * 5, y * 5 + 4) - 0.5) * 0.22; for (const [sx, sy, w, h, dark] of SEAS) sea = Math.max(sea, dark * (1 - step(0.72, 1.12, Math.hypot((x + wx - sx) / w, (y + wy - sy) / h))));
    const pale = Math.min(1, (0.72 + 0.2 * rough(x * 9, y * 9)) * (1 - 0.62 * sea) + glow[k] * (1 - 0.35 * sea) * 0.6), c = pale * lit + 0.004;
    [c * (1 - 0.02 * sea), c * (0.975 - 0.005 * sea), c * (0.93 + 0.05 * sea), 1].forEach((v, q) => (out[k * 4 + q] = Math.round(255 * (q < 3 ? Math.sqrt(Math.min(1, v)) : 1))));
  }
  made = new THREE.DataTexture(out, n, n, THREE.RGBAFormat); made.magFilter = THREE.LinearFilter; made.minFilter = THREE.LinearMipmapLinearFilter; made.generateMipmaps = true; made.needsUpdate = true;
  return made;
}
