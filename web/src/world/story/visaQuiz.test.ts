import { describe, expect, it } from "vitest";
import { startAttempt, answer, tick, pickQuestions, RIGHT, WRONG, TIME, PASS, FAIL, type Attempt } from "./visaQuiz";
import { QUESTIONS } from "./visaQuestions";

const seq = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]; };
const answerAll = (a: Attempt, correct: (k: number) => boolean) => {
  for (let k = 0; a.status === "asking"; k++) { const q = QUESTIONS[a.ids[a.i]]; answer(a, correct(k) ? q.answer : (q.answer + 1) % 4); }
  return a;
};

describe("the question bank", () => {
  it("20 questions, 4 options each, one best answer, no duplicates", () => {
    expect(QUESTIONS).toHaveLength(20);
    for (const q of QUESTIONS) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect([0, 1, 2, 3]).toContain(q.answer);
    }
    expect(new Set(QUESTIONS.map((q) => q.q)).size).toBe(20);
  });
  it("the best answers are spread over A-D (not always the same letter)", () => {
    const counts = [0, 1, 2, 3].map((k) => QUESTIONS.filter((q) => q.answer === k).length);
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(3);
  });
});

describe("an attempt", () => {
  it("asks 7 or 8 questions, chosen at the start, with no repeats", () => {
    const lengths = new Set<number>();
    for (let s = 0; s < 40; s++) {
      let x = (s + 1) * 104729; const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647;
      const a = startAttempt(new Set(), rnd);
      lengths.add(a.ids.length);
      expect(new Set(a.ids).size).toBe(a.ids.length);
      expect(a.ids.every((i) => i >= 0 && i < QUESTIONS.length)).toBe(true);
    }
    expect([...lengths].sort()).toEqual([7, 8]);
  });

  it("scores +10 right, -5 wrong, and counts them", () => {
    const a = startAttempt(new Set(), seq(0.1));
    const q0 = QUESTIONS[a.ids[0]];
    expect(answer(a, q0.answer)).toBe(true);
    expect(a).toMatchObject({ score: RIGHT, right: 1, wrong: 0, i: 1 });
    const q1 = QUESTIONS[a.ids[1]];
    expect(answer(a, (q1.answer + 2) % 4)).toBe(false);
    expect(a).toMatchObject({ score: RIGHT + WRONG, right: 1, wrong: 1, i: 2 });
  });

  it("no early pass: the 5th right answer doesn't end it; every question is asked", () => {
    const a = startAttempt(new Set(), seq(0.9)); // 8 questions
    expect(a.ids).toHaveLength(8);
    for (let k = 0; k < 5; k++) answer(a, QUESTIONS[a.ids[a.i]].answer);
    expect(a.status).toBe("asking");
    answerAll(a, () => true);
    expect(a.i).toBe(8);
    expect(a.status).toBe("passed");
    expect(a.score).toBe(8 * RIGHT);
  });

  it("the 3rd wrong answer ends it at once: failed", () => {
    const a = startAttempt(new Set(), seq(0.9));
    answerAll(a, (k) => k >= 3); // wrong, wrong, wrong
    expect(a.status).toBe("failed");
    expect(a.i).toBe(FAIL);
    expect(a.wrong).toBe(FAIL);
  });

  it("passing needs both: at least 5 right and at most 2 wrong, at the end", () => {
    const seven = startAttempt(new Set(), seq(0.1));
    expect(seven.ids).toHaveLength(7);
    answerAll(seven, (k) => k !== 1 && k !== 4); // 5 right, 2 wrong
    expect(seven).toMatchObject({ status: "passed", right: PASS, wrong: 2, score: 5 * RIGHT + 2 * WRONG });
    const eight = startAttempt(new Set(), seq(0.9));
    answerAll(eight, (k) => k > 1); // 2 wrong first, then 6 right
    expect(eight).toMatchObject({ status: "passed", right: 6, wrong: 2 });
    const late = startAttempt(new Set(), seq(0.1));
    answerAll(late, (k) => k < 4); // 4 right, then 3 wrong: out on the 3rd
    expect(late).toMatchObject({ status: "failed", right: 4, wrong: 3 });
  });

  it("a timeout counts as wrong; the clock is 30 s a question and resets for the next", () => {
    const a = startAttempt(new Set(), seq(0.1));
    expect(a.time).toBe(TIME);
    expect(tick(a, 10)).toBe(false);
    expect(a.time).toBe(TIME - 10);
    expect(tick(a, 25)).toBe(true); // ran out
    expect(a).toMatchObject({ wrong: 1, score: WRONG, i: 1, time: TIME });
    expect(a.last).toMatchObject({ choice: null, correct: false });
  });

  it("answering after the end does nothing", () => {
    const a = startAttempt(new Set(), seq(0.9));
    answerAll(a, () => false);
    const before = { ...a };
    expect(answer(a, 0)).toBe(false);
    expect(tick(a, 99)).toBe(false);
    expect(a).toMatchObject({ i: before.i, score: before.score });
  });
});

describe("retries", () => {
  it("prefer questions not seen yet; once all are seen, any (still no repeats in one attempt)", () => {
    const seen = new Set<number>();
    const a = startAttempt(seen, seq(0.9)); // 8
    expect(seen.size).toBe(8);
    const b = startAttempt(seen, seq(0.9));
    expect(b.ids.some((i) => a.ids.includes(i))).toBe(false); // all fresh
    expect(seen.size).toBe(16);
    const c = startAttempt(seen, seq(0.9)); // only 4 unseen left: all 4, then 4 seen ones
    const fresh = c.ids.filter((i) => !a.ids.includes(i) && !b.ids.includes(i));
    expect(fresh).toHaveLength(4);
    expect(c.ids.slice(0, 4).every((i) => fresh.includes(i))).toBe(true);
    expect(new Set(c.ids).size).toBe(8);
  });

  it("pickQuestions never returns more than the bank holds", () => {
    expect(pickQuestions(3, new Set([0]), seq(0.5), 8).sort()).toEqual([0, 1, 2]);
  });
});
