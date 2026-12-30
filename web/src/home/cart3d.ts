// The four cartridges as one 3D model (cart.sculta, built with Sculta into img/cart.glb). The buttons on the drum stay in charge:
// turning, tilting, dragging and inserting all move them, and every frame the models take over their place, angle and shade.
import * as THREE from "three";

const FLIP = new THREE.Matrix4().makeScale(1, -1, 1); // CSS counts y downwards
const cssMatrix = (el: Element, out: THREE.Matrix4) => out.fromArray(new DOMMatrix(getComputedStyle(el).transform).toFloat64Array());
// where the light comes from, and its colour, in each of the page's four lights
const LIGHT: Record<string, [sky: string, sun: string, x: number, power: number]> = {
  sunset: ["#ffb98a", "#ffc46a", 0.7, 6], night: ["#8fa4ff", "#dfe0ff", 0.9, 4.5], dawn: ["#d9b4ff", "#ffc09a", 0.7, 5], day: ["#b9e2ff", "#fff0b8", 0.9, 5.5],
};

/** Reads our own small GLB (positions, normals, 16-bit indices; no extensions). */
async function parts(url: string) {
  const buf = await (await fetch(url)).arrayBuffer(), n = new DataView(buf).getUint32(12, true);
  const j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n)));
  const read = (i: number, T: typeof Float32Array | typeof Uint16Array, k: number) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView];
    return new T(buf.slice(28 + n + (v.byteOffset ?? 0) + (a.byteOffset ?? 0)), 0, a.count * k);
  };
  return Object.fromEntries(j.meshes.map((m: { name: string; primitives: { attributes: Record<string, number>; indices: number }[] }) => {
    const p = m.primitives[0], g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(read(p.attributes.POSITION, Float32Array, 3), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(read(p.attributes.NORMAL, Float32Array, 3), 3));
    g.setIndex(new THREE.BufferAttribute(read(p.indices, Uint16Array, 1), 1));
    return [m.name, g.scale(10, 10, 10)]; // the model is drawn 1 unit to 10px
  })) as Record<string, THREE.BufferGeometry>;
}

/** The printed label, painted from what the button's own label shows. */
async function label(cart: HTMLElement) {
  const el = cart.querySelector<HTMLElement>(".label")!, strip = el.querySelector<HTMLElement>(".strip")!, art = el.querySelector<HTMLElement>(".art")!;
  const k = 4, w = el.offsetWidth, h = el.offsetHeight, c = Object.assign(document.createElement("canvas"), { width: w * k, height: h * k }), x = c.getContext("2d")!;
  x.scale(k, k); x.fillStyle = art.classList.contains("collage") ? "#17463f" : "#12151c"; x.fillRect(0, 0, w, h);
  if (art.classList.contains("career")) { // four studios and schools as tiles, and the next one still open
    const sky = x.createLinearGradient(0, 0, w * 0.4, h); sky.addColorStop(0, "#2d4fd6"); sky.addColorStop(1, "#111a3e"); x.fillStyle = sky; x.fillRect(0, 0, w, h);
    x.textAlign = "center"; x.textBaseline = "middle";
    for (const t of art.querySelectorAll<HTMLElement>("i")) {
      const { offsetLeft: l, offsetTop: y, offsetWidth: W, offsetHeight: H } = t, css = getComputedStyle(t);
      x.beginPath(); x.roundRect(l, y, W, H, 8);
      if (t.classList.contains("add")) { x.setLineDash([3, 3]); x.lineWidth = 1.5; x.strokeStyle = "#fff9"; x.stroke(); x.setLineDash([]); } else { x.fillStyle = css.backgroundColor; x.fill(); }
      x.fillStyle = "#fff"; x.font = css.font; x.fillText(t.textContent!, l + W / 2, y + H / 2 + 0.5);
    }
    x.textAlign = "left";
  }
  for (const img of art.querySelectorAll("img")) {
    await img.decode().catch(() => {});
    const { offsetLeft: l, offsetTop: t, offsetWidth: W, offsetHeight: H, naturalWidth: nw, naturalHeight: nh } = img;
    if (!nw) continue;
    const s = Math.max(W / nw, H / nh), [px, py] = getComputedStyle(img).objectPosition.split(" ").map((v) => parseFloat(v) / 100);
    x.drawImage(img, (nw - W / s) * px, (nh - H / s) * py, W / s, H / s, l, t, W, H);
  }
  const top = strip.offsetTop, [name, tag] = [strip.firstChild!.textContent!.trim(), strip.querySelector("em")!];
  x.fillStyle = "#f2efe6"; x.fillRect(0, top, w, h - top); x.textBaseline = "middle";
  x.fillStyle = "#15171d"; x.font = getComputedStyle(strip).font; x.fillText(name, 8, top + (h - top) / 2 + 0.5);
  if (tag.offsetWidth) { x.fillStyle = "#8a3d2a"; x.font = getComputedStyle(tag).font; x.textAlign = "right"; x.fillText(tag.textContent!, w - 8, top + (h - top) / 2 + 0.5); }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return map;
}

/** A small studio for the plastic and the gold to mirror: a soft window above, a strip on each side. */
function studio(gl: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(gl);
  s.background = new THREE.Color("#1b1d2b");
  const lamp = (x: number, y: number, z: number, w: number, h: number, v: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v, v), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  lamp(-3, 6, 4, 7, 3, 7); lamp(7, 1, 1, 1.4, 6, 6); lamp(-7, 0, 0, 1, 6, 3); lamp(-5, 2.6, 7, 4.4, 1.5, 5); lamp(0.6, -1.9, 8, 9, 2.2, 3.2);
  const env = pm.fromScene(s, 0.03).texture;
  pm.dispose();
  return env;
}

