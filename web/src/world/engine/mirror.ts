import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { qualityNow, TIER } from "./renderer";
import { NOISE, noise } from "./surface";

// The pond's reflection is two pictures. The town around it doesn't move, so it is baked: a cube of pictures taken from over the water, one side at a
// time and again now and then (the daylight changes). What moves (you, the ducks, the cars) and what stands right by the water (trees, rocks) is mirrored live, over it. For that everything has a layer:
export const LAYER = { TOWN: 0, SMALL: 1, LIVE: 2, LIVE_SMALL: 3 } as const;
const { TOWN, SMALL, LIVE, LIVE_SMALL } = LAYER; // small: too small, too far or too low to be told in a live mirror
const TINY = /^(nature-(stone|grass|flowers|bush)|forest|leaf@|dapple|contact|spot-motes|(ground|road|walk|flat)@far|Avatar(Eye|Teeth|Left|Right))|-mirror$/, GOES = /^(Armature|AuxScene|drakes|hens|cars|pcar|nature-(tree|rock)-.*|contact.*|beams|.*-mirror)$/;
/** Sorts what is in the scene (people and cars come as they load: again each time the water comes near). */
export function sortLayers(o: THREE.Object3D, moving = false): void {
  moving ||= GOES.test(o.name) || !!(o as THREE.SkinnedMesh).isSkinnedMesh;
  if ((o as THREE.Light).isLight) o.layers.enableAll(); else o.layers.set(TINY.test(o.name) || o.name === "beams" ? (moving ? LIVE_SMALL : SMALL) : moving ? LIVE : TOWN);
  for (const c of o.children) sortLayers(c, moving);
}

