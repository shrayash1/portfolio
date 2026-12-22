import * as THREE from "three";
import { parseGlb, floatGeo, type Read } from "../chapters/ch8-kits";
import { put } from "./build";

// Quaternius's house interior (CC0, public/journey/interior/interior.glb): beds, couches, the kitchen, shelves, plants,
// lamps, rugs. A piece goes into kit.ts's vertex-coloured buckets ("k-in", a lamp's shade "k-glow"), so a furnished room
// costs no extra draw calls. Pieces stand on y (a ceiling lamp hangs from it), front to -z before ry, like kit.ts's chair.

export type Piece = "bed" | "bunk" | "bedking" | "couch" | "armchair" | "couchL" | "chair" | "stool" | "table" | "bookshelf" | "shelf" | "tallshelf"
  | "nightstand" | "drawer" | "fridge" | "oven" | "sink" | "counter" | "cabinet" | "plant1" | "plant2" | "plant3"
  | "kdesk" | "kscreen" | "kkeyboard" | "kmouse" | "kchair" | "epole" | "floorlamp" | "desklamp" | "ceilinglamp" | "carpet" | "rug" | "bin" | "curtains";
export type InteriorSet = Record<string, { body: THREE.BufferGeometry; glow?: THREE.BufferGeometry; size: THREE.Vector3 }>;

// the office pieces come in light plastic colours: walnut tops, charcoal seats and black screens instead [the piece's strong colour, its plain one]
const DYE: Record<string, [number, number]> = { kdesk: [0x74492c, 0x2f3237], kchair: [0x34373c, 0x595d63], kscreen: [0x1b1d21, 0x1b1d21], kkeyboard: [0x22242a, 0x22242a], kmouse: [0x22242a, 0x22242a], bookshelf: [0x5e3b25, 0x5e3b25], shelf: [0x5e3b25, 0x5e3b25], tallshelf: [0x5e3b25, 0x5e3b25] };
const dye = (g: THREE.BufferGeometry, [strong, soft]: [number, number]) => {
  const a = g.getAttribute("color"), s = new THREE.Color(strong), p = new THREE.Color(soft);
  for (let i = 0; i < a.count; i++) { const r = a.getX(i), gr = a.getY(i), b = a.getZ(i), hi = Math.max(r, gr, b), c = (hi - Math.min(r, gr, b)) / hi > 0.3 ? s : p; a.setXYZ(i, c.r, c.g, c.b); }
};
const SHADE = new THREE.Color(0xfff1dc); // a lit lampshade: kit.ts's warm glow
const fetchRead: Read = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.arrayBuffer(); });
let cached: Promise<InteriorSet | null> | null = null, ready: InteriorSet | null = null;

/** The set (null if it fails: rooms keep their own furniture). read: tests pass their own. */
export function loadInterior(read: Read = fetchRead): Promise<InteriorSet | null> {
  return (cached ??= read("journey/interior/interior.glb").then(parseGlb).then((root) => {
    const out: InteriorSet = {};
    for (const p of root.children) {
      const parts: Record<string, THREE.BufferGeometry> = {};
      for (const c of p.children) if ((c as THREE.Mesh).isMesh) {
        const g = floatGeo(c as THREE.Mesh), n = g.getAttribute("position").count;
        g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2)); // (the buckets' other pieces carry uvs: merging needs the same attributes)
        if (c.name.startsWith("glow")) { const col = g.getAttribute("color"); for (let i = 0; i < n; i++) col.setXYZ(i, SHADE.r, SHADE.g, SHADE.b); }
        parts[c.name.replace(/_\d+$/, "")] = g;
      }
      if (DYE[p.name]) dye(parts.body, DYE[p.name]);
      const size = new THREE.Box3().setFromBufferAttribute(parts.body.getAttribute("position") as THREE.BufferAttribute).getSize(new THREE.Vector3());
      out[p.name] = { body: parts.body, glow: parts.glow, size };
    }
    ready = out; return out;
  }).catch((e) => { console.warn("the interior set failed to load", e); cached = null; return null; }));
}
/** The set if it has loaded (it starts with the page), else null: for a chapter that builds without waiting. */
export const interiorNow = () => ready;
if (typeof fetch === "function" && typeof location !== "undefined" && /^https?:/.test(location.protocol)) void loadInterior();

/** Puts a piece at (x, y, z) turned ry, scaled s. False when the set isn't in (the caller draws its own). */
export function furnish(name: Piece, x: number, z: number, ry = 0, y = 0, s = 1): boolean {
  const p = ready?.[name]; if (!p) return false;
  put("k-in", p.body, x, y, z, ry, 0, 0, s, s, s);
  if (p.glow) put("k-glow", p.glow, x, y, z, ry, 0, 0, s, s, s);
  return true;
}

/** A piece into one of the chapter's own buckets (key), without its colours: that bucket's material colours it (Ch.1's concrete). */
const plain = new Map<string, THREE.BufferGeometry>();
export function furnishPlain(key: string, name: Piece, x: number, z: number, ry = 0, y = 0): boolean {
  const p = ready?.[name]; if (!p) return false;
  let g = plain.get(name); if (!g) { g = p.body.clone(); g.deleteAttribute("color"); plain.set(name, g); }
  put(key, g, x, y, z, ry);
  return true;
}

/** Kitchen units side by side along +z from z0 at x, their fronts turned ry: 0.59 m each at s 1.15, worktop 93 cm (where the
 *  corners' kettles and mugs sit). False when the set isn't in. */
export function counterRun(x: number, z0: number, units: Piece[], ry: number, y = 0): boolean {
  if (!ready) return false;
  units.forEach((u, i) => furnish(u, x, z0 + (i + 0.5) * 0.587, ry, y, 1.15));
  return true;
}
