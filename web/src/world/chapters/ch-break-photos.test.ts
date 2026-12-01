import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { chapterBreak, PHOTO_SPOTS } from "./ch-break";
import { constrain } from "./ch-break-scene";
import type { ChapterApi } from "./types";

it("a viewpoint: E frames the view (the camera holds it), E again takes the photo into the album; walking off cancels", () => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
  const api = { toast: vi.fn(), thought: vi.fn(), sfx: vi.fn(), moment: vi.fn(() => Promise.resolve()), snapshot: vi.fn(() => "data:image/jpeg;base64,xx") } as unknown as ChapterApi;
  const s = PHOTO_SPOTS[0], id = `photo-${s.id}`, it_ = () => chapterBreak.interactables.find((i) => i.id === id)!;
  expect(chapterBreak.onInteract!(id, api)).toBe(true);
  expect(it_().label).toBe("Take the photo");
  expect(chapterBreak.shot!(new THREE.Vector3(...s.at))!.pos.distanceTo(s.pos)).toBe(0); expect(Math.hypot(s.pos.x - s.at[0], s.pos.z - s.at[2])).toBeCloseTo(0.9);
  chapterBreak.onInteract!(id, api);
  expect(api.snapshot).toHaveBeenCalledTimes(1);
  expect(api.moment).toHaveBeenCalledWith(expect.objectContaining({ title: s.caption, photos: [{ src: "data:image/jpeg;base64,xx", caption: s.caption }] }));
  expect(chapterBreak.shot!(new THREE.Vector3())).toBeNull();
  chapterBreak.onInteract!("album-0", api);
  expect(api.moment).toHaveBeenLastCalledWith(expect.objectContaining({ title: "Your album", sub: `1/${PHOTO_SPOTS.length} viewpoints` }));
  chapterBreak.onInteract!(id, api); chapterBreak.update!(0, 0.1, new THREE.Vector3(s.at[0] + 5, 0, s.at[2])); // framed, then walked off
  expect(chapterBreak.shot!(new THREE.Vector3())).toBeNull(); expect(it_().label).toBe("Viewpoint: frame a photo");
  vi.unstubAllGlobals();
});

it("the viewpoints are on the trail (where you can stand)", () => {
  for (const s of PHOTO_SPOTS) { const p = new THREE.Vector3(...s.at); constrain(p); expect(Math.hypot(p.x - s.at[0], p.z - s.at[2]), s.id).toBeLessThan(0.5); }
});
