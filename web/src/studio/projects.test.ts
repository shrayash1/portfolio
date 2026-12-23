import { expect, it } from "vitest";
import { PROJECTS } from "./projects";

const files = Object.keys(import.meta.glob("/public/img/*"));
it("projects have unique ids, pictures that exist, and none of the links found dead in December 2026", () => {
  expect(new Set(PROJECTS.map((p) => p.id)).size).toBe(PROJECTS.length);
  for (const p of PROJECTS) {
    for (const src of [p.img, ...(p.shots ?? []).map(([s]) => s)]) if (src) { expect(files).toContain("/public/" + src); expect(files).toContain("/public/" + src.replace(/\.\w+$/, ".avif")); if (src.includes("work-")) expect(files).toContain("/public/" + src.replace(/\.\w+$/, "-768.avif")); /* (phones) */ }
    if (p.img) expect(p.alt && p.study, p.id).toBeTruthy();
    for (const [, url] of p.links) expect(url).not.toMatch(/neodigitalnp|drive\.google/);
  }
});
