import { lazy, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import "./world.css";
import { Game } from "./engine/game";
import { initialQuality, lookFor, saveQuality } from "./engine/renderer";
import { audio, loadSoundPrefs, saveSoundPrefs } from "./engine/audio";
import { hasNepali, savedLang, setVoiceLang, voiceLang } from "./engine/voice";
import { VoicePick } from "./ui/VoicePick";
import { setFull } from "./engine/fullscreen";
import { chapter1 } from "./chapters/ch1";
import { chapter2 } from "./chapters/ch2";
import { chapter3 } from "./chapters/ch3";
import { chapter4 } from "./chapters/ch4";
import { chapterBreak } from "./chapters/ch-break";
import { chapter6 } from "./chapters/ch6";
import { chapter7 } from "./chapters/ch7";
import { chapter8 } from "./chapters/ch8";
import type { ChapterScene } from "./chapters/types";
import { CHAPTERS } from "./story/chapters";
import { memoryCount } from "./story/memories";
import { canSkip, completed, loadProgress, saveSeen, sceneKey, nextChapter, pickChapter, saveProgress } from "./story/progress";
import { store } from "./store";
import { StartScreen } from "./ui/StartScreen";
import { ChapterSelect } from "./ui/ChapterSelect";
import { Memories } from "./ui/Memories";
import { Backdrop, PIC, PIC_URL } from "./ui/Backdrop";
import { Hud } from "./ui/Hud";
import { Moment } from "./ui/Moment";
import { vlogHooksFor } from "./ui/VlogPlayer";
import { ClipPip } from "./ui/ClipPip";
import { Cinema } from "./ui/Cinema";
import { MiniGame } from "./ui/MiniGame";
import { PauseMenu, timeFor, type Settings } from "./ui/PauseMenu";
import { WorldMap } from "./ui/WorldMap";
import { FILMS, IN_WORLD, loadFilmPref, saveFilmPref, wantsFilm } from "./ui/film/gate";
import type { FilmSpec } from "./ui/film/types";

const FilmIntro = lazy(() => import("./ui/FilmIntro")); // only fetched when a film actually plays

type Screen = "start" | "select" | "memories" | "play";
const SCENES: Record<number, ChapterScene> = { 1: chapter1, 2: chapter2, 3: chapter3, 4: chapter4, 5: chapterBreak, 6: chapter6, 7: chapter7, 8: chapter8 };

export function WorldApp() {
  const [screen, setScreen] = useState<Screen>("start");
  const [chapterId, setChapterId] = useState(1);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false); pausedRef.current = paused;
  const [failed, setFailed] = useState(false);
  const [tuning, setTuning] = useState(false); // the settings panel, open over the start menu
  const [settings, setSettings] = useState<Settings>(() => { const quality = initialQuality(); return { quality, look: lookFor(quality), time: "auto", subtitles: true, ...loadSoundPrefs(), film: loadFilmPref(), voice: voiceLang() }; });
  const [askVoice, setAskVoice] = useState(() => hasNepali() && !savedLang()); // the first visit: which language he speaks
  const [film, setFilm] = useState<FilmSpec | null>(null); // the film playing now (the game starts when it ends)
  const filmGate = useRef<(() => void) | null>(null); const filmWanted = useRef(false);
  const [closing, setClosing] = useState<"off" | "wait" | "play" | "done">("off"); // chapter-end film (capable devices): plays before the end card
  const host = useRef<HTMLDivElement>(null);
  const game = useRef<Game | null>(null);
  const pauseRef = useRef<() => void>(() => {});
  const live = useRef(settings); live.current = settings;
  const ui = useSyncExternalStore(store.subscribe, store.get);
  const next = nextChapter(chapterId, SCENES, CHAPTERS);

  // sound: on by default, but it starts on the first tap or key (the browser rule); hover/click sounds for every button
  useEffect(() => { audio.setEnabled(live.current.sound); audio.setVolume(live.current.volume); return audio.arm(); }, []);

  useEffect(() => {
    if (screen !== "play" || !host.current) return;
    const el = host.current;
    const pause = () => { g.pause(); setPaused(true); };
    pauseRef.current = pause;
    const g = new Game({
      host: el,
      onPause: pause,
      onComplete: () => saveProgress(completed(chapterId, nextChapter(chapterId, SCENES, CHAPTERS))),
      canSkip: (s) => canSkip(chapterId, sceneKey(s), !nextChapter(chapterId, SCENES, CHAPTERS)), onSeen: (s) => saveSeen(chapterId, sceneKey(s)),
    });
    game.current = g;
    setFailed(false);
    let alive = true; // a film intro (capable devices) holds the start of the chapter until it ends or is skipped
    const gate = filmWanted.current ? new Promise<void>((res) => { filmGate.current = res; FILMS[chapterId]().then(setFilm, res); }) : Promise.resolve();
    filmWanted.current = false;
    void gate.then(() => { if (!alive) return; setFilm(null); return g.start(SCENES[chapterId]); }).then(() => {
      if (game.current !== g) return; // left or switched chapter while loading
      if (!el.querySelector("canvas")) setFailed(true); // no WebGL: the note says why
      else { g.setQuality(live.current.quality); g.setLook(live.current.look); g.bag = live.current.bag ?? "auto"; if (live.current.time !== "auto") { g.autoTime = false; g.setTime(live.current.time); } } // Auto: the chapter's own time, already lit
    }).catch((e) => {
      console.error(e);
      if (game.current === g) { store.set({ loading: false }); setFailed(true); } // a load error must not leave the loading screen up forever
    });
    return () => {
      alive = false; filmGate.current = null; setFilm(null);
      g.dispose(); game.current = null; pauseRef.current = () => {}; el.replaceChildren();
      store.set({ objective: null, optional: null, prompt: null, dialogue: null, note: null, loading: false, thought: null, last: false, complete: false, moment: null, subtitle: null, rec: null, cinema: false, opening: false, seqTitle: null, seqGroup: null, miniGame: false, miniKind: "jumper", meter: null, clip: null, toast: null, driving: false, wanted: null, gauge: null, map: false, hasMap: false });
      setPaused(false);
    };
  }, [screen, chapterId]);

  const wantsOutro = !IN_WORLD.has(chapterId) && wantsFilm(chapterId, settings.film !== false);
  useEffect(() => {
    if (screen !== "play" || !ui.complete) { setClosing("off"); return; }
    if (!wantsOutro) return;
    let alive = true; setClosing("wait");
    FILMS[chapterId]().then((s) => { if (alive) { setFilm(s); setClosing("play"); } }, () => alive && setClosing("done"));
    return () => { alive = false; };
  }, [screen, ui.complete, chapterId]); // eslint-disable-line react-hooks/exhaustive-deps -- the setting is read once, when the chapter ends

  const play = (id: number) => { filmWanted.current = !IN_WORLD.has(id) && wantsFilm(id, live.current.film !== false); setFull(true); setChapterId(id); setScreen("play"); }; // every way into a chapter is a click: full screen then
  // the real vlog over a moment card: the game holds still and goes quiet (no pause menu), then carries on
  const vlogHooks = useMemo(() => vlogHooksFor(() => game.current, () => pausedRef.current, (on) => audio.duck(on)), []);
  const resume = () => { setPaused(false); game.current?.resume(); };
  const change = (s: Settings) => {
    if (s.quality !== settings.quality) { game.current?.setQuality(s.quality); saveQuality(s.quality); }
    if (s.look !== settings.look) game.current?.setLook(s.look);
    if (game.current) game.current.bag = s.bag ?? "auto";
    if (game.current) game.current.autoTime = s.time === "auto";
    if (s.time !== settings.time) game.current?.setTime(timeFor(s.time, SCENES[chapterId].time));
    if (s.sound !== settings.sound) audio.setEnabled(s.sound);
    if (s.volume !== settings.volume) audio.setVolume(s.volume);
    if (s.sound !== settings.sound || s.volume !== settings.volume) saveSoundPrefs({ sound: s.sound, volume: s.volume });
    if (s.film !== settings.film) saveFilmPref(s.film !== false);
    if (s.voice && s.voice !== settings.voice) setVoiceLang(s.voice);
    setSettings(s);
  };

  const resumeAt = pickChapter(loadProgress().lastChapter, SCENES);
  return (
    <>
      <div ref={host} className="gamehost" />
      {screen === "memories" && <Memories onPick={play} onBack={() => setScreen("start")} />}
      {screen !== "play" && <Backdrop at={screen === "start" ? "start" : "select"} />}
      {screen === "start" && <StartScreen chapter={resumeAt} done={loadProgress().done} settings={settings} onSettings={change} onOpenSettings={() => setTuning(true)} onPlay={() => play(resumeAt)} onSelect={() => setScreen("select")} onMemories={() => setScreen("memories")} onSandbox={() => play(8)} />}
      {screen === "start" && tuning && <PauseMenu settings={settings} onSettings={change} onResume={() => setTuning(false)} />}
      {screen === "start" && askVoice && <VoicePick onPick={(voice) => { setVoiceLang(voice); setSettings((s) => ({ ...s, voice })); setAskVoice(false); }} />}
      {screen === "select" && <ChapterSelect done={loadProgress().done} ready={Object.keys(SCENES).map(Number)} now={resumeAt} onPick={play} onBack={() => setScreen("start")} />}
      {screen === "play" && ui.loading && (
        <div className="screen loading" role="status" style={{ "--b": PIC_URL("b" + chapterId), "--c": PIC_URL("c" + chapterId) } as CSSProperties}>
          <p className="strip"><b>✦ Chapter {chapterId} · {CHAPTERS[chapterId - 1].en}</b><span><i>★</i> Memories {memoryCount(chapterId).found}/{memoryCount(chapterId).total}</span></p>
          <p className="place">{CHAPTERS[chapterId - 1].place}</p>
          <p className="big small">{CHAPTERS[chapterId - 1].en}</p>
          <p className="sub"><span className="dv" lang="ne">{CHAPTERS[chapterId - 1].dv}</span> · {CHAPTERS[chapterId - 1].line}</p>
          <p className="wait">Loading chapter…</p><i className="run-line" />
        </div>
      )}
      {screen === "play" && failed && (
        <main className="screen" role="alert">
          <p>{ui.note ?? "This browser can't show the 3D world."}</p>
          <a className="btn primary" href="/">Back to the website</a>
        </main>
      )}
      {screen === "play" && !failed && !ui.loading && (
        <Hud chapter={CHAPTERS[chapterId - 1]} subtitles={settings.subtitles} onTalk={() => game.current?.interact()} onPause={() => pauseRef.current()} onBrake={(on) => game.current?.brake(on)} onRun={(on) => game.current?.run(on)} onHorn={() => game.current?.horn()} onCam={() => game.current?.camToggle()} onMap={() => game.current?.openMap()} onJump={() => game.current?.hop()} onPunch={() => game.current?.jab()} />
      )}
      {screen === "play" && !failed && !ui.loading && ui.map && game.current && <WorldMap view={game.current.mapView()} onClose={() => game.current?.closeMap()} />}
      {screen === "play" && !failed && !ui.loading && <Cinema onSkip={() => game.current?.skip()} onSkipGroup={() => game.current?.skipGroup()} />}
      {screen === "play" && film && closing !== "play" && <Suspense fallback={null}><FilmIntro spec={film} locked={!canSkip(chapterId, "film", !next)} onSeen={() => saveSeen(chapterId, "film")} onDone={() => filmGate.current?.()} /></Suspense>}
      {screen === "play" && film && closing === "play" && <Suspense fallback={null}><FilmIntro spec={film} closing={chapterId} locked={!canSkip(chapterId, "closing", !next)} onSeen={() => saveSeen(chapterId, "closing")} onDone={() => { setFilm(null); setClosing("done"); }} /></Suspense>}
      {screen === "play" && !failed && !ui.loading && <ClipPip clip={ui.clip} hidden={paused} />}
      {screen === "play" && !failed && !ui.loading && <Moment onContinue={() => game.current?.continueMoment()} vlogHooks={vlogHooks} />}
      {screen === "play" && !failed && !ui.loading && ui.miniGame && <MiniGame kind={ui.miniKind} paused={paused} onWin={() => game.current?.miniGameWon()} onQuit={() => game.current?.endMiniGame()} />}
      {screen === "play" && ui.complete && !paused && (!wantsOutro || closing === "done") && (
        <main className="screen endcard" role="dialog" aria-label="Chapter complete">
          <p className="tag">{CHAPTERS[chapterId - 1].en}</p>
          <h2 className="big small">Chapter {chapterId} complete</h2>
          <p className="sub">Memories {memoryCount(chapterId).found}/{memoryCount(chapterId).total} found</p>
          {next ? <div className="upnext"><img src={PIC("c" + next)} alt="" width="640" height="360" /><p className="sub">Next: {CHAPTERS[next - 1].en}.</p></div> : <p className="sub">The next chapter is coming soon.</p>}
          <nav className="menu">
            {next && <button type="button" className="btn primary" autoFocus onClick={() => play(next)}>Continue to Chapter {next}</button>}
            <a className={"btn" + (next ? "" : " primary")} href="portfolio.html#work" autoFocus={!next}>See the games →</a>
            <button type="button" className="btn" onClick={() => setScreen("select")}>Chapter select</button>
          </nav>
        </main>
      )}
      {screen === "play" && paused && (
        <PauseMenu chapter={CHAPTERS[chapterId - 1]} objective={ui.objective} settings={settings} onSettings={change} onResume={resume} onSelect={() => setScreen("select")} />
      )}
    </>
  );
}
