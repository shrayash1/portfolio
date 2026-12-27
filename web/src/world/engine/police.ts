// Police pursuit as pure maths (tested): a road graph from the street lines, the shortest way along it, and a driver
// that follows it to you, then rams (or cuts in ahead to box you in) once close.
import { angleDiff } from "./camera";
import { forward, type CarControl, type CarState } from "./car";

/** A straight street: along x (at z = at) or along z (at x = at), from..to. */
export type Line = { axis: "x" | "z"; at: number; from: number; to: number };
export interface Graph { nodes: [number, number][]; edges: number[][] }

/** The junctions (where an x street crosses a z street, both spanning the point) and the street pieces between them. ring: a bending
 *  road round it all, as points in order (the streets that end on one of them join it there). */
export function roadGraph(lines: Line[], ring: [number, number][] = []): Graph {
  const nodes: [number, number][] = [], key = new Map<string, number>(), id = (x: number, z: number) => { const k = `${x},${z}`; let i = key.get(k); if (i === undefined) { i = nodes.length; nodes.push([x, z]); key.set(k, i); } return i; };
  const onLine = new Map<Line, number[]>();
  for (const a of lines) for (const b of lines) {
    if (a.axis !== "x" || b.axis !== "z") continue;
    const x = b.at, z = a.at; // a runs along x at z = a.at; b along z at x = b.at
    if (x < a.from - 0.01 || x > a.to + 0.01 || z < b.from - 0.01 || z > b.to + 0.01) continue;
    const i = id(x, z);
    (onLine.get(a) ?? onLine.set(a, []).get(a)!).push(i); (onLine.get(b) ?? onLine.set(b, []).get(b)!).push(i);
  }
  for (const [x, z] of ring) { const i = id(x, z); for (const l of lines) { const [a, c] = l.axis === "x" ? [x, z] : [z, x]; if (c === l.at && (a === l.from || a === l.to)) (onLine.get(l) ?? onLine.set(l, []).get(l)!).push(i); } }
  const edges: number[][] = nodes.map(() => []);
  ring.forEach(([x, z], k) => { const i = id(x, z), j = id(...ring[(k + 1) % ring.length]); edges[i].push(j); edges[j].push(i); });
  for (const [l, ids] of onLine) {
    const s = [...new Set(ids)].sort((p, q) => (l.axis === "x" ? nodes[p][0] - nodes[q][0] : nodes[p][1] - nodes[q][1]));
    for (let k = 1; k < s.length; k++) { edges[s[k - 1]].push(s[k]); edges[s[k]].push(s[k - 1]); }
  }
  return { nodes, edges };
}

export const nearestNode = (g: Graph, x: number, z: number) => { let b = 0, bd = Infinity; g.nodes.forEach(([nx, nz], i) => { const d = Math.hypot(nx - x, nz - z); if (d < bd) { bd = d; b = i; } }); return b; };

/** The shortest way (node indices) from node a to node b (Dijkstra; the graph is a few dozen junctions). */
export function shortestPath(g: Graph, a: number, b: number): number[] {
  const dist = g.nodes.map(() => Infinity), prev: number[] = g.nodes.map(() => -1), done = new Set<number>();
  dist[a] = 0;
  while (done.size < g.nodes.length) {
    let u = -1; for (let i = 0; i < dist.length; i++) if (!done.has(i) && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || dist[u] === Infinity || u === b) break;
    done.add(u);
    for (const v of g.edges[u]) { const d = dist[u] + Math.hypot(g.nodes[u][0] - g.nodes[v][0], g.nodes[u][1] - g.nodes[v][1]); if (d < dist[v]) { dist[v] = d; prev[v] = u; } }
  }
  const path = [b]; while (path[0] !== a && prev[path[0]] >= 0) path.unshift(prev[path[0]]);
  return path[0] === a ? path : [a];
}

/** Where a unit at (x, z) heads next to reach the target: straight at it when close, else the next junction on the way. */
export function waypoint(g: Graph, x: number, z: number, tx: number, tz: number, close = 28): [number, number] {
  if (Math.hypot(tx - x, tz - z) < close) return [tx, tz];
  const a = nearestNode(g, x, z), b = nearestNode(g, tx, tz), p = shortestPath(g, a, b);
  const atA = Math.hypot(g.nodes[a][0] - x, g.nodes[a][1] - z) < 7;
  const on = p.length > 1 ? g.nodes[p[1]] : null, [ax, az] = g.nodes[a], past = !!on && (x - ax) * (on[0] - ax) + (z - az) * (on[1] - az) > 0 && Math.abs((x - ax) * (on[1] - az) - (z - az) * (on[0] - ax)) < 8 * Math.hypot(on[0] - ax, on[1] - az); // already on the piece that leads on
  const n = atA || past ? p[1] ?? b : a; // past the nearest junction: on to the next one
  return n === b && Math.hypot(g.nodes[b][0] - x, g.nodes[b][1] - z) < 7 ? [tx, tz] : g.nodes[n];
}

