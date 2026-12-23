import type { Clip } from "./story/vlogs";
import type { DialogueLine } from "./story/types";
import type { Moment } from "./chapters/types";

export type MiniKind = "jumper" | "hoops" | "quiz" | "penalty" | "boat" | "football" | "pingpong" | "frog" | "shapes"; // the lab's square that jumps, the court's free throws, Ch.7's visa interview

export type UiState = { objective: string | null; optional: string | null; prompt: string | null; dialogue: DialogueLine | null; note: string | null; loading: boolean; thought: string | null; last: boolean; complete: boolean; moment: Moment | null; subtitle: { who: string; text: string } | null; rec: { title: string } | null; cinema: boolean; opening?: boolean; seqTitle: string | null; seqGroup: string | null; seqSkip: string | null; seqLocked?: boolean; miniGame: boolean; miniKind: MiniKind; meter: { label: string; value: number } | null; clip: Clip | null; toast: string | null; driving: boolean; wanted: { stars: number; searching: boolean } | null; gauge: { speed: number; rpm: number; redline: number; gear: string; health?: number } | null; map: boolean; hasMap: boolean; stamina?: { value: number; tired: boolean } | null; scooter?: boolean; mouse?: boolean }; // mouse: the game holds it (it turns the camera; Esc frees it) // stamina: the sprint bar (null: full, hidden)

let state: UiState = { objective: null, optional: null, prompt: null, dialogue: null, note: null, loading: false, thought: null, last: false, complete: false, moment: null, subtitle: null, rec: null, cinema: false, seqTitle: null, seqGroup: null, seqSkip: null, miniGame: false, miniKind: "jumper", meter: null, clip: null, toast: null, driving: false, wanted: null, gauge: null, map: false, hasMap: false };
const subs = new Set<(s: UiState) => void>();

export const store = {
  get: () => state,
  set(p: Partial<UiState>) {
    if ((Object.keys(p) as (keyof UiState)[]).every((k) => p[k] === state[k])) return; // nothing new: the HUD isn't redrawn
    state = { ...state, ...p };
    subs.forEach((fn) => fn(state));
  },
  subscribe(fn: (s: UiState) => void) {
    subs.add(fn);
    return () => void subs.delete(fn);
  },
};
