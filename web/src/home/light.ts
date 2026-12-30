/** The home page's light. The first visit is the sunset; every later visit starts with the next one, so coming back shows something new. */
export const LIGHTS = ["sunset", "night", "dawn", "day"] as const;

/** The light after the stored one. Nothing stored, or something unreadable, gives the first. */
export const nextLight = (stored: string | null) => (LIGHTS.indexOf(stored as (typeof LIGHTS)[number]) + 1) % LIGHTS.length;

/** The light for this visit: kept while the tab is open, moved on by one the next time. */
export function visitLight(): number {
  try {
    const now = LIGHTS.indexOf(sessionStorage.getItem("light") as (typeof LIGHTS)[number]);
    if (now >= 0) return now;
    const i = nextLight(localStorage.getItem("light"));
    keepLight(i);
    return i;
  } catch { return 0; } // storage switched off: always the sunset
}

export function keepLight(i: number) {
  try { sessionStorage.setItem("light", LIGHTS[i]); localStorage.setItem("light", LIGHTS[i]); } catch { /* not kept */ }
}
