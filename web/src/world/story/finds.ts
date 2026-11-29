// The small hidden things a chapter has to find: which ones the player has found, kept between visits.
const KEY = "journey-finds";

function all(): Record<string, string[]> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {}; // blocked or corrupt storage: nothing found yet
  }
}

export const loadFinds = (chapter: number): string[] => (Array.isArray(all()[chapter]) ? all()[chapter] : []);

/** Records a find (once) and returns how many of this chapter's are found now. */
export function addFind(chapter: number, id: string): number {
  const a = all(), list = Array.isArray(a[chapter]) ? a[chapter] : [];
  if (!list.includes(id)) list.push(id);
  a[chapter] = list;
  try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* blocked: counted for this visit only */ }
  return list.length;
}
