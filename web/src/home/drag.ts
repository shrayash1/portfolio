// Pointer rules for the cartridge drum: which way a drag goes, where a grabbed cartridge may move, and when it is over the slot.

export type Intent = "pending" | "turn" | "grab" | "none";
type Box = { left: number; right: number; top: number; bottom: number };
/** base: the lift when grabbed (the hover lift); max: the lift that puts the cartridge's pins at the slot; w: cartridge width. */
export type Grab = { base: number; max: number; w: number };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Sideways drags turn the drum; a mostly downward drag that starts on the front cartridge grabs it. */
export function dragIntent(dx: number, dy: number, onFront: boolean): Intent {
  if (Math.hypot(dx, dy) < 8) return "pending";
  if (Math.abs(dx) >= Math.abs(dy)) return "turn";
  return onFront && dy > 0 ? "grab" : "none";
}

/** Where the grabbed cartridge sits. It drops straight toward the slot (which is right below it) and only leans
 *  sideways a little, so it never swings into the cartridges beside it. */
export function grabOffset(dx: number, dy: number, g: Grab) {
  const lim = g.w * 0.06;
  return { x: clamp(dx * 0.25, -lim, lim) || 0, y: clamp(g.base + dy, g.base, Math.max(g.base, g.max)), rz: clamp(dx * 0.04, -5, 5) || 0 };
}

/** True when the cartridge's bottom edge is centred over the slot and close enough to drop in. */
export function overSlot(cart: Box, slot: Box): boolean {
  const x = (cart.left + cart.right) / 2;
  return x >= slot.left - 24 && x <= slot.right + 24 && cart.bottom >= slot.top - (cart.bottom - cart.top) * 0.25;
}

// ---------- the drum ----------
export const STEP = 36; // degrees between cartridges
export const RADIUS = 1.75; // drum radius, in cartridge widths
const PERSPECTIVE = 1700; // the .drum's CSS perspective

/** A cartridge's place on the drum, in steps from the front, in (-n/2, n/2]. */
export const drumPlace = (i: number, pos: number, n: number) => {
  const d = (((i - pos) % n) + n) % n;
  return d > n / 2 ? d - n : d;
};

/** How a cartridge d steps from the front looks: fully shown up to 1.2 steps, gone by 1.5, so at most three
 *  are ever visible (front and two neighbours, or two and two halves mid-turn) and none can overlap another.
 *  z is its depth (nearer is larger), used as its stacking order. */
export function cardLook(d: number, w: number) {
  const a = Math.abs(d), R = w * RADIUS;
  const opacity = Math.max(0, Math.min(1, (1.5 - a) / 0.3));
  return { opacity, visible: opacity > 0, z: R * Math.cos((d * STEP * Math.PI) / 180) - R };
}

/** The cartridge's left and right edges on screen, relative to the drum centre (its whole 3D box, in perspective). */
export function cardSpan(d: number, w: number): [number, number] {
  const R = w * RADIUS, depth = w * 0.11, t = (d * STEP * Math.PI) / 180;
  let lo = Infinity, hi = -Infinity;
  for (const x of [-w / 2, w / 2]) for (const z of [-depth / 2, depth / 2]) {
    const X = x * Math.cos(t) + (z + R) * Math.sin(t), Z = -x * Math.sin(t) + (z + R) * Math.cos(t) - R;
    const sx = (X * PERSPECTIVE) / (PERSPECTIVE - Z);
    lo = Math.min(lo, sx); hi = Math.max(hi, sx);
  }
  return [lo, hi];
}
