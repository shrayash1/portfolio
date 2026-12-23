import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// geometry buckets: every static piece is merged into one mesh per material (few draw calls, fast on phones)
const buckets: Record<string, THREE.BufferGeometry[]> = {};
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();

export function put(key: string, geo: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(); // merge needs every piece in the same (non-indexed) form
  _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
  g.applyMatrix4(_m);
  (buckets[key] ||= []).push(g);
}

export const rbox = (w: number, h: number, d: number, r = 0.08) =>
  new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

/** A non-indexed copy of geo with one vertex colour, for the vertex-coloured buckets (many colours, one draw call). */
export function tint(geo: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(), c = new THREE.Color(color), n = g.getAttribute("position").count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}

// flat or far things that never need to cast a shadow (each caster is drawn again in the shadow pass)
const NO_CAST = ["ground", "road", "lane", "mountain", "snow", "far1", "far2", "far3", "hill", "hill2", "flat", "far", "glow", "pool", "foam", "k-floor", "k-boards", "k-screen", "k-glow", "k-glass", "win", "signs", "lamp", "pane", "lake", "peaks", "ground3d"];
const UNDER = ["ground", "road", "lane", "sidewalk", "walk", "terrain", "ground3d", "flat", "k-floor", "k-boards"];
const NO_RECEIVE = ["mountain", "snow", "bulb", "far", "glow", "k-glow", "k-screen", "lamp"];

// one mesh per material, added to the scene; the buckets are emptied. "key@area" merges apart from "key" (so a far-off
// area is frustum-culled on its own) but uses mats[key] and key's shadow rules
export function mergeBuckets(scene: THREE.Object3D, mats: Record<string, THREE.Material>): Record<string, THREE.Mesh> {
  const out: Record<string, THREE.Mesh> = {};
  for (const key of Object.keys(buckets)) {
    const base = key.split("@")[0];
    const mat = mats[key] ?? mats[base]; if (!mat) console.warn(`no material for "${key}": it will be white`);
    const mesh = new THREE.Mesh(mergeGeometries(buckets[key])!, mat);
    mesh.castShadow = !NO_CAST.includes(base);
    mesh.receiveShadow = !NO_RECEIVE.includes(base);
    if (UNDER.includes(base)) mesh.renderOrder = 1; // drawn after what stands on it, so hidden ground is never shaded
    scene.add(mesh); out[key] = mesh;
    delete buckets[key];
  }
  return out;
}

// ---------- solids: what a scene builder places that the body must not walk through ----------
/** A thin round solid (a pole, a trunk, a stool): the body only. The camera passes it, so thin things never make it jitter. */
export type Post = { x: number; z: number; r: number };
const solidBoxes: THREE.Box3[] = [], solidPosts: Post[] = [];
/** Registers (and returns) a solid box footprint x0..x1, z0..z1, from y0 up to y0 + h: a collider for the body and the camera. */
export function solidBox(x0: number, z0: number, x1: number, z1: number, h = 2, y0 = 0): THREE.Box3 {
  const b = new THREE.Box3(new THREE.Vector3(Math.min(x0, x1), y0, Math.min(z0, z1)), new THREE.Vector3(Math.max(x0, x1), y0 + h, Math.max(z0, z1)));
  solidBoxes.push(b); return b;
}
/** Registers a thin round solid of radius r at (x, z): body only (see Post). */
export function solidPost(x: number, z: number, r: number) { solidPosts.push({ x, z, r }); }
/** Everything registered since the last take (and clears it): a chapter takes its scenery's solids after building it. */
export function takeSolids() { return { boxes: solidBoxes.splice(0), posts: solidPosts.splice(0) }; }
/** Pushes a body of radius r at p out of every post (mutates p). */
export function pushOutPosts(p: THREE.Vector3, posts: Post[], r: number) {
  for (const q of posts) {
    const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), min = q.r + r;
    if (d >= min) continue;
    if (d < 1e-6) { p.x = q.x + min; continue; }
    p.x = q.x + (dx / d) * min; p.z = q.z + (dz / d) * min;
  }
}

/** Park-Miller LCG: a deterministic 0..1 stream, so every chapter's layout is the same each visit. */
export const seeded = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
