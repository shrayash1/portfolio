import * as THREE from "three";
import { NOISE, noise } from "./surface";
import type { Bit } from "./props";

// Smoke, dust, mist, fire, sparks and water: soft cards that face you, all in one draw call. Smoke is torn at its edge by
// noise and lit from the sun's side; fire burns out from its rim, white to red; sparks and drops stretch along their flight.
const SHAPE: Partial<Record<Bit["kind"], number>> = { smoke: 0, fire: 1, spark: 2, water: 3 };
const VS = `attribute vec3 iAt, iFly, iTint; attribute vec4 iLook; varying vec2 vQ; varying vec4 vLook; varying vec3 vTint;
void main() {
  vQ = position.xy * 2.; vLook = iLook; vTint = iTint; vec4 mv = viewMatrix * vec4(iAt, 1.); vec2 c = position.xy * iLook.x;
  if (iLook.z > 1.5) { vec2 d = (viewMatrix * vec4(iFly, 0.)).xy; float l = length(d); d = l > .05 ? d / l : vec2(0., 1.); c = d * c.y * (1. + l * (iLook.z < 2.5 ? .55 : .3)) + vec2(d.y, -d.x) * c.x * .5; }
  else { float a = iLook.w * 6.28 + iLook.y * (iLook.w - .5) * 2.4; c = mat2(cos(a), sin(a), -sin(a), cos(a)) * c; }
  mv.xy += c; gl_Position = projectionMatrix * mv;
}`;
const FS = `uniform vec3 uLight, uSun, uSunDir; varying vec2 vQ; varying vec4 vLook; varying vec3 vTint;
${NOISE}void main() {
  float r = length(vQ), age = vLook.y, k = vLook.z; vec3 c; float a, m; // c its colour, m how much of that is added, a how much it covers
  if (k < 1.5) {
    if (r > 1.) discard;
    vec2 p = vQ * 2.1 + vLook.w * 60.; float n = vn(p + age) * .6 + vn(p * 2.3 - age * 1.5) * .4;
    if (k < .5) { // smoke, dust, mist
      a = (1. - smoothstep(.1, 1., r + (n - .45) * 1.1)) * smoothstep(0., .08, age) * pow(1. - age, 1.2) * .75;
      vec3 face = normalize(vec3(vQ + (n - .5) * .9, sqrt(max(0., 1. - r * r)) + .25)); c = vTint * (uLight + uSun * (.25 + .75 * max(0., dot(face, uSunDir)))) * (.72 + .5 * n); m = a;
    } else { // fire: eaten away from the rim as it ages
      float burn = (1. - r) * .75 + n * .75 - age * 1.15; a = smoothstep(.12, .5, burn); float hot = smoothstep(.35, 1., burn);
      c = mix(vec3(1., .13, .02), mix(vec3(1., .5, .1), vec3(1., .86, .5), hot), smoothstep(.2, .7, burn)) * (1.2 + 5. * hot); m = a; a *= .5 * (1. - age);
    }
  } else {
    a = (1. - smoothstep(.1, 1., abs(vQ.x))) * (1. - smoothstep(.1, 1., abs(vQ.y)));
    if (k < 2.5) { c = mix(vec3(1., .8, .45), vec3(1., .3, .06), age) * 7. * (1. - age); m = a; a = 0.; } // a spark
    else { a *= .55; c = vec3(.8, .9, .97) * (uLight * 1.3 + uSun * .9); m = a; } // water
  }
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb *= m; // (after the tone curve: Lite applies it right here)
}`;

const SKY = new THREE.Color();
export class Puffs {
  mesh: THREE.Mesh; private at: Record<"iAt" | "iFly" | "iTint" | "iLook", THREE.InstancedBufferAttribute>; private geo = new THREE.InstancedBufferGeometry(); private col = new THREE.Color();
  constructor(readonly cap: number) {
    const card = new THREE.PlaneGeometry(1, 1); this.geo.setIndex(card.index); this.geo.setAttribute("position", card.getAttribute("position"));
    const a = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.at = { iAt: a(3), iFly: a(3), iTint: a(3), iLook: a(4) }; for (const [k, v] of Object.entries(this.at)) this.geo.setAttribute(k, v); this.geo.instanceCount = 0;
    const u = { tNoise: noise, uLight: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) } };
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    Object.assign(this.mesh, { name: "puffs", frustumCulled: false, visible: false, renderOrder: 7 });
    this.mesh.onBeforeRender = (_r, scene, cam) => { // the light of the hour, off the scene's own lamps
      for (const l of scene.children as THREE.DirectionalLight[]) {
        if ((l as unknown as THREE.HemisphereLight).isHemisphereLight) u.uLight.value.copy(l.color).multiplyScalar(l.intensity * 0.32);
        if (l.isDirectionalLight) { const c = l.color, y = (c.r + c.g + c.b) / 3; u.uSun.value.setRGB(c.r + y, c.g + y, c.b + y).multiplyScalar(l.intensity * 0.13); u.uSunDir.value.copy(l.position).sub(l.target.position).transformDirection(cam.matrixWorldInverse); }
      } // (smoke scatters: the sun's colour half washed out, and the blue of the sky all round)
      const day = u.uSun.value.g; u.uLight.value.add(SKY.setRGB(0.4 * day + 0.01, 0.55 * day + 0.012, 0.75 * day + 0.02));
    };
  }
  /** The bits of the pool that are soft (chips and glass are solid: the chapter's own little mesh). */
  draw(bits: Bit[]) {
    let n = 0; const { iAt, iFly, iTint, iLook } = this.at;
    for (const b of bits) {
      const k = SHAPE[b.kind]; if (k === undefined || b.life <= 0 || n >= this.cap) continue;
      iAt.setXYZ(n, b.x, b.y, b.z); iFly.setXYZ(n, b.vx, b.vy, b.vz); this.col.setHex(b.color); iTint.setXYZ(n, this.col.r, this.col.g, this.col.b); iLook.setXYZW(n++, b.size, 1 - b.life / b.span, k, b.seed);
    }
    this.geo.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const a of Object.values(this.at)) a.needsUpdate = true;
  }
}
