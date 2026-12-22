/** How far one part has travelled (0 home, 1 away) when the whole is `e` apart. A part with a longer `wait` leaves later. */
export const apart = (e: number, wait: number) => { const t = Math.min(1, Math.max(0, e * (1 + wait) - wait)); return t * t * (3 - 2 * t); };
