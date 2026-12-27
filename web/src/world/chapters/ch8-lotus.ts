import * as THREE from "three";
import type { put as Put } from "../engine/build";

// Lotus on the town pond (code-made: neither nature kit has a water plant): leaves lying on the water in drifts by the bank, some
// standing on their stems, a few flowers. All in the town's one vertex-coloured mesh: no draw call of their own.
type V = [number, number, number];
const hash = (n: number) => { const v = Math.sin(n * 127.1 + 3.3) * 43758.5; return v - Math.floor(v); };
function mesh(tris: [V, V, V][], colour: (p: V, k: number) => number, both = false): THREE.BufferGeometry {
  const all = both ? tris.flatMap(([a, b, c]): [V, V, V][] => [[a, b, c], [a, c, b]]) : tris, g = new THREE.BufferGeometry(), c = new THREE.Color();
  g.setAttribute("position", new THREE.Float32BufferAttribute(all.flat(2), 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(all.length * 6), 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(all.flat().flatMap((p, k) => c.setHex(colour(p, k)).toArray()), 3)); g.computeVertexNormals(); return g;
}
/** A round leaf with its notch, r wide, its rim lifted by `cup`; paler round the stem, some browning at the rim. */
function leaf(r: number, cup: number, seed: number): THREE.BufferGeometry {
  const n = 18, at = (k: number, f: number): V => { const a = 0.14 + (k / n) * (Math.PI * 2 - 0.28), q = r * f * (1 + (f === 1 ? 0.05 * Math.sin(a * 5 + seed) : 0)); return [Math.cos(a) * q, cup * f * f + (f === 1 ? 0.012 * Math.sin(a * 3 + seed) + 0.01 : 0), Math.sin(a) * q]; };
  const tris: [V, V, V][] = []; for (let k = 0; k < n; k++) { const c: V = [0, 0, 0], a = at(k, 0.55), b = at(k + 1, 0.55), d = at(k, 1), e = at(k + 1, 1); tris.push([c, b, a], [a, b, e], [a, e, d]); }
  const rim = hash(seed) < 0.25 ? 0x8a7a35 : 0x5f8a3c, mid = hash(seed + 9) < 0.5 ? 0x3c6a2e : 0x47763a;
  return mesh(tris, ([x, , z]) => { const f = Math.hypot(x, z) / r; return f < 0.2 ? 0x9fba6a : f < 0.8 ? mid : rim; }, cup > 0.02);
}
/** A flower: two rings of petals, white at the heart, pink at the tips. */
function flower(s: number, seed: number): THREE.BufferGeometry {
  const tris: [V, V, V][] = [], tip = new Set<number>();
  for (const [n, out, up, off] of [[8, 0.2, 0.09, 0], [7, 0.13, 0.17, 0.4]] as const) for (let k = 0; k < n; k++) {
    const a = off + seed + (k / n) * Math.PI * 2, p = (r: number, y: number, w: number): V => [(Math.cos(a) * r - Math.sin(a) * w) * s, y * s, (Math.sin(a) * r + Math.cos(a) * w) * s], b = p(0.01, 0, 0), l = p(out * 0.6, up * 0.45, -0.05), m = p(out * 0.6, up * 0.45, 0.05), t = p(out, up, 0);
    tris.push([b, m, l], [l, m, t]);
  }
  for (let k = 0; k < tris.length * 6; k++) { const q = k % 12; if (q === 8 || q === 10) tip.add(k); }
  return mesh(tris, (_p, k) => (tip.has(k) ? 0xe67fa6 : k % 12 < 6 && k % 3 === 0 ? 0xfff4ec : 0xf7cdd9), true);
}
/** Drifts of it along the bank of the water `w`, clear of the ducks' rounds, the jetty (at x = clear) and where you feed them. */
export function lotus(put: typeof Put, w: { x: number; z: number; rx: number; rz: number; y: number }, clear: number, lite: boolean): [number, number, number][] {
  const laid: [number, number, number][] = [];
  for (const [d, [mid, wide, n, far]] of ([[Math.PI, 0.42, 26, 3], [0.05, 0.5, 24, 2.8], [-2.1, 0.22, 13, 1.1], [-0.95, 0.2, 12, 1.1], [2.35, 0.16, 9, 1]] as const).entries()) for (let k = 0; k < (lite ? n * 0.6 : n) * 2; k++) {
    const s = d * 100 + k, t = mid + (hash(s) + hash(s + 0.5) - 1) * wide, o = 0.4 + hash(s + 0.2) * far, r = 0.17 + hash(s + 0.7) ** 1.5 * 0.27, x = w.x + Math.cos(t) * (w.rx - o), z = w.z + Math.sin(t) * (w.rz - o), ry = hash(s + 0.9) * 6.3;
    if (laid.length > 90 || laid.some(([a, b, c]) => Math.hypot(a - x, b - z) < (c + r) * 0.86) || (z > w.z && (Math.abs(x - clear) < 2.4 || Math.abs(x - w.x) < 3))) continue; laid.push([x, z, r]);
    const stands = k % 6 === 2, h = 0.18 + hash(s + 1.3) * 0.3;
    if (stands) { put("vc", leaf(r * 0.95, 0.1, s), x, w.y + h, z, ry, 0.12); put("vc", mesh(stem(h + 0.3), () => 0x55753a), x, w.y - 0.3, z); }
    else put("vc", leaf(r, 0, s), x, w.y + 0.022 + (k % 3) * 0.003, z, ry);
    if (k % 7 === 4) { const up = 0.08 + hash(s + 2) * 0.28; put("vc", flower(0.9 + hash(s + 3) * 0.4, s), x + 0.08, w.y + up, z + 0.05); put("vc", mesh(stem(up + 0.3), () => 0x55753a), x + 0.08, w.y - 0.3, z + 0.05); }
  }
  return laid;
}
const stem = (h: number): [V, V, V][] => [0, 1, 2].flatMap((k): [V, V, V][] => { const p = (q: number, y: number): V => [Math.cos((q * Math.PI * 2) / 3) * 0.013, y, Math.sin((q * Math.PI * 2) / 3) * 0.013], a = p(k, 0), b = p(k + 1, 0), c = p(k + 1, h), d = p(k, h); return [[a, c, b], [a, d, c]]; });
