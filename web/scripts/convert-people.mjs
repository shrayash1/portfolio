// Microsoft's Rocketbox people (MIT, https://github.com/microsoft/Microsoft-Rocketbox) -> the game's people, public/journey/npcs/*.glb.
// Each is put on the Mesh2Motion skeleton (same bones, same way round at rest, but with the person's own proportions), so every
// clip in the game plays on them. One file holds a "near" body (eleven facial shapes, see engine/face.ts) and a light "far" one;
// one picture holds body, head and hair, and its alpha says what a body pixel is (1 skin and shoes, .8 the top, .65 the
// trousers) so the game can recolour clothes. Skin is graded to one warm range: most of them live in Nepal. Run from web/:
//   node scripts/convert-people.mjs "<rocketbox>/Assets/Avatars" "<.claude/design/tools>" public/journey/npcs [name ...]
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import Module, { createRequire } from "node:module";
import path from "node:path";
import { SHAPES } from "./shapes.mjs";
const [SRC, TOOLS, OUT, ...only] = process.argv.slice(2);
const req = createRequire(path.resolve(TOOLS, "package.json")), sharp = req("sharp");
{ const load = Module._load; Module._load = function (r, ...a) { return r === "sharp" ? sharp : load.call(this, r, ...a); }; } // (a tool of theirs asks for a second copy that is not installed)
const { NodeIO, Document } = req("@gltf-transform/core"), { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization, EXTTextureWebP } = req("@gltf-transform/extensions");
const { reorder, quantize } = req("@gltf-transform/functions"), { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } = req("meshoptimizer");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]); MeshoptSimplifier.useExperimentalFeatures = true; // (its attribute-aware mode)
const el = () => ({ addEventListener() {}, removeEventListener() {}, style: {}, set src(_v) {} }); // the loader wants to load the pictures: read by hand below
globalThis.window = globalThis.self = globalThis; globalThis.document = { createElementNS: el, createElement: el }; console.warn = () => {};
const { FBXLoader } = await import("three/examples/jsm/loaders/FBXLoader.js"), THREE = await import("three");
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });

// name in the game -> who they are. Boxes on the body picture (0..1: x, y, w, h): blot is painted out with what is beside it (prints
// that look like a brand, a tattoo), bare is skin besides the hands. grey: grey eyes, made brown. brown: brown hair, made nearly black
const PEOPLE = {
  "male-05": { from: "Adults/Male_Adult_10" }, "male-06": { from: "Adults/Male_Adult_09", bare: [[0, 0.57, 0.31, 0.43], [0.69, 0.57, 0.31, 0.43]], blot: [[0.42, 0.51, 0.2, 0.18], [0.52, 0.76, 0.11, 0.09], [0.075, 0.725, 0.07, 0.115]] }, "male-10": { from: "Adults/Male_Adult_07", brown: true }, "male-15": { from: "Adults/Male_Adult_17", blot: [[0.49, 0.48, 0.1, 0.05]] }, "male-32": { from: "Adults/Male_Adult_05", grey: true, brown: true },
  "female-08": { from: "Adults/Female_Adult_05", grey: true }, "female-09": { from: "Adults/Female_Adult_08", grey: true, brown: true, bare: [[0, 0.27, 0.34, 0.25], [0.66, 0.27, 0.34, 0.25]], blot: [[0.4, 0.46, 0.2, 0.17]] }, "female-31": { from: "Professions/Business_Female_03", bare: [[0, 0.7, 1, 0.3], [0.44, 0.42, 0.12, 0.1]] },
};
const TALL = 0.95; // the clips stand on long legs; this brings everyone back to an everyday height
const SKIN = [186, 132, 96]; // the cheek colour everyone is graded towards (sRGB)
const W = 2048, H = 1536, BODY = { x: 0, y: 0, w: 1024, h: 1536 }, HEAD = { x: 1024, y: 0, w: 1024, h: 1024 }, HAIR = { x: 1024, y: 1024, w: 1024, h: 512 };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();

