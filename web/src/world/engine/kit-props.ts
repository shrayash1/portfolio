import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { parseGlb, floatGeo, HOUSE_DIMS, fit, type Read, type PropModel, type HouseModel } from "../chapters/ch8-kits";
import { put, tint } from "./build";

// Kenney's props (journey/props/props.glb: fences, planters, the box, furniture-kit seating), his suburban houses
// (journey/kenney-buildings.glb) and his cars, for the sets that are built without waiting (Ch.7's goodbyes): a piece goes
// into a vertex-coloured bucket like the rest of the set, so it costs no extra draw call. They start loading with the page.

type Geos<K extends string> = Partial<Record<K, THREE.BufferGeometry>>;
const fetchRead: Read = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.arrayBuffer(); });
const flat = (c: THREE.Object3D) => { const g = floatGeo(c as THREE.Mesh); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count * 2), 2)); return g; }; // (a uv like the buckets' other pieces)
let props: Geos<PropModel> | null = null, houses: Geos<HouseModel> | null = null;
export function loadProps(read: Read = fetchRead): Promise<void> {
  const one = <K extends string>(f: string): Promise<Geos<K> | null> => read(f).then(parseGlb).then((r) => { const o: Geos<K> = {}; for (const c of r.children) if ((c as THREE.Mesh).isMesh) o[c.name as K] = flat(c); return o; }).catch((e) => { console.warn(`${f} failed to load`, e); return null; });
  return Promise.all([one<PropModel>("journey/props/props.glb"), one<HouseModel>("journey/kenney-buildings.glb")]).then(([p, h]) => { props = p; houses = h; });
}
export const propsNow = () => props;
if (typeof fetch === "function" && typeof location !== "undefined" && /^https?:/.test(location.protocol)) void loadProps();

/** A prop at (x, y, z), turned ry, scaled s (Kenney's units are small: ~x4 is a metre-scale fence), into a bucket. False if the kit isn't in. */
export function prop(key: string, name: PropModel, x: number, z: number, ry = 0, y = 0, s = 1): boolean {
  const g = props?.[name]; if (!g) return false;
  put(key, g, x, y, z, ry, 0, 0, s, s, s); return true;
}
/** Kenney's curved street lamp at street size (4.3 m, steel), its arm reaching toward -x for side +1 and +x for side -1: the chapter keeps its own glowing bulb at lampHead(). False if the kit isn't in. */
export function lampPost(key: string, x: number, z: number, side: number, color?: number): boolean { const g = props?.["light-curved"]; if (!g) return false; put(key, color == null ? g : tint(g, color), x, 0, z, side * Math.PI / 2, 0, 0, 5, 6.4, 5); return true; }
/** Where lampPost's lamp head hangs (x, y offsets from the post; the bulb sits there). */
export const lampHead = (side: number): [number, number] => [-side * 0.75, 4.1];
/** Kenney's bench at street size (1.3 m long along its local x), turned ry. False if the kit isn't in. */
export function benchProp(key: string, x: number, z: number, ry: number, color?: number): boolean { const g = props?.bench; if (!g) return false; put(key, color == null ? g : tint(g, color), x, 0, z, ry, 0, 0, 3.2, 2, 2.4); return true; }
/** A suburban house fitted to a footprint (len across the front, depth), its front toward +z before ry. False if the kit isn't in. */
export function house(key: string, name: HouseModel, x: number, z: number, ry: number, len: number, depth: number): boolean {
  const g = houses?.[name]; if (!g) return false;
  const f = fit(HOUSE_DIMS[name], len, depth); put(key, g, x, 0, z, ry, 0, 0, f.sx, f.sy, f.sz); return true;
}

/** One of Kenney's cars (a node of cars/kenney-cars.glb: "taxi", "sedan"...) as a ready object, nose -z, sized to `length` m, standing on y 0. */
export async function kenneyCar(name: string, length = 4.4): Promise<THREE.Object3D> {
  const [gltf, tex] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("journey/cars/kenney-cars.glb"), new THREE.TextureLoader().loadAsync("journey/cars/kenney-colormap.png")]);
  tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  const node = gltf.scene.getObjectByName(name); if (!node) throw new Error(`no car ${name}`);
  const car = node.clone(true), mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0.25 });
  car.traverse((o) => { if ((o as THREE.Mesh).isMesh) { (o as THREE.Mesh).material = mat; o.castShadow = true; } });
  const box = new THREE.Box3().setFromObject(car), k = length / Math.max(box.max.z - box.min.z, 1e-3);
  car.scale.multiplyScalar(k); car.position.y -= box.min.y * k;
  const wrap = new THREE.Group(); wrap.add(car); return wrap;
}

/** A thrown terracotta pot, 0.42 m high (code-made: no kit has one). */
export const POT = new THREE.LatheGeometry([[0, 0], [0.17, 0], [0.19, 0.03], [0.25, 0.34], [0.29, 0.36], [0.29, 0.42], [0.25, 0.42], [0.24, 0.37], [0, 0.36]].map(([r, y]) => new THREE.Vector2(r, y)), 16);
