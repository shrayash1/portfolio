import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { ripples } from "./surface";

/** A lake as a mirror, for scenes only (a second look at the world every frame: too dear for play). `wind`: a big lake by day, with smooth and ruffled patches drifting over it. */
export function lakeMirror(o: { x: number; z: number; rx: number; rz: number; y: number; size?: number; deep?: [number, number, number]; wind?: boolean }) {
  const n = ripples(), px = o.size ?? 1024, m = new Reflector(new THREE.CircleGeometry(1, 96), { textureWidth: px, textureHeight: Math.round(px * 0.5625), multisample: 0, clipBias: 0.003, shader: {
    name: "lake", uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, nMap: { value: null }, deep: { value: new THREE.Vector3(...(o.deep ?? [0.006, 0.016, 0.022])) }, t: { value: 0 } },
    vertexShader: "uniform mat4 textureMatrix; varying vec4 vUv4; varying vec3 vAt;\nvoid main() { vUv4 = textureMatrix * vec4(position, 1.); vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform sampler2D tDiffuse, nMap; uniform float t; uniform vec3 deep; varying vec4 vUv4; varying vec3 vAt;
float hs(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + 1.), f.x), f.y); }
void main() {
  vec3 e = cameraPosition - vAt; float d = length(e), f = pow(1. - max(e.y / d, 0.), 4.), far = min(1., 9. / d + .3);
  ${o.wind ? `vec2 g = vAt.xz; float gust = smoothstep(.38, .66, ns(g * vec2(.016, .05) + t * .03) * .7 + ns(g * vec2(.05, .16) - t * .05) * .3), near = 1. - smoothstep(20., 90., d);
  vec2 n = (vec2(ns(g * vec2(.9, 2.1) + vec2(t * .5, t * .7)), ns(g * vec2(1.1, 2.6) - vec2(t * .6, 0.) + 9.)) - .5) * near * 1.3 + (vec2(ns(g * vec2(.21, .6) + t * .25), ns(g * vec2(.26, .7) - t * .3 + 5.)) - .5); n *= mix(.22, 1.25, gust);`
      : `vec2 n = (texture2D(nMap, vAt.xz * vec2(.09, .21) + vec2(t * .012, t * .02)).xy + texture2D(nMap, vAt.zx * vec2(.27, .13) - t * .017).xy) - 1.; float gust = 0.;`}
  vec4 p = vUv4; p.xy += n * vec2(.022, .085) * p.w * far; // long wavering reflections, as on slow water
  vec3 up = texture2DProj(tDiffuse, p).rgb; p.y += p.w * .012 * (n.x + gust); up = mix(up, texture2DProj(tDiffuse, p).rgb, .5);
  gl_FragColor = vec4(mix(deep, up, (.3 + .66 * f) * (1. - .22 * gust)), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` } });
  m.rotation.x = -Math.PI / 2; m.scale.set(o.rx, o.rz, 1); m.position.set(o.x, o.y, o.z); m.visible = false; m.name = "lake-mirror";
  const reflect = m.onBeforeRender; m.onBeforeRender = (r, s, ...more) => { if (!s.overrideMaterial) reflect.call(m, r, s, ...more); }; // (not again for the soft-shading pass, which only wants its shape)
  const u = (m.material as THREE.ShaderMaterial).uniforms; u.nMap.value = n;
  return { mesh: m, on(v: boolean) { m.visible = v; }, step(dt: number) { u.t.value += dt; }, at(t: number) { u.t.value = t; } };
}
