import { useEffect, useState } from "react";
import { isHigh, lookFor, type Quality } from "../engine/renderer";
import { isCapable } from "../engine/capable";
import type { TimeName } from "../engine/sky";
import type { BagPick } from "../engine/bag";

export type TimeSetting = TimeName | "auto";
export interface Settings { quality: Quality; look: number; time: TimeSetting; subtitles: boolean; sound: boolean; volume: number; film?: boolean; bag?: BagPick } // volume 0..1

/** The time of day to show: Auto is the chapter's own; a picked time overrides it for the session. */
export const timeFor = (setting: TimeSetting, chapterTime: TimeName): TimeName => (setting === "auto" ? chapterTime : setting);

function Seg<T extends string | boolean>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="setting">
      <span className="label" id={"s-" + label}>{label}</span>
      <div className="seg" role="group" aria-labelledby={"s-" + label}>
        {options.map(([v, text]) => (
          <button key={String(v)} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{text}</button>
        ))}
      </div>
    </div>
  );
}

export function PauseMenu({ settings, onSettings, onResume, onSelect }: { settings: Settings; onSettings: (s: Settings) => void; onResume: () => void; onSelect: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.repeat) onResume(); };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [onResume]);
  const set = (p: Partial<Settings>) => onSettings({ ...settings, ...p });
  const [ask, setAsk] = useState<Quality | null>(null); // a phone choosing High/Ultra is asked first
  const [loading, setLoading] = useState(false);
  const apply = (quality: Quality) => set({ quality, look: lookFor(quality) });
  const pick = (q: Quality) => {
    if (isHigh(q) && !isHigh(settings.quality) && matchMedia("(hover: none)").matches) setAsk(q);
    else apply(q);
  };
  const confirm = async (q: Quality) => {
    setAsk(null);
    if (q === "ultra") { setLoading(true); await new Promise((r) => setTimeout(r, 60)); } // lets "Loading Ultra…" paint before the heavier size is set
    apply(q); setLoading(false);
  };
  return (
    <div className="scrim">
      <div className="panel pause" role="dialog" aria-modal="true" aria-label="Paused">
        <h2 className="big small">Paused</h2>
        <button type="button" className="btn primary" onClick={onResume} autoFocus>Resume</button>
        <button type="button" className="btn" onClick={onSelect}>Chapter select</button>
        <a className="btn" href="portfolio.html#work">See the games →</a>
        <a className="btn" href="/">Back to the website</a>
        <Seg label="Quality" value={settings.quality} onChange={pick} options={[["lite", "Lite"], ["standard", "Standard"], ["high", "High"], ["ultra", "Ultra"]]} />
        {loading && <p className="sub" role="status">Loading Ultra…</p>}
        {ask && (
          <div className="setting" role="alertdialog" aria-label="Higher quality">
            <p className="sub">Higher quality loads more and uses more battery. Continue?</p>
            <div className="seg">
              <button type="button" onClick={() => setAsk(null)}>Wait</button>
              <button type="button" onClick={() => void confirm(ask)}>Continue</button>
            </div>
          </div>
        )}
        <label className="setting">
          <span className="label">Look</span>
          <input type="range" className="volume" min={0} max={100} step={5} value={Math.round(settings.look * 100)} disabled={settings.quality === "lite"} aria-label="Look" onChange={(e) => set({ look: Number(e.currentTarget.value) / 100 })} />
        </label>
        <Seg label="Time of day" value={settings.time} onChange={(time) => set({ time })} options={[["auto", "Auto"], ["morning", "Morning"], ["golden", "Golden hour"], ["dusk", "Dusk"]]} />
        <Seg label="Backpack" value={settings.bag ?? "auto"} onChange={(bag) => set({ bag })} options={[["auto", "Auto"], ["on", "On"], ["off", "Off"]]} />
        <Seg label="Subtitles" value={settings.subtitles} onChange={(subtitles) => set({ subtitles })} options={[[true, "On"], [false, "Off"]]} />
        {isCapable() && <Seg label="Film intros" value={settings.film !== false} onChange={(film) => set({ film })} options={[[true, "On"], [false, "Off"]]} />}
        <Seg label="Sound" value={settings.sound} onChange={(sound) => set({ sound })} options={[[true, "On"], [false, "Off"]]} />
        <label className="setting">
          <span className="label">Volume</span>
          <input type="range" className="volume" min={0} max={100} step={5} value={Math.round(settings.volume * 100)} disabled={!settings.sound} aria-label="Volume" onChange={(e) => set({ volume: Number(e.currentTarget.value) / 100 })} />
        </label>
      </div>
    </div>
  );
}
