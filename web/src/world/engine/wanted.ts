// The wanted level, as pure state (tested): breaking the rules builds heat, heat is shown as 1-5 stars; out of police
// sight long enough (a search), the stars clear; a unit that stops you, or an officer at your side, is an arrest.

export const HEAT = { red: 25, speed: 20, crash: 15, prop: 8, police: 80 } as const;
export type HeatKind = keyof typeof HEAT;
export const STAR_AT = [20, 60, 140, 250, 400]; // heat for 1..5 stars
export const starsFor = (heat: number) => STAR_AT.filter((h) => heat >= h).length;
/** Seconds out of sight before the stars clear: 15 s at 1 star, up to 25 s at 5. */
export const escapeTime = (stars: number) => 15 + (Math.max(1, stars) - 1) * 2.5;

export class Wanted {
  heat = 0; stars = 0; unseen = 0;
  add(kind: HeatKind) { this.heat += HEAT[kind]; this.stars = Math.max(this.stars, starsFor(this.heat)); this.unseen = 0; }
  /** True while police are looking for you (the stars blink). */
  get searching() { return this.stars > 0 && this.unseen > 1; }
  /** seen: a unit has you in sight. Returns "escaped" on the frame the stars clear. */
  step(dt: number, seen: boolean): "escaped" | null {
    if (this.stars === 0) { this.heat = Math.max(0, this.heat - 4 * dt); return null; }
    if (seen) { this.unseen = 0; return null; }
    if ((this.unseen += dt) < escapeTime(this.stars)) return null;
    this.clear();
    return "escaped";
  }
  clear() { this.heat = 0; this.stars = 0; this.unseen = 0; }
}

/** Police per wanted level: none at 0-1 star, then one more unit per star; roadblocks from 4 stars. */
export const unitsFor = (stars: number) => [0, 0, 1, 2, 3, 4][Math.min(5, Math.max(0, stars))];
export const roadblocksFor = (stars: number) => (stars >= 4 ? stars - 3 : 0);
export const SIGHT = 50; // m: a unit this close sees you (ponytail: no occlusion test; add a ray against the buildings if it feels unfair)

export const ARREST_FOR = 2; // s
/** An arrest: wanted, and for 2 s either stopped in a car with a unit beside you, or on foot with an officer within 2 m. */
export class Arrest {
  t = 0;
  step(dt: number, f: { stars: number; driving: boolean; speed: number; unit: number; officer: number }): boolean {
    const caught = f.stars > 0 && (f.driving ? Math.abs(f.speed) < 1.5 && f.unit < 6 : f.officer < 2);
    this.t = caught ? this.t + dt : 0;
    if (this.t < ARREST_FOR) return false;
    this.t = 0; return true;
  }
}
export const fineFor = (stars: number) => 50 + stars * 75;
