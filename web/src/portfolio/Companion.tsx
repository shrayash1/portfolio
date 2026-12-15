import { useEffect, useRef } from "react";
import type { PoseWant } from "../world/engine/characters";

const S = 120; // screen px per metre of avatar
const SEAT = 0.5; // metres from the sitting clip's root up to the seat
const FOOT = 40; // px kept clear of the viewport bottom when the spot is off screen

/** The avatar from The Journey, on a fixed layer above the page: it sits on the About title and waves, then follows you down and
 *  does something at each stop. Stops are `.spot` elements with data-act (sit-wave, talk, present, sit, bye). Desktop only. */
export function Companion() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let cancelled = false, stop = () => {};
    (window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 800)))(() => void start());

    async function start() {
      try {
        const [THREE, { loadAvatarActor }] = await Promise.all([import("three"), import("../world/engine/characters")]);
        if (cancelled || !el) return;
        // both are clones (loadPlayer shares one model per era, and the About hologram already uses it)
        const [stand, sit] = await Promise.all([loadAvatarActor("college", "journey/clips/sitting-idle.glb"), loadAvatarActor("college", "journey/clips/sitting-idle.glb")]);
        if (cancelled) return;
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
        renderer.domElement.setAttribute("aria-hidden", "true");
        const scene = new THREE.Scene();
        const cam = new THREE.OrthographicCamera(0, 1, 1, 0, -2000, 2000); cam.position.z = 500;
        scene.add(new THREE.HemisphereLight(0xfff0dc, 0x6a3a4a, 1.7));
        const key = new THREE.DirectionalLight(0xfff3dd, 2.2); key.position.set(1.5, 3, 4); scene.add(key);
        const fill = new THREE.DirectionalLight(0xff9a6b, 0.8); fill.position.set(-3, 1, 2); scene.add(fill);
        const rig = new THREE.Group(); rig.scale.setScalar(S); scene.add(rig);
        for (const c of [stand, sit]) { c.root.traverse((o) => { o.frustumCulled = false; }); rig.add(c.root); }
        sit.root.visible = false;
        el.appendChild(renderer.domElement);
        const fit = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.right = w; cam.top = h; cam.updateProjectionMatrix(); };
        fit(); addEventListener("resize", fit);

        let x = innerWidth / 2, y = -200, shown = false, face = Math.PI, last = performance.now(), act = "", arrived = 0, raf = 0;
        let vis = !document.hidden;
        const onVis = () => { vis = !document.hidden; last = performance.now(); };
        document.addEventListener("visibilitychange", onVis);
        const tick = (now: number) => {
          raf = requestAnimationFrame(tick);
          const dt = Math.min(0.05, (now - last) / 1000); last = now;
          if (!vis) return;
          // the stop nearest the middle of the screen
          const mid = innerHeight * 0.55;
          let best: HTMLElement | null = null, bd = 1e9;
          for (const s of document.querySelectorAll<HTMLElement>(".spot[data-act]")) { const d = Math.abs(s.getBoundingClientRect().top - mid); if (d < bd) { bd = d; best = s; } }
          if (!best) return;
          // not before About: hidden above it, and it appears seated on the About title the first time that stop is in view
          const ab = document.querySelector<HTMLElement>(".spot[data-act=sit-wave]")?.getBoundingClientRect();
          if (!ab || ab.top > innerHeight * 0.8) { shown = false; el!.style.opacity = "0"; return; }
          if (!shown) { shown = true; x = Math.min(innerWidth - 150, Math.max(140, ab.left)); y = Math.min(innerHeight - FOOT, Math.max(300, ab.top)); el!.style.opacity = "1"; }
          const b = best.getBoundingClientRect(), a = best.dataset.act ?? "";
          const sits = a === "sit" || a === "sit-wave";
          const onScreen = b.top > (sits ? 230 : 300) && b.top < innerHeight - FOOT;
          const tx = Math.min(innerWidth - 150, Math.max(140, b.left)), ty = Math.min(innerHeight - FOOT, Math.max(300, b.top)); // feet kept low enough that the head clears the nav, and right of the social rail
          const dx = tx - x, dy = ty - y, dist = Math.hypot(dx, dy);
          if (dist > 900) { x = tx - (dx / dist) * 700; y = ty - (dy / dist) * 700; } // far away: it has been walking all along, pick it up closer
          const speed = Math.min(300, dist * 3); // px/s: a walking pace, never a jog
          const moving = dist > 14;
          if (moving) { const k = Math.min(1, (speed * dt) / dist); x += dx * k; y += dy * k; arrived = 0; } else arrived += dt;
          const settled = !moving && onScreen, seated = settled && sits;
          // who is visible: the sitting copy only while seated
          if (sit.root.visible !== seated) { sit.root.visible = seated; stand.root.visible = !seated; }
          const who = seated ? sit : stand;
          const pose = (k: PoseWant) => who.pose?.({ ...k, chin: 0.45 }); // chin up: the clips leave the head hanging forward
          if (!seated) { if (settled && a === "talk") stand.play("talk"); else stand.setMotion(moving ? speed / S : 0); }
          // facing: a three-quarter turn toward the way it walks, the front when it stops
          const want = moving && Math.abs(dx) > 40 ? Math.PI + Math.sign(dx) * 0.9 : Math.PI;
          face += (want - face) * Math.min(1, dt * 8);
          rig.rotation.y = 0; for (const c of [stand, sit]) c.root.rotation.y = face;
          // pose for this stop once it has arrived
          if (settled && a !== act) { act = a; arrived = 0; } else if (!settled) act = "";
          const t = arrived;
          if (settled && (a === "sit-wave" || a === "bye" || a === "hero") && t < 3.2) pose({ wave: { blend: Math.min(1, t / 0.4, (3.2 - t) / 0.4), t } });
          else if (settled && (a === "present" || a === "cheer") && t > 0.2) pose({ wave: { blend: Math.min(1, (t - 0.2) / 0.5), t, kind: a === "cheer" ? "cheer" : "raise" } });
          else pose({});
          // world position: pixels, y up; seated, the root sits a seat-height below the spot
          const wy = innerHeight - y - (seated ? SEAT * S : 0);
          rig.position.set(x, wy, 0);
          who.update(dt);
          renderer.render(scene, cam);
        };
        raf = requestAnimationFrame(tick);
        stop = () => { cancelAnimationFrame(raf); removeEventListener("resize", fit); document.removeEventListener("visibilitychange", onVis); renderer.dispose(); renderer.domElement.remove(); };
      } catch { /* no WebGL or the model failed: the page works without it */ }
    }
    return () => { cancelled = true; stop(); };
  }, []);
  return <div className="companion" ref={host} aria-hidden="true" />;
}
