import * as THREE from "three";
import { natureNow, placeNature } from "../engine/kit-nature";
import { kitPotsOn, kitPotsTake } from "../engine/kit";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { put, rbox, mergeBuckets, tint } from "../engine/build";
import { furnish } from "../engine/kit-interior";
import { room, desk, monitor, chair, plant, poster, canvasTexture, kitMats, fitFont, type RoomSpec } from "../engine/kit";

// DarkMatter Production, Baneshwor: a modern studio around a floor-to-ceiling LED wall (north). Desks in two blocks
// either side of a central aisle that runs from the door (south) to the wall. The whole room starts drained of
// colour: every material shares one saturation uniform (patched in at the end of its shader), which the launch
// turns back up to 1. The three shapes, and the people, keep their colours.
export const Y = 0.025;
export const OFFICE: RoomSpec = { x: 0, z: 0, w: 14, d: 11, h: 3.4, t: 0.3, door: { side: "s", width: 1.6, height: 2.3 } }; // inner x -7..7, z -5.5..5.5
const IX0 = OFFICE.x - OFFICE.w / 2, IX1 = OFFICE.x + OFFICE.w / 2, IZ0 = OFFICE.z - OFFICE.d / 2, IZ1 = OFFICE.z + OFFICE.d / 2;
export const SCREEN = { x: 0, z: IZ0 + 0.07, w: 5.6, h: 2.9, y: 1.5 }; // the LED wall's face, floor to near the ceiling
export const DESK_X = [-5.4, -3.6, 3.6, 5.4];
export const ROW_A = 0.4, ROW_B = 3.4; // desk centres (z), every desk facing -z (toward the wall), chairs 0.75 behind
export const YETI_START: [number, number, number] = [-2.2, Y, IZ0 - 0.5]; // behind the screen's face, inside the wall, beside the bench
export const YETI_END: [number, number, number] = [-2.2, Y, IZ0 + 1.6];
export const SAT0 = 0.12; // how much colour the office has before the launch
export const SHAPES: { kind: "circle" | "triangle" | "square"; color: number; pos: [number, number, number]; spot: string }[] = [
  { kind: "circle", color: 0xffb020, pos: [DESK_X[0], 0.16, ROW_A - 0.1], spot: "under a desk" },
  { kind: "triangle", color: 0x2ab0ff, pos: [IX0 + 0.25, 1.35, -3.4], spot: "on a shelf" },
  { kind: "square", color: 0xff4aa0, pos: [IX1 - 1.75, 0.16, IZ0 + 1.3], spot: "by the plants" },
];

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const solid = (ax: number, az: number, bx: number, bz: number, h: number) => new THREE.Box3(V(ax, 0, az), V(bx, h, bz));
/** The closed door in the south wall. */
export const DOOR_BOX = solid(-0.8, IZ1, 0.8, IZ1 + (OFFICE.t ?? 0.3), 2.3);
/** The low media bench under the LED wall. */
export const BENCH_BOX = solid(-1.5, IZ0 + 0.35, 1.5, IZ0 + 0.85, 0.4);
/** Solid furniture: each desk row (out to its side wall; row B to the south wall), the shelf, the plant corner. */
export const OFFICE_FURNITURE = [
  solid(IX0, ROW_A - 0.375, -2.85, ROW_A + 1.01, 1.3), solid(IX0, ROW_B - 0.375, -2.85, IZ1, 1.3),
  solid(2.85, ROW_A - 0.375, IX1, ROW_A + 1.01, 1.3), solid(2.85, ROW_B - 0.375, IX1, IZ1, 1.3),
  solid(IX0, -4.4, IX0 + 0.45, -2.4, 1.9), // the shelf
  solid(IX1 - 1.5, IZ0, IX1, IZ0 + 1.7, 1.2), // the plant corner
  solid(IX1 - 1.1, -3.4, IX1, -1.2, 0.9), // the lounge couch
  BENCH_BOX,
];

const BOX = new THREE.BoxGeometry(1, 1, 1);

