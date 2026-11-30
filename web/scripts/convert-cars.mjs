// One-off converter (run with node from web/): the owner's car FBX files -> clean GLBs in public/journey/cars/.
//   node scripts/convert-cars.mjs "<folder with car_1.fbx, car_2.fbx>" "<cybertruck .fbx>"
// Each car comes out in the game's frame: up +y, nose toward -z, scaled to its length, wheels on y = 0, centred. The body
// and the four wheels stay separate meshes (each wheel's node on its hub, so it can steer and spin).
// - car-1, car-2: one material each, UV-mapped to the pack's colour atlas (car-texture-1/2.png), so the UVs are kept.
// - the truck: several flat-coloured materials (body, glass, lights, tyres); they become vertex colours.
// Why: the first conversion merged everything into one mesh, dropped the UVs and kept the FBX's -90° X node rotation,
// so the cars rendered on their side.
import fs from "node:fs";
globalThis.self = globalThis; globalThis.window = globalThis;
globalThis.document = { createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {}, setAttribute() {} }), createElement: () => ({ style: {}, getContext: () => null }) };
globalThis.FileReader = class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); this.onload?.({ target: this }); }); } readAsDataURL(b) { b.arrayBuffer().then((r) => { this.result = `data:${b.type || "application/octet-stream"};base64,${Buffer.from(r).toString("base64")}`; this.onloadend?.(); this.onload?.({ target: this }); }); } };
const THREE = await import("three");
const { FBXLoader } = await import("three/examples/jsm/loaders/FBXLoader.js");
const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
const { mergeGeometries, mergeVertices } = await import("three/examples/jsm/utils/BufferGeometryUtils.js");

const [carDir, truckFile] = process.argv.slice(2);
const log = console.log; console.warn = () => {}; // the FBX loader's "unknown light type" notes
const load = (file) => { const b = fs.readFileSync(file); const root = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ""); root.updateMatrixWorld(true); return root; };
const meshesOf = (root) => { const out = []; root.traverse((o) => { if (o.isMesh) out.push(o); }); return out; };
/** A mesh's geometry in world space, non-indexed; with `colour(materialName)`, a vertex colour per material group. */
function geoOf(m, colour) {
  const g = new THREE.BufferGeometry();
  for (const n of colour ? ["position", "normal"] : ["position", "normal", "uv"]) if (m.geometry.getAttribute(n)) g.setAttribute(n, m.geometry.getAttribute(n).clone());
  if (m.geometry.index) g.setIndex(m.geometry.index.clone());
  for (const gr of m.geometry.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
  g.applyMatrix4(m.matrixWorld);
  const ng = g.index ? g.toNonIndexed() : g;
  if (colour) {
    const mats = [].concat(m.material), n = ng.getAttribute("position").count, c = new Float32Array(n * 3), col = new THREE.Color();
    const groups = ng.groups.length ? ng.groups : [{ start: 0, count: n, materialIndex: 0 }];
    for (const gr of groups) { col.setHex(colour(mats[gr.materialIndex ?? 0]?.name ?? "")); for (let i = gr.start; i < gr.start + gr.count; i++) c.set([col.r, col.g, col.b], i * 3); }
    ng.setAttribute("color", new THREE.BufferAttribute(c, 3));
  }
  ng.clearGroups();
  return ng;
}
const box = (gs) => { const b = new THREE.Box3(); for (const g of gs) { g.computeBoundingBox(); b.union(g.boundingBox); } return b; };

/** The car's own frame: length = the longest axis; up = the axis along which the wheels sit off-centre (they're at the
 *  bottom); the nose = the end with more detail (headlights, grille), checked against the cabin sitting behind the middle. */
function frame(body, wheels) {
  const all = box([body, ...wheels]), wb = box(wheels), size = all.getSize(new THREE.Vector3()).toArray(), mid = all.getCenter(new THREE.Vector3()).toArray(), wc = wb.getCenter(new THREE.Vector3()).toArray();
  const lenAx = size.indexOf(Math.max(...size)), others = [0, 1, 2].filter((k) => k !== lenAx);
  const upAx = others.reduce((a, k) => (Math.abs(wc[k] - mid[k]) / size[k] > Math.abs(wc[a] - mid[a]) / size[a] ? k : a));
  const upSign = wc[upAx] < mid[upAx] ? 1 : -1;
  const p = body.getAttribute("position"), top = mid[upAx] + upSign * size[upAx] * 0.3, lo0 = all.min.getComponent(lenAx);
  let lo = 0, hi = 0, roof = 0, rn = 0;
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)], t = (v[lenAx] - lo0) / size[lenAx];
    if (t < 0.12) lo++; else if (t > 0.88) hi++;
    if ((v[upAx] - top) * upSign > 0) { roof += v[lenAx] - mid[lenAx]; rn++; }
  }
  const cabin = rn ? roof / rn / size[lenAx] : 0; // the roof's centre, as a fraction of the length from the middle
  const noseSign = lo !== hi ? (lo > hi ? -1 : 1) : cabin > 0 ? -1 : 1;
  return { lenAx: "xyz"[lenAx], upAx: "xyz"[upAx], upSign, noseSign, cabin: +cabin.toFixed(3), endDetail: [lo, hi], agree: Math.sign(cabin) === -noseSign, size: size.map((v) => +v.toFixed(2)), _l: lenAx, _u: upAx, _w: others.find((k) => k !== upAx) };
}
/** To the game's frame (a proper rotation: up -> +y, nose -> -z), scaled to `length`, on y = 0, centred. */
function toGame(f, gs, length) {
  for (const s of [1, -1]) {
    const e = new Array(16).fill(0); e[15] = 1;
    e[f._u * 4 + 1] = f.upSign; e[f._l * 4 + 2] = -f.noseSign; e[f._w * 4 + 0] = s; // elements are column-major: [worldAxis * 4 + gameAxis]
    const m = new THREE.Matrix4().fromArray(e);
    if (m.determinant() > 0) { gs.forEach((g) => g.applyMatrix4(m)); break; }
  }
  const b = box(gs), k = length / (b.max.z - b.min.z), c = b.getCenter(new THREE.Vector3());
  const fit = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-c.x, -b.min.y, -c.z));
  gs.forEach((g) => g.applyMatrix4(fit));
}

