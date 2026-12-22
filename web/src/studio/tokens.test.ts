import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const hex = (n: string) => css.match(new RegExp(`--${n}: (#[0-9a-f]{6})`))![1];
const lum = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a: string, b: string) => { const [x, y] = [lum(hex(a)), lum(hex(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test("text is readable on every ground (WCAG AA, 4.5)", () => {
  for (const t of ["text", "text-2", "accent"]) for (const g of ["bg", "bg-2", "bg-3"]) expect(contrast(t, g), `${t} on ${g}`).toBeGreaterThanOrEqual(4.5);
  for (const g of ["accent", "accent-hover"]) expect(contrast("on-accent", g), g).toBeGreaterThanOrEqual(4.5);
});
test("control edges can be seen (WCAG, 3)", () => { for (const g of ["bg", "bg-2"]) expect(contrast("line-strong", g), g).toBeGreaterThanOrEqual(3); });
test("no text role goes under 15px", () => {
  const sizes = [...css.matchAll(/--t-[a-z]+: (?:clamp\()?([\d.]+)rem/g)].map((m) => +m[1] * 16);
  expect(sizes).toHaveLength(7);
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(15);
});
