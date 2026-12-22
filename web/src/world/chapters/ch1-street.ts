import * as THREE from "three";
import { buildVillage, houseBox, villageNow, type House, type VillageSet } from "../engine/kit-village";
import { placeNature, type NatureSet, type Plant } from "../engine/kit-nature";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { put as rawPut, rbox, mergeBuckets, tint, solidBox, solidPost, seeded } from "../engine/build";
import { brickFronts, detailed, paving, plaster, snowRange, terrain } from "../engine/surface";
import { pagoda, tiles } from "../engine/pagoda";
import { fitFont, canvasTexture, desk, monitor, chair, kitMats } from "../engine/kit";
import { lampPost, lampHead } from "../engine/kit-props";
import { furnishPlain, furnish, counterRun } from "../engine/kit-interior";

// Kathmandu street at golden hour, ported from the approved look test (seed 7, same layout)
export const ROAD = 3.2; // road half-width
export const WALK = 4.6; // building line
const BRICK = { brickA: 0xcf8566, brickB: 0xdb9272, brickC: 0xc27a5e }; // the kit's grey stone modules, tinted Kathmandu brick
export const STX = -38, SZ = -70; // the stupa stands off the street, behind the left house row
export const CAFE_Z = -36, TEA_Z = -14, GATE_Z = -63.5; // the school closes the street ~70 m from spawn
export const END = -66; // houses stop at the school

// soft round blob, used for steam and the doorway glow
function blobTexture() {
  return canvasTexture(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  });
}

// a motorbike as one geometry with vertex colours (front = -z, wheels on the ground at y 0), so a bike is one draw call:
// a moving Mesh with bikeMaterial(), or merged into scenery with put(); Ch.2 reuses it for the ride
export function motorbikeGeometry(body: number): THREE.BufferGeometry {
  const dark = 0x1a1b1e, steel = 0xb9bdc3, alloy = 0x44474c, chrome = 0xd4d7db, parts: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), c = new THREE.Color();
  const part = (geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), sc.set(sx, sy, sz)));
    c.setHex(color);
    const a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) a.set([c.r, c.g, c.b], i);
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    parts.push(g);
  };
  const tube = (r: number, len: number) => new THREE.CylinderGeometry(r, r, len, 8);
  const R = 0.32, FZ = -0.68, RZ = 0.66; // wheel radius, front and rear axle z
  // wheels: tyre, rim, five alloy spokes, hub; a brake disc on the front
  for (const z of [FZ, RZ]) {
    part(new THREE.TorusGeometry(R - 0.065, 0.065, 7, 22), dark, 0, R, z, 0, Math.PI / 2);
    part(new THREE.TorusGeometry(0.2, 0.018, 4, 22), steel, 0, R, z, 0, Math.PI / 2);
    for (let k = 0; k < 5; k++) part(new THREE.BoxGeometry(0.02, 0.4, 0.028), alloy, 0, R, z, (k / 5) * Math.PI);
    part(new THREE.CylinderGeometry(0.055, 0.055, 0.13, 12), steel, 0, R, z, 0, 0, Math.PI / 2);
  }
  part(new THREE.CylinderGeometry(0.12, 0.12, 0.01, 12), chrome, 0.075, R, FZ, 0, 0, Math.PI / 2);
  // fenders: arcs over the wheels, widened across the bike
  part(new THREE.TorusGeometry(R + 0.03, 0.03, 4, 14, 1.6), body, 0, R, FZ, 0, Math.PI / 2, Math.PI / 2 - 0.8, 1, 1, 2.3);
  part(new THREE.TorusGeometry(R + 0.03, 0.03, 4, 14, 1.3), body, 0, R, RZ, 0, Math.PI / 2, Math.PI / 2 - 0.25, 1, 1, 2.3);
  // front fork, headlight, bars, grips, mirrors
  for (const x of [-0.075, 0.075]) part(new THREE.CylinderGeometry(0.024, 0.032, 0.7, 8), steel, x, 0.66, -0.6, 0.24);
  part(new THREE.CylinderGeometry(0.088, 0.07, 0.13, 16), dark, 0, 0.9, -0.63, Math.PI / 2);
  part(new THREE.CylinderGeometry(0.076, 0.076, 0.012, 16), 0xfff2cf, 0, 0.9, -0.697, Math.PI / 2);
  part(tube(0.016, 0.66), steel, 0, 1.04, -0.48, 0, 0, Math.PI / 2);
  for (const x of [-0.3, 0.3]) {
    part(tube(0.024, 0.12), dark, x, 1.04, -0.48, 0, 0, Math.PI / 2);
    part(tube(0.008, 0.2), dark, x * 0.7, 1.13, -0.47);
    part(new THREE.SphereGeometry(1, 8, 4), dark, x * 0.7, 1.24, -0.47, 0, 0, 0, 0.06, 0.035, 0.018);
  }
  // fuel tank, seat, side panel, tail with its light
  part(new THREE.SphereGeometry(1, 14, 9), body, 0, 0.88, -0.2, 0.08, 0, 0, 0.17, 0.13, 0.3);
  part(tube(0.03, 0.02), chrome, 0, 1.0, -0.24);
  part(rbox(0.25, 0.08, 0.58, 0.035), dark, 0, 0.87, 0.26, -0.05);
  part(rbox(0.24, 0.17, 0.3, 0.04), body, 0, 0.71, 0.2);
  part(rbox(0.2, 0.11, 0.34, 0.05), body, 0, 0.84, 0.62, -0.12);
  part(new THREE.BoxGeometry(0.11, 0.04, 0.03), 0xc8231c, 0, 0.83, 0.8);
  // frame, engine with cooling fins, swingarm, shocks, footpegs
  part(tube(0.025, 0.55), dark, 0, 0.69, -0.36, -0.54);
  part(tube(0.025, 0.8), dark, 0, 0.86, -0.1, 1.72);
  part(new THREE.BoxGeometry(0.26, 0.28, 0.34), alloy, 0, 0.5, -0.05);
  for (let k = 0; k < 4; k++) part(new THREE.BoxGeometry(0.3, 0.018, 0.17), steel, 0, 0.66 + k * 0.03, -0.17);
  part(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 16), chrome, 0.14, 0.45, 0, 0, 0, Math.PI / 2);
  for (const x of [-0.1, 0.1]) {
    part(new THREE.BoxGeometry(0.03, 0.05, 0.64), alloy, x, 0.39, 0.36, 0.2);
    part(tube(0.022, 0.4), 0xc9a032, x * 1.1, 0.6, 0.5, -0.5);
    part(tube(0.012, 0.12), dark, x * 1.8, 0.4, 0.1, 0, 0, Math.PI / 2);
  }
  // exhaust: header pipe and silencer on the right
  part(tube(0.024, 0.5), chrome, 0.14, 0.42, 0.0, 1.93);
  part(new THREE.CylinderGeometry(0.048, 0.058, 0.56, 14), chrome, 0.17, 0.44, 0.42, Math.PI / 2 - 0.14);
  part(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 10), dark, 0.17, 0.48, 0.705, Math.PI / 2 - 0.14);
  return mergeGeometries(parts)!;
}
export const bikeMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 });

/** Ch.1's far city: three layers of house rows and temple tops either side of x = 0 (z 24 → -170), drawn through `put`
 *  with keys far1 / far2 / far3 / gold. `skip(x, z)` leaves a spot out while still drawing its random numbers. */
export function farCity(put: typeof rawPut, r2: () => number, skip: (x: number, z: number) => boolean = () => false) {
  const BOX = new THREE.BoxGeometry(1, 1, 1);
  for (const side of [-1, 1]) for (let layer = 0; layer < 3; layer++) {
    const key = (["far1", "far2", "far3"] as const)[layer], x0 = 26 + layer * 24;
    for (let z = 24; z > -170; ) {
      const w = 7 + r2() * 5, d = 9 + r2() * 6, h = 9 + r2() * 8 + layer * 3, x = side * (x0 + d / 2 + r2() * 6);
      const live = !skip(x, z);
      if (live) put(key, BOX, x, h / 2, z - w / 2, 0, 0, 0, d, h, w - 0.5);
      if (r2() < 0.45 && live) put(key, new THREE.ConeGeometry(Math.max(d, w) * 0.75, 3.2, 4, 1), x, h + 1.6, z - w / 2, Math.PI / 4, 0, 0, d / Math.max(d, w), 1, w / Math.max(d, w));
      z -= w + r2() * 3;
    }
    // temple tops: stacked roofs with a gold finial, taller than the houses
    for (let k = 0; k < 3; k++) {
      const x = side * (x0 + 4 + r2() * 14), z = 10 - r2() * 150, y0 = 12 + layer * 3;
      if (skip(x, z)) continue;
      put(key, BOX, x, y0 / 2, z, 0, 0, 0, 7, y0, 7);
      for (let t = 0; t < 3; t++) put(key, new THREE.ConeGeometry(7 - t * 1.6, 2.6, 4, 1), x, y0 + 1.3 + t * 3.2, z, Math.PI / 4);
      put("gold", new THREE.ConeGeometry(0.4, 2.2, 6), x, y0 + 11.5, z);
    }
  }
}

