// =====================================================================
// What lasts between runs: records, achievements, pet mastery, daily challenge, looks. Plus the "Set up your run" screen.
// =====================================================================
// All of it lives in new keys of PROG (localStorage 'pocketwilds-progress'), so older saves keep everything they had.
//   rec     best run per mode and difficulty   ach     finished achievements        mastery  points per pet
//   arena   best wave and wins per arena       streak  arena wins in a row          daily    { day, n } last daily done
//   looks   owned trails, look = the worn one   coats, coat  see coats.js   camp  see camp.js
for (const [k, v] of Object.entries({ rec: {}, ach: {}, mastery: {}, arena: {}, streak: { now: 0, best: 0 }, daily: { day: '', n: 0 }, looks: {}, coats: {}, coat: {}, camp: {}, won3: {}, wonEl: {} })) PROG[k] ||= v;

// ---------- achievements ----------
// [group, name, what to do, coins, how far you are, how far you need to get]
const sum = o => Object.values(o).reduce((a, b) => a + b, 0), kos = k => PROG.kills[k] || 0, stat = k => PROG.st[k] || 0;
const arenaWins = () => Object.values(PROG.arena).filter(a => a.wins).length;
const ACH = {
  easy: ['Survival', 'Explorer', 'Survive ten minutes on Easy', 40, () => +!!PROG.won3.easy, 1],
  normal: ['Survival', 'Adventurer', 'Survive ten minutes on Medium', 80, () => +!!PROG.won3.normal, 1],
  hard: ['Survival', 'Survivor', 'Survive ten minutes on Hard', 200, () => +!!PROG.won3.hard, 1],
  streak: ['Survival', 'Unstoppable', 'Defeat 150 monsters in one streak', 40, () => PROG.rec.streak || 0, 150],
  untouched: ['Survival', 'Hard to catch', 'Win a run or an arena taking 15 hits or fewer', 60, () => +!!PROG.won3.clean, 1],
  fire: ['Elements', 'Heart of fire', 'Win a run or an arena with a Fire pet', 40, () => PROG.wonEl.fire || 0, 1],
  water: ['Elements', 'Heart of water', 'Win a run or an arena with a Water pet', 40, () => PROG.wonEl.water || 0, 1],
  grass: ['Elements', 'Heart of grass', 'Win a run or an arena with a Grass pet', 40, () => PROG.wonEl.grass || 0, 1],
  ground: ['Elements', 'Heart of stone', 'Win a run or an arena with a Ground pet', 40, () => PROG.wonEl.ground || 0, 1],
  paths: ['Elements', 'Every path', 'Reach 8 different final forms', 80, () => Object.keys(PROG.paths).length, 8],
  bosses: ['Bosses', 'The big four', 'Defeat all four bosses', 50, () => BOSS_ORDER.filter(kos).length, 4],
  slayer: ['Bosses', 'Boss hunter', 'Defeat 30 bosses', 100, () => BOSS_ORDER.reduce((a, k) => a + kos(k), 0), 30],
  elites: ['Bosses', 'Picky fighter', 'Defeat 60 elites', 50, () => stat('elite'), 60],
  ring1: ['Arena', 'Into the ring', 'Win any arena', 60, arenaWins, 1],
  ring5: ['Arena', 'Grand tour', 'Win all five arenas', 200, arenaWins, 5],
  row3: ['Arena', 'Crowd favourite', 'Win 3 arenas in a row', 80, () => PROG.streak.best, 3],
  deep: ['Arena', 'One more wave', 'Clear wave 15 in any arena', 100, () => Math.max(0, ...Object.values(PROG.arena).map(a => a.best)), 15],
  ringHard: ['Arena', 'Ring legend', 'Win any arena on Hard', 150, () => +Object.values(PROG.arena).some(a => a.diff?.hard), 1],
  friends: ['Collection', 'New friends', 'Recruit 3 monsters', 40, () => PROG.unlocked.length, 3],
  all: ['Collection', 'Full house', 'Recruit every monster', 200, () => PROG.unlocked.length, Object.keys(RECRUIT_NEED).length],
  items: ['Collection', 'Pack rat', 'Find 12 different items', 40, () => Object.keys(PROG.items).length, 12],
  daily7: ['Collection', 'Regular', 'Finish 7 daily challenges', 80, () => PROG.daily.n, 7],
};
function checkAch() {
  for (const k in ACH) {
    const [, name, , coins, have, need] = ACH[k];
    if (PROG.ach[k] || have() < need) continue;
    PROG.ach[k] = 1; PROG.bank += coins; S?.newAch?.push(`${name} (+${coins})`);
    if (state === 'play') { popText(S.x, 3.6, S.z, `Achievement: ${name}`, '#ffe36e'); sfx('unlock'); }
  }
}

