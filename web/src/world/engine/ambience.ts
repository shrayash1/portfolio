// A chapter's soundscape: ambience beds and spot sounds, the music, footsteps, and the story one-shots.
// One Soundscape per Game; it is stepped by the game loop (no timers) and dispose() silences and stops all of it.
import type { AudioEngine, NoiseColor } from "./audio";
import { footstep, play, type Out, type SfxName, type Surface } from "./sfx";
import { Music, type MusicSpec } from "./music";
import { Footfall } from "./footfall";
import { Score, type Cue } from "./score";

/** Where the listener is: the player's spot, and the playing sequence's progress (0..1), or -1 when none plays. */
export type Here = { x: number; y: number; z: number; seq: number };
/** A continuous layer: looped noise (or a tone) through a filter, slowly breathing (wobble 0..1), its level by place. */
export type Bed = { noise?: NoiseColor; tone?: { type: OscillatorType; freq: number }; filter?: BiquadFilterType; freq: number; q?: number; gain: number; wobble?: number; level?: (h: Here) => number };
/** A sound now and then: every [min, max] seconds, its level by place (nothing below 0.05). */
export type Spot = { sfx: SfxName; every: [number, number]; gain?: number; pan?: number; level?: (h: Here) => number };
export interface AmbienceSpec {
  beds?: Bed[];
  spots?: Spot[];
  music?: MusicSpec;
  surface?: Surface | ((x: number, z: number, y: number) => Surface); // what the feet walk on (default stone)
  room?: number | ((x: number, z: number, y: number) => number); // how much the walls give back: 0 outdoors, ~.15 a room, ~.4 a hall
  cues?: { at: number; sfx: SfxName; gain?: number }[]; // a sequence's one-shots, at its progress 0..1
}

/** Seconds between footsteps at a speed (m/s): ~2.8 steps/s walking (2.6 m/s), ~4.8 running (7 m/s). */
export const stepInterval = (speed: number) => 1 / (1.6 + 0.45 * speed);
export const STEP_MIN_SPEED = 0.6;
const R = (a: number, b: number) => a + Math.random() * (b - a);

type Outs = { music: GainNode; score: GainNode; amb: GainNode; sfx: GainNode; verb: GainNode };

class Layer {
  private beds: { spec: Bed; lvl: GainNode; nodes: AudioScheduledSourceNode[] }[] = [];
  private spots: { spec: Spot; wait: number }[];
  private fired = new Set<number>();
  private since = 1;
  constructor(private a: AudioEngine, readonly spec: AmbienceSpec, private out: Outs) {
    this.spots = (spec.spots ?? []).map((s) => ({ spec: s, wait: R(s.every[0] * 0.3, s.every[1]) }));
    const ctx = a.ctx!;
    for (const b of spec.beds ?? []) {
      const nodes: AudioScheduledSourceNode[] = [];
      let src: AudioScheduledSourceNode;
      if (b.tone) { const o = ctx.createOscillator(); o.type = b.tone.type; o.frequency.value = b.tone.freq; src = o; }
      else { const s = ctx.createBufferSource(); s.buffer = a.noise(b.noise ?? "pink"); s.loop = true; s.playbackRate.value = R(0.97, 1.03); src = s; }
      if (b.tone) src.start(0); else (src as AudioBufferSourceNode).start(0, R(0, 1.9)); // noise from a random spot in the loop
      const f = ctx.createBiquadFilter(), wob = ctx.createGain(), lvl = ctx.createGain();
      f.type = b.filter ?? "lowpass"; f.frequency.value = b.freq; f.Q.value = b.q ?? 0.7;
      lvl.gain.value = 0;
      src.connect(f); f.connect(wob); wob.gain.value = 1 - (b.wobble ?? 0) / 2; wob.connect(lvl); lvl.connect(out.amb);
      nodes.push(src);
      if (b.wobble) { // a slow swell so a bed never sounds like a held note
        const lfo = ctx.createOscillator(), d = ctx.createGain();
        lfo.frequency.value = R(0.05, 0.16); d.gain.value = Math.min(0.9, b.wobble) / 2; // swings 1-w .. 1: never above the set level
        lfo.connect(d); d.connect(wob.gain); lfo.start(0); nodes.push(lfo);
      }
      this.beds.push({ spec: b, lvl, nodes });
    }
  }

