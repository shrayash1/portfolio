// The signature 3D piece: a pagoda in dark metal and glass, tied down with strings of prayer flags, that comes apart and goes back
// together. Loaded only when the visitor gets near it (Idea.tsx); it stops drawing whenever it is off screen.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { apart } from "./apart";

const FOV = 30, TALL = 8.57, DIST = TALL / 2 / Math.tan((FOV * Math.PI) / 360); // world height that fills the picture
const FLAGS = ["#2a6fd6", "#f5f1e6", "#e03a40", "#35a852", "#f7c62f"];
type Part = { o: THREE.Object3D; home: THREE.Vector3; away: THREE.Vector3; turn: THREE.Vector3; wait: number };

/** One of a roof's four sides: a straight Newari slope from a out to b, its corners barely lifted, with raised rows of tile that catch the light. */
function roofSide(a: number, b: number, h: number) {
  const nu = 56, nv = 8, pos: number[] = [], idx: number[] = [];
  const at = (u: number, v: number) => {
    const w = a + (b - a) * v;
    return [u * w, h * (1 - v) ** 1.1 + b * 0.045 * Math.abs(u) ** 9 * v * v + 0.022 * Math.max(0, Math.cos(u * w * 24)) ** 4, w];
  };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...at((i / nu) * 2 - 1, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = j * (nu + 1) + i, q = p + nu + 1; idx.push(p, q, p + 1, q, q + 1, p + 1); }
  const roof = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)).setIndex(idx);
  roof.computeVertexNormals();
  const eave = new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => new THREE.Vector3(...at(i / 12 - 1, 1))));
  const gold = [new THREE.TubeGeometry(eave, 32, 0.028, 5)];
  for (const x of [-0.86, -0.43, 0, 0.43, 0.86]) gold.push(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(x * a, -0.42, a * 0.95), new THREE.Vector3(x * b * 0.8, h * 0.3, a + (b - a) * 0.7)), 1, 0.022, 5));
  return [roof, mergeGeometries(gold)];
}

/** What the metal reflects: the site's dusk, navy above, magenta and orange at the horizon, with two soft lamps. */
function dusk(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene(), ball = new THREE.SphereGeometry(10, 24, 24), c = new THREE.Color(), col: number[] = [];
  const stops: [number, string][] = [[-1, "#06050c"], [-0.15, "#2a0f1c"], [0, "#ff8a3c"], [0.12, "#c23c78"], [0.4, "#2a3f8c"], [1, "#0a0a2a"]];
  for (let i = 0; i < ball.attributes.position.count; i++) {
    const y = ball.attributes.position.getY(i) / 10, k = Math.max(1, stops.findIndex((s) => s[0] >= y)), [a, b] = [stops[k - 1], stops[k]];
    c.set(a[1]).lerp(new THREE.Color(b[1]), (y - a[0]) / (b[0] - a[0])); col.push(c.r, c.g, c.b);
  }
  ball.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  scene.add(new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  for (const [x, y, z, w, tint, power] of [[-7, 4, 5, 3, "#ffd9a8", 9], [7, 2, 3, 2, "#ff6fa8", 5], [1, 7, -6, 4, "#8fa8ff", 2.2]] as const) {
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 1.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide }));
    lamp.position.set(x, y, z); lamp.lookAt(0, 0, 0); scene.add(lamp);
  }
  const pmrem = new THREE.PMREMGenerator(renderer), map = pmrem.fromScene(scene, 0.03).texture;
  pmrem.dispose();
  scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); o.material.dispose(); } });
  return map;
}

function softDot() {
  const c = document.createElement("canvas"), g = c.getContext("2d")!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  c.width = c.height = 64;
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,255,.45)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export type Pagoda = { set(apart: boolean): void; stop(): void };

