import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { DROPS, LAYER, pond, sortLayers } from "./mirror";
import { qualityNow, TIER } from "./renderer";
import type { Preset } from "./sky";
import { NOISE, noise } from "./surface";

// Rain over the town, and what it leaves: dark streets with puddles that mirror the lamps, the shop fronts and the cars, rings on the
// water. Everything reads the same few numbers (`weather`); dry, nothing here is drawn and the streets are as rough as ever.

const ramp = THREE.MathUtils.smoothstep;
/** How hard it rains at p, where in the day (0..1): one shower, from nightfall to after midnight. Pure. */
export const rainAt = (p: number) => ramp(p, 0.265, 0.3) * (1 - ramp(p, 0.43, 0.47));
/** How wet the streets are: soon after the rain starts, and for hours after it. */
export const wetAt = (p: number) => ramp(p, 0.27, 0.31) * (1 - ramp(p, 0.47, 0.64));
/** The day's light under the rain: cloud over the stars, less moon, the air thick and blue. */
export function underRain<T extends Preset>(d: T, rain: number): T {
  if (rain <= 0) return d; const fog = new THREE.Color(d.fog).lerp(new THREE.Color(0x1b3a4c), 0.75 * rain).getHex();
  return { ...d, fog, dens: d.dens * (1 + 1.6 * rain), si: d.si * (1 - 0.7 * rain), clouds: (d.clouds ?? 0) + (1.25 - (d.clouds ?? 0)) * rain };
}

export const weather = { wet: { value: 0 }, rain: pond.rain, clock: { value: 0 }, street: { value: null as THREE.Texture | null }, onStreet: { value: new THREE.Matrix4() }, mirrored: { value: 0 }, tNoise: noise };
const PLANE = 0.03; // between the road (0) and the pavement (0.15): one mirror does for both
/** A street or pavement (a `detailed` "land" material: it brings vAt and the noise). `street`: cracked here and there, lower along its kerbs, its grain in relief.
 *  Wet, it is only damp and dark; the water lies where the ground is low (`level` against `low`): along the kerbs, in dips and cracks, and sinks away as it dries. */
