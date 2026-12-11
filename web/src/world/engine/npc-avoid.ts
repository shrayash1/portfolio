// NPCs treat the player as a solid circle: a walker slows and steps around you (keeping its route), a body you walk into is
// pushed out gently (never you, never through a wall), then leans aside with a short "Excuse me". Pure, no three.js.
export const PLAYER_R = 0.45, NPC_R = 0.4, LOOK = 1.0, BUMP_COOLDOWN = 6, MAX_OFFSET = 1.5;
const R = PLAYER_R + NPC_R, GAP = R + 0.1;
export const EXCUSE_LINES = ["Excuse me.", "Oh, sorry!", "Pardon me."];

export interface AvoidState { ox: number; oz: number; side: 0 | 1 | -1; cool: number } // ox/oz: how far it stands off its own route (world)
export const newAvoid = (): AvoidState => ({ ox: 0, oz: 0, side: 0, cool: 0 });
export interface AvoidOpts { still?: boolean; busy?: boolean; walkable?: (x: number, z: number) => boolean } // busy: a reaction is playing (it wins) or the NPC is in dialogue

/** base: where the NPC would be on its route; hx/hz: its unit heading. Updates st (the offset to add to base). slow: 0.25-1, the
 *  speed factor for its walk; bump: contact this frame, off cooldown (play the lean, say a line). */
export function avoidPlayer(st: AvoidState, bx: number, bz: number, hx: number, hz: number, px: number, pz: number, dt: number, o: AvoidOpts = {}): { slow: number; bump: boolean } {
  st.cool -= dt;
  if (o.busy) return { slow: 1, bump: false };
  const ok = o.walkable ?? (() => true);
  let bump = false;
  const dx = px - (bx + st.ox), dz = pz - (bz + st.oz), d = Math.hypot(dx, dz);
  if (d < R) { // overlap: resolve on the NPC side only, and only into free space
    if (!o.still) {
      const k = d > 1e-3 ? (R - d) / d : 1, nx = d > 1e-3 ? -dx * k : -hx * R, nz = d > 1e-3 ? -dz * k : -hz * R;
      if (ok(bx + st.ox + nx, bz + st.oz + nz)) { st.ox += nx; st.oz += nz; }
    }
    if (st.cool <= 0) { bump = true; st.cool = BUMP_COOLDOWN; }
  }
  if (o.still) return { slow: 1, bump };
  // lookahead along the heading: the player's place in the NPC's frame (f ahead, l to the left)
  const nx = -hz, nz = hx, rx = px - bx, rz = pz - bz, f = rx * hx + rz * hz, l = rx * nx + rz * nz;
  let tx = 0, tz = 0, slow = 1;
  if (f > -R && f < LOOK + R && Math.abs(l) < GAP) {
    if (!st.side) { // the side with more room (a wall there closes it), else away from the player
      const a = ok(bx + nx * (l + GAP), bz + nz * (l + GAP)), b = ok(bx - nx * (GAP - l), bz - nz * (GAP - l));
      st.side = a && !b ? 1 : b && !a ? -1 : l > 0 ? -1 : 1;
    }
    const lat = Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, l + st.side * GAP));
    tx = nx * lat; tz = nz * lat;
    if (!ok(bx + tx, bz + tz)) { tx = 0; tz = 0; } // no room that way: stay on the route
    if (Math.abs(l - (st.ox * nx + st.oz * nz)) < R) slow = Math.max(0.25, Math.min(1, f / LOOK)); // still in each other's way
  } else st.side = 0;
  const e = 1 - Math.exp(-dt * 5);
  st.ox += (tx - st.ox) * e; st.oz += (tz - st.oz) * e;
  const m = Math.hypot(st.ox, st.oz); if (m > MAX_OFFSET) { st.ox *= MAX_OFFSET / m; st.oz *= MAX_OFFSET / m; }
  return { slow, bump };
}
