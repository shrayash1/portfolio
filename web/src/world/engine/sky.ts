import * as THREE from "three";
import { moonTexture } from "./moon";
import { Sky } from "three/examples/jsm/objects/Sky.js";

export type TimeName = "morning" | "golden" | "dusk";

export const TIMES = {
  morning: { elev: 30, az: 150, sun: 0xfff0dc, si: 4.2, hemi: 0.75, fog: 0xe6d6c4, dens: 0.0019, exp: 0.62, lamps: 0 },
  golden: { elev: 10, az: 188, sun: 0xffb46e, si: 5.2, hemi: 0.6, fog: 0xeaa97c, dens: 0.0022, exp: 0.68, lamps: 0 },
  dusk: { elev: -1.5, az: 230, sun: 0x9a7ac0, si: 0.5, hemi: 0.4, fog: 0x5b4870, dens: 0.0026, exp: 1.25, lamps: 1 },
};

export type Preset = (typeof TIMES)[TimeName] & { dome?: number; clouds?: number; amb?: number; blue?: number; night?: number }; // dome: how bright the sky itself is drawn; amb: how strong its light on things is (less = deeper shadows; snow must stay under 1 / exp or it glows white); clouds 0..1; blue 0..1: a clear blue sky painted over the hazy one, less near the sun; night 0..1: stars, a moon and a dark sky over it all (a moving day has it; then the light is the moon's once the sun is down)
/** A time-of-day preset with a chapter's own tweaks (fog, exposure, light) laid over it. */
export const preset = (name: TimeName, over?: Partial<Preset>): Preset => ({ ...TIMES[name], ...over });

/** Where the moon stands (it doesn't move: nobody watches it long enough to tell). */
const MOON = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(48), THREE.MathUtils.degToRad(35)), NIGHT_HEMI = new THREE.Color(0x8ea9e0);
/** The night's own colour: deep blue overhead, paler at the horizon with the town's warm glow in it, bright round the moon. */
const NIGHT_SKY = `vec3 nightSky(vec3 d) { float u = max(d.y, 0.); return mix(vec3(.034, .046, .085), vec3(.005, .011, .034), pow(u, .45)) + vec3(.05, .031, .016) * pow(1. - u, 9.) + vec3(.07, .085, .12) * pow(max(dot(d, moon), 0.), 40.); }\n`;
const SKY_PARAMS = { turbidity: 7, rayleigh: 2.2, mieCoefficient: 0.006, mieDirectionalG: 0.86 } as const;

