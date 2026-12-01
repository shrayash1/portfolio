// One-off converter (run with node from web/): the owner's jumbo jet (free3d.com "747-400", the owner checked the page and
// may use it) -> public/journey/plane/jumbo.glb for Ch.7, in the procedural airliner()'s frame: local +x forward, wheels
// at y 0, the same 39.8 m long (x -21.5 .. 18.3), centred across. Our own paint, as vertex colours: plain white, a neutral
// grey-blue stripe, dark windows, silver wings; no livery, no name, no logo (its textures are not used). Simplified to
// ~1/10 of its triangles. node scripts/convert-jumbo.mjs "E:/Downloads/10-747-400/747-400/747-400.obj"
import fs from "node:fs";
const THREE = await import("three");
const { mergeVertices } = await import("three/examples/jsm/utils/BufferGeometryUtils.js");
const { MeshoptSimplifier } = await import("meshoptimizer");
await MeshoptSimplifier.ready;
const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
globalThis.self = globalThis; globalThis.window = globalThis; globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); }); } };

const PAINT = { plane: 0xf2f2f0, bleu: 0x5a6b7d, windows: 0x1b1d24, wing_silver: 0xc9ccd0 };
const src = fs.readFileSync(process.argv[2], "utf8").split("\n"), V = [];
let mat = "plane", skip = false; const pos = [], col = [];
for (const line of src) {
  if (line.startsWith("v ")) { const [, x, y, z] = line.trim().split(/\s+/); V.push([+x, +y, +z]); }
  else if (line.startsWith("o ")) skip = /sky/i.test(line);
  else if (line.startsWith("usemtl ")) { mat = line.slice(7).trim(); skip = skip || /sky/i.test(mat); }
  else if (line.startsWith("f ") && !skip) {
    const ids = line.trim().split(/\s+/).slice(1).map((t) => { const i = parseInt(t.split("/")[0], 10); return i < 0 ? V.length + i : i - 1; });
    const c = new THREE.Color(PAINT[mat] ?? PAINT.plane);
    for (let k = 1; k + 1 < ids.length; k++) for (const i of [ids[0], ids[k], ids[k + 1]]) { pos.push(...V[i]); col.push(c.r, c.g, c.b); }
  }
}
let g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
g = mergeVertices(g, 1e-4);
console.log("source tris", g.index.count / 3, "verts", g.getAttribute("position").count);
// the frame: length = the longest axis; up = the axis whose top reaches furthest from the middle (the tail fin); the nose =
// the end away from the fin's top
g.computeBoundingBox(); let b = g.boundingBox; const size = b.getSize(new THREE.Vector3()).toArray(), mid = b.getCenter(new THREE.Vector3()).toArray();
const L = size.indexOf(Math.max(...size)), others = [0, 1, 2].filter((k) => k !== L), U = others.reduce((a, k) => (size[k] < size[a] ? k : a)), Wd = others.find((k) => k !== U);
const p = g.getAttribute("position"); let top = -Infinity, low = Infinity, topAt = 0;
for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)]; if (v[U] > top) { top = v[U]; topAt = v[L]; } low = Math.min(low, v[U]); }
const upSign = top - mid[U] > mid[U] - low ? 1 : -1, noseSign = topAt > mid[L] ? -1 : 1;
for (const s of [1, -1]) { const e = new Array(16).fill(0); e[15] = 1; e[U * 4 + 1] = upSign; e[L * 4 + 0] = noseSign; e[Wd * 4 + 2] = s; const m = new THREE.Matrix4().fromArray(e); if (m.determinant() > 0) { g.applyMatrix4(m); break; } }
g.rotateX(Math.PI); // (checked in the browser: the fin test came out upside down for this model)
g.computeBoundingBox(); b = g.boundingBox; const k = 39.8 / (b.max.x - b.min.x), c = b.getCenter(new THREE.Vector3());
g.applyMatrix4(new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-b.max.x, -b.min.y, -c.z))).translate(18.3, 0, 0);
// simplified
const [idx] = MeshoptSimplifier.simplify(Uint32Array.from(g.index.array), g.getAttribute("position").array, 3, Math.floor(g.index.count * 0.1 / 3) * 3, 0.006);
{ // only the vertices still used, renumbered; then smooth normals (shared vertices: a small file)
  const [remap, n] = MeshoptSimplifier.compactMesh(idx), out = new THREE.BufferGeometry();
  for (const name of ["position", "color"]) { const a = g.getAttribute(name), arr = new Float32Array(n * 3); for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) for (let c = 0; c < 3; c++) arr[remap[i] * 3 + c] = a.array[i * 3 + c]; out.setAttribute(name, new THREE.BufferAttribute(arr, 3)); }
  out.setIndex(new THREE.BufferAttribute(idx, 1)); out.computeVertexNormals(); g = out; console.log("verts", n);
}
console.log("tris", g.index.count / 3, "size", new THREE.Box3().setFromBufferAttribute(g.getAttribute("position")).getSize(new THREE.Vector3()).toArray().map((v) => v.toFixed(1)).join(" x "));
const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true })); mesh.name = "jumbo";
const glb = await new GLTFExporter().parseAsync(mesh, { binary: true });
fs.mkdirSync("public/journey/plane", { recursive: true }); fs.writeFileSync("public/journey/plane/jumbo.glb", Buffer.from(glb));
console.log("jumbo.glb", (glb.byteLength / 1024).toFixed(0), "KB");
