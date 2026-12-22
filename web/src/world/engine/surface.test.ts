import { expect, it } from "vitest";
import { snowRange } from "./surface";

it("the snow range rises at its peaks and stays low between them", () => {
  const p = snowRange([[0, -550, 120, 150]]).geometry.getAttribute("position"); let top = 0, far = 0;
  for (let i = 0; i < p.count; i++) { if (Math.abs(p.getX(i)) < 60) top = Math.max(top, p.getY(i)); if (Math.abs(p.getX(i)) > 500) far = Math.max(far, p.getY(i)); }
  expect(top).toBeGreaterThan(60); expect(far).toBeLessThan(20);
});
