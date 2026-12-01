import { useEffect, useRef } from "react";
import { create, frame, levelOf, W, H, GROUND, PX, SIZE, GOAL, type Jumper } from "./minigame/jumper";
import * as hoops from "./minigame/hoops";
import * as pen from "./minigame/penalty";
import * as row from "./minigame/boat";
import * as pitch from "./minigame/pitch";
import * as pick from "./minigame/pick";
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
  return kind === "quiz" ? <Quiz {...p} /> : kind === "hoops" ? <FreeThrows {...p} /> : kind === "penalty" ? <Penalties {...p} /> : kind === "boat" ? <Rowing {...p} /> : kind === "football" || kind === "pingpong" ? <PitchGame {...p} kind={kind} /> : kind === "frog" || kind === "shapes" ? <PickGame {...p} kind={kind} /> : <SquareJumps {...p} />;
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

/** A canvas mini game in the shared monitor frame: `setup` wires its input and returns `tick`, which steps and draws it
 *  each frame (dt 0 while hidden or paused) and says whether a goal was ever reached (reported once). Quit / Esc close it. */
type Setup = (cv: HTMLCanvasElement, at: (e: PointerEvent) => { x: number; y: number }, frozen: () => boolean) => { tick(dt: number, c: CanvasRenderingContext2D | null): boolean; off?(): void };
function Frame({ onWin, onQuit, paused = false, w, h, label, hint, setup }: Props & { w: number; h: number; label: string; hint: string; setup: Setup }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const win = useRef(onWin); win.current = onWin;
  const frozen = useRef(paused); frozen.current = paused;
  const make = useRef(setup);
  useEffect(() => {
    const cv = canvas.current!, c = cv.getContext("2d");
    const at = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); return { x: ((e.clientX - r.left) * w) / (r.width || w), y: ((e.clientY - r.top) * h) / (r.height || h) }; };
    const g = make.current(cv, at, () => frozen.current);
    let raf = 0, last = performance.now(), told = false;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const won = g.tick(document.hidden || frozen.current ? 0 : (now - last) / 1000, c); last = now;
      if (won && !told) { told = true; win.current(); }
    };
    raf = requestAnimationFrame(loop); cv.focus();
    return () => { cancelAnimationFrame(raf); g.off?.(); };
  }, [w, h]);
  return (
    <div className="minigame" role="dialog" aria-label={label}>
      <div className="mg-monitor">
        <div className="mg-screen"><canvas ref={canvas} width={w} height={h} tabIndex={0} aria-label={label} /></div>
        <div className="mg-bar">
          <span className="mg-hint">{hint}</span>
          <button type="button" className="btn" onClick={onQuit}>Quit</button>
        </div>
      </div>
    </div>
  );
}
const PIX = "8px 'Press Start 2P', monospace";

// ---------- the futsal court's penalty shoot-out ----------
function drawPenalties(c: CanvasRenderingContext2D, s: pen.Shootout) {
  const G = pen.GOAL;
  c.fillStyle = "#9a4632"; c.fillRect(0, 0, pen.W, G.y1 - 20); // the compound wall behind
  c.fillStyle = "#5f8f4c"; for (let i = 0; i < 8; i++) { c.beginPath(); c.arc(10 + i * 44, 14, 18, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = "#3f6f7a"; c.fillRect(0, G.y1 - 20, pen.W, pen.H); // the court
  c.strokeStyle = "rgba(255,255,255,.25)"; c.lineWidth = 1; // the net
  for (let x = G.x0; x <= G.x1; x += 8) { c.beginPath(); c.moveTo(x, G.y0); c.lineTo(x, G.y1); c.stroke(); }
  for (let y = G.y0; y <= G.y1; y += 8) { c.beginPath(); c.moveTo(G.x0, y); c.lineTo(G.x1, y); c.stroke(); }
  c.fillStyle = "#f4f4f0"; c.fillRect(G.x0 - 4, G.y0 - 4, G.x1 - G.x0 + 8, 4); c.fillRect(G.x0 - 4, G.y0, 4, G.y1 - G.y0); c.fillRect(G.x1, G.y0, 4, G.y1 - G.y0); // the frame
  c.fillStyle = "#e8eef0"; c.fillRect(0, G.y1, pen.W, 2);
  // the keeper: theirs in red on your kicks, you in yellow on theirs, leaning into the dive
  const kx = s.keeperX, lean = (kx - pen.SPOT.x) / 64, mine = s.turn === "them";
  c.save(); c.translate(kx, G.y1 - 2); c.rotate(lean * 0.9);
  c.fillStyle = mine ? "#f2c230" : "#c0392b"; c.fillRect(-9, -38, 18, 24); // the shirt
  c.fillStyle = "#1a1226"; c.fillRect(-8, -14, 7, 14); c.fillRect(1, -14, 7, 14); // the legs
  c.fillStyle = "#c68e6a"; c.beginPath(); c.arc(0, -45, 7, 0, Math.PI * 2); c.fill(); c.fillRect(-17, -40, 8, 5); c.fillRect(9, -40, 8, 5); // head, gloves
  c.restore();
  // the ball: on the spot, or flying (smaller as it goes)
  const b = s.ball, k = b ? Math.min(1, b.t / pen.FLIGHT) : 0;
  const bx = b ? b.x0 + (b.tx - b.x0) * k : pen.SPOT.x, by = b ? b.y0 + (b.ty - b.y0) * k - Math.sin(k * Math.PI) * 14 : pen.SPOT.y, r = 7 - k * 3.5;
  c.fillStyle = "#f4f4f0"; c.beginPath(); c.arc(bx, by, r, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#1a1226"; c.beginPath(); c.arc(bx, by, r * 0.38, 0, Math.PI * 2); c.fill();
  if (s.turn === "you" && !b && !s.over) { c.strokeStyle = "#ffb347"; c.lineWidth = 2; c.beginPath(); c.arc(s.aim.x, s.aim.y, 6, 0, Math.PI * 2); c.stroke(); } // the aim
  c.font = PIX; c.textBaseline = "top"; c.fillStyle = "#fff6e6"; c.textAlign = "left";
  c.fillText(`YOU ${s.you}`, 8, 8); c.textAlign = "right"; c.fillText(`THEM ${s.them}`, pen.W - 8, 8);
  c.textAlign = "center"; c.fillStyle = "#ffb347"; c.fillText(`KICK ${Math.min(s.kicksYou, s.kicksThem) + 1} · WINS ${s.wins}`, pen.W / 2, 8);
  const msg = s.msgT > 0 || s.over ? s.msg : s.turn === "you" ? "YOUR KICK: TAP WHERE TO SHOOT" : "THEIR KICK: TAP A SIDE TO DIVE";
  c.fillStyle = "rgba(11,20,36,.6)"; c.fillRect(0, 22, pen.W, 14); c.fillStyle = "#fff6e6"; c.fillText(msg, pen.W / 2, 25); c.textAlign = "left";
}
/** Penalties vs your classmates: tap where to shoot (arrows move the aim, Space shoots); on their kicks tap the left,
 *  middle or right of the screen to dive (←/↑/→). Shoot-out after shoot-out until Quit / Esc. */
function Penalties(p: Props) {
  return <Frame {...p} w={pen.W} h={pen.H} label="Penalty shoot-out" hint="Tap where to shoot · tap a side to dive · Quit when done" setup={(cv, at, frozen) => {
    const s = pen.create((Date.now() % 100000) + 1);
    cv.onpointerdown = (e) => { e.preventDefault(); if (frozen()) return; const q = at(e); if (s.turn === "you") { s.aim = q; pen.shoot(s, q.x, q.y); } else pen.dive(s, q.x < pen.W / 3 ? -1 : q.x > (2 * pen.W) / 3 ? 1 : 0); };
    const key = (e: KeyboardEvent) => {
      if (frozen()) return; const k = e.key.toLowerCase();
      if (s.turn === "them") { const d = k === "arrowleft" || k === "a" ? -1 : k === "arrowright" || k === "d" ? 1 : k === "arrowup" || k === "w" ? 0 : null; if (d !== null) { e.preventDefault(); pen.dive(s, d as pen.Side); } return; }
      const m: Record<string, [number, number]> = { arrowleft: [-12, 0], a: [-12, 0], arrowright: [12, 0], d: [12, 0], arrowup: [0, -10], w: [0, -10], arrowdown: [0, 10], s: [0, 10] };
      if (m[k]) { e.preventDefault(); s.aim.x = Math.max(20, Math.min(pen.W - 20, s.aim.x + m[k][0])); s.aim.y = Math.max(20, Math.min(pen.H - 30, s.aim.y + m[k][1])); }
      if (k === " " || k === "enter") { e.preventDefault(); pen.shoot(s, s.aim.x, s.aim.y); }
    };
    addEventListener("keydown", key);
    return { tick(dt, c) { pen.step(s, dt); if (c) drawPenalties(c, s); return s.won; }, off: () => removeEventListener("keydown", key) };
  }} />;
}

// ---------- rowing on Phewa Lake ----------
function drawRowing(c: CanvasRenderingContext2D, s: row.Row) {
  c.fillStyle = "#2f6f8a"; c.fillRect(0, 0, row.W, row.H); // the lake
  c.strokeStyle = "rgba(255,255,255,.18)"; c.lineWidth = 1;
  for (let i = 0; i < 14; i++) { const x = ((i * 47 + s.t * 6) % (row.W + 20)) - 10, y = (i * 29) % row.H; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 8, y); c.stroke(); } // ripples
  c.fillStyle = "#6a8f4c"; c.fillRect(0, row.H - 10, row.W, 10); c.fillStyle = "#c9b58a"; c.fillRect(30, row.H - 12, 60, 6); // the shore, the boat hire's jetty
  c.fillStyle = "#4f7a3c"; c.beginPath(); c.arc(row.ISLAND.x, row.ISLAND.y, row.ISLAND.r, 0, Math.PI * 2); c.fill(); // the island
  c.fillStyle = "#e8e0d0"; c.fillRect(row.ISLAND.x - 6, row.ISLAND.y - 8, 12, 10); c.fillStyle = "#b3401a"; // the temple: a white shrine under a red roof
  c.beginPath(); c.moveTo(row.ISLAND.x - 9, row.ISLAND.y - 8); c.lineTo(row.ISLAND.x, row.ISLAND.y - 16); c.lineTo(row.ISLAND.x + 9, row.ISLAND.y - 8); c.fill();
  const hull = (x: number, y: number, a: number, col: string) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, 5, 11, 0, 0, Math.PI * 2); c.fill(); c.restore(); };
  for (const o of s.others) hull(o.x, o.y, Math.PI / 2, "#d6a640");
  const b = s.boat; hull(b.x, b.y, b.a, "#c0392b");
  c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.strokeStyle = "#5a3a1a"; c.lineWidth = 2; // the oars, the one just pulled swept back
  const sweep = (side: "l" | "r") => (s.last === side && s.t - s.lastT < 0.35 ? 5 : -2);
  c.beginPath(); c.moveTo(-4, 0); c.lineTo(-14, sweep("l")); c.moveTo(4, 0); c.lineTo(14, sweep("r")); c.stroke(); c.restore();
  c.font = PIX; c.textBaseline = "top"; c.fillStyle = "#fff6e6"; c.textAlign = "left";
  c.fillText(`TIME ${s.done > 0 ? s.best.toFixed(1) : s.t.toFixed(1)}s`, 8, 8); c.textAlign = "right"; c.fillText(s.best ? `BEST ${s.best.toFixed(1)}s` : "TO THE TEMPLE", row.W - 8, 8);
  c.textAlign = "center";
  if (s.t < 3 && !s.trips) c.fillText("TAP LEFT / RIGHT TO ROW", row.W / 2, 30);
  if (s.done > 0) { c.fillStyle = "rgba(11,20,36,.6)"; c.fillRect(0, 70, row.W, 26); c.fillStyle = "#ffb347"; c.fillText(`MADE IT! TRIP ${s.trips}`, row.W / 2, 79); }
  c.textAlign = "left";
}
/** Rowing to the temple island: the left oar (tap the left half, or A / ←) and the right (the right half, D / →); alternate
 *  to go straight. Trip after trip until Quit / Esc. */
function Rowing(p: Props) {
  return <Frame {...p} w={row.W} h={row.H} label="Rowing on Phewa Lake" hint="Tap left / right (A / D) to row · reach the temple island · Quit when done" setup={(cv, at, frozen) => {
    const s = row.create();
    cv.onpointerdown = (e) => { e.preventDefault(); if (!frozen()) row.stroke(s, at(e).x < row.W / 2 ? "l" : "r"); };
    const key = (e: KeyboardEvent) => { if (frozen() || e.repeat) return; const k = e.key.toLowerCase(); if (k === "a" || k === "arrowleft") { e.preventDefault(); row.stroke(s, "l"); } if (k === "d" || k === "arrowright") { e.preventDefault(); row.stroke(s, "r"); } };
    addEventListener("keydown", key);
    return { tick(dt, c) { row.step(s, dt); if (c) drawRowing(c, s); return s.won; }, off: () => removeEventListener("keydown", key) };
  }} />;
}

// ---------- your own games (2 Player Football, Frog Jump, KidSage) and office table tennis ----------
function drawPitch(c: CanvasRenderingContext2D, m: pitch.Match) {
  const { W: w, H: h } = pitch;
  if (m.kind === "football") {
    c.fillStyle = "#2f8a4a"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#34964f"; for (let x = 0; x < w; x += 40) c.fillRect(x, 0, 20, h); // mown stripes
    c.strokeStyle = "rgba(255,255,255,.8)"; c.lineWidth = 2; c.strokeRect(2, 2, w - 4, h - 4);
    c.beginPath(); c.moveTo(w / 2, 2); c.lineTo(w / 2, h - 2); c.stroke(); c.beginPath(); c.arc(w / 2, h / 2, 22, 0, Math.PI * 2); c.stroke();
    c.fillStyle = "#f4f4f0"; c.fillRect(0, pitch.GOAL_Y0, 4, pitch.GOAL_Y1 - pitch.GOAL_Y0); c.fillRect(w - 4, pitch.GOAL_Y0, 4, pitch.GOAL_Y1 - pitch.GOAL_Y0); // the goals
    for (const [p, col] of [[m.me, "#2a55a8"], [m.cpu, "#c0392b"]] as const) { c.fillStyle = col; c.beginPath(); c.arc(p.x, p.y, pitch.PR, 0, Math.PI * 2); c.fill(); c.fillStyle = "#fff6e6"; c.fillRect(p.x - 2, p.y - 2, 4, 4); }
  } else {
    c.fillStyle = "#3a3d44"; c.fillRect(0, 0, w, h); // the office floor
    c.fillStyle = "#1f5f8a"; c.fillRect(30, 4, w - 60, h - 8); c.strokeStyle = "#f4f4f0"; c.lineWidth = 2; c.strokeRect(30, 4, w - 60, h - 8); // the table
    c.beginPath(); c.moveTo(w / 2, 4); c.lineTo(w / 2, h - 4); c.stroke(); c.fillStyle = "#d9d4ca"; c.fillRect(26, h / 2 - 1, w - 52, 3); // the centre line, the net
    for (const [p, col] of [[m.me, "#c0392b"], [m.cpu, "#1a1226"]] as const) { c.fillStyle = col; c.fillRect(p.x - pitch.BAT, p.y - 3, pitch.BAT * 2, 6); }
  }
  c.fillStyle = m.kind === "football" ? "#f4f4f0" : "#ff9a3c"; c.beginPath(); c.arc(m.ball.x, m.ball.y, pitch.BR, 0, Math.PI * 2); c.fill();
  c.font = PIX; c.textBaseline = "top"; c.fillStyle = "#fff6e6"; c.textAlign = "left"; c.fillText(`YOU ${m.you}`, 8, 8);
  c.textAlign = "right"; c.fillText(`${m.kind === "football" ? "CPU" : "THEM"} ${m.them}`, w - 8, 8);
  c.textAlign = "center"; c.fillStyle = "#ffb347"; c.fillText(`FIRST TO ${m.to} · WINS ${m.wins}`, w / 2, 8);
  if (m.msgT > 0) { c.fillStyle = "rgba(11,20,36,.6)"; c.fillRect(0, 74, w, 26); c.fillStyle = "#ffb347"; c.fillText(m.msg, w / 2, 83); }
  c.textAlign = "left";
}
function PitchGame(p: Props & { kind: pitch.Kind }) {
  const football = p.kind === "football";
  return <Frame {...p} w={pitch.W} h={pitch.H} label={football ? "2 Player Football" : "Table tennis"} hint={football ? "Drag or arrows to run at the ball · first to 5 · Quit when done" : "Drag or A / D to move your bat · first to 7 · Quit when done"} setup={(cv, at, frozen) => {
    const m = pitch.create(p.kind, (Date.now() % 100000) + 1), keys = new Set<string>();
    let held = false;
    cv.onpointerdown = (e) => { e.preventDefault(); held = true; const q = at(e); if (!frozen()) pitch.aim(m, q.x, q.y); cv.setPointerCapture?.(e.pointerId); };
    cv.onpointermove = (e) => { if (held || e.pointerType === "mouse") { const q = at(e); if (!frozen()) pitch.aim(m, q.x, q.y); } };
    cv.onpointerup = () => { held = false; };
    const down = (e: KeyboardEvent) => { const k = e.key.toLowerCase(); if (["arrowleft", "arrowright", "arrowup", "arrowdown", "a", "d", "w", "s"].includes(k)) { e.preventDefault(); keys.add(k); } };
    const up = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    addEventListener("keydown", down); addEventListener("keyup", up);
    return {
      tick(dt, c) {
        if (keys.size && !frozen()) { const dx = (keys.has("arrowright") || keys.has("d") ? 1 : 0) - (keys.has("arrowleft") || keys.has("a") ? 1 : 0), dy = (keys.has("arrowdown") || keys.has("s") ? 1 : 0) - (keys.has("arrowup") || keys.has("w") ? 1 : 0); pitch.aim(m, m.me.x + dx * 40, m.me.y + dy * 40); }
        pitch.step(m, dt); if (c) drawPitch(c, m); return m.won;
      },
      off: () => { removeEventListener("keydown", down); removeEventListener("keyup", up); },
    };
  }} />;
}

function drawShape(c: CanvasRenderingContext2D, s: pick.Shape, x: number, y: number, r: number) {
  c.beginPath();
  if (s === "circle") c.arc(x, y, r, 0, Math.PI * 2);
  else if (s === "square") c.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
  else if (s === "triangle") { c.moveTo(x, y - r); c.lineTo(x + r, y + r * 0.8); c.lineTo(x - r, y + r * 0.8); c.closePath(); }
  else for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; c[k ? "lineTo" : "moveTo"](x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.fill();
}
const SHAPE_COL: Record<pick.Shape, string> = { circle: "#e8407e", triangle: "#2ab0ff", square: "#ffd447", star: "#4ade80" };
function drawPick(c: CanvasRenderingContext2D, p: pick.Pick) {
  const { W: w, H: h } = pick;
  if (p.kind === "frog") {
    c.fillStyle = "#2f6f8a"; c.fillRect(0, 0, w, h); c.fillStyle = "#6a8f4c"; c.fillRect(0, h - 14, w, 14); // the pond, the bank
    for (const o of p.options) { c.fillStyle = "#3f9a4a"; c.beginPath(); c.ellipse(o.x, o.y, 26, 14, 0, 0.3, Math.PI * 2 - 0.3); c.lineTo(o.x, o.y); c.fill(); c.fillStyle = "#fff6e6"; c.font = "12px 'Press Start 2P', monospace"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(o.label, o.x, o.y); }
    const f = p.hop ? { x: p.hop.from.x + (p.hop.to.x - p.hop.from.x) * Math.min(1, p.hop.t / 0.3), y: p.hop.from.y + (p.hop.to.y - p.hop.from.y) * Math.min(1, p.hop.t / 0.3) - Math.sin(Math.min(1, p.hop.t / 0.3) * Math.PI) * 26 } : p.frog;
    c.fillStyle = "#29d17a"; c.beginPath(); c.ellipse(f.x, f.y, 11, 8, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = "#1a1226"; c.fillRect(f.x - 6, f.y - 7, 3, 3); c.fillRect(f.x + 3, f.y - 7, 3, 3);
  } else {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#8fd6ff"); g.addColorStop(1, "#e9fbff"); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = "#f4f4f0"; c.beginPath(); c.arc(28, h - 26, 18, 0, Math.PI * 2); c.fill(); c.fillStyle = "#2ab0ff"; c.fillRect(20, h - 32, 4, 4); c.fillRect(32, h - 32, 4, 4); // Tashi, peeking in
    for (const o of p.options) { c.fillStyle = SHAPE_COL[o.shape!]; drawShape(c, o.shape!, o.x, o.y, 16); }
  }
  c.font = PIX; c.textBaseline = "top"; c.fillStyle = "#1a1226"; c.textAlign = "left"; if (p.kind === "frog") c.fillStyle = "#fff6e6";
  c.fillText(`SCORE ${p.score}`, 8, 8); c.textAlign = "right"; c.fillText(`BEST ${p.best}`, w - 8, 8);
  c.textAlign = "center"; c.fillStyle = p.kind === "frog" ? "#ffd447" : "#b3401a"; c.font = "10px 'Press Start 2P', monospace"; c.fillText(p.ask, w / 2, 26);
  c.font = PIX;
  if (p.flash > 0) { c.fillStyle = `rgba(232,64,126,${p.flash * 0.5})`; c.fillRect(0, 0, w, h); c.fillStyle = "#fff6e6"; c.fillText(p.kind === "frog" ? "SPLASH! AGAIN" : "OOPS! AGAIN", w / 2, 150); }
  if (p.good > 0) { c.fillStyle = "#1f8a4a"; c.fillText(p.good > 0.7 ? `LEVEL ${p.cleared} COMPLETE!` : "YES!", w / 2, 44); }
  c.textAlign = "left"; c.textBaseline = "alphabetic";
}
function PickGame(p: Props & { kind: pick.Kind }) {
  const frog = p.kind === "frog";
  return <Frame {...p} w={pick.W} h={pick.H} label={frog ? "Frog Jump" : "KidSage shapes"} hint={frog ? "Tap the leaf with the answer (or 1 / 2 / 3) · Quit when done" : "Tap the shape Tashi asks for (or 1-4) · Quit when done"} setup={(cv, at, frozen) => {
    const s = pick.create(p.kind, (Date.now() % 100000) + 1);
    cv.onpointerdown = (e) => { e.preventDefault(); if (frozen()) return; const q = at(e), i = pick.optionAt(s, q.x, q.y); if (i >= 0) pick.choose(s, i); };
    const key = (e: KeyboardEvent) => { if (frozen()) return; const i = ["1", "2", "3", "4"].indexOf(e.key); if (i >= 0 && i < s.options.length) { e.preventDefault(); pick.choose(s, i); } };
    addEventListener("keydown", key);
    return { tick(dt, c) { pick.step(s, dt); if (c) drawPick(c, s); return s.won; }, off: () => removeEventListener("keydown", key) };
  }} />;
}
