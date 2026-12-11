import * as THREE from "three";
import { tint } from "../engine/build";
import type { Line } from "../engine/police";
import { HOUSE_DIMS, fit, type HouseModel, type Kits, type PropModel } from "./ch8-kits";
const HOUSE_MODELS = Object.keys(HOUSE_DIMS) as HouseModel[];

// Ch.8's world beyond downtown (about 3× the area): the downtown grid's streets run on out to an arterial loop, and
// between them lie a residential grid of houses and lawns (north and east), a park with a lake and a jogging path
// (south), the gas station and the police station (west). Each district is merged on its own (frustum-culled apart)
// and hidden when far from the player.

export const ROADS = [-60, -20, 20, 60]; // downtown's street centre lines, both ways
export const RH = 6, LANE = 2.5, PARK = 5.1, SIDE = 9, SLAB = 0.15, EDGE = 66;
export const ART = 104; // the arterial loop's centre line
export const WORLD = 116;
export const BOUNDS = { minX: -113, maxX: 113, minZ: -113, maxZ: 113 };
export const CAR_BOUNDS = { minX: -110, maxX: 110, minZ: -110, maxZ: 110 };
const NO_SOUTH = new Set([-20, 20]); // the park: these streets stop at downtown's edge

/** Every street as a line (for the road graph, the road surface and the minimap). */
export const LINES: Line[] = [
  ...ROADS.map((R): Line => ({ axis: "z", at: R, from: -ART, to: NO_SOUTH.has(R) ? 60 : ART })),
  ...ROADS.map((R): Line => ({ axis: "x", at: R, from: -ART, to: ART })),
  { axis: "x", at: -ART, from: -ART, to: ART }, { axis: "x", at: ART, from: -ART, to: ART },
  { axis: "z", at: -ART, from: -ART, to: ART }, { axis: "z", at: ART, from: -ART, to: ART },
];

/** On a road (asphalt, feet at 0): downtown's streets, the streets out, the arterial. */
export function isRoad(x: number, z: number): boolean {
  if (Math.abs(x) <= EDGE && Math.abs(z) <= EDGE) { // downtown: everything that isn't a block
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (x >= ROADS[i] + RH && x <= ROADS[i + 1] - RH && z >= ROADS[j] + RH && z <= ROADS[j + 1] - RH) return false;
    return true;
  }
  return LINES.some((l) => { const a = l.axis === "x" ? x : z, c = l.axis === "x" ? z : x; return Math.abs(c - l.at) <= RH && a >= l.from - RH && a <= l.to + RH; });
}
export const groundY = (x: number, z: number) => (isRoad(x, z) ? 0 : SLAB);

// ---------- districts ----------
export type District = "dt" | "north" | "east" | "south" | "west";
export type Rect = { x0: number; x1: number; z0: number; z1: number };
/** Each district's area (for culling): downtown in the middle, the four bands around it (corners go with the band clockwise). */
export const DISTRICTS: Record<District, Rect> = {
  dt: { x0: -EDGE, x1: EDGE, z0: -EDGE, z1: EDGE },
  north: { x0: -EDGE, x1: WORLD, z0: -WORLD, z1: -EDGE },
  east: { x0: EDGE, x1: WORLD, z0: -EDGE, z1: WORLD },
  south: { x0: -WORLD, x1: EDGE, z0: EDGE, z1: WORLD },
  west: { x0: -WORLD, x1: -EDGE, z0: -WORLD, z1: EDGE },
};
export const districtOf = (x: number, z: number): District => (Object.keys(DISTRICTS) as District[]).find((d) => { const r = DISTRICTS[d]; return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1; }) ?? "dt";
const rectDist = (r: Rect, x: number, z: number) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));
export const CULL = 120; // m: a district farther than this from the player is hidden (the fog covers the edge)
/** The districts to draw for a player at (x, z). Pure. */
export const districtsInView = (x: number, z: number, r = CULL) => (Object.keys(DISTRICTS) as District[]).filter((d) => rectDist(DISTRICTS[d], x, z) <= r);

