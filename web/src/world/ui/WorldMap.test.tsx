import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ICONS } from "../engine/minimap";
import { WorldMap, closesMap } from "./WorldMap";

const spec = { extent: 116, roads: [], dots: () => [], legend: [{ label: "Job to apply for", color: "#ffb347", icon: "job" as const }, { label: "Arcade side quest", color: "#c084fc" }], landmarks: [{ x: 0, z: 0, label: "WUST" }] };

it("the full map: a dialog with a close button, the legend (you, the next objective, jobs, arcades)", () => {
  const html = renderToStaticMarkup(<WorldMap view={{ spec, x: 0, z: 0, yaw: 0, target: [10, 10] }} onClose={() => {}} />);
  expect(html).toContain('role="dialog"'); expect(html).toContain(">Close</button>");
  for (const t of ["You", "Next objective", "Job to apply for", "Arcade side quest"]) expect(html).toContain(t);
  expect(renderToStaticMarkup(<WorldMap view={{ spec, x: 0, z: 0, yaw: 0, target: null }} onClose={() => {}} />)).not.toContain("Next objective");
});

it("legend entries carry their glyph (an svg chip with the icon's path) and the objective a star", () => {
  const html = renderToStaticMarkup(<WorldMap view={{ spec, x: 0, z: 0, yaw: 0, target: [10, 10] }} onClose={() => {}} />);
  expect(html).toContain(ICONS.job); expect(html).toContain(ICONS.star);
});

it("the keys that open it close it again (M, Tab), and Esc", () => {
  expect(["Escape", "m", "M", "Tab"].every(closesMap)).toBe(true);
  expect(closesMap("e")).toBe(false);
});
