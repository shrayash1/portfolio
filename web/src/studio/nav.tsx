import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { EMAIL, RESUME_URL, SOCIAL } from "../shared/links";
import { NepalScene } from "../shared/NepalScene";
import { STILL, setMotion } from "./motion";
import "./nav.css";
import { PROJECTS } from "./projects";
import { sectionAt } from "./spy";
import { TextLink } from "./ui";

const GAMES = PROJECTS.filter((p) => p.links.some(([t]) => t === "Play it")); // the ones that open and run in the browser

export type NavLink = [id: string, label: string, ne?: string];

export const Elsewhere = () => <>
  <TextLink href={"mailto:" + EMAIL}>Email</TextLink><TextLink href={SOCIAL.linkedin}>LinkedIn</TextLink><TextLink href={SOCIAL.github}>GitHub</TextLink><TextLink href={SOCIAL.instagram}>Instagram</TextLink>
  {RESUME_URL && <TextLink href={RESUME_URL}>Résumé</TextLink>}
</>;

/** Skip link, fixed bar, and a full-screen menu on small screens (a native dialog, so focus and Escape are handled).
 *  Links go in page order. The page needs `<main id="main">` for the skip link. */
export function Header({ name, links }: { name: string; links: NavLink[] }) {
  const bar = useRef<HTMLElement>(null), nav = useRef<HTMLElement>(null), mark = useRef<HTMLElement>(null), menu = useRef<HTMLDialogElement>(null);
  const [at, setAt] = useState(0);
  const ids = links.map((l) => l[0]).join();

  useEffect(() => {
    const stop = new AbortController(), els = ids.split(",").map((id) => document.getElementById(id));
    let raf = 0, held = false; // past the footer the dark ground is held until he has left the top again, so it never blinks where the page comes round
    const read = () => {
      raf = 0;
      // past the footer the first screen comes round again (preview/endless.ts): the line runs back, and the bar keeps its dark ground over the bright sunrise
      const more = document.getElementById("again")?.offsetHeight ?? 0, far = document.documentElement.scrollHeight - innerHeight - more, over = Math.max(0, scrollY - far);
      bar.current!.style.setProperty("--read", String(far > 0 ? Math.min(1, scrollY / far) - (over && over / more) : 0));
      bar.current!.classList.toggle("solid", (held = over > 0 || (held && scrollY <= 24)) || scrollY > 24);
      setAt(over > innerHeight * 0.6 ? 0 : sectionAt(els.map((e, i) => (i ? e?.getBoundingClientRect().top ?? Infinity : -1)), innerHeight * 0.4, far > 0 && scrollY >= far - 2));
    };
    const queue = () => { raf ||= requestAnimationFrame(read); };
    read();
    addEventListener("scroll", queue, { passive: true, signal: stop.signal });
    addEventListener("resize", queue, { signal: stop.signal });
    // turned sideways or widened past the point where the links are in the bar
    matchMedia("(min-width: 861px)").addEventListener("change", (e) => { if (e.matches) menu.current?.close(); }, { signal: stop.signal });
    return () => { stop.abort(); cancelAnimationFrame(raf); };
  }, [ids]);

  // opened at /#contact, say from The Journey: the browser looked for that section before React had drawn it
  useEffect(() => { if (!scrollY) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" }); }, []);

  // flags and stars out of sight hold still (nav.css)
  useEffect(() => {
    const io = new IntersectionObserver((es) => { for (const e of es) (e.target as HTMLElement).toggleAttribute("data-away", !e.isIntersecting); });
    for (const el of document.querySelectorAll("main > section, .work > .hang, .skills .scene")) io.observe(el);
    return () => io.disconnect();
  }, []);

  // One line under the links: it rests under the current section and slides to whatever is pointed at or focused.
  const rest = () => slide(nav.current!.querySelector<HTMLElement>("[aria-current]"));
  const slide = (a: HTMLElement | null) => {
    Object.assign(mark.current!.style, a ? { translate: a.offsetLeft + "px", scale: a.offsetWidth / 100 + " 1" } : { scale: "0 1" });
  };
  useLayoutEffect(rest, [at]);
  useEffect(() => { const o = new ResizeObserver(rest); o.observe(nav.current!); return () => o.disconnect(); }, []); // the font arrives late and changes the widths

  const over = (e: { target: EventTarget }) => { const a = (e.target as Element).closest("a"); if (a) slide(a); };
  const link = ([id, label, ne]: NavLink, i: number, full?: boolean) => (
    <a key={id} href={id === "top" ? "./" : "#" + id /* Home is the cartridge page */} aria-current={at === i && id !== "top" ? "true" : undefined} onClick={full ? () => menu.current!.close() : undefined}>{label}{full && ne && <span lang="ne" aria-hidden="true">{ne}</span>}</a>
  );
  return (
    <>
      <a className="btn skip" href="#main">Skip to content</a>
      <header className="nav" ref={bar}>
        <div className="wrap">
          <a className="nav-name" href="./">{name}</a>
          <nav aria-label="Main" ref={nav} onPointerOver={over} onPointerLeave={rest} onFocus={over} onBlur={rest}>{links.map((l, i) => link(l, i))}<i ref={mark} aria-hidden="true" /></nav>
          <button type="button" className="nav-play" popoverTarget="games"><i aria-hidden="true" />Play</button>
          <div className="nav-games" id="games" popover="auto">{GAMES.map((p) => <a key={p.id} href={p.links[0][1]}>{p.name}<span>{p.type}</span></a>)}</div>
          <button type="button" className="burger" aria-haspopup="dialog" onClick={() => menu.current!.showModal()}>Menu<i aria-hidden="true" /></button>
        </div>
        <i className="read" aria-hidden="true" />
      </header>
      <dialog className="menu" ref={menu} aria-label="Menu">
        <div className="menu-bar"><span className="nav-name">{name}</span><button type="button" className="burger" onClick={() => menu.current!.close()}>Close<i aria-hidden="true" /></button></div>
        <nav aria-label="Menu">{links.map((l, i) => link(l, i, true))}</nav>
        <div className="menu-foot">
          <div className="scene" aria-hidden="true"><NepalScene art="trek" /></div>
          <Elsewhere />
          <button type="button" className="link" aria-pressed={!STILL} onClick={() => setMotion(STILL)}>Motion {STILL ? "off" : "on"}</button>
        </div>
      </dialog>
    </>
  );
}
