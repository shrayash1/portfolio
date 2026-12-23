import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { tint } from "../engine/build";

// Chapter 8's street furniture (each a breakable prop: base at the origin, up +y, facing +z), code-made in place of Kenney's
// thick, pale pieces: slim dark iron with the details a street has. One instanced mesh per kind, so triangles are counted.

const IRON = 0x1b1e22, STEEL = 0x3a4048, WOOD = [0x6b4428, 0x5f3b22, 0x754b2d], CREAM = 0xcfc6b2;
const at = (g: THREE.BufferGeometry, c: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => tint(g, c).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
const cyl = (rt: number, rb: number, h: number, n = 8, open = false) => new THREE.CylinderGeometry(rt, rb, h, n, 1, open), box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const turned = (n: number, ...p: [number, number][]) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), n);
const ball = (r: number, a = 8, b = 6) => new THREE.SphereGeometry(r, a, b), dome = (r: number, a = 10, b = 4) => new THREE.SphereGeometry(r, a, b, 0, Math.PI * 2, 0, Math.PI / 2);
/** A round bar through points. */
const bar = (r: number, n: number, ...p: [number, number, number][]) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q))), n, r, 5);
const join = (...parts: THREE.BufferGeometry[]) => mergeGeometries(parts.map((p) => { p.deleteAttribute("uv"); return p; }))!;
const each = <T, U>(l: T[], f: (v: T, i: number) => U) => l.map(f);

