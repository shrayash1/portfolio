// =====================================================================
// Loop
// =====================================================================
const camPos = new THREE.Vector3(), target = new THREE.Vector3();
let last = performance.now();
let lastDraw = 0, fpsN = 0, fpsT = 0, cullN = 0, radarAt = 0, hudAt = 0;
function frame(now) {
  // Queue the next frame first: if anything below throws, the game keeps running and Restart still works.
  requestAnimationFrame(frame);
  // Frame-rate limit: skip this display frame if it comes too soon.
  if (SET.fps && now - lastDraw < 1000 / SET.fps - 2) return;
  fpsN++; if (now - fpsT > 500) { if (SET.showFps) $('#fps').textContent = Math.round(fpsN * 1000 / (now - fpsT)) + ' FPS'; fpsN = 0; fpsT = now; }
  lastDraw = now;
  // A frame's timestamp can be a touch older than a performance.now() taken in a click handler: never step backwards.
  const dt = clamp((now - last) / 1000, 0, .05);
  last = now;
  if (state === 'play') { update(dt); if (state === 'play') updateRareUI(); if (state !== 'title') { if (now - radarAt > 50) { radarAt = now; drawRadar(); } if (now - hudAt > 66) { hudAt = now; updateHud(); } } }
  else if (state === 'capture') tickCaptureAnim(dt);
  tickHerd(dt, state === 'title');
  if (state === 'title') {
    menuT += dt;
    S.faceBack = false; S.faceRight = Math.sin(menuT * .7) > 0; S.moving = screen === 'select';
    drawPlayer(menuT);
    const narrow = innerWidth < innerHeight, sel = screen === 'select', gh0 = S.py;
    // Title: a low shot of the partner in the right part of the frame, the menu on the left, with a slow sway.
    const a = Math.PI + Math.sin(menuT * .12) * (sel ? .9 : .28), d = sel ? (narrow ? 8 : 6.5) : 9;
    camera.position.set(Math.sin(a) * d, gh0 + (sel ? 1.9 : 2), Math.cos(a) * d);
    const off = sel || narrow ? 0 : 3.2;
    camera.lookAt(-Math.cos(a) * off, gh0 + (sel ? (narrow ? -.6 : .1) : 1.1), Math.sin(a) * off);
  } else if (S) {
    drawPlayer(S.t);
    const d = SET.camDist * (1 + S.stage * .08);
    S.camY += (groundH(S.x, S.z) - S.camY) * Math.min(1, dt * 7); // eases over ledges and ignores jumps
    const gh = S.camY;
    target.set(S.x, 1.4 + gh, S.z);
    camPos.set(S.x - Math.sin(yaw) * d * Math.cos(pitch), 1.4 + gh + d * Math.sin(pitch), S.z - Math.cos(yaw) * d * Math.cos(pitch));
    camPos.y = Math.max(.8 + groundH(camPos.x, camPos.z), camPos.y);
    camera.position.copy(camPos);
    if (shake > 0 && state === 'play') { camera.position.x += rand(-1, 1) * shake * .5; camera.position.y += rand(-1, 1) * shake * .5; }
    shake = Math.max(0, shake - dt);
    camera.lookAt(target);
    if (CAP) captureCamera(dt);
  }
  // Lift everything onto the hills for this draw only, then put the flat game positions back.
  SKY.position.x = camera.position.x; SKY.position.z = camera.position.z;
  if ((cullN = (cullN + 1) % 20) === 0) cullDecor();
  const kids = scene.children;
  for (const o of kids) {
    const u = o.userData;
    if (u.flat || !o.visible) continue;
    if (u.gx !== o.position.x || u.gz !== o.position.z) { u.gx = o.position.x; u.gz = o.position.z; u.gh = groundH(u.gx, u.gz); }
    u.y0 = o.position.y; o.position.y += u.gh; u.lift = true;
  }
  drawBatch();
  renderer.render(scene, camera);
  for (const o of kids) if (o.userData.lift) { o.position.y = o.userData.y0; o.userData.lift = false; }
}

