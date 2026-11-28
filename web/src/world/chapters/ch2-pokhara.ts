import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { put, rbox, mergeBuckets, tint } from "../engine/build";
import { poster, canvasTexture, kitMats } from "../engine/kit";
import { broadleaf, heightfield, mountainRange, wave } from "../engine/nature";
import type { Character } from "../engine/characters";

// Pokhara, off-map to the west (x ≈ -420): a wide Phewa Lake with doonga boats, densely forested hills, Machhapuchhre's
// fishtail and the Annapurna range beyond, and the Pokhara University convocation on the far shore. Everything lives in
// one group that is only visible while the graduation sequence plays. Layout is relative to (PKX, PKZ). Every shot looks
// south (+z): the morning sun stands in the north-east, behind the camera, so nothing is shot into the glare.
export const PKX = -420, PKZ = 0;
const LAKE = { x: PKX + 20, z: PKZ - 14, rx: 150, rz: 62 };
const AISLE = PKX + 40, STAGE_Z = PKZ + 80; // the venue's centre line and the stage's front edge
const smooth = (a: number, b: number, x: number) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lakeE = (x: number, z: number) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);

/** Ground height: the lake, the flat venue on the far shore, forested hills rising around (highest beyond the venue). */
export function pokharaHeight(x: number, z: number) {
  const e = lakeE(x, z);
  if (e < 1) return -1.5;
  const venue = Math.hypot((x - AISLE) / 62, (z - (PKZ + 70)) / 48), south = smooth(PKZ + 60, PKZ + 220, z);
  return smooth(1.06, 1.9, e) * smooth(1.0, 1.7, venue) * (10 + (12 + 28 * south) * wave(x, z, 7));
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

// a tiling normal map of soft crossing ripples (data texture: no canvas)
function ripples() {
  const N = 64, data = new Uint8Array(N * N * 4), h = (x: number, y: number) => Math.sin((x / N) * Math.PI * 2 * 3 + Math.sin((y / N) * Math.PI * 2) * 1.5) + 0.6 * Math.sin((y / N) * Math.PI * 2 * 5 + (x / N) * Math.PI * 2 * 2);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = h(x + 1, y) - h(x - 1, y), dy = h(x, y + 1) - h(x, y - 1), l = Math.hypot(dx, dy, 2);
    data.set([(-dx / l * 0.5 + 0.5) * 255, (-dy / l * 0.5 + 0.5) * 255, (2 / l * 0.5 + 0.5) * 255, 255], (y * N + x) * 4);
  }
  const t = new THREE.DataTexture(data, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true;
  return t;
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
export const RAIL = {
  points: [[PKX + 10, 6, PKZ - 70], [PKX + 14, 8, PKZ - 50], [PKX + 20, 10, PKZ - 16], [PKX + 30, 8, PKZ + 26], [PKX + 37, 3.8, PKZ + 56], [AISLE, 1.85, PKZ + 70.5]] as [number, number, number][],
  look: [[FX, 95, FZ], [FX, 90, FZ], [FX, 60, FZ - 60], [AISLE, 12, PKZ + 200], [AISLE, 3.5, STAGE_Z + 6], [AISLE, 4, STAGE_Z + 9]] as [number, number, number][],
};

export function buildPokhara() {
  const root = new THREE.Group(); root.visible = false;
  let seed = 23;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const c = (key: string, geo: THREE.BufferGeometry, color: number, ...a: number[]) => put(key, tint(geo, color), ...(a as [number, number, number]));
  const BOX = new THREE.BoxGeometry(1, 1, 1);

  // ---------- the valley: terrain (a hole under the lake, for the reflections), lake, doongas, forest ----------
  const terrain = heightfield(PKX + 20, PKZ + 80, 1000, 800, 80, 64, pokharaHeight, (y, steep, x, z) => {
    const e = lakeE(x, z);
    if (e < 1.05) return 0xb9a684; // the shore
    if (y < 0.3) return new THREE.Color(0x5f8a45).lerp(new THREE.Color(0x7aa055), wave(x * 3, z * 3, 5)).getHex(); // the flat venue lawn
    const g = new THREE.Color(0x2c4f27).lerp(new THREE.Color(0x46733a), wave(x * 4, z * 4, 5)); // forest floor and canopy shadow
    return g.lerp(new THREE.Color(0x6a655a), smooth(0.45, 0.7, steep)).getHex();
  });
  { // drop the triangles under the water: looking into the lake you see the mirrored world, not a lake bed
    const pos = terrain.getAttribute("position"), idx = terrain.getIndex()!, keep: number[] = [];
    const wet = (i: number) => lakeE(pos.getX(i), pos.getZ(i)) < 0.995;
    for (let i = 0; i < idx.count; i += 3) { const [p, q, r] = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)]; if (!(wet(p) && wet(q) && wet(r))) keep.push(p, q, r); }
    terrain.setIndex(keep);
  }
  put("terrain@pkr", terrain, 0, 0, 0);
  put("lake@pkr", new THREE.CircleGeometry(1, 96), LAKE.x, 0.04, LAKE.z, 0, -Math.PI / 2, 0, LAKE.rx, LAKE.rz, 1);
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
  const H = 260;
  put("peaks@pkr", heightfield(FX, FZ, 520, 400, 104, 80, fishtail(FX, FZ, H), (y, steep, x, z) => {
    const snowLine = H * 0.34 + 26 * wave(x, z, 2);
    if (y > snowLine) return steep > 0.85 ? 0x737987 : 0xf6f8fc;
    return y > H * 0.16 ? (steep > 0.6 ? 0x60636c : 0x7b7e8a) : 0x3e5a3a;
  }), 0, 0, 0);
  put("peaks@pkr", mountainRange(PKX + 20, PKZ + 680, 1700, 240, 230, 21), 0, 0, 0);

  const mats = {
    terrain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    lake: new THREE.MeshStandardMaterial({ color: 0x2f6474, roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.6, normalMap: ripples(), normalScale: new THREE.Vector2(0.18, 0.18) }),
    peaks: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, fog: false }),
  };
  const set = mergeBuckets(root, { ...kitMats(), ...mats });
  mats.lake.normalMap!.repeat.set(30, 12);
  // the reflection: the peaks and hills mirrored below the water line, over a sky-coloured floor, seen through the lake
  const glass = (m: THREE.Mesh, tone: number, fog: boolean) => {
    const r = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(tone, tone, tone * 1.04), fog }));
    r.scale.y = -1; root.add(r);
  };
  glass(set["peaks@pkr"], 0.82, false);
  glass(set["terrain@pkr"], 0.62, true);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshBasicMaterial({ color: 0xa9c3da, fog: false }));
  under.rotation.x = -Math.PI / 2; under.position.set(PKX, -420, PKZ); root.add(under);
  // dense forest on every hill: one instanced tree (three squashed leafy blobs on a stub of trunk), tinted per instance
  {
    const leaf = new THREE.IcosahedronGeometry(1, 0);
    const tree = mergeGeometries([
      tint(new THREE.CylinderGeometry(0.12, 0.2, 1.4, 5).translate(0, 0.7, 0), 0x4a3426),
      tint(leaf.clone().scale(1.3, 1.0, 1.3).translate(0, 2.0, 0), 0x3f6b34),
      tint(leaf.clone().scale(0.95, 0.8, 0.95).translate(0.7, 2.5, 0.3), 0x4d7d3b),
      tint(leaf.clone().scale(0.9, 0.75, 0.9).translate(-0.6, 2.6, -0.35), 0x5b8a40),
    ])!;
    const spots: THREE.Matrix4[] = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < 4000 && spots.length < 1100; i++) {
      const x = PKX + 20 + (rnd() - 0.5) * 900, z = PKZ - 60 + rnd() * 500; // the far side and flanks: what the camera sees
      if (lakeE(x, z) < 1.1 || Math.hypot((x - AISLE) / 52, (z - (PKZ + 72)) / 36) < 1.25) continue;
      const y = pokharaHeight(x, z), s2 = 1.6 + rnd() * 1.4;
      if (y < 0.5 && rnd() < 0.6) continue; // thinner on the flat
      spots.push(m.clone().compose(new THREE.Vector3(x, y - 0.3, z), q.setFromAxisAngle(up, rnd() * 6), new THREE.Vector3(s2, s2 * (0.9 + rnd() * 0.3), s2)));
    }
    const forest = new THREE.InstancedMesh(tree, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }), spots.length);
    const tintC = new THREE.Color();
    spots.forEach((mm, i) => { forest.setMatrixAt(i, mm); forest.setColorAt(i, tintC.setScalar(0.75 + rnd() * 0.4)); });
    forest.receiveShadow = true; root.add(forest);
  }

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
    update(t = 0) {
      mats.lake.normalMap!.offset.set(t * 0.004, t * 0.009); // gentle ripples drifting
      for (const r of robes) {
        r.pelvis.getWorldPosition(v); r.gown.position.set(v.x, r.c.root.position.y + 0.9, v.z); r.gown.rotation.y = r.c.root.rotation.y;
        r.head.getWorldPosition(v); r.cap.position.set(v.x, v.y + 0.13, v.z); r.cap.rotation.y = r.c.root.rotation.y + 0.3;
      }
    },
  };
}
