// =====================================================================
// Screens & menus
// =====================================================================
const SCREENS = ['title', 'select', 'help', 'settings', 'credits', 'dex', 'pause', 'bigmap', 'setup', 'progress', 'store', 'camp', 'shop', 'levelup', 'reward', 'evolve', 'over'];
function showScreen(id) {
  screen = id;
  for (const s of SCREENS) $('#' + s).hidden = s !== id;
  const inMenu = state === 'title';
  document.body.classList.toggle('playing', id === null);
  // Focusing a button far down scrolls there: start at the top anyway. The pause screen keeps Continue in view.
  if (id && id !== 'pause') requestAnimationFrame(() => { $('#' + id).scrollTop = 0; });
  if (id === 'title') { $('#titlebank').textContent = PROG.bank; $('#titlecoinimg').src = SRC.sm.wcoin.toDataURL(); }
  $('#hud').hidden = inMenu;
}
function openSub(id) { returnTo = screen; if (id === 'settings') { waitKey = null; resetAsk = false; renderSettings(); } if (id === 'progress') renderProgress(); if (id === 'store') renderStore(); if (id === 'camp') renderCamp(); if (id === 'dex') { dexSel = chosen; dexStage = 0; renderDex(); } showScreen(id); $('#' + id).querySelector('button, input')?.focus(); }
function closeSub() { if (returnTo === 'pause') renderPauseInfo(); if (returnTo === 'select') renderPicks(); if (returnTo === 'shop') { shopCart = new Set(); renderShop(); } showScreen(returnTo); $('#' + returnTo)?.querySelector('button')?.focus(); }
let bannerTimer;
function banner(text, sub = '') {
  $('#bannerbox').innerHTML = text + (sub ? `<small>${sub}</small>` : '');
  $('#banner').classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => $('#banner').classList.remove('show'), 2600);
}
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function toTitle() {
  unlockMouse();
  state = 'title';
  newRun(chosen); makeHerd();
  showScreen('title');
  $('#playbtn').focus();
}
function toSelect() { state = 'title'; showScreen('select'); renderPicks(); $('.pick.on')?.focus(); }
// Pre-run shop: unspent coins are banked, and before each run 3 random upgrades are offered. Buy any, all or none; they last that one run.
const PREP = {
  power: { name: 'Power Snack', icon: 'it_band', c: '#e8483a', price: 40, desc: '+15% damage.', apply: () => S.dmg *= 1.15 },
  hide: { name: 'Tough Hide', icon: 'it_heart', c: '#e8483a', price: 30, desc: '+30 max HP.', apply: () => { S.maxHp += 30; S.hp += 30; } },
  boots: { name: 'Swift Boots', icon: 'it_feather', c: '#4a9be8', price: 30, desc: '+10% move speed.', apply: () => S.spd *= 1.1 },
  focus: { name: 'Focus Tea', icon: 'it_claw', c: '#4a9be8', price: 40, desc: 'Moves recharge 10% faster.', apply: () => S.cd *= .9 },
  tonic: { name: 'Status Tonic', icon: 'it_charm', c: '#b070e0', price: 30, desc: 'Status effects happen 25% more often.', apply: () => S.stBonus = (S.stBonus || 1) * 1.25 },
  scholar: { name: 'Field Notes', icon: 'it_lens', c: '#4ccf5c', price: 45, desc: '+20% experience.', apply: () => S.xpMul = (S.xpMul || 1) * 1.2 },
  purse: { name: 'Lucky Purse', icon: 'it_coin', c: '#c8961e', price: 35, desc: 'Monsters drop coins 50% more often, until you hold 200.', apply: () => S.coinMul = 1.5 },
  move: { name: 'Practice Scroll', icon: 'it_scroll', c: '#f08030', price: 50, desc: 'Start with a second random move.', apply: () => { const l = Object.keys(MOVES).filter(k => MOVES[k].el === S.type && !S.moves[k]); S.moves[l[Math.floor(Math.random() * l.length)]] = { l: 1, t: .5, a: 0 }; renderKit(); } },
  head: { name: 'Head Start', icon: 'it_candy', c: '#f08030', price: 60, desc: 'Start two levels up, with both picks.', apply: () => { gainXp(S.need); gainXp(S.need); } },
  ult: { name: 'Charged Up', icon: 'it_core', c: '#f6c445', price: 25, desc: 'Start with your ultimate ready.', apply: () => S.ult = S.ultNeed },
  packs: { name: 'Second Thoughts', icon: 'it_lode', c: '#9a96a0', price: 20, desc: '+3 rerolls and +2 skips on level-ups.', apply: () => { S.rerolls += 3; S.skips += 2; } },
};
let shopOffers = [], shopCart = new Set();
// Upgrades cost more where a run pays more, so a big bank can't buy an easy Hard run every time.
const shopMul = () => (RUN.mode === 'daily' ? BAL.daily : BAL.diff[RUN.diff]).shop;
const prepPrice = k => Math.round(PREP[k].price * shopMul() / 5) * 5;
const cartCost = () => [...shopCart].reduce((a, k) => a + prepPrice(k), 0);
function bankCoins() { if (!S?.coins) return; const n = Math.round(S.coins * S.D.bank); S.banked = (S.banked || 0) + n; PROG.bank += n; S.coins = 0; saveProg(); }
// What the next run will be. Remembered between visits.
const RUN = Object.assign({ mode: 'survival', diff: 'normal', arena: 'verdant' }, readJSON('pocketwilds-run'));
if (!BAL.diff[RUN.diff]) RUN.diff = 'normal';
const runOpts = () => RUN.mode === 'daily' ? { diff: BAL.daily.base, rule: dailyRule() } : { diff: RUN.diff, arena: RUN.mode === 'arena' && arenaOpen(RUN.arena) ? RUN.arena : null };
function startGame() {
  if (SET.autoFs) goFullscreen();
  newRun(chosen); // this banks any coins from the run being left
  shopCart = new Set();
  shopOffers = Object.keys(PREP).sort(() => Math.random() - .5).slice(0, 3);
  // No point showing the shop if nothing on it is affordable.
  if (PROG.bank < Math.min(...shopOffers.map(prepPrice))) { beginRun(); return; }
  state = 'title';
  unlockMouse();
  renderShop();
  showScreen('shop');
  $('#shopstart').focus();
}
function renderShop() {
  const left = PROG.bank - cartCost();
  $('#shopcoins').textContent = left;
  $('#shopnote').textContent = shopMul() > 1 ? `Hard pays more, so upgrades cost ×${shopMul()} here.` : '';
  $('#shopimg').src = SRC.sm.wcoin.toDataURL();
  $('#shopstart').textContent = shopCart.size ? `Start run · spend ${cartCost()} coins` : 'Start run without upgrades';
  $('#shopcards').innerHTML = shopOffers.map((k, i) => {
    const P = PREP[k], cost = prepPrice(k), on = shopCart.has(k), can = on || cost <= left;
    return `<button class="choice plate ${on ? 'on' : ''} ${can ? '' : 'off'}" data-prep="${k}" aria-pressed="${on}" style="--c:${P.c}" ${can ? '' : 'aria-disabled="true"'}>
      <div class="head"><span class="kind">${cost} coins</span>${on ? '<span class="new">Selected</span>' : ''}</div>
      <img class="px prepimg" alt="" src="${SRC.sm[P.icon].toDataURL()}"><h3>${P.name}</h3><p>${P.desc}</p>
      <span class="key">${can ? `[${i + 1}]` : `${cost - left} more coins`}</span></button>`;
  }).join('');
  $('#shopcards').querySelectorAll('button').forEach(b => b.onclick = () => {
    const k = b.dataset.prep;
    if (shopCart.has(k)) shopCart.delete(k); else if (prepPrice(k) <= PROG.bank - cartCost()) shopCart.add(k); else { sfx('weak'); return; }
    sfx('item'); renderShop(); $(`[data-prep="${k}"]`).focus();
  });
}
function beginRun() {
  const bought = [...shopCart];
  newRun(chosen, runOpts());
  // Coins are only taken here, so leaving the shop costs nothing.
  PROG.bank -= bought.reduce((a, k) => a + prepPrice(k), 0);
  if (bought.length) saveProg();
  S.prep = bought.map(k => PREP[k].name);
  for (const k of bought) PREP[k].apply();
  shopCart = new Set();
  state = 'play';
  showScreen(null);
  $('#hint').hidden = !SET.showHint;
  last = performance.now();
  lockMouse();
  if (S.daily) banner(`Daily challenge: ${RULES[S.daily].name}`, RULES[S.daily].desc);
  else if (S.arena) banner(S.arena.def.name, S.arena.def.twist);
  else if (S.prep.length) banner('Ready for this run', S.prep.join(' · '));
}
function setPause(on) {
  if (on && state === 'play') { state = 'pause'; renderPauseInfo(); showScreen('pause'); unlockMouse(); $('#resumebtn').focus(); }
  else if (!on && state === 'pause') { state = 'play'; showScreen(null); last = performance.now(); lockMouse(); }
}
// Pause screen: a run summary and every move you have with its current numbers.
const big = v => v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e4 ? (v / 1e3).toFixed(1) + 'k' : String(Math.round(v));
let pauseItem = null;
function renderPauseInfo() {
  const a = S.a, img = formImg();
  $('#mapbtn').hidden = !!S.arena;
  $('#phead').style.setProperty('--c', TYPE_COLOR[S.type]);
  $('#phead').innerHTML = `<div class="portrait" style="--c:${TYPE_COLOR[S.type]}"><img class="px" alt="" src="${img.src}" style="width:${img.px * (img.px === 48 ? 1.6 : 2.2)}px"></div>
    <div><span class="kick">Paused · ${S.arena ? S.arena.def.name : S.daily ? 'Daily challenge' : 'Meadow'} · ${S.D.tag} · Lv ${S.level}${S.level >= MAX_LEVEL ? ' MAX' : ''}</span><h2>${formName()} ${badgeT(S.type)}${badgeS(partnerStatus(a))}</h2>
      <div class="pbars"><span>HP</span><div class="bar"><i style="width:${S.hp / S.maxHp * 100}%"></i></div><b>${Math.ceil(S.hp)}/${S.maxHp}</b>
      <span>EXP</span><div class="bar"><i style="width:${S.xp / S.need * 100}%;background:var(--xp)"></i></div><b>${Math.floor(S.xp)}/${S.need}</b></div></div>
    <div class="ptiles">${[[fmt(S.t), 'Time'], [S.kills, 'KOs'], [big(S.dmgDone), 'Damage'], [big(S.dmgDone / Math.max(1, S.t)), 'Dmg/s'], [`×${S.bestStreak}`, 'Best streak'], [S.coins, 'Coins']].map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>`;
  $('#pmovecount').textContent = `${Object.keys(S.moves).length} learned`;
  $('#pmoves').innerHTML = `<div class="abil"><span class="dexno">Ability</span><b>${S.ab.name}</b><p>${S.ab.desc}</p></div>`
    + (S.path ? `<div class="abil"><span class="dexno">Final form</span><b>${S.path.name}</b><p>${S.path.points.join('. ')}.</p></div>` : '')
    + Object.entries(S.moves).map(([k, w]) => `<div class="mv" style="--c:${TYPE_COLOR[MOVES[k].el]}"><h5>${MOVES[k].name}<span class="tagl">Lv ${w.l}</span></h5><p>${MOVES[k].blurb}</p>${levelNums(k, w.l - 1).replace(/[\d.]+[^<]*→ /g, '')}</div>`).join('');
  const held = Object.entries(S.held);
  $('#pitemcount').textContent = `${held.reduce((n, [, c]) => n + c, 0)} in total`;
  $('#pitems').innerHTML = held.map(([k, c]) => `<button data-it="${k}" class="${k === pauseItem ? 'on' : ''}" style="--c:${RAR_COLOR[HELD[k].rar]}" aria-label="${HELD[k].name}"><img class="px" alt="" src="${SRC.sm['it_' + k].toDataURL()}">${c > 1 ? `<em>×${c}</em>` : ''}</button>`).join('');
  const it = HELD[pauseItem];
  $('#pitem').innerHTML = !held.length ? '<p class="note">No items yet. Open chests on the map with E: they cost wild coins, which monsters sometimes drop. The first boss at each altar leaves a free chest.</p>'
    : it ? `<div class="abil"><b>${it.name}</b><span class="st" style="background:${RAR_COLOR[it.rar]};color:#fff">${it.rar}</span> <span class="small" style="color:var(--soft)">×${S.held[pauseItem]} of ${it.max}</span><p>${it.desc}</p></div>` : '<p class="note">Pick an item to see what it does.</p>';
  if (S.prep?.length) $('#pitem').insertAdjacentHTML('beforeend', `<p class="note"><b>Prepared for this run:</b> ${S.prep.join(', ')}</p>`);
  $('#pitems').querySelectorAll('button').forEach(b => b.onclick = () => { pauseItem = b.dataset.it; renderPauseInfo(); $(`[data-it="${pauseItem}"]`).focus(); });
  // Stats against the partner's base (evolutions count as base).
  const B = S.base, row = (l, v, base, f, better = v > base + 1e-9) => `<span>${l}</span><b class="${better ? 'up' : ''}">${f(v)}</b>`;
  const pct = v => Math.round(v * 100) + '%';
  $('#pstats').innerHTML = `<div class="pstat"><h4>Attack</h4>
    ${row('Damage', S.dmg * power() / B.dmg, 1, pct)}
    ${row('Critical hits', S.crit, B.crit, pct)}
    ${row('Recharge speed', 1 / S.cd, 1 / B.cd, pct)}
    ${row('Area and reach', S.area, B.area, pct)}
    ${row('Status chance', S.stBonus || 1, 1, pct)}
    ${row('Status damage', S.dotMul || 1, 1, pct)}
    <h4>Defense</h4>
    ${row('Max HP', S.maxHp, B.maxHp, Math.round)}
    ${row('Regen / s', S.regen, B.regen, v => num(v))}
    ${row('Armor', S.armor, B.armor, v => num(v))}
    <h4>Utility</h4>
    ${row('Move speed', S.spd, B.spd, v => num(v) + ' m/s')}
    ${row('Pickup range', S.magnet, 3, v => num(v) + ' m')}
    ${row('Experience', S.xpMul || 1, 1, pct)}
    ${row('Rerolls / skips', S.rerolls + S.skips, 99, () => `${S.rerolls} / ${S.skips}`, false)}</div>`;
}
// World map. North is up. Terrain is the MAP_BG image; unexplored ground stays under fog until you have been near it.
const MV = { zoom: 1, cx: 0, cz: 0, drag: null };
const SEEN_N = 64, seenIx = (x, z) => { const f = v => clamp(Math.floor((v / MAP_SPAN + .5) * SEEN_N), 0, SEEN_N - 1); return f(z) * SEEN_N + f(x); };
function revealFog() {
  const X = (S.x / MAP_SPAN + .5) * 128, Z = (S.z / MAP_SPAN + .5) * 128, R = 42 / MAP_SPAN * 128, c = S.fog.getContext('2d');
  c.globalCompositeOperation = 'destination-out';
  const g = c.createRadialGradient(X, Z, R * .55, X, Z, R); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.beginPath(); c.arc(X, Z, R, 0, TAU); c.fill();
  c.globalCompositeOperation = 'source-over';
  const cell = MAP_SPAN / SEEN_N;
  for (let a = -34; a <= 34; a += cell) for (let b = -34; b <= 34; b += cell) if (a * a + b * b < 34 * 34) S.seen[seenIx(S.x + a, S.z + b)] = 1;
}
const mapIcon = {};
function iconURL(k, cv) { return mapIcon[k] ||= cv.toDataURL(); }
function drawBigMap() {
  const cv = $('#mapcv'), box = cv.parentElement, dpr = Math.min(devicePixelRatio, 2), W = box.clientWidth, H = box.clientHeight;
  if (!W || !H) return;
  cv.width = W * dpr; cv.height = H * dpr;
  const c = cv.getContext('2d'), k = Math.min(W, H) / (WORLD_R * 2.12) * MV.zoom;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const PX = x => W / 2 + (x - MV.cx) * k, PZ = z => H / 2 + (z - MV.cz) * k;
  c.fillStyle = '#161d2b'; c.fillRect(0, 0, W, H);
  c.imageSmoothingEnabled = MV.zoom < 2;
  const L = PX(-MAP_SPAN / 2), T = PZ(-MAP_SPAN / 2), SZ = MAP_SPAN * k;
  c.drawImage(MAP_BG, L, T, SZ, SZ);
  // Fog over what you have not explored.
  c.imageSmoothingEnabled = true;
  c.drawImage(S.fog, L, T, SZ, SZ);
  c.strokeStyle = '#f6c445'; c.lineWidth = 3; c.setLineDash([10, 7]); c.beginPath(); c.arc(PX(0), PZ(0), WORLD_R * k, 0, TAU); c.stroke(); c.setLineDash([]);
  // Region names, once you have seen them.
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${clamp(k * 7, 11, 18)}px "Pixelify Sans", monospace`; c.lineWidth = 3;
  for (const b of BIOMES) if (S.seen[seenIx(b.x, b.z)]) { c.strokeStyle = 'rgba(20,26,40,.8)'; c.fillStyle = '#fffbef'; c.strokeText(b.name, PX(b.x), PZ(b.z)); c.fillText(b.name, PX(b.x), PZ(b.z)); }
  const icon = (x, z, img, ring, r) => {
    const a = PX(x), b = PZ(z);
    c.fillStyle = '#fffbef'; c.strokeStyle = ring; c.lineWidth = 3; c.beginPath(); c.arc(a, b, r, 0, TAU); c.fill(); c.stroke();
    if (img) c.drawImage(img, a - r * .8, b - r * .8, r * 1.6, r * 1.6);
  };
  c.imageSmoothingEnabled = false;
  const seen = o => S.seen[seenIx(o.x, o.z)];
  const R0 = clamp(8 + MV.zoom * 2, 10, 18), cnt = { chest: 0, free: 0, boss: 0, item: 0 };
  if (MV.zoom >= 2) for (const en of S.enemies) if (en.obj && en.dying <= 0 && seen(en)) { c.fillStyle = en.solid ? '#9a96a0' : '#b58a5a'; c.fillRect(PX(en.x) - 2, PZ(en.z) - 2, 4, 4); }
  for (const g of S.gems) if (g.kind !== 'xp' && g.kind !== 'coin') { cnt.item++; icon(g.x, g.z, SRC.sm[g.kind === 'berry' ? 'berry' : 'it_' + g.kind], '#ffe36e', R0 * .7); }
  for (const a of S.altars) {
    if (a.used) continue;
    // Boss altars are always marked; chests show once found.
    if (a.kind !== 'boss' && !seen(a)) continue;
    cnt[a.kind]++;
    if (a.kind === 'boss') icon(a.x, a.z, DECOR_CV.altar, '#e8483a', R0);
    else icon(a.x, a.z, DECOR_CV[a.kind === 'free' ? 'freechest' : 'chest'], a.kind === 'free' ? '#3f7fd8' : '#c8961e', R0 * .85);
  }
  const hunted = S.enemies.filter(en => (en.boss || en.rare) && en.dying <= 0);
  for (const en of hunted) icon(en.x, en.z, WILD_ART[en.kind][0], en.rare ? '#f6c445' : '#e8483a', R0 * 1.25);
  // You: a gold arrow turned the way the camera faces.
  c.save(); c.translate(PX(S.x), PZ(S.z)); c.rotate(Math.atan2(fwd.x, -fwd.z));
  c.fillStyle = '#f6c445'; c.strokeStyle = '#1d2433'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -14); c.lineTo(11, 11); c.lineTo(0, 5); c.lineTo(-11, 11); c.closePath(); c.fill(); c.stroke(); c.restore();
  // Compass letter.
  c.font = '700 16px "Pixelify Sans", monospace'; c.fillStyle = '#fffbef'; c.strokeStyle = '#1d2433'; c.lineWidth = 3; c.strokeText('N', 22, 22); c.fillText('N', 22, 22);
  // Side list.
  let total = 0, known = 0;
  for (let j = 0; j < SEEN_N; j++) for (let i = 0; i < SEEN_N; i++) { const x = ((i + .5) / SEEN_N - .5) * MAP_SPAN, z = ((j + .5) / SEEN_N - .5) * MAP_SPAN; if (Math.hypot(x, z) < WORLD_R) { total++; if (S.seen[j * SEEN_N + i]) known++; } }
  $('#mapregion').textContent = biomeAt(S.x, S.z).name;
  $('#mapexp').textContent = `${Math.round(known / total * 100)}% explored`;
  const row = (src, label, n, col) => `<div class="maprow" style="--c:${col}"><img class="px" alt="" src="${src}"><span>${label}</span>${n != null ? `<b>×${n}</b>` : ''}</div>`;
  const rare = S.enemies.find(en => en.rare);
  $('#maplegend').innerHTML = '<h3>On the map</h3>'
    + (rare ? row(ICONS[rare.kind], `Rare: ${WILD[rare.kind].name}`, null, '#f6c445') : '')
    + hunted.filter(en => !en.rare).map(en => row(ICONS[en.kind], `Boss: ${WILD[en.kind].name}`, null, '#e8483a')).join('')
    + row(iconURL('altar', DECOR_CV.altar), 'Boss altar', cnt.boss, '#e8483a')
    + row(iconURL('chest', DECOR_CV.chest), `Chest found · next costs ${chestPrice()}`, cnt.chest, '#c8961e')
    + row(iconURL('free', DECOR_CV.freechest), 'Free chest found', cnt.free, '#3f7fd8')
    + (cnt.item ? row(iconURL('berry', SRC.sm.berry), 'Item on the ground', cnt.item, '#ffe36e') : '')
    + `<h3>Your run</h3>` + row(iconURL('wc', SRC.sm.wcoin), 'Wild coins', S.coins, '#c8961e')
    + `<h3>Your moves by region</h3>` + BIOMES.map(b => { const v = Math.round((baseAff(b, S.type) - 1) * 100); return `<div class="maprow"><span>${b.name}</span><b style="color:${v > 0 ? '#1f8a3a' : v < 0 ? '#b23a2e' : 'inherit'}">${v ? (v > 0 ? '+' : '−') + Math.abs(v) + '%' : '='}</b></div>`; }).join('')
    + `<p class="note">${rare ? `${WILD[rare.kind].name} is out there. Follow the arrow above your partner.` : S.rareK ? 'Something rare may still turn up this run.' : 'Explore to find more chests. Drag to move the map, wheel or + to zoom.'}</p>`;
}
function mapZoom(f) { MV.zoom = clamp(MV.zoom * f, 1, 8); if (MV.zoom === 1) MV.cx = MV.cz = 0; drawBigMap(); }
$('#mapin').onclick = () => mapZoom(1.5);
$('#mapout').onclick = () => mapZoom(1 / 1.5);
$('#mapfit').onclick = () => { MV.zoom = 1; MV.cx = MV.cz = 0; drawBigMap(); };
$('#mapcv').addEventListener('wheel', e => { e.preventDefault(); mapZoom(e.deltaY < 0 ? 1.25 : .8); }, { passive: false });
$('#mapcv').addEventListener('pointerdown', e => { MV.drag = [e.clientX, e.clientY, MV.cx, MV.cz]; e.target.setPointerCapture(e.pointerId); });
$('#mapcv').addEventListener('pointermove', e => {
  if (!MV.drag) return;
  const box = e.target.parentElement, k = Math.min(box.clientWidth, box.clientHeight) / (WORLD_R * 2.12) * MV.zoom;
  MV.cx = clamp(MV.drag[2] - (e.clientX - MV.drag[0]) / k, -WORLD_R, WORLD_R); MV.cz = clamp(MV.drag[3] - (e.clientY - MV.drag[1]) / k, -WORLD_R, WORLD_R);
  drawBigMap();
});
$('#mapcv').addEventListener('pointerup', () => { MV.drag = null; });
addEventListener('resize', () => { if (screen === 'bigmap') drawBigMap(); });
function toggleMap() {
  if (screen === 'bigmap') { setPause(false); return; }
  if (state === 'play') { setPause(true); }
  if (state !== 'pause' || S.arena) return; // an arena fits on the radar
  // Opens showing the whole world.
  MV.zoom = 1; MV.cx = MV.cz = 0;
  showScreen('bigmap'); revealFog(); drawBigMap(); $('#mapback').focus();
}
const TIPS = {
  fire: 'Water and Ground beat Fire. Step out of the marked circles early: fire stays on the floor.', water: 'Grass beats Water. Jump over the rings that roll outward.',
  grass: 'Fire beats Grass. Break healing pods first and keep out of purple clouds.', rock: 'Water and Grass beat Rock. Let a charging boss crash into a tree or stone, then hit back.',
};
function endRun(win, maxed = false) {
  state = 'over';
  bankCoins();
  unlockMouse();
  if (win) setFlag('won');
  sfx(win || maxed ? 'win' : 'gameover');
  const A = S.arena, best = readJSON('pocketwilds-best'), prev = best[S.pid] || 0, plain = !A && !S.daily && S.diff !== 'easy';
  if (plain && S.t > prev) { best[S.pid] = S.t; writeJSON('pocketwilds-best', best); }
  const nm = formName() + (S.path ? `, ${S.path.name}` : ''), mins = Math.round(S.runLen / 60), notes = recordRun(win || maxed);
  saveProg();
  $('#overtitle').textContent = A ? win ? 'Arena champion!' : `Out on wave ${A.wave}` : maxed ? 'Max level reached!' : win ? S.daily ? 'Challenge complete!' : 'Meadow champion!' : `${formName()} fainted`;
  $('#overwhere').innerHTML = `<span class="type" style="background:${S.D.c}">${S.daily ? 'Daily' : S.D.tag}</span> ${A ? A.def.name : S.daily ? RULES[S.daily].name : 'Survival'}`;
  $('#againbtn').textContent = win || maxed ? 'Play again' : 'Try again';
  $('#keepbtn').hidden = !(A && win);
  const what = A ? win ? `${nm} beat all ten waves. That is ${PROG.streak.now} arena win${PROG.streak.now > 1 ? 's' : ''} in a row. You can stay and see how far you get: nothing you earned can be lost.` : A.won ? `${nm} kept going after winning and reached wave ${A.wave}.` : `${nm} cleared ${A.wave - 1} of ten waves.`
    : maxed ? `${nm} reached level ${MAX_LEVEL}, as strong as it gets. Start a new run to go again.` : win ? `${nm} held out for all ${mins} minutes.` : 'The wild monsters were too many this time.';
  $('#oversub').textContent = [what, plain && S.t > prev && prev && !win ? 'New best time with this partner.' : '', ...notes, S.newUnlocks.length ? `Unlocked: ${S.newUnlocks.join(', ')}.` : ''].filter(Boolean).join(' ');
  const src = Object.entries(S.hurtBy || {}).sort((x, y) => y[1] - x[1])[0];
  $('#overtip').textContent = !win && !maxed && src && TIPS[src[0]] ? `Most of the damage came from ${src[0]} monsters. ${TIPS[src[0]]}` : '';
  $('#overstats').innerHTML = [[A ? A.wave : fmt(S.t), A ? 'Wave' : 'Survived'], [S.kills, 'Defeated'], [big(S.dmgDone), 'Damage'], [S.hits, 'Hits taken'], [`×${S.bestStreak}`, 'Best streak'], [S.level, 'Level'], [`+${S.banked || 0}`, `Coins banked (${PROG.bank})`]]
    .map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
  showScreen('over');
  $('#againbtn').focus();
}
// Same scale for every pet, so the bars can be compared across cards.
const strongOn = t => Object.keys(CHART[t]).filter(k => CHART[t][k] >= 1.5), weakTo = t => Object.keys(BAL.chart).filter(k => (BAL.chart[k][t === 'ground' ? 'rock' : t] || 0) >= 1.5);
function petBars(k) {
  const p = PARTNERS[k], all = Object.values(PARTNERS), row = (l, v, f, c) => { const lo = Math.min(...all.map(f)), hi = Math.max(...all.map(f)); return `<span>${l}</span><div class="bar"><i style="width:${25 + 75 * (f(p) - lo) / (hi - lo || 1)}%;background:${c}"></i></div><b>${v}</b>`; };
  return `<div class="sbars">${row('HP', p.hp, q => q.hp, '#4ccf5c')}${row('Damage', `×${num(p.dmg)}`, q => q.dmg, '#e8483a')}${row('Speed', num(p.spd), q => q.spd, '#4a9be8')}${row('Armor', num(p.armor), q => q.armor, '#9a96a0')}</div>`;
}
function renderPicks() {
  const best = readJSON('pocketwilds-best');
  const badge = t => `<span class="type" style="background:${TYPE_COLOR[t]}">${t}</span>`;
  $('#picks').innerHTML = Object.entries(STARTERS).map(([t, a]) => `
    <button class="pick plate ${t === chosen ? 'on' : ''}" data-t="${t}" aria-pressed="${t === chosen}">
      <img class="px" alt="${a.names[0]}" src="${petImg(t, 0).src}">
      <h3>${a.names[0]} ${badge(t)}</h3>
      <p>${a.blurb}</p>
      <p class="vs"><span>Strong on ${strongOn(t).map(badge).join(' ')}</span> <span>Weak to ${weakTo(t).map(badge).join(' ')}</span></p>
      ${petBars(t)}
      <p class="note">${MOVES[a.move].name} · ${ULTS[t].name} · ${ABILITIES[PARTNERS[t].ability].name}</p>
      <span class="evo">${a.names.map((n, i) => `<img class="px" alt="${n}" src="${petImg(t, i).src}">`).join('<span>&rarr;</span>')}<span>Lv ${EVOLVE_AT[0]}, then ${Object.values(PATHS[t]).map(p => p.name).join(' or ')} at Lv ${EVOLVE_AT[1]}</span></span>
    </button>`).join('');
  const ids = Object.keys(RECRUIT_NEED);
  $('#recruitcount').textContent = `${ids.filter(isUnlocked).length} of ${ids.length} unlocked`;
  $('#recruits').innerHTML = ids.map(k => {
    const p = PARTNERS[k], open = isUnlocked(k), have = Math.min(p.need, chCount(k));
    const how = open ? `${ABILITIES[p.ability].name} · ${MOVES[p.move].name}` : ready(k) ? 'Challenge done: may appear next run' : `${DEX[k].ch[2]} · ${have}/${p.need}`;
    return `<button class="rc plate ${k === chosen ? 'on' : ''} ${open ? '' : 'locked'}" data-t="${k}" ${open ? '' : 'aria-disabled="true"'}>
      <img class="px" alt="" src="${petImg(k, 0).src}"><b>${open ? WILD[k].name : '???'} ${badge(p.type)}</b><span>${how}</span></button>`;
  }).join('');
  const tKeys = Object.keys(TRAINERS);
  $('#trainerrow').hidden = !tKeys.length;
  $('#trainers').innerHTML = `<button class="rc plate ${!trainer() ? 'on' : ''}" data-tr=""><img class="px" alt="" src="${petImg('fire', 0).src}"><b>No trainer</b><span>Play as your partner</span></button>`
    + tKeys.map(k => { const tr = TRAINERS[k], open = trainerOpen(tr);
      return `<button class="rc plate ${trainerId === k && open ? 'on' : ''} ${open ? '' : 'locked'}" data-tr="${k}"><img class="px" alt="" src="${tr.icon}"><b>${tr.name}</b><span>${open ? 'Walks with your partner' : tr.how}</span></button>`; }).join('');
  const b = best[chosen];
  $('#best').textContent = (b ? `Best with ${PARTNERS[chosen].names[0]}: ${fmt(b)}` : 'Survive 10:00 to become champion.') + ` · ${PROG.bank} coins banked`;
  document.querySelectorAll('[data-t]').forEach(el => {
    el.onclick = () => {
      if (!isUnlocked(el.dataset.t)) return;
      chosen = el.dataset.t;
      try { localStorage.setItem('pocketwilds-partner', chosen); } catch {}
      newRun(chosen); renderPicks(); document.querySelector(`[data-t="${chosen}"]`).focus();
    };
    el.ondblclick = () => isUnlocked(el.dataset.t) && toSetup();
  });
  document.querySelectorAll('[data-tr]').forEach(el => el.onclick = () => {
    const k = el.dataset.tr;
    if (k && !trainerOpen(TRAINERS[k])) return;
    trainerId = k || null;
    try { localStorage.setItem('pocketwilds-trainer', k); } catch {}
    renderPicks();
    document.querySelector(`[data-tr="${k}"]`).focus();
  });
}
