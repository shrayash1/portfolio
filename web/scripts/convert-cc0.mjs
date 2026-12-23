// One-off converter (run with node from web/): the CC0 kits -> meshopt-compressed GLBs in public/journey/:
// Kenney (Car Kit, City Kit Suburban) and Quaternius (Downtown City MegaKit, its three ready-made buildings):
//   cars/kenney-cars.glb: one node per car (sedan, taxi, police...), each a "body" mesh and four "wheel-xx" meshes on their
//     hubs, in the game's frame (up +y, nose -z, a sedan 4.4 m long, wheels on y = 0); UV-mapped to the kit's colour atlas
//     (copied as cars/kenney-colormap.png); extras.paint: the body's paint swatch (sRGB 0-255) for the paint mask.
//   kenney-buildings.glb: one mesh per building in Kenney's own units and frame (up +y, front +z, on y = 0), the atlas
//     baked into vertex colours (linear): they merge into the town's vertex-coloured meshes (no extra draw calls).
//   downtown/downtown.glb: Quaternius's brick buildings, simplified (~1/3 the triangles), one mesh per texture set (brick,
//     trim, metal, glass; their variants as vertex-colour tints), the interiors dropped; footprint centred, on y = 0, front +z.
//     Their textures are shrunk to 512-1024 px JPGs in downtown/ (done apart, with System.Drawing).
//   node scripts/convert-cc0.mjs "<.claude/design/cc0-src>"
import fs from "node:fs";
import zlib from "node:zlib";
import path from "node:path";
const THREE = await import("three");
const { mergeVertices, mergeGeometries } = await import("three/examples/jsm/utils/BufferGeometryUtils.js");
const { MeshoptEncoder, MeshoptSimplifier } = await import("meshoptimizer");
await MeshoptSimplifier.ready;
await MeshoptEncoder.ready;

const SRC = process.argv[2];
const kit = (k) => path.join(SRC, k, "Models", "GLB format");

// ---------- reading ----------
function readGlb(file) {
  const b = fs.readFileSync(file), jl = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + jl).toString());
  const bl = b.readUInt32LE(20 + jl), bin = b.subarray(28 + jl, 28 + jl + bl);
  const acc = (i) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType];
    const off = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), stride = v.byteStride ?? n * T.BYTES_PER_ELEMENT;
    const out = new T(a.count * n);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) out[i * n + c] = bin[`read${T === Float32Array ? "FloatLE" : T === Uint32Array ? "UInt32LE" : T === Uint16Array ? "UInt16LE" : "UInt8"}`](off + i * stride + c * T.BYTES_PER_ELEMENT);
    return { arr: out, n };
  };
  return { json, acc };
}
/** Every mesh of the file as world-space geometry (position, normal, uv, index), with its node's name and top node's name. */
function meshes(file) {
  const { json, acc } = readGlb(file), out = [];
  const walk = (ni, parent, top) => {
    const n = json.nodes[ni], m = new THREE.Matrix4().compose(new THREE.Vector3(...(n.translation ?? [0, 0, 0])), new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1])), new THREE.Vector3(...(n.scale ?? [1, 1, 1])));
    const w = parent.clone().multiply(m);
    if (n.mesh !== undefined) for (const p of json.meshes[n.mesh].primitives) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(acc(p.attributes.POSITION).arr, 3));
      g.setAttribute("normal", new THREE.BufferAttribute(acc(p.attributes.NORMAL).arr, 3));
      g.setAttribute("uv", new THREE.BufferAttribute(p.attributes.TEXCOORD_0 === undefined ? new Float32Array(acc(p.attributes.POSITION).arr.length / 3 * 2) : acc(p.attributes.TEXCOORD_0).arr, 2));
      g.setIndex(new THREE.BufferAttribute(Uint32Array.from(acc(p.indices).arr), 1));
      g.applyMatrix4(w);
      if (w.determinant() < 0) { const ix = g.index; for (let i = 0; i < ix.count; i += 3) { const b = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, b); } } // (a mirrored node flips the winding: flip it back, or the faces cull inside out)
      out.push({ name: n.name, top: top ?? n.name, geo: g, flat: p.material !== undefined && !json.materials[p.material].pbrMetallicRoughness?.baseColorTexture ? (json.materials[p.material].pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1]) : null });
    }
    for (const c of n.children ?? []) walk(c, w, top ?? n.name);
  };
  for (const r of json.scenes[0].nodes) walk(r, new THREE.Matrix4(), null);
  return out;
}
/** An 8-bit RGBA or palette PNG, non-interlaced (Kenney's colour maps): {w, h, px: RGBA bytes}. */
function readPng(file) {
  const b = fs.readFileSync(file), w = b.readUInt32BE(16), h = b.readUInt32BE(20), type = b[25];
  const idat = [], pal = [], trns = [];
  for (let o = 8; o < b.length;) {
    const len = b.readUInt32BE(o), t = b.toString("ascii", o + 4, o + 8), d = b.subarray(o + 8, o + 8 + len);
    if (t === "IDAT") idat.push(d); else if (t === "PLTE") pal.push(...d); else if (t === "tRNS") trns.push(...d);
    o += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)), bpp = type === 6 ? 4 : type === 2 ? 3 : 1, row = w * bpp, px = new Uint8Array(w * h * 4), cur = new Uint8Array(row), prev = new Uint8Array(row);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)], s = raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1));
    for (let i = 0; i < row; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, up = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c);
      cur[i] = (s[i] + [0, a, up, (a + up) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? up : c][f]) & 255;
    }
    for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4;
      if (type === 3) { const i = cur[x]; px.set([pal[i * 3], pal[i * 3 + 1], pal[i * 3 + 2], trns[i] ?? 255], k); }
      else px.set([cur[x * bpp], cur[x * bpp + 1], cur[x * bpp + 2], bpp === 4 ? cur[x * bpp + 3] : 255], k);
    }
    prev.set(cur);
  }
  return { w, h, px };
}
const texel = (img, u, v) => { const x = Math.min(img.w - 1, Math.max(0, Math.floor((u - Math.floor(u)) * img.w))), y = Math.min(img.h - 1, Math.max(0, Math.floor((v - Math.floor(v)) * img.h))), k = (y * img.w + x) * 4; return [img.px[k], img.px[k + 1], img.px[k + 2]]; };

