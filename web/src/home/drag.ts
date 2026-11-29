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
