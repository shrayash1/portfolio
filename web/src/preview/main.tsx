import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { STILL } from "../studio/motion";
import "../studio/system.css";
import "../studio/hero.css";
import "../studio/about.css";
import "../studio/work.css";
import "../studio/skills.css";
import "../studio/idea.css";
import original from "../portfolio/portfolio.css?inline";
import "./theme.css";
import { Art } from "../portfolio/Art";
import { Gameplay } from "../portfolio/sections";
import { NepalSkyline } from "../shared/NepalSkyline";
import { About } from "../studio/About";
import { Experience } from "../studio/Experience";
import { Hero } from "../studio/Hero";
import { Idea } from "../studio/Idea";
import { Header } from "../studio/nav";
import { CursorRing } from "../studio/pointer";
import { Skills } from "../studio/Skills";
import { Work } from "../studio/Work";
import { Awards } from "./Awards";
import { Contact } from "./Contact";
import { endless } from "./endless";
import { Layers } from "./Layers";

document.documentElement.classList.toggle("still", STILL); // the original sections bring their own motion setting; the redesign's wins

// The original sections keep their real stylesheet, fenced inside .keep so it can't touch the new ones.
const css = document.createElement("style");
css.textContent = `@scope (.keep) { ${original.replace(":root", ":scope")} }\n${(original.match(/@keyframes [^{]+\{(?:[^{}]*\{[^{}]*\})*\s*\}/g) ?? []).join("\n")}`;
document.head.prepend(css);

/** Only in this preview: compare the two amounts of charcoal. */
function Tone() {
  const [sunset, setSunset] = useState(false);
  const set = (on: boolean) => { document.documentElement.classList.toggle("sunset", on); setSunset(on); };
  return <div className="tone" role="group" aria-label="Preview: background"><button type="button" aria-pressed={!sunset} onClick={() => set(false)}>Charcoal</button><button type="button" aria-pressed={sunset} onClick={() => set(true)}>More sunset</button></div>;
}

/** The room under the footer where the first screen comes round again. */
function Again() {
  useEffect(endless, []);
  return <div id="again" aria-hidden="true" />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <div className="world" aria-hidden="true"><NepalSkyline ids /><i /></div>
    <Header name="Shrayash Pradhan" links={[["top", "Home", "गृहपृष्ठ"], ["about", "About", "मेरो बारेमा"], ["work", "Projects", "काम"], ["stack", "Expertise", "प्रविधि"], ["experience", "Experience", "अनुभव"], ["art", "Art", "कला"], ["contact", "Contact", "सम्पर्क"]]} />
    <main id="main">
      <Hero />
      <About />
      <Idea />
      <Work />
      <Layers />
      <Skills />
      <Experience />
      <div className="keep"><Awards /><Gameplay auto={!STILL} /><Art /></div>
    </main>
    <Contact />
    {!STILL && <Again />}
    {import.meta.env.DEV && location.pathname.endsWith("preview.html") && <Tone />}
    <CursorRing />
  </StrictMode>,
);