  update(dt: number, h: Here, fade: number) {
    const a = this.a;
    if ((this.since += dt) >= 0.1) { // levels follow the listener ten times a second, smoothly
      this.since = 0;
      for (const b of this.beds) b.lvl.gain.setTargetAtTime(b.spec.gain * (b.spec.level?.(h) ?? 1) * fade, a.now, 0.35);
    }
    if (fade < 0.5) return;
    for (const s of this.spots) {
      if ((s.wait -= dt) > 0) continue;
      s.wait = R(s.spec.every[0], s.spec.every[1]);
      const l = s.spec.level?.(h) ?? 1;
      if (l > 0.05) play(a, s.spec.sfx, { dry: this.out.amb, wet: this.out.verb }, { gain: (s.spec.gain ?? 1) * l, pan: s.spec.pan ?? R(-0.6, 0.6) });
    }
    (this.spec.cues ?? []).forEach((c, i) => {
      if (h.seq >= c.at && h.seq < 1 && !this.fired.has(i)) { this.fired.add(i); play(a, c.sfx, { dry: this.out.sfx, wet: this.out.verb }, { gain: c.gain }); }
    });
  }

  /** Fades the beds out over `secs` and stops them. */
  dispose(secs = 0) {
    const t = this.a.now;
    for (const b of this.beds) {
      b.lvl.gain.setTargetAtTime(0, t, Math.max(0.01, secs / 4));
      for (const n of b.nodes) try { n.stop(t + secs + 0.05); } catch { /* already stopped */ }
    }
    this.beds = [];
  }
}

/** feet: the foot bones' heights (steps land when a foot plants); without them (the stand-in) a speed cadence stands in. */
export type Frame = { x: number; y: number; z: number; speed: number; talking: boolean; seq: { amb?: AmbienceSpec; t01: number; t?: number; score?: Cue[] } | null; feet?: [number, number] | null; engine?: number | null; rpm?: number; load?: number; screech?: number; siren?: number }; // siren: police near (0..1), its level // engine: a car's speed (m/s) while the player drives; its hum follows it

export class Soundscape {
  private out: Outs | null = null;
  private base: Layer | null = null;
  private seqLayer: Layer | null = null;
  private music: Music | null = null;
  private score: Score | null = null; private cued = 0; private seqT = 0; private seqK = 1; private walking = false; private hushed = false;
  private phase = 0.5; private side: 1 | -1 = 1;
  private footfall = new Footfall();
  private hum: { o: OscillatorNode[]; f: BiquadFilterNode; g: GainNode } | null = null;
  private screech: { g: GainNode; src: AudioBufferSourceNode } | null = null;
  private siren: { o: OscillatorNode; lfo: OscillatorNode; depth: GainNode; g: GainNode } | null = null;
  private disposed = false;
  steps = 0; // footsteps played (for tests and tuning)

  constructor(private a: AudioEngine, private spec: AmbienceSpec = {}) {}

  /** Lazily wires this chapter's outputs once audio is unlocked (it may unlock after the chapter starts). */
  private ready(): boolean {
    if (this.out) return true;
    const a = this.a, ctx = a.ctx;
    if (!ctx || this.disposed) return false;
    try {
      const g = (to: AudioNode) => { const n = ctx.createGain(); n.connect(to); return n; };
      this.out = { music: g(a.bus.music), score: g(a.bus.amb), amb: g(a.bus.amb), sfx: g(a.bus.sfx), verb: g(a.reverb) };
      this.base = new Layer(a, this.spec, this.out);
      this.score = new Score(a, { dry: this.out.score, wet: this.out.verb });
      if (this.spec.music) this.music = new Music(a, this.spec.music, { dry: this.out.music, wet: this.out.verb });
      return true;
    } catch { this.out = null; return false; }
  }

  surface(x: number, z: number, y: number): Surface {
    const s = this.spec.surface;
    return typeof s === "function" ? s(x, z, y) : s ?? "stone";
  }

