// =====================================================================
// Crates, chests, held items and pickups
// =====================================================================
function spawnCrate() {
  const [x, z] = spawnPoint(15, WORLD_R * 1.6);
  const en = { kind: 'crate', obj: true, el: 'none', x, z, kx: 0, kz: 0, hp: 12, maxHp: 12, spd: 0, dmg: 0, xp: 0, r: .7, size: 1.5, flash: 0, dying: 0, orbT: {},
    mesh: sprite(SM.crate, 1.5, 1.5, .05), shadow: shadow(.8) };
  en.mesh.position.set(x, 0, z); en.shadow.position.set(x, .03, z);
  S.enemies.push(en);
}
// Stones block the way like trees, but any move can break them (rock type, so water, grass and ground hit them hard).
function spawnStone(at) {
  const [x, z] = at || spawnPoint(15, WORLD_R * 1.6), s = rand(1.7, 2.6);
  const en = { kind: 'stone', obj: true, solid: true, el: 'rock', x, z, kx: 0, kz: 0, hp: 45, maxHp: 45, spd: 0, dmg: 0, xp: 0, r: s * .4, size: s, flash: 0, dying: 0, orbT: {},
    mesh: sprite(DECOR_MATS.rock, s, s * .75, .05), shadow: shadow(s * .42) };
  en.mesh.position.set(x, 0, z); en.shadow.position.set(x, .03, z);
  S.enemies.push(en);
}
// Attacks that leave a stone behind: at most 14 of them at once in an arena, so there is always room to move.
function dropStone(x, z) {
  if (Math.hypot(S.x - x, S.z - z) < 1.6 || (S.arena && S.enemies.filter(o => o.solid).length >= 14)) return;
  spawnStone([x, z]);
}
const ITEMS = {
  berry: { name: 'Heal Berry', w: 40, use: () => { heal(30); sfx('heal'); } },
  magnet: { name: 'Magnet', w: 18, use: () => { S.gems.forEach(g => { if (g.kind === 'xp' || g.kind === 'coin') g.pull = true; }); sfx('item'); } },
  bomb: { name: 'Bomb', w: 14, use: () => { shock(S.x, S.z, 16, 120 * S.dmg, 'ground', 14, '#ffcf3a', 1); for (let i = 0; i < 10; i++) anim('spark', S.x + rand(-6, 6), rand(.5, 2), S.z + rand(-6, 6), 2.4, 14, { cy: .5 }); addShake(.5); sfx('ult_ground'); } },
  shield: { name: 'Shield', w: 12, use: () => { S.shield = 6; sfx('item'); } },
  candy: { name: 'Star Candy', w: 7, use: () => { gainXp(S.need - S.xp); sfx('item'); } },
  time: { name: 'Time Crystal', w: 0, use: () => { S.runLen += 60; banner('Time Crystal!', 'One more minute added to this run'); sfx('unlock'); } },
};
// Held items: boosts from chests that stay for the run and stack (up to max). Shown in the pause Items panel.
const HELD = {
  band: { name: 'Strength Band', rar: 'Common', max: 5, desc: '+8% damage.', apply: () => S.dmg *= 1.08 },
  feather: { name: 'Breeze Feather', rar: 'Common', max: 4, desc: '+6% move speed.', apply: () => S.spd *= 1.06 },
  leaf: { name: 'Leftover Leaf', rar: 'Common', max: 4, desc: '+0.6 HP every second.', apply: () => S.regen += .6 },
  lode: { name: 'Lodestone', rar: 'Common', max: 3, desc: '+30% pickup range.', apply: () => S.magnet *= 1.3 },
  claw: { name: 'Rapid Claw', rar: 'Uncommon', max: 4, desc: 'Moves recharge 6% faster.', apply: () => S.cd *= .94 },
  charm: { name: 'Status Charm', rar: 'Uncommon', max: 4, desc: 'Your status effects (burn, poison, daze, freeze and the rest) happen 15% more often.', apply: () => S.stBonus = (S.stBonus || 1) * 1.15 },
  fang: { name: 'Venom Fang', rar: 'Uncommon', max: 4, desc: 'Burn, poison, steamburn and seed damage +25%.', apply: () => S.dotMul = (S.dotMul || 1) * 1.25 },
  plate: { name: 'Guard Plate', rar: 'Uncommon', max: 3, desc: '+1 armor.', apply: () => S.armor += 1 },
  coin: { name: 'Lucky Coin', rar: 'Rare', max: 3, desc: '+15% experience.', apply: () => S.xpMul = (S.xpMul || 1) * 1.15 },
  heart: { name: 'Vital Heart', rar: 'Rare', max: 3, desc: '+30 max HP and heal 30.', apply: () => { S.maxHp += 30; S.hp = Math.min(S.maxHp, S.hp + 30); } },
  lens: { name: 'Focus Lens', rar: 'Rare', max: 2, desc: '+12% damage and moves recharge 8% faster.', apply: () => { S.dmg *= 1.12; S.cd *= .92; } },
  shiny: { name: 'Prism Stone', rar: 'Epic', max: 2, desc: '+15% damage and +15% area.', apply: () => { S.dmg *= 1.15; S.area *= 1.15; } },
  crown: { name: 'Wild Crown', rar: 'Epic', max: 1, desc: '+20% damage, +1 armor and +20 max HP.', apply: () => { S.dmg *= 1.2; S.armor += 1; S.maxHp += 20; S.hp += 20; } },
  core: { name: 'Ancient Core', rar: 'Legendary', max: 1, desc: '+30% damage and moves recharge 15% faster.', apply: () => { S.dmg *= 1.3; S.cd *= .85; } },
};
const RAR_COLOR = { Common: '#9a96a0', Uncommon: '#3fb850', Rare: '#4a9be8', Epic: '#b070e0', Legendary: '#f2a20a', Ultra: '#e0409a' };
// Chance out of 100 per rarity. luck boosts Rare and up (boss chests).
const RAR_W = { Common: 58, Uncommon: 29, Rare: 10, Epic: 2.5, Legendary: .5 };
function dropItem(x, z, kind) {
  if (!kind) { const pool = ['berry', 'berry', 'berry', 'magnet', 'bomb', 'shield']; kind = pool[Math.floor(Math.random() * pool.length)]; }
  addPickup(x, z, 0, kind, kind === 'berry' ? SM.berry : SM['it_' + kind], 1);
}
function pickHeld(luck = 1) {
  const open = Object.keys(HELD).filter(k => (S.held[k] || 0) < HELD[k].max);
  if (!open.length) return 'band';
  const rars = [...new Set(open.map(k => HELD[k].rar))], w = r => RAR_W[r] * (r === 'Common' || r === 'Uncommon' ? 1 : luck);
  let roll = rand(0, rars.reduce((a, r) => a + w(r), 0));
  const rar = rars.find(r => (roll -= w(r)) <= 0) || rars[0], list = open.filter(k => HELD[k].rar === rar);
  return list[Math.floor(Math.random() * list.length)];
}
// Chests: paid ones cost wild coins and get pricier each time; free ones (blue) are few. Monsters never drop items directly.
const chestPrice = () => BAL.chest.base + BAL.chest.step * S.opened;
function openChest(a) {
  if (a.kind === 'chest') {
    const price = chestPrice();
    if (S.coins < price) { banner('Not enough wild coins', `This chest costs ${price}. Monsters sometimes drop coins instead of experience.`); sfx('weak'); return; }
    S.coins -= price; S.opened++;
  }
  a.used = true; a.mesh.material = DECOR_MATS[a.kind === 'chest' ? 'chestOpen' : 'freechestOpen'];
  if (crystalsLeft() && Math.random() < .01) { usePickup({ kind: 'time', x: a.x, z: a.z }); return; }
  if (Math.random() < BAL.chest.scroll) { usePickup({ kind: 'scroll', x: a.x, z: a.z }); return; }
  const k = pickHeld(a.luck || 1), H = HELD[k], big = H.rar === 'Epic' || H.rar === 'Legendary';
  usePickup({ kind: 'held:' + k, x: a.x, z: a.z });
  banner(`<span style="color:${RAR_COLOR[H.rar]}">${H.rar}</span> ${H.name}`, H.desc);
  for (let i = 0; i < (big ? 18 : 7); i++) anim('sparkle', a.x + rand(-1.2, 1.2), rand(.4, 3), a.z + rand(-1.2, 1.2), .9, 9);
  if (big) { sfx('win'); addShake(.25); }
}
function addChest(x, z, kind, luck) {
  const mesh = sprite(DECOR_MATS[kind === 'chest' ? 'chest' : 'freechest'], 2, 1.7, .05);
  mesh.position.set(x, 0, z);
  S.altars.push({ kind, x, z, luck, used: false, mesh });
}
// Picking up: held items apply and stack; a move scroll teaches a new move of your type, or levels one up.
// At most 3 Time Crystals a run, or long runs would feed themselves.
const crystalsLeft = () => !S.daily && S.runLen < RUN_LENGTH + 180 && !S.gems.some(g => g.kind === 'time');
const noteItem = k => { PROG.items[k] = (PROG.items[k] || 0) + 1; };
function usePickup(g) {
  noteItem(g.kind.replace('held:', ''));
  if (g.kind === 'scroll') {
    const mine = Object.keys(MOVES).filter(k => MOVES[k].el === S.type), fresh = mine.filter(k => !S.moves[k]), up = mine.filter(k => S.moves[k] && S.moves[k].l < MAX_MOVE);
    const k = fresh.length ? fresh[Math.floor(Math.random() * fresh.length)] : up[Math.floor(Math.random() * up.length)];
    if (!k) { gainXp(S.need * .5); popText(g.x, 2.2, g.z, 'Experience!', '#ffe36e'); return; }
    if (S.moves[k]) S.moves[k].l++; else S.moves[k] = { l: 1, t: .2, a: 0 };
    renderKit(); sfx('unlock');
    banner(`Move scroll: ${MOVES[k].name}${S.moves[k].l > 1 ? ` Lv ${S.moves[k].l}` : ' learned'}!`, MOVES[k].blurb);
    return;
  }
  if (g.kind.startsWith('held:')) {
    const k = g.kind.slice(5), H = HELD[k];
    S.held[k] = (S.held[k] || 0) + 1; H.apply(); sfx('item');
    popText(g.x, 2.2, g.z, `${H.name} ×${S.held[k]}`, RAR_COLOR[H.rar]);
    return;
  }
  ITEMS[g.kind].use(); popText(g.x, 2.2, g.z, ITEMS[g.kind].name, '#ffe36e');
}

function addPickup(x, z, v, kind, material, size) {
  const m = sprite(material, size, size, 0);
  m.position.set(x, .2, z);
  S.gems.push({ mesh: m, x, z, v, kind, pull: false });
}
function dropGem(x, z, v) {
  // ponytail: past 400 orbs, fold new value into an existing orb instead of adding sprites.
  if (S.gems.length > 400) { S.gems[Math.floor(Math.random() * S.gems.length)].v += v; return; }
  addPickup(x, z, v, 'xp', SM[v >= 20 ? 'xp2' : v >= 5 ? 'xp1' : 'xp0'], v >= 20 ? 1 : .7);
}
// Coins per XP orb, by how many you are holding: fewer from 100 coins on, none from 200 until you spend some.
const COIN_FULL = BAL.coins.full;
const coinRatio = () => S.coins >= COIN_FULL ? 0 : (S.coins >= BAL.coins.rich ? 1 / BAL.coins.perOrbRich : 1 / BAL.coins.perOrb) * (S.coinMul || 1) * S.D.coin;
function dropCoin(x, z, v) { if (S.coins < COIN_FULL) addPickup(x, z, v, 'coin', SM.wcoin, .75); }
