// =====================================================================
// Combat: hits, status effects, moves and ultimates
// =====================================================================
// Hooks: the partner's ability and its final evolution answer the same calls.
const each = (k, ...a) => { S.ab[k]?.(...a); S.path?.[k]?.(...a); };
const prod = (k, ...a) => (S.ab[k]?.(...a) ?? 1) * (S.path?.[k]?.(...a) ?? 1);
const field = k => (S.ab[k] ?? 1) * (S.path?.[k] ?? 1);
const myStatus = () => S.path?.status || partnerStatus(S.a);
const power = () => S.dmg * prod('power');
const rank = en => en.boss || en.mini ? 'boss' : en.elite || en.rare ? 'elite' : 'normal';
// All healing goes through here, so difficulty can make it scarcer.
function heal(v) { S.hp = Math.min(S.maxHp, S.hp + v * S.D.heal); }

// st = chance to leave this element's status (see inflict).
function hitEnemy(en, dmg, el, kx = 0, kz = 0, fx = true, st = 0) {
  if (en.dying > 0 || en.under) return;
  const m = en.boss ? Math.max(BAL.bossResist, eff(el, en.el)) : eff(el, en.el), crit = !en.obj && Math.random() < S.crit, dealt = dmg * m * takeMul(en, el) * (crit ? BAL.crit : 1);
  scored(en, dealt);
  en.hp -= dealt;
  en.flash = .12;
  sfx(m > 1 ? 'super' : m < 1 ? 'weak' : 'hit');
  const k = (en.boss ? .08 : en.mini ? .15 : en.elite || en.def?.role === 'tank' ? .5 : 1) * (el === 'water' ? field('knock') : 1);
  en.kx += kx * k; en.kz += kz * k;
  if (fx && Math.random() < .6) anim(el === S.type ? PV(HIT_FX[el]) : HIT_FX[el], en.x + rand(-.3, .3), .2, en.z + rand(-.3, .3), en.boss ? 2.4 : 1.4, 16);
  if (m > 1 || crit) {
    if (Math.random() < .5) anim('spark', en.x, en.size * .45, en.z, crit ? 1.9 : 1.4, 16, { cy: .5 });
    if (m > 1 && S.t - S.lastPop > .6) { S.lastPop = S.t; popText(en.x, en.size * .9, en.z, 'Super effective!', '#ffe36e'); }
  }
  // Floating damage numbers, capped so big fights don't flood the page. Critical hits always show.
  if (fx && SET.dmgNums && !en.obj && (crit || S.t - S.lastNum > .05)) { S.lastNum = S.t; popText(en.x + rand(-.4, .4), en.size * .7, en.z, Math.round(dealt) + (crit ? '!' : ''), crit ? '#ff9a5a' : m > 1 ? '#ffe36e' : m < 1 ? '#c9cdd8' : '#ffffff', crit ? 'dmg big crit' : m > 1 ? 'dmg big' : 'dmg'); }
  if (st) inflict(en, el, dmg, st);
  each('hit', en, el, crit);
  holdRare(en);
  if (en.hp <= 0) killEnemy(en);
}
// Damage counts only up to the HP a monster had left. Hurting a boss also charges the ultimate.
function scored(en, dealt) {
  if (en.obj) return;
  const d = Math.min(Math.max(0, en.hp), dealt); S.dmgDone += d;
  if (en.boss) chargeUlt(d / en.maxHp * BAL.ult.boss);
}
const chargeUlt = v => { S.ult = Math.min(S.ultNeed, S.ult + v * (S.ulting ? BAL.ult.echo : 1)); };
function killEnemy(en) {
  en.dying = .3;
  if (en.pod) { podBroken(en); return; }
  if (en.solid) { anim('dust', en.x, .1, en.z, en.size * 1.2, 14); sfx('rock'); bump('stone'); if (S.arena) return; if (coinRatio() && Math.random() < .5) dropCoin(en.x, en.z, 2); else dropGem(en.x, en.z, 3); return; }
  // Crates: mostly a coin or a berry, sometimes a magnet, bomb or shield.
  if (en.obj) { anim('dust', en.x, .1, en.z, 1.8, 14); sfx('crate'); if (coinRatio() && Math.random() < .55) dropCoin(en.x, en.z, 2); else dropItem(en.x, en.z); return; }
  each('kill', en);
  if (en.ice) { scene.remove(en.ice); en.ice = null; }
  S.kills++;
  S.streak = S.t - S.lastKill < 2.5 ? S.streak + 1 : 1; S.lastKill = S.t; S.bestStreak = Math.max(S.bestStreak, S.streak);
  if (!en.boss) chargeUlt(en.mini ? 12 : en.elite ? 3 : 1);
  sfx('pop');
  PROG.kills[en.kind] = (PROG.kills[en.kind] || 0) + 1;
  if (en.elite) { S.elites++; bump('elite'); if (en.affix === 'volatile') danger(en.x, en.z, 3.6, { arm: .8, dmg: en.dmg * 1.2, el: en.el }); }
  if (en.boss) S.bosses.push(en.kind);
  anim('dust', en.x, .1, en.z, en.boss ? 5 : 1.8, 14);
  if (en.boss || en.mini) nextBossBar(en);
  if (S.arena) { dropGem(en.x, en.z, en.xp); arenaKill(en); checkUnlocks(); return; }
  // Bosses leave a Star Candy, a berry and coins; the first win at an altar also leaves a free chest.
  if (en.boss) {
    dropItem(en.x + 1, en.z, 'candy'); dropItem(en.x - 1, en.z, 'berry'); dropCoin(en.x, en.z - 1, BAL.coins.boss);
    if (en.firstChest) addChest(en.x, en.z + 1.5, 'free', 4); if (en.altar) en.altar.readyAt = S.t + ALTAR_RESET;
    setFlag('bossBeaten'); if (S.t - en.born < 60) PROG.fast[en.kind] = (PROG.fast[en.kind] || 0) + 1;
  }
  checkUnlocks();
  // The one item monsters can drop: the ultra rare Time Crystal.
  if (crystalsLeft() && Math.random() < (en.boss ? .08 : en.elite ? .01 : .0005)) dropItem(en.x + .8, en.z + .8, 'time');
  // A monster drops experience or a wild coin, never both (elites and bosses drop both).
  if (en.elite || en.boss) { dropGem(en.x, en.z, en.xp); if (en.elite) dropCoin(en.x + .6, en.z, 3); }
  else if (Math.random() < coinRatio() / (1 + coinRatio())) dropCoin(en.x, en.z, en.xp >= 5 ? 2 : 1);
  else dropGem(en.x, en.z, en.xp);
  if (en.boss) {
    banner(`${en.def.name} fainted!`, `It left ${en.firstChest ? 'a Star Candy, coins and a free chest' : 'a Star Candy and coins'}. Its altar recharges in ${ALTAR_RESET} s`);
  }
}
// Healing Bloom (Mossaur): a flower patch that heals you while you stand by it.
function plantBloom([x, z] = [S.x, S.z]) {
  const m = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ color: '#8fe06a', transparent: true, opacity: .45, depthWrite: false }));
  m.scale.setScalar(2.4); m.position.set(x, .07, z); scene.add(m);
  S.blooms.push({ x, z, t: AB.bloom.life, mesh: m });
  for (let i = 0; i < 6; i++) anim('petalburst', x + rand(-1.5, 1.5), .4, z + rand(-1.5, 1.5), 1.2, 8, { cy: .5 });
  sfx('heal');
}
function setFlag(f) {
  if (PROG[f]) return;
  PROG[f] = true;
  saveProg();
  const outfits = Object.values(TRAINERS).filter(t => t.req === f);
  if (outfits.length) { S.newUnlocks.push(`${outfits.length} trainer outfit${outfits.length > 1 ? 's' : ''}`); setTimeout(() => { banner('New trainer outfit unlocked!', OUTFITS.find(o => o.req === f).how); sfx('unlock'); }, 1200); }
}
function shock(cx, cz, r, dmg, el, knock, fxRing, st = 0) {
  if (fxRing) ring(r, fxRing, .55);
  for (const en of S.enemies) {
    const dx = en.x - cx, dz = en.z - cz, d = Math.hypot(dx, dz) || 1;
    if (d < r + en.r) hitEnemy(en, dmg, el, dx / d * knock, dz / d * knock, true, st);
  }
}
// When the last healing pod breaks, Bramblegore loses its breath.
function podBroken(en) {
  if (en.ice) { scene.remove(en.ice); en.ice = null; }
  anim('leafburst', en.x, .2, en.z, 2.6, 13); sfx('pop');
  if (en.owner.dying <= 0 && !S.enemies.some(o => o.pod && o.dying <= 0 && o.owner === en.owner)) { if (en.owner.br) en.owner.br.gen = null; winded(en.owner, 4); }
}
function jump() {
  if (state !== 'play' || S.py > groundH(S.x, S.z) + .05) return;
  S.pv = 10; S.jumped = true; sfx('jump');
}
function dash() {
  if (state !== 'play' || S.dashCd > 0) return;
  S.dashT = S.ab.dashTime || .2; S.dashCd = 1.4;
  sfx('dash');
}
// Damage to you. el = the monster's type: one that is strong against yours hurts more, one you resist hurts less.
const takenMul = el => { const m = el && el !== 'none' ? eff(el === 'rock' ? 'ground' : el, S.type === 'ground' ? 'rock' : S.type) : 1; return m > 1 ? BAL.taken.strong : m < 1 ? BAL.taken.weak : 1; };
const armorCut = a => 1 - a / (a + BAL.armorSoft);
function hurt(d, el) {
  if (S.inv > 0 || S.shield > 0 || S.dashT > 0) return false;
  d = S.ab.hurt?.(d) ?? d;
  if (d > 0) d = S.path?.hurt?.(d) ?? d;
  S.inv = BAL.hurtGap;
  if (d <= 0) return false; // blocked (Rock Shell)
  const m = takenMul(el);
  d = Math.max(1, d * m * armorCut(S.armor));
  S.hp -= d; S.hits++; (S.hurtBy ||= {})[el] = (S.hurtBy[el] || 0) + d;
  S.lastHit = S.t;
  if (d > S.maxHp * .08) popText(S.x + rand(-.4, .4), 2.4, S.z, '−' + Math.round(d), m > 1 ? '#ff5a4a' : '#ffb0a0', 'dmg big');
  sfx('hurt');
  $('#hurt').style.opacity = 1;
  setTimeout(() => $('#hurt').style.opacity = 0, 120);
  if (S.hp <= 0) endRun(false);
  return true;
}

