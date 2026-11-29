import { clipUrl, type Clip } from "../story/vlogs";

/** A muted clip of the owner's real vlog in a corner card while a cutscene plays. Taps go straight through (to skip). */
export function ClipPip({ clip }: { clip: Clip | null }) {
  if (!clip) return null;
  return (
    <div className="clippip" aria-hidden="true">
      <span className="clippip-tag"><i />The real vlog</span>
      <iframe src={clipUrl(clip)} title="Vlog clip" tabIndex={-1} allow="autoplay; encrypted-media" />
    </div>
  );
}
