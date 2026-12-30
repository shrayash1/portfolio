import { Garland, NARROW } from "../shared/Garland";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { STILL } from "./motion";
import { Pic } from "../shared/Pic";
import { Reel } from "./Reel";
import { Shot } from "./Shot";
import { Button, Facts } from "./ui";
import { ALSO, KINDS, PROJECTS, TODO, type Kind, type Project } from "./projects";

const PRE = "#project/";
const FILM = PROJECTS.filter((p) => p.img);
const fromHash = () => PROJECTS.find((p) => location.hash === PRE + p.id) ?? null;
const cardShot = (id?: string) => document.querySelector<HTMLElement>(`[data-shot="${id}"]`);

/** Runs a state change as one smooth move where the browser can; elsewhere, and with motion off, it just happens. */
function morph(change: () => void) {
  if (STILL || !document.startViewTransition) { flushSync(change); return null; }
  return document.startViewTransition(() => flushSync(change));
}

const Block = ({ h, children }: { h: string; children: ReactNode }) => <section className="case-block"><h3>{h}</h3><div>{children}</div></section>;
const List = ({ of }: { of: string[] }) => <ul className="case-list">{of.map((t) => <li key={t}>{t}</li>)}</ul>;

function Video({ id }: { id: string }) {
  const [on, setOn] = useState(false);
  return (
    <Block h="Full playthrough">
      {on ? <iframe className="case-video" src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title="Super World Saga, full playthrough" allow="autoplay; encrypted-media; fullscreen" allowFullScreen />
        : <button type="button" className="btn" onClick={() => setOn(true)}>Play the video here</button>}
      <p className="t-small">Recorded by Angry Emma on YouTube.</p>
    </Block>
  );
}

