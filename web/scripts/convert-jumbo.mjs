// One-off converter (run with node from web/): the owner's jumbo jet (free3d.com "747-400", the owner checked the page and
// may use it) -> public/journey/plane/jumbo.glb for Ch.7, in the procedural airliner()'s frame: local +x forward (the
// nose), y up, wheels at y 0, 39.8 m long (x -21.5 .. 18.3), centred across. The source sits turned ~148° in its own
// ground plane, so the fuselage's line is found from the model itself: the cockpit windows' centre (the nose) and the fin's
// top (the tail), turned onto +x. Our own paint is a texture drawn in the game (ch7-scene.ts jetTexture): this writes UVs
// for it (a side view for the body and the fin, a top view for the wings), a colour per vertex that darkens the cockpit
// windows and the engines' intakes, and the landmarks the painter needs (extras). No livery, name or logo; the model's
// own textures are not used. Simplified to ~1/10 of its triangles.
//   node scripts/convert-jumbo.mjs "E:/Downloads/10-747-400/747-400/747-400.obj"
import fs from "node:fs";
const THREE = await import("three");
const { mergeVertices } = await import("three/examples/jsm/utils/BufferGeometryUtils.js");
const { MeshoptSimplifier } = await import("meshoptimizer");
await MeshoptSimplifier.ready;
const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
globalThis.self = globalThis; globalThis.window = globalThis; globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); }); } };

const PART = { plane: 0, bleu: 0, windows: 1, wing_silver: 2 }; // body (side view), cockpit glass (side view, dark), wing (top view)
const src = fs.readFileSync(process.argv[2], "utf8").split("\n"), V = [];
let mat = "plane", skip = false; const pos = [], part = [], win = [];
let top = [0, -Infinity, 0];
for (const line of src) {
  if (line.startsWith("v ")) { const [, x, y, z] = line.trim().split(/\s+/); V.push([+x, +y, +z]); }
  else if (line.startsWith("o ")) skip = /sky/i.test(line);
  else if (line.startsWith("usemtl ")) { mat = line.slice(7).trim(); skip = skip || /sky/i.test(mat); }
  else if (line.startsWith("f ") && !skip) {
    const ids = line.trim().split(/\s+/).slice(1).map((t) => { const i = parseInt(t.split("/")[0], 10); return i < 0 ? V.length + i : i - 1; });
    for (let k = 1; k + 1 < ids.length; k++) for (const i of [ids[0], ids[k], ids[k + 1]]) {
      const v = V[i]; pos.push(...v); part.push(PART[mat] ?? 0, 0, 0);
      if (mat === "windows") win.push(v); if (v[1] > top[1]) top = v;
    }
  }
}
// the fuselage's line: from the fin's top (the tail) to the cockpit (the nose), in the ground plane; turned onto +x
const nose = win.reduce((s, v) => [s[0] + v[0] / win.length, s[1] + v[1] / win.length, s[2] + v[2] / win.length], [0, 0, 0]);
const ang = Math.atan2(nose[2] - top[2], nose[0] - top[0]);
console.log("the source's fuselage line is turned", ((ang * 180) / Math.PI).toFixed(1), "deg");
let g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(part, 3));
g.translate(-nose[0], 0, -nose[2]); g.rotateY(ang); // (rotateY(a) turns +x toward -z: the line at angle a in x-z goes onto +x)
g = mergeVertices(g, 1e-4);
g.computeBoundingBox(); let b = g.boundingBox;
const k = 39.8 / (b.max.x - b.min.x);
g.applyMatrix4(new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-b.max.x, -b.min.y, -(b.min.z + b.max.z) / 2))).translate(18.3, 0, 0);
// simplified
const [idx] = MeshoptSimplifier.simplify(Uint32Array.from(g.index.array), g.getAttribute("position").array, 3, Math.floor(g.index.count * 0.1 / 3) * 3, 0.006);
{ // only the vertices still used, renumbered; then smooth normals
  const [remap, n] = MeshoptSimplifier.compactMesh(idx), out = new THREE.BufferGeometry();
  for (const name of ["position", "color"]) { const a = g.getAttribute(name), arr = new Float32Array(n * 3); for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) for (let c = 0; c < 3; c++) arr[remap[i] * 3 + c] = a.array[i * 3 + c]; out.setAttribute(name, new THREE.BufferAttribute(arr, 3)); }
  out.setIndex(new THREE.BufferAttribute(idx, 1)); out.computeVertexNormals(); g = out;
}
g.computeBoundingBox(); b = g.boundingBox;
// landmarks for the painter: the fuselage's section in the middle (its top and belly), where the fin rises, the extents
const p = g.getAttribute("position"), nrm = g.getAttribute("normal"), prt = g.getAttribute("color");
let ftop = -Infinity, fbot = Infinity, finX = -Infinity, frad = 0;
for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (Math.abs(x) < 4 && Math.abs(z) < 0.6 && prt.getX(i) === 0) { ftop = Math.max(ftop, y); fbot = Math.min(fbot, y); } }
for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (Math.abs(z) < 0.5 && y > ftop + 1.0) finX = Math.max(finX, x); if (Math.abs(x) < 4 && prt.getX(i) === 0 && y > (ftop + fbot) / 2 - 0.2 && y < (ftop + fbot) / 2 + 0.2) frad = Math.max(frad, Math.abs(z)); }
frad = (ftop - fbot) / 2; // (round: the half-height; the mid-height sweep above caught the wing roots)
const L = { x0: b.min.x, x1: b.max.x, y1: b.max.y, z1: Math.max(-b.min.z, b.max.z), ftop, fbot, finX, frad };
console.log("landmarks", Object.fromEntries(Object.entries(L).map(([a, v]) => [a, +v.toFixed(2)])));
// UVs: the body and the fin from the side (u along, v up: the texture's top half), the wings from above (its bottom half)
const uv = new Float32Array(p.count * 2), col = new Float32Array(p.count * 3);
for (let i = 0; i < p.count; i++) {
  const x = p.getX(i), y = p.getY(i), z = p.getZ(i), wing = prt.getX(i) === 2 || (Math.abs(nrm.getY(i)) > 0.75 && Math.abs(z) > L.frad * 1.2); // (the tailplanes too: from above)
  uv[i * 2] = (x - L.x0) / (L.x1 - L.x0);
  uv[i * 2 + 1] = wing ? 0.5 * (z + L.z1) / (2 * L.z1) : 0.5 + 0.5 * (y / L.y1);
  // dark: the cockpit glass; an engine's intake (a face looking forward, off the fuselage, below the wing)
  const dark = prt.getX(i) === 1 || (nrm.getX(i) > 0.8 && Math.abs(z) > L.frad * 1.6 && y < L.ftop - 0.3);
  col.set(dark ? [0.12, 0.13, 0.15] : [1, 1, 1], i * 3);
}
g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
console.log("tris", g.index.count / 3, "size", b.getSize(new THREE.Vector3()).toArray().map((v) => v.toFixed(1)).join(" x "));
const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true })); mesh.name = "jumbo"; mesh.userData = { landmarks: L };
const glb = await new GLTFExporter().parseAsync(mesh, { binary: true });
fs.mkdirSync("public/journey/plane", { recursive: true }); fs.writeFileSync("public/journey/plane/jumbo.glb", Buffer.from(glb));
console.log("jumbo.glb", (glb.byteLength / 1024).toFixed(0), "KB");
