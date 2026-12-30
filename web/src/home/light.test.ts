import { expect, test } from "vitest";
import { LIGHTS, nextLight, visitLight } from "./light";

test("the first visit is the sunset, then every visit moves on and comes round again", () => {
  expect(LIGHTS[nextLight(null)]).toBe("sunset");
  expect(LIGHTS[nextLight("garbage")]).toBe("sunset");
  const seen = LIGHTS.map((l) => LIGHTS[nextLight(l)]);
  expect(seen).toEqual(["night", "dawn", "day", "sunset"]);
});

test("without storage it is the sunset, not a crash", () => { expect(visitLight()).toBe(0); });