// ---------- canvases ----------
function screenArt(g: CanvasRenderingContext2D, img?: HTMLImageElement) { // KidSage Colorbook on the LED wall: the snowy village and the book
  const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, "#5ab4ff"); gr.addColorStop(0.6, "#bfe6ff"); gr.addColorStop(1, "#ffffff");
  g.fillStyle = gr; g.fillRect(0, 0, 2048, 1024);
  g.fillStyle = "#7a8ac8"; g.beginPath(); g.moveTo(0, 700); for (const [x, y] of [[300, 320], [520, 560], [800, 240], [1100, 600], [1400, 300], [1700, 560], [2048, 380]]) g.lineTo(x, y); g.lineTo(2048, 1024); g.lineTo(0, 1024); g.fill();
  g.fillStyle = "#ffffff"; for (const [x, y] of [[300, 320], [800, 240], [1400, 300]]) { g.beginPath(); g.moveTo(x - 90, y + 110); g.lineTo(x, y); g.lineTo(x + 90, y + 110); g.lineTo(x + 30, y + 90); g.lineTo(x - 20, y + 120); g.fill(); }
  g.fillStyle = "#e8f4ff"; g.fillRect(0, 820, 2048, 204);
  ["#e84a3c", "#f2c230", "#3cbf6a", "#3c7be8", "#e86ab0", "#f08a3c"].forEach((c, k) => { // the village
    const x = 1040 + k * 160, w = 120, y = 830 - (k % 2) * 20;
    g.fillStyle = c; g.fillRect(x, y - 110, w, 110);
    g.fillStyle = "#8a3a2a"; g.beginPath(); g.moveTo(x - 14, y - 110); g.lineTo(x + w / 2, y - 170); g.lineTo(x + w + 14, y - 110); g.fill();
    g.fillStyle = "#fff6c8"; g.fillRect(x + 40, y - 70, 36, 36);
  });
  if (img) { g.fillStyle = "#ffffff"; g.fillRect(90, 140, 760, 760); g.drawImage(img, 110, 160, 720, 720); }
  g.fillStyle = "#ffffff"; g.font = "900 120px 'Arial Black', Arial, sans-serif"; g.textAlign = "center"; g.lineWidth = 18; g.strokeStyle = "#2a3a8a";
  g.strokeText("KidSage Colorbook", 1440, 150); g.fillText("KidSage Colorbook", 1440, 150);
}
function sign(g: CanvasRenderingContext2D) {
  g.fillStyle = "#101018"; g.fillRect(0, 0, 768, 192);
  g.fillStyle = "#7a5cff"; g.beginPath(); g.arc(96, 96, 54, 0, Math.PI * 2); g.fill(); g.fillStyle = "#101018"; g.beginPath(); g.arc(118, 84, 40, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#f4f1ff"; g.textBaseline = "middle"; fitFont(g, "DARKMATTER", 768 - 176 - 24, 66, "900"); g.fillText("DARKMATTER", 176, 76);
  g.font = "600 38px Arial, sans-serif"; g.fillStyle = "#b9a8ff"; g.fillText("PRODUCTION · Baneshwor", 180, 140);
}
function colorbookPages(g: CanvasRenderingContext2D) { // three framed colouring pages, half coloured in
  const page = (x: number, draw: () => void) => { g.fillStyle = "#2a2a30"; g.fillRect(x, 0, 256, 256); g.fillStyle = "#fffdf6"; g.fillRect(x + 12, 12, 232, 232); draw(); };
  g.lineWidth = 4; g.strokeStyle = "#222";
  page(0, () => { g.fillStyle = "#ffcf3a"; g.beginPath(); g.arc(128, 110, 50, 0, Math.PI * 2); g.fill(); g.stroke(); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.beginPath(); g.moveTo(128 + Math.cos(a) * 62, 110 + Math.sin(a) * 62); g.lineTo(128 + Math.cos(a) * 86, 110 + Math.sin(a) * 86); g.stroke(); } });
  page(256, () => { g.fillStyle = "#6ab0ff"; g.beginPath(); g.moveTo(256 + 30, 210); g.lineTo(256 + 110, 60); g.lineTo(256 + 170, 150); g.lineTo(256 + 200, 110); g.lineTo(256 + 230, 210); g.closePath(); g.fill(); g.stroke(); });
  page(512, () => { g.fillStyle = "#ff7aa8"; g.fillRect(512 + 60, 110, 136, 100); g.strokeRect(512 + 60, 110, 136, 100); g.beginPath(); g.moveTo(512 + 50, 112); g.lineTo(512 + 128, 50); g.lineTo(512 + 206, 112); g.stroke(); g.strokeRect(512 + 110, 150, 36, 60); });
}

