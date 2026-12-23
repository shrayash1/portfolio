import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { CHAPTERS } from "../story/chapters";
import { allMemories, memoryCount } from "../story/memories";
import { PIC } from "./Backdrop";
import { motionOff } from "../../shared/still";

const mq = (q: string) => typeof matchMedia === "function" && matchMedia(q).matches;

/** Grid steps between two cards (diagonal counts as 1). */
export const gridDistance = (i: number, j: number, cols: number) => Math.max(Math.abs(Math.floor(i / cols) - Math.floor(j / cols)), Math.abs((i % cols) - (j % cols)));
/** How far a card rises for a hover this many steps away: itself, nearest neighbours, next ring. */
export const raiseFor = (d: number) => (d === 0 ? 1 : d === 1 ? 0.4 : d === 2 ? 0.15 : 0);

/** Index of the enabled button to move to for an arrow key (clamped, no wrap), or -1 for other keys. */
export function arrowTarget(key: string, from: number, enabled: boolean[]): number {
  const step = key === "ArrowRight" || key === "ArrowDown" ? 1 : key === "ArrowLeft" || key === "ArrowUp" ? -1 : 0;
  if (!step) return -1;
  for (let i = from + step; i >= 0 && i < enabled.length; i += step) if (enabled[i]) return i;
  return -1;
}

// `ready`: the chapters that have a scene built; an available chapter without one still shows "Coming soon"
export function ChapterSelect({ done, ready, now, onPick, onBack }: { done: number[]; ready?: number[]; now?: number; /* where Continue would start: lit until another card is */ onPick: (id: number) => void; onBack: () => void }) {
  const [calm] = useState(motionOff);
  const ul = useRef<HTMLUListElement>(null);

  // PC hover: one pointermove handler on the list sets CSS vars only (no React state), rAF-throttled
  useEffect(() => {
    const el = ul.current;
    if (!el || calm) return;
    const lis = Array.from(el.children) as HTMLElement[];
    let cur = -1, raf = 0, ev: PointerEvent | null = null;
    const cols = () => Math.max(1, getComputedStyle(el).gridTemplateColumns.split(" ").length);
    const clear = () => { cur = -1; for (const li of lis) for (const v of ["--k", "--dl", "--px", "--py"]) li.style.removeProperty(v); };
    const frame = () => {
      raf = 0;
      if (!ev) return;
      const li = (ev.target as HTMLElement).closest("li"), i = li ? lis.indexOf(li) : -1;
      if (!li || i < 0 || (li.firstElementChild as HTMLButtonElement).disabled) { if (cur >= 0) clear(); return; }
      if (i !== cur) {
        cur = i; const c = cols();
        lis.forEach((o, j) => {
          const d = gridDistance(i, j, c);
          o.style.setProperty("--k", String(raiseFor(d))); o.style.setProperty("--dl", d * 40 + "ms");
          if (j !== i) { o.style.removeProperty("--px"); o.style.removeProperty("--py"); }
        });
      }
      const r = li.getBoundingClientRect();
      li.style.setProperty("--px", (((ev.clientX - r.left) / r.width) * 2 - 1).toFixed(2));
      li.style.setProperty("--py", (((ev.clientY - r.top) / r.height) * 2 - 1).toFixed(2));
    };
    const onMove = (e: PointerEvent) => { if (e.pointerType === "touch") return; ev = e; if (!raf) raf = requestAnimationFrame(frame); };
    const onLeave = () => { ev = null; cancelAnimationFrame(raf); raf = 0; clear(); };
    el.addEventListener("pointermove", onMove); el.addEventListener("pointerleave", onLeave);
    return () => { cancelAnimationFrame(raf); el.removeEventListener("pointermove", onMove); el.removeEventListener("pointerleave", onLeave); };
  }, [calm]);

  const onKey = (e: KeyboardEvent<HTMLUListElement>) => {
    const btns = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("button.tile"));
    const from = btns.indexOf(document.activeElement as HTMLButtonElement);
    const to = arrowTarget(e.key, from < 0 ? 0 : from, btns.map((b) => !b.disabled));
    if (to < 0) return;
    e.preventDefault();
    btns[to].focus();
  };

  useEffect(() => { const k = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") onBack(); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onBack]);
  const mem = allMemories();
  return (
    <main className="screen select">
      <header className="masthead">
        <p className="tag">The Journey · Memory archive</p>
        <h1 className="big small">Chapter select</h1>
        <p className="sub">Select a chapter to replay or explore memories · {done.length}/{CHAPTERS.length} completed · {mem.found}/{mem.total} memories found</p>
      </header>
      <ul ref={ul} className={"tiles flip" + (calm ? " calm" : "")} onKeyDown={onKey}>
        {CHAPTERS.map((c, i) => {
          const playable = c.available && (!ready || ready.includes(c.id)), m = memoryCount(c.id);
          return (
            <li key={c.id} className={`ch${c.id}${c.id === now ? " now" : ""}`} style={{ "--i": i } as React.CSSProperties}>
              <button type="button" className="tile" disabled={!playable} onClick={() => onPick(c.id)}>
                <span className="label">Chapter {c.id}</span>
                <b>{c.en}</b>
                <span className="dv" lang="ne">{c.dv} · {c.place}</span>
                <span className="pic"><img src={PIC("c" + c.id)} alt="" width="640" height="360" /></span>
                <span className="yrs"><em>{!playable ? "Coming soon" : done.includes(c.id) ? "★ Completed" : c.years}</em>{playable && m.total > 0 && <><i className="sep"> · </i><span className="mem">Memories {m.found}/{m.total}</span></>}</span>
                {playable && <span className="go"><i>▶ Play chapter</i></span>}
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" className="btn" onClick={onBack}>◂ Back to main menu</button>
      <p className="keys"><kbd>←↑↓→</kbd>Navigate<kbd>↵</kbd>Play<kbd>Esc</kbd>Back</p>
    </main>
  );
}
