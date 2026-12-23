import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { prop, kenneyCar } from "../engine/kit-props";
import { floatGeo } from "./ch8-kits";

// Ch.7 airside polish for Tribhuvan: apron slabs and paint, edge lights, wind sock, fence, hangars, a jet bridge, the
// terminal's glass, and a few kit service vehicles. Pure additions on top of the set (no rnd() draws, nothing the story
// uses moves): it only calls the set's own bucket helper `c`, so it costs no new draw calls but the "glow" lights.
type C = (key: string, geo: THREE.BufferGeometry, color: number, ...a: number[]) => void;
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = (r: number, h: number, n = 10) => new THREE.CylinderGeometry(r, r, h, n);

/** Where the parked jet stands (its centre, nose +x) and its door (left side, toward the terminal), relative to the airport. */
export const STAND = { dx: -150, dz: -32, doorDx: -135.4 };

export function airside(c: C, A: { x: number; z: number }, curb: { x: number; z: number }) {
  const { x: ax, z: az } = A, tz = curb.z + 9, face = tz + 24; // the terminal's airside wall
  // --- the apron: concrete slabs in slightly different greys, so it isn't one flat colour
  const SLAB = [0x4a4b50, 0x54554f, 0x46474c, 0x5b5b57, 0x4e4f53];
  for (let i = 0; i < 11; i++) for (let j = 0; j < 3; j++) c("flat", BOX, SLAB[(i * 7 + j * 13) % 5], ax - 190 + i * 20, 0.062, az - 70 + j * 19.4, 0, 0, 0, 19.8, 0.006, 19.2);
  // --- paint: the stand's yellow lead-in, its stop bar, the link to the runway; a white equipment-zone line
  const Y = 0xe8c020, W = 0xf2f2f0;
  c("flat", BOX, Y, ax - 90, 0.07, az + STAND.dz, 0, 0, 0, 190, 0.006, 0.35); // lead-in along the stand's centre line
  c("flat", BOX, Y, ax - 128, 0.07, az + STAND.dz, 0, 0, 0, 0.5, 0.006, 4); // the stop bar at the nose
  c("flat", BOX, Y, ax + 5, 0.07, az - 41, 0, 0, 0, 0.35, 0.006, 38); // the taxi link down to the runway
  c("flat", BOX, Y, ax - 65, 0.07, az - 22.6, 0, 0, 0, 140, 0.006, 0.3); // the apron's edge line
  for (const s of [-1, 1]) c("flat", BOX, W, ax - 152, 0.07, az + STAND.dz + s * 19.5, 0, 0, 0, 56, 0.006, 0.2); // the stand's safety lines
  // --- lights: runway edge (white), taxiway and apron edge (blue); small emissive points in one "glow" bucket
  const bulb = new THREE.SphereGeometry(0.24, 6, 4);
  for (let x = ax - 540; x <= ax + 540; x += 60) for (const s of [-1, 1]) c("glow", bulb, 0xfff1cc, x, 0.16, az + s * 23.6);
  for (let z = az - 62; z <= az - 24; z += 7.5) for (const s of [-1, 1]) c("glow", bulb, 0x4aa0ff, ax + 5 + s * 2.2, 0.16, z);
  for (let x = ax - 185; x <= ax + 15; x += 25) c("glow", bulb, 0x4aa0ff, x, 0.16, az - 21.6);
  // --- the wind sock past the runway's edge: a pole and four banded cones, blowing toward +x
  const sx = ax + 40, sz = az - 16;
  c("vc", CYL(0.07, 8, 8), 0xd8d8d4, sx, 4, sz);
  for (let i = 0; i < 4; i++) c("vc", new THREE.CylinderGeometry(0.62 - i * 0.1, 0.72 - i * 0.1, 0.9, 10, 1, true).rotateZ(-Math.PI / 2 + 0.12 * i), i % 2 ? 0xf2f2f0 : 0xe8682a, sx + 0.6 + i * 0.88, 7.7 - i * 0.05, sz);
  // --- the airside fence at the apron's two ends (Kenney's fence; skipped if the kit isn't in)
  for (const fx of [ax - 200, ax + 22]) for (let z = az - 80; z < az - 22; z += 1.9) prop("vc", "fence", fx, z, Math.PI / 2, 0, 4);
  // --- distant hangars past the apron: a box, a barrel roof, a dark door (code-made: no hangar in the kits)
  for (const hx of [ax + 70, ax + 112]) {
    c("vc", BOX, 0xd9d6cf, hx, 4, az - 66, 0, 0, 0, 34, 8, 26);
    c("vc", new THREE.CylinderGeometry(13, 13, 34, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.4, 1), 0xb7bcc0, hx, 8, az - 66);
    c("vc", BOX, 0x30343a, hx, 3, az - 52.9, 0, 0, 0, 22, 6, 0.3);
  }
  // --- the terminal's glass: curtain walls with white mullions on both faces (the doors' 30 m stays open), a plain sign
  for (const [s, zf, dir] of [[-1, tz - 0.1, -1], [1, tz - 0.1, -1], [-1, face + 0.1, 1], [1, face + 0.1, 1]] as const) {
    const w = 49, cx = curb.x + s * (15.5 + w / 2);
    c("k-glass", BOX, 0x2a3b4c, cx, 4.6, zf, 0, 0, 0, w, 7.6, 0.08);
    for (let m = 0; m <= 10; m++) c("vc", BOX, 0xece6da, curb.x + s * (15.5 + m * 4.9), 4.6, zf + dir * 0.06, 0, 0, 0, 0.18, 7.8, 0.14);
    c("vc", BOX, 0xece6da, cx, 4.6, zf + dir * 0.06, 0, 0, 0, w, 0.18, 0.14); // the transom
  }
  c("vc", BOX, 0x1f4e8c, curb.x, 6.4, tz - 0.2, 0, 0, 0, 12, 1.5, 0.15); // a blue board over the doors, a white arrow bar and chevron blocks (no name)
  c("vc", BOX, 0xf2f2f0, curb.x - 1.2, 6.4, tz - 0.3, 0, 0, 0, 7, 0.25, 0.05);
  for (const k of [0, 1, 2]) c("vc", BOX, 0xf2f2f0, curb.x + 3.2 + k * 0.55, 6.4, tz - 0.3, 0, 0, 0.7, 0.14, 0.7, 0.05);
  // --- the jet bridge: a rotunda on the terminal, a telescoping tunnel to the aircraft's door, a cab, a column on wheels (code-made: no kit piece)
  const bx = ax + STAND.doorDx, door = az + STAND.dz - 2.6, run = door - face, mid = face + run / 2; // (the tunnel runs from the terminal's wall to the door)
  c("vc", CYL(2.3, 3.4, 16), 0xc9ccd0, bx, 3.2, face + 1.6); c("vc", CYL(0.5, 1.6, 12), 0x80858a, bx, 0.8, face + 1.6); // the rotunda on its column
  c("vc", BOX, 0xe2e4e6, bx, 3.2, mid, 0, 0, 0, 2.5, 2.6, run - 3); // the tunnel
  c("k-glass", BOX, 0x2a3b4c, bx, 3.5, mid, 0, 0, 0, 2.56, 0.7, run - 4); // its window strip (a band through both walls)
  c("vc", BOX, 0xe8c020, bx, 1.8, mid, 0, 0, 0, 2.6, 0.12, run - 3); // a hazard stripe along its foot
  c("vc", BOX, 0xd2d5d8, bx, 3.2, door - 1.4, 0, 0, 0, 3.1, 2.9, 2.8); // the cab at the door
  c("vc", CYL(0.28, 2.0, 10), 0x80858a, bx, 1.0, door - 3.2); // the column
  c("vc", BOX, 0x1b1d24, bx, 0.3, door - 3.2, 0, 0, 0, 1.4, 0.6, 0.5); // and its wheels
  // --- cones and chocks around the stand, from the props kit
  for (const [dx, dz] of [[-127, -26], [-127, -38], [-174, -26], [-174, -38], [-140, -12 - 3], [-160, -52]]) prop("vc", "cone", ax + dx, az + dz, 0, 0, 1.3);
}