export function rained<M extends THREE.MeshStandardMaterial>(m: M, street = false): M {
  const dry = m.onBeforeCompile, key = m.customProgramCacheKey(); if (street && m.map && qualityNow !== "lite") { m.bumpMap = m.map; m.bumpScale = 1.6; }
  m.onBeforeCompile = (sh, r) => {
    dry.call(m, sh, r); if (!sh.fragmentShader.includes("vAt")) return; Object.assign(sh.uniforms, weather);
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", `uniform float wet, rain, clock, mirrored; uniform sampler2D street; uniform mat4 onStreet;\n${DROPS}void main() { float wetK = 0., pool = 0., rim = 0., crack = 0.;`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
  { vec2 q = vAt.xz; float px = length(fwidth(q));
    ${street ? `if (px < .14) { vec2 w = vec2(vn(q * 1.9), vn(q.yx * 1.9 + 9.)) - .5 + (vec2(vn(q * 6.7), vn(q.yx * 6.7 + 3.)) - .5) * .45; // cracks: long wandering ones and a finer net, in worn stretches only (a, b: metres from the line)
      float v1 = vn(q * .21 + w * .15), v2 = vn(q.yx * .52 + w * .32 + 31.), g1 = length(vec2(dFdx(v1), dFdy(v1))) / px, g2 = length(vec2(dFdx(v2), dFdy(v2))) / px, a = abs(v1 - .5) / max(g1, .03), b = abs(v2 - .5) / max(g2, .03), worn = smoothstep(.46, .6, vn(q * .055 + 5.));
      crack = max((1. - smoothstep(.006, .02 + px * .5, a)) * smoothstep(.03, .08, g1), (1. - smoothstep(.004, .013 + px * .5, b)) * smoothstep(.06, .16, g2) * smoothstep(.5, .62, vn(q * .1 + 17.)) * .8) * worn * (1. - smoothstep(.05, .14, px)); diffuseColor.rgb *= 1. - .68 * crack; }` : ""}
    if (wet > .01) { vec2 e = q + (vec2(vn(q * .7 + 3.), vn(q.yx * .7 + 11.)) - .5) * 2.4 + (vec2(vn(q * 3.1), vn(q.yx * 3.1 + 5.)) - .5) * .6, u = abs(mod(q + 40., 40.) - 20.), v = abs(mod(e + 40., 40.) - 20.); // (e: bent every which way and turned, so no puddle has the noise's square corners or runs straight beside a kerb)
      float low = vn(mat2(.8, .6, -.6, .8) * e * .21) * .55 + vn(mat2(.6, -.8, .8, .6) * e * .83) * .3 + vn(e * 3.3) * .15 - .06 * crack${street ? " - .2 * vn(q * .27 + 21.) * max(smoothstep(4.2, 6., v.x) * step(u.x, 6.1), smoothstep(4.2, 6., v.y) * step(u.y, 6.1)) * step(max(abs(q.x), abs(q.y)), 98.)" : " + .05"}, level = .37 * smoothstep(0., .7, wet);
      float flatK = step(.5, vFace.y); pool = (1. - smoothstep(level - .02, level, low)) * flatK; rim = (1. - smoothstep(level, level + .1, low)) * flatK; wetK = wet * flatK;
      diffuseColor.rgb *= 1. - wetK * (.3 + .2 * rim + .25 * pool); roughnessFactor = mix(roughnessFactor, mix(.72 - .2 * rim, mix(.1, .5, mirrored), pool), wetK); } }`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n  normal = normalize(mix(normal, nonPerturbedNormal, pool)); // (water lies flat over the grain)")
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n  reflectedLight.directSpecular *= 1. - .8 * rain; reflectedLight.indirectSpecular *= 1. - .7 * rain;") // (cloud over the moon)
      .replace("#include <opaque_fragment>", `if (wetK * mirrored > .01) {
    vec3 e = cameraPosition - vAt; float d = length(e), f = .05 + .95 * pow(1. - max(e.y / d, 0.), 4.), close = 1. - smoothstep(8., 24., d);
    vec2 n = vec2(0.); if (rain > .01 && close * pool > 0.) n = drops(vAt.xz * 2.4, clock) * rain * close * pool * .014;
    vec4 p = onStreet * vec4(vAt.x, -vAt.z, 0., 1.); vec2 uv = p.xy / p.w + n; float smear = mix(.2, .012, pool) * (.35 + .65 * min(1., 7. / d)), j = h2(gl_FragCoord.xy);
    vec3 s = vec3(0.); for (int i = 0; i < 6; i++) { float a = (float(i) + j) / 6. - .3; s += min(texture2D(street, uv + vec2((vn(vAt.xz * 23. + float(i)) - .5) * .02 * (1. - pool), a * smear)).rgb, vec3(1.8)); } // damp asphalt only glimmers, the lights drawn out into long soft smears; a puddle shows them whole
    outgoingLight = mix(outgoingLight, s / 6., min(f * 1.15, .9) * wetK * mix(.13 + .16 * rim, 1., pool));
  } else if (wetK > .01 && max(abs(vAt.x), abs(vAt.z)) < 66.) { // no mirror (Lite): where the mirrored look meets the rows of lit shops, 9 m either side of a street every 40 m
    vec3 e = vAt - cameraPosition; float d = length(e); vec3 o = e / d; vec2 u = mod(vAt.xz + vec2(40.), 40.) - 20., t = (sign(o.xz) * 9. - u) / (o.xz + step(abs(o.xz), vec2(1e-3)) * 1e-3), on = step(abs(u), vec2(9.));
    float a = on.x > .5 && abs(u.y + o.z * t.x) > 9. ? t.x : 1e3, b = on.y > .5 && abs(u.x + o.x * t.y) > 9. ? t.y : 1e3, far = min(a, b), y = -o.y * far + (vn(vAt.xz * vec2(9., 7.)) + vn(vAt.zx * 2.3) - 1.) * mix(2.6, .15, pool);
    vec2 h = vAt.xz + o.xz * far; float shop = far < 60. ? smoothstep(-.4, 1.2, y) * smoothstep(3.8, 1.6, y) * (.2 + .8 * smoothstep(.3, .6, vn((a < b ? h.yy : h.xx) * .6))) : 0.;
    outgoingLight += vec3(.5, .29, .13) * shop * (.05 + .95 * pow(1. - max(-o.y, 0.), 4.)) * wetK * mix(.22 + .2 * rim, 1.3, pool) * (1. - smoothstep(25., 60., d));
  }
  #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => key + "rained" + street; return m;
}

/** The rain itself: one draw, streaks wrapped round the camera; as many as the quality allows. */
function streaks() {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  let k = 11; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647, N = 2600; g.setAttribute("at", new THREE.InstancedBufferAttribute(new Float32Array(N * 4).map(rnd), 4)); g.instanceCount = 0;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { rain: weather.rain, clock: weather.clock, tint: { value: new THREE.Color() } }, vertexShader: `attribute vec4 at; uniform float clock; varying float a; varying vec2 u;
void main() { vec3 box = vec3(22., 13., 22.), p = at.xyz * box; p.y -= clock * (15. + 5. * at.w); p.x += clock * 1.2; p = mod(p - cameraPosition, box) - box * .5 + cameraPosition;
  vec3 fall = normalize(vec3(-1.2, 17., 0.)), side = normalize(cross(fall, cameraPosition - p)); float d = distance(p, cameraPosition); a = smoothstep(.6, 2.2, d) * (1. - smoothstep(8., 11., d)) * step(0., p.y) * (.5 + .5 * at.w); u = position.xy;
  gl_Position = projectionMatrix * viewMatrix * vec4(p + side * position.x * (.0035 + .0011 * d) + fall * position.y * (.34 + .3 * at.w), 1.); }`,
    fragmentShader: `uniform float rain; uniform vec3 tint; varying float a; varying vec2 u; void main() { gl_FragColor = vec4(tint, a * rain * .34 * (1. - u.x * u.x) * u.y * (1.6 - u.y)); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
  m.frustumCulled = false; m.visible = false; m.name = "contact-rain"; m.renderOrder = 6; return m; // (after the sky)
}

/** The town's rain. Call step() every frame of play with where the day is (null: a scene or a chosen time of day, which stay dry). */
export function showers() {
  const falls = streaks(), all = new THREE.Group().add(falls);
  const glass = new Reflector(new THREE.PlaneGeometry(1, 1), { textureWidth: 8, textureHeight: 8, multisample: 0, clipBias: 0.02, shader: { name: "street", uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } }, vertexShader: "uniform mat4 textureMatrix; void main() { gl_Position = vec4(2., 2., 2., 1.); }", fragmentShader: "uniform sampler2D tDiffuse; void main() { gl_FragColor = vec4(0.); }" } });
  glass.rotation.x = -Math.PI / 2; glass.position.y = PLANE; glass.frustumCulled = false; glass.visible = false; glass.renderOrder = -20; glass.name = "street-mirror"; all.add(glass); // (nothing of it is seen: it looks up from the street before the street is drawn; on Standard every second picture, the smears hide it)
  const look = glass.onBeforeRender, target = glass.getRenderTarget(); weather.street.value = target.texture; weather.onStreet.value = (glass.material as THREE.ShaderMaterial).uniforms.textureMatrix.value;
  let turn = 0; glass.onBeforeRender = (r, s, ...more) => { if (s.overrideMaterial || (qualityNow === "standard" && turn++ % 2)) return; (glass.camera as THREE.Camera).layers.set(LAYER.TOWN); (glass.camera as THREE.Camera).layers.enable(LAYER.LIVE); look.call(glass, r, s, ...more); };
  return { all, step(dt: number, p: number | null) {
    const k = p === null ? 1 : 1 - Math.exp(-dt * 1.5), rain = p === null ? 0 : rainAt(p), wet = p === null ? 0 : wetAt(p), T = TIER[qualityNow];
    weather.clock.value = (weather.clock.value + dt) % 600; weather.rain.value += (rain - weather.rain.value) * k; weather.wet.value += (wet - weather.wet.value) * k;
    falls.visible = weather.rain.value > 0.02; if (falls.visible) { falls.geometry.instanceCount = Math.round(T.rain * weather.rain.value); const f = (all.parent as THREE.Scene | null)?.fog; if (f) (falls.material.uniforms.tint.value as THREE.Color).copy(f.color).multiplyScalar(2.2).addScalar(0.1); }
    const on = T.street > 0 && weather.wet.value > 0.02; if (on && !glass.visible && all.parent) sortLayers(all.parent); glass.visible = on; weather.mirrored.value = on ? 1 : 0;
    if (on && target.width !== T.street) target.setSize(T.street, Math.round(T.street * 0.5625));
  } };
}
