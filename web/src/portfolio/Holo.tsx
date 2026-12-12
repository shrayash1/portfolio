import { useEffect, useRef, useState } from "react";
import { MOTION, TOUCH } from "../shared/motion";

const SKILLS = ["Unity and C#", "Game and level design", "UI/UX in Figma", "Vector art", "Team lead at 2 studios", "Multiplayer"];

/** The hologram: the avatar from The Journey on a glowing platform. The 3D code loads only when the section is near the screen; phones, no-WebGL and Motion-off keep the still portrait. */
export function Holo() {
  const stage = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const el = stage.current;
    if (!el || !MOTION.on || TOUCH) return;
    let cancelled = false, stop = () => {};
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); void start(); } }, { rootMargin: "400px" });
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
        scene.add(new THREE.HemisphereLight(0xdbe8ff, 0x35446e, 1.5));
        const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(1.5, 3, 4); scene.add(key);
        const fill = new THREE.DirectionalLight(0x8fb4ff, 0.8); fill.position.set(-3, 1, 2); scene.add(fill);

        // the avatar keeps its own look; hovering it lights it neon (rim + scan lines) and makes it wobble like jelly
        const uT = { value: 0 }, uH = { value: 0 }, uJ = { value: 0 };
        const who = await loadPlayer("me", () => {});
        if (cancelled) { renderer.dispose(); return; }
        const seen = new Set<import("three").Material>();
        who.root.traverse((o) => {
          const m = o as import("three").Mesh;
          if (!m.isMesh) return;
          m.frustumCulled = false;
          for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
            if (seen.has(mat)) continue; seen.add(mat);
            mat.onBeforeCompile = (sh) => {
              sh.uniforms.uT = uT; sh.uniforms.uH = uH; sh.uniforms.uJ = uJ;
              sh.vertexShader = "uniform float uT; uniform float uJ; varying float vWy;\n" + sh.vertexShader.replace("#include <begin_vertex>",
                "#include <begin_vertex>\ntransformed.x += sin(transformed.y * 5.0 + uT * 11.0) * 0.05 * uJ * (0.25 + transformed.y * 0.5);\n" +
                "transformed.z += cos(transformed.y * 4.0 + uT * 9.0) * 0.035 * uJ;\nvWy = (modelMatrix * vec4(transformed, 1.0)).y;");
              sh.fragmentShader = "uniform float uT; uniform float uH; varying float vWy;\n" + sh.fragmentShader.replace("#include <opaque_fragment>",
                "float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.2);\n" +
                "float scan = smoothstep(0.35, 0.7, fract(vWy * 34.0 - uT * 0.9));\n" +
                "float band = smoothstep(0.08, 0.0, abs(fract(uT * 0.3) * 2.1 - vWy));\n" +
                "outgoingLight = mix(outgoingLight, outgoingLight * 0.45 + vec3(0.3, 0.62, 1.0) * (0.35 + rim * 1.6 + scan * 0.4 + band * 1.2), uH);\n#include <opaque_fragment>");
            };
            mat.needsUpdate = true;
          }
        });
        who.play("idle");
        group.add(who.root);

        // platform: two rings, a soft disc, a light cone and rising specks
        const glow = (c: number, o: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        const ring = (r0: number, r1: number, c: number, o: number) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 72), glow(c, o)); m.rotation.x = -Math.PI / 2; m.position.y = 0.01; scene.add(m); return m; };
        const r1 = ring(0.95, 1.0, 0xffd27a, 0.95), r2 = ring(0.62, 0.64, 0x74b6ff, 0.9);
        const disc = new THREE.Mesh(new THREE.CircleGeometry(0.95, 64), glow(0x2a5cc0, 0.28)); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.005; scene.add(disc);
        const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.98, 2.3, 48, 1, true), new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
          vertexShader: "varying float vY; void main(){ vY = (position.y + 1.15) / 2.3; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          fragmentShader: "varying float vY; void main(){ gl_FragColor = vec4(0.42, 0.7, 1.0, pow(1.0 - vY, 1.6) * 0.22); }",
        }));
        cone.position.y = 1.15; scene.add(cone);
        const N = 70, pos = new Float32Array(N * 3), seed = Array.from({ length: N }, () => [Math.random() * Math.PI * 2, 0.2 + Math.random() * 0.75, Math.random()]);
        const pts = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xcfe4ff, size: 0.035, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
        pts.geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3)); scene.add(pts);

        let hov = 0, hovT = 0, jy = 0, jv = 0, jx = 0, jxv = 0, jk = 0, lastX = 0, lastY = 0;
        const onEnter = () => { hovT = 1; jv -= 7; };
        const onLeave = () => { hovT = 0; jv += 5; };
        const onHover = (e: PointerEvent) => { const d = Math.hypot(e.clientX - lastX, e.clientY - lastY); lastX = e.clientX; lastY = e.clientY; jv += Math.min(d, 60) * 0.05 * (Math.random() < 0.5 ? -1 : 1); jxv += (e.clientX - lastX || Math.sign(Math.random() - 0.5)) * 0.02; };
        el.addEventListener("pointerenter", onEnter); el.addEventListener("pointerleave", onLeave); el.addEventListener("pointermove", onHover, { passive: true });
        let mx = 0, vis = true, raf = 0, last = performance.now(), t = 0;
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
          hov += (hovT - hov) * Math.min(1, dt * 6); uH.value = hov;
          // jelly: damped springs on squash/stretch and sideways lean; the vertex wobble fades with them
          jv += (-jy * 140 - jv * 6) * dt; jy += jv * dt; jxv += (-jx * 120 - jxv * 5) * dt; jx += jxv * dt;
          jk = Math.min(1, Math.abs(jy) * 3 + Math.abs(jv) * 0.12); uJ.value += (jk * (hovT ? 1 : 0.7) - uJ.value) * Math.min(1, dt * 8);
          group.scale.set(1 - jy * 0.5, 1 + jy, 1 - jy * 0.5); group.rotation.z = jx * 0.25;
          group.rotation.y += (Math.PI + mx * 0.16 - group.rotation.y) * Math.min(1, dt * 3);
          r1.rotation.z = t * 0.25; r2.rotation.z = -t * 0.4;
          cone.material.opacity = 0.85 + Math.sin(t * 2) * 0.1;
          for (let i = 0; i < N; i++) { const [a, r, p] = seed[i], y = ((p + t * 0.12) % 1) * 2.1; pos[i * 3] = Math.cos(a + t * 0.2) * r; pos[i * 3 + 1] = y; pos[i * 3 + 2] = Math.sin(a + t * 0.2) * r; }
          pts.geometry.attributes.position.needsUpdate = true;
          renderer.render(scene, camera);
        };
        raf = requestAnimationFrame(tick);
        setLive(true);
        stop = () => { cancelAnimationFrame(raf); removeEventListener("pointermove", onMove); el.removeEventListener("pointerenter", onEnter); el.removeEventListener("pointerleave", onLeave); el.removeEventListener("pointermove", onHover); vio.disconnect(); ro.disconnect(); renderer.dispose(); renderer.domElement.remove(); };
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
      </div>
      <div className="holo-col r">
        <div className="callout"><h4>Skills</h4><ul>{SKILLS.map((s) => <li key={s}>{s}</li>)}</ul></div>
      </div>
    </div>
  );
}
