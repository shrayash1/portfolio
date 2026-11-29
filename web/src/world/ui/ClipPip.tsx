import { clipUrl, type Clip } from "../story/vlogs";

/** A muted clip of the owner's real vlog in a corner card while a cutscene plays. Taps go straight through (to skip).
 *  `hidden` (the pause menu) hides it without unmounting, so it doesn't restart from its start on resume. */
export function ClipPip({ clip, hidden = false }: { clip: Clip | null; hidden?: boolean }) {
  if (!clip) return null;
  return (
    <div className="clippip" aria-hidden="true" style={hidden ? { visibility: "hidden" } : undefined}>
      <span className="clippip-tag"><i />The real vlog</span>
      <iframe src={clipUrl(clip)} title="Vlog clip" tabIndex={-1} allow="autoplay; encrypted-media" />
    </div>
  );
}
