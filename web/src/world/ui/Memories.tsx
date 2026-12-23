import { useEffect } from "react";
import { CHAPTERS } from "../story/chapters";
import { loadFinds } from "../story/finds";
import { allMemories, memoryCount, MEMORY_LISTS } from "../story/memories";
import { PIC } from "./Backdrop";

/** The memories archive: every hidden polaroid in the game, chapter by chapter; the ones not found yet lie face down. */
export function Memories({ onBack, onPick }: { onBack: () => void; onPick: (chapter: number) => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onBack(); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onBack]);
  const all = allMemories();
  return (
    <main className="screen select archive">
      <header className="masthead">
        <p className="tag">The Journey</p>
        <h1 className="big small">Memories archive</h1>
        <p className="sub">{all.found} of {all.total} found · they lie just off the path, with a small glint over them</p>
      </header>
      <div className="album">
        {CHAPTERS.map((c) => {
          const found = new Set(loadFinds(c.id)), n = memoryCount(c.id);
          return (
            <section key={c.id} aria-label={c.en}>
              <h2><span className="label">Chapter {c.id}</span>{c.en}<small>{n.found}/{n.total}</small><button type="button" className="btn" onClick={() => onPick(c.id)}>{n.found < n.total ? "Go and look" : "Play again"}</button></h2>
              <ul>
                {(MEMORY_LISTS[c.id] ?? []).map((m, i) => found.has(m.id)
                  ? <li key={m.id} className="polaroid"><img src={PIC("c" + c.id)} alt="" style={{ objectPosition: `${(i * 37) % 100}% 60%` }} /><b>{m.name}</b><p>{m.thought}</p></li>
                  : <li key={m.id} className="polaroid lost"><i aria-hidden="true">?</i><b>Not found yet</b></li>)}
              </ul>
            </section>
          );
        })}
      </div>
      <button type="button" className="btn" onClick={onBack}>◂ Back to main menu</button>
    </main>
  );
}
