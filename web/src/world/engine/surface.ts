import * as THREE from "three";
import { qualityNow } from "./renderer";

// Realistic surfaces from the kits' own pictures, laid in world space (merged geometry has no useful UVs).
const load = (file: string, srgb = true) => {
  const t = new THREE.TextureLoader().load(`journey/${file}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
};
/** Photographed masonry (ambientCG, CC0; web/public/journey/CREDITS.txt): `c` its colour, `n` its normal in red and green, its height in blue. */
const kept = new Map<string, { c: THREE.Texture; n: THREE.Texture }>();
const real = (name: string) => { let t = kept.get(name); if (!t) kept.set(name, (t = { c: load(`real/${name}`), n: load(`real/${name}-n`, false) })); return t; };
const NOISE = `float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
`;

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

const WALL = `vec3 c0 = 1. - abs(vRoom); float hi = 1. - vRoom.y;
  float shut = mix(mix(.62, 1., smoothstep(0., .16, c0.x)), 1., vFace.x) * mix(mix(.62, 1., smoothstep(0., .2, c0.z)), 1., vFace.z) * mix(mix(.6, 1., smoothstep(0., .22, vRoom.y)) * mix(.74, 1., smoothstep(0., .16, hi)), 1., vFace.y);
  vec2 q = vFace.x > .5 ? vAt.zy : vFace.y > .5 ? vAt.xz : vAt.xy; float px = length(fwidth(q));
  if (abs(diffuseColor.r - diffuseColor.b) < .002) { // a pure grey: raw concrete, the joints and tie holes of its shuttering
    vec2 s = q / vec2(2.4, 1.2), e = min(fract(s), 1. - fract(s)) * vec2(2.4, 1.2), h = (fract(q / vec2(1.2, .6)) - .5) * vec2(1.2, .6); float near = 1. - smoothstep(.01, .05, px);
    diffuseColor.rgb *= vec3(1.03, 1., .95) * mix(.74, 1.16, vn(q * .9) * .5 + vn(q * 3.1) * .3 + vn(q * 13.) * .2) * mix(.94, 1.05, h2(floor(s))) * (1. - near * max(.4 * (1. - smoothstep(.003, .009 + px, min(e.x, e.y))), .5 * (1. - smoothstep(.014, .02 + px, length(h)))));
  } else if (vFace.y > .5) { vec2 t = abs(fract(q / .6) - .5); diffuseColor.rgb *= (1. - .3 * smoothstep(.487 - px, .497, max(t.x, t.y)) * (1. - smoothstep(.02, .09, px))) * mix(.95, 1.03, h2(floor(q / .6))); }
  else diffuseColor.rgb *= mix(vec3(1.), texture2D(tPlaster, q / 2.2).rgb / vec3(.43, .34, .21), .3) * (.93 + .12 * vn(q * .8));
  diffuseColor.rgb *= shut;`;
const FLOOR = `vec3 c0 = 1. - abs(vRoom); vec2 q = vAt.xz; float px = length(fwidth(q)), keep = 1. - smoothstep(.02, .1, px);
  if (max(diffuseColor.r, diffuseColor.g) < .07) { // a dark one: carpet tiles, their ribs turned every other tile
    vec2 id = floor(q / .5), t = abs(fract(q / .5) - .5); float rib = vn(vec2((mod(id.x + id.y, 2.) > .5 ? q.x : q.y) * 110., id.x + id.y)); rugK = 1.;
    diffuseColor.rgb *= mix(.84, 1.12, h2(id)) * (.88 + .24 * vn(q * 1.3)) * mix(1., mix(.62, 1.36, vn(q * 170.) * .55 + rib * .45), 1. - smoothstep(.003, .014, px)) * (1. - .35 * keep * smoothstep(.49 - px, .497, max(t.x, t.y)));
  } else if (abs(diffuseColor.r - diffuseColor.b) < .002) { // a pure grey: poured concrete, trowelled smooth, sawn every 3 m
    vec2 t = 1.5 - abs(fract(q / 3.) - .5) * 3.;
    diffuseColor.rgb *= vec3(1.1, 1., .87) * mix(.66, 1.22, vn(q * .55) * .45 + vn(q * 1.9 + 7.) * .3 + vn(q * 8.) * .25) * (1. - .35 * keep * (1. - smoothstep(.002, .004 + px * .7, min(t.x, t.y))));
  } else if (diffuseColor.r > diffuseColor.b * 1.8) { // a warm colour: planks
    float row = floor(q.x / .17), run = q.y / 1.6 + h2(vec2(row, 3.)), id = h2(vec2(row, floor(run))), a = fract(q.x / .17), b = fract(run), gap = min(min(a, 1. - a) * .17, min(b, 1. - b) * 1.6);
    diffuseColor.rgb *= mix(.74, 1.2, id) * mix(1., mix(.8, 1.14, vn(vec2(q.x * 70., q.y * 3.5) + id * 40.)), 1. - smoothstep(.004, .02, px)) * (1. - .6 * keep * (1. - smoothstep(.0015, .003 + px, gap)));
  } else { // a cool one: stone tiles
    vec2 t = abs(fract(q / .6) - .5); diffuseColor.rgb *= mix(.93, 1.05, h2(floor(q / .6))) * (.9 + .16 * vn(q * 7.)) * (1. - .32 * keep * smoothstep(.49 - px, .497, max(t.x, t.y)));
  }
  diffuseColor.rgb *= mix(.6, 1., smoothstep(0., .13, c0.x)) * mix(.6, 1., smoothstep(0., .16, c0.z));`;
/** Furniture and things: wood colours get their grain and a satin finish, everything else a little unevenness. */
const PROP = `vec2 q = vFace.x > max(vFace.y, vFace.z) ? vAt.zy : vFace.y > vFace.z ? vAt.xz : vAt.xy; float px = length(fwidth(q)), gr = diffuseColor.g / max(diffuseColor.r, .001), br = diffuseColor.b / max(diffuseColor.g, .001);
  woodK = step(.3, gr) * step(gr, .66) * step(.28, br) * step(br, .74);
  diffuseColor.rgb *= mix(.92 + .12 * vn(q * 5.), mix(.7, 1.22, vn(vec2(q.x * .8, q.y * 11.))) * mix(1., mix(.74, 1.16, vn(vec2(q.x * 3., q.y * 70.))), 1. - smoothstep(.005, .025, px)), woodK);`;
/** Snow country: where snowy ground is steep, dark rock breaks through, in streaks down the face, crisp at any distance. */
const CRAG = `
  { vec2 w = vAt.xz; float st = 1. - normalize(vFace).y, sn = smoothstep(.42, .62, min(diffuseColor.r, diffuseColor.b)), pw = length(fwidth(vAt)),
      n = vn(w * .045) * .34 + vn(vec2(w.x * .16, vAt.y * .1 + w.y * .1)) * .33 + mix(.5, vn(vec2(w.x * .5 + w.y * .4, vAt.y * .35)), 1. - smoothstep(1., 3., pw)) * .33,
      rock = smoothstep(.2, .3, st + (n - .5) * .34) * max(sn, .8 * smoothstep(.4, .6, st)), tone = vn(vec2(vAt.y * .22 + n * 3., w.x * .03)) * .6 + n * .4;
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.052, .054, .062), vec3(.2, .19, .185), tone), rock); }`;
/** The banks just above a stream along x (at z, its bed y = a + b·x): dark and glossy with spray. */
const WET = ([z, a, b]: number[]) => `
  { float up = vAt.y - (${a.toFixed(2)} + ${b.toFixed(3)} * vAt.x) - vn(vAt.xz * .9) * 1.6; wetK = (1. - smoothstep(1.2, 3.4, up)) * step(abs(vAt.z - (${z.toFixed(1)})), 14.); diffuseColor.rgb *= 1. - .5 * wetK; }`;
const LAND = (step: number) => `vec3 c0 = diffuseColor.rgb; vec2 q = vAt.xz; float px = length(fwidth(q)), big = vn(q * .035) * .6 + vn(q * .13) * .4,
    grass = smoothstep(.02, .22, (c0.g - max(c0.r, c0.b)) / max(c0.g, .001)), fine = mix(.5, vn(q * vec2(21., 27.)), 1. - smoothstep(.25, .7, px * 27.)), mid = mix(.5, vn(q * 1.7), 1. - smoothstep(.25, .7, px * 1.7));
  c0 = mix(c0, c0 * vec3(1.3, .96, .72), grass * smoothstep(.4, .7, big) * .8); // dry patches
  c0 = mix(c0, c0 * vec3(1.3, .88, .75), grass * smoothstep(.6, .9, mid) * .6 * (1. - smoothstep(.1, .5, px))); // bare earth showing
  ${step ? `float lv = vAt.y / ${step.toFixed(1)} + vn(q * .02) * 1.5, fw = fwidth(lv), slope = smoothstep(.985, .93, vFace.y) * grass; // terraced fields
  c0 *= 1. - .42 * slope * (1. - smoothstep(.12, .3 + fw, fract(lv))) * (1. - smoothstep(.4, 1., fw)); c0 = mix(c0, c0 * vec3(1.25, 1.02, .72), slope * step(.55, h2(vec2(floor(lv), floor(q.x / 38.)))) * .7);` : ""}
  diffuseColor.rgb = c0 * (.72 + .3 * mid + .3 * fine);`;

export const BRICK = [0x9a4632, 0x9a3b2b, 0x74352a]; // painted in exactly these, a "paint" wall is laid in bricks
export const SIDING = [0x76868c, 0x9c8d6c, 0x6f7f66, 0xa59c89], SHINGLE = [0x4b4e54, 0x5c4a40, 0x40474d]; // the same for a wall of lap boards and a shingled roof
const glsl = (hex: number) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(5)}, ${c.g.toFixed(5)}, ${c.b.toFixed(5)})`; };
const isOne = (l: number[]) => l.map((h) => `distance(diffuseColor.rgb, ${glsl(h)}) < .001`).join(" || ");
const PAINT = `bool brick = ${isOne(BRICK)}, lap = ${isOne(SIDING)}, tile = ${isOne(SHINGLE)};
  vec2 q = vFace.x > max(vFace.y, vFace.z) ? vAt.zy : vFace.y > vFace.z ? vAt.xz : vAt.xy; float px = length(fwidth(q)), up = step(max(vFace.x, vFace.z), vFace.y);
  diffuseColor.rgb *= (.88 + .17 * vn(q * .7) + .07 * mix(.5, vn(q * 19.), 1. - smoothstep(.25, .7, px * 19.))) * (1. - .13 * (1. - up) * smoothstep(.55, .9, vn(vec2(q.x * 2.4, q.y * .2))));
  if (brick) { // (laid flat too: a path's edging)
    float row = floor(q.y / .075); vec2 b = vec2(q.x / .23 + .5 * mod(row, 2.), q.y / .075), f = fract(b); float keep = 1. - smoothstep(.015, .06, px), gap = min(min(f.x, 1. - f.x) * .23, min(f.y, 1. - f.y) * .075);
    diffuseColor.rgb *= mix(1., mix(.68, 1.3, h2(floor(b))), .35 + .65 * keep) * mix(.8, 1.15, vn(q * 1.3)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .36, .3), .75 * keep * (1. - smoothstep(.003, .006 + px, gap)));
  } else if (lap && up < .5) { // boards, each over the next: a shadow under its edge
    float v = vAt.y / .15, r = floor(v); diffuseColor.rgb *= mix(1., mix(.55, 1., smoothstep(0., .14, fract(v))) * mix(.93, 1.05, h2(vec2(r, floor(q.x / 2.7 + r * .37)))), 1. - smoothstep(.02, .09, px));
  } else if (tile) { // rows of shingles, by height
    float v = vAt.y / .1, r = floor(v), u = (vFace.x > vFace.z ? vAt.z : vAt.x) / .3 + .5 * mod(r, 2.); diffuseColor.rgb *= mix(1., mix(.72, 1.28, h2(vec2(floor(u), r))) * mix(.6, 1., smoothstep(0., .25, fract(v))) * mix(.7, 1., smoothstep(0., .06, fract(u))), 1. - smoothstep(.03, .12, px));
  }`;

