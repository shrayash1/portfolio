import { expect, it } from "vitest";
import { Objectives } from "./objectives";

it("tracks required and optional objectives", () => {
  const o = new Objectives([
    { id: "walk-to-school", text: "Walk to school" },
    { id: "cyber-cafe", text: "Visit the cyber cafe", optional: true },
  ]);
  expect(o.active()?.id).toBe("walk-to-school");
  expect(o.allRequiredDone()).toBe(false);
  o.complete("nope");
  expect(o.isDone("nope")).toBe(false);
  o.complete("walk-to-school");
  expect(o.isDone("walk-to-school")).toBe(true);
  expect(o.allRequiredDone()).toBe(true);
});

it("a group of objectives shows as one counted line, in any order, until the group is done", () => {
  const o = new Objectives([
    { id: "i1", text: "Help the interns", group: "interns" },
    { id: "i2", text: "Help the interns", group: "interns" },
    { id: "i3", text: "Help the interns", group: "interns" },
    { id: "wall", text: "See what the team shipped" },
  ]);
  expect(o.text()).toBe("Help the interns: 0/3");
  o.complete("i3");
  expect(o.text()).toBe("Help the interns: 1/3");
  o.complete("i3"); // once only
  expect(o.text()).toBe("Help the interns: 1/3");
  o.complete("i1");
  expect(o.text()).toBe("Help the interns: 2/3");
  o.complete("i2");
  expect(o.text()).toBe("See what the team shipped");
  o.complete("wall");
  expect(o.text()).toBeNull();
});

it("a group whose members have icons shows them, found ones filled (Find the shapes: ● △ □)", () => {
  const o = new Objectives([
    { id: "c", text: "Find the shapes", group: "s", icon: ["○", "●"] },
    { id: "t", text: "Find the shapes", group: "s", icon: ["△", "▲"] },
    { id: "q", text: "Find the shapes", group: "s", icon: ["□", "■"] },
  ]);
  expect(o.text()).toBe("Find the shapes: ○ △ □");
  o.complete("q");
  expect(o.text()).toBe("Find the shapes: ○ △ ■");
});
