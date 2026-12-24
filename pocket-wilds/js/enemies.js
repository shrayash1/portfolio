// =====================================================================
// How monsters think: danger zones, roles, elite affixes, boss patterns
// =====================================================================

// ---------- danger zones ----------
// Every big attack is drawn on the ground before it lands. The pale shape is where it will hit; the solid part filling it is the countdown.
// shape: circle (default), line (ang, len; r is its half width) or wave (a ring rolling outward to r: jump or dash through it).
// arm = seconds of warning, linger = seconds it stays as a pool, both = also hurts monsters, pull = drags you to its centre,
// core = only this far from the centre hurts, onHit() when it hits you, end(z) when it strikes, fx = effect drawn when it strikes.
const lineGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, .5);
const zoneMesh = (geo, color, opacity, map) => {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, depthTest: false, map: map || null }));
  m.renderOrder = -1; scene.add(m); return m; // under every sprite, over the ground
};
const POOL = { fire: '#ff8a2a', water: '#4a9be8', grass: '#9a5fd0', rock: '#b08a5a' };
function danger(x, z, r, o = {}) {
  if (S.dangers.length > 44) return;
  const line = o.shape === 'line', wave = o.shape === 'wave', geo = line ? lineGeo : wave ? ringGeo : discGeo, arm = o.arm ?? 1;
  const Z = { x, z, r, ...o, arm, arm0: arm, tick: 0, t: o.linger || 0, R: wave ? 1 : r, mesh: zoneMesh(geo, wave ? POOL[o.el] : '#ff3b2f', wave ? .85 : .22), fill: wave ? null : zoneMesh(geo, '#ff5a3a', .4) };
  for (const m of [Z.mesh, Z.fill]) if (m) { m.position.set(x, .1, z); if (line) m.rotation.y = o.ang; }
  if (line) Z.mesh.scale.set(r * 2, 1, o.len); else Z.mesh.scale.set(Z.R, 1, Z.R);
  S.dangers.push(Z);
  return Z;
}
function dropDanger(Z) { for (const m of [Z.mesh, Z.fill]) if (m) { scene.remove(m); m.material.dispose(); } Z.gone = true; }
function inZone(Z, x, z, pad = .35) {
  const dx = x - Z.x, dz = z - Z.z;
  if (Z.shape === 'line') { const s = Math.sin(Z.ang), c = Math.cos(Z.ang), along = dx * s + dz * c; return along > -pad && along < Z.len + pad && Math.abs(dx * c - dz * s) < Z.r + pad; }
  return Math.hypot(dx, dz) < (Z.core && Z.arm <= 0 ? Z.core : Z.r) + pad;
}
function strike(Z) {
  const n = Z.shape === 'line' ? Math.ceil(Z.len / 2.4) : Math.min(9, Math.ceil(Z.r * 1.5));
  if (Z.fx) for (let i = 0; i < n; i++) {
    const a = i / n * TAU, k = Z.shape === 'line' ? (i + .5) / n * Z.len : 0;
    anim(Z.fx, Z.x + (k ? Math.sin(Z.ang) * k : Math.cos(a) * Z.r * .6), 0, Z.z + (k ? Math.cos(Z.ang) * k : Math.sin(a) * Z.r * .6), Z.big || 2.2, 13);
  }
  if (Z.shake) { addShake(Z.shake); sfx('stomp'); }
  if (Z.dmg && inZone(Z, S.x, S.z) && hurt(Z.dmg, Z.el)) Z.onHit?.();
  if (Z.both) for (const en of S.enemies) if (!en.obj && en.dying <= 0 && inZone(Z, en.x, en.z, en.r)) hitEnemy(en, Z.both, Z.el === 'rock' ? 'ground' : Z.el, 0, 0, true, .6);
  Z.end?.(Z);
}
function tickDangers(dt) {
  for (const Z of S.dangers) {
    if (Z.shape === 'wave') {
      Z.R += Z.speed * dt; Z.mesh.scale.set(Z.R, 1, Z.R); Z.mesh.material.opacity = .9 * Math.min(1, (Z.r - Z.R) / 4 + .15);
      const d = Math.hypot(S.x - Z.x, S.z - Z.z);
      if (!Z.hit && Math.abs(d - Z.R * .95) < Z.R * .05 + .45 && S.py - groundH(S.x, S.z) < .7) { Z.hit = true; hurt(Z.dmg, Z.el); }
      if (Z.R >= Z.r) dropDanger(Z);
      continue;
    }
    if (Z.arm > 0) {
      Z.arm -= dt;
      const k = clamp(1 - Z.arm / Z.arm0, .02, 1);
      if (Z.shape === 'line') Z.fill.scale.set(Z.r * 2, 1, Z.len * k); else Z.fill.scale.set(Z.r * k, 1, Z.r * k);
      if (Z.arm > 0) continue;
      strike(Z);
      if (!Z.linger) { dropDanger(Z); continue; }
      scene.remove(Z.fill); Z.fill.material.dispose(); Z.fill = null;
      Z.mesh.material.color.set(Z.map ? '#ffffff' : POOL[Z.el]);
      if (Z.map) { Z.mesh.material.map = Z.map; Z.mesh.material.needsUpdate = true; }
    }
    // A pool: hurts every half second while you stand in it.
    Z.t -= dt; Z.mesh.material.opacity = Math.min(Z.map ? .9 : .5, Z.t);
    if (Z.map) Z.mesh.rotation.y += dt * 4;
    if (Z.pull) { const dx = Z.x - S.x, dz = Z.z - S.z, d = Math.hypot(dx, dz); if (d < Z.r && d > .3 && S.dashT <= 0) { S.x += dx / d * Z.pull * dt; S.z += dz / d * Z.pull * dt; } }
    if ((Z.tick -= dt) <= 0) {
      Z.tick = .5;
      if (inZone(Z, S.x, S.z, 0)) hurt(Z.dmg * .5, Z.el);
      if (Z.both) for (const en of S.enemies) if (!en.obj && en.dying <= 0 && inZone(Z, en.x, en.z, 0)) hitEnemy(en, Z.both * .3, Z.el === 'rock' ? 'ground' : Z.el, 0, 0, false, .4);
      if (Z.fx && S.anims.length < 110) anim(Z.fx, Z.x + rand(-.6, .6) * Z.r, 0, Z.z + rand(-.6, .6) * Z.r, 1.3, 12);
    }
    if (Z.t <= 0) dropDanger(Z);
  }
  if (S.dangers.some(Z => Z.gone)) S.dangers = S.dangers.filter(Z => !Z.gone);
}

