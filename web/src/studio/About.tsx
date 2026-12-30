import { Pic } from "../shared/Pic";
import { useEffect, useRef, useState } from "react";
import { STILL } from "./motion";
import { LAST, drawTrail, fade, hazed, place, scale, walk, type View } from "./trail";

// Every date and fact here is on the résumé or the previous portfolio. Don't add one that isn't.
type Stop = { name: string; when: string; h: string; p: string; img: string[]; alt: string; cap: string; focus?: string };
const STOPS: Stop[] = [
  { name: "Education", when: "2017–2022", h: "It started in Kathmandu.", p: "I went to school in Kathmandu, then studied Software Engineering at Nepal College of Information Technology in Lalitpur and graduated with First Class Honors.",
    img: ["about-graduation"], alt: "Shrayash in a graduation cap and gown", cap: "Convocation in Pokhara, 2023" },
  { name: "Learning", when: "College years", h: "I learn by making.", p: "In 2019 I took part in the project competition at the NCIT Expo on Technology. Today I work with Unity, Unreal, C#, C++, Python, Java and JavaScript. Away from the screen, I ride out to places like this.",
    img: ["about-falls"], alt: "Shrayash with arms spread beside a tall waterfall", cap: "Simba Falls", focus: "45% 60%" },
  { name: "Projects", when: "First releases", h: "Then people could play it.", p: "Super World Saga was my first published game: a platform runner with a jetpack and 24 levels. I still experiment. The Journey turns my own story into a 3D world that runs in the browser.",
    img: ["about-game"], alt: "A Kathmandu street hung with prayer flags in The Journey, Shrayash's 3D browser game", cap: "The Journey, in the browser" },
  { name: "Profession", when: "2022–2024", h: "Building became leading.", p: "Three studios in Kathmandu: Neo Digital, Danson Solutions and DarkMatter Production. I went from developer to team lead, trained interns, and led KidSage Colorbook to the App Store and Google Play.",
    img: ["kidsage", "kidsage-colorbook"], alt: "Cover art of KidSage and KidSage Colorbook", cap: "KidSage and KidSage Colorbook" },
  { name: "Ahead", when: "Next", h: "The part I'm still climbing.", p: "A move to Maryland and a Master's in Software Design and Management added the other half of the question: not only how to build something, but why it should exist. I'm open to game development and software engineering roles where both matter.",
    img: ["about-trail"], alt: "Shrayash on a mountain trail with a trekking pole", cap: "On the way to Api Base Camp", focus: "50% 12%" },
];

const WIDE = ["about-falls", "about-trail"]; // the ones with a 768px copy

