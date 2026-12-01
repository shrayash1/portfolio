// A small round map in the corner: the chapter's streets (drawn once), dots for the places that matter, the player's
// arrow. North-up, the whole area at once (no panning). A plain 2D canvas, redrawn ten times a second.

export interface MinimapSpec {
  extent: number; // half size of the square shown (m), centred on (0, 0)
  roads: { x0: number; z0: number; x1: number; z1: number; w: number }[]; // street strips (axis-aligned rectangles by corners, w unused when the rect has area)
  blocks?: { x0: number; z0: number; x1: number; z1: number; color: string }[]; // filled areas (parks, campus)
  dots(): { x: number; z: number; color: string }[]; // live: what is still to find
  view?: number; // half size of the window shown round the player (m): a zoomed view of a bigger world; default the whole extent
  badge?(): { text: string; blink: boolean } | null; // a line over the map (the wanted stars; blinking while they search)
  landmarks?: { x: number; z: number; label: string }[]; // named places, on the full map
  legend?: { label: string; color: string }[]; // what the dots mean, on the full map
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
  g.fillStyle = "#2c3a2a"; g.fillRect(0, 0, size, size);
  for (const b of spec.blocks ?? []) { const [a, c] = [M(b.x0, b.z0), M(b.x1, b.z1)]; g.fillStyle = b.color; g.fillRect(a[0], a[1], c[0] - a[0], c[1] - a[1]); }
  g.fillStyle = "#c9c2b4";
  for (const r of spec.roads) { const [a, c] = [M(r.x0, r.z0), M(r.x1, r.z1)]; g.fillRect(a[0], a[1], Math.max(2, c[0] - a[0]), Math.max(2, c[1] - a[1])); }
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
    const g = this.base.getContext("2d");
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
    g.drawImage(this.base, ox, oy);
    if (this.spec.cones) drawCones(g, this.spec.cones(), (cx, cz) => { const [mx, my] = toMap(cx, cz, this.spec.extent, bs); return [mx + ox, my + oy]; });
    for (const d of this.spec.dots()) { const [px, py] = toMap(d.x, d.z, this.spec.extent, bs); g.fillStyle = d.color; g.beginPath(); g.arc(px + ox, py + oy, s * 0.03, 0, Math.PI * 2); g.fill(); }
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
