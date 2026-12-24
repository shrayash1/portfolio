// env: PIDS=a,b SEEDS=1-6 OUT=file.json   plays whole runs and appends one line per run
import { readFileSync, appendFileSync } from "node:fs";
export default async ({ ev, cdp, open }) => {
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: `(()=>{let s=4242;Math.random=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}})()` });
  await open(); await cdp("Runtime.evaluate", { expression: readFileSync(new URL("./bot.js", import.meta.url), "utf8") }); await ev("quiet();meter()");
  const E = process.env, [a, b] = E.SEEDS.split("-").map(Number);
  for (const p of E.PIDS.split(",")) for (let s = a; s <= (b ?? a); s++) { const r = await ev(`return simRun(${JSON.stringify(p)},${s},${E.OPT ?? "{}"})`); appendFileSync(E.OUT, JSON.stringify({ ...r, tag: E.TAG }) + "\n"); if (E.SHOW) console.log(JSON.stringify(r)); }
};
