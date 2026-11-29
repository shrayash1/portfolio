import { describe, expect, it, vi } from "vitest";

vi.mock("../engine/characters", () => ({ loadNpc: vi.fn(() => Promise.reject(new Error("404"))), loadCreature: vi.fn(() => Promise.reject(new Error("404"))) }));

import { chapter1 } from "./ch1";
import { chapter2, RIDE, POKHARA } from "./ch2";
import { chapter3, OUTSIDE, HOLD } from "./ch3";
import { chapter4 } from "./ch4";
import { chapterBreak, SUNRISE } from "./ch-break";
import { chapter6, LAUNCH } from "./ch6";
import { AMB5 } from "./ambience";
import { CAMP, TEAHOUSE, RIVER_Z, ROOM, campY, groundY, TRAIL_START, TRAIL } from "./ch-break-scene";
import { LAB, GATE_Z } from "./ch2-scene";
import type { Here } from "../engine/ambience";

const surf = (c: { ambience?: { surface?: unknown } }, x: number, z: number, y = 0) => {
  const s = c.ambience?.surface;
  return typeof s === "function" ? s(x, z, y) : s;
};
const bed = (h: Here, i: number) => AMB5.beds![i].gain * (AMB5.beds![i].level?.(h) ?? 1);

describe("every chapter has its sound", () => {
  it("each built chapter has ambience beds, music and a footstep surface", () => {
    for (const c of [chapter1, chapter2, chapter3, chapter4, chapterBreak, chapter6]) {
      expect(c.ambience?.beds?.length, `ch ${c.id}`).toBeGreaterThan(0);
      expect(c.ambience?.music, `ch ${c.id}`).toBeTruthy();
      expect(c.ambience?.surface, `ch ${c.id}`).toBeTruthy();
    }
  });

  it("the set pieces bring their own soundscape", () => {
    for (const s of [RIDE, POKHARA, OUTSIDE, HOLD, SUNRISE, LAUNCH]) expect(s.ambience?.beds?.length).toBeGreaterThan(0);
    expect(HOLD.ambience).toBe(OUTSIDE.ambience); // the hold carries the dusk street on, no restart
    expect(POKHARA.ambience?.cues?.some((c) => c.sfx === "cheer")).toBe(true);
    expect(SUNRISE.ambience?.cues?.some((c) => c.sfx === "swell")).toBe(true);
    expect(LAUNCH.ambience?.cues?.some((c) => c.sfx === "cascade")).toBe(true);
  });

  it("the feet know the ground", () => {
    expect(surf(chapter1, 0, 0)).toBe("road");
    expect(surf(chapter1, 4, 0)).toBe("stone");
    expect(surf(chapter2, LAB.x, LAB.z)).toBe("stone");
    expect(surf(chapter2, 8, 10)).toBe("grass");
    expect(surf(chapter3, 0, 0)).toBe("wood");
    expect(surf(chapter4, 0, 0)).toBe("wood");
    expect(surf(chapter6, 0, 0)).toBe("carpet");
    expect(surf(chapterBreak, ROOM.x, ROOM.z)).toBe("wood");
    expect(surf(chapterBreak, 0, -112, groundY(0, -112))).toBe("wood"); // the bridge
    expect(surf(chapterBreak, TEAHOUSE.x, TEAHOUSE.z)).toBe("stone");
    expect(surf(chapter1, -3.0, -20)).toBe("road");
    expect(surf(chapter1, 3.6, -20)).toBe("stone"); // the pavement
    expect(surf(chapter2, 0, 5)).toBe("stone"); // the main path
    expect(surf(chapter2, 6, GATE_Z)).toBe("stone"); // the gate path
    expect(surf(chapter2, 11.6, 9.1)).toBe("road"); // the bike parking
    expect(surf(chapter2, -6, 10)).toBe("grass"); // the lawn
    expect(surf(chapter2, 0, 30)).toBe("stone"); // the main path, out to the south lawn
    expect(surf(chapter2, -8, 30)).toBe("stone"); // the court's concrete
    expect(surf(chapter2, -11, 7.4)).toBe("stone"); // the canteen floor
    expect(surf(chapter2, -11, 17)).toBe("stone"); // the library floor
    expect(surf(chapter2, 8.2, 27)).toBe("carpet"); // the expo's carpet
    expect(surf(chapter2, 2.25, 26.5)).toBe("stone"); // the path into the tent
    expect(surf(chapter2, 6, 38)).toBe("grass"); // the south lawn
    // the trail: stone steps where it climbs, gravel where it runs level, snow at the top
    const steep = TRAIL.find((p, i) => !p.bridge && p.y < 12 && i > 2 && Math.abs(TRAIL[i + 2].y - TRAIL[i - 2].y) / Math.hypot(TRAIL[i + 2].x - TRAIL[i - 2].x, TRAIL[i + 2].z - TRAIL[i - 2].z) > 0.2)!;
    expect(surf(chapterBreak, steep.x, steep.z, steep.y)).toBe("stone");
    const level = TRAIL.find((p, i) => !p.bridge && p.y < 12 && i > 2 && p.z < -10 && Math.abs(TRAIL[i + 2].y - TRAIL[i - 2].y) / Math.hypot(TRAIL[i + 2].x - TRAIL[i - 2].x, TRAIL[i + 2].z - TRAIL[i - 2].z) < 0.03)!;
    expect(surf(chapterBreak, level.x, level.z, level.y)).toBe("scree");
    expect(surf(chapterBreak, CAMP.x, CAMP.z, campY)).toBe("snow");
  });

  it("the trail: the river roars by the gorge and fades away; the wind grows with height; the room is quiet", () => {
    const at = (x: number, z: number): Here => ({ x, z, y: groundY(x, z), seq: -1 });
    const river = (h: Here) => bed(h, 1);
    expect(river(at(0, RIVER_Z + 8))).toBeGreaterThan(river(at(0, -40)) * 3);
    expect(river(at(CAMP.x, CAMP.z))).toBe(0);
    const wind = (h: Here) => bed(h, 3) + bed(h, 4);
    expect(wind(at(CAMP.x, CAMP.z))).toBeGreaterThan(wind(at(TRAIL_START[0], TRAIL_START[1])) * 1.8);
    const room = at(ROOM.x, ROOM.z);
    expect(river(room) + wind(room)).toBe(0);
    expect(bed(room, 0)).toBeGreaterThan(0);
  });
});
