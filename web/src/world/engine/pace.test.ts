import { expect, it, vi } from "vitest";
import { pacer } from "./pace";

const run = (p: (ms: number) => void, ms: number, n = 90) => { for (let i = 0; i < n; i++) p(ms); };

it("slow frames lower the sharpness a step at a time, until they are fast enough", () => {
  const ease = vi.fn(() => true), p = pacer(ease);
  run(p, 17); p(3000); expect(ease).not.toHaveBeenCalled();
  run(p, 40); run(p, 32); run(p, 20); run(p, 20);
  expect(ease.mock.calls).toEqual([[-1], [-1]]);
});

it("a step that doesn't help is taken back, and it stops trying", () => {
  const ease = vi.fn(() => true), p = pacer(ease);
  run(p, 40); run(p, 40); run(p, 40, 400);
  expect(ease.mock.calls).toEqual([[-1], [1]]);
});
