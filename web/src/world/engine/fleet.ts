import type * as THREE from "three";
import { CAR, forward, newCar, type CarState } from "./car";
import { along, newAi, stepTraffic, type AiCar, type Loop } from "./traffic";

// Every car in town, as pure state (tested): parked ones, AI traffic, and the one the player drives. Any car can be taken
// ("E · Drive"): an AI car leaves the traffic and its driver steps out; a car you leave stays parked where you left it;
// the traffic is topped up off-screen so it stays about the same size.

export interface Vehicle { id: number; body: CarState; paint: number; ai: AiCar | null; driven: boolean; stuck: number; model: number; damage: number; police?: boolean; charred?: number } // charred: s since it burnt out (a shell: not drivable, it goes once out of sight) // model: 0 car-1, 1 car-2, 2 the special truck; damage 0..1 (1: it stalls)
export type Walker = { x: number; z: number; bx: number; bz: number; dx: number; dz: number }; // a released driver: where they stand; first back along the car (b), then off to the sidewalk (d)

// real paint: white, black, silver, grey, navy, dark red, blue, green, beige (common), and now and then yellow or orange
const PAINT = [0xf0efea, 0x17181b, 0xb9bdc2, 0x6b6f75, 0x1f2c4d, 0x6e1a1f, 0x2f5f9e, 0x2f5d3a, 0xcdbd9a, 0xf0efea, 0x17181b, 0xb9bdc2, 0x6b6f75, 0x2f5f9e, 0xc9a646, 0xb8643a]; // (the yellow and orange muted: no candy colours)
/** Vehicle.model: 0 car-1, 1 car-2, 2 the owner's truck, 3 (the police's slot), then Kenney's: 4 sedan, 5 sedan-sports,
 *  6 hatchback-sports, 7 suv, 8 suv-luxury, 9 taxi, 10 van, 11 delivery, 12 truck, 13 ambulance, 14 garbage-truck,
 *  15 firetruck; then Quaternius's: 16 sedan, 17 compact, 18 sports, 19 sports coupe, 20 SUV, 21 taxi, 22 police.
 *  The traffic is Quaternius's (closest to the brick downtown, side by side in a frame); Kenney's only for the specials. */
export const TRAFFIC_MODELS = [4, 7, 6, 4, 10, 9, 7, 6, 4, 5, 7, 6, 4, 7]; // Kenney's: sedans, hatchbacks, SUVs, a van, a cab, the sports sedan (six models: a draw call each)
/** The rare specials (at most one in traffic): no lights or sirens on, just passing through. */
export const SPECIAL_MODELS = [13, 14, 15];
export const paintFor = (id: number) => PAINT[(id * 7 + 3) % PAINT.length];
const left = (c: CarState): [number, number] => { const [fx, fz] = forward(c.yaw); return [fz, -fx]; }; // the driver's side (US cars: left)

/** Where someone stands at the driver's door. */
export const driverDoor = (c: CarState, off = 1.6): [number, number] => { const [lx, lz] = left(c); return [c.x + lx * off, c.z + lz * off]; };

/** A safe spot to step out: the driver's side first, then the other side, behind, ahead; never in a wall box, another car
 *  or outside the bounds. Null if boxed in. */
export function exitSpot(c: CarState, boxes: THREE.Box3[], bounds: { minX: number; maxX: number; minZ: number; maxZ: number }, cars: CarState[] = [], r = 0.6): [number, number] | null {
  const [fx, fz] = forward(c.yaw), [lx, lz] = left(c);
  const tries: [number, number][] = [[lx * 1.8, lz * 1.8], [-lx * 1.8, -lz * 1.8], [-fx * 3.4, -fz * 3.4], [fx * 3.4, fz * 3.4], [lx * 2.8, lz * 2.8], [-lx * 2.8, -lz * 2.8]];
  for (const [ox, oz] of tries) {
    const x = c.x + ox, z = c.z + oz;
    if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) continue;
    if (boxes.some((b) => b.min.y < 1.5 && b.max.y > 0.3 && x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r)) continue;
    if (cars.some((o) => o !== c && Math.hypot(o.x - x, o.z - z) < CAR.half + r)) continue;
    return [x, z];
  }
  return null;
}

export class Fleet {
  cars: Vehicle[] = [];
  private next = 0;
  constructor(public loops: Loop[], public cap = 30) {}

