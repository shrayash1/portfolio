import { QUESTIONS } from "./visaQuestions";

// Ch.7's visa interview, KBC-style: pure logic, no DOM. Each attempt asks 7 or 8 questions (decided at its start) from
// the bank, with no repeats, preferring ones not seen yet. Every question is asked (no early pass); the 3rd wrong answer
// ends it at once. Passed at the end with at least 5 right and at most 2 wrong. +10 right, -5 wrong, 30 s each.
export const RIGHT = 10, WRONG = -5, TIME = 30, PASS = 5, FAIL = 3;

export interface Attempt {
  ids: number[]; // the bank indices asked, in order
  i: number; // the question now
  right: number; wrong: number; score: number;
  status: "asking" | "passed" | "failed";
  time: number; // seconds left on this question
  last: { choice: number | null; correct: boolean } | null; // the answer just given (null choice: timed out)
}

const shuffle = <T,>(a: T[], rnd: () => number) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** n distinct indices into a bank of `size`: the unseen ones first (shuffled), then seen ones if there aren't enough. */
export function pickQuestions(size: number, seen: Set<number>, rnd: () => number, n: number): number[] {
  const all = Array.from({ length: size }, (_, i) => i);
  return [...shuffle(all.filter((i) => !seen.has(i)), rnd), ...shuffle(all.filter((i) => seen.has(i)), rnd)].slice(0, n);
}

/** A new attempt of 7 or 8 questions; they are marked seen. */
export function startAttempt(seen: Set<number>, rnd: () => number = Math.random): Attempt {
  const n = rnd() < 0.5 ? 7 : 8;
  const ids = pickQuestions(QUESTIONS.length, seen, rnd, n);
  ids.forEach((i) => seen.add(i));
  return { ids, i: 0, right: 0, wrong: 0, score: 0, status: "asking", time: TIME, last: null };
}

/** Answers the current question (null: time ran out). Returns whether it was right. */
export function answer(a: Attempt, choice: number | null): boolean {
  if (a.status !== "asking") return false;
  const correct = choice !== null && choice === QUESTIONS[a.ids[a.i]].answer;
  if (correct) { a.right++; a.score += RIGHT; } else { a.wrong++; a.score += WRONG; }
  a.last = { choice, correct };
  a.i++; a.time = TIME;
  if (a.wrong >= FAIL) a.status = "failed";
  else if (a.i >= a.ids.length) a.status = a.right >= PASS ? "passed" : "failed";
  return correct;
}

/** The question's clock; at zero it counts as a wrong answer. Returns true if it just ran out. */
export function tick(a: Attempt, dt: number): boolean {
  if (a.status !== "asking") return false;
  a.time -= dt;
  if (a.time > 0) return false;
  answer(a, null);
  return true;
}
