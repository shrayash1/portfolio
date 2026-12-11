// The player's punch: a jab (left) then a cross (right) on alternate presses, as bone keyframes in code (the packs have no
// punch clip). Pure curve + a tiny state machine; engine/characters.ts turns the sampled pose into bone directions on top of
// whatever clip is playing (idle, walk or run), upper body only, so the legs keep going.
//   guard  ->  wind-up (elbow back, torso turns away)  ->  extension (fist to head height, torso turns in)  ->  short hold
//   ->  follow-through  ->  back to guard.   Total 0.45 s = PUNCH_COOLDOWN (reactions.ts), so a held key chains jab, cross, jab...

export const PUNCH_DURATION = 0.45;
export const PUNCH_HIT_AT = 0.17; // seconds in: the fist is fully out, the hit lands (reactions.ts' cone check runs then)
export type PunchSide = 1 | -1; // +1: the left arm (the avatar's left is +x), -1: the right
export const PUNCH_TWIST: Record<PunchSide, number> = { 1: 0.3, [-1]: 0.55 }; // torso yaw at full extension (rad): the cross turns further than the jab

type Keys = [t: number, v: number][];
const EXT: Keys = [[0, 0], [0.06, -0.3], [0.17, 1], [0.25, 1], [0.35, 0.25], [PUNCH_DURATION, 0]]; // arm extension: 0 guard, <0 wind-up, 1 fist out
const TWIST: Keys = [[0, 0], [0.06, -0.35], [0.17, 1], [0.26, 0.95], [0.36, 0.3], [PUNCH_DURATION, 0]]; // torso turn, share of PUNCH_TWIST
const BLEND: Keys = [[0, 0], [0.05, 1], [0.37, 1], [PUNCH_DURATION, 0]]; // how far the upper body is taken over from the running clip

/** Smoothstep between keyframes (flat tangents: still at each key, quick in between). */
export function sample(keys: Keys, t: number): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) { const [t0, v0] = keys[i - 1], [t1, v1] = keys[i], u = (t - t0) / (t1 - t0); return v0 + (v1 - v0) * u * u * (3 - 2 * u); }
  }
  return keys[keys.length - 1][1];
}

export interface PunchPose { ext: number; twist: number; lean: number; blend: number; side: PunchSide }
/** The pose `t` seconds into a punch with `side`: arm extension, torso yaw about the avatar's +y (rad), forward lean (rad), upper-body blend 0..1. */
export function punchPose(t: number, side: PunchSide): PunchPose {
  const ext = sample(EXT, t);
  return { ext, twist: -side * PUNCH_TWIST[side] * sample(TWIST, t), lean: 0.12 * Math.max(0, ext), blend: sample(BLEND, t), side };
}

/** Alternates left jab / right cross; `step` returns true once, on the frame the fist is fully out (the hit). */
export class Puncher {
  t = -1; side: PunchSide = -1; // starts so the first punch is the left jab
  get active() { return this.t >= 0; }
  start() { this.side = (this.side === 1 ? -1 : 1) as PunchSide; this.t = 0; }
  step(dt: number): boolean {
    if (!this.active) return false;
    const before = this.t; this.t += dt;
    if (this.t >= PUNCH_DURATION) this.t = -1;
    return before < PUNCH_HIT_AT && (this.t >= PUNCH_HIT_AT || this.t < 0);
  }
  pose(): PunchPose | undefined { return this.active ? punchPose(this.t, this.side) : undefined; }
}
