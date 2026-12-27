import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { duckGeo } from "../engine/duck";
import { JETTY, JOG, LAKE, PARK_PLOT, SLAB, WATER } from "./ch8-districts";
import { LEVEL } from "./ch8-edge";

const ARROW_GAP = 8, ARROW_SHOW = 120;

// Ch.8's things to do in free roam besides the jobs: in the park, a basketball hoop (Ch.2's free throws), the jogging path's
// time trial and the ducks on the lake; on the streets, a checkpoint race round downtown and a stunt ramp on the southern
// arterial with a jump score. The rules here are pure (tested); the props are a handful of meshes.

export type Pt = [number, number];
/** A course: pass the points in order (within r m); the first starts the clock, back at it after the rest is a lap. */
export class Course {
  next = 0; t = 0; running = false; laps = 0; best = 0; last = 0;
  constructor(public pts: Pt[], public r: number) {}
  step(dt: number, x: number, z: number): "start" | "cp" | "lap" | null {
    if (this.running) this.t += dt;
    const [cx, cz] = this.pts[this.next];
    if (Math.hypot(x - cx, z - cz) > this.r) return null;
    if (!this.running) { if (this.next !== 0) return null; this.running = true; this.t = 0; this.next = 1; return "start"; }
    if (this.next === 0) { this.laps++; this.last = this.t; this.best = this.best ? Math.min(this.best, this.t) : this.t; this.t = 0; this.next = 1; return "lap"; }
    this.next = (this.next + 1) % this.pts.length; return "cp";
  }
  stop() { this.running = false; this.next = 0; this.t = 0; }
}

/** The jogging path's lap: eight points round the ellipse, from its east end. */
export const JOG_PTS: Pt[] = Array.from({ length: 8 }, (_, k) => [JOG.x + Math.cos((k / 8) * Math.PI * 2) * JOG.rx, JOG.z + Math.sin((k / 8) * Math.PI * 2) * JOG.rz]);
/** The street race: round downtown's outer streets, starting on the southern one. */
export const RACE_PTS: Pt[] = [[-20, -60], [60, -60], [60, 60], [-60, 60], [-60, -60]];
/** The race's track: arrows every ~8 m along the streets from each ring to the next (rings sit on street centre lines; a leg that
 *  isn't straight turns at the junction (x of the next, z of this)). leg = the ring index it heads for, in running order 1..n-1, 0. Pure. */
export function raceTrack(pts: Pt[], gap = ARROW_GAP) {
  const out: { x: number; z: number; yaw: number; leg: number }[] = [], n = pts.length;
  for (let s = 1; s <= n; s++) {
    const leg = s % n, a = pts[(s - 1) % n], b = pts[leg], via: Pt[] = a[0] === b[0] || a[1] === b[1] ? [a, b] : [a, [b[0], a[1]], b];
    let carry = 0;
    for (let i = 0; i + 1 < via.length; i++) {
      const [x0, z0] = via[i], [x1, z1] = via[i + 1], len = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0);
      for (let d = carry; d < len - 1e-6; d += gap) out.push({ x: x0 + ((x1 - x0) * d) / len, z: z0 + ((z1 - z0) * d) / len, yaw, leg });
      carry = 0;
    }
  }
  return out;
}
export const HOOP = { x: 47, z: 72, ry: Math.PI / 2 }; // in the park's east end, the board facing west
export const DUCK_SPOT: Pt = [LAKE.x, LAKE.z + LAKE.rz + 2.2]; // where you stand to feed them (the lake's south shore)
export const RAMP = { x: LEVEL[0], z: LEVEL[1], len: 10, w: 5, h: 1.1 }; // a hump on the southern ring, where it runs level: cars cross it along x

/** A jump off the ramp: launched along it fast enough, airborne a while, landing with a score. Pure. */
export class Jump {
  y = 0; vy = 0; air = 0; dist = 0; best = 0; last = 0;
  get flying() { return this.y > 0 || this.vy > 0; }
  /** car: where it is, its yaw and speed. Returns "launch" or the landing's score. */
  step(dt: number, c: { x: number; z: number; yaw: number; speed: number }): "launch" | number | null {
    if (this.flying) {
      this.air += dt; this.dist += Math.abs(c.speed) * dt; this.vy -= 9.8 * dt; this.y += this.vy * dt;
      if (this.y > 0) return null;
      this.y = 0; this.vy = 0; this.last = Math.round(this.dist * 10 + this.air * 100); this.best = Math.max(this.best, this.last); return this.last;
    }
    const onRamp = Math.abs(c.x - RAMP.x) < RAMP.len / 2 && Math.abs(c.z - RAMP.z) < RAMP.w / 2, along = Math.abs(Math.sin(c.yaw)) > 0.8; // heading along x
    if (!onRamp || !along || Math.abs(c.speed) < 8 || Math.abs(c.x - RAMP.x) > 0.8) return null; // over the crest
    this.vy = Math.min(9, Math.abs(c.speed) * 0.32); this.y = 0.01; this.air = 0; this.dist = 0; return "launch";
  }
}

