// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { AudioEngine, MAX_VOICES, loadSoundPrefs, saveSoundPrefs, setUiVoice } from "./audio";
import { FakeAudioContext, FakeNode } from "./audio-fake";
import { play } from "./sfx";
import { Soundscape, stepInterval, type AmbienceSpec } from "./ambience";
import { Music, pickChord } from "./music";

const engine = () => { const ctx = new FakeAudioContext(); const a = new AudioEngine(() => ctx as unknown as AudioContext); return { a, ctx }; };
const priv = (a: AudioEngine) => a as unknown as { master: { gain: { value: number } }; game: { gain: { value: number } } };
const still = { x: 0, y: 0, z: 0, speed: 0, talking: false, seq: null };

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); }); // runs even when a test fails: fake timers never leak into the next test

type MasterGain = { value: number; setValueAtTime: (v: number, t: number) => unknown; linearRampToValueAtTime: (v: number, t: number) => unknown };
const masterGain = (a: AudioEngine) => (a as unknown as { master: { gain: MasterGain } }).master.gain;

describe("the audio engine", () => {
  it("hiding: a linear fade that reaches exactly 0 before the suspend", () => {
    vi.useFakeTimers();
    const { a, ctx } = engine(); a.unlock();
    ctx.currentTime = 5;
    const ramp = vi.spyOn(masterGain(a), "linearRampToValueAtTime");
    a.setHidden(true);
    expect(ramp).toHaveBeenCalledWith(0, 5.12); // silent at 120 ms
    vi.advanceTimersByTime(140);
    expect(ctx.state).toBe("running");
    vi.advanceTimersByTime(20); // 160 ms: past the fade, now suspend
    expect(ctx.state).toBe("suspended");
  });

  it("a repeated hide keeps the pending suspend armed", () => {
    vi.useFakeTimers();
    const { a, ctx } = engine(); a.unlock();
    a.setHidden(true);
    vi.advanceTimersByTime(80);
    a.setHidden(true); // e.g. visibilitychange and a blur both report hidden
    vi.advanceTimersByTime(100);
    expect(ctx.state).toBe("suspended");
  });

  it("a page that was never hidden doesn't dip when told it's visible", () => {
    const { a } = engine(); a.unlock();
    const pin = vi.spyOn(masterGain(a), "setValueAtTime");
    a.setHidden(false);
    expect(pin).not.toHaveBeenCalled();
  });

  it("teardown clears a pending suspend", () => {
    vi.useFakeTimers();
    const { a, ctx } = engine(); a.unlock();
    const disarm = a.arm(window, document);
    a.setHidden(true);
    disarm();
    vi.advanceTimersByTime(500);
    expect(ctx.state).toBe("running");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("does nothing, and never throws, without Web Audio", () => {
    const a = new AudioEngine(() => null);
    expect(() => { a.unlock(); a.setPaused(true); a.setHidden(true); a.duck(true); a.setVolume(0.2); }).not.toThrow();
    expect(a.ctx).toBeNull();
    expect(a.claim(1)).toBe(false);
    const s = new Soundscape(a, { beds: [{ freq: 300, gain: 1 }], music: { root: 200, mode: "bhupali" } });
    expect(() => { s.update(0.1, { ...still, speed: 3 }); s.cue("chime"); s.dispose(); }).not.toThrow();
    const boom = new AudioEngine(() => { throw new Error("no audio here"); });
    expect(() => boom.unlock()).not.toThrow();
  });

  it("waits for the first gesture, then unlocks and plays at the set volume", () => {
    const { a, ctx } = engine();
    const disarm = a.arm(window, document);
    expect(a.ctx).toBeNull(); // nothing is created before a gesture
    window.dispatchEvent(new Event("pointerdown"));
    expect(a.ctx).toBe(ctx);
    expect(ctx.state).toBe("running");
    expect(priv(a).master.gain.value).toBeCloseTo(0.7);
    window.dispatchEvent(new Event("keydown"));
    expect(ctx.nodes.filter((n) => n.kind === "convolver")).toHaveLength(1); // built once, not per gesture
    disarm();
  });

  it("mutes the game while paused (the menu's ui sounds still play) and everything while hidden", () => {
    vi.useFakeTimers();
    const { a, ctx } = engine();
    a.unlock();
    a.setPaused(true);
    expect(priv(a).game.gain.value).toBe(0);
    expect(a.claim(0.1)).toBe(false); // no game sound while paused
    expect(a.claim(0.1, true)).toBe(true); // a button click still sounds
    a.setPaused(false);
    expect(priv(a).game.gain.value).toBe(1);
    a.setHidden(true);
    expect(priv(a).master.gain.value).toBe(0);
    vi.advanceTimersByTime(200);
    expect(ctx.state).toBe("suspended");
    expect(a.claim(0.1, true)).toBe(false);
    a.setHidden(false);
    expect(ctx.state).toBe("running");
    a.setEnabled(false);
    expect(priv(a).master.gain.value).toBe(0);
    a.setEnabled(true); a.setVolume(0.3);
    expect(priv(a).master.gain.value).toBeCloseTo(0.3);
  });

  it("hiding fades out before it suspends (no pop); a quick show cancels the suspend and fades back in from silence", () => {
    vi.useFakeTimers();
    const { a, ctx } = engine();
    a.unlock();
    const g = (a as unknown as { master: { gain: { setValueAtTime: (v: number, t: number) => unknown } } }).master.gain;
    a.setHidden(true);
    expect(ctx.state).toBe("running"); // the fade runs first
    vi.advanceTimersByTime(100);
    const pinned = vi.spyOn(g, "setValueAtTime");
    a.setHidden(false); // back before the suspend
    expect(pinned).toHaveBeenCalledWith(0, expect.any(Number)); // resumes from silence, then ramps up
    vi.advanceTimersByTime(300);
    expect(ctx.state).toBe("running"); // the stale suspend was cancelled
    expect(priv(a).master.gain.value).toBeCloseTo(0.7);
  });

  it("the Talk button gets no ui click (its blip says it); other buttons do", () => {
    const { a } = engine(); a.unlock();
    const heard: string[] = [];
    setUiVoice((name) => heard.push(name)); // this file's module copy only
    const disarm = a.arm(window, document);
    document.body.innerHTML = '<button class="tbtn talk">Talk</button><button class="btn">Resume</button>';
    const [talk, other] = Array.from(document.querySelectorAll("button"));
    talk.click();
    expect(heard).toEqual([]);
    other.click();
    expect(heard).toEqual(["click"]);
    disarm(); document.body.innerHTML = "";
  });

  it("follows page visibility once armed", () => {
    const { a, ctx } = engine();
    a.unlock();
    const disarm = a.arm(window, document);
    vi.useFakeTimers();
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(a.hidden).toBe(true);
    vi.advanceTimersByTime(200);
    expect(ctx.state).toBe("suspended");
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(a.hidden).toBe(false);
    disarm();
  });

  it("ducks the music under dialogue and brings it back", () => {
    const { a } = engine();
    a.unlock();
    const full = a.bus.music.gain.value;
    a.duck(true);
    expect(a.bus.music.gain.value).toBeLessThan(full * 0.5);
    a.duck(false);
    expect(a.bus.music.gain.value).toBeCloseTo(full);
    const early = engine();
    early.a.duck(true); early.a.unlock(); // dialogue was open when the first gesture came
    expect(early.a.bus.music.gain.value).toBeLessThan(full * 0.5);
  });

  it("a bed's breathing never lifts it above its set level", () => {
    const { a, ctx } = engine(); a.unlock();
    const n0 = ctx.nodes.length;
    new Soundscape(a, { beds: [{ freq: 300, gain: 1, wobble: 0.8 }] }).update(0.1, still);
    const mine = ctx.nodes.slice(n0);
    const depth = mine.find((n) => n.kind === "gain" && n.out.some((o) => !(o instanceof FakeNode)))!; // the LFO's depth, wired into a gain param
    const wob = mine.find((n) => n.gain === depth.out[0])!;
    expect(wob.gain.value + depth.gain.value).toBeLessThanOrEqual(1.0001); // the peak
    expect(wob.gain.value - depth.gain.value).toBeCloseTo(0.2); // the trough: 1 - w
  });

  it("generates each noise buffer once", () => {
    const { a, ctx } = engine();
    a.unlock();
    const n = ctx.buffers;
    const b = a.noise("pink");
    expect(a.noise("pink")).toBe(b);
    a.noise("brown");
    expect(ctx.buffers).toBe(n + 2);
    const s = new Soundscape(a, { beds: [{ noise: "pink", freq: 300, gain: 1 }, { noise: "pink", freq: 900, gain: 1 }] });
    s.update(0.1, still);
    expect(ctx.buffers).toBe(n + 2);
  });

  it("caps the voices sounding at once", () => {
    const { a, ctx } = engine();
    a.unlock();
    for (let i = 0; i < MAX_VOICES + 10; i++) play(a, "chime", { dry: a.bus.sfx });
    const capped = ctx.started("osc");
    play(a, "chime", { dry: a.bus.sfx });
    expect(ctx.started("osc")).toBe(capped); // dropped
    ctx.currentTime = 10; // they have all rung out
    play(a, "chime", { dry: a.bus.sfx });
    expect(ctx.started("osc")).toBeGreaterThan(capped);
  });

  it("remembers the sound setting for the session; on by default", () => {
    sessionStorage.clear();
    expect(loadSoundPrefs()).toEqual({ sound: true, volume: 0.7 });
    saveSoundPrefs({ sound: false, volume: 0.4 });
    expect(loadSoundPrefs()).toEqual({ sound: false, volume: 0.4 });
    sessionStorage.setItem("journey.sound", "{bad json");
    expect(loadSoundPrefs()).toEqual({ sound: true, volume: 0.7 });
  });
});

describe("the soundscape", () => {
  const walk = (s: Soundscape, speed: number, secs: number) => { for (let t = 0; t < secs; t += 1 / 60) s.update(1 / 60, { ...still, speed }); };

  it("footsteps follow speed: none standing, faster when running", () => {
    expect(stepInterval(7)).toBeLessThan(stepInterval(2.6));
    const { a } = engine(); a.unlock();
    const stand = new Soundscape(a), w = new Soundscape(a), r = new Soundscape(a);
    walk(stand, 0.2, 10); walk(w, 2.6, 10); walk(r, 7.02, 10);
    expect(stand.steps).toBe(0);
    expect(w.steps).toBeGreaterThanOrEqual(26); expect(w.steps).toBeLessThanOrEqual(29); // ~2.8 a second
    expect(r.steps).toBeGreaterThanOrEqual(46); expect(r.steps).toBeLessThanOrEqual(49); // ~4.8 a second
  });

  it("walks on the chapter's surface", () => {
    const { a } = engine(); a.unlock();
    expect(new Soundscape(a).surface(0, 0, 0)).toBe("stone");
    expect(new Soundscape(a, { surface: "carpet" }).surface(0, 0, 0)).toBe("carpet");
    expect(new Soundscape(a, { surface: (x) => (x < 0 ? "road" : "grass") }).surface(-1, 0, 0)).toBe("road");
  });

  it("starts its beds only once audio is unlocked", () => {
    const { a, ctx } = engine();
    const s = new Soundscape(a, { beds: [{ freq: 300, gain: 1 }] });
    s.update(0.1, still);
    expect(ctx.nodes).toHaveLength(0);
    a.unlock(); s.update(0.1, still);
    expect(ctx.playing().length).toBeGreaterThan(0);
  });

  it("dispose fades out, stops every source it started and then disconnects its outputs; nothing after", () => {
    vi.useFakeTimers();
    const { a, ctx } = engine(); a.unlock();
    const before = ctx.nodes.length;
    const spec: AmbienceSpec = { beds: [{ freq: 300, gain: 1, wobble: 0.5 }, { tone: { type: "sine", freq: 120 }, freq: 400, gain: 1 }], spots: [{ sfx: "bird", every: [0.1, 0.2] }], music: { root: 200, mode: "durga" } };
    const s = new Soundscape(a, spec);
    for (let i = 0; i < 120; i++) s.update(1 / 30, { ...still, speed: 3 });
    const mine = ctx.nodes.slice(before);
    expect(ctx.playing().length).toBeGreaterThanOrEqual(3); // two beds and an LFO (one-shots schedule their own stop)
    s.dispose();
    const outs = ctx.nodes.slice(before, before + 4);
    expect(outs.every((n) => n.gain.value === 0 && !n.disconnected)).toBe(true); // fading, not cut
    vi.advanceTimersByTime(300);
    expect(mine.filter((n) => (n.kind === "source" || n.kind === "osc") && n.started && !n.stopped)).toHaveLength(0);
    expect(ctx.nodes.slice(before, before + 4).every((n) => n.disconnected)).toBe(true); // the four outputs
    const n = ctx.nodes.length;
    s.update(1, { ...still, speed: 3 }); s.cue("chime"); s.dispose();
    expect(ctx.nodes.length).toBe(n);
  });

  it("the car: nothing is made on foot; driving, the loop turns with the revs and the tyres only squeal past their grip; on foot again it is silent", () => {
    const { a, ctx } = engine(); a.unlock();
    const s = new Soundscape(a), n = ctx.nodes.length;
    s.update(0.1, still); const made = ctx.playing().length;
    s.update(0.1, { ...still, engine: null, screech: 1 }); expect(ctx.playing().length).toBe(made);
    s.update(0.1, { ...still, engine: 10, rpm: 3000, load: 1 });
    const loops = ctx.nodes.slice(n).filter((x) => x.kind === "source" && x.loop); expect(loops).toHaveLength(2); // the engine and the road
    const level = (src: FakeNode) => ((src.out[0] as FakeNode).out[0] as FakeNode).gain.value;
    expect(loops[0].playbackRate.value).toBeCloseTo(1); expect(level(loops[0])).toBe(0); // the starter is still turning
    ctx.currentTime = 1; s.update(0.1, { ...still, engine: 10, rpm: 3000, load: 1 }); expect(level(loops[0])).toBeGreaterThan(0.1);
    s.update(0.1, { ...still, engine: 20, rpm: 6000, load: 1, screech: 0.5 }); expect(loops[0].playbackRate.value).toBeCloseTo(2);
    expect(ctx.nodes.slice(n).filter((x) => x.kind === "source" && x.loop)).toHaveLength(3); // and the tyres
    s.update(0.1, still); expect(loops.map(level)).toEqual([0, 0]);
    vi.useFakeTimers(); s.dispose(); vi.advanceTimersByTime(300); expect(loops.every((x) => x.stopped)).toBe(true);
  });

  it("a sequence's own ambience takes over and its cues fire once, also across a chained shot", () => {
    const { a, ctx } = engine(); a.unlock();
    const seqAmb: AmbienceSpec = { beds: [{ freq: 500, gain: 1 }], cues: [{ at: 0.5, sfx: "cascade" }] };
    const s = new Soundscape(a, { beds: [{ freq: 300, gain: 1 }] });
    s.update(0.1, still);
    const run = (t01s: number[]) => t01s.forEach((t01) => s.update(0.1, { ...still, seq: { amb: seqAmb, t01 } }));
    const osc0 = ctx.started("osc");
    run([0, 0.3, 0.6, 0.9]);
    const afterFirst = ctx.started("osc");
    expect(afterFirst).toBeGreaterThan(osc0); // the cascade rang
    run([0.1, 0.7]); // a chained hold with the same ambience: no second cascade
    expect(ctx.started("osc")).toBe(afterFirst);
    const seqBed = ctx.nodes.find((n) => n.kind === "filter" && n.frequency.value === 500)!;
    s.update(0.1, still); // the sequence is over
    expect(seqBed).toBeTruthy();
    expect(ctx.nodes.filter((n) => n.kind === "source" && n.loop && !n.stopped)).toHaveLength(1); // only the chapter's bed plays on
  });

  it("the music plays slow chords while the game plays, none while paused", () => {
    const { a, ctx } = engine(); a.unlock();
    const m = new Music(a, { root: 146.83, mode: "bhupali" }, { dry: a.bus.music });
    for (let i = 0; i < 60 * 30; i++) m.update(1 / 60);
    expect(m.played).toBeGreaterThanOrEqual(3); expect(m.played).toBeLessThanOrEqual(6);
    a.setPaused(true);
    const n = m.played, osc = ctx.started("osc");
    for (let i = 0; i < 60 * 30; i++) m.update(1 / 60);
    expect(m.played).toBe(n);
    expect(ctx.started("osc")).toBe(osc);
  });

  it("chords are 2-3 notes, never a cluster", () => {
    for (let i = 0; i < 200; i++) {
      const c = pickChord();
      expect(c.length).toBeGreaterThanOrEqual(2); expect(c.length).toBeLessThanOrEqual(3);
      for (let k = 1; k < c.length; k++) expect(c[k] - c[k - 1]).toBeGreaterThanOrEqual(2);
    }
  });
});
