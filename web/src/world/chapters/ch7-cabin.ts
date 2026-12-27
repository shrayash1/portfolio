import * as THREE from "three";
import { put, tint, rbox, mergeBuckets } from "../engine/build";
import { canvasTexture, kitMats } from "../engine/kit";

// The plane from inside: five rows, seat 27A by the window, and one long view going by outside that the glass also mirrors.
// Code-made: no kit has an aircraft cabin. Everyone faces -z; the window wall is on the left (-x).
export const CABIN = { x: 300, z: -400 };
const ROW = 0.84, WX = -0.4, EYE = 1.21, WIN = 0.46; // the rows' pitch; the window wall; the windows' height and pitch
/** Where a sitter stands against the middle of a seat, here and in the lounge: the clip sits behind its own spot, and any farther back they come out through the backrest. */
export const SIT = -0.22;
/** 27A: where you sit (your feet's spot, facing -z), and where your eyes are. */
export const A27: [number, number, number] = [CABIN.x, 0, CABIN.z + SIT];
/** The other seats, by row (0 is yours, - is ahead) and place (0 A, 1 B, 2 C, 3 D …). */
export const seatAt = (row: number, k: number): [number, number, number] => [CABIN.x + (k < 3 ? k * 0.5 : 0.62 + k * 0.5), 0, CABIN.z + row * ROW + SIT];
export type View = "city" | "range" | "sea" | "lights" | "dawn";
const VIEWS: View[] = ["city", "range", "sea", "lights", "dawn"];

const WORLD = `uniform float t, mode, rise; float hs(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + 1.), f.x), f.y); }
float fb(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * ns(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return v; }
float rg(float x, float k){ float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * (1. - abs(2. * ns(vec2(x, k)) - 1.)); x = x * 2.1 + 5.; a *= .5; } return v; }
vec3 view(vec2 q){ float h = q.y - rise; vec3 c; // q: how far along and how high you look; h: over the horizon
  if (mode < .5) { c = mix(vec3(1., .62, .34), vec3(.34, .47, .72), smoothstep(-.02, .7, h)); float hl = rg(q.x * .9 + t * .01, 3.) * .13 - .02; c = mix(c, vec3(.42, .36, .42), step(h, hl));
    if (h < 0.) { float d = .5 / (.03 - h); vec2 g = vec2(q.x * d + t * 1.1, d) * 2.2, i = floor(g); float b = hs(i), e = step(.12, fract(g.x)) * step(.14, fract(g.y)); vec3 land = mix(vec3(.3, .3, .16), vec3(.42, .4, .22), ns(g * .23)), roof = mix(vec3(.62, .3, .2), vec3(.75, .68, .6), hs(i + 3.)) * (.7 + .5 * hs(i + 9.)); c = mix(mix(land, roof, e * step(.35, b)), vec3(.86, .56, .4), smoothstep(1.5, 9., d)); } }
  else if (mode < 1.5) { c = mix(vec3(1.05, .6, .36), vec3(.3, .42, .72), smoothstep(-.05, .75, h)); for (int k = 0; k < 3; k++) { float f = float(k), s = 1.15 - f * .33, x = q.x * (.8 + f * .5) + t * (.018 + f * .022) + f * 9., r = (rg(x, 2. + f * 5.) - .28) * (.62 - f * .12) - f * .16;
      if (h < r) { float g = rg(x + .012, 2. + f * 5.) - rg(x - .012, 2. + f * 5.), dn = (r - h), rock = smoothstep(.45, .7, fb(vec2(x * 9., h * 22. + x * 6.)) + dn * .5); vec3 sn = mix(vec3(.42, .42, .62), vec3(1.15, .8, .6), smoothstep(-.09, .09, g + (fb(vec2(x * 14., h * 18.)) - .5) * .16)); c = mix(mix(sn, sn * vec3(.34, .3, .32), rock), vec3(.95, .62, .48), .45 - f * .18); } }
    c = mix(c, vec3(1., .74, .6), smoothstep(-.18, -.5, h + .12 * fb(vec2(q.x * 2. + t * .05, h * 5.)))); }
  else if (mode < 2.5) { c = mix(vec3(.03, .045, .09), vec3(.004, .006, .016), smoothstep(-.05, .8, h)); vec2 g = q * 34., i = floor(g); float s = hs(i); c += step(.955, s) * smoothstep(.16, .02, length(fract(g) - .5)) * vec3(.8, .88, 1.) * step(0., h) * (.4 + .6 * hs(i + 5.)); c = mix(c, vec3(.05, .07, .12), smoothstep(-.02, -.3, h) * (.4 + .8 * fb(vec2(q.x * 3. + t * .08, h * 9.)))); }
  else if (mode < 3.5) { c = mix(vec3(.06, .055, .08), vec3(.006, .009, .02), smoothstep(-.03, .5, h)); if (h < 0.) { float d = .45 / (.025 - h); vec2 g = vec2(q.x * d + t * 1.5, d) * 3.4, i = floor(g), f = fract(g) - .5; float s = hs(i), rd = max(step(.86, hs(vec2(i.y, 3.))), step(.88, hs(vec2(i.x, 7.)))), r = .1 + .012 * d;
      c = vec3(.012, .013, .02) + (step(.55, s) * .7 + rd * 1.5) * smoothstep(r + .1, r * .3, length(f - (vec2(hs(i + 1.), hs(i + 2.)) - .5) * .5)) * mix(vec3(1.9, 1., .42), vec3(1.5, 1.6, 1.8), step(.9, hs(i + 4.))); c = mix(c, vec3(.2, .13, .08), smoothstep(2., 14., d)); } }
  else { c = mix(vec3(1.35, .66, .34), vec3(.36, .48, .78), smoothstep(-.02, .62, h)); c += vec3(1.6, .8, .35) * exp(-22. * length((q - vec2(.42, rise + .03)) * vec2(1., 1.3))) + vec3(.5, .22, .08) * exp(-3.5 * length(q - vec2(.42, rise))); float cl = fb(vec2(q.x * 1.6 + t * .03, h * 7.)); c = mix(c, vec3(1.25, .72, .56), smoothstep(.5, .72, cl) * smoothstep(.45, .02, abs(h - .12)) * .7);
    if (h < 0.) { float d = .4 / (.03 - h); vec2 g = vec2(q.x * d + t * .8, d); c = mix(mix(vec3(.13, .15, .12), vec3(.26, .22, .16), step(.5, hs(floor(g * 1.3)))), vec3(1.05, .6, .42), smoothstep(.8, 7., d)); } }
  return c; }`;

