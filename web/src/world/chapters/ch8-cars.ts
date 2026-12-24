import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { floatGeo, parseGlb, type Read } from "./ch8-kits";
import { qualityNow, isHigh } from "../engine/renderer";
import { AUTOS, makeCar } from "./ch8-autos";

// The owner's car models (journey/cars/, made by web/scripts/convert-cars.mjs from the FBX files): car-1 and car-2 (an
// unbranded low-poly pack, UV-mapped to its colour atlas car-texture-1/2.png) for the traffic, the parked cars and the
// police; the truck (flat-coloured parts as vertex colours) as a rare special. Each GLB is already in the game's frame:
// up +y, nose -z, ~4.4 m (the truck 5.7 m), wheels on y = 0; a "body" mesh and four "wheel-xx" meshes on their hubs.

export const SEDAN_LENGTH = 4.4, TRUCK_LENGTH = 5.7;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/** A loaded car: one geometry for the instanced traffic (body and wheels together), the body and wheels apart (the car you
 *  drive: its wheels steer and spin), its material, and whether paint tints it (the atlas cars: yes, lightly). */
export type CarModel = { instanced: THREE.BufferGeometry; body: THREE.BufferGeometry; wheels: { geo: THREE.BufferGeometry; hub: THREE.Vector3; front: boolean }[]; material: THREE.Material; textured: boolean; paintable?: boolean; lamps?: boolean }; // lamps: its material lights up at night (ch8-autos LAMPS_ON)

/** The model's parts from a converted GLB scene. Pure (given the scene). */
export function partsOf(root: THREE.Object3D, keep: string[]): Omit<CarModel, "material" | "textured"> | null {
  root.updateMatrixWorld(true);
  let body: THREE.BufferGeometry | null = null; const wheels: CarModel["wheels"] = [];
  const strip = (g: THREE.BufferGeometry) => { const o = new THREE.BufferGeometry(); for (const n of keep) if (g.getAttribute(n)) o.setAttribute(n, g.getAttribute(n).clone()); if (g.index) o.setIndex(g.index.clone()); return o.index ? o.toNonIndexed() : o; };
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (/^wheel/.test(m.name)) wheels.push({ geo: strip(m.geometry), hub: new THREE.Vector3().setFromMatrixPosition(m.matrixWorld), front: /^wheel-f/.test(m.name) });
    else if (/^body/.test(m.name)) body = strip(m.geometry);
  });
  if (!body || wheels.length !== 4) return null;
  const instanced = mergeGeometries([body, ...wheels.map((w) => w.geo.clone().translate(w.hub.x, w.hub.y, w.hub.z))])!;
  instanced.computeBoundingSphere();
  return { instanced, body, wheels };
}

/** Vertex colours in bands by height (0..1 of the car's height): the police livery, black and white (white doors, black
 *  above and below, dark glass), painted onto the car-1 shape. Pure. */
export function bandColours(g: THREE.BufferGeometry, police = false): THREE.BufferGeometry {
  g.computeBoundingBox();
  const p = g.getAttribute("position"), h = g.boundingBox!.max.y || 1, c = new Float32Array(p.count * 3), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / h;
    if (t < 0.28) col.setHex(0x1b1c20); // tyres, sills
    else if (t < 0.6) col.setHex(0xffffff); // the body (white doors on police)
    else if (t < 0.86) col.setHex(0x222c35); // glass
    else col.setHex(police ? 0x16171a : 0xffffff); // the roof
    if (police && t >= 0.45 && t < 0.6) col.setHex(0x16171a); // the black upper body
    c.set([col.r, col.g, col.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
}

/** The instance colour that marks a burnt-out shell (linear ~0.003: below every paint). */
export const CHARRED = 0x0a0908;

/** Kenney's cars (Car Kit, CC0; journey/cars/kenney-cars.glb by web/scripts/convert-cc0.mjs), in Vehicle.model order from 4. */
export const KENNEY_CARS = ["sedan", "sedan-sports", "hatchback-sports", "suv", "suv-luxury", "taxi", "van", "delivery", "truck", "ambulance", "garbage-truck", "firetruck"];
/** One Kenney car from its node: the body, the wheels on their hubs (the right pair turned round in the file), the instanced
 *  geometry (all of it in place). Pure (given the node). */
export function kenneyParts(node: THREE.Object3D): Omit<CarModel, "material" | "textured"> | null {
  node.updateMatrixWorld(true);
  let body: THREE.BufferGeometry | null = null; const wheels: CarModel["wheels"] = [], placed: THREE.BufferGeometry[] = [];
  for (const o of node.children) {
    const m = o as THREE.Mesh; if (!m.isMesh) continue;
    if (/^body/.test(m.name)) { body = floatGeo(m); placed.push(body); }
    else if (/^wheel-/.test(m.name)) { wheels.push({ geo: floatGeo(m, new THREE.Matrix4().makeScale(m.scale.x, m.scale.y, m.scale.z)), hub: m.position.clone(), front: /^wheel-f/.test(m.name) }); placed.push(floatGeo(m)); }
  }
  if (!body || wheels.length !== 4) return null;
  if ((body as THREE.BufferGeometry).getAttribute("paint")) for (const g of [...placed.slice(1), ...wheels.map((w) => w.geo)]) g.setAttribute("paint", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count), 1)); // the wheels: no paint
  const instanced = mergeGeometries(placed)!; instanced.computeBoundingSphere();
  return { instanced, body, wheels };
}
/** Quaternius's cars (CarFBX, CC0; journey/cars/q-cars.glb), in Vehicle.model order from 16. */
export const Q_CARS = ["q-NormalCar1", "q-NormalCar2", "q-SportsCar", "q-SportsCar2", "q-SUV", "q-Taxi", "q-Cop"];
/** A converted car file's cars (by node name), on one material: Kenney's colour atlas, or Quaternius's palette (its flat
 *  colours as a row of texels, listed in the file). */
