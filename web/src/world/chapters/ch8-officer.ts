import * as THREE from "three";
import type { Character } from "../engine/characters";

// A police officer for Ch.8, from one of the young Mesh2Motion PSX models (CC0, already in journey/npcs/): the clothes
// recoloured to a navy uniform (head and hands keep their own texture), black shoes, a peaked cap on the head bone and a
// gold badge on the chest. Generic: no department, no real insignia. (Mesh2Motion also lists CC0 "Police Male" and
// "Police Female" PSX models; swap them in when they're added to journey/npcs/.)

export const NAVY = 0x1d2a4a, SHOES = 0x111216, GOLD = 0xd8b04a;

/** Which part of the uniform a point at (x, y) is (model space; h0..h1 the model's height): "skin" (head, hands), "shoe", "cloth". Pure. */
export function uniformPart(x: number, y: number, h0: number, h1: number, halfWidth: number): "skin" | "shoe" | "cloth" {
  const t = (y - h0) / (h1 - h0);
  if (t > 0.865) return "skin"; // the head (the shoulders below it are uniform)
  if (t < 0.055) return "shoe";
  if (Math.abs(x) > halfWidth * 0.72 && t > 0.35 && t < 0.62) return "skin"; // the hands, at the ends of the arms
  return "cloth";
}

/** Dresses a loaded Mesh2Motion character as an officer (in place; it must still be at its rest pose, at the origin). */
export function dressOfficer(c: Character): void {
  c.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(c.root), top = box.max.y;
  let head: THREE.Object3D | null = null, chest: THREE.Object3D | null = null;
  c.root.traverse((o) => {
    if (o.name === "head") head = o; if (o.name === "spine_03") chest = o;
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    const g = m.geometry.clone(), p = g.getAttribute("position"); // our own copy: the cached model is shared with other people
    g.computeBoundingBox();
    const b = g.boundingBox!, half = Math.max(Math.abs(b.min.x), Math.abs(b.max.x)), index = g.index ? Array.from(g.index.array) : [...Array(p.count).keys()];
    const parts: number[][] = [[], [], []]; // skin (its own texture), cloth (navy), shoes (black)
    for (let i = 0; i < index.length; i += 3) {
      const [a, bb, cc] = [index[i], index[i + 1], index[i + 2]];
      const x = (p.getX(a) + p.getX(bb) + p.getX(cc)) / 3, y = (p.getY(a) + p.getY(bb) + p.getY(cc)) / 3;
      const k = uniformPart(x, y, b.min.y, b.max.y, half);
      parts[k === "skin" ? 0 : k === "cloth" ? 1 : 2].push(a, bb, cc);
    }
    g.setIndex(parts.flat()); g.clearGroups();
    let start = 0; parts.forEach((q, k) => { g.addGroup(start, q.length, k); start += q.length; });
    const skin = Array.isArray(m.material) ? m.material[0] : m.material;
    m.geometry = g;
    m.material = [skin, new THREE.MeshStandardMaterial({ color: NAVY, roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: SHOES, roughness: 0.5 })];
  });
  const h = head as THREE.Object3D | null, ch = chest as THREE.Object3D | null;
  if (h) { // a peaked cap: crown, band, peak (to the front, -z)
    const cap = new THREE.Group(), navy = new THREE.MeshStandardMaterial({ color: NAVY, roughness: 0.6 }), black = new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.3 });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.11, 0.08, 14), navy); crown.position.y = 0.05;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.035, 14), black); band.position.y = 0.0;
    const peak = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 14, 1, false, Math.PI * 0.5, Math.PI), black); peak.scale.set(1, 1, 0.7); peak.position.set(0, -0.012, -0.06);
    const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.01), new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.7, roughness: 0.3 })); emblem.position.set(0, 0.035, -0.118);
    cap.add(crown, band, peak, emblem);
    const hp = new THREE.Vector3().setFromMatrixPosition(h.matrixWorld);
    cap.position.set(hp.x, top - 0.065, hp.z); c.root.add(cap); c.root.updateMatrixWorld(true);
    h.attach(cap); // keeps its place, now riding on the head
  }
  if (ch) { // a gold badge, left chest
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.035, 6), new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.75, roughness: 0.3, side: THREE.DoubleSide }));
    const cp = new THREE.Vector3().setFromMatrixPosition(ch.matrixWorld);
    badge.position.set(cp.x + 0.08, cp.y + 0.06, cp.z - 0.14); badge.rotation.y = Math.PI; c.root.add(badge); c.root.updateMatrixWorld(true);
    ch.attach(badge);
  }
}