/** Points every Standard/Basic material in `root` (not marked userData.keepColour) at one saturation uniform. */
function desaturate(root: THREE.Object3D, uSat: { value: number }) {
  const patch = (m: THREE.Material) => {
    if (m.userData.keepColour || !((m as THREE.MeshStandardMaterial).isMeshStandardMaterial || (m as THREE.MeshBasicMaterial).isMeshBasicMaterial)) return;
    const prev = m.onBeforeCompile.bind(m); // (a material's own patch first: the nature kit's leaf tint)
    m.onBeforeCompile = (sh, r) => {
      prev(sh, r);
      sh.uniforms.uSat = uSat;
      sh.fragmentShader = "uniform float uSat;\n" + sh.fragmentShader.replace("#include <opaque_fragment>",
        "#include <opaque_fragment>\n  gl_FragColor.rgb = mix(vec3(dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722))), gl_FragColor.rgb, uSat);");
    };
    const prevKey = m.customProgramCacheKey.bind(m); m.customProgramCacheKey = () => "desat-" + prevKey();
    m.needsUpdate = true;
  };
  root.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) ([] as THREE.Material[]).concat(m).forEach(patch); });
}

// ---------- the scene ----------
export function buildStudio(scene: THREE.Scene) {
  if (natureNow()) kitPotsOn(); // the pots' plants: the nature kit's bush (placed below), if in
  const c = (key: string, geo: THREE.BufferGeometry, color: number, ...a: number[]) => put(key, tint(geo, color), ...(a as [number, number, number]));
  const studio = new THREE.Group(); scene.add(studio); // everything that greys out lives here

  room(OFFICE, { wall: 0xe4e0e8, floor: 0x6e7076 });
  // the LED wall: a dark bezel and the screen itself (its own mesh: it glows, and pulses at the yeti and the launch)
  c("k-in-metal", BOX, 0x15161a, SCREEN.x, SCREEN.y, IZ0 + 0.02, 0, 0, 0, SCREEN.w + 0.3, SCREEN.h + 0.2, 0.04);
  const art = canvasTexture(2048, 1024, (g) => screenArt(g));
  const img = new Image();
  img.onload = () => { screenArt((art.image as HTMLCanvasElement).getContext("2d")!, img); art.needsUpdate = true; };
  img.src = "img/kidsage-colorbook.jpg";
  const screenMat = new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.3, emissive: 0xffffff, emissiveMap: art, emissiveIntensity: 0.85 });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), screenMat); screen.name = "led-wall"; // in front of its bezel
  screen.position.set(SCREEN.x, SCREEN.y, SCREEN.z); studio.add(screen);
  const screenLight = new THREE.PointLight(0xcfe4ff, 4, 9, 1.6); screenLight.position.set(0, 1.6, IZ0 + 1.2); scene.add(screenLight);
  c("k-in", rbox(3.0, 0.4, 0.5, 0.04), 0x2a2a30, 0, 0.2, IZ0 + 0.6); // the low media bench under it (the yeti steps out beside it)

  // the desks: two blocks either side of the aisle, monitors, chairs in colour; a rug down the aisle
  for (const x of DESK_X) for (const row of [ROW_A, ROW_B]) { desk(x, row); monitor(x, row); chair(x, row + 0.75); }
  [0xe8603a, 0x2ab0a0, 0xf2c230, 0x7a5cff].forEach((col, k) => c("k-floor", BOX, col, 0, 0.023 + k * 0.0005, 3.8 - k * 1.9, 0, 0, 0, 2.2, 0.002, 1.7));
  for (const x of DESK_X) for (const row of [ROW_A, ROW_B]) { // a pendant lamp over each desk
    c("k-in-metal", BOX, 0x2b2f35, x, OFFICE.h - 0.4, row - 0.1, 0, 0, 0, 0.012, 0.8, 0.012);
    c("k-in", new THREE.CylinderGeometry(0.16, 0.24, 0.22, 20, 1, true), [0xe8603a, 0x2ab0a0, 0xf2c230, 0x7a5cff][DESK_X.indexOf(x)], x, OFFICE.h - 0.9, row - 0.1);
    c("k-glow", new THREE.SphereGeometry(0.07, 10, 6), 0xfff1d6, x, OFFICE.h - 0.95, row - 0.1);
  }
  c("k-in", rbox(0.2, 0.28, 0.2, 0.03), 0xf2c230, DESK_X[1] + 0.5, 0.9, ROW_A + 0.05); // desk toys: a yellow cube, a mug
  c("k-in", new THREE.CylinderGeometry(0.04, 0.035, 0.09, 10), 0xe8603a, DESK_X[2] - 0.45, 0.8, ROW_A + 0.1);

  furnish("couch", IX1 - 0.55, -2.3, Math.PI / 2); furnish("floorlamp", IX1 - 0.3, -3.6); furnish("plant2", IX1 - 0.35, -0.9); furnish("rug", IX1 - 1.6, -2.3, Math.PI / 2); // the lounge corner by the east wall (the CC0 interior, if in)
  // the shelf on the west wall (books, a figure, the triangle), the plant corner (the square)
  {
    const sx = IX0 + 0.22;
    c("k-in", rbox(0.42, 1.9, 2.0, 0.02), 0x8a6a4a, sx, 0.95, -3.4);
    for (const y of [0.45, 0.85, 1.25, 1.65]) c("k-in", BOX, 0xa47e56, sx + 0.02, y - 0.03, -3.4, 0, 0, 0, 0.4, 0.04, 1.92);
    const books = [0xe84a3c, 0x3c7be8, 0xf2c230, 0x3cbf6a, 0x7a5cff, 0xe86ab0];
    let b = 0;
    for (const y of [0.45, 0.85, 1.65]) for (let z = -4.3; z < -2.6; z += 0.09) if ((b++ * 7) % 11 < 8) c("k-in", BOX, books[b % books.length], sx + 0.02, y + 0.13, z, 0, 0, 0, 0.26, 0.26 + (b % 3) * 0.03, 0.07);
  }
  for (const [x, z, s] of [[IX1 - 0.45, IZ0 + 0.45, 1.5], [IX1 - 1.15, IZ0 + 0.5, 1.1], [IX1 - 0.5, IZ0 + 1.2, 0.9], [IX0 + 0.45, IZ1 - 0.45, 1.2]] as const) plant(x, z, s);

  // the sign, and colouring pages on the west wall
  poster(studio, IX1 - 0.02, 2.3, -1.2, -Math.PI / 2, 3.0, 0.75, canvasTexture(768, 192, sign), 0.4, true);
  poster(studio, IX0 + 0.02, 1.7, -1.2, Math.PI / 2, 2.4, 0.8, canvasTexture(768, 256, colorbookPages), 0.05, true);

  // room light
  for (const x of [-4.5, 4.5]) for (const z of [-2.5, 2.5]) { const l = new THREE.PointLight(0xffe2c4, 5.5, 10, 1.6); l.position.set(x, OFFICE.h - 0.4, z); scene.add(l); }

  mergeBuckets(studio, kitMats());

  // the three shapes: their own colours (never greyed), glowing
  const shapeGeo = { circle: new THREE.CylinderGeometry(0.14, 0.14, 0.1, 32).rotateX(Math.PI / 2), triangle: new THREE.CylinderGeometry(0.18, 0.18, 0.1, 3).rotateX(-Math.PI / 2), square: new THREE.BoxGeometry(0.24, 0.24, 0.1) };
  const faces = { circle: Math.PI, triangle: Math.PI / 2, square: -Math.PI / 2 }; // toward where you'll find them from
  const shapes = SHAPES.map((s) => {
    const mat = new THREE.MeshStandardMaterial({ color: s.color, emissive: s.color, emissiveIntensity: 1.1, roughness: 0.35 });
    mat.userData.keepColour = true;
    const m = new THREE.Mesh(shapeGeo[s.kind], mat); m.name = `shape-${s.kind}`; m.position.set(...s.pos); m.rotation.y = faces[s.kind]; m.castShadow = true;
    scene.add(m); return m; // the glow is emissive + bloom (no light each: fewer lights)
  });
  // so they can be found: a soft column of light rising from each shape, and a few sparkles drifting up it
  const fade = canvasTexture(8, 128, (g) => { const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.7, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,.9)"); g.fillStyle = gr; g.fillRect(0, 0, 8, 128); });
  const beams = SHAPES.map((s) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 3.0, 16, 1, true).translate(0, 1.5, 0), new THREE.MeshBasicMaterial({ color: s.color, map: fade, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    m.name = `beam-${s.kind}`; m.position.set(s.pos[0], s.pos[1] - 0.12, s.pos[2]); m.material.userData.keepColour = true; scene.add(m); return m;
  });
  const sparks = SHAPES.map((s, k) => {
    const n = 7, pos = new Float32Array(n * 3);
    const p = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ color: s.color, size: 0.07, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    p.name = `sparks-${s.kind}`; p.position.set(...s.pos); p.userData.k = k; p.frustumCulled = false; scene.add(p); return p;
  });

  const ns = natureNow(); if (ns) placeNature(studio, ns, kitPotsTake(), false, true); // the potted bushes (own copies: greyed with the rest)
  const uSat = { value: SAT0 };
  desaturate(studio, uSat);

  return {
    update(t: number, player?: THREE.Vector3) {
      shapes.forEach((m, k) => {
        m.rotation.z = Math.sin(t * 1.3 + k) * 0.15; m.position.y = SHAPES[k].pos[1] + Math.sin(t * 2 + k * 2) * 0.02;
        const near = player ? 1 - THREE.MathUtils.smoothstep(Math.hypot(player.x - SHAPES[k].pos[0], player.z - SHAPES[k].pos[2]), 1.5, 4) : 0; // a pulse when you're close
        (beams[k].material as THREE.MeshBasicMaterial).opacity = 0.3 + 0.08 * Math.sin(t * 2.5 + k) + near * (0.35 + 0.15 * Math.sin(t * 7));
        const a = sparks[k].geometry.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < a.count; i++) { const ph = (t * 0.35 + i / a.count + k * 0.13) % 1, an = i * 2.4 + t * 0.8; a.setXYZ(i, Math.cos(an) * 0.22, ph * 2.6, Math.sin(an) * 0.22); }
        a.needsUpdate = true;
        (sparks[k].material as THREE.PointsMaterial).size = 0.07 + near * 0.05;
      });
    },
    /** 0 = grey, 1 = full colour; one write recolours the whole studio. */
    setSaturation(s: number) { uSat.value = s; },
    /** The screen's brightness (1 = normal); the yeti's arrival and the launch pulse it, and its glow blooms. */
    setGlow(g: number) { screenMat.emissiveIntensity = 0.85 * g; screenLight.intensity = 4 * g; },
    /** Shape k has been collected: it and its light go. */
    collect(k: number) { for (const o of [shapes[k], beams[k], sparks[k]]) if (o) o.visible = false; },
  };
}