// ---------- pet mastery ----------
// Playing a pet earns it points; levels pay coins, and level 5 gives that pet's type trail for free. Never any extra power.
const MASTERY = [10, 30, 60, 100, 160], MASTERY_PAY = [15, 25, 35, 50, 80];
const masteryLv = pid => MASTERY.filter(n => (PROG.mastery[pid] || 0) >= n).length;
function addMastery(pid, pts) {
  const a = masteryLv(pid); PROG.mastery[pid] = (PROG.mastery[pid] || 0) + pts;
  const b = masteryLv(pid); let pay = 0; for (let i = a; i < b; i++) pay += MASTERY_PAY[i];
  PROG.bank += pay; if (b >= 5) PROG.looks[TYPE_LOOK[PARTNERS[pid].type]] = 1;
  return b > a ? `Mastery ${b} with ${PARTNERS[pid].names[0]} (+${pay} coins)` : '';
}

// ---------- looks ----------
// A trail behind your partner. Only for show: bought with coins or earned. [name, effect, size, price or null, how to earn it]
const TYPE_LOOK = { fire: 'embers', water: 'droplets', grass: 'leaves', ground: 'pebbles' };
const LOOKS = {
  sparkle: ['Stardust', 'sparkle', .8, 120], petals: ['Petals', 'petalburst', 1, 160], bubbles: ['Swamp bubbles', 'poisonbub', 1, 160],
  embers: ['Embers', 'flame', .9, 250, 'or reach mastery 5 with a Fire pet'], droplets: ['Droplets', 'splash', 1, 250, 'or reach mastery 5 with a Water pet'],
  leaves: ['Leaves', 'leafburst', 1, 250, 'or reach mastery 5 with a Grass pet'], pebbles: ['Dust cloud', 'dust', 1.1, 250, 'or reach mastery 5 with a Ground pet'],
  crown: ['Champion sparks', 'spark', 1, null, 'Win all five arenas'],
};
const lookOpen = k => PROG.looks[k] || (k === 'crown' && arenaWins() >= 5);
function tickLook(dt) {
  const L = LOOKS[PROG.look]; if (!L || !S.moving || (S.lookT = (S.lookT || 0) - dt) > 0) return;
  S.lookT = .16; anim(L[1], S.x - S.mx * .8 + rand(-.3, .3), S.py + .1, S.z - S.mz * .8 + rand(-.3, .3), L[2], 12);
}

// ---------- daily challenge ----------
// One rule a day, the same for everyone: five minutes at Hard strength. d changes the difficulty, me changes your partner.
const RULES = {
  glass: { name: 'Glass Claws', desc: 'You and the monsters both hit 60% harder.', d: D => { D.dmg *= 1.6; }, me: () => { S.dmg *= 1.6; } },
  swarm: { name: 'Swarm Season', desc: 'Far more monsters, each with much less HP.', d: D => { D.rate *= 1.9; D.hp *= .55; D.cap = 150; } },
  giants: { name: 'Giant Day', desc: 'Fewer monsters, but many of them are elites.', d: D => { D.rate *= .6; D.elite *= 9; }, me: () => { S.level = 5; S.need = 40; S.pendingLv = 4; } },
  quick: { name: 'Quick Feet', desc: 'Everyone moves 25% faster.', d: D => { D.spd *= 1.25; }, me: () => { S.spd *= 1.25; } },
  dry: { name: 'Dry Spell', desc: 'Almost no healing, and twice the coins.', d: D => { D.heal *= .2; D.bank *= 2; } },
  lucky: { name: 'Lucky Strikes', desc: '40% more critical hits, and monsters have 30% more HP.', d: D => { D.hp *= 1.3; }, me: () => { S.crit += .4; } },
  fuse: { name: 'Short Fuse', desc: 'Your ultimate charges twice as fast. Monsters are 20% tougher.', d: D => { D.hp *= 1.2; }, me: () => { S.ultNeed = Math.round(S.ultNeed / 2); } },
};
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function dailyRule() { const d = new Date(), n = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5), ks = Object.keys(RULES); return ks[n * 3 % ks.length]; }
const DAILY_PAY = 60, dailyDone = () => PROG.daily.day === today();

