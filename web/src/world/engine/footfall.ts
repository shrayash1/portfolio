// Footsteps from the animation: a foot "plants" when its bone, having come down, stops coming down near its lowest point.
// Fed the two feet's heights (metres above the character's root) each frame; it works on whatever the mixer shows, blends included.

const DESCEND = -0.12; // m/s: the foot is coming down
const STOPPED = -0.02; // m/s: and has (nearly) stopped
const NEAR = 0.05; // m: within this of its recent lowest point
const LIFT = 0.04; // m: it must rise this far above the floor before it can plant again (no double steps)
const RELAX = 0.15; // m/s: the remembered lowest point drifts up, so a new clip's floor is learnt

export class Footfall {
  private prev: [number, number] | null = null;
  private floor: [number, number] = [Infinity, Infinity];
  private falling: [boolean, boolean] = [false, false];
  private armed: [boolean, boolean] = [false, false]; // the floor is unknown until a foot has lifted once

  /** The feet that planted this frame (0 = left, 1 = right). */
  update(h: [number, number], dt: number): number[] {
    const out: number[] = [];
    if (dt <= 0) return out;
    const p = this.prev;
    this.prev = [h[0], h[1]];
    for (let i = 0; i < 2; i++) {
      this.floor[i] = Math.min(h[i], this.floor[i] + RELAX * dt);
      if (!p) continue;
      const v = (h[i] - p[i]) / dt, f = this.floor[i];
      if (h[i] > f + LIFT) this.armed[i] = true;
      if (v < DESCEND) this.falling[i] = true;
      else if (this.falling[i] && v >= STOPPED) {
        this.falling[i] = false;
        if (this.armed[i] && h[i] < f + NEAR) { this.armed[i] = false; out.push(i); }
      }
    }
    return out;
  }

  /** Forget the motion (after a cut, a pause, a sequence), so the next frame isn't read as a fast move. */
  reset() { this.prev = null; this.falling = [false, false]; }
}
