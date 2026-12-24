// Same fight in any version of the game: 100 monsters around a level 28 pet at minute 8. Env THROTTLE = CPU slowdown.
import { readFileSync } from "node:fs";
export default async ({ ev, cdp, W, shot }) => {
  await cdp("Runtime.evaluate", { expression: readFileSync(new URL("./bot.js", import.meta.url), "utf8") });
  await ev(`SET.autoFs=false;lockMouse=()=>{};SET.fps=0;if(typeof RUN!=='undefined')Object.assign(RUN,{mode:'survival',diff:'normal'});chosen='${process.env.PID ?? "fire"}';
    (typeof beginRun==='function'?beginRun:newRun)();state='play';S.maxHp=S.hp=1e6;S.t=480;S.level=28;S.need=1e9;S.stage=2;
    for(const k of PARTNERS[S.pid].moves??[])S.moves&&(S.moves[k]=4);`);
  const n = await ev(`const ks=Object.keys(WILD).slice(0,6);let i=0;const t=()=>{while(S.enemies.filter(e=>!e.obj&&!e.boss).length<100&&i++<4000)spawn(ks[i%6]);};t();window.topup=setInterval(t,200);window.bi=setInterval(()=>{if(state==='levelup')botPick();if(state==='play')botMove();},150);return S.enemies.length`);
  await cdp("Emulation.setCPUThrottlingRate", { rate: +(process.env.THROTTLE ?? 1) }); await W(2500);
  await ev(`window.P={ms:[],gap:[],calls:[],tri:[],up:[]};const R=renderer.render.bind(renderer);renderer.render=(a,b)=>{R(a,b);P.calls.push(renderer.info.render.calls);P.tri.push(renderer.info.render.triangles);};
    const raf=requestAnimationFrame.bind(window);let prev=0;window.requestAnimationFrame=f=>raf(t=>{const a=performance.now();f(t);P.ms.push(performance.now()-a);if(prev)P.gap.push(t-prev);prev=t;});`);
  const h0 = (await cdp("Runtime.getHeapUsage")).result.usedSize; await W(8000); const h1 = (await cdp("Runtime.getHeapUsage")).result.usedSize;
  const r = await ev(`const q=(a,p)=>{a=[...a].sort((x,y)=>x-y);return +(a[Math.floor(a.length*p)]??0).toFixed(2)};return {n:S.enemies.length,frames:P.ms.length,fps:+(1000/(P.gap.reduce((a,b)=>a+b,0)/P.gap.length)).toFixed(1),js50:q(P.ms,.5),js95:q(P.ms,.95),gap95:q(P.gap,.95),calls:q(P.calls,.5),tri:q(P.tri,.5),nodes:document.querySelectorAll('*').length,tex:renderer.info.memory.textures,geo:renderer.info.memory.geometries}`);
  r.heapMB = [(h0 / 1048576).toFixed(0), (h1 / 1048576).toFixed(0)].join("->");
  console.log(process.env.TAG ?? "", JSON.stringify(r)); await cdp("Emulation.setCPUThrottlingRate", { rate: 1 }); await shot("perf");
};
