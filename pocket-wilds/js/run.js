// =====================================================================
// Run state
// =====================================================================
let state = 'loading', screen = null, returnTo = null, S = null, chosen = 'fire', shake = 0, menuT = 0;
let yaw = Math.PI, pitch = .36, expectUnlock = false, lastUnlockPause = 0;
const keys = new Set();
const stick = { on: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
const lookTouch = { id: null, x: 0, y: 0 };
let dragLook = false;
const herd = [];

function clearRun() {
  if (!S) return;
  bankCoins();
  for (const list of [S.enemies, S.shots, S.gems, S.fx, S.anims]) for (const o of list) { scene.remove(o.mesh); if (o.shadow) scene.remove(o.shadow); if (o.parts) o.parts.forEach(p => scene.remove(p)); }
  for (const w of S.whips) { w.parts.forEach(p => scene.remove(p)); w.mesh.geometry.dispose(); }
  for (const en of S.enemies) { if (en.ice) scene.remove(en.ice); if (en.ring) scene.remove(en.ring); }
  $('#rarept').hidden = $('#capui').hidden = true;
  for (const b of S.blooms) scene.remove(b.mesh);
  for (const a of S.altars || []) scene.remove(a.mesh);
  for (const k in S.orbs) S.orbs[k].forEach(m => scene.remove(m));
  for (const o of [...S.zones, ...S.falls, ...S.eshots]) scene.remove(o.mesh);
  for (const en of S.enemies) if (en.atk?.tele) scene.remove(en.atk.tele);
  if (S.wave) S.wave.parts.forEach(p => scene.remove(p));
}
function newRun(pid) {
  clearRun();
  const a = PARTNERS[pid], type = a.type;
  S = {
    pid, type, a, t: 0, kills: 0, level: 1, xp: 0, need: 10, ult: 0, ultNeed: 80, stage: 0,
    hp: a.hp, maxHp: a.hp, spd: a.spd, armor: a.armor, dmg: a.dmg, cd: 1, area: 1, magnet: 3, regen: a.regen,
    x: 0, z: 0, bx: 1.2, bz: 1.6, bBack: false, bRight: false, inv: 0, pillars: [], moving: false, faceBack: false, faceRight: false, view: 'front',
    newUnlocks: [], lastSave: 0, ultWasReady: false,
    moves: { [a.move]: { l: 1, t: .5, a: 0 } }, traits: {},
    enemies: [], shots: [], gems: [], fx: [], anims: [], orbs: {}, whips: [], jets: [], cones: [], zones: [], falls: [], eshots: [], wave: null,
    patches: [], bursts: [], blooms: [], rareK: rollRare(), rareT: rand(30, 120), py: groundH(0, 0), pv: 0, camY: groundH(0, 0), dashT: 0, dashCd: 0, mx: 0, mz: 1, art: artFor(a.style), ab: ABILITIES[a.ability],
    lastHit: -9, shield: 0, lastSummon: -9, crateT: 0,
    spawnT: 0, bossN: 0, pendingLv: 0, boss: null, lastPop: 0,
    fog: (() => { const f = canvas(128), x = f.getContext('2d'); x.fillStyle = 'rgba(20,26,40,.86)'; x.fillRect(0, 0, 128, 128); return f; })(), seen: new Uint8Array(SEEN_N * SEEN_N), fogT: 0,
    runLen: RUN_LENGTH, biome: BIOMES[0], coins: 0, wetT: 0, opened: 0, nextHorde: 75, regionName: '', held: {}, dmgDone: 0, lastNum: 0, streak: 0, bestStreak: 0, lastKill: -9, rerolls: 2, skips: 2,
  };
  S.armor += S.ab.armor || 0;
  S.ab.init?.();
  if (shieldMesh) shieldMesh.visible = shellMesh.visible = false;
  yaw = Math.PI; pitch = .36; shake = 0;
  clearTimeout(bannerTimer); $('#banner').classList.remove('show');
  for (let i = 0; i < 60; i++) spawnCrate();
  for (let i = 0; i < 90; i++) spawnStone();
  // Interactables (E): boss altars call that boss; chests give an item, for wild coins unless they are the rare free kind. Each works once.
  S.altars = BOSS_ORDER.map(b => { const [x, z] = pointInType(WILD[b].el, 30); return { kind: 'boss', boss: b, x, z, used: false, mesh: sprite(DECOR_MATS.altar, 2.6, 2.6, .04) }; });
  S.altars.forEach(a => a.mesh.position.set(a.x, 0, a.z));
  for (let i = 0; i < 22; i++) { const [x, z] = spawnPoint(10, WORLD_R * 1.7); addChest(x, z, 'chest'); }
  for (let i = 0; i < 3; i++) { const [x, z] = spawnPoint(25, WORLD_R * 1.7); addChest(x, z, 'free'); }
  $('#ultname').textContent = ULTS[type].name;
  $('#ptype').textContent = cap(type);
  $('#ptype').style.background = TYPE_COLOR[type];
  setPortrait();
  const sid = partnerStatus(a); $('#pstatus').textContent = STATUS[sid].name; $('#pstatus').style.background = STATUS[sid].color;
  $('#bossbar').hidden = true;
  renderKit();
}

// ---------- effects ----------
// name is a VFX key or a styled effect from PV().
function anim(name, x, y, z, size, fps = 14, opts = {}) {
  if (S.anims.length > 160) return;
  const v = typeof name === 'string' ? VFX[name] : name, s = sprite(v.mats[0], size * v.w / v.h, size, opts.cy ?? .1);
  s.position.set(x, y, z);
  if (opts.vx || opts.vz) { s.userData.flat = true; s.position.y = y + S.py; } // moving flames fly straight, not along the ground
  S.anims.push({ mesh: s, v, t: 0, fps, loop: opts.loop || 0, follow: opts.follow, vx: opts.vx || 0, vz: opts.vz || 0 });
}
function ring(r, color, dur = .5) {
  const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9, depthWrite: false }));
  m.position.set(S.x, .15, S.z);
  scene.add(m);
  S.fx.push({ mesh: m, r, t: 0, dur });
}
const ringGeo = new THREE.RingGeometry(.9, 1, 56).rotateX(-Math.PI / 2);
const discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
function vortexCanvas() {
  const c = canvas(48), x = c.getContext('2d');
  for (let k = 0; k < 3; k++) {
    x.strokeStyle = ['#2c5aa8', '#4a8fe0', '#bfe6ff'][k]; x.lineWidth = 3 - k * .5; x.beginPath();
    for (let a = 0; a < TAU * 1.6; a += .1) { const R = 2 + a * 6.5, ang = a + k * 2.1; x.lineTo(24 + Math.cos(ang) * R, 24 + Math.sin(ang) * R); }
    x.stroke();
  }
  e(x, 24, 24, 4, 4, '#1b3a6a');
  return finish(c, { dark: false });
}
function popText(x, y, z, text, color, cls = '') {
  if (!SET.popups) return;
  const v = new THREE.Vector3(x, y, z).project(camera);
  if (v.z > 1) return;
  const el = document.createElement('span');
  el.className = 'pop ' + cls; el.textContent = text; el.style.color = color;
  el.style.left = (v.x * .5 + .5) * innerWidth + 'px'; el.style.top = (-v.y * .5 + .5) * innerHeight + 'px';
  $('#pops').appendChild(el);
  setTimeout(() => el.remove(), 750);
}
function addShake(v) { if (SET.shake) shake = Math.max(shake, v * SET.shakeAmt); }

