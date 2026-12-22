import * as THREE from "three";

// Realistic surfaces from the kits' own pictures, laid in world space (merged geometry has no useful UVs).
const load = (file: string, srgb = true) => {
  const t = new THREE.TextureLoader().load(`journey/${file}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
};
const NOISE = `float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
`;

/** A walked-on surface: a kit picture every `size` metres, its joints cut by a bump, dry and rough, with trodden dust and darker worn patches. */
export function paving(file: string, size: number, color: number, bump = 1.5) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1, envMapIntensity: 0.6 });
  if (typeof document === "undefined") return m;
  m.map = m.bumpMap = load(file); m.bumpScale = bump;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <uv_vertex>", `#include <uv_vertex>\n  vMapUv = vBumpMapUv = position.xz / ${size.toFixed(2)};`);
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", NOISE + "void main() {").replace("#include <map_fragment>", `#include <map_fragment>
  vec2 wp = vMapUv * ${size.toFixed(2)}; float worn = vn(wp * vec2(.6, .35)) * .6 + vn(wp * 2.3) * .4, px = length(fwidth(wp)), near = 1. - smoothstep(.25, .7, px * 38.),
    grit = mix(.5, vn(wp * 38.), near) * .6 + mix(.5, vn(wp * 90.), 1. - smoothstep(.25, .7, px * 90.)) * .4; // (fades out before it is finer than a pixel, or it would sparkle)
  diffuseColor.rgb = mix(diffuseColor.rgb * mix(.72, 1.12, worn), vec3(.26, .175, .115), .32 * smoothstep(.45, .8, vn(wp * .9 + 5.))) * (.8 + .4 * grit);`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n  normal = normalize(mix(nonPerturbedNormal, normal, mix(.25, 1., near)));");
  };
  m.customProgramCacheKey = () => `paving${file}${size}`;
  return m;
}

/** Open ground and hillsides: `color` broken up by patches of `other` (woods, dry grass), instead of one flat tone. */
export function terrain(color: number, other: number, size: number) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1 }), b = new THREE.Color(other);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.other = { value: b };
    sh.vertexShader = sh.vertexShader.replace("void main() {", "varying vec3 vAt;\nvoid main() {").replace("#include <uv_vertex>", "#include <uv_vertex>\n  vAt = position;");
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", NOISE + "uniform vec3 other; varying vec3 vAt;\nvoid main() {")
      .replace("#include <color_fragment>", `vec2 q = vec2(vAt.x + vAt.y * .4, vAt.z + vAt.y * .9) / ${size.toFixed(1)}; float k = vn(q) * .5 + vn(q * 2.7) * .3 + vn(q * 9.) * .2;
  diffuseColor.rgb = mix(diffuseColor.rgb, other, smoothstep(.38, .62, k)) * (.72 + .5 * mix(.5, vn(q * 31.), 1. - smoothstep(.25, .7, length(fwidth(q)) * 31.)));`);
  };
  m.customProgramCacheKey = () => "terrain" + size; return m;
}

/** A painted plaster wall: the kit's plaster picture in world space, damp grime at the foot and rain streaks from above. */
export function plaster(color: number) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.92, envMapIntensity: 0.7 });
  if (typeof document === "undefined") return m;
  const pic = load("village/plaster");
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tPlaster = { value: pic };
    sh.vertexShader = sh.vertexShader.replace("void main() {", "varying vec3 vAt, vFace;\nvoid main() {").replace("#include <uv_vertex>", "#include <uv_vertex>\n  vAt = (modelMatrix * vec4(position, 1.)).xyz; vFace = abs(mat3(modelMatrix) * normal);");
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", NOISE + "uniform sampler2D tPlaster; varying vec3 vAt, vFace;\nvoid main() {")
      .replace("#include <color_fragment>", `vec2 q = vFace.x > max(vFace.y, vFace.z) ? vAt.zy : vFace.y > vFace.z ? vAt.xz : vAt.xy;
  float side = 1. - step(max(vFace.x, vFace.z), vFace.y), along = vAt.x + vAt.z, foot = 1. - smoothstep(.1, 1.3, vAt.y - vn(vec2(along * 1.3, 0.)) * .7), streak = smoothstep(.55, .9, vn(vec2(along * 2.2, vAt.y * .16))) * side;
  diffuseColor.rgb *= mix(vec3(1.), texture2D(tPlaster, q / 2.6).rgb / vec3(.43, .34, .21), .55) * (.86 + .24 * vn(q * .55)) * (1. - .38 * foot * side) * (1. - .16 * streak);`);
  };
  m.customProgramCacheKey = () => "plaster"; return m;
}

/** The village kit's walls: houses painted in a brick colour get real, thin Newari bricks instead of big stones, other paints go on plaster; every wall gets grime near the ground. */
export function brickFronts(walls: THREE.Mesh) {
  if (typeof document === "undefined") return;
  const m = walls.material as THREE.MeshStandardMaterial, brick = load("downtown/brick"), pic = load("village/plaster");
  m.normalMap = load("downtown/brick-n", false);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tBrick = { value: brick }; sh.uniforms.tPlaster = { value: pic };
    sh.vertexShader = sh.vertexShader.replace("void main() {", "varying vec3 vAt;\nvoid main() {")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\n  vAt = position; vNormalMapUv = (abs(normal.x) > .5 ? position.zy : abs(normal.y) > .5 ? position.xz : position.xy) / 1.3;");
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", NOISE + "uniform sampler2D tBrick, tPlaster; varying vec3 vAt;\nvoid main() {")
      .replace("#include <color_fragment>", `float isBrick = step(2.25, vColor.r / max(vColor.g, .001)), isPaint = 1. - step(.97, min(vColor.r, min(vColor.g, vColor.b)));
  if (isPaint > .5) diffuseColor.rgb = mix(vec3(1.), texture2D(tPlaster, vNormalMapUv * .5).rgb / vec3(.43, .34, .21), .5) * .8;
  diffuseColor.rgb = mix(diffuseColor.rgb * vColor, vColor * .4 * pow(texture2D(tBrick, vNormalMapUv).rgb / vec3(.155, .07, .053), vec3(1.5)), isBrick);
  float along = vAt.x + vAt.z, dirt = vn(vec2(along * .7, vAt.y * .5)) * .6 + vn(vec2(along * 3.1, vAt.y * .8)) * .4;
  diffuseColor.rgb *= mix(.5, 1., smoothstep(-.3, 1.5, vAt.y - dirt * 1.1)) * mix(.78, 1.08, dirt);`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n  normal = normalize(mix(nonPerturbedNormal, normal, isBrick));");
  };
  m.customProgramCacheKey = () => "brickFronts"; m.needsUpdate = true;
}

/** Snow peaks on the horizon as one ridged range (x, z, height, foot radius each), pale with distance (no fog: it would swallow them). */
export function snowRange(peaks: [number, number, number, number][], half = 1000, z0 = -720, z1 = -430) {
  const g = new THREE.PlaneGeometry(half * 2, z1 - z0, 220, 26).rotateX(-Math.PI / 2).translate(0, 0, (z0 + z1) / 2), p = g.getAttribute("position"), col = new Float32Array(p.count * 3);
  const h = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const n = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, k = y - j, u = f * f * (3 - 2 * f), v = k * k * (3 - 2 * k); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
  const ridge = (x: number, y: number) => { let a = 0.5, s = 0; for (let o = 0; o < 4; o++) { s += a * (1 - Math.abs(2 * n(x, y) - 1)); x *= 2.1; y *= 2.1; a *= 0.5; } return s; };
  const rock = new THREE.Color(0x8f8aa6), snow = new THREE.Color(0xf6efec), haze = new THREE.Color(0xe9c3a4), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); let y = 0;
    for (const [px, pz, ph, pr] of peaks) y = Math.max(y, ph * Math.pow(Math.max(0, 1 - Math.hypot(x - px, (z - pz) * 1.3) / (pr * 1.5)), 1.35));
    const r = ridge(x / 90 + 7, z / 90 + 3); y = y * (0.55 + 0.6 * r) + 14 * r;
    p.setY(i, y - 8); c.copy(rock).lerp(snow, THREE.MathUtils.smoothstep(y + r * 40, 58, 92)).lerp(haze, 1 - THREE.MathUtils.smoothstep(y, 0, 95) * 0.85); col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, fog: false, envMapIntensity: 0.6 })); m.name = "snow-range"; return m;
}
