import { useEffect, useRef } from "react";
import { create, frame, levelOf, W, H, GROUND, PX, SIZE, GOAL, type Jumper } from "./minigame/jumper";
import * as hoops from "./minigame/hoops";
import type { MiniKind } from "../store";
import { Quiz } from "./Quiz";

const JUMP_KEYS = [" ", "arrowup", "w"];

function draw(c: CanvasRenderingContext2D, s: Jumper) {
  const scroll = s.dist;
  const sky = c.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, "#0b1424"); sky.addColorStop(1, "#16284a");
  c.fillStyle = sky; c.fillRect(0, 0, W, GROUND);
  c.fillStyle = "rgba(130,170,255,.18)"; // far "code" lines drifting by, for depth
  for (let i = 0; i < 9; i++) { const x = ((i * 53 - scroll * 0.25) % (W + 60) + W + 60) % (W + 60) - 30; c.fillRect(x, 18 + ((i * 37) % 90), 22 + (i % 3) * 14, 3); }
  c.fillStyle = "#29d17a"; c.fillRect(0, GROUND, W, H - GROUND);
  c.fillStyle = "#1f9e5c"; for (let x = -(scroll % 32); x < W; x += 32) c.fillRect(x, GROUND, 16, 5);
  c.fillStyle = "#e8407e"; for (const b of s.blocks) c.fillRect(Math.round(b.x), GROUND - b.h, b.w, b.h);
  // the square, spinning while it is in the air
  c.save(); c.translate(PX + SIZE / 2, GROUND - s.y - SIZE / 2); c.rotate(s.y > 0 ? (s.t * 9) % (Math.PI * 2) : 0);
  c.fillStyle = "#ffd447"; c.fillRect(-SIZE / 2, -SIZE / 2, SIZE, SIZE);
  c.fillStyle = "#1a1226"; c.fillRect(1, -4, 3, 3); c.fillRect(6, -4, 3, 3);
  c.restore();
  c.fillStyle = "#fff6e6"; c.font = "8px 'Press Start 2P', monospace"; c.textBaseline = "top";
  c.fillText(s.won ? `SCORE ${s.score}` : `SCORE ${s.score}/${GOAL}`, 8, 8);
  c.textAlign = "center"; c.fillStyle = "#ffb347"; c.fillText(`LV ${levelOf(s.score)}`, W / 2, 8); c.fillStyle = "#fff6e6";
  c.textAlign = "right"; c.fillText(`BEST ${s.best}`, W - 8, 8); c.textAlign = "left";
  if (s.flash > 0) { c.fillStyle = `rgba(232,64,126,${s.flash * 0.6})`; c.fillRect(0, 0, W, H); c.fillStyle = "#fff6e6"; c.textAlign = "center"; c.fillText("OOPS! AGAIN", W / 2, 70); c.textAlign = "left"; }
  if (s.level > 0) { // "level complete!" over the running game, fading out
    c.globalAlpha = Math.min(1, s.level / 0.4);
    c.fillStyle = "rgba(11,20,36,.55)"; c.fillRect(0, 52, W, 44);
    c.fillStyle = "#ffb347"; c.font = "12px 'Press Start 2P', monospace"; c.textAlign = "center"; c.fillText(`LEVEL ${s.cleared} COMPLETE!`, W / 2, 66); c.textAlign = "left";
    c.globalAlpha = 1;
  }
}

/** The lab PC's screen: a 2D canvas game drawn with code. Space / ↑ / W / click / tap jumps. It keeps going after the goal
 *  (reported once through onWin); only Quit, or Esc (handled by the game), closes it. */
type Props = { onWin: () => void; onQuit: () => void; paused?: boolean };

/** The mini game overlay of a kind: the lab's square that jumps, or the court's free throws. */
export function MiniGame({ kind = "jumper", ...p }: Props & { kind?: MiniKind }) {
  return kind === "quiz" ? <Quiz {...p} /> : kind === "hoops" ? <FreeThrows {...p} /> : <SquareJumps {...p} />;
}

