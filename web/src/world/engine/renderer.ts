import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { FXAAShader } from "three/examples/jsm/shaders/FXAAShader.js";

export type Quality = "lite" | "standard" | "high" | "ultra";
export const QUALITIES: Quality[] = ["lite", "standard", "high", "ultra"];

export const defaultQuality = (touch: boolean): Quality => (touch ? "lite" : "standard");
/** Filmic look strength 0..1 for a tier (Lite has no post pass). */
export const lookFor = (q: Quality): number => (q === "lite" ? 0 : q === "standard" ? 0.6 : 0.85);
/** Clearcoat paint and other High-only materials: High and Ultra. */
export const isHigh = (q: Quality): boolean => q === "high" || q === "ultra";
const KEY = "journey.quality";
export function saveQuality(q: Quality) { try { localStorage.setItem(KEY, q); } catch { /* private mode: fine */ } }
/** The saved choice if any, else the device default (phones stay Lite until the player raises it). */
export function initialQuality(): Quality {
  try { const s = localStorage.getItem(KEY) as Quality | null; if (s && QUALITIES.includes(s)) return s; } catch { /* none */ }
  return defaultQuality(typeof matchMedia === "function" && matchMedia("(hover: none)").matches);
}
/** The quality the renderer runs at now (for materials picked at load: a car's clearcoat only on High/Ultra). */
export let qualityNow: Quality = "standard";

/** The lens: light shafts from the sun between the buildings, a hair of colour fringing and falloff at the corners, a gentle warm-light cool-shadow grade. */
const FILMIC = {
  uniforms: { tDiffuse: { value: null as THREE.Texture | null }, amt: { value: 0.6 }, res: { value: new THREE.Vector2(1, 1) }, tm: { value: 0 }, sun: { value: new THREE.Vector3() } }, // sun: where it is on the screen, and how strongly it shines into the lens
  vertexShader: "varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}",
  fragmentShader: `precision highp float;varying vec2 vUv;uniform sampler2D tDiffuse;uniform vec2 res;uniform vec3 sun;uniform float amt,tm;
float L(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
  vec2 r=vUv-.5;float e=dot(r,r);vec2 f=r*e*.0045*amt;
  vec3 c=vec3(texture2D(tDiffuse,vUv+f).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-f).b);
  float n=fract(sin(dot(vUv*res+tm,vec2(12.9898,78.233)))*43758.5453),l=L(c);
  if(sun.z>.01){
    vec2 d=(sun.xy-vUv);d*=min(1.,.75/max(length(d),.001));float s=0.;
    for(int i=0;i<12;i++){vec2 p=vUv+d*(float(i)+n)/12.;vec3 t=texture2D(tDiffuse,clamp(p,.002,.998)).rgb;s+=smoothstep(.6,.95,L(t))*smoothstep(-.05,.1,t.b-t.r*.8)*(1.-float(i)/14.);}
    c+=vec3(1.,.8,.52)*s/12.*sun.z*.55*(1.-l)*amt;
  }
  vec3 g=mix(c,c*vec3(1.05,1.,.94),smoothstep(.35,1.,l));
  g=mix(g,g*g*(3.-2.*g),.22);
  g=mix(vec3(L(g)),g,1.1);
  g*=1.-.42*smoothstep(.16,.6,e);
  g+=(n-.5)*.012;
  gl_FragColor=vec4(mix(c,g,amt),1.);
}`,
};

const DIR = new THREE.Vector3(), P = new THREE.Vector3();

const NO_WEBGL =
  "3D graphics are turned off in this browser. Turn on hardware acceleration: Chrome or Edge → Settings → System → \u201cUse graphics acceleration when available\u201d, then restart the browser. Or open this link in a normal Chrome, Edge or Safari window. You can test 3D support at get.webgl.org.";

export type RendererResult =
  | {
      ok: true;
      renderer: THREE.WebGLRenderer;
      composer: EffectComposer;
      setQuality(q: Quality): void;
      setLook(v: number): void;
      render(scene: THREE.Scene, camera: THREE.Camera): void;
      resize(): void;
      setAO(on: boolean): void;
    }
  | { ok: false; message: string };

