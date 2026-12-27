// Town traffic as pure maths (tested): the lights' cycle, lane loops, AI cars that keep their distance and stop at red,
// and the rules (red lights and speeding: repeat offences only). Right-hand traffic; a loop only turns right, so no car
// ever crosses oncoming traffic.
import { CAR, MPH, type CarState } from "./car";

export type Axis = "x" | "z";
export type Light = "green" | "yellow" | "red";
export const CYCLE = 24, GREEN = 9, YELLOW = 3; // s: x has green 0-9, yellow 9-12; z has green 12-21, yellow 21-24
/** The light for traffic moving along `axis` at time t. Never green both ways. */
export function light(axis: Axis, t: number): Light {
  const p = ((t % CYCLE) + CYCLE) % CYCLE, q = axis === "x" ? p : (p + CYCLE / 2) % CYCLE;
  return q < GREEN ? "green" : q < GREEN + YELLOW ? "yellow" : "red";
}
export const axisOf = (dx: number, dz: number): Axis => (Math.abs(dx) >= Math.abs(dz) ? "x" : "z");

const NONE: ReadonlySet<number> = new Set();
export const JUNCTION = 6; // half size of a junction box (the road's half width)
export const STOP_AT = 11.6; // where a stopped car's centre waits, back from the junction centre (behind the stop line and crosswalk)

