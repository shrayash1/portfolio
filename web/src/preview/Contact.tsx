import { useRef, useState } from "react";
import { NepalScene } from "../shared/NepalScene";
import { EMAIL, RESUME_URL, SOCIAL, copyText } from "../shared/links";
import { STILL } from "../studio/motion";
import { Magnetic } from "../studio/pointer";

const LINKS = [["LinkedIn", SOCIAL.linkedin], ["GitHub", SOCIAL.github], ["Instagram", SOCIAL.instagram]];
const away = { target: "_blank", rel: "noopener" };

/** The end of the page: the charcoal opens up into the last light of the day, with the elephants from his painted plate. */
export function Contact() {
  const mail = useRef<HTMLAnchorElement>(null), timer = useRef(0);
  const [said, setSaid] = useState("");
  const copy = async () => {
    setSaid((await copyText(EMAIL, mail.current)) ? "Copied" : matchMedia("(pointer: coarse)").matches ? "Hold to copy" : "Press Ctrl+C");
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSaid(""), 2400);
  };
  return (
    <>
      <section id="contact" className="talk" aria-labelledby="talk-title">
        <div className="talk-sky" aria-hidden="true"><NepalScene art="gold" /></div>
        <div className="wrap section-head">
          <p className="label deva"><span lang="ne">सम्पर्क</span> Contact</p>
          <h2 className="t-hero" id="talk-title">Have an Interesting Idea? Let's Talk.</h2>
          <p className="t-lead">I'm always interested in meaningful conversations, exciting opportunities, and ideas that bring technology and creativity together.</p>
          <div className="talk-mail">
            <a className="mail-link" href={"mailto:" + EMAIL} ref={mail}>{EMAIL}</a>
            <Magnetic><button type="button" className={said ? "btn done" : "btn"} onClick={copy}>{said || "Copy email"}</button></Magnetic>
            <span className="sr" role="status">{said && `Email address: ${said}`}</span>
          </div>
          <ul className="talk-links">
            {LINKS.map(([t, u]) => <li key={t}><a href={u} {...away}>{t}<i aria-hidden="true">↗</i></a></li>)}
            {RESUME_URL && <li><a href={RESUME_URL} download="Shrayash-Pradhan-Resume.pdf">Résumé<i aria-hidden="true">↓</i></a></li>}
          </ul>
        </div>
      </section>
      <footer className="end">
        <div className="wrap">
          <p className="end-say">From Kathmandu to Maryland, still building.</p>
          <p className="end-name">Shrayash Pradhan</p>
          <div className="end-row">
            <p>© {new Date().getFullYear()}</p>
            <p>{LINKS.map(([t, u]) => <a key={t} className="link" href={u} {...away}>{t}</a>)}</p>
            <a className="link up-top" href="#top">Back to top<i aria-hidden="true">↑</i></a>
          </div>
          {!STILL && <p className="end-on">Keep scrolling and the day begins again.</p>}
        </div>
      </footer>
    </>
  );
}
