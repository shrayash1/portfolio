/**
 * Some tablet browsers move the page without sending "scroll" events. Everything that waits for them (chapter titles, cards,
 * pictures, top bar, sky) then stays hidden. This checks the position once a frame and sends the event only when it was missed.
 */
export function watchScroll() {
  let seen = scrollY, raf = 0;
  const onScroll = () => { seen = scrollY; };
  addEventListener("scroll", onScroll, { capture: true, passive: true });
  const tick = () => {
    if (scrollY !== seen) { seen = scrollY; document.dispatchEvent(new Event("scroll", { bubbles: true })); }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => { cancelAnimationFrame(raf); removeEventListener("scroll", onScroll, { capture: true }); };
}