/** A tall building's glass with rooms behind it (interior mapping: the ray into the glass meets a room's back wall, sides, floor
 *  or ceiling, each room its own): by day faint in the reflections, at night about half of them lit. `emissiveIntensity` is the light. */
export function roomsBehind(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = "varying vec3 vIn;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n{ vec4 w = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nw = instanceMatrix * w;\n#endif\nvIn = (modelMatrix * w).xyz; }");
    sh.fragmentShader = "varying vec3 vIn;\nfloat rh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", `{
  vec3 n = normalize(cross(dFdx(vIn), dFdy(vIn))), d = normalize(vIn - cameraPosition); if (dot(n, d) > 0.) n = -n; bool xf = abs(n.x) > abs(n.z);
  vec2 g = vec2(xf ? vIn.z : vIn.x, vIn.y - .4) / vec2(3.4, 3.3), c = floor(g), f = fract(g); c += xf ? 31. : 0.;
  vec3 r = vec3((xf ? d.z : d.x) / 3.4, d.y / 3.3, max(-dot(d, n), .02) / 4.2); r.xy += vec2(1e-4);
  float tx = ((r.x > 0. ? 1. : 0.) - f.x) / r.x, ty = ((r.y > 0. ? 1. : 0.) - f.y) / r.y, tz = 1. / r.z, t = min(tx, min(ty, tz)); vec3 q = vec3(f, 0.) + r * t; float k = rh(c), k2 = rh(c + 5.3), on = step(.52, k);
  vec3 wall = mix(vec3(.62, .5, .36), vec3(.5, .55, .56), step(.7, k2)), room = wall * .8;
  if (t == tz) { vec2 b = abs(q.xy - vec2(.3 + .4 * k2, .56)); room = wall * (b.x < .15 && b.y < .11 ? .4 : 1.); if (q.y < .3 && abs(q.x - .5) < .36) room = vec3(.13, .1, .08); } // the back wall: a picture, a cupboard
  else if (t == ty) room = r.y > 0. ? wall * 1.1 + (abs(q.x - .5) < .2 && abs(q.z - .4) < .12 ? 3. : 0.) : vec3(.2, .14, .09); // the ceiling and its lamp; the floor
  room *= mix(1.15, .5, q.z) * mix(.6, 1.1, q.y); float blind = step(1. - .5 * rh(c + 2.7) * step(.55, k2), f.y); room = mix(room, wall * .75, blind);
  totalEmissiveRadiance = room * (emissive * on * (.55 + .7 * k2) + .035); }`);
  };
  m.customProgramCacheKey = () => "rooms"; return m;
}
/** Wooded hills seen from afar: tree crowns five metres across, green, gold and rust, dark between them (a grey wall among them, a far city's, stays as it is). */
const WOODS = `if (diffuseColor.g > diffuseColor.b * 1.35) { vec2 q = vFace.y > .6 ? vAt.xz : vFace.x > vFace.z ? vAt.zy : vAt.xy, g = q / 4.2 + (vec2(vn(q * .09), vn(q * .09 + 7.)) - .5) * 2.; vec2 c = floor(g), f = fract(g) - .5 - (vec2(h2(c), h2(c + 3.7)) - .5) * .5; float k = h2(c + 9.1), crown = 1. - smoothstep(.16, .6, length(f)), px = smoothstep(.25, .8, length(fwidth(g)));
  vec3 leaf = k < .58 ? vec3(.075, .09, .036) : k < .74 ? vec3(.2, .135, .045) : k < .88 ? vec3(.18, .075, .032) : vec3(.12, .1, .045); diffuseColor.rgb = mix(leaf * mix(.3, 1.15, crown), vec3(.115, .085, .03), px * .7) * (.75 + .5 * vn(q * .02)); }`;

