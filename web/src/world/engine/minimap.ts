// A small round map in the corner: the chapter's streets (drawn once), dots for the places that matter, the player's
// arrow. North-up, the whole area at once (no panning). A plain 2D canvas, redrawn ten times a second.

/** Our own simple glyphs on a 24 x 24 grid (filled, even-odd), drawn white on a colour chip: map dots and the legend share them. */
export const ICONS = {
  job: "M3 7h18v12H3z M9 4h6v3h-1.5V5.5h-3V7H9z", arcade: "M12 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6z M11 8h2v6h-2z M4 14h16v6H4z",
  hideout: "M12 6C7 6 3 12 3 12s4 6 9 6 9-6 9-6-4-6-9-6zm0 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6z M5 3.5L6.5 2l14 18-1.5 1.5z",
  police: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z", person: "M12 4a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z M5 21c0-5 3-8 7-8s7 3 7 8z",
  bag: "M5 8h14l1 13H4z M9 8V7a3 3 0 0 1 6 0v1h-1.5V7a1.5 1.5 0 0 0-3 0v1z", wrench: "M20 6l-3.5 3.5-2.5-.5-.5-2.5L17 3a5 5 0 0 0-6.5 6.3L3.5 16.3a2 2 0 0 0 2.8 2.8l7-7A5 5 0 0 0 20 6z",
  flag: "M5 3h2v18H5z M7 4h12l-3 4.5 3 4.5H7z", car: "M4 13l2-5h12l2 5v5h-3v-2H7v2H4z", cup: "M4 7h13v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z M17 9h2a2 2 0 0 1 0 5h-2v-1.5h2a.5.5 0 0 0 0-2h-2z",
  fuel: "M5 3h9v17H5z M7 5h5v4H7z M16 9l3 3v6a1 1 0 0 0 2 0v-7l-3-3z", polaroid: "M4 3h16v18H4z M6.5 5.5h11v10h-11z",
  ball: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M11.3 3h1.4v18h-1.4z M3 11.3h18v1.4H3z", chequered: "M5 3h2v18H5z M7 4h4v3H7z M15 4h4v3h-4z M11 7h4v3h-4z M7 10h4v3H7z M15 10h4v3h-4z",
  ramp: "M3 19l18-9v9z", star: "M12 3l2.7 6 6.3.6-4.8 4.2 1.5 6.2L12 16.8 6.3 20l1.5-6.2L3 9.6 9.3 9z",
} as const;
export type IconKey = keyof typeof ICONS;
const paths: Partial<Record<IconKey, Path2D>> = {};

/** A colour chip with its white glyph, centred at (cx, cy), radius r (canvas px). Drawn upright whatever the map does. */
export function drawIcon(g: CanvasRenderingContext2D, icon: IconKey | undefined, cx: number, cy: number, r: number, color: string) {
  g.fillStyle = color; g.strokeStyle = "#1a1410"; g.lineWidth = Math.max(1, r * 0.18); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill(); g.stroke();
  if (!icon || typeof Path2D === "undefined") return;
  const k = (r * 1.45) / 24; // the glyph fills ~72% of the chip
  g.save(); g.translate(cx - 12 * k, cy - 12 * k); g.scale(k, k); g.fillStyle = "#fff"; g.fill((paths[icon] ??= new Path2D(ICONS[icon])), "evenodd"); g.restore();
}

export interface MinimapSpec {
  extent: number; // half size of the square shown (m), centred on (0, 0)
  roads: { x0: number; z0: number; x1: number; z1: number; w: number }[]; // street strips (axis-aligned rectangles by corners, w unused when the rect has area)
  blocks?: { x0: number; z0: number; x1: number; z1: number; color: string }[]; // filled areas (parks, campus)
  water?: { x: number; z: number; rx: number; rz: number }; // a lake, over the roads and blocks
  ring?: { pts: [number, number][]; w: number }; // a bending road round it all (closed)
  edge?: { land: [number, number][]; bay: [number, number][] }; // where the land you can walk ends: woods beyond, and water
  buildings?: [x0: number, z0: number, x1: number, z1: number][]; // their roofs
  dots(): { x: number; z: number; color: string; icon?: IconKey }[]; // live: what is still to find
  view?: number; // half size of the window shown round the player (m): a zoomed view of a bigger world; default the whole extent
  badge?(): { text: string; blink: boolean } | null; // a line over the map (the wanted stars; blinking while they search)
  landmarks?: { x: number; z: number; label: string }[]; // named places, on the full map
  legend?: { label: string; color: string; icon?: IconKey }[]; // what the dots mean, on the full map
  cones?(): { pts: [number, number][]; seeing: boolean }[]; // the police's view cones (fans of points), while wanted
  todo?(): { label: string; done?: string }[]; // the full map's "Things to do" (a free-roam world): each with its tally so far
}

