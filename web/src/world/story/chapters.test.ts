import { expect, it } from "vitest";
import { CHAPTERS } from "./chapters";

it("has 8 chapters in order (ids 1-8), all available", () => {
  expect(CHAPTERS).toHaveLength(8);
  expect(CHAPTERS.map((c) => c.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  expect(CHAPTERS[0]).toEqual({
    id: 1, en: "School days", dv: "बाल्यकाल", place: "Gyaneshwor, Kathmandu", years: "Childhood",
    era: "school", available: true, line: "Another school day in Gyaneshwor, Kathmandu.",
  });
  expect(CHAPTERS.map((c) => c.available)).toEqual([true, true, true, true, true, true, true, true]);
});

it("chapters 2-8 have the right titles, eras and places; The break is 5, DarkMatter (the yeti) 6", () => {
  const rest = CHAPTERS.slice(1);
  expect(rest.map((c) => c.en)).toEqual(["Engineer in training", "First studio", "Team lead", "The break", "The yeti", "Take-off", "Now"]);
  expect(rest.map((c) => c.era)).toEqual(["college", "me", "me", "college", "me", "me", "me"]);
  expect(rest.map((c) => c.place)).toEqual(["NCIT, Lalitpur", "Neo Digital, Maitidevi", "ChimpVine, Gairidhara", "Api Base Camp, Darchula", "DarkMatter, Baneshwor", "Kathmandu → USA", "Maryland"]);
});

it("has the agreed years and Devanagari titles", () => {
  expect(CHAPTERS.map((c) => c.years)).toEqual(["Childhood", "2017–2022", "2022–2023", "2023", "2023–2024", "2024", "2024", "2024–now"]);
  expect(CHAPTERS.map((c) => c.dv)).toEqual(["बाल्यकाल", "शिक्षा", "पहिलो काम", "नेतृत्व", "आत्मविश्वास", "यती", "बिदाइ", "अहिले"]);
});
