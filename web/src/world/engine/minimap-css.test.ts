import { expect, it } from "vitest";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../world.css", import.meta.url), "utf8");

it("the minimap's CSS: a fixed round corner (160 px, 116 px on touch), never the game canvas's full-screen rule", () => {
  // the game's own canvas is position: fixed, inset 0, 100% × 100% (.gamehost canvas): the map's canvas overrides it
  expect(css).toMatch(/\.gamehost \.minimap canvas \{[^}]*position: static;[^}]*inset: auto;/);
  expect(css).toMatch(/\.gamehost \.minimap \{[^}]*width: 160px; height: 160px;[^}]*border-radius: 50%; overflow: hidden;/);
  expect(css).toMatch(/@media \(hover: none\) \{ \.gamehost \.minimap \{ width: 116px; height: 116px;/);
});
