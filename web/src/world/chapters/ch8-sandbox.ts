import type * as THREE from "three";
import { avoidPlayer, newAvoid, EXCUSE_LINES, type AvoidState } from "../engine/npc-avoid";
import { CAR, bump, boundCar, collideCar, forward, stepCar, type CarState } from "../engine/car";
import { Fleet, driverDoor, type Vehicle } from "../engine/fleet";
import { absorbBump } from "../engine/traffic";
import { carHitsProp, stepProps, Debris, type Prop, type PropKind } from "../engine/props";
import { Wanted, Arrest, unitsFor, roadblocksFor, type HeatKind } from "../engine/wanted";
import { sees, visionFan, inHideout, type Eye, type Hideout } from "../engine/vision";
import { roadGraph, waypoint, driveTo, spawnNode, roadblockAt, aggression, targetFor, exitsAround, type Driver } from "../engine/police";
import { LINES, isRoad, RING_NODES } from "./ch8-districts";
import { inSight } from "../engine/sight";
import type { SfxName } from "../engine/sfx";

// Ch.8's sandbox rules, apart from the scene (tested): what a car breaks (props, shop fronts, other cars) and what that
// costs in damage and heat; the police (spawned per star, pursuing along the roads, roadblocks at 4 stars, an officer on
// foot), escape and arrest; what grows back. It returns events; the chapter turns them into sounds, toasts and cards.

export const GRAPH = roadGraph(LINES, RING_NODES);
export const POLICE_PAINT = 0xffffff;
export const SHOP_BREAK = 6; // m/s: a car hitting a shop front this hard damages it
/** The 1-star loudspeaker: a warning, never a threat. */
export const SPEAKER = ["Police! Pull over to the side.", "Driver, slow down and pull over.", "This is the police. Stop the car.", "Pull over now. Last warning.", "Driver of the car ahead: pull over.", "Ease off and pull over, please."];
export const RESET_AFTER = 60, OFFSCREEN = 45; // s; m (ponytail: "off-screen" is "this far from the player"; a frustum test if it shows)
const PROP_COLOR: Record<PropKind, number> = { lamp: 0x2a2d33, sign: 0x9aa0a8, hydrant: 0xc8302a, mailbox: 0x2f4a6e, trash: 0x2f5d3a, bench: 0x8a5a34, fence: 0xf4f1ea, chair: 0x2b2f35, meter: 0x6a7078, sapling: 0xcf6a1c, stall: 0x8a5a34, tent: 0xd8692a, signal: 0x22262b };

export type Unit = { v: Vehicle; d: Driver; role: number; wp: [number, number]; repath: number; idle: number };
/** Street furniture the town owns: smashing one is a star's worth of heat on its own. */
const PUBLIC: ReadonlySet<string> = new Set(["lamp", "signal", "sign", "hydrant", "meter", "bench"]);
export type Ev = { sfx?: SfxName; car?: boolean; toast?: string; arrested?: boolean; escaped?: boolean; shop?: number; prop?: Prop; shake?: number; exploded?: Vehicle; ped?: Ped };

/** A pedestrian on a sidewalk path: walking up and down it; knocked down by a car (a tumble, no harm shown), up again, then running off. */
/** A pedestrian on a sidewalk path: walking up and down it; they glance at a slow car, leap clear of a fast one (then stand
 *  shaken a moment), run from a crash or a chase; only if they can't get clear, knocked down (a tumble, no harm shown). */
