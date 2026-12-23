import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { put, rbox, mergeBuckets, tint, seeded } from "../engine/build";
import { lampPost, lampHead, benchProp } from "../engine/kit-props";
import { canvasTexture, fitFont } from "../engine/kit";
import { forest, heightfield, wave } from "../engine/nature";
import { qualityNow } from "../engine/renderer";
import { hillsNow, placeNature, type Plant } from "../engine/kit-nature";
import { detailed, frozen, wild } from "../engine/surface";
import type { Character } from "../engine/characters";

// Sikkim and Darjeeling (April-May 2023), the end of Ch.2: four lean sets far off-map to the south (z 1000-2800), each its
// own group, drawn only during its own shot. Every shot looks north-ish (+z), the sun behind the camera.
export const TRIP_KEYS = ["tsomgo", "gangtok", "batasia", "tiger"] as const;
export type TripKey = (typeof TRIP_KEYS)[number];
export const TS = { x: 0, z: 1000 }, GG = { x: 0, z: 1600 }, BT = { x: 0, z: 2200 }, TH = { x: 0, z: 2800 };
const mix = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), THREE.MathUtils.clamp(t, 0, 1)).getHex();
const BOX = new THREE.BoxGeometry(1, 1, 1), BALL = new THREE.SphereGeometry(1, 12, 8);
const CYL = (r: number, h: number, n = 8) => new THREE.CylinderGeometry(r, r, h, n);

// ---------- Tsomgo Lake, ~3,750 m: a half-frozen lake in a bowl of snowy slopes ----------
const LK = { x: TS.x + 4, z: TS.z + 34, rx: 58, rz: 26 };
const lakeE = (x: number, z: number) => Math.hypot((x - LK.x) / LK.rx, (z - LK.z) / LK.rz);
export function tsomgoH(x: number, z: number) {
  const e = lakeE(x, z);
  if (e < 1) return -0.8;
  const back = 0.12 + 0.88 * THREE.MathUtils.smoothstep(z, TS.z - 30, TS.z + 20); // low behind the camera, the high wall beyond the lake
  const rib = 1 - Math.abs(2 * wave(x * 2.1 + z * 0.5, z * 0.7, 12) - 1); // buttresses and gullies down the walls of the bowl
  return (rib - 0.55) * 22 * THREE.MathUtils.smoothstep(e, 1.7, 3.2) * THREE.MathUtils.smoothstep(z, LK.z - 8, LK.z + 30) + THREE.MathUtils.smoothstep(e, 1, 1.15) * 1.2 + THREE.MathUtils.smoothstep(e, 1.15, 5.4) ** 1.15 * (34 + 62 * wave(x * 0.6, z * 0.6, 3)) * back + 3 * wave(x * 3, z * 3, 5) * THREE.MathUtils.smoothstep(e, 1, 1.6);
}
const cableAt = (() => { // the ropeway: from the shore station up the slope, sagging between its towers
  const a = new THREE.Vector3(TS.x - 36, 0, TS.z + 4), b = new THREE.Vector3(TS.x + 70, 0, TS.z + 180);
  a.y = tsomgoH(a.x, a.z) + 9; b.y = tsomgoH(b.x, b.z) + 9;
  return (u: number, side = 0) => new THREE.Vector3().lerpVectors(a, b, u).add(new THREE.Vector3(side * 1.4, -22 * 4 * u * (1 - u), 0));
})();

// ---------- Gangtok, MG Marg at night ----------
const hillH = (x: number, z: number) => THREE.MathUtils.smoothstep(z, GG.z + 100, GG.z + 420) * 130 * (0.7 + 0.5 * wave(x * 0.5, z * 0.5, 9)) - 2;
export const TRIP_PEOPLE = [ // on the boulevard (x, z relative to the street's start); rotationY 0 faces the camera (-z)
  { name: "female-31", x: -3, z: 13, ry: 0.2, motion: "idle" as const },
  { name: "male-32", x: 3.4, z: 18, ry: -0.5, motion: "talk" as const },
  { name: "male-06", x: -2.4, z: 25, ry: Math.PI, motion: "idle" as const, clip: "idle-talkingphone" },
];
const SHOPS = ["MG Marg", "Momo Corner", "Tibet Curio House", "Hill Café", "Baker's Oven", "Sikkim Silk", "Thukpa Point", "Book Nook"];

// ---------- Darjeeling, Batasia Loop ----------
export const LC = { x: BT.x, z: BT.z + 40 }, LOOP_R = 20;
const batasiaH = (x: number, z: number) => { // the hilltop; slopes falling ~150 m to the valley, lower ridges rising beyond
  const r = Math.hypot(x - LC.x, z - LC.z);
  return r < 26 ? 0 : -(THREE.MathUtils.smoothstep(r, 26, 260) ** 0.9) * 150 + THREE.MathUtils.smoothstep(r, 300, 650) * (95 * (0.55 + 0.6 * wave(x * 0.4, z * 0.4, 11)) + 46 * Math.abs(2 * wave(x * 0.9 + 9 * wave(z, x, 2), z * 0.9, 7) - 1) + 12 * wave(x * 2.7, z * 2.7, 5));
};
export const BCAM: [number, number, number][] = [[LC.x - 42, 24, LC.z - 40], [LC.x - 34, 22.5, LC.z - 44], [LC.x - 26, 21.5, LC.z - 46]];
const A_CAM = Math.atan2(BCAM[1][2] - LC.z, BCAM[1][0] - LC.x); // the camera's bearing from the loop's centre
const A_TOWN = A_CAM + 2.2; // Darjeeling town steps down this flank