// ---------- spawning ----------
// A point inside the fence, between minD and maxD from the player.
function spawnPoint(minD, maxD) {
  for (let i = 0; i < 12; i++) {
    const t = rand(0, TAU), R = rand(minD, maxD), x = S.x + Math.cos(t) * R, z = S.z + Math.sin(t) * R;
    if (Math.hypot(x, z) < WORLD_R - 2) return [x, z];
  }
  const t = rand(0, TAU), R = Math.sqrt(Math.random()) * (WORLD_R - 4);
  return [Math.cos(t) * R, Math.sin(t) * R];
}
// Monsters start weak and grow with time and with your level.
// Late-game moves and items multiply your damage, so monster HP has to grow faster than linearly to keep up.
const hpScale = () => .7 + S.t / 180 + (S.t / 240) ** 2 + (S.level - 1) * .04;
const dmgScale = () => .45 + Math.min(1.4, S.t / 480);
function spawn(kind, at) {
  const def = WILD[kind], [x, z] = at || spawnPoint(24, 32);
  const hpMul = def.boss ? (.6 + S.level * .1) * (1 + S.bossN * .35) : hpScale();
  const en = { kind, def, el: def.el, x, z, kx: 0, kz: 0, hp: def.hp * hpMul, maxHp: def.hp * hpMul, spd: def.spd * rand(.9, 1.1) * (1 + clamp((S.t - 180) / 1800, 0, .2)), dmg: def.dmg * (def.boss ? Math.max(.75, dmgScale()) : dmgScale()), xp: Math.round(def.xp * (1 + S.t / 700)),
    r: def.r, size: def.size * (def.boss ? .85 : 1), boss: def.boss, born: S.t, flash: 0, dying: 0, orbT: {}, ph: rand(0, 4), mesh: sprite(WILD_MATS[kind][0].n, def.size, def.size, .07), shadow: shadow(def.r * 1.2) };
  S.enemies.push(en);
  return en;
}
function makeElite(en) { en.elite = true; en.hp = en.maxHp *= 5; en.dmg *= 1.5; en.size *= 1.35; en.r *= 1.2; en.xp *= 5; }
function spawnBoss(kind, at) {
  const en = spawn(kind, at || spawnPoint(18, 24));
  S.boss = en;
  S.bossN++;
  $('#bossname').innerHTML = `${WILD[kind].name} <span class="type" style="background:${TYPE_COLOR[WILD[kind].el]}">${WILD[kind].el}</span>`;
  $('#bossbar').hidden = false;
  banner(`A wild ${WILD[kind].name} appeared!`, WILD[kind].hint);
  addShake(.5);
  sfx('boss');
  return en;
}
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
// Monsters belong to regions: most of what appears at a spot is that region's type ([species, seconds into the run]). The meadow gets a mix.
const REGION_MONS = { fire: [['kindlit', 0], ['cinderpaw', 60], ['blazemane', 220]], water: [['puplash', 0], ['rippig', 60]], grass: [['sprigcub', 0], ['mossaur', 60]], rock: [['pebblion', 40], ['gloomhog', 220]] };
function pickMon(pool, t, x, z) {
  const el = biomeAt(x, z).el;
  if (el && wildsAwake() && Math.random() < .85) { const list = REGION_MONS[el].filter(m => t >= m[1]); if (list.length) return list[Math.floor(Math.random() * list.length)][0]; }
  return pool[Math.floor(Math.random() * pool.length)];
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
  if (S.rareK && S.t >= S.rareT && wildsAwake()) { spawnRare(S.rareK); S.rareK = null; }
  S.spawnT -= dt;
  S.crateT -= dt;
  if (S.crateT <= 0) { S.crateT = 18; if (S.enemies.filter(en => en.obj && !en.solid).length < 60) spawnCrate(); }
  if (S.spawnT > 0 || S.enemies.length > 300) return;
  S.spawnT = Math.max(.14, 1.5 - S.t * .0024);
  const t = S.t, pool = ['kindlit', 'sprigcub', 'puplash'];
  if (t > 60) pool.push('cinderpaw', 'mossaur', 'rippig');
  if (t > 130) pool.push('pebblion');
  if (t > 220) pool.push('blazemane', 'gloomhog');
  if (t > 340) pool.push('pebblion', 'blazemane', 'gloomhog');
  const n = 1 + Math.floor(t / 200) + (t > 90 && Math.random() < .25 ? 1 : 0);
  for (let i = 0; i < n; i++) { const at = spawnPoint(24, 32), en = spawn(pickMon(pool, t, at[0], at[1]), at); if (wildsAwake() && Math.random() < Math.min(.06, t / 8000)) makeElite(en); }
  // Every so often a horde closes in from all sides.
  if (t >= S.nextHorde && wildsAwake() && S.enemies.length < 240) {
    S.nextHorde = t + 90;
    const m = 10 + Math.floor(t / 35), off = rand(0, TAU);
    for (let i = 0; i < m; i++) { const a = off + i / m * TAU, R = rand(20, 25), x = S.x + Math.cos(a) * R, z = S.z + Math.sin(a) * R; if (Math.hypot(x, z) < WORLD_R - 2) spawn(pickMon(pool, t, x, z), [x, z]); }
    banner('A horde is closing in!', 'Keep moving');
    sfx('warn');
  }

}

// ---------- crates & items ----------
function spawnCrate() {
  const [x, z] = spawnPoint(15, WORLD_R * 1.6);
  const en = { kind: 'crate', obj: true, el: 'none', x, z, kx: 0, kz: 0, hp: 12, maxHp: 12, spd: 0, dmg: 0, xp: 0, r: .7, size: 1.5, flash: 0, dying: 0, orbT: {},
    mesh: sprite(SM.crate, 1.5, 1.5, .05), shadow: shadow(.8) };
  en.mesh.position.set(x, 0, z); en.shadow.position.set(x, .03, z);
  S.enemies.push(en);
}
// Stones block the way like trees, but any move can break them (rock type, so water, grass and ground hit them hard).
function spawnStone() {
  const [x, z] = spawnPoint(15, WORLD_R * 1.6), s = rand(1.7, 2.6);
  const en = { kind: 'stone', obj: true, solid: true, el: 'rock', x, z, kx: 0, kz: 0, hp: 45, maxHp: 45, spd: 0, dmg: 0, xp: 0, r: s * .4, size: s, flash: 0, dying: 0, orbT: {},
    mesh: sprite(DECOR_MATS.rock, s, s * .75, .05), shadow: shadow(s * .42) };
  en.mesh.position.set(x, 0, z); en.shadow.position.set(x, .03, z);
  S.enemies.push(en);
}
const ITEMS = {
  berry: { name: 'Heal Berry', w: 40, use: () => { S.hp = Math.min(S.maxHp, S.hp + 30); sfx('heal'); } },
  magnet: { name: 'Magnet', w: 18, use: () => { S.gems.forEach(g => { if (g.kind === 'xp' || g.kind === 'coin') g.pull = true; }); sfx('item'); } },
  bomb: { name: 'Bomb', w: 14, use: () => { shock(S.x, S.z, 16, 120 * S.dmg, 'ground', 14, '#ffcf3a'); for (let i = 0; i < 10; i++) anim('spark', S.x + rand(-6, 6), rand(.5, 2), S.z + rand(-6, 6), 2.4, 14, { cy: .5 }); addShake(.5); sfx('ult_ground'); } },
  shield: { name: 'Shield', w: 12, use: () => { S.shield = 6; sfx('item'); } },
  candy: { name: 'Star Candy', w: 7, use: () => { gainXp(S.need - S.xp); sfx('item'); } },
  time: { name: 'Time Crystal', w: 0, use: () => { S.runLen += 60; banner('Time Crystal!', 'One more minute added to this run'); sfx('unlock'); } },
};
// Held items: boosts from chests that stay for the run and stack (up to max). Shown in the pause Items panel.
const HELD = {
  band: { name: 'Strength Band', rar: 'Common', max: 5, desc: '+8% damage.', apply: () => S.dmg *= 1.08 },
  feather: { name: 'Breeze Feather', rar: 'Common', max: 4, desc: '+6% move speed.', apply: () => S.spd *= 1.06 },
  leaf: { name: 'Leftover Leaf', rar: 'Common', max: 4, desc: '+0.6 HP every second.', apply: () => S.regen += .6 },
  lode: { name: 'Lodestone', rar: 'Common', max: 3, desc: '+30% pickup range.', apply: () => S.magnet *= 1.3 },
  claw: { name: 'Rapid Claw', rar: 'Uncommon', max: 4, desc: 'Moves recharge 6% faster.', apply: () => S.cd *= .94 },
  charm: { name: 'Status Charm', rar: 'Uncommon', max: 4, desc: 'Your status effects (burn, poison, daze, freeze and the rest) happen 15% more often.', apply: () => S.stBonus = (S.stBonus || 1) * 1.15 },
  fang: { name: 'Venom Fang', rar: 'Uncommon', max: 4, desc: 'Burn, poison, steamburn and seed damage +25%.', apply: () => S.dotMul = (S.dotMul || 1) * 1.25 },
  plate: { name: 'Guard Plate', rar: 'Uncommon', max: 3, desc: '+1 armor.', apply: () => S.armor += 1 },
  coin: { name: 'Lucky Coin', rar: 'Rare', max: 3, desc: '+15% experience.', apply: () => S.xpMul = (S.xpMul || 1) * 1.15 },
  heart: { name: 'Vital Heart', rar: 'Rare', max: 3, desc: '+30 max HP and heal 30.', apply: () => { S.maxHp += 30; S.hp = Math.min(S.maxHp, S.hp + 30); } },
  lens: { name: 'Focus Lens', rar: 'Rare', max: 2, desc: '+12% damage and moves recharge 8% faster.', apply: () => { S.dmg *= 1.12; S.cd *= .92; } },
  shiny: { name: 'Prism Stone', rar: 'Epic', max: 2, desc: '+15% damage and +15% area.', apply: () => { S.dmg *= 1.15; S.area *= 1.15; } },
  crown: { name: 'Wild Crown', rar: 'Epic', max: 1, desc: '+20% damage, +1 armor and +20 max HP.', apply: () => { S.dmg *= 1.2; S.armor += 1; S.maxHp += 20; S.hp += 20; } },
  core: { name: 'Ancient Core', rar: 'Legendary', max: 1, desc: '+30% damage and moves recharge 15% faster.', apply: () => { S.dmg *= 1.3; S.cd *= .85; } },
};
const RAR_COLOR = { Common: '#9a96a0', Uncommon: '#3fb850', Rare: '#4a9be8', Epic: '#b070e0', Legendary: '#f2a20a', Ultra: '#e0409a' };
// Chance out of 100 per rarity. luck boosts Rare and up (boss chests).
const RAR_W = { Common: 58, Uncommon: 29, Rare: 10, Epic: 2.5, Legendary: .5 };
function dropItem(x, z, kind) {
  if (!kind) { const pool = ['berry', 'berry', 'berry', 'magnet', 'bomb', 'shield']; kind = pool[Math.floor(Math.random() * pool.length)]; }
  addPickup(x, z, 0, kind, kind === 'berry' ? SM.berry : SM['it_' + kind], 1);
}
function pickHeld(luck = 1) {
  const open = Object.keys(HELD).filter(k => (S.held[k] || 0) < HELD[k].max);
  if (!open.length) return 'band';
  const rars = [...new Set(open.map(k => HELD[k].rar))], w = r => RAR_W[r] * (r === 'Common' || r === 'Uncommon' ? 1 : luck);
  let roll = rand(0, rars.reduce((a, r) => a + w(r), 0));
  const rar = rars.find(r => (roll -= w(r)) <= 0) || rars[0], list = open.filter(k => HELD[k].rar === rar);
  return list[Math.floor(Math.random() * list.length)];
}
// Chests: paid ones cost wild coins and get pricier each time; free ones (blue) are few. Monsters never drop items directly.
const chestPrice = () => 15 + 10 * S.opened;
function openChest(a) {
  if (a.kind === 'chest') {
    const price = chestPrice();
    if (S.coins < price) { banner('Not enough wild coins', `This chest costs ${price}. Monsters sometimes drop coins instead of experience.`); sfx('weak'); return; }
    S.coins -= price; S.opened++;
  }
  a.used = true; a.mesh.material = DECOR_MATS[a.kind === 'chest' ? 'chestOpen' : 'freechestOpen'];
  if (crystalsLeft() && Math.random() < .01) { usePickup({ kind: 'time', x: a.x, z: a.z }); return; }
  if (Math.random() < .2) { usePickup({ kind: 'scroll', x: a.x, z: a.z }); return; }
  const k = pickHeld(a.luck || 1), H = HELD[k], big = H.rar === 'Epic' || H.rar === 'Legendary';
  usePickup({ kind: 'held:' + k, x: a.x, z: a.z });
  banner(`<span style="color:${RAR_COLOR[H.rar]}">${H.rar}</span> ${H.name}`, H.desc);
  for (let i = 0; i < (big ? 18 : 7); i++) anim('sparkle', a.x + rand(-1.2, 1.2), rand(.4, 3), a.z + rand(-1.2, 1.2), .9, 9);
  if (big) { sfx('win'); addShake(.25); }
}
function addChest(x, z, kind, luck) {
  const mesh = sprite(DECOR_MATS[kind === 'chest' ? 'chest' : 'freechest'], 2, 1.7, .05);
  mesh.position.set(x, 0, z);
  S.altars.push({ kind, x, z, luck, used: false, mesh });
}
// Picking up: held items apply and stack; a move scroll teaches a new move of your type, or levels one up.
// At most 3 Time Crystals a run, or long runs would feed themselves.
const crystalsLeft = () => S.runLen < RUN_LENGTH + 180 && !S.gems.some(g => g.kind === 'time');
const noteItem = k => { PROG.items[k] = (PROG.items[k] || 0) + 1; };
function usePickup(g) {
  noteItem(g.kind.replace('held:', ''));
  if (g.kind === 'scroll') {
    const mine = Object.keys(MOVES).filter(k => MOVES[k].el === S.type), fresh = mine.filter(k => !S.moves[k]), up = mine.filter(k => S.moves[k] && S.moves[k].l < MAX_MOVE);
    const k = fresh.length ? fresh[Math.floor(Math.random() * fresh.length)] : up[Math.floor(Math.random() * up.length)];
    if (!k) { gainXp(S.need * .5); popText(g.x, 2.2, g.z, 'Experience!', '#ffe36e'); return; }
    if (S.moves[k]) S.moves[k].l++; else S.moves[k] = { l: 1, t: .2, a: 0 };
    renderKit(); sfx('unlock');
    banner(`Move scroll: ${MOVES[k].name}${S.moves[k].l > 1 ? ` Lv ${S.moves[k].l}` : ' learned'}!`, MOVES[k].blurb);
    return;
  }
  if (g.kind.startsWith('held:')) {
    const k = g.kind.slice(5), H = HELD[k];
    S.held[k] = (S.held[k] || 0) + 1; H.apply(); sfx('item');
    popText(g.x, 2.2, g.z, `${H.name} ×${S.held[k]}`, RAR_COLOR[H.rar]);
    return;
  }
  ITEMS[g.kind].use(); popText(g.x, 2.2, g.z, ITEMS[g.kind].name, '#ffe36e');
}

