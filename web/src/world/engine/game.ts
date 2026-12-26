import * as THREE from "three";
import { createRenderer, type Quality } from "./renderer";
import { createSky, type TimeName } from "./sky";
import { createInput } from "./input";
import { BODY_R, angleDiff, clampDt, followCamera, pullInDistance, pushOut } from "./camera";
import { loadPlayer, loadNpc, type Character } from "./characters";
import { outfit } from "./person";
import { wearBag, type BagPick } from "./bag";
import { look, forgetPeople } from "./sight";
import { contactDiscs } from "./contact";
import { pacer } from "./pace";
import { Dialogue } from "../story/dialogue";
import { Objectives } from "../story/objectives";
import { CHAPTERS } from "../story/chapters";
import type { DialogueLine, Interactable } from "../story/types";
import type { ChapterApi, ChapterScene, DriveInput, DriveView, Hero, Moment, SequenceSpec } from "../chapters/types";
import { Minimap } from "./minimap";
import { fitFov, sampleSequence } from "./sequence";
import { coverage, pick, type Setup } from "./coverage";
import { Waypoint, pickTarget } from "./markers";
import { store } from "../store";
import { audio } from "./audio";
import { Soundscape } from "./ambience";
import type { SfxName } from "./sfx";
import { spoken } from "./voice";
import { Stamina } from "./stamina";
import { Jump, JUMP_COST } from "./jump";
import { motionOff } from "../../shared/still";
import { accelerate, bank, Landing, recentre, sprintK, turn, WALK_V } from "./gait";
import { avoidPlayer, newAvoid, EXCUSE_LINES, type AvoidState } from "./npc-avoid";
import { Puncher, punchPose } from "./punch";
import { Brawler, FIGHT, type Strike } from "./fight-back";
import { makeReactable, reactNpc, stepReactable, inPunchCone, PUNCH_COOLDOWN, Reaction, type Reactable, type ReactionPose } from "./reactions";
import type { Clip } from "../story/vlogs";

/** An NPC is drawn only when on screen: its skinned meshes get a bounding sphere from their posed first frame, with room
 *  for the animation, and frustum culling (characters.ts turns it off for the player's sake). */
function cullable(c: Character) {
  c.update(0);
  c.root.updateMatrixWorld(true);
  c.root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    try { m.computeBoundingSphere(); m.boundingSphere!.radius *= 1.25; m.frustumCulled = true; } catch { /* no skeleton: left always drawn */ }
  });
}

const CALM = motionOff();
const CAR_HIT_SPEED = 2.5, CAR_HIT_R = 1.8; // m/s, m from the driver's seat
const HIT_LINES = ["Hey! Easy there!", "Whoa, watch it!", "Oof! Okay, okay!", "Hey, what was that for?"];
const STILL: DriveInput = { throttle: 0, steer: 0, brake: false, horn: false };
/** The free-look camera in a car: the chase cam turned round the car (it looks at the car once turned), or in the hood
 *  cam a head turn (limited). Pure. */
export function orbitView(ride: DriveView, pos: THREE.Vector3, look: THREE.Vector3, orbit: number, pitch: number) {
  const Y = new THREE.Vector3(0, 1, 0);
  if (ride.snap) { const d = look.clone().sub(pos).applyAxisAngle(Y, THREE.MathUtils.clamp(orbit, -1.4, 1.4)); d.y += pitch * d.length() * 0.6; return { pos, look: pos.clone().add(d) }; }
  const c = ride.seat, off = pos.clone().sub(c), flat = Math.hypot(off.x, off.z), up = Math.atan2(off.y, flat) + pitch, r = Math.hypot(flat, off.y);
  off.set(off.x / flat, 0, off.z / flat).applyAxisAngle(Y, orbit).multiplyScalar(r * Math.cos(up)); off.y = Math.max(0.6, r * Math.sin(up));
  const k = Math.min(1, (Math.abs(orbit) + Math.abs(pitch)) / 0.4); // turned away from behind: look at the car, not past it
  return { pos: c.clone().add(off), look: look.clone().lerp(c.clone().add(new THREE.Vector3(0, 1.1, 0)), k) };
}
const TOUCH = () => typeof matchMedia === "function" && matchMedia("(hover: none)").matches;

/** A scene the player is not in (glides over other places; a film's actors are always in it). */
const unseen = (s: SequenceSpec) => !!s.hidePlayer || (!!s.hideWorld && !s.shots);

