import { useEffect, useRef, type CSSProperties } from "react";
import { Garland } from "../shared/Garland";
import { NepalScene } from "../shared/NepalScene";
import { RESUME_URL } from "../shared/links";
import { Pic } from "../shared/Pic";
import { STILL, setMotion } from "./motion";
import { Magnetic } from "./pointer";
import { Button, TextLink } from "./ui";

const FACE = "(max-width: 860px) and (orientation: portrait) min(104vw, 60svh), min(81svh, 53vw)"; // the preload in the page's head uses the same sizes
const LINES = ["Building Ideas", "Into Digital", "Experiences."];
const FACTS = [["Education", "Master's, Software Design and Management"], ["Building", "2.5+ years, 15+ games"], ["Based in", "Maryland, USA"]];

/**
 * The first screen: dusk over Kathmandu, the sun rising behind Shrayash. The mouse carries a warm light that brings his portrait
 * into colour and shifts the scene. Everything is visible without the script; it only adds the movement.
 */
export function Hero() {
  const hero = useRef<HTMLElement>(null), figure = useRef<HTMLElement>(null);

  useEffect(() => {
    if (STILL) return;
    const el = hero.current!, fig = figure.current!, stop = new AbortController(), opt = { passive: true, signal: stop.signal };
    // [current, target] for each value: mouse across and down (-1 to 1), scroll (0 to 1), the light on the portrait (0 to 1)
    const v = { mx: [0, 0], my: [0, 0], sy: [0, 0], lx: [0.44, 0.44], ly: [0.24, 0.24] };
    let raf = 0, last = 0;
    const tick = (now: number) => {
      const k = 1 - Math.exp(-Math.min(50, now - last) / 110); last = now;
      let moving = false;
      for (const [name, p] of Object.entries(v)) {
        p[0] += (p[1] - p[0]) * k;
        if (Math.abs(p[1] - p[0]) > 0.0008) moving = true; else p[0] = p[1];
        el.style.setProperty("--" + name, p[0].toFixed(4));
      }
      raf = moving ? requestAnimationFrame(tick) : 0;
    };
    const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    el.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const r = fig.getBoundingClientRect();
      v.mx[1] = (e.clientX / innerWidth) * 2 - 1; v.my[1] = (e.clientY / innerHeight) * 2 - 1;
      v.lx[1] = (e.clientX - r.left) / r.width; v.ly[1] = (e.clientY - r.top) / r.height;
      go();
    }, opt);
    el.addEventListener("pointerleave", () => { v.mx[1] = v.my[1] = 0; v.lx[1] = 0.44; v.ly[1] = 0.24; go(); }, opt);
    addEventListener("scroll", () => { const s = "again" in el.dataset ? 0 : Math.min(1, scrollY / el.offsetHeight); if (s !== v.sy[1]) { v.sy[1] = s; go(); } }, opt);
    return () => { stop.abort(); cancelAnimationFrame(raf); };
  }, []);

  let word = 0;
  return (
    <section id="top" className="hero" ref={hero} aria-labelledby="hero-title">
      <div className="scene" aria-hidden="true"><NepalScene art="paint" eager /></div>
      <Garland n={innerWidth < 700 ? 9 : 19} sag={20} />
      <figure className="me" ref={figure}>
        <Pic src="img/me-cutout.webp" sizes={FACE} width="900" height="952" alt="Painted portrait of Shrayash Pradhan in sunglasses and a palm-print shirt" fetchPriority="high" />
        <Pic className="lit" src="img/me-cutout.webp" sizes={FACE} width="900" height="952" alt="" />
      </figure>
      <div className="wrap hero-text">
        <p className="label hello"><span lang="ne">नमस्ते</span> Software and game developer</p>
        <h1 className="t-hero" id="hero-title" aria-label={LINES.join(" ")}>
          {LINES.map((l) => <span key={l} className="ln" aria-hidden="true">{l.split(" ").map((w) => <span key={w} className="w"><span style={{ "--i": word++ } as CSSProperties}>{w}</span></span>)}</span>)}
        </h1>
        <div className="hero-foot">
          <div>
            <p className="intro">I'm Shrayash Pradhan — a technology enthusiast with a background in Software Design and Management, passionate about building digital products, solving complex problems, and connecting technology with business strategy.</p>
            <div className="actions">
              <Magnetic><Button href="#work">Explore My Work</Button></Magnetic>
              <Magnetic><Button quiet href="#contact">Let's Connect</Button></Magnetic>
              {RESUME_URL && <TextLink href={RESUME_URL}>Résumé</TextLink>}
            </div>
          </div>
          <dl className="ids">{FACTS.map(([k, t]) => <div key={k}><dt className="label">{k}</dt><dd>{t}</dd></div>)}</dl>
        </div>
      </div>
      <button type="button" className="motion label" aria-pressed={!STILL} onClick={() => setMotion(STILL)}>Motion <b aria-hidden="true">{STILL ? "off" : "on"}</b></button>
      <a className="scroll label" href="#about"><span>Scroll</span><i aria-hidden="true" /></a>
    </section>
  );
}