// ---------- combat ----------
// st = chance to leave this element's status (see inflict).
function hitEnemy(en, dmg, el, kx = 0, kz = 0, fx = true, st = 0) {
  if (en.dying > 0) return;
  const m = eff(el, en.el);
  en.hp -= dmg * m * takeMul(en, el);
  en.flash = .12;
  sfx(m > 1 ? 'super' : m < 1 ? 'weak' : 'hit');
  const k = (en.boss ? .1 : 1) * (el === 'water' ? S.ab.knock || 1 : 1);
  en.kx += kx * k; en.kz += kz * k;
  if (fx && Math.random() < .6) anim(el === S.type ? PV(HIT_FX[el]) : HIT_FX[el], en.x + rand(-.3, .3), .2, en.z + rand(-.3, .3), en.boss ? 2.4 : 1.4, 16);
  if (m > 1) {
    if (Math.random() < .5) anim('spark', en.x, en.size * .45, en.z, 1.4, 16, { cy: .5 });
    if (S.t - S.lastPop > .3) { S.lastPop = S.t; popText(en.x, en.size * .9, en.z, 'Super effective!', '#ffe36e'); }
  }
  // Floating damage numbers, capped so big fights don't flood the page.
  const dealt = dmg * m * takeMul(en, el);
  S.dmgDone += dealt;
  if (fx && SET.dmgNums && !en.obj && S.t - S.lastNum > .05 && $('#pops').childElementCount < 36) { S.lastNum = S.t; popText(en.x + rand(-.4, .4), en.size * .7, en.z, Math.round(dealt), m > 1 ? '#ffe36e' : '#ffffff', m > 1 ? 'dmg big' : 'dmg'); }
  if (st) inflict(en, el, dmg, st);
  S.ab.hit?.(en, el);
  holdRare(en);
  if (en.hp <= 0) killEnemy(en);
}
function killEnemy(en) {
  en.dying = .3;
  if (en.solid) { anim('dust', en.x, .1, en.z, en.size * 1.2, 14); sfx('rock'); bump('stone'); if (coinRatio() && Math.random() < .5) dropCoin(en.x, en.z, 2); else dropGem(en.x, en.z, 3); return; }
  // Crates: mostly a coin or a berry, sometimes a magnet, bomb or shield.
  if (en.obj) { anim('dust', en.x, .1, en.z, 1.8, 14); sfx('crate'); if (coinRatio() && Math.random() < .55) dropCoin(en.x, en.z, 2); else dropItem(en.x, en.z); return; }
  S.ab.kill?.(en);
  if (en.ice) { scene.remove(en.ice); en.ice = null; }
  if (en.atk?.tele) { scene.remove(en.atk.tele); en.atk.tele = null; }
  // Bosses leave a Star Candy, a berry and coins; the first win at an altar also leaves a free chest.
  if (en.boss) { dropItem(en.x + 1, en.z, 'candy'); dropItem(en.x - 1, en.z, 'berry'); dropCoin(en.x, en.z - 1, 15); if (en.firstChest) addChest(en.x, en.z + 1.5, 'free', 4); if (en.altar) en.altar.readyAt = S.t + ALTAR_RESET; }
  S.kills++;
  S.streak = S.t - S.lastKill < 2.5 ? S.streak + 1 : 1; S.lastKill = S.t; S.bestStreak = Math.max(S.bestStreak, S.streak);
  S.ult = Math.min(S.ultNeed, S.ult + (en.boss ? 40 : 1));
  sfx('pop');
  PROG.kills[en.kind] = (PROG.kills[en.kind] || 0) + 1;
  if (en.boss) { setFlag('bossBeaten'); if (S.t - en.born < 60) PROG.fast[en.kind] = (PROG.fast[en.kind] || 0) + 1; }
  checkUnlocks();
  anim('dust', en.x, .1, en.z, en.boss ? 5 : 1.8, 14);
  // The one item monsters can drop: the ultra rare Time Crystal.
  if (crystalsLeft() && Math.random() < (en.boss ? .08 : en.elite ? .01 : .0005)) dropItem(en.x + .8, en.z + .8, 'time');
  // A monster drops experience or a wild coin, never both (elites and bosses drop both).
  if (en.elite || en.boss) { dropGem(en.x, en.z, en.xp); if (en.elite) dropCoin(en.x + .6, en.z, 3); }
  else if (Math.random() < coinRatio() / (1 + coinRatio())) dropCoin(en.x, en.z, en.xp >= 5 ? 2 : 1);
  else dropGem(en.x, en.z, en.xp);
  if (en.boss) {
    const other = S.enemies.find(o => o.boss && o !== en && o.dying <= 0);
    S.boss = other || null;
    $('#bossbar').hidden = !other;
    if (other) $('#bossname').innerHTML = `${other.def.name} <span class="type" style="background:${TYPE_COLOR[other.el]}">${other.el}</span>`;
    banner(`${en.def.name} fainted!`, `It left ${en.firstChest ? 'a Star Candy, coins and a free chest' : 'a Star Candy and coins'}. Its altar recharges in ${ALTAR_RESET} s`);
  }
}
// ---------- recruiting: challenge, then it appears in the wild, then capture it ----------
function bump(stat, n = 1) { PROG.st[stat] = (PROG.st[stat] || 0) + n; }
function chCount(k) {
  const [c] = DEX[k].ch, [kind, id] = c.split(':');
  return (kind === 'kill' ? PROG.kills : kind === 'fast' ? PROG.fast : PROG.st)[id] || 0;
}
const ready = k => PROG.ready.includes(k);
function checkUnlocks() {
  for (const k in RECRUIT_NEED) {
    if (isUnlocked(k) || ready(k) || chCount(k) < DEX[k].ch[1]) continue;
    PROG.ready.push(k);
    saveProg();
    setTimeout(() => { banner(`Challenge complete: ${WILD[k].name}!`, 'It may appear in the wild in a later run'); sfx('unlock'); }, 600);
  }
}
// At most one rare per run: a random finished challenge, and it only turns up as often as its rarity allows.
const RARE_CHANCE = { Common: .85, Uncommon: .65, Rare: .45, Legendary: .3 };
function rollRare() {
  const list = PROG.ready.filter(k => !isUnlocked(k));
  if (!list.length) return null;
  const k = list[Math.floor(Math.random() * list.length)];
  return Math.random() < RARE_CHANCE[DEX[k].rarity] ? k : null;
}
function spawnRare(k) {
  const en = spawn(k, pointInType(WILD[k].el, 45)); // rare pets roam their home region
  en.rare = true; en.atkT = 1.5; en.flee = 0; en.wait = 0; en.ux = 0; en.uz = 1;
  if (en.boss) en.hp = en.maxHp *= 1.6;
  else { en.hp = en.maxHp *= 10; en.size *= 1.2; en.r *= 1.2; }
  $('#rarept img').src = ICONS[k];
  $('#capui b').textContent = `${DEX[k].rarity} ${WILD[k].name} · ${capInfo(k, S.type).label} catch`;
  banner(`A rare ${WILD[k].name} is roaming the meadow!`, 'Follow the arrow, weaken it, then stay in its ring');
  sfx('boss');
}
// Roams on its own. It only fights when you get close, then runs off. Once weak it just wanders slowly, waiting to be caught.
function rareMove(en, dx, dz, d, dt, sp) {
  let speed = en.spd * sp;
  if (en.flee > 0) { en.flee -= dt; en.ux = -dx / d; en.uz = -dz / d; speed *= en.weak ? 1 : 1.7; }
  else {
    if (!en.weak && d < 11 && (en.atkT -= dt) <= 0) {
      const a = Math.atan2(dx, dz), n = en.boss ? 7 : 3;
      for (let i = 0; i < n; i++) eshoot(en, a + (i - (n - 1) / 2) * .28, 11);
      sfx('warn'); en.atkT = rand(1.5, 3); en.flee = rand(2.5, 4);
    }
    if ((en.wait -= dt) <= 0) { const a = rand(0, TAU); en.wait = rand(2, 5); en.ux = Math.sin(a); en.uz = Math.cos(a); }
    speed = en.weak ? Math.min(speed, en.cap > 0 ? .5 : 1.1) : speed * .6;
  }
  en.x += en.ux * speed * dt; en.z += en.uz * speed * dt;
}
// A rare never faints: below 25% HP it gives up and a capture ring appears around it.
function holdRare(en) {
  if (!en.rare || en.hp > en.maxHp * .25) return;
  en.hp = Math.max(en.hp, 1);
  if (en.weak) return;
  const ci = capInfo(en.kind, S.type);
  en.capNeed = ci.secs; en.weak = true; en.cap = 0; en.out = 0; en.flee = 0; en.burn = en.poison = en.seed = null;
  en.ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#f6c445', transparent: true, opacity: .95, depthWrite: false }));
  en.ring.scale.setScalar(CAP_R); scene.add(en.ring);
  banner(`${WILD[en.kind].name} is weakened!`, `${ci.label} catch for a ${S.type} partner: stay in its ring for ${ci.secs} seconds`);
}
const CAP_R = 3.6, CAP_NEED = 12, CAP_GRACE = 5;
// Catch time depends on your type against the pet's. Hard: the same type, or moves strong against it (water on fire).
// Easy: moves weak against it (fire on water). Everything else is normal.
// Legendaries take a quarter longer on top.
function capInfo(k, type) {
  const m = PARTNERS[k].type === type ? 2 : eff(type, WILD[k].el), label = m > 1 ? 'Hard' : m < 1 ? 'Easy' : 'Normal';
  return { label, secs: Math.round(CAP_NEED * (m > 1 ? 1.5 : m < 1 ? .67 : 1) * (DEX[k].rarity === 'Legendary' ? 1.25 : 1)) };
}
// Stay in the ring to fill the timer. Out of the ring for 5 s and it resets and the pet runs off.
function tickCapture(en, d, dt) {
  if (!en.weak) return;
  en.ring.position.set(en.x, .12, en.z);
  if (d < CAP_R) { en.cap += dt; en.out = 0; }
  else if (en.cap > 0 && (en.out += dt) >= CAP_GRACE) {
    en.cap = 0; en.out = 0; en.flee = 3;
    banner(`${WILD[en.kind].name} broke free!`, 'Catch up and stay in the ring');
    sfx('weak');
  }
  if (en.cap >= en.capNeed) beginCapture(en);
}
// Screen-space helpers above the rare and above the player.
const uiV = new THREE.Vector3();
function updateRareUI() {
  const en = S.enemies.find(o => o.rare && !o.gone), pt = $('#rarept'), ui = $('#capui');
  if (!en) { pt.hidden = ui.hidden = true; return; }
  const dx = en.x - S.x, dz = en.z - S.z, d = Math.hypot(dx, dz);
  // Pointer: the pet's icon above your head, with an arrow toward it.
  uiV.set(S.x, groundH(S.x, S.z) + partnerSize() + .8, S.z).project(camera);
  pt.hidden = d < 9;
  if (!pt.hidden) {
    const ang = Math.atan2(dx * right.x + dz * right.z, dx * fwd.x + dz * fwd.z);
    pt.style.left = (uiV.x * .5 + .5) * innerWidth + 'px'; pt.style.top = (-uiV.y * .5 + .5) * innerHeight + 'px';
    pt.firstElementChild.style.transform = `rotate(${ang}rad)`;
    pt.lastElementChild.textContent = Math.round(d) + ' m';
  }
  // Over the pet: name and HP; once weak, the capture timer.
  uiV.set(en.x, groundH(en.x, en.z) + en.size + .3, en.z).project(camera);
  ui.hidden = d > 40 || uiV.z > 1;
  if (ui.hidden) return;
  ui.style.left = (uiV.x * .5 + .5) * innerWidth + 'px'; ui.style.top = (-uiV.y * .5 + .5) * innerHeight + 'px';
  const fill = ui.querySelector('i'), txt = ui.querySelector('small');
  ui.classList.toggle('weak', !!en.weak);
  if (en.weak) {
    fill.style.width = en.cap / en.capNeed * 100 + '%';
    txt.textContent = en.cap <= 0 ? 'Step into the ring' : en.out > 0 ? `Back in the ring! ${Math.ceil(CAP_GRACE - en.out)} s` : `Capturing… ${Math.ceil(en.capNeed - en.cap)} s`;
  } else { fill.style.width = en.hp / en.maxHp * 100 + '%'; txt.textContent = 'Weaken it'; }
}
// ---------- capture animation: throw, absorb, three shakes, click, stars ----------
let CAP = null;
const capCam = new THREE.Vector3(), capLook = new THREE.Vector3();
function beginCapture(en) {
  // Save straight away so nothing is lost if the page closes during the animation.
  PROG.ready = PROG.ready.filter(k => k !== en.kind);
  if (!PROG.unlocked.includes(en.kind)) PROG.unlocked.push(en.kind);
  S.newUnlocks.push(WILD[en.kind].name);
  saveProg();
  scene.remove(en.ring); en.ring = null;
  en.rare = false; en.gone = true; // out of play now; the sprite stays only for the animation
  scene.remove(en.shadow); if (en.ice) { scene.remove(en.ice); en.ice = null; }
  // The crowd steps out of the shot while it plays.
  for (const o of S.enemies) if (!o.obj && o !== en) o.mesh.visible = o.shadow.visible = false;
  const orb = sprite(SM.orb, .9, .9, .5);
  orb.position.set(S.x, 1.3, S.z);
  CAP = { en, orb, t: 0, stage: 0, size: en.size, gx: en.x, gz: en.z };
  capCam.copy(camera.position);
  capLook.set(en.x, groundH(en.x, en.z) + 1, en.z);
  state = 'capture';
  $('#hud').classList.add('cine');
  $('#rarept').hidden = $('#capui').hidden = $('#prompt').hidden = true;
  sfx('orbthrow');
}
function tickCaptureAnim(dt) {
  const C = CAP, t = (C.t += dt), en = C.en, o = C.orb, GY = .45;
  tickAnims(dt);
  const once = (st, fn) => { if (C.stage < st) { C.stage = st; fn(); } };
  if (t < .7) { // the throw: an arc from you to the pet
    const k = t / .7;
    o.position.set(S.x + (C.gx - S.x) * k, 1.3 + (en.size * .6 - 1.3) * k + Math.sin(k * Math.PI) * 3, S.z + (C.gz - S.z) * k);
    SM.orb.rotation = t * 18;
  } else if (t < 1.4) { // it opens and pulls the pet in, in a flash of light
    once(1, () => { o.material = SM.orbopen; SM.orb.rotation = SM.orbopen.rotation = 0; sfx('orbabsorb'); $('#capflash').classList.add('on'); setTimeout(() => $('#capflash').classList.remove('on'), 180); for (let i = 0; i < 12; i++) anim('sparkle', C.gx + rand(-1.5, 1.5), rand(.2, C.size), C.gz + rand(-1.5, 1.5), .9, 10); });
    const k = (t - .7) / .7, sz = C.size * (1 - k) ** 2;
    en.mesh.material = WILD_MATS[en.kind][0].fn;
    en.mesh.scale.set(Math.max(.01, sz), Math.max(.01, sz), 1);
    en.mesh.position.set(C.gx, en.size * .6 * k, C.gz);
    o.scale.setScalar(.9 + Math.sin(k * Math.PI) * .5);
  } else if (t < 1.9) { // it snaps shut and drops, with one bounce
    once(2, () => { scene.remove(en.mesh); o.material = SM.orb; o.scale.setScalar(.9); sfx('orbtick'); });
    const k = (t - 1.4) / .5, Y0 = en.size * .6;
    o.position.y = k < .7 ? Y0 + (GY - Y0) * (k / .7) ** 2 : GY + Math.sin((k - .7) / .3 * Math.PI) * .35;
  } else if (t < 4.1) { // three shakes
    const n = Math.floor((t - 1.9) / .7), f = ((t - 1.9) % .7) / .7;
    once(3 + n, () => sfx('orbtick'));
    o.position.y = GY;
    SM.orb.rotation = f < .6 ? Math.sin(f / .6 * TAU) * .55 : 0;
    o.position.x = C.gx + (f < .6 ? Math.sin(f / .6 * TAU) * .12 : 0);
  } else { // click: caught
    once(10, () => {
      SM.orb.rotation = 0; o.position.x = C.gx;
      sfx('orbclick');
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; anim('spark', C.gx + Math.cos(a) * 1.2, 1 + Math.abs(Math.sin(a)), C.gz + Math.sin(a) * 1.2, 1.3, 12, { cy: .5 }); }
      for (let i = 0; i < 18; i++) anim('sparkle', C.gx + rand(-2, 2), rand(.3, 3), C.gz + rand(-2, 2), 1, 8);
      const k = en.kind, leg = TRAITS[LEGEND_TRAIT[k]], card = $('#capcard');
      card.innerHTML = `<img class="px" alt="" src="${ICONS[k]}"><div><span class="kick">Gotcha!</span><b>${WILD[k].name} was captured</b><small>${leg ? `New power-up for every partner: ${leg.name}` : `${DEX[k].rarity} partner. Pick it from the Wild Dex.`}</small></div>`;
      card.hidden = false;
    });
    if (t > 6) {
      scene.remove(o); CAP = null;
      for (const m of S.enemies) if (!m.obj) m.mesh.visible = m.shadow.visible = true;
      $('#capcard').hidden = true; $('#hud').classList.remove('cine');
      S.shield = Math.max(S.shield, 2); // a moment to get your bearings
      state = 'play'; last = performance.now();
    }
  }
}
function captureCamera(dt) {
  // Swing in close, side-on to the pet and you, for the moment.
  const gh = groundH(CAP.gx, CAP.gz), k = 1 - Math.exp(-3 * dt);
  const dx = S.x - CAP.gx, dz = S.z - CAP.gz, d = Math.hypot(dx, dz) || 1;
  capCam.lerp(uiV.set(CAP.gx + dz / d * 6 + dx / d * 1.5, gh + 2.6, CAP.gz - dx / d * 6 + dz / d * 1.5), k);
  capLook.lerp(uiV.set(CAP.gx, gh + 1, CAP.gz), k);
  camera.position.copy(capCam);
  camera.lookAt(capLook);
}
// Healing Bloom (Mossaur): a flower patch that heals you while you stand by it.
function plantBloom() {
  const m = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ color: '#8fe06a', transparent: true, opacity: .45, depthWrite: false }));
  m.scale.setScalar(2.4); m.position.set(S.x, .07, S.z); scene.add(m);
  S.blooms.push({ x: S.x, z: S.z, t: 6, mesh: m });
  for (let i = 0; i < 6; i++) anim(PV('petalburst'), S.x + rand(-1.5, 1.5), .4, S.z + rand(-1.5, 1.5), 1.2, 8, { cy: .5 });
  sfx('heal');
}
function setFlag(f) {
  if (PROG[f]) return;
  PROG[f] = true;
  saveProg();
  const outfits = Object.values(TRAINERS).filter(t => t.req === f);
  if (outfits.length) { S.newUnlocks.push(`${outfits.length} trainer outfit${outfits.length > 1 ? 's' : ''}`); setTimeout(() => { banner('New trainer outfit unlocked!', OUTFITS.find(o => o.req === f).how); sfx('unlock'); }, 1200); }
}
function addPickup(x, z, v, kind, material, size) {
  const m = sprite(material, size, size, 0);
  m.position.set(x, .2, z);
  S.gems.push({ mesh: m, x, z, v, kind, pull: false });
}
function dropGem(x, z, v) {
  // ponytail: past 400 orbs, fold new value into an existing orb instead of adding sprites.
  if (S.gems.length > 400) { S.gems[Math.floor(Math.random() * S.gems.length)].v += v; return; }
  addPickup(x, z, v, 'xp', SM[v >= 20 ? 'xp2' : v >= 5 ? 'xp1' : 'xp0'], v >= 20 ? 1 : .7);
}
// Coins per XP orb, by how many you are holding: 1 per 8 orbs, 1 per 16 from 100 coins, none from 200 until you spend some.
const COIN_FULL = 200;
const coinRatio = () => S.coins >= COIN_FULL ? 0 : (S.coins >= 100 ? 1 / 16 : 1 / 8) * (S.coinMul || 1);
function dropCoin(x, z, v) { if (S.coins < COIN_FULL) addPickup(x, z, v, 'coin', SM.wcoin, .75); }
function shock(cx, cz, r, dmg, el, knock, fxRing, st = 0) {
  if (fxRing) ring(r, fxRing, .55);
  for (const en of S.enemies) {
    const dx = en.x - cx, dz = en.z - cz, d = Math.hypot(dx, dz) || 1;
    if (d < r + en.r) hitEnemy(en, dmg, el, dx / d * knock, dz / d * knock, true, st);
  }
}
function jump() {
  if (state !== 'play' || S.py > groundH(S.x, S.z) + .05) return;
  S.pv = 10; sfx('jump');
}
function dash() {
  if (state !== 'play' || S.dashCd > 0) return;
  S.dashT = S.ab.dashTime || .2; S.dashCd = 1.4;
  sfx('dash');
}
function hurt(d) {
  if (S.inv > 0 || S.shield > 0 || S.dashT > 0) return;
  d = S.ab.hurt?.(d) ?? d;
  S.inv = .65;
  if (d <= 0) return; // blocked (Rock Shell)
  S.hp -= Math.max(1, d - S.armor);
  S.lastHit = S.t;
  sfx('hurt');
  $('#hurt').style.opacity = 1;
  setTimeout(() => $('#hurt').style.opacity = 0, 120);
  if (S.hp <= 0 && !S.ab.endure?.()) endRun(false);
}

