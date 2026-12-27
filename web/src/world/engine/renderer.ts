import * as THREE from "three";
import { coming, little, smaller } from "./later";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { FXAAShader } from "three/examples/jsm/shaders/FXAAShader.js";

// The sky's light on a rough thing (nearly everything here) is the same looked up along its mirror or its face: one look-up, not two.
THREE.ShaderChunk.lights_fragment_maps = THREE.ShaderChunk.lights_fragment_maps.replace("radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );",
  "#ifdef ENVMAP_TYPE_CUBE_UV\n if ( material.roughness > .8 ) radiance += iblIrradiance * RECIPROCAL_PI; else\n#endif\n radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );");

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
/** How sharp this quality could be kept smooth last time (1: full). */
const shownIn = (o: THREE.Object3D): boolean => { for (let p = o.parent; p; p = p.parent) if (!p.visible) return false; return true; };
const recall = (q: Quality) => { try { const v = Number(localStorage.getItem(KEY + "." + q)); return v >= 0.6 && v < 1 ? v : 1; } catch { return 1; } };
/** The quality the renderer runs at now (for materials picked at load: a car's clearcoat only on High/Ultra). */
export let qualityNow: Quality = "standard";
/** What each quality gets, beyond its sharpness and its passes. mirror: how wide the pond's live reflection is (px; 0: none, only the sky's light); town: each side of its baked surroundings (0: those are live too); street: how wide a wet street's reflection is (0: the sky's light only); rain: how many drops. */
export const TIER: Record<Quality, { mirror: number; town: number; street: number; rain: number }> = {
  lite: { mirror: 0, town: 0, street: 0, rain: 350 }, standard: { mirror: 512, town: 512, street: 448, rain: 900 }, high: { mirror: 768, town: 768, street: 768, rain: 1600 }, ultra: { mirror: 1024, town: 0, street: 1024, rain: 2600 },
};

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

/** Depth of field for close shots: what the lens is focused on stays sharp, the rest goes soft the further it is from it. A spiral of
 *  taps whose size follows each point's own blur, so a sharp face keeps a clean edge (after D. Gustafsson's one-pass method). */
