import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Shot } from "./Shot";
import type { Project } from "./projects";
import { Button, TextLink } from "./ui";
import "./reel.css";

const WIDE = "(min-width: 1240px) and (min-height: 650px)";
const STUDIO = "https://site.chimpvine.com"; // the studio's home page, not the game itself: never the main button

/** Selected Work as a film with a cartridge deck. On larger screens it is pinned: scrolling plays the projects one after another, and a
 *  cartridge jumps straight to its own. On phones and short windows nothing is pinned: the deck sits under the picture and is swiped. */
export function Reel({ of }: { of: Project[] }) {
  const box = useRef<HTMLDivElement>(null), deck = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);

  useEffect(() => {
    const el = box.current!, stop = new AbortController(), wide = matchMedia(WIDE);
    let raf = 0;
    const read = () => {
      raf = 0;
      if (!wide.matches) return;
      const p = -el.getBoundingClientRect().top / (el.offsetHeight - innerHeight);
      setAt(Math.round(Math.min(1, Math.max(0, p)) * (of.length - 1)));
    };
    const queue = () => { raf ||= requestAnimationFrame(read); };
    read();
    addEventListener("scroll", queue, { passive: true, signal: stop.signal });
    addEventListener("resize", queue, { signal: stop.signal });
    return () => { stop.abort(); cancelAnimationFrame(raf); };
  }, [of.length]);

  const pick = (i: number) => {
    const el = box.current!, d = deck.current!, b = d.children[i] as HTMLElement;
    if (matchMedia(WIDE).matches) return scrollTo({ top: el.getBoundingClientRect().top + scrollY + ((el.offsetHeight - innerHeight) * i) / (of.length - 1) });
    setAt(i);
    d.scrollTo({ left: b.offsetLeft - (d.clientWidth - b.offsetWidth) / 2, behavior: "smooth" });
  };

  return (
    <div className="reel" ref={box} style={{ "--n": of.length } as CSSProperties}>
      <div className="reel-pin">
        <div className="reel-pics">{of.map((p, i) => <a key={p.id} className={i === at ? "work-shot on" : "work-shot"} href={"#project/" + p.id} data-shot={p.id} tabIndex={-1} aria-hidden="true"><Shot p={p} /></a>)}</div>
        <div className="wrap reel-words">
          {of.map((p, i) => {
            const goal = p.study?.goals?.join(" ");
            return (
              <article key={p.id} className={i === at ? "on" : undefined}>
                <h3 className="t-title">{p.name}</h3>
                <p className="label">{p.type}, {p.when}</p>
                <p className="t-lead">{p.line}</p>
                <dl>
                  {(p.study?.problem || goal) && <div><dt>{p.study?.problem ? "The problem" : "The goal"}</dt><dd>{p.study?.problem ?? goal}</dd></div>}
                  <div><dt>What I did</dt><dd>{p.did.join(" ").length < 150 ? p.did.join(" ") : p.role + ". " + p.did[0]}</dd></div>
                  <div><dt>Built with</dt><dd><ul>{p.tech.map((t) => <li key={t}>{t}</li>)}</ul></dd></div>
                </dl>
                <div className="actions">
                  {p.links.map(([t, u], k) => <Button key={u} href={u} quiet={k > 0 || u === STUDIO}>{t}<span className="sr"> ({p.name})</span></Button>)}
                  <TextLink href={"#project/" + p.id}>The full story<span className="sr"> of {p.name}</span></TextLink>
                </div>
              </article>
            );
          })}
        </div>
        <div className="deck">
          <div className="deck-row" role="group" aria-label="Pick a project" ref={deck}>
            {of.map((p, i) => <button key={p.id} type="button" aria-current={i === at ? "true" : undefined} onClick={() => pick(i)}><span className="cartr"><img src={p.img} alt="" loading="lazy" decoding="async" /><b>{p.name}</b></span></button>)}
          </div>
        </div>
      </div>
    </div>
  );
}
