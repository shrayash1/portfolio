import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { hudClass } from "./Hud";

const css = readFileSync(resolve(__dirname, "../world.css"), "utf8");
const base = { cinema: false, dialogue: null, moment: null, miniGame: false };

it("while a dialogue, moment or mini game is open the HUD is 'busy' (the joystick ring hides, so it never covers the text)", () => {
  expect(hudClass(base)).toBe("hud");
  expect(hudClass({ ...base, dialogue: { who: "A", text: "hi" } })).toBe("hud busy");
  expect(hudClass({ ...base, moment: { title: "X" } })).toBe("hud busy");
  expect(hudClass({ ...base, miniGame: true })).toBe("hud busy");
  expect(hudClass({ ...base, cinema: true })).toBe("hud cinema");
  expect(css).toMatch(/\.hud\.busy \.ring[^{]*\{[^}]*display:\s*none/);
});

it("on a narrow phone (≤ 480 px) the objective panel is compact and the optional line collapses", () => {
  const m = css.match(/@media \(max-width: 480px\) \{([\s\S]*?)\n\}/);
  expect(m, "a ≤480 px block").not.toBeNull();
  expect(m![1]).toMatch(/\.objective \{[^}]*max-width:[^}]*font-size: 1[12]px/);
  expect(m![1]).toMatch(/\.objective \.opt \{[^}]*display: none/);
});