/** Kenney's service vehicles parked in a line at the stand (a catering van, a baggage truck, a fuel truck), all merged into
 *  one mesh (one draw call). `ready` runs with that mesh when the kit has loaded (never if it fails: the apron stays empty). */
export function parkFleet(group: THREE.Object3D, A: { x: number; z: number }) {
  const list: [string, number, number, number, number][] = [ // [model, length, dx, dz, ry]: nose -z; ry -PI/2 points it at +x
    ["delivery", 5.6, -112, -36, -Math.PI / 2], ["van", 4.6, -112, -29, -Math.PI / 2], ["truck", 7, -186, -37, Math.PI / 2], ["van", 4.6, -186, -29.5, Math.PI / 2 + 0.2],
  ];
  Promise.all(list.map(([n, l]) => kenneyCar(n, l))).then((cars) => {
    const geos: THREE.BufferGeometry[] = []; let mat: THREE.Material | undefined;
    cars.forEach((car, i) => {
      const [, , dx, dz, ry] = list[i]; car.position.set(A.x + dx, 0, A.z + dz); car.rotation.y = ry; car.updateMatrixWorld(true);
      car.traverse((o) => {
        const m = o as THREE.Mesh; if (!m.isMesh) return;
        mat ||= m.material as THREE.Material;
        const g = floatGeo(m, m.matrixWorld);
        if (m.matrixWorld.determinant() < 0 && g.index) { const ix = g.index; for (let k = 0; k < ix.count; k += 3) { const t = ix.getX(k + 1); ix.setX(k + 1, ix.getX(k + 2)); ix.setX(k + 2, t); } } // (a mirrored node: keep the faces outward)
        const out = g.index ? g.toNonIndexed() : g; // (the same attributes on every piece, or the merge refuses)
        for (const k of Object.keys(out.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") out.deleteAttribute(k);
        if (!out.getAttribute("uv")) out.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(out.getAttribute("position").count * 2), 2));
        geos.push(out);
      });
    });
    if (!geos.length || !mat) return;
    const mesh = new THREE.Mesh(mergeGeometries(geos)!, mat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = "ch7-apron-fleet"; group.add(mesh);
  }).catch((e) => console.warn("the apron vehicles failed to load", e));
}