/** The plots between the streets outside downtown (each a sidewalk-ringed lawn): their rect and district. */
const edgesX = (lim: number[]) => lim.slice(0, -1).map((a, k) => [a + RH, lim[k + 1] - RH] as [number, number]);
const AX = [-ART, ...ROADS, ART];
export const PLOTS: (Rect & { d: District })[] = (() => {
  const out: (Rect & { d: District })[] = [];
  for (const [x0, x1] of edgesX(AX)) for (const [z0, z1] of edgesX(AX)) {
    if (Math.abs((x0 + x1) / 2) < EDGE && Math.abs((z0 + z1) / 2) < EDGE) continue; // downtown's own blocks
    if (z0 > EDGE - 1 && x0 > -EDGE && x1 < EDGE) continue; // the park (one wide plot, below)
    out.push({ x0, x1, z0, z1, d: districtOf((x0 + x1) / 2, (z0 + z1) / 2) });
  }
  out.push({ x0: -54, x1: 54, z0: EDGE, z1: ART - RH, d: "south" }); // the park
  return out;
})();
export const PARK_PLOT = PLOTS[PLOTS.length - 1];
export const LAKE = { x: 14, z: 83, rx: 17, rz: 6.5 };
export const JOG = { x: 6, z: 82, rx: 33, rz: 11 }; // the jogging path, an ellipse round the lake
export const TENT = { x: -44, z: 80, w: 9, d: 6 }; // the career fair, in the park
export const POLICE = { x0: -94, x1: -74, z0: -50, z1: -34, h: 8 }; // the station, facing the street to the east
export const POLICE_DOOR: [number, number] = [-68.2, -42]; // on its sidewalk: where you start again after an arrest
export const GAS = { canopy: { x0: -92, x1: -76, z0: -8, z1: 8 }, shop: { x0: -98, x1: -93, z0: -9, z1: 3, h: 4 } };
// ---------- hideouts: where lying low clears the stars ----------
/** The hideouts' places (each takes a plot's houses, or sits in the park): an alley, a parking garage, the car wash, a row
 *  of residential garages, the park's underpass. */
export const HIDE_SITES = {
  alley: { x0: -6, x1: 6, z0: -96, z1: -68 }, // two tall brick walls, a lane between
  garage: { x0: 70, x1: 94, z0: -50, z1: -30 }, // a roofed parking deck on pillars
  carwash: { x0: -92, x1: -78, z0: 32, z1: 48 }, // a tunnel you drive through
  garages: { x0: 70, x1: 94, z0: 72, z1: 92 }, // a row of four lock-up garages
  underpass: { x0: -42, x1: -26, z0: 88, z1: 95.5 }, // a short tunnel under the park's path
};
export const HIDEOUTS = [
  { x: 0, z: -82, r: 4.5, name: "alley" }, { x: 82, z: -40, r: 10, name: "parking garage" }, { x: -85, z: 40, r: 6.5, name: "car wash" },
  { x: 82, z: 84, r: 8, name: "garages" }, { x: -34, z: 91.7, r: 5, name: "underpass" },
];
const special = (p: Rect) => [POLICE, GAS.canopy, HIDE_SITES.alley, HIDE_SITES.garage, HIDE_SITES.carwash, HIDE_SITES.garages].some((s) => s.x0 >= p.x0 - 1 && s.x1 <= p.x1 + 1 && s.z0 >= p.z0 - 1 && s.z1 <= p.z1 + 1) || p === PARK_PLOT;