// ---------- status effects ----------
function inflict(en, el, dmg, chance) {
  if (en.obj || en.dying > 0 || Math.random() >= chance * (S.ab.stMul?.(el) ?? 1) * (S.stBonus || 1)) return;
  const cc = en.boss ? .4 : 1; // bosses shake off freeze and daze faster
  const kind = el === S.type ? partnerStatus(S.a) : EL_STATUS[el];
  if (kind !== 'chill') bump(kind);
  switch (kind) {
    case 'scald': if (Math.random() < .3) anim('steam', en.x, en.size * .6, en.z, 1, 9, { cy: .3 }); // falls through: scald works like burn
    case 'burn': { const b = en.burn ||= { t: 0, tick: .5, dps: 0 }; b.t = 3 + (S.ab.burnExtra || 0); b.dps = Math.max(b.dps, dmg * .4 * (S.ab.burnMul || 1) * (S.dotMul || 1)); break; }
    case 'poison': { const p = en.poison ||= { t: 0, tick: .5, n: 0, dps: 0 }; p.t = 4; p.n = Math.min(3, p.n + 1); p.dps = Math.max(p.dps, dmg * .2 * (S.dotMul || 1)); break; }
    case 'chill': { if (en.freeze > 0) break; const c = en.chill ||= { t: 0, n: 0 }; c.t = 2.5; c.n += S.ab.chillStep || 1; if (c.n >= 3) freeze(en, 1.6 * cc); break; }
    case 'daze': en.daze = Math.max(en.daze || 0, cc * (S.ab.dazeMul || 1)); break;
    case 'soak': en.soak = 2.5; break;
    case 'melt': en.melt = 3; break;
    case 'mist': en.conf = 1.6 * cc; en.cdir = rand(0, TAU); break;
    case 'seed': if (!en.seed) en.seed = { t: 4, tick: 0, dmg: dmg * .3 * (S.dotMul || 1) }; break;
  }
}
function freeze(en, t) {
  if (!(en.freeze > 0)) { sfx('freeze'); bump('freeze'); }
  en.freeze = Math.max(en.freeze || 0, t); en.chill = null;
  if (!en.ice && !en.boss) en.ice = sprite(SM.iceblock, en.size, en.size, .07);
}
function thaw(en) { en.freeze = 0; if (en.ice) { scene.remove(en.ice); en.ice = null; } }
// Extra damage a monster takes from its statuses and the partner's ability.
// Walking on water lasts 5 s after your last step on it, and depends on your type.
const WET_TIME = 5;
const WATER_FX = {
  fire: { dmg: .95, text: 'Attack −5%', c: '#ff8a7a' },
  water: { dmg: 1.05, text: 'Attack +5%', c: '#7fe05a' },
  grass: { dmg: 1.05, text: 'Attack +5%', c: '#7fe05a' },
  ground: { spd: .85, text: 'Speed −15%', c: '#ff8a7a' },
};
const wetFx = () => S.wetT > 0 ? WATER_FX[S.type] : {};
const onWater = (x, z) => treesAt(x, z).some(q => q.pond && ((x - q.x) / q.a) ** 2 + ((z - q.z) / q.b) ** 2 < 1);
function tickWater(dt, grounded) {
  S.wetT = Math.max(0, S.wetT - dt);
  if (!grounded || !onWater(S.x, S.z)) return;
  if (!S.wetT) { const fx = WATER_FX[S.type]; popText(S.x, 2.6, S.z, fx.text, fx.c); sfx('splash'); }
  S.wetT = WET_TIME;
}
const takeMul = (en, el) => (wetFx().dmg ?? 1) * affOf(S.biome, el) * (en.freeze > 0 ? 1.25 : 1) * (en.soak > 0 ? 1.15 : 1) * (en.melt > 0 ? 1.25 : 1) * (S.ab.dmgTo?.(en, el) ?? 1);
// Damage over time: no knockback, sound or new statuses.
function dotHit(en, dmg, el) {
  if (en.dying > 0) return;
  const dealt = dmg * eff(el, en.el) * takeMul(en, el);
  en.hp -= dealt; S.dmgDone += dealt;
  holdRare(en);
  if (en.hp <= 0) killEnemy(en);
}
// Ticks a monster's statuses and returns its speed factor (0 while frozen or dazed).
function tickStatus(en, dt) {
  const b = en.burn, p = en.poison;
  if (b) { b.t -= dt; if ((b.tick -= dt) <= 0) { b.tick = .5; dotHit(en, b.dps * .5, 'fire'); } if (b.t <= 0) en.burn = null; }
  if (p) { p.t -= dt; if ((p.tick -= dt) <= 0) { p.tick = .5; dotHit(en, p.dps * p.n * .5, 'grass'); S.ab.poisonTick?.(); } if (p.t <= 0) en.poison = null; }
  if (en.chill && (en.chill.t -= dt) <= 0) en.chill = null;
  if (en.freeze > 0 && (en.freeze -= dt) <= 0) thaw(en);
  if (en.daze > 0) en.daze -= dt;
  if (en.soak > 0) en.soak -= dt;
  if (en.melt > 0) en.melt -= dt;
  if (en.conf > 0) en.conf -= dt;
  if (en.dying <= 0 && S.anims.length < 110) {
    if (en.burn && Math.random() < dt * 1.6) anim(PV('flame'), en.x + rand(-.3, .3), .1, en.z + rand(-.3, .3), en.size * .42, 14);
    else if (en.poison && Math.random() < dt * 1.6) anim('poisonbub', en.x + rand(-.4, .4), en.size * .5, en.z + rand(-.4, .4), .7, 8, { cy: .5 });
    if (en.daze > 0 && Math.random() < dt * 2.5) anim('dazed', en.x, en.size * .9, en.z, en.size * .35, 10, { cy: .5 });
  }
  return en.freeze > 0 || en.daze > 0 ? 0 : en.chill ? .55 : en.soak > 0 ? .75 : 1;
}
// Ability leftovers: Ember Trail patches, and faint bursts queued so chain reactions spread over a few frames.
function tickExtras(dt) {
  for (const p of S.patches) {
    p.t -= dt;
    if ((p.tick -= dt) > 0) continue;
    p.tick = .4;
    for (const en of S.enemies) if (en.dying <= 0 && !en.obj && Math.hypot(en.x - p.x, en.z - p.z) < 1.2 + en.r) hitEnemy(en, 3 * S.dmg, 'fire', 0, 0, false, 1);
    if (S.anims.length < 120) anim(PV('flame'), p.x + rand(-.3, .3), 0, p.z + rand(-.3, .3), .9, 12);
  }
  S.patches = S.patches.filter(p => p.t > 0);
  const due = S.bursts.filter(b => (b.t -= dt) <= 0);
  if (!due.length) return;
  S.bursts = S.bursts.filter(b => b.t > 0);
  for (const b of due) {
    if (b.el === 'fire') flameRing(b.x, b.z, b.r * .6, 6, 1.6);
    else anim(b.fx, b.x, .3, b.z, b.r * 1.3, 14, { cy: .3 });
    shock(b.x, b.z, b.r, b.dmg, b.el, 3, null, 1);
  }
}
const dist = en => Math.hypot(en.x - S.x, en.z - S.z);
function nearest(n, range) { return S.enemies.filter(en => en.dying <= 0 && !en.obj && dist(en) < range).sort((a, b) => dist(a) - dist(b)).slice(0, n); }
// opts: home (target to steer toward), arc (lob height), explode (blast radius on hit or expiry).
// Shots fly in 3D, in world height (not lifted onto the terrain): launched from the partner, aimed at the target's height,
// pulled down by gravity (g by element, opts.g overrides) and stopped by hills.
const SHOT_G = { fire: 3, water: 7, grass: 0, ground: 10 };
function aimTarget(ang, range) {
  let best = null, bd = range;
  for (const en of S.enemies) {
    if (en.obj || en.dying > 0) continue;
    const d = dist(en);
    if (d < bd && Math.abs(Math.atan2(Math.sin(angTo(en) - ang), Math.cos(angTo(en) - ang))) < .35) { bd = d; best = en; }
  }
  return best;
}
function shoot(mats, ang, speed, dmg, el, life, pierce, size = .8, y = 1, opts = {}) {
  const m = sprite(mats[0], size, size, .5), y0 = S.py + y, g = opts.g ?? SHOT_G[el], tg = opts.home || aimTarget(ang, speed * life);
  const T = tg ? Math.min(life, Math.max(.05, dist(tg) / speed)) : life, ty = tg ? groundH(tg.x, tg.z) + tg.size * .45 : y0;
  // Aimed shots lob over any ledge in the way: the arc height needed to clear the terrain sets the gravity used.
  let arc = g * T * T / 8;
  if (tg) for (let f = .15; f < .9; f += .15) {
    const hx = S.x + (tg.x - S.x) * f, hz = S.z + (tg.z - S.z) * f, line = y0 + (ty - y0) * f;
    arc = Math.max(arc, (groundH(hx, hz) + .5 - line) / (4 * f * (1 - f)));
  }
  const G = opts.home ? 0 : 8 * arc / (T * T);
  m.userData.flat = true;
  m.position.set(S.x, y0, S.z);
  S.shots.push({ mesh: m, mats, x: S.x, z: S.z, yy: y0, vy: (ty - y0) / T + .5 * G * T, g: G, vx: Math.sin(ang) * speed, vz: Math.cos(ang) * speed, sp: speed, dmg, el, life, life0: life, pierce, hit: new Set(), ...opts });
}
function blast(s) {
  if (s.el === 'fire') { flameRing(s.x, s.z, s.explode * .8, 10, 2.2); anim('spark', s.x, 1, s.z, s.explode * 1.2, 14, { cy: .5 }); sfx('flame'); }
  else anim(PV('dust'), s.x, .1, s.z, s.explode * 1.6, 14);
  shock(s.x, s.z, s.explode, s.dmg * .8, s.el, 5, null, s.st || 0);
}
// Boss projectiles that hurt the player.
const ESHOT_ART = { fire: 'ember0', water: 'bubble', grass: 'leaf', rock: 'rock' };
function eshoot(en, ang, speed = 9) {
  const m = sprite(SM[ESHOT_ART[en.el]], 1.2, 1.2, .5), y0 = groundH(en.x, en.z) + 1.2, toYou = Math.atan2(S.x - en.x, S.z - en.z);
  m.userData.flat = true;
  m.position.set(en.x, y0, en.z);
  // Shots aimed your way climb or drop to your height; the rest of a volley flies level.
  const aimed = Math.abs(Math.atan2(Math.sin(toYou - ang), Math.cos(toYou - ang))) < .5, T = Math.hypot(S.x - en.x, S.z - en.z) / speed;
  S.eshots.push({ mesh: m, x: en.x, z: en.z, yy: y0, vy: aimed ? (groundH(S.x, S.z) + 1 - y0) / Math.max(.2, T) : 0, vx: Math.sin(ang) * speed, vz: Math.cos(ang) * speed, life: 3.5, dmg: en.dmg * .45 });
}
function flameRing(cx, cz, r, n, size) { for (let i = 0; i < n; i++) { const a = i / n * TAU; anim(PV('flame'), cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r, size, 14); } }

