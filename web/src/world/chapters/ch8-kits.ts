import * as THREE from "three";
import { roomsBehind } from "../engine/surface";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

// The CC0 building kits (made by web/scripts/convert-cc0.mjs): Quaternius's downtown brick buildings (downtown/downtown.glb,
// one mesh per texture set: brick, trim, metal, glass) and Kenney's suburban houses (kenney-buildings.glb, the atlas baked
// into vertex colours). Both are in their own units, centred on their footprint, on y = 0, the front toward +z. The town
// places them from the tables below, so the colliders are known before (and without) the models.

/** Each model's size (x across the front, y up, z deep) in its own units: from the converter's log. */
export const DOWNTOWN_DIMS = { large: [20.64, 28, 16.64], medium: [15.06, 25.01, 13.06], small: [12.46, 17.03, 14.54] } as const;
export const HOUSE_DIMS = { "s-a": [1.3, 0.834, 1.028], "s-b": [1.828, 1.138, 1.14], "s-c": [1.286, 1.034, 1.028], "s-d": [1.756, 1.238, 1.028], "s-e": [1.3, 1.138, 1.028], "s-f": [1.428, 1.138, 1.406], "s-g": [1.45, 0.768, 1.178], "s-h": [1.3, 0.737, 0.916], "s-j": [1.37, 1.038, 0.916], "s-l": [1.034, 1.049, 1.02], "s-n": [1.784, 1.138, 1.378], "s-t": [1.314, 1.156, 1.406] } as const;
export type DowntownModel = keyof typeof DOWNTOWN_DIMS;
export type HouseModel = keyof typeof HOUSE_DIMS;
export const DOWNTOWN_SETS = ["brick", "trim", "metal", "glass"] as const;

/** A model fitted to a footprint: across the front (len) and deep (depth); the height follows the mean of the two scales. */
export function fit(dims: readonly number[], len: number, depth: number) {
  const sx = len / dims[0], sz = depth / dims[2], sy = (sx + sz) / 2;
  return { sx, sy, sz, h: dims[1] * sy };
}

export const NATURE = ["tree", "bush", "grass", "flowers", "rock", "stone"] as const;
export type NaturePiece = (typeof NATURE)[number];
export type Kits = { nature: Partial<Record<NaturePiece, Record<string, THREE.BufferGeometry>>> | null; downtown: Partial<Record<DowntownModel, Partial<Record<(typeof DOWNTOWN_SETS)[number], THREE.BufferGeometry>>>> | null; houses: Partial<Record<HouseModel, THREE.BufferGeometry>> | null; props: Partial<Record<PropModel, THREE.BufferGeometry>> | null };
/** Kenney's street props (props/props.glb, vertex-coloured, centred on their footprint on y = 0, in the kit's own units): [x, y, z] sizes. */
export const PROP_DIMS = { fence: [0.475, 0.27, 0.075], "fence-low": [1.275, 0.17, 0.837], planter: [0.4, 0.177, 0.3], "path-short": [0.2, 0.01, 0.2], "path-stones-short": [0.14, 0.01, 0.2], "path-stones-long": [0.14, 0.01, 0.4], "driveway-short": [0.36, 0.01, 0.2], "driveway-long": [0.36, 0.01, 0.4], awning: [0.4, 0.4, 0.148], "awning-wide": [0.8, 0.4, 0.148], overhang: [0.5, 0.4, 0.2], "overhang-wide": [1, 0.4, 0.2], "parasol-a": [0.346, 0.45, 0.4], "parasol-b": [0.346, 0.45, 0.4], cone: [0.476, 0.595, 0.476], "cone-flat": [0.476, 0.281, 0.476], box: [0.715, 0.715, 0.715], tank: [0.848, 0.415, 0.515], "tank-large": [1.508, 0.962, 1.648], "container-a": [0.373, 0.348, 0.823], "container-b": [0.373, 0.348, 0.823], "container-c": [0.373, 0.348, 0.823], "water-tower": [0.852, 2.142, 0.832], "chimney-small": [0.3, 0.75, 0.3], "chimney-medium": [0.45, 1.925, 0.45], "chimney-large": [1.08, 1.7, 1.08], "light-square": [0.05, 0.6, 0.238], "light-curved": [0.05, 0.675, 0.225], "traffic-light": [0.118, 0.515, 0.09], "road-sign-stop": [0.078, 0.494, 0.138], "road-sign-warning": [0.077, 0.499, 0.147], "road-sign-street": [0.196, 0.475, 0.196], "road-sign-empty": [0.05, 0.475, 0.05], dumpster: [0.275, 0.209, 0.37], "electricity-pole": [0.579, 0.525, 0.214], "electricity-wires": [0.506, 0.065, 0.185], bench: [0.4, 0.47, 0.2], trashcan: [0.208, 0.428, 0.234], benchCushion: [0.4, 0.46, 0.2], loungeChair: [0.49, 0.46, 0.41], chairModernCushion: [0.2, 0.46, 0.2] } as const;
export type PropModel = keyof typeof PROP_DIMS;
export const NO_KITS: Kits = { nature: null, downtown: null, houses: null, props: null };