async function write(name, body, wheels, vertexColors, report) {
  const scene = new THREE.Scene(), mat = new THREE.MeshStandardMaterial({ name: vertexColors ? "paint" : "atlas", vertexColors });
  const add = (g, n, at) => { const m = new THREE.Mesh(mergeVertices(g), mat); m.name = n; if (at) m.position.copy(at); scene.add(m); };
  add(body, "body");
  for (const w of wheels) { w.computeBoundingBox(); const hub = w.boundingBox.getCenter(new THREE.Vector3()); w.translate(-hub.x, -hub.y, -hub.z); add(w, `wheel-${hub.z < 0 ? "f" : "r"}${hub.x < 0 ? "l" : "r"}`, hub); }
  const glb = await new GLTFExporter().parseAsync(scene, { binary: true });
  fs.writeFileSync(`public/journey/cars/${name}.glb`, Buffer.from(glb));
  log(name, JSON.stringify(report), `${(glb.byteLength / 1024).toFixed(0)} KB`);
}

const isWheel = (m) => /whell|wheel|WBL/i.test(m.name);
for (const [src, out] of [["car_1.fbx", "car-1"], ["car_2.fbx", "car-2"]]) {
  const ms = meshesOf(load(`${carDir}/${src}`));
  const wheels = ms.filter(isWheel).map((m) => geoOf(m)), body = mergeGeometries(ms.filter((m) => !isWheel(m)).map((m) => geoOf(m)));
  const f = frame(body, wheels); toGame(f, [body, ...wheels], 4.4);
  await write(out, body, wheels, false, { meshes: ms.map((m) => m.name), materials: [...new Set(ms.flatMap((m) => [].concat(m.material).map((x) => x.name)))], hasUV: !!ms[0].geometry.getAttribute("uv"), frame: { ...f, _l: undefined, _u: undefined, _w: undefined } });
}
if (truckFile) {
  const TINT = { body: 0xb8bdc2, wheel: 0x1b1c20, light: 0xf2f2e8, "stop light": 0xc8221c, riting: 0xe8e8e8, "Material.002": 0x2a2c30, "besi roda": 0x7a7e84 };
  const colour = (n) => TINT[n] ?? 0x1b1c20; // the tyres' own materials (Material.003-.006) are black
  const ms = meshesOf(load(truckFile)).filter((m) => !/^WGT-|^Plane/.test(m.name)); // not the rig's widgets, not the ground plane
  // its wheels are very dense (~9k vertices each): a plain tyre and rim of the same size in their place
  const wheels = ms.filter(isWheel).map((m) => {
    const b = new THREE.Box3().setFromObject(m), c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3()), r = Math.max(sz.x, sz.y) / 2, w = sz.z;
    const tyre = new THREE.CylinderGeometry(r, r, w, 20).rotateX(Math.PI / 2), rim = new THREE.CylinderGeometry(r * 0.6, r * 0.6, w * 1.02, 12).rotateX(Math.PI / 2);
    const paint = (g, hex) => { const n = g.getAttribute("position").count, col = new THREE.Color(hex), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3); g.deleteAttribute("uv"); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g.toNonIndexed(); };
    return mergeGeometries([paint(tyre, 0x1b1c20), paint(rim, 0x7a7e84)]).translate(c.x, c.y, c.z);
  });
  const body = mergeGeometries(ms.filter((m) => !isWheel(m)).map((m) => geoOf(m, colour)));
  const f = frame(body, wheels);
  f.noseSign = 1; f.why = "headlights ('light') at +x, stop lights at -x"; // the detail count is too close to call here: its lights decide
  toGame(f, [body, ...wheels], 5.7);
  await write("cybertruck", body, wheels, true, { meshes: ms.map((m) => m.name), frame: { ...f, _l: undefined, _u: undefined, _w: undefined } });
}
