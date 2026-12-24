// node run.mjs <port> <scenario> <outdir>   env: W,H,MOBILE,URL. Opens Pocket Wilds in a clean Chrome profile and hands it to the scenario.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const [port, scenario, outArg] = process.argv.slice(2), out = resolve(outArg).replaceAll("\\", "/"), E = process.env;
mkdirSync(out, { recursive: true });
const chrome = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", ["--headless=new", "--no-first-run", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", `--remote-debugging-port=${port}`, `--user-data-dir=${out}/profile-${port}`, "--window-size=1280,720", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio", "--js-flags=--expose-gc", "about:blank"], { stdio: "ignore" });
const W = (ms) => new Promise((r) => setTimeout(r, ms));
let ws, id = 0; const wait = new Map(), errs = [];
try {
  let page; for (let i = 0; i < 80 && !page; i++) { await W(250); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"); } catch { /* starting */ } }
  if (!page) throw new Error("Chrome did not start");
  ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)?.(d); wait.delete(d.id); } else if (d.method === "Runtime.exceptionThrown") errs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") errs.push(d.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 300)); };
  const cdp = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (x) => { const r = await cdp("Runtime.evaluate", { expression: `(async()=>{${x}\n})()`, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? "eval"); return r.result?.result?.value; };
  const shot = async (n) => { const r = await cdp("Page.captureScreenshot", { format: "jpeg", quality: 85 }); if (r.result) writeFileSync(`${out}/${n}.jpg`, Buffer.from(r.result.data, "base64")); else console.log("no picture", n); };
  await cdp("Runtime.enable"); await cdp("Page.enable"); await cdp("Network.enable"); await cdp("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp("Emulation.setDeviceMetricsOverride", { width: +(E.W ?? 1280), height: +(E.H ?? 720), deviceScaleFactor: 1, mobile: !!E.MOBILE });
  if (E.MOBILE) await cdp("Emulation.setTouchEmulationEnabled", { enabled: true });
  const load = async () => { await cdp("Page.navigate", { url: E.URL ?? "http://localhost:5175/" }); for (let i = 0; i < 100; i++) { await W(150); try { if (await ev("return document.readyState==='complete'&&typeof frame==='function'")) break; } catch { /* loading */ } } await W(600); };
  // A script that never arrived (busy server) would spoil the run: load again until the game has booted.
  const open = async () => { for (let k = 0; k < 4; k++) { await load(); if (await ev("return typeof boot==='function'&&typeof initSettings==='function'&&typeof PARTNERS!=='undefined'&&typeof update==='function'")) { errs.length = 0; return; } } throw new Error("The game did not load"); };
  await open();
  await (await import(`./${scenario}.mjs`)).default({ ev, shot, W, cdp, open });
  console.log("errors:", errs.length ? [...new Set(errs)].join(" | ") : "none");
} finally { try { ws?.close(); } catch { /* gone */ } chrome.kill(); }