export function createRenderer(canvasHost: HTMLElement): RendererResult {
  let renderer: THREE.WebGLRenderer | null = null;
  // try the best settings first, then simpler ones, before giving up
  for (const opts of [
    { antialias: true, powerPreference: "high-performance" as const },
    { antialias: false },
    { antialias: false, failIfMajorPerformanceCaveat: false, precision: "mediump" as const },
  ]) {
    try {
      renderer = new THREE.WebGLRenderer(opts);
      break;
    } catch {
      /* try the next, simpler setting */
    }
  }
  if (!renderer) return { ok: false, message: NO_WEBGL };
  const r = renderer;

  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 0.55;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  canvasHost.appendChild(r.domElement);

  const composer = new EffectComposer(r);
  let quality: Quality = initialQuality(); qualityNow = quality;
  let look = lookFor(quality);
  let materialsDirty = false;
  let built: { scene: THREE.Scene; camera: THREE.Camera } | null = null;
  let aoOn = true, aoPass: { enabled: boolean } | null = null;
  let filmic: ShaderPass | null = null, fxaa: ShaderPass | null = null, bloom: UnrealBloomPass | null = null;
  const applyAO = () => { if (aoPass) aoPass.enabled = aoOn && quality !== "standard"; }; // Standard skips AO (the heaviest extra)

  // passes need the scene and camera, so they are built on first render (and rebuilt if either changes)
  function buildPasses(scene: THREE.Scene, camera: THREE.Camera) {
    for (const p of composer.passes.splice(0)) p.dispose?.();
    const w = innerWidth, h = innerHeight;
    composer.addPass(new RenderPass(scene, camera));
    // soft contact shadows in corners and under objects (ambient occlusion) for depth
    try {
      const ao = new GTAOPass(scene, camera, w, h);
      ao.blendIntensity = 0.85;
      // GTAO hides Points and Lines from its normal/depth pass but not Sprites, so a translucent sprite (steam) would shade a solid rectangle: hide them too
      ao.overrideVisibility = function () {
        const cache = (this as unknown as { _visibilityCache: Map<THREE.Object3D, boolean> })._visibilityCache;
        scene.traverse((o) => { cache.set(o, o.visible); if ((o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite) o.visible = false; });
      };
      composer.addPass(ao); aoPass = ao; applyAO();
    } catch {
      /* AO unsupported: skip it */
    }
    bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.6, 0.86); composer.addPass(bloom);
    composer.addPass(new OutputPass());
    fxaa = new ShaderPass(FXAAShader); composer.addPass(fxaa);
    filmic = new ShaderPass(FILMIC); // after the output pass: it grades display colours
    composer.addPass(filmic);
    built = { scene, camera };
    syncComposer();
  }

  function syncComposer() {
    composer.setPixelRatio(r.getPixelRatio());
    composer.setSize(innerWidth, innerHeight);
  }

  function resize() {
    const dpr = devicePixelRatio || 1;
    r.setPixelRatio(quality === "lite" ? 1 : quality === "standard" ? Math.min(dpr, 1.5) : quality === "high" ? Math.min(dpr, 2) : Math.min(Math.max(dpr, 1.5), 2)); // Ultra supersamples a 1x screen
    r.setSize(innerWidth, innerHeight);
    syncComposer();
  }

  function setQuality(q: Quality) {
    if (isHigh(q) !== isHigh(quality) || (q === "lite") !== (quality === "lite")) materialsDirty = true;
    quality = q; qualityNow = q;
    r.shadowMap.enabled = q !== "lite";
    // ponytail: Ultra = higher pixel ratio only; denser per-light shadow maps are scene-owned, add if wanted
    for (const t of [composer.renderTarget1, composer.renderTarget2]) { const n = q === "ultra" ? 4 : 0; if (t.samples !== n) { t.samples = n; t.dispose(); } } // smooth edges on Ultra; Standard and High get the cheap FXAA pass (the canvas's own antialiasing never reaches a post-processed picture)
    applyAO();
    resize();
  }

  setQuality(quality);

  return {
    ok: true,
    renderer: r,
    composer,
    setQuality,
    /** Filmic look strength 0..1 (applies live; ignored on Lite). */
    setLook(v: number) { look = Math.max(0, Math.min(1, v)); },
    resize,
    /** Ambient occlusion on or off (it draws the scene again: a big world can do without it). */
    setAO(on: boolean) { aoOn = on; applyAO(); },
    render(scene, camera) {
      if (materialsDirty) {
        materialsDirty = false;
        scene.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
          if (m) for (const x of Array.isArray(m) ? m : [m]) x.needsUpdate = true;
        });
      }
      if (quality === "lite") return r.render(scene, camera);
      if (!built || built.scene !== scene || built.camera !== camera) buildPasses(scene, camera);
      if (bloom) bloom.threshold = 1 / r.toneMappingExposure; // (it works before the exposure) lamps, screens and the sun glow; a sunlit wall or a white shirt does not
      if (fxaa) { fxaa.enabled = quality !== "ultra"; const k = r.getPixelRatio(); fxaa.uniforms.resolution.value.set(1 / (innerWidth * k), 1 / (innerHeight * k)); }
      if (filmic) {
        filmic.enabled = look > 0;
        filmic.uniforms.amt.value = look;
        filmic.uniforms.res.value.set(innerWidth, innerHeight);
        filmic.uniforms.tm.value = Math.random() * 100;
        const sun = scene.userData.sun as THREE.Vector3 | null | undefined, at = filmic.uniforms.sun.value as THREE.Vector3; at.set(0, 0, 0);
        if (sun) { const facing = camera.getWorldDirection(DIR).dot(sun); if (facing > 0.25) { P.copy(sun).multiplyScalar(500).add(camera.position).project(camera); at.set(P.x * 0.5 + 0.5, P.y * 0.5 + 0.5, THREE.MathUtils.smoothstep(facing, 0.25, 0.8)); } }
      }
      composer.render();
    },
  };
}
