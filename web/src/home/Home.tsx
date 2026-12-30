import { useEffect, useRef, useState, type ReactNode, type PointerEvent as RPointerEvent } from "react";
import { Garland, NARROW } from "../shared/Garland";
import { NepalScene } from "../shared/NepalScene";
import { keepLight, LIGHTS, visitLight } from "./light";
import { MotionToggle } from "../shared/MotionToggle";
import { Pic } from "../shared/Pic";
import { MOTION, TOUCH, wait } from "../shared/motion";
import { legacy, RESUME_URL } from "../shared/links";
import { Hero, PanelText } from "./panels";
import { cardLook, dragIntent, drumPlace, grabOffset, overSlot, RADIUS, STEP, type Grab, type Intent } from "./drag";
import { ProfileScreen, QuestLog } from "./screens";

export type CartId = "about" | "portfolio" | "art" | "career";
export type GameId = "island" | "wilds";
export type PanelId = CartId | GameId;

// The four cartridges on the drum. Page cartridges open a page; About and Career boot a screen on the console.
const CARTS: { id: CartId; name: string; screen?: string; page?: string; strip: string; tag: string; art: ReactNode; artClass?: string }[] = [
  { id: "about", name: "About", screen: "PLAYER PROFILE", strip: "ABOUT", tag: "SP", art: <Pic src="img/me-portrait.webp" alt="" style={{ objectPosition: "50% 22%" }} /> },
  { id: "portfolio", name: "Portfolio", page: "portfolio.html", strip: "PORTFOLIO", tag: "STORY", artClass: "collage", art: <><img src="img/sws.jpg" alt="" /><img src="img/kidsage.jpg" alt="" /><img src="img/frog.jpg" alt="" /></> },
  { id: "art", name: "Art", page: "portfolio.html#art", strip: "ART", tag: "GALLERY", art: <Pic src="img/art-01.jpg" alt="" style={{ objectPosition: "50% 21%" }} /> },
  {
    id: "career", name: "Career", screen: "QUEST LOG", strip: "CAREER", tag: "2022–", artClass: "career",
    art: <><i style={{ background: "#5b8cff" }}>DM</i><i style={{ background: "#f59e0b" }}>DS</i><i style={{ background: "#10b981" }}>ND</i><i style={{ background: "#ef4444" }}>WU</i><i className="add">+</i></>,
  },
];
// The two games play on the floating handheld.
const GAMES: Record<GameId, { name: string; page: string }> = {
  island: { name: "The Journey", page: "world.html" },
  wilds: { name: "Pocket Wilds", page: legacy("pocket-wilds/") },
};
const NAMES: Record<PanelId, string> = { about: "About", portfolio: "Portfolio", art: "Art", career: "Career", island: "The Journey", wilds: "Pocket Wilds" };
const DEV: Record<PanelId, string> = { about: "परिचय", portfolio: "काम", art: "कला", career: "अनुभव", island: "यात्रा", wilds: "खेल" };