export type Ped = { path: [number, number, number, number]; s: number; dir: 1 | -1; x: number; z: number; yaw: number; state: "walk" | "down" | "up" | "run" | "dodge" | "shaken" | "flee"; t: number; fx: number; fz: number; tilt: number; glance: number; face: number; nav?: [number, number][]; av?: AvoidState; fight?: boolean }; // nav: waypoints around obstacles (capable devices only; the straight run is the fallback)
export const newPed = (path: Ped["path"], s: number): Ped => ({ path, s, dir: 1, x: path[0], z: path[1], yaw: 0, state: "walk", t: 0, fx: 0, fz: 0, tilt: 0, glance: 0, face: 0 });
/** What people shout as they jump clear (short, never rude). */
export const SHOUTS = ["Hey!", "Whoa, watch it!", "Slow down!", "Are you kidding me?!", "Easy there!", "That was close!"];
/** Moves a pedestrian on. Pure (but for the ped). */
export function stepPed(p: Ped, dt: number) {
  const [x0, z0, x1, z1] = p.path, len = Math.hypot(x1 - x0, z1 - z0) || 1;
  if (p.state === "down") { p.t += dt; p.tilt = Math.min(1, p.t / 0.35); const k = Math.max(0, 1 - p.t * 1.6); p.x += p.fx * 5.5 * k * dt; p.z += p.fz * 5.5 * k * dt; if (p.t > 2.4) { p.state = "up"; p.t = 0; } return; }
  if (p.state === "up") { p.t += dt; p.tilt = Math.max(0, 1 - p.t / 0.6); if (p.t > 0.6) { p.state = "run"; p.t = 0; p.tilt = 0; } return; }
  if (p.state === "dodge") { // a quick leap sideways, leaning into it
    p.t += dt; const k = Math.min(1, p.t / DODGE_T); p.x += p.fx * 6 * (1 - k) * dt * 1.6; p.z += p.fz * 6 * (1 - k) * dt * 1.6; p.tilt = Math.sin(k * Math.PI) * 0.35; p.yaw = Math.atan2(-p.fx, -p.fz);
    if (p.t > DODGE_T) { p.state = "shaken"; p.t = 0; p.tilt = 0; } return;
  }
  if (p.state === "shaken") { p.t += dt; p.yaw = p.face; if (p.t > 1.6) { p.state = "walk"; p.t = 0; } return; } // stood still, looking after the car
  if (p.nav?.length && (p.state === "flee" || p.state === "run" || p.state === "walk")) { // around the buildings, waypoint to waypoint
    if (p.state !== "walk" && (p.t += dt) > 3) { p.state = "walk"; p.t = 0; }
    const [wx, wz] = p.nav[0], dx = wx - p.x, dz = wz - p.z, d = Math.hypot(dx, dz), step = (p.state === "walk" ? 1.25 : 4.2) * dt;
    if (d <= step + 0.15) { p.x = wx; p.z = wz; p.nav.shift(); } else { p.x += (dx / d) * step; p.z += (dz / d) * step; }
    p.yaw = Math.atan2(-dx, -dz); return;
  }
  if (p.state === "flee") { p.t += dt; p.x += p.fx * 4.2 * dt; p.z += p.fz * 4.2 * dt; p.yaw = Math.atan2(-p.fx, -p.fz); if (p.t > 3) { p.state = "walk"; p.t = 0; } return; }
  const speed = p.state === "run" ? 4.2 : 1.25;
  if (p.state === "run" && (p.t += dt) > 3) p.state = "walk";
  p.s += (p.dir * speed * dt) / len;
  if (p.s > 1) { p.s = 1; p.dir = -1; } else if (p.s < 0) { p.s = 0; p.dir = 1; }
  const tx = x0 + (x1 - x0) * p.s, tz = z0 + (z1 - z0) * p.s;
  p.x += (tx - p.x) * Math.min(1, dt * 3); p.z += (tz - p.z) * Math.min(1, dt * 3); // back onto the path after a tumble
  p.yaw = Math.atan2(-(x1 - x0) * p.dir, -(z1 - z0) * p.dir);
  if (p.glance > 0) { p.glance -= dt; p.yaw = p.face; } // a look at the car going by
}
const DODGE_T = 0.45;
/** People react to a car: a slow one near gets a glance; a fast one bearing down, if there's time to get clear (over 0.3 s
 *  out), they leap aside, away from its path. Returns the ones who jumped. Pure (but for the peds). */