// ---------- roles ----------
// Each returns how to move this frame, as a share of the monster's speed on x and z. en.ai holds its timers: m = what it is doing, t = seconds left.
// (ux, uz) points at you, or on harder difficulties a little ahead of where you are going.
const STILL = [0, 0], warnTime = s => s * S.D.tele;
const allies = (en, r) => S.enemies.filter(o => !o.obj && o !== en && o.dying <= 0 && !o.rare && !o.under && Math.abs(o.x - en.x) < r && Math.hypot(o.x - en.x, o.z - en.z) < r);
const sideOf = a => a.side ||= Math.random() < .5 ? 1 : -1;
function keepAway(en, ux, uz, d, near, far) {
  if (d > far) return [ux, uz];
  if (d < near) return [-ux * .85, -uz * .85];
  const s = sideOf(en.ai) * .5; return [-uz * s, ux * s];
}
const ROLES = {
  // Straight at you.
  chase: (en, dt, ux, uz) => [ux, uz],
  // Circles just out of reach, flashes, then lunges in a straight line. Step aside when it flashes.
  flank(en, dt, ux, uz, d) {
    const a = en.ai;
    if (a.m === 'lunge') { if ((a.t -= dt) <= 0) { a.m = null; a.t = rand(1.6, 3); } return [a.x * 2.6, a.z * 2.6]; }
    if (a.m === 'wind') { en.flash = .08; if ((a.t -= dt) <= 0) { a.m = 'lunge'; a.t = .5; a.x = ux; a.z = uz; } return STILL; }
    if (d > 8) return [ux, uz];
    if ((a.t -= dt) <= 0) { a.m = 'wind'; a.t = warnTime(.4); return STILL; }
    const s = sideOf(a) * .85, k = clamp((d - 5.5) * .4, -.7, .7);
    return [-uz * s + ux * k, ux * s + uz * k];
  },
  // Slow and sturdy. Monsters close to it take less damage, so reach past it or bring it down first.
  tank(en, dt, ux, uz) {
    if ((en.ai.t -= dt) <= 0) { en.ai.t = .5; for (const o of allies(en, 4.5)) if (o.def.role !== 'tank' && !o.boss) o.guarded = S.t + .6; }
    return [ux, uz];
  },
  // Keeps its distance, flashes, then shoots. All of them share one trigger (BAL.shots.gap), so shots come one at a time.
  ranged(en, dt, ux, uz, d) {
    const a = en.ai, K = BAL.shots;
    if (a.m === 'aim') {
      en.flash = .08;
      if ((a.t -= dt) <= 0) { a.m = null; a.t = rand(...K.every); const T = d / K.speed * S.D.smart; eshoot(en, Math.atan2(S.x + S.vx * T - en.x, S.z + S.vz * T - en.z), K.speed); sfx('ember'); }
      return STILL;
    }
    if ((a.t -= dt) <= 0 && d < 17 && S.t > S.shotT) { S.shotT = S.t + K.gap; a.m = 'aim'; a.t = warnTime(.5); return STILL; }
    return keepAway(en, ux, uz, d, ...K.keep);
  },
  // Hangs back and pulses: monsters near it heal and speed up.
  support(en, dt, ux, uz, d) {
    if ((en.ai.t -= dt) <= 0) {
      en.ai.t = 5;
      const near = allies(en, 6.5);
      for (const o of near) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * (o.boss ? .01 : .18)); o.haste = S.t + 3; }
      if (near.length) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; anim('sparkle', en.x + Math.cos(a) * 3, .6, en.z + Math.sin(a) * 3, .9, 10); }
    }
    return keepAway(en, ux, uz, d, 10, 14);
  },
  // Hops at you. The circle shows where it comes down.
  leap(en, dt, ux, uz, d) {
    const a = en.ai;
    if (a.m === 'air') {
      a.t -= dt; en.x += a.x * dt; en.z += a.z * dt; en.y = Math.sin(clamp(a.t / a.T, 0, 1) * Math.PI) * 2.6;
      if (a.t <= 0) { a.m = null; a.t = rand(1.4, 2.6); en.y = 0; anim('dust', en.x, .1, en.z, 1.6, 15); }
      return STILL;
    }
    if (d > 9 || d < 2) return [ux, uz];
    if ((a.t -= dt) > 0) return [ux * .7, uz * .7];
    a.m = 'air'; a.T = a.t = warnTime(.8);
    const k = S.D.smart * .5, tx = S.x + S.vx * k, tz = S.z + S.vz * k;
    a.x = (tx - en.x) / a.T; a.z = (tz - en.z) / a.T;
    danger(tx, tz, 1.8, { arm: a.T, dmg: en.dmg, el: en.el });
    return STILL;
  },
  // Digs under, follows you, and bursts up. Nothing can hurt it below ground.
  burrow(en, dt, ux, uz, d) {
    const a = en.ai;
    if (a.m === 'under') {
      if (Math.random() < dt * 9) anim('dust', en.x, .1, en.z, 1.1, 16);
      if ((a.t -= dt) <= 0) { a.m = 'rise'; a.t = warnTime(.8); danger(en.x, en.z, 2.7, { arm: a.t, dmg: en.dmg * 1.2, el: en.el, fx: 'dust', shake: .15 }); }
      return d > .8 ? [ux * 1.9, uz * 1.9] : STILL;
    }
    if (a.m === 'rise') { if ((a.t -= dt) <= 0) { a.m = null; a.t = rand(5, 7.5); en.under = false; } return STILL; }
    if ((a.t -= dt) <= 0 && d < 15) { a.m = 'under'; a.t = 1.7; en.under = true; anim('dust', en.x, .1, en.z, 2.4, 14); }
    return [ux, uz];
  },
  // Bramblegore's healing pods: rooted, and they heal it until they are broken or wither.
  pod(en, dt) {
    const b = en.owner;
    if (b.dying > 0 || b.gone || (en.life -= dt) <= 0) { en.hp = 0; en.dying = .3; return STILL; }
    if ((en.ai.t -= dt) <= 0) { en.ai.t = 1; b.hp = Math.min(b.maxHp, b.hp + b.maxHp * BAL.pod.heal); anim('sparkle', b.x + rand(-1.5, 1.5), rand(1, 4), b.z + rand(-1.5, 1.5), 1, 9); }
    return STILL;
  },
};
// Elites carry one extra trait on top of more HP and damage.
const AFFIX = {
  swift: { name: 'Swift', init: en => { en.spd *= 1.35; } },
  stony: { name: 'Stony' },       // takes 30% less damage (takeMul)
  volatile: { name: 'Volatile' }, // leaves a blast behind when it faints (killEnemy)
  leader: { name: 'Leader', tick: en => { for (const o of allies(en, 7)) o.haste = S.t + .7; } },
};
function think(en, dt, d, sp) {
  if (en.conf > 0) { en.x += Math.sin(en.cdir) * en.spd * sp * dt; en.z += Math.cos(en.cdir) * en.spd * sp * dt; return; }
  const big = en.boss || en.mini;
  if (big && bossBrain(en, dt, d)) return;
  const k = S.D.smart * en.lead * Math.min(1.3, d / 9), dx = S.x + S.vx * k - en.x, dz = S.z + S.vz * k - en.z, l = Math.hypot(dx, dz) || 1;
  if (en.affix) {
    if ((en.affT -= dt) <= 0) { en.affT = .6; AFFIX[en.affix].tick?.(en); if (!en.told && d < 13) { en.told = true; popText(en.x, en.size + .3, en.z, `${AFFIX[en.affix].name} elite`, '#ffc860'); } }
  }
  const [mx, mz] = big ? [dx / l * (d > 13 ? 1.7 : 1), dz / l * (d > 13 ? 1.7 : 1)] : ROLES[en.def.role](en, dt, dx / l, dz / l, d);
  en.x += mx * en.spd * sp * dt; en.z += mz * en.spd * sp * dt;
}

