import { Pic } from "../shared/Pic";
import type { Project } from "./projects";

/** The picture. Wide captures fill the frame; the small square covers float, sharp, over a blurred copy of themselves. */
export function Shot({ p, eager }: { p: Project; eager?: boolean }) {
  const wide = p.img!.endsWith(".webp"), load = eager ? "eager" : "lazy";
  return wide ? <Pic className="fill" src={p.img!} sizes="94vw" alt={p.alt} width="1600" height="900" loading={load} decoding="async" />
    : <><Pic className="haze" src={p.img!} alt="" loading={load} decoding="async" /><Pic className="tile" src={p.img!} alt={p.alt} width="400" height="400" loading={load} decoding="async" /></>;
}