export function reactToCar(peds: Ped[], c: CarState): Ped[] {
  const v = Math.abs(c.speed), [fx0, fz0] = forward(c.yaw), sg = Math.sign(c.speed) || 1, fx = fx0 * sg, fz = fz0 * sg, rx = -fz, rz = fx, out: Ped[] = [];
  for (const p of peds) {
    if (p.state !== "walk" && p.state !== "run") continue;
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), ahead = dx * fx + dz * fz, lat = dx * rx + dz * rz;
    if (v < 4) { if (d < 9 && v > 0.5 && p.glance <= 0) { p.glance = 1.2; p.face = Math.atan2(-(c.x - p.x), -(c.z - p.z)); } continue; }
    if (ahead <= 0 || Math.abs(lat) > CAR.half + 1.4 || ahead > v * 1.6 + 2) continue; // not in its path (soon)
    if ((ahead - 1.5) / v < 0.3) continue; // too late to get clear
    const side = Math.sign(lat) || (p.dir > 0 ? 1 : -1);
    p.state = "dodge"; p.t = 0; p.fx = rx * side; p.fz = rz * side; p.face = Math.atan2(-(c.x - p.x), -(c.z - p.z)); out.push(p);
  }
  return out;
}
/** A crash or a chase nearby: people within r of (x, z) run from it. Pure (but for the peds). */
export function scare(peds: Ped[], x: number, z: number, r: number) {
  for (const p of peds) {
    if (p.state !== "walk" && p.state !== "shaken" && p.state !== "run") continue;
    const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
    if (d > r) continue;
    p.state = "flee"; p.t = 0; p.fx = d > 0.1 ? dx / d : 1; p.fz = d > 0.1 ? dz / d : 0;
  }
}

export class Sandbox {
  wanted = new Wanted(); arrest = new Arrest(); debris = new Debris();
  units: Unit[] = []; blocks: Vehicle[] = [];
  shopLevel: number[]; shopT: number[];
  officer = { x: 0, z: 0, active: false };
  stalled = new Set<number>();
  /** The police's view cones this frame (while wanted): each a fan of points, and whether it has you. */
  fans: { pts: [number, number][]; seeing: boolean }[] = [];
  seen = false; hideout: Hideout | null = null;
  hideouts: Hideout[] = [];
  peds: Ped[] = [];
  /** Spike strips across the road ahead (4+ stars): one pops a tyre. */
  spikes: { x: number; z: number; yaw: number; t: number }[] = [];
  private spikeCd = 6; private speakCd = 2; private speakN = 0; private shoutCd = 0; private shoutN = 0;
  private smokeT = 0; private sprayT = 0; private sprayCue = 0; private blockCd = 0;
  constructor(public fleet: Fleet, public props: Prop[], public shopBoxes: THREE.Box3[], public walls: THREE.Box3[], public bounds: { minX: number; maxX: number; minZ: number; maxZ: number }, private rnd: () => number) {
    this.shopLevel = shopBoxes.map(() => 0); this.shopT = shopBoxes.map(() => 0);
  }

  private heat(kind: HeatKind) { this.wanted.add(kind); }

