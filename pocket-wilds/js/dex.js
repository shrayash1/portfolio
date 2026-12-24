// =====================================================================
// Wild Dex: every partner's evolutions, stats, ability, status effect, moves and record
// =====================================================================
let dexSel = 'fire', dexStage = 0, dexType = 'all', dexQuery = '';
const dexOrder = () => Object.keys(PARTNERS).sort((a, b) => PARTNERS[a].no - PARTNERS[b].no);
// open = playable, seen = defeated at least once but not recruited, unseen = never met (silhouette only).
const dexSeen = k => isUnlocked(k) ? 'open' : (PROG.kills[k] || 0) > 0 ? 'seen' : 'unseen';
const badgeT = t => `<span class="type" style="background:${TYPE_COLOR[t]}">${t}</span>`;
const badgeS = id => `<span class="st" style="background:${STATUS[id].color}">${STATUS[id].name}</span>`;
const num = v => String(v >= 10 ? Math.round(v) : Math.round(v * 100) / 100);
// Whole-pixel scales so a 28 px recruit, a 36 px evolution and a 48 px starter all keep crisp pixels.
const DEX_SCALE = { big: [4, 3], tile: [2, 1.25], evo: [1.5, 1] };
function dexImg(k, st, where, cls = '') {
  const im = petImg(k, st), sc = DEX_SCALE[where][PARTNERS[k].art === 'starter' ? 1 : 0];
  return `<img class="px ${cls}" alt="" src="${im.src}" style="width:${im.px * sc}px">`;
}
// Lv 1 → max-level numbers for a move.
function moveNums(k) {
  const a = MOVES[k].stat(1), b = MOVES[k].stat(MAX_MOVE), out = [];
  const pair = (x, y, u = '') => x === y ? `${num(x)}${u}` : `${num(x)}${u} → ${num(y)}${u}`;
  if (a.dmg) out.push(['Damage', pair(a.dmg, b.dmg) + (a.hits ? ` ×${a.hits}` : '')]);
  if (a.heal) out.push(['Heals', pair(a.heal, b.heal, '/s')]);
  if (a.n && (a.n > 1 || b.n > 1)) out.push([k === 'leechseed' ? 'Seeds' : 'Count', pair(a.n, b.n)]);
  if (a.cd) out.push(['Cooldown', pair(a.cd, b.cd, ' s')]);
  if (a.every) out.push(['Hits every', `${num(a.every)} s`]);
  if (a.reach) out.push(['Reach', pair(a.reach, b.reach, ' m')]);
  if (a.r) out.push(['Radius', pair(a.r, b.r, ' m')]);
  if (a.st) out.push([STATUS[partnerStatus(PARTNERS[dexSel])].name, `${Math.round(a.st * 100)}%`]);
  return out;
}
// Every item in the game. Its details stay hidden until you have collected one; rarity and where to find it always show.
const RAR_ORDER = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Ultra'];
function itemBook() {
  const held = Object.entries(HELD).map(([k, H]) => ({ k, name: H.name, rar: H.rar, desc: H.desc, icon: 'it_' + k, how: 'Chests', value: `Stacks to ${H.max} · ${RAR_W[H.rar]}% of chest items` }));
  return [...held,
    { k: 'wcoin', name: 'Wild Coin', rar: 'Common', icon: 'wcoin', desc: 'Buys chests during a run. Coins you keep go to your bank for the pre-run shop.', how: 'Monsters, crates, stones', value: '1 to 3 coins, 15 from a boss' },
    { k: 'berry', name: 'Heal Berry', rar: 'Common', icon: 'berry', desc: 'Heals 30 HP.', how: 'Crates, bosses', value: 'Used on pickup' },
    { k: 'magnet', name: 'Magnet', rar: 'Uncommon', icon: 'it_magnet', desc: 'Pulls in every orb and coin on the map.', how: 'Crates', value: 'Used on pickup' },
    { k: 'bomb', name: 'Bomb', rar: 'Uncommon', icon: 'it_bomb', desc: 'Blasts everything nearby.', how: 'Crates', value: 'Used on pickup' },
    { k: 'shield', name: 'Shield', rar: 'Uncommon', icon: 'it_shield', desc: '6 seconds of safety.', how: 'Crates', value: 'Used on pickup' },
    { k: 'scroll', name: 'Move Scroll', rar: 'Uncommon', icon: 'it_scroll', desc: 'Teaches a new move of your type, or levels one up.', how: 'Chests', value: 'About 1 chest in 5' },
    { k: 'candy', name: 'Star Candy', rar: 'Rare', icon: 'it_candy', desc: 'An instant level.', how: 'Bosses', value: 'One per boss' },
    { k: 'time', name: 'Time Crystal', rar: 'Ultra', icon: 'it_time', desc: 'Adds one minute to the current run.', how: 'Very rarely from anything you defeat or open', value: '+60 s, up to 3 per run' },
  ].sort((a, b) => RAR_ORDER.indexOf(a.rar) - RAR_ORDER.indexOf(b.rar));
}
function renderDexItems() {
  const book = itemBook(), got = book.filter(i => PROG.items[i.k]).length;
  $('#dexcount').textContent = `${got} of ${book.length} items collected`;
  $('#dexitems').innerHTML = book.map(i => {
    const n = PROG.items[i.k] || 0;
    return `<div class="itemcard ${n ? '' : 'unknown'}" style="--c:${RAR_COLOR[i.rar]}">
      <img class="px" alt="" src="${SRC.sm[i.icon].toDataURL()}">
      <div><span class="st" style="background:var(--c);color:#fff">${i.rar}</span><b>${n ? i.name : '???'}</b>
      <p>${n ? i.desc : 'Collect one to see what it does.'}</p>
      <div class="nums"><span>Found in <b>${i.how}</b></span>${n ? `<span>${i.value}</span><span>Collected <b>×${n}</b></span>` : ''}</div></div></div>`;
  }).join('');
}
let dexTab = 'partners';
function renderDex() {
  const onItems = dexTab === 'items';
  $('#dexgrid').hidden = onItems; $('#dexitems').hidden = !onItems;
  $('#dextabs').querySelectorAll('button').forEach(b => { const on = b.dataset.dt === dexTab; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.onclick = () => { dexTab = b.dataset.dt; renderDex(); $(`[data-dt="${dexTab}"]`).focus(); }; });
  if (onItems) { renderDexItems(); return; }
  const ids = dexOrder(), open = ids.filter(isUnlocked).length;
  $('#dexcount').textContent = `${open} of ${ids.length} recruited`;
  $('#dexprogfill').style.width = open / ids.length * 100 + '%';
  $('#dexprogtext').textContent = `${open}/${ids.length}`;
  $('#dexfilter').innerHTML = ['all', 'fire', 'water', 'grass', 'ground'].map(t =>
    `<button data-ft="${t}" class="${t === dexType ? 'on' : ''}" aria-pressed="${t === dexType}">${t === 'all' ? 'All' : `<i style="background:${TYPE_COLOR[t]}"></i>${cap(t)}`}</button>`).join('');
  $('#dexfilter').querySelectorAll('button').forEach(b => b.onclick = () => { dexType = b.dataset.ft; renderDex(); $(`[data-ft="${dexType}"]`).focus(); });
  $('#dexsearch').value = dexQuery;
  $('#fxlegend').innerHTML = '<h4>Status effects</h4>' + Object.keys(STATUS).map(id => `<p>${badgeS(id)} ${STATUS[id].desc}</p>`).join('')
    + '<p class="note">A monster that was just frozen or dazed cannot be stopped again for a moment, and each repeat is shorter. Bosses barely slow down.</p>';
  renderDexList();
  renderDexCard();
}
function renderDexList() {
  const q = dexQuery.trim().toLowerCase();
  const ids = dexOrder().filter(k => (dexType === 'all' || PARTNERS[k].type === dexType)
    && (!q || (dexSeen(k) !== 'unseen' && PARTNERS[k].names.some(n => n.toLowerCase().includes(q)))));
  $('#dexmons').innerHTML = ids.map(k => {
    const p = PARTNERS[k], s = dexSeen(k), have = p.need ? (ready(k) ? p.need : Math.min(p.need, chCount(k))) : 0;
    return `<button class="dm ${s} ${k === dexSel ? 'on' : ''}" data-dex="${k}" aria-pressed="${k === dexSel}" aria-label="${s === 'unseen' ? `Number ${p.no}, not seen yet` : p.names[0]}">
      <span class="no">${String(p.no).padStart(3, '0')}</span>${s === 'open' ? '' : `<img class="lock px" alt="" src="${LOCK_ICON}">`}
      ${dexImg(k, 0, 'tile')}<b>${s === 'unseen' ? '???' : p.names[0]}</b>
      ${s === 'open' ? `<i class="tdot" style="background:${TYPE_COLOR[p.type]}"></i>` : `<span class="prog"><i style="width:${have / p.need * 100}%"></i></span>`}
    </button>`;
  }).join('') || '<p class="note">Nothing matches that search.</p>';
  $('#dexmons').querySelectorAll('[data-dex]').forEach(b => b.onclick = () => {
    dexSel = b.dataset.dex; dexStage = 0;
    renderDexList(); renderDexCard();
    $(`[data-dex="${dexSel}"]`).focus();
    if (innerWidth <= 860) $('#dexcard').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  });
}
function renderDexCard() {
  const k = dexSel, p = PARTNERS[k], s = dexSeen(k), el = $('#dexcard'), no = String(p.no).padStart(3, '0');
  const have = p.need ? (ready(k) ? p.need : Math.min(p.need, chCount(k))) : 0, done = p.need && ready(k);
  // The recruiting steps, with the current one highlighted.
  const how = !p.need ? '' : `<div class="steps">
      <div class="${have >= p.need ? 'ok' : 'now'}"><b>1 · Complete the challenge</b><span>${DEX[k].ch[2]}. Progress is kept between runs.</span><div class="bar"><i style="width:${have / p.need * 100}%"></i></div><small>${have} / ${p.need}</small></div>
      <div class="${done ? 'now' : ''}"><b>2 · It appears in the wild</b><span>From level 10, one finished challenge per run gets a chance to appear: ${Math.round(RARE_CHANCE[p.rarity] * 100)}% for this ${p.rarity.toLowerCase()} monster. It roams the map and an arrow points to it. It fights back only if you get close, then runs.</span></div>
      <div><b>3 · Weaken and capture it</b><span>Bring it below a quarter of its HP, then stay in its ring. With your ${PARTNERS[chosen].type} partner this is a <b>${capInfo(k, PARTNERS[chosen].type).label.toLowerCase()} catch: ${capInfo(k, PARTNERS[chosen].type).secs} seconds</b>. A type strong against it is harder to catch with, a weak one easier. Leave the ring for ${CAP_GRACE} seconds and the timer resets as it runs off.</span></div>
      <div class="${done && ownBalls().length ? 'ok' : ''}"><b>4 · Bring a pet ball</b><span>A full ring throws a ball from the Store. Chance to hold this pet: ${Object.keys(BALLS).filter(b => !BALLS[b].type || BALLS[b].type === p.type).map(b => `${BALLS[b].name} ${Math.round(ballStat(b, p.type).hold[p.rarity] * 100)}%`).join(', ')}. ${ownBalls().length ? `You have ${ownBalls().map(b => `${inBag(b)} ${BALLS[b].name}${inBag(b) > 1 ? 's' : ''}`).join(', ')}.` : 'You have none yet.'}</span></div>
    </div>${LEGEND_TRAIT[k] ? `<p class="note"><b>Legendary power-up:</b> capturing it adds ${TRAITS[LEGEND_TRAIT[k]].name} to every partner's level-up picks. ${TRAITS[LEGEND_TRAIT[k]].desc.replace('Legendary: ', '')}</p>` : ''}`;
  if (s === 'unseen') {
    el.innerHTML = `<div class="dextop"><div class="portrait">${dexImg(k, 0, 'big', 'shadow')}</div>
      <div class="dexid"><span class="dexno">No. ${no}</span><h3 class="dexname">???</h3>
      <p class="dexblurb">Not seen yet. Defeat one in the meadow to add it to the Wild Dex.</p>
      </div></div>${how}`;
    return;
  }
  const st = dexStage, ab = ABILITIES[p.ability], sid = partnerStatus(p), name = p.names[st];
  // The first evolution's growth. The final one depends on the path, shown as its own card.
  const G = st ? BAL.evolve.first[p.type] : {}, hp = p.hp + (G.hp || 0), pw = p.dmg * (G.dmg || 1), sp = p.spd * (G.spd || 1), ar = p.armor + (G.armor || 0), rg = p.regen + (G.regen || 0);
  const all = Object.values(PARTNERS), top = f => Math.max(...all.map(f));
  const rows = [['HP', hp, top(q => q.hp) + 60, num(hp), '#4ccf5c'], ['Speed', sp, top(q => q.spd) * 1.1025, num(sp), '#4a9be8'],
    ['Power', pw, top(q => q.dmg) * 1.24, `×${num(pw)}`, '#e8483a'], ['Armor', ar, 7, num(ar), '#9a96a0'], ['Regen', rg, 1, `${num(rg)}/s`, '#78c850']];
  const moves = [p.move, ...Object.keys(MOVES).filter(m => MOVES[m].el === p.type && m !== p.move)];
  const ch = CHART[p.type], strong = Object.keys(ch).filter(t => ch[t] > 1), weak = Object.keys(ch).filter(t => ch[t] < 1);
  const best = readJSON('pocketwilds-best')[k];
  let act;
  if (s !== 'open') act = how;
  else if (state === 'title') act = `<button class="btn" id="dexplay">Play as ${p.names[0]}</button>`;
  else act = chosen === k ? `<p class="note">${p.names[0]} is your partner for the next run.</p>` : `<button class="btn ghost" id="dexplay">Use ${p.names[0]} next run</button>`;
  el.innerHTML = `
    <div class="dextop">
      <div class="portrait" style="--c:${TYPE_COLOR[p.type]}">${dexImg(k, st, 'big')}</div>
      <div class="dexid">
        <span class="dexno">No. ${no} · ${p.role}<span class="rar">${p.rarity}</span></span>
        <h3 class="dexname">${name}</h3>
        <div class="row tight">${badgeT(p.type)}${badgeS(sid)}${s === 'seen' ? '<span class="st locked">Not recruited</span>' : ''}</div>
        <div class="evoline" aria-label="Evolutions">${p.names.map((n, i) => `${i ? `<span>Lv ${EVOLVE_AT[i - 1]}</span>` : ''}<button data-stage="${i}" class="${i === st ? 'on' : ''}" aria-pressed="${i === st}" aria-label="${n}" title="${n}">${dexImg(k, i, 'evo')}</button>`).join('')}</div>
        <p class="dexblurb">${p.blurb}</p>
      </div>
    </div>
    <div class="dexcols">
      <div class="dexsec">
        <h4>Ability</h4>
        <div class="abil"><b>${ab.name}</b><p>${ab.desc}</p></div>
        <h4>Status effect <small>its own flavour of ${p.type}</small></h4>
        <div class="abil"><b>${STATUS[sid].name}${sid === 'chill' ? ' and Freeze' : ''}</b><p>Its ${p.type} moves can cause it. ${STATUS[sid].desc}${sid === 'chill' ? ' ' + STATUS.freeze.desc : ''}</p></div>
        <h4>Stats ${st ? `<small>as ${name}</small>` : ''}</h4>
        <div class="sbars">${rows.map(([l, v, mx, t, c]) => `<span>${l}</span><div class="bar"><i style="width:${Math.max(4, Math.min(100, v / mx * 100))}%;background:${c}"></i></div><b>${t}</b>`).join('')}</div>
        <h4>Final forms <small>pick one at Lv ${EVOLVE_AT[1]}</small></h4>
        ${Object.entries(PATHS[p.type]).map(([id, F]) => `<div class="mv pathrow" style="--c:${F.c}"><img class="px" alt="" src="${petImg(k, id).src}"><div><h5>${F.name}<span class="tagl">${F.role}</span></h5><p>${F.desc}</p><div class="nums"><span>${growText(BAL.evolve.path[id])}</span></div></div></div>`).join('')}
        ${s === 'open' ? '<h4>Colours <small>only for show</small></h4><div class="achs" id="dexcoats"></div>' : ''}
        <h4>Regions</h4>
        <p>${BIOMES.filter(b => baseAff(b, p.type) !== 1).map(b => { const v = Math.round((baseAff(b, p.type) - 1) * 100); return `<span class="tagl" style="color:${v > 0 ? '#1f8a3a' : '#b23a2e'}">${b.name} ${v > 0 ? '+' : '−'}${Math.abs(v)}%</span>`; }).join(' ')}</p>
        <h4>Matchups</h4>
        <p><b>Super effective on</b> ${strong.map(badgeT).join(' ')}</p>
        <p><b>Not very effective on</b> ${weak.map(badgeT).join(' ')}</p>
        <h4>Record</h4>
        <div class="rec"><div><b>${best ? fmt(best) : '–'}</b><span>Best time</span></div>${p.need ? `<div><b>${PROG.kills[k] || 0}</b><span>Defeated</span></div>` : ''}<div><b>${!p.need ? 'Starter' : s === 'open' ? 'Yes' : `${have}/${p.need}`}</b><span>Recruited</span></div></div>
      </div>
      <div class="dexsec">
        <h4>Moves <small>Lv 1 → Lv ${MAX_MOVE}</small></h4>
        ${moves.map((m, i) => `<div class="mv" style="--c:${TYPE_COLOR[MOVES[m].el]}"><h5>${MOVES[m].name}<span class="tagl ${i ? '' : 'on'}">${i ? 'Learnable' : 'Starts with'}</span></h5><p>${MOVES[m].blurb}</p><div class="nums">${moveNums(m).map(([a, b]) => `<span>${a} <b>${b}</b></span>`).join('')}</div></div>`).join('')}
        <h4>Ultimate</h4>
        <div class="mv" style="--c:var(--gold)"><h5>${ULTS[p.type].name}<span class="tagl">${keyLabel(SET.keys.ult)}</span></h5><p>${ULTS[p.type].desc}</p></div>
      </div>
    </div>
    <div class="row">${act}</div>`;
  el.querySelectorAll('[data-stage]').forEach(b => b.onclick = () => { dexStage = +b.dataset.stage; renderDexCard(); el.querySelector(`[data-stage="${dexStage}"]`).focus(); });
  if (s === 'open') renderCoats($('#dexcoats'), k, () => { renderDexList(); renderDexCard(); });
  $('#dexplay')?.addEventListener('click', () => {
    chosen = k;
    try { localStorage.setItem('pocketwilds-partner', k); } catch {}
    if (state === 'title') toSetup(); else renderDexCard();
  });
}

