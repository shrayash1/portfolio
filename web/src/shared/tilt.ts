import gsap from "gsap";
import { MOTION, TOUCH } from "./motion";

const SEL = ".sheet, .tcard, .ach, .note";
const MAX = 5; // degrees

/** Cards lean a few degrees toward the pointer and their shadow slides the other way. Off on touch screens and when Motion is off. */
export function initTilt() {
  if (!MOTION.on || TOUCH) return () => {};
  let cur: HTMLElement | null = null;
  const reset = (el: HTMLElement) => {
    gsap.to(el, { rotationX: 0, rotationY: 0, duration: 0.7, ease: "elastic.out(1, .6)", overwrite: "auto" });
    gsap.to(el, { "--sx": 0, "--sy": 0, duration: 0.5, ease: "power3.out" });
  };
  const move = (e: PointerEvent) => {
    const el = (e.target as Element | null)?.closest<HTMLElement>(SEL) ?? null;
    if (el !== cur) { if (cur) reset(cur); cur = el; }
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
    gsap.to(el, { rotationY: px * MAX * 2, rotationX: -py * MAX * 2, transformPerspective: 900, duration: 0.45, ease: "power3.out", overwrite: "auto" });
    gsap.to(el, { "--sx": -px * 24, "--sy": -py * 24, duration: 0.45, ease: "power3.out" });
  };
  addEventListener("pointermove", move, { passive: true });
  return () => { removeEventListener("pointermove", move); if (cur) reset(cur); };
}
