import { useEffect, useRef } from "react";
import { create, frame, levelOf, speedOf, W, H, GROUND, PX, SIZE, GOAL, type Jumper } from "./minigame/jumper";

const JUMP_KEYS = [" ", "arrowup", "w"];

function draw(c: CanvasRenderingContext2D, s: Jumper) {
  const scroll = s.t * speedOf(levelOf(s.score));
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
export function MiniGame({ onWin, onQuit, paused = false }: { onWin: () => void; onQuit: () => void; paused?: boolean }) {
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
