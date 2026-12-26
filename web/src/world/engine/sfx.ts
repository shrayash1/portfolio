// The synth voices: every sound in the game is made here from noise and oscillators (no sample files).
// Each voice is short, soft and a little different every time (pitch, level and timing jitter).
import { audio, setUiVoice, type AudioEngine, type NoiseColor } from "./audio";

export type Surface = "road" | "stone" | "grass" | "wood" | "carpet" | "snow" | "scree";
export type SfxName =
  | "hover" | "click" // ui
  | "blip" | "tick" | "hoo" | "chime" | "flourish" | "whoosh" | "stinger" | "cascade" | "swell" | "cheer" // story
  | "horn" | "honk" | "cardoor" | "ignition" | "gear" | "shift" | "thunk" | "boom" | "breath" | "shatter" | "crunch" | "spray" | "bell" | "bird" | "keys" | "kettle" | "murmur" | "lap" | "flag" // ambience spots
  | "cloth" | "paper" | "pen" | "chair" | "door" | "stamp" | "gust" | "grind" | "burst"; // the small sounds of a scene
/** Where a voice goes: the dry bus input, and optionally the reverb send. */
export type Out = { dry: AudioNode; wet?: AudioNode };
export type Opts = { gain?: number; pan?: number };

const R = (a: number, b: number) => a + Math.random() * (b - a);
const jit = (k = 0.05) => 1 + (Math.random() * 2 - 1) * k;
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
/** Pentatonic notes (Bhupali: Sa Re Ga Pa Dha) as frequencies above `root`, `n` steps up. */
export const PENTA = [0, 2, 4, 7, 9];
export const penta = (root: number, n: number, scale: readonly number[] = PENTA) => root * 2 ** ((12 * Math.floor(n / scale.length) + scale[((n % scale.length) + scale.length) % scale.length]) / 12);

function env(p: AudioParam, t: number, peak: number, att: number, dec: number, hold = 0) {
  p.cancelScheduledValues(t);
  p.setValueAtTime(0.0001, t);
  p.linearRampToValueAtTime(peak, t + att);
  if (hold) p.setValueAtTime(peak, t + att + hold); // held at full, then let go
  p.exponentialRampToValueAtTime(0.0001, t + att + hold + dec);
}

/** A voice's output stage (level, pan, reverb send), or null when it can't sound or the voice cap is full. */
function stage(a: AudioEngine, to: Out, dur: number, gain: number, pan = 0, wet = 0, ui = false): GainNode | null {
  if (!a.ctx || !a.claim(dur, ui)) return null;
  const ctx = a.ctx, g = ctx.createGain();
  g.gain.value = gain;
  let head: AudioNode = g;
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); head = p; }
  head.connect(to.dry);
  if (wet > 0 && to.wet) { const s = ctx.createGain(); s.gain.value = wet; head.connect(s); s.connect(to.wet); }
  return g;
}

type NoiseHit = { color?: NoiseColor; type?: BiquadFilterType; freq: number; q?: number; att?: number; dec: number; peak?: number; at?: number; rate?: number; sweep?: number[] };
export function noiseHit(a: AudioEngine, dest: AudioNode, o: NoiseHit) {
  const ctx = a.ctx!, t = a.now + (o.at ?? 0), att = o.att ?? 0.004;
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = a.noise(o.color ?? "white");
  src.playbackRate.value = o.rate ?? jit(0.08);
  f.type = o.type ?? "bandpass"; f.frequency.value = o.freq; f.Q.value = o.q ?? 1;
  if (o.sweep) { const d = (att + o.dec) / (o.sweep.length - 1); f.frequency.setValueAtTime(o.sweep[0], t); o.sweep.forEach((v, i) => i && f.frequency.exponentialRampToValueAtTime(v, t + d * i)); }
  env(g.gain, t, o.peak ?? 1, att, o.dec);
  src.connect(f); f.connect(g); g.connect(dest);
  src.start(t, R(0, 1.8)); src.stop(t + att + o.dec + 0.05);
}

