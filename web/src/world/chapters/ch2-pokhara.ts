import * as THREE from "three";
import { wild } from "../engine/surface";
import { lakeMirror } from "../engine/mirror";
import { qualityNow } from "../engine/renderer";
import { alps, himalaya } from "./ch7-sky";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { put, rbox, mergeBuckets, tint, seeded } from "../engine/build";
import { poster, canvasTexture, kitMats } from "../engine/kit";
import { broadleaf, forest, heightfield, wave } from "../engine/nature";
import type { Character } from "../engine/characters";

// Pokhara, off-map to the west (x ≈ -420): a wide Phewa Lake with doonga boats, densely forested hills, Machhapuchhre's
// fishtail and the Annapurna range beyond, and the Pokhara University convocation on the far shore. Everything lives in
// one group that is only visible while the graduation sequence plays. Layout is relative to (PKX, PKZ). Every shot looks
// south (+z): the morning sun stands in the north-east, behind the camera, so nothing is shot into the glare.
export const PKX = -420, PKZ = 0;
const LAKE = { x: PKX + 20, z: PKZ - 14, rx: 150, rz: 62 };
const AISLE = PKX + 40, STAGE_Z = PKZ + 80; // the venue's centre line and the stage's front edge
const lakeE = (x: number, z: number) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);

/** Ground height: the lake, the flat venue on the far shore, forested hills rising around (highest beyond the venue). */
export function pokharaHeight(x: number, z: number) {
  const e = lakeE(x, z);
  if (e < 1) return -1.5;
  const venue = Math.hypot((x - AISLE) / 62, (z - (PKZ + 70)) / 48), south = THREE.MathUtils.smoothstep(z, PKZ + 60, PKZ + 220);
  return THREE.MathUtils.smoothstep(e, 1.06, 1.9) * THREE.MathUtils.smoothstep(venue, 1.0, 1.7) * (10 + (12 + 28 * south) * wave(x, z, 7));
}

// Machhapuchhre: one steep pyramid whose top is split in two (the fishtail), arêtes running down from it, on a broad shoulder
function fishtail(cx: number, cz: number, H: number) {
  return (x: number, z: number) => {
    const dx = x - cx, dz = z - cz, near = Math.max(0, Math.abs(dx) - 9), an = Math.atan2(dz, dx), rough = alps(x * 5, z * 5, 11), fine = alps(x * 13 + 40, z * 13, 5);
    const q = (Math.hypot(near, dz * 1.08) / 205) * (1 + 0.2 * Math.cos(an * 3 + 0.7) + 0.1 * Math.cos(an * 5 - 0.6)) + 0.13 * (0.42 - rough) * Math.min(1, Math.hypot(dx, dz) / 40);
    const horn = Math.max(0, 1 - q) ** 1.85, notch = 0.1 * Math.max(0, 1 - Math.hypot(dx + 1, dz * 0.4) / 10) + 0.035 * THREE.MathUtils.smoothstep(dx, 2, 12) * Math.max(0, 1 - Math.hypot(near, dz) / 60); // the split top, one tail a little lower
    const v = Math.max(horn - notch, 0.42 * Math.max(0, 1 - Math.abs(dz) / 190 - Math.abs(dx) / 480) ** 1.1 * (0.7 + 0.6 * rough));
    return H * v + H * (0.1 * (rough - 0.4) + 0.045 * (fine - 0.4)) * THREE.MathUtils.smoothstep(v, 0.03, 0.25) * (1 - 0.7 * THREE.MathUtils.smoothstep(v, 0.7, 1)) - 6;
  };
}

