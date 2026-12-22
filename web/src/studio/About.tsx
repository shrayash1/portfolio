import { Pic } from "../shared/Pic";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { STILL } from "./motion";

// Every date and fact here is on the résumé or the previous portfolio. Don't add one that isn't.
type Stop = { name: string; when: string; h: string; p: string; img: string[]; alt: string; cap: string; focus?: string };
const STOPS: Stop[] = [
  { name: "Education", when: "2017–2022", h: "It started in Kathmandu.", p: "I went to school in Kathmandu, then studied Software Engineering at Nepal College of Information Technology in Lalitpur and graduated with First Class Honors.",
    img: ["about-graduation"], alt: "Shrayash in a graduation cap and gown", cap: "Convocation in Pokhara, 2023" },
  { name: "Learning", when: "College years", h: "I learn by making.", p: "In 2019 I took part in the project competition at the NCIT Expo on Technology. Today I work with Unity, Unreal, C#, C++, Python, Java and JavaScript. Away from the screen, I ride out to places like this.",
    img: ["about-falls"], alt: "Shrayash with arms spread beside a tall waterfall", cap: "Simba Falls", focus: "45% 60%" },
  { name: "Projects", when: "First releases", h: "Then people could play it.", p: "Super World Saga was my first published game: a platform runner with a jetpack and 24 levels. I still experiment. The Journey turns my own story into a 3D world that runs in the browser.",
    img: ["about-journey"], alt: "A Kathmandu street hung with prayer flags in The Journey, Shrayash's 3D browser game", cap: "The Journey, in the browser" },
  { name: "Profession", when: "2022–2024", h: "Building became leading.", p: "Three studios in Kathmandu: Neo Digital, Danson Solutions and DarkMatter Production. I went from developer to team lead, trained interns, and led KidSage Colorbook to the App Store and Google Play.",
    img: ["kidsage", "kidsage-colorbook"], alt: "Cover art of KidSage and KidSage Colorbook", cap: "KidSage and KidSage Colorbook" },
  { name: "Ahead", when: "Next", h: "The part I'm still climbing.", p: "A move to Maryland and a Master's in Software Design and Management added the other half of the question: not only how to build something, but why it should exist. I'm open to game development and software engineering roles where both matter.",
    img: ["about-trail"], alt: "Shrayash on a mountain trail with a trekking pole", cap: "On the way to Api Base Camp", focus: "50% 12%" },
];

// The ridge, left to right, in percent of its box. Stops sit on five of its points; after the fourth the way is dashed.
const RIDGE = [[0, 82], [7, 68], [14, 76], [21, 60], [28, 54], [35, 64], [42, 47], [49, 42], [56, 52], [63, 36], [70, 31], [77, 42], [85, 17], [91, 7], [100, 27]];
const AT = [1, 4, 7, 10, 13].map((i) => RIDGE[i]);
const line = (pts: number[][]) => pts.map((p) => p.join(",")).join(" ");
const heightAt = (x: number) => {
  const i = Math.max(1, RIDGE.findIndex((p) => p[0] >= x)), [a, b] = [RIDGE[i - 1], RIDGE[i]];
  return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
};

const WIDE = ["about-falls", "about-trail"]; // the ones with a 768px copy