/** The props: the hoop, the ramp, the race's rings, the ducks (one instanced mesh). */
export function buildPlay(scene: THREE.Scene) {
  const g = new THREE.Group(); scene.add(g);
  const vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, side: THREE.DoubleSide });
  const one_ = (parts: [THREE.BufferGeometry, number][], x: number, y: number, z: number, ry = 0) => { // vertex-coloured parts, one mesh (one draw call)
    const m = new THREE.Mesh(mergeGeometries(parts.map(([geo, c]) => { const n = (geo.index ? geo.toNonIndexed() : geo).deleteAttribute("uv"), col = new THREE.Color(c), a = new Float32Array(n.getAttribute("position").count * 3); for (let i = 0; i < a.length; i += 3) a.set([col.r, col.g, col.b], i); n.setAttribute("color", new THREE.BufferAttribute(a, 3)); return n; }))!, vc);
    m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; // (no shadow pass: small, or flat)
  };
  // the hoop: a post, the board, the rim, a painted pad under it (local: the rim toward -z)
  const hoopM = one_([[new THREE.CylinderGeometry(0.08, 0.08, 3.2, 10).translate(0, 1.6, 0.5), 0x2f5f9a], [new THREE.BoxGeometry(1.8, 1.05, 0.05).translate(0, 3.4, 0.4), 0xf4f4f0],
    [new THREE.TorusGeometry(0.23, 0.015, 6, 20).rotateX(Math.PI / 2).translate(0, 3.05, 0.1), 0xff6a1a], [new THREE.BoxGeometry(6, 0.02, 7).translate(0, 0.01, -2.4), 0x3f6f7a]], HOOP.x, SLAB, HOOP.z, HOOP.ry);
  // the ramp: a hump of two wedges along x, black chevrons on its slopes
  const wedge = new THREE.BufferGeometry(), L = RAMP.len / 2, W = RAMP.w / 2, H = RAMP.h;
  wedge.setAttribute("position", new THREE.Float32BufferAttribute([-L, 0, -W, 0, H, -W, 0, H, W, -L, 0, -W, 0, H, W, -L, 0, W, 0, H, -W, L, 0, -W, L, 0, W, 0, H, -W, L, 0, W, 0, H, W, -L, 0, -W, L, 0, -W, 0, H, -W, -L, 0, W, 0, H, W, L, 0, W], 3)); wedge.computeVertexNormals();
  const slope = Math.atan2(H, L), stripe = (s: number) => new THREE.BoxGeometry(0.4, 0.02, RAMP.w * 0.9).rotateZ(-s * slope).translate(s * L * 0.5, H * 0.5 + 0.02, 0);
  const rampM = one_([[wedge, 0xf2c230], [stripe(-1), 0x1a1d22], [stripe(1), 0x1a1d22]], RAMP.x, SLAB + 0.01, RAMP.z);
  // the race's rings: hoops of light over the road (instanced: the next one bright)
  const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(5.5, 0.18, 6, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, toneMapped: false, depthWrite: false }), RACE_PTS.length);
  { const m = new THREE.Matrix4(), qq = new THREE.Quaternion(); RACE_PTS.forEach(([x, z], k) => { rings.setMatrixAt(k, m.compose(new THREE.Vector3(x, SLAB + 3.0, z), qq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (() => { const [px, pz] = RACE_PTS[(k + RACE_PTS.length - 1) % RACE_PTS.length]; return Math.atan2(x - px, z - pz); })()) /* square to the way in */, new THREE.Vector3(1, 1, 1))); rings.setColorAt(k, new THREE.Color(0x5eead4)); }); }
  rings.frustumCulled = false; rings.visible = false; g.add(rings); // (shown while you drive)
  // the race's track: glowing chevrons on the road, one instanced mesh (additive, so a dark one adds nothing)
  const track = raceTrack(RACE_PTS), ch = new THREE.Shape([[-1.6, 0.6], [0, -0.6], [1.6, 0.6], [1.6, 1.4], [0, 0.2], [-1.6, 1.4]].map(([x, y]) => new THREE.Vector2(x, y)));
  const arrows = new THREE.InstancedMesh(new THREE.ShapeGeometry(ch).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }), track.length);
  { const m = new THREE.Matrix4(), qq = new THREE.Quaternion(), ax = new THREE.Vector3(0, 1, 0), pp = new THREE.Vector3(), one1 = new THREE.Vector3(1, 1, 1); track.forEach((a, k) => { arrows.setMatrixAt(k, m.compose(pp.set(a.x, 0.06, a.z), qq.setFromAxisAngle(ax, a.yaw), one1)); arrows.setColorAt(k, new THREE.Color(0)); }); }
  arrows.frustumCulled = false; arrows.visible = false; g.add(arrows);
  const nR = RACE_PTS.length, order = (leg: number) => (leg - 1 + nR) % nR; // running order of a leg
  // the ducks: four drakes and three hens, a mesh each
  const feather = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, envMapIntensity: 0.8 });
  const flock = [false, true].map((hen) => { const m = new THREE.InstancedMesh(duckGeo(hen), feather, hen ? 3 : 4); m.name = hen ? "hens" : "drakes"; m.castShadow = true; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(LAKE.x, SLAB, LAKE.z), LAKE.rx + 4); g.add(m); return m; }); // (culled with the lake)
  const duck = Array.from({ length: 7 }, (_, k) => ({ a: (k / 7) * Math.PI * 2, x: LAKE.x, z: LAKE.z, yaw: 0 }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), roll = new THREE.Euler(0, 0, 0, "YXZ");
  let feeding = 0; const c3 = new THREE.Color();
  return {
    feed() { feeding = 9; },
    /** Where each duck is and which way it swims: the water draws its wake from them. */
    duck,
    get feeding() { return feeding > 0; },
    /** Each frame: the ducks paddle round (or come to the shore while fed), the race's next ring lights up. */
    update(t: number, dt: number, nextRing: number | null, driving = true, me?: { x: number; z: number }) {
      if (me) { const near = (x: number, z: number, r: number) => Math.hypot(me.x - x, me.z - z) < r; for (const m of flock) m.visible = near(LAKE.x, LAKE.z, 70); hoopM.visible = near(HOOP.x, HOOP.z, 70); rampM.visible = near(RAMP.x, RAMP.z, 90); } // drawn only near you
      rings.visible = driving; // the rings only matter in a car
      arrows.visible = driving && nextRing !== null && !!me; // (only while a race runs)
      if (arrows.visible && me) {
        const cur = order(nextRing!);
        track.forEach((a, k) => { const d = Math.hypot(me.x - a.x, me.z - a.z), o = order(a.leg), f = o < cur ? 0 : o === cur ? 1 : 0.35; // passed legs fade out, later ones stay dim
          arrows.setColorAt(k, c3.setHex(0x5eead4).multiplyScalar(d > ARROW_SHOW ? 0 : f * (0.55 + 0.45 * Math.sin(t * 5 - k * 0.9)) * Math.min(1, (ARROW_SHOW - d) / 30))); });
        if (arrows.instanceColor) arrows.instanceColor.needsUpdate = true;
      }
      feeding = Math.max(0, feeding - dt);
      duck.forEach((d, k) => {
        d.a += dt * (0.12 + (k % 3) * 0.03);
        const rx = (LAKE.rx - 3.6) * (0.45 + (k % 3) * 0.2), rz = (LAKE.rz - 2.2) * (0.45 + (k % 3) * 0.2);
        const tx = feeding ? DUCK_SPOT[0] + Math.cos(k * 1.9) * 1.8 : LAKE.x + Math.cos(d.a) * rx; let tz = feeding ? LAKE.z + LAKE.rz - 1.9 + Math.sin(k * 1.3) * 0.6 : LAKE.z + Math.sin(d.a) * rz;
        if (Math.abs(tx - JETTY.x) < 2.4) tz = Math.min(tz, JETTY.z0 - 0.6); // round the end of the jetty, not through its posts
        const dx = tx - d.x, dz = tz - d.z, f = 1 - Math.exp(-dt * (feeding ? 1.2 : 2.5));
        if (Math.hypot(dx, dz) > 0.05) { const to = Math.atan2(dx, dz) - d.yaw; d.yaw += Math.atan2(Math.sin(to), Math.cos(to)) * Math.min(1, dt * 4); } d.x += dx * f; d.z += dz * f;
        const s1 = Math.sin(t * 1.7 + k * 2.1), s2 = Math.sin(t * 2.3 + k * 1.3), peck = feeding ? 0.3 * Math.max(0, Math.sin(t * 5 + k)) : 0; // it rides the ripples; fed, it dips for the bread
        const m = flock[k % 2], n = k >> 1; m.setMatrixAt(n, m4.compose(v.set(d.x, WATER.y + 0.015 + s1 * 0.012, d.z), q.setFromEuler(roll.set(s2 * 0.035 + peck, d.yaw, s1 * 0.05)), one));
      });
      for (const m of flock) m.instanceMatrix.needsUpdate = true;
      for (let k = 0; k < RACE_PTS.length; k++) rings.setColorAt(k, c3.setHex(0x5eead4).multiplyScalar(nextRing === null ? (k === 0 ? 0.7 : 0.15) : k === nextRing ? 0.9 + Math.sin(t * 6) * 0.3 : 0.12));
      if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
    },
  };
}
/** Spots the park's trees must leave clear (the hoop's pad). */
export const PLAY_CLEAR = { x0: HOOP.x - 5, x1: Math.min(PARK_PLOT.x1, HOOP.x + 4), z0: HOOP.z - 6, z1: HOOP.z + 3 };
