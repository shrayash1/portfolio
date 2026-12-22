import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { hudClass } from "./Hud";

const css = readFileSync(new URL("../world.css", import.meta.url), "utf8");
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

it("short landscape phones: screens centre safely (they scroll, the top is never cut off) and the vlog buttons are 44 px tall", () => {
  expect(css).toMatch(/\.screen \{[^}]*justify-content: flex-start/);
  expect(css).toMatch(/\.screen::before, \.screen::after \{[^}]*flex: 1 0 0/);
  expect(css).toMatch(/\.vlogbtn \{[^}]*min-height: 44px/);
});

it("M1: the touch joystick ring hides during cutscenes too", () => {
  expect(css).toMatch(/\.hud\.cinema \.ring[^{]*\{[^}]*display: none/);
});

it("polaroids: sized by the viewport height so the card fits short landscape (740×360) and tall phones (375×812)", () => {
  expect(css).toMatch(/\.polaroid img \{[^}]*height: min\([0-9]+vh/);
  expect(css).toMatch(/@media \(min-width: 600px\) and \(min-aspect-ratio: 1\/1\) \{\s*\.moment-body\.has-photos \{[^}]*flex-direction: row/);
  expect(css).toMatch(/@media \(max-height: 420px\) \{[^}]*\.polaroid img \{[^}]*height: [0-9]+vh/);
});

it("polaroids: a landscape photo gets a 4:3 frame; three fan out smaller, and stay compact on phones and short landscape", () => {
  expect(css).toMatch(/\.polaroid\.wide img \{[^}]*aspect-ratio: 4 \/ 3/);
  expect(css).toMatch(/\.polaroids\.three \.polaroid \+ \.polaroid \{[^}]*margin-left: -/);
  expect(css).toMatch(/@media \(max-width: 480px\) \{ \.polaroids\.three \.polaroid img \{ height: min\([0-9]+vh/);
  expect(css).toMatch(/@media \(max-height: 420px\) \{ \.moment-body\.has-photos \.polaroids\.three \.polaroid img \{ height: [0-9]+vh/);
});

it("the HUD's two rows and the minimap hang from the shared safe edges, which follow a pinch-zoom (nothing can be cut off at a side)", () => {
  for (const [row, edge] of [["top", "top: var(--st)"], ["bottom", "bottom: var(--sb)"]]) expect(css).toMatch(new RegExp(`\\.hud-${row} \\{ ${edge.replace(/[()]/g, "\\$&")}`));
  expect(css).toMatch(/\.hud-top, \.hud-bottom \{ position: absolute; left: var\(--sl\); right: var\(--sr\)/);
  for (const [v, side] of [["--sl", "--vl"], ["--sr", "--vr"], ["--st", "--vt"], ["--sb", "--vb"]]) expect(css).toMatch(new RegExp(`${v}: calc\\(var\\(${side}, 0px\\)`));
});
