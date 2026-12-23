// The game's one tune, written for it: eight bars of 6/8 in Bhupali on D, opening on a rising fifth. A bansuri carries it; strings, a plucked
// string, bells and a madal join when a scene has earned them. Scenes place it (SequenceSpec.score); between cues there is silence on purpose.
// Stepped by the game loop like the rest of the sound: paused with it, and in time with the pictures.
import type { AudioEngine } from "./audio";
import { bell, noiseHit, penta, pluck, tone, type Out } from "./sfx";

/** How it is played: alone (a flute by itself), thought (a few plucked notes), warm (flute over strings), low (strings, the tune underneath), full (everyone). */
export type Playing = "alone" | "thought" | "warm" | "low" | "full";
/** From `at` seconds into the scene: how, and which bars (default all eight, 0 to 8). */
export type Cue = [at: number, as: Playing, from?: number, to?: number];

const D4 = 293.66, D3 = D4 / 2;
/** Each bar's notes: [scale step, eighths]; six eighths a bar. */
export const TUNE: [number, number][][] = [
  [[0, 1], [3, 4], [4, 1]], [[3, 2], [2, 1], [1, 3]], [[0, 1], [2, 4], [3, 1]], [[1, 6]],
  [[0, 1], [3, 4], [4, 1]], [[5, 3], [4, 1], [3, 2]], [[2, 2], [1, 1], [2, 1], [1, 1], [-1, 1]], [[0, 6]],
];
const CHORDS = [[0, 3, 7], [-1, 2, 5], [2, 3, 5], [-2, 1, 3], [0, 3, 7], [-1, 2, 6], [-2, 1, 4], [0, 3, 5]];
const PACE: Record<Playing, number> = { alone: 0.46, thought: 0.42, warm: 0.41, low: 0.5, full: 0.355 }; // seconds an eighth

export class Score {
  private as: Playing = "alone"; private bar = 0; private to = 0; private t = 0; private step = -1; private last = 0;
  private notes: [number, number][] = []; private next = 0; // this bar's tune: what is left of it, and at which eighth the next note falls
  private out: GainNode | null = null;
  played = 0; // melody notes (for tests)
  constructor(private a: AudioEngine, private to_: Out) {}

  get playing() { return this.bar < this.to; }

  start(as: Playing, from = 0, to = TUNE.length) {
    this.as = as; this.bar = from; this.to = Math.min(to, TUNE.length); this.t = 0; this.step = -1; this.last = 0;
    this.stop(0.5, true);
  }

  /** Ends it: what is sounding fades over `secs`. */
  stop(secs = 0.5, starting = false) {
    if (!starting) this.to = this.bar = 0;
    const o = this.out; this.out = null;
    if (o) { o.gain.cancelScheduledValues(this.a.now); o.gain.setTargetAtTime(0, this.a.now, secs / 3); }
  }

  update(dt: number) {
    if (!this.playing || !this.a.ctx) return;
    const pace = PACE[this.as]; this.t += dt;
    while (this.playing && this.t >= (this.step + 1) * pace) { // every eighth that has come round
      this.step++;
      const k = this.step % 6; if (k === 0) { this.notes = [...TUNE[this.bar]]; this.next = 0; }
      if (this.a.playing) try { this.eighth(k, pace); } catch { /* no sound, no error */ } else if (k === this.next && this.notes.length) this.next += this.notes.shift()![1];
      if (k === 5) this.bar++;
    }
  }

  private bus(): Out {
    if (!this.out) { this.out = this.a.ctx!.createGain(); this.out.connect(this.to_.dry); if (this.to_.wet) { const w = this.a.ctx!.createGain(); w.gain.value = this.as === "alone" ? 0.7 : 0.45; this.out.connect(w); w.connect(this.to_.wet); } }
    return { dry: this.out };
  }

