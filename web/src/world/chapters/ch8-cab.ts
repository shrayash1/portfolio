// Ch.8's odd job (tested apart from the scene): driving a cab. Take a taxi and the shift starts: a fare waits at a marked
// kerb; pull up beside them and stop, they get in (a line), and the marker moves to their drop-off across town. The meter
// runs with the distance; a quick ride earns a time bonus, a smooth one (nothing hit) a tip; every knock costs. Wanted
// mid-ride, they bail. Fare after fare until you get out of the cab: then a small summary card. Money is flavour only.

export type Spot = [number, number];
export type CabEv = { toast?: string; line?: { who: string; text: string }; paid?: number; bailed?: boolean; boarded?: boolean };
export type Fare = { from: Spot; to: Spot; who: number; base: number; limit: number; t: number; hits: number };

/** The passengers' first lines (in) and last lines (out): short, friendly, never the same twice in a row. */
export const HELLO = [
  "Hi! Downtown's fine, I'll point the way.", "Thanks for stopping. I'm running a bit late.", "Oh good, a cab. My feet are done.",
  "Hey there. No rush, but also... some rush.", "Hi! The address is on the map, right?", "Evening! Long day at work.",
  "Thanks. Mind the potholes on the way, please.", "Hi, I've got groceries melting. Ha.", "Hello! First time in a cab here.",
  "Hey! Could you take the scenic-ish route?", "Hi. Interview tomorrow, so, good vibes only.", "Thanks for pulling over!",
];
export const BYE = [
  "Perfect, thanks! Have a good one.", "That was quick. Here you go.", "Thanks! Keep the change.", "Great ride. Good luck out there.",
  "Made it! You're a lifesaver.", "Thanks, drive safe.", "Right on time. Cheers!", "Nice driving. See you around.",
  "Thanks! I'll tell my friends.", "Here's my stop. Take care!", "Smooth. Thank you!", "That's me. Have a great night!",
];
export const BAIL = "Police lights behind us? I'm out. No fare.";

const PAY = { base: 3, per100: 2.2, bonusPerS: 0.15, hit: 1.5 }; // $: flag fall, per 100 m, per second to spare, per knock
const STOP = 1.4, NEAR = 5.5, HOLD = 0.5; // m/s, m, s: stopped beside them this long

export class CabShift {
  state: "pickup" | "ride" | "wait" = "pickup";
  fare: Fare; earnings = 0; fares = 0; bestTip = 0; private hold = 0; private wait = 0; private n = 0;
  constructor(public spots: Spot[], private rnd: () => number, at: Spot) { this.fare = this.next(at); }
  /** A new fare: a kerb 35-110 m from you, going 120 m+ across town. */
  private next(at: Spot): Fare {
    const pick = (ok: (s: Spot) => boolean) => { const c = this.spots.filter(ok); return c.length ? c[Math.floor(this.rnd() * c.length)] : this.spots[Math.floor(this.rnd() * this.spots.length)]; };
    const from = pick((s) => { const d = Math.hypot(s[0] - at[0], s[1] - at[1]); return d > 35 && d < 110; });
    const to = pick((s) => Math.hypot(s[0] - from[0], s[1] - from[1]) > 120);
    const d = Math.hypot(to[0] - from[0], to[1] - from[1]);
    return { from, to, who: this.n++, base: PAY.base + (d / 100) * PAY.per100, limit: d / 6 + 30, t: 0, hits: 0 }; // (by road it is longer than as the crow flies)
  }
  /** Where the marker points: the fare waiting, or their drop-off. Null between fares. */
  target(): Spot | null { return this.state === "wait" ? null : this.state === "pickup" ? this.fare.from : this.fare.to; }
  /** The meter now: what this ride would pay at the line (without the tip). */
  meter() { const f = this.fare; return Math.max(PAY.base, f.base + Math.max(0, f.limit - f.t) * PAY.bonusPerS - f.hits * PAY.hit); }
  /** Something got hit with the fare aboard: it comes off the fare. */
  hit() { if (this.state === "ride") this.fare.hits++; }
  step(dt: number, car: { x: number; z: number; speed: number }, wanted: boolean): CabEv[] {
    const out: CabEv[] = [], f = this.fare;
    if (this.state === "wait") { if ((this.wait -= dt) <= 0) { this.fare = this.next([car.x, car.z]); this.state = "pickup"; out.push({ toast: "Next fare: see the marker." }); } return out; }
    const goal = this.state === "pickup" ? f.from : f.to, near = Math.hypot(goal[0] - car.x, goal[1] - car.z) < NEAR && Math.abs(car.speed) < STOP;
    this.hold = near ? this.hold + dt : 0;
    if (this.state === "ride") {
      f.t += dt;
      if (wanted) { this.state = "wait"; this.wait = 6; out.push({ bailed: true, toast: "Your fare bailed. No pay.", line: { who: "Passenger", text: BAIL } }); return out; }
    }
    if (this.hold < HOLD) return out;
    this.hold = 0;
    if (this.state === "pickup") { this.state = "ride"; out.push({ boarded: true, line: { who: "Passenger", text: HELLO[f.who % HELLO.length] } }); return out; }
    const pay = this.meter(), tip = f.hits === 0 && f.t < f.limit ? Math.round((pay * 0.15 + 1) * 100) / 100 : 0, total = Math.round((pay + tip) * 100) / 100;
    this.earnings = Math.round((this.earnings + total) * 100) / 100; this.fares++; this.bestTip = Math.max(this.bestTip, tip);
    this.state = "wait"; this.wait = 3;
    out.push({ paid: total, line: { who: "Passenger", text: BYE[f.who % BYE.length] }, toast: `Paid $${total.toFixed(2)}${tip ? ` (tip $${tip.toFixed(2)})` : ""}` });
    return out;
  }
  /** The HUD meter: the fare, the time to spare, the shift's takings. value: the time left, 0-100. */
  hud(): { label: string; value: number } {
    const f = this.fare, left = Math.max(0, f.limit - f.t), mmss = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, "0")}`;
    if (this.state === "ride") return { label: `Fare $${this.meter().toFixed(2)} · ${mmss}`, value: Math.round((left / f.limit) * 100) }; // (short: it fits a phone's HUD)
    return { label: `Cab · Shift $${this.earnings.toFixed(2)}`, value: 100 };
  }
  /** The card when you clock off. */
  summary() { return { title: "Cab shift over", sub: `${this.fares} fare${this.fares === 1 ? "" : "s"} · $${this.earnings.toFixed(2)} earned${this.bestTip ? ` · best tip $${this.bestTip.toFixed(2)}` : ""}`, tag: "Odd job" }; }
}
