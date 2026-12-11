import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PauseMenu, timeFor } from "./PauseMenu";

it("Auto plays each chapter at its own time of day; a picked time overrides it", () => {
  expect(timeFor("auto", "morning")).toBe("morning");
  expect(timeFor("auto", "golden")).toBe("golden");
  expect(timeFor("golden", "morning")).toBe("golden");
});

it("the time-of-day setting offers Auto first", () => {
  const html = renderToStaticMarkup(<PauseMenu settings={{ quality: "high", look: 0.85, time: "auto", subtitles: true, sound: true, volume: 0.7 }} onSettings={() => {}} onResume={() => {}} onSelect={() => {}} />);
  const auto = html.indexOf(">Auto<");
  expect(auto).toBeGreaterThan(-1);
  expect(auto).toBeLessThan(html.indexOf(">Morning<"));
  expect(html).toMatch(/aria-pressed="true"[^>]*>Auto</);
});

it("offers Sound On/Off and a Volume slider", () => {
  const html = renderToStaticMarkup(<PauseMenu settings={{ quality: "high", look: 0.85, time: "auto", subtitles: true, sound: true, volume: 0.7 }} onSettings={() => {}} onResume={() => {}} onSelect={() => {}} />);
  expect(html).toContain(">Sound<");
  const slider = html.match(/<input[^>]*aria-label="Volume"[^>]*>|<input[^>]*type="range"[^>]*aria-label="Volume"[^>]*>/)?.[0] ?? "";
  expect(slider).toContain('aria-label="Volume"');
  expect(slider).toContain('value="70"');
  const off = renderToStaticMarkup(<PauseMenu settings={{ quality: "high", look: 0.85, time: "auto", subtitles: true, sound: false, volume: 0.7 }} onSettings={() => {}} onResume={() => {}} onSelect={() => {}} />);
  expect(off.match(/<input[^>]*aria-label="Volume"[^>]*>/)?.[0]).toContain("disabled");
});
