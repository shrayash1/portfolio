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
import { Hero } from "./Hero";
import { Idea } from "./Idea";
import { CursorRing } from "./pointer";
import { Button, Header, Section } from "./ui";
import { Skills } from "./Skills";
import { Work } from "./Work";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Header name="Shrayash Pradhan" links={[["about", "About"], ["work", "Work"], ["stack", "Skills"], ["contact", "Contact"]]} />
    <main>
      <Hero />
      <About />
      <Idea />
      <Work />
      <Skills />
      {/* a stand-in, so the hero's link lands somewhere until this section is built */}
      <div className="dhaka" />
      <Section id="contact" title="Contact"><Button href={"mailto:" + EMAIL}>Email me</Button></Section>
      <div style={{ height: "40vh" }} />
    </main>
    <CursorRing />
  </StrictMode>,
);
