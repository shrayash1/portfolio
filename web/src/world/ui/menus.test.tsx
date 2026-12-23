// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { StartScreen } from "./StartScreen";
import { Memories } from "./Memories";
import { PauseMenu, type Settings } from "./PauseMenu";
import { CHAPTERS } from "../story/chapters";
import { MEMORY_LISTS, MEMORY_TOTALS } from "../story/memories";
import "../chapters/ch1"; import "../chapters/ch2"; import "../chapters/ch3"; import "../chapters/ch4"; import "../chapters/ch-break"; import "../chapters/ch6"; import "../chapters/ch7"; import "../chapters/ch8";

afterEach(() => vi.unstubAllGlobals());
const settings: Settings = { quality: "standard", look: 0.6, time: "auto", subtitles: true, sound: true, volume: 0.7 }, no = () => {};
const start = (chapter: number, done: number[], s = settings) => renderToStaticMarkup(<StartScreen chapter={chapter} done={done} settings={s} onSettings={no} onOpenSettings={no} onPlay={no} onSelect={no} onMemories={no} onSandbox={no} />);

it("the start menu says Play to someone new and Continue, with the chapter, to someone who has played", () => {
  expect(start(1, [])).toContain("Play the story"); const h = start(4, [1, 2, 3]);
  expect(h).toContain("Continue story"); expect(h).toContain("Chapter 4: Team lead"); expect(h).toContain("3 of 8 completed");
  expect(start(1, [], { ...settings, quality: "lite" })).toContain("Lite mode on");
});
it("the archive knows every memory in the game, and names only the ones that were found", () => {
  for (const c of CHAPTERS) expect(MEMORY_LISTS[c.id], c.en).toHaveLength(MEMORY_TOTALS[c.id]);
  const m = MEMORY_LISTS[4][0]; vi.stubGlobal("localStorage", { getItem: (k: string) => (k === "journey-finds" ? JSON.stringify({ 4: [m.id] }) : null) });
  const h = renderToStaticMarkup(<Memories onBack={no} onPick={no} />);
  expect(h).toContain(m.name); expect(h).not.toContain(MEMORY_LISTS[4][1].name); expect(h.match(/Not found yet/g)).toHaveLength(28); expect(h).toContain("1 of 29 found");
});
it("the same settings open over the start menu, without the way back to a game that isn't running", () => {
  const over = renderToStaticMarkup(<PauseMenu settings={settings} onSettings={no} onResume={no} />), paused = renderToStaticMarkup(<PauseMenu chapter={CHAPTERS[2]} objective="Sketch the levels" settings={settings} onSettings={no} onResume={no} onSelect={no} />);
  expect(over).toContain("Done"); expect(over).not.toContain("Resume"); expect(over).not.toContain("Chapter select");
  expect(paused).toContain("Resume"); expect(paused).toContain("Sketch the levels"); expect(paused).toContain("First studio"); expect(paused).not.toContain(">Done<");
});

it("a picture handed to the stylesheet has its full address (the built site keeps its styles in another folder)", async () => {
  const { PIC_URL } = await import("./Backdrop"); expect(PIC_URL("b1")).toMatch(/^url\("https?:\/\/.+\/journey\/menu\/b1\.webp"\)$/);
});
