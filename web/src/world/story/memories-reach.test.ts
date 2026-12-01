import { expect, it } from "vitest";
import * as THREE from "three";
import { pushOut, BODY_R } from "../engine/camera";
import { chapter1 } from "../chapters/ch1";
import { chapter3 } from "../chapters/ch3";
import { chapter4 } from "../chapters/ch4";
import { chapter6 } from "../chapters/ch6";
import { chapter7 } from "../chapters/ch7";
import { chapter8 } from "../chapters/ch8";
import { chapterBreak } from "../chapters/ch-break";
import { CABINETS, LIMIT_SIGNS, BUS_STOP, PARKED } from "../chapters/ch8-scene";
import type { ChapterScene } from "../chapters/types";

// Every hidden memory can be reached: inside the chapter's bounds, where the body can stand (its colliders and its
// walkable area leave the spot within reach of the pickup radius), on the ground there, and not inside a prop.
const REACH = 1.0; // the pickup radius is 1.3: a body pushed this far off the spot still collects it

function check(c: ChapterScene, extra: [number, number, number][] = []) {
  for (const it of c.interactables.filter((i) => i.id.startsWith("mem-"))) {
    const [x, y, z] = it.position, b = c.bounds, p = new THREE.Vector3(x, y, z);
    expect.soft(x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ, `${c.id} ${it.id} in bounds`).toBe(true);
    if (c.colliders?.length) pushOut(p, c.colliders, BODY_R);
    c.constrain?.(p);
    expect.soft(Math.hypot(p.x - x, p.z - z), `${c.id} ${it.id} reachable`).toBeLessThan(REACH);
    if (c.groundY) expect.soft(Math.abs(c.groundY(x, z) - y), `${c.id} ${it.id} on the ground`).toBeLessThan(0.05);
    for (const [ex, ez, r] of extra) expect.soft(Math.hypot(x - ex, z - ez), `${c.id} ${it.id} clear of a prop at ${ex},${ez}`).toBeGreaterThan(r);
  }
}

it("every chapter's memories are reachable, on the ground, out of the furniture and the props", () => {
  for (const c of [chapter1, chapter3, chapter4, chapter6, chapter7, chapterBreak]) check(c);
  check(chapter8, [...CABINETS.map(([x, z]) => [x, z, 1.0] as [number, number, number]), ...LIMIT_SIGNS.map(([x, z]) => [x, z, 0.8] as [number, number, number]), [BUS_STOP.x, BUS_STOP.z, 2.2], ...PARKED.map(([x, z]) => [x, z, 2.6] as [number, number, number])]);
});