// ---------- the skeleton everyone shares ----------
const rig = await io.read("public/journey/idle.glb"), RIG = {};
{ const walk = (n, parent, pq, pp) => { const q = new THREE.Quaternion(...n.getRotation()), p = V(...n.getTranslation()), wq = pq.clone().multiply(q), wp = p.applyQuaternion(pq).add(pp); RIG[n.getName()] = { parent, q, wq, wp }; for (const c of n.listChildren()) walk(c, n.getName(), wq, wp); };
  const arm = rig.getRoot().listNodes().find((n) => n.getName() === "root"); walk(arm, null, Q(), V()); }
const B = { pelvis: "Bip01_Pelvis", spine_01: "Bip01_Spine", spine_02: "Bip01_Spine1", spine_03: "Bip01_Spine2", neck_01: "Bip01_Neck", head: "Bip01_Head" }, CHILD = {};
for (const [s, S] of [["l", "L"], ["r", "R"]]) {
  Object.assign(B, { [`clavicle_${s}`]: `Bip01_${S}_Clavicle`, [`upperarm_${s}`]: `Bip01_${S}_UpperArm`, [`lowerarm_${s}`]: `Bip01_${S}_Forearm`, [`hand_${s}`]: `Bip01_${S}_Hand`, [`thigh_${s}`]: `Bip01_${S}_Thigh`, [`calf_${s}`]: `Bip01_${S}_Calf`, [`foot_${s}`]: `Bip01_${S}_Foot`, [`ball_${s}`]: `Bip01_${S}_Toe0` });
  Object.assign(CHILD, { [`upperarm_${s}`]: `lowerarm_${s}`, [`lowerarm_${s}`]: `hand_${s}`, [`thigh_${s}`]: `calf_${s}`, [`calf_${s}`]: `foot_${s}` });
  ["thumb", "index", "middle", "ring", "pinky"].forEach((f, k) => { for (let j = 0; j < 3; j++) { B[`${f}_0${j + 1}_${s}`] = `Bip01_${S}_Finger${k}${j || ""}`; if (j < 2) CHILD[`${f}_0${j + 1}_${s}`] = `${f}_0${j + 2}_${s}`; } });
}
const INV = Object.fromEntries(Object.entries(B).map(([a, b]) => [b, a]));

/** An uncompressed .tga as { w, h, data: RGBA, top row first }. */
function tga(file) {
  const b = readFileSync(file), w = b.readUInt16LE(12), h = b.readUInt16LE(14), n = b[16] >> 3, up = !(b[17] & 32), d = Buffer.alloc(w * h * 4); if (b[2] !== 2) throw new Error("compressed tga " + file);
  for (let y = 0, o = 18 + b[0]; y < h; y++) for (let x = 0, i = (up ? h - 1 - y : y) * w * 4; x < w; x++, o += n, i += 4) { d[i] = b[o + 2]; d[i + 1] = b[o + 1]; d[i + 2] = b[o]; d[i + 3] = n === 4 ? b[o + 3] : 255; }
  return { w, h, data: d };
}
const fit = async (t, r) => { const out = await sharp(t.data, { raw: { width: t.w, height: t.h, channels: 4 } }).removeAlpha().resize(r.w, r.h, { fit: "fill", kernel: "lanczos3" }).sharpen({ sigma: 0.6 }).raw().toBuffer(); return out; };
const fitA = async (t, r) => sharp(t.data, { raw: { width: t.w, height: t.h, channels: 4 } }).extractChannel(3).resize(r.w, r.h, { fit: "fill", kernel: "lanczos3" }).raw().toBuffer();
const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), srgb = (c) => 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.min(1, c) ** (1 / 2.4) - 0.055);
/** Grows the painted pixels (mask 1) outwards n times, so no black shows at the seams. */
function dilate(rgb, mask, w, h, n) {
  for (let k = 0; k < n; k++) { const add = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (mask[i]) continue; let r = 0, g = 0, b = 0, c = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy, j = Y * w + X; if (X < 0 || Y < 0 || X >= w || Y >= h || !mask[j]) continue; r += rgb[j * 3]; g += rgb[j * 3 + 1]; b += rgb[j * 3 + 2]; c++; } if (c) add.push([i, r / c, g / c, b / c]); }
    if (!add.length) return; for (const [i, r, g, b] of add) { rgb[i * 3] = r; rgb[i * 3 + 1] = g; rgb[i * 3 + 2] = b; mask[i] = 1; } }
}

