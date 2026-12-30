/** The page has no last screen. Scroll on past the footer and the first screen comes up under it; when it fills the window the page is
 *  back at its own top, on the same pixels. It is the real first screen, moved, so nothing is doubled for a screen reader or a search engine.
 *  Only the wheel, a finger and the scrolling keys open it: End, the scrollbar and links all stop at the footer. */
export function endless() {
  const gap = document.getElementById("again")!, hero = document.getElementById("top")!, stop = new AbortController(), on = { passive: true, signal: stop.signal };
  let finger = false, rest = 0, spun = 0;
  const end = () => gap.offsetTop - innerHeight; // where the page stops while the gap is shut
  const place = () => {
    gap.style.height = Math.max(hero.offsetHeight, innerHeight) + "px";
    hero.style.transform = "";
    hero.style.transform = `translateY(${gap.getBoundingClientRect().top - hero.getBoundingClientRect().top}px)`;
    hero.dataset.again = ""; // Hero.tsx: draw it as it looks at the top
  };
  const shut = () => { gap.style.height = hero.style.transform = ""; delete hero.dataset.again; };
  const down = () => { if (!gap.offsetHeight && scrollY > end() - innerHeight) place(); };
  const land = () => {
    const over = scrollY - gap.offsetTop;
    if (finger || !gap.offsetHeight || over < -2) return;
    shut();
    scrollTo({ top: Math.max(0, over), behavior: "instant" });
  };
  const touch = matchMedia("(pointer: coarse)");
  // a new turn of the wheel only: one hard flick on a trackpad must not carry the reader past Contact
  addEventListener("wheel", (e) => { if (e.deltaY > 0 && e.timeStamp - spun > 120) down(); spun = e.timeStamp; }, on);
  addEventListener("touchstart", () => { finger = true; }, on);
  addEventListener("touchmove", down, on);
  for (const t of ["touchend", "touchcancel"]) addEventListener(t, () => { finger = false; clearTimeout(rest); rest = window.setTimeout(land, 90); }, on);
  addEventListener("keydown", (e) => { if (e.key === "End") shut(); else if ([" ", "PageDown", "ArrowDown"].includes(e.key)) down(); }, on);
  // a link to a section means its real place, not where the first screen has been moved to
  addEventListener("click", (e) => {
    const link = (e.target as Element).closest?.('a[href^="#"]');
    if (!link || !gap.offsetHeight) return;
    shut();
    if (hero.contains(link)) scrollTo({ top: 0, behavior: "instant" });
  }, { capture: true, signal: stop.signal });
  addEventListener("scroll", () => {
    if (!gap.offsetHeight) return;
    if (scrollY < end() - innerHeight * 1.5) return shut();
    clearTimeout(rest);
    if (touch.matches) rest = window.setTimeout(land, 90); else land(); // a phone finishes its glide first
  }, on);
  addEventListener("resize", () => { if (gap.offsetHeight) place(); }, on);
  return () => { stop.abort(); clearTimeout(rest); shut(); };
}
