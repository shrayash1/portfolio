import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Meter } from "./Meter";

it("the meter shows its label, value and a bar filled to the value, as an accessible meter", () => {
  const html = renderToStaticMarkup(<Meter label="Confidence" value={60} />);
  expect(html).toContain("Confidence");
  expect(html).toContain('role="meter"');
  expect(html).toContain('aria-valuenow="60"');
  expect(html).toContain("width:60%");
  expect(renderToStaticMarkup(<Meter label="Confidence" value={140} />)).toContain("width:100%"); // clamped
});
