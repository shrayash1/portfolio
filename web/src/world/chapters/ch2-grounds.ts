import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { put, rbox, tint, solidPost, seeded } from "../engine/build";
import { glassCentre, desk, monitor, chair, canvasTexture, fitFont } from "../engine/kit";
import { counterRun, furnish, interiorNow } from "../engine/kit-interior";
import { BRICK } from "../engine/surface";
import { localThumb, VLOGS } from "../story/vlogs";

// NCIT beyond the lawn: the NEXT expo tent, the basketball court, the canteen, the library corner, the notice board and
// five small things to find. Everything here is optional; the chapter's path (the lab, then the gate) is unchanged.
// Geometry goes into the campus's shared buckets ("vc", "vc-metal", "flat", "k-in"…); every sign, poster and screen is a
// quad on ONE canvas atlas (two meshes: lit, and glowing), so all of this costs a handful of draw calls.
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const B = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.Box3(V(x0, y0, z0), V(x1, y1, z1));
const Y = 0.025;

export const WALL_S = 44; // the south compound wall (the old lawn ended at 17.4)
export const EXPO = { x0: 3, x1: 13.4, z0: 21, z1: 33 }; // the NEXT tent; its entrance faces the lawn (-z)
const RIDGE_X = 8.2, EAVE = 2.9, RIDGE = 4.2;
export const SCREEN: [number, number, number] = [8.2, 2.1, 32.6]; // the big screen at the back of the tent, facing the entrance
// the project stalls: two rows facing the aisle (ry turns the kit desk so its user side faces the aisle); [2] is yours
export const STALLS = [{ x: 5.0, z: 24, ry: Math.PI / 2 }, { x: 5.0, z: 29, ry: Math.PI / 2 }, { x: 11.4, z: 24, ry: -Math.PI / 2 }, { x: 11.4, z: 29, ry: -Math.PI / 2 }];
export const MY_STALL = STALLS[2];
export const COURT = { x0: -13.4, x1: -3.4, z0: 22, z1: 39.6 }, HOOP_X = -8.4;
export const CANTEEN = { x0: -14.55, x1: -8.6, z0: 3.4, z1: 11.4 }; // open to the east; the compound wall is its back
export const LIBRARY = { x0: -14.55, x1: -9.4, z0: 13.2, z1: 18.8 };
export const NOTICE = { x: 2.9, z: 8.8 }; // faces the main path (-x)
/** The five hidden finds (x, y, z). */
export const FINDS = {
  usb: [-8.7, 0.03, 17.9] as [number, number, number], // in the grass by the library
  sketch: [-13.0, 0.02, 28.4] as [number, number, number], // under the court bench
  cat: [6.0, 1.9, 44.0] as [number, number, number], // asleep on the south wall
  ball: [12.9, 0.04, 16.2] as [number, number, number], // in the east lawn
  key: [13.3, 0.03, 10.9] as [number, number, number], // by the bikes
};
const POLES: [number, number, number][] = [[EXPO.x0, EXPO.z0, EAVE], [EXPO.x1, EXPO.z0, EAVE], [EXPO.x0, 27, EAVE], [EXPO.x1, 27, EAVE], [EXPO.x0, EXPO.z1, EAVE], [EXPO.x1, EXPO.z1, EAVE], [RIDGE_X, EXPO.z0, RIDGE], [RIDGE_X, EXPO.z1, RIDGE]];
const TW = 0.15; // the canteen's and the library's side walls
const ROOF_Y = 2.82;

/** Solid furniture for the body and the camera, with aisles a body (BODY_R 0.55) walks through. */
export const CAMPUS_FURNITURE: THREE.Box3[] = [
  // the canteen: its side walls and roof, the counter, the two tables with their benches
  B(CANTEEN.x0, 0, CANTEEN.z0, CANTEEN.x1, ROOF_Y, CANTEEN.z0 + TW), B(CANTEEN.x0, 0, CANTEEN.z1 - TW, CANTEEN.x1, ROOF_Y, CANTEEN.z1),
  B(CANTEEN.x0, ROOF_Y - 0.05, CANTEEN.z0 - 0.15, CANTEEN.x1 + 0.2, ROOF_Y + 0.3, CANTEEN.z1 + 0.15),
  B(-13.15, 0, 4.8, -12.45, 1.05, 10.0),
  B(-14.55, 0, 10.25, -13.77, 2.0, 11.1), // the fridge
  ...[5.4, 9.4].map((z) => B(-11.1, 0, z - 0.95, -9.5, 0.8, z + 0.95)),
  // the library: side walls and roof, the wall shelves, the low shelf, the reading table and stools, the librarian's desk
  B(LIBRARY.x0, 0, LIBRARY.z0, LIBRARY.x1, ROOF_Y, LIBRARY.z0 + TW), B(LIBRARY.x0, 0, LIBRARY.z1 - TW, LIBRARY.x1, ROOF_Y, LIBRARY.z1),
  B(LIBRARY.x0, ROOF_Y - 0.05, LIBRARY.z0 - 0.15, LIBRARY.x1 + 0.2, ROOF_Y + 0.3, LIBRARY.z1 + 0.15),
  B(LIBRARY.x0, 0, LIBRARY.z0 + TW, -14.1, 2.3, LIBRARY.z1 - TW),
  B(-13.9, 0, LIBRARY.z0 + TW, -10.4, 1.6, 13.95),
  B(-12.85, 0, 13.95, -10.75, 0.8, 16.55), // (from the low shelf: no body-thin gap between them)
  B(-13.65, 0, 17.2, -12.15, 1.3, LIBRARY.z1 - TW),
  B(-11.6, 0, 18.1, -10.4, 2.2, LIBRARY.z1 - TW), // the kit bookshelf on the south wall
  // the west wing over them: its upper floors, and the fronts of the brick bays between the lab, the canteen and the library
  B(-14.55, 3.4, 0.3, -8.6, 11.4, 18.95), B(-8.9, 0, 0.3, -8.6, 3.4, CANTEEN.z0), B(-8.9, 0, CANTEEN.z1, -8.6, 3.4, LIBRARY.z0),
  // the expo: each stall (desk + poster board), the big screen on its truss, the tent poles
  ...STALLS.map((s) => (s.ry > 0 ? B(3.85, 0, s.z - 0.85, 5.4, 2.4, s.z + 0.85) : B(11.0, 0, s.z - 0.85, 12.55, 2.4, s.z + 0.85))),
  B(5.3, 0, SCREEN[2] - 0.45, 11.1, 3.3, SCREEN[2] + 0.2), // with its speakers
  // the court: the hoop's post, the bench; the notice board
  B(-13.22, 0, 27.1, -12.78, 0.5, 28.9), // (the tent poles and the hoop's post are thin: body-only posts, see buildGrounds)
  B(NOTICE.x - 0.1, 0, NOTICE.z - 0.95, NOTICE.x + 0.1, 2.3, NOTICE.z + 0.95),
];

