import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { roomBoxes, carve, room, type RoomSpec } from "./kit";

const LAB: RoomSpec = { x: 0, z: 0, w: 10, d: 8, h: 3.4, t: 0.3, door: { side: "e", width: 1.8, height: 2.4 } };
const hit = (boxes: THREE.Box3[], from: THREE.Vector3, dir: THREE.Vector3) => {
  const ray = new THREE.Ray(from, dir.clone().normalize()), p = new THREE.Vector3();
  let best: number | null = null;
  for (const b of boxes) if (ray.intersectBox(b, p)) { const d = p.distanceTo(from); if (best === null || d < best) best = d; }
  return best;
};

describe("roomBoxes", () => {
  const boxes = roomBoxes(LAB), head = new THREE.Vector3(0, 1.6, 0);

  it("walls the room in: rays from inside hit the walls at the inner faces", () => {
    expect(hit(boxes, head, new THREE.Vector3(-1, 0, 0))).toBeCloseTo(5);
    expect(hit(boxes, head, new THREE.Vector3(0, 0, 1))).toBeCloseTo(4);
    expect(hit(boxes, head, new THREE.Vector3(0, 0, -1))).toBeCloseTo(4);
    expect(hit(boxes, head, new THREE.Vector3(0, 1, 0))).toBeCloseTo(1.8); // the ceiling
  });

  it("leaves the doorway open, with a lintel above it", () => {
    expect(hit(boxes, head, new THREE.Vector3(1, 0, 0))).toBeNull();
    expect(hit(boxes, new THREE.Vector3(0, 2.8, 0), new THREE.Vector3(1, 0, 0))).toBeCloseTo(5);
    expect(hit(boxes, head, new THREE.Vector3(1, 0, 0.3))).not.toBeNull(); // beside the door is wall
  });

  it("no horizontal ray from the middle escapes except through the door", () => {
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2, dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const throughDoor = Math.abs(Math.tan(a) * 5) < 0.9 && dir.x > 0;
      if (!throughDoor) expect(hit(boxes, head, dir)).not.toBeNull();
    }
  });

  it("puts the door on any side, offset along that wall", () => {
    const n = roomBoxes({ ...LAB, door: { side: "n", width: 1.8, height: 2.4, at: 2 } });
    expect(hit(n, new THREE.Vector3(2, 1.6, 0), new THREE.Vector3(0, 0, -1))).toBeNull();
    expect(hit(n, new THREE.Vector3(0, 1.6, 0), new THREE.Vector3(0, 0, -1))).toBeCloseTo(4);
    expect(hit(n, head, new THREE.Vector3(1, 0, 0))).toBeCloseTo(5);
  });
});

describe("carve (window openings)", () => {
  const boxes = roomBoxes(LAB), head = new THREE.Vector3(0, 1.6, 0);
  const hole = new THREE.Box3(new THREE.Vector3(-5.4, 0.9, -1.2), new THREE.Vector3(-4.6, 2.6, 1.2)); // through the west wall
  const cut = carve(boxes, [hole]);

  it("opens a see-through hole in a wall and leaves the rest of it solid", () => {
    expect(hit(boxes, head, new THREE.Vector3(-1, 0, 0))).toBeCloseTo(5);
    expect(hit(cut, head, new THREE.Vector3(-1, 0, 0))).toBeNull(); // through the window
    expect(hit(cut, new THREE.Vector3(0, 0.5, 0), new THREE.Vector3(-1, 0, 0))).toBeCloseTo(5); // below the sill
    expect(hit(cut, new THREE.Vector3(0, 3.0, 0), new THREE.Vector3(-1, 0, 0))).toBeCloseTo(5); // above the head
    expect(hit(cut, new THREE.Vector3(0, 1.6, 2), new THREE.Vector3(-1, 0, 0))).toBeCloseTo(5); // beside it
    expect(hit(cut, head, new THREE.Vector3(0, 0, 1))).toBeCloseTo(4); // other walls untouched
  });

  it("room() draws the openings but still returns solid walls as colliders", () => {
    expect(room(LAB, { holes: [hole] })).toEqual(boxes);
  });
});

describe("fitFont (signs never clip)", () => {
  // a measuring stand-in: every character is 0.6 of the font size wide
  const fake = () => { const g = { font: "", measureText: (t: string) => ({ width: t.length * 0.6 * parseFloat(/(\d+(?:\.\d+)?)px/.exec(g.font)![1]) }) }; return g; };
  it("shrinks a long line to fit the width less the padding, and leaves a short one alone", async () => {
    const { fitFont } = await import("./kit");
    const g = fake();
    const size = fitFont(g as unknown as CanvasRenderingContext2D, "API BASE CAMP · DARCHULA · FAR-WEST NEPAL", 384 - 2 * 16, 54, "900", "Arial");
    expect(size).toBeLessThan(54);
    expect(g.measureText("API BASE CAMP · DARCHULA · FAR-WEST NEPAL").width).toBeLessThanOrEqual(384 - 32);
    expect(g.font).toContain("900");
    expect(fitFont(g as unknown as CanvasRenderingContext2D, "API", 352, 54)).toBe(54);
  });
});

describe("poster backs (signs seen from behind)", () => {
  it("a sign with a back gets a solid wooden panel behind its face", async () => {
    const { poster } = await import("./kit");
    const scene = new THREE.Scene(), tex = new THREE.Texture();
    const m = poster(scene, 0, 1, 0, 0, 1.6, 0.6, tex, 0, false, true);
    const back = m.children[0] as THREE.Mesh;
    expect(back).toBeDefined();
    const box = new THREE.Box3().setFromObject(back);
    expect(box.max.z).toBeLessThanOrEqual(0.001); // behind the face (the face looks +z)
    expect(box.max.x - box.min.x).toBeGreaterThanOrEqual(1.6);
    expect(poster(new THREE.Scene(), 0, 1, 0, 0, 1, 1, tex).children).toHaveLength(0); // wall signs: no panel
  });
});
