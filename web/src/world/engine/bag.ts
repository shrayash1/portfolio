import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rbox, tint } from "./build";

/** The skin of the clothes over the chest and back, as the model stands now: triangles in world space, no arms, neck or head. */
function shirt(model: THREE.Object3D) {
  let mesh: THREE.SkinnedMesh | null = null, most = 0; const own = /Spine|Hips|Shoulder/;
  model.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const si = m.geometry.getAttribute("skinIndex"), sw = m.geometry.getAttribute("skinWeight"); let n = 0; for (let i = 0; i < si.count; i += 7) if (sw.getX(i) > 0.4 && /Spine/.test(m.skeleton.bones[si.getX(i)].name)) n++; if (n > most) { most = n; mesh = m; } });
  const m = mesh as THREE.SkinnedMesh | null; if (!m) return null;
  const si = m.geometry.getAttribute("skinIndex") as THREE.BufferAttribute, sw = m.geometry.getAttribute("skinWeight") as THREE.BufferAttribute, count = si.count, at = new Float32Array(count * 3), on = new Uint8Array(count), v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    let w = 0; for (let k = 0; k < 4; k++) if (own.test(m.skeleton.bones[si.getComponent(i, k)].name)) w += sw.getComponent(i, k);
    m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).toArray(at, i * 3); on[i] = w > 0.45 ? 1 : 0;
  }
  const ix = m.geometry.index, tris: number[] = [], n = ix ? ix.count : count; for (let t = 0; t < n; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => (ix ? ix.getX(t + k) : t + k)); if (on[a] && on[b] && on[c]) tris.push(a, b, c); }
  const ray = new THREE.Ray(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), H = new THREE.Vector3();
  /** The outermost cloth from `c` along `d` (both world), and the nearest vertex there. */
  const hit = (c: THREE.Vector3, d: THREE.Vector3) => {
    ray.origin.copy(c).addScaledVector(d, 0.8); ray.direction.copy(d).negate(); let best = 0.8, vert = -1;
    for (let t = 0; t < tris.length; t += 3) { A.fromArray(at, tris[t] * 3); B.fromArray(at, tris[t + 1] * 3); C.fromArray(at, tris[t + 2] * 3); if (!ray.intersectTriangle(A, B, C, false, H)) continue; const k = H.distanceTo(ray.origin); if (k < best) { best = k; vert = [A, B, C].map((p, i) => [p.distanceTo(H), tris[t + i]]).sort((p, q) => p[0] - q[0])[0][1]; } }
    return vert < 0 ? null : { p: ray.at(best, new THREE.Vector3()), vert };
  };
  return { mesh: m, hit, at };
}

/** A school backpack (code-made: no kit has one), fitted to the avatar as it stands (at rest, facing +z): the bag lies on the
 *  back and rides the spine; the straps lie on the clothes themselves and bend with them. */
