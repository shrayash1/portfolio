import type { Objective } from "./types";

export class Objectives {
  private doneIds = new Set<string>();
  constructor(private list: Objective[]) {}
  active(): Objective | null {
    return this.list.find((o) => !o.optional && !this.doneIds.has(o.id)) ?? null;
  }
  complete(id: string): void {
    if (this.list.some((o) => o.id === id)) this.doneIds.add(id);
  }
  /** The objective line: the active objective's text, counted if it belongs to a group ("Help the interns: 1/3"). */
  text(): string | null {
    const a = this.active();
    if (!a?.group) return a?.text ?? null;
    const g = this.list.filter((o) => o.group === a.group);
    if (g.every((o) => o.icon)) return `${a.text}: ${g.map((o) => o.icon![this.doneIds.has(o.id) ? 1 : 0]).join(" ")}`;
    return `${a.text}: ${g.filter((o) => this.doneIds.has(o.id)).length}/${g.length}`;
  }
  isDone(id: string): boolean {
    return this.doneIds.has(id);
  }
  allRequiredDone(): boolean {
    return this.list.every((o) => o.optional || this.doneIds.has(o.id));
  }
}
