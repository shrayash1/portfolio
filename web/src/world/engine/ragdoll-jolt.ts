import initJolt from "jolt-physics/wasm-compat";
import type { Chain, RagdollBackend, RagdollBody } from "./ragdoll";

// The only file that imports Jolt. One physics world: a static ground at y = 0 (positions are heights above each figure's
// ground), bodies are capsules in a hips - chest - head chain held by point constraints.
const MOVING = 1, STATIC = 0;
const R = 0.17, HIPS_Y = 0.95, CHEST_Y = 1.3, HEAD_Y = 1.62;

export async function createJoltBackend(): Promise<RagdollBackend> {
  const J = await initJolt();
  const cfg = new J.JoltSettings();
  const pair = new J.ObjectLayerPairFilterTable(2); pair.EnableCollision(STATIC, MOVING); pair.EnableCollision(MOVING, MOVING);
  const bp = new J.BroadPhaseLayerInterfaceTable(2, 2); bp.MapObjectToBroadPhaseLayer(STATIC, new J.BroadPhaseLayer(0)); bp.MapObjectToBroadPhaseLayer(MOVING, new J.BroadPhaseLayer(1));
  cfg.mObjectLayerPairFilter = pair; cfg.mBroadPhaseLayerInterface = bp;
  cfg.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, pair, 2);
  const jolt = new J.JoltInterface(cfg); J.destroy(cfg);
  const sys = jolt.GetPhysicsSystem(), bi = sys.GetBodyInterface();
  const make = (shape: InstanceType<typeof J.Shape>, x: number, y: number, z: number, motion: number, layer: number) => {
    const p = new J.RVec3(x, y, z), q = new J.Quat(0, 0, 0, 1), s = new J.BodyCreationSettings(shape, p, q, motion, layer);
    if (motion === J.EMotionType_Dynamic) { s.mFriction = 0.8; s.mLinearDamping = 0.2; s.mAngularDamping = 0.6; }
    const body = bi.CreateBody(s); J.destroy(s); J.destroy(p); J.destroy(q);
    bi.AddBody(body.GetID(), J.EActivation_Activate);
    return body;
  };
  const ground = make(new J.BoxShape(new J.Vec3(300, 0.5, 300), 0.05), 0, -0.5, 0, J.EMotionType_Static, STATIC);
  const pos = (b: InstanceType<typeof J.Body>): [number, number, number] => { const p = b.GetPosition(); return [p.GetX(), p.GetY(), p.GetZ()]; };

  const spawn = (x: number, z: number, vx: number, vz: number): RagdollBody => {
    const parts = [[HIPS_Y, 0.22], [CHEST_Y, 0.2], [HEAD_Y, 0.08]].map(([y, h]) => make(new J.CapsuleShape(h, R), x, y, z, J.EMotionType_Dynamic, MOVING));
    const joints: InstanceType<typeof J.Constraint>[] = [];
    for (const [a, b, y] of [[0, 1, (HIPS_Y + CHEST_Y) / 2], [1, 2, (CHEST_Y + HEAD_Y) / 2]] as const) {
      const cs = new J.PointConstraintSettings(), pt = new J.RVec3(x, y, z);
      cs.mSpace = J.EConstraintSpace_WorldSpace; cs.mPoint1 = pt; cs.mPoint2 = pt;
      const c = cs.Create(parts[a], parts[b]); sys.AddConstraint(c); joints.push(c); J.destroy(cs); J.destroy(pt);
    }
    const v = new J.Vec3(vx, 1.2, vz); // a shove away from the car, a little lift
    parts.forEach((p) => bi.SetLinearVelocity(p.GetID(), v)); J.destroy(v);
    let gone = false;
    return {
      chain: (): Chain => ({ hips: pos(parts[0]), chest: pos(parts[1]), head: pos(parts[2]) }),
      dispose() {
        if (gone) return; gone = true;
        for (const c of joints) sys.RemoveConstraint(c);
        for (const p of parts) { bi.RemoveBody(p.GetID()); bi.DestroyBody(p.GetID()); }
      },
    };
  };
  return {
    spawn,
    step: (dt) => jolt.Step(dt, 1),
    dispose() { bi.RemoveBody(ground.GetID()); bi.DestroyBody(ground.GetID()); J.destroy(jolt); },
  };
}
