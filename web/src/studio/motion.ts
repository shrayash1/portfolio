// This page follows the device's reduced-motion setting; the footer switch overrides it (same saved choice as the other pages).
const saved = (() => { try { return localStorage.getItem("sp-motion"); } catch { return null; } })();
export const STILL = saved === "off" || (saved !== "on" && matchMedia("(prefers-reduced-motion: reduce)").matches);
document.documentElement.classList.toggle("still", STILL);

export function setMotion(on: boolean) {
  try { localStorage.setItem("sp-motion", on ? "on" : "off"); } catch { /* storage blocked: nothing to remember */ }
  location.reload();
}