export class Game {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 1200);
  private readonly seesAll = this.camera.layers.enableAll(); // (engine/mirror.ts sorts things into layers for the pond's reflection)
  private r!: Extract<ReturnType<typeof createRenderer>, { ok: true }>;
  private sky!: ReturnType<typeof createSky>;
  private input!: ReturnType<typeof createInput>;
  private pc!: Character;
  private chapter!: ChapterScene;
  private objectives!: Objectives;
  private dialogue: Dialogue | null = null;
  private pending: Interactable | null = null;
  private dlgDone: (() => void) | null = null;
  private seq: { spec: SequenceSpec; t: number; done: () => void; shot?: number } | null = null;
  // the player as an actor in a film made of shots, and the camera of a conversation
  private heroY: number | null = null; private heroV = 0; private heroTalk = false; private heroWave = 0; private heroHello: "namaste" | undefined; private heroPet: { blend: number; at: THREE.Vector3 } | undefined; private veil: HTMLElement | null = null; private cutNext = false; private packed = false; // packed: a scene ended in this frame
  private turned: { c: Character; home: number } | null = null; // who has turned to you for a talk, and which way they stood
  private talk: { who: Character | null; at: THREE.Vector3; side: 1 | -1; n: number; total: number; set: Setup | null; t: number; eyes?: THREE.Vector3 | null } | null = null;
  private readonly hero: Hero = {
    pos: new THREE.Vector3(),
    head: () => this.pc.headAt?.(new THREE.Vector3()) ?? this.player.position.clone().setY(this.player.position.y + 1.6),
    yaw: () => this.player.rotation.y,
    at: (x, z, yaw, y) => { const p = this.player.position; this.heroY = y ?? null; p.set(x, y ?? this.chapter.groundY?.(x, z) ?? this.chapter.spawn.y, z); this.groundY = p.y; this.stepUp = 0; if (yaw !== undefined) this.yaw = this.player.rotation.y = yaw; this.heroV = 0; this.hero.pos.copy(p); },
    walk: (x, z, speed, dt) => {
      const p = this.player.position, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < 0.04) { this.heroV = 0; return true; }
      const v = this.heroV = Math.min(speed, 0.5 + d * 2.2, this.heroV + dt * 3 + 0.3), s = Math.min(d, v * dt); p.x += (dx / d) * s; p.z += (dz / d) * s; // eases off at the end instead of stopping dead
      this.hero.face(Math.atan2(-dx, -dz), dt); this.hero.pos.copy(p); return false;
    },
    face: (yaw, dt) => { this.yaw = this.player.rotation.y += angleDiff(yaw, this.player.rotation.y) * (1 - Math.exp(-dt * 6)); },
    gaze: (g) => this.pc.gaze?.(g ? (Array.isArray(g) ? new THREE.Vector3(...g) : g) : null),
    mood: (m) => this.pc.face?.mood(m), nod: () => this.pc.nod?.(), npc: (i) => this.npcs.find((n) => n.spec === this.chapter.npcs[i])?.c, sfx: (n, g) => this.cue(n, g), clip: (c) => store.set({ clip: (this.seqClip = c) }), talk: (on) => { this.heroTalk = on; }, wave: (k, kind) => { this.heroWave = k; this.heroHello = kind; }, pet: (blend, at) => { this.heroPet = blend > 0 ? { blend, at } : undefined; },
    wear: (c) => { const o = this.pc; if (o === c) return; c.root.position.copy(o.root.position); c.root.rotation.copy(o.root.rotation); c.root.visible = o.root.visible; this.scene.add(c.root); o.root.removeFromParent(); this.pc = c; },
    light: (name, over) => this.api.setTime(name, over),
    follow: () => { const f = followCamera(this.player.position, this.yaw, this.pitch, this.dist); return { pos: f.pos.toArray(), look: f.look.toArray() }; },
  };
  private momentDone: (() => void) | null = null;
  private miniDone: ((won: boolean) => void) | null = null;
  private miniWon = false; // the goal was reached at some point in the open mini game session
  private feet: ReturnType<typeof contactDiscs> | null = null;
  private npcs: { c: Character; spec: ChapterScene["npcs"][number]; rx: Reactable; av: AvoidState; ph: number }[] = [];
  private landing = new Landing(); private groundY = NaN; private stepUp = 0; private jumpK = 0; private lean = 0; private pitchK = 0; private camK = 0; private jump = new Jump(); private punchCd = 0; private puncher = new Puncher(); // hop and jab/cross, on foot
  private vel = new THREE.Vector3();
  // fighting back (Ch.8): per fighter its state, where it started (it walks home after) and whether the toast was shown; the push on you, your tackle, your flinch
  private brawl = new Map<string, { b: Brawler; home: [number, number]; ret: boolean; told: boolean }>(); private shove = new THREE.Vector3(); private tackle = new Reaction(); private tk: ReactionPose = { dx: 0, dz: 0, tilt: 0 }; private hurtT = 0;
  private camLook = new THREE.Vector3(); private heldCut = -1;
  private yaw = 0; private pitch = 0.16; private dist = 4.4;
  private fired = new Set<string>(); private thoughtT = 0; private toastT = 0; private completed = false;
  private seqClip: Clip | null = null; // the running cutscene's clip now in the store
  private ambClip: Clip | null = null; // the chapter's ambient clip now in the store (a screen nearby)
  private ray = new THREE.Ray(); private head = new THREE.Vector3(); private camDir = new THREE.Vector3(); private hitP = new THREE.Vector3();
  private sound: Soundscape | null = null; private seqEndT = -1; // seqEndT: when the last sequence ended (a chained one starts at the same t: no second whoosh)
  private skippedGroup: string | null = null; private escHeld = 0; // a skipped trip: its later shots resolve at once; how long Esc has been held
  private stamina = new Stamina(); private staminaKey = ""; private staminaHold = 0; private breathT = 0; // sprint stamina, on foot
  private wasRiding = false; private orbit = 0; private orbitPitch = 0; private lookIdle = 9;
  private wp: Waypoint | null = null; markersOn = true; // the "where to go" marker
  private map: Minimap | null = null; private ride: DriveView | null = null; // the corner map; the vehicle the player rides, if any
  private t = 0; private last = 0; private raf = 0; private paused = false; private disposed = false;
  private onResize = () => { if (this.paused) this.render(); };
  private fitted = "";
  /** The picture's size and the camera's shape follow the window. Checked at every frame: a chapter starts by going full screen, and a resize missed while it loads would stretch everything. */
  private fit() {
    const at = `${innerWidth}x${innerHeight}`; if (at === this.fitted) return;
    this.fitted = at; this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); this.r.resize();
  }
  private onWheel = (e: WheelEvent) => { this.dist = THREE.MathUtils.clamp(this.dist + e.deltaY * 0.004, 2.6, 9); };

  constructor(private opts: { host: HTMLElement; onPause?: () => void; onComplete?: () => void; canSkip?: (s: SequenceSpec) => boolean; onSeen?: (s: SequenceSpec) => void }) {} // canSkip/onSeen: which cutscenes may be skipped, and which were watched to the end

  get player() { return this.pc.root; }

  async start(chapter: ChapterScene): Promise<void> {
    const r = createRenderer(this.opts.host);
    if (!r.ok) { store.set({ note: r.message, loading: false }); return; }
    this.r = r; this.chapter = chapter;
    store.set({ loading: true });
    this.sky = createSky(this.scene, r.renderer);
    r.setAO?.(chapter.ao !== false);
    const lamps = this.sky.setTime(chapter.time, chapter.sky?.[chapter.time]);
    await chapter.build(this.scene);
    chapter.setLamps?.(lamps); // after build: the chapter only has its lamp materials once built
    if (this.disposed) return;
    this.pc = await loadPlayer(chapter.era ?? CHAPTERS[chapter.id - 1].era, (note) => store.set({ note }));
    if (this.disposed) return;
    this.pc.root.position.copy(chapter.spawn);
    this.yaw = this.pc.root.rotation.y = chapter.spawnYaw ?? 0;
    this.scene.add(this.pc.root);
    for (const spec of chapter.npcs) {
      const nth = chapter.npcs.slice(0, chapter.npcs.indexOf(spec)).filter((s) => s.url === spec.url).length; // (someone met twice in a chapter is two people: other clothes)
      const c = await loadNpc(spec.url, spec.tint ?? (nth ? outfit(nth) : undefined), spec.clip).catch(() => null); // a missing NPC model just leaves that NPC out
      if (this.disposed) return;
      if (!c) continue;
      c.root.position.set(...spec.position); c.root.rotation.y = spec.rotationY;
      if (!spec.clip) c.play(spec.motion); // a clip NPC already loops its own clip
      if (spec.motion === "walk" && !spec.clip) c.setMotion(1.1);
      cullable(c);
      this.scene.add(c.root); this.npcs.push({ c, spec, rx: makeReactable(c.root, !!spec.patrol || !!spec.clip), av: newAvoid(), ph: 0 });
    }
    this.feet = contactDiscs(this.npcs.length + 1); this.scene.add(this.feet.mesh);
    this.objectives = new Objectives(chapter.objectives);
    this.input = createInput(r.renderer.domElement, (hold) => store.set({ mouse: hold }));
    r.renderer.domElement.addEventListener("wheel", this.onWheel, { passive: true });
    addEventListener("resize", this.onResize);
    const { pos, look: aim } = followCamera(this.player.position, this.yaw, this.pitch, this.dist);
    this.camera.position.copy(pos); this.camLook.copy(aim); this.camera.lookAt(aim); this.camera.updateMatrixWorld();
    this.sound = new Soundscape(audio, chapter.ambience, chapter.id);
    if (typeof document !== "undefined" && typeof document.createElement === "function" && typeof this.opts.host.append === "function") { this.wp = new Waypoint(this.scene, this.opts.host); if (chapter.minimap) this.map = new Minimap(this.opts.host, chapter.minimap, undefined, () => this.openMap()); }
    look(this.camera, false); await r.prepare?.(this.scene, this.camera); if (this.disposed) return; // (as play will draw it: whoever is out of the picture left out)
    store.set({ loading: false, hasMap: !!chapter.minimap, ...this.objectiveText() });
    if (import.meta.env.DEV) (globalThis as unknown as { __world: unknown }).__world = { game: this, step: (dt: number) => { this.step(dt); this.render(); } };
    this.step(1); this.render();
    this.resume();
  }

  /** The player's pick (the pause menu, or the chapter's own time): what api.restoreTime goes back to. */
  setTime(name: TimeName): void { this.baseTime = name; this.applyTime(name); }
  private baseTime: TimeName | null = null;
  autoTime = true; // the pause menu's Auto: a chapter with a moving day lets it run
  clock = 0; private held = false; private lamps = -1; // where in its day; a story scene holds its own light; the lamps' last level
  private runDay(dt: number): void {
    const d = this.chapter.day; if (!d || !this.autoTime || this.held) return;
    this.clock = (this.clock + dt / (d.minutes * 60)) % 1;
    const l = this.sky.day(d.at(this.clock)); if (Math.abs(l - this.lamps) > 0.004) { this.lamps = l; this.chapter.setLamps?.(l); }
  }
  private applyTime(name: TimeName, over = this.chapter.sky?.[name]): void {
    const lamps = this.sky.setTime(name, over); this.lamps = lamps; this.chapter.setLamps?.(lamps);
    if (this.pc) this.chapter.update?.(this.t, 0, this.player.position); // let the chapter adjust the new sky first (e.g. altitude-scaled fog): no full-density frame
    this.render();
  }
  setQuality(q: Quality): void { this.r.setQuality(q); this.pace = pacer((s) => this.r.ease?.(s) ?? false); this.render(); }
  private gaugeAt = 0;
  private pace = pacer((s) => this.r.ease?.(s) ?? false);
  bag: BagPick = "auto"; // the pause menu's Backpack
  setLook(v: number): void { this.r.setLook?.(v); this.render(); }

  pause() { this.paused = true; this.sound?.hold(); this.input?.free?.(); cancelAnimationFrame(this.raf); audio.setPaused(true); }
  resume() { this.input?.state(); /* drop one-shot keys (the Esc that closed the menu) */ this.paused = false; audio.setPaused(false); this.last = performance.now(); cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(this.loop); }

  dispose() {
    this.disposed = true; forgetPeople();
    const clip = this.seq && this.seqClip;
    this.endSeq(); this.endMoment(); this.endMiniGame(false); // resolve anything a chapter is awaiting; all skip the store once disposed
    if (clip && store.get().clip === clip) store.set({ clip: null }); // our clip: it must not outlive the chapter
    if (this.ambClip && store.get().clip === this.ambClip) store.set({ clip: null });
    this.ambClip = null;
    if (this.pc) this.pc.root.visible = true;
    this.veil?.remove(); this.veil = null;
    this.showWorld(true);
    this.wp?.dispose(); this.wp = null; this.map?.dispose(); this.map = null;
    delete (globalThis as { __world?: unknown }).__world;
    this.pause();
    this.sound?.dispose(); this.sound = null; audio.duck(false);
    this.input?.dispose();
    this.r?.renderer.domElement.removeEventListener("wheel", this.onWheel);
    removeEventListener("resize", this.onResize);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const mat of ([] as THREE.Material[]).concat(m.material ?? [])) {
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
        mat.dispose();
      }
    });
    this.r?.renderer.dispose();
    this.r?.composer?.dispose();
    this.r?.renderer.forceContextLoss?.();
  }

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    if (document.hidden || this.paused) { this.last = now; return; }
    this.pace(now - this.last);
    const dt = clampDt((now - this.last) / 1000);
    this.last = now;
    this.step(dt); this.render();
  };

  private render() {
    this.fit();
    if (this.packed) { this.packed = false; return; } // the scene has already packed up (set, lens, actor): its last picture stays up for this one frame
    look(this.camera, !!this.seq || !!this.dialogue || !!this.momentDone); this.r.render(this.scene, this.camera);
  }

  /** A story sound; never from a disposed game. */
  /** Tired: bent over, hands toward the knees when standing (a lean while walking), breathing hard (a soft sound and a
   *  heave); the stamina bar shows while it drains or refills and fades out once full. */
  private tiredPose(dt: number, ride: boolean, speed: number) {
    const s = this.stamina, root = this.pc.root, tired = s.tired && !ride;
    root.rotation.order = "YXZ";
    if (this.pc.setTired) this.pc.setTired(tired); // the keyframed tired clips (bent over, heaving; a slumped walk)
    else { const lean = tired ? (speed < 0.3 ? 0.45 : 0.16) : 0; root.rotation.x += (-lean - root.rotation.x) * (1 - Math.exp(-dt * 6)); } // (the stand-in figure: a lean)
    if (tired) { if ((this.breathT -= dt) <= 0) { this.breathT = 1.2; this.cue("breath"); } } else this.breathT = 0; // a breath with each heave
    this.staminaHold = !ride && s.v < 0.999 ? 0.7 : this.staminaHold - dt;
    const show = this.staminaHold > 0 ? { value: Math.round(s.v * 100), tired: s.tired } : null, key = show ? `${show.value}${show.tired}` : "";
    if (key !== this.staminaKey) { this.staminaKey = key; store.set({ stamina: show }); }
  }
  /** Where the player looks: the way the camera does, as far as a neck turns; straight ahead at a run or in a talk. */
  private glance(off: boolean) {
    const d = angleDiff(this.yaw, this.player.rotation.y);
    return off || this.vel.length() > 3.2 || Math.abs(d) > 1.9 ? undefined : { yaw: THREE.MathUtils.clamp(d, -1, 1), pitch: THREE.MathUtils.clamp((0.16 - this.pitch) * 0.6, -0.3, 0.3) };
  }
  private cue(name: SfxName, gain?: number) { if (!this.disposed) this.sound?.cue(name, gain); }
  /** A dialogue line's sound: its recording (Soundscape), or else the yeti's hoo, a blip as a conversation opens, a tick per line after. */
  private lineCue(line: DialogueLine | null, first: boolean) { if (line && !spoken(line.text)) this.cue(line.who === "Yeti" ? "hoo" : first ? "blip" : "tick"); }

  // E key or the Talk button: start the nearest conversation, or advance the open one
  interact() {
    if (this.dialogue) {
      const line = this.dialogue.next();
      store.set({ dialogue: line, last: this.dialogue.isLast() });
      this.lineCue(line, false); this.direct(line);
      if (!line) this.finish();
    } else if (this.pending) {
      const it = this.pending;
      if (this.chapter.onInteract?.(it.id, this.api) === true) return;
      void this.open(it.dialogue ?? [], it.completes);
    }
  }

  // what a chapter's onInteract can do; moment/sequence are filled in by the cinematic layer
  private api: ChapterApi = {
    complete: (id) => this.complete(id),
    moment: (m) => this.showMoment(m),
    sequence: (s) => this.playSequence(s),
    thought: (text) => { if (this.disposed) return; this.thoughtT = 4.5; store.set({ thought: text }); },
    dialogue: (lines) => (this.disposed ? Promise.resolve() : this.open(lines)),
    setTime: (name, over) => { if (!this.disposed) { this.held = true; this.applyTime(name, over); } }, // a story change of light; the player's pick is kept
    restoreTime: (p) => { if (this.disposed) return; this.held = false; if (p !== undefined) this.clock = p; if (this.chapter.day && this.autoTime) this.lamps = -1, this.runDay(0); else this.applyTime(this.baseTime ?? this.chapter.time); },
    placePlayer: (x, z, yaw) => {
      if (this.disposed) return;
      const p = this.player.position;
      p.set(x, 0, z); p.y = this.chapter.groundY?.(x, z) ?? this.chapter.spawn.y;
      this.vel.set(0, 0, 0);
      if (yaw !== undefined) { this.yaw = yaw; this.player.rotation.y = yaw; }
      const { pos, look } = followCamera(p, this.yaw, this.pitch, this.dist);
      const gy = this.chapter.groundY?.(pos.x, pos.z); // above a hillside behind, as in step()
      if (gy !== undefined && pos.y < gy + 0.6) pos.y = gy + 0.6;
      this.camera.position.copy(pos); this.camLook.copy(look); this.camera.lookAt(look);
    },
    setMeter: (m) => { if (!this.disposed) store.set({ meter: m }); },
    miniGame: (kind = "jumper") => {
      if (this.disposed) return Promise.resolve(false);
      this.endMiniGame(false);
      this.miniWon = false;
      return new Promise((res) => { this.miniDone = res; store.set({ miniGame: true, miniKind: kind, prompt: null }); });
    },
    toast: (text) => { if (this.disposed) return; this.toastT = 3; store.set({ toast: text }); },
    setObjective: (text, optional = null) => { if (!this.disposed) store.set({ objective: text, optional }); },
    snapshot: () => { // drawn now and read back at once (the buffer is still there), shrunk to a 400 x 300 JPEG
      if (this.disposed) return null;
      try {
        this.render(); const src = this.r.renderer.domElement, cv = document.createElement("canvas"); cv.width = 400; cv.height = 300;
        const c = cv.getContext("2d"); if (!c) return null;
        const sw = Math.min(src.width, (src.height * 4) / 3), sh = (sw * 3) / 4; // the middle 4:3 of the frame
        c.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, 400, 300);
        return cv.toDataURL("image/jpeg", 0.82);
      } catch { return null; }
    },
    sfx: (name, gain) => this.cue(name, gain),
    gauge: (g) => { const now = performance.now(); if (this.disposed || (g && now - this.gaugeAt < 100)) return; this.gaugeAt = g ? now : 0; store.set({ gauge: g }); }, // (ten times a second reads as smooth: each one redraws the HUD)
    wanted: (stars, searching) => { if (this.disposed) return; const w = stars > 0 ? { stars, searching } : null, o = store.get().wanted; if (w?.stars !== o?.stars || w?.searching !== o?.searching) store.set({ wanted: w }); },
  };

  /** The touch Brake button (held) and Horn button. */
  brake(on: boolean) { this.input?.setBrake(on); }
  run(on: boolean) { this.input?.setRun(on); }
  horn() { this.input?.honk(); }
  camToggle() { this.input?.toggleCam(); }
  hop() { this.input?.hop(); }
  jab() { this.input?.jab(); }
  /** A car at speed knocks over a chapter NPC it touches (the pose knockdown on every device; no injury, they get up). */
  private carHit(ride: DriveView) {
    for (const n of this.npcs) {
      if (n.spec.noHit || !n.c.root.visible || Math.hypot(n.c.root.position.x - ride.seat.x, n.c.root.position.z - ride.seat.z) > CAR_HIT_R) continue;
      reactNpc(n.rx, { kind: "knockdown", from: ride.seat });
    }
  }
  private punch(p: THREE.Vector3) {
    const yaw = this.player.rotation.y;
    for (const n of this.npcs) {
      if (n.spec.noHit || !n.c.root.visible || !inPunchCone(p.x, p.z, yaw, n.c.root.position.x, n.c.root.position.z)) continue;
      if (reactNpc(n.rx, { kind: "stagger", from: p }) && !store.get().thought) { this.thoughtT = 2; store.set({ thought: HIT_LINES[(Math.random() * HIT_LINES.length) | 0] }); }
    }
    for (const f of this.chapter.fighters?.() ?? []) { // people who may answer (Ch.8): a hit can turn them angry
      if (f.down || !inPunchCone(p.x, p.z, yaw, f.x, f.z)) continue;
      let e = this.brawl.get(f.id); if (!e) this.brawl.set(f.id, e = { b: new Brawler({ feisty: f.feisty, cop: f.cop, rand: Math.random }), home: [f.x, f.z], ret: false, told: false });
      if (e.b.hit(this.t)) { e.home = [f.x, f.z]; e.ret = false; if (!e.told) { e.told = true; this.api.toast(f.cop ? "The officer is fighting back!" : "He's fighting back!"); } }
    }
  }
  /** One step of every angry fighter: face you, walk in (not an officer, the chapter moves him), swing; what lands is applied by hitPlayer. Calm: walk home, then hand back to the chapter. */
  private fightStep(dt: number, p: THREE.Vector3, off: boolean) {
    for (const f of this.chapter.fighters?.() ?? []) {
      const e = this.brawl.get(f.id); if (!e) continue;
      const dx = p.x - f.x, dz = p.z - f.z, dist = Math.hypot(dx, dz) || 1e-3;
      if (e.b.angry && (f.down || off)) { e.b.calm(); e.ret = !f.cop; }
      if (e.b.angry) {
        f.fight = true; f.yaw = Math.atan2(-dx, -dz);
        const step = f.cop || dist <= 1 ? 0 : Math.min(dist - 1, FIGHT.speed * dt); f.x += (dx / dist) * step; f.z += (dz / dist) * step; f.speed = step / dt || 0;
        const r = e.b.step(dt, this.t, dist, true);
        f.punch = e.b.swing >= 0 ? punchPose(e.b.swing, e.b.side) : undefined;
        if (r.land) this.hitPlayer(f, r.land, dx / dist, dz / dist);
        if (r.calmed) { e.ret = !f.cop; e.told = false; }
      } else if (e.ret) { // calm: back to where it was, then the chapter's own walk takes over
        f.punch = undefined; const hx = e.home[0] - f.x, hz = e.home[1] - f.z, hd = Math.hypot(hx, hz);
        if (f.down || hd < 0.3) { e.ret = false; f.fight = false; f.speed = 0; }
        else { const step = Math.min(hd, 2.2 * dt); f.x += (hx / hd) * step; f.z += (hz / hd) * step; f.yaw = Math.atan2(-hx, -hz); f.speed = 2.2; }
      } else if (f.fight) { f.fight = false; f.punch = undefined; f.speed = 0; e.told = false; }
    }
  }
  /** A blow lands on you: a step back, a flinch, some stamina; a tackle puts you on the ground for about a second. Never while a story beat has the screen. */
  private hitPlayer(f: { x: number; z: number; id: string }, kind: Strike, dirX: number, dirZ: number) {
    if (this.disposed || this.ride || this.seq || this.momentDone || this.miniDone || this.dialogue || this.tackle.active) return;
    this.shove.set(dirX, 0, dirZ).multiplyScalar(FIGHT.push);
    this.stamina.hit(kind === "tackle" ? FIGHT.tackleStamina : FIGHT.stamina);
    this.hurtT = FIGHT.lock;
    if (kind === "tackle") this.tackle.start("knockdown", dirX, dirZ);
    this.cue("thunk", 0.5);
    this.chapter.onFightHit?.(kind, f as never);
  }

  /** The full map (a chapter with a minimap): the game pauses under it. */
  openMap() { if (this.disposed || !this.chapter.minimap || store.get().map || this.seq || this.momentDone) return; this.pause(); store.set({ map: true, prompt: null }); }
  closeMap() { if (!store.get().map) return; store.set({ map: false }); if (!this.disposed) this.resume(); }
  /** What the full map shows now: the chapter's map, you (or your car), the objective's spot. */
  mapView() {
    const p = this.player.position, t = pickTarget(this.objectives, this.chapter.objectives, (x) => this.resolveTarget(x), p, (id) => this.chapter.markerTarget?.(id));
    return { spec: this.chapter.minimap!, x: p.x, z: p.z, yaw: this.player.rotation.y, target: t ? [t.x, t.z] as [number, number] : null };
  }

  /** The overlay reached the mini game's goal; the game keeps running until Quit / Esc. */
  miniGameWon() { if (this.miniDone) this.miniWon = true; }
  /** Closes the mini game overlay (Quit / Esc). Resolves true if the goal was reached in this session, unless told otherwise. */
  endMiniGame(won = this.miniWon) {
    const d = this.miniDone; this.miniDone = null;
    if (!d) return;
    if (!this.disposed) store.set({ miniGame: false });
    d(won);
  }

  private showMoment(m: Moment): Promise<void> {
    if (this.disposed) return Promise.resolve();
    this.endMoment();
    this.skippedGroup = null;
    this.cue("stinger");
    return new Promise((res) => { this.momentDone = res; store.set({ moment: m, prompt: null }); });
  }

  private playSequence(spec: SequenceSpec): Promise<void> {
    if (this.disposed || (!spec.points.length && !spec.shots?.length) || spec.duration <= 0) return Promise.resolve();
    if (spec.group && spec.group === this.skippedGroup && this.may(spec)) { spec.onFrame?.(1); spec.finish?.(this.hero); return Promise.resolve(); } // the rest of a skipped trip
    this.skippedGroup = null;
    this.endSeq();
    if (this.seqEndT !== this.t) this.cue("whoosh"); // not between chained shots
    return new Promise((res) => {
      this.seq = { spec, t: 0, done: res };
      if (this.pc) { if (unseen(spec)) this.pc.root.visible = false; else if (spec.shots) this.pc.root.visible = true; }
      if (spec.hideWorld) this.showWorld(false);
      store.set({ clip: (this.seqClip = spec.clip ?? null), cinema: true, opening: !!spec.opening, rec: spec.rec ? { title: spec.title ?? "" } : null, seqTitle: spec.rec ? null : spec.title ?? null, seqGroup: spec.group ?? null, seqSkip: spec.group ? spec.groupLabel ?? "Skip" : null, seqLocked: !this.may(spec), subtitle: null, prompt: null });
    });
  }

  /** Resolves the open moment card (the Continue button / Enter). */
  continueMoment() { this.endMoment(); }
  private may(s: SequenceSpec) { return this.opts.canSkip?.(s) ?? true; }
  /** Ends a running sequence early (Esc or a tap on the overlay), if it may be skipped. */
  skip() { if (this.seq && this.may(this.seq.spec)) { this.seq.spec.onFrame?.(1); this.endSeq(); } }
  /** "Skip trip": ends this shot and every later shot of its group (a plain skip if it has none). */
  skipGroup() { const g = this.seq?.spec.group; if (g && this.may(this.seq!.spec)) this.skippedGroup = g; this.skip(); }

  private endMoment() {
    const d = this.momentDone; this.momentDone = null;
    if (!d) return;
    if (!this.disposed) store.set({ moment: null });
    d();
  }

  private endSeq() {
    const q = this.seq; this.seq = null;
    if (!q) return;
    this.seqEndT = this.t; this.packed = true;
    if (q.spec.shots) { // the lens, the focus and the actor go back to how play has them
      q.spec.finish?.(this.hero); this.heroV = 0; this.heroTalk = false; this.heroWave = 0; this.heroPet = undefined; this.pc?.gaze?.(null); this.pc?.face?.mood("calm"); this.pc?.face?.say(null);
      this.r?.setLens?.(3, 0); this.camera.fov = 58; this.camera.updateProjectionMatrix(); this.cutNext = true; // straight to the walking camera (a film that ends on it: no cut to see)
    }
    q.done();
    // drop the letterbox only if no cutscene follows straight on: the chapter's `await` resumes first (it was queued by done())
    queueMicrotask(() => {
      if (!this.seq && !this.disposed) store.set({ cinema: false, opening: false, rec: null, seqTitle: null, seqGroup: null, seqSkip: null, subtitle: null, clip: null });
      if (this.pc && !(this.seq && unseen(this.seq.spec))) this.pc.root.visible = true; // back in shot, unless a chained hidden shot follows
      if (q.spec.hideWorld && !this.seq?.spec.hideWorld) this.showWorld(true); // the campus comes back, unless another off-map shot follows
    });
  }

  /** The world around the player for an off-map shot: the NPCs and the chapter's statics (fewer draw calls while away). */
  /** Fade to and from black: a plain layer over the picture (so it works on Lite too). */
  private setVeil(k: number, white = false) {
    if (!this.veil) { if (k <= 0 || typeof document === "undefined" || typeof this.opts.host.append !== "function") return; this.veil = document.createElement("div"); Object.assign(this.veil.style, { position: "absolute", inset: "0", background: "#000", pointerEvents: "none" }); this.opts.host.append(this.veil); }
    this.veil.style.background = white ? "#fff" : "#000"; this.veil.style.opacity = String(k); this.veil.style.display = k > 0 ? "" : "none";
  }
  private rays = new THREE.Raycaster();
  /** Nothing solid stands between two points (walls first, then the scene itself; people don't count). Used only at a cut. */
  private clear(a: THREE.Vector3, b: THREE.Vector3): boolean {
    const d = this.camDir.subVectors(b, a), len = d.length(); if (len < 0.05) return true; d.divideScalar(len); this.ray.set(a, d);
    for (const box of this.chapter.colliders ?? []) { if (box.containsPoint(b)) return false; const h = this.ray.intersectBox(box, this.hitP); if (h && h.distanceTo(a) < len) return false; }
    const solid: THREE.Object3D[] = [], skins = new Set<THREE.Object3D>([this.pc.root, ...this.npcs.map((n) => n.c.root)]);
    const walk = (o: THREE.Object3D) => { if (!o.visible || skins.has(o)) return; const m = o as THREE.Mesh; if (m.isMesh && !(o as THREE.SkinnedMesh).isSkinnedMesh && !(m.material as THREE.Material)?.transparent) solid.push(o); for (const c of o.children) walk(c); };
    walk(this.scene); this.rays.set(a, d); this.rays.near = 0.25; this.rays.far = len; this.rays.camera = this.camera;
    return this.rays.intersectObjects(solid, false).length === 0;
  }
  /** A conversation opens: who is it with? Whoever is nearest to its spot (or to where the spot says you turn to), else that place itself. */
  private meet(lines: DialogueLine[]) {
    const p = this.player.position, both = lines.some((l) => l.who !== "You"); let who: Character | null = null;
    const it = this.pending, [ax, az] = it?.faces ?? (it ? [it.position[0], it.position[2]] : [p.x, p.z]); let best = it?.faces ? 1.5 : 3.4;
    if (both) for (const n of this.npcs) { const d = Math.hypot(n.c.root.position.x - ax, n.c.root.position.z - az); if (n.c.root.visible && !n.spec.patrol && d < best) { best = d; who = n.c; } }
    if (both) for (const c of this.chapter.people?.() ?? []) { const d = Math.hypot(c.root.position.x - ax, c.root.position.z - az); if (c.root.visible && d < best) { best = d; who = c; } }
    const at = new THREE.Vector3(); if (it) at.set(ax, p.y + 1.5, az);
    this.talk = both && !who && !it && !lines.some((l) => l.shot) ? null : { who, at: both ? at : at.set(0, 0, 0), side: 1, n: -1, total: lines.length, set: null, t: 0 };
    if (!both && this.talk) this.talk.who = null;
  }
  /** Each line has its own shot, cut on the change of speaker. A set-up something stands in front of is tried from the other side, then dropped. */
  private direct(line: DialogueLine | null) {
    const k = this.talk; if (!line) { this.endTalk(); return; }
    this.pc.face?.say(line.who === "You" ? line.text : null); this.heroTalk = line.who === "You"; this.talk?.who?.face?.say(this.heroTalk ? null : line.text);
    line.shot?.on?.(); if (!k || this.ride || this.chapter.shot?.(this.player.position)) return;
    k.n++; k.t = 0;
    const me = this.hero.head(), mono = k.at.lengthSq() === 0 && !k.who, to = k.who?.headAt?.(new THREE.Vector3()) ?? k.at.clone();
    if (mono) { const f = this.player.rotation.y; to.set(me.x - Math.sin(f) * 2, me.y, me.z - Math.cos(f) * 2); }
    const mine = line.who === "You", want = mono ? "solo" : pick(k.n, k.total), kinds = [want, "over", "close"] as const;
    if (k.who && !this.npcs.find((n) => n.c === k.who)?.spec.clip) { k.who.play(mine ? "idle" : "talk"); if (mine) k.who.play("listen"); }
    if (k.n === 0 && k.who && !line.shot && !this.met.has(k.who)) { this.met.add(k.who); const spec = this.npcs.find((n) => n.c === k.who)?.spec, elder = /^namaste/i.test(line.text) || ((spec?.elder || /(male-32|female-31)/.test(spec?.url ?? "")) && this.chapter.id !== 8); k.who.greet?.(elder ? "namaste" : "wave"); if (elder) this.pc.greet?.("namaste"); }
    if (mine) k.who?.nod?.(); else if (k.n > 0) this.pc.nod?.();
    k.set = null; k.eyes = null;
    if (line.shot) { const s = line.shot, v = (p: [number, number, number]) => new THREE.Vector3(...p); k.set = { pos: v(s.cam), look: v(s.look), fov: s.fov, blur: s.blur ?? 0.4 }; k.eyes = s.at ? v(s.at) : null; return; }
    for (const kind of kinds) for (const s of k.n === 0 ? [1, -1] as const : [k.side]) {
      if (k.set) break;
      const side = (mine ? s : -s) as 1 | -1, c = coverage(kind, mine ? me : to, mine ? to : me, side, mine), g = this.chapter.groundY?.(c.pos.x, c.pos.z);
      if (g !== undefined && c.pos.y < g + 0.4) continue;
      if (this.clear(c.look, c.pos) && (kind !== "two" || this.clear(me, c.pos))) { k.set = c; k.side = s; }
    }
  }
  private met = new WeakSet<Character>(); // who has said hello already
  private endTalk() {
    const k = this.talk; this.talk = null; this.heroTalk = false; if (this.disposed) return;
    this.pc.face?.say(null); this.pc.gaze?.(null); this.r.setLens?.(3, 0);
    if (k?.who) { k.who.face?.say(null); k.who.face?.mood("calm"); k.who.gaze?.(null); const n = this.npcs.find((x) => x.c === k.who); if (!n) k.who.play("idle"); else if (!n.spec.clip) k.who.play(n.spec.motion); }
    if (k?.set) { this.cutNext = true; this.camera.fov = 58; this.camera.updateProjectionMatrix(); }
  }
  private worldHidden = false; private npcWas: boolean[] = [];
  private showWorld(visible: boolean) {
    if (this.worldHidden === !visible) return;
    this.worldHidden = !visible;
    if (!visible) { this.npcWas = this.npcs.map(({ c }) => c.root.visible); for (const { c } of this.npcs) c.root.visible = false; }
    else this.npcs.forEach(({ c }, i) => { c.root.visible = this.npcWas[i] ?? true; }); // back as they were
    this.chapter.showWorld?.(visible);
  }

  private open(lines: DialogueLine[], completes?: string): Promise<void> {
    return new Promise((res) => {
      this.dialogue = new Dialogue(lines); this.meet(lines);
      this.dlgDone = () => { if (completes) this.complete(completes); res(); };
      const line = this.dialogue.current();
      store.set({ dialogue: line, prompt: null, last: this.dialogue.isLast() });
      this.lineCue(line, true); this.direct(line);
      if (!line) this.finish();
    });
  }

  private objectiveText() {
    const opt = this.chapter.objectives.find((o) => o.optional && !this.objectives.isDone(o.id));
    const g = opt?.group ? this.chapter.objectives.filter((o) => o.group === opt.group) : null; // an optional group: counted ("Side quests: 2/8")
    return { objective: this.objectives.text(), optional: opt ? (g ? `${opt.text}: ${g.filter((o) => this.objectives.isDone(o.id)).length}/${g.length}` : opt.text) : null };
  }

  private complete(id: string) {
    if (this.disposed) return;
    const was = this.objectives.isDone(id);
    this.objectives.complete(id);
    store.set(this.objectiveText());
    if (this.objectives.allRequiredDone() && !this.completed) { this.completed = true; this.cue("flourish"); this.opts.onComplete?.(); this.input.free?.(); store.set({ complete: true }); }
    else if (!was && this.objectives.isDone(id)) this.cue("chime");
  }

  private finish() {
    const done = this.dlgDone;
    this.dialogue = null; this.dlgDone = null;
    done?.();
  }

  step(dt: number) {
    if (this.veil && !this.seq) this.setVeil(0); // a scene that ended in black lifts with the first frame of play, not over its own last picture
    this.t += dt;
    if (this.thoughtT > 0 && (this.thoughtT -= dt) <= 0) store.set({ thought: null });
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) store.set({ toast: null });
    const inp = this.input.state();
    this.yaw -= inp.lookDX * 0.005;
    this.pitch = THREE.MathUtils.clamp(this.pitch + inp.lookDY * 0.003, -0.15, 0.7);
    // free-look in a car: the same drag orbits the chase cam round it (all the way round, a little up and down); let go
    // and after 1.5 s it eases back behind
    this.lookIdle = inp.lookDX || inp.lookDY ? 0 : this.lookIdle + dt;
    this.orbit -= inp.lookDX * 0.005; this.orbit = angleDiff(this.orbit, 0);
    this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + inp.lookDY * 0.003, -0.2, 0.6);
    if (this.lookIdle > 1.5) { const k = Math.exp(-dt * 3); this.orbit *= k; this.orbitPitch *= k; }
    this.input.consumeLook();
    if (this.miniDone || this.momentDone) this.input.free?.();
    const busy = !!this.seq || !!this.momentDone || !!this.miniDone; // a sequence, moment card or mini game owns the screen: no walking, no talking
    if (inp.pause && this.seq && this.may(this.seq.spec)) { this.escHeld = 0; this.skip(); return; } // this frame keeps the rail shot: a chained cutscene starts before the next one
    if (this.seq?.spec.group && inp.held) { if ((this.escHeld += dt) >= 0.7) { this.escHeld = 0; this.skipGroup(); return; } } else this.escHeld = 0; // holding Esc: the whole trip
    if (inp.pause) { if (this.miniDone) this.endMiniGame(); else if (!this.momentDone) this.opts.onPause?.(); } // a moment card ignores Esc (the menu would open behind it)
    if ((inp.interact || (inp.punch && this.dialogue)) && !busy) this.interact(); // (a click carries a talk on too)
    if (!busy && !this.dialogue && (inp.map || (inp.manual && !this.ride))) { this.openMap(); if (store.get().map) return; } // Tab, or M on foot (M is the gearbox in a car)
    // a vehicle (Ch.8's car): the chapter steps it; while it returns a view the player rides it, hidden, and the camera chases it
    const still = busy || !!this.dialogue;
    const ride = this.chapter.drive?.(dt, still ? STILL : { throttle: inp.move.y, steer: inp.move.x, brake: inp.brake, horn: inp.horn, cam: inp.cam, shiftUp: inp.shiftUp, shiftDown: inp.shiftDown, manual: inp.manual, touch: TOUCH() }, this.api) ?? null;
    if (!!ride !== !!this.ride) store.set({ driving: !!ride && !ride.sit, scooter: !!ride?.scooter, ...(ride ? {} : { gauge: null }) });
    const calm = CALM; // motion switched off: the camera keeps still
    const fov = ride?.fov ?? 58 + (calm ? 0 : 7 * this.camK); // wider at speed, in a car and on foot
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 4); this.camera.updateProjectionMatrix(); }
    this.ride = ride;
    if (ride && !ride.sit && Math.abs(ride.speed) > CAR_HIT_SPEED) this.carHit(ride);
    if (ride && this.pc) this.pc.root.visible = false;
    else if (!ride && this.wasRiding && this.pc) this.pc.root.visible = true;
    this.wasRiding = !!ride;

    // movement is relative to the camera, and frozen while someone is talking
    const talking = !!this.dialogue || busy;
    const fw = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), rt = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const fell = this.tackle.phase === "fall" || this.tackle.phase === "down"; // tackled: down for ~1.2 s
    const want = talking || ride || fell ? new THREE.Vector3() : fw.multiplyScalar(inp.move.y).add(rt.multiplyScalar(inp.move.x));
    if (want.lengthSq() > 1) want.normalize();
    // Shift runs while there's stamina; empty, you're tired: a heavier, slower walk until it's back over 30 %
    const running = this.stamina.step(dt, inp.run && !talking && !ride, want.lengthSq() > 0.01, this.chapter.staminaDrain ?? 1);
    want.multiplyScalar(WALK_V * this.stamina.speed(running));
    const v0 = this.vel.length(); accelerate(this.vel, want.x, want.z, dt, this.jump.air);
    const p = this.player.position, b = this.chapter.bounds, x0 = p.x, z0 = p.z;
    if (ride) { p.x = ride.seat.x; p.z = ride.seat.z; this.player.rotation.y = ride.yaw; this.vel.set(0, 0, 0); }
    else p.addScaledVector(this.vel, dt);
    const slid = () => { // stopped by a wall: the legs stop too, or slide along it
      const mx = (p.x - x0) / dt, mz = (p.z - z0) / dt; if (Math.hypot(mx, mz) < this.vel.length() - 0.05) this.vel.set(mx, 0, mz);
    };
    const acting = !!this.seq?.spec.shots; // in a film the actor goes where the scene puts them
    if (!ride && dt > 0 && !acting) {
      const k = { x: p.x, z: p.z }; if (this.chapter.colliders?.length) pushOut(p, this.chapter.colliders, BODY_R);
      p.x = THREE.MathUtils.clamp(p.x, b.minX, b.maxX); p.z = THREE.MathUtils.clamp(p.z, b.minZ, b.maxZ);
      if (p.x !== k.x || p.z !== k.z) slid();
    }
    if (!ride) p.addScaledVector(this.shove, dt); // pushed back a step by a blow, fading
    this.shove.multiplyScalar(Math.exp(-dt * 8));
    { const tp = this.tackle.step(dt); p.x += tp.dx - this.tk.dx; p.z += tp.dz - this.tk.dz; this.tk = tp; }
    if (!acting) {
      p.x = THREE.MathUtils.clamp(p.x, b.minX, b.maxX); p.z = THREE.MathUtils.clamp(p.z, b.minZ, b.maxZ);
      if (this.chapter.colliders?.length) pushOut(p, this.chapter.colliders, BODY_R); // walls block the body too, not just the camera
      this.chapter.constrain?.(p);
    }
    // jump: Space / the touch button, on foot and free to move (never while driving, sitting, talking, in a cutscene or a mini game)
    if (talking || ride || fell) this.jump.cancel();
    else if (inp.jump && !this.jump.air && this.stamina.spend(JUMP_COST)) this.jump.start();
    if (this.jump.step(dt)) { this.cue("thunk", 0.25); this.landing.hit(); }
    const ground = (acting ? this.heroY : null) ?? this.chapter.groundY?.(p.x, p.z) ?? this.chapter.spawn.y, dg = ground - this.groundY; this.groundY = ground;
    if (Math.abs(dg) < 0.5 && Math.abs(dg) > Math.hypot(p.x - x0, p.z - z0) + 0.02) this.stepUp -= dg; // a step or a kerb is climbed, not teleported; a slope is followed exactly
    this.stepUp *= Math.exp(-dt * 18); if (Math.abs(this.stepUp) < 1e-4) this.stepUp = 0;
    p.y = ground + this.stepUp + this.jump.y;
    // punch: F / a click / the touch button; a short cone in front staggers whoever stands there (nobody is hurt)
    // the hit lands when the fist is fully out (PUNCH_HIT_AT into the 0.45 s jab/cross); a cue and the cooldown start on the press
    this.punchCd -= dt;
    if (inp.punch && !talking && !ride && !fell && this.punchCd <= 0) { this.punchCd = PUNCH_COOLDOWN; this.puncher.start(); this.cue("tick"); }
    if (talking || ride) this.puncher.t = -1;
    if (this.puncher.step(dt)) this.punch(p);
    this.fightStep(dt, p, talking || !!ride);
    this.hurtT -= dt;
    this.pc.pose?.({ punch: this.puncher.pose(), jump: this.jumpK, hurt: this.hurtT > 0 || fell ? 1 : 0, crouch: this.landing.step(dt) * 7, look: this.glance(talking || !!ride), pet: this.heroPet, wave: this.heroWave > 0 ? { blend: this.heroWave, t: this.t, kind: this.heroHello } : undefined });
    this.jumpK += (Math.min(1, this.jump.y / 0.5) - this.jumpK) * (1 - Math.exp(-dt * 30)); // tucked at the top, feet down in time to land
    const speed = this.vel.length();
    let yawRate = 0;
    if (speed > 0.15 && !ride) {
      const d = turn(this.player.rotation.y, Math.atan2(-this.vel.x, -this.vel.z), speed, dt);
      this.player.rotation.y += d; yawRate = dt > 0 ? d / dt : 0;
    }
    { // the body's weight: into a turn, forward as you push off, back as you brake
      const k = 1 - Math.exp(-dt * 7), push = dt > 0 && !this.jump.air ? THREE.MathUtils.clamp((speed - v0) / dt * 0.008, -0.07, 0.07) : 0, r = this.pc.root;
      this.lean += (bank(yawRate, speed) - this.lean) * k; this.pitchK += (push - this.pitchK) * k; this.camK += ((ride ? 0 : sprintK(speed)) - this.camK) * (1 - Math.exp(-dt * 3));
      r.rotation.order = "YXZ"; r.rotation.z = this.lean; if (this.pc.setTired) r.rotation.x = -this.pitchK;
      if (!ride && !talking) this.yaw += recentre(this.yaw, this.player.rotation.y, speed, this.lookIdle, dt);
    }
    if (this.dialogue && this.talk) { // the two of them look at each other, and turn to each other
      const k = this.talk, to = k.eyes ?? k.who?.headAt?.(this.head) ?? (k.at.lengthSq() ? this.head.copy(k.at) : null); // (a line that says where he looks wins over whoever stands nearest)
      if (to) { this.hero.face(Math.atan2(p.x - to.x, p.z - to.z), dt); this.pc.gaze?.(k.eyes ?? to); k.who?.gaze?.(k.eyes ?? this.hero.head()); }
      const c = k.who; if (c && !this.npcs.find((n) => n.c === c)?.spec.clip) { // on their feet: they turn to you as well (seated, only the head)
        if (this.turned?.c !== c) { if (this.turned) this.turned.c.root.rotation.y = this.turned.home; this.turned = { c, home: c.root.rotation.y }; }
        const r = c.root; r.rotation.y += angleDiff(Math.atan2(r.position.x - p.x, r.position.z - p.z), r.rotation.y) * (1 - Math.exp(-dt * 5));
      }
    } else if (this.turned) { // and back to what they were at (a film places people itself)
      const { c, home } = this.turned, d = angleDiff(home, c.root.rotation.y); if (this.seq || Math.abs(d) < 0.01) this.turned = null; else c.root.rotation.y += d * (1 - Math.exp(-dt * 3));
    }
    const v = acting ? this.heroV : speed; if (this.heroTalk && v < 0.25 && !this.stamina.tired) this.pc.play("talk"); else this.pc.setMotion(v);
    this.pc.update(dt);
    this.tiredPose(dt, !!ride, speed);
    if (this.tk.tilt > 0) { this.pc.root.rotation.order = "YXZ"; this.pc.root.rotation.x = this.tk.tilt; } // tackled: on your back, then up
    const sq = this.seq, said = store.get().dialogue ?? store.get().subtitle;
    this.sound?.update(dt, { x: p.x, y: p.y, z: p.z, speed: acting ? this.heroV : busy || this.dialogue ? 0 : speed, feet: this.pc.feet?.() ?? null, talking: !!this.dialogue || !!store.get().subtitle, line: said?.text ?? null, engine: ride && !ride.sit && !ride.scooter ? ride.speed : null, rpm: ride?.rpm, load: ride?.load, screech: ride?.screech ?? 0, siren: this.chapter.siren?.() ?? 0, seq: sq ? { amb: sq.spec.ambience, score: sq.spec.score, t: sq.t, t01: Math.min(1, sq.t / sq.spec.duration) } : null });
    if (!sq && !this.dialogue) this.runDay(dt); // (a cutscene or a talk keeps its light)
    this.chapter.update?.(this.t, dt, p); wearBag(this.pc.root, this.bag === "auto" ? !!this.chapter.bag?.(p.x, p.z) : this.bag === "on");
    // a screen in the world playing the real vlog: its clip loads while the chapter asks for it (the player is near), unless
    // a cutscene (its own clip), a card or a mini game has the screen
    if (sq) this.ambClip = null;
    else {
      const amb = this.momentDone || this.miniDone ? null : this.chapter.ambientClip?.(p) ?? null;
      if (amb !== this.ambClip) { this.ambClip = amb; store.set({ clip: amb }); }
    }

    for (const n of this.npcs) {
      const { c, spec, rx, av } = n;
      // the player is a solid circle: walkers slow and step around you; a bump pushes them out (you are never blocked) and they lean aside
      const patrol = !!spec.patrol, busy = rx.rx.active || talking || !c.root.visible || !!ride;
      const hx = 0; let hz = -1, bx = spec.position[0], bz = c.root.position.z;
      if (patrol) { const w = n.ph; hz = Math.sign(Math.cos(w)) || 1; bz = spec.position[2] + Math.sin(w) * spec.patrol!.range; }
      const av2 = avoidPlayer(av, bx, bz, hx, hz, p.x, p.z, dt, { still: !patrol, busy });
      if (patrol) {
        n.ph += dt * 0.18 * av2.slow;
        const w = n.ph;
        c.root.position.x = spec.position[0] + av.ox;
        c.root.position.z = spec.position[2] + Math.sin(w) * spec.patrol!.range + av.oz;
        c.root.rotation.y = Math.cos(w) > 0 ? Math.PI : 0;
      }
      if (av2.bump && reactNpc(rx, { kind: "sidestep", from: p }) && !store.get().thought) { this.thoughtT = 2; store.set({ thought: EXCUSE_LINES[(Math.random() * EXCUSE_LINES.length) | 0] }); }
      stepReactable(rx, dt);
      const lx = p.x - c.root.position.x, lz = p.z - c.root.position.z, near = Math.hypot(lx, lz), at = angleDiff(Math.atan2(-lx, -lz), c.root.rotation.y);
      c.pose?.({ hurt: rx.rx.active ? 1 : 0, look: near < 4.5 && near > 0.3 && Math.abs(at) < 1.5 && !ride && !spec.clip ? { yaw: THREE.MathUtils.clamp(at, -1, 1), pitch: 0 } : undefined }); // people notice you
      c.update(dt);
    }
    this.feet?.set([this.pc.root, ...this.npcs.map((n) => n.c.root)], this.chapter.groundY);

    // the nearest interactable in reach sets the prompt
    if (!talking) {
      this.pending = null;
      let best = Infinity;
      for (const it of this.chapter.interactables) {
        const d = Math.hypot(p.x - it.position[0], p.z - it.position[2]);
        if (d > (it.radius ?? 2.2)) continue;
        if (it.auto) { // an inner thought: shown once, never blocks; a chapter may take it over (onInteract returns true), e.g. to start a cutscene on approach
          if (!this.fired.has(it.id)) {
            this.fired.add(it.id);
            if (this.chapter.onInteract?.(it.id, this.api) !== true) { this.thoughtT = 4.5; store.set({ thought: it.thought ?? null }); }
          }
          continue;
        }
        if (it.completes && this.objectives.isDone(it.completes)) continue; // done: no more prompt
        if (d < best) { best = d; this.pending = it; }
      }
      const prompt = this.pending?.label ?? null;
      if (prompt !== store.get().prompt) store.set({ prompt });
    }

    if (this.seq) { // rail camera; the follow camera later eases back from wherever this ends
      const q = this.seq;
      if (q.spec.shots) { // who does what comes first, then the camera looks at it
        const f0 = sampleSequence(q.spec, q.t += dt, calm, this.hero), s = q.spec.shots[f0.shot!]; this.hero.pos.copy(p);
        for (let i = (q.shot ?? -1) + 1; i <= f0.shot!; i++) q.spec.shots[i].start?.(this.hero);
        q.shot = f0.shot; s.play?.(f0.u!, dt, this.hero); q.t -= dt;
      }
      const f = sampleSequence(q.spec, (q.t += dt), calm, this.hero);
      if (f.fov !== undefined) {
        const v = fitFov(f.fov, this.camera.aspect); if (this.camera.fov !== v) { this.camera.fov = v; this.camera.updateProjectionMatrix(); }
        this.r.setLens?.(f.focus!, f.blur!); this.setVeil(f.veil!, q.spec.shots?.[f.shot!].white); this.pc.face?.say(f.line?.who === "You" ? f.line.text : null);
      }
      this.camera.position.copy(f.pos); this.camLook.copy(f.look); this.camera.lookAt(f.look);
      q.spec.onFrame?.(f.t01);
      if (f.line?.text !== store.get().subtitle?.text) store.set({ subtitle: f.line });
      if (f.t01 >= 1) { if (this.seq) this.opts.onSeen?.(this.seq.spec); this.endSeq(); }
      this.sky.followShadow(f.look); // shadows where the rail camera looks (a sequence may be far from the player)
      this.wp?.hide(); this.map?.hide();
      return;
    }
    if (this.dialogue && this.talk?.set && !ride) { // a conversation has its own shots: a cut to each, then a slow push in
      const k = this.talk, s = this.talk.set; k.t += dt;
      const u = calm ? 0 : Math.min(1, k.t / 9), c = this.camera; c.position.copy(s.pos).lerp(s.look, 0.07 * u);
      if (!calm) { c.position.x += Math.sin(this.t * 0.9) * 0.006; c.position.y += Math.sin(this.t * 1.3 + 1) * 0.005; }
      this.camLook.copy(s.look); c.lookAt(s.look); const v = fitFov(s.fov, c.aspect); if (c.fov !== v) { c.fov = v; c.updateProjectionMatrix(); }
      this.r.setLens?.(s.pos.distanceTo(s.look), s.blur); this.sky.followShadow(p); this.wp?.hide(); this.map?.hide();
      return;
    }
    const shot = ride ? null : this.chapter.shot?.(p) ?? null, cut = shot?.cut ?? -1; if (cut !== this.heldCut) { this.heldCut = cut; this.cutNext = true; } // a chapter's held camera (Ch.7's over-the-shoulder interview): eased in and out
    let { pos, look } = ride ? { pos: ride.cam.clone(), look: ride.look.clone() } : shot ? { pos: shot.pos.clone(), look: shot.look.clone() } : followCamera(p, this.yaw, this.pitch, this.dist + 0.7 * this.camK);
    if (!ride && !shot && !calm) { const s = 0.03 * this.camK; pos.y += Math.sin(this.t * 13) * s - this.landing.y * 0.8; pos.x += Math.cos(this.yaw) * Math.sin(this.t * 6.5) * s; pos.z -= Math.sin(this.yaw) * Math.sin(this.t * 6.5) * s; } // the run and the landing, felt in the camera
    if (ride) this.yaw = ride.yaw; // getting out: the follow camera starts behind the car's heading
    if (ride && (Math.abs(this.orbit) > 1e-3 || Math.abs(this.orbitPitch) > 1e-3)) ({ pos, look } = orbitView(ride, pos, look, this.orbit, this.orbitPitch));
    // one ray from the head toward the wanted camera spot: if a wall box is in the way, sit just in front of it
    let rate = 8;
    const cols = this.chapter.colliders;
    if (cols?.length && cut < 0) {
      const head = this.head.set(p.x, p.y + 1.6, p.z), dir = this.camDir.subVectors(pos, head), len = dir.length();
      if (len > 0.01) {
        this.ray.set(head, dir.divideScalar(len));
        let hit: number | null = null;
        for (const b of cols) { const h = this.ray.intersectBox(b, this.hitP); if (h) { const dd = h.distanceTo(head); if (hit === null || dd < hit) hit = dd; } }
        const nl = pullInDistance(hit, len);
        if (nl < len) { pos.copy(head).addScaledVector(dir, nl); rate = 24; }
      }
    }
    const gy = this.chapter.groundY?.(pos.x, pos.z); // never inside a hillside
    if (gy !== undefined && pos.y < gy + 0.6) pos.y = gy + 0.6;
    // in a car the camera is bolted on: the chapter's chase cam already trails the heading; smoothing the position and the
    // look point again here let the car slide about the frame at speed (it read as floating, as if there were no weight)
    if ((ride && rate < 24) || this.cutNext) { this.camera.position.copy(pos); this.camLook.copy(look); this.cutNext = false; }
    else { this.camera.position.lerp(pos, 1 - Math.exp(-dt * rate)); this.camLook.lerp(look, 1 - Math.exp(-dt * 10)); }
    this.camera.lookAt(this.camLook);
    this.sky.followShadow(p);
    if (this.wp) {
      this.camera.updateMatrixWorld();
      const target = pickTarget(this.objectives, this.chapter.objectives, (t) => this.resolveTarget(t), p, (id) => this.chapter.markerTarget?.(id));
      this.wp.update(target, p, this.camera, this.t, talking, this.markersOn);
    }
    this.map?.update(dt, p.x, p.z, this.player.rotation.y, !talking);
  }

  private resolveTarget(t: string | [number, number, number] | undefined): THREE.Vector3 | null {
    if (!t) return null;
    if (typeof t !== "string") return new THREE.Vector3(...t);
    const it = this.chapter.interactables.find((i) => i.id === t);
    return it ? new THREE.Vector3(...it.position) : null;
  }
}