async function loadCarSet(file: string, names: string[], read?: Read): Promise<(CarModel | null)[]> {
  const root = await (read ? read(`journey/cars/${file}`).then(parseGlb) : loader.loadAsync(`journey/cars/${file}`).then((g) => g.scene)).catch((e) => { console.warn(`cars ${file} failed to load`, e); return null; });
  if (!root) return [];
  const pal = root.getObjectByName("palette")?.userData.palette as string[] | undefined;
  let tex: THREE.Texture | null = null;
  if (pal) { const d = new Uint8Array(pal.length * 4); pal.forEach((h, i) => { const c = new THREE.Color(h); d.set([c.r * 255, c.g * 255, c.b * 255, 255].map(Math.round), i * 4); }); tex = new THREE.DataTexture(d, pal.length, 1); tex.needsUpdate = true; }
  else if (typeof document !== "undefined") tex = new THREE.TextureLoader().load("journey/cars/kenney-colormap.png");
  if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; }
  // matte, stylised-realistic: a little metal in the paint, no gloss
  return names.map((name) => {
    const node = root.getObjectByName(name), p = node && kenneyParts(node); if (!p) return null;
    const m: CarModel = { ...p, material: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0.25 }), textured: true };
    return p.body.getAttribute("part") ? kenneyReal(m, !!p.body.getAttribute("paint")) : p.body.getAttribute("paint") ? kenneyPaint(m) : m;
  });
}

/** Kenney's cars made real by their materials (one material, one draw call: each vertex's part sets its look): the paint
 *  takes the instance's colour, muted, with a clearcoat on High; the glass dark, tinted and glossy; the tyres black rubber,
 *  the rims and chrome metal; the head and tail lamps lit; the trim matte black. The sky's environment lights it all. */
function kenneyReal(m: CarModel, paintable: boolean): CarModel {
  const P = { map: (m.material as THREE.MeshStandardMaterial).map, roughness: 0.5, metalness: 0.1 };
  const mat = isHigh(qualityNow) ? new THREE.MeshPhysicalMaterial({ ...P, clearcoat: 1, clearcoatRoughness: 0.12 }) : new THREE.MeshStandardMaterial(P);
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = "attribute float part;\nattribute float paint;\nvarying float vPart;\nvarying float vPaint;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvPart = part; vPaint = paint;");
    const is = (k: number) => `(abs(vPart - ${k}.0) < 0.5)`;
    sh.fragmentShader = "varying float vPart;\nvarying float vPaint;\n" + sh.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
  ${paintable ? "if (vPaint > 0.001) diffuseColor.rgb = vColor * vPaint * 0.85;" : ""}
  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.12 + vColor, 1.0 - step( 0.005, max( vColor.r, max( vColor.g, vColor.b ) ) ) );
#endif
  if ${is(2)} diffuseColor.rgb = vec3(0.012, 0.016, 0.02);
  if ${is(3)} diffuseColor.rgb = vec3(0.022);
  if ${is(4)} diffuseColor.rgb = vec3(0.3, 0.31, 0.33);
  if ${is(7)} diffuseColor.rgb = vec3(0.03);`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
  if ${is(1)} roughnessFactor = 0.32; if ${is(2)} roughnessFactor = 0.14; if ${is(3)} roughnessFactor = 0.92; if ${is(4)} roughnessFactor = 0.25; if ${is(7)} roughnessFactor = 0.7;`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
  if ${is(1)} metalnessFactor = 0.35; if ${is(2)} metalnessFactor = 0.25; if ${is(3)} metalnessFactor = 0.0; if ${is(4)} metalnessFactor = 0.95; if ${is(7)} metalnessFactor = 0.05;`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  if ${is(5)} totalEmissiveRadiance += vec3(1.6, 1.55, 1.35);
  if ${is(6)} totalEmissiveRadiance += vec3(1.4, 0.06, 0.04);`)
      .replace("#include <lights_physical_fragment>", `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
  material.clearcoat *= ${is(1)} ? 1.0 : 0.0;
#endif`);
  };
  mat.customProgramCacheKey = () => `kenney-real-${qualityNow}-${paintable}`;
  return { ...m, material: mat, paintable };
}

