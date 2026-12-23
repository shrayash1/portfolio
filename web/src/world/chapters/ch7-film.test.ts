import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { AIRPORT, APPROVAL, ARRIVAL, AWAY_WE_GO, CHAIR, DM_GOODBYE, HELLO, HOME_GOODBYE, NUMBER, set, START, VERDICT } from "./ch7-film";
import { BOARD, COUNTER_Z, CURB, HALL, HOME, INTERVIEW } from "./ch7-scene";
import { OFFICE } from "./ch6-scene";
import { IN_WORLD } from "../ui/film/gate";
import type { Character } from "../engine/characters";
import type { Hero, SequenceSpec, V3 } from "./types";

vi.stubGlobal("innerWidth", 1600); vi.stubGlobal("innerHeight", 900);
const actor = () => { // a stand-in for the player: remembers where a scene puts him, and what he does
  const pos = new THREE.Vector3(), log = { gaze: null as V3 | null, mood: "", wave: 0, worn: null as Character | null };
  const h = { pos, log, turn: 0, head: () => pos.clone().setY(pos.y + 1.6), yaw: () => h.turn, at: (x: number, z: number, yaw = 0, y = 0.025) => { pos.set(x, y, z); h.turn = yaw; }, face: (yaw: number) => { h.turn = yaw; }, walk: (x: number, z: number, v: number, dt: number) => { const d = Math.hypot(x - pos.x, z - pos.z), k = Math.min(1, (v * dt) / (d || 1)); pos.x += (x - pos.x) * k; pos.z += (z - pos.z) * k; return d < 0.01; }, follow: () => ({ pos: [pos.x, 2, pos.z + 4] as V3, look: [pos.x, 1.5, pos.z] as V3 }), gaze: (p: V3 | null) => { log.gaze = p; }, mood: (m: string) => { log.mood = m; }, wave: (k: number) => { log.wave = k; }, wear: (c: Character) => { log.worn = c; }, light: vi.fn(), sfx: vi.fn() };
  return new Proxy(h, { get: (t, k) => (k in t ? t[k as keyof typeof t] : () => undefined) }) as unknown as Hero & typeof h;
};
const person = () => ({ root: new THREE.Group(), play: vi.fn(), gaze: vi.fn(), face: { mood: vi.fn(), say: vi.fn() } }) as unknown as Character & { play: ReturnType<typeof vi.fn>; face: { say: ReturnType<typeof vi.fn>; mood: ReturnType<typeof vi.fn> } };
const stage = () => {
  const o = () => { const x = new THREE.Object3D(); x.visible = false; return x; }, cast = { officer: person(), me: person(), hood: person(), seat: person(), mum: person(), dad: person(), crew: [person(), person(), person()] };
  const spy = { show: vi.fn(), plane: vi.fn(), lamp: vi.fn(), serving: vi.fn(), board: vi.fn(), view: vi.fn(), studio: { key: vi.fn(), dim: vi.fn(), setGlow: vi.fn() } }, taxi = new THREE.Object3D();
  cast.me.root.visible = false; Object.assign(set, { ...spy, cabin: { view: spy.view, cove: vi.fn(), ahead: vi.fn(), tick: vi.fn(), group: new THREE.Group() }, desk: { papers: o(), stamp: o(), mark: o(), slip: o() }, back: o(), officer: cast.officer, me: cast.me, hood: cast.hood, seat: cast.seat, home: [cast.dad, cast.mum], curb: [cast.dad, cast.mum], crew: cast.crew, cars: [taxi], yeti: null, night: false, hero: undefined }); set.wavers.clear();
  return { ...spy, ...cast, taxi, desk: set.desk!, h: actor() };
};
const at = (p: V3 | V3[] | ((u: number, h: Hero) => V3), u: number, h: Hero): V3 => typeof p === "function" ? p(u, h) : (Array.isArray(p[0]) ? new THREE.Vector3(...(p as V3[])[0]).lerp(new THREE.Vector3(...(p as V3[]).at(-1)!), u).toArray() : p) as V3;
const run = (s: SequenceSpec, h: Hero, ok: (cam: V3, shot: number) => boolean, each?: (shot: number, u: number) => void) => { s.shots!.forEach((x, i) => { x.start?.(h); const n = Math.ceil(x.dur * 30); for (let k = 0; k <= n; k++) { x.play?.(k / n, 1 / 30, h); const cam = at(x.cam as V3, k / n, h); expect(ok(cam, i), `shot ${i} at ${cam.map((v) => v.toFixed(2))}`).toBe(true); expect(at(x.look as V3, k / n, h).every(Number.isFinite)).toBe(true); each?.(i, k / n); } }); s.finish?.(h); };
const inHall = ([x, y, z]: V3) => Math.abs(x - HALL.x) < HALL.w / 2 - 0.1 && Math.abs(z - HALL.z) < HALL.d / 2 - 0.1 && y > 0.3 && y < HALL.h - 0.2;
const overGround = ([x, y, z]: V3) => [x, y, z].every(Number.isFinite) && y > 0.3;