// ---------- the end of a run ----------
// Called once by endRun. Returns the lines to show under the result.
function recordRun(win) {
  const out = [], A = S.arena, key = `${S.daily ? 'daily' : S.mode}:${S.diff}`, R = PROG.rec[key] ||= { t: 0, kills: 0, wave: 0 };
  const score = A ? A.wave : S.t, old = A ? R.wave : R.t;
  if (old && score > old && !win && S.t >= 60) out.push(`New best on ${S.D.name}: ${A ? 'wave ' + A.wave : fmt(S.t)}.`);
  R.t = Math.max(R.t, S.t); R.kills = Math.max(R.kills, S.kills); if (A) R.wave = Math.max(R.wave, A.wave); if (score >= old) R.pid = S.pid;
  PROG.rec.streak = Math.max(PROG.rec.streak || 0, S.bestStreak);
  if (win && !S.daily) { PROG.wonEl[S.type] = 1; if (S.hits <= 15) PROG.won3.clean = 1; if (!A) PROG.won3[S.diff] = 1; }
  if (win && S.daily && !dailyDone()) { PROG.daily = { day: today(), n: PROG.daily.n + 1 }; PROG.bank += DAILY_PAY; out.push(`Daily challenge done: +${DAILY_PAY} coins.`); }
  if (A && !win && !A.won) PROG.streak.now = 0;
  // An arena can end twice (won, then lost while staying on): only what is new counts.
  const pts = Math.round(S.t / 60 + S.bosses.length * 2 + (win || A?.won ? 5 : 0)), m = addMastery(S.pid, pts - (S.mastPts || 0)); S.mastPts = pts; if (m) out.push(m + '.');
  checkAch();
  if (S.newAch.length) out.push(`Achievement${S.newAch.length > 1 ? 's' : ''}: ${S.newAch.join(', ')}.`);
  return out;
}

