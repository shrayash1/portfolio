import { expect, it, vi } from "vitest";
import { pacer } from "./pace";

const run = (p: (ms: number) => void, ms: number, n = 45) => { for (let i = 0; i < n; i++) p(ms); };

it("slow frames lower the sharpness, two steps when far off, until they are fast enough; loading and lone stutters don't count", () => {
  const ease = vi.fn(() => true), p = pacer(ease);
  run(p, 60, 50); run(p, 17); p(3000); run(p, 17, 43); run(p, 120, 2); expect(ease).not.toHaveBeenCalled();
  run(p, 40); expect(ease).toHaveBeenCalledTimes(2); run(p, 22); expect(ease).toHaveBeenCalledTimes(3); run(p, 17); run(p, 17);
  expect(ease.mock.calls).toEqual([[-1], [-1], [-1]]);
});

it("a step that doesn't help is taken back and it rests; after a long smooth stretch it tries one sharper", () => {
  const ease = vi.fn(() => true), p = pacer(ease); run(p, 100, 30);
  run(p, 40); run(p, 40); run(p, 40, 370); expect(ease.mock.calls).toEqual([[-1], [-1], [1], [1]]); // (15 s of rest: 375 frames of 40 ms)
  ease.mockClear(); run(p, 16, 1400); expect(ease.mock.calls).toEqual([[1]]);
});
