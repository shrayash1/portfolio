import * as THREE from "three";
import type { Hero, SequenceSpec, Shot, V3 } from "../chapters/types";

const curves = new WeakMap<SequenceSpec, { pos: THREE.CatmullRomCurve3; look: THREE.CatmullRomCurve3 }>();
const make = (p: [number, number, number][]) => new THREE.CatmullRomCurve3(p.map((v) => new THREE.Vector3(...v)).concat(p.length === 1 ? [new THREE.Vector3(...p[0])] : []));

/** A cutscene made of shots, cut one after another. */
export const film = (shots: Shot[], rest: Partial<SequenceSpec> = {}): SequenceSpec => ({ points: [], look: [], ...rest, shots, duration: shots.reduce((s, x) => s + x.dur, 0) });

const EASE: Record<NonNullable<Shot["ease"]>, (u: number) => number> = { none: (u) => u, both: (u) => u * u * (3 - 2 * u), out: (u) => 1 - (1 - u) ** 2.2, in: (u) => u ** 2.2 };
const paths = new WeakMap<V3[], THREE.CatmullRomCurve3>();
const along = (p: Shot["cam"], u: number, h: Hero): THREE.Vector3 => {
  if (typeof p === "function") return new THREE.Vector3(...p(u, h));
  if (typeof p[0] === "number") return new THREE.Vector3(...(p as V3));
  const l = p as V3[]; if (l.length === 2) return new THREE.Vector3(...l[0]).lerp(new THREE.Vector3(...l[1]), u);
  let c = paths.get(l); if (!c) paths.set(l, (c = make(l))); return c.getPoint(u);
};
/** A hand holding the camera: slow drifts that never repeat in a scene; k 1 = walking with it. */
const hand = (t: number, k: number): V3 => [(Math.sin(t * 1.7) + Math.sin(t * 2.9 + 1) * 0.6) * 0.012 * k, (Math.sin(t * 2.3 + 2) + Math.sin(t * 4.1) * 0.4) * 0.01 * k, 0];
/** The lens for a window's shape: shots are framed for a wide screen; a narrower one opens up so the people stay in the picture. */
export const fitFov = (fov: number, aspect: number): number => {
  if (!(aspect > 0) || aspect >= 1.6) return fov;
  return THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * Math.min(2.1, (1.6 / aspect) ** 0.62)));
};

export interface Frame { pos: THREE.Vector3; look: THREE.Vector3; line: { who: string; text: string } | null; t01: number; fov?: number; blur?: number; focus?: number; veil?: number; shot?: number; u?: number }

/** Where the camera is at time t (seconds): position, look target, the subtitle line in force, and progress 0..1; with a shot
 *  list also the lens, the focus and the fade. Pure. */
export function sampleSequence(spec: SequenceSpec, t: number, calm = false, hero?: Hero): Frame {
  const t01 = spec.duration > 0 ? THREE.MathUtils.clamp(t / spec.duration, 0, 1) : 1;
  let line: { who: string; text: string } | null = null;
  for (const l of spec.lines ?? []) if (l.at <= t && (l.for === undefined || t < l.at + l.for)) line = { who: l.who, text: l.text };
  if (spec.shots?.length) {
    let i = 0, at = 0; while (i < spec.shots.length - 1 && t >= at + spec.shots[i].dur) at += spec.shots[i++].dur;
    const s = spec.shots[i], local = Math.min(Math.max(0, t - at), s.dur), u = s.dur > 0 ? local / s.dur : 1, k = EASE[s.ease ?? "both"](u);
    const pos = along(s.cam, k, hero!), look = along(s.look, k, hero!), f = s.fov ?? 35;
    if (s.shake && !calm) { const h = hand(t, s.shake), d = pos.distanceTo(look); pos.x += h[0]; pos.y += h[1]; look.x += h[1] * d * 0.5; look.y += h[0] * d * 0.5; }
    const [fi, fo] = s.fade ?? [0, 0], veil = Math.max(fi > 0 ? 1 - local / fi : 0, fo > 0 ? 1 - (s.dur - local) / fo : 0);
    return { pos, look, line, t01, shot: i, u, fov: typeof f === "number" ? f : THREE.MathUtils.lerp(f[0], f[1], k), blur: s.blur ?? 0, focus: typeof s.focus === "number" ? s.focus : s.focus === "hero" ? pos.distanceTo(hero!.head()) : pos.distanceTo(s.focus ? new THREE.Vector3(...s.focus) : look), veil: THREE.MathUtils.clamp(veil, 0, 1) };
  }
  let c = curves.get(spec);
  if (!c) curves.set(spec, (c = { pos: make(spec.points), look: make(spec.look.length ? spec.look : spec.points) }));
  return { pos: c.pos.getPoint(t01), look: c.look.getPoint(t01), line, t01 };
}