/** Draws the cones as faint red wedges (brighter where one sees you) with M mapping world (x, z) to the canvas. */
export function drawCones(g: CanvasRenderingContext2D, cones: { pts: [number, number][]; seeing: boolean }[], M: (x: number, z: number) => [number, number]) {
  for (const c of cones) { g.fillStyle = c.seeing ? "rgba(255,40,40,.45)" : "rgba(255,60,60,.22)"; g.beginPath(); c.pts.forEach(([x, z], i) => { const [px, py] = M(x, z); if (i) g.lineTo(px, py); else g.moveTo(px, py); }); g.closePath(); g.fill(); }
}

/** World (x, z) to canvas px on a size × size map showing ±extent. Pure. */
export const toMap = (x: number, z: number, extent: number, size: number): [number, number] => [((x + extent) / (2 * extent)) * size, ((z + extent) / (2 * extent)) * size];

/** The map's on-screen size: smaller on touch screens (it sits under the pause button, clear of the joystick and the buttons). */
export const minimapSize = () => (typeof matchMedia === "function" && matchMedia("(hover: none)").matches ? 116 : 160);

/** Draws the whole world's map (ground, areas, roads) onto a size × size canvas context. */
export function drawWorld(g: CanvasRenderingContext2D, spec: MinimapSpec, size: number) {
  const M = (x: number, z: number) => toMap(x, z, spec.extent, size);
  const trace = (pts: [number, number][]) => { g.beginPath(); for (const p of pts) g.lineTo(...M(...p)); g.closePath(); };
  g.fillStyle = "#2c3a2a"; g.fillRect(0, 0, size, size);
  if (spec.edge) { // the woods in autumn, seen from above; the town's land over them
    let q = 5; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, m = size / (spec.extent * 2);
    g.fillStyle = "#1b2a1c"; g.fillRect(0, 0, size, size);
    for (let i = 0; i < 2600; i++) { g.fillStyle = ["#24381f", "#2d4425", "#5a4a22", "#6b3a1e", "#1f3320"][i % 5]; g.beginPath(); g.arc(rnd() * size, rnd() * size, (1.6 + rnd() * 2.6) * m, 0, 7); g.fill(); }
    trace(spec.edge.bay); g.fillStyle = "#4b86a6"; g.fill(); g.strokeStyle = "#d9c79a"; g.lineWidth = 4 * m; g.stroke();
    trace(spec.edge.land); g.fillStyle = "#34462f"; g.fill();
  }
  for (const b of spec.blocks ?? []) { const [a, c] = [M(b.x0, b.z0), M(b.x1, b.z1)]; g.fillStyle = b.color; g.fillRect(a[0], a[1], c[0] - a[0], c[1] - a[1]); }
  g.fillStyle = "#c9c2b4";
  for (const r of spec.roads) { const [a, c] = [M(r.x0, r.z0), M(r.x1, r.z1)]; g.fillRect(a[0], a[1], Math.max(2, c[0] - a[0]), Math.max(2, c[1] - a[1])); }
  const u = size / (spec.extent * 2); // px per metre
  if (spec.ring) { trace(spec.ring.pts); g.strokeStyle = "#c9c2b4"; g.lineWidth = spec.ring.w * u; g.lineJoin = "round"; g.stroke(); }
  if (spec.water) { const w = spec.water, [px, py] = M(w.x, w.z); g.fillStyle = "#4b86a6"; g.strokeStyle = "#d9c79a"; g.lineWidth = u * 1.6; g.beginPath(); g.ellipse(px, py, w.rx * u, w.rz * u, 0, 0, Math.PI * 2); g.stroke(); g.fill(); }
  for (const [x0, z0, x1, z1] of spec.buildings ?? []) { const [px, py] = M(x0, z0), w = (x1 - x0) * u, h = (z1 - z0) * u; g.fillStyle = "rgba(10,8,12,.35)"; g.fillRect(px + u, py + u, w, h); g.fillStyle = "#8d7f74"; g.fillRect(px, py, w, h); g.fillStyle = "rgba(255,240,214,.22)"; g.fillRect(px, py, w, Math.max(1, u * 0.8)); } // each roof, its shadow, a lit edge
}

