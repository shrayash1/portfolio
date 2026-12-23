import * as THREE from "three";
import { heightfield, wave } from "../engine/nature";
import { rbox } from "../engine/build";
import { qualityNow } from "../engine/renderer";

// Ch.7's big outdoor pictures: the high Himalaya from above, a deck of cloud, a night sea, and the small things that stand at
// a kerb when someone leaves (suitcases, a trolley). Code-made: no kit has mountains, weather or luggage.

/** A high range in 0..1: ridges on ridges, the small ones only where the big ones stand up. */
export function alps(x: number, z: number, seed: number) {
  let v = 0, a = 1, s = 0, w = 1, f = 0.062;
  for (let k = 0; k < 4; k++) {
    const r = (1 - Math.abs(2 * wave(x * f + k * 31, z * f - k * 17, seed + k * 3.7) - 1)) ** 1.7;
    v += r * a * w; s += a; w = Math.min(1, 0.25 + r * 1.3); a *= 0.47; f *= 2.13; [x, z] = [x * 0.8 - z * 0.6, x * 0.6 + z * 0.8];
  }
  return v / s;
}
/** The range under the flight path: summits near `top`, valleys at 0, lower toward the near edge (z0). */
export function himalaya(cx: number, cz: number, w: number, d: number, top: number, seed: number) {
  const n = qualityNow === "lite" ? 0.55 : 1, z0 = cz - d / 2, giants = [[-420, 260, 1.12], [120, 420, 1.12], [560, 200, 1.05], [-60, 40, 0.86], [900, 480, 1.2], [-900, 420, 1.15]];
  const h = (x: number, z: number) => {
    let v = alps(x, z, seed) * 0.95; for (const [gx, gz, g] of giants) { const an = Math.atan2(z - cz - gz, x - cx - gx), q = (Math.hypot(x - cx - gx, (z - cz - gz) * 1.15) / 330) * (1 + 0.2 * Math.cos(an * 3 + gx) + 0.11 * Math.cos(an * 5 + gz)) + 0.1 * (0.5 - alps(x * 3, z * 3, seed + 4)); v = Math.max(v, g * Math.max(0, 1 - q) ** 1.05 * (0.72 + 0.5 * alps(x * 1.7, z * 1.7, seed + 9)) ); }
    return top * v * (0.35 + 0.65 * THREE.MathUtils.smoothstep(z - z0, 0, d * 0.35)) - 8;
  };
  return heightfield(cx, cz, w, d, Math.round((w / 11) * n), Math.round((d / 11) * n), h, (y, steep, x, z) => (y > top * (0.2 + 0.16 * wave(x * 0.6, z * 0.6, 4)) && steep < 0.74 ? 0xf3f5fb : steep > 0.3 ? 0x5d5860 : 0x6f6a60));
}

const FBM = `float hs(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + 1.), f.x), f.y); }
float fb(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * ns(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return v; }`;
/** Cloud from above (or below): soft heaps lit from one side, thinning out toward the horizon. Set `.u.t` each frame. */
export function cloudDeck(x: number, y: number, z: number, r: number, o: { lit: number; shade: number; cover: number; size: number; sun?: [number, number]; alpha?: number }) {
  const u = { t: { value: 0 }, lit: { value: new THREE.Color(o.lit) }, shade: { value: new THREE.Color(o.shade) }, c: { value: new THREE.Vector4(o.cover, o.size, r, o.alpha ?? 0.95) }, sun: { value: new THREE.Vector2(...(o.sun ?? [0.8, -0.6])) }, mid: { value: new THREE.Vector2(x, z) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec3 p; void main(){ vec4 q = modelMatrix * vec4(position, 1.); p = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }",
    fragmentShader: `uniform float t; uniform vec3 lit, shade; uniform vec4 c; uniform vec2 sun, mid; varying vec3 p; ${FBM}
void main(){ vec2 q = p.xz / c.y + t * vec2(.012, .004); float w = fb(q * .5 + 7.), n = fb(q + w), n2 = fb(q + w + sun * .16), d = length(p.xz - mid) / c.z;
  float a = smoothstep(c.x, c.x + .22, n) * (1. - smoothstep(.45, .98, d)) * c.w; if (a < .004) discard;
  gl_FragColor = vec4(mix(shade, lit, clamp(.45 + (n - n2) * 3.2, 0., 1.)), a); }`,
  }));
  m.position.set(x, y, z); m.renderOrder = 3; m.frustumCulled = false; m.name = "cloud-deck"; return Object.assign(m, { u });
}
/** A dark sea from high up: swells and ripples (no picture, so no pattern), the moon broken on them, the sky's colour far out. Set `.u.t` each frame. */
export function nightSea(x: number, z: number, r: number, moon: [number, number]) {
  const a = (moon[0] * Math.PI) / 180, e = (moon[1] * Math.PI) / 180, u = { t: { value: 0 }, m: { value: new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: "varying vec3 p; void main(){ p = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }", fragmentShader: `uniform float t; uniform vec3 m; varying vec3 p; ${FBM}
float hh(vec2 q){ return ns(q * .021 + t * .05) * 5. + ns(q * vec2(.09, .06) - t * .12) * 1.5 + ns(q * vec2(.31, .22) + t * .3) * .42; }
void main(){ vec3 d = p - cameraPosition; float l = length(d); d /= l; vec2 q = p.xz; float e = 1.5 + l * .004, h = hh(q), k = 1. / (1. + l * .0022); vec3 n = normalize(vec3((h - hh(q + vec2(e, 0.))) / e * k, 1., (h - hh(q + vec2(0., e))) / e * k)), f = reflect(d, n);
  float fr = pow(1. - max(dot(-d, n), 0.), 4.), sp = pow(max(dot(f, m), 0.), 90.) * 1.1 + pow(max(dot(f, m), 0.), 12.) * .035;
  vec3 c = mix(vec3(.004, .011, .022), vec3(.035, .05, .085), fr) + vec3(.62, .74, 1.) * sp; gl_FragColor = vec4(mix(c, vec3(.05, .05, .072), smoothstep(400., 1700., l)), 1.); }` }));
  m.position.set(x, 0, z); m.frustumCulled = false; m.name = "night-sea"; return Object.assign(m, { u });
}

