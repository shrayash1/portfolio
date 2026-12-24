// =====================================================================
// Wild Arena: ten waves in a closed ring, one mini boss, one boss, a reward after every wave
// =====================================================================
// The rings stand far outside the meadow, so they need no terrain, trees or hills. Numbers are in BAL.arena.
const ARENA_AT = { x: 600, z: 0 };
const ARENAS = {
  verdant: { name: 'Verdant Arena', el: 'grass', c: '#4fa84a', floor: ['#5f9c4a', '#568f43', '#74b45a', '#8a6fc0'], rim: '#8fd06a', props: ['bush', 'fern', 'mushroom'], back: ['oak', 'pine', 'blossom'], haz: 'spores',
    twist: 'Spore clouds drift in and stay for a while. Healing flowers bloom between them.' },
  ember: { name: 'Ember Arena', el: 'fire', c: '#e0602a', floor: ['#8a4632', '#7c3d2c', '#a35a3c', '#ff9a3a'], rim: '#ffb04a', props: ['ashrock', 'deadgrass', 'stump'], back: ['deadtree'], haz: 'vents',
    twist: 'Vents in the floor erupt after a warning. The fire burns monsters too, so lead them across.' },
  frost: { name: 'Frost Arena', el: 'water', c: '#4a9be8', floor: ['#bfe0f2', '#b0d5ea', '#dcf1fb', '#8cc4e4'], rim: '#e8f8ff', props: ['icecrystal', 'snowbush'], back: ['snowpine'], haz: 'ice',
    twist: 'The floor is ice: you pick up speed and stop slowly. Cold gusts push everyone the same way.' },
  stone: { name: 'Stone Arena', el: 'rock', c: '#a8905a', floor: ['#a89a84', '#9b8d78', '#bcae96', '#7c7060'], rim: '#e0d2b0', props: ['ashrock', 'stump'], back: ['deadtree', 'pine'], haz: 'rocks',
    twist: 'Boulders fall and stay as cover. They block you and monsters, and a charging boss crashes into them.' },
  chaos: { name: 'Chaos Arena', el: null, c: '#9a5fd0', floor: ['#6a5a86', '#5f507a', '#7f6ea0', '#e0c050'], rim: '#f6c445', props: ['icecrystal', 'ashrock', 'mushroom', 'bush'], back: ['blossom', 'snowpine', 'deadtree', 'oak'], haz: null,
    twist: 'Every type at once, and the ground changes its trick each wave.' },
};
// How each arena opens. Verdant is always open.
const ARENA_KEY = {
  ember: { how: 'Clear wave 5 of the Verdant Arena', ok: () => arenaRec('verdant').best >= 5 }, frost: { how: 'Clear wave 5 of the Ember Arena', ok: () => arenaRec('ember').best >= 5 },
  stone: { how: 'Clear wave 5 of the Frost Arena', ok: () => arenaRec('frost').best >= 5 }, chaos: { how: 'Win any two arenas', ok: () => Object.values(PROG.arena).filter(a => a.wins).length >= 2 },
};
const arenaRec = id => PROG.arena[id] || { best: 0, wins: 0 };
function arenaOpen(id) { return !ARENA_KEY[id] || ARENA_KEY[id].ok(); }
// Each wave is a different test. packs = groups it sends until its budget runs out; budget scales BAL.arena.budget.
const WAVES = [
  { name: 'Warm-up', packs: [['chase', 'chase', 'chase']] },
  { name: 'Flankers', packs: [['flank', 'chase'], ['leap', 'chase']] },
  { name: 'Firing line', packs: [['tank', 'ranged', 'ranged'], ['chase', 'chase']] },
  { name: 'Elite patrol', packs: [['chase', 'chase', 'flank'], ['leap', 'leap']], elites: 2 },
  { name: 'The big one', packs: [['chase', 'chase', 'chase']], budget: .5, big: 'mini' },
  { name: 'Ambush', packs: [['burrow', 'chase'], ['leap', 'leap', 'flank']] },
  { name: 'Healers\' guard', packs: [['tank', 'tank', 'support'], ['ranged', 'ranged', 'support']] },
  { name: 'Champion', packs: [['flank', 'flank'], ['tank', 'ranged', 'chase']], elites: 2, champion: true, budget: .8 },
  { name: 'Stampede', packs: [['chase', 'chase', 'chase', 'chase', 'chase', 'chase'], ['flank', 'flank', 'leap']], budget: 1.35, fast: true },
  { name: 'The champion of the ring', packs: [['chase', 'chase', 'ranged']], budget: .35, big: 'boss' },
];
const waveOf = w => WAVES[(w - 1) % WAVES.length];
const EL_BOSS = { fire: 'magmaw', water: 'tidehorn', grass: 'bramblegore', rock: 'boulderback' };

