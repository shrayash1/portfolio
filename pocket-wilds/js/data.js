// =====================================================================
// Game data
// =====================================================================
// Names and texts. Their numbers are in BAL.pets (balance.js).
const STARTERS = {
  fire: { names: ['Embkit', 'Pyrovix', 'Infernyx'], move: 'ember', blurb: 'A quick kit whose tail burns hotter when it gets excited.' },
  water: { names: ['Ripplet', 'Torrotter', 'Tidalisk'], move: 'watergun', blurb: 'A playful otter pup with tough, slippery fur.' },
  grass: { names: ['Sproutle', 'Thicketail', 'Verdrake'], move: 'vinewhip', blurb: 'A sunny gecko that slowly heals itself as it moves.' },
};
// Each partner learns only moves of its own type (5 per type).
// Their numbers at each level are in BAL.moves (balance.js), before the partner's Power, Focus and Big Aura.
const MOVES = {
  ember: { name: 'Cinder Spit', el: 'fire', blurb: 'Spits a fireball at the nearest monster. It bursts into flame on impact.', up: 'Hotter, faster fireballs. One more fireball every second level.' },
  flameburst: { name: 'Magma Crown', el: 'fire', blurb: 'Magma erupts in a ring of flame pillars around the nearest group of monsters.', up: 'Wider, hotter eruptions, more often.' },
  firespin: { name: 'Flame Spiral', el: 'fire', blurb: 'A spiral of flames circles you and scorches anything it touches.', up: 'One more flame, harder hits, wider spiral.' },
  flamethrower: { name: 'Furnace Breath', el: 'fire', blurb: 'Breathes a cone of fire at the nearest monster and burns everything inside it.', up: 'A longer, hotter cone.' },
  fireblast: { name: 'Blazing Star', el: 'fire', blurb: 'Launches a big fireball that explodes into a star of fire.', up: 'A bigger, harder explosion, more often.' },
  shuriken: { name: 'Tide Stars', el: 'water', blurb: 'Throws spinning water stars at several monsters at once. Each cuts through two more behind.', up: 'More damage, and one more star every second level.' },
  whirlpool: { name: 'Undertow', el: 'water', blurb: 'A spinning vortex pulls monsters in and keeps hurting them.', up: 'A bigger vortex that lasts longer.' },
  aquaring: { name: 'Spring Veil', el: 'water', blurb: 'A veil of water rings heals you every second.', up: 'Heals more each level.' },
  leechseed: { name: 'Thirsty Seeds', el: 'grass', blurb: 'Plants seeds on nearby monsters that drain their HP into yours.', up: 'More seeds that drain harder.' },
  magicleaf: { name: 'Seeker Leaves', el: 'grass', blurb: 'Glowing leaves home in on monsters and never miss.', up: 'More leaves, more damage.' },
  petals: { name: 'Blossom Gale', el: 'grass', blurb: 'A storm of petals whirls around you and hits everything nearby.', up: 'A wider, harder storm, more often.' },
  rockthrow: { name: 'Pebble Toss', el: 'ground', blurb: 'Tosses rocks in an arc at the nearest monsters.', up: 'More rocks that hit harder.' },
  rockslide: { name: 'Boulder Rain', el: 'ground', blurb: 'Boulders crash down on the monsters around you.', up: 'More boulders, more often.' },
  ancientpower: { name: 'Rune Stones', el: 'ground', blurb: 'Glowing ancient stones orbit you and smash into monsters.', up: 'One more stone and harder hits.' },
  stoneedge: { name: 'Granite Spikes', el: 'ground', blurb: 'Sharp stone spikes burst from the ground under the nearest monster.', up: 'More spikes, more damage.' },
  watergun: { name: 'Splash Jet', el: 'water', blurb: 'Shoots a quick burst of water droplets that pierce through to the monster behind.', up: 'Harder droplets, more often. A second jet at level 2 and a third at level 4.' },
  bubbles: { name: 'Bubble Guard', el: 'water', blurb: 'Bubbles circle you and splash anything they touch.', up: 'One more bubble, harder hits, wider circle.' },
  vinewhip: { name: 'Tendril Lash', el: 'grass', blurb: 'Lashes a leafy vine at the nearest monster and hits everything along it.', up: 'Longer reach and a harder lash. A second vine at level 4.' },
  leaves: { name: 'Leaf Scatter', el: 'grass', blurb: 'Sharp leaves fly out from you in every direction.', up: 'Two more leaves, more damage, quicker volleys.' },
  stomp: { name: 'Mud Stomp', el: 'ground', blurb: 'Shakes the ground around you and throws monsters back.', up: 'Bigger, harder and more frequent stomps.' },
};
for (const k in MOVES) MOVES[k].stat = BAL.moves[k];
const TRAITS = {
  hide: { name: 'Thick Skin', desc: '+25 max HP and heal 25.', apply: () => { S.maxHp += 25; S.hp = Math.min(S.maxHp, S.hp + 25); } },
  paws: { name: 'Fleet Paws', desc: '+10% move speed.', apply: () => S.spd *= 1.1 },
  power: { name: 'Power Up', desc: '+15% damage.', apply: () => S.dmg *= 1.15 },
  focus: { name: 'Focus', desc: 'Moves recharge 8% faster.', apply: () => S.cd *= .92 },
  magnet: { name: 'Treasure Pull', desc: '+40% pickup range.', apply: () => S.magnet *= 1.4 },
  regen: { name: 'Steady Breath', desc: 'Recover 0.6 HP every second.', apply: () => S.regen += .6 },
  area: { name: 'Big Aura', desc: '+12% move area and reach.', apply: () => S.area *= 1.12 },
  // Legendary power-ups: offered to every partner once that legendary has been captured.
  wildgrowth: { name: 'Wild Growth', req: 'bramblegore', desc: 'Legendary: +15 max HP and +1 HP every second.', apply: () => { S.maxHp += 15; S.hp += 15; S.regen += 1; } },
  stoneskin: { name: 'Stone Skin', req: 'boulderback', desc: 'Legendary: +1 armor.', apply: () => S.armor += 1 },
  tidecall: { name: 'Tide Call', req: 'tidehorn', desc: 'Legendary: status effects happen 25% more often.', apply: () => S.stBonus = (S.stBonus || 1) * 1.25 },
  emberheart: { name: 'Ember Heart', req: 'magmaw', desc: 'Legendary: +12% damage and moves recharge 5% faster.', apply: () => { S.dmg *= 1.12; S.cd *= .95; } },
};
const LEGEND_TRAIT = Object.fromEntries(Object.entries(TRAITS).filter(([, t]) => t.req).map(([k, t]) => [t.req, k]));
// id = position in the Mons 24 sheet (row-major, 20 creatures). role = how it fights (ROLES in enemies.js).
const WILD = {
  kindlit: { name: 'Kindlit', id: 1, el: 'fire', role: 'chase', hp: 11, spd: 4.7, dmg: 5, xp: 1, r: .5, size: 1.8 },
  sprigcub: { name: 'Sprigcub', id: 2, el: 'grass', tint: 'grass', role: 'chase', hp: 11, spd: 4.6, dmg: 5, xp: 1, r: .5, size: 1.8 },
  puplash: { name: 'Puplash', id: 7, el: 'water', tint: 'water', role: 'chase', hp: 11, spd: 4.7, dmg: 5, xp: 1, r: .5, size: 1.8 },
  rubblit: { name: 'Rubblit', id: 0, el: 'rock', tint: 'rock', role: 'leap', hp: 18, spd: 4.4, dmg: 8, xp: 2, r: .55, size: 2 },
  cinderpaw: { name: 'Cinderpaw', id: 9, el: 'fire', role: 'flank', hp: 22, spd: 5.5, dmg: 8, xp: 2, r: .6, size: 2.1 },
  skimlet: { name: 'Skimlet', id: 6, el: 'water', tint: 'water', role: 'flank', hp: 21, spd: 5.6, dmg: 8, xp: 2, r: .6, size: 2 },
  thornpaw: { name: 'Thornpaw', id: 5, el: 'grass', tint: 'grass', role: 'flank', hp: 21, spd: 5.5, dmg: 8, xp: 2, r: .6, size: 2 },
  flaretail: { name: 'Flaretail', id: 17, el: 'fire', role: 'ranged', hp: 18, spd: 4.2, dmg: 9, xp: 3, r: .6, size: 2.1 },
  brinefox: { name: 'Brinefox', id: 3, el: 'water', tint: 'water', role: 'ranged', hp: 18, spd: 4.4, dmg: 8, xp: 3, r: .55, size: 2 },
  slingtusk: { name: 'Slingtusk', id: 4, el: 'rock', tint: 'rock', role: 'ranged', hp: 24, spd: 3.8, dmg: 10, xp: 3, r: .65, size: 2.2 },
  toadwick: { name: 'Toadwick', id: 11, el: 'grass', role: 'support', hp: 30, spd: 4, dmg: 6, xp: 5, r: .6, size: 2.2 },
  mossaur: { name: 'Mossaur', id: 14, el: 'grass', tint: 'grass', role: 'tank', hp: 46, spd: 3.9, dmg: 10, xp: 4, r: .7, size: 2.4 },
  rippig: { name: 'Rippig', id: 13, el: 'water', tint: 'water', role: 'tank', hp: 48, spd: 3.8, dmg: 11, xp: 4, r: .7, size: 2.4 },
  blazemane: { name: 'Blazemane', id: 8, el: 'fire', role: 'tank', hp: 48, spd: 4.5, dmg: 12, xp: 5, r: .75, size: 2.5 },
  pebblion: { name: 'Pebblion', id: 10, el: 'rock', tint: 'rock', role: 'tank', hp: 58, spd: 3.4, dmg: 13, xp: 5, r: .8, size: 2.5 },
  gloomhog: { name: 'Gloomhog', id: 16, el: 'rock', role: 'burrow', hp: 52, spd: 3.6, dmg: 14, xp: 6, r: .85, size: 2.6 },
  bramblegore: { name: 'Bramblegore', id: 12, el: 'grass', hp: 1800, spd: 2.9, dmg: 28, xp: 60, r: 2, size: 7, boss: true, hint: 'Roots, thorns and healing pods. Fire hits it hardest' },
  tidehorn: { name: 'Tidehorn', id: 18, el: 'water', tint: 'water', hp: 2000, spd: 3, dmg: 30, xp: 60, r: 2.2, size: 7.5, boss: true, hint: 'Jump or dash through its waves. Grass hits it hardest' },
  boulderback: { name: 'Boulderback', id: 15, el: 'rock', tint: 'rock', hp: 2100, spd: 2.8, dmg: 31, xp: 60, r: 2.2, size: 7.5, boss: true, hint: 'Make it roll into something solid. Water and grass hit it hardest' },
  magmaw: { name: 'Magmaw', id: 19, el: 'fire', hp: 2200, spd: 3.1, dmg: 32, xp: 60, r: 2.2, size: 7.5, boss: true, hint: 'It overheats after breathing fire. Water and ground hit it hardest' },
};
const BOSS_ORDER = ['bramblegore', 'boulderback', 'tidehorn', 'magmaw'];
// Who fills each role in each type's packs.
const ROSTER = {
  fire: { chase: 'kindlit', flank: 'cinderpaw', ranged: 'flaretail', tank: 'blazemane', leap: 'cinderpaw', support: 'toadwick', burrow: 'blazemane' },
  water: { chase: 'puplash', flank: 'skimlet', ranged: 'brinefox', tank: 'rippig', leap: 'skimlet', support: 'toadwick', burrow: 'rippig' },
  grass: { chase: 'sprigcub', flank: 'thornpaw', ranged: 'toadwick', tank: 'mossaur', leap: 'thornpaw', support: 'toadwick', burrow: 'mossaur' },
  rock: { chase: 'rubblit', flank: 'rubblit', ranged: 'slingtusk', tank: 'pebblion', leap: 'rubblit', support: 'toadwick', burrow: 'gloomhog' },
};
const ULTS = {
  fire: { name: 'Wildfire', desc: 'Three rings of fire pillars erupt around you and burn everything they hit.' },
  water: { name: 'Tidal Wave', desc: 'A wall of water rolls outward, sweeps monsters away and chills them deeply.' },
  grass: { name: 'Overgrowth', desc: 'Poison thorns burst under every nearby monster and you heal a third of your HP.' },
  ground: { name: 'Ground Splitter', desc: 'The ground splits in two huge rings and throws every monster back, dazed.' },
};
const TYPE_MOVE = { fire: 'ember', water: 'watergun', grass: 'vinewhip', ground: 'stomp' };

