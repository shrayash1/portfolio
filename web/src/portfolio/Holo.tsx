import { useEffect, useRef, useState } from "react";
import { MOTION, TOUCH } from "../shared/motion";

const SKILLS = ["Unity and C#", "Game and level design", "UI/UX in Figma", "Vector art", "Team lead at 2 studios", "Multiplayer"];

/** The hologram: the avatar from The Journey on a glowing platform. The 3D code loads only when the section is near the screen; phones, no-WebGL and Motion-off keep the still portrait. */
export function Holo() {
  const stage = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const [next, setNext] = useState<"wave" | "cheer">("wave");
  const emote = useRef<(k: "wave" | "cheer") => void>(() => {});

  useEffect(() => {
    const el = stage.current;
    if (!el || !MOTION.on || TOUCH) return;
    let cancelled = false, stop = () => {};
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); (window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 200)))(() => void start()); } }, { rootMargin: "1600px 0px" }); // load the 3D code and avatar well before it is on screen, in idle time, so scrolling never hitches
    io.observe(el);

    async function start() {
      try {
        const [THREE, { loadPlayer }] = await Promise.all([import("three"), import("../world/engine/characters")]);
        if (cancelled || !el) return;
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        renderer.domElement.className = "holo-canvas";
        renderer.domElement.setAttribute("aria-hidden", "true");
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
        camera.position.set(0, 1.15, 5.2); camera.lookAt(0, 0.95, 0);
        const group = new THREE.Group(); group.rotation.y = Math.PI; scene.add(group);
        scene.add(new THREE.HemisphereLight(0xfff0dc, 0x6a3a4a, 1.6));
        const key = new THREE.DirectionalLight(0xfff3dd, 2.3); key.position.set(1.5, 3, 4); scene.add(key);
        const fill = new THREE.DirectionalLight(0xff9a6b, 0.9); fill.position.set(-3, 1, 2); scene.add(fill);

        // the avatar keeps its own look; hovering it dissolves it, head to toe in one pass, into a blue scan-line hologram
        const uT = { value: 0 }, uP = { value: 0 }; // uP: how far the one sweep has run (0 = all hologram, 1 = normal model)
        const who = await loadPlayer("college", () => {});
        if (cancelled) { renderer.dispose(); return; }
        const seen = new Set<import("three").Material>();
        who.root.traverse((o) => {
          const m = o as import("three").Mesh;
          if (!m.isMesh) return;
          m.frustumCulled = false;
          for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
            if (seen.has(mat)) continue; seen.add(mat);
            mat.transparent = true;
            mat.onBeforeCompile = (sh) => {
              sh.uniforms.uT = uT; sh.uniforms.uP = uP;
              sh.vertexShader = "varying float vWy;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvWy = (modelMatrix * vec4(transformed, 1.0)).y;");
              sh.fragmentShader = "uniform float uT; uniform float uP; varying float vWy;\n" + sh.fragmentShader.replace("#include <opaque_fragment>",
                "float front = 1.95 - uP * 2.1;\n" + // the edge runs from the head down to the feet
                "float m = smoothstep(front - 0.05, front + 0.05, vWy);\n" + // 1 above the edge: already changed
                "float k = 1.0 - m;\n" +
                "float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.0);\n" +
                "float scan = smoothstep(0.35, 0.7, fract(vWy * 34.0 - uT * 0.9));\n" +
                "float edge = smoothstep(0.07, 0.0, abs(vWy - front)) * step(0.001, uP) * step(uP, 0.999);\n" +
                "vec3 holo = vec3(1.0, 0.72, 0.35) * (0.45 + rim * 1.5 + scan * 0.35);\n" +
                "outgoingLight = mix(outgoingLight, holo, k) + vec3(1.0, 0.92, 0.72) * edge * 1.6;\n" +
                "diffuseColor.a *= mix(1.0, 0.3 + 0.5 * scan + 0.4 * rim, k);\n#include <opaque_fragment>");
            };
            mat.needsUpdate = true;
          }
        });
        who.play("idle");
        group.add(who.root);

        // platform: two rings, a soft disc, a light cone and rising specks
        const glow = (c: number, o: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        const ring = (r0: number, r1: number, c: number, o: number) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 72), glow(c, o)); m.rotation.x = -Math.PI / 2; m.position.y = 0.01; scene.add(m); return m; };
        const r1 = ring(0.95, 1.0, 0xffd27a, 0.95), r2 = ring(0.62, 0.64, 0xffa94d, 0.85);
        const disc = new THREE.Mesh(new THREE.CircleGeometry(0.95, 64), glow(0xff8a4c, 0.3)); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.005; scene.add(disc);
        const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.98, 2.3, 48, 1, true), new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
          vertexShader: "varying float vY; void main(){ vY = (position.y + 1.15) / 2.3; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: "varying float vY; void main(){ gl_FragColor = vec4(1.0, 0.74, 0.4, pow(1.0 - vY, 1.6) * 0.2); }",
        }));
        cone.position.y = 1.15; scene.add(cone);
        const N = 70, pos = new Float32Array(N * 3), seed = Array.from({ length: N }, () => [Math.random() * Math.PI * 2, 0.2 + Math.random() * 0.75, Math.random()]);
        const pts = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xffe2a8, size: 0.035, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
        pts.geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3)); scene.add(pts);

        // it starts as a neon hologram; when it scrolls into view it sweeps once, head to toe, into the normal model
        let sweepAt = 0, done = false;
        const seen2 = new IntersectionObserver(([e]) => { if (e.isIntersecting) { sweepAt = performance.now() + 350; seen2.disconnect(); } }, { threshold: 0.55 });
        seen2.observe(el);
        // drag to spin the model; after you let go it turns back to face front
        let rot = 0, vel = 0, drag = false, lastPX = 0, rest = 0;
        const onDown = (e: PointerEvent) => { if ((e.target as HTMLElement).closest(".emote")) return; /* the stage captures the pointer to drag-spin, which would swallow the button click */ drag = true; lastPX = e.clientX; vel = 0; el.setPointerCapture(e.pointerId); el.classList.add("grab"); };
        const onDrag = (e: PointerEvent) => { if (!drag) return; const d = e.clientX - lastPX; lastPX = e.clientX; rot += d * 0.012; vel = d * 0.012 * 60; };
        const onUp = () => { drag = false; rest = 0; el.classList.remove("grab"); };
        el.addEventListener("pointerdown", onDown); el.addEventListener("pointermove", onDrag); el.addEventListener("pointerup", onUp); el.addEventListener("pointercancel", onUp);
        let mx = 0, vis = true, raf = 0, last = performance.now(), t = 0, sv = 0, lastSY = scrollY, greeted = false;
        let em: { kind: "wave" | "cheer"; t: number } | null = null; // the emote playing: waves hello once when first seen, then on the button
        emote.current = (kind) => { em = { kind, t: 0 }; };
        const onMove = (e: PointerEvent) => { mx = (e.clientX / innerWidth - 0.5) * 2; };
        addEventListener("pointermove", onMove, { passive: true });
        const vio = new IntersectionObserver(([e]) => { vis = e.isIntersecting; }); vio.observe(el);
        const fit = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
        const ro = new ResizeObserver(fit); ro.observe(el);
        el.appendChild(renderer.domElement); fit();
        const tick = (now: number) => {
          raf = requestAnimationFrame(tick);
          const dt = Math.min(0.05, (now - last) / 1000); last = now;
          if (!vis) return;
          t += dt; uT.value = t;
          who.update(dt);
          const q = sweepAt ? Math.min(1, Math.max(0, (now - sweepAt) / 1600)) : 0; uP.value = q * q * (3 - 2 * q); // one 1.6s ease-in-out sweep
          if (q >= 1 && !done) { done = true; for (const mat of seen) { mat.onBeforeCompile = () => {}; mat.transparent = false; mat.needsUpdate = true; } } // finished: strip the neon shader for good
          if (!drag) { rot += vel * dt; vel *= 0.93; rest += dt; if (rest > 1.2) { const home = Math.round(rot / (Math.PI * 2)) * Math.PI * 2; rot += (home - rot) * Math.min(1, dt * 2); } }
          // leans the way you scroll (by speed); waves hello the first time it is seen, and emotes on the button
          if (done && !greeted) { greeted = true; em = { kind: "wave", t: 0 }; }
          if (em) { em.t += dt; if (em.t >= 3) { who.pose?.({ chin: 0.3 }); em = null; } else who.pose?.({ chin: 0.3, wave: { blend: Math.min(1, em.t / 0.4, (3 - em.t) / 0.4), t: em.t, kind: em.kind === "cheer" ? "cheer" : undefined } }); }
          sv += ((scrollY - lastSY) * 0.02 - sv) * 0.12; lastSY = scrollY;
          group.rotation.y = Math.PI + rot + mx * 0.1 + Math.max(-0.45, Math.min(0.45, sv));
          r1.rotation.z = t * 0.25; r2.rotation.z = -t * 0.4;
          cone.material.opacity = 0.85 + Math.sin(t * 2) * 0.1;
          for (let i = 0; i < N; i++) { const [a, r, p] = seed[i], y = ((p + t * 0.12) % 1) * 2.1; pos[i * 3] = Math.cos(a + t * 0.2) * r; pos[i * 3 + 1] = y; pos[i * 3 + 2] = Math.sin(a + t * 0.2) * r; }
          pts.geometry.attributes.position.needsUpdate = true;
          renderer.render(scene, camera);
        };
        raf = requestAnimationFrame(tick);
        setLive(true);
        stop = () => { cancelAnimationFrame(raf); removeEventListener("pointermove", onMove); seen2.disconnect(); el.removeEventListener("pointerdown", onDown); el.removeEventListener("pointermove", onDrag); el.removeEventListener("pointerup", onUp); el.removeEventListener("pointercancel", onUp); vio.disconnect(); ro.disconnect(); renderer.dispose(); renderer.domElement.remove(); };
      } catch { /* no WebGL or the model failed: the still portrait stays */ }
    }
    return () => { cancelled = true; io.disconnect(); stop(); };
  }, []);

  return (
    <div className={`holo rv${live ? " live" : ""}`}>
      <div className="holo-col l">
        <div className="callout"><h4>Shrayash</h4><span>Maryland, USA · open to roles</span></div>
        <div className="callout"><p>4+ years of C#, 15+ games shipped and built, for phones, the web and the App Store.</p></div>
      </div>
      <div className="holo-stage" ref={stage}>
        <img className="holo-still" src="img/me-portrait.webp" alt="Painted portrait of Shrayash" />
        <div className="holo-base" aria-hidden="true" />
        {live && <button type="button" className="emote" onClick={() => { emote.current(next); setNext(next === "wave" ? "cheer" : "wave"); }}>{next === "wave" ? "Wave" : "Cheer"}</button>}
      </div>
      <div className="holo-col r">
        <div className="callout"><h4>Skills</h4><ul>{SKILLS.map((s) => <li key={s}>{s}</li>)}</ul></div>
      </div>
    </div>
  );
}
