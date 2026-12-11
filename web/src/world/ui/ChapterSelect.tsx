import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { CHAPTERS } from "../story/chapters";
import { memoryCount } from "../story/memories";

const mq = (q: string) => typeof matchMedia === "function" && matchMedia(q).matches;
/** PC (mouse/trackpad) gets the parallax shelf; touch gets the page flip. */
export const wantsShelf = () => mq("(hover: hover) and (pointer: fine)");
export const wantsCalm = () => mq("(prefers-reduced-motion: reduce)");

/** Index of the enabled button to move to for an arrow key (clamped, no wrap), or -1 for other keys. */
export function arrowTarget(key: string, from: number, enabled: boolean[]): number {
  const step = key === "ArrowRight" || key === "ArrowDown" ? 1 : key === "ArrowLeft" || key === "ArrowUp" ? -1 : 0;
  if (!step) return -1;
  for (let i = from + step; i >= 0 && i < enabled.length; i += step) if (enabled[i]) return i;
  return -1;
}

// `ready`: the chapters that have a scene built; an available chapter without one still shows "Coming soon"
export function ChapterSelect({ done, ready, onPick, onBack }: { done: number[]; ready?: number[]; onPick: (id: number) => void; onBack: () => void }) {
  const [shelf] = useState(wantsShelf);
  const [calm] = useState(wantsCalm);
  const ul = useRef<HTMLUListElement>(null);

  // shelf parallax: write --x/--s/--b/--o per card on scroll (rAF-throttled); CSS only transforms/fades them
  useEffect(() => {
    const el = ul.current;
    if (!shelf || !el) return;
    let raf = 0;
    const run = () => {
      raf = 0;
      const r = el.getBoundingClientRect(), mid = r.left + r.width / 2;
      for (const li of Array.from(el.children) as HTMLElement[]) {
        const b = li.getBoundingClientRect(), d = (b.left + b.width / 2 - mid) / (b.width + 18), a = Math.min(Math.abs(d), 2);
        li.style.setProperty("--x", (-d * 10).toFixed(1) + "px");
        li.style.setProperty("--s", (1.12 - a * 0.14).toFixed(3));
        li.style.setProperty("--o", (1 - a * 0.18).toFixed(2));
        li.style.setProperty("--b", (a >= 0.5 && a <= 1.6 ? 1 : 0) + "px"); // blur only the <=2 near neighbours
      }
    };
    const sched = () => { if (!raf) raf = requestAnimationFrame(run); };
    el.addEventListener("scroll", sched, { passive: true });
    addEventListener("resize", sched);
    sched();
    return () => { el.removeEventListener("scroll", sched); removeEventListener("resize", sched); cancelAnimationFrame(raf); };
  }, [shelf]);

  const onKey = (e: KeyboardEvent<HTMLUListElement>) => {
    if (!shelf) return;
    const btns = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("button.tile"));
    const from = btns.indexOf(document.activeElement as HTMLButtonElement);
    const to = arrowTarget(e.key, from < 0 ? 0 : from, btns.map((b) => !b.disabled));
    if (to < 0) return;
    e.preventDefault();
    btns[to].focus();
  };

  return (
    <main className="screen select">
      <h1 className="big small">Chapter select</h1>
      <ul ref={ul} className={"tiles " + (shelf ? "shelf" : "flip") + (calm ? " calm" : "")} onKeyDown={onKey}>
        {CHAPTERS.map((c, i) => {
          const playable = c.available && (!ready || ready.includes(c.id));
          return (
            <li key={c.id} className={"ch" + c.id} style={{ "--i": i, "--r": `${(i % 2 ? 1 : -1) * (0.6 + (i % 3) * 0.5)}deg` } as React.CSSProperties}>
              <button type="button" className="tile" disabled={!playable} onClick={() => onPick(c.id)}
                onFocus={(e) => shelf && e.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: calm ? "auto" : "smooth" })}>
                <span className="label">Chapter {c.id}</span>
                <b>{c.en}</b>
                <span className="dv" lang="ne">{c.dv} · {c.place}</span>
                <span className="yrs">{!playable ? "Coming soon" : done.includes(c.id) ? "Completed" : c.years}</span>
                {playable && memoryCount(c.id).total > 0 && <span className="mem">Memories {memoryCount(c.id).found}/{memoryCount(c.id).total}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" className="btn" onClick={onBack}>← Back</button>
    </main>
  );
}