export function propShapes(signUv: { u0: number; u1: number; v0: number; v1: number }): Record<string, THREE.BufferGeometry> {
  const face = new THREE.PlaneGeometry(0.6, 0.75), uv = face.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, signUv.u0 + uv.getX(i) * (signUv.u1 - signUv.u0), signUv.v0 + uv.getY(i) * (signUv.v1 - signUv.v0));
  const RED = 0x9c2a20, foot = (r: number, h: number) => at(turned(10, [r * 2.6, 0], [r * 2.6, h * 0.16], [r * 1.9, h * 0.28], [r * 1.7, h * 0.7], [r * 1.25, h * 0.82], [r, h]), IRON);
  const apples = [0xa8322a, 0xc98a2a, 0x5f8f3a, 0xc9662a];
  return {
    // a turned iron post, its arm curled over the road with a bell lantern on it, a cloth banner on the other side
    lamp: join(foot(0.075, 0.85), at(cyl(0.05, 0.075, 3.55, 8), IRON, 0, 2.6, 0), at(ball(0.085), IRON, 0, 4.42, 0), at(cyl(0.012, 0.045, 0.28, 6), IRON, 0, 4.6, 0), at(turned(8, [0.05, 0], [0.09, 0.04], [0.05, 0.08]), IRON, 0, 3.4, 0),
      at(bar(0.028, 8, [0, 3.85, 0], [0, 4.32, -0.22], [0, 4.5, -0.6], [0, 4.4, -0.92], [0, 4.26, -0.95]), IRON), at(bar(0.016, 6, [0, 3.6, 0], [0, 3.95, -0.28], [0, 4.4, -0.42]), IRON), at(turned(12, [0.02, 0.2], [0.07, 0.16], [0.1, 0.06], [0.25, 0]), IRON, 0, 4.1, -0.95),
      at(cyl(0.014, 0.014, 0.62, 5), IRON, 0, 3.72, 0.34, Math.PI / 2), at(cyl(0.014, 0.014, 0.62, 5), IRON, 0, 2.62, 0.34, Math.PI / 2), at(box(0.014, 1.06, 0.52), 0x7d2a20, 0, 3.17, 0.36), at(box(0.018, 0.12, 0.522), CREAM, 0, 2.86, 0.36), at(box(0.018, 0.05, 0.522), 0xc9962e, 0, 3.56, 0.36)),
    lampHead: turned(12, [0.02, -0.17], [0.13, -0.13], [0.185, -0.02], [0.2, 0.05]).translate(0, 4.06, -0.95),
    sign: join(at(box(0.05, 2.75, 0.03), 0x59616a, 0, 1.37, 0), at(box(0.64, 0.79, 0.016), 0x7d858d, 0, 2.25, 0.024), ...each([1.98, 2.52], (y) => at(cyl(0.012, 0.012, 0.03, 6), 0x9aa2aa, 0, y, 0.04, Math.PI / 2))),
    signFace: face.translate(0, 2.25, 0.05),
    // a cast hydrant: flange, barrel, bonnet with its nut, two hose caps and the big one in front
    hydrant: join(at(turned(12, [0.2, 0], [0.2, 0.05], [0.13, 0.06], [0.125, 0.46], [0.165, 0.48], [0.165, 0.53], [0.135, 0.55], [0.115, 0.64], [0.06, 0.71], [0.035, 0.72], [0.035, 0.78], [0, 0.78]), RED), ...each([-1, 1], (s) => at(cyl(0.055, 0.055, 0.1, 8), 0xb9b3a4, s * 0.17, 0.39, 0, 0, 0, Math.PI / 2)), ...each([-1, 1], (s) => at(cyl(0.024, 0.024, 0.05, 5), 0x8d887b, s * 0.24, 0.39, 0, 0, 0, Math.PI / 2)), at(cyl(0.075, 0.075, 0.1, 10), 0xb9b3a4, 0, 0.33, 0.17, Math.PI / 2), at(cyl(0.028, 0.028, 0.05, 5), 0x8d887b, 0, 0.33, 0.245, Math.PI / 2), ...each([0, 1, 2, 3, 4, 5], (k) => at(cyl(0.016, 0.016, 0.03, 5), 0x6d1d16, Math.cos(k * 1.047) * 0.17, 0.065, Math.sin(k * 1.047) * 0.17))),
    // a kerb-side letterbox on a braced post: a tunnel-topped tin box with a door, a flag, a number
    mailbox: join(at(box(0.1, 1.05, 0.1), 0x5b4634, 0, 0.52, 0), at(box(0.12, 0.05, 0.62), 0x5b4634, 0, 1.03, 0), at(box(0.06, 0.4, 0.06), 0x5b4634, 0, 0.86, 0.17, 0.75), at(box(0.22, 0.14, 0.5), 0x20262c, 0, 1.13, 0), at(new THREE.CylinderGeometry(0.11, 0.11, 0.5, 12, 1, false, 0, Math.PI), 0x20262c, 0, 1.2, 0, -Math.PI / 2, 0, Math.PI / 2), at(box(0.235, 0.02, 0.02), 0x3d454d, 0, 1.2, 0.255), at(box(0.05, 0.025, 0.03), 0xa8adb3, 0, 1.27, 0.26), at(box(0.012, 0.16, 0.03), 0xb5321f, 0.12, 1.26, 0.02), at(box(0.012, 0.05, 0.1), 0xb5321f, 0.12, 1.33, 0.06), at(box(0.006, 0.07, 0.16), CREAM, 0.113, 1.14, -0.12)),
    // a slatted iron litter bin with a hood
    trash: join(at(cyl(0.21, 0.19, 0.74, 10), 0x0f1113, 0, 0.44, 0), ...each(Array.from({ length: 14 }, (_, k) => (k / 14) * Math.PI * 2), (a) => at(box(0.055, 0.78, 0.014), 0x2a3a31, Math.sin(a) * 0.255, 0.46, Math.cos(a) * 0.255, 0, a)), ...each([0.1, 0.82], (y) => at(cyl(0.268, 0.268, 0.045, 14, true), 0x2a3a31, 0, y, 0)), at(turned(14, [0.275, 0], [0.275, 0.05], [0.13, 0.12], [0.12, 0.09]), 0x2a3a31, 0, 0.84, 0), at(cyl(0.05, 0.05, 0.08, 8), 0x14171a, 0, 0.04, 0)),
    // a park bench: timber slats on cast iron ends
    bench: join(...each([-0.17, -0.055, 0.06, 0.175], (z, i) => at(box(1.62, 0.035, 0.095), WOOD[i % 3], 0, 0.45, z)), ...each([0.6, 0.72, 0.84], (y, i) => at(box(1.62, 0.09, 0.03), WOOD[(i + 1) % 3], 0, y, -0.235 - (y - 0.6) * 0.32, -0.3)), ...[-0.68, 0.68].flatMap((x) => [at(bar(0.021, 6, [x, 0.02, 0.21], [x, 0.24, 0.16], [x, 0.43, 0.19]), IRON), at(bar(0.021, 6, [x, 0.02, -0.3], [x, 0.3, -0.2], [x, 0.62, -0.25], [x, 0.9, -0.35]), IRON), at(bar(0.019, 6, [x, 0.43, 0.19], [x, 0.66, 0.21], [x, 0.68, 0.02], [x, 0.64, -0.26]), IRON), at(box(0.04, 0.03, 0.44), IRON, x, 0.42, 0)])),
    fence: join(...each([-0.8, -0.4, 0, 0.4, 0.8], (x) => at(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-0.05, 0), new THREE.Vector2(0.05, 0), new THREE.Vector2(0.05, 0.84), new THREE.Vector2(0, 0.92), new THREE.Vector2(-0.05, 0.84)]), { depth: 0.024, bevelEnabled: false }), 0xbfb9ab, x, 0.06, 0)), ...each([-0.6, -0.2, 0.2, 0.6], (x) => at(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-0.05, 0), new THREE.Vector2(0.05, 0), new THREE.Vector2(0.05, 0.84), new THREE.Vector2(0, 0.92), new THREE.Vector2(-0.05, 0.84)]), { depth: 0.024, bevelEnabled: false }), 0xb5afa1, x, 0.06, 0)), ...each([0.28, 0.72], (y) => at(box(1.9, 0.08, 0.035), 0xaaa495, 0, y, -0.02)), ...each([-0.95, 0.95], (x) => at(box(0.1, 1.02, 0.1), 0xbfb9ab, x, 0.51, -0.03))),
    // a bistro chair: a round seat, a bent back
    chair: join(at(cyl(0.2, 0.2, 0.028, 14), 0x8a5a34, 0, 0.45, 0), at(new THREE.TorusGeometry(0.2, 0.012, 5, 14), IRON, 0, 0.44, 0, Math.PI / 2), at(bar(0.013, 10, [-0.17, 0.44, -0.1], [-0.18, 0.74, -0.17], [0, 0.9, -0.2], [0.18, 0.74, -0.17], [0.17, 0.44, -0.1]), IRON), at(bar(0.01, 8, [-0.09, 0.44, -0.17], [-0.09, 0.66, -0.19], [0, 0.76, -0.2], [0.09, 0.66, -0.19], [0.09, 0.44, -0.17]), IRON), ...each([[-1, -1], [1, -1], [-1, 1], [1, 1]], ([x, z]) => at(bar(0.013, 3, [x * 0.13, 0.44, z * 0.13], [x * 0.16, 0.22, z * 0.16], [x * 0.2, 0, z * 0.2]), IRON))),
    // a single-space parking meter
    meter: join(foot(0.032, 0.18), at(cyl(0.03, 0.03, 1.02, 8), STEEL, 0, 0.62, 0), at(cyl(0.05, 0.035, 0.09, 8), STEEL, 0, 1.13, 0), at(box(0.17, 0.2, 0.12), 0x2d333a, 0, 1.27, 0), at(new THREE.CylinderGeometry(0.085, 0.085, 0.12, 12, 1, false, 0, Math.PI), 0x2d333a, 0, 1.37, 0, Math.PI / 2, Math.PI / 2, 0), at(box(0.115, 0.075, 0.01), 0xa9bd9c, 0, 1.38, 0.062), at(box(0.12, 0.05, 0.012), 0x8d959c, 0, 1.275, 0.062), at(box(0.012, 0.03, 0.014), 0x14171a, 0, 1.275, 0.066), at(box(0.05, 0.05, 0.012), 0xc9962e, 0, 1.205, 0.062)),
    // a market stall: a planked counter, crates of fruit on a slope, a striped roof on posts
    stall: join(...each([0, 1, 2, 3, 4], (k) => at(box(2.16, 0.165, 0.05), WOOD[k % 3], 0, 0.1 + k * 0.175, 0.42)), ...each([-1.08, 1.08], (x) => at(box(0.05, 0.88, 0.84), WOOD[0], x, 0.44, 0)), at(box(2.3, 0.05, 1.0), 0x7a5232, 0, 0.92, 0), ...each([[-1.05, 0.42], [1.05, 0.42], [-1.05, -0.42], [1.05, -0.42]], ([x, z]) => at(box(0.07, 2.5, 0.07), 0x4a3221, x, 1.25, z)),
      ...each([-0.78, -0.26, 0.26, 0.78], (x, i) => join(at(box(0.48, 0.14, 0.62), 0x8a6238, x, 1.04, 0.1, 0.22), ...Array.from({ length: 12 }, (_, j) => at(new THREE.OctahedronGeometry(0.068, 0), apples[(i + (j % 5 === 4 ? 1 : 0)) % 4], x - 0.15 + (j % 4) * 0.1, 1.13 - (Math.floor(j / 4) - 1) * 0.036, 0.1 + (Math.floor(j / 4) - 1) * 0.16, j)))),
      ...Array.from({ length: 10 }, (_, k) => k).flatMap((k) => [1, -1].flatMap((s) => { const c = k % 2 ? CREAM : 0x9c2a20, x = -1.17 + k * 0.26; return [at(box(0.26, 0.02, 0.78), c, x, 2.66, s * 0.36, s * 0.42), at(box(0.26, 0.17, 0.012), c, x, 2.42, s * 0.72)]; }))),
    // a traffic light on a dark post: a hooded three-lamp head toward the traffic (local -z), a push button for the crossing
    signal: join(at(turned(10, [0.2, 0], [0.2, 0.1], [0.12, 0.2], [0.095, 0.55], [0.085, 0.6]), IRON), at(cyl(0.055, 0.082, 4.35, 10), IRON, 0, 2.75, 0), at(ball(0.07), IRON, 0, 4.95, 0), ...each([3.55, 4.45], (y) => at(box(0.05, 0.05, 0.24), IRON, 0, y, -0.14)), at(box(0.56, 1.5, 0.02), 0x14161a, 0, 4.0, -0.25), at(box(0.34, 1.3, 0.2), 0x22262b, 0, 4.0, -0.34),
      ...each([4.4, 4.0, 3.6], (y) => at(new THREE.CylinderGeometry(0.165, 0.165, 0.24, 12, 1, true, -Math.PI * 0.72, Math.PI * 1.44), 0x101215, 0, y, -0.54, -Math.PI / 2)), ...each([4.4, 4.0, 3.6], (y) => at(new THREE.CylinderGeometry(0.16, 0.16, 0.236, 12, 1, true, -Math.PI * 0.72, Math.PI * 1.44).scale(-1, 1, 1), 0x101215, 0, y, -0.54, -Math.PI / 2)),
      at(box(0.3, 0.34, 0.2), 0x22262b, 0.2, 2.62, 0), at(box(0.24, 0.27, 0.01), 0x0e1012, 0.2, 2.62, 0.106), at(box(0.1, 0.17, 0.09), 0x4a5058, 0.1, 1.12, 0), at(cyl(0.028, 0.028, 0.03, 8), 0xb9bec4, 0.16, 1.14, 0, 0, 0, Math.PI / 2)),
    // a young kerb tree without the nature kit: trunk, grate and a plain crown
    sapling: join(youngTrunk(), at(new THREE.IcosahedronGeometry(0.85, 1), 0xb5642a, 0, 2.9, 0)),
  };
}
/** A slim street-tree trunk with three limbs, its stake and iron grate (in place of the kit's 1,705-triangle one: there are 23 along the kerbs). */
export const youngTrunk = () => join(at(bar(0.062, 5, [0, 0, 0], [0.03, 0.8, 0.02], [0, 1.6, 0], [0.04, 2.6, 0.02]), 0x5a4a3c), ...each([0.3, 2.3, 4.4], (a, k) => at(bar(0.026, 3, [0.01, 1.65 + k * 0.2, 0], [Math.cos(a) * 0.3, 2.1 + k * 0.2, Math.sin(a) * 0.3], [Math.cos(a) * 0.62, 2.55 + k * 0.16, Math.sin(a) * 0.62]), 0x5a4a3c)), at(cyl(0.022, 0.026, 1.5, 5), 0x7a6248, 0.24, 0.75, 0.1), at(box(0.27, 0.05, 0.03), 0x2a2d31, 0.12, 1.2, 0.05, 0, -0.4), at(new THREE.RingGeometry(0.16, 0.6, 14, 1).rotateX(-Math.PI / 2), 0x2f3338, 0, 0.012, 0), at(new THREE.CircleGeometry(0.17, 10).rotateX(-Math.PI / 2), 0x3a2c20, 0, 0.011, 0));