// ---------- the atlas: every sign, poster and screen ----------
const AW = 2048, AH = 1024;
type R = [number, number, number, number]; // x, y, w, h in atlas px
const R_BANNER: R = [0, 0, 1024, 160];
const R_STALL: R[] = [[0, 160, 512, 352], [512, 160, 512, 352], [1024, 160, 512, 352], [1536, 160, 512, 352]]; // [2]: yours
const R_SCREEN: R = [0, 512, 768, 432];
const R_NOTICE: R = [768, 512, 640, 400];
const R_CANTEEN: R = [1408, 512, 512, 96];
const R_MENU: R = [1408, 608, 384, 256];
const R_LIB: R = [1408, 880, 384, 96];
const R_DEMO: R = [1792, 608, 256, 148];
const STALL_NAMES = ["Smart Parking · IoT", "Hamro Bus Tracker", "Shrayash · The Square That Jumps", "Krishi AI · Crop Doctor"];
const STALL_THUMBS = [VLOGS.next2.id, VLOGS.next3.id, null, VLOGS.next4.id]; // the owner's NEXT thumbnails as posters

let gen = 0; // which build is current: a thumbnail that loads after the player left is dropped

function inRegion(g: CanvasRenderingContext2D, [x, y, w, h]: R, draw: (w: number, h: number) => void) {
  g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(w, h); g.restore();
}
const centred = (g: CanvasRenderingContext2D, text: string, cx: number, cy: number, maxW: number, size: number, weight = "700") => {
  fitFont(g, text, maxW, size, weight); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, cx, cy);
};
// the square that jumps, as on the lab's glowing screen
function jumperArt(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = "#0e1a2e"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#29d17a"; g.fillRect(0, h * 0.76, w, h * 0.24);
  g.fillStyle = "#1f9e5c"; for (let x = 0; x < w; x += w / 8) g.fillRect(x, h * 0.76, w / 16, h * 0.04);
  const s = h * 0.2;
  g.fillStyle = "#ffd447"; g.fillRect(w * 0.36, h * 0.34, s, s);
  g.fillStyle = "#1a1226"; g.fillRect(w * 0.36 + s * 0.55, h * 0.34 + s * 0.25, s * 0.15, s * 0.15); g.fillRect(w * 0.36 + s * 0.78, h * 0.34 + s * 0.25, s * 0.15, s * 0.15);
  g.fillStyle = "#e8407e"; g.fillRect(w * 0.74, h * 0.6, w * 0.07, h * 0.16);
  g.fillStyle = "#fff6e6"; fitFont(g, "SCORE 0012", w * 0.5, h * 0.1, "700", "'Courier New', monospace"); g.textAlign = "left"; g.textBaseline = "top"; g.fillText("SCORE 0012", w * 0.04, h * 0.05);
}
// a thumbnail placeholder until the owner's image loads
function thumbHolder(g: CanvasRenderingContext2D, w: number, h: number, label: string) {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, "#1b2a4a"); gr.addColorStop(1, "#3b1f4a");
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "#fff6e6"; centred(g, label, w / 2, h / 2, w - 40, 40);
}
// draws a loaded thumbnail into (x, y, w, h), cropped to 16:9 (the NEXT ones are 4:3 with letterbox bars)
function drawThumb(g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const sh = Math.min(ih, (iw * 9) / 16), sy = (ih - sh) / 2;
  g.drawImage(img, 0, sy, iw, sh, x, y, w, h);
}