/** A mesh's geometry as plain float attributes (the files store 16-bit positions, 8-bit normals and colours), in its node's
 *  frame (the node's scale undoes the positions' quantisation). Colours come out as RGB. */
export function floatGeo(m: THREE.Mesh, matrix?: THREE.Matrix4): THREE.BufferGeometry {
  if (!matrix) { m.updateMatrix(); matrix = m.matrix; } // (a freshly parsed node's matrix isn't composed yet)
  const g = new THREE.BufferGeometry(), src = m.geometry;
  for (const [n, k, from] of [["position", 3, "position"], ["normal", 3, "normal"], ["uv", 2, "uv"], ["color", 3, "color"], ["paint", 1, "_paint"], ["part", 1, "_part"]] as const) {
    const a = src.getAttribute(from); if (!a) continue;
    const arr = new Float32Array(a.count * k);
    for (let i = 0; i < a.count; i++) { arr[i * k] = a.getX(i); if (k > 1) arr[i * k + 1] = a.getY(i); if (k === 3) arr[i * k + 2] = a.getZ(i); }
    g.setAttribute(n, new THREE.BufferAttribute(arr, k));
  }
  if (src.index) g.setIndex(src.index.clone());
  g.applyMatrix4(matrix);
  return g;
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** Reads a file of the game's public folder (fetch in the browser; tests pass their own). */
export type Read = (url: string) => Promise<ArrayBuffer>;
const fetchRead: Read = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.arrayBuffer(); });
export const parseGlb = (buf: ArrayBuffer) => new Promise<THREE.Group>((ok, no) => loader.parse(buf, "", (g) => ok(g.scene), no));

/** Both kits; a kit that fails to load is null (the town keeps its own boxes there). */
export async function loadKits(read: Read = fetchRead): Promise<Kits> {
  const load = (f: string) => read(f).then(parseGlb).catch((e) => { console.warn(`kit ${f} failed to load`, e); return null; });
  const [dt, hs, nt, pr] = await Promise.all([load("journey/downtown/downtown.glb"), load("journey/kenney-buildings.glb"), load("journey/nature/nature.glb"), load("journey/props/props.glb")]);
  const out: Kits = { nature: null, downtown: null, houses: null, props: null };
  const sets = (b: THREE.Object3D) => { const o: Record<string, THREE.BufferGeometry> = {}; for (const c of b.children) if ((c as THREE.Mesh).isMesh) o[c.name.replace(/_\d+$/, "")] = floatGeo(c as THREE.Mesh); return o; }; // (the loader numbers repeated names: brick_1)
  if (nt) { out.nature = {}; for (const b of nt.children) out.nature[b.name as NaturePiece] = sets(b); }
  if (dt) { out.downtown = {}; for (const b of dt.children) { const sets: Record<string, THREE.BufferGeometry> = {}; for (const c of b.children) if ((c as THREE.Mesh).isMesh) sets[c.name.replace(/_\d+$/, "")] = floatGeo(c as THREE.Mesh); /* (the loader numbers repeated names: brick_1) */ out.downtown[b.name as DowntownModel] = sets; } }
  if (hs) { out.houses = {}; for (const c of hs.children) if ((c as THREE.Mesh).isMesh) { const g = floatGeo(c as THREE.Mesh); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count * 2), 2)); out.houses[c.name as HouseModel] = g; } } // (a uv like the town's other vertex-coloured pieces: they merge)
  if (pr) { out.props = {}; for (const c of pr.children) if ((c as THREE.Mesh).isMesh) { const g = floatGeo(c as THREE.Mesh); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count * 2), 2)); out.props[c.name as PropModel] = g; } } // (vertex-coloured like the houses, so they merge with the town's meshes)
  return out;
}