/** Houses: four per residential plot, set back behind a lawn and facing the nearer street. */
export type House = Rect & { h: number; color: number; front: "n" | "s" | "e" | "w"; d: District; model: HouseModel }; // h: to the roof's ridge
export const HOUSES: House[] = (() => {
  const out: House[] = [], COLORS = [0xe8dcc2, 0xc9d6df, 0xd9c2a8, 0xf0e6d6, 0xb8c9a8, 0xd8b4a0, 0xa9b8c9];
  let n = 0;
  for (const p of PLOTS) {
    if (special(p)) continue;
    const mx = (p.x0 + p.x1) / 2, mz = (p.z0 + p.z1) / 2;
    for (const qx of [0, 1]) for (const qz of [0, 1]) {
      const wide = p.x1 - p.x0 > p.z1 - p.z0, front = (wide ? (qz ? "s" : "n") : qx ? "e" : "w") as House["front"];
      const cx = qx ? (mx + p.x1) / 2 : (p.x0 + mx) / 2, cz = qz ? (mz + p.z1) / 2 : (p.z0 + mz) / 2;
      const off = { n: [0, 2], s: [0, -2], e: [-2, 0], w: [2, 0] }[front]; // back from the street: a front lawn
      const model = HOUSE_MODELS[(n * 5) % HOUSE_MODELS.length], al = front === "n" || front === "s"; // a Kenney house fitted to the 8 × 7 m lot
      out.push({ x0: cx + off[0] - 4, x1: cx + off[0] + 4, z0: cz + off[1] - 3.5, z1: cz + off[1] + 3.5, h: +fit(HOUSE_DIMS[model], al ? 8 : 7, al ? 7 : 8).h.toFixed(2), color: COLORS[n++ % COLORS.length], front, d: p.d, model });
    }
  }
  return out;
})();
/** The house's street side: its mid point at the kerb's sidewalk (mailbox spot), the facing. */
export function houseFront(h: House): { x: number; z: number; ry: number } {
  const cx = (h.x0 + h.x1) / 2, cz = (h.z0 + h.z1) / 2;
  return ({ n: { x: cx, z: h.z0 - 3.2, ry: Math.PI }, s: { x: cx, z: h.z1 + 3.2, ry: 0 }, e: { x: h.x1 + 3.2, z: cz, ry: Math.PI / 2 }, w: { x: h.x0 - 3.2, z: cz, ry: -Math.PI / 2 } })[h.front];
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
/** The gas station's yard, east of the canopy between the street and the pumps (Kenney industrial; the streets at z = ±20 keep their lanes): k the piece, its spot, turn, scale (kit units -> m) and lift; hw/hd: half sizes of its collider, h its height. */
/** Two dumpsters in the alley lane (the roads kit's; a collider each): spot, turn. */
export const DUMPSTERS: { x: number; z: number; ry: number }[] = [{ x: -2.1, z: -80, ry: 0 }, { x: 2.1, z: -88, ry: Math.PI }];
export const DUMPSTER_SCALE = 6, DUMPSTER_HALF = [0.85, 1.1] as const;
export const YARD: { k: PropModel; x: number; z: number; ry: number; s: number; up?: number; hw: number; hd: number; h: number }[] = [
  { k: "water-tower", x: -72.5, z: 9, ry: 0, s: 4.5, hw: 1.9, hd: 1.9, h: 9.6 },
  { k: "tank-large", x: -72.5, z: -3, ry: 0.3, s: 3, hw: 2.4, hd: 2.5, h: 2.9 },
  { k: "container-a", x: -97, z: 29, ry: 0, s: 5, hw: 1, hd: 2.1, h: 1.75 },
  { k: "container-b", x: -94.6, z: 29, ry: 0, s: 5, hw: 1, hd: 2.1, h: 1.75 },
  { k: "container-c", x: -95.8, z: 29, ry: 0, s: 5, up: 1.74, hw: 1, hd: 2.1, h: 0 }, // on top of the other two (no collider of its own)
  { k: "tank", x: -85, z: 29, ry: Math.PI / 2, s: 4, hw: 1.3, hd: 1.7, h: 1.7 },
  { k: "chimney-medium", x: -72.5, z: 3.5, ry: 0, s: 3, hw: 0.7, hd: 0.7, h: 5.8 },
];
/** Cones, a cone-flat and crates round the hideouts' mouths (decoration: small, on the verges). */
const CLUTTER: { k: PropModel; x: number; z: number; ry: number; s: number; up?: number }[] = [
  { k: "cone", x: -5.6, z: -66.5, ry: 0, s: 1.1 }, { k: "cone", x: 5.6, z: -66.5, ry: 0, s: 1.1 }, { k: "cone-flat", x: 5.9, z: -97.2, ry: 0.6, s: 1.1 }, { k: "box", x: -5.8, z: -97.6, ry: 0.3, s: 0.85 },
  { k: "cone", x: -85, z: 30.5, ry: 0, s: 1.1 }, { k: "cone", x: -78.5, z: 30.5, ry: 0, s: 1.1 }, { k: "box", x: -92.8, z: 49.5, ry: 0.4, s: 0.85 }, { k: "box", x: -92.8, z: 49.5, ry: 1.0, s: 0.7, up: 0.61 }, { k: "box", x: -91.2, z: 49.8, ry: 1.1, s: 0.7 },
  { k: "cone", x: -42.6, z: 86.5, ry: 0, s: 1.1 }, { k: "cone", x: -25.6, z: 86.5, ry: 0, s: 1.1 }, { k: "cone-flat", x: 68.5, z: -38, ry: 2, s: 1.1 }, { k: "box", x: 69, z: -44, ry: 0.7, s: 0.85 },
];
export type Put = (key: string, geo: THREE.BufferGeometry, x: number, y: number, z: number, ry?: number, rx?: number, rz?: number, sx?: number, sy?: number, sz?: number) => unknown;

/** Everything outside downtown, into put() (whose key gets "@<district>" from the caller's zone). zone(d) switches it. */
export function buildDistricts(put: Put, zone: (d: District | "far") => void, tree: (x: number, z: number, s: number) => void, rnd: () => number, signs: (d: District, text: string, bg: string, fg: string, x: number, y: number, z: number, ry: number, w: number, h: number) => void, houses: Kits["houses"] = null, props: Kits["props"] = null) {
  // the streets out and the arterial: asphalt strips, a dashed centre line
  for (const l of LINES) {
    const span: [number, number][] = [];
    if (l.at === -ART || l.at === ART) span.push([l.from - RH, l.to + RH]);
    else { span.push([l.from - RH, -EDGE]); if (l.to > EDGE) span.push([EDGE, l.to + RH]); }
    for (const [a, b] of span) {
      const m = (a + b) / 2, len = b - a, x = l.axis === "x" ? m : l.at, z = l.axis === "x" ? l.at : m;
      zone(districtOf(x, z));
      put("road", new THREE.PlaneGeometry(l.axis === "x" ? len : 2 * RH, l.axis === "x" ? 2 * RH : len), x, 0, z, 0, -Math.PI / 2);
      for (let s = a + 2; s < b - 2; s += 6) { const px = l.axis === "x" ? s : l.at, pz = l.axis === "x" ? l.at : s; put("flat", tint(new THREE.PlaneGeometry(l.axis === "x" ? 3 : 0.14, l.axis === "x" ? 0.14 : 3), 0xe0b23a), px, 0.012, pz, 0, -Math.PI / 2); }
    }
  }
  // plots: a sidewalk slab, a lawn inside it
  for (const p of PLOTS) {
    zone(p.d);
    put("walk", tint(BOX, 0xb9b4aa), (p.x0 + p.x1) / 2, SLAB / 2, (p.z0 + p.z1) / 2, 0, 0, 0, p.x1 - p.x0, SLAB, p.z1 - p.z0);
    put("ground", new THREE.PlaneGeometry(p.x1 - p.x0 - 6, p.z1 - p.z0 - 6), (p.x0 + p.x1) / 2, SLAB + 0.01, (p.z0 + p.z1) / 2, 0, -Math.PI / 2);
  }
  // beyond the arterial: a grass verge to the world's edge (the ground plane), a low wall of trees
  zone("far");
  for (let a = -WORLD; a <= WORLD; a += 9) for (const s of [-1, 1]) { tree(a + rnd() * 3, s * (ART + RH + 3), 1.1 + rnd() * 0.4); tree(s * (ART + RH + 3), a + rnd() * 3, 1.1 + rnd() * 0.4); }
  // houses: walls, a gable roof, a door, windows, a chimney; a driveway
  for (const h of HOUSES) {
    zone(h.d);
    const cx = (h.x0 + h.x1) / 2, cz = (h.z0 + h.z1) / 2, w = h.x1 - h.x0, d = h.z1 - h.z0, ry = { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 }[h.front];
    const along = h.front === "n" || h.front === "s", gw = along ? w : d, gd = along ? d : w, kit = houses?.[h.model];
    const fx = Math.sin(ry), fz = Math.cos(ry), fd = (along ? d : w) / 2;
    if (kit) { const sc = fit(HOUSE_DIMS[h.model], gw, gd); put("vc", kit, cx, SLAB, cz, ry, 0, 0, sc.sx, sc.sy, sc.sz); } else {
    const wall = h.h - 2.4; put("vc", tint(BOX, h.color), cx, SLAB + wall / 2, cz, 0, 0, 0, w, wall, d);
    const roof = new THREE.Shape([new THREE.Vector2(-gw / 2 - 0.4, 0), new THREE.Vector2(gw / 2 + 0.4, 0), new THREE.Vector2(0, 2.4)]);
    const rg = new THREE.ExtrudeGeometry(roof, { depth: gd + 0.6, bevelEnabled: false }).translate(0, 0, -(gd + 0.6) / 2);
    put("vc", tint(rg, 0x5a4a44), cx, SLAB + wall, cz, along ? 0 : Math.PI / 2);
    put("vc", tint(BOX, 0x6b3a2a), cx + fx * (fd + 0.02), SLAB + 1.1, cz + fz * (fd + 0.02), ry, 0, 0, 1.1, 2.1, 0.06); // the door
    for (const s of [-1, 1]) put("win", tint(new THREE.PlaneGeometry(1.4, 1.1), 0x3d4c5a), cx + fx * (fd + 0.03) + Math.cos(ry) * s * 2.3, SLAB + 2.0, cz + fz * (fd + 0.03) - Math.sin(ry) * s * 2.3, ry);
    put("vc", tint(BOX, 0x8a4a3a), cx - Math.cos(ry) * gw * 0.3, SLAB + wall + 2.0, cz + Math.sin(ry) * gw * 0.3, 0, 0, 0, 0.6, 1.6, 0.6); } // a chimney
    const dx = cx + fx * (fd + 1.6) + Math.cos(ry) * 2.6, dz = cz + fz * (fd + 1.6) - Math.sin(ry) * 2.6;
    if (props?.["driveway-long"]) { // Kenney's driveway, a stepping-stone walk to the door and a planter by it (flat or small: no colliders)
      put("vc", props["driveway-long"], dx, SLAB, dz, ry, 0, 0, 2.6 / 0.36, 4, 3.2 / 0.4);
      if (props["path-stones-long"]) put("vc", props["path-stones-long"], cx + fx * (fd + 1.6), SLAB, cz + fz * (fd + 1.6), ry, 0, 0, 8, 4, 8);
      if (props.planter) put("vc", props.planter, cx + fx * (fd + 0.5) - Math.cos(ry) * 2.8, SLAB, cz + fz * (fd + 0.5) + Math.sin(ry) * 2.8, ry, 0, 0, 3, 3, 3);
    } else put("vc", tint(BOX, 0x9a958c), dx, SLAB + 0.02, dz, ry, 0, 0, 2.6, 0.04, 3.2); // the driveway
    if (rnd() < 0.7) tree(cx + fx * (fd + 2.2) - Math.cos(ry) * 2.8, cz + fz * (fd + 2.2) + Math.sin(ry) * 2.8, 0.9 + rnd() * 0.3);
  }
  // the park: the lake, the jogging path round it, trees, the career fair's tent
  zone("south");
  const lake = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
  put("lake", lake, LAKE.x, SLAB + 0.03, LAKE.z, 0, 0, 0, LAKE.rx, 1, LAKE.rz);
  put("vc", tint(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), 0xa99a7a), LAKE.x, SLAB + 0.02, LAKE.z, 0, 0, 0, LAKE.rx + 1.2, 1, LAKE.rz + 1.2); // its sandy rim
  for (let k = 0; k < 56; k++) { const a = (k / 56) * Math.PI * 2, b = ((k + 1) / 56) * Math.PI * 2, x0 = JOG.x + Math.cos(a) * JOG.rx, z0 = JOG.z + Math.sin(a) * JOG.rz, x1 = JOG.x + Math.cos(b) * JOG.rx, z1 = JOG.z + Math.sin(b) * JOG.rz; put("vc", tint(BOX, 0xc2a886), (x0 + x1) / 2, SLAB + 0.03, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0), 0, 0, 2.2, 0.04, Math.hypot(x1 - x0, z1 - z0) + 0.2); }
  for (let k = 0; k < 40; k++) { const x = PARK_PLOT.x0 + 4 + rnd() * (PARK_PLOT.x1 - PARK_PLOT.x0 - 8), z = PARK_PLOT.z0 + 4 + rnd() * (PARK_PLOT.z1 - PARK_PLOT.z0 - 8); const e = ((x - JOG.x) / JOG.rx) ** 2 + ((z - JOG.z) / JOG.rz) ** 2; if (e > 0.75 && e < 1.3) continue; if (((x - LAKE.x) / (LAKE.rx + 2)) ** 2 + ((z - LAKE.z) / (LAKE.rz + 2)) ** 2 < 1) continue; if (Math.abs(x - TENT.x) < 7 && Math.abs(z - TENT.z) < 6) continue; if (x > -45 && x < -23 && z > 85) continue; /* the underpass */ if (x > 40 && z < 78) continue; /* the hoop (ch8-play) */ tree(x, z, 1 + rnd() * 0.4); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put("vc-metal", tint(new THREE.CylinderGeometry(0.06, 0.06, 2.8, 8), 0xdddddd), TENT.x + sx * TENT.w / 2, SLAB + 1.4, TENT.z + sz * TENT.d / 2);
  put("vc", tint(new THREE.ConeGeometry(TENT.w * 0.74, 1.6, 4, 1), 0xf7f7f7), TENT.x, SLAB + 3.6, TENT.z, Math.PI / 4, 0, 0, 1, 1, TENT.d / TENT.w);
  for (const x of [-2.6, 0, 2.6]) put("vc", tint(BOX, 0x2a4a7a), TENT.x + x, SLAB + 0.4, TENT.z + 1.2, 0, 0, 0, 2.2, 0.8, 0.8);
  signs("south", "Career Fair Today · Tech & Games", "#c0262d", "#ffffff", TENT.x, SLAB + 2.55, TENT.z + TENT.d / 2 + 0.02, 0, 6, 0.6);
  // the police station: a plain two-storey block, blue trim, a flagless mast, a sign; a lot out front
  zone("west");
  const P = POLICE, pcx = (P.x0 + P.x1) / 2, pcz = (P.z0 + P.z1) / 2;
  put("vc", tint(BOX, 0xd6d2c8), pcx, SLAB + P.h / 2, pcz, 0, 0, 0, P.x1 - P.x0, P.h, P.z1 - P.z0);
  put("vc", tint(BOX, 0x1f3f74), pcx, SLAB + 3.2, pcz, 0, 0, 0, P.x1 - P.x0 + 0.2, 0.5, P.z1 - P.z0 + 0.2); // the blue band
  put("k-glass", tint(new THREE.PlaneGeometry(10, 2.4), 0x2c3a44), P.x1 + 0.04, SLAB + 1.4, pcz, Math.PI / 2);
  for (let fl = 0; fl < 2; fl++) put("win", tint(new THREE.PlaneGeometry(P.z1 - P.z0 - 2, 1.2), 0x3d4c5a), P.x1 + 0.03, SLAB + 4.8 + fl * 0.01, pcz, Math.PI / 2);
  put("vc", tint(BOX, 0x6c6f74), P.x1 + 3.2, SLAB + 0.01, pcz, 0, 0, 0, 5, 0.02, 14); // the lot
  signs("west", "POLICE · Precinct 8", "#1f3f74", "#ffffff", P.x1 + 0.06, SLAB + 2.75, pcz, Math.PI / 2, 8, 0.8);
  // the gas station: a canopy on four posts, pumps, the shop
  const C = GAS.canopy, ccx = (C.x0 + C.x1) / 2, ccz = (C.z0 + C.z1) / 2, S = GAS.shop;
  put("vc", tint(BOX, 0xf2f2f2), ccx, SLAB + 4.6, ccz, 0, 0, 0, C.x1 - C.x0, 0.6, C.z1 - C.z0);
  put("vc", tint(BOX, 0xc0262d), ccx, SLAB + 4.2, ccz, 0, 0, 0, C.x1 - C.x0 + 0.1, 0.2, C.z1 - C.z0 + 0.1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put("vc-metal", tint(new THREE.CylinderGeometry(0.18, 0.18, 4.4, 10), 0xd8d8d8), ccx + sx * 6, SLAB + 2.2, ccz + sz * 6);
  for (const z of [-3, 3]) put("vc", tint(BOX, 0x2a2f36), ccx, SLAB + 0.75, ccz + z, 0, 0, 0, 0.7, 1.5, 0.5); // pumps
  put("vc", tint(BOX, 0xe6dccb), (S.x0 + S.x1) / 2, SLAB + S.h / 2, (S.z0 + S.z1) / 2, 0, 0, 0, S.x1 - S.x0, S.h, S.z1 - S.z0);
  put("k-glass", tint(new THREE.PlaneGeometry(S.z1 - S.z0 - 2, 2.2), 0x2c3a44), S.x1 + 0.04, SLAB + 1.3, (S.z0 + S.z1) / 2, Math.PI / 2);
  signs("west", "FUEL · Snacks · Coffee", "#c0262d", "#ffffff", ccx, SLAB + 4.6, C.z1 + 0.32, 0, 9, 0.55);
  // the yard behind the gas station: a water tower, tanks, a stack of containers, a chimney (Kenney's industrial kit; see YARD for the colliders)
  if (props) for (const y of YARD) if (props[y.k]) put("vc", props[y.k]!, y.x, SLAB + (y.up ?? 0), y.z, y.ry, 0, 0, y.s, y.s, y.s);
  // the hideouts
  const H = HIDE_SITES, box = (c: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => put("vc", tint(BOX, c), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, 0, 0, x1 - x0, y1 - y0, z1 - z0);
  zone("north"); // the alley: two brick walls, fire escapes, a dumpster
  for (const sx of [-1, 1]) { box(0x8a4a3a, sx * 3.5 - 0.5, sx * 3.5 + 0.5, SLAB, 9, H.alley.z0, H.alley.z1); for (let z = H.alley.z0 + 4; z < H.alley.z1 - 2; z += 8) box(0x2b2f35, sx * 2.6 - 0.4, sx * 2.6 + 0.4, 4, 4.12, z - 1.2, z + 1.2); }
  box(0x2f5d3a, 1.4, 2.8, SLAB, SLAB + 1.3, -78, -76);
  zone("east"); // the parking deck
  const G = H.garage; box(0x9a958c, G.x0, G.x1, 3.3, 3.6, G.z0, G.z1);
  for (let x = G.x0 + 1; x <= G.x1 - 1; x += 7.6) for (const z of [G.z0 + 1, G.z1 - 1]) box(0x8a857c, x - 0.3, x + 0.3, SLAB, 3.3, z - 0.3, z + 0.3);
  box(0x8a857c, G.x0, G.x1, SLAB, 1.1, G.z0, G.z0 + 0.3); signs("east", "PARKING · Lower deck", "#1f3f74", "#ffffff", (G.x0 + G.x1) / 2, 3.45, G.z1 + 0.02, 0, 7, 0.5);
  const R = H.garages; // four lock-ups, open to the west
  box(0xd8cfc0, R.x1 - 0.4, R.x1, SLAB, 3.2, R.z0, R.z1); box(0x6b5a48, R.x0 + 6, R.x1, 3.2, 3.5, R.z0, R.z1);
  for (let k = 0; k <= 4; k++) { const z = R.z0 + (k * (R.z1 - R.z0)) / 4; box(0xd8cfc0, R.x0 + 6, R.x1, SLAB, 3.2, z - 0.15, z + 0.15); }
  zone("west"); // the car wash: a blue and white tunnel
  const W = H.carwash; for (const x of [W.x0, W.x1]) box(0xe8f0f6, x - 0.3, x + 0.3, SLAB, 3.8, W.z0, W.z1);
  box(0x2a6ab0, W.x0 - 0.4, W.x1 + 0.4, 3.8, 4.3, W.z0, W.z1); signs("west", "CAR WASH", "#2a6ab0", "#ffffff", (W.x0 + W.x1) / 2, 4.05, W.z1 + 0.42, 0, 6, 0.5); signs("west", "CAR WASH", "#2a6ab0", "#ffffff", (W.x0 + W.x1) / 2, 4.05, W.z0 - 0.42, Math.PI, 6, 0.5); // a second board for the road side
  // the wash bay itself (code-made: no kit piece is a wash tunnel; all merged into the existing "vc"/"vc-metal" meshes, so no extra draw calls): a wet dark floor with two guide rails, three arch frames, side and top brush rollers (static)
  { const cx = (W.x0 + W.x1) / 2, iw = W.x1 - W.x0 - 0.6, len = W.z1 - W.z0, brush = (c: number, r: number, h: number) => tint(new THREE.CylinderGeometry(r, r, h, 10), c);
    box(0x3a3f46, W.x0 + 0.3, W.x1 - 0.3, SLAB, SLAB + 0.03, W.z0, W.z1);
    for (const sx of [-1, 1]) box(0xe0b23a, cx + sx * 2.1 - 0.07, cx + sx * 2.1 + 0.07, SLAB + 0.03, SLAB + 0.1, W.z0 + 1, W.z1 - 1);
    for (const z of [W.z0 + len * 0.3, W.z0 + len * 0.5, W.z0 + len * 0.7]) {
      box(0xe8f0f6, W.x0 + 0.3, W.x1 - 0.3, 3.2, 3.5, z - 0.2, z + 0.2); // arch beam
      put("vc-metal", brush(0x2a6ab0, 0.3, 2.4), W.x0 + 1.5, SLAB + 1.2, z); put("vc-metal", brush(0x2a6ab0, 0.3, 2.4), W.x1 - 1.5, SLAB + 1.2, z); // side brushes
      put("vc-metal", brush(0xe8f0f6, 0.22, iw - 4), cx, 2.9, z, 0, 0, Math.PI / 2); // top brush
    }
    for (const [x, z, ry] of [[W.x0 - 1.2, W.z0 + 4, 0.3], [W.x1 + 1.2, W.z1 - 4, 1.2]]) if (props?.trashcan) put("vc", props.trashcan, x, SLAB, z, ry, 0, 0, 2, 2, 2); } // bins by the walls (Kenney props)
  // Kenney's commercial awnings (wide, 4 m a piece) shade the open bays: a run over each tunnel mouth, the lock-ups' open front
  const awn = (x: number, z: number, ry: number, len: number, top: number) => { if (!props?.["awning-wide"]) return; const n = Math.round(len / 4), w = len / n; for (let i = 0; i < n; i++) { const o = (i + 0.5) * w - len / 2; put("vc", props["awning-wide"], x + Math.cos(ry) * o, top - 1.6, z - Math.sin(ry) * o, ry, 0, 0, w / 0.8, 4, 8); } };
  const wcx = (W.x0 + W.x1) / 2, wl = W.x1 - W.x0; awn(wcx, W.z1 + 0.1, 0, wl, 3.8); awn(wcx, W.z0 - 0.1, Math.PI, wl, 3.8);
  awn(R.x0 + 6, (R.z0 + R.z1) / 2, -Math.PI / 2, R.z1 - R.z0, 3.2);
  zone("south"); // the underpass: two walls and a deck under the path
  const U = H.underpass; for (const z of [U.z0, U.z1]) box(0x9a958c, U.x0, U.x1, SLAB, 3.2, z - 0.35, z + 0.35);
  box(0x8a857c, U.x0 - 0.5, U.x1 + 0.5, 3.2, 3.7, U.z0 - 0.5, U.z1 + 0.5);
  if (props?.dumpster) for (const d of DUMPSTERS) put("vc", props.dumpster, d.x, SLAB, d.z, d.ry, 0, 0, DUMPSTER_SCALE, DUMPSTER_SCALE, DUMPSTER_SCALE);
  if (props) for (const c of CLUTTER) if (props[c.k]) put("vc", props[c.k]!, c.x, SLAB + (c.up ?? 0), c.z, c.ry, 0, 0, c.s, c.s, c.s); // cones and crates round the hideouts
}

/** Wall boxes outside downtown: houses, the station, the gas shop and canopy posts. */
export const DISTRICT_COLLIDERS: THREE.Box3[] = (() => {
  const B = (x0: number, z0: number, x1: number, z1: number, h: number) => new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, h, z1));
  const C = GAS.canopy, ccx = (C.x0 + C.x1) / 2, ccz = (C.z0 + C.z1) / 2;
  return [
    ...HOUSES.map((h) => B(h.x0, h.z0, h.x1, h.z1, h.h)),
    B(POLICE.x0, POLICE.z0, POLICE.x1, POLICE.z1, POLICE.h), B(GAS.shop.x0, GAS.shop.z0, GAS.shop.x1, GAS.shop.z1, GAS.shop.h),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => B(ccx + sx * 6 - 0.25, ccz + sz * 6 - 0.25, ccx + sx * 6 + 0.25, ccz + sz * 6 + 0.25, 4.6))),
    ...[-3, 3].map((z) => B(ccx - 0.4, ccz + z - 0.3, ccx + 0.4, ccz + z + 0.3, 1.6)),
    // the hideouts' walls and pillars (their roofs are overhead)
    ...[-1, 1].map((sx) => B(sx * 3.5 - 0.5, HIDE_SITES.alley.z0, sx * 3.5 + 0.5, HIDE_SITES.alley.z1, 9)),
    ...(() => { const G = HIDE_SITES.garage, out: THREE.Box3[] = [B(G.x0, G.z0, G.x1, G.z0 + 0.3, 1.1)]; for (let x = G.x0 + 1; x <= G.x1 - 1; x += 7.6) for (const z of [G.z0 + 1, G.z1 - 1]) out.push(B(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 3.3)); return out; })(),
    ...(() => { const R = HIDE_SITES.garages, out: THREE.Box3[] = [B(R.x1 - 0.4, R.z0, R.x1, R.z1, 3.2)]; for (let k = 0; k <= 4; k++) { const z = R.z0 + (k * (R.z1 - R.z0)) / 4; out.push(B(R.x0 + 6, z - 0.15, R.x1, z + 0.15, 3.2)); } return out; })(),
    ...[HIDE_SITES.carwash.x0, HIDE_SITES.carwash.x1].map((x) => B(x - 0.3, HIDE_SITES.carwash.z0, x + 0.3, HIDE_SITES.carwash.z1, 3.8)),
    ...DUMPSTERS.map((d) => B(d.x - DUMPSTER_HALF[0], d.z - DUMPSTER_HALF[1], d.x + DUMPSTER_HALF[0], d.z + DUMPSTER_HALF[1], 1.3)),
    ...YARD.filter((y) => y.h > 0).map((y) => B(y.x - y.hw, y.z - y.hd, y.x + y.hw, y.z + y.hd, y.h)),
    ...[HIDE_SITES.underpass.z0, HIDE_SITES.underpass.z1].map((z) => B(HIDE_SITES.underpass.x0, z - 0.35, HIDE_SITES.underpass.x1, z + 0.35, 3.2)),
  ];
})();

/** Keeps a body (or a car centre, with r) out of the lake. Mutates p; true if it moved. */
export function outOfLake(p: { x: number; z: number }, r = 0.5): boolean {
  const ax = LAKE.rx + r, az = LAKE.rz + r, dx = (p.x - LAKE.x) / ax, dz = (p.z - LAKE.z) / az, e = Math.hypot(dx, dz);
  if (e >= 1) return false;
  const k = e > 1e-6 ? 1 / e : 0; p.x = LAKE.x + dx * k * ax + (k ? 0 : ax); p.z = LAKE.z + dz * k * az;
  return true;
}
