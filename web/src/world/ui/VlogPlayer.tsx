import { useEffect, useRef, useState } from "react";
import { embedUrl, thumbUrl, watchUrl, type Vlog } from "../story/vlogs";

export type VlogHooks = { pause(): void; resume(): void; duck(on: boolean): void };

/** The owner's real vlog in an overlay: the game holds still and its sound goes quiet while it is open. The thumbnail
 *  shows until the video loads; if it never does, a link opens it on YouTube. Focus stays inside; Esc or Close ends it. */
export function VlogPlayer({ vlog, hooks, onClose }: { vlog: Vlog; hooks: VlogHooks; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), closeBtn = useRef<HTMLButtonElement>(null);
  const [loaded, setLoaded] = useState(false), [failed, setFailed] = useState(false);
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
  useEffect(() => { if (loaded) return; const t = setTimeout(() => setFailed(true), 8000); return () => clearTimeout(t); }, [loaded]);
  return (
    <div className="vlog" role="dialog" aria-modal="true" aria-label={vlog.title} ref={box}>
      <div className="vlog-card">
        <div className="vlog-bar">
          <span className="vlog-title"><i />{vlog.title}</span>
          <button type="button" className="btn" ref={closeBtn} onClick={() => close.current()}>Close</button>
        </div>
        <div className="vlog-screen">
          {!loaded && <img src={thumbUrl(vlog.id)} alt="" />}
          <iframe src={embedUrl(vlog.id)} title={vlog.title} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen
            onLoad={() => { setLoaded(true); setFailed(false); }} onError={() => setFailed(true)} />
        </div>
        {failed && <a className="link" href={watchUrl(vlog.id)} target="_blank" rel="noopener noreferrer">Open on YouTube</a>}
      </div>
    </div>
  );
}
