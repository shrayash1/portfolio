import * as THREE from "three";
import { put, tint } from "./build";
import { placeNature, type NatureSet, type Plant } from "./kit-nature";
import { qualityNow } from "./renderer";
import { fineLeaves, leafCrown, leafMat } from "./surface";

// While on (a chapter loaded the CC0 nature kit), broadleaf() records the kit's tree instead of building its own (it makes
// the same random draws, so the rest of the layout keeps its numbers); the flush places them instanced, one set of meshes
// per area ("key@area"), so each area is still culled on its own.
let kit: { set: NatureSet; list: (Plant & { area: string })[] } | null = null;
export function kitTreesOn(set: NatureSet | null) { kit = set ? { set, list: [] } : null; }
export function kitTreesFlush(parent: THREE.Object3D): THREE.InstancedMesh[] {
  const k = kit; kit = null; if (!k) return [];
  const areas = new Map<string, Plant[]>(); for (const p of k.list) (areas.get(p.area) ?? areas.set(p.area, []).get(p.area)!).push(p);
  return [...areas.values()].flatMap((l) => placeNature(parent, k.set, l));
}

// Outdoor scenery made of vertex-coloured geometry (one draw call per bucket): heightfield terrain, a mountain range,
// broad-leaf trees. Everything is deterministic (seeded), so a chapter looks the same every visit.

/** Smooth value in 0..1 from a few crossed sine waves: cheap, seeded, no lattice artefacts at this scale. */
export const wave = (x: number, z: number, seed: number) =>
  0.5 + 0.22 * Math.sin(x * 0.071 + seed) * Math.cos(z * 0.053 - seed * 1.3) + 0.18 * Math.sin((x + z) * 0.031 + seed * 2.1) + 0.1 * Math.sin(x * 0.19 - z * 0.17 + seed * 0.7);

/** Height at (x, z) of hills that leave a flat cut `flat` m either side of the road and reach full height `rise` m out. */
export function roadCut(road: THREE.Curve<THREE.Vector3>, o: { flat: number; rise: number; height: number; seed: number }) {
  const pts = road.getSpacedPoints(240);
  return (x: number, z: number) => {
    let d2 = Infinity;
    for (const p of pts) { const dx = p.x - x, dz = p.z - z, q = dx * dx + dz * dz; if (q < d2) d2 = q; }
    const d = Math.sqrt(d2);
    return THREE.MathUtils.smoothstep(d, o.flat, o.rise) * o.height * (0.75 + 0.5 * wave(x, z, o.seed)) + THREE.MathUtils.smoothstep(d, o.rise, o.rise * 3) * 10 * wave(z, x, o.seed + 3) - 0.08;
  };
}

/** A w × d heightfield centred on (cx, cz), coloured per vertex by height and slope (steep = rock). */
export function heightfield(cx: number, cz: number, w: number, d: number, sx: number, sz: number, h: (x: number, z: number) => number, color: (y: number, steep: number, x: number, z: number) => number) {
  const g = new THREE.PlaneGeometry(w, d, sx, sz); g.rotateX(-Math.PI / 2);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i) + cx, p.getZ(i) + cz));
  g.computeVertexNormals();
  const n = g.getAttribute("normal"), col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { c.setHex(color(p.getY(i), 1 - n.getY(i), p.getX(i) + cx, p.getZ(i) + cz)); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.translate(cx, 0, cz);
  return g;
}

const lerpHex = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), THREE.MathUtils.clamp(t, 0, 1)).getHex();
/** Grass that turns to rock on steep cuts, with some patchiness. */
export const grassRock = (seed: number) => (y: number, steep: number, x: number, z: number) =>
  lerpHex(lerpHex(0x4d7a3a, 0x7a9a4a, wave(x * 2, z * 2, seed)), lerpHex(0x6e665c, 0x8a8174, wave(z, x, seed)), THREE.MathUtils.smoothstep(steep, 0.28, 0.5) + (y > 22 ? 0.2 : 0));

