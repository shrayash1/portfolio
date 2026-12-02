import { useEffect, useRef } from "react";
import { drawWorld, drawCones, drawIcon, toMap, ICONS, type IconKey, type MinimapSpec } from "../engine/minimap";

/** What the full map shows: the chapter's map, where you are and face, where the objective is. */
export type MapView = { spec: MinimapSpec; x: number; z: number; yaw: number; target: [number, number] | null };

/** A legend chip: the colour disc with its white glyph (inline SVG, same paths as the map). */
const Chip = ({ icon, color }: { icon?: IconKey; color: string }) => (
  <svg className="chip" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill={color} stroke="#1a1410" strokeWidth="1.5" />{icon && <path d={ICONS[icon]} fill="#fff" fillRule="evenodd" transform="translate(12 12) scale(.62) translate(-12 -12)" />}</svg>
);

/** The keys that close the map (the same ones that open it): M (on foot), Tab, Esc. */
export const closesMap = (key: string) => ["escape", "m", "tab"].includes(key.toLowerCase());

/** The full-screen map of the whole world (the game is paused under it): roads and districts, landmarks, jobs, arcade
 *  cabinets, police, the objective and you. Esc, M or Tab, the close button or a tap outside the map closes it. */
export function WorldMap({ view, onClose }: { view: MapView; onClose: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (closesMap(e.key)) { e.preventDefault(); onClose(); } };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [onClose]);
  useEffect(() => {
    const c = cv.current, g = c?.getContext("2d");
    if (!c || !g) return;
    const dpr = Math.min(3, Math.max(1, devicePixelRatio || 1)), css = c.clientWidth || 600, s = Math.round(css * dpr), { spec } = view;
    c.width = c.height = s;
    drawWorld(g, spec, s);
    const M = (x: number, z: number) => toMap(x, z, spec.extent, s), u = s / 100;
    g.textAlign = "center"; g.textBaseline = "middle";
    for (const l of spec.landmarks ?? []) { const [px, py] = M(l.x, l.z); g.font = `700 ${Math.round(u * 2.6)}px Arial`; g.lineWidth = u * 0.6; g.strokeStyle = "rgba(20,16,12,.85)"; g.strokeText(l.label, px, py); g.fillStyle = "#fff6e6"; g.fillText(l.label, px, py); }
    if (spec.cones) drawCones(g, spec.cones(), M);
    for (const d of spec.dots()) { const [px, py] = M(d.x, d.z); drawIcon(g, d.icon, px, py, u * 2, d.color); }
    if (view.target) { const [px, py] = M(...view.target); g.strokeStyle = "#ffb347"; g.lineWidth = u * 0.7; g.beginPath(); g.arc(px, py, u * 2.6, 0, Math.PI * 2); g.stroke(); if (typeof Path2D !== "undefined") { const k = (u * 2.4) / 24; g.save(); g.translate(px - 12 * k, py - 12 * k); g.scale(k, k); g.fillStyle = "#ffb347"; g.fill(new Path2D(ICONS.star)); g.restore(); } }
    const [px, py] = M(view.x, view.z);
    g.save(); g.translate(px, py); g.rotate(-view.yaw);
    g.fillStyle = "#fff6e6"; g.strokeStyle = "#1a1410"; g.lineWidth = u * 0.4;
    g.beginPath(); g.moveTo(0, -u * 3); g.lineTo(u * 2, u * 2.2); g.lineTo(0, u * 1.1); g.lineTo(-u * 2, u * 2.2); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }, [view]);
  const legend = view.spec.legend ?? [];
  return (
    <div className="worldmap" role="dialog" aria-label="Map" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="worldmap-card">
        <header><b>Map</b><button type="button" className="btn" onClick={onClose} autoFocus>Close</button></header>
        <canvas ref={cv} aria-label="The map of the town: you are the white arrow" />
        <ul className="worldmap-legend">
          <li><i className="you" />You</li>
          {view.target && <li><svg className="chip" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="#ffb347" strokeWidth="2.5" /><path d={ICONS.star} fill="#ffb347" transform="translate(12 12) scale(.6) translate(-12 -12)" /></svg>Next objective</li>}
          {legend.map((l) => <li key={l.label}><Chip icon={l.icon} color={l.color} />{l.label}</li>)}
        </ul>
        {view.spec.todo && <section className="worldmap-todo" aria-label="Things to do"><b>Things to do</b><ul>{view.spec.todo().map((d) => <li key={d.label}><span>{d.label}</span>{d.done && <em>{d.done}</em>}</li>)}</ul></section>}
        <p className="worldmap-keys">M or Tab (Esc) to close · the game is paused</p>
      </div>
    </div>
  );
}