async function convert(name, who) {
  const base = { ...RIG }; // (two eyes are added to it below)
  const dir = path.join(SRC, who.from), id = who.from.split("/")[1], b = readFileSync(path.join(dir, "Export", `${id}_facial.fbx`));
  let o; new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), "").traverse((x) => { if (x.isMesh) o = x; });
  const G = o.geometry, n = G.attributes.position.count, src = {}; o.skeleton.bones.forEach((x, i) => { src[x.name] = V().setFromMatrixPosition(o.skeleton.boneInverses[i].clone().invert()).multiplyScalar(0.01); });
  // ---------- joints: the person's own, sized so the hips stand as high as the clips expect ----------
  const size = base.thigh_l.wp.y / src.Bip01_L_Thigh.y, at = {}, turn = {}; for (const k in src) src[k].multiplyScalar(size);
  for (const [k, r] of Object.entries(base)) { // parents come first
    const own = B[k] && src[B[k]], par = r.parent ? turn[r.parent] : Q(); turn[k] = par.clone();
    if (/^(root|pelvis|spine|neck|head|clavicle)/.test(k)) turn[k] = Q(); // the body and head keep their own posture
    if (/^(foot|ball)_/.test(k)) { const s = k.at(-1), d = V().subVectors(src[B[`ball_${s}`]], src[B[`foot_${s}`]]).setY(0).normalize(), e = V().subVectors(base[`ball_${s}`].wp, base[`foot_${s}`].wp).setY(0).normalize(); turn[k] = Q().setFromUnitVectors(e, d); } // feet flat: only which way they point
    if (k.startsWith("hand_")) { // two directions, so the palm does not roll: the middle finger, and across the knuckles
      const s = k.at(-1), frame = (a) => { const x = V().subVectors(a(`middle_01_${s}`), a(k)).normalize(), y = V().subVectors(a(`index_01_${s}`), a(`pinky_01_${s}`)); y.addScaledVector(x, -x.dot(y)).normalize(); return new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y)); };
      turn[k] = Q().setFromRotationMatrix(frame((j) => src[B[j]]).multiply(frame((j) => base[j].wp).transpose()));
    } else if (CHILD[k]) { const e = V().subVectors(base[CHILD[k]].wp, base[k].wp).normalize().applyQuaternion(par), d = V().subVectors(src[B[CHILD[k]]], src[B[k]]).normalize(); turn[k] = Q().setFromUnitVectors(e, d).multiply(par); }
    at[k] = own ? own.clone() : at[r.parent] ? V().subVectors(r.wp, base[r.parent].wp).applyQuaternion(turn[r.parent]).add(at[r.parent]) : V();
  }
  at.pelvis = V().addVectors(src.Bip01_L_Thigh, src.Bip01_R_Thigh).multiplyScalar(0.5).sub(V().addVectors(base.thigh_l.wp, base.thigh_r.wp).multiplyScalar(0.5).sub(base.pelvis.wp)); // (so the hip joints land where the clips have them)
  const joints = Object.keys(base), local = {}, bind = {}; // where each bone sits in the person's own standing pose
  for (const k of joints) bind[k] = new THREE.Matrix4().compose(at[k], turn[k].clone().multiply(base[k].wq), V(1, 1, 1));
  for (const k of joints) local[k] = base[k].parent ? at[k].clone().applyMatrix4(bind[base[k].parent].clone().invert()) : at[k].clone();
  for (const s of ["Left", "Right"]) { const k = `${s}Eye`; joints.push(k); base[k] = { parent: "head", q: base.head.wq.clone().invert() }; at[k] = src[`Bip01_${s[0]}Eye`]; bind[k] = new THREE.Matrix4().makeTranslation(at[k].x, at[k].y, at[k].z); local[k] = at[k].clone().applyMatrix4(bind.head.clone().invert()); }
  // ---------- the mesh, one vertex per different corner ----------
  const slot = o.skeleton.bones.map((x) => { const e = /_([LR])Eye$/.exec(x.name); if (e) return joints.indexOf(e[1] === "L" ? "LeftEye" : "RightEye"); return joints.indexOf(INV[x.name] ?? "head"); }); // (the small bones of the face go with the head: the shapes move it)
  const part = new Uint8Array(n); for (const g of G.groups) { const m = o.material[g.materialIndex].name; part.fill(/head/.test(m) ? 1 : /opacity/.test(m) ? 2 : 0, g.start, g.start + g.count); }
  const morph = Object.entries(SHAPES).map(([s, mix]) => [s, mix.map(([k, w]) => [Object.keys(o.morphTargetDictionary).find((x) => new RegExp(`AK_\\d+_${k}$`, "i").test(x)), w]).map(([k, w]) => { if (!k) throw new Error(`${name}: no shape for ${s}`); return [G.morphAttributes.position[o.morphTargetDictionary[k]].array, w]; })]);
  const pos = [], nor = [], uv = [], ji = [], jw = [], idx = [], first = [], seen = new Map(), kind = [], p = V(), N = V(), rect = [BODY, HEAD, HAIR], m3 = new THREE.Matrix3().getNormalMatrix(o.bindMatrix);
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(G.attributes.position, i).applyMatrix4(o.bindMatrix).multiplyScalar(0.01 * size); N.fromBufferAttribute(G.attributes.normal, i).applyMatrix3(m3).normalize();
    const r = rect[part[i]], u = (r.x + 0.5 + G.attributes.uv.getX(i) * (r.w - 1)) / W, v = (r.y + 0.5 + (1 - G.attributes.uv.getY(i)) * (r.h - 1)) / H, key = [p.x, p.y, p.z, u, v].map((x) => x.toFixed(5)).join() + N.toArray().map((x) => x.toFixed(2)).join();
    let k = seen.get(key);
    if (k === undefined) {
      seen.set(key, (k = pos.length / 3)); first.push(i); kind.push(part[i]); pos.push(p.x, p.y, p.z); nor.push(N.x, N.y, N.z); uv.push(u, v);
      const w = new Map(); for (let c = 0; c < 4; c++) { const a = G.attributes.skinWeight.getComponent(i, c); if (a > 0) { const j = slot[G.attributes.skinIndex.getComponent(i, c)]; w.set(j, (w.get(j) ?? 0) + a); } }
      const top = [...w].sort((a, c) => c[1] - a[1]), sum = top.reduce((a, c) => a + c[1], 0); for (let c = 0; c < 4; c++) { ji.push(top[c]?.[0] ?? 0); jw.push((top[c]?.[1] ?? 0) / sum); }
    }
    idx.push(k);
  }
  const count = pos.length / 3, shapes = morph.map(([s, mix]) => { const f = new Float32Array(count * 3); first.forEach((i, k) => { p.set(0, 0, 0); for (const [a, w] of mix) p.add(N.set(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]).multiplyScalar(w)); p.transformDirection.call(p, o.bindMatrix); const L = Math.hypot(...mix.reduce((e, [a, w]) => [e[0] + a[i * 3] * w, e[1] + a[i * 3 + 1] * w, e[2] + a[i * 3 + 2] * w], [0, 0, 0])); f.set([p.x * L, p.y * L, p.z * L].map((x) => (L ? x * 0.01 * size : 0)), k * 3); }); return [s, f]; });
  const height = Math.max(...pos.filter((_, i) => i % 3 === 1)), worst = Math.max(...shapes.map(([, f]) => f.reduce((a, x) => Math.max(a, Math.abs(x)), 0))); if (height < 1.45 || height > 2.05 || worst > 0.04) throw new Error(`${name}: ${height} m tall, a shape moves ${worst} m`);
  // ---------- one picture: body, head, hair ----------
  const T = Object.fromEntries(["body", "head", "opacity"].map((t) => { const f = readdirSync(path.join(dir, "Textures")).find((x) => x.endsWith(`_${t}_color.tga`)); return [t, f && tga(path.join(dir, "Textures", f))]; }));
  const body = await fit(T.body, BODY), head = await fit(T.head, HEAD), hair = T.opacity ? await fit(T.opacity, HAIR) : null, hairA = T.opacity ? await fitA(T.opacity, HAIR) : null, rgba = Buffer.alloc(W * H * 4);
  // what each body pixel is, from the bones its triangle follows
  const region = new Uint8Array(BODY.w * BODY.h), headIn = new Uint8Array(HEAD.w * HEAD.h), zone = joints.map((k) => (/^(hand|thumb|index|middle|ring|pinky|neck|head|.*Eye)/.test(k) ? 1 : /^(foot|ball)/.test(k) ? 2 : /^(pelvis|thigh|calf)/.test(k) ? 4 : 3));
  const piece = new Map(), up = (k) => { while (piece.get(k) !== k) k = piece.get(k); return k; }, uvAt = (k) => `${uv[k * 2].toFixed(4)},${uv[k * 2 + 1].toFixed(4)}`, votes = new Map(); // a whole piece of the pattern is one garment (a jacket's hem follows the hips, and is still jacket)
  for (let k = 0; k < count; k++) piece.set(uvAt(k), uvAt(k)); for (let t = 0; t < idx.length; t += 3) for (const j of [1, 2]) piece.set(up(uvAt(idx[t + j])), up(uvAt(idx[t])));
  for (let t = 0; t < idx.length; t++) { const k = idx[t], v = votes.get(up(uvAt(k))) ?? votes.set(up(uvAt(k)), [0, 0, 0, 0, 0]).get(up(uvAt(k))); for (let j = 0; j < 4; j++) v[zone[ji[k * 4 + j]]] += jw[k * 4 + j]; }
  for (let t = 0; t < idx.length; t += 3) {
    const c = [idx[t], idx[t + 1], idx[t + 2]], pt = kind[c[0]]; if (pt === 2) continue;
    const R = rect[pt], vote = votes.get(up(uvAt(c[0]))), z = vote.indexOf(Math.max(...vote)), buf = pt ? headIn : region;
    const [a, d, e] = c.map((k) => [uv[k * 2] * W - R.x, uv[k * 2 + 1] * H - R.y]), area = (d[0] - a[0]) * (e[1] - a[1]) - (e[0] - a[0]) * (d[1] - a[1]); if (Math.abs(area) < 1e-6) continue;
    for (let y = Math.max(0, Math.floor(Math.min(a[1], d[1], e[1])) - 1); y <= Math.min(R.h - 1, Math.max(a[1], d[1], e[1]) + 1); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], d[0], e[0])) - 1); x <= Math.min(R.w - 1, Math.max(a[0], d[0], e[0]) + 1); x++) {
      const X = x + 0.5, Y = y + 0.5, u = ((d[0] - X) * (e[1] - Y) - (e[0] - X) * (d[1] - Y)) / area, v = ((e[0] - X) * (a[1] - Y) - (a[0] - X) * (e[1] - Y)) / area; if (u > -0.05 && v > -0.05 && 1 - u - v > -0.05) buf[y * R.w + x] = z || 1; }
  }
  // the skin's own colour, from the hands and the cheeks; a pixel is skin if its hue and share of red agree
  const mean = (px, w, test) => { const s = [0, 0, 0]; let c = 0; for (let i = 0; i < w.length; i++) if (test(i)) { s[0] += lin(px[i * 3]); s[1] += lin(px[i * 3 + 1]); s[2] += lin(px[i * 3 + 2]); c++; } return s.map((x) => x / c); };
  const hand = mean(body, region, (i) => region[i] === 1), cheek = mean(head, headIn, (i) => { const x = (i % HEAD.w) / HEAD.w, y = i / HEAD.w / HEAD.h; return x > 0.4 && x < 0.6 && y > 0.3 && y < 0.36; }), goal = SKIN.map(lin);
  const like = (r, g, b, m) => { const s = r + g + b + 1e-4, t = m[0] + m[1] + m[2]; return Math.max(0, 1 - Math.hypot(r / s - m[0] / t, g / s - m[1] / t, b / s - m[2] / t) / 0.13) ** 0.5 * Math.min(1, Math.max(0, s / t - 0.12) * 4); };
  const grade = (px, i, m, k) => { for (let c = 0; c < 3; c++) px[i * 3 + c] = srgb(lin(px[i * 3 + c]) * (1 + (goal[c] / m[c] - 1) * k)); };
  const skinAt = new Uint8Array(region.length);
  for (let i = 0; i < region.length; i++) if (region[i]) { const k = like(lin(body[i * 3]), lin(body[i * 3 + 1]), lin(body[i * 3 + 2]), hand), x = (i % BODY.w) / BODY.w, y = i / BODY.w / BODY.h, bare = who.bare?.some((b) => x >= b[0] && y >= b[1] && x <= b[0] + b[2] && y <= b[1] + b[3]); if (region[i] === 1 || (bare && k > 0.15)) { skinAt[i] = 1; grade(body, i, hand.map((c) => c * 1.25), region[i] === 1 ? Math.max(k, 0.6) : 1); } }
  for (let i = 0; i < headIn.length; i++) if (headIn[i]) grade(head, i, cheek, Math.min(1, like(lin(head[i * 3]), lin(head[i * 3 + 1]), lin(head[i * 3 + 2]), cheek) * 1.3)); // (hair, eyes and teeth are nothing like it, and stay)
  if (who.brown) for (const [px, len] of [[head, headIn.length], ...(hair ? [[hair, hairA.length]] : [])]) for (let i = 0; i < len; i++) { const g = 0.3 * px[i * 3] + 0.59 * px[i * 3 + 1] + 0.11 * px[i * 3 + 2], k = Math.min(1, Math.max(0, (112 - g) / 50)); for (let c = 0; c < 3; c++) px[i * 3 + c] += (g * [0.66, 0.62, 0.6][c] - px[i * 3 + c]) * k * 0.85; }
  if (who.grey) { const [ex, ey, er] = [0.2625, 0.9325, 0.021]; for (let y = 0; y < HEAD.h; y++) for (let x = 0; x < HEAD.w; x++) { const d = Math.hypot(x / HEAD.w - ex, y / HEAD.h - ey); if (d > er) continue; const i = y * HEAD.w + x, g = 0.3 * head[i * 3] + 0.59 * head[i * 3 + 1] + 0.11 * head[i * 3 + 2], k = Math.min(1, (er - d) / (er * 0.15)); [0.62, 0.4, 0.26].forEach((c, j) => { head[i * 3 + j] += (g * c - head[i * 3 + j]) * k; }); } } // brown eyes
  for (const [x, y, w, h] of who.blot ?? []) { const X0 = Math.round(x * BODY.w), Y0 = Math.round(y * BODY.h), X1 = X0 + Math.round(w * BODY.w), Y1 = Y0 + Math.round(h * BODY.h); for (let yy = Y0; yy < Y1; yy++) for (let xx = X0; xx < X1; xx++) for (let c = 0; c < 3; c++) { const l = body[(yy * BODY.w + X0 - 1 - ((xx * 7 + yy * 3) % 9)) * 3 + c], r = body[(yy * BODY.w + X1 + 1 + ((xx * 5 + yy) % 9)) * 3 + c], k = (xx - X0) / (X1 - X0); body[(yy * BODY.w + xx) * 3 + c] = l + (r - l) * k; } }
  dilate(body, region.slice(), BODY.w, BODY.h, 10); dilate(head, headIn.slice(), HEAD.w, HEAD.h, 10); if (hair) dilate(hair, hairA.map((a) => +(a > 100)), HAIR.w, HAIR.h, 12);
  const mean1 = (k) => { let t = 0, c = 0; for (let i = 0; i < region.length; i++) if (region[i] === k && !skinAt[i]) { t += 0.2126 * lin(body[i * 3]) + 0.7152 * lin(body[i * 3 + 1]) + 0.0722 * lin(body[i * 3 + 2]); c++; } return +(t / c).toFixed(4); }, cloth = { top: mean1(3), low: mean1(4) };
  const put = (r, px, a) => { for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) { const i = y * r.w + x, q = ((y + r.y) * W + x + r.x) * 4; rgba[q] = px[i * 3]; rgba[q + 1] = px[i * 3 + 1]; rgba[q + 2] = px[i * 3 + 2]; rgba[q + 3] = a(i); } };
  put(BODY, body, (i) => (skinAt[i] || region[i] === 2 || !region[i] ? 255 : region[i] === 3 ? 204 : 166)); put(HEAD, head, () => 255); if (hair) put(HAIR, hair, (i) => hairA[i]);
  const raw = { raw: { width: W, height: H, channels: 4 } }, webp = { quality: 82, alphaQuality: 100, exact: true, effort: 6 };
  const big = await sharp(rgba, raw).webp(webp).toBuffer(), small = await sharp(rgba, raw).resize(W / 2, H / 2, { kernel: "lanczos3" }).webp(webp).toBuffer();
  if (process.env.SHOW) await sharp(rgba, raw).png().toFile(path.join(process.env.SHOW, `${name}.png`));
  // ---------- the light body ----------
  const P32 = new Float32Array(pos), I32 = new Uint32Array(idx), [low, err] = MeshoptSimplifier.simplifyWithAttributes(I32, P32, 3, new Float32Array(nor), 3, [0.3, 0.3, 0.3], null, 1700 * 3, 0.05);
  const [remap, used] = MeshoptSimplifier.compactMesh(low), pick = (a, k, C) => { const f = new C(used * k); remap.forEach((to, from) => { if (to !== 0xffffffff) for (let c = 0; c < k; c++) f[to * k + c] = a[from * k + c]; }); return f; };
  // ---------- the file ----------
  const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(), arm = doc.createNode("Armature").setScale([TALL, TALL, TALL]), nodes = {}; scene.addChild(arm);
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER }); doc.createExtension(KHRMeshQuantization).setRequired(true); doc.createExtension(EXTTextureWebP).setRequired(true);
  for (const k of joints) { nodes[k] = doc.createNode(k).setTranslation(local[k].toArray()).setRotation(base[k].q.toArray()); (base[k].parent ? nodes[base[k].parent] : arm).addChild(nodes[k]); }
  const acc = (type, array, norm = false) => doc.createAccessor().setType(type).setArray(array).setNormalized(norm).setBuffer(buf), skin = doc.createSkin().setSkeleton(nodes.root).setInverseBindMatrices(acc("MAT4", new Float32Array(joints.flatMap((k) => bind[k].clone().invert().toArray())))); for (const k of joints) skin.addJoint(nodes[k]);
  const mat = doc.createMaterial(name).setRoughnessFactor(0.85).setMetallicFactor(0).setAlphaMode("MASK").setAlphaCutoff(0.45);
  const mesh = (label, I, a) => { const prim = doc.createPrimitive().setMaterial(mat).setIndices(acc("SCALAR", new Uint16Array(I))).setAttribute("POSITION", acc("VEC3", a.pos)).setAttribute("NORMAL", acc("VEC3", a.nor)).setAttribute("TEXCOORD_0", acc("VEC2", a.uv)).setAttribute("JOINTS_0", acc("VEC4", a.ji)).setAttribute("WEIGHTS_0", acc("VEC4", a.jw)), m = doc.createMesh(label).addPrimitive(prim); arm.addChild(doc.createNode(label).setMesh(m).setSkin(skin)); return [m, prim]; };
  const [near, prim] = mesh("near", I32, { pos: P32, nor: new Float32Array(nor), uv: new Float32Array(uv), ji: new Uint8Array(ji), jw: new Float32Array(jw) });
  for (const [s, f] of shapes) prim.addTarget(doc.createPrimitiveTarget(s).setAttribute("POSITION", acc("VEC3", f))); near.setExtras({ targetNames: shapes.map(([s]) => s), cloth }).setWeights(shapes.map(() => 0));
  mesh("far", low, { pos: pick(pos, 3, Float32Array), nor: pick(nor, 3, Float32Array), uv: pick(uv, 2, Float32Array), ji: pick(ji, 4, Uint8Array), jw: pick(jw, 4, Float32Array) });
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: "size" }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 13, quantizeWeight: 8 }));
  const glb = await io.writeBinary(doc); writeFileSync(path.join(OUT, `${name}.glb`), glb); writeFileSync(path.join(OUT, `${name}.webp`), big); writeFileSync(path.join(OUT, `${name}-s.webp`), small);
  console.log(name, id, "|", height.toFixed(2), "m |", I32.length / 3, "->", low.length / 3, "triangles, error", err.toFixed(4), "|", count, "->", used, "points |", glb.byteLength >> 10, "KB +", big.length >> 10, "/", small.length >> 10, "KB | cheek", cheek.map((c) => Math.round(srgb(c))).join(), "hand", hand.map((c) => Math.round(srgb(c))).join());
}
for (const [name, who] of Object.entries(PEOPLE)) if (!only.length || only.includes(name)) await convert(name, who);
