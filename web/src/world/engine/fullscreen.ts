// Full screen, the browser's own: asked for when a chapter starts (that click is the gesture browsers need); the HUD's
// side button toggles it. Browsers without it for pages (iPhone Safari) just stay as they are.
export const fullOn = () => typeof document !== "undefined" && !!document.fullscreenElement;

export function setFull(on: boolean) {
  if (typeof document === "undefined" || on === fullOn()) return;
  try {
    const p = on ? document.documentElement.requestFullscreen?.() : document.exitFullscreen?.();
    void Promise.resolve(p).catch(() => {});
  } catch { /* refused: stay windowed */ }
}

export const toggleFull = () => setFull(!fullOn());
