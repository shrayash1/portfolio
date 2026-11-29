// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { Quiz, HOLD_MS, REVEAL_MS } from "./Quiz";
import { QUESTIONS } from "../story/visaQuestions";

let root: Root | null = null;
beforeEach(() => vi.useFakeTimers());
afterEach(() => { act(() => root?.unmount()); root = null; document.body.replaceChildren(); vi.useRealTimers(); });
const mount = async (el: React.ReactElement) => {
  const host = document.createElement("div"); document.body.append(host);
  root = createRoot(host);
  await act(async () => { root!.render(el); });
};
const text = () => document.body.textContent ?? "";
const current = () => QUESTIONS.find((q) => text().includes(q.q))!;
const key = async (k: string) => { await act(async () => { dispatchEvent(new KeyboardEvent("keydown", { key: k })); }); };
const pass = async (ms: number) => { await act(async () => { vi.advanceTimersByTime(ms); }); };
/** Picks an option (right or wrong), locks it in, and waits through the lock-in and the reveal. */
const reply = async (right: boolean) => {
  const q = current(), k = right ? q.answer : (q.answer + 1) % 4;
  await key(String(k + 1));
  expect(text()).toMatch(/Lock kiya jaye\?/);
  await key("Enter");
  await pass(HOLD_MS + REVEAL_MS + 50);
};

it("asks 'Question 1 of 7 (or 8)', shows the score, the ✓/✗ counts, the clock and the disclaimer", async () => {
  await mount(<Quiz onWin={() => {}} onQuit={() => {}} />);
  expect(text()).toMatch(/Question 1 of [78]/);
  expect(text()).toContain("A game, not visa advice.");
  expect(text()).toMatch(/Score\s*0/);
  expect(text()).toContain("30");
  expect(document.querySelectorAll(".quiz-option")).toHaveLength(4);
  expect(current()).toBeDefined();
});

it("a right answer: lock-in, green reveal, +10, then the next question", async () => {
  await mount(<Quiz onWin={() => {}} onQuit={() => {}} />);
  const q = current();
  await key("abcd"[q.answer]); // letters work too
  await key("Enter");
  expect(document.querySelector(".quiz-option.locked")).not.toBeNull();
  await pass(HOLD_MS + 10);
  expect(document.querySelector(".quiz-option.right")).not.toBeNull();
  expect(text()).toMatch(/Score\s*10/);
  await pass(REVEAL_MS + 10);
  expect(text()).toMatch(/Question 2 of/);
});

it("three wrong answers end it: 'Your interview didn't go well. Try again.' and a retry with fresh questions", async () => {
  const quit = vi.fn();
  await mount(<Quiz onWin={() => {}} onQuit={quit} seen={new Set()} />);
  const first: string[] = [];
  for (let k = 0; k < 3; k++) { first.push(current().q); await reply(false); }
  expect(text()).toContain("Your interview didn't go well. Try again.");
  await act(async () => { [...document.querySelectorAll("button")].find((b) => b.textContent === "Try again")!.click(); });
  expect(text()).toMatch(/Question 1 of/);
  expect(first).not.toContain(current().q);
  await act(async () => { [...document.querySelectorAll("button")].find((b) => b.textContent === "Leave")!.click(); });
  expect(quit).toHaveBeenCalled();
});

it("a time-out counts as wrong", async () => {
  await mount(<Quiz onWin={() => {}} onQuit={() => {}} />);
  await pass(30_100);
  expect(text()).toMatch(/Time's up/);
  expect(text()).toMatch(/Score\s*-5/);
});

it("all asked with no more than 2 wrong: approved; Continue reports the win and closes", async () => {
  const win = vi.fn(), quit = vi.fn();
  await mount(<Quiz onWin={win} onQuit={quit} />);
  const n = Number(/Question 1 of (\d)/.exec(text())![1]);
  for (let k = 0; k < n; k++) await reply(k !== 2);
  expect(text()).toMatch(/Visa approved/);
  expect(win).toHaveBeenCalledTimes(1);
  await act(async () => { [...document.querySelectorAll("button")].find((b) => b.textContent === "Continue")!.click(); });
  expect(quit).toHaveBeenCalled();
});

it("tells the scene when a question is up (the officer talks) and when it isn't (lock-in, reveal, closed)", async () => {
  const seen: boolean[] = [];
  const h = (e: Event) => seen.push((e as CustomEvent<{ asking: boolean }>).detail.asking);
  addEventListener("journey:quiz", h);
  try {
    await mount(<Quiz onWin={() => {}} onQuit={() => {}} seen={new Set()} />);
    expect(seen).toEqual([true]);
    const q = current();
    await key(String(q.answer + 1)); await key("Enter"); // locked in: listening
    expect(seen).toEqual([true, false]);
    await pass(HOLD_MS + REVEAL_MS + 50); // the next question
    expect(seen).toEqual([true, false, true]);
    act(() => root!.unmount()); root = null;
    expect(seen.at(-1)).toBe(false);
  } finally { removeEventListener("journey:quiz", h); }
});
