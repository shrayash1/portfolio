import { expect, it } from "vitest";
import { arc, byWater, crossing, EDGE_LINE, edgeR, keepIn, land, LEVEL, nearRing, RING, shoreR, water } from "./ch8-edge";
import { GRAPH } from "./ch8-sandbox";
import { groundY, isRoad, JETTY, LINES, RING_NODES, WATER, WORLD } from "./ch8-districts";
import { lotus } from "./ch8-lotus";
import { shortestPath, waypoint } from "../engine/police";

it("the ring wanders, clear of the square blocks, one smooth closed road without a hairpin", () => {
  const r = RING.map(([x, z]) => Math.max(Math.abs(x), Math.abs(z))); expect(Math.min(...r)).toBeGreaterThan(104.9); expect(Math.max(...r) - Math.min(...r)).toBeGreaterThan(20);
  RING.forEach(([x, z], i) => { const [bx, bz] = RING[(i + 1) % RING.length], [ax, az] = RING[(i + RING.length - 6) % RING.length], [cx, cz] = RING[(i + 6) % RING.length]; expect(Math.hypot(Math.max(Math.abs(x) - 98, 0), Math.max(Math.abs(z) - 98, 0)), `${x},${z}`).toBeGreaterThanOrEqual(6.8); expect(Math.hypot(bx - x, bz - z)).toBeLessThan(2.4); expect((x - ax) * (cx - x) + (z - az) * (cz - z), `bend at ${x},${z}`).toBeGreaterThan(70); });
  for (const [x, z] of [[...RING[40]], [0, -115], [130, 30]]) { const { gap, i } = nearRing(x, z); expect(Math.abs(Math.abs(gap) - Math.hypot(x - RING[i][0], z - RING[i][1]))).toBeLessThan(0.3); }
  expect(Math.abs(nearRing(LEVEL[0] + 5, LEVEL[1]).gap)).toBeLessThan(0.6); // the ramp's road is level
});
it("every street reaches the ring, and the police can drive anywhere on it by junctions and bends close enough to steer by", () => {
  for (const l of LINES) for (const e of [l.from, l.to]) { const p: [number, number] = l.axis === "x" ? [e, l.at] : [l.at, e]; expect(isRoad(...p)).toBe(true); if (Math.abs(e) > 90) expect(RING_NODES.some(([x, z]) => x === p[0] && z === p[1])).toBe(true); }
  for (let i = 0; i < GRAPH.nodes.length; i++) expect(shortestPath(GRAPH, 0, i).length, `node ${GRAPH.nodes[i]}`).toBeGreaterThan(0);
  RING_NODES.forEach(([x, z], k) => { const [a, b] = RING_NODES[(k + 1) % RING_NODES.length]; expect(Math.hypot(a - x, b - z)).toBeLessThan(42); });
  const w = waypoint(GRAPH, 11, -20, 60, 60); expect(w).toEqual([20, -20]); // on its way between two junctions, it goes on rather than back
  expect(arc(crossing("z", -60, -1), crossing("z", 60, -1)).every(([x, z]) => z < -100 && Math.abs(x) <= 60.01)).toBe(true);
});
it("the edge is ragged, outside the road and on the map; past it you are put back; the grass is level with the road", () => {
  for (const [x, z] of EDGE_LINE) { expect(nearRing(x, z).gap).toBeGreaterThan(9); expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThan(WORLD); }
  const p = { x: 300, z: 10 }; expect(keepIn(p, 1)).toBe(true); expect(Math.hypot(p.x, p.z)).toBeCloseTo(edgeR(Math.atan2(10, 300)) - 1); expect(keepIn({ x: 90, z: 90 })).toBe(false);
  expect(groundY(0, -101)).toBe(0); expect(groundY(-82, -82)).toBeGreaterThan(0);
});
it("the bay lies east, just past where you can walk; the land stops there and the water faces up", () => {
  expect(byWater(0)).toBe(true); expect(byWater(Math.PI)).toBe(false); expect(byWater(-Math.PI / 2)).toBe(false);
  for (let t = -Math.PI; t < Math.PI; t += 0.02) expect(shoreR(t)).toBeGreaterThan(edgeR(t) + 2);
  for (const g of [land(), water()]) { const n = g.getAttribute("normal"); for (let i = 0; i < n.count; i++) expect(n.getY(i)).toBeGreaterThan(0.99); }
});
it("lotus drifts float by the pond's bank, off the lawn, clear of the jetty and of each other", () => {
  const seen: string[] = [], laid = lotus((key) => { seen.push(key); }, WATER, JETTY.x, false); expect(laid.length).toBeGreaterThan(40); expect(new Set(seen)).toEqual(new Set(["vc"]));
  for (const [x, z, r] of laid) { expect(Math.hypot((x - WATER.x) / WATER.rx, (z - WATER.z) / WATER.rz)).toBeLessThan(0.99); expect(z > WATER.z && Math.abs(x - JETTY.x) < JETTY.hw + r).toBe(false); }
});