// Settings: a tab per section, each a list of rows. [kind, key, label, hint, extra]
// range extra = [min, max, step, format]; choice extra = [[value, label], ...].
const pctF = v => Math.round(v * 100) + '%';
const SET_TABS = {
  sound: { name: 'Sound', sub: 'Volume and music', c: '#f08030', rows: [
    ['range', 'master', 'Master volume', '', [0, 1, .05, pctF]], ['range', 'musicVol', 'Music', '', [0, 1, .05, pctF]],
    ['range', 'sfxVol', 'Effects', '', [0, 1, .05, pctF]], ['toggle', 'muteBg', 'Mute in background', 'Silent while the tab or app is hidden'],
    ['toggle', 'muted', 'Mute everything', 'Same as the M key'] ] },
  graphics: { name: 'Graphics', sub: 'Quality, frame rate and shake', c: '#4a9be8', rows: [
    ['choice', 'quality', 'Quality', 'Low draws fewer pixels and runs better on slow phones', [['high', 'High'], ['medium', 'Medium'], ['low', 'Low']]],
    ['choice', 'fps', 'Frame rate limit', 'Fewer frames: less heat and battery. 30 works as a battery saver', [[0, 'Unlimited'], [30, '30'], [60, '60']]],
    ['toggle', 'shake', 'Screen shake'], ['range', 'shakeAmt', 'Shake intensity', '', [.2, 1.5, .1, pctF]],
    ['toggle', 'dmgNums', 'Damage numbers', 'The numbers that float up from monsters'], ['toggle', 'popups', '"Super effective" pop-ups'],
    ['toggle', 'showFps', 'Show FPS'] ] },
  controls: { name: 'Controls', sub: 'Camera and aiming', c: '#4ccf5c', rows: [
    ['range', 'sens', 'Mouse sensitivity', '', [.3, 2.5, .05, v => v.toFixed(2)]], ['toggle', 'invertY', 'Invert vertical look'],
    ['range', 'camDist', 'Camera distance', 'The mouse wheel changes it too', [7, 18, .5, v => v.toFixed(1)]],
    ['range', 'fov', 'Field of view', '', [45, 80, 1, v => v + '°']],
    ['toggle', 'autoUlt', 'Auto ultimate', 'Fires by itself as soon as it is charged and monsters are near'] ] },
  keys: { name: 'Keys', sub: 'Change keys', c: '#f6c445', rows: [] },
  ui: { name: 'Interface', sub: 'What the HUD shows', c: '#e8483a', rows: [
    ['toggle', 'showRadar', 'Minimap'], ['toggle', 'showStreak', 'Kill streak counter'], ['toggle', 'showSlots', 'Move slots', 'The move icons at the bottom left'],
    ['toggle', 'showHint', 'Control hints', 'The line of controls at the start of a run'], ['toggle', 'autoFs', 'Full screen by default', 'Goes full screen on your first click or key press and when a run starts'] ] },
};
const KEY_NAMES = { fs: 'Full screen', jump: 'Jump', dash: 'Dash', ult: 'Ultimate', interact: 'Interact (chests, altars)', map: 'Meadow map', pause: 'Pause', mute: 'Mute', reroll: 'Reroll (level-up)', skip: 'Skip (level-up)', ball: 'Change pet ball' };
const keyLabel = c => ({ Space: 'Space', Tab: 'Tab', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', AltLeft: 'Alt', Enter: 'Enter' }[c] || c.replace(/^Key|^Digit/, '').replace(/^Arrow/, '↑ '));
let setTab = 'sound', waitKey = null, resetAsk = false;
function resetGame() {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('pocketwilds')) localStorage.removeItem(k); } catch {}
  location.reload();
}
const saveSet = () => writeJSON('pocketwilds-settings', SET);
function applySettings() {
  applyVolumes();
  renderer.setPixelRatio({ high: Math.min(devicePixelRatio, 2), medium: 1, low: .6 }[SET.quality]); resize();
  camera.fov = SET.fov; camera.updateProjectionMatrix();
  CULL_D = { high: 105, medium: 90, low: 70 }[SET.quality];
  scene.fog.near = CULL_D * .4; scene.fog.far = CULL_D * .95;
  $('#radar').hidden = !SET.showRadar; $('#slots').hidden = !SET.showSlots; $('#fps').hidden = !SET.showFps;
}
function renderSettings() {
  $('#settabs').innerHTML = Object.entries(SET_TABS).map(([k, t]) => `<button data-st="${k}" class="${k === setTab ? 'on' : ''}" style="--c:${t.c}" aria-pressed="${k === setTab}"><b>${t.name}</b><span>${t.sub}</span></button>`).join('');
  $('#settabs').querySelectorAll('button').forEach(b => b.onclick = () => { setTab = b.dataset.st; resetAsk = false; renderSettings(); $(`[data-st="${setTab}"]`).focus(); });
  const T = SET_TABS[setTab];
  const rows = setTab === 'keys'
    ? Object.keys(KEY_NAMES).map(k => `<div class="srow"><div><b>${KEY_NAMES[k]}</b></div><button class="keybtn" data-key="${k}">${waitKey === k ? 'Press a key…' : keyLabel(SET.keys[k])}</button></div>`).join('')
      + `<div class="srow"><div><b>Move</b><span>W A S D or the arrow keys (fixed)</span></div></div><div class="srow"><button class="btn ghost" id="keyreset">Reset keys</button></div>`
    : T.rows.map(([kind, key, label, hint = '', ex]) => {
      const head = `<div><b>${label}</b>${hint ? `<span>${hint}</span>` : ''}</div>`;
      if (kind === 'toggle') return `<label class="srow">${head}<input type="checkbox" class="tog" data-set="${key}" ${SET[key] ? 'checked' : ''}></label>`;
      if (kind === 'range') return `<div class="srow col">${head}<div class="rng"><input type="range" data-set="${key}" min="${ex[0]}" max="${ex[1]}" step="${ex[2]}" value="${SET[key]}" aria-label="${label}"><output>${ex[3](SET[key])}</output></div></div>`;
      return `<div class="srow col wide">${head}<div class="seg" role="group" aria-label="${label}">${ex.map(([v, l]) => `<button data-set="${key}" data-v="${v}" class="${SET[key] == v ? 'on' : ''}">${l}</button>`).join('')}</div></div>`;
    }).join('');
  // Interface also holds the full reset, behind a second click because it cannot be undone.
  const resetRow = setTab !== 'ui' ? '' : `<div class="srow col wide"><div><b>Reset whole game</b><span>Deletes all recruited partners, challenge progress, kill counts, best times and settings on this device. This cannot be undone.</span></div>
    <div class="row tight">${resetAsk ? '<button class="btn" id="resetyes">Yes, delete everything</button><button class="btn ghost" id="resetno">Cancel</button>' : '<button class="btn ghost" id="resetbtn">Reset game</button>'}</div></div>`;
  $('#setpanel').style.setProperty('--c', T.c);
  $('#setpanel').innerHTML = `<header><b>${T.name}</b><span>${T.sub}</span></header><div class="srows">${rows}${resetRow}</div>`;
  $('#resetbtn')?.addEventListener('click', () => { resetAsk = true; renderSettings(); $('#resetno').focus(); });
  $('#resetno')?.addEventListener('click', () => { resetAsk = false; renderSettings(); $('#resetbtn').focus(); });
  $('#resetyes')?.addEventListener('click', resetGame);
  $('#setpanel').querySelectorAll('input[type=checkbox]').forEach(el => el.onchange = () => { SET[el.dataset.set] = el.checked; saveSet(); applySettings(); });
  $('#setpanel').querySelectorAll('input[type=range]').forEach(el => el.oninput = () => {
    const row = T.rows.find(r => r[1] === el.dataset.set);
    SET[el.dataset.set] = +el.value; el.nextElementSibling.textContent = row[4][3](+el.value); saveSet(); applySettings();
  });
  $('#setpanel').querySelectorAll('.seg button').forEach(b => b.onclick = () => { const v = b.dataset.v; SET[b.dataset.set] = isNaN(+v) ? v : +v; saveSet(); applySettings(); renderSettings(); });
  $('#setpanel').querySelectorAll('[data-key]').forEach(b => b.onclick = () => { waitKey = b.dataset.key; renderSettings(); });
  $('#keyreset')?.addEventListener('click', () => { SET.keys = { ...KEY_DEFAULTS }; saveSet(); renderSettings(); });
}
function initSettings() {
  renderSettings(); applySettings();
  $('#chartrows').innerHTML = Object.entries(CHART).map(([t, row]) => `<tr><td>${badgeT(t)}</td>${['fire', 'water', 'grass', 'rock'].map(k => `<td class="${row[k] > 1 ? 'x2' : row[k] < 1 ? 'h' : ''}">×${num(row[k])}</td>`).join('')}</tr>`).join('');
  $('#movelist').innerHTML = Object.values(MOVES).map(m => `<li><span class="type" style="background:${TYPE_COLOR[m.el]}">${m.el}</span> <b>${m.name}.</b> ${m.blurb}</li>`).join('');
}