export function backpack(model: THREE.Object3D) {
  model.updateMatrixWorld(true); const spine = model.getObjectByName("Spine2"), cloth = shirt(model), W = (n: string) => model.getObjectByName(n)?.getWorldPosition(new THREE.Vector3()); if (!spine) return;
  const s2 = W("Spine2")!, arm = W("LeftArm") ?? s2.clone().add(new THREE.Vector3(0.17, 0.13, 0)), mid = s2.x, wide = arm.x - mid, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  // the bag: against the back where it stands out most, tipped like the back is
  const behind = [0.12, -0.16].map((y) => Math.min(...[-0.07, 0.07].map((x) => cloth?.hit(V(mid + x, s2.y + y, s2.z), V(0, 0, -1))?.p.z ?? s2.z - 0.12))), tip = Math.atan2(behind[0] - behind[1], 0.28), y0 = s2.y - 0.02, z0 = (behind[0] + behind[1]) / 2 + 0.006;
  const parts: THREE.BufferGeometry[] = [], add = (g: THREE.BufferGeometry, hex: number, x: number, y: number, z: number, rx = 0) => parts.push(tint(g, hex).rotateX(rx).translate(x, y, z).deleteAttribute("uv"));
  add(rbox(0.29, 0.4, 0.15, 0.07), 0x2b2f33, 0, 0, -0.075); add(rbox(0.23, 0.19, 0.06, 0.03), 0x24282b, 0, -0.08, -0.165); add(rbox(0.25, 0.12, 0.13, 0.05), 0x32373b, 0, 0.14, -0.085, 0.12); // the bag, its pocket, the lid
  add(new THREE.BoxGeometry(0.2, 0.012, 0.012), 0x8d9296, 0, 0.005, -0.196); add(new THREE.BoxGeometry(0.24, 0.01, 0.012), 0x8d9296, 0, 0.09, -0.156); add(new THREE.TorusGeometry(0.03, 0.007, 6, 12, Math.PI), 0x1b1d1f, 0, 0.2, -0.06); // zips and the loop
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), pack = new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!, mat);
  pack.name = "backpack"; pack.castShadow = pack.receiveShadow = true; pack.position.set(mid, y0, z0); pack.rotation.x = -tip; pack.updateMatrixWorld(true); spine.attach(pack);
  if (!cloth) return;
  const pos: number[] = [], nor: number[] = [], skin: number[] = [], wt: number[] = [], col: number[] = [], idx: number[] = [], si = cloth.mesh.geometry.getAttribute("skinIndex") as THREE.BufferAttribute, sw = cloth.mesh.geometry.getAttribute("skinWeight") as THREE.BufferAttribute, tone = new THREE.Color(0x26292c);
  const m4 = new THREE.Matrix4(), sum = new THREE.Matrix4(), part = new THREE.Matrix4();
  const undo = (vert: number) => { sum.elements.fill(0); for (let k = 0; k < 4; k++) { const b = si.getComponent(vert, k), w = sw.getComponent(vert, k); part.multiplyMatrices(cloth.mesh.skeleton.bones[b].matrixWorld, cloth.mesh.skeleton.boneInverses[b]); for (let e = 0; e < 16; e++) sum.elements[e] += part.elements[e] * w; } return m4.copy(sum).multiply(cloth.mesh.bindMatrix).invert(); }; // (from where it is now back to where the skin was bound)
  for (const s of [-1, 1]) {
    // round the shoulder in a slice of the body, then under the arm and back to the bag; every point laid on the cloth
    const cy = arm.y - 0.13, x = wide * 0.56, path: { p: THREE.Vector3; vert: number }[] = [];
    for (let i = 0; i <= 26; i++) {
      const u = i / 26, a = THREE.MathUtils.lerp(128, -8, Math.min(1, u / 0.62)) * (Math.PI / 180), k = THREE.MathUtils.smoothstep(u, 0.5, 1), b = THREE.MathUtils.lerp(0, 128, THREE.MathUtils.clamp((u - 0.56) / 0.44, 0, 1)) * (Math.PI / 180);
      const d = V(0, Math.sin(a), Math.cos(a)).lerp(V(s * Math.sin(b), 0, Math.cos(b)), k).normalize(), c = V(mid + s * x * (1 - 0.55 * k), cy - 0.15 * THREE.MathUtils.smoothstep(u, 0.45, 0.95), s2.z + 0.01), h = cloth.hit(c, d); if (h) path.push(h);
    }
    if (path.length < 8) continue;
    for (let r = 0; r < 2; r++) for (let i = 1; i < path.length - 1; i++) path[i].p.lerp(path[i - 1].p.clone().add(path[i + 1].p).multiplyScalar(0.5), 0.5);
    const inside = V(mid, s2.y, s2.z), bagAt = (px: number, py: number) => pack.localToWorld(V(px, py, -0.03)); path.unshift({ p: bagAt(s * 0.09, 0.15), vert: path[0].vert }); path.push({ p: bagAt(s * 0.125, -0.15), vert: path[path.length - 1].vert });
    const N = path.length, n0 = pos.length / 3;
    path.forEach(({ p, vert }, i) => {
      const t = path[Math.min(N - 1, i + 1)].p.clone().sub(path[Math.max(0, i - 1)].p).normalize(), out = p.clone().sub(V(inside.x + (p.x - inside.x) * 0.55, THREE.MathUtils.clamp(p.y, s2.y - 0.2, arm.y - 0.1), inside.z)); out.addScaledVector(t, -out.dot(t)).normalize();
      const across = V(0, 0, 0).crossVectors(t, out), back = undo(vert), rot = new THREE.Matrix3().getNormalMatrix(back), half = 0.021;
      for (const [w, h] of [[-half, -0.004], [-half, 0.009], [half, 0.009], [half, -0.004]]) { const q = p.clone().addScaledVector(across, w).addScaledVector(out, h); pos.push(...q.applyMatrix4(back).toArray()); nor.push(...out.clone().addScaledVector(across, Math.sign(w) * 0.5).applyMatrix3(rot).normalize().toArray()); for (let k = 0; k < 4; k++) { skin.push(si.getComponent(vert, k)); wt.push(sw.getComponent(vert, k)); } col.push(tone.r, tone.g, tone.b); }
      if (i) for (let k = 0; k < 4; k++) { const a = n0 + (i - 1) * 4 + k, b = n0 + (i - 1) * 4 + ((k + 1) % 4); idx.push(a, a + 4, b, b, a + 4, b + 4); }
    });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(skin, 4)); g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(wt, 4)); g.setIndex(idx);
  const straps = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })); straps.name = "straps"; straps.castShadow = straps.receiveShadow = true; straps.frustumCulled = false;
  straps.position.copy(cloth.mesh.position); straps.quaternion.copy(cloth.mesh.quaternion); straps.scale.copy(cloth.mesh.scale); cloth.mesh.parent!.add(straps); straps.updateMatrixWorld(true); straps.bind(cloth.mesh.skeleton, cloth.mesh.bindMatrix);
}

/** The player's pick in the pause menu: Auto = where the chapter wears it (Chapter.bag; never with the suit). */
export type BagPick = "auto" | "on" | "off";

/** The avatar's bag, on or off. */
const worn = new WeakMap<THREE.Object3D, boolean>();
export function wearBag(root: THREE.Object3D, on: boolean) { if (worn.get(root) === on) return; worn.set(root, on); /* (asked every frame) */ for (const n of ["backpack", "straps"]) { const b = root.getObjectByName(n); if (b) b.visible = on; } }
