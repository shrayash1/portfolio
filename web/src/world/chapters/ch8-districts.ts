import { arc, bank, beside, byWater, crossing, edgeR, keepIn, onRing, RING, type P2 } from "./ch8-edge";
import * as THREE from "three";
import { lotus } from "./ch8-lotus";
import { qualityNow } from "../engine/renderer";
import { tint } from "../engine/build";
import type { Line } from "../engine/police";
import { type Kits, type PropModel } from "./ch8-kits";
import { house, joiner, STONE, WHITE } from "./ch8-fronts";
import { BRICK, SHINGLE } from "../engine/surface";

// Ch.8's world beyond downtown (about 3× the area): the downtown grid's streets run on out to an arterial loop, and
// between them lie a residential grid of houses and lawns (north and east), a park with a lake and a jogging path
// (south), the gas station and the police station (west). Each district is merged on its own (frustum-culled apart)
// and hidden when far from the player.

export const ROADS = [-60, -20, 20, 60]; // downtown's street centre lines, both ways
export const RH = 6, LANE = 2.5, PARK = 5.1, SIDE = 9, SLAB = 0.15, EDGE = 66;
export const ART = 104; // the outer blocks end RH short of it; the ring road (ch8-edge.ts) wanders outside
export const WORLD = 160; // half the map: the farthest the ragged edge (ch8-edge.ts) reaches
export const BOUNDS = { minX: -WORLD, maxX: WORLD, minZ: -WORLD, maxZ: WORLD, keep: (p: { x: number; z: number }) => keepIn(p, 1) };
export const CAR_BOUNDS = { ...BOUNDS, keep: (p: { x: number; z: number }) => keepIn(p, 3) };
export const NAV_BOUNDS = { minX: -113, maxX: 113, minZ: -113, maxZ: 113 }; // where people on foot find their way (beyond: straight at it)
const NO_SOUTH = new Set([-20, 20]); // the park: these streets stop at downtown's edge

/** Every street as a line (for the road graph, the road surface and the minimap). */
export const LINES: Line[] = [
  ...ROADS.map((R): Line => ({ axis: "z", at: R, from: crossing("z", R, -1).z, to: NO_SOUTH.has(R) ? 60 : crossing("z", R, 1).z })),
  ...ROADS.map((R): Line => ({ axis: "x", at: R, from: crossing("x", R, -1).x, to: crossing("x", R, 1).x })),
];
/** The ring for the police's road graph: where the streets meet it, and its bends about every 20 m between. */
export const RING_NODES: P2[] = (() => {
  const meets = [...ROADS.map((R) => crossing("z", R, -1)), ...ROADS.map((R) => crossing("x", R, 1)), ...[60, -60].map((R) => crossing("z", R, 1)), ...[...ROADS].reverse().map((R) => crossing("x", R, -1))]; // clockwise
  return meets.flatMap((a, k) => arc(a, meets[(k + 1) % meets.length], 10).slice(0, -1));
})();