/** Rings where drops land: two sizes of them, new places all the time (a slope at g). */
export const DROPS = `vec2 drops(vec2 g, float s) {
  vec2 n = vec2(0.); for (int i = 0; i < 2; i++) { vec2 c = floor(g), at = fract(g) - .5; float q = s * 1.5 + h2(c) * 9., age = fract(q), id = floor(q); vec2 o = at - (vec2(h2(c + id), h2(c - id + 4.)) - .5) * .5; float r = length(o) + 1e-3, x = r - age * .42; n += o / r * sin(x * 60.) * exp(-x * x * 500.) * (1. - age); g = g * 1.37 + 5.3; }
  return n; }
`;
/** The town pond's clock, the rain on it and its ducks (x, z, heading): one set for its mirror and its plain water. */
export const pond = { t: { value: 0 }, rain: { value: 0 }, tNoise: noise, lake: { value: new THREE.Vector4(0, 0, 1, 1) } /* its middle and half-sizes */, ducks: { value: Array.from({ length: 7 }, () => new THREE.Vector3(1e4, 1e4, 0)) } };
/** Its waves (a slope at g, seen from d metres): small ones on the wind in calm and ruffled patches, a ring where a fish came up, the ducks' rings and wakes. */
const WAVES = `uniform float t, rain; uniform vec3 ducks[7]; uniform vec4 lake;
${NOISE}${DROPS}// metres of open water from the pond's bank (which wanders: ch8-edge.ts, bank)
float offshore(vec2 g) { vec2 q = (g - lake.xy) / lake.zw; float r = length(q) + 1e-4, a = atan(q.y, q.x); return (1. - r) * r / length(q / lake.zw) + .08 * sin(a * 17.) + .06 * sin(a * 29. + 2.); }
// what floats by a bank, o metres out: algae in patches (green: how much), the white edge of the small waves lapping at it. Its colour, and how much it covers
vec4 floats(vec2 g, float o, float green) {
  if (o > 5.) return vec4(0.);
  float a = smoothstep(.52, .7, vn(g * .6 + 3.) + .3 * (vn(g * 2.6 + t * .03) - .5) + .2 * (1. - smoothstep(.1, 1.4, o))) * (1. - smoothstep(1.4, 3.4, o)) * (.35 + .65 * smoothstep(.3, .55, vn(g * 15.))) * green;
  float w = vn(g * 7. + vec2(t * .25, -t * .18)), lap = .06 + .05 * sin(t * .9 + vn(g * .7) * 9.);
  float f = smoothstep(-.03, .02, o) * (1. - smoothstep(lap, lap + .09, o + (w - .5) * .16));
  f = max(f, .7 * (1. - smoothstep(.0, .05, abs(o - lap - .24 - .14 * vn(g * 1.7)))) * smoothstep(.48, .66, w)) * (.4 + .6 * vn(g * 24.));
  return vec4(mix(mix(vec3(.09, .16, .03), vec3(.22, .3, .07), vn(g * 9.)), vec3(.8, .83, .79), f / max(f + a * (1. - f), 1e-3)), max(a * .88, f * .85));
}
vec2 waves(vec2 g, float d) {
  vec2 n = (vec2(vn(g * vec2(.8, 1.7) + vec2(t * .35, t * .5)), vn(g * vec2(1., 2.1) - vec2(t * .45, -t * .2) + 9.)) - .5) * .8;
  n += (vec2(vn(g * vec2(3.1, 5.2) + t * vec2(.9, 1.3)), vn(g * vec2(3.7, 4.6) - t * vec2(1.1, .7) + 5.)) - .5) * .55 * (1. - smoothstep(6., 30., d));
  n *= .45 + .9 * smoothstep(.3, .75, vn(g * .16 + t * .06));
  if (rain > .01) n = n * (1. + rain) + drops(g * 1.7, t) * rain * 1.1 * (1. - smoothstep(10., 26., d));
  vec2 c = floor(g / 5.), at = fract(g / 5.) * 5.; float q = t * .19 + h2(c + 3.7) * 7., age = fract(q), id = floor(q);
  if (h2(c + id) > .55) { vec2 o = at - (1.8 + 1.4 * vec2(h2(c + id * 1.3), h2(c - id * 2.1))); float r = length(o) + 1e-3, x = r - age * 1.7; n += o / r * sin(x * 22.) * exp(-x * x * 26.) * (1. - age) * (1. - age) * 1.3; }
  for (int i = 0; i < 7; i++) {
    vec2 o = g - ducks[i].xy; float r2 = dot(o, o); if (r2 > 9.) continue;
    float r = sqrt(r2) + 1e-3; n += o / r * sin(r * 17. - t * 7.) * exp(-r * 2.1) * .8;
    vec2 h = vec2(sin(ducks[i].z), cos(ducks[i].z)), a = vec2(h.y, -h.x); float s = -dot(o, h), l = dot(o, a), w = abs(l) - .12 - s * .34;
    if (s > 0.) n += a * sign(l) * sin(w * 26.) * exp(-w * w * 60.) * exp(-s * 1.1) * 1.1;
  }
  return n;
}
`;
/** The pond without a mirror (from afar, and on Lite): the same waves, with the sky's light in them. */
export function pondWater(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0x2c4a41, roughness: 0.3, metalness: 0, envMapIntensity: 0.7 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, pond);
    sh.vertexShader = "varying vec3 vAt; varying float vOff;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vOff = uv.x; vAt = (modelMatrix * vec4(transformed, 1.)).xyz;");
    sh.fragmentShader = "varying vec3 vAt; varying float vOff;\n" + WAVES + sh.fragmentShader // (vOff: metres from a big water's shore; past 900 it is the pond)
      .replace("#include <color_fragment>", "#include <color_fragment>\n  vec4 fl = vOff > 900. ? floats(vAt.xz, offshore(vAt.xz), 1.) : floats(vAt.xz * .45, vOff * .4, 0.); diffuseColor.rgb = mix(diffuseColor.rgb, fl.rgb, fl.a);").replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, .95, fl.a);")
      .replace("#include <normal_fragment_maps>", "{ float d = length(cameraPosition - vAt); vec2 n = waves(vAt.xz, d) * mix(1., .3, smoothstep(12., 90., d)); normal = normalize((viewMatrix * vec4(n.x * .3, 1., n.y * .3, 0.)).xyz); }")
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\n  reflectedLight.directSpecular = min(reflectedLight.directSpecular, directionalLights[0].color * .4);\n#endif\n  reflectedLight.directSpecular *= 1. - .8 * rain; reflectedLight.indirectSpecular *= 1. - .7 * rain;"); // (its glints as bright as the light is: the moon's are dim, and behind the rain clouds nearly gone)
  };
  m.customProgramCacheKey = () => "pond"; return m;
}

const WINDY = `uniform float t;
${NOISE}void main() {
  vec3 e = cameraPosition - vAt; float d = length(e), f = pow(1. - max(e.y / d, 0.), 4.), far = min(1., 9. / d + .3);
  vec2 g = vAt.xz; float gust = smoothstep(.38, .66, vn(g * vec2(.016, .05) + t * .03) * .7 + vn(g * vec2(.05, .16) - t * .05) * .3), near = 1. - smoothstep(20., 90., d);
  vec2 n = (vec2(vn(g * vec2(.9, 2.1) + vec2(t * .5, t * .7)), vn(g * vec2(1.1, 2.6) - vec2(t * .6, 0.) + 9.)) - .5) * near * 1.3 + (vec2(vn(g * vec2(.21, .6) + t * .25), vn(g * vec2(.26, .7) - t * .3 + 5.)) - .5); n *= mix(.22, 1.25, gust);
  vec4 p = vUv4; p.xy += n * vec2(.022, .085) * p.w * far; // long wavering reflections, as on slow water
  vec3 up = texture2DProj(tDiffuse, p).rgb; p.y += p.w * .012 * (n.x + gust); up = mix(up, texture2DProj(tDiffuse, p).rgb, .5);
  gl_FragColor = vec4(mix(deep, up, (.3 + .66 * f) * (1. - .22 * gust)), 1.);`;
