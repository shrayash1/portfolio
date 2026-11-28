import * as THREE from "three";
import { put, rbox, mergeBuckets, tint } from "../engine/build";
import { room, desk, monitor, chair, plant, poster, canvasTexture, kitMats, type RoomSpec } from "../engine/kit";

// DarkMatter Production, Baneshwor: a modern studio around a floor-to-ceiling LED wall (north). Desks in two blocks
// either side of a central aisle that runs from the door (south) to the wall. The whole room starts drained of
// colour: every material shares one saturation uniform (patched in at the end of its shader), which the launch
// turns back up to 1. The three shapes, and the people, keep their colours.
export const Y = 0.025;
export const OFFICE: RoomSpec = { x: 0, z: 0, w: 14, d: 11, h: 3.4, t: 0.3, door: { side: "s", width: 1.6, height: 2.3 } }; // inner x -7..7, z -5.5..5.5
const IX0 = OFFICE.x - OFFICE.w / 2, IX1 = OFFICE.x + OFFICE.w / 2, IZ0 = OFFICE.z - OFFICE.d / 2, IZ1 = OFFICE.z + OFFICE.d / 2;
export const SCREEN = { x: 0, z: IZ0 + 0.04, w: 5.6, h: 2.9, y: 1.5 }; // the LED wall's face, floor to near the ceiling
export const DESK_X = [-5.4, -3.6, 3.6, 5.4];
export const ROW_A = 0.4, ROW_B = 3.4; // desk centres (z), every desk facing -z (toward the wall), chairs 0.75 behind
export const YETI_START: [number, number, number] = [-1.6, Y, IZ0 - 0.5]; // behind the screen's face, inside the wall
export const YETI_END: [number, number, number] = [-1.6, Y, IZ0 + 1.6];
export const SAT0 = 0.12; // how much colour the office has before the launch
export const SHAPES: { kind: "circle" | "triangle" | "square"; color: number; pos: [number, number, number]; spot: string }[] = [
  { kind: "circle", color: 0xffb020, pos: [DESK_X[0], 0.16, ROW_A - 0.1], spot: "under a desk" },
  { kind: "triangle", color: 0x2ab0ff, pos: [IX0 + 0.25, 1.33, -3.4], spot: "on a shelf" },
  { kind: "square", color: 0xff4aa0, pos: [IX1 - 1.75, 0.16, IZ0 + 1.3], spot: "by the plants" },
];

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const solid = (ax: number, az: number, bx: number, bz: number, h: number) => new THREE.Box3(V(ax, 0, az), V(bx, h, bz));
/** The closed door in the south wall. */
export const DOOR_BOX = solid(-0.8, IZ1, 0.8, IZ1 + (OFFICE.t ?? 0.3), 2.3);
/** Solid furniture: each desk row (out to its side wall; row B to the south wall), the shelf, the plant corner. */
export const OFFICE_FURNITURE = [
  solid(IX0, ROW_A - 0.375, -2.85, ROW_A + 1.01, 1.3), solid(IX0, ROW_B - 0.375, -2.85, IZ1, 1.3),
  solid(2.85, ROW_A - 0.375, IX1, ROW_A + 1.01, 1.3), solid(2.85, ROW_B - 0.375, IX1, IZ1, 1.3),
  solid(IX0, -4.4, IX0 + 0.45, -2.4, 1.9), // the shelf
  solid(IX1 - 1.5, IZ0, IX1, IZ0 + 1.7, 1.2), // the plant corner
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
  g.fillStyle = "#f4f1ff"; g.textBaseline = "middle"; g.font = "900 66px Arial, sans-serif"; g.fillText("DARKMATTER", 176, 76);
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
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uSat = uSat;
      sh.fragmentShader = "uniform float uSat;\n" + sh.fragmentShader.replace("#include <opaque_fragment>",
        "#include <opaque_fragment>\n  gl_FragColor.rgb = mix(vec3(dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722))), gl_FragColor.rgb, uSat);");
    };
    m.customProgramCacheKey = () => "desat";
    m.needsUpdate = true;
  };
  root.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) ([] as THREE.Material[]).concat(m).forEach(patch); });
}

// ---------- the scene ----------
export function buildStudio(scene: THREE.Scene) {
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
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), screenMat);
  screen.position.set(SCREEN.x, SCREEN.y, SCREEN.z); studio.add(screen);
  const screenLight = new THREE.PointLight(0xcfe4ff, 4, 9, 1.6); screenLight.position.set(0, 1.6, IZ0 + 1.2); scene.add(screenLight);
  c("k-in", rbox(4.0, 0.4, 0.5, 0.04), 0x2a2a30, 0, 0.2, IZ0 + 0.6); // the low media bench under it (the yeti steps out beside it)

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

  // the three shapes: their own colours (never greyed), a glow and a little light each
  const shapeGeo = { circle: new THREE.CylinderGeometry(0.14, 0.14, 0.1, 32).rotateX(Math.PI / 2), triangle: new THREE.CylinderGeometry(0.18, 0.18, 0.1, 3).rotateX(Math.PI / 2), square: new THREE.BoxGeometry(0.24, 0.24, 0.1) };
  const faces = { circle: Math.PI, triangle: Math.PI / 2, square: -Math.PI / 2 }; // toward where you'll find them from
  const shapes = SHAPES.map((s) => {
    const mat = new THREE.MeshStandardMaterial({ color: s.color, emissive: s.color, emissiveIntensity: 1.1, roughness: 0.35 });
    mat.userData.keepColour = true;
    const m = new THREE.Mesh(shapeGeo[s.kind], mat); m.name = `shape-${s.kind}`; m.position.set(...s.pos); m.rotation.y = faces[s.kind]; m.castShadow = true;
    const l = new THREE.PointLight(s.color, 1.2, 2.2, 1.6); l.position.set(s.pos[0], s.pos[1] + 0.15, s.pos[2]); m.userData.light = l;
    scene.add(m, l); return m;
  });

  const uSat = { value: SAT0 };
  desaturate(studio, uSat);

  return {
    update(t: number) { shapes.forEach((m, k) => { m.rotation.z = Math.sin(t * 1.3 + k) * 0.15; m.position.y = SHAPES[k].pos[1] + Math.sin(t * 2 + k * 2) * 0.02; }); },
    /** 0 = grey, 1 = full colour; one write recolours the whole studio. */
    setSaturation(s: number) { uSat.value = s; },
    /** The screen's brightness (1 = normal); the yeti's arrival and the launch pulse it, and its glow blooms. */
    setGlow(g: number) { screenMat.emissiveIntensity = 0.85 * g; screenLight.intensity = 4 * g; },
    /** Shape k has been collected: it and its light go. */
    collect(k: number) { const m = shapes[k]; if (!m) return; m.visible = false; (m.userData.light as THREE.PointLight).intensity = 0; },
  };
}
