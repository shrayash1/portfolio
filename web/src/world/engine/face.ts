import * as THREE from "three";
import { spoken } from "./voice";

// His face (the owner's own avatars carry eleven facial shapes, scripts/face-shapes.mjs): blinks, small eye movements, a mood,
// and a mouth that follows the words on screen, timed from the text and stretched to the recording where there is one.
export const SHAPES = ["blink", "squint", "wide", "browUp", "browDown", "open", "smile", "sad", "round", "press", "stretch"] as const;
export type Shape = (typeof SHAPES)[number];
export type Mood = "calm" | "happy" | "warm" | "tired" | "worried" | "awe" | "focus" | "proud";
type Mix = Partial<Record<Shape, number>>;

export const MOODS: Record<Mood, Mix> = {
  calm: { smile: 0.14, browUp: 0.06 },
  warm: { smile: 0.34, squint: 0.14, browUp: 0.1 },
  happy: { smile: 0.72, squint: 0.34, browUp: 0.18, open: 0.05 },
  proud: { smile: 0.42, squint: 0.22, browDown: 0.06 },
  tired: { blink: 0.26, browUp: 0.12, sad: 0.08 },
  worried: { browUp: 0.55, sad: 0.24, press: 0.2 },
  awe: { wide: 0.38, browUp: 0.48, open: 0.1, smile: 0.12 },
  focus: { squint: 0.32, browDown: 0.36, press: 0.14 },
};

export const LETTERS_PER_SECOND = 14; // an easy speaking pace; the text is read at about this speed too
/** The mouth for one letter: vowels open it, m/b/p close it, o/u round it; a space or a comma lets it rest. */
export function mouthFor(ch: string): Mix {
  if ("aA".includes(ch)) return { open: 0.5, stretch: 0.1 };
  if ("eEiIyY".includes(ch)) return { open: 0.24, stretch: 0.42 };
  if ("oOuUwW".includes(ch)) return { open: 0.28, round: 0.75 };
  if ("mMbBpP".includes(ch)) return { press: 0.65 };
  if ("fFvV".includes(ch)) return { press: 0.35, open: 0.06 };
  if (/[a-zA-Z0-9]/.test(ch)) return { open: 0.16, stretch: 0.14 };
  return {};
}
/** How long a line takes to say, with a breath at each comma and full stop. */
export const sayTime = (text: string) => text.length / LETTERS_PER_SECOND + (text.match(/[,.:;!?…]/g)?.length ?? 0) * 0.22;
/** The letter being said t seconds into a line ("" in a pause and once it is over). Pure. */
export function letterAt(text: string, t: number): string {
  for (const ch of text) { t -= 1 / LETTERS_PER_SECOND + (/[,.:;!?…]/.test(ch) ? 0.22 : 0); if (t < 0) return /[,.:;!?…]/.test(ch) ? "" : ch; }
  return "";
}

export interface Face { mood(m: Mood): void; say(text: string | null): void; saying(): boolean; blink(): void; lids(down: number): void; update(dt: number): void }

/** Drives every mesh of the model that has facial shapes; null if it has none. */
export function makeFace(model: THREE.Object3D, rnd: () => number = Math.random): Face | null {
  const parts: { w: number[]; at: Partial<Record<Shape, number>> }[] = [];
  model.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.morphTargetDictionary && m.morphTargetInfluences) parts.push({ w: m.morphTargetInfluences, at: m.morphTargetDictionary as Partial<Record<Shape, number>> }); });
  if (!parts.length) return null;
  const now = Object.fromEntries(SHAPES.map((s) => [s, 0])) as Record<Shape, number>;
  let mood: Mix = MOODS.calm, line: string | null = null, said = 0, pace = 1, wait = 1 + rnd() * 3, b = -1, t = rnd() * 10, down = 0;
  return {
    mood(m) { mood = MOODS[m]; },
    say(text) { if (text === line) return; line = text; said = 0; const rec = text ? spoken(text) : null; pace = rec ? sayTime(text!) / rec.cut[2] : 1; },
    saying: () => !!line && said < sayTime(line),
    blink() { if (b < 0) b = 0; },
    lids(k) { down = k; },
    update(dt) {
      t += dt;
      if ((wait -= dt) <= 0) { b = 0; wait = rnd() < 0.16 ? 0.28 : 1.8 + rnd() * 3.6; } // now and then two in a row
      let shut = 0;
      if (b >= 0) { b += dt / 0.19; shut = b >= 1 ? 0 : b < 0.35 ? b / 0.35 : 1 - (b - 0.35) / 0.65; if (b >= 1) b = -1; } // down fast, up slower
      const talk = line && (said += dt * pace) < sayTime(line), mouth = talk ? mouthFor(letterAt(line!, said)) : {};
      const life = Math.sin(t * 0.7) * Math.sin(t * 0.31 + 1); // the brows are never quite still
      for (const s of SHAPES) {
        let to = mood[s] ?? 0;
        if (talk && (s === "smile" || s === "sad" || s === "press")) to *= 0.55; // the words take over the mouth
        to += mouth[s] ?? 0;
        if (s === "browUp") to += 0.05 * life + (talk ? 0.12 * Math.max(0, Math.sin(said * 2.1)) : 0);
        if (s === "blink") to += down;
        const fast = s === "open" || s === "round" || s === "stretch" || s === "press";
        now[s] += (to - now[s]) * (1 - Math.exp(-dt * (fast ? 17 : 5)));
      }
      const lid = Math.min(1, Math.max(now.blink, shut));
      for (const p of parts) for (const s of SHAPES) { const i = p.at[s]; if (i !== undefined) p.w[i] = s === "blink" ? lid : s === "wide" || s === "squint" ? now[s] * (1 - lid) : now[s]; }
    },
  };
}
