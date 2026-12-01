// "Pick the right one" games in the shared mini-game frame, pure (no DOM), canvas px with y DOWN:
// - "frog": Frog Jump (Ch.4, ChimpVine): a sum, three leaves with answers; tap the right leaf (or 1/2/3, ←/↓/→) and the
//   frog hops on; a wrong one is a splash. Harder sums every level.
// - "shapes": KidSage (Ch.6, DarkMatter): Tashi the yeti asks for a shape; four drift by; tap the right one.
// Every GOAL right in a row is a level (reported once); a miss starts the streak again; it goes on until Quit.
export const W = 320, H = 180, GOAL = 5;
export type Kind = "frog" | "shapes";
export type Shape = "circle" | "triangle" | "square" | "star";
export const SHAPES: Shape[] = ["circle", "triangle", "square", "star"];
export interface Option { x: number; y: number; label: string; right: boolean; shape?: Shape }
export interface Pick {
  kind: Kind; ask: string; options: Option[]; score: number; best: number; won: boolean; cleared: number;
  flash: number; good: number; hop: { from: { x: number; y: number }; to: { x: number; y: number }; t: number } | null; frog: { x: number; y: number }; t: number; seed: number;
}
const rnd = (p: Pick) => (p.seed = (p.seed * 16807) % 2147483647) / 2147483647;
export const levelOf = (score: number) => 1 + Math.floor(score / GOAL);

export function create(kind: Kind, seed = 9): Pick {
  const p: Pick = { kind, ask: "", options: [], score: 0, best: 0, won: false, cleared: 0, flash: 0, good: 0, hop: null, frog: { x: W / 2, y: H - 22 }, t: 0, seed };
  next(p); return p;
}
function next(p: Pick) {
  if (p.kind === "frog") {
    const lv = levelOf(p.score), max = 5 + lv * 4, a = 1 + Math.floor(rnd(p) * max), b = 1 + Math.floor(rnd(p) * max), minus = lv >= 2 && rnd(p) < 0.5 && a > b;
    const ans = minus ? a - b : a + b; p.ask = `${a} ${minus ? "-" : "+"} ${b} = ?`;
    const wrong = new Set<number>(); while (wrong.size < 2) { const w = ans + Math.round((rnd(p) - 0.5) * 8); if (w !== ans && w >= 0) wrong.add(w); }
    const vals = [ans, ...wrong].sort(() => rnd(p) - 0.5);
    p.options = vals.map((v, i) => ({ x: 70 + i * 90, y: 92 + (i % 2) * 10, label: String(v), right: v === ans }));
  } else {
    const want = SHAPES[Math.floor(rnd(p) * 4)]; p.ask = `TASHI: FIND THE ${want.toUpperCase()}!`;
    const order = [...SHAPES].sort(() => rnd(p) - 0.5);
    p.options = order.map((s, i) => ({ x: 50 + i * 74, y: 70 + rnd(p) * 70, label: s, right: s === want, shape: s }));
  }
}
/** Taps option i (an index into options). True if it was the right one. */
export function choose(p: Pick, i: number): boolean {
  const o = p.options[i]; if (!o || p.hop) return false;
  if (p.kind === "frog") p.hop = { from: { ...p.frog }, to: { x: o.x, y: o.y }, t: 0 };
  if (o.right) {
    p.best = Math.max(p.best, ++p.score); p.good = 0.6;
    if (p.score % GOAL === 0) { p.won = true; p.cleared = p.score / GOAL; p.good = 1.4; }
  } else { p.score = 0; p.flash = 0.7; }
  if (p.kind === "shapes") next(p);
  return o.right;
}
/** The option under a tap at (x, y), if any (the nearest within reach). */
export function optionAt(p: Pick, x: number, y: number): number {
  let best = -1, bd = 34; p.options.forEach((o, i) => { const d = Math.hypot(o.x - x, o.y - y); if (d < bd) { bd = d; best = i; } }); return best;
}
export function step(p: Pick, dt: number): Pick {
  dt = Math.min(dt, 0.05); p.t += dt; p.flash = Math.max(0, p.flash - dt); p.good = Math.max(0, p.good - dt);
  if (p.kind === "shapes") p.options.forEach((o, i) => { o.x += Math.sin(p.t * 0.8 + i * 1.7) * 12 * dt; o.y += Math.cos(p.t * 0.7 + i) * 10 * dt; }); // drifting by
  if (p.hop && (p.hop.t += dt) >= 0.45) { p.frog = { x: W / 2, y: H - 22 }; p.hop = null; next(p); } // landed (or splashed): back on the bank, the next sum
  return p;
}
