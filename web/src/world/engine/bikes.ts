import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rbox, tint } from "./build";

// Two-wheelers, code-made: no kit has one. Front = -z, wheels on the ground at y 0, each one geometry with vertex colours (one draw call).
type P = [number, number, number];

/** Rubber and seats matt, bare metal metallic, paint glossy: told apart by the vertex colour. */
export function bikeMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0 });
  m.onBeforeCompile = (sh) => { // (instances: each has its own paint, on the parts left pure white)
    sh.vertexShader = sh.vertexShader.replace("#include <color_vertex>", "#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n  if (min(color.r, min(color.g, color.b)) < .99) vColor = color;\n#endif");
    sh.fragmentShader = sh.fragmentShader.replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
  float hi = max(vColor.r, max(vColor.g, vColor.b)), grey = 1. - smoothstep(.05, .3, (hi - min(vColor.r, min(vColor.g, vColor.b))) / max(hi, .001));
  roughnessFactor = mix(.85, roughnessFactor, smoothstep(.0098, .014, hi)); metalnessFactor = grey * smoothstep(.04, .12, hi) * (1. - smoothstep(.45, .6, hi)) * .75;`);
  };
  return m;
}

/** The workbench: parts gathered in one colour each, and a round bar from a to b. */
function shop() {
  const parts: THREE.BufferGeometry[] = [], add = (g: THREE.BufferGeometry, hex: number) => { parts.push(tint(g, hex).deleteAttribute("uv")); };
  const bar = (a: P, b: P, r: number, hex: number, sides = 7, r2 = r) => { const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p); add(new THREE.CylinderGeometry(r2, r, d.length(), sides, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate(p.x + d.x / 2, p.y + d.y / 2, p.z + d.z / 2), hex); };
  const pipe = (pts: P[], r: number, hex: number, n = 16, sides = 7) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, sides), hex);
  return { parts, add, bar, pipe };
}

/** A smooth body through cross-sections [z, y, half width, half height]; p: 2 an ellipse, higher squarer. */
function loft(rings: [number, number, number, number][], p = 2.6, n = 18): THREE.BufferGeometry {
  const all = [[rings[0][0], rings[0][1], 1e-4, 1e-4], ...rings, [rings.at(-1)![0], rings.at(-1)![1], 1e-4, 1e-4]], at: number[] = [], idx: number[] = [], pw = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / p);
  all.forEach(([z, y, w, h], i) => { for (let j = 0; j < n; j++) { const t = (j / n) * Math.PI * 2; at.push(pw(Math.cos(t)) * w, y + pw(Math.sin(t)) * h, z); if (i) { const a = (i - 1) * n + j, b = (i - 1) * n + ((j + 1) % n); idx.push(a, b, a + n, b, b + n, a + n); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** A 150 cc commuter motorcycle, the kind parked outside every Nepali campus; the seat is 0.88 m up at z 0.25. */
export function motorbikeGeometry(paint: number, parked = true): THREE.BufferGeometry {
  const { parts, add, bar, pipe } = shop(), R = 0.32, FZ = -0.68, RZ = 0.66, black = 0x141517, plastic = 0x222428, alloy = 0x6a6e74, steel = 0x9a9fa6;
  const arc = (r: number, t: number, z: number, hex: number, from: number, len: number, wide: number) => add(new THREE.TorusGeometry(r, t, 5, 18, len).scale(1, 1, wide).rotateZ(from).rotateY(Math.PI / 2).translate(0, R, z), hex);
  const disc = (r: number, w: number, x: number, y: number, z: number, hex: number, n = 18) => add(new THREE.CylinderGeometry(r, r, w, n).rotateZ(Math.PI / 2).translate(x, y, z), hex);
  for (const z of [FZ, RZ]) { // tyre, alloy rim, five split spokes, hub
    add(new THREE.TorusGeometry(R - 0.052, 0.052, 9, 32).scale(1, 1, z < 0 ? 0.92 : 1.12).rotateY(Math.PI / 2).translate(0, R, z), black);
    for (const x of [-0.03, 0.03]) add(new THREE.TorusGeometry(0.217, 0.011, 5, 32).rotateY(Math.PI / 2).translate(x, R, z), alloy);
    add(new THREE.CylinderGeometry(0.217, 0.217, 0.06, 32, 1, true).rotateZ(Math.PI / 2).translate(0, R, z), alloy);
    for (let k = 0; k < 10; k++) { const a = (Math.floor(k / 2) / 5) * Math.PI * 2, b = a + (k % 2 ? 0.17 : -0.17); bar([0, R + Math.sin(a) * 0.04, z + Math.cos(a) * 0.04], [0, R + Math.sin(b) * 0.216, z + Math.cos(b) * 0.216], 0.013, alloy, 5, 0.009); }
    disc(0.05, 0.12, 0, R, z, alloy); disc(0.016, 0.22, 0, R, z, steel, 8);
  }
  add(new THREE.TorusGeometry(0.1, 0.026, 4, 26).scale(1, 1, 0.1).rotateY(Math.PI / 2).translate(0.062, R, FZ), steel); add(rbox(0.045, 0.09, 0.05, 0.012).translate(0.07, R + 0.09, FZ + 0.07), plastic); disc(0.085, 0.07, -0.03, R, RZ, alloy); // front disc and caliper, rear drum
  arc(R + 0.022, 0.022, FZ, paint, 0.75, 1.75, 2.8); arc(R + 0.045, 0.02, RZ, plastic, 1.05, 1.75, 3.2); // mudguards
  for (const s of [-1, 1]) {
    bar([s * 0.085, 0.95, -0.47], [s * 0.085, 0.58, -0.594], 0.017, steel, 10); bar([s * 0.085, 0.62, -0.58], [s * 0.085, R, FZ], 0.024, alloy, 10); bar([s * 0.085, 0.57, -0.6], [s * 0.05, R + 0.335, FZ + 0.02], 0.007, plastic, 5); // fork
    bar([s * 0.07, 0.8, 0.08], [s * 0.1, 0.38, 0.16], 0.017, plastic); bar([s * 0.1, 0.38, 0.16], [s * 0.1, R, RZ + 0.02], 0.02, plastic); bar([s * 0.02, 0.84, -0.42], [s * 0.085, 0.82, 0.12], 0.018, plastic); bar([s * 0.085, 0.8, 0.1], [s * 0.08, 0.82, 0.7], 0.015, plastic); // frame and swingarm
    bar([s * 0.13, 0.75, 0.47], [s * 0.125, 0.36, 0.6], 0.011, steel); // shock and its spring
    const coil: P[] = []; for (let i = 0; i <= 48; i++) { const t = i / 48, a = t * Math.PI * 14; coil.push([s * 0.128 + Math.cos(a) * 0.025, 0.69 - t * 0.24 + Math.sin(a) * 0.008, 0.49 + t * 0.08 + Math.sin(a) * 0.025]); } pipe(coil, 0.0055, 0x8f2d22, 84, 4); bar([s * 0.127, 0.47, 0.563], [s * 0.125, 0.4, 0.587], 0.02, plastic);
    const panel = new THREE.Shape(); panel.moveTo(0.04, 0.8); panel.quadraticCurveTo(0.2, 0.82, 0.4, 0.8); panel.quadraticCurveTo(0.34, 0.66, 0.26, 0.6); panel.quadraticCurveTo(0.14, 0.56, 0.08, 0.62); panel.closePath();
    add(new THREE.ExtrudeGeometry(panel, { depth: 0.012, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 6 }).rotateY(-Math.PI / 2).translate(s * 0.105 + 0.006, 0, 0), paint);
    bar([s * 0.1, 0.4, 0.12], [s * 0.2, 0.36, 0.1], 0.014, black); bar([s * 0.11, 0.42, 0.34], [s * 0.19, 0.42, 0.34], 0.012, black); // footpegs
    bar([s * 0.255, 1.088, -0.355], [s * 0.375, 1.068, -0.28], 0.0185, black, 10); bar([s * 0.225, 1.09, -0.41], [s * 0.365, 1.072, -0.335], 0.0055, steel, 5); // grips (swept back to the rider) and levers
    pipe([[s * 0.22, 1.08, -0.43], [s * 0.25, 1.17, -0.44], [s * 0.3, 1.24, -0.42]], 0.006, black, 6, 5); add(new THREE.SphereGeometry(1, 14, 8).scale(0.068, 0.042, 0.02).translate(s * 0.31, 1.27, -0.42), black); add(new THREE.SphereGeometry(1, 14, 8).scale(0.058, 0.034, 0.006).translate(s * 0.31, 1.27, -0.402), 0x9db2c4); // mirrors
    for (const [y, z, x] of [[0.83, -0.56, 0.16], [0.82, 0.8, 0.14]]) { bar([s * 0.05, y, z], [s * x, y, z], 0.007, black, 5); add(new THREE.SphereGeometry(0.024, 10, 6).scale(1.2, 0.9, 0.9).translate(s * x, y, z), 0xe0771a); } // indicators
    pipe([[s * 0.11, 0.86, 0.42], [s * 0.135, 0.93, 0.56], [s * 0.115, 0.965, 0.78], [0, 0.97, 0.83]], 0.0105, steel, 12, 6); // grab rail
  }
  for (const y of [0.95, 0.79]) add(rbox(0.22, 0.028, 0.06, 0.012).translate(0, y, -0.47 - (0.95 - y) * 0.334), plastic); // fork clamps
  pipe([[-0.36, 1.07, -0.289], [-0.255, 1.088, -0.355], [-0.19, 1.085, -0.41], [-0.09, 1.0, -0.475], [0.09, 1.0, -0.475], [0.19, 1.085, -0.41], [0.255, 1.088, -0.355], [0.36, 1.07, -0.289]], 0.0115, plastic, 24, 7); // handlebar
  add(loft([[-0.66, 0.875, 0.082, 0.082], [-0.62, 0.875, 0.086, 0.086], [-0.55, 0.88, 0.07, 0.07], [-0.5, 0.89, 0.045, 0.045]], 2, 20), plastic); add(new THREE.TorusGeometry(0.081, 0.008, 6, 26).translate(0, 0.875, -0.662), steel); add(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.077, 0.022, 0.077).rotateX(-Math.PI / 2).translate(0, 0.875, -0.662), 0xf6ecd2); // headlamp
  for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.04, 0.036, 0.04, 16).rotateX(0.65).translate(s * 0.047, 1.0, -0.53), black); add(new THREE.CylinderGeometry(0.033, 0.033, 0.003, 16).rotateX(0.65).translate(s * 0.047, 1.017, -0.518), 0xd9dcde); } // the two clocks
  add(loft([[-0.43, 0.85, 0.055, 0.05], [-0.39, 0.872, 0.105, 0.085], [-0.28, 0.888, 0.15, 0.112], [-0.14, 0.882, 0.145, 0.106], [-0.02, 0.862, 0.108, 0.08], [0.07, 0.842, 0.078, 0.045]], 2.5, 22), paint); add(new THREE.CylinderGeometry(0.032, 0.034, 0.014, 16).rotateX(-0.06).translate(0, 1.0, -0.23), steel); // tank and its cap
  add(loft([[0.03, 0.842, 0.07, 0.03], [0.1, 0.85, 0.105, 0.038], [0.25, 0.848, 0.138, 0.04], [0.38, 0.862, 0.13, 0.046], [0.46, 0.886, 0.125, 0.046], [0.64, 0.905, 0.105, 0.036], [0.7, 0.908, 0.075, 0.02]], 3.2, 20), 0x151412); // the stepped seat
  add(loft([[0.36, 0.805, 0.1, 0.035], [0.52, 0.825, 0.112, 0.045], [0.7, 0.85, 0.09, 0.042], [0.84, 0.872, 0.055, 0.026]], 2.8, 18), paint); add(loft([[0.82, 0.862, 0.052, 0.026], [0.865, 0.868, 0.044, 0.02]], 3, 14), 0xb3170f); // tail and its light
  bar([0, 0.8, 0.86], [0, 0.6, 0.97], 0.012, plastic, 5); add(rbox(0.17, 0.1, 0.008, 0.004).rotateX(-0.35).translate(0, 0.65, 0.965), 0x9a1f1a); // a blank red plate
  bar([0, 0.92, -0.44], [0, 0.4, -0.27], 0.02, plastic, 9); pipe([[0, 0.42, -0.275], [0, 0.29, -0.2], [0, 0.265, 0], [0, 0.34, 0.16]], 0.018, plastic, 12); // down tube and cradle
  add(loft([[-0.2, 0.4, 0.07, 0.07], [-0.13, 0.4, 0.105, 0.1], [0.04, 0.4, 0.11, 0.105], [0.14, 0.4, 0.085, 0.08]], 3.4, 20), alloy); // crankcase
  for (const s of [-1, 1]) { disc(0.088, 0.035, s * 0.115, 0.395, -0.045, 0x85898f, 24); disc(0.055, 0.03, s * 0.128, 0.395, -0.045, alloy, 20); disc(0.05, 0.03, s * 0.112, 0.4, 0.085, 0x85898f, 18); }
  const up = (g: THREE.BufferGeometry, h: number) => g.translate(0, h, 0).rotateX(-0.3).translate(0, 0.47, -0.1); // the cylinder leans forward
  for (let k = 0; k < 7; k++) add(up(rbox(0.175, 0.0095, 0.165, 0.004), 0.02 + k * 0.021), k > 4 ? alloy : 0x4a4d52); add(up(rbox(0.13, 0.17, 0.12, 0.03), 0.09), 0x4a4d52); add(up(rbox(0.145, 0.05, 0.13, 0.018), 0.19), 0x85898f);
  bar([0, 0.6, -0.08], [0, 0.63, 0.06], 0.026, plastic, 10); add(rbox(0.11, 0.13, 0.12, 0.03).translate(0, 0.66, 0.12), plastic); add(rbox(0.1, 0.12, 0.13, 0.02).translate(0, 0.7, 0.26), plastic); // carburettor, airbox, battery box
  pipe([[0.03, 0.6, -0.22], [0.05, 0.56, -0.32], [0.08, 0.38, -0.32], [0.115, 0.27, -0.16], [0.14, 0.27, 0.08], [0.155, 0.31, 0.27]], 0.0185, steel, 26, 9); // exhaust
  bar([0.155, 0.305, 0.25], [0.163, 0.335, 0.36], 0.021, steel, 14, 0.044); bar([0.163, 0.335, 0.36], [0.178, 0.425, 0.78], 0.044, 0x2b2d30, 16, 0.047); bar([0.178, 0.425, 0.78], [0.18, 0.435, 0.82], 0.047, steel, 16, 0.03); bar([0.18, 0.435, 0.815], [0.18, 0.438, 0.826], 0.02, black, 12); bar([0.2, 0.365, 0.42], [0.216, 0.42, 0.68], 0.018, steel, 8); // silencer and heat shield
  add(rbox(0.018, 0.06, 0.52, 0.008).rotateX(0.05).translate(-0.118, 0.4, 0.4), plastic); bar([-0.1, 0.33, 0.12], parked ? [-0.2, 0.02, 0.2] : [-0.13, 0.3, 0.4], 0.01, plastic, 6); // chain case and side stand (folded back on the road)
  return mergeGeometries(parts)!;
}

// A Kathmandu roadster bicycle: steel frame, spoked wheels, mudguards, chain guard, front basket, rear carrier.
const R = 0.33, FZ = -0.56, RZ = 0.5, BB: P = [0, 0.29, 0.03], SEAT: P = [0, 0.84, 0.2], HEAD: P = [0, 0.88, -0.37], NECK: P = [0, 0.64, -0.42];
/** Where the pedals turn, how far out they sit, and the crank's length (the rider's feet follow them). */
export const CRANK = { y: BB[1], z: BB[2], x: 0.13, r: 0.165 };

export function bicycleGeometry(paint: number, pedals = true): THREE.BufferGeometry {
  const { parts, add, bar } = shop();
  const ring = (r: number, t: number, z: number, hex: number, arc = Math.PI * 2, from = 0, sides = 5) => add(new THREE.TorusGeometry(r, t, sides, 28, arc).rotateZ(from).rotateY(Math.PI / 2).translate(0, R, z), hex);
  const dark = 0x17181b, steel = 0x8b9096, leather = 0x4a2c1c;
  for (const z of [FZ, RZ]) {
    ring(R - 0.02, 0.02, z, dark, undefined, 0, 7); ring(R - 0.045, 0.011, z, steel);
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2, s = k % 2 ? 0.022 : -0.022; bar([s, R, z], [0, R + Math.sin(a) * (R - 0.05), z + Math.cos(a) * (R - 0.05)], 0.0022, steel, 3); }
    add(new THREE.CylinderGeometry(0.022, 0.022, 0.1, 8).rotateZ(Math.PI / 2).translate(0, R, z), steel);
    add(new THREE.TorusGeometry(R + 0.022, 0.024, 4, 16, Math.PI * 0.82).scale(1, 1, 1.3).rotateZ(z < 0 ? 0.55 : -0.05).rotateY(Math.PI / 2).translate(0, R, z), paint); // the mudguard
  }
  bar(BB, SEAT, 0.017, paint); bar(BB, NECK, 0.019, paint); bar([0, 0.8, 0.185], HEAD, 0.016, paint); bar(NECK, HEAD, 0.022, paint); // the frame
  for (const s of [-1, 1]) {
    bar([s * 0.03, BB[1], BB[2] + 0.02], [s * 0.052, R, RZ], 0.0095, paint); bar([s * 0.02, 0.78, 0.18], [s * 0.052, R, RZ], 0.0085, paint); // stays
    bar([s * 0.045, NECK[1] - 0.02, NECK[2]], [s * 0.048, R, FZ], 0.0115, paint); // the fork
    bar([s * 0.01, 1.0, -0.34], [s * 0.2, 1.05, -0.3], 0.0105, steel); bar([s * 0.2, 1.05, -0.3], [s * 0.27, 1.04, -0.12], 0.0105, steel); bar([s * 0.262, 1.042, -0.15], [s * 0.275, 1.038, -0.04], 0.017, dark); // swept handlebar and grips
    bar([s * 0.055, R, RZ + 0.01], [s * 0.06, 0.72, RZ + 0.06], 0.006, steel, 4); bar([s * 0.06, 0.725, 0.24], [s * 0.06, 0.725, 0.74], 0.007, steel, 4); // the carrier
  }
  for (let k = 0; k < 4; k++) bar([-0.06, 0.725, 0.3 + k * 0.14], [0.06, 0.725, 0.3 + k * 0.14], 0.006, steel, 4);
  bar(HEAD, [0, 1.0, -0.345], 0.012, steel); bar(SEAT, [0, 0.92, 0.215], 0.012, steel); // stem and seat post
  add(new THREE.SphereGeometry(0.1, 12, 8).scale(1.05, 0.42, 1.0).translate(0, 0.945, 0.27), leather); add(new THREE.SphereGeometry(0.05, 10, 6).scale(0.8, 0.6, 2.6).translate(0, 0.945, 0.14), leather); // the saddle
  add(new THREE.TorusGeometry(0.084, 0.007, 4, 24).rotateY(Math.PI / 2).translate(0.045, BB[1], BB[2]), steel); add(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 10).rotateZ(Math.PI / 2).translate(0, BB[1], BB[2]), steel); // chain wheel and its bearing
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; bar([0.045, BB[1], BB[2]], [0.045, BB[1] + Math.sin(a) * 0.082, BB[2] + Math.cos(a) * 0.082], 0.006, steel, 4); }
  add(new THREE.CylinderGeometry(0.034, 0.034, 0.012, 12).rotateZ(Math.PI / 2).translate(0.045, R, RZ), steel); // the rear sprocket
  for (const s of [1, -1]) bar([0.045, BB[1] + s * 0.084, BB[2]], [0.045, R + s * 0.034, RZ], 0.004, dark, 4); // the chain
  const guard = new THREE.Shape(); guard.absarc(BB[2], BB[1], 0.108, Math.PI * 0.42, Math.PI * 1.1, false); guard.absarc(BB[2], BB[1], 0.08, Math.PI * 1.1, Math.PI * 0.42, true); guard.lineTo(RZ - 0.05, R + 0.036); guard.lineTo(RZ - 0.04, R + 0.062); guard.closePath();
  add(new THREE.ExtrudeGeometry(guard, { depth: 0.012, bevelEnabled: false, curveSegments: 14 }).rotateY(-Math.PI / 2).translate(0.066, 0, 0), paint); // the guard, wrapped over the top run of the chain
  add(new THREE.SphereGeometry(0.026, 10, 6).scale(1, 0.7, 1).translate(0.12, 1.075, -0.3), steel); add(new THREE.CylinderGeometry(0.045, 0.03, 0.06, 12).rotateX(Math.PI / 2).translate(0, 0.86, -0.47), steel); // the bell and a lamp
  const x = 0.17, y0 = 0.8, y1 = 1.0, z0 = -0.72, z1 = -0.45; // the wire basket
  for (const y of [y0, 0.9, y1]) { const g = y === y0 ? 0.02 : 0; for (const s of [-1, 1]) { bar([s * (x - g), y, z0 + g], [s * (x - g), y, z1], 0.0045, steel, 3); } bar([-(x - g), y, z0 + g], [x - g, y, z0 + g], 0.0045, steel, 3); bar([-(x - g), y, z1], [x - g, y, z1], 0.0045, steel, 3); }
  for (let k = 0; k <= 5; k++) { const u = -x + (k / 5) * 2 * x; bar([u * 0.9, y0, z0 + 0.02], [u, y1, z0], 0.003, steel, 3); bar([u * 0.9, y0, z1], [u, y1, z1], 0.003, steel, 3); bar([u * 0.9, y0, z0 + 0.02], [u * 0.9, y0, z1], 0.003, steel, 3); }
  for (let k = 1; k < 4; k++) for (const s of [-1, 1]) bar([s * (x - 0.02), y0, z0 + (k / 4) * (z1 - z0)], [s * x, y1, z0 + (k / 4) * (z1 - z0)], 0.003, steel, 3);
  if (pedals) { parts.push(cranks(0.6)); bar([-0.03, 0.27, 0.1], [-0.2, 0.0, 0.2], 0.009, steel, 5); } // parked: pedals at rest, on its stand
  return mergeGeometries(parts)!;
}

/** The crank arms and pedals alone, at angle `a`, about the bicycle's origin (the ridden one turns them about CRANK). */
export function cranks(a = 0): THREE.BufferGeometry {
  const parts = [1, -1].flatMap((s) => { const t = s > 0 ? a : a + Math.PI, y = CRANK.y + Math.cos(t) * CRANK.r, z = CRANK.z + Math.sin(t) * CRANK.r; return [
    tint(new THREE.BoxGeometry(0.014, CRANK.r, 0.022).rotateX(t).translate(s * 0.07, (CRANK.y + y) / 2, (CRANK.z + z) / 2), 0x8b9096), tint(rbox(0.085, 0.022, 0.085, 0.008).translate(s * CRANK.x, y, z), 0x1b1c1f)]; });
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g).deleteAttribute("uv")))!;
}

const v = () => new THREE.Vector3(), A = v(), B = v(), C = v(), T = v(), K = v(), AXIS = v(), Q = new THREE.Quaternion(), W = new THREE.Quaternion();
/** Turn a bone so its child at `from` points to `to` (both world). */
export function aim(bone: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) {
  const at = bone.getWorldPosition(v()); Q.setFromUnitVectors(from.clone().sub(at).normalize(), to.clone().sub(at).normalize());
  turn(bone);
}
/** Turn a bone by Q (world). */
function turn(bone: THREE.Object3D) { bone.getWorldQuaternion(W).premultiply(Q); bone.quaternion.copy(bone.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(W)); bone.updateMatrixWorld(true); }
/** Two bones (thigh and shin, or arm and forearm) so the end reaches a point, the middle joint bent toward `bend` (world). */
export function reach(top: THREE.Object3D, mid: THREE.Object3D, end: THREE.Object3D, to: THREE.Vector3, bend: THREE.Vector3) {
  top.getWorldPosition(A); mid.getWorldPosition(B); end.getWorldPosition(C); const a = A.distanceTo(B), b = B.distanceTo(C), dir = T.copy(to).sub(A), d = Math.min(dir.length(), (a + b) * 0.999); dir.normalize();
  const along = (a * a - b * b + d * d) / (2 * d), off = Math.sqrt(Math.max(0, a * a - along * along)), side = bend.clone().addScaledVector(dir, -bend.dot(dir)).normalize();
  K.copy(A).addScaledVector(dir, along).addScaledVector(side, off); const knee = K.clone(), foot = A.clone().addScaledVector(dir, d);
  aim(top, B, knee); aim(mid, end.getWorldPosition(v()), foot);
}

/** Turn a hand about its own length until its knuckles, first finger to last, lie along `to` (world); a forearm given takes half the turn. */
export function palm(hand: THREE.Object3D, mid: THREE.Object3D, index: THREE.Object3D, pinky: THREE.Object3D, to: THREE.Vector3, k = 1, fore?: THREE.Object3D) {
  const spin = (b: THREE.Object3D, from: THREE.Object3D, tip: THREE.Object3D, share: number) => {
    const n = tip.getWorldPosition(v()).sub(from.getWorldPosition(A)).normalize(), across = pinky.getWorldPosition(v()).sub(index.getWorldPosition(A)).projectOnPlane(n), goal = to.clone().projectOnPlane(n);
    Q.setFromAxisAngle(n, Math.atan2(n.dot(A.crossVectors(across, goal)), across.dot(goal)) * share); turn(b);
  };
  if (fore) spin(fore, fore, hand, k * 0.5); spin(hand, hand, mid, k);
}
type Limb = [THREE.Object3D, THREE.Object3D, THREE.Object3D, THREE.Object3D | undefined, THREE.Object3D?, THREE.Object3D?]; // (an arm has its first and last knuckle too)
const held = new WeakMap<THREE.Object3D, { arms: Limb[]; legs: Limb[]; hips?: THREE.Object3D; spine?: THREE.Object3D; neck?: THREE.Object3D; z: number; lean: number }>(), GRIP = v(), BEND = v(), TIP = v();
const WRIST: [number, number, number] = [0.276, 1.106, -0.238], KNUCKLES: [number, number, number] = [0.324, 1.1, -0.314]; // the right hand on its grip
/** After the clip has moved a rider on motorbikeGeometry: up against the tank, leaning as far as the arms need, both hands closed on the
 *  grips, both feet on the pegs, the head left where it looked. The rider sits in the bike's own group `g`. `free` (0..1) takes the right hand off, up beside the head, waving (at time t) to someone behind. */
export function holdOn(g: THREE.Object3D, rider: THREE.Object3D, free = 0, t = 0) {
  g.updateMatrixWorld(true); let h = held.get(rider);
  if (!h) { // (Mixamo or Mesh2Motion names; the figure's left is −x here: it faces −z)
    const find = (l: string, m: string) => rider.getObjectByName(m) ?? rider.getObjectByName(l), limb = (m: string[], u: string[]) => m.map((n, i) => find(u[i], n)) as unknown as Limb;
    h = { arms: [["Left", "l"], ["Right", "r"]].map(([M, u]) => limb([M + "Arm", M + "ForeArm", M + "Hand", M + "HandMiddle1", M + "HandIndex1", M + "HandPinky1"], ["upperarm_" + u, "lowerarm_" + u, "hand_" + u, "middle_01_" + u, "index_01_" + u, "pinky_01_" + u])), legs: [["Left", "l"], ["Right", "r"]].map(([M, u]) => limb([M + "UpLeg", M + "Leg", M + "Foot", M + "ToeBase"], ["thigh_" + u, "calf_" + u, "foot_" + u, "ball_" + u])), hips: find("pelvis", "Hips"), spine: find("spine_01", "Spine"), neck: find("neck_01", "Neck"), z: 0, lean: 0 };
    if (h.hips) h.z = rider.position.z + 0.17 - g.worldToLocal(h.hips.getWorldPosition(v())).z;
    held.set(rider, h);
  }
  rider.position.z = h.z; rider.updateMatrixWorld(true);
  const tilt = (b: THREE.Object3D | undefined, a: number) => { if (b) { Q.setFromAxisAngle(AXIS.set(1, 0, 0).transformDirection(g.matrixWorld), a); turn(b); } };
  const short = () => h!.arms.some((b, i) => { if (!b[0] || !b[1] || !b[2]) return false; b.slice(0, 3).forEach((o, k) => o!.getWorldPosition([A, B, C][k])); GRIP.set((i ? 1 : -1) * WRIST[0], WRIST[1], WRIST[2]).applyMatrix4(g.matrixWorld); return A.distanceTo(GRIP) > (A.distanceTo(B) + B.distanceTo(C)) * 0.88; }); // (elbows bent)
  if (h.lean) tilt(h.spine, -h.lean); else while (h.spine && h.lean < 0.6 && short()) { h.lean += 0.02; tilt(h.spine, -0.02); }
  tilt(h.neck, h.lean);
  const put = (b: Limb, to: [number, number, number], bend: [number, number, number], tip: [number, number, number]) => {
    if (!b[0] || !b[1] || !b[2]) return; GRIP.set(...to).applyMatrix4(g.matrixWorld); BEND.set(...bend).transformDirection(g.matrixWorld);
    reach(b[0], b[1], b[2], GRIP, BEND); if (b[3]) aim(b[2], b[3].getWorldPosition(v()), TIP.set(...tip).applyMatrix4(g.matrixWorld));
  };
  const roll = (b: Limb, s: number, k: number) => { if (b[3] && b[4] && b[5]) palm(b[2], b[3], b[4], b[5], v().set(s * 0.846, -0.14, 0.53).transformDirection(g.matrixWorld), k); }; // palm down, the knuckles along the grip
  h.arms.forEach((b, i) => { const s = i ? 1 : -1; const u = i ? free : 0, sw = Math.sin(t * 8), m = THREE.MathUtils.lerp;
    put(b, [m(s * WRIST[0], 0.47 + sw * 0.03, u), m(WRIST[1], 1.74, u), m(WRIST[2], 0, u)], [s * 0.8, -0.55, 0.3], [m(s * KNUCKLES[0], 0.49 + sw * 0.07, u), m(KNUCKLES[1], 1.83, u), m(KNUCKLES[2], 0.01, u)]);
    roll(b, s, 1 - u); }); // (waving, the hand stays in line with the forearm: a turn at the wrist alone pinched the cuff)
  h.legs.forEach((b, i) => { const s = i ? 1 : -1; put(b, [s * 0.165, 0.455, 0.185], [s * 0.35, 0.35, -1], [s * 0.17, 0.4, 0.06]); });
}
