import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./motion"; // sets the "still" class before the first paint
import "./system.css";
import "./hero.css";
import "./about.css";
import { EMAIL } from "../shared/links";
import { About } from "./About";
import { Hero } from "./Hero";
import { CursorRing } from "./pointer";
import { Button, Header, Section } from "./ui";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Header name="Shrayash Pradhan" links={[["about", "About"], ["work", "Work"], ["contact", "Contact"]]} />
    <main>
      <Hero />
      <About />
      {/* stand-ins, so the hero's links land somewhere until these sections are built */}
      <Section id="work" title="Selected work" lead="This section is built next."><span /></Section>
      <Section id="contact" title="Contact"><Button href={"mailto:" + EMAIL}>Email me</Button></Section>
      <div style={{ height: "40vh" }} />
    </main>
    <CursorRing />
  </StrictMode>,
);