/** On a road (asphalt, feet at 0): downtown's streets, the streets out, the ring. */
export function isRoad(x: number, z: number): boolean {
  if (Math.abs(x) <= EDGE && Math.abs(z) <= EDGE) { // downtown: everything that isn't a block
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (x >= ROADS[i] + RH && x <= ROADS[i + 1] - RH && z >= ROADS[j] + RH && z <= ROADS[j + 1] - RH) return false;
    return true;
  }
  return LINES.some((l) => { const a = l.axis === "x" ? x : z, c = l.axis === "x" ? z : x; return Math.abs(c - l.at) <= RH && a >= l.from && a <= l.to; }) || onRing(x, z);
}
export const groundY = (x: number, z: number) => (isRoad(x, z) || beyond(x, z) ? 0 : onJetty(x, z) ? JETTY.y : SLAB);
/** Past the blocks: grass (and the ring through it), level with the road. */
export const beyond = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z)) > ART - RH;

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
export const LAKE = { x: 14, z: 83, rx: 17, rz: 6.5 }; // its rim, level with the lawn
/** Its water: down in the basin, a bank's width in from the rim. */
export const WATER = { x: LAKE.x, z: LAKE.z, rx: LAKE.rx - 0.85, rz: LAKE.rz - 0.85, y: SLAB - 0.42 };
/** The jetty: out over the lake from its south shore, looking up the street into downtown. x its middle, hw half its width, z0 the end over the water, y its deck. */
export const JETTY = { x: 20, hw: 0.95, z0: 84.3, z1: 90.4, y: 0.52 };
const onJetty = (x: number, z: number) => Math.abs(x - JETTY.x) < JETTY.hw + 0.15 && z > JETTY.z0 - 0.3 && z < JETTY.z1;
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
export type House = Rect & { h: number; front: "n" | "s" | "e" | "w"; d: District }; // h: to the roof's ridge
export const HOUSES: House[] = (() => {
  const out: House[] = [];
  for (const p of PLOTS) {
    if (special(p)) continue;
    const mx = (p.x0 + p.x1) / 2, mz = (p.z0 + p.z1) / 2;
    for (const qx of [0, 1]) for (const qz of [0, 1]) {
      const wide = p.x1 - p.x0 > p.z1 - p.z0, front = (wide ? (qz ? "s" : "n") : qx ? "e" : "w") as House["front"];
      const cx = qx ? (mx + p.x1) / 2 : (p.x0 + mx) / 2, cz = qz ? (mz + p.z1) / 2 : (p.z0 + mz) / 2;
      const off = { n: [0, 2], s: [0, -2], e: [-2, 0], w: [2, 0] }[front]; // back from the street: a front lawn
      out.push({ x0: cx + off[0] - 4, x1: cx + off[0] + 4, z0: cz + off[1] - 3.5, z1: cz + off[1] + 3.5, h: 7.4, front, d: p.d }); // (a house on an 8 × 7 m lot: ch8-fronts.ts)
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
/** The kit's pale lilac and cream pieces in real paint: their cool parts in one colour, the warm ones in another, their own light and dark kept. */
const YARD_PAINT: Partial<Record<PropModel, [number, number]>> = { "container-a": [0x7d3526, 0x7d3526], "container-b": [0x2b4a63, 0x2b4a63], "container-c": [0x3f5a45, 0x3f5a45], "tank-large": [0x8a8f90, 0x7d3526], "chimney-medium": [0x6b6660, 0x7a3a2a] };
function repaint(geo: THREE.BufferGeometry, cool: number, warm: number): THREE.BufferGeometry {
  const g = geo.clone(), col = g.getAttribute("color"); if (!col) return g; const a = new THREE.Color(cool), b = new THREE.Color(warm); g.setAttribute("color", col.clone());
  for (let i = 0, c = g.getAttribute("color"); i < c.count; i++) { const l = Math.min(1.25, 0.45 + 0.8 * (col.getX(i) * 0.3 + col.getY(i) * 0.59 + col.getZ(i) * 0.11)), k = col.getX(i) > col.getZ(i) * 1.12 ? b : a; c.setXYZ(i, k.r * l, k.g * l, k.b * l); }
  return g;
}
/** A marquee's canvas roof (w × d, its peak at h): it sags from the peak to the eaves; striped, with a scalloped edge hanging down. Seen from below too. */
function marquee(w: number, d: number, h: number): THREE.BufferGeometry {
  const N = 12, pos: number[] = [], col: number[] = [], a = new THREE.Color(0xc4bca9), b = new THREE.Color(0x7d2a20), at = (u: number, v: number) => [u * w / 2, h * Math.pow(1 - Math.max(Math.abs(u), Math.abs(v)), 1.5), v * d / 2];
  const quad = (c: THREE.Color, p: number[][]) => { for (const [q, m] of [[[0, 1, 2, 0, 2, 3], 1], [[2, 1, 0, 3, 2, 0], 0.5]] as const) for (const i of q) { pos.push(p[i][0], p[i][1] - (m < 1 ? 0.012 : 0), p[i][2]); col.push(c.r * m, c.g * m, c.b * m); } };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const f = (k: number) => (k / N) * 2 - 1, u = f(i + 0.5), v = f(j + 0.5); quad((Math.abs(u) > Math.abs(v) ? j : i) % 2 ? b : a, [at(f(i), f(j)), at(f(i), f(j + 1)), at(f(i + 1), f(j + 1)), at(f(i + 1), f(j))]); }
  for (const s of [-1, 1]) for (let i = 0; i < N; i++) { const f = (k: number) => (k / N) * 2 - 1, m = f(i + 0.5), c = i % 2 ? b : a, drop = (k: number) => (k === m ? -0.42 : -0.3); for (const [p, q] of [[f(i), m], [m, f(i + 1)]]) { const e = s > 0 ? [p, q] : [q, p]; quad(c, [[e[0] * w / 2, 0, s * d / 2], [e[0] * w / 2, drop(e[0]), s * d / 2], [e[1] * w / 2, drop(e[1]), s * d / 2], [e[1] * w / 2, 0, s * d / 2]]); const g = [e[1], e[0]]; quad(c, [[s * w / 2, 0, g[0] * d / 2], [s * w / 2, drop(g[0]), g[0] * d / 2], [s * w / 2, drop(g[1]), g[1] * d / 2], [s * w / 2, 0, g[1] * d / 2]]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.computeVertexNormals(); return g;
}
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
export function buildDistricts(put: Put, zone: (d: District | "far") => void, tree: (x: number, z: number, s: number) => void, rnd: () => number, signs: (d: District, text: string, bg: string, fg: string, x: number, y: number, z: number, ry: number, w: number, h: number) => void, props: Kits["props"] = null) {
  // the streets out and the arterial: asphalt strips, a dashed centre line
  for (const l of LINES) {
    const span: [number, number][] = [];
    span.push([l.from, -EDGE]); if (l.to > EDGE) span.push([EDGE, l.to]); // (to the ring's middle)
    for (const [a, b] of span) {
      const m = (a + b) / 2, len = b - a, x = l.axis === "x" ? m : l.at, z = l.axis === "x" ? l.at : m;
      zone(districtOf(x, z));
      put("road", new THREE.PlaneGeometry(l.axis === "x" ? len : 2 * RH, l.axis === "x" ? 2 * RH : len), x, 0, z, 0, -Math.PI / 2);
      for (let s = a + 2; s < b - 2; s += 6) { if (s < l.from + RH + 2 || s > l.to - RH - 3) continue; const px = l.axis === "x" ? s : l.at, pz = l.axis === "x" ? l.at : s; put("flat", tint(new THREE.PlaneGeometry(l.axis === "x" ? 3 : 0.14, l.axis === "x" ? 0.14 : 3), 0xe0b23a), px, 0.012, pz, 0, -Math.PI / 2); }
    }
  }
  // the ring: a ribbon along its curve, in pieces by district; its dashes
  const ribbon = (i0: number, i1: number, a: number, b: number) => { const pos: number[] = [], idx: number[] = []; for (let i = i0; i <= i1; i++) { const p = beside(i, a), q = beside(i, b), k = (i - i0) * 2; pos.push(p[0], 0, p[1], q[0], 0, q[1]); if (i < i1) idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(idx); return g; };
  for (let i = 0; i < RING.length; i += 10) {
    zone(districtOf(...RING[i + 5])); put("road", ribbon(i, i + 10, -RH, RH), 0, 0, 0);
    for (const k of [0, 3, 6]) put("flat", tint(ribbon(i + k, i + k + 2, -0.07, 0.07), 0xe0b23a), 0, 0.012, 0);
    for (const e of [-1, 1]) put("flat", tint(ribbon(i, i + 10, e * (RH - 0.45) - 0.06, e * (RH - 0.45) + 0.06), 0xd8d4c8), 0, 0.012, 0); // white lines along its edges, where it has no kerb
  }
  // plots: a sidewalk slab, a lawn inside it
  for (const p of PLOTS) {
    zone(p.d);
    if (p === PARK_PLOT) { // the park has a hole in it, for the pond
      const holed = (m: number) => { const s = new THREE.Shape([[p.x0 + m, -p.z1 + m], [p.x1 - m, -p.z1 + m], [p.x1 - m, -p.z0 - m], [p.x0 + m, -p.z0 - m]].map(([x, y]) => new THREE.Vector2(x, y))); s.holes.push(new THREE.Path().absellipse(LAKE.x, -LAKE.z, LAKE.rx, LAKE.rz, 0, Math.PI * 2, true, 0)); return s; };
      put("walk", tint(new THREE.ShapeGeometry(holed(0), 72).rotateX(-Math.PI / 2), 0xb9b4aa), 0, SLAB, 0); put("ground", new THREE.ShapeGeometry(holed(3), 72).rotateX(-Math.PI / 2), 0, SLAB + 0.01, 0);
      for (const [x, z, w, d] of [[(p.x0 + p.x1) / 2, p.z0 + 1, p.x1 - p.x0, 2], [(p.x0 + p.x1) / 2, p.z1 - 1, p.x1 - p.x0, 2], [p.x0 + 1, (p.z0 + p.z1) / 2, 2, p.z1 - p.z0 - 4], [p.x1 - 1, (p.z0 + p.z1) / 2, 2, p.z1 - p.z0 - 4]]) put("walk", tint(BOX, 0xb9b4aa), x, SLAB / 2 - 0.004, z, 0, 0, 0, w, SLAB, d); // its kerb
      continue;
    }
    put("walk", tint(BOX, 0xb9b4aa), (p.x0 + p.x1) / 2, SLAB / 2, (p.z0 + p.z1) / 2, 0, 0, 0, p.x1 - p.x0, SLAB, p.z1 - p.z0);
    put("ground", new THREE.PlaneGeometry(p.x1 - p.x0 - 6, p.z1 - p.z0 - 6), (p.x0 + p.x1) / 2, SLAB + 0.01, (p.z0 + p.z1) / 2, 0, -Math.PI / 2);
  }
  // beyond the ring: a grass verge (the ground plane) to the edge, where the woods begin (104 trees, two draws each: the rest of the town comes out the same)
  zone("far");
  const woods = Array.from({ length: 720 }, (_, k) => (k / 720) * Math.PI * 2).filter((t) => !byWater(t)); // (none on the shore)
  for (let k = 0; k < 104; k++) { const t = woods[Math.floor(((k + rnd() * 0.5) / 104) * woods.length)], r = edgeR(t) + 1 + (k % 3) * 2.5; tree(Math.cos(t) * r, Math.sin(t) * r, 1.1 + rnd() * 0.4); }
  // houses (code-made, ch8-fronts.ts: the kit's are white boxes with mint roofs), each its own colours; a driveway
  for (const [k, h] of HOUSES.entries()) {
    zone(h.d);
    const cx = (h.x0 + h.x1) / 2, cz = (h.z0 + h.z1) / 2, w = h.x1 - h.x0, d = h.z1 - h.z0, ry = { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 }[h.front];
    const along = h.front === "n" || h.front === "s", gw = along ? w : d, gd = along ? d : w;
    const fx = Math.sin(ry), fz = Math.cos(ry), fd = (along ? d : w) / 2;
    house(put, cx, cz, ry, gw, gd, SLAB, k);
    const off = gw / 2 - 1.35, dx = cx + fx * (fd + 1.4) + Math.cos(ry) * off, dz = cz + fz * (fd + 1.4) - Math.sin(ry) * off; // (up to the garage)
    { const u = -1.35, px = cx + fx * (fd + 2.3) + Math.cos(ry) * u, pz = cz + fz * (fd + 2.3) - Math.sin(ry) * u; put("vc", tint(BOX, 0x99938a), px, SLAB + 0.015, pz, ry, 0, 0, 1.15, 0.03, 1.8); for (const e of [-1, 1]) put("vc", tint(BOX, BRICK[0]), px + Math.cos(ry) * e * 0.65, SLAB + 0.02, pz - Math.sin(ry) * e * 0.65, ry, 0, 0, 0.16, 0.04, 1.8); } // a brick-edged walk to the door
    put("vc", tint(BOX, 0x8f8a80), dx, SLAB + 0.02, dz, ry, 0, 0, 2.5, 0.04, 3.4); for (const e of [-0.42, 0.42]) put("vc", tint(BOX, 0x6f6b63), dx + Math.cos(ry) * e * 1.9, SLAB + 0.041, dz - Math.sin(ry) * e * 1.9, ry, 0, 0, 0.32, 0.004, 3.4); // the drive, worn by the wheels
    if (rnd() < 0.7) tree(cx + fx * (fd + 2.2) - Math.cos(ry) * 2.8, cz + fz * (fd + 2.2) + Math.sin(ry) * 2.8, 0.9 + rnd() * 0.3);
  }
  // the park: the lake, the jogging path round it, trees, the career fair's tent
  zone("south");
  { const disc = new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), uv = disc.getAttribute("uv"); for (let k = 0; k < uv.count; k++) uv.setX(k, 999); put("lake", disc, WATER.x, WATER.y, WATER.z, 0, 0, 0, WATER.rx + 0.3, 1, WATER.rz + 0.3); } // (under the bank at its edge; 999: the pond, not the bay)
  lotus(put, { ...WATER, y: WATER.y + 0.015 }, JETTY.x, qualityNow === "lite");
  put("ground", bank(LAKE.rx, LAKE.rz, [[0.12, SLAB + 0.011, 0], [0, SLAB, 0], [-0.2, SLAB - 0.06, 0], [-0.45, SLAB - 0.19, 0], [-0.66, SLAB - 0.35, 0]]).deleteAttribute("color"), LAKE.x, 0, LAKE.z); // the lawn goes down the bank,
  put("vc", bank(LAKE.rx, LAKE.rz, [[-0.5, SLAB - 0.25, 0x5a4c34], [-0.7, SLAB - 0.32, 0x54462f], [-0.92, SLAB - 0.46, 0x352d1f], [-1.6, SLAB - 0.8, 0x23221a]]), LAKE.x, 0, LAKE.z); // earth at the bottom, wet and dark at the water
  { // the jetty (code-made: no kit has one): weathered planks on two beams, round posts, a step up from the grass
    const J = JETTY, n = Math.round((J.z1 - J.z0) / 0.2), shade = [0x8b7a64, 0x7d6d59, 0x96846c, 0x857560, 0x736452];
    for (let k = 0; k < n; k++) put("vc", tint(BOX, shade[(k * 7) % 5]), J.x + (((k * 13) % 7) - 3) * 0.008, J.y - 0.025, J.z0 + 0.1 + k * 0.2, (((k * 5) % 3) - 1) * 0.006, 0, 0, J.hw * 2 + ((k * 11) % 5) * 0.012, 0.05, 0.182);
    for (const s of [-1, 1]) { put("vc", tint(BOX, 0x5f5142), J.x + s * (J.hw - 0.18), J.y - 0.12, (J.z0 + J.z1) / 2, 0, 0, 0, 0.12, 0.15, J.z1 - J.z0); for (const [k, z] of [J.z0 + 0.12, J.z0 + 2.2, J.z0 + 4.3].entries()) { const h = k ? J.y + 0.5 : J.y + 1.35; put("vc", tint(new THREE.CylinderGeometry(0.075, 0.085, h, 10), 0x64543f), J.x + s * (J.hw + 0.05), h / 2 - 0.35, z); put("vc", tint(new THREE.CylinderGeometry(0.085, 0.095, 0.8, 10), 0x3f3729), J.x + s * (J.hw + 0.05), -0.62, z); put("vc", tint(new THREE.CylinderGeometry(0.082, 0.082, 0.05, 10), 0xd8d0c0), J.x + s * (J.hw + 0.05), h - 0.34, z); } }
    put("vc", tint(BOX, 0x7d6d59), J.x, 0.3, J.z1 + 0.16, 0, 0, 0, J.hw * 2, 0.09, 0.3);
  }
  for (let k = 0; k < 56; k++) { const a = (k / 56) * Math.PI * 2, b = ((k + 1) / 56) * Math.PI * 2, x0 = JOG.x + Math.cos(a) * JOG.rx, z0 = JOG.z + Math.sin(a) * JOG.rz, x1 = JOG.x + Math.cos(b) * JOG.rx, z1 = JOG.z + Math.sin(b) * JOG.rz; put("vc", tint(BOX, 0xc2a886), (x0 + x1) / 2, SLAB + 0.03, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0), 0, 0, 2.2, 0.04, Math.hypot(x1 - x0, z1 - z0) + 0.2); }
  for (let k = 0; k < 40; k++) { const x = PARK_PLOT.x0 + 4 + rnd() * (PARK_PLOT.x1 - PARK_PLOT.x0 - 8), z = PARK_PLOT.z0 + 4 + rnd() * (PARK_PLOT.z1 - PARK_PLOT.z0 - 8); const e = ((x - JOG.x) / JOG.rx) ** 2 + ((z - JOG.z) / JOG.rz) ** 2; if (e > 0.75 && e < 1.3) continue; if (((x - LAKE.x) / (LAKE.rx + 2)) ** 2 + ((z - LAKE.z) / (LAKE.rz + 2)) ** 2 < 1) continue; if (Math.abs(x - TENT.x) < 7 && Math.abs(z - TENT.z) < 6) continue; if (x > -45 && x < -23 && z > 85) continue; /* the underpass */ if (x > 40 && z < 78) continue; /* the hoop (ch8-play) */ tree(x, z, 1 + rnd() * 0.4); }
  for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) { const x = TENT.x + (sx * TENT.w) / 2, z = TENT.z + (sz * TENT.d) / 2; put("vc-metal", tint(new THREE.CylinderGeometry(0.045, 0.045, 2.75, 8), 0x8d9298), x, SLAB + 1.37, z); if (sx) put("vc-metal", tint(new THREE.CylinderGeometry(0.012, 0.012, 3.2, 4), 0x6d7277), x + sx * 0.75, SLAB + 1.35, z, 0, 0, sx * 0.5); } // poles and guy ropes
  put("vc", marquee(TENT.w + 0.3, TENT.d + 0.3, 1.9), TENT.x, SLAB + 2.72, TENT.z);
  for (const [i, x] of [-2.6, 0, 2.6].entries()) { const cloth = [0x23405f, 0x7d2a20, 0x2f4a3a][i], z = TENT.z + 1.2; put("vc", tint(BOX, cloth), TENT.x + x, SLAB + 0.39, z, 0, 0, 0, 2.1, 0.76, 0.74); put("vc", tint(BOX, cloth), TENT.x + x, SLAB + 0.78, z, 0, 0, 0, 2.2, 0.03, 0.84); put("vc", tint(BOX, 0xc4bca9), TENT.x + x, SLAB + 0.8, z, 0, 0, 0, 0.6, 0.012, 0.845); // draped tables with a runner
    put("vc", tint(BOX, 0x9aa0a6), TENT.x + x - 0.6, SLAB + 0.8, z, 0.2, 0, 0, 0.34, 0.016, 0.24); put("vc", tint(BOX, 0x17191c), TENT.x + x - 0.6, SLAB + 0.91, z + 0.13, 0.2, 0.25, 0, 0.34, 0.22, 0.012); for (let j = 0; j < 4; j++) put("vc", tint(BOX, [0xc4bca9, 0xb8862c, 0x7d2a20, 0x3a5a6e][j]), TENT.x + x + 0.35 + (j % 2) * 0.3, SLAB + 0.81 + j * 0.006, z - 0.12 + (j > 1 ? 0.24 : 0), j * 0.3, 0, 0, 0.21, 0.02, 0.28); // a laptop, leaflets
    put("vc", tint(BOX, cloth), TENT.x + x + 0.9, SLAB + 1.05, z - 1.5, 0, 0, 0, 0.75, 1.9, 0.03); put("vc", tint(BOX, 0xc4bca9), TENT.x + x + 0.9, SLAB + 1.55, z - 1.48, 0, 0, 0, 0.55, 0.3, 0.02); } // a banner behind each
  signs("south", "Career Fair Today · Tech & Games", "#c0262d", "#ffffff", TENT.x, SLAB + 2.55, TENT.z + TENT.d / 2 + 0.02, 0, 6, 0.6);
  // the police station: brick over a stone base, tall sashes, a glazed entrance under a flat porch, a lot out front
  zone("west");
  { const P = POLICE, w = P.z1 - P.z0, d = P.x1 - P.x0, J = joiner(put).at((P.x0 + P.x1) / 2, (P.z0 + P.z1) / 2, Math.PI / 2), f = d / 2, y = SLAB;
    J.box(BRICK[2], 0, 0, y, y + P.h, w, d); J.box(STONE, 0, 0, y, y + 0.9, w + 0.16, d + 0.16); J.box(STONE, 0, 0, y + 4.1, y + 4.36, w + 0.14, d + 0.14); J.box(WHITE, 0, 0, y + P.h - 0.55, y + P.h - 0.2, w + 0.24, d + 0.24); J.box(STONE, 0, 0, y + P.h - 0.2, y + P.h, w + 0.5, d + 0.5); J.box(0x4a4d50, 0, 0, y + P.h, y + P.h + 0.05, w, d);
    for (const yy of [2.5, 5.9]) { for (const u of [-6.6, -4.8, 4.8, 6.6]) J.sash(u, y + yy, f, 1.15, 2.1); for (let v = -8; v <= 8.1; v += 3.2) for (const s of [-1, 1]) J.sash((s * w) / 2, y + yy, v, 1.15, 2.1, (s * Math.PI) / 2); for (const u of [-6, -3, 0, 3, 6]) J.sash(u, y + yy, -f, 1.15, 2.1, Math.PI); }
    for (const u of [-2.2, 0, 2.2]) J.sash(u, y + 6.1, f, 1.5, 2.2);
    for (const u of [-2.05, 2.05]) J.pic("office", u, y + 1.95, f + 0.05, 1.9, 2.1); J.pic("shopdoor", -0.53, y + 1.45, f + 0.06, 1.05, 2.6); J.pic("shopdoor", 0.53, y + 1.45, f + 0.06, 1.05, 2.6); J.box(0x1f3354, 0, f + 0.05, y + 2.78, y + 3.02, 6.4, 0.16);
    J.box(STONE, 0, f + 0.9, y, y + 0.14, 6.8, 1.8); J.box(0x1f3354, 0, f + 0.95, y + 3.1, y + 3.96, 7.2, 1.9); J.box(WHITE, 0, f + 0.95, y + 3.96, y + 4.08, 7.4, 2.1); for (const u of [-3.2, 3.2]) { J.box(STONE, u, f + 1.6, y + 0.14, y + 3.1, 0.42, 0.42); J.geo(new THREE.CylinderGeometry(0.1, 0.07, 0.3, 8), 0x2f5fa8, u, y + 2.4, f + 1.95); }
    J.box(0x55585c, 0, f + 3.6, y, y + 0.02, 15, 3.4); for (let k = -3; k <= 3; k++) J.box(0xc9c4b6, k * 2.4, f + 3.6, y + 0.02, y + 0.026, 0.1, 3.2); // the lot and its bays
    for (const [u, v] of [[-5, -4], [4.6, 3]]) { J.box(0x7d838a, u, v, y + P.h, y + P.h + 1.1, 2.2, 1.6); J.geo(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 12), 0x3a4048, u, y + P.h + 1.14, v); } // the roof's machines
    signs("west", "POLICE · Precinct 8", "#1f3354", "#ffffff", P.x1 + 1.92, SLAB + 3.53, (P.z0 + P.z1) / 2, Math.PI / 2, 5.6, 0.62); }
  // the gas station: a slim lit canopy on four posts, two pump islands, the shop, a price board by the street
  const C = GAS.canopy, ccx = (C.x0 + C.x1) / 2, ccz = (C.z0 + C.z1) / 2, S = GAS.shop;
  { const J = joiner(put).at(ccx, ccz, Math.PI / 2), w = C.z1 - C.z0, d = C.x1 - C.x0, y = SLAB;
    J.box(0xc4c0b4, 0, 0, y + 4.32, y + 4.9, w, d); J.box(0x8f2a20, 0, 0, y + 4.4, y + 4.62, w + 0.08, d + 0.08); J.box(0x8d9298, 0, 0, y + 4.9, y + 4.96, w + 0.16, d + 0.16);
    for (const u of [-5, 0, 5]) for (const v of [-4.6, 0, 4.6]) joiner(put).glow(ccx + v, y + 4.31, ccz + u, 0, 1.3, 0.04, 0.7); // lights in its underside
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { J.box(0xb0aca0, sz * 6, sx * 6, y, y + 4.32, 0.34, 0.34); J.box(0x8f2a20, sz * 6, sx * 6, y, y + 0.9, 0.38, 0.38); }
    for (const u of [-3, 3]) { J.box(STONE, u, 0, y, y + 0.13, 0.9, 2.4); J.box(0x2a2f36, u, 0, y + 0.13, y + 1.62, 0.5, 0.7); J.box(0x8f2a20, u, 0, y + 1.62, y + 1.86, 0.54, 0.74); for (const s of [-1, 1]) { J.pic("pump", u + s * 0.26, y + 1.2, 0, 0.62, 0.62, (s * Math.PI) / 2); J.box(0x14171a, u + s * 0.29, 0.22, y + 0.7, y + 0.95, 0.07, 0.1); J.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 1.55, 0.36], [s * 0.2, 1.0, 0.5], [s * 0.24, 0.45, 0.42], [s * 0.3, 0.85, 0.24]].map((p) => new THREE.Vector3(...(p as [number, number, number])))), 8, 0.02, 5), 0x14171a, u, y, 0); } for (const v of [-1.05, 1.05]) J.geo(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), 0xc9962e, u, y + 0.58, v); }
    const K = joiner(put).at((S.x0 + S.x1) / 2, (S.z0 + S.z1) / 2, Math.PI / 2), sw = S.z1 - S.z0, sd = S.x1 - S.x0, f = sd / 2;
    K.box(BRICK[0], 0, 0, y, y + S.h, sw, sd); K.box(STONE, 0, 0, y, y + 0.5, sw + 0.1, sd + 0.1); K.box(WHITE, 0, 0, y + S.h - 0.75, y + S.h - 0.1, sw + 0.2, sd + 0.2); K.box(0x8f2a20, 0, 0, y + S.h - 0.6, y + S.h - 0.32, sw + 0.24, sd + 0.24);
    for (const [u, p] of [[-4.1, "goods"], [-1.9, "food"], [3.6, "goods"]] as const) { K.box(0x25282d, u, f + 0.03, y + 0.5, y + 2.75, 2.2, 0.08); K.pic(p, u, y + 1.63, f + 0.08, 2.0, 2.05); } K.box(0x25282d, 0.9, f + 0.03, y, y + 2.75, 1.7, 0.08); K.pic("shopdoor", 0.9, y + 1.35, f + 0.08, 1.4, 2.6); K.pic("roller", 0, y + 1.4, -f - 0.03, 2.4, 2.6, Math.PI);
    joiner(put).at(-68.7, 5.4, Math.PI / 2).box(0x25282d, 0, 0, y, y + 1.5, 0.3, 0.3); for (const s of [1, -1]) joiner(put).at(-68.7, 5.4, 0).pic("menu", 0, y + 2.5, s * 0.13, 1.7, 2.1, s > 0 ? 0 : Math.PI); joiner(put).at(-68.7, 5.4, 0).box(0x25282d, 0, 0, y + 1.4, y + 3.62, 1.82, 0.24); }
  signs("west", "FUEL · Snacks · Coffee", "#8f2a20", "#ffffff", ccx, SLAB + 4.61, C.z1 + 0.09, 0, 7, 0.42); signs("west", "FUEL · Snacks · Coffee", "#8f2a20", "#ffffff", C.x1 + 0.09, SLAB + 4.61, ccz, Math.PI / 2, 7, 0.42);
  // the yard behind the gas station: a water tower, tanks, a stack of containers, a chimney (Kenney's industrial kit; see YARD for the colliders)
  if (props) for (const y of YARD) if (props[y.k]) put("vc", repaint(props[y.k]!, ...(YARD_PAINT[y.k] ?? [0x5b646b, 0x6e4a34])), y.x, SLAB + (y.up ?? 0), y.z, y.ry, 0, 0, y.s, y.s, y.s);
  // the hideouts
  const H = HIDE_SITES, box = (c: number, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => put("vc", tint(BOX, c), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, 0, 0, x1 - x0, y1 - y0, z1 - z0);
  zone("north"); // the alley: the backs of two brick buildings: shutters, windows, fire escapes, a dumpster
  for (const sx of [-1, 1]) { const len = H.alley.z1 - H.alley.z0, zc = (H.alley.z0 + H.alley.z1) / 2; box(BRICK[2], sx * 3.5 - 0.5, sx * 3.5 + 0.5, SLAB, 9, H.alley.z0, H.alley.z1); box(STONE, sx * 3.5 - 0.6, sx * 3.5 + 0.6, 8.8, 9.05, H.alley.z0 - 0.1, H.alley.z1 + 0.1); box(STONE, sx * 3.5 - 0.56, sx * 3.5 + 0.56, SLAB, 0.7, H.alley.z0 - 0.06, H.alley.z1 + 0.06);
    for (const side of [-1, 1]) { const J = joiner(put).at(sx * 3.5 + side * 0.5, zc, (side * Math.PI) / 2); for (let k = 0; k < 8; k++) { const u = (k - 3.5) * (len / 8.4); for (const y of [4.9, 7.4]) J.sash(u, y, 0, 1.1, 1.6); if (k % 3 === 1) { J.pic("roller", u, SLAB + 1.3, 0.04, 2.3, 2.6); J.box(0x54595f, u, 0.1, SLAB + 2.6, SLAB + 2.85, 2.5, 0.22); } else J.sash(u, 2.3, 0, 1.1, 1.5); } }
    for (let z = H.alley.z0 + 4; z < H.alley.z1 - 2; z += 8) for (const y of [3.7, 6.2]) { box(0x1d2024, sx * 2.55 - 0.45, sx * 2.55 + 0.45, y, y + 0.06, z - 1.5, z + 1.5); for (const yy of [0.5, 1.0]) box(0x1d2024, sx * 2.12 - 0.02, sx * 2.12 + 0.02, y + yy, y + yy + 0.04, z - 1.5, z + 1.5); for (let i = 0; i <= 6; i++) box(0x1d2024, sx * 2.12 - 0.015, sx * 2.12 + 0.015, y, y + 1.0, z - 1.5 + i * 0.5 - 0.015, z - 1.5 + i * 0.5 + 0.015); put("vc", tint(BOX, 0x1d2024), sx * 2.6, y - 1.2, z, 0, 0.75, 0, 0.5, 0.05, 3.1); } } // iron landings and stairs
  zone("east"); // the parking deck: two floors of concrete on columns, the upper one walled in brick
  const G = H.garage, gz = [G.z0 + 1, G.z1 - 1]; box(0x8f8a80, G.x0, G.x1, 3.3, 3.62, G.z0, G.z1); box(0x8f8a80, G.x0, G.x1, 6.5, 6.8, G.z0, G.z1);
  for (let x = G.x0 + 1; x <= G.x1 - 1; x += 7.6) for (const z of gz) { box(0x857f75, x - 0.3, x + 0.3, SLAB, 6.5, z - 0.3, z + 0.3); box(0xc9962e, x - 0.31, x + 0.31, SLAB, 1.0, z - 0.31, z + 0.31); }
  for (const y of [3.62, 6.8]) { for (const z of [G.z0, G.z1 - 0.24]) box(BRICK[0], G.x0, G.x1, y, y + 0.95, z, z + 0.24); for (const x of [G.x0, G.x1 - 0.24]) box(BRICK[0], x, x + 0.24, y, y + 0.95, G.z0, G.z1); box(STONE, G.x0 - 0.05, G.x1 + 0.05, y + 0.95, y + 1.05, G.z1 - 0.3, G.z1 + 0.06); box(STONE, G.x0 - 0.05, G.x0 + 0.3, y + 0.95, y + 1.05, G.z0, G.z1); }
  box(0x8a857c, G.x0, G.x1, SLAB, 1.1, G.z0, G.z0 + 0.3); for (let x = G.x0 + 2.6; x < G.x1 - 1; x += 2.7) box(0xc9c4b6, x - 0.05, x + 0.05, SLAB + 0.012, SLAB + 0.018, G.z0 + 0.6, G.z0 + 5.4); // its bays
  for (let x = G.x0 + 4; x < G.x1; x += 5.3) for (const z of [G.z0 + 5, G.z1 - 5]) joiner(put).glow(x, 3.26, z, 0, 1.5, 0.06, 0.16); // strip lights
  signs("east", "PARKING · Lower deck", "#1f3354", "#ffffff", (G.x0 + G.x1) / 2, 4.12, G.z1 + 0.03, 0, 7, 0.6);
  const R = H.garages; // four lock-ups, open to the west: brick walls, a shingled roof, each door rolled up under its lintel
  { const x0 = R.x0 + 6, w = R.x1 - x0, d = R.z1 - R.z0, zc = (R.z0 + R.z1) / 2; box(BRICK[0], R.x1 - 0.4, R.x1, SLAB, 3.2, R.z0, R.z1); joiner(put).at((x0 + R.x1) / 2, zc, Math.PI / 2).gable(BRICK[0], SHINGLE[0], 0, 0, 3.2, d, w, 2.4); box(WHITE, x0 - 0.06, x0 + 0.24, 2.72, 3.24, R.z0, R.z1); box(0x7a756b, x0, R.x1, SLAB, SLAB + 0.02, R.z0, R.z1);
    for (let k = 0; k <= 4; k++) { const z = R.z0 + (k * d) / 4; box(BRICK[0], x0, R.x1, SLAB, 3.2, z - 0.15, z + 0.15); if (k < 4) { joiner(put).pic("roller", x0 - 0.08, 2.55, z + d / 8, -Math.PI / 2, d / 4 - 0.3, 0.55); joiner(put).pic("office", R.x1 + 0.03, 1.9, z + d / 8, Math.PI / 2, 1.5, 0.9); } } }
  zone("west"); // the car wash: a glazed tunnel under a deep blue parapet
  const W = H.carwash; for (const x of [W.x0, W.x1]) { const s = x === W.x0 ? -1 : 1, J = joiner(put).at(x + s * 0.3, (W.z0 + W.z1) / 2, (s * Math.PI) / 2); box(0xb9bcb8, x - 0.3, x + 0.3, SLAB, 3.8, W.z0, W.z1); J.box(BRICK[0], 0, 0, SLAB, 1.0, W.z1 - W.z0, 0.1); for (let k = 0; k < 4; k++) J.pic("office", (k - 1.5) * 3.8, 2.25, 0.03, 3.2, 1.9); }
  box(0x1f4a7a, W.x0 - 0.45, W.x1 + 0.45, 3.8, 4.7, W.z0 - 0.1, W.z1 + 0.1); box(WHITE, W.x0 - 0.5, W.x1 + 0.5, 4.7, 4.82, W.z0 - 0.15, W.z1 + 0.15); for (const [z, ry] of [[W.z1 + 0.13, 0], [W.z0 - 0.13, Math.PI]]) signs("west", "CAR WASH", "#1f4a7a", "#ffffff", (W.x0 + W.x1) / 2, 4.25, z, ry, 6, 0.62);
  // the wash bay itself: a wet dark floor with two guide rails, three arch frames, side and top brush rollers (static)
  { const cx = (W.x0 + W.x1) / 2, iw = W.x1 - W.x0 - 0.6, len = W.z1 - W.z0, brush = (c: number, r: number, h: number) => tint(new THREE.CylinderGeometry(r, r, h, 10), c);
    box(0x3a3f46, W.x0 + 0.3, W.x1 - 0.3, SLAB, SLAB + 0.03, W.z0, W.z1);
    for (const sx of [-1, 1]) box(0xe0b23a, cx + sx * 2.1 - 0.07, cx + sx * 2.1 + 0.07, SLAB + 0.03, SLAB + 0.1, W.z0 + 1, W.z1 - 1);
    for (const z of [W.z0 + len * 0.3, W.z0 + len * 0.5, W.z0 + len * 0.7]) {
      box(0xb9bcb8, W.x0 + 0.3, W.x1 - 0.3, 3.2, 3.5, z - 0.2, z + 0.2); // arch beam
      put("vc-metal", brush(0x1f4a7a, 0.34, 2.4), W.x0 + 1.5, SLAB + 1.2, z); put("vc-metal", brush(0x1f4a7a, 0.34, 2.4), W.x1 - 1.5, SLAB + 1.2, z); // side brushes
      put("vc-metal", brush(0x8f2a20, 0.26, iw - 4), cx, 2.9, z, 0, 0, Math.PI / 2); // top brush
    }
    for (const [x, z, ry] of [[W.x0 - 1.2, W.z0 + 4, 0.3], [W.x1 + 1.2, W.z1 - 4, 1.2]]) if (props?.trashcan) put("vc", props.trashcan, x, SLAB, z, ry, 0, 0, 2, 2, 2); } // bins by the walls (Kenney props)
  zone("south"); // the underpass: two walls and a deck under the path
  const U = H.underpass; for (const z of [U.z0, U.z1]) { box(BRICK[2], U.x0, U.x1, SLAB, 3.2, z - 0.35, z + 0.35); box(STONE, U.x0 - 0.05, U.x1 + 0.05, SLAB, 0.8, z - 0.4, z + 0.4); }
  box(STONE, U.x0 - 0.5, U.x1 + 0.5, 3.2, 3.6, U.z0 - 0.5, U.z1 + 0.5); for (const z of [U.z0 - 0.4, U.z1 + 0.4]) { box(BRICK[2], U.x0 - 0.5, U.x1 + 0.5, 3.6, 4.3, z - 0.1, z + 0.1); box(STONE, U.x0 - 0.6, U.x1 + 0.6, 4.3, 4.42, z - 0.18, z + 0.18); }
  if (props?.dumpster) for (const d of DUMPSTERS) put("vc", repaint(props.dumpster, 0x2f4a3a, 0x2f4a3a), d.x, SLAB, d.z, d.ry, 0, 0, DUMPSTER_SCALE, DUMPSTER_SCALE, DUMPSTER_SCALE);
  if (props) for (const c of CLUTTER) if (props[c.k]) put("vc", repaint(props[c.k]!, 0xc9c5ba, c.k === "box" ? 0x7a5636 : 0xc24d1a), c.x, SLAB + (c.up ?? 0), c.z, c.ry, 0, 0, c.s, c.s, c.s); // cones and crates round the hideouts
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
    B(-68.9, 5.2, -68.5, 5.6, 3.7), // the price board's post
  ];
})();

/** Keeps a body (or a car centre, with r) out of the lake. Mutates p; true if it moved. */
export function outOfLake(p: { x: number; z: number }, r = 0.5): boolean {
  const ax = LAKE.rx + r, az = LAKE.rz + r, dx = (p.x - LAKE.x) / ax, dz = (p.z - LAKE.z) / az, e = Math.hypot(dx, dz);
  if (e >= 1) return false;
  if (r < 1 && Math.abs(p.x - JETTY.x) < JETTY.hw + 0.35 && p.z > JETTY.z0 - 0.6) { p.x = Math.min(JETTY.x + JETTY.hw - 0.25, Math.max(JETTY.x - JETTY.hw + 0.25, p.x)); p.z = Math.max(JETTY.z0 + 0.3, p.z); return true; } // out on the jetty: its edges stop you instead
  const k = e > 1e-6 ? 1 / e : 0; p.x = LAKE.x + dx * k * ax + (k ? 0 : ax); p.z = LAKE.z + dz * k * az;
  return true;
}