  /** After the player's car moved this frame (it had speed v0 before walls): props, shop fronts, other cars. */
  afterDrive(car: Vehicle, v0: number, hitWall: boolean): Ev[] {
    const out: Ev[] = [], c = car.body, [fx, fz] = forward(c.yaw);
    for (const p of this.props) {
      const r = carHitsProp(c, p);
      if (r !== "break") continue;
      car.damage += 0.02; this.heat(PUBLIC.has(p.kind) ? "public" : "prop");
      const ix = fx * Math.abs(c.speed) * 0.6, iz = fz * Math.abs(c.speed) * 0.6;
      this.debris.spawn(p.kind === "hydrant" ? 4 : 8, p.x, 0.6, p.z, ix, iz, PROP_COLOR[p.kind], { size: 0.12 });
      if (PUBLIC.has(p.kind)) this.debris.spawn(9, p.x, 0.5, p.z, ix, iz, 0xffffff, { kind: "spark", size: 0.07, life: 0.55, up: 4, spread: 5 });
      if (p.kind === "hydrant") this.debris.spawn(18, p.x, 0.4, p.z, 0, 0, 0xffffff, { kind: "water", size: 0.1, up: 6, life: 1.2, spread: 5 });
      else this.debris.spawn(2, p.x, 0.3, p.z, ix * 0.4, iz * 0.4, 0xa79f92, { kind: "smoke", size: 0.5, up: 1, life: 0.9 }); // dust
      out.push({ sfx: p.kind === "hydrant" ? "spray" : "crunch", prop: p });
    }
    if (hitWall && v0 >= 3) car.damage += v0 * 0.012;
    if (hitWall && v0 >= 6) scare(this.peds, c.x, c.z, 20); // a crash: people nearby run
    if (hitWall && v0 >= SHOP_BREAK) {
      const k = this.shopBoxes.findIndex((b) => { const cx = Math.max(b.min.x, Math.min(c.x, b.max.x)), cz = Math.max(b.min.z, Math.min(c.z, b.max.z)); return Math.hypot(c.x - cx, c.z - cz) < CAR.half + 0.6; });
      if (k >= 0 && this.shopLevel[k] < 3) {
        this.shopLevel[k]++; this.shopT[k] = 0; this.heat("prop");
        this.debris.spawn(26, c.x + fx * 2.2, 1.4, c.z + fz * 2.2, fx * -1.5, fz * -1.5, 0xd4e6ee, { kind: "glass", size: 0.09, spread: 5 });
        out.push({ sfx: this.shopLevel[k] === 1 ? "shatter" : "crunch", shop: k, shake: 0.6 });
      } else out.push({ sfx: "crunch", shake: 0.4 });
    }
    if (hitWall && v0 >= 6) this.crash(c.x + fx * 2, c.z + fz * 2, -fx * 2, -fz * 2, v0);
    for (const o of this.fleet.cars) {
      if (o === car) continue;
      const before = { x: o.body.x, z: o.body.z }, j = bump(c, o.body);
      if (!j) continue;
      if (o.ai) absorbBump(o.ai, before);
      car.damage += j * 0.03; o.damage += j * 0.03;
      out.push({ sfx: "crunch", car: true, shake: Math.min(1, 0.35 + j / 10) }); // its driver honks
      if (j > 2.5) this.crash((c.x + o.body.x) / 2, (c.z + o.body.z) / 2, fx * 2, fz * 2, j * 2);
      if (j > 2.5) { this.heat(o.police ? "police" : "crash"); scare(this.peds, c.x, c.z, 20); }
    }
    // pedestrians: knocked down (they tumble, get up and run off); it's heat
    for (const p of this.peds) {
      if (p.state === "down" || p.state === "up" || Math.abs(c.speed) < 2.5) continue;
      if (Math.hypot(p.x - c.x - fx * 1.2, p.z - c.z - fz * 1.2) > CAR.r + 0.45 && Math.hypot(p.x - c.x, p.z - c.z) > CAR.r + 0.35) continue;
      // thrown clear, off to the side they were on (never under the car), and the car slows
      const sg = Math.sign(c.speed), rx = -fz, rz = fx, side = Math.sign((p.x - c.x) * rx + (p.z - c.z) * rz) || 1, tx = fx * sg * 0.5 + rx * side, tz = fz * sg * 0.5 + rz * side, tl = Math.hypot(tx, tz);
      p.state = "down"; p.t = 0; p.fx = tx / tl; p.fz = tz / tl; c.speed *= 0.6;
      this.heat("pedestrian"); out.push({ sfx: "thunk", ped: p, shake: 0.3, toast: "Whoa! Watch the sidewalk." });
    }
    // a spike strip: a tyre goes (the car slows and pulls to one side: the damage does that)
    for (const s of [...this.spikes]) {
      const [sx, sz] = forward(s.yaw), along = (c.x - s.x) * sx + (c.z - s.z) * sz, across = Math.abs((c.x - s.x) * -sz + (c.z - s.z) * sx);
      if (Math.abs(along) > 1.2 || across > 4) continue;
      car.damage = Math.min(0.95, car.damage + 0.3); this.spikes.splice(this.spikes.indexOf(s), 1);
      out.push({ sfx: "thunk", shake: 0.5, toast: "Spike strip! A tyre is gone." });
    }
    // wrecked: it goes up in flames; you're thrown clear
    if (car.damage >= 1 && car.charred === undefined) {
      car.charred = 0; car.body.speed = 0;
      const { x, z } = car.body, fxs = this.debris;
      fxs.spawn(9, x, 0.8, z, 0, 0, 0x2b2826, { kind: "smoke", size: 1.1, up: 4.5, life: 3.2, spread: 5 }); // the black smoke, then the ball of fire in front of it, sparks and scraps
      fxs.spawn(14, x, 0.8, z, 0, 0, 0xffffff, { kind: "fire", size: 1.2, up: 4, life: 0.95, spread: 7 }); fxs.spawn(26, x, 0.9, z, 0, 0, 0xffffff, { kind: "spark", size: 0.1, up: 8, life: 1.1, spread: 15 }); fxs.spawn(14, x, 1, z, 0, 0, 0x2a2622, { up: 6, life: 2.8, size: 0.12, spread: 9 });
      out.push({ sfx: "boom", shake: 1, exploded: car }); scare(this.peds, c.x, c.z, 30);
    }
    return out;
  }

