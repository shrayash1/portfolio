import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rbox, tint } from "./build";

/** A school backpack on the avatar's upper back (code-made: no kit has one), carried by its spine; the rig faces +z, at rest. */
export function backpack(model: THREE.Object3D) {
  const spine = model.getObjectByName("Spine2"); if (!spine) return;
  const parts: THREE.BufferGeometry[] = [], add = (g: THREE.BufferGeometry, hex: number, x: number, y: number, z: number, rx = 0) => parts.push(tint(g, hex).rotateX(rx).translate(x, y, z).deleteAttribute("uv"));
  add(rbox(0.29, 0.4, 0.15, 0.07), 0x2b2f33, 0, 0, -0.075); add(rbox(0.23, 0.19, 0.06, 0.03), 0x24282b, 0, -0.08, -0.165); add(rbox(0.25, 0.12, 0.13, 0.05), 0x32373b, 0, 0.14, -0.085, 0.12); // the bag, its pocket, the lid
  add(new THREE.BoxGeometry(0.2, 0.012, 0.012), 0x8d9296, 0, 0.005, -0.196); add(new THREE.BoxGeometry(0.24, 0.01, 0.012), 0x8d9296, 0, 0.09, -0.156); add(new THREE.TorusGeometry(0.03, 0.007, 6, 12, Math.PI), 0x1b1d1f, 0, 0.2, -0.06); // zips and the loop
  for (const s of [-1, 1]) { // the straps: over the shoulder, down the chest and back under the arm
    const c = new THREE.CatmullRomCurve3([[0.09, 0.15, -0.02], [0.1, 0.2, 0.06], [0.112, 0.17, 0.125], [0.118, 0.05, 0.172], [0.135, -0.08, 0.155], [0.155, -0.15, 0.07], [0.12, -0.16, -0.03]].map(([x, y, z]) => new THREE.Vector3(x * s, y, z)));
    const g = new THREE.TubeGeometry(c, 22, 0.021, 5, false); add(g, 0x26292c, 0, 0, 0);
  }
  const pack = new THREE.Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  pack.name = "backpack"; pack.castShadow = pack.receiveShadow = true; model.updateMatrixWorld(true);
  const at = model.worldToLocal(spine.getWorldPosition(new THREE.Vector3())); pack.position.set(0, at.y + 0.02, at.z - 0.055); model.add(pack); pack.updateMatrixWorld(true); spine.attach(pack);
}

/** The player's pick in the pause menu: Auto = where the chapter wears it (Chapter.bag; never with the suit). */
export type BagPick = "auto" | "on" | "off";

/** The avatar's bag, on or off. */
export function wearBag(root: THREE.Object3D, on: boolean) { const b = root.getObjectByName("backpack"); if (b) b.visible = on; }