// ---------- Tiger Hill and Kanchenjunga ----------
export const KX = TH.x, KZ = TH.z + 820;
export function kanchH(x: number, z: number) {
  const pk = (px: number, pz: number, h: number, sx: number, sz: number) => h * Math.max(0, 1 - Math.abs(x - px) / sx - Math.abs(z - pz) / sz) ** 1.12;
  const summits = Math.max(
    pk(KX, KZ, 262, 430, 300), pk(KX + 96, KZ - 20, 246, 400, 290), pk(KX - 170, KZ + 10, 240, 420, 290), // the massif: main, south, west
    pk(KX - 430, KZ - 40, 196, 330, 240), pk(KX + 330, KZ - 60, 186, 320, 230), pk(KX - 660, KZ + 60, 205, 300, 220), // Kabru, Pandim, Jannu
  );
  const wall = 190 * Math.exp(-(((z - KZ) / 120) ** 2)) * THREE.MathUtils.smoothstep(x - KX, -800, -500) * (1 - THREE.MathUtils.smoothstep(x - KX, 450, 700)); // the long ridge between
  const rib = (k: number, s: number) => 1 - Math.abs(2 * wave(x * k + 9 * wave(z * 0.7, x * 0.7, s + 4), z * k, s) - 1), ribs = 0.8 * rib(0.8, 11) + 0.2 * rib(2, 5); // sharp ribs running down off the crest, gullies between
  return Math.max(summits, wall) * (0.84 + 0.2 * ribs) - 40;
}

/** Each shot's own air (fog colour, density): crisp at altitude and at dawn, a light distant mist over Darjeeling;
 *  Gangtok keeps the dusk preset's. */
export const TRIP_AIR: Record<TripKey, { fog: number; dens: number } | null> = {
  tsomgo: { fog: 0xbfd3e6, dens: 0.0004 },
  gangtok: null,
  batasia: { fog: 0xd5dfe7, dens: 0.0009 },
  tiger: { fog: 0xf2cdb4, dens: 0.00045 },
};

/** Where the film cuts from the loop seen from above to the garden inside it (0..1 of the vignette): the train runs on to the far side. */
export const LOOP_CUT = 0.45;

function quadInto(list: THREE.BufferGeometry[], r: [number, number, number, number], aw: number, ah: number, x: number, y: number, z: number, ry: number, w: number, h: number) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.getAttribute("uv");
  const u0 = (r[0] + 2) / aw, u1 = (r[0] + r[2] - 2) / aw, vt = 1 - (r[1] + 2) / ah, vb = 1 - (r[1] + r[3] - 2) / ah;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), vb + uv.getY(i) * (vt - vb));
  g.rotateY(ry).translate(x, y, z); list.push(g);
}

/** A gradient sky dome (horizon colour up to the top colour) for a set: drawn over the sky shader, under everything else. */
function skyDome(cx: number, cz: number, r: number, horizon: number, top: number, key = "sky") {
  const g = new THREE.SphereGeometry(r, 24, 12), pos = g.getAttribute("position"), col: number[] = [];
  for (let i = 0; i < pos.count; i++) { const cc = new THREE.Color(horizon).lerp(new THREE.Color(top), THREE.MathUtils.smoothstep(pos.getY(i) / r, 0, 0.55)); col.push(cc.r, cc.g, cc.b); }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  put(key, g, cx, 0, cz);
}

const pines = (root: THREE.Object3D, list: Plant[]) => { const kit = hillsNow(); if (kit) placeNature(root, kit, list); };