// Orbiting moves: [sprite, element, size, sound, spin direction].
const ORBITS = { bubbles: ['bubble', 'water', .8, 'bubble', 1], firespin: ['wisp', 'fire', 1, 'ember', 1], ancientpower: ['stone', 'ground', .9, 'rock', -1] };
const angTo = en => Math.atan2(en.x - S.x, en.z - S.z);
function tickOrbit(k, w, P, dt, D) {
  const [sm, el, size, snd, dir] = ORBITS[k], n = P.n, R = P.r * S.area, dmg = P.dmg * D;
  const list = S.orbs[k] ||= [];
  while (list.length < n) { const o = sprite(PS(sm), size, size, .5); o.userData.flat = true; list.push(o); }
  w.a += (2.8 + .3 * w.l) * dt * dir;
  list.forEach((m, i) => {
    const a = w.a + i / n * TAU, x = S.x + Math.cos(a) * R, z = S.z + Math.sin(a) * R;
    m.position.set(x, S.py + .9 + Math.sin(S.t * 5 + i) * .15, z);
    for (const en of S.enemies) {
      if (en.dying <= 0 && S.t - (en.orbT[k] || 0) > P.every && Math.hypot(en.x - x, en.z - z) < en.r + .5) { en.orbT[k] = S.t; sfx(snd); hitEnemy(en, dmg, el, Math.cos(a) * 3, Math.sin(a) * 3, true, P.st); }
    }
  });
}
// Tendril Lash: a camera-facing ribbon along a curved spine, with leaves of alternating shape and side and a curled tendril tip.
const VINE_SEG = 20, vP = new THREE.Vector3(), vA = new THREE.Vector3(), vB = new THREE.Vector3(), vW = new THREE.Vector3();
function makeVine(ang, len, side, dmg, st) {
  const g = new THREE.BufferGeometry(), idx = [];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((VINE_SEG + 1) * 6), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((VINE_SEG + 1) * 4), 2));
  for (let j = 0; j < VINE_SEG; j++) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, S.art.vineMat || VINE_MAT);
  mesh.frustumCulled = false;
  mesh.userData.flat = true;
  scene.add(mesh);
  const leaves = [['vineA', 1], ['vineBd', -1], ['vineB', 1], ['vineAd', -1], ['vineA', 1]].map(([k, s]) => Object.assign(sprite(PS(k), .5, .5, .5), { side: s }));
  const tip = sprite(PS('vinetip'), .9, .9, .5);
  for (const o of [...leaves, tip]) o.userData.flat = true;
  // The vine reaches from the partner to the ground height at its far end, in a straight lash rather than over every bump.
  return { gy1: groundH(S.x + Math.sin(ang) * len, S.z + Math.cos(ang) * len), ang, len, side, t: 0, dur: .38, dmg, st, hit: new Set(), mesh, leaves, tip, parts: [mesh, ...leaves, tip] };
}
function vinePoint(w, L, ext, p, f, out) {
  const dx = Math.sin(w.ang), dz = Math.cos(w.ang), px = -dz * w.side, pz = dx * w.side;
  const curve = Math.sin(f * Math.PI) * (1 - p) * 1.4 + Math.sin(f * 7 - w.t * 18) * .12 * f * ext;
  return out.set(S.x + dx * L * f + px * curve, .9 + Math.sin(f * Math.PI) * .5 * ext + S.py + (w.gy1 - S.py) * f * ext, S.z + dz * L * f + pz * curve);
}
// Spine point at f into vP; vW = the sideways direction facing the camera, pointing up on screen.
function vineFrame(w, L, ext, p, f) {
  vinePoint(w, L, ext, p, Math.min(1, f + .03), vA);
  vinePoint(w, L, ext, p, Math.max(0, f - .03), vB);
  vA.sub(vB);
  if (vA.lengthSq() < 1e-6) vA.set(Math.sin(w.ang), 0, Math.cos(w.ang));
  vinePoint(w, L, ext, p, f, vP);
  vW.subVectors(camera.position, vP).cross(vA).normalize();
  if (vW.y < 0) vW.negate();
}
function layVine(w, L, ext, p) {
  const pos = w.mesh.geometry.attributes.position, uv = w.mesh.geometry.attributes.uv;
  for (let j = 0; j <= VINE_SEG; j++) {
    const f = j / VINE_SEG, hw = (.3 - .17 * f) * (.4 + .6 * ext);
    vineFrame(w, L, ext, p, f);
    const gy = vP.y;
    pos.setXYZ(j * 2, vP.x + vW.x * hw, gy + vW.y * hw, vP.z + vW.z * hw);
    pos.setXYZ(j * 2 + 1, vP.x - vW.x * hw, gy - vW.y * hw, vP.z - vW.z * hw);
    uv.setXY(j * 2, L * f / .9, 1); uv.setXY(j * 2 + 1, L * f / .9, 0);
  }
  pos.needsUpdate = uv.needsUpdate = true;
  w.leaves.forEach((s, i) => {
    vineFrame(w, L, ext, p, (i + 1) / (w.leaves.length + 1));
    const off = .24 * s.side;
    s.position.set(vP.x + vW.x * off, vP.y + vW.y * off, vP.z + vW.z * off);
    s.scale.setScalar(.12 + .5 * ext);
  });
  vineFrame(w, L, ext, p, 1);
  w.tip.position.copy(vP);
  w.tip.scale.setScalar(.3 + .65 * ext);
}
function tickMoves(dt) {
  // D = outgoing damage multiplier; rate speeds up recharging (Full Blaze).
  const D = S.dmg * (S.ab.power?.() ?? 1), A = S.area, rate = S.ab.rate?.() ?? 1;
  for (const k in S.moves) {
    const w = S.moves[k], P = MOVES[k].stat(w.l), cd = (P.cd || 0) * S.cd;
    if (ORBITS[k]) { tickOrbit(k, w, P, dt, D); continue; }
    if (k === 'aquaring') {
      S.hp = Math.min(S.maxHp, S.hp + P.heal * dt);
      if ((w.t -= dt) <= 0) { w.t = 1.4; ring(2, '#8fe6f4', .9); anim('sparkle', S.x + rand(-1, 1), rand(.5, 2), S.z + rand(-1, 1), .7, 10); }
      continue;
    }
    if ((w.t -= dt * rate) > 0) continue;
    if (k === 'flamethrower') {
      const [t] = nearest(1, 9 * A);
      if (!t) { w.t = .2; continue; }
      w.t = cd;
      S.cones.push({ ang: angTo(t), t: P.dur, tick: 0, len: P.reach * A, dmg: P.dmg * D, st: P.st });
      sfx('flame');
    } else if (k === 'fireblast') {
      const [t] = nearest(1, P.reach);
      if (!t) { w.t = .2; continue; }
      w.t = cd;
      shoot(PS('fireball'), angTo(t), 13, P.dmg * D, 'fire', 1.8, 0, 1.9, 1.1, { explode: P.r * A, st: P.st });
      sfx('ember');
    } else if (k === 'shuriken') {
      const ts = nearest(P.n, P.reach);
      if (!ts.length) { w.t = .2; continue; }
      w.t = cd;
      ts.forEach(t => shoot([PS('star')], angTo(t), 20, P.dmg * D, 'water', 1.2, 0, .8, 1, { st: P.st }));
      sfx('watergun');
    } else if (k === 'whirlpool') {
      const [t] = nearest(1, P.reach);
      if (!t) { w.t = .2; continue; }
      w.t = cd;
      const r0 = P.r * A, m = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ map: PT('vortex'), transparent: true, alphaTest: .4, depthWrite: false }));
      m.scale.set(r0, 1, r0); m.position.set(t.x, .06, t.z); scene.add(m);
      S.zones.push({ x: t.x, z: t.z, r: r0, t: P.dur, tick: 0, every: P.every, dmg: P.dmg * D, st: P.st, mesh: m });
      sfx('splash');
    } else if (k === 'leechseed') {
      const ts = nearest(P.n, P.reach).filter(t => !t.seed);
      if (!ts.length) { w.t = .3; continue; }
      w.t = cd;
      ts.forEach(t => { t.seed = { t: P.dur, tick: 0, dmg: P.dmg * D }; anim(PV('thorn'), t.x, 0, t.z, 1.3, 12); });
      sfx('leaf');
    } else if (k === 'magicleaf') {
      const ts = nearest(P.n, P.reach);
      if (!ts.length) { w.t = .2; continue; }
      w.t = cd;
      ts.forEach((t, i) => shoot([PS('mleaf')], angTo(t) + (i - ts.length / 2) * .35, 12, P.dmg * D, 'grass', 2.4, 0, .8, 1, { home: t, st: P.st }));
      sfx('leaf');
    } else if (k === 'petals') {
      w.t = cd;
      const R = P.r * A;
      for (let i = 0; i < 16; i++) { const a = rand(0, TAU), rr = rand(.5, R); anim(PV('petalburst'), S.x + Math.cos(a) * rr, rand(.3, 2), S.z + Math.sin(a) * rr, 1.3, 12, { cy: .5 }); }
      shock(S.x, S.z, R, P.dmg * D, 'grass', 4, null, P.st);
      sfx('leaf');
    } else if (k === 'rockthrow') {
      const ts = nearest(P.n, P.reach);
      if (!ts.length) { w.t = .2; continue; }
      w.t = cd;
      ts.forEach(t => shoot([PS('rock')], angTo(t), 14, P.dmg * D, 'ground', Math.max(.35, dist(t) / 14), 0, .9, 1, { g: 22, explode: 1.2, st: P.st }));
      sfx('rock');
    } else if (k === 'rockslide') {
      const ts = nearest(P.n, P.reach);
      if (!ts.length) { w.t = .3; continue; }
      w.t = cd;
      ts.forEach((t, i) => S.falls.push({ x: t.x + rand(-.5, .5), z: t.z + rand(-.5, .5), t: .55 + i * .08, t0: .55 + i * .08, dmg: P.dmg * D, r: P.r, st: P.st, mesh: sprite(PS('boulder'), 1.8, 1.8, .5) }));
    } else if (k === 'stoneedge') {
      const [t] = nearest(1, P.reach);
      if (!t) { w.t = .2; continue; }
      w.t = cd;
      for (let i = 0; i < P.n; i++) { const a = i / P.n * TAU, rr = i ? 1.4 * A : 0; anim(PV('stonespike'), t.x + Math.cos(a) * rr, 0, t.z + Math.sin(a) * rr, 2.2, 12); }
      shock(t.x, t.z, P.r * A, P.dmg * D, 'ground', 2, null, P.st);
      sfx('rock');
    } else if (k === 'ember') {
      const ts = nearest(P.n, P.reach);
      if (!ts.length) { w.t = .1; continue; }
      w.t = cd;
      sfx('ember');
      for (const en of ts) shoot(PS('ember'), angTo(en), 18, P.dmg * D, 'fire', 1.5, P.pierce, 1, 1, { st: P.st });
    } else if (k === 'flameburst') {
      const [t] = nearest(1, P.reach);
      if (!t) { w.t = .2; continue; }
      w.t = cd;
      const R = P.r * A;
      flameRing(t.x, t.z, R * .8, 9, 2.4); anim(PV('flame'), t.x, 0, t.z, 3.2, 12); sfx('flame');
      shock(t.x, t.z, R, P.dmg * D, 'fire', 5, null, P.st);
    } else if (k === 'watergun') {
      const ts = nearest(P.n, P.reach);
      if (!ts.length) { w.t = .15; continue; }
      w.t = cd;
      for (const en of ts) S.jets.push({ target: en, left: P.hits, every: 0, dmg: P.dmg * D, pierce: P.pierce, st: P.st });
    } else if (k === 'vinewhip') {
      const reach = P.reach * A, ts = nearest(P.n, reach);
      if (!ts.length) { w.t = .15; continue; }
      w.t = cd;
      sfx('vine');
      ts.forEach((en, i) => S.whips.push(makeVine(angTo(en), Math.max(dist(en) + 1, reach * .7), i % 2 ? -1 : 1, P.dmg * D, P.st)));
    } else if (k === 'stomp') {
      w.t = cd;
      const R = P.r * A;
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; anim(PV('dust'), S.x + Math.cos(a) * R * .7, .1, S.z + Math.sin(a) * R * .7, 1.8, 14); }
      shock(S.x, S.z, R, P.dmg * D, 'ground', 9, '#c9a46a', P.st);
      addShake(.12);
      sfx('stomp');
    } else if (k === 'leaves') {
      w.t = cd;
      const off = rand(0, TAU);
      sfx('leaf');
      for (let i = 0; i < P.n; i++) shoot([PS('leaf')], off + i / P.n * TAU, 13, P.dmg * D, 'grass', .6 * Math.sqrt(A), P.pierce, .85, 1, { st: P.st });
    }
  }
  // Furnace Breath: a cone of moving flames; damage ticks every 0.15 s.
  for (const c of S.cones) {
    c.t -= dt; c.tick -= dt;
    const a = c.ang + rand(-.3, .3), sp = c.len / .45;
    anim(PV('flame'), S.x + Math.sin(a) * .8, .3, S.z + Math.cos(a) * .8, rand(.9, 1.4), 16, { vx: Math.sin(a) * sp, vz: Math.cos(a) * sp });
    if (c.tick <= 0) {
      c.tick = .15;
      for (const en of S.enemies) {
        if (en.dying > 0) continue;
        const d = dist(en), da = Math.abs(Math.atan2(Math.sin(angTo(en) - c.ang), Math.cos(angTo(en) - c.ang)));
        if (d < c.len + en.r && da < .45) hitEnemy(en, c.dmg, 'fire', Math.sin(c.ang) * 2, Math.cos(c.ang) * 2, Math.random() < .3, c.st);
      }
    }
  }
  S.cones = S.cones.filter(c => c.t > 0);
  // Undertow zones: spin, pull monsters inward, damage every 0.3 s.
  for (const zn of S.zones) {
    zn.t -= dt; zn.tick -= dt;
    zn.mesh.rotation.y += dt * 5;
    zn.mesh.material.opacity = Math.min(1, zn.t * 2);
    for (const en of S.enemies) {
      if (en.dying > 0 || en.obj) continue;
      const dx = zn.x - en.x, dz = zn.z - en.z, d = Math.hypot(dx, dz);
      if (d > zn.r + en.r) continue;
      if (!en.boss) { en.kx += dx / (d || 1) * 10 * dt; en.kz += dz / (d || 1) * 10 * dt; }
      if (zn.tick <= 0) hitEnemy(en, zn.dmg, 'water', 0, 0, Math.random() < .3, zn.st);
    }
    if (zn.tick <= 0) zn.tick = zn.every;
    if (zn.t <= 0) { scene.remove(zn.mesh); zn.mesh.material.dispose(); }
  }
  S.zones = S.zones.filter(zn => zn.t > 0);
  // Boulder Rain boulders fall from the sky, then shatter.
  for (const f of S.falls) {
    f.t -= dt;
    f.mesh.position.set(f.x, Math.max(0, f.t / f.t0) * 9 + .6, f.z);
    if (f.t <= 0) {
      scene.remove(f.mesh);
      anim(PV('dust'), f.x, .1, f.z, 2.4, 14);
      shock(f.x, f.z, f.r * S.area, f.dmg, 'ground', 4, null, f.st);
      sfx('rock');
    }
  }
  S.falls = S.falls.filter(f => f.t > 0);
  // Splash Jet: a short burst of droplets re-aimed at the moving target every 50 ms.
  for (const j of S.jets) {
    if ((j.every -= dt) > 0) continue;
    j.every = .05; j.left--;
    const tx = j.target.dying > 0 ? S.x + Math.sin(yaw) : j.target.x, tz = j.target.dying > 0 ? S.z + Math.cos(yaw) : j.target.z;
    const a = Math.atan2(tx - S.x, tz - S.z) + rand(-.04, .04);
    shoot([PS('droplet')], a, 26, j.dmg, 'water', .8, j.pierce, .6, .9, { st: j.st });
    sfx('watergun');
    if (Math.random() < .3) anim(PV('splash'), S.x + Math.sin(a) * .8, .5, S.z + Math.cos(a) * .8, .9, 18);
  }
  S.jets = S.jets.filter(j => j.left > 0);
  // Tendril Lash: extend then retract along a curve; hits everything near the vine at full reach.
  for (const w of S.whips) {
    w.t += dt;
    const p = Math.min(1, w.t / w.dur), ext = Math.sin(p * Math.PI), L = w.len * ext;
    const dx = Math.sin(w.ang), dz = Math.cos(w.ang);
    layVine(w, L, ext, p);
    if (ext > .75) for (const en of S.enemies) {
      if (en.dying > 0 || w.hit.has(en)) continue;
      const ex = en.x - S.x, ez = en.z - S.z, along = ex * dx + ez * dz, off = Math.abs(ex * -dz + ez * dx);
      if (along > 0 && along < L + en.r && off < .7 + en.r) { w.hit.add(en); hitEnemy(en, w.dmg, 'grass', dx * 6, dz * 6, true, w.st); }
    }
    if (p >= 1) { w.parts.forEach(s => scene.remove(s)); w.mesh.geometry.dispose(); w.done = true; }
  }
  S.whips = S.whips.filter(w => !w.done);
}
function useUlt() {
  if (state !== 'play' || S.ult < S.ultNeed) return;
  S.ult = 0;
  const A = S.area, D = S.dmg * (S.ab.power?.() ?? 1);
  if (S.type === 'fire') S.pillars = [[0, 6], [.4, 11], [.4, 16]].map(([d, r]) => ({ d, r: r * A, dmg: 130 * D }));
  // a new Tidal Wave replaces one still rolling: remove the old wave's sprites or they stay on screen for good
  if (S.type === 'water' && S.wave) S.wave.parts.forEach(p => scene.remove(p));
  if (S.type === 'water') S.wave = { r: 1, max: 26 * A, dmg: 200 * D, hit: new Set(), parts: Array.from({ length: 28 }, () => sprite(PV('wave').mats[0], 3, 3, .05)) };
  if (S.type === 'grass') {
    S.hp = Math.min(S.maxHp, S.hp + S.maxHp * .5);
    for (const en of S.enemies) if (en.dying <= 0 && dist(en) < 15 * A) { anim(PV('thorn'), en.x, 0, en.z, en.boss ? 5 : 2.4, 12); hitEnemy(en, 180 * D, 'grass', 0, 0, false, 1); }
    for (let i = 0; i < 12; i++) anim('sparkle', S.x + rand(-1.5, 1.5), rand(.5, 2.5), S.z + rand(-1.5, 1.5), .8, 10);
    ring(15 * A, '#a6e05a', .7);
  }
  if (S.type === 'ground') {
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; anim(PV('dust'), S.x + Math.cos(a) * 9 * A, .1, S.z + Math.sin(a) * 9 * A, 3, 12); anim(PV('dust'), S.x + Math.cos(a) * 17 * A, .1, S.z + Math.sin(a) * 17 * A, 3.6, 9); }
    shock(S.x, S.z, 22 * A, 240 * D, 'ground', 24, '#c9a46a', 1);
  }
  banner(`${S.a.names[S.stage]} used ${ULTS[S.type].name}!`);
  addShake(.6);
  sfx('ult_' + S.type);
}
function tickUlts(dt) {
  if (S.pillars.length && (S.pillars[0].d -= dt) <= 0) {
    const p = S.pillars.shift();
    flameRing(S.x, S.z, p.r * .9, Math.round(p.r * 2.2), 3.6);
    shock(S.x, S.z, p.r, p.dmg, 'fire', 10, '#ff8a2a', 1);
    addShake(.3);
  }
  const w = S.wave;
  if (w) {
    w.r += 24 * dt;
    const wv = PV('wave').mats, frame = wv[Math.floor(S.t * 10) % wv.length];
    w.parts.forEach((s, i) => { const a = i / w.parts.length * TAU; s.material = frame; s.position.set(S.x + Math.cos(a) * w.r, 0, S.z + Math.sin(a) * w.r); });
    for (const en of S.enemies) {
      if (en.dying > 0 || w.hit.has(en)) continue;
      const dx = en.x - S.x, dz = en.z - S.z, d = Math.hypot(dx, dz) || 1;
      if (d < w.r + en.r) {
        w.hit.add(en);
        hitEnemy(en, w.dmg, 'water', dx / d * 28, dz / d * 28, true, S.ab.waveFreeze ? 0 : 1);
        if (S.ab.waveFreeze && en.dying <= 0 && !en.obj) freeze(en, en.boss ? .6 : 1.8);
      }
    }
    if (w.r >= w.max) { w.parts.forEach(s => scene.remove(s)); S.wave = null; }
  }
}