// ---------- the yeti's coat ----------
// one soft blob, shared by every tuft: sphere normals so the fur shades softly, its surface pushed in and out a little
const TUFT = (() => {
  const g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), p = g.getAttribute("position"), n = g.getAttribute("normal"), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); n.setXYZ(i, v.x, v.y, v.z);
    v.multiplyScalar(1 + 0.16 * Math.sin(3.3 * v.x + 1.9 * v.y) * Math.cos(2.7 * v.z));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
})();
const BALL = new THREE.SphereGeometry(1, 12, 8).toNonIndexed();

/** The yeti's coat on a Mesh2Motion body: shaggy white tufts along the torso, arms and legs, a big round furry head
 *  and a friendly light-blue face (eyes, nose, smile, cheeks). It is ONE skinned mesh on the body's own skeleton (each
 *  tuft weighted to the bone it sits on), so it follows every clip for one extra draw call. Null if there is no rig. */
export function yetiCoat(root: THREE.Object3D): THREE.SkinnedMesh | null {
  let body: THREE.SkinnedMesh | null = null;
  root.traverse((o) => { if (!body && (o as THREE.SkinnedMesh).isSkinnedMesh) body = o as THREE.SkinnedMesh; });
  if (!body) return null;
  const b: THREE.SkinnedMesh = body, sk = b.skeleton;
  const idx = (name: string) => sk.bones.findIndex((x) => x.name === name);
  const at = (name: string) => { const i = idx(name); return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(sk.boneInverses[i]).invert()); };
  const head = at("head"), pelvis = at("pelvis");
  if (!head || !pelvis) return null;
  const U = head.distanceTo(pelvis) / 0.75; // ~1 for a 1.75 m figure
  const up = new THREE.Vector3(0, 1, 0), foot = at("foot_l"), ball = at("ball_l");
  const fwd = foot && ball ? ball.clone().sub(foot).setY(0) : new THREE.Vector3(0, 0, 1);
  if (fwd.lengthSq() < 1e-8) fwd.set(0, 0, 1);
  fwd.normalize();
  const right = new THREE.Vector3().crossVectors(up, fwd).normalize();
  const face = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, fwd));
  let seed = 17;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const FUR = [0xf6f8fc, 0xeaf0f8, 0xfdfeff, 0xdfe7f2].map((h) => new THREE.Color(h));
  const parts: THREE.BufferGeometry[] = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const add = (geo: THREE.BufferGeometry, p: THREE.Vector3, rot: THREE.Quaternion, s: THREE.Vector3, color: THREE.Color, bone: number) => {
    const g = geo.clone().applyMatrix4(m.compose(p, rot, s)).applyMatrix4(b.bindMatrixInverse); // into the body's bind space
    const n = g.getAttribute("position").count, col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { col.set([color.r, color.g, color.b], i * 3); si[i * 4] = bone; sw[i * 4] = 1; }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
    parts.push(g);
  };
  const tuft = (p: THREE.Vector3, size: number, bone: number) =>
    add(TUFT, p, q.setFromEuler(e.set(rnd() * 6, rnd() * 6, rnd() * 6)), new THREE.Vector3(size, size * 1.2, size), FUR[Math.floor(rnd() * FUR.length)], bone);
  // a ring of tufts all along a bone, from it to its child
  const limb = (name: string, child: string, r: number, n: number, s: number) => {
    const i = idx(name), A = at(name), B = at(child);
    if (i < 0 || !A || !B) return;
    const d = B.clone().sub(A), dir = d.clone().normalize();
    const u = new THREE.Vector3().crossVectors(dir, Math.abs(dir.y) < 0.9 ? up : right).normalize(), w = new THREE.Vector3().crossVectors(dir, u);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, a = k * 2.39996 + rnd(), rr = r * U * (0.85 + 0.3 * rnd());
      tuft(A.clone().addScaledVector(d, t).addScaledVector(u, Math.cos(a) * rr).addScaledVector(w, Math.sin(a) * rr), s * U * (0.8 + 0.4 * rnd()), i);
    }
  };
  // the body: bulky and broad through the chest and shoulders
  limb("pelvis", "spine_01", 0.17, 9, 0.13);
  limb("spine_01", "spine_02", 0.21, 11, 0.14);
  limb("spine_02", "spine_03", 0.24, 12, 0.15);
  limb("spine_03", "neck_01", 0.24, 12, 0.15);
  limb("neck_01", "head", 0.13, 6, 0.11);
  for (const s of ["l", "r"]) {
    limb("clavicle_" + s, "upperarm_" + s, 0.13, 5, 0.13);
    limb("upperarm_" + s, "lowerarm_" + s, 0.11, 9, 0.11);
    limb("lowerarm_" + s, "hand_" + s, 0.1, 9, 0.1);
    limb("hand_" + s, "middle_01_" + s, 0.06, 4, 0.09); // mitten paws
    limb("thigh_" + s, "calf_" + s, 0.14, 11, 0.13);
    limb("calf_" + s, "foot_" + s, 0.12, 10, 0.12);
    limb("foot_" + s, "ball_" + s, 0.08, 5, 0.11); // big fluffy feet
  }
  // the head: a big round ball of fur with the face left open
  const hi = idx("head"), C = head.clone().addScaledVector(up, 0.1 * U), R = 0.16 * U;
  for (let k = 0; k < 34; k++) {
    const y = 1 - (2 * (k + 0.5)) / 34, r = Math.sqrt(1 - y * y), a = k * 2.39996;
    const dir = new THREE.Vector3().addScaledVector(right, Math.cos(a) * r).addScaledVector(up, y).addScaledVector(fwd, Math.sin(a) * r);
    if (dir.dot(fwd) > 0.55 && dir.y < 0.6) continue; // the face
    tuft(C.clone().addScaledVector(dir, R), 0.095 * U * (0.85 + 0.3 * rnd()), hi);
  }
  // the face: a light-blue patch, big friendly eyes with a glint, a little nose, a smile, rosy cheeks
  const F = C.clone().addScaledVector(fwd, R * 0.72);
  const on = (dx: number, dy: number, dz: number) => F.clone().addScaledVector(right, dx * U).addScaledVector(up, dy * U).addScaledVector(fwd, dz * U);
  const col = (h: number) => new THREE.Color(h), S = (x: number, y = x, z = x) => new THREE.Vector3(x * U, y * U, z * U);
  add(BALL, on(0, 0, 0), face, S(0.13, 0.12, 0.07), col(0x9fd3f2), hi);
  for (const s of [-1, 1]) {
    add(BALL, on(s * 0.048, 0.026, 0.055), face, S(0.026, 0.03, 0.018), col(0xffffff), hi);
    add(BALL, on(s * 0.046, 0.022, 0.07), face, S(0.016, 0.019, 0.01), col(0x1a1a2a), hi);
    add(BALL, on(s * 0.04 + 0.006, 0.032, 0.079), face, S(0.005), col(0xffffff), hi);
    add(BALL, on(s * 0.078, -0.022, 0.045), face, S(0.02, 0.012, 0.01), col(0xf2a0b8), hi);
  }
  add(BALL, on(0, -0.004, 0.072), face, S(0.018, 0.013, 0.012), col(0x4a6aa8), hi);
  const smile = new THREE.TorusGeometry(1, 0.2, 6, 14, Math.PI).toNonIndexed().rotateZ(Math.PI); // the lower half: a smile
  add(smile, on(0, -0.045, 0.062), face, S(0.032, 0.032, 0.03), col(0x4a2a3a), hi);

  const geo = mergeGeometries(parts)!;
  const coat = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  coat.name = "yeti-coat";
  coat.position.copy(b.position); coat.quaternion.copy(b.quaternion); coat.scale.copy(b.scale);
  b.parent!.add(coat);
  coat.bind(sk, b.bindMatrix);
  coat.frustumCulled = false; coat.castShadow = true; coat.receiveShadow = true;
  return coat;
}
