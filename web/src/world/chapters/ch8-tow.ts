import * as THREE from "three";
import type { CarModel } from "./ch8-cars";

// The tow job's broken-down car: one of Quaternius's cars (q-NormalCar2) in dusty, faded paint, hazards blinking; broken
// down its bonnet is up, on the hook it's shut and a short strap runs from your rear bumper to its nose. Boxes stand in
// until the car models load. Nose -z, like every car.

export const TOW_MODEL = 17; // Vehicle.model: q-NormalCar2 (car-1, car-2, the truck, police, Kenney's 12, then Quaternius's)
const DUST = 0x9a8f78, HALF = 2.2; // the faded paint; half a car's length

export function makeTowRig(scene: THREE.Scene) {
  const g = new THREE.Group(), car = new THREE.Group(); g.add(car);
  const hazard = new THREE.MeshBasicMaterial({ color: 0xffa31a, toneMapped: false }), dark = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.8 });
  const paint = new THREE.MeshStandardMaterial({ color: DUST, roughness: 0.85, metalness: 0.1 });
  // the stand-in: a hatchback in boxes
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; car.add(o); return o; };
  box(1.7, 0.6, 3.9, 0, 0.62, 0, paint); box(1.5, 0.5, 2.0, 0, 1.15, 0.2, paint);
  // the bonnet, hinged at the windscreen: up while broken down
  const hinge = new THREE.Group(); hinge.position.set(0, 0.95, -0.55); g.add(hinge);
  const bonnet = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 1.3), paint); bonnet.position.set(0, 0, -0.65); bonnet.castShadow = true; hinge.add(bonnet);
  // hazards: four corner lamps
  const lamps = [[-0.72, -2.15], [0.72, -2.15], [-0.72, 2.15], [0.72, 2.15]].map(([x, z]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.06), hazard); l.position.set(x, 0.78, z); g.add(l); return l; });
  // the strap: nose to your rear bumper
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 1), dark); strap.position.set(0, 0.48, -HALF - 0.5); g.add(strap);
  g.visible = false; scene.add(g);
  return {
    group: g,
    /** The real car in place of the boxes (its wheels on their hubs, the paint dusty through the paint mask). */
    setModel(m: CarModel | null) {
      if (!m) return;
      car.clear();
      const body = new THREE.InstancedMesh(m.body, m.material, 1); body.setMatrixAt(0, new THREE.Matrix4()); body.setColorAt(0, new THREE.Color(DUST)); body.castShadow = true; car.add(body);
      for (const w of m.wheels) { const o = new THREE.Mesh(w.geo, m.material); o.position.copy(w.hub); if (w.hub.x > 0) o.rotation.y = Math.PI; car.add(o); }
      paint.color.setHex(DUST);
    },
    /** Each frame: "kerb" (broken down: bonnet up) or "hook" (towed: bonnet shut, the strap showing gap m long), hazards blinking at t. */
    pose(state: "kerb" | "hook", t: number, gap = 1) {
      hinge.rotation.x = state === "kerb" ? 0.9 : 0; hinge.visible = state === "kerb";
      const on = Math.floor(t * 1.6) % 2 === 0; for (const l of lamps) l.visible = on;
      strap.visible = state === "hook"; strap.scale.z = gap; strap.position.z = -HALF - gap / 2;
    },
  };
}
