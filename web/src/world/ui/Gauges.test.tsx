import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Gauges } from "./Hud";

it("the gauges: mph by default (km/h on request), the tach to the redline (red near it), the gear", () => {
  const g = { speed: 60 / 2.23694, rpm: 6000, redline: 6500, gear: "3" };
  const mph = renderToStaticMarkup(<Gauges g={g} kmh={false} onUnit={() => {}} />);
  expect(mph).toContain("<b>60</b><small>mph</small>"); expect(mph).toContain("gauge-tach red"); expect(mph).toContain(">3</b>");
  expect(renderToStaticMarkup(<Gauges g={g} kmh onUnit={() => {}} />)).toContain("<b>97</b><small>km/h</small>");
  expect(renderToStaticMarkup(<Gauges g={{ ...g, rpm: 2000, gear: "R" }} kmh={false} onUnit={() => {}} />)).not.toContain(" red");
});