/** A snowy range: ridged peaks along x, falling away toward its front edge; rock below, snow on the tops. */
export function mountainRange(cx: number, cz: number, w: number, d: number, peak: number, seed: number, step = 12) {
  const ridge = (x: number) => {
    let v = 0;
    for (const [f, a] of [[0.004, 1], [0.011, 0.5], [0.027, 0.22]]) v += a * (1 - Math.abs(Math.sin(x * f + seed * a * 7)));
    return v / 1.72;
  };
  return heightfield(cx, cz, w, d, Math.round(w / step), 24, (x, z) => {
    const across = 1 - Math.abs((z - cz) / (d / 2)); // 0 at the front and back edges, 1 on the crest line
    return peak * ridge(x) ** 1.6 * THREE.MathUtils.smoothstep(across, 0, 0.75) * (0.85 + 0.3 * wave(x, z, seed)) - 6;
  }, (y, steep, x, z) => (y > peak * (0.42 + 0.12 * wave(x, z, seed + 5)) - steep * peak * 0.25 ? 0xeef1f8 : lerpHex(0x6d6a86, 0x8d86ad, wave(x, z, seed))));
}

// one canopy blob: an icosahedron with sphere normals (soft shading) and its surface pushed in and out a little
let blobGeo: THREE.BufferGeometry | null = null;
function blob() {
  if (blobGeo) return blobGeo;
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.getAttribute("position"), n = g.getAttribute("normal"), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); n.setXYZ(i, v.x, v.y, v.z);
    v.multiplyScalar(1 + 0.14 * Math.sin(3.1 * v.x + 1.7 * v.y) * Math.cos(2.3 * v.z + 0.5));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return (blobGeo = g);
}
const TRUNK = new THREE.CylinderGeometry(0.55, 1, 1, 8, 1); // tapered: the radii are scaled per tree

/** A broad-leaf tree (trunk, two limbs, a cluster of squashed leafy blobs in varied greens) into the vertex-coloured bucket `key`. */
export function broadleaf(key: string, x: number, y: number, z: number, s: number, rnd: () => number) {
  const h = (2.6 + rnd() * 1.2) * s, r = 0.2 * s;
  if (kit) kit.list.push({ kind: "tree", x, y, z, s: 0.5 * s * (h / s / 3.2), ry: x * 1.3 + z, area: key.split("@")[1] ?? "" }); // the kit's tree (9.4 m) to this one's height
  else put(key, tint(TRUNK, 0x4a3426), x, y + h / 2, z, 0, 0, 0, r, h, r);
  for (const a of [rnd() * 6, rnd() * 6]) // limbs lean out toward (-cos a, sin a): tilted about z, then turned by a
    if (!kit) put(key, tint(TRUNK, 0x4a3426), x - Math.cos(a) * 0.3 * s, y + h * 0.8, z + Math.sin(a) * 0.3 * s, a, 0, 0.75, r * 0.5, h * 0.45, r * 0.5);
  const n = 5 + Math.floor(rnd() * 3), greens = [0x3f6b34, 0x4d7d3b, 0x5b8a40, 0x6a9446, 0x47733a];
  for (let k = 0; k < n; k++) { // (the same draws in the same order either way)
    const a = (k / n) * Math.PI * 2 + rnd(), out = k === 0 ? 0 : (0.7 + rnd() * 0.6) * s, br = (1.0 + rnd() * 0.6) * s * (k === 0 ? 1.25 : 1);
    const c = greens[Math.floor(rnd() * greens.length)], yy = y + h + (k === 0 ? 0.9 : 0.3 + rnd() * 0.9) * s, ry = rnd() * 6;
    if (!kit) put(key, tint(blob(), c), x + Math.sin(a) * out, yy, z + Math.cos(a) * out, ry, 0, 0, br, br * 0.78, br);
  }
  return kit ? h : 0; // the trunk's height when it is the kit's tree: a chapter can lay a fuller crown over it
}

