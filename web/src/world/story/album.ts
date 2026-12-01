// The photo album: the shots you take at a chapter's viewpoints (small JPEG data URLs, one per spot, the latest kept),
// in localStorage, so they are still there next visit. Blocked or full storage: kept for this visit only.
const KEY = "journey-album";
export type Photo = { spot: string; src: string; caption: string };
let memory: Record<string, Photo[]> = {};

function all(): Record<string, Photo[]> {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}"); return v && typeof v === "object" ? v : memory; } catch { return memory; }
}
export const loadAlbum = (chapter: number): Photo[] => (Array.isArray(all()[chapter]) ? all()[chapter] : []);

/** Puts a photo in the album (replacing that spot's last one); returns the album's photos for the chapter. */
export function addPhoto(chapter: number, p: Photo): Photo[] {
  const a = all(), list = (Array.isArray(a[chapter]) ? a[chapter] : []).filter((x) => x.spot !== p.spot);
  list.push(p); a[chapter] = list; memory = a;
  try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* blocked or full: this visit only */ }
  return list;
}
