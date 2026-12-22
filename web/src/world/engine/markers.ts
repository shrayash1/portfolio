import * as THREE from "three";
import type { Objectives } from "../story/objectives";
import type { Objective } from "../story/types";

// Where to go next: a glowing marker over the current objective's target, its distance in metres, and an arrow at the
// screen's edge when the target is off screen or behind you. The maths is pure (tested); Waypoint draws it.

export const MARKER_NEAR = 2.5; // closer than this, the interact prompt takes over
type Vec3 = [number, number, number];

/** The point to mark: the active objective's target (or the chapter's override for it); for a group, the nearest
 *  member not yet done. Null when there is nothing left to do. */
export function pickTarget(o: Objectives, list: Objective[], resolve: (t: Objective["target"]) => THREE.Vector3 | null, player: THREE.Vector3, override?: (id: string) => Vec3 | null | undefined): THREE.Vector3 | null {
  const a = o.active();
  if (!a) return null;
  const forced = override?.(a.id);
  if (forced) return new THREE.Vector3(...forced);
  const members = a.group ? list.filter((m) => m.group === a.group && !o.isDone(m.id)) : [a];
  let best: THREE.Vector3 | null = null, bd = Infinity;
  for (const m of members) {
    const p = resolve(m.target);
    if (!p) continue;
    const d = Math.hypot(p.x - player.x, p.z - player.z);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

/** The marker shows only when it helps: on, not in a cutscene/card/dialogue/mini game, and not right at the target. */
export const markerShown = (s: { dist: number; busy: boolean; enabled: boolean }) => s.enabled && !s.busy && s.dist > MARKER_NEAR;

/** Where a target at normalised device coords (nx, ny) sits on a w × h screen: its own spot if on screen; otherwise a
 *  point on the border of the screen inset by the HUD margins, in its direction from the centre (mirrored when it is
 *  behind the camera), with the angle the arrow points (screen space, y down). */
export function edgePoint(nx: number, ny: number, behind: boolean, w: number, h: number, m: { top: number; right: number; bottom: number; left: number }) {
  if (!behind && Math.abs(nx) <= 1 && Math.abs(ny) <= 1) return { onScreen: true, x: ((nx + 1) / 2) * w, y: ((1 - ny) / 2) * h, angle: 0 };
  let dx = behind ? -nx : nx, dy = -(behind ? -ny : ny);
  if (Math.hypot(dx, dy) < 1e-6) { dx = 0; dy = 1; } // dead behind: point down
  const x0 = m.left, x1 = w - m.right, y0 = m.top, y1 = h - m.bottom;
  const cx = THREE.MathUtils.clamp(w / 2, x0, x1), cy = THREE.MathUtils.clamp(h / 2, y0, y1);
  const tx = dx > 0 ? (x1 - cx) / dx : dx < 0 ? (x0 - cx) / dx : Infinity, ty = dy > 0 ? (y1 - cy) / dy : dy < 0 ? (y0 - cy) / dy : Infinity;
  const t = Math.min(tx, ty);
  return { onScreen: false, x: THREE.MathUtils.clamp(cx + dx * t, x0, x1), y: THREE.MathUtils.clamp(cy + dy * t, y0, y1), angle: Math.atan2(dy, dx) };
}

/** The marker: a glowing chevron sprite in the world (always on top), a distance label and an edge arrow in the DOM. */
export class Waypoint {
  private sprite: THREE.Sprite; private beam: THREE.Mesh;
  private label: HTMLDivElement; private arrow: HTMLDivElement;
  private v = new THREE.Vector3(); private c = new THREE.Vector3();
  private at = new THREE.Vector3(NaN); private roofed = false; // a target under a ceiling gets a fainter shaft
  constructor(scene: THREE.Scene, private host: HTMLElement, private roofs: THREE.Box3[] = []) {
    const cv = document.createElement("canvas"); cv.width = cv.height = 128;
    const g = cv.getContext("2d");
    if (g) {
      const glow = g.createRadialGradient(64, 56, 4, 64, 56, 60); glow.addColorStop(0, "rgba(255,179,71,.55)"); glow.addColorStop(1, "rgba(255,179,71,0)");
      g.fillStyle = glow; g.fillRect(0, 0, 128, 128);
      g.fillStyle = "#ffb347"; g.strokeStyle = "#fff6e6"; g.lineWidth = 5; g.lineJoin = "round";
      g.beginPath(); g.moveTo(64, 22); g.lineTo(94, 52); g.lineTo(64, 104); g.lineTo(34, 52); g.closePath(); g.fill(); g.stroke(); // a diamond, pointing down at the spot
    }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, toneMapped: false }));
    this.sprite.renderOrder = 999; this.sprite.visible = false; scene.add(this.sprite);
    const bg = new THREE.CylinderGeometry(0.1, 0.3, 4.6, 14, 6, true).translate(0, 2.3, 0), bp = bg.getAttribute("position"), bc = new Float32Array(bp.count * 3); // a shaft of light on the spot, fading upward
    for (let i = 0; i < bp.count; i++) { const k = (1 - bp.getY(i) / 4.6) ** 2; bc.set([1 * k, 0.72 * k, 0.32 * k], i * 3); }
    bg.setAttribute("color", new THREE.BufferAttribute(bc, 3));
    this.beam = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.beam.visible = false; scene.add(this.beam);
    this.label = document.createElement("div"); this.label.className = "wp-label"; this.label.hidden = true;
    this.arrow = document.createElement("div"); this.arrow.className = "wp-arrow"; this.arrow.hidden = true; this.arrow.innerHTML = "<i></i><b></b>";
    host.append(this.label, this.arrow);
  }

  update(target: THREE.Vector3 | null, player: THREE.Vector3, camera: THREE.Camera, t: number, busy: boolean, enabled: boolean) {
    const dist = target ? Math.hypot(target.x - player.x, target.z - player.z) : 0;
    if (!target || !markerShown({ dist, busy, enabled })) { this.hide(); return; }
    if (!this.at.equals(target)) { this.at.copy(target); this.roofed = this.roofs.some((b) => b.min.y > target.y + 1.5 && b.min.y < target.y + 8 && b.min.x < target.x && b.max.x > target.x && b.min.z < target.z && b.max.z > target.z); }
    this.beam.visible = dist > 5; this.beam.position.set(target.x, Math.max(0, target.y - 1.2), target.z); (this.beam.material as THREE.MeshBasicMaterial).opacity = (0.42 + 0.1 * Math.sin(t * 2.4)) * (this.roofed ? 0.3 : 1);
    const y = target.y + 2.1 + Math.sin(t * 2.4) * 0.12;
    this.sprite.position.set(target.x, y, target.z);
    this.sprite.scale.setScalar(THREE.MathUtils.clamp(this.c.copy(camera.position).distanceTo(this.sprite.position) * 0.045, 0.35, 3)); // about the same size on screen
    this.sprite.visible = true;
    const w = innerWidth, h = innerHeight, touch = typeof matchMedia === "function" && matchMedia("(hover: none)").matches;
    const behind = this.v.set(target.x, y, target.z).applyMatrix4(camera.matrixWorldInverse).z > 0;
    this.v.set(target.x, y, target.z).project(camera);
    const p = edgePoint(this.v.x, this.v.y, behind, w, h, { top: 130, right: 24, left: 24, bottom: touch ? 180 : 150 });
    const text = `${Math.round(dist)} m`;
    if (p.onScreen) {
      this.arrow.hidden = true; this.label.hidden = false; this.label.textContent = text;
      this.label.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y + 26)}px) translate(-50%, 0)`;
    } else {
      this.label.hidden = true; this.arrow.hidden = false; this.sprite.visible = false;
      (this.arrow.lastChild as HTMLElement).textContent = text;
      this.arrow.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -50%)`;
      (this.arrow.firstChild as HTMLElement).style.transform = `rotate(${p.angle}rad)`;
    }
  }

  hide() { this.sprite.visible = this.beam.visible = false; this.label.hidden = true; this.arrow.hidden = true; }
  dispose() { this.label.remove(); this.arrow.remove(); this.sprite.removeFromParent(); this.beam.removeFromParent(); void this.host; }
}