/** Starts the scene in `canvas`. Throws if there is no usable GPU; calls `lost` if the GPU goes away later. */
export function pagoda(canvas: HTMLCanvasElement, box: HTMLElement, lost: () => void): Pagoda {
  const phone = matchMedia("(pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, failIfMajorPerformanceCaveat: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  let dpr = Math.min(devicePixelRatio, phone ? 1.5 : 1.75);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 1, 60), rig = new THREE.Group(), tower = new THREE.Group();
  scene.environment = dusk(renderer);
  scene.add(rig); rig.add(tower);
  const key = new THREE.DirectionalLight("#ffc48a", 2.2), rim = new THREE.DirectionalLight("#ff5f9e", 1.6);
  key.position.set(-5, 6, 7); rim.position.set(6, 2, -5); scene.add(key, rim);

  const clay = new THREE.MeshStandardMaterial({ color: "#c4583a", metalness: 0.75, roughness: 0.36, side: THREE.DoubleSide });
  const gilt = new THREE.MeshStandardMaterial({ color: "#e0983c", metalness: 1, roughness: 0.3, side: THREE.DoubleSide });
  const brick = new THREE.MeshStandardMaterial({ color: "#7d4a45", metalness: 0.6, roughness: 0.45 });
  const gold = new THREE.MeshStandardMaterial({ color: "#ffb54d", metalness: 1, roughness: 0.22, emissive: "#6b2f05", emissiveIntensity: 0.5 });
  const glass = new THREE.MeshPhysicalMaterial({ color: "#ffd9b0", metalness: 0, roughness: 0.06, transparent: true, opacity: 0.26, iridescence: 1, iridescenceIOR: 1.6, depthWrite: false, side: THREE.DoubleSide });
  const dot = softDot(), parts: Part[] = [];
  const add = (o: THREE.Object3D, home: number[], away: number[], turn: number[], wait: number) => {
    const p = { o, home: new THREE.Vector3(...home), away: new THREE.Vector3(...away), turn: new THREE.Vector3(...turn), wait };
    tower.add(o); parts.push(p); return p;
  };
  const glow = (size: number, color: string, opacity: number) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.setScalar(size); return s;
  };

  // three steps, then three storeys: a glass room with a light in it, under a roof of four separate sides
  [2.05, 1.72, 1.4].forEach((w, i) => {
    const step = new THREE.Mesh(new THREE.BoxGeometry(w * 2, 0.15, w * 2), brick), y = -2.62 + i * 0.17;
    step.add(new THREE.LineSegments(new THREE.EdgesGeometry(step.geometry), new THREE.LineBasicMaterial({ color: "#ff9d4d", transparent: true, opacity: 0.55 })));
    add(step, [0, y, 0], [0, -0.55 + i * 0.28, 0], [0, 0.5 - i * 0.35, 0], 0.1 * i);
  });
  let y = -2.2;
  [[0.92, 0.95, 2.02, 0.72], [0.62, 0.78, 1.42, 0.6], [0.36, 0.62, 0.92, 0.62]].forEach(([room, high, eave, rise], t) => {
    const cell = new THREE.Mesh(new THREE.BoxGeometry(room * 2, high, room * 2), glass);
    cell.add(new THREE.LineSegments(new THREE.EdgesGeometry(cell.geometry), new THREE.LineBasicMaterial({ color: "#ffc27a" })));
    const heart = new THREE.Mesh(new THREE.OctahedronGeometry(room * 0.42), new THREE.MeshBasicMaterial({ color: "#ffd793" }));
    cell.add(heart, glow(room * 4.6, "#ff9a45", 0.75));
    add(cell, [0, y + high / 2, 0], [0, 0.35 + t * 0.45, 0], [0, 0.8, 0], 0.15 + t * 0.12);
    y += high;
    const [side, trim] = roofSide(room * 0.5, eave, rise);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2, wing = new THREE.Group(), out = 1.5 + 0.35 * t;
      wing.rotation.order = "YXZ";
      wing.add(new THREE.Mesh(side, t === 2 ? gilt : clay), new THREE.Mesh(trim, gold)); wing.userData.a = a;
      add(wing, [0, y, 0], [Math.sin(a) * out, 0.35 + t * 0.55 + (k % 2) * 0.35, Math.cos(a) * out], [0.5 + 0.2 * (k % 3), a, 0.25 * (k % 2 ? 1 : -1)], 0.1 + 0.08 * k + 0.1 * t);
    }
    y += rise * 0.62;
  });
  const spire = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.2, 0], [0.2, 0.05], [0.09, 0.1], [0.17, 0.2], [0.15, 0.3], [0.06, 0.38], [0.1, 0.46], [0.05, 0.54], [0.025, 0.66], [0, 0.95]].map(([a, b]) => new THREE.Vector2(a, b)), 20), gold);
  add(spire, [0, y + 0.1, 0], [0, 1.35, 0], [0, 2, 0], 0.35);
  const top = y + 0.75;

  // strings of prayer flags from the spire to the ground: the connected system
  const STR = 6, PER = phone ? 7 : 9, N = STR * PER, tile = new THREE.PlaneGeometry(0.17, 0.2);
  const flags = new THREE.InstancedMesh(tile, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.55, metalness: 0.1, emissive: "#ffffff", emissiveIntensity: 0.06 }), N);
  flags.frustumCulled = false;
  const home: THREE.Vector3[] = [], away: THREE.Vector3[] = [], joints = new Float32Array(STR * (PER + 1) * 6), color = new THREE.Color();
  for (let s = 0; s < STR; s++) for (let i = 0; i < PER; i++) {
    const a = (s / STR) * Math.PI * 2 + 0.35, t = (i + 1) / PER, r = 3.5 * t, n = s * PER + i;
    home.push(new THREE.Vector3(Math.sin(a) * r, top + (-2.55 - top) * t - 1.5 * t * (1 - t), Math.cos(a) * r));
    const b = a + t * 1.9, far = 1.4 + 2.5 * Math.sin(Math.PI * (0.18 + 0.7 * t)); // apart, each string winds round the tower
    away.push(new THREE.Vector3(Math.sin(b) * far, 3.3 - 6.2 * t, Math.cos(b) * far));
    flags.setColorAt(n, color.set(FLAGS[i % 5]));
  }
  const threads = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(joints, 3)), new THREE.LineBasicMaterial({ color: "#ffd9ac", transparent: true, opacity: 0.42 }));
  threads.frustumCulled = false; tower.add(flags, threads);

  const dust = new Float32Array((phone ? 90 : 220) * 3);
  for (let i = 0; i < dust.length; i += 3) { const a = i * 0.8, r = 2 + ((i * 7.31) % 7); dust[i] = Math.sin(a) * r; dust[i + 1] = ((i * 3.77) % 9) - 4.5; dust[i + 2] = Math.cos(a) * r - 1; }
  const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(dust, 3)), new THREE.PointsMaterial({ map: dot, color: "#ffc98a", size: 0.11, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  rig.add(motes);

  // --- movement
  const stop = new AbortController(), opt = { signal: stop.signal, passive: true };
  let want = false, e = 1, scrolled = 1, spin = 0.62, push = 0, mx = 0, my = 0, tx = 0, ty = 0, raf = 0, last = 0, clock = 0, seen = false, slow = 0, frames = 0, spread = 1, grab: number | null = null;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), from = new THREE.Vector3(), peak = new THREE.Vector3();

  const pose = () => {
    for (const c of parts) {
      const k = apart(e, c.wait), a = c.o.userData.a ?? 0;
      c.o.position.copy(c.home).addScaledVector(c.away, k * spread);
      if (c.o.userData.a === undefined) c.o.rotation.set(c.turn.x * k, c.turn.y * k, c.turn.z * k); else c.o.rotation.set(c.turn.x * k, a, c.turn.z * k);
    }
    peak.copy(spire.position); peak.y += 0.65;
    let j = 0;
    for (let s = 0; s < STR; s++) {
      from.copy(peak);
      for (let i = 0; i < PER; i++) {
        const n = s * PER + i, k = apart(e, 0.4 * (i / PER)), sway = Math.sin(clock * 1.4 + n * 0.9);
        p.copy(home[n]).lerp(away[n], k * (spread < 1 ? 0.8 : 1)); p.y += sway * (0.03 + 0.06 * k);
        from.toArray(joints, j); p.toArray(joints, j + 3); j += 6; from.copy(p);
        eu.set(0.25 * sway + k * n, (s / STR) * Math.PI * 2 + 0.35 + Math.PI / 2 + k * n * 0.7, 0.1 * sway);
        p.y -= 0.1; flags.setMatrixAt(n, m.compose(p, q.setFromEuler(eu), one));
      }
    }
    flags.instanceMatrix.needsUpdate = true; threads.geometry.attributes.position.needsUpdate = true;
  };
  const draw = () => { pose(); tower.rotation.y = spin; rig.rotation.set(0.1 + my * 0.12, mx * 0.28, 0); motes.rotation.y = -clock * 0.02 - mx * 0.15; renderer.render(scene, camera); };

  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000), ease = 1 - Math.exp(-dt * 4);
    // a machine that can't keep up gets a softer picture, not a slower page
    if (last && now - last < 200 && ++frames > 20) { slow += now - last; if (frames === 80) { if (slow / 60 > 24 && dpr > 0.75) { dpr = Math.max(0.75, dpr - 0.5); size(); } frames = 0; slow = 0; } }
    last = now; clock += dt;
    e += ((want ? 1 : scrolled) - e) * (1 - Math.exp(-dt * 3.2));
    mx += (tx - mx) * ease; my += (ty - my) * ease;
    if (grab === null) { push *= Math.exp(-dt * 2.2); spin += (0.12 + push) * dt; }
    draw();
  };
  const run = () => { const go = seen && !document.hidden; if (go && !raf) { last = 0; frames = 0; slow = 0; raf = requestAnimationFrame(tick); } else if (!go) { cancelAnimationFrame(raf); raf = 0; } };

  const size = () => {
    const w = box.clientWidth, h = box.clientHeight, wide = w > h;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // wide: the picture is TALL world units high, the tower right of centre. upright: 6.3 across and at least 10.7 tall, the tower near the top, its parts kept closer so they stay off the text
    camera.position.z = wide ? DIST : (Math.max(6.3 / camera.aspect, 10.7) / TALL) * DIST;
    spread = wide ? 1 : 0.55;
    const high = (TALL * camera.position.z) / DIST;
    rig.position.set(wide ? high * camera.aspect * 0.2 : 0, wide ? 0 : high / 2 - 4.1, 0);
    camera.updateProjectionMatrix(); draw();
  };
  const onScroll = () => { const r = box.getBoundingClientRect(); scrolled = Math.min(1, Math.max(0, (r.top / innerHeight - 0.12) / 0.7)); };
  addEventListener("scroll", onScroll, opt);
  document.addEventListener("visibilitychange", run, opt);
  box.addEventListener("pointermove", (ev) => {
    if (ev.pointerType === "mouse") { const r = box.getBoundingClientRect(); tx = ((ev.clientX - r.left) / r.width) * 2 - 1; ty = ((ev.clientY - r.top) / r.height) * 2 - 1; }
    if (grab !== null) { const d = (ev.clientX - grab) * 0.008; spin += d; push = push * 0.6 + d * 24; grab = ev.clientX; }
  }, opt);
  box.addEventListener("pointerleave", () => { tx = ty = 0; }, opt);
  canvas.addEventListener("pointerdown", (ev) => { grab = ev.clientX; push = 0; canvas.setPointerCapture(ev.pointerId); }, opt);
  for (const n of ["pointerup", "pointercancel"] as const) canvas.addEventListener(n, () => { grab = null; push = Math.max(-6, Math.min(6, push)); }, opt);
  canvas.addEventListener("webglcontextlost", () => { end(); lost(); }, opt);
  const ro = new ResizeObserver(size), io = new IntersectionObserver(([en]) => { seen = en.isIntersecting; run(); });
  onScroll(); e = scrolled; size(); ro.observe(box); io.observe(box);

  if (import.meta.env.DEV) Object.assign(window, { pagodaDev: { info: () => ({ ...renderer.info.render, dpr, e, running: !!raf }),
    // milliseconds per picture, GPU included: reading a pixel back waits for the drawing to finish
    cost: (n = 120) => { const gl = renderer.getContext(), px = new Uint8Array(4), t = performance.now(); for (let i = 0; i < n; i++) { spin += 0.01; draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t) / n; },
    // the still picture (public/img/idea-pagoda.webp) is one square frame of the finished tower
    still: () => { const x = rig.position.clone(); renderer.setPixelRatio(1); renderer.setSize(1200, 1200, false); camera.aspect = 1; camera.position.z = DIST; camera.updateProjectionMatrix(); rig.position.set(0, 0, 0); e = 0; spin = 0.62; mx = my = 0; draw(); const url = canvas.toDataURL("image/png"); rig.position.copy(x); size(); return url; } } });

  function end() {
    stop.abort(); cancelAnimationFrame(raf); raf = 0; seen = false; ro.disconnect(); io.disconnect();
    scene.environment?.dispose(); dot.dispose();
    scene.traverse((o) => { if ("geometry" in o) (o.geometry as THREE.BufferGeometry).dispose(); if ("material" in o) (o.material as THREE.Material).dispose(); });
    renderer.dispose();
  }
  return { set: (a) => { want = a; }, stop: end };
}