export const GRADS = [ // young graduates; the two friends face the camera's last framing, the rest face the stage
  { name: "male-10", x: 38.6, z: 73.4, ry: 0.15, clip: "cheer-two-arms" },
  { name: "male-06", x: 41.6, z: 73.8, ry: -0.2, clip: "clapping" },
  { name: "male-05", x: 34.5, z: 77, ry: Math.PI, clip: "cheer-two-arms" },
  { name: "female-08", x: 36.8, z: 77.6, ry: Math.PI + 0.2, clip: "clapping" },
  { name: "female-09", x: 43.4, z: 77.4, ry: Math.PI - 0.2, clip: "cheer-two-arms" },
  { name: "male-15", x: 45.6, z: 77, ry: Math.PI, clip: "clapping" },
];
export const FACULTY = [ // adults on the stage
  { name: "female-31", x: 35.5, z: 84.2, ry: 0, clip: "clapping" },
  { name: "male-32", x: 44.5, z: 84.4, ry: 0, clip: undefined as string | undefined },
];

// the rail: low over the near water among the doongas, the lake wide before it and Machhapuchhre above the far shore;
// then gliding across the lake to the venue and down into the aisle facing the stage
const FX = PKX + 40, FZ = PKZ + 560; // Machhapuchhre
export const MACHHA: [number, number, number] = [FX, 190, FZ];
export const RAIL = {
  points: [[PKX + 10, 6, PKZ - 70], [PKX + 14, 8, PKZ - 50], [PKX + 20, 10, PKZ - 16], [PKX + 30, 8, PKZ + 26], [PKX + 37, 3.8, PKZ + 56], [AISLE, 1.85, PKZ + 70.5]] as [number, number, number][],
  look: [[FX, 95, FZ], [FX, 90, FZ], [FX, 60, FZ - 60], [AISLE, 12, PKZ + 200], [AISLE, 3.5, STAGE_Z + 6], [AISLE, 4, STAGE_Z + 9]] as [number, number, number][],
};

