import { useEffect, useRef } from "react";

/** A thin mountain trail on the right edge: a glowing climber moves up it as you scroll, with the altitude beside it (Everest is 8,849 m). */
export function Climber() {
  const dot = useRef<HTMLDivElement>(null), alt = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0, shown = -1;
    const tick = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      const q = Math.min(1, Math.max(0, scrollY / max));
      if (Math.abs(q - shown) > 0.0005 && dot.current && alt.current) {
        shown = q;
        dot.current.style.bottom = `calc(${q * 100}% - 7px)`;
        alt.current.textContent = `${Math.round(q * 8849).toLocaleString("en-US")} m`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="climber" aria-hidden="true">
      <span className="cl-peak" />
      <i className="cl-line" />
      <div className="cl-dot" ref={dot}><span ref={alt} /></div>
    </div>
  );
}