// painted shop boards, one row each (made-up shops)
const SHOPS: [string, string, string, string][] = [
  ["गणेश किराना पसल", "GANESH GROCERY", "#1f3f73", "#f6efd9"], ["सगरमाथा स्टेशनरी", "SAGARMATHA STATIONERY", "#9c2a22", "#f8e9b8"], ["लक्ष्मी कपडा पसल", "LAXMI CLOTH SHOP", "#e3b23c", "#7a1d18"], ["न्यु हिमाल टेलर्स", "NEW HIMAL TAILORS", "#2c5c3e", "#f4ecd2"],
  ["अन्नपूर्ण मिठाई", "ANNAPURNA SWEETS", "#efe6cf", "#a3261f"], ["शुभ फार्मेसी", "SHUBHA PHARMACY", "#e9efe6", "#1d6a45"], ["पाटन हार्डवेयर", "PATAN HARDWARE", "#33383f", "#f1c84a"], ["मैत्री फोटो स्टुडियो", "MAITRI PHOTO STUDIO", "#5a2a58", "#f3e6ee"],
];
const shopSigns = () => canvasTexture(1024, 1280, (c) => SHOPS.forEach(([np, en, bg, ink], i) => {
  const y = i * 160; c.fillStyle = bg; c.fillRect(0, y, 1024, 160); c.strokeStyle = ink; c.lineWidth = 5; c.strokeRect(12, y + 12, 1000, 136);
  c.fillStyle = ink; c.textAlign = "center"; c.textBaseline = "middle"; fitFont(c, np, 940, 74, "600", '"Noto Serif Devanagari", "Nirmala UI", sans-serif'); c.fillText(np, 512, y + 64); fitFont(c, en, 900, 34); c.fillText(en, 512, y + 122);
  c.fillStyle = "rgba(60,40,20,.10)"; for (let k = 0; k < 26; k++) c.fillRect((k * 397) % 1024, y + ((k * 53) % 90), 3 + (k % 5), 40 + (k * 31) % 70); // rain streaks
}));
const slabs = () => { // the lane's stone slabs: uneven rows, worn edges, dirt in the joints
  const S = 1024, t = canvasTexture(S, S, (c) => {
    c.fillStyle = "#6d5742"; c.fillRect(0, 0, S, S);
    const r = seeded(77); let y = 0;
    for (const h of [138, 176, 120, 160, 142, 168, 120]) {
      const n = 5 + Math.floor(r() * 2), cuts = Array.from({ length: n }, (_, k) => ((k + 0.22 * (r() - 0.5)) / n) * S), off = r() * S;
      for (let k = 0; k < n; k++) {
        const x = cuts[k], w = (k + 1 < n ? cuts[k + 1] : S + cuts[0]) - x, L = 56 + r() * 18, hue = 22 + r() * 12, sat = 16 + r() * 13;
        for (const dx of [off, off - S]) {
          c.fillStyle = `hsl(${hue},${sat}%,${L}%)`; c.beginPath(); c.roundRect(x + dx + 2, y + 2, w - 4, h - 4, 5); c.fill();
          c.strokeStyle = `hsla(${hue},${sat}%,${L + 9}%,.4)`; c.lineWidth = 2; c.stroke();
          for (let q = 0; q < 60; q++) { const a = (q * 0.618) % 1, b = (q * 0.367 + k * 0.13) % 1; c.fillStyle = q % 3 ? "rgba(70,50,34,.13)" : "rgba(255,240,214,.13)"; c.beginPath(); c.ellipse(x + dx + 12 + a * (w - 24), y + 12 + b * (h - 24), 2 + (q % 7) * 2, 1.5 + (q % 4), q, 0, 7); c.fill(); }
        }
      }
      y += h;
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
};
const slats = () => canvasTexture(128, 512, (c) => { // a rolled steel shutter: curved slats, rust runs, a dusty foot
  for (let y = 0; y < 512; y++) { const k = (y % 18) / 18, v = Math.round(150 + 95 * Math.sin(k * Math.PI)); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(0, y, 128, 1); }
  for (let k = 0; k < 16; k++) { c.fillStyle = `rgba(110,62,30,${0.06 + (k % 4) * 0.04})`; c.fillRect((k * 53) % 128, (k * 131) % 400, 2 + (k % 3) * 2, 40 + (k * 37) % 90); }
  const g = c.createLinearGradient(0, 380, 0, 512); g.addColorStop(0, "rgba(90,66,44,0)"); g.addColorStop(1, "rgba(90,66,44,.55)"); c.fillStyle = g; c.fillRect(0, 380, 128, 132);
});
const stripes = () => canvasTexture(64, 512, (c) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? "#d9cbab" : "#a8382a"; c.fillRect(0, i * 32, 64, 32); } c.fillStyle = "rgba(50,35,20,.16)"; for (let k = 0; k < 30; k++) c.fillRect((k * 29) % 64, (k * 173) % 512, 22, 5 + (k * 7) % 16); });

export function buildStreet(scene: THREE.Scene, nature: NatureSet | null = null, village: VillageSet | null = villageNow()) {
  const FLOOR_H = 3.0; // the café's ceiling lamps hang from just under its first floor
  const kitHouses: House[] = []; // the painted houses: Quaternius's village kit (stone and plaster modules, dark-wood windows, shutters, doors), in Kathmandu colours
  const plants: Plant[] = []; // the CC0 nature kit's trees and bushes (when it loaded), placed instanced at the end
  let live = true; // the houses past the end of the street still draw their rnd() numbers (so nearer ones stay as approved) but are not built
  let cafeAt: { cz: number; wk: number; nm: number; floors: number } | null = null; // the café house, once it is a kit house with a glass front
  let skip = false; // a kit house: its walls, windows and door come from the village kit, so the code-made ones are skipped (their random draws still run)
  const put: typeof rawPut = (...a) => { if (live && !skip) rawPut(...a); };
  const colliders: THREE.Box3[] = []; // cheap wall boxes for the camera
  const rnd = seeded(7);
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  // the house details (doors, shutters, carvings, dishes…) draw from their own stream, so the approved layout keeps its numbers
  const drnd = seeded(101);
  const dpick = <T,>(a: T[]) => a[Math.floor(drnd() * a.length)];
  const v = (geo: THREE.BufferGeometry, color: number, ...a: number[]) => put("vc", tint(geo, color), ...(a as [number, number, number])); // vertex-coloured: many colours, one draw call
  const houses: THREE.Box3[] = [], doors: [number, number, number][] = [], trees: [number, number][] = [];
  let painted = 0;
  const polesXZ: [number, number][] = [], polesAt = [2, -9, -20, -31, -42, -53, -64]; // (the poles' z, both sides)

  const M = (color: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o });
  const mats = {
    brickA: M(0x9a4632), brickB: M(0xb0583a), brickC: M(0x8a3e2e), plaster: M(0xd9c4a3), plaster2: M(0x8d9296, { map: slats(), roughness: 0.55, metalness: 0.25 }),
    trim: M(0x6e3a26), wood: M(0x4a2a18, { roughness: 0.7 }), glass: M(0x1c1612, { roughness: 0.35, emissive: 0xffa04a, emissiveIntensity: 0 }),
    roof: tiles(), tank: M(0x1d1f24, { roughness: 0.5 }), concrete: M(0x9a948a),
    road: paving("village/brick", 1.7, 0xd8b49a, 4), lane: paving(slabs(), 4.2, 0xf2dcc0, 3), sidewalk: paving("downtown/concrete", 2.6, 0xe6d3b4), cream: plaster(0xd3c6a4), blueBand: plaster(0x2c5a92), steel: M(0xb9bcc2, { roughness: 0.35, metalness: 0.8 }),
    far1: M(0x8a5a48), far2: M(0x9a7a72), far3: M(0xa896a4), hill: terrain(0x7d8a5c, 0x3f5638, 26), hill2: terrain(0x8f95a6, 0x6f7f88, 60), ground: terrain(0xa88f6c, 0x7c7a4c, 9), white: plaster(0xdcd6ca), gold: M(0xd9a937, { roughness: 0.35, metalness: 0.75 }),
    wire: M(0x1b1416, { roughness: 0.6 }), shutterB: M(0x3a6a9a, { map: slats(), roughness: 0.55, metalness: 0.25 }), shutterG: M(0x3f7a52, { map: slats(), roughness: 0.55, metalness: 0.25 }), shutterR: M(0xa83a2e, { map: slats(), roughness: 0.55, metalness: 0.25 }), awning: M(0xffffff, { map: stripes(), side: THREE.DoubleSide }), sign: M(0xffffff, { map: shopSigns(), roughness: 0.6 }),
    leaf: M(0x4f7d45), bark: M(0x5a3a22),
    bulb: M(0xfff1c8, { emissive: 0xffd28a, emissiveIntensity: 0 }),
    vc: detailed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }), "paint"),
  };
  const BOX = new THREE.BoxGeometry(1, 1, 1), TIN = new THREE.CylinderGeometry(1, 1, 1, 9), BAND = new THREE.CylinderGeometry(1, 1, 1, 9, 1, true);
  const DRAPE = new THREE.BoxGeometry(0.03, 1, 1, 1, 1, 8); { const p = DRAPE.getAttribute("position"); for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.cos(p.getZ(i) * Math.PI * 4) * 0.028); DRAPE.computeVertexNormals(); } // hanging cloth: two soft folds
  /** A shop awning (code-made: no kit has a striped one): one striped cloth from the wall over the front beam into its scalloped edge, so every stripe runs on; under it a timber frame that carries it: wall plate, rafters, front beam, on braces from the wall or (posts) on two posts to the ground. */
  const canopy = (side: number, zc: number, L: number, yw: number, posts = false) => {
    const D = 1.42, drop = 0.48, out = (k: number) => side * (WALK - k), top = (d: number) => yw - drop * (d / D), pos: number[] = [], uv: number[] = [];
    const tri = (...p: [number, number, number, number][]) => { for (const [d, y, z, i] of p) { pos.push(out(d), y, zc - L / 2 + z * L); uv.push(d / D, (i + 0.5) / 16); } }; // (i: its stripe, for the whole length of the cloth)
    const quad = (i: number, a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]) => tri([...a, i], [...b, i], [...c, i], [...a, i], [...c, i], [...d, i]);
    for (let i = 0; i < 16; i++) {
      const z0 = i / 16, z1 = (i + 1) / 16, sag = (d: number) => top(d) - 0.05 * Math.sin((d / D) * Math.PI);
      for (let k = 0; k < 4; k++) { const d0 = 0.04 + (k / 4) * (D - 0.04), d1 = 0.04 + ((k + 1) / 4) * (D - 0.04); quad(i, [d0, sag(d0), z0], [d1, sag(d1), z0], [d1, sag(d1), z1], [d0, sag(d0), z1]); }
      for (let j = 0; j < 4; j++) { const u0 = j / 4, u1 = (j + 1) / 4, low = (u: number) => top(D) - 0.13 - 0.12 * Math.sin(u * Math.PI); quad(i, [D, top(D), z0 + u0 / 16], [D + 0.02, low(u0), z0 + u0 / 16], [D + 0.02, low(u1), z0 + u1 / 16], [D, top(D), z0 + u1 / 16]); }
    }
    for (const [z, i] of [[0, 0], [1, 15]]) tri([0.04, yw, z, i], [0.04, top(D) - 0.1, z, i], [D, top(D), z, i], [0.04, top(D) - 0.1, z, i], [D, top(D) - 0.1, z, i], [D, top(D), z, i]); // the closed ends
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); put("awning", g, 0, 0, 0);
    const bar = (d0: number, y0: number, d1: number, y1: number, z: number, t: number) => { const x0 = out(d0), x1 = out(d1); put("wood", BOX, (x0 + x1) / 2, (y0 + y1) / 2, z, 0, 0, Math.atan2(y1 - y0, x1 - x0), Math.hypot(x1 - x0, y1 - y0), t, t); };
    const beam = top(1.3) - 0.13, end = L / 2 - 0.1, n = Math.max(2, Math.round(L / 1.2));
    put("wood", BOX, out(0.05), yw - 0.12, zc, 0, 0, 0, 0.09, 0.12, L - 0.06); put("wood", BOX, out(1.3), beam, zc, 0, 0, 0, 0.09, 0.1, L - 0.06);
    for (let k = 0; k <= n; k++) bar(0.05, yw - 0.1, 1.36, top(1.36) - 0.09, zc - end + (k / n) * end * 2, 0.05);
    for (const e of [-end, end]) { if (posts) { const x = out(1.3); put("wood", BOX, x, (beam + 0.16) / 2, zc + e, 0, 0, 0, 0.09, beam - 0.16, 0.09); solidBox(x - 0.08, zc + e - 0.08, x + 0.08, zc + e + 0.08, 2.2); bar(0.95, beam + 0.02, 1.28, beam - 0.34, zc + e, 0.05); } else bar(0.06, yw - 1.0, 1.24, beam - 0.03, zc + e, 0.075); }
  };

  // ground, road, sidewalks
  put("ground", new THREE.PlaneGeometry(900, 900), 0, 0, -300, 0, -Math.PI / 2);
  put("lane", new THREE.PlaneGeometry(3.7, 122), 0, 0.01, -39, 0, -Math.PI / 2); for (const s of [-1, 1]) put("road", new THREE.PlaneGeometry(ROAD - 1.85, 122), s * (1.85 + (ROAD - 1.85) / 2), 0.01, -39, 0, -Math.PI / 2); // stone down the middle, brick at the edges
  for (const s of [-1, 1]) put("sidewalk", rbox(WALK - ROAD, 0.16, 116, 0.04), s * (ROAD + (WALK - ROAD) / 2), 0.08, -42);

  // houses: two rows of Newari-style brick buildings
  for (const side of [-1, 1]) {
    let z = 6;
    while (z > -140) {
      const w = 5 + rnd() * 3.5, d = 9, floors = 2 + Math.floor(rnd() * 3), fh = 3.1, h = floors * fh + 0.6;
      const cx = side * (WALK + d / 2), cz = z - w / 2;
      live = cz > END;
      const box = new THREE.Box3(new THREE.Vector3(Math.min(cx - d / 2, cx + d / 2), 0, cz - w / 2), new THREE.Vector3(Math.max(cx - d / 2, cx + d / 2), h + 1, cz + w / 2));
      if (live) { colliders.push(box); houses.push(box); }
      const body = pick(village ? ["brickA", "brickB", "plaster", "brickC", "plaster"] : ["brickA", "brickB", "brickC", "brickA", "plaster"]);
      const brick = body !== "plaster", paint = brick ? 0 : dpick([0xe9dcc0, 0xbcd3dd, 0xe2a58a, 0xc6d8b8, 0xe8c87a, 0xd9c4a3]); // plaster houses get painted fronts
      const cafe = side > 0 && Math.abs(cz - CAFE_Z) < w / 2; // the cyber café is this house
      if (!brick && village && !cafe) { // a kit house: its front on the building line, facing the street
        if (live) { kitHouses.push({ x: side * (WALK + 4), y: 0, z: cz, ry: side < 0 ? Math.PI / 2 : -Math.PI / 2, w: Math.max(2, Math.round(w / 2)), d: 4, floors, paint, blind: "back", modern: rnd() < 0.5, tin: rnd() < 0.3 ? dpick([0x3a5a8a, 0x8a3a2a, 0x6b6f75]) : undefined }); painted++; doors.push([side * WALK, cz, 0.16]); }
        z -= w + (rnd() < 0.15 ? 2.5 : 0); continue;
      }
      const kitBrick = !!village && (brick || cafe); // brick houses: kit walls (stone modules tinted brick-red); so is the café, with a glass shopfront
      const nm = Math.max(2, Math.round(w / 2)), wk = kitBrick ? nm * 2 : w; // the kit house is whole 2 m modules wide
      const hb = kitBrick ? floors * 3.12 : h; // the roof line: the kit's floors are 3.12 m
      const doorAt = cafe ? Math.min(nm - 1, Math.max(0, Math.round((CAFE_Z - (cz - wk / 2 + 1)) / 2))) : side < 0 ? nm - 1 : 0; // the café's door: the module nearest its doorway spot
      if (kitBrick && live) kitHouses.push({ x: side * (WALK + 4), y: 0, z: cz, ry: side < 0 ? Math.PI / 2 : -Math.PI / 2, w: nm, d: 4, floors, paint: BRICK[(brick ? body : "brickA") as "brickA"], blind: "back", modern: true, doorAt, open: cafe });
      if (cafe && kitBrick && live) cafeAt = { cz, wk, nm, floors };
      skip = kitBrick;
      if (brick) put(body, rbox(d, h, w - 0.08, 0.1), cx, h / 2, cz);
      else { v(rbox(d, h, w - 0.08, 0.1), paint, cx, h / 2, cz); if (live) painted++; }
      const face = side * WALK; // street-facing wall plane
      const out = (k: number) => face - side * k; // k metres out from the facade, toward the street
      let low = false; // a balcony right above the shop
      const newari = brick && drnd() < 0.45, shutters = !brick || drnd() < 0.35, shutterCol = dpick([0x3f6b4a, 0x3a5a8a, 0x6a4228, 0x8a3a2a]);
      for (let f = 1; f <= floors; f++) {
        put("trim", rbox(0.18, 0.16, w - 0.1, 0.04), face - side * 0.06, f * fh, cz); // floor bands
        if (f === 1) continue;
        const n = w > 7 ? 3 : 2;
        for (let k = 0; k < n; k++) {
          const wz = cz + (k - (n - 1) / 2) * (w / n);
          put("wood", rbox(0.22, 1.55, 1.05, 0.03), face - side * 0.08, (f - 1) * fh + 1.6, wz); // carved wooden frame
          put("glass", BOX, face - side * 0.12, (f - 1) * fh + 1.55, wz, 0, 0, 0, 0.1, 1.2, 0.75);
          put("wood", BOX, face - side * 0.2, (f - 1) * fh + 1.55, wz, 0, 0, 0, 0.06, 1.2, 0.06); // mullion
          put("wood", BOX, face - side * 0.16, (f - 1) * fh + 2.5, wz, 0, 0, 0, 0.3, 0.14, 1.25); // lintel
          const wy = (f - 1) * fh + 1.55;
          if (newari) { // a carved Newari window: a lattice over the glass and a carved crest over the lintel
            for (const a of [-0.8, 0.8]) for (const dz of [-0.22, 0.22]) put("wood", BOX, out(0.14), wy, wz + dz, 0, a, 0, 0.03, 1.25, 0.035);
            put("wood", BOX, out(0.2), wy + 1.12, wz, 0, 0, 0, 0.16, 0.22, 0.95);
            for (const dz of [-0.36, 0, 0.36]) put("wood", BOX, out(0.24), wy + 1.28, wz + dz, 0, 0, 0, 0.1, 0.12, 0.16);
          } else if (shutters) for (const s of [-1, 1]) { // painted shutters, folded open against the wall
            v(BOX, shutterCol, out(0.05), wy, wz + s * 0.8, 0, 0, 0, 0.04, 1.25, 0.5);
            for (const dy of [-0.35, 0, 0.35]) v(BOX, new THREE.Color(shutterCol).multiplyScalar(0.75).getHex(), out(0.075), wy + dy, wz + s * 0.8, 0, 0, 0, 0.015, 0.05, 0.44);
          }
        }
        skip = false; // (the balconies stay code-made: the kit has none)
        if (rnd() < 0.35) { // balcony: on one window's axis, clear of the poles on the sidewalk; in a kit house that window becomes its door
          const fl = f - 1, y0 = kitBrick ? fl * 3.12 : fl * fh, n2 = kitBrick ? nm : n, step = kitBrick ? 2 : w / n, zOf = (k: number) => cz + side * (k - (n2 - 1) / 2) * step;
          const poleAt = (z: number) => { const m = (((z - (side > 0 ? -9 : 2)) % 22) + 22) % 22; return Math.min(m, 22 - m) < 1.7; };
          const ks = Array.from({ length: n2 }, (_, k) => k).filter((k) => !poleAt(zOf(k)) && !(cafe && fl === 1)).sort((a, b) => Math.abs(zOf(a) - cz) - Math.abs(zOf(b) - cz)), k = ks[0], bz = k === undefined ? cz : zOf(k);
          if (k !== undefined && fl === 1) low = true;
          if (live && k !== undefined) colliders.push(new THREE.Box3(new THREE.Vector3(Math.min(face, out(0.95)), y0 - 0.1, bz - 1.2), new THREE.Vector3(Math.max(face, out(0.95)), y0 + 1.1, bz + 1.2))); // (for the camera)
          if (k === undefined) skip = true; // (no free spot: no balcony, but its draws still run)
          else if (kitBrick && live) (kitHouses[kitHouses.length - 1].balconies ??= []).push([fl, k]);
          put("wood", rbox(0.95, 0.12, 2.3, 0.03), out(0.475), y0 + 0.04, bz); // the floor
          for (const s of [-0.85, 0.85]) { put("wood", BOX, out(0.4), y0 - 0.26, bz + s, 0, 0, side * 0.8, 0.09, 0.85, 0.12); put("wood", BOX, out(0.45), y0 - 0.06, bz + s, 0, 0, 0, 0.9, 0.1, 0.12); } // carved struts under it
          for (let b = 0; b <= 8; b++) put("wood", BOX, out(0.9), y0 + 0.55, bz - 1.1 + b * 0.275, 0, 0, 0, b % 4 ? 0.035 : 0.075, 0.95, b % 4 ? 0.035 : 0.075); // the railing: posts and thin bars
          for (const s of [-1.1, 1.1]) for (let b = 1; b < 4; b++) put("wood", BOX, out(b * 0.225), y0 + 0.55, bz + s, 0, 0, 0, 0.035, 0.95, 0.035);
          for (const y of [0.2, 1.04]) { put("wood", BOX, out(0.9), y0 + y, bz, 0, 0, 0, 0.09, 0.06, 2.3); for (const s of [-1.1, 1.1]) put("wood", BOX, out(0.45), y0 + y, bz + s, 0, 0, 0, 0.9, 0.06, 0.08); }
          for (let p = 0; p < 1 + Math.floor(drnd() * 3); p++) { // pots in the corners, out of the doorway: the kit's houseplants, or simple ones
            const pz = bz + (p % 2 ? 0.86 : -0.86), px = out(p < 2 ? 0.68 : 0.25), t = drnd(), c = dpick([0x4d7d3b, 0x5b8a40, 0xc0392b, 0xe8a020]);
            if (live && !skip && furnish((["plant1", "plant2", "plant3"] as const)[p % 3], px, pz, t * 6, y0 + 0.1, 0.42)) continue;
            v(new THREE.CylinderGeometry(0.13, 0.1, 0.22, 8), 0x9a4e34, px, y0 + 0.21, pz); v(new THREE.IcosahedronGeometry(0.18, 1), c, px, y0 + 0.44, pz);
          }
        }
        skip = kitBrick;
      }
      skip = kitBrick;
      // ground floor: a front door (at the -z end), and on most houses a shop beside it: a rolling shutter, down or up
      const hasShop = rnd() < 0.7;
      if (kitBrick && live && hasShop && !cafe) kitHouses[kitHouses.length - 1].shop = true;
      const dz0 = kitBrick ? cz - wk / 2 + 1 : hasShop || cafe ? cz - w / 2 + 0.85 : cz; // the door (a kit house's: its end module)
      if (!cafe) {
        const steps = 1 + (drnd() < 0.5 ? 1 : 0), sill = 0.16 + 0.15 * steps, top = sill + 2.05, frame = brick ? 0x5a3420 : new THREE.Color(paint).multiplyScalar(0.62).getHex();
        for (let i = 1; i <= steps; i++) v(BOX, 0x8f8a80, out(0.15 + 0.3 * (steps - i)), 0.16 + (0.15 * i) / 2, dz0, 0, 0, 0, 0.3, 0.15 * i, 1.3); // the steps up from the sidewalk
        v(BOX, 0x3a2416, out(0.03), sill + 1.025, dz0, 0, 0, 0, 0.05, 2.05, 0.95); // the door
        for (const dy of [0.5, 1.4]) v(BOX, 0x4a3020, out(0.06), sill + dy, dz0, 0, 0, 0, 0.02, 0.6, 0.7); // its raised panels
        v(BOX, 0xc9a032, out(0.08), sill + 1.0, dz0 + 0.33, 0, 0, 0, 0.04, 0.12, 0.04); // the handle
        for (const s of [-1, 1]) v(BOX, frame, out(0.06), sill + 1.06, dz0 + s * 0.53, 0, 0, 0, 0.12, 2.2, 0.12); // the frame
        v(BOX, frame, out(0.08), top + 0.1, dz0, 0, 0, 0, 0.16, 0.2, 1.24); // the head
        skip = false; // the canopy and the shops stay code-made on top of the kit facade
        if (drnd() < 0.4) { // a small tiled hood over the door, on carved brackets
          drnd(); const hy = top + 0.3;
          put("roof", BOX, out(0.3), hy, dz0, 0, 0, side * -0.55, 0.72, 0.07, 1.5); put("wood", BOX, out(0.3), hy - 0.06, dz0, 0, 0, side * -0.55, 0.68, 0.05, 1.42); put("wood", BOX, out(0.6), hy - 0.21, dz0, 0, 0, 0, 0.06, 0.12, 1.5);
          for (const s of [-1, 1]) { put("wood", BOX, out(0.27), hy - 0.32, dz0 + s * 0.62, 0, 0, side * -0.85, 0.07, 0.72, 0.08); put("wood", BOX, out(0.04), hy - 0.32, dz0 + s * 0.62, 0, 0, 0, 0.08, 0.7, 0.1); }
        }
        if (live) doors.push([face, dz0, sill]);
      } else if (live) doors.push([face, CAFE_Z, 0.16]); // the café's door
      if (hasShop) {
        const sh = pick(["shutterB", "shutterG", "shutterR", "plaster2"]);
        const s0 = cafe ? cz - w * 0.35 : dz0 + 0.7, s1 = cz + wk / 2 - 0.2, sw = Math.max(1.2, s1 - s0), sc = (s0 + s1) / 2, tea = live && side < 0 && Math.abs(TEA_Z - sc) < sw / 2 + 1.2; // (the tea stall has its own board and shelf)
        if (drnd() < 0.45 && !cafe) { // the shutter is rolled up: the lit shop inside, its shelves of goods, the drum at the top
          put("glass", BOX, out(0.02), 1.2, sc, 0, 0, 0, 0.06, 2.1, sw - 0.2);
          for (let r = 0; r < 3; r++) {
            v(BOX, 0x5b3d28, out(0.1), 0.42 + r * 0.55, sc, 0, 0, 0, 0.16, 0.03, sw - 0.24); // the shelf
            for (let k = 0; k < Math.floor(sw / 0.35); k++) { // tins and packets with pale labels, each a little different
              const c = dpick([0xc23a30, 0x2f62b0, 0xe2b13a, 0x3f8f58, 0xe6ddc8, 0xc85a8c]), n = (k * 7 + r * 5) % 4, zz = s0 + 0.24 + k * 0.33, y = 0.435 + r * 0.55, h = 0.22 + n * 0.035, q = 0.075 + (n % 2) * 0.012;
              v(TIN, c, out(0.1), y + h / 2, zz, 0, 0, 0, q, h, q); v(BAND, n % 2 ? 0xe9e2d0 : 0xd9c9a4, out(0.1), y + h * 0.5, zz, 0, 0, 0, q * 1.03, h * 0.42, q * 1.03);
              if (n !== 2) v(TIN, n ? 0xe4dcc8 : 0x3a3f46, out(0.1), y + 0.09, zz + 0.165, 0, 0, 0, 0.055, 0.18, 0.055);
            }
          }
          put(sh, new THREE.CylinderGeometry(0.14, 0.14, sw, 12), out(0.14), 2.42, sc, 0, Math.PI / 2);
        } else if (!(cafe && kitBrick)) { // (the kit café has a glass front instead of a shutter)
          put(sh, BOX, out(0.05), 1.25, sc, 0, 0, 0, 0.12, 2.3, sw);
          for (let y = 0.3; y < 2.35; y += 0.2) put(sh, BOX, out(0.12), y, sc, 0, 0, 0, 0.05, 0.07, sw); // the shutter's ribs
          if (live && !tea && houses.length % 2 === 0) { // a cloth seller: shawls and dhaka lengths on a rail in front of the closed shutter
            const C = [0x8f2a2c, 0xc07a34, 0x2f5f62, 0x6a2c48, 0xc9a04e, 0x39476e, 0xa85a5c, 0x4c6a44, 0xd9cdb2]; v(BOX, 0x3a2416, out(0.36), 2.2, sc, 0, 0, 0, 0.03, 0.03, sw - 0.1);
            for (let k = 0; k < Math.floor(sw / 0.3); k++) { const l = 1.0 + 0.17 * ((k * 5) % 4), zz = s0 + 0.2 + k * 0.3, c = C[(k * 4 + houses.length) % 9]; v(DRAPE, c, out(0.36), 2.22 - l / 2, zz, k % 2 ? 0.1 : -0.08, 0, 0, 1, l, 0.29); v(DRAPE, C[(k * 4 + houses.length + 4) % 9], out(0.366), 2.22 - l + 0.12, zz, k % 2 ? 0.1 : -0.08, 0, 0, 1.12, 0.09, 0.292); }
          }
        }
        const shade = rnd() < 0.6 && !(cafe && kitBrick);
        if (shade) {
          canopy(side, sc, sw + 0.4, 2.7, tea);
          if (live) colliders.push(new THREE.Box3(new THREE.Vector3(Math.min(face, out(1.4)), 2.5, sc - sw / 2 - 0.2), new THREE.Vector3(Math.max(face, out(1.4)), 3.1, sc + sw / 2 + 0.2)));
        }
        if (!(cafe && kitBrick) && !tea) { const L = Math.min(sw, w * 0.55), row = houses.length % SHOPS.length, g = BOX.clone(), uv = g.getAttribute("uv"); for (let i = 0; i < uv.count; i++) uv.setY(i, (SHOPS.length - 1 - row + uv.getY(i)) / SHOPS.length); const d = low ? 1.02 : 0.2, y = low ? 2.86 : shade ? 3.03 : 2.95; put("sign", g, out(d), y, sc, 0, 0, 0, 0.08, 0.46, L); put("wood", BOX, out(d - 0.05), y, sc, 0, 0, 0, 0.07, 0.54, L + 0.08); for (const e of [-0.36, 0.36]) put("wood", BOX, low ? out(d - 0.04) : out(0.08), low ? 3.12 : y, sc + e * L, 0, 0, 0, low ? 0.05 : 0.18, low ? 0.2 : 0.07, 0.05); } // the board on its own frame: on the wall above the awning, or hung from the balcony. Never on the cloth
      }
      if (live) { // a tiled eave along the front on carved struts, shallower where a pole stands
        skip = false;
        const polar = polesAt.some((p) => Math.abs(p - cz) < w / 2 + 0.6) , deep = polar ? 0.6 : 1.0, len = (kitBrick ? wk : w) - 0.05, run = Math.hypot(deep + 0.1, 0.42), g = new THREE.BufferGeometry(), x0 = face + side * 0.1, x1 = out(deep), z0 = cz - len / 2, z1 = cz + len / 2, yt = hb + 0.4, yb = hb - 0.02, q: [number, number, number, number, number][] = [[x0, yt, z0, 0, run], [x0, yt, z1, len, run], [x1, yb, z1, len, 0], [x1, yb, z0, 0, 0]];
        const tri = [0, 1, 2, 0, 2, 3].map((i) => q[i]); g.setAttribute("position", new THREE.Float32BufferAttribute(tri.flatMap((p) => p.slice(0, 3)), 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(tri.flatMap((p) => [p[3] / 1.6, p[4] / 1.6]), 2)); g.computeVertexNormals(); if (g.getAttribute("normal").getY(0) < 0) { const n = g.getAttribute("normal"); for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
        put("roof", g, 0, 0, 0); put("wood", BOX, (x0 + x1) / 2, (yt + yb) / 2 - 0.05, cz, 0, 0, side * 0.36, deep + 0.12, 0.05, len); put("wood", BOX, x1, yb - 0.02, cz, 0, 0, 0, 0.05, 0.13, len);
        for (let k = 0, m = Math.max(3, Math.round(len / 1.1)); k < m; k++) { const zz = z0 + ((k + 0.5) / m) * len; put("wood", BOX, out(deep * 0.45), hb - 0.42 * deep - 0.06, zz, 0, 0, side * 0.86, 0.09, 1.2 * deep, 0.11); }
      }
      skip = kitBrick; // the kit's flat roof replaces the code slab
      // roof: pagoda tiers on some, flat roof with water tanks and railings on most (very Kathmandu)
      if (rnd() < 0.3) {
        const r1 = new THREE.ConeGeometry(Math.max(d, w) * 0.78, 2.2, 4, 1);
        skip = false; put("roof", r1, cx, hb + 1.1, cz, Math.PI / 4, 0, 0, d / Math.max(d, w), 1, w / Math.max(d, w));
      } else {
        put("trim", rbox(d, 0.25, w - 0.08, 0.05), cx, h + 0.12, cz); // (not on kit houses)
        skip = false;
        put("tank", new THREE.CylinderGeometry(0.55, 0.55, 1.1, 14), cx + side * 1.5, hb + 0.8, cz + (rnd() - 0.5) * (w - 2));
        if (rnd() < 0.5) put("tank", new THREE.CylinderGeometry(0.45, 0.45, 0.9, 14), cx - side * 1.2, hb + 0.7, cz + (rnd() - 0.5) * (w - 2));
        put("wire", BOX, face - side * 0.1, hb + 0.75, cz, 0, 0, 0, 0.05, 0.05, w - 0.2);
        for (let pz = cz - w / 2 + 0.3; pz < cz + w / 2; pz += 0.9) put("steel", BOX, out(0.08), hb + 0.45, pz, 0, 0, 0, 0.04, 0.6, 0.04); // railing posts
        if (drnd() < 0.35) { // a satellite dish on its stand, looking south-ish
          const dzs = cz + (drnd() - 0.5) * (w - 2);
          put("steel", new THREE.CylinderGeometry(0.42, 0.14, 0.1, 16), cx - side * 2.5, hb + 0.95, dzs, 0, 0.9, side * 0.4);
          put("steel", BOX, cx - side * 2.5, hb + 0.55, dzs, 0, 0, 0, 0.05, 0.6, 0.05);
        }
        if (drnd() < 0.3) v(rbox(2.2, 2.3, 2.4, 0.05), brick ? 0xb0583a : paint, cx + side * 2.2, hb + 1.15, cz + (drnd() - 0.5) * Math.max(0, w - 3)); // the stair head
      }
      skip = false;
      z -= w + (rnd() < 0.15 ? 2.5 : 0);
    }
    live = true;
  }
  // behind the start: two more houses, an old brick gate over the lane, and the houses of the cross street beyond it
  const GZ = 15.2, extra: House[] = [
    { x: -(WALK + 4), y: 0, z: 10, ry: Math.PI / 2, w: 4, d: 4, floors: 3, paint: BRICK.brickB, modern: true }, { x: WALK + 4, y: 0, z: 10, ry: -Math.PI / 2, w: 4, d: 4, floors: 4, paint: BRICK.brickA, modern: true },
    ...[[-10, 3, BRICK.brickC], [-2, 4, 0xe2c08a], [6, 3, BRICK.brickB], [14, 4, 0xbcd3dd]].map(([x, floors, paint]) => ({ x, y: 0, z: 25.5, ry: Math.PI, w: 4, d: 4, floors, paint, modern: true })),
  ];
  for (const h of extra) { const [x0, z0, x1, z1, y1] = houseBox(h); colliders.push(new THREE.Box3(new THREE.Vector3(x0 + 0.2, 0, z0 + 0.2), new THREE.Vector3(x1 - 0.2, y1, z1 - 0.2))); }
  put("road", new THREE.PlaneGeometry(40, 5.6), 0, 0.012, 18.7, 0, -Math.PI / 2);
  { // the gate (code-made: the kits' arches are European): brick pillars with niches, carved beams, two tiled roofs and a gilded pinnacle
    const bricks: THREE.BufferGeometry[] = [], brick = (g: THREE.BufferGeometry, x: number, y: number, z: number, c = BRICK.brickA) => bricks.push(tint(g, c).translate(x, y, z));
    for (const s of [-1, 1]) {
      const x = s * (WALK - 0.75);
      brick(new THREE.BoxGeometry(1.5, 4.3, 1.5), x, 2.15, GZ); brick(new THREE.BoxGeometry(1.75, 0.7, 1.75), x, 0.35, GZ, BRICK.brickC); brick(new THREE.BoxGeometry(1.7, 0.22, 1.7), x, 4.2, GZ, BRICK.brickC);
      for (const f of [-1, 1]) { put("wood", BOX, x, 2.1, GZ + f * 0.76, 0, 0, 0, 0.8, 1.25, 0.08); put("glass", BOX, x, 2.05, GZ + f * 0.79, 0, 0, 0, 0.5, 0.9, 0.06); put("gold", new THREE.CylinderGeometry(0.15, 0.08, 0.09, 12), x, 1.66, GZ + f * 0.86); put("bulb", new THREE.SphereGeometry(0.045, 8, 6), x, 1.75, GZ + f * 0.86, 0, 0, 0, 1, 1.7, 1); put("wood", BOX, x, 2.82, GZ + f * 0.8, 0, 0, 0, 1.05, 0.14, 0.2); } // a lamp niche
      for (const f of [-1, 1]) put("wood", BOX, x - s * 1.05, 3.75, GZ + f * 0.5, 0, 0, s * 0.8, 0.12, 1.1, 0.14); // struts
      colliders.push(new THREE.Box3(new THREE.Vector3(x - 0.85, 0, GZ - 0.85), new THREE.Vector3(x + 0.85, 4.4, GZ + 0.85)));
      const leaf = Math.abs(x) - 0.75, mid = (s * leaf) / 2; // a closed leaf of thick planks, cross rails and brass bosses
      for (let k = 0; k < 7; k++) put("wood", BOX, (s * leaf * (k + 0.5)) / 7, 2.1, GZ - (k % 2) * 0.015, 0, 0, 0, leaf / 7 - 0.015, 4.2, 0.09);
      put("wood", BOX, mid, 2.12, GZ + 0.05, 0, 0, 0, leaf, 4.3, 0.04); // backed, so no light shows between the planks
      for (const y of [0.55, 2.1, 3.65]) { put("wood", BOX, mid, y, GZ - 0.08, 0, 0, 0, leaf - 0.06, 0.2, 0.07); for (let k = 0; k < 5; k++) put("gold", new THREE.SphereGeometry(0.05, 6, 4), (s * leaf * (k + 0.5)) / 5, y, GZ - 0.12); }
      put("gold", new THREE.TorusGeometry(0.13, 0.022, 6, 14), s * 0.22, 1.45, GZ - 0.14); // its ring
      colliders.push(new THREE.Box3(new THREE.Vector3(Math.min(0, s * leaf), 0, GZ - 0.15), new THREE.Vector3(Math.max(0, s * leaf), 4.2, GZ + 0.15)));
    }
    brick(new THREE.BoxGeometry(WALK * 2 - 1.4, 1.5, 1.1), 0, 5.35, GZ, BRICK.brickB); // the room over the gate
    for (const [y, h, d] of [[4.4, 0.24, 1.6], [4.62, 0.14, 1.3], [6.1, 0.16, 1.5]]) put("wood", BOX, 0, y, GZ, 0, 0, 0, WALK * 2 - 0.4, h, d);
    for (const x of [-2.4, 0, 2.4]) for (const f of [-1, 1]) { put("wood", BOX, x, 5.35, GZ + f * 0.57, 0, 0, 0, 1.25, 1.1, 0.1); put("glass", BOX, x, 5.35, GZ + f * 0.61, 0, 0, 0, 0.95, 0.82, 0.06); for (let b = -3; b <= 3; b++) for (const a of [-0.7, 0.7]) put("wood", BOX, x + b * 0.14, 5.35, GZ + f * 0.65, 0, 0, a, 0.03, 0.9, 0.03); } // lattice windows
    const roof = (y: number, w: number, d: number, h: number) => { const g = new THREE.CylinderGeometry(0.5 * Math.SQRT1_2 * 0.5, Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4); put("roof", g, 0, y + h / 2, GZ, 0, 0, 0, w, h, d); put("wood", BOX, 0, y - 0.03, GZ, 0, 0, 0, w, 0.1, d); };
    roof(6.25, WALK * 2 + 0.9, 3.4, 1.05); brick(new THREE.BoxGeometry(3, 0.8, 0.9), 0, 7.5, GZ); roof(7.9, 4.6, 2.3, 1);
    put("gold", new THREE.SphereGeometry(0.24, 12, 8), 0, 9.05, GZ); put("gold", new THREE.ConeGeometry(0.13, 0.7, 10), 0, 9.5, GZ);
    colliders.push(new THREE.Box3(new THREE.Vector3(-WALK, 4.2, GZ - 1.7), new THREE.Vector3(WALK, 9.5, GZ + 1.7)));
    const g = new THREE.Mesh(mergeGeometries(bricks)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })); g.castShadow = g.receiveShadow = true; g.name = "old-gate"; scene.add(g); brickFronts(g);
  }
  if (village) kitHouses.push(...extra);
  if (village && kitHouses.length) for (const w of buildVillage(scene, village, kitHouses)) if (w.name === "village-stone") brickFronts(w);
  if (cafeAt) { // the cyber café's fittings behind its glass front: floor, the row of PCs (screens to the street), the counter, a plant, ceiling lights
    const { cz, wk, nm } = cafeAt, X0 = WALK, face = WALK - 0.02;
    put("trim", rbox(0.34, 0.45, wk, 0.04), face - 0.02, 2.9, cz); // the beam over the shopfront
    put("wood", BOX, face - 0.04, 0.07, cz, 0, 0, 0, 0.14, 0.14, wk); // the sill
    for (let k = 0; k <= nm; k++) put("wood", BOX, face - 0.05, 1.4, cz - wk / 2 + k * 2, 0, 0, 0, 0.12, 2.7, 0.12); // the frame's posts between the panes
    canopy(1, cz, wk - 0.4, 3.42);
    colliders.push(new THREE.Box3(new THREE.Vector3(X0 - 1.4, 2.9, cz - wk / 2), new THREE.Vector3(X0, 3.5, cz + wk / 2)));
    put("k-floor", tint(new THREE.PlaneGeometry(7.2, wk - 0.6), 0x7a6046), X0 + 4, 0.03, cz, 0, -Math.PI / 2);
    const n = wk >= 8 ? 4 : 3;
    for (let i = 0; i < n; i++) { const z = cz + (i - (n - 1) / 2) * 1.7; desk(X0 + 3.4, z, -Math.PI / 2); monitor(X0 + 3.4, z, -Math.PI / 2); chair(X0 + 2.55, z, -Math.PI / 2); }
    counterRun(X0 + 7.2, cz - 0.9, ["counter", "counter", "counter"], Math.PI / 2);
    furnish("plant2", X0 + 0.7, cz + wk / 2 - 0.7);
    for (const dz of [-1.5, 1.5]) furnish("ceilinglamp", X0 + 3.4, cz + dz, 0, FLOOR_H);
  }

  // the stupa at the end of the street
  for (let i = 0; i < 3; i++) put("white", rbox(26 - i * 5, 1.1, 26 - i * 5, 0.15), STX, 0.55 + i * 1.1, SZ);
  put("white", new THREE.SphereGeometry(9, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), STX, 3.3, SZ);
  put("gold", new THREE.ConeGeometry(2.4, 10, 24, 1, true), STX, 17.3, SZ);
  for (let i = 0; i < 9; i++) put("gold", new THREE.TorusGeometry(2.2 - i * 0.2, 0.12, 6, 24), STX, 13 + i * 1, SZ, 0, Math.PI / 2);
  put("gold", new THREE.ConeGeometry(1.5, 0.6, 24), STX, 22.6, SZ);
  // the painted eyes on the harmika, drawn once into a canvas texture
  const eyes = document.createElement("canvas"); eyes.width = 256; eyes.height = 256;
  {
    const c = eyes.getContext("2d")!;
    c.fillStyle = "#f4efe6"; c.fillRect(0, 0, 256, 256);
    c.lineCap = "round";
    for (const s of [-1, 1]) {
      c.strokeStyle = "#1a1a2a"; c.lineWidth = 7; c.beginPath(); c.moveTo(128 + s * 18, 92); c.quadraticCurveTo(128 + s * 52, 70, 128 + s * 88, 96); c.stroke();
      c.fillStyle = "#ffffff"; c.beginPath(); c.ellipse(128 + s * 52, 118, 34, 15, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "#1a1a2a"; c.lineWidth = 4; c.stroke();
      c.fillStyle = "#2a3e8a"; c.beginPath(); c.arc(128 + s * 50, 120, 11, 0, Math.PI * 2); c.fill();
      c.fillStyle = "#111"; c.beginPath(); c.arc(128 + s * 50, 120, 5, 0, Math.PI * 2); c.fill();
    }
    c.strokeStyle = "#d0502a"; c.lineWidth = 8; c.beginPath(); c.moveTo(128, 140); c.bezierCurveTo(150, 150, 150, 185, 128, 200); c.stroke();
    c.fillStyle = "#d0502a"; c.beginPath(); c.arc(128, 64, 8, 0, Math.PI * 2); c.fill();
  }
  const eyeTex = new THREE.CanvasTexture(eyes); eyeTex.colorSpace = THREE.SRGBColorSpace;
  const harmika = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.6, 4.2), new THREE.MeshStandardMaterial({ map: eyeTex, roughness: 0.8 }));
  harmika.position.set(STX, 13.2 - 1.8 + 0.1, SZ); harmika.castShadow = true; scene.add(harmika);

  // Himalayas far away (haze makes them pale); code-made: no kit has a snow range
  const peaks: [number, number, number, number][] = [];
  for (let i = 0; i < 14; i++) {
    const x = -900 + i * 140 + (rnd() - 0.5) * 80, z = -480 - rnd() * 150, h = 240 + rnd() * 200, r = 150 + rnd() * 90;
    rnd(); rnd(); peaks.push([x, z, h * 0.36, r]); // (two spare draws: the layout keeps its numbers)
  }
  const range = snowRange(peaks); range.scale.y = 2.2; scene.add(range); // tall enough to show between the roofs

  // utility poles + tangled power lines
  const poles: THREE.Vector3[] = [];
  for (let z = 2; z > -62; z -= 22) for (const s of [-1, 1]) {
    const x = s * (ROAD + 0.6), zz = z + (s > 0 ? -11 : 0);
    if (!(live && furnishPlain("wood", "epole", x, zz))) { // Kenney's electricity pole in the concrete material (crossarm at 8.4 m), or the old pole
      put("concrete", new THREE.CylinderGeometry(0.11, 0.16, 9, 8), x, 4.5, zz);
      put("concrete", BOX, x, 8.4, zz, 0, 0, 0, 1.6, 0.12, 0.12);
    }
    poles.push(new THREE.Vector3(x, 8.4, zz)); polesXZ.push([x, zz]); solidPost(x, zz, 0.16);
  }
  function catenary(a: THREE.Vector3, b: THREE.Vector3, sag: number, r = 0.018) {
    const mid = a.clone().lerp(b, 0.5); mid.y -= sag;
    put("wire", new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b), 16, r, 4, false), 0, 0, 0);
  }
  const L = poles.filter((p) => p.x < 0), R = poles.filter((p) => p.x > 0);
  for (const row of [L, R]) for (let i = 0; i < row.length - 1; i++) for (let k = 0; k < 4; k++) {
    const o = new THREE.Vector3((k - 1.5) * 0.35, 0, 0);
    catenary(row[i].clone().add(o), row[i + 1].clone().add(o), 0.9 + k * 0.35);
  }
  for (let i = 0; i < Math.min(L.length, R.length); i++) for (let k = 0; k < 3; k++)
    catenary(L[i].clone().add(new THREE.Vector3(0.4, -k * 0.25, 0)), R[i].clone().add(new THREE.Vector3(-0.4, -k * 0.3, 0)), 1.2 + k * 0.4);

  // street lamps (light up at dusk)
  for (let z = -8; z > -50; z -= 26) for (const s of [-1, 1]) {
    const x = s * (ROAD + 0.4), zz = z + (s > 0 ? -13 : 0);
    if (live && lampPost("vc", x, zz, s)) { const [hx, hy] = lampHead(s); put("bulb", new THREE.SphereGeometry(0.16, 12, 8), x + hx, hy, zz, 0, 0, 0, 1.5, 0.5, 1.5); } // Kenney's steel lamp, our glowing bulb in its head
    else {
    put("concrete", new THREE.CylinderGeometry(0.06, 0.08, 5.2, 8), x, 2.6, zz);
    put("concrete", BOX, x - s * 0.5, 5.15, zz, 0, 0, 0, 1, 0.08, 0.08);
    put("bulb", new THREE.SphereGeometry(0.18, 12, 8), x - s * 0.95, 4.95, zz);
    }
    solidPost(x, zz, 0.08);
  }

  // trees
  // (out of the house rows: before the first house, and behind the rows where they rise over the roofs)
  for (const [x, z, s] of [[-7.5, 9.6, 1], [17.5, -22, 1.7], [-17.5, -52, 1.7], [-9, -78, 1], [16, -80, 1], [-16, -90, 1]]) {
    if (!nature) put("bark", new THREE.CylinderGeometry(0.16, 0.24, 3.2, 8), x, 1.6 * s, z, 0, 0, 0, s, s, s);
    for (let k = 0; k < 5; k++) { const r = 1.3 + rnd() * 0.7, ox = (rnd() - 0.5) * 1.8 * s, oy = (3.6 + rnd() * 1.6) * s, oz = (rnd() - 0.5) * 1.8 * s; if (!nature) put("leaf", new THREE.IcosahedronGeometry(r, 1), x + ox, oy, z + oz, 0, 0, 0, s, s, s); } // (the same draws either way: the layout keeps its numbers)
    if (nature) { plants.push({ kind: "tree", x, y: 0, z, s: 0.62 * s, ry: x * 1.7 + z }); for (const a of [0.6, 2.9]) plants.push({ kind: "bush", x: x + Math.cos(a) * 1.4 * s, y: 0, z: z + Math.sin(a) * 1.4 * s, s: 0.45 + 0.1 * s, ry: a * 3 }); }
    trees.push([x, z]); solidPost(x, z, 0.24 * s);
  }

  pagoda(5, -101, 0, 1.45); // the old temple beyond the school, over its roof
  // potted plants by the doors and shops, against the walls (the kit's houseplants), clear of the walkers
  doors.forEach(([f, z], k) => { if (Math.abs(z - TEA_Z) < 3 || Math.abs(z - CAFE_Z) < 4 || k % 3 === 2) return; const x = f - Math.sign(f) * 0.34, zz = z - 0.95; if (furnish((["plant2", "plant1", "plant3"] as const)[k % 3], x, zz, k * 1.7, 0.16, 0.85)) solidPost(x, zz, 0.2); });

  // Galaxy Public School closes the end of the street (a T-junction): gate across the road, courtyard, two-storey building, flagpole
  {
    const bw = 26, bd = 8, bh = 7, FZ = GATE_Z - 4.5; // building width (x), depth (z), height; z of its front wall
    const cz = FZ - bd / 2;
    put("cream", rbox(bw, bh, bd, 0.1), 0, bh / 2, cz);
    put("blueBand", BOX, 0, 3.45, FZ + 0.04, 0, 0, 0, bw + 0.05, 0.55, 0.1); // blue band between the floors
    put("blueBand", BOX, 0, 0.35, FZ + 0.04, 0, 0, 0, bw + 0.05, 0.7, 0.1); // and a blue plinth
    put("cream", rbox(bw + 0.3, 0.3, bd + 0.3, 0.05), 0, bh + 0.15, cz);
    for (const dz of [-bd / 2, bd / 2]) put("cream", BOX, 0, bh + 0.55, cz + dz, 0, 0, 0, bw + 0.3, 0.6, 0.2); // flat roof with a low parapet
    for (const dx of [-bw / 2, bw / 2]) put("cream", BOX, dx, bh + 0.55, cz, 0, 0, 0, 0.2, 0.6, bd + 0.3);
    for (const row of [1.9, 5.3]) for (let k = 0; k < 8; k++) {
      const wx = (k - 3.5) * 3.4;
      put("trim", BOX, wx, row, FZ + 0.06, 0, 0, 0, 1.5, 1.5, 0.14);
      put("glass", BOX, wx, row, FZ + 0.12, 0, 0, 0, 1.3, 1.3, 0.1);
    }
    put("blueBand", BOX, 0, 1.2, FZ + 0.1, 0, 0, 0, 1.8, 2.2, 0.12); // main door
    put("concrete", rbox(2.6, 0.2, 0.6, 0.04), 0, 0.1, FZ + 0.3); // steps
    put("sidewalk", BOX, 0, 0.08, (GATE_Z + FZ) / 2, 0, 0, 0, WALK * 2, 0.16, GATE_Z - FZ); // courtyard paving
    // gate across the road: two pillars and a sign board
    for (const dx of [-1, 1]) {
      put("cream", rbox(0.7, 4.2, 0.7, 0.06), dx * (WALK - 0.3), 2.1, GATE_Z); solidBox(dx * (WALK - 0.3) - 0.35, GATE_Z - 0.35, dx * (WALK - 0.3) + 0.35, GATE_Z + 0.35, 4.5);
      put("blueBand", rbox(0.8, 0.3, 0.8, 0.04), dx * (WALK - 0.3), 4.35, GATE_Z);
    }
    put("blueBand", rbox(WALK * 2 - 0.6, 0.3, 0.3, 0.04), 0, 3.0, GATE_Z);
    const signTex = canvasTexture(512, 128, (c) => {
      c.fillStyle = "#2f5f9a"; c.fillRect(0, 0, 512, 128);
      c.strokeStyle = "#f4efe6"; c.lineWidth = 4; c.strokeRect(6, 6, 500, 116);
      c.fillStyle = "#f4efe6"; fitFont(c, "Galaxy Public School", 512 - 40, 42); c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText("Galaxy Public School", 256, 68);
    });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.1), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.8 }));
    board.position.set(0, 3.7, GATE_Z + 0.17); scene.add(board); // faces +z, toward the player
    const back = new THREE.Mesh(BOX, mats.blueBand); back.scale.set(6.6, 1.3, 0.3); back.position.set(0, 3.7, GATE_Z); scene.add(back);
    // flagpole beside the gate
    put("steel", new THREE.CylinderGeometry(0.06, 0.08, 9, 8), 3.2, 4.5, GATE_Z - 2); solidPost(3.2, GATE_Z - 2, 0.08);
    put("shutterR", BOX, 3.9, 8.3, GATE_Z - 2, 0, 0, 0, 1.2, 0.8, 0.04);
    colliders.push(new THREE.Box3(new THREE.Vector3(-bw / 2, 0, FZ - bd), new THREE.Vector3(bw / 2, bh + 1, FZ)));
  }

  // the tea shop on the left sidewalk: counter, kettles, glasses, stools, a board, a little steam
  put("wood", rbox(0.6, 1, 2.4, 0.04), -3.75, 0.66, TEA_Z); put("wood", BOX, -3.75, 1.18, TEA_Z, 0, 0, 0, 0.74, 0.05, 2.54); solidBox(-4.05, TEA_Z - 1.2, -3.45, TEA_Z + 1.2, 1.2); // the counter, room for the owner behind it
  for (let r = 0; r < 2; r++) { put("wood", BOX, -4.42, 1.55 + r * 0.42, TEA_Z, 0, 0, 0, 0.2, 0.03, 2.5); for (let k = 0; k < 13; k++) put(k % 4 === 1 ? "gold" : k % 3 ? "white" : "steel", TIN, -4.42, 1.565 + r * 0.42 + (k % 3 ? 0.055 : 0.1), TEA_Z - 1.14 + k * 0.19, 0, 0, 0, 0.045 + (k % 3 ? 0 : 0.03), k % 3 ? 0.11 : 0.2, 0.045 + (k % 3 ? 0 : 0.03)); } // his shelf of glasses and tins
  for (const dz of [-0.55, 0.55]) {
    put("steel", new THREE.CylinderGeometry(0.15, 0.19, 0.3, 14), -3.8, 1.35, TEA_Z + dz);
    put("steel", new THREE.SphereGeometry(0.1, 10, 6), -3.8, 1.54, TEA_Z + dz);
    put("steel", new THREE.ConeGeometry(0.05, 0.22, 8), -3.62, 1.44, TEA_Z + dz, 0, 0, -1.1);
  }
  for (let k = 0; k < 8; k++) put("white", new THREE.CylinderGeometry(0.04, 0.032, 0.1, 8), -3.5, 1.25, TEA_Z - 1.0 + k * 0.28);
  for (const [x, dz] of [[-2.95, -1.45], [-2.9, 0.1], [-2.98, 1.5]]) solidPost(x, TEA_Z + dz, 0.2); // the stools
  for (const [x, dz] of [[-2.95, -1.45], [-2.9, 0.1], [-2.98, 1.5]]) put("wood", new THREE.CylinderGeometry(0.2, 0.17, 0.36, 10), x, 0.34, TEA_Z + dz);
  const teaTex = canvasTexture(256, 96, (c) => {
    c.fillStyle = "#6e3a26"; c.fillRect(0, 0, 256, 96);
    c.strokeStyle = "#ffc46b"; c.lineWidth = 4; c.strokeRect(5, 5, 246, 86);
    c.fillStyle = "#ffe3b0"; c.font = "600 46px 'Noto Serif Devanagari', serif"; c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText("चिया · Tea", 128, 50);
  });
  const teaBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.64), new THREE.MeshStandardMaterial({ map: teaTex, roughness: 0.8 }));
  teaBoard.rotation.y = Math.PI / 2; teaBoard.position.set(-WALK + 0.26, 3.1, TEA_Z + 0.85); scene.add(teaBoard);
  const teaBack = new THREE.Mesh(BOX, mats.wood); teaBack.scale.set(1.78, 0.72, 0.05); teaBack.position.z = -0.03; teaBoard.add(teaBack); // a solid board from behind
  const blob = blobTexture();
  const steam = [-0.55, 0.55].flatMap((dz) => [0, 0.5].map((off) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: blob, transparent: true, depthWrite: false, opacity: 0 }));
    sp.position.set(-3.8, 1.74, TEA_Z + dz); scene.add(sp); return { sp, off };
  }));

  // the cyber café: a warm light inside (it shows through the glass) and its sign board
  const cafeLight = new THREE.PointLight(0xffb868, 36, 14, 1.4); cafeLight.position.set(WALK + 2.6, 2.5, CAFE_Z);
  scene.add(cafeLight);
  if (cafeAt) {
    const cafeTex = canvasTexture(512, 128, (c) => {
      c.fillStyle = "#1f3a5c"; c.fillRect(0, 0, 512, 128);
      c.strokeStyle = "#ffd48a"; c.lineWidth = 5; c.strokeRect(6, 6, 500, 116);
      c.fillStyle = "#fff1d0"; c.textAlign = "center"; c.textBaseline = "middle";
      fitFont(c, "CYBER CAFE", 440, 58); c.fillText("CYBER CAFE", 256, 46);
      c.font = "600 34px 'Noto Serif Devanagari', serif"; c.fillStyle = "#ffd48a"; c.fillText("साइबर क्याफे", 256, 94);
    });
    const w = Math.min(cafeAt.wk - 1, 3.4);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshStandardMaterial({ map: cafeTex, roughness: 0.8 }));
    board.rotation.y = -Math.PI / 2; board.position.set(WALK - 0.33, 3.62, cafeAt.cz); scene.add(board);
    const back = new THREE.Mesh(BOX, mats.sign); back.scale.set(0.06, w / 4 + 0.12, w + 0.12); back.position.set(WALK - 0.29, 3.62, cafeAt.cz); scene.add(back);
  } else { // (no kit: the old glowing doorway, unlit and not tone-mapped so it blooms)
    const glow = new THREE.MeshBasicMaterial({ color: 0xffd48a, toneMapped: false });
    const door = new THREE.Mesh(BOX, glow); door.scale.set(0.14, 2.4, 1.9); door.position.set(WALK - 0.18, 1.36, CAFE_Z);
    const cafeSign = new THREE.Mesh(BOX, glow); cafeSign.scale.set(0.12, 0.5, 2.8); cafeSign.position.set(WALK - 0.15, 3.5, CAFE_Z);
    scene.add(door, cafeSign);
  }

  // the backdrop: far rows of Kathmandu houses and temple tops, then valley hills (the Himalayas are further out)
  {
    const r2 = seeded(99);
    farCity(put, r2, (x, z) => Math.abs(x - STX) < 24 && Math.abs(z - SZ) < 24);
    for (let i = 0; i < 16; i++) { // valley hills: near ones green, far ones hazy blue; a ring also closes the view behind the stupa
      const far = i % 2, a = (i / 16) * Math.PI * 2 + r2() * 0.3, dist = 150 + far * 120 + r2() * 60;
      const sx = 70 + r2() * 60, sy = 22 + r2() * 28 + far * 14;
      put(far ? "hill2" : "hill", new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), Math.sin(a) * dist, -1, -60 - Math.cos(a) * dist * 1.3, 0, 0, 0, sx, sy, sx);
    }
  }

  mergeBuckets(scene, { ...kitMats(), ...mats });

  // prayer flags across the street (instanced, they flutter)
  const FLAG_COLORS = [0x1e5bb8, 0xf5f1e6, 0xd8262e, 0x2f9e44, 0xf4c20d].map((c) => new THREE.Color(c));
  const flagSpots: { p: THREE.Vector3; dir: THREE.Vector3; c: THREE.Color; ph: number; big?: boolean }[] = [];
  for (let z = 0; z > -60; z -= 13) {
    const a = new THREE.Vector3(-WALK + 0.2, 8.6 + rnd() * 1.5, z), b = new THREE.Vector3(WALK - 0.2, 8.2 + rnd() * 1.5, z - 4 - rnd() * 4);
    const mid = a.clone().lerp(b, 0.5); mid.y -= 1.4;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.012, 4, false), mats.wire));
    const n = 18;
    for (let i = 1; i < n; i++) flagSpots.push({ p: curve.getPoint(i / n), dir: curve.getTangent(i / n), c: FLAG_COLORS[i % 5], ph: rnd() * 6 });
  }
  // stupa flag lines (spire to the ground, like Boudha)
  for (let k = 0; k < 8; k++) {
    const ang = (k / 8) * Math.PI * 2;
    const a = new THREE.Vector3(STX, 21, SZ), b = new THREE.Vector3(STX + Math.sin(ang) * 15, 3.4, SZ + Math.cos(ang) * 15);
    const curve = new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, -2, 0)), b);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.02, 4, false), mats.wire));
    for (let i = 1; i < 22; i++) flagSpots.push({ p: curve.getPoint(i / 22), dir: curve.getTangent(i / 22), c: FLAG_COLORS[i % 5], ph: rnd() * 6, big: true });
  }
  const flagGeo = new THREE.PlaneGeometry(0.34, 0.42); flagGeo.translate(0, -0.21, 0);
  const flags = new THREE.InstancedMesh(flagGeo, new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }), flagSpots.length);
  flags.castShadow = true;
  flagSpots.forEach((f, i) => flags.setColorAt(i, f.c));
  scene.add(flags);
  const fm = new THREE.Matrix4(), fq = new THREE.Quaternion(), fe = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), big = new THREE.Vector3(1.6, 1.6, 1.6);
  function updateFlags(t: number) {
    for (const { sp, off } of steam) {
      const ph = (t * 0.35 + off) % 1;
      sp.position.y = 1.7 + ph * 0.9; sp.scale.setScalar(0.2 + ph * 0.4);
      (sp.material as THREE.SpriteMaterial).opacity = (1 - ph) * 0.4;
    }
    flagSpots.forEach((f, i) => {
      const yaw = Math.atan2(f.dir.x, f.dir.z) + Math.PI / 2;
      fe.set(Math.sin(t * 2.2 + f.ph) * 0.35, yaw, 0);
      fm.compose(f.p, fq.setFromEuler(fe), f.big ? big : one);
      flags.setMatrixAt(i, fm);
    });
    flags.instanceMatrix.needsUpdate = true;
  }

  // a few parked motorbikes (the sleeping street dog is loaded in ch1.ts): one mesh each, coloured per vertex
  const bikeMat = bikeMaterial();
  for (const [x, z, c] of [[2.7, -8, 0xa83a2e], [2.75, -9.4, 0x1b1b22], [-2.7, -33, 0x2f5f9a]]) {
    const b = new THREE.Mesh(motorbikeGeometry(c), bikeMat);
    b.castShadow = true; b.position.set(x, 0.01, z); b.rotation.y = 0.15; scene.add(b);
    solidBox(x - 0.45, z - 1.05, x + 0.45, z + 1.05, 1.15); // you can't walk through a parked bike
  }

  // flowers by the café and the tea shop's steps (pots of marigolds and the like), on the sidewalk's outer edge
  if (nature) for (const zc of [CAFE_Z, TEA_Z]) for (const s of [-1, 1]) for (const dz of [-1.4, 1.4]) plants.push({ kind: "flowers", x: s * (WALK - 0.5), y: 0.16, z: zc + dz, s: 0.32, ry: zc + dz });
  if (nature) placeNature(scene, nature, plants);
  return { glass: mats.glass, bulb: mats.bulb, updateFlags, colliders, houses, doors, trees, poles: polesXZ, painted };
}