/** Close-up detail on a plain or vertex-coloured material, its colour kept: a room's "wall" (plaster, a tiled ceiling, dark corners) and "floor" (planks or tiles),
 *  both placed by the aRoom attribute (see room() in kit.ts), "paint" (weathered walls and props), "prop" (indoor furniture: wood grain) and "land" (dry patches, bare earth; `step`: terraced fields every so many metres of height). */
export function detailed<M extends THREE.MeshStandardMaterial>(m: M, kind: "wall" | "floor" | "land" | "paint" | "crag" | "prop" | "woods", step = 0, wet?: number[]): M {
  if (typeof document === "undefined") return m;
  const pic = kind === "wall" ? load("village/plaster") : null, inside = kind === "wall" || kind === "floor", shader = { wall: WALL, floor: FLOOR, paint: PAINT, prop: PROP, woods: WOODS, land: LAND(step), crag: LAND(step) + CRAG + (wet ? WET(wet) : "") }[kind];
  const gloss = kind === "floor" ? ["rugK", ".97"] : kind === "prop" ? ["woodK", ".48"] : null; // where the picture says so, another roughness: carpet is matte, wood is satin
  m.onBeforeCompile = (sh) => {
    if (pic) sh.uniforms.tPlaster = { value: pic };
    sh.vertexShader = sh.vertexShader.replace("void main() {", `${inside ? "attribute vec3 aRoom; varying vec3 vRoom; " : ""}varying vec3 vAt, vFace;\nvoid main() {`)
      .replace("#include <uv_vertex>", `#include <uv_vertex>\n  vAt = ${kind === "paint" || kind === "prop" ? "position" : "(modelMatrix * vec4(position, 1.)).xyz"}; vFace = abs(normal);${inside ? " vRoom = aRoom;" : ""}`);
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", NOISE + `${pic ? "uniform sampler2D tPlaster; " : ""}${inside ? "varying vec3 vRoom; " : ""}varying vec3 vAt, vFace;${wet ? " float wetK = 0.;" : ""}${gloss ? ` float ${gloss[0]} = 0.;` : ""}\nvoid main() {`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n  { ${shader} }`);
    if (wet) sh.fragmentShader = sh.fragmentShader.replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, .3, wetK);");
    if (gloss) sh.fragmentShader = sh.fragmentShader.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, ${gloss[1]}, ${gloss[0]});`);
  };
  m.customProgramCacheKey = () => `detailed${kind}${step}${wet ?? ""}`; return m;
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

/** The village kit's walls, in real masonry (ambientCG, laid in world space): a brick colour gets old red brick, a paint gets plaster in that paint, peeled down to the brick in places, bare stone gets rubble; every wall gets grime near the ground. */
export function brickFronts(walls: THREE.Mesh, grime = true, tone: [number, number, number] = [1.62, 0.98, 0.7], size = 1.25) { // tone: the bricks' own colour over the picture; size: how many metres one picture covers
  // (no grime on a slope: it goes by height)
  if (typeof document === "undefined") return;
  const m = walls.material as THREE.MeshStandardMaterial, b = real("brick"), p = real("peel"), r = real("rubble"), flat = qualityNow === "lite";
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { tB: { value: b.c }, tP: { value: p.c }, tR: { value: r.c } }, flat ? {} : { tBn: { value: b.n }, tPn: { value: p.n }, tRn: { value: r.n } });
    sh.vertexShader = sh.vertexShader.replace("void main() {", "varying vec3 vAt, vNw;\nvoid main() {").replace("#include <uv_vertex>", "#include <uv_vertex>\n  vAt = position; vNw = normal;");
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", NOISE + `uniform sampler2D tB, tP, tR${flat ? "" : ", tBn, tPn, tRn"}; varying vec3 vAt, vNw; vec2 relief = vec2(0.);\nvoid main() {`)
      .replace("#include <color_fragment>", `vec3 fw = abs(vNw); vec2 q = fw.x > .5 ? vAt.zy : fw.y > .5 ? vAt.xz : vAt.xy, gx = dFdx(q), gy = dFdy(q);
  if (vColor.r > 2.25 * max(vColor.g, .001)) { // brick
    float k = 1. / ${size.toFixed(2)}; vec3 t = textureGrad(tB, q * k, gx * k, gy * k).rgb; float mortar = 1. - smoothstep(.2, .5, (t.r - t.b) / max(t.r, .01));
    diffuseColor.rgb = t * mix(vec3(${tone.map((v) => v.toFixed(3)).join()}), vec3(.44, .32, .24), mortar) * mix(.84, 1.14, vn(q * .6)) * clamp(vColor.r / .3, .8, 1.2);
    ${flat ? "" : "relief = (textureGrad(tBn, q * k, gx * k, gy * k).xy * 2. - 1.) * .8;"}
  } else if (min(vColor.r, min(vColor.g, vColor.b)) < .97) { // painted plaster
    float k = 1. / 2.4; vec3 t = textureGrad(tP, q * k, gx * k, gy * k).rgb; float bare = smoothstep(.1, .3, (t.r - t.g) / max(t.r, .01)) * smoothstep(.56, .68, vn(q * .37 + 3.) * .7 + vn(q * 1.9) * .3 + .16 * (1. - smoothstep(0., 2., vAt.y)));
    diffuseColor.rgb = mix(vColor * .84 * mix(1., dot(t, vec3(.333)) / .14, .3) * mix(.86, 1.08, vn(q * .5)), t * vec3(1.5, 1.05, .85), bare);
    ${flat ? "" : "relief = (textureGrad(tPn, q * k, gx * k, gy * k).xy * 2. - 1.) * mix(.22, 1., bare);"}
  } else { // rubble stone
    float k = 1. / 2.5; vec3 t = textureGrad(tR, q * k, gx * k, gy * k).rgb; diffuseColor.rgb = mix(vec3(dot(t, vec3(.333))), t, .62) * vec3(1.12, 1.02, .94) * mix(.82, 1.12, vn(q * .8));
    ${flat ? "" : "relief = (textureGrad(tRn, q * k, gx * k, gy * k).xy * 2. - 1.) * 1.1;"}
  }
  float along = vAt.x + vAt.z, dirt = vn(vec2(along * .7, vAt.y * .5)) * .6 + vn(vec2(along * 3.1, vAt.y * .8)) * .4;
  diffuseColor.rgb *= ${grime ? "mix(.5, 1., smoothstep(-.3, 1.5, vAt.y - dirt * 1.1)) * " : ""}mix(.8, 1.08, dirt);`)
      .replace("#include <normal_fragment_maps>", `{ vec3 T = fw.x > .5 ? vec3(0., 0., 1.) : vec3(1., 0., 0.), B = fw.y > .5 ? vec3(0., 0., 1.) : vec3(0., 1., 0.); normal = normalize((viewMatrix * vec4(normalize(vNw) + T * relief.x + B * relief.y, 0.)).xyz); }`);
  };
  m.customProgramCacheKey = () => "brickFronts" + grime + flat + tone + size; m.needsUpdate = true;
}

/** Hand-laid flagstones: courses `deep` metres deep across x, every stone its own width (about `wide`) and its own of 49 photographed stones (ambientCG), slightly raised, its joints sunk; dust and wear on top. On a kerb's side the same stones stand upright. */
export function flagstones(wide: number, deep: number, color = 0xffffff, pavers = false) { // pavers: clay bricks in herringbone, twice as long as deep
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.94, envMapIntensity: 0.6 });
  if (typeof document === "undefined") return m;
  const t = real("flag"), flat = qualityNow === "lite";
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { tC: { value: t.c } }, flat ? {} : { tN: { value: t.n } });
    sh.vertexShader = sh.vertexShader.replace("void main() {", "varying vec3 vAt, vNw;\nvoid main() {").replace("#include <uv_vertex>", "#include <uv_vertex>\n  vAt = (modelMatrix * vec4(position, 1.)).xyz; vNw = mat3(modelMatrix) * normal;");
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", NOISE + `uniform sampler2D tC${flat ? "" : ", tN"}; varying vec3 vAt, vNw; vec2 relief = vec2(0.);
float cut(float i, float r) { return i + .46 * (h2(vec2(i, r) + .37) - .5); }
void main() {`).replace("#include <map_fragment>", `vec3 fw = abs(vNw); vec2 wp = fw.y > .5 ? vAt.xz : vec2(fw.x > .5 ? vAt.z : vAt.x, vAt.y + .1), gx = dFdx(wp), gy = dFdy(wp), p = wp + (vec2(vn(wp * .7), vn(wp * .7 + 9.)) - .5) * ${pavers ? ".02" : ".09"}; float px = length(gx) + length(gy);
  ${pavers ? `vec2 g0 = p / ${deep.toFixed(2)}, c0 = floor(g0), f0 = fract(g0); float d0 = floor(mod(c0.x - c0.y, 4.) + .5), far = d0 < 1.5 ? d0 : d0 < 2.5 ? 1. : 0.; bool lay = d0 < 1.5; if (!lay) { gx = gx.yx; gy = gy.yx; }
  vec2 id = lay ? vec2(c0.x - far, c0.y) : vec2(c0.x + .5, c0.y - far), size = vec2(2., 1.) * ${deep.toFixed(2)}, at = lay ? vec2((f0.x + far) * .5, f0.y) : vec2((f0.y + far) * .5, f0.x);` : `float row = floor(p.y / ${deep.toFixed(2)}), u = p.x / ${wide.toFixed(2)} + h2(vec2(row, 1.7)) * 3., i = floor(u); if (u < cut(i, row)) i -= 1.; else if (u > cut(i + 1., row)) i += 1.;
  float b0 = cut(i, row), b1 = cut(i + 1., row); vec2 id = vec2(i * 1.31 + .7, row), size = vec2((b1 - b0) * ${wide.toFixed(2)}, ${deep.toFixed(2)}), at = vec2((u - b0) / (b1 - b0), fract(p.y / ${deep.toFixed(2)}));`}
  float pick = h2(id), tone = ${pavers ? "mix(h2(id + 4.1), .5, smoothstep(.04, .14, px))" : "h2(id + 4.1)"}; vec2 cell = floor(vec2(pick * 7., fract(pick * 53.) * 7.)), turn = step(.5, vec2(fract(pick * 17.), fract(pick * 29.))) * 2. - 1.;
  vec2 k = turn / size / 7.; vec2 uv = (cell + (at - .5) * turn * .96 + .5) / 7.;
  vec3 stone = textureGrad(tC, uv, gx * k, gy * k).rgb; ${flat ? "" : "vec3 nh = textureGrad(tN, uv, gx * k, gy * k).xyz; relief = (nh.xy * 2. - 1.) * turn * .8 + (vec2(fract(pick * 71.), fract(pick * 91.)) - .5) * .05;" + (pavers ? " if (!lay) relief = relief.yx;" : "")}
  float near = 1. - smoothstep(.25, .7, px * 40.), edge = min(min(at.x, 1. - at.x) * size.x, min(at.y, 1. - at.y) * size.y);
  stone *= mix(vec3(.86, .83, .86), vec3(1.34, 1.27, 1.26), tone); stone = mix(vec3(dot(stone, vec3(.333))) * vec3(1.05, .98, .98), stone, .45);
  stone *= ${pavers ? "mix(.45, 1., mix(smoothstep(.001, .008 + px, edge), .8, smoothstep(.03, .1, px)))" : "mix(.42, 1., smoothstep(.002, .02 + px, edge))"}; // the joints
  float worn = vn(wp * vec2(.6, .35)) * .6 + vn(wp * 2.3) * .4;
  diffuseColor.rgb *= mix(stone * mix(.84, 1.12, worn), vec3(.17, .14, .12), .22 * smoothstep(.5, .85, vn(wp * .9 + 5.))) * (.86 + .28 * mix(.5, vn(wp * 40.), near));`)
      .replace("#include <normal_fragment_maps>", "{ vec3 T = fw.x > .5 ? vec3(0., 0., 1.) : vec3(1., 0., 0.), B = fw.y > .5 ? vec3(0., 0., 1.) : vec3(0., 1., 0.); normal = normalize((viewMatrix * vec4(normalize(vNw) + T * relief.x + B * relief.y, 0.)).xyz); }");
  };
  m.customProgramCacheKey = () => `flag${wide}-${deep}${flat}${pavers}`; return m;
}

/** Leaves half the size and four times as many, for the same cards (the picture repeats, so its texture must wrap). */
export function fineLeaves(g: THREE.BufferGeometry) {
  const uv = g.getAttribute("uv"); for (let i = 0; i < uv.count; i++) if (Math.abs(uv.getX(i) - 0.41) > 1e-3) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 2); // (not the dark core: its one spot stays inside a leaf)
  return g;
}
/** A tree crown (radius 1) of `cards` leaf cards from the nature kit's picture around a dark core (left out of small or distant ones), shaded as one round mass. */
export function leafCrown(cards: number, core = true) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3();
  const vert = (n: THREE.Vector3, tu: number, tv: number, c: number) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(tu, tv); col.push(c, c, c); };
  for (let i = 0; i < cards; i++) {
    const y = 1 - ((i + 0.5) / cards) * 1.75, r = Math.sqrt(Math.max(0, 1 - y * y)), t = i * 2.39996; v.set(Math.cos(t) * r, y, Math.sin(t) * r);
    const roll = i * 1.7, size = 0.62 + 0.16 * Math.sin(i * 5.1); a.set(-Math.sin(t), 0.25 * Math.sin(i * 3.3), Math.cos(t)).normalize(); b.crossVectors(v, a).normalize();
    const u = a.clone().multiplyScalar(Math.cos(roll)).addScaledVector(b, Math.sin(roll)), w = new THREE.Vector3().crossVectors(v, u).addScaledVector(v, 0.45 * Math.cos(i * 2.1)).normalize();
    for (const [s, q] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { p.copy(v).multiplyScalar(0.74 + 0.1 * Math.sin(i * 7.7)).addScaledVector(u, s * size).addScaledVector(w, q * size); vert(v, s / 2 + 0.5, q / 2 + 0.5, 0.62 + 0.42 * (y * 0.5 + 0.5)); }
  }
  const heart = new THREE.IcosahedronGeometry(0.74, 0).getAttribute("position");
  if (core) for (let i = 0; i < heart.count; i++) { p.fromBufferAttribute(heart, i); v.copy(p).normalize(); vert(v, 0.41, 0.4, 0.34); }
  const g = new THREE.BufferGeometry();
  for (const [k, d, n] of [["position", pos, 3], ["normal", nor, 3], ["uv", uv, 2], ["color", col, 3]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(d, n));
  return g;
}
/** The cards' material: the picture gives only the outline (`file`: leaves, or bush for petals); the colour is the instance's. */
export function leafMat(file = "leaves", near = 7) { // near: within this (m) of the camera the leaves dissolve
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.6, side: THREE.DoubleSide, alphaTest: 0.4 });
  if (typeof document === "undefined") return m;
  m.map = new THREE.TextureLoader().load(`journey/nature/${file}.png`);
  m.onBeforeCompile = (sh) => {
    // leaves between the camera and you dissolve, so a crown never fills the screen; sun shines through the rest a little
    sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", `diffuseColor.a *= texture2D(map, vMapUv).a;\n  { float nd = length(vViewPosition); if (nd < ${near.toFixed(1)} && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) > smoothstep(${(near * 0.45).toFixed(2)}, ${near.toFixed(1)}, nd)) discard; }`)
      .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n  normal = normalize(vNormal); nonPerturbedNormal = normal;"); // (both sides lit as the round crown)
  };
  m.customProgramCacheKey = () => `leafMat${near}`; return m;
}

/** Dappled shade on the ground at `spots`: leaf crowns out of sight between them and the sun (its azimuth and height, in degrees), drawn only into the shadow map (so not on Lite). */
export function dapple(scene: THREE.Object3D, spots: [number, number][], az: number, elev: number) {
  if (qualityNow === "lite" || typeof document === "undefined") return;
  const H = 13, out = H / Math.tan((elev * Math.PI) / 180), dx = Math.sin((az * Math.PI) / 180) * out, dz = Math.cos((az * Math.PI) / 180) * out, m4 = new THREE.Matrix4();
  const cast = new THREE.InstancedMesh(leafCrown(9, false), new THREE.MeshBasicMaterial({ map: new THREE.TextureLoader().load("journey/nature/leaves.png"), alphaTest: 0.4, side: THREE.DoubleSide, colorWrite: false, depthWrite: false }), spots.length);
  spots.forEach(([x, z], i) => { const s = 2.6 + (i % 3) * 0.5; cast.setMatrixAt(i, m4.makeRotationY(i * 2.1).scale(new THREE.Vector3(s, s * 0.5, s)).setPosition(x + dx, H, z + dz)); });
  cast.castShadow = true; cast.name = "dapple"; cast.computeBoundingSphere(); scene.add(cast);
}

/** Weathered timber: the village kit's wood under each piece's own colour. */
export function timber() { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.5 }); if (typeof document !== "undefined") { m.map = load("village/wood"); } return m; }

/** A glacial stream along x: milky and pale at the banks, light rippling on the bed (caustics), streaks running with the current. Set `.t` each frame. */
export function stream(color: number) {
  const u = { t: { value: 0 } }, m = Object.assign(new THREE.MeshStandardMaterial({ color, roughness: 0.2, metalness: 0.02 }), { u });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = u.t;
    sh.vertexShader = sh.vertexShader.replace("void main() {", "varying vec3 vAt; varying float vSide;\nvoid main() {").replace("#include <uv_vertex>", "#include <uv_vertex>\n  vAt = (modelMatrix * vec4(position, 1.)).xyz; vSide = abs(uv.y * 2. - 1.);");
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", NOISE + "uniform float uT; varying vec3 vAt; varying float vSide;\nvoid main() {").replace("#include <color_fragment>", `
  { vec2 q = vAt.xz; q.x -= uT * 1.6; float w = vn(q * vec2(.5, 1.4)) * 2.2, a = vn(q * vec2(1.1, 2.4) + w), b = vn(q * vec2(1.3, 2.1) - w + 7.3), ca = pow(1. - abs(a - b), 9.),
      foam = smoothstep(.52, .8, vn(q * vec2(.35, 3.2)) * .55 + vn(q * vec2(1.4, 6.)) * .25 + smoothstep(.45, 1., vSide) * .45);
    diffuseColor.rgb *= mix(.55, 1.05, smoothstep(0., .8, vSide)); diffuseColor.rgb += vec3(.16, .24, .22) * ca * (1. - vSide * .6); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .88, .88), foam * .85); }`);
  };
  m.customProgramCacheKey = () => "stream"; return m;
}

/** Snow peaks on the horizon as one ridged range (x, z, height, foot radius each), pale with distance (no fog: it would swallow them). */
export function snowRange(peaks: [number, number, number, number][], half = 1000, z0 = -720, z1 = -430, air = 0xe9c3a4, stone = 0x8f8aa6) {
  const g = new THREE.PlaneGeometry(half * 2, z1 - z0, 220, 26).rotateX(-Math.PI / 2).translate(0, 0, (z0 + z1) / 2), p = g.getAttribute("position"), col = new Float32Array(p.count * 3);
  const h = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const n = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, k = y - j, u = f * f * (3 - 2 * f), v = k * k * (3 - 2 * k); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
  const ridge = (x: number, y: number) => { let a = 0.5, s = 0; for (let o = 0; o < 4; o++) { s += a * (1 - Math.abs(2 * n(x, y) - 1)); x *= 2.1; y *= 2.1; a *= 0.5; } return s; };
  const rock = new THREE.Color(stone), snow = new THREE.Color(0xf6efec), haze = new THREE.Color(air), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); let y = 0;
    for (const [px, pz, ph, pr] of peaks) y = Math.max(y, ph * Math.pow(Math.max(0, 1 - Math.hypot(x - px, (z - pz) * 1.3) / (pr * 1.5)), 1.35));
    const r = ridge(x / 90 + 7, z / 90 + 3); y = y * (0.55 + 0.6 * r) + 14 * r;
    p.setY(i, y - 8); c.copy(rock).lerp(snow, THREE.MathUtils.smoothstep(y + r * 40, 58, 92)).lerp(haze, 1 - THREE.MathUtils.smoothstep(y, 0, 95) * 0.85); col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, fog: false, envMapIntensity: 0.6 })); m.name = "snow-range"; return m;
}

/** A polished indoor floor that really mirrors what lights the room, for a few shader lines (no second render): the ceiling's light panels (a grid of n
 *  from `at`, `step` apart, half-size `half`, at height y) and, if there is one, a wall of glass to the north (its z, x range, height, mullion pitch and
 *  rails) with the evening behind it. People don't show in it. */
export type Shine = { panels: { at: [number, number]; step: [number, number]; n: [number, number]; half: [number, number]; y: number }; glass?: { z: number; x0: number; x1: number; h: number; pitch: number; rails: [number, number]; tones?: { low: number[]; mid: number[]; top: number[]; split: number } } }; // tones: what stands in and behind it, below and above `split` (default: the evening)
export function polished(map: THREE.Texture | null, color: number, { panels: p, glass: w }: Shine) {
  const g = w?.tones ?? { low: [0.3, 0.24, 0.19], mid: [1.7, 1.12, 0.62], top: [1.25, 1.02, 0.8], split: 1.9 }, v3 = (v: number[]) => `vec3(${v.map((x) => x.toFixed(3)).join(", ")})`;
  const f = (v: number) => v.toFixed(3), v2 = (v: readonly [number, number]) => `vec2(${f(v[0])}, ${f(v[1])})`;
  const code = `{ vec3 r = reflect(normalize(vShine - cameraPosition), vec3(0., 1., 0.)); float fres = .05 + .95 * pow(1. - clamp(r.y, 0., 1.), 5.), t = (${f(p.y)} - vShine.y) / max(r.y, .04), b = .05 + .045 * t; vec3 lit = vec3(0.);
    vec2 q = vShine.xz + r.xz * t, k = clamp(floor((q - ${v2(p.at)}) / ${v2(p.step)} + .5), vec2(0.), ${v2(p.n)} - 1.), d = abs(q - ${v2(p.at)} - k * ${v2(p.step)}) - ${v2(p.half)};
    lit += vec3(1., .93, .8) * 3.2 * smoothstep(b, -b, d.x) * smoothstep(b, -b, d.y);
    ${w ? `if (r.z < -.01) { float s = (${f(w.z)} - vShine.z) / r.z, e = .03 + .02 * s; vec3 at = vShine + r * s; float bar = abs(fract((at.x - ${f(w.x0)}) / ${f(w.pitch)} + .5) - .5) * ${f(w.pitch)};
      float open = smoothstep(.04, .06 + e, bar) * smoothstep(.04, .06 + e, abs(at.y - ${f(w.rails[0])})) * smoothstep(.04, .06 + e, abs(at.y - ${f(w.rails[1])})) * smoothstep(${f(w.x0)}, ${f(w.x0)} + e, at.x) * smoothstep(${f(w.x1)}, ${f(w.x1)} - e, at.x) * smoothstep(.1, .2 + e, at.y) * smoothstep(${f(w.h)}, ${f(w.h)} - e, at.y);
      lit += open * mix(${v3(g.low)}, mix(${v3(g.mid)}, ${v3(g.top)}, smoothstep(${f(g.split)}, ${f(w.h)}, at.y)), smoothstep(${f(g.split - 0.05)} - e, ${f(g.split + 0.05)} + e, at.y)); }` : ""}
    totalEmissiveRadiance += lit * fres; }`;
  const m = new THREE.MeshStandardMaterial({ map, color, roughness: 0.55, envMapIntensity: 0.25 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("void main() {", "varying vec3 vShine;\nvoid main() {").replace("#include <project_vertex>", "#include <project_vertex>\n  vShine = (modelMatrix * vec4(transformed, 1.)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", "varying vec3 vShine;\nvoid main() {").replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n  ${code}`);
  };
  m.customProgramCacheKey = () => code;
  return m;
}