// Playable partners: the three starters plus recruits from the wild roster.
const RECRUIT_NEED = { kindlit: 150, sprigcub: 150, puplash: 150, cinderpaw: 100, mossaur: 100, rippig: 100, pebblion: 60, gloomhog: 60, blazemane: 60, bramblegore: 1, boulderback: 1, tidehorn: 1, magmaw: 1 };
// Wild Dex entries: number, role, rarity, ability, move-art style (STYLES), evolved names and blurb.
// feat picks the evolution features for recruits (default by type: fire flame, water fin, grass leaf, ground spike).
// ch = recruit challenge [counter, target, text]: kill:<species>, st:<status applied>, fast:<boss beaten within 60 s of arriving>.
// Finishing it makes the monster appear in the wild next run; weaken it and stand in its ring to capture it.
const DEX = {
  fire: { no: 1, role: 'Striker', rarity: 'Starter', ability: 'overheat' },
  water: { no: 2, role: 'Tank', rarity: 'Starter', ability: 'torrent' },
  grass: { no: 3, role: 'Healer', rarity: 'Starter', ability: 'greenheart', status: 'seed' },
  kindlit: { no: 4, role: 'Striker', rarity: 'Common', ability: 'flashfire', style: 'spark', ch: ['kill:kindlit', 150, 'Defeat 150 Kindlit'], evo: ['Kindlash', 'Kindrake'], blurb: 'Small and quick to catch fire. Whatever it burns tends to set its neighbours alight.' },
  puplash: { no: 5, role: 'Controller', rarity: 'Common', ability: 'snowcloak', style: 'snow', feat: 'crystal', status: 'chill', ch: ['st:freeze', 80, 'Freeze 80 monsters'], evo: ['Frostpup', 'Glaciound'], blurb: 'Icy water: its splashes freeze in mid-air, so it fights with flurries of snow.' },
  sprigcub: { no: 6, role: 'Controller', rarity: 'Common', ability: 'sporeburst', style: 'blossom', ch: ['st:poison', 200, 'Poison 200 monsters'], evo: ['Spriggrowl', 'Grovemaul'], blurb: 'Breathes poison gas, and shakes clouds of spores loose whenever a poisoned monster goes down.' },
  cinderpaw: { no: 7, role: 'Skirmisher', rarity: 'Uncommon', ability: 'embertrail', style: 'ash', ch: ['st:burn', 250, 'Burn 250 monsters'], evo: ['Cinderclaw', 'Ashenfang'], blurb: 'Leaves smouldering pawprints wherever it runs.' },
  rippig: { no: 8, role: 'Bruiser', rarity: 'Uncommon', ability: 'boiling', style: 'marsh', status: 'scald', ch: ['kill:rippig', 100, 'Defeat 100 Rippig'], evo: ['Ripboar', 'Torrentusk'], blurb: 'Hot-spring water: its splashes are boiling and scald whatever they hit.' },
  mossaur: { no: 9, role: 'Healer', rarity: 'Uncommon', ability: 'bloom', style: 'moss', status: 'seed', ch: ['kill:mossaur', 100, 'Defeat 100 Mossaur'], evo: ['Mossodon', 'Mossaurex'], blurb: 'Plants healing flowers wherever it rests.' },
  pebblion: { no: 10, role: 'Smasher', rarity: 'Rare', ability: 'smasher', ch: ['st:daze', 150, 'Daze 150 monsters'], evo: ['Cobblion', 'Monolion'], blurb: 'Hard as the stones it naps on. It knocks monsters silly, then smashes them.' },
  blazemane: { no: 11, role: 'Striker', rarity: 'Rare', ability: 'blueblaze', style: 'blue', ch: ['kill:blazemane', 60, 'Defeat 60 Blazemane'], evo: ['Sapphimane', 'Azuremane'], blurb: 'Its mane burns so hot that the flames turn blue.' },
  gloomhog: { no: 12, role: 'Digger', rarity: 'Rare', ability: 'digger', style: 'shadow', ch: ['st:stone', 40, 'Break 40 stones'], evo: ['Duskhog', 'Umbraboar'], blurb: 'Tunnels under the meadow and bursts up beneath monsters.' },
  bramblegore: { no: 13, role: 'Bruiser', rarity: 'Legendary', ability: 'thornhide', style: 'bramble', feat: 'thorn', ch: ['kill:bramblegore', 3, 'Defeat Bramblegore 3 times'], evo: ['Briargore', 'Thornwarden'], blurb: 'Barbed with poison thorns. Touching it is a bad idea.' },
  boulderback: { no: 14, role: 'Tank', rarity: 'Legendary', ability: 'rockshell', style: 'sand', ch: ['kill:boulderback', 4, 'Defeat Boulderback 4 times'], evo: ['Cragback', 'Titanback'], blurb: 'Grows a fresh stone shell every few seconds.' },
  tidehorn: { no: 15, role: 'Controller', rarity: 'Legendary', ability: 'riptide', style: 'abyss', status: 'mist', ch: ['fast:tidehorn', 2, 'Defeat Tidehorn within 60 s of it arriving, twice'], evo: ['Surgehorn', 'Maelhorn'], blurb: 'Vapour water: it hides in steam clouds and its waves freeze where they break.' },
  magmaw: { no: 16, role: 'Bruiser', rarity: 'Legendary', ability: 'molten', style: 'magma', status: 'melt', ch: ['fast:magmaw', 2, 'Defeat Magmaw within 60 s of it arriving, twice'], evo: ['Lavamaw', 'Calderamaw'], blurb: 'Slow, molten and furious. Its magma melts through armour.' },
};
// Move-art palettes (see restyle). Starters and Pebblion keep the drawn colours. swap replaces a sprite with another shape.
const STYLES = {
  spark: { el: 'fire', base: .06, h: .12, k: .5, l: 1.1 },
  ash: { el: 'fire', base: .06, h: 0, k: .4, s: .75, l: .78 },
  blue: { el: 'fire', base: .06, h: .57, k: .5, l: 1.05 },
  magma: { el: 'fire', base: .06, h: .98, k: .35, l: .72 },
  snow: { el: 'water', base: .6, h: .55, k: .2, s: .35, la: .28, swap: { droplet: 'snowflake', bubble: 'snowball' } },
  marsh: { el: 'water', base: .6, h: .46, k: .5, s: .85, l: .9 },
  abyss: { el: 'water', base: .6, h: .66, k: .4, l: .7 },
  blossom: { el: 'grass', base: .28, h: .94, k: .3, s: .85, l: 1.12, swap: { leaf: 'petal' } },
  moss: { el: 'grass', base: .28, h: .18, k: .4, s: .75, l: .85 },
  bramble: { el: 'grass', base: .28, h: .8, k: .35, s: .6, l: .78, swap: { leaf: 'thornshard', vineA: 'thornA', vineB: 'thornA', vineAd: 'thornAd', vineBd: 'thornAd' } },
  shadow: { el: 'ground', base: .08, h: .76, k: .2, sa: .22, l: .66 },
  sand: { el: 'ground', base: .08, h: .1, k: .2, sa: .35, l: 1.08 },
};
const FEAT_SHAPE = { fire: 'flame', water: 'fin', grass: 'leaf', ground: 'spike' };
const PARTNERS = {};
for (const t in STARTERS) PARTNERS[t] = { ...STARTERS[t], ...BAL.pets[t], ...DEX[t], type: t, art: 'starter' };
for (const k in RECRUIT_NEED) {
  const w = WILD[k], type = w.el === 'rock' ? 'ground' : w.el, d = DEX[k], B = BAL.pets[type], F = BAL.build[w.boss ? 'big' : w.xp === 1 ? 'small' : 'mid'];
  PARTNERS[k] = {
    ...d, ...B, names: [w.name, ...d.evo], type, art: 'mon', kind: k, feat: d.feat || FEAT_SHAPE[type], move: TYPE_MOVE[type], need: d.ch[1],
    hp: B.hp + F.hp, spd: B.spd + F.spd, armor: B.armor + (F.armor || 0),
  };
}

