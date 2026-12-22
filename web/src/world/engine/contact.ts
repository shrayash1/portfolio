import * as THREE from "three";

/** Soft dark discs under everybody's feet, one instanced draw: they ground people in the shade, and on phones, which have no shadow maps. */
export function contactDiscs(max: number) {
  const N = 32, px = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { const d = Math.hypot((i % N) - 15.5, Math.floor(i / N) - 15.5) / 15.5; px[i * 4 + 3] = 255 * Math.max(0, 1 - d) ** 1.6; }
  const map = new THREE.DataTexture(px, N, N); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), max);
  mesh.frustumCulled = false; mesh.name = "contact"; mesh.count = 0;
  const m = new THREE.Matrix4(), at = new THREE.Vector3(), n = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), s = new THREE.Vector3();
  return {
    mesh,
    /** Each frame: everyone who is visible; `ground`: the chapter's floor height, which also tilts a disc on a slope. */
    set(people: THREE.Object3D[], ground?: (x: number, z: number) => number) {
      let k = 0;
      for (const { visible, position: p } of people) {
        if (!visible || k >= max) continue;
        const y = Math.min(p.y, ground?.(p.x, p.z) ?? p.y), high = p.y - y; // (in the air: smaller and still on the ground)
        if (ground) n.set(ground(p.x - 0.15, p.z) - ground(p.x + 0.15, p.z), 0.3, ground(p.x, p.z - 0.15) - ground(p.x, p.z + 0.15)); else n.copy(up);
        if (n.y < 0.6 * n.length()) n.copy(up); // (a step, not a slope)
        mesh.setMatrixAt(k++, m.compose(at.set(p.x, y + 0.012, p.z), q.setFromUnitVectors(up, n.normalize()), s.setScalar(Math.max(0.3, 0.95 - high * 0.5))));
      }
      mesh.count = k; mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
