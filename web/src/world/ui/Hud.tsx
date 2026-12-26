import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { stickVector } from "../engine/input";
import { toggleFull } from "../engine/fullscreen";
import { shown } from "../engine/voice";
import { store } from "../store";
import { Meter } from "./Meter";
import type { ChapterInfo } from "../story/types";

/** The HUD root's class: "cinema" during a cutscene; "busy" while a dialogue, moment card or mini game is open (the touch
 *  joystick ring and look hint hide then, so they never sit over the dialogue's text). */
export const hudClass = (s: { cinema: boolean; dialogue: unknown; moment: unknown; miniGame: boolean }) =>
  "hud" + (s.cinema ? " cinema" : s.dialogue || s.moment || s.miniGame ? " busy" : "");

// Our own simple glyphs (24 x 24), white on the round buttons: `d` is filled, `l` is drawn with a thick round line.
const GLYPHS = {
  run: { d: "M15.6 1.9a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6z", l: "M13.4 8.6l-2.6 5.2 3.7 2.8-.9 5M10.8 13.8l-2 3.6-4.8.3M13.4 8.6l3.2 3 3.2-1.2M13.4 8.6l-4.3.2-2.2 3.3" },
  jump: { d: "M12 3a2.3 2.3 0 1 1 0 4.6A2.3 2.3 0 0 1 12 3z", l: "M12 9.6v4.6l-3.4 2.1.6 3.6M12 14.2l3.4 2.1-.6 3.6M12 10L8.2 7.4 6.4 3.6M12 10l3.8-2.6 1.8-3.8" },
  punch: { d: "M4.4 7.2a1.7 1.7 0 0 1 3.4 0v4.3H4.4zM8.5 5.6a1.7 1.7 0 0 1 3.4 0v5.9H8.5zM12.6 5.9a1.7 1.7 0 0 1 3.4 0v5.6h-3.4zM16.7 7.6a1.6 1.6 0 0 1 3.2 0V14c0 3-1.7 4.7-3.6 5.3V22H8v-2.6c-2.2-.8-3.6-2.6-3.6-5v-2.1h9.3a1.5 1.5 0 0 1 0 3H9.6v.8h4.1a2.3 2.3 0 0 0 2.3-2.3 2.3 2.3 0 0 0-.4-1.3h1.1z" },
  hand: { d: "M8.6 13V4.2a1.7 1.7 0 0 1 3.4 0v5.6l5.6 1.2a2.6 2.6 0 0 1 2 3l-.9 5a3.2 3.2 0 0 1-3.2 2.6h-3.4a3.2 3.2 0 0 1-2.5-1.2l-5-6a1.6 1.6 0 0 1 2.3-2.2z" },
  cam: { d: "M3 7.5h4L8.6 5h6.8L17 7.5h4V19H3zM12 9.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6z" },
  horn: { d: "M3 9.5v5h3.4l6.1 4.3V5.2L6.4 9.5z", l: "M15.8 9.3a4 4 0 0 1 0 5.4M18.4 6.6a7.6 7.6 0 0 1 0 10.8" },
  brake: { d: "M11 8h2v5h-2zM11 14.4h2v2h-2z", l: "M12 5.6a6.4 6.4 0 1 0 0 12.8 6.4 6.4 0 0 0 0-12.8zM4 5.4a10.4 10.4 0 0 0 0 13.2M20 5.4a10.4 10.4 0 0 1 0 13.2" },
  pause: { d: "M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" }, full: { l: "M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15" }, map: { l: "M4 6.6l5.3-2 5.4 2 5.3-2v12.8l-5.3 2-5.4-2-5.3 2zM9.3 4.6v12.8M14.7 6.6v12.8" },
  mouse: { l: "M12 3.4a5 5 0 0 1 5 5v7.2a5 5 0 0 1-10 0V8.4a5 5 0 0 1 5-5zM12 6.8v3" },
  bang: { d: "M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21zM10.6 6h2.8l-.4 7.6h-2zM12 15.2a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2z" },
  pin: { d: "M12 2a7 7 0 0 0-7 7c0 4.9 7 13 7 13s7-8.1 7-13a7 7 0 0 0-7-7zM12 6.4a2.7 2.7 0 1 1 0 5.4 2.7 2.7 0 0 1 0-5.4z" },
  info: { d: "M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21zM12 5.6a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2zM10.6 10.4h2.8v7.8h-2.8z" },
} as const satisfies Record<string, { d?: string; l?: string }>;
const Glyph = ({ i }: { i: keyof typeof GLYPHS }) => { const g: { d?: string; l?: string } = GLYPHS[i]; return <svg className={"glyph g-" + i} viewBox="0 0 24 24" aria-hidden="true">{g.d && <path d={g.d} fill="currentColor" fillRule="evenodd" />}{g.l && <path d={g.l} fill="none" stroke="currentColor" strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" />}</svg>; };
/** A round action button: its glyph, its key and name under it (hidden on touch screens until a key is pressed). */
const Act = ({ i, label, hint, ...on }: { i: keyof typeof GLYPHS; label: string; hint?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" className={"tbtn act a-" + i} aria-label={label} title={hint ? `${label} (${hint})` : label} {...on}><i><Glyph i={i} /></i><span>{hint && <kbd>{hint}</kbd>}{label}</span></button>;
/** A control on the keyboard: its key caps and what they do. */
const Keys = ({ k, children }: { k: string; children: React.ReactNode }) => <span className="chip">{k.split(" ").map((x) => (x === "mouse" ? <Glyph key={x} i="mouse" /> : <kbd key={x}>{x}</kbd>))}{children}</span>;

/** Everything drawn over the game: title card, objective, prompt, dialogue, controls and touch buttons. A row of slots at the
 *  top and one at the bottom (world.css): things in a slot push each other along, so nothing can overlap or leave the screen. */
export function Hud({ chapter, subtitles, onTalk, onPause, onBrake, onRun, onHorn, onCam, onMap, onJump, onPunch }: { chapter: ChapterInfo; subtitles: boolean; onTalk: () => void; onPause: () => void; onBrake?: (on: boolean) => void; onRun?: (on: boolean) => void; onHorn?: () => void; onCam?: () => void; onMap?: () => void; onJump?: () => void; onPunch?: () => void }) {
  const s = useSyncExternalStore(store.subscribe, store.get);
  const [card, setCard] = useState(true);
  const [kmh, setKmh] = useState(false); // Maryland: mph unless asked
  useEffect(() => { // a keyboard on a touch screen: its keys are written on the controls until a thumb takes the stick again
    const cl = document.documentElement.classList, on = () => cl.add("keyboard"), off = (e: TouchEvent) => { if (e.touches[0]?.clientX < innerWidth * 0.4) cl.remove("keyboard"); };
    addEventListener("keydown", on); addEventListener("touchstart", off, { passive: true });
    return () => { removeEventListener("keydown", on); removeEventListener("touchstart", off); };
  }, []);
  useEffect(() => {
    const t = setTimeout(() => setCard(false), 4000);
    return () => clearTimeout(t);
  }, []);
  // the ring shows where the left thumb is; the game reads the same touches itself (input.ts)
  const knob = useRef<HTMLElement>(null);
  useEffect(() => {
    let id = -1, ox = 0, oy = 0;
    const put = (x: number, y: number) => knob.current?.style.setProperty("transform", `translate(${x * 34}px, ${y * 34}px)`);
    const down = (e: PointerEvent) => { if (e.pointerType === "touch" && e.clientX < innerWidth / 2 && id < 0) { id = e.pointerId; ox = e.clientX; oy = e.clientY; } };
    const move = (e: PointerEvent) => { if (e.pointerId === id) { const v = stickVector(e.clientX - ox, e.clientY - oy); put(v.x, v.y); } };
    const up = (e: PointerEvent) => { if (e.pointerId === id) { id = -1; put(0, 0); } };
    addEventListener("pointerdown", down); addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
    return () => { removeEventListener("pointerdown", down); removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); };
  }, []);
  const [run, setRun] = useState(false); // the Run button stays on until pressed again (the right thumb is needed to look)
  const running = (on: boolean) => { setRun(on); onRun?.(on); };
  // Pinch-zoomed (a trackpad does it too), the part of the page you see is smaller than the page: the HUD keeps inside that part.
  useEffect(() => {
    const v = window.visualViewport, st = document.documentElement.style; if (!v) return;
    const fit = () => { const px = [v.offsetLeft, v.offsetTop, innerWidth - v.offsetLeft - v.width, innerHeight - v.offsetTop - v.height]; ["--vl", "--vt", "--vr", "--vb"].forEach((k, i) => st.setProperty(k, `${v.scale > 1.01 ? Math.max(0, Math.round(px[i])) : 0}px`)); };
    fit(); v.addEventListener("resize", fit); v.addEventListener("scroll", fit);
    return () => { v.removeEventListener("resize", fit); v.removeEventListener("scroll", fit); };
  }, []);
  const hold = s.mouse ? <><Keys k="mouse">Look</Keys><Keys k="Esc">Free the mouse</Keys></> : <Keys k="mouse">Click to look</Keys>;
  const keepFocus = (e: React.MouseEvent) => e.preventDefault(); // a clicked button must not take the keyboard from the game (Space would press it again)
  return (
    <div className={hudClass(s) + (s.hasMap ? " map" : "")}>
      <div className="hud-top">
        {s.objective && !s.cinema && (
          <div className="panel objective">
            <Glyph i="bang" /><span className="head">Objective</span>
            <Glyph i="pin" /><span>{s.objective}</span>
            {s.optional && <><Glyph i="info" /><span className="opt">{s.optional}</span></>}
            {s.meter && <Meter label={s.meter.label} value={s.meter.value} />}
          </div>
        )}
        <div className={"card" + (s.opening ? " chapname" : card ? "" : " gone")} aria-hidden={!card && !s.opening}>
          <span className="label">Chapter {chapter.id}</span>
          <b>{chapter.en}</b>
          <span className="dv" lang="ne">{chapter.dv} · {chapter.place}</span>
        </div>
        <div className="hud-mid">
          {s.wanted && !s.cinema && <div className={"wanted" + (s.wanted.searching ? " searching" : "")} role="status" aria-label={`Wanted: ${s.wanted.stars} of 5 stars${s.wanted.searching ? ", they're searching" : ""}`}>{"★".repeat(s.wanted.stars)}<i>{"★".repeat(5 - s.wanted.stars)}</i></div>}
          {s.note && <div className="panel note" role="status">{s.note}</div>}
          {s.toast && !s.cinema && <div className="toast" role="status">{s.toast}</div>}
        </div>
        <div className="hud-right" onMouseDown={keepFocus}>
          <button type="button" className="tbtn pausebtn" aria-label="Pause" title="Pause (Esc)" onClick={onPause}><Glyph i="pause" /></button>
          <button type="button" className="tbtn fullbtn" aria-label="Full screen" title="Full screen" onClick={toggleFull}><Glyph i="full" /></button>
          {s.hasMap && !s.cinema && !s.dialogue && <button type="button" className="tbtn mapbtn" aria-label="Map" title="Map" onClick={onMap}><Glyph i="map" /></button>}
        </div>
      </div>
      <div className="hud-bottom">
        <div className="hud-left">
          <div className="ring" aria-hidden="true"><svg viewBox="0 0 124 124"><path d="M62 9l7 10H55zM62 115l7-10H55zM9 62l10-7v14zM115 62l-10-7v14z" /></svg><i ref={knob} /></div>
          <div className="help">
            {s.driving ? <>
              {hold}<Keys k="W S">{s.scooter ? "Pedal, brake" : "Gas, brake"}</Keys><Keys k="A D">Steer</Keys>{!s.scooter && <Keys k="Space">Handbrake</Keys>}<Keys k="H">{s.scooter ? "Bell" : "Horn"}</Keys>
              {!s.scooter && <><Keys k="C">Camera</Keys><Keys k="M">Manual</Keys><Keys k="Q R">Shift</Keys><Keys k="Tab">Map</Keys></>}<Keys k="E">{s.scooter ? "Hop off" : "Get out"}</Keys>
            </> : <>
              {hold}<Keys k="W A S D">Move</Keys><Keys k="Shift">Run</Keys><Keys k="E">Interact</Keys>{s.hasMap && <Keys k="M">Map</Keys>}
            </>}
          </div>
        </div>
        <div className="hud-centre">
          {s.prompt && !s.dialogue && !s.cinema && !s.driving && ( // driving: the help line says "E get out" (the pill would sit on the car)
            <div className="prompt" role="status"><kbd>E</kbd>{s.prompt}</div>
          )}
          {s.stamina && !s.cinema && !s.driving && <div className={"stamina" + (s.stamina.tired ? " tired" : "")} role="meter" aria-label={s.stamina.tired ? "Stamina: out of breath" : "Stamina"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={s.stamina.value}><i style={{ width: `${s.stamina.value}%` }} /></div>}
          {s.thought && !s.dialogue && <div className="thought" role="status">{s.thought}</div>}
          {card && !s.dialogue && <span className="lookhint">Left thumb walks · drag on the right to look</span>}
          {s.gauge && s.driving && !s.cinema && <Gauges g={s.gauge} kmh={kmh} onUnit={() => setKmh((k) => !k)} />}
          {s.dialogue && (
            <div className={"panel dialogue" + (s.dialogue.who === "You" ? " you" : "")} role="status">
              {s.dialogue.who !== "You" && <span className="who">{s.dialogue.who}</span>}
              {subtitles && <p>{shown(s.dialogue.text)}</p>}
              <span className="next"><kbd>E</kbd>{s.last ? "Close" : "Next"}</span>
            </div>
          )}
        </div>
        <div className={"touchbtns" + (s.driving ? " drive" : "")} onMouseDown={keepFocus}>
          {(s.prompt || s.dialogue) && <button type="button" className="tbtn talk" onClick={onTalk}>{s.dialogue ? "Next" : s.driving ? "Get out" : <><Glyph i="hand" />Interact</>}</button>}
          {s.driving && !s.dialogue && <>
            <Act i="cam" label="Camera" onClick={onCam} />
            <Act i="horn" label="Horn" onClick={onHorn} />
            <Act i="brake" label="Brake" onPointerDown={() => onBrake?.(true)} onPointerUp={() => onBrake?.(false)} onPointerCancel={() => onBrake?.(false)} onPointerLeave={() => onBrake?.(false)} />
          </>}
          {!s.driving && !s.dialogue && <>
            <Act i="run" label="Run" hint="Shift" aria-pressed={run} onClick={() => running(!run)} />
            <Act i="jump" label="Jump" hint="Space" onClick={onJump} />
            <Act i="punch" label="Punch" hint="F" onClick={onPunch} />
          </>}
        </div>
      </div>
    </div>
  );
}

/** Speedometer (mph, or km/h on a tap), a tachometer bar to the redline, the gear. Compact on phones. */
export function Gauges({ g, kmh, onUnit }: { g: { speed: number; rpm: number; redline: number; gear: string; health?: number }; kmh: boolean; onUnit: () => void }) {
  const v = Math.round(Math.abs(g.speed) * (kmh ? 3.6 : 2.23694)), r = Math.max(0, Math.min(1, g.rpm / g.redline)), hp = Math.round(Math.max(0, Math.min(1, g.health ?? 1)) * 100);
  const hc = hp > 60 ? "ok" : hp >= 30 ? "warn" : "crit";
  return (
    <div className="gauges" role="status" aria-label={`${v} ${kmh ? "km/h" : "mph"}, gear ${g.gear}`}>
      <button type="button" className="gauge-speed" onClick={onUnit} title="mph / km/h"><b>{v}</b><small>{kmh ? "km/h" : "mph"}</small></button>
      <span className={"gauge-tach" + (r > 0.9 ? " red" : "")}><i style={{ width: `${Math.round(r * 100)}%` }} /><small>{Math.round(g.rpm / 100) / 10}k rpm</small></span>
      <b className="gauge-gear">{g.gear}</b>
      {g.health !== undefined && <span className={"gauge-car " + hc} role="meter" aria-label={hp > 0 ? `Car condition ${hp}%` : "Car wrecked: get out (E)"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={hp}><small>{hp > 0 ? "Car" : "Wrecked"}</small><i><b style={{ width: `${hp}%` }} /></i>{hp === 0 && <em>Get out (E)</em>}</span>}
    </div>
  );
}
