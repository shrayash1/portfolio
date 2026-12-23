import * as THREE from "three";
import { seeded } from "../engine/build";
import { qualityNow } from "../engine/renderer";
import type { Character } from "../engine/characters";

// The yeti, on the Mesh2Motion body (no kit has one, so his shape, his hair and his face are made here):
// the body is broadened round its own bones, thousands of hair locks grow out of it, each on the bones under it,
// and the face is a small sculpted mask that blinks, talks and smiles.

type V = THREE.Vector3;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { smoothstep, clamp, lerp } = THREE.MathUtils;
/** How far each part swells, how much it grows about its own joint, how long its hair is and which bone it flows to (metres on a 1.75 m body). */
const PARTS: [RegExp, { fat: number; grow?: number; about?: string; hair: number; to?: string }][] = [
  [/^(root|pelvis)$/, { fat: 0.13, hair: 0.1 }], [/^spine_01$/, { fat: 0.15, hair: 0.1 }], [/^spine_02$/, { fat: 0.15, hair: 0.1 }], [/^spine_03$/, { fat: 0.13, hair: 0.11 }],
  [/^neck/, { fat: 0.1, hair: 0.12 }], [/^head/, { fat: 0.045, grow: 1.42, about: "head", hair: 0.085 }],
  [/^clavicle_(.)$/, { fat: 0.11, hair: 0.12, to: "upperarm_$1" }], [/^upperarm_(.)$/, { fat: 0.085, hair: 0.12, to: "lowerarm_$1" }], [/^lowerarm_(.)$/, { fat: 0.08, hair: 0.14, to: "hand_$1" }],
  [/^(?:hand|index|middle|pinky|ring|thumb).*_(.)$/, { fat: 0.018, grow: 1.7, about: "hand_$1", hair: 0.06, to: "middle_01_$1" }],
  [/^thigh_(.)$/, { fat: 0.08, hair: 0.1, to: "calf_$1" }], [/^calf_(.)$/, { fat: 0.08, hair: 0.13, to: "foot_$1" }], [/^(?:foot|ball).*_(.)$/, { fat: 0.03, grow: 1.4, about: "foot_$1", hair: 0.08, to: "ball_$1" }],
];
const SKIN = new THREE.Color(0x8499aa), UNDER = new THREE.Color(0xb4b9c0);