/** A closed lane: the corners of a rectangle of streets, in order, offset `lane` m to the right of the centre line. */
export interface Loop { pts: [number, number][]; cum: number[]; len: number }
export function makeLoop(corners: [number, number][], lane: number): Loop {
  const n = corners.length, dir = (i: number) => { const a = corners[i], b = corners[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const pts = corners.map((c, i) => { const din = dir((i + n - 1) % n), dout = dir(i); const k = lane / (1 + din[0] * dout[0] + din[1] * dout[1]); return [c[0] - (din[1] + dout[1]) * k, c[1] + (din[0] + dout[0]) * k] as [number, number]; }); // right of (dx, dz) is (-dz, dx); the corner takes both (a miter for square turns)
  const cum = [0];
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  return { pts, cum, len: cum[n] };
}
/** The lane at distance s: the point, the unit direction, and the segment's end point. */
export function along(l: Loop, s: number) {
  s = ((s % l.len) + l.len) % l.len;
  let i = 0; while (l.cum[i + 1] < s) i++;
  const a = l.pts[i], b = l.pts[(i + 1) % l.pts.length], sl = l.cum[i + 1] - l.cum[i], k = (s - l.cum[i]) / sl;
  return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, dx: (b[0] - a[0]) / sl, dz: (b[1] - a[1]) / sl, end: b };
}

export const CRUISE = 9.5; // m/s (~21 mph): under the town's limit
export interface AiCar { loop: Loop; s: number; speed: number; ox: number; oz: number; kx: number; kz: number; body: CarState; wait: number; cleared?: number } // cleared: the dark junction (its lights knocked down) it has stopped at and may now cross
export function newAi(loop: Loop, s: number): AiCar {
  const a: AiCar = { loop, s, speed: CRUISE, ox: 0, oz: 0, kx: 0, kz: 0, body: { x: 0, z: 0, yaw: 0, speed: CRUISE, steer: 0, kx: 0, kz: 0 }, wait: 0 };
  place(a); return a;
}
/** Puts the body on the lane: the mean of a little behind and a little ahead (corners are rounded), plus any knock offset. */
function place(a: AiCar) {
  const p = along(a.loop, a.s - 1.6), q = along(a.loop, a.s + 1.6);
  a.body.x = (p.x + q.x) / 2 + a.ox; a.body.z = (p.z + q.z) / 2 + a.oz;
  a.body.yaw = Math.atan2(-(q.x - p.x), -(q.z - p.z));
  a.body.speed = a.speed; a.body.kx = a.kx; a.body.kz = a.kz;
}

/** The speed a car may have now: the cruise, less for a light that isn't green ahead (it stops at its line; on yellow it
 *  goes on if too close to stop), less for anything in its lane ahead (it keeps ~7 m). */
export function targetSpeed(car: { x: number; z: number; dx: number; dz: number }, junctions: [number, number][], t: number, others: { x: number; z: number }[], dark: ReadonlySet<number> = NONE, cleared = -1): number {
  let want = CRUISE;
  const ax = axisOf(car.dx, car.dz);
  for (const [i, [jx, jz]] of junctions.entries()) {
    const rx = jx - car.x, rz = jz - car.z, ahead = rx * car.dx + rz * car.dz, lat = Math.abs(rx * car.dz - rz * car.dx);
    if (lat > JUNCTION || ahead <= 0) continue; // not on this lane's way, or behind
    const gap = ahead - STOP_AT; // to the stop spot
    if (gap < -0.5 || gap > 30) continue; // past the line (committed), or far yet
    if (dark.has(i)) { if (i === cleared) continue; } // lights out: a 4-way stop (stop at the line, then go)
    else { const l = light(ax, t); if (l === "green" || (l === "yellow" && gap < 4)) continue; }
    want = Math.min(want, Math.sqrt(2 * 5 * Math.max(0, gap - 0.3)));
  }
  for (const o of others) {
    const rx = o.x - car.x, rz = o.z - car.z, ahead = rx * car.dx + rz * car.dz, lat = Math.abs(rx * car.dz - rz * car.dx);
    if (ahead <= 0.5 || ahead > 16 || lat > 2.2) continue;
    want = Math.min(want, Math.max(0, ahead - 7) * 1.1);
  }
  return want;
}

/** Steps every AI car: speed eases to its target, it moves along its loop, a knock offset springs back. `extra`: other
 *  things to keep clear of (the player's car, the player on foot). Mutates the cars. */
export function stepTraffic(cars: AiCar[], junctions: [number, number][], t: number, dt: number, extra: { x: number; z: number }[] = [], dark: ReadonlySet<number> = NONE) {
  for (const a of cars) {
    const here = along(a.loop, a.s);
    const others = [...cars.filter((b) => b !== a).map((b) => b.body), ...extra];
    // at a dark junction's line, stopped: wait a moment, then it may cross (a 4-way stop)
    if (dark.size && a.speed < 0.3 && a.wait <= 0) for (const i of dark) { if (i === a.cleared) continue; const [jx, jz] = junctions[i], rx = jx - a.body.x, rz = jz - a.body.z, ahead = rx * here.dx + rz * here.dz; if (Math.abs(rx * here.dz - rz * here.dx) <= JUNCTION && Math.abs(ahead - STOP_AT) < 1.5) { a.cleared = i; a.wait = 1.1; } }
    if (a.cleared !== undefined && a.cleared >= 0) { const [jx, jz] = junctions[a.cleared]; if ((jx - a.body.x) * here.dx + (jz - a.body.z) * here.dz < -JUNCTION * 2) a.cleared = -1; } // through it: the next time round it stops again
    const want = a.wait > 0 ? 0 : targetSpeed({ x: a.body.x, z: a.body.z, dx: here.dx, dz: here.dz }, junctions, t, others, dark, a.cleared);
    a.wait = Math.max(0, a.wait - dt);
    a.speed += Math.max(-9 * dt, Math.min(3 * dt, want - a.speed));
    a.s = (a.s + a.speed * dt) % a.loop.len;
    a.ox += a.kx * dt; a.oz += a.kz * dt; // a knock moves the car off its lane for a moment
    const d = Math.exp(-dt * CAR.knockDecay); a.kx *= d; a.kz *= d;
    const back = Math.exp(-dt * 1.5); a.ox *= back; a.oz *= back; // then it eases back into its lane
    place(a);
  }
}

/** Folds a bump on an AI car's body back into its lane state (its offset and knock), and makes it pause a moment. */
export function absorbBump(a: AiCar, before: { x: number; z: number }) {
  a.ox += a.body.x - before.x; a.oz += a.body.z - before.z;
  a.kx = a.body.kx; a.kz = a.body.kz; a.speed = Math.max(0, a.body.speed); a.wait = 1.2;
}

/** True when a move from `prev` to `cur` enters a junction box while the light for that direction is red. */
export function ranRed(prev: { x: number; z: number }, cur: { x: number; z: number }, junctions: [number, number][], t: number, dark: ReadonlySet<number> = NONE): boolean {
  const inside = (p: { x: number; z: number }, j: [number, number]) => Math.abs(p.x - j[0]) < JUNCTION && Math.abs(p.z - j[1]) < JUNCTION;
  for (const [i, j] of junctions.entries()) if (!inside(prev, j) && inside(cur, j)) return !dark.has(i) && light(axisOf(cur.x - prev.x, cur.z - prev.z), t) === "red"; // (no light, no red)
  return false;
}

export const LIMIT_MPH = 25, SPEEDING_MPH = 31, SPEEDING_FOR = 1.2, OFFENCE_WINDOW = 30, OFFENCES_FREE = 2;
export type RuleEvent = { kind: "offence" | "repeat"; what: "red" | "speed" };
/** The town's rules, forgiving: a red light or speeding (over 31 mph for over a second; again only after slowing to the
 *  limit) is ignored, but the 3rd within 30 s is an "offence" (one star's heat) and each more a "repeat". No tickets. */
export class Rules {
  private at: number[] = []; private t = 0; private over = 0; private armed = true;
  step(dt: number, f: { speed: number; red: boolean }): RuleEvent[] {
    this.t += dt;
    const out: RuleEvent[] = [], mph = Math.abs(f.speed) * MPH, what: ("red" | "speed")[] = [];
    if (f.red) what.push("red");
    if (mph <= LIMIT_MPH) this.armed = true;
    this.over = mph > SPEEDING_MPH ? this.over + dt : 0;
    if (this.over >= SPEEDING_FOR && this.armed) { this.armed = false; what.push("speed"); }
    for (const w of what) {
      this.at = this.at.filter((x) => this.t - x < OFFENCE_WINDOW); this.at.push(this.t);
      if (this.at.length > OFFENCES_FREE) out.push({ kind: this.at.length === OFFENCES_FREE + 1 ? "offence" : "repeat", what: w });
    }
    return out;
  }
}

