// How long a legendary takes to weaken: a test player follows it until its capture ring appears. env PIDS, LVS, N
import { readFileSync } from "node:fs";
export default async ({ ev, cdp }) => {
  await cdp("Runtime.evaluate", { expression: readFileSync(new URL("./bot.js", import.meta.url), "utf8") }); await ev("quiet()");
  for (const lv of (process.env.LVS ?? "14,24").split(",").map(Number)) for (const pid of (process.env.PIDS ?? "fire,water,grass,pebblion").split(",")) {
    const r = await ev(`const out=[];for(const k of ['bramblegore','tidehorn','boulderback','magmaw'])for(let seed=1;seed<=${process.env.N ?? 2};seed++){fresh('${pid}',seed);beginRun();S.rareK=null;empty();const keep=spawnTick;spawnTick=()=>{};
      while(S.level<${lv}){gainXp(S.need-S.xp+.01);state='levelup';botPick();}S.t=${lv}*18;S.runLen=9999;S.hp=S.maxHp;S.pendingLv=0;state='play';spawnRare(k);const en=S.enemies.find(e=>e.rare);en.x=S.x+9;en.z=S.z;const t1=S.t;let dead=false,q=0;const end=endRun;endRun=()=>{dead=true;state='over';};botMove.casual=true;botMove.noise=1;
      while(!en.weak&&S.t-t1<240&&!dead){if(q++%8===0){const dx=en.x-S.x,dz=en.z-S.z,d=Math.hypot(dx,dz)||1;botMove();if(d>5){stick.x=dx/d;stick.y=dz/d;}}update(1/30);if(state==='levelup')botPick();}
      endRun=end;spawnTick=keep;stick.on=false;out.push(dead?'dead':en.weak?Math.round(S.t-t1):'240+');}return out`);
    console.log("level", lv, pid.padEnd(9), "bramblegore tidehorn boulderback magmaw:", r.join(" "));
  }
};
