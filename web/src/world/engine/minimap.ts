// A small round map in the corner: the chapter's streets (drawn once), dots for the places that matter, the player's
// arrow. North-up, the whole area at once (no panning). A plain 2D canvas, redrawn ten times a second.

export interface MinimapSpec {
  extent: number; // half size of the square shown (m), centred on (0, 0)
  roads: { x0: number; z0: number; x1: number; z1: number; w: number }[]; // street strips (axis-aligned rectangles by corners, w unused when the rect has area)
  blocks?: { x0: number; z0: number; x1: number; z1: number; color: string }[]; // filled areas (parks, campus)
  dots(): { x: number; z: number; color: string }[]; // live: what is still to find
}

/** World (x, z) to canvas px on a size × size map showing ±extent. Pure. */
export const toMap = (x: number, z: number, extent: number, size: number): [number, number] => [((x + extent) / (2 * extent)) * size, ((z + extent) / (2 * extent)) * size];

export class Minimap {
  private el: HTMLCanvasElement; private base: HTMLCanvasElement; private since = 1;
  constructor(host: HTMLElement, private spec: MinimapSpec, private size = 160) {
    this.el = document.createElement("canvas"); this.el.className = "minimap"; this.el.width = this.el.height = size;
    this.el.setAttribute("aria-hidden", "true");
    this.base = document.createElement("canvas"); this.base.width = this.base.height = size;
    const g = this.base.getContext("2d");
    if (g) {
      const M = (x: number, z: number) => toMap(x, z, spec.extent, size);
      g.fillStyle = "#2c3a2a"; g.fillRect(0, 0, size, size);
      for (const b of spec.blocks ?? []) { const [a, c] = [M(b.x0, b.z0), M(b.x1, b.z1)]; g.fillStyle = b.color; g.fillRect(a[0], a[1], c[0] - a[0], c[1] - a[1]); }
      g.fillStyle = "#c9c2b4";
      for (const r of spec.roads) { const [a, c] = [M(r.x0, r.z0), M(r.x1, r.z1)]; g.fillRect(a[0], a[1], Math.max(2, c[0] - a[0]), Math.max(2, c[1] - a[1])); }
    }
    host.append(this.el);
  }

  update(dt: number, x: number, z: number, yaw: number, visible: boolean) {
    this.el.hidden = !visible;
    if (!visible || (this.since += dt) < 0.1) return;
    this.since = 0;
    const g = this.el.getContext("2d"), s = this.size;
    if (!g) return;
    g.clearRect(0, 0, s, s);
    g.save(); g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 1, 0, Math.PI * 2); g.clip();
    g.drawImage(this.base, 0, 0);
    for (const d of this.spec.dots()) { const [px, py] = toMap(d.x, d.z, this.spec.extent, s); g.fillStyle = d.color; g.beginPath(); g.arc(px, py, s * 0.03, 0, Math.PI * 2); g.fill(); }
    const [px, py] = toMap(x, z, this.spec.extent, s);
    g.translate(px, py); g.rotate(-yaw); // yaw 0 faces -z: up on the map
    g.fillStyle = "#fff6e6"; g.strokeStyle = "#1a1410"; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, -s * 0.055); g.lineTo(s * 0.035, s * 0.04); g.lineTo(0, s * 0.02); g.lineTo(-s * 0.035, s * 0.04); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }

  dispose() { this.el.remove(); }
}