export function About() {
  const climb = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(0);

  // On larger screens the climb is a walk in 3D (trail.ts): scroll moves the walker, the boards and the drawn stair follow the same camera.
  // Phones and short windows get the plain list.
  useEffect(() => {
    const el = climb.current!, stop = new AbortController(), wide = matchMedia("(min-width: 861px) and (min-height: 600px)");
    const list = el.querySelector<HTMLElement>(".stories")!, canvas = el.querySelector<HTMLCanvasElement>(".trail")!, pen = canvas.getContext("2d");
    const figs = [...list.querySelectorAll("figure")];
    let raf = 0, view: View | null = null, was = -1, last = 0, firs: HTMLCanvasElement[] = [];
    const measure = () => {
      was = -1; view = null;
      if (!wide.matches) { for (const f of figs) f.removeAttribute("style"); return; }
      const pin = canvas.parentElement!, w = pin.clientWidth, h = pin.clientHeight, dpr = Math.min(1.5, devicePixelRatio), foot = h * 0.075;
      canvas.width = w * dpr; canvas.height = h * dpr; pen?.setTransform(dpr, 0, 0, dpr, 0, 0);
      view = { w, h, ox: w * 0.6, oy: h * 0.2, fx: list.offsetLeft + figs[0].parentElement!.offsetLeft + figs[0].offsetLeft + figs[0].offsetWidth / 2, fy: list.offsetTop + figs[0].offsetTop + figs[0].offsetHeight + foot, boards: figs.map((f) => ({ half: f.offsetWidth / 2, foot })) };
    };
    const show = (now: number) => {
      raf = 0;
      const p = Math.min(1, Math.max(0, -el.getBoundingClientRect().top / (el.offsetHeight - innerHeight)));
      // he follows the scroll a moment behind, so a wheel's notches melt into one walk; the first look and motion off go straight there
      const goal = STILL ? Math.round(p * LAST) : walk(p), dt = last ? Math.min(50, now - last) : 16;
      const at = STILL || was < 0 || Math.abs(goal - was) < 0.0006 ? goal : was + (goal - was) * (1 - Math.exp(-dt / 150)), near = Math.round(at);
      last = at === goal ? 0 : now;
      if (at !== goal) raf = requestAnimationFrame(show);
      if (at === was) return;
      was = at; setOn(near); el.classList.toggle("walking", Math.abs(at - near) > 0.1); el.style.setProperty("--p", (at / LAST).toFixed(4));
      if (!view) return;
      const v = view;
      figs.forEach((f, i) => {
        const s = scale(i, at), q = place(v, at, i), o = s ? fade(i, at) : 0;
        // the board's foot is the fixed point: everything about it is measured from there
        f.style.transform = `translate(${(q.x - v.fx).toFixed(2)}px, ${(q.y - v.fy).toFixed(2)}px) scale(${s.toFixed(4)})`; f.style.transformOrigin = `50% calc(100% + ${v.boards[i].foot}px)`;
        f.style.opacity = o.toFixed(2); f.style.visibility = o ? "" : "hidden"; f.style.zIndex = String(9 - i);
      });
      if (pen) drawTrail(pen, v, at, firs);
    };
    const queue = () => { raf ||= requestAnimationFrame(show); };
    const again = () => { measure(); queue(); };
    again();
    // the painted firs come when he is nearly there; phones never ask for them
    const near = new IntersectionObserver((es) => {
      if (!wide.matches || !es.at(-1)!.isIntersecting) return;
      near.disconnect();
      const sheet = new Image(); sheet.src = "img/scene-pines.webp"; sheet.decode().then(() => { firs = hazed(sheet); if (!stop.signal.aborted) again(); }, () => {});
    }, { rootMargin: "1500px 0px" });
    near.observe(el);
    addEventListener("scroll", queue, { passive: true, signal: stop.signal });
    addEventListener("resize", again, { signal: stop.signal });
    return () => { stop.abort(); near.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  const goTo = (i: number) => {
    const el = climb.current!;
    scrollTo({ top: el.getBoundingClientRect().top + scrollY + ((el.offsetHeight - innerHeight) * i) / (STOPS.length - 1) });
  };

  return (
    <section id="about" className="about" aria-labelledby="about-title">
      <div className="about-open">
        <div className="open-pin">
          <figure className="open-photo">
            <Pic src="img/about-himal-dusk.webp" sizes="max(100vw, 75svh)" width="1512" height="2016" loading="lazy" decoding="async" alt="Shrayash with a trekking pole, looking up at the snow peaks of Api Himal at dusk" />
            <div className="open-day" aria-hidden="true"><Pic src="img/about-himal.webp" width="900" height="1200" loading="lazy" decoding="async" alt="" /><div className="dhaka" /></div>
          </figure>
          <div className="wrap open-text">
            <div>
              <p className="label deva"><span lang="ne">मेरो बारेमा</span> About me</p>
              <h2 id="about-title"><span>More Than</span> <span>Just Technology.</span></h2>
            </div>
            <div className="open-say">
              <p className="t-lead">I'm interested in the intersection of technology, creativity, and management.</p>
              <p>My background in Software Design and Management has shaped how I approach problems — not just by thinking about how to build something, but also why it should exist and how it can create value.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="climb" ref={climb}>
        <div className="climb-pin">
          <div className="dawn" aria-hidden="true"><i /><Pic src="img/scene-trek.webp" width="1800" height="510" alt="" loading="lazy" /></div>
          <h3 className="t-heading climb-name">The climb so far</h3>
          <canvas className="trail" aria-hidden="true" />
          <ol className="wrap stories">
            {STOPS.map((s, i) => (
              <li key={s.name} className={i === on ? "story on" : "story"}>
                <figure className={s.img.length > 1 ? "pair" : undefined} onClick={() => goTo(i)}>
                  <div>{s.img.map((n, k) => <Pic key={n} src={`img/${n}.${n.startsWith("about") ? "webp" : "jpg"}`} {...(WIDE.includes(n) ? { width: 900, sizes: "(max-width: 620px) 84vw, 38vw" } : {})} alt={k ? "" : s.alt} loading="lazy" decoding="async" style={{ objectPosition: s.focus }} />)}</div>
                  <figcaption className="label">{s.cap}</figcaption>
                </figure>
                <div className="story-text"><p className="when">{s.when}</p><h4 className="t-heading">{s.h}</h4><p>{s.p}</p></div>
              </li>
            ))}
          </ol>
          <nav className="stops" aria-label="Timeline">
            {STOPS.map((s, i) => <button key={s.name} type="button" className={i <= on ? "done" : undefined} aria-current={i === on ? "step" : undefined} onClick={() => goTo(i)}><b>{s.name}</b><span className="label">{s.when}</span></button>)}
          </nav>
        </div>
      </div>
    </section>
  );
}
