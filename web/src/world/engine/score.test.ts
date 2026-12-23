import { describe, expect, it, vi } from "vitest";
import { Score, TUNE, type Cue } from "./score";
import { Soundscape } from "./ambience";
import type { AudioEngine } from "./audio";

const param = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn() });
const node = () => new Proxy({ gain: param(), frequency: param(), detune: param(), Q: param(), playbackRate: param(), pan: param(), connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn() } as Record<string, unknown>, { set: (t, k, v) => { t[k as string] = v; return true; } });
const engine = () => { const ctx = { sampleRate: 48000, createGain: node, createOscillator: node, createBufferSource: node, createBiquadFilter: node, createStereoPanner: node }; return { ctx, now: 0, playing: true, claim: () => true, noise: () => ({}), duck: vi.fn(), bus: { music: node(), amb: node(), sfx: node(), ui: node() }, reverb: node() } as unknown as AudioEngine & { playing: boolean }; };
const notes = (from = 0, to = 8) => TUNE.slice(from, to).flat().length;
const play = (s: Score, secs: number) => { for (let t = 0; t < secs; t += 1 / 60) s.update(1 / 60); };

describe("the tune", () => {
  it("eight bars of six eighths, home at the end", () => { expect(TUNE).toHaveLength(8); for (const b of TUNE) expect(b.reduce((n, [, l]) => n + l, 0)).toBe(6); expect(TUNE.at(-1)).toEqual([[0, 6]]); });
  it("plays each of its notes once, however it is played, then stops by itself", () => { for (const as of ["alone", "thought", "warm", "low", "full"] as const) { const s = new Score(engine(), { dry: node() as never }); s.start(as); play(s, 30); expect(s.played, as).toBe(notes()); expect(s.playing).toBe(false); } });
  it("part of it: only those bars", () => { const s = new Score(engine(), { dry: node() as never }); s.start("alone", 4, 6); play(s, 20); expect(s.played).toBe(notes(4, 6)); });
});

describe("a scene's score", () => {
  const scene = (score: Cue[] | undefined, dur: number, until = dur) => { const a = engine(), sc = new Soundscape(a, { music: { root: 146.83, mode: "bhupali" } }), at = (seq: Parameters<Soundscape["update"]>[1]["seq"], dt = 1 / 30) => sc.update(dt, { x: 0, y: 0, z: 0, speed: 0, talking: false, seq }); for (let t = 0; t < until; t += 1 / 30) at({ t01: t / dur, t, score }); return { sc: sc as unknown as { score: Score; music: { played: number } }, after: (secs: number) => { for (let t = 0; t < secs; t += 1 / 30) at(null); } }; };
  it("silence until the cue, and none of the chapter's own music under it", () => { const s = scene([[6, "alone"]], 9, 5.5); expect(s.sc.score.played).toBe(0); expect(s.sc.music.played).toBe(0); });
  it("a phrase begun in the scene finishes over the play that follows; then the chapter's music comes back", () => { const s = scene([[6, "alone", 0, 4]], 9); const n = s.sc.score.played; expect(n).toBeGreaterThan(0); s.after(12); expect(s.sc.score.played).toBe(notes(0, 4)); s.after(12); expect(s.sc.music.played).toBeGreaterThan(0); });
  it("a skip stops it", () => { const s = scene([[1, "alone"]], 20, 5); const n = s.sc.score.played; s.after(6); expect(s.sc.score.played).toBe(n); });
  it("[] asks for no music at all; no score leaves the chapter's music playing", () => { expect(scene([], 20).sc.music.played).toBe(0); expect(scene(undefined, 20).sc.music.played).toBeGreaterThan(0); });
});
