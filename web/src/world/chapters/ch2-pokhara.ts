import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { put, rbox, mergeBuckets, tint } from "../engine/build";
import { poster, canvasTexture, kitMats } from "../engine/kit";
import { broadleaf, heightfield, mountainRange, wave } from "../engine/nature";
import type { Character } from "../engine/characters";

// Pokhara, off-map to the west (x ≈ -420): Phewa Lake with doonga boats, Machhapuchhre's fishtail and the Annapurna
// range behind, and the Pokhara University convocation on the south shore. Everything lives in one group that is only
// visible while the graduation sequence plays. Layout is relative to (PKX, PKZ); north is -z.
export const PKX = -420, PKZ = 0;
const LAKE = { x: PKX, z: PKZ - 40, rx: 90, rz: 55 };
const AISLE = PKX + 40, STAGE_Z = PKZ + 80; // the venue's centre line and the stage's front edge
const smooth = (a: number, b: number, x: number) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lakeE = (x: number, z: number) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);

/** Ground height: the lake bed, the flat venue, forested hills rising around (higher to the north, Sarangkot's side). */
export function pokharaHeight(x: number, z: number) {
  const e = lakeE(x, z);
  if (e < 1) return -1.5;
  const venue = Math.hypot((x - AISLE) / 62, (z - (PKZ + 70)) / 48), north = smooth(PKZ + 40, PKZ - 140, z);
  return smooth(1.08, 2.0, e) * smooth(1.0, 1.7, venue) * (12 + (14 + 26 * north) * wave(x, z, 7));
}

