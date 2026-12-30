import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { MOTION } from "../shared/motion";
import { Pic } from "../shared/Pic";
import { clamp } from "../shared/scroll";
import { Chapter } from "./sections";
import { ART, ART_KINDS, type Art as ArtPiece } from "./data";
import { sag, swing, threadPath, type Hung } from "./thread";

const perRow = () => (innerWidth < 700 ? 2 : 4);

/** Art: prints pegged to threads. Scrolling and touching set them swinging (thread.ts); click one for the large viewer. */
export function Art() {
  const [kind, setKind] = useState("All");
  const [per, setPer] = useState(perRow);
  const [open, setOpen] = useState<number | null>(null);
  const galleryRef = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const swipe = useRef(NaN); // where a finger went down on the large picture
  const list = ART.filter((a) => kind === "All" || a.k === kind);
  const rows: ArtPiece[][] = [];
  for (let i = 0; i < list.length; i += per) rows.push(list.slice(i, i + per));

  useEffect(() => {
    const resize = () => setPer(perRow());
    addEventListener("resize", resize);
    return () => removeEventListener("resize", resize);
  }, []);

  // the threads: measured after every change of rows, then moved by scrolling and by touching a card, and only while they still swing
  useLayoutEffect(() => {
    const g = galleryRef.current!;
    type Row = { el: HTMLElement; w: number; cards: HTMLElement[]; at: [number, number][]; hung: Hung[]; lines: SVGPathElement[] };
    let rows: Row[] = [], raf = 0, near = false, last = scrollY, then = 0;
    const draw = (r: Row) => {
      r.cards.forEach((c, i) => { c.style.setProperty("--y", `${(r.at[i][1] + r.hung[i].y - 20).toFixed(2)}px`); c.style.setProperty("--sway", `${r.hung[i].a.toFixed(2)}deg`); });
      const d = threadPath([[-0.03 * r.w, 6], ...r.at.map(([x, y], i): [number, number] => [x, y + r.hung[i].y]), [1.03 * r.w, 6]]);
      r.lines.forEach((l) => l.setAttribute("d", d));
    };
    const measure = () => {
      rows = [...g.querySelectorAll<HTMLElement>(".string")].map((el) => {
        const cards = [...el.querySelectorAll<HTMLElement>(".hang")], w = el.clientWidth;
        const at = cards.map((c): [number, number] => { const x = c.offsetLeft + c.offsetWidth / 2; return [x, 8 + sag((x / w + 0.03) / 1.06, cards.length > 1 ? 30 : 22)]; });
        return { el, w, cards, at, hung: cards.map(() => ({ y: 0, v: 0, a: 0, w: 0 })), lines: [...el.querySelectorAll("path")] };
      });
      rows.forEach(draw);
    };
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - then) / 1000 || 0.016), push = clamp(scrollY - last, -60, 60);
      then = now; last = scrollY;
      let moving = push !== 0;
      for (const r of rows) {
        r.hung.forEach((c, i) => { c.w += push * 0.55 * (0.8 + 0.2 * (i % 3)); c.v -= push * 0.5; });
        moving = swing(r.hung, dt) || moving;
        draw(r);
      }
      raf = moving && near ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => { if (!near) last = scrollY; else if (!raf) { then = 0; raf = requestAnimationFrame(tick); } }; // "last" is where the page was at the last tick, so the first scroll already pushes
    const tug = (e: PointerEvent) => {
      const c = (e.target as Element).closest?.(".hang");
      for (const r of rows) { const i = r.cards.indexOf(c as HTMLElement); if (i >= 0 && !c!.contains(e.relatedTarget as Node)) { r.hung[i].v += 110; r.hung[i].w += (i % 2 ? 1 : -1) * 14; wake(); } }
    };
    measure();
    const size = new ResizeObserver(measure), io = new IntersectionObserver((es) => { near = es.at(-1)!.isIntersecting; }, { rootMargin: "300px 0px" });
    size.observe(g);
    if (MOTION.on) { io.observe(g); addEventListener("scroll", wake, { passive: true }); g.addEventListener("pointerover", tug); }
    return () => { size.disconnect(); io.disconnect(); cancelAnimationFrame(raf); removeEventListener("scroll", wake); g.removeEventListener("pointerover", tug); };
  }, [kind, per]);

  // lightbox keys
  useEffect(() => {
    if (open === null) return;
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "Tab") { // the viewer covers the page, so Tab goes round inside it
        const all = [...document.querySelectorAll<HTMLElement>(".lb a, .lb button")], i = all.indexOf(document.activeElement as HTMLElement);
        e.preventDefault(); all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus();
      } else if (e.key === "ArrowLeft") setOpen((o) => (o === null ? o : (o - 1 + list.length) % list.length));
      else if (e.key === "ArrowRight") setOpen((o) => (o === null ? o : (o + 1) % list.length));
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open === null, list.length]);

  const close = () => { setOpen(null); opener.current?.focus(); };
  const piece = open === null ? null : list[open];

  return (
    <section id="art" data-ch="06" data-name="Art">
      <div className="wrap">
        <Chapter en="Art" dv="कला" ch="CH.06" />
        <p className="lead" style={{ marginBottom: 34 }}>Vector portraits, paintings and hand-painted decor. More on my Instagram, <a href="https://www.instagram.com/shr_vector_arts/" target="_blank" rel="noopener">@shr_vector_arts</a>.</p>
        <div className="gallery" ref={galleryRef}>
          <span className="bigword" aria-hidden="true">SHR_VECTOR_ARTS</span>
          <div className="filters" aria-label="Filter artwork">
            {ART_KINDS.map((k) => <button key={k} type="button" aria-pressed={k === kind} onClick={() => setKind(k)}>{k}</button>)}
          </div>
          {rows.map((row, r) => (
            <div className="string" key={`${kind}-${r}`}>
              <svg aria-hidden="true"><path /><path /><path /></svg>
              {row.map((a, k) => {
                return (
                  <button
                    key={a.f} type="button" className="hang" data-cursor="Open" aria-label={`${a.t}, ${a.k}. Open larger`}
                    style={{ "--rot": `${[-3, 2, -1.5, 3][(k + r) % 4]}deg` } as CSSProperties}
                    onClick={(e) => { opener.current = e.currentTarget; setOpen(list.indexOf(a)); }}
                  >
                    <span className="peg" />
                    <Pic src={`img/${a.f}`} alt={a.a} loading="lazy" />
                    <b>{a.t}</b>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <a className="ig" href="https://www.instagram.com/shr_vector_arts/" target="_blank" rel="noopener">Follow @shr_vector_arts ↗</a>
      </div>

      {piece && (
        <div className="lb" role="dialog" aria-modal="true" aria-label="Artwork viewer" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
          <button type="button" className="pv" aria-label="Previous artwork" onClick={() => setOpen((open! - 1 + list.length) % list.length)}>←</button>
          <figure
            onPointerDown={(e) => { if (e.pointerType === "touch") swipe.current = e.clientX; }}
            onPointerUp={(e) => { const d = e.clientX - swipe.current; swipe.current = NaN; if (Math.abs(d) > 50) setOpen((open! + (d < 0 ? 1 : -1) + list.length) % list.length); }}
          >
            <Pic key={piece.f} src={`img/${piece.f}`} alt={piece.a} />
            <figcaption>
              <span><b>{piece.t}</b> · {piece.k}</span>
              <a href={`https://www.instagram.com/${piece.u}`} target="_blank" rel="noopener">See on Instagram ↗</a>
            </figcaption>
          </figure>
          <button type="button" className="nx" aria-label="Next artwork" onClick={() => setOpen((open! + 1) % list.length)}>→</button>
          <button type="button" className="x" aria-label="Close" ref={closeRef} onClick={close}>✕</button>
        </div>
      )}
    </section>
  );
}
