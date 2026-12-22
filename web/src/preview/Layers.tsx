import { Pic } from "../shared/Pic";
import { useEffect, useRef, useState } from "react";
import { STILL } from "../studio/motion";
import { PROJECTS } from "../studio/projects";
import { Button } from "../studio/ui";

const STEPS = [
  { name: "Idea", h: "Start with the idea", p: "KidSage began as a story: Tashi, a friendly yeti, helps a village by solving shape and math quests." },
  { name: "Design", h: "Decide how it feels", p: "I designed the interface and the player's path through it, using Miro and Figma." },
  { name: "Systems", h: "Build the systems", p: "Quests, inventory and shop had to work as one, with animation and sound on top. Built in Unity and C#." },
  { name: "Product", h: "Ship it", p: "KidSage is on the App Store and Google Play." },
];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (v: number) => { const u = clamp(v); return u * u * (3 - 2 * u); };
const END = 4.9; // scroll length in steps: opening, four steps, then a short rest on the finished product

/** One real product, KidSage, in four layers that come together as you scroll. From the first draft of the redesign. */
export function Layers() {
  const sec = useRef<HTMLElement>(null), stack = useRef<HTMLDivElement>(null), plates = useRef<(HTMLDivElement | null)[]>([]);
  const [step, setStep] = useState(0);
  const spin = useRef({ x: 0, y: 0, drag: null as null | { x: number; from: number }, turn: 0 });

  useEffect(() => {
    let raf = 0, s = -1, mx = 0, my = 0, turn = 0, last = 0, was = 0;
    const draw = (now: number) => {
      const box = sec.current!.getBoundingClientRect();
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const k = 1 - Math.exp(-dt * 9), goal = STILL ? 0 : clamp(-box.top / (box.height - innerHeight)) * END, g = spin.current;
      const size = stack.current!.offsetWidth;
      if (size === was && !g.drag && Math.abs(goal - s) + Math.abs(g.x - mx) + Math.abs(g.y - my) + Math.abs(turn) < 0.002) return; // at rest: nothing to redraw
      was = size;
      s = s < 0 ? goal : s + (goal - s) * k;
      mx += (g.x - mx) * k; my += (g.y - my) * k;
      if (!g.drag) g.turn *= 1 - k * 0.35;
      turn += (g.turn - turn) * k;
      setStep(goal < 0.6 ? 0 : Math.min(4, Math.floor(goal - 0.6) + 1));
      const open = size * 0.46, face = ease((s - 3.75) / 0.75), z = [0];
      for (let i = 1; i < 4; i++) z[i] = z[i - 1] + open + (size * 0.03 - open) * ease(s - i - 0.6);
      stack.current!.style.transform = `rotateX(${(57 + my * 5) * (1 - face)}deg) rotateZ(${(-40 + mx * 7) * (1 - face) + turn}deg) translateZ(${-z[3] / 2}px)`;
      plates.current.forEach((p, i) => {
        if (!p) return;
        const active = clamp(s - 0.3) * (1 - face), on = s < i + 1.6 && s >= i + 0.4;
        p.style.transform = `translateZ(${z[i]}px)`;
        p.style.opacity = String(1 - active * (on ? 0 : i > s - 0.6 ? 0.72 : 0.3));
      });
    };
    const frame = (now: number) => { raf = requestAnimationFrame(frame); draw(now); };
    if (!STILL) { // draws only while it can be seen
      const io = new IntersectionObserver((es) => { cancelAnimationFrame(raf); if (es.at(-1)!.isIntersecting) { last = performance.now(); raf = requestAnimationFrame(frame); } });
      io.observe(sec.current!);
      return () => { io.disconnect(); cancelAnimationFrame(raf); };
    }
    const once = () => draw(0);
    once(); addEventListener("resize", once);
    return () => removeEventListener("resize", once);
  }, []);

  const jump = (i: number) => { const el = sec.current!; scrollTo({ top: el.getBoundingClientRect().top + scrollY + ((i + 1.15) / END) * (el.offsetHeight - innerHeight) }); };
  const cap = (i: number) => (STILL || step === i ? "cap on" : "cap");
  return (
    <section className="layers" ref={sec} aria-label="From idea to product">
      <div className="lay-pin" onPointerMove={(e) => { const g = spin.current; if (e.pointerType === "mouse") { g.x = (e.clientX / innerWidth) * 2 - 1; g.y = (e.clientY / innerHeight) * 2 - 1; } if (g.drag) g.turn = clamp(g.drag.from + (e.clientX - g.drag.x) * 0.4, -200, 200); }}
        onPointerUp={() => (spin.current.drag = null)} onPointerCancel={() => (spin.current.drag = null)}>
        <div className="caps">
          <div className={cap(0)}><h2 className="t-title">How an idea becomes a product</h2><p className="t-lead">One real example, KidSage, taken apart into the layers I worked on.</p></div>
          {STEPS.map((c, i) => (
            <div key={c.name} className={cap(i + 1)}><h3 className="t-title">{c.h}</h3><p className="t-lead">{c.p}</p>
              {i === 3 && <div className="actions">{PROJECTS.find((p) => p.id === "kidsage")!.links.map(([t, u], n) => <Button key={t} href={u} quiet={n > 0}>{t}</Button>)}</div>}</div>
          ))}
        </div>
        <div className="lay-space" data-cursor={STILL ? undefined : "Drag"} onPointerDown={(e) => { if (STILL) return; spin.current.drag = { x: e.clientX, from: spin.current.turn }; e.currentTarget.setPointerCapture(e.pointerId); }}>
          <div className="lay-stack" ref={stack} role="img" aria-label="KidSage drawn as four layers: notes, interface, connected systems and the finished game">
            {[<Idea />, <Design />, <Systems />, <Pic src="img/kidsage.jpg" alt="" width="400" height="400" draggable={false} />].map((x, i) => <div key={i} className="plate" ref={(e) => { plates.current[i] = e; }}>{x}</div>)}
          </div>
        </div>
        {!STILL && <div className="lay-steps" role="group" aria-label="Steps from idea to product">{STEPS.map((c, i) => <button key={c.name} type="button" aria-pressed={step === i + 1} className={step > i ? "done" : undefined} onClick={() => jump(i)}>{c.name}</button>)}</div>}
      </div>
    </section>
  );
}

