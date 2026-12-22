// The design system on one page, for checking it by eye. Opened at /design.html on the dev server only.
import type { CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import "./motion";
import "./system.css";
import { Header } from "./nav";
import { Button, Facts, Media, Section, TextLink } from "./ui";

const v = (o: Record<string, string>) => o as CSSProperties;
const COLOURS = [["bg", "Page"], ["bg-2", "Band"], ["bg-3", "Frame"], ["line", "Rule"], ["line-strong", "Control edge"], ["text-2", "Secondary text"], ["text", "Text"], ["accent", "Accent"]];
const ROLES = [["t-hero", "Hero"], ["t-title", "Section title"], ["t-heading", "Heading"], ["t-lead", "Lead text for a short introduction"], ["", "Body text. I design, build and deliver software."], ["t-small", "Small text for supporting detail"], ["label", "Label: Unity, C#, 2024"]];

function Sheet() {
  return (
    <>
      <Header name="Shrayash Pradhan" links={[["colour", "Colour"], ["type", "Type"], ["layout", "Layout"], ["parts", "Parts"]]} />
      <main id="main">
        <Section id="colour" title="Colour" lead="Warm neutrals and one accent.">
          <div className="grid">{COLOURS.map(([n, t]) => <div key={n} style={v({ "--col": "span 3", "--col-s": "span 6" })}><div style={{ height: 120, background: `var(--${n})`, border: "1px solid var(--line)" }} /><p style={{ marginTop: 12 }}>{t}</p><p className="label">--{n}</p></div>)}</div>
        </Section>
        <Section id="type" title="Type">
          {ROLES.map(([c, t]) => <p key={t} className={c} style={{ maxWidth: "none", padding: "var(--s-5) 0", borderTop: "1px solid var(--line)" }}>{t}</p>)}
        </Section>
        <Section id="layout" title="Layout" lead="Twelve columns, four image frames." band>
          <Media src="img/journey/api-himal.jpg" alt="Snowy Himalayan peaks" ratio="wide" bleed />
          <div className="grid" style={{ marginTop: "var(--gap)" }}>
            <div style={v({ "--col": "1 / 7" })}><Media src="img/super-world-saga.jpg" alt="Super World Saga cover" /></div>
            <div style={v({ "--col": "7 / 10", "--col-s": "span 6" })}><Media src="img/art-04.jpg" alt="Leather jacket portrait" ratio="portrait" /></div>
            <div style={v({ "--col": "10 / 13", "--col-s": "span 6" })}><Media src="img/kidsage.jpg" alt="KidSage cover" ratio="square" /></div>
          </div>
        </Section>
        <Section id="parts" title="Parts">
          <div className="grid">
            <div style={v({ "--col": "1 / 6" })}><h3 className="t-heading">KidSage</h3><p style={{ margin: "var(--s-4) 0 var(--s-5)" }}>A learning game for kids where a friendly yeti helps a village.</p><div className="actions"><Button href="#parts">Main action</Button><Button quiet onClick={() => {}}>Second action</Button><TextLink href="#parts">Résumé</TextLink></div></div>
            <div style={v({ "--col": "7 / 13" })}><Facts items={[["Role", "Developer and team lead"], ["Tools", "Unity, C#, Figma, Miro"], ["Year", "2024"]]} /></div>
          </div>
        </Section>
      </main>
      <div style={{ height: "var(--s-section)" }} />
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Sheet />);