/** Positions are stored as 16-bit integers of Q metres (the mesh node's scale undoes it). */
const Q = 1 / 1024;
// ---------- writing (EXT_meshopt_compression, exponential filter on the floats) ----------
function writeGlb(file, nodes) {
  const json = { asset: { version: "2.0", generator: "convert-kenney.mjs" }, extensionsUsed: ["EXT_meshopt_compression", "KHR_mesh_quantization"], extensionsRequired: ["EXT_meshopt_compression", "KHR_mesh_quantization"], scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], accessors: [], bufferViews: [], materials: [{ name: "kenney", pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.7 } }], buffers: [] };
  const chunks = []; let comp = 0, plain = 0;
  const view = (bytes, count, stride, mode, filter) => {
    const enc = MeshoptEncoder.encodeGltfBuffer(bytes, count, stride, mode), pad = (4 - (enc.length % 4)) % 4;
    json.bufferViews.push({ buffer: 1, byteOffset: plain, byteLength: bytes.length, ...(mode === "ATTRIBUTES" ? { byteStride: stride } : {}), extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: comp, byteLength: enc.length, byteStride: stride, count, mode, ...(filter ? { filter } : {}) } } });
    chunks.push(enc, new Uint8Array(pad)); comp += enc.length + pad; plain += Math.ceil(bytes.length / 4) * 4;
    return json.bufferViews.length - 1;
  };
  const attr = (arr, n, bits, minmax) => {
    const count = arr.length / n, stride = n * 4, f = MeshoptEncoder.encodeFilterExp(arr, count, stride, bits);
    const acc = { bufferView: view(f, count, stride, "ATTRIBUTES", "EXPONENTIAL"), componentType: 5126, count, type: ["", "SCALAR", "VEC2", "VEC3"][n] };
    if (minmax) { acc.min = [0, 1, 2].map((c) => Math.min(...Array.from({ length: count }, (_, i) => arr[i * 3 + c]))); acc.max = [0, 1, 2].map((c) => Math.max(...Array.from({ length: count }, (_, i) => arr[i * 3 + c]))); }
    json.accessors.push(acc); return json.accessors.length - 1;
  };
  const mesh = (g) => {
    const ri = Uint32Array.from(g.index.array), [remap, unique] = MeshoptEncoder.reorderMesh(ri, true, true); // ri: optimised and remapped in place
    const attrs = {};
    const remapped = (a, n) => { const o = new Float32Array(unique * n); for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) for (let c = 0; c < n; c++) o[remap[i] * n + c] = a[i * n + c]; return o; };
    { // positions: 16-bit integers in units of Q (the mesh node's scale), padded to 4
      const pr = remapped(g.getAttribute("position").array, 3), count = pr.length / 3, p4 = new Int16Array(count * 4), mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (let i = 0; i < count; i++) for (let c = 0; c < 3; c++) { const q = Math.round(pr[i * 3 + c] / Q); if (Math.abs(q) > 32767) throw new Error("position out of range"); p4[i * 4 + c] = q; mn[c] = Math.min(mn[c], q); mx[c] = Math.max(mx[c], q); }
      json.accessors.push({ bufferView: view(new Uint8Array(p4.buffer), count, 8, "ATTRIBUTES"), componentType: 5122, count, type: "VEC3", min: mn, max: mx });
      attrs.POSITION = json.accessors.length - 1;
    }
    { // normals: octahedral, 8-bit (signed, normalized, padded to 4)
      const nr = remapped(g.getAttribute("normal").array, 3), count = nr.length / 3, n4 = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) n4.set([nr[i * 3], nr[i * 3 + 1], nr[i * 3 + 2], 0], i * 4);
      json.accessors.push({ bufferView: view(MeshoptEncoder.encodeFilterOct(n4, count, 4, 8), count, 4, "ATTRIBUTES", "OCTAHEDRAL"), componentType: 5120, normalized: true, count, type: "VEC3" });
      attrs.NORMAL = json.accessors.length - 1;
    }
    if (g.getAttribute("uv") && g.userData.tiling) attrs.TEXCOORD_0 = attr(remapped(g.getAttribute("uv").array, 2), 2, 12); // tiling uvs: floats
    else if (g.getAttribute("uv")) { // uvs: 16-bit, normalized (the atlas is 0..1)
      const ur = remapped(g.getAttribute("uv").array, 2), count = ur.length / 2, u2 = new Uint16Array(count * 2);
      for (let i = 0; i < ur.length; i++) u2[i] = Math.round(Math.min(1, Math.max(0, ur[i])) * 65535);
      json.accessors.push({ bufferView: view(new Uint8Array(u2.buffer), count, 4, "ATTRIBUTES"), componentType: 5123, normalized: true, count, type: "VEC2" });
      attrs.TEXCOORD_0 = json.accessors.length - 1;
    }
    if (g.getAttribute("paint")) attrs._PAINT = attr(remapped(g.getAttribute("paint").array, 1), 1, 10); // the body paint's shade (0: not paint)
    if (g.getAttribute("part")) attrs._PART = attr(remapped(g.getAttribute("part").array, 1), 1, 10); // a car's part (paint, glass, rubber, metal, lights, trim) for its materials
    if (g.getAttribute("color")) { // colours: 8-bit RGBA
      const cr = remapped(g.getAttribute("color").array, 3), count = cr.length / 3, c4 = new Uint8Array(count * 4);
      for (let i = 0; i < count; i++) c4.set([...[0, 1, 2].map((k) => Math.min(255, Math.round(cr[i * 3 + k] * 255))), 255], i * 4);
      json.accessors.push({ bufferView: view(c4, count, 4, "ATTRIBUTES"), componentType: 5121, normalized: true, count, type: "VEC4" });
      attrs.COLOR_0 = json.accessors.length - 1;
    }
    const small = unique < 65536, ib = small ? new Uint8Array(Uint16Array.from(ri).buffer) : new Uint8Array(ri.buffer);
    json.accessors.push({ bufferView: view(ib, ri.length, small ? 2 : 4, "TRIANGLES"), componentType: small ? 5123 : 5125, count: ri.length, type: "SCALAR" });
    json.meshes.push({ primitives: [{ attributes: attrs, indices: json.accessors.length - 1, material: 0 }] });
    return json.meshes.length - 1;
  };
  const made = new Map(); // a geometry shared by several nodes (a car's four wheels) is written once
  const node = (n) => { const i = json.nodes.push({}) - 1; if (n.geo && !made.has(n.geo)) made.set(n.geo, mesh(n.geo)); json.nodes[i] = { name: n.name, ...(n.geo ? { mesh: made.get(n.geo), scale: [Q, Q, Q] } : {}), ...(n.at ? { translation: n.at } : {}), ...(n.turn ? { rotation: [0, 1, 0, 0] } : {}), ...(n.extras ? { extras: n.extras } : {}), ...(n.children ? { children: n.children.map(node) } : {}) }; return i; };
  json.scenes[0].nodes = nodes.map(node);
  json.buffers = [{ byteLength: comp }, { byteLength: plain, extensions: { EXT_meshopt_compression: { fallback: true } } }];
  const js = Buffer.from(JSON.stringify(json)), jpad = Buffer.alloc((4 - (js.length % 4)) % 4, 0x20), bin = Buffer.concat(chunks);
  const head = Buffer.alloc(12), jh = Buffer.alloc(8), bh = Buffer.alloc(8), total = 12 + 8 + js.length + jpad.length + 8 + bin.length;
  head.write("glTF", 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(total, 8);
  jh.writeUInt32LE(js.length + jpad.length, 0); jh.write("JSON", 4); bh.writeUInt32LE(bin.length, 0); bh.write("BIN\0", 4);
  fs.writeFileSync(file, Buffer.concat([head, jh, js, jpad, bh, bin]));
  console.log(file, `${(total / 1024).toFixed(0)} KB`);
}
const merge = (gs) => { // indexed geometries -> one
  let n = 0; const pos = [], nor = [], uv = [], idx = [];
  for (const g of gs) { pos.push(...g.getAttribute("position").array); nor.push(...g.getAttribute("normal").array); uv.push(...g.getAttribute("uv").array); for (const i of g.index.array) idx.push(i + n); n += g.getAttribute("position").count; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(idx), 1)); return g;
};