export function buildPokhara() {
  const root = new THREE.Group(); root.visible = false;
  const rnd = seeded(23), lite = qualityNow === "lite";
  const c = (key: string, geo: THREE.BufferGeometry, color: number, ...a: number[]) => put(key, tint(geo, color), ...(a as [number, number, number]));
  const BOX = new THREE.BoxGeometry(1, 1, 1);

  // ---------- the valley: terrain, lake, doongas, forest ----------
  const terrain = heightfield(PKX + 20, PKZ + 80, 1000, 800, 80, 64, pokharaHeight, (y, steep, x, z) => {
    const e = lakeE(x, z);
    if (e < 1.05) return 0xb9a684; // the shore
    if (y < 0.3) return new THREE.Color(0x4c6e30).lerp(new THREE.Color(0x6a8a3e), wave(x * 3, z * 3, 5)).getHex(); // the flat venue lawn
    const g = new THREE.Color(0x2c4f27).lerp(new THREE.Color(0x46733a), wave(x * 4, z * 4, 5)); // forest floor and canopy shadow
    return g.lerp(new THREE.Color(0x6a655a), THREE.MathUtils.smoothstep(steep, 0.45, 0.7)).getHex();
  });
  put("terrain@pkr", terrain, 0, 0, 0);
  const lake = lakeMirror({ ...LAKE, y: 0.04, size: lite ? 512 : 1024, deep: [0.02, 0.075, 0.085], wind: true }); lake.on(true); root.add(lake.mesh); // Phewa: the hills and Machhapuchhre upside down in it (the set only shows in its scene)
  // doongas: long, narrow, brightly painted, a plank deck; some with a canopy. Five near the camera's start, two further out
  const hull = new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  for (const [bx, bz, ry, col, trim, roof] of [[-6, -58, 0.5, 0xc8342a, 0xf2c230, 1], [18, -52, -0.35, 0x2f6fb5, 0xf4efe6, 0], [3, -44, 1.3, 0xf2c230, 0x2f8a4a, 1], [-22, -40, -0.9, 0x2f8a4a, 0xf28c1a, 0], [30, -34, 0.2, 0xe8407e, 0xf4efe6, 1], [-40, 0, 0.8, 0x2f6fb5, 0xf2c230, 0], [60, 10, -0.6, 0xc8342a, 0xf4efe6, 1]]) {
    const x = PKX + bx, z = PKZ + bz;
    c("vc@pkr", hull, col, x, 0.32, z, ry, 0, 0, 0.6, 0.38, 3.1);
    c("vc@pkr", BOX, 0x7a5232, x, 0.33, z, ry, 0, 0, 0.95, 0.04, 5.2);
    c("vc@pkr", BOX, trim, x, 0.3, z, ry, 0, 0, 1.22, 0.06, 4.6);
    if (roof) c("vc@pkr", new THREE.CylinderGeometry(0.6, 0.6, 1.6, 10, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), trim, x, 0.34, z, ry); // an arch along the boat
  }
  for (const [x, z] of [[-6, 62], [-2, 86], [80, 64], [84, 88], [12, 96], [70, 100]]) broadleaf("vc@pkr", PKX + x, 0, PKZ + z, 1.2 + rnd() * 0.4, rnd);

  // ---------- the convocation ----------
  c("flat@pkr", BOX, 0x8a2430, AISLE, 0.02, PKZ + 70, 0, 0, 0, 2.2, 0.04, 20); // red carpet up the aisle
  // chairs in two blocks either side of the aisle, facing the stage; most taken by robed graduates (seen from behind)
  for (const [x0, x1] of [[26, 37], [43, 54]]) for (let r = 0; r < 6; r++) for (let x = x0; x <= x1; x += 1) {
    const cx = PKX + x, cz = PKZ + 62 + r * 2.2;
    c("vc@pkr", BOX, 0xeeeae2, cx, 0.45, cz, 0, 0, 0, 0.46, 0.05, 0.46);
    c("vc@pkr", BOX, 0xeeeae2, cx, 0.72, cz - 0.21, 0, 0, 0, 0.46, 0.5, 0.04);
    c("vc@pkr", BOX, 0x8a2430, cx, 0.86, cz - 0.23, 0, 0, 0, 0.46, 0.12, 0.05);
    for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) c("vc@pkr", BOX, 0x8d9096, cx + lx, 0.215, cz + lz, 0, 0, 0, 0.028, 0.43, 0.028); // four steel legs, a rail each side
    for (const lx of [-0.2, 0.2]) c("vc@pkr", BOX, 0x8d9096, cx + lx, 0.16, cz, 0, 0, 0, 0.018, 0.018, 0.4);
    if (rnd() < 0.3) continue;
    c("vc@pkr", BOX, 0x1b1d2a, cx, 0.3, cz + 0.29, 0.1, 0, 0, 0.42, 0.5, 0.14); // the gown over the knees
    const s = 0.94 + rnd() * 0.1;
    c("vc@pkr", new THREE.CylinderGeometry(0.16, 0.22, 0.62, 10), 0x1b1d2a, cx, 0.78 * s + 0.05, cz, 0, 0, 0, 1, s, 0.85);
    c("vc@pkr", new THREE.SphereGeometry(0.17, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0x1b1d2a, cx, 1.1 * s, cz, 0, 0, 0, 1, 0.5, 0.85);
    c("vc@pkr", new THREE.SphereGeometry(0.1, 10, 8), [0x8a5a3c, 0x6e4630, 0x9c6a48][Math.floor(rnd() * 3)], cx, 1.22 * s + 0.05, cz);
    c("vc@pkr", BOX, 0x15161c, cx, 1.34 * s + 0.05, cz, rnd() * 0.5, 0, 0, 0.3, 0.025, 0.3);
  }
  // the stage: platform, carpet, backdrop with the banner, podium, faculty chairs, a canopy, marigold garlands
  const SZ = STAGE_Z + 4;
  c("vc@pkr", rbox(28, 1.2, 8, 0.05), 0xefe9df, AISLE, 0.6, SZ);
  c("vc@pkr", BOX, 0x8a2430, AISLE, 1.21, SZ, 0, 0, 0, 27.6, 0.02, 7.6);
  c("vc@pkr", BOX, 0xc9a24a, AISLE, 1.05, STAGE_Z - 0.01, 0, 0, 0, 28, 0.1, 0.04);
  for (const [dy, dz] of [[0.2, -0.8], [0.6, -0.4]]) c("vc@pkr", BOX, 0x8a2430, AISLE, dy, STAGE_Z + dz + 0.2, 0, 0, 0, 3, 0.4, 0.8 - dz * 0.5);
  c("vc@pkr", rbox(30, 7, 0.4, 0.06), 0x6b1f2b, AISLE, 3.5, SZ + 4.5);
  for (const y of [1.9, 6.6]) c("vc@pkr", BOX, 0xc9a24a, AISLE, y, SZ + 4.28, 0, 0, 0, 29.5, 0.08, 0.02);
  c("vc@pkr", rbox(1.0, 1.15, 0.6, 0.04), 0x6e4630, AISLE, 1.2 + 0.575, STAGE_Z + 1.3);
  for (let k = 0; k < 6; k++) { const x = AISLE - 7.5 + k * 3; c("vc@pkr", rbox(0.6, 0.5, 0.6, 0.04), 0x8a2430, x, 1.45, SZ + 2.6); c("vc@pkr", rbox(0.6, 1.1, 0.1, 0.04), 0x8a2430, x, 1.95, SZ + 2.9); }
  for (const dx of [-14.5, 14.5]) for (const dz of [-4, 4.2]) c("vc@pkr", new THREE.CylinderGeometry(0.1, 0.1, 8.4, 8), 0xeeeae2, AISLE + dx, 4.2, SZ + dz);
  c("vc@pkr", rbox(30, 0.3, 9.4, 0.08), 0xf6f2ea, AISLE, 8.5, SZ);
  for (let k = 0; k < 30; k++) c("vc@pkr", BOX, k % 2 ? 0xc8342a : 0xf2c230, AISLE - 14.5 + k, 8.15, STAGE_Z - 0.68, 0, 0, 0, 1, 0.45, 0.04); // valance
  const bead = new THREE.IcosahedronGeometry(0.075, 0);
  for (let k = 0; k < 4; k++) { // marigold swags along the stage front
    const x0 = AISLE - 14 + k * 7;
    for (let i = 0; i <= 36; i++) { const t = i / 36; c("vc@pkr", bead, i % 3 ? 0xf28c1a : 0xf2c230, x0 + t * 7, 1.12 - Math.sin(t * Math.PI) * 0.35, STAGE_Z - 0.06); }
  }
  for (const dx of [-14.3, 14.3]) for (let i = 0; i < 40; i++) c("vc@pkr", bead, i % 3 ? 0xf28c1a : 0xf2c230, AISLE + dx, 8 - i * 0.16, STAGE_Z - 0.5);
  for (const dx of [-12, -8, 8, 12]) { c("vc@pkr", new THREE.CylinderGeometry(0.28, 0.2, 0.5, 10), 0x9a4e34, AISLE + dx, 0.25, STAGE_Z - 0.6); c("vc@pkr", new THREE.IcosahedronGeometry(0.35, 1), 0xf28c1a, AISLE + dx, 0.7, STAGE_Z - 0.6); }
  for (const dx of [-17, 17]) { c("vc@pkr", BOX, 0x15161c, AISLE + dx, 1.6, STAGE_Z + 1, 0, 0, 0, 0.7, 1.1, 0.6); c("vc@pkr", BOX, 0x15161c, AISLE + dx, 0.5, STAGE_Z + 1, 0, 0, 0, 0.06, 1, 0.06); }

  // ---------- the Himalaya: Machhapuchhre in front, the Annapurna range behind (no fog: a clear morning) ----------
  const H = 225;
  put("peaks@pkr", heightfield(FX, FZ, 520, 400, lite ? 120 : 200, lite ? 92 : 154, fishtail(FX, FZ, H), (y, steep, x, z) => {
    const snowLine = H * 0.34 + 26 * wave(x, z, 2);
    if (y > snowLine) return 0xf6f8fc; // (the surface itself shows the rock where snow can't lie)
    return y > H * 0.16 ? (steep > 0.6 ? 0x60636c : 0x7b7e8a) : 0x3e5a3a;
  }), 0, 0, 0);
  put("peaks@pkr", himalaya(PKX + 20, PKZ + 860, 2300, 480, 250, 3), 0, 0, 0); // the Annapurnas

  const mats = {
    terrain: wild(7),
    peaks: Object.assign(wild(75), { fog: false }),
  };
  mergeBuckets(root, { ...kitMats(), ...mats });
  // dense forest on every hill, thinner on the flat, and nobody's crown over the lawn
  const spots: [number, number, number, number][] = [];
  for (let i = 0; i < 22000 && spots.length < (lite ? 2600 : 5200); i++) {
    const near = i % 3 === 0, x = PKX + 20 + (rnd() - 0.5) * (near ? 320 : 900), z = PKZ - 20 + rnd() * (near ? 230 : 460); // the far side and flanks: what the camera sees
    if (lakeE(x, z) < 1.1 || Math.hypot((x - AISLE) / 58, (z - (PKZ + 72)) / 36) < 1.25) continue;
    const y = pokharaHeight(x, z); if (y < 0.5 && rnd() < 0.8) continue;
    spots.push([x, y - 0.6, z, near ? 1.8 + rnd() * 1.6 : 2.4 + rnd() * 2.4]);
  }
  forest(root, spots, [0x3f6a2c, 0x4d7a31, 0x5f8a38, 0x36602b, 0x6d8f3c], 12);

  const banner = canvasTexture(1024, 160, (g) => {
    g.fillStyle = "#14306b"; g.fillRect(0, 0, 1024, 160);
    g.strokeStyle = "#c9a24a"; g.lineWidth = 6; g.strokeRect(8, 8, 1008, 144);
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "#f6e7b8"; g.font = "700 60px Georgia, serif"; g.fillText("Pokhara University", 512, 62);
    g.fillStyle = "#ffffff"; g.font = "500 34px Georgia, serif"; g.fillText("Convocation · 2022", 512, 118);
  });
  root.add(poster(new THREE.Scene(), AISLE, 4.9, SZ + 4.27, Math.PI, 18, 2.8, banner, 0.15));

  // gowns and mortarboards for the young graduates: they hang from the neck, follow the arms, and the cap tilts with the head
  const robeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide }), BLACK = new THREE.Color(0x1b1d2a), RED = new THREE.Color(0x9a2430), GOLD = new THREE.Color(0xc9a24a);
  const gownGeo = (() => { // y 0 (hem) to 1 (neck); folds deepen toward the hem; a red stole with a gold edge down the front (−z)
    const N = 96, prof = [[1, 0.07], [0.985, 0.1], [0.955, 0.165], [0.9, 0.195], [0.78, 0.2], [0.62, 0.232], [0.45, 0.27], [0.25, 0.302], [0.1, 0.335], [0, 0.35]], pos: number[] = [], col: number[] = [], idx: number[] = [];
    prof.forEach(([y, r]) => { for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, fold = 1 + (1 - y) ** 0.8 * (0.075 * Math.sin(a * 11) + 0.04 * Math.sin(a * 5 + 1)), off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * r, stole = y > 0.3 && off > 0.028 && off < 0.095, rr = r * fold + (stole ? 0.006 : 0);
      pos.push(Math.sin(a) * rr * 1.1, y, -Math.cos(a) * rr * 0.9); const c = stole ? (off < 0.036 || off > 0.087 || y < 0.36 ? GOLD : RED) : BLACK; col.push(c.r, c.g, c.b);
    } });
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  })();
  /** A mortarboard on this head: a band fitted round the skull just over the brow, the board flat on it, a corner forward, the tassel over
   *  the left edge. Hair that would stick out is tucked under it (on this copy only). It hangs on the head's own bone, so it follows every nod. */
  const wearCap = (c: Character, head: THREE.Object3D) => {
    const skins: { m: THREE.SkinnedMesh; h: number }[] = [], p = new THREE.Vector3(); c.root.traverse((o) => { const m = o as THREE.SkinnedMesh, h = m.isSkinnedMesh ? m.skeleton.bones.findIndex((b) => /^head(_\d+)?$/i.test(b.name)) : -1; if (h >= 0) skins.push({ m, h }); }); // (his avatar has a head bone per part: Head, Head_1…, one inside the other)
    const each = (hair: boolean, f: (p: THREE.Vector3, set: (q: THREE.Vector3) => void) => void) => { for (const s of skins) {
      if (!hair && /hair/i.test(s.m.name)) continue; const g = s.m.geometry.attributes, inHead = new THREE.Matrix4().multiplyMatrices(s.m.skeleton.boneInverses[s.h], s.m.bindMatrix), back = inHead.clone().invert(); let own = s.m.geometry;
      for (let i = 0; i < g.position.count; i++) {
        if ((g.skinIndex.getX(i) === s.h ? g.skinWeight.getX(i) : 0) + (g.skinIndex.getY(i) === s.h ? g.skinWeight.getY(i) : 0) + (g.skinIndex.getZ(i) === s.h ? g.skinWeight.getZ(i) : 0) + (g.skinIndex.getW(i) === s.h ? g.skinWeight.getW(i) : 0) < 0.5) continue;
        p.fromBufferAttribute(g.position, i).applyMatrix4(inHead);
        f(p, (q) => { if (own === s.m.geometry) { own = s.m.geometry.clone(); const at = new THREE.Float32BufferAttribute(g.position.count * 3, 3); for (let k = 0; k < at.count; k++) at.setXYZ(k, g.position.getX(k), g.position.getY(k), g.position.getZ(k)); own.setAttribute("position", at); } q.applyMatrix4(back); own.attributes.position.setXYZ(i, q.x, q.y, q.z); });
      }
      s.m.geometry = own;
    } };
    let top = -1; each(false, (q) => { top = Math.max(top, q.y); }); if (top < 0) return;
    const brow = top - 0.082; let rx = 0.07, z0 = -0.07, z1 = 0.07; each(false, (q) => { if (Math.abs(q.y - brow) < 0.014) { rx = Math.max(rx, Math.abs(q.x)); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); } });
    rx += 0.009; const rz = (z1 - z0) / 2 + 0.009, cz = (z0 + z1) / 2, lid = top + 0.014, low = (z: number) => brow + 0.012 * THREE.MathUtils.clamp((z - cz) / rz, -1, 1); // (a little lower at the back)
    each(true, (q, set) => { const over = q.y - low(q.z); if (over < 0) return; const r = Math.hypot(q.x / rx, (q.z - cz) / rz), k = Math.min(1, 0.93 / Math.max(r, 1e-6)), y = Math.min(q.y, lid - 0.012); if (k < 1 || y < q.y) set(q.set(q.x * k, y, cz + (q.z - cz) * k)); });
    const N = 28, ring = [[0, 1], [0.35, 1.012], [0.8, 0.985], [1, 0.95]], at: number[] = [], idx: number[] = [];
    ring.forEach(([u, k]) => { for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, z = cz + Math.cos(a) * rz * k; at.push(Math.sin(a) * rx * k, THREE.MathUtils.lerp(low(z), lid, u), z); } });
    for (let j = 0; j < ring.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const band = new THREE.BufferGeometry(); band.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); band.setIndex(idx); band.computeVertexNormals(); band.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2));
    const bar = (a: [number, number, number], b: [number, number, number], r0: number, r1: number) => { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A); return new THREE.CylinderGeometry(r1, r0, D.length(), 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.clone().normalize())).translate(A.x + D.x / 2, A.y + D.y / 2, A.z + D.z / 2); };
    const deck = lid + 0.006, ex = 0.148, ez = cz + 0.028, cloth = 0x17181f, gold = 0xc9a24a;
    const cap = new THREE.Mesh(mergeGeometries([
      tint(band, cloth), tint(new THREE.BoxGeometry(0.248, 0.009, 0.248).rotateY(Math.PI / 4).translate(0, lid + 0.002, cz), cloth), tint(new THREE.CylinderGeometry(0.009, 0.011, 0.006, 12).translate(0, deck + 0.003, cz), cloth),
      tint(bar([0, deck + 0.003, cz], [ex, deck + 0.002, ez], 0.0022, 0.0022), gold), tint(bar([ex, deck + 0.002, ez], [ex + 0.003, deck - 0.05, ez], 0.0022, 0.0022), gold), tint(new THREE.SphereGeometry(0.0065, 8, 6).translate(ex + 0.003, deck - 0.05, ez), gold), tint(bar([ex + 0.003, deck - 0.052, ez], [ex + 0.004, deck - 0.125, ez], 0.0055, 0.0095), gold),
    ].map((g) => (g.index ? g.toNonIndexed() : g)))!, robeMat);
    cap.castShadow = true; head.add(cap);
  };
  type Robe = { c: Character; gown: THREE.Mesh; pelvis: THREE.Object3D; neck: THREE.Object3D; arms: THREE.Object3D[][]; own: boolean };
  const robes: Robe[] = [], sleeves = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 0.62, 1, 12, 1, true).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x1b1d2a, roughness: 0.82, side: THREE.DoubleSide }), 40); // from a joint (y 0) to the next (y 1), wider there
  sleeves.count = 0; sleeves.frustumCulled = false; sleeves.castShadow = true; root.add(sleeves);
  const v = new THREE.Vector3(), w = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), size = new THREE.Vector3();

  return {
    root,
    /** Puts a loaded person in the set; young graduates get a gown and cap when their rig has the bones to follow. */
    add(c: Character, spec: { x: number; z: number; ry: number }, onStage = false, gown = false) {
      c.root.position.set(PKX + spec.x, onStage ? 1.22 : 0, PKZ + spec.z); c.root.rotation.y = spec.ry;
      root.add(c.root); if (!gown) return;
      const own = !!c.root.getObjectByName("outfit_top"), find = (re: RegExp) => { let b: THREE.Object3D | undefined; c.root.traverse((o) => { if (!b && (o as THREE.Bone).isBone && re.test(o.name)) b = o; }); return b as THREE.Object3D | undefined; };
      const pelvis = find(/^pelvis$|Hips$/), head = find(/^head$|Head$/), neck = find(/^neck(_01)?$|Neck$/) ?? head; if (!pelvis || !head || !neck) return;
      if (own) c.root.traverse((o) => { const m = o as THREE.Mesh; if (m.name === "outfit_top") { const dark = (m.material as THREE.MeshStandardMaterial).clone(); dark.map = null; dark.color.setHex(0x1b1d2a); m.material = dark; } }); // his own sleeves and hood, gown-black
      const arms = own ? [] : [["upperarm_l", "lowerarm_l", "hand_l"], ["upperarm_r", "lowerarm_r", "hand_r"]].map((n) => n.map((x) => c.root.getObjectByName(x)!)).filter((a) => a.every(Boolean));
      wearCap(c, head); const robe: Robe = { c, gown: new THREE.Mesh(gownGeo, robeMat), pelvis, neck, arms, own }; robe.gown.castShadow = true;
      root.add(robe.gown); robes.push(robe);
    },
    update(t = 0) {
      lake.at(t);
      let n = 0;
      for (const r of robes) {
        const k = 1.14; r.neck.getWorldPosition(w); r.pelvis.getWorldPosition(v); const foot = r.c.root.position.y + 0.24, top = w.y + (r.own ? 0.015 : 0.03);
        r.gown.position.set((v.x + w.x) / 2, foot, (v.z + w.z) / 2); r.gown.scale.set(k, top - foot, 1.3); r.gown.rotation.y = r.c.root.rotation.y;
        for (const a of r.arms) for (let i = 0; i < 2 && n < 40; i++) { a[i].getWorldPosition(v); a[i + 1].getWorldPosition(w); d.subVectors(w, v); const L = d.length(); sleeves.setMatrixAt(n++, m4.compose(v, q.setFromUnitVectors(UP, d.normalize()), size.set(i ? 0.125 : 0.09, L * (i ? 0.92 : 1.06), i ? 0.125 : 0.09))); }
      }
      sleeves.count = n; sleeves.instanceMatrix.needsUpdate = true;
    },
  };
}