async function boot() {
  SHEET = await loadImage('mons24.png');
  for (const t in STARTERS) {
    ART.starter[t] = [0, 1, 2].map(st => ({ front: drawStarter(t, st, false), back: drawStarter(t, st, true) }));
    STARTER_MATS[t] = ART.starter[t].map(a => ({ front: matSet(a.front), back: matSet(a.back) }));
  }
  for (const k in WILD) { const fr = monFrames(WILD[k].id, WILD[k].tint); WILD_ART[k] = fr; ICONS[k] = fr[0].toDataURL(); WILD_MATS[k] = fr.map(c => matSet(c, true)); }
  for (const k in VFXDRAW) {
    const [n, w, h, fn, opts] = VFXDRAW[k];
    SRC.vfx[k] = Array.from({ length: n }, (_, i) => draw(w, h, x => fn(x, i), opts));
    VFX[k] = { w, h, mats: SRC.vfx[k].map(c => smat(c)) };
  }
  for (const k in SMALL) { const [w, h, fn] = SMALL[k]; SRC.sm[k] = draw(w, h, fn); }
  for (const k of ['vineA', 'vineB', 'thornA']) SRC.sm[k + 'd'] = flipV(SRC.sm[k]);
  for (const k in SRC.sm) SM[k] = smat(SRC.sm[k]);
  SM.ember = [SM.ember0, SM.ember1];
  SM.fireball = [SM.fireball0, SM.fireball1];
  SRC.tex.vine = draw(...TEXDRAW.vine);
  SRC.tex.vortex = vortexCanvas();
  TEX.vine = vineTex(SRC.tex.vine);
  TEX.vortex = tex(SRC.tex.vortex);
  VINE_MAT = vineMat(TEX.vine);
  WILD_MATS.pod = Array(4).fill(matSet(draw(26, 26, x => { e(x, 13, 22, 9, 3, '#5a8a3a'); e(x, 13, 14, 8, 9, '#3f9a4a'); e(x, 12, 12, 6, 6, '#7fd05a'); e(x, 11, 10, 3, 3, '#d6ff9a'); r(x, 12, 2, 2, 5, '#3f7a3a'); e(x, 9, 4, 3, 2, '#7fd05a'); e(x, 17, 4, 3, 2, '#7fd05a'); }), true));
  // Recruits: stage 0 is the wild sprite, stages 1 and 2 the drawn evolutions. The Wild Dex shows frame 0 of each.
  for (const k in RECRUIT_NEED) {
    const evo = [1, 2].map(st => evoFrames(k, st));
    EVO_CV[k] = evo[1];
    EVO_MATS[k] = [WILD_MATS[k], ...evo.map(fr => fr.map(c => matSet(c)))];
    DEX_IMG[k] = [WILD_ART[k][0], evo[0][0], evo[1][0]].map(c => ({ src: c.toDataURL(), px: c.width }));
  }
  for (const t in STARTERS) DEX_IMG[t] = ART.starter[t].map(a => ({ src: a.front.toDataURL(), px: 48 }));
  LOCK_ICON = draw(10, 12, x => { x.strokeStyle = '#5d6680'; x.lineWidth = 2; x.beginPath(); x.arc(5, 5, 2.6, Math.PI, 0); x.stroke(); r(x, 1, 5, 8, 6, '#f6c445'); r(x, 4, 7, 2, 2, '#1d2433'); }).toDataURL();
  buildWorld();
  player = sprite(STARTER_MATS.fire[0].front.n, 3, 3, .06);
  player.userData.flat = true; // drawn at S.py, which has its own gravity
  playerShadow = shadow(.9);
  buddy = sprite(STARTER_MATS.fire[0].front.n, 2.4, 2.4, .06);
  buddyShadow = shadow(.7);
  shieldMesh = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 8), new THREE.MeshBasicMaterial({ color: '#9fc4ff', transparent: true, opacity: .4, wireframe: true }));
  shieldMesh.visible = false;
  scene.add(shieldMesh);
  // Rock Shell: a stone-coloured cage while the shell is up.
  shellMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 0), new THREE.MeshBasicMaterial({ color: '#c9a46a', transparent: true, opacity: .55, wireframe: true }));
  shellMesh.visible = false;
  scene.add(shellMesh);
  $('#dexsearch').oninput = e => { dexQuery = e.target.value; renderDexList(); };
  radarCtx = $('#radar').getContext('2d');
  $('#coinimg').src = SRC.sm.wcoin.toDataURL();
  makeHerd();
  initSettings();
  try { const saved = localStorage.getItem('pocketwilds-partner'); if (saved && PARTNERS[saved] && isUnlocked(saved)) chosen = saved; } catch {}
  if (matchMedia('(pointer: coarse)').matches) $('#hint').textContent = 'Left thumb moves (the camera follows) · right thumb looks around · Jump and Dash buttons · circle = ultimate · E at chests and altars';
  $('#loading').remove();
  toTitle();
  requestAnimationFrame(frame);
}
boot().catch(err => { $('#loading').textContent = 'The sprite sheet failed to load. Reload the page to try again.'; console.error(err); });
