// A test player for Pocket Wilds. Loaded into the page by sim.mjs; plays whole runs without drawing, from a fixed seed.
window.seedRandom = s => { Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
window.quiet = () => { if (typeof PATHS !== 'undefined') pathArt = () => ({ img: { src: '', px: 1 }, frames: [{}, {}, {}, {}] }); requestAnimationFrame = () => 0; SET.popups = false; SET.dmgNums = false; SET.autoUlt = false; anim = () => {}; revealFog = () => {}; popText = () => {}; banner = () => {}; writeJSON = () => {}; lockMouse = () => {}; renderKit = () => {}; };
const PICK = { power: 7, focus: 7, area: 6, hide: 5, regen: 4, paws: 4, magnet: 2 };
window.botPick = () => { // what a sensible player takes: moves first, then damage, with some variety
  let n = 0; while (state === 'levelup' && n++ < 200) {
    if (screen === 'evolve') { const ks = Object.keys(PATHS[S.type]); choosePath(botPick.path && ks.includes(botPick.path) ? botPick.path : ks[Math.floor(Math.random() * 2)]); continue; }
    if (screen === 'reward') { const i = S.rewards.findIndex(r => r.name === 'Rest'); takeReward(i >= 0 && S.hp < S.maxHp * .55 ? i : Math.max(0, S.rewards.findIndex(r => r.kind.endsWith('item')))); continue; }
    const os = options(), low = S.hp < S.maxHp * .45, sc = o => (o.kind === 'new' ? 11 : o.kind === 'm' ? 8 : o.kind === 't' ? (PICK[o.id] ?? 6) + (low && (o.id === 'hide' || o.id === 'regen') ? 4 : 0) : 1) + Math.random() * 3;
    choose(os.map(o => [sc(o), o]).sort((a, b) => b[0] - a[0])[0][1]);
  }
};
window.botMove = () => {
  const foes = S.enemies.filter(e => !e.obj && e.dying <= 0 && Math.abs(e.x - S.x) < 16 && Math.abs(e.z - S.z) < 16), sp = S.spd;
  let goal = null, gv = 0;
  for (const g of S.gems) { const d = Math.hypot(g.x - S.x, g.z - S.z); if (d > 22) continue; const v = (g.kind === 'xp' ? 1 + g.v * .3 : g.kind === 'coin' ? 2 : g.kind === 'berry' ? (S.hp < S.maxHp * .7 ? 12 : 1) : 5) / (d + 2); if (v > gv) { gv = v; goal = g; } }
  for (const a of S.altars || []) if (!a.used && a.kind !== 'boss' && (a.kind === 'free' || S.coins >= chestPrice())) { const d = Math.hypot(a.x - S.x, a.z - S.z); if (d < 3) { interact(); break; } const v = 14 / (d + 4); if (d < 60 && v > gv) { gv = v; goal = a; } }
  const gd = goal ? Math.hypot(goal.x - S.x, goal.z - S.z) || 1 : 1;
  let best = -1e9, bx = 0, bz = 0, close = 99;
  for (let i = -1; i < 16; i++) {
    const ux = i < 0 ? 0 : Math.cos(i / 16 * TAU), uz = i < 0 ? 0 : Math.sin(i / 16 * TAU); let s = Math.random() * (botMove.noise ?? .25);
    for (const t of [.18, .5]) {
      const x = S.x + ux * sp * t, z = S.z + uz * sp * t;
      for (const e of foes) { const dx = x - e.x, dz = z - e.z, d = Math.max(.2, Math.hypot(dx, dz) - e.r - .6 - (e.freeze > 0 || e.daze > 0 ? 0 : e.spd * t * .6)); s -= (e.boss ? 5 : e.elite ? 2 : 1) * 1.6 / (d * d + .25); if (t < .2 && i < 0) close = Math.min(close, d); if (e.atk?.tele && Math.hypot(dx, dz) < 8) s -= 6; }
      for (const q of S.eshots) { const qx = q.x + q.vx * t, qz = q.z + q.vz * t, d = Math.hypot(x - qx, z - qz); if (d < 2) s -= 5 / (d + .4); }
      for (const h of S.dangers || []) if (h.shape !== 'wave' && (h.arm > 0 ? h.dmg && h.arm < (botMove.casual ? .75 : 1.4) : true) && inZone(h, x, z, .7)) s -= botMove.casual ? 4 : 7;
      const W = S.arena ? Math.hypot(x - S.arena.x, z - S.arena.z) - S.arena.r : Math.hypot(x, z) - WORLD_R; if (W > -6) s -= (W + 6) * .5;
      if (!S.arena) for (const q of treesAt(x, z)) if (!q.pond && Math.hypot(q.x - x, q.z - z) < q.r + .5) s -= 2;
    }
    if (goal && i >= 0) s += (ux * (goal.x - S.x) + uz * (goal.z - S.z)) / gd * Math.min(2.2, .5 + gv * 1.5);
    if (s > best) { best = s; bx = ux; bz = uz; }
  }
  stick.on = true; lookTouch.id = 1; yaw = Math.PI; stick.x = bx; stick.y = bz;
  for (const w of S.dangers || []) if (w.shape === 'wave' && !w.hit) { const gap = Math.hypot(S.x - w.x, S.z - w.z) - w.R; w.see ??= Math.random() < (botMove.casual ? .6 : .97); if (w.see && gap > 0 && gap < w.speed * .3) jump(); }
  if (!botMove.casual && close < .9 && S.dashCd <= 0 && (bx || bz)) { S.mx = bx; S.mz = bz; dash(); }
  if (S.ult >= S.ultNeed && (foes.filter(e => Math.hypot(e.x - S.x, e.z - S.z) < 12).length >= 8 || foes.some(e => e.boss && Math.hypot(e.x - S.x, e.z - S.z) < 14))) useUlt();
};
// Damage that counted: never more than the HP a monster had left, with the ultimate's share kept apart.
const EFF = { all: 0, ult: 0, on: false, src: {} };
window.meter = () => {
  const ue = useUlt, tu = tickUlts, wrap = f => (...a) => { const en = a[0], b = Math.max(0, en.hp); const r = f(...a); const d = Math.min(b, b - Math.max(0, en.hp)); if (d > 0 && !en.obj) { EFF.all += d; if (EFF.on) EFF.ult += d; } return r; };
  hitEnemy = wrap(hitEnemy); dotHit = wrap(dotHit);
  if (typeof strike !== 'undefined') { const hh = hurt; hurt = (d, el) => { const h = S.hp, src = new Error().stack.split('\n')[2].match(/at (?:Object\.|Array\.)?(\w+)/)?.[1] + (S.enemies.some(e => (e.boss || e.mini) && !e.rare && e.dying <= 0) ? '+boss' : ''); const r = hh(d, el); if (S.hp < h) { EFF.src[src] = (EFF.src[src] || 0) + h - S.hp; } return r; }; }
  useUlt = () => { EFF.on = true; ue(); EFF.on = false; }; tickUlts = dt => { EFF.on = true; tu(dt); EFF.on = false; };
};
const fresh = (pid, seed) => { seedRandom(seed * 7919 + 13); Object.assign(PROG, { items: {}, bank: 0, kills: {}, st: {}, fast: {}, ready: [], unlocked: [] }); if (S) S.coins = 0; chosen = pid; shopCart = new Set(); EFF.all = EFF.ult = 0; EFF.src = {}; };
window.simRun = (pid, seed, o = {}) => {
  fresh(pid, seed); if (typeof RULES !== 'undefined') { Object.assign(PROG, { arena: {}, streak: { now: 0, best: 0 }, ach: {}, mastery: {}, rec: {}, won3: {}, wonEl: {} }); if (o.daily) dailyRule = () => o.daily; } if (typeof RUN !== 'undefined') { RUN.mode = o.arena ? 'arena' : o.daily ? 'daily' : 'survival'; RUN.diff = o.diff || 'normal'; RUN.arena = o.arena; if (o.arena) arenaOpen = () => true; } botPick.path = o.path; o.before?.(); beginRun(); S.rareK = null; o.setup?.(S);
  let won = null; const end = endRun; endRun = (w, m) => { won = w ? 'win' : m ? 'max' : 'dead'; state = 'over'; };
  botMove.casual = !!o.casual; botMove.noise = o.casual ? 2.2 : .25; const every = o.casual ? 11 : 5, dt = 1 / 30, log = [], t0 = performance.now(); let k = 0, lost = 0, hp = S.hp, froz = 0, foe = 0, dl = 0, held = 0, crowd = 0, ults = 0, u0 = 0; const wv = []; let lw = 0;
  while (state !== 'over' && S.t < (o.max || 800)) {
    if (!o.free && !o.daily) S.runLen = 600; // no Time Crystals: every run is judged over the same ten minutes
    if (k++ % every === 0) botMove();
    update(dt); if (state === 'levelup') botPick();
    if (S.hp < hp) lost += hp - S.hp; hp = S.hp; if (S.ult < u0) ults++; u0 = S.ult;
    if (k % 15 === 0) { let a = 0; for (const e of S.enemies) if (!e.obj && e.dying <= 0) { foe++; a++; if (e.freeze > 0) froz++; if (e.freeze > 0 || e.daze > 0) held++; } crowd = Math.max(crowd, a); }
    if (S.t >= (log.length + 1) * 60) { log.push([S.level, Math.round((EFF.all - dl) / 60), S.kills]); dl = EFF.all; }
    if (S.arena && S.arena.wave !== lw) { lw = S.arena.wave; wv.push([Math.round(S.t), S.level, Math.round(S.hp / S.maxHp * 100)]); }
    if (o.stop?.(S)) break;
  }
  endRun = end; stick.on = false; stick.x = stick.y = 0; state = 'title';
  return { pid, seed, end: won || 'stop', t: Math.round(S.t), lv: S.level, kills: S.kills, dps: Math.round(EFF.all / S.t), ult: Math.round(EFF.ult / (EFF.all || 1) * 100), ults, lpm: Math.round(lost / S.t * 60), froz: +(froz / (foe || 1) * 100).toFixed(1), held: +(held / (foe || 1) * 100).toFixed(1), crowd, chests: S.opened, src: Object.fromEntries(Object.entries(EFF.src).map(([k, v]) => [k, Math.round(v)])), wave: S.arena?.wave, waves: S.arena && wv, arena: o.arena, coins: S.coins + PROG.bank, hits: S.hits, path: S.path?.id, bosses: S.bosses?.length, log, ms: Math.round(performance.now() - t0) };
};
const empty = () => { for (const e of S.enemies) { scene.remove(e.mesh); scene.remove(e.shadow); } S.enemies = []; for (const a of S.altars) scene.remove(a.mesh); S.altars = []; };
// One boss, nobody else, at a set level with a sensible build.
window.duel = (pid, boss, level, seed, o = {}) => {
  fresh(pid, seed); o.before?.(); beginRun(); S.rareK = null; empty(); const keep = spawnTick; spawnTick = () => {};
  S.t = level * 18; while (S.level < level) { gainXp(S.need - S.xp + .01); state = 'levelup'; botPick(); } S.hp = S.maxHp; S.pendingLv = 0; state = 'play'; const t1 = S.t; S.runLen = 9999;
  let won = null; const end = endRun; endRun = () => { won = 'dead'; state = 'over'; };
  botMove.casual = !!o.casual; botMove.noise = o.casual ? 2.2 : .25; const en = spawnBoss(boss, spawnPoint(12, 14)); let k = 0, lost = 0, hp = S.hp, held = 0, n = 0;
  while (state !== 'over' && S.t - t1 < 150 && en.dying <= 0) { if (k++ % (o.casual ? 11 : 5) === 0) botMove(); update(1 / 30); if (state === 'levelup') botPick(); if (S.hp < hp) lost += hp - S.hp; hp = S.hp; n++; if (en.freeze > 0 || en.daze > 0) held++; }
  endRun = end; spawnTick = keep; stick.on = false; stick.x = stick.y = 0; const r = { pid, boss, level, seed, end: won || (en.dying > 0 || en.hp <= 0 ? 'win' : 'timeout'), secs: Math.round(S.t - t1), lost: Math.round(lost / S.maxHp * 100), held: Math.round(held / n * 100), left: Math.round(Math.max(0, en.hp) / en.maxHp * 100) }; state = 'title'; return r;
};
// Damage per second of single moves (or a whole kit): targets stand still 4 to 8 m away, matchup neutral, no ability.
window.bench = (pid, moves, l, crowd, secs = 20) => {
  fresh(pid, 77); beginRun(); S.rareK = null; empty(); S.ab = {};
  S.moves = {}; for (const m of moves) S.moves[m] = { l, t: .1, a: 0 };
  const keep = spawnTick; spawnTick = () => {}; const hh = hurt; hurt = () => {}; const spots = [];
  for (let i = 0; i < crowd; i++) { const a = i * 2.4, R = crowd > 1 ? 4 + 4 * i / crowd : 5, e = spawn('kindlit', [Math.cos(a) * R, Math.sin(a) * R]); e.el = 'none'; e.hp = e.maxHp = 1e9; e.spd = 0; spots.push([e, e.x, e.z]); }
  let held = 0, n = 0; stick.on = false; S.dmgDone = 0; S.t = 4;
  for (let t = 0; t < secs * 30; t++) { for (const [e, x, z] of spots) { e.x = x; e.z = z; e.kx = e.kz = 0; e.hp = 1e9; n++; if (e.freeze > 0 || e.daze > 0) held++; } S.x = S.z = 0; update(1 / 30); S.pendingLv = 0; S.hp = S.maxHp; }
  spawnTick = keep; hurt = hh; const r = Math.round(S.dmgDone / secs); state = 'title'; return [r, +(held / n * 100).toFixed(0)];
};
