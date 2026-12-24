// =====================================================================
// Levelling
// =====================================================================
const MAX_LEVEL = BAL.maxLevel, EVOLVE_AT = BAL.evolve.at;
function gainXp(v) {
  S.xp += v * (S.xpMul || 1) * S.D.xp;
  // About 1.7x the old curve: levels came too fast.
  while (S.xp >= S.need && S.level < MAX_LEVEL) { S.xp -= S.need; S.level++; S.need = Math.floor(10 + S.level * 4.6 + S.level * S.level * .26); S.pendingLv++; }
  if (S.level >= MAX_LEVEL) S.xp = S.need; // capped: keep the bar full
}
// The partner's current look: its evolution stage, or its chosen final path.
const formImg = () => petImg(S.pid, S.path ? S.path.id : S.stage);
const formName = () => S.a.names[S.stage];
function setPortrait() {
  const nx = S.stage < 2 && petImg(S.pid, S.stage + 1);
  for (const f of [0, 1, 2]) petLook(S.pid, f).mats; // on the sprite sheet now, so evolving does not stutter
  $('#pimg').src = formImg().src;
  $('#avatar').style.setProperty('--c', TYPE_COLOR[S.type]);
  $('#abil').style.setProperty('--c', TYPE_COLOR[S.type]);
  $('#abtext').src = SRC.sm[{ fire: 'ember0', water: 'droplet', grass: 'leaf', ground: 'rock' }[S.type]].toDataURL();
  // Next evolution as a silhouette with the level it happens at.
  $('#pnext').hidden = !nx; if (nx) $('#pnext').src = nx.src;
  $('#pnextlv').textContent = nx ? `Lv. ${EVOLVE_AT[S.stage]}` : S.path ? S.path.name : 'Final form';
}
// ---------- evolution ----------
// g is a row of BAL.evolve. It raises the partner and its base (what the pause screen compares against) together.
function grow(g) {
  for (const o of [S, S.base]) for (const k in g) { const f = k === 'hp' ? 'maxHp' : k; if (['dmg', 'spd', 'area', 'cd'].includes(k)) o[f] *= g[k]; else o[f] += g[k]; }
  S.hp = S.maxHp;
}
const growText = g => Object.entries(g).map(([k, v]) => ({ hp: `+${v} HP`, dmg: `+${pc(v - 1)} damage`, spd: `+${pc(v - 1)} speed`, armor: `+${v} armor`, regen: `+${v} HP a second`, area: `+${pc(v - 1)} area`, cd: `moves recharge ${pc(1 - v)} faster`, crit: `+${pc(v)} critical hits` })[k]).join(', ');
function evolveShow(sub) {
  banner(`${S.a.names[S.stage - 1]} evolved into ${formName()}!`, sub);
  sfx('evolve'); setPortrait();
  for (let i = 0; i < 16; i++) anim('sparkle', S.x + rand(-2, 2), rand(.3, 3.5), S.z + rand(-2, 2), 1, 8);
  ring(6, '#ffffff', .9);
}
// Returns true while you still have to pick a final path.
function evolveCheck() {
  if (S.stage === 0 && S.level - S.pendingLv >= EVOLVE_AT[0]) { S.stage = 1; const g = BAL.evolve.first[S.type]; grow(g); evolveShow(`${growText(g)}, fully healed`); }
  if (S.stage === 1 && S.level - S.pendingLv >= EVOLVE_AT[1]) { openPaths(); return true; }
}
function openPaths() {
  state = 'levelup';
  const box = $('#paths'); box.innerHTML = '';
  Object.keys(PATHS[S.type]).forEach((id, i) => {
    const P = PATHS[S.type][id], L = petLook(S.pid, id), im = L.mats && L.img, b = document.createElement('button');
    b.className = 'choice plate path'; b.style.setProperty('--c', P.c);
    b.innerHTML = `<div class="head"><span class="kind">${P.role}</span></div><img class="px pathimg" alt="" src="${im.src}"><h3>${P.name}</h3><p>${P.desc}</p>
      <ul>${P.points.map(t => `<li>${t}</li>`).join('')}</ul><div class="nums"><span>${growText(BAL.evolve.path[id])}</span></div><span class="key">[${i + 1}]</span>`;
    b.onclick = () => choosePath(id);
    box.appendChild(b);
  });
  $('#pathtitle').textContent = `${formName()} is ready for its final form`;
  showScreen('evolve'); unlockMouse(); sfx('levelup'); box.firstChild.focus();
}
function choosePath(id) {
  S.path = { ...PATHS[S.type][id], id }; S.stage = 2;
  grow(BAL.evolve.path[id]); S.path.init?.(); PROG.paths[S.pid + ':' + id] = 1;
  evolveShow(`${S.path.name}: ${growText(BAL.evolve.path[id])}, fully healed`);
  afterPicks();
}
function options() {
  const opts = [];
  for (const k in MOVES) {
    const w = S.moves[k], M = MOVES[k];
    if (M.el !== S.type) continue;
    // Moves are offered twice as often as traits.
    for (let i = 0; i < 2; i++) {
      if (!w) opts.push({ kind: 'new', id: k, name: M.name, el: M.el, desc: M.blurb, label: 'New move' });
      else if (w.l < MAX_MOVE) opts.push({ kind: 'm', id: k, name: M.name, el: M.el, desc: M.up, label: `Move · Lv ${w.l} → ${w.l + 1}` });
    }
  }
  for (const k in TRAITS) {
    if (TRAITS[k].req && !isUnlocked(TRAITS[k].req)) continue;
    const l = S.traits[k] || 0;
    if (l < MAX_TRAIT) opts.push({ kind: 't', id: k, name: TRAITS[k].name, desc: TRAITS[k].desc, label: l ? `Trait · Lv ${l} → ${l + 1}` : 'New trait' });
  }
  for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
  const picks = [];
  for (const o of opts) if (picks.length < S.D.picks && !picks.some(p => p.id === o.id)) picks.push(o);
  if (!picks.length) picks.push({ kind: 'snack', id: 'snack', name: 'Heal Berry', desc: 'Heal 40 HP.', label: 'Snack' });
  return picks;
}
function openLevelUp() {
  state = 'levelup';
  const box = $('#choices');
  box.innerHTML = '';
  options().forEach((o, i) => {
    const b = document.createElement('button');
    b.className = 'choice plate';
    const w = S.moves[o.id], nums = o.kind === 'new' || o.kind === 'm' ? levelNums(o.id, w ? w.l : 0) : '';
    b.style.setProperty('--c', o.el ? TYPE_COLOR[o.el] : 'var(--gold)');
    b.innerHTML = `<div class="head"><span class="kind">${o.label}</span>${o.kind === 'new' || (o.kind === 't' && !S.traits[o.id]) ? '<span class="new">NEW</span>' : ''}</div>
      <h3>${o.name}</h3><p>${o.desc}</p>${nums}<span class="key">[${i + 1}]</span>`;
    b.onclick = () => choose(o);
    box.appendChild(b);
  });
  $('#lvtitle').textContent = `Level ${S.level - S.pendingLv + 1}!`;
  $('#rerollbtn').textContent = `Reroll (${S.rerolls})`; $('#rerollbtn').disabled = !S.rerolls;
  $('#skipbtn').textContent = `Skip (${S.skips})`; $('#skipbtn').disabled = !S.skips;
  showScreen('levelup');
  unlockMouse();
  sfx('levelup');
  box.firstChild.focus();
}
// Damage and cooldown for a move going from level l to l + 1 (l = 0 for a new move).
function levelNums(k, l) {
  const b = MOVES[k].stat(l + 1), a = l ? MOVES[k].stat(l) : null, out = [];
  const pair = (x, y, u = '') => x == null || x === y ? `${num(y)}${u}` : `${num(x)}${u} → ${num(y)}${u}`;
  if (b.dmg) out.push(['Damage', pair(a?.dmg, b.dmg) + (b.hits ? ` ×${b.hits}` : '')]);
  if (b.heal) out.push(['Heals', pair(a?.heal, b.heal, '/s')]);
  if (b.cd) out.push(['Cooldown', pair(a?.cd, b.cd, ' s')]);
  if (b.n > 1 || a?.n > 1) out.push(['Count', pair(a?.n, b.n)]);
  return `<div class="nums">${out.map(([x, y]) => `<span>${x} <b>${y}</b></span>`).join('')}</div>`;
}
$('#rerollbtn').onclick = () => { if (S.rerolls) { S.rerolls--; openLevelUp(); } };
$('#skipbtn').onclick = () => { if (S.skips) { S.skips--; choose({ kind: 'skip' }); } };
function choose(o) {
  if (o.kind === 'new') S.moves[o.id] = { l: 1, t: .2, a: 0 };
  else if (o.kind === 'm') S.moves[o.id].l++;
  else if (o.kind === 't') { S.traits[o.id] = (S.traits[o.id] || 0) + 1; TRAITS[o.id].apply(); }
  else if (o.kind === 'snack') heal(40);
  S.pendingLv--;
  renderKit();
  if (!evolveCheck()) afterPicks();
}
// Next level-up card, or back to the run.
function afterPicks() {
  if (S.pendingLv > 0) openLevelUp();
  else if (S.level >= MAX_LEVEL && !S.arena) endRun(false, true); // an arena goes on: its waves decide when it ends
  else { showScreen(null); state = 'play'; last = performance.now(); lockMouse(); }
}
function renderKit() {
  $('#slots').innerHTML = Object.entries(S.moves).map(([k, w]) => `<div class="slot" data-k="${k}" style="--c:${TYPE_COLOR[MOVES[k].el]}" title="${MOVES[k].name}"><i></i><b>${MOVES[k].name}</b><em>${w.l >= MAX_MOVE ? 'MAX' : w.l}</em></div>`).join('');
  // Phones have no slot bar, so they keep the move chips in the panel.
  const touch = matchMedia('(pointer: coarse)').matches;
  $('#kit').innerHTML = (touch ? Object.entries(S.moves).map(([k, w]) => `<span class="chip" style="background:${TYPE_COLOR[MOVES[k].el]}">${MOVES[k].name} ${w.l}</span>`).join('') : '')
    + Object.entries(S.traits).map(([k, l]) => `<span class="chip p">${TRAITS[k].name} ${l}</span>`).join('');
}
