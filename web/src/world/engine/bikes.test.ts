import { expect, it } from "vitest";
import * as THREE from "three";
import { holdOn } from "./bikes";

/** A stick figure with an avatar's bone names, sitting at the origin, facing -z, arms hanging: 28 + 25 cm of arm, his own reach. */
function rider() {
  const g = new THREE.Group(), fig = new THREE.Group(); g.add(fig); fig.position.y = 0.8;
  const bone = (name: string, parent: THREE.Object3D, x: number, y: number, z: number) => { const o = new THREE.Bone(); o.name = name; o.position.set(x, y, z); parent.add(o); return o; };
  const hips = bone("Hips", fig, 0, 0, 0), spine = bone("Spine", hips, 0, 0.1, 0); bone("Neck", spine, 0, 0.5, 0);
  for (const [S, k] of [["Left", -1], ["Right", 1]] as const) {
    const arm = bone(S + "Arm", spine, k * 0.17, 0.42, 0), fore = bone(S + "ForeArm", arm, 0, -0.28, 0), hand = bone(S + "Hand", fore, 0, -0.25, 0);
    bone(S + "HandMiddle1", hand, 0, -0.09, 0); bone(S + "HandIndex1", hand, 0, -0.09, -0.025); bone(S + "HandPinky1", hand, 0, -0.08, 0.035);
    const leg = bone(S + "UpLeg", hips, k * 0.09, -0.02, 0), shin = bone(S + "Leg", leg, 0, -0.42, 0), foot = bone(S + "Foot", shin, 0, -0.42, 0); bone(S + "ToeBase", foot, 0, -0.05, -0.12);
  }
  return { g, fig, at: (n: string) => fig.getObjectByName(n)!.getWorldPosition(new THREE.Vector3()) };
}

it("a rider's hands reach both grips with bent elbows, frame after frame, and one lets go to wave", () => {
  const { g, fig, at } = rider(), spine = fig.getObjectByName("Spine")!, rest = spine.quaternion.clone();
  for (let i = 0; i < 3; i++) { // (the clip puts the spine back each frame before holdOn)
    spine.quaternion.copy(rest); holdOn(g, fig);
    for (const [S, k] of [["Left", -1], ["Right", 1]] as const) {
      expect(at(S + "Hand").distanceTo(new THREE.Vector3(k * 0.276, 1.106, -0.238))).toBeLessThan(0.01);
      expect(at(S + "Arm").distanceTo(at(S + "Hand"))).toBeLessThan(0.53 * 0.93);
    }
  }
  spine.quaternion.copy(rest); holdOn(g, fig, 1, 0);
  expect(at("RightHand").y).toBeGreaterThan(at("RightArm").y); expect(at("LeftHand").y).toBeCloseTo(1.106, 2);
});