export class Minimap {
  readonly el: HTMLDivElement; readonly canvas: HTMLCanvasElement; private base: HTMLCanvasElement; private since = 1; private size = 0; private zoom = 1; private css = 0;
  /** css: the map's size on screen (px; default 160, 116 on touch screens, following the screen); the canvas has that × devicePixelRatio pixels. */
  constructor(host: HTMLElement, private spec: MinimapSpec, private fixed?: number, onTap?: () => void) {
    this.el = document.createElement("div"); this.el.className = "minimap"; this.el.hidden = true; // until the first frame on foot
    if (onTap) { this.el.setAttribute("role", "button"); this.el.setAttribute("aria-label", "Open the map"); this.el.tabIndex = -1; this.el.addEventListener("click", onTap); } // a tap opens the full map
    else this.el.setAttribute("aria-hidden", "true");
    this.canvas = document.createElement("canvas"); this.el.append(this.canvas);
    this.base = document.createElement("canvas");
    this.zoom = spec.extent / (spec.view ?? spec.extent);
    this.fit(fixed ?? minimapSize());
    host.append(this.el);
  }

  /** Sizes the map (css px) and redraws its base. */
  private fit(css: number) {
    const dpr = Math.min(3, Math.max(1, (typeof devicePixelRatio === "number" && devicePixelRatio) || 1)), size = (this.size = Math.round(css * dpr));
    this.css = css;
    this.el.style.width = this.el.style.height = `${css}px`;
    this.canvas.width = this.canvas.height = size;
    this.base.width = this.base.height = Math.round(size * this.zoom);
    const g = this.base.getContext("2d", { willReadFrequently: true });
    if (g) drawWorld(g, this.spec, this.base.width);
  }

  update(dt: number, x: number, z: number, yaw: number, visible: boolean) {
    this.el.hidden = !visible;
    if (!visible || (this.since += dt) < 0.1) return;
    if (!this.fixed && minimapSize() !== this.css) this.fit(minimapSize()); // a phone turned, or a window resized past the breakpoint
    this.since = 0;
    const g = this.canvas.getContext("2d"), s = this.size;
    if (!g) return;
    g.clearRect(0, 0, s, s);
    g.save(); g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 1, 0, Math.PI * 2); g.clip();
    // the window round the player: the world map at zoom, shifted so the player sits in the middle (whole map: no shift)
    const bs = s * this.zoom, [wx, wy] = toMap(x, z, this.spec.extent, bs), ox = this.zoom > 1 ? s / 2 - wx : 0, oy = this.zoom > 1 ? s / 2 - wy : 0;
    if (this.spec.edge) { g.fillStyle = x + z > 0 && x > 0 ? "#4b86a6" : "#1b2a1c"; g.fillRect(0, 0, s, s); } // past the map's own edge: more water, or more woods
    g.drawImage(this.base, ox, oy);
    if (this.spec.cones) drawCones(g, this.spec.cones(), (cx, cz) => { const [mx, my] = toMap(cx, cz, this.spec.extent, bs); return [mx + ox, my + oy]; });
    for (const d of this.spec.dots()) { const [px, py] = toMap(d.x, d.z, this.spec.extent, bs); drawIcon(g, d.icon, px + ox, py + oy, s * 0.058, d.color); }
    const b = this.spec.badge?.();
    if (b && (!b.blink || Math.floor(performance.now() / 400) % 2)) { g.fillStyle = "#ffd23f"; g.font = `700 ${Math.round(s * 0.11)}px Arial`; g.textAlign = "center"; g.fillText(b.text, s / 2, s * 0.2); }
    const [px, py] = [wx + ox, wy + oy];
    g.translate(px, py); g.rotate(-yaw); // yaw 0 faces -z: up on the map
    g.fillStyle = "#fff6e6"; g.strokeStyle = "#1a1410"; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, -s * 0.055); g.lineTo(s * 0.035, s * 0.04); g.lineTo(0, s * 0.02); g.lineTo(-s * 0.035, s * 0.04); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }

  hide() { this.el.hidden = true; }
  dispose() { this.el.remove(); }
}
