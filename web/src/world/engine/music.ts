// The score: a soft generative pad on a pentatonic mode, with now and then a plucked note above it.
// It is stepped by the game loop (no timers), so it stops with the loop: paused, hidden, disposed.
import type { AudioEngine } from "./audio";
import { penta, type Out } from "./sfx";

/** Bhupali (Sa Re Ga Pa Dha), Durga (Sa Re Ma Pa Dha), Malkauns-like (Sa ga ma dha ni): the three moods. */
export const MODES = { bhupali: [0, 2, 4, 7, 9], durga: [0, 2, 5, 7, 9], malkauns: [0, 3, 5, 8, 10] } as const;
export type MusicSpec = { root: number; mode: keyof typeof MODES; every?: [number, number]; level?: number };

/** A chord: 2-3 scale steps from the low octave, never a cluster (steps at least 2 apart). */
export function pickChord(rand: () => number = Math.random): number[] {
  const n = rand() < 0.5 ? 2 : 3, out: number[] = [];
  let s = Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) { out.push(s); s += 2 + Math.floor(rand() * 2); }
  return out;
}

export class Music {
  private wait = 1.5; // the first chord comes soon after the chapter starts
  played = 0;
  constructor(private a: AudioEngine, private spec: MusicSpec, private to: Out) {}

  update(dt: number) {
    if ((this.wait -= dt) > 0) return;
    const [lo, hi] = this.spec.every ?? [6, 10];
    this.wait = lo + Math.random() * (hi - lo);
    if (!this.a.ctx || !this.a.playing) return;
    try { this.chord(); } catch { /* no sound, no error */ }
  }

  private chord() {
    const a = this.a, ctx = a.ctx!, { root, mode } = this.spec, scale = MODES[mode] as readonly number[];
    const att = 3, hold = 2, rel = 4.5, dur = att + hold + rel, lvl = (this.spec.level ?? 1) * 0.06;
    const steps = pickChord();
    if (!a.claim(dur)) return;
    this.played++;
    const t = a.now, lp = ctx.createBiquadFilter(), g = ctx.createGain();
    lp.type = "lowpass"; lp.frequency.value = 900; lp.Q.value = 0.5;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(lvl, t + att);
    g.gain.setValueAtTime(lvl, t + att + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g); g.connect(this.to.dry);
    if (this.to.wet) { const s = ctx.createGain(); s.gain.value = 0.6; g.connect(s); s.connect(this.to.wet); }
    const notes = [...steps.map((s) => penta(root, s, scale)), root / 2]; // the chord over a low drone of the tonic
    for (const f of notes) for (const [type, det] of [["triangle", -5], ["sine", 6]] as const) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det + (Math.random() - 0.5) * 4;
      o.connect(lp); o.start(t); o.stop(t + dur + 0.1);
    }
    if (Math.random() < 0.55 && a.claim(2)) { // a single plucked note above, like a far-off sarangi phrase's first note
      const at = t + 1 + Math.random() * 3, f = penta(root * 2, Math.floor(Math.random() * 5), scale);
      const o = ctx.createOscillator(), pg = ctx.createGain();
      o.type = "triangle"; o.frequency.value = f;
      pg.gain.setValueAtTime(0.0001, at); pg.gain.linearRampToValueAtTime(lvl * 0.5, at + 0.01); pg.gain.exponentialRampToValueAtTime(0.0001, at + 1.8);
      o.connect(pg); pg.connect(this.to.dry);
      if (this.to.wet) pg.connect(this.to.wet);
      o.start(at); o.stop(at + 1.9);
    }
  }
}