// ---------- the ring itself ----------
const RING_MATS = {};
function ringMats(id) {
  if (RING_MATS[id]) return RING_MATS[id];
  const F = ARENAS[id].floor, c = draw(64, 64, x => {
    r(x, 0, 0, 64, 64, F[0]);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) r(x, i * 8, j * 8, 8, 8, F[1]);
    for (let i = 0; i < 70; i++) r(x, (i * 37) % 64, (i * 53) % 64, 1 + i % 2, 1, i % 9 ? F[2] : F[3]);
  }, { dark: false });
  return RING_MATS[id] = { floor: new THREE.MeshBasicMaterial({ map: tex(c, [18, 18]) }), rim: new THREE.MeshBasicMaterial({ color: ARENAS[id].rim }), out: new THREE.MeshBasicMaterial({ color: '#141a28', transparent: true, opacity: .38, depthWrite: false }) };
}
let RING_GEO;
function buildRing(id) {
  const D = ARENAS[id], M = ringMats(id), R = BAL.arena.r, { x, z } = ARENA_AT, flat = g => g.rotateX(-Math.PI / 2), parts = [];
  RING_GEO ||= { floor: flat(new THREE.CircleGeometry(72, 48)), rim: flat(new THREE.RingGeometry(R + .1, R + .75, 64)), out: flat(new THREE.RingGeometry(R + .75, 72, 64)) };
  for (const [k, y] of [['floor', .01], ['rim', .05], ['out', .04]]) { const m = new THREE.Mesh(RING_GEO[k], M[k]); m.position.set(x, y, z); scene.add(m); parts.push(m); }
  const put = (kind, a, d, k) => { const [w, h, cy] = DECOR_SIZE[kind], s = sprite(DECOR_MATS[kind], w * k, h * k, cy); s.position.set(x + Math.cos(a) * d, .02, z + Math.sin(a) * d); parts.push(s); };
  for (let i = 0; i < 44; i++) put(D.props[i % D.props.length], i / 44 * TAU, R + 1.6 + (i % 3) * .5, 1.35);
  for (let i = 0; i < 40; i++) put(D.back[i % D.back.length], i / 40 * TAU + .06, R + 6 + (i * 7) % 11, 1.15);
  for (const p of parts) p.userData.flat = true;
  return parts;
}
function setupArena(id) {
  const def = ARENAS[id];
  S.arena = { id, def, ...ARENA_AT, r: BAL.arena.r, wave: 0, state: 'rest', t: 3.2, clock: 0, left: 0, queue: [], elites: 0, packT: 0, hazT: 5, bloomT: 12, haz: def.haz, ice: 0, gust: null, won: false, earned: 0, biome: { name: def.name, aff: {} }, parts: buildRing(id) };
  S.x = ARENA_AT.x; S.z = ARENA_AT.z; S.bx = S.x + 1.2; S.bz = S.z + 1.6; S.py = S.camY = 0; S.rareK = null; S.biome = S.arena.biome;
  setHazard(def.haz || 'vents');
}
function dropArena() { for (const p of S.arena.parts) scene.remove(p); }

