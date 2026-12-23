// Gives the owner's three avatars their faces back: copies the facial shapes of his original Avaturn files (FBX) onto the
// heads, eyelashes and lower teeth of the avatars the game already uses. Left and right are joined and near shapes mixed, so
// eleven are left (engine/face.ts drives them). Nothing else in the files changes. Run from web/:
//   node scripts/face-shapes.mjs "<E:/Downloads/Models>" "<.claude/design/tools>" "<out dir>"
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
const [SRC, TOOLS, OUT] = process.argv.slice(2);
const req = createRequire(path.resolve(TOOLS, "package.json"));
const { NodeIO } = req("@gltf-transform/core"), { ALL_EXTENSIONS } = req("@gltf-transform/extensions"), { MeshoptDecoder, MeshoptEncoder } = req("meshoptimizer");
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const el = () => ({ addEventListener() {}, removeEventListener() {}, style: {}, set src(_v) {} }); // the loader wants to load the pictures: not needed here
globalThis.window = globalThis.self = globalThis; globalThis.document = { createElementNS: el, createElement: el };
const { FBXLoader } = await import("three/examples/jsm/loaders/FBXLoader.js");

const both = (n, k = 1) => [[`${n}Left`, k], [`${n}Right`, k]];
export const SHAPES = {
  blink: both("eyeBlink"), squint: [...both("eyeSquint"), ...both("cheekSquint", 0.5)], wide: both("eyeWide"),
  browUp: [["browInnerUp", 1], ...both("browOuterUp", 0.5)], browDown: both("browDown"),
  open: [["jawOpen", 1]], smile: [...both("mouthSmile"), ...both("cheekSquint", 0.35)], sad: both("mouthFrown"),
  round: [["mouthFunnel", 0.7], ["mouthPucker", 0.5]], press: [...both("mouthPress"), ["mouthRollLower", 0.3]], stretch: both("mouthStretch"),
};
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });

for (const [era, dir] of [["school", "avatar"], ["college", "avatar (1)"], ["me", "avatar (3)"]]) {
  const b = readFileSync(path.join(SRC, dir, "avatar", "model.fbx")), src = {};
  new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), "").traverse((o) => { if (o.isMesh) src[o.name] = o; });
  const doc = await io.read(`public/journey/${era}.glb`);
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(), o = src[node.getName()];
    if (!mesh || !o?.morphTargetDictionary) continue;
    const prim = mesh.listPrimitives()[0], P = prim.getAttribute("POSITION"), n = P.getCount(), sp = o.geometry.attributes.position;
    // the game's file holds the same points in its own units: match the two boxes
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < sp.count; i++) for (let c = 0; c < 3; c++) { const v = sp.array[i * 3 + c]; lo[c] = Math.min(lo[c], v); hi[c] = Math.max(hi[c], v); }
    const e0 = [1e9, 1e9, 1e9], e1 = [-1e9, -1e9, -1e9], q = []; for (let i = 0; i < n; i++) { const e = P.getElement(i, []); q.push(e); for (let c = 0; c < 3; c++) { e0[c] = Math.min(e0[c], e[c]); e1[c] = Math.max(e1[c], e[c]); } }
    const k = [0, 1, 2].map((c) => (e1[c] - e0[c]) / (hi[c] - lo[c])), cell = 0.01, key = (x, y, z) => `${x},${y},${z}`, grid = new Map(), at = new Float32Array(sp.count * 3);
    for (let i = 0; i < sp.count; i++) { const a = [0, 1, 2].map((c) => (at[i * 3 + c] = e0[c] + (sp.array[i * 3 + c] - lo[c]) * k[c])), g = key(...a.map((v) => Math.floor(v / cell))); (grid.get(g) ?? grid.set(g, []).get(g)).push(i); }
    let worst = 0;
    const from = q.map((e) => { // the nearest original point
      const g = e.map((v) => Math.floor(v / cell)); let best = -1, bd = 1e9;
      for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const i of grid.get(key(g[0] + x, g[1] + y, g[2] + z)) ?? []) { const d = Math.hypot(at[i * 3] - e[0], at[i * 3 + 1] - e[1], at[i * 3 + 2] - e[2]); if (d < bd) { bd = d; best = i; } }
      worst = Math.max(worst, bd); return best;
    });
    if (worst > 0.004) throw new Error(`${era} ${node.getName()}: points do not match (${worst})`);
    const names = [], buffer = doc.getRoot().listBuffers()[0], M = o.geometry.morphAttributes.position, tops = [];
    for (const [name, mix] of Object.entries(SHAPES)) {
      const parts = mix.map(([s, w]) => [M[o.morphTargetDictionary[s]], w]).filter(([a]) => a), f = new Float32Array(n * 3); let top = 0;
      for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { let v = 0; for (const [a, w] of parts) v += a.array[from[i] * 3 + c] * w; v *= k[c]; f[i * 3 + c] = v; top = Math.max(top, Math.abs(v)); }
      if (top < 1e-4) continue; // this part has no such shape (teeth do not blink)
      const small = top < 1, acc = doc.createAccessor(`${node.getName()}_${name}`).setType("VEC3").setBuffer(buffer).setNormalized(small).setArray(small ? Int16Array.from(f, (v) => Math.round(v * 32767)) : f);
      prim.addTarget(doc.createPrimitiveTarget(name).setAttribute("POSITION", acc)); names.push(name); tops.push(`${name} ${(top / k[1] * 100).toFixed(1)}`);
    }
    mesh.setExtras({ ...mesh.getExtras(), targetNames: names }).setWeights(names.map(() => 0));
    console.log(era, node.getName(), n, "points, worst match", worst.toFixed(5), "|", tops.join(", "));
  }
  const glb = await io.writeBinary(doc); (await import("node:fs")).writeFileSync(path.join(OUT, `${era}.glb`), glb); console.log(era, "->", glb.byteLength >> 10, "KB");
}
