import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type ReactElement, type PointerEvent as RPointerEvent } from "react";
import { Garland, NARROW } from "../shared/Garland";
import { EMAIL, RESUME_URL, SOCIAL, copyText } from "../shared/links";
import { clamp } from "../shared/scroll";
import { MOTION } from "../shared/motion";
import { Pic } from "../shared/Pic";
import { STACK } from "./data";
import { Holo } from "./Holo";
import { HeroFlow } from "./HeroFlow";

/** Chapter title: prayer flags, a line, the English word in the Nepali style, then the Nepali word small. */
export function Chapter({ en, dv, ch }: { en: string; dv: string; ch: string }) {
  return (
    <>
      <Garland n={NARROW ? 9 : 15} />
      <header className="ch">
        <span className="ch-line" />
        {/* --n = longest word, so the title shrinks to fit narrow phones */}
        <h2 className="ch-dv np grad" aria-label={en} style={{ "--n": Math.max(...en.split(" ").map((w) => w.length)) } as CSSProperties}>
          {[...en].map((c, i) => <span key={i} className="lt" aria-hidden="true">{c}</span>)}
          
        </h2>
        <span className="ch-en"><span className="dvs">{dv}</span> · {ch}</span>
      </header>
    </>
  );
}

export function Hero({ painted }: { painted: boolean }) {
  return (
    <section id="hero" data-ch="01" data-name="Start" className={painted ? "painted" : undefined}>
      <div className="h-layer h-back" id="hBack" />
      <figure className="h-art" id="hArt" onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`); e.currentTarget.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`); }}>
        <img className="sketch" src="img/me-portrait.webp" alt="" aria-hidden="true" />
        <img className="color" src="img/me-portrait.webp" alt="Painted portrait of Shrayash in sunglasses and a floral shirt" />
        <HeroFlow />
      </figure>
      <div className="h-layer h-front" id="hFront" />
      <Garland n={NARROW ? 10 : 22} sag={18} className="garland hero-garland" />
      <div className="h-name" id="hName">
        <span className="hi">Hello! I'm</span>
        <h1><span className="np grad">Shrayash</span><span className="np grad last">Pradhan</span></h1>
        <p>UNITY GAME DEVELOPER</p>
        <small>I build games that teach and delight · Maryland, USA</small>
        {RESUME_URL && <a className="resume-btn" href={RESUME_URL} target="_blank" rel="noopener">Résumé ↓</a>}
        <a className="resume-btn contact-btn" href={`mailto:${EMAIL}`}>Contact ✉</a>
      </div>
      <div className="h-dv" aria-hidden="true"><span className="dv np grad">Namaste</span><span className="cap"><span className="dvs">नमस्ते</span> · CH.01</span></div>
      <div className="h-scroll" aria-hidden="true">SCROLL<i /></div>
    </section>
  );
}

const CARDS = [
  { c: "#1f9e88", no: "01", h: "Gameplay", sub: "Unity · C#", p: "Core mechanics, quest, inventory and shop systems, physics, animation and sound, built to feel good on phones.", chips: ["Unity", "C#", "Unreal", "Prototyping"] },
  { c: "#e0a325", no: "02", h: "Design", sub: "Game · Level · UI", p: "Game and level design for kids' learning games, plus UI/UX in Figma and my own illustration and vector art.", chips: ["Game design", "Level design", "Figma", "Vector art"] },
  { c: "#e2553d", no: "03", h: "Teams", sub: "Lead · Ship", p: "Leading small teams, mentoring interns, testing and shipping to Google Play, the App Store and the web.", chips: ["Team lead", "GitHub", "Trello", "Multiplayer"] },
];

const ICONS: Record<string, ReactElement> = {
  "01": <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="7" width="19" height="11" rx="5.5" /><path d="M8 10v5M5.5 12.5h5" /><circle cx="15.5" cy="11.5" r="1.1" /><circle cx="18" cy="14" r="1.1" /></svg>,
  "02": <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.2-4.6L16.6 4a2 2 0 0 1 2.8 2.8L8 18.4 4 20z" /><path d="M14.5 6.5l3 3" /></svg>,
  "03": <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.4" /><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M15.5 14c2.8-.3 5.5 1.3 5.5 4.5" /></svg>,
};

