import { useEffect, useRef, useState } from "react";
import { clipUrl, localThumb, type Clip } from "../story/vlogs";

const YT = "https://www.youtube-nocookie.com";
const command = (func: string, ...args: unknown[]) => ({ event: "command", func, args });
const NO_CAPTIONS = command("unloadModule", "captions"); // (YouTube turns its automatic captions on for a muted video)

/** The video itself, unseen until YouTube's own title bar has gone (about 3 s after it really starts playing): the card shows the video's still till then. */
function Video({ clip }: { clip: { id: string; start: number } }) {
  const frame = useRef<HTMLIFrameElement>(null), first = useRef(clip), [on, setOn] = useState(false);
  const send = (m: object) => frame.current?.contentWindow?.postMessage(JSON.stringify(m), YT);
  useEffect(() => {
    let reveal = 0;
    const ask = window.setInterval(() => send({ event: "listening", id: 1, channel: "widget" }), 250); // (it reports its state once asked)
    const hear = (e: MessageEvent) => {
      if (reveal || e.source !== frame.current?.contentWindow) return;
      try { if (JSON.parse(e.data).info?.playerState !== 1) return; } catch { return; }
      clearInterval(ask); send(NO_CAPTIONS); reveal = window.setTimeout(() => { send(NO_CAPTIONS); setOn(true); }, 3300);
    };
    addEventListener("message", hear);
    return () => { clearInterval(ask); clearTimeout(reveal); removeEventListener("message", hear); };
  }, []);
  useEffect(() => { // another moment of the same video: no reload, but YouTube shows its title bar again
    if (clip === first.current) return; send(command("seekTo", clip.start - 3, true)); setOn(false);
    const t = window.setTimeout(() => setOn(true), 3600); return () => clearTimeout(t);
  }, [clip]);
  return <iframe ref={frame} className={on ? "on" : undefined} src={clipUrl(first.current)} title="Vlog clip" tabIndex={-1} allow="autoplay; encrypted-media" />;
}

/** A muted clip of the owner's real vlog (or his photo of that day) in a corner card while a cutscene plays. Taps go straight through (to skip).
 *  `hidden` (the pause menu) hides it without unmounting, so it doesn't restart from its start on resume. */
export function ClipPip({ clip, hidden = false }: { clip: Clip | null; hidden?: boolean }) {
  if (!clip) return null;
  if ("photo" in clip) return <div className="clippip photo" aria-hidden="true" style={hidden ? { visibility: "hidden" } : undefined}><span className="clippip-tag"><i />The real photo</span><img src={clip.photo} alt="" /></div>;
  return (
    <div className="clippip" aria-hidden="true" style={{ backgroundImage: `url(${localThumb(clip.id)})`, visibility: hidden ? "hidden" : undefined }}>
      <span className="clippip-tag"><i />The real vlog</span>
      <Video key={clip.id} clip={clip} />
    </div>
  );
}
