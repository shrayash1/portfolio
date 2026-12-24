export type Era = "school" | "college" | "me";

export interface ChapterInfo {
  id: number;
  en: string;
  dv: string;
  place: string;
  years: string;
  era: Era;
  available: boolean; line: string; /* one sentence for the loading screen */
}

export interface DialogueLine {
  who: string;
  text: string;
  shot?: { cam: [number, number, number]; look: [number, number, number]; fov: number; blur?: number; at?: [number, number, number]; on?(): void }; // this line's own set-up, in place of the usual shoulders; at: what the two of them look at (a screen) instead of each other; on: once, as the line comes up
}

export interface Objective {
  id: string;
  text: string;
  optional?: boolean;
  group?: string; // objectives sharing a group show as one counted line, "text: done/total", in any order
  icon?: [string, string]; // in a group: this member's glyph, to find / found (the line shows them instead of a count)
  target?: string | [number, number, number]; // where the marker points: an interactable's id, or a world position
}

export interface Interactable {
  id: string;
  label: string;
  position: [number, number, number];
  radius?: number; // defaults to 2.2 where used
  dialogue?: DialogueLine[];
  completes?: string; // objective id completed when triggered
  faces?: [number, number]; // x, z of whoever (or whatever) you turn to there, when that isn't next to the spot
  auto?: boolean; // fires its `thought` once when the player first walks into range (no key press)
  thought?: string;
}