// ---------- set up your run ----------
const TYPE_NOTE = { fire: 'Fire beats Grass and struggles against Water.', water: 'Water beats Fire and Rock, and struggles against Grass.', grass: 'Grass beats Water and Rock, and struggles against Fire.', ground: 'Ground beats Fire, and struggles against Grass and Rock.' };
function toSetup() {
  state = 'title';
  if (!arenaOpen(RUN.arena)) RUN.arena = 'verdant';
  renderSetup(); showScreen('setup'); $('#setupgo').focus();
}
const optBtn = (group, id, on, c, body, locked) => `<button class="opt plate ${on ? 'on' : ''} ${locked ? 'locked' : ''}" data-g="${group}" data-v="${id}" aria-pressed="${on}" ${locked ? 'aria-disabled="true"' : ''} style="--c:${c}">${body}</button>`;
function renderSetup() {
  const P = PARTNERS[chosen], rule = RULES[dailyRule()], rec = (m, d) => PROG.rec[`${m}:${d}`];
  const face = petImg(chosen, 0);
  $('#setupwho').innerHTML = `<img class="px" alt="" src="${face.src}"><div><b>${P.names[0]}</b> <span class="type" style="background:${TYPE_COLOR[P.type]}">${P.type}</span><p>${TYPE_NOTE[P.type]}</p></div>`;
  $('#setupmode').innerHTML = [
    ['survival', '#4fa84a', 'Survival', 'Ten minutes in the open meadow. Explore, recruit, call bosses.', ''],
    ['arena', '#e0602a', 'Wild Arena', 'Ten waves in a closed ring, a reward after each, a boss at the end.', PROG.streak.now ? `${PROG.streak.now} won in a row: +${Math.round(streakBonus() * 100)}% coins` : ''],
    ['daily', '#9a5fd0', 'Daily challenge', `${rule.name}: ${rule.desc} Five minutes, as strong as Hard, with a boss.`, dailyDone() ? 'Done today. Come back tomorrow' : `First finish today: +${DAILY_PAY} coins`],
  ].map(([id, c, n, d, s]) => optBtn('mode', id, RUN.mode === id, c, `<b>${n}</b><p>${d}</p>${s ? `<small>${s}</small>` : ''}`)).join('');
  $('#setupdiff').parentElement.hidden = RUN.mode === 'daily';
  $('#setupdiff').innerHTML = Object.entries(BAL.diff).map(([id, D]) => {
    const r = rec(RUN.mode, id), best = !r ? '' : RUN.mode === 'arena' ? `Best: wave ${r.wave}` : `Best: ${fmt(r.t)}`;
    return optBtn('diff', id, RUN.diff === id, D.c, `<b>${D.tag}</b><i>${D.name} mode</i><ul>${D.points.map(p => `<li>${p}</li>`).join('')}</ul>${best ? `<small>${best}</small>` : ''}`);
  }).join('');
  $('#setuparena').parentElement.hidden = RUN.mode !== 'arena';
  $('#setuparena').innerHTML = Object.entries(ARENAS).map(([id, A]) => {
    const open = arenaOpen(id), r = arenaRec(id), m = CHART[P.type][A.el] ?? 1, fit = !open || m === 1 ? '' : m > 1 ? `Good for ${P.names[0]}` : `Tough for ${P.names[0]}`;
    return optBtn('arena', id, RUN.arena === id, A.c, `<b>${A.name.replace(' Arena', '')}</b>${A.el ? `<span class="type" style="background:${TYPE_COLOR[A.el]}">${A.el}</span>` : '<span class="type" style="background:#6a5a86">all types</span>'}<p>${open ? A.twist : ARENA_KEY[id].how + ' to open.'}</p>${fit ? `<small style="color:${m > 1 ? '#1f7a34' : '#b02a1e'}">${fit}</small>` : ''}${open && r.best ? `<small>Best wave ${r.best}${r.wins ? ` · won ${r.wins}×` : ''}</small>` : ''}`, !open);
  }).join('');
  $('#setup').querySelectorAll('.opt').forEach(b => b.onclick = () => {
    const { g, v } = b.dataset;
    if (g === 'arena' && !arenaOpen(v)) { sfx('weak'); return; }
    RUN[g] = v; writeJSON('pocketwilds-run', RUN); renderSetup(); $(`#setup [data-g="${g}"][data-v="${v}"]`).focus();
  });
}