/** Where the town is baked from, and the box its pictures are thought to stand on (the house fronts north of the park, the trees round it). */
const EYE = new THREE.Vector3(17, 1.4, 81), BOX = [new THREE.Vector3(-60, -5, 51), new THREE.Vector3(105, 90, 135)];
const POND = `uniform float k, whole; uniform samplerCube tTown; uniform vec3 eye, box0, box1, sky;
${WAVES}vec4 soft(vec4 p, float s) { // a picture in moving water is drawn out and soft, never sharp like glass
  return texture2DProj(tDiffuse, p) * .28 + (texture2DProj(tDiffuse, p + vec4(.2 * s, s, 0., 0.) * p.w) + texture2DProj(tDiffuse, p - vec4(.2 * s, s, 0., 0.) * p.w)) * .23 + (texture2DProj(tDiffuse, p + vec4(-.3 * s, 2.2 * s, 0., 0.) * p.w) + texture2DProj(tDiffuse, p - vec4(-.3 * s, 2.2 * s, 0., 0.) * p.w)) * .13; }
void main() {
  vec3 e = cameraPosition - vAt; float d = length(e); vec2 g = vAt.xz, n = waves(g, d) * .75 + (vec2(vn(g * vec2(5., 13.) + t * vec2(1.1, 1.9)), vn(g * vec2(6., 15.) - t * vec2(1.4, -1.2) + 3.)) - .5) * 1.1 * (1. - smoothstep(7., 34., d)); // fine ripples over the slow ones: they break the picture up
  float f = .05 + .52 * pow(1. - max(dot(normalize(vec3(n.x * .22, 1., n.y * .22)), e / d), 0.), 3.5); // looking down you see into it; only far out, at a low angle, does it mirror
  vec4 p = vUv4; p.xy += n * vec2(.01, .045) * p.w * min(1., 9. / d + .25);
  vec4 live = soft(p, .0055); vec3 up = live.rgb;
  if (whole < 1.) { // the baked town: where the mirrored ray meets the box, seen from the bake's eye
    vec3 o = reflect(-e / d, normalize(vec3(n.x * .07, 1., n.y * .07))); o.y = abs(o.y) + 1e-4; vec3 far3 = (mix(box0, box1, step(0., o)) - vAt) / o;
    up += textureCube(tTown, vAt + o * min(far3.x, min(far3.y, far3.z)) - eye, 1.6).rgb * (1. - live.a);
  }
  float light = dot(sky, vec3(.3, .6, .1)), r = length((g - lake.xy) / lake.zw) + (vn(g * 1.3 + t * .25) - .5) * .022; // the water has no light of its own: it takes the sky's
  vec3 c = mix(vec3(.05, .105, .078), vec3(.3, .25, .15), pow(smoothstep(.62, 1.02, r), 1.6)) * light * (.88 + .24 * vn(g * .35 + t * .03)); // green and murky, the sandy bottom coming through towards the shore
  c *= 1. + clamp(n.y * .8 + n.x * .45, -.45, .7); c += light * .1 * smoothstep(.22, .75, n.y + n.x * .5) * (1. - smoothstep(8., 34., d)); // each ripple's lit side
  c = mix(c, min(up, vec3(1.6 * light + .5)), f) + light * .22 * smoothstep(.968, .982, r) * (1. - smoothstep(.986, .998, r)); // the wet line at the shore
  vec4 fl = floats(g, offshore(g), 1.); c = mix(c, fl.rgb * light * (1.1 + n.y * .3), fl.a);
  gl_FragColor = vec4(c, k);`;

/** A lake as a mirror: a second look at the world, so only for scenes, and for play while you stand near it (`near`).
 *  Without `pond`: a big lake by day, with smooth and ruffled patches drifting over it. `pond`: the town's (see above), as sharp as the picture quality allows. */
