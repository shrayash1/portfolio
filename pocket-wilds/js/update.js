// =====================================================================
// Update
// =====================================================================
const fwd = new THREE.Vector3(), right = new THREE.Vector3();
function update(dt) {
  S.t += dt;
  S.biome = S.arena ? S.arena.biome : biomeAt(S.x, S.z);
  fwd.set(Math.sin(yaw), 0, Math.cos(yaw));
  right.set(-Math.cos(yaw), 0, Math.sin(yaw));
  let f = 0, s = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) f++;
  if (keys.has('KeyS') || keys.has('ArrowDown')) f--;
  if (keys.has('KeyD') || keys.has('ArrowRight')) s++;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) s--;
  if (stick.on) {
    s += stick.x; f -= stick.y;
    // Easy steering: with no thumb on the look side, the camera swings toward where the stick points.
    if (lookTouch.id === null) yaw -= stick.x * 1.6 * dt;
  }
  const len = Math.hypot(f, s);
  if (len > 1) { f /= len; s /= len; }
  S.moving = len > .1;
  const vx = fwd.x * f + right.x * s, vz = fwd.z * f + right.z * s;
  if (S.moving) { const vl = Math.hypot(vx, vz); S.mx = vx / vl; S.mz = vz / vl; }
  S.dashCd -= dt;
  S.slowT -= dt;
  const spd = S.spd * (wetFx().spd ?? 1) * (S.slowT > 0 ? .5 : 1), px = S.x, pz = S.z;
  if (S.dashT > 0) {
    // Dash: a quick burst in the last direction you moved, untouchable while it lasts.
    S.dashT -= dt;
    S.x += S.mx * spd * 3.2 * dt; S.z += S.mz * spd * 3.2 * dt;
    if (Math.random() < .6) anim(S.ab.dig ? PV('dust') : 'dust', S.x, .1, S.z, S.ab.dig ? 1.6 : 1, 16);
    if (S.dashT <= 0) S.ab.dashEnd?.();
  } else if (S.arena?.ice) {
    // Ice: you speed up and stop slowly.
    const k = Math.min(1, dt * S.arena.ice), w = S.slide ||= { x: 0, z: 0 };
    w.x += (vx * spd - w.x) * k; w.z += (vz * spd - w.z) * k; S.x += w.x * dt; S.z += w.z * dt;
  } else { S.x += vx * spd * dt; S.z += vz * spd * dt; }
  if (!S.arena) pushOut(S, .45);
  // Height: gravity when above the ground (jumps and walking off ledges); a quick climb when stepping up.
  const gnd = groundH(S.x, S.z);
  if (S.py > gnd + .02 || S.pv > 0) {
    S.pv -= 26 * dt; S.py += S.pv * dt;
    if (S.py <= gnd && S.pv <= 0) { if (S.pv < -7) { anim('dust', S.x, .1, S.z, 1.4, 16); sfx('land'); } S.py = gnd; S.pv = 0; if (S.jumped) { S.jumped = false; each('land'); } }
  } else S.py = Math.min(gnd, S.py + 10 * dt);
  keepIn(S);
  // Real speed over the ground: monsters that lead their shots aim with it.
  if (dt) { S.vx += ((S.x - px) / dt - S.vx) * .2; S.vz += ((S.z - pz) / dt - S.vz) * .2; }
  tickWater(dt, S.py <= gnd + .05);
  if (S.moving) {
    if (Math.abs(f) > .2) S.faceBack = f > 0;
    if (Math.abs(s) > .2) S.faceRight = s > 0;
    S.view = Math.abs(f) >= Math.abs(s) ? (f > 0 ? 'back' : 'front') : 'side';
  }

  // Everyone recovers a little once they have gone a few seconds without a hit, on top of Steady Breath and grass bonuses.
  S.sap = Math.min(S.maxHp * ST.seed.cap, S.sap + S.maxHp * ST.seed.cap * dt);
  heal((S.regen + (S.t - S.lastHit > BAL.restAfter ? BAL.restHeal : 0)) * dt);
  S.inv -= dt;
  S.shield -= dt;
  shieldMesh.visible = S.shield > 0;
  if (S.shield > 0) { shieldMesh.position.set(S.x, 1.2, S.z); shieldMesh.rotation.y += dt * 2; shieldMesh.material.opacity = S.shield < 1.5 && Math.floor(S.t * 8) % 2 ? .15 : .4; }
  shellMesh.visible = !!S.shell && S.shield <= 0;
  if (S.shell) { shellMesh.position.set(S.x, 1.1, S.z); shellMesh.rotation.y -= dt * 1.2; }
  each('tick', dt);
  tickLook(dt);
  if (S.t > 20) $('#hint').hidden = true;
  if (S.t >= 300) setFlag('survived5');
  if (S.t - S.lastSave > 10) { S.lastSave = S.t; saveProg(); }

  if (S.arena) tickArena(dt); else spawnTick(dt);
  tickMoves(dt);
  tickUlts(dt);
  tickExtras(dt);
  if (!S.arena) tickAltars();
  if (!S.arena && (S.fogT -= dt) <= 0) { S.fogT = .5; revealFog(); }

  for (const en of S.enemies) {
    if (en.dying > 0) {
      en.dying -= dt;
      const k = Math.max(.01, en.dying / .3);
      en.mesh.scale.set(en.size * k, en.size * k, 1);
      if (en.dying <= 0) { scene.remove(en.mesh); scene.remove(en.shadow); en.gone = true; }
      continue;
    }
    const dx = S.x - en.x, dz = S.z - en.z, d = Math.hypot(dx, dz) || 1;
    if (en.obj) {
      en.mesh.visible = en.shadow.visible = d < CULL_D;
      const sx = en.solid ? en.size : 1.5, sy = en.solid ? en.size * .75 : 1.5;
      if (en.flash > 0) { en.flash -= dt; en.mesh.scale.set(sx * 1.13, sy * .87, 1); } else en.mesh.scale.set(sx, sy, 1);
      // Crates break when you walk into them; stones push you back out.
      if (d < en.r + .6) { if (en.solid) { const k = (en.r + .6 - d) / d; S.x += dx * k; S.z += dz * k; } else killEnemy(en); }
      continue;
    }
    if (d > 50 && !en.boss && !en.rare) { [en.x, en.z] = packPoint(); en.ai.m = null; en.under = false; en.y = 0; continue; } // left behind: it comes at you from somewhere else
    if (en.seed) {
      const Q = en.seed; Q.t -= dt; Q.tick -= dt; // held here: the hit may weaken a rare, which clears its seed
      if (Q.tick <= 0) { Q.tick = .5; hitEnemy(en, Q.dmg, 'grass', 0, 0, false); const sap = Math.min(S.sap, Q.dmg * ST.seed.heal * field('seedHeal')); S.sap -= sap; heal(sap); if (Math.random() < .4) anim('sparkle', S.x + rand(-.6, .6), rand(.8, 2), S.z + rand(-.6, .6), .6, 10); }
      if (Q.t <= 0) en.seed = null;
      if (en.dying > 0) continue;
    }
    const sp = tickStatus(en, dt);
    if (en.dying > 0) continue;
    if (en.rare) { tickCapture(en, d, dt); if (state === 'capture') continue; }
    // Frozen or dazed monsters stand still, whatever they were doing.
    if (sp) { if (en.rare) rareMove(en, dx, dz, d, dt, sp); else think(en, dt, d, sp); }
    else if (en.y > 0) en.y = Math.max(0, en.y - 9 * dt);
    if (en.dying > 0) continue;
    en.x += en.kx * dt; en.z += en.kz * dt;
    const damp = Math.pow(.004, dt);
    en.kx *= damp; en.kz *= damp;
    keepIn(en, S.arena ? en.r * .5 : 0);
    en.mesh.position.set(en.x, en.y || 0, en.z);
    en.mesh.visible = en.shadow.visible = !en.under && state !== 'capture'; // a capture that starts in this loop has just hidden the crowd
    en.shadow.position.set(en.x, .03, en.z);
    // Sheet art faces right: use the normal frame when heading screen-right.
    // Frames stop while held in place; a status tints the sprite (hit flash wins).
    if (sp) en.fr = Math.floor(S.t * 7 + en.ph) % 4;
    const goingRight = ((en.rare ? en.ux : dx) * right.x + (en.rare ? en.uz : dz) * right.z) > 0, M = WILD_MATS[en.kind][en.fr || 0];
    const tint = en.freeze > 0 ? 'freeze' : en.melt > 0 ? 'melt' : en.burn ? 'burn' : en.poison ? 'poison' : en.chill ? 'chill' : en.soak > 0 ? 'soak' : en.conf > 0 ? 'mist' : en.daze > 0 ? 'daze' : en.seed ? 'seed' : en.elite ? 'elite' : en.guarded > S.t ? 'guard' : en.haste > S.t ? 'haste' : null;
    if (en.flash > 0) { en.flash -= dt; en.mesh.material = goingRight ? M.fn : M.fm; en.mesh.scale.set(en.size * 1.12, en.size * .88, 1); }
    else { en.mesh.material = tint ? M.tint[tint][goingRight ? 0 : 1] : goingRight ? M.n : M.m; en.mesh.scale.set(en.size, en.size, 1); }
    // The ice sits a little toward the camera so it draws in front of the monster.
    if (en.ice) { vA.subVectors(camera.position, en.mesh.position).setY(0).normalize(); en.ice.position.set(en.x + vA.x * .35, 0, en.z + vA.z * .35); }
    if (!en.boss && !S.arena) pushOut(en, en.r * .6);
    // High enough in a jump and you clear monsters on the ground.
    if (d < en.r + .6 && !(en.freeze > 0) && !en.rare && !en.under && en.dmg && !(en.y > 1.2) && S.py - groundH(en.x, en.z) < 1.1) { hurt(en.dmg, en.el); each('touch', en); }
  }
  // ponytail: O(n²) separation over ≤320 monsters; switch to a spatial grid if the cap rises.
  const live = S.enemies.filter(en => en.dying <= 0 && !en.under && !(en.y > 1) && (!en.obj || Math.abs(en.x - S.x) + Math.abs(en.z - S.z) < 60));
  for (let i = 0; i < live.length; i++) {
    const a = live[i];
    for (let j = i + 1; j < live.length; j++) {
      const b = live[j], dx = b.x - a.x, dz = b.z - a.z, min = a.r + b.r, d2 = dx * dx + dz * dz;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), push = (min - d) / d;
      const fa = a.boss || a.obj, fb = b.boss || b.obj;
      if (fa && fb) continue;
      const wa = fa ? 0 : fb ? 1 : .5, wb = 1 - wa;
      a.x -= dx * push * wa; a.z -= dz * push * wa;
      b.x += dx * push * wb; b.z += dz * push * wb;
    }
  }
  S.enemies = S.enemies.filter(en => !en.gone);
  S.alive = 0; for (const en of S.enemies) if (!en.obj && en.dying <= 0) S.alive++;
  tickDangers(dt);
  for (const b of S.blooms) { b.t -= dt; b.mesh.material.opacity = Math.min(.45, b.t); if (Math.hypot(S.x - b.x, S.z - b.z) < 2.6) heal(AB.bloom.heal * dt); if (b.t <= 0) scene.remove(b.mesh); }
  S.blooms = S.blooms.filter(b => b.t > 0);

  for (const s of S.shots) {
    if (s.home && s.home.dying <= 0) {
      const want = Math.atan2(s.home.x - s.x, s.home.z - s.z), cur = Math.atan2(s.vx, s.vz);
      const na = cur + clamp(Math.atan2(Math.sin(want - cur), Math.cos(want - cur)), -6 * dt, 6 * dt);
      s.vx = Math.sin(na) * s.sp; s.vz = Math.cos(na) * s.sp;
    }
    s.x += s.vx * dt; s.z += s.vz * dt; s.life -= dt;
    s.vy -= s.g * dt; s.yy += s.vy * dt;
    if (s.home && s.home.dying <= 0) { s.vy = 0; s.yy += (groundH(s.home.x, s.home.z) + s.home.size * .45 - s.yy) * Math.min(1, 5 * dt); } // homing leaves steer in height too
    const floor = groundH(s.x, s.z);
    if (s.yy < floor + .1) { s.yy = floor + .1; s.life = 0; if (!s.explode && S.anims.length < 120) anim(PV(HIT_FX[s.el]), s.x, .1, s.z, 1, 16); } // hit the ground or a hillside
    s.mesh.position.set(s.x, s.yy, s.z);
    if (s.mats.length > 1) s.mesh.material = s.mats[Math.floor(S.t * 12) % s.mats.length];
    for (const en of S.enemies) {
      if (en.dying > 0 || s.hit.has(en) || Math.hypot(en.x - s.x, en.z - s.z) > en.r + .4 || Math.abs(s.yy - groundH(en.x, en.z) - en.size * .5) > en.size * .5 + 1) continue;
      s.hit.add(en);
      hitEnemy(en, s.dmg, s.el, s.vx / s.sp * 4, s.vz / s.sp * 4, s.el !== 'water' || Math.random() < .35, s.st || 0);
      if (--s.pierce < 0) { s.life = 0; break; }
    }
    if (s.life <= 0) { if (s.explode) blast(s); scene.remove(s.mesh); s.gone = true; }
  }
  S.shots = S.shots.filter(s => !s.gone);
  for (const s of S.eshots) {
    s.x += s.vx * dt; s.z += s.vz * dt; s.life -= dt;
    s.yy += s.vy * dt;
    if (s.yy < groundH(s.x, s.z) + .1) s.life = 0;
    s.mesh.position.set(s.x, s.yy, s.z);
    if (Math.hypot(S.x - s.x, S.z - s.z) < .8 && Math.abs(s.yy - S.py - 1) < 1.5) { hurt(s.dmg, s.el); s.life = 0; }
    if (s.life <= 0) { scene.remove(s.mesh); s.gone = true; }
  }
  S.eshots = S.eshots.filter(s => !s.gone);
  PS('leaf').rotation += dt * 12;

  for (const g of S.gems) {
    const dx = S.x - g.x, dz = S.z - g.z, d = Math.hypot(dx, dz);
    if (d < (g.kind === 'xp' || g.kind === 'coin' ? S.magnet : 1.6)) g.pull = true;
    if (g.pull) { const v = Math.min(d, 20 * dt); g.x += dx / (d || 1) * v; g.z += dz / (d || 1) * v; }
    g.mesh.position.set(g.x, .2 + Math.abs(Math.sin(S.t * 4 + g.x)) * .25, g.z);
    if (d < .9) {
      if (g.kind === 'coin') { S.coins += g.v; sfx('pickup'); noteItem('wcoin'); }
      else if (g.kind !== 'xp') usePickup(g);
      else { gainXp(g.v); sfx('pickup'); }
      scene.remove(g.mesh); g.gone = true;
    }
  }
  S.gems = S.gems.filter(g => !g.gone);
  tickAnims(dt);

  for (const fx of S.fx) {
    fx.t += dt;
    const k = fx.t / fx.dur;
    fx.mesh.scale.setScalar(Math.max(.01, fx.r * (.3 + .7 * Math.sqrt(k))));
    fx.mesh.position.set(S.x, .15, S.z);
    fx.mesh.material.opacity = .9 * (1 - k);
    if (k >= 1) { scene.remove(fx.mesh); fx.mesh.material.dispose(); fx.gone = true; }
  }
  S.fx = S.fx.filter(fx => !fx.gone);

  if (SET.autoUlt && S.ult >= S.ultNeed && nearest(1, 14).length) useUlt();
  if (state !== 'play') return;
  if (!S.arena && S.t >= S.runLen) return endRun(true);
  if (S.pendingLv > 0 && state === 'play') openLevelUp();
}
function tickAnims(dt) {
  for (const a of S.anims) {
    a.t += dt;
    const fr = Math.floor(a.t * a.fps), n = a.v.mats.length;
    if (fr >= n && !a.loop) { scene.remove(a.mesh); a.gone = true; continue; }
    a.mesh.material = a.v.mats[fr % n];
    if (a.vx || a.vz) { a.mesh.position.x += a.vx * dt; a.mesh.position.z += a.vz * dt; }
  }
  S.anims = S.anims.filter(a => !a.gone);
}
// Starters have front/back art; sheet monsters are side-on and face right.
function partnerMat(faceBack, faceRight, t, moving) {
  const starter = S.a.art === 'starter', M = petLook(S.pid, S.path ? S.path.id : S.stage).mats[starter ? +faceBack : moving ? Math.floor(t * 8) % 4 : 0];
  return faceRight === starter ? M.m : M.n;
}
// Partners stay close to the size of wild monsters; evolving only grows them a little. Starter art already grows inside its canvas.
// Evolved recruit frames are 36 px instead of 28 px around the same 24 px creature, hence the 36 / 28.
const partnerSize = () => S.a.art === 'starter' ? 2.6 * [1, .92, .86][S.stage] : (WILD[S.a.kind].boss ? 2.8 : 2.2) * (S.stage ? 36 / 28 : 1) * (1 + S.stage * .06);
function drawPlayer(t) {
  const tr = state === 'title' ? null : trainer(), bob = S.moving ? Math.abs(Math.sin(t * 12)) : 0;
  if (tr) {
    const set = tr[S.view][S.moving ? [0, 1, 0, 2][Math.floor(t * 8) % 4] : 0];
    player.material = S.view === 'side' && S.faceRight ? set.m : set.n;
    player.center.y = 2 / (tr.cell + 4);
    player.scale.set(2.5, 2.5, 1);
    player.position.set(S.x, S.py + bob * .1, S.z);
    // Partner trails the trainer at a fixed distance.
    const dx = S.x - S.bx, dz = S.z - S.bz, d = Math.hypot(dx, dz), follow = d > 1.9;
    if (follow) { S.bx += dx / d * (d - 1.9); S.bz += dz / d * (d - 1.9); S.bBack = dx * fwd.x + dz * fwd.z > 0; S.bRight = dx * right.x + dz * right.z > 0; }
    const bs = partnerSize() * .7, bb = follow && S.moving ? Math.abs(Math.sin(t * 12 + 1)) : 0;
    buddy.material = partnerMat(S.bBack, S.bRight, t, follow && S.moving);
    buddy.scale.set(bs, bs * (1 - bb * .05), 1);
    buddy.position.set(S.bx, bb * .25, S.bz);
    buddyShadow.position.set(S.bx, .03, S.bz);
  } else {
    player.material = partnerMat(S.faceBack, S.faceRight, t, S.moving);
    player.center.y = .06;
    const size = partnerSize();
    player.scale.set(size * (1 + bob * .04), size * (1 - bob * .05), 1);
    player.position.set(S.x, S.py + bob * .3, S.z);
  }
  buddy.visible = buddyShadow.visible = !!tr;
  player.visible = !(S.dashT > 0 && S.ab.dig) && (state !== 'play' || S.inv <= 0 || Math.floor(t * 20) % 2 === 0);
  playerShadow.position.set(S.x, .03, S.z);
  playerShadow.scale.set(.75 + S.stage * .06, 1, .6 + S.stage * .05);
}
// Radar: camera-forward is up; range 40 m.
let radarCtx;
// Minimap: the meadow terrain turned with the camera, compass letters on the rim, and icons for what matters.
function drawRadar() {
  const c = radarCtx, W = 180, C0 = 90, R = 82, s = R / 40, span = MAP_SPAN;
  c.clearRect(0, 0, W, W);
  c.save();
  c.beginPath(); c.arc(C0, C0, R, 0, TAU); c.fillStyle = '#1d2433'; c.fill(); c.clip();
  const P = (x, z) => { const dx = x - S.x, dz = z - S.z; return [C0 + (dx * right.x + dz * right.z) * s, C0 - (dx * fwd.x + dz * fwd.z) * s]; };
  c.save(); c.globalAlpha = .75; c.imageSmoothingEnabled = false; c.translate(...P(0, 0)); c.transform(right.x, -fwd.x, right.z, -fwd.z, 0, 0); if (!S.arena) c.drawImage(MAP_BG, -span / 2 * s, -span / 2 * s, span * s, span * s); c.restore();
  if (S.arena) { const A = S.arena, [ax, ay] = P(A.x, A.z); c.beginPath(); c.arc(ax, ay, A.r * s, 0, TAU); c.fillStyle = A.def.c; c.fill(); c.strokeStyle = A.def.rim; c.lineWidth = 3; c.stroke(); for (const Z of S.dangers) if (Z.shape !== 'line' && Z.shape !== 'wave') { const [zx, zy] = P(Z.x, Z.z); c.beginPath(); c.arc(zx, zy, Z.r * s, 0, TAU); c.fillStyle = 'rgba(232,72,58,.55)'; c.fill(); } }
  c.fillStyle = 'rgba(20,26,40,.25)'; c.fillRect(0, 0, W, W);
  for (const en of S.enemies) {
    if (en.dying > 0 || en.boss || en.rare) continue;
    const [x, y] = P(en.x, en.z);
    if (en.obj) { c.fillStyle = en.solid ? '#cfcbd6' : '#e0a868'; c.fillRect(x - 2, y - 2, 4, 4); }
    else { c.fillStyle = '#ff5a4a'; c.fillRect(x - 1.5, y - 1.5, 3, 3); }
  }
  // Items on the ground show their own icon.
  for (const g of S.gems) if (g.kind !== 'xp' && g.kind !== 'coin') {
    const [x, y] = P(g.x, g.z), k = g.kind === 'scroll' ? 'it_scroll' : g.kind.startsWith('held:') ? 'it_' + g.kind.slice(5) : g.kind === 'berry' ? 'berry' : 'it_' + g.kind, img = SRC.sm[k];
    c.fillStyle = '#ffe36e'; c.beginPath(); c.arc(x, y, 7, 0, TAU); c.fill(); if (img) c.drawImage(img, x - 6, y - 6, 12, 12);
  }
  c.restore();
  // Compass letters around the rim (north is -z).
  c.font = '700 11px "Barlow Semi Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const [l, nx, nz] of [['N', 0, -1], ['E', 1, 0], ['S', 0, 1], ['W', -1, 0]]) {
    const dx = nx * right.x + nz * right.z, dy = -(nx * fwd.x + nz * fwd.z), x = C0 + dx * (R - 9), y = C0 + dy * (R - 9);
    c.fillStyle = '#f8f4e6'; c.beginPath(); c.arc(x, y, 8, 0, TAU); c.fill(); c.fillStyle = l === 'N' ? '#e8483a' : '#1d2433'; c.fillText(l, x, y + 1);
  }
  // Altars and shrines that are still usable.
  c.save(); c.beginPath(); c.arc(C0, C0, R, 0, TAU); c.clip();
  for (const a of S.altars) if (!a.used) { const [x, y] = P(a.x, a.z); c.fillStyle = a.kind === 'boss' ? '#e8483a' : a.kind === 'free' ? '#6aa8f0' : '#f6c445'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x + 6, y); c.lineTo(x, y + 6); c.lineTo(x - 6, y); c.closePath(); c.fill(); c.stroke(); }
  c.restore();
  // Bosses and rares: their portrait in a ring, pinned to the rim when out of range.
  for (const en of S.enemies) {
    if (!(en.boss || en.rare) || en.dying > 0) continue;
    let [x, y] = P(en.x, en.z);
    const d = Math.hypot(x - C0, y - C0);
    if (d > R - 12) { x = C0 + (x - C0) / d * (R - 12); y = C0 + (y - C0) / d * (R - 12); }
    c.fillStyle = '#f8f4e6'; c.strokeStyle = en.rare ? '#f6c445' : '#e8483a'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 10, 0, TAU); c.fill(); c.stroke();
    c.drawImage(WILD_ART[en.kind][0], x - 9, y - 9, 18, 18);
  }
  c.fillStyle = '#ffffff'; c.strokeStyle = '#1d2433'; c.lineWidth = 2; c.beginPath(); c.moveTo(C0, C0 - 8); c.lineTo(C0 + 6, C0 + 6); c.lineTo(C0, C0 + 2); c.lineTo(C0 - 6, C0 + 6); c.closePath(); c.fill(); c.stroke();
  c.strokeStyle = '#e8483a'; c.lineWidth = 5; c.beginPath(); c.arc(C0, C0, R + 2, 0, TAU); c.stroke();
  c.strokeStyle = '#1d2433'; c.lineWidth = 2; c.beginPath(); c.arc(C0, C0, R + 5, 0, TAU); c.stroke();
}
// Runs about 15 times a second, the radar about 20: nobody reads faster, and phones notice the difference.
function updateHud() {
  const p = Math.max(0, S.hp / S.maxHp);
  $('#hpfill').style.width = p * 100 + '%';
  $('#hpfill').style.background = p > .5 ? 'var(--hp-hi)' : p > .2 ? 'var(--hp-mid)' : 'var(--hp-lo)';
  $('#hptext').textContent = Math.ceil(Math.max(0, S.hp));
  $('#avatar').style.setProperty('--x', (S.xp / S.need * 100) + '%');
  $('#plv').textContent = S.level >= MAX_LEVEL ? `Lv ${S.level} MAX` : `Lv ${S.level}`;
  $('#pname').textContent = S.a.names[S.stage];
  const am = S.ab.meter?.();
  const abl = $('#abil');
  abl.style.setProperty('--m', (am ? am.v * 100 : 100) + '%');
  abl.classList.toggle('hot', !!am?.hot);
  if (abl.dataset.t !== (am?.text || '')) { abl.dataset.t = am?.text || ''; abl.title = abl.ariaLabel = `${S.ab.name}${am ? ': ' + am.text : ''}`; }
  const A = S.arena;
  $('#clock').textContent = A ? `Wave ${Math.max(1, A.wave)}` : fmt(S.t);
  $('#kills').textContent = !A ? `${S.kills} defeated · ${fmt(Math.max(0, S.runLen - S.t))} to go` : A.state === 'rest' ? `Starts in ${Math.ceil(A.t)}` : A.state === 'clear' ? 'Cleared!' : A.left > 0 ? `${S.alive} here, more coming` : `${S.alive} left`;
  $('#coins').textContent = S.coins >= COIN_FULL ? `${S.coins} · full` : S.coins;
  const reg = S.biome.name + (wildsAwake() ? '+' : '');
  if (!S.arena && wildsAwake() && !S.awake) { S.awake = true; banner('The wilds are stirring', 'Regions take full effect. Hordes, elites and rare pets can appear'); sfx('warn'); }
  if (reg !== S.regionName) {
    const at = affText(S.biome, S.type), v = affOf(S.biome, S.type);
    if (S.regionName && S.regionName.replace('+', '') !== S.biome.name.replace('+', '')) banner(S.biome.name, at || 'Your moves work as normal here');
    S.regionName = reg;
    $('#zone').innerHTML = S.biome.name + (at ? ` <span style="color:${v > 1 ? '#7fe05a' : '#ff8a7a'}">${v > 1 ? '+' : '−'}${Math.abs(Math.round((v - 1) * 100))}%</span>` : '');
  }
  const wet = $('#wet'), wfx = wetFx();
  wet.hidden = !wfx.text;
  if (wfx.text) { wet.textContent = `On water: ${wfx.text} · ${Math.ceil(S.wetT)} s`; wet.style.color = wfx.c; }
  const u = S.ult / S.ultNeed, ub = $('#ultbtn');
  ub.style.setProperty('--p', u * 100 + '%');
  ub.disabled = u < 1;
  ub.classList.toggle('ready', u >= 1);
  if (u >= 1 && !S.ultWasReady) sfx('ultReady');
  S.ultWasReady = u >= 1;
  $('#ultpct').textContent = u >= 1 ? 'Ready' : Math.floor(u * 100) + '%';
  const live = SET.showStreak && S.t - S.lastKill < 2.5 && S.streak >= 5;
  $('#streak').hidden = !live;
  if (live) { $('#streakn').textContent = `×${S.streak}`; $('#streak').classList.toggle('hot', S.streak >= 50); }
  for (const el of $('#slots').children) { const w = S.moves[el.dataset.k], P = MOVES[el.dataset.k].stat(w.l), cd = (P.cd || 0) * S.cd; el.firstChild.style.height = cd ? clamp(w.t / cd, 0, 1) * 100 + '%' : '0'; }
  const na = nearAltar(), wait = !na && S.altars.find(a => a.kind === 'boss' && a.used && Math.hypot(a.x - S.x, a.z - S.z) < 3.2);
  $('#prompt').hidden = !na && !wait;
  if (wait) $('#prompt').textContent = wait.readyAt ? `Altar recharging: ${Math.ceil(wait.readyAt - S.t)} s` : `${WILD[wait.boss].name} is still out there`;
  if (na) $('#prompt').innerHTML = `<kbd>${keyLabel(SET.keys.interact)}</kbd>${na.kind === 'boss' ? `Call ${WILD[na.boss].name}` : na.kind === 'free' ? 'Open the free chest' : `Open chest · ${chestPrice()} coins${S.coins < chestPrice() ? ' (not enough)' : ''}`}`;
  if (S.boss) { $('#bossfill').style.width = Math.max(0, S.boss.hp / S.boss.maxHp * 100) + '%'; $('#bossbar').classList.toggle('open', S.boss.open > 0); $('#bosstag').textContent = S.boss.open > 0 ? 'Winded: hit it now!' : S.boss.shell ? 'Shielded' : ''; }
}