// ---------- Kenney's street props (props/props.glb): fences, walks, planters, awnings, parasols, cones, tanks, containers ----------
// one mesh per piece in Kenney's own units, centred on its footprint, on y = 0; the atlas baked into vertex colours (linear,
// muted like the buildings: they merge into the town's vertex-coloured meshes). The awnings and overhangs keep only their
// shading (grey, 1 = the brightest): the town tints them in each shop's colour.
//   node scripts/convert-cc0.mjs "<.claude/design/cc0-src>" props   (this kit only)
{
  const lin0 = (c) => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  const PROPS = [ // [kit folder, pieces, pieces kept as shading only, models folder (default "GLB format"), {piece: rename}]
    ["kenney_city-kit-suburban_20", ["fence", "fence-low", "planter", "path-short", "path-stones-short", "path-stones-long", "driveway-short", "driveway-long"], []],
    ["kenney_city-kit-commercial_2.1", ["detail-awning", "detail-awning-wide", "detail-overhang", "detail-overhang-wide", "detail-parasol-a", "detail-parasol-b"], ["detail-awning", "detail-awning-wide", "detail-overhang", "detail-overhang-wide"]],
    ["kenney_car-kit", ["cone", "cone-flat", "box"], []],
    ["kenney_city-kit-industrial_2.0", ["detail-tank", "detail-tank-large", "shipping-container-a", "shipping-container-b", "shipping-container-c", "water-tower", "chimney-small", "chimney-medium", "chimney-large"], []],
    // street furniture: the roads kit (colour atlas) and the furniture kit (flat material colours)
    ["kenney_city-kit-roads", ["light-square", "light-curved", "traffic-light", "road-sign-stop", "road-sign-warning", "road-sign-street", "road-sign-empty", "dumpster", "electricity-pole", "electricity-wires"], []],
    ["kenney_furniture-kit", ["bench", "trashcan", "benchCushion", "loungeChair", "chairModernCushion"], [], "GLTF format"],
  ];
  const pout = [], pdims = {};
  for (const [k, list, grey, sub] of PROPS) {
    const mdir = path.join(SRC, k, "Models"), dir = path.join(mdir, sub ?? "GLB format"), tp = [path.join(dir, "Textures", "colormap.png"), path.join(mdir, "Textures", "colormap.png")].find((f) => fs.existsSync(f)), img = tp ? readPng(tp) : null;
    for (const name of list) {
      const ms = meshes(path.join(dir, `${name}.glb`)), cols = [];
      for (const m of ms) {
        const uv = m.geo.getAttribute("uv"), col = new Float32Array(uv.count * 3);
        for (let i = 0; i < uv.count; i++) {
          const c = m.flat ? m.flat.slice(0, 3) : texel(img, uv.getX(i), uv.getY(i)).map(lin0), l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
          if (grey.includes(name)) col.set([l, l, l], i * 3); else col.set(m.flat ? c.map((v) => v * 0.5) : c.map((v) => (v + (l - v) * 0.45) * 0.9), i * 3);
        }
        cols.push(col);
      }
      const g = merge(ms.map((m) => m.geo)), col = new Float32Array(cols.reduce((a, c) => a + c.length, 0)); let o = 0; for (const c of cols) { col.set(c, o); o += c.length; }
      if (grey.includes(name)) { let mx = 1e-6; for (const v of col) mx = Math.max(mx, v); for (let i = 0; i < col.length; i++) col[i] /= mx; }
      g.deleteAttribute("uv"); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      g.computeBoundingBox(); const bb = g.boundingBox, c = bb.getCenter(new THREE.Vector3()); if (/^(light-|traffic-|road-sign-|electricity-)/.test(name)) g.translate(0, -bb.min.y, 0); else g.translate(-c.x, -bb.min.y, -c.z); // (the poles keep their own origin: the pole's foot)
      const id = name.replace(/^detail-/, "").replace(/^shipping-/, "");
      pdims[id] = bb.getSize(new THREE.Vector3()).toArray().map((v) => +v.toFixed(3));
      pout.push({ name: id, geo: g });
    }
  }
  fs.mkdirSync("public/journey/props", { recursive: true });
  writeGlb("public/journey/props/props.glb", pout);
  console.log("props dims", JSON.stringify(pdims), "tris", pout.reduce((a, o) => a + o.geo.index.count / 3, 0));
  if (process.argv[3] === "props") process.exit(0);
}

