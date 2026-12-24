// =====================================================================
// Sprites in one draw call
// =====================================================================
// sprite() and shadow() hand out light objects with the fields three.js sprites have (position, scale, center, material, visible).
// drawBatch() copies the visible ones into one instance buffer per frame. World decor is copied once by freezeDecor().
// All sprite art shares one sheet; a sprite material is { rect, color, rotation }, where rect is its place on that sheet.
const SHEET_W = 2048, SHEET_H = 1024, FLOATS = 16, MAX_SPRITES = 4096, MAX_SHADOWS = 1024;
const SPRITES = new Set(), SHADOWS = new Set(), sheetCv = canvas(SHEET_W, SHEET_H), sheetX = sheetCv.getContext('2d', { willReadFrequently: true });
const sheetTex = new THREE.CanvasTexture(sheetCv), rows = {};
sheetTex.magFilter = sheetTex.minFilter = THREE.NearestFilter; sheetTex.generateMipmaps = false; sheetTex.flipY = false;
let sheetY = 0;
// Rows of equal height, filled from the left; two empty pixels between pictures stop neighbours bleeding in.
function sheetRect(c) {
  if (c.rect) return c.rect;
  const w = c.width + 2, h = c.height + 2;
  let R = rows[h];
  if (!R || R.x + w > SHEET_W) { if (sheetY + h > SHEET_H) throw new Error('Sprite sheet is full: raise SHEET_H'); R = rows[h] = { x: 0, y: sheetY }; sheetY += h; }
  sheetX.drawImage(c, R.x + 1, R.y + 1); sheetTex.needsUpdate = true;
  c.rect = [(R.x + 1) / SHEET_W, (R.y + 1) / SHEET_H, c.width / SHEET_W, c.height / SHEET_H];
  R.x += w;
  return c.rect;
}
// c = canvas, flip = mirrored left to right.
function smat(c, color = '#ffffff', flip = false) {
  const [u, v, w, h] = sheetRect(c);
  return { rect: flip ? [u + w, v, -w, h] : [u, v, w, h], color: new THREE.Color(color), rotation: 0 };
}

const batchMat = new THREE.ShaderMaterial({
  transparent: true,
  uniforms: { map: { value: sheetTex }, fogColor: { value: scene.fog.color }, fogNear: { value: 40 }, fogFar: { value: 100 }, eye: { value: new THREE.Vector3() }, cull: { value: 105 } },
  vertexShader: `attribute vec3 iPos; attribute vec4 iBox; attribute vec4 iUv; attribute vec4 iCol; attribute float iRot;
    uniform vec3 eye; uniform float cull; varying vec2 vUv; varying vec3 vCol; varying float vDepth;
    void main() {
      vec2 p = (position.xy + .5 - iBox.zw) * iBox.xy; float c = cos(iRot), s = sin(iRot);
      vec4 mv = viewMatrix * vec4(iPos, 1.); mv.xy += vec2(c * p.x - s * p.y, s * p.x + c * p.y);
      vUv = iUv.xy + vec2(position.x + .5, .5 - position.y) * iUv.zw; vCol = iCol.rgb; vDepth = -mv.z;
      gl_Position = distance(iPos.xz, eye.xz) > cull ? vec4(2., 2., 2., 1.) : projectionMatrix * mv;
    }`,
  fragmentShader: `uniform sampler2D map; uniform vec3 fogColor; uniform float fogNear, fogFar; varying vec2 vUv; varying vec3 vCol; varying float vDepth;
    void main() {
      vec4 t = texture2D(map, vUv); if (t.a < .5) discard;
      gl_FragColor = vec4(mix(t.rgb * vCol, fogColor, smoothstep(fogNear, fogFar, vDepth)), t.a);
    }`,
});
function makeBatch(n) {
  const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1), b = new THREE.InstancedInterleavedBuffer(new Float32Array(n * FLOATS), FLOATS, 1);
  g.index = quad.index; g.setAttribute('position', quad.attributes.position);
  [['iPos', 3, 0], ['iBox', 4, 3], ['iUv', 4, 7], ['iCol', 4, 11], ['iRot', 1, 15]].forEach(([k, size, at]) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, size, at)));
  g.instanceCount = 0;
  const m = new THREE.Mesh(g, batchMat); m.frustumCulled = false; m.userData.flat = true; m.renderOrder = -.25; // after ground marks and shadows, before rings and shields
  scene.add(m);
  return { a: b.array, b, g };
}
function putSprite(a, i, s, y) {
  const m = s.material, p = s.position, k = s.scale, r = m.rect, c = m.color; let o = i * FLOATS;
  a[o++] = p.x; a[o++] = y; a[o++] = p.z; a[o++] = k.x; a[o++] = k.y; a[o++] = s.center.x; a[o++] = s.center.y;
  a[o++] = r[0]; a[o++] = r[1]; a[o++] = r[2]; a[o++] = r[3]; a[o++] = c.r; a[o++] = c.g; a[o++] = c.b; a[o++] = 1; a[o] = m.rotation;
}
function makeShadows(n) { const m = new THREE.InstancedMesh(shadowGeo, shadowMat, n); m.count = 0; m.frustumCulled = false; m.userData.flat = true; m.renderOrder = -.5; m.instanceMatrix.array.fill(0); scene.add(m); return m; }
function putShadow(a, i, s, y) { const o = i * 16, p = s.position; a[o] = s.scale.x; a[o + 5] = a[o + 15] = 1; a[o + 10] = s.scale.z; a[o + 12] = p.x; a[o + 13] = y; a[o + 14] = p.z; }

