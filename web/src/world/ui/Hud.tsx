import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { stickVector } from "../engine/input";
import { toggleFull } from "../engine/fullscreen";
import { store } from "../store";
import { Meter } from "./Meter";
import type { ChapterInfo } from "../story/types";

/** The HUD root's class: "cinema" during a cutscene; "busy" while a dialogue, moment card or mini game is open (the touch
 *  joystick ring and look hint hide then, so they never sit over the dialogue's text). */
export const hudClass = (s: { cinema: boolean; dialogue: unknown; moment: unknown; miniGame: boolean }) =>
  "hud" + (s.cinema ? " cinema" : s.dialogue || s.moment || s.miniGame ? " busy" : "");

/** Everything drawn over the game: title card, objective, prompt, dialogue, controls and touch buttons. */
export function Hud({ chapter, subtitles, onTalk, onPause, onBrake, onHorn, onCam, onMap, onJump, onPunch }: { chapter: ChapterInfo; subtitles: boolean; onTalk: () => void; onPause: () => void; onBrake?: (on: boolean) => void; onHorn?: () => void; onCam?: () => void; onMap?: () => void; onJump?: () => void; onPunch?: () => void }) {
  const s = useSyncExternalStore(store.subscribe, store.get);
  const [card, setCard] = useState(true);
  const [kmh, setKmh] = useState(false); // Maryland: mph unless asked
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
  return (
    <div className={hudClass(s)}>
      <div className={"card" + (card ? "" : " gone")} aria-hidden={!card}>
        <span className="label">Chapter {chapter.id}</span>
        <b>{chapter.en}</b>
        <span className="dv" lang="ne">{chapter.dv} · {chapter.place}</span>
      </div>
      {s.objective && !s.cinema && (
        <div className="panel objective"><span className="label">Objective</span>{s.objective}{s.optional && <span className="opt">{s.optional}</span>}{s.meter && <Meter label={s.meter.label} value={s.meter.value} />}</div>
      )}
      {s.note && <div className="panel note" role="status">{s.note}</div>}
      {s.prompt && !s.dialogue && !s.cinema && !s.driving && ( // driving: the help line says "E get out" (the pill would sit on the car)
        <div className="prompt" role="status"><kbd>E</kbd>{s.prompt}</div>
      )}
      {s.thought && !s.dialogue && <div className="thought" role="status">{s.thought}</div>}
      {s.toast && !s.cinema && <div className="toast" role="status">{s.toast}</div>}
      {s.stamina && !s.cinema && !s.driving && <div className={"stamina" + (s.stamina.tired ? " tired" : "")} role="meter" aria-label={s.stamina.tired ? "Stamina: out of breath" : "Stamina"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={s.stamina.value}><i style={{ width: `${s.stamina.value}%` }} /></div>}
      {s.gauge && s.driving && !s.cinema && <Gauges g={s.gauge} kmh={kmh} onUnit={() => setKmh((k) => !k)} />}
      {s.wanted && !s.cinema && <div className={"wanted" + (s.wanted.searching ? " searching" : "")} role="status" aria-label={`Wanted: ${s.wanted.stars} of 5 stars${s.wanted.searching ? ", they're searching" : ""}`}>{"★".repeat(s.wanted.stars)}<i>{"★".repeat(5 - s.wanted.stars)}</i></div>}
      {s.dialogue && (
        <div className={"panel dialogue" + (s.dialogue.who === "You" ? " you" : "")} role="status">
          {s.dialogue.who !== "You" && <span className="who">{s.dialogue.who}</span>}
          {subtitles && <p>{s.dialogue.text}</p>}
          <span className="next"><kbd>E</kbd>{s.last ? "Close" : "Next"}</span>
        </div>
      )}
      <div className="panel help">
        {s.driving && s.scooter ? <>
          <span className="keys"><b>W/S</b> gas and brake · <b>A/D</b> steer · <b>H</b> horn · <b>E</b> hop off</span>
          <span className="touch"><b>Left thumb</b> to ride · <b>Brake</b> and <b>Horn</b> on the right</span>
        </> : s.driving ? <>
          <span className="keys"><b>W/S</b> gas and brake · <b>A/D</b> steer · <b>Space</b> handbrake · <b>H</b> horn · <b>C</b> camera · <b>M</b> manual (<b>R</b>/<b>Q</b> shift) · <b>Tab</b> map · <b>E</b> get out</span>
          <span className="touch"><b>Left thumb</b> to drive · <b>Brake</b> and <b>Horn</b> on the right</span>
        </> : <>
          <span className="keys"><b>WASD</b> or arrows to walk · <b>Shift</b> run · <b>mouse</b> to look · <b>E</b> interact{s.hasMap && <> · <b>M</b> map</>} · <b>Esc</b> pause</span>
          <span className="touch"><b>Left thumb</b> to walk · <b>right thumb</b> drag to look</span>
        </>}
      </div>
      <button type="button" className="tbtn pausebtn" aria-label="Pause" onClick={onPause}>II</button>
      <button type="button" className="tbtn fullbtn" aria-label="Full screen" title="Full screen" onClick={toggleFull}>⛶</button>
      <div className="ring" aria-hidden="true"><i ref={knob} /></div>
      {!s.dialogue && <span className="lookhint">Drag to look</span>}
      {s.hasMap && !s.cinema && !s.dialogue && <button type="button" className="tbtn mapbtn" onClick={onMap}>Map</button>}
      <div className="touchbtns">
        {s.driving && !s.dialogue && <>
          <button type="button" className="tbtn" onClick={onCam}>Cam</button>
          <button type="button" className="tbtn" onClick={onHorn}>Horn</button>
          <button type="button" className="tbtn" onPointerDown={() => onBrake?.(true)} onPointerUp={() => onBrake?.(false)} onPointerCancel={() => onBrake?.(false)} onPointerLeave={() => onBrake?.(false)}>Brake</button>
        </>}
        {!s.driving && !s.dialogue && <>
          <button type="button" className="tbtn" onClick={onJump}>Jump</button>
          <button type="button" className="tbtn" onClick={onPunch}>Punch</button>
        </>}
        {(s.prompt || s.dialogue) && <button type="button" className="tbtn talk" onClick={onTalk}>{s.dialogue ? "Next" : s.driving ? "Get out" : "Interact"}</button>}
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
