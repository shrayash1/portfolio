import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PauseMenu, timeFor } from "./PauseMenu";

it("Auto plays each chapter at its own time of day; a picked time overrides it", () => {
  expect(timeFor("auto", "morning")).toBe("morning");
  expect(timeFor("auto", "golden")).toBe("golden");
  expect(timeFor("golden", "morning")).toBe("golden");
});

it("the time-of-day setting offers Auto first", () => {
  const html = renderToStaticMarkup(<PauseMenu settings={{ quality: "high", time: "auto", subtitles: true }} onSettings={() => {}} onResume={() => {}} onSelect={() => {}} />);
  const auto = html.indexOf(">Auto<");
  expect(auto).toBeGreaterThan(-1);
  expect(auto).toBeLessThan(html.indexOf(">Morning<"));
  expect(html).toMatch(/aria-pressed="true"[^>]*>Auto</);
});
