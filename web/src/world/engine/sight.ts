import * as THREE from "three";
import { qualityNow } from "./renderer";

// Only what the camera sees is worked on (the old open-world trick): a person outside the picture keeps still and isn't
// drawn, one far away moves in fewer steps. Settled at each picture, once its camera is final: a cut never shows a gap.
export type Seen = { root: THREE.Object3D; model: THREE.Object3D; every: number }; // every: moved every n-th frame; 0: out of the picture
const people = new Set<Seen>(), frustum = new THREE.Frustum(), eye = new THREE.Vector3(), eye2 = new THREE.Vector3(), ball = new THREE.Sphere(), m4 = new THREE.Matrix4();

const rest = () => {};

export function watchFor(root: THREE.Object3D, model: THREE.Object3D): Seen { const s = { root, model, every: 1 }; people.add(s); return s; }
export const forgetPeople = () => { people.clear(); all = true; };
/** Drawn at all: neither it nor anything it stands in is hidden. */
export const shown = (o: THREE.Object3D | null): boolean => { for (; o; o = o.parent) if (!o.visible) return false; return true; };

let all = true; // (before the first picture, and in films: everything counts as seen)
/** Whether something r metres round (x, y, z) was in the last picture. */
export const inSight = (x: number, y: number, z: number, r: number) => all || frustum.intersectsSphere(ball.set(eye2.set(x, y, z), r));

/** Settles who is in this camera's picture. film: a cutscene or a talk, whose cameras jump: whoever is about keeps moving, in the picture or not. */
export function look(camera: THREE.Camera, film: boolean): void {
  camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); eye.setFromMatrixPosition(camera.matrixWorld); all = film;
  for (const s of people) {
    const d = ball.center.setFromMatrixPosition(s.root.matrixWorld).distanceTo(eye), drawn = shown(s.root); ball.center.y += 1;
    ball.radius = d < 25 ? 5 : 2; // near you: with room for a shadow that falls into the picture
    const seen = (film || d < (qualityNow === "lite" ? 45 : 110)) && frustum.intersectsSphere(ball); // (farther off a person is a few dots)
    s.every = !drawn ? 1 : film ? (seen ? 1 : d < 30 ? 3 : 0) : !seen ? 0 : d < 22 ? 1 : d < 45 ? 2 : 3; // (hidden by its chapter: ready to move the moment it is shown)
    s.model.visible = seen; if (seen && drawn) delete (s.model as Partial<THREE.Object3D>).updateMatrixWorld; else s.model.updateMatrixWorld = rest; // (three works out every bone of everyone each picture, hidden or not: matrixWorldAutoUpdate doesn't stop it under a parent that moves)
  }
}
