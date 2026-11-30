import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The owner's car models (journey/cars/, made by web/scripts/convert-cars.mjs from the FBX files): car-1 and car-2 (an
// unbranded low-poly pack, UV-mapped to its colour atlas car-texture-1/2.png) for the traffic, the parked cars and the
// police; the truck (flat-coloured parts as vertex colours) as a rare special. Each GLB is already in the game's frame:
// up +y, nose -z, ~4.4 m (the truck 5.7 m), wheels on y = 0; a "body" mesh and four "wheel-xx" meshes on their hubs.

export const SEDAN_LENGTH = 4.4, TRUCK_LENGTH = 5.7;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/** A loaded car: one geometry for the instanced traffic (body and wheels together), the body and wheels apart (the car you
 *  drive: its wheels steer and spin), its material, and whether paint tints it (the atlas cars: yes, lightly). */
export type CarModel = { instanced: THREE.BufferGeometry; body: THREE.BufferGeometry; wheels: { geo: THREE.BufferGeometry; hub: THREE.Vector3; front: boolean }[]; material: THREE.Material; textured: boolean; paintable?: boolean };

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

/** Lets an atlas car take each instance's colour on its body paint only (the texels matching `ref`, sRGB 0-255): glass,
 *  lights, chrome and tyres keep the atlas's own colours. */
export function paintable(m: CarModel | null, ref: [number, number, number]): CarModel | null {
  if (!m) return m;
  const mat = m.material as THREE.MeshStandardMaterial, lin = new THREE.Color().setRGB(ref[0] / 255, ref[1] / 255, ref[2] / 255, THREE.SRGBColorSpace);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.paintRef = { value: lin };
    sh.fragmentShader = "uniform vec3 paintRef;\n" + sh.fragmentShader.replace("#include <color_fragment>", `
#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
  #ifdef USE_MAP
    float paintMask = 1.0 - smoothstep( 0.02, 0.06, distance( sampledDiffuseColor.rgb, paintRef ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vColor, paintMask );
    // CHARRED (near black, darker than any paint): a burnt-out shell, the whole car scorched
    diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.12 + vColor, 1.0 - step( 0.005, max( vColor.r, max( vColor.g, vColor.b ) ) ) );
  #else
    diffuseColor.rgb *= vColor;
  #endif
#endif`);
  };
  mat.customProgramCacheKey = () => `paint-${ref.join(",")}`;
  return { ...m, paintable: true };
}

/** car-1, car-2, the truck and the police car (car-1's shape in a black and white livery); null for any that fails. */
export async function loadCarModels(): Promise<(CarModel | null)[]> {
  const load = (f: string) => loader.loadAsync(`journey/cars/${f}.glb`).then((g) => g.scene).catch((e) => { console.warn(`car model ${f} failed to load`, e); return null; });
  // car-1's atlas glazes its windows orange: they become dark glass (so only the paint takes a colour)
  const glaze = (t: THREE.Texture) => { const img = t.image as HTMLImageElement | undefined, cv = typeof document !== "undefined" ? document.createElement("canvas") : null, g = cv?.getContext("2d"); if (!img || !cv || !g) return; cv.width = img.width; cv.height = img.height; g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, cv.width, cv.height); for (let i = 0; i < d.data.length; i += 4) { if (d.data[i] === 255 && d.data[i + 1] === 101 && d.data[i + 2] === 50) { d.data[i] = 34; d.data[i + 1] = 44; d.data[i + 2] = 54; } } g.putImageData(d, 0, 0); t.image = cv; t.needsUpdate = true; };
  const atlas = (n: number) => { const t = new THREE.TextureLoader().load(`journey/cars/car-texture-${n}.png`, n === 1 ? glaze : undefined); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; }; // a palette atlas: nearest keeps its colours clean
  const [a, b, t] = await Promise.all([load("car-1"), load("car-2"), load("cybertruck")]);
  const textured = (r: THREE.Object3D | null, n: number): CarModel | null => { const p = r && partsOf(r, ["position", "normal", "uv"]); return p ? { ...p, material: new THREE.MeshStandardMaterial({ map: atlas(n), roughness: 0.5, metalness: 0.2 }), textured: true } : null; };
  const pa = a && partsOf(a, ["position", "normal"]), pt = t && partsOf(t, ["position", "normal", "color"]);
  const colours = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.3 });
  return [
    paintable(textured(a, 1), [70, 86, 85]), textured(b, 2), // car-1: the traffic (its paint takes each car's colour); car-2 is a police cruiser (a light bar on the roof): police only
    pt ? { ...pt, material: colours, textured: false } : null,
    textured(b, 2) ?? (pa ? { ...pa, instanced: bandColours(pa.instanced, true), body: bandColours(pa.body, true), material: colours, textured: false } : null), // police: car-2 as it comes (white, black, its light bar)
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