export function lakeMirror(o: { x: number; z: number; rx: number; rz: number; y: number; size?: number; deep?: [number, number, number]; pond?: boolean }) {
  const px = o.size ?? 1024, m = new Reflector(new THREE.CircleGeometry(1, 96), { textureWidth: px, textureHeight: Math.round(px * 0.5625), multisample: 0, clipBias: 0.003, shader: {
    name: "lake", uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, deep: { value: new THREE.Vector3(...(o.deep ?? [0.006, 0.016, 0.022])) }, t: { value: 0 }, tNoise: noise, k: { value: 1 }, lake: { value: new THREE.Vector4(o.x, o.z, o.rx, o.rz) } },
    vertexShader: "uniform mat4 textureMatrix; varying vec4 vUv4; varying vec3 vAt;\nvoid main() { vUv4 = textureMatrix * vec4(position, 1.); vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 deep; varying vec4 vUv4; varying vec3 vAt;
${o.pond ? POND : WINDY}
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` } });
  m.rotation.x = -Math.PI / 2; m.scale.set(o.rx, o.rz, 1); m.position.set(o.x, o.y, o.z); m.visible = false; m.name = "lake-mirror";
  const mat = m.material as THREE.ShaderMaterial, u = mat.uniforms, eye = m.camera as THREE.PerspectiveCamera; let held = false, town: THREE.WebGLCubeRenderTarget | null = null, sides: THREE.CubeCamera | null = null, baked = 0, frame = 0, left = 0, light = 0;
  if (o.pond) { pond.lake.value.set(o.x, o.z, o.rx, o.rz); Object.assign(u, pond, { sky: { value: new THREE.Color() }, whole: { value: 1 }, tTown: { value: null }, eye: { value: EYE }, box0: { value: BOX[0] }, box1: { value: BOX[1] } }); mat.transparent = true; }
  /** One side of the baked town (not the one straight down). All five one after another at first and when the light has jumped (a scene ended in the evening), else one every second and a half. */
  const bake = (r: THREE.WebGLRenderer, s: THREE.Scene, w: number) => {
    if (town?.width !== w) { town?.dispose(); town = new THREE.WebGLCubeRenderTarget(w, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); sides = new THREE.CubeCamera(0.5, 1200, town); sides.position.copy(EYE); sides.layers.enable(SMALL); sides.coordinateSystem = r.coordinateSystem; sides.updateCoordinateSystem(); sides.updateMatrixWorld(true); baked = 0; left = 5; u.tTown.value = town.texture; }
    if (Math.abs(r.toneMappingExposure - light) > light * 0.05) { light = r.toneMappingExposure; left = 5; }
    if (left > 0) left--; else if (frame++ % 90) return;
    const was = r.getRenderTarget(), auto = r.shadowMap.autoUpdate, clear = r.autoClear, side = [5, 0, 1, 4, 2][baked++ % 5]; // north, over the jetty, first
    m.visible = false; r.shadowMap.autoUpdate = false; r.autoClear = true; r.setRenderTarget(town, side); r.render(s, sides!.children[side] as THREE.PerspectiveCamera);
    r.setRenderTarget(was); r.shadowMap.autoUpdate = auto; r.autoClear = clear; m.visible = true;
  };
  const reflect = m.onBeforeRender; m.onBeforeRender = (r, s, ...more) => { if (s.overrideMaterial) return; const w = o.pond && !held ? TIER[qualityNow].town : 0; if (!o.pond) return reflect.call(m, r, s, ...more);
    if (w) bake(r, s as THREE.Scene, w); u.whole.value = w ? 0 : 1; if (w && baked < 5) u.k.value = 0; if ((s as THREE.Scene).fog) u.sky.value.copy((s as THREE.Scene).fog!.color); eye.layers.set(LIVE); if (!w) eye.layers.enable(TOWN);
    const a = r.getClearAlpha(); r.setClearAlpha(w ? 0 : 1); reflect.call(m, r, s, ...more); r.setClearAlpha(a);
  }; // (not again for the soft-shading pass, which only wants its shape)
  /** The pond's mirror at this quality's size (Lite has none); the player may change the quality at any time. */
  const fits = () => { if (!o.pond) return true; const w = TIER[qualityNow].mirror, t = m.getRenderTarget(); if (w && t.width !== w) t.setSize(w, Math.round(w * 0.5625)); return w > 0; };
  return {
    mesh: m, step(dt: number) { u.t.value += dt; }, at(t: number) { u.t.value = t; },
    /** A scene has it (whole), or gives it back. */
    on(v: boolean) { held = m.visible = v && fits(); if (o.pond) u.k.value = 1; if (held && o.pond && m.parent) sortLayers(m.parent); },
    /** In play: there while you are on foot within ~26 m of the shore, coming in softly. */
    near(x: number, z: number, away = false) {
      if (held) return; const d = Math.hypot(Math.max(0, Math.abs(x - o.x) - o.rx), Math.max(0, Math.abs(z - o.z) - o.rz)), k = Math.min(1, Math.max(0, (26 - d) / 8)), was = m.visible;
      m.visible = !away && k > 0 && fits(); u.k.value = k; if (m.visible && !was && m.parent) sortLayers(m.parent);
    },
  };
}
