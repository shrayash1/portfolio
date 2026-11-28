import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ChapterSelect } from "./ChapterSelect";

it("with the live progress (done: [1, 2]), Ch.1-2 are Completed and Ch.3-6 are enabled", () => {
  const html = renderToStaticMarkup(<ChapterSelect done={[1, 2]} onPick={() => {}} onBack={() => {}} />);
  const tiles = html.split("<li").slice(1);
  expect(tiles).toHaveLength(8);
  for (const i of [0, 1]) { expect(tiles[i]).toContain("Completed"); expect(tiles[i]).not.toContain("disabled"); }
  for (const i of [2, 3, 4, 5]) { expect(tiles[i]).not.toContain("disabled"); expect(tiles[i]).not.toContain("Completed"); }
  expect(tiles[4]).toContain("The break");
  expect(tiles[5]).toContain("The yeti");
  for (const i of [6, 7]) { expect(tiles[i]).toContain("disabled"); expect(tiles[i]).toContain("Coming soon"); }
});

it("an available chapter with no scene built yet shows Coming soon and can't be picked", () => {
  const tiles = renderToStaticMarkup(<ChapterSelect done={[1]} ready={[1, 2]} onPick={() => {}} onBack={() => {}} />).split("<li").slice(1);
  for (const i of [0, 1]) expect(tiles[i]).not.toContain("disabled");
  for (const i of [2, 3, 4]) { expect(tiles[i]).toContain("disabled"); expect(tiles[i]).toContain("Coming soon"); }
});