let sheet: THREE.Texture | null = null;
/** A forest seen from a little way off: the nature kit's own trees (five broad-leaf, a pine from two sides, a bush), photographed once into journey/nature/forest.webp (4 x 2)
 *  and put up as cards that turn to the camera, so a hill can hold thousands of them. `spots`: x, y of the ground, z, the crown's radius; under 1.3 m it is a bush; `pines`: how many in a hundred. */
export function forest(parent: THREE.Object3D, spots: [number, number, number, number][], tones: number[], pines = 0) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, alphaTest: 0.42 });
  if (typeof document !== "undefined") { if (!sheet) { sheet = new THREE.TextureLoader().load("journey/nature/forest.webp"); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 4; } mat.map = sheet; }
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("void main() {", "attribute float cell;\nvoid main() {\n  vec3 toCam = cameraPosition - (modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xyz; toCam.y = 0.; toCam = normalize(toCam); vec3 across = vec3(toCam.z, 0., -toCam.x);")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\n  vMapUv = (vec2(mod(cell, 4.), 1. - floor(cell / 4.)) + uv * vec2(.992, .96) + vec2(.004, 0.)) / vec2(4., 2.);")
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = normalize(across * position.x * 2.2 + vec3(0., position.y * 1.9 - .75, 0.) + toCam * .55);") // (lit as a round crown)
      .replace("#include <begin_vertex>", "vec3 transformed = across * position.x + vec3(0., position.y, 0.);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "vec4 tree = texture2D(map, vMapUv); vec2 lx = dFdx(vMapUv) * vec2(textureSize(map, 0)), ly = dFdy(vMapUv) * vec2(textureSize(map, 0));\n  float leafy = 1. - smoothstep(.02, .12, tree.r - tree.b); tree.a *= 1. + .3 * max(0., .5 * log2(max(dot(lx, lx), dot(ly, ly)) + 1e-6)); diffuseColor = vec4(tree.rgb * mix(vec3(.55), vColor * 4.2, leafy), tree.a);").replace("#include <color_fragment>", "")
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n  material.specularColor = vec3(0.); material.specularF90 = 0.;"); // (no sheen: leaves edge-on to the sky went grey)
  };
  mat.customProgramCacheKey = () => "forest";
  const cut = qualityNow === "lite" ? 1 : 2, geo = new THREE.PlaneGeometry(1, 0.96, cut, cut).translate(0, 0.48, 0) /* (short of the cell's top: small pictures bleed into the row above) */, cell = new Float32Array(spots.length), m = new THREE.InstancedMesh(geo, mat, spots.length), m4 = new THREE.Matrix4(), col = new THREE.Color(), s = new THREE.Vector3();
  spots.forEach(([x, y, z, r], i) => {
    const bush = r < 1.3, pine = !bush && (i * 37) % 100 < pines, h = bush ? r * 2.9 : r * (pine ? 2.9 : 2.7) * (0.85 + 0.3 * Math.abs(Math.sin(i * 1.9))), wide = bush ? 1.1 : pine ? 0.85 : 1.32;
    cell[i] = bush ? 7 : pine ? 5 + (i % 2) : [0, 1, 0, 4, 2, 1, 0, 3][i % 8];
    m.setMatrixAt(i, m4.makeScale(...s.set(h * wide, h, h * wide).toArray()).setPosition(x, y - (bush ? 0.1 : 0.2) * h, z)); // (in among each other the trunks hardly show)
    m.setColorAt(i, col.setHex(pine ? 0x35552f : tones[i % tones.length]).multiplyScalar((pine ? 0.7 : bush ? 0.42 : 0.85) + (bush ? 0.15 : 0.35) * Math.abs(Math.sin(i * 4.7))));
  });
  geo.setAttribute("cell", new THREE.InstancedBufferAttribute(cell, 1)); m.name = "forest"; m.renderOrder = 0.5; /* after the walls that hide it: leaves are dear */ m.computeBoundingSphere(); parent.add(m); return m;
}