const LENS = {
  uniforms: { tDiffuse: { value: null as THREE.Texture | null }, tDepth: { value: null as THREE.Texture | null }, res: { value: new THREE.Vector2(1, 1) }, near: { value: 0.1 }, far: { value: 1200 }, focus: { value: 3 }, amount: { value: 0 }, taps: { value: 36 } },
  vertexShader: "varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}",
  fragmentShader: `precision highp float;varying vec2 vUv;uniform sampler2D tDiffuse,tDepth;uniform vec2 res;uniform float near,far,focus,amount,taps;
float Z(vec2 u){float d=texture2D(tDepth,u).x;return near*far/(far-d*(far-near));}
float size(float z){return clamp(abs(1.-focus/z)*amount*res.y*.03,0.,res.y*.0135);}
void main(){
  float z=Z(vUv),s=size(z),R=res.y*.0135,n=fract(sin(dot(vUv*res,vec2(12.9898,78.233)))*43758.5453)*6.283;vec3 c=min(texture2D(tDiffuse,vUv).rgb,vec3(6.)),sum=c;float tot=1.;
  for(int i=1;i<=36;i++){
    if(float(i)>taps)break; float r=sqrt(float(i)/taps)*R,a=float(i)*2.39996+n*.12;vec2 p=vUv+vec2(cos(a),sin(a))*r/res;float zi=Z(p),si=size(zi);if(zi>z)si=min(si,s*2.);
    sum+=mix(sum/tot,min(texture2D(tDiffuse,p).rgb,vec3(6.)),smoothstep(r-1.,r+1.,si));tot+=1.;
  }
  gl_FragColor=vec4(sum/tot,1.);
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
      resize(): void; ease(step: 1 | -1): boolean; prepare(scene: THREE.Scene, camera: THREE.Camera): Promise<void>;
      setAO(on: boolean): void;
    setLens(focus: number, amount: number): void;
    }
  | { ok: false; message: string };

export function createRenderer(canvasHost: HTMLElement): RendererResult {
  let renderer: THREE.WebGLRenderer | null = null;
  // try the best settings first, then simpler ones, before giving up
  for (const opts of [
    { antialias: initialQuality() === "lite", powerPreference: "high-performance" as const },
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

  r.debug.checkShaderErrors = import.meta.env.DEV; // (asking makes the page wait for each shader)
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 0.55;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  canvasHost.appendChild(r.domElement);

  let later: Generator<void> | null = null; // what is still to be handed to the graphics chip
  const composer = new EffectComposer(r);
  let quality: Quality = initialQuality(); qualityNow = quality;
  let look = lookFor(quality), eased = 1; // eased: a slow computer gets a slightly softer picture (engine/pace.ts), remembered for the next visit
  let materialsDirty = false;
  let built: { scene: THREE.Scene; camera: THREE.Camera } | null = null;
  let aoOn = true, aoPass: { enabled: boolean } | null = null;
  let lens: ShaderPass | null = null, drawn: THREE.WebGLRenderTarget | null = null; const wantLens = { focus: 3, amount: 0 };
  for (const t of [composer.renderTarget1, composer.renderTarget2]) t.depthTexture = new THREE.DepthTexture(1, 1); // the lens reads how far things are
  let filmic: ShaderPass | null = null, fxaa: ShaderPass | null = null, bloom: UnrealBloomPass | null = null;
  const full = () => quality === "ultra" && eased === 1, sharp = () => (quality === "ultra" && eased < 1 ? eased + 0.1 : eased); // Ultra's first step down is High at its best, then it goes as High does
  const thrifty = () => sharp() < 0.85; // High and Ultra on a computer that can't keep up: without their dearest extras (AO, Ultra's 4 samples)
  const applyAO = () => { if (aoPass) aoPass.enabled = aoOn && quality !== "standard" && !thrifty(); }; // Standard skips AO (the heaviest extra)

  // passes need the scene and camera, so they are built on first render (and rebuilt if either changes)
  function buildPasses(scene: THREE.Scene, camera: THREE.Camera) {
    for (const p of composer.passes.splice(0)) p.dispose?.();
    const w = innerWidth, h = innerHeight;
    const world = new RenderPass(scene, camera), draw = world.render.bind(world); world.render = (r2, w2, read, ...more) => { drawn = read; draw(r2, w2, read, ...more); }; // (which of the two targets holds the depth)
    composer.addPass(world);
    // soft contact shadows in corners and under objects (ambient occlusion) for depth
    try {
      const ao = new GTAOPass(scene, camera, w, h);
      ao.blendIntensity = 0.85;
      // GTAO hides Points and Lines from its normal/depth pass but not Sprites, so a translucent sprite (steam) would shade a solid rectangle: hide them too
      ao.overrideVisibility = function () {
        const cache = (this as unknown as { _visibilityCache: Map<THREE.Object3D, boolean> })._visibilityCache;
        scene.traverse((o) => { cache.set(o, o.visible); const m = (o as THREE.Mesh).material as THREE.Material | undefined; if ((o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite || (m?.transparent && !m.depthWrite) || (m?.alphaTest && !(o as THREE.SkinnedMesh).isSkinnedMesh)) o.visible = false; }); // (leaf cards: this pass draws them as solid squares, which left a jagged dark edge round every near tree; people keep theirs) (glass and clouds too: they would hide the depth of what is behind them)
      };
      const shade = ao.render.bind(ao); ao.render = (r2, ...more) => { r2.shadowMap.autoUpdate = false; shade(r2, ...more); r2.shadowMap.autoUpdate = true; }; // (it draws the world again: the shadows of this frame are already there)
      composer.addPass(ao); aoPass = ao; applyAO();
    } catch {
      /* AO unsupported: skip it */
    }
    lens = new ShaderPass(LENS); lens.enabled = false; const blur = lens.render.bind(lens); lens.render = (r2, w2, read, ...more) => { lens!.uniforms.tDepth.value = (w2 === drawn ? (aoPass as unknown as GTAOPass | null)?.depthTexture : drawn?.depthTexture) ?? null; /* (after the shadows pass the world's own depth belongs to the buffer being drawn into, which browsers refuse: black. Its copy then) */ blur(r2, w2, read, ...more); }; composer.addPass(lens);
    bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.6, 0.86); composer.addPass(bloom); const size = bloom.setSize.bind(bloom); bloom.setSize = (w2, h2) => size(w2 / 2, h2 / 2); // (a glow is soft: half the size looks the same at a quarter of the work)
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
    r.setPixelRatio(quality === "lite" ? eased : quality === "standard" ? Math.min(dpr, 1.5) * eased : quality === "high" ? Math.min(dpr, 2) * eased : Math.min(full() ? Math.max(dpr, 1.5) : dpr, 2) * sharp()); // Ultra supersamples a 1x screen
    for (const t of [composer.renderTarget1, composer.renderTarget2]) { const n = full() ? 4 : 0; if (t.samples !== n) { t.samples = n; t.dispose(); } } // smooth edges on Ultra; the others get the cheap FXAA pass (the canvas's own antialiasing never reaches a post-processed picture)
    r.setSize(innerWidth, innerHeight);
    syncComposer(); applyAO();
  }

  function setQuality(q: Quality) {
    if (isHigh(q) !== isHigh(quality) || (q === "lite") !== (quality === "lite")) materialsDirty = true;
    quality = q; qualityNow = q; eased = recall(q);
    r.shadowMap.enabled = q !== "lite";
    // ponytail: Ultra = higher pixel ratio only; denser per-light shadow maps are scene-owned, add if wanted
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
    /** One step (10 %) softer or sharper; false when there is none left. */
    ease(step: 1 | -1) { const to = Math.round((eased + step * 0.1) * 10) / 10; if (to < (quality === "ultra" ? 0.6 : 0.7) || to > 1) return false; eased = to; try { localStorage.setItem(KEY + "." + quality, String(to)); } catch { /* fine */ } resize(); return true; },
    /** Ambient occlusion on or off (it draws the scene again: a big world can do without it). */
    setAO(on: boolean) { aoOn = on; applyAO(); },
    /** The lens: what distance is sharp (m) and how soft the rest is (0 = everything sharp, and the pass is off). Not on Lite. */
    setLens(focus: number, amount: number) { wantLens.focus = focus; wantLens.amount = amount; },
    /** Every shader made ready behind the loading screen, also those of what is hidden now: none is first met in the middle of a chase. */
    async prepare(scene, camera) {
      later = null; for (let k = 0; k < 20 && coming(scene); k++) await new Promise((ok) => setTimeout(ok, 100)); if (quality === "lite") smaller(scene); // (picture files still on their way: up to 2 s)
      scene.traverse((o) => { for (const m of [(o as THREE.Mesh).material ?? []].flat() as THREE.Material[]) if (m.transparent && m.side === THREE.DoubleSide) m.forceSinglePass = true; }); // (three draws those twice and picks the shader anew both times)
      try {
        if (quality !== "lite") { if (!built || built.scene !== scene || built.camera !== camera) buildPasses(scene, camera); r.setRenderTarget(composer.readBuffer); } // (as it will be drawn: into the effects' own picture)
        const ready = r.compileAsync(scene, camera); r.setRenderTarget(null);
        await Promise.race([ready, new Promise((ok) => setTimeout(ok, 8000))]);
        this.render(scene, camera); // only what the first picture shows; the rest follows a little at a time (engine/later.ts)
        const gl = r.getContext(), dot = new Uint8Array(4); // then a few frames against the clock: a picture this computer can't draw 60 times a second is made softer here, not in play
const fits = async () => { for (let k = 0; k < 16; k++) { await new Promise((ok) => setTimeout(ok)); const t = performance.now(); this.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); if (performance.now() - t < 15) return true; } return false; }; // (one quick one will do: the first few find the graphics chip still asleep)
        while (!(await fits()) && this.ease(-1));
        later = little(r, scene, camera, () => (quality === "lite" ? null : composer.readBuffer));
      } catch { r.setRenderTarget(null); /* then each is made when it is first seen */ }
    },
    render(scene, camera) {
      if (later) for (const t = performance.now(); later && performance.now() - t < 2; ) if (later.next().done) later = null; // (a slow phone takes one piece a picture, a fast computer several)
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
      if (fxaa) { fxaa.enabled = !full(); const k = r.getPixelRatio(); fxaa.uniforms.resolution.value.set(1 / (innerWidth * k), 1 / (innerHeight * k)); }
      if (lens) { const c = camera as THREE.PerspectiveCamera; lens.enabled = wantLens.amount > 0.01; lens.uniforms.focus.value = Math.max(0.3, wantLens.focus); lens.uniforms.amount.value = wantLens.amount; lens.uniforms.taps.value = full() ? 36 : quality === "standard" || thrifty() ? 16 : 24; lens.uniforms.near.value = c.near; lens.uniforms.far.value = c.far; lens.uniforms.res.value.set(innerWidth, innerHeight); }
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
