// The page's one AudioContext: buses, unlock on the first gesture, mute while paused or hidden.
// Everything here is a no-op until a gesture has unlocked audio, and when Web Audio is missing.

export type NoiseColor = "white" | "pink" | "brown";
export type Bus = "music" | "amb" | "sfx" | "ui";
export const MAX_VOICES = 24; // one-shot voices sounding at once (sfx, music notes); more are dropped
const MIX: Record<Bus, number> = { music: 0.42, amb: 0.8, sfx: 0.75, ui: 0.6 }; // the bus levels under the master volume
const DUCK = 0.35; // music level while someone is talking
const HIDE_FADE = 0.12, HIDE_SUSPEND_MS = 150; // the hide fade reaches 0 before the suspend

type Make = () => AudioContext | null;
const defaultMake: Make = () => {
  const C = (globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
    ?? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!C) return null;
  try { return new C({ latencyHint: "interactive" }); } catch { try { return new C(); } catch { return null; } } // old webkitAudioContext takes no options
};

export class AudioEngine {
  ctx: AudioContext | null = null;
  bus!: Record<Bus, GainNode>;
  reverb!: ConvolverNode;
  private master!: GainNode;
  private game!: GainNode; // music + amb + sfx: muted while the game is paused (the menu's ui sounds still play)
  private noiseBufs = new Map<NoiseColor, AudioBuffer>();
  private ends: number[] = [];
  private failed = false;
  private visTok = 0; // the latest hide/show: a quick show cancels a pending suspend
  private visTimer: ReturnType<typeof setTimeout> | undefined;
  private clearVis() { clearTimeout(this.visTimer); this.visTimer = undefined; }
  enabled = true; volume = 0.7; paused = false; hidden = false; ducked = false;

  constructor(private make: Make = defaultMake) {}

  /** Creates the context (once) and resumes it. Call from inside a user gesture. */
  unlock(): void {
    if (this.failed) return;
    try {
      if (!this.ctx) {
        const ctx = this.make();
        if (!ctx) { this.failed = true; return; }
        this.ctx = ctx;
        this.build(ctx);
        this.apply();
      }
      if (this.ctx.state !== "running" && !this.hidden) { // later gestures: only while the browser holds it suspended
        // old iOS: a silent buffer played inside a real activation (a touchend, not the first pointerdown) finishes the unlock
        const ctx = this.ctx, s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(0);
        void ctx.resume?.()?.catch(() => {});
      }
    } catch { this.failed = true; this.ctx = null; }
  }

  private build(ctx: AudioContext) {
    const g = () => ctx.createGain();
    this.master = g();
    const comp = ctx.createDynamicsCompressor?.(); // a gentle safety limiter: nothing ever spikes
    if (comp) { comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25; this.master.connect(comp); comp.connect(ctx.destination); }
    else this.master.connect(ctx.destination);
    this.game = g(); this.game.connect(this.master);
    this.bus = { music: g(), amb: g(), sfx: g(), ui: g() };
    for (const k of ["music", "amb", "sfx"] as const) { this.bus[k].gain.value = MIX[k]; this.bus[k].connect(this.game); }
    this.bus.ui.gain.value = MIX.ui; this.bus.ui.connect(this.master);
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = impulse(ctx, 2.6);
    const wet = g(); wet.gain.value = 0.5; this.reverb.connect(wet); wet.connect(this.game);
    this.master.gain.value = 0;
  }

  /** Sound can be heard: unlocked, on, and the page visible. */
  get live() { return !!this.ctx && this.enabled && !this.hidden; }
  /** Game sounds can be heard: live and not paused. */
  get playing() { return this.live && !this.paused; }
  get now() { return this.ctx?.currentTime ?? 0; }