// ---------- Quaternius's house interior (Interiror FBX, flat-coloured, CC0): interior/interior.glb ----------
// one node per piece (bed, couch, fridge, ...), its flat colours baked into vertex colours (linear): a "body" mesh, and a
// "glow" mesh for a lamp's shade (unlit in the game); metres, footprint centred, on y = 0 (a ceiling lamp hangs from
// y = 0), its front (where you sit, the bed's foot, the doors) to -z like engine/kit.ts's furniture.
//   node scripts/convert-cc0.mjs "<.claude/design/cc0-src>" interior   (this kit only)
{
  globalThis.self = globalThis; globalThis.window = globalThis;
  globalThis.document ??= { createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {}, setAttribute() {} }), createElement: () => ({ style: {}, getContext: () => null }) };
  const { FBXLoader } = await import("three/examples/jsm/loaders/FBXLoader.js");
  const warn = console.warn; console.warn = () => {};
  const QI = path.join(SRC, "Interiror FBX", "FBX"), S = 0.005; // the kit's units -> metres (a single bed 2 m long)
  // [id, file, scale (x S), front: "back" = away from the tall side (seats, beds), "+z"/"-z" = the kit's own z]
  const PIECES = [
    ["bed", "Bed_Single", 1, "back"], ["bunk", "Bed_Bunk", 1, "back"], ["bedking", "Bed_King", 1, "back"],
    ["couch", "Couch_Medium1", 1, "back"], ["armchair", "Couch_Small1", 1, "back"], ["couchL", "Couch_L", 1, "back"], ["chair", "Chair_2", 1.15, "back"], ["stool", "Stool", 1, "+z"],
    ["table", "Table_RoundSmall", 1, "+z"], ["bookshelf", "Bookshelf", 1, "+z"], ["shelf", "Shelf_Small1", 1, "+z"], ["tallshelf", "Shelf_1", 1, "+z"],
    ["nightstand", "NightStand_1", 1, "+z"], ["drawer", "Drawer_1", 1, "+z"],
    ["fridge", "Kitchen_Fridge", 1.15, "+z"], ["oven", "Kitchen_Oven", 1, "+z"], ["sink", "Kitchen_Sink", 1, "+z"], ["counter", "Kitchen_2Drawers", 1, "+z"], ["cabinet", "Kitchen_Cabinet1", 1, "+z"],
    ["plant1", "Houseplant_1", 1.6, "+z"], ["plant2", "Houseplant_3", 2, "+z"], ["plant3", "Houseplant_5", 1, "+z"],
    ["floorlamp", "Light_Floor1", 2, "+z"], ["desklamp", "Light_Desk", 1, "+z"], ["ceilinglamp", "Light_Ceiling1", 1, "+z"],
    ["carpet", "Carpet_1", 1, "+z"], ["rug", "Carpet_Round", 1, "+z"], ["bin", "Trashcan_Small1", 1, "+z"], ["curtains", "Curtains_Double", 1, "+z"],
  ];
  const DARK_GLASS = new THREE.Color(0.012, 0.016, 0.02); // the oven's window: dark glass, not white
  const lift = (c) => new THREE.Color().setRGB(...c.clone().convertLinearToSRGB().toArray().map((v) => Math.min(1, v * 1.6))).convertSRGBToLinear(); // the kit's colours are dark (its white is mid grey) for its bright preview lighting: x1.6 in sRGB, to sit with the rooms' own furniture
  const interior = [];
  for (const [id, file, k, front] of PIECES) {
    const b = fs.readFileSync(path.join(QI, `${file}.fbx`)), root = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ""); root.updateMatrixWorld(true);
    const parts = { body: [], glow: [] };
    root.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), n = g.getAttribute("position").count, mats = [].concat(o.material);
      g.applyMatrix4(o.matrixWorld);
      const groups = g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }];
      for (const gr of groups) {
        const m = mats[gr.materialIndex ?? 0], glow = m.name === "Light", c = m.name === "Glass" ? DARK_GLASS : lift(m.color);
        const idx = []; for (let i = gr.start; i < Math.min(n, gr.start + gr.count); i++) idx.push(i);
        const one = new THREE.BufferGeometry();
        for (const nm of ["position", "normal"]) { const a = g.getAttribute(nm), arr = new Float32Array(idx.length * 3); idx.forEach((v, j) => arr.set([a.getX(v), a.getY(v), a.getZ(v)], j * 3)); one.setAttribute(nm, new THREE.BufferAttribute(arr, 3)); }
        const ca = new Float32Array(idx.length * 3); idx.forEach((v, j) => ca.set([c.r, c.g, c.b], j * 3)); one.setAttribute("color", new THREE.BufferAttribute(ca, 3));
        parts[glow ? "glow" : "body"].push(one);
      }
    });
    const all = [...parts.body, ...parts.glow], bb = new THREE.Box3(); for (const g of all) { g.computeBoundingBox(); bb.union(g.boundingBox); }
    let turn = front === "-z" ? 0 : Math.PI; // front to -z
    if (front === "back") { // the tall side (a backrest, a headboard) is the back: the front faces away from it
      const top = bb.min.y + (bb.max.y - bb.min.y) * 0.75, mid = (bb.min.z + bb.max.z) / 2; let s = 0, w = 0;
      for (const g of parts.body) { const p = g.getAttribute("position"); for (let i = 0; i < p.count; i++) if (p.getY(i) > top) { s += p.getZ(i) - mid; w++; } }
      turn = s / Math.max(1, w) < 0 ? Math.PI : 0; // the back on -z: turn it round so it's on +z, the front on -z
    }
    const c = bb.getCenter(new THREE.Vector3()), hang = /ceiling/.test(id);
    const fit = new THREE.Matrix4().makeRotationY(turn).multiply(new THREE.Matrix4().makeScale(S * k, S * k, S * k)).multiply(new THREE.Matrix4().makeTranslation(-c.x, hang ? -bb.max.y : -bb.min.y, -c.z));
    const children = Object.entries(parts).filter(([, gs]) => gs.length).map(([name, gs]) => {
      let g = mergeGeometries(gs); g.applyMatrix4(fit); g = mergeVertices(g, 1e-4); return { name, geo: g };
    });
    const size = bb.getSize(new THREE.Vector3()).multiplyScalar(S * k);
    console.log("interior", id.padEnd(12), size.toArray().map((v) => v.toFixed(2)).join(" x "), "tris", children.reduce((a, ch) => a + ch.geo.index.count / 3, 0), front === "back" ? (turn ? "turned" : "as is") : "");
    interior.push({ name: id, children });
  }
  // Kenney's furniture kit (CC0): the offices' desk, screen, keyboard, mouse and desk chair, in the kit's own front (+z; kit.ts turns the
  // chair round), metres: the kit's size x a per-piece scale (x, y, z), footprint centred, on y = 0; flat material colours -> vertex colours
  const KF = path.join(SRC, "kenney_furniture-kit", "Models", "GLTF format"), lin1 = (c) => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  for (const [id, file, [sx, sy, sz], kd] of [["kdesk", "desk", [2.05, 2, 1.9]], ["kscreen", "computerScreen", [1.6, 1.6, 1.6]], ["kkeyboard", "computerKeyboard", [1.6, 1.6, 1.6]], ["kmouse", "computerMouse", [1.6, 1.6, 1.6]], ["kchair", "chairDesk", [1.64, 1.56, 1.77]], ["epole", "electricity-pole", [2.8, 19, 4], "roads"]]) {
    const roads = kd === "roads", ms = meshes(roads ? path.join(kit("kenney_city-kit-roads"), `${file}.glb`) : path.join(KF, `${file}.glb`)), g = merge(ms.map((m) => m.geo)), col = new Float32Array(g.getAttribute("position").count * 3); let o = 0;
    const rimg = roads ? readPng(path.join(kit("kenney_city-kit-roads"), "Textures", "colormap.png")) : null;
    for (const m of ms) { if (roads) { const uv = m.geo.getAttribute("uv"), n = uv.count; for (let i = 0; i < n; i++) col.set(texel(rimg, uv.getX(i), uv.getY(i)).map(lin1), (o + i) * 3); o += n; continue; } const n = m.geo.getAttribute("position").count, /* the chair's red seat becomes office navy, like kit.ts's own */ red = m.flat && m.flat[0] > 0.8 && m.flat[1] < 0.5, c = red ? [0.03, 0.065, 0.13] : (m.flat ?? [0.6, 0.6, 0.6]).slice(0, 3).map((v) => v * 0.85); for (let i = 0; i < n; i++) col.set(c, (o + i) * 3); o += n; }
    g.deleteAttribute("uv"); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.scale(sx, sy, sz);
    g.computeBoundingBox(); const bb = g.boundingBox, c = bb.getCenter(new THREE.Vector3()); g.translate(-c.x, -bb.min.y, -c.z);
    console.log("interior", id.padEnd(12), bb.getSize(new THREE.Vector3()).toArray().map((v) => v.toFixed(2)).join(" x "), "tris", g.index.count / 3);
    interior.push({ name: id, children: [{ name: "body", geo: g }] });
  }
  console.warn = warn;
  fs.mkdirSync("public/journey/interior", { recursive: true });
  writeGlb("public/journey/interior/interior.glb", interior);
  if (process.argv[3] === "interior") process.exit(0);
}

