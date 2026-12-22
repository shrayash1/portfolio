import { useEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { STILL } from "./motion";

/** Leans its button up to 8px toward a mouse. The wrapper stays put, so the click target never runs away. */
export function Magnetic({ children }: { children: ReactNode }) {
  const inner = useRef<HTMLSpanElement>(null);
  const move = (e: PointerEvent<HTMLSpanElement>) => {
    if (STILL || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    inner.current!.style.translate = `${((e.clientX - r.left) / r.width - 0.5) * 16}px ${((e.clientY - r.top) / r.height - 0.5) * 10}px`;
  };
  return <span className="magnetic" onPointerMove={move} onPointerLeave={() => (inner.current!.style.translate = "")}><span ref={inner}>{children}</span></span>;
}

/** A ring that trails the mouse and opens over links and buttons. The normal cursor stays, so nothing depends on it.
 *  Over something marked data-cursor it says what can be done there. A popover, so it can follow into the menu and the project view. */
export function CursorRing() {
  const ring = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (STILL || !matchMedia("(hover: hover) and (pointer: fine)").matches || !HTMLElement.prototype.showPopover) return;
    const el = ring.current!, stop = new AbortController();
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0, over: Element | null | undefined;
    const tick = () => {
      x += (tx - x) * 0.2; y += (ty - y) * 0.2;
      el.style.translate = `${x}px ${y}px`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.2 ? requestAnimationFrame(tick) : 0;
    };
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      tx = e.clientX; ty = e.clientY;
      if (!el.classList.contains("on")) { x = tx; y = ty; el.classList.add("on"); }
      const on = document.querySelector("dialog[open]"), at = e.target as Element;
      if (on !== over) { over = on; if (el.matches(":popover-open")) el.hidePopover(); el.showPopover(); } // the last one shown is on top
      const say = at.closest?.<HTMLElement>("[data-cursor]")?.dataset.cursor;
      if (say) el.dataset.say = say; else delete el.dataset.say;
      el.classList.toggle("open", !!at.closest?.("a, button"));
      raf ||= requestAnimationFrame(tick);
    }, { passive: true, signal: stop.signal });
    document.documentElement.addEventListener("pointerleave", () => el.classList.remove("on"), { signal: stop.signal });
    addEventListener("scroll", () => { delete el.dataset.say; el.classList.remove("open"); }, { passive: true, signal: stop.signal }); // the page moved out from under it
    return () => { stop.abort(); cancelAnimationFrame(raf); };
  }, []);
  return <div className="ring" popover="manual" ref={ring} aria-hidden="true" />;
}

/** Tips its card a few degrees after a mouse. What the card shows at a depth is up to its own CSS (--rx, --ry). */
export function Tilt({ children }: { children: ReactNode }) {
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (STILL || e.pointerType !== "mouse") return;
    const el = e.currentTarget, r = el.getBoundingClientRect();
    el.style.setProperty("--ry", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    el.style.setProperty("--rx", (0.5 - (e.clientY - r.top) / r.height).toFixed(3));
  };
  return <div className="tilt" onPointerMove={move} onPointerLeave={(e) => { e.currentTarget.style.removeProperty("--rx"); e.currentTarget.style.removeProperty("--ry"); }}>{children}</div>;
}