  setEnabled(on: boolean) { this.enabled = on; this.apply(); }
  setVolume(v: number) { this.volume = Math.min(1, Math.max(0, v)); this.apply(); }
  setPaused(p: boolean) { this.paused = p; this.apply(); }
  /** Hide: a linear fade that reaches exactly 0 at 120 ms, then suspend at 150 ms (suspending mid-fade freezes it: a pop). Show: resume from silence and fade in. */
  setHidden(h: boolean) {
    const was = this.hidden;
    this.hidden = h;
    if (h === was) return; // a repeat: a visible page doesn't dip, a pending suspend stays armed
    const ctx = this.ctx, tok = ++this.visTok;
    this.clearVis();
    if (!ctx) return;
    try {
      if (h) {
        const g = this.master.gain, t = ctx.currentTime;
        g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + HIDE_FADE);
        this.visTimer = setTimeout(() => { this.visTimer = undefined; if (tok === this.visTok && this.hidden) void ctx.suspend?.()?.catch(() => {}); }, HIDE_SUSPEND_MS);
      } else {
        this.master.gain.cancelScheduledValues(ctx.currentTime);
        this.master.gain.setValueAtTime(0, ctx.currentTime);
        void ctx.resume?.()?.catch(() => {});
        this.apply();
      }
    } catch { /* ignore */ }
  }
  /** Music dips under dialogue and subtitles. */
  duck(on: boolean) {
    if (on === this.ducked) return;
    this.ducked = on;
    if (this.ctx) this.bus.music.gain.setTargetAtTime(MIX.music * (on ? DUCK : 1), this.now, 0.35);
  }

  private apply() {
    if (!this.ctx) return;
    const t = this.now;
    if (!this.hidden) this.master.gain.setTargetAtTime(this.live ? this.volume : 0, t, 0.06); // hidden: the hide fade owns the master
    this.game.gain.setTargetAtTime(this.paused ? 0 : 1, t, 0.05);
    this.bus.music.gain.setTargetAtTime(MIX.music * (this.ducked ? DUCK : 1), t, 0.35); // a duck asked for before the unlock
  }

  /** A two-second looping noise buffer, generated once per colour. */
  noise(color: NoiseColor): AudioBuffer {
    let b = this.noiseBufs.get(color);
    if (b) return b;
    const ctx = this.ctx!, n = Math.floor(ctx.sampleRate * 2);
    b = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (color === "white") d[i] = w * 0.5;
      else if (color === "pink") { b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0527; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11; }
      else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    }
    this.noiseBufs.set(color, b);
    return b;
  }

  /** Reserves a voice for `dur` seconds; false when it can't be heard (paused, hidden, off; ui sounds ignore the pause) or MAX_VOICES are already sounding. */
  claim(dur: number, ui = false): boolean {
    if (!(ui ? this.live : this.playing)) return false;
    const t = this.now;
    this.ends = this.ends.filter((e) => e > t);
    if (this.ends.length >= MAX_VOICES) return false;
    this.ends.push(t + dur);
    return true;
  }

  /** Listens for the first gesture (unlock), page visibility, and button hover/click. Returns the undo. */
  arm(target: Window = window, doc: Document = document): () => void {
    const gesture = () => this.unlock();
    const vis = () => this.setHidden(doc.hidden);
    const btn = (e: Event) => (e.target as Element | null)?.closest?.("button, .btn") as Element | null;
    const over = (e: PointerEvent) => {
      const b = btn(e);
      if (b && !b.contains(e.relatedTarget as Node | null) && e.pointerType === "mouse") ui?.("hover");
    };
    const click = (e: Event) => { const b = btn(e); if (b && !b.matches(".tbtn.talk")) ui?.("click"); }; // Talk has its own blip
    const evs = ["pointerdown", "keydown", "touchend"] as const;
    evs.forEach((k) => target.addEventListener(k, gesture, { capture: true, passive: true }));
    doc.addEventListener("visibilitychange", vis);
    doc.addEventListener("pointerover", over as EventListener);
    doc.addEventListener("click", click, true);
    vis();
    return () => {
      this.clearVis();
      evs.forEach((k) => target.removeEventListener(k, gesture, { capture: true }));
      doc.removeEventListener("visibilitychange", vis);
      doc.removeEventListener("pointerover", over as EventListener);
      doc.removeEventListener("click", click, true);
    };
  }
}

// the ui voices are registered by sfx.ts (kept out of here so this file stays the plumbing)
let ui: ((name: "hover" | "click") => void) | null = null;
export const setUiVoice = (fn: typeof ui) => { ui = fn; };

/** A stereo room tail: decaying noise, a little darker at the end. */
function impulse(ctx: AudioContext, secs: number): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * secs), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < n; i++) { const k = i / n; lp += (Math.random() * 2 - 1 - lp) * (0.9 - 0.7 * k); d[i] = lp * Math.pow(1 - k, 3); }
  }
  return b;
}

export const audio = new AudioEngine();

// the sound settings, remembered for this browser session
const KEY = "journey.sound";
export function loadSoundPrefs(): { sound: boolean; volume: number } {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (v && typeof v.sound === "boolean" && typeof v.volume === "number") return { sound: v.sound, volume: Math.min(1, Math.max(0, v.volume)) };
  } catch { /* storage blocked */ }
  return { sound: true, volume: 0.7 };
}
export function saveSoundPrefs(p: { sound: boolean; volume: number }) { try { sessionStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ } }
