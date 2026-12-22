export interface InputState { move: { x: number; y: number }; run: boolean; lookDX: number; lookDY: number; interact: boolean; pause: boolean; held: boolean; brake: boolean; horn: boolean; cam: boolean; shiftUp: boolean; shiftDown: boolean; manual: boolean; map: boolean; jump: boolean; punch: boolean } // brake: Space (or the touch Brake button) held; one-shots: horn H, cam C, shift R/Q, manual gearbox M // held: Esc is down now (a hold skips a whole trip)

export function stickVector(dx: number, dy: number, radius = 50) {
  const l = Math.hypot(dx, dy);
  const k = l > radius ? radius / l : 1;
  return { x: (dx * k) / radius, y: (dy * k) / radius };
}

/** The stick pushed this far (of its radius) runs. */
export const RUN_STICK = 0.85;
export const HOVER_LOOK = 0.6; // a mouse moved with no button turns the camera this much per px (a drag turns it 1 per px)

const FWD = ["w", "arrowup"], BACK = ["s", "arrowdown"], RIGHT = ["d", "arrowright"], LEFT = ["a", "arrowleft"];

export function createInput(el: HTMLElement) {
  const keys = new Set<string>();
  const joy = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
  const look = { id: -1, x: 0, y: 0 };
  let lookDX = 0, lookDY = 0, interact = false, pause = false, horn = false, touchBrake = false, runOn = false, cam = false, shiftUp = false, shiftDown = false, manual = false, map = false, jump = false, punch = false;
  let click = { t: 0, x: 0, y: 0, moved: 0 }; // a mouse click with no drag punches; a drag looks
  const any = (ks: string[]) => (ks.some((k) => keys.has(k)) ? 1 : 0);

  const onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    // only swallow scroll keys when the game has focus, so focused HUD buttons keep working
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k) && (e.target === document.body || e.target === el)) e.preventDefault();
    if (k === "e" && !e.repeat) interact = true;
    if (k === "escape" && !e.repeat) pause = true;
    if (k === "h" && !e.repeat) horn = true;
    if (k === " " && !e.repeat) jump = true; // Space: jump on foot (the handbrake in a car)
    if (k === "f" && !e.repeat) punch = true;
    if (k === "tab" && !e.repeat && (e.target === document.body || e.target === el)) { e.preventDefault(); map = true; } // Tab: the map (M too, on foot)
    if (!e.repeat) { if (k === "c") cam = true; if (k === "r") shiftUp = true; if (k === "q") shiftDown = true; if (k === "m") manual = true; }
    keys.add(k);
  };
  const onKeyUp = (e: KeyboardEvent) => void keys.delete(e.key.toLowerCase());
  const onBlur = () => { keys.clear(); touchBrake = false; };
  const onDown = (e: PointerEvent) => {
    el.setPointerCapture?.(e.pointerId);
    if (e.pointerType === "mouse" && e.button === 0) click = { t: performance.now(), x: e.clientX, y: e.clientY, moved: 0 };
    if (e.pointerType === "touch" && e.clientX < innerWidth / 2 && joy.id < 0) Object.assign(joy, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
    else if (look.id < 0) Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY });
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerId === joy.id) Object.assign(joy, stickVector(e.clientX - joy.ox, e.clientY - joy.oy));
    else if (e.pointerId === look.id) {
      lookDX += e.clientX - look.x; lookDY += e.clientY - look.y; click.moved = Math.max(click.moved, Math.hypot(e.clientX - click.x, e.clientY - click.y));
      look.x = e.clientX; look.y = e.clientY;
    } else if (e.pointerType === "mouse" && look.id < 0) lookDX += e.movementX * HOVER_LOOK; // a mouse moved over the game turns the camera with no click
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId === joy.id) Object.assign(joy, { id: -1, x: 0, y: 0 });
    if (e.pointerId === look.id) look.id = -1;
    if (e.pointerType === "mouse" && e.button === 0 && click.t && click.moved < 6 && performance.now() - click.t < 400) punch = true;
    click.t = 0;
  };

  addEventListener("keydown", onKeyDown); addEventListener("keyup", onKeyUp); addEventListener("blur", onBlur);
  el.addEventListener("pointerdown", onDown as EventListener); el.addEventListener("pointermove", onMove as EventListener);
  el.addEventListener("pointerup", onUp as EventListener); el.addEventListener("pointercancel", onUp as EventListener);

  return {
    // interact and pause are one-shot: reading them clears them
    state(): InputState {
      const s = {
        move: { x: any(RIGHT) - any(LEFT) + joy.x, y: any(FWD) - any(BACK) - joy.y },
        run: runOn || keys.has("shift") || Math.hypot(joy.x, joy.y) > RUN_STICK, /* touch: the stick pushed nearly to its rim runs (the same stamina) */ lookDX, lookDY, interact, pause, held: keys.has("escape"), brake: keys.has(" ") || touchBrake, horn, cam, shiftUp, shiftDown, manual, map, jump, punch,
      };
      interact = pause = horn = cam = shiftUp = shiftDown = manual = map = jump = punch = false;
      return s;
    },
    consumeLook() { lookDX = lookDY = 0; },
    setBrake(on: boolean) { touchBrake = on; },
    setRun(on: boolean) { runOn = on; },
    honk() { horn = true; },
    toggleCam() { cam = true; },
    hop() { jump = true; },
    jab() { punch = true; },
    dispose() {
      removeEventListener("keydown", onKeyDown); removeEventListener("keyup", onKeyUp); removeEventListener("blur", onBlur);
      el.removeEventListener("pointerdown", onDown as EventListener); el.removeEventListener("pointermove", onMove as EventListener);
      el.removeEventListener("pointerup", onUp as EventListener); el.removeEventListener("pointercancel", onUp as EventListener);
    },
  };
}
