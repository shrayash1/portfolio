import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { store } from "../store";
import type { Vlog } from "../story/vlogs";
import { VlogPlayer, type VlogHooks } from "./VlogPlayer";

/** Full-screen cinematic card; resolves on Continue (button or Enter). Accent per kind is CSS only. With `vlog`, it offers
 *  "▶ Watch the real vlog": the player (and anything from YouTube) only appears once one is clicked. */
export function Moment({ onContinue, vlogHooks }: { onContinue: () => void; vlogHooks?: VlogHooks }) {
  const m = useSyncExternalStore(store.subscribe, store.get).moment;
  const [open, setOpen] = useState<Vlog | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null); // focus goes back here when the player closes
  useEffect(() => { setOpen(null); }, [m]);
  useEffect(() => {
    if (!m || open) return; // under the player, Enter is the player's
    const key = (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); onContinue(); } };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [m, onContinue, open]);
  if (!m) return null;
  const vlogs = vlogHooks ? ([] as Vlog[]).concat(m.vlog ?? []) : []; // no player, no buttons
  const photos = (m.photos ?? []).slice(0, 3);
  const text = (
    <>
      {m.image && <img className="momentimg" src={m.image} alt="" />}
      {m.tag && <p className="label momenttag">{m.tag}</p>}
      <h2 className="big small">{m.title}</h2>
      {m.sub && <p className="sub">{m.sub}</p>}
      <button type="button" className="btn primary" autoFocus={!open} onClick={onContinue}>Continue</button>
      {m.links && m.links.length > 0 && (
        <nav className="vlogs" aria-label="Links">
          {m.links.map((l) => <a key={l.label} className="btn vlogbtn" href={l.href} {...(l.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{l.label}</a>)}
        </nav>
      )}
      {vlogs.length > 0 && (
        <nav className="vlogs" aria-label="The real vlogs">
          {vlogs.map((v) => <button key={v.id} type="button" className="btn vlogbtn" onClick={(e) => { opener.current = e.currentTarget; setOpen(v); }}>▶ Watch the real vlog{vlogs.length > 1 ? ` · ${v.label}` : ""}</button>)}
        </nav>
      )}
    </>
  );
  return (
    <main className={"screen moment" + (m.kind ? " " + m.kind : "")} role="dialog" aria-label={m.title}>
      {m.kind === "graduation" && <div className="caps" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ left: `${4 + i * 8}%`, animationDelay: `${(i % 5) * 0.7}s`, animationDuration: `${4 + (i % 4)}s` }} />)}</div>}
      {photos.length > 0 ? (
        <div className="moment-body has-photos">
          <div className={"polaroids" + (photos.length === 3 ? " three" : "")}>
            {photos.map((p) => (
              <figure key={p.src} className="polaroid">
                <img src={p.src} alt={p.caption} loading="lazy" decoding="async"
                  onLoad={(e) => { const i = e.currentTarget; i.parentElement?.classList.toggle("wide", i.naturalWidth > i.naturalHeight); }} />{/* a landscape photo gets a 4:3 frame */}
                <figcaption>{p.caption}</figcaption>
              </figure>
            ))}
          </div>
          <div className="moment-text">{text}</div>
        </div>
      ) : text}
      {open && vlogHooks && <VlogPlayer vlog={open} hooks={vlogHooks} onClose={() => { setOpen(null); requestAnimationFrame(() => opener.current?.focus()); opener.current?.focus(); }} />}
    </main>
  );
}