function paintAtlas(g: CanvasRenderingContext2D) {
  // the banner over the tent's entrance
  inRegion(g, R_BANNER, (w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, "#0f2f66"); gr.addColorStop(0.5, "#1f4e8c"); gr.addColorStop(1, "#0f2f66");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = "#ffb347"; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8);
    g.fillStyle = "#ffffff"; centred(g, "NEXT · NCIT", w / 2, 66, w - 80, 92, "800");
    g.fillStyle = "#dfe8f5"; centred(g, "IT Exhibition · Project Showcase · Everyone welcome", w / 2, 128, w - 120, 30, "500");
  });
  // the stall boards: a name strip over a poster
  R_STALL.forEach((r, i) => inRegion(g, r, (w, h) => {
    g.fillStyle = i === 2 ? "#e8407e" : "#1f4e8c"; g.fillRect(0, 0, w, 64);
    g.fillStyle = "#ffffff"; centred(g, STALL_NAMES[i], w / 2, 33, w - 28, 30);
    if (i === 2) { g.save(); g.translate(0, 64); jumperArt(g, w, h - 64); g.restore(); g.fillStyle = "#ffd447"; centred(g, "Play the demo →", w / 2, h - 26, w - 40, 26); }
    else { g.save(); g.translate(0, 64); thumbHolder(g, w, h - 64, "NEXT"); g.restore(); }
  }));
  // the big screen, before its clip plays: Part 1's thumbnail
  inRegion(g, R_SCREEN, (w, h) => {
    thumbHolder(g, w, h, "NEXT · Highlights");
    g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(0, h - 64, w, 64);
    g.fillStyle = "#ffffff"; fitFont(g, "▶  What's NEXT for NCIT??", w - 60, 30); g.textAlign = "left"; g.textBaseline = "middle"; g.fillText("▶  What's NEXT for NCIT??", 28, h - 32);
  });
  // the notice board: cork and four pinned papers
  inRegion(g, R_NOTICE, (w, h) => {
    g.fillStyle = "#b8875a"; g.fillRect(0, 0, w, h);
    const rnd = seeded(5);
    for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < 0.5 ? "rgba(90,55,25,.35)" : "rgba(230,190,140,.35)"; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    const paper = (x: number, y: number, pw: number, ph: number, rot: number, bg: string, draw: () => void) => {
      g.save(); g.translate(x + pw / 2, y + ph / 2); g.rotate(rot); g.translate(-pw / 2, -ph / 2);
      g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(4, 5, pw, ph);
      g.fillStyle = bg; g.fillRect(0, 0, pw, ph);
      draw();
      g.fillStyle = "#c0392b"; g.beginPath(); g.arc(pw / 2, 10, 7, 0, Math.PI * 2); g.fill(); // the pin
      g.restore();
    };
    const lines = (rows: string[], x: number, y0: number, dy: number, size: number, color = "#222", weight = "500", maxW = 230) => rows.forEach((t, k) => { g.fillStyle = color; fitFont(g, t, maxW, size, weight); g.textAlign = "left"; g.textBaseline = "top"; g.fillText(t, x, y0 + k * dy); });
    paper(24, 20, 270, 200, -0.03, "#fbfaf4", () => {
      g.fillStyle = "#1f4e8c"; centred(g, "EXAM ROUTINE", 135, 38, 240, 26, "800");
      lines(["Sun · Data Structures", "Tue · Numerical Methods", "Thu · DBMS", "Sat · Software Engineering"], 22, 64, 30, 20);
      g.fillStyle = "#c0392b"; centred(g, "Bring your admit card!", 135, 186, 240, 16, "600");
    });
    paper(330, 24, 280, 170, 0.04, "#ffd447", () => {
      g.fillStyle = "#1a1226"; centred(g, "NEXT EXPO", 140, 50, 250, 40, "800");
      g.fillStyle = "#c0392b"; centred(g, "THIS FRIDAY", 140, 92, 250, 30, "800");
      g.fillStyle = "#1a1226"; centred(g, "Project stalls · Demos · All welcome", 140, 134, 250, 17, "600");
    });
    paper(40, 238, 240, 150, 0.05, "#3b1f4a", () => {
      const gr = g.createLinearGradient(0, 0, 240, 150); gr.addColorStop(0, "#e8407e"); gr.addColorStop(1, "#5b2a86");
      g.fillStyle = gr; g.fillRect(0, 0, 240, 150);
      g.fillStyle = "#fff6e6"; centred(g, "SPRING FEST", 120, 58, 210, 34, "800");
      g.fillStyle = "#ffd447"; centred(g, "Music · Food · Futsal", 120, 100, 210, 18, "600");
      g.fillStyle = "#fff6e6"; centred(g, "Open ground · 3 pm", 120, 128, 210, 15, "500");
    });
    paper(330, 214, 270, 170, -0.04, "#fbfaf4", () => {
      g.fillStyle = "#c0392b"; centred(g, "LOST: USB DRIVE", 135, 40, 250, 28, "800");
      lines(["Black, 16 GB. My WHOLE project.", "No backup. Please!!", "Room 204"], 20, 64, 24, 17, "#222", "500", 240);
      g.fillStyle = "#222"; for (let k = 0; k < 7; k++) { g.save(); g.translate(18 + k * 36, 140); g.rotate(-Math.PI / 2); fitFont(g, "Rm 204", 26, 10); g.textAlign = "left"; g.textBaseline = "middle"; g.fillText("Rm 204", 0, 0); g.restore(); }
    });
  });
  // the canteen's sign and menu, the library's sign
  inRegion(g, R_CANTEEN, (w, h) => {
    g.fillStyle = "#b8322a"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#fff6e6"; centred(g, "NCIT Canteen", w / 2, 36, w - 30, 40, "800");
    g.fillStyle = "#ffd447"; centred(g, "Chiya · Samosa · Chowmein", w / 2, 74, w - 40, 22, "600");
  });
  inRegion(g, R_MENU, (w, h) => {
    g.fillStyle = "#1f2a24"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#7a5232"; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = "#f2f1ea"; centred(g, "MENU", w / 2, 38, w - 40, 32, "800");
    [["Milk tea", "Rs 25"], ["Black tea", "Rs 15"], ["Samosa", "Rs 30"], ["Chowmein", "Rs 90"], ["Momo", "Rs 120"]].forEach(([a, b], k) => {
      fitFont(g, a, w / 2, 22, "500", "'Segoe Print', 'Comic Sans MS', cursive"); g.textBaseline = "middle";
      g.textAlign = "left"; g.fillText(a, 30, 84 + k * 34); g.textAlign = "right"; g.fillText(b, w - 30, 84 + k * 34);
    });
  });
  inRegion(g, R_LIB, (w, h) => {
    g.fillStyle = "#1f4e8c"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#ffffff"; centred(g, "Library", w / 2, 38, w - 30, 40, "800");
    g.fillStyle = "#dfe8f5"; centred(g, "Silence, please", w / 2, 76, w - 30, 20, "500");
  });
  inRegion(g, R_DEMO, (w, h) => jumperArt(g, w, h));
}

// ---------- the grounds ----------
const BOX = new THREE.BoxGeometry(1, 1, 1), BALL = new THREE.SphereGeometry(1, 12, 8);
const CYL = (r: number, h: number, n = 8) => new THREE.CylinderGeometry(r, r, h, n);