// ---------- status effects ----------
// Every move can leave its type's status on a monster (chance st per hit). Ultimates always do.
// Default status per type; a partner's own `status` (DEX) overrides it, so two water partners can play very differently.
const EL_STATUS = { fire: 'burn', water: 'chill', grass: 'poison', ground: 'daze' };
const partnerStatus = p => p.status || EL_STATUS[p.type];
const ST = BAL.status, pc = v => Math.round(Math.abs(v) * 100) + '%';
const STATUS = {
  burn: { name: 'Burn', color: '#ff9a5a', desc: `Takes fire damage every half second for ${ST.burn.t} s.` },
  chill: { name: 'Chill', color: '#9fd8ff', desc: `Moves ${pc(1 - BAL.slow.chill.normal)} slower for ${ST.chill.t} s. ${ST.chill.need} chills in a row freeze a monster.` },
  freeze: { name: 'Freeze', color: '#e0f6ff', desc: `Frozen solid for up to ${ST.freeze.t} s and takes ${pc(ST.freeze.take - 1)} more damage. Afterwards it cannot be stopped again for ${BAL.hold.normal.guard} s, and each repeat is shorter.` },
  poison: { name: 'Poison', color: '#c58af0', desc: `Takes damage every half second for ${ST.poison.t} s. Stacks up to three times.` },
  daze: { name: 'Daze', color: '#f6d45a', desc: `Stunned in place for up to ${ST.daze.t} s, with the same limits as Freeze.` },
  soak: { name: 'Drench', color: '#8fb8ff', desc: `Drenched for ${ST.soak.t} s: slower, and takes ${pc(ST.soak.take - 1)} more damage.` },
  scald: { name: 'Steamburn', color: '#ff8f8f', desc: `Boiling water: takes damage every half second for ${ST.scald.t} s, like a burn.` },
  mist: { name: 'Vapour', color: '#dcdcec', desc: `Lost in steam for up to ${ST.mist.t} s: it wanders off in a random direction.` },
  melt: { name: 'Melt', color: '#ff7a4a', desc: `Molten rock eats its armour: takes ${pc(ST.melt.take - 1)} more damage for ${ST.melt.t} s.` },
  seed: { name: 'Seeded', color: '#b8e070', desc: `A seed drains it for ${ST.seed.t} s, healing you a little, then withers.` },
};

