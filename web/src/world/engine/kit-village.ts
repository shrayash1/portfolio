import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { parseGlb, floatGeo, type Read } from "../chapters/ch8-kits";

// Nepal's buildings from Quaternius's Medieval Village kit (CC0; journey/village/, made by web/scripts/convert-cc0.mjs):
// 2 m wall modules (a stone ground floor with a door or a window, plaster upper floors), a dark wood flat roof, a fence.
// A house is assembled from them and every house is merged by texture (stone, plaster, wood, brick): a handful of draw
// calls for a whole village. Old houses: stone below, plaster above; modern ones: painted plaster all the way up, a flat
// roof with a black water tank. Plaster in Nepali colours; never the kit's round-tile roofs.

export type VillageSet = Record<string, Record<string, THREE.BufferGeometry>>;
export type House = { x: number; y: number; z: number; ry: number; w: number; d: number; floors: number; paint: number; modern?: boolean; tin?: number; doorAt?: number; shop?: boolean; open?: boolean; blind?: boolean | "back"; balconies?: [number, number][] }; // balconies: [floor, module] on the front that get a door instead of a window; // shop: a shop front is drawn over the ground floor, so its front modules are plain wall (no window frames behind the shutter); doorAt: the front module that holds the door (default the middle); open: a glass shopfront: the ground-floor front is glass panes (the same kit glass) over an empty room, no wall and no dark fill below the first floor; tin: a pitched corrugated-tin roof in this colour (else a flat board roof) // w, d: 2 m modules across the front and deep; front faces local +z turned by ry
export const PAINTS = { whitewash: 0xf1ece0, ochre: 0xd9a54a, blue: 0x8fb0c8, green: 0x9fbf9a, pink: 0xe8b4b0 };

let cached: Promise<VillageSet | null> | null = null, ready: VillageSet | null = null;
const fetchRead: Read = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.arrayBuffer(); });
export function loadVillage(read: Read = fetchRead): Promise<VillageSet | null> {
  return (cached ??= read("journey/village/village.glb").then(parseGlb).then((root) => {
    const out: VillageSet = {};
    for (const b of root.children) { const sets: Record<string, THREE.BufferGeometry> = {}; for (const c of b.children) if ((c as THREE.Mesh).isMesh) sets[c.name.replace(/_\d+$/, "")] = floatGeo(c as THREE.Mesh); out[b.name] = sets; }
    return (ready = out);
  }).catch((e) => { console.warn("the village kit failed to load", e); cached = null; return null; }));
}
/** The kit if it has loaded (it starts with the page), else null. */
export const villageNow = () => ready;
if (typeof fetch === "function" && typeof location !== "undefined" && /^https?:/.test(location.protocol)) void loadVillage();

