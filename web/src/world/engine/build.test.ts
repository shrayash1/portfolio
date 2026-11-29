import { expect, it } from "vitest";
import * as THREE from "three";
import { put, mergeBuckets, tint } from "./build";

it("tint gives a geometry one vertex colour (for the shared vertex-coloured buckets)", () => {
  const g = tint(new THREE.BoxGeometry(1, 1, 1), 0xff0000);
  expect(g.index).toBeNull();
  const c = g.getAttribute("color");
  expect(c.count).toBe(g.getAttribute("position").count);
  expect([c.getX(5), c.getY(5), c.getZ(5)]).toEqual([1, 0, 0]);
});

it("a key@area bucket merges separately but uses the key's material and shadow rules", () => {
  const mat = new THREE.MeshStandardMaterial(), road = new THREE.MeshStandardMaterial();
  put("vc", new THREE.BoxGeometry(1, 1, 1), 0, 0, 0);
  put("vc@falls", new THREE.BoxGeometry(1, 1, 1), 400, 0, 0);
  put("road@falls", new THREE.PlaneGeometry(1, 1), 400, 0, 0);
  const scene = new THREE.Scene();
  mergeBuckets(scene, { vc: mat, road });
  const meshes = scene.children as THREE.Mesh[];
  expect(meshes).toHaveLength(3);
  expect(meshes.filter((m) => m.material === mat)).toHaveLength(2);
  expect(meshes.find((m) => m.material === road)!.castShadow).toBe(false);
});

it("Ch.3's flat street buckets (lit windows, shop signs, lamp bulbs, window glass) cast no shadow; the bulbs take none either", () => {
  const m = () => new THREE.MeshStandardMaterial(), mats = { win: m(), signs: m(), lamp: m(), pane: m() };
  for (const k of Object.keys(mats)) put(k, new THREE.PlaneGeometry(1, 1), 0, 0, 0);
  const scene = new THREE.Scene();
  mergeBuckets(scene, mats);
  const meshes = scene.children as THREE.Mesh[];
  expect(meshes).toHaveLength(4);
  expect(meshes.every((x) => !x.castShadow)).toBe(true);
  expect(meshes.find((x) => x.material === mats.lamp)!.receiveShadow).toBe(false);
});

it("merges into any parent (an off-map set's group) and hands back the meshes by key", () => {
  const mat = new THREE.MeshStandardMaterial();
  put("vc@set", new THREE.BoxGeometry(1, 1, 1), -400, 0, 0);
  const group = new THREE.Group();
  const out = mergeBuckets(group, { vc: mat });
  expect(group.children).toHaveLength(1);
  expect(out["vc@set"]).toBe(group.children[0]);
});

it("the break's valley terrain (ground3d) casts no shadow: it would be drawn whole in the shadow pass", () => {
  put("ground3d", new THREE.PlaneGeometry(1, 1), 0, 0, 0);
  const scene = new THREE.Scene();
  mergeBuckets(scene, { ground3d: new THREE.MeshStandardMaterial() });
  expect((scene.children[0] as THREE.Mesh).castShadow).toBe(false);
});