/** The downtown materials: one per texture set (the variants are vertex-colour tints), matte, tiling textures. */
export function downtownMats(): Record<(typeof DOWNTOWN_SETS)[number], THREE.Material> {
  const tex = (f: string) => { const t = new THREE.TextureLoader().load(`journey/downtown/${f}.jpg`); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const nmap = new THREE.TextureLoader().load("journey/downtown/brick-n.jpg"); nmap.wrapS = nmap.wrapT = THREE.RepeatWrapping;
  return {
    brick: new THREE.MeshStandardMaterial({ map: tex("brick"), normalMap: nmap, vertexColors: true, roughness: 0.85 }),
    trim: new THREE.MeshStandardMaterial({ map: tex("trim"), vertexColors: true, roughness: 0.75 }),
    metal: new THREE.MeshStandardMaterial({ map: tex("metal"), vertexColors: true, roughness: 0.6, metalness: 0.2 }),
    glass: roomsBehind(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.6, emissive: 0xffd2a0, emissiveIntensity: 0 })),
  };
}

/** Quaternius's nature: one material per texture; the leaves, grass and flowers are alpha-cut cards. Ch.8 is autumn: the
 *  leaves take each tree's instance colour on their shading (the texture's light and dark, the colour from the instance). */
let natureCache: Record<string, THREE.Material> | null = null;
export function natureMats(): Record<string, THREE.Material> {
  if (natureCache) return natureCache; // (one set of textures, shared by the plants and the kerb trees)
  const tex = (f: string) => { const t = new THREE.TextureLoader().load(`journey/nature/${f}`); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const card = (f: string) => new THREE.MeshStandardMaterial({ map: tex(f), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 });
  const leaves = card("leaves.png"), bush = card("bush.png");
  // the leaves and the bushes take each instance's colour on their shading (the bush texture is a red autumn one)
  const tinted = (shade: string, key: string, m: THREE.MeshStandardMaterial) => { m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
#if defined( USE_COLOR ) // (instance colours define USE_COLOR in the fragment shader)
  vec3 leafTex = texture2D( map, vMapUv ).rgb;
  diffuseColor.rgb = vec3( ${shade} ) * vColor;
#endif`); }; m.customProgramCacheKey = () => key; };
  tinted("dot( leafTex, vec3( 0.3, 0.59, 0.11 ) ) * 2.9", "tint-leaves", leaves);
  tinted("max( leafTex.r, max( leafTex.g, leafTex.b ) ) * 3.6", "tint-bush", bush); // (its texture is red: its brightest channel is the shading)
  return natureCache = {
    bark: new THREE.MeshStandardMaterial({ map: tex("bark.jpg"), roughness: 0.9 }), leaves,
    bush, grass: card("grass.png"), plant: card("plant.png"), flowers: card("flowers.png"),
    pine: Object.assign(card("pine.png"), { color: new THREE.Color(0x7c9690) }), // a cooler, darker green: Himalayan blue pine and fir deadbark: new THREE.MeshStandardMaterial({ map: tex("deadbark.jpg"), roughness: 0.95 }), // (the hills set)
    rock: new THREE.MeshStandardMaterial({ map: tex("rock.jpg"), roughness: 0.9 }), path: new THREE.MeshStandardMaterial({ map: tex("path.jpg"), roughness: 0.9 }),
  };
}
