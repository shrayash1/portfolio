// =====================================================================
// Input
// =====================================================================
const cvs = renderer.domElement;
function lockMouse() { if (matchMedia('(pointer: fine)').matches) { try { cvs.requestPointerLock?.()?.catch?.(() => {}); } catch {} } }
function unlockMouse() { if (document.pointerLockElement) { expectUnlock = true; document.exitPointerLock(); } }
const locked = () => document.pointerLockElement === cvs;
function turn(dx, dy) { yaw -= dx * .0035 * SET.sens; pitch = clamp(pitch + dy * .0025 * SET.sens * (SET.invertY ? -1 : 1), .05, 1.15); }
document.addEventListener('mousemove', e => { if (state === 'play' && (locked() || dragLook)) turn(e.movementX, e.movementY); });
document.addEventListener('pointerlockchange', () => {
  $('#crosshair').hidden = !locked();
  // The browser eats Esc to release the mouse, so a release we didn't ask for means "pause".
  if (!locked() && !expectUnlock && state === 'play') { setPause(true); lastUnlockPause = performance.now(); }
  expectUnlock = false;
});
addEventListener('keydown', e => {
  // Typing in the Wild Dex search box: only Esc works as a hotkey.
  if (e.target.type === 'search' && e.code !== 'Escape') return;
  // Waiting for a new key in Settings > Keys: this press is the new binding (Esc cancels).
  if (waitKey) { e.preventDefault(); if (e.code !== 'Escape') { SET.keys[waitKey] = e.code; saveSet(); } waitKey = null; renderSettings(); return; }
  keys.add(e.code);
  const K = SET.keys, is = a => e.code === K[a] || (a === 'dash' && K.dash === 'ShiftLeft' && e.code === 'ShiftRight');
  const was = state; // a card picked by number puts the game back in play: the same press must not also use a help item
  if (state === 'levelup' && /^Digit[1-4]$/.test(e.code)) $({ evolve: '#paths', reward: '#rewards' }[screen] || '#choices').children[+e.code.slice(5) - 1]?.click();
  if (screen === 'shop' && /^Digit[123]$/.test(e.code)) $('#shopcards').children[+e.code.slice(5) - 1]?.click();
  if (screen === 'levelup' && is('reroll')) $('#rerollbtn').click();
  if (screen === 'levelup' && is('skip')) $('#skipbtn').click();
  if (is('map') && (state === 'play' || screen === 'pause' || screen === 'bigmap')) { e.preventDefault(); toggleMap(); }
  if (is('ult') && state === 'play') { e.preventDefault(); useUlt(); }
  if (is('interact') && state === 'play' && !e.repeat) interact();
  if (is('ball') && !e.repeat) switchBall();
  if (was === 'play' && !e.repeat && /^Digit[1-5]$/.test(e.code)) useHelp(Object.keys(HELP)[+e.code.slice(5) - 1]);
  if (is('dash') && !e.repeat) dash();
  if (is('jump') && state === 'play') { e.preventDefault(); if (!e.repeat) jump(); }
  if (is('mute') && !e.repeat) toggleMute();
  if (is('fs') && !e.repeat) $('#fsbtn').click();
  if (e.code === 'Enter' && screen === 'title' && document.activeElement === document.body) toSelect();
  if (e.code === 'Escape' || is('pause')) {
    if (performance.now() - lastUnlockPause < 300) return;
    if (['help', 'settings', 'credits', 'dex', 'progress', 'store', 'camp'].includes(screen)) closeSub();
    else if (screen === 'shop') toSetup();
    else if (screen === 'setup') toSelect();
    else if (screen === 'bigmap') setPause(false);
    else if (state === 'play') setPause(true);
    else if (state === 'pause') setPause(false);
    else if (screen === 'select') toTitle();
  }
});
addEventListener('keyup', e => keys.delete(e.code));
// Browsers only start audio after a user gesture.
for (const ev of ['pointerdown', 'pointerup', 'click', 'touchend', 'keydown']) addEventListener(ev, audioInit, true);
document.addEventListener('click', e => { if (e.target.closest('button, label.btn')) sfx('click'); });
addEventListener('blur', () => { keys.clear(); setPause(true); });
// Without this the 3D view silently freezes (menus still work) until a reload. three.js restores itself if the context comes back.
let gfxTimer;
cvs.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  setPause(true);
  banner('Graphics paused', 'Your graphics card needs a moment');
  gfxTimer = setTimeout(() => {
    const d = document.createElement('div');
    d.id = 'loading';
    d.innerHTML = '<div style="text-align:center">The graphics stopped responding.<br><small>Your unlocks and best times are saved.</small><br><br><button class="btn">Reload</button></div>';
    d.querySelector('button').onclick = () => location.reload();
    document.body.appendChild(d);
  }, 4000);
});
cvs.addEventListener('webglcontextrestored', () => { clearTimeout(gfxTimer); $('#loading')?.remove(); banner('Graphics are back', 'Resume when you are ready'); });
document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); applyVolumes(); });
// The rotate prompt covers the game in portrait, so pause while it shows.
matchMedia('(pointer: coarse) and (orientation: portrait)').addEventListener('change', e => e.matches && setPause(true));
cvs.addEventListener('wheel', e => { if (state !== 'play') return; SET.camDist = clamp(SET.camDist + Math.sign(e.deltaY) * .8, 7, 18); saveSet(); }, { passive: true });
const stickEl = $('#stick'), knob = stickEl.firstChild;
cvs.addEventListener('pointerdown', e => {
  if (state !== 'play') return;
  if (e.pointerType === 'mouse') { if (!locked()) { lockMouse(); dragLook = true; } return; }
  if (e.clientX < innerWidth * .45 && !stick.on) {
    Object.assign(stick, { on: true, id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
    stickEl.style.left = e.clientX + 'px'; stickEl.style.top = e.clientY + 'px'; stickEl.hidden = false;
  } else if (lookTouch.id === null) Object.assign(lookTouch, { id: e.pointerId, x: e.clientX, y: e.clientY });
  $('#hint').hidden = true;
});
cvs.addEventListener('pointermove', e => {
  if (e.pointerId === stick.id && stick.on) {
    let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy;
    const d = Math.hypot(dx, dy), max = 45;
    if (d > max) { dx *= max / d; dy *= max / d; }
    stick.x = dx / max; stick.y = dy / max;
    knob.style.transform = `translate(${dx}px,${dy}px)`;
  } else if (e.pointerId === lookTouch.id) { turn((e.clientX - lookTouch.x) * 1.6, (e.clientY - lookTouch.y) * 1.6); lookTouch.x = e.clientX; lookTouch.y = e.clientY; }
});
const pointerEnd = e => {
  if (e.pointerType === 'mouse') dragLook = false;
  if (e.pointerId === stick.id) { stick.on = false; stick.id = null; stick.x = stick.y = 0; stickEl.hidden = true; knob.style.transform = ''; }
  if (e.pointerId === lookTouch.id) lookTouch.id = null;
};
addEventListener('pointerup', pointerEnd);
addEventListener('pointercancel', pointerEnd);
$('#ultbtn').onclick = useUlt;
$('#pausebtn').onclick = () => setPause(true);
$('#bossbtn').onclick = interact;
$('#capui').addEventListener('pointerdown', e => { e.preventDefault(); switchBall(); });
$('#dashbtn').addEventListener('pointerdown', e => { e.preventDefault(); dash(); });
$('#jumpbtn').addEventListener('pointerdown', e => { e.preventDefault(); jump(); });
// The button also sets the default: leave full screen with it and the game stops going back on its own.
$('#fsbtn').onclick = () => { SET.autoFs = !fsNow(); saveSet(); if (fsNow()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else goFullscreen(); };
if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled)) $('#fsbtn').hidden = true; // iPhone Safari has no page full screen
// Full screen by default. Browsers only allow it from a click or key press, so the first one does it.
const firstGesture = e => {
  if (e.target.closest?.('#fsbtn') || e.code === 'Escape') return;
  removeEventListener('click', firstGesture, true); removeEventListener('keydown', firstGesture, true);
  if (SET.autoFs) goFullscreen();
};
addEventListener('click', firstGesture, true); addEventListener('keydown', firstGesture, true);
// Phones: fill the screen and prefer landscape. iPhone Safari has no page fullscreen, so failures are ignored.
const fsNow = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function goFullscreen() {
  if (fsNow()) return;
  const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
  req?.call(el, { navigationUI: 'hide' })?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => {}), () => {});
}
$('#resumebtn').onclick = () => setPause(false);
$('#shopstart').onclick = beginRun;
$('#shopback').onclick = toSetup;
$('#setupgo').onclick = startGame;
$('#setupback').onclick = toSelect;
$('#keepbtn').onclick = keepFighting;
$('#modebtn').onclick = toSetup;
$('#mapbtn').onclick = toggleMap;
$('#mapback').onclick = () => { showScreen('pause'); $('#resumebtn').focus(); };
$('#restartbtn').onclick = startGame;
$('#quitbtn').onclick = toTitle;
$('#playbtn').onclick = toSelect;
$('#selectback').onclick = toTitle;
$('#startbtn').onclick = toSetup;
$('#againbtn').onclick = startGame;
$('#changebtn').onclick = toSelect;
$('#titlebtn').onclick = toTitle;
document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openSub(b.dataset.open));
document.querySelectorAll('[data-close]').forEach(b => b.onclick = closeSub);
