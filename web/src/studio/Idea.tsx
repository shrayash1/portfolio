import { useEffect, useRef, useState } from "react";
import { NepalScene } from "../shared/NepalScene";
import { STILL } from "./motion";
import type { Pagoda } from "./pagoda";
import { Button } from "./ui";

/** One screen between About and Work: a pagoda that arrives in pieces and is put together by scrolling. A still picture stands in
 *  until the 3D is ready, and stays for reduced motion, data saving, or a device without a usable GPU. */
export function Idea() {
  const box = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), scene = useRef<Pagoda | null>(null);
  const [live, setLive] = useState(false), [open, setOpen] = useState(false);

  useEffect(() => {
    if (STILL || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    let gone = false, rest = 0, quit = () => {};
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      import("./pagoda").then(({ pagoda }) => {
        if (gone) return;
        // starting it takes about an eighth of a second, so not in the middle of the climb: at his next pause, or at the last stop
        const start = () => {
          removeEventListener("scroll", wait);
          try { scene.current = pagoda(canvas.current!, box.current!, () => { scene.current = null; setLive(false); }); setLive(true); } catch { /* no GPU: the still picture stays */ }
        };
        const wait = () => { clearTimeout(rest); if (gone) return; if (box.current!.getBoundingClientRect().top < innerHeight * 1.1) start(); else rest = window.setTimeout(start, 250); };
        addEventListener("scroll", wait, { passive: true }); wait(); quit = () => { clearTimeout(rest); removeEventListener("scroll", wait); };
      }).catch(() => { /* no GPU or no network: the still picture is already there */ });
    }, { rootMargin: "1200px 0px" });
    near.observe(box.current!);
    return () => { gone = true; quit(); near.disconnect(); scene.current?.stop(); scene.current = null; };
  }, []);

  return (
    <section id="idea" className={live ? "idea live" : "idea"} ref={box} aria-labelledby="idea-title">
      <div className="idea-sky" aria-hidden="true"><NepalScene art="snow" /></div>
      <img className="idea-still" src="img/idea-pagoda.webp" width="1200" height="1200" alt="" loading="lazy" decoding="async" />
      <canvas ref={canvas} data-cursor="Drag" aria-hidden="true" />
      <div className="wrap">
        <h2 className="t-title" id="idea-title">Good ideas arrive in pieces.</h2>
        <p className="t-lead">My work is putting them together: code, design, planning and people, until the whole thing stands.</p>
        <div className="idea-act"><Button quiet onClick={() => { scene.current?.set(!open); setOpen(!open); }}>{open ? "Put it together" : "Take it apart"}</Button><span className="t-small">or drag to turn it</span></div>
      </div>
    </section>
  );
}
