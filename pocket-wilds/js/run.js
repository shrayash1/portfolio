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
  if (S?.arena?.wave && !S.arena.won) PROG.streak.now = 0; // leaving a lost arena early ends the winning streak too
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
  for (const Z of [...S.dangers]) dropDanger(Z);
  if (S.arena) dropArena();
  if (S.wave) S.wave.parts.forEach(p => scene.remove(p));
}
// opts: diff (BAL.diff key), arena (ARENAS key), rule (RULES key: today's daily challenge). All of it is fixed for the whole run.
function newRun(pid, opts = {}) {
  clearRun();
  const a = PARTNERS[pid], type = a.type, diff = opts.diff || 'normal', D = { ...BAL.diff[diff] }, rule = RULES[opts.rule];
  if (rule) { D.bank = BAL.daily.bank; D.bosses = BAL.daily.bosses; rule.d(D); }
  S = { sap: 0,
    pid, type, a, t: 0, kills: 0, level: 1, xp: 0, need: 10, ult: 0, ultNeed: a.ultNeed, stage: 0,
    D, diff, mode: opts.arena ? 'arena' : 'survival', daily: opts.rule || null, newAch: [], arena: null, path: null, crit: a.crit, ults: 0, hits: 0, elites: 0, bosses: [],
    base: { maxHp: a.hp, dmg: a.dmg, spd: a.spd, armor: a.armor, regen: a.regen, area: 1, cd: 1, crit: a.crit }, vx: 0, vz: 0, slowT: 0,
    budget: 2, pack: null, alive: 0, hunts: 0, shotT: 0, dangers: [],
    hp: a.hp, maxHp: a.hp, spd: a.spd, armor: a.armor, dmg: a.dmg, cd: 1, area: 1, magnet: 3, regen: a.regen,
    x: 0, z: 0, bx: 1.2, bz: 1.6, bBack: false, bRight: false, inv: 0, pillars: [], moving: false, faceBack: false, faceRight: false, view: 'front',
    bagUsed: 0, used: {}, ball: null, newUnlocks: [], lastSave: 0, ultWasReady: false,
    moves: { [a.move]: { l: 1, t: .5, a: 0 } }, traits: {},
    enemies: [], shots: [], gems: [], fx: [], anims: [], orbs: {}, whips: [], jets: [], cones: [], zones: [], falls: [], eshots: [], wave: null,
    patches: [], bursts: [], blooms: [], rareK: rollRare(D), rareT: rand(30, 120), py: groundH(0, 0), pv: 0, camY: groundH(0, 0), dashT: 0, dashCd: 0, mx: 0, mz: 1, art: artFor(a.style), ab: ABILITIES[a.ability],
    hurtBy: {}, lastHit: -9, shield: 0, lastSummon: -9, crateT: 0,
    spawnT: 0, bossN: 0, pendingLv: 0, boss: null, lastPop: 0,
    fog: (() => { const f = canvas(128), x = f.getContext('2d'); x.fillStyle = 'rgba(20,26,40,.86)'; x.fillRect(0, 0, 128, 128); return f; })(), seen: new Uint8Array(SEEN_N * SEEN_N), fogT: 0,
    runLen: RUN_LENGTH, biome: BIOMES[0], coins: 0, wetT: 0, opened: 0, nextHorde: 75, regionName: '', held: {}, dmgDone: 0, lastNum: 0, streak: 0, bestStreak: 0, lastKill: -9, rerolls: D.rerolls, skips: 2,
  };
  if (opts.rule) S.runLen = BAL.daily.secs;
  if (opts.arena) setupArena(opts.arena);
  S.ab.init?.();
  rule?.me?.();
  if (shieldMesh) shieldMesh.visible = shellMesh.visible = false;
  yaw = Math.PI; pitch = .36; shake = 0;
  clearTimeout(bannerTimer); $('#banner').classList.remove('show');
  if (!S.arena) {
  for (let i = 0; i < 60; i++) spawnCrate();
  for (let i = 0; i < 90; i++) spawnStone();
  // Interactables (E): boss altars call that boss; chests give an item, for wild coins unless they are the rare free kind. Each works once.
  S.altars = BOSS_ORDER.map(b => { const [x, z] = pointInType(WILD[b].el, 30); return { kind: 'boss', boss: b, x, z, used: false, mesh: sprite(DECOR_MATS.altar, 2.6, 2.6, .04) }; });
  S.altars.forEach(a => a.mesh.position.set(a.x, 0, a.z));
  for (let i = 0; i < 22; i++) { const [x, z] = spawnPoint(10, WORLD_R * 1.7); addChest(x, z, 'chest'); }
  for (let i = 0; i < 3; i++) { const [x, z] = spawnPoint(25, WORLD_R * 1.7); addChest(x, z, 'free'); }
  } else S.altars = [];
  $('#ultname').textContent = ULTS[type].name;
  $('#ptype').textContent = cap(type);
  $('#ptype').style.background = TYPE_COLOR[type];
  setPortrait();
  const sid = partnerStatus(a); $('#pstatus').textContent = STATUS[sid].name; $('#pstatus').style.background = STATUS[sid].color;
  $('#bossbar').hidden = true; $('#bosstag').textContent = '';
  $('#diffchip').textContent = S.daily ? 'Daily' : D.tag; $('#diffchip').style.setProperty('--c', S.daily ? '#c9a0f0' : D.c);
  renderKit(); renderBag();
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
