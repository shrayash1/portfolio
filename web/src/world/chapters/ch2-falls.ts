import * as THREE from "three";
import { qualityNow } from "../engine/renderer";
import { put, rbox, mergeBuckets, tint, seeded } from "../engine/build";
import { canvasTexture } from "../engine/kit";
import { forest as woods, heightfield, wave } from "../engine/nature";
import { natureNow, placeNature, type Plant } from "../engine/kit-nature";
import { falling, ripples, wild } from "../engine/surface";

// The road to Simba Falls, off-map to the east (x ≈ 400): a narrow hill road cut into a forested slope, terraced fields falling away
// into the valley on the other side, and the falls in a ring of wet cliffs at the end. One group, drawn only during the ride.
export const ROAD = new THREE.CatmullRomCurve3([[400, 95], [410, 66], [397, 38], [404, 10], [416, -18], [408, -44], [401, -62], [400, -74]].map(([x, z]) => new THREE.Vector3(x, 0.03, z)));
export const FALLS: [number, number, number] = [400, 9, -94]; // where the camera ends up looking
const PX = FALLS[0], PZ = FALLS[2] + 8, LIP = 26; // the pool's centre; how high the water comes over
const ss = THREE.MathUtils.smoothstep, mix = THREE.MathUtils.lerp;
const PTS = ROAD.getSpacedPoints(300).sort((a, b) => a.z - b.z); // (the road never turns back on itself along z)

/** How far off the road (m), and which side: + is the valley (east), − the hill. */
export function offRoad(x: number, z: number): number {
  let i = 0, k = PTS.length - 1; if (z <= PTS[0].z) k = 1; else if (z >= PTS[k].z) i = k - 1; else while (k - i > 1) { const m = (i + k) >> 1; if (PTS[m].z > z) k = m; else i = m; }
  const a = PTS[i], b = PTS[k], f = THREE.MathUtils.clamp((z - a.z) / (b.z - a.z), 0, 1), slant = (b.x - a.x) / (b.z - a.z);
  return (x - mix(a.x, b.x, f)) / Math.sqrt(1 + slant * slant);
}
const STEP = 2.6; // a terrace's height
export function fallsHeight(x: number, z: number): number {
  const s = offRoad(x, z), d = Math.abs(s), w = wave(x, z, 4), w2 = wave(x * 2.3, z * 2.3, 9), pool = Math.hypot(x - PX, z - PZ);
  let h: number;
  if (s < 0) h = ss(d, 3.4, 7) * 2.6 + ss(d, 5, 34) * (20 + 22 * w) + ss(d, 34, 130) * (30 + 30 * w2) + ss(d, 6, 16) * 3 * (w2 - 0.5);
  else { // terraces: flat treads, steep earth risers, wandering with the slope
    const drop = ss(d, 4.6, 105) * (54 + 10 * w), t = (drop + 3 * w2) / STEP, f = t - Math.floor(t), field = ss(d, 6, 12) * (1 - ss(d, 84, 112));
    h = -mix(drop, (Math.floor(t) + ss(f, 0.72, 1)) * STEP - 3 * w2 * 0.4, field * 0.95) + ss(d, 120, 290) * (120 * (0.45 + 0.8 * w)) - ss(d, 3.6, 5) * 0.25;
  }
  const side = Math.abs(Math.atan2(x - PX, PZ - z)), behind = mix(ss(pool, 17, 30), 1, ss(side, 1.6, 1.95)); // under the cliff the land keeps low: the two meet once, behind its edge
  const bowl = (ss(pool, 9.4, 17) * 5 + ss(pool, 12, 46) * (24 + 14 * w)) * behind * ss(d, 3.6, 13), near = 1 - ss(z, -84, -46);
  h = mix(h, bowl, near);
  return mix(h, Math.max(h, (LIP + 1.5) * (0.92 + 0.16 * w)), ss(-z, 101, 108)) - 0.06; // the plateau the water comes from
}
const FIELDS = [0x6f8f3a, 0x86a043, 0x5b7f34, 0xa39a4c, 0x7b9a3e, 0x4f7a35];
const landColour = (y: number, steep: number, x: number, z: number) => {
  const s = offRoad(x, z), c = new THREE.Color(0x39562a).lerp(new THREE.Color(0x5c7a38), wave(x * 3, z * 3, 5));
  if (s > 7 && s < 100 && z > -50) c.lerp(new THREE.Color(FIELDS[Math.abs(Math.floor(y / STEP) * 7 + Math.floor(x / 23)) % FIELDS.length]), 0.8 * (1 - ss(steep, 0.1, 0.3)));
  if (s > 120) c.lerp(new THREE.Color(0x5f7f86), ss(s, 120, 330) * 0.55); // the far side, in the haze
  return c.getHex();
};