/** A Kenney car takes each instance's colour on its body paint: the vertices the converter marked (their "paint" is the
 *  panel's shade, 0 elsewhere); a burnt-out shell (CHARRED) goes dark all over. */
function kenneyPaint(m: CarModel): CarModel {
  const mat = m.material as THREE.MeshStandardMaterial;
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = "attribute float paint;\nvarying float vPaint;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvPaint = paint;");
    sh.fragmentShader = "varying float vPaint;\n" + sh.fragmentShader.replace("#include <color_fragment>", `
#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
  diffuseColor.rgb = mix( diffuseColor.rgb, vColor * vPaint, step( 0.001, vPaint ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.12 + vColor, 1.0 - step( 0.005, max( vColor.r, max( vColor.g, vColor.b ) ) ) );
#endif`);
  };
  mat.customProgramCacheKey = () => "kenney-paint";
  return { ...m, paintable: true };
}

/** Every car by Vehicle.model (see fleet.ts). The town's cars are ours (ch8-autos.ts: no kit has a car that isn't toy-like);
 *  the owner's truck and Kenney's four working lorries are models from files; a null keeps the procedural fallback. read:
 *  tests pass their own file reader. */
export async function loadCarModels(read?: Read): Promise<(CarModel | null)[]> {
  const own = {} as Record<(typeof AUTOS)[number], CarModel>; for (const n of AUTOS) { own[n] = makeCar(n); await new Promise((r) => setTimeout(r)); } // (one drawn at a time)
  const { sedan, coupe, hatch, suv, wagon, van, pickup, taxi, police } = own;
  const [t, lorries] = await Promise.all([loader.loadAsync("journey/cars/cybertruck.glb").then((g) => g.scene).catch((e) => { console.warn("car model cybertruck failed to load", e); return null; }), loadCarSet("kenney-cars.glb", ["delivery", "ambulance", "garbage-truck", "firetruck"], read)]);
  const pt = t && partsOf(t, ["position", "normal", "color"]), [delivery, ...rare] = [0, 1, 2, 3].map((k) => lorries[k] ?? van);
  return [
    sedan, hatch, pt ? { ...pt, material: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.3 }), textured: false } : null, police,
    sedan, coupe, hatch, suv, wagon, taxi, van, delivery, pickup, ...rare, // Kenney's places (KENNEY_CARS)
    sedan, hatch, coupe, coupe, suv, taxi, police, // Quaternius's (Q_CARS)
  ];
}

/** Splits a car geometry (non-indexed, nose -z, on y = 0) into the body and its four wheels, each wheel centred on its hub
 *  (so it can steer and spin): a triangle is a wheel's if it sits low, outboard and near an axle. Null if a wheel isn't found. */
export function splitWheels(g: THREE.BufferGeometry): { body: THREE.BufferGeometry; wheels: { geo: THREE.BufferGeometry; hub: THREE.Vector3; front: boolean }[] } | null {
  const src = g.index ? g.toNonIndexed() : g;
  src.computeBoundingBox();
  const b = src.boundingBox!, W = b.max.x - b.min.x, H = b.max.y - b.min.y, L = b.max.z - b.min.z;
  const names = ["position", "normal", "color"].filter((n) => src.getAttribute(n));
  const buckets: number[][] = [[], [], [], [], []]; // body, then wheels: front-left, front-right, rear-left, rear-right
  const p = src.getAttribute("position");
  for (let t = 0; t < p.count; t += 3) {
    const cx = (p.getX(t) + p.getX(t + 1) + p.getX(t + 2)) / 3, cy = (p.getY(t) + p.getY(t + 1) + p.getY(t + 2)) / 3, cz = (p.getZ(t) + p.getZ(t + 1) + p.getZ(t + 2)) / 3;
    const wheel = cy < b.min.y + 0.36 * H && Math.abs(cx) > 0.28 * W && Math.abs(cz) > 0.15 * L && Math.abs(cz) < 0.47 * L;
    buckets[wheel ? 1 + (cz < 0 ? 0 : 2) + (cx < 0 ? 0 : 1) : 0].push(t);
  }
  if (buckets.slice(1).some((k) => k.length < 6)) return null;
  const make = (tris: number[]) => {
    const out = new THREE.BufferGeometry();
    for (const n of names) {
      const a = src.getAttribute(n), arr = new Float32Array(tris.length * 9);
      tris.forEach((t, i) => { for (let v = 0; v < 3; v++) for (let c = 0; c < 3; c++) arr[i * 9 + v * 3 + c] = c === 0 ? a.getX(t + v) : c === 1 ? a.getY(t + v) : a.getZ(t + v); });
      out.setAttribute(n, new THREE.BufferAttribute(arr, 3));
    }
    return out;
  };
  const wheels = buckets.slice(1).map((tris, k) => {
    const geo = make(tris); geo.computeBoundingBox();
    const hub = geo.boundingBox!.getCenter(new THREE.Vector3()); geo.translate(-hub.x, -hub.y, -hub.z);
    return { geo, hub, front: k < 2 };
  });
  return { body: make(buckets[0]), wheels };
}