// ---------- what the floor does ----------
const spot = (minD, maxD, pad = 3) => { for (let i = 0; i < 20; i++) { const a = rand(0, TAU), d = rand(minD, maxD), x = S.x + Math.cos(a) * d, z = S.z + Math.sin(a) * d; if (Math.hypot(x - S.arena.x, z - S.arena.z) < S.arena.r - pad) return [x, z]; } return [S.arena.x + rand(-8, 8), S.arena.z + rand(-8, 8)]; };
const hazDmg = () => 7 * BAL.arena.dmg(S.arena.wave) * S.D.dmg;
const HAZARDS = {
  // Fire vents: a few at once, one of them where you are heading.
  vents: { every: 4.2, go() { for (let i = 0; i < 3; i++) { const [x, z] = i ? spot(4, 15) : soon(.9); danger(x, z, 2.5, { arm: warnTime(1.35), dmg: hazDmg(), both: 26 * growHp(), el: 'fire', fx: 'flame', linger: 1.8 }); } } },
  // Spores: slow clouds that stay. Never more than five, so there is always a way round.
  spores: { every: 5, go(A) {
    if (S.dangers.filter(Z => Z.spore).length < 5) for (let i = 0; i < 2; i++) { const [x, z] = spot(3, 15); danger(x, z, 3, { arm: warnTime(1.6), dmg: hazDmg() * .8, el: 'grass', fx: 'poisonbub', linger: 7, spore: true }); }
    if ((A.bloomT -= 5) <= 0) { A.bloomT = 15; plantBloom(spot(5, 13)); }
  } },
  // Ice: the floor itself is slippery (update.js reads A.ice); every so often a gust blows across the ring.
  ice: { every: 11, go(A) {
    const a = rand(0, TAU); A.gust = { x: Math.cos(a), z: Math.sin(a), t: 3.4, wait: 1.1 }; sfx('warn'); popText(S.x, 3, S.z, 'A gust is coming!', '#bfe6ff');
  } },
  // Falling boulders: hit whatever is under them and stay as cover.
  rocks: { every: 3.8, go() { for (let i = 0; i < 2; i++) { const [x, z] = i ? spot(4, 14, 4) : soon(1); danger(x, z, 2.1, { arm: warnTime(1.2), dmg: hazDmg() * 1.2, both: 34 * growHp(), el: 'rock', fx: 'dust', big: 2.6, shake: .15, end: () => dropStone(x, z) }); } } },
};
const HAZ_NAME = { vents: 'Fire vents', spores: 'Spore clouds', ice: 'Ice and gusts', rocks: 'Falling boulders' };
function setHazard(k) { const A = S.arena; A.haz = k; A.hazT = Math.min(A.hazT, 5); A.gust = null; A.ice = k === 'ice' ? 2.6 : 0; if (!A.ice) S.slide = null; }
function tickHazard(dt) {
  const A = S.arena, H = HAZARDS[A.haz], G = A.gust;
  if ((A.hazT -= dt) <= 0) { A.hazT = H.every * (S.D.tele + 1) / 2; H.go(A); }
  if (!G) return;
  if (G.wait > 0) { G.wait -= dt; return; }
  const push = 3.4 * dt; S.x += G.x * push; S.z += G.z * push; keepIn(S);
  for (const en of S.enemies) if (!en.obj && !en.boss) { en.x += G.x * push; en.z += G.z * push; }
  if (Math.random() < dt * 30) { const a = rand(0, TAU), d = rand(2, 14); anim('sparkle', S.x + Math.cos(a) * d - G.x * 3, rand(.4, 2.5), S.z + Math.sin(a) * d - G.z * 3, .8, 12); }
  if ((G.t -= dt) <= 0) A.gust = null;
}