// ---------- the cars ----------
const CARS = ["police", "sedan", "sedan-sports", "hatchback-sports", "suv", "suv-luxury", "taxi", "van", "delivery", "truck", "ambulance", "garbage-truck", "firetruck"]; // the whole kit: traffic, police, the specials
const PAINTED = new Set(["sedan", "sedan-sports", "hatchback-sports", "suv", "suv-luxury", "van", "delivery", "truck"]); // the rest keep their livery
const carMap = readPng(path.join(kit("kenney_car-kit"), "Textures", "colormap.png"));
// a sedan 4.2 m long, every car to the same scale; Kenney's toys are wide: 0.82 of that across (a sedan ~2 m; the wheels
// stay round, only their width narrows)
const K = 4.2 / 2.55;
const turn = new THREE.Matrix4().makeRotationY(Math.PI).premultiply(new THREE.Matrix4().makeScale(K * 0.82, K, K)); // nose +z -> -z
const cars = CARS.map((name) => {
  const ms = meshes(path.join(kit("kenney_car-kit"), `${name}.glb`)); ms.forEach((m) => m.geo.applyMatrix4(turn));
  const body = merge(ms.filter((m) => !/^wheel/.test(m.top)).map((m) => m.geo));
  // the paint: the body's commonest swatch by area
  const area = new Map(), p = body.getAttribute("position"), uv = body.getAttribute("uv"), ix = body.index.array, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < ix.length; t += 3) { a.fromBufferAttribute(p, ix[t]); b.fromBufferAttribute(p, ix[t + 1]); c.fromBufferAttribute(p, ix[t + 2]); const s = b.sub(a).cross(c.sub(a)).length(), k = texel(carMap, uv.getX(ix[t]), uv.getY(ix[t])).join(","); area.set(k, (area.get(k) ?? 0) + s); }
  const sat = (k) => { const c = k.split(",").map(Number); return (Math.max(...c) - Math.min(...c)) / Math.max(1, ...c); }; // the paint: a coloured swatch (not the grey trim, glass or tyres)
  const paint = [...area.entries()].filter(([k]) => sat(k) > 0.3).sort((x, y) => y[1] - x[1])[0][0].split(",").map(Number);
  // the paint's texels (its shades: the atlas shades each panel): the same hue; each vertex keeps its shade as a factor
  if (PAINTED.has(name)) {
    const hue = (c) => { const [r, g, b] = c, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn || 1; return (mx === r ? (g - b) / d : mx === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60; }, lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const h0 = hue(paint), sh = new Float32Array(uv.count);
    for (let i = 0; i < uv.count; i++) { const c = texel(carMap, uv.getX(i), uv.getY(i)), dh = Math.abs(((hue(c) - h0 + 540) % 360) - 180); if (sat(c.join(",")) > 0.3 && dh < 14) sh[i] = Math.max(0.05, lum(c) / lum(paint)); }
    body.setAttribute("paint", new THREE.BufferAttribute(sh, 1));
  }
  // the wheels: one wheel (a left one, centred on its hub) on four nodes; the right pair turned round (rotation y: pi)
  const ws = ms.filter((m) => /^wheel/.test(m.top)).map((m) => { m.geo.computeBoundingBox(); const hub = m.geo.boundingBox.getCenter(new THREE.Vector3()); m.geo.translate(-hub.x, -hub.y, -hub.z); return { geo: m.geo, hub }; });
  const one = ws.find((w) => w.hub.x < 0).geo;
  const wheels = ws.map((w) => ({ name: `wheel-${w.hub.z < 0 ? "f" : "r"}${w.hub.x < 0 ? "l" : "r"}`, geo: one, at: w.hub.toArray(), turn: w.hub.x > 0 }));
  // each vertex's part, from its texel (the paint already known): 1 paint, 2 glass, 3 rubber, 4 metal, 5 headlight, 6 tail light, 7 trim
  const partOf = (g, wheel) => {
    g.computeBoundingBox(); const rimR = (g.boundingBox.max.y - g.boundingBox.min.y) * 0.5 * 0.42; const zEnd = Math.max(-g.boundingBox.min.z, g.boundingBox.max.z) - 0.35; // lamps sit on the very nose and tail
    const uvw = g.getAttribute("uv"), pp = g.getAttribute("position"), ps = g.getAttribute("paint"), out = new Float32Array(uvw.count), n = [0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < uvw.count; i++) {
      const [r, gg, b] = texel(carMap, uvw.getX(i), uvw.getY(i)), mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), L = 0.2126 * r + 0.7152 * gg + 0.0722 * b, S = (mx - mn) / Math.max(1, mx);
      const hue = mx === mn ? 0 : (mx === r ? (gg - b) / (mx - mn) : mx === gg ? 2 + (b - r) / (mx - mn) : 4 + (r - gg) / (mx - mn)) * 60, h = (hue + 360) % 360;
      let k;
      if (wheel) k = Math.hypot(pp.getY(i), pp.getZ(i)) > rimR ? 3 : 4; // the outer ring: the tyre; inside it the rim
      else if (ps && ps.getX(i) > 0) k = 1;
      else if (L < 45) k = 3;
      else if (S > 0.8 && h > 35 && h < 55 && L > 170 && Math.abs(pp.getZ(i)) > zEnd) k = pp.getZ(i) < 0 ? 5 : 6; // amber: the indicators
      else if (L > 200 && S < 0.3 && Math.abs(pp.getZ(i)) > zEnd) k = pp.getZ(i) < 0 ? 5 : 6; // white lamps: the front ones lit; at the back, reversing lights (tail)
      else if (S > 0.45 && (h < 20 || h > 340) && pp.getZ(i) > zEnd) k = 6; // red at the back: the tail lights
      else if ((S > 0.1 && h > 200 && h < 260 && L < 170) || (L > 200 && S > 0.12 && h > 195 && h < 215)) k = 2; // the windows: slate, or pale sky blue
      else if (L > 200 && S < 0.3) k = 1; // white panels (a livery): painted
      else if (S < 0.12 && L > 120) k = 4; // light grey: chrome, bumpers' metal
      else if (S < 0.15) k = 7; // dark grey plastics
      else k = 1; // a livery's colour (taxi, police, specials): painted
      out[i] = k; n[k]++;
    }
    g.setAttribute("part", new THREE.BufferAttribute(out, 1)); return n;
  };
  const counts = partOf(body, false); for (const w of ws) partOf(w.geo, true);
  body.computeBoundingBox(); const s = body.boundingBox.getSize(new THREE.Vector3());
  console.log(name.padEnd(18), "parts", counts.join("/"), "paint", paint.join(","), "size", s.toArray().map((v) => v.toFixed(2)).join(" x "), "wheels", wheels.map((w) => w.name).join(","));
  return { name, extras: PAINTED.has(name) ? { paint } : {}, children: [{ name: "body", geo: body }, ...wheels] };
});
writeGlb("public/journey/cars/kenney-cars.glb", cars);
fs.copyFileSync(path.join(kit("kenney_car-kit"), "Textures", "colormap.png"), "public/journey/cars/kenney-colormap.png");
if (process.argv[3] === "cars") process.exit(0); // (node scripts/convert-cc0.mjs <src> cars: the cars only)

// ---------- the buildings ----------
const lin = (c) => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const BUILDINGS = [
  ["kenney_city-kit-suburban_20", "s-", ["building-type-a", "building-type-b", "building-type-c", "building-type-d", "building-type-e", "building-type-f", "building-type-g", "building-type-h", "building-type-j", "building-type-l", "building-type-n", "building-type-t"]],
];
const dims = {}, out = [];
for (const [k, prefix, list] of BUILDINGS) {
  const img = readPng(path.join(kit(k), "Textures", "colormap.png"));
  for (const name of list) {
    const g = merge(meshes(path.join(kit(k), `${name}.glb`)).map((m) => m.geo)), uv = g.getAttribute("uv"), col = new Float32Array(uv.count * 3);
    for (let i = 0; i < uv.count; i++) { // muted toward grey (Kenney's toy greens next to brick read as candy) and a touch darker
      const c = texel(img, uv.getX(i), uv.getY(i)).map(lin), l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      col.set(c.map((v) => (v + (l - v) * 0.45) * 0.9), i * 3);
    }
    g.deleteAttribute("uv"); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeBoundingBox(); const bb = g.boundingBox, c = bb.getCenter(new THREE.Vector3()); g.translate(-c.x, -bb.min.y, -c.z); // centred on its footprint, on y = 0
    const id = prefix + name.replace(/^building-(type-)?/, "");
    dims[id] = bb.getSize(new THREE.Vector3()).toArray().map((v) => +v.toFixed(3));
    out.push({ name: id, geo: g });
  }
}

