import * as THREE from "three";
import { parseGlb, floatGeo, natureMats, type Read } from "../chapters/ch8-kits";

// The shared CC0 nature set (Quaternius Stylized Nature MegaKit; journey/nature/, made by web/scripts/convert-cc0.mjs):
// every chapter loads it once (cached) and places its pieces instanced. A piece is a few meshes, one per texture.

export type NatureSet = Record<string, Record<string, THREE.BufferGeometry>>;
let cached: Promise<NatureSet | null> | null = null;
const fetchRead: Read = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.arrayBuffer(); });

/** The set (null if it fails: the chapter keeps its own trees). read: tests pass their own. */
export function loadNature(read: Read = fetchRead): Promise<NatureSet | null> {
  return (cached ??= read("journey/nature/nature.glb").then(parseGlb).then((root) => {
    const out: NatureSet = {};
    for (const b of root.children) { const sets: Record<string, THREE.BufferGeometry> = {}; for (const c of b.children) if ((c as THREE.Mesh).isMesh) sets[c.name.replace(/_\d+$/, "")] = floatGeo(c as THREE.Mesh); out[b.name] = sets; }
    ready = out; return out;
  }).catch((e) => { console.warn("the nature set failed to load", e); cached = null; return null; }));
}

let ready: NatureSet | null = null;
/** The set if it has loaded already (null: not yet, or it failed): for a chapter that builds without waiting. The load
 *  starts with the page (this module's import), so by the time a chapter opens it is usually in. */
export const natureNow = () => ready;
if (typeof fetch === "function" && typeof location !== "undefined" && /^https?:/.test(location.protocol)) void loadNature().then((s) => { ready = s; });

/** A placed piece: where, how big, which way, and (leaves) its colour. */
export type Plant = { kind: string; x: number; y: number; z: number; s: number; ry: number; c?: number };
export const GREENS = [0x5f8f34, 0x6f9a3a, 0x7fa244, 0x547f2e, 0x86a64c];

/** All of `list`, instanced: one mesh per piece and texture (the trees cast shadows; the leaves take each one's colour). */
export function placeNature(parent: THREE.Object3D, set: NatureSet, list: Plant[]): THREE.InstancedMesh[] {
  const mats = natureMats(), out: THREE.InstancedMesh[] = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  const kinds = new Map<string, Plant[]>(); for (const p of list) (kinds.get(p.kind) ?? kinds.set(p.kind, []).get(p.kind)!).push(p);
  for (const [kind, ps] of kinds) for (const [name, geo] of Object.entries(set[kind] ?? {})) {
    const m = new THREE.InstancedMesh(geo, mats[name] ?? mats.bark, ps.length);
    ps.forEach((p, i) => { m.setMatrixAt(i, m4.compose(v.set(p.x, p.y, p.z), q.setFromAxisAngle(up, p.ry), s.setScalar(p.s))); if (name === "leaves" || name === "bush") m.setColorAt(i, col.setHex(p.c ?? GREENS[i % GREENS.length])); });
    m.castShadow = kind === "tree"; m.receiveShadow = kind !== "tree"; m.name = `nature-${kind}-${name}`; m.computeBoundingSphere();
    parent.add(m); out.push(m);
  }
  return out;
}
