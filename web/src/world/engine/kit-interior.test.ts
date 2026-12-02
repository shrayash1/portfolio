import { expect, it } from "vitest";
import * as THREE from "three";
import { readFileSync } from "node:fs";
import { loadInterior } from "./kit-interior";

const read = async (u: string) => { const b = readFileSync(new URL("../../../public/" + u, import.meta.url)), ab = new ArrayBuffer(b.length); new Uint8Array(ab).set(b); return ab; };

it("the interior set: every piece vertex-coloured, real size, on the floor, a couch's back on +z (its front -z)", async () => {
  const set = (await loadInterior(read))!;
  expect(Object.keys(set).length).toBe(35);
  for (const [name, p] of Object.entries(set)) {
    for (const a of ["position", "normal", "color", "uv"]) expect(p.body.getAttribute(a), `${name} ${a}`).toBeTruthy();
    const bb = new THREE.Box3().setFromBufferAttribute(p.body.getAttribute("position") as THREE.BufferAttribute);
    if (name !== "ceilinglamp") expect(Math.abs(bb.min.y), name).toBeLessThan(0.02); // standing on y = 0
  }
  expect(set.bed.size.z).toBeGreaterThan(1.8); expect(set.bed.size.z).toBeLessThan(2.2); // a 2 m bed
  expect(set.fridge.size.y).toBeGreaterThan(1.7);
  expect(set.floorlamp.glow).toBeTruthy();
  const pos = set.couch.body.getAttribute("position"); let s = 0, n = 0;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0.75) { s += pos.getZ(i); n++; }
  expect(s / n).toBeGreaterThan(0.1); // the backrest behind (+z)
});