writeGlb("public/journey/kenney-buildings.glb", out);
console.log("dims", JSON.stringify(dims));

// ---------- Quaternius's downtown buildings ----------
const QD = path.join(SRC, "quaternius-downtown");
const SET = { MI_RedBrick: ["brick", 0.88], MI_RedBrick_Pale: ["brick", 1], MI_Trim: ["trim", 1], MI_Trim_Dark: ["trim", [0.26, 0.24, 0.23]], MI_Trim_Green: ["trim", [0.3, 0.42, 0.34]], MI_Trim_MetalConcrete: ["metal", 1], MI_Concrete: ["metal", 1], MI_Glass: ["glass", [0.05, 0.06, 0.07]], MI_FakeInterior_1: ["glass", [0.1, 0.09, 0.08]], MI_FakeInterior_2: ["glass", [0.08, 0.08, 0.09]], MI_FakeInterior_3: ["glass", [0.1, 0.09, 0.08]], MI_FakeInterior_4: ["glass", [0.07, 0.08, 0.09]] }; // the interiors (walls, floors) and the asphalt patch: dropped
const town = [], tdims = {};
for (const [file, id] of [["Building_Large_2", "large"], ["Building_Small_1", "small"]] /* (Medium dropped: its trim is too heavy to draw at every distance) */) {
  const json = JSON.parse(fs.readFileSync(path.join(QD, `${file}.gltf`))), bin = fs.readFileSync(path.join(QD, json.buffers[0].uri));
  const acc = (i) => { const a = json.accessors[i], v = json.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType], off = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new T(bin.buffer.slice(bin.byteOffset + off, bin.byteOffset + off + a.count * n * T.BYTES_PER_ELEMENT)); };
  const parts = {}; // set -> {pos, nor, uv, col, idx}
  for (const pr of json.meshes[0].primitives) {
    const set = SET[json.materials[pr.material].name]; if (!set) continue;
    const [name, tint] = set, t = Array.isArray(tint) ? tint : [tint, tint, tint];
    const P = (parts[name] ??= { pos: [], nor: [], uv: [], col: [], idx: [] }), base = P.pos.length / 3;
    const pos = acc(pr.attributes.POSITION), nor = acc(pr.attributes.NORMAL), uv = acc(pr.attributes.TEXCOORD_0), idx = acc(pr.indices);
    for (let i = 0; i < pos.length / 3; i++) { P.pos.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); P.nor.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); P.uv.push(uv[i * 2], uv[i * 2 + 1]); P.col.push(...t); }
    for (const i of idx) P.idx.push(base + i);
  }
  // the footprint centred on the origin, on y = 0
  const all = Object.values(parts).flatMap((p) => p.pos), mn = [0, 1, 2].map((c) => Math.min(...all.filter((_, i) => i % 3 === c))), mx = [0, 1, 2].map((c) => Math.max(...all.filter((_, i) => i % 3 === c)));
  const cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2;
  tdims[id] = [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]].map((v) => +v.toFixed(2));
  let before = 0, after = 0;
  const children = Object.entries(parts).map(([name, p]) => {
    for (let i = 0; i < p.pos.length; i += 3) { p.pos[i] -= cx; p.pos[i + 1] -= mn[1]; p.pos[i + 2] -= cz; }
    // simplified: the metal (ornate window frames, most of the triangles) welded by position first (its uv seams would
    // otherwise pin every vertex; the texture is a plain concrete-metal, so a seam's uv slip doesn't show)
    const pos = Float32Array.from(p.pos), weld = name === "metal", key = new Map(), rep = new Uint32Array(pos.length / 3);
    for (let i = 0; i < rep.length; i++) { const k = `${Math.round(pos[i * 3] * 500)},${Math.round(pos[i * 3 + 1] * 500)},${Math.round(pos[i * 3 + 2] * 500)}`; if (!key.has(k)) key.set(k, i); rep[i] = weld ? key.get(k) : i; }
    const src = Uint32Array.from(p.idx, (i) => rep[i]), [idx] = MeshoptSimplifier.simplify(src, pos, 3, Math.floor(src.length * (weld ? 0.2 : 0.3) / 3) * 3, weld ? 0.012 : 0.008);
    before += p.idx.length / 3; after += idx.length / 3; if (process.env.DBG) console.log("  ", id, name, p.idx.length / 3, "->", idx.length / 3);
    const [ci, n] = MeshoptSimplifier.compactMesh(idx); // the vertices still used, renumbered (remap: old -> new or ~0)
    const g = new THREE.BufferGeometry(), keep = (a, k) => { const o = new Float32Array(n * k); for (let i = 0; i < ci.length; i++) if (ci[i] !== 0xffffffff) for (let c = 0; c < k; c++) o[ci[i] * k + c] = a[i * k + c]; return o; };
    g.setAttribute("position", new THREE.BufferAttribute(keep(pos, 3), 3)); g.setAttribute("normal", new THREE.BufferAttribute(keep(Float32Array.from(p.nor), 3), 3));
    g.setAttribute("uv", new THREE.BufferAttribute(keep(Float32Array.from(p.uv), 2), 2)); g.setAttribute("color", new THREE.BufferAttribute(keep(Float32Array.from(p.col), 3), 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.userData.tiling = true;
    return { name, geo: g };
  });
  console.log(id, "tris", before, "->", after, "size", tdims[id].join(" x "));
  town.push({ name: id, children });
}
writeGlb("public/journey/downtown/downtown.glb", town);
console.log("downtown dims", JSON.stringify(tdims));

// ---------- Quaternius's nature (Stylized Nature MegaKit): trees, a bush, grass, flowers, rocks, path stones ----------
// nature/nature.glb: one node per piece, a mesh per material under it (named by its texture: bark, leaves, bush, grass,
// plant, flowers, rock, path); textures shrunk apart (nature/*.png with alpha, *.jpg).
const QN = path.join(SRC, "quaternius-nature");
function gltfParts(file) { // every primitive in world space, by material name
  const json = JSON.parse(fs.readFileSync(path.join(QN, `${file}.gltf`))), bin = fs.readFileSync(path.join(QN, json.buffers[0].uri)), out = [];
  const acc = (i) => { const a = json.accessors[i], v = json.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType], off = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new T(bin.buffer.slice(bin.byteOffset + off, bin.byteOffset + off + a.count * n * T.BYTES_PER_ELEMENT)); };
  const walk = (ni, parent) => {
    const n = json.nodes[ni], w = parent.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...(n.translation ?? [0, 0, 0])), new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1])), new THREE.Vector3(...(n.scale ?? [1, 1, 1]))));
    if (n.mesh !== undefined) for (const pr of json.meshes[n.mesh].primitives) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(acc(pr.attributes.POSITION), 3)); g.setAttribute("normal", new THREE.BufferAttribute(acc(pr.attributes.NORMAL), 3)); g.setAttribute("uv", new THREE.BufferAttribute(acc(pr.attributes.TEXCOORD_0), 2));
      g.setIndex(new THREE.BufferAttribute(Uint32Array.from(acc(pr.indices)), 1)); g.applyMatrix4(w);
      out.push({ mat: json.materials[pr.material].name, geo: g });
    }
    for (const c of n.children ?? []) walk(c, w);
  };
  for (const r of json.scenes[0].nodes) walk(r, new THREE.Matrix4());
  return out;
}
const TEX = { Bark_NormalTree: "bark", Leaves_NormalTree: "leaves", Leaves_TwistedTree: "bush", Grass: "grass", Leaves: "plant", Flowers: "flowers", Rocks: "rock", PathRocks: "path" };
/** Fewer triangles, flat-faced: corners at one spot count as one (their hard edges would stop it). */
function lighter(g, tris) {
  const p = g.getAttribute("position").array, at = new Map(), spots = [], from = [], idx = Uint32Array.from(g.index.array, (i) => { const v = [...p.slice(i * 3, i * 3 + 3)], k = v.map((c) => Math.round(c * 1e4)).join(); if (!at.has(k)) { at.set(k, from.length); from.push(i); spots.push(...v); } return at.get(k); });
  g.setIndex([...MeshoptSimplifier.simplify(idx, new Float32Array(spots), 3, tris * 3, 0.2)[0]].map((i) => from[i])); const flat = g.toNonIndexed(); flat.computeVertexNormals(); flat.setIndex([...flat.getAttribute("position").array.keys()].slice(0, flat.getAttribute("position").count)); return flat;
}
const nature = [];
for (const [file, id] of [["CommonTree_3", "tree"], ["Bush_Common", "bush"], ["Grass_Wispy_Short", "grass"], ["Flower_3_Group", "flowers"], ["Rock_Medium_1", "rock"], ["RockPath_Square_Small_1", "stone"]]) {
  const parts = gltfParts(file), by = {};
  for (const p of parts) (by[TEX[p.mat] ?? p.mat] ??= []).push(p.geo);
  const all = new THREE.Box3(); for (const p of parts) { p.geo.computeBoundingBox(); all.union(p.geo.boundingBox); }
  const c = all.getCenter(new THREE.Vector3()), size = all.getSize(new THREE.Vector3());
  const children = Object.entries(by).map(([name, gs]) => { const g = id === "stone" ? lighter(merge(gs), 130) : merge(gs); // (stepping stones are seen from above, 180 at a time)
     g.translate(-c.x, -all.min.y, -c.z); g.userData.tiling = [...g.getAttribute("uv").array].some((v) => v < -0.001 || v > 1.001); return { name, geo: g }; });
  console.log(id.padEnd(8), file.padEnd(24), "size", size.toArray().map((v) => v.toFixed(2)).join(" x "), Object.keys(by).join(","), "tris", parts.reduce((a, p) => a + p.geo.index.count / 3, 0));
  nature.push({ name: id, children });
}
writeGlb("public/journey/nature/nature.glb", nature);

