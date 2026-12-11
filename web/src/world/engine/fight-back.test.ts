import { describe, expect, it } from "vitest";
import { Brawler, FIGHT, canFight, hashId, isFeisty, YOUNG_MODELS } from "./fight-back";
import { PUNCH_HIT_AT } from "./punch";
import { Wanted, STAR_AT } from "./wanted";
import { Stamina } from "./stamina";

const run = (b: Brawler, t0: number, secs: number, dist = 1, dt = 1 / 60) => { const ev: { t: number; land?: string; start?: boolean; calmed?: boolean }[] = []; for (let t = t0; t < t0 + secs; t += dt) { const r = b.step(dt, t, dist, true); if (r.land || r.start || r.calmed) ev.push({ t: +(t - t0).toFixed(2), ...r }); } return ev; };

describe("who is feisty", () => {
  it("is fixed by the id's hash, about 1 in 5, and needs no random draws", () => {
    const ids = Array.from({ length: 500 }, (_, k) => `ch8-ped-${k}`), n = ids.filter((i) => isFeisty(i, "male-32")).length;
    expect(n).toBeGreaterThan(70); expect(n).toBeLessThan(130);
    expect(isFeisty("ch8-ped-0", "male-32")).toBe(isFeisty("ch8-ped-0", "male-32")); expect(hashId("ch8-ped-0") % FIGHT.odds).toBe(0);
  });
  it("never the young models, story people or seated ones", () => {
    for (const m of YOUNG_MODELS) { expect(canFight(m)).toBe(false); expect(isFeisty("ch8-ped-0", `journey/npcs/${m}.glb`)).toBe(false); }
    expect(canFight("male-32")).toBe(true); expect(canFight("male-32", { story: true })).toBe(false); expect(canFight("female-31", { seated: true })).toBe(false);
  });
});

describe("the fight state machine", () => {
  it("a feisty one: idle, angry on the first hit, swings (hit at 0.17 s), cools 0.9-1.4 s, swings again, calms 6 s after the last hit", () => {
    const b = new Brawler({ feisty: true, rand: () => 0 });
    expect(b.angry).toBe(false); expect(b.step(0.1, 0, 1, true)).toEqual({});
    expect(b.hit(0)).toBe(true); expect(b.angry).toBe(true);
    const ev = run(b, 0, 4);
    const lands = ev.filter((e) => e.land), starts = ev.filter((e) => e.start);
    expect(starts[0].t).toBeCloseTo(0.35, 1); expect(lands[0].t - starts[0].t).toBeCloseTo(PUNCH_HIT_AT, 1);
    expect(starts[1].t - starts[0].t).toBeCloseTo(0.45 + 0.9, 1); // the swing, then the cooldown (rand 0 -> 0.9 s)
    expect(lands[0].land).toBe("punch");
    expect(ev.at(-1)?.calmed).toBeUndefined();
    expect(run(b, 6.01, 0.1).some((e) => e.calmed)).toBe(true); expect(b.angry).toBe(false);
  });
  it("the cooldown is 0.9-1.4 s by chance", () => {
    for (const [r, want] of [[0, 0.9], [1, 1.4]] as const) { const b = new Brawler({ feisty: true, rand: () => r }); b.hit(0); const ev = run(b, 0, 3); expect(ev.filter((e) => e.start)[1].t - ev.filter((e) => e.start)[0].t).toBeCloseTo(0.45 + want, 1); }
  });
  it("no land when out of range, calm when you are over 12 m away", () => {
    const b = new Brawler({ feisty: true, rand: () => 0 }); b.hit(0);
    expect(run(b, 0, 2, 2).some((e) => e.land)).toBe(false);
    expect(b.step(0.01, 2, 13, true).calmed).toBe(true); expect(b.angry).toBe(false);
  });
  it("another punch while angry keeps it angry past 6 s", () => {
    const b = new Brawler({ feisty: true, rand: () => 0 }); b.hit(0); b.hit(5); expect(b.step(0.01, 8, 1, true).calmed).toBeUndefined(); expect(b.angry).toBe(true);
  });
  it("others: calm at first; the 3rd hit in 10 s angers; the 2nd has a 1 in 3 chance; hits older than 10 s do not count", () => {
    const calm = new Brawler({ rand: () => 0.9 }); expect(calm.hit(0)).toBe(false); expect(calm.hit(1)).toBe(false); expect(calm.hit(2)).toBe(true);
    const lucky = new Brawler({ rand: () => 0.2 }); lucky.hit(0); expect(lucky.hit(1)).toBe(true);
    const slow = new Brawler({ rand: () => 0.9 }); slow.hit(0); slow.hit(5); expect(slow.hit(12)).toBe(false);
  });
});

describe("police", () => {
  it("angry at the first hit; shoves; the 2nd hit within 6 s makes the next blow a tackle", () => {
    const b = new Brawler({ cop: true, rand: () => 0 });
    expect(b.hit(0)).toBe(true);
    expect(run(b, 0, 1).find((e) => e.land)?.land).toBe("shove");
    b.hit(2);
    expect(run(b, 2, 2).find((e) => e.land)?.land).toBe("tackle");
    const late = new Brawler({ cop: true, rand: () => 0 }); late.hit(0); late.hit(7); // too late: only one in the window
    expect(run(late, 7, 1).find((e) => e.land)?.land).toBe("shove");
  });
  it("a tackle raises the wanted level by exactly one star and costs stamina; it never kills the stamina below 0", () => {
    const w = new Wanted(); w.add("offence"); expect(w.stars).toBe(1); w.raise(); expect(w.stars).toBe(2); expect(w.heat).toBe(STAR_AT[1]);
    const w5 = new Wanted(); for (let k = 0; k < 8; k++) w5.raise(); expect(w5.stars).toBe(5);
    const s = new Stamina(); s.hit(FIGHT.tackleStamina); expect(s.v).toBeCloseTo(0.75); s.hit(5); expect(s.v).toBe(0);
  });
});