// Title-screen herd around the partner: your other pets in the colours they wear, then wild monsters until there are nine.
// Between the partner and the back of the camp, never right in front of the camera.
function herdSpot() { let x, z; do { x = rand(-9, 4); z = rand(-2, 8); } while (Math.hypot(x, z) < 2.4); return [x, z]; }
function makeHerd() {
  for (const h of herd.splice(0)) { scene.remove(h.mesh); scene.remove(h.shadow); }
  const pets = Object.keys(PARTNERS).filter(isUnlocked), wild = ['kindlit', 'sprigcub', 'puplash', 'cinderpaw', 'mossaur', 'rippig', 'pebblion', 'blazemane', 'gloomhog', 'kindlit', 'puplash', 'sprigcub'].filter(k => !isUnlocked(k)).slice(0, Math.max(0, 10 - pets.length));
  const all = [...pets.map(pid => ({ pid })), ...wild.map(kind => ({ kind }))];
  all.forEach(h => {
    const [x, z] = herdSpot(), def = WILD[h.pid || h.kind], size = !def ? 2.6 : def.boss ? 2.8 : h.pid ? 2.2 : def.size;
    herd.push({ ...h, spd: def?.spd ?? 4.6, x, z, tx: x, tz: z, wait: rand(0, 2), ph: rand(0, 4), mesh: sprite((h.pid ? petLook(h.pid, 0).mats : WILD_MATS[h.kind])[0].n, size, size, .07), shadow: shadow(size * .3) });
  });
}
function tickHerd(dt, show) {
  for (const h of herd) {
    h.mesh.visible = h.shadow.visible = show && h.pid !== chosen;
    if (!h.mesh.visible) continue;
    h.wait -= dt;
    if (h.wait <= 0) { [h.tx, h.tz] = herdSpot(); h.wait = rand(2.5, 5); }
    const dx = h.tx - h.x, dz = h.tz - h.z, d = Math.hypot(dx, dz);
    const moving = d > .2;
    if (moving) { const v = Math.min(d, h.spd * .45 * dt); h.x += dx / d * v; h.z += dz / d * v; }
    const camRight = (dx * Math.cos(camera.rotation.y) - dz * Math.sin(camera.rotation.y)) > 0;
    // A starter is one drawing that faces left and hops; the others have four walking frames that face right.
    const starter = !!STARTERS[h.pid], M = (h.pid ? petLook(h.pid, 0).mats : WILD_MATS[h.kind])[moving && !starter ? Math.floor(menuT * 7 + h.ph) % 4 : 0];
    h.mesh.material = camRight === starter ? M.m : M.n;
    h.mesh.position.set(h.x, moving && starter ? Math.abs(Math.sin(menuT * 9 + h.ph)) * .25 : 0, h.z);
    h.shadow.position.set(h.x, .03, h.z);
  }
}
