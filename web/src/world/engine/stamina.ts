// Sprint stamina, on foot (pure, tested): running drains it (~20 s from full), walking or standing refills it (~6 s to
// full, after a short pause); empty, you're tired: no running until it's back over 30 %, a heavier, slower walk meanwhile.
// drain: the chapter's altitude (1 at sea level; more up high).

export const SPRINT_FOR = 20, REFILL_IN = 6, REFILL_DELAY = 0.8, RECOVER_AT = 0.3, TIRED_WALK = 0.8;

export class Stamina {
  v = 1; tired = false; private delay = 0;
  /** One step: `run` asked for (the Shift key), `moving` (a direction held). Returns whether you're actually running. */
  step(dt: number, run: boolean, moving: boolean, drain = 1): boolean {
    const running = run && moving && !this.tired;
    if (running) {
      this.v = Math.max(0, this.v - (dt / SPRINT_FOR) * drain); this.delay = REFILL_DELAY;
      if (this.v <= 0) this.tired = true;
    } else {
      if ((this.delay -= dt) <= 0) this.v = Math.min(1, this.v + dt / REFILL_IN);
      if (this.tired && this.v >= RECOVER_AT) this.tired = false;
    }
    return running;
  }
  /** A jump's cost: false (and nothing spent) when too tired or short of it. */
  spend(x: number): boolean { if (this.tired || this.v < x) return false; this.v -= x; this.delay = REFILL_DELAY; return true; }
  /** Knocked about (a shove, a tackle): loses `x` (never below empty, no tired state of its own). */
  hit(x: number) { this.v = Math.max(0, this.v - x); this.delay = REFILL_DELAY; }
  /** The walk's speed factor: running, tired (heavier, slower), or a plain walk. */
  speed(running: boolean) { return running ? 2.7 : this.tired ? TIRED_WALK : 1; }
}
