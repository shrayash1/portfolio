import { describe, expect, it } from "vitest";
import { MORNING, atTheGate } from "./ch1-film";
import { chapter1 } from "./ch1";
import { IN_WORLD } from "../ui/film/gate";

describe("Chapter 1's scenes", () => {
  it("the friend in the scene is the friend in the chapter", () => { expect(chapter1.npcs[6].url).toContain("male-05"); expect(chapter1.npcs[6].position[2]).toBeLessThan(-64); });
  it("the opening ends where play starts, and says the line the street used to", () => {
    const at: number[][] = []; MORNING.finish!({ at: (x: number, z: number, yaw: number) => at.push([x, z, yaw]) } as never);
    expect(at).toEqual([[chapter1.spawn.x, chapter1.spawn.z, 0]]); expect(MORNING.opening).toBe(true); expect(IN_WORLD.has(1)).toBe(true);
    expect(MORNING.lines![0].text).toBe(chapter1.interactables.find((i) => i.id === "t-spawn")!.thought);
  });
  it("the gate keeps the story's four lines: three said aloud, the last over the walk in; then the objective is done", async () => {
    const said: string[] = [], done: string[] = []; const api = { dialogue: async (l: { text: string }[]) => void said.push(...l.map((x) => x.text)), sequence: async (s: { lines?: { text: string }[] }) => void said.push(...s.lines!.map((x) => x.text)), complete: (id: string) => done.push(id) };
    expect(chapter1.onInteract!("school-gate", api as never)).toBe(true); await new Promise((r) => setTimeout(r, 0));
    expect(said).toEqual(chapter1.interactables.find((i) => i.id === "school-gate")!.dialogue!.map((l) => l.text)); expect(done).toEqual(["walk-to-school"]);
    expect(atTheGate("x").duration).toBeLessThan(18);
  });
});
