import { expect, it } from "vitest";
import * as THREE from "three";
import { normalise, bandColours, splitWheels, SEDAN_LENGTH } from "./ch8-cars";
import { carGeometry } from "./ch8-scene";

it("a car model is turned to the game's axes (up +y, nose -z), scaled to a 4.4 m sedan and stood on the ground", () => {
  // like car-1 as converted: 3.96 m along x (nose +x), 1.97 wide on y, 1.30 tall on +z, its floor at z = -1.30
  const g = new THREE.BoxGeometry(3.96, 1.97, 1.3).translate(0.1, 0, -0.65);
  const nose = g.getAttribute("position"); // mark the nose: the +x end, a little taller
  for (let i = 0; i < nose.count; i++) if (nose.getX(i) > 1) nose.setZ(i, nose.getZ(i) + 0.01);
  normalise(g, "z", SEDAN_LENGTH);
  const b = new THREE.Box3().setFromBufferAttribute(g.getAttribute("position") as THREE.BufferAttribute), s = b.getSize(new THREE.Vector3());
  expect(s.z).toBeCloseTo(SEDAN_LENGTH); expect(b.min.y).toBeCloseTo(0); expect(s.y).toBeCloseTo(1.3 * (SEDAN_LENGTH / 3.96), 1);
  expect(s.x).toBeCloseTo(1.97 * (SEDAN_LENGTH / 3.96), 1);
  expect((b.min.z + b.max.z) / 2).toBeCloseTo(0); expect((b.min.x + b.max.x) / 2).toBeCloseTo(0);
  let noseZ = 0; const p = g.getAttribute("position"); for (let i = 0; i < p.count; i++) if (p.getY(i) > s.y - 0.005) noseZ = p.getZ(i);
  expect(noseZ).toBeLessThan(0); // the old +x end is now forward (-z)
});

it("band colours: dark tyres, paint (white, tinted per car), dark glass; police get a black and white livery", () => {
  const g = bandColours(new THREE.BoxGeometry(2, 1.4, 4, 1, 8, 1).translate(0, 0.7, 0));
  const c = g.getAttribute("color"), p = g.getAttribute("position");
  const at = (y: number) => { for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y) < 0.09) return c.getX(i); return -1; };
  expect(at(0)).toBeLessThan(0.2); expect(at(0.7)).toBeCloseTo(1); expect(at(1.05)).toBeLessThan(0.2);
  const pol = bandColours(new THREE.BoxGeometry(2, 1.4, 4, 1, 8, 1).translate(0, 0.7, 0), true), pc = pol.getAttribute("color");
  let black = 0, white = 0; for (let i = 0; i < pc.count; i++) { if (pc.getX(i) > 0.9) white++; if (pc.getX(i) < 0.1) black++; }
  expect(white).toBeGreaterThan(0); expect(black).toBeGreaterThan(0);
});

it("the wheels split off a car (four, each centred on its hub, the front pair ahead) so they can steer and spin", () => {
  const g = carGeometry(), n = g.getAttribute("position").count, sp = splitWheels(g)!;
  expect(sp.wheels).toHaveLength(4);
  expect(sp.body.getAttribute("position").count + sp.wheels.reduce((a, w) => a + w.geo.getAttribute("position").count, 0)).toBe(n); // nothing lost
  for (const w of sp.wheels) { expect(Math.abs(w.hub.x)).toBeGreaterThan(0.6); expect(w.hub.y).toBeLessThan(0.6); expect(w.front).toBe(w.hub.z < 0); }
  expect(sp.wheels.filter((w) => w.front)).toHaveLength(2);
  expect(splitWheels(new THREE.BoxGeometry(2, 1, 4).toNonIndexed())).toBeNull(); // no wheels to find
});
