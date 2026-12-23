import { expect, it } from "vitest";
import { AFTERNOON, DAY, dayAt } from "./ch8-day";
import { chapter8 } from "./ch8";

it("the day starts on the chapter's own light, comes round to it, and only ever moves a little at a time", () => {
  const own = chapter8.sky!.golden!;
  for (const k of ["elev", "az", "sun", "si", "fog", "dens", "exp", "hemi", "clouds"] as const) { expect(dayAt(0)[k]).toBeCloseTo(own[k]!, 5); expect(dayAt(0.999999)[k] % 360).toBeCloseTo(AFTERNOON[k] % 360, k === "sun" || k === "fog" ? -1 : 2); }
  let last = dayAt(0);
  for (let i = 1; i <= 2000; i++) { const n = dayAt(i / 2000); if (i < 2000) expect(n.az).toBeGreaterThanOrEqual(last.az); expect(Math.abs(n.elev - last.elev)).toBeLessThan(0.5); expect(Math.abs(n.exp - last.exp)).toBeLessThan(0.01); last = n; }
});
it("the lamps burn all night and are off by day; every key is in order", () => {
  for (let i = 0; i < 200; i++) { const n = dayAt(i / 200); if (n.night > 0.5) expect(n.lamps).toBe(1); if (n.elev > 14) expect(n.lamps).toBeLessThan(0.1); }
  DAY.forEach((k, i) => { if (i) expect(k.p).toBeGreaterThan(DAY[i - 1].p); });
});
