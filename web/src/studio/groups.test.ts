import { expect, it } from "vitest";
import { PROJECTS } from "./projects";
import { GROUPS, links } from "./groups";

it("every skill points at a project that exists, and a skill in two groups says the same thing in both", () => {
  const ids = new Set(PROJECTS.map((p) => p.id)), seen = new Map<string, string>();
  expect(GROUPS).toHaveLength(6);
  for (const s of GROUPS.flatMap((g) => g.skills)) {
    for (const a of s.at ?? []) if (typeof a === "string") expect(ids.has(a), `${s.name}: ${a}`).toBe(true);
    expect(seen.get(s.name) ?? s.note).toBe(s.note);
    seen.set(s.name, s.note);
  }
});

it("joins every label into one constellation, whatever the wrapping", () => {
  for (const cols of [1, 2, 3, 5]) {
    const at = Array.from({ length: 11 }, (_, i) => ({ x: (i % cols) * 150 + (i % 3) * 20, y: Math.floor(i / cols) * 82 + [-11, 0, 13][i % 3] })), joined = new Set([0]);
    for (let n = 0; n < 11; n++) for (const [a, b] of links(at)) if (joined.has(a) || joined.has(b)) joined.add(a).add(b);
    expect(joined.size, `${cols} columns`).toBe(11);
  }
});