// Three simplified drawings of the layers under the finished game.
const Idea = () => (
  <svg viewBox="0 0 400 400"><rect width="400" height="400" fill="#1f1a24" />
    <path d="M0 80H400M0 160H400M0 240H400M0 320H400M80 0V400M160 0V400M240 0V400M320 0V400" stroke="#322a3a" />
    <path d="M150 105C200 110 205 150 235 160M150 130C130 190 120 210 118 235M280 215C285 250 280 265 270 285" fill="none" stroke="#f4f4f2" strokeWidth="2" strokeDasharray="5 6" />
    {[[40, 55, "Tashi,", "the yeti", 1], [225, 125, "A village", "needs help", 0], [50, 235, "Shape", "quests", 0], [215, 285, "Math", "quests", 0]].map(([x, y, a, b, hot]) => (
      <g key={String(a)} transform={`translate(${x} ${y})`}><rect width="125" height="86" fill={hot ? "#ff6a2b" : "#f5efe3"} /><text x="14" y="38" fill="#17131a" fontSize="22" fontWeight="600">{a}<tspan x="14" dy="26">{b}</tspan></text></g>
    ))}
  </svg>
);
const Design = () => (
  <svg viewBox="0 0 400 400" fill="none" stroke="#f4f4f2" strokeWidth="2"><rect width="400" height="400" fill="#231b30" stroke="none" />
    <rect x="28" y="28" width="344" height="344" rx="10" /><circle cx="64" cy="66" r="17" /><path d="M94 60H176M94 74H146" /><rect x="290" y="50" width="62" height="32" rx="16" /><circle cx="308" cy="66" r="7" fill="#ff6a2b" stroke="none" />
    <path d="M28 268C90 226 128 262 186 236S300 196 372 238" /><path d="M120 246V206L146 184L172 206V240" /><path d="M250 214V180L274 160L298 180V212" />
    <rect x="52" y="294" width="196" height="56" rx="8" /><path d="M72 314H190M72 330H158" /><rect x="268" y="294" width="82" height="56" rx="8" fill="#ff6a2b" stroke="none" /><path d="M300 312L318 322L300 332Z" fill="#17131a" stroke="none" />
  </svg>
);
const Systems = () => (
  <svg viewBox="0 0 400 400"><rect width="400" height="400" fill="#19141d" />
    <g fill="none" stroke="#6a6e75" strokeWidth="2"><path d="M200 105V200M200 200H85V255M200 200H315V255M85 305V345H200M315 305V345H200" /></g>
    <path className="pulse" d="M200 105V200H85V305V345H200V345H315V200H200" fill="none" stroke="#ff6a2b" strokeWidth="4" pathLength="100" />
    {[[130, 55, 140, "Quests", 1], [25, 255, 120, "Inventory", 0], [255, 255, 120, "Shop", 0], [105, 325, 190, "Animation, sound", 0]].map(([x, y, w, t, hot]) => (
      <g key={String(t)}><rect x={x} y={y} width={w} height="50" fill={hot ? "#ff6a2b" : "#2c2435"} stroke={hot ? "none" : "#8a8e95"} strokeWidth="1.5" /><text x={Number(x) + Number(w) / 2} y={Number(y) + 32} textAnchor="middle" fill={hot ? "#17131a" : "#f4f4f2"} fontSize="21" fontWeight="600">{t}</text></g>
    ))}
  </svg>
);