export function buildTrip() {
  const rnd = seeded(41);
  const c = (key: string, geo: THREE.BufferGeometry, color: number, ...a: number[]) => put(key, tint(geo, color), ...(a as [number, number, number]));
  const V = (o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...o });
  const vc = V();
  const mats: Record<string, THREE.Material> = {
    vc, "vc-metal": V({ roughness: 0.35, metalness: 0.75 }), flat: V({ roughness: 0.9 }), far: V({ roughness: 1 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    lake: frozen(), snow: wild(26), land: wild(8), haze: wild(75), pave: detailed(V({ roughness: 0.9 }), "floor"), wall: detailed(V({ roughness: 0.92 }), "paint"), cloud: V({ roughness: 1 }),
    peaks: Object.assign(wild(75), { fog: false }), // the far range stays crisp in the dawn air
    dawn: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
    sky: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }),
  };
  const blob = canvasTexture(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  });
  const roots = Object.fromEntries(TRIP_KEYS.map((k) => { const g = new THREE.Group(); g.name = `trip-${k}`; g.visible = false; return [k, g]; })) as Record<TripKey, THREE.Group>;
  const merge = (k: TripKey) => {
    const m = mergeBuckets(roots[k], mats);
    for (const d of [m.sky, m.dawn]) if (d) { d.castShadow = d.receiveShadow = false; d.renderOrder = 6; d.frustumCulled = false; } // over the sky shader, under everything else
    return m;
  };

  // ======== Tsomgo Lake ========
  put("snow", heightfield(TS.x, TS.z + 130, 640, 560, 170, 150, tsomgoH, (y, _s, x, z) => {
    if (lakeE(x, z) < 1.06) return 0x6f655c; // the shore
    return y > 1.6 + 5 * wave(x * 6, z * 6, 9) || wave(x * 5, z * 5, 9) > 0.62 ? mix(0xe4eaf1, 0xf2f6fa, wave(x * 4, z * 4, 1)) : mix(0x6e6258, 0x544b44, wave(x * 3, z * 3, 8)); // snow, with bare scree by the water (the steep faces turn to rock by themselves)
  }), 0, 0, 0);
  put("lake", new THREE.CircleGeometry(1, 64), LK.x, 0.02, LK.z, 0, -Math.PI / 2, 0, LK.rx, LK.rz, 1);
  { // the ropeway: two cables, two towers, the stations
    for (const side of [-1, 1]) {
      const pts = Array.from({ length: 41 }, (_, i) => cableAt(i / 40, side));
      c("vc-metal", new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.09, 4), 0x2b2f35, 0, 0, 0);
    }
    for (const u of [0.36, 0.7]) {
      const p = cableAt(u), base = tsomgoH(p.x, p.z), h = p.y - base + 1.5;
      for (const dx of [-1.6, 1.6]) c("vc-metal", BOX, 0x6d7076, p.x + dx, base + h / 2, p.z, 0, 0, dx * 0.04, 0.35, h, 0.35);
      c("vc-metal", BOX, 0x6d7076, p.x, p.y + 1.3, p.z, 0, 0, 0, 4.2, 0.3, 0.4);
    }
    for (const u of [0, 1]) {
      const p = cableAt(u), y = tsomgoH(p.x, p.z);
      c("vc", rbox(9, 6, 7, 0.1), 0xc9c4bb, p.x, y + 3, p.z);
      c("vc", rbox(10, 0.5, 8, 0.1), 0x8c2f2a, p.x, y + 6.2, p.z);
    }
  }
  { // prayer flags on poles by the shore, and boulders
    const FLAG = [0x2f6fb5, 0xf4efe6, 0xc8342a, 0x2f8a4a, 0xf2c230];
    const gy = (x: number, z: number) => tsomgoH(x, z);
    for (const [ax, az, bx, bz] of [[TS.x - 18, TS.z - 14, TS.x - 2, TS.z - 6], [TS.x - 2, TS.z - 6, TS.x + 14, TS.z - 12], [TS.x - 18, TS.z - 14, TS.x - 9, TS.z + 2]]) {
      const a = new THREE.Vector3(ax, gy(ax, az) + 4.6, az), b = new THREE.Vector3(bx, gy(bx, bz) + 4.6, bz), ry = -Math.atan2(bz - az, bx - ax);
      for (const p of [a, b]) c("vc", CYL(0.07, 4.8), 0x6b4a2e, p.x, p.y - 2.3, p.z);
      for (let i = 1; i < 28; i++) {
        const u = i / 28, p = new THREE.Vector3().lerpVectors(a, b, u); p.y -= 1.1 * 4 * u * (1 - u);
        c("vc", BOX, FLAG[i % 5], p.x, p.y - 0.22, p.z, ry + (rnd() - 0.5) * 0.4, 0, (rnd() - 0.5) * 0.15, 0.3, 0.4, 0.006);
      }
    }
    for (let i = 0; i < 14; i++) {
      const a = rnd() * Math.PI * 2, e = 1.1 + rnd() * 0.5, x = LK.x + Math.cos(a) * LK.rx * e, z = LK.z + Math.sin(a) * LK.rz * e;
      if (z < TS.z - 20) continue;
      const s = 0.6 + rnd() * 1.4; c("vc", new THREE.DodecahedronGeometry(s, 1), 0x5f5852, x, tsomgoH(x, z) + s * 0.4, z, rnd() * 3, rnd() * 3, 0, 1, 0.7, 1);
    }
  }
  { // two yaks by the shore: shaggy, one dark, one pied
    const yak = (x: number, z: number, ry: number, col: number, patch: number) => {
      const y = tsomgoH(x, z), at = (lx: number, ly: number, lz: number): [number, number, number] => [x + lx * Math.cos(ry) + lz * Math.sin(ry), y + ly, z - lx * Math.sin(ry) + lz * Math.cos(ry)];
      const p = (key: string, geo: THREE.BufferGeometry, color: number, l: [number, number, number], s: [number, number, number], rz = 0) => c(key, geo, color, ...at(...l), ry, 0, rz, ...s);
      p("vc", BALL, col, [0, 1.05, 0], [0.95, 0.6, 0.55]); // the body
      p("vc", BALL, col, [0.45, 1.35, 0], [0.5, 0.42, 0.45]); // the hump
      p("vc", new THREE.CylinderGeometry(0.58, 0.66, 0.5, 12, 1, true), col, [0, 0.62, 0], [1.55, 1, 0.92]); // the long fur skirt
      p("vc", BALL, patch, [-0.2, 1.08, 0], [0.5, 0.5, 0.57]);
      p("vc", BALL, col, [1.05, 0.95, 0], [0.32, 0.28, 0.24]); // the head, low
      p("vc", BALL, 0x3a302a, [1.3, 0.85, 0], [0.12, 0.12, 0.13]);
      for (const s of [-1, 1]) p("vc", new THREE.TorusGeometry(0.16, 0.03, 4, 8, Math.PI * 0.8), 0xe8e2d8, [1.05, 1.15, s * 0.18], [1, 1, 1], s * 0.6); // horns
      for (const [lx, lz] of [[0.55, -0.25], [0.55, 0.25], [-0.55, -0.25], [-0.55, 0.25]]) p("vc", CYL(0.09, 0.7), col, [lx, 0.35, lz], [1, 1, 1]);
      p("vc", BALL, col, [-0.98, 0.85, 0], [0.12, 0.35, 0.12], 0.3); // the tail
    };
    yak(TS.x - 9, TS.z - 5, 0.4, 0x2b2420, 0x2b2420);
    yak(TS.x - 12.5, TS.z - 2, 2.6, 0x2b2420, 0x6b5a4c);
  }
  skyDome(TS.x, TS.z + 130, 560, 0xc3d8ea, 0x2f68b0); // a clear high-altitude sky
  merge("tsomgo");
  const cabinGeo = mergeGeometries([
    tint(rbox(2.2, 2, 2.2, 0.15), 0xc0392b), tint(new THREE.BoxGeometry(2.24, 0.7, 2.24).translate(0, 0.35, 0), 0x22303a),
    tint(new THREE.BoxGeometry(0.1, 2.4, 0.1).translate(0, 2.2, 0), 0x2b2f35), tint(new THREE.BoxGeometry(0.6, 0.3, 0.4).translate(0, 3.4, 0), 0x2b2f35),
  ])!;
  const cabins = [-1, 1].map(() => { const m = new THREE.Mesh(cabinGeo, vc); m.castShadow = true; m.scale.setScalar(1.3); roots.tsomgo.add(m); return m; });

  // ======== Gangtok, MG Marg ========
  const signQuads: THREE.BufferGeometry[] = [], frontQuads: THREE.BufferGeometry[] = [], shrubs: [number, number, number, number][] = [];
  {
    const Z0 = GG.z - 20, Z1 = GG.z + 95, zc = (Z0 + Z1) / 2;
    c("pave", BOX, 0x8a837a, GG.x, 0.05, zc, 0, 0, 0, 14.8, 0.1, Z1 - Z0); // the paving
    for (let z = Z0; z < Z1; z += 1.2) c("pave", BOX, 0x56524e, GG.x, 0.101, z, 0, 0, 0, 14.8, 0.002, 0.03);
    for (const s of [-1, 1]) c("vc", BOX, 0x8f8a80, GG.x + s * 7.3, 0.14, zc, 0, 0, 0, 0.3, 0.28, Z1 - Z0); // kerbs
    for (let z = GG.z + 4; z < Z1 - 6; z += 14) { // the median: planters, shrubs, benches facing out
      c("vc", rbox(1.4, 0.55, 8, 0.05), 0x8f8a80, GG.x, 0.38, z);
      for (let k = 0; k < 5; k++) shrubs.push([GG.x + (rnd() - 0.5) * 0.5, 0.55, z - 3 + k * 1.5, 0.52 + rnd() * 0.16]);
      for (const s of [-1, 1]) {
        if (benchProp("vc", GG.x + s * 1.3, z, s * Math.PI / 2)) continue; // Kenney's bench (the old slat bench below when the kit isn't in)
        c("vc", rbox(0.45, 0.07, 1.8, 0.02), 0x6b4a2e, GG.x + s * 1.3, 0.55, z);
        c("vc", rbox(0.06, 0.4, 1.8, 0.02), 0x6b4a2e, GG.x + s * 1.06, 0.8, z);
        for (const dz of [-0.7, 0.7]) c("vc-metal", BOX, 0x1b1b22, GG.x + s * 1.3, 0.27, z + dz, 0, 0, 0, 0.4, 0.44, 0.05);
      }
    }
    for (let z = GG.z - 4; z < Z1; z += 10) for (const s of [-1, 1]) { // lamp posts with warm globes
      if (lampPost("vc", GG.x + s * 5.6, z, s)) { const [hx, hy] = lampHead(s); c("glow", new THREE.SphereGeometry(0.2, 12, 8), 0xffc98a, GG.x + s * 5.6 + hx, hy, z); continue; } // Kenney's steel lamp reaching over the street, the warm globe in its head
      c("vc-metal", CYL(0.07, 3.9), 0x1b1b22, GG.x + s * 5.6, 2.05, z);
      c("glow", new THREE.SphereGeometry(0.24, 12, 8), 0xffc98a, GG.x + s * 5.6, 4.1, z);
      c("vc-metal", CYL(0.2, 0.06, 12), 0x1b1b22, GG.x + s * 5.6, 4.36, z);
    }
    for (let z = GG.z + 8; z < Z1; z += 12) for (let i = 0; i <= 24; i++) { // strings of fairy lights across the street
      const u = i / 24; c("glow", new THREE.IcosahedronGeometry(0.07, 0), [0xffd38a, 0xfff1c8][i % 2], GG.x - 7.4 + 14.8 * u, 6.4 - 0.9 * 4 * u * (1 - u), z);
    }
    const PAL = [0xe9dcc4, 0xd8c3a5, 0xc9d3c8, 0xe3c7b8, 0xbfc9d6, 0xd9cfb0];
    let shop = 0;
    for (const s of [-1, 1]) for (let z = Z0; z < Z1;) { // the buildings: shops below, lit windows above
      const w = 8 + rnd() * 5, floors = 3 + Math.floor(rnd() * 3), H = floors * 3.1 + 0.6, face = GG.x + s * 7.5, cz = z + w / 2, cx = face + s * 4.5;
      c("wall", rbox(9, H, w - 0.2, 0.08), PAL[Math.floor(rnd() * PAL.length)], cx, H / 2, cz);
      c("vc", BOX, 0x8f8a80, cx, H + 0.25, cz, 0, 0, 0, 9.2, 0.5, w); // the parapet
      if (rnd() < 0.6) c("vc", CYL(0.6, 1.2, 10), 0x1b1b22, cx + s * 2, H + 1.1, cz + (rnd() - 0.5) * 3); // a water tank
      quadInto(frontQuads, [(shop % 4) * 512, 0, 512, 256], 2048, 256, face - s * 0.03, 1.42, cz, s < 0 ? Math.PI / 2 : -Math.PI / 2, w - 1.2, 2.55); // the shopfront, lit inside
      c("vc", BOX, 0x2b2f35, face - s * 0.06, 2.75, cz, 0, 0, 0, 0.12, 0.15, w - 1.2);
      quadInto(signQuads, [0, (shop++ % SHOPS.length) * 64, 1024, 64], 1024, 512, face - s * 0.1, 3.15, cz, s < 0 ? Math.PI / 2 : -Math.PI / 2, Math.min(w - 1.6, 6), 0.42);
      const n = Math.max(2, Math.floor(w / 2.3));
      for (let f = 1; f < floors; f++) {
        const y = f * 3.1 + 1.6;
        for (let k = 0; k < n; k++) { const wz = z + ((k + 0.5) * w) / n, lit = rnd() < 0.6; c(lit ? "glow" : "vc", BOX, lit ? [0xffcf8a, 0xffe2b0, 0xf2b86a][k % 3] : 0x22262e, face - s * 0.02, y, wz, 0, 0, 0, 0.05, 1.3, 1.05); }
        if (f % 2) { c("vc", BOX, 0xd8d3ca, face - s * 0.45, y - 0.95, cz, 0, 0, 0, 0.9, 0.12, w - 1); c("vc-metal", BOX, 0x2b2f35, face - s * 0.88, y - 0.5, cz, 0, 0, 0, 0.04, 0.8, w - 1); } // a balcony
      }
      z += w;
    }
    put("far", heightfield(GG.x, GG.z + 330, 900, 500, 60, 40, hillH, (y, _s, x, z) => mix(0x1a231f, 0x2a332c, wave(x, z, 3))), 0, 0, 0); // the dark hill
    skyDome(GG.x, GG.z + 30, 470, 0x2c2b4c, 0x070b18); // the night sky
  }
  merge("gangtok");
  {
    const atlas = canvasTexture(1024, 512, (g) => SHOPS.forEach((name, i) => {
      g.fillStyle = ["#b8322a", "#1f4e8c", "#2f6b3a", "#5b2a86", "#9a4632", "#0f2f66", "#8c2f2a", "#2b2f35"][i]; g.fillRect(0, i * 64, 1024, 64);
      g.fillStyle = "#fff3d6"; fitFont(g, name, 980, 44, "700"); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(name, 512, i * 64 + 34);
    }));
    const signs = new THREE.Mesh(mergeGeometries(signQuads)!, new THREE.MeshBasicMaterial({ map: atlas, color: new THREE.Color(1.15, 1.1, 1.0), toneMapped: false }));
    // four shops seen through their glass: shelves of goods under warm lamps, someone at the counter, a door, posters on the pane
    const inside = canvasTexture(2048, 256, (g) => { for (let n = 0; n < 4; n++) {
      const X = n * 512, R = seeded(70 + n), gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#f3c983"); gr.addColorStop(0.55, "#b9773a"); gr.addColorStop(1, "#4a2a18"); g.fillStyle = gr; g.fillRect(X, 0, 512, 256);
      for (let r = 0; r < 4; r++) { const y = 62 + r * 40; g.fillStyle = "#5a3520"; g.fillRect(X + 12, y, 350, 5); for (let x = 16; x < 352;) { const bw = 7 + R() * 16, bh = 12 + R() * 20; g.fillStyle = `hsl(${[12, 35, 48, 190, 110, 350][Math.floor(R() * 6)]} ${40 + R() * 35}% ${28 + R() * 34}%)`; g.fillRect(X + x, y - bh, bw, bh); x += bw + 1 + R() * 5; } }
      for (const x of [90, 220, 330]) { const l = g.createRadialGradient(X + x, 24, 2, X + x, 24, 60); l.addColorStop(0, "rgba(255,244,210,1)"); l.addColorStop(0.2, "rgba(255,226,160,.75)"); l.addColorStop(1, "rgba(255,200,120,0)"); g.fillStyle = l; g.fillRect(X + x - 60, 0, 120, 90); }
      const p = 120 + n * 60; g.fillStyle = "#2a1a14"; g.beginPath(); g.arc(X + p, 124, 15, 0, 7); g.fill(); g.fillRect(X + p - 24, 138, 48, 70); g.fillStyle = "#6e3f22"; g.fillRect(X + 30, 196, 320, 60); // the keeper behind the counter
      g.fillStyle = "#33231a"; g.fillRect(X + 372, 0, 10, 256); g.fillRect(X + 502, 0, 10, 256); g.fillRect(X, 0, 8, 256); g.fillRect(X + 186, 0, 6, 256); g.fillRect(X, 0, 512, 8); g.fillRect(X, 236, 382, 20); g.fillStyle = "rgba(40,24,16,.55)"; g.fillRect(X + 382, 150, 120, 106); g.fillStyle = "#d9b46a"; g.fillRect(X + 392, 128, 5, 40); // frames and the door
      g.fillStyle = ["#c8342a", "#f4efe6", "#1f6f8c", "#e0a22e"][n]; g.fillRect(X + 200, 150, 46, 60); g.fillStyle = "rgba(255,255,255,.75)"; for (let k = 0; k < 4; k++) g.fillRect(X + 207, 162 + k * 11, 32 - k * 4, 4);
    } });
    roots.gangtok.add(new THREE.Mesh(mergeGeometries(frontQuads)!, new THREE.MeshBasicMaterial({ map: inside, color: new THREE.Color(0.92, 0.86, 0.8), toneMapped: false })));
    forest(roots.gangtok, shrubs, [0x3d6e2e, 0x4a7a34, 0x2f5a2a]);
    const pg = new THREE.BufferGeometry(), lp: number[] = [];
    for (let i = 0; i < 700; i++) { const x = GG.x + (rnd() - 0.5) * 800, z = GG.z + 130 + rnd() * 300; lp.push(x, hillH(x, z) + 1, z); }
    pg.setAttribute("position", new THREE.Float32BufferAttribute(lp, 3));
    const town = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffd59a, size: 1.8, map: blob, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    roots.gangtok.add(signs, town);
  }

  // ======== Batasia Loop ========
  const tea: [number, number, number, number][] = [];
  {
    put("land", heightfield(LC.x, LC.z + 100, 1400, 1400, 170, 170, batasiaH, (y, _s, x, z) => {
      const rr = Math.hypot(x - LC.x, z - LC.z);
      if (rr < 24) return mix(0x5f8a45, 0x6f9a50, wave(x * 3, z * 3, 2)); // the garden lawn
      if (rr > 320) return mix(0x46603f, 0x5b6f50, wave(x, z, 3)); // the ridges beyond, in the haze
      return mix(0x2e4f27, 0x3a5d2e, wave(x * 2, z * 2, 6)); // between the tea rows
    }), 0, 0, 0);
    const TOWN_W = 0.7; // half the town's sector (radians)
    for (let rr = 26.5, k = 0; rr < 62; rr += 2.1, k++) for (let a = 0; a < Math.PI * 2 - 2 * TOWN_W; a += 1.02 / rr) { // tea: rows of clipped bushes following the contours, everywhere but the town
      if (rnd() < 0.02 || Math.abs(((a * 5) % 1) - 0.5) < 0.6 / rr) continue; // the odd gap, and the pickers' paths between the plots
      const b = A_TOWN + TOWN_W + a, x = LC.x + Math.cos(b) * rr, z = LC.z + Math.sin(b) * rr; tea.push([x, batasiaH(x, z) - 0.28, z, 0.72 + rnd() * 0.14]);
    }
    { // Darjeeling town: houses stepping down the flank, pastel walls, red, green and blue roofs, each on a stone base
      const WALLS = [0xe9dcc4, 0xd8c3a5, 0xc9d3c8, 0xe3c7b8, 0xbfc9d6, 0xf0e6d2], ROOFS = [0x9a3a2e, 0x3f6b4a, 0x3d5f8a, 0x8f9aa3, 0xb8322a];
      for (let i = 0; i < 80; i++) {
        const a = A_TOWN + (rnd() - 0.5) * 2 * TOWN_W * 0.92, rr = 40 + rnd() * 200, x = LC.x + Math.cos(a) * rr, z = LC.z + Math.sin(a) * rr, y = batasiaH(x, z);
        const w = 4 + rnd() * 4, d = 4 + rnd() * 3, h = 3 + Math.floor(rnd() * 3) * 2.8, ry = Math.PI / 2 - a; // the front (local z) faces the hilltop
        c("vc", BOX, 0x7d746b, x, y - 2.5, z, ry, 0, 0, w, 5, d); // the base, into the slope
        c("vc", BOX, WALLS[Math.floor(rnd() * WALLS.length)], x, y + h / 2, z, ry, 0, 0, w, h, d);
        c("vc", BOX, ROOFS[Math.floor(rnd() * ROOFS.length)], x, y + h + 0.12, z, ry, 0, 0, w + 0.5, 0.24, d + 0.5);
        for (let k = 0; k < 2; k++) c("vc", BOX, 0x2a2f38, x + Math.cos(a) * (-d / 2 - 0.02), y + h * (0.35 + k * 0.35), z + Math.sin(a) * (-d / 2 - 0.02), ry, 0, 0, w * 0.6, 0.7, 0.04); // windows facing the hill top
      }
    }
    c("flat", new THREE.RingGeometry(LOOP_R - 0.9, LOOP_R + 0.9, 96), 0x7a746c, LC.x, 0.03, LC.z, 0, -Math.PI / 2); // the ballast
    for (let k = 0; k < 140; k++) { const a = (k / 140) * Math.PI * 2; c("vc", BOX, 0x4b3b2e, LC.x + Math.cos(a) * LOOP_R, 0.08, LC.z + Math.sin(a) * LOOP_R, -a, 0, 0, 1.4, 0.1, 0.22); }
    for (const dr of [-0.33, 0.33]) c("vc-metal", new THREE.TorusGeometry(LOOP_R + dr, 0.035, 4, 160), 0x8e949c, LC.x, 0.16, LC.z, 0, Math.PI / 2);
    c("flat", new THREE.RingGeometry(14.5, 16, 64), 0xb9a684, LC.x, 0.04, LC.z, 0, -Math.PI / 2); // the garden path
    for (let k = 0; k < 12; k++) { // flower beds round the memorial
      const a = (k / 12) * Math.PI * 2 + 0.26, bx = LC.x + Math.cos(a) * 11.5, bz = LC.z + Math.sin(a) * 11.5, col = [0xc8342a, 0xf2c230, 0x8a4fb5, 0xf4efe6][k % 4];
      for (let i = 0; i < 6; i++) c("vc", new THREE.IcosahedronGeometry(0.32, 0), col, bx + (rnd() - 0.5) * 2.2, 0.22, bz + (rnd() - 0.5) * 2.2);
    }
    // the Gorkha war memorial: stepped base, plinth, the soldier in bronze
    c("vc", new THREE.CylinderGeometry(4.6, 4.9, 0.5, 8), 0x9a958c, LC.x, 0.25, LC.z);
    c("vc", new THREE.CylinderGeometry(3.4, 3.6, 0.5, 8), 0xa8a399, LC.x, 0.75, LC.z);
    c("vc", rbox(1.8, 4, 1.8, 0.05), 0x8f8a80, LC.x, 3, LC.z);
    const B = 0x3b3226;
    c("vc", CYL(0.32, 1.3, 10), B, LC.x, 5.65, LC.z); c("vc", CYL(0.4, 1.2, 10), B, LC.x, 6.85, LC.z);
    c("vc", BALL, B, LC.x, 7.75, LC.z, 0, 0, 0, 0.26, 0.3, 0.26); c("vc", CYL(0.45, 0.06, 14), B, LC.x, 8.02, LC.z); c("vc", CYL(0.24, 0.22, 10), B, LC.x, 8.15, LC.z);
    c("vc", BOX, B, LC.x + 0.45, 6.6, LC.z - 0.2, 0, 0, 0.15, 0.08, 1.6, 0.08); // the rifle
    // Kanchenjunga far beyond the valley: the same broad massif as Tiger Hill's, bluer in the day haze
    put("haze", heightfield(KX, KZ + 60, 1800, 600, 170, 60, kanchH, (y, _s, x, z) => (y > 10 + 30 * wave(x * 2, z * 2, 8) ? 0xeef2f8 : mix(0x5d6577, 0x6d7488, wave(x * 3, z * 3, 5)))).translate(-KX, 0, -KZ), BT.x + 100, -20, BT.z + 850);
  }
  skyDome(LC.x, LC.z + 300, 780, 0xd7e2ea, 0x4f86c4);
  merge("batasia");
  { // forest on every slope the tea and the town leave free
    const spots: [number, number, number, number][] = [];
    forest(roots.batasia, tea, [0x3f7a2c, 0x4a8832, 0x376e28]);
    for (let i = 0; i < 40000 && spots.length < (qualityNow === "lite" ? 4200 : 9000); i++) {
      const a = rnd() * Math.PI * 2, r = i % 3 ? 64 + rnd() * 270 : 300 + rnd() * 330, x = LC.x + Math.cos(a) * r, z = LC.z + Math.sin(a) * r, off = Math.abs(Math.atan2(Math.sin(a - A_TOWN), Math.cos(a - A_TOWN)));
      if ((off < 0.75 && r < 245) || wave(x * 1.4, z * 1.4, 4) < 0.3) continue;
      spots.push([x, batasiaH(x, z) - 1, z, 2.4 + rnd() * 2.2 + r * 0.008]);
    }
    forest(roots.batasia, spots, [0x2f5a2c, 0x3c6a2f, 0x4d7a36, 0x2a5230], 55); // Darjeeling's ridges: mostly conifers
  }
  // the toy train (no kit has one): a small saddle-tank engine in deep blue with red buffers, and wooden coaches, blue below and cream above
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, col: number, r = 0.03) => tint(rbox(w, h, d, r).translate(x, y, z), col), tube = (r: number, l: number, x: number, y: number, z: number, col: number, r2 = r) => tint(new THREE.CylinderGeometry(r2, r, l, 22).rotateZ(Math.PI / 2).translate(x, y, z), col), up = (r: number, h: number, x: number, y: number, z: number, col: number, r2 = r) => tint(new THREE.CylinderGeometry(r2, r, h, 18).translate(x, y, z), col);
  const wheel = (r: number, x: number, z: number) => [tint(new THREE.CylinderGeometry(r, r, 0.07, 22).rotateX(Math.PI / 2).translate(x, r, z), 0x1a1a1e), tint(new THREE.TorusGeometry(r * 0.93, 0.02, 6, 22).translate(x, r, z + Math.sign(z) * 0.04), 0xb4b8bd), tint(new THREE.CylinderGeometry(r * 0.3, r * 0.3, 0.03, 12).rotateX(Math.PI / 2).translate(x, r, z + Math.sign(z) * 0.05), 0x8c2f2a)];
  const NAVY = 0x23508c, DARK = 0x17181c, BRASS = 0xc9a24a, RED = 0xb8322a, CREAM = 0xf0e6cf;
  const engineGeo = mergeGeometries([
    tube(0.4, 2.3, 0.55, 1.12, 0, NAVY), tube(0.41, 0.34, 1.72, 1.12, 0, DARK), tube(0.3, 0.04, 1.91, 1.12, 0, 0x2b2c31), ...[-0.3, 0.35, 1].map((x) => tube(0.412, 0.05, x, 1.12, 0, BRASS)), // the boiler, its smokebox and bands
    box(1.3, 0.5, 1.02, 0.35, 1.34, 0, NAVY, 0.14), box(1.1, 0.03, 1.03, 0.35, 1.36, 0, CREAM, 0.01), // the saddle tank, lined
    up(0.13, 0.5, 1.62, 1.78, 0, DARK, 0.1), up(0.15, 0.08, 1.62, 2.04, 0, BRASS), up(0.17, 0.3, 0.75, 1.7, 0, BRASS, 0.12), tint(new THREE.SphereGeometry(0.12, 14, 8).translate(0.75, 1.86, 0), BRASS), up(0.05, 0.22, 0.15, 1.7, 0.1, BRASS), // chimney, dome, whistle
    box(0.12, 0.9, 1.35, -0.42, 1.2, 0, NAVY), box(1.2, 0.72, 0.07, -1.02, 1.1, 0.64, NAVY), box(1.2, 0.72, 0.07, -1.02, 1.1, -0.64, NAVY), ...[-0.44, -1.58].flatMap((x) => [-0.64, 0.64].map((z) => box(0.08, 1.5, 0.08, x, 1.4, z, NAVY, 0.02))), box(1.5, 0.09, 1.6, -1.02, 2.17, 0, DARK, 0.04), box(0.5, 0.3, 1.1, -1.35, 0.95, 0, 0x101013), // the open cab
    box(3.9, 0.13, 1.2, 0, 0.62, 0, DARK), box(0.12, 0.3, 1.45, 1.98, 0.6, 0, RED), box(0.12, 0.3, 1.45, -1.98, 0.6, 0, RED), ...[-0.5, 0.5].map((z) => tube(0.09, 0.2, 2.1, 0.6, z, 0x8e949c)), tint(new THREE.CylinderGeometry(0.13, 0.13, 0.16, 16).rotateZ(Math.PI / 2).translate(1.98, 1.42, 0), BRASS), tint(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 16).rotateZ(Math.PI / 2).translate(2.07, 1.42, 0), 0xfff3d0),
    ...[-1, 0, 1].flatMap((x) => [-0.52, 0.52].flatMap((z) => wheel(0.33, x, z))), ...[-0.62, 0.62].map((z) => box(2.1, 0.06, 0.04, 0, 0.3, z, 0xb4b8bd, 0.01)), ...[-0.62, 0.62].map((z) => tube(0.13, 0.42, 1.5, 0.42, z, DARK)),
  ].map((g) => (g.index ? g.toNonIndexed() : g)))!;
  const coachGeo = mergeGeometries([
    box(5.2, 0.86, 1.56, 0, 1.02, 0, NAVY, 0.05), box(5.22, 0.04, 1.6, 0, 1.44, 0, BRASS, 0.01), box(5.2, 0.24, 1.56, 0, 2.05, 0, CREAM, 0.04), ...[-2.58, -1.75, -0.88, 0, 0.88, 1.75, 2.58].flatMap((x) => [-0.74, 0.74].map((z) => box(0.14, 0.6, 0.08, x, 1.7, z, CREAM, 0.02))), // sides, window posts
    box(5.04, 0.52, 1.4, 0, 1.7, 0, 0x2a3138, 0.02), ...[-0.72, 0.72].flatMap((z) => [-2.16, -1.3, -0.44, 0.44, 1.3, 2.16].map((x) => box(0.7, 0.05, 0.06, x, 1.72, z, 0xd9d2c0, 0.01))), ...[-2.16, 2.16].flatMap((x) => [-0.79, 0.79].map((z) => box(0.62, 0.8, 0.02, x, 1.02, z, 0x2c5f9f, 0.01))), // glass, rails, doors
    tint(new THREE.CylinderGeometry(1.28, 1.28, 5.5, 28, 1, false, -0.72, 1.44).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).translate(0, 1.23, 0), 0x9aa3aa), box(4.8, 0.16, 1.15, 0, 0.5, 0, DARK), ...[-1.4, 0, 1.4].map((x) => box(0.26, 0.12, 0.26, x, 2.53, 0, 0x6d7076, 0.03)),
    ...[-1.95, -1.4, 1.4, 1.95].flatMap((x) => [-0.52, 0.52].flatMap((z) => wheel(0.25, x, z))),
  ].map((g) => (g.index ? g.toNonIndexed() : g)))!;
  const paint = V({ roughness: 0.42, metalness: 0.15 });
  const train = [engineGeo, coachGeo, coachGeo].map((g) => { const m = new THREE.Mesh(g, paint); m.castShadow = true; roots.batasia.add(m); return m; });
  const MIST = [[150, 10, 420], [-220, 0, 380], [30, 25, 540]]; // light mist, only down in the valley far off
  const mist = MIST.map(([dx, y, dz]) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: blob, transparent: true, depthWrite: false, opacity: 0.3, color: 0xe9eef2 }));
    sp.position.set(LC.x + dx, y, LC.z + dz); sp.scale.set(260, 60, 1); roots.batasia.add(sp); return sp;
  });

  // ======== Tiger Hill ========
  {
    const top = (x: number, z: number) => -(THREE.MathUtils.smoothstep(Math.hypot(x - TH.x, z - (TH.z - 6)), 4, 120) ** 0.8) * 70 + 1.2 * wave(x, z, 3);
    put("land", heightfield(TH.x, TH.z, 260, 260, 80, 80, top, (y, _s, x, z) => (y > -2 ? mix(0x3c4a30, 0x4a5a3a, wave(x * 3, z * 3, 1)) : mix(0x1f2e1c, 0x2a3a24, wave(x, z, 4)))), 0, 0, 0);
    c("vc", rbox(12, 0.3, 4, 0.05), 0x9a958c, TH.x, 0.15, TH.z + 1); // the viewing deck
    for (let x = -5.6; x <= 5.6 + 1e-6; x += 1.4) c("vc-metal", CYL(0.04, 1.1), 0x2b2f35, TH.x + x, 0.85, TH.z + 2.9);
    for (const y of [0.75, 1.35]) c("vc-metal", BOX, 0x2b2f35, TH.x, y, TH.z + 2.9, 0, 0, 0, 11.4, 0.05, 0.05);
    put("peaks", heightfield(KX, KZ + 60, 1800, 600, 240, 90, kanchH, (y, _s, x, z) => {
      if (y > 5 + 30 * wave(x * 2, z * 2, 8)) return 0xf8f0f0; // snow (the rock shows by itself where it is steep)
      return mix(0x3e3a46, 0x4a4652, wave(x * 3, z * 3, 5));
    }), 0, 0, 0);
    const puff = (x: number, z: number, k: number, seed: number) => Math.abs(2 * wave(x * k + 14 * wave(z, x, seed + 3), z * k, seed) - 1); // rounded tops with creases between them
    const cloudH = (x: number, z: number) => -47 + 17 * puff(x, z, 0.5, 5) + 10 * puff(x, z, 1.7, 2) + 5 * puff(x, z, 4.6, 8);
    put("cloud", heightfield(TH.x, TH.z + 430, 1900, 1000, 230, 130, cloudH, (y) => mix(0xa792b4, 0xfff4ee, (y + 47) / 28)), 0, 0, 0); // the sea of clouds, from the hill to the foot of the range
  }
  skyDome(TH.x, TH.z + 300, 850, 0xf4b98e, 0x4d6fa6, "dawn"); // dawn: peach on the horizon, blue above
  merge("tiger");
  pines(roots.tiger, Array.from({ length: 34 }, (_, i) => { const s = i % 2 ? 1 : -1, near = i < 8, x = TH.x + s * (near ? 7.6 + rnd() * 5 : 9 + rnd() * 34), z = near ? TH.z + 2 + rnd() * 5 : TH.z - 34 + rnd() * 62; return { kind: "pine", x, z, y: -(THREE.MathUtils.smoothstep(Math.hypot(x - TH.x, z - (TH.z - 6)), 4, 120) ** 0.8) * 70 - 0.4, s: 0.9 + rnd() * 0.8, ry: rnd() * 6, c: 0x2f4a30 }; }));
  const breath = (["tsomgo", "tiger"] as const).map((k) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: blob, transparent: true, depthWrite: false, opacity: 0, color: 0xeef4fa })); roots[k].add(sp); return sp; }), smoke = Array.from({ length: 5 }, () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: blob, transparent: true, depthWrite: false, color: 0xe6e4e0 })); roots.batasia.add(sp); return sp; });
  const COLD = new THREE.Color(0.26, 0.31, 0.56), GOLD = new THREE.Color(1.25, 0.86, 0.6), WHITE = new THREE.Color(1, 1, 1); let noon = 0;

  return {
    roots,
    /** Cold air: a small cloud at someone's mouth every few seconds. */
    breathe(at: THREE.Vector3, yaw: number, t: number) { const p = (t % 2.7) / 1.5; for (const sp of breath) { const m = sp.material; m.opacity = p < 1 ? 0.3 * Math.min(1, p * 7) * (1 - p) : 0; sp.position.set(at.x - Math.sin(yaw) * (0.12 + 0.3 * p), at.y - 0.08 + 0.07 * p, at.z - Math.cos(yaw) * (0.12 + 0.3 * p)); sp.scale.setScalar(0.07 + 0.3 * p); } },
    /** The same locals in another scene: the early risers at Tiger Hill's rail. */
    stand(c: Character | undefined, key: TripKey, x: number, y: number, z: number, ry: number) { if (!c) return; c.root.position.set(x, y, z); c.root.rotation.y = ry; if (c.root.parent !== roots[key]) roots[key].add(c.root); },
    /** A loaded local on MG Marg. */
    add(c: Character, p: (typeof TRIP_PEOPLE)[number]) { c.root.position.set(GG.x + p.x, 0.1, GG.z + p.z); c.root.rotation.y = p.ry; roots.gangtok.add(c.root); },
    /** What moves during a shot: the ropeway cabins, the toy train round the loop, the mist. */
    place(key: TripKey, t01: number) {
      if (key === "tsomgo") cabins.forEach((m, k) => { const p = cableAt(k ? 0.44 - 0.12 * t01 : 0.14 + 0.12 * t01, k ? 1 : -1); m.position.set(p.x, p.y - 4.5, p.z); m.rotation.y = -Math.atan2(176, 106); }); // along the cable
      if (key === "tiger") { // the first light: the summits first, then the sky, the clouds and the people at the rail
        const k = THREE.MathUtils.smoothstep(t01, 0.06, 0.42), sun = roots.tiger.parent?.children.find((o) => (o as THREE.DirectionalLight).isDirectionalLight) as THREE.DirectionalLight | undefined;
        (mats.peaks as THREE.MeshStandardMaterial).color.copy(COLD).lerp(GOLD, k); (mats.dawn as THREE.MeshBasicMaterial).color.copy(COLD).lerp(WHITE, 0.25 + 0.75 * k); (mats.cloud as THREE.MeshStandardMaterial).color.copy(COLD).lerp(WHITE, 0.2 + 0.8 * k);
        if (sun) { if (t01 < 0.01 || !noon) noon = sun.intensity; sun.intensity = noon * (0.05 + 0.95 * k); }
      } else noon = 0;
      if (key === "batasia") {
        const a = t01 < LOOP_CUT ? A_CAM - 0.95 + (0.78 * t01) / LOOP_CUT : Math.PI / 2 - 0.42 + (0.95 * (t01 - LOOP_CUT)) / (1 - LOOP_CUT);
        let back = 0;
        train.forEach((m, k) => { const ak = a - back / LOOP_R; m.position.set(LC.x + Math.cos(ak) * LOOP_R, 0.2, LC.z + Math.sin(ak) * LOOP_R); m.rotation.y = -(ak + Math.PI / 2); back += k ? 5.8 : 4.8; });
        smoke.forEach((sp, k) => { const age = ((t01 * 9 + k / 5) % 1), ak = a + 1.4 / LOOP_R - age * 0.16; sp.position.set(LC.x + Math.cos(ak) * LOOP_R, 2.3 + age * 1.9, LC.z + Math.sin(ak) * LOOP_R); sp.scale.setScalar(0.45 + age * 1.7); sp.material.opacity = 0.42 * (1 - age); });
        mist.forEach((sp, k) => { sp.position.x = LC.x + MIST[k][0] + t01 * 8; });
      }
    },
  };
}