// ---------- status effects ----------
function inflict(en, el, dmg, chance) {
  if (en.obj || en.dying > 0 || Math.random() >= chance * prod('stMul', el) * (S.stBonus || 1)) return;
  afflict(en, el === S.type ? myStatus() : EL_STATUS[el], dmg);
}
function afflict(en, kind, dmg) {
  if (en.obj || en.dying > 0) return;
  if (kind !== 'chill') bump(kind);
  const dot = S.dotMul || 1;
  switch (kind) {
    case 'scald': if (Math.random() < .3) anim('steam', en.x, en.size * .6, en.z, 1, 9, { cy: .3 }); // falls through: steamburn works like burn
    case 'burn': { const b = en.burn ||= { t: 0, tick: .5, dps: 0 }; b.t = ST.burn.t + (S.ab.burnExtra || 0); b.dps = Math.max(b.dps, dmg * ST.burn.dps * field('burnMul') * dot); break; }
    case 'poison': { const p = en.poison ||= { t: 0, tick: .5, n: 0, dps: 0 }; p.t = ST.poison.t; p.n = Math.min(S.path?.stacks || ST.poison.stacks, p.n + 1); p.dps = Math.max(p.dps, dmg * ST.poison.dps * field('poisonMul') * dot); break; }
    case 'chill': { if (en.freeze > 0) break; const c = en.chill ||= { t: 0, n: 0 }; c.t = ST.chill.t; c.n += field('chillStep'); if (c.n >= ST.chill.need) freeze(en, ST.freeze.t); break; }
    case 'daze': hold(en, 'daze', ST.daze.t * field('dazeMul')); break;
    case 'soak': en.soak = ST.soak.t; break;
    case 'melt': en.melt = ST.melt.t; break;
    case 'mist': if (hold(en, 'conf', ST.mist.t)) en.cdir = rand(0, TAU); break;
    case 'seed': if (!en.seed) en.seed = { t: ST.seed.t, tick: 0, dmg: dmg * ST.seed.dps * dot }; break;
  }
}
// Everything that stops a monster (freeze, daze) or turns it away (vapour) goes through here. Afterwards it is immune for a while,
// and each repeat within `memory` seconds is shorter; elites and bosses more so. Nothing can be locked in place for good.
function hold(en, kind, secs) {
  const C = BAL.hold[rank(en)];
  if (S.t < (en.safeT || 0)) return 0;
  if (S.t - (en.heldT ?? -99) > BAL.hold.memory) en.holds = 0;
  const t = Math.max(BAL.hold.min, secs * C.len * C.fade ** en.holds);
  en.holds++; en.heldT = S.t; en.safeT = S.t + t + C.guard;
  return en[kind] = t;
}
function freeze(en, secs) {
  en.chill = null;
  if (!hold(en, 'freeze', secs)) return;
  sfx('freeze'); bump('freeze'); each('froze', en);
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
  if (!grounded || S.arena || !onWater(S.x, S.z)) return;
  if (!S.wetT) { const fx = WATER_FX[S.type]; popText(S.x, 2.6, S.z, fx.text, fx.c); sfx('splash'); }
  S.wetT = WET_TIME;
}
// open = a boss catching its breath, shell = a boss curled up, guarded = standing behind a tank, stony = elite with a crust.
const takeMul = (en, el) => (wetFx().dmg ?? 1) * affOf(S.biome, el) * (en.freeze > 0 ? ST.freeze.take : 1) * (en.soak > 0 ? ST.soak.take : 1) * (en.melt > 0 ? ST.melt.take : 1)
  * (en.open > 0 ? 1.5 : 1) * (en.shell ? .35 : 1) * (en.guarded > S.t ? .65 : 1) * (en.affix === 'stony' ? .7 : 1) * prod('dmgTo', en, el);
