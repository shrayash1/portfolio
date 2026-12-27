import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rainAt, showers, underRain, weather, wetAt } from "./weather";
import { dayAt } from "../chapters/ch8-day";

describe("the night's shower", () => {
  it("rains only at night; the streets are wet after it starts, stay wet when it stops, and are dry by morning", () => {
    for (const p of [0, 0.13, 0.2, 0.7, 0.9, 1]) { expect(rainAt(p)).toBe(0); expect(wetAt(p)).toBe(0); expect(underRain(dayAt(p), rainAt(p))).toEqual(dayAt(p)); }
    expect(rainAt(0.36)).toBe(1); expect(dayAt(0.36).night).toBe(1); expect(wetAt(0.28)).toBeLessThan(rainAt(0.28)); expect(rainAt(0.48)).toBe(0); expect(wetAt(0.48)).toBeGreaterThan(0.9);
    const d = dayAt(0.36), r = underRain(d, 1); expect(r.dens).toBeGreaterThan(d.dens); expect(r.si).toBeLessThan(d.si); expect(r.night).toBe(1);
  });
  it("comes in slowly in play, and is gone at once for a scene or a chosen time of day", () => {
    const s = showers(), scene = new THREE.Scene().add(s.all); void scene; const [falls, glass] = s.all.children; s.step(0, null); expect(falls.visible || glass.visible).toBe(false);
    s.step(1 / 60, 0.36); expect(weather.rain.value).toBeLessThan(0.1); for (let k = 0; k < 600; k++) s.step(1 / 60, 0.36); expect(weather.rain.value).toBeCloseTo(1, 2); expect(falls.visible && glass.visible).toBe(true); expect(weather.mirrored.value).toBe(1);
    s.step(1 / 60, null); expect([weather.rain.value, weather.wet.value, weather.mirrored.value]).toEqual([0, 0, 0]); expect(falls.visible || glass.visible).toBe(false);
  });
});