/** One lock's picture: a handful of tapering strands, darker at the root. Made in code (it works without a canvas). */
let strands: THREE.DataTexture | null = null;
const strandMap = () => {
  if (strands) return strands;
  const W = 64, H = 128, d = new Uint8Array(W * H * 4), rnd = seeded(5), S = Array.from({ length: 13 }, (_, i) => ({ x: (i + 0.5) / 13 + (rnd() - 0.5) * 0.05, w: 0.052 + rnd() * 0.03, end: 0.72 + rnd() * 0.28, bend: (rnd() - 0.5) * 0.16, tone: 0.9 + rnd() * 0.1 }));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i + 0.5) / W, t = (j + 0.5) / H; let a = 0, tone = 0.8;
    for (const s of S) { const w = s.w * (t < s.end ? 1 - (t / s.end) ** 2.2 : 0), k = 1 - Math.abs(u - s.x - s.bend * t * t) / Math.max(w, 1e-4); if (k > a) { a = k; tone = s.tone * (0.86 + 0.14 * Math.min(1, k * 1.5)); } }
    d.set([tone * 255, tone * 255, tone * 255, clamp(a * 3, 0, 1) * 255], (j * W + i) * 4);
  }
  strands = new THREE.DataTexture(d, W, H); strands.colorSpace = THREE.SRGBColorSpace; strands.generateMipmaps = true; strands.minFilter = THREE.LinearMipmapLinearFilter; strands.magFilter = THREE.LinearFilter; strands.anisotropy = 4; strands.needsUpdate = true;
  return strands;
};
const furMaterial = (uTime: { value: number }) => {
  const m = new THREE.MeshStandardMaterial({ map: strandMap(), alphaTest: 0.42, vertexColors: true, roughness: 0.92, side: THREE.DoubleSide, envMapIntensity: 0.8 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = "uniform float uTime;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  transformed += normal * (uv.y * uv.y * .012 * sin(uTime * 1.7 + position.x * 9. + position.y * 7.)); // the tips stir");
    // hair is lit by the body under it (both sides alike), and the light shows through its edges
    sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", "float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;")
      .replace("#include <opaque_fragment>", "  { float rim = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.); outgoingLight += diffuseColor.rgb * rim * (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * .6; }\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => "yeti-fur"; return m;
};

/** The face: a mask over the front of the head (half sizes hx, hy, depth hz), with eyes, lids, a nose, a mouth and two small teeth.
 *  Shapes: 0 blink, 1 mouth open, 2 smile, 3 brows up. x is his left (+), y up, z out of the face. */
const EYE = { x: 0.4, y: 0.2, r: 0.27 }; // in half-widths of the face
export function faceGeometry(hx: number, hy: number, hz: number): THREE.BufferGeometry {
  const G = (x: number, y: number, cx: number, cy: number, sx: number, sy = sx) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
  const mouth = (x: number, smile: number) => -0.5 + (0.1 + 0.32 * smile) * x * x * 2 - 0.03 * smile; // the line of the lips
  const point = (x: number, y: number, open: number, smile: number, brow: number): V => {
    const lip = mouth(x, smile), inMouth = 1 - smoothstep(Math.abs(x), 0.46, 0.58), below = y < lip - 1e-4 ? 1 : 0;
    let z = Math.sqrt(Math.max(0, 1 - 0.8 * x * x - 0.6 * y * y)) * hz, dy = 0; const a = Math.abs(x);
    z += hx * (0.12 * G(a, y, 0.34, 0.6 + brow * 0.12, 0.34, 0.12) - 0.17 * G(a, y, EYE.x, EYE.y, 0.24, 0.2) + 0.24 * G(x, y, 0, -0.1, 0.25, 0.12) + 0.05 * G(x, y, 0, 0.12, 0.14, 0.25) + 0.34 * G(x, y, 0, -0.42, 0.5, 0.3) + (0.1 + 0.1 * smile) * G(a, y, 0.64, -0.2 + 0.08 * smile, 0.2)
      - 0.1 * G(a, y, 0.085, -0.19, 0.045) - 0.12 * inMouth * Math.exp(-(((y - lip) / 0.045) ** 2)));
    dy -= open * 0.26 * inMouth * below * smoothstep(1.05 + y, 0, 0.35) * hy; // the jaw drops: the dark line stretches into an open mouth
    dy += (0.1 * brow * G(a, y, 0.36, 0.5, 0.4, 0.2) + 0.07 * smile * G(a, y, 0.46, lip, 0.2)) * hy;
    return v3(x * hx, y * hy + dy, z);
  };
  const NX = 44, NY = 48, pos: number[] = [], col: number[] = [], gloss: number[] = [], index: number[] = [], sets: number[][] = [[], [], [], []], c = new THREE.Color(), t = new THREE.Color();
  const push = (p: V, colour: THREE.Color, g: number, shapes: (V | null)[]) => { pos.push(p.x, p.y, p.z); col.push(colour.r, colour.g, colour.b); gloss.push(g); shapes.forEach((s, k) => sets[k].push(s ? s.x - p.x : 0, s ? s.y - p.y : 0, s ? s.z - p.z : 0)); };
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    let x = (i / NX) * 2 - 1, y = (j / NY) * 2 - 1; [x, y] = [x * Math.sqrt(1 - (y * y) / 2), y * Math.sqrt(1 - (x * x) / 2)]; // a square of points pressed into a round face,
    { const row = -0.5 * Math.sqrt(1 - ((i / NX) * 2 - 1) ** 2 / 2); y += (mouth(x, 0.35) - row) * Math.exp(-(((y - row) / 0.25) ** 2)); } // one row of it along the lips, so the mouth opens on a clean line
    const a = Math.abs(x), lip = mouth(x, 0.35), base = point(x, y, 0, 0.35, 0);
    c.copy(SKIN).lerp(t.set(0xb4bcc4), 0.55 * G(a, y, 0.62, -0.18, 0.26) + 0.35 * G(x, y, 0, 0.62, 0.6, 0.2)).lerp(t.set(0x5a6d80), 0.6 * G(a, y, EYE.x, EYE.y, 0.27, 0.23)).lerp(t.set(0x465768), 0.75 * G(x, y, 0, -0.11, 0.23, 0.12)).lerp(t.set(0x74889a), 0.5 * G(x, y, 0, -0.5, 0.42, 0.2));
    c.lerp(t.set(0x14202e), 0.85 * G(a, y, 0.085, -0.2, 0.045)).lerp(t.set(0x2a1622), (1 - smoothstep(a, 0.48, 0.57)) * Math.exp(-(((y - lip) / 0.04) ** 2)));
    push(base, c, 0.25 * G(x, y, 0, -0.1, 0.13), [null, point(x, y, 1, 0.35, 0), point(x, y, 0, 1, 0), point(x, y, 0, 0.35, 1)]);
  }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * (NX + 1) + i; index.push(k, k + 1, k + NX + 2, k, k + NX + 2, k + NX + 1); }
  // round pieces: `turn` moves a point for the blink
  const ball = (cx: number, cy: number, cz: number, r: V, paint: (n: V) => [THREE.ColorRepresentation, number], o: { from?: number; to?: number; shut?: (n: V) => V; jaw?: boolean } = {}) => {
    const g = new THREE.SphereGeometry(1, 20, 14, 0, Math.PI * 2, o.from ?? 0, o.to ?? Math.PI), p = g.getAttribute("position"), n0 = pos.length / 3, n = v3(), at = (q: V) => v3(cx + q.x * r.x, cy + q.y * r.y, cz + q.z * r.z);
    for (let i = 0; i < p.count; i++) { n.fromBufferAttribute(p, i); const [h, gl] = paint(n), q = at(n); push(q, c.set(h), gl, [o.shut ? at(o.shut(n.clone())) : null, o.jaw ? q.clone().add(v3(0, -0.24 * hy, 0)) : null, null, null]); }
    for (const k of Array.from(g.index!.array)) index.push(n0 + k);
  };
  const r = EYE.r * hx;
  for (const s of [-1, 1]) {
    const ez = point(EYE.x, EYE.y, 0, 0.35, 0).z - r * 0.25, look = v3(-s * 0.08, 0.02, 1).normalize();
    ball(s * EYE.x * hx, EYE.y * hy, ez, v3(r, r, r), (n) => { const k = n.angleTo(look); return [k < 0.32 ? 0x0b0a10 : k < 0.62 ? 0xa8702e : k < 0.7 ? 0x3e2613 : 0xe4e8ea, 1]; });
    ball(s * EYE.x * hx + r * 0.2, EYE.y * hy + r * 0.32, ez + r * 0.93, v3(r * 0.13, r * 0.13, r * 0.06), () => [0xffffff, 1]); // a glint
    // the upper lid: a cap over the top of the eye that rolls down over it
    ball(s * EYE.x * hx, EYE.y * hy, ez, v3(r * 1.12, r * 1.12, r * 1.12), () => [0x788c9e, 0.1], { to: 0.8, shut: (n) => n.applyAxisAngle(v3(1, 0, 0), 1.35) });
    ball(s * EYE.x * hx, EYE.y * hy, ez, v3(r * 1.09, r * 1.09, r * 1.09), () => [0x70859a, 0.1], { from: 2.3, shut: (n) => n.applyAxisAngle(v3(1, 0, 0), -0.25) }); // and the lower
    ball(s * 0.2 * hx, (mouth(0.2, 0.35) - 0.015) * hy, point(0.2, mouth(0.2, 0.35) - 0.06, 0, 0.35, 0).z - 0.02 * hx, v3(0.05 * hx, 0.07 * hy, 0.045 * hx), () => [0xefe9da, 0.6], { jaw: true }); // two small blunt teeth, from below
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("aGloss", new THREE.Float32BufferAttribute(gloss, 1)); g.setIndex(index);
  g.morphAttributes.position = sets.map((s) => new THREE.Float32BufferAttribute(s, 3)); g.morphTargetsRelative = true; g.computeVertexNormals(); return g;
}
const faceMaterial = () => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
  m.onBeforeCompile = (sh) => { sh.vertexShader = "attribute float aGloss; varying float vGloss;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vGloss = aGloss;"); sh.fragmentShader = "varying float vGloss;\n" + sh.fragmentShader.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, .07, vGloss);"); };
  m.customProgramCacheKey = () => "yeti-face"; return m;
};