// Damage over time: no knockback, sound or new statuses.
function dotHit(en, dmg, el) {
  if (en.dying > 0) return;
  const dealt = dmg * eff(el, en.el) * takeMul(en, el);
  scored(en, dealt); en.hp -= dealt;
  holdRare(en);
  if (en.hp <= 0) killEnemy(en);
}
// Ticks a monster's statuses and returns its speed factor (0 while frozen or dazed).
function tickStatus(en, dt) {
  const b = en.burn, p = en.poison;
  if (b) { b.t -= dt; if ((b.tick -= dt) <= 0) { b.tick = .5; dotHit(en, b.dps * .5, 'fire'); } if (b.t <= 0) en.burn = null; }
  if (p) { p.t -= dt; if ((p.tick -= dt) <= 0) { p.tick = .5; dotHit(en, p.dps * p.n * .5, 'grass'); } if (p.t <= 0) en.poison = null; }
  if (en.chill && (en.chill.t -= dt) <= 0) en.chill = null;
  if (en.freeze > 0 && (en.freeze -= dt) <= 0) thaw(en);
  if (en.daze > 0) en.daze -= dt;
  if (en.soak > 0) en.soak -= dt;
  if (en.melt > 0) en.melt -= dt;
  if (en.conf > 0) en.conf -= dt;
  if (en.open > 0) en.open -= dt;
  if (en.dying <= 0 && S.anims.length < 110) {
    if (en.burn && Math.random() < dt * 1.6) anim(PV('flame'), en.x + rand(-.3, .3), .1, en.z + rand(-.3, .3), en.size * .42, 14);
    else if (en.poison && Math.random() < dt * 1.6) anim('poisonbub', en.x + rand(-.4, .4), en.size * .5, en.z + rand(-.4, .4), .7, 8, { cy: .5 });
    if ((en.daze > 0 || en.open > 0) && Math.random() < dt * 2.5) anim('dazed', en.x, en.size * .9, en.z, en.size * .35, 10, { cy: .5 });
  }
  if (en.freeze > 0 || en.daze > 0) return 0;
  const r = rank(en);
  return (en.chill ? BAL.slow.chill[r] : en.soak > 0 ? BAL.slow.soak[r] : 1) * (en.haste > S.t ? 1.25 : 1);
}
// Patches on the ground that hurt monsters: Ember Trail embers, toxic puddles. At most 24.
function addPatch(x, z, el, life, dmg) { S.patches.push({ x, z, el, dmg, t: life, tick: 0 }); if (S.patches.length > 24) S.patches.shift(); }
// Patches, and faint bursts queued so chain reactions spread over a few frames.
function tickExtras(dt) {
  for (const p of S.patches) {
    p.t -= dt;
    if ((p.tick -= dt) > 0) continue;
    p.tick = .4;
    for (const en of S.enemies) if (en.dying <= 0 && !en.obj && Math.abs(en.x - p.x) < 4 && Math.hypot(en.x - p.x, en.z - p.z) < 1.2 + en.r) hitEnemy(en, p.dmg * S.dmg, p.el, 0, 0, false, p.el === 'fire' ? 1 : .35);
    if (S.anims.length < 120) { if (p.el === 'fire') anim(PV('flame'), p.x + rand(-.3, .3), 0, p.z + rand(-.3, .3), .9, 12); else anim('poisonbub', p.x + rand(-.8, .8), .2, p.z + rand(-.8, .8), .9, 8, { cy: .5 }); }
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
// The n nearest monsters within range, nearest first.
function nearest(n, range) {
  const out = [], r2 = range * range;
  for (const en of S.enemies) {
    if (en.obj || en.dying > 0 || en.under) continue;
    const d2 = en.d2 = (en.x - S.x) ** 2 + (en.z - S.z) ** 2;
    if (d2 >= r2 || (out.length === n && d2 >= out[n - 1].d2)) continue;
    let i = Math.min(out.length, n - 1);
    while (i > 0 && out[i - 1].d2 > d2) { out[i] = out[i - 1]; i--; }
    out[i] = en;
  }
  return out;
}
// opts: home (target to steer toward), arc (lob height), explode (blast radius on hit or expiry).
// Shots fly in 3D, in world height (not lifted onto the terrain): launched from the partner, aimed at the target's height,
// pulled down by gravity (g by element, opts.g overrides) and stopped by hills.
const SHOT_G = { fire: 3, water: 7, grass: 0, ground: 10 };
function aimTarget(ang, range) {
  let best = null, bd = range;
  for (const en of S.enemies) {
    if (en.obj || en.dying > 0 || en.under) continue;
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
  if (S.eshots.length > 90) return;
  const m = sprite(SM[ESHOT_ART[en.el]], 1.2, 1.2, .5), y0 = groundH(en.x, en.z) + 1.2, toYou = Math.atan2(S.x - en.x, S.z - en.z);
  m.userData.flat = true;
  m.position.set(en.x, y0, en.z);
  // Shots aimed your way climb or drop to your height; the rest of a volley flies level.
  const aimed = Math.abs(Math.atan2(Math.sin(toYou - ang), Math.cos(toYou - ang))) < .5, T = Math.hypot(S.x - en.x, S.z - en.z) / speed;
  S.eshots.push({ mesh: m, x: en.x, z: en.z, yy: y0, vy: aimed ? (groundH(S.x, S.z) + 1 - y0) / Math.max(.2, T) : 0, vx: Math.sin(ang) * speed, vz: Math.cos(ang) * speed, life: 3.5, dmg: en.dmg * (en.boss ? .45 : BAL.shots.dmg), el: en.el });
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
      if (Math.abs(en.x - x) < 3 && en.dying <= 0 && S.t - (en.orbT[k] || 0) > P.every && Math.hypot(en.x - x, en.z - z) < en.r + .5) { en.orbT[k] = S.t; sfx(snd); hitEnemy(en, dmg, el, Math.cos(a) * 3, Math.sin(a) * 3, true, P.st); }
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
  const D = power(), A = S.area, rate = prod('rate');
  for (const k in S.moves) {
    const w = S.moves[k], P = MOVES[k].stat(w.l), cd = (P.cd || 0) * S.cd;
    if (ORBITS[k]) { tickOrbit(k, w, P, dt, D); continue; }
    if (k === 'aquaring') {
      heal(P.heal * dt);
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
      ts.forEach(t => shoot([PS('star')], angTo(t), 20, P.dmg * D, 'water', 1.2, P.pierce, .8, 1, { st: P.st }));
      sfx('watergun');
    } else if (k === 'whirlpool') {
      const [t] = nearest(1, P.reach);
      if (!t) { w.t = .2; continue; }
      w.t = cd;
      const r0 = P.r * A, m = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ map: PT('vortex'), transparent: true, alphaTest: .4, depthWrite: false }));
      m.scale.set(r0, 1, r0); m.position.set(t.x, .06, t.z); scene.add(m);
      if (S.zones.length > 1) S.zones[0].t = Math.min(S.zones[0].t, .3); // two vortexes at most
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
// Everything the ultimate defeats while S.ulting is set charges the next one only a little (BAL.ult.echo).
function useUlt() {
  if (state !== 'play' || S.ult < S.ultNeed) return;
  S.ult = 0; S.ults++; S.ulting = true;
  const A = S.area, D = power(), U = BAL.ult[S.type];
  if (S.type === 'fire') S.pillars = U.rings.map((r, i) => ({ d: i ? .4 : 0, r: r * A, dmg: U.dmg * D }));
  // a new Tidal Wave replaces one still rolling: remove the old wave's sprites or they stay on screen for good
  if (S.type === 'water' && S.wave) S.wave.parts.forEach(p => scene.remove(p));
  if (S.type === 'water') S.wave = { r: 1, max: U.r * A, dmg: U.dmg * D, hit: new Set(), parts: Array.from({ length: 28 }, () => sprite(PV('wave').mats[0], 3, 3, .05)) };
  if (S.type === 'grass') {
    heal(S.maxHp * U.heal);
    for (const en of S.enemies) if (en.dying <= 0 && dist(en) < U.r * A) { anim(PV('thorn'), en.x, 0, en.z, en.boss ? 5 : 2.4, 12); afflict(en, 'poison', U.dmg * D * .4); hitEnemy(en, U.dmg * D, 'grass', 0, 0, false, 0); }
    for (let i = 0; i < 12; i++) anim('sparkle', S.x + rand(-1.5, 1.5), rand(.5, 2.5), S.z + rand(-1.5, 1.5), .8, 10);
    ring(U.r * A, '#a6e05a', .7);
  }
  if (S.type === 'ground') {
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; anim(PV('dust'), S.x + Math.cos(a) * 7 * A, .1, S.z + Math.sin(a) * 7 * A, 3, 12); anim(PV('dust'), S.x + Math.cos(a) * 13 * A, .1, S.z + Math.sin(a) * 13 * A, 3.6, 9); }
    shock(S.x, S.z, U.r * A, U.dmg * D, 'ground', 22, '#c9a46a', 1);
  }
  S.ulting = false;
  banner(`${S.a.names[S.stage]} used ${ULTS[S.type].name}!`);
  addShake(.6);
  sfx('ult_' + S.type);
}
function tickUlts(dt) {
  S.ulting = true;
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
        hitEnemy(en, w.dmg, 'water', dx / d * 24, dz / d * 24, true, S.ab.waveFreeze ? 0 : 1);
        if (en.dying > 0 || en.obj) continue;
        if (S.ab.waveFreeze) freeze(en, ST.freeze.t); else if (myStatus() === 'chill') { afflict(en, 'chill'); afflict(en, 'chill'); }
      }
    }
    if (w.r >= w.max) { w.parts.forEach(s => scene.remove(s)); S.wave = null; }
  }
  S.ulting = false;
}
