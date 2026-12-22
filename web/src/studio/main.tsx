import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./motion"; // sets the "still" class before the first paint
import "./system.css";
import "./hero.css";
import "./about.css";
import "./work.css";
import "./skills.css";
import "./idea.css";
import { EMAIL } from "../shared/links";
import { About } from "./About";
import { Experience } from "./Experience";
import { Hero } from "./Hero";
import { Idea } from "./Idea";
import { Elsewhere, Header } from "./nav";
import { CursorRing, Magnetic } from "./pointer";
import { Button, Section } from "./ui";
import { Skills } from "./Skills";
import { Work } from "./Work";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Header name="Shrayash Pradhan" links={[["top", "Home", "गृहपृष्ठ"], ["about", "About", "मेरो बारेमा"], ["work", "Projects", "काम"], ["stack", "Expertise", "प्रविधि"], ["experience", "Experience", "अनुभव"], ["contact", "Contact", "सम्पर्क"]]} />
    <main id="main">
      <Hero />
      <About />
      <Idea />
      <Work />
      <Skills />
      <Experience />
      {/* a stand-in, so the hero's link lands somewhere until this section is built */}
      <div className="dhaka" />
      <Section id="contact" title="Contact"><Magnetic><Button href={"mailto:" + EMAIL}>Email me</Button></Magnetic></Section>
    </main>
    <footer className="wrap"><div className="foot"><div><Elsewhere /></div><a className="link up-top" href="#top">Back to top<i aria-hidden="true">↑</i></a></div></footer>
    <CursorRing />
  </StrictMode>,
);
