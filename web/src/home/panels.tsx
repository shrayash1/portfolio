import type { ReactNode } from "react";
import { Pic } from "../shared/Pic";
import { EMAIL, RESUME_URL, SOCIAL } from "../shared/links";
import type { CartId, GameId, PanelId } from "./Home";

type Props = { id: PanelId; onCart: (id: CartId) => void; onGame: (id: GameId) => void };

// The text column. It follows whichever cartridge is in front (or the game card under the pointer).
export function PanelText({ id, onCart, onGame }: Props) {
  switch (id) {
    case "about": return null; // the introduction (Hero) is its text
    case "portfolio":
      return (
        <section key="portfolio">
          <p>My projects, experience, tech stack, art and contact, all in one place.</p>
          <div className="peek">{PEEK.map(([pid, name]) => <a key={pid} href={"portfolio.html#project/" + pid}><span><Pic src={`img/${pid}.jpg`} alt="" loading="lazy" /></span>{name}</a>)}</div>
          <button type="button" className="go primary" onClick={() => onCart("portfolio")}>Insert and open</button>
        </section>
      );
    case "art":
      return (
        <section key="art">
          <p>Vector portraits, paintings and hand-painted decor from my Instagram.</p>
          <button type="button" className="go" onClick={() => onCart("art")}>Insert and open</button>
        </section>
      );
    case "career":
      return (
        <section key="career">
          <div className="jobs">
            <div><b>Game Developer &amp; Team Lead · DarkMatter Production</b><small>2024</small><span>KidSage, KidSage Colorbook and a horse race betting game.</span></div>
            <div><b>Game Developer &amp; Team Lead · Danson Solutions</b><small>2023</small><span>Arithmetica, Wack-a-Rat, Spell-Splatter, Frog Jump and more.</span></div>
            <div><b>Game Developer · Neo Digital</b><small>2022–2023</small><span>Super World Saga, 2 Player Football, Nimble Noggins, Ludo Super.</span></div>
            <div><b>Master's · WUST</b><small></small><span>Software Design &amp; Management.</span></div>
          </div>
          <p>Your studio next? Email me at <b>{EMAIL}</b>.</p>
          <button type="button" className="go" onClick={() => onCart("career")}>Insert for the quest log</button>
        </section>
      );
    case "island":
      return (
        <section key="island">
          <p>Play through my story, from school in Kathmandu to Maryland.</p>
          <button type="button" className="go" onClick={() => onGame("island")}>Insert card and play</button>
        </section>
      );
    case "wilds":
      return (
        <section key="wilds">
          <p>A pixel monster survivor game: pick a fire, water or grass partner, learn moves, evolve and outlast the wild hordes.</p>
          <button type="button" className="go" onClick={() => onGame("wilds")}>Insert card and play</button>
        </section>
      );
  }
}

const PEEK = [["kidsage", "KidSage"], ["super-world-saga", "Super World Saga"], ["spell-splatter", "Spell-Splatter"]];

// What he can do, each with its proof. Every line is in the résumé.
const SKILLS = [
  ["Software engineering", "C#, C++, Python, Java, JavaScript"],
  ["System design", "Quest, inventory, shop and multiplayer systems"],
  ["Product development", "15+ games built, on the App Store and Google Play"],
  ["Technical leadership", "Team lead at two studios, trained interns"],
  ["Project management", "Master's in Software Design & Management"],
  ["Creative technology", "Unity, animation, sound, UI/UX"],
];

/** Who he is and what he does. On a phone it stays above the cartridges; on a desktop another cartridge's text can take its place. */
export function Hero({ away, children }: { away: boolean; children: ReactNode }) {
  return (
    <section className={away ? "hero away" : "hero"} aria-labelledby="title">
      <p className="hi"><span lang="ne">नमस्ते</span>I'm Shrayash Pradhan</p>
      <h1 id="title"><span>Turning Ideas</span> <span>Into Digital</span> <span className="grad">Experiences.</span></h1>
      <p className="lead">I'm a software engineer who designs, builds and ships mobile and web products for learning and play, and leads the teams that make them.</p>
      <div className="acts"><a className="go primary" href="portfolio.html#work">View My Work</a><a className="go" href="portfolio.html#about">About Me</a><a className="go" href={RESUME_URL} download>Résumé</a>{children}</div>
      <div className="who">
        <a href={SOCIAL.linkedin} target="_blank" rel="noopener">LinkedIn</a><a href={SOCIAL.github} target="_blank" rel="noopener">GitHub</a><a href={SOCIAL.instagram} target="_blank" rel="noopener">Instagram</a>
<a href={"mailto:" + EMAIL}>Email</a>
      </div>
      <ul className="skills">{SKILLS.map(([a, b]) => <li key={a}><b>{a}</b><span>{b}</span></li>)}</ul>
    </section>
  );
}
