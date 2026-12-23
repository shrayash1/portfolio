import { useEffect, useRef } from "react";
import { motionOff } from "../../shared/still";

export const PIC = (name: string) => `journey/menu/${name}.webp`;
/** For a CSS variable: the full address, because a stylesheet reads a short one from its own folder (static/ in the built site). */
export const PIC_URL = (name: string) => `url("${new URL(PIC(name), document.baseURI)}")`;
/** The picture behind the menus (the owner's own art): his rooftop terrace, then him on it; opening the chapters moves in on the
 *  mountain and dissolves to the wide view, and Back returns the same way. */
export function Backdrop({ at }: { at: "start" | "select" }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => { // the near and far plates slide a little against each other as the pointer moves
    if (motionOff()) return;
    const move = (e: PointerEvent) => { if (e.pointerType === "touch") return; el.current?.style.setProperty("--mx", (e.clientX / innerWidth - 0.5).toFixed(3)); el.current?.style.setProperty("--my", (e.clientY / innerHeight - 0.5).toFixed(3)); };
    addEventListener("pointermove", move, { passive: true }); return () => removeEventListener("pointermove", move);
  }, []);
  return (
    <div ref={el} className={`backdrop at-${at}`} aria-hidden="true">
      <div className="plate far"><img src={PIC("select")} alt="" /></div>
      <div className="plate near"><img src={PIC("terrace")} alt="" /><img className="him" src={PIC("you")} alt="" /><i className="lamp" /><i className="lamp two" /></div>
      <i className="shade" />
    </div>
  );
}