function SquareJumps({ onWin, onQuit, paused = false }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const win = useRef(onWin); win.current = onWin;
  const frozen = useRef(paused); frozen.current = paused; // the game's pause menu is open: the run holds still
  useEffect(() => {
    const c = canvas.current!.getContext("2d");
    const s = create((Date.now() % 100000) + 1);
    let jump = false, raf = 0, last = performance.now(), told = false;
    const key = (e: KeyboardEvent) => { if (!frozen.current && JUMP_KEYS.includes(e.key.toLowerCase())) { e.preventDefault(); jump = true; } };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      last = frame(s, last, now, jump, document.hidden || frozen.current); jump = false; // held while hidden or paused
      if (c) draw(c, s);
      if (s.won && !told) { told = true; win.current(); }
    };
    addEventListener("keydown", key);
    raf = requestAnimationFrame(loop);
    canvas.current!.onpointerdown = (e) => { e.preventDefault(); if (!frozen.current) jump = true; };
    canvas.current!.focus();
    return () => { cancelAnimationFrame(raf); removeEventListener("keydown", key); };
  }, []);
  return (
    <div className="minigame" role="dialog" aria-label="The square that jumps">
      <div className="mg-monitor">
        <div className="mg-screen"><canvas ref={canvas} width={W} height={H} tabIndex={0} aria-label="Game screen: jump over the blocks" /></div>
        <div className="mg-bar">
          <span className="mg-hint">Space / tap to jump · every {GOAL} is a level · Quit when done</span>
          <button type="button" className="btn" onClick={onQuit}>Quit</button>
        </div>
      </div>
    </div>
  );
}

// ---------- the court's free throws ----------
const HW = hoops.W, HH = hoops.H, FL = hoops.FLOOR, sy = (y: number) => FL - y; // world y (up) to the screen row

function drawHoops(c: CanvasRenderingContext2D, s: hoops.Hoops, pull: { x: number; y: number } | null) {
  const sky = c.createLinearGradient(0, 0, 0, FL);
  sky.addColorStop(0, "#7fb4e0"); sky.addColorStop(1, "#d9e6ee");
  c.fillStyle = sky; c.fillRect(0, 0, HW, FL);
  c.fillStyle = "#5f8f4c"; for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(20 + i * 50, FL - 44, 22 + (i % 3) * 6, 0, Math.PI * 2); c.fill(); } // the trees over the wall
  c.fillStyle = "#9a4632"; c.fillRect(0, FL - 38, HW, 26); // the compound wall
  c.fillStyle = "#bdb5a6"; c.fillRect(0, FL - 40, HW, 3);
  c.fillStyle = "#3f6f7a"; c.fillRect(0, FL - 12, HW, HH - FL + 12); // the court
  c.fillStyle = "#e8eef0"; c.fillRect(0, FL - 1, HW, 2);
  const lv = hoops.levelOf(s.score), h = hoops.hoopAt(lv, s.t), board = h.x + hoops.RIM + 3;
  c.fillStyle = "#6d7076"; c.fillRect(board + 8, sy(h.y + 30), 4, h.y + 30); // the post
  c.fillRect(board + 2, sy(h.y + 24), 8, 3);
  c.fillStyle = "#f4f4f0"; c.fillRect(board, sy(h.y + 36), 4, 38); // the backboard, edge on
  c.fillStyle = "#c0392b"; c.fillRect(board, sy(h.y + 14), 4, 12);
  c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 1; // the net
  for (let k = 0; k <= 4; k++) { const x0 = h.x - hoops.RIM + (k * hoops.RIM) / 2; c.beginPath(); c.moveTo(x0, sy(h.y)); c.lineTo(h.x + (x0 - h.x) * 0.55, sy(h.y - 16)); c.stroke(); }
  c.fillStyle = "#ff7a1a"; c.fillRect(h.x - hoops.RIM, sy(h.y) - 1, hoops.RIM * 2 + 3, 3); // the rim
  const b = s.ball ?? { x: hoops.HAND.x, y: hoops.HAND.y };
  if (pull && !s.ball) { // the aiming dots: only the start of the arc
    c.fillStyle = "rgba(255,246,230,.95)";
    for (const p of hoops.preview(pull.x, pull.y)) c.fillRect(Math.round(p.x) - 1, Math.round(sy(p.y)) - 1, 2, 2);
  }
  c.fillStyle = "rgba(0,0,0,.25)"; c.beginPath(); c.ellipse(b.x, FL + 3, 6, 2, 0, 0, Math.PI * 2); c.fill(); // its shadow
  c.fillStyle = "#e0702a"; c.beginPath(); c.arc(b.x, sy(b.y), hoops.BALL_R, 0, Math.PI * 2); c.fill();
  c.strokeStyle = "#5a2a10"; c.beginPath(); c.moveTo(b.x - hoops.BALL_R, sy(b.y)); c.lineTo(b.x + hoops.BALL_R, sy(b.y)); c.moveTo(b.x, sy(b.y) - hoops.BALL_R); c.lineTo(b.x, sy(b.y) + hoops.BALL_R); c.stroke();
  c.font = "8px 'Press Start 2P', monospace"; c.textBaseline = "top"; c.fillStyle = "#1a1226";
  c.fillText(s.won ? `SCORE ${s.score}` : `SCORE ${s.score}/${hoops.GOAL}`, 8, 8);
  c.textAlign = "center"; c.fillStyle = "#b3401a"; c.fillText(`LV ${lv}`, HW / 2, 8); c.fillStyle = "#1a1226";
  c.textAlign = "right"; c.fillText(`BEST ${s.best}`, HW - 8, 8); c.textAlign = "center";
  if (!s.ball && !pull && s.score === 0 && s.miss === 0) c.fillText("DRAG BACK, LET GO", HW / 2, 30);
  if (s.swish > 0) { c.fillStyle = `rgba(41,120,60,${Math.min(1, s.swish * 2)})`; c.fillText("SWISH!", h.x, sy(h.y + 50)); }
  if (s.miss > 0) { c.fillStyle = `rgba(192,57,43,${Math.min(1, s.miss * 2)})`; c.fillText("MISS! AGAIN", HW / 2, 70); }
  if (s.level > 0) {
    c.globalAlpha = Math.min(1, s.level / 0.4);
    c.fillStyle = "rgba(11,20,36,.55)"; c.fillRect(0, 52, HW, 44);
    c.fillStyle = "#ffb347"; c.font = "12px 'Press Start 2P', monospace"; c.fillText(`LEVEL ${s.cleared} COMPLETE!`, HW / 2, 66);
    c.globalAlpha = 1;
  }
  c.textAlign = "left";
}

