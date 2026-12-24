// The paths a simulation skips: real drawing loop, real endings, real saves, real keys and fingers. env MOBILE=1 checks touch, OLD=<url> loads a save made by an older version.
import { readFileSync } from "node:fs";
export default async ({ ev, cdp, W, open, shot }) => {
  const bot = readFileSync(new URL("./bot.js", import.meta.url), "utf8"), bad = []; let n = 0;
  const ok = (name, v, info = "") => { n++; console.log((v ? "ok   " : "FAIL ") + name, v && info === "" ? "" : JSON.stringify(info)); if (!v) bad.push(name); };
  const load = async () => { await open(); await cdp("Runtime.evaluate", { expression: bot }); await ev("SET.autoFs=false;lockMouse=()=>{}"); };
  const until = async (cond, ms = 15000) => { for (let t = 0; t < ms; t += 100) { if (await ev(`return !!(${cond})`)) return true; await W(100); } return false; };
  const saved = "JSON.parse(localStorage.getItem('pocketwilds-progress'))";
  const start = (pid, o) => ev(`chosen='${pid}';RUN.mode='${o?.arena ? "arena" : "survival"}';RUN.diff='${o?.diff ?? "normal"}';RUN.arena='${o?.arena ?? "verdant"}';shopCart=new Set();beginRun();S.maxHp=S.hp=1e6;last=performance.now()`);
  const VK = { KeyW: 87, KeyA: 65, KeyS: 83, KeyD: 68, Space: 32, ShiftLeft: 16, KeyR: 82, KeyE: 69, Tab: 9, KeyC: 67 };
  const press = (type, code) => cdp("Input.dispatchKeyEvent", { type, code, key: code === "Space" ? " " : code === "Tab" ? "Tab" : code === "ShiftLeft" ? "Shift" : code.slice(3).toLowerCase(), windowsVirtualKeyCode: VK[code] });
  const tap = async (code, ms = 80) => { await press("rawKeyDown", code); await W(ms); await press("keyUp", code); await W(80); };
  const clear = "S.enemies.forEach(e=>{if(!e.obj)e.dying=.01});S.budget=-1e9;";

  if (process.env.OLD) { // a save made by really playing the old version, moved over key for key
    const nav = async (u) => { await cdp("Page.navigate", { url: u }); await W(2500); };
    await nav(process.env.OLD); await cdp("Runtime.evaluate", { expression: bot });
    const old = await ev(`SET.autoFs=false;lockMouse=()=>{};localStorage.clear();PROG.bank=140;SET.keys.dash='KeyC';SET.sens=1.4;saveSet();PROG.unlocked.push('mossaur');PROG.ready.push('gloomhog');
      for(const pid of ['fire','water','mossaur']){chosen=pid;startGame();if(screen==='shop'){$('#shopcards').children[0].click();beginRun();}let k=0;while(state!=='over'&&S.t<150){if(k++%8===0)botMove();update(1/30);if(state==='levelup'){const os=options();choose(os[0]);}}if(state!=='over'){S.hp=1;S.inv=0;hurt(9999);}}
      return {ls:Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('pocketwilds'))),bank:PROG.bank,items:Object.keys(PROG.items).length,kills:PROG.kills}`);
    console.log("old save keys", Object.keys(old.ls).join(", "), "| bank", old.bank, "| best", old.ls["pocketwilds-best"]);
    await nav(process.env.URL); await ev(`localStorage.clear();for(const [k,v] of Object.entries(${JSON.stringify(old.ls)}))localStorage.setItem(k,v)`); await load();
    const r = await ev(`renderPicks();chosen='mossaur';toTitle();return {bank:PROG.bank,items:Object.keys(PROG.items).length,kills:PROG.kills,un:PROG.unlocked,ready:PROG.ready,best:readJSON('pocketwilds-best'),dash:SET.keys.dash,sens:SET.sens,line:$('#best').textContent}`);
    ok("old bank", r.bank === old.bank, [old.bank, r.bank]); ok("old items", r.items === old.items, [old.items, r.items]); ok("old defeats", JSON.stringify(r.kills) === JSON.stringify(old.kills));
    ok("old pets", r.un.includes("mossaur") && (r.ready.includes("gloomhog")), [r.un, r.ready]); ok("old best times", JSON.stringify(r.best) === old.ls["pocketwilds-best"], r.best); ok("old settings", r.dash === "KeyC" && r.sens === 1.4, r);
    await start("fire"); await ev(clear); await W(300); await tap("KeyC"); ok("own dash key still works", await ev("return S.dashCd>0")); ok("old save plays", await ev("return state==='play'&&S.t>.2"));
  } else if (process.env.MOBILE) {
    const touch = (type, pts) => cdp("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
    const at = (sel) => ev(`const b=$('${sel}').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2,b.width,b.height]`);
    const finger = async (sel) => { const [x, y] = await at(sel); await touch("touchStart", [[x, y, 5]]); await W(60); await touch("touchEnd", []); await W(120); };
    await load(); await start("fire"); await ev(clear); await W(500);
    const p0 = await ev("return [S.x,S.z,yaw]"); await touch("touchStart", [[150, 260, 1]]); await touch("touchMove", [[190, 260, 1]]); await W(600); const p1 = await ev("return [S.x,S.z,stick.on,stick.x]"); ok("thumb stick moves", Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 1.5 && p1[2], p1);
    await touch("touchStart", [[190, 260, 1], [600, 150, 2]]); await touch("touchMove", [[190, 260, 1], [660, 150, 2]]); await W(150); ok("second thumb turns the camera while moving", Math.abs((await ev("return yaw")) - p0[2]) > .1 && (await ev("return stick.on"))); await touch("touchEnd", []); await W(150); ok("letting go stops", await ev("return !stick.on&&stick.x===0"));
    await finger("#jumpbtn"); ok("Jump button", await ev("return S.py-groundH(S.x,S.z)>.2||S.pv>0"), await ev("return [S.py,S.pv]")); await W(900);
    await finger("#dashbtn"); ok("Dash button", await ev("return S.dashCd>0")); await ev("S.ult=S.ultNeed"); await W(200); const u = await ev("return S.ults"); await finger("#ultbtn"); await W(200); ok("Ultimate button", (await ev("return S.ults")) > u || (await ev("return S.ult<S.ultNeed*.5")));
    await ev("const a=S.altars.find(a=>a.kind==='free')||S.altars.find(a=>a.kind!=='boss');S.coins=200;window.AA=a;S.x=a.x;S.z=a.z+1.2"); await W(300); ok("Open button shows", await ev("return !$('#bossbtn').hidden")); await finger("#bossbtn"); ok("opens a chest by touch", await ev("return AA.used"));
    if (await ev("return state==='levelup'")) await ev("botPick()"); await finger("#pausebtn"); ok("Pause button", await ev("return state==='pause'")); await finger("#resumebtn"); await W(300); ok("Resume button", await ev("return state==='play'"), await ev("return state"));
    await ev("S.xp=S.need;gainXp(1)"); await W(500); await finger("#choices button"); await W(300); ok("picking a card by touch", await ev("return state==='play'"), await ev("return state")); await shot("touch");
    // the Store, the item bar and the ball plate, by finger
    await ev("toTitle();PROG.bank=500;PROG.bag={ball:1,comet:1,basket:1};openSub('store')"); await W(400); await finger('#store [data-buy="ball"]'); await W(200); ok("tap buys a ball", await ev("return PROG.bag.ball===2&&PROG.bank===450"), await ev("return [PROG.bag,PROG.bank]"));
    await ev("closeSub()"); await start("fire"); await ev("spawnTick=()=>{};S.level=12;S.hp=20;S.shield=9"); await finger("#bag button"); ok("tap uses a help item", await ev("return PROG.bag.basket===0&&S.hp>20&&S.bagUsed===1"), await ev("return [PROG.bag,S.hp]"));
    await ev("spawnRare('tidehorn');window.STAY=setInterval(()=>{const e=S.enemies.find(e=>e.rare);if(e){S.x=e.x+6;S.z=e.z+3;S.hp=S.maxHp;S.inv=1}},30)"); await W(700); const b0 = await ev("return curBall(S.enemies.find(e=>e.rare))"); await finger("#capui"); ok("tap on the plate changes the ball", await ev(`return S.ball&&S.ball!=='${b0}'`), [b0, await ev("return S.ball")]); await shot("plate");
    ok("the plate stays off the clock and HP bar", await ev("const a=$('#capui').getBoundingClientRect(),b=$('#top').getBoundingClientRect(),c=$('#me').getBoundingClientRect(),hit=(p,q)=>p.left<q.right&&q.left<p.right&&p.top<q.bottom&&q.top<p.bottom;return !hit(a,b)&&!hit(a,c)"), await ev("return [$('#capui'),$('#top'),$('#me')].map(e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round)})")); await ev("clearInterval(STAY)");
  } else {
    // 1. an arena from the last wave to the results, staying on, and losing later
    await load(); await ev("localStorage.clear()"); await load(); await start("fire", { arena: "verdant" }); const b0 = await ev("return PROG.bank");
    await ev("Object.assign(S.arena,{wave:10,state:'fight',left:0,clock:0});S.enemies.filter(e=>!e.obj).forEach(e=>hitEnemy(e,1e9,'fire'));S.coins=10"); ok("win screen", await until("screen==='over'"), await ev("return screen"));
    const w = await ev(`const s=${saved};return {title:$('#overtitle').textContent,keep:!$('#keepbtn').hidden,wins:PROG.arena.verdant.wins,streak:PROG.streak.now,bank:PROG.bank,saved:s.bank,left:S.coins,mast:PROG.mastery.fire,sub:$('#oversub').textContent}`);
    ok("win counted once", w.wins === 1 && w.streak === 1 && w.keep && w.left === 0, w); ok("win paid and saved", w.bank > b0 && w.bank === w.saved, [b0, w.bank, w.saved]); await shot("win");
    await ev("$('#keepbtn').click()"); await W(300); ok("stay on: reward opens", await ev("return screen==='reward'"), await ev("return screen"));
    await ev("window.KILL=setInterval(()=>{if(state==='levelup')botPick();if(state==='play')for(const e of [...S.enemies])if(!e.obj&&e.dying<=0)hitEnemy(e,1e9,'fire')},80)");
    ok("waves 11 and 12 play", await until("S.arena.wave>=12&&S.arena.state==='fight'", 90000), await ev("return [S.arena.wave,S.arena.state,state,screen]")); await ev("clearInterval(KILL)"); if (await ev("return state==='levelup'")) await ev("botPick()");
    const c = await ev("return {bank:PROG.bank,coins:S.coins,mast:PROG.mastery.fire}"); await ev("S.inv=0;S.shield=0;S.hp=1;hurt(1e9,'fire')"); ok("later defeat ends it", await until("screen==='over'"), await ev("return [state,screen]"));
    const d = await ev(`const s=${saved};return {title:$('#overtitle').textContent,sub:$('#oversub').textContent,keep:!$('#keepbtn').hidden,wins:PROG.arena.verdant.wins,streak:PROG.streak.now,best:PROG.arena.verdant.best,bank:PROG.bank,saved:s.bank,mast:PROG.mastery.fire,ss:s.streak.now}`);
    ok("streak and win kept", d.wins === 1 && d.streak === 1 && d.ss === 1 && d.best >= 11 && !d.keep, d); ok("only new coins added", d.bank >= c.bank + c.coins && d.bank <= c.bank + c.coins * 1.25 + 400 && d.bank === d.saved, [c, d.bank, d.saved]); ok("mastery not doubled", d.mast >= w.mast && d.mast <= w.mast + 8, [w.mast, d.mast]); ok("old achievements not repeated", !w.sub.includes("Achievement") || !d.sub.includes(w.sub.split("Achievement")[1].slice(3, 25)), [w.sub, d.sub]);
    await start("fire", { arena: "ember" }); await ev("PROG.streak.now=3;S.arena.won=true"); await ev("toTitle()"); ok("quitting after a win keeps the streak", await ev("return PROG.streak.now===3")); await start("fire", { arena: "ember" }); await ev("S.arena.wave=3;S.t=60;toTitle()"); ok("quitting a losing arena ends it", await ev("return PROG.streak.now===0"), await ev("return PROG.streak"));
    // 2. recruiting: a common pet and a legendary, all the way
    for (const k of ["gloomhog", "magmaw"]) {
      await load(); await ev(`PROG.unlocked=PROG.unlocked.filter(x=>x!=='${k}');PROG.ready=['${k}'];PROG.bag={};saveProg()`); await start("fire"); await ev(`${clear}S.t=60;S.kills=50;S.level=12;S.rareK='${k}';S.rareT=.1`);
      ok(k + " appears", await until("S.enemies.some(e=>e.rare)", 8000)); await ev("const e=S.enemies.find(e=>e.rare);S.x=e.x+2;S.z=e.z;hitEnemy(e,e.maxHp*2,'fire')"); ok(k + " weakens", await until("S.enemies.some(e=>e.rare&&e.weak)", 4000), await ev("const e=S.enemies.find(e=>e.rare);return e&&[e.hp/e.maxHp,e.weak]"));
      if (k === "gloomhog") {
        await ev("const e=S.enemies.find(e=>e.rare);S.x=e.x+1;S.z=e.z"); await W(1200); ok("no ball, no catch", await ev("const e=S.enemies.find(e=>e.rare);return e.cap===0&&curBall(e)===null&&$('#capui em').textContent.includes('No pet ball')"), await ev("return $('#capui').textContent"));
        await ev("addBag('ball',2);window.R=Math.random;const e=S.enemies.find(e=>e.rare);Math.random=()=>.999;e.cap=e.capNeed;S.x=e.x+1;S.z=e.z;S.hp=S.maxHp"); ok("a ball is thrown", await until("state==='capture'", 3000)); await ev("Math.random=R"); await W(4900); await shot("broke-out");
        ok("it breaks out, one ball gone", await until("state==='play'", 6000) && await ev("const e=S.enemies.find(e=>e.rare);return !!e&&e.weak&&e.mesh.visible&&e.ring.visible&&e.tries===1&&PROG.bag.ball===1&&!isUnlocked('gloomhog')&&JSON.parse(localStorage.getItem('pocketwilds-progress')).bag.ball===1"), await ev("const e=S.enemies.find(e=>e.rare);return [state,PROG.bag,e&&e.tries]"));
        await ev("S.enemies.find(e=>e.rare).tries=9");
      } else { await ev("PROG.bag={ball:1,crown:1};saveProg()"); await W(300); ok("a Crown Ball is never thrown by itself", await ev("return curBall(S.enemies.find(e=>e.rare))==='ball'")); await tap("KeyB"); ok("B chooses it", await ev("return S.ball==='crown'"), await ev("return S.ball")); }
      await ev("for(let i=0;i<4;i++)spawnPack(['chase','chase'],[S.x+5,S.z+i],'grass')"); await ev("window.STAY=setInterval(()=>{const e=S.enemies.find(e=>e.rare);if(state==='levelup')botPick();if(e){S.x=e.x+1;S.z=e.z;S.hp=S.maxHp}},50)"); await W(1500); await shot(k + "-ring");
      ok(k + " is caught", await until("state==='capture'", 40000), await ev("const e=S.enemies.find(e=>e.rare);return [state,e&&e.cap,e&&e.capNeed]")); await ev("clearInterval(STAY)"); const crowd = await ev("const l=S.enemies.filter(e=>!e.obj&&!e.gone&&e.dying<=0);return [l.length,l.filter(e=>e.mesh.visible||e.shadow.visible).length]"); ok(k + ": the crowd steps out of the shot", crowd[0] > 0 && crowd[1] === 0, crowd); await W(4600); await shot(k + "-caught"); ok(k + ": play goes on", await until("state==='play'", 6000), await ev("return state"));
      await load(); ok(k + " kept after a reload", await ev(`return isUnlocked('${k}')&&!PROG.ready.includes('${k}')`)); await start(k); await W(700); ok(k + " is playable", await ev(`return S.pid==='${k}'&&state==='play'&&S.t>.3`));
    }
    // 2b. the Crown Ball on a healthy pet, with no ring yet
    await load(); await ev("PROG.unlocked=PROG.unlocked.filter(x=>x!=='tidehorn');PROG.ready=['tidehorn'];PROG.bag={crown:2};saveProg()"); await start("fire"); await ev(`${clear}S.t=60;S.kills=50;S.level=12;S.rareK='tidehorn';S.rareT=.1`); await until("S.enemies.some(e=>e.rare)", 8000);
    await tap("KeyB"); await ev("window.STAY=setInterval(()=>{const e=S.enemies.find(e=>e.rare);if(state==='levelup')botPick();if(e){S.x=e.x+5;S.z=e.z;S.hp=S.maxHp;S.inv=1;window.FULL=[e.hp/e.maxHp,!!e.weak,!!e.ring]}},30)");
    ok("Crown Ball: thrown at a healthy pet", await until("state==='capture'", 6000), await ev("return [state,S.ball,FULL]")); await ev("clearInterval(STAY)"); const full = await ev("return FULL"); ok("Crown Ball: caught, one ball gone", full[0] > .25 && !full[1] && await until("state==='play'", 9000) && await ev("return isUnlocked('tidehorn')&&PROG.bag.crown===1"), full);
    // 3. real keys
    await start("fire"); await ev(clear + "S.altars.concat(S.enemies.filter(e=>e.obj));const free=[...Array(400)].map(()=>[rand(-60,60),rand(-60,60)]).find(([x,z])=>!treesAt(x,z).some(q=>Math.hypot(q.x-x,q.z-z)<q.r+7)&&!S.enemies.some(e=>Math.hypot(e.x-x,e.z-z)<7));S.x=free[0];S.z=free[1]"); await W(600); await tap("KeyC"); await W(900); /* the first key ever pressed builds the sounds, a short pause */ const dir = {};
    for (const c of ["KeyW", "KeyS", "KeyA", "KeyD"]) { const a = await ev("S.vx=S.vz=0;return [S.x,S.z]"); await tap(c, 450); const b = await ev("return [S.x,S.z]"); dir[c] = [b[0] - a[0], b[1] - a[1]]; await W(250); }
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1]; ok("WASD", Object.values(dir).every((v) => Math.hypot(...v) > 1) && dot(dir.KeyW, dir.KeyS) < 0 && dot(dir.KeyA, dir.KeyD) < 0, dir);
    await press("rawKeyDown", "Space"); await W(90); ok("Space jumps", await ev("return S.py-groundH(S.x,S.z)>.1")); await press("keyUp", "Space"); await W(900); await tap("ShiftLeft"); ok("Shift dashes", await ev("return S.dashCd>0"));
    await ev("S.ult=S.ultNeed"); await tap("KeyR"); ok("R uses the ultimate", await ev("return S.ult<S.ultNeed*.5"), await ev("return [S.ult,S.ultNeed]")); await tap("Tab"); ok("Tab opens the map", await ev("return screen==='bigmap'"), await ev("return screen")); await tap("Tab"); ok("Tab closes it", await ev("return state==='play'"), await ev("return state"));
    await ev("const a=S.altars.find(a=>a.kind==='free')||S.altars.find(a=>a.kind!=='boss');S.coins=200;window.AA=a;S.x=a.x;S.z=a.z+1.2"); await W(250); await tap("KeyE"); ok("E opens a chest", await ev("return AA.used")); await W(300); if (await ev("return state==='levelup'")) await ev("botPick()");
    await ev("const a=S.altars.find(a=>a.kind==='boss');window.AA=a;S.x=a.x;S.z=a.z+1.2"); await W(250); await tap("KeyE"); ok("E calls a boss", await ev("return AA.used&&S.enemies.some(e=>e.boss)"));
    const y0 = await ev("return yaw"); for (const [type, x] of [["mousePressed", 600], ["mouseMoved", 700], ["mouseReleased", 700]]) await cdp("Input.dispatchMouseEvent", { type, x, y: 300, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 }); await W(100); ok("mouse turns the camera", Math.abs((await ev("return yaw")) - y0) > .05);
  }
  console.log(bad.length ? `FAILED ${bad.length} of ${n}: ${bad.join(", ")}` : `all ${n} checks passed`);
};