  /** Sparks, bits of glass and trim, a little dust where metal meets something at v m/s. */
  private crash(x: number, z: number, ix: number, iz: number, v: number) {
    const n = Math.min(16, 5 + v); this.debris.spawn(n, x, 0.6, z, ix, iz, 0xffffff, { kind: "spark", size: 0.07, life: 0.6, up: 3.5, spread: 8 }); this.debris.spawn(n * 0.6, x, 0.8, z, ix, iz, 0xd4e6ee, { kind: "glass", size: 0.06, spread: 5 });
    this.debris.spawn(3, x, 0.6, z, ix, iz, 0x35383d, { size: 0.13 }); this.debris.spawn(2, x, 0.4, z, ix * 0.4, iz * 0.4, 0xa79f92, { kind: "smoke", size: 0.6, up: 1, life: 0.9 });
  }
  private skidT = 0; private skidSide = 1;
  /** White smoke off the back tyres while they slide. */
  skid(c: CarState, dt: number) {
    if ((this.skidT -= dt) > 0) return; this.skidT = 0.05; const [fx, fz] = forward(c.yaw), s = this.skidSide = -this.skidSide;
    this.debris.spawn(1, c.x - fx * 1.35 - fz * 0.75 * s, 0.2, c.z - fz * 1.35 + fx * 0.75 * s, 0, 0, 0xcfccc6, { kind: "smoke", size: 0.35, up: 0.5, life: 0.9, spread: 0.8 });
  }

  /** The throttle a damaged car can give: none once it has stalled. */
  throttleFor(car: Vehicle, throttle: number) { return car.damage >= 1 || car.charred !== undefined ? 0 : throttle * (1 - Math.min(0.5, car.damage * 0.4)); }