export interface Yeti {
  coat: THREE.SkinnedMesh; face: THREE.Mesh;
  /** After the body's own animation each frame: breath in the hair, blinks, lips, and the pose below. */
  update(t: number, dt: number): void;
  /** What he looks at (a point in the world), how far he stoops, which point his right hand reaches for (flat: laid on it, not held up to it), and what his face does. */
  look: V | null; stoop: number; reach: V | null; reachK: number; flat: boolean; talking: boolean; smile: number; brow: number;
  hand(out: V): V; eyes(out: V): V;
}

/** Turns the plain body into the yeti. `few`: fewer, wider locks (phones). Null if there is no rig. */
export function makeYeti(root: THREE.Object3D, few = false): Yeti | null {
  let found: THREE.SkinnedMesh | null = null; root.traverse((o) => { if (!found && (o as THREE.SkinnedMesh).isSkinnedMesh) found = o as THREE.SkinnedMesh; });
  if (!found) return null;
  const b: THREE.SkinnedMesh = found, bones = b.skeleton.bones, idx = (n: string) => bones.findIndex((x) => x.name === n);
  const home = bones.map((_, i) => v3().setFromMatrixPosition(new THREE.Matrix4().copy(b.skeleton.boneInverses[i]).invert())), at = (n: string) => home[idx(n)];
  if (!at("head") || !at("pelvis")) return null;
  const U = at("head").distanceTo(at("pelvis")) / 0.75, up = v3(0, 1, 0), fwd = at("foot_l") && at("ball_l") ? at("ball_l").clone().sub(at("foot_l")).setY(0).normalize() : v3(0, 0, 1), left = v3().crossVectors(up, fwd).normalize();
  const part = bones.map((x) => { for (const [re, p] of PARTS) { const m = re.exec(x.name); if (m) { const name = (s?: string) => s?.replace("$1", m[1] ?? ""), to = at(name(p.to) ?? ""); return { ...p, about: at(name(p.about) ?? "") ?? home[idx(x.name)], flow: to && to.distanceTo(home[idx(x.name)]) > 1e-4 ? to.clone().sub(home[idx(x.name)]).normalize() : v3(0, -1, 0), kind: x.name }; } } return { fat: 0, hair: 0, about: v3(), flow: v3(0, -1, 0), kind: x.name }; });

  // --- the body, broadened round its own bones ---
  const src = b.geometry, P = src.getAttribute("position"), N = src.getAttribute("normal"), n = P.count, four = (name: string) => { const a = src.getAttribute(name), o = new Float32Array(n * 4); for (let i = 0; i < n; i++) o.set([a.getX(i), a.getY(i), a.getZ(i), a.getW(i)], i * 4); return o; }, SI = new THREE.BufferAttribute(new Uint16Array(four("skinIndex")), 4), SW = new THREE.BufferAttribute(four("skinWeight"), 4);
  const pos: V[] = [], nor: V[] = [], headW = new Float32Array(n), skinW = new Float32Array(n), nm = new THREE.Matrix3().getNormalMatrix(b.bindMatrix), q = v3();
  for (let i = 0; i < n; i++) {
    const p = v3().fromBufferAttribute(P, i).applyMatrix4(b.bindMatrix), m = v3().fromBufferAttribute(N, i).applyMatrix3(nm).normalize(), out = v3(); let fat = 0, sum = 0;
    for (let k = 0; k < 4; k++) { const w = SW.getComponent(i, k); if (!w) continue; const d = part[SI.getComponent(i, k)], g = d.grow ?? 1; out.addScaledVector(q.copy(p).sub(d.about).multiplyScalar(g).add(d.about), w); fat += w * d.fat; sum += w; if (/^head/.test(d.kind)) headW[i] += w; if (/^(hand|index|middle|pinky|ring|thumb)/.test(d.kind)) skinW[i] += w; }
    pos.push(out.multiplyScalar(1 / (sum || 1)).addScaledVector(m, fat * U)); nor.push(m);
  }
  // the size of the head as it came out
  const box = new THREE.Box3(), H = at("head"); for (let i = 0; i < n; i++) if (headW[i] > 0.6) { q.copy(pos[i]).sub(H); box.expandByPoint(v3(q.dot(left), q.dot(up), q.dot(fwd))); }
  if (box.isEmpty()) box.set(v3(-0.13 * U, -0.02 * U, -0.13 * U), v3(0.13 * U, 0.3 * U, 0.15 * U));
  const hc = box.getCenter(v3()), hs = box.getSize(v3()).multiplyScalar(0.5), C = H.clone().addScaledVector(left, hc.x).addScaledVector(up, hc.y - hs.y * 0.14).addScaledVector(fwd, hc.z), hx = hs.x * 0.86, hy = hs.y * 0.62;
  const inFace = (p: V) => { q.copy(p).sub(C); return q.dot(fwd) > hs.z * 0.15 ? Math.hypot(q.dot(left) / hx, q.dot(up) / hy) : 9; }; // under 1: behind the mask
  const inv = b.bindMatrixInverse, nin = new THREE.Matrix3().getNormalMatrix(inv), body = new THREE.BufferGeometry(), bp = new Float32Array(n * 3), bn = new Float32Array(n * 3), bc = new Float32Array(n * 3), tone = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const palm = skinW[i] > 0.5 ? smoothstep(-nor[i].y, -0.1, 0.5) : 0; tone.copy(UNDER).lerp(SKIN, Math.max(palm, headW[i] > 0.5 ? 1 - smoothstep(inFace(pos[i]), 0.95, 1.15) : 0));
    if (headW[i] > 0.5 && inFace(pos[i]) < 1.05) pos[i].addScaledVector(fwd, -0.025 * U); // tucked in behind the mask
    q.copy(pos[i]).applyMatrix4(inv).toArray(bp, i * 3); q.copy(nor[i]).applyMatrix3(nin).normalize().toArray(bn, i * 3); tone.toArray(bc, i * 3);
  }
  body.setAttribute("position", new THREE.BufferAttribute(bp, 3)); body.setAttribute("normal", new THREE.BufferAttribute(bn, 3)); body.setAttribute("color", new THREE.BufferAttribute(bc, 3)); body.setAttribute("skinIndex", SI); body.setAttribute("skinWeight", SW); if (src.index) body.setIndex(src.index);
  b.geometry = body; b.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }); b.castShadow = true; b.frustumCulled = false;

  // --- the hair: locks spread evenly over the skin ---
  const rnd = seeded(17), tri = src.index ? Array.from(src.index.array) : Array.from({ length: n }, (_, i) => i), area: number[] = [], e1 = v3(), e2 = v3(); let total = 0;
  for (let k = 0; k < tri.length; k += 3) { total += e1.copy(pos[tri[k + 1]]).sub(pos[tri[k]]).cross(e2.copy(pos[tri[k + 2]]).sub(pos[tri[k]])).length() / 2; area.push(total); }
  const LOCKS = few ? 2600 : 7200, SEG = few ? 2 : 3, wide = few ? 1.6 : 1, rows = SEG + 1, lp: number[] = [], ln: number[] = [], lc: number[] = [], luv: number[] = [], li: number[] = [], lw: number[] = [], ix: number[] = [];
  const lock = (p: V, m: V, flow: V, len: number, w: number, lift: number, colour: THREE.Color, vert: number) => {
    const T = flow.clone().addScaledVector(m, -flow.dot(m)); if (T.lengthSq() < 1e-6) T.copy(up).addScaledVector(m, -up.dot(m)); T.normalize().applyAxisAngle(m, (rnd() - 0.5) * 0.9);
    const W = v3().crossVectors(m, T).normalize(), base = lp.length / 3, shade = m.clone().addScaledVector(T, 0.25).addScaledVector(W, (rnd() - 0.5) * 0.5).normalize();
    for (let r = 0; r < rows; r++) {
      const u = r / SEG, c0 = p.clone().addScaledVector(T, len * u).addScaledVector(m, len * (lift * Math.sin(Math.min(1, u * 1.15) * 2.2) - 0.06)).addScaledVector(up, -len * 0.16 * u * u), half = (w / 2) * (1 - 0.35 * u), k = lerp(0.62, 1, smoothstep(u, 0, 0.6));
      for (const s of [-1, 1]) { q.copy(c0).addScaledVector(W, s * half).applyMatrix4(inv); lp.push(q.x, q.y, q.z); q.copy(shade).applyMatrix3(nin).normalize(); ln.push(q.x, q.y, q.z); lc.push(colour.r * k, colour.g * k, colour.b * lerp(1.05 * k, 1, u)); luv.push((s + 1) / 2, u); for (let j = 0; j < 4; j++) { li.push(SI.getComponent(vert, j)); lw.push(SW.getComponent(vert, j)); } }
      if (r) { const a = base + r * 2; ix.push(a - 2, a - 1, a, a - 1, a + 1, a); }
    }
  };
  const FUR = [0xf1efea, 0xe6e4e0, 0xf6f4f0, 0xd6d9de].map((h) => new THREE.Color(h));
  for (let k = 0; k < LOCKS; k++) {
    const pick = rnd() * total; let lo = 0, hi = area.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (area[mid] < pick) lo = mid + 1; else hi = mid; }
    let u = rnd(), w = rnd(); const lean = rnd(), len = rnd(), hue = Math.floor(rnd() * 4); if (u + w > 1) { u = 1 - u; w = 1 - w; }
    const [A, B, D] = [tri[lo * 3], tri[lo * 3 + 1], tri[lo * 3 + 2]], p = v3().addScaledVector(pos[A], 1 - u - w).addScaledVector(pos[B], u).addScaledVector(pos[D], w), m = v3().addScaledVector(nor[A], 1 - u - w).addScaledVector(nor[B], u).addScaledVector(nor[D], w).normalize();
    const flow = v3(); let hair = 0; for (let j = 0; j < 4; j++) { const d = part[SI.getComponent(A, j)], sw = SW.getComponent(A, j); flow.addScaledVector(d.flow, sw); hair += d.hair * sw; }
    if (skinW[A] > 0.5 && m.y < 0.15) continue; // bare palms and fingertips
    if (headW[A] > 0.5) { const f = inFace(p); if (f < 0.93) continue; flow.copy(p).sub(C); const back = flow.dot(fwd); flow.addScaledVector(fwd, -back).normalize().multiplyScalar(0.8).addScaledVector(fwd, -0.7).addScaledVector(up, m.y > 0.6 ? 0.5 : -0.35); if (f < 1.25 && m.y > 0.1) flow.addScaledVector(fwd, 1.1); hair *= f < 1.6 ? 1.3 : 1; } // swept back from the face, a ruff round it
    lock(p, m, flow, hair * U * (0.75 + 0.5 * len), 0.052 * U * wide * (0.8 + 0.4 * lean), 0.2 + 0.2 * lean, FUR[hue], A);
  }
  // brows and a beard, on the mask itself
  const headV = headW.findIndex((w) => w > 0.9), on = (x: number, y: number, z: number) => C.clone().addScaledVector(left, x * hx).addScaledVector(up, y * hy).addScaledVector(fwd, z);
  if (headV >= 0) {
    for (const s of [-1, 1]) for (let k = 0; k < 9; k++) lock(on(s * (0.14 + k * 0.06), 0.74 - 0.018 * k + 0.05 * Math.sin((k / 8) * Math.PI), hs.z * (0.98 - 0.035 * k)), fwd.clone().addScaledVector(up, 0.35).normalize(), left.clone().multiplyScalar(s).addScaledVector(up, 0.45 - k * 0.06), 0.055 * U, 0.034 * U, 0.3, FUR[k % 3], headV);
    for (let k = 0; k < 22; k++) { const x = (k / 21) * 1.5 - 0.75; lock(on(x, -0.86 + 0.24 * x * x - (k % 2) * 0.08, hs.z * (0.98 - 0.42 * x * x)), fwd.clone().addScaledVector(left, x * 0.6).normalize(), v3(x * 0.25, -1, 0), (0.12 + 0.03 * (k % 3)) * U, 0.05 * U, 0.24, FUR[k % 4], headV); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(lp, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(ln, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(lc, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(luv, 2)); g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(li, 4)); g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(lw, 4)); g.setIndex(ix);
  const uTime = { value: 0 }, coat = new THREE.SkinnedMesh(g, furMaterial(uTime)); coat.name = "yeti-coat"; coat.position.copy(b.position); coat.quaternion.copy(b.quaternion); coat.scale.copy(b.scale);
  b.parent!.add(coat); coat.bind(b.skeleton, b.bindMatrix); coat.frustumCulled = false; coat.receiveShadow = true;

  // --- the face, riding on the head bone ---
  const headB = bones[idx("head")], face = new THREE.Mesh(faceGeometry(hx, hy, hs.z), faceMaterial()); face.name = "yeti-face"; face.frustumCulled = false; face.receiveShadow = true; face.updateMorphTargets();
  new THREE.Matrix4().makeBasis(left, up, fwd).setPosition(C).premultiply(b.skeleton.boneInverses[idx("head")]).decompose(face.position, face.quaternion, face.scale); headB.add(face);

  // --- the pose over the clip ---
  const wq = new THREE.Quaternion(), pq = new THREE.Quaternion(), rq = new THREE.Quaternion(), a = v3(), d = v3(), f = v3(), Q = new THREE.Quaternion(), turned = new THREE.Quaternion(), still = new THREE.Quaternion();
  const spin = (bone: THREE.Object3D, by: THREE.Quaternion) => { bone.parent!.getWorldQuaternion(pq); bone.getWorldQuaternion(wq); bone.quaternion.copy(pq.invert().multiply(rq.copy(by).multiply(wq))); bone.updateWorldMatrix(false, true); }; // turns a bone by a rotation given in the world
  const aim = (from: string, to: string, target: V, k: number) => { const i = idx(from), j = idx(to); if (i < 0 || j < 0) return; bones[i].getWorldPosition(a); bones[j].getWorldPosition(d).sub(a).normalize(); f.copy(target).sub(a).normalize(); spin(bones[i], Q.setFromUnitVectors(d, f).slerp(still, 1 - k)); };
  const wave = seeded(9), shapes = () => face.morphTargetInfluences ?? []; let blink = 2, shut = 0, was = 0;
  const y: Yeti = {
    coat, face, look: null, stoop: 0, reach: null, reachK: 0, flat: false, talking: false, smile: 0, brow: 0,
    hand: (o) => bones[Math.max(0, idx("hand_r"))].getWorldPosition(o), eyes: (o) => o.set(0, EYE.y * hy, hs.z).applyMatrix4(face.matrixWorld),
    update(t, dt) {
      uTime.value = t; root.updateWorldMatrix(true, true);
      if (y.stoop > 0.001) { const side = a.set(1, 0, 0).applyQuaternion(root.getWorldQuaternion(wq)).clone(); for (const [name, k] of [["spine_01", 0.3], ["spine_02", 0.3], ["spine_03", 0.22], ["neck_01", -0.2]] as const) if (idx(name) >= 0) spin(bones[idx(name)], Q.setFromAxisAngle(side, k * y.stoop)); }
      if (y.reach && y.reachK > 0.001 && idx("hand_r") >= 0) { // the elbow bends as it must for the hand to end up there
        const S = bones[idx("upperarm_r")].getWorldPosition(v3()), E = bones[idx("lowerarm_r")].getWorldPosition(v3()), h = bones[idx("hand_r")].getWorldPosition(v3()), l1 = S.distanceTo(E), l2 = E.distanceTo(h), to = y.reach.clone().sub(S), D = Math.min(to.length(), (l1 + l2) * 0.985), dir = to.normalize(), c = clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), pole = v3(0, -1, 0).addScaledVector(dir, dir.y).normalize();
        aim("upperarm_r", "lowerarm_r", S.clone().addScaledVector(dir, c * l1).addScaledVector(pole, Math.sqrt(1 - c * c) * l1), y.reachK); aim("lowerarm_r", "hand_r", S.clone().addScaledVector(dir, D), y.reachK);
        aim("hand_r", "middle_01_r", y.reach.clone().addScaledVector(dir, 0.5).add(v3(0, y.flat ? -0.25 : 0.9, 0)), y.reachK * 0.85);
      }
      // his head follows what he looks at, as far as a neck goes
      Q.identity(); if (y.look) { face.getWorldPosition(a); f.set(0, 0, 1).transformDirection(face.matrixWorld); d.copy(y.look).sub(a).normalize(); Q.setFromUnitVectors(f, d); const angle = 2 * Math.acos(Math.min(1, Math.abs(Q.w))); if (angle > 0.95) Q.slerp(still, 1 - 0.95 / angle); }
      turned.slerp(Q, 1 - Math.exp(-dt * 4)); spin(headB, rq.copy(turned).clone());
      blink -= dt; if (blink < 0) { blink = 2 + wave() * 3.5; shut = 1; } shut = Math.max(0, shut - dt * 6);
      const lips = y.talking ? clamp(0.35 + 0.4 * Math.sin(t * 13) + 0.3 * Math.sin(t * 7.3 + 1), 0, 1) : 0, s = shapes(); was += (lips - was) * (1 - Math.exp(-dt * 18));
      s[0] = Math.sin(shut * Math.PI); s[1] = was; s[2] = clamp(y.smile, 0, 1); s[3] = clamp(y.brow, 0, 1);
    },
  };
  return y;
}

/** Dresses a loaded character as the yeti; his hair, face and pose then follow every update of the body. */
export function growYeti(c: Character): Yeti | null {
  const y = makeYeti(c.root, qualityNow === "lite"), body = c.update; let t = 0;
  c.update = (dt) => { body(dt); t += dt; if (c.root.visible) y?.update(t, dt); };
  return y;
}