// ---------- abilities ----------
// One per partner, plus the chosen final evolution (PATHS in paths.js), which uses the same hooks.
// Hooks the run calls: init(), tick(dt), rate() move recharge speed, power() outgoing damage, dmgTo(en) damage taken by a monster,
// stMul(el) status chance, hit(en, el, crit), kill(en), hurt(d) incoming damage, touch(en) monster contact, froze(en), land() after a jump,
// meter() HUD readout { v 0..1, text, hot }. Plain fields: armor, knock (water knockback), chillStep, burnMul, burnExtra, dazeMul, seedHeal,
// poisonMul, stacks, waveFreeze, dashTime, dig, status. Numbers are in BAL.ability.
const AB = BAL.ability;
const later = (en, el, r, dmg, fx) => { if (S.bursts.length < 24) S.bursts.push({ x: en.x, z: en.z, t: .13, el, r, dmg: dmg * S.dmg, fx }); };
const ABILITIES = {
  overheat: {
    name: 'Full Blaze', desc: `Fire hits build heat. At full heat it overheats for ${AB.overheat.hot} s: moves recharge ${pc(AB.overheat.rate - 1)} faster and every fire hit burns. Then it cools down for ${AB.overheat.cool} s, with slower moves.`,
    init: () => Object.assign(S, { heat: 0, hot: 0, cool: 0, heatT: 0 }),
    hit: (en, el) => {
      if (el !== 'fire' || S.hot > 0 || S.cool > 0 || S.t - S.heatT < .25) return;
      S.heatT = S.t; S.heat = Math.min(100, S.heat + AB.overheat.gain);
      if (S.heat >= 100) { S.hot = AB.overheat.hot; banner(`${S.a.names[S.stage]} is overheating!`, 'Moves recharge faster and every hit burns'); ring(5, '#ff8a2a', .6); sfx('ult_fire'); }
    },
    tick: dt => {
      if (S.hot > 0) {
        S.hot -= dt; S.heat = Math.max(0, S.hot / AB.overheat.hot * 100);
        if (Math.random() < dt * 8) anim(PV('flame'), S.x + rand(-.7, .7), .1, S.z + rand(-.7, .7), 1.2, 16);
        if (S.hot <= 0) { S.cool = AB.overheat.cool; S.heat = 0; }
      } else if (S.cool > 0) { S.cool -= dt; if (Math.random() < dt * 5) anim('steam', S.x + rand(-.5, .5), 1.4, S.z + rand(-.5, .5), 1.1, 9, { cy: .3 }); }
    },
    rate: () => S.hot > 0 ? AB.overheat.rate : S.cool > 0 ? AB.overheat.slow : 1,
    stMul: el => S.hot > 0 && el === 'fire' ? 99 : 1,
    meter: () => ({ v: S.cool > 0 ? 0 : S.heat / 100, text: S.hot > 0 ? 'Overheating!' : S.cool > 0 ? 'Cooling down' : 'Heat', hot: S.hot > 0 }),
  },
  torrent: {
    name: 'Rising Flood', desc: `Below ${pc(AB.torrent.below)} HP its water moves hit ${pc(AB.torrent.power - 1)} harder and chill twice as often.`,
    power: () => S.hp < S.maxHp * AB.torrent.below ? AB.torrent.power : 1, stMul: () => S.hp < S.maxHp * AB.torrent.below ? AB.torrent.st : 1,
    meter: () => S.hp < S.maxHp * AB.torrent.below ? { v: 1, text: 'Rising Flood', hot: true } : null,
  },
  greenheart: { name: 'Green Heart', desc: 'Its moves plant seeds that drain monsters for a short time, and every seed heals it twice as much.', seedHeal: AB.greenheart.heal },
  flashfire: {
    name: 'Chain Blaze', desc: 'Burning monsters burst into flames when they faint and set the monsters around them on fire.',
    kill: en => { if (en.burn) later(en, 'fire', AB.flashfire.r, AB.flashfire.dmg); },
  },
  snowcloak: {
    name: 'Deep Frost', desc: `Its water turns to snow. It freezes a monster in ${Math.ceil(ST.chill.need / AB.snowcloak.step)} chills instead of ${ST.chill.need}, and frozen monsters shatter into ice when they faint, hurting monsters nearby.`,
    chillStep: AB.snowcloak.step,
    kill: en => { if (en.freeze > 0) later(en, 'water', AB.snowcloak.r, AB.snowcloak.dmg, 'iceshatter'); },
  },
  sporeburst: {
    name: 'Spore Burst', desc: 'Poisoned monsters release a cloud of spores when they faint, poisoning every monster close by.',
    kill: en => { if (en.poison) later(en, 'grass', AB.sporeburst.r, AB.sporeburst.dmg, 'spore'); },
  },
  embertrail: {
    name: 'Ember Trail', desc: 'Leaves burning embers behind it as it runs. Monsters that walk through them catch fire.',
    init: () => { S.trailT = 0; },
    tick: dt => { if (S.moving && (S.trailT -= dt) <= 0) { S.trailT = .3; addPatch(S.x, S.z, 'fire', AB.embertrail.life, AB.embertrail.dmg); } },
  },
  boiling: { name: 'Boiling Point', desc: `Steamburned monsters take ${pc(AB.boiling.take - 1)} more damage from everything.`, dmgTo: en => en.burn ? AB.boiling.take : 1 },
  bloom: {
    name: 'Healing Bloom', desc: `Every ${AB.bloom.every} s it plants a healing flower for ${AB.bloom.life} s. Standing next to it heals ${AB.bloom.heal} HP a second.`,
    init: () => { S.bloomT = 3; },
    tick: dt => { if ((S.bloomT -= dt) <= 0) { S.bloomT = AB.bloom.every; plantBloom(); } },
    meter: () => ({ v: 1 - S.bloomT / AB.bloom.every, text: 'Next flower' }),
  },
  smasher: { name: 'Smasher', desc: `Its moves daze ${pc(AB.smasher.daze - 1)} longer and smash dazed monsters for ${pc(AB.smasher.take - 1)} more damage.`, dazeMul: AB.smasher.daze, dmgTo: en => en.daze > 0 ? AB.smasher.take : 1 },
  digger: {
    name: 'Digger', desc: 'Its dash tunnels underground: longer, untouchable, and it bursts up in a quake that dazes everything nearby.', dashTime: AB.digger.dash, dig: true,
    dashEnd: () => { shock(S.x, S.z, AB.digger.r * S.area, AB.digger.dmg * S.dmg, 'ground', 7, '#c9a46a', 1); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; anim(PV('dust'), S.x + Math.cos(a) * 2, .1, S.z + Math.sin(a) * 2, 2, 14); } addShake(.25); sfx('stomp'); },
  },
  blueblaze: { name: 'Blue Blaze', desc: `Its flames burn blue-hot: burns deal ${pc(AB.blueblaze.burn - 1)} more damage and last ${AB.blueblaze.extra} s longer.`, burnMul: AB.blueblaze.burn, burnExtra: AB.blueblaze.extra },
  molten: {
    name: 'Molten Core', desc: `Magma runs hot and heavy: +${pc(AB.molten.power - 1)} damage but ${pc(1 - AB.molten.spd)} slower, and its moves melt monsters so they take more damage.`,
    init: () => { S.spd *= AB.molten.spd; }, power: () => AB.molten.power,
  },
  riptide: { name: 'Riptide', desc: `Its water pushes monsters ${pc(AB.riptide.knock - 1)} farther, and its Tidal Wave freezes what it hits.`, knock: AB.riptide.knock, waveFreeze: true },
  thornhide: {
    name: 'Thorn Hide', desc: 'Monsters that touch it get stabbed by poison barbs: they take damage and are poisoned.',
    touch: en => { if (S.t - (en.touchT || 0) < .5) return; en.touchT = S.t; hitEnemy(en, AB.thornhide.dmg * S.dmg, 'grass', 0, 0, true, 1); },
  },
  rockshell: {
    name: 'Rock Shell', desc: `Every ${AB.rockshell.every} s a stone shell forms around it and blocks the next hit completely.`,
    init: () => { S.shellT = AB.rockshell.every; S.shell = false; },
    tick: dt => { if (!S.shell && (S.shellT -= dt) <= 0) { S.shell = true; sfx('rock'); } },
    hurt: d => { if (!S.shell) return d; S.shell = false; S.shellT = AB.rockshell.every; anim(PV('dust'), S.x, .1, S.z, 2.6, 14); sfx('rock'); popText(S.x, 2.6, S.z, 'Blocked!', '#e8d48a'); return 0; },
    meter: () => ({ v: S.shell ? 1 : 1 - S.shellT / AB.rockshell.every, text: S.shell ? 'Shell up' : 'Shell forming' }),
  },
};

