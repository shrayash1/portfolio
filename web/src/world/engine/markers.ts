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

/** The spot to go to: golden motes circling on the ground and rising from it (one draw call, moved in the shader). */
const MOTES = 80;
export function motes(color?: number) { // color: another colour than the goal's gold
  const g = new THREE.BufferGeometry(), seed = new Float32Array(MOTES).map((_, i) => (i + 0.5) / MOTES);
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3)); g.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uH: { value: 720 }, uC: { value: color === undefined ? new THREE.Color(1.3, 0.56, 0.1) : new THREE.Color(color).multiplyScalar(1.3) } },
    vertexShader: `attribute float seed; uniform float uT, uH; varying float vA;
void main() {
  float r1 = fract(seed * 17.31), r2 = fract(seed * 41.77), ring = step(seed, .4), k = fract(r1 + uT * (.1 + .1 * r2)), a = seed * 6.2832 * (ring > .5 ? 2.5 : 9.) + uT * (ring > .5 ? .5 : .9);
  vec3 p = ring > .5 ? vec3(cos(a) * .62, .05 + .05 * sin(uT * 2. + r1 * 6.3), sin(a) * .62) : vec3(cos(a) * mix(.56, .12, k), k * 2.5, sin(a) * mix(.56, .12, k));
  vA = (ring > .5 ? .75 : sin(k * 3.1416)) * (.65 + .35 * sin(uT * 5. + r2 * 6.3));
  vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp((.13 + .15 * r2) * uH * projectionMatrix[1][1] * .5 / -mv.z, 4., 46.);
}`,
    fragmentShader: `uniform vec3 uC; varying float vA;
void main() { float d = length(gl_PointCoord - .5) * 2., core = smoothstep(.42, .12, d), a = (pow(max(1. - d, 0.), 2.) * .5 + core) * vA; gl_FragColor = vec4(mix(uC, uC + .7, core), min(a, 1.)); // a bright core in an amber glow, solid enough to show on a white wall
#include <colorspace_fragment>
}`,
  }));
  m.name = "spot-motes"; m.frustumCulled = false; m.visible = false; return m; // (its points only have their place in the shader)
}

export function tickMotes(m: THREE.Points, t: number) { const u = (m.material as THREE.ShaderMaterial).uniforms; u.uT.value = t; u.uH.value = innerHeight * Math.min(devicePixelRatio || 1, 1.5); }

/** The marker: a glowing chevron sprite in the world (always on top), a distance label and an edge arrow in the DOM. */
export class Waypoint {
  private sprite: THREE.Sprite; private motes = motes();
  private label: HTMLDivElement; private arrow: HTMLDivElement;
  private v = new THREE.Vector3(); private c = new THREE.Vector3();
  constructor(scene: THREE.Scene, private host: HTMLElement) {
    const cv = document.createElement("canvas"); cv.width = cv.height = 128;
    const g = cv.getContext("2d", { willReadFrequently: true });
    if (g) {
      const glow = g.createRadialGradient(64, 56, 4, 64, 56, 60); glow.addColorStop(0, "rgba(255,179,71,.55)"); glow.addColorStop(1, "rgba(255,179,71,0)");
      g.fillStyle = glow; g.fillRect(0, 0, 128, 128);
      g.fillStyle = "#ffb347"; g.strokeStyle = "#fff6e6"; g.lineWidth = 5; g.lineJoin = "round";
      g.beginPath(); g.moveTo(64, 22); g.lineTo(94, 52); g.lineTo(64, 104); g.lineTo(34, 52); g.closePath(); g.fill(); g.stroke(); // a diamond, pointing down at the spot
    }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, toneMapped: false }));
    this.sprite.renderOrder = 999; this.sprite.visible = false; scene.add(this.sprite);
    scene.add(this.motes);
    this.label = document.createElement("div"); this.label.className = "wp-label"; this.label.hidden = true;
    this.arrow = document.createElement("div"); this.arrow.className = "wp-arrow"; this.arrow.hidden = true; this.arrow.innerHTML = "<i></i><b></b>";
    host.append(this.label, this.arrow);
  }

  update(target: THREE.Vector3 | null, player: THREE.Vector3, camera: THREE.Camera, t: number, busy: boolean, enabled: boolean) {
    const dist = target ? Math.hypot(target.x - player.x, target.z - player.z) : 0;
    if (!target || !markerShown({ dist, busy, enabled })) { this.hide(); return; }
    this.motes.visible = true; this.motes.position.set(target.x, Math.max(0, target.y), target.z); this.motes.scale.setScalar(THREE.MathUtils.clamp(dist / 9, 1, 3));
    tickMotes(this.motes, t);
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
      this.arrow.hidden = true; this.label.hidden = false; if (this.label.textContent !== text) this.label.textContent = text;
      this.label.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y + 26)}px) translate(-50%, 0)`;
    } else {
      this.label.hidden = true; this.arrow.hidden = false; this.sprite.visible = false;
      (this.arrow.lastChild as HTMLElement).textContent = text;
      this.arrow.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -50%)`;
      (this.arrow.firstChild as HTMLElement).style.transform = `rotate(${p.angle}rad)`;
    }
  }

  hide() { this.sprite.visible = this.motes.visible = false; this.label.hidden = true; this.arrow.hidden = true; }
  dispose() { this.label.remove(); this.arrow.remove(); this.sprite.removeFromParent(); this.motes.removeFromParent(); void this.host; }
}
