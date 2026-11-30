import { expect, it } from "vitest";
import * as THREE from "three";
import { readFileSync } from "node:fs";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { partsOf, bandColours, splitWheels, SEDAN_LENGTH, TRUCK_LENGTH } from "./ch8-cars";
import { carGeometry } from "./ch8-scene";

const parse = (f: string) => new Promise<THREE.Object3D>((res, rej) => {
  const b = readFileSync(new URL(`../../../public/journey/cars/${f}.glb`, import.meta.url));
  const buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
  new GLTFLoader().parse(buf, "", (g) => res(g.scene), rej);
});

it("the owner's cars stand right: wheels on the ground, the body above them, the length along z, the nose at -z", async () => {
  for (const [f, len] of [["car-1", SEDAN_LENGTH], ["car-2", SEDAN_LENGTH], ["cybertruck", TRUCK_LENGTH]] as const) {
    const p = partsOf(await parse(f), ["position", "normal", "uv", "color"])!;
    expect(p, f).not.toBeNull();
    expect(p.wheels).toHaveLength(4);
    const b = new THREE.Box3().setFromBufferAttribute(p.instanced.getAttribute("position") as THREE.BufferAttribute), s = b.getSize(new THREE.Vector3());
    expect(s.z, f).toBeCloseTo(len, 1); expect(s.z).toBeGreaterThan(s.x * 1.8); expect(b.min.y).toBeCloseTo(0, 2); // long, on the ground
    expect(s.y).toBeGreaterThan(1.2); expect(s.y).toBeLessThan(2.4); // a car's height, not its width (not on its side)
    for (const w of p.wheels) { expect(w.hub.y, f).toBeLessThan(f === "cybertruck" ? 0.75 : 0.6); expect(w.front).toBe(w.hub.z < 0); } // the wheels at the bottom, front pair ahead
    expect(p.wheels.filter((w) => w.hub.x < 0)).toHaveLength(2); // two each side
    // the nose: a car's cabin sits behind the middle (the roof's centre at +z); the truck's red stop lights are at the back
    const pos = p.body.getAttribute("position"), col = p.body.getAttribute("color");
    let z = 0, n = 0;
    for (let i = 0; i < pos.count; i++) {
      const red = col && col.getX(i) > 0.4 && col.getY(i) < 0.1; // the stop lights (colours are linear)
      if (f === "cybertruck" ? red : pos.getY(i) > b.max.y * 0.85) { z += pos.getZ(i); n++; }
    }
    expect(n, f).toBeGreaterThan(0); expect(z / n, f).toBeGreaterThan(0);
  }
});

it("the police livery: black and white bands on the car's shape", () => {
  const pol = bandColours(new THREE.BoxGeometry(2, 1.4, 4, 1, 8, 1).translate(0, 0.7, 0), true), pc = pol.getAttribute("color");
  let black = 0, white = 0; for (let i = 0; i < pc.count; i++) { if (pc.getX(i) > 0.9) white++; if (pc.getX(i) < 0.1) black++; }
  expect(white).toBeGreaterThan(0); expect(black).toBeGreaterThan(0);
});

it("the fallback car's wheels split off (four, each centred on its hub, the front pair ahead)", () => {
  const g = carGeometry(), n = g.getAttribute("position").count, sp = splitWheels(g)!;
  expect(sp.wheels).toHaveLength(4);
  expect(sp.body.getAttribute("position").count + sp.wheels.reduce((a, w) => a + w.geo.getAttribute("position").count, 0)).toBe(n);
  for (const w of sp.wheels) { expect(Math.abs(w.hub.x)).toBeGreaterThan(0.6); expect(w.hub.y).toBeLessThan(0.6); expect(w.front).toBe(w.hub.z < 0); }
  expect(splitWheels(new THREE.BoxGeometry(2, 1, 4).toNonIndexed())).toBeNull();
});