class Flat { constructor() { this.position = new THREE.Vector3(); this.scale = new THREE.Vector3(1, 1, 1); this.visible = true; this.userData = {}; } }
function sprite(material, w, h = w, cy = .06) { const s = new Flat(); s.isSprite = true; s.material = material; s.center = new THREE.Vector2(.5, cy); s.scale.set(w, h, 1); SPRITES.add(s); return s; }
function shadow(rad) { const s = new Flat(); s.isShadow = true; s.scale.set(rad, 1, rad * .8); s.position.y = .03; SHADOWS.add(s); return s; }
// Everything in the game is taken away with scene.remove, so sprites and shadows answer to it too.
const removeMesh = scene.remove.bind(scene);
scene.remove = o => { if (o.isSprite) SPRITES.delete(o); else if (o.isShadow) SHADOWS.delete(o); else removeMesh(o); };

const LIVE = makeBatch(MAX_SPRITES), LIVE_SH = makeShadows(MAX_SHADOWS);
LIVE.b.setUsage(THREE.DynamicDrawUsage); LIVE_SH.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
// Everything made so far never moves: bake it, hills included, into its own buffers.
function freezeDecor() {
  const D = makeBatch(SPRITES.size), T = makeShadows(SHADOWS.size); let i = 0;
  for (const s of SPRITES) putSprite(D.a, i++, s, s.position.y + groundH(s.position.x, s.position.z));
  D.g.instanceCount = i; i = 0;
  for (const s of SHADOWS) putShadow(T.instanceMatrix.array, i++, s, s.position.y + groundH(s.position.x, s.position.z));
  T.count = i; SPRITES.clear(); SHADOWS.clear();
}
function drawBatch() {
  let n = 0;
  for (const s of SPRITES) if (s.visible && n < MAX_SPRITES) putSprite(LIVE.a, n++, s, s.position.y + groundH(s.position.x, s.position.z));
  LIVE.g.instanceCount = n; LIVE.b.updateRange.count = n * FLOATS; LIVE.b.needsUpdate = true;
  n = 0;
  for (const s of SHADOWS) if (s.visible && n < MAX_SHADOWS) putShadow(LIVE_SH.instanceMatrix.array, n++, s, s.position.y + groundH(s.position.x, s.position.z));
  LIVE_SH.count = n; LIVE_SH.instanceMatrix.updateRange.count = n * 16; LIVE_SH.instanceMatrix.needsUpdate = true;
  const u = batchMat.uniforms; u.fogNear.value = scene.fog.near; u.fogFar.value = scene.fog.far; u.cull.value = CULL_D; u.eye.value.copy(camera.position);
}
