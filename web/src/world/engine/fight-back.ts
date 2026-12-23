import { PUNCH_DURATION, PUNCH_HIT_AT, type PunchSide } from "./punch";

// Fighting back (non-graphic: a shove, a swing that pushes you a step, a tackle that sits you down; nobody is hurt).
// Pure state per fighter (time and chance injected, so it is tested); game.ts runs it for a chapter's `fighters()`
// (Ch.8 only) and applies what lands. Which pedestrians are feisty is a hash of their id: no rnd() draws, layouts keep.

export const FIGHT = { odds: 5, reach: 1.3, cool: [0.9, 1.4], calmAfter: 6, calmDist: 12, hitWindow: 10, hitsToAngry: 3, secondHitChance: 1 / 3, tackleWindow: 6, stamina: 0.15, tackleStamina: 0.25, push: 6, lock: 0.4, /* flinch, s */ speed: 1.85 /* a little under your walk */ } as const;
/** Mesh2Motion models that read young: never feisty (CLAUDE.md "Young NPCs"). */
export const YOUNG_MODELS: ReadonlySet<string> = new Set(["male-05", "male-06", "male-10", "male-15", "female-08", "female-09"]);
/** FNV-1a, 32 bit. */
export function hashId(id: string): number { let h = 2166136261; for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
/** May this figure ever fight back? Not the young models, quest givers or story people, or anyone seated or working. */
export const canFight = (model: string, o: { story?: boolean; seated?: boolean } = {}) => !YOUNG_MODELS.has(model.replace(/^.*\/|\.glb$/g, "")) && !o.story && !o.seated;
/** About 1 in `odds` of the eligible are feisty, fixed by the id alone. */
export const isFeisty = (id: string, model: string, o: { story?: boolean; seated?: boolean } = {}) => canFight(model, o) && hashId(id) % FIGHT.odds === 0;

export type Strike = "punch" | "shove" | "tackle";
export interface FightStep { start?: boolean; land?: Strike; calmed?: boolean }

export class Brawler {
  angry = false; swing = -1; side: PunchSide = -1; private cool = 0; private kind: Strike = "punch"; private hits: number[] = []; private last = -Infinity; private strikes: number[] = [];
  /** feisty: angry at the first hit; cop: an officer (angry at once, shoves, tackles on a 2nd hit within 6 s). */
  constructor(readonly o: { feisty?: boolean; cop?: boolean; rand: () => number }) {}
  private cd() { return FIGHT.cool[0] + (FIGHT.cool[1] - FIGHT.cool[0]) * this.o.rand(); }
  /** The player punched this one at time `now`. True the moment it turns angry. */
  hit(now: number): boolean {
    this.last = now; this.hits = this.hits.filter((t) => now - t <= FIGHT.hitWindow); this.hits.push(now); this.strikes = this.strikes.filter((t) => now - t <= FIGHT.tackleWindow); this.strikes.push(now);
    if (this.angry) return false;
    const n = this.hits.length;
    if (this.o.cop || this.o.feisty || n >= FIGHT.hitsToAngry || (n === 2 && this.o.rand() < FIGHT.secondHitChance)) { this.angry = true; this.cool = 0.35; this.swing = -1; return true; }
    return false;
  }
  /** `dist`: to the player; `facing`: the player is in front of it. Returns what happened this frame. */
  step(dt: number, now: number, dist: number, facing: boolean): FightStep {
    if (!this.angry) return {};
    if (now - this.last > FIGHT.calmAfter || dist > FIGHT.calmDist) return { calmed: this.calm() };
    if (this.swing >= 0) {
      const before = this.swing; this.swing += dt;
      const out: FightStep = {};
      if (before < PUNCH_HIT_AT && this.swing >= PUNCH_HIT_AT && dist < FIGHT.reach && facing) out.land = this.kind;
      if (this.swing >= PUNCH_DURATION) { this.swing = -1; this.cool = this.cd(); }
      return out;
    }
    if ((this.cool -= dt) <= 0 && dist < FIGHT.reach) {
      this.kind = this.o.cop ? (this.strikes.length >= 2 ? "tackle" : "shove") : "punch";
      this.swing = 0; this.side = (this.side === 1 ? -1 : 1) as PunchSide; return { start: true };
    }
    return {};
  }
  calm() { this.angry = false; this.swing = -1; this.hits = []; this.strikes = []; return true; }
}