  update(dt: number, f: Frame) {
    if (this.disposed || !this.ready()) return;
    const a = this.a, out = this.out!;
    a.duck(f.talking);
    // a sequence with its own ambience takes over (the chapter's beds fade under it); the same spec carries on across chained shots
    const amb = f.seq?.amb ?? null;
    if ((this.seqLayer?.spec ?? null) !== amb) {
      this.seqLayer?.dispose(0.8);
      try { this.seqLayer = amb ? new Layer(a, amb, out) : null; } catch { this.seqLayer = null; }
    }
    const h: Here = { x: f.x, y: f.y, z: f.z, seq: f.seq ? f.seq.t01 : -1 };
    this.base!.update(dt, h, this.seqLayer ? 0 : 1);
    this.seqLayer?.update(dt, h, 1);
    this.tune(dt, f);
    this.engineHum(f.engine ?? null, f.rpm, f.load);
    this.screechVoice(f.engine == null ? 0 : f.screech ?? 0);
    this.sirenVoice(f.siren ?? 0);
    // clothes: as he sets off and as he stops
    const go = f.speed >= STEP_MIN_SPEED; if (go !== this.walking) { this.walking = go; play(a, "cloth", { dry: out.sfx }, { gain: f.seq ? 0.9 : 0.5 }); }
    // footsteps: none standing, turning on the spot, talking, or while a scene owns the screen and he isn't walking in it (the game passes speed 0 then)
    if (!go) { this.phase = 0.5; this.footfall.reset(); return; }
    let sides: (1 | -1)[] = [];
    if (f.feet) sides = this.footfall.update(f.feet, dt).map((i) => (i ? 1 : -1)); // on the frame a foot plants
    else if ((this.phase += dt / stepInterval(f.speed)) >= 1) { this.phase %= 1; this.side = this.side === 1 ? -1 : 1; sides = [this.side]; } // the first half a step after setting off
    const r = f.seq?.amb?.room ?? this.spec.room, room = typeof r === "function" ? r(f.x, f.z, f.y) : r ?? 0;
    for (const side of sides) {
      this.steps++;
      if (a.playing) footstep(a, this.surface(f.x, f.z, f.y), { dry: out.sfx, wet: out.verb }, side, Math.min(1.2, 0.8 + f.speed * 0.06), room);
      if (f.seq && this.steps % 2) play(a, "cloth", { dry: out.sfx }, { gain: 0.45 });
    }
  }

  /** The tune, where a scene asks for it. A scored scene hushes the chapter's own music; a phrase begun in it may finish over the play that follows, but not after a skip. */
  private tune(dt: number, f: Frame) {
    const s = this.score!, q = f.seq, t = q?.t ?? 0;
    if (!q || t < this.seqT) { if (this.seqK < 0.97) s.stop(0.5); this.seqK = 1; this.cued = 0; }
    this.seqT = t;
    if (q) { this.seqK = q.t01; const c = q.score ?? []; while (this.cued < c.length && t >= c[this.cued][0]) { const [, as, from, to] = c[this.cued++]; s.start(as, from, to); } }
    s.update(dt); this.out!.score.gain.setTargetAtTime(f.talking ? 0.5 : 1, this.a.now, 0.3); // it makes room for a voice
    const hush = !!q?.score || s.playing; if (hush !== this.hushed) { this.hushed = hush; this.out!.music.gain.setTargetAtTime(hush ? 0 : 1, this.a.now, hush ? 0.6 : 2); }
    if (!hush) this.music?.update(dt);
  }

  /** A car engine: two detuned saws through a lowpass, made on first use; pitch and level follow the speed, silent on foot. */
  private engineHum(speed: number | null, rpm?: number, load = 0.5) {
    const a = this.a, ctx = a.ctx!;
    if (speed === null && !this.hum) return;
    try {
      if (!this.hum) {
        const g = ctx.createGain(), f = ctx.createBiquadFilter(); g.gain.value = 0; f.type = "lowpass"; f.frequency.value = 300; f.Q.value = 2;
        const o = [0, 7, -1200].map((cents) => { const n = ctx.createOscillator(); n.type = cents < 0 ? "triangle" : "sawtooth"; n.frequency.value = 42; n.detune.value = cents; n.connect(f); n.start(0); return n; }); // the third: an octave down, the weight of it
        f.connect(g); g.connect(this.out!.sfx); this.hum = { o, f, g };
      }
      const v = Math.abs(speed ?? 0), gear = v % 7 / 7, t = a.now; // a hint of gear changes as it climbs
      const hz = rpm !== undefined ? rpm / 30 : 38 + v * 2.6 + gear * 14; // a four-cylinder fires at rpm / 30
      for (const n of this.hum.o) n.frequency.setTargetAtTime(hz, t, rpm !== undefined ? 0.04 : 0.12);
      this.hum.f.frequency.setTargetAtTime(rpm !== undefined ? 220 + hz * 4 + load * 600 : 260 + v * 40, t, 0.08);
      this.hum.g.gain.setTargetAtTime(speed === null ? 0 : rpm !== undefined ? 0.04 + load * 0.06 : 0.05 + Math.min(1, v / 20) * 0.06, t, 0.12);
    } catch { /* no hum */ }
  }

