import * as THREE from "three";

// A chapter's pictures and shapes reach the graphics chip a little at a time, behind the opening film: all of them in one
// go was more than a phone could hold, and it closed the page ("Aw, Snap!").
const BIG = 1024 * 768, SHAPES = 6, POINTS = 24000; // a piece: one picture, or a few shapes

const materials = (o: THREE.Object3D) => [(o as THREE.Mesh).material ?? []].flat() as THREE.Material[];
export const picturesOf = (o: THREE.Object3D): THREE.Texture[] => materials(o).flatMap((m) => Object.values(m).filter((v): v is THREE.Texture => !!(v as THREE.Texture | null)?.isTexture && !(v as THREE.WebGLRenderTarget["texture"] & { isRenderTargetTexture?: boolean }).isRenderTargetTexture));

/** Whether a picture file is still on its way. */
export const coming = (scene: THREE.Object3D) => { let n = false; scene.traverse((o) => { n ||= picturesOf(o).some((t) => !t.source.data && !t.version); }); return n; };

/** On Lite the big picture files go up at half their size (a quarter of the memory): its own picture is small. What the game draws itself is left alone. */
export function smaller(scene: THREE.Object3D, half = halve): void {
  const seen = new Set<THREE.Source>();
  scene.traverse((o) => { for (const t of picturesOf(o)) {
    const s = t.source, i = s.data as HTMLImageElement | ImageBitmap | null; if (seen.has(s)) continue; seen.add(s);
    const file = (typeof HTMLImageElement !== "undefined" && i instanceof HTMLImageElement && i.complete) || (typeof ImageBitmap !== "undefined" && i instanceof ImageBitmap);
    if (file && i.width * i.height >= BIG) { s.data = half(i); s.needsUpdate = true; }
  } });
}
function halve(i: HTMLImageElement | ImageBitmap): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = i.width >> 1; c.height = i.height >> 1;
  const g = c.getContext("2d", { willReadFrequently: true })!; g.imageSmoothingQuality = "high"; g.drawImage(i, 0, 0, c.width, c.height); return c;
}

/** Everything the scene has, one piece each time it is asked: what waits hidden (the next scene of a film) first, then the nearest. */
export function* little(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, target: () => THREE.WebGLRenderTarget | null): Generator<void> {
  const done = new Set<string>(), all: { m: THREE.Mesh; d: number }[] = [], eye = camera.getWorldPosition(new THREE.Vector3()), at = new THREE.Vector3();
  const walk = (o: THREE.Object3D, hidden: boolean) => {
    hidden ||= !o.visible; const m = o as THREE.Mesh, key = m.isMesh ? m.geometry.id + ":" + materials(m).map((x) => x.id) : "";
    if (m.isMesh && !done.has(key)) { done.add(key); all.push({ m, d: hidden ? -1 : at.setFromMatrixPosition(m.matrixWorld).distanceTo(eye) }); }
    for (const c of o.children) walk(c, hidden);
  };
  walk(scene, false); all.sort((a, b) => a.d - b.d);
  const up = new Set<THREE.Texture>(), here = (o: THREE.Object3D | null): boolean => { for (; o; o = o.parent) if (o === scene) return true; return false; };
  let batch: THREE.Mesh[] = [], points = 0;
  for (const { m } of all) {
    if (!here(m)) continue; // (taken away since)
    for (const t of picturesOf(m)) if (!up.has(t)) { up.add(t); if (t.version && (r.properties.get(t) as { __version?: number }).__version !== t.version) { r.initTexture(t); yield; } }
    batch.push(m); points += m.geometry.getAttribute("position")?.count ?? 0;
    if (batch.length >= SHAPES || points > POINTS) { only(r, scene, camera, target(), batch); batch = []; points = 0; yield; }
  }
  if (batch.length) only(r, scene, camera, target(), batch);
}

/** Draws just these into one dot of the picture that is about to be drawn over: that is what hands a shape over. */
function only(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, target: THREE.WebGLRenderTarget | null, these: THREE.Mesh[]): void {
  const undo: (() => void)[] = [], on = <T extends object, K extends keyof T>(o: T, k: K, v: T[K]) => { if (o[k] !== v) { const was = o[k]; o[k] = v; undo.push(() => { o[k] = was; }); } };
  const was = r.getRenderTarget(), dot = r.getScissor(new THREE.Vector4()), cut = r.getScissorTest(), pick = new Set<THREE.Object3D>(these);
  try {
    scene.traverse((o) => { if ((o as THREE.Mesh).isMesh && !pick.has(o)) on(o.layers, "mask", 0); });
    for (const m of these) { on(m, "frustumCulled", false); for (let o: THREE.Object3D | null = m; o; o = o.parent) if (!(o as THREE.Light).isLight) on(o, "visible", true); }
    if (target) { on(target, "scissorTest", true); const s = target.scissor.clone(); target.scissor.set(0, 0, 1, 1); undo.push(() => target.scissor.copy(s)); } else { r.setScissorTest(true); r.setScissor(0, 0, 1, 1); }
    r.setRenderTarget(target); r.render(scene, camera);
  } finally { for (const f of undo.reverse()) f(); if (!target) { r.setScissor(dot); r.setScissorTest(cut); } r.setRenderTarget(was); }
}