// ---------- Quaternius's cars (CarFBX: 7 cars, flat-coloured, CC0) ----------
// cars/q-cars.glb: one node per car like Kenney's (body, one wheel on four hub nodes), in the game's frame (up +y, nose -z,
// real size, wheels on y = 0); its flat colours become a palette texture's cells (uv), the palette in the scene's extras;
// the paint (the body's colour material) marked per vertex ("paint" 1) like Kenney's.
{
  globalThis.self = globalThis; globalThis.window = globalThis;
  globalThis.document ??= { createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {}, setAttribute() {} }), createElement: () => ({ style: {}, getContext: () => null }) };
  const { FBXLoader } = await import("three/examples/jsm/loaders/FBXLoader.js");
  const warn = console.warn; console.warn = () => {};
  const QC = path.join(SRC, "CarFBX", "FBX"), palette = [], cell = (hex) => { let i = palette.indexOf(hex); if (i < 0) i = palette.push(hex) - 1; return i; };
  const PAINT = { NormalCar1: "Blue", NormalCar2: null, SportsCar: "Orange", SportsCar2: null, SUV: null, Taxi: null, Cop: null }; // filled below from the body's first material when null and not a livery
  const LIVERY = new Set(["Taxi", "Cop"]);
  const raw = [];
  for (const name of Object.keys(PAINT)) {
    const b = fs.readFileSync(path.join(QC, `${name}.fbx`)), root = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ""); root.updateMatrixWorld(true);
    const parts = [];
    root.traverse((o) => { if (!o.isMesh) return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld); parts.push({ name: o.name, g, mats: [].concat(o.material) }); });
    raw.push({ name, parts });
  }
  console.warn = warn;
  const qcars = raw.map(({ name, parts }) => {
    const body = parts.find((p) => p.name === name), wheelParts = parts.filter((p) => p !== body);
    const paintMat = LIVERY.has(name) ? null : PAINT[name] ?? body.mats[0].name; // the body's colour
    const geoOf = (p) => { // position, normal, uv (palette cell), paint
      const g = p.g, n = g.getAttribute("position").count, uv = new Float32Array(n * 2), pt = new Float32Array(n);
      const groups = g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }];
      for (const gr of groups) { const m = p.mats[gr.materialIndex ?? 0], i0 = cell(m.color.getHex()), paint = m.name === paintMat || (paintMat === "Orange" && m.name === "DarkOrange") ? (m.name === "DarkOrange" ? 0.82 : 1) : 0; for (let i = gr.start; i < gr.start + gr.count; i++) { uv[i * 2] = i0; uv[i * 2 + 1] = 0.5; pt[i] = paint; } }
      const o = new THREE.BufferGeometry(); o.setAttribute("position", g.getAttribute("position").clone()); o.setAttribute("normal", g.getAttribute("normal").clone()); o.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); o.setAttribute("paint", new THREE.BufferAttribute(pt, 1));
      return o;
    };
    let bodyG = geoOf(body); const wheelGs = wheelParts.map(geoOf);
    // the frame: length = the longest axis; up = where the wheels sit low; the nose = the front wheels' end
    const box = (gs) => { const bb = new THREE.Box3(); for (const g of gs) { g.computeBoundingBox(); bb.union(g.boundingBox); } return bb; };
    const all = box([bodyG, ...wheelGs]), size = all.getSize(new THREE.Vector3()).toArray(), mid = all.getCenter(new THREE.Vector3()).toArray(), wc = box(wheelGs).getCenter(new THREE.Vector3()).toArray();
    const L = size.indexOf(Math.max(...size)), others = [0, 1, 2].filter((k) => k !== L), U = others.reduce((a, k) => (Math.abs(wc[k] - mid[k]) / size[k] > Math.abs(wc[a] - mid[a]) / size[a] ? k : a)), W = others.find((k) => k !== U);
    const upSign = wc[U] < mid[U] ? 1 : -1, front = box(wheelGs.filter((_, i) => /Front/.test(wheelParts[i].name))).getCenter(new THREE.Vector3()).toArray(), noseSign = front[L] > mid[L] ? 1 : -1;
    for (const s of [1, -1]) { const e = new Array(16).fill(0); e[15] = 1; e[U * 4 + 1] = upSign; e[L * 4 + 2] = -noseSign; e[W * 4] = s; const m = new THREE.Matrix4().fromArray(e); if (m.determinant() > 0) { [bodyG, ...wheelGs].forEach((g) => g.applyMatrix4(m)); break; } }
    const bb = box([bodyG, ...wheelGs]), c = bb.getCenter(new THREE.Vector3()), k = 0.01; // centimetres -> metres
    const fit = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-c.x, -bb.min.y, -c.z));
    [bodyG, ...wheelGs].forEach((g) => g.applyMatrix4(fit));
    // the back wheels come as one mesh: split by side
    const wheels = [];
    wheelGs.forEach((g, i) => {
      const p = g.getAttribute("position"), tris = [[], []];
      for (let t = 0; t < p.count; t += 3) tris[(p.getX(t) + p.getX(t + 1) + p.getX(t + 2)) / 3 < 0 ? 0 : 1].push(t);
      for (const side of tris) if (side.length) {
        const o = new THREE.BufferGeometry();
        for (const nm of ["position", "normal", "uv", "paint"]) { const a = g.getAttribute(nm), arr = new Float32Array(side.length * 3 * a.itemSize); side.forEach((t, j) => { for (let v = 0; v < 3; v++) for (let q = 0; q < a.itemSize; q++) arr[(j * 3 + v) * a.itemSize + q] = a.array[(t + v) * a.itemSize + q]; }); o.setAttribute(nm, new THREE.BufferAttribute(arr, a.itemSize)); }
        o.computeBoundingBox(); const hub = o.boundingBox.getCenter(new THREE.Vector3()); o.translate(-hub.x, -hub.y, -hub.z);
        wheels.push({ g: o, hub });
      }
    });
    const idx = (g) => { const n = g.getAttribute("position").count, o = mergeVertices(g); return o; };
    const left = wheels.find((w) => w.hub.x < 0 && w.hub.z < 0) ?? wheels.find((w) => w.hub.x < 0), one = idx(left.g);
    bodyG = idx(bodyG); bodyG.computeBoundingBox();
    console.log(("q-" + name).padEnd(14), "paint", paintMat, "size", bodyG.boundingBox.getSize(new THREE.Vector3()).toArray().map((v) => v.toFixed(2)).join(" x "), "wheels", wheels.length, "verts", bodyG.getAttribute("position").count + one.getAttribute("position").count);
    if (!LIVERY.has(name) && !bodyG.getAttribute("paint").array.some((v) => v > 0)) throw new Error(`${name}: no paint found`);
    if (LIVERY.has(name)) bodyG.deleteAttribute("paint");
    if (LIVERY.has(name)) one.deleteAttribute("paint"); else one.getAttribute("paint").array.fill(0);
    return { name: "q-" + name, children: [{ name: "body", geo: bodyG }, ...wheels.map((w) => ({ name: `wheel-${w.hub.z < 0 ? "f" : "r"}${w.hub.x < 0 ? "l" : "r"}`, geo: one, at: w.hub.toArray(), turn: w.hub.x > 0 }))] };
  });
  // the palette: n cells across; each uv.x was a cell index: to its centre
  for (const c of qcars) for (const ch of c.children) if (ch.geo && !ch.geo.userData.done) { const uv = ch.geo.getAttribute("uv"); for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + 0.5) / palette.length); ch.geo.userData.done = true; }
  writeGlb("public/journey/cars/q-cars.glb", [...qcars, { name: "palette", extras: { palette: palette.map((h) => "#" + h.toString(16).padStart(6, "0")) } }]);
}

