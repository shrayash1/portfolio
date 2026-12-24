// =====================================================================
// Spawning: where and what appears, bosses, altars
// =====================================================================
// Where the run is held in: the fence around the world, or the ring of an arena.
const WORLD = { x: 0, z: 0, r: WORLD_R };
const bounds = () => S.arena || WORLD;
function keepIn(o, pad = 0) { const B = bounds(), dx = o.x - B.x, dz = o.z - B.z, d = Math.hypot(dx, dz), R = B.r - pad; if (d > R) { o.x = B.x + dx / d * R; o.z = B.z + dz / d * R; } }
// A point inside those bounds, between minD and maxD from the player.
function spawnPoint(minD, maxD) {
  const B = bounds();
  for (let i = 0; i < 12; i++) {
    const t = rand(0, TAU), R = rand(minD, maxD), x = S.x + Math.cos(t) * R, z = S.z + Math.sin(t) * R;
    if (Math.hypot(x - B.x, z - B.z) < B.r - 2) return [x, z];
  }
  const t = rand(0, TAU), R = Math.sqrt(Math.random()) * (B.r - 4);
  return [B.x + Math.cos(t) * R, B.z + Math.sin(t) * R];
}
// Monsters grow with the clock and your level (BAL.growth); in an arena, with the wave. Difficulty scales the result.
// 1 when you keep up with the clock, less when you have fallen behind (see growth.pace).
const behind = () => 1 - S.D.help * (1 - Math.min(1, S.level / BAL.growth.pace(S.t)));
const growHp = () => S.arena ? BAL.arena.hp(S.arena.wave) : BAL.growth.hp(S.t, S.level) * behind();
const growDmg = () => S.arena ? BAL.arena.dmg(S.arena.wave) : BAL.growth.dmg(S.t);
function spawn(kind, at) {
  const def = WILD[kind], [x, z] = at || spawnPoint(BAL.spawn.near, BAL.spawn.far), G = BAL.growth, D = S.D;
  const hp = def.hp * (def.boss ? G.boss(S.level, S.bossN) * D.bossHp * (S.arena ? BAL.arena.boss.hp : 1) : growHp() * D.hp);
  const en = { kind, def, el: def.el, x, z, kx: 0, kz: 0, hp, maxHp: hp, spd: def.spd * rand(.9, 1.1) * G.spd(S.arena ? 0 : S.t) * D.spd, dmg: def.dmg * (def.boss ? S.arena ? growDmg() * BAL.arena.boss.dmg : G.bossDmg(S.t) : growDmg()) * D.dmg, xp: Math.round(def.xp * (S.arena ? BAL.arena.xp : G.xp(S.t))),
    r: def.r, size: def.size * (def.boss ? .85 : 1), boss: def.boss, born: S.t, flash: 0, dying: 0, orbT: {}, ph: rand(0, 4), lead: Math.random(), holds: 0, ai: { m: null, t: rand(.6, 3) },
    mesh: sprite(WILD_MATS[kind][0].n, def.size, def.size, .07), shadow: shadow(def.r * 1.2) };
  en.mesh.position.set(x, 0, z); en.shadow.position.set(x, .03, z);
  S.enemies.push(en); S.alive++;
  return en;
}
function makeElite(en) {
  const E = BAL.elite, ks = Object.keys(AFFIX);
  en.elite = true; en.hp = en.maxHp *= E.hp; en.dmg *= E.dmg; en.size *= E.size; en.r *= 1.2; en.xp *= E.xp;
  en.affix = ks[Math.floor(Math.random() * ks.length)]; en.affT = 0; AFFIX[en.affix].init?.(en);
  return en;
}
function showBossBar(en) {
  S.boss = en;
  $('#bossname').innerHTML = `${en.mini ? 'Big ' : ''}${en.def.name} <span class="type" style="background:${TYPE_COLOR[en.el]}">${en.el}</span>`;
  $('#bossbar').classList.toggle('mini', !!en.mini);
  $('#bossbar').hidden = false;
}
// When a boss goes down, its bar moves to the next one still up.
function nextBossBar(gone) { const o = S.enemies.find(en => en !== gone && (en.boss || en.mini) && !en.rare && en.dying <= 0); if (o) showBossBar(o); else { S.boss = null; $('#bossbar').hidden = true; } }
function spawnBoss(kind, at) {
  const en = spawn(kind, at || spawnPoint(16, 22));
  S.bossN++;
  showBossBar(en);
  banner(`A wild ${WILD[kind].name} appeared!`, WILD[kind].hint);
  addShake(.5);
  sfx('boss');
  return en;
}
// An arena's halfway fight: one ordinary monster grown huge, with a boss's bar and simple attacks.
function spawnMini(kind, at) {
  const en = spawn(kind, at), M = BAL.arena.boss;
  en.mini = true; en.hp = en.maxHp *= M.mini; en.dmg *= 1.35; en.size *= 1.9; en.r *= 1.9; en.spd *= .8; en.xp *= 8;
  showBossBar(en); banner(`Big ${en.def.name}!`, 'Watch the ground: its attacks are marked before they land'); sfx('boss');
  return en;
}
// Bramblegore's healing pods. They sit still and count as monsters, so your moves aim at them.
function addPod(owner, x, z) {
  const o = { x, z }; keepIn(o, 2);
  const en = spawn('sprigcub', [o.x, o.z]);
  Object.assign(en, { pod: true, owner, def: POD_DEF, kind: 'pod', hp: owner.maxHp * BAL.pod.hp, maxHp: owner.maxHp * BAL.pod.hp, life: BAL.pod.secs, dmg: 0, xp: 1, r: .7, size: 1.9, spd: 0 });
  anim('leafburst', o.x, .2, o.z, 2.4, 13);
}
const POD_DEF = { name: 'Healing Pod', role: 'pod', r: .7, size: 1.9 };
// A boss altar works again a minute after its boss is defeated. Only the first win at each altar leaves a free chest.
const ALTAR_RESET = 60;
function tickAltars() {
  for (const a of S.altars) if (a.readyAt && S.t >= a.readyAt) { a.readyAt = 0; a.used = false; a.mesh.material = DECOR_MATS.altar; if (Math.hypot(a.x - S.x, a.z - S.z) < 30) popText(a.x, 3, a.z, 'Altar ready', '#ffe36e'); }
}
const nearAltar = () => S.altars.find(a => !a.used && Math.hypot(a.x - S.x, a.z - S.z) < 3.2);
function interact() {
  const a = state === 'play' && nearAltar();
  if (!a) return;
  if (a.kind !== 'boss') { openChest(a); return; }
  if (S.enemies.filter(en => en.boss && !en.rare && en.dying <= 0).length >= 2) { banner('Two bosses are already here', 'Beat one first'); return; }
  a.used = true; a.mesh.material = DECOR_MATS.altarUsed;
  const en = spawnBoss(a.boss, [a.x + 5, a.z]);
  en.altar = a; en.firstChest = !a.fought; a.fought = true;
}
// ---------- packs ----------
// Monsters arrive as packs that work together: [from second, weight, roles]. ROSTER says who plays each role in each type.
const PACKS = [
  [0, 5, ['chase']], [0, 4, ['chase', 'chase', 'chase']], [40, 3, ['flank', 'flank']], [70, 3, ['tank', 'chase', 'chase']], [95, 3, ['ranged', 'chase', 'chase']],
  [130, 3, ['leap', 'leap', 'chase']], [165, 3, ['tank', 'ranged', 'ranged']], [200, 2, ['support', 'tank', 'chase', 'chase']], [235, 2, ['burrow', 'flank']],
  [280, 3, ['leap', 'flank', 'flank']], [330, 2, ['support', 'ranged', 'ranged', 'tank', 'tank']],
];
const packCost = roles => roles.reduce((a, r) => a + BAL.spawn.cost[r], 0);
function pickPack(t) {
  const list = PACKS.filter(p => t >= p[0]); let roll = rand(0, list.reduce((a, p) => a + p[1], 0));
  return (list.find(p => (roll -= p[1]) <= 0) || list[0])[2];
}
// Which type a pack is: mostly the region's own. Smarter difficulties sometimes send the type that beats yours.
const COUNTER = { fire: ['water'], water: ['grass'], grass: ['fire'], ground: ['water', 'grass'] };
function pickEl(t, x, z) {
  const el = S.arena ? S.arena.def.el : wildsAwake() ? biomeAt(x, z).el : null, any = l => l[Math.floor(Math.random() * l.length)];
  if (Math.random() < S.D.smart * .22) return any(COUNTER[S.type]);
  if (el && Math.random() < (S.arena ? .7 : .85)) return el;
  return any(t > 100 || S.arena ? ['fire', 'water', 'grass', 'rock'] : ['fire', 'water', 'grass']);
}
// The sturdy walk in front, shooters and healers behind.
const RANK = { tank: -2, chase: 0, flank: 1, leap: 1, burrow: 0, ranged: 3, support: 4 };
function spawnPack(roles, at, el) {
  const [x, z] = at, d = Math.hypot(x - S.x, z - S.z) || 1, ox = (x - S.x) / d, oz = (z - S.z) / d;
  return roles.map((r, i) => {
    const s = (i - (roles.length - 1) / 2) * 1.6, o = { x: x + ox * RANK[r] - oz * s, z: z + oz * RANK[r] + ox * s }; keepIn(o, 1);
    const en = spawn(ROSTER[el][r], [o.x, o.z]);
    if (S.arena ? S.arena.elites > 0 && Math.random() < .5 && S.arena.elites-- : wildsAwake() && Math.random() < Math.min(BAL.spawn.eliteMax, S.t / BAL.spawn.elitePer) * S.D.elite) makeElite(en);
    return en;
  });
}
// More than half the packs come from the way you are heading, so running in a line does not shake them off.
function packPoint() {
  const B = BAL.spawn;
  for (let i = 0; i < 10; i++) {
    const a = S.moving && Math.random() < B.ahead ? Math.atan2(S.mz, S.mx) + rand(-1, 1) : rand(0, TAU), R = rand(B.near, B.far), x = S.x + Math.cos(a) * R, z = S.z + Math.sin(a) * R;
    if (Math.hypot(x, z) < WORLD_R - 3) return [x, z];
  }
  return spawnPoint(B.near, B.far);
}
// A spot in a region of this type, at least minD from you. Used for rare pets and boss altars.
function pointInType(el, minD) {
  for (let i = 0; i < 300; i++) {
    const a = rand(0, TAU), R = Math.sqrt(Math.random()) * (WORLD_R - 6), x = Math.cos(a) * R, z = Math.sin(a) * R;
    if (biomeAt(x, z).el === el && Math.hypot(x - S.x, z - S.z) >= minD) return [x, z];
  }
  return spawnPoint(minD, minD + 25);
}
function spawnTick(dt) {
  const t = S.t, B = BAL.spawn, D = S.D;
  if (S.rareK && t >= S.rareT && wildsAwake()) { spawnRare(S.rareK); S.rareK = null; }
  S.crateT -= dt;
  if (S.crateT <= 0) { S.crateT = 18; if (S.enemies.filter(en => en.obj && !en.solid).length < 60) spawnCrate(); }
  // Pressure builds for a while, then eases off so you can breathe, open chests and explore.
  const calm = S.boss?.hunter ? BAL.hunt.calm : t % (B.build + B.lull) > B.build ? B.calm : 1;
  S.budget = Math.min(30, S.budget + B.rate(t) * D.rate * calm * behind() * dt);
  if (S.alive >= D.cap) return;
  while (S.budget >= packCost(S.pack ||= pickPack(t))) {
    const at = packPoint(); S.budget -= packCost(S.pack);
    spawnPack(S.pack, at, pickEl(t, ...at)); S.pack = null;
    if (S.alive >= D.cap) break;
  }
  // Every so often a horde closes in from all sides.
  if (t >= S.nextHorde && wildsAwake() && !S.boss?.hunter) {
    S.nextHorde = t + B.horde;
    const m = Math.min(D.cap + 25 - S.alive, Math.round(B.hordeSize(t) * D.rate)), off = rand(0, TAU);
    for (let i = 0; i < m; i++) { const a = off + i / m * TAU, R = rand(20, 25), x = S.x + Math.cos(a) * R, z = S.z + Math.sin(a) * R; if (Math.hypot(x, z) < WORLD_R - 2) spawn(ROSTER[pickEl(t, x, z)].chase, [x, z]); }
    banner('A horde is closing in!', 'Keep moving');
    sfx('warn');
  }
  // On Medium and Hard, bosses also come looking for you.
  const at = D.bosses[S.hunts];
  if (at && !S.warned && t >= at - BAL.hunt.warn) { S.warned = true; banner('The ground trembles…', `A boss is on its way: ${BAL.hunt.warn} seconds`); sfx('warn'); addShake(.3); }
  if (at && t >= at) {
    S.hunts++; S.warned = false;
    if (!S.enemies.some(en => en.boss && !en.rare && en.dying <= 0)) {
      const en = spawnBoss(BOSS_ORDER[Math.floor(Math.random() * 4)]);
      en.hunter = true; en.hp = en.maxHp *= BAL.hunt.hp; en.dmg *= BAL.hunt.dmg;
    }
  }
}
