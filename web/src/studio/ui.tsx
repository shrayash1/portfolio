import { useRef, type CSSProperties, type ReactNode } from "react";

const away = (href: string) => (/^https?:/.test(href) ? { target: "_blank", rel: "noopener" } : {});

type Act = { children: ReactNode; quiet?: boolean } & ({ href: string; onClick?: never } | { href?: never; onClick: () => void });
/** The main action. One solid button per section; `quiet` for a second one beside it. */
export function Button({ children, quiet, href, onClick }: Act) {
  const cls = quiet ? "btn quiet" : "btn";
  return href !== undefined ? <a className={cls} href={href} {...away(href)}>{children}</a> : <button type="button" className={cls} onClick={onClick}>{children}</button>;
}

export const TextLink = ({ href, children }: { href: string; children: ReactNode }) => <a className="link" href={href} {...away(href)}>{children}</a>;

/** A page section: its anchor, title, optional one-line lead, then content on the shared width. `band` puts it on the lighter ground. */
export function Section({ id, title, lead, band, children }: { id: string; title: string; lead?: string; band?: boolean; children: ReactNode }) {
  return (
    <section id={id} className={band ? "section band" : "section"} aria-labelledby={id + "-title"}>
      <div className="wrap">
        <div className="section-head"><h2 className="t-title" id={id + "-title"}>{title}</h2>{lead && <p className="t-lead">{lead}</p>}</div>
        {children}
      </div>
    </section>
  );
}

type Ratio = "wide" | "film" | "portrait" | "square";
/** An image in one of the four frames. `bleed` runs it to the screen edges; `eager` is for the first screen only. */
export function Media({ src, alt, ratio = "film", bleed, eager, focus }: { src: string; alt: string; ratio?: Ratio; bleed?: boolean; eager?: boolean; focus?: string }) {
  return (
    <figure className={bleed ? "media bleed" : "media"} style={{ "--ratio": `var(--r-${ratio})` } as CSSProperties}>
      <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" style={focus ? { objectPosition: focus } : undefined} />
    </figure>
  );
}

/** Technical metadata: role, year, tools. */
export const Facts = ({ items }: { items: [string, ReactNode][] }) => <dl className="facts">{items.map(([k, v]) => <div key={k}><dt className="label">{k}</dt><dd>{v}</dd></div>)}</dl>;

/** Skip link, sticky bar, and a full-screen menu on small screens (a native dialog, so focus and Escape are handled). */
export function Header({ name, links, current }: { name: string; links: [id: string, label: string][]; current?: string }) {
  const menu = useRef<HTMLDialogElement>(null);
  const list = links.map(([id, label]) => <a key={id} href={"#" + id} aria-current={current === id ? "true" : undefined} onClick={() => menu.current?.close()}>{label}</a>);
  return (
    <>
      {links[0] && <a className="btn skip" href={"#" + links[0][0]}>Skip to content</a>}
      <header className="nav"><div className="wrap"><a href="#top">{name}</a><nav aria-label="Main">{list}</nav><button type="button" aria-haspopup="dialog" onClick={() => menu.current!.showModal()}>Menu</button></div></header>
      <dialog className="menu" ref={menu} aria-label="Menu"><button type="button" onClick={() => menu.current!.close()}>Close</button><nav aria-label="Menu">{list}</nav></dialog>
    </>
  );
}
