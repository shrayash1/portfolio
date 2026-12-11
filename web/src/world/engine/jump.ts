// The player's hop (pure, tested): height above the ground under the feet. The caller adds `y` to the ground height,
// so stairs and ramps keep working (the ground check is just y <= 0 with the ground following the feet).
export const JUMP_V = 4.8, JUMP_G = 19, JUMP_COST = 0.08; // apex v²/2g ≈ 0.61 m, ~0.5 s in the air; costs 8 % stamina

export class Jump {
  y = 0; vy = 0; air = false;
  /** Leave the ground (only from the ground). */
  start(): boolean { if (this.air) return false; this.air = true; this.vy = JUMP_V; return true; }
  /** One step; returns true on the frame it lands. */
  step(dt: number): boolean {
    if (!this.air) return false;
    this.vy -= JUMP_G * dt; this.y += this.vy * dt;
    if (this.y <= 0 && this.vy < 0) { this.y = 0; this.vy = 0; this.air = false; return true; }
    return false;
  }
  cancel() { this.y = 0; this.vy = 0; this.air = false; }
}