/** An arcade cabinet, its screen toward local -z: painted side panels (white: the game's colour), a dark body, a lit marquee, stick and buttons, a coin door. */
export function cabinetShape(): THREE.BufferGeometry {
  const side = new THREE.Shape(([[0.36, 0], [-0.34, 0], [-0.34, 0.82], [-0.5, 0.92], [-0.5, 1.02], [-0.4, 1.1], [-0.36, 1.68], [-0.46, 1.74], [-0.46, 1.98], [0.1, 2.02], [0.36, 1.7]] as [number, number][]).map(([z, y]) => new THREE.Vector2(z, y))), panel = () => new THREE.ExtrudeGeometry(side, { depth: 0.035, bevelEnabled: false }).rotateY(-Math.PI / 2); // (the shape's x becomes the cabinet's z)
  const D = 0x15171b;
  return join(at(panel(), 0xffffff, 0.415), at(panel(), 0xffffff, -0.38), at(box(0.76, 0.8, 0.62), D, 0, 0.42, 0.02), at(box(0.76, 1.0, 0.4), D, 0, 1.4, 0.13), at(box(0.76, 0.62, 0.02), 0x0c0d10, 0, 1.38, -0.355, 0.2), at(box(0.76, 0.05, 0.36), 0x23262c, 0, 0.98, -0.32, -0.12), at(box(0.76, 0.12, 0.03), 0xe6e2d8, 0, 0.9, -0.48, 0.3), at(box(0.76, 0.2, 0.05), 0xffffff, 0, 1.86, -0.43), at(box(0.76, 0.03, 0.5), D, 0, 1.99, -0.2), at(box(0.76, 0.06, 0.1), D, 0, 1.7, -0.4), at(box(0.3, 0.34, 0.02), 0x3a4048, 0, 0.42, -0.3), ...each([-0.07, 0.07], (x) => at(box(0.05, 0.09, 0.02), 0xb5321f, x, 0.5, -0.315)), at(cyl(0.012, 0.012, 0.09, 5), 0x9aa2aa, -0.2, 1.05, -0.33), at(ball(0.032), 0xb5321f, -0.2, 1.11, -0.335), ...each([0, 1, 2, 3, 4, 5], (k) => at(cyl(0.024, 0.026, 0.024, 8), [0xc9962e, 0xb5321f, 0x3a6fb0][k % 3], 0.04 + (k % 3) * 0.085, 1.012 + (k > 2 ? 0.008 : 0), -0.36 + (k > 2 ? 0.08 : 0))));
}

/** A tree's trunk for one seen from afar (and, rounder, for the near ones on Lite), the size of the nature kit's (h m high): its trunk and four limbs, 50 triangles for 1,705. */
export function farTrunk(h: number, sides = 5): THREE.BufferGeometry {
  const limb = (r0: number, r1: number, l: number, y: number, lean: number, turn: number) => new THREE.CylinderGeometry(r1 * h, r0 * h, l * h, sides, 1, true).translate(0, (l * h) / 2, 0).rotateZ(lean).rotateY(turn).translate(0, y * h, 0);
  return mergeGeometries([limb(0.045, 0.02, 0.62, 0, 0.03, 0), limb(0.075, 0.04, 0.07, -0.005, 0, 0), ...[0.4, 1.9, 3.5, 5.1].map((a, k) => limb(0.018, 0.007, 0.34, 0.3 + k * 0.05, 0.75, a))])!;
}
