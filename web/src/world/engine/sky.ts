import * as THREE from "three";
import { Sky } from "three/examples/jsm/objects/Sky.js";

export type TimeName = "morning" | "golden" | "dusk";

export const TIMES = {
  morning: { elev: 30, az: 150, sun: 0xfff0dc, si: 4.2, hemi: 0.75, fog: 0xe6d6c4, dens: 0.0019, exp: 0.62, lamps: 0 },
  golden: { elev: 10, az: 188, sun: 0xffb46e, si: 5.2, hemi: 0.6, fog: 0xeaa97c, dens: 0.0022, exp: 0.68, lamps: 0 },
  dusk: { elev: -1.5, az: 230, sun: 0x9a7ac0, si: 0.5, hemi: 0.4, fog: 0x5b4870, dens: 0.0026, exp: 1.25, lamps: 1 },
};

export type Preset = (typeof TIMES)[TimeName] & { dome?: number; clouds?: number; amb?: number; blue?: number }; // dome: how bright the sky itself is drawn; amb: how strong its light on things is (less = deeper shadows; snow must stay under 1 / exp or it glows white); clouds 0..1; blue 0..1: a clear blue sky painted over the hazy one, less near the sun
/** A time-of-day preset with a chapter's own tweaks (fog, exposure, light) laid over it. */
export const preset = (name: TimeName, over?: Partial<Preset>): Preset => ({ ...TIMES[name], ...over });

const SKY_PARAMS = { turbidity: 7, rayleigh: 2.2, mieCoefficient: 0.006, mieDirectionalG: 0.86 } as const;

export function createSky(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  const sky = new Sky();
  sky.scale.setScalar(4500);
  const look = { dome: { value: 1 }, clouds: { value: 0 }, blue: { value: 0 } };
  sky.material.onBeforeCompile = (sh) => { // soft high clouds, lit gold toward the sun
    Object.assign(sh.uniforms, look);
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", `uniform float dome, clouds, blue;
float ch(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(ch(i), ch(i + vec2(1, 0)), f.x), mix(ch(i + vec2(0, 1)), ch(i + 1.), f.x), f.y); }
void main() {`).replace("gl_FragColor = vec4( retColor, 1.0 );", `vec3 cd = normalize(vWorldPosition - cameraPosition); vec3 skyC = retColor * dome; float up = max(cd.y, 0.);
  skyC = mix(skyC, mix(vec3(.42, .78, 1.5), vec3(.035, .17, .72), pow(up, .5)), blue * (1. - .75 * smoothstep(.93, .9995, dot(cd, vSunDirection))));
  if (clouds > 0. && cd.y > .01) {
    vec2 cp = cd.xz / (cd.y + .12) * vec2(1.1, 1.9); float c = 0., a = .5; for (int i = 0; i < 5; i++) { c += a * cn(cp); cp = cp * 2.07 + 3.1; a *= .5; }
    float cover = smoothstep(.62 - .3 * clouds, .86 - .2 * clouds, c) * smoothstep(.02, .2, cd.y), glow = pow(max(dot(cd, vSunDirection), 0.), 5.);
    skyC = mix(skyC, mix(vec3(.62, .52, .56), vec3(1.5, 1.12, .74), glow) * (.75 + .5 * c), cover * .85);
  }
  gl_FragColor = vec4( skyC, 1.0 );`);
  };
  scene.add(sky);
  const sun = new THREE.DirectionalLight(0xffd2a0, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 320 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(0xffe3c4, 0x7a4e36, 0.6);
  scene.add(hemi);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const sunDir = new THREE.Vector3();
  let envRT: THREE.WebGLRenderTarget | undefined;

  function setTime(name: TimeName, over?: Partial<Preset>): number {
    const t = preset(name, over);
    sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - t.elev), THREE.MathUtils.degToRad(t.az));
    sky.material.uniforms.sunPosition.value.copy(sunDir);
    look.dome.value = t.dome ?? 1; look.clouds.value = t.clouds ?? 0;
    look.blue.value = t.blue ?? 0; scene.userData.sun = t.elev > 0 ? sunDir : null; // (for the lens pass's light shafts)
    Object.entries(SKY_PARAMS).forEach(([k, v]) => (sky.material.uniforms[k].value = v));
    sun.color.set(t.sun);
    sun.intensity = t.si;
    hemi.intensity = t.hemi;
    scene.fog = new THREE.FogExp2(t.fog, t.dens);
    renderer.toneMappingExposure = t.exp;
    // image-based light from this sky, so every surface picks up its colour
    const envScene = new THREE.Scene();
    const s2 = new Sky();
    s2.scale.setScalar(4500);
    s2.material.uniforms.sunPosition.value.copy(sunDir);
    Object.entries(SKY_PARAMS).forEach(([k, v]) => (s2.material.uniforms[k].value = v));
    s2.material.uniforms.amb = { value: t.amb ?? 1 };
    s2.material.fragmentShader = "uniform float amb;\n" + s2.material.fragmentShader.replace("vec4( retColor, 1.0 )", "vec4( retColor * amb, 1.0 )");
    envScene.add(s2);
    envRT?.dispose();
    envRT = pmrem.fromScene(envScene);
    scene.environment = envRT.texture;
    s2.geometry.dispose();
    s2.material.dispose();
    return t.lamps;
  }

  // keep the shadow box around the player
  const at = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), TEXEL = 80 / 2048;
  function followShadow(target: THREE.Vector3) {
    right.set(0, 1, 0).cross(sunDir).normalize(); up.crossVectors(sunDir, right); // moved in whole shadow pixels, so the edges stay still while you walk
    at.copy(target).addScaledVector(right, Math.round(target.dot(right) / TEXEL) * TEXEL - target.dot(right)).addScaledVector(up, Math.round(target.dot(up) / TEXEL) * TEXEL - target.dot(up));
    sun.position.copy(at).addScaledVector(sunDir, 120);
    sun.target.position.copy(at);
  }

  return { setTime, followShadow, sunDir };
}