const FLOOR = 3.12, MOD = 2;
/** The village: every house merged by texture into `parent`; returns the meshes. */
export function buildVillage(parent: THREE.Object3D, set: VillageSet, houses: House[]): THREE.Mesh[] {
  const parts: Record<string, THREE.BufferGeometry[]> = {}, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
const DARK_WOOD = 0x5c3a24; // the frames, shutters and doors: dark wood
  const add = (piece: string, paint: number, world: THREE.Matrix4, painted = false, inner?: number) => {
    const fitting = piece === "window" || piece === "shutters" || piece === "door" || piece === "doorframe";
    for (const [mat, geo] of Object.entries(set[piece] ?? {})) {
      const g = geo.clone().applyMatrix4(world), n = g.getAttribute("position").count, c = new THREE.Color(inner !== undefined && mat === "plaster" ? inner : fitting && mat === "wood" ? DARK_WOOD : mat === "plaster" || (painted && mat === "stone") ? paint : 0xffffff), col = new Float32Array(n * 3); // (painted: the walls in the house's colour)
      for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      (parts[mat] ??= []).push(g);
    }
  };
  const tanks: THREE.BufferGeometry[] = [], tin: THREE.BufferGeometry[] = []; // (and each house's dark inside, so its windows and door aren't see-through)
  for (const h of houses) {
    const base = new THREE.Matrix4().compose(p.set(h.x, h.y, h.z), q.setFromAxisAngle(up, h.ry), one), W = h.w * MOD / 2, D = h.d * MOD / 2;
    const at = (lx: number, ly: number, lz: number, ry: number) => base.clone().multiply(m.compose(p.set(lx, ly, lz), q.setFromAxisAngle(up, ry), one));
    for (let f = 0; f < h.floors; f++) {
      const y = f * FLOOR; // every floor from the stone modules (the kit's plaster walls carry half-timbering: too European)
      const sides: [number, number, number, number][] = [[0, D, 0, h.w], [0, -D, Math.PI, h.w], [-W, 0, -Math.PI / 2, h.d], [W, 0, Math.PI / 2, h.d]]; // centre, facing, modules
      sides.forEach(([cx, cz, ry, n], s) => {
        for (let k = 0; k < n; k++) {
          const o = -((n - 1) * MOD) / 2 + k * MOD, lx = s < 2 ? cx + o * (s === 0 ? 1 : -1) : cx, lz = s < 2 ? cz : cz + o * (s === 2 ? 1 : -1);
          const door = s === 0 && ((f === 0 && k === (h.doorAt ?? Math.floor(n / 2))) || !!h.balconies?.some(([bf, bk]) => bf === f && bk === k)), window = (k + f + s) % 2 === 0 && !(h.blind && (s > 1 || (h.blind === "back" && s === 1))) && !(h.shop && f === 0 && s === 0);
          if (h.open && f === 0 && s === 0 && !door) { // a glass shopfront: a pane in place of the wall module
            const pane = new THREE.BoxGeometry(1.88, 2.6, 0.04).translate(0, 0.14 + 1.3, 0.02).applyMatrix4(at(lx, y, lz, ry)), n = pane.getAttribute("position").count;
            pane.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); (parts.glass ??= []).push(pane); continue;
          }
          const wm = at(lx, y, lz, ry), painted = !!h.modern || f > 0; // old houses: bare stone below, the upper floors painted
          const room = [0x1b1a1c, 0x2a2118, 0x4a3820, 0x1e242c][(k * 7 + f * 3 + s + h.w * 5 + Math.round(h.x)) & 3]; // what the opening shows: a dark room or a dim warm one (the kit's plaster back panel, which read as a blank tan slab)
          add(door ? "stone-door" : window ? "stone-window" : "stone-wall", h.paint, wm, painted, window && !door ? room : undefined);
          if (window && !door) { add("window", h.paint, wm); add("shutters", h.paint, wm); } // a dark wood frame and its open shutters
          if (door) { add("doorframe", h.paint, wm); add("door", h.paint, at(lx + (s === 0 ? -0.52 : 0.52), y, lz, ry)); }
        }
      });
    }
    if (h.tin === undefined) for (let i = 0; i < h.w; i++) for (let j = 0; j < h.d; j++) add("roof", h.paint, at(-W + 1 + i * MOD, h.floors * FLOOR, -D + 1 + j * MOD, 0)); // a flat roof of dark boards
    else for (const sgn of [-1, 1]) { // corrugated tin: two pitched panels, ribbed, in its colour
      const g = new THREE.PlaneGeometry(W * 2 + 0.6, D + 0.5, Math.round(W * 10), 1), pp = g.getAttribute("position");
      for (let i = 0; i < pp.count; i++) pp.setZ(i, Math.abs(Math.sin(pp.getX(i) * Math.PI * 5)) * 0.04);
      g.computeVertexNormals(); g.rotateX(-Math.PI / 2 + sgn * 0.42).translate(0, h.floors * FLOOR + 0.55, sgn * (D / 2 + 0.05));
      const c = new THREE.Color(h.tin), col = new Float32Array(pp.count * 3); for (let i = 0; i < pp.count; i++) col.set([c.r, c.g, c.b], i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.deleteAttribute("uv"); tin.push(g.applyMatrix4(base));
    }
    const fill = h.open ? (h.floors - 1) * FLOOR : h.floors * FLOOR - 0.1; // (a shopfront's room stays empty below the first floor)
    if (fill > 0) tanks.push(new THREE.BoxGeometry(W * 2 - 0.7, fill, D * 2 - 0.7).applyMatrix4(at(0, h.open ? h.floors * FLOOR - fill / 2 : (h.floors * FLOOR) / 2, -0.12, 0)));
    if (h.modern) tanks.push(new THREE.CylinderGeometry(0.55, 0.55, 1.1, 12).applyMatrix4(at(W - 0.9, h.floors * FLOOR + 0.55, -D + 0.9, 0))); // the water tank
  }
  const tex = (f: string) => { const t = new THREE.TextureLoader().load(`journey/village/${f}.jpg`); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const out: THREE.Mesh[] = [];
  for (const [mat, gs] of Object.entries(parts)) {
    const mesh = new THREE.Mesh(mergeGeometries(gs)!, mat === "glass" ? new THREE.MeshStandardMaterial({ color: 0x2c3a4a, roughness: 0.12, metalness: 0.5, transparent: true, opacity: 0.55, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ map: tex(mat), vertexColors: true, roughness: 0.9 }));
    mesh.castShadow = mat !== "wood"; mesh.receiveShadow = true; mesh.name = `village-${mat}`; parent.add(mesh); out.push(mesh);
  }
  if (tin.length) { const t = new THREE.Mesh(mergeGeometries(tin)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.55, side: THREE.DoubleSide })); t.castShadow = true; t.name = "village-tin"; parent.add(t); out.push(t); }
  if (tanks.length) { const t = new THREE.Mesh(mergeGeometries(tanks)!, new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 0.8 })); t.name = "village-dark"; parent.add(t); out.push(t); }
  return out;
}
/** A house's footprint as a collider box (min x, min z, max x, max z, height), for an axis-aligned house (ry a multiple of pi/2). */
export function houseBox(h: House): [number, number, number, number, number] {
  const turned = Math.abs(Math.sin(h.ry)) > 0.5, hw = (turned ? h.d : h.w) * MOD / 2 + 0.2, hd = (turned ? h.w : h.d) * MOD / 2 + 0.2;
  return [h.x - hw, h.z - hd, h.x + hw, h.z + hd, h.floors * FLOOR + 0.3];
}

/** Prayer-flag lines from roof to roof (each house to the next), for a chapter's flags. */
export function roofLines(houses: House[]): { a: THREE.Vector3; b: THREE.Vector3; sag: number }[] {
  const top = (h: House) => new THREE.Vector3(h.x, h.y + h.floors * FLOOR + (h.tin !== undefined ? 1.1 : 0.4), h.z);
  return houses.slice(1).map((h, k) => ({ a: top(houses[k]), b: top(h), sag: 0.9 }));
}