  /** Tyres past their grip: a band of noise, its level the slip. */
  private screechVoice(level: number) {
    const a = this.a, ctx = a.ctx!;
    if (level <= 0 && !this.screech) return;
    try {
      if (!this.screech) {
        const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
        src.buffer = a.noise("white"); src.loop = true; bp.type = "bandpass"; bp.frequency.value = 1900; bp.Q.value = 4; g.gain.value = 0;
        src.connect(bp); bp.connect(g); g.connect(this.out!.sfx); src.start(0); this.screech = { g, src };
      }
      this.screech.g.gain.setTargetAtTime(Math.min(1, level) * 0.05, a.now, 0.06);
    } catch { /* no screech */ }
  }

  /** A police siren: a sine swept by a slow LFO (the wail), faster and higher when close (the yelp); level follows distance. */
  private sirenVoice(level: number) {
    const a = this.a, ctx = a.ctx!;
    if (level <= 0 && !this.siren) return;
    try {
      if (!this.siren) {
        const o = ctx.createOscillator(), lfo = ctx.createOscillator(), depth = ctx.createGain(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = "sine"; o.frequency.value = 900; lfo.frequency.value = 0.35; depth.gain.value = 380; bp.type = "bandpass"; bp.frequency.value = 1100; bp.Q.value = 0.8; g.gain.value = 0;
        lfo.connect(depth); depth.connect(o.frequency); o.connect(bp); bp.connect(g); g.connect(this.out!.sfx); o.start(0); lfo.start(0);
        this.siren = { o, lfo, depth, g };
      }
      const t = a.now, close = level > 0.6;
      this.siren.lfo.frequency.setTargetAtTime(close ? 3.2 : 0.35, t, 0.3); // yelp up close, wail far off
      this.siren.depth.gain.setTargetAtTime(close ? 260 : 380, t, 0.3);
      this.siren.g.gain.setTargetAtTime(Math.min(1, level) * 0.05, t, 0.25);
    } catch { /* no siren */ }
  }

  /** A story one-shot (a chime, a blip, the yeti's hoo). */
  cue(name: SfxName, gain?: number) {
    if (this.disposed || !this.ready()) return;
    play(this.a, name, { dry: this.out!.sfx, wet: this.out!.verb }, { gain });
  }

  /** Fades this chapter out (~0.15 s, no hard cut on "Continue to Chapter N"), stops every source it started, then disconnects. Safe to call twice. */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.base?.dispose(0.15); this.seqLayer?.dispose(0.15);
    const outs = this.out ? Object.values(this.out) : [];
    try {
      const t = this.a.now;
      for (const n of outs) { n.gain.cancelScheduledValues(t); n.gain.setValueAtTime(n.gain.value, t); n.gain.linearRampToValueAtTime(0, t + 0.15); }
    } catch { /* ignore */ }
    setTimeout(() => { for (const n of outs) n.disconnect(); }, 250); // one-shot; after the fade, the nodes are garbage
    if (this.screech) { try { this.screech.src.stop(this.a.now + 0.2); } catch { /* stopped */ } this.screech = null; }
    if (this.siren) { const sv = this.siren; try { sv.o.stop(this.a.now + 0.2); sv.lfo.stop(this.a.now + 0.2); } catch { /* stopped */ } this.siren = null; }
    if (this.hum) { const h = this.hum; try { for (const n of h.o) n.stop(this.a.now + 0.2); } catch { /* stopped */ } this.hum = null; }
    this.out = null; this.base = this.seqLayer = null; this.music = null;
  }
}
