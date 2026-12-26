import { useEffect } from "react";
import type { Lang } from "../story/voice";

/** Asked once, over the start menu: the language he speaks in. */
export function VoicePick({ onPick }: { onPick: (l: Lang) => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onPick("ne"); };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [onPick]);
  return (
    <div className="scrim" role="dialog" aria-modal="true" aria-label="Voice language">
      <div className="panel pause voicepick">
        <h3>Which language should I speak?</h3>
        <button type="button" className="btn primary" autoFocus onClick={() => onPick("ne")}><b><span className="dv" lang="ne">नेपाली</span> Nepali</b><small>With English subtitles</small></button>
        <button type="button" className="btn" onClick={() => onPick("en")}><b>English</b><small>With English subtitles</small></button>
        <p className="sub">The visa interview and Maryland are always in English. You can change this in Settings.</p>
      </div>
    </div>
  );
}
