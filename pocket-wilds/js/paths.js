// =====================================================================
// Final evolutions: at the last evolution level you pick one of two paths for your type.
// Growth numbers are in BAL.evolve.path. The other fields work like an ability (hooks listed in data.js).
// look = how the final form is recoloured: hue shift, saturation, lightness, plus a crest. c = its colour everywhere else.
// =====================================================================
const PATHS = {
  fire: {
    cinderstorm: {
      name: 'Cinderstorm', role: 'Area and burning', c: '#ff8a2a', look: { h: -.02, s: 1.15, l: 1.05, crest: [['back', 'flame', 6], ['head', 'flame', 7]] },
      desc: 'Fire spreads by itself. Best against big crowds.',
      points: ['Burning monsters burst when they faint and light up their neighbours', 'Burns deal 50% more damage', 'Moves reach 15% wider'],
      burnMul: 1.5, kill: en => { if (en.burn) later(en, 'fire', 2.8, 8); },
    },
    berserker: {
      name: 'Blazing Berserker', role: 'Close-range burst', c: '#e8323c', look: { h: -.06, s: 1.02, l: .86, crest: [['back', 'horn', 6], ['head', 'horn', 7]] },
      desc: 'Fights in the thick of it. The lower its HP, the harder it hits.',
      points: ['Up to 40% more damage as your HP drops', '20% more damage to monsters within 6 m', '10% more critical hits, and each heals 1 HP'],
      power: () => 1 + .4 * (1 - S.hp / S.maxHp), dmgTo: en => dist(en) < 6 ? 1.2 : 1,
      hit: (en, el, crit) => { if (crit && S.t - (S.critHeal || 0) > .3) { S.critHeal = S.t; heal(1); } },
      meter: () => ({ v: 1 - S.hp / S.maxHp, text: `Rage +${Math.round(40 * (1 - S.hp / S.maxHp))}%`, hot: S.hp < S.maxHp * .4 }),
    },
  },
  water: {
    frost: {
      name: 'Frost Guardian', role: 'Control and defence', c: '#8fdcff', look: { h: -.07, s: .8, l: 1.12, crest: [['back', 'crystal', 7], ['head', 'crystal', 7]] },
      desc: 'Every freeze armours it. Slow and safe.',
      points: ['Its moves chill, and freeze one chill sooner', 'Each freeze gives 5 s of frost armour: 6% less damage, up to 5 times', '15% more damage to chilled and frozen monsters'],
      status: 'chill', chillStep: 1.4, dmgTo: en => en.freeze > 0 || en.chill ? 1.15 : 1,
      init: () => { S.frost = 0; S.frostT = 0; }, froze: () => { S.frost = Math.min(5, S.frost + 1); S.frostT = 5; },
      tick: dt => { if (S.frost && (S.frostT -= dt) <= 0) S.frost = 0; }, hurt: d => d * (1 - .06 * S.frost),
      meter: () => ({ v: S.frost / 5, text: S.frost ? `Frost armour ×${S.frost}` : 'Frost armour', hot: S.frost >= 5 }),
    },
    tidal: {
      name: 'Tidal Master', role: 'Damage and pushing', c: '#4a7cff', look: { h: .05, s: 1.2, l: .85, crest: [['back', 'fin', 9], ['head', 'fin', 6]] },
      desc: 'Trades freezing for crashing waves.',
      points: ['Its moves drench instead of chill: slower monsters that take 30% more damage', 'Pushes monsters 40% farther', 'The ultimate charges 20% faster'],
      status: 'soak', knock: 1.4, dmgTo: en => en.soak > 0 ? 1.13 : 1, init: () => { S.ultNeed *= .8; },
    },
  },
  grass: {
    warden: {
      name: 'Nature Warden', role: 'Healing and lasting', c: '#7fe05a', look: { h: .02, s: 1.05, l: 1.1, crest: [['back', 'bloom', 8], ['head', 'leaf', 6]] },
      desc: 'Heals through anything if you pick your ground.',
      points: ['Plants a healing flower every 12 s', 'Seeds heal 50% more', 'Once a minute, a hit that leaves you under 30% HP heals a quarter of it back'],
      seedHeal: 1.5, init: () => { S.wardT = 2; S.windT = 0; },
      tick: dt => { S.windT -= dt; if ((S.wardT -= dt) <= 0) { S.wardT = 12; plantBloom(); } if (S.windT <= 0 && S.hp < S.maxHp * .3) { S.windT = 60; heal(S.maxHp * .25); popText(S.x, 2.8, S.z, 'Second wind!', '#a6e05a'); sfx('heal'); } },
    },
    toxic: {
      name: 'Toxic Overlord', role: 'Poison and area', c: '#b06adf', look: { h: .46, s: 1, l: .92, crest: [['back', 'thorn', 7], ['head', 'thorn', 6]] },
      desc: 'Stacks poison until the whole pack melts.',
      points: ['Its moves poison, up to 5 stacks', 'Poison deals 35% more damage', 'Poisoned monsters leave a toxic puddle when they faint'],
      status: 'poison', stacks: 5, poisonMul: 1.35, kill: en => { if (en.poison) addPatch(en.x, en.z, 'grass', 2.6, 4); },
    },
  },
  ground: {
    colossus: {
      name: 'Iron Colossus', role: 'Armour and revenge', c: '#b9c0cc', look: { h: .5, s: .22, l: .95, crest: [['back', 'spike', 7], ['mid', 'spike', 8], ['head', 'horn', 6]] },
      desc: 'Wants to be hit, and hits back.',
      points: ['+3 armor and the most HP of any form', 'A hit you take sends out a shockwave that dazes, at most every 4 s', 'Moves 4% slower'],
      init: () => { S.spd *= .96; S.quakeT = 0; }, tick: dt => { S.quakeT -= dt; },
      hurt: d => { if (S.quakeT <= 0) { S.quakeT = 4; shock(S.x, S.z, 5.5, 34 * S.dmg, 'ground', 9, '#b9c0cc', 1); sfx('stomp'); } return d; },
      meter: () => ({ v: 1 - Math.max(0, S.quakeT) / 4, text: S.quakeT > 0 ? 'Shockwave recharging' : 'Shockwave ready' }),
    },
    guardian: {
      name: 'Earth Guardian', role: 'Stuns and quakes', c: '#8fbf5a', look: { h: .16, s: 1.15, l: .95, crest: [['back', 'leaf', 7], ['mid', 'spike', 6], ['head', 'horn', 5]] },
      desc: 'Every landing shakes the ground.',
      points: ['Landing from a jump causes a quake that dazes, once every 2 s', 'Dazes last 30% longer', '20% more damage to dazed monsters'],
      dazeMul: 1.3, dmgTo: en => en.daze > 0 ? 1.2 : 1, init: () => { S.landT = -9; },
      land: () => { if (S.t - S.landT < 2) return; S.landT = S.t; shock(S.x, S.z, 5 * S.area, 30 * S.dmg, 'ground', 7, '#8fbf5a', 1); addShake(.2); sfx('stomp'); },
      meter: () => ({ v: Math.min(1, (S.t - S.landT) / 2), text: 'Quake on landing' }),
    },
  },
};
const pathOf = (pid, id) => PATHS[PARTNERS[pid].type][id];
// The final form's art on a path: the usual sprites, hue-shifted, with a crest and a coloured rim. Built when first needed.
const PATH_ART = {};
function pathCanvas(src, P) {
  const c = restyle(src, { base: 0, h: P.look.h, k: 1, s: P.look.s, l: P.look.l }), x = c.getContext('2d'), A = silhouette(c), k = c.width / 40, L = rgb2hsl(...hexRgb(P.c));
  const C = [hsl2rgb(L[0], L[1], L[2] * .45), hexRgb(P.c), hsl2rgb(L[0], L[1], Math.min(.95, L[2] * 1.35))].map(rgbHex);
  for (const [at, shape, s] of P.look.crest) { const [X, Y] = A[at]; if (X >= 0) SHAPES[shape](x, X, Math.max(Y, s * k * (shape === 'flame' ? 1.5 : 1.3) + 1), s * k, C); }
  finish(c, { edge: [30, 22, 30] });
  const d = x.getImageData(0, 0, c.width, c.height); outline(d.data, c.width, c.height, hexRgb(P.c)); x.putImageData(d, 0, 0);
  return c;
}
function pathArt(pid, id) {
  const key = pid + id; if (PATH_ART[key]) return PATH_ART[key];
  const P = pathOf(pid, id), a = PARTNERS[pid], im = c => ({ src: c.toDataURL(), px: c.width });
  if (a.art === 'starter') { const f = pathCanvas(ART.starter[a.type][2].front, P), b = pathCanvas(ART.starter[a.type][2].back, P); return PATH_ART[key] = { front: matSet(f), back: matSet(b), img: im(f) }; }
  const fr = EVO_CV[pid].map(c => pathCanvas(c, P)); return PATH_ART[key] = { frames: fr.map(c => matSet(c)), img: im(fr[0]) };
}
