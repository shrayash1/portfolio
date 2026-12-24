// =====================================================================
// Recruiting: challenge, then it appears in the wild, then capture it
// =====================================================================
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
    setTimeout(() => { banner(`Challenge complete: ${WILD[k].name}!`, 'It may appear in the wild in a later run. Bring a pet ball from the Store'); sfx('unlock'); }, 600);
  }
}
// At most one rare per run: a random finished challenge, and it only turns up as often as its rarity allows.
const RARE_CHANCE = { Common: .85, Uncommon: .65, Rare: .45, Legendary: .3 };
function rollRare(D) {
  const list = PROG.ready.filter(k => !isUnlocked(k));
  if (!list.length) return null;
  const k = list[Math.floor(Math.random() * list.length)];
  return Math.random() < RARE_CHANCE[DEX[k].rarity] * D.rare ? k : null;
}
function spawnRare(k) {
  const en = spawn(k, pointInType(WILD[k].el, 45)); // rare pets roam their home region
  en.rare = true; S.ball = null; en.atkT = 1.5; en.flee = 0; en.wait = 0; en.ux = 0; en.uz = 1;
  if (en.boss) en.hp = en.maxHp *= 1.6;
  else { en.hp = en.maxHp *= 10; en.size *= 1.2; en.r *= 1.2; }
  $('#rarept img').src = ICONS[k];
  $('#capui b').textContent = `${DEX[k].rarity} ${WILD[k].name} · ${capInfo(k, S.type).label} catch`;
  banner(`A rare ${WILD[k].name} is roaming the meadow!`, ownBalls().length ? 'Follow the arrow, weaken it, then stay in its ring' : 'You need a pet ball. Pause and open the Store to buy one');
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
  en.capNeed = ci.secs * S.D.capture; en.weak = true; en.cap = 0; en.out = 0; en.flee = 0; en.burn = en.poison = en.seed = null;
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
  const ball = curBall(en);
  // A Crown Ball needs no ring and no fight: get close, and it flies after a moment to change your mind.
  if (ball === 'crown') { if (d < BAL.balls.crown.reach && (en.sure = (en.sure || 0) + dt) >= BAL.balls.crown.wait) beginCapture(en, ball); if (en.ring) en.ring.position.set(en.x, .12, en.z); return; }
  if (!en.weak) return;
  en.ring.position.set(en.x, .12, en.z);
  if (d < CAP_R) { if (ball) en.cap += dt / ballStat(ball, PARTNERS[en.kind].type).ring; en.out = 0; }
  else if (en.cap > 0 && (en.out += dt) >= CAP_GRACE) {
    en.cap = 0; en.out = 0; en.flee = 3;
    banner(`${WILD[en.kind].name} broke free!`, 'Catch up and stay in the ring');
    sfx('weak');
  }
  if (ball && en.cap >= en.capNeed) beginCapture(en, ball);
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
  ui.style.left = (uiV.x * .5 + .5) * innerWidth + 'px';
  ui.style.top = Math.max((-uiV.y * .5 + .5) * innerHeight, Math.max($('#top').offsetTop + $('#top').offsetHeight, 100) + ui.offsetHeight + 6) + 'px'; // never over the clock and HP
  const fill = ui.querySelector('i'), txt = ui.querySelector('small'), ball = curBall(en), key = `<kbd>${keyLabel(SET.keys.ball)}</kbd>`, more = ownBalls().length > (ball ? 1 : 0);
  const line = ball ? `<img class="px" alt="" src="${BALL_URL[ball] ||= ballIcon(ball)}">${BALLS[ball].name} ×${inBag(ball)} · ${Math.round(holdChance(en, ball) * 100)}%${more ? key : ''}` : more ? `${key}Use a Crown Ball` : 'No pet ball: Pause, then Store';
  if (ui.dataset.line !== line) ui.querySelector('em').innerHTML = ui.dataset.line = line;
  ui.classList.toggle('weak', !!en.weak || ball === 'crown');
  if (ball === 'crown') { fill.style.width = (en.sure || 0) / BAL.balls.crown.wait * 100 + '%'; txt.textContent = d < BAL.balls.crown.reach ? 'Throwing…' : 'Get closer to throw it'; }
  else if (en.weak) {
    fill.style.width = en.cap / en.capNeed * 100 + '%';
    txt.textContent = !ball ? 'It is weak enough to catch' : en.cap <= 0 ? 'Step into the ring' : en.out > 0 ? `Back in the ring! ${Math.ceil(CAP_GRACE - en.out)} s` : `Capturing… ${Math.ceil((en.capNeed - en.cap) * ballStat(ball, PARTNERS[en.kind].type).ring)} s`;
  } else { fill.style.width = en.hp / en.maxHp * 100 + '%'; txt.textContent = 'Weaken it'; }
}
// ---------- capture animation: throw, absorb, three shakes, click, stars ----------
let CAP = null;
const BALL_URL = {};
const capCam = new THREE.Vector3(), capLook = new THREE.Vector3();
function beginCapture(en, ball) {
  // Decided and saved straight away, so nothing is lost or won back if the page closes during the animation.
  const held = Math.random() < holdChance(en, ball);
  if (held) {
    PROG.ready = PROG.ready.filter(k => k !== en.kind);
    if (!PROG.unlocked.includes(en.kind)) PROG.unlocked.push(en.kind);
    S.newUnlocks.push(WILD[en.kind].name);
    if (en.ring) { scene.remove(en.ring); en.ring = null; }
    en.rare = false; en.gone = true; // out of play now; the sprite stays only for the animation
    scene.remove(en.shadow);
  } else { en.tries = (en.tries || 0) + 1; en.ring.visible = en.shadow.visible = false; }
  addBag(ball, -1);
  if (en.ice) { scene.remove(en.ice); en.ice = null; }
  // The crowd steps out of the shot while it plays.
  for (const o of S.enemies) if (!o.obj && o !== en) o.mesh.visible = o.shadow.visible = false;
  const shut = SM['ball_' + ball], open = SM['open_' + ball], orb = sprite(shut, .9, .9, .5);
  orb.position.set(S.x, 1.3, S.z);
  CAP = { en, orb, held, shut, open, shakes: held ? 3 : 1 + Math.floor(Math.random() * 3), t: 0, stage: 0, size: en.size, gx: en.x, gz: en.z };
  // Film from the side with fewer trees and rocks in the way.
  const dx = S.x - en.x, dz = S.z - en.z, d = Math.hypot(dx, dz) || 1, blocked = s => [.35, .7, 1].reduce((n, k) => { const x = en.x + dz / d * 6 * s * k, z = en.z - dx / d * 6 * s * k; return n + treesAt(x, z).filter(t => !t.pond && Math.hypot(t.x - x, t.z - z) < t.r + 1.6).length; }, 0);
  CAP.side = blocked(1) <= blocked(-1) ? 1 : -1;
  capCam.copy(camera.position);
  capLook.set(en.x, groundH(en.x, en.z) + 1, en.z);
  state = 'capture';
  $('#hud').classList.add('cine');
  $('#rarept').hidden = $('#capui').hidden = $('#prompt').hidden = true;
  sfx('orbthrow');
}
function tickCaptureAnim(dt) {
  const C = CAP, t = (C.t += dt), en = C.en, o = C.orb, GY = .45, end = 1.9 + C.shakes * .7;
  tickAnims(dt);
  const once = (st, fn) => { if (C.stage < st) { C.stage = st; fn(); } };
  if (t < .7) { // the throw: an arc from you to the pet
    const k = t / .7;
    o.position.set(S.x + (C.gx - S.x) * k, 1.3 + (en.size * .6 - 1.3) * k + Math.sin(k * Math.PI) * 3, S.z + (C.gz - S.z) * k);
    C.shut.rotation = t * 18;
  } else if (t < 1.4) { // it opens and pulls the pet in, in a flash of light
    once(1, () => { o.material = C.open; C.shut.rotation = C.open.rotation = 0; sfx('orbabsorb'); $('#capflash').classList.add('on'); setTimeout(() => $('#capflash').classList.remove('on'), 180); for (let i = 0; i < 12; i++) anim('sparkle', C.gx + rand(-1.5, 1.5), rand(.2, C.size), C.gz + rand(-1.5, 1.5), .9, 10); });
    const k = (t - .7) / .7, sz = C.size * (1 - k) ** 2;
    en.mesh.material = WILD_MATS[en.kind][0].fn;
    en.mesh.scale.set(Math.max(.01, sz), Math.max(.01, sz), 1);
    en.mesh.position.set(C.gx, en.size * .6 * k, C.gz);
    o.scale.setScalar(.9 + Math.sin(k * Math.PI) * .5);
  } else if (t < 1.9) { // it snaps shut and drops, with one bounce
    once(2, () => { if (C.held) scene.remove(en.mesh); else en.mesh.visible = false; o.material = C.shut; o.scale.setScalar(.9); sfx('orbtick'); });
    const k = (t - 1.4) / .5, Y0 = en.size * .6;
    o.position.y = k < .7 ? Y0 + (GY - Y0) * (k / .7) ** 2 : GY + Math.sin((k - .7) / .3 * Math.PI) * .35;
  } else if (t < end) { // up to three shakes; a pet that breaks out does it after one of them
    const n = Math.floor((t - 1.9) / .7), f = ((t - 1.9) % .7) / .7;
    once(3 + n, () => sfx('orbtick'));
    o.position.y = GY;
    C.shut.rotation = f < .6 ? Math.sin(f / .6 * TAU) * .55 : 0;
    o.position.x = C.gx + (f < .6 ? Math.sin(f / .6 * TAU) * .12 : 0);
  } else if (!C.held) { // it bursts open and the pet is back, a little easier to hold next time
    once(9, () => {
      o.material = C.open; C.shut.rotation = 0; o.position.x = C.gx; en.mesh.visible = true; sfx('weak'); sfx('orbabsorb');
      for (let i = 0; i < 12; i++) anim('sparkle', C.gx + rand(-1.5, 1.5), rand(.2, C.size), C.gz + rand(-1.5, 1.5), .9, 10);
      const left = ownBalls().length;
      $('#capcard').innerHTML = `<img class="px" alt="" src="${ICONS[en.kind]}"><div><span class="kick">It broke out!</span><b>${WILD[en.kind].name} is still weak</b><small>${left ? `Catch up and try again: +${Math.round(BAL.ballAgain * 100)}% each time` : 'That was your last pet ball. Pause and open the Store'}</small></div>`;
      $('#capcard').hidden = false;
    });
    const k = Math.min(1, (t - end) / .35), sz = Math.max(.01, C.size * k);
    en.mesh.scale.set(sz, sz, 1); en.mesh.position.set(C.gx, 0, C.gz); o.scale.setScalar(Math.max(.01, .9 * (1 - k)));
    if (t > end + 1.8) { en.cap = en.out = en.sure = 0; en.flee = 3; en.ring.visible = true; endCapture(); }
  } else { // click: caught
    once(10, () => {
      C.shut.rotation = 0; o.position.x = C.gx;
      sfx('orbclick');
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; anim('spark', C.gx + Math.cos(a) * 1.2, 1 + Math.abs(Math.sin(a)), C.gz + Math.sin(a) * 1.2, 1.3, 12, { cy: .5 }); }
      for (let i = 0; i < 18; i++) anim('sparkle', C.gx + rand(-2, 2), rand(.3, 3), C.gz + rand(-2, 2), 1, 8);
      const k = en.kind, leg = TRAITS[LEGEND_TRAIT[k]], card = $('#capcard');
      card.innerHTML = `<img class="px" alt="" src="${ICONS[k]}"><div><span class="kick">Gotcha!</span><b>${WILD[k].name} was captured</b><small>${leg ? `New power-up for every partner: ${leg.name}` : `${DEX[k].rarity} partner. Pick it from the Wild Dex.`}</small></div>`;
      card.hidden = false;
    });
    if (t > 6) endCapture();
  }
}
function endCapture() {
  scene.remove(CAP.orb); CAP = null;
  for (const m of S.enemies) if (!m.obj) m.mesh.visible = m.shadow.visible = true;
  $('#capcard').hidden = true; $('#hud').classList.remove('cine');
  S.shield = Math.max(S.shield, 2); // a moment to get your bearings
  state = 'play'; last = performance.now();
}
function captureCamera(dt) {
  // Swing in close, side-on to the pet and you, for the moment.
  const gh = groundH(CAP.gx, CAP.gz), k = 1 - Math.exp(-3 * dt);
  const dx = S.x - CAP.gx, dz = S.z - CAP.gz, d = Math.hypot(dx, dz) || 1;
  capCam.lerp(uiV.set(CAP.gx + dz / d * 6 * CAP.side + dx / d * 1.5, gh + 2.6, CAP.gz - dx / d * 6 * CAP.side + dz / d * 1.5), k);
  capLook.lerp(uiV.set(CAP.gx, gh + 1, CAP.gz), k);
  camera.position.copy(capCam);
  camera.lookAt(capLook);
}
