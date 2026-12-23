export interface Progress {
  lastChapter: number;
  done: number[];
}

const KEY = "journey-progress";

const VERSION = 2; // 2: The break was inserted as chapter 5 (DarkMatter 5 → 6, and so on)
const shift = (id: number) => (id >= 5 ? id + 1 : id);

export function loadProgress(): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (p && typeof p.lastChapter === "number" && Array.isArray(p.done)) {
      if (p.v === VERSION) return { lastChapter: p.lastChapter, done: p.done };
      return { lastChapter: shift(p.lastChapter), done: (p.done as number[]).map(shift) }; // an older save: move it once (saving stamps it)
    }
  } catch {
    /* blocked or corrupt storage: start fresh */
  }
  return { lastChapter: 1, done: [] };
}

/** The progress to save when a chapter is finished: it's done, and "Play" carries on at the next one (or this one, at the end). */
export const completed = (id: number, next: number | null): Progress => ({ lastChapter: next ?? id, done: [id] });

/** Saved progress may name a chapter that no longer exists: fall back to chapter 1. */
export const pickChapter = (id: number, scenes: Record<number, unknown>): number => (scenes[id] ? id : 1);

export function saveProgress(p: Progress): void {
  const done = [...new Set([...loadProgress().done, ...p.done])].sort((a, b) => a - b); // never forget a finished chapter
  try {
    localStorage.setItem(KEY, JSON.stringify({ lastChapter: p.lastChapter, done, v: VERSION }));
  } catch {
    /* storage unavailable: progress just isn't kept */
  }
}

const SEEN = "journey-seen";
const seenScenes = (): string[] => { try { const s = JSON.parse(localStorage.getItem(SEEN) ?? "[]"); return Array.isArray(s) ? s : []; } catch { return []; } };
/** A cutscene's name in the save: its words and its length, so a scene that is rebuilt counts as new. */
export const sceneKey = (s: { title?: string; group?: string; duration: number; lines?: { text: string }[] }): string => `${s.lines?.[0]?.text ?? s.title ?? s.group ?? "scene"}:${Math.round(s.duration)}`;
/** Remembers that this cutscene has been watched to its end. */
export function saveSeen(chapter: number, key: string): void {
  const all = seenScenes(), k = `${chapter}/${key}`;
  if (!all.includes(k)) try { localStorage.setItem(SEEN, JSON.stringify([...all, k])); } catch { /* storage unavailable */ }
}
/** Owner's rule: a cutscene can be skipped only once it has been watched and the next chapter is unlocked (the last chapter has no next). */
export const canSkip = (chapter: number, key: string, last: boolean): boolean => seenScenes().includes(`${chapter}/${key}`) && (last || loadProgress().done.includes(chapter));

/** The chapter after `id`, only if it is built (registered) and available; else null. */
export const nextChapter = (id: number, scenes: Record<number, unknown>, chapters: { id: number; available: boolean }[]): number | null =>
  scenes[id + 1] && chapters.find((c) => c.id === id + 1)?.available ? id + 1 : null;