type C = (key: string, geo: THREE.BufferGeometry, color: number, ...a: number[]) => void;
const BOX = new THREE.BoxGeometry(1, 1, 1);
/** A hard-shell suitcase standing on its wheels, ribs down its front, the handle up. */
export function suitcase(c: C, x: number, y: number, z: number, ry: number, color: number, s = 1) {
  const cs = Math.cos(ry), sn = Math.sin(ry), at = (dx: number, dy: number, dz: number): [number, number, number, number] => [x + (dx * cs + dz * sn) * s, y + dy * s, z + (dz * cs - dx * sn) * s, ry];
  c("vc", rbox(0.46 * s, 0.66 * s, 0.26 * s, 0.05 * s), color, ...at(0, 0.39, 0));
  for (const dx of [-0.15, -0.05, 0.05, 0.15]) for (const dz of [-0.132, 0.132]) c("vc", rbox(0.03 * s, 0.54 * s, 0.012 * s, 0.005 * s), color, ...at(dx, 0.39, dz));
  for (const dx of [-0.11, 0.11]) c("vc", BOX, 0x9aa0a6, ...at(dx, 0.87, 0.1), 0, 0, 0.018 * s, 0.32 * s, 0.018 * s); c("vc", rbox(0.26 * s, 0.035 * s, 0.035 * s, 0.012 * s), 0x1b1b20, ...at(0, 1.04, 0.1));
  for (const dx of [-0.17, 0.17]) for (const dz of [-0.08, 0.08]) c("vc", BOX, 0x1b1b20, ...at(dx, 0.03, dz), 0, 0, 0.04 * s, 0.06 * s, 0.05 * s);
}
/** An airport baggage trolley: a wire deck, a high handle, three small wheels. */
export function trolley(c: C, x: number, y: number, z: number, ry: number) {
  const cs = Math.cos(ry), sn = Math.sin(ry), at = (dx: number, dy: number, dz: number): [number, number, number, number] => [x + dx * cs + dz * sn, y + dy, z + dz * cs - dx * sn, ry], M = 0xb9bec4;
  for (const dx of [-0.24, 0.24]) { c("vc", BOX, M, ...at(dx, 0.2, 0), 0, 0, 0.03, 0.03, 0.95); c("vc", BOX, M, ...at(dx, 0.6, 0.47), 0, 0, 0.03, 0.84, 0.03); c("vc", BOX, 0x1b1b20, ...at(dx, 0.08, 0.4), 0, 0, 0.04, 0.14, 0.14); }
  for (let k = 0; k < 6; k++) c("vc", BOX, M, ...at(0, 0.21, -0.42 + k * 0.16), 0, 0, 0.46, 0.015, 0.02); c("vc", BOX, 0x1b1b20, ...at(0, 0.08, -0.42), 0, 0, 0.04, 0.14, 0.14);
  c("vc", rbox(0.56, 0.05, 0.05, 0.02), 0x2a5fa8, ...at(0, 1.03, 0.47)); c("vc", BOX, 0x2a5fa8, ...at(0, 0.72, 0.47), 0, 0, 0.46, 0.2, 0.02);
}