export async function cartridges(drum: HTMLElement, stage: HTMLElement) {
  const carts = [...drum.querySelectorAll<HTMLElement>(".cart")], seats = carts.map((c) => c.parentElement!);
  const [geo] = await Promise.all([parts("img/cart.glb"), document.fonts.ready]), maps = await Promise.all(carts.map(label));
  const gl = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" }), canvas = gl.domElement;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(), env = studio(gl);
  scene.environment = env;
  canvas.setAttribute("aria-hidden", "true");
  const key = new THREE.DirectionalLight("#fff", 1.9), sun = new THREE.DirectionalLight("#fff", 3), sky = new THREE.HemisphereLight("#fff", "#1a1530", 0.9);
  key.position.set(-500, 700, 1100); scene.add(key, sun, sky);

  const face = new THREE.PlaneGeometry(144, 126).translate(0, 7, 7.9); // in the model's label recess
  const models = maps.map((map) => {
    const mats = [
      new THREE.MeshPhysicalMaterial({ color: "#23262d", roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
      new THREE.MeshStandardMaterial({ color: "#e2b453", metalness: 1, roughness: 0.28 }),
      new THREE.MeshStandardMaterial({ color: "#8f97a6", metalness: 1, roughness: 0.35 }),
      new THREE.MeshPhysicalMaterial({ map, roughness: 0.6, clearcoat: 0.5, clearcoatRoughness: 0.25, emissive: "#fff", emissiveMap: map, emissiveIntensity: 0.3, envMapIntensity: 0.6 }),
    ];
    const g = new THREE.Group();
    [geo.shell, geo.pins, geo.screw, face].forEach((q, i) => g.add(new THREE.Mesh(q, mats[i])));
    g.matrixAutoUpdate = false; scene.add(g);
    return { g, mats, base: mats.map((m) => m.color.clone()) };
  });

  let raf = 0, still = 0, seen = "", box = "";
  const S = new THREE.Matrix4(), C = new THREE.Matrix4();
  const size = () => { // the canvas reaches past the drum, down to the foot of the stage, so a cartridge can go into the console
    const w = drum.offsetWidth, h = drum.offsetHeight, pad = 60, H = stage.offsetHeight - drum.offsetTop + pad, p = parseFloat(getComputedStyle(drum).perspective), now = `${w} ${h} ${H}`;
    if (now === box) return; box = now;
    Object.assign(canvas.style, { left: `${-pad}px`, top: `${-pad}px` });
    gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(w + pad * 2, H);
    const near = 100, k = near / p; // the same eye as the page's own perspective, looking at the middle of the drum
    cam.projectionMatrix.makePerspective((-w / 2 - pad) * k, (w / 2 + pad) * k, (h / 2 + pad) * k, (h / 2 + pad - H) * k, near, p * 2);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.position.z = p;
  };
  const frame = () => {
    raf = 0; size();
    const [skyC, sunC, x, power] = LIGHT[stage.dataset.light ?? "sunset"] ?? LIGHT.sunset;
    sky.color.set(skyC); sun.color.set(sunC); sun.intensity = power; sun.position.set((x - 0.35) * 1600, 380, 60);
    let now = stage.dataset.light + box;
    models.forEach(({ g, mats, base }, i) => {
      const seat = cssMatrix(seats[i], S), cart = cssMatrix(carts[i], C), css = carts[i].style, fade = Number(css.getPropertyValue("--fade") || 1), dim = 1 - Number(css.getPropertyValue("--dim") || 0) * 0.75;
      g.matrix.copy(FLIP).multiply(seat).multiply(cart).multiply(FLIP).scale(E2.setScalar(carts[i].offsetWidth / 168));
      g.visible = seats[i].style.visibility !== "hidden" && fade > 0.01;
      mats.forEach((m, k) => { m.color.copy(base[k]).multiplyScalar(dim); m.opacity = fade; m.transparent = fade < 1; });
      (mats[3] as THREE.MeshPhysicalMaterial).emissiveIntensity = 0.3 * dim;
      now += g.matrix.elements.map((v) => v.toFixed(2)).join() + fade + dim;
    });
    if (now !== seen) { gl.render(scene, cam); seen = now; still = 0; } else still++;
    if (still < 4) raf = requestAnimationFrame(frame); // nothing moved for four frames: rest until something does
  };
  const E2 = new THREE.Vector3();
  const wake = () => { still = 0; raf ||= requestAnimationFrame(frame); };
  const watch = new MutationObserver(wake), room = new ResizeObserver(wake);
  for (const el of [...seats, ...carts]) watch.observe(el, { attributes: true, attributeFilter: ["style", "class"] });
  watch.observe(stage, { attributes: true, attributeFilter: ["data-light"] }); room.observe(stage);
  drum.addEventListener("transitionrun", wake); addEventListener("pageshow", wake);
  const lost = () => drum.classList.remove("gl"); // the drawn cartridges take over again
  canvas.addEventListener("webglcontextlost", lost);
  drum.append(canvas); frame(); drum.classList.add("gl");
  return () => {
    cancelAnimationFrame(raf); watch.disconnect(); room.disconnect(); drum.removeEventListener("transitionrun", wake); removeEventListener("pageshow", wake);
    lost(); canvas.remove(); env.dispose(); [...Object.values(geo), face].forEach((q) => q.dispose()); models.forEach((m, i) => { m.mats.forEach((q) => q.dispose()); maps[i].dispose(); }); gl.dispose();
  };
}
