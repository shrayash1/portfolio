import { useEffect, useReducer, useRef } from "react";
import { startAttempt, answer, tick, TIME, type Attempt } from "../story/visaQuiz";
import { QUESTIONS } from "../story/visaQuestions";
import { audio } from "../engine/audio";
import { play, type SfxName } from "../engine/sfx";

export const HOLD_MS = 1400, REVEAL_MS = 1700; // the lock-in's held breath, then the reveal
const LETTERS = "ABCD";
const SESSION = new Set<number>(); // the questions asked so far this session: a retry prefers fresh ones
const sfx = (n: SfxName, gain?: number) => { if (audio.ctx) play(audio, n, { dry: audio.bus.ui, wet: audio.reverb }, { gain }); };

type Phase = "ask" | "lock" | "hold" | "reveal" | "result";

/** Ch.7's visa interview, KBC-style: pick an answer (1-4 / A-D or tap), "Lock kiya jaye?", lock it in (Enter or tap
 *  again), a held breath, then the green (or red) reveal. 7 or 8 questions, 30 s each; three wrong and it's over (try
 *  again with fresh questions). Esc (the game) leaves. A game, not visa advice. */
export function Quiz({ onWin, onQuit, paused = false, seen = SESSION }: { onWin: () => void; onQuit: () => void; paused?: boolean; seen?: Set<number> }) {
  const [, redraw] = useReducer((x: number) => x + 1, 0);
  const s = useRef<{ a: Attempt; phase: Phase; pick: number | null; told: boolean } | null>(null);
  if (!s.current) s.current = { a: startAttempt(seen), phase: "ask", pick: null, told: false };
  const st = s.current;
  const frozen = useRef(paused); frozen.current = paused;
  const win = useRef(onWin); win.current = onWin;

  const reveal = () => { // the answer is in (or the time ran out): show it, then the next question or the end
    st.phase = "reveal"; redraw();
    sfx(st.a.last?.correct ? "chime" : "lap", st.a.last?.correct ? 1 : 1.4);
    setTimeout(() => {
      if (st.a.status === "asking") { st.phase = "ask"; st.pick = null; }
      else {
        st.phase = "result";
        sfx(st.a.status === "passed" ? "flourish" : "stinger");
        if (st.a.status === "passed" && !st.told) { st.told = true; win.current(); }
      }
      redraw();
    }, REVEAL_MS);
  };
  const choose = (k: number) => {
    if (st.phase !== "ask" && st.phase !== "lock") return;
    if (st.phase === "lock" && st.pick === k) return lockIn(); // tapping the picked answer again locks it
    st.pick = k; st.phase = "lock"; sfx("tick", 0.6); redraw();
  };
  const lockIn = () => {
    if (st.phase !== "lock" || st.pick === null) return;
    st.phase = "hold"; sfx("swell", 0.8); redraw();
    setTimeout(() => { answer(st.a, st.pick); reveal(); }, HOLD_MS);
  };
  const retry = () => { s.current = { a: startAttempt(seen), phase: "ask", pick: null, told: false }; redraw(); };

  // tells the scene whether a question is up (Ch.7's officer talks while it is, and listens between)
  const asked = useRef<boolean | null>(null);
  useEffect(() => {
    const asking = st.phase === "ask" || st.phase === "lock";
    if (asking !== asked.current) { asked.current = asking; dispatchEvent(new CustomEvent("journey:quiz", { detail: { asking } })); }
  });
  useEffect(() => () => { dispatchEvent(new CustomEvent("journey:quiz", { detail: { asking: false } })); }, []);

  useEffect(() => { // the clock: runs while a question waits for its answer; held under the pause menu or a hidden tab
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now(), dt = (now - last) / 1000; last = now;
      const cur = s.current!;
      if (frozen.current || document.hidden || (cur.phase !== "ask" && cur.phase !== "lock")) return;
      const before = Math.ceil(cur.a.time);
      if (tick(cur.a, dt)) { cur.pick = null; reveal(); return; }
      const after = Math.ceil(cur.a.time);
      if (after !== before) { if (after <= 5) sfx("tick", 0.8); redraw(); }
    }, 100);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (frozen.current) return;
      const k = e.key.toLowerCase(), n = "1234".indexOf(k), l = "abcd".indexOf(k);
      if (n >= 0 || (l >= 0 && k.length === 1)) { e.preventDefault(); choose(n >= 0 ? n : l); }
      else if (k === "enter") { e.preventDefault(); lockIn(); }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  const a = st.a, qi = st.phase === "reveal" || st.phase === "result" ? a.ids[a.i - 1] : a.ids[a.i], q = QUESTIONS[qi];
  const n = st.phase === "reveal" || st.phase === "result" ? a.i : a.i + 1;
  const optClass = (k: number) => {
    let c = "quiz-option";
    if (st.phase === "lock" && st.pick === k) c += " picked";
    if (st.phase === "hold" && st.pick === k) c += " locked";
    if (st.phase === "reveal" || st.phase === "result") { if (k === q.answer) c += " right"; else if (a.last?.choice === k) c += " wrong"; }
    return c;
  };
  return (
    <div className="minigame quiz" role="dialog" aria-label="Visa interview">
      <div className="quiz-card">
        <header className="quiz-head">
          <span className="quiz-n">Question {Math.min(n, a.ids.length)} of {a.ids.length}</span>
          <span className="quiz-tally" aria-label={`${a.right} right, ${a.wrong} wrong`}><b className="ok">✓ {a.right}</b><b className="no">✗ {a.wrong}</b></span>
          <span className="quiz-score">Score <b>{a.score}</b></span>
          {!(st.phase === "result" && a.status === "passed") && <button type="button" className="btn quiz-leave" onClick={onQuit}>Leave</button>}
        </header>
        <div className="quiz-clock" aria-label={`${Math.ceil(a.time)} seconds left`}>
          <i style={{ width: `${(Math.max(0, a.time) / TIME) * 100}%` }} className={a.time <= 5 ? "low" : ""} />
          <span>{Math.ceil(Math.max(0, a.time))}</span>
        </div>
        {st.phase !== "result" ? (
          <>
            <p className="quiz-q">{q.q}</p>
            <div className="quiz-options">
              {q.options.map((o, k) => (
                <button key={k} type="button" className={optClass(k)} onClick={() => choose(k)} disabled={st.phase === "hold" || st.phase === "reveal"}>
                  <b>{LETTERS[k]}</b>{o}
                </button>
              ))}
            </div>
            <div className="quiz-foot" role="status">
              {st.phase === "ask" && <span>Pick an answer: 1-4, A-D or tap</span>}
              {st.phase === "lock" && <><span className="quiz-lock">Lock kiya jaye? Final answer?</span><button type="button" className="btn primary" onClick={lockIn}>Lock it</button></>}
              {st.phase === "hold" && <span className="quiz-lock">Locked in…</span>}
              {st.phase === "reveal" && <span className={a.last?.correct ? "quiz-good" : "quiz-bad"}>{a.last?.choice === null ? "Time's up!" : a.last?.correct ? "Correct! +10" : "Wrong. −5"}</span>}
            </div>
          </>
        ) : a.status === "passed" ? (
          <div className="quiz-result">
            <p className="quiz-good big">Visa approved!</p>
            <p>{a.right} of {a.ids.length} right · score {a.score}</p>
            <button type="button" className="btn primary" autoFocus onClick={onQuit}>Continue</button>
          </div>
        ) : (
          <div className="quiz-result">
            <p className="quiz-bad">Your interview didn't go well. Try again.</p>
            <p>{a.right} right · {a.wrong} wrong · score {a.score}</p>
            <button type="button" className="btn primary" autoFocus onClick={retry}>Try again</button>
          </div>
        )}
        <p className="quiz-note">A game, not visa advice.</p>
      </div>
    </div>
  );
}