export function Home() {
  const [panel, setPanel] = useState<PanelId>("about");
  const [light, setLight] = useState(visitLight);
  const [screen, setScreen] = useState<CartId | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [loadRun, setLoadRun] = useState(false);
  const [dockOn, setDockOn] = useState(false);
  const [hhGame, setHhGame] = useState<GameId | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const drumRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const hhSlotRef = useRef<HTMLSpanElement>(null);
  const shineRef = useRef<HTMLDivElement>(null);
  const ejectRef = useRef<HTMLButtonElement>(null);
  const cartRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const seatRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const cardRefs = useRef<Record<GameId, HTMLButtonElement | null>>({ island: null, wilds: null });
  // pos is the drum's angle in cartridge steps; it can sit between two cartridges while scrolling or dragging.
  // shown is the angle actually drawn: it eases toward pos every frame. mode: what the current press is doing.
  const st = useRef({
    pos: 0, shown: 0, raf: 0, t: 0, cur: 0, busy: false, dragged: false, hoverGame: false, screenOpen: false, x0: null as number | null, y0: 0, lastY: 0, pos0: 0, settleT: 0,
    mode: "pending" as Intent, onFront: false, g: { base: 0, max: 0, w: 0 } as Grab,
  });

  // ---------- drum ----------
  // layout() sets where the drum is going; paint() draws it where it is. The turn is animated here, not by a CSS
  // transition, so each cartridge's angle and its fade always come from the same moment (a transition let a card
  // fade in while it was still drawn far round, over its neighbour).
  function layout() {
    const carts = cartRefs.current, N = CARTS.length, s = st.current;
    s.cur = ((Math.round(s.pos) % N) + N) % N;
    carts.forEach((el, i) => el?.classList.toggle("front-card", i === s.cur));
    if (!s.hoverGame) setPanel(CARTS[s.cur].id);
    paint();
    if (!s.raf) { s.t = performance.now(); s.raf = requestAnimationFrame(frame); }
  }
  function frame(now: number) {
    const s = st.current, dt = Math.min(50, now - s.t);
    s.t = now;
    s.shown += (s.pos - s.shown) * (MOTION.on ? 1 - Math.exp(-dt / 90) : 1);
    if (Math.abs(s.pos - s.shown) < 0.002) s.shown = s.pos;
    paint();
    s.raf = s.shown === s.pos ? 0 : requestAnimationFrame(frame);
  }
  function paint() {
    const carts = cartRefs.current, N = CARTS.length, s = st.current, w = carts[0]?.offsetWidth ?? 168, R = w * RADIUS;
    carts.forEach((el, i) => {
      const seat = seatRefs.current[i];
      if (!el || !seat) return;
      const d = drumPlace(i, s.shown, N), look = cardLook(d, w);
      seat.style.setProperty("--t", `translateZ(${-R}px) rotateY(${d * STEP}deg) translateZ(${R}px)`);
      seat.style.zIndex = String(Math.round(1000 + look.z));
      seat.style.visibility = look.visible ? "" : "hidden";
      el.style.setProperty("--dim", Math.min(0.75, Math.abs(d) * 0.5).toFixed(3));
      el.style.setProperty("--fade", look.opacity.toFixed(3));
      el.style.pointerEvents = Math.abs(d) > 1.2 ? "none" : "";
    });
  }
  function resetTilt() {
    cartRefs.current.forEach((c) => { c?.style.setProperty("--rx", "0deg"); c?.style.setProperty("--ry", "0deg"); });
  }
  function turnTo(i: number) {
    const s = st.current, N = CARTS.length;
    if (s.busy) return;
    let d = (((i - s.pos) % N) + N) % N;
    if (d > N / 2) d -= N;
    s.pos = Math.round(s.pos + d);
    resetTilt();
    layout();
  }
  function settle(delay: number) {
    const s = st.current;
    clearTimeout(s.settleT);
    s.settleT = window.setTimeout(() => { s.pos = Math.round(s.pos); layout(); }, delay);
  }

  // ---------- inserting ----------
  // The console lights up: a short glow from the slot for what opens here, or a sunrise that fills the window for the portfolio,
  // whose first screen starts on the same colours (#root:empty in studio/hero.css).
  function shine(kind: "glow" | "sunrise") {
    const f = shineRef.current, slot = slotRef.current;
    if (!MOTION.on || !f || !slot) return;
    const r = slot.getBoundingClientRect();
    f.style.setProperty("--x", `${r.left + r.width / 2}px`);
    f.style.setProperty("--y", `${r.top + r.height / 2}px`);
    f.className = "shine";
    void f.offsetWidth;
    f.className = `shine ${kind}`;
  }
  async function openPage(name: string, page: string) {
    setLoading(`LOADING ${name.toUpperCase()}…`);
    setLoadRun(false);
    requestAnimationFrame(() => requestAnimationFrame(() => setLoadRun(true)));
    await new Promise((r) => setTimeout(r, MOTION.on ? 1100 : 700)); // long enough to read
    location.href = page;
  }
  async function insertCart() {
    const s = st.current;
    if (s.busy) return;
    const c = CARTS[s.cur], el = cartRefs.current[s.cur], slot = slotRef.current, dock = dockRef.current;
    if (!el || !slot || !dock) return;
    s.busy = true;
    resetTilt();
    // push the cartridge in only as far as the console body can hide it, so its top stays visible above the slot
    const cr = el.getBoundingClientRect(), sr = slot.getBoundingClientRect(), dk = dock.getBoundingClientRect();
    const slotY = sr.top + sr.height / 2;
    el.classList.add("inserting");
    // the front cartridge sits nearer the viewer, so 1px of lift moves it more than 1px on screen: divide by that scale
    const scale = cr.height / el.offsetHeight;
    const lift0 = parseFloat(el.style.getPropertyValue("--lift")) || 0; // a dragged cartridge is already part of the way down
    el.classList.remove("spring");
    el.style.setProperty("--lift", `${lift0 + (slotY - cr.bottom + Math.min(cr.height * 0.45, dk.bottom - slotY - 14)) / scale}px`);
    await wait(650);
    setDockOn(true);
    if (c.screen) { shine("glow"); await wait(450); s.screenOpen = true; setScreen(c.id); return; } // About and Career play on the home page itself
    shine("sunrise");
    await wait(850);
    location.href = c.page!;
  }
  function ejectCart() {
    const s = st.current, el = cartRefs.current[s.cur];
    el?.classList.remove("inserting");
    el?.style.removeProperty("--lift");
    el?.style.removeProperty("--gx");
    el?.style.removeProperty("--rz");
    setDockOn(false);
    s.busy = false;
  }
  function closeScreen() {
    const s = st.current;
    if (!s.screenOpen) return;
    s.screenOpen = false;
    setScreen(null);
    ejectCart();
    drumRef.current?.focus();
  }
  async function goCart(id: CartId) {
    const i = CARTS.findIndex((c) => c.id === id);
    if (i !== st.current.cur) { turnTo(i); await wait(650); }
    insertCart();
  }

  // ---------- handheld ----------
  async function insertGame(id: GameId) {
    const s = st.current, btn = cardRefs.current[id], slot = hhSlotRef.current;
    if (s.busy || !btn || !slot) return;
    s.busy = true;
    setPanel(id);
    const sl = slot.getBoundingClientRect(), b = btn.getBoundingClientRect();
    const k = sl.width / slot.offsetWidth; // the handheld is drawn smaller on small laptops
    const dx = (sl.left + sl.width / 2 - (b.left + b.width / 2)) / k;
    const above = (sl.top - b.height / 2 - 4 - (b.top + b.height / 2)) / k;
    btn.classList.add("flying");
    btn.style.transform = `translate(${dx}px, ${above}px) rotate(0deg)`;
    await wait(480);
    btn.style.transform = `translate(${dx}px, ${above + (b.height / k) * 0.66}px) rotate(0deg)`;
    await wait(420);
    setHhGame(id);
    await wait(1200);
    openPage(GAMES[id].name, GAMES[id].page);
  }
  const hoverGame = (id: GameId | null) => {
    const s = st.current;
    if (s.busy) return;
    s.hoverGame = id !== null;
    setPanel(id ?? CARTS[s.cur].id);
  };

  // ---------- tilt the front cartridge toward the pointer ----------
  function tilt(e: RPointerEvent<HTMLButtonElement>, i: number) {
    const s = st.current;
    if (i !== s.cur || s.busy || s.mode === "grab" || !MOTION.on || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--rx", `${-((e.clientY - r.top) / r.height - 0.5) * 14}deg`);
    e.currentTarget.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 18}deg`);
  }

  // ---------- grab the front cartridge and drop it into the slot ----------
  function startGrab() {
    const s = st.current, el = cartRefs.current[s.cur], slot = slotRef.current;
    if (!el || !slot) return;
    const base = parseFloat(getComputedStyle(el).getPropertyValue("--lift")) || 0; // the hover lift, so it does not jump
    const cr = el.getBoundingClientRect(), sr = slot.getBoundingClientRect();
    s.g = { base, max: base + (sr.top + sr.height / 2 - cr.bottom) / (cr.height / el.offsetHeight), w: el.offsetWidth };
    el.classList.add("grabbed");
  }
  function moveGrab(dx: number, dy: number) {
    const s = st.current, el = cartRefs.current[s.cur], o = grabOffset(dx, dy, s.g);
    el?.style.setProperty("--gx", `${o.x}px`);
    el?.style.setProperty("--lift", `${o.y}px`);
    el?.style.setProperty("--rz", `${o.rz}deg`);
  }
  function dropGrab(canInsert: boolean) {
    const s = st.current, el = cartRefs.current[s.cur], slot = slotRef.current;
    if (!el || !slot) return;
    const over = canInsert && overSlot(el.getBoundingClientRect(), slot.getBoundingClientRect());
    el.style.setProperty("--gx", "0px");
    el.style.setProperty("--rz", "0deg");
    void el.offsetWidth; // straighten it now, so the insert measures it upright
    el.classList.remove("grabbed");
    if (over) { insertCart(); return; }
    // dropped anywhere else: spring back onto the drum
    el.classList.add("spring");
    el.style.removeProperty("--lift");
    setTimeout(() => el.classList.remove("spring"), 600);
  }

  useEffect(() => {
    const s = st.current, stage = stageRef.current!, drum = drumRef.current!;
    layout();
    const stepPx = () => (cartRefs.current[0]?.offsetWidth ?? 168) * 1.1;
    // drag or swipe: the drum follows the pointer, then settles on the nearest cartridge
    // A mostly sideways drag turns it; a mostly downward drag on the front cartridge picks that cartridge up.
    const down = (e: PointerEvent) => {
      if (s.busy || e.button > 0) return;
      s.x0 = e.clientX; s.y0 = s.lastY = e.clientY; s.pos0 = s.pos; s.dragged = false; s.mode = "pending";
      s.onFront = !!cartRefs.current[s.cur]?.contains(e.target as Node);
    };
    const move = (e: PointerEvent) => {
      if (s.x0 === null) return;
      const dx = e.clientX - s.x0, dy = e.clientY - s.y0;
      if (s.mode === "pending") {
        s.mode = dragIntent(dx, dy, s.onFront);
        if (s.mode === "pending") return;
        s.dragged = true;
        resetTilt();
        if (s.mode === "grab") startGrab();
      }
      if (s.mode === "turn") {
        s.pos = s.pos0 - dx / stepPx();
        layout();
      } else if (s.mode === "grab") moveGrab(dx, dy);
      // The front cartridge keeps touches to itself (touch-action: none) so it can be dragged down; an upward swipe on it scrolls the page by hand.
      // ponytail: no scroll momentum here; a swipe anywhere else on the page scrolls normally
      else if (e.pointerType === "touch" && s.onFront) scrollBy(0, s.lastY - e.clientY);
      s.lastY = e.clientY;
    };
    const up = (e: PointerEvent) => {
      if (s.x0 === null) return;
      s.x0 = null;
      if (s.mode === "grab") dropGrab(e.type === "pointerup");
      else if (s.mode === "turn") settle(0);
      s.mode = "pending";
      if (s.dragged) setTimeout(() => { s.dragged = false; }, 0);
    };
    // wheel and trackpad: on the one-screen desktop layout, scrolling turns the drum; on phones only a sideways scroll does
    const oneScreen = matchMedia("(min-width: 1024px)");
    const wheel = (e: WheelEvent) => {
      if (s.busy || s.x0 !== null) return;
      const delta = oneScreen.matches ? (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) : e.deltaX;
      if (!delta) return;
      e.preventDefault();
      const px = e.deltaMode === 1 ? delta * 32 : delta;
      resetTilt();
      s.pos += Math.max(-0.5, Math.min(0.5, px / 300));
      layout();
      settle(160);
    };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") closeScreen(); };
    // coming back with the Back button: show the page fresh, not mid-insert
    const pageshow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      if (shineRef.current) shineRef.current.className = "shine";
      setLoading(null); setScreen(null); setHhGame(null); s.screenOpen = false;
      ejectCart();
      Object.values(cardRefs.current).forEach((b) => { b?.classList.remove("flying"); if (b) b.style.transform = ""; });
      layout();
    };
    drum.addEventListener("pointerdown", down);
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    stage.addEventListener("wheel", wheel, { passive: false });
    addEventListener("keydown", key);
    addEventListener("resize", layout);
    addEventListener("pageshow", pageshow);

    // parallax: the sun, mountains, skyline and handheld lean with the pointer
    let raf = 0;
    if (MOTION.on && !TOUCH) {
      let tx = 0, ty = 0, mx = 0, my = 0;
      const pm = (e: PointerEvent) => { const r = stage.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width - 0.5; ty = (e.clientY - r.top) / r.height - 0.5; };
      stage.addEventListener("pointermove", pm);
      const tick = () => {
        const nx = mx + (tx - mx) * 0.06, ny = my + (ty - my) * 0.06;
        if (Math.abs(nx - mx) > 0.0005 || Math.abs(ny - my) > 0.0005) { mx = nx; my = ny; stage.style.setProperty("--mx", mx.toFixed(4)); stage.style.setProperty("--my", my.toFixed(4)); }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }
    return () => {
      drum.removeEventListener("pointerdown", down);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      stage.removeEventListener("wheel", wheel);
      removeEventListener("keydown", key);
      removeEventListener("resize", layout);
      removeEventListener("pageshow", pageshow);
      cancelAnimationFrame(raf);
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
    // The handlers only touch refs and state setters, so running this once is correct.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if (screen) ejectRef.current?.focus(); }, [screen]);

  // the cartridges become real 3D models once the page has settled; without WebGL, or on a data saver, the drawn ones stay
  useEffect(() => {
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    let stop: (() => void) | undefined, gone = false;
    const start = () => { import("./cart3d").then((m) => m.cartridges(drumRef.current!, stageRef.current!)).then((f) => { if (gone) f?.(); else stop = f; }).catch(() => {}); };
    const idle = () => { if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 2500 }); else setTimeout(start, 600); };
    if (document.readyState === "complete") idle(); else addEventListener("load", idle, { once: true });
    return () => { gone = true; removeEventListener("load", idle); stop?.(); };
  }, []);

  const s = st.current;
  const ticket = (
    <button className="ticket" type="button" aria-label="Open to roles. Show my career." onClick={() => { turnTo(CARTS.findIndex((c) => c.id === "career")); if (NARROW) stageRef.current!.scrollIntoView({ behavior: MOTION.on ? "smooth" : "auto" }); }}>
      <span>Open to roles</span><span aria-hidden="true">↗</span>
    </button>
  );
  return (
    <div className="app">
      <a className="go skip" href="#cartridges">Skip to the cartridges</a>
      <header className="bar">
        <button type="button" className="name" onClick={() => { turnTo(0); scrollTo({ top: 0 }); }}>Shrayash Pradhan</button>
        <nav aria-label="Main">
          <a href="portfolio.html#work">Work</a><a href="portfolio.html#about">About</a><a className="opt" href={RESUME_URL} download>Résumé</a><a href="portfolio.html#contact">Contact</a>
        </nav>
        {ticket}
        <MotionToggle />
      </header>
      <main>
      <Hero away={panel !== "about"}>{ticket}<MotionToggle /></Hero>
      <div className="stage" id="cartridges" ref={stageRef} data-light={LIGHTS[light]}>
        <div className="scene" aria-hidden="true"><NepalScene art="trek" eager /><div className="skies"><i /><i /><i /></div></div>
        <div className="shade" />
        <Garland n={NARROW ? 9 : 24} sag={20} />
        <button type="button" className="light" aria-label={`Light: ${LIGHTS[light]}. Change it`} onClick={() => { const n = (light + 1) % LIGHTS.length; keepLight(n); setLight(n); }}><i aria-hidden="true" />{LIGHTS[light][0].toUpperCase() + LIGHTS[light].slice(1)}</button>

        <div
          className="drum" ref={drumRef} tabIndex={0} role="group" aria-label="Cartridges. Arrow keys turn, Enter inserts the front cartridge."
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") { e.preventDefault(); turnTo(s.cur + 1); }
            else if (e.key === "ArrowLeft") { e.preventDefault(); turnTo(s.cur - 1); }
            else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); insertCart(); }
          }}
        >
          <div className="ring" ref={ringRef}>
            {CARTS.map((c, i) => (
              <span className="seat" key={c.id} ref={(el) => { seatRefs.current[i] = el; }}>
              <button
                type="button" className="cart" tabIndex={-1}
                aria-label={c.page ? `${c.name}: insert to open` : c.name}
                ref={(el) => { cartRefs.current[i] = el; }}
                onPointerMove={(e) => tilt(e, i)}
                onPointerLeave={resetTilt}
                onClick={() => { if (s.dragged) return; if (i === s.cur) insertCart(); else turnTo(i); }}
              >
                <span className="f front">
                  <span className="grip" />
                  <span className="label">
                    <span className={`art${c.artClass ? ` ${c.artClass}` : ""}`}>{c.art}</span>
                    <span className="strip">{c.strip} <em>{c.tag}</em></span>
                  </span>
                  <span className="emboss">▼ SP-1 ▼</span>
                  <span className="pins" />
                </span>
                <span className="f back"><i /></span><span className="f side l" /><span className="f side r" /><span className="f cap t" /><span className="f cap b" />
              </button>
              </span>
            ))}
          </div>
        </div>
        <div className="drumhint">{TOUCH ? "Swipe to turn · drag a cartridge down, or tap the slot" : "Scroll or drag to turn · drag a cartridge into the slot, or click the slot"}</div>

        {/* the console: page cartridges go in here */}
        {/* its back half sits behind the cartridges (z 2 < drum 3), the front lip in front, so a cartridge goes into the slot */}
        <div className="dock back" aria-hidden="true"><div className="top"><div className="slot" /></div><div className="body" /></div>
        <div className={`dock${dockOn ? " on" : ""}`} ref={dockRef}>
          <div className="top">
            <div className="slot" ref={slotRef} aria-hidden="true" />
            <button type="button" className="slothit" aria-label={`Insert the ${CARTS[s.cur].name} cartridge into the console`} onClick={insertCart} />
          </div>
          <div className="body" aria-hidden="true"><span className="led" /><span className="brand">SP-1</span><span className="vents" /></div>
        </div>

        {/* the floating handheld: each game has its own card */}
        <div className="hh-wrap">
          <div className="hh-float">
            <GameCard id="island" refCb={(el) => { cardRefs.current.island = el; }} onPlay={insertGame} onHover={hoverGame} />
            <GameCard id="wilds" refCb={(el) => { cardRefs.current.wilds = el; }} onPlay={insertGame} onHover={hoverGame} />
            <div className={`hh${hhGame ? " on" : ""}`}>
              <span className="slot2" ref={hhSlotRef} /><span className="pwr" /><span className="dpad" />
              <div className="screenframe">
                <div className={`scr${hhGame ? ` on ${hhGame}` : ""}`}>
                  {hhGame ? (
                    <span className="msg">{GAMES[hhGame].name.toUpperCase()}<span className="blink">PRESS START</span></span>
                  ) : (
                    <span className="msg">INSERT<br />GAME CARD</span>
                  )}
                </div>
              </div>
              <span className="btns"><i /><i /></span>
            </div>
          </div>
        </div>

        {screen && (
          <div className="tv" role="dialog" aria-labelledby="tvtitle">
            <div className="tvbar">
              <span id="tvtitle">{CARTS.find((c) => c.id === screen)?.screen}</span>
              <button type="button" className="eject" ref={ejectRef} onClick={closeScreen}>⏏ EJECT</button>
            </div>
            <div className="tvin">{screen === "about" ? <ProfileScreen /> : <QuestLog />}</div>
          </div>
        )}

        {loading && (
          <div className={`loading${loadRun ? " run" : ""}`} role="status">
            <span>{loading}</span>
            <span className="bar2"><i /></span>
          </div>
        )}
      </div>

      {panel !== "about" && (
        <div className="panel">
          <p className="dev" lang="ne" aria-hidden="true">{DEV[panel]}</p>
          <h2 className="grad">{NAMES[panel]}</h2>
          <PanelText id={panel} onCart={goCart} onGame={insertGame} />
        </div>
      )}
      </main>
      <div className="shine" ref={shineRef} aria-hidden="true" />
    </div>
  );
}

function GameCard({ id, refCb, onPlay, onHover }: { id: GameId; refCb: (el: HTMLButtonElement | null) => void; onPlay: (id: GameId) => void; onHover: (id: GameId | null) => void }) {
  return (
    <button
      className={`gcard ${id}`} type="button" ref={refCb}
      aria-label={`${GAMES[id].name} game card: insert to play`}
      onClick={() => onPlay(id)}
      onPointerEnter={() => onHover(id)} onFocus={() => onHover(id)} onPointerLeave={() => onHover(null)}
    >
      <span className="shell" />
      <span className="glabel">
        {id === "island" ? (
          <svg width="40" height="22" viewBox="0 0 40 22" aria-hidden="true">
            <ellipse cx="20" cy="18" rx="18" ry="5" fill="#d9c38e" /><ellipse cx="20" cy="15" rx="13" ry="4" fill="#4f9a4a" />
            <path d="M12 14 L15 5 L18 14Z M24 14 L27 3 L30 14Z" fill="#2f7a44" /><circle cx="33" cy="4" r="3" fill="#fff6d8" />
          </svg>
        ) : (
          <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
            <ellipse cx="13" cy="17" rx="7" ry="6" fill="#fff" /><circle cx="6" cy="10" r="3" fill="#fff" /><circle cx="11" cy="6" r="3" fill="#fff" /><circle cx="16" cy="6" r="3" fill="#fff" /><circle cx="21" cy="10" r="3" fill="#fff" />
          </svg>
        )}
        {id === "island" ? <>THE<br />JOURNEY</> : <>POCKET<br />WILDS</>}
      </span>
      <span className="gpins" />
    </button>
  );
}