// ---------- the hills and snow set (nature/nature-hills.glb): pine, dead tree, fern, pebbles, a big rock ----------
{
  const TEX2 = { ...TEX, Leaves_Pine: "pine", Bark_DeadTree: "deadbark" };
  const hills = [];
  for (const [file, id] of [["Pine_5", "pine"], ["DeadTree_1", "deadtree"], ["Fern_1", "fern"], ["Pebble_Round_1", "pebble"], ["Rock_Medium_3", "boulder"]]) {
    const parts = gltfParts(file), by = {};
    for (const p of parts) (by[TEX2[p.mat] ?? p.mat] ??= []).push(p.geo);
    const all = new THREE.Box3(); for (const p of parts) { p.geo.computeBoundingBox(); all.union(p.geo.boundingBox); }
    const c = all.getCenter(new THREE.Vector3());
    const children = Object.entries(by).map(([name, gs]) => { const g = merge(gs); g.translate(-c.x, -all.min.y, -c.z); g.userData.tiling = [...g.getAttribute("uv").array].some((v) => v < -0.001 || v > 1.001); return { name, geo: g }; });
    console.log(id.padEnd(8), "size", all.getSize(new THREE.Vector3()).toArray().map((v) => v.toFixed(2)).join(" x "), Object.keys(by).join(","));
    hills.push({ name: id, children });
  }
  writeGlb("public/journey/nature/nature-hills.glb", hills);
}

// ---------- Quaternius's Medieval Village pieces, for Nepal (village/village.glb): 2 m wall modules (stone ground floor
// with a door or a window, plaster upper floors), a dark wood floor tile (a flat roof), a wooden fence; one mesh per texture
// (stone, plaster, wood, brick); assembled into teahouses and houses at run time. Textures in village/*.jpg.
{
  const QV = path.join(SRC, "quaternius-village"), MAT = { MI_UnevenBrick: "stone", MI_Plaster: "plaster", MI_WoodTrim: "wood", MI_WoodTrim_Wear: "wood", MI_Brick: "brick", MI_WindowGlass: "glass", MI_WoodDark: "wood" };
  const village = [];
  for (const [file, id] of [["Wall_UnevenBrick_Straight", "stone-wall"], ["Wall_UnevenBrick_Door_Flat", "stone-door"], ["Wall_UnevenBrick_Window_Wide_Flat", "stone-window"], ["Wall_Plaster_Straight", "plaster-wall"], ["Wall_Plaster_Window_Wide_Flat", "plaster-window"], ["Floor_WoodDark", "roof"], ["Prop_WoodenFence_Single", "fence"], ["Window_Wide_Flat1", "window"], ["WindowShutters_Wide_Flat_Open", "shutters"], ["DoorFrame_Flat_WoodDark", "doorframe"], ["Door_1_Flat", "door"]]) {
    const json = JSON.parse(fs.readFileSync(path.join(QV, `${file}.gltf`))), bin = fs.readFileSync(path.join(QV, json.buffers[0].uri)), by = {};
    const acc = (i) => { const a = json.accessors[i], v = json.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType], off = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new T(bin.buffer.slice(bin.byteOffset + off, bin.byteOffset + off + a.count * n * T.BYTES_PER_ELEMENT)); };
    for (const m of json.meshes) for (const pr of m.primitives) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(acc(pr.attributes.POSITION), 3)); g.setAttribute("normal", new THREE.BufferAttribute(acc(pr.attributes.NORMAL), 3)); g.setAttribute("uv", new THREE.BufferAttribute(acc(pr.attributes.TEXCOORD_0), 2));
      g.setIndex(new THREE.BufferAttribute(Uint32Array.from(acc(pr.indices)), 1));
      (by[MAT[json.materials[pr.material].name] ?? "wood"] ??= []).push(g);
    }
    const children = Object.entries(by).map(([name, gs]) => { const g = merge(gs); g.userData.tiling = true; return { name, geo: g }; });
    console.log("village", id.padEnd(15), Object.keys(by).join(","));
    village.push({ name: id, children });
  }
  writeGlb("public/journey/village/village.glb", village);
}