  park(x: number, z: number, yaw: number, paint = paintFor(this.next), model = TRAFFIC_MODELS[this.next % TRAFFIC_MODELS.length]): Vehicle {
    const v: Vehicle = { id: this.next++, body: newCar(x, z, yaw), paint, ai: null, driven: false, stuck: 0, model, damage: 0 };
    this.cars.push(v); return v;
  }
  /** rare: the chance this one is the special truck (at most one in traffic). */
  rare = 0;
  addAi(loop: Loop, s: number, rnd: () => number = Math.random): Vehicle {
    const ai = newAi(loop, s), special = this.rare > 0 && rnd() < this.rare && !this.cars.some((c) => c.ai && SPECIAL_MODELS.includes(c.model));
    const v: Vehicle = { id: this.next++, body: ai.body, paint: paintFor(this.next), ai, driven: false, stuck: 0, model: special ? SPECIAL_MODELS[Math.floor(rnd() * SPECIAL_MODELS.length)] : TRAFFIC_MODELS[this.next % TRAFFIC_MODELS.length], damage: 0 };
    this.cars.push(v); return v;
  }
  get traffic() { return this.cars.filter((v) => v.ai); }

  /** The nearest car the player could take (not the one they're in), within r of (x, z). */
  nearest(x: number, z: number, r = 3.4): Vehicle | null {
    let best: Vehicle | null = null, bd = r;
    for (const v of this.cars) { if (v.driven || v.police || v.charred !== undefined) continue; const d = Math.hypot(v.body.x - x, v.body.z - z); if (d < bd) { bd = d; best = v; } }
    return best;
  }

  /** The player takes v: an AI car stops and leaves the traffic; its driver steps out at the door and heads for the
   *  sidewalk (the right of the car's heading, away from the road's middle). Returns that driver, or null for a parked car. */
  take(v: Vehicle): Walker | null {
    const had = v.ai;
    v.ai = null; v.driven = true; v.stuck = 0;
    v.body.speed = 0; v.body.kx = v.body.kz = 0;
    if (!had) return null;
    const [x, z] = driverDoor(v.body, 1.3), [fx, fz] = forward(v.body.yaw);
    return { x, z, bx: -fx, bz: -fz, dx: -fz, dz: fx };
  }
  /** The player gets out: v stays parked where it is. */
  leave(v: Vehicle) { v.driven = false; v.body.speed = 0; }

  /** Steps the traffic (AI) and lets parked cars settle after a knock. `extra`: the player on foot, if so. */
  step(junctions: [number, number][], t: number, dt: number, extra: { x: number; z: number }[] = [], dark?: ReadonlySet<number>) {
    const ai = this.traffic.map((v) => v.ai!);
    stepTraffic(ai, junctions, t, dt, [...this.cars.filter((v) => !v.ai).map((v) => v.body), ...extra], dark);
    const d = Math.exp(-dt * CAR.knockDecay);
    for (const v of this.cars) {
      if (v.ai) { v.stuck = v.ai.speed < 0.2 ? v.stuck + dt : 0; continue; }
      if (v.driven) continue;
      v.body.x += v.body.kx * dt; v.body.z += v.body.kz * dt; v.body.kx *= d; v.body.kz *= d;
    }
  }

  /** Keeps the traffic at `target` cars: new ones join on a lane at a spot far from the player (off-screen) and clear of
   *  other cars; a car stuck for a long while far away moves to such a spot; past the cap, the farthest abandoned parked
   *  car goes. */
  respawn(target: number, player: { x: number; z: number }, rnd: () => number, far = 45) {
    const clear = (x: number, z: number, self?: Vehicle) => Math.hypot(x - player.x, z - player.z) > far && this.cars.every((o) => o === self || Math.hypot(o.body.x - x, o.body.z - z) > 10);
    const spot = (self?: Vehicle): [Loop, number] | null => {
      for (let k = 0; k < 24; k++) { const l = this.loops[Math.floor(rnd() * this.loops.length)], s = rnd() * l.len, p = along(l, s); if (clear(p.x, p.z, self)) return [l, s]; }
      return null;
    };
    for (const v of this.traffic) if (!v.police && v.stuck > 20 && Math.hypot(v.body.x - player.x, v.body.z - player.z) > far) {
      const sp = spot(v); if (sp) { v.ai!.loop = sp[0]; v.ai!.s = sp[1]; v.ai!.ox = v.ai!.oz = 0; v.stuck = 0; }
    }
    while (this.traffic.length < target) { const sp = spot(); if (!sp) break; this.addAi(sp[0], sp[1], rnd); }
    while (this.cars.length > this.cap) {
      const idle = this.cars.filter((v) => !v.ai && !v.driven).sort((a, b) => Math.hypot(b.body.x - player.x, b.body.z - player.z) - Math.hypot(a.body.x - player.x, a.body.z - player.z))[0];
      if (!idle || Math.hypot(idle.body.x - player.x, idle.body.z - player.z) < far) break;
      this.cars.splice(this.cars.indexOf(idle), 1);
    }
  }
}
