// =====================================================================
// Three.js scene
// =====================================================================
const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
$('#stage').appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#5fb4f5');
scene.fog = new THREE.Fog('#c4e8f2', 40, 100);
const camera = new THREE.PerspectiveCamera(55, 1, .1, 400);
function resize() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

function tex(c, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
function smat(t, color = '#ffffff') { return new THREE.SpriteMaterial({ map: t, alphaTest: .5, color, fog: true }); }
// n / m = normal / mirrored, fn / fm = hit-flash tints of each. Wild monsters also get a [normal, mirrored] pair per status tint.
const TINTS = { burn: '#ffa070', chill: '#80c4ff', freeze: '#a8dcff', poison: '#cc8cff', daze: '#ffe070', elite: '#ffc860', soak: '#8fb0ff', melt: '#ff7050', mist: '#d0d0e0', seed: '#c0f070', guard: '#b8d0f0', haste: '#ffb0d8' };
function matSet(c, tinted) {
  const a = tex(c), b = tex(mirror(c)), o = { n: smat(a), m: smat(b), fn: smat(a, '#ff8a8a'), fm: smat(b, '#ff8a8a') };
  if (tinted) o.tint = Object.fromEntries(Object.entries(TINTS).map(([k, col]) => [k, [smat(a, col), smat(b, col)]]));
  return o;
}
function vineTex(c) { const t = tex(c, [1, 1]); t.wrapT = THREE.ClampToEdgeWrapping; return t; }
const vineMat = t => new THREE.MeshBasicMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide });
const shadowGeo = new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2);
const shadowMat = new THREE.MeshBasicMaterial({ color: '#1b3a14', transparent: true, opacity: .28, depthWrite: false });
function shadow(rad) { const m = new THREE.Mesh(shadowGeo, shadowMat); m.scale.set(rad, 1, rad * .8); m.position.y = .03; scene.add(m); return m; }
function sprite(material, w, h = w, cy = .06) { const s = new THREE.Sprite(material); s.center.set(.5, cy); s.scale.set(w, h, 1); scene.add(s); return s; }

