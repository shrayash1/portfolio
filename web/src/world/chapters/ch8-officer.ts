import * as THREE from "three";
import type { Character } from "../engine/characters";
import { wear } from "../engine/person";

// A police officer for Ch.8: one of the game's people in navy from collar to cuff (the picture they wear says which pixels are
// cloth, engine/person.ts), a peaked cap on the head bone and a gold badge on the chest. Generic: no department, no real insignia.

export const NAVY = 0x151d36, GOLD = 0xd8b04a;

/** Dresses a loaded person as an officer (in place; they must still be at their rest pose, at the origin). */
export function dressOfficer(c: Character): void {
  c.root.updateMatrixWorld(true); wear(c.root, { top: NAVY, low: 0x12182b });
  const at = (n: string) => c.root.getObjectByName(n), h = at("head"), ch = at("spine_03"), eye = at("LeftEye");
  if (h) { // a peaked cap: band, crown wider than it, peak (to the front, -z); worn a little above the eyes
    const cap = new THREE.Group(), navy = new THREE.MeshStandardMaterial({ color: NAVY, roughness: 0.75 }), black = new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.6 }), gold = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.7, roughness: 0.3 });
    const crown = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.085], [0.09, 0.083], [0.132, 0.07], [0.138, 0.058], [0.11, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)), 20), navy); crown.rotation.x = -0.09;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.109, 0.106, 0.045, 20), black); band.position.y = 0.005;
    const peak = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.112, 0.01, 16, 1, false, Math.PI * 0.5, Math.PI), black); peak.scale.z = 0.62; peak.position.set(0, -0.022, -0.072); peak.rotation.x = -0.3;
    const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.008, 6).rotateX(Math.PI / 2), gold); emblem.position.set(0, 0.04, -0.122);
    cap.add(crown, band, peak, emblem); cap.scale.set(0.94, 1, 1.1); for (const m of cap.children) m.castShadow = true;
    const hp = new THREE.Vector3().setFromMatrixPosition(h.matrixWorld), e = eye ? new THREE.Vector3().setFromMatrixPosition(eye.matrixWorld) : hp.clone().add(new THREE.Vector3(0, 0.1, -0.08));
    cap.position.set(hp.x, e.y + 0.072, e.z + 0.088); c.root.add(cap); c.root.updateMatrixWorld(true);
    h.attach(cap); // keeps its place, now riding on the head
  }
  if (ch) { // a gold badge, left chest
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.022, 6), new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.75, roughness: 0.3, side: THREE.DoubleSide }));
    const cp = new THREE.Vector3().setFromMatrixPosition(ch.matrixWorld);
    badge.position.set(cp.x - 0.085, cp.y + 0.07, cp.z - 0.165); badge.rotation.y = Math.PI; c.root.add(badge); c.root.updateMatrixWorld(true);
    ch.attach(badge);
  }
}