export function About() {
  const climb = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(0);

  useEffect(() => {
    const el = climb.current!, stop = new AbortController();
    let raf = 0;
    const place = () => {
      raf = 0;
      const far = el.offsetHeight - innerHeight, p = Math.min(1, Math.max(0, -el.getBoundingClientRect().top / far)) * (STOPS.length - 1);
      const near = Math.round(p), i = Math.min(STOPS.length - 2, Math.floor(p));
      // rests at each stop, walks between them
      const t = Math.min(1, Math.max(0, (p - i - 0.25) / 0.5)), walk = STILL ? near - i : t * t * (3 - 2 * t);
      const x = AT[i][0] + (AT[i + 1][0] - AT[i][0]) * walk;
      el.style.setProperty("--x", x.toFixed(2));
      el.style.setProperty("--y", heightAt(x).toFixed(2));
      el.style.setProperty("--p", ((i + walk) / (STOPS.length - 1)).toFixed(3));
      setOn(near);
    };
    const queue = () => { raf ||= requestAnimationFrame(place); };
    place();
    addEventListener("scroll", queue, { passive: true, signal: stop.signal });
    addEventListener("resize", queue, { signal: stop.signal });
    return () => { stop.abort(); cancelAnimationFrame(raf); };
  }, []);

  const goTo = (i: number) => {
    const el = climb.current!;
    scrollTo({ top: el.getBoundingClientRect().top + scrollY + ((el.offsetHeight - innerHeight) * i) / (STOPS.length - 1) });
  };

  return (
    <section id="about" className="about" aria-labelledby="about-title">
      <div className="wrap grid about-open">
        <figure className="about-photo"><Pic src="img/about-himal.webp" sizes="(max-width: 860px) 92vw, 42vw" width="900" height="1200" loading="lazy" decoding="async" alt="Shrayash with a trekking pole, looking up at the snow peaks of Api Himal" /><div className="dhaka" /></figure>
        <h2 className="t-hero" id="about-title" aria-label="More Than Just Technology.">
          {["More Than", "Just", "Technology."].map((l) => <span key={l} className="ln" aria-hidden="true"><span className="w"><span>{l}</span></span></span>)}
        </h2>
        <div className="about-text">
          <p className="label deva"><span lang="ne">मेरो बारेमा</span> About me</p>
          <p className="t-lead">I'm interested in the intersection of technology, creativity, and management.</p>
          <p>My background in Software Design and Management has shaped how I approach problems — not just by thinking about how to build something, but also why it should exist and how it can create value.</p>
        </div>
      </div>

      <div className="climb" ref={climb}>
        <div className="climb-pin">
          <div className="dawn" aria-hidden="true"><i /></div>
          <h3 className="label climb-name">The climb so far</h3>
          <ol className="wrap stories">
            {STOPS.map((s, i) => (
              <li key={s.name} className={i === on ? "story on" : "story"}>
                <figure className={s.img.length > 1 ? "pair" : undefined}>
                  <div>{s.img.map((n, k) => <Pic key={n} src={`img/${n}.${n.startsWith("about") ? "webp" : "jpg"}`} {...(WIDE.includes(n) ? { width: 900, sizes: "(max-width: 620px) 84vw, 38vw" } : {})} alt={k ? "" : s.alt} loading="lazy" decoding="async" style={{ objectPosition: s.focus }} />)}</div>
                  <figcaption className="label">{s.cap}</figcaption>
                </figure>
                <div className="story-text"><p className="when">{s.when}</p><h4 className="t-heading">{s.h}</h4><p>{s.p}</p></div>
              </li>
            ))}
          </ol>
          <div className="ridge">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <polygon points={`${line(RIDGE)} 100,100 0,100`} />
              <polyline points={line(RIDGE.slice(0, 11))} /><polyline className="ahead" points={line(RIDGE.slice(10))} />
              <g className="walked"><polyline points={line(RIDGE.slice(0, 11))} /><polyline className="ahead" points={line(RIDGE.slice(10))} /></g>
            </svg>
            <i className="walker" aria-hidden="true" />
            <nav aria-label="Timeline">
              {STOPS.map((s, i) => <button key={s.name} type="button" aria-current={i === on ? "step" : undefined} style={{ left: AT[i][0] + "%", top: AT[i][1] + "%" } as CSSProperties} onClick={() => goTo(i)}><i aria-hidden="true" /><b>{s.name}</b><span className="label">{s.when}</span></button>)}
            </nav>
          </div>
        </div>
      </div>
    </section>
  );
}