// Machhapuchhre: two sharp, concave-faced summits a little apart (the fishtail) on a broad shoulder
function fishtail(cx: number, cz: number, H: number) {
  const pyr = (x: number, z: number, px: number, pz: number, h: number, sx: number, sz: number) => h * Math.max(0, 1 - Math.abs(x - px) / sx - Math.abs(z - pz) / sz) ** 1.6;
  return (x: number, z: number) => {
    const a = pyr(x, z, cx - 26, cz, H, 170, 150), b = pyr(x, z, cx + 26, cz + 6, H * 0.92, 160, 140);
    const shoulder = H * 0.42 * Math.max(0, 1 - Math.abs(z - cz) / 200 - Math.abs(x - cx) / 520) ** 1.2;
    return Math.max(a, b, shoulder) * (0.94 + 0.12 * wave(x * 3, z * 3, 13)) - 6;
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

// the rail: wide over the lake on the fishtail, a pan right across the east shore, down into the aisle facing the stage
const peak: [number, number, number] = [PKX + 4, 250, PKZ - 470];
export const RAIL = {
  points: [[PKX - 22, 26, PKZ + 22], [PKX - 6, 21, PKZ + 30], [PKX + 12, 14, PKZ + 42], [PKX + 26, 8, PKZ + 54], [PKX + 36, 3.6, PKZ + 64], [AISLE, 1.85, PKZ + 70.5]] as [number, number, number][],
  look: [peak, [PKX + 20, 210, PKZ - 450], [PKX + 330, 60, PKZ - 260], [PKX + 300, 12, PKZ + 120], [AISLE, 3, STAGE_Z + 6], [AISLE, 4, STAGE_Z + 9]] as [number, number, number][],
};

export function buildPokhara() {
  const root = new THREE.Group(); root.visible = false;
  let seed = 23;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const c = (key: string, geo: THREE.BufferGeometry, color: number, ...a: number[]) => put(key, tint(geo, color), ...(a as [number, number, number]));
  const BOX = new THREE.BoxGeometry(1, 1, 1);

  // ---------- the valley: terrain, lake, boats, trees ----------
  put("terrain@pkr", heightfield(PKX + 20, PKZ - 60, 1000, 900, 80, 72, pokharaHeight, (y, steep, x, z) => {
    const e = lakeE(x, z);
    if (e < 1.05) return 0xb9a684; // the shore
    const g = new THREE.Color(0x3f6a35).lerp(new THREE.Color(0x6d9248), wave(x * 2, z * 2, 5));
    return (y < 0.3 ? g.lerp(new THREE.Color(0x7aa055), 0.4) : g.lerp(new THREE.Color(0x6a655a), smooth(0.35, 0.6, steep))).getHex();
  }), 0, 0, 0);
  put("lake@pkr", new THREE.CircleGeometry(1, 64), LAKE.x, 0.04, LAKE.z, 0, -Math.PI / 2, 0, LAKE.rx, LAKE.rz, 1);
  // doonga boats: long, narrow, brightly painted, a plank deck; one with a little canopy
  const hull = new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  for (const [bx, bz, ry, col, trim, roof] of [[-20, -28, 0.4, 0xc8342a, 0xf2c230, 1], [16, -52, -0.3, 0x2f6fb5, 0xf4efe6, 0], [-46, -60, 1.2, 0xf2c230, 0x2f8a4a, 1]]) {
    const x = PKX + bx, z = PKZ + bz;
    c("vc@pkr", hull, col, x, 0.32, z, ry, 0, 0, 0.6, 0.38, 3.1);
    c("vc@pkr", BOX, 0x7a5232, x, 0.33, z, ry, 0, 0, 0.95, 0.04, 5.2);
    c("vc@pkr", BOX, trim, x, 0.3, z, ry, 0, 0, 1.22, 0.06, 4.6);
    if (roof) c("vc@pkr", new THREE.CylinderGeometry(0.6, 0.6, 1.6, 10, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), trim, x, 0.34, z, ry); // an arch along the boat
  }
  for (let i = 0; i < 60; i++) { // trees around the shore and up the hills, never in the venue or the water
    const a = rnd() * Math.PI * 2, e = 1.1 + rnd() * 1.6, x = LAKE.x + Math.cos(a) * LAKE.rx * e, z = LAKE.z + Math.sin(a) * LAKE.rz * e;
    if (Math.hypot((x - AISLE) / 50, (z - (PKZ + 70)) / 34) < 1.2) continue;
    broadleaf("vc@pkr", x, pokharaHeight(x, z) - 0.2, z, 1 + rnd() * 0.7, rnd);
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
    if (rnd() < 0.3) continue;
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
  const H = 260, fx = PKX + 30, fz = PKZ - 470;
  put("peaks@pkr", heightfield(fx, fz, 520, 400, 104, 80, fishtail(fx, fz, H), (y, steep, x, z) => {
    const snowLine = H * 0.36 + 26 * wave(x, z, 2);
    if (y > snowLine) return steep > 0.8 ? 0x5d6270 : 0xf1f4fa;
    return y > H * 0.16 ? (steep > 0.6 ? 0x575a62 : 0x737582) : 0x3e5a3a;
  }), 0, 0, 0);
  put("peaks@pkr", mountainRange(PKX - 20, PKZ - 580, 1700, 240, 230, 21), 0, 0, 0);

  const mats = {
    terrain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    lake: new THREE.MeshStandardMaterial({ color: 0x2c5d6c, roughness: 0.04, metalness: 0.35 }),
    peaks: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, fog: false }),
  };
  mergeBuckets(root, { ...kitMats(), ...mats });

  const banner = canvasTexture(1024, 160, (g) => {
    g.fillStyle = "#14306b"; g.fillRect(0, 0, 1024, 160);
    g.strokeStyle = "#c9a24a"; g.lineWidth = 6; g.strokeRect(8, 8, 1008, 144);
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "#f6e7b8"; g.font = "700 60px Georgia, serif"; g.fillText("Pokhara University", 512, 62);
    g.fillStyle = "#ffffff"; g.font = "500 34px Georgia, serif"; g.fillText("Convocation · 2022", 512, 118);
  });
  root.add(poster(new THREE.Scene(), AISLE, 4.9, SZ + 4.27, Math.PI, 18, 2.8, banner, 0.15));

  // gowns and mortarboards for the young graduates: they follow the pelvis and the head every frame
  const robeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const gownGeo = mergeGeometries([
    tint(new THREE.CylinderGeometry(0.19, 0.31, 1.1, 16, 1, true), 0x1b1d2a),
    tint(new THREE.SphereGeometry(0.2, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 0.85).translate(0, 0.55, 0), 0x1b1d2a),
    ...[-0.08, 0.08].map((x) => tint(new THREE.BoxGeometry(0.07, 0.75, 0.02).translate(x, 0.16, -0.235).rotateX(-0.06), 0x8a2430)),
  ])!;
  const capGeo = mergeGeometries([
    tint(new THREE.BoxGeometry(0.3, 0.022, 0.3), 0x15161c),
    tint(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 12).translate(0, -0.045, 0), 0x15161c),
    tint(new THREE.BoxGeometry(0.012, 0.12, 0.012).translate(0.14, -0.06, 0.1), 0xc9a24a),
  ])!;
  const robes: { c: Character; gown: THREE.Mesh; cap: THREE.Mesh; pelvis: THREE.Object3D; head: THREE.Object3D }[] = [];
  const v = new THREE.Vector3();

  return {
    root,
    /** Puts a loaded person in the set; young graduates get a gown and cap when their rig has the bones to follow. */
    add(c: Character, spec: { x: number; z: number; ry: number }, onStage = false, gown = false) {
      c.root.position.set(PKX + spec.x, onStage ? 1.22 : 0, PKZ + spec.z); c.root.rotation.y = spec.ry;
      root.add(c.root);
      const pelvis = c.root.getObjectByName("pelvis"), head = c.root.getObjectByName("head");
      if (!gown || !pelvis || !head) return;
      const robe = { c, gown: new THREE.Mesh(gownGeo, robeMat), cap: new THREE.Mesh(capGeo, robeMat), pelvis, head };
      root.add(robe.gown, robe.cap); robes.push(robe);
    },
    update() {
      for (const r of robes) {
        r.pelvis.getWorldPosition(v); r.gown.position.set(v.x, r.c.root.position.y + 0.9, v.z); r.gown.rotation.y = r.c.root.rotation.y;
        r.head.getWorldPosition(v); r.cap.position.set(v.x, v.y + 0.13, v.z); r.cap.rotation.y = r.c.root.rotation.y + 0.3;
      }
    },
  };
}