/** Wild land from photographs (ambientCG, CC0): the vertex colour is the grass; steep faces turn to rock, worn patches to forest floor, near-white stays
 *  snow where it can lie. `size`: how many metres one rock picture covers (6 for a bank beside you, 60 for a mountain). `wet`: [x, z, radius] of spray. */
export function wild(size = 6, wet?: [number, number, number], o: { cold?: boolean; mown?: boolean } = {}) { // cold: blue-grey high rock; mown: short even grass, no humps in a low sun
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, envMapIntensity: 0.7 }); if (typeof document === "undefined") return m;
  const rock = real("rock"), floor = real("forest"), bump = qualityNow !== "lite", f = (v: number) => v.toFixed(3);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { tRock: { value: rock.c }, tRockN: { value: rock.n }, tFloor: { value: floor.c }, tFloorN: { value: floor.n } });
    sh.vertexShader = sh.vertexShader.replace("void main() {", "varying vec3 vAt, vFace;\nvoid main() {").replace("#include <uv_vertex>", "#include <uv_vertex>\n  vAt = (modelMatrix * vec4(position, 1.)).xyz; vFace = normal;");
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", NOISE + "uniform sampler2D tRock, tRockN, tFloor, tFloorN; varying vec3 vAt, vFace; float wildH = 0., wildWet = 0.;\nvoid main() {").replace("#include <color_fragment>", `#include <color_fragment>
  { vec3 w = normalize(vFace); vec3 aw = abs(w); float side = smoothstep(.35, .65, aw.x / (aw.x + aw.z + .001)), d = length(vViewPosition);
    vec2 ra = vAt.zy / ${f(size)}, rb = vAt.xy / ${f(size)}, g = vAt.xz; ra.y *= 1.15; rb.y *= 1.15;
    float rh = mix(texture2D(tRockN, rb).b, texture2D(tRockN, ra).b, side), fh = texture2D(tFloorN, g / 2.4).b;
    vec3 rk = mix(texture2D(tRock, rb).rgb, texture2D(tRock, ra).rgb, side) * (.4 + .6 * mix(texture2D(tRock, rb * .23).rgb, texture2D(tRock, ra * .23).rgb, side) / .063) * 3.1;
    { float top = smoothstep(.55, .8, aw.y); rk = mix(rk, texture2D(tRock, g / ${f(size)}).rgb * (.4 + .6 * texture2D(tRock, g / ${f(size)} * .23).g / .063) * 3.1, top); rh = mix(rh, texture2D(tRockN, g / ${f(size)}).b, top); }
    vec3 fl = texture2D(tFloor, g / 2.4).rgb * (.45 + .55 * texture2D(tFloor, g / 17.).g / .089) * 1.5;
    float n = vn(g / 11.) * .55 + vn(g / 3.1) * .3 + vn(g * 1.7) * .15, snow = smoothstep(.55, .75, min(diffuseColor.r, diffuseColor.b));
    float k = smoothstep(mix(.38, ${size > 20 ? ".5" : ".3"}, snow), mix(.54, ${size > 20 ? ".7" : ".44"}, snow), 1. - w.y + (rh - .55) * .16 + (n - .5) * .2);
    vec3 grass = diffuseColor.rgb * mix(.66, 1.22, vn(g * 5.3) * .5 + vn(g * 19.) * .5 * (1. - smoothstep(20., 60., d)) + .25 * smoothstep(20., 60., d));
    vec3 soft = mix(mix(grass, fl, smoothstep(.5, .72, n) * .75), diffuseColor.rgb * mix(.93, 1.04, n), snow);
    rk = mix(rk, rk * diffuseColor.rgb * 5., .35 * (1. - snow));${o.cold ? " rk = mix(vec3(dot(rk, vec3(.33))), rk, .25) * vec3(.6, .66, .84);" : ""} ${wet ? `wildWet = (1. - smoothstep(.45, 1., length(g - vec2(${f(wet[0])}, ${f(wet[1])})) / ${f(wet[2])} + (vn(vAt.xy * .9) - .5) * .3)); rk *= mix(1., .42, wildWet); soft *= mix(1., .7, wildWet);` : ""}
    diffuseColor.rgb = mix(soft, rk, k); wildH = mix(fh * ${o.mown ? ".006" : ".05"} * (1. - snow), rh * ${f(Math.min(0.5, size * 0.035))}, k) * (1. - smoothstep(${f(size * 5)}, ${f(size * 14)}, d)); }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, .28, wildWet);");
    if (bump) sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection; normal = normalize(abs(det) * normal - sign(det) * (dFdx(wildH) * r1 + dFdy(wildH) * r2)); }`);
  };
  m.customProgramCacheKey = () => `wild${size}${wet ?? ""}${bump}${!!o.cold}${!!o.mown}`; return m;
}

/** Falling water on a sheet (uv: x across, y down from the lip): ragged white strands with gaps, faster toward the foot. Set `.u.t.value` each frame. */
export function falling() {
  const u = { t: { value: 0 } }, m = Object.assign(new THREE.MeshStandardMaterial({ color: 0xf4fafd, roughness: 0.35, transparent: true, depthWrite: false, side: THREE.DoubleSide, emissive: 0xbfd6e4, emissiveIntensity: 0.16 }), { u });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = u.t;
    sh.vertexShader = sh.vertexShader.replace("void main() {", "varying vec2 vS;\nvoid main() {").replace("#include <uv_vertex>", "#include <uv_vertex>\n  vS = uv;");
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", NOISE + "uniform float uT; varying vec2 vS;\nvoid main() {").replace("#include <color_fragment>", `#include <color_fragment>
  { float y = pow(vS.y, .72), x = vS.x + (vn(vec2(vS.x * 5., y * 3. - uT * .9)) - .5) * .06, a = vn(vec2(x * 13. + y * 1.5, y * 9. - uT * 3.4)), b = vn(vec2(x * 37. - y * 3., y * 17. - uT * 5.2)), c = vn(vec2(x * 5., y * 4. - uT * 2.1));
    float edge = smoothstep(0., .22, vS.x + (c - .5) * .18) * smoothstep(0., .22, 1. - vS.x + (c - .5) * .18), k = a * .45 + b * .3 + c * .4;
    diffuseColor.a *= edge * smoothstep(.3, .74, k + (1. - y) * .16) * smoothstep(0., .035, vS.y) * mix(.95, .8, y); diffuseColor.rgb *= mix(.5, 1.08, smoothstep(.35, .8, k)); }`);
  };
  m.customProgramCacheKey = () => "falling"; return m;
}

/** A half-frozen lake seen from the shore: plates of pale, cracked, wind-swept ice with open dark water between them. */
export function frozen() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, envMapIntensity: 0.9 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("void main() {", "varying vec3 vAt;\nvoid main() {").replace("#include <uv_vertex>", "#include <uv_vertex>\n  vAt = (modelMatrix * vec4(position, 1.)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", NOISE + "varying vec3 vAt; float iceK = 0., dustK = 0.;\nvoid main() {").replace("#include <color_fragment>", `#include <color_fragment>
  { vec2 g = vAt.xz, w = g + 2.4 * vec2(vn(g * .31), vn(g * .31 + 7.)); float n = vn(w / 11.) * .55 + vn(w / 4.2) * .3 + vn(w / 1.4) * .15, far = 1. - smoothstep(30., 110., length(vViewPosition));
    iceK = smoothstep(.43, .455, n); dustK = smoothstep(.45, .75, vn(g * vec2(.22, .6) + 3.) * .6 + vn(g * 1.9) * .4) * iceK;
    float c1 = abs(vn(w / 3.1 + 11.) - .5), c2 = abs(vn(w / 1.1 + 5.) - .5), crack = max(1. - smoothstep(.004, .022, c1), .5 * (1. - smoothstep(.004, .03, c2))) * iceK * far, rim = smoothstep(.40, .43, n) * (1. - smoothstep(.455, .5, n));
    vec3 ice = mix(vec3(.23, .42, .5), vec3(.5, .66, .71), vn(w / 5.) * .6 + vn(w * 2.3) * .4);
    diffuseColor.rgb = mix(mix(vec3(.012, .045, .062), ice, iceK), vec3(.84, .88, .92), max(dustK * .85, rim * .7)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .92, .95), crack * .6); }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = mix(mix(.05, .24, iceK), .9, dustK);");
  };
  m.customProgramCacheKey = () => "frozen"; return m;
}

/** A tiling normal map of soft crossing ripples (a data texture: no canvas). */
export function ripples() {
  const N = 64, data = new Uint8Array(N * N * 4), h = (x: number, y: number) => Math.sin((x / N) * Math.PI * 2 * 3 + Math.sin((y / N) * Math.PI * 2) * 1.5) + 0.6 * Math.sin((y / N) * Math.PI * 2 * 5 + (x / N) * Math.PI * 2 * 2);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = h(x + 1, y) - h(x - 1, y), dy = h(x, y + 1) - h(x, y - 1), l = Math.hypot(dx, dy, 2);
    data.set([(-dx / l * 0.5 + 0.5) * 255, (-dy / l * 0.5 + 0.5) * 255, (2 / l * 0.5 + 0.5) * 255, 255], (y * N + x) * 4);
  }
  const t = new THREE.DataTexture(data, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true;
  return t;
}
