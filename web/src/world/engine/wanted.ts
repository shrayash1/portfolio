// The wanted level, as pure state (tested): breaking the rules builds heat, heat is shown as 1-5 stars; out of police
// sight long enough (a search), the stars clear; a unit that stops you, or an officer at your side, is an arrest.

export const HEAT = { offence: 20, repeat: 10, crash: 8, prop: 6, public: 20, police: 80, pedestrian: 70 } as const; // one star at 20: a public thing smashed (lamp, signal, sign, hydrant, meter, bench), a few crashes or small things, any hit on the police; a person knocked over: 2 stars at once, a second: 3; offence/repeat: the 3rd traffic offence in 30 s, then each more
export type HeatKind = keyof typeof HEAT;
export const STAR_AT = [20, 60, 140, 250, 400]; // heat for 1..5 stars
export const starsFor = (heat: number) => STAR_AT.filter((h) => heat >= h).length;
/** Seconds out of every police cone before the stars clear: 8 s at 1 star, 4 s more per star. */
export const escapeTime = (stars: number) => 8 + (Math.max(1, stars) - 1) * 4;
export const HIDE_TIME = 3; // s unseen in a hideout: the stars clear, whatever the level

export class Wanted {
  heat = 0; stars = 0; unseen = 0; hidden = 0;
  add(kind: HeatKind) { this.heat += HEAT[kind]; this.stars = Math.max(this.stars, starsFor(this.heat)); this.unseen = 0; }
  /** True while police are looking for you (the stars blink). */
  get searching() { return this.stars > 0 && this.unseen > 1; }
  /** seen: a cop has you in their cone, in clear view; hiding: you're in a hideout. Returns "escaped" on the frame the stars clear. */
  step(dt: number, seen: boolean, hiding = false): "escaped" | null {
    if (this.stars === 0) { this.heat = Math.max(0, this.heat - 4 * dt); return null; }
    if (seen) { this.unseen = 0; this.hidden = 0; return null; }
    this.unseen += dt; this.hidden = hiding ? this.hidden + dt : 0;
    if (this.unseen < escapeTime(this.stars) && this.hidden < HIDE_TIME) return null;
    this.clear();
    return "escaped";
  }
  /** One star more at once (a tackle by the police): the heat rises to exactly that level. */
  raise() { if (this.stars >= 5) return; this.heat = Math.max(this.heat, STAR_AT[this.stars]); this.stars++; this.unseen = 0; this.hidden = 0; }
  /** One star less (you swapped cars out of sight): the heat drops to that level. */
  dropStar() { if (this.stars === 0) return; this.stars--; this.heat = this.stars ? STAR_AT[this.stars - 1] : 0; this.unseen = 0; this.hidden = 0; }
  clear() { this.heat = 0; this.stars = 0; this.unseen = 0; this.hidden = 0; }
}

/** Police per wanted level: one following you at 1 star (it warns, no contact), one at 2, two at 3, three at 4, four at 5;
 *  roadblocks from 4 stars. */
export const unitsFor = (stars: number) => [0, 1, 1, 2, 3, 4][Math.min(5, Math.max(0, stars))];
export const roadblocksFor = (stars: number) => (stars >= 4 ? stars - 3 : 0);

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
