// The car you drive, as a continuous sound: the engine firing, the road under it, the tyres past their grip.
import type { AudioEngine } from "./audio";

const REF = 3000; // the rev count the engine loop is made at; playback speed follows the revs
const FIRES = 64; // 16 turns of a four-cylinder: long enough that no pattern is heard

/** A loop of an engine firing: one damped thump and a puff of exhaust per cylinder, no two quite alike (that's what a plain oscillator lacks). */
export function engineLoop(ctx: BaseAudioContext): AudioBuffer {
  const sr = ctx.sampleRate, gap = (30 / REF) * sr, n = Math.round(gap * FIRES), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
  const cyl = [1, 0.8, 0.93, 0.74], tail = Math.round(sr * 0.03);
  for (let k = 0; k < FIRES; k++) {
    const at = Math.round(k * gap + (Math.random() - 0.5) * gap * 0.06), amp = cyl[k % 4] * (0.9 + Math.random() * 0.2);
    let puff = 0;
    for (let i = 0; i < tail; i++) {
      const t = i / sr; puff += (Math.random() * 2 - 1 - puff) * 0.35;
      const thump = Math.sin(2 * Math.PI * 95 * t) * Math.exp(-t * 130) + 0.55 * Math.sin(2 * Math.PI * 230 * t) * Math.exp(-t * 190) + 0.3 * Math.sin(2 * Math.PI * 520 * t) * Math.exp(-t * 300);
      d[(at + i + n) % n] += amp * (thump + puff * 0.5 * Math.exp(-t * 260)); // wraps round, so the loop has no seam
    }
  }
  let peak = 0; for (const v of d) peak = Math.max(peak, Math.abs(v));
  if (peak) for (let i = 0; i < n; i++) d[i] /= peak;
  return b;
}

type Loop = { src: AudioBufferSourceNode; f: BiquadFilterNode; g: GainNode };
type Drive = { engine: number | null; rpm?: number; load?: number; screech?: number };

export class CarSound {
  private motor: Loop | null = null;
  private road: Loop | null = null;
  private tyres: { src: AudioBufferSourceNode; tones: BiquadFilterNode[]; g: GainNode } | null = null;
  private on = false; private catches = 0; // when the engine catches, after the starter
  constructor(private a: AudioEngine, private out: AudioNode) {}

  private loop(buffer: AudioBuffer, freq: number): Loop {
    const ctx = this.a.ctx!, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buffer; src.loop = true; f.type = "lowpass"; f.frequency.value = freq; g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(this.out); src.start(0);
    return { src, f, g };
  }

  /** engine: the speed (m/s) while driving, null on foot. Made on first use, silent on foot. */
  update({ engine, rpm, load = 0.5, screech = 0 }: Drive) {
    if (engine === null && !this.motor) return;
    try {
      const a = this.a, t = a.now, on = engine !== null, v = Math.abs(engine ?? 0);
      this.motor ??= this.loop(engineLoop(a.ctx!), 600);
      this.road ??= this.loop(a.noise("pink"), 500);
      if (on && !this.on) this.catches = t + 0.55;
      this.on = on;
      if (on) {
        const revs = rpm ?? 1100 + (v % 7) * 330 + v * 45; // no rev counter: a hint of gears from the speed
        this.motor.src.playbackRate.setTargetAtTime(revs / REF, t, 0.04);
        this.motor.f.frequency.setTargetAtTime(350 + revs * 0.22 + load * 1500, t, 0.07); // throttle open: brighter
        this.road.f.frequency.setTargetAtTime(300 + v * 35, t, 0.2);
      }
      this.motor.g.gain.setTargetAtTime(on && t >= this.catches ? 0.1 + load * 0.09 : 0, t, 0.1);
      this.road.g.gain.setTargetAtTime(on ? 0.12 * Math.min(1, v / 28) ** 1.5 : 0, t, 0.2);
      this.squeal(on ? Math.min(1, screech) : 0);
    } catch { /* no car sound */ }
  }

  /** Rubber sliding: noise ringing at two close pitches that climb with the slip. */
  private squeal(level: number) {
    if (level <= 0 && !this.tyres) return;
    const ctx = this.a.ctx!, t = this.a.now;
    if (!this.tyres) {
      const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = this.a.noise("white"); src.loop = true; g.gain.value = 0;
      const tones = [22, 26].map((q) => { const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = q; src.connect(f); f.connect(g); return f; });
      g.connect(this.out); src.start(0); this.tyres = { src, tones, g };
    }
    const flutter = 1 + (Math.random() - 0.5) * 0.07;
    this.tyres.tones.forEach((f, i) => f.frequency.setTargetAtTime([860, 1290][i] * (1 + level * 0.2) * flutter, t, 0.03));
    this.tyres.g.gain.setTargetAtTime(level * 0.55, t, 0.06);
  }

  dispose() {
    for (const l of [this.motor, this.road, this.tyres]) try { l?.src.stop(this.a.now + 0.2); } catch { /* stopped */ }
    this.motor = this.road = this.tyres = null;
  }
}