// ---------- boss patterns ----------
// Each pattern is a generator: it yields how many seconds to wait before its next step, so an attack reads top to bottom.
// P is the phase, 0 to 2 (it changes at 2/3 and 1/3 HP). After its big attacks a boss is winded: it stands still and takes 50% more damage.
const toYou = en => Math.atan2(S.x - en.x, S.z - en.z);
const soon = k => [S.x + S.vx * k * (.4 + .6 * S.D.smart), S.z + S.vz * k * (.4 + .6 * S.D.smart)];
function winded(en, secs, text = 'Winded!') { en.open = secs; popText(en.x, en.size * .8, en.z, text, '#ffe36e'); sfx('weak'); }
const rooted = () => { S.slowT = 1.3; popText(S.x, 2.6, S.z, 'Tangled!', '#a6e05a'); };
// Runs in a straight line until its time is up or it hits something solid (crash).
function* runAt(en, len, o = {}) {
  const ang = toYou(en), T = warnTime(.8);
  danger(en.x, en.z, en.r * .8, { shape: 'line', ang, len, arm: T });
  for (let t = 0; t < T; t += .1) { en.flash = .12; yield .1; }
  en.run = { x: Math.sin(ang) * 19, z: Math.cos(ang) * 19, t: len / 19, drop: 0, ...o };
  while (en.run) yield .03;
  yield .25;
}
const ATTACKS = {
  *slam(en) { danger(en.x, en.z, en.boss ? 6.5 : 4.5, { arm: warnTime(1.05), dmg: en.dmg * 1.1, el: en.el, fx: 'dust', big: 2.8, shake: .5 }); yield warnTime(1.05) + .5; },
  *volley(en, P) {
    for (let k = 0; k <= P; k++) { en.flash = .3; yield warnTime(.45); const n = 10 + 2 * P, off = rand(0, TAU); for (let i = 0; i < n; i++) eshoot(en, off + i / n * TAU); sfx('ember'); }
    yield .4;
  },
  *charge(en) { yield* runAt(en, 16); },
  // ----- Bramblegore: holds you in place, then grows around you -----
  *roots(en, P) {
    for (let k = 0; k <= P; k++) {
      const n = 3 + P, a = toYou(en);
      for (let i = 0; i < n; i++) danger(en.x, en.z, 1.05, { shape: 'line', ang: a + (i - (n - 1) / 2) * .36, len: 17, arm: warnTime(1), dmg: en.dmg * .8, el: 'grass', fx: 'thorn', onHit: rooted });
      yield warnTime(1) + .25;
    }
    winded(en, 1.8);
  },
  *thorns(en) {
    const [x, z] = soon(.3), off = rand(0, TAU), n = 8, gap = Math.floor(rand(0, n));
    for (let i = 0; i < n; i++) if (i !== gap && i !== (gap + 1) % n) danger(x + Math.cos(off + i / n * TAU) * 5.6, z + Math.sin(off + i / n * TAU) * 5.6, 2.2, { arm: warnTime(.9), dmg: en.dmg * .7, el: 'grass', fx: 'thorn', linger: 1.6 });
    yield warnTime(.5);
    danger(x, z, 3.4, { arm: warnTime(1.3), dmg: en.dmg, el: 'grass', fx: 'thorn', big: 3, shake: .3 });
    yield warnTime(1.4);
  },
  *spores(en, P) {
    for (let i = 0; i < 4 + P * 2; i++) { const [x, z] = i % 2 ? soon(.7) : [S.x + rand(-6, 6), S.z + rand(-6, 6)]; danger(x, z, 2.3, { arm: warnTime(1.1), dmg: en.dmg * .5, el: 'grass', fx: 'spore', linger: 4 }); yield .28; }
    yield .6;
  },
  *pods(en, P) {
    if (S.enemies.some(o => o.pod)) return;
    banner('Healing pods!', `Break them to stop ${en.def.name} from healing and knock the wind out of it`);
    for (let i = 0; i < 2 + P; i++) { const a = rand(0, TAU); addPod(en, en.x + Math.cos(a) * rand(5, 8), en.z + Math.sin(a) * rand(5, 8)); yield .2; }
    yield .8;
  },
  // ----- Boulderback: make it crash -----
  *roll(en, P) { for (let k = 0; k <= P; k++) { yield* runAt(en, 21, { crash: true }); if (en.open > 0) return; } winded(en, 1.2); },
  *rocks(en, P) {
    for (let i = 0; i < 6 + 2 * P; i++) {
      const [x, z] = i % 2 ? soon(.8) : [S.x + rand(-7, 7), S.z + rand(-7, 7)];
      danger(x, z, 2.1, { arm: warnTime(1.15), dmg: en.dmg * .8, el: 'rock', fx: 'stonespike', shake: .15, end: i < 2 ? Z => dropStone(Z.x, Z.z) : null });
      yield .24;
    }
    yield .8;
  },
  *shell(en, P) {
    en.shell = true; popText(en.x, en.size * .8, en.z, 'Curled up', '#cfcbd6'); sfx('rock');
    for (let k = 0, a = rand(0, TAU); k < 5 + P; k++) { yield .65; a += .3; for (let i = 0; i < 8; i++) eshoot(en, a + i / 8 * TAU, 8); }
    en.shell = false; winded(en, 2.4);
  },
  // ----- Tidehorn: jump the waves, stay out of the whirlpool -----
  *waves(en, P) {
    en.flash = .4; yield warnTime(.7);
    for (let i = 0; i < 2 + P; i++) { danger(en.x, en.z, 24, { shape: 'wave', speed: 10.5, dmg: en.dmg * .9, el: 'water' }); sfx('splash'); addShake(.2); yield warnTime(1.15); }
    winded(en, 2.2);
  },
  *whirl(en, P) {
    const [x, z] = soon(.4);
    danger(x, z, 6 + P * .5, { arm: warnTime(1), dmg: en.dmg * .7, el: 'water', linger: 4.5, pull: 4.4, core: 2.3, map: TEX.vortex });
    yield warnTime(1.2);
    if (P) yield* ATTACKS.spiral(en, P - 1);
  },
  *spiral(en, P) {
    en.flash = .4; yield warnTime(.5);
    for (let i = 0, a = rand(0, TAU), n = 2 + (P > 1), s = Math.random() < .5 ? 1 : -1; i < 20 + P * 4; i++) { a += .34 * s; for (let k = 0; k < n; k++) eshoot(en, a + k / n * TAU, 7.5); if (i % 4 === 0) sfx('bubble'); yield .12; }
    yield .4;
  },
  // ----- Magmaw: fire that stays, and it cooks itself -----
  *breath(en, P) {
    const s = Math.random() < .5 ? 1 : -1, a = toYou(en) - s * .95, n = 8 + P;
    for (let i = 0; i < n; i++) { danger(en.x, en.z, 1.7, { shape: 'line', ang: a + s * i * .27, len: 15 + P, arm: warnTime(.65), dmg: en.dmg * .9, el: 'fire', fx: 'flame' }); if (i % 2) sfx('flame'); yield warnTime(.17); }
    yield warnTime(.7); winded(en, 3, 'Overheated!');
  },
  *meteors(en, P) {
    for (let i = 0; i < 5 + 2 * P; i++) { const [x, z] = i % 2 ? soon(.8) : [S.x + rand(-7, 7), S.z + rand(-7, 7)]; danger(x, z, 2.3, { arm: warnTime(1.15), dmg: en.dmg * .75, el: 'fire', fx: 'flame', linger: 3.6, shake: .12 }); yield .26; }
    yield .6;
  },
  *firecharge(en, P) { for (let k = 0; k < 1 + (P > 0); k++) yield* runAt(en, 18, { trail: true }); },
  *erupt(en) {
    for (let j = 0; j < 4; j++) { const n = 6 + 4 * j, off = rand(0, TAU); for (let i = 0; i < n; i++) if (S.dangers.length < 40) danger(en.x + Math.cos(off + i / n * TAU) * (4 + 3.6 * j), en.z + Math.sin(off + i / n * TAU) * (4 + 3.6 * j), 1.6, { arm: warnTime(.85), dmg: en.dmg * .8, el: 'fire', fx: 'flame' }); yield warnTime(.5); }
    yield .5; winded(en, 2, 'Overheated!');
  },
};
// [pattern, weight, farthest it is used from, first phase it appears in]
const BOSS_MOVES = {
  bramblegore: [['roots', 3, 18, 0], ['thorns', 3, 40, 0], ['spores', 2, 40, 0], ['slam', 3, 8, 0], ['pods', 3, 40, 1]],
  boulderback: [['roll', 4, 24, 0], ['rocks', 3, 40, 0], ['slam', 3, 8, 0], ['shell', 2, 40, 1]],
  tidehorn: [['waves', 4, 22, 0], ['whirl', 3, 40, 0], ['spiral', 2, 16, 0], ['slam', 2, 8, 0]],
  magmaw: [['breath', 4, 14, 0], ['meteors', 3, 40, 0], ['firecharge', 3, 24, 0], ['erupt', 4, 14, 2]],
};
const MINI_MOVES = [['slam', 3, 7, 0], ['volley', 3, 40, 0], ['charge', 3, 18, 0]];
// Runs the boss's attacks. Returns true while it should not walk.
function bossBrain(en, dt, d) {
  const B = en.br ||= { cd: 1.8, gen: null, wait: 0, last: '' }, hp = en.hp / en.maxHp;
  const ph = en.mini ? +(hp < .5) : hp < 1 / 3 ? 2 : hp < 2 / 3 ? 1 : 0;
  if (ph > (en.phase || 0)) {
    en.phase = ph; B.gen = en.run = null; en.shell = false; B.cd = .9; en.safeT = S.t + 3; sfx('boss'); addShake(.4);
    if (en.boss) { banner(`${en.def.name} is furious!`, ph === 2 ? 'Its last stand: every attack hits wider and longer' : 'New attacks, and it called for help'); if (!S.D.noAdds) for (let i = 0; i < 2 + ph; i++) { const a = rand(0, TAU); spawn(ROSTER[en.el].chase, [en.x + Math.cos(a) * 4, en.z + Math.sin(a) * 4]); } }
  }
  if (en.open > 0) return true;
  if (en.run) { runStep(en, dt); return true; }
  if (!B.gen) {
    if ((B.cd -= dt) > 0) return false;
    const list = (en.mini ? MINI_MOVES : BOSS_MOVES[en.kind]).filter(m => d < m[2] && ph >= m[3] && m[0] !== B.last);
    let roll = rand(0, list.reduce((a, m) => a + m[1], 0)); const m = list.find(o => (roll -= o[1]) <= 0) || list[0];
    if (!m) { B.last = ''; return false; }
    B.last = m[0]; B.gen = ATTACKS[m[0]](en, ph); B.wait = 0; sfx('warn');
  }
  for (B.wait -= dt; B.gen && B.wait <= 0;) { const r = B.gen.next(); if (r.done) { B.gen = null; B.cd = rand(1.3, 2.3) * S.D.bossCd * (1 - .15 * ph) * (en.mini ? 1.5 : 1); } else B.wait += r.value; }
  return true;
}
function runStep(en, dt) {
  const R = en.run, B = bounds();
  en.x += R.x * dt; en.z += R.z * dt;
  if (Math.random() < .4) anim('dust', en.x, .1, en.z, 2.4, 14);
  if (R.trail && (R.drop -= dt) <= 0) { R.drop = .13; danger(en.x, en.z, 1.6, { arm: .02, dmg: en.dmg * .5, el: 'fire', fx: 'flame', linger: 3 }); }
  const stone = R.crash && S.enemies.find(o => o.solid && o.dying <= 0 && Math.hypot(o.x - en.x, o.z - en.z) < o.r + en.r * .7);
  const tree = R.crash && !S.arena && treesAt(en.x, en.z).some(t => !t.pond && Math.hypot(t.x - en.x, t.z - en.z) < t.r + en.r * .6);
  if (stone || tree || Math.hypot(en.x - B.x, en.z - B.z) > B.r - en.r * .6) {
    en.run = null;
    if (stone) { stone.hp = 0; killEnemy(stone); }
    if (R.crash) { winded(en, 4.2, 'Crashed!'); addShake(.6); sfx('stomp'); for (let i = 0; i < 8; i++) anim('dust', en.x + rand(-2, 2), .1, en.z + rand(-2, 2), 2.6, 12); }
  } else if ((R.t -= dt) <= 0) en.run = null;
}
