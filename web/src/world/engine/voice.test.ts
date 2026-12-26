// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AudioEngine } from "./audio";
import { FakeAudioContext } from "./audio-fake";
import { VOICE } from "../story/voice";
import { savedLang, setVoiceLang, shown, spoken, Voice } from "./voice";

const kept = { en: { ...VOICE.en }, ne: { ...VOICE.ne } };
const table = (t: typeof VOICE) => { for (const l of ["en", "ne"] as const) { for (const k of Object.keys(VOICE[l])) delete VOICE[l][k]; Object.assign(VOICE[l], t[l]); } };
const rig = async () => {
  vi.stubGlobal("fetch", vi.fn(async (u: string) => (u.includes("en9") ? { ok: false } : { ok: true, arrayBuffer: async () => new ArrayBuffer(8) })));
  const ctx = new FakeAudioContext() as FakeAudioContext & { decodeAudioData: () => Promise<unknown> }; ctx.decodeAudioData = async () => ({ duration: 9 });
  const a = new AudioEngine(() => ctx as unknown as AudioContext); a.unlock(); const v = new Voice(a, ctx.destination as never, 1);
  const base = ctx.playing().length, frame = (line: string | null, dt = 0.1) => { v.update(line, dt); ctx.currentTime += dt; };
  frame(null); await vi.waitFor(() => expect(fetch).toHaveBeenCalled()); await new Promise((r) => setTimeout(r));
  return { v, ctx, frame, heard: () => ctx.playing().length - base };
};
beforeEach(() => { const kv: Record<string, string> = {}; vi.stubGlobal("localStorage", { getItem: (k: string) => kv[k] ?? null, setItem: (k: string, v: string) => { kv[k] = v; } }); table({ en: { Hi: [1, 0, 2], Bye: [1, 3, 1], Visa: [1, 5, 1], Lost: [9, 0, 1] }, ne: { Hi: [1, 0, 2.5], Bye: [1, 3, 1] } }); setVoiceLang("ne"); });
afterEach(() => { setVoiceLang("ne"); table(kept); vi.unstubAllGlobals(); });

describe("his voice", () => {
  it("speaks Nepali unless English is picked, and English where a line has no Nepali", () => {
    expect(spoken("Hi")!.file).toBe("ne1"); expect(spoken("Visa")!.file).toBe("en1"); expect(spoken("Nobody said this")).toBeNull();
    setVoiceLang("en"); expect(spoken("Hi")!.file).toBe("en1"); expect(savedLang()).toBe("en");
  });
  it("shows the English of what he really says in Nepali, and the story's own words otherwise", () => {
    VOICE.ne.Hi = [1, 0, 2, "Hey you"]; expect(shown("Hi")).toBe("Hey you"); expect(shown("Bye")).toBe("Bye"); expect(shown("Nobody said this")).toBe("Nobody said this");
    setVoiceLang("en"); expect(shown("Hi")).toBe("Hi");
  });
  it("says a line once, and stops for the next line, a skip or an empty screen", async () => {
    const { frame, heard, ctx } = await rig();
    frame("Hi"); expect(heard()).toBe(1); for (let i = 0; i < 40; i++) frame("Hi"); expect(ctx.started("source")).toBe(heard() + ctx.started("source") - 1); expect(heard()).toBe(1);
    frame("Bye"); expect(heard()).toBe(1); frame(null); expect(heard()).toBe(0);
    frame("Nobody said this"); expect(heard()).toBe(0);
  });
  it("a pause stops it mid-line and play goes on from the same word; a line already said isn't said again", async () => {
    const { v, frame, heard, ctx } = await rig(), from: unknown[][] = [], make = ctx.createBufferSource.bind(ctx);
    ctx.createBufferSource = () => { const n = make(); const s = n.start.bind(n); (n as { start: (...a: unknown[]) => void }).start = (...a) => { from.push(a); s(); }; return n; };
    for (let i = 0; i < 5; i++) frame("Hi");
    v.hold(); expect(heard()).toBe(0); ctx.currentTime += 60; frame("Hi"); expect(heard()).toBe(1);
    expect(from).toHaveLength(2); expect(from[1][1]).toBeCloseTo(0.5, 1);
    for (let i = 0; i < 30; i++) frame("Hi"); v.hold(); frame("Hi"); frame("Hi"); expect(from).toHaveLength(2);
  });
});

describe("the recordings", () => {
  const files = Object.entries(import.meta.glob("../chapters/ch*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>).filter(([f]) => !f.includes(".test."));
  const S = '"(?:[^"\\\\]|\\\\.)*"', find = (re: string) => files.flatMap(([f, s]) => [...s.matchAll(new RegExp(re, "g"))].map((m) => ({ f, up: Number(m[1]), text: JSON.parse(m[2]) as string })));
  const scenes = [...find(`for: ([\\d.]+), who: ${S}, text: (${S})`), ...find(`= stop\\(${S}, ${S}, [^,]+, [\\d.]+, ([\\d.]+), (${S})`)]; // a line in a cutscene, and how long it stays up
  const others = find(`()who: "(?!You")[^"]+", text: (${S})`);
  const said = [...scenes.filter((l) => !kept.en[l.text] || !others.some((o) => o.text === l.text)), ...find(`()who: "You", text: (${S})`), ...find(`()^  (?:tech|cafe|fair|studio|library): (${S})`.replace("^", "\\n"))];
  it("every line in the story has one, in Nepali too, but not in Chapter 8 or at the visa counter", () => {
    expect(others.length).toBeGreaterThanOrEqual(27);
    for (const { f, text: t } of others) { expect(kept.en[t], `${f}: ${t}`).toBeDefined(); expect(!!kept.ne[t], t).toBe(!/^(Good morning\. Passport|Your visa|Okay everyone)/.test(t)); }
    expect(new Set(said.map((l) => l.text)).size).toBeGreaterThanOrEqual(68);
    for (const { f, text: t } of said) { expect(kept.en[t], `${f}: ${t}`).toBeDefined(); if (f.includes("/ch8")) expect(kept.ne[t], t).toBeUndefined(); }
    for (const t of ["Good morning. Here you are.", "Thank you. Really, thank you."]) expect(kept.ne[t]).toBeUndefined();
    if (Object.keys(kept.ne).length) for (const t of new Set(said.map((l) => l.text))) if (kept.en[t][0] !== 8) expect(!!kept.ne[t], t).toBe(!/^(Token 27|Good morning\. Here|Thank you\. Really|Hello, America|Hello guys)/.test(t));
  });
  it("a scene's line stays up at least as long as he speaks", () => {
    for (const { f, up, text } of scenes) for (const l of ["en", "ne"] as const) { const c = kept[l][text]; if (c) expect(c[2], `${f} ${l}: ${text}`).toBeLessThanOrEqual(up + 0.05); }
  });
});
