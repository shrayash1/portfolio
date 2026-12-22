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

/** The hills and snow set (pine, dead tree, fern, pebble, boulder: journey/nature/nature-hills.glb), cached like the first. */
let hillsCached: Promise<NatureSet | null> | null = null;
export function loadHills(read: Read = fetchRead): Promise<NatureSet | null> {
  return (hillsCached ??= read("journey/nature/nature-hills.glb").then(parseGlb).then((root) => {
    const out: NatureSet = {};
    for (const b of root.children) { const sets: Record<string, THREE.BufferGeometry> = {}; for (const c of b.children) if ((c as THREE.Mesh).isMesh) sets[c.name.replace(/_\d+$/, "")] = floatGeo(c as THREE.Mesh); out[b.name] = sets; }
    return out;
  }).catch((e) => { console.warn("the hills set failed to load", e); hillsCached = null; return null; }));
}
let hillsReady: NatureSet | null = null;
/** The hills set if it has loaded (it starts with the page), else null. */
export const hillsNow = () => hillsReady;
if (typeof fetch === "function" && typeof location !== "undefined" && /^https?:/.test(location.protocol)) void loadHills().then((s) => { hillsReady = s; });
let frost: Record<string, THREE.Material> | null = null;
/** The same materials in snow country: snow lies on what faces up, the sides stay bare. */
export function frostMats(): Record<string, THREE.Material> {
  return (frost ??= Object.fromEntries(Object.entries(natureMats()).map(([k, m]) => {
    const f = (m as THREE.MeshStandardMaterial).clone();
    f.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("void main() {", "varying float vUp;\nvoid main() {").replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n  vUp = normalize( mat3( modelMatrix ) * mat3( instanceMatrix ) * objectNormal ).y;");
      sh.fragmentShader = sh.fragmentShader.replace("void main() {", "varying float vUp;\nvoid main() {").replace("#include <color_fragment>", "#include <color_fragment>\n" + (/rock|path/.test(k) ? "  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .95, .97, 1.06 ) * dot( diffuseColor.rgb, vec3( .4, .5, .4 ) ), .85 );\n" : "") + "  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.68, 0.75, 0.84 ), .04 + .88 * smoothstep( .3, .6, vUp + ( diffuseColor.g - .1 ) * .6 ) );"); // (no moss up there: grey rock)
    };
    f.customProgramCacheKey = () => `frost-${/rock|path/.test(k)}`;
    return [k, f];
  })));
}

/** Like placeNature, but only the pieces near you are drawn: call the returned function with your position (it redraws
 *  when you've moved ~6 m). far: each kind's range. */
export function placeNatureNear(parent: THREE.Object3D, set: NatureSet, list: Plant[], frosted: boolean, far: (kind: string) => number) {
  const meshes = placeNature(parent, set, list, frosted), byKind = new Map<string, Plant[]>(); for (const p of list) (byKind.get(p.kind) ?? byKind.set(p.kind, []).get(p.kind)!).push(p);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  let lx = 1e9, lz = 1e9;
  return (x: number, z: number) => {
    if (Math.hypot(x - lx, z - lz) < 6) return; lx = x; lz = z;
    for (const m of meshes) {
      const kind = m.name.split("-")[1], ps = byKind.get(kind) ?? [], r = far(kind), tinted = !!m.instanceColor; let n = 0;
      ps.forEach((p, i) => { if (Math.hypot(p.x - x, p.z - z) > r) return; m.setMatrixAt(n, m4.compose(v.set(p.x, p.y, p.z), q.setFromAxisAngle(up, p.ry), s.setScalar(p.s))); if (tinted) m.setColorAt(n, col.setHex(p.c ?? GREENS[i % GREENS.length])); n++; });
      m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false;
    }
  };
}

/** A placed piece: where, how big, which way, and (leaves) its colour. */
export type Plant = { kind: string; x: number; y: number; z: number; s: number; ry: number; c?: number };
export const GREENS = [0x5f8f34, 0x6f9a3a, 0x7fa244, 0x547f2e, 0x86a64c];

/** All of `list`, instanced: one mesh per piece and texture (the trees cast shadows; the leaves take each one's colour). */
export function placeNature(parent: THREE.Object3D, set: NatureSet, list: Plant[], frosted = false, own = false): THREE.InstancedMesh[] {
  const shared = frosted ? frostMats() : natureMats(), mats = own ? Object.fromEntries(Object.entries(shared).map(([k, m]) => { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; return [k, c]; })) : shared, /* own: copies a chapter may patch further (Ch.6 greys them) */ out: THREE.InstancedMesh[] = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  const kinds = new Map<string, Plant[]>(); for (const p of list) (kinds.get(p.kind) ?? kinds.set(p.kind, []).get(p.kind)!).push(p);
  for (const [kind, ps] of kinds) for (const [name, geo] of Object.entries(set[kind] ?? {})) {
    const m = new THREE.InstancedMesh(geo, mats[name] ?? mats.bark, ps.length);
    ps.forEach((p, i) => { m.setMatrixAt(i, m4.compose(v.set(p.x, p.y, p.z), q.setFromAxisAngle(up, p.ry), s.setScalar(p.s))); if (name === "leaves" || name === "bush") m.setColorAt(i, col.setHex(p.c ?? GREENS[i % GREENS.length])); });
    m.castShadow = ["tree", "pine", "deadtree", "boulder"].includes(kind); m.receiveShadow = !m.castShadow; m.name = `nature-${kind}-${name}`; m.computeBoundingSphere();
    parent.add(m); out.push(m);
  }
  return out;
}