function Detail({ p, onClose }: { p: Project; onClose: () => void }) {
  const s = p.study, all = PROJECTS.filter((x) => x.img), next = all[(all.indexOf(p) + 1) % all.length];
  return (
    <>
      <div className="case-bar"><div className="wrap"><span>{p.name}</span><button type="button" onClick={onClose}>Close</button></div></div>
      <div className="wrap">
        <header className="case-head">
          <p className="label">{p.type}</p>
          <h2 className="t-hero" id="case-title">{p.name}</h2>
          <p className="t-lead">{p.line}</p>
        </header>
        {p.img && <div className="work-shot case-shot"><Shot p={p} eager /></div>}
        <div className="case-body">
          <aside><Facts items={[["Role", p.role], ["Category", p.kind], ["Where", p.when]]} />{p.links.length > 0 && <div className="actions">{p.links.map(([t, u], i) => <Button key={u} href={u} quiet={i > 0}>{t}</Button>)}</div>}</aside>
          <div>
            {s?.problem && <Block h="The problem"><p className="t-lead">{s.problem}</p></Block>}
            {s?.goals && <Block h="Objectives"><List of={s.goals} /></Block>}
            <Block h="My contribution"><List of={p.did} /></Block>
            <Block h="Technology"><ul className="case-tech">{p.tech.map((t) => <li key={t}>{t}</li>)}</ul></Block>
            {s && (
              <Block h={s.flow.title}>
                {s.flow.note && <p>{s.flow.note}</p>}
                <ol className="flow">{s.flow.steps.map(([a, b]) => <li key={a}><b>{a}</b><span>{b}</span></li>)}</ol>
                {s.flow.parts && <div className="parts"><p className="label">{s.flow.parts[0]}</p><ul>{s.flow.parts[1].map((t) => <li key={t}>{t}</li>)}</ul></div>}
              </Block>
            )}
            {p.shots && <div className="case-shots">{p.shots.map(([src, alt]) => <Pic key={src} src={src} sizes="(max-width: 860px) 94vw, 60vw" alt={alt} width="1600" height="900" loading="lazy" decoding="async" />)}</div>}
            {s?.approach && <Block h="How it was built"><List of={s.approach} /></Block>}
            {s?.hard && <Block h="Challenges and solutions"><dl className="hard">{s.hard.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></Block>}
            {p.video && <Video id={p.video} />}
            {s && <Block h="Results"><List of={s.results} /></Block>}
            {import.meta.env.DEV && TODO[p.id] && <div className="todo"><p><b>Missing, for Shrayash to add.</b> Only visible in this preview, never on the published site.</p><List of={TODO[p.id]} /></div>}
          </div>
        </div>
        {/* replace, so Close still returns to the page and not to the project before this one */}
        <a className="case-next" href={PRE + next.id} onClick={(e) => { e.preventDefault(); location.replace(PRE + next.id); }}><span className="label">Next project</span><span className="t-title">{next.name}</span></a>
      </div>
    </>
  );
}

export function Work() {
  const [kind, setKind] = useState<Kind | null>(null);
  const [open, setOpen] = useState<Project | null>(null);
  const box = useRef<HTMLDialogElement>(null), now = useRef<Project | null>(null), inPage = useRef(false);

  useEffect(() => {
    const stop = new AbortController();
    const sync = () => {
      const to = fromHash(), was = now.current, d = box.current!;
      if (to === was) return;
      now.current = to;
      if (to && !was) inPage.current = history.state?.direct !== true;
      // the clicked picture and the big one share a name, so the browser grows one into the other
      const small = cardShot((to && was ? null : to ?? was)?.id);
      if (to && small) small.style.viewTransitionName = "shot";
      const run = morph(() => {
        if (small) small.style.viewTransitionName = to ? "" : "shot";
        setOpen(to);
        if (to && !d.open) d.showModal();
        if (!to) d.close();
        d.scrollTop = 0;
      });
      const clear = () => { if (small) small.style.viewTransitionName = ""; };
      if (run) run.finished.finally(clear); else clear();
    };
    if (fromHash()) history.replaceState({ direct: true }, ""); // arrived by a shared link: nothing to go back to
    sync();
    addEventListener("hashchange", sync, { signal: stop.signal });
    return () => stop.abort();
  }, []);

  const close = () => {
    if (inPage.current) return history.back();
    history.replaceState(null, "", "#work");
    dispatchEvent(new HashChangeEvent("hashchange"));
    document.getElementById("work")!.scrollIntoView();
  };

  // the reel shows the ones with pictures; this list has every project, so the filter counts are true
  const rows = PROJECTS.filter((p) => !kind || p.kind === kind);
  return (
    <section id="work" className="section work" aria-labelledby="work-title">
      <Garland n={NARROW ? 14 : 34} className="hang" />
      <div className="wrap">
        <div className="work-head">
          <div><p className="label deva"><span lang="ne">काम</span> Work</p><h2 className="t-hero" id="work-title">Selected Work</h2></div>
          <p className="t-lead">A collection of ideas, experiments, and solutions brought to life through technology.</p>
        </div>
      </div>
      <Reel of={FILM} />
      <div className="wrap">
        <div className="work-more" style={{ viewTransitionName: "work-more" } as CSSProperties}>
          <h3 className="t-heading">All projects</h3>
          <div className="work-filter" role="group" aria-label="Filter projects">
            {[null, ...KINDS].map((k) => <button key={k ?? "all"} type="button" aria-pressed={kind === k} onClick={() => morph(() => setKind(k))}>{k ?? "All"} <span>{PROJECTS.filter((p) => !k || p.kind === k).length}</span></button>)}
          </div>
          <ul>{rows.map((p) => <li key={p.id}><a href={PRE + p.id}><b>{p.name}</b><span>{p.type}</span><span>{p.role}</span><span className="label">{p.when}</span></a></li>)}</ul>
          {!kind && <p className="t-small">{ALSO}</p>}
        </div>
      </div>
      <dialog className="case" ref={box} aria-labelledby="case-title" onCancel={(e) => { e.preventDefault(); close(); }}>{open && <Detail key={open.id} p={open} onClose={close} />}</dialog>
    </section>
  );
}
