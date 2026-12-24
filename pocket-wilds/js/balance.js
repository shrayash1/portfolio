// =====================================================================
// Balance: every number that decides how strong something is lives here.
// Texts, art and behaviour live elsewhere and read from this file.
// After changing anything, play the test matrix (tools/README.md) and compare with BALANCE.md.
// =====================================================================
const falloff = l => Math.pow(.9, l - 1); // cooldown shrinks 10% per move level
const BAL = {
  // ---------- pets ----------
  // Fire: burst, frail. Water: control and survival. Grass: poison, area, healing. Ground: tank and stuns, slow.
  // crit = chance of a critical hit. ultNeed = defeats needed for the ultimate.
  pets: {
    fire:   { hp: 95,  spd: 7.6, armor: 0, dmg: 1.2,  regen: 0,  crit: .14, ultNeed: 85 },
    water:  { hp: 125, spd: 7,   armor: 1, dmg: 1.08,    regen: 0,  crit: .05, ultNeed: 95 },
    grass:  { hp: 115, spd: 7,   armor: 0, dmg: 1.1,    regen: .5, crit: .05, ultNeed: 90 },
    ground: { hp: 150, spd: 6.6, armor: 3, dmg: 1.14,    regen: 0,  crit: .05, ultNeed: 95 },
  },
  // Recruits start from their type's row and shift by build: small ones are quick, big ones (bosses) are sturdy and slow.
  build: { small: { hp: -10, spd: .3 }, mid: { hp: 0, spd: 0 }, big: { hp: 20, spd: -.5, armor: 1 } },
  crit: 1.75,
  // Armor lowers damage by armor / (armor + soft): 3 armor = 20% less, 12 armor = 50% less. It can never reach immunity.
  armorSoft: 12,
  restHeal: 1.5, restAfter: 3, // HP per second once you have gone this long without a hit
  hurtGap: .65,                // seconds of safety after being hit

  // ---------- type matchups: attacker -> defender ----------
  // Every attacking type adds up to the same total, so no type is better on average, only in the right place.
  chart: {
    fire:   { grass: 2, rock: 1, water: .5, fire: .5 },
    water:  { fire: 1.75, rock: 1.25, water: .5, grass: .5 },
    grass:  { water: 1.75, rock: 1.25, grass: .5, fire: .5 },
    ground: { fire: 1.75, water: 1, rock: .75, grass: .5 },
  },
  pod: { hp: .035, heal: .005, secs: 10 }, // Bramblegore's healing pods, as shares of its max HP: left alone, one heals 5% and then withers
  bossResist: .8, // a boss never cuts a move below this, so no fight is lost on the pet screen
  taken: { strong: 1.25, weak: .85 }, // what a monster's type does to the damage you take

  // ---------- moves: numbers at level l ----------
  // dmg per hit, n targets or projectiles, cd seconds between uses, every = seconds between hits, dur seconds,
  // reach and r (radius) in metres, st = chance per hit to cause its status.
  moves: {
    ember:        l => ({ dmg: 12 + 6 * (l - 1), n: 1 + Math.floor((l - 1) / 2), cd: .85 * falloff(l), reach: 24, pierce: l >= 4 ? 1 : 0, st: .2 }),
    flameburst:   l => ({ dmg: 20 + 10 * (l - 1), cd: 3 * falloff(l), r: 2.6 + .35 * (l - 1), reach: 18, st: .35 }),
    firespin:     l => ({ dmg: 7 + 4 * (l - 1), n: 1 + l, every: .45, r: 2.6 + .15 * l, st: .15 }),
    flamethrower: l => ({ dmg: 5.5 + 2.6 * (l - 1), every: .15, dur: .8 + .1 * l, cd: 2.4 * falloff(l), reach: 6 + .5 * l, st: .08 }),
    fireblast:    l => ({ dmg: 28 + 12 * (l - 1), cd: 3.4 * falloff(l), r: 3 + .35 * l, reach: 22, st: .5 }),

    watergun:     l => ({ dmg: 4.2 + 2.2 * (l - 1), hits: 6, n: l >= 4 ? 3 : l >= 2 ? 2 : 1, cd: 1.35 * falloff(l), reach: 22, pierce: l >= 3 ? 2 : 1, st: .1 }),
    shuriken:     l => ({ dmg: 14 + 7 * (l - 1), n: 3 + Math.floor(l / 2), cd: 1.45 * falloff(l), reach: 20, pierce: 2, st: .25 }),
    whirlpool:    l => ({ dmg: 9 + 4.6 * (l - 1), every: .3, dur: 2.4 + .1 * l, cd: 4.4 * Math.pow(.95, l - 1), r: 2.8 + .3 * l, reach: 18, st: .06 }),
    aquaring:     l => ({ heal: .6 + .35 * l }),
    bubbles:      l => ({ dmg: 9 + 5 * (l - 1), n: 1 + l, every: .45, r: 2.6 + .15 * l, st: .2 }),

    vinewhip:     l => ({ dmg: 18 + 8 * (l - 1), n: l >= 4 ? 2 : 1, cd: 1.2 * falloff(l), reach: 10 + .8 * (l - 1), st: .3 }),
    leechseed:    l => ({ dmg: 6 + 3.4 * l, n: 2 + Math.floor(l / 2), every: .5, dur: 4, cd: 2.4 * falloff(l), reach: 16 }),
    magicleaf:    l => ({ dmg: 11 + 5.5 * (l - 1), n: 2 + l, cd: 1.4 * falloff(l), reach: 22, st: .2 }),
    petals:       l => ({ dmg: 12 + 6 * (l - 1), cd: 2.4 * falloff(l), r: 4.8 + .4 * (l - 1), st: .25 }),
    leaves:       l => ({ dmg: 9 + 4 * (l - 1), n: 6 + 2 * (l - 1), cd: 1.5 * falloff(l), reach: 7.8, pierce: 1, st: .12 }),

    stomp:        l => ({ dmg: 19 + 9 * (l - 1), cd: 2.3 * falloff(l), r: 4.7 + .45 * (l - 1), st: .3 }),
    rockthrow:    l => ({ dmg: 14 + 6 * (l - 1), n: 1 + Math.floor(l / 2), cd: 1.3 * falloff(l), reach: 20, st: .2 }),
    rockslide:    l => ({ dmg: 26 + 11 * (l - 1), n: 2 + l, cd: 3 * falloff(l), r: 1.8, reach: 16, st: .3 }),
    ancientpower: l => ({ dmg: 7 + 4 * (l - 1), n: 1 + l, every: .45, r: 2.6 + .15 * l, st: .15 }),
    stoneedge:    l => ({ dmg: 30 + 13 * (l - 1), n: 2 + l, cd: 2 * falloff(l), r: 2.2, reach: 18, st: .35 }),
  },
  maxMove: 6, maxTrait: 5, maxLevel: 50,

  // ---------- ultimates ----------
  // Defeats made by the ultimate only charge the next one at `echo` of the normal rate, so it cannot feed itself.
  ult: {
    fire:   { dmg: 140, rings: [6, 10, 14] },
    water:  { dmg: 130, r: 20 },
    grass:  { dmg: 130, r: 15, heal: .35 },
    ground: { dmg: 150, r: 17 },
    echo: .2, boss: 40, // boss: charge earned across a whole boss fight
  },

  // ---------- status effects ----------
  status: {
    burn: { t: 3, dps: .4 }, scald: { t: 3, dps: .4 }, poison: { t: 4, dps: .2, stacks: 3 },
    chill: { t: 2.5, need: 4 }, soak: { t: 2.5, take: 1.15 }, melt: { t: 3, take: 1.25 }, seed: { t: 4, dps: .3, heal: .15, cap: .02 }, // cap: seeds heal at most this share of max HP a second, however many are planted
    freeze: { t: 1.5, take: 1.2 }, daze: { t: .9 }, mist: { t: 1.5 },
  },
  // Slows by size of monster: how fast it still moves.
  slow: { chill: { normal: .6, elite: .75, boss: .88 }, soak: { normal: .75, elite: .85, boss: .93 } },
  // Stopping a monster (freeze, daze, vapour) all goes through hold() in combat.js.
  // len = how long it lasts on them, guard = seconds of immunity after it ends, fade = each repeat within `memory` seconds is this much shorter.
  hold: {
    normal: { len: 1, guard: 2.5, fade: .75 },
    elite: { len: .6, guard: 5, fade: .65 },
    boss: { len: .35, guard: 12, fade: .6 },
    memory: 14, min: .2,
  },

  // ---------- abilities (texts and behaviour in data.js) ----------
  ability: {
    overheat: { gain: 5, hot: 5, cool: 2.5, rate: 1.45, slow: .85 },
    torrent: { below: .4, power: 1.3, st: 2 },
    greenheart: { heal: 2 },
    flashfire: { r: 2.6, dmg: 9 },
    snowcloak: { step: 1.5, r: 2.4, dmg: 11 },
    sporeburst: { r: 2.8, dmg: 5 },
    embertrail: { dmg: 4, life: 2.4 },
    boiling: { take: 1.22 },
    bloom: { every: 11, heal: 3.5, life: 5 },
    smasher: { daze: 1.3, take: 1.35 },
    digger: { r: 4.4, dmg: 32, dash: .45 },
    blueblaze: { burn: 1.8, extra: 1.5 },
    molten: { spd: .84, power: 1.15 },
    riptide: { knock: 1.5 },
    thornhide: { dmg: 10 },
    rockshell: { every: 9 },
  },

  // ---------- evolution ----------
  evolve: {
    at: [10, 22],
    // First evolution: each type grows where it matters to it.
    first: {
      fire:   { hp: 20, dmg: 1.24, spd: 1.06 },
      water:  { hp: 35, dmg: 1.18, armor: 1 },
      grass:  { hp: 30, dmg: 1.18, regen: .5, area: 1.06 },
      ground: { hp: 45, dmg: 1.2, armor: 1 },
    },
    // Final evolution: you pick one of two paths (texts and effects in paths.js).
    path: {
      cinderstorm: { hp: 20, dmg: 1.12, area: 1.15 },
      berserker:   { hp: 30, dmg: 1.18, spd: 1.06, crit: .1 },
      frost:       { hp: 45, dmg: 1.12, armor: 2 },
      tidal:       { hp: 20, dmg: 1.2, cd: .92 },
      warden:      { hp: 55, dmg: 1.12, regen: 1 },
      toxic:       { hp: 20, dmg: 1.15, area: 1.08 },
      colossus:    { hp: 60, dmg: 1.12, armor: 3 },
      guardian:    { hp: 30, dmg: 1.18, area: 1.1 },
    },
  },

  // ---------- difficulty ----------
  // One object per run (S.D). Everything that should feel easier or harder reads it; nothing else hard-codes a difficulty.
  diff: {
    easy: { name: 'Explorer', tag: 'Easy', c: '#4ccf5c', hp: .78, dmg: .6, spd: .95, rate: .8, cap: 80, elite: .5, heal: 1.35, xp: 1.2, coin: 1, bank: 1, capture: .7, rare: 1.25, bossHp: .8, bossCd: 1.3, tele: 1.3, help: .75, shop: 1, bag: 3, picks: 4, rerolls: 4, smart: 0, bosses: [],
      desc: 'Learn the game at your own pace.', points: ['Softer hits and slower waves', 'More healing and experience', '4 choices at every level-up', 'Recruiting is easier'] },
    normal: { name: 'Adventure', tag: 'Medium', c: '#f6c445', hp: 1, dmg: 1, spd: 1, rate: 1, cap: 110, elite: 1, heal: 1, xp: 1, coin: 1, bank: 1.25, capture: 1, rare: 1, bossHp: 1, bossCd: 1, tele: 1, help: .3, shop: 1, bag: 3, picks: 3, rerolls: 2, smart: .35, bosses: [360],
      desc: 'The way Pocket Wilds is meant to be played.', points: ['Balanced monsters and bosses', 'Packs work together', 'Coins you bank count ×1.25'] },
    hard: { name: 'Survival', tag: 'Hard', c: '#e8483a', hp: 1.25, dmg: 1.25, spd: 1.05, rate: 1.15, cap: 140, elite: 2, heal: .7, xp: 1.05, coin: 1.25, bank: 2, capture: 1.15, rare: 1.15, bossHp: 1.25, bossCd: .72, tele: .82, help: 0, shop: 2.5, bag: 2, picks: 3, rerolls: 2, smart: 1, bosses: [285, 480],
      desc: 'For players who know their partner well.', points: ['Tougher, faster and smarter packs', 'Twice the elites, extra boss attacks', 'Healing is scarce', 'Coins you bank count ×2, upgrades cost ×2.5'] },
  },

  // The daily challenge: Hard for five minutes, with one boss before the end and Medium's coin rate.
  daily: { base: 'hard', secs: 300, bank: 1.25, shop: 1, bosses: [190] },

  // ---------- monsters over time ----------
  // Health multiplier for the clock and your level; damage only for the clock.
  growth: {
    hp: (t, level) => .75 + t / 200 + (t / 260) ** 2 + (level - 1) * .035,
    pace: t => 1 + t / 26, // the level a run usually has by then. Below it, `help` (per difficulty) eases monster HP and spawning until you catch up
    dmg: t => .6 + Math.min(1.5, t / 400),
    xp: t => 1 + t / 700,
    spd: t => 1 + Math.min(.2, Math.max(0, t - 180) / 1800),
    boss: (level, n) => (.5 + level * .075 + (level / 15) ** 2.6) * (1 + n * .22), // keeps most boss fights between 30 and 60 s from level 12 to 36, long enough to see all their phases
    bossDmg: t => Math.max(.85, .6 + Math.min(1.3, t / 450)),
  },
  // Spawning buys packs with a budget. rate(t) = budget per second; the wave breathes: `build` s of pressure, then `lull` s of calm.
  spawn: {
    rate: t => .8 + t / 110 + (t / 290) ** 2.4, build: 42, lull: 9, calm: .3,
    near: 24, far: 30, ahead: .55, // ahead = share of packs that come from where you are heading
    eliteMax: .06, elitePer: 7000, horde: 90, hordeSize: t => 8 + Math.floor(t / 50),
    cost: { chase: 1, flank: 1.8, leap: 1.8, ranged: 2, burrow: 3, support: 3, tank: 3 },
  },
  // A boss that comes looking for you (not one you called): weaker, announced `warn` seconds ahead, and packs ease off while it is up.
  hunt: { hp: .42, dmg: .7, warn: 20, calm: .4 },
  elite: { hp: 4.5, dmg: 1.4, size: 1.35, xp: 5 },
  // Ranged monsters share one trigger: at most one shot per `gap` seconds in total, however many there are.
  shots: { gap: 1.1, speed: 8.5, dmg: .8, keep: [8, 12], every: [3.2, 4.6] },

  // ---------- economy ----------
  // ---------- the Store ----------
  // A Medium win banks about 140 coins: two Pet Balls or one type ball. The ball that can't fail costs about four wins.
  // ring: how long the capture ring takes. hold: chance the ball stays shut. A ball that breaks open is gone, but every try at the same pet holds `ballAgain` better.
  balls: {
    ball: { price: 50, ring: 1, hold: { Common: .8, Uncommon: .6, Rare: .4, Legendary: .2 } },
    comet: { price: 90, ring: .75, hold: { Common: .9, Uncommon: .75, Rare: .55, Legendary: .35 } },
    type: { price: 110, ring: .6, hold: { Common: .95, Uncommon: .9, Rare: .8, Legendary: .6 } }, // on its own type; on others it is a Pet Ball
    crown: { price: 600, wait: 1.5, reach: 9, hold: { Common: 1, Uncommon: 1, Rare: 1, Legendary: 1 } }, // wait: seconds to change your mind
  },
  ballAgain: .1,
  // Help items: prices, and how many you may use in a run is `bag` in each difficulty's row.
  help: { basket: { price: 25, heal: .35 }, charm: { price: 30 }, boom: { price: 30 }, pull: { price: 15 }, whistle: { price: 60 } },
  // Only for show: a colour for one pet (all its forms), and things for the camp on the title screen. Trails are in LOOKS (progress.js).
  coats: { rose: 120, honey: 120, mint: 120, sky: 120, violet: 150, snow: 200, midnight: 200 },
  camp: { flowers: 40, logs: 60, flags: 80, lanterns: 90, fire: 120, crystals: 160, blossom: 180, tent: 200, pond: 240, statue: 400 },
  coins: { perOrb: 8, perOrbRich: 16, rich: 100, full: 200, boss: 15 },
  chest: { base: 15, step: 10, scroll: .2 },

  // ---------- arena ----------
  arena: {
    r: 21, waves: 10, xp: 2.2, waveXp: .6, rest: 2.6, gap: 1.2, wavesTime: 60, restHeal: .4,
    budget: w => 7 + w * 12, hp: w => .85 + w * .33 + (w / 5.4) ** 2, dmg: w => .76 + w * .29, alive: w => 11 + w * 3,
    boss: { hp: .62, dmg: .56, mini: 22 },
    coins: w => 2 + w * .4, purse: w => 4 + w, clear: 30, firstWin: 60, first5: 40, streak: .1, streakMax: .5, // coins per wave (a repeat win pays about what a survival win does); bonus for a win; +10% per win in a row up to +50%
  },
};
