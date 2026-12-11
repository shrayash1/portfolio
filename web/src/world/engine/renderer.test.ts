import { describe, expect, it, vi } from "vitest";

vi.mock("three", async (orig) => {
  const actual = await orig<typeof import("three")>();
  return {
    ...actual,
    WebGLRenderer: class {
      constructor() {
        throw new Error("no WebGL");
      }
    },
  };
});

import { createRenderer, defaultQuality, lookFor } from "./renderer";

describe("defaultQuality", () => {
  it("is lite on touch, standard otherwise", () => {
    expect(defaultQuality(true)).toBe("lite");
    expect(defaultQuality(false)).toBe("standard");
  });
  it("maps tiers to filmic strength", () => {
    expect([lookFor("lite"), lookFor("standard"), lookFor("high"), lookFor("ultra")]).toEqual([0, 0.6, 0.85, 0.85]);
  });
});

describe("shared look", () => {
  it("every chapter renders through the one shared renderer (no own renderer, tone mapping or composer)", () => {
    const files = import.meta.glob("../chapters/ch*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    const names = Object.keys(files).filter((f) => !f.includes(".test."));
    expect(names.length).toBeGreaterThan(8);
    for (const f of names) expect(files[f], f).not.toMatch(/WebGLRenderer|toneMapping\b|EffectComposer|createRenderer/);
  });
});

describe("createRenderer", () => {
  it("fails with a helpful message when WebGL throws", () => {
    const r = createRenderer({ appendChild() {} } as unknown as HTMLElement);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain("graphics acceleration");
  });
});