// ---------- progress screen ----------
let progTab = 'ach';
function renderProgress() {
  const box = $('#progbody'), done = Object.keys(ACH).filter(k => PROG.ach[k]).length;
  document.querySelectorAll('#progtabs button').forEach(b => { b.classList.toggle('on', b.dataset.pt === progTab); b.onclick = () => { progTab = b.dataset.pt; renderProgress(); }; });
  box.classList.toggle('one', progTab === 'mastery' || progTab === 'looks');
  $('#progcount').textContent = `${done} of ${Object.keys(ACH).length} achievements · ${PROG.bank} coins`;
  if (progTab === 'ach') {
    const groups = [...new Set(Object.values(ACH).map(a => a[0]))];
    box.innerHTML = groups.map(g => `<section class="dexsec"><h4>${g}</h4><div class="achs">${Object.entries(ACH).filter(([, a]) => a[0] === g).map(([k, [, n, d, c, have, need]]) => {
      const v = Math.min(need, have()), ok = PROG.ach[k];
      return `<div class="ach ${ok ? 'done' : ''}"><b>${n}</b><span class="pay">${ok ? 'Done' : `+${c}`}</span><p>${d}</p>${need > 1 && !ok ? `<div class="bar"><i style="width:${v / need * 100}%"></i></div><small>${v} / ${need}</small>` : ''}</div>`;
    }).join('')}</div></section>`).join('');
  } else if (progTab === 'mastery') {
    box.innerHTML = `<p class="dexblurb">Playing a pet earns mastery: about a point a minute, more for bosses and wins. Each level pays coins, and level 5 gives you its type's trail. It never makes a pet stronger.</p><div class="achs">${Object.keys(PARTNERS).filter(isUnlocked).map(k => {
      const l = masteryLv(k), p = PROG.mastery[k] || 0, next = MASTERY[l], from = MASTERY[l - 1] || 0;
      return `<div class="ach mast"><img class="px" alt="" src="${petImg(k, 0).src}"><b>${PARTNERS[k].names[0]}</b><span class="pay">Level ${l}</span><div class="bar"><i style="width:${next ? (p - from) / (next - from) * 100 : 100}%;background:${TYPE_COLOR[PARTNERS[k].type]}"></i></div><small>${next ? `${p} / ${next}` : 'Mastered'}</small></div>`;
    }).join('')}</div>`;
  } else if (progTab === 'rec') {
    const row = (l, r, arena) => `<tr><td>${l}</td><td>${r ? (arena ? 'Wave ' + r.wave : fmt(r.t)) : '–'}</td><td>${r ? r.kills : '–'}</td><td>${r?.pid ? PARTNERS[r.pid].names[0] : '–'}</td></tr>`;
    const rows = m => Object.entries(BAL.diff).map(([d, D]) => row(D.tag, PROG.rec[`${m}:${d}`], m === 'arena')).join('');
    const tbl = (t, body) => `<section class="dexsec"><h4>${t}</h4><div class="chart"><table><thead><tr><th>Difficulty</th><th>Best</th><th>Defeated</th><th>With</th></tr></thead><tbody>${body}</tbody></table></div></section>`;
    box.innerHTML = tbl('Survival', rows('survival')) + tbl('Wild Arena', rows('arena')) + `<section class="dexsec"><h4>Arenas</h4><div class="achs">${Object.entries(ARENAS).map(([id, A]) => { const r = arenaRec(id); return `<div class="ach" style="border-left:6px solid ${A.c}"><b>${A.name}</b><span class="pay">${r.wins ? `Won ${r.wins}×` : arenaOpen(id) ? 'Not won yet' : 'Closed'}</span><small>${r.best ? 'Best wave ' + r.best : arenaOpen(id) ? 'Not tried yet' : ARENA_KEY[id].how}</small></div>`; }).join('')}</div>
      <p class="dexblurb">Arena wins in a row: ${PROG.streak.now} now, ${PROG.streak.best} at best. Daily challenges finished: ${PROG.daily.n}. Longest streak: ×${PROG.rec.streak || 0}.</p></section>`;
  } else {
    box.innerHTML = '<p class="dexblurb">Trails your partner leaves while it moves. They are only for show.</p><div class="achs"></div>';
    renderLooks(box.lastElementChild, renderProgress);
  }
}
// One shelf for everything that is only for show: trails, pet colours, camp items. A press buys the thing and uses it at once;
// after that a press uses it or puts it away. again: redraws the screen it is on.
// item: { id, name, price (none = it can't be bought), own, on, words: [in use, not in use], img, note, how (another way to get it), get(), set(on) }
function renderShelf(box, kind, items, again) {
  box.innerHTML = items.map(o => {
    const short = o.own || !o.price ? 0 : o.price - PROG.bank;
    return `<button class="ach look ${o.on ? 'done' : ''} ${o.img ? 'pic' : ''} ${short > 0 ? 'off' : ''}" data-${kind}="${o.id}" aria-pressed="${!!o.on}" ${short > 0 ? 'aria-disabled="true"' : ''}>${o.img ? `<img class="px" alt="" src="${o.img}">` : ''}<b>${o.name}</b><span class="pay">${o.on ? o.words[0] : o.own ? o.words[1] : o.price ? `${o.price} coins` : 'Earned'}</span><small>${o.own ? 'Yours' : short > 0 ? `${short} more coins${o.how ? `, ${o.how}` : ''}` : o.how || o.note || 'Buy with coins'}</small></button>`;
  }).join('');
  box.querySelectorAll('button').forEach((b, i) => b.onclick = () => {
    const o = items[i];
    if (!o.own) { if (!o.price || PROG.bank < o.price) { sfx('weak'); return; } PROG.bank -= o.price; o.get(); }
    sfx(o.own ? 'click' : 'item'); o.set(!o.on); saveProg(); again(); $(`#${screen} [data-${kind}="${o.id}"]`).focus({ preventScroll: true });
  });
}
function renderLooks(box, again) {
  renderShelf(box, 'look', Object.entries(LOOKS).map(([k, [name, , , price, how]]) => ({
    id: k, name, price, how, own: lookOpen(k), on: PROG.look === k, words: ['Worn', 'Wear'], get: () => { PROG.looks[k] = 1; }, set: on => { PROG.look = on ? k : null; },
  })), again);
}
