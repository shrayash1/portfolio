export type Era = "school" | "college" | "me";

export interface ChapterInfo {
  id: number;
  en: string;
  dv: string;
  place: string;
  years: string;
  era: Era;
  available: boolean;
}

export interface DialogueLine {
  who: string;
  text: string;
}

export interface Objective {
  id: string;
  text: string;
  optional?: boolean;
  group?: string; // objectives sharing a group show as one counted line, "text: done/total", in any order
}

export interface Interactable {
  id: string;
  label: string;
  position: [number, number, number];
  radius?: number; // defaults to 2.2 where used
  dialogue?: DialogueLine[];
  completes?: string; // objective id completed when triggered
  auto?: boolean; // fires its `thought` once when the player first walks into range (no key press)
  thought?: string;
}
