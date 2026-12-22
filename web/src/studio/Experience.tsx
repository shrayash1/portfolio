import { PROJECTS } from "./projects";
import { Section, TextLink } from "./ui";

// Studios, roles, months and tasks are the résumé's. Don't add one that isn't there.
const ROLES: { when: string; where: string; role: string; did: string; see: string[] }[] = [
  { when: "Mar to Dec 2024", where: "DarkMatter Production", role: "Game Developer and Team Lead", did: "Led development of KidSage Colorbook and built its core mechanics. Built the quest, inventory and shop systems for KidSage, along with its animation, sound and UI/UX. Trained interns as team lead.", see: ["kidsage-colorbook", "kidsage"] },
  { when: "Feb to Dec 2023", where: "Danson Solutions", role: "Game Developer and Team Lead", did: "Shipped seven Unity games, including WebGL builds. Conceived and designed Spell-Splatter, built Frog Jump's movement and day-night cycle, and mentored interns.", see: ["spell-splatter", "frog-jump", "vidhyas-adventure"] },
  { when: "Jul 2022 to Feb 2023", where: "Neo Digital", role: "Game Developer", did: "Designed, built, tested and released four games on Google Play, from board games to a set of about eight toddler mini games.", see: ["super-world-saga", "ludo-super", "nimble-noggins"] },
];
const STUDY = [
  ["Master's in Software Design and Management", "Washington University of Science and Technology"],
  ["B.E. in Software Engineering, First Class Honors", "Nepal College of Information Technology"],
];

export const Experience = () => (
  <Section id="experience" title="Where I've worked" ne="अनुभव" label="Experience">
    <ol className="roles">
      {ROLES.map((r) => (
        <li key={r.where}>
          <p className="label">{r.when}</p>
          <div><h3 className="t-heading">{r.where}</h3><p>{r.role}</p></div>
          <div><p>{r.did}</p><div className="work-links">{r.see.map((id) => <TextLink key={id} href={"#project/" + id}>{PROJECTS.find((p) => p.id === id)!.name}</TextLink>)}</div></div>
        </li>
      ))}
    </ol>
    <div className="study"><h3 className="label">Education</h3><ul>{STUDY.map(([a, b]) => <li key={a}><b>{a}</b><span>{b}</span></li>)}</ul></div>
  </Section>
);
