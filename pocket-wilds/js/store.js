// =====================================================================
// The Store: pet balls and help items (kept in PROG.bag until used), plus the shelves of things only for show. Prices and strength: BAL.
// =====================================================================
const typeBall = (type, name, c) => ({ name, c, type, desc: `Made for ${type} pets. On any other type it works like a Pet Ball.` });
const BALLS = {
  ball: { name: 'Pet Ball', c: '#2aa79b', desc: 'The everyday ball. Weaken a pet, stay in its ring, and it is thrown.' },
  comet: { name: 'Comet Ball', c: '#4a4fa8', desc: 'A little easier on every pet, and the ring fills a quarter faster.' },
  fire: typeBall('fire', 'Fire Ball', '#e0602a'),
  water: typeBall('water', 'Water Ball', '#3f7fd8'),
  grass: typeBall('grass', 'Grass Ball', '#3a9a4a'),
  ground: typeBall('ground', 'Ground Ball', '#a8784a'),
  crown: { name: 'Crown Ball', c: '#c8961e', desc: 'Instant capture. No weakening, no ring, and it never fails. Get close and choose it.' },
};
// ok: why it can't be used right now ('' = it can).
const HELP = {
  basket: { name: 'Berry Basket', icon: 'berry', c: '#e8483a', desc: () => `Heals ${Math.round(BAL.help.basket.heal * 100)}% of your HP.`, ok: () => S.hp >= S.maxHp ? 'You are at full HP' : '', use: () => { heal(S.maxHp * BAL.help.basket.heal); sfx('heal'); } },
  charm: { name: 'Shield Charm', icon: 'it_shield', c: '#4a9be8', desc: () => '6 seconds of safety.', use: () => ITEMS.shield.use() },
  boom: { name: 'Boom Berry', icon: 'it_bomb', c: '#f08030', desc: () => 'Blasts everything near you.', use: () => ITEMS.bomb.use() },
  pull: { name: 'Pull Stone', icon: 'it_magnet', c: '#8a5fd0', desc: () => 'Pulls in every orb and coin on the map.', use: () => ITEMS.magnet.use() },
  whistle: { name: 'Pet Whistle', icon: 'it_whistle', c: '#3a9a4a', desc: () => 'Calls a rare pet whose challenge you have finished. Survival and daily only.',
    ok: () => S.arena ? 'No rare pets come to an arena' : S.rareK || S.enemies.some(o => o.rare) ? 'A rare pet is already on its way' : callable().length ? '' : 'Finish a monster\'s challenge first (see the Wild Dex)',
    use: () => { const l = callable(); S.rareK = l[Math.floor(Math.random() * l.length)]; S.rareT = S.t + 2; sfx('unlock'); if (!wildsAwake()) banner('Something rare heard you', `It comes once you reach level ${WILDS_LV}`); } },
};
const callable = () => PROG.ready.filter(k => !isUnlocked(k));
const inBag = k => PROG.bag[k] || 0;
const addBag = (k, n) => { PROG.bag[k] = Math.max(0, inBag(k) + n); saveProg(); };
const ballIcon = k => SRC.sm['ball_' + k].toDataURL();

// ---------- balls in a run ----------
const ballPrice = k => (BALLS[k].type ? BAL.balls.type : BAL.balls[k]).price;
const ballStat = (k, type) => BALLS[k].type ? (BALLS[k].type === type ? BAL.balls.type : BAL.balls.ball) : BAL.balls[k];
const holdChance = (en, k) => Math.min(1, ballStat(k, PARTNERS[en.kind].type).hold[DEX[en.kind].rarity] + (en.tries || 0) * BAL.ballAgain);
const ownBalls = () => Object.keys(BALLS).filter(inBag);
// The ball you chose, or by itself the cheapest one that nearly always holds this pet, else the one that holds best.
// A Crown Ball is never thrown unless you choose it.
function curBall(en) {
  if (S.ball && inBag(S.ball)) return S.ball;
  const own = ownBalls().filter(k => k !== 'crown').sort((a, b) => ballPrice(a) - ballPrice(b));
  return own.find(k => holdChance(en, k) >= .9) || own.sort((a, b) => holdChance(en, b) - holdChance(en, a))[0] || null;
}
function switchBall() {
  const en = state === 'play' && S.enemies.find(o => o.rare && !o.gone), own = ownBalls();
  if (!en) return;
  if (!own.length) { banner('No pet balls', 'Pause and open the Store to buy one'); sfx('weak'); return; }
  S.ball = own[(own.indexOf(curBall(en)) + 1) % own.length]; en.sure = 0; sfx('click');
}

