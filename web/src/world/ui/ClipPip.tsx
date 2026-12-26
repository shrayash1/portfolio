import { useEffect, useRef, useState } from "react";
import { clipUrl, type Clip } from "../story/vlogs";
import { hearPlayer, tell } from "./youtube";

/** The video itself. `onPlay`: it has really started. `onStuck`: the phone won't start it by itself (an iPhone in Low Power Mode). */
function Video({ clip, onPlay, onStuck }: { clip: { id: string; start: number }; onPlay: () => void; onStuck: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null), first = useRef(clip), play = useRef(onPlay), stuck = useRef(onStuck), wait = useRef(0); play.current = onPlay; stuck.current = onStuck;
  useEffect(() => () => clearTimeout(wait.current), []);
  useEffect(() => hearPlayer(() => frame.current, (s) => {
    clearTimeout(wait.current); if (s === -1 || s === 2 || s === 5) wait.current = window.setTimeout(() => stuck.current(), 5000); // (loading, 3, isn't refusing; YouTube may take 3-4 s to start)
    if (s === 1) { tell(frame.current, "unloadModule", "captions"); play.current(); } // (YouTube turns its automatic captions on for a muted video)
    else if (s === -1 || s === 2 || s === 5) tell(frame.current, "playVideo");
  }), []);
  useEffect(() => { if (clip !== first.current) { first.current = clip; tell(frame.current, "seekTo", clip.start, true); } }, [clip]); // another moment of the same video: it just goes on from there
  const src = useRef(clipUrl(clip)).current;
  return <iframe ref={frame} src={src} title="Vlog clip" tabIndex={-1} allow="autoplay; encrypted-media" />;
}

/** A muted clip of the owner's real vlog (or his photo of that day) in a corner card while a cutscene plays. The card appears with the video already
 *  playing, never as a still: until then it is see-through, not `visibility: hidden`, because an iPhone only starts a video that is visible.
 *  Taps go straight through (to skip), except when the phone refuses to start it: then the card shows and a tap on it plays it. `hidden` (the pause menu) hides it without unmounting, so it doesn't restart on resume. */
export function ClipPip({ clip, hidden = false }: { clip: Clip | null; hidden?: boolean }) {
  const [playing, setPlaying] = useState<string | null>(null), [stuck, setStuck] = useState<string | null>(null), id = clip && "id" in clip ? clip.id : null;
  useEffect(() => { setStuck(null); if (!id) setPlaying(null); }, [id]);
  if (!clip) return null;
  const tap = !hidden && stuck === id && playing !== id;
  if ("photo" in clip) return <div className="clippip photo" aria-hidden="true" style={hidden ? { visibility: "hidden" } : undefined}><span className="clippip-tag"><i />The real photo</span><img src={clip.photo} alt="" /></div>;
  return (
    <div className={tap ? "clippip tap" : "clippip"} aria-hidden="true" style={{ opacity: hidden || (playing !== clip.id && !tap) ? 0.01 : undefined }}>
      <span className="clippip-tag"><i />The real vlog</span>
      <Video key={clip.id} clip={clip} onPlay={() => setPlaying(clip.id)} onStuck={() => setStuck(clip.id)} />
    </div>
  );
}
