import { describe, expect, it } from "vitest";
import { chapter1 } from "./ch1";
import { chapter2 } from "./ch2";
import { chapter3 } from "./ch3";
import { chapter4 } from "./ch4";
import { chapterBreak as chapter5 } from "./ch-break";
import { chapter6 } from "./ch6";
import { chapter7 } from "./ch7";
import { chapter8 } from "./ch8";
import { LAB } from "./ch2-scene";

describe("the backpack is worn only where it's needed", () => {
  it("on the way to school, on campus and on the trek; not in the lab or your room", () => {
    expect(chapter1.bag!(0, -30)).toBe(true);
    expect([chapter2.bag!(0, 12), chapter2.bag!(LAB.x, LAB.z)]).toEqual([true, false]);
    expect([chapter5.bag!(0, -45), chapter5.bag!(-400, 0)]).toEqual([true, false]);
    expect([chapter8.bag!(0, -27.6), chapter8.bag!(80, 40)]).toEqual([true, false]);
  });
  it("never with the suit (the offices, the embassy); at the airport, once you have left home with it (ch7.test)", () => {
    for (const c of [chapter3, chapter4, chapter6]) expect(c.bag).toBeUndefined();
    expect(chapter7.bag!(chapter7.spawn.x, chapter7.spawn.z)).toBe(false);
  });
});