export function buildGrounds(scene: THREE.Scene, rnd: () => number) {
  const me = ++gen;
  const c = (key: string, geo: THREE.BufferGeometry, color: number, ...a: number[]) => put(key, tint(geo, color), ...(a as [number, number, number]));
  // local → world for a stall: (lx, lz) turned by ry about y, then moved to (x, z) (the kit's frame: local +z is the user side)
  const at = (s: { x: number; z: number; ry: number }, lx: number, lz: number): [number, number] => [s.x + lx * Math.cos(s.ry) + lz * Math.sin(s.ry), s.z - lx * Math.sin(s.ry) + lz * Math.cos(s.ry)];
  const quads: THREE.BufferGeometry[] = [], glows: THREE.BufferGeometry[] = [];
  const quad = (r: R, x: number, y: number, z: number, ry: number, w: number, h: number, glow = false, tilt = 0) => {
    const g = new THREE.PlaneGeometry(w, h), uv = g.getAttribute("uv");
    const u0 = (r[0] + 2) / AW, u1 = (r[0] + r[2] - 2) / AW, vt = 1 - (r[1] + 2) / AH, vb = 1 - (r[1] + r[3] - 2) / AH; // 2 px in: no bleed
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), vb + uv.getY(i) * (vt - vb));
    g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, ry, 0, "YXZ")), V(1, 1, 1)));
    (glow ? glows : quads).push(g);
  };
  const wood = 0x7a5232, metal = 0x9ea4ac, plaster = 0xd8d3ca, blue = 0x1f4e8c;

  // ---- the NEXT expo tent: striped canopy on poles, a banner over the entrance, a red carpet down the aisle ----
  {
    for (const [x, z, h] of POLES) { c("vc-metal", CYL(0.06, h), 0xb9bec4, x, h / 2, z); solidPost(x, z, 0.08); }
    const run = RIDGE_X - EXPO.x0, rise = RIDGE - EAVE, th = Math.atan2(rise, run), len = Math.hypot(run, rise) + 0.12;
    for (let k = 0; k < 12; k++) {
      const z = EXPO.z0 + 0.5 + k, col = k % 2 ? 0xf0e6d2 : 0xb8322a;
      c("vc", BOX, col, (EXPO.x0 + RIDGE_X) / 2, (EAVE + RIDGE) / 2, z, 0, 0, th, len, 0.03, 1.0);
      c("vc", BOX, col, (RIDGE_X + EXPO.x1) / 2, (EAVE + RIDGE) / 2, z, 0, 0, -th, len, 0.03, 1.0);
    }
    c("vc-metal", CYL(0.05, EXPO.z1 - EXPO.z0, 8), 0xb9bec4, RIDGE_X, RIDGE + 0.02, (EXPO.z0 + EXPO.z1) / 2, 0, Math.PI / 2); // the ridge bar
    // the gables (each face drawn both ways) and the valance: red and saffron panels round the eaves
    const tri = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-run - 0.1, 0), new THREE.Vector2(run + 0.1, 0), new THREE.Vector2(0, rise)]));
    for (const z of [EXPO.z0, EXPO.z1]) for (const ry of [0, Math.PI]) c("vc", tri, 0xf0e6d2, RIDGE_X, EAVE, z, ry);
    const valance = (horizontal: boolean, fixed: number, a0: number, a1: number) => {
      const n = Math.round((a1 - a0) / 0.6);
      for (let k = 0; k < n; k++) {
        const a = a0 + ((k + 0.5) * (a1 - a0)) / n, col = k % 2 ? 0xe0a526 : 0xb8322a;
        if (horizontal) c("vc", BOX, col, a, EAVE - 0.18, fixed, 0, 0, 0, (a1 - a0) / n, 0.36, 0.03);
        else c("vc", BOX, col, fixed, EAVE - 0.18, a, 0, 0, 0, 0.03, 0.36, (a1 - a0) / n);
      }
    };
    valance(false, EXPO.x0, EXPO.z0, EXPO.z1); valance(false, EXPO.x1, EXPO.z0, EXPO.z1); valance(true, EXPO.z1, EXPO.x0, EXPO.x1);
    valance(true, EXPO.z0, EXPO.x0, 5.4); valance(true, EXPO.z0, 11.0, EXPO.x1); // the entrance stays open under the banner
    c("vc", rbox(5.4, 0.9, 0.05, 0.02), 0x0f2f66, RIDGE_X, 3.12, EXPO.z0 - 0.04); // the banner's backing
    quad(R_BANNER, RIDGE_X, 3.12, EXPO.z0 - 0.07, Math.PI, 5.2, 0.81);
    c("flat", BOX, 0x8c2f2a, RIDGE_X, Y + 0.004, (EXPO.z0 + SCREEN[2]) / 2, 0, 0, 0, 4.2, 0.01, SCREEN[2] - EXPO.z0 - 0.6); // the carpet
    // the stalls: a desk with a cloth skirt and a monitor, a poster board behind
    STALLS.forEach((s, i) => {
      desk(s.x, s.z, s.ry); monitor(s.x, s.z, s.ry, i !== 2);
      const [sx, sz] = at(s, 0, 0.385); c("vc", BOX, i === 2 ? 0xe8407e : blue, sx, 0.37, sz, s.ry, 0, 0, 1.52, 0.7, 0.02);
      for (const lx of [-0.82, 0.82]) { const [px, pz] = at(s, lx, -1.0); c("vc-metal", CYL(0.03, 2.4), metal, px, 1.2, pz); }
      const [bx, bz] = at(s, 0, -1.0); c("vc", BOX, 0x2b2f35, bx, 1.75, bz, s.ry, 0, 0, 1.7, 1.2, 0.04);
      const [qx, qz] = at(s, 0, -0.975); quad(R_STALL[i], qx, 1.75, qz, s.ry, 1.6, 1.1);
      for (let k = 0; k < 3; k++) { const [fx, fz] = at(s, -0.55 + k * 0.08, 0.15); c("vc", BOX, [0xfbfaf4, 0xffd447, 0x9fd8ff][k], fx, 0.762, fz, s.ry + 0.1 * (k - 1), 0, 0, 0.15, 0.004, 0.21); } // flyers
    });
    { const { y, lz } = glassCentre(), [dx, dz] = at(MY_STALL, 0, lz); quad(R_DEMO, dx, y, dz, MY_STALL.ry, 0.608, 0.374, true, -0.14); } // your demo, glowing
    // the big screen on a truss, with speakers either side
    for (const x of [6.2, 10.2]) c("vc-metal", BOX, 0x3a3d42, x, 1.6, SCREEN[2] + 0.06, 0, 0, 0, 0.12, 3.2, 0.12);
    c("vc-metal", BOX, 0x3a3d42, SCREEN[0], 3.25, SCREEN[2] + 0.06, 0, 0, 0, 4.2, 0.12, 0.12);
    c("vc", rbox(4.0, 2.3, 0.12, 0.03), 0x15171c, SCREEN[0], SCREEN[1], SCREEN[2] + 0.06);
    quad(R_SCREEN, SCREEN[0], SCREEN[1], SCREEN[2] - 0.005, Math.PI, 3.8, 2.14, true);
    for (const x of [5.6, 10.8]) { c("vc", rbox(0.5, 1.1, 0.45, 0.03), 0x1b1b22, x, 0.55, SCREEN[2] - 0.2); c("vc-metal", CYL(0.14, 0.02, 16), 0x55595f, x, 0.75, SCREEN[2] - 0.43, 0, Math.PI / 2); }
  }

  // ---- the basketball court ----
  {
    const { x0, x1, z0, z1 } = COURT, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, L = 0xe8eef0, ly = Y + 0.008;
    c("flat", BOX, 0x8a847a, cx, Y / 2 + 0.001, cz, 0, 0, 0, x1 - x0 + 0.6, Y, z1 - z0 + 0.6); // the concrete apron
    c("flat", BOX, 0x7d7a74, cx, Y / 2 + 0.003, cz, 0, 0, 0, x1 - x0, Y, z1 - z0); // the painted court
    for (const x of [x0 + 0.3, x1 - 0.3]) c("flat", BOX, L, x, ly, cz, 0, 0, 0, 0.05, 0.002, z1 - z0 - 0.6);
    for (const z of [z0 + 0.3, z1 - 0.3]) c("flat", BOX, L, cx, ly, z, 0, 0, 0, x1 - x0 - 0.6, 0.002, 0.05);
    const ft = z1 - 0.3 - 5.8; // the free-throw line
    for (const x of [HOOP_X - 2.45, HOOP_X + 2.45]) c("flat", BOX, L, x, ly, (ft + z1 - 0.3) / 2, 0, 0, 0, 0.05, 0.002, z1 - 0.3 - ft);
    c("flat", BOX, 0x8f4a3a, HOOP_X, ly - 0.003, (ft + z1 - 0.3) / 2, 0, 0, 0, 4.85, 0.002, z1 - 0.3 - ft); // the key, painted
    c("flat", BOX, L, HOOP_X, ly, ft, 0, 0, 0, 4.9, 0.002, 0.05);
    c("flat", new THREE.RingGeometry(1.775, 1.825, 40), L, HOOP_X, ly, ft, 0, -Math.PI / 2);
    c("flat", new THREE.RingGeometry(1.775, 1.825, 32, 1, Math.PI, Math.PI), L, HOOP_X, ly, z0 + 0.3, 0, -Math.PI / 2); // half the centre circle
    // the hoop: post, arm, backboard with its square, the rim and the net
    c("vc-metal", CYL(0.09, 3.5, 12), 0x2f5f9a, HOOP_X, 1.75, 40.4); solidPost(HOOP_X, 40.4, 0.17);
    c("vc", CYL(0.16, 1.2, 12), 0x1b1b22, HOOP_X, 0.6, 40.4); // the padding
    c("vc-metal", BOX, 0x2f5f9a, HOOP_X, 3.3, 40.0, 0, 0, 0, 0.1, 0.1, 0.8);
    c("vc", rbox(1.8, 1.05, 0.05, 0.015), 0xf4f4f0, HOOP_X, 3.42, 39.6);
    for (const [dx, dy, w, h] of [[0, 3.06, 0.6, 0.05], [0, 3.45, 0.6, 0.05], [-0.28, 3.255, 0.05, 0.44], [0.28, 3.255, 0.05, 0.44]]) c("vc", BOX, 0xc0392b, HOOP_X + dx, dy, 39.57, 0, 0, 0, w, h, 0.01);
    c("vc-metal", new THREE.TorusGeometry(0.23, 0.012, 6, 24), 0xff6a1a, HOOP_X, 3.05, 39.33, 0, Math.PI / 2);
    c("vc", new THREE.CylinderGeometry(0.23, 0.15, 0.4, 12, 1, true), 0xf2f2f2, HOOP_X, 2.85, 39.33);
    c("vc", BALL, 0xd8641f, HOOP_X + 0.4, 0.12, ft + 0.3, 0, 0, 0, 0.12, 0.12, 0.12); // a ball at the line
    // the bench (the sketch is under it)
    c("vc", rbox(0.45, 0.06, 1.8, 0.02), wood, -13.0, 0.45, 28);
    for (const dz of [-0.75, 0.75]) c("vc-metal", BOX, metal, -13.0, 0.22, 28 + dz, 0, 0, 0, 0.42, 0.44, 0.06);
  }

  // ---- the canteen and the library: plastered side walls, a tin roof, open to the east ----
  const shed = (a: typeof CANTEEN, sign: R, signW: number) => {
    const w = a.x1 - a.x0, cx = (a.x0 + a.x1) / 2, cz = (a.z0 + a.z1) / 2;
    c("flat", BOX, 0x8f8a80, cx, Y / 2 + 0.001, cz, 0, 0, 0, w, Y, a.z1 - a.z0); // the concrete floor
    for (const z of [a.z0 + TW / 2, a.z1 - TW / 2]) {
      c("brick", BOX, BRICK[0], cx, ROOF_Y / 2, z, 0, 0, 0, w, ROOF_Y, TW);
      c("vc", BOX, 0x857f73, cx, 2.5, z, 0, 0, 0, w + 0.02, 0.12, TW + 0.04); // the concrete band
      c("vc", BOX, 0x8f8a80, cx, 0.25, z, 0, 0, 0, w + 0.02, 0.5, TW + 0.04); // the plinth
    }
    c("vc", BOX, 0x8c4a37, cx + 0.1, ROOF_Y + 0.05, cz, 0, 0, -0.04, w + 0.4, 0.05, a.z1 - a.z0 + 0.3); // the painted tin roof, falling to the front
    for (let z = a.z0 - 0.1; z <= a.z1 + 0.1; z += 0.3) c("vc", BOX, 0x7b3f2f, cx + 0.1, ROOF_Y + 0.085, z, 0, 0, -0.04, w + 0.4, 0.025, 0.05); // its corrugations
    c("vc", BOX, 0x4b3223, a.x1 + 0.28, ROOF_Y - 0.12, cz, 0, 0, 0, 0.06, 0.3, a.z1 - a.z0 + 0.3); // the fascia
    quad(sign, a.x1 + 0.32, ROOF_Y - 0.42, cz, Math.PI / 2, signW, (signW * sign[3]) / sign[2]);
  };
  shed(CANTEEN, R_CANTEEN, 2.4);
  {
    // the counter, the kettle on its stove, samosas, jars and steel glasses; the menu on the wall behind the dai
    // the kit's kitchen units (cabinets, drawers, sink, oven) under the worktop; no kit piece is a steel serving counter, so the top slab stays code-made
    if (!counterRun(-12.8, 4.8, ["cabinet", "counter", "counter", "sink", "counter", "counter", "oven", "counter", "cabinet"], -Math.PI / 2)) c("vc", rbox(0.7, 0.95, 5.2, 0.03), 0xc9bfae, -12.8, 0.475, 7.4);
    furnish("fridge", -14.15, 10.65, -Math.PI / 2); furnish("plant2", -14.2, 3.95); furnish("plant1", -8.95, 3.95); furnish("bin", -9.0, 10.95); furnish("bin", -14.3, 4.45); // the dai's fridge, plants and bins (the CC0 interior, if in)
    c("vc", rbox(0.8, 0.06, 5.3, 0.02), 0x4b3b2e, -12.8, 0.98, 7.4);
    c("vc", BOX, 0x2b2f35, -12.8, 1.05, 5.4, 0, 0, 0, 0.42, 0.08, 0.36);
    c("vc-metal", new THREE.CylinderGeometry(0.13, 0.16, 0.28, 16), 0xc9ccd0, -12.8, 1.23, 5.4);
    c("vc-metal", new THREE.CylinderGeometry(0.06, 0.13, 0.06, 16), 0xc9ccd0, -12.8, 1.4, 5.4);
    c("vc-metal", new THREE.CylinderGeometry(0.015, 0.03, 0.22, 8), 0xc9ccd0, -12.62, 1.28, 5.4, 0, 0, -0.9); // the spout
    c("vc-metal", new THREE.TorusGeometry(0.1, 0.012, 6, 16, Math.PI), 0x3a3d42, -12.8, 1.42, 5.4, Math.PI / 2);
    c("vc-metal", BOX, 0xc9ccd0, -12.8, 1.025, 8.0, 0, 0, 0, 0.46, 0.03, 0.34); // the samosa tray
    for (let k = 0; k < 9; k++) c("vc", new THREE.ConeGeometry(0.055, 0.07, 3), 0xc68a3c, -12.95 + (k % 3) * 0.14, 1.065, 7.88 + Math.floor(k / 3) * 0.12, rnd() * 3, Math.PI / 2);
    for (let k = 0; k < 3; k++) { c("k-glass", CYL(0.09, 0.22, 12), 0x9fb8c4, -12.8, 1.12, 9.0 + k * 0.28); c("vc", CYL(0.092, 0.03, 12), 0xb8322a, -12.8, 1.245, 9.0 + k * 0.28); }
    for (let k = 0; k < 6; k++) c("vc-metal", new THREE.CylinderGeometry(0.03, 0.025, 0.08, 10), 0xd5d8dc, -12.7 - (k % 2) * 0.08, 1.05, 6.4 + Math.floor(k / 2) * 0.08);
    quad(R_MENU, CANTEEN.x0 + 0.02, 2.05, 7.4, Math.PI / 2, 1.2, 0.8);
    // two tables with benches
    for (const z of [5.4, 9.4]) {
      if (!furnish("kdesk", -10.3, z)) { // the kit table, else the code-made one
        c("vc", rbox(1.6, 0.05, 0.8, 0.02), 0x8a6a46, -10.3, 0.76, z);
        for (const [dx, dz] of [[-0.7, -0.32], [0.7, -0.32], [-0.7, 0.32], [0.7, 0.32]]) c("vc-metal", BOX, metal, -10.3 + dx, 0.37, z + dz, 0, 0, 0, 0.04, 0.74, 0.04);
      }
      for (const s of [-1, 1]) {
        c("vc", rbox(1.6, 0.05, 0.32, 0.02), wood, -10.3, 0.45, z + s * 0.75);
        for (const dx of [-0.65, 0.65]) c("vc-metal", BOX, metal, -10.3 + dx, 0.21, z + s * 0.75, 0, 0, 0, 0.04, 0.42, 0.28);
      }
      for (let k = 0; k < 2; k++) c("vc-metal", new THREE.CylinderGeometry(0.03, 0.025, 0.08, 10), 0xd5d8dc, -10.6 + k * 0.5, 0.815, z + 0.1 * (k ? 1 : -1)); // chiya glasses
    }
  }
  shed(LIBRARY, R_LIB, 1.9);
  {
    // shelves of books along the west wall, a low shelf on the north wall, the reading table, the librarian's desk
    const BOOKS = [0x8c2f2a, 0x1f4e8c, 0x2f6b3a, 0xc9a24a, 0x5b2a86, 0x3a3d42, 0xb8875a, 0x9a4634];
    const shelf = (x: number, z: number, ry: number, len: number, h: number) => {
      const s = { x, z, ry }, rows = Math.round(h / 0.42);
      const [bx, bz] = at(s, 0, -0.19); c("vc", BOX, 0x5e4128, bx, h / 2, bz, ry, 0, 0, len, h, 0.03);
      for (const lx of [-len / 2, len / 2]) { const [px, pz] = at(s, lx, 0); c("vc", BOX, 0x6b4a2e, px, h / 2, pz, ry, 0, 0, 0.03, h, 0.4); }
      for (let r = 0; r <= rows; r++) {
        const y = 0.06 + (r * (h - 0.1)) / rows; const [px, pz] = at(s, 0, 0); c("vc", BOX, 0x6b4a2e, px, y, pz, ry, 0, 0, len, 0.025, 0.4);
        if (r === rows) break;
        for (let lx = -len / 2 + 0.04; lx < len / 2 - 0.06;) {
          const bw = 0.035 + rnd() * 0.045, bh = 0.22 + rnd() * 0.1, tilt = rnd() < 0.06 ? 0.25 : 0; const [qx, qz] = at(s, lx + bw / 2, 0.02);
          c("vc", BOX, BOOKS[Math.floor(rnd() * BOOKS.length)], qx, y + 0.0125 + bh / 2, qz, ry, 0, tilt, bw, bh, 0.26);
          lx += bw + 0.004 + (rnd() < 0.08 ? 0.08 : 0);
        }
      }
    };
    shelf(-14.35, 14.75, Math.PI / 2, 2.3, 2.3); shelf(-14.35, 17.25, Math.PI / 2, 2.3, 2.3); // facing +x
    shelf(-12.15, 13.55, 0, 3.4, 1.6); // facing +z
    if (!furnish("kdesk", -11.85, 15.4)) { // the kit table, else the code-made one
      c("vc", rbox(1.9, 0.05, 0.9, 0.02), 0x8a6a46, -11.8, 0.76, 15.4);
      for (const [dx, dz] of [[-0.85, -0.38], [0.85, -0.38], [-0.85, 0.38], [0.85, 0.38]]) c("vc", BOX, 0x6b4a2e, -11.8 + dx, 0.37, 15.4 + dz, 0, 0, 0, 0.05, 0.74, 0.05);
    }
    for (const [x, z] of [[-12.4, 14.5], [-11.2, 14.5], [-12.4, 16.3], [-11.2, 16.3]]) { // the kit chairs, else stools
      if (!interiorNow()) { c("vc", CYL(0.17, 0.05, 14), wood, x, 0.45, z); c("vc-metal", CYL(0.025, 0.43), metal, x, 0.215, z); }
      else chair(x, z < 15.4 ? z + 0.1 : z - 0.1, z < 15.4 ? Math.PI : 0);
    }
    furnish("desklamp", -11.2, 15.1, 0.3, 0.77); furnish("plant2", -9.8, 13.75); furnish("floorlamp", -9.85, 18.3); // a lamp on the table, a plant and a reading lamp (the CC0 interior, if in)
    if (furnish("bookshelf", -11.0, LIBRARY.z1 - TW - 0.19, 0)) { const br = seeded(17); // the south wall's shelf, its books from their own seed (the layout's rnd() untouched)
      for (const [k, sy] of [0.333, 0.646, 0.96, 1.274, 1.588].entries()) for (let x = -11.5 + (k % 2) * 0.1; x < -10.58; ) {
        const t = 0.03 + br() * 0.03, h = 0.2 + br() * 0.08; c("vc", BOX, BOOKS[Math.floor(br() * 8)], x + t / 2, sy + h / 2, LIBRARY.z1 - TW - 0.19, 0, 0, 0, t, h, 0.24);
        x += t + (br() < 0.12 ? 0.12 : 0.004);
      }
    }
    // the notebook where your first game idea lives (and a pencil), an open book, a pile
    c("vc", BOX, 0x2a4f8a, -11.2, 0.795, 15.72, 0.2, 0, 0, 0.21, 0.02, 0.15);
    c("vc", CYL(0.004, 0.16, 6), 0xe0a526, -11.05, 0.81, 15.6, 0.9, 0, Math.PI / 2);
    c("vc", BOX, 0xf1ead8, -12.3, 0.79, 15.3, -0.15, 0, 0, 0.34, 0.012, 0.22);
    for (let k = 0; k < 4; k++) c("vc", BOX, BOOKS[k * 2], -12.6, 0.8 + k * 0.035, 15.05, rnd() * 0.4 - 0.2, 0, 0, 0.24, 0.032, 0.17);
    desk(-12.9, 17.6); chair(-12.9, 18.35);
    for (let k = 0; k < 5; k++) c("vc", BOX, BOOKS[(k * 3) % 8], -13.4, 0.79 + k * 0.035, 17.45, rnd() * 0.3, 0, 0, 0.22, 0.032, 0.16);
  }

  // ---- the notice board on the main path ----
  {
    const { x, z } = NOTICE;
    for (const dz of [-0.9, 0.9]) c("vc", BOX, 0x5e4128, x + 0.02, 1.1, z + dz, 0, 0, 0, 0.08, 2.2, 0.08);
    c("vc", BOX, 0x5e4128, x + 0.03, 1.55, z, 0, 0, 0, 0.05, 1.2, 1.86);
    c("vc", rbox(0.3, 0.06, 2.0, 0.02), 0x4b3b2e, x, 2.2, z); // a little roof over it
    quad(R_NOTICE, x - 0.003, 1.55, z, -Math.PI / 2, 1.76, 1.1);
  }

  // ---- the five finds ----
  {
    const [ux, uy, uz] = FINDS.usb; c("vc", BOX, 0x1b1b22, ux, uy, uz, 0.6, 0, 0, 0.06, 0.012, 0.02); c("vc-metal", BOX, 0xc9ccd0, ux + 0.035 * Math.cos(0.6), uy, uz - 0.035 * Math.sin(0.6), 0.6, 0, 0, 0.014, 0.008, 0.016);
    const [sx, sy, sz] = FINDS.sketch; c("vc", BOX, 0xf1ead8, sx, sy, sz, 0.3, 0, 0, 0.297, 0.003, 0.21);
    for (let k = 0; k < 5; k++) c("vc", BOX, 0x2b2f35, sx - 0.08 + k * 0.04, sy + 0.002, sz - 0.03 + (k % 2) * 0.05, 0.3 + k * 0.4, 0, 0, 0.06 + (k % 3) * 0.02, 0.001, 0.006); // pencil lines
    const [kx, ky, kz] = FINDS.cat; // curled up asleep along the wall top
    c("vc", BALL, 0xc98a4b, kx, ky + 0.1, kz, 0, 0, 0, 0.21, 0.1, 0.12);
    c("vc", BALL, 0xc98a4b, kx + 0.19, ky + 0.09, kz - 0.03, 0, 0, 0, 0.075, 0.07, 0.07);
    for (const dz of [-0.035, 0.035]) c("vc", new THREE.ConeGeometry(0.025, 0.05, 4), 0xb5773c, kx + 0.2, ky + 0.165, kz - 0.03 + dz);
    c("vc", new THREE.TorusGeometry(0.15, 0.022, 6, 12, Math.PI), 0xa86a34, kx, ky + 0.03, kz, 0, Math.PI / 2); // the tail, round the front
    for (let k = 0; k < 3; k++) c("vc", BOX, 0x9a5f2c, kx - 0.1 + k * 0.08, ky + 0.19, kz, 0, 0, 0, 0.025, 0.012, 0.2); // stripes
    const [bx, by, bz] = FINDS.ball; c("vc", BALL, 0x9b1c1c, bx, by, bz, 0, 0, 0, 0.036, 0.036, 0.036); c("vc", new THREE.TorusGeometry(0.036, 0.004, 4, 16), 0xf2f2f2, bx, by, bz, 0.4);
    const [ex, ey, ez] = FINDS.key; c("vc-metal", new THREE.TorusGeometry(0.02, 0.003, 4, 12), 0xc9ccd0, ex, ey, ez, 0, Math.PI / 2);
    c("vc-metal", BOX, 0xc9ccd0, ex + 0.05, ey, ez, 0, 0, 0, 0.05, 0.004, 0.012); c("vc", BOX, 0x1b1b22, ex + 0.02, ey + 0.002, ez, 0, 0, 0, 0.025, 0.007, 0.02);
  }

  // the atlas: painted now, the owner's thumbnails drawn in when they load (if this build is still the current one)
  const cv = document.createElement("canvas"); cv.width = AW; cv.height = AH;
  const g = cv.getContext("2d", { willReadFrequently: true });
  if (g) paintAtlas(g);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const thumb = (id: string, x: number, y: number, w: number, h: number) => {
    if (!g || typeof Image === "undefined") return;
    const img = new Image();
    img.onload = () => { if (me !== gen) return; drawThumb(g, img, x, y, w, h); tex.needsUpdate = true; };
    img.src = localThumb(id);
  };
  STALL_THUMBS.forEach((id, i) => { if (id) { const r = R_STALL[i]; thumb(id, r[0], r[1] + 64, r[2], r[3] - 64); } });
  thumb(VLOGS.next1.id, R_SCREEN[0], R_SCREEN[1], R_SCREEN[2], R_SCREEN[3] - 64);
  const lit = new THREE.Mesh(mergeGeometries(quads)!, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.12 }));
  const glow = new THREE.Mesh(mergeGeometries(glows)!, new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.35, 1.35, 1.35), toneMapped: false }));
  lit.receiveShadow = true; lit.name = "ch2-signs"; glow.name = "ch2-screens";
  scene.add(lit, glow);

  // a faint glint over each find not yet found (one draw call for all five)
  const blob = canvasTexture(64, 64, (bg) => {
    const gr = bg.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,250,220,1)"); gr.addColorStop(0.25, "rgba(255,230,160,.6)"); gr.addColorStop(1, "rgba(255,230,160,0)");
    bg.fillStyle = gr; bg.fillRect(0, 0, 64, 64);
  });
  const ids = Object.keys(FINDS) as (keyof typeof FINDS)[];
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.Float32BufferAttribute(ids.flatMap((k) => [FINDS[k][0], FINDS[k][1] + 0.12, FINDS[k][2]]), 3));
  const pm = new THREE.PointsMaterial({ map: blob, size: 0.32, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 });
  const glints = new THREE.Points(pg, pm); glints.name = "ch2-glints"; glints.frustumCulled = false; scene.add(glints);

  return {
    /** Hides the glints of the finds already found. */
    setFound(found: string[]) {
      const pos = pg.getAttribute("position") as THREE.BufferAttribute;
      ids.forEach((k, i) => pos.setY(i, found.includes(k) ? -50 : FINDS[k][1] + 0.12));
      pos.needsUpdate = true;
    },
    update(t: number) { pm.opacity = 0.45 + 0.4 * Math.max(0, Math.sin(t * 2.6)); },
  };
}