// ---------- waves ----------
function startWave() {
  const A = S.arena, B = BAL.arena, w = ++A.wave, W = waveOf(w), any = l => l[Math.floor(Math.random() * l.length)];
  Object.assign(A, { state: 'fight', clock: 0, rage: false, left: B.budget(w) * (W.budget || 1) * S.D.rate, packT: .3, elites: Math.round((W.elites || 0) * S.D.elite * (w > 10 ? 1.5 : 1)), champ: W.champion, gates: Array.from({ length: Math.min(4, 1 + Math.floor(w / 3)) }, () => rand(0, TAU)) });
  if (!A.def.haz) setHazard(any(Object.keys(HAZARDS)));
  banner(`Wave ${w}: ${W.name}`, !A.def.haz ? HAZ_NAME[A.haz] : w === 1 ? A.def.twist : ''); sfx(W.big ? 'boss' : 'warn');
  const el = A.def.el || any(['fire', 'water', 'grass', 'rock']), at = gate();
  if (W.big === 'boss') spawnBoss(EL_BOSS[el], at); else if (W.big === 'mini') spawnMini(ROSTER[el][any(['chase', 'tank', 'flank'])], at);
}
const gate = () => { const A = S.arena, a = A.gates[Math.floor(Math.random() * A.gates.length)] + rand(-.3, .3), R = A.r - 1.5; return [A.x + Math.cos(a) * R, A.z + Math.sin(a) * R]; };
function tickArena(dt) {
  const A = S.arena, B = BAL.arena;
  if (A.state === 'rest') { if ((A.t -= dt) <= 0) startWave(); return; }
  if (A.state === 'clear') { if ((A.t -= dt) <= 0) A.wave === B.waves && !A.won ? arenaWon() : openReward(); return; }
  A.clock += dt; tickHazard(dt);
  if (A.left > 0 && (A.packT -= dt) <= 0 && S.alive < B.alive(A.wave)) {
    const W = waveOf(A.wave), roles = W.packs[Math.floor(Math.random() * W.packs.length)], at = gate(), el = pickEl(S.t, ...at);
    A.left -= packCost(roles); A.packT = B.gap;
    for (let i = 0; i < 4; i++) anim('dust', at[0] + rand(-1.5, 1.5), .1, at[1] + rand(-1.5, 1.5), 2.4, 12);
    const pack = spawnPack(roles, at, el);
    if (W.fast) for (const en of pack) en.spd *= 1.2;
    if (A.champ) { A.champ = false; crown(pack[0]); }
  }
  // Nobody hides from a wave: after a minute the leftovers speed up.
  if (A.clock > B.wavesTime && !A.rage) { A.rage = true; banner('They are losing patience', 'The rest of this wave is faster now'); }
  if (A.rage) for (const en of S.enemies) if (!en.obj) en.haste = S.t + .3;
  if (A.left <= 0 && S.alive === 0) clearWave();
}
// The champion: one elite with two traits. It always leaves an item.
function crown(en) {
  if (!en.elite) makeElite(en);
  en.champion = true; en.hp = en.maxHp *= 1.8; en.size *= 1.2; en.xp *= 2;
  if (en.affix !== 'swift') AFFIX.swift.init(en);
  popText(en.x, en.size + .6, en.z, 'Champion!', '#ffe36e');
}
function arenaKill(en) {
  if (en.champion) { const k = pickHeld(3); usePickup({ kind: 'held:' + k, x: en.x, z: en.z }); banner(`Champion beaten: ${HELD[k].name}`, HELD[k].desc); }
  if (en.boss) for (const o of S.enemies) if (o.pod && o.owner === en && o.dying <= 0) o.dying = .3;
}
const streakBonus = () => Math.min(BAL.arena.streakMax, (PROG.streak?.now || 0) * BAL.arena.streak);
function arenaCoins(n) { const v = Math.round(n * (1 + streakBonus()) * S.D.coin); S.coins += v; S.arena.earned += v; return v; }
function clearWave() {
  const A = S.arena, B = BAL.arena, rec = PROG.arena[A.id] ||= { best: 0, wins: 0 }, first = A.wave === 5 && rec.best < 5;
  rec.best = Math.max(rec.best, A.wave);
  const c = arenaCoins(B.coins(A.wave));
  for (const Z of S.dangers) Z.t = Math.min(Z.t, .4);
  for (const g of S.gems) g.pull = true; // every orb left on the floor flies to you
  gainXp(S.need * B.waveXp);
  A.state = 'clear'; A.t = 1.5; A.gust = null;
  banner(`Wave ${A.wave} cleared`, `+${c} coins`); sfx('win');
  if (first) { PROG.bank += B.first5; S.newUnlocks.push(...Object.keys(ARENA_KEY).filter(k => arenaOpen(k) && k !== 'chaos' && ARENA_KEY[k].how.includes(A.def.name)).map(k => ARENAS[k].name)); }
  checkAch(); saveProg();
}
function arenaWon() {
  const A = S.arena, rec = PROG.arena[A.id], s = PROG.streak, open = arenaOpen('chaos');
  A.won = true; arenaCoins(BAL.arena.clear); if (!rec.wins) arenaCoins(BAL.arena.firstWin);
  rec.wins++; (rec.diff ||= {})[S.diff] = 1; s.now++; s.best = Math.max(s.best, s.now);
  if (!open && arenaOpen('chaos')) S.newUnlocks.push(ARENAS.chaos.name);
  endRun(true);
}
// After a win you may stay for more waves. Nothing already earned can be lost.
function keepFighting() { S.banked = 0; S.newUnlocks = []; S.newAch = []; state = 'play'; showScreen(null); last = performance.now(); lockMouse(); openReward(); }

