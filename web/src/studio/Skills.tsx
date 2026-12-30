import { Fragment, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { NepalScene } from "../shared/NepalScene";
import { PROJECTS } from "./projects";
import { GROUPS, links, rows, type Skill } from "./groups";
import { STILL } from "./motion";
import { TextLink } from "./ui";

const v = (o: Record<string, string | number>) => o as CSSProperties;
const STARS = Array.from({ length: 46 }, (_, i) => v({ left: `${(i * 37.7 + 3) % 100}%`, top: `${(i * 29.3) % 62}%`, "--o": 0.25 + (i % 5) * 0.13, "--d": `${-(i % 9) * 0.7}s` }));
const small = () => matchMedia("(max-width: 860px)").matches;
type Line = { a: number; b: number; d: string };

function Note({ skill, group, onGroup }: { skill: Skill | null; group: number; onGroup: (g: number) => void }) {
  if (!skill) return <><p className="t-lead">{GROUPS[group].line}</p><ul className="t-small key"><li><i className="star lit" />I can show you where I used it</li><li><i className="star" />Also in my toolkit</li></ul></>;
  const also = GROUPS.flatMap((g, i) => (i !== group && g.skills.some((s) => s.name === skill.name) ? [i] : []));
  return (
    <>
      <h4 className="t-heading">{skill.name}</h4>
      <p>{skill.note}</p>
      {skill.at && <div className="seen"><p className="label">See it in</p>{skill.at.map((a) => (typeof a === "string" ? <TextLink key={a} href={"#project/" + a}>{PROJECTS.find((p) => p.id === a)!.name}</TextLink> : <TextLink key={a[1]} href={a[1]}>{a[0]}</TextLink>))}</div>}
      {also.map((i) => <div className="seen" key={i}><p className="label">Also part of</p><button type="button" className="link" onClick={() => onGroup(i)}>{GROUPS[i].name}</button></div>)}
    </>
  );
}

/**
 * Dusk over Kathmandu. Six prayer flags are the categories; the open one lets threads down to its skills, which are joined like a
 * constellation. One list of flags and panels: side by side on wide screens, a stack that opens and closes on small ones.
 */
export function Skills() {
  const [open, setOpen] = useState(0); // -1: all closed (small screens only)
  const [pin, setPin] = useState<Skill | null>(null), [over, setOver] = useState<Skill | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const stage = useRef<HTMLDivElement>(null);
  const skill = over ?? pin, now = open < 0 ? -1 : GROUPS[open].skills.indexOf(skill!);

  // offsets, not on-screen boxes: labels still moving into place are measured where they will end up
  useLayoutEffect(() => {
    const draw = () => {
      const flag = stage.current!.querySelector<HTMLElement>('.flag-cat[aria-expanded="true"]'), items = [...stage.current!.querySelectorAll<HTMLElement>(".stars-list > li")];
      if (!flag || !items.length) return setLines([]);
      const at = items.map((e) => ({ x: e.offsetLeft + e.offsetWidth / 2, y: e.offsetTop + e.offsetHeight / 2 }));
      const fx = flag.offsetLeft + flag.offsetWidth / 2, fy = flag.offsetTop + flag.offsetHeight;
      const drop = rows(at)[0].map((i) => ({ p: at[i], i })).map(({ p, i }) => ({ a: -1, b: i, d: `M${fx},${fy} C${fx},${(fy + p.y) / 2} ${p.x},${(fy + p.y) / 2} ${p.x},${p.y}` }));
      setLines([...drop, ...links(at).map(([a, b]) => ({ a, b, d: `M${at[a].x},${at[a].y} L${at[b].x},${at[b].y}` }))]);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(stage.current!);
    document.fonts?.ready.then(draw);
    return () => ro.disconnect();
  }, [open]);

  const choose = (i: number, keep: Skill | null = null) => {
    setOver(null); setPin(keep); setOpen(open === i && small() && !keep ? -1 : i);
    if (small()) requestAnimationFrame(() => stage.current?.querySelectorAll(".flag-cat")[i].scrollIntoView({ block: "nearest" }));
  };

  const pick = (s: Skill) => {
    setPin(pin === s ? null : s);
    if (small()) requestAnimationFrame(() => stage.current?.querySelector(".note")?.scrollIntoView({ block: "nearest", behavior: STILL ? "auto" : "smooth" }));
  };

  return (
    <section id="stack" className="section skills" aria-labelledby="skills-title">
      <div className="scene" aria-hidden="true"><NepalScene art="trek" town />{STARS.map((s, i) => <i key={i} className="tw" style={s} />)}</div>
      <div className="wrap">
        <div className="work-head">
          <div><p className="label deva"><span lang="ne">प्रविधि</span> Technology</p><h2 className="t-title" id="skills-title">Skills and Expertise</h2></div>
          <p className="t-lead">Pick a flag to see what I work with. Pick a skill to see where I used it.</p>
        </div>
        <div className="stage" ref={stage}>
          <svg className="string" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><path d="M-8,-8 Q50,56 108,-8" /></svg>
          <svg className="threads" aria-hidden="true" key={open}>{lines.map((l, i) => <path key={i} d={l.d} pathLength={1} className={now >= 0 && (l.a === now || l.b === now) ? "on" : undefined} style={v({ "--i": i })} />)}</svg>
          {GROUPS.map((g, i) => (
            <Fragment key={g.name}>
              <h3 style={v({ "--n": i, "--sag": 4 * ((i + 0.5) / 6) * (1 - (i + 0.5) / 6) })}>
                <button type="button" className="flag-cat" aria-expanded={open === i} aria-controls={"skills-" + i} onClick={() => choose(i)}>{g.name}</button>
              </h3>
              <div className="panel" id={"skills-" + i} hidden={open !== i}>
                {open === i && <>
                  <ul className="stars-list">
                    {g.skills.map((s, k) => (
                      <li key={s.name} style={v({ "--i": k })}>
                        <button type="button" aria-pressed={pin === s} className={skill === s ? "on" : undefined} onClick={() => pick(s)}
                          onPointerEnter={(e) => e.pointerType === "mouse" && setOver(s)} onPointerLeave={() => setOver(null)} onFocus={(e) => e.target.matches(":focus-visible") && setOver(s)} onBlur={() => setOver(null)}>
                          <i className={s.at ? "star lit" : "star"} />{s.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="note" aria-live="polite"><div key={skill?.name ?? "group"}><Note skill={skill} group={i} onGroup={(to) => choose(to, GROUPS[to].skills.find((s) => s.name === skill?.name))} /></div></div>
                </>}
              </div>
            </Fragment>
          ))}
        </div>
      </div>
    </section>
  );
}
