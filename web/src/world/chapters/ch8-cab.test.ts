import { expect, it } from "vitest";
import { CabShift, HELLO, BYE, type Spot } from "./ch8-cab";

const SPOTS: Spot[] = [[0, 0], [50, 0], [100, 0], [200, 0], [250, 0], [-150, 0]];
const seq = (xs: number[]) => { let i = 0; return () => xs[i++ % xs.length]; };
const drive = (s: CabShift, to: Spot, secs: number, wanted = false) => { const ev = []; for (let t = 0; t < secs; t += 0.1) ev.push(...s.step(0.1, { x: to[0], z: to[1], speed: 0 }, wanted)); return ev; };

it("a fare: waiting at a kerb 35-110 m off; stop beside them and they get in (a line), the marker moves to their stop; there, paid with a tip for a quick clean ride; the next fare comes", () => {
  const s = new CabShift(SPOTS, seq([0.1, 0.5]), [0, 0]);
  expect(s.state).toBe("pickup"); const from = s.target()!;
  expect(Math.hypot(from[0], from[1])).toBeGreaterThan(35); expect(Math.hypot(from[0], from[1])).toBeLessThan(110);
  expect(s.step(0.1, { x: from[0] + 20, z: from[1], speed: 0 }, false)).toEqual([]); // too far: nothing
  const inEv = drive(s, from, 1);
  expect(inEv.some((e) => e.boarded && HELLO.includes(e.line!.text))).toBe(true); expect(s.state).toBe("ride");
  const to = s.target()!; expect(Math.hypot(to[0] - from[0], to[1] - from[1])).toBeGreaterThan(120);
  expect(s.hud().label).toMatch(/Cab · Fare \$\d+\.\d\d · \d:\d\d · Shift \$0\.00/);
  const meter = s.meter(), paid = drive(s, to, 1).find((e) => e.paid !== undefined)!;
  expect(paid.paid).toBeGreaterThan(meter); expect(paid.toast).toMatch(/tip/); expect(BYE).toContain(paid.line!.text); // a tip
  expect(s.fares).toBe(1); expect(s.earnings).toBe(paid.paid);
  drive(s, to, 3.2); expect(s.state).toBe("pickup"); // the next one, until you clock off
  expect(s.summary().sub).toMatch(/^1 fare · \$\d+\.\d\d earned · best tip/);
});

it("knocks come off the fare (and lose the tip); wanted mid-ride, the passenger bails with no pay", () => {
  const s = new CabShift(SPOTS, seq([0.1, 0.5]), [0, 0]);
  drive(s, s.target()!, 1); const clean = s.meter(); s.hit(); s.hit();
  expect(s.meter()).toBeLessThan(clean);
  const paid = drive(s, s.target()!, 1).find((e) => e.paid !== undefined)!; expect(paid.toast).not.toMatch(/tip/);
  drive(s, [0, 0], 3.2); drive(s, s.target()!, 1); expect(s.state).toBe("ride");
  const bail = s.step(0.1, { x: 0, z: 0, speed: 8 }, true);
  expect(bail.some((e) => e.bailed)).toBe(true); expect(s.target()).toBeNull(); expect(s.fares).toBe(1);
});
