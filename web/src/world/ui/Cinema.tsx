import { useSyncExternalStore } from "react";
import { shown } from "../engine/voice";
import { store } from "../store";

/** Letterbox bars, timed subtitles and the optional ● REC vlog badge while a sequence plays. A tap skips it, once it may be
 *  skipped (story/progress canSkip); until then only the picture shows, and Esc or the HUD's button pauses. */
export function Cinema({ onSkip, onSkipGroup }: { onSkip: () => void; onSkipGroup?: () => void }) {
  const s = useSyncExternalStore(store.subscribe, store.get, store.get);
  if (!s.cinema) return null;
  return (
    <div className={s.seqLocked ? "cinema locked" : "cinema"} onPointerDown={s.seqLocked ? undefined : onSkip}>
      <i className="bar top" /><i className="bar bottom" />
      {s.rec && <span className="rec"><i />REC{s.rec.title && <b>{s.rec.title}</b>}</span>}
      {s.seqTitle && <p className="seqtitle">{s.seqTitle}</p>}
      {s.subtitle && <p className="sublines" role="status"><b>{s.subtitle.who}</b> {shown(s.subtitle.text)}</p>}
      {!s.seqLocked && s.seqGroup && onSkipGroup && <button type="button" className="btn skiptrip" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onSkipGroup(); }}>{s.seqSkip ?? "Skip"}</button>}
      {!s.seqLocked && <span className="skiphint">{s.seqGroup ? `Esc or tap: next · hold Esc: ${(s.seqSkip ?? "Skip").toLowerCase()}` : "Esc or tap to skip"}</span>}
    </div>
  );
}