describe("Chapter 7's scenes", () => {
  it("the opening: he waits in the front row, the board turns to 24, his token, then on his feet where play starts", () => {
    const { h, me, desk, serving, lamp } = stage(); run(NUMBER, h, inHall, (i) => { expect(me.root.visible).toBe(i < 4); if (i === 3) expect(desk.slip.position.distanceTo(new THREE.Vector3(CHAIR[0], 0.62, CHAIR[2]))).toBeLessThan(0.4); });
    expect(NUMBER.opening).toBe(true); expect(IN_WORLD.has(7)).toBe(true); expect(serving.mock.calls).toEqual([[23, 1], [24, 3], [24, 3]]);
    expect([h.pos.x, h.pos.z]).toEqual([START.x, START.z]); expect(me.root.visible || desk.slip.visible).toBe(false); expect(lamp).toHaveBeenLastCalledWith(0, null);
    expect(BOARD[2]).toBeLessThan(CHAIR[2]); // (the board is in front of the chairs)
  });
  it("at the window: every line has its own shot inside the hall, from the listener's side, and only the officer's own lines move him", () => {
    const { officer } = stage(); expect([...HELLO, ...APPROVAL].map((l) => l.text)).toEqual(["Good morning. Passport and your admission papers, please.", "Good morning. Here you are.", "Your visa is approved. Good luck with your studies.", "Thank you. Really, thank you."]);
    for (const l of [...HELLO, ...APPROVAL]) { expect(inHall(l.shot!.cam)).toBe(true); expect(l.shot!.cam[2] > COUNTER_Z).toBe(l.who === "Officer"); l.shot!.on!(); expect(officer.play).toHaveBeenLastCalledWith(l.who === "Officer" ? "talk" : "listen"); if (l.who === "Officer") expect(officer.face.say).toHaveBeenLastCalledWith(l.text); }
  });
  it("the verdict: a silence, then the stamp comes down, and only then its mark is on the paper", () => {
    const { h, desk } = stage(); let low = 9;
    run(VERDICT, h, inHall, (i, u) => { expect(desk.papers.visible).toBe(true); expect(desk.mark.visible).toBe(i === 2 && u >= 0.4); if (i === 2) low = Math.min(low, desk.stamp.position.y); });
    expect(low).toBeCloseTo(1.115, 1); expect([desk.mark.visible, desk.stamp.visible]).toEqual([true, false]); expect([h.pos.x, h.pos.z]).toEqual(INTERVIEW.stand); expect(VERDICT.lines ?? []).toEqual([]);
  });
  it("the studio: everyone stops, everyone waves, and he turns round at the door", () => {
    const { h, crew, show, studio } = stage(); let most = 0, waved = 0;
    run(DM_GOODBYE, h, ([x, y, z]) => Math.abs(x) < OFFICE.w / 2 && Math.abs(z) < OFFICE.d / 2 && y > 0.3 && y < OFFICE.h, () => { most = Math.max(most, set.wavers.size); waved = Math.max(waved, h.log.wave); });
    expect(show).toHaveBeenCalledWith("studio"); expect(most).toBe(crew.length); expect(waved).toBe(1); expect(studio.key).toHaveBeenLastCalledWith(null);
  });
  it("home and the airport: they wave as he goes, further and further; he is in the hoodie, and turns back once at the doors", () => {
    const { h, taxi, hood } = stage(); let gone = 0, back = false;
    run(HOME_GOODBYE, h, overGround, (i) => { if (i < 3) expect(set.wavers.size).toBe(0); else { expect(set.wavers.size).toBe(2); expect(taxi.visible).toBe(false); back ||= set.back!.visible; const d = HOME.x - h.pos.x; expect(d).toBeGreaterThanOrEqual(gone); gone = d; } });
    expect(gone).toBeGreaterThan(12); expect(back).toBe(true); expect(h.log.worn).toBe(hood);
    let last = 9; run(AIRPORT, h, overGround, (i, u) => { if (i === 3) { if (u === 0) last = h.pos.z; expect(h.pos.z).toBeGreaterThanOrEqual(last - 1e-6); last = h.pos.z; } });
    expect(last).toBeGreaterThan(CURB.z + 4); expect(h.turn).toBe(0); // at the doors, facing them
  });
  it("the flight: rolls, climbs, crosses the range and the night, and comes down in the morning; his face is last", () => {
    const { h, plane, view, seat, show } = stage(), ys: number[] = [];
    run(AWAY_WE_GO, h, overGround); for (const [p] of plane.mock.calls) if (p) ys.push(p.y); expect(ys[0]).toBe(0); expect(Math.max(...ys)).toBeGreaterThan(400);
    plane.mockClear(); run(ARRIVAL, h, overGround); const down = plane.mock.calls.filter(([p]) => p).map(([p]) => p.y); expect(down.at(-1)).toBe(0);
    expect([...new Set(view.mock.calls.map(([v]) => v))]).toEqual(["city", "range", "sea", "lights", "dawn"]); expect(show).toHaveBeenLastCalledWith("cabin");
    expect(seat.face.say).toHaveBeenCalledWith("Hello, America."); expect(seat.face.say).toHaveBeenLastCalledWith(null);
  });
  it("a skip from the first frame of each leaves everything as it was", () => {
    for (const s of [NUMBER, VERDICT, DM_GOODBYE, HOME_GOODBYE, AIRPORT, AWAY_WE_GO, ARRIVAL]) { const { h, me, taxi, desk, plane, hood } = stage(); s.shots![0].start!(h); s.finish!(h); expect([me.root.visible, taxi.visible, set.back!.visible, desk.slip.visible, set.wavers.size, h.log.wave]).toEqual([false, true, false, false, 0, 0]); if (s.hideWorld) expect(plane).toHaveBeenLastCalledWith(null); if (s === HOME_GOODBYE || s === AIRPORT) expect(h.log.worn).toBe(hood); }
  });
  it("whoever failed to load is simply not there: the scenes still play", () => { const { h } = stage(); Object.assign(set, { officer: null, me: undefined, hood: undefined, seat: undefined, desk: undefined, cabin: undefined, back: undefined, home: [], curb: [], crew: [], cars: [] }); for (const s of [NUMBER, VERDICT, DM_GOODBYE, HOME_GOODBYE, AIRPORT, AWAY_WE_GO, ARRIVAL]) run(s, h, ([, y]) => Number.isFinite(y)); });
});
