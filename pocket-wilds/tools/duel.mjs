import { readFileSync, appendFileSync } from "node:fs";
export default async ({ ev, cdp, open }) => {
  await cdp("Runtime.evaluate", { expression: readFileSync(new URL("./bot.js", import.meta.url), "utf8") }); await ev("quiet();meter()");
  const E = process.env; for (const p of E.PIDS.split(",")) for (const l of (E.LV ?? "12,24").split(",")) for (const b of ["bramblegore", "boulderback", "tidehorn", "magmaw"]) for (let s = 1; s <= +(E.N ?? 3); s++) appendFileSync(E.OUT, JSON.stringify({ ...await ev(`return duel('${p}','${b}',${l},${s},${E.OPT ?? "{}"})`), tag: E.TAG }) + "\n");
};