/** Steering and pedals to drive at (tx, tz): full throttle, easing off in sharp turns, reversing out when stuck. */
export type Driver = { stuck: number; back: number };
export function driveTo(c: CarState, tx: number, tz: number, dt: number, d: Driver): CarControl {
  const want = Math.atan2(-(tx - c.x), -(tz - c.z));
  const diff = angleDiff(want, c.yaw);
  if (d.back > 0) { d.back -= dt; return { throttle: -1, steer: Math.sign(diff) || 1, handbrake: false }; } // backing out (the wheel the other way)
  d.stuck = Math.abs(c.speed) < 0.8 ? d.stuck + dt : 0;
  if (d.stuck > 1.5) { d.stuck = 0; d.back = 1.1; }
  return { throttle: Math.abs(diff) > 1.3 ? 0.35 : 1, steer: Math.max(-1, Math.min(1, -diff * 2.2)), handbrake: Math.abs(diff) > 1.6 && c.speed > 8 };
}

/** A unit's target: the rammer goes for the car; the others cut in ahead of it (they box you in). */
export function pursuitTarget(role: number, p: CarState): [number, number] {
  if (role % 2 === 0) return [p.x + forward(p.yaw)[0] * p.speed * 0.4, p.z + forward(p.yaw)[1] * p.speed * 0.4];
  const [fx, fz] = forward(p.yaw), k = 9 + Math.abs(p.speed) * 0.6;
  return [p.x + fx * k, p.z + fz * k];
}

/** A spawn junction 60-100 m from the player (off-screen), clear of other cars; null when none fits. */
export function spawnNode(g: Graph, px: number, pz: number, rnd: () => number, cars: { x: number; z: number }[], min = 60, max = 100): [number, number] | null {
  const ok = g.nodes.filter(([x, z]) => { const d = Math.hypot(x - px, z - pz); return d >= min && d <= max && cars.every((c) => Math.hypot(c.x - x, c.z - z) > 8); });
  return ok.length ? ok[Math.floor(rnd() * ok.length)] : null;
}

/** A roadblock: the junction ahead of the player's heading, 40-90 m on; two cars across it. */
export function roadblockAt(g: Graph, p: CarState): [number, number][] | null {
  const [fx, fz] = forward(p.yaw);
  let best: [number, number] | null = null, bd = Infinity;
  for (const [x, z] of g.nodes) {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < 40 || d > 90 || (dx * fx + dz * fz) / d < 0.8) continue;
    if (d < bd) { bd = d; best = [x, z]; }
  }
  if (!best) return null;
  const ax = Math.abs(fx) > Math.abs(fz); // across the road you're on
  return [ax ? [best[0], best[1] - 2.6] : [best[0] - 2.6, best[1]], ax ? [best[0], best[1] + 2.6] : [best[0] + 2.6, best[1]]];
}

/** How hard the police come at you, by stars (keep it beatable: the cones and hideouts work at every level).
 *  1: follow and warn (no contact); 2: pursue close, box you in when you slow; 3: PIT nudges at your rear corner, cut-offs;
 *  4: hard rams, roadblocks, spike strips; 5: all that, faster cars, a roadblock on every way out of your block. */
export function aggression(stars: number) {
  return { follow: stars === 1, boxIn: stars >= 2, pit: stars >= 3 ? (stars >= 4 ? 2 : 1) : 0, spikes: stars >= 4, boost: stars >= 5, exits: stars >= 5 };
}
/** A unit's target by stars and role: following behind (1), boxing you in or chasing (2), at your rear corner (3+, the
 *  even roles) or cutting in ahead (the odd ones). */
export function targetFor(stars: number, role: number, p: CarState): [number, number] {
  const [fx, fz] = forward(p.yaw), rx = -fz, rz = fx, side = role % 4 < 2 ? 1 : -1;
  if (stars <= 1) return [p.x - fx * 14, p.z - fz * 14];
  if (stars === 2 && Math.abs(p.speed) < 3) return role % 2 ? [p.x + fx * 6, p.z + fz * 6] : [p.x + rx * 3.2 * side, p.z + rz * 3.2 * side]; // stopped: one alongside, one across your nose
  if (stars >= 3 && role % 2 === 0) return [p.x - fx * 2.2 + rx * 1.1 * side, p.z - fz * 2.2 + rz * 1.1 * side]; // the rear corner: a PIT
  return pursuitTarget(role, p);
}
/** The ways out of the block you're in (5 stars: a roadblock on each): the nearest junction in each direction, 18-55 m off;
 *  each as two car spots across the road that leads to you. */
export function exitsAround(g: Graph, p: { x: number; z: number }): [number, number][][] {
  const best: ([number, number] | null)[] = [null, null, null, null], bd = [Infinity, Infinity, Infinity, Infinity];
  for (const [x, z] of g.nodes) {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d < 18 || d > 55) continue;
    const q = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 0 : 1) : dz > 0 ? 2 : 3;
    if (d < bd[q]) { bd[q] = d; best[q] = [x, z]; }
  }
  return best.filter((n): n is [number, number] => !!n).map(([x, z]) => (Math.abs(x - p.x) > Math.abs(z - p.z) ? [[x, z - 2.6], [x, z + 2.6]] : [[x - 2.6, z], [x + 2.6, z]]));
}
