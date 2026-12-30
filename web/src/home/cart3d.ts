// The four cartridges as one 3D model (cart.sculta, built with Sculta into img/cart.glb). The buttons on the drum stay in charge:
// turning, tilting, dragging and inserting all move them, and every frame the models take over their place, angle and shade.
import * as THREE from "three";

const FLIP = new THREE.Matrix4().makeScale(1, -1, 1); // CSS counts y downwards
const cssMatrix = (el: Element, out: THREE.Matrix4) => out.fromArray(new DOMMatrix(getComputedStyle(el).transform).toFloat64Array());
// the page's four lights: colour of the sky and of the sun or moon, where that stands, how strong it is, and how bright the studio around is
const LIGHT: Record<string, { sky: string; sun: string; at: [number, number, number]; power: number; room: number }> = {
  sunset: { sky: "#ff9a6a", sun: "#ffb04a", at: [420, 620, 760], power: 3.6, room: 0.5 }, night: { sky: "#5f78e8", sun: "#b9c6ff", at: [760, 700, 620], power: 2.2, room: 0.32 },
  dawn: { sky: "#c79bff", sun: "#ffb48c", at: [-560, 520, 760], power: 3, room: 0.44 }, day: { sky: "#a9dcff", sun: "#fff2cf", at: [620, 900, 760], power: 3.8, room: 0.6 },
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

/** The shell's grain: fine noise like moulded plastic, with a few faint scratches from being used. */
function grain() {
  const n = 256, c = Object.assign(document.createElement("canvas"), { width: n, height: n }), x = c.getContext("2d")!, d = x.createImageData(n, n);
  let r = 7;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 118 + rnd() * 74; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0); x.lineWidth = 0.7;
  for (let i = 0; i < 26; i++) { const a = rnd() * n, b = rnd() * n; x.strokeStyle = `rgb(${rnd() < 0.5 ? "60 60 60" : "230 230 230"} / .5)`; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (rnd() - 0.5) * 90, b + (rnd() - 0.5) * 40); x.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
/** Lays a texture on the model straight from the side each face looks at: the model itself carries no texture places. */
function lay(g: THREE.BufferGeometry, scale: number) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i)), side = x > y && x > z, top = !side && y > z;
    uv[i * 2] = (side ? p.getZ(i) : p.getX(i)) / scale; uv[i * 2 + 1] = (top ? p.getZ(i) : p.getY(i)) / scale;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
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
  const sun = new THREE.DirectionalLight("#fff", 3), sky = new THREE.HemisphereLight("#fff", "#0c0a18", 0.7);
  scene.add(sun, sky);
  // the sun's shadow: inside each label frame and pin slot, and from one cartridge onto the next as they pass
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.6; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -420, right: 420, top: 420, bottom: -420, near: 100, far: 2600 });
  const rough = grain(); lay(geo.shell, 52);

  const face = new THREE.PlaneGeometry(144, 126).translate(0, 7, 7.9); // in the model's label recess
  const models = maps.map((map) => {
    const mats = [
      new THREE.MeshPhysicalMaterial({ color: "#14161b", roughness: 0.62, roughnessMap: rough, bumpMap: rough, bumpScale: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.45 }),
      new THREE.MeshStandardMaterial({ color: "#e2b453", metalness: 1, roughness: 0.28 }),
      new THREE.MeshStandardMaterial({ color: "#8f97a6", metalness: 1, roughness: 0.35 }),
      new THREE.MeshPhysicalMaterial({ map, roughness: 0.6, clearcoat: 0.5, clearcoatRoughness: 0.25, emissive: "#fff", emissiveMap: map, emissiveIntensity: 0.3, envMapIntensity: 0.35 }),
    ];
    const g = new THREE.Group();
    [geo.shell, geo.pins, geo.screw, face].forEach((q, i) => { const m = new THREE.Mesh(q, mats[i]); m.castShadow = i < 2; m.receiveShadow = true; g.add(m); });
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
    const hour = LIGHT[stage.dataset.light ?? "sunset"] ?? LIGHT.sunset;
    sky.color.set(hour.sky); sun.color.set(hour.sun); sun.intensity = hour.power; sun.position.set(...hour.at);
    let now = stage.dataset.light + box;
    models.forEach(({ g, mats, base }, i) => {
      const seat = cssMatrix(seats[i], S), cart = cssMatrix(carts[i], C), css = carts[i].style, fade = Number(css.getPropertyValue("--fade") || 1), dim = 1 - Number(css.getPropertyValue("--dim") || 0) * 0.75;
      g.matrix.copy(FLIP).multiply(seat).multiply(cart).multiply(FLIP).scale(E2.setScalar(carts[i].offsetWidth / 168));
      g.visible = seats[i].style.visibility !== "hidden" && fade > 0.01;
      mats.forEach((m, k) => { m.envMapIntensity = hour.room * (k === 3 ? 0.5 : k ? 2.2 : 1); m.color.copy(base[k]).multiplyScalar(dim); m.opacity = fade; m.transparent = fade < 1; });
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
    lost(); canvas.remove(); env.dispose(); rough.dispose(); [...Object.values(geo), face].forEach((q) => q.dispose()); models.forEach((m, i) => { m.mats.forEach((q) => q.dispose()); maps[i].dispose(); }); gl.dispose();
  };
}