export function createSky(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  const sky = new Sky();
  sky.scale.setScalar(4500); sky.renderOrder = 5; // after everything solid: only the sky that shows is painted (its clouds are the dearest pixels in the picture)
  const look = { dome: { value: 1 }, clouds: { value: 0 }, blue: { value: 0 }, night: { value: 0 }, moon: { value: MOON }, moonMap: { value: null as THREE.Texture | null } };
  sky.material.onBeforeCompile = (sh) => { // soft high clouds, lit gold toward the sun
    Object.assign(sh.uniforms, look);
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", `uniform float dome, clouds, blue, night; uniform vec3 moon; uniform sampler2D moonMap;
float ch(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(ch(i), ch(i + vec2(1, 0)), f.x), mix(ch(i + vec2(0, 1)), ch(i + 1.), f.x), f.y); }
${NIGHT_SKY}void main() {`).replace("gl_FragColor = vec4( retColor, 1.0 );", `vec3 cd = normalize(vWorldPosition - cameraPosition); vec3 skyC = retColor * dome; float up = max(cd.y, 0.);
  skyC = mix(skyC, mix(vec3(.42, .78, 1.5), vec3(.035, .17, .72), pow(up, .5)), blue * (1. - .75 * smoothstep(.93, .9995, dot(cd, vSunDirection))));
  if (night > 0.) {
    vec3 q = cd * 170., c = floor(q), f = fract(q) - .5; float h = fract(sin(dot(c, vec3(127.1, 311.7, 74.7))) * 43758.5453), k = dot(cd, moon);
    vec3 n = nightSky(cd) + vec3(.8, .88, 1.) * step(.9955, h) * smoothstep(.42, .08, length(f)) * (.25 + fract(h * 9137.)) * smoothstep(.02, .3, up);
    vec3 mx = normalize(cross(vec3(0., 1., 0.), moon)); vec2 mp = vec2(dot(cd, mx), dot(cd, cross(moon, mx))) / .026; float mr = length(mp), disc = smoothstep(1., 1. - max(1.5 * fwidth(mr), .01), mr) * step(0., k);
    vec3 face = texture2D(moonMap, vec2(-mp.x, mp.y) * .5 + .5).rgb; n += vec3(.09, .105, .14) * exp(-max(mr - .9, 0.) * 1.3) * step(0., k); // (its light in the air round it)
    n = mix(n, nightSky(cd) + face * face * 1.7, disc); // the moon itself (engine/moon.ts); its dark side is the sky's own colour, without stars
    skyC = mix(skyC, n, night);
  }
  if (clouds > 0. && cd.y > .01) {
    vec2 cp = cd.xz / (cd.y + .12) * vec2(1.1, 1.9); float c = 0., a = .5; for (int i = 0; i < 5; i++) { c += a * cn(cp); cp = cp * 2.07 + 3.1; a *= .5; }
    float cover = smoothstep(.62 - .3 * clouds, .86 - .2 * clouds, c) * smoothstep(.02, .2, cd.y), glow = pow(max(dot(cd, vSunDirection), 0.), 5.);
    skyC = mix(skyC, mix(mix(vec3(.62, .52, .56), vec3(1.5, 1.12, .74), glow), vec3(.04, .046, .066) + vec3(.16, .18, .22) * pow(max(dot(cd, moon), 0.), 12.), night) * (.75 + .5 * c), cover * .85);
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
  const sunDir = new THREE.Vector3(), skySun = new THREE.Vector3(); // where the light comes from; where the sun is drawn
  let envRT: THREE.WebGLRenderTarget | undefined;

  // the image-based light: this sky with no clouds, disc or stars, so every surface picks up its colour
  const envScene = new THREE.Scene(), s2 = new Sky(), envLook = { amb: { value: 1 }, night: look.night, moon: look.moon };
  s2.scale.setScalar(4500);
  s2.material.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, envLook); sh.fragmentShader = "uniform float amb, night; uniform vec3 moon;\n" + sh.fragmentShader.replace("void main() {", NIGHT_SKY + "void main() {").replace("vec4( retColor, 1.0 )", "vec4( mix( retColor * amb, nightSky( normalize( vWorldPosition - cameraPosition ) ) * 2.4, night ), 1.0 )"); };
  envScene.add(s2);
  envScene.background = new THREE.DataTexture(new Uint8Array(4), 1, 1); envScene.background.needsUpdate = true; // (never seen, behind the sky: with none, three makes and compiles a throw-away one at every remake, a 50 ms stop)
  const lit = { elev: 1e9, night: 0, amb: 0, az: 0 }; // what the image-based light was last made from

  /** Lights the scene as t says. fresh: remake the image-based light now (it costs a few ms); without it only once the sky has moved enough to show. */
  function shine(t: Preset, fresh: boolean): number {
    const night = t.night ?? 0, moonlit = t.night !== undefined && t.elev < -3, rad = THREE.MathUtils.degToRad;
    skySun.setFromSphericalCoords(1, rad(90 - Math.max(t.elev, -1.9)), rad(t.az)); // (the afterglow stays on the horizon until the night covers it)
    if (moonlit) sunDir.copy(MOON); else sunDir.setFromSphericalCoords(1, rad(90 - (t.night === undefined ? t.elev : Math.max(t.elev, 4))), rad(t.az));
    look.dome.value = t.dome ?? 1; look.clouds.value = t.clouds ?? 0; look.blue.value = t.blue ?? 0; look.night.value = night; if (night > 0) look.moonMap.value ??= moonTexture();
    scene.userData.sun = t.elev > 0 ? skySun : null; // (for the lens pass's light shafts)
    for (const m of [sky.material, s2.material]) { m.uniforms.sunPosition.value.copy(skySun); Object.entries(SKY_PARAMS).forEach(([k, v]) => (m.uniforms[k].value = v)); }
    sun.color.set(t.sun);
    sun.intensity = t.si * (t.night === undefined ? 1 : moonlit ? THREE.MathUtils.smoothstep(-t.elev, 3, 9) : THREE.MathUtils.smoothstep(t.elev, -3, 1.5)); // the sun hands over to the moon while both are out
    hemi.intensity = t.hemi; hemi.color.setHex(0xffe3c4).lerp(NIGHT_HEMI, night);
    if (fresh || !(scene.fog instanceof THREE.FogExp2)) scene.fog = new THREE.FogExp2(t.fog, t.dens); else { scene.fog.color.set(t.fog); scene.fog.density = t.dens; }
    renderer.toneMappingExposure = t.exp;
    if (fresh || Math.abs(t.elev - lit.elev) > 1 || Math.abs(night - lit.night) > 0.05 || Math.abs((t.amb ?? 1) - lit.amb) > 0.04) {
      Object.assign(lit, { elev: t.elev, night, amb: t.amb ?? 1 }); envLook.amb.value = t.amb ?? 1;
      const old = envRT; envRT = pmrem.fromScene(envScene); scene.environment = envRT.texture; old?.dispose();
    }
    return t.lamps;
  }
  const setTime = (name: TimeName, over?: Partial<Preset>) => shine(preset(name, over), true);
  /** A moving day's light now (called every frame). */
  const day = (t: Preset) => shine(t, false);

  // keep the shadow box around the player
  const at = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), TEXEL = 80 / 2048;
  function followShadow(target: THREE.Vector3) {
    right.set(0, 1, 0).cross(sunDir).normalize(); up.crossVectors(sunDir, right); // moved in whole shadow pixels, so the edges stay still while you walk
    at.copy(target).addScaledVector(right, Math.round(target.dot(right) / TEXEL) * TEXEL - target.dot(right)).addScaledVector(up, Math.round(target.dot(up) / TEXEL) * TEXEL - target.dot(up));
    sun.position.copy(at).addScaledVector(sunDir, 120);
    sun.target.position.copy(at); sky.position.copy(target); // (the dome goes along: a set far from the origin is still under it)
  }

  return { setTime, day, followShadow, sunDir };
}
