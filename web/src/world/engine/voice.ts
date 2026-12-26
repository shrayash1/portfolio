// Spoken lines: his own voice on his, other voices on everyone else's. It follows the words on screen: a line up starts it, the next line, a skip or an empty screen stops it.
// Nepali unless the player picks English. A line with no Nepali recording is said in English: all of Chapter 8, the visa counter, and everyone but him.
import type { AudioEngine } from "./audio";
import { VOICE, VOICE_V, type Cut, type Lang } from "../story/voice";

const KEY = "journey.voice";
const LATE = 1; // seconds a line may already be up when its recording arrives; later than that it stays silent
export function savedLang(): Lang | null { try { const v = localStorage.getItem(KEY); return v === "ne" || v === "en" ? v : null; } catch { return null; } }
let lang: Lang = savedLang() ?? "ne";
export const voiceLang = () => lang;
/** Is there a Nepali voice yet? Until then there is nothing to choose, so nothing asks. */
export const hasNepali = () => Object.keys(VOICE.ne).length > 0;
export function setVoiceLang(l: Lang) { lang = l; try { localStorage.setItem(KEY, l); } catch { /* private mode: this visit only */ } }

/** The recording of a line in the language picked, and the file it is in; null: nobody recorded it. */
export function spoken(text: string): { file: string; cut: Cut } | null {
  const l: Lang = lang === "ne" && VOICE.ne[text] ? "ne" : "en", cut = VOICE[l][text];
  return cut ? { file: `${l}${cut[0]}`, cut } : null;
}

/** The words to show for a line: the story's, or his own where he said something else in the recording. */
export const shown = (text: string) => spoken(text)?.cut[3] ?? text;

export class Voice {
  private bufs = new Map<string, AudioBuffer | null>(); // null: on its way, or missing
  private asked: Lang | null = null; private line: string | null = null; private up = 0; private held = -1; private at = 0; // at: the clock at the line's first word
  private on: { src: AudioBufferSourceNode; g: GainNode } | null = null;
  constructor(private a: AudioEngine, private out: AudioNode, private chapter: number) {}

  /** Every frame: the line on screen now, or null. */
  update(line: string | null, dt: number) {
    if (this.a.live && this.asked !== lang) { this.asked = lang; this.fetch(); }
    if (line !== this.line) { this.stop(); this.line = line; this.up = 0; this.held = -1; }
    if (!line) return;
    const s = spoken(line), buf = s && this.bufs.get(s.file);
    if (buf && this.a.live) {
      if (this.held >= 0) { const from = this.held; this.held = -1; if (from < s.cut[2]) this.play(buf, s.cut, from); }
      else if (!this.on && this.up < LATE) this.play(buf, s.cut, 0);
    }
    this.up += dt;
  }
  /** The game pauses: the line stops, and goes on from the same word at the next update. */
  hold() { if (this.on) { this.held = this.a.now - this.at; this.up = LATE; this.stop(); } }
  stop() {
    if (!this.on) return;
    const { src, g } = this.on, t = this.a.now; this.on = null;
    try { g.gain.setTargetAtTime(0, t, 0.02); src.stop(t + 0.12); } catch { /* already over */ }
  }
  private play(buf: AudioBuffer, [, start, secs]: Cut, from: number) {
    try {
      const ctx = this.a.ctx!, src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buf; src.connect(g); g.connect(this.out); src.start(ctx.currentTime, start + from, secs - from + 0.1);
      src.onended = () => g.disconnect(); this.on = { src, g }; this.at = this.a.now - from;
    } catch { /* no voice: the words are on screen */ }
  }
  /** This chapter's one or two small files (its Nepali lines, and those only said in English). */
  private fetch() {
    const files = new Set(Object.values(VOICE).flatMap((v) => Object.entries(v)).filter(([, c]) => c[0] === this.chapter).map(([t]) => spoken(t)!.file));
    for (const f of files) {
      if (this.bufs.has(f)) continue;
      this.bufs.set(f, null);
      void fetch(`journey/voice/${f}.mp3?v=${VOICE_V}`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((d) => this.a.ctx!.decodeAudioData(d)).then((b) => { this.bufs.set(f, b); }).catch(() => { /* stays silent */ });
    }
  }
}