type Tone = { type?: OscillatorType; freq: number; to?: number; att?: number; dec: number; peak?: number; at?: number; fm?: { ratio: number; index: number }; vib?: number; hold?: number };
export function tone(a: AudioEngine, dest: AudioNode, o: Tone) {
  const ctx = a.ctx!, t = a.now + (o.at ?? 0), att = o.att ?? 0.005, end = t + att + (o.hold ?? 0) + o.dec;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(o.freq, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, end);
  const extra: OscillatorNode[] = [];
  if (o.fm) { // a bell: the modulator's depth decays faster than the note, so it starts bright and settles pure
    const m = ctx.createOscillator(), mg = ctx.createGain();
    m.frequency.value = o.freq * o.fm.ratio;
    env(mg.gain, t, o.freq * o.fm.index, 0.002, o.dec * 0.45);
    m.connect(mg); mg.connect(osc.frequency); extra.push(m);
  }
  if (o.vib) { const m = ctx.createOscillator(), mg = ctx.createGain(); m.frequency.value = 5.5; mg.gain.value = o.vib; m.connect(mg); mg.connect(osc.frequency); extra.push(m); }
  env(g.gain, t, o.peak ?? 1, att, o.dec, o.hold);
  osc.connect(g); g.connect(dest);
  for (const n of [osc, ...extra]) { n.start(t); n.stop(end + 0.05); }
}

/** A soft bell on the pentatonic: FM, a touch of reverb. */
export const bell = (a: AudioEngine, g: AudioNode, f: number, at = 0, dec = 1.6, peak = 1) => tone(a, g, { freq: f * jit(0.004), at, dec, peak, fm: { ratio: 3.5, index: 1.2 } });
/** A plucked string: a triangle through a closing lowpass. */
export function pluck(a: AudioEngine, dest: AudioNode, f: number, at = 0, dec = 0.9, peak = 1) {
  const ctx = a.ctx!, lp = ctx.createBiquadFilter(), t = a.now + at;
  lp.type = "lowpass"; lp.Q.value = 2;
  lp.frequency.setValueAtTime(f * 8, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + dec * 0.6);
  lp.connect(dest);
  tone(a, lp, { type: "triangle", freq: f, at, att: 0.003, dec, peak });
}

// ---------- footsteps ----------
type StepRecipe = { hit: NoiseHit; grains?: number; thump?: number; gain: number };
// calm, not clicky: every hit has a soft (>= 7 ms) attack, the bright surfaces are filtered down, all about 25% under the first pass
const STEPS: Record<Surface, StepRecipe> = {
  road: { gain: 0.15, hit: { color: "pink", freq: 800, q: 1.0, att: 0.008, dec: 0.07 } },
  stone: { gain: 0.12, hit: { color: "pink", freq: 1700, q: 1.1, att: 0.007, dec: 0.045 }, thump: 130 },
  grass: { gain: 0.08, hit: { color: "pink", type: "highpass", freq: 1900, q: 0.5, att: 0.02, dec: 0.12 } },
  wood: { gain: 0.11, hit: { color: "pink", freq: 600, q: 1.1, att: 0.007, dec: 0.05 }, thump: 110 },
  carpet: { gain: 0.12, hit: { color: "brown", type: "lowpass", freq: 480, att: 0.012, dec: 0.07 } },
  snow: { gain: 0.085, hit: { freq: 1600, q: 0.8, att: 0.008, dec: 0.05 }, grains: 4 },
  scree: { gain: 0.085, hit: { freq: 2200, q: 1.0, att: 0.007, dec: 0.035 }, grains: 3, thump: 95 },
};
/** One footstep on a surface; `side` alternates left/right so a walk isn't a metronome; `room` how much of it comes back off the walls (0 outdoors). */
export function footstep(a: AudioEngine, surface: Surface, to: Out, side: 1 | -1, level = 1, room = 0) {
  try {
    const r = STEPS[surface] ?? STEPS.stone, g = stage(a, to, 0.25, r.gain * level * jit(0.15), side * 0.06, room);
    if (!g) return;
    const n = r.grains ?? 1;
    for (let i = 0; i < n; i++) noiseHit(a, g, { ...r.hit, freq: r.hit.freq * jit(0.12), at: i ? i * R(0.012, 0.03) : 0, peak: i ? R(0.4, 0.8) : 1 });
    if (r.thump) tone(a, g, { freq: r.thump * jit(0.1), to: r.thump * 0.6, dec: 0.06, peak: 0.5 });
  } catch { /* no sound, no error */ }
}

/** A car horn: two reeds a third apart, held flat for `hold` seconds, then cut (a fading one sounds like a toy). */
function carHorn(a: AudioEngine, g: AudioNode, f: number, hold: number, bright: number, at = 0) {
  const ctx = a.ctx!, lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter();
  lp.type = "lowpass"; lp.frequency.value = bright; hp.type = "highpass"; hp.frequency.value = 280; lp.connect(hp); hp.connect(g);
  for (const k of [1, 1.004, 1.26, 1.265]) tone(a, lp, { type: "sawtooth", freq: f * k, at, att: 0.012, hold, dec: 0.09, peak: 0.4 });
}

// ---------- the named voices ----------
type Voice = { dur: number; gain: number; wet?: number; ui?: boolean; play(a: AudioEngine, g: GainNode): void };
const V: Record<SfxName, Voice> = {
  hover: { dur: 0.08, gain: 0.025, ui: true, play: (a, g) => tone(a, g, { freq: 1320 * jit(0.02), dec: 0.05 }) },
  click: { dur: 0.15, gain: 0.05, ui: true, wet: 0.15, play: (a, g) => tone(a, g, { type: "triangle", freq: 880, to: 660, dec: 0.08 }) },
  blip: { dur: 0.4, gain: 0.05, wet: 0.2, play: (a, g) => { tone(a, g, { freq: 660 * jit(0.01), dec: 0.12 }); tone(a, g, { freq: 990, at: 0.07, dec: 0.18, peak: 0.8 }); } },
  tick: { dur: 0.08, gain: 0.025, play: (a, g) => tone(a, g, { freq: 1500 * jit(0.03), dec: 0.03 }) },
  hoo: { // the yeti: a low, round, friendly "hoo" that falls a little
    dur: 0.7, gain: 0.12, wet: 0.3,
    play: (a, g) => {
      const lp = a.ctx!.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 700; lp.connect(g);
      const f = R(170, 200);
      tone(a, lp, { freq: f, to: f * 0.82, att: 0.07, dec: 0.45, vib: 3 });
      tone(a, lp, { type: "triangle", freq: f * 2, to: f * 1.64, att: 0.07, dec: 0.35, peak: 0.25 });
    },
  },
  chime: { dur: 1.9, gain: 0.07, wet: 0.35, play: (a, g) => { const r = pick([523.3, 587.3]); bell(a, g, r * 2); bell(a, g, penta(r * 2, 3), 0.11, 1.4, 0.7); } },
  flourish: { dur: 2.6, gain: 0.08, wet: 0.4, play: (a, g) => { for (let i = 0; i < 6; i++) pluck(a, g, penta(293.7, 5 + i), i * 0.09 * jit(0.1), 1.6, 1 - i * 0.08); bell(a, g, penta(293.7, 12), 0.6, 2.0, 0.6); } },
  whoosh: { dur: 1.1, gain: 0.07, wet: 0.2, play: (a, g) => noiseHit(a, g, { color: "pink", freq: 400, q: 0.9, att: 0.4, dec: 0.6, sweep: [300, 2200 * jit(0.1), 500] }) },
  stinger: { // a moment card: a warm pentatonic chord that blooms, a bell on top
    dur: 3.2, gain: 0.05, wet: 0.5,
    play: (a, g) => { for (const n of [0, 2, 4]) tone(a, g, { type: "triangle", freq: penta(196, n + 5), att: 0.4, dec: 2.6, peak: 0.6 }); bell(a, g, penta(196, 12), 0.25, 2.2, 0.8); },
  },
  cascade: { // the launch: bright bells tumbling down the scale
    dur: 3.6, gain: 0.06, wet: 0.5,
    play: (a, g) => { for (let i = 0; i < 12; i++) bell(a, g, penta(587.3, 9 - Math.floor(i * 0.8) + (i % 2)), i * 0.13 * jit(0.25), 1.6, R(0.5, 1)); },
  },
  swell: { // the sunrise: a slow warm chord
    dur: 7, gain: 0.07, wet: 0.6,
    play: (a, g) => { for (const n of [0, 2, 3, 5]) { const f = penta(146.8, n + 5); tone(a, g, { type: "triangle", freq: f, att: 2.6, dec: 4, peak: 0.5 }); tone(a, g, { freq: f * 1.003, att: 2.6, dec: 4, peak: 0.4 }); } },
  },
  cheer: { // a crowd's cheer rising and falling away
    dur: 3.5, gain: 0.08, wet: 0.3,
    play: (a, g) => { noiseHit(a, g, { color: "pink", freq: 1100, q: 0.7, att: 0.6, dec: 2.6, rate: 1 }); noiseHit(a, g, { color: "pink", freq: 2400, q: 1.2, att: 0.5, dec: 2.2, peak: 0.5 }); },
  },
  horn: { // a horn streets away: a car, a truck or a scooter, dulled by the distance, back off the walls
    dur: 1, gain: 0.03, wet: 0.5,
    play: (a, g) => {
      const f = pick([415, 370, 330, 520]) * jit(0.03), d = R(0.12, 0.4), bright = R(900, 1500);
      carHorn(a, g, f, d, bright); if (Math.random() < 0.35) carHorn(a, g, f, d * 0.7, bright, d + 0.18);
    },
  },
  honk: { dur: 0.6, gain: 0.13, wet: 0.12, play: (a, g) => carHorn(a, g, 410 * jit(0.015), 0.4, 3800) }, // a car horn right here (yours, or the car you bumped)
  cardoor: { // the handle, the heavy shut, the latch catching
    dur: 0.5, gain: 0.3, wet: 0.08,
    play: (a, g) => { noiseHit(a, g, { freq: 2400, q: 1.5, att: 0.002, dec: 0.02, peak: 0.25 }); tone(a, g, { freq: 105, to: 52, at: 0.11, att: 0.003, dec: 0.17, peak: 0.9 }); noiseHit(a, g, { color: "brown", type: "lowpass", freq: 700, att: 0.002, dec: 0.11, at: 0.11, rate: 1 }); noiseHit(a, g, { freq: 1700, q: 2, att: 0.002, dec: 0.03, at: 0.13, peak: 0.35 }); },
  },
  ignition: { // the starter motor grinding over, then the engine catching
    dur: 1.2, gain: 0.3,
    play: (a, g) => { for (let k = 0; k < 6; k++) { noiseHit(a, g, { color: "pink", freq: 900 + k * 25, q: 2.5, att: 0.02, dec: 0.07, at: k * 0.095, peak: 0.7 }); tone(a, g, { type: "triangle", freq: 170 + k * 6, to: 125, at: k * 0.095, att: 0.015, dec: 0.075, peak: 0.45 }); } noiseHit(a, g, { color: "brown", type: "lowpass", freq: 500, att: 0.03, dec: 0.45, at: 0.56, rate: 1, sweep: [350, 1100, 300] }); },
  },
  boom: { // a car going up: a deep thump, a roar of noise, a crackle
    dur: 2.6, gain: 0.8, wet: 0.35,
    play: (a, g) => { tone(a, g, { freq: 95, to: 30, att: 0.004, dec: 1.2, peak: 1 }); noiseHit(a, g, { color: "white", type: "lowpass", freq: 4000, att: 0.002, dec: 0.12, peak: 0.7 }); noiseHit(a, g, { color: "brown", type: "lowpass", freq: 900, att: 0.005, dec: 1.6, peak: 0.9, rate: 1, sweep: [2200, 900, 300] }); for (let k = 0; k < 8; k++) noiseHit(a, g, { color: "white", freq: R(1500, 3500), q: 1.5, att: 0.002, dec: 0.05, at: 0.3 + k * R(0.08, 0.2), peak: R(0.2, 0.5) }); },
  },
  breath: { // out of breath: a soft in-out of filtered air
    dur: 1.1, gain: 0.05,
    play: (a, g) => { noiseHit(a, g, { color: "pink", type: "bandpass", freq: 900, q: 0.8, att: 0.25, dec: 0.3, peak: 0.7, rate: 1 }); noiseHit(a, g, { color: "pink", type: "bandpass", freq: 650, q: 0.8, att: 0.15, dec: 0.45, at: 0.5, peak: 0.9, rate: 1 }); },
  },
  thunk: { // the suspension hitting a kerb: a short low knock
    dur: 0.3, gain: 0.12,
    play: (a, g) => { noiseHit(a, g, { color: "brown", type: "lowpass", freq: 220, att: 0.003, dec: 0.16, rate: 1 }); tone(a, g, { freq: 70, to: 45, att: 0.003, dec: 0.15, peak: 0.6 }); },
  },
  gear: { // a gear change: the lever out of one gate and into the next
    dur: 0.25, gain: 0.12,
    play: (a, g) => { for (const at of [0, 0.075]) { noiseHit(a, g, { freq: at ? 900 : 1300, q: 1.6, att: 0.002, dec: 0.025, at, peak: 0.5 }); noiseHit(a, g, { color: "brown", type: "lowpass", freq: 380, att: 0.003, dec: 0.06, at, rate: 1 }); } },
  },
  shift: { // a quick dip and a soft clunk: a small thing done
    dur: 0.25, gain: 0.05,
    play: (a, g) => { noiseHit(a, g, { color: "brown", type: "lowpass", freq: 300, att: 0.004, dec: 0.08, rate: 1 }); tone(a, g, { type: "sawtooth", freq: 140, to: 90, att: 0.005, dec: 0.12, peak: 0.3 }); },
  },
  shatter: { // glass going: a bright crack, then a scatter of little tinkles
    dur: 1.0, gain: 0.1, wet: 0.15,
    play: (a, g) => { noiseHit(a, g, { color: "white", type: "highpass", freq: 3200, att: 0.002, dec: 0.18 }); for (let k = 0; k < 7; k++) tone(a, g, { type: "triangle", freq: R(2600, 5200), at: 0.04 + k * R(0.04, 0.09), att: 0.002, dec: R(0.08, 0.2), peak: R(0.2, 0.45) }); },
  },
  crunch: { // metal on metal: the hit, panels ringing out of tune, a scrape, bits dropping on the road
    dur: 1.1, gain: 0.85, wet: 0.12,
    play: (a, g) => {
      noiseHit(a, g, { color: "white", type: "lowpass", freq: 5200, att: 0.002, dec: 0.07, peak: 0.9 }); noiseHit(a, g, { color: "brown", type: "lowpass", freq: 520, att: 0.003, dec: 0.28, rate: 1 }); tone(a, g, { freq: 120, to: 48, att: 0.003, dec: 0.22, peak: 0.8 });
      for (const f of [287, 463, 741, 1187, 1893]) tone(a, g, { type: "triangle", freq: f * jit(0.12), att: 0.002, dec: R(0.09, 0.3), peak: 70 / f });
      noiseHit(a, g, { color: "pink", freq: 1500, q: 1.8, att: 0.02, dec: 0.45, at: 0.04, peak: 0.6, sweep: [2100, 1200, 800] });
      for (let k = 0; k < 5; k++) noiseHit(a, g, { freq: R(2200, 4600), q: 5, att: 0.002, dec: R(0.02, 0.06), at: 0.25 + k * R(0.07, 0.14), peak: R(0.15, 0.45) });
    },
  },
  grind: { // a scene's stone or metal giving way: a low thud and a falling scrape
    dur: 0.7, gain: 0.12,
    play: (a, g) => { noiseHit(a, g, { color: "brown", type: "lowpass", freq: 380, att: 0.003, dec: 0.25, peak: 1, rate: 1 }); noiseHit(a, g, { color: "pink", freq: 1300, q: 2.5, att: 0.01, dec: 0.45, peak: 0.55, sweep: [1800, 1100, 700] }); tone(a, g, { type: "square", freq: 90, to: 55, att: 0.003, dec: 0.18, peak: 0.25 }); },
  },
  burst: { // a scene's soft explosion: a deep thump, a roar of noise, a crackle
    dur: 2.2, gain: 0.22, wet: 0.35,
    play: (a, g) => { tone(a, g, { freq: 70, to: 28, att: 0.004, dec: 0.9, peak: 1 }); noiseHit(a, g, { color: "brown", type: "lowpass", freq: 900, att: 0.005, dec: 1.6, peak: 0.9, rate: 1, sweep: [2200, 900, 300] }); for (let k = 0; k < 8; k++) noiseHit(a, g, { color: "white", freq: R(1500, 3500), q: 1.5, att: 0.002, dec: 0.05, at: 0.3 + k * R(0.08, 0.2), peak: R(0.2, 0.5) }); },
  },
  spray: { // a burst hydrant: a steady hiss that swells and fades
    dur: 1.4, gain: 0.05,
    play: (a, g) => noiseHit(a, g, { color: "white", freq: 3400, q: 0.6, att: 0.25, dec: 1.1 }),
  },
  bell: { dur: 1.4, gain: 0.03, wet: 0.3, play: (a, g) => { const f = R(1900, 2300); bell(a, g, f, 0, 1.0); if (Math.random() < 0.6) bell(a, g, f, 0.18, 0.9, 0.7); } },
  bird: { // a few quick chirps
    dur: 0.8, gain: 0.02, wet: 0.2,
    play: (a, g) => { const f = R(2600, 3800), n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) tone(a, g, { freq: f * jit(0.08), to: f * R(1.2, 1.5), at: i * R(0.08, 0.13), att: 0.01, dec: 0.05 }); },
  },
  keys: { // a short run of soft keystrokes
    dur: 1.2, gain: 0.03,
    play: (a, g) => { let at = 0; const n = 3 + Math.floor(Math.random() * 6); for (let i = 0; i < n; i++) { noiseHit(a, g, { type: "highpass", freq: 3500 * jit(0.15), q: 0.7, dec: 0.015, at }); at += R(0.07, 0.16); } },
  },
  kettle: { // the water coming to the boil, a faint whistle rising
    dur: 4.5, gain: 0.02, wet: 0.2,
    play: (a, g) => { noiseHit(a, g, { color: "brown", type: "lowpass", freq: 500, att: 1.6, dec: 2.6, rate: 1 }); tone(a, g, { freq: 1800, to: 2300, att: 2.4, dec: 1.8, peak: 0.25, vib: 12 }); },
  },
  murmur: { // chatter across the room: a voice-band noise, too soft to be words
    dur: 2.2, gain: 0.03,
    play: (a, g) => noiseHit(a, g, { color: "pink", freq: R(380, 650), q: 2.2, att: 0.4, dec: 1.6, sweep: [R(400, 600), R(500, 900), R(350, 500), R(450, 700)] }),
  },
  lap: { dur: 1.6, gain: 0.07, play: (a, g) => noiseHit(a, g, { color: "brown", type: "lowpass", freq: R(380, 520), att: R(0.3, 0.5), dec: R(0.7, 1.0), rate: 1 }) },
  flag: { // cloth flapping: fast, uneven little bursts
    dur: 1.6, gain: 0.025,
    play: (a, g) => { let at = 0; const n = 5 + Math.floor(Math.random() * 6); for (let i = 0; i < n; i++) { noiseHit(a, g, { color: "pink", freq: 1600 * jit(0.2), q: 0.8, dec: 0.06, at, peak: R(0.4, 1) }); at += R(0.06, 0.14); } },
  },
  cloth: { dur: 0.4, gain: 0.085, play: (a, g) => { for (let i = 0; i < 3; i++) noiseHit(a, g, { color: "pink", freq: R(1500, 2600), q: 0.6, att: R(0.03, 0.07), dec: R(0.07, 0.13), at: i * R(0.05, 0.09), peak: R(0.4, 1) }); } },
  paper: { dur: 0.6, gain: 0.08, play: (a, g) => { let at = 0; for (let i = 0; i < 7; i++) { noiseHit(a, g, { type: "highpass", freq: R(2600, 5200), q: 0.6, att: 0.006, dec: R(0.02, 0.09), at, peak: R(0.3, 1) }); at += R(0.02, 0.09); } } },
  pen: { dur: 1.8, gain: 0.1, play: (a, g) => { let at = 0; while (at < 1.5) { noiseHit(a, g, { color: "pink", freq: R(3000, 4400), q: 1.4, att: 0.015, dec: R(0.04, 0.12), at, peak: R(0.5, 1) }); at += R(0.08, 0.2) + (Math.random() < 0.2 ? 0.2 : 0); } } }, // a few words written
  chair: { dur: 0.7, gain: 0.16, wet: 0.12, play: (a, g) => { noiseHit(a, g, { color: "pink", freq: 420, q: 5, att: 0.05, dec: 0.26, sweep: [360, 520 * jit(0.1), 400] }); noiseHit(a, g, { color: "brown", type: "lowpass", freq: 260, att: 0.004, dec: 0.12, at: 0.34, peak: 0.8, rate: 1 }); } },
  door: { dur: 1.1, gain: 0.11, wet: 0.2, play: (a, g) => { noiseHit(a, g, { freq: 1900, q: 2, att: 0.002, dec: 0.03, peak: 0.5 }); noiseHit(a, g, { color: "pink", freq: 500, q: 1, att: 0.2, dec: 0.45, at: 0.06, peak: 0.22, sweep: [380, 700, 420] }); noiseHit(a, g, { color: "brown", type: "lowpass", freq: 240, att: 0.004, dec: 0.2, at: 0.72, rate: 1 }); tone(a, g, { freq: 92, to: 60, at: 0.72, dec: 0.16, peak: 0.5 }); } }, // the latch, the swing, the frame
  stamp: { dur: 0.6, gain: 0.2, wet: 0.3, play: (a, g) => { noiseHit(a, g, { freq: 1300, q: 0.8, att: 0.002, dec: 0.035, peak: 0.45 }); noiseHit(a, g, { color: "brown", type: "lowpass", freq: 320, att: 0.002, dec: 0.14, rate: 1 }); tone(a, g, { freq: 128, to: 62, att: 0.002, dec: 0.22, peak: 0.8 }); } },
  gust: { dur: 3.6, gain: 0.26, wet: 0.1, play: (a, g) => { noiseHit(a, g, { color: "pink", freq: 500, q: 0.7, att: 1.3, dec: 2.1, rate: 1, sweep: [320, 900 * jit(0.2), 380] }); noiseHit(a, g, { color: "pink", type: "highpass", freq: 3200, q: 0.4, att: 1.5, dec: 1.8, peak: 0.22, rate: 1 }); } }, // wind through leaves
};

/** Plays a named voice into `to`. Silent (and free) when sound can't be heard or the voice cap is full. */
export function play(a: AudioEngine, name: SfxName, to: Out, o: Opts = {}) {
  const v = V[name];
  try {
    const g = stage(a, to, v.dur, v.gain * (o.gain ?? 1) * jit(0.1), o.pan ?? 0, v.wet ?? 0, v.ui);
    if (g) v.play(a, g);
  } catch { /* a missing node type in an old browser: no sound, no error */ }
}

setUiVoice((name) => { if (audio.ctx) play(audio, name, { dry: audio.bus.ui, wet: audio.reverb }); });