// ---------- reward after a wave ----------
const REWARDS = {
  rest: () => ({ name: 'Rest', kind: 'Recovery', c: '#4ccf5c', icon: 'berry', desc: `Heal ${Math.round(S.maxHp * BAL.arena.restHeal * S.D.heal)} HP right away.`, go: () => { heal(S.maxHp * BAL.arena.restHeal); sfx('heal'); } }),
  item: () => { const k = pickHeld(1 + S.arena.wave * .25), H = HELD[k]; return { id: k, name: H.name, kind: `${H.rar} item`, c: RAR_COLOR[H.rar], icon: 'it_' + k, desc: H.desc, go: () => usePickup({ kind: 'held:' + k, x: S.x, z: S.z }) }; },
  scroll: () => ({ name: 'Move scroll', kind: 'Training', c: TYPE_COLOR[S.type], icon: 'it_scroll', desc: 'Learn a new move, or level one up.', go: () => usePickup({ kind: 'scroll', x: S.x, z: S.z }) }),
  train: () => ({ name: 'Hard training', kind: 'Training', c: '#4a9be8', icon: 'it_candy', desc: 'Gain a full level.', go: () => gainXp(S.need / (S.xpMul || 1) / S.D.xp) }),
  charge: () => ({ name: 'Second wind', kind: 'Recovery', c: '#f08030', icon: 'it_core', desc: `${ULTS[S.type].name} is ready at once, and you heal ${Math.round(15 * S.D.heal)} HP.`, go: () => { S.ult = S.ultNeed; heal(15); sfx('ultReady'); } }),
  purse: () => ({ name: 'Coin purse', kind: 'Treasure', c: '#c8961e', icon: 'it_coin', desc: `${BAL.arena.purse(S.arena.wave)} coins for your bank.`, go: () => { S.coins += BAL.arena.purse(S.arena.wave); sfx('item'); } }),
};
function openReward() {
  const low = S.hp < S.maxHp * .6, list = [REWARDS.item(), ...(low ? [REWARDS.rest()] : [])], pool = ['item', 'scroll', 'train', 'charge', 'purse', ...(low ? [] : ['rest'])].filter(k => k !== 'scroll' || Object.keys(MOVES).some(m => MOVES[m].el === S.type && (S.moves[m]?.l || 0) < MAX_MOVE));
  while (list.length < 3) { const k = pool.splice(Math.floor(Math.random() * pool.length), 1)[0], R = REWARDS[k](); if (!list.some(o => o.name === R.name)) list.push(R); }
  state = 'levelup'; S.rewards = list;
  const A = S.arena, next = waveOf(A.wave + 1);
  $('#rewardtitle').textContent = `Wave ${A.wave} cleared`;
  $('#rewardsub').textContent = `Take one reward. Next: wave ${A.wave + 1}, ${next.name}${next.big === 'boss' ? '. A boss is waiting' : ''}.`;
  $('#rewards').innerHTML = list.map((o, i) => `<button class="choice plate" style="--c:${o.c}"><div class="head"><span class="kind">${o.kind}</span></div><img class="px prepimg" alt="" src="${SRC.sm[o.icon].toDataURL()}"><h3>${o.name}</h3><p>${o.desc}</p><span class="key">[${i + 1}]</span></button>`).join('');
  [...$('#rewards').children].forEach((b, i) => b.onclick = () => takeReward(i));
  showScreen('reward'); unlockMouse(); $('#rewards').firstChild.focus();
}
function takeReward(i) {
  const A = S.arena; A.state = 'rest'; A.t = BAL.arena.rest;
  S.rewards[i].go(); renderKit(); afterPicks();
}
