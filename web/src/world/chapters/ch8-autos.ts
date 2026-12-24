import * as THREE from "three";
import { mergeGeometries, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { isHigh, qualityNow } from "../engine/renderer";
import type { CarModel } from "./ch8-cars";

// Chapter 8's cars, code-made: the kits' cars (Kenney, Quaternius) are toy-like, flat-coloured boxes, and the owner asked for
// the best-looking ones. No real make: no badge, no copied grille. One generator: a body lofted from a side profile and a
// plan outline (the wheel arches are cut by its lower edge), a glasshouse on it, and four wheels. Everything finer (panel
// gaps, glass, lamps, grille, handles, alloys) is drawn on one canvas per car, seen from the side, above, the front and
// the back, with a second canvas saying what is paint, what is glossy and what is lit. A car is ~2,400 triangles, as before.
// In the car's own frame: s metres back from the nose, x out from the middle, y up; the game's z = s - L / 2 (nose -z).

type Pt = [number, number];
interface Spec {
  L: number; W: number; H: number; R: number; axles: Pt;
  deck: Pt[]; low: Pt[]; // the bonnet, belt and boot line; the lower edge
  glass: { a: number; r0: number; r1: number; c: number }; // the glasshouse: windscreen foot, roof front, roof back, back-window foot (on the middle line)
  hatch?: boolean; // the back window is part of the tail
  pillar: number; // the B pillar
  face: [number, number, number]; // the grille: its half width (of the car's), its height; the lamps' height
  trim: "chrome" | "black"; clad?: boolean; rails?: boolean; bed?: boolean; sport?: boolean; spokes: number;
  livery?: "taxi" | "police";
}
const SEDAN: Spec = { L: 4.5, W: 1.82, H: 1.44, R: 0.335, axles: [0.87, 3.6], deck: [[0, 0.63], [0.12, 0.69], [0.5, 0.79], [1.2, 0.9], [2.2, 0.935], [3.3, 0.965], [3.85, 0.99], [4.36, 0.985], [4.5, 0.94]], low: [[0, 0.23], [0.35, 0.19], [1, 0.17], [3.6, 0.17], [4.2, 0.21], [4.5, 0.29]], glass: { a: 1.2, r0: 2.0, r1: 3.02, c: 3.86 }, pillar: 2.42, face: [0.5, 0.25, 0.115], trim: "chrome", spokes: 5 };
const SPECS: Record<string, Spec> = {
  sedan: SEDAN,
  taxi: { ...SEDAN, livery: "taxi", trim: "black", spokes: 8 },
  police: { ...SEDAN, livery: "police", trim: "black", spokes: 8 },
  coupe: { L: 4.42, W: 1.88, H: 1.29, R: 0.35, axles: [0.86, 3.5], deck: [[0, 0.56], [0.12, 0.63], [0.5, 0.75], [1.4, 0.85], [2.4, 0.885], [3.2, 0.93], [3.7, 0.955], [4.3, 0.96], [4.42, 0.9]], low: [[0, 0.17], [0.35, 0.14], [1, 0.14], [3.5, 0.14], [4.1, 0.19], [4.42, 0.27]], glass: { a: 1.44, r0: 2.16, r1: 2.86, c: 3.94 }, pillar: 2.88, trim: "black", sport: true, face: [0.4, 0.09, 0.09], spokes: 10 },
  hatch: { L: 4.2, W: 1.8, H: 1.48, R: 0.33, axles: [0.83, 3.4], deck: [[0, 0.65], [0.12, 0.73], [0.45, 0.84], [1.05, 0.93], [2.2, 0.965], [3.3, 1.0], [3.95, 1.0], [4.2, 0.95]], low: [[0, 0.23], [0.35, 0.19], [1, 0.18], [3.4, 0.18], [3.95, 0.23], [4.2, 0.3]], glass: { a: 1.0, r0: 1.78, r1: 3.55, c: 4.05 }, hatch: true, pillar: 2.22, face: [0.56, 0.13, 0.15], trim: "black", spokes: 5 },
  suv: { L: 4.52, W: 1.88, H: 1.69, R: 0.375, axles: [0.9, 3.56], deck: [[0, 0.78], [0.1, 0.86], [0.42, 0.97], [1.15, 1.05], [2.2, 1.07], [3.6, 1.11], [4.32, 1.1], [4.52, 1.02]], low: [[0, 0.32], [0.35, 0.26], [1, 0.25], [3.6, 0.25], [4.2, 0.31], [4.52, 0.4]], glass: { a: 1.1, r0: 1.82, r1: 3.92, c: 4.36 }, hatch: true, pillar: 2.42, face: [0.5, 0.33, 0.12], trim: "chrome", clad: true, rails: true, spokes: 5 },
  wagon: { L: 4.6, W: 1.92, H: 1.78, R: 0.39, axles: [0.9, 3.64], deck: [[0, 0.88], [0.08, 0.96], [0.35, 1.03], [1.25, 1.09], [2.2, 1.1], [3.6, 1.12], [4.45, 1.12], [4.6, 1.06]], low: [[0, 0.33], [0.35, 0.28], [1, 0.27], [3.6, 0.27], [4.2, 0.32], [4.6, 0.4]], glass: { a: 1.2, r0: 1.74, r1: 4.18, c: 4.46 }, hatch: true, pillar: 2.42, face: [0.56, 0.4, 0.17], trim: "chrome", rails: true, spokes: 6 },
  van: { L: 4.6, W: 1.9, H: 1.76, R: 0.345, axles: [0.9, 3.66], deck: [[0, 0.7], [0.12, 0.8], [0.4, 0.94], [0.95, 1.04], [2, 1.06], [4.1, 1.09], [4.45, 1.08], [4.6, 1.0]], low: [[0, 0.24], [0.35, 0.2], [1, 0.18], [3.7, 0.18], [4.25, 0.23], [4.6, 0.32]], glass: { a: 0.84, r0: 1.7, r1: 4.12, c: 4.45 }, hatch: true, pillar: 2.12, face: [0.62, 0.18, 0.13], trim: "black", spokes: 7 },
  pickup: { L: 4.6, W: 1.9, H: 1.76, R: 0.39, axles: [0.9, 3.62], deck: [[0, 0.88], [0.08, 0.96], [0.35, 1.03], [1.25, 1.09], [2.2, 1.1], [2.95, 1.12], [3.6, 1.13], [4.5, 1.13], [4.6, 1.1]], low: [[0, 0.36], [0.35, 0.3], [1, 0.3], [3.6, 0.3], [4.2, 0.36], [4.6, 0.44]], glass: { a: 1.2, r0: 1.74, r1: 2.66, c: 2.86 }, pillar: 2.42, face: [0.6, 0.42, 0.21], trim: "chrome", bed: true, spokes: 6 },
};

/** A smooth curve through points sorted by x (cubic, no overshoot at a turn). */
const curve = (p: Pt[]) => {
  const d = p.slice(1).map((b, i) => (b[1] - p[i][1]) / (b[0] - p[i][0])), m = p.map((_, i) => (i === 0 ? d[0] : i === p.length - 1 ? d[i - 1] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
  return (x: number) => {
    if (x <= p[0][0]) return p[0][1]; if (x >= p[p.length - 1][0]) return p[p.length - 1][1];
    let i = 0; while (x > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, u = 1 - t;
    return p[i][1] * (1 + 2 * t) * u * u + m[i] * h * t * u * u + p[i + 1][1] * t * t * (3 - 2 * t) - m[i + 1] * h * t * t * u;
  };
};
/** The flank's section: how far out it stands at each height (0 its lower edge, 1 the shoulder), with a crease at ~0.62. */
const FLANK = curve([[0, 0.945], [0.12, 0.98], [0.4, 1], [0.6, 0.995], [0.66, 0.982], [0.86, 0.972], [0.95, 0.945], [1, 0.9]]);
const NOSE = curve([[0, 0.07], [0.3, 0], [0.55, 0.015], [0.85, 0.06], [0.95, 0.12], [1, 0.2]]), TAIL = curve([[0, 0.09], [0.32, 0], [0.6, 0.03], [0.9, 0.05], [1, 0.12]]); // how far the nose and the tail lie back at each height
const ease = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- the canvas: where each view lies (px at 1024, P px per metre) ----------
const P = 212, TOP = 1.85, V = { side: [0, 0], top: [0, 404], front: [6, 624], back: [226, 624], wheel: [446, 624], plate: [708, 624], sign: [708, 698] } as const, WHEEL = 252;
const SW = { black: [856, 640], paint: [896, 640], chrome: [936, 640], glass: [976, 640] } as const; // plain swatches
type View = "side" | "top" | "front" | "back";
const uvOf = (view: View | keyof typeof SW, x: number, y: number, s: number): Pt => {
  if (view in SW) return SW[view as keyof typeof SW] as unknown as Pt;
  if (view === "side") return [s * P, (TOP - y) * P];
  if (view === "top") return [s * P, V.top[1] + Math.abs(x) * P];
  return [(view === "front" ? V.front[0] : V.back[0]) + Math.abs(x) * P, V.front[1] + (TOP - y) * P];
};

/** One car's body and wheel, as triangles with their place on the canvas. Pure. lite: fewer steps round the wheels and arches. */
export function carShape(name: string, lite = false) {
  const c = SPECS[name], deck = curve(c.deck), low = curve(c.low), w = c.W / 2, pos: number[] = [], uv: number[] = [];
  const tri = (v: View | keyof typeof SW, ...q: [number, number, number][]) => { for (const [x, y, s] of q) { pos.push(x, y, s - c.L / 2); const [a, b] = uvOf(v, x, y, s); uv.push(a / 1024, b / 1024); } };
  /** A quad on the right half and its mirror on the left. */
  const quad = (v: View | keyof typeof SW, a: [number, number, number], b: [number, number, number], d: [number, number, number], e: [number, number, number]) => {
    const f = (q: [number, number, number]): [number, number, number] => [-q[0], q[1], q[2]];
    tri(v, a, b, d); tri(v, a, d, e); tri(v, f(a), f(d), f(b)); tri(v, f(a), f(e), f(d));
  };
  // the outline from above, from the middle of the nose round to the middle of the tail; its columns stand on the arches' edges
  const A = c.R + 0.045, steps = lite ? 6 : 8, arch = (s0: number) => Array.from({ length: steps + 1 }, (_, k) => s0 - Math.cos((k / steps) * Math.PI) * A);
  const plan = curve([[0.22, 0.86 * w], [0.55, 0.965 * w], [1.4, w], [c.L - 1.3, w], [c.L - 0.5, 0.97 * w], [c.L - 0.18, 0.87 * w]]);
  const ends = [0, 0.2, 0.42, 0.6, 0.72, 0.8, 0.84], bow = (f: number, d: number) => d * (1 - Math.sqrt(Math.max(0, 1 - (f / 0.87) ** 2.6)));
  const mid = (a: number, b: number, n: number) => Array.from({ length: n }, (_, k) => a + ((b - a) * (k + 1)) / (n + 1));
  const side = [0.22, 0.34, ...arch(c.axles[0]), ...mid(c.axles[0] + A, c.axles[1] - A, 5), ...arch(c.axles[1]), c.L - 0.3, c.L - 0.18].filter((s, i, l) => i === 0 || s > l[i - 1] + 0.004);
  const cols: { x: number; s: number; view: View }[] = [...ends.map((f) => ({ x: f * w, s: bow(f, 0.21), view: "front" as View })), ...side.map((s) => ({ x: plan(s), s, view: "side" as View })), ...[...ends].reverse().map((f) => ({ x: f * w, s: c.L - bow(f, 0.17), view: "back" as View }))];
  const edge = (s: number) => { let y = low(s); for (const a of c.axles) { const d = Math.abs(s - a); if (d < A + 1e-6) y = Math.max(y, c.R + Math.sqrt(Math.max(0, A * A - d * d))); } return y; };
  const rows = lite ? [0, 0.2, 0.5, 0.66, 0.9, 1] : [0, 0.14, 0.36, 0.58, 0.66, 0.86, 0.95, 1];
  const skin = (i: number, t: number): [number, number, number] => {
    const { x, s } = cols[i], y0 = low(s), y1 = deck(s), e = edge(s), y = e + (y1 - e) * t, h = (y - y0) / (y1 - y0), f = 1 - ease(0.1, 0.75, s), b = ease(c.L - 0.6, c.L - 0.08, s);
    return [x * FLANK(h) + (x > 0.6 ? 0.018 * Math.max(...c.axles.map((a) => 1 - Math.min(1, Math.abs(s - a) / 0.62))) * (1 - h) : 0), y, s + NOSE(h) * f - TAIL(h) * b];
  };
  const last = cols.length - 1, g = c.glass, sideOf = (i: number) => (cols[i].view === cols[i + 1].view ? cols[i].view : "side");
  for (let i = 0; i < last; i++) {
    for (let j = 0; j < rows.length - 1; j++) quad(sideOf(i), skin(i, rows[j]), skin(i, rows[j + 1]), skin(i + 1, rows[j + 1]), skin(i + 1, rows[j]));
    // the bonnet, the ledge under the glass and the boot: rungs from shoulder to shoulder, a little crowned
    const hid = cols[i].s > g.a + 0.2 && cols[i + 1].s < g.c - 0.2, rung = (k: number, f: number): [number, number, number] => { const [x, y, s] = skin(k, 1); return [x * (1 - f), y + 0.05 * (x / w) * (1 - (1 - f) ** 2), s]; };
    for (const [f0, f1] of hid ? [[0, 0.3]] : [[0, 0.16], [0.16, 0.5], [0.5, 1]]) quad("top", rung(i, f1), rung(i + 1, f1), rung(i + 1, f0), rung(i, f0));
  }
  // the wells: the arches' inside, and a dark wall behind each wheel
  for (const a of c.axles) for (let k = 0; k < steps; k++) {
    const at = (n: number, x: number): [number, number, number] => { const s = a - Math.cos((n / steps) * Math.PI) * A; return [x, edge(s), s]; };
    const o0 = at(k, plan(at(k, 0)[2]) * 0.985), o1 = at(k + 1, plan(at(k + 1, 0)[2]) * 0.985), i0 = at(k, 0.5), i1 = at(k + 1, 0.5);
    quad("black", o0, o1, i1, i0); quad("black", [0.5, low(a), i0[2]], i0, i1, [0.5, low(a), i1[2]]);
  }
  // the glasshouse: its foot on the deck, its top at the roof's edge; the same walk round
  const foot = w * 0.86, roof = w * (c.hatch || c.bed ? 0.7 : 0.66), n = lite ? 4 : 6, gh: { f: [number, number, number]; r: [number, number, number]; view: View }[] = [];
  const across = [0, 0.35, 0.66, 0.86, 0.96];
  for (const k of across) gh.push({ f: [foot * k, 0, g.a + 0.24 * k ** 3], r: [roof * k, 0, g.r0 + 0.1 * k ** 3], view: "top" });
  for (let k = 0; k <= n; k++) gh.push({ f: [foot, 0, g.a + 0.32 + ((g.c - 0.3 - g.a - 0.32) * k) / n], r: [roof, 0, g.r0 + 0.17 + ((g.r1 - 0.17 - g.r0 - 0.17) * k) / n], view: "side" });
  for (const k of [...across].reverse()) gh.push({ f: [foot * k, 0, g.c - 0.22 * k ** 3], r: [roof * k, 0, g.r1 - 0.1 * k ** 3], view: c.hatch || c.bed ? "back" : "top" });
  const pane = (i: number, t: number): [number, number, number] => { const { f, r } = gh[i], bulge = 0.035 * Math.sin(Math.PI * t), crown = 0.05 * (1 - (r[0] / roof) ** 2), y0 = deck(f[2]) + 0.03 * (1 - (f[0] / foot) ** 2) - 0.02, k = f[0] / foot; return [f[0] + (r[0] - f[0]) * t + bulge * k, y0 + (c.H - 0.055 + crown - y0) * t + (gh[i].view === "side" ? 0 : bulge), f[2] + (r[2] - f[2]) * t]; };
  const up = lite ? [0, 0.5, 0.94, 1] : [0, 0.33, 0.68, 0.94, 1];
  for (let i = 0; i < gh.length - 1; i++) {
    const v = gh[i].view === gh[i + 1].view ? gh[i].view : "side";
    for (let j = 0; j < up.length - 1; j++) quad(v, pane(i, up[j]), pane(i, up[j + 1]), pane(i + 1, up[j + 1]), pane(i + 1, up[j]));
    const rung = (k: number, f: number): [number, number, number] => { const [x, y, s] = pane(k, 1); return [x * (1 - f), y + (c.H - y) * (1 - (1 - f) ** 2) * (gh[k].f[0] / foot), s]; };
    for (const [f0, f1] of [[0, 0.12], [0.12, 0.5], [0.5, 1]]) quad("top", rung(i, f1), rung(i + 1, f1), rung(i + 1, f0), rung(i, f0));
  }
  const body = new THREE.BufferGeometry(); body.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); body.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  // what stands on it: mirrors, plates, a fin or rails, the cab's sign, the cruiser's bars; each plain in one swatch or on its own picture
  const solid = (geo: THREE.BufferGeometry, x: number, y: number, s: number, at: keyof typeof SW | "plate" | "sign") => {
    const o = (geo.index ? geo.toNonIndexed() : geo.clone()).translate(x, y, s - c.L / 2), a = o.getAttribute("uv"), q = o.getAttribute("normal");
    for (let i = 0; i < a.count; i++) { if (at in SW) { const [u, v] = SW[at as keyof typeof SW]; a.setXY(i, u / 1024, v / 1024); } else { const [u, v] = V[at as "plate" | "sign"], f = Math.abs(q.getZ(i)) > 0.7; a.setXY(i, f ? (u + 2 + a.getX(i) * 124) / 1024 : (at === "plate" ? SW.black[0] : u + 6) / 1024, f ? (v + 2 + (1 - a.getY(i)) * 60) / 1024 : (v + 6) / 1024); } }
    return o;
  };
  const box = (a: number, b: number, d: number) => new THREE.BoxGeometry(a, b, d), extra: THREE.BufferGeometry[] = [];
  const my = deck(g.a + 0.4) + 0.07, ms = g.a + 0.44;
  for (const m of [-1, 1]) { extra.push(solid(new THREE.IcosahedronGeometry(1, 1).scale(0.1, 0.07, 0.065), m * (w + 0.06), my, ms, "paint"), solid(box(0.14, 0.03, 0.05), m * (w - 0.05), my - 0.05, ms, "black"), solid(box(0.13, 0.085, 0.01), m * (w + 0.06), my, ms + 0.058, "glass")); if (c.rails) extra.push(solid(box(0.035, 0.035, g.r1 - g.r0 - 0.3), m * roof * 0.9, c.H + 0.012, (g.r0 + g.r1) / 2, "chrome")); }
  const front = skin(0, 0.34), y0 = low(c.L), py = y0 + (deck(c.L - 0.2) - 0.05 - y0) * 0.42 + 0.125, rear = skin(last, (py - edge(c.L)) / (deck(c.L) - edge(c.L)));
  extra.push(solid(box(0.32, 0.16, 0.012), 0, front[1] + 0.02, front[2] - 0.004, "plate"), solid(box(0.32, 0.16, 0.012), 0, rear[1], rear[2] + 0.006, "plate"));
  if (!c.livery && !c.bed) extra.push(solid(box(0.03, 0.05, 0.13), 0, c.H + 0.015, g.r1 - 0.12, "paint"));
  if (c.sport) { extra.push(solid(box(1.36, 0.028, 0.2).rotateX(-0.12), 0, deck(4.2) + 0.13, 4.2, "paint")); for (const m of [-0.5, 0.5]) extra.push(solid(box(0.03, 0.12, 0.12), m, deck(4.2) + 0.06, 4.2, "black")); }
  if (c.livery === "taxi") extra.push(solid(box(0.62, 0.17, 0.2), 0, c.H + 0.09, (g.r0 + g.r1) / 2, "sign"));
  if (c.livery === "police") { extra.push(solid(box(1.16, 0.03, 0.34), 0, c.H + 0.01, (g.r0 + g.r1) / 2, "black"), solid(box(0.9, 0.05, 0.05), 0, 0.62, -0.09, "black"), solid(box(0.9, 0.05, 0.05), 0, 0.42, -0.09, "black")); for (const m of [-0.3, 0.3]) extra.push(solid(box(0.05, 0.36, 0.09), m, 0.5, -0.05, "black")); }
  // the wheel: a tyre and a dished face turned from one line, its picture flat on the outside (the axle along x, the face to -x: a left wheel)
  const seg = lite ? 12 : 20, T = 0.1, line: Pt[] = [[0, -T + 0.045], [0.3 * c.R, -T + 0.04], [0.64 * c.R, -T + 0.022], [0.7 * c.R, -T + 0.004], [0.86 * c.R, -T - 0.006], [0.97 * c.R, -T + 0.022], [c.R, -T + 0.045], [c.R, T - 0.03], [0.8 * c.R, T]], wp: number[] = [], wu: number[] = [];
  for (let k = 0; k < seg; k++) for (let j = 0; j < line.length - 1; j++) {
    const at = (l: number, q: number) => { const [r, x] = line[l], a = (q / seg) * Math.PI * 2, y = Math.cos(a) * r, z = Math.sin(a) * r; return { p: [x, y, z], u: j > 5 ? [SW.black[0] / 1024, SW.black[1] / 1024] : [(V.wheel[0] + WHEEL / 2 + (z / c.R) * (WHEEL / 2 - 2)) / 1024, (V.wheel[1] + WHEEL / 2 - (y / c.R) * (WHEEL / 2 - 2)) / 1024] }; };
    const a = at(j, k), b = at(j + 1, k), d = at(j + 1, k + 1), e = at(j, k + 1);
    for (const q of j === 0 ? [a, d, b] : [a, d, b, a, e, d]) { wp.push(...q.p); wu.push(...q.u); }
  }
  const wheel = new THREE.BufferGeometry(); wheel.setAttribute("position", new THREE.Float32BufferAttribute(wp, 3)); wheel.setAttribute("uv", new THREE.Float32BufferAttribute(wu, 2));
  const track = w - 0.105, hubs = c.axles.flatMap((s, i) => [-1, 1].map((m) => ({ hub: new THREE.Vector3(m * track, c.R, s - c.L / 2), front: i === 0 })));
  return { body: mergeGeometries([toCreasedNormals(body, 0.62), ...extra])!, wheel: toCreasedNormals(wheel, 0.7), hubs };
}

/** What a car looks like, drawn once per kind: [colour, mask]. The mask's red is paint (takes the car's colour), green gloss, blue lit. */
function drawCar(c: Spec, px: number): [HTMLCanvasElement, HTMLCanvasElement] {
  const make = (n: number) => { const cv = document.createElement("canvas"); cv.width = cv.height = n; return cv; };
  const cv = make(px), mk = make(px / 2), C = cv.getContext("2d", { willReadFrequently: true })!, M = mk.getContext("2d", { willReadFrequently: true })!, k = px / 1024, deck = curve(c.deck), low = curve(c.low), w = c.W / 2, g = c.glass;
  type Look = [colour: string | CanvasGradient, paint: number, gloss: number, lit?: number];
  const PAINT: Look = ["#ffffff", 1, 0.93], BLACK: Look = ["#121316", 0, 0.25], GLOSSB: Look = ["#0c0d10", 0, 0.85], CHROME: Look = ["#c9ced4", 0, 0.92], GAP: Look = ["rgba(8,9,11,.82)", 1, 0.3];
  const both = (fn: (x: CanvasRenderingContext2D, look: (l: Look) => string | CanvasGradient) => void) => { fn(C, (l) => l[0]); fn(M, (l) => `rgb(${l[1] * 255},${l[2] * 255},${(l[3] ?? 0) * 255})`); };
  const view = (v: View, fn: () => void) => { for (const [x, s] of [[C, k], [M, k / 2]] as const) { x.save(); if (v === "side") x.setTransform(P * s, 0, 0, -P * s, 0, TOP * P * s); else if (v === "top") x.setTransform(P * s, 0, 0, P * s, 0, V.top[1] * s); else x.setTransform(P * s, 0, 0, -P * s, V[v][0] * s, (V[v][1] + TOP * P) * s); x.beginPath(); if (v === "side") x.rect(0, 0, 4.72, TOP); else if (v === "top") x.rect(0, -0.03, 4.72, 1.01); else x.rect(-0.03, 0, 1.01, TOP); x.clip(); } mirror = v === "side" ? -1 : v === "top" ? 1 : 0; fn(); mirror = -1; C.restore(); M.restore(); };
  let mirror = -1; const past = (pts: Pt[]) => pts.map((q) => q.map((v, i) => (i === mirror && v === 0 ? -0.03 : v)) as Pt); // (each half is mirrored: what starts on the middle line runs a little past it, so no seam shows)
  const poly = (l: Look, raw: Pt[], round = 0, pts = past(raw)) => both((x, f) => { x.fillStyle = f(l); x.beginPath(); if (!round) pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); else { const n = pts.length; for (let i = 0; i <= n; i++) { const [ax, ay] = pts[i % n], [bx, by] = pts[(i + 1) % n]; if (!i) x.moveTo((ax + bx) / 2, (ay + by) / 2); else x.arcTo(ax, ay, (ax + bx) / 2, (ay + by) / 2, round); } } x.closePath(); x.fill(); });
  const line = (l: Look, wd: number, raw: Pt[], pts = past(raw)) => both((x, f) => { x.strokeStyle = f(l); x.lineWidth = wd; x.lineJoin = x.lineCap = "round"; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); });
  const disc = (l: Look, a: number, b: number, r: number, r2 = r) => both((x, f) => { x.fillStyle = f(l); x.beginPath(); x.ellipse(a, b, r, r2, 0, 0, 7); x.fill(); });
  const fade = (x0: number, y0: number, x1: number, y1: number, ...st: [number, string][]) => { const q = C.createLinearGradient(x0, y0, x1, y1); for (const [a, s] of st) q.addColorStop(a, s); return q; };
  const shade = (q: CanvasGradient, a: number, b: number, d: number, e: number) => { C.fillStyle = q; C.fillRect(a, b, d, e); };
  const gap = (pts: Pt[]) => { C.save(); C.translate(0.007, -0.007); C.strokeStyle = "rgba(255,255,255,.2)"; C.lineWidth = 0.005; C.beginPath(); pts.forEach(([a, b], i) => (i ? C.lineTo(a, b) : C.moveTo(a, b))); C.stroke(); C.restore(); line(GAP, 0.011, pts); };
  const ALL: Pt[] = [[-1, -1], [5, -1], [5, 2], [-1, 2]], paintAll = () => { if (c.livery === "taxi") poly(["#e2a514", 1, 0.93], ALL); else if (c.livery === "police") poly(["#16181c", 1, 0.93], ALL); else poly(PAINT, ALL); };
  const L = c.L, tw = c.hatch ? 0 : 1, rf = g.r0 + 0.17, belt = (s: number) => deck(s) + 0.012, top = c.H - 0.105;
  const headY = deck(0.2) - 0.05, headL = c.face[2]; // the lamps' upper edge and height

  view("side", () => {
    paintAll();
    const cr = (s: number) => low(s) + (deck(s) - low(s)) * 0.64, S = Array.from({ length: 24 }, (_, i) => (i / 23) * L);
    if (c.livery === "police") poly(["#eceef0", 1, 0.93], [[g.a + 0.18, 0.2], [g.c - 0.55, 0.2], [g.c - 0.42, deck(3)], [g.a + 0.22, deck(1.5) + 0.02]]);
    if (c.livery === "taxi") for (let i = 0; i < 46; i++) for (const r of [0, 1]) if ((i + r) % 2) poly(["#17181a", 0, 0.6], [[1.24 + i * 0.045, 0.6 + r * 0.045], [1.285 + i * 0.045, 0.6 + r * 0.045], [1.285 + i * 0.045, 0.645 + r * 0.045], [1.24 + i * 0.045, 0.645 + r * 0.045]]);
    if (c.livery === "police") line(["#2a5db0", 0, 0.7], 0.05, [[g.a + 0.2, 0.6], [g.c - 0.5, 0.64]]);
    // soft shading: dark towards the ground, a line of light on the crease, its shadow below
    shade(fade(0, 0.15, 0, 0.62, [0, "rgba(20,18,16,.55)"], [0.35, "rgba(20,18,16,.2)"], [1, "rgba(20,18,16,0)"]), 0, 0, 5, 0.62);
    C.lineWidth = 0.022; C.strokeStyle = "rgba(255,255,255,.3)"; C.beginPath(); S.forEach((s, i) => (i ? C.lineTo(s, cr(s) + 0.014) : C.moveTo(s, cr(s) + 0.014))); C.stroke();
    C.strokeStyle = "rgba(0,0,0,.16)"; C.lineWidth = 0.03; C.beginPath(); S.forEach((s, i) => (i ? C.lineTo(s, cr(s) - 0.012) : C.moveTo(s, cr(s) - 0.012))); C.stroke();
    // the sill, the arches' lips
    const sill = c.clad ? 0.13 : 0.055; poly(BLACK, [...S.map((s): Pt => [s, low(s) - 0.05]), ...[...S].reverse().map((s): Pt => [s, low(s) + sill])]);
    for (const a of c.axles) both((x, f) => { x.strokeStyle = f(c.clad ? BLACK : ["rgba(10,10,12,.6)", 1, 0.4]); x.lineWidth = c.clad ? 0.11 : 0.022; x.beginPath(); x.arc(a, c.R, c.R + (c.clad ? 0.085 : 0.055), 0, 7); x.stroke(); });
    // the doors: two a side (one on a coupe), their gaps round the arch behind; handles; the fuel flap
    const d0 = g.a + 0.3, d1 = c.pillar, d2 = c.bed ? 2.82 : Math.min(g.c - 0.42, c.axles[1] - 0.12), yb = low(2) + (c.clad ? 0.15 : 0.1), arc = c.axles[1] - c.R - 0.12;
    gap([[d0 + 0.02, belt(d0)], [d0 - 0.03, 0.62], [d0 + 0.02, yb], [d1, yb], [d1 + 0.02, belt(d1)]]);
    if (!c.sport) gap([[d1, yb], [Math.min(arc, d2), yb], ...(c.bed ? [] : [[arc + 0.03, 0.5] as Pt, [arc + 0.16, 0.72] as Pt]), [d2, belt(d2)]]);
    if (c.bed) gap([[2.94, belt(3)], [2.94, 0.42]]);
    gap([[0.36, headY - 0.2], [0.42, low(0.4) + 0.12]]); gap([[L - 0.42, 0.86], [L - 0.4, low(L - 0.4) + 0.14]]); // the bumpers' ends
    for (const s of c.sport ? [d1 - 0.24] : [d1 - 0.24, d2 - 0.26]) { const y = cr(s) + 0.085; poly(["rgba(0,0,0,.4)", 1, 0.4], [[s - 0.1, y - 0.028], [s + 0.09, y - 0.028], [s + 0.09, y + 0.018], [s - 0.1, y + 0.018]], 0.02); poly(c.trim === "chrome" ? CHROME : PAINT, [[s - 0.09, y - 0.006], [s + 0.08, y - 0.006], [s + 0.08, y + 0.022], [s - 0.09, y + 0.022]], 0.012); }
    if (!c.bed) gap([[L - 0.86, 0.8], [L - 0.7, 0.8], [L - 0.7, 0.93], [L - 0.86, 0.93], [L - 0.86, 0.8]]);
    if (c.sport) { poly(BLACK, [[2.98, 0.44], [3.1, 0.5], [3.04, 0.72], [2.95, 0.68]], 0.02); poly(BLACK, [[1.36, 0.42], [1.5, 0.46], [1.47, 0.56], [1.35, 0.54]], 0.015); }
    // the glass: one long shape with a pillar; seats and a wheel darkly behind it
    const back = g.c - (c.hatch ? 0.16 : 0.42), rb = g.r1 - (c.hatch ? 0.14 : 0.2), glass: Pt[] = [[g.a + 0.5, belt(g.a + 0.5) + 0.02], [rf + 0.1, top], [(rf + rb) / 2, top + 0.02], [rb, top - 0.01], [back, belt(back) + 0.05], [back - 0.12, belt(back) + 0.02]];
    line(c.trim === "chrome" ? CHROME : GLOSSB, 0.05, [...glass, glass[0]]);
    poly([fade(0, belt(2), 0, top, [0, "#1b2127"], [0.5, "#0e1216"], [1, "#0a0d10"]), 0, 1], glass, 0.03);
    C.save(); C.beginPath(); glass.forEach(([a, b], i) => (i ? C.lineTo(a, b) : C.moveTo(a, b))); C.clip(); C.fillStyle = "rgba(92,96,102,.42)";
    for (const s of c.sport || c.bed ? [d1 - 0.12] : [d1 - 0.1, d2 - 0.1]) { C.beginPath(); C.ellipse(s, belt(s) + 0.3, 0.07, 0.085, 0.2, 0, 7); C.fill(); C.beginPath(); C.ellipse(s - 0.02, belt(s) + 0.02, 0.13, 0.22, 0.15, 0, 7); C.fill(); }
    C.fillStyle = "rgba(180,205,225,.1)"; for (const s of [d1 - 0.55, d2 - 0.4]) { C.beginPath(); C.moveTo(s, 0.8); C.lineTo(s + 0.35, 1.8); C.lineTo(s + 0.52, 1.8); C.lineTo(s + 0.17, 0.8); C.fill(); } C.restore();
    poly(GLOSSB, [[d1 - 0.05, belt(d1)], [d1 + 0.02, top + 0.03], [d1 + 0.11, top + 0.03], [d1 + 0.06, belt(d1)]]);
    if (!c.sport && !c.bed) poly(GLOSSB, [[d2 - 0.03, belt(d2)], [d2 - (c.hatch ? 0.02 : 0.12), top + 0.02], [d2 + 0.03 - (c.hatch ? 0 : 0.1), top + 0.02], [d2 + 0.02, belt(d2)]]);
    // the lamps, wrapped round the corners, and the side markers
    poly(["#1b1e22", 0, 0.95], [[0, headY - headL], [0.3, headY - headL * 0.55], [0.46, headY + 0.035], [0, headY + 0.02]]); poly(["#f4f1e6", 0, 0.9, 0.75], [[0, headY - 0.01], [0.38, headY + 0.018], [0.42, headY + 0.03], [0, headY + 0.02]]);
    const ty = deck(L - 0.2) - 0.05; poly(["#7d0c10", 0, 0.95, 0.12], [[L, ty], [L - 0.36, ty + 0.005], [L - 0.24, ty - 0.13], [L, ty - 0.15]]); poly(["#e0231d", 0, 0.9, 0.6], [[L, ty - 0.02], [L - 0.28, ty - 0.018], [L - 0.26, ty - 0.045], [L, ty - 0.045]]);
    poly(["#c26a10", 0, 0.8], [[0.36, 0.5], [0.46, 0.5], [0.46, 0.525], [0.36, 0.525]]); poly(["#8d1216", 0, 0.8], [[L - 0.4, 0.5], [L - 0.3, 0.5], [L - 0.3, 0.525], [L - 0.4, 0.525]]);
  });
  view("top", () => {
    paintAll();
    if (c.livery === "police") poly(["#eceef0", 1, 0.93], [[g.r0, 0], [g.r1, 0], [g.r1, 1], [g.r0, 1]]);
    // the bonnet's gaps and folds, the cowl under the screen, the boot's edge
    gap([[0.2, 0.62 * w], [0.5, 0.79 * w], [g.a + 0.18, 0.86 * w]]); C.strokeStyle = "rgba(0,0,0,.12)"; C.lineWidth = 0.03; C.beginPath(); C.moveTo(0.25, 0.4 * w); C.lineTo(g.a, 0.6 * w); C.stroke(); C.strokeStyle = "rgba(255,255,255,.25)"; C.beginPath(); C.moveTo(0.25, 0.44 * w); C.lineTo(g.a, 0.64 * w); C.stroke();
    poly(BLACK, [[g.a - 0.09, 0], [g.a + 0.17, 0.86 * w], [g.a + 0.34, 0.86 * w], [g.a + 0.06, 0]]);
    if (c.sport) for (const s of [0.86, 0.94, 1.02]) poly(BLACK, [[s, 0.3 * w], [s + 0.05, 0.3 * w], [s + 0.09, 0.52 * w], [s + 0.04, 0.52 * w]]);
    // the screen: black edge, glass, the dash behind it, wipers
    const pane = (a: number, a2: number, r: number, r2: number, e: number): Pt[] => [[a, 0], [a2, w * 0.86 * e], [r2, w * 0.68 * e], [r, 0]];
    poly(GLOSSB, pane(g.a, g.a + 0.21, g.r0 + 0.03, g.r0 + 0.1, 0.95)); poly([fade(g.a, 0, g.r0, 0, [0, "#262c31"], [0.35, "#12171b"], [1, "#0b0f12"]), 0, 1], pane(g.a + 0.07, g.a + 0.26, g.r0 - 0.03, g.r0 + 0.03, 0.88));
    line(BLACK, 0.018, [[g.a + 0.08, 0.05], [g.a + 0.2, 0.6 * w]]);
    if (!c.hatch && !c.bed) { poly(GLOSSB, pane(g.c, g.c - 0.18, g.r1 - 0.03, g.r1 - 0.09, 0.95)); poly(["#0d1114", 0, 1], pane(g.c - 0.06, g.c - 0.22, g.r1 + 0.03, g.r1 - 0.02, 0.88)); C.strokeStyle = "rgba(150,110,80,.35)"; C.lineWidth = 0.004; for (let i = 1; i < 9; i++) { const s = g.r1 + 0.05 + (i / 9) * (g.c - g.r1 - 0.14); C.beginPath(); C.moveTo(s, 0); C.lineTo(s - 0.05, 0.58 * w); C.stroke(); } gap([[g.c + 0.05, 0], [g.c + 0.03, 0.72 * w], [L - 0.12, 0.76 * w]]); }
    // the roof: a dark sunroof on some, two seams
    if (c.trim === "chrome" && !c.bed) poly(GLOSSB, [[g.r0 + 0.2, 0], [g.r0 + 0.2, 0.44 * w], [g.r0 + 0.85, 0.44 * w], [g.r0 + 0.85, 0]]);
    line(["rgba(0,0,0,.35)", 1, 0.5], 0.012, [[g.r0 + 0.16, 0.615 * w], [g.r1 - 0.12, 0.615 * w]]);
    if (c.bed) { poly(BLACK, [[2.98, 0], [2.98, 0.8 * w], [L - 0.14, 0.8 * w], [L - 0.14, 0]]); for (let i = 1; i < 5; i++) line(["#26282c", 0, 0.3], 0.012, [[2.98 + i * 0.3, 0], [2.98 + i * 0.3, 0.8 * w]]); }
  });
  view("front", () => {
    paintAll(); const y0 = low(0), hy = headY, gt = hy - 0.02, gb = Math.max(y0 + 0.17, gt - c.face[1]), gw = c.face[0] * w;
    shade(fade(0, y0, 0, y0 + 0.3, [0, "rgba(15,14,13,.5)"], [1, "rgba(15,14,13,0)"]), 0, 0, 1, 0.6);
    // the grille: bars in a bright (or black) frame; the intake and lip below; the lamps
    line(c.trim === "chrome" ? CHROME : GLOSSB, 0.03, [[0, gt], [gw, gt], [gw - 0.07, gb], [0, gb]]); poly(["#0b0c0e", 0, 0.35], [[0, gt], [gw, gt], [gw - 0.07, gb], [0, gb]]);
    for (let y = gb + 0.03; y < gt - 0.01; y += 0.038) line(c.trim === "chrome" ? ["#7d838a", 0, 0.85] : ["#2b2e33", 0, 0.6], 0.011, [[0, y], [gw - 0.02 - (0.07 * (gt - y)) / (gt - gb), y]]);
    poly(BLACK, [[0, y0 - 0.05], [w, y0 - 0.05], [w, y0 + 0.05], [0.66 * w, y0 + 0.14], [0, y0 + 0.14]]); line(["#2c2f34", 0, 0.4], 0.01, [[0, y0 + 0.09], [0.62 * w, y0 + 0.09]]);
    poly(["#15171a", 0, 0.95], [[gw + 0.03, hy - headL * 0.72], [0.95 * w, hy - headL], [0.95 * w, hy + 0.02], [gw + 0.03, hy - 0.015]], 0.02);
    for (const x of [0.63, 0.77]) { disc(["#4a5056", 0, 0.95], x * w, hy - headL * 0.5, 0.043); disc(["#dfe6ea", 0, 1, 0.5], x * w, hy - headL * 0.5, 0.03); disc(["#ffffff", 0, 1, 0.9], x * w, hy - headL * 0.5, 0.014); }
    line(["#fbf8ee", 0, 0.9, 0.9], 0.016, [[gw + 0.05, hy - 0.026], [0.95 * w, hy + 0.004]]);
    if (c.sport) { poly(BLACK, [[0, y0 + 0.08], [0.62 * w, y0 + 0.08], [0.56 * w, y0 + 0.2], [0, y0 + 0.2]]); for (let y = y0 + 0.1; y < y0 + 0.2; y += 0.025) line(["#25282c", 0, 0.6], 0.007, [[0, y], [0.58 * w, y]]); }
    poly(BLACK, [[0.68 * w, y0 + 0.1], [0.86 * w, y0 + 0.13], [0.86 * w, y0 + 0.23], [0.72 * w, y0 + 0.2]], 0.015); disc(["#d8dde0", 0, 0.95, 0.2], 0.79 * w, y0 + 0.165, 0.026);
    gap([[0, hy + 0.035], [0.6 * w, hy + 0.035]]);
  });
  view("back", () => {
    paintAll(); const y0 = low(L), ty = deck(L - 0.2) - 0.05, by = y0 + (ty - y0) * 0.42;
    shade(fade(0, y0, 0, y0 + 0.3, [0, "rgba(15,14,13,.5)"], [1, "rgba(15,14,13,0)"]), 0, 0, 1, 0.65);
    if (c.hatch || c.bed) { const f = c.hatch ? deck(g.c) + 0.03 : deck(g.c) + 0.04; line(GLOSSB, 0.04, [[0, top + 0.02], [0.62 * w, top], [0.76 * w, f], [0, f]]); poly(["#0d1114", 0, 1], [[0, top + 0.02], [0.61 * w, top], [0.75 * w, f], [0, f]]); if (c.hatch) { line(BLACK, 0.016, [[0, f + 0.03], [0.4 * w, f + 0.06]]); poly(["#a01216", 0, 0.9, 0.4], [[0, c.H - 0.062], [0.16, c.H - 0.062], [0.16, c.H - 0.04], [0, c.H - 0.04]]); } }
    // the lamps, with a lit line and a bar between them; the boot's gap; the plate's hollow; the lower valance and the pipes
    const tall = c.hatch || c.bed ? 0.26 : 0.15, inn = c.bed ? 0.8 : 0.42;
    poly(["#70090d", 0, 0.95, 0.1], [[inn * w, ty], [w, ty + 0.01], [w, ty - tall], [(inn + 0.1) * w, ty - tall * 0.8]], 0.02); line(["#ef2a20", 0, 0.9, 0.7], 0.022, [[(inn + 0.05) * w, ty - 0.03], [0.97 * w, ty - 0.03], [0.97 * w, ty - tall * 0.8]]); poly(["#e8e6df", 0, 0.9], [[(inn + 0.16) * w, ty - tall * 0.52], [0.84 * w, ty - tall * 0.55], [0.84 * w, ty - tall * 0.75], [(inn + 0.18) * w, ty - tall * 0.72]]);
    if (!c.bed) line(c.trim === "chrome" ? CHROME : ["#5a0c10", 0, 0.9, 0.25], 0.018, [[0, ty - 0.03], [inn * w, ty - 0.03]]);
    gap([[0, by - 0.005], [0.7 * w, by - 0.005], [0.78 * w, ty - tall]]); poly(["rgba(0,0,0,.35)", 1, 0.4], [[0, by + 0.02], [0.24, by + 0.02], [0.22, by + 0.23], [0, by + 0.23]], 0.02);
    poly(BLACK, [[0, y0 - 0.05], [w, y0 - 0.05], [w, y0 + 0.05], [0.7 * w, y0 + 0.13], [0, y0 + 0.13]]); for (const x of [0.62]) { disc(CHROME, x * w, y0 + 0.06, 0.055, 0.032); disc(["#050506", 0, 0.2], x * w, y0 + 0.06, 0.042, 0.021); }
    poly(["#a5161a", 0, 0.8], [[0.72 * w, y0 + 0.17], [0.88 * w, y0 + 0.17], [0.88 * w, y0 + 0.195], [0.72 * w, y0 + 0.195]]);
  });
  // the wheel, the plate, the cab's sign, the swatches (in canvas pixels)
  for (const [x, s] of [[C, k], [M, k / 2]] as const) x.setTransform(s, 0, 0, s, 0, 0);
  const cx = V.wheel[0] + WHEEL / 2, cy = V.wheel[1] + WHEEL / 2, R = WHEEL / 2 - 2, alloy: Look = c.trim === "chrome" ? ["#c3c8cd", 0, 0.8] : c.livery === "police" ? ["#8d9298", 0, 0.55] : ["#a9aeb4", 0, 0.78];
  disc(["#17181a", 0, 0.12], cx, cy, R + 2); C.strokeStyle = "rgba(255,255,255,.07)"; C.lineWidth = 2; for (const r of [0.78, 0.9]) { C.beginPath(); C.arc(cx, cy, R * r, 0, 7); C.stroke(); }
  disc(alloy, cx, cy, R * 0.7); disc(["#0b0c0d", 0, 0.2], cx, cy, R * 0.63); disc(["#5d6166", 0, 0.6], cx, cy, R * 0.44); disc(["#17181a", 0, 0.3], cx, cy, R * 0.22);
  if (c.sport) both((x, f) => { x.strokeStyle = f(["#a5211c", 0, 0.7]); x.lineWidth = R * 0.13; x.beginPath(); x.arc(cx, cy, R * 0.47, -0.5, 0.6); x.stroke(); });
  for (let i = 0; i < c.spokes; i++) for (const o of c.spokes < 7 ? [-0.13, 0.13] : [0]) { const a = (i / c.spokes) * Math.PI * 2 - Math.PI / 2, b = a + o, e = 0.055 + 0.25 / c.spokes / 2.4, at = (r: number, q: number): Pt => [cx + Math.cos(q) * R * r, cy + Math.sin(q) * R * r]; poly([fade(...at(0.1, b), ...at(0.66, b), [0, "#8c9196"], [1, alloy[0] as string]), 0, alloy[2]], [at(0.12, a - 0.5), at(0.66, b - e), at(0.66, b + e), at(0.12, a + 0.5)]); }
  disc(alloy, cx, cy, R * 0.17); disc(["#2a2d31", 0, 0.7], cx, cy, R * 0.085); for (let i = 0; i < 5; i++) disc(["#34373b", 0, 0.5], cx + Math.cos(i * 1.2566) * R * 0.127, cy + Math.sin(i * 1.2566) * R * 0.127, R * 0.018);
  const text = (t: string, x: number, y: number, size: number, col: string) => { C.fillStyle = col; C.font = `700 ${size}px Arial, sans-serif`; C.textAlign = "center"; C.textBaseline = "middle"; C.fillText(t, x, y); };
  const rect = (l: Look, a: number, b: number, d: number, e: number) => both((x, f) => { x.fillStyle = f(l); x.fillRect(a, b, d, e); });
  rect(["#eef0ee", 0, 0.45], V.plate[0], V.plate[1], 128, 64); C.fillStyle = "#a83a2c"; C.fillRect(V.plate[0], V.plate[1], 128, 9); text("JRN 408", V.plate[0] + 64, V.plate[1] + 37, 27, "#1d2430");
  rect(["#ffe7a6", 0, 0.5, 0.35], V.sign[0], V.sign[1], 128, 64); text("TAXI", V.sign[0] + 64, V.sign[1] + 34, 40, "#17181a");
  for (const [n, l] of [["black", BLACK], ["paint", c.livery === "taxi" ? ["#e2a514", 1, 0.93] : c.livery === "police" ? ["#16181c", 1, 0.93] : PAINT], ["chrome", CHROME], ["glass", ["#1a2024", 0, 1]]] as [keyof typeof SW, Look][]) rect(l, SW[n][0] - 14, SW[n][1] - 12, 28, 24);
  return [cv, mk];
}

/** How dark it is (0 day, 1 night): the lamps of the cars out on the road burn brighter, the parked ones' go out. */
export const NIGHT = { value: 0 };
/** Added to an instance's colour: its lamps are on (someone is driving it). */
export const LAMPS_ON = 2;
/** The cars' material: the drawn picture, with the car's own colour where the mask says paint; gloss, metal and light from the mask. */
function carMaterial(c: Spec): THREE.Material {
  const hi = isHigh(qualityNow), base = { roughness: 0.4, metalness: 0.2 }, mat = hi ? new THREE.MeshPhysicalMaterial({ ...base, clearcoat: 1, clearcoatRoughness: 0.1 }) : new THREE.MeshStandardMaterial(base);
  if (typeof document === "undefined") return mat;
  const [a, b] = drawCar(c, qualityNow === "lite" ? 512 : 1024).map((cv, i) => { const t = new THREE.CanvasTexture(cv); t.flipY = false; t.anisotropy = 4; if (!i) t.colorSpace = THREE.SRGBColorSpace; return t; });
  mat.map = a; mat.userData.mask = b;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.carMask = { value: b }; sh.uniforms.night = NIGHT;
    sh.fragmentShader = "uniform sampler2D carMask; uniform float night;\n" + sh.fragmentShader
      .replace("#include <color_fragment>", `vec3 mk = texture2D( carMask, vMapUv ).rgb; float lampsOn = 0.0;
#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
  lampsOn = step( 1.5, vColor.b ); vec3 own = vColor - 2.0 * lampsOn;
  diffuseColor.rgb *= mix( vec3( 1.0 ), own * 0.92, mk.r );
  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.12 + own, 1.0 - step( 0.005, max( own.r, max( own.g, own.b ) ) ) ); // CHARRED: scorched all over
#endif`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix( 0.95, 0.07, mk.g ) + mk.r * 0.07;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = mix( smoothstep( 0.4, 0.95, mk.g ) * 0.65, 0.3, mk.r );")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * mk.b * mix( 1.5, mix( 0.05, 7.0, lampsOn ), night );")
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n  material.clearcoat *= smoothstep( 0.55, 0.8, mk.g );\n#endif");
  };
  mat.customProgramCacheKey = () => `auto-${hi}`;
  return mat;
}

/** A finished car (see CarModel): the body and wheels together for the traffic, apart for the car you drive. */
export function makeCar(name: string): CarModel {
  const { body, wheel, hubs } = carShape(name, qualityNow === "lite"), right = wheel.clone().rotateY(Math.PI);
  const wheels = hubs.map(({ hub, front }) => ({ geo: wheel, hub, front })); // (always a left wheel: who draws it turns the right pair round)
  const instanced = mergeGeometries([body, ...wheels.map((q) => (q.hub.x < 0 ? wheel : right).clone().translate(q.hub.x, q.hub.y, q.hub.z))])!; instanced.computeBoundingSphere();
  return { instanced, body, wheels, material: carMaterial(SPECS[name]), textured: true, paintable: !SPECS[name].livery, lamps: true };
}
export const AUTOS = Object.keys(SPECS);
