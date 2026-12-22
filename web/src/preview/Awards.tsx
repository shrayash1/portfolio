import { useRef } from "react";
import { Achievements } from "../portfolio/sections";
import { Pic } from "../shared/Pic";
import { Tilt } from "../studio/pointer";
import { Button } from "../studio/ui";

const CERT = { src: "img/cert-google.jpg", width: 936, height: 662, alt: "Google for Startups Startup School: Prompt to Prototype, certificate of completion awarded to Shrayash Pradhan on December 9, 2025" };

/** The original achievements, with a certificate that turns after the mouse and opens large. */
export function Awards() {
  const box = useRef<HTMLDialogElement>(null), open = () => box.current!.showModal();
  return (
    <Tilt>
      <Achievements
        cert={<button type="button" className="cert-open" data-cursor="View" aria-label="View the certificate larger" onClick={open}><Pic {...CERT} loading="lazy" /></button>}
        more={<button type="button" className="link" onClick={open}>View certificate</button>}
      />
      <dialog className="cert" ref={box} aria-label="Certificate" onClick={(e) => { if (e.target === e.currentTarget) box.current!.close(); }}>
        <Pic {...CERT} loading="lazy" />
        <Button onClick={() => box.current!.close()}>Close</Button>
      </dialog>
    </Tilt>
  );
}
