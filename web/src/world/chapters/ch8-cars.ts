import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The owner's car models (journey/cars/): car-1 and car-2 (an unbranded low-poly pack) for the traffic, the parked cars and
// the police; the truck as a rare special. Each is merged into one geometry, turned to the game's axes (up +y, nose -z),
// scaled to its length and sat on the ground, and given vertex colours (white where the paint goes: the instance colour
// tints it). The converted files carry no UVs, so the pack's colour atlas can't be mapped: the colours come in bands by
// height (dark tyres and sills, paint, dark glass, painted roof). Re-export with TEXCOORD_0 to use the atlas instead.

export const SEDAN_LENGTH = 4.4, TRUCK_LENGTH = 5.7;
export const NOSE_X = 1; // the models' nose points along +x (flip to -1 if they drive backwards)
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/** One geometry from every mesh under root (world transforms applied); only position and normal kept. */
function mergeAll(root: THREE.Object3D, keep: (m: THREE.Mesh) => boolean = () => true): THREE.BufferGeometry {
  root.updateMatrixWorld(true);
  const parts: THREE.BufferGeometry[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !keep(m)) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", m.geometry.getAttribute("position").clone()); g.setAttribute("normal", m.geometry.getAttribute("normal").clone());
    if (m.geometry.index) g.setIndex(m.geometry.index.clone());
    g.applyMatrix4(m.matrixWorld);
    parts.push(g.index ? g.toNonIndexed() : g);
  });
  return mergeGeometries(parts)!;
}

/** Turns a model whose length is along x and up is `up` to the game's axes, scales it to `length` and stands it on y = 0. Pure. */
export function normalise(g: THREE.BufferGeometry, up: "y" | "z", length: number, nose = NOSE_X): THREE.BufferGeometry {
  if (up === "z") g.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2)); // z up -> y up
  g.applyMatrix4(new THREE.Matrix4().makeRotationY(nose > 0 ? Math.PI / 2 : -Math.PI / 2)); // nose +x (or -x) -> -z
  g.computeBoundingBox();
  const b = g.boundingBox!, size = b.getSize(new THREE.Vector3()), k = length / size.z;
  g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2).scale(k, k, k);
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

/** Vertex colours in bands by height (0..1 of the car's height): tyres and sills, the body, the glass, the roof. Police:
 *  a black and white livery (white doors, black above and below). Pure. */
export function bandColours(g: THREE.BufferGeometry, police = false): THREE.BufferGeometry {
  g.computeBoundingBox();
  const p = g.getAttribute("position"), h = g.boundingBox!.max.y || 1, c = new Float32Array(p.count * 3), col = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / h;
    if (t < 0.28) col.setHex(0x1b1c20); // tyres, sills
    else if (t < 0.6) col.setHex(police ? 0xffffff : 0xffffff); // the body: paint (the instance colour)
    else if (t < 0.86) col.setHex(0x222c35); // glass
    else col.setHex(police ? 0x16171a : 0xffffff); // the roof
    if (police && t >= 0.45 && t < 0.6) col.setHex(0x16171a); // the black upper body
    c.set([col.r, col.g, col.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
}

/** Loads car-1, car-2, the truck and builds the police car (from car-1); null for any that fails (the fallback stays). */
export async function loadCarModels(): Promise<(THREE.BufferGeometry | null)[]> {
  const load = (f: string) => loader.loadAsync(`journey/cars/${f}.glb`).then((g) => g.scene).catch((e) => { console.warn(`car model ${f} failed to load`, e); return null; });
  const [a, b, t] = await Promise.all([load("car-1"), load("car-2"), load("cybertruck")]);
  const sedan = (r: THREE.Object3D | null, police = false) => (r ? bandColours(normalise(mergeAll(r), "z", SEDAN_LENGTH), police) : null);
  let truck: THREE.BufferGeometry | null = null;
  if (t) { // its body only (the wheels' node is broken in the file): steel grey, with our own wheels
    const body = normalise(mergeAll(t, (m) => !/WBL/i.test(m.name) && !/005/.test(([] as THREE.Material[]).concat(m.material)[0]?.name ?? "")), "y", TRUCK_LENGTH);
    const n = body.getAttribute("position").count, c = new Float32Array(n * 3).fill(0.72); body.setAttribute("color", new THREE.BufferAttribute(c, 3));
    const wheels = [[-0.85, -1.85], [0.85, -1.85], [-0.85, 1.85], [0.85, 1.85]].map(([x, z]) => { const w = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 14).rotateZ(Math.PI / 2).translate(x, 0.42, z).toNonIndexed(); w.deleteAttribute("uv"); w.setAttribute("color", new THREE.BufferAttribute(new Float32Array(w.getAttribute("position").count * 3).fill(0.08), 3)); return w; });
    body.deleteAttribute("uv");
    truck = mergeGeometries([body, ...wheels]);
  }
  return [sedan(a), sedan(b), truck, sedan(a, true)];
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
