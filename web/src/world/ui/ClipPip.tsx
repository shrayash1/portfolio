import { clipUrl, localThumb, type Clip } from "../story/vlogs";

/** A muted clip of the owner's real vlog (or his photo of that day) in a corner card while a cutscene plays. Taps go straight through (to skip).
 *  `hidden` (the pause menu) hides it without unmounting, so it doesn't restart from its start on resume. */
const HUSH = [500, 1500, 3000], NO_CAPTIONS = JSON.stringify({ event: "command", func: "unloadModule", args: ["captions"] }); // (YouTube turns its automatic captions on for a muted video: "[Music]" over a small picture)
export function ClipPip({ clip, hidden = false }: { clip: Clip | null; hidden?: boolean }) {
  if (!clip) return null;
  if ("photo" in clip) return <div className="clippip photo" aria-hidden="true" style={hidden ? { visibility: "hidden" } : undefined}><span className="clippip-tag"><i />The real photo</span><img src={clip.photo} alt="" /></div>;
  return (
    <div className="clippip" aria-hidden="true" style={{ backgroundImage: `url(${localThumb(clip.id)})`, visibility: hidden ? "hidden" : undefined }}>
      <span className="clippip-tag"><i />The real vlog</span>
      <iframe key={clip.start} src={clipUrl(clip)} title="Vlog clip" tabIndex={-1} allow="autoplay; encrypted-media" onLoad={(e) => { const w = e.currentTarget.contentWindow; for (const t of HUSH) setTimeout(() => w?.postMessage(NO_CAPTIONS, "https://www.youtube-nocookie.com"), t); }} />
    </div>
  );
}
