import * as THREE from "three";
import type { Interactable } from "./types";
import type { ChapterApi } from "../chapters/types";
import { loadFinds, addFind } from "./finds";

// Hidden memories, every chapter (Ch.2's campus finds count as its own): a little polaroid lying somewhere off the path,
// a glint over it. Walk up to one and it is yours: a toast with the count, a thought; kept in localStorage (story/finds)
// and counted on chapter select. The tallies live here so chapter select needs no chapter code.

export const MEMORY_TOTALS: Record<number, number> = { 1: 4, 2: 5, 3: 3, 4: 3, 5: 4, 6: 3, 7: 3, 8: 4 };
/** Every chapter's hidden memories together: how many are found, and how many there are. */
export const allMemories = () => Object.keys(MEMORY_TOTALS).map((c) => memoryCount(+c)).reduce((a, m) => ({ found: a.found + m.found, total: a.total + m.total }), { found: 0, total: 0 });
/** How many of a chapter's memories are found (and how many there are). */
export const memoryCount = (chapter: number) => ({ found: Math.min(loadFinds(chapter).length, MEMORY_TOTALS[chapter] ?? 0), total: MEMORY_TOTALS[chapter] ?? 0 });

const BLOB = () => { // a soft white dot (a texture made in code: no canvas needed)
  const n = 32, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2), a = Math.max(0, 1 - r) ** 2; d.set([255, 255, 255, Math.round(a * 255)], (y * n + x) * 4); }
  const t = new THREE.DataTexture(d, n, n); t.needsUpdate = true; return t;
};

/** What each chapter's memories are called and say, for the archive: every chapter's file puts its own here as it loads. */
export const MEMORY_LISTS: Record<number, { id: string; name: string; thought: string }[]> = {};

export interface Memory { id: string; at: [number, number, number]; name: string; thought: string }

export function memories(chapter: number, list: Memory[]) {
  MEMORY_LISTS[chapter] = list;
  let found = new Set<string>(), mesh: THREE.InstancedMesh | null = null, glint: THREE.Points | null = null;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  const place = (t: number) => {
    if (!mesh || !glint) return;
    const gp = glint.geometry.getAttribute("position") as THREE.BufferAttribute;
    list.forEach((k, i) => {
      const gone = found.has(k.id), y = gone ? -50 : k.at[1] + 0.012;
      m.compose(p.set(k.at[0], y, k.at[2]), q.setFromEuler(e.set(-Math.PI / 2, 0, i * 1.3)), s); mesh!.setMatrixAt(i, m); // lying flat, each turned its own way
      gp.setXYZ(i, k.at[0], gone ? -50 : k.at[1] + 0.35 + Math.sin(t * 2 + i) * 0.06, k.at[2]);
    });
    mesh.instanceMatrix.needsUpdate = true; gp.needsUpdate = true;
  };
  return {
    list,
    interactables: list.map((k): Interactable => ({ id: `mem-${k.id}`, label: "", position: k.at, radius: 1.3, auto: true, thought: k.thought })),
    /** The polaroids and their glints (two draw calls), the found ones left out. */
    build(scene: THREE.Object3D) {
      found = new Set(loadFinds(chapter));
      const col: number[] = []; // a white frame, the photo a warm blur in the middle (vertex colours on a small grid)
      const grid = new THREE.PlaneGeometry(0.22, 0.26, 2, 3), pos = grid.getAttribute("position");
      for (let i = 0; i < pos.count; i++) { const inner = Math.abs(pos.getX(i)) < 0.05 && pos.getY(i) > -0.05; col.push(...(inner ? [0.85, 0.55, 0.3] : [0.95, 0.93, 0.88])); }
      grid.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      mesh = new THREE.InstancedMesh(grid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), list.length);
      const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(new Array(list.length * 3).fill(0), 3));
      glint = new THREE.Points(gg, new THREE.PointsMaterial({ color: 0xfff1b0, map: BLOB(), size: 0.34, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending })); // a soft round glint, like Ch.2's finds
      mesh.frustumCulled = false; glint.frustumCulled = false; scene.add(mesh, glint); place(0);
    },
    update(t: number) { if (glint) { (glint.material as THREE.PointsMaterial).opacity = 0.55 + Math.sin(t * 3) * 0.35; place(t); } },
    /** A chapter's onInteract calls this first: true if the id was a memory (found now, or already). */
    handle(id: string, api: ChapterApi): boolean {
      if (!id.startsWith("mem-")) return false;
      const k = list.find((x) => `mem-${x.id}` === id); if (!k || found.has(k.id)) return true;
      found.add(k.id); const n = addFind(chapter, k.id);
      api.toast(`Memory ${Math.min(n, list.length)}/${list.length} · ${k.name}`); api.thought(k.thought); api.sfx("bell", 0.4);
      return true;
    },
  };
}
