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

/** An odd job's shape (the same frame for each): who you pick up and drop, where, the words on the HUD and the card. */
export interface Profile {
  kind: "cab" | "food" | "tow"; who: string; hello: string[]; bye: string[]; bail: string;
  from?: Spot[]; to?: Spot[]; // where pickups wait and drops go (default: the shift's spots)
  meter: string; name: string; unit: [string, string]; card: string; next: string; pay: number; // pay: x the cab's rates
}
export const CAB: Profile = { kind: "cab", who: "Passenger", hello: HELLO, bye: BYE, bail: BAIL, meter: "Fare", name: "Cab", unit: ["fare", "fares"], card: "Cab shift over", next: "Next fare: see the marker.", pay: 1 };
export const FOOD = (from: Spot[], to: Spot[]): Profile => ({
  kind: "food", who: "Order", from, to, meter: "Order", name: "Delivery", unit: ["delivery", "deliveries"], card: "Delivery shift over", next: "New order up: see the marker.", pay: 0.8,
  hello: ["Order's up! Still hot, so step on it (gently).", "Two curries, one dal. Don't let them spill!", "Pizza for the house by the park. Go go go!", "Momos to go. They're best in ten minutes."],
  bye: ["Still warm! Thank you!", "Oh, that smells amazing. Thanks!", "Right on time. Here's a little extra.", "Perfect. Dinner is saved."],
  bail: "Police behind you? The order's cancelled.",
});
export const TOW = (from: Spot[], garage: Spot): Profile => ({
  kind: "tow", who: "Driver", from, to: [garage], meter: "Tow", name: "Tow", unit: ["tow", "tows"], card: "Tow shift over", next: "Another breakdown: see the marker.", pay: 1.4,
  hello: ["Thanks for coming! It just died on me.", "Flat battery, flat mood. Thanks for the tow.", "It made a noise, then no noise at all.", "You're a hero. The garage, please."],
  bye: ["Garage: we'll take it from here. Nice towing!", "Garage: on the lift it goes. Thanks!", "Garage: easy does it. Good job.", "Garage: another one for the queue. Cheers!"],
  bail: "Police behind you? Leave the car, they'll sort it.",
});

const PAY = { base: 3, per100: 2.2, bonusPerS: 0.15, hit: 1.5 }; // $: flag fall, per 100 m, per second to spare, per knock
const STOP = 1.4, NEAR = 5.5, HOLD = 0.5; // m/s, m, s: stopped beside them this long

export class CabShift {
  state: "pickup" | "ride" | "wait" = "pickup";
  fare: Fare; earnings = 0; fares = 0; bestTip = 0; private hold = 0; private wait = 0; private n = 0;
  constructor(public spots: Spot[], private rnd: () => number, at: Spot, public p: Profile = CAB) { this.fare = this.next(at); }
  /** A new fare: a kerb 35-110 m from you, going 120 m+ across town. */
  private next(at: Spot): Fare {
    const pick = (list: Spot[], ok: (s: Spot) => boolean) => { const c = list.filter(ok); return c.length ? c[Math.floor(this.rnd() * c.length)] : list[Math.floor(this.rnd() * list.length)]; };
    const from = pick(this.p.from ?? this.spots, (s) => { const d = Math.hypot(s[0] - at[0], s[1] - at[1]); return d > 35 && d < 110; });
    const to = pick(this.p.to ?? this.spots, (s) => Math.hypot(s[0] - from[0], s[1] - from[1]) > 120);
    const d = Math.hypot(to[0] - from[0], to[1] - from[1]);
    return { from, to, who: this.n++, base: (PAY.base + (d / 100) * PAY.per100) * this.p.pay, limit: d / 6 + 30, t: 0, hits: 0 }; // (by road it is longer than as the crow flies)
  }
  /** Where the marker points: the fare waiting, or their drop-off. Null between fares. */
  target(): Spot | null { return this.state === "wait" ? null : this.state === "pickup" ? this.fare.from : this.fare.to; }
  /** The meter now: what this ride would pay at the line (without the tip). */
  meter() { const f = this.fare; return Math.max(PAY.base, f.base + Math.max(0, f.limit - f.t) * PAY.bonusPerS - f.hits * PAY.hit); }
  /** Something got hit with the fare aboard: it comes off the fare. */
  hit() { if (this.state === "ride") this.fare.hits++; }
  step(dt: number, car: { x: number; z: number; speed: number }, wanted: boolean): CabEv[] {
    const out: CabEv[] = [], f = this.fare;
    if (this.state === "wait") { if ((this.wait -= dt) <= 0) { this.fare = this.next([car.x, car.z]); this.state = "pickup"; out.push({ toast: this.p.next }); } return out; }
    const goal = this.state === "pickup" ? f.from : f.to, near = Math.hypot(goal[0] - car.x, goal[1] - car.z) < NEAR && Math.abs(car.speed) < STOP;
    this.hold = near ? this.hold + dt : 0;
    if (this.state === "ride") {
      f.t += dt;
      if (wanted) { this.state = "wait"; this.wait = 6; out.push({ bailed: true, toast: this.p.kind === "cab" ? "Your fare bailed. No pay." : "Job called off. No pay.", line: { who: this.p.who, text: this.p.bail } }); return out; }
    }
    if (this.hold < HOLD) return out;
    this.hold = 0;
    if (this.state === "pickup") { this.state = "ride"; out.push({ boarded: true, line: { who: this.p.who, text: this.p.hello[f.who % this.p.hello.length] } }); return out; }
    const pay = this.meter(), tip = f.hits === 0 && f.t < f.limit ? Math.round((pay * 0.15 + 1) * 100) / 100 : 0, total = Math.round((pay + tip) * 100) / 100;
    this.earnings = Math.round((this.earnings + total) * 100) / 100; this.fares++; this.bestTip = Math.max(this.bestTip, tip);
    this.state = "wait"; this.wait = 3;
    out.push({ paid: total, line: { who: this.p.kind === "tow" ? "Garage" : this.p.who === "Order" ? "Customer" : this.p.who, text: this.p.bye[f.who % this.p.bye.length] }, toast: `Paid $${total.toFixed(2)}${tip ? ` (tip $${tip.toFixed(2)})` : ""}` });
    return out;
  }
  /** The HUD meter: the fare, the time to spare, the shift's takings. value: the time left, 0-100. */
  hud(): { label: string; value: number } {
    const f = this.fare, left = Math.max(0, f.limit - f.t), mmss = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, "0")}`;
    if (this.state === "ride") return { label: `${this.p.meter} $${this.meter().toFixed(2)} · ${mmss}`, value: Math.round((left / f.limit) * 100) }; // (short: it fits a phone's HUD)
    return { label: `${this.p.name} · Shift $${this.earnings.toFixed(2)}`, value: 100 };
  }
  /** The card when you clock off. */
  summary() { return { title: this.p.card, sub: `${this.fares} ${this.p.unit[this.fares === 1 ? 0 : 1]} · $${this.earnings.toFixed(2)} earned${this.bestTip ? ` · best tip $${this.bestTip.toFixed(2)}` : ""}`, tag: "Odd job" }; }
}