  private eighth(k: number, pace: number) {
    const a = this.a, g = this.bus().dry, as = this.as, chord = CHORDS[this.bar], full = as === "full", end = this.bar === TUNE.length - 1;
    if (k === this.next && this.notes.length) {
      const [s, n] = this.notes.shift()!; this.next += n;
      const f = penta(D4, s), dur = n * pace * (end ? 1.35 : 1); this.played++;
      if (as === "thought") { if (a.claim(1.6)) pluck(a, g, f, 0, 1.4, 0.16); }
      else if (as === "low") this.bow(f / 2, dur, 0.055);
      else this.flute(f * (full ? 2 : 1), dur, as === "alone" ? 0.1 : full ? 0.115 : 0.095);
      if (full && n > 2 && a.claim(1.6)) bell(a, g, f * 4, 0, 1.4, 0.03);
    }
    if (k === 0 && as !== "alone" && as !== "thought") for (const s of chord) this.bow(penta(D3, s), 6 * pace, full ? 0.04 : as === "low" ? 0.024 : 0.018, 0.55);
    if (full) {
      if (k % 2 === 1 && a.claim(0.8)) pluck(a, g, penta(D4, chord[(k >> 1) % 3]), 0, 0.7, 0.085);
      const m = [1, 0, 0.45, 0.8, 0, 0.55][k]; // the madal: the deep head on one and four, the small one between
      if (m && a.claim(0.3)) { if (k % 3 === 0) { tone(a, g, { freq: 118, to: 72, att: 0.004, dec: 0.26, peak: 0.24 * m }); noiseHit(a, g, { color: "brown", type: "lowpass", freq: 420, dec: 0.06, peak: 0.12 * m }); } else { tone(a, g, { freq: 330, to: 290, att: 0.002, dec: 0.09, peak: 0.08 * m }); noiseHit(a, g, { color: "pink", freq: 1500, q: 1.4, dec: 0.04, peak: 0.08 * m }); } }
    }
  }

  /** A bansuri's note: it leans in from the last one, breath on top, a slow vibrato once it is held. */
  private flute(f: number, dur: number, peak: number) {
    const a = this.a, ctx = a.ctx!, t = a.now, end = t + dur; if (!a.claim(dur + 0.3)) return;
    const g = ctx.createGain(), osc = ctx.createOscillator(), second = ctx.createOscillator(), g2 = ctx.createGain(), vib = ctx.createOscillator(), depth = ctx.createGain(), air = ctx.createBufferSource(), band = ctx.createBiquadFilter(), ag = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.09); g.gain.linearRampToValueAtTime(peak * 0.78, end - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, end + 0.25);
    const from = this.last && Math.abs(Math.log2(this.last / f)) < 1.1 ? this.last : f * 0.97; this.last = f;
    for (const [o, m] of [[osc, 1], [second, 2]] as const) { o.frequency.setValueAtTime(from * m, t); o.frequency.exponentialRampToValueAtTime(f * m, t + 0.075); }
    g2.gain.value = 0.16; osc.type = "sine"; second.type = "sine"; osc.connect(g); second.connect(g2); g2.connect(g);
    vib.frequency.value = 4.8; depth.gain.setValueAtTime(0, t); depth.gain.setValueAtTime(0, t + Math.min(0.35, dur * 0.5)); depth.gain.linearRampToValueAtTime(f * 0.007, t + dur * 0.9); vib.connect(depth); depth.connect(osc.frequency);
    air.buffer = a.noise("pink"); air.loop = true; band.type = "bandpass"; band.frequency.value = f * 2.4; band.Q.value = 1.6; ag.gain.value = 0.22; air.connect(band); band.connect(ag); ag.connect(g);
    g.connect(this.out!); for (const n of [osc, second, vib, air]) { n.start(t); n.stop(end + 0.3); }
  }

  /** Bowed strings: two slightly apart, dark, slow to speak. */
  private bow(f: number, dur: number, peak: number, att = 0.22) {
    const a = this.a, ctx = a.ctx!, t = a.now, end = t + dur; if (!a.claim(dur + 0.7)) return;
    const g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 0.4; lp.frequency.setValueAtTime(520, t); lp.frequency.linearRampToValueAtTime(this.as === "full" ? 1700 : 1000, t + dur * 0.6);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.setValueAtTime(peak, Math.max(t + att, end - 0.1)); g.gain.exponentialRampToValueAtTime(0.0001, end + 0.65);
    for (const d of [-6, 5]) { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.detune.value = d; o.connect(lp); o.start(t); o.stop(end + 0.7); }
    lp.connect(g); g.connect(this.out!);
  }
}
