import type { KeyboardEvent, ReactNode } from "react";
import { CHAPTERS } from "../story/chapters";
import { allMemories } from "../story/memories";
import { lookFor } from "../engine/renderer";
import { arrowTarget } from "./ChapterSelect";
import type { Settings } from "./PauseMenu";

const D: Record<string, ReactNode> = {
  play: <path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none" />, list: <path d="M4 6h.01M4 12h.01M4 18h.01M9 6h11M9 12h11M9 18h11" />,
  car: <path d="M4 16v-3.5l2-5.5h12l2 5.5V16M3 16h18M7 16v2.5M17 16v2.5M4 12.5h16" />, gear: <><circle cx="12" cy="12" r="3.2" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" /></>,
  book: <><path d="M6 3.5h12v17H8a2 2 0 0 1-2-2z" /><path d="M6 18.5a2 2 0 0 1 2-2h10M12 6.5l1 2.2 2.4.2-1.8 1.6.5 2.4-2.1-1.3-2.1 1.3.5-2.4-1.8-1.6 2.4-.2z" /></>,
  card: <><rect x="3" y="6.5" width="18" height="12.5" rx="2" /><path d="M9 6.5V4.5h6v2M3 12h18" /></>, sound: <path d="M4 10v4h3l5 4V6L7 10zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" />, mute: <path d="M4 10v4h3l5 4V6L7 10zM16 10l5 5M21 10l-5 5" />,
};
const Icon = ({ n }: { n: string }) => <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{D[n]}</svg>;

type Props = { chapter: number; done: number[]; settings: Settings; onSettings: (s: Settings) => void; onOpenSettings: () => void; onPlay: () => void; onSelect: () => void; onMemories: () => void; onSandbox: () => void };
export function StartScreen({ chapter, done, settings, onSettings, onOpenSettings, onPlay, onSelect, onMemories, onSandbox }: Props) {
  const mem = allMemories(), fresh = !done.length && chapter === 1, lite = settings.quality === "lite";
  const set = (s: Partial<Settings>) => onSettings({ ...settings, ...s });
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    const all = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(".row")), to = arrowTarget(e.key, all.indexOf(document.activeElement as HTMLElement), all.map(() => true));
    if (to >= 0) { e.preventDefault(); all[to].focus(); }
  };
  return (
    <main className="screen start">
      <div className="quick">
        <button type="button" className="btn chip" aria-pressed={settings.sound} onClick={() => set({ sound: !settings.sound })}><Icon n={settings.sound ? "sound" : "mute"} />Sound {settings.sound ? "on" : "off"}</button>
        <label className="btn chip vol"><Icon n="sound" /><input type="range" className="volume" min={0} max={100} step={5} value={Math.round(settings.volume * 100)} disabled={!settings.sound} aria-label="Volume" onChange={(e) => set({ volume: Number(e.currentTarget.value) / 100 })} /></label>
        <button type="button" className="btn chip" aria-pressed={lite} onClick={() => { const quality = lite ? "standard" : "lite"; set({ quality, look: lookFor(quality) }); }}><i className="dot" />Lite mode {lite ? "on" : "off"}</button>
      </div>
      <header className="masthead">
        <p className="tag">A playable story by Shrayash Pradhan</p>
        <h1 className="title">The Journey</h1>
        <p className="sub"><span className="dv" lang="ne">यात्रा</span> · from Kathmandu to Maryland</p>
      </header>
      <nav className="menu" aria-label="Main menu" onKeyDown={onKey}>
        <button type="button" className="btn row primary" onClick={onPlay} autoFocus><Icon n="play" /><span><b>{fresh ? "Play the story" : "Continue story"}</b><small>Chapter {chapter}: {CHAPTERS[chapter - 1].en}</small></span></button>
        <button type="button" className="btn row" onClick={onSelect}><Icon n="list" /><span><b>Chapter select</b><small>{done.length} of {CHAPTERS.length} completed</small></span></button>
        <button type="button" className="btn row" onClick={onMemories}><Icon n="book" /><span><b>Memories archive</b><small>{mem.found} / {mem.total} found</small></span></button>
        <button type="button" className="btn row slim" onClick={onSandbox}><Icon n="car" /><span><b>Maryland sandbox</b></span></button>
        <button type="button" className="btn row slim" onClick={onOpenSettings}><Icon n="gear" /><span><b>Settings &amp; lite mode</b></span></button>
        <a className="btn row slim" href="portfolio.html"><Icon n="card" /><span><b>Portfolio &amp; contact</b></span></a>
        <p className="keys"><kbd>↑↓</kbd>Navigate<kbd>↵</kbd>Select</p>
      </nav>
      <p className="run">Current run: {done.length} of {CHAPTERS.length} chapters completed · {mem.found} {mem.found === 1 ? "memory" : "memories"} found</p>
      <p className="made">Built with three.js · shrayash.com.np</p>
    </main>
  );
}
