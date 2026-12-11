/** Park-Miller step on a state's own `seed` (so a game's run is replayable): 0..1. The `|| 1` keeps a 0 seed from sticking. */
export const rnd = (s: { seed: number }) => (s.seed = (s.seed * 16807) % 2147483647 || 1) / 2147483647;