/** The cliff behind the pool: how far from the pool's centre at an angle (0 = straight behind) and a height. Ledges, cracks, a slot for the water. */
const cliffR = (a: number, y: number) => {
  const ledge = ss(y, 7.6, 8.6) * 1.5 + ss(y, 16.5, 17.3) * 1.3, slot = Math.exp(-((a / 0.2) ** 2)) * (0.9 + ss(y, 20, LIP) * 1.4);
  return 11.4 + y * 0.07 + ledge * (0.6 + 0.8 * wave(a * 40, 3, 2)) + slot + 1.7 * (wave(a * 46, y * 1.6, 7) - 0.5) + 2.2 * (wave(a * 120, y * 1.8, 3) - 0.5) + 0.9 * (wave(a * 260, y * 9, 6) - 0.5); // buttresses, cracks, broken faces: noise, never a sine (it read as corrugated iron)
};
const cliffAt = (a: number, y: number, out = 0): [number, number, number] => { const r = cliffR(a, y) + out; return [PX + Math.sin(a) * r, y, PZ - Math.cos(a) * r]; };

function grid(nu: number, nv: number, at: (u: number, v: number) => [number, number, number]) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...at(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function buildFalls() {
  const root = new THREE.Group(); root.visible = false; const rnd = seeded(29);
  const c = (key: string, geo: THREE.BufferGeometry, color: number, ...a: number[]) => put(key, tint(geo, color), ...(a as [number, number, number]));

  // ---------- land ----------
  put("land@sf", heightfield(450, -40, 460, 420, 150, 140, fallsHeight, landColour), 0, 0, 0);
  const top = (a: number) => LIP + 1 + 5 * (wave(a * 30, 9, 3) - 0.4) - ss(Math.abs(a), 1.15, 1.95) * 17;
  const cliff = grid(200, 56, (u, v) => { const a = (0.5 - u) * 4, lift = Math.abs(a) < 0.16 ? 0 : 1, H = mix(LIP, top(a), lift); return v < 0.86 ? cliffAt(a, (v / 0.86) * H) : cliffAt(a, H, ((v - 0.86) / 0.14) ** 1.4 * 15); });
  put("cliff@sf", tint(cliff, 0x4a6630), 0, 0, 0);
  const ribbon = (half: number, y: number) => grid(1, 200, (u, v) => { const p = ROAD.getPointAt(v), t = ROAD.getTangentAt(v), s = (u - 0.5) * 2 * (half + 0.35 * Math.sin(v * 61 + u * 5) + 0.2 * Math.sin(v * 173)); return [p.x + t.z * s, y, p.z - t.x * s]; });
  put("dirt@sf", tint(ribbon(3.7, 0.02), 0x8a7354), 0, 0, 0); put("tar@sf", tint(ribbon(2.35, 0.05), 0x57534d), 0, 0, 0);

  // guard stones on the valley side, white with a painted band, some knocked askew
  for (let i = 4; i < 58; i++) { const p = ROAD.getPointAt(i / 64), t = ROAD.getTangentAt(i / 64), x = p.x - t.z * 3.55, z = p.z + t.x * 3.55, ry = Math.atan2(t.x, t.z) + (rnd() - 0.5) * 0.3, tilt = (rnd() - 0.5) * 0.16;
    c("vc@sf", rbox(0.34, 0.86, 0.26, 0.05), 0xe9e4d8, x, 0.36, z, ry, 0, tilt); c("vc@sf", rbox(0.36, 0.2, 0.28, 0.04), i % 2 ? 0xb3392c : 0x26282c, x - Math.sin(tilt) * 0.3, 0.62, z, ry, 0, tilt); }

  // ---------- water ----------
  const pond = new THREE.MeshStandardMaterial({ color: 0x2f6a66, roughness: 0.06, metalness: 0.1, normalMap: ripples(), normalScale: new THREE.Vector2(0.09, 0.09), transparent: true, opacity: 0.93 }); pond.normalMap!.repeat.set(3, 3);
  const uT = { value: 0 };
  pond.onBeforeCompile = (sh) => { // foam where the water lands, drifting out in broken rings
    sh.uniforms.uT = uT; sh.vertexShader = sh.vertexShader.replace("void main() {", "varying vec3 vAt;\nvoid main() {").replace("#include <uv_vertex>", "#include <uv_vertex>\n  vAt = (modelMatrix * vec4(position, 1.)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("void main() {", `uniform float uT; varying vec3 vAt; float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }\nvoid main() {`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n  { vec2 q = vAt.xz - vec2(${PX.toFixed(1)}, ${(PZ - 11.2).toFixed(1)}); float r = length(q), n = vn(vAt.xz * 1.6 + q / (r + .1) * -uT * .8) * .6 + vn(vAt.xz * 4.3 - q / (r + .1) * uT) * .4; float foam = smoothstep(.0, .3, n + .62 - r * .13); diffuseColor.rgb = mix(diffuseColor.rgb * mix(.7, 1.25, smoothstep(3., 11., r)), vec3(.9, .95, .97), foam * .9); diffuseColor.a = mix(diffuseColor.a, 1., foam); }`);
  };
  pond.customProgramCacheKey = () => "pond";
  put("pond@sf", new THREE.CircleGeometry(12.5, 56), PX, 0.05, PZ, 0, -Math.PI / 2);
  const sheets = [falling(), falling()], drop = (a0: number, half: number, H: number, out: number, foot: number) => grid(14, 40, (u, v) => { const y = (1 - v) * H + 0.05, spread = half * (1 + v * foot), [x, , z] = cliffAt(a0, y); return [x + (u - 0.5) * 2 * spread, y, z + out + v * 0.5 + 0.55 * Math.sin(Math.min(1, v * 7) * 1.57)]; });
  const water = [[0, 2.1, LIP - 0.5, 0.55, 0.6, 0], [0.035, 1.25, LIP - 0.7, 1.1, 1.1, 1], [0.4, 0.9, 16.8, 0.3, 0.7, 1]].map(([a, half, H, out, foot, k]) => { const m = new THREE.Mesh(drop(a, half, H, out, foot), sheets[k]); m.renderOrder = 3 + k; root.add(m); return m; });

  // ---------- rock, trees, undergrowth ----------
  const set = natureNow(), plants: Plant[] = [], up = (x: number, z: number, sink = 0.05) => fallsHeight(x, z) - sink;
  for (let k = 0; k < 26; k++) { const a = 1.0 + (k / 25) * 4.28 + rnd() * 0.12, r = 9.6 + rnd() * 2.6, s = 0.28 + rnd() * 0.55, x = PX - Math.sin(a) * r, z = PZ + Math.cos(a) * r; if (Math.abs(a - Math.PI) < 0.34 && k % 2) continue; plants.push({ kind: "rock", x, y: -0.25 * s, z, s, ry: rnd() * 6 }); } // the pool's edge
  for (const [x, z, s] of [[-4.6, 3.6, 0.5], [3.9, 2.2, 0.62], [5.6, 5, 0.34], [-2.2, -5.6, 0.42], [2.9, -6.6, 0.5]] as const) plants.push({ kind: "rock", x: PX + x, y: -0.4 * s, z: PZ + z, s, ry: x * 3 }); // standing in it
  for (let i = 0; i < 34; i++) { // boulders and trees above the road's cut, and a few trees on the valley's edge
    const u = 0.03 + (i / 34) * 0.86, p = ROAD.getPointAt(u), t = ROAD.getTangentAt(u), hill = i % 5 !== 0, off = hill ? 7 + rnd() * 11 : -(7.5 + rnd() * 9), x = p.x + t.z * off, z = p.z - t.x * off;
    if (Math.hypot(x - 409, z - 14) < 16) continue; // (the first shot looks through here)
    if (i % 4 === 2) plants.push({ kind: "rock", x: p.x + t.z * (hill ? 5 : -6), y: up(p.x + t.z * (hill ? 5 : -6), p.z - t.x * (hill ? 5 : -6), 0.3), z: p.z - t.x * (hill ? 5 : -6), s: 0.2 + rnd() * 0.4, ry: rnd() * 6 });
    plants.push({ kind: "tree", x, y: up(x, z, 0.3), z, s: 0.6 + rnd() * 0.5, ry: rnd() * 6 });
  }
  for (let i = 0; i < 230; i++) { const u = rnd() * 0.97, p = ROAD.getPointAt(u), t = ROAD.getTangentAt(u), hill = rnd() < 0.62, off = (hill ? 1 : -1) * ((hill ? 5 : 3.9) + rnd() ** 1.6 * 5), x = p.x + t.z * off, z = p.z - t.x * off, k = rnd(); plants.push({ kind: k < 0.6 ? "grass" : k < 0.86 ? "plant" : "bush", x, y: up(x, z), z, s: k < 0.6 ? 0.3 + rnd() * 0.3 : k < 0.86 ? 0.5 + rnd() * 0.6 : 0.4 + rnd() * 0.6, ry: rnd() * 6 }); }
  if (set) placeNature(root, set, qualityNow === "lite" ? plants.filter((p, i) => i % 3 || (p.kind !== "grass" && p.kind !== "bush")) : plants); // (phones: a third less undergrowth)
  const spots: [number, number, number, number][] = [];
  const forest = (n: number, x0: number, x1: number, z0: number, z1: number, r0: number, r1: number) => { const end = spots.length + n; for (let k = 0; spots.length < end && k < n * 5; k++) { // the forest: the hillside, the bowl round the falls, the far side of the valley in patches
    const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0), s = offRoad(x, z), d = Math.abs(s), pool = Math.hypot(x - PX, z - PZ);
    if (s < 0 ? d < 13 : s < 116 && z > -50 || d < 15) continue; if (pool < 21 || s > 116 && wave(x * 1.7, z * 1.7, 8) < 0.3) continue;
    const y = fallsHeight(x, z); const r = r0 + rnd() * (r1 - r0); if ((z < -96 && z > -108 && pool < 34) || (pool < 31 && Math.abs(Math.atan2(x - PX, PZ - z)) < 1.75)) continue; spots.push([x, y - 0.5, z, r]);
  } };
  forest(1200, PX - 60, PX + 80, -44, -122, 1.7, 3.6); forest(620, 340, 398, -50, 150, 2, 3.8); forest(800, 500, 680, -200, 160, 4, 8); forest(160, 250, 345, -200, 160, 4, 7);
  for (let k = 0; k < 60; k++) { const a = (rnd() - 0.5) * 3.9; if (Math.abs(a) < 0.28) continue; const [x, y, z] = cliffAt(a, top(a), 1 + rnd() * 8); spots.push([x, y - 0.7, z, 1.3 + rnd() * 1.7]); } // hanging over the rim
  for (let k = 0; k < 44; k++) { const a = -1.72 + k * 0.08 + 0.03 * Math.sin(k * 5); if (Math.abs(a) < 0.26) continue; const [x, y, z] = cliffAt(a, top(a), 0.7 + ((k * 7) % 5) * 0.55); spots.push([x, y - 0.3, z, 1.5 + ((k * 11) % 7) * 0.2]); } // the row you see from the pool
  for (let k = 0; k < 46; k++) { const a = (rnd() - 0.5) * 3.7; if (Math.abs(a) < 0.3) continue; const y = k % 2 ? 8.7 : 17.4, [x, , z] = cliffAt(a, y, -0.2); if (y < top(a) - 2) spots.push([x, y - 0.35, z, 0.45 + rnd() * 0.6]); } // and in the ledges
  woods(root, spots, [0x3f6a2c, 0x4d7a31, 0x5f8a38, 0x36602b, 0x74953f], 8);

  const flat = (rough: number) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough });
  const merged = mergeBuckets(root, { land: wild(7), cliff: wild(6.5, [PX, PZ - 10, 9]), dirt: wild(5), tar: flat(0.92), vc: flat(0.85), pond });
  for (const m of Object.values(merged)) m.receiveShadow = true; if (merged["tar@sf"]) merged["tar@sf"].castShadow = false;

  // spray drifting off the foot of the falls
  const blob = canvasTexture(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,.9)"); gr.addColorStop(0.5, "rgba(255,255,255,.32)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const mist = Array.from({ length: 8 }, (_, i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: blob, transparent: true, depthWrite: false, opacity: 0, color: 0xeaf3f7 })); sp.renderOrder = 6; root.add(sp); return { sp, off: i / 8 }; });
  return {
    root, water,
    update(t: number) {
      uT.value = t; for (const s of sheets) s.u.t.value = t; pond.normalMap!.offset.set(t * 0.02, t * 0.03);
      for (const { sp, off } of mist) { const ph = (t * 0.11 + off) % 1, a = off * 17; sp.position.set(PX + Math.sin(a) * 2.6 + ph * 2.4 * Math.cos(a), 0.6 + ph * 5, PZ - 9.6 + ph * 6 + Math.cos(a * 1.3)); sp.scale.setScalar(3.5 + ph * 9); sp.material.opacity = Math.sin(ph * Math.PI) * 0.34; }
    },
  };
}