  /** One frame of the world's rules. player: where you are (your car, or you on foot); driving: your car, if any. */
  step(dt: number, t: number, player: { x: number; z: number }, driving: Vehicle | null): Ev[] {
    const out: Ev[] = [], far = (x: number, z: number) => Math.hypot(x - player.x, z - player.z) > OFFSCREEN;
    // grow back: props and shop fronts 60 s after breaking, once out of sight
    for (const p of stepProps(this.props, dt, (q) => far(q.x, q.z))) out.push({ prop: p });
    this.shopLevel.forEach((lv, k) => {
      if (!lv) return;
      const b = this.shopBoxes[k];
      if ((this.shopT[k] += dt) >= RESET_AFTER && far((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2)) { this.shopLevel[k] = 0; this.shopT[k] = 0; out.push({ shop: k }); }
    });
    // smoke from wrecked cars, water from burst hydrants (nearby only)
    if ((this.smokeT -= dt) <= 0) { // a puff now and then from under the bonnet (the front of the car), not a column
      this.smokeT = 0.14;
      for (const v of this.fleet.cars) if (v.damage > 0.55 && v.charred === undefined && !far(v.body.x, v.body.z)) { const [fx, fz] = forward(v.body.yaw); this.debris.spawn(1, v.body.x + fx * 1.4, 1, v.body.z + fz * 1.4, 0, 0, v.damage > 0.8 ? 0x3c3a39 : 0xa9abad, { kind: "smoke", life: 1.5, size: 0.3, up: 1.6, spread: 0.8 }); } // (steam, then black)
    }
    if ((this.sprayT -= dt) <= 0) {
      this.sprayT = 0.05; this.sprayCue -= 0.05;
      for (const p of this.props) if (p.kind === "hydrant" && p.down && Math.hypot(p.x - player.x, p.z - player.z) < 40) {
        this.debris.spawn(3, p.x, 0.4, p.z, 0, 0, 0xffffff, { kind: "water", up: 7.5, life: 1.5, size: 0.16, spread: 1.7 });
        if (this.rnd() < 0.3) this.debris.spawn(1, p.x, 1.6, p.z, 0, 0, 0xdfeaf0, { kind: "smoke", up: 2, life: 1.1, size: 0.7, spread: 2 }); // the mist round it
        if (this.sprayCue <= 0 && Math.hypot(p.x - player.x, p.z - player.z) < 14) { this.sprayCue = 1.3; out.push({ sfx: "spray" }); }
      }
    }
    this.debris.step(dt);
    for (const p of this.peds) {
      if (p.fight && p.state === "walk") continue; // answering a punch: game.ts moves it
      if (driving || p.state !== "walk") { stepPed(p, dt); continue; } // on foot only; a ped in a leap, a run or a tumble is not steered
      // on foot you are a solid circle: they slow and step around you, or are pushed clear if you walk into them
      const a = (p.av ??= newAvoid()), hx = -Math.sin(p.yaw), hz = -Math.cos(p.yaw), bx = p.x - a.ox, bz = p.z - a.oz;
      const r = avoidPlayer(a, bx, bz, hx, hz, player.x, player.z, dt, { walkable: (x, z) => !this.walls.some((w) => x > w.min.x && x < w.max.x && z > w.min.z && z < w.max.z) });
      p.x = bx; p.z = bz; stepPed(p, dt * r.slow); p.x += a.ox; p.z += a.oz;
      if (r.bump && this.shoutCd <= 0) { this.shoutCd = 3; out.push({ toast: EXCUSE_LINES[this.shoutN++ % EXCUSE_LINES.length] }); }
    }
    // people and cars: a glance, a leap clear (with a shout), a run from a chase
    if (driving) {
      const jumped = reactToCar(this.peds, driving.body);
      if (jumped.length && this.shoutCd <= 0) { this.shoutCd = 3; out.push({ toast: SHOUTS[this.shoutN++ % SHOUTS.length] }); }
      if (this.wanted.stars >= 2) scare(this.peds, driving.body.x, driving.body.z, 14); // a chase coming through: they run
    }
    for (const u of this.units) reactToCar(this.peds, u.v.body);
    this.shoutCd -= dt;
    // burnt-out shells are cleared away: ten seconds on when nobody is looking, else at twenty in a last cloud of smoke (the traffic tops itself up)
    for (const v of [...this.fleet.cars]) if (v.charred !== undefined && (v.charred += dt) > 10 && !v.driven) {
      const { x, z } = v.body, seen = !far(x, z) && inSight(x, 1, z, 3); if (seen && v.charred < 20) continue;
      if (seen) this.debris.spawn(9, x, 0.6, z, 0, 0, 0x55524f, { kind: "smoke", size: 1.6, up: 1.5, life: 1.8, spread: 5 });
      this.fleet.cars.splice(this.fleet.cars.indexOf(v), 1);
    }
    // the shells burn for a while, and smoke for longer
    for (const v of this.fleet.cars) if (v.charred !== undefined && v.charred < 20 && !far(v.body.x, v.body.z)) {
      if (v.charred < 9 && this.rnd() < dt * 11) this.debris.spawn(1, v.body.x + (this.rnd() - 0.5) * 1.3, 1.1, v.body.z + (this.rnd() - 0.5) * 1.8, 0, 0, 0xffffff, { kind: "fire", life: 0.8, size: 0.8, up: 1.6, spread: 0.6 });
      if (this.rnd() < dt * 6) this.debris.spawn(1, v.body.x, 1.6, v.body.z, 0, 0, 0x2b2927, { kind: "smoke", life: 3, size: 0.7, up: 2.2, spread: 0.7 });
    }
    this.police(dt, t, player, driving, out);
    return out;
  }

  /** Spawns, steers and retires the police; the search, escape and arrest. */
  private police(dt: number, _t: number, player: { x: number; z: number }, driving: Vehicle | null, out: Ev[]) {
    const w = this.wanted, pb: CarState = driving?.body ?? { x: player.x, z: player.z, yaw: 0, speed: 0, steer: 0, kx: 0, kz: 0 };
    const want = unitsFor(w.stars);
    while (this.units.length < want) {
      const n = spawnNode(GRAPH, player.x, player.z, this.rnd, this.fleet.cars.map((c) => c.body));
      if (!n) break;
      const v = this.fleet.park(n[0], n[1], Math.atan2(-(player.x - n[0]), -(player.z - n[1])), POLICE_PAINT, 0);
      v.police = true; v.driven = true;
      this.units.push({ v, d: { stuck: 0, back: 0 }, role: this.units.length, wp: [player.x, player.z], repath: 0, idle: 0 });
    }
    // retire: past the count (stars went down), or idle and far once the stars are gone
    this.units = this.units.filter((u, k) => {
      const d = Math.hypot(u.v.body.x - player.x, u.v.body.z - player.z), keep = k < want || (d < 30 && (u.idle += dt) < 8);
      if (!keep) this.fleet.cars.splice(this.fleet.cars.indexOf(u.v), 1);
      return keep;
    });
    if (w.stars === 0) this.units.forEach((u) => { u.v.body.speed *= 0.9; });
    const ag = aggression(w.stars);
    // 1 star: the loudspeaker (one line now and then, while a unit is close)
    if (ag.follow && (this.speakCd -= dt) <= 0 && this.units.some((u) => Math.hypot(u.v.body.x - player.x, u.v.body.z - player.z) < 35)) { this.speakCd = 7; out.push({ toast: SPEAKER[this.speakN++ % SPEAKER.length] }); }
    // 4+ stars: a spike strip across the road ahead of you now and then (they last 30 s)
    this.spikes = this.spikes.filter((s) => (s.t += dt) < 30 && ag.spikes);
    if (ag.spikes && driving && (this.spikeCd -= dt) <= 0 && Math.abs(driving.body.speed) > 6) {
      const [fx, fz] = forward(driving.body.yaw), x = driving.body.x + fx * 45, z = driving.body.z + fz * 45;
      this.spikeCd = 14; if (isRoad(x, z)) this.spikes.push({ x, z, yaw: driving.body.yaw, t: 0 });
    }
    for (const u of this.units) {
      if (w.stars === 0) continue;
      const c = u.v.body, dist = Math.hypot(c.x - pb.x, c.z - pb.z);
      if ((u.repath -= dt) <= 0) { u.repath = 0.4; const [tx, tz] = driving ? targetFor(w.stars, u.role, pb) : [pb.x, pb.z]; u.wp = waypoint(GRAPH, c.x, c.z, tx, tz); }
      const stop = !driving && dist < 12; // you're on foot: pull up, and an officer gets out
      const hold = ag.follow && dist < 11; // 1 star: it follows and warns, it never touches you
      const ctl = stop || hold ? { throttle: 0, steer: 0, handbrake: stop } : driveTo(c, u.wp[0], u.wp[1], dt, u.d);
      if (u.v.damage >= 1) { ctl.throttle = 0; } // a wrecked unit is out of the chase
      stepCar(c, ctl, dt); collideCar(c, this.walls); boundCar(c, this.bounds);
      if (ag.boost && ctl.throttle > 0) c.speed = Math.min(c.speed + 1.8 * dt, 29); // 5 stars: faster cars
      for (const o of this.fleet.cars) {
        if (o === u.v) continue;
        const before = { x: o.body.x, z: o.body.z }, j = bump(c, o.body); if (!j) continue;
        if (o.ai) absorbBump(o.ai, before); o.damage += j * 0.02;
        if (o !== driving) continue;
        out.push({ sfx: "crunch", shake: Math.min(1, 0.3 + j / 10) });
        if (ag.pit) { // a PIT nudge: the tail kicked sideways, the nose round (harder at 4+ stars)
          const [fx, fz] = forward(o.body.yaw), side = Math.sign((c.x - o.body.x) * -fz + (c.z - o.body.z) * fx) || 1;
          o.body.kx += fz * side * j * 0.35 * ag.pit; o.body.kz += -fx * side * j * 0.35 * ag.pit; o.body.yaw += side * Math.min(0.35, j * 0.05 * ag.pit);
        }
      }
      if (stop && !this.officer.active && Math.abs(c.speed) < 1.5) { const [ox, oz] = driverDoor(c, 1.4); Object.assign(this.officer, { x: ox, z: oz, active: true }); }
    }
    for (const b of this.blocks) b.body.speed = 0;
    // roadblocks from 4 stars: two cars across the junction ahead of you
    const rb = driving ? roadblocksFor(w.stars) : 0;
    this.blocks = this.blocks.filter((b) => { const keep = rb > 0 && Math.hypot(b.body.x - player.x, b.body.z - player.z) < 140; if (!keep) this.fleet.cars.splice(this.fleet.cars.indexOf(b), 1); return keep; });
    if ((this.blockCd -= dt) <= 0 && driving && this.blocks.length < (ag.exits ? 2 : rb * 2)) {
      this.blockCd = ag.exits ? 12 : 4;
      const sites = ag.exits ? exitsAround(GRAPH, driving.body) : [roadblockAt(GRAPH, driving.body)].filter((a): a is [number, number][] => !!a); // 5 stars: every way out of your block
      for (const at of sites) for (const [x, z] of at) { if (this.fleet.cars.some((o) => Math.hypot(o.body.x - x, o.body.z - z) < 3)) continue; const v = this.fleet.park(x, z, driving.body.yaw + Math.PI / 2, POLICE_PAINT, 0); v.police = true; v.driven = true; this.blocks.push(v); }
    }
    // the officer on foot walks to you; back in the car once you drive off
    if (this.officer.active) {
      if (driving || w.stars === 0) this.officer.active = false;
      else { const dx = player.x - this.officer.x, dz = player.z - this.officer.z, d = Math.hypot(dx, dz); if (d > 0.9) { this.officer.x += (dx / d) * 3.4 * dt; this.officer.z += (dz / d) * 3.4 * dt; } }
    }
    const near = (cs: Vehicle[]) => cs.reduce((m, v) => Math.min(m, Math.hypot(v.body.x - player.x, v.body.z - player.z)), Infinity);
    const nearest = Math.min(near(this.units.map((u) => u.v)), near(this.blocks));
    // who sees you: each car and the officer look ahead in a 60° cone, 35 m, and buildings block it
    const eyes: Eye[] = w.stars ? this.eyes(player) : [];
    this.seen = eyes.some((e) => sees(e, player.x, player.z, this.walls));
    this.fans = eyes.map((e) => ({ pts: visionFan(e, this.walls), seeing: sees(e, player.x, player.z, this.walls) }));
    const hide = inHideout(this.hideouts, player.x, player.z);
    if (hide && hide !== this.hideout && w.stars) out.push({ toast: "Lying low…" });
    this.hideout = hide;
    if (w.step(dt, this.seen, !!hide) === "escaped") out.push({ escaped: true, toast: hide ? "They drove right past. The stars are gone." : "Lost them. The stars are gone." });
    const officer = this.officer.active ? Math.hypot(this.officer.x - player.x, this.officer.z - player.z) : Infinity;
    if (this.arrest.step(dt, { stars: w.stars, driving: !!driving, speed: driving?.body.speed ?? 0, unit: nearest, officer })) out.push({ arrested: true });
  }

  /** The police's eyes: every pursuing car and roadblock car (looking the way it faces), and the officer on foot (looking at you). */
  eyes(player: { x: number; z: number }): Eye[] {
    const out: Eye[] = [...this.units.map((u) => u.v.body), ...this.blocks.map((b) => b.body)].map((b) => ({ x: b.x, z: b.z, yaw: b.yaw }));
    if (this.officer.active) out.push({ x: this.officer.x, z: this.officer.z, yaw: Math.atan2(-(player.x - this.officer.x), -(player.z - this.officer.z)) });
    return out;
  }

  /** You took another car: out of sight, it drops a star (they're looking for the old one). True if it did. */
  swappedCars(): boolean { if (!this.wanted.stars || this.seen) return false; this.wanted.dropStar(); return true; }

  /** The siren's level: the nearest unit, while they chase (from 1 star: it follows with the siren on). */
  siren(player: { x: number; z: number }) {
    if (this.wanted.stars < 1 || !this.units.length) return 0;
    const d = Math.min(...this.units.map((u) => Math.hypot(u.v.body.x - player.x, u.v.body.z - player.z)));
    return Math.max(0, 1 - d / 90);
  }

  /** After an arrest (or leaving): the stars and every unit, roadblock and officer gone. */
  clearPolice() {
    for (const v of [...this.units.map((u) => u.v), ...this.blocks]) { const i = this.fleet.cars.indexOf(v); if (i >= 0) this.fleet.cars.splice(i, 1); }
    this.units = []; this.blocks = []; this.spikes = []; this.officer.active = false; this.wanted.clear(); this.arrest.t = 0;
  }
}