// Move art for one partner: its element's sprites recoloured by its style, with some shapes swapped.
const EL_ART = {
  fire: { sm: ['ember0', 'ember1', 'fireball0', 'fireball1', 'wisp'], vfx: ['flame'] },
  water: { sm: ['droplet', 'bubble', 'star'], vfx: ['splash', 'wave'], tex: ['vortex'] },
  grass: { sm: ['leaf', 'mleaf', 'vineA', 'vineB', 'vineAd', 'vineBd', 'vinetip'], vfx: ['leafburst', 'thorn', 'petalburst'], tex: ['vine'] },
  ground: { sm: ['rock', 'boulder', 'stone'], vfx: ['dust', 'stonespike'] },
};
function artFor(id) {
  if (ART_CACHE[id]) return ART_CACHE[id];
  const T = STYLES[id], out = { sm: {}, vfx: {}, tex: {} };
  if (T) {
    const K = EL_ART[T.el], swap = T.swap || {};
    for (const k of K.sm) out.sm[k] = swap[k] ? SM[swap[k]] : smat(tex(restyle(SRC.sm[k], T)));
    for (const k of K.vfx) out.vfx[k] = { w: VFX[k].w, h: VFX[k].h, mats: SRC.vfx[k].map(c => smat(tex(restyle(c, T)))) };
    for (const k of K.tex || []) out.tex[k] = k === 'vine' ? vineTex(restyle(SRC.tex[k], T)) : tex(restyle(SRC.tex[k], T));
    if (out.tex.vine) out.vineMat = vineMat(out.tex.vine);
    if (out.sm.ember0) out.sm.ember = [out.sm.ember0, out.sm.ember1];
    if (out.sm.fireball0) out.sm.fireball = [out.sm.fireball0, out.sm.fireball1];
  }
  return ART_CACHE[id] = out;
}
// The current partner's version of a sprite material (PS), frame-animated effect (PV) or texture (PT).
const PS = k => S.art.sm[k] || SM[k];
const PV = k => S.art.vfx[k] || VFX[k];
const PT = k => S.art.tex[k] || TEX[k];
const PROG = Object.assign({ paths: {}, items: {}, bank: 0, kills: {}, st: {}, fast: {}, ready: [], unlocked: [], survived5: false, bossBeaten: false, won: false }, readJSON('pocketwilds-progress'));
const saveProg = () => writeJSON('pocketwilds-progress', PROG);
const isUnlocked = id => !!STARTERS[id] || PROG.unlocked.includes(id);

