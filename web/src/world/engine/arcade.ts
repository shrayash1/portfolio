import * as THREE from "three";

// Props for the offices' play spots: an arcade cabinet showing one of your own games (its title and colour from
// portfolio/data.ts), and a table-tennis table. Each is a few boxes merged into one vertex-coloured mesh, plus the
// cabinet's lit screen. Front (where you stand) to +z before ry.

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
function boxes(list: [number, number, number, number, number, number, number][]) { // [w, h, d, x, y, z, colour]
  const pos: number[] = [], nor: number[] = [], col: number[] = [], c = new THREE.Color();
  for (const [w, h, d, x, y, z, hex] of list) {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed(); c.set(hex);
    pos.push(...g.getAttribute("position").array); nor.push(...g.getAttribute("normal").array);
    for (let i = 0; i < g.getAttribute("position").count; i++) col.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const MAT = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, envMapIntensity: 0.4 });

/** The footprint (a collider) of a cabinet at (x, z) turned ry. */
export const arcadeBox = (x: number, z: number, ry = 0) => { const a = Math.abs(Math.sin(ry)) > 0.5, hw = a ? 0.38 : 0.36, hd = a ? 0.36 : 0.38; return new THREE.Box3(V(x - hw, 0, z - hd), V(x + hw, 1.8, z + hd)); };
/** An arcade cabinet in the game's colour, its screen showing the title. */
export function arcade(scene: THREE.Object3D, x: number, z: number, ry: number, title: string, colour: string, y = 0) {
  const paint = new THREE.Color(colour).lerp(new THREE.Color(0x1b2026), 0.82).getHex(); // the cabinet itself: the game's colour, deep (the screen keeps the bright one)
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
  const body = new THREE.Mesh(boxes([
    [0.7, 1.1, 0.7, 0, 0.55, 0, 0x22252b], [0.72, 0.62, 0.5, 0, 1.4, -0.1, 0x22252b], // the base, the head
    [0.74, 0.08, 0.75, 0, 1.75, -0.02, paint], [0.04, 1.7, 0.72, -0.37, 0.88, 0, paint], [0.04, 1.7, 0.72, 0.37, 0.88, 0, paint], // the marquee, the side panels
    [0.66, 0.06, 0.3, 0, 1.08, 0.3, 0x3a3d44], [0.05, 0.08, 0.05, -0.12, 1.15, 0.3, 0xc0392b], [0.05, 0.05, 0.05, 0.1, 1.13, 0.3, 0xf2c230], [0.05, 0.05, 0.05, 0.18, 1.13, 0.3, 0x2a55a8], // the control deck, stick, buttons
  ]), MAT()); body.castShadow = true; g.add(body);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.42).rotateX(-0.18), new THREE.MeshBasicMaterial({ color: 0xffffff, map: titleTexture(title, colour), toneMapped: false }));
  screen.position.set(0, 1.42, 0.2); g.add(screen); // (proud of the head: tilted back, its top stays in front)
  scene.add(g); return g;
}
function titleTexture(title: string, colour: string): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 192; const c = cv.getContext("2d", { willReadFrequently: true }); if (!c) return null;
  c.fillStyle = "#0b1424"; c.fillRect(0, 0, 256, 192); c.fillStyle = colour; c.fillRect(0, 0, 256, 10); c.fillRect(0, 182, 256, 10);
  c.fillStyle = "#fff6e6"; c.textAlign = "center"; c.textBaseline = "middle";
  const words = title.toUpperCase().split(" "), lines = words.length > 2 ? [words.slice(0, 2).join(" "), words.slice(2).join(" ")] : [words.join(" ")];
  c.font = "bold 28px Arial, sans-serif"; lines.forEach((l, i) => c.fillText(l, 128, 80 + (i - (lines.length - 1) / 2) * 34));
  c.fillStyle = colour; c.font = "bold 18px Arial, sans-serif"; c.fillText("PRESS E TO PLAY", 128, 150);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** A table-tennis table (2.4 x 1.3 m, its length along x before ry), the net across; the footprint for a collider. */
export const tableBox = (x: number, z: number) => new THREE.Box3(V(x - 1.25, 0, z - 0.7), V(x + 1.25, 0.8, z + 0.7));
export function pingTable(scene: THREE.Object3D, x: number, z: number, y = 0) {
  const legs: [number, number, number, number, number, number, number][] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) legs.push([0.06, 0.72, 0.06, sx * 1.05, 0.36, sz * 0.55, 0x2a2d33]);
  const m = new THREE.Mesh(boxes([
    [2.4, 0.04, 1.3, 0, 0.74, 0, 0x1f5f8a], [2.4, 0.005, 0.02, 0, 0.763, 0, 0xf4f4f0], [0.02, 0.005, 1.3, -1.19, 0.763, 0, 0xf4f4f0], [0.02, 0.005, 1.3, 1.19, 0.763, 0, 0xf4f4f0], // the top and its lines
    [0.02, 0.15, 1.42, 0, 0.835, 0, 0xe8e0d0], ...legs, // the net, the legs
    [0.15, 0.02, 0.16, -0.6, 0.77, 0.2, 0xc0392b], [0.15, 0.02, 0.16, 0.7, 0.77, -0.25, 0x1a1226], // two bats left on it
  ]), MAT());
  m.position.set(x, y, z); m.castShadow = true; scene.add(m); return m;
}