export function buildCabin(scene: THREE.Scene) {
  const g = new THREE.Group(); g.name = "set-cabin"; g.visible = false; g.position.set(CABIN.x, 0, CABIN.z); scene.add(g);
  const doc = typeof document !== "undefined", u = { t: { value: 0 }, mode: { value: 0 }, rise: { value: 0 } };
  const BOX = new THREE.BoxGeometry(1, 1, 1), c = (key: string, geo: THREE.BufferGeometry, color: number, ...a: number[]) => put(key, tint(geo, color), ...(a as [number, number, number]));
  const WALL = 0xdcd8cf, TRIM = 0xc4c0b8, NAVY = 0x27375a, SEAM = 0x1a2540, L = 6;
  // the walls, their windows cut out; a lining ring round each, inside and out
  const hole = (w: number, h: number, r: number, x = 0, y = 0) => { const p = new THREE.Path(), a = w / 2, b = h / 2; p.moveTo(x - a + r, y - b); p.lineTo(x + a - r, y - b); p.absarc(x + a - r, y - b + r, r, -Math.PI / 2, 0, false); p.lineTo(x + a, y + b - r); p.absarc(x + a - r, y + b - r, r, 0, Math.PI / 2, false); p.lineTo(x - a + r, y + b); p.absarc(x - a + r, y + b - r, r, Math.PI / 2, Math.PI, false); p.lineTo(x - a, y - b + r); p.absarc(x - a + r, y - b + r, r, Math.PI, Math.PI * 1.5, false); return new THREE.Path(p.getPoints(10).slice(0, -1)); }; // (its last point is its first: twice there, the bevel gets a notch)
  const wall = new THREE.Shape([new THREE.Vector2(-L / 2, 0), new THREE.Vector2(L / 2, 0), new THREE.Vector2(L / 2, 1.72), new THREE.Vector2(-L / 2, 1.72)]), rims: number[] = [];
  for (let z = -WIN * 5 - 0.1; z < L / 2 - 0.25; z += WIN) { rims.push(z); wall.holes.push(hole(0.27, 0.4, 0.12, z, EYE)); } // (one of them right where a camera outside sees your face)
  const side = new THREE.ExtrudeGeometry(wall, { depth: 0.07, bevelEnabled: false, curveSegments: 10 }).rotateY(-Math.PI / 2); // (its x is now the cabin's z, its depth goes outward)
  const ring = new THREE.Shape(hole(0.35, 0.48, 0.155).getPoints()); ring.holes.push(hole(0.26, 0.39, 0.115)); const rim = new THREE.ExtrudeGeometry(ring, { depth: 0.016, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 10 }).rotateY(-Math.PI / 2);
  c("skin", side, 0x9fa3aa, WX, 0, 0); c("k-in", side, WALL, 3.79, 0, 0); for (const z of rims) { c("k-in", rim, 0xf0ede6, WX + 0.018, EYE, z); c("skin", rim, 0x858a92, WX - 0.062, EYE, z); c("k-in", BOX, 0xe9e5dc, WX + 0.02, EYE + 0.18, z, 0, 0, 0, 0.012, 0.05, 0.25); } // (the blinds, up)
  for (let z = -L / 2 + 0.2; z < L / 2; z += 0.84) { c("k-in", BOX, 0xb7b2a8, WX + 0.003, 0.86, z, 0, 0, 0, 0.006, 1.7, 0.006); c("skin", BOX, 0xa9adb3, WX - 0.072, 0.86, z, 0, 0, 0, 0.006, 1.7, 0.008); }
  c("skin", BOX, 0x5a1f35, WX - 0.073, 0.72, 0, 0, 0, 0, 0.006, 0.07, L); c("k-in", BOX, 0x8f8b84, WX + 0.02, 0.2, 0, 0, 0, 0, 0.04, 0.4, L); // our own stripe down the outside
  // overhead: the bins and their latches, the panel with the reading lamps, the ceiling and its light, the aisle carpet
  for (const s of [-1, 1]) { const x = s < 0 ? 0.02 : 3.36;
    for (let k = 0; k < 6; k++) { c("k-in", rbox(0.84, 0.44, 0.985, 0.1), 0xe6e2d9, x, 1.96, -2.5 + k); c("k-in-metal", rbox(0.1, 0.022, 0.012, 0.005), 0x9aa0a6, x + s * -0.4, 1.8, -2.5 + k, Math.PI / 2); }
    c("k-in", rbox(0.7, 0.05, L, 0.02), TRIM, x, 1.72, 0); for (let r = -2; r <= 2; r++) for (const d of [-0.18, 0, 0.18]) c("k-in-metal", new THREE.CylinderGeometry(0.022, 0.022, 0.02, 12), 0x8e949c, x + d, 1.692, r * ROW - 0.3); }
  c("k-in", BOX, 0xe9e6df, 1.69, 2.32, 0, 0, 0, 0, 2.8, 0.05, L); for (const x of [0.52, 2.86]) c("cove", rbox(0.09, 0.05, L - 0.2, 0.02), 0xffffff, x, 2.24, 0);
  c("k-in", BOX, 0x2f3442, 1.7, -0.01, 0, 0, 0, 0, 4.4, 0.02, L); c("k-in", BOX, 0x46506a, 1.56, 0.004, 0, 0, 0, 0, 0.5, 0.01, L); for (const x of [1.3, 1.82]) c("cove", BOX, 0xffffff, x, 0.008, 0, 0, 0, 0, 0.018, 0.006, L - 0.4);
  for (const s of [-1, 1]) c("k-in", BOX, 0xd3cfc6, 1.69, 1.15, s * (L / 2 + 0.02), 0, 0, 0, 4.4, 2.4, 0.05); // the bulkheads
  // the seats: a shell, two cushions, a winged headrest under its cloth, arms, a pocket, a screen in the back; yours and the row ahead apart (a camera may need their place)
  const seat = (key: string, x: number, z: number) => {
    const m = key === "" ? "k-in" : key;
    c(m, rbox(0.45, 0.13, 0.46, 0.05), NAVY, x, 0.41, z - 0.02); c(m, rbox(0.44, 0.66, 0.12, 0.05), NAVY, x, 0.78, z + 0.27, 0, 0.11); c(m, rbox(0.42, 0.2, 0.09, 0.04), 0x31446e, x, 1.17, z + 0.29, 0, 0.11); c(m, rbox(0.3, 0.17, 0.02, 0.01), 0xe8e3d6, x, 1.18, z + 0.243, 0, 0.11);
    for (const s of [-1, 1]) c(m, rbox(0.06, 0.18, 0.1, 0.03), 0x31446e, x + s * 0.2, 1.17, z + 0.265, s * -0.35, 0.11);
    for (const dy of [0.6, 0.78, 0.96]) c(m, BOX, SEAM, x, dy, z + 0.217 + (dy - 0.78) * 0.11, 0, 0.11, 0, 0.4, 0.006, 0.008);
    c(m, rbox(0.43, 0.72, 0.035, 0.015), 0x474b55, x, 0.82, z + 0.345, 0, 0.11); c(m, rbox(0.36, 0.2, 0.03, 0.01), 0x2b2e36, x, 0.56, z + 0.35, 0, 0.11); c(m, rbox(0.38, 0.028, 0.03, 0.01), 0xb7bac0, x, 0.8, z + 0.375, 0, 0.11);
    for (const s of [-1, 1]) c(m, rbox(0.045, 0.04, 0.34, 0.015), 0x3a3f4b, x + s * 0.25, 0.63, z + 0.03); c(m, BOX, 0x8e949c, x, 0.17, z + 0.05, 0, 0, 0, 0.4, 0.34, 0.05);
  };
  for (let r = -2; r <= 2; r++) for (let k = 0; k < 6; k++) seat(r === -1 && k < 3 ? "ahead" : "", (k < 3 ? k * 0.5 : 0.62 + k * 0.5), r * ROW);
  const cove = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const all = kitMats(), set = mergeBuckets(g, { "k-in": all["k-in"], "k-in-metal": all["k-in-metal"], ahead: all["k-in"], cove, skin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.1 }) });
  // the seat-back map in front of you: where the little plane has got to
  const map = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.15), new THREE.MeshBasicMaterial({ color: 0x9fb4d8, map: doc ? canvasTexture(320, 192, (q) => { q.fillStyle = "#081226"; q.fillRect(0, 0, 320, 192); q.fillStyle = "#1c3a55"; for (const [x, y, w, h] of [[232, 60, 50, 34], [150, 40, 90, 30], [40, 62, 52, 40], [66, 100, 24, 44], [150, 84, 44, 56]]) { q.beginPath(); q.ellipse(x, y, w, h * 0.7, 0.2, 0, 7); q.fill(); }
    q.strokeStyle = "#f2b14a"; q.lineWidth = 3; q.setLineDash([7, 5]); q.beginPath(); q.moveTo(250, 78); q.quadraticCurveTo(150, -6, 62, 72); q.stroke(); q.setLineDash([]); q.fillStyle = "#fff"; q.beginPath(); q.arc(250, 78, 5, 0, 7); q.arc(62, 72, 5, 0, 7); q.fill(); q.font = "600 15px sans-serif"; q.fillText("Kathmandu", 226, 102); q.fillText("Washington", 24, 98); q.fillStyle = "#f2b14a"; q.font = "26px sans-serif"; q.fillText("✈", 126, 40); }) : null, toneMapped: false }));
  map.position.set(0, 0.98, -ROW + 0.392); map.rotation.x = -0.11; g.add(map);
  // outside: the long view, and its reflection in the panes (seen from out there, your face behind it)
  const V = "varying vec2 q; varying vec3 at, eye; void main(){ vec4 w = modelMatrix * vec4(position, 1.); at = w.xyz; eye = cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }";
  const far = new THREE.Mesh(new THREE.PlaneGeometry(90, 44).rotateY(Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: `varying vec3 at, eye; ${WORLD} void main(){ vec3 d = normalize(at - eye); gl_FragColor = vec4(view(vec2(-d.z, d.y) / max(.15, -d.x)), 1.); }` }));
  far.position.set(-26, 1, 0); far.frustumCulled = false; far.name = "outside"; g.add(far);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.6).rotateY(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: V, fragmentShader: `varying vec3 at, eye; ${WORLD} void main(){ vec3 d = normalize(at - eye); float f = pow(1. - abs(d.x), 2.); gl_FragColor = vec4(view(vec2(-d.z, d.y) / max(.15, d.x)), .2 + .5 * f); }` })); // (drawn from outside only: its back is culled)
  pane.position.set(WX - 0.045, EYE, 0); pane.renderOrder = 4; pane.name = "panes"; g.add(pane);
  return {
    group: g,
    /** What goes by outside; `rise`: how high the horizon stands in the window (up as the plane banks or drops). */
    view(v: View, rise = 0) { u.mode.value = VIEWS.indexOf(v); u.rise.value = rise; },
    tick(t: number) { u.t.value = t; },
    /** The cabin's own light: its coves' colour, 0 dark .. 1 day. */
    cove(k: number, color = 0xfff0dc) { cove.color.set(color).multiplyScalar(0.05 + 1.15 * k); },
    /** The seats ahead of you, there or taken out for the camera. */
    ahead(on: boolean) { if (set.ahead) set.ahead.visible = on; map.visible = on; },
  };
}
export type Cabin = ReturnType<typeof buildCabin>;