// Trainer outfits come from the player's own sheets; colour blocks 2-4 unlock through play.
const OUTFITS = [{}, { req: 'survived5', how: 'Survive 5:00 in one run' }, { req: 'bossBeaten', how: 'Defeat any boss' }, { req: 'won', how: 'Win a run' }];
const TRAINERS = {};
let trainerId = null;
try { trainerId = localStorage.getItem('pocketwilds-trainer'); } catch { trainerId = null; }
const trainerOpen = tr => !tr.req || PROG[tr.req];
const trainer = () => { const tr = TRAINERS[trainerId]; return tr && trainerOpen(tr) ? tr : null; };
const CHART = BAL.chart;
const eff = (atk, def) => CHART[atk]?.[def] ?? 1;
const HIT_FX = { fire: 'flame', water: 'splash', grass: 'leafburst', ground: 'dust' };
const MAX_MOVE = BAL.maxMove, MAX_TRAIT = BAL.maxTrait;

// Built at boot.
const ART = { starter: {} }, STARTER_MATS = {}, WILD_MATS = {}, VFX = {}, SM = {}, ICONS = {};
// SRC keeps the source canvases so partner styles can recolour them; EVO_MATS[kind][stage] = recruit frames per evolution.
const SRC = { sm: {}, vfx: {}, tex: {} }, TEX = {}, ART_CACHE = {}, WILD_ART = {}, EVO_MATS = {}, EVO_CV = {}, DEX_IMG = {};
let player, playerShadow, buddy, buddyShadow, shieldMesh, shellMesh, VINE_MAT, LOCK_ICON;
