// Where each of his recorded lines sits: the words on screen -> [chapter, start, seconds] in public/journey/voice/<lang><chapter>.mp3.
// Written by a script when the recordings are made; the words must match the subtitle exactly (voice.test.ts checks).
export type Lang = "ne" | "en";
export type Cut = readonly [chapter: number, start: number, secs: number];
export const VOICE_V = "0"; // changes with the recordings, so an old file is never read with a new table
export const VOICE: Record<Lang, Record<string, Cut>> = { en: {}, ne: {} };
