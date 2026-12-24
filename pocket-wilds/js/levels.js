// =====================================================================
// Levelling
// =====================================================================
const MAX_LEVEL = 50;
const EVOLVE_AT = [12, 27]; // levels for the first and second evolution
function gainXp(v) {
  S.xp += v * (S.xpMul || 1);
  // About 1.7x the old curve: levels came too fast.
  while (S.xp >= S.need && S.level < MAX_LEVEL) { S.xp -= S.need; S.level++; S.need = Math.floor(10 + S.level * 4.6 + S.level * S.level * .26); S.pendingLv++; }
  if (S.level >= MAX_LEVEL) S.xp = S.need; // capped: keep the bar full
}
function setPortrait() {
  const im = DEX_IMG[S.pid]?.[S.stage], nx = DEX_IMG[S.pid]?.[S.stage + 1];
  if (im) $('#pimg').src = im.src;
  $('#avatar').style.setProperty('--c', TYPE_COLOR[S.type]);
  $('#abil').style.setProperty('--c', TYPE_COLOR[S.type]);
  $('#abtext').src = SRC.sm[{ fire: 'ember0', water: 'droplet', grass: 'leaf', ground: 'rock' }[S.type]].toDataURL();
  // Next evolution as a silhouette with the level it happens at.
  $('#pnext').hidden = !nx; if (nx) $('#pnext').src = nx.src;
  $('#pnextlv').textContent = nx ? `Lv. ${EVOLVE_AT[S.stage]}` : 'Final form';
}
function evolveCheck() {
  const st = S.level >= EVOLVE_AT[1] ? 2 : S.level >= EVOLVE_AT[0] ? 1 : 0;
  if (st <= S.stage) return;
  const from = S.a.names[S.stage];
  S.stage = st;
  S.maxHp += 30; S.hp = S.maxHp; S.dmg *= 1.2; S.spd *= 1.05;
  banner(`${from} evolved into ${S.a.names[st]}!`, '+30 HP, +20% damage, fully healed');
  sfx('evolve');
  setPortrait();
  for (let i = 0; i < 16; i++) anim('sparkle', S.x + rand(-2, 2), rand(.3, 3.5), S.z + rand(-2, 2), 1, 8);
  ring(6, '#ffffff', .9);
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
  for (const o of opts) if (picks.length < 3 && !picks.some(p => p.id === o.id)) picks.push(o);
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
  else if (o.kind === 'snack') S.hp = Math.min(S.maxHp, S.hp + 40);
  S.pendingLv--;
  evolveCheck();
  renderKit();
  if (S.pendingLv > 0) openLevelUp();
  else if (S.level >= MAX_LEVEL) endRun(false, true);
  else { showScreen(null); state = 'play'; last = performance.now(); lockMouse(); }
}
function renderKit() {
  $('#slots').innerHTML = Object.entries(S.moves).map(([k, w]) => `<div class="slot" data-k="${k}" style="--c:${TYPE_COLOR[MOVES[k].el]}" title="${MOVES[k].name}"><i></i><b>${MOVES[k].name}</b><em>${w.l >= MAX_MOVE ? 'MAX' : w.l}</em></div>`).join('');
  // Phones have no slot bar, so they keep the move chips in the panel.
  const touch = matchMedia('(pointer: coarse)').matches;
  $('#kit').innerHTML = (touch ? Object.entries(S.moves).map(([k, w]) => `<span class="chip" style="background:${TYPE_COLOR[MOVES[k].el]}">${MOVES[k].name} ${w.l}</span>`).join('') : '')
    + Object.entries(S.traits).map(([k, l]) => `<span class="chip p">${TRAITS[k].name} ${l}</span>`).join('');
}
