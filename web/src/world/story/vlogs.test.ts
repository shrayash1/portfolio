import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { VLOGS, localThumb } from "./vlogs";

it("every registered vlog has its thumbnail in public/ (the player shows it before the video loads)", () => {
  for (const v of Object.values(VLOGS)) expect(() => readFileSync(new URL(`../../../public/${localThumb(v.id)}`, import.meta.url), "utf8"), v.id).not.toThrow();
});
