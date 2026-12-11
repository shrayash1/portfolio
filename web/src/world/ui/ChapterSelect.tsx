import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { CHAPTERS } from "../story/chapters";
import { memoryCount } from "../story/memories";
import { cardLook, clamp, edgeVelocity, isClick, nearestStop, stepToward, wheelTarget } from "./shelf-scroll";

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

  // shelf: eased wheel / drag / edge-drift scrolling + parallax, all in one rAF loop that only runs while something moves
  useEffect(() => {
    const el = ul.current;
    if (!shelf || !el) return;
    const cards = Array.from(el.children) as HTMLElement[];
    let raf = 0, last = 0, pos = el.scrollLeft, target = pos, mx = 0, mt = 0, edge = 0, settleT = 0;
    let centres: number[] = [], W = 0, max = 0, pitch = 228;
    let down: { x: number; t0: number; moved: boolean; v: number; lx: number; lt: number } | null = null;
    const measure = () => {
      W = el.clientWidth; max = Math.max(0, el.scrollWidth - W);
      centres = cards.map((c) => c.offsetLeft + c.offsetWidth / 2);
      pitch = (cards[0]?.offsetWidth ?? 210) + 18;
    };
    const paint = () => {
      for (let i = 0; i < cards.length; i++) {
        const L = cardLook((centres[i] - pos - W / 2) / pitch, mx), st = cards[i].style;
        st.setProperty("--x", L.x.toFixed(1) + "px"); st.setProperty("--s", L.s.toFixed(3));
        st.setProperty("--o", L.o.toFixed(2)); st.setProperty("--ry", L.ry.toFixed(1) + "deg"); st.setProperty("--b", L.b + "px");
      }
    };
    const tick = (now: number) => {
      raf = 0;
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60; last = now;
      if (edge) target = clamp(target + edge * dt, 0, max);
      pos = stepToward(pos, target, dt);
      mx = Math.abs(mt - mx) < 0.002 ? mt : stepToward(mx, mt, dt, 6);
      el.scrollLeft = pos;
      paint();
      if (pos !== target || mx !== mt || edge || down?.moved) raf = requestAnimationFrame(tick);
      else { last = 0; settle(); }
    };
    const kick = () => { if (!raf) { last = 0; raf = requestAnimationFrame(tick); } };
    // ease to the nearest card once input has stopped
    function settle() {
      if (edge || down) return;
      const t = nearestStop(target, centres.map((c) => clamp(c - W / 2, 0, max)));
      if (Math.abs(t - target) > 0.5) { target = t; kick(); }
    }
    const later = () => { clearTimeout(settleT); settleT = window.setTimeout(settle, 140); };
    const begin = () => { if (!raf) pos = target = el.scrollLeft; };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;
      e.preventDefault();
      measure(); begin();
      target = wheelTarget(target, e.deltaX, e.deltaY, e.deltaMode, max);
      if (calm) { el.scrollLeft = pos = target; return; }
      kick(); later();
    };
    const onScroll = () => { if (!raf) { pos = target = el.scrollLeft; if (!calm) kick(); } };
    const onResize = () => { measure(); target = clamp(target, 0, max); kick(); };
    const onMove = (e: PointerEvent) => {
      if (calm || e.pointerType === "touch") return;
      const r = el.getBoundingClientRect();
      mt = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
      if (!down) { edge = edgeVelocity(e.clientX - r.left, r.width); if (edge) measure(); }
      kick();
    };
    const onLeave = () => { if (calm) return; mt = 0; edge = 0; if (!down) later(); kick(); };
    const onDown = (e: PointerEvent) => {
      if (calm || e.button !== 0 || e.pointerType !== "mouse") return;
      measure(); begin(); edge = 0;
      down = { x: e.clientX, t0: target, moved: false, v: 0, lx: e.clientX, lt: performance.now() };
      addEventListener("pointermove", onDrag); addEventListener("pointerup", onUp); addEventListener("pointercancel", onUp);
    };
    const onDrag = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - down.x;
      if (!down.moved && isClick(Math.abs(dx))) return;
      down.moved = true;
      const t = performance.now(), dtm = Math.max(t - down.lt, 1);
      down.v = down.v * 0.6 + ((down.lx - e.clientX) / dtm) * 0.4; down.lx = e.clientX; down.lt = t; // px/ms, scroll direction
      target = clamp(down.t0 - dx, 0, max);
      kick();
    };
    const onUp = () => {
      removeEventListener("pointermove", onDrag); removeEventListener("pointerup", onUp); removeEventListener("pointercancel", onUp);
      const d = down; down = null;
      if (d?.moved) { dragged = true; setTimeout(() => { dragged = false; }); target = clamp(target + d.v * 260, 0, max); kick(); later(); }
    };
    // a drag must not also select the card under the pointer
    let dragged = false;
    const onClick = (e: MouseEvent) => { if (dragged) { e.preventDefault(); e.stopPropagation(); } };
    el.addEventListener("click", onClick, true);
    const onFocus = (e: FocusEvent) => { // keyboard focus: ease the focused card to centre
      const i = cards.indexOf((e.target as HTMLElement).closest("li") as HTMLElement);
      if (i < 0 || calm) return;
      measure(); begin(); target = clamp(centres[i] - W / 2, 0, max); kick();
    };
    el.addEventListener("focusin", onFocus);
    measure(); if (!calm) paint();
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("pointermove", onMove); el.addEventListener("pointerleave", onLeave); el.addEventListener("pointerdown", onDown);
    addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf); clearTimeout(settleT); el.removeEventListener("focusin", onFocus);
      el.removeEventListener("wheel", onWheel); el.removeEventListener("scroll", onScroll);
      el.removeEventListener("pointermove", onMove); el.removeEventListener("pointerleave", onLeave); el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("click", onClick, true);
      removeEventListener("resize", onResize); removeEventListener("pointermove", onDrag); removeEventListener("pointerup", onUp);
    };
  }, [shelf, calm]);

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
                onFocus={(e) => shelf && calm && e.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "auto" })}>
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