/** A taxi's rear window from the back seat (looking +x through it): the dark frame, the shelf, a garland across the top. Only seen from inside, so there is no car around it. */
export function rearWindow(parent: THREE.Object3D) {
  const g = new THREE.Group(); g.name = "rear-window"; g.visible = false; parent.add(g);
  const c = (geo: THREE.BufferGeometry, color: number, ...a: number[]) => put("k-in", tint(geo, color), ...(a as [number, number, number]));
  const s = new THREE.Shape([new THREE.Vector2(-2.6, -1.5), new THREE.Vector2(2.6, -1.5), new THREE.Vector2(2.6, 1.5), new THREE.Vector2(-2.6, 1.5)]), h = new THREE.Path(), P: [number, number][] = [[-0.62, -0.22], [0.62, -0.22], [0.52, 0.2], [-0.52, 0.2]]; // wider at the bottom, its corners rounded
  P.forEach(([x, y], i) => { const [nx, ny] = P[(i + 1) % 4], [px, py] = P[(i + 3) % 4], k = 0.09, a = Math.hypot(x - px, y - py), b = Math.hypot(nx - x, ny - y), q: [number, number] = [x + ((px - x) / a) * k, y + ((py - y) / a) * k]; if (i) h.lineTo(...q); else h.moveTo(...q); h.quadraticCurveTo(x, y, x + ((nx - x) / b) * k, y + ((ny - y) / b) * k); }); h.closePath();
  s.holes.push(h); c(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 8 }).rotateY(Math.PI / 2), 0x4a4a50, 0, 0, 0);
  c(rbox(0.5, 0.05, 1.5, 0.02), 0x2a2622, -0.24, -0.27, 0); for (const z of [-0.36, 0.36]) c(rbox(0.1, 0.2, 0.26, 0.05), 0x3a2f2a, -0.44, -0.2, z); // the shelf, the seat's headrests
  const BALL = new THREE.SphereGeometry(0.018, 7, 5); for (let i = 0; i <= 26; i++) { const u = i / 26 - 0.5; c(BALL, i % 3 ? 0xf29a1f : 0xe5541c, -0.05, 0.13 + 0.26 * u * u, u * 0.98); } // marigolds
  mergeBuckets(g, kitMats()); return g;
}