// ---------- help items in a run ----------
function renderBag() {
  const left = S.D.bag - S.bagUsed;
  const own = Object.keys(HELP).filter(k => inBag(k) || S.used[k]);
  $('#bag').innerHTML = own.map(k => { const n = inBag(k); return `<button data-k="${k}" ${n && left ? '' : 'disabled'} aria-label="${HELP[k].name}, ${n} left" style="--c:${HELP[k].c}"><img class="px" alt="" src="${SRC.sm[HELP[k].icon].toDataURL()}"><b>×${n}</b><kbd>${Object.keys(HELP).indexOf(k) + 1}</kbd></button>`; }).join('')
    + (own.length ? `<small>${left} use${left === 1 ? '' : 's'} left</small>` : '');
  $('#bag').querySelectorAll('button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); useHelp(b.dataset.k); }));
}
function useHelp(k) {
  if (state !== 'play' || !k || !inBag(k)) return;
  const why = S.bagUsed >= S.D.bag ? `You can use ${S.D.bag} help items in a run` : HELP[k].ok?.();
  if (why) { banner(HELP[k].name, why); sfx('weak'); return; }
  S.bagUsed++; S.used[k] = 1; addBag(k, -1);
  popText(S.x, 2.6, S.z, HELP[k].name, '#ffe36e');
  HELP[k].use(); renderBag();
}

// ---------- the screen ----------
function buy(k) {
  const price = BALLS[k] ? ballPrice(k) : BAL.help[k].price;
  if (PROG.bank < price) { sfx('weak'); return; }
  PROG.bank -= price; addBag(k, 1); sfx('item');
  renderStore(); renderBag(); $(`#store [data-buy="${k}"]`).focus();
}
function renderStore() {
  $('#storecoins').textContent = PROG.bank; $('#storeimg').src = SRC.sm.wcoin.toDataURL();
  const pct = v => v >= 1 ? 'always' : Math.round(v * 100) + '%';
  const card = (k, X, price, icon, text, nums = '') => {
    const short = price - PROG.bank;
    return `<button class="choice plate ${short > 0 ? 'off' : ''}" data-buy="${k}" ${short > 0 ? 'aria-disabled="true"' : ''} style="--c:${X.c}">
      <div class="head"><span class="kind">${price} coins</span>${inBag(k) ? `<span class="new">You have ${inBag(k)}</span>` : ''}</div>
      <div class="sthead"><img class="px" alt="" src="${icon}"><h3>${X.name}</h3></div><p>${text}</p>${nums}
      <span class="key">${short > 0 ? `${short} more coins` : 'Buy one'}</span></button>`;
  };
  $('#storeballs').innerHTML = Object.entries(BALLS).map(([k, X]) => card(k, X, ballPrice(k), ballIcon(k), X.desc,
    k === 'crown' ? '' : `<div class="nums">${Object.entries(ballStat(k, X.type).hold).map(([r, v]) => `<span>${r} <b>${pct(v)}</b></span>`).join('')}</div>`)).join('');
  $('#storehelp').innerHTML = Object.entries(HELP).map(([k, X]) => card(k, X, BAL.help[k].price, SRC.sm[X.icon].toDataURL(), X.desc())).join('');
  renderCoatShop(); renderCampShelf($('#storecamp'), renderStore); renderLooks($('#storelooks'), renderStore);
  $('#store').querySelectorAll('[data-buy]').forEach(b => b.onclick = () => buy(b.dataset.buy));
}