// Rolling hills: smooth bumps placed in a sunflower spiral, kept away from the centre so runs start on flat ground.
// Game logic stays flat (y = height above ground); frame() lifts every scene object by groundH just for drawing.
const HILLS = Array.from({ length: 70 }, (_, i) => {
  const a = i * 2.39996, R = 20 + (i * 37) % (WORLD_R - 12), x = Math.cos(a) * R, z = Math.sin(a) * R;
  return [x, z, (1.8 + (i * 7) % 5 * .7) * (x > 40 && z > 40 ? 1.7 : 1), 6 + (i * 3) % 8];
});
// Terraced: the smooth height is cut into flat ledges 2 m apart joined by short steep cliffs.
const TERRACE = 2;
function groundH(x, z) {
  let h = 0;
  for (const [hx, hz, a, sg] of HILLS) { const d2 = (x - hx) ** 2 + (z - hz) ** 2; if (d2 < 9 * sg * sg) h += a * Math.exp(-d2 / (2 * sg * sg)); }
  // The start area stays flat: runs begin in the open and the title shot has a clean horizon.
  const R0 = clamp((Math.hypot(x, z) - 24) / 22, 0, 1);
  h *= R0 * R0 * (3 - 2 * R0);
  const n = Math.floor(h / TERRACE), f = h / TERRACE - n, c = clamp((f - .8) / .2, 0, 1);
  return (n + c * c * (3 - 2 * c)) * TERRACE;
}
// Ponds sit on flat ground. Everything can walk on them; see WATER_FX for what that does to you.
const PONDS = [];
// Regions: the nearest seed wins (w shrinks or grows a region), with wobbly borders. el biases which monsters spawn there.
// aff scales the damage of each move type used there (fire is weak in the snow, strong in the badlands, and so on).
// tint multiplies the grass texture; map = hsl for the full map; trees and props are what grows there.
const BIOMES = [
  { name: 'Sunny Meadow', x: 0, z: 0, w: 1.25, tint: [1, 1, 1], map: [100, 58, 44], tp: .1, trees: ['oak', 'oak', 'pine', 'blossom'], props: ['flowers', 'flowers', 'tallgrass', 'tallgrass', 'bush', 'sunflower', 'mushroom', 'fern'] },
  { name: 'Blossom Grove', aff: { grass: 1.2, ground: .9 }, x: -95, z: -70, w: 1, el: 'grass', tint: [1.4, 1, 1.3], map: [335, 45, 62], tp: .2, trees: ['blossom', 'blossom', 'blossom', 'oak'], props: ['flowers', 'flowers', 'flowers', 'mushroom', 'tallgrass', 'fern'] },
  { name: 'Ember Badlands', aff: { fire: 1.3, water: .75, grass: .8, ground: 1.1 }, x: 100, z: -65, w: 1, el: 'fire', tint: [2.05, .8, .72], map: [18, 55, 46], tp: .08, trees: ['deadtree'], props: ['ashrock', 'ashrock', 'stump', 'deadgrass', 'deadgrass'] },
  { name: 'Frost Hollow', aff: { water: 1.25, fire: .7, grass: .8, ground: .95 }, x: -95, z: 85, w: 1, el: 'water', tint: [2.5, 1.28, 3.5], map: [205, 45, 86], tp: .14, trees: ['snowpine'], props: ['icecrystal', 'icecrystal', 'snowbush', 'snowbush'] },
  { name: 'Stone Highlands', aff: { ground: 1.3, grass: .85, water: .95 }, x: 95, z: 90, w: 1, el: 'rock', tint: [1.75, 1.05, 1.75], map: [40, 12, 58], tp: .09, trees: ['pine', 'deadtree'], props: ['ashrock', 'stump', 'tallgrass', 'fern'] },
  { name: 'Misty Marsh', aff: { water: 1.2, grass: 1.15, fire: .75, ground: .85 }, x: 0, z: 135, w: 1, el: 'water', tint: [.85, .86, 1.15], map: [165, 35, 36], tp: .1, trees: ['oak', 'deadtree'], props: ['fern', 'fern', 'mushroom', 'mushroom', 'tallgrass'] },
  { name: 'Deepwood', aff: { grass: 1.3, fire: 1.1, ground: .9 }, x: 0, z: -135, w: 1, el: 'grass', tint: [.72, .84, .6], map: [130, 45, 26], tp: .3, trees: ['oak', 'pine', 'pine'], props: ['fern', 'fern', 'mushroom', 'bush', 'tallgrass'] },
];
// Below this level the wilds stay calm: no region penalties or region monsters, no elites, hordes or rare pets.
const WILDS_LV = 10;
const wildsAwake = () => S.level >= WILDS_LV;
const baseAff = (b, el) => b.aff?.[el] ?? 1;
const affOf = (b, el) => { const v = baseAff(b, el); return v < 1 && !wildsAwake() ? 1 : v; };
const affText = (b, el) => { const v = Math.round((affOf(b, el) - 1) * 100); return v ? `${cap(el)} moves ${v > 0 ? '+' : '−'}${Math.abs(v)}% here` : ''; };
function biomeAt(x, z) {
  const wx = x + Math.sin(z * .07) * 10 + Math.sin(z * .31) * 2.5, wz = z + Math.sin(x * .07) * 10 + Math.sin(x * .29) * 2.5;
  let best = BIOMES[0], bd = 1e9;
  for (const b of BIOMES) { const d = Math.hypot(wx - b.x, wz - b.z) * b.w; if (d < bd) { bd = d; best = b; } }
  return best;
}
// Trees block movement (ponds share the grid but do not). They sit in a coarse grid (each listed in its 3x3 cells) so collision checks stay cheap.
const TREES = [], TREE_GRID = {};
const cellKey = (x, z) => Math.floor(x / 16) * 1000 + Math.floor(z / 16);
const treesAt = (x, z) => TREE_GRID[cellKey(x, z)] || [];
function addTree(t) { TREES.push(t); for (let a = -16; a <= 16; a += 16) for (let b = -16; b <= 16; b += 16) (TREE_GRID[cellKey(t.x + a, t.z + b)] ||= []).push(t); }
function pushOut(o, rad) { for (const t of treesAt(o.x, o.z)) { if (t.pond) continue; const tx = o.x - t.x, tz = o.z - t.z, td = Math.hypot(tx, tz), m = t.r + rad; if (td < m && td > 0) { o.x = t.x + tx / td * m; o.z = t.z + tz / td * m; } } }
let DECOR_MATS, DECOR_CV, MAP_BG, SKY;
const DECOR_OBJS = [];
// Width, height and anchor per decor sprite.
const DECOR_SIZE = { oak: [6, 8, .03], pine: [5, 8, .03], blossom: [6, 8, .03], deadtree: [4.2, 6.5, .03], snowpine: [5, 8, .03], bush: [2.6, 1.95, .05], snowbush: [2.6, 1.95, .05], tallgrass: [1.5, 1.25, .02], deadgrass: [1.4, 1.1, .02], flowers: [1.1, .8, .02], mushroom: [1.1, 1, .04], fern: [1.6, 1.25, .03], sunflower: [.8, 1.5, .03], stump: [1.5, 1.1, .05], icecrystal: [1.4, 1.8, .04], ashrock: [1.9, 1.3, .05] };
function buildWorld() {
  const N = 400, geo = new THREE.PlaneGeometry(MAP_SPAN, MAP_SPAN, N, N).rotateX(-Math.PI / 2), pos = geo.attributes.position, cell = MAP_SPAN / N, row = N + 1;
  // Heights first, so slopes come from neighbours instead of recomputing the hills.
  const hs = new Float32Array(pos.count), col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { hs[i] = groundH(pos.getX(i), pos.getZ(i)); pos.setY(i, hs[i]); }
  // The same terrain is painted once onto the map image used by the minimap and the full map.
  const mapC = MAP_BG = canvas(row), mx = mapC.getContext('2d'), img = mx.createImageData(row, row);
  for (let i = 0; i < pos.count; i++) {
    const ix = i % row, iy = (i - ix) / row, x = pos.getX(i), z = pos.getZ(i), h = hs[i];
    const sx = (hs[iy * row + Math.min(N, ix + 1)] - hs[iy * row + Math.max(0, ix - 1)]) / (2 * cell), sz = (hs[Math.min(N, iy + 1) * row + ix] - hs[Math.max(0, iy - 1) * row + ix]) / (2 * cell);
    const k = clamp(.95 + (sz - sx) * .3 + h * .02, .62, 1.2), cliff = Math.hypot(sx, sz) > .45, b = biomeAt(x, z);
    // Cliff faces read as layered earth, in alternating bands; everything else takes its region's tint.
    if (cliff) { const band = Math.floor(h * 3) % 2 ? .78 : 1; col.set([1.6 * k * band, .62 * k * band, .95 * k * band], i * 3); }
    else col.set([b.tint[0] * k, b.tint[1] * k, b.tint[2] * k], i * 3);
    const out = Math.hypot(x, z) > WORLD_R + 1;
    const [R, G, B] = out ? [30, 58, 38] : cliff ? [176, 134, 84] : hsl2rgb(b.map[0] / 360, b.map[1] / 100, clamp(b.map[2] / 100 * (.72 + (k - .62) * .62), 0, 1));
    img.data.set([R, G, B, 255], i * 4);
  }
  mx.putImageData(img, 0, 0);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const ground = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex(groundTexture(), [MAP_SPAN / 8, MAP_SPAN / 8]), vertexColors: true }));
  ground.userData.flat = true;
  scene.add(ground);
  const mapPx = v => (v / MAP_SPAN + .5) * row;
  // Ponds on flat ground, most of them in the marsh.
  const pondTex = tex(draw(64, 48, x => { e(x, 32, 24, 30, 22, '#3f9ad8'); e(x, 31, 23, 25, 17, '#5fc0f0'); for (let i = 0; i < 7; i++) r(x, 14 + i * 6, 16 + (i % 3) * 7, 4, 1, '#d6f4ff'); }, { dark: false }));
  const planeG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), pondMat = new THREE.MeshBasicMaterial({ map: pondTex, alphaTest: .5 });
  mx.fillStyle = '#5fc0f0';
  for (let i = 0, tries = 0; i < 30 && tries < 900; tries++) {
    const marsh = i < 12, a = rand(0, TAU), R = marsh ? rand(0, 45) : rand(18, WORLD_R - 10), x = (marsh ? 0 : 0) + Math.cos(a) * R, z = (marsh ? 135 : 0) + Math.sin(a) * R, sz = rand(5, 11);
    if (Math.hypot(x, z) > WORLD_R - 8) continue;
    const hh = [[0, 0], [sz * .5, 0], [-sz * .5, 0], [0, sz * .4], [0, -sz * .4]].map(([ox, oz]) => groundH(x + ox, z + oz));
    if (Math.max(...hh) - Math.min(...hh) > .05 || TREES.some(q => Math.hypot(q.x - x, q.z - z) < q.r + sz * .6)) continue;
    const m = new THREE.Mesh(planeG, pondMat);
    m.position.set(x, .05, z); m.scale.set(sz, 1, sz * .75); scene.add(m);
    addTree({ x, z, r: sz * .36, pond: true, a: sz * .47, b: sz * .34 });
    mx.beginPath(); mx.ellipse(mapPx(x), mapPx(z), sz * .5 / MAP_SPAN * row, sz * .38 / MAP_SPAN * row, 0, 0, TAU); mx.fill();
    i++;
  }
  // Dirt clearings as flat pixel decals (not on snow).
  const dirt = draw(64, 64, x => { e(x, 32, 32, 30, 24, '#b8955e'); e(x, 30, 30, 24, 18, '#c9a670'); for (let i = 0; i < 60; i++) r(x, 10 + Math.random() * 44, 12 + Math.random() * 40, 1, 1, '#a5824e'); }, { dark: false });
  const dirtMat = new THREE.MeshBasicMaterial({ map: tex(dirt), alphaTest: .5 });
  for (let i = 0; i < 45; i++) {
    const R = Math.sqrt(Math.random()) * (WORLD_R - 8), t = rand(0, TAU), x = Math.cos(t) * R, z = Math.sin(t) * R, sz = rand(5, 11);
    if (biomeAt(x, z).el === 'water') continue;
    const m = new THREE.Mesh(planeG, dirtMat);
    m.position.set(x, .06, z); m.scale.set(sz, 1, sz * rand(.7, 1)); m.rotation.y = rand(0, TAU);
    scene.add(m);
  }
  SKY = new THREE.Mesh(new THREE.CylinderGeometry(220, 220, 140, 48, 1, true), new THREE.MeshBasicMaterial({ map: tex(skyTexture(), [3, 1]), side: THREE.BackSide, fog: false }));
  SKY.position.y = 38;
  SKY.userData.flat = true;
  scene.add(SKY);
  DECOR_CV = Object.fromEntries(Object.entries(DECOR).map(([k, [w, h, fn]]) => [k, draw(w, h, fn)]));
  const D = DECOR_MATS = Object.fromEntries(Object.entries(DECOR_CV).map(([k, c]) => [k, smat(tex(c))]));
  // ponytail: one sprite per decor item; distance culling in cullDecor keeps draw calls down. Use instancing if phones struggle.
  const anyPick = l => l[Math.floor(Math.random() * l.length)];
  for (let i = 0; i < 1900; i++) {
    const R = Math.sqrt(Math.random()) * (WORLD_R - 3), t = rand(0, TAU), x = Math.cos(t) * R, z = Math.sin(t) * R, b = biomeAt(x, z);
    if (R < 5 || (R < 14 && z < 2) || treesAt(x, z).some(q => q.pond && Math.hypot(q.x - x, q.z - z) < q.r + 1.5)) continue;
    const isTree = R > 13 && Math.random() < b.tp, k = anyPick(isTree ? b.trees : b.props), [w, h, cy] = DECOR_SIZE[k], sc = isTree ? rand(.9, 1.3) : rand(.85, 1.15);
    sprite(D[k], w * sc, h * sc, cy).position.set(x, 0, z);
    if (isTree) { shadow(2 * sc).position.set(x, .02, z); addTree({ x, z, r: (k === 'deadtree' ? .35 : k === 'oak' || k === 'blossom' ? .7 : .55) * sc }); mx.fillStyle = 'rgba(16,48,28,.75)'; mx.fillRect(mapPx(x) - 1, mapPx(z) - 1, 2, 2); }
  }
  // A wooden fence marks the edge of the world; a forest wall stands behind it.
  for (let t = 0; t < TAU; t += 2.4 / (WORLD_R + 1)) sprite(D.fence, 2.6, 1.95, .05).position.set(Math.cos(t) * (WORLD_R + 1), 0, Math.sin(t) * (WORLD_R + 1));
  for (let t = 0; t < TAU; t += 4 / WORLD_R) { const pine = sprite(D.pine, 6, 9.5, .03), R = WORLD_R + 5 + rand(0, 6); pine.position.set(Math.cos(t) * R, 0, Math.sin(t) * R); }
  for (let t = 0; t < TAU; t += 6 / WORLD_R) { const oak = sprite(D.oak, 7, 9.5, .03), R = WORLD_R + 12 + rand(0, 6); oak.position.set(Math.cos(t) * R, 0, Math.sin(t) * R); }
  // Decor never moves: bake its height once so the per-frame lift can skip it.
  for (const o of scene.children) if (!o.userData.flat) { o.position.y += groundH(o.position.x, o.position.z); o.userData.flat = true; DECOR_OBJS.push(o); }
}
// Hide decor past the fog; run every few frames.
let CULL_D = 105;
function cullDecor() {
  const x = S ? S.x : 0, z = S ? S.z : 0, d2 = CULL_D * CULL_D;
  for (const o of DECOR_OBJS) o.visible = (o.position.x - x) ** 2 + (o.position.z - z) ** 2 < d2;
}
