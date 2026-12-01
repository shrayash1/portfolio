// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { buildStreet } from "../chapters/ch1-street";
import { takeSolids, pushOutPosts } from "../engine/build";
import { pushOut, BODY_R } from "../engine/camera";
import { chapter1 } from "../chapters/ch1";

const noop: unknown = new Proxy(() => noop, { get: (_t, k) => (k === "canvas" ? document.createElement("canvas") : noop), apply: () => noop }); // jsdom has no 2D canvas (as ch1-street.test)
vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => noop as CanvasRenderingContext2D);

it("Ch.1's memories (its street is built at load: built here) are reachable, out of the stalls, bikes and poles", () => {
  takeSolids(); const street = buildStreet(new THREE.Scene()), s = takeSolids();
  for (const it of chapter1.interactables.filter((i) => i.id.startsWith("mem-"))) {
    const [x, y, z] = it.position, p = new THREE.Vector3(x, y, z);
    pushOut(p, [...street.colliders, ...s.boxes], BODY_R); pushOutPosts(p, s.posts, BODY_R);
    expect.soft(Math.hypot(p.x - x, p.z - z), it.id).toBeLessThan(1.0);
    expect.soft(Math.abs(chapter1.groundY!(x, z) - y), `${it.id} on the ground`).toBeLessThan(0.05);
  }
});
