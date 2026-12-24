import { useEffect, useRef, useState } from "react";
import { clipUrl, type Clip } from "../story/vlogs";
import { hearPlayer, tell } from "./youtube";

/** The video itself. `onPlay`: it has really started. */
function Video({ clip, onPlay }: { clip: { id: string; start: number }; onPlay: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null), first = useRef(clip), play = useRef(onPlay); play.current = onPlay;
  useEffect(() => hearPlayer(() => frame.current, (s) => {
    if (s === 1) { tell(frame.current, "unloadModule", "captions"); play.current(); } // (YouTube turns its automatic captions on for a muted video)
    else if (s === 2 || s === 5) tell(frame.current, "playVideo");
  }), []);
  useEffect(() => { if (clip !== first.current) { first.current = clip; tell(frame.current, "seekTo", clip.start, true); } }, [clip]); // another moment of the same video: it just goes on from there
  const src = useRef(clipUrl(clip)).current;
  return <iframe ref={frame} src={src} title="Vlog clip" tabIndex={-1} allow="autoplay; encrypted-media" />;
}

/** A muted clip of the owner's real vlog (or his photo of that day) in a corner card while a cutscene plays. The card appears with the video already
 *  playing, never as a still. Taps go straight through (to skip). `hidden` (the pause menu) hides it without unmounting, so it doesn't restart on resume. */
export function ClipPip({ clip, hidden = false }: { clip: Clip | null; hidden?: boolean }) {
  const [playing, setPlaying] = useState<string | null>(null), id = clip && "id" in clip ? clip.id : null;
  useEffect(() => { if (!id) setPlaying(null); }, [id]);
  if (!clip) return null;
  if ("photo" in clip) return <div className="clippip photo" aria-hidden="true" style={hidden ? { visibility: "hidden" } : undefined}><span className="clippip-tag"><i />The real photo</span><img src={clip.photo} alt="" /></div>;
  return (
    <div className="clippip" aria-hidden="true" style={{ visibility: hidden || playing !== clip.id ? "hidden" : undefined }}>
      <span className="clippip-tag"><i />The real vlog</span>
      <Video key={clip.id} clip={clip} onPlay={() => setPlaying(clip.id)} />
    </div>
  );
}
