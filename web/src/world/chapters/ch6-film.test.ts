import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { BESIDE, figureAt, INTRO, LATE, LAUNCH, reachAt, set, STAND, START, TALK, THANKS } from "./ch6-film";
import { BENCH_BOX, OFFICE, SCREEN, YETI_END, YETI_START } from "./ch6-scene";
import { IN_WORLD } from "../ui/film/gate";
import type { Character } from "../engine/characters";
import type { Hero, SequenceSpec, V3 } from "./types";

const actor = () => { // a stand-in for the player: remembers where a scene puts him
  const pos = new THREE.Vector3(), h = { pos, turn: 0, head: () => pos.clone().setY(pos.y + 1.6), yaw: () => h.turn, at: (x: number, z: number, yaw = 0) => { pos.set(x, 0.025, z); h.turn = yaw; }, walk: (x: number, z: number, v: number, dt: number) => { const d = Math.hypot(x - pos.x, z - pos.z), k = Math.min(1, (v * dt) / (d || 1)); pos.x += (x - pos.x) * k; pos.z += (z - pos.z) * k; return d < 0.01; }, follow: () => ({ pos: [pos.x, 2, pos.z + 4] as V3, look: [pos.x, 1.5, pos.z] as V3 }) };
  return new Proxy(h, { get: (t, k) => (k in t ? t[k as keyof typeof t] : () => undefined) }) as unknown as Hero;
};
const at = (p: V3 | V3[] | ((u: number, h: Hero) => V3), u: number, h: Hero): V3 => typeof p === "function" ? p(u, h) : (Array.isArray(p[0]) ? new THREE.Vector3(...(p as V3[])[0]).lerp(new THREE.Vector3(...(p as V3[]).at(-1)!), u).toArray() : p) as V3;
const stage = () => {
  const studio = Object.fromEntries(["setSaturation", "wave", "dim", "key", "figure", "ripple", "flakes", "shape", "setGlow"].map((k) => [k, vi.fn()])) as unknown as Record<"setSaturation" | "wave" | "dim" | "key" | "figure" | "ripple" | "flakes" | "shape" | "setGlow", ReturnType<typeof vi.fn>>;
  const yeti = { root: new THREE.Group(), play: vi.fn(), setMotion: vi.fn(), update: vi.fn() }, me = { root: new THREE.Group(), gaze: vi.fn() }, fur = { look: null, stoop: 0, reach: null, reachK: 0, flat: false, talking: false, smile: 0, brow: 0, eyes: (o: THREE.Vector3) => o.set(yeti.root.position.x, 2.3, yeti.root.position.z + 0.2) };
  me.root.visible = yeti.root.visible = false; Object.assign(set, { studio, yeti: yeti as unknown as Character, fur, me: me as unknown as Character }); return { studio, yeti, fur: fur as unknown as NonNullable<typeof set.fur>, me, h: actor() };
};
const inside = ([x, y, z]: V3) => Math.abs(x) < OFFICE.w / 2 - 0.05 && z < OFFICE.d / 2 - 0.05 && z > SCREEN.z + 0.05 && y > 0.3 && y < OFFICE.h - 0.2;
const run = (s: SequenceSpec, h: Hero, each?: (shot: number, u: number) => void) => { s.shots!.forEach((x, i) => { x.start?.(h); const n = Math.ceil(x.dur * 30); for (let k = 0; k <= n; k++) { x.play?.(k / n, 1 / 30, h); const cam = at(x.cam as V3, k / n, h); expect(inside(cam), `shot ${i} at ${cam.map((v) => v.toFixed(2))}`).toBe(true); expect(at(x.look as V3, k / n, h).every(Number.isFinite)).toBe(true); each?.(i, k / n); } }); s.finish?.(h); };
const calm = (studio: ReturnType<typeof stage>["studio"]) => { expect(studio.dim).toHaveBeenLastCalledWith(1); expect(studio.setGlow).toHaveBeenLastCalledWith(1); expect(studio.key).toHaveBeenLastCalledWith(null); };
vi.stubGlobal("innerWidth", 1600); vi.stubGlobal("innerHeight", 900);

