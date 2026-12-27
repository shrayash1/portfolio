import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// A mallard on the water (code-made: none of the kits has a duck): rings of points drawn along the body, the neck and the
// bill, coloured by where they are. It faces +z, 0.62 m long, the waterline at y = 0. One mesh, vertex colours.

type Ring = readonly [z: number, y: number, rx: number, r: number]; // the ring's middle, half its width, half its height (or its length, on the neck)
type Paint = (x: number, y: number, z: number) => number;
const col = new THREE.Color(), hash = (a: number, b: number) => { const s = Math.sin(a * 12.99 + b * 78.23) * 43758.5; return s - Math.floor(s); };

/** A skin over rings, smoothed between them. up: the rings lie flat (a neck), else they stand across z (a body). */
function loft(rings: readonly Ring[], n: number, seg: number, up: boolean, paint: Paint): THREE.BufferGeometry {
  const at = (k: number) => new THREE.SplineCurve(rings.map((r) => new THREE.Vector2(r[k], 0))).getPoints(n).map((p) => p.x), [Z, Y, RX, R] = [0, 1, 2, 3].map(at);
  const pos: number[] = [], c: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j < seg; j++) {
    const a = (j / seg) * Math.PI * 2, x = Math.cos(a) * Math.max(RX[i], 1e-3), s = Math.sin(a) * Math.max(R[i], 1e-3), y = Y[i] + (up ? 0 : s), z = Z[i] + (up ? s : 0);
    pos.push(x, y, z); col.setHex(paint(x, y, z)); const k = 0.93 + 0.14 * hash(i * 1.7, j * 3.1); c.push(col.r * k, col.g * k, col.b * k);
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + ((j + 1) % seg), d = a + seg, e = b + seg; if (up) idx.push(a, d, b, b, d, e); else idx.push(a, b, d, b, e, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** The drake (green head, white collar, chestnut breast, pale flanks) or the hen (mottled brown). */
export function duckGeo(hen: boolean): THREE.BufferGeometry {
  const mottle = (x: number, y: number, z: number) => [0x8d6d4a, 0x6b4e33, 0xa88a62, 0x553c27][Math.floor(hash(Math.round(x * 55), Math.round(y * 60) + Math.round(z * 48) * 7) * 4)];
  const body: Paint = (x, y, z) => hen ? mottle(x, y, z) : z < -0.27 ? 0xd9d4c8 : z < -0.19 ? 0x1b1a1a : z > 0.13 ? 0x5e3422 : y > 0.115 ? 0x74695c : 0xb7b3a9;
  const neck: Paint = (x, y, z) => hen ? (y > 0.285 && y < 0.3 ? 0x3c2a1c : mottle(x, y, z)) : y < 0.15 ? 0x5e3422 : y < 0.172 ? 0xe8e4da : y > 0.3 ? 0x17452f : 0x1d5c3b;
  const wing: Paint = (x, y, z) => { const t = z < -0.13 && z > -0.2 && y < 0.115; return t ? (z > -0.143 || z < -0.187 ? 0xe4e0d6 : 0x2b4c9b) : hen ? mottle(x, y, z) : z < -0.2 ? 0x4c433a : 0x8a8073; }; // the blue flash with its white edges
  const parts = [
    loft([[-0.33, 0.135, 0.008, 0.006], [-0.27, 0.105, 0.05, 0.02], [-0.2, 0.07, 0.088, 0.055], [-0.1, 0.05, 0.12, 0.085], [0, 0.045, 0.132, 0.098], [0.1, 0.05, 0.126, 0.1], [0.18, 0.06, 0.104, 0.092], [0.235, 0.07, 0.068, 0.066], [0.27, 0.075, 0.012, 0.012]], 22, 16, false, body),
    loft([[0.15, 0.06, 0.075, 0.07], [0.185, 0.12, 0.055, 0.055], [0.2, 0.165, 0.042, 0.044], [0.205, 0.205, 0.038, 0.042], [0.214, 0.24, 0.044, 0.055], [0.226, 0.272, 0.05, 0.066], [0.226, 0.302, 0.045, 0.06], [0.216, 0.326, 0.028, 0.038], [0.212, 0.336, 0.002, 0.003]], 18, 14, true, neck),
    loft([[0.268, 0.276, 0.024, 0.021], [0.3, 0.27, 0.021, 0.014], [0.33, 0.263, 0.024, 0.008], [0.355, 0.26, 0.021, 0.006], [0.364, 0.26, 0.004, 0.002]], 6, 8, false, () => (hen ? 0xa8682f : 0xc7a43c)),
  ];
  for (const s of [-1, 1]) {
    parts.push(loft([[-0.27, 0.125, 0.004, 0.004], [-0.22, 0.115, 0.017, 0.022], [-0.12, 0.1, 0.03, 0.045], [-0.01, 0.09, 0.034, 0.056], [0.08, 0.085, 0.028, 0.05], [0.125, 0.085, 0.004, 0.008]], 14, 8, false, wing).rotateY(s * 0.1).translate(s * 0.092, 0, 0)); // folded, the tips crossing over the tail
    const eye = new THREE.SphereGeometry(0.0075, 6, 5).translate(s * 0.046, 0.288, 0.245).deleteAttribute("uv"); eye.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(eye.getAttribute("position").count * 3).fill(0.004), 3)); parts.push(eye);
  }
  return mergeGeometries(parts)!;
}