export function About() {
  return (
    <section id="about" data-ch="02" data-name="About">
      <div className="wrap">
        <Chapter en="About" dv="परिचय" ch="CH.02" />
        <div className="about">
          <div className="sheet rv">
            <span className="stampp">PLAYER 1</span>
            <h3>Shrayash Pradhan</h3>
            <div className="dvsub">खेल विकासकर्ता · game developer</div>
            <dl className="kv">
              <dt>CLASS</dt><dd>Unity Game Developer</dd>
              <dt>LEVEL</dt><dd>4+ years of Unity &amp; C#</dd>
              <dt>LOOT</dt><dd>15+ games shipped &amp; built</dd>
              <dt>GUILDS</dt><dd>3 studios, team lead at 2</dd>
              <dt>BASE</dt><dd>Maryland, USA</dd>
              <dt>STATUS</dt><dd className="ok">Open to game development and software engineering roles</dd>
            </dl>
          </div>
          <div className="note rv">
            <p className="big1">I'm a Unity game developer with 4+ years of C#, shipping mobile and web games for kids from prototype to the App Store and Google Play.</p>
            <p>At DarkMatter Production, Danson Solutions and Neo Digital I led small teams, trained interns, and built everything from core mechanics and quest systems to UI/UX and animation. I'm now doing a Master's in Software Design &amp; Management in Maryland, USA, and I'm open to game development and software engineering roles.</p>
            <p className="sign">— Shrayash</p>
          </div>
        </div>
        <Holo />
        <div className="slashes" aria-hidden="true">
          <div id="sl1">/ UNITY / C# / GAME DESIGN / LEVEL DESIGN / PROTOTYPING / UNITY / C# / GAME DESIGN / LEVEL DESIGN / PROTOTYPING /</div>
          <div id="sl2">/ UI-UX / FIGMA / VECTOR ART / TEAM LEAD / MULTIPLAYER / UI-UX / FIGMA / VECTOR ART / TEAM LEAD / MULTIPLAYER /</div>
        </div>
        <div className="cards">
          {CARDS.map((c) => (
            <article key={c.h} className="tcard rv" style={{ "--c": c.c } as CSSProperties}>
              <div className="ty"><span className="ico">{ICONS[c.no]}</span><span>CLASS {c.no}</span></div>
              <h3>{c.h}</h3>
              <div className="sub">{c.sub}</div>
              <p>{c.p}</p>
              <div className="chips">{c.chips.map((x) => <i key={x}>{x}</i>)}</div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const SAVES = [
  { slot: "SAVE FILE 01 · IN PROGRESS", role: "Master's student", co: "Washington University of Science & Technology", text: "Master's in Software Design & Management, after a B.E. in Software Engineering with First Class Honors from Nepal College of Information Technology (2017–2022).", time: "2024–now" },
  { slot: "SAVE FILE 02 · CLEARED", role: "Game Developer", co: "DarkMatter Production", text: "Led development of KidSage Colorbook and KidSage, a learning game where a friendly yeti helps a village through shape and math quests, plus a horse race betting game.", list: ["Built quest, inventory and shop systems, animation, sound and UI/UX.", "Coded, prototyped and tested; trained interns as team lead."], time: "2024" },
  { slot: "SAVE FILE 03 · CLEARED", role: "Game Developer & Team Lead", co: "Danson Solutions", text: "Shipped Arithmetica, Wack-a-Rat, Spell-Splatter, Frog Jump, Vidhya's Adventure, Rhythm Game and Multi-Brawl.", list: ["Prototyped, tested and mentored interns."], time: "2023" },
  { slot: "SAVE FILE 04 · CLEARED", role: "Game Developer", co: "Neo Digital Pvt. Ltd.", text: "Designed, built, QA'd and deployed Super World Saga, 2 Player Football, Nimble Noggins and Ludo Super.", time: "2022–23" },
];

export function Experience() {
  return (
    <section id="experience" data-ch="03" data-name="Experience">
      <div className="wrap">
        <Chapter en="Experience" dv="अनुभव" ch="CH.03" />
        <div className="drop" aria-hidden="true">
          <span className="drop-shadow" id="dropShadow" />
          <div className="drop-cart" id="dropCart"><div className="mcart"><div className="ml">SAVE FILE</div><div className="mp" /></div></div>
        </div>
        <div className="tl" id="tl">
          <span className="tl-fill" id="tlFill" />
          <span className="tl-head" id="tlHead" />
          {SAVES.map((s) => (
            <article key={s.co} className="save rv">
              <div>
                <span className="slot">{s.slot}</span>
                <h3>{s.role}</h3>
                <div className="co">{s.co}</div>
                <p>{s.text}</p>
                {s.list && <ul>{s.list.map((l) => <li key={l}>{l}</li>)}</ul>}
              </div>
              <div className="time">PLAYTIME<b>{s.time}</b></div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const YT = "https://www.youtube.com/watch?v=6bCW7ueh8qU";
export function Gameplay({ auto = false }: { auto?: boolean }) {
  return (
    <section id="gameplay" data-ch="05" data-name="Gameplay">
      <div className="wrap">
        <Chapter en="Gameplay" dv="खेलाइ" ch="CH.05" />
        <p className="lead" style={{ marginBottom: 40 }}>A full playthrough of Super World Saga, all 24 levels, recorded by <a href="https://www.youtube.com/@AngryEmma" target="_blank" rel="noopener">Angry Emma</a> on YouTube.</p>
        <PlaythroughTV auto={auto} />
        <div className="jump">
          <span>Jump to</span>
          {[["0:00", 0], ["19:11", 1151], ["38:22", 2302], ["57:33", 3453], ["1:13:00", 4380]].map(([label, t]) => (
            <a key={label} href={`${YT}&t=${t}s`} target="_blank" rel="noopener">{label}</a>
          ))}
        </div>
      </div>
    </section>
  );
}

// The TV shows the poster; pressing play swaps in the YouTube player (only when asked, so the page stays light).
// With auto, it starts by itself without sound (browsers block sound) once half of it is on screen, and pauses off screen.
function PlaythroughTV({ auto }: { auto: boolean }) {
  const [playing, setPlaying] = useState<false | "sound" | "muted">(false);
  const screen = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!auto) return;
    const io = new IntersectionObserver((es) => {
      const seen = es.at(-1)!.isIntersecting;
      if (seen) setPlaying((p) => p || "muted");
      screen.current!.querySelector("iframe")?.contentWindow?.postMessage(JSON.stringify({ event: "command", func: seen ? "playVideo" : "pauseVideo", args: [] }), "https://www.youtube-nocookie.com");
    }, { threshold: 0.5 });
    io.observe(screen.current!);
    return () => io.disconnect();
  }, [auto]);
  return (
    <div className="tvset rv">
      <div className="screen" ref={screen}>
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/6bCW7ueh8qU?autoplay=1&rel=0&playsinline=1&enablejsapi=1${playing === "muted" ? "&mute=1" : ""}`}
            title="Super World Saga full playthrough by Angry Emma"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            style={{ width: "100%", height: "100%", border: 0, position: "relative", zIndex: 3 }}
          />
        ) : (
          <>
            <Pic src="img/super-world-saga.jpg" alt="Super World Saga cover art" width="400" height="400" loading="lazy" />
            <button type="button" className="play" aria-label="Play the Super World Saga playthrough" onClick={() => setPlaying("sound")} style={{ border: 0, background: "none", cursor: "pointer" }}>
              <span aria-hidden="true">▶</span>
            </button>
          </>
        )}
      </div>
      <span className="label">SP-TV · CH 05</span><span className="knobs"><i /><i /></span>
    </div>
  );
}

export function Stack() {
  const lid = useRef<HTMLDivElement>(null);
  const drag = useRef<HTMLElement | null>(null);
  const move = (e: RPointerEvent) => {
    const el = drag.current, box = lid.current?.getBoundingClientRect();
    if (!el || !box) return;
    el.style.setProperty("--x", clamp(((e.clientX - box.left) / box.width) * 100, 4, 96) + "%");
    el.style.setProperty("--y", clamp(((e.clientY - box.top) / box.height) * 100, 6, 94) + "%");
  };
  const drop = () => { drag.current?.classList.remove("drag"); drag.current = null; };
  return (
    <section id="stack" data-ch="07" data-name="Stack">
      <div className="wrap">
        <Chapter en="Tech Stack" dv="प्रविधि" ch="CH.07" />
        <p className="lead" style={{ marginBottom: 36 }}>The tools on my laptop lid. Drag the stickers around.</p>
        <div
          className="lid rv" ref={lid} role="list" aria-label="Tech stack"
          onPointerDown={(e) => {
            const s = (e.target as HTMLElement).closest<HTMLElement>(".stk");
            if (!s) return;
            drag.current = s;
            s.classList.add("drag");
            s.setPointerCapture(e.pointerId);
            lid.current?.appendChild(s); // bring to the front
          }}
          onPointerMove={move} onPointerUp={drop} onPointerCancel={drop}
        >
          <span className="logo" aria-hidden="true">SP</span>
          {STACK.map(([t, bg, fg, shape, x, y, r]) => (
            <span key={t} role="listitem" className={`stk ${shape}`} style={{ "--x": `${x}%`, "--y": `${y}%`, "--r": `${r}deg`, "--bgc": bg, "--fg": fg } as CSSProperties}>{t}</span>
          ))}
        </div>
        <p className="stack-note">Unity · C# · Unreal · C++ · Java · Python · Photon · Netcode · WebGL · Figma · Miro · GitHub · Trello</p>
      </div>
    </section>
  );
}

const TROPHY = (
  <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 3h10v2h3v3a4 4 0 0 1-4 4h-.3A5 5 0 0 1 13 14.9V17h3v2H8v-2h3v-2.1A5 5 0 0 1 8.3 12H8a4 4 0 0 1-4-4V5h3V3zm-1 4v1a2 2 0 0 0 2 2V7H6zm12 0h-2v3a2 2 0 0 0 2-2V7z" /></svg>
);
export function Achievements({ cert, more }: { cert?: ReactNode; more?: ReactNode }) {
  return (
    <section id="certs" data-ch="08" data-name="Achievements">
      <div className="wrap">
        <Chapter en="Achievements" dv="उपलब्धि" ch="CH.08" />
        <div className="certs">
          <figure className="plaque rv">{cert ?? <Pic src="img/cert-google.jpg" width="936" height="662" alt="Google for Startups Startup School: Prompt to Prototype, certificate of completion awarded to Shrayash Pradhan on December 9, 2025" loading="lazy" />}</figure>
          <div className="achs">
            <div className="ach rv" style={{ "--tc": "#e0a325" } as CSSProperties}>
              <span className="trophy" style={{ color: "#e0a325" }}>{TROPHY}</span>
              <div><small>ACHIEVEMENT UNLOCKED · DEC 9, 2025</small><b>Startup School: Prompt to Prototype</b><span>Google for Startups · certificate of completion</span>{more}</div>
            </div>
            <div className="ach rv" style={{ "--tc": "#c0c7d4" } as CSSProperties}>
              <span className="trophy" style={{ color: "#c0c7d4" }}>{TROPHY}</span>
              <div><small>ACHIEVEMENT UNLOCKED · 2019</small><b>NCIT Expo on Technology 2019</b><span>Nepal College of Information Technology · project competition certificate</span></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const BUILD = ["a game.", "an app.", "a world.", "it together."];

export function Contact() {
  const mail = useRef<HTMLButtonElement>(null);
  const [copied, setCopied] = useState(false);
  const still = !MOTION.on;
  const [word, setWord] = useState(still ? BUILD.length - 1 : 0); // reduced motion: one line that covers it all
  useEffect(() => {
    if (still) return;
    const t = setInterval(() => setWord((w) => (w + 1) % BUILD.length), 2200);
    return () => clearInterval(t);
  }, [still]);
  return (
    <section id="contact" data-ch="09" data-name="Contact">
      <div className="wrap">
        <Chapter en="Contact" dv="सम्पर्क" ch="CH.09" />
        <h2 className="contact-h" aria-label="Let's build something together: a game, an app or a world.">Let's build <em aria-hidden="true">{BUILD[word]}</em></h2>
        <div className="cgrid">
          <div>
            <h4>EMAIL</h4>
            <button type="button" className="mail" ref={mail} onClick={() => copyText(EMAIL, mail.current).then((ok) => { if (ok) { setCopied(true); setTimeout(() => setCopied(false), 1800); } })}>{EMAIL}</button>
            <p aria-live="polite" style={{ minHeight: "1.6em", marginTop: 8 }}>{copied ? "Copied to your clipboard." : ""}</p>
            <h4>BASED IN</h4>
            <p>Maryland, USA. Open to game development and software engineering roles. References available on request.</p>
          </div>
          <div>
            <h4>EDUCATION</h4>
            <p>Master's in Software Design &amp; Management, WUST, 2024–present</p>
            <p>B.E. Software Engineering, First Class Honors, NCIT, 2017–2022</p>
          </div>
          <div className="soc">
            <h4>SOCIAL</h4>
            <a href={SOCIAL.github} target="_blank" rel="noopener">GitHub <span>↗</span></a>
            <a href={SOCIAL.linkedin} target="_blank" rel="noopener">LinkedIn <span>↗</span></a>
            <a href={SOCIAL.instagram} target="_blank" rel="noopener">Instagram <span>↗</span></a>
            {RESUME_URL && <a href={RESUME_URL} target="_blank" rel="noopener">Résumé <span>↓</span></a>}
            <a href={`mailto:${EMAIL}`}>Email me <span>✉</span></a>
            <a href="/">Back to the home console <span>⏏</span></a>
          </div>
        </div>
        <footer><span>Designed and developed by <b>Shrayash Pradhan</b></span><span>© 2026 · shrayashpradhan.com.np</span></footer>
      </div>
    </section>
  );
}