describe("Chapter 6's scenes", () => {
  it("the opening: at his desk, his line, then on his feet where play starts, the room as it was", () => {
    const { h, me, studio } = stage(); run(LATE, h, (i) => expect(me.root.visible).toBe(i < 4));
    expect(LATE.opening).toBe(true); expect(LATE.lines!.map((l) => l.text)).toEqual(["Baneshwor. New studio, bigger dreams."]); expect(IN_WORLD.has(6)).toBe(true);
    expect([h.pos.x, h.pos.z]).toEqual([START.x, START.z]); expect(me.root.visible).toBe(false); calm(studio);
  });
  it("the arrival: only ever nearer in the painting, hidden until his hand comes through, then out beside the bench, upright and smiling", () => {
    const { h, yeti, fur, studio } = stage(); let z = -99, first = "";
    run(INTRO, h, (i, u) => { if (yeti.root.visible && !first) first = `${i}/${u.toFixed(1)}`; if (i === 4) { expect(yeti.root.position.z).toBeGreaterThanOrEqual(z - 1e-6); z = yeti.root.position.z; } });
    expect(first).toBe("2/0.5"); expect(YETI_START[2]).toBeLessThan(SCREEN.z); expect(yeti.root.position.toArray()).toEqual(YETI_END); expect(yeti.root.visible).toBe(true); expect(YETI_END[0]).toBeGreaterThan(BENCH_BOX.max.x + 0.4);
    expect(yeti.play).toHaveBeenCalledWith("walk"); expect(yeti.play).toHaveBeenLastCalledWith("idle"); expect([fur.stoop, fur.reachK]).toEqual([0, 0]); expect(fur.smile).toBeGreaterThan(0);
    expect(studio.figure).toHaveBeenLastCalledWith(null); expect(studio.flakes.mock.lastCall![2]).toBeLessThan(0); calm(studio);
    for (let u = 0.05; u <= 1; u += 0.05) expect(figureAt(u)[2]).toBeGreaterThan(figureAt(u - 0.05)[2]);
    expect(Math.hypot(h.pos.x - STAND[0], h.pos.z - STAND[2])).toBeLessThan(0.5); expect(Math.hypot(h.pos.x - YETI_END[0], h.pos.z - YETI_END[2])).toBeGreaterThan(1.8); // room between them
  });
  it("the launch: the shapes go in, a dark beat, then the colour spreads from him and never draws back, and it stays", () => {
    const { h, yeti, fur, studio } = stage(); let r = 0, far = 0, shot = -1;
    run(LAUNCH, h, (i) => { if (i !== shot) { shot = i; r = 0; } const w = studio.wave.mock.lastCall; if (w && (i === 2 || i === 3)) { expect(w[2]).toBeGreaterThanOrEqual(r); r = w[2]; far = Math.max(far, r); expect(Math.hypot(w[0] - h.pos.x, w[1] - h.pos.z)).toBeLessThan(0.01); } if (i < 2) expect(studio.wave).not.toHaveBeenCalled(); });
    expect(Math.min(...studio.setGlow.mock.calls.map((c) => c[0] as number))).toBeLessThan(0.2); expect(far).toBeGreaterThan(14); // the far corner
    expect(studio.setSaturation).toHaveBeenLastCalledWith(1); for (let k = 0; k < 3; k++) expect(studio.shape.mock.calls.filter((c) => c[0] === k).at(-1)![1]).toBeNull();
    expect([yeti.root.position.x, yeti.root.position.z]).toEqual([BESIDE[0], BESIDE[2]]); expect(fur.reach).toBeNull(); calm(studio);
    expect(reachAt(-1)).toBe(0); expect(reachAt(4)).toBeGreaterThan(reachAt(2));
  });
  it("a skip from the first frame of each leaves the same room", () => {
    for (const s of [LATE, INTRO, LAUNCH]) { const { h, studio, yeti, me } = stage(); s.shots![0].start!(h); s.finish!(h); calm(studio); expect(me.root.visible).toBe(false); expect(yeti.root.visible).toBe(s !== LATE); if (s === LAUNCH) expect(studio.setSaturation).toHaveBeenLastCalledWith(1); }
  });
  it("without the yeti's model (it failed to load) the scenes still play", () => { const { h } = stage(); set.yeti = undefined; set.fur = undefined; set.me = undefined; for (const s of [LATE, INTRO, LAUNCH]) run(s, h); });
  it("every line has its own shot, inside the room, and only he moves his lips on his lines", () => {
    const { fur } = stage(); for (const l of [...TALK, ...THANKS]) { expect(inside(l.shot!.cam)).toBe(true); l.shot!.on!(); expect(fur.talking).toBe(l.who === "Yeti"); }
  });
});