/** The court's free throws: drag back (mouse or finger) and let go; the dots show the start of the arc. Every 5 in a row is
 *  a level (the hoop moves further, then slides); a miss starts the streak again. It goes on until Quit / Esc. */
function FreeThrows({ onWin, onQuit, paused = false }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const win = useRef(onWin); win.current = onWin;
  const frozen = useRef(paused); frozen.current = paused;
  useEffect(() => {
    const cv = canvas.current!, c = cv.getContext("2d");
    const s = hoops.create();
    let raf = 0, last = performance.now(), told = false, press: { x: number; y: number } | null = null, pull: { x: number; y: number } | null = null;
    const at = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); return { x: ((e.clientX - r.left) * HW) / (r.width || HW), y: ((e.clientY - r.top) * HH) / (r.height || HH) }; };
    cv.onpointerdown = (e) => { e.preventDefault(); if (frozen.current || s.ball) return; press = at(e); pull = { x: 0, y: 0 }; cv.setPointerCapture?.(e.pointerId); };
    cv.onpointermove = (e) => { if (press) { const p = at(e); pull = { x: p.x - press.x, y: p.y - press.y }; } };
    cv.onpointerup = (e) => { if (press && !frozen.current) { const p = at(e); hoops.shoot(s, p.x - press.x, p.y - press.y); } press = null; pull = null; };
    cv.onpointercancel = () => { press = null; pull = null; };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!document.hidden && !frozen.current) hoops.step(s, (now - last) / 1000); // held while hidden or paused
      last = now;
      if (c) drawHoops(c, s, pull);
      if (s.won && !told) { told = true; win.current(); }
    };
    raf = requestAnimationFrame(loop);
    cv.focus();
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="minigame" role="dialog" aria-label="Free throws">
      <div className="mg-monitor">
        <div className="mg-screen"><canvas ref={canvas} width={HW} height={HH} tabIndex={0} aria-label="Basketball court: drag back and let go to shoot" /></div>
        <div className="mg-bar">
          <span className="mg-hint">Drag back, let go to shoot · {hoops.GOAL} in a row is a level · Quit when done</span>
          <button type="button" className="btn" onClick={onQuit}>Quit</button>
        </div>
      </div>
    </div>
  );
}
