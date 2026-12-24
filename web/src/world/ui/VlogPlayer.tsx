import { useEffect, useRef, useState } from "react";
import { embedUrl, watchUrl, type Vlog } from "../story/vlogs";
import { hearPlayer, tell } from "./youtube";

export type VlogHooks = { pause(): void; resume(): void; duck(on: boolean): void };

/** The player's hooks for a game: pause it (and remember which game), resume only that same game, and only if the pause
 *  menu isn't open; duck the audio. A chapter switch or a not-yet-started game while it was open is left alone. */
export function vlogHooksFor(current: () => { pause(): void; resume(): void } | null, menuOpen: () => boolean, duck: (on: boolean) => void): VlogHooks {
  let paused: { pause(): void; resume(): void } | null = null;
  return {
    pause() { paused = current(); paused?.pause(); },
    resume() { const g = paused; paused = null; if (g && g === current() && !menuOpen()) g.resume(); },
    duck,
  };
}

/** The owner's real vlog in an overlay: the game holds still and its sound goes quiet while it is open. It starts by
 *  itself, from its moment: muted (phones refuse to start a video with sound), then with sound where the browser lets it.
 *  If it never plays, a link opens it on YouTube. Focus stays inside; Esc or Close ends it. */
export function VlogPlayer({ vlog, hooks, onClose }: { vlog: Vlog; hooks: VlogHooks; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), closeBtn = useRef<HTMLButtonElement>(null), frame = useRef<HTMLIFrameElement>(null);
  const [plays, setPlays] = useState(false), [failed, setFailed] = useState(false);
  const h = useRef(hooks); h.current = hooks;
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    h.current.pause(); h.current.duck(true);
    closeBtn.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close.current(); return; }
      if (e.key !== "Tab" || !box.current) return; // keep the focus inside
      const f = [...box.current.querySelectorAll<HTMLElement>("button, a, iframe")];
      const i = f.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    };
    addEventListener("keydown", key, true);
    return () => { removeEventListener("keydown", key, true); h.current.duck(false); h.current.resume(); };
  }, []);
  useEffect(() => {
    let sound = 0; // when the sound was asked for
    return hearPlayer(() => frame.current, (s) => {
      if (s === 1 && !sound) { sound = performance.now(); setPlays(true); setFailed(false); tell(frame.current, "unloadModule", "captions"); tell(frame.current, "unMute"); }
      else if (s === 2 && performance.now() - sound < 1500) { tell(frame.current, "mute"); tell(frame.current, "playVideo"); } // no sound without a tap here: it pauses. Then on without; YouTube's own button turns it on
    });
  }, []);
  useEffect(() => { if (plays) return; const t = setTimeout(() => setFailed(true), 8000); return () => clearTimeout(t); }, [plays]);
  return (
    <div className="vlog" role="dialog" aria-modal="true" aria-label={vlog.title} ref={box}>
      <div className="vlog-card">
        <div className="vlog-bar">
          <span className="vlog-title"><i />{vlog.title}</span>
          <button type="button" className="btn" ref={closeBtn} onClick={() => close.current()}>Close</button>
        </div>
        <div className="vlog-screen">
          <iframe ref={frame} src={embedUrl(vlog)} title={vlog.title} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
        </div>
        {failed && <a className="link" href={watchUrl(vlog.id)} target="_blank" rel="noopener noreferrer">Open on YouTube</a>}
      </div>
    </div>
  );
}
